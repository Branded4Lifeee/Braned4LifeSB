<script lang="ts">
  // A link as a square code to point a phone at. Always dark on light, or
  // cameras will not read it.
  import qrcode from 'qrcode-generator';
  let { link, label }: { link: string; label: string } = $props();
  const path = $derived.by(() => {
    const q = qrcode(0, 'M');
    q.addData(link);
    q.make();
    const n = q.getModuleCount();
    let d = '';
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (q.isDark(y, x)) d += `M${x + 3} ${y + 3}h1v1h-1z`;
    return { d, n: n + 6 };
  });
</script>

<svg viewBox="0 0 {path.n} {path.n}" role="img" aria-label={label} shape-rendering="crispEdges"><rect width="100%" height="100%" fill="#fff" /><path d={path.d} fill="#0b0908" /></svg>

<style>
  svg { display: block; width: 100%; border-radius: 14px; }
</style>
