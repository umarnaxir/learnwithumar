import { isPathAllowed } from '@/lib/seogram/parsers/robots';
import { formatBytes, formatMs, normalizeForComparison, percentage } from '@/lib/seogram/utils/text';
import type {
  PageCheckDefinition,
  PageCheckOutcome,
  SiteCheckDefinition,
} from './types';

const pass = (value: string, detail?: string): PageCheckOutcome => ({ status: 'pass', value, detail });
const warn = (value: string, detail?: string): PageCheckOutcome => ({ status: 'warn', value, detail });
const fail = (value: string, detail?: string): PageCheckOutcome => ({ status: 'fail', value, detail });
const info = (value: string, detail?: string): PageCheckOutcome => ({ status: 'info', value, detail });

function normalizeComparableUrl(value: string): string | null {
  try {
    const url = new URL(value);
    url.hash = '';
    return `${url.origin}${url.pathname.replace(/\/+$/, '') || '/'}${
      url.pathname.endsWith('/') && url.pathname !== '/' ? '/' : ''
    }`;
  } catch {
    return null;
  }
}

function canonicalComparison(page: { canonical: string | null; finalUrl: string }): boolean {
  if (!page.canonical) return false;
  const canonical = normalizeComparableUrl(page.canonical);
  const current = normalizeComparableUrl(page.finalUrl);
  if (!canonical || !current) return false;
  return canonical.replace(/\/$/, '') === current.replace(/\/$/, '');
}

function targetKeywordIn(value: string | null | undefined, keyword: string): boolean {
  if (!value) return false;
  return normalizeForComparison(value).includes(normalizeForComparison(keyword));
}

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function countPhraseOccurrences(text: string, phrase: string): number {
  if (!phrase.trim()) return 0;
  const regex = new RegExp(`(^|[^\\p{L}\\p{N}])${escapeRegex(phrase.trim())}(?=$|[^\\p{L}\\p{N}])`, 'giu');
  return [...text.matchAll(regex)].length;
}

function viewportContent(page: { parsed: { viewport: string | null } }): Record<string, string> {
  const value = page.parsed.viewport ?? '';
  const output: Record<string, string> = {};
  for (const part of value.split(',')) {
    const [rawKey, rawValue] = part.split('=');
    const key = rawKey?.trim().toLowerCase();
    if (!key) continue;
    output[key] = (rawValue ?? '').trim().toLowerCase();
  }
  return output;
}

export const PAGE_CHECKS: PageCheckDefinition[] = [
  {
    id: 'https',
    category: 'technical',
    severity: 'critical',
    label: 'HTTPS encryption',
    description: 'Checks whether the final page is served over HTTPS.',
    whyItMatters:
      'HTTPS protects visitors and is a confirmed lightweight ranking signal. Browsers also warn visitors before loading insecure pages.',
    howToFix:
      'Install a valid TLS certificate, redirect HTTP to HTTPS, and update internal links and resources to HTTPS.',
    example: 'https://example.com/ should return the page. http://example.com/ should permanently redirect to it.',
    evaluate: (page) =>
      page.finalUrl.startsWith('https://')
        ? pass('HTTPS enabled')
        : fail('Served over HTTP', 'Install TLS and redirect all HTTP traffic to HTTPS.'),
  },
  {
    id: 'http-status',
    category: 'technical',
    severity: 'high',
    label: 'HTTP status code',
    description: 'Checks that the page returns a successful 2xx status.',
    whyItMatters:
      'Search engines cannot reliably index pages that return error or redirect statuses. Users also abandon error pages.',
    howToFix:
      'Return 200 for pages that should be indexed. Use 404/410 for removed pages and 301 for permanent moves.',
    evaluate: (page) =>
      page.status >= 200 && page.status < 300
        ? pass(`${page.status} ${page.statusText}`.trim())
        : fail(`${page.status} ${page.statusText}`.trim(), 'Restore a 200 response or redirect to the correct URL.'),
  },
  {
    id: 'redirect-chain',
    category: 'technical',
    severity: 'medium',
    label: 'Redirect chain',
    description: 'Counts redirects followed before the final page was reached.',
    whyItMatters:
      'Each redirect adds latency and can dilute link equity. Long chains are fragile and harder to maintain.',
    howToFix:
      'Point links directly at the final URL. Keep at most one permanent redirect, usually HTTP to HTTPS or a domain migration.',
    evaluate: (page) => {
      if (page.redirects.length === 0) return pass('No redirects');
      const httpToHttps =
        page.redirects.length === 1 &&
        page.requestedUrl.startsWith('http://') &&
        page.finalUrl.startsWith('https://');
      if (httpToHttps) return pass('One HTTP → HTTPS redirect');
      if (page.redirects.length === 1) return warn('1 redirect', 'Update internal links to point at the final URL.');
      return fail(
        `${page.redirects.length} redirects`,
        'Replace the chain with a single permanent redirect to the final destination.'
      );
    },
  },
  {
    id: 'canonical',
    category: 'technical',
    severity: 'high',
    label: 'Canonical URL',
    description: 'Checks for a single canonical tag that matches the page URL.',
    whyItMatters:
      'A correct self-referencing canonical helps search engines consolidate duplicate signals and choose the preferred URL.',
    howToFix:
      'Add one <link rel="canonical"> pointing at the canonical version of this page. Remove conflicting canonical tags.',
    example: '<link rel="canonical" href="https://example.com/page/" />',
    evaluate: (page) => {
      const count = page.parsed.canonicalUrls.length;
      if (count === 0) return warn('No canonical tag', 'Add a self-referencing canonical unless another URL is preferred.');
      if (count > 1) return fail(`${count} canonical tags`, 'Keep exactly one canonical tag.');
      return canonicalComparison(page)
        ? pass(page.canonical ?? 'Canonical matches')
        : fail('Canonical points to another URL', page.canonical ?? undefined);
    },
  },
  {
    id: 'meta-robots',
    category: 'technical',
    severity: 'critical',
    label: 'Meta robots indexability',
    description: 'Checks the robots meta tag for noindex or none directives.',
    whyItMatters:
      'A noindex directive removes the page from search results. Accidental noindex tags are a common cause of traffic loss.',
    howToFix:
      'Remove noindex or none from pages that should rank. Use noindex deliberately only on private or low-value pages.',
    example: '<meta name="robots" content="index, follow" />',
    evaluate: (page) => {
      const tokens = (page.parsed.metaRobots ?? '').toLowerCase();
      if (tokens.includes('noindex') || tokens.includes('none')) {
        return fail('Page is set to noindex', 'Remove noindex from the robots meta tag if this page should appear in search.');
      }
      return pass(page.parsed.metaRobots ? `Robots: ${page.parsed.metaRobots}` : 'No noindex directive');
    },
  },
  {
    id: 'x-robots-tag',
    category: 'technical',
    severity: 'high',
    label: 'X-Robots-Tag header',
    description: 'Checks the HTTP header for page-level indexation directives.',
    whyItMatters:
      'An X-Robots-Tag can override or reinforce meta robots instructions. A noindex header is invisible in the page source.',
    howToFix:
      'Remove noindex from the X-Robots-Tag header for indexable pages. Confirm the header at the server or CDN layer.',
    evaluate: (page) => {
      if (!page.xRobotsTag) return pass('No X-Robots-Tag restrictions');
      const tokens = page.xRobotsTag.toLowerCase();
      if (tokens.includes('noindex') || tokens.includes('none')) {
        return fail('Header contains noindex', page.xRobotsTag);
      }
      return pass('Header present without noindex', page.xRobotsTag);
    },
  },
  {
    id: 'robots-allowed',
    category: 'technical',
    severity: 'high',
    label: 'Allowed by robots.txt',
    description: 'Tests whether robots.txt permits search engines to crawl this URL.',
    whyItMatters:
      'If robots.txt disallows the URL, search engines may not crawl the page. If it is already indexed, Google may still show a bare URL.',
    howToFix:
      'Update the Disallow rules in robots.txt so important pages are crawlable. Test the path after editing.',
    evaluate: (page, context) => {
      if (!context.robots) return info('robots.txt unavailable', 'The crawl rules could not be loaded.');
      try {
        const url = new URL(page.finalUrl);
        const result = isPathAllowed(context.robots, `${url.pathname}${url.search}`, '*');
        return result.allowed
          ? pass('Allowed')
          : fail(`Blocked by ${result.matchedRule?.path ?? 'robots.txt'}`, 'Allow this path for crawlers that should index the page.');
      } catch {
        return info('Path could not be tested');
      }
    },
  },
  {
    id: 'doctype',
    category: 'technical',
    severity: 'low',
    label: 'HTML doctype',
    description: 'Checks for a standards-mode HTML doctype declaration.',
    whyItMatters: 'A doctype triggers standards rendering and avoids quirks-mode layout differences.',
    howToFix: 'Start the HTML document with the HTML5 doctype: <!doctype html>.',
    evaluate: (page) =>
      page.parsed.doctype?.toLowerCase().includes('doctype html')
        ? pass('HTML5 doctype')
        : warn('No HTML5 doctype', 'Add <!doctype html> as the first line of the document.'),
  },
  {
    id: 'url-structure',
    category: 'technical',
    severity: 'low',
    label: 'URL structure',
    description: 'Reviews URL length, query parameters, casing, and readability.',
    whyItMatters:
      'Clean, stable URLs are easier to share and understand. Excessive parameters can create duplicate crawl paths.',
    howToFix:
      'Prefer short lowercase paths with hyphens. Remove tracking parameters from internal links and keep URLs stable.',
    evaluate: (page) => {
      try {
        const url = new URL(page.finalUrl);
        const notes: string[] = [];
        if (url.pathname.length > 100) notes.push('path is long');
        if (url.searchParams.size > 3) notes.push('many query parameters');
        if (/[A-Z]/.test(url.pathname)) notes.push('uppercase characters');
        if (url.pathname.includes('_')) notes.push('underscores');
        if (notes.length > 0) return warn('Needs cleanup', notes.join(', '));
        return pass(`${url.pathname.length} character path`);
      } catch {
        return info('URL could not be parsed');
      }
    },
  },
  {
    id: 'hreflang',
    category: 'technical',
    severity: 'medium',
    label: 'Hreflang annotations',
    description: 'Validates language and region annotations when they are present.',
    whyItMatters:
      'Incorrect hreflang can send visitors to the wrong language version or split signals between regional pages.',
    howToFix:
      'Use valid BCP 47 language-region codes, include a self-reference, and add reciprocal return links on every alternate page.',
    example: '<link rel="alternate" hreflang="en-GB" href="https://example.com/uk/" />',
    evaluate: (page) => {
      if (page.parsed.hreflang.length === 0) return info('No hreflang annotations');
      const invalid = page.parsed.hreflang.filter(
        (entry) => entry.lang !== 'x-default' && !/^[a-z]{2,3}(-[A-Za-z0-9]{2,8})*$/i.test(entry.lang)
      );
      const selfReference = page.parsed.hreflang.some((entry) => {
        const normalized = normalizeComparableUrl(entry.href);
        const current = normalizeComparableUrl(page.finalUrl);
        return normalized && current && normalized === current;
      });
      if (invalid.length > 0) {
        return fail(`${invalid.length} invalid language code${invalid.length === 1 ? '' : 's'}`, invalid.map((entry) => entry.lang).join(', '));
      }
      if (!selfReference) {
        return warn('No self-referencing hreflang', 'Add an annotation pointing at this page for its own language.');
      }
      return pass(`${page.parsed.hreflang.length} annotations`);
    },
  },
  {
    id: 'indexability',
    category: 'technical',
    severity: 'high',
    label: 'Indexability summary',
    description: 'Combines status, robots.txt, meta robots, headers, and canonical signals.',
    whyItMatters:
      'Indexability is the result of several signals. A page must be crawlable and allowed to be indexed before it can rank.',
    howToFix:
      'Resolve every blocker listed here: status code, robots.txt, noindex directives, and canonical conflicts.',
    scored: false,
    evaluate: (page, context) => {
      const blockers: string[] = [];
      if (page.status < 200 || page.status >= 300) blockers.push(`status ${page.status}`);
      const robotsTokens = `${page.parsed.metaRobots ?? ''} ${page.xRobotsTag ?? ''}`.toLowerCase();
      if (robotsTokens.includes('noindex') || robotsTokens.includes('none')) blockers.push('noindex directive');
      if (page.parsed.canonicalUrls.length > 1) blockers.push('multiple canonicals');
      if (page.canonical && !canonicalComparison(page)) blockers.push('canonical points elsewhere');
      if (context.robots) {
        try {
          const url = new URL(page.finalUrl);
          if (!isPathAllowed(context.robots, `${url.pathname}${url.search}`, '*').allowed) {
            blockers.push('robots.txt disallow');
          }
        } catch {
          // ignore
        }
      }
      return blockers.length === 0
        ? pass('Indexable')
        : fail('Not indexable', blockers.join(', '));
    },
  },
  {
    id: 'favicon',
    category: 'technical',
    severity: 'info',
    label: 'Favicon',
    description: 'Checks for an explicit favicon link.',
    whyItMatters: 'A favicon improves brand recognition in browser tabs and bookmarks. It is not a ranking factor.',
    howToFix: 'Declare a favicon in the document head and place favicon.ico at the site root as a fallback.',
    scored: false,
    evaluate: (page) => (page.parsed.favicon ? pass(page.parsed.favicon) : info('No favicon link found')),
  },
  {
    id: 'pagination',
    category: 'technical',
    severity: 'info',
    label: 'Pagination annotations',
    description: 'Checks for rel=next and rel=prev links.',
    whyItMatters:
      'Google no longer uses rel=next/prev for indexing, but the annotations can still clarify relationships for other systems.',
    howToFix: 'Use crawlable links to paginated pages. Add rel=next/prev only if your framework or other systems rely on them.',
    scored: false,
    evaluate: (page) =>
      page.parsed.relNext || page.parsed.relPrev
        ? pass('Pagination link present')
        : info('No pagination annotations on this page'),
  },
  {
    id: 'meta-keywords',
    category: 'technical',
    severity: 'info',
    label: 'Meta keywords tag',
    description: 'Checks whether the page still uses a meta keywords tag.',
    whyItMatters: 'Google ignores the meta keywords tag. It can reveal your keyword strategy to competitors.',
    howToFix: 'Remove <meta name="keywords">. Focus on visible, useful content and semantic markup instead.',
    scored: false,
    evaluate: (page) =>
      page.parsed.hasMetaKeywords ? warn('Meta keywords present', 'This tag is ignored by major search engines.') : pass('No meta keywords tag'),
  },

  {
    id: 'title',
    category: 'onPage',
    severity: 'critical',
    label: 'SEO title',
    description: 'Checks that the page has a non-empty HTML title.',
    whyItMatters:
      'The title is a strong relevance signal and the clickable headline in search results. Missing titles lead to poor, auto-generated snippets.',
    howToFix:
      'Write a unique, descriptive title for every page. Lead with the primary topic and add the brand where useful.',
    example: '<title>Technical SEO Audit Checklist | Learn with Umar</title>',
    evaluate: (page) =>
      page.parsed.title && page.parsed.title.trim()
        ? pass(page.parsed.title.slice(0, 120))
        : fail('No title tag', 'Add a unique <title> in the document head.'),
  },
  {
    id: 'title-length',
    category: 'onPage',
    severity: 'medium',
    label: 'Title length',
    description: 'Reviews the title length for likely SERP truncation.',
    whyItMatters:
      'Titles that are too short waste relevance space; very long titles are often truncated in search results.',
    howToFix: 'Aim for roughly 30–60 characters and put the most important words first.',
    evaluate: (page) => {
      const title = page.parsed.title ?? '';
      if (!title) return info('No title to evaluate');
      const length = title.length;
      if (length >= 30 && length <= 60) return pass(`${length} characters`);
      if (length >= 20 && length <= 70) return warn(`${length} characters`, 'Close to the recommended range.');
      return fail(`${length} characters`, 'Rewrite the title to roughly 30–60 characters.');
    },
  },
  {
    id: 'description',
    category: 'onPage',
    severity: 'high',
    label: 'Meta description',
    description: 'Checks that the page has a meta description.',
    whyItMatters:
      'A well-written description can improve click-through rate. Search engines may rewrite it, but a clear source description still helps.',
    howToFix:
      'Add a unique meta description that summarizes the page and includes the main topic naturally.',
    example: '<meta name="description" content="Run a free technical SEO audit covering crawlability, indexability, links, and more." />',
    evaluate: (page) =>
      page.parsed.metaDescription && page.parsed.metaDescription.trim()
        ? pass(page.parsed.metaDescription.slice(0, 160))
        : fail('No meta description', 'Add a unique meta description in the document head.'),
  },
  {
    id: 'description-length',
    category: 'onPage',
    severity: 'low',
    label: 'Meta description length',
    description: 'Reviews the meta description length.',
    whyItMatters: 'Descriptions that are too short may be replaced by search engines; long descriptions are often truncated.',
    howToFix: 'Aim for roughly 70–160 characters with a clear benefit and a natural call to action.',
    evaluate: (page) => {
      const description = page.parsed.metaDescription ?? '';
      if (!description) return info('No description to evaluate');
      const length = description.length;
      if (length >= 70 && length <= 160) return pass(`${length} characters`);
      if (length >= 50 && length <= 170) return warn(`${length} characters`, 'Close to the recommended range.');
      return fail(`${length} characters`, 'Rewrite the description to roughly 70–160 characters.');
    },
  },
  {
    id: 'h1',
    category: 'onPage',
    severity: 'high',
    label: 'H1 heading',
    description: 'Checks for exactly one H1 on the page.',
    whyItMatters:
      'The H1 reinforces the page topic for readers and search engines. Multiple H1s are valid HTML but can dilute the outline.',
    howToFix: 'Use one descriptive H1 that matches the page intent. Use H2/H3 for sections.',
    evaluate: (page) => {
      const count = page.parsed.headings.h1.length;
      if (count === 1) return pass(page.parsed.headings.h1[0]?.slice(0, 120) ?? 'One H1');
      if (count === 0) return fail('No H1', 'Add one descriptive H1 near the top of the main content.');
      return warn(`${count} H1 tags`, 'Consider consolidating to one primary H1.');
    },
  },
  {
    id: 'heading-hierarchy',
    category: 'onPage',
    severity: 'medium',
    label: 'Heading hierarchy',
    description: 'Checks for skipped heading levels in the document outline.',
    whyItMatters:
      'A logical heading order helps screen readers and helps search engines understand section relationships.',
    howToFix: 'Nest headings sequentially: H1, then H2 for major sections, H3 for subsections. Do not use headings only for font size.',
    evaluate: (page) => {
      const order = page.parsed.headings.order;
      if (order.length < 2) return info('Not enough headings to evaluate');
      let skips = 0;
      let previous = order[0]?.level ?? 1;
      for (const heading of order.slice(1)) {
        if (heading.level > previous + 1) skips += 1;
        previous = heading.level;
      }
      return skips > 0
        ? warn(`${skips} skipped level${skips === 1 ? '' : 's'}`, 'Insert the missing heading level or restructure the outline.')
        : pass(`${order.length} headings in order`);
    },
  },
  {
    id: 'internal-links',
    category: 'onPage',
    severity: 'medium',
    label: 'Internal linking',
    description: 'Counts unique internal links from the page.',
    whyItMatters:
      'Internal links spread authority, help crawlers discover pages, and guide readers. Orphaned pages are harder to rank.',
    howToFix: 'Link to related pages with descriptive anchor text. Add links from important pages to new or underperforming content.',
    evaluate: (page) => {
      if (page.internalLinks >= 3) return pass(`${page.internalLinks} internal links`);
      if (page.internalLinks > 0) return warn(`${page.internalLinks} internal link${page.internalLinks === 1 ? '' : 's'}`, 'Add more contextual internal links.');
      return fail('No internal links', 'Add links to relevant pages on the same site.');
    },
  },
  {
    id: 'external-links',
    category: 'onPage',
    severity: 'info',
    label: 'External linking',
    description: 'Counts external links from the page.',
    whyItMatters:
      'Citing useful sources can improve trust. External links are not required, and adding them only for SEO is not recommended.',
    howToFix: 'Link to genuinely useful sources when it helps the reader. Use rel="nofollow" or "sponsored" where appropriate.',
    scored: false,
    evaluate: (page) =>
      page.externalLinks > 0 ? pass(`${page.externalLinks} external links`) : info('No external links'),
  },
  {
    id: 'open-graph',
    category: 'onPage',
    severity: 'low',
    label: 'Open Graph metadata',
    description: 'Checks for the core Open Graph tags used by social platforms.',
    whyItMatters:
      'Open Graph tags control the title, description, and image shown when a page is shared. They help click-through on social and messaging apps.',
    howToFix: 'Add og:title, og:description, and an absolute og:image URL. Use a 1200×630 image where possible.',
    example: '<meta property="og:title" content="Page title" />',
    evaluate: (page) => {
      const tags = page.parsed.openGraph;
      const present = ['og:title', 'og:description', 'og:image'].filter((tag) => Boolean(tags[tag]?.trim()));
      if (present.length === 3) return pass('Core Open Graph tags present');
      if (present.length > 0) return warn(`${present.length} of 3 core tags`, `Missing: ${['og:title', 'og:description', 'og:image'].filter((tag) => !present.includes(tag)).join(', ')}`);
      return warn('No Open Graph tags', 'Add og:title, og:description, and og:image.');
    },
  },
  {
    id: 'twitter-card',
    category: 'onPage',
    severity: 'low',
    label: 'Twitter / X card',
    description: 'Checks for a Twitter card declaration.',
    whyItMatters:
      'Twitter cards create richer link previews when a page is shared on X. They do not directly affect rankings.',
    howToFix: 'Add <meta name="twitter:card" content="summary_large_image"> and supporting title, description, and image tags.',
    evaluate: (page) =>
      page.parsed.twitter['twitter:card']
        ? pass(page.parsed.twitter['twitter:card'])
        : warn('No Twitter card', 'Add a card declaration for richer social previews.'),
  },
  {
    id: 'structured-data',
    category: 'onPage',
    severity: 'medium',
    label: 'Structured data',
    description: 'Checks for valid JSON-LD, microdata, or RDFa.',
    whyItMatters:
      'Structured data helps search engines understand entities and can make pages eligible for rich results. Invalid markup can be ignored.',
    howToFix:
      'Add JSON-LD for the page type (Article, Product, LocalBusiness, Organization, etc.) and validate it with Google’s Rich Results Test.',
    example: '<script type="application/ld+json">{"@context":"https://schema.org","@type":"Article","headline":"..."}</script>',
    evaluate: (page) => {
      const structured = page.structuredData;
      if (structured.types.length === 0) return warn('No structured data found', 'Add schema markup that matches the page.');
      if (structured.invalidBlocks > 0) return warn(`${structured.types.length} type(s), ${structured.invalidBlocks} invalid block(s)`);
      return pass(structured.types.slice(0, 5).join(', '));
    },
  },
  {
    id: 'keyword-in-title',
    category: 'onPage',
    severity: 'medium',
    label: 'Target keyword in title',
    description: 'Checks whether the target keyword appears in the SEO title.',
    whyItMatters: 'A natural keyword match helps search engines and readers understand what the page is about.',
    howToFix: 'Include the target keyword near the beginning of the title without sacrificing readability or uniqueness.',
    evaluate: (page, context) => {
      if (!context.targetKeyword) return info('No target keyword provided');
      return targetKeywordIn(page.parsed.title, context.targetKeyword)
        ? pass('Keyword found in title')
        : warn('Keyword not found in title', `Target: “${context.targetKeyword}”. Use the phrase naturally if it matches the page intent.`);
    },
  },
  {
    id: 'keyword-in-h1',
    category: 'onPage',
    severity: 'medium',
    label: 'Target keyword in H1',
    description: 'Checks whether the target keyword appears in the H1.',
    whyItMatters: 'The H1 gives search engines a strong topical signal. It should match the page’s primary intent.',
    howToFix: 'Use the target keyword naturally in the H1, then support it with related terms in the body.',
    evaluate: (page, context) => {
      if (!context.targetKeyword) return info('No target keyword provided');
      return targetKeywordIn(page.parsed.headings.h1[0], context.targetKeyword)
        ? pass('Keyword found in H1')
        : warn('Keyword not found in H1', `Target: “${context.targetKeyword}”.`);
    },
  },
  {
    id: 'keyword-in-first-paragraph',
    category: 'onPage',
    severity: 'low',
    label: 'Target keyword in opening content',
    description: 'Checks whether the target keyword appears in the first paragraph.',
    whyItMatters: 'Early usage confirms topical relevance for readers and search engines.',
    howToFix: 'Mention the primary topic naturally in the opening paragraph. Avoid keyword stuffing.',
    evaluate: (page, context) => {
      if (!context.targetKeyword) return info('No target keyword provided');
      const firstParagraph = page.parsed.paragraphs[0] ?? '';
      return targetKeywordIn(firstParagraph, context.targetKeyword)
        ? pass('Keyword found in the first paragraph')
        : warn('Keyword not found in the first paragraph', `Target: “${context.targetKeyword}”.`);
    },
  },
  {
    id: 'keyword-in-url',
    category: 'onPage',
    severity: 'low',
    label: 'Target keyword in URL',
    description: 'Checks whether the target keyword appears in the URL path.',
    whyItMatters: 'Descriptive URLs can reinforce relevance and are easier for people to understand.',
    howToFix: 'Use a short, stable, descriptive slug that includes the primary topic. Avoid changing URLs without a redirect.',
    evaluate: (page, context) => {
      if (!context.targetKeyword) return info('No target keyword provided');
      try {
        const path = decodeURIComponent(new URL(page.finalUrl).pathname).replace(/[-_/]+/g, ' ');
        return targetKeywordIn(path, context.targetKeyword)
          ? pass('Keyword found in URL')
          : warn('Keyword not found in URL', `Target: “${context.targetKeyword}”. Only change URLs when the long-term benefit is clear.`);
      } catch {
        return info('URL could not be parsed');
      }
    },
  },

  {
    id: 'ttfb',
    category: 'performance',
    severity: 'high',
    label: 'Time to first byte (TTFB)',
    description: 'Measures how long the server took to start sending a response.',
    whyItMatters:
      'TTFB influences overall page speed. Slow server responses delay every resource that follows. This is a single crawl measurement, not a field metric.',
    howToFix:
      'Use caching, a CDN, faster hosting, compressed responses, and efficient server-side rendering. Measure again from multiple locations.',
    evaluate: (page) => {
      const value = formatMs(page.ttfbMs);
      if (page.ttfbMs < 500) return pass(value);
      if (page.ttfbMs < 1000) return warn(value, 'Aim for a consistently fast server response, ideally under 500 ms.');
      return fail(value, 'Investigate hosting, CDN, and server-side rendering time.');
    },
  },
  {
    id: 'compression',
    category: 'performance',
    severity: 'high',
    label: 'Text compression',
    description: 'Checks the Content-Encoding response header.',
    whyItMatters:
      'Compressing HTML, CSS, and JavaScript can dramatically reduce transfer size and improve loading speed.',
    howToFix: 'Enable Brotli or gzip compression for text responses at the server or CDN.',
    evaluate: (page) => {
      const encoding = page.compression?.toLowerCase() ?? '';
      return /gzip|br|deflate/.test(encoding)
        ? pass(encoding)
        : fail('No text compression', 'Enable Brotli or gzip for HTML responses.');
    },
  },
  {
    id: 'cache-headers',
    category: 'performance',
    severity: 'medium',
    label: 'Cache headers',
    description: 'Checks for browser or CDN caching guidance.',
    whyItMatters:
      'Caching reduces repeated downloads and server load. HTML caching needs care, but static assets benefit heavily.',
    howToFix: 'Set Cache-Control policies appropriate to the resource. Use a CDN for global delivery.',
    evaluate: (page) => {
      const cacheControl = page.headers['cache-control'] ?? '';
      const cdnHit =
        page.headers['cf-cache-status'] || page.headers['x-cache'] || page.headers['x-vercel-cache'];
      if (/no-store|no-cache/i.test(cacheControl)) {
        return warn('Caching disabled', cacheControl.slice(0, 120));
      }
      if (/max-age|s-maxage|stale-while-revalidate/i.test(cacheControl) || cdnHit) {
        return pass(cacheControl || `CDN cache: ${cdnHit}`);
      }
      return warn('No explicit cache policy', 'Add Cache-Control headers or serve through a CDN.');
    },
  },
  {
    id: 'html-size',
    category: 'performance',
    severity: 'medium',
    label: 'HTML document size',
    description: 'Measures the size of the HTML document.',
    whyItMatters:
      'Large HTML documents take longer to download and parse, especially on mobile connections. Embedded assets and inline data often increase size.',
    howToFix: 'Remove unused inline scripts and styles, move large data payloads out of the document, and paginate long content.',
    evaluate: (page) => {
      const value = formatBytes(page.htmlBytes);
      if (page.htmlBytes < 200 * 1024) return pass(value);
      if (page.htmlBytes < 500 * 1024) return warn(value, 'Review large inline scripts, styles, and embedded data.');
      return fail(value, 'Reduce document size below 500 KB, ideally below 200 KB.');
    },
  },
  {
    id: 'render-blocking',
    category: 'performance',
    severity: 'medium',
    label: 'Render-blocking resources',
    description: 'Counts synchronous head scripts and stylesheets.',
    whyItMatters:
      'Render-blocking resources delay first paint. This is a static HTML signal; Google PageSpeed provides the full waterfall analysis.',
    howToFix:
      'Defer non-critical JavaScript, inline critical CSS, and load non-critical styles asynchronously. Test with PageSpeed Insights.',
    evaluate: (page) => {
      const total = page.parsed.renderBlockingScripts + page.parsed.renderBlockingStyles;
      if (total <= 2) return pass(`${total} render-blocking resource${total === 1 ? '' : 's'}`);
      if (total <= 5) return warn(`${total} render-blocking resources`);
      return fail(`${total} render-blocking resources`, 'Reduce synchronous scripts and styles in the document head.');
    },
  },
  {
    id: 'lazy-images',
    category: 'performance',
    severity: 'low',
    label: 'Image lazy loading',
    description: 'Checks how many images use native lazy loading.',
    whyItMatters:
      'Lazy loading below-the-fold images can reduce initial network work. The hero image should usually load eagerly.',
    howToFix: 'Add loading="lazy" to below-the-fold images. Keep above-the-fold hero images eager and prioritized.',
    evaluate: (page) => {
      if (page.parsed.images.length === 0) return info('No images');
      const ratio = percentage(page.lazyImages, page.parsed.images.length);
      if (ratio >= 50) return pass(`${ratio}% lazy loaded`);
      if (page.lazyImages > 0) return warn(`${ratio}% lazy loaded`);
      return warn('No lazy-loaded images', 'Lazy load images that are below the fold.');
    },
  },
  {
    id: 'modern-images',
    category: 'performance',
    severity: 'low',
    label: 'Modern image formats',
    description: 'Checks for WebP or AVIF images.',
    whyItMatters: 'Modern formats usually deliver smaller files than JPEG or PNG at comparable quality.',
    howToFix: 'Serve WebP or AVIF with responsive sizes and keep a JPEG/PNG fallback only where necessary.',
    evaluate: (page) => {
      if (page.parsed.images.length === 0) return info('No images');
      const ratio = percentage(page.modernImages, page.parsed.images.length);
      if (ratio >= 50) return pass(`${ratio}% WebP/AVIF`);
      if (page.modernImages > 0) return warn(`${ratio}% WebP/AVIF`);
      return warn('No WebP or AVIF images', 'Convert suitable images to WebP or AVIF.');
    },
  },

  {
    id: 'viewport',
    category: 'mobile',
    severity: 'high',
    label: 'Mobile viewport',
    description: 'Checks the viewport meta tag for responsive rendering.',
    whyItMatters:
      'Without a responsive viewport, mobile browsers render a desktop-width page that is difficult to read and tap.',
    howToFix: 'Add <meta name="viewport" content="width=device-width, initial-scale=1"> to the head.',
    evaluate: (page) => {
      const viewport = page.parsed.viewport;
      if (!viewport) return fail('No viewport meta tag', 'Add width=device-width, initial-scale=1.');
      const values = viewportContent(page);
      if (values.width === 'device-width') return pass(viewport);
      return warn(`Viewport: ${viewport}`, 'Set width=device-width.');
    },
  },
  {
    id: 'viewport-zoom',
    category: 'mobile',
    severity: 'medium',
    label: 'Pinch zoom allowed',
    description: 'Checks whether the viewport blocks user zoom.',
    whyItMatters:
      'Disabling zoom harms accessibility for low-vision users. Mobile browsers may also ignore the restriction.',
    howToFix: 'Remove user-scalable=no and avoid maximum-scale values that prevent zooming.',
    evaluate: (page) => {
      if (!page.parsed.viewport) return info('No viewport to evaluate');
      const values = viewportContent(page);
      if (values['user-scalable'] === 'no') {
        return fail('Zoom disabled', 'Remove user-scalable=no from the viewport tag.');
      }
      const maximumScale = Number(values['maximum-scale']);
      if (Number.isFinite(maximumScale) && maximumScale < 3) {
        return warn(`Maximum scale ${maximumScale}`, 'Allow users to zoom to at least 300%.');
      }
      return pass('Zoom not restricted');
    },
  },
  {
    id: 'responsive-images',
    category: 'mobile',
    severity: 'low',
    label: 'Responsive images',
    description: 'Checks whether images provide responsive srcset sources.',
    whyItMatters:
      'Responsive images let phones download smaller files instead of desktop-sized assets.',
    howToFix: 'Add srcset and sizes to content images so the browser can choose an appropriate file.',
    evaluate: (page) => {
      const images = page.parsed.images;
      if (images.length === 0) return info('No images');
      const responsive = images.filter((image) => Boolean(image.srcset)).length;
      const ratio = percentage(responsive, images.length);
      if (ratio >= 30) return pass(`${ratio}% with srcset`);
      if (responsive > 0) return warn(`${ratio}% with srcset`);
      return warn('No responsive images', 'Add srcset/sizes for content images.');
    },
  },

  {
    id: 'word-count',
    category: 'content',
    severity: 'high',
    label: 'Content depth',
    description: 'Counts visible words in the page body.',
    whyItMatters:
      'Thin pages often struggle to satisfy search intent. There is no universal word count, but useful pages usually cover the topic in enough depth.',
    howToFix:
      'Add genuinely useful detail, examples, and answers to related questions. Do not pad content to hit a number.',
    evaluate: (page) => {
      if (page.parsed.wordCount >= 600) return pass(`${page.parsed.wordCount} words`);
      if (page.parsed.wordCount >= 300) return warn(`${page.parsed.wordCount} words`, 'Review whether the page fully answers the query.');
      if (page.parsed.wordCount >= 150) return warn(`${page.parsed.wordCount} words`, 'This page may be thin for competitive queries.');
      return fail(`${page.parsed.wordCount} words`, 'Expand the content or consolidate it with a stronger page.');
    },
  },
  {
    id: 'text-ratio',
    category: 'content',
    severity: 'medium',
    label: 'Text-to-HTML ratio',
    description: 'Compares visible text length with document size.',
    whyItMatters:
      'A very low ratio can indicate heavy markup, inline scripts, or little visible content. It is a diagnostic, not a direct ranking factor.',
    howToFix: 'Reduce unnecessary inline code and embed heavier data outside the document. Focus on user-visible content.',
    evaluate: (page) => {
      const ratio = page.parsed.textHtmlRatio;
      if (ratio >= 10) return pass(`${ratio}%`);
      if (ratio >= 5) return warn(`${ratio}%`, 'The document contains a lot of markup relative to visible text.');
      return fail(`${ratio}%`, 'Review inline scripts/styles and page structure.');
    },
  },
  {
    id: 'readability',
    category: 'content',
    severity: 'low',
    label: 'Readability',
    description: 'Estimates Flesch reading ease for the page body.',
    whyItMatters:
      'Readable content keeps visitors engaged. The score is a rough guide and should not override the audience’s needs.',
    howToFix: 'Shorten sentences, prefer common words, and break long paragraphs into smaller sections.',
    evaluate: (page) => {
      if (page.parsed.wordCount < 80) return info('Not enough text to evaluate');
      if (page.readability >= 50) return pass(`${page.readability}/100`);
      if (page.readability >= 30) return warn(`${page.readability}/100`, 'Consider shorter sentences and simpler wording.');
      return fail(`${page.readability}/100`, 'The text is very difficult to read. Simplify the prose.');
    },
  },
  {
    id: 'paragraph-structure',
    category: 'content',
    severity: 'low',
    label: 'Paragraph structure',
    description: 'Checks the average paragraph length.',
    whyItMatters: 'Long walls of text are hard to scan, especially on mobile. Short paragraphs improve comprehension.',
    howToFix: 'Break long paragraphs into 2–4 sentence chunks and use descriptive subheadings.',
    evaluate: (page) => {
      if (page.parsed.paragraphs.length < 2) return info('Not enough paragraphs to evaluate');
      const average =
        page.parsed.paragraphs.reduce((total, paragraph) => total + paragraph.split(/\s+/).length, 0) /
        page.parsed.paragraphs.length;
      if (average <= 120) return pass(`${Math.round(average)} words average`);
      if (average <= 180) return warn(`${Math.round(average)} words average`);
      return fail(`${Math.round(average)} words average`, 'Split long paragraphs.');
    },
  },
  {
    id: 'h2-structure',
    category: 'content',
    severity: 'low',
    label: 'Section structure',
    description: 'Checks whether the page uses H2 sections.',
    whyItMatters: 'Subheadings make long content scannable and clarify the topic outline.',
    howToFix: 'Add descriptive H2 headings for major sections and H3s for subsections.',
    evaluate: (page) => {
      const count = page.parsed.headings.h2.length;
      if (count >= 2) return pass(`${count} H2 sections`);
      if (count === 1) return warn('1 H2 section');
      return page.parsed.wordCount > 300
        ? warn('No H2 sections', 'Add descriptive section headings.')
        : info('Short page without H2 sections');
    },
  },
  {
    id: 'keyword-density',
    category: 'content',
    severity: 'medium',
    label: 'Keyword usage',
    description: 'Estimates how often the target keyword appears in the body.',
    whyItMatters:
      'Natural usage reinforces relevance. Overuse can read as keyword stuffing and harms quality; there is no ideal density.',
    howToFix: 'Use the keyword where it helps clarity, and add related concepts and synonyms instead of repeating it mechanically.',
    evaluate: (page, context) => {
      if (!context.targetKeyword) return info('No target keyword provided');
      const occurrences = countPhraseOccurrences(page.parsed.bodyText, context.targetKeyword);
      const density = page.parsed.wordCount > 0 ? (occurrences / page.parsed.wordCount) * 100 : 0;
      const percentageValue = `${occurrences} use${occurrences === 1 ? '' : 's'} (${density.toFixed(2)}%)`;
      if (occurrences === 0) return warn('Keyword not found in body', `Target: “${context.targetKeyword}”.`);
      if (density > 3.5) return fail(percentageValue, 'Reduce repetition and use synonyms.');
      if (density >= 0.3 && density <= 2.5) return pass(percentageValue);
      return warn(percentageValue, 'Review whether usage sounds natural.');
    },
  },

  {
    id: 'image-alt',
    category: 'accessibility',
    severity: 'high',
    label: 'Image alternative text',
    description: 'Checks images for alt attributes.',
    whyItMatters:
      'Alt text makes images accessible to screen-reader users and helps search engines understand image content.',
    howToFix:
      'Add descriptive alt text to informative images. Use alt="" only for purely decorative images. Do not stuff keywords.',
    example: '<img src="chart.png" alt="Crawl depth distribution for example.com" />',
    evaluate: (page) => {
      const total = page.parsed.images.length;
      if (total === 0) return info('No images');
      if (page.missingAlt === 0) return pass(`${total} images with alt attributes`);
      return fail(`${page.missingAlt} of ${total} images missing alt`, 'Add alt text to informative images.');
    },
  },
  {
    id: 'html-lang',
    category: 'accessibility',
    severity: 'medium',
    label: 'Document language',
    description: 'Checks the lang attribute on the html element.',
    whyItMatters:
      'The language attribute helps screen readers pronounce content and helps search engines serve the right regional version.',
    howToFix: 'Add a valid language code to the html element, for example <html lang="en">.',
    evaluate: (page) =>
      page.parsed.htmlLang && /^[a-z]{2,3}(-[A-Za-z0-9]{2,8})*$/i.test(page.parsed.htmlLang)
        ? pass(page.parsed.htmlLang)
        : fail('Missing or invalid lang attribute', 'Add a valid lang attribute to <html>.'),
  },
  {
    id: 'empty-links',
    category: 'accessibility',
    severity: 'medium',
    label: 'Links with accessible names',
    description: 'Counts links that have no text, image alt, aria-label, or title.',
    whyItMatters: 'Links without an accessible name are unusable with a screen reader and may be ignored by search engines.',
    howToFix: 'Add descriptive link text. If the link contains only an icon, add aria-label or visually hidden text.',
    evaluate: (page) => {
      const empty = page.parsed.anchors.filter((anchor) => !anchor.text.trim()).length;
      if (empty === 0) return pass(`${page.parsed.anchors.length} links have names`);
      return warn(`${empty} link${empty === 1 ? '' : 's'} without accessible text`, 'Add visible text or aria-label.');
    },
  },
  {
    id: 'form-labels',
    category: 'accessibility',
    severity: 'medium',
    label: 'Form field labels',
    description: 'Checks form controls for labels or ARIA names.',
    whyItMatters: 'Labels tell screen-reader users what information each field expects.',
    howToFix: 'Use a visible <label for="field-id"> or add aria-label where a visible label is not possible.',
    evaluate: (page) => {
      if (page.parsed.formFields.length === 0) return info('No form fields');
      const unlabeled = page.parsed.formFields.filter((field) => !field.hasAccessibleLabel).length;
      if (unlabeled === 0) return pass(`${page.parsed.formFields.length} fields labeled`);
      return warn(`${unlabeled} field${unlabeled === 1 ? '' : 's'} without a label`);
    },
  },
  {
    id: 'iframe-titles',
    category: 'accessibility',
    severity: 'low',
    label: 'Iframe titles',
    description: 'Checks embedded frames for title attributes.',
    whyItMatters: 'A frame title helps screen-reader users understand the embedded content.',
    howToFix: 'Add a concise title attribute to every iframe.',
    evaluate: (page) => {
      if (page.parsed.iframes.length === 0) return info('No iframes');
      const missing = page.parsed.iframes.filter((iframe) => !iframe.title?.trim()).length;
      return missing === 0 ? pass('All iframes titled') : warn(`${missing} iframe${missing === 1 ? '' : 's'} without a title`);
    },
  },
  {
    id: 'generic-anchor-text',
    category: 'accessibility',
    severity: 'low',
    label: 'Descriptive link text',
    description: 'Checks for generic anchors such as “click here” or “read more”.',
    whyItMatters: 'Descriptive links help users and search engines understand the destination out of context.',
    howToFix: 'Replace generic text with a short description of the destination.',
    evaluate: (page) => {
      const generic = page.parsed.anchors.filter((anchor) =>
        /^(click here|here|read more|more|learn more|this link|link)$/i.test(anchor.text.trim())
      ).length;
      if (generic === 0) return pass('Descriptive anchors');
      return warn(`${generic} generic anchor${generic === 1 ? '' : 's'}`, 'Use text that describes the destination.');
    },
  },

  {
    id: 'hsts',
    category: 'security',
    severity: 'medium',
    label: 'HTTP Strict Transport Security',
    description: 'Checks the Strict-Transport-Security header.',
    whyItMatters:
      'HSTS tells browsers to use HTTPS for future visits, reducing downgrade and cookie-theft risk.',
    howToFix: 'Send Strict-Transport-Security with a max-age of at least six months after confirming HTTPS works everywhere.',
    evaluate: (page) => {
      if (!page.finalUrl.startsWith('https://')) return info('HSTS requires HTTPS');
      const header = page.headers['strict-transport-security'];
      return header
        ? pass(`max-age present`)
        : warn('HSTS header missing', 'Add Strict-Transport-Security after validating HTTPS.');
    },
  },
  {
    id: 'csp',
    category: 'security',
    severity: 'medium',
    label: 'Content Security Policy',
    description: 'Checks for a Content Security Policy header.',
    whyItMatters:
      'CSP helps prevent cross-site scripting and unwanted third-party resources. It is defense in depth, not an SEO ranking factor.',
    howToFix:
      'Start with a report-only policy, then enforce a strict policy that allows only the resources you trust.',
    evaluate: (page) => {
      const csp = page.headers['content-security-policy'] || page.headers['content-security-policy-report-only'];
      return csp ? pass('CSP present') : warn('CSP header missing');
    },
  },
  {
    id: 'x-content-type-options',
    category: 'security',
    severity: 'low',
    label: 'MIME sniffing protection',
    description: 'Checks the X-Content-Type-Options header.',
    whyItMatters: 'Preventing MIME sniffing reduces the risk of malicious files being interpreted as executable content.',
    howToFix: 'Send X-Content-Type-Options: nosniff.',
    evaluate: (page) =>
      (page.headers['x-content-type-options'] ?? '').toLowerCase().includes('nosniff')
        ? pass('nosniff enabled')
        : warn('Header missing'),
  },
  {
    id: 'referrer-policy',
    category: 'security',
    severity: 'low',
    label: 'Referrer policy',
    description: 'Checks for a Referrer-Policy header.',
    whyItMatters: 'A referrer policy controls how much URL information is shared with other sites.',
    howToFix: 'Use a sensible policy such as strict-origin-when-cross-origin.',
    evaluate: (page) => (page.headers['referrer-policy'] ? pass(page.headers['referrer-policy']) : warn('Header missing')),
  },
  {
    id: 'frame-protection',
    category: 'security',
    severity: 'medium',
    label: 'Clickjacking protection',
    description: 'Checks for X-Frame-Options or a CSP frame-ancestors directive.',
    whyItMatters: 'Frame protection prevents other sites from embedding your pages in deceptive clickjacking layouts.',
    howToFix: 'Send X-Frame-Options: SAMEORIGIN or CSP frame-ancestors with the allowed origins.',
    evaluate: (page) => {
      const xFrame = page.headers['x-frame-options'];
      const csp = page.headers['content-security-policy'] ?? '';
      return xFrame || /frame-ancestors/i.test(csp) ? pass(xFrame || 'CSP frame-ancestors') : warn('No frame protection');
    },
  },
  {
    id: 'mixed-content',
    category: 'security',
    severity: 'high',
    label: 'Mixed content',
    description: 'Counts HTTP resources loaded from an HTTPS page.',
    whyItMatters:
      'Browsers block or warn about mixed content. Insecure resources can break layouts and weaken visitor trust.',
    howToFix: 'Serve every script, stylesheet, image, and iframe over HTTPS.',
    evaluate: (page) => {
      if (page.security.https === false) return info('Page is not HTTPS');
      return page.security.mixedContentCount === 0
        ? pass('No mixed content detected')
        : fail(`${page.security.mixedContentCount} insecure resource${page.security.mixedContentCount === 1 ? '' : 's'}`, 'Update resource URLs to HTTPS.');
    },
  },
  {
    id: 'form-http',
    category: 'security',
    severity: 'high',
    label: 'Secure form actions',
    description: 'Checks forms for HTTP submission endpoints.',
    whyItMatters: 'Submitting form data over HTTP exposes it to interception.',
    howToFix: 'Change form actions to HTTPS endpoints.',
    evaluate: (page) => {
      const insecure = page.parsed.forms.filter((form) => form.absoluteAction?.startsWith('http://')).length;
      return insecure === 0 ? pass('All forms use HTTPS') : fail(`${insecure} form${insecure === 1 ? '' : 's'} post over HTTP`);
    },
  },
  {
    id: 'server-banner',
    category: 'security',
    severity: 'low',
    label: 'Technology disclosure',
    description: 'Checks whether the server exposes framework details in X-Powered-By.',
    whyItMatters:
      'Detailed version banners make it easier to target known vulnerabilities. Removing them is a small hardening step.',
    howToFix: 'Disable the X-Powered-By header in your server or framework configuration.',
    evaluate: (page) =>
      page.headers['x-powered-by']
        ? warn(`X-Powered-By: ${page.headers['x-powered-by']}`, 'Remove technology banners where practical.')
        : pass('No X-Powered-By header'),
  },
];

export const SITE_CHECKS: SiteCheckDefinition[] = [
  {
    id: 'robots-txt',
    category: 'technical',
    severity: 'medium',
    label: 'Robots.txt availability',
    description: 'Checks whether robots.txt exists and parses cleanly.',
    whyItMatters:
      'robots.txt is not required, but it gives crawlers explicit crawl rules and can declare sitemap locations. Errors can unintentionally block crawling.',
    howToFix:
      'Publish a valid robots.txt at the site root. Include your sitemap and avoid blocking important paths.',
    evaluate: ({ robots }) => {
      if (!robots.exists) {
        return warn('robots.txt not found', robots.error);
      }
      if (robots.status && robots.status >= 400) {
        return warn(`robots.txt returned ${robots.status}`);
      }
      return pass(robots.url);
    },
  },
  {
    id: 'sitemap',
    category: 'technical',
    severity: 'high',
    label: 'XML sitemap',
    description: 'Checks for a reachable, valid XML sitemap.',
    whyItMatters:
      'A sitemap helps search engines discover pages and understand when they were updated. It is especially useful for large or new sites.',
    howToFix:
      'Generate a valid sitemap containing canonical, indexable URLs. Reference it in robots.txt and keep it updated.',
    evaluate: ({ sitemap }) => {
      if (!sitemap.exists) return fail('No XML sitemap found', sitemap.url);
      if (!sitemap.type) return fail('Sitemap could not be parsed', sitemap.errors.join(' '));
      if (sitemap.errors.length > 0) return warn('Sitemap has validation errors', sitemap.errors.join(' '));
      if (sitemap.urlCount === 0 && sitemap.childSitemaps === 0) {
        return fail('Sitemap contains no URLs');
      }
      return pass(
        `${sitemap.urlCount} URL${sitemap.urlCount === 1 ? '' : 's'}${
          sitemap.childSitemaps ? ` across ${sitemap.childSitemaps} child sitemaps` : ''
        }`
      );
    },
  },
  {
    id: 'sitemap-declared',
    category: 'technical',
    severity: 'low',
    label: 'Sitemap declared in robots.txt',
    description: 'Checks whether robots.txt references a sitemap.',
    whyItMatters: 'Declaring the sitemap in robots.txt helps crawlers find it quickly.',
    howToFix: 'Add a Sitemap: line with the absolute sitemap URL to robots.txt.',
    evaluate: ({ robots, sitemap }) => {
      if (!sitemap.exists) return info('No sitemap to declare');
      if (robots.sitemaps.length > 0) return pass(robots.sitemaps[0]);
      return warn('Sitemap not referenced in robots.txt');
    },
  },
  {
    id: 'duplicate-titles',
    category: 'onPage',
    severity: 'medium',
    label: 'Duplicate titles',
    description: 'Checks crawled pages for repeated title tags.',
    whyItMatters:
      'Duplicate titles make it harder for search engines and users to distinguish pages, and each page loses a chance at a unique search snippet.',
    howToFix: 'Write a unique title for every indexable page, reflecting that page’s specific topic and intent.',
    evaluate: ({ duplicateTitles }) => {
      if (duplicateTitles.length === 0) return pass('No duplicate titles found');
      const urls = duplicateTitles.flatMap((group) => group.urls);
      return {
        status: 'fail' as const,
        value: `${duplicateTitles.length} duplicate title group${
          duplicateTitles.length === 1 ? '' : 's'
        } across ${urls.length} pages`,
        detail: duplicateTitles
          .slice(0, 3)
          .map((group) => `“${group.value.slice(0, 80)}” on ${group.urls.length} pages`)
          .join('; '),
        affectedUrls: urls,
      };
    },
  },
  {
    id: 'duplicate-descriptions',
    category: 'onPage',
    severity: 'low',
    label: 'Duplicate meta descriptions',
    description: 'Checks crawled pages for repeated meta descriptions.',
    whyItMatters:
      'Unique descriptions improve relevance and click-through. Search engines may rewrite repeated descriptions.',
    howToFix: 'Write a distinct description for every indexable page, summarizing its specific content.',
    evaluate: ({ duplicateDescriptions }) => {
      if (duplicateDescriptions.length === 0) return pass('No duplicate descriptions found');
      const urls = duplicateDescriptions.flatMap((group) => group.urls);
      return {
        status: 'fail' as const,
        value: `${duplicateDescriptions.length} duplicate description group${
          duplicateDescriptions.length === 1 ? '' : 's'
        } across ${urls.length} pages`,
        detail: duplicateDescriptions
          .slice(0, 3)
          .map((group) => `“${group.value.slice(0, 80)}” on ${group.urls.length} pages`)
          .join('; '),
        affectedUrls: urls,
      };
    },
  },
  {
    id: 'duplicate-content',
    category: 'content',
    severity: 'medium',
    label: 'Near-duplicate content',
    description: 'Compares crawled page text for very high similarity.',
    whyItMatters:
      'Substantially duplicated pages can compete with each other and waste crawl budget. Consolidation or canonicalization is usually better.',
    howToFix:
      'Consolidate overlapping pages, add unique value to each one, or use a canonical tag to point to the preferred version.',
    evaluate: ({ duplicateContentGroups }) => {
      if (duplicateContentGroups.length === 0) return pass('No near-duplicate groups detected');
      const urls = duplicateContentGroups.flat();
      return {
        status: 'fail' as const,
        value: `${duplicateContentGroups.length} near-duplicate group${
          duplicateContentGroups.length === 1 ? '' : 's'
        }`,
        detail: duplicateContentGroups
          .slice(0, 3)
          .map((group) => group.map((url) => new URL(url).pathname).join(' ≈ '))
          .join('; '),
        affectedUrls: urls,
      };
    },
  },
  {
    id: 'broken-links',
    category: 'technical',
    severity: 'high',
    label: 'Broken links',
    description: 'Checks a sample of internal and external link destinations.',
    whyItMatters:
      'Broken links frustrate visitors and waste link equity. Internal 404s can also indicate navigation or publishing errors.',
    howToFix:
      'Replace or remove broken links. Redirect removed pages to the closest relevant replacement when appropriate.',
    evaluate: ({ links }) => {
      if (links.checked === 0) return info('No links were checked');
      const confirmed = links.broken.filter(
        (link) => link.status === null || link.status === 404 || link.status === 410 || link.status >= 500
      );
      const blocked = links.broken.filter((link) => [401, 403, 429].includes(link.status ?? 0));
      if (confirmed.length > 0) {
        return {
          status: 'fail' as const,
          value: `${confirmed.length} broken link${confirmed.length === 1 ? '' : 's'} in ${links.checked} checked`,
          detail: confirmed
            .slice(0, 3)
            .map((link) => `${link.url}${link.status ? ` (${link.status})` : ''}`)
            .join('; '),
          affectedUrls: confirmed.map((link) => link.url),
        };
      }
      if (blocked.length > 0) {
        return {
          status: 'warn' as const,
          value: `${blocked.length} link${blocked.length === 1 ? '' : 's'} blocked from automated checks`,
          detail: 'A 401/403/429 response does not always mean the link is broken. Verify those URLs manually.',
          affectedUrls: blocked.map((link) => link.url),
        };
      }
      return pass(`No broken links in ${links.checked} checked`);
    },
  },
  {
    id: 'pages-failed',
    category: 'technical',
    severity: 'high',
    label: 'Crawl failures',
    description: 'Counts discovered pages that could not be crawled.',
    whyItMatters:
      'Pages that fail to load cannot be audited or ranked. Repeated failures may indicate server reliability problems.',
    howToFix: 'Investigate failed URLs, server errors, timeouts, and blocked bot access.',
    scored: false,
    evaluate: ({ pagesFailed, pagesDiscovered }) =>
      pagesFailed === 0
        ? pass('No crawl failures')
        : warn(
            `${pagesFailed} of ${pagesDiscovered} discovered pages failed`,
            'Review server logs and retry the scan.'
          ),
  },
];
