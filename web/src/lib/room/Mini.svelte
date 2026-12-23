<script lang="ts">
  // One look in miniature, in its own colors whatever look is on.
  import { picture } from './rows';
  import type { RoomLook } from './looks';
  import { t } from '../i18n/index.svelte';

  let { look, on, onclick }: { look: RoomLook; on: boolean; onclick: () => void } = $props();
  const vars = $derived(`--base:${look.base};--raised:${look.raised};--line:${look.line};--text:${look.text};--accent:${look.accent}`);
</script>

<button class="rm-mini" class:on aria-pressed={on} data-room={look.key} style={vars} {onclick}>
  <img src={picture('p436176')} alt="" loading="lazy" decoding="async" />
  <b>{t(look.label)}</b>
  <u></u>
  <span>{#each ['p436572', 'd68', 'p13200'] as pic (pic)}<span class="rm-im"><img src={picture(pic)} class:bw={pic[0] !== 'p'} alt="" loading="lazy" decoding="async" /></span>{/each}</span>
</button>
