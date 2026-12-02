import { runOnPageAudit } from '@/lib/seogram/audit/crawl';
import { cacheKey, getOrSetCached } from '@/lib/seogram/security/cache';
import { withConcurrency } from '@/lib/seogram/security/concurrency';
import { SeoGramError } from '@/lib/seogram/security/errors';
import { normalizeTargetUrl } from '@/lib/seogram/security/url';
import type { CompetitorDomain, CompetitorResult } from '@/types/seogram';

export async function runCompetitorAnalysis(input: {
  domains: string[];
  targetKeyword?: string;
}): Promise<CompetitorResult> {
  const domains = [...new Set(input.domains.map((domain) => domain.trim()).filter(Boolean))];
  if (domains.length < 2) {
    throw new SeoGramError('INVALID_INPUT', 'Enter at least two domains to compare.', 400);
  }
  if (domains.length > 4) {
    throw new SeoGramError('INVALID_INPUT', 'Compare up to four domains at a time to stay within responsible crawl limits.', 400);
  }
  const normalized = domains.map((domain) => normalizeTargetUrl(domain).toString());
  const key = cacheKey('competitors', normalized.join(','), input.targetKeyword ?? '');
  return getOrSetCached(key, 10 * 60_000, async () => {
    const settled = await Promise.allSettled(
      normalized.map((url) =>
        withConcurrency('seogram-competitors', 2, () =>
          runOnPageAudit({ url, targetKeyword: input.targetKeyword })
        )
      )
    );

    const results: CompetitorDomain[] = [];
    const notes: string[] = [
      'This comparison uses only signals SEOGram can measure by crawling each homepage: metadata, headings, links, content depth, performance signals, and security headers.',
      'It does not estimate organic traffic, keyword rankings, Domain Authority, Domain Rating, or backlink counts. Those are proprietary provider datasets and are never fabricated.',
      'Each domain is sampled from its homepage. A full site can differ substantially from the homepage.',
    ];

    settled.forEach((outcome, index) => {
      const requested = normalized[index] ?? domains[index] ?? '';
      if (outcome.status === 'rejected') {
        const error = outcome.reason;
        notes.push(
          `${requested} could not be analyzed: ${
            error instanceof Error ? error.message : 'unknown error'
          }.`
        );
        return;
      }
      const result = outcome.value;
      const page = result.page;
      const failedChecks = result.checks.filter((check) => check.status === 'fail');
      const warnedChecks = result.checks.filter((check) => check.status === 'warn');
      const passedChecks = result.checks.filter((check) => check.status === 'pass');
      const category = (id: string) => result.scores.categories.find((entry) => entry.id === id)?.score ?? null;
      const strengths = passedChecks.slice(0, 4).map((check) => check.label);
      const weaknesses = [...failedChecks, ...warnedChecks].slice(0, 5).map((check) => check.label);
      results.push({
        url: requested,
        domain: page.meta.domain,
        status: page.meta.status,
        ok: page.meta.status >= 200 && page.meta.status < 300,
        finalUrl: page.meta.finalUrl,
        overallScore: result.scores.overall,
        onPageScore: category('onPage'),
        technicalScore: category('technical'),
        performanceScore: category('performance'),
        title: page.metadata.title,
        titleLength: page.metadata.titleLength,
        metaDescriptionLength: page.metadata.descriptionLength,
        h1Count: page.headings.counts.h1 ?? 0,
        wordCount: page.content.wordCount,
        images: page.images.total,
        missingAlt: page.images.missingAlt,
        internalLinks: page.links.totalInternal,
        externalLinks: page.links.totalExternal,
        htmlBytes: page.meta.htmlBytes,
        responseTimeMs: page.meta.responseTimeMs,
        structuredDataTypes: page.structuredData.types,
        indexable: page.metadata.indexable,
        hsts: page.security.hsts,
        csp: page.security.csp,
        issues: result.issues.length,
        strengths,
        weaknesses,
      });
    });

    if (results.length === 0) {
      throw new SeoGramError('FETCH_FAILED', 'None of the supplied domains could be analyzed.', 502);
    }

    return {
      scannedAt: new Date().toISOString(),
      targetKeyword: input.targetKeyword?.trim() || null,
      domains: results.sort((a, b) => (b.overallScore ?? -1) - (a.overallScore ?? -1)),
      notes,
    };
  });
}
