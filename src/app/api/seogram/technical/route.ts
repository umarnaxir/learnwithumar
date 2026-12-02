import { runTechnicalTool } from '@/lib/seogram/services/technical';
import { errorResponse, jsonResponse, readJsonBody, requireString, clampInt } from '@/lib/seogram/http/response';
import { enforceRateLimit, rateLimitHeaders } from '@/lib/seogram/security/rate-limit';
import { SeoGramError } from '@/lib/seogram/security/errors';
import type { TechnicalTool } from '@/types/seogram';

export const runtime = 'nodejs';
export const maxDuration = 45;

const TOOLS: TechnicalTool[] = [
  'robots',
  'sitemap',
  'canonical',
  'redirects',
  'broken-links',
  'indexability',
  'schema',
  'hreflang',
];

export async function POST(request: Request) {
  try {
    const limit = enforceRateLimit(request, 'technical', 15, 60_000);
    const body = await readJsonBody<{ tool?: unknown; url?: unknown; maxLinks?: unknown }>(request, 8_000);
    const tool = typeof body.tool === 'string' ? body.tool : '';
    if (!TOOLS.includes(tool as TechnicalTool)) {
      throw new SeoGramError('INVALID_INPUT', 'Choose a valid technical tool.', 400);
    }
    const url = requireString(body.url, 'URL', { maxLength: 2048 });
    const maxLinks = clampInt(body.maxLinks, 25, 5, 50);
    const result = await runTechnicalTool(tool as TechnicalTool, { url, maxLinks });
    return jsonResponse(result, { headers: rateLimitHeaders(limit) });
  } catch (error) {
    return errorResponse(error);
  }
}
