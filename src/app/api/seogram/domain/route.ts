import { normalizeDomainTarget } from '@/lib/seogram/security/url';
import { fetchDomainOverview, isDataForSeoConfigured } from '@/lib/seogram/providers/dataforseo';
import { fetchRdapDomain } from '@/lib/seogram/providers/rdap';
import { errorResponse, jsonResponse, readJsonBody, requireString } from '@/lib/seogram/http/response';
import { enforceRateLimit, rateLimitHeaders } from '@/lib/seogram/security/rate-limit';
import type { DomainMetric, DomainMetricsResult } from '@/types/seogram';

export const runtime = 'nodejs';
export const maxDuration = 45;

function unavailableMetrics(checkedAt: string): DomainMetric[] {
  return [
    'DataForSEO rank',
    'Referring domains',
    'Backlinks',
    'Organic keywords (US)',
    'Estimated organic traffic (US)',
    'Top 3 positions (US)',
  ].map((label, index) => ({
    id: `unavailable-${index}`,
    label,
    value: null,
    numericValue: null,
    availability: 'unavailable' as const,
    provider: 'Data unavailable',
    checkedAt,
    note: 'Data unavailable – connect a supported data provider.',
  }));
}

export async function POST(request: Request) {
  try {
    const limit = enforceRateLimit(request, 'domain', 10, 60_000);
    const body = await readJsonBody<{ domain?: unknown }>(request, 8_000);
    const input = requireString(body.domain, 'Domain', { maxLength: 2048 });
    const { domain } = await normalizeDomainTarget(input);
    const checkedAt = new Date().toISOString();
    const [rdap, provider] = await Promise.all([
      fetchRdapDomain(domain).catch(() => null),
      isDataForSeoConfigured()
        ? fetchDomainOverview(domain).catch(() => null)
        : Promise.resolve(null),
    ]);

    const metrics = provider?.metrics ?? unavailableMetrics(checkedAt);
    const result: DomainMetricsResult = {
      domain,
      checkedAt,
      metrics,
      providerNotes: [
        ...(provider?.providerNotes ?? [
          'No domain data provider is connected. Domain rank, backlink counts, and organic estimates are unavailable.',
          'SEOGram never estimates Moz Domain Authority, Ahrefs Domain Rating, Semrush Authority Score, or organic traffic.',
        ]),
        'Domain registration data comes from RDAP, the structured successor to WHOIS.',
      ],
      domainAge: rdap ?? {
        available: false,
        createdDate: null,
        updatedDate: null,
        expiryDate: null,
        registrar: null,
        ageInDays: null,
        provider: 'RDAP (registry data)',
        error: 'The registry did not return registration data.',
      },
    };
    return jsonResponse(result, { headers: rateLimitHeaders(limit) });
  } catch (error) {
    return errorResponse(error);
  }
}
