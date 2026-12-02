import { decodeHtmlEntities } from '@/lib/seogram/utils/text';

export interface SitemapUrlEntry {
  loc: string;
  lastmod: string | null;
  changefreq: string | null;
  priority: string | null;
}

export interface ParsedSitemap {
  type: 'urlset' | 'sitemapindex' | null;
  urls: SitemapUrlEntry[];
  sitemaps: string[];
  errors: string[];
  warnings: string[];
  duplicateUrls: string[];
  invalidUrls: string[];
}

export function parseSitemapXml(xml: string): ParsedSitemap {
  const errors: string[] = [];
  const warnings: string[] = [];
  const invalidUrls: string[] = [];
  const duplicateUrls: string[] = [];
  const urls: SitemapUrlEntry[] = [];
  const sitemaps: string[] = [];
  const seen = new Set<string>();

  const trimmed = xml.replace(/^\uFEFF/, '').trim();
  if (!trimmed) {
    return {
      type: null,
      urls,
      sitemaps,
      errors: ['The sitemap is empty.'],
      warnings,
      duplicateUrls,
      invalidUrls,
    };
  }

  const hasUrlset = /<(?:[\w-]+:)?urlset\b/i.test(trimmed);
  const hasIndex = /<(?:[\w-]+:)?sitemapindex\b/i.test(trimmed);
  const type = hasIndex ? 'sitemapindex' : hasUrlset ? 'urlset' : null;

  if (!type) {
    errors.push('The document is not a valid <urlset> or <sitemapindex>.');
    return { type, urls, sitemaps, errors, warnings, duplicateUrls, invalidUrls };
  }

  if (hasIndex) {
    for (const match of trimmed.matchAll(/<(?:[\w-]+:)?sitemap\b[^>]*>([\s\S]*?)<\/(?:[\w-]+:)?sitemap>/gi)) {
      const block = match[1] ?? '';
      const locMatch = block.match(/<(?:[\w-]+:)?loc\b[^>]*>([\s\S]*?)<\/(?:[\w-]+:)?loc>/i);
      const value = cleanLoc(locMatch?.[1]);
      if (!value) continue;
      if (!isHttpUrl(value)) {
        invalidUrls.push(value);
        continue;
      }
      if (seen.has(value)) {
        duplicateUrls.push(value);
        continue;
      }
      seen.add(value);
      sitemaps.push(value);
    }
    if (sitemaps.length === 0) errors.push('The sitemap index contains no <sitemap><loc> entries.');
    if (sitemaps.length > 50_000) errors.push('The sitemap index exceeds the 50,000 sitemap limit.');
  } else {
    for (const match of trimmed.matchAll(/<(?:[\w-]+:)?url\b[^>]*>([\s\S]*?)<\/(?:[\w-]+:)?url>/gi)) {
      const block = match[1] ?? '';
      const locMatch = block.match(/<(?:[\w-]+:)?loc\b[^>]*>([\s\S]*?)<\/(?:[\w-]+:)?loc>/i);
      const loc = cleanLoc(locMatch?.[1]);
      if (!loc) {
        warnings.push('A <url> entry has no <loc> value.');
        continue;
      }
      if (!isHttpUrl(loc)) {
        invalidUrls.push(loc);
        continue;
      }
      if (seen.has(loc)) {
        duplicateUrls.push(loc);
        continue;
      }
      seen.add(loc);
      const lastmod = cleanTag(block, 'lastmod');
      const changefreq = cleanTag(block, 'changefreq');
      const priority = cleanTag(block, 'priority');
      if (lastmod && Number.isNaN(Date.parse(lastmod))) {
        warnings.push(`Invalid <lastmod> date for ${loc}.`);
      }
      if (changefreq && !['always', 'hourly', 'daily', 'weekly', 'monthly', 'yearly', 'never'].includes(changefreq.toLowerCase())) {
        warnings.push(`Invalid <changefreq> value “${changefreq}” for ${loc}.`);
      }
      if (priority) {
        const value = Number(priority);
        if (!Number.isFinite(value) || value < 0 || value > 1) {
          warnings.push(`Invalid <priority> value “${priority}” for ${loc}.`);
        }
      }
      urls.push({
        loc,
        lastmod,
        changefreq,
        priority,
      });
    }
    if (urls.length === 0 && invalidUrls.length === 0) {
      errors.push('The sitemap contains no <url> entries.');
    }
    if (urls.length > 50_000) errors.push('The sitemap exceeds the 50,000 URL protocol limit.');
  }

  return { type, urls, sitemaps, errors, warnings, duplicateUrls, invalidUrls };
}

function cleanTag(block: string, tag: string): string | null {
  const match = block.match(new RegExp(`<(?:[\\w-]+:)?${tag}\\b[^>]*>([\\s\\S]*?)<\\/(?:[\\w-]+:)?${tag}>`, 'i'));
  if (!match?.[1]) return null;
  const value = decodeHtmlEntities(stripCdata(match[1])).trim();
  return value || null;
}

function cleanLoc(value: string | undefined): string | null {
  if (!value) return null;
  const cleaned = decodeHtmlEntities(stripCdata(value)).trim();
  return cleaned || null;
}

function stripCdata(value: string): string {
  return value.replace(/^\s*<!\[CDATA\[/, '').replace(/\]\]>\s*$/, '');
}

function isHttpUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return url.protocol === 'http:' || url.protocol === 'https:';
  } catch {
    return false;
  }
}
