<script lang="ts">
  // A voice or video call in a conversation (notes/MESSAGING.md). Everyone in
  // the call connects to everyone else (up to 8). The server's call room only
  // passes the connection details between them; the sound and pictures go
  // straight between people, or through a relay when a network needs one.
  import { onMount } from 'svelte';
  import { t as tr } from './i18n/index.svelte';
  import { COLOURS } from './user/account.svelte';
  import { iceServers, startCall, callSocketUrl, MessagesError } from './messages.svelte';

  import PsalmPanel from './live/PsalmPanel.svelte';

  let { convo, title, video: wantVideo, done, psalm: startPsalm = null, giveUp = 0 }: {
    convo: string;
    title: string;
    video: boolean;
    /** Whether anyone was on the call. */
    done: (answered: boolean) => void;
    /** Pray with me now: the psalm to open on both screens. */
    psalm?: number | null;
    /** Stop ringing after this many seconds; 0 rings on. */
    giveUp?: number;
  } = $props();
  // The first value only: after that either of the two may turn to another.
  // svelte-ignore state_referenced_locally
  let psalm: number | null = $state(startPsalm);
  let answered = false;
  function turnTo(n: number) {
    psalm = n;
    for (const r of remotes) sendWs({ type: 'signal', to: r.peer, data: { psalm: n } });
  }

  type Peer = { peer: string; user: string; name: string; colour: number; video: boolean; muted: boolean };
  type Remote = Peer & { pc: RTCPeerConnection; stream: MediaStream; polite: boolean; making: boolean; ignore: boolean; ready: boolean; waiting: RTCIceCandidateInit[] };

  let remotes: Remote[] = $state([]);
  let local: MediaStream | null = $state(null);
  let muted = $state(false);
  let camera = $state(false);
  let facing: 'user' | 'environment' = $state('user');
  let speakerOff = $state(false);
  let problem = $state('');
  let phase: 'starting' | 'ringing' | 'on' | 'ended' = $state('starting');
  let began = 0;
  let seconds = $state(0);
  let me = '';
  let ws: WebSocket | null = null;
  let ice: RTCIceServer[] = [];
  let left = false;
  /** Seconds it has rung. */
  let rung = 0;

  const clock = $derived(`${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`);
  const initial = (name: string) => [...name.trim()][0]?.toUpperCase() ?? '?';

  function sendWs(data: unknown) {
    if (ws?.readyState === WebSocket.OPEN) ws.send(JSON.stringify(data));
  }

  // The one who arrives offers first; the one already there answers, and only
  // adds its sound and picture once the offer has come, so the two never offer
  // at once.
  function connect(p: Peer, polite: boolean): Remote {
    const pc = new RTCPeerConnection({ iceServers: ice });
    const r: Remote = $state({ ...p, pc, stream: new MediaStream(), polite, making: false, ignore: false, ready: !polite, waiting: [] });
    if (!polite) for (const track of local?.getTracks() ?? []) pc.addTrack(track, local!);
    pc.ontrack = (e) => {
      if (!r.stream.getTracks().includes(e.track)) r.stream.addTrack(e.track);
      r.stream = new MediaStream(r.stream.getTracks());
    };
    pc.onicecandidate = (e) => e.candidate && sendWs({ type: 'signal', to: p.peer, data: { candidate: e.candidate } });
    pc.onnegotiationneeded = async () => {
      if (!r.ready) return;
      try {
        r.making = true;
        await pc.setLocalDescription();
        sendWs({ type: 'signal', to: p.peer, data: { description: pc.localDescription } });
      } catch {
        /* The next change will try again. */
      } finally {
        r.making = false;
      }
    };
    pc.onconnectionstatechange = () => {
      if (pc.connectionState === 'connected' && phase !== 'on') {
        phase = 'on';
        began = Date.now();
      }
      if (pc.connectionState === 'failed' && !r.polite) pc.restartIce();
    };
    remotes = [...remotes, r];
    return remotes.at(-1)!;
  }

  // The "perfect negotiation" pattern: both sides may offer; the polite one gives way.
  async function signal(from: string, data: { psalm?: number; description?: RTCSessionDescriptionInit; candidate?: RTCIceCandidateInit }) {
    const r = remotes.find((x) => x.peer === from);
    if (!r) return;
    const pc = r.pc;
    if (Number.isInteger(data.psalm) && data.psalm! >= 1 && data.psalm! <= 150) {
      psalm = data.psalm!;
      return;
    }
    try {
      if (data.description) {
        const clash = data.description.type === 'offer' && (r.making || pc.signalingState !== 'stable');
        r.ignore = !r.polite && clash;
        if (r.ignore) return;
        await pc.setRemoteDescription(data.description);
        for (const c of r.waiting.splice(0)) await pc.addIceCandidate(c).catch(() => {});
        if (data.description.type === 'offer') {
          if (!r.ready) {
            for (const track of local?.getTracks() ?? []) pc.addTrack(track, local!);
          }
          await pc.setLocalDescription();
          sendWs({ type: 'signal', to: from, data: { description: pc.localDescription } });
          r.ready = true;
        }
      } else if (data.candidate) {
        // Kept until the other side's description is in.
        if (!pc.remoteDescription) r.waiting.push(data.candidate);
        else await pc.addIceCandidate(data.candidate).catch(() => {});
      }
    } catch {
      /* A bad message from one peer should not end the call. */
    }
  }

  function drop(peer: string) {
    const r = remotes.find((x) => x.peer === peer);
    r?.pc.close();
    remotes = remotes.filter((x) => x.peer !== peer);
    if (!remotes.length && phase === 'on') hangUp();
  }

  async function begin() {
    try {
      local = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true }, video: wantVideo ? { facingMode: facing, width: { ideal: 960 }, height: { ideal: 720 } } : false });
      camera = wantVideo;
    } catch {
      if (wantVideo) {
        try {
          local = await navigator.mediaDevices.getUserMedia({ audio: true });
          problem = tr('The camera is not allowed, so this is a voice call.');
        } catch {
          /* Below. */
        }
      }
      if (!local) {
        problem = tr('The microphone is not allowed. Allow it for this site and try again.');
        phase = 'ended';
        return;
      }
    }
    try {
      await startCall(convo, wantVideo);
      ice = (await iceServers()).iceServers;
    } catch (e) {
      problem = e instanceof MessagesError ? tr(e.message) : tr('That did not work. Try again.');
      stopLocal();
      phase = 'ended';
      return;
    }
    if (left) return stopLocal();
    ws = new WebSocket(callSocketUrl(convo, camera));
    // One message at a time, in the order they came.
    let queue = Promise.resolve();
    ws.onmessage = (e) => {
      queue = queue.then(() => handle(e)).catch(() => {});
    };
    const handle = async (e: MessageEvent) => {
      let m: { type: string; you?: string; peers?: Peer[]; peer?: Peer | string; from?: string; data?: never; muted?: boolean; video?: boolean };
      try {
        m = JSON.parse(e.data);
      } catch {
        return;
      }
      if (m.type === 'hello') {
        me = m.you!;
        phase = m.peers!.length ? 'on' : 'ringing';
        if (m.peers!.length) {
          began = Date.now();
          answered = true;
        }
        // The one who arrives makes the offers.
        for (const p of m.peers!) connect(p, false);
      } else if (m.type === 'joined') {
        answered = true;
        connect(m.peer as Peer, true);
        if (psalm) turnTo(psalm);
      } else if (m.type === 'signal') await signal(m.from!, m.data!);
      else if (m.type === 'left') drop(m.peer as string);
      else if (m.type === 'state') {
        const p = m.peer as Peer;
        const r = remotes.find((x) => x.peer === p?.peer);
        if (r) Object.assign(r, { muted: !!p.muted, video: !!p.video });
      } else if (m.type === 'declined' && !remotes.length && phase === 'ringing') {
        problem = tr('They cannot answer now.');
        hangUp();
      }
    };
    ws.onclose = (e) => {
      if (e.code === 4009) problem = tr('This call is full.');
      if (e.code === 4010) problem = tr('Someone is already praying with them. Thank you for coming.');
      if (!left) hangUp();
    };
  }

  function stopLocal() {
    local?.getTracks().forEach((x) => x.stop());
    local = null;
  }

  function hangUp() {
    if (left) return;
    left = true;
    ws?.close();
    for (const r of remotes) r.pc.close();
    remotes = [];
    stopLocal();
    phase = 'ended';
    setTimeout(() => done(answered), problem ? 2200 : 300);
  }

  function toggleMute() {
    muted = !muted;
    local?.getAudioTracks().forEach((x) => (x.enabled = !muted));
    sendWs({ type: 'state', muted, video: camera });
  }

  async function toggleCamera() {
    if (!local) return;
    const had = local.getVideoTracks()[0];
    if (had) {
      had.enabled = !had.enabled;
      camera = had.enabled;
    } else {
      try {
        const cam = await navigator.mediaDevices.getUserMedia({ video: { facingMode: facing } });
        const track = cam.getVideoTracks()[0];
        local.addTrack(track);
        local = new MediaStream(local.getTracks());
        for (const r of remotes) r.pc.addTrack(track, local);
        camera = true;
      } catch {
        problem = tr('The camera is not allowed. Allow it for this site and try again.');
        return;
      }
    }
    sendWs({ type: 'state', muted, video: camera });
  }

  async function flipCamera() {
    const had = local?.getVideoTracks()[0];
    if (!local || !had) return;
    facing = facing === 'user' ? 'environment' : 'user';
    try {
      const cam = await navigator.mediaDevices.getUserMedia({ video: { facingMode: facing } });
      const track = cam.getVideoTracks()[0];
      for (const r of remotes) await r.pc.getSenders().find((s) => s.track === had)?.replaceTrack(track);
      had.stop();
      local.removeTrack(had);
      local.addTrack(track);
      local = new MediaStream(local.getTracks());
    } catch {
      /* Only one camera. */
    }
  }

  // Puts a stream into a <video> or <audio> element.
  function play(node: HTMLMediaElement, stream: MediaStream | null) {
    node.srcObject = stream;
    return {
      update(next: MediaStream | null) {
        if (node.srcObject !== next) node.srcObject = next;
      },
    };
  }

  const hasPicture = (s: MediaStream, on: boolean) => on && s.getVideoTracks().some((x) => x.readyState === 'live');

  onMount(() => {
    void begin();
    const enough = giveUp ? setInterval(() => phase === 'ringing' && ++rung >= giveUp && hangUp(), 1000) : 0;
    const tick = setInterval(() => phase === 'on' && (seconds = Math.floor((Date.now() - began) / 1000)), 500);
    const bye = () => hangUp();
    addEventListener('pagehide', bye);
    return () => {
      clearInterval(tick);
      clearInterval(enough);
      removeEventListener('pagehide', bye);
      hangUp();
    };
  });
</script>

<div class="call" class:praying={psalm} class:video={camera || remotes.some((r) => r.video)} role="dialog" aria-modal="true" aria-label={tr('Call with {name}', { name: title })}>
  <div class="glow" aria-hidden="true"></div>
  <header>
    <p class="kicker">{camera ? tr('Video call') : tr('Voice call')}</p>
    <h2>{title}</h2>
    <p class="status" aria-live="polite">
      {#if phase === 'starting'}{tr('Connecting…')}
      {:else if phase === 'ringing'}{tr('Ringing…')}
      {:else if phase === 'on'}{clock}
      {:else}{tr('Call ended')}{/if}
    </p>
  </header>

  <div class="tiles" style="--n: {Math.max(1, remotes.length)}">
    {#each remotes as r (r.peer)}
      <figure class="tile" style="--c: {COLOURS[r.colour] ?? 'var(--accent)'}">
        {#if hasPicture(r.stream, r.video)}
          <video use:play={r.stream} autoplay playsinline muted={speakerOff}></video>
        {:else}
          <audio use:play={r.stream} autoplay muted={speakerOff}></audio>
          <span class="face" aria-hidden="true"><span class="ring"></span>{initial(r.name)}</span>
        {/if}
        <figcaption>{r.name}{#if r.muted} · {tr('Muted')}{/if}</figcaption>
      </figure>
    {:else}
      <div class="waiting">
        <span class="face big" aria-hidden="true"><span class="ring"></span><span class="ring two"></span>{initial(title)}</span>
      </div>
    {/each}
  </div>

  {#if psalm}<PsalmPanel {psalm} choose={turnTo} />{/if}

  {#if local && camera}
    <video class="self" class:mirror={facing === 'user'} use:play={local} autoplay playsinline muted aria-label={tr('You')}></video>
  {/if}

  {#if problem}<p class="problem" role="alert">{problem}</p>{/if}

  <div class="bar">
    <button class="b" class:on={muted} aria-pressed={muted} onclick={toggleMute} disabled={!local}>
      <span aria-hidden="true">{muted ? '🔇' : '🎙'}</span><small>{muted ? tr('Unmute') : tr('Mute')}</small>
    </button>
    <button class="b" class:on={camera} aria-pressed={camera} onclick={toggleCamera} disabled={!local}>
      <span aria-hidden="true">📷</span><small>{camera ? tr('Camera off') : tr('Camera on')}</small>
    </button>
    {#if camera}
      <button class="b" onclick={flipCamera}><span aria-hidden="true">🔄</span><small>{tr('Flip')}</small></button>
    {/if}
    <button class="b" class:on={speakerOff} aria-pressed={speakerOff} onclick={() => (speakerOff = !speakerOff)}>
      <span aria-hidden="true">{speakerOff ? '🔈' : '🔊'}</span><small>{speakerOff ? tr('Sound on') : tr('Sound off')}</small>
    </button>
    <button class="b end" onclick={hangUp}><span aria-hidden="true">✆</span><small>{tr('Hang up')}</small></button>
  </div>
</div>

<style>
  .call {
    position: fixed; inset: 0; z-index: 60; display: grid; grid-template-rows: auto 1fr auto auto; color: #fff; overflow: hidden;
    background: radial-gradient(90% 60% at 50% 30%, color-mix(in srgb, var(--accent) 38%, #000), #05040a 75%);
    animation: in 380ms cubic-bezier(0.22, 1, 0.36, 1);
  }
  @keyframes in { from { opacity: 0; transform: scale(1.04); } }
  .glow { position: absolute; inset: -20%; background: conic-gradient(from 0deg, transparent, color-mix(in srgb, var(--accent) 30%, transparent), transparent 40%); animation: turn 14s linear infinite; pointer-events: none; opacity: 0.5; }
  @keyframes turn { to { transform: rotate(1turn); } }
  header { position: relative; text-align: center; padding: max(env(safe-area-inset-top), 24px) 16px 8px; }
  .kicker { margin: 0; font-size: 0.72rem; letter-spacing: 0.22em; text-transform: uppercase; color: color-mix(in srgb, var(--accent) 70%, #fff); }
  h2 { margin: 6px 0 4px; font-family: var(--heading-font, Spectral, serif); font-size: clamp(1.8rem, 6vw, 2.8rem); line-height: 1; }
  .status { margin: 0; font-variant-numeric: tabular-nums; opacity: 0.8; }
  .tiles { position: relative; display: grid; gap: 10px; padding: 12px; grid-template-columns: repeat(auto-fit, minmax(min(100%, calc(100% / min(var(--n), 2) - 10px)), 1fr)); align-content: center; min-block-size: 0; }
  .tile { position: relative; margin: 0; border-radius: 22px; overflow: hidden; background: color-mix(in srgb, var(--c) 25%, #0b0a12); display: grid; place-items: center; aspect-ratio: 3 / 4; max-block-size: 70dvh; box-shadow: 0 30px 80px -30px #000; }
  .video .tile { aspect-ratio: auto; min-block-size: 30dvh; }
  .tile video { position: absolute; inset: 0; inline-size: 100%; block-size: 100%; object-fit: cover; }
  .tile audio { display: none; }
  figcaption { position: absolute; inset-inline-start: 12px; inset-block-end: 10px; padding: 4px 10px; border-radius: 999px; background: rgb(0 0 0 / 0.5); font-size: 0.85rem; }
  .waiting { display: grid; place-items: center; }
  .face { position: relative; display: grid; place-items: center; inline-size: 96px; block-size: 96px; border-radius: 50%; background: var(--c, var(--accent)); color: #000; font-size: 2.4rem; font-weight: 800; }
  .face.big { inline-size: 140px; block-size: 140px; font-size: 3.4rem; --c: var(--accent); }
  .ring { position: absolute; inset: -10px; border-radius: 50%; border: 2px solid var(--c, var(--accent)); animation: pulse 2.2s ease-out infinite; }
  .ring.two { animation-delay: 1.1s; }
  @keyframes pulse { from { transform: scale(0.9); opacity: 0.9; } to { transform: scale(1.6); opacity: 0; } }
  .self { position: absolute; inset-inline-end: 14px; inset-block-start: max(env(safe-area-inset-top), 14px); inline-size: 26vw; max-inline-size: 150px; aspect-ratio: 3 / 4; object-fit: cover; border-radius: 16px; border: 2px solid rgb(255 255 255 / 0.5); box-shadow: 0 12px 40px #000; z-index: 2; }
  .self.mirror { transform: scaleX(-1); }
  .praying { grid-template-rows: auto auto minmax(0, 1fr) auto auto; }
  .praying header { padding-block: max(env(safe-area-inset-top), 14px) 0; }
  .praying h2 { font-size: 1.5rem; }
  .praying .tiles { padding: 6px 12px 12px; }
  .praying .tile { aspect-ratio: auto; min-block-size: 0; block-size: 120px; background: none; box-shadow: none; }
  .praying .face, .praying .face.big { inline-size: 64px; block-size: 64px; font-size: 1.6rem; }
  .praying .waiting { block-size: 120px; }
  .problem { position: relative; margin: 0 16px; text-align: center; color: #ffd6d6; }
  .bar { position: relative; display: flex; justify-content: center; flex-wrap: wrap; gap: 14px; padding: 16px 12px max(env(safe-area-inset-bottom), 22px); }
  .b { display: grid; justify-items: center; gap: 6px; min-inline-size: 64px; border: 0; background: none; color: #fff; font: inherit; cursor: pointer; }
  .b span { display: grid; place-items: center; inline-size: 60px; block-size: 60px; border-radius: 50%; background: rgb(255 255 255 / 0.14); backdrop-filter: blur(8px); font-size: 1.5rem; transition: background 0.2s, transform 0.15s; }
  .b:active span { transform: scale(0.92); }
  .b.on span { background: #fff; color: #000; }
  .b small { font-size: 0.75rem; opacity: 0.85; }
  .b.end span { background: #e5484d; transform: rotate(135deg); }
  .b:disabled { opacity: 0.4; }
  @media (prefers-reduced-motion: reduce) { .call, .glow, .ring { animation: none; } }
</style>
