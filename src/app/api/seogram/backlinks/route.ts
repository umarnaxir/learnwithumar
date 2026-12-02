import { normalizeDomainTarget } from '@/lib/seogram/security/url';
import { fetchBacklinkOverview, isDataForSeoConfigured } from '@/lib/seogram/providers/dataforseo';
import { SeoGramError } from '@/lib/seogram/security/errors';
import { errorResponse, jsonResponse, readJsonBody, requireString } from '@/lib/seogram/http/response';
import { enforceRateLimit, rateLimitHeaders } from '@/lib/seogram/security/rate-limit';
import type { BacklinkResult } from '@/types/seogram';

export const runtime = 'nodejs';
export const maxDuration = 45;

function unavailable(domain: string): BacklinkResult {
  const checkedAt = new Date().toISOString();
  return {
    target: domain,
    checkedAt,
    provider: 'Not connected',
    summary: [
      'Backlinks',
      'Referring domains',
      'Referring pages',
      'Referring IPs',
      'DataForSEO rank',
      'Backlinks spam score',
      'Broken backlinks',
      'Crawled pages',
    ].map((label, index) => ({
      id: `unavailable-${index}`,
      label,
      value: null,
      numericValue: null,
      availability: 'unavailable' as const,
      provider: 'Data unavailable',
      checkedAt,
      note: 'Data unavailable – connect a supported data provider.',
    })),
    anchors: [],
    topDomains: [],
    followDistribution: [],
    rows: [],
    risk: {
      level: 'unknown',
      signals: [
        {
          label: 'Provider required',
          detail: 'Backlink risk cannot be assessed without a backlink index and spam score.',
          level: 'info',
        },
      ],
      explanation:
        'SEOGram does not invent backlink counts, spam scores, or link risk. Connect DataForSEO to load real provider data.',
    },
    notes: [
      'No backlink provider is connected.',
      'Backlink data is proprietary. SEOGram shows “Data unavailable – connect a supported data provider.” rather than estimates.',
    ],
  };
}

export async function POST(request: Request) {
  try {
    const limit = enforceRateLimit(request, 'backlinks', 8, 60_000);
    const body = await readJsonBody<{ domain?: unknown }>(request, 8_000);
    const input = requireString(body.domain, 'Domain', { maxLength: 2048 });
    const { domain } = await normalizeDomainTarget(input);
    if (!isDataForSeoConfigured()) {
      return jsonResponse(unavailable(domain), { headers: rateLimitHeaders(limit) });
    }
    const result = await fetchBacklinkOverview(domain);
    return jsonResponse(result, { headers: rateLimitHeaders(limit) });
  } catch (error) {
    if (error instanceof SeoGramError && error.code === 'PROVIDER_NOT_CONFIGURED') {
      return errorResponse(error);
    }
    return errorResponse(error);
  }
}
