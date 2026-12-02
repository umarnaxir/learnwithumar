export type SeoGramErrorCode =
  | 'INVALID_URL'
  | 'BLOCKED_URL'
  | 'DNS_FAILED'
  | 'FETCH_FAILED'
  | 'TIMEOUT'
  | 'TOO_LARGE'
  | 'RATE_LIMITED'
  | 'BUSY'
  | 'INVALID_INPUT'
  | 'PROVIDER_NOT_CONFIGURED'
  | 'PROVIDER_ERROR'
  | 'PROVIDER_TIMEOUT'
  | 'PROVIDER_AUTH'
  | 'PROVIDER_QUOTA'
  | 'NOT_HTML'
  | 'NOT_FOUND'
  | 'INTERNAL_ERROR';

export class SeoGramError extends Error {
  readonly code: SeoGramErrorCode;
  readonly status: number;
  readonly detail?: string;
  readonly retryAfterSeconds?: number;

  constructor(
    code: SeoGramErrorCode,
    message: string,
    status = 400,
    options?: { detail?: string; retryAfterSeconds?: number; cause?: unknown }
  ) {
    super(message);
    this.name = 'SeoGramError';
    this.code = code;
    this.status = status;
    this.detail = options?.detail;
    this.retryAfterSeconds = options?.retryAfterSeconds;
    if (options?.cause !== undefined) {
      this.cause = options.cause;
    }
  }
}

export function isSeoGramError(error: unknown): error is SeoGramError {
  return error instanceof SeoGramError;
}

export function errorMessage(error: unknown): string {
  if (error instanceof Error) return error.message;
  if (typeof error === 'string') return error;
  return 'An unexpected error occurred.';
}
