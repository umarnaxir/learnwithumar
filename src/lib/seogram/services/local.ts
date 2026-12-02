import { buildIssues } from '@/lib/seogram/analyzers/scoring';
import { parseHtml } from '@/lib/seogram/parsers/html';
import { cacheKey, getOrSetCached } from '@/lib/seogram/security/cache';
import { safeFetch } from '@/lib/seogram/security/url';
import { normalizeTargetUrl } from '@/lib/seogram/security/url';
import type {
  AuditCheckResult,
  AuditIssue,
  LocalAuditResult,
  SeoStatus,
  Severity,
} from '@/types/seogram';
import { normalizePhone } from '@/lib/seogram/utils/text';

const LOCAL_BUSINESS_TYPES = new Set([
  'LocalBusiness',
  'Restaurant',
  'Store',
  'Dentist',
  'MedicalClinic',
  'LegalService',
  'RealEstateAgent',
  'HomeAndConstructionBusiness',
  'Plumber',
  'Electrician',
  'HVACBusiness',
  'AutoRepair',
  'BeautySalon',
  'HairSalon',
  'HealthClub',
  'ProfessionalService',
  'FinancialService',
  'TravelAgency',
  'LodgingBusiness',
  'Hotel',
]);

interface SchemaEntity {
  '@type'?: string | string[];
  name?: string;
  telephone?: string;
  email?: string;
  url?: string;
  address?: unknown;
  areaServed?: unknown;
  priceRange?: string;
  openingHours?: string | string[];
  openingHoursSpecification?: unknown;
  aggregateRating?: unknown;
  review?: unknown;
  [key: string]: unknown;
}

function collectEntities(value: unknown, output: SchemaEntity[] = []): SchemaEntity[] {
  if (Array.isArray(value)) {
    for (const item of value) collectEntities(item, output);
    return output;
  }
  if (!value || typeof value !== 'object') return output;
  const record = value as SchemaEntity;
  if (record['@type']) output.push(record);
  for (const nested of Object.values(record)) {
    if (nested && typeof nested === 'object') collectEntities(nested, output);
  }
  return output;
}

function entityTypes(entity: SchemaEntity): string[] {
  const type = entity['@type'];
  if (typeof type === 'string') return [type];
  if (Array.isArray(type)) return type.filter((value): value is string => typeof value === 'string');
  return [];
}

function readAddress(address: unknown): { street: string | null; city: string | null; region: string | null; postalCode: string | null; country: string | null } {
  if (typeof address === 'string') {
    return { street: address, city: null, region: null, postalCode: null, country: null };
  }
  if (!address || typeof address !== 'object') {
    return { street: null, city: null, region: null, postalCode: null, country: null };
  }
  const record = address as Record<string, unknown>;
  const read = (key: string) => (typeof record[key] === 'string' ? (record[key] as string) : null);
  return {
    street: read('streetAddress'),
    city: read('addressLocality'),
    region: read('addressRegion'),
    postalCode: read('postalCode'),
    country: read('addressCountry'),
  };
}

function createCheck(
  id: string,
  label: string,
  description: string,
  whyItMatters: string,
  howToFix: string,
  status: SeoStatus,
  value: string,
  severity: Severity = 'medium'
): AuditCheckResult {
  return {
    id,
    category: 'onPage',
    severity,
    label,
    description,
    whyItMatters,
    howToFix,
    status,
    value,
    affectedPages: [],
    passedPages: status === 'pass' ? 1 : 0,
    warnedPages: status === 'warn' ? 1 : 0,
    failedPages: status === 'fail' ? 1 : 0,
    notApplicablePages: status === 'info' ? 1 : 0,
    totalPages: 1,
    score: status === 'pass' ? 1 : status === 'warn' ? 0.6 : 0,
    scored: status !== 'info',
  };
}

const SEVERITY_WEIGHT: Record<Severity, number> = { critical: 5, high: 3, medium: 2, low: 1, info: 0 };

export async function runLocalAudit(input: {
  url: string;
  businessName?: string;
  phone?: string;
  address?: string;
  city?: string;
  service?: string;
}): Promise<LocalAuditResult> {
  const normalized = normalizeTargetUrl(input.url);
  const key = cacheKey(
    'local',
    normalized.toString(),
    input.businessName ?? '',
    input.phone ?? '',
    input.address ?? ''
  );
  return getOrSetCached(key, 5 * 60_000, async () => {
    const response = await safeFetch(normalized.toString(), {
      maxBytes: 2 * 1024 * 1024,
      timeoutMs: 12_000,
    });
    const contentType = response.headers['content-type'] ?? '';
    if (!/html/i.test(contentType)) {
      throw new Error('That URL did not return an HTML page.');
    }
    const parsed = parseHtml(response.body, response.finalUrl);
    const schemaEntities = collectEntities(parsed.structuredData.jsonLd);
    for (const match of response.body.matchAll(/<script\b[^>]*type\s*=\s*["']application\/ld\+json[^"']*["'][^>]*>([\s\S]*?)<\/script>/gi)) {
      const content = match[1]?.trim();
      if (!content) continue;
      try {
        const payload: unknown = JSON.parse(content);
        collectEntities(payload, schemaEntities);
      } catch {
        // invalid JSON-LD is reported by the audit tools
      }
    }
    const localEntities = schemaEntities.filter((entity) =>
      entityTypes(entity).some((type) => LOCAL_BUSINESS_TYPES.has(type))
    );
    const primary = localEntities[0] ?? null;
    const address = readAddress(primary?.address);
    const telLinks = parsed.anchors.filter((anchor) => anchor.href.toLowerCase().startsWith('tel:'));
    const mapEmbed = parsed.iframes.some((iframe) => Boolean(iframe.src && /(google\.[^/]+\/maps|maps\.google|mapbox|openstreetmap|bing\.com\/maps)/i.test(iframe.src)));
    const contactLink = parsed.anchors.some((anchor) => /contact|get-in-touch|book|appointment/i.test(`${anchor.href} ${anchor.text}`));

    const providedName = input.businessName?.trim();
    const providedPhone = input.phone?.trim();
    const providedAddress = input.address?.trim();
    const schemaName = primary?.name?.trim() ?? null;
    const schemaPhone = primary?.telephone?.trim() ?? telLinks[0]?.href.replace(/^tel:/i, '').trim() ?? null;
    const pageAddress = response.body.match(/<address\b[^>]*>([\s\S]*?)<\/address>/i)?.[1]?.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim() ?? null;
    const finalAddress = [address.street, address.city, address.region, address.postalCode].filter(Boolean).join(', ') || pageAddress;

    const nameFound = Boolean(providedName ? schemaName?.toLowerCase().includes(providedName.toLowerCase()) || parsed.bodyText.toLowerCase().includes(providedName.toLowerCase()) : schemaName);
    const phoneFound = Boolean(
      providedPhone
        ? normalizePhone(schemaPhone ?? '') === normalizePhone(providedPhone) ||
            parsed.bodyText.includes(providedPhone)
        : schemaPhone
    );
    const addressFound = Boolean(
      providedAddress
        ? (finalAddress ?? '').toLowerCase().includes(providedAddress.toLowerCase()) ||
            parsed.bodyText.toLowerCase().includes(providedAddress.toLowerCase())
        : finalAddress
    );

    const checks: AuditCheckResult[] = [
      createCheck(
        'local-schema',
        'LocalBusiness structured data',
        'Checks for a LocalBusiness schema entity in JSON-LD.',
        'LocalBusiness markup helps search engines connect the page to a physical business, service area, hours, and contact details. It can improve eligibility for local rich results.',
        'Add JSON-LD using the most specific LocalBusiness subtype, such as Restaurant, Dentist, or HomeAndConstructionBusiness.',
        primary ? 'pass' : 'fail',
        primary ? entityTypes(primary).join(', ') : 'No LocalBusiness entity found',
        'high'
      ),
      createCheck(
        'local-name',
        'Business name',
        'Checks whether the business name is visible and present in schema.',
        'The business name must match the name used on your Google Business Profile and other citations. Inconsistent names weaken entity confidence.',
        'Use the exact legal or trading name consistently on the page, in schema, and in directory listings.',
        nameFound ? 'pass' : 'fail',
        providedName || schemaName || 'Not detected',
        'high'
      ),
      createCheck(
        'local-phone',
        'Phone number',
        'Checks for a visible phone number and a tel: link.',
        'Customers on mobile need tap-to-call. A consistent phone number also helps search engines match the business across citations.',
        'Show the phone number as text and wrap it in a tel: link. Keep the same number across the site and directories.',
        phoneFound ? 'pass' : 'fail',
        schemaPhone || 'Not detected',
        'high'
      ),
      createCheck(
        'local-address',
        'Address / service area',
        'Checks for a postal address or service-area information.',
        'Local relevance depends on clear location information. Service-area businesses should name the areas they serve instead of publishing a fake address.',
        'Add a PostalAddress to LocalBusiness schema and show the address or service area on the page.',
        addressFound ? 'pass' : 'fail',
        finalAddress || 'Not detected',
        'high'
      ),
      createCheck(
        'local-tel-link',
        'Clickable phone link',
        'Checks for at least one tel: link.',
        'Mobile visitors should be able to call with one tap. This is a usability improvement, not a direct ranking factor.',
        'Link the visible phone number to tel:+countrycode-number.',
        primary && telLinks.length > 0 ? 'pass' : telLinks.length > 0 ? 'warn' : 'fail',
        `${telLinks.length} tel: link${telLinks.length === 1 ? '' : 's'}`,
        'medium'
      ),
      createCheck(
        'local-map',
        'Map or directions',
        'Checks for an embedded map or directions link.',
        'Maps help visitors find a physical location and reinforce the connection between the page and a place.',
        'Embed a map or add a clear directions link to the business location. Avoid embedding a map for a service area you do not serve.',
        mapEmbed ? 'pass' : 'warn',
        mapEmbed ? 'Map embed detected' : 'No map embed detected',
        'low'
      ),
      createCheck(
        'local-contact',
        'Contact path',
        'Checks for a contact, booking, or appointment link.',
        'A clear contact path helps visitors act and gives search engines another signal about the business.',
        'Add a prominent link to a contact page, booking flow, or appointment form.',
        contactLink ? 'pass' : 'warn',
        contactLink ? 'Contact or booking link found' : 'No clear contact link found',
        'medium'
      ),
      createCheck(
        'local-type',
        'Specific business type',
        'Checks whether the schema uses a specific LocalBusiness subtype.',
        'A generic LocalBusiness type is valid, but a specific subtype helps search engines understand the category of the business.',
        'Use a subtype from the schema.org LocalBusiness hierarchy when one matches your business.',
        primary ? (entityTypes(primary).some((type) => type !== 'LocalBusiness') ? 'pass' : 'warn') : 'info',
        primary ? entityTypes(primary).join(', ') : 'Not applicable',
        'low'
      ),
      createCheck(
        'local-hours',
        'Opening hours',
        'Checks for openingHours or openingHoursSpecification.',
        'Hours reduce friction for customers and can appear in local results. Incorrect hours are worse than none.',
        'Add openingHoursSpecification to the LocalBusiness entity and keep holiday hours current.',
        primary ? (primary.openingHours || primary.openingHoursSpecification ? 'pass' : 'warn') : 'info',
        primary?.openingHours ? 'Opening hours present' : 'Not detected',
        'low'
      ),
      createCheck(
        'local-area',
        'Area served',
        'Checks for areaServed in schema or location content.',
        'Service-area businesses need to name the cities and regions they serve. This helps match location-specific searches.',
        'Add areaServed to schema and mention the main service areas naturally in the page copy. Do not create thin doorway pages for every suburb.',
        primary?.areaServed || input.city ? 'pass' : 'warn',
        typeof primary?.areaServed === 'string'
          ? primary.areaServed
          : input.city ?? (Array.isArray(primary?.areaServed) ? 'Area list present' : 'Not detected'),
        'medium'
      ),
      createCheck(
        'local-title',
        'Location or service in title',
        'Checks whether the title mentions the business, service, or city.',
        'A clear local title helps users and search engines understand the page. Do not stuff every suburb into one title.',
        'Write a natural title such as “Emergency Plumber in Austin | Business Name”.',
        parsed.title && (/near me|in\s+[A-Z]|service|plumb|dent|restaurant|salon|clinic|repair|legal|real estate/i.test(parsed.title) || (input.city ? parsed.title.toLowerCase().includes(input.city.toLowerCase()) : false))
          ? 'pass'
          : 'warn',
        parsed.title ?? 'No title',
        'medium'
      ),
      createCheck(
        'local-content',
        'Local page content',
        'Checks whether the page has enough visible content to explain the service.',
        'A local landing page needs useful detail: services, service area, process, pricing guidance, and proof. Thin pages struggle to compete.',
        'Add genuinely useful local content. Avoid copy-pasting the same text across every location page.',
        parsed.wordCount >= 300 ? 'pass' : parsed.wordCount >= 150 ? 'warn' : 'fail',
        `${parsed.wordCount} words`,
        'medium'
      ),
    ];

    const scored = checks.filter((check) => check.scored);
    const weight = scored.reduce((total, check) => total + (SEVERITY_WEIGHT[check.severity] || 1), 0);
    const weighted = scored.reduce(
      (total, check) => total + check.score * (SEVERITY_WEIGHT[check.severity] || 1),
      0
    );
    const score = weight > 0 ? Math.round((weighted / weight) * 100) : null;
    const issues: AuditIssue[] = buildIssues(checks).map((issue) => ({
      ...issue,
      affectedPages: [response.finalUrl],
    }));

    return {
      meta: {
        requestedUrl: normalized.toString(),
        finalUrl: response.finalUrl,
        scannedAt: new Date().toISOString(),
        status: response.status,
        ok: response.ok,
      },
      business: {
        name: providedName || schemaName || null,
        phone: providedPhone || schemaPhone || null,
        address: providedAddress || finalAddress || null,
        city: input.city || address.city || null,
        service: input.service || null,
      },
      score,
      checks,
      issues,
      nap: {
        nameFound,
        phoneFound,
        addressFound,
        phoneLinks: telLinks.length,
        mapEmbed,
        contactLink,
        normalizedPhone: schemaPhone ? normalizePhone(schemaPhone) : null,
      },
      schema: {
        types: parsed.structuredData.types,
        localBusiness: primary
          ? {
              type: entityTypes(primary)[0] ?? 'LocalBusiness',
              fields: Object.keys(primary).filter((key) => !key.startsWith('@')),
              missing: ['name', 'telephone', 'address', 'url', 'areaServed', 'openingHoursSpecification'].filter(
                (field) => !(field in primary)
              ),
            }
          : null,
      },
      notes: [
        'Local SEO also depends on your Google Business Profile, reviews, citations, and offline prominence. This page audit cannot measure those.',
        'NAP consistency matters. Use the same business name, address, and phone number on the site, Google, Bing Places, Apple Business Connect, and relevant directories.',
        'Never invent reviews, ratings, or addresses. Rich results for reviews require genuine, visible reviews that follow Google’s policies.',
        'This tool checks the page and LocalBusiness schema. It does not query Google Maps rankings or local pack positions.',
      ],
    };
  });
}
