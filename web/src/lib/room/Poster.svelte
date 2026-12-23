<script lang="ts">
  import { picture } from './rows';
  let { pic, title, large = false, onclick }: { pic: string; title: string; large?: boolean; onclick: () => void } = $props();
  // The colored panes over a poster in the stained glass look.
  const PANES = ['#c62b3b', '#2456cf', '#138f63', '#e8a21c', '#7d35bd'];
  const n = $derived([...pic].reduce((a, c) => a + c.charCodeAt(0), 0));
</script>

<button class="rm-poster" {onclick}>
  <span class="rm-im">
    <img src={picture(pic, large)} class:bw={pic[0] !== 'p'} alt="" loading="lazy" decoding="async" />
    <svg class="rm-panes" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path d="M0 0H100V26L50 12 0 26z" fill={`${PANES[n % 5]}99`} /><path d="M0 100V80L40 88 100 74V100z" fill={`${PANES[(n + 2) % 5]}99`} /><path d="M50 0V12" fill="none" /></svg>
  </span>
  <b>{title}</b>
</button>
