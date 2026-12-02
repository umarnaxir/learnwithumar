import { runAudit } from '@/lib/seogram/audit/crawl';
import { errorResponse, jsonResponse, optionalString, readJsonBody, requireString, clampInt } from '@/lib/seogram/http/response';
import { enforceRateLimit, rateLimitHeaders } from '@/lib/seogram/security/rate-limit';

export const runtime = 'nodejs';
export const maxDuration = 60;

export async function POST(request: Request) {
  try {
    const limit = enforceRateLimit(request, 'audit', 3, 10 * 60_000);
    const body = await readJsonBody<{
      url?: unknown;
      maxPages?: unknown;
      maxDepth?: unknown;
      targetKeyword?: unknown;
    }>(request);
    const url = requireString(body.url, 'URL', { maxLength: 2048 });
    const targetKeyword = optionalString(body.targetKeyword, 120);
    const maxPages = clampInt(body.maxPages, 5, 1, 10);
    const maxDepth = clampInt(body.maxDepth, 1, 0, 2);
    const result = await runAudit(url, { maxPages, maxDepth, targetKeyword });
    return jsonResponse(result, { headers: rateLimitHeaders(limit) });
  } catch (error) {
    return errorResponse(error);
  }
}
