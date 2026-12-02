import { parseRobotsTxt, isPathAllowed, summarizeRobotsRules, type ParsedRobots } from '@/lib/seogram/parsers/robots';
import { parseSitemapXml } from '@/lib/seogram/parsers/sitemap';
import { cacheKey, getOrSetCached } from '@/lib/seogram/security/cache';
import { safeFetch } from '@/lib/seogram/security/url';
import type { RobotsAudit, SitemapAudit } from '@/types/seogram';

export interface RobotsFetchResult {
  audit: RobotsAudit;
  parsed: ParsedRobots | null;
  content: string;
}

function emptyRobots(url: string, status: number | null, error?: string): RobotsAudit {
  return {
    exists: false,
    url,
    status,
    sitemaps: [],
    disallow: [],
    allow: [],
    crawlDelay: null,
    blocksAll: false,
    error,
  };
}

export async function fetchRobotsTxt(origin: string): Promise<RobotsFetchResult> {
  const robotsUrl = new URL('/robots.txt', origin).toString();
  const key = cacheKey('robots', origin);
  return getOrSetCached(key, 5 * 60_000, async () => {
    let result: Awaited<ReturnType<typeof safeFetch>>;
    try {
      result = await safeFetch(robotsUrl, {
        maxBytes: 512 * 1024,
        timeoutMs: 8_000,
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'robots.txt could not be fetched.';
      return {
        audit: emptyRobots(robotsUrl, null, message),
        parsed: { ...parseRobotsTxt(''), exists: false, status: null },
        content: '',
      };
    }

    if (result.status >= 400) {
      const isMissing = result.status === 404 || result.status === 410;
      const parsed = { ...parseRobotsTxt(''), exists: false, status: result.status };
      return {
        audit: emptyRobots(
          result.finalUrl,
          result.status,
          isMissing ? 'No robots.txt was found. All paths are crawlable by default.' : `robots.txt returned ${result.status}.`
        ),
        parsed,
        content: '',
      };
    }

    const parsed = {
      ...parseRobotsTxt(result.body),
      exists: true,
      status: result.status,
    };
    const summary = summarizeRobotsRules(parsed, '*');
    let blocksAll = false;
    try {
      blocksAll = !isPathAllowed(parsed, '/', '*').allowed;
    } catch {
      blocksAll = false;
    }

    return {
      audit: {
        exists: true,
        url: result.finalUrl,
        status: result.status,
        sitemaps: parsed.sitemaps,
        disallow: summary.disallow,
        allow: summary.allow,
        crawlDelay: summary.crawlDelay,
        blocksAll,
        error: parsed.errors.length ? parsed.errors.join(' ') : undefined,
      },
      parsed,
      content: result.body,
    };
  });
}

export interface SitemapFetchResult {
  audit: SitemapAudit;
  content: string;
  entries: ReturnType<typeof parseSitemapXml>['urls'];
  childSitemaps: string[];
  parsed: ReturnType<typeof parseSitemapXml> | null;
}

function emptySitemap(url: string, status: number | null, errors: string[] = []): SitemapAudit {
  return {
    exists: false,
    url,
    status,
    type: null,
    urlCount: 0,
    childSitemaps: 0,
    errors,
  };
}

export async function fetchSiteSitemap(origin: string, robots: RobotsAudit): Promise<SitemapFetchResult> {
  const key = cacheKey('sitemap', origin, robots.sitemaps.join(','));
  return getOrSetCached(key, 10 * 60_000, async () => {
    const candidates = [
      ...robots.sitemaps.slice(0, 3),
      new URL('/sitemap.xml', origin).toString(),
      new URL('/sitemap_index.xml', origin).toString(),
    ].filter((value, index, values) => values.indexOf(value) === index);

    let lastUrl = candidates[0] ?? new URL('/sitemap.xml', origin).toString();
    let lastStatus: number | null = null;
    let lastError = 'No XML sitemap was found.';

    for (const candidate of candidates) {
      lastUrl = candidate;
      let result: Awaited<ReturnType<typeof safeFetch>>;
      try {
        result = await safeFetch(candidate, {
          maxBytes: 2 * 1024 * 1024,
          timeoutMs: 10_000,
        });
      } catch (error) {
        lastError = error instanceof Error ? error.message : 'The sitemap could not be fetched.';
        continue;
      }
      lastStatus = result.status;
      if (result.status >= 400) {
        lastError = `Sitemap returned ${result.status}.`;
        continue;
      }
      const parsed = parseSitemapXml(result.body);
      if (!parsed.type) {
        lastError = parsed.errors[0] ?? 'The document is not a valid sitemap.';
        continue;
      }
      return {
        audit: {
          exists: true,
          url: result.finalUrl,
          status: result.status,
          type: parsed.type,
          urlCount: parsed.urls.length,
          childSitemaps: parsed.sitemaps.length,
          errors: parsed.errors,
        },
        content: result.body,
        entries: parsed.urls,
        childSitemaps: parsed.sitemaps,
        parsed,
      };
    }

    return {
      audit: emptySitemap(lastUrl, lastStatus, [lastError]),
      content: '',
      entries: [],
      childSitemaps: [],
      parsed: null,
    };
  });
}
