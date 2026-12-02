import type { ParsedPageData } from '@/lib/seogram/parsers/html';
import type { ParsedRobots } from '@/lib/seogram/parsers/robots';
import type {
  AuditImageSummary,
  KeywordStat,
  LinkAuditSummary,
  RobotsAudit,
  SecurityAudit,
  SitemapAudit,
  StructuredDataAudit,
} from '@/types/seogram';

export interface AnalyzedPage {
  requestedUrl: string;
  finalUrl: string;
  status: number;
  statusText: string;
  ok: boolean;
  contentType: string;
  headers: Record<string, string>;
  xRobotsTag: string | null;
  responseTimeMs: number;
  ttfbMs: number;
  htmlBytes: number;
  compressedBytes: number;
  compression: string | null;
  server: string | null;
  redirects: { from: string; to: string; status: number }[];
  depth: number;
  parsed: ParsedPageData;
  indexable: boolean;
  canonical: string | null;
  canonicalMatches: boolean;
  internalLinks: number;
  externalLinks: number;
  nofollowLinks: number;
  missingAlt: number;
  emptyAlt: number;
  lazyImages: number;
  modernImages: number;
  security: SecurityAudit;
  structuredData: StructuredDataAudit;
  readability: number;
  keywords: KeywordStat[];
  duplicateTitle: boolean;
  duplicateDescription: boolean;
  similarContent: boolean;
}

export interface PageCheckOutcome {
  status: 'pass' | 'warn' | 'fail' | 'info';
  value: string;
  detail?: string;
}

export interface PageCheckContext {
  targetKeyword?: string;
  robots: ParsedRobots | null;
}

export interface PageCheckDefinition {
  id: string;
  category:
    | 'technical'
    | 'onPage'
    | 'performance'
    | 'mobile'
    | 'content'
    | 'accessibility'
    | 'security';
  severity: 'critical' | 'high' | 'medium' | 'low' | 'info';
  label: string;
  description: string;
  whyItMatters: string;
  howToFix: string;
  example?: string;
  scored?: boolean;
  evaluate: (page: AnalyzedPage, context: PageCheckContext) => PageCheckOutcome;
}

export interface SiteCheckContext {
  pages: AnalyzedPage[];
  homepage: AnalyzedPage | null;
  robots: RobotsAudit;
  robotsParsed: ParsedRobots | null;
  sitemap: SitemapAudit;
  links: LinkAuditSummary;
  images: AuditImageSummary;
  duplicateTitles: { value: string; urls: string[] }[];
  duplicateDescriptions: { value: string; urls: string[] }[];
  duplicateContentGroups: string[][];
  pagesFailed: number;
  pagesDiscovered: number;
}

export interface SiteCheckDefinition {
  id: string;
  category:
    | 'technical'
    | 'onPage'
    | 'performance'
    | 'mobile'
    | 'content'
    | 'accessibility'
    | 'security';
  severity: 'critical' | 'high' | 'medium' | 'low' | 'info';
  label: string;
  description: string;
  whyItMatters: string;
  howToFix: string;
  example?: string;
  scored?: boolean;
  evaluate: (context: SiteCheckContext) => PageCheckOutcome & { affectedUrls?: string[] };
}
