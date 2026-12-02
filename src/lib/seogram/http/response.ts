import { SeoGramError, isSeoGramError } from '@/lib/seogram/security/errors';
import type { ApiErrorPayload } from '@/types/seogram';

export async function readJsonBody<T>(request: Request, maxBytes = 24_000): Promise<T> {
  const contentLength = Number(request.headers.get('content-length') ?? '0');
  if (Number.isFinite(contentLength) && contentLength > maxBytes) {
    throw new SeoGramError('INVALID_INPUT', 'Request body is too large.', 413);
  }

  const text = await request.text();
  if (new TextEncoder().encode(text).length > maxBytes) {
    throw new SeoGramError('INVALID_INPUT', 'Request body is too large.', 413);
  }
  if (!text.trim()) {
    throw new SeoGramError('INVALID_INPUT', 'A JSON request body is required.', 400);
  }

  try {
    return JSON.parse(text) as T;
  } catch {
    throw new SeoGramError('INVALID_INPUT', 'The request body must be valid JSON.', 400);
  }
}

export function jsonResponse(data: unknown, init?: ResponseInit): Response {
  const headers = new Headers(init?.headers);
  headers.set('Content-Type', 'application/json; charset=utf-8');
  headers.set('Cache-Control', 'no-store');
  headers.set('X-Content-Type-Options', 'nosniff');
  return new Response(JSON.stringify(data), { ...init, headers });
}

export function errorResponse(error: unknown): Response {
  const seoError = isSeoGramError(error)
    ? error
    : new SeoGramError(
        'INTERNAL_ERROR',
        'SEOGram could not complete this request. Please try again.',
        500
      );

  if (!isSeoGramError(error)) {
    console.error('[SEOGram]', error);
  }

  const payload: ApiErrorPayload = {
    error: {
      code: seoError.code,
      message: seoError.message,
      detail: seoError.detail,
      retryAfterSeconds: seoError.retryAfterSeconds,
    },
  };

  const headers = new Headers({
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
  });
  if (seoError.retryAfterSeconds) {
    headers.set('Retry-After', String(seoError.retryAfterSeconds));
  }

  return new Response(JSON.stringify(payload), { status: seoError.status, headers });
}

export function requireString(
  value: unknown,
  field: string,
  options?: { minLength?: number; maxLength?: number }
): string {
  if (typeof value !== 'string') {
    throw new SeoGramError('INVALID_INPUT', `${field} must be text.`, 400);
  }
  const trimmed = value.trim();
  if (trimmed.length < (options?.minLength ?? 1)) {
    throw new SeoGramError('INVALID_INPUT', `${field} is required.`, 400);
  }
  if (trimmed.length > (options?.maxLength ?? 2000)) {
    throw new SeoGramError('INVALID_INPUT', `${field} is too long.`, 400);
  }
  return trimmed;
}

export function optionalString(value: unknown, maxLength = 400): string | undefined {
  if (value === null || value === undefined) return undefined;
  if (typeof value !== 'string') {
    throw new SeoGramError('INVALID_INPUT', 'Expected a text value.', 400);
  }
  const trimmed = value.trim();
  if (!trimmed) return undefined;
  if (trimmed.length > maxLength) {
    throw new SeoGramError('INVALID_INPUT', 'A text value is too long.', 400);
  }
  return trimmed;
}

export function clampInt(
  value: unknown,
  fallback: number,
  min: number,
  max: number
): number {
  const parsed = typeof value === 'number' ? value : Number.parseInt(String(value ?? ''), 10);
  if (!Number.isFinite(parsed)) return fallback;
  return Math.min(max, Math.max(min, Math.round(parsed)));
}
