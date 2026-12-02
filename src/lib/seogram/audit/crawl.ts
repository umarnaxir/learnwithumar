import { analyzeFetchedPage, buildPageDetail } from '@/lib/seogram/analyzers/page';
import { buildPageScoreForPage } from '@/lib/seogram/analyzers/scoring';
import type { AnalyzedPage } from '@/lib/seogram/analyzers/types';
import { resolveHttpUrl } from '@/lib/seogram/parsers/html';
import { isPathAllowed, type ParsedRobots } from '@/lib/seogram/parsers/robots';
import { cacheKey, getOrSetCached } from '@/lib/seogram/security/cache';
import { withConcurrency } from '@/lib/seogram/security/concurrency';
import { SeoGramError } from '@/lib/seogram/security/errors';
import { SEOGRAM_USER_AGENT, normalizeTargetUrl, probeUrl, safeFetch } from '@/lib/seogram/security/url';
import { formatBytes } from '@/lib/seogram/utils/text';
import type {
  AuditCheckResult,
  AuditCrawlSummary,
  AuditImageSummary,
  AuditIssue,
  AuditMeta,
  AuditPageSummary,
  AuditResult,
  AuditSummary,
  BrokenLinkItem,
  CategoryScore,
  LinkAuditSummary,
  OnPageResult,
  PageDetail,
  PageSpeedReport,
  StructuredDataAudit,
} from '@/types/seogram';
import { fetchRobotsTxt, fetchSiteSitemap } from '@/lib/seogram/http/site';
import {
  aggregatePageChecks,
  aggregateSiteChecks,
  buildCategoryScores,
  buildIssues,
  buildMethodology,
  buildSummary,
  overallScore,
} from '@/lib/seogram/analyzers/scoring';

const SKIP_EXTENSIONS = new Set([
  'pdf', 'zip', 'rar', '7z', 'tar', 'gz', 'exe', 'dmg', 'pkg', 'msi',
  'jpg', 'jpeg', 'png', 'gif', 'webp', 'avif', 'svg', 'ico', 'bmp', 'tiff',
  'mp4', 'mov', 'avi', 'mkv', 'webm', 'mp3', 'wav', 'ogg', 'flac',
  'css', 'js', 'mjs', 'json', 'xml', 'txt', 'csv', 'rss', 'atom',
  'woff', 'woff2', 'ttf', 'otf', 'eot',
  'doc', 'docx', 'xls', 'xlsx', 'ppt', 'pptx',
]);

const SKIP_PATH_SEGMENTS = ['/wp-admin', '/wp-login', '/cart', '/checkout', '/account', '/login', '/signin', '/logout', '/feed', '/rss'];

function siteKey(hostname: string): string {
  return hostname.toLowerCase().replace(/^www\./, '');
}

function comparableUrl(value: string): string | null {
  try {
    const url = new URL(value);
    url.hash = '';
    // Ignore common tracking parameters for duplicate detection.
    for (const key of [...url.searchParams.keys()]) {
      if (/^(utm_|fbclid|gclid|mc_|ref|source)/i.test(key)) url.searchParams.delete(key);
    }
    const path = url.pathname.replace(/\/+$/, '') || '/';
    return `${url.origin}${path}${url.search}`;
  } catch {
    return null;
  }
}

function isCrawlableUrl(value: string, site: string): boolean {
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return false;
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') return false;
  if (siteKey(url.hostname) !== site) return false;
  if (url.port && url.port !== '80' && url.port !== '443') return false;
  const path = url.pathname.toLowerCase();
  const extension = path.split('/').pop()?.split('.').pop() ?? '';
  if (SKIP_EXTENSIONS.has(extension) && !path.endsWith('/')) return false;
  if (SKIP_PATH_SEGMENTS.some((segment) => path.startsWith(segment))) return false;
  return true;
}

function normalizePath(value: string): string {
  try {
    const url = new URL(value);
    return `${url.pathname}${url.search}` || '/';
  } catch {
    return value;
  }
}

export function pageSummary(page: AnalyzedPage, context: { targetKeyword?: string }): AuditPageSummary {
  const score = buildPageScoreForPage(page, { targetKeyword: context.targetKeyword, robots: null });
  return {
    url: page.requestedUrl,
    finalUrl: page.finalUrl,
    status: page.status,
    ok: page.ok,
    depth: page.depth,
    title: page.parsed.title,
    titleLength: page.parsed.title?.length ?? 0,
    metaDescription: page.parsed.metaDescription,
    metaDescriptionLength: page.parsed.metaDescription?.length ?? 0,
    h1: page.parsed.headings.h1[0] ?? null,
    h1Count: page.parsed.headings.h1.length,
    wordCount: page.parsed.wordCount,
    images: page.parsed.images.length,
    missingAlt: page.missingAlt,
    internalLinks: page.internalLinks,
    externalLinks: page.externalLinks,
    canonical: page.canonical,
    metaRobots: page.parsed.metaRobots,
    indexable: page.indexable,
    responseTimeMs: page.responseTimeMs,
    htmlBytes: page.htmlBytes,
    contentType: page.contentType,
    redirects: page.redirects.length,
    structuredDataTypes: page.structuredData.types,
    overallScore: score.score,
    issues: score.issues,
  };
}

function duplicateGroups(pages: AnalyzedPage[], selector: (page: AnalyzedPage) => string | null) {
  const groups = new Map<string, string[]>();
  for (const page of pages) {
    const value = selector(page)?.trim();
    if (!value) continue;
    const key = value.toLowerCase();
    const existing = groups.get(key) ?? [];
    existing.push(page.finalUrl);
    groups.set(key, existing);
  }
  return [...groups.entries()]
    .filter(([, urls]) => urls.length > 1)
    .map(([value, urls]) => ({ value, urls }));
}

function contentShingles(page: AnalyzedPage): Set<string> {
  const words = page.parsed.bodyText
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((word) => word.length > 3);
  const shingles = new Set<string>();
  for (let index = 0; index < words.length - 2; index += 1) {
    shingles.add(`${words[index]} ${words[index + 1]} ${words[index + 2]}`);
  }
  return shingles;
}

function similarity(a: Set<string>, b: Set<string>): number {
  if (a.size === 0 || b.size === 0) return 0;
  let intersection = 0;
  for (const value of a) if (b.has(value)) intersection += 1;
  return intersection / Math.min(a.size, b.size);
}

function duplicateContentGroups(pages: AnalyzedPage[]): string[][] {
  const candidates = pages.filter((page) => page.parsed.wordCount >= 80);
  const shingles = new Map<string, Set<string>>();
  for (const page of candidates) shingles.set(page.finalUrl, contentShingles(page));
  const groups: string[][] = [];
  const assigned = new Set<string>();
  for (let i = 0; i < candidates.length; i += 1) {
    const a = candidates[i];
    if (!a || assigned.has(a.finalUrl)) continue;
    const group = [a.finalUrl];
    for (let j = i + 1; j < candidates.length; j += 1) {
      const b = candidates[j];
      if (!b || assigned.has(b.finalUrl)) continue;
      const first = shingles.get(a.finalUrl);
      const second = shingles.get(b.finalUrl);
      if (first && second && similarity(first, second) >= 0.82) {
        group.push(b.finalUrl);
        assigned.add(b.finalUrl);
      }
    }
    if (group.length > 1) {
      assigned.add(a.finalUrl);
      groups.push(group);
    }
  }
  return groups;
}

interface CrawlDiscoveredLink {
  url: string;
  sourceUrl: string;
  anchorText: string;
  type: 'internal' | 'external';
}

interface CrawlOutput {
  pages: AnalyzedPage[];
  failures: { url: string; error: string }[];
  discoveredLinks: CrawlDiscoveredLink[];
}

async function crawlSite(
  startUrl: string,
  maxPages: number,
  maxDepth: number,
  parsedRobots: ParsedRobots | null
): Promise<CrawlOutput> {
  const site = siteKey(new URL(startUrl).hostname);
  const queue: { url: string; depth: number }[] = [{ url: startUrl, depth: 0 }];
  const seen = new Set<string>([comparableUrl(startUrl) ?? startUrl]);
  const pages: AnalyzedPage[] = [];
  const failures: { url: string; error: string }[] = [];
  const discoveredLinks: CrawlDiscoveredLink[] = [];

  while (queue.length > 0 && pages.length < maxPages) {
    const batch = queue.splice(0, Math.min(3, maxPages - pages.length));
    const results = await Promise.allSettled(
      batch.map((item) =>
        withConcurrency('seogram-fetch', 6, async () => {
          const result = await safeFetch(item.url, { maxBytes: 2 * 1024 * 1024, timeoutMs: 12_000 });
          return { item, result };
        })
      )
    );

    for (let index = 0; index < results.length; index += 1) {
      const outcome = results[index];
      const item = batch[index];
      if (!item) continue;
      if (outcome.status === 'rejected') {
        const error = outcome.reason instanceof Error ? outcome.reason.message : 'The page could not be fetched.';
        failures.push({ url: item.url, error });
        continue;
      }
      const { result } = outcome.value;
      const contentType = result.headers['content-type'] ?? '';
      if (result.ok && contentType && !/html|text\/plain|application\/xhtml/i.test(contentType)) {
        continue;
      }
      const page = analyzeFetchedPage(result, item.url, { depth: item.depth });
      pages.push(page);

      if (!result.ok || !/html/i.test(contentType)) continue;
      for (const anchor of page.parsed.anchors) {
        if (!anchor.absoluteHref) continue;
        const type = anchor.type === 'external' ? 'external' : 'internal';
        if (discoveredLinks.length < 5000) {
          discoveredLinks.push({
            url: anchor.absoluteHref,
            sourceUrl: page.finalUrl,
            anchorText: anchor.text.slice(0, 120),
            type,
          });
        }
        if (type !== 'internal' || item.depth >= maxDepth) continue;
        if (!isCrawlableUrl(anchor.absoluteHref, site)) continue;
        if (parsedRobots) {
          try {
            const url = new URL(anchor.absoluteHref);
            if (!isPathAllowed(parsedRobots, `${url.pathname}${url.search}`, '*').allowed) continue;
          } catch {
            // ignore path parsing failures during discovery
          }
        }
        const key = comparableUrl(anchor.absoluteHref);
        if (!key || seen.has(key)) continue;
        seen.add(key);
        if (queue.length >= maxPages * 4) continue;
        queue.push({ url: anchor.absoluteHref, depth: item.depth + 1 });
      }
    }
  }

  return { pages, failures, discoveredLinks };
}

interface AuditOptions {
  maxPages: number;
  maxDepth: number;
  targetKeyword?: string;
}

export async function runAudit(input: string, options: AuditOptions): Promise<AuditResult> {
  const started = performance.now();
  const normalized = normalizeTargetUrl(input);
  const key = cacheKey('audit', normalized.toString(), options.maxPages, options.maxDepth, options.targetKeyword ?? '');
  return getOrSetCached(key, 5 * 60_000, async () => {
    const robotsResult = await fetchRobotsTxt(normalized.origin);
    const sitemapResult = await fetchSiteSitemap(normalized.origin, robotsResult.audit);
    const crawl = await crawlSite(
      normalized.toString(),
      options.maxPages,
      options.maxDepth,
      robotsResult.parsed
    );

    if (crawl.pages.length === 0) {
      const failure = crawl.failures[0];
      throw new SeoGramError(
        'FETCH_FAILED',
        failure?.error || 'SEOGram could not load any pages from that website.',
        502
      );
    }

    const pages = crawl.pages;
    for (const page of pages) {
      page.duplicateTitle = false;
      page.duplicateDescription = false;
      page.similarContent = false;
    }

    const duplicateTitles = duplicateGroups(pages, (page) => page.parsed.title);
    const duplicateDescriptions = duplicateGroups(pages, (page) => page.parsed.metaDescription);
    const similarGroups = duplicateContentGroups(pages);
    for (const page of pages) {
      page.duplicateTitle = duplicateTitles.some((group) => group.urls.includes(page.finalUrl));
      page.duplicateDescription = duplicateDescriptions.some((group) => group.urls.includes(page.finalUrl));
      page.similarContent = similarGroups.some((group) => group.includes(page.finalUrl));
    }

    const linkSample = await checkLinks(crawl.discoveredLinks, pages[0]?.finalUrl ?? normalized.toString());

    const allInternal = new Set<string>();
    const allExternal = new Set<string>();
    const externalDomains = new Map<string, number>();
    let totalInternal = 0;
    let totalExternal = 0;
    let nofollow = 0;
    for (const page of pages) {
      for (const anchor of page.parsed.anchors) {
        if (!anchor.absoluteHref) continue;
        if (anchor.type === 'internal') {
          totalInternal += 1;
          allInternal.add(anchor.absoluteHref);
        } else if (anchor.type === 'external') {
          totalExternal += 1;
          allExternal.add(anchor.absoluteHref);
          try {
            const host = new URL(anchor.absoluteHref).hostname.replace(/^www\./, '');
            externalDomains.set(host, (externalDomains.get(host) ?? 0) + 1);
          } catch {
            // ignore
          }
        }
        if (anchor.nofollow) nofollow += 1;
      }
    }

    const brokenInternal = linkSample.items.filter((item) => item.type === 'internal' && isConfirmedBroken(item)).length;
    const brokenExternal = linkSample.items.filter((item) => item.type === 'external' && isConfirmedBroken(item)).length;
    const links: LinkAuditSummary = {
      totalInternal,
      uniqueInternal: allInternal.size,
      totalExternal,
      uniqueExternal: allExternal.size,
      nofollow,
      brokenInternal,
      brokenExternal,
      checked: linkSample.checked,
      skipped: linkSample.skipped,
      externalDomains: [...externalDomains.entries()]
        .map(([domain, count]) => ({ domain, count }))
        .sort((a, b) => b.count - a.count)
        .slice(0, 20),
      broken: linkSample.items.filter((item) => isConfirmedBroken(item) || [401, 403, 429].includes(item.status ?? 0)),
    };

    const imageAggregate = pages.reduce(
      (accumulator, page) => {
        accumulator.total += page.parsed.images.length;
        accumulator.missingAlt += page.missingAlt;
        accumulator.emptyAlt += page.emptyAlt;
        accumulator.lazy += page.lazyImages;
        accumulator.modernFormats += page.modernImages;
        accumulator.withDimensions += page.parsed.images.filter((image) => Boolean(image.width && image.height)).length;
        for (const image of page.parsed.images) {
          accumulator.formats.set(image.format, (accumulator.formats.get(image.format) ?? 0) + 1);
        }
        return accumulator;
      },
      {
        total: 0,
        missingAlt: 0,
        emptyAlt: 0,
        lazy: 0,
        modernFormats: 0,
        withDimensions: 0,
        formats: new Map<string, number>(),
      }
    );
    const images: AuditImageSummary = {
      total: imageAggregate.total,
      missingAlt: imageAggregate.missingAlt,
      emptyAlt: imageAggregate.emptyAlt,
      lazy: imageAggregate.lazy,
      modernFormats: imageAggregate.modernFormats,
      withDimensions: imageAggregate.withDimensions,
      byFormat: [...imageAggregate.formats.entries()]
        .map(([format, count]) => ({ format, count }))
        .sort((a, b) => b.count - a.count),
      samples: pages
        .flatMap((page) =>
          page.parsed.images.slice(0, 3).map((image) => ({
            src: image.src,
            alt: image.alt,
            format: image.format,
            lazy: image.lazy,
            width: image.width,
            height: image.height,
          }))
        )
        .slice(0, 12),
    };

    const structuredTypes = new Set<string>();
    const structuredErrors: string[] = [];
    let invalidBlocks = 0;
    let jsonLdBlocks = 0;
    for (const page of pages) {
      jsonLdBlocks += page.structuredData.jsonLdBlocks;
      invalidBlocks += page.structuredData.invalidBlocks;
      page.structuredData.types.forEach((type) => structuredTypes.add(type));
      structuredErrors.push(...page.structuredData.errors);
    }
    const structuredData: StructuredDataAudit = {
      jsonLdBlocks,
      invalidBlocks,
      types: [...structuredTypes].sort(),
      microdataTypes: [...new Set(pages.flatMap((page) => page.structuredData.microdataTypes))],
      rdfaTypes: [...new Set(pages.flatMap((page) => page.structuredData.rdfaTypes))],
      errors: [...new Set(structuredErrors)].slice(0, 20),
    };

    const homepage = pages.find((page) => comparableUrl(page.finalUrl) === comparableUrl(normalized.toString())) ?? pages[0] ?? null;
    const duplicateTitleCount = pages.filter((page) => page.duplicateTitle).length;
    const duplicateDescriptionCount = pages.filter((page) => page.duplicateDescription).length;
    const missingMetadata = pages.filter((page) => !page.parsed.title?.trim() || !page.parsed.metaDescription?.trim()).length;
    const crawlSummary: AuditCrawlSummary = {
      maxPages: options.maxPages,
      maxDepth: options.maxDepth,
      pagesDiscovered: pages.length + crawl.failures.length,
      pagesCrawled: pages.length,
      pagesFailed: crawl.failures.length,
      redirected: pages.filter((page) => page.redirects.length > 0).length,
      indexable: pages.filter((page) => page.indexable).length,
      nonIndexable: pages.filter((page) => !page.indexable).length,
      duplicateTitles: duplicateTitleCount,
      duplicateDescriptions: duplicateDescriptionCount,
      missingMetadata,
    };

    const pageContext = { targetKeyword: options.targetKeyword, robots: robotsResult.parsed };
    const pageChecks = aggregatePageChecks(pages, pageContext);
    const siteChecks = aggregateSiteChecks({
      pages,
      homepage,
      robots: robotsResult.audit,
      robotsParsed: robotsResult.parsed,
      sitemap: sitemapResult.audit,
      links,
      images,
      duplicateTitles,
      duplicateDescriptions,
      duplicateContentGroups: similarGroups,
      pagesFailed: crawl.failures.length,
      pagesDiscovered: pages.length + crawl.failures.length,
    });
    const checks = [...pageChecks, ...siteChecks];
    const issues = buildIssues(checks);
    const categories = buildCategoryScores(checks);
    const summary = buildSummary(checks, issues);

    const finalUrl = pages[0]?.finalUrl ?? normalized.toString();
    const meta: AuditMeta = {
      requestedUrl: normalized.toString(),
      finalUrl,
      domain: new URL(finalUrl).hostname,
      scannedAt: new Date().toISOString(),
      durationMs: Math.round(performance.now() - started),
      status: pages[0]?.status ?? 0,
      ok: pages[0]?.ok ?? false,
      targetKeyword: options.targetKeyword ?? null,
      userAgent: SEOGRAM_USER_AGENT,
      crawl: crawlSummary,
    };

    const performanceSignals = {
      ttfbMs: pages[0]?.ttfbMs ?? 0,
      totalMs: pages[0]?.responseTimeMs ?? 0,
      htmlBytes: pages[0]?.htmlBytes ?? 0,
      compressedBytes: pages[0]?.compressedBytes ?? 0,
      compression: pages[0]?.compression ?? null,
      cacheControl: pages[0]?.headers['cache-control'] ?? null,
      server: pages[0]?.server ?? null,
      renderBlockingScripts: pages.reduce((total, page) => total + page.parsed.renderBlockingScripts, 0),
      renderBlockingStyles: pages.reduce((total, page) => total + page.parsed.renderBlockingStyles, 0),
      imageCount: images.total,
      externalScriptCount: pages.reduce(
        (total, page) => total + page.parsed.scripts.filter((script) => Boolean(script.src)).length,
        0
      ),
    };

    const securityAggregate = pages.reduce(
      (accumulator, page) => {
        if (page.security.https) accumulator.https += 1;
        if (page.security.hsts) accumulator.hsts += 1;
        if (page.security.csp) accumulator.csp += 1;
        if (page.security.xContentTypeOptions) accumulator.nosniff += 1;
        if (page.security.referrerPolicy) accumulator.referrerPolicy += 1;
        if (page.security.frameProtection) accumulator.frameProtection += 1;
        accumulator.mixedContent += page.security.mixedContentCount;
        accumulator.formHttp += page.security.formHttpCount;
        return accumulator;
      },
      {
        https: 0,
        hsts: 0,
        csp: 0,
        nosniff: 0,
        referrerPolicy: 0,
        frameProtection: 0,
        mixedContent: 0,
        formHttp: 0,
      }
    );

    return {
      meta,
      scores: {
        overall: overallScore(categories),
        categories,
      },
      summary,
      issues,
      checks,
      pages: pages.map((page) => pageSummary(page, options)),
      links,
      images,
      structuredData,
      robots: robotsResult.audit,
      sitemap: sitemapResult.audit,
      security: {
        https: securityAggregate.https > 0,
        hsts: securityAggregate.hsts > 0,
        csp: securityAggregate.csp > 0,
        xContentTypeOptions: securityAggregate.nosniff > 0,
        referrerPolicy: securityAggregate.referrerPolicy > 0,
        frameProtection: securityAggregate.frameProtection > 0,
        serverBanner: pages[0]?.security.serverBanner ?? null,
        mixedContentCount: securityAggregate.mixedContent,
        formHttpCount: securityAggregate.formHttp,
        headers: pages[0]?.security.headers ?? {},
      },
      performanceSignals,
      methodology: buildMethodology(),
    } satisfies AuditResult;
  });
}

function isConfirmedBroken(item: BrokenLinkItem): boolean {
  return item.status === null || item.status === 404 || item.status === 410 || item.status >= 500;
}

async function checkLinks(
  links: CrawlDiscoveredLink[],
  homepage: string
): Promise<{ items: BrokenLinkItem[]; checked: number; skipped: number }> {
  const unique = new Map<string, CrawlDiscoveredLink>();
  for (const link of links) {
    if (!link.url) continue;
    const key = `${link.type}:${comparableUrl(link.url) ?? link.url}`;
    if (!unique.has(key)) unique.set(key, link);
  }
  const internal = [...unique.values()].filter((link) => link.type === 'internal');
  const external = [...unique.values()].filter((link) => link.type === 'external');
  const sample = [...internal.slice(0, 18), ...external.slice(0, 12)];
  const results: BrokenLinkItem[] = [];
  let skipped = 0;

  for (const link of sample) {
    if (link.url === homepage) continue;
    try {
      const probe = await withConcurrency('seogram-links', 5, () =>
        probeUrl(link.url, { timeoutMs: 8_000 })
      );
      results.push({
        url: link.url,
        sourceUrl: link.sourceUrl,
        anchorText: link.anchorText,
        type: link.type,
        status: probe.status,
        finalUrl: probe.finalUrl,
        redirected: Boolean(probe.headers.location),
      });
    } catch (error) {
      if (error instanceof SeoGramError && (error.code === 'BLOCKED_URL' || error.code === 'DNS_FAILED')) {
        skipped += 1;
        continue;
      }
      results.push({
        url: link.url,
        sourceUrl: link.sourceUrl,
        anchorText: link.anchorText,
        type: link.type,
        status: null,
        error: error instanceof Error ? error.message : 'The link could not be checked.',
        redirected: false,
      });
    }
  }

  return { items: results, checked: results.length, skipped };
}

export interface OnPageInput {
  url: string;
  targetKeyword?: string;
}

export async function runOnPageAudit(input: OnPageInput): Promise<OnPageResult> {
  const normalized = normalizeTargetUrl(input.url);
  const key = cacheKey('onpage', normalized.toString(), input.targetKeyword ?? '');
  return getOrSetCached(key, 5 * 60_000, async () => {
    const robotsResult = await fetchRobotsTxt(normalized.origin);
    const result = await safeFetch(normalized.toString(), {
      maxBytes: 2 * 1024 * 1024,
      timeoutMs: 12_000,
    });
    const contentType = result.headers['content-type'] ?? '';
    if (!/html|text\/plain|application\/xhtml/i.test(contentType)) {
      throw new SeoGramError(
        'NOT_HTML',
        'That URL did not return an HTML page. Enter a page URL rather than an image, file, or API endpoint.',
        422
      );
    }
    const page = analyzeFetchedPage(result, normalized.toString(), {
      depth: 0,
      robots: robotsResult.parsed,
    });
    const pageChecks = aggregatePageChecks([page], {
      targetKeyword: input.targetKeyword,
      robots: robotsResult.parsed,
    });
    const includesSiteChecks = false;
    const checks: AuditCheckResult[] = [...pageChecks];
    if (includesSiteChecks) {
      checks.push(
        ...aggregateSiteChecks({
          pages: [page],
          homepage: page,
          robots: robotsResult.audit,
          robotsParsed: robotsResult.parsed,
          sitemap: {
            exists: false,
            url: '',
            status: null,
            type: null,
            urlCount: 0,
            childSitemaps: 0,
            errors: [],
          },
          links: {
            totalInternal: page.internalLinks,
            uniqueInternal: page.internalLinks,
            totalExternal: page.externalLinks,
            uniqueExternal: page.externalLinks,
            nofollow: page.nofollowLinks,
            brokenInternal: 0,
            brokenExternal: 0,
            checked: 0,
            skipped: 0,
            externalDomains: [],
            broken: [],
          },
          images: {
            total: page.parsed.images.length,
            missingAlt: page.missingAlt,
            emptyAlt: page.emptyAlt,
            lazy: page.lazyImages,
            modernFormats: page.modernImages,
            withDimensions: page.parsed.images.filter((image) => Boolean(image.width && image.height)).length,
            byFormat: [],
            samples: [],
          },
          duplicateTitles: [],
          duplicateDescriptions: [],
          duplicateContentGroups: [],
          pagesFailed: 0,
          pagesDiscovered: 1,
        })
      );
    }
    const issues = buildIssues(checks);
    const categories = buildCategoryScores(checks);
    return {
      page: buildPageDetail(page),
      scores: {
        overall: overallScore(categories),
        categories,
      },
      checks,
      issues,
      summary: buildSummary(checks, issues),
    } satisfies OnPageResult;
  });
}

export function summarizeAuditForExport(result: AuditResult): { filename: string; content: string } {
  const lines: string[] = [];
  lines.push(`SEOGram audit report`);
  lines.push(`URL,${result.meta.finalUrl}`);
  lines.push(`Scanned,${result.meta.scannedAt}`);
  lines.push(`Overall score,${result.scores.overall ?? 'unavailable'}`);
  lines.push(`Pages crawled,${result.meta.crawl.pagesCrawled}`);
  lines.push('');
  lines.push('Category,Score,Passed,Warning,Failed');
  for (const category of result.scores.categories) {
    lines.push(
      [category.label, category.score ?? 'unavailable', category.passed, category.warnings, category.failed].join(',')
    );
  }
  lines.push('');
  lines.push('Severity,Title,Status,Value,Fix');
  for (const issue of result.issues) {
    lines.push(
      [
        issue.severity,
        csvEscape(issue.title),
        issue.status,
        csvEscape(issue.value),
        csvEscape(issue.howToFix),
      ].join(',')
    );
  }
  return {
    filename: `seogram-audit-${result.meta.domain.replace(/[^a-z0-9.-]/gi, '')}-${Date.now()}.csv`,
    content: lines.join('\n'),
  };
}

function csvEscape(value: string): string {
  return `"${value.replace(/"/g, '""')}"`;
}

export interface PageSpeedInput {
  url: string;
  strategy: 'mobile' | 'desktop';
}

export async function runPageSpeed(input: PageSpeedInput): Promise<PageSpeedReport> {
  return getOrSetCached(cacheKey('pagespeed', input.url, input.strategy), 10 * 60_000, async () => {
    const { fetchPageSpeed } = await import('@/lib/seogram/providers/pagespeed');
    return fetchPageSpeed(input);
  });
}

export function pageDetailForExport(detail: PageDetail, format: 'json' | 'csv'): { filename: string; content: string } {
  const safeDomain = detail.meta.domain.replace(/[^a-z0-9.-]/gi, '') || 'page';
  if (format === 'json') {
    return {
      filename: `seogram-page-${safeDomain}.json`,
      content: JSON.stringify(detail, null, 2),
    };
  }
  const rows: string[][] = [
    ['Field', 'Value'],
    ['URL', detail.meta.finalUrl],
    ['Status', String(detail.meta.status)],
    ['Title', detail.metadata.title ?? ''],
    ['Title length', String(detail.metadata.titleLength)],
    ['Meta description', detail.metadata.description ?? ''],
    ['Meta description length', String(detail.metadata.descriptionLength)],
    ['Canonical', detail.metadata.canonical ?? ''],
    ['Indexable', detail.metadata.indexable ? 'Yes' : 'No'],
    ['H1 count', String(detail.headings.counts.h1 ?? 0)],
    ['Word count', String(detail.content.wordCount)],
    ['Readability', `${detail.content.readability.score} (${detail.content.readability.label})`],
    ['Images', String(detail.images.total)],
    ['Images missing alt', String(detail.images.missingAlt)],
    ['Internal links', String(detail.links.totalInternal)],
    ['External links', String(detail.links.totalExternal)],
    ['TTFB', `${detail.meta.ttfbMs} ms`],
    ['HTML size', formatBytes(detail.meta.htmlBytes)],
  ];
  return {
    filename: `seogram-page-${safeDomain}.csv`,
    content: rows.map((row) => row.map((cell) => csvEscape(cell)).join(',')).join('\n'),
  };
}

export function pageCategoryScores(result: AuditResult): CategoryScore[] {
  return result.scores.categories;
}

export function countCrawlFailures(result: AuditResult): number {
  return result.meta.crawl.pagesFailed;
}

export function auditIssues(result: AuditResult): AuditIssue[] {
  return result.issues;
}

export function auditSummary(result: AuditResult): AuditSummary {
  return result.summary;
}

export function pathFromUrl(url: string): string {
  return normalizePath(url);
}

export function internalUrlKey(url: string): string | null {
  return resolveHttpUrl(url, url) ?? comparableUrl(url);
}
