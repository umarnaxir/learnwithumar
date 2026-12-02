import { SeoGramError } from '@/lib/seogram/security/errors';
import type {
  BacklinkResult,
  BacklinkRow,
  DomainMetric,
  DomainMetricsResult,
  KeywordRow,
} from '@/types/seogram';
import { classifySearchIntent } from '@/lib/seogram/utils/text';

const BASE_URL = 'https://api.dataforseo.com/v3';

export function isDataForSeoConfigured(): boolean {
  return Boolean(process.env.DATAFORSEO_LOGIN?.trim() && process.env.DATAFORSEO_PASSWORD?.trim());
}

function credentials(): string {
  const login = process.env.DATAFORSEO_LOGIN?.trim();
  const password = process.env.DATAFORSEO_PASSWORD?.trim();
  if (!login || !password) {
    throw new SeoGramError(
      'PROVIDER_NOT_CONFIGURED',
      'Data unavailable – connect a supported data provider.',
      503,
      {
        detail:
          'Backlink indexes, domain rank, and keyword volume require DataForSEO credentials. Set DATAFORSEO_LOGIN and DATAFORSEO_PASSWORD on the server.',
      }
    );
  }
  return Buffer.from(`${login}:${password}`).toString('base64');
}

interface DataForSeoTask<T> {
  status_code?: number;
  status_message?: string;
  result?: T[] | null;
}

interface DataForSeoResponse<T> {
  status_code?: number;
  status_message?: string;
  tasks?: DataForSeoTask<T>[];
}

async function dataForSeoRequest<T>(
  path: string,
  body: unknown,
  timeoutMs = 20_000
): Promise<T[]> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  let response: Response;
  try {
    response = await fetch(`${BASE_URL}${path}`, {
      method: 'POST',
      headers: {
        Authorization: `Basic ${credentials()}`,
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify(body),
      signal: controller.signal,
      cache: 'no-store',
    });
  } catch (error) {
    const aborted = error instanceof Error && error.name === 'AbortError';
    throw new SeoGramError(
      aborted ? 'PROVIDER_TIMEOUT' : 'PROVIDER_ERROR',
      aborted
        ? 'The data provider took too long to respond. Try again shortly.'
        : 'The data provider could not be reached. Try again shortly.',
      504,
      { cause: error }
    );
  } finally {
    clearTimeout(timer);
  }

  let payload: DataForSeoResponse<T>;
  try {
    payload = (await response.json()) as DataForSeoResponse<T>;
  } catch {
    throw new SeoGramError('PROVIDER_ERROR', 'The data provider returned an unreadable response.', 502);
  }

  if (response.status === 401 || response.status === 403) {
    throw new SeoGramError(
      'PROVIDER_AUTH',
      'The configured data provider credentials were rejected.',
      502,
      { detail: 'Check DATAFORSEO_LOGIN and DATAFORSEO_PASSWORD.' }
    );
  }
  if (response.status === 402 || payload.status_code === 40200) {
    throw new SeoGramError(
      'PROVIDER_QUOTA',
      'The data provider account has no remaining credits for this request.',
      503
    );
  }
  if (!response.ok) {
    throw new SeoGramError('PROVIDER_ERROR', `The data provider returned HTTP ${response.status}.`, 502);
  }
  if (payload.status_code && payload.status_code !== 20000) {
    throw new SeoGramError(
      'PROVIDER_ERROR',
      `The data provider rejected the request: ${payload.status_message ?? 'unknown error'}.`,
      502
    );
  }

  const task = payload.tasks?.[0];
  if (!task) {
    throw new SeoGramError('PROVIDER_ERROR', 'The data provider returned no task results.', 502);
  }
  if (task.status_code && task.status_code !== 20000) {
    throw new SeoGramError(
      'PROVIDER_ERROR',
      `The data provider could not complete the request: ${task.status_message ?? 'unknown error'}.`,
      502
    );
  }
  return task.result ?? [];
}

interface BacklinksSummaryItem {
  target?: string;
  rank?: number;
  backlinks?: number;
  backlinks_spam_score?: number;
  referring_domains?: number;
  referring_main_domains?: number;
  referring_pages?: number;
  referring_ips?: number;
  referring_subnets?: number;
  broken_backlinks?: number;
  broken_pages?: number;
  crawled_pages?: number;
  info?: { target?: string };
  referring_links_types?: { anchor?: number; image?: number; redirect?: number; canonical?: number; javascript?: number; form?: number };
  referring_links_attributes?: Record<string, number>;
  referring_links_platform_types?: Record<string, number>;
}

interface BacklinksPageItem {
  url_from?: string;
  url_to?: string;
  domain_from?: string;
  domain_to?: string;
  anchor?: string;
  dofollow?: boolean;
  item_type?: string;
  first_seen?: string;
  last_seen?: string;
  is_broken?: boolean;
  is_new?: boolean;
  is_lost?: boolean;
  page_from_rank?: number;
}

interface BacklinkPageResult {
  total_count?: number;
  items?: BacklinksPageItem[];
}

export async function fetchBacklinkOverview(domain: string): Promise<BacklinkResult> {
  if (!isDataForSeoConfigured()) {
    throw new SeoGramError('PROVIDER_NOT_CONFIGURED', 'Data unavailable – connect a supported data provider.', 503, {
      detail:
        'SEOGram does not invent backlink metrics. Connect DataForSEO to load referring domains, spam score, anchors, and link rows.',
    });
  }
  const checkedAt = new Date().toISOString();
  const summaryResults = await dataForSeoRequest<BacklinksSummaryItem>('/backlinks/summary/live', [
    { target: domain, internal_list_limit: 10, backlinks_status_type: 'live' },
  ]);
  const summary = summaryResults[0] ?? {};

  let pageResult: BacklinkPageResult = {};
  try {
    const rows = await dataForSeoRequest<BacklinkPageResult>('/backlinks/backlinks/live', [
      { target: domain, mode: 'as_is', limit: 50, offset: 0, order_by: ['page_from_rank,desc'] },
    ]);
    pageResult = rows[0] ?? {};
  } catch {
    pageResult = {};
  }

  const rows: BacklinkRow[] = (pageResult.items ?? [])
    .filter((item) => item.url_from || item.url_to)
    .map((item) => ({
      sourceUrl: item.url_from ?? '',
      targetUrl: item.url_to ?? `https://${domain}/`,
      sourceDomain: item.domain_from ?? '',
      anchorText: item.anchor ?? '',
      nofollow: item.dofollow === false,
      linkType: item.item_type ?? 'backlink',
      firstSeen: item.first_seen ?? null,
      lastSeen: item.last_seen ?? null,
      isBroken: Boolean(item.is_broken),
      isNew: Boolean(item.is_new),
      isLost: Boolean(item.is_lost),
      pageFromRank: typeof item.page_from_rank === 'number' ? item.page_from_rank : null,
    }));

  const anchorCounts = new Map<string, number>();
  for (const row of rows) {
    const anchor = row.anchorText.trim() || '(no anchor text)';
    anchorCounts.set(anchor, (anchorCounts.get(anchor) ?? 0) + 1);
  }
  const totalRows = rows.length || 1;
  const anchors = [...anchorCounts.entries()]
    .map(([label, count]) => ({
      label,
      count,
      percentage: Math.round((count / totalRows) * 1000) / 10,
    }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 15);

  const domainCounts = new Map<string, { backlinks: number; rank: number | null }>();
  for (const row of rows) {
    if (!row.sourceDomain) continue;
    const existing = domainCounts.get(row.sourceDomain) ?? { backlinks: 0, rank: row.pageFromRank };
    existing.backlinks += 1;
    if (existing.rank === null && row.pageFromRank !== null) existing.rank = row.pageFromRank;
    domainCounts.set(row.sourceDomain, existing);
  }
  const topDomains = [...domainCounts.entries()]
    .map(([sourceDomain, value]) => ({ domain: sourceDomain, ...value }))
    .sort((a, b) => b.backlinks - a.backlinks)
    .slice(0, 15);

  const follow = rows.filter((row) => !row.nofollow).length;
  const nofollow = rows.filter((row) => row.nofollow).length;
  const followDistribution =
    rows.length > 0
      ? [
          { label: 'Follow', count: follow, percentage: Math.round((follow / rows.length) * 1000) / 10 },
          { label: 'Nofollow / sponsored / UGC', count: nofollow, percentage: Math.round((nofollow / rows.length) * 1000) / 10 },
        ]
      : [];

  const spam = typeof summary.backlinks_spam_score === 'number' ? summary.backlinks_spam_score : null;
  const broken = typeof summary.broken_backlinks === 'number' ? summary.broken_backlinks : 0;
  const total = typeof summary.backlinks === 'number' ? summary.backlinks : null;
  const signals: BacklinkResult['risk']['signals'] = [
    {
      label: 'Spam score',
      detail: spam === null ? 'The provider did not return a spam score.' : `${spam}/100 from DataForSEO.`,
      level: spam === null ? 'info' : spam >= 50 ? 'high' : spam >= 25 ? 'warn' : 'info',
    },
    {
      label: 'Broken backlinks',
      detail:
        total && total > 0
          ? `${broken} of ${total} crawled backlinks point at broken pages.`
          : 'No broken-backlink count was returned.',
      level: total && total > 0 && broken / total > 0.25 ? 'warn' : 'info',
    },
    {
      label: 'Link diversity',
      detail:
        typeof summary.referring_domains === 'number'
          ? `${summary.referring_domains} referring domains were reported.`
          : 'Referring-domain count was not available.',
      level: 'info',
    },
  ];
  const highSignals = signals.filter((signal) => signal.level === 'high').length;
  const warnSignals = signals.filter((signal) => signal.level === 'warn').length;
  const riskLevel: BacklinkResult['risk']['level'] =
    spam === null ? 'unknown' : highSignals > 0 ? 'elevated' : warnSignals > 0 ? 'moderate' : 'low';

  return {
    target: domain,
    checkedAt,
    provider: 'DataForSEO',
    summary: [
      providerMetric('rank', 'DataForSEO rank (0–1000)', summary.rank, checkedAt),
      providerMetric('backlinks', 'Backlinks', summary.backlinks, checkedAt),
      providerMetric('referring-domains', 'Referring domains', summary.referring_domains, checkedAt),
      providerMetric('referring-pages', 'Referring pages', summary.referring_pages, checkedAt),
      providerMetric('referring-ips', 'Referring IPs', summary.referring_ips, checkedAt),
      providerMetric('spam-score', 'Backlinks spam score', summary.backlinks_spam_score, checkedAt),
      providerMetric('broken-backlinks', 'Broken backlinks', summary.broken_backlinks, checkedAt),
      providerMetric('crawled-pages', 'Crawled pages', summary.crawled_pages, checkedAt),
    ],
    anchors,
    topDomains,
    followDistribution,
    rows,
    risk: {
      level: riskLevel,
      signals,
      explanation:
        riskLevel === 'unknown'
          ? 'A risk assessment requires a provider spam score. SEOGram does not estimate link risk without one.'
          : 'This is a provider-based heuristic, not a Google penalty prediction. Review new or unusual links before taking action.',
    },
    notes: [
      'Backlink counts are provider estimates and differ between indexes.',
      'DataForSEO rank is on a 0–1000 scale and is not Moz Domain Authority or Ahrefs Domain Rating.',
      rows.length === 0 ? 'The provider returned no link rows for this target.' : 'The link table shows up to 50 rows ordered by source page rank.',
      'SEOGram does not disavow links or modify your site.',
    ],
  };
}

function providerMetric(
  id: string,
  label: string,
  value: number | null | undefined,
  checkedAt: string
): { id: string; label: string; value: string | null; numericValue: number | null; availability: 'available' | 'unavailable'; provider: string; checkedAt: string } {
  const numeric = typeof value === 'number' && Number.isFinite(value) ? value : null;
  return {
    id,
    label,
    value: numeric === null ? null : new Intl.NumberFormat('en-US').format(numeric),
    numericValue: numeric,
    availability: numeric === null ? 'unavailable' : 'available',
    provider: 'DataForSEO',
    checkedAt,
  };
}

interface DomainRankItem {
  rank?: number;
  metrics?: {
    organic?: {
      etv?: number;
      count?: number;
      pos_1?: number;
      pos_2_3?: number;
      pos_4_10?: number;
      pos_11_20?: number;
      pos_21_30?: number;
      pos_31_40?: number;
      pos_41_50?: number;
      pos_51_60?: number;
      pos_61_70?: number;
      pos_71_80?: number;
      pos_81_90?: number;
      pos_91_100?: number;
      estimated_paid_traffic_cost?: number;
    };
    paid?: { count?: number; etv?: number };
  };
  location_code?: number;
  language_code?: string;
}

export async function fetchDomainOverview(domain: string): Promise<DomainMetricsResult> {
  if (!isDataForSeoConfigured()) {
    throw new SeoGramError('PROVIDER_NOT_CONFIGURED', 'Data unavailable – connect a supported data provider.', 503, {
      detail:
        'Domain rank and organic keyword estimates require DataForSEO. SEOGram shows measured crawl signals without provider credentials.',
    });
  }
  const checkedAt = new Date().toISOString();
  const [summaryResults, rankResults] = await Promise.all([
    dataForSeoRequest<BacklinksSummaryItem>('/backlinks/summary/live', [
      { target: domain, internal_list_limit: 10 },
    ]).catch(() => [] as BacklinksSummaryItem[]),
    dataForSeoRequest<DomainRankItem>('/dataforseo_labs/google/domain_rank_overview/live', [
      { target: domain, location_code: 2840, language_code: 'en' },
    ]).catch(() => [] as DomainRankItem[]),
  ]);
  const summary = summaryResults[0] ?? {};
  const rank = rankResults[0] ?? {};
  const organic = rank.metrics?.organic;

  const metrics: DomainMetric[] = [
    {
      id: 'rank',
      label: 'DataForSEO rank',
      value: typeof summary.rank === 'number' ? new Intl.NumberFormat('en-US').format(summary.rank) : null,
      numericValue: typeof summary.rank === 'number' ? summary.rank : null,
      availability: typeof summary.rank === 'number' ? 'available' : 'unavailable',
      provider: 'DataForSEO',
      checkedAt,
      note: '0–1000 provider scale. Not Domain Authority or Domain Rating.',
    },
    {
      id: 'referring-domains',
      label: 'Referring domains',
      value:
        typeof summary.referring_domains === 'number'
          ? new Intl.NumberFormat('en-US').format(summary.referring_domains)
          : null,
      numericValue: typeof summary.referring_domains === 'number' ? summary.referring_domains : null,
      availability: typeof summary.referring_domains === 'number' ? 'available' : 'unavailable',
      provider: 'DataForSEO',
      checkedAt,
    },
    {
      id: 'backlinks',
      label: 'Backlinks',
      value:
        typeof summary.backlinks === 'number'
          ? new Intl.NumberFormat('en-US').format(summary.backlinks)
          : null,
      numericValue: typeof summary.backlinks === 'number' ? summary.backlinks : null,
      availability: typeof summary.backlinks === 'number' ? 'available' : 'unavailable',
      provider: 'DataForSEO',
      checkedAt,
    },
    {
      id: 'organic-keywords',
      label: 'Organic keywords (US)',
      value:
        typeof organic?.count === 'number' ? new Intl.NumberFormat('en-US').format(organic.count) : null,
      numericValue: typeof organic?.count === 'number' ? organic.count : null,
      availability: typeof organic?.count === 'number' ? 'available' : 'unavailable',
      provider: 'DataForSEO Labs',
      checkedAt,
      note: 'Estimated from DataForSEO’s US database, not from Search Console.',
    },
    {
      id: 'organic-traffic',
      label: 'Estimated organic traffic (US)',
      value: typeof organic?.etv === 'number' ? new Intl.NumberFormat('en-US').format(organic.etv) : null,
      numericValue: typeof organic?.etv === 'number' ? organic.etv : null,
      availability: typeof organic?.etv === 'number' ? 'available' : 'unavailable',
      provider: 'DataForSEO Labs',
      checkedAt,
      note: 'Provider estimate, not analytics data.',
    },
    {
      id: 'top-3',
      label: 'Top 3 positions (US)',
      value:
        typeof organic?.pos_1 === 'number' || typeof organic?.pos_2_3 === 'number'
          ? new Intl.NumberFormat('en-US').format((organic?.pos_1 ?? 0) + (organic?.pos_2_3 ?? 0))
          : null,
      numericValue:
        typeof organic?.pos_1 === 'number' || typeof organic?.pos_2_3 === 'number'
          ? (organic?.pos_1 ?? 0) + (organic?.pos_2_3 ?? 0)
          : null,
      availability:
        typeof organic?.pos_1 === 'number' || typeof organic?.pos_2_3 === 'number'
          ? 'available'
          : 'unavailable',
      provider: 'DataForSEO Labs',
      checkedAt,
    },
  ];

  return {
    domain,
    checkedAt,
    metrics,
    providerNotes: [
      'All provider metrics can differ from other SEO tools because each index crawls a different sample of the web.',
      'Search Console data requires connecting the site owner’s Google account and is not available here.',
      'Moz Domain Authority, Ahrefs Domain Rating, and SEMrush Authority Score are not integrated and are never estimated.',
    ],
  };
}

interface KeywordIdeaItem {
  keyword?: string;
  keyword_info?: {
    search_volume?: number | null;
    cpc?: number | null;
    competition?: number | null;
    competition_level?: string | null;
    monthly_searches?: { year?: number; month?: number; search_volume?: number }[] | null;
  };
  keyword_properties?: { keyword_difficulty?: number | null };
  search_intent_info?: { main_intent?: string | null };
}

export async function fetchKeywordIdeas(
  seed: string,
  locationCode = 2840,
  languageCode = 'en',
  limit = 40
): Promise<KeywordRow[]> {
  if (!isDataForSeoConfigured()) {
    throw new SeoGramError('PROVIDER_NOT_CONFIGURED', 'Data unavailable – connect a supported data provider.', 503);
  }
  const results = await dataForSeoRequest<{ items?: KeywordIdeaItem[] }>(
    '/dataforseo_labs/google/keyword_ideas/live',
    [
      {
        keywords: [seed],
        location_code: locationCode,
        language_code: languageCode,
        limit,
        include_serp_info: false,
        include_clickstream_data: false,
      },
    ],
    30_000
  );
  const items = results[0]?.items ?? [];
  return items
    .filter((item) => Boolean(item.keyword?.trim()))
    .map((item) => {
      const info = item.keyword_info ?? {};
      const trend =
        info.monthly_searches
          ?.slice()
          .sort((a, b) => (a.year ?? 0) - (b.year ?? 0) || (a.month ?? 0) - (b.month ?? 0))
          .slice(-12)
          .map((entry) => entry.search_volume ?? 0) ?? [];
      return {
        keyword: item.keyword as string,
        searchVolume: typeof info.search_volume === 'number' ? info.search_volume : null,
        difficulty:
          typeof item.keyword_properties?.keyword_difficulty === 'number'
            ? item.keyword_properties.keyword_difficulty
            : null,
        cpc: typeof info.cpc === 'number' ? info.cpc : null,
        competition: typeof info.competition === 'number' ? info.competition : null,
        competitionLevel: info.competition_level ?? null,
        intent: item.search_intent_info?.main_intent ?? classifySearchIntent(item.keyword as string),
        intentSource: item.search_intent_info?.main_intent ? 'provider' : 'estimated',
        source: 'dataforseo' as const,
        trend,
      };
    });
}
