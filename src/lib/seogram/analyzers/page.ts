import {
  containsNoindex,
  parseHtml,
  resolveHttpUrl,
} from '@/lib/seogram/parsers/html';
import { isPathAllowed, type ParsedRobots } from '@/lib/seogram/parsers/robots';
import type { SafeFetchResult } from '@/lib/seogram/security/url';
import {
  countWords,
  extractPhrases,
  extractQuestions,
  fleschReadingEase,
  keywordDensity,
  normalizeText,
  readabilityLabel,
  splitSentences,
  truncateText,
  uniqueBy,
} from '@/lib/seogram/utils/text';
import type { PageDetail, SecurityAudit, StructuredDataAudit } from '@/types/seogram';
import type { AnalyzedPage } from './types';

export interface AnalyzePageOptions {
  depth?: number;
  robots?: ParsedRobots | null;
}

function normalizeComparableUrl(value: string): string {
  try {
    const url = new URL(value);
    url.hash = '';
    return `${url.origin}${url.pathname.replace(/\/+$/, '') || '/'}`;
  } catch {
    return '';
  }
}

function buildSecurity(parsed: ReturnType<typeof parseHtml>, result: SafeFetchResult): SecurityAudit {
  const https = result.finalUrl.startsWith('https://');
  const headers = result.headers;
  const csp = headers['content-security-policy'] ?? '';
  const mixedUrls = new Set<string>();

  if (https) {
    const resources = [
      ...parsed.scripts.map((script) => script.src),
      ...parsed.stylesheets.map((stylesheet) => stylesheet.absoluteHref),
      ...parsed.images.map((image) => image.absoluteSrc),
      ...parsed.iframes.map((iframe) => iframe.src),
    ];
    for (const resource of resources) {
      if (resource && resource.startsWith('http://')) mixedUrls.add(resource);
    }
  }

  return {
    https,
    hsts: Boolean(headers['strict-transport-security']),
    csp: Boolean(headers['content-security-policy'] || headers['content-security-policy-report-only']),
    xContentTypeOptions: (headers['x-content-type-options'] ?? '').toLowerCase().includes('nosniff'),
    referrerPolicy: Boolean(headers['referrer-policy']),
    frameProtection: Boolean(headers['x-frame-options'] || /frame-ancestors/i.test(csp)),
    serverBanner: headers['x-powered-by'] ?? null,
    mixedContentCount: mixedUrls.size,
    formHttpCount: parsed.forms.filter((form) => form.absoluteAction?.startsWith('http://')).length,
    headers: Object.fromEntries(
      Object.entries(headers).filter(
        ([key]) =>
          [
            'strict-transport-security',
            'content-security-policy',
            'content-security-policy-report-only',
            'x-content-type-options',
            'referrer-policy',
            'x-frame-options',
            'x-powered-by',
            'server',
            'cache-control',
            'content-encoding',
            'content-type',
            'x-robots-tag',
          ].includes(key)
      )
    ),
  };
}

export function analyzeFetchedPage(
  result: SafeFetchResult,
  requestedUrl: string,
  options: AnalyzePageOptions = {}
): AnalyzedPage {
  const parsed = parseHtml(result.body, result.finalUrl);
  const xRobotsTag = result.headers['x-robots-tag'] ?? null;
  const canonical = parsed.canonicalUrls[0] ?? null;
  const canonicalComparable = canonical ? normalizeComparableUrl(canonical) : '';
  const currentComparable = normalizeComparableUrl(result.finalUrl);
  const canonicalMatches = Boolean(canonicalComparable && canonicalComparable === currentComparable);

  const internal = uniqueBy(
    parsed.anchors.filter((anchor) => anchor.type === 'internal' && anchor.absoluteHref),
    (anchor) => anchor.absoluteHref as string
  );
  const external = uniqueBy(
    parsed.anchors.filter((anchor) => anchor.type === 'external' && anchor.absoluteHref),
    (anchor) => anchor.absoluteHref as string
  );

  const missingAlt = parsed.images.filter((image) => image.missingAlt).length;
  const emptyAlt = parsed.images.filter((image) => image.emptyAlt).length;
  const lazyImages = parsed.images.filter((image) => image.lazy).length;
  const modernImages = parsed.images.filter((image) => ['webp', 'avif'].includes(image.format)).length;
  const noindex = containsNoindex(parsed, xRobotsTag);
  let robotsBlocked = false;
  if (options.robots) {
    try {
      const url = new URL(result.finalUrl);
      robotsBlocked = !isPathAllowed(options.robots, `${url.pathname}${url.search}`, '*').allowed;
    } catch {
      robotsBlocked = false;
    }
  }
  const indexable =
    result.ok &&
    !noindex &&
    !robotsBlocked &&
    parsed.canonicalUrls.length <= 1 &&
    (!canonical || canonicalMatches);

  const structuredData: StructuredDataAudit = {
    jsonLdBlocks: parsed.structuredData.jsonLdBlocks,
    invalidBlocks: parsed.structuredData.invalidBlocks,
    types: parsed.structuredData.types,
    microdataTypes: parsed.structuredData.microdataTypes,
    rdfaTypes: parsed.structuredData.rdfaTypes,
    errors: parsed.structuredData.errors,
  };

  return {
    requestedUrl,
    finalUrl: result.finalUrl,
    status: result.status,
    statusText: result.statusText,
    ok: result.ok,
    contentType: result.contentType,
    headers: result.headers,
    xRobotsTag,
    responseTimeMs: result.totalDurationMs,
    ttfbMs: result.timings.ttfbMs,
    htmlBytes: result.bytes,
    compressedBytes: result.compressedBytes,
    compression: result.headers['content-encoding'] ?? null,
    server: result.headers.server ?? null,
    redirects: result.redirects,
    depth: options.depth ?? 0,
    parsed,
    indexable,
    canonical,
    canonicalMatches,
    internalLinks: internal.length,
    externalLinks: external.length,
    nofollowLinks: parsed.anchors.filter((anchor) => anchor.nofollow).length,
    missingAlt,
    emptyAlt,
    lazyImages,
    modernImages,
    security: buildSecurity(parsed, result),
    structuredData,
    readability: fleschReadingEase(parsed.bodyText),
    keywords: keywordDensity(parsed.bodyText, 12),
    duplicateTitle: false,
    duplicateDescription: false,
    similarContent: false,
  };
}

export function buildPageDetail(page: AnalyzedPage): PageDetail {
  const parsed = page.parsed;
  const sentences = splitSentences(parsed.bodyText);
  const averageParagraphWords =
    parsed.paragraphs.length > 0
      ? Math.round(
          parsed.paragraphs.reduce((total, paragraph) => total + countWords(paragraph), 0) /
            parsed.paragraphs.length
        )
      : 0;
  const averageSentenceWords =
    sentences.length > 0
      ? Math.round(parsed.bodyText.split(/\s+/).length / sentences.length)
      : 0;
  const readability = readabilityLabel(page.readability);
  const questions = extractQuestions([...parsed.headings.order.map((heading) => heading.text), parsed.bodyText], 12);
  const phrases = uniqueBy(
    [...extractPhrases(parsed.bodyText, 10, 2), ...extractPhrases(parsed.bodyText, 10, 3)],
    (value) => value.phrase
  )
    .sort((a, b) => b.count - a.count)
    .slice(0, 12);

  const uniqueAnchors = uniqueBy(
    parsed.anchors.filter((anchor) => anchor.absoluteHref),
    (anchor) => `${anchor.absoluteHref}|${anchor.text}`
  );
  const externalDomains = new Map<string, number>();
  for (const anchor of parsed.anchors) {
    if (anchor.type !== 'external' || !anchor.absoluteHref) continue;
    try {
      const host = new URL(anchor.absoluteHref).hostname.replace(/^www\./, '');
      externalDomains.set(host, (externalDomains.get(host) ?? 0) + 1);
    } catch {
      // ignore
    }
  }

  let pathname = '';
  let queryParameters: string[] = [];
  try {
    const url = new URL(page.finalUrl);
    pathname = decodeURIComponent(url.pathname);
    queryParameters = [...url.searchParams.keys()];
  } catch {
    pathname = '';
  }
  const slug = pathname.split('/').filter(Boolean).pop() ?? '';
  const urlNotes: string[] = [];
  if (page.finalUrl.length > 115) urlNotes.push('The URL is longer than 115 characters.');
  if (/[A-Z]/.test(pathname)) urlNotes.push('The path contains uppercase characters.');
  if (pathname.includes('_')) urlNotes.push('The path uses underscores instead of hyphens.');
  if (queryParameters.length > 3) urlNotes.push('The URL has more than three query parameters.');
  if (!slug && pathname === '/') urlNotes.push('This is the homepage URL.');
  const isSeoFriendly =
    page.finalUrl.length <= 115 &&
    !/[A-Z]/.test(pathname) &&
    !pathname.includes('_') &&
    queryParameters.length <= 3;

  const title = parsed.title?.trim() || 'Untitled page';
  const description = parsed.metaDescription?.trim() || '';
  const serpTitle = truncateText(title, 60);
  const serpDescription = truncateText(description, 160);

  return {
    meta: {
      requestedUrl: page.requestedUrl,
      finalUrl: page.finalUrl,
      domain: (() => {
        try {
          return new URL(page.finalUrl).hostname;
        } catch {
          return '';
        }
      })(),
      checkedAt: new Date().toISOString(),
      status: page.status,
      statusText: page.statusText,
      contentType: page.contentType,
      responseTimeMs: page.responseTimeMs,
      ttfbMs: page.ttfbMs,
      htmlBytes: page.htmlBytes,
      compressedBytes: page.compressedBytes,
      compression: page.compression,
      redirects: page.redirects,
      server: page.server,
    },
    metadata: {
      title: parsed.title,
      titleLength: parsed.title?.length ?? 0,
      description: parsed.metaDescription,
      descriptionLength: parsed.metaDescription?.length ?? 0,
      canonical: page.canonical,
      canonicalCount: parsed.canonicalUrls.length,
      canonicalMatches: page.canonicalMatches,
      metaRobots: parsed.metaRobots,
      xRobotsTag: page.xRobotsTag,
      indexable: page.indexable,
      language: parsed.htmlLang,
      viewport: parsed.viewport,
      ogTitle: parsed.openGraph['og:title'] ?? null,
      ogDescription: parsed.openGraph['og:description'] ?? null,
      ogImage: parsed.openGraph['og:image'] ? resolveHttpUrl(parsed.openGraph['og:image'], page.finalUrl) : null,
      ogType: parsed.openGraph['og:type'] ?? null,
      twitterCard: parsed.twitter['twitter:card'] ?? null,
      twitterTitle: parsed.twitter['twitter:title'] ?? null,
      twitterDescription: parsed.twitter['twitter:description'] ?? null,
      twitterImage: parsed.twitter['twitter:image'] ? resolveHttpUrl(parsed.twitter['twitter:image'], page.finalUrl) : null,
      favicon: parsed.favicon,
      hreflang: parsed.hreflang,
    },
    headings: {
      h1: parsed.headings.h1,
      h2: parsed.headings.h2,
      h3: parsed.headings.h3,
      h4: parsed.headings.h4,
      h5: parsed.headings.h5,
      h6: parsed.headings.h6,
      order: parsed.headings.order,
      counts: parsed.headings.counts,
    },
    content: {
      wordCount: parsed.wordCount,
      characterCount: parsed.bodyText.length,
      textHtmlRatio: parsed.textHtmlRatio,
      paragraphCount: parsed.paragraphs.length,
      averageParagraphWords,
      sentenceCount: sentences.length,
      averageSentenceWords,
      readability: {
        score: page.readability,
        label: readability.label,
        explanation: readability.explanation,
      },
      keywords: page.keywords,
      phrases,
      questions,
      firstParagraphExcerpt: parsed.paragraphs[0] ? truncateText(parsed.paragraphs[0], 240) : null,
    },
    images: {
      total: parsed.images.length,
      missingAlt: page.missingAlt,
      emptyAlt: page.emptyAlt,
      lazy: page.lazyImages,
      modernFormats: page.modernImages,
      withDimensions: parsed.images.filter((image) => Boolean(image.width && image.height)).length,
      byFormat: Object.entries(
        parsed.images.reduce<Record<string, number>>((accumulator, image) => {
          accumulator[image.format] = (accumulator[image.format] ?? 0) + 1;
          return accumulator;
        }, {})
      )
        .map(([format, count]) => ({ format, count }))
        .sort((a, b) => b.count - a.count),
      items: parsed.images.slice(0, 100).map((image) => ({
        src: image.src,
        alt: image.alt,
        format: image.format,
        lazy: image.lazy,
        width: image.width,
        height: image.height,
      })),
    },
    links: {
      totalInternal: page.internalLinks,
      totalExternal: page.externalLinks,
      uniqueInternal: page.internalLinks,
      uniqueExternal: page.externalLinks,
      nofollow: page.nofollowLinks,
      externalDomains: [...externalDomains.entries()]
        .map(([domain, count]) => ({ domain, count }))
        .sort((a, b) => b.count - a.count)
        .slice(0, 15),
      items: uniqueAnchors.slice(0, 250).map((anchor) => ({
        href: anchor.absoluteHref as string,
        anchorText: anchor.text,
        type: anchor.type === 'internal' ? 'internal' : 'external',
        nofollow: anchor.nofollow,
        rel: anchor.rel,
      })),
    },
    url: {
      length: page.finalUrl.length,
      hasQuery: queryParameters.length > 0,
      queryParameters,
      slug,
      isSeoFriendly,
      notes: urlNotes,
    },
    structuredData: {
      ...page.structuredData,
      jsonLd: parsed.structuredData.jsonLd,
    },
    security: page.security,
    serpPreview: {
      title: serpTitle,
      url: page.finalUrl,
      description: serpDescription,
    },
  };
}

export function summarizeOutcomeValue(value: string): string {
  return normalizeText(value).slice(0, 180);
}
