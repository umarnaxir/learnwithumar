import { runCompetitorAnalysis } from '@/lib/seogram/services/competitors';
import { errorResponse, jsonResponse, optionalString, readJsonBody } from '@/lib/seogram/http/response';
import { enforceRateLimit, rateLimitHeaders } from '@/lib/seogram/security/rate-limit';
import { SeoGramError } from '@/lib/seogram/security/errors';

export const runtime = 'nodejs';
export const maxDuration = 60;

export async function POST(request: Request) {
  try {
    const limit = enforceRateLimit(request, 'competitors', 3, 10 * 60_000);
    const body = await readJsonBody<{ domains?: unknown; targetKeyword?: unknown }>(request, 12_000);
    if (!Array.isArray(body.domains)) {
      throw new SeoGramError('INVALID_INPUT', 'Provide a list of domains to compare.', 400);
    }
    const domains = body.domains
      .filter((value): value is string => typeof value === 'string')
      .map((value) => value.trim())
      .filter(Boolean);
    const targetKeyword = optionalString(body.targetKeyword, 120);
    const result = await runCompetitorAnalysis({ domains, targetKeyword });
    return jsonResponse(result, { headers: rateLimitHeaders(limit) });
  } catch (error) {
    return errorResponse(error);
  }
}
