import { runPageSpeed } from '@/lib/seogram/audit/crawl';
import { errorResponse, jsonResponse, readJsonBody, requireString } from '@/lib/seogram/http/response';
import { enforceRateLimit, rateLimitHeaders } from '@/lib/seogram/security/rate-limit';
import { SeoGramError } from '@/lib/seogram/security/errors';

export const runtime = 'nodejs';
export const maxDuration = 60;

export async function POST(request: Request) {
  try {
    const limit = enforceRateLimit(request, 'pagespeed', 6, 5 * 60_000);
    const body = await readJsonBody<{ url?: unknown; strategy?: unknown }>(request, 8_000);
    const url = requireString(body.url, 'URL', { maxLength: 2048 });
    const strategy = body.strategy === 'desktop' ? 'desktop' : body.strategy === 'mobile' || body.strategy === undefined ? 'mobile' : null;
    if (!strategy) {
      throw new SeoGramError('INVALID_INPUT', 'Strategy must be mobile or desktop.', 400);
    }
    const report = await runPageSpeed({ url, strategy });
    return jsonResponse({ report }, { headers: rateLimitHeaders(limit) });
  } catch (error) {
    return errorResponse(error);
  }
}
