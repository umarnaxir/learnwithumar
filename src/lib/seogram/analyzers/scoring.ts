import type {
  AuditCheckResult,
  AuditIssue,
  AuditMethodology,
  AuditSummary,
  CategoryScore,
  SeoCategoryId,
  Severity,
} from '@/types/seogram';
import { PAGE_CHECKS, SITE_CHECKS } from './checks';
import type {
  AnalyzedPage,
  PageCheckContext,
  PageCheckOutcome,
  SiteCheckContext,
} from './types';

export const CATEGORY_CONFIG: { id: SeoCategoryId; label: string; weight: number }[] = [
  { id: 'technical', label: 'Technical SEO', weight: 25 },
  { id: 'onPage', label: 'On-Page SEO', weight: 20 },
  { id: 'performance', label: 'Performance signals', weight: 15 },
  { id: 'mobile', label: 'Mobile readiness', weight: 10 },
  { id: 'content', label: 'Content SEO', weight: 15 },
  { id: 'accessibility', label: 'Accessibility', weight: 10 },
  { id: 'security', label: 'Security', weight: 5 },
];

const SEVERITY_WEIGHT: Record<Severity, number> = {
  critical: 5,
  high: 3,
  medium: 2,
  low: 1,
  info: 0,
};

export function outcomeScore(status: PageCheckOutcome['status']): number {
  if (status === 'pass') return 1;
  if (status === 'warn') return 0.6;
  return 0;
}

function pathLabel(url: string): string {
  try {
    const parsed = new URL(url);
    return `${parsed.pathname}${parsed.search}`;
  } catch {
    return url;
  }
}

export function aggregatePageChecks(
  pages: AnalyzedPage[],
  context: PageCheckContext
): AuditCheckResult[] {
  return PAGE_CHECKS.map((definition) => {
    const outcomes = pages.map((page) => ({
      page,
      outcome: definition.evaluate(page, context),
    }));
    const applicable = outcomes.filter(({ outcome }) => outcome.status !== 'info');
    const passed = applicable.filter(({ outcome }) => outcome.status === 'pass');
    const warned = applicable.filter(({ outcome }) => outcome.status === 'warn');
    const failed = applicable.filter(({ outcome }) => outcome.status === 'fail');
    const notApplicable = outcomes.length - applicable.length;
    const score =
      applicable.length > 0
        ? Math.round(
            (applicable.reduce((total, { outcome }) => total + outcomeScore(outcome.status), 0) /
              applicable.length) *
              1000
          ) / 1000
        : 0;

    let status: AuditCheckResult['status'] = 'info';
    if (failed.length > 0) status = 'fail';
    else if (warned.length > 0) status = 'warn';
    else if (passed.length > 0) status = 'pass';

    const scored = definition.scored !== false && applicable.length > 0;

    let value = 'Not applicable to this scan';
    let detail: string | undefined;
    const affected = [...failed, ...warned];
    if (pages.length === 1) {
      value = outcomes[0]?.outcome.value ?? value;
      detail = outcomes[0]?.outcome.detail;
    } else if (applicable.length === 0) {
      value = 'Not applicable to the crawled pages';
    } else if (failed.length > 0) {
      value = `${failed.length} of ${pages.length} pages failed`;
      detail = affected
        .slice(0, 5)
        .map(({ page, outcome }) => `${pathLabel(page.finalUrl)} — ${outcome.value}`)
        .join('; ');
    } else if (warned.length > 0) {
      value = `${warned.length} of ${pages.length} pages need attention`;
      detail = affected
        .slice(0, 5)
        .map(({ page, outcome }) => `${pathLabel(page.finalUrl)} — ${outcome.value}`)
        .join('; ');
    } else {
      value = `Passed on ${passed.length} page${passed.length === 1 ? '' : 's'}`;
    }

    return {
      id: definition.id,
      category: definition.category,
      severity: definition.severity,
      label: definition.label,
      description: definition.description,
      whyItMatters: definition.whyItMatters,
      howToFix: definition.howToFix,
      example: definition.example,
      status,
      value,
      detail,
      affectedPages: affected.map(({ page }) => page.finalUrl),
      passedPages: passed.length,
      warnedPages: warned.length,
      failedPages: failed.length,
      notApplicablePages: notApplicable,
      totalPages: pages.length,
      score,
      scored,
    };
  });
}

export function aggregateSiteChecks(context: SiteCheckContext): AuditCheckResult[] {
  return SITE_CHECKS.map((definition) => {
    const outcome = definition.evaluate(context);
    const scored = definition.scored !== false && outcome.status !== 'info';
    return {
      id: definition.id,
      category: definition.category,
      severity: definition.severity,
      label: definition.label,
      description: definition.description,
      whyItMatters: definition.whyItMatters,
      howToFix: definition.howToFix,
      example: definition.example,
      status: outcome.status,
      value: outcome.value,
      detail: outcome.detail,
      affectedPages: outcome.affectedUrls ?? [],
      passedPages: outcome.status === 'pass' ? 1 : 0,
      warnedPages: outcome.status === 'warn' ? 1 : 0,
      failedPages: outcome.status === 'fail' ? 1 : 0,
      notApplicablePages: outcome.status === 'info' ? 1 : 0,
      totalPages: 1,
      score: outcomeScore(outcome.status),
      scored,
    };
  });
}

export function buildIssues(checks: AuditCheckResult[]): AuditIssue[] {
  return checks
    .filter((check) => check.scored && (check.status === 'fail' || check.status === 'warn'))
    .map((check) => ({
      id: `issue-${check.id}`,
      checkId: check.id,
      category: check.category,
      severity: check.severity,
      status: check.status === 'fail' ? 'fail' : 'warn',
      title: check.label,
      description: check.description,
      whyItMatters: check.whyItMatters,
      howToFix: check.howToFix,
      example: check.example,
      value: check.value,
      detail: check.detail,
      affectedPages: check.affectedPages,
    }));
}

export function buildCategoryScores(checks: AuditCheckResult[]): CategoryScore[] {
  return CATEGORY_CONFIG.map((category) => {
    const categoryChecks = checks.filter((check) => check.category === category.id && check.scored);
    const weightTotal = categoryChecks.reduce(
      (total, check) => total + (SEVERITY_WEIGHT[check.severity] || 1),
      0
    );
    const weighted = categoryChecks.reduce(
      (total, check) => total + check.score * (SEVERITY_WEIGHT[check.severity] || 1),
      0
    );
    return {
      id: category.id,
      label: category.label,
      weight: category.weight,
      score: weightTotal > 0 ? Math.round((weighted / weightTotal) * 100) : null,
      passed: categoryChecks.filter((check) => check.status === 'pass').length,
      warnings: categoryChecks.filter((check) => check.status === 'warn').length,
      failed: categoryChecks.filter((check) => check.status === 'fail').length,
      totalChecks: categoryChecks.length,
    };
  });
}

export function overallScore(categories: CategoryScore[]): number | null {
  const available = categories.filter((category) => category.score !== null);
  if (available.length === 0) return null;
  const weight = available.reduce((total, category) => total + category.weight, 0);
  const weighted = available.reduce(
    (total, category) => total + (category.score as number) * category.weight,
    0
  );
  return Math.round(weighted / weight);
}

export function buildSummary(checks: AuditCheckResult[], issues: AuditIssue[]): AuditSummary {
  const scoredChecks = checks.filter((check) => check.scored);
  const failedIssues = issues.filter((issue) => issue.status === 'fail');
  const warningCount = issues.filter((issue) => issue.status === 'warn').length;
  return {
    totalIssues: issues.length,
    critical: failedIssues.filter((issue) => issue.severity === 'critical').length,
    high: failedIssues.filter((issue) => issue.severity === 'high').length,
    medium: failedIssues.filter((issue) => issue.severity === 'medium').length,
    low: failedIssues.filter((issue) => issue.severity === 'low').length,
    warnings: warningCount,
    opportunities:
      warningCount + failedIssues.filter((issue) => issue.severity === 'low').length,
    passedChecks: scoredChecks.filter((check) => check.status === 'pass').length,
    warningChecks: scoredChecks.filter((check) => check.status === 'warn').length,
    failedChecks: scoredChecks.filter((check) => check.status === 'fail').length,
    totalChecks: scoredChecks.length,
  };
}

export function buildMethodology(): AuditMethodology {
  return {
    version: '1.0',
    scoreFormula:
      'Each scored check receives 1.0 for a pass, 0.6 for a warning, and 0 for a failure. Page-level checks are averaged across crawled pages. Category scores are weighted averages using check severity (critical 5, high 3, medium 2, low 1). The overall score is a weighted average of the seven category scores using the weights below.',
    categoryWeights: CATEGORY_CONFIG.map((category) => ({
      id: category.id,
      label: category.label,
      weight: category.weight,
    })),
    limitations: [
      'Scores are derived only from the checks listed in this report. They are a diagnostic tool, not a prediction of Google rankings.',
      'Performance signals are measured from a single crawl request (TTFB, HTML size, compression, render-blocking markup). Core Web Vitals require the separate Google PageSpeed analysis.',
      'Domain Authority, Page Authority, Spam Score, Domain Rating, organic traffic, and backlink indexes are proprietary provider datasets. They are never estimated or fabricated here.',
      'Link checking uses a limited sample of internal and external links. 401, 403, and 429 responses are treated as blocked, not confirmed broken.',
      'Mobile readiness here covers static HTML signals. Use PageSpeed mobile analysis for runtime rendering and interaction metrics.',
    ],
  };
}

export function buildPageScoreForPage(page: AnalyzedPage, context: PageCheckContext): {
  score: number | null;
  issues: number;
} {
  const checks = PAGE_CHECKS.map((definition) => ({
    definition,
    outcome: definition.evaluate(page, context),
  })).filter(({ definition, outcome }) => definition.scored !== false && outcome.status !== 'info');
  if (checks.length === 0) return { score: null, issues: 0 };
  const totalWeight = checks.reduce(
    (total, { definition }) => total + (SEVERITY_WEIGHT[definition.severity] || 1),
    0
  );
  const weighted = checks.reduce(
    (total, { definition, outcome }) =>
      total + outcomeScore(outcome.status) * (SEVERITY_WEIGHT[definition.severity] || 1),
    0
  );
  return {
    score: totalWeight ? Math.round((weighted / totalWeight) * 100) : null,
    issues: checks.filter(({ outcome }) => outcome.status === 'fail' || outcome.status === 'warn').length,
  };
}

export function categoryLabel(id: SeoCategoryId): string {
  return CATEGORY_CONFIG.find((category) => category.id === id)?.label ?? id;
}
