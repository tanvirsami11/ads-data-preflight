/**
 * Triggers a browser file download from an in-memory string and revokes
 * the temporary Object URL after dispatch to prevent memory leaks.
 */
export function triggerFileDownload(
  content: string,
  fileName: string,
  mimeType: 'text/csv;charset=utf-8;' | 'application/json;charset=utf-8;'
): void {
  const prefix = mimeType.startsWith('text/csv') ? '\uFEFF' : '';
  const blob = new Blob([prefix, content], { type: mimeType });
  const objectUrl = URL.createObjectURL(blob);

  const anchor = document.createElement('a');
  anchor.href = objectUrl;
  anchor.download = fileName;
  anchor.style.display = 'none';
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);

  setTimeout(() => {
    URL.revokeObjectURL(objectUrl);
  }, 1000);
}
