import {
  countWords,
  decodeHtmlEntities,
  normalizeText,
  stripHtml,
  tokenizeWords,
} from '@/lib/seogram/utils/text';

export interface ParsedMeta {
  name: string | null;
  property: string | null;
  httpEquiv: string | null;
  content: string;
  charset: string | null;
}

export interface ParsedLinkTag {
  rel: string;
  href: string;
  hreflang: string | null;
  media: string | null;
  title: string | null;
  sizes: string | null;
  absoluteHref: string | null;
}

export interface ParsedScript {
  src: string | null;
  type: string;
  async: boolean;
  defer: boolean;
  inHead: boolean;
  inlineLength: number;
}

export interface ParsedImage {
  src: string;
  absoluteSrc: string | null;
  alt: string | null;
  loading: string | null;
  width: string | null;
  height: string | null;
  srcset: string | null;
  format: string;
  lazy: boolean;
  missingAlt: boolean;
  emptyAlt: boolean;
}

export interface ParsedAnchor {
  href: string;
  absoluteHref: string | null;
  text: string;
  rel: string;
  target: string | null;
  nofollow: boolean;
  type: 'internal' | 'external' | 'other';
  inNav: boolean;
}

export interface ParsedIframe {
  src: string | null;
  title: string | null;
}

export interface ParsedFormField {
  type: string;
  name: string | null;
  id: string | null;
  hasAccessibleLabel: boolean;
}

export interface ParsedStructuredData {
  jsonLdBlocks: number;
  invalidBlocks: number;
  types: string[];
  microdataTypes: string[];
  rdfaTypes: string[];
  errors: string[];
  jsonLd: { type: string; valid: boolean; fields: string[] }[];
}

export interface ParsedPageData {
  url: string;
  baseUrl: string;
  doctype: string | null;
  htmlLang: string | null;
  title: string | null;
  titleTagCount: number;
  metas: ParsedMeta[];
  metaDescription: string | null;
  metaDescriptionCount: number;
  metaRobots: string | null;
  metaGooglebot: string | null;
  viewport: string | null;
  charset: string | null;
  refresh: string | null;
  canonicalUrls: string[];
  hreflang: { lang: string; href: string }[];
  favicon: string | null;
  amphtml: string | null;
  relNext: string | null;
  relPrev: string | null;
  stylesheets: ParsedLinkTag[];
  scripts: ParsedScript[];
  renderBlockingScripts: number;
  renderBlockingStyles: number;
  inlineScriptBytes: number;
  inlineStyleBytes: number;
  styleTagCount: number;
  headings: {
    h1: string[];
    h2: string[];
    h3: string[];
    h4: string[];
    h5: string[];
    h6: string[];
    order: { level: number; text: string }[];
    counts: Record<string, number>;
  };
  images: ParsedImage[];
  anchors: ParsedAnchor[];
  iframes: ParsedIframe[];
  formFields: ParsedFormField[];
  forms: { action: string | null; method: string; absoluteAction: string | null }[];
  paragraphs: string[];
  bodyText: string;
  wordCount: number;
  textHtmlRatio: number;
  structuredData: ParsedStructuredData;
  openGraph: Record<string, string>;
  twitter: Record<string, string>;
  hasMetaKeywords: boolean;
  internalDomain: string;
}

export function parseHtml(html: string, url: string): ParsedPageData {
  const pageUrl = new URL(url);
  const sanitized = html.replace(/<!--[\s\S]*?-->/g, ' ');
  const baseTag = sanitized.match(/<base\b[^>]*>/i);
  const baseHref = baseTag ? getAttribute(baseTag[0], 'href') : null;
  let baseUrl = pageUrl.toString();
  if (baseHref) {
    try {
      baseUrl = new URL(baseHref, pageUrl).toString();
    } catch {
      baseUrl = pageUrl.toString();
    }
  }

  const htmlTag = sanitized.match(/<html\b[^>]*>/i)?.[0] ?? '';
  const htmlLang = getAttribute(htmlTag, 'lang') ?? getAttribute(htmlTag, 'xml:lang');
  const doctype = sanitized.match(/<!doctype\s+[^>]+>/i)?.[0]?.trim() ?? null;

  const titleMatches = [...sanitized.matchAll(/<title\b[^>]*>([\s\S]*?)<\/title>/gi)];
  const title = titleMatches[0] ? normalizeText(decodeHtmlEntities(titleMatches[0][1])) : null;

  const metas: ParsedMeta[] = [];
  for (const match of sanitized.matchAll(/<meta\b[^>]*>/gi)) {
    const tag = match[0];
    const content = getAttribute(tag, 'content') ?? '';
    metas.push({
      name: getAttribute(tag, 'name')?.toLowerCase() ?? null,
      property: getAttribute(tag, 'property')?.toLowerCase() ?? null,
      httpEquiv: getAttribute(tag, 'http-equiv')?.toLowerCase() ?? null,
      content: decodeHtmlEntities(content),
      charset: getAttribute(tag, 'charset'),
    });
  }

  const descriptionMetas = metas.filter((meta) => meta.name === 'description');
  const metaDescription = descriptionMetas[0]?.content?.trim() || null;
  const robotsMetas = metas.filter((meta) => meta.name === 'robots');
  const googlebotMetas = metas.filter((meta) => meta.name === 'googlebot');
  const metaRobots = robotsMetas.map((meta) => meta.content).join(', ') || null;
  const metaGooglebot = googlebotMetas.map((meta) => meta.content).join(', ') || null;
  const viewport = metas.find((meta) => meta.name === 'viewport')?.content ?? null;
  const charset =
    metas.find((meta) => meta.charset)?.charset ??
    metas.find((meta) => meta.httpEquiv === 'content-type')?.content?.match(/charset=([^\s;]+)/i)?.[1] ??
    null;
  const refresh = metas.find((meta) => meta.httpEquiv === 'refresh')?.content ?? null;

  const openGraph: Record<string, string> = {};
  const twitter: Record<string, string> = {};
  for (const meta of metas) {
    if (meta.property?.startsWith('og:')) openGraph[meta.property] = meta.content;
    if (meta.name?.startsWith('twitter:')) twitter[meta.name] = meta.content;
  }

  const links: ParsedLinkTag[] = [];
  for (const match of sanitized.matchAll(/<link\b[^>]*>/gi)) {
    const tag = match[0];
    const href = getAttribute(tag, 'href') ?? '';
    const rel = (getAttribute(tag, 'rel') ?? '').toLowerCase();
    const absoluteHref = href ? resolveHttpUrl(href, baseUrl) : null;
    links.push({
      rel,
      href,
      hreflang: getAttribute(tag, 'hreflang'),
      media: getAttribute(tag, 'media'),
      title: getAttribute(tag, 'title'),
      sizes: getAttribute(tag, 'sizes'),
      absoluteHref,
    });
  }

  const canonicalUrls = links
    .filter((link) => hasRel(link.rel, 'canonical') && link.absoluteHref)
    .map((link) => link.absoluteHref as string);
  const hreflang = links
    .filter((link) => link.hreflang && link.absoluteHref)
    .map((link) => ({ lang: (link.hreflang as string).trim(), href: link.absoluteHref as string }));
  const faviconLink = links.find(
    (link) =>
      link.absoluteHref &&
      (hasRel(link.rel, 'icon') || hasRel(link.rel, 'shortcut') || link.rel.includes('apple-touch-icon'))
  );
  const ampLink = links.find((link) => link.rel === 'amphtml' && link.absoluteHref);
  const nextLink = links.find((link) => hasRel(link.rel, 'next') && link.absoluteHref);
  const prevLink = links.find((link) => hasRel(link.rel, 'prev') && link.absoluteHref);
  const stylesheets = links.filter((link) => hasRel(link.rel, 'stylesheet'));

  const headEnd = sanitized.search(/<\/head>/i);
  const headHtml = headEnd >= 0 ? sanitized.slice(0, headEnd) : sanitized;
  const scripts: ParsedScript[] = [];
  let inlineScriptBytes = 0;
  let renderBlockingScripts = 0;
  for (const match of headHtml.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)) {
    const attrs = match[1] ?? '';
    const content = match[2] ?? '';
    const src = getAttribute(`<script ${attrs}>`, 'src');
    const type = (getAttribute(`<script ${attrs}>`, 'type') ?? '').toLowerCase();
    const async = hasBooleanAttribute(`<script ${attrs}>`, 'async');
    const defer = hasBooleanAttribute(`<script ${attrs}>`, 'defer');
    inlineScriptBytes += Buffer.byteLength(content, 'utf8');
    const isLdJson = type.includes('ld+json');
    const isBlocking = !src ? !isLdJson : !async && !defer && !type.includes('module');
    if (isBlocking) renderBlockingScripts += 1;
    scripts.push({
      src: src ? resolveHttpUrl(src, baseUrl) : null,
      type,
      async,
      defer,
      inHead: true,
      inlineLength: Buffer.byteLength(content, 'utf8'),
    });
  }
  for (const match of sanitized.matchAll(/<script\b[^>]*>/gi)) {
    if (headHtml.includes(match[0])) continue;
    scripts.push({
      src: getAttribute(match[0], 'src'),
      type: (getAttribute(match[0], 'type') ?? '').toLowerCase(),
      async: hasBooleanAttribute(match[0], 'async'),
      defer: hasBooleanAttribute(match[0], 'defer'),
      inHead: false,
      inlineLength: 0,
    });
  }
  const renderBlockingStyles = stylesheets.filter(
    (link) => !link.media || (!link.media.includes('print') && !link.media.includes('prefers-color-scheme'))
  ).length;

  let inlineStyleBytes = 0;
  let styleTagCount = 0;
  for (const match of sanitized.matchAll(/<style\b[^>]*>([\s\S]*?)<\/style>/gi)) {
    styleTagCount += 1;
    inlineStyleBytes += Buffer.byteLength(match[1] ?? '', 'utf8');
  }

  const headings = {
    h1: [] as string[],
    h2: [] as string[],
    h3: [] as string[],
    h4: [] as string[],
    h5: [] as string[],
    h6: [] as string[],
    order: [] as { level: number; text: string }[],
    counts: {} as Record<string, number>,
  };

  for (let level = 1; level <= 6; level += 1) {
    const regex = new RegExp(`<h${level}\\b[^>]*>([\\s\\S]*?)<\\/h${level}>`, 'gi');
    for (const match of sanitized.matchAll(regex)) {
      const text = normalizeText(stripHtml(match[1] ?? ''));
      if (!text) continue;
      const key = `h${level}`;
      (headings as unknown as Record<string, string[]>)[key].push(text.slice(0, 300));
      headings.order.push({ level, text: text.slice(0, 300) });
    }
    headings.counts[`h${level}`] = (headings as unknown as Record<string, string[]>)[`h${level}`].length;
  }

  const images: ParsedImage[] = [];
  for (const match of sanitized.matchAll(/<img\b[^>]*>/gi)) {
    if (images.length >= 500) break;
    const tag = match[0];
    const src = getAttribute(tag, 'src') ?? getAttribute(tag, 'data-src') ?? '';
    const srcset = getAttribute(tag, 'srcset') ?? getAttribute(tag, 'data-srcset');
    const absoluteSrc = src ? resolveHttpUrl(src, baseUrl) : null;
    const alt = getAttribute(tag, 'alt');
    const loading = getAttribute(tag, 'loading');
    const lazy = loading?.toLowerCase() === 'lazy' || (!src && Boolean(getAttribute(tag, 'data-src')));
    const format = detectImageFormat(src || srcset || '');
    images.push({
      src: absoluteSrc ?? src,
      absoluteSrc,
      alt: alt !== null ? decodeHtmlEntities(alt) : null,
      loading,
      width: getAttribute(tag, 'width'),
      height: getAttribute(tag, 'height'),
      srcset,
      format,
      lazy,
      missingAlt: alt === null,
      emptyAlt: alt !== null && alt.trim() === '',
    });
  }

  const labelForIds = new Set<string>();
  for (const match of sanitized.matchAll(/<label\b[^>]*>/gi)) {
    const id = getAttribute(match[0], 'for');
    if (id) labelForIds.add(id);
  }
  const formFields: ParsedFormField[] = [];
  for (const match of sanitized.matchAll(/<(input|select|textarea)\b[^>]*>/gi)) {
    const tag = match[0];
    const type = (getAttribute(tag, 'type') ?? (match[1].toLowerCase() === 'input' ? 'text' : match[1].toLowerCase())).toLowerCase();
    if (['hidden', 'submit', 'button', 'reset', 'image'].includes(type)) continue;
    const id = getAttribute(tag, 'id');
    const hasAccessibleLabel = Boolean(
      getAttribute(tag, 'aria-label') ||
        getAttribute(tag, 'aria-labelledby') ||
        getAttribute(tag, 'title') ||
        (id && labelForIds.has(id))
    );
    formFields.push({
      type,
      name: getAttribute(tag, 'name'),
      id,
      hasAccessibleLabel,
    });
  }

  const anchors: ParsedAnchor[] = [];
  for (const match of sanitized.matchAll(/<a\b([^>]*)>([\s\S]*?)<\/a>/gi)) {
    if (anchors.length >= 3000) break;
    const attrs = match[1] ?? '';
    const tag = `<a ${attrs}>`;
    const href = getAttribute(tag, 'href') ?? '';
    if (!href) continue;
    const absoluteHref = resolveHttpUrl(href, baseUrl);
    const rel = (getAttribute(tag, 'rel') ?? '').toLowerCase();
    let type: ParsedAnchor['type'] = 'other';
    if (absoluteHref) {
      try {
        type = new URL(absoluteHref).origin === pageUrl.origin ? 'internal' : 'external';
      } catch {
        type = 'other';
      }
    }
    const inner = match[2] ?? '';
    let anchorText = normalizeText(stripHtml(inner));
    if (!anchorText) {
      const aria = getAttribute(tag, 'aria-label') ?? getAttribute(tag, 'title');
      if (aria) anchorText = normalizeText(aria);
    }
    if (!anchorText) {
      const imageAlt = [...inner.matchAll(/<img\b[^>]*>/gi)]
        .map((image) => getAttribute(image[0], 'alt'))
        .filter((value): value is string => Boolean(value && value.trim()))
        .join(' ');
      if (imageAlt) anchorText = normalizeText(imageAlt);
    }
    anchors.push({
      href,
      absoluteHref,
      text: anchorText.slice(0, 200),
      rel,
      target: getAttribute(tag, 'target'),
      nofollow: rel.split(/\s+/).includes('nofollow') || rel.includes('ugc') || rel.includes('sponsored'),
      type,
      inNav: false,
    });
  }

  const iframes: ParsedIframe[] = [];
  for (const match of sanitized.matchAll(/<iframe\b[^>]*>/gi)) {
    iframes.push({
      src: getAttribute(match[0], 'src'),
      title: getAttribute(match[0], 'title'),
    });
    if (iframes.length >= 50) break;
  }

  const forms: ParsedPageData['forms'] = [];
  for (const match of sanitized.matchAll(/<form\b([^>]*)>/gi)) {
    const tag = `<form ${match[1] ?? ''}>`;
    const action = getAttribute(tag, 'action');
    forms.push({
      action,
      method: (getAttribute(tag, 'method') ?? 'get').toLowerCase(),
      absoluteAction: action ? resolveHttpUrl(action, baseUrl) : null,
    });
  }

  const paragraphs: string[] = [];
  for (const match of sanitized.matchAll(/<p\b[^>]*>([\s\S]*?)<\/p>/gi)) {
    const text = normalizeText(stripHtml(match[1] ?? ''));
    if (countWords(text) >= 2) paragraphs.push(text);
    if (paragraphs.length >= 300) break;
  }

  const bodyMatch = sanitized.match(/<body\b[^>]*>([\s\S]*?)<\/body>/i);
  const bodyHtml = bodyMatch ? bodyMatch[1] : sanitized;
  const bodyText = normalizeText(
    decodeHtmlEntities(
      bodyHtml
        .replace(/<script\b[\s\S]*?<\/script>/gi, ' ')
        .replace(/<style\b[\s\S]*?<\/style>/gi, ' ')
        .replace(/<noscript\b[\s\S]*?<\/noscript>/gi, ' ')
        .replace(/<svg\b[\s\S]*?<\/svg>/gi, ' ')
        .replace(/<template\b[\s\S]*?<\/template>/gi, ' ')
        .replace(/<(br|\/p|\/div|\/li|\/h[1-6]|\/section|\/article|\/tr|\/td|\/th)\b[^>]*>/gi, ' ')
        .replace(/<[^>]+>/g, ' ')
    )
  );
  const wordCount = countWords(bodyText);
  const textHtmlRatio = html.length > 0 ? Math.round((bodyText.length / html.length) * 1000) / 10 : 0;
  const internalDomain = pageUrl.hostname.replace(/^www\./, '');

  return {
    url: pageUrl.toString(),
    baseUrl,
    doctype,
    htmlLang,
    title,
    titleTagCount: titleMatches.length,
    metas,
    metaDescription,
    metaDescriptionCount: descriptionMetas.length,
    metaRobots,
    metaGooglebot,
    viewport,
    charset,
    refresh,
    canonicalUrls,
    hreflang,
    favicon: faviconLink?.absoluteHref ?? null,
    amphtml: ampLink?.absoluteHref ?? null,
    relNext: nextLink?.absoluteHref ?? null,
    relPrev: prevLink?.absoluteHref ?? null,
    stylesheets,
    scripts,
    renderBlockingScripts,
    renderBlockingStyles,
    inlineScriptBytes,
    inlineStyleBytes,
    styleTagCount,
    headings,
    images,
    anchors,
    iframes,
    formFields,
    forms,
    paragraphs,
    bodyText,
    wordCount,
    textHtmlRatio,
    structuredData: parseStructuredData(sanitized),
    openGraph,
    twitter,
    hasMetaKeywords: metas.some((meta) => meta.name === 'keywords' && meta.content.trim().length > 0),
    internalDomain,
  };
}

export function parseStructuredData(html: string): ParsedStructuredData {
  const jsonLd: ParsedStructuredData['jsonLd'] = [];
  const types = new Set<string>();
  const errors: string[] = [];
  let blocks = 0;
  let invalid = 0;

  for (const match of html.matchAll(/<script\b[^>]*type\s*=\s*["']application\/ld\+json[^"']*["'][^>]*>([\s\S]*?)<\/script>/gi)) {
    blocks += 1;
    const content = match[1]?.trim() ?? '';
    if (!content) {
      invalid += 1;
      errors.push(`JSON-LD block ${blocks} is empty.`);
      continue;
    }
    try {
      const parsed: unknown = JSON.parse(content);
      const blockTypes = collectSchemaTypes(parsed);
      blockTypes.forEach((type) => types.add(type));
      const fields = collectTopLevelFields(parsed);
      jsonLd.push({
        type: blockTypes[0] ?? 'Unknown',
        valid: true,
        fields,
      });
      if (!content.includes('@context')) {
        errors.push(`JSON-LD block ${blocks} has no @context property.`);
      }
    } catch (error) {
      invalid += 1;
      errors.push(
        `JSON-LD block ${blocks} is not valid JSON: ${
          error instanceof Error ? error.message.slice(0, 120) : 'parse error'
        }.`
      );
    }
  }

  const microdataTypes = new Set<string>();
  for (const match of html.matchAll(/itemtype\s*=\s*["']([^"']+)["']/gi)) {
    const value = (match[1] ?? '').split('/').pop();
    if (value) microdataTypes.add(value);
  }

  const rdfaTypes = new Set<string>();
  for (const match of html.matchAll(/typeof\s*=\s*["']([^"']+)["']/gi)) {
    for (const value of (match[1] ?? '').split(/\s+/)) {
      const cleaned = value.split(':').pop();
      if (cleaned) rdfaTypes.add(cleaned);
    }
  }

  return {
    jsonLdBlocks: blocks,
    invalidBlocks: invalid,
    types: [...new Set([...types, ...microdataTypes, ...rdfaTypes])],
    microdataTypes: [...microdataTypes],
    rdfaTypes: [...rdfaTypes],
    errors,
    jsonLd,
  };
}

function collectSchemaTypes(value: unknown, output: Set<string> = new Set()): string[] {
  if (Array.isArray(value)) {
    for (const item of value) collectSchemaTypes(item, output);
    return [...output];
  }
  if (!value || typeof value !== 'object') return [...output];
  const record = value as Record<string, unknown>;
  const type = record['@type'];
  if (typeof type === 'string') output.add(type);
  if (Array.isArray(type)) {
    for (const item of type) if (typeof item === 'string') output.add(item);
  }
  for (const nested of Object.values(record)) {
    if (Array.isArray(nested) || (nested && typeof nested === 'object')) {
      collectSchemaTypes(nested, output);
    }
  }
  return [...output];
}

function collectTopLevelFields(value: unknown): string[] {
  if (Array.isArray(value)) {
    return value.flatMap((item) => collectTopLevelFields(item));
  }
  if (!value || typeof value !== 'object') return [];
  return Object.keys(value as Record<string, unknown>).slice(0, 20);
}

export function getAttribute(tag: string, name: string): string | null {
  const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const regex = new RegExp(`(?:^|\\s)${escaped}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s"'=<>` + '`' + `]+))`, 'i');
  const match = tag.match(regex);
  if (!match) return null;
  return decodeHtmlEntities(match[1] ?? match[2] ?? match[3] ?? '');
}

export function hasBooleanAttribute(tag: string, name: string): boolean {
  const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(`(?:^|\\s)${escaped}(?:\\s|=|>|$)`, 'i').test(tag);
}

export function hasRel(rel: string, value: string): boolean {
  return rel.split(/\s+/).includes(value.toLowerCase());
}

export function resolveHttpUrl(href: string, base: string): string | null {
  if (!href) return null;
  const trimmed = href.trim();
  if (!trimmed || trimmed.startsWith('#') || /^(javascript|mailto|tel|sms|data|blob):/i.test(trimmed)) {
    return null;
  }
  try {
    const url = new URL(trimmed, base);
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return null;
    url.hash = '';
    return url.toString();
  } catch {
    return null;
  }
}

export function detectImageFormat(value: string): string {
  const match = value.toLowerCase().match(/\.(jpe?g|png|gif|webp|avif|svg|ico|bmp|tiff?)(?:\?|#|\s|$)/);
  if (match) return match[1] === 'jpeg' ? 'jpg' : match[1];
  if (value.startsWith('data:image/')) {
    const dataMatch = value.match(/^data:image\/([a-z0-9+.-]+)/i);
    return dataMatch?.[1]?.toLowerCase() ?? 'data';
  }
  return 'unknown';
}

export function getMetaRobotsTokens(parsed: ParsedPageData): string[] {
  const content = [parsed.metaRobots, parsed.metaGooglebot, parsed.metas.find((meta) => meta.name === 'bingbot')?.content]
    .filter(Boolean)
    .join(', ')
    .toLowerCase();
  return content
    .split(/[\s,;]+/)
    .map((token) => token.trim())
    .filter(Boolean);
}

export function containsNoindex(parsed: ParsedPageData, xRobotsTag: string | null): boolean {
  const tokens = getMetaRobotsTokens(parsed);
  if (xRobotsTag) {
    tokens.push(...xRobotsTag.toLowerCase().split(/[\s,;]+/).filter(Boolean));
  }
  return tokens.includes('noindex') || tokens.includes('none');
}

export function getTopKeywordsFromPage(parsed: ParsedPageData, limit = 12) {
  const words = tokenizeWords(parsed.bodyText);
  const counts = new Map<string, number>();
  for (const word of words) {
    if (word.length < 3) continue;
    counts.set(word, (counts.get(word) ?? 0) + 1);
  }
  return [...counts.entries()]
    .map(([keyword, count]) => ({
      keyword,
      count,
      density: words.length ? Math.round((count / words.length) * 10000) / 100 : 0,
    }))
    .sort((a, b) => b.count - a.count)
    .slice(0, limit);
}
