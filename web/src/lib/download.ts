const REVOKE_AFTER_MS = 60_000;

export function download(bytes: Uint8Array, name: string, type: string): void {
  const url = URL.createObjectURL(new Blob([bytes as BlobPart], { type }));
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.click();
  // Safari drops the download when the URL is revoked in the same task.
  setTimeout(() => URL.revokeObjectURL(url), REVOKE_AFTER_MS);
}
