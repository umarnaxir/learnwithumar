import { parseHtml } from '@/lib/seogram/parsers/html';
import { parseSitemapXml } from '@/lib/seogram/parsers/sitemap';
import { isPathAllowed } from '@/lib/seogram/parsers/robots';
import { fetchRobotsTxt, fetchSiteSitemap } from '@/lib/seogram/http/site';
import { withConcurrency } from '@/lib/seogram/security/concurrency';
import { SeoGramError } from '@/lib/seogram/security/errors';
import { normalizeTargetUrl, probeUrl, safeFetch, traceRedirects, SEOGRAM_USER_AGENT } from '@/lib/seogram/security/url';
import type {
  TechnicalResult,
  TechnicalTool,
} from '@/types/seogram';
import { formatBytes, formatMs } from '@/lib/seogram/utils/text';

const MAX_HTML_BYTES = 2 * 1024 * 1024;

function baseResult(tool: TechnicalTool, target: string, started: number): TechnicalResult {
  return {
    tool,
    target,
    checkedAt: new Date().toISOString(),
    durationMs: Math.round(performance.now() - started),
    summary: [],
    tables: [],
    blocks: [],
    issues: [],
    notes: [],
  };
}

async function fetchHtmlPage(input: string) {
  const normalized = normalizeTargetUrl(input);
  const result = await safeFetch(normalized.toString(), {
    maxBytes: MAX_HTML_BYTES,
    timeoutMs: 12_000,
  });
  const contentType = result.headers['content-type'] ?? '';
  if (!/html|text\/plain|application\/xhtml/i.test(contentType)) {
    throw new SeoGramError(
      'NOT_HTML',
      'That URL did not return an HTML page. Enter a page URL rather than a file or API endpoint.',
      422
    );
  }
  return { normalized, result, parsed: parseHtml(result.body, result.finalUrl) };
}

function comparable(value: string): string {
  try {
    const url = new URL(value);
    return `${url.origin}${url.pathname.replace(/\/+$/, '') || '/'}`;
  } catch {
    return value;
  }
}

export async function runTechnicalTool(
  tool: TechnicalTool,
  input: { url: string; maxLinks?: number }
): Promise<TechnicalResult> {
  const started = performance.now();
  const normalized = normalizeTargetUrl(input.url);
  const target = normalized.toString();
  const globalNotes = [
    'SEOGram fetches the page as a normal web client. Results can differ from what Googlebot sees if your server cloaks or blocks automated requests.',
  ];

  if (tool === 'robots') {
    const result = baseResult(tool, target, started);
    const fetched = await fetchRobotsTxt(normalized.origin);
    const audit = fetched.audit;
    result.summary = [
      { label: 'robots.txt URL', value: audit.url },
      { label: 'HTTP status', value: audit.status ? String(audit.status) : 'Not reachable', status: audit.exists ? 'pass' : 'warn' },
      { label: 'Groups found', value: audit.exists ? String(fetched.parsed?.groups.length ?? 0) : '0' },
      { label: 'Declared sitemaps', value: String(audit.sitemaps.length) },
      { label: 'Blocks all crawlers', value: audit.blocksAll ? 'Yes' : 'No', status: audit.blocksAll ? 'fail' : 'pass' },
      { label: 'Crawl delay', value: audit.crawlDelay ?? 'Not set' },
    ];
    if (fetched.parsed && fetched.parsed.groups.length > 0) {
      result.tables.push({
        title: 'Directives by user agent',
        description: 'Rules are grouped exactly as they appear. The longest matching path wins, with Allow preferred on ties.',
        columns: ['User agent', 'Allow', 'Disallow', 'Crawl delay'],
        rows: fetched.parsed.groups.map((group) => ({
          cells: [
            group.userAgents.join(', '),
            group.rules.filter((rule) => rule.type === 'allow').map((rule) => rule.path).join('\n') || '—',
            group.rules.filter((rule) => rule.type === 'disallow').map((rule) => rule.path).join('\n') || '—',
            group.crawlDelay ?? '—',
          ],
          status:
            group.rules.some((rule) => rule.type === 'disallow' && rule.path === '/') ? 'fail' : 'info',
        })),
      });
    }
    if (audit.sitemaps.length > 0) {
      result.tables.push({
        title: 'Sitemap declarations',
        columns: ['Sitemap URL'],
        rows: audit.sitemaps.map((url) => ({ cells: [url], status: 'pass' })),
      });
    }
    if (fetched.content) {
      result.blocks.push({
        title: 'robots.txt source',
        language: 'text',
        content: fetched.content.slice(0, 20_000),
      });
    }
    if (!audit.exists) {
      result.issues.push({
        severity: 'low',
        title: 'No robots.txt found',
        description: audit.error ?? 'The file could not be loaded.',
        fix: 'Publish a robots.txt at the site root if you need crawl directives or a sitemap declaration. It is optional, but it prevents accidental broad disallows and makes sitemap discovery easier.',
      });
    }
    if (audit.blocksAll) {
      result.issues.push({
        severity: 'critical',
        title: 'robots.txt blocks the entire site',
        description: 'A Disallow: / rule applies to all crawlers or the wildcard group.',
        fix: 'Remove the broad disallow for search engines that should index the site. Use path-specific rules instead.',
      });
    }
    if (fetched.parsed?.errors.length) {
      result.issues.push({
        severity: 'medium',
        title: 'robots.txt syntax errors',
        description: fetched.parsed.errors.join(' '),
        fix: 'Correct the affected directives. Invalid lines may be ignored, which can make crawl behavior unpredictable.',
      });
    }
    if (audit.sitemaps.length === 0) {
      result.issues.push({
        severity: 'low',
        title: 'No sitemap declared in robots.txt',
        description: 'robots.txt does not contain a Sitemap directive.',
        fix: 'Add a Sitemap: line with the absolute XML sitemap URL.',
      });
    }
    result.notes = [
      ...globalNotes,
      'robots.txt controls crawling, not indexing. Use noindex or password protection to keep a crawled page out of search results.',
      'The wildcard group (*) is a fallback. More specific user-agent groups can override it for named crawlers.',
    ];
    result.durationMs = Math.round(performance.now() - started);
    return result;
  }

  if (tool === 'sitemap') {
    const result = baseResult(tool, target, started);
    const robots = await fetchRobotsTxt(normalized.origin);
    const fetched = await fetchSiteSitemap(normalized.origin, robots.audit);
    let entries = fetched.entries;
    let childSitemaps = fetched.childSitemaps.length;
    let urlCount = fetched.audit.urlCount;

    if (fetched.audit.type === 'sitemapindex' && childSitemaps > 0) {
      const nested = await Promise.all(
        fetched.childSitemaps.slice(0, 2).map(async (child) => {
          try {
            const response = await safeFetch(child, { maxBytes: 2 * 1024 * 1024, timeoutMs: 10_000 });
            if (!response.ok) return null;
            return parseSitemapXml(response.body);
          } catch {
            return null;
          }
        })
      );
      for (const child of nested) {
        if (!child) continue;
        entries = [...entries, ...child.urls];
        urlCount += child.urls.length;
        childSitemaps += child.sitemaps.length;
      }
    }

    result.summary = [
      { label: 'Sitemap URL', value: fetched.audit.url || 'Not found' },
      { label: 'HTTP status', value: fetched.audit.status ? String(fetched.audit.status) : 'Not reachable' },
      { label: 'Sitemap type', value: fetched.audit.type ?? 'Invalid or missing', status: fetched.audit.type ? 'pass' : 'fail' },
      { label: 'URLs found', value: String(urlCount) },
      { label: 'Child sitemaps', value: String(childSitemaps) },
      { label: 'Validation errors', value: String(fetched.audit.errors.length), status: fetched.audit.errors.length ? 'fail' : 'pass' },
    ];
    if (entries.length > 0) {
      result.tables.push({
        title: 'Sitemap URLs',
        description:
          'Showing a sample from the sitemap. Search engines use lastmod when it is consistently accurate; changefreq and priority are ignored by Google.',
        columns: ['URL', 'Last modified', 'Change frequency', 'Priority'],
        rows: entries.slice(0, 100).map((entry) => ({
          cells: [entry.loc, entry.lastmod ?? '—', entry.changefreq ?? '—', entry.priority ?? '—'],
        })),
      });
    }
    if (fetched.childSitemaps.length > 0) {
      result.tables.push({
        title: 'Child sitemaps',
        columns: ['Sitemap URL'],
        rows: fetched.childSitemaps.slice(0, 100).map((url) => ({ cells: [url] })),
      });
    }
    if (fetched.content) {
      result.blocks.push({
        title: 'Sitemap source sample',
        language: 'xml',
        content: fetched.content.slice(0, 15_000),
      });
    }
    if (!fetched.audit.exists) {
      result.issues.push({
        severity: 'high',
        title: 'XML sitemap not found',
        description: fetched.audit.errors.join(' ') || 'No sitemap was found at the common locations.',
        fix: 'Publish a valid XML sitemap at /sitemap.xml or declare its location in robots.txt. Include canonical, indexable URLs only.',
      });
    }
    for (const error of fetched.audit.errors) {
      result.issues.push({
        severity: 'high',
        title: 'Sitemap validation error',
        description: error,
        fix: 'Correct the XML structure and resubmit the sitemap in Google Search Console and Bing Webmaster Tools.',
      });
    }
    if (entries.length === 0 && fetched.audit.exists) {
      result.issues.push({
        severity: 'medium',
        title: 'Sitemap contains no page URLs',
        description: 'The sitemap parsed successfully but no <url><loc> entries were found.',
        fix: 'Add page URLs to the sitemap or check that you submitted a sitemap index rather than an empty file.',
      });
    }
    result.notes = [
      ...globalNotes,
      'The XML sitemap protocol allows up to 50,000 URLs and 50 MB uncompressed per file. Split larger sites with a sitemap index.',
      'Only include canonical URLs that return 200. Redirects and noindex pages in a sitemap waste crawl attention.',
    ];
    result.durationMs = Math.round(performance.now() - started);
    return result;
  }

  if (tool === 'redirects') {
    const result = baseResult(tool, target, started);
    const trace = await traceRedirects(target);
    result.summary = [
      { label: 'Start URL', value: trace.startUrl },
      { label: 'Final URL', value: trace.finalUrl, status: trace.loop || trace.tooLong ? 'fail' : 'pass' },
      { label: 'Redirect hops', value: String(Math.max(0, trace.hops.length - 1)) },
      { label: 'Final status', value: String(trace.status), status: trace.status >= 200 && trace.status < 300 ? 'pass' : 'warn' },
      { label: 'Redirect loop', value: trace.loop ? 'Yes' : 'No', status: trace.loop ? 'fail' : 'pass' },
      { label: 'Chain too long', value: trace.tooLong ? 'Yes' : 'No', status: trace.tooLong ? 'fail' : 'pass' },
    ];
    result.tables.push({
      title: 'Redirect chain',
      description: 'Each row is one request. Response time includes the network round trip from this server.',
      columns: ['Hop', 'URL', 'Status', 'Location', 'Response time'],
      rows: trace.hops.map((hop, index) => ({
        cells: [String(index + 1), hop.url, String(hop.status), hop.location ?? '—', formatMs(hop.responseTimeMs)],
        status: hop.status >= 400 ? 'fail' : hop.status >= 300 ? 'warn' : 'pass',
      })),
    });
    result.blocks.push({
      title: 'Plain-text chain',
      language: 'text',
      content: trace.hops
        .map((hop, index) => `${index + 1}. ${hop.status} ${hop.url}${hop.location ? ` → ${hop.location}` : ''}`)
        .join('\n'),
    });
    if (trace.loop) {
      result.issues.push({
        severity: 'critical',
        title: 'Redirect loop detected',
        description: 'The chain returns to a URL it has already visited.',
        fix: 'Break the loop by pointing one of the redirects at the final destination. Browsers and crawlers will abandon the request.',
      });
    }
    if (trace.tooLong) {
      result.issues.push({
        severity: 'high',
        title: 'Redirect chain exceeds 10 hops',
        description: 'The chain was stopped after ten requests.',
        fix: 'Redirect directly to the final URL and update internal links to skip intermediate hops.',
      });
    }
    const hops = Math.max(0, trace.hops.length - 1);
    if (hops > 1) {
      result.issues.push({
        severity: 'medium',
        title: `${hops} redirects before the final page`,
        description: 'Multiple hops add latency and can dilute link signals.',
        fix: 'Collapse the chain into a single 301 to the final destination.',
      });
    }
    if (trace.startUrl.startsWith('http://') && trace.finalUrl.startsWith('https://') && hops === 1) {
      result.notes.push('The single HTTP → HTTPS redirect is expected and healthy.');
    }
    result.notes = [
      ...globalNotes,
      'Use 301 or 308 for permanent moves and 302 or 307 for temporary ones. Do not redirect to unrelated content.',
      'A redirect passes users to a new URL but does not guarantee that every ranking signal moves with it.',
    ];
    result.durationMs = Math.round(performance.now() - started);
    return result;
  }

  if (tool === 'canonical') {
    const result = baseResult(tool, target, started);
    const { result: response, parsed } = await fetchHtmlPage(target);
    const canonicalTags = parsed.canonicalUrls;
    const matches = canonicalTags.some((value) => comparable(value) === comparable(response.finalUrl));
    result.summary = [
      { label: 'Final URL', value: response.finalUrl },
      { label: 'Canonical tags', value: String(canonicalTags.length), status: canonicalTags.length === 1 ? 'pass' : canonicalTags.length === 0 ? 'warn' : 'fail' },
      { label: 'Self-referencing', value: matches ? 'Yes' : 'No', status: matches ? 'pass' : 'warn' },
      { label: 'Meta robots', value: parsed.metaRobots ?? 'Not set' },
      { label: 'X-Robots-Tag', value: response.headers['x-robots-tag'] ?? 'Not set' },
      { label: 'Indexable', value: parsed.metaRobots?.toLowerCase().includes('noindex') ? 'No' : 'Likely yes', status: parsed.metaRobots?.toLowerCase().includes('noindex') ? 'fail' : 'pass' },
    ];
    result.tables.push({
      title: 'Canonical declarations',
      columns: ['Canonical URL', 'Matches final URL?'],
      rows:
        canonicalTags.length > 0
          ? canonicalTags.map((url) => ({
              cells: [url, comparable(url) === comparable(response.finalUrl) ? 'Yes' : 'No'],
              status: comparable(url) === comparable(response.finalUrl) ? 'pass' : 'warn',
            }))
          : [{ cells: ['No canonical tag', '—'], status: 'warn' }],
    });
    if (canonicalTags.length === 0) {
      result.issues.push({
        severity: 'medium',
        title: 'No canonical tag',
        description: 'The page does not declare a preferred URL.',
        fix: 'Add a self-referencing <link rel="canonical"> unless another URL should be preferred.',
      });
    } else if (canonicalTags.length > 1) {
      result.issues.push({
        severity: 'high',
        title: 'Multiple canonical tags',
        description: `${canonicalTags.length} canonical URLs were found. Search engines may ignore all of them when the signals conflict.`,
        fix: 'Keep exactly one canonical tag and make it absolute.',
      });
    } else if (!matches) {
      result.issues.push({
        severity: 'high',
        title: 'Canonical points to a different URL',
        description: `The canonical is ${canonicalTags[0]}, but the page loaded at ${response.finalUrl}.`,
        fix: 'Confirm that consolidation is intentional. If this page should rank, update the canonical to the final URL.',
      });
    }
    if (parsed.metaRobots?.toLowerCase().includes('noindex')) {
      result.issues.push({
        severity: 'critical',
        title: 'Page is set to noindex',
        description: `Meta robots: ${parsed.metaRobots}`,
        fix: 'Remove noindex if this page should appear in search results.',
      });
    }
    result.notes = [
      ...globalNotes,
      'A canonical is a hint, not a directive. Google may choose a different canonical when other signals disagree.',
      'Query parameters can create duplicate URLs. Use consistent internal links and canonical tags rather than blocking parameters blindly.',
    ];
    result.durationMs = Math.round(performance.now() - started);
    return result;
  }

  if (tool === 'broken-links') {
    const result = baseResult(tool, target, started);
    const { result: response, parsed } = await fetchHtmlPage(target);
    const unique = new Map<string, { href: string; type: 'internal' | 'external'; anchor: string }>();
    for (const anchor of parsed.anchors) {
      if (!anchor.absoluteHref) continue;
      const key = `${anchor.type}:${anchor.absoluteHref}`;
      if (!unique.has(key)) {
        unique.set(key, {
          href: anchor.absoluteHref,
          type: anchor.type === 'external' ? 'external' : 'internal',
          anchor: anchor.text,
        });
      }
    }
    const links = [...unique.values()];
    const limit = Math.max(5, Math.min(input.maxLinks ?? 25, 50));
    const sample = [
      ...links.filter((link) => link.type === 'internal').slice(0, Math.ceil(limit * 0.6)),
      ...links.filter((link) => link.type === 'external').slice(0, Math.floor(limit * 0.4)),
    ];
    const checked: { link: (typeof links)[number]; status: number | null; ok: boolean; error?: string }[] = [];
    for (const link of sample) {
      try {
        const probe = await withConcurrency('seogram-links', 5, () => probeUrl(link.href, { timeoutMs: 8_000 }));
        checked.push({
          link,
          status: probe.status,
          ok: probe.status >= 200 && probe.status < 400,
        });
      } catch (error) {
        checked.push({
          link,
          status: null,
          ok: false,
          error: error instanceof Error ? error.message : 'Request failed.',
        });
      }
    }
    const confirmed = checked.filter((item) => item.status === null || item.status === 404 || item.status === 410 || item.status >= 500);
    const blocked = checked.filter((item) => [401, 403, 429].includes(item.status ?? 0));
    result.summary = [
      { label: 'Page URL', value: response.finalUrl },
      { label: 'Links on page', value: String(links.length) },
      { label: 'Links checked', value: String(checked.length) },
      { label: 'Broken links', value: String(confirmed.length), status: confirmed.length ? 'fail' : 'pass' },
      { label: 'Blocked from checks', value: String(blocked.length), status: blocked.length ? 'warn' : 'pass' },
      { label: 'Skipped (unsafe or unsupported)', value: String(Math.max(0, links.length - sample.length)) },
    ];
    result.tables.push({
      title: 'Checked links',
      description:
        'A 401, 403, or 429 response means the link may exist but blocked automated access. Verify those manually instead of treating them as broken.',
      columns: ['Status', 'Type', 'Anchor text', 'URL', 'Error'],
      rows: checked.map((item) => ({
        cells: [
          item.status === null ? 'No response' : String(item.status),
          item.link.type,
          item.link.anchor || '—',
          item.link.href,
          item.error ?? '—',
        ],
        status: item.ok ? 'pass' : confirmed.includes(item) ? 'fail' : 'warn',
      })),
    });
    if (confirmed.length > 0) {
      result.issues.push({
        severity: 'high',
        title: `${confirmed.length} confirmed broken link${confirmed.length === 1 ? '' : 's'}`,
        description: confirmed
          .slice(0, 5)
          .map((item) => `${item.link.href}${item.status ? ` (${item.status})` : ''}`)
          .join('; '),
        fix: 'Replace broken destinations with the closest relevant page or restore the missing content. Use 301s for permanently moved pages.',
      });
    }
    result.notes = [
      ...globalNotes,
      'This checks a sample, not every link on the site. Run the full SEO audit to sample links across crawled pages.',
      'Internal broken links usually indicate content moved without a redirect. External broken links are often outside your control.',
    ];
    result.durationMs = Math.round(performance.now() - started);
    return result;
  }

  if (tool === 'indexability') {
    const result = baseResult(tool, target, started);
    const robotsResult = await fetchRobotsTxt(normalized.origin);
    const { result: response, parsed } = await fetchHtmlPage(target);
    const tokens = `${parsed.metaRobots ?? ''} ${response.headers['x-robots-tag'] ?? ''}`.toLowerCase();
    const noindex = /\bnoindex\b|\bnone\b/.test(tokens);
    const canonicalTags = parsed.canonicalUrls;
    const canonicalMatches = canonicalTags.some((value) => comparable(value) === comparable(response.finalUrl));
    let robotsAllowed = true;
    let matchedRule: string | null = null;
    try {
      const url = new URL(response.finalUrl);
      const outcome = isPathAllowed(robotsResult.parsed ?? { groups: [] }, `${url.pathname}${url.search}`, '*');
      robotsAllowed = outcome.allowed;
      matchedRule = outcome.matchedRule?.path ?? null;
    } catch {
      robotsAllowed = true;
    }
    const redirects = response.redirects.length;
    const indexable = response.ok && !noindex && robotsAllowed && canonicalTags.length <= 1 && (canonicalTags.length === 0 || canonicalMatches);
    result.summary = [
      { label: 'HTTP status', value: `${response.status} ${response.statusText}`, status: response.ok ? 'pass' : 'fail' },
      { label: 'Meta robots', value: parsed.metaRobots ?? 'Not set', status: noindex ? 'fail' : 'pass' },
      { label: 'X-Robots-Tag', value: response.headers['x-robots-tag'] ?? 'Not set', status: response.headers['x-robots-tag']?.toLowerCase().includes('noindex') ? 'fail' : 'pass' },
      { label: 'robots.txt', value: robotsAllowed ? 'Allowed' : `Blocked by ${matchedRule}`, status: robotsAllowed ? 'pass' : 'fail' },
      { label: 'Canonical', value: canonicalTags[0] ?? 'Not set', status: canonicalTags.length > 1 ? 'fail' : canonicalMatches ? 'pass' : 'warn' },
      { label: 'Redirects', value: String(redirects), status: redirects > 1 ? 'warn' : 'pass' },
      { label: 'Overall indexability', value: indexable ? 'Indexable' : 'Not indexable', status: indexable ? 'pass' : 'fail' },
    ];
    result.tables.push({
      title: 'Indexability signals',
      columns: ['Signal', 'Value', 'Verdict'],
      rows: [
        { cells: ['Status code', `${response.status} ${response.statusText}`, response.ok ? 'Pass' : 'Fail'], status: response.ok ? 'pass' : 'fail' },
        { cells: ['Meta robots', parsed.metaRobots ?? 'Not set', noindex ? 'Noindex' : 'Indexable'], status: noindex ? 'fail' : 'pass' },
        { cells: ['X-Robots-Tag', response.headers['x-robots-tag'] ?? 'Not set', response.headers['x-robots-tag']?.toLowerCase().includes('noindex') ? 'Noindex' : 'No restriction'], status: response.headers['x-robots-tag']?.toLowerCase().includes('noindex') ? 'fail' : 'pass' },
        { cells: ['robots.txt', robotsAllowed ? 'Allowed' : `Blocked (${matchedRule ?? 'rule'})`, robotsAllowed ? 'Allowed' : 'Blocked'], status: robotsAllowed ? 'pass' : 'fail' },
        { cells: ['Canonical', canonicalTags[0] ?? 'Not set', canonicalTags.length > 1 ? 'Conflicting' : canonicalMatches ? 'Self' : 'Points elsewhere'], status: canonicalTags.length > 1 ? 'fail' : canonicalMatches ? 'pass' : 'warn' },
      ],
    });
    if (!response.ok) {
      result.issues.push({
        severity: 'high',
        title: 'Page returns an error status',
        description: `${response.status} ${response.statusText}`,
        fix: 'Restore the page, redirect it to a relevant replacement, or return a clear 404/410 if it is intentionally removed.',
      });
    }
    if (noindex) {
      result.issues.push({
        severity: 'critical',
        title: 'Page is set to noindex',
        description: tokens.trim(),
        fix: 'Remove noindex from meta robots or the X-Robots-Tag header if the page should be indexed.',
      });
    }
    if (!robotsAllowed) {
      result.issues.push({
        severity: 'high',
        title: 'robots.txt blocks this URL',
        description: `Matched rule: ${matchedRule ?? 'unknown'}`,
        fix: 'Allow the path for crawlers that should index the page, or remove the URL from your sitemap if blocking is intentional.',
      });
    }
    if (canonicalTags.length > 1) {
      result.issues.push({
        severity: 'high',
        title: 'Conflicting canonical tags',
        description: `${canonicalTags.length} canonical URLs found.`,
        fix: 'Keep one absolute canonical URL that matches the preferred page.',
      });
    } else if (canonicalTags.length === 1 && !canonicalMatches) {
      result.issues.push({
        severity: 'medium',
        title: 'Canonical points to another URL',
        description: canonicalTags[0] ?? '',
        fix: 'Confirm this consolidation is intentional. Update the canonical if this page should be indexed on its own.',
      });
    }
    result.notes = [
      ...globalNotes,
      'Crawling and indexing are separate. A robots.txt block can prevent crawling while an indexed URL remains visible without a snippet.',
      'When signals conflict, Google generally treats a noindex as the strongest instruction and a canonical as a hint.',
    ];
    result.durationMs = Math.round(performance.now() - started);
    return result;
  }

  if (tool === 'schema') {
    const result = baseResult(tool, target, started);
    const { result: response, parsed } = await fetchHtmlPage(target);
    const structured = parsed.structuredData;
    result.summary = [
      { label: 'Page URL', value: response.finalUrl },
      { label: 'JSON-LD blocks', value: String(structured.jsonLdBlocks), status: structured.jsonLdBlocks > 0 ? 'pass' : 'warn' },
      { label: 'Invalid JSON-LD blocks', value: String(structured.invalidBlocks), status: structured.invalidBlocks > 0 ? 'fail' : 'pass' },
      { label: 'Schema types', value: structured.types.length ? structured.types.join(', ') : 'None detected' },
      { label: 'Microdata types', value: structured.microdataTypes.length ? structured.microdataTypes.join(', ') : 'None' },
      { label: 'RDFa types', value: structured.rdfaTypes.length ? structured.rdfaTypes.join(', ') : 'None' },
    ];
    if (structured.jsonLd.length > 0) {
      result.tables.push({
        title: 'JSON-LD blocks',
        description: 'A block can contain multiple nested entities. Validate the actual markup with Google’s Rich Results Test before relying on it.',
        columns: ['Block', 'Type', 'Valid JSON', 'Top-level fields'],
        rows: structured.jsonLd.map((block, index) => ({
          cells: [String(index + 1), block.type, block.valid ? 'Yes' : 'No', block.fields.join(', ')],
          status: block.valid ? 'pass' : 'fail',
        })),
      });
    }
    if (structured.types.length > 0) {
      result.tables.push({
        title: 'Detected schema types',
        columns: ['Type', 'Source'],
        rows: [
          ...structured.types
            .filter((type) => !structured.microdataTypes.includes(type) && !structured.rdfaTypes.includes(type))
            .map((type) => ({ cells: [type, 'JSON-LD'], status: 'pass' as const })),
          ...structured.microdataTypes.map((type) => ({ cells: [type, 'Microdata'], status: 'info' as const })),
          ...structured.rdfaTypes.map((type) => ({ cells: [type, 'RDFa'], status: 'info' as const })),
        ],
      });
    }
    for (const error of structured.errors) {
      result.issues.push({
        severity: 'medium',
        title: 'Structured data problem',
        description: error,
        fix: 'Correct the JSON syntax and include an @context. Validate with the Schema Markup Validator and Google Rich Results Test.',
      });
    }
    if (structured.types.length === 0) {
      result.issues.push({
        severity: 'low',
        title: 'No structured data detected',
        description: 'The page contains no JSON-LD, microdata, or RDFa types.',
        fix: 'Add schema that matches the page: Article for editorial content, Product for products, LocalBusiness for physical businesses, or FAQPage for genuine FAQs.',
      });
    }
    result.notes = [
      ...globalNotes,
      'Structured data helps search engines understand entities. It does not guarantee rich results; eligibility depends on the page type and Google’s guidelines.',
      'Do not mark up content that is not visible to users. Spammy or misleading markup can trigger a manual action.',
      'Use one primary entity per page and connect related entities with @id where appropriate.',
    ];
    result.durationMs = Math.round(performance.now() - started);
    return result;
  }

  if (tool === 'hreflang') {
    const result = baseResult(tool, target, started);
    const { result: response, parsed } = await fetchHtmlPage(target);
    const annotations = parsed.hreflang;
    const codes = new Map<string, number>();
    for (const entry of annotations) codes.set(entry.lang.toLowerCase(), (codes.get(entry.lang.toLowerCase()) ?? 0) + 1);
    const invalid = annotations.filter(
      (entry) => entry.lang !== 'x-default' && !/^[a-z]{2,3}(-[A-Za-z0-9]{2,8})*$/i.test(entry.lang)
    );
    const duplicates = [...codes.entries()].filter(([, count]) => count > 1).map(([code]) => code);
    const selfReference = annotations.some((entry) => comparable(entry.href) === comparable(response.finalUrl));
    const hasDefault = annotations.some((entry) => entry.lang.toLowerCase() === 'x-default');

    const reciprocity: { url: string; found: boolean }[] = [];
    for (const entry of annotations.filter((item) => comparable(item.href) !== comparable(response.finalUrl)).slice(0, 3)) {
      try {
        const other = await safeFetch(entry.href, { maxBytes: 512 * 1024, timeoutMs: 8_000 });
        if (!other.ok) {
          reciprocity.push({ url: entry.href, found: false });
          continue;
        }
        const otherParsed = parseHtml(other.body, other.finalUrl);
        reciprocity.push({
          url: entry.href,
          found: otherParsed.hreflang.some((item) => comparable(item.href) === comparable(response.finalUrl)),
        });
      } catch {
        reciprocity.push({ url: entry.href, found: false });
      }
    }

    result.summary = [
      { label: 'Page URL', value: response.finalUrl },
      { label: 'Annotations', value: String(annotations.length), status: annotations.length > 0 ? 'pass' : 'info' },
      { label: 'Invalid language codes', value: String(invalid.length), status: invalid.length ? 'fail' : 'pass' },
      { label: 'Duplicate language codes', value: String(duplicates.length), status: duplicates.length ? 'warn' : 'pass' },
      { label: 'Self-reference', value: selfReference ? 'Present' : 'Missing', status: selfReference ? 'pass' : 'warn' },
      { label: 'x-default', value: hasDefault ? 'Present' : 'Missing', status: hasDefault ? 'pass' : 'warn' },
      { label: 'Reciprocal links verified', value: `${reciprocity.filter((item) => item.found).length}/${reciprocity.length}` },
    ];
    result.tables.push({
      title: 'Hreflang annotations',
      description: 'Each entry should have a valid language-region code and an absolute URL. Every alternate should link back to this page.',
      columns: ['Language', 'URL', 'Self', 'Return link'],
      rows: annotations.map((entry) => {
        const reciprocal = reciprocity.find((item) => item.url === entry.href);
        return {
          cells: [
            entry.lang,
            entry.href,
            comparable(entry.href) === comparable(response.finalUrl) ? 'Yes' : 'No',
            reciprocal ? (reciprocal.found ? 'Yes' : 'No') : 'Not checked',
          ],
          status:
            entry.lang !== 'x-default' && !/^[a-z]{2,3}(-[A-Za-z0-9]{2,8})*$/i.test(entry.lang)
              ? 'fail'
              : reciprocal && !reciprocal.found
                ? 'warn'
                : 'pass',
        };
      }),
    });
    if (annotations.length === 0) {
      result.notes.push('This page has no hreflang annotations, which is normal for a single-language site.');
    }
    if (invalid.length > 0) {
      result.issues.push({
        severity: 'high',
        title: 'Invalid hreflang language codes',
        description: invalid.map((entry) => `“${entry.lang}”`).join(', '),
        fix: 'Use BCP 47 codes such as en, en-GB, fr-CA, or x-default.',
      });
    }
    if (duplicates.length > 0) {
      result.issues.push({
        severity: 'medium',
        title: 'Duplicate hreflang codes',
        description: duplicates.join(', '),
        fix: 'Keep one URL per language-region pair. Use x-default for the fallback page.',
      });
    }
    if (annotations.length > 0 && !selfReference) {
      result.issues.push({
        severity: 'medium',
        title: 'Missing self-referencing hreflang',
        description: 'The page does not annotate itself in the alternate set.',
        fix: 'Add an annotation pointing at this page for its own language and region.',
      });
    }
    if (annotations.length > 0 && !hasDefault) {
      result.issues.push({
        severity: 'low',
        title: 'No x-default hreflang',
        description: 'There is no fallback for users whose language does not match an alternate.',
        fix: 'Add an x-default annotation pointing at the best global fallback page.',
      });
    }
    for (const item of reciprocity.filter((value) => !value.found)) {
      result.issues.push({
        severity: 'medium',
        title: 'Missing return hreflang link',
        description: `${item.url} does not appear to link back to ${response.finalUrl}.`,
        fix: 'Add reciprocal hreflang annotations on every alternate page. Use absolute URLs.',
      });
    }
    result.notes = [
      ...globalNotes,
      'Hreflang is a hint that helps serve the right language or region. It does not consolidate ranking signals like a canonical.',
      'Implement hreflang in one place only (HTML head, HTTP headers, or sitemap) to avoid conflicts.',
    ];
    result.durationMs = Math.round(performance.now() - started);
    return result;
  }

  throw new SeoGramError('INVALID_INPUT', 'Unknown technical tool.', 400);
}

export const TECHNICAL_TOOL_META: Record<TechnicalTool, { label: string; description: string }> = {
  robots: {
    label: 'Robots.txt tester',
    description: 'Fetch and parse robots.txt, inspect every group, and test whether important paths are allowed.',
  },
  sitemap: {
    label: 'XML sitemap validator',
    description: 'Discover, parse, and validate sitemaps, including sitemap indexes and URL metadata.',
  },
  canonical: {
    label: 'Canonical checker',
    description: 'Inspect canonical tags, detect conflicts, and compare them with the final URL.',
  },
  redirects: {
    label: 'Redirect checker',
    description: 'Trace the full redirect chain, find loops, and measure every hop.',
  },
  'broken-links': {
    label: 'Broken link checker',
    description: 'Check a sample of outbound and internal links for errors and blocked responses.',
  },
  indexability: {
    label: 'Indexability checker',
    description: 'Combine status, robots.txt, meta robots, headers, and canonical signals into one verdict.',
  },
  schema: {
    label: 'Structured data checker',
    description: 'Validate JSON-LD syntax and surface the schema types on a page.',
  },
  hreflang: {
    label: 'Hreflang checker',
    description: 'Validate language codes, self-references, x-default, and reciprocal alternate links.',
  },
};

export const SEOGRAM_BOT = SEOGRAM_USER_AGENT;
export const TECHNICAL_LIMITS = {
  maxHtmlBytes: formatBytes(MAX_HTML_BYTES),
};
