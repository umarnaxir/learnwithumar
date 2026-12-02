import { lookup as dnsLookup, resolve4, resolve6, resolveCname, resolveMx, resolveNs, resolveTxt } from 'node:dns/promises';
import tls from 'node:tls';
import { parseHtml } from '@/lib/seogram/parsers/html';
import { SeoGramError } from '@/lib/seogram/security/errors';
import {
  normalizeDomainTarget,
  normalizeTargetUrl,
  safeFetch,
  validateUrlAndResolve,
} from '@/lib/seogram/security/url';
import { fetchRdapDomain } from '@/lib/seogram/providers/rdap';
import { formatBytes, formatMs, percentage } from '@/lib/seogram/utils/text';
import type {
  TechnicalIssue,
  TechnicalTable,
  UtilityResult,
  UtilityTool,
} from '@/types/seogram';

const MAX_HTML_BYTES = 2 * 1024 * 1024;

function baseResult(tool: UtilityTool, target: string, started: number): UtilityResult {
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

function addIssue(result: UtilityResult, issue: TechnicalIssue) {
  result.issues.push(issue);
}

async function fetchPage(input: string) {
  const normalized = normalizeTargetUrl(input);
  const result = await safeFetch(normalized.toString(), { maxBytes: MAX_HTML_BYTES, timeoutMs: 12_000 });
  const contentType = result.headers['content-type'] ?? '';
  if (!/html|text\/plain|application\/xhtml/i.test(contentType)) {
    throw new SeoGramError(
      'NOT_HTML',
      'That URL did not return an HTML page. Use a page URL for this tool.',
      422
    );
  }
  return { normalized, result, parsed: parseHtml(result.body, result.finalUrl) };
}

function headerRows(headers: Record<string, string>): TechnicalTable {
  return {
    title: 'Response headers',
    description: 'Headers are shown as received by SEOGram. Set-Cookie values are hidden.',
    columns: ['Header', 'Value'],
    rows: Object.entries(headers)
      .filter(([key]) => key !== 'set-cookie')
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([key, value]) => ({ cells: [key, value] })),
  };
}

export async function runUtilityTool(
  tool: UtilityTool,
  input: { url: string; maxItems?: number }
): Promise<UtilityResult> {
  const started = performance.now();
  const normalized = normalizeTargetUrl(input.url);
  const target = normalized.toString();

  if (tool === 'status') {
    const result = baseResult(tool, target, started);
    const response = await safeFetch(target, {
      maxBytes: 256 * 1024,
      timeoutMs: 12_000,
      readBody: false,
    });
    result.summary = [
      { label: 'Requested URL', value: response.requestedUrl },
      { label: 'Final URL', value: response.finalUrl },
      { label: 'HTTP status', value: `${response.status} ${response.statusText}`, status: response.ok ? 'pass' : 'warn' },
      { label: 'Redirects', value: String(response.redirects.length), status: response.redirects.length > 2 ? 'warn' : 'pass' },
      { label: 'TTFB', value: formatMs(response.timings.ttfbMs), status: response.timings.ttfbMs < 800 ? 'pass' : response.timings.ttfbMs < 1800 ? 'warn' : 'fail' },
      { label: 'Total time', value: formatMs(response.totalDurationMs) },
      { label: 'Server', value: response.headers.server ?? 'Not disclosed' },
      { label: 'Content type', value: response.contentType || 'Not declared' },
    ];
    if (response.redirects.length > 0) {
      result.tables.push({
        title: 'Redirect path',
        columns: ['From', 'Status', 'To'],
        rows: response.redirects.map((hop) => ({
          cells: [hop.from, String(hop.status), hop.to],
          status: 'info',
        })),
      });
    }
    if (!response.ok) {
      addIssue(result, {
        severity: response.status >= 500 ? 'high' : 'medium',
        title: `Server returned ${response.status}`,
        description: response.statusText || 'The request completed with an error status.',
        fix: 'Confirm the URL is correct. For pages you control, restore a 200 response or redirect to a relevant page.',
      });
    }
    result.notes = [
      'This is a single request from SEOGram’s server. Network conditions and CDN routing can change between checks.',
      'A fast TTFB does not guarantee a fast page; run the PageSpeed tool for loading and interaction metrics.',
    ];
    result.durationMs = Math.round(performance.now() - started);
    return result;
  }

  if (tool === 'headers') {
    const result = baseResult(tool, target, started);
    const response = await safeFetch(target, {
      maxBytes: 256 * 1024,
      timeoutMs: 12_000,
      readBody: false,
    });
    const headers = response.headers;
    result.summary = [
      { label: 'Final URL', value: response.finalUrl },
      { label: 'Status', value: `${response.status} ${response.statusText}` },
      { label: 'Response headers', value: String(Object.keys(headers).length) },
      { label: 'Compression', value: headers['content-encoding'] ?? 'None', status: /gzip|br|deflate/i.test(headers['content-encoding'] ?? '') ? 'pass' : 'warn' },
      { label: 'Cache-Control', value: headers['cache-control'] ?? 'Not set' },
      { label: 'HSTS', value: headers['strict-transport-security'] ?? 'Not set', status: headers['strict-transport-security'] ? 'pass' : 'warn' },
      { label: 'CSP', value: headers['content-security-policy'] ? 'Present' : 'Not set', status: headers['content-security-policy'] ? 'pass' : 'warn' },
      { label: 'X-Frame-Options', value: headers['x-frame-options'] ?? 'Not set' },
    ];
    result.tables.push(headerRows(headers));
    if (!headers['content-encoding'] && /html|text|javascript|css/i.test(headers['content-type'] ?? '')) {
      addIssue(result, {
        severity: 'medium',
        title: 'Text response is not compressed',
        description: 'No Content-Encoding header was returned for an HTML or text resource.',
        fix: 'Enable Brotli or gzip compression at the server or CDN.',
      });
    }
    result.notes = [
      'Response headers are only one layer of security. Combine HSTS, CSP, Referrer-Policy, and frame protection for defense in depth.',
      'Cache-Control affects repeat visits and CDN efficiency. Static assets benefit most from long cache lifetimes.',
    ];
    result.durationMs = Math.round(performance.now() - started);
    return result;
  }

  if (tool === 'dns') {
    const result = baseResult(tool, target, started);
    const { domain } = await normalizeDomainTarget(target);
    const records = await Promise.allSettled([
      resolve4(domain, { ttl: true }),
      resolve6(domain, { ttl: true }),
      resolveCname(domain),
      resolveMx(domain),
      resolveNs(domain),
      resolveTxt(domain),
    ]);
    type AddressRecord = { address: string; ttl: number };
    const value = <T,>(record: (typeof records)[number]): T | null =>
      record.status === 'fulfilled' ? (record.value as T) : null;
    const aValues = value<AddressRecord[]>(records[0]) ?? [];
    const aaaaValues = value<AddressRecord[]>(records[1]) ?? [];
    const cnameValues = value<string[]>(records[2]) ?? [];
    const mxValues = value<{ exchange: string; priority: number }[]>(records[3]) ?? [];
    const nsValues = value<string[]>(records[4]) ?? [];
    const txtValues = value<string[][]>(records[5]) ?? [];

    result.summary = [
      { label: 'Domain', value: domain },
      { label: 'IPv4 addresses', value: String(aValues.length), status: aValues.length ? 'pass' : 'warn' },
      { label: 'IPv6 addresses', value: String(aaaaValues.length) },
      { label: 'CNAME targets', value: cnameValues.join(', ') || 'None' },
      { label: 'MX records', value: String(mxValues.length) },
      { label: 'Name servers', value: String(nsValues.length) },
      { label: 'TXT records', value: String(txtValues.length) },
    ];
    result.tables.push(
      {
        title: 'Address records',
        columns: ['Type', 'Value', 'TTL'],
        rows: [
          ...aValues.map((record) => ({ cells: ['A', record.address, String(record.ttl)] })),
          ...aaaaValues.map((record) => ({ cells: ['AAAA', record.address, String(record.ttl)] })),
          ...cnameValues.map((value) => ({ cells: ['CNAME', value, '—'] })),
        ],
      },
      {
        title: 'Mail and DNS services',
        columns: ['Type', 'Value', 'Priority'],
        rows: [
          ...mxValues.map((record) => ({
            cells: ['MX', record.exchange, String(record.priority)],
          })),
          ...nsValues.map((value) => ({ cells: ['NS', value, '—'] })),
        ],
      },
      {
        title: 'TXT records',
        columns: ['Value'],
        rows: txtValues.slice(0, 30).map((chunks) => ({ cells: [chunks.join('')] })),
      }
    );
    if (aValues.length === 0 && aaaaValues.length === 0) {
      addIssue(result, {
        severity: 'high',
        title: 'No public address records',
        description: 'The domain did not return A or AAAA records.',
        fix: 'Check the DNS zone at your registrar or DNS provider. A missing address record makes the site unreachable.',
      });
    }
    if (nsValues.length < 2) {
      addIssue(result, {
        severity: 'low',
        title: 'Fewer than two name servers',
        description: `${nsValues.length} NS record${nsValues.length === 1 ? '' : 's'} found.`,
        fix: 'Use at least two name servers in different networks for resilience.',
      });
    }
    result.notes = [
      'DNS answers are cached for a short period. Recent changes may take time to appear depending on the record TTL.',
      'SEOGram only resolves public domains. Private and reserved addresses are blocked for safety.',
      'Email security records such as SPF, DKIM, and DMARC appear as TXT records. Validate them with dedicated mail tooling.',
    ];
    result.durationMs = Math.round(performance.now() - started);
    return result;
  }

  if (tool === 'ssl') {
    const result = baseResult(tool, target, started);
    const validated = await validateUrlAndResolve(target);
    if (validated.url.protocol !== 'https:') {
      throw new SeoGramError('INVALID_INPUT', 'TLS inspection requires an https:// URL.', 400);
    }
    const certificate = await inspectCertificate(validated.hostname, validated.addresses[0]?.address);
    const daysRemaining = Math.floor((certificate.validTo.getTime() - Date.now()) / 86_400_000);
    result.summary = [
      { label: 'Hostname', value: validated.hostname },
      { label: 'Subject', value: certificate.subject },
      { label: 'Issuer', value: certificate.issuer },
      { label: 'Valid from', value: certificate.validFrom.toISOString() },
      { label: 'Valid to', value: certificate.validTo.toISOString() },
      { label: 'Days remaining', value: String(daysRemaining), status: daysRemaining > 30 ? 'pass' : daysRemaining > 0 ? 'warn' : 'fail' },
      { label: 'Hostname matches', value: certificate.matchesHostname ? 'Yes' : 'No', status: certificate.matchesHostname ? 'pass' : 'fail' },
      { label: 'Certificate chain trusted', value: certificate.authorized ? 'Yes' : 'No', status: certificate.authorized ? 'pass' : 'warn' },
    ];
    result.tables.push({
      title: 'Certificate details',
      columns: ['Field', 'Value'],
      rows: [
        { cells: ['Subject', certificate.subject] },
        { cells: ['Issuer', certificate.issuer] },
        { cells: ['Serial number', certificate.serialNumber] },
        { cells: ['SHA-256 fingerprint', certificate.fingerprint256] },
        { cells: ['Subject alternative names', certificate.subjectAltName ?? '—'] },
      ],
    });
    if (daysRemaining <= 30) {
      addIssue(result, {
        severity: daysRemaining <= 0 ? 'critical' : 'high',
        title: daysRemaining <= 0 ? 'TLS certificate has expired' : 'TLS certificate expires soon',
        description: `${daysRemaining} day${daysRemaining === 1 ? '' : 's'} remaining.`,
        fix: 'Renew the certificate and confirm automated renewal is working.',
      });
    }
    if (!certificate.authorized) {
      addIssue(result, {
        severity: 'high',
        title: 'Certificate chain is not trusted',
        description: certificate.authorizationError ?? 'The certificate could not be verified against the system trust store.',
        fix: 'Install the full intermediate chain and use a certificate from a trusted certificate authority.',
      });
    }
    result.notes = [
      'The certificate subject and dates come directly from the TLS handshake. SEOGram does not contact a third-party SSL rating service.',
      'A trusted certificate is required for HTTPS. HSTS should be enabled after every subdomain supports HTTPS.',
      'Certificate transparency logs can reveal newly issued certificates. Monitor them to detect unexpected issuance.',
    ];
    result.durationMs = Math.round(performance.now() - started);
    return result;
  }

  if (tool === 'rdap') {
    const result = baseResult(tool, target, started);
    const { domain } = await normalizeDomainTarget(target);
    const rdap = await fetchRdapDomain(domain);
    result.summary = [
      { label: 'Domain', value: domain },
      { label: 'Registration available', value: rdap.available ? 'Yes' : 'No', status: rdap.available ? 'pass' : 'warn' },
      { label: 'Created', value: rdap.createdDate ?? 'Unavailable' },
      { label: 'Last changed', value: rdap.updatedDate ?? 'Unavailable' },
      { label: 'Expires', value: rdap.expiryDate ?? 'Unavailable' },
      { label: 'Registrar', value: rdap.registrar ?? 'Unavailable' },
      { label: 'Domain age', value: rdap.ageInDays === null ? 'Unavailable' : `${Math.floor(rdap.ageInDays / 365)} years (${rdap.ageInDays} days)` },
    ];
    if (rdap.statuses.length) {
      result.tables.push({
        title: 'Registry status codes',
        columns: ['Status'],
        rows: rdap.statuses.map((status) => ({ cells: [status] })),
      });
    }
    if (!rdap.available) {
      addIssue(result, {
        severity: 'low',
        title: 'RDAP data unavailable',
        description: rdap.error ?? 'The registry returned no registration data.',
        fix: 'Try again later or query the registry’s WHOIS service directly. Some TLDs publish limited data.',
      });
    }
    result.notes = [
      'Registration dates come from RDAP, the structured successor to WHOIS. Privacy redaction can hide registrant details.',
      'Domain age is not a direct ranking factor, but an established domain often has more history and links.',
      'SEOGram does not estimate Domain Authority or Domain Rating from domain age.',
    ];
    result.durationMs = Math.round(performance.now() - started);
    return result;
  }

  if (tool === 'favicon') {
    const result = baseResult(tool, target, started);
    const { result: response, parsed } = await fetchPage(target);
    const declared = parsed.favicon;
    const fallback = new URL('/favicon.ico', response.finalUrl).toString();
    const candidates = [declared, fallback].filter((value, index, values): value is string => Boolean(value) && values.indexOf(value) === index);
    const found: { url: string; status: number; contentType: string; bytes: number | null }[] = [];
    for (const candidate of candidates) {
      try {
        const probe = await safeFetch(candidate, {
          maxBytes: 512 * 1024,
          timeoutMs: 8_000,
          readBody: false,
        });
        found.push({
          url: candidate,
          status: probe.status,
          contentType: probe.headers['content-type'] ?? '',
          bytes: probe.headers['content-length'] ? Number(probe.headers['content-length']) : null,
        });
      } catch {
        // ignore candidate failures
      }
    }
    const working = found.filter((item) => item.status >= 200 && item.status < 400);
    result.summary = [
      { label: 'Page URL', value: response.finalUrl },
      { label: 'Declared favicon', value: declared ?? 'Not declared', status: declared ? 'pass' : 'warn' },
      { label: 'Working favicons', value: String(working.length), status: working.length ? 'pass' : 'fail' },
      { label: 'Fallback /favicon.ico', value: found.find((item) => item.url === fallback)?.status ? String(found.find((item) => item.url === fallback)?.status) : 'Not found' },
    ];
    if (found.length) {
      result.tables.push({
        title: 'Favicon candidates',
        columns: ['URL', 'Status', 'Content type', 'Size'],
        rows: found.map((item) => ({
          cells: [item.url, String(item.status), item.contentType || '—', item.bytes ? formatBytes(item.bytes) : '—'],
          status: item.status >= 200 && item.status < 400 ? 'pass' : 'fail',
        })),
      });
    }
    if (working.length === 0) {
      addIssue(result, {
        severity: 'low',
        title: 'No working favicon found',
        description: 'Neither the declared icon nor /favicon.ico returned a usable response.',
        fix: 'Add a favicon link in the head and place favicon.ico at the site root. Provide multiple sizes for browsers and devices.',
      });
    }
    result.notes = [
      'Favicons do not directly affect rankings, but they improve recognition in browser tabs, bookmarks, and search result branding.',
      'Use an SVG favicon where supported and PNG fallbacks. Keep the file small and cache it aggressively.',
    ];
    result.durationMs = Math.round(performance.now() - started);
    return result;
  }

  if (tool === 'html') {
    const result = baseResult(tool, target, started);
    const { result: response, parsed } = await fetchPage(target);
    const stats = {
      title: parsed.titleTagCount,
      metas: parsed.metas.length,
      links: parsed.stylesheets.length,
      scripts: parsed.scripts.length,
      images: parsed.images.length,
      headings: parsed.headings.order.length,
      paragraphs: parsed.paragraphs.length,
      iframes: parsed.iframes.length,
      forms: parsed.forms.length,
    };
    result.summary = [
      { label: 'Final URL', value: response.finalUrl },
      { label: 'Doctype', value: parsed.doctype ?? 'Missing', status: parsed.doctype ? 'pass' : 'warn' },
      { label: 'HTML language', value: parsed.htmlLang ?? 'Missing', status: parsed.htmlLang ? 'pass' : 'warn' },
      { label: 'HTML size', value: formatBytes(response.bytes) },
      { label: 'Visible words', value: String(parsed.wordCount) },
      { label: 'Text-to-HTML ratio', value: `${parsed.textHtmlRatio}%` },
      { label: 'Inline script bytes', value: formatBytes(parsed.inlineScriptBytes) },
      { label: 'Inline style bytes', value: formatBytes(parsed.inlineStyleBytes) },
    ];
    result.tables.push({
      title: 'Markup inventory',
      columns: ['Element', 'Count'],
      rows: Object.entries(stats).map(([label, count]) => ({ cells: [label, String(count)] })),
    });
    if (parsed.headings.order.length) {
      result.tables.push({
        title: 'Heading outline',
        columns: ['Level', 'Text'],
        rows: parsed.headings.order.slice(0, 80).map((heading) => ({
          cells: [`H${heading.level}`, heading.text],
          status: heading.level === 1 ? 'pass' : 'info',
        })),
      });
    }
    result.blocks.push({
      title: 'HTML source sample',
      language: 'html',
      content: response.body.slice(0, 20_000),
    });
    if (!parsed.doctype) {
      addIssue(result, {
        severity: 'low',
        title: 'No HTML doctype',
        description: 'The document does not begin with an HTML5 doctype declaration.',
        fix: 'Add <!doctype html> as the first line of the document to trigger standards mode.',
      });
    }
    result.notes = [
      'The source sample shows the first 20 KB of the document as delivered to SEOGram.',
      'Large inline scripts and styles can make the HTML harder to cache and slower to parse. Prefer external, cacheable assets.',
      'This tool does not execute JavaScript. For rendered output, use PageSpeed Insights or a browser-based inspector.',
    ];
    result.durationMs = Math.round(performance.now() - started);
    return result;
  }

  if (tool === 'metadata') {
    const result = baseResult(tool, target, started);
    const { result: response, parsed } = await fetchPage(target);
    const rows: { label: string; value: string; status?: 'pass' | 'warn' | 'fail' | 'info' }[] = [
      { label: 'Title', value: parsed.title ?? 'Missing', status: parsed.title ? 'pass' : 'fail' },
      { label: 'Title length', value: String(parsed.title?.length ?? 0), status: (parsed.title?.length ?? 0) >= 30 && (parsed.title?.length ?? 0) <= 60 ? 'pass' : 'warn' },
      { label: 'Meta description', value: parsed.metaDescription ?? 'Missing', status: parsed.metaDescription ? 'pass' : 'fail' },
      { label: 'Description length', value: String(parsed.metaDescription?.length ?? 0), status: (parsed.metaDescription?.length ?? 0) >= 70 && (parsed.metaDescription?.length ?? 0) <= 160 ? 'pass' : 'warn' },
      { label: 'Canonical', value: parsed.canonicalUrls[0] ?? 'Missing', status: parsed.canonicalUrls.length === 1 ? 'pass' : parsed.canonicalUrls.length === 0 ? 'warn' : 'fail' },
      { label: 'Meta robots', value: parsed.metaRobots ?? 'Not set', status: parsed.metaRobots?.includes('noindex') ? 'fail' : 'pass' },
      { label: 'X-Robots-Tag', value: response.headers['x-robots-tag'] ?? 'Not set' },
      { label: 'Viewport', value: parsed.viewport ?? 'Missing', status: parsed.viewport ? 'pass' : 'fail' },
      { label: 'Language', value: parsed.htmlLang ?? 'Missing', status: parsed.htmlLang ? 'pass' : 'warn' },
      { label: 'og:title', value: parsed.openGraph['og:title'] ?? 'Missing', status: parsed.openGraph['og:title'] ? 'pass' : 'warn' },
      { label: 'og:description', value: parsed.openGraph['og:description'] ?? 'Missing', status: parsed.openGraph['og:description'] ? 'pass' : 'warn' },
      { label: 'og:image', value: parsed.openGraph['og:image'] ?? 'Missing', status: parsed.openGraph['og:image'] ? 'pass' : 'warn' },
      { label: 'twitter:card', value: parsed.twitter['twitter:card'] ?? 'Missing', status: parsed.twitter['twitter:card'] ? 'pass' : 'warn' },
      { label: 'Favicon', value: parsed.favicon ?? 'Not declared' },
      { label: 'Hreflang annotations', value: String(parsed.hreflang.length) },
    ];
    result.summary = [
      { label: 'Final URL', value: response.finalUrl },
      { label: 'Title', value: parsed.title ?? 'Missing', status: parsed.title ? 'pass' : 'fail' },
      { label: 'Description', value: parsed.metaDescription ? `${parsed.metaDescription.length} characters` : 'Missing', status: parsed.metaDescription ? 'pass' : 'fail' },
      { label: 'Canonical', value: parsed.canonicalUrls[0] ?? 'Missing' },
      { label: 'Indexable', value: parsed.metaRobots?.toLowerCase().includes('noindex') || response.headers['x-robots-tag']?.toLowerCase().includes('noindex') ? 'No' : 'Yes', status: parsed.metaRobots?.toLowerCase().includes('noindex') ? 'fail' : 'pass' },
      { label: 'Open Graph tags', value: String(Object.keys(parsed.openGraph).length) },
      { label: 'Twitter tags', value: String(Object.keys(parsed.twitter).length) },
    ];
    result.tables.push({ title: 'Metadata audit', columns: ['Element', 'Value', 'Verdict'], rows: rows.map((row) => ({ cells: [row.label, row.value, row.status ?? 'info'], status: row.status })) });
    if (!parsed.title) {
      addIssue(result, { severity: 'critical', title: 'Missing title tag', description: 'The page has no <title> element.', fix: 'Add a unique, descriptive title between roughly 30 and 60 characters.' });
    }
    if (!parsed.metaDescription) {
      addIssue(result, { severity: 'high', title: 'Missing meta description', description: 'The page does not declare a meta description.', fix: 'Add a unique description between roughly 70 and 160 characters.' });
    }
    result.notes = [
      'Search engines may rewrite titles and descriptions based on the query. Think of them as strong suggestions rather than fixed snippets.',
      'Open Graph controls social previews. Twitter/X can fall back to Open Graph tags, but explicit Twitter tags are more reliable.',
    ];
    result.durationMs = Math.round(performance.now() - started);
    return result;
  }

  if (tool === 'images') {
    const result = baseResult(tool, target, started);
    const { result: response, parsed } = await fetchPage(target);
    const images = parsed.images;
    const missingAlt = images.filter((image) => image.missingAlt).length;
    const emptyAlt = images.filter((image) => image.emptyAlt).length;
    const modern = images.filter((image) => ['webp', 'avif'].includes(image.format)).length;
    const lazy = images.filter((image) => image.lazy).length;
    const responsive = images.filter((image) => Boolean(image.srcset)).length;
    const dimensioned = images.filter((image) => Boolean(image.width && image.height)).length;
    result.summary = [
      { label: 'Page URL', value: response.finalUrl },
      { label: 'Images', value: String(images.length) },
      { label: 'Missing alt text', value: String(missingAlt), status: missingAlt ? 'fail' : 'pass' },
      { label: 'Empty alt (decorative)', value: String(emptyAlt) },
      { label: 'Lazy loaded', value: `${lazy} (${percentage(lazy, images.length)}%)` },
      { label: 'WebP or AVIF', value: `${modern} (${percentage(modern, images.length)}%)` },
      { label: 'With srcset', value: `${responsive} (${percentage(responsive, images.length)}%)` },
      { label: 'With width and height', value: `${dimensioned} (${percentage(dimensioned, images.length)}%)` },
    ];
    if (images.length) {
      result.tables.push({
        title: 'Image inventory',
        description: 'Alt text should describe informative images. Use alt="" only for purely decorative images.',
        columns: ['Format', 'Alt', 'Lazy', 'Dimensions', 'Source'],
        rows: images.slice(0, Math.max(10, Math.min(input.maxItems ?? 100, 200))).map((image) => ({
          cells: [
            image.format,
            image.alt === null ? 'Missing' : image.alt || 'Empty',
            image.lazy ? 'Yes' : 'No',
            image.width && image.height ? `${image.width}×${image.height}` : 'Not set',
            image.src,
          ],
          status: image.missingAlt ? 'fail' : 'pass',
        })),
      });
    }
    if (missingAlt > 0) {
      addIssue(result, {
        severity: missingAlt > images.length / 2 ? 'high' : 'medium',
        title: `${missingAlt} image${missingAlt === 1 ? '' : 's'} missing alt text`,
        description: 'Images without alt attributes have no accessible name.',
        fix: 'Add descriptive alt text to informative images and alt="" to decorative ones.',
      });
    }
    if (images.length > 0 && modern / images.length < 0.5) {
      addIssue(result, {
        severity: 'low',
        title: 'Few images use modern formats',
        description: `${modern} of ${images.length} images are WebP or AVIF.`,
        fix: 'Convert suitable images to WebP or AVIF and serve them with responsive srcset values.',
      });
    }
    if (images.length > 0 && dimensioned === 0) {
      addIssue(result, {
        severity: 'low',
        title: 'Images do not declare dimensions',
        description: 'No image has both width and height attributes.',
        fix: 'Set intrinsic width and height or reserve space with CSS aspect-ratio to prevent layout shifts.',
      });
    }
    result.notes = [
      'Image SEO is mostly accessibility and performance. Search engines can index images, but the surrounding page context matters most.',
      'Lazy load below-the-fold images only. Above-the-fold hero images should load eagerly and be discoverable in the initial HTML.',
      'File names are a minor signal. Descriptive filenames help humans and image search, but alt text and context matter more.',
    ];
    result.durationMs = Math.round(performance.now() - started);
    return result;
  }

  if (tool === 'links') {
    const result = baseResult(tool, target, started);
    const { result: response, parsed } = await fetchPage(target);
    const anchors = parsed.anchors.filter((anchor) => anchor.absoluteHref);
    const unique = new Map<string, { href: string; text: string; type: string; rel: string; nofollow: boolean }>();
    for (const anchor of anchors) {
      const key = anchor.absoluteHref as string;
      if (!unique.has(key)) {
        unique.set(key, {
          href: key,
          text: anchor.text,
          type: anchor.type,
          rel: anchor.rel,
          nofollow: anchor.nofollow,
        });
      }
    }
    const links = [...unique.values()];
    const internal = links.filter((link) => link.type === 'internal');
    const external = links.filter((link) => link.type === 'external');
    const nofollow = links.filter((link) => link.nofollow);
    result.summary = [
      { label: 'Page URL', value: response.finalUrl },
      { label: 'Anchor elements', value: String(parsed.anchors.length) },
      { label: 'Unique links', value: String(links.length) },
      { label: 'Internal links', value: String(internal.length), status: internal.length >= 3 ? 'pass' : 'warn' },
      { label: 'External links', value: String(external.length) },
      { label: 'Nofollow / sponsored / UGC', value: String(nofollow.length) },
      { label: 'Links without text', value: String(parsed.anchors.filter((anchor) => !anchor.text.trim()).length) },
    ];
    result.tables.push({
      title: 'Links on page',
      columns: ['Type', 'Anchor text', 'Rel', 'Target'],
      rows: links.slice(0, 200).map((link) => ({
        cells: [link.type, link.text || '(no text)', link.rel || '—', link.href],
      })),
    });
    if (internal.length < 3) {
      addIssue(result, {
        severity: 'medium',
        title: 'Few internal links',
        description: `${internal.length} unique internal link${internal.length === 1 ? '' : 's'} found.`,
        fix: 'Add contextual links to related pages. Internal links help crawlers discover content and spread authority.',
      });
    }
    if (links.some((link) => !link.text)) {
      addIssue(result, {
        severity: 'low',
        title: 'Links without accessible text',
        description: 'Some anchors have no visible text, image alt, aria-label, or title.',
        fix: 'Add descriptive link text or an aria-label for icon-only links.',
      });
    }
    result.notes = [
      'External links are not a ranking penalty. Link to useful sources when they help the reader.',
      'rel="sponsored" is required for paid links and rel="nofollow" for untrusted user-generated content.',
      'This tool lists links in the initial HTML. JavaScript-injected links are not included.',
    ];
    result.durationMs = Math.round(performance.now() - started);
    return result;
  }

  if (tool === 'mobile') {
    const result = baseResult(tool, target, started);
    const { result: response, parsed } = await fetchPage(target);
    const viewport = parsed.viewport ?? '';
    const values = Object.fromEntries(
      viewport
        .split(',')
        .map((part) => part.split('='))
        .filter((pair) => pair.length === 2)
        .map(([key, value]) => [key.trim().toLowerCase(), value.trim().toLowerCase()])
    ) as Record<string, string>;
    const responsiveImages = parsed.images.filter((image) => Boolean(image.srcset)).length;
    const fixedWidths = (response.body.match(/width\s*:\s*\d{3,}px/gi) ?? []).length;
    const smallText = (response.body.match(/font-size\s*:\s*(?:[0-9]|1[0-1])px/gi) ?? []).length;
    const frameworks = /bootstrap|tailwind|foundation|bulma/i.test(response.body);
    result.summary = [
      { label: 'Page URL', value: response.finalUrl },
      { label: 'Viewport tag', value: viewport || 'Missing', status: viewport ? 'pass' : 'fail' },
      { label: 'width=device-width', value: values.width === 'device-width' ? 'Yes' : 'No', status: values.width === 'device-width' ? 'pass' : 'fail' },
      { label: 'Zoom disabled', value: values['user-scalable'] === 'no' ? 'Yes' : 'No', status: values['user-scalable'] === 'no' ? 'fail' : 'pass' },
      { label: 'Responsive images', value: `${responsiveImages}/${parsed.images.length}`, status: responsiveImages > 0 ? 'pass' : 'warn' },
      { label: 'Render-blocking resources', value: String(parsed.renderBlockingScripts + parsed.renderBlockingStyles), status: parsed.renderBlockingScripts + parsed.renderBlockingStyles > 5 ? 'warn' : 'pass' },
      { label: 'Fixed pixel widths in inline styles', value: String(fixedWidths), status: fixedWidths > 10 ? 'warn' : 'pass' },
      { label: 'Small fixed font sizes', value: String(smallText), status: smallText > 0 ? 'warn' : 'pass' },
      { label: 'Responsive framework signature', value: frameworks ? 'Detected' : 'Not detected' },
    ];
    if (!viewport) {
      addIssue(result, {
        severity: 'high',
        title: 'Missing viewport meta tag',
        description: 'Mobile browsers will assume a desktop-width layout.',
        fix: 'Add <meta name="viewport" content="width=device-width, initial-scale=1"> to the head.',
      });
    } else if (values.width !== 'device-width') {
      addIssue(result, {
        severity: 'high',
        title: 'Viewport is not responsive',
        description: `Viewport content: ${viewport}`,
        fix: 'Set width=device-width and initial-scale=1. Avoid fixed widths.',
      });
    }
    if (values['user-scalable'] === 'no') {
      addIssue(result, {
        severity: 'medium',
        title: 'Pinch zoom is disabled',
        description: 'user-scalable=no prevents visitors from zooming.',
        fix: 'Remove user-scalable=no and allow zoom to at least 300%.',
      });
    }
    result.notes = [
      'This is a static HTML review. It cannot measure actual rendering, tap targets, or interaction latency.',
      'Use the PageSpeed mobile analysis for real viewport rendering, font sizes, and tap-target audits.',
      'Responsive design is the default recommendation. Separate mobile URLs are only needed in unusual architectures.',
    ];
    result.durationMs = Math.round(performance.now() - started);
    return result;
  }

  throw new SeoGramError('INVALID_INPUT', 'Unknown utility tool.', 400);
}

function inspectCertificate(
  hostname: string,
  address: string | undefined
): Promise<{
  subject: string;
  issuer: string;
  validFrom: Date;
  validTo: Date;
  fingerprint256: string;
  serialNumber: string;
  subjectAltName: string | null;
  authorized: boolean;
  authorizationError: string | null;
  matchesHostname: boolean;
}> {
  return new Promise((resolve, reject) => {
    const socket = tls.connect(
      {
        host: address ?? hostname,
        port: 443,
        servername: hostname,
        rejectUnauthorized: false,
        timeout: 10_000,
      },
      () => {
        const certificate = socket.getPeerCertificate();
        const authorized = socket.authorized;
        const authorizationError = socket.authorizationError
          ? String(socket.authorizationError)
          : null;
        const validFrom = new Date(certificate.valid_from);
        const validTo = new Date(certificate.valid_to);
        const subjectAltName = certificate.subjectaltname ?? null;
        const commonName = certificate.subject?.CN ?? '';
        const matchesHostname = Boolean(
          commonName === hostname ||
            subjectAltName
              ?.split(',')
              .map((value) => value.trim().replace(/^DNS:/, '').replace(/^\*\./, ''))
              .some((value) => hostname === value || hostname.endsWith(`.${value}`))
        );
        socket.end();
        if (Number.isNaN(validFrom.getTime()) || Number.isNaN(validTo.getTime())) {
          reject(new SeoGramError('PROVIDER_ERROR', 'The TLS certificate dates could not be read.', 502));
          return;
        }
        resolve({
          subject: Object.entries(certificate.subject ?? {})
            .map(([key, value]) => `${key}=${value}`)
            .join(', '),
          issuer: Object.entries(certificate.issuer ?? {})
            .map(([key, value]) => `${key}=${value}`)
            .join(', '),
          validFrom,
          validTo,
          fingerprint256: certificate.fingerprint256 ?? '',
          serialNumber: certificate.serialNumber ?? '',
          subjectAltName,
          authorized,
          authorizationError,
          matchesHostname,
        });
      }
    );
    socket.once('error', (error) => {
      reject(
        new SeoGramError('FETCH_FAILED', 'The TLS connection failed. The host may not serve HTTPS on port 443.', 502, {
          cause: error,
        })
      );
    });
    socket.once('timeout', () => {
      socket.destroy();
      reject(new SeoGramError('TIMEOUT', 'The TLS connection timed out.', 504));
    });
  });
}

export const UTILITY_TOOL_META: Record<UtilityTool, { label: string; description: string }> = {
  status: { label: 'HTTP status checker', description: 'Check the status code, final URL, redirects, and response timing.' },
  headers: { label: 'HTTP headers checker', description: 'Inspect response headers for caching, compression, and security.' },
  dns: { label: 'DNS lookups', description: 'Resolve public A, AAAA, CNAME, MX, NS, and TXT records.' },
  ssl: { label: 'SSL certificate checker', description: 'Read certificate details and validity directly from the TLS handshake.' },
  rdap: { label: 'Domain age / RDAP', description: 'Look up registration dates and registrar data from RDAP.' },
  favicon: { label: 'Favicon checker', description: 'Find declared and fallback favicons and verify they load.' },
  html: { label: 'HTML source inspector', description: 'Review markup inventory, headings, and a source sample.' },
  metadata: { label: 'Metadata checker', description: 'Audit titles, descriptions, canonicals, and social metadata.' },
  images: { label: 'Image SEO checker', description: 'Audit alt text, formats, lazy loading, and dimensions.' },
  links: { label: 'Link inventory', description: 'List internal and external links with rel attributes.' },
  mobile: { label: 'Mobile readiness checker', description: 'Review static mobile signals such as viewport and responsive assets.' },
};

export async function resolveDnsForDomain(domain: string) {
  const { domain: clean } = await normalizeDomainTarget(domain);
  return dnsLookup(clean, { all: true });
}
