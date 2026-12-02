import { runOnPageAudit } from '@/lib/seogram/audit/crawl';
import { errorResponse, jsonResponse, optionalString, readJsonBody, requireString } from '@/lib/seogram/http/response';
import { enforceRateLimit, rateLimitHeaders } from '@/lib/seogram/security/rate-limit';

export const runtime = 'nodejs';
export const maxDuration = 45;

export async function POST(request: Request) {
  try {
    const limit = enforceRateLimit(request, 'onpage', 12, 60_000);
    const body = await readJsonBody<{ url?: unknown; targetKeyword?: unknown }>(request, 8_000);
    const url = requireString(body.url, 'URL', { maxLength: 2048 });
    const targetKeyword = optionalString(body.targetKeyword, 120);
    const result = await runOnPageAudit({ url, targetKeyword });
    return jsonResponse(result, { headers: rateLimitHeaders(limit) });
  } catch (error) {
    return errorResponse(error);
  }
}
