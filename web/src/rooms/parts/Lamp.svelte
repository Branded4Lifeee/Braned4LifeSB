<script lang="ts">
  // A porch lantern beside a door at night.
  import { host, t } from '../host';
  let { on }: { on: boolean } = $props();
</script>

<svg class:on class:calm={host.calm} viewBox="0 0 360 320" role="img" aria-label={on ? t('A lamp by the door, lit') : t('A lamp by the door, dark')}>
  <defs><radialGradient id="lampglow"><stop offset="0" stop-color="#ffdf9a" /><stop offset="0.25" stop-color="#f0a63c" stop-opacity="0.55" /><stop offset="1" stop-color="#f0a63c" stop-opacity="0" /></radialGradient>
    <linearGradient id="lampwood" x1="0" x2="1"><stop offset="0" stop-color="#3a2416" /><stop offset="0.5" stop-color="#56351f" /><stop offset="1" stop-color="#2c1b10" /></linearGradient></defs>
  <rect width="360" height="320" rx="22" fill="#0a0c12" />
  {#each Array(9) as _, i (i)}<rect x="0" y={i * 36} width="360" height="34" fill="#12141c" />{/each}
  <rect x="34" y="40" width="136" height="280" fill="#1c1009" /><rect x="42" y="48" width="120" height="272" fill="url(#lampwood)" />
  <g fill="#1c1009" opacity="0.55"><rect x="54" y="62" width="44" height="96" rx="3" /><rect x="106" y="62" width="44" height="96" rx="3" /><rect x="54" y="176" width="44" height="118" rx="3" /><rect x="106" y="176" width="44" height="118" rx="3" /></g><circle cx="152" cy="186" r="6" fill="#b98a3c" />
  <circle class="glow" cx="250" cy="140" r="190" fill="url(#lampglow)" />
  <path d="M250 60v22M228 60h44" stroke="#2a2420" stroke-width="7" stroke-linecap="round" />
  <path d="M250 80l34 26h-68z" fill="#2a2420" /><path class="glass" d="M222 108h56l-8 66h-40z" /><path d="M222 108h56l-8 66h-40zM250 108v66" fill="none" stroke="#2a2420" stroke-width="5" /><path d="M226 174h48l-6 12h-36z" fill="#2a2420" />
  <path class="flame" d="M250 128c7 10 11 16 11 24a11 11 0 0 1-22 0c0-8 4-14 11-24z" />
  <rect x="0" y="306" width="360" height="14" fill="#241a12" />
</svg>

<style>
  svg { display: block; width: 100%; border-radius: 22px; } .glow { opacity: 0; transition: opacity 900ms var(--ease-out); mix-blend-mode: screen; } .glass { fill: #1a1c22; transition: fill 600ms; } .flame { fill: #ffe2a0; opacity: 0; transform-origin: 250px 164px; transition: opacity 400ms; }
  .on .glow { opacity: 0.9; animation: burn 3.4s ease-in-out infinite; } .on .glass { fill: #f3b04a; } .on .flame { opacity: 1; animation: lick 1.7s ease-in-out infinite; }
  .calm .glow, .calm .flame { animation: none !important; }
  @keyframes burn { 0%, 100% { opacity: 0.9; } 38% { opacity: 0.78; } 61% { opacity: 0.95; } } @keyframes lick { 0%, 100% { transform: none; } 40% { transform: scale(0.93, 1.08); } 70% { transform: scale(1.04, 0.95); } }
  @media (prefers-reduced-motion: reduce) { .on .glow, .on .flame { animation: none; } }
</style>
