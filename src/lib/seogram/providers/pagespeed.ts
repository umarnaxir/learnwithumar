import { SeoGramError } from '@/lib/seogram/security/errors';
import { validateUrlAndResolve } from '@/lib/seogram/security/url';
import type {
  PageSpeedFinding,
  PageSpeedMetric,
  PageSpeedReport,
  PageSpeedStrategy,
} from '@/types/seogram';

const PSI_ENDPOINT = 'https://www.googleapis.com/pagespeedonline/v5/runPagespeed';

interface PsiMetric {
  percentile?: number;
  category?: string;
  distributions?: { min: number; max: number; proportion: number }[];
}

interface PsiAudit {
  id?: string;
  title?: string;
  description?: string;
  score?: number | null;
  displayValue?: string;
  numericValue?: number;
  details?: {
    type?: string;
    overallSavingsMs?: number;
    overallSavingsBytes?: number;
    items?: Record<string, unknown>[];
  };
}

interface PsiResponse {
  id?: string;
  lighthouseResult?: {
    requestedUrl?: string;
    finalUrl?: string;
    finalDisplayedUrl?: string;
    lighthouseVersion?: string;
    fetchTime?: string;
    configSettings?: { formFactor?: string; emulatedFormFactor?: string };
    categories?: Record<string, { score?: number | null }>;
    audits?: Record<string, PsiAudit>;
  };
  loadingExperience?: {
    id?: string;
    overall_category?: string;
    metrics?: Record<string, PsiMetric>;
  };
  originLoadingExperience?: {
    overall_category?: string;
    metrics?: Record<string, PsiMetric>;
  };
}

const LAB_METRICS: {
  id: string;
  acronym: string;
  label: string;
  meaning: string;
  good: string;
  poor: string;
  format: (value: number) => string;
  thresholds: [number, number];
}[] = [
  {
    id: 'first-contentful-paint',
    acronym: 'FCP',
    label: 'First Contentful Paint',
    meaning:
      'The time until the browser renders the first piece of text or image content. It tells visitors that the page is actually loading.',
    good: 'Under 1.8 seconds',
    poor: 'Over 3.0 seconds',
    format: (value) => `${(value / 1000).toFixed(2)} s`,
    thresholds: [1800, 3000],
  },
  {
    id: 'largest-contentful-paint',
    acronym: 'LCP',
    label: 'Largest Contentful Paint',
    meaning:
      'The time until the largest visible content element (usually a hero image or heading) finishes rendering. It is the core perceived-loading metric.',
    good: 'Under 2.5 seconds',
    poor: 'Over 4.0 seconds',
    format: (value) => `${(value / 1000).toFixed(2)} s`,
    thresholds: [2500, 4000],
  },
  {
    id: 'total-blocking-time',
    acronym: 'TBT',
    label: 'Total Blocking Time',
    meaning:
      'The total time the main thread is blocked by long tasks after first paint. High TBT makes taps and typing feel delayed.',
    good: 'Under 200 milliseconds',
    poor: 'Over 600 milliseconds',
    format: (value) => `${Math.round(value)} ms`,
    thresholds: [200, 600],
  },
  {
    id: 'cumulative-layout-shift',
    acronym: 'CLS',
    label: 'Cumulative Layout Shift',
    meaning:
      'How much visible content moves unexpectedly while the page loads. Layout shifts cause mis-taps and make reading frustrating.',
    good: 'Under 0.1',
    poor: 'Over 0.25',
    format: (value) => value.toFixed(3),
    thresholds: [0.1, 0.25],
  },
  {
    id: 'speed-index',
    acronym: 'SI',
    label: 'Speed Index',
    meaning:
      'How quickly visible content is populated during loading. It is a weighted average of how much is painted over time.',
    good: 'Under 3.4 seconds',
    poor: 'Over 5.8 seconds',
    format: (value) => `${(value / 1000).toFixed(2)} s`,
    thresholds: [3400, 5800],
  },
  {
    id: 'interactive',
    acronym: 'TTI',
    label: 'Time to Interactive',
    meaning:
      'The time until the page is usable: content is rendered, event handlers are attached, and the main thread is responsive.',
    good: 'Under 3.8 seconds',
    poor: 'Over 7.3 seconds',
    format: (value) => `${(value / 1000).toFixed(2)} s`,
    thresholds: [3800, 7300],
  },
];

const FIELD_METRICS: {
  key: string;
  acronym: string;
  label: string;
  meaning: string;
  good: string;
  poor: string;
  format: (value: number) => string;
  thresholds: [number, number];
}[] = [
  {
    key: 'LARGEST_CONTENTFUL_PAINT_MS',
    acronym: 'LCP',
    label: 'Largest Contentful Paint (field)',
    meaning:
      'Real Chrome users’ 75th-percentile loading experience for the largest visible element over the last 28 days.',
    good: '75% of visits under 2.5 seconds',
    poor: '75th percentile over 4.0 seconds',
    format: (value) => `${(value / 1000).toFixed(2)} s`,
    thresholds: [2500, 4000],
  },
  {
    key: 'INTERACTION_TO_NEXT_PAINT',
    acronym: 'INP',
    label: 'Interaction to Next Paint (field)',
    meaning:
      'The 75th-percentile responsiveness of real interactions. It replaced First Input Delay as a Core Web Vital in March 2024.',
    good: '75% of interactions under 200 milliseconds',
    poor: '75th percentile over 500 milliseconds',
    format: (value) => `${Math.round(value)} ms`,
    thresholds: [200, 500],
  },
  {
    key: 'CUMULATIVE_LAYOUT_SHIFT_SCORE',
    acronym: 'CLS',
    label: 'Cumulative Layout Shift (field)',
    meaning: 'Real Chrome users’ 75th-percentile layout stability score.',
    good: '75th percentile under 0.1',
    poor: '75th percentile over 0.25',
    format: (value) => (value / 100).toFixed(3),
    thresholds: [10, 25],
  },
  {
    key: 'FIRST_CONTENTFUL_PAINT_MS',
    acronym: 'FCP',
    label: 'First Contentful Paint (field)',
    meaning: 'Real Chrome users’ 75th-percentile time to first visible content.',
    good: '75% of visits under 1.8 seconds',
    poor: '75th percentile over 3.0 seconds',
    format: (value) => `${(value / 1000).toFixed(2)} s`,
    thresholds: [1800, 3000],
  },
  {
    key: 'EXPERIMENTAL_TIME_TO_FIRST_BYTE',
    acronym: 'TTFB',
    label: 'Time to First Byte (field)',
    meaning:
      'Real Chrome users’ 75th-percentile server response time. A slow TTFB delays every other loading milestone.',
    good: '75% of visits under 800 milliseconds',
    poor: '75th percentile over 1.8 seconds',
    format: (value) => `${Math.round(value)} ms`,
    thresholds: [800, 1800],
  },
];

function categoryToStatus(
  category: string | undefined,
  score: number | null
): { status: PageSpeedMetric['status']; numeric: number | null } {
  if (category) {
    const normalized = category.toLowerCase();
    if (normalized === 'fast') return { status: 'fast', numeric: score };
    if (normalized === 'average') return { status: 'average', numeric: score };
    if (normalized === 'slow') return { status: 'slow', numeric: score };
  }
  if (score === null) return { status: 'none', numeric: null };
  if (score >= 0.9) return { status: 'fast', numeric: score };
  if (score >= 0.5) return { status: 'average', numeric: score };
  return { status: 'slow', numeric: score };
}

function labMetric(audit: PsiAudit | undefined, definition: (typeof LAB_METRICS)[number]): PageSpeedMetric | null {
  if (!audit) return null;
  const numericValue = typeof audit.numericValue === 'number' ? audit.numericValue : null;
  if (numericValue === null) return null;
  const score = typeof audit.score === 'number' ? audit.score : null;
  const displayValue = audit.displayValue || definition.format(numericValue);
  return {
    id: definition.id,
    label: definition.label,
    acronym: definition.acronym,
    displayValue,
    numericValue,
    score,
    status: categoryToStatus(undefined, score).status,
    meaning: definition.meaning,
    good: definition.good,
    poor: definition.poor,
    source: 'lab',
  };
}

function fieldMetric(key: string, metric: PsiMetric | undefined, definition: (typeof FIELD_METRICS)[number]): PageSpeedMetric | null {
  if (!metric || typeof metric.percentile !== 'number') return null;
  const percentile = metric.percentile;
  const status = categoryToStatus(metric.category, null).status;
  return {
    id: `field-${key.toLowerCase()}`,
    label: definition.label,
    acronym: definition.acronym,
    displayValue: definition.format(percentile),
    numericValue: percentile,
    score: null,
    status,
    meaning: definition.meaning,
    good: definition.good,
    poor: definition.poor,
    source: 'field',
  };
}

function findingFromAudit(audit: PsiAudit): PageSpeedFinding | null {
  if (!audit.id || !audit.title) return null;
  const items: { label: string; value: string; url?: string }[] = [];
  for (const item of audit.details?.items ?? []) {
    if (items.length >= 8) break;
    const label =
      (typeof item.url === 'string' && item.url) ||
      (typeof item.node === 'string' && item.node) ||
      (typeof item.source === 'string' && item.source) ||
      (typeof item.selector === 'string' && item.selector) ||
      (typeof item.name === 'string' && item.name) ||
      '';
    const value =
      (typeof item.wastedBytes === 'number' && `${(item.wastedBytes / 1024).toFixed(1)} KB wasted`) ||
      (typeof item.wastedMs === 'number' && `${Math.round(item.wastedMs)} ms wasted`) ||
      (typeof item.totalBytes === 'number' && `${(item.totalBytes / 1024).toFixed(1)} KB`) ||
      (typeof item.duration === 'number' && `${Math.round(item.duration)} ms`) ||
      '';
    if (!label && !value) continue;
    items.push({
      label: String(label).slice(0, 180),
      value,
      url: typeof item.url === 'string' ? item.url : undefined,
    });
  }
  return {
    id: audit.id,
    title: audit.title,
    description: audit.description ?? '',
    score: typeof audit.score === 'number' ? audit.score : null,
    displayValue: audit.displayValue ?? null,
    savingsMs: typeof audit.details?.overallSavingsMs === 'number' ? audit.details.overallSavingsMs : null,
    savingsBytes:
      typeof audit.details?.overallSavingsBytes === 'number' ? audit.details.overallSavingsBytes : null,
    items,
  };
}

const SKIP_AUDITS = new Set([
  'first-contentful-paint',
  'largest-contentful-paint',
  'total-blocking-time',
  'cumulative-layout-shift',
  'speed-index',
  'interactive',
  'max-potential-fid',
  'network-requests',
  'network-rtt',
  'network-server-latency',
  'main-thread-tasks',
  'diagnostics',
  'metrics',
  'screenshot-thumbnails',
  'final-screenshot',
  'full-page-screenshot',
  'timing-budget',
  'resource-summary',
  'third-party-summary',
  'largest-contentful-paint-element',
  'layout-shift-elements',
  'lcp-lazy-loaded',
  'prioritize-lcp-image',
  'non-composited-animations',
  'unsized-images',
]);

export async function fetchPageSpeed(input: {
  url: string;
  strategy: PageSpeedStrategy;
}): Promise<PageSpeedReport> {
  const validated = await validateUrlAndResolve(input.url);
  const apiKey = process.env.PAGESPEED_API_KEY?.trim();
  const endpoint = new URL(PSI_ENDPOINT);
  endpoint.searchParams.set('url', validated.url.toString());
  endpoint.searchParams.set('strategy', input.strategy);
  for (const category of ['performance', 'accessibility', 'best-practices', 'seo']) {
    endpoint.searchParams.append('category', category);
  }
  if (apiKey) endpoint.searchParams.set('key', apiKey);

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 45_000);
  let response: Response;
  try {
    response = await fetch(endpoint, {
      headers: { accept: 'application/json' },
      signal: controller.signal,
      cache: 'no-store',
    });
  } catch (error) {
    const aborted = error instanceof Error && error.name === 'AbortError';
    throw new SeoGramError(
      aborted ? 'PROVIDER_TIMEOUT' : 'PROVIDER_ERROR',
      aborted
        ? 'Google PageSpeed took too long to respond. Try again in a moment.'
        : 'Google PageSpeed could not be reached. Try again shortly.',
      504,
      { cause: error }
    );
  } finally {
    clearTimeout(timer);
  }

  if (response.status === 429) {
    throw new SeoGramError(
      'PROVIDER_QUOTA',
      apiKey
        ? 'The Google PageSpeed API quota for this key is exhausted. Wait for the quota to reset or use a different key.'
        : 'Google PageSpeed is currently rejecting anonymous requests because the shared quota is exhausted. Add a PAGESPEED_API_KEY environment variable to run PageSpeed tests.',
      429,
      {
        detail: apiKey
          ? 'The configured PAGESPEED_API_KEY has no remaining quota.'
          : 'PageSpeed requires a Google Cloud API key for reliable access. The audit engine and other SEOGram tools remain fully available.',
        retryAfterSeconds: 60,
      }
    );
  }

  if (!response.ok) {
    let detail = '';
    try {
      const payload = (await response.json()) as { error?: { message?: string; status?: string } };
      detail = payload.error?.message ?? '';
    } catch {
      detail = '';
    }
    throw new SeoGramError(
      'PROVIDER_ERROR',
      response.status === 400
        ? 'Google PageSpeed rejected that URL. Make sure it is publicly accessible and starts with http:// or https://.'
        : `Google PageSpeed returned an error (HTTP ${response.status}).`,
      502,
      { detail: detail.slice(0, 400) }
    );
  }

  let payload: PsiResponse;
  try {
    payload = (await response.json()) as PsiResponse;
  } catch (error) {
    throw new SeoGramError('PROVIDER_ERROR', 'Google PageSpeed returned an unreadable response.', 502, {
      cause: error,
    });
  }

  const lighthouse = payload.lighthouseResult;
  if (!lighthouse?.audits) {
    throw new SeoGramError('PROVIDER_ERROR', 'Google PageSpeed returned no Lighthouse results for that URL.', 502);
  }

  const categories = lighthouse.categories ?? {};
  const categoryScore = (key: string): number | null => {
    const value = categories[key]?.score;
    return typeof value === 'number' ? Math.round(value * 100) : null;
  };

  const audits = lighthouse.audits;
  const labMetrics = LAB_METRICS.map((definition) => labMetric(audits[definition.id], definition)).filter(
    (metric): metric is PageSpeedMetric => metric !== null
  );

  const fieldMetrics = FIELD_METRICS.map((definition) =>
    fieldMetric(definition.key, payload.loadingExperience?.metrics?.[definition.key], definition)
  ).filter((metric): metric is PageSpeedMetric => metric !== null);

  const opportunities: PageSpeedFinding[] = [];
  const diagnostics: PageSpeedFinding[] = [];
  const passed: PageSpeedFinding[] = [];

  for (const audit of Object.values(audits)) {
    if (!audit?.id || SKIP_AUDITS.has(audit.id)) continue;
    if (audit.details?.type === 'opportunity' && (audit.score ?? 1) < 1) {
      const finding = findingFromAudit(audit);
      if (finding && (finding.savingsMs || finding.savingsBytes || finding.items.length > 0)) {
        opportunities.push(finding);
      }
      continue;
    }
    if (typeof audit.score === 'number' && audit.score < 1) {
      const finding = findingFromAudit(audit);
      if (finding) diagnostics.push(finding);
      continue;
    }
    if (audit.score === 1 && audit.displayValue) {
      const finding = findingFromAudit(audit);
      if (finding) passed.push(finding);
    }
  }

  opportunities.sort((a, b) => (b.savingsMs ?? b.savingsBytes ?? 0) - (a.savingsMs ?? a.savingsBytes ?? 0));
  diagnostics.sort((a, b) => (a.score ?? 1) - (b.score ?? 1));

  const recommendations: { title: string; description: string; impact: string }[] = [];
  if (categoryScore('performance') !== null && (categoryScore('performance') as number) < 90) {
    recommendations.push({
      title: 'Prioritize the largest loading bottleneck',
      description:
        'Work through the opportunities list in order of estimated savings. Image delivery, render-blocking resources, and unused JavaScript usually provide the largest wins.',
      impact: 'High',
    });
  }
  if ((categoryScore('accessibility') ?? 100) < 100) {
    recommendations.push({
      title: 'Fix accessibility failures',
      description:
        'Accessibility findings often help SEO too: image alt text, form labels, heading order, and contrast all affect how content is understood.',
      impact: 'Medium',
    });
  }
  if ((categoryScore('seo') ?? 100) < 100) {
    recommendations.push({
      title: 'Resolve Lighthouse SEO checks',
      description:
        'Lighthouse tests crawlability, metadata, and mobile-friendliness. Treat its SEO findings as a baseline, not a complete SEO audit.',
      impact: 'Medium',
    });
  }
  if ((categoryScore('best-practices') ?? 100) < 100) {
    recommendations.push({
      title: 'Review browser best practices',
      description:
        'These checks cover HTTPS, console errors, deprecated APIs, and unsafe resources. They affect trust and can indirectly affect user experience.',
      impact: 'Low',
    });
  }
  if (fieldMetrics.length === 0) {
    recommendations.push({
      title: 'Field data is unavailable',
      description:
        'Chrome UX Report data requires enough real traffic. Keep using lab metrics and re-check after the site accumulates visitors. Low-traffic sites can still improve lab performance.',
      impact: 'Info',
    });
  }

  const notes: string[] = [
    'Lab metrics come from a single Lighthouse run with simulated network conditions. Real-user field metrics come from the Chrome UX Report when enough data exists.',
    'PageSpeed scores fluctuate between runs. Compare trends rather than a single point.',
    'SEOGram does not alter the PageSpeed response. All values shown are returned by Google.',
  ];
  if (!apiKey) {
    notes.push(
      'This request used the public PageSpeed quota without an API key. If Google rejects it, configure PAGESPEED_API_KEY on the server.'
    );
  }

  return {
    meta: {
      requestedUrl: validated.url.toString(),
      finalUrl: lighthouse.finalDisplayedUrl ?? lighthouse.finalUrl ?? validated.url.toString(),
      strategy: input.strategy,
      fetchedAt: new Date().toISOString(),
      lighthouseVersion: lighthouse.lighthouseVersion ?? null,
      formFactor: lighthouse.configSettings?.formFactor ?? lighthouse.configSettings?.emulatedFormFactor ?? null,
      fieldDataAvailable: fieldMetrics.length > 0,
      fieldOverallCategory: payload.loadingExperience?.overall_category ?? null,
    },
    scores: {
      performance: categoryScore('performance'),
      accessibility: categoryScore('accessibility'),
      bestPractices: categoryScore('best-practices'),
      seo: categoryScore('seo'),
    },
    lab: {
      metrics: labMetrics,
      passed: passed.slice(0, 12),
      failed: diagnostics.slice(0, 20),
      opportunities: opportunities.slice(0, 20),
      diagnostics: diagnostics.slice(0, 20),
    },
    field: {
      metrics: fieldMetrics,
    },
    recommendations,
    notes,
  };
}
