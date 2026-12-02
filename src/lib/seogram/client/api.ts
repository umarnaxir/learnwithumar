export class ApiClientError extends Error {
  code: string;
  detail?: string;
  retryAfterSeconds?: number;

  constructor(message: string, code = 'INTERNAL_ERROR', detail?: string, retryAfterSeconds?: number) {
    super(message);
    this.name = 'ApiClientError';
    this.code = code;
    this.detail = detail;
    this.retryAfterSeconds = retryAfterSeconds;
  }
}

export async function postSeoGram<T>(route: string, body: unknown): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`/api/seogram/${route}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
  } catch {
    throw new ApiClientError(
      'SEOGram could not reach the server. Check your connection and try again.',
      'NETWORK_ERROR'
    );
  }

  let payload: unknown = null;
  const text = await response.text();
  try {
    payload = text ? JSON.parse(text) : null;
  } catch {
    payload = null;
  }

  if (!response.ok) {
    const errorPayload = payload as
      | { error?: { code?: string; message?: string; detail?: string; retryAfterSeconds?: number } }
      | null;
    throw new ApiClientError(
      errorPayload?.error?.message ?? `The request failed with HTTP ${response.status}.`,
      errorPayload?.error?.code ?? 'INTERNAL_ERROR',
      errorPayload?.error?.detail,
      errorPayload?.error?.retryAfterSeconds
    );
  }

  return payload as T;
}

export function downloadFile(filename: string, content: string, mimeType = 'text/plain') {
  const blob = new Blob([content], { type: `${mimeType};charset=utf-8` });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}

export function csvEscape(value: string | number | null | undefined): string {
  const text = value === null || value === undefined ? '' : String(value);
  return `"${text.replace(/"/g, '""')}"`;
}

export function toCsv(rows: (string | number | null | undefined)[][]): string {
  return rows.map((row) => row.map(csvEscape).join(',')).join('\n');
}
