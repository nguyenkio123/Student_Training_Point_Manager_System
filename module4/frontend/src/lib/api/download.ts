import { ClientApiError } from '@/lib/api/client';

// apiFetch expects JSON, so file responses are handled here.
export async function downloadFile(url: string, init?: RequestInit): Promise<void> {
  const res = await fetch(url, init);
  if (!res.ok) {
    const json = await res.json().catch(() => null);
    throw new ClientApiError(
      res.status,
      json?.error ?? { code: 'INTERNAL_SERVER_ERROR', message: 'Download failed' }
    );
  }

  const disposition = res.headers.get('Content-Disposition') ?? '';
  const filename = /filename="([^"]+)"/.exec(disposition)?.[1] ?? 'download';
  const href = URL.createObjectURL(await res.blob());
  const anchor = document.createElement('a');
  anchor.href = href;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(href), 1000);
}
