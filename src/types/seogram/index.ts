export type SeoStatus = 'pass' | 'warn' | 'fail' | 'info';

export type Severity = 'critical' | 'high' | 'medium' | 'low' | 'info';

export type SeoCategoryId =
  | 'technical'
  | 'onPage'
  | 'performance'
  | 'mobile'
  | 'content'
  | 'accessibility'
  | 'security';

export type PageSpeedStrategy = 'mobile' | 'desktop';

export interface CategoryScore {
  id: SeoCategoryId;
  label: string;
  score: number | null;
  weight: number;
  passed: number;
  warnings: number;
  failed: number;
  totalChecks: number;
}

export interface AuditCheckResult {
  id: string;
  category: SeoCategoryId;
  severity: Severity;
  label: string;
  description: string;
  whyItMatters: string;
  howToFix: string;
  example?: string;
  status: SeoStatus;
  value: string;
  detail?: string;
  affectedPages: string[];
  passedPages: number;
  warnedPages: number;
  failedPages: number;
  notApplicablePages: number;
  totalPages: number;
  score: number;
  scored: boolean;
}

export interface AuditIssue {
  id: string;
  checkId: string;
  category: SeoCategoryId;
  severity: Severity;
  status: 'fail' | 'warn';
  title: string;
  description: string;
  whyItMatters: string;
  howToFix: string;
  example?: string;
  value: string;
  detail?: string;
  affectedPages: string[];
}

export interface AuditPageSummary {
  url: string;
  finalUrl: string;
  status: number;
  ok: boolean;
  depth: number;
  title: string | null;
  titleLength: number;
  metaDescription: string | null;
  metaDescriptionLength: number;
  h1: string | null;
  h1Count: number;
  wordCount: number;
  images: number;
  missingAlt: number;
  internalLinks: number;
  externalLinks: number;
  canonical: string | null;
  metaRobots: string | null;
  indexable: boolean;
  responseTimeMs: number;
  htmlBytes: number;
  contentType: string;
  redirects: number;
  structuredDataTypes: string[];
  overallScore: number | null;
  issues: number;
}

export interface BrokenLinkItem {
  url: string;
  sourceUrl: string;
  anchorText: string;
  type: 'internal' | 'external';
  status: number | null;
  error?: string;
  finalUrl?: string;
  redirected: boolean;
}

export interface LinkAuditSummary {
  totalInternal: number;
  uniqueInternal: number;
  totalExternal: number;
  uniqueExternal: number;
  nofollow: number;
  brokenInternal: number;
  brokenExternal: number;
  checked: number;
  skipped: number;
  externalDomains: { domain: string; count: number }[];
  broken: BrokenLinkItem[];
}

export interface AuditImageSummary {
  total: number;
  missingAlt: number;
  emptyAlt: number;
  lazy: number;
  modernFormats: number;
  withDimensions: number;
  byFormat: { format: string; count: number }[];
  samples: {
    src: string;
    alt: string | null;
    format: string;
    lazy: boolean;
    width: string | null;
    height: string | null;
  }[];
}

export interface StructuredDataAudit {
  jsonLdBlocks: number;
  invalidBlocks: number;
  types: string[];
  microdataTypes: string[];
  rdfaTypes: string[];
  errors: string[];
}

export interface RobotsAudit {
  exists: boolean;
  url: string;
  status: number | null;
  sitemaps: string[];
  disallow: string[];
  allow: string[];
  crawlDelay: string | null;
  blocksAll: boolean;
  error?: string;
}

export interface SitemapAudit {
  exists: boolean;
  url: string;
  status: number | null;
  type: 'urlset' | 'sitemapindex' | null;
  urlCount: number;
  childSitemaps: number;
  errors: string[];
}

export interface SecurityAudit {
  https: boolean;
  hsts: boolean;
  csp: boolean;
  xContentTypeOptions: boolean;
  referrerPolicy: boolean;
  frameProtection: boolean;
  serverBanner: string | null;
  mixedContentCount: number;
  formHttpCount: number;
  headers: Record<string, string>;
}

export interface PerformanceSignals {
  ttfbMs: number;
  totalMs: number;
  htmlBytes: number;
  compressedBytes: number;
  compression: string | null;
  cacheControl: string | null;
  server: string | null;
  renderBlockingScripts: number;
  renderBlockingStyles: number;
  imageCount: number;
  externalScriptCount: number;
}

export interface AuditCrawlSummary {
  maxPages: number;
  maxDepth: number;
  pagesDiscovered: number;
  pagesCrawled: number;
  pagesFailed: number;
  redirected: number;
  indexable: number;
  nonIndexable: number;
  duplicateTitles: number;
  duplicateDescriptions: number;
  missingMetadata: number;
}

export interface AuditMeta {
  requestedUrl: string;
  finalUrl: string;
  domain: string;
  scannedAt: string;
  durationMs: number;
  status: number;
  ok: boolean;
  targetKeyword: string | null;
  userAgent: string;
  crawl: AuditCrawlSummary;
}

export interface AuditSummary {
  totalIssues: number;
  critical: number;
  high: number;
  medium: number;
  low: number;
  warnings: number;
  opportunities: number;
  passedChecks: number;
  warningChecks: number;
  failedChecks: number;
  totalChecks: number;
}

export interface AuditMethodology {
  version: string;
  scoreFormula: string;
  categoryWeights: { id: SeoCategoryId; label: string; weight: number }[];
  limitations: string[];
}

export interface AuditResult {
  meta: AuditMeta;
  scores: {
    overall: number | null;
    categories: CategoryScore[];
  };
  summary: AuditSummary;
  issues: AuditIssue[];
  checks: AuditCheckResult[];
  pages: AuditPageSummary[];
  links: LinkAuditSummary;
  images: AuditImageSummary;
  structuredData: StructuredDataAudit;
  robots: RobotsAudit;
  sitemap: SitemapAudit;
  security: SecurityAudit;
  performanceSignals: PerformanceSignals;
  methodology: AuditMethodology;
}

export interface AuditRequestOptions {
  maxPages: number;
  maxDepth: number;
  targetKeyword?: string;
}

export interface KeywordStat {
  keyword: string;
  count: number;
  density: number;
}

export interface PageMetadataReport {
  title: string | null;
  titleLength: number;
  description: string | null;
  descriptionLength: number;
  canonical: string | null;
  canonicalCount: number;
  canonicalMatches: boolean;
  metaRobots: string | null;
  xRobotsTag: string | null;
  indexable: boolean;
  language: string | null;
  viewport: string | null;
  ogTitle: string | null;
  ogDescription: string | null;
  ogImage: string | null;
  ogType: string | null;
  twitterCard: string | null;
  twitterTitle: string | null;
  twitterDescription: string | null;
  twitterImage: string | null;
  favicon: string | null;
  hreflang: { lang: string; href: string }[];
}

export interface PageHeadingsReport {
  h1: string[];
  h2: string[];
  h3: string[];
  h4: string[];
  h5: string[];
  h6: string[];
  order: { level: number; text: string }[];
  counts: Record<string, number>;
}

export interface PageContentReport {
  wordCount: number;
  characterCount: number;
  textHtmlRatio: number;
  paragraphCount: number;
  averageParagraphWords: number;
  sentenceCount: number;
  averageSentenceWords: number;
  readability: {
    score: number;
    label: string;
    explanation: string;
  };
  keywords: KeywordStat[];
  phrases: { phrase: string; count: number }[];
  questions: string[];
  firstParagraphExcerpt: string | null;
}

export interface PageImageReport {
  total: number;
  missingAlt: number;
  emptyAlt: number;
  lazy: number;
  modernFormats: number;
  withDimensions: number;
  byFormat: { format: string; count: number }[];
  items: {
    src: string;
    alt: string | null;
    format: string;
    lazy: boolean;
    width: string | null;
    height: string | null;
  }[];
}

export interface PageLinkReport {
  totalInternal: number;
  totalExternal: number;
  uniqueInternal: number;
  uniqueExternal: number;
  nofollow: number;
  externalDomains: { domain: string; count: number }[];
  items: {
    href: string;
    anchorText: string;
    type: 'internal' | 'external';
    nofollow: boolean;
    rel: string;
  }[];
}

export interface PageUrlReport {
  length: number;
  hasQuery: boolean;
  queryParameters: string[];
  slug: string;
  isSeoFriendly: boolean;
  notes: string[];
}

export interface PageDetail {
  meta: {
    requestedUrl: string;
    finalUrl: string;
    domain: string;
    checkedAt: string;
    status: number;
    statusText: string;
    contentType: string;
    responseTimeMs: number;
    ttfbMs: number;
    htmlBytes: number;
    compressedBytes: number;
    compression: string | null;
    redirects: { from: string; to: string; status: number }[];
    server: string | null;
  };
  metadata: PageMetadataReport;
  headings: PageHeadingsReport;
  content: PageContentReport;
  images: PageImageReport;
  links: PageLinkReport;
  url: PageUrlReport;
  structuredData: StructuredDataAudit & {
    jsonLd: { type: string; valid: boolean; fields: string[] }[];
  };
  security: SecurityAudit;
  serpPreview: {
    title: string;
    url: string;
    description: string;
  };
}

export interface OnPageResult {
  page: PageDetail;
  scores: {
    overall: number | null;
    categories: CategoryScore[];
  };
  checks: AuditCheckResult[];
  issues: AuditIssue[];
  summary: AuditSummary;
}

export interface PageSpeedMetric {
  id: string;
  label: string;
  acronym: string;
  displayValue: string;
  numericValue: number | null;
  score: number | null;
  status: 'fast' | 'average' | 'slow' | 'none';
  meaning: string;
  good: string;
  poor: string;
  source: 'lab' | 'field';
}

export interface PageSpeedFinding {
  id: string;
  title: string;
  description: string;
  score: number | null;
  displayValue: string | null;
  savingsMs: number | null;
  savingsBytes: number | null;
  items: { label: string; value: string; url?: string }[];
}

export interface PageSpeedReport {
  meta: {
    requestedUrl: string;
    finalUrl: string;
    strategy: PageSpeedStrategy;
    fetchedAt: string;
    lighthouseVersion: string | null;
    formFactor: string | null;
    fieldDataAvailable: boolean;
    fieldOverallCategory: string | null;
  };
  scores: {
    performance: number | null;
    accessibility: number | null;
    bestPractices: number | null;
    seo: number | null;
  };
  lab: {
    metrics: PageSpeedMetric[];
    passed: PageSpeedFinding[];
    failed: PageSpeedFinding[];
    opportunities: PageSpeedFinding[];
    diagnostics: PageSpeedFinding[];
  };
  field: {
    metrics: PageSpeedMetric[];
  };
  recommendations: { title: string; description: string; impact: string }[];
  notes: string[];
}

export interface PageSpeedResponse {
  report: PageSpeedReport;
}

export type KeywordSource = 'google-autocomplete' | 'dataforseo' | 'page' | 'derived';

export interface KeywordRow {
  keyword: string;
  searchVolume: number | null;
  difficulty: number | null;
  cpc: number | null;
  competition: number | null;
  competitionLevel: string | null;
  intent: string | null;
  intentSource: 'provider' | 'estimated' | 'unavailable';
  source: KeywordSource;
  trend: number[];
}

export interface KeywordCluster {
  label: string;
  keywords: string[];
}

export interface KeywordResearchResult {
  seed: string;
  location: string;
  language: string;
  checkedAt: string;
  provider: 'DataForSEO' | 'Google Autocomplete';
  metricsAvailable: boolean;
  rows: KeywordRow[];
  questions: string[];
  longTail: string[];
  clusters: KeywordCluster[];
  notes: string[];
  pageInsights?: {
    url: string;
    title: string | null;
    description: string | null;
    topKeywords: KeywordStat[];
    headings: string[];
  };
}

export interface BacklinkRow {
  sourceUrl: string;
  targetUrl: string;
  sourceDomain: string;
  anchorText: string;
  nofollow: boolean;
  linkType: string;
  firstSeen: string | null;
  lastSeen: string | null;
  isBroken: boolean;
  isNew: boolean;
  isLost: boolean;
  pageFromRank: number | null;
}

export interface ProviderMetric {
  id: string;
  label: string;
  value: string | null;
  numericValue: number | null;
  availability: 'available' | 'unavailable';
  provider: string;
  checkedAt: string;
  note?: string;
}

export interface BacklinkResult {
  target: string;
  checkedAt: string;
  provider: string;
  summary: ProviderMetric[];
  anchors: { label: string; count: number; percentage: number }[];
  topDomains: { domain: string; backlinks: number; rank: number | null }[];
  followDistribution: { label: string; count: number; percentage: number }[];
  rows: BacklinkRow[];
  risk: {
    level: 'low' | 'moderate' | 'elevated' | 'unknown';
    signals: { label: string; detail: string; level: 'info' | 'warn' | 'high' }[];
    explanation: string;
  };
  notes: string[];
}

export interface DomainMetric {
  id: string;
  label: string;
  value: string | null;
  numericValue: number | null;
  availability: 'available' | 'unavailable' | 'measured';
  provider: string;
  checkedAt: string;
  note?: string;
}

export interface DomainMetricsResult {
  domain: string;
  checkedAt: string;
  metrics: DomainMetric[];
  providerNotes: string[];
  domainAge?: {
    available: boolean;
    createdDate: string | null;
    updatedDate: string | null;
    expiryDate: string | null;
    registrar: string | null;
    ageInDays: number | null;
    provider: string;
    error?: string;
  };
}

export interface CompetitorDomain {
  url: string;
  domain: string;
  status: number;
  ok: boolean;
  finalUrl: string;
  overallScore: number | null;
  onPageScore: number | null;
  technicalScore: number | null;
  performanceScore: number | null;
  title: string | null;
  titleLength: number;
  metaDescriptionLength: number;
  h1Count: number;
  wordCount: number;
  images: number;
  missingAlt: number;
  internalLinks: number;
  externalLinks: number;
  htmlBytes: number;
  responseTimeMs: number;
  structuredDataTypes: string[];
  indexable: boolean;
  hsts: boolean;
  csp: boolean;
  issues: number;
  strengths: string[];
  weaknesses: string[];
}

export interface CompetitorResult {
  scannedAt: string;
  targetKeyword: string | null;
  domains: CompetitorDomain[];
  notes: string[];
}

export interface LocalAuditResult {
  meta: {
    requestedUrl: string;
    finalUrl: string;
    scannedAt: string;
    status: number;
    ok: boolean;
  };
  business: {
    name: string | null;
    phone: string | null;
    address: string | null;
    city: string | null;
    service: string | null;
  };
  score: number | null;
  checks: AuditCheckResult[];
  issues: AuditIssue[];
  nap: {
    nameFound: boolean | null;
    phoneFound: boolean | null;
    addressFound: boolean | null;
    phoneLinks: number;
    mapEmbed: boolean;
    contactLink: boolean;
    normalizedPhone: string | null;
  };
  schema: {
    types: string[];
    localBusiness: { type: string; fields: string[]; missing: string[] } | null;
  };
  notes: string[];
}

export type TechnicalTool =
  | 'robots'
  | 'sitemap'
  | 'canonical'
  | 'redirects'
  | 'broken-links'
  | 'indexability'
  | 'schema'
  | 'hreflang';

export interface TechnicalSummaryItem {
  label: string;
  value: string;
  status?: SeoStatus;
  hint?: string;
}

export interface TechnicalTable {
  title: string;
  description?: string;
  columns: string[];
  rows: {
    cells: (string | number | null)[];
    status?: SeoStatus;
  }[];
}

export interface TechnicalIssue {
  severity: Severity;
  title: string;
  description: string;
  fix: string;
}

export interface TechnicalResult {
  tool: TechnicalTool;
  target: string;
  checkedAt: string;
  durationMs: number;
  summary: TechnicalSummaryItem[];
  tables: TechnicalTable[];
  blocks: { title: string; language?: string; content: string }[];
  issues: TechnicalIssue[];
  notes: string[];
}

export type UtilityTool =
  | 'status'
  | 'headers'
  | 'dns'
  | 'ssl'
  | 'rdap'
  | 'favicon'
  | 'html'
  | 'metadata'
  | 'images'
  | 'links'
  | 'mobile';

export interface UtilityResult {
  tool: UtilityTool;
  target: string;
  checkedAt: string;
  durationMs: number;
  summary: TechnicalSummaryItem[];
  tables: TechnicalTable[];
  blocks: { title: string; language?: string; content: string }[];
  issues: TechnicalIssue[];
  notes: string[];
}

export interface ProviderFeature {
  label: string;
  configured: boolean;
  note?: string;
}

export interface ProviderStatus {
  pagespeed: {
    integrated: boolean;
    configured: boolean;
    mode: 'api-key' | 'public-quota';
    label: string;
    docsUrl: string;
    note: string;
  };
  googleSuggest: {
    integrated: boolean;
    configured: boolean;
    label: string;
    note: string;
  };
  dataforseo: {
    integrated: boolean;
    configured: boolean;
    label: string;
    features: ProviderFeature[];
    docsUrl: string;
    note: string;
  };
  moz: {
    integrated: boolean;
    configured: boolean;
    label: string;
    metrics: string[];
    note: string;
    docsUrl: string;
  };
  ahrefs: {
    integrated: boolean;
    configured: boolean;
    label: string;
    metrics: string[];
    note: string;
    docsUrl: string;
  };
  semrush: {
    integrated: boolean;
    configured: boolean;
    label: string;
    metrics: string[];
    note: string;
    docsUrl: string;
  };
  searchConsole: {
    integrated: boolean;
    configured: boolean;
    label: string;
    note: string;
  };
}

export interface SavedAuditSummary {
  id: string;
  url: string;
  domain: string;
  scannedAt: string;
  overall: number | null;
  issues: number;
  critical: number;
  pagesCrawled: number;
}

export interface ApiErrorPayload {
  error: {
    code: string;
    message: string;
    detail?: string;
    retryAfterSeconds?: number;
  };
}
