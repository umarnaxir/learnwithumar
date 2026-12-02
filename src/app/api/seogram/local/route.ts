import { runLocalAudit } from '@/lib/seogram/services/local';
import { errorResponse, jsonResponse, optionalString, readJsonBody, requireString } from '@/lib/seogram/http/response';
import { enforceRateLimit, rateLimitHeaders } from '@/lib/seogram/security/rate-limit';

export const runtime = 'nodejs';
export const maxDuration = 45;

export async function POST(request: Request) {
  try {
    const limit = enforceRateLimit(request, 'local', 10, 60_000);
    const body = await readJsonBody<{
      url?: unknown;
      businessName?: unknown;
      phone?: unknown;
      address?: unknown;
      city?: unknown;
      service?: unknown;
    }>(request, 12_000);
    const url = requireString(body.url, 'URL', { maxLength: 2048 });
    const result = await runLocalAudit({
      url,
      businessName: optionalString(body.businessName, 160),
      phone: optionalString(body.phone, 40),
      address: optionalString(body.address, 240),
      city: optionalString(body.city, 120),
      service: optionalString(body.service, 160),
    });
    return jsonResponse(result, { headers: rateLimitHeaders(limit) });
  } catch (error) {
    return errorResponse(error);
  }
}
