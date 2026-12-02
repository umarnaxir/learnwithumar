import { runUtilityTool } from '@/lib/seogram/services/utilities';
import { errorResponse, jsonResponse, readJsonBody, requireString, clampInt } from '@/lib/seogram/http/response';
import { enforceRateLimit, rateLimitHeaders } from '@/lib/seogram/security/rate-limit';
import { SeoGramError } from '@/lib/seogram/security/errors';
import type { UtilityTool } from '@/types/seogram';

export const runtime = 'nodejs';
export const maxDuration = 45;

const TOOLS: UtilityTool[] = [
  'status',
  'headers',
  'dns',
  'ssl',
  'rdap',
  'favicon',
  'html',
  'metadata',
  'images',
  'links',
  'mobile',
];

export async function POST(request: Request) {
  try {
    const limit = enforceRateLimit(request, 'utility', 20, 60_000);
    const body = await readJsonBody<{ tool?: unknown; url?: unknown; maxItems?: unknown }>(request, 8_000);
    const tool = typeof body.tool === 'string' ? body.tool : '';
    if (!TOOLS.includes(tool as UtilityTool)) {
      throw new SeoGramError('INVALID_INPUT', 'Choose a valid utility tool.', 400);
    }
    const url = requireString(body.url, 'URL', { maxLength: 2048 });
    const maxItems = clampInt(body.maxItems, 100, 10, 200);
    const result = await runUtilityTool(tool as UtilityTool, { url, maxItems });
    return jsonResponse(result, { headers: rateLimitHeaders(limit) });
  } catch (error) {
    return errorResponse(error);
  }
}
