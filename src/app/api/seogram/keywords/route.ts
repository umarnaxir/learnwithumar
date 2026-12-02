import { runKeywordResearch } from '@/lib/seogram/services/keywords';
import { errorResponse, jsonResponse, optionalString, readJsonBody, requireString } from '@/lib/seogram/http/response';
import { enforceRateLimit, rateLimitHeaders } from '@/lib/seogram/security/rate-limit';
import { SeoGramError } from '@/lib/seogram/security/errors';

export const runtime = 'nodejs';
export const maxDuration = 45;

export async function POST(request: Request) {
  try {
    const limit = enforceRateLimit(request, 'keywords', 10, 60_000);
    const body = await readJsonBody<{ seed?: unknown; location?: unknown; language?: unknown }>(request, 8_000);
    const seed = requireString(body.seed, 'Seed keyword', { maxLength: 100 });
    const location = optionalString(body.location, 80) ?? 'United States';
    const language = optionalString(body.language, 10) ?? 'en';
    if (!/^[a-zA-Z-]{2,10}$/.test(language)) {
      throw new SeoGramError('INVALID_INPUT', 'Language must be a short code such as en or en-US.', 400);
    }
    const result = await runKeywordResearch({ seed, location, language });
    return jsonResponse(result, { headers: rateLimitHeaders(limit) });
  } catch (error) {
    return errorResponse(error);
  }
}
