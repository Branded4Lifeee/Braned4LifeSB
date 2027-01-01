// Hands a finished picture to the phone's share sheet, or saves it. The
// pictures themselves are drawn in art/studio.ts.

/** Shares the picture where the device can, with [text] beside it, or saves it. */
export async function sharePicture(blob: Blob, name: string, text?: string) {
  const file = new File([blob], `${name}.png`, { type: 'image/png' });
  if (navigator.canShare?.({ files: [file] })) {
    try {
      const all = { files: [file], title: name, ...(text ? { text } : {}) };
      await navigator.share(navigator.canShare(all) ? all : { files: [file] });
      return;
    } catch {
      return;
    }
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `${name}.png`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 10_000);
}
