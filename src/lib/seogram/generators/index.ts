import { escapeHtmlAttribute, escapeXml, slugify } from '@/lib/seogram/utils/text';

export interface SitemapEntryInput {
  url: string;
  lastmod?: string;
  changefreq?: string;
  priority?: string;
}

export interface GeneratorOutput {
  output: string;
  filename: string;
  mimeType: string;
  warnings: string[];
  stats: { label: string; value: string }[];
}

const CHANGEFREQ = ['always', 'hourly', 'daily', 'weekly', 'monthly', 'yearly', 'never'];

export function generateSitemap(entries: SitemapEntryInput[]): GeneratorOutput {
  const warnings: string[] = [];
  const seen = new Set<string>();
  const valid: SitemapEntryInput[] = [];
  for (const entry of entries) {
    const value = entry.url.trim();
    if (!value) continue;
    try {
      const url = new URL(value);
      if (url.protocol !== 'http:' && url.protocol !== 'https:') {
        warnings.push(`Skipped non-HTTP URL: ${value}`);
        continue;
      }
      url.hash = '';
      const normalized = url.toString();
      if (seen.has(normalized)) {
        warnings.push(`Removed duplicate URL: ${normalized}`);
        continue;
      }
      seen.add(normalized);
      if (entry.lastmod && Number.isNaN(Date.parse(entry.lastmod))) {
        warnings.push(`Ignored invalid lastmod for ${normalized}. Use ISO 8601 such as 2026-05-01.`);
      }
      if (entry.changefreq && !CHANGEFREQ.includes(entry.changefreq.toLowerCase())) {
        warnings.push(`Ignored invalid changefreq for ${normalized}.`);
      }
      if (entry.priority && (Number.isNaN(Number(entry.priority)) || Number(entry.priority) < 0 || Number(entry.priority) > 1)) {
        warnings.push(`Ignored invalid priority for ${normalized}. Use a number from 0.0 to 1.0.`);
      }
      valid.push({ ...entry, url: normalized });
    } catch {
      warnings.push(`Skipped invalid URL: ${value}`);
    }
  }
  if (valid.length > 50_000) {
    warnings.push('The sitemap protocol allows a maximum of 50,000 URLs per file. Split this list into multiple sitemaps and use a sitemap index.');
  }
  const trimmed = valid.slice(0, 50_000);
  const lines = ['<?xml version="1.0" encoding="UTF-8"?>', '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'];
  for (const entry of trimmed) {
    lines.push('  <url>');
    lines.push(`    <loc>${escapeXml(entry.url)}</loc>`);
    if (entry.lastmod && !Number.isNaN(Date.parse(entry.lastmod))) {
      const date = entry.lastmod.includes('T') ? new Date(entry.lastmod).toISOString() : entry.lastmod;
      lines.push(`    <lastmod>${escapeXml(date)}</lastmod>`);
    }
    if (entry.changefreq && CHANGEFREQ.includes(entry.changefreq.toLowerCase())) {
      lines.push(`    <changefreq>${entry.changefreq.toLowerCase()}</changefreq>`);
    }
    if (entry.priority && !Number.isNaN(Number(entry.priority)) && Number(entry.priority) >= 0 && Number(entry.priority) <= 1) {
      lines.push(`    <priority>${Number(entry.priority).toFixed(1)}</priority>`);
    }
    lines.push('  </url>');
  }
  lines.push('</urlset>', '');
  return {
    output: lines.join('\n'),
    filename: 'sitemap.xml',
    mimeType: 'application/xml',
    warnings,
    stats: [
      { label: 'URLs included', value: String(trimmed.length) },
      { label: 'Invalid or duplicate entries skipped', value: String(entries.length - trimmed.length) },
    ],
  };
}

export interface RobotsInput {
  userAgents: string[];
  allow: string[];
  disallow: string[];
  sitemaps: string[];
  crawlDelay?: string;
  host?: string;
}

export function generateRobots(input: RobotsInput): GeneratorOutput {
  const warnings: string[] = [];
  const agents = input.userAgents.map((agent) => agent.trim()).filter(Boolean);
  if (agents.length === 0) {
    agents.push('*');
    warnings.push('No user agent was provided. The wildcard group (*) was used.');
  }
  const lines: string[] = ['# robots.txt generated with SEOGram'];
  lines.push('# Crawling rules only. This file does not remove pages from search results.');
  lines.push('');
  for (const agent of agents) {
    lines.push(`User-agent: ${agent}`);
    const allow = input.allow.map((path) => path.trim()).filter(Boolean);
    const disallow = input.disallow.map((path) => path.trim()).filter(Boolean);
    if (allow.length === 0 && disallow.length === 0) {
      lines.push('Allow: /');
    }
    for (const path of allow) {
      if (!path.startsWith('/') && path !== '*') warnings.push(`Allow path should start with “/”: ${path}`);
      lines.push(`Allow: ${path}`);
    }
    for (const path of disallow) {
      if (!path.startsWith('/') && path !== '*') warnings.push(`Disallow path should start with “/”: ${path}`);
      if (path === '/') warnings.push('Disallow: / blocks the entire site for this user agent.');
      lines.push(`Disallow: ${path}`);
    }
    if (input.crawlDelay?.trim()) {
      const value = Number(input.crawlDelay);
      if (!Number.isFinite(value) || value < 0) warnings.push('Crawl-delay must be a non-negative number.');
      else lines.push(`Crawl-delay: ${value}`);
    }
    lines.push('');
  }
  const sitemaps = input.sitemaps.map((value) => value.trim()).filter(Boolean);
  for (const sitemap of sitemaps) {
    if (!/^https?:\/\//i.test(sitemap)) warnings.push(`Sitemap must be an absolute URL: ${sitemap}`);
    else lines.push(`Sitemap: ${sitemap}`);
  }
  if (sitemaps.length === 0) warnings.push('No sitemap was declared. Adding one helps crawlers discover your XML sitemap.');
  if (input.host?.trim()) {
    warnings.push('The Host directive is not a standard robots.txt directive and is ignored by Google and Bing.');
    lines.push(`Host: ${input.host.trim()}`);
  }
  return {
    output: `${lines.join('\n').trim()}\n`,
    filename: 'robots.txt',
    mimeType: 'text/plain',
    warnings: [...new Set(warnings)],
    stats: [
      { label: 'User-agent groups', value: String(agents.length) },
      { label: 'Allow rules', value: String(input.allow.filter((path) => path.trim()).length) },
      { label: 'Disallow rules', value: String(input.disallow.filter((path) => path.trim()).length) },
      { label: 'Sitemaps', value: String(sitemaps.length) },
    ],
  };
}

export interface LlmsTxtInput {
  siteName: string;
  summary: string;
  details?: string;
  sections: { title: string; links: { title: string; url: string; description?: string }[] }[];
  contact?: string;
}

export function generateLlmsTxt(input: LlmsTxtInput): GeneratorOutput {
  const warnings: string[] = [];
  if (!input.siteName.trim()) warnings.push('A site name is required.');
  if (!input.summary.trim()) warnings.push('A short summary is required.');
  const lines: string[] = [];
  lines.push(`# ${input.siteName.trim() || 'Site name'}`);
  lines.push('');
  if (input.summary.trim()) {
    lines.push(`> ${input.summary.trim()}`);
    lines.push('');
  }
  if (input.details?.trim()) {
    lines.push(input.details.trim());
    lines.push('');
  }
  for (const section of input.sections) {
    const links = section.links.filter((link) => {
      try {
        const url = new URL(link.url);
        return (url.protocol === 'http:' || url.protocol === 'https:') && link.title.trim();
      } catch {
        warnings.push(`Skipped invalid link in “${section.title}”: ${link.url}`);
        return false;
      }
    });
    if (!links.length) continue;
    lines.push(`## ${section.title.trim() || 'Resources'}`);
    for (const link of links) {
      lines.push(`- [${link.title.trim()}](${link.url.trim()})${link.description?.trim() ? `: ${link.description.trim()}` : ''}`);
    }
    lines.push('');
  }
  if (input.contact?.trim()) {
    lines.push(`Contact: ${input.contact.trim()}`);
    lines.push('');
  }
  if (warnings.length === 0) {
    warnings.push('llms.txt is a community convention, not an official search engine standard. Include only factual, public information.');
  }
  return {
    output: `${lines.join('\n').trim()}\n`,
    filename: 'llms.txt',
    mimeType: 'text/plain',
    warnings,
    stats: [
      { label: 'Sections', value: String(input.sections.filter((section) => section.links.some((link) => link.url.trim())).length) },
      { label: 'Links', value: String(input.sections.reduce((total, section) => total + section.links.filter((link) => link.url.trim()).length, 0)) },
    ],
  };
}

export interface MetaTagsInput {
  title: string;
  description: string;
  canonical?: string;
  image?: string;
  type?: string;
  siteName?: string;
  twitterHandle?: string;
  robots?: string;
  locale?: string;
}

export function generateMetaTags(input: MetaTagsInput): GeneratorOutput {
  const warnings: string[] = [];
  const title = input.title.trim();
  const description = input.description.trim();
  if (!title) warnings.push('A title is required for a useful snippet.');
  if (!description) warnings.push('A meta description is recommended.');
  if (title.length > 60) warnings.push(`The title is ${title.length} characters and may be truncated in search results.`);
  if (title.length > 0 && title.length < 30) warnings.push('The title is short. Add more descriptive detail.');
  if (description.length > 160) warnings.push(`The description is ${description.length} characters and may be truncated.`);
  if (description.length > 0 && description.length < 70) warnings.push('The description is short. Explain the page benefit.');
  if (!input.canonical) warnings.push('A canonical URL is recommended to avoid duplicate-URL ambiguity.');
  if (!input.image) warnings.push('An Open Graph image improves social previews.');
  if (input.canonical && !/^https?:\/\//i.test(input.canonical)) {
    warnings.push('The canonical URL should be absolute.');
  }
  const lines: string[] = [`<!-- Primary meta tags -->`];
  if (title) lines.push(`<title>${escapeHtmlAttribute(title)}</title>`);
  lines.push(`<meta name="title" content="${escapeHtmlAttribute(title)}" />`);
  if (description) lines.push(`<meta name="description" content="${escapeHtmlAttribute(description)}" />`);
  if (input.robots?.trim()) lines.push(`<meta name="robots" content="${escapeHtmlAttribute(input.robots.trim())}" />`);
  if (input.canonical?.trim()) lines.push(`<link rel="canonical" href="${escapeHtmlAttribute(input.canonical.trim())}" />`);
  lines.push('', '<!-- Open Graph / social -->');
  lines.push(`<meta property="og:type" content="${escapeHtmlAttribute(input.type?.trim() || 'website')}" />`);
  lines.push(`<meta property="og:title" content="${escapeHtmlAttribute(title)}" />`);
  if (description) lines.push(`<meta property="og:description" content="${escapeHtmlAttribute(description)}" />`);
  if (input.canonical?.trim()) lines.push(`<meta property="og:url" content="${escapeHtmlAttribute(input.canonical.trim())}" />`);
  if (input.image?.trim()) lines.push(`<meta property="og:image" content="${escapeHtmlAttribute(input.image.trim())}" />`);
  if (input.siteName?.trim()) lines.push(`<meta property="og:site_name" content="${escapeHtmlAttribute(input.siteName.trim())}" />`);
  if (input.locale?.trim()) lines.push(`<meta property="og:locale" content="${escapeHtmlAttribute(input.locale.trim())}" />`);
  lines.push('', '<!-- Twitter / X -->');
  lines.push(`<meta name="twitter:card" content="${input.image ? 'summary_large_image' : 'summary'}" />`);
  lines.push(`<meta name="twitter:title" content="${escapeHtmlAttribute(title)}" />`);
  if (description) lines.push(`<meta name="twitter:description" content="${escapeHtmlAttribute(description)}" />`);
  if (input.image?.trim()) lines.push(`<meta name="twitter:image" content="${escapeHtmlAttribute(input.image.trim())}" />`);
  if (input.twitterHandle?.trim()) {
    const handle = input.twitterHandle.trim().replace(/^@?/, '@');
    lines.push(`<meta name="twitter:site" content="${escapeHtmlAttribute(handle)}" />`);
  }
  return {
    output: `${lines.join('\n')}\n`,
    filename: 'meta-tags.html',
    mimeType: 'text/html',
    warnings,
    stats: [
      { label: 'Title length', value: `${title.length} characters` },
      { label: 'Description length', value: `${description.length} characters` },
    ],
  };
}

export type SchemaGeneratorType =
  | 'Article'
  | 'Organization'
  | 'LocalBusiness'
  | 'Product'
  | 'FAQPage'
  | 'BreadcrumbList';

export interface SchemaInput {
  type: SchemaGeneratorType;
  fields: Record<string, string>;
}

export function generateSchema(input: SchemaInput): GeneratorOutput {
  const warnings: string[] = [];
  const fields = input.fields;
  const required: Record<SchemaGeneratorType, string[]> = {
    Article: ['headline', 'authorName', 'datePublished', 'publisherName'],
    Organization: ['name', 'url', 'logo'],
    LocalBusiness: ['name', 'telephone', 'streetAddress', 'city', 'country'],
    Product: ['name', 'description', 'image', 'brand'],
    FAQPage: ['question1', 'answer1', 'question2', 'answer2'],
    BreadcrumbList: ['name1', 'url1', 'name2', 'url2'],
  };
  for (const key of required[input.type]) {
    if (!fields[key]?.trim()) warnings.push(`Field “${key}” is required for a useful ${input.type} entity.`);
  }

  let payload: Record<string, unknown>;
  if (input.type === 'Article') {
    payload = {
      '@context': 'https://schema.org',
      '@type': 'Article',
      headline: fields.headline ?? '',
      description: fields.description ?? undefined,
      image: absoluteOrUndefined(fields.image),
      datePublished: fields.datePublished ?? undefined,
      dateModified: fields.dateModified || fields.datePublished || undefined,
      author: {
        '@type': 'Person',
        name: fields.authorName ?? '',
        url: absoluteOrUndefined(fields.authorUrl),
      },
      publisher: {
        '@type': 'Organization',
        name: fields.publisherName ?? '',
        logo: fields.logo
          ? { '@type': 'ImageObject', url: absoluteOrUndefined(fields.logo) }
          : undefined,
      },
      mainEntityOfPage: fields.url ? { '@type': 'WebPage', '@id': absoluteOrUndefined(fields.url) } : undefined,
    };
  } else if (input.type === 'Organization') {
    payload = {
      '@context': 'https://schema.org',
      '@type': 'Organization',
      name: fields.name ?? '',
      url: absoluteOrUndefined(fields.url),
      logo: fields.logo ? absoluteOrUndefined(fields.logo) : undefined,
      description: fields.description ?? undefined,
      sameAs: splitLines(fields.sameAs),
      contactPoint: fields.phone
        ? { '@type': 'ContactPoint', telephone: fields.phone, contactType: fields.contactType || 'customer service' }
        : undefined,
    };
  } else if (input.type === 'LocalBusiness') {
    payload = {
      '@context': 'https://schema.org',
      '@type': fields.businessType || 'LocalBusiness',
      name: fields.name ?? '',
      url: absoluteOrUndefined(fields.url),
      telephone: fields.telephone ?? '',
      priceRange: fields.priceRange ?? undefined,
      image: absoluteOrUndefined(fields.image),
      address: {
        '@type': 'PostalAddress',
        streetAddress: fields.streetAddress ?? '',
        addressLocality: fields.city ?? '',
        addressRegion: fields.region ?? undefined,
        postalCode: fields.postalCode ?? undefined,
        addressCountry: fields.country ?? '',
      },
      areaServed: fields.areaServed || undefined,
      openingHours: fields.openingHours || undefined,
    };
  } else if (input.type === 'Product') {
    payload = {
      '@context': 'https://schema.org',
      '@type': 'Product',
      name: fields.name ?? '',
      description: fields.description ?? '',
      image: absoluteOrUndefined(fields.image),
      sku: fields.sku || undefined,
      brand: { '@type': 'Brand', name: fields.brand ?? '' },
      offers: fields.price
        ? {
            '@type': 'Offer',
            price: fields.price,
            priceCurrency: fields.currency || 'USD',
            availability: fields.availability || 'https://schema.org/InStock',
            url: absoluteOrUndefined(fields.url),
          }
        : undefined,
    };
  } else if (input.type === 'FAQPage') {
    const pairs: { question: string; answer: string }[] = [];
    for (let index = 1; index <= 6; index += 1) {
      const question = fields[`question${index}`]?.trim();
      const answer = fields[`answer${index}`]?.trim();
      if (question && answer) pairs.push({ question, answer });
      else if (question && !answer) warnings.push(`Question ${index} has no answer and was omitted.`);
    }
    payload = {
      '@context': 'https://schema.org',
      '@type': 'FAQPage',
      mainEntity: pairs.map((pair) => ({
        '@type': 'Question',
        name: pair.question,
        acceptedAnswer: { '@type': 'Answer', text: pair.answer },
      })),
    };
    if (pairs.length === 0) warnings.push('No complete question-and-answer pairs were provided.');
  } else {
    const items: { name: string; url: string }[] = [];
    for (let index = 1; index <= 8; index += 1) {
      const name = fields[`name${index}`]?.trim();
      const url = fields[`url${index}`]?.trim();
      if (name && url) items.push({ name, url });
    }
    payload = {
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: items.map((item, index) => ({
        '@type': 'ListItem',
        position: index + 1,
        name: item.name,
        item: absoluteOrUndefined(item.url),
      })),
    };
    if (items.length === 0) warnings.push('Add at least one breadcrumb item.');
  }

  const cleaned = JSON.parse(JSON.stringify(payload)) as Record<string, unknown>;
  const output = `<script type="application/ld+json">\n${JSON.stringify(cleaned, null, 2)}\n</script>\n`;
  warnings.push('Validate the result with the Schema Markup Validator and Google’s Rich Results Test. Structured data must describe visible page content.');
  return {
    output,
    filename: `schema-${slugify(input.type)}.html`,
    mimeType: 'text/html',
    warnings,
    stats: [{ label: 'Schema type', value: input.type }],
  };
}

function absoluteOrUndefined(value: string | undefined): string | undefined {
  const trimmed = value?.trim();
  if (!trimmed) return undefined;
  try {
    const url = new URL(trimmed);
    return url.protocol === 'http:' || url.protocol === 'https:' ? url.toString() : undefined;
  } catch {
    return undefined;
  }
}

function splitLines(value: string | undefined): string[] | undefined {
  if (!value?.trim()) return undefined;
  return value
    .split(/[\n,]+/)
    .map((entry) => absoluteOrUndefined(entry))
    .filter((entry): entry is string => Boolean(entry));
}
