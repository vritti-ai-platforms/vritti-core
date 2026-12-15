// Opens a downloaded PDF in a new tab, releasing it once the tab has had time to load it
export function openPdf(pdf: Blob): void {
  const url = URL.createObjectURL(new Blob([pdf], { type: 'application/pdf' }));
  window.open(url, '_blank', 'noopener,noreferrer');
  setTimeout(() => URL.revokeObjectURL(url), 30_000);
}
