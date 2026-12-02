'use client';

import React, { useMemo, useState } from 'react';
import { AlertTriangle, ArrowRight, Download, Gauge, Layers, Search, ShieldAlert, Sparkles } from 'lucide-react';
import type { AuditResult, CategoryScore } from '@/types/seogram';
import { ApiClientError, postSeoGram, toCsv } from '@/lib/seogram/client/api';
import { formatBytes, formatMs, formatNumber } from '@/lib/seogram/utils/text';
import { saveAuditResult } from '@/lib/seogram/client/storage';
import { Container } from '@/components/ui/primitives';
import {
  CategoryScores,
  ChecksList,
  Chip,
  ErrorBox,
  Field,
  GhostButton,
  Grid,
  Hint,
  Input,
  IssuesList,
  Label,
  LearnPanel,
  Panel,
  PanelDescription,
  PanelHeader,
  PanelTitle,
  ReportActions,
  ScoreRing,
  Select,
  SpinnerText,
  StatTile,
  StatusPill,
  SubmitButton,
  Tabs,
  ToolHero,
  ToolPage,
} from '@/components/seogram/ui';

type TabId = 'issues' | 'checks' | 'pages' | 'links' | 'signals' | 'method';

const TABS: { id: TabId; label: string }[] = [
  { id: 'issues', label: 'Issues' },
  { id: 'checks', label: 'All checks' },
  { id: 'pages', label: 'Crawled pages' },
  { id: 'links', label: 'Links & images' },
  { id: 'signals', label: 'Crawl & security' },
  { id: 'method', label: 'Methodology' },
];

function auditCsv(result: AuditResult): string {
  return toCsv([
    ['URL', 'Status', 'Title length', 'Description length', 'H1 count', 'Words', 'Images', 'Missing alt', 'Internal links', 'External links', 'Indexable', 'Response ms', 'Overall score', 'Issues'],
    ...result.pages.map((page) => [
      page.url,
      page.status,
      page.titleLength,
      page.metaDescriptionLength,
      page.h1Count,
      page.wordCount,
      page.images,
      page.missingAlt,
      page.internalLinks,
      page.externalLinks,
      page.indexable ? 'yes' : 'no',
      page.responseTimeMs,
      page.overallScore ?? '',
      page.issues,
    ]),
  ]);
}

function issuesCsv(result: AuditResult): string {
  return toCsv([
    ['Severity', 'Status', 'Category', 'Title', 'Value', 'Affected pages', 'How to fix'],
    ...result.issues.map((issue) => [
      issue.severity,
      issue.status,
      issue.category,
      issue.title,
      issue.value,
      issue.affectedPages.join(' | '),
      issue.howToFix,
    ]),
  ]);
}

export function AuditClient() {
  const [url, setUrl] = useState('');
  const [keyword, setKeyword] = useState('');
  const [maxPages, setMaxPages] = useState('5');
  const [maxDepth, setMaxDepth] = useState('1');
  const [result, setResult] = useState<AuditResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<ApiClientError | null>(null);
  const [tab, setTab] = useState<TabId>('issues');
  const [saved, setSaved] = useState(false);

  async function runAudit(event: React.FormEvent) {
    event.preventDefault();
    if (!url.trim()) {
      setError(new ApiClientError('Enter a website URL to audit.', 'INVALID_INPUT'));
      return;
    }
    setLoading(true);
    setError(null);
    setSaved(false);
    try {
      const response = await postSeoGram<AuditResult>('audit', {
        url: url.trim(),
        targetKeyword: keyword.trim() || undefined,
        maxPages: Number(maxPages),
        maxDepth: Number(maxDepth),
      });
      setResult(response);
      setTab('issues');
      saveAuditResult(response);
      setSaved(true);
    } catch (caught) {
      setError(caught instanceof ApiClientError ? caught : new ApiClientError('The audit failed unexpectedly.'));
      setResult(null);
    } finally {
      setLoading(false);
    }
  }

  const sortedCategories = useMemo<CategoryScore[]>(
    () => result?.scores.categories ?? [],
    [result]
  );

  return (
    <ToolPage>
      <Container>
        <ToolHero
          title="Website audit"
          lead="Crawl a real website, measure page-level and site-level signals, and get an explainable score. Every failed check tells you why it matters and how to fix it."
          chips={['Free, no account', 'Crawl up to 10 pages', 'Explainable score', 'Print-ready report']}
        />

        <Panel>
          <form onSubmit={runAudit}>
            <Grid $min="180px">
              <Field style={{ gridColumn: '1 / -1' }}>
                <Label htmlFor="audit-url">Website URL</Label>
                <Input
                  id="audit-url"
                  value={url}
                  onChange={(event) => setUrl(event.target.value)}
                  placeholder="https://example.com"
                  type="url"
                  autoComplete="url"
                  required
                />
                <Hint>Enter the homepage or a key landing page. SEOGram crawls same-host pages only.</Hint>
              </Field>
              <Field>
                <Label htmlFor="audit-pages">Pages to crawl</Label>
                <Select id="audit-pages" value={maxPages} onChange={(event) => setMaxPages(event.target.value)}>
                  <option value="3">3 pages (fast)</option>
                  <option value="5">5 pages (recommended)</option>
                  <option value="8">8 pages</option>
                  <option value="10">10 pages (maximum)</option>
                </Select>
              </Field>
              <Field>
                <Label htmlFor="audit-depth">Crawl depth</Label>
                <Select id="audit-depth" value={maxDepth} onChange={(event) => setMaxDepth(event.target.value)}>
                  <option value="0">Homepage only</option>
                  <option value="1">Homepage + links</option>
                  <option value="2">Two levels deep</option>
                </Select>
              </Field>
              <Field>
                <Label htmlFor="audit-keyword">Target keyword (optional)</Label>
                <Input
                  id="audit-keyword"
                  value={keyword}
                  onChange={(event) => setKeyword(event.target.value)}
                  placeholder="e.g. technical seo services"
                  maxLength={120}
                />
                <Hint>Adds keyword placement checks for the homepage.</Hint>
              </Field>
              <Field style={{ justifyContent: 'flex-end' }}>
                <SubmitButton type="submit" disabled={loading}>
                  {loading ? 'Crawling site…' : 'Run free audit'}
                  <ArrowRight size={14} />
                </SubmitButton>
              </Field>
            </Grid>
          </form>
        </Panel>

        <div style={{ height: 18 }} />

        {error ? (
          <ErrorBox role="alert">
            <AlertTriangle size={16} style={{ flexShrink: 0, marginTop: 1 }} />
            <div>
              <strong>{error.message}</strong>
              {error.detail ? <span>{error.detail}</span> : null}
              {error.retryAfterSeconds ? <div><code>Try again in {error.retryAfterSeconds} seconds.</code></div> : null}
            </div>
          </ErrorBox>
        ) : null}

        {loading ? <SpinnerText>Fetching robots.txt, sitemap, homepage, and linked pages. A 5-page audit usually takes 10–30 seconds.</SpinnerText> : null}

        {result ? (
          <>
            <Panel>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 24, alignItems: 'flex-start', justifyContent: 'space-between' }}>
                <div style={{ display: 'flex', gap: 22, alignItems: 'center', flexWrap: 'wrap' }}>
                  <ScoreRing score={result.scores.overall} label="Overall" />
                  <div style={{ minWidth: 220 }}>
                    <div style={{ fontSize: 10, fontWeight: 700, letterSpacing: '0.08em', textTransform: 'uppercase', color: 'var(--seogram-muted)', marginBottom: 6 }}>
                      Audited site
                    </div>
                    <div style={{ fontSize: 16, fontWeight: 650, letterSpacing: '-0.02em', overflowWrap: 'anywhere' }}>
                      {result.meta.domain}
                    </div>
                    <div style={{ fontSize: 11.5, color: 'var(--seogram-secondary)', marginTop: 3, overflowWrap: 'anywhere' }}>
                      {result.meta.finalUrl}
                    </div>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 10 }}>
                      <Chip $tone="success">Real crawl</Chip>
                      <Chip>{result.meta.crawl.pagesCrawled} page{result.meta.crawl.pagesCrawled === 1 ? '' : 's'}</Chip>
                      <Chip>{formatMs(result.meta.durationMs)}</Chip>
                      {result.meta.targetKeyword ? <Chip>Keyword: {result.meta.targetKeyword}</Chip> : null}
                      {saved ? <Chip $tone="success">Saved to reports</Chip> : null}
                    </div>
                  </div>
                </div>
                <ReportActions
                  filename={`seogram-audit-${result.meta.domain}.json`}
                  content={JSON.stringify(result, null, 2)}
                  json={result}
                  csv={auditCsv(result)}
                  mimeType="application/json"
                />
              </div>

              <div style={{ height: 18 }} />
              <Grid $min="150px">
                <StatTile>
                  <div className="label">Total issues</div>
                  <div className="value">{formatNumber(result.summary.totalIssues)}</div>
                  <div className="hint">{result.summary.critical} critical · {result.summary.high} high</div>
                </StatTile>
                <StatTile>
                  <div className="label">Checks passed</div>
                  <div className="value">{result.summary.passedChecks}/{result.summary.totalChecks}</div>
                  <div className="hint">{result.summary.warningChecks} warnings · {result.summary.failedChecks} failed</div>
                </StatTile>
                <StatTile>
                  <div className="label">Indexable pages</div>
                  <div className="value">{result.meta.crawl.indexable}</div>
                  <div className="hint">{result.meta.crawl.nonIndexable} non-indexable in the sample</div>
                </StatTile>
                <StatTile>
                  <div className="label">Broken links</div>
                  <div className="value">{result.links.brokenInternal + result.links.brokenExternal}</div>
                  <div className="hint">{result.links.checked} links checked</div>
                </StatTile>
                <StatTile>
                  <div className="label">TTFB</div>
                  <div className="value">{formatMs(result.performanceSignals.ttfbMs)}</div>
                  <div className="hint">HTML {formatBytes(result.performanceSignals.htmlBytes)}</div>
                </StatTile>
              </Grid>
            </Panel>

            <div style={{ height: 14 }} />
            <Panel>
              <PanelHeader>
                <div>
                  <PanelTitle>Category scores</PanelTitle>
                  <PanelDescription>
                    Scores combine only measurable checks. Category weights are shown in the methodology tab.
                    Provider-only metrics such as Domain Authority are not part of this score.
                  </PanelDescription>
                </div>
              </PanelHeader>
              <CategoryScores categories={sortedCategories} />
            </Panel>

            <div style={{ height: 14 }} />
            <Tabs items={TABS} active={tab} onChange={setTab} />

            {tab === 'issues' ? (
              <Panel>
                <PanelHeader>
                  <div>
                    <PanelTitle>Prioritised issues</PanelTitle>
                    <PanelDescription>Open each issue for the evidence, the reason it matters, and a concrete fix.</PanelDescription>
                  </div>
                  <GhostButton type="button" onClick={() => downloadCsv(`seogram-issues-${result.meta.domain}.csv`, issuesCsv(result))}>
                    <Download size={13} /> Issues CSV
                  </GhostButton>
                </PanelHeader>
                <IssuesList issues={result.issues} limit={50} />
              </Panel>
            ) : null}

            {tab === 'checks' ? (
              <Panel>
                <PanelHeader>
                  <div>
                    <PanelTitle>Every scored check</PanelTitle>
                    <PanelDescription>Filter by result. Checks marked not scored are informational and excluded from the score.</PanelDescription>
                  </div>
                </PanelHeader>
                <ChecksList checks={result.checks} />
              </Panel>
            ) : null}

            {tab === 'pages' ? (
              <Panel $flush>
                <div style={{ padding: '18px 18px 0' }}>
                  <PanelHeader>
                    <div>
                      <PanelTitle>Crawled pages</PanelTitle>
                      <PanelDescription>
                        {result.meta.crawl.pagesCrawled} of {result.meta.crawl.pagesDiscovered} discovered pages were analysed. Depth {result.meta.crawl.maxDepth}, limit {result.meta.crawl.maxPages}.
                      </PanelDescription>
                    </div>
                  </PanelHeader>
                </div>
                <div style={{ overflowX: 'auto' }}>
                  <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 11.5, minWidth: 880 }}>
                    <thead>
                      <tr>
                        {['Page', 'Status', 'Title', 'H1', 'Words', 'Images / alt', 'Links', 'Indexable', 'Score'].map((heading) => (
                          <th key={heading} style={tableHeadStyle}>{heading}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {result.pages.map((page) => (
                        <tr key={page.url} style={{ verticalAlign: 'top' }}>
                          <td style={tableCellStyle}>
                            <div style={{ fontWeight: 600, overflowWrap: 'anywhere' }}>{page.title || '(no title)'}</div>
                            <div style={{ color: 'var(--seogram-muted)', fontSize: 10.5, overflowWrap: 'anywhere' }}>{page.finalUrl}</div>
                          </td>
                          <td style={tableCellStyle}><StatusPill $status={page.ok ? 'pass' : 'fail'}>{page.status}</StatusPill></td>
                          <td style={tableCellStyle}>{page.titleLength} chars</td>
                          <td style={tableCellStyle}>{page.h1Count}</td>
                          <td style={tableCellStyle}>{formatNumber(page.wordCount)}</td>
                          <td style={tableCellStyle}>{page.images} / {page.images - page.missingAlt}</td>
                          <td style={tableCellStyle}>{page.internalLinks} int · {page.externalLinks} ext</td>
                          <td style={tableCellStyle}><StatusPill $status={page.indexable ? 'pass' : 'warn'}>{page.indexable ? 'yes' : 'no'}</StatusPill></td>
                          <td style={tableCellStyle}>{page.overallScore ?? '—'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </Panel>
            ) : null}

            {tab === 'links' ? (
              <Grid $min="260px">
                <Panel>
                  <PanelHeader><div><PanelTitle>Link profile</PanelTitle><PanelDescription>From the initial HTML of crawled pages.</PanelDescription></div></PanelHeader>
                  <SummaryLine label="Internal links" value={`${result.links.totalInternal} total · ${result.links.uniqueInternal} unique`} />
                  <SummaryLine label="External links" value={`${result.links.totalExternal} total · ${result.links.uniqueExternal} unique`} />
                  <SummaryLine label="Nofollow / sponsored" value={String(result.links.nofollow)} />
                  <SummaryLine label="Broken internal" value={String(result.links.brokenInternal)} tone={result.links.brokenInternal ? 'fail' : 'pass'} />
                  <SummaryLine label="Broken external" value={String(result.links.brokenExternal)} tone={result.links.brokenExternal ? 'warn' : 'pass'} />
                  <SummaryLine label="Links checked" value={`${result.links.checked} checked · ${result.links.skipped} skipped`} />
                  {result.links.externalDomains.length ? (
                    <div style={{ marginTop: 12 }}>
                      <div style={miniHeading}>Most-linked external domains</div>
                      {result.links.externalDomains.slice(0, 8).map((domain) => (
                        <SummaryLine key={domain.domain} label={domain.domain} value={String(domain.count)} />
                      ))}
                    </div>
                  ) : null}
                  {result.links.broken.length ? (
                    <div style={{ marginTop: 12 }}>
                      <div style={miniHeading}>Broken or blocked links</div>
                      {result.links.broken.slice(0, 8).map((link) => (
                        <div key={`${link.sourceUrl}-${link.url}`} style={{ fontSize: 11, lineHeight: 1.6, marginBottom: 6, overflowWrap: 'anywhere' }}>
                          <StatusPill $status="fail">{link.status ?? 'error'}</StatusPill>{' '}
                          {link.url}
                        </div>
                      ))}
                    </div>
                  ) : null}
                </Panel>
                <Panel>
                  <PanelHeader><div><PanelTitle>Image accessibility</PanelTitle><PanelDescription>Alt coverage and modern format usage across the crawl.</PanelDescription></div></PanelHeader>
                  <SummaryLine label="Images" value={String(result.images.total)} />
                  <SummaryLine label="Missing alt" value={String(result.images.missingAlt)} tone={result.images.missingAlt ? 'fail' : 'pass'} />
                  <SummaryLine label="Empty alt (decorative)" value={String(result.images.emptyAlt)} />
                  <SummaryLine label="Lazy loaded" value={String(result.images.lazy)} />
                  <SummaryLine label="WebP / AVIF" value={String(result.images.modernFormats)} />
                  <SummaryLine label="Declared dimensions" value={String(result.images.withDimensions)} />
                  {result.images.byFormat.length ? (
                    <div style={{ marginTop: 12 }}>
                      <div style={miniHeading}>Formats</div>
                      {result.images.byFormat.map((format) => (
                        <SummaryLine key={format.format} label={format.format} value={String(format.count)} />
                      ))}
                    </div>
                  ) : null}
                </Panel>
              </Grid>
            ) : null}

            {tab === 'signals' ? (
              <Grid $min="260px">
                <Panel>
                  <PanelHeader><div><PanelTitle>Crawl controls</PanelTitle><PanelDescription>robots.txt and XML sitemap discovery.</PanelDescription></div></PanelHeader>
                  <SummaryLine label="robots.txt" value={result.robots.exists ? `${result.robots.status} · ${result.robots.blocksAll ? 'blocks all crawling' : 'crawl allowed'}` : 'Not found'} tone={result.robots.exists && !result.robots.blocksAll ? 'pass' : 'warn'} />
                  <SummaryLine label="Sitemaps declared" value={String(result.robots.sitemaps.length)} />
                  <SummaryLine label="Sitemap" value={result.sitemap.exists ? `${result.sitemap.type} · ${result.sitemap.urlCount} URLs` : 'Not found'} tone={result.sitemap.exists ? 'pass' : 'warn'} />
                  <SummaryLine label="Sitemap errors" value={String(result.sitemap.errors.length)} tone={result.sitemap.errors.length ? 'fail' : 'pass'} />
                  <SummaryLine label="Pages failed" value={String(result.meta.crawl.pagesFailed)} tone={result.meta.crawl.pagesFailed ? 'warn' : 'pass'} />
                  <SummaryLine label="Duplicate titles" value={String(result.meta.crawl.duplicateTitles)} tone={result.meta.crawl.duplicateTitles ? 'warn' : 'pass'} />
                  <SummaryLine label="Duplicate descriptions" value={String(result.meta.crawl.duplicateDescriptions)} tone={result.meta.crawl.duplicateDescriptions ? 'warn' : 'pass'} />
                  {result.robots.error ? <Hint style={{ display: 'block', marginTop: 8 }}>{result.robots.error}</Hint> : null}
                </Panel>
                <Panel>
                  <PanelHeader><div><PanelTitle>Security headers</PanelTitle><PanelDescription>Presence on the homepage response.</PanelDescription></div></PanelHeader>
                  <SummaryLine label="HTTPS" value={result.security.https ? 'Enabled' : 'Not detected'} tone={result.security.https ? 'pass' : 'fail'} />
                  <SummaryLine label="HSTS" value={result.security.hsts ? 'Enabled' : 'Not set'} tone={result.security.hsts ? 'pass' : 'warn'} />
                  <SummaryLine label="Content-Security-Policy" value={result.security.csp ? 'Present' : 'Not set'} tone={result.security.csp ? 'pass' : 'warn'} />
                  <SummaryLine label="X-Content-Type-Options" value={result.security.xContentTypeOptions ? 'Present' : 'Not set'} />
                  <SummaryLine label="Referrer-Policy" value={result.security.referrerPolicy ? 'Present' : 'Not set'} />
                  <SummaryLine label="Frame protection" value={result.security.frameProtection ? 'Present' : 'Not set'} />
                  <SummaryLine label="Mixed content" value={String(result.security.mixedContentCount)} tone={result.security.mixedContentCount ? 'warn' : 'pass'} />
                  <SummaryLine label="HTTP forms" value={String(result.security.formHttpCount)} tone={result.security.formHttpCount ? 'warn' : 'pass'} />
                </Panel>
                <Panel>
                  <PanelHeader><div><PanelTitle>Structured data</PanelTitle><PanelDescription>JSON-LD, microdata, and RDFa detected in the crawl.</PanelDescription></div></PanelHeader>
                  <SummaryLine label="JSON-LD blocks" value={String(result.structuredData.jsonLdBlocks)} />
                  <SummaryLine label="Invalid JSON-LD" value={String(result.structuredData.invalidBlocks)} tone={result.structuredData.invalidBlocks ? 'fail' : 'pass'} />
                  <SummaryLine label="Types" value={result.structuredData.types.join(', ') || 'None'} />
                  {result.structuredData.errors.length ? (
                    <div style={{ marginTop: 10 }}>
                      {result.structuredData.errors.slice(0, 5).map((message) => (
                        <div key={message} style={{ fontSize: 11, color: 'var(--seogram-danger)', marginBottom: 4 }}>{message}</div>
                      ))}
                    </div>
                  ) : null}
                </Panel>
              </Grid>
            ) : null}

            {tab === 'method' ? (
              <Grid $min="300px">
                <Panel>
                  <PanelHeader><div><PanelTitle>How this score is calculated</PanelTitle><PanelDescription>{result.methodology.scoreFormula}</PanelDescription></div></PanelHeader>
                  {result.methodology.categoryWeights.map((weight) => (
                    <SummaryLine key={weight.id} label={weight.label} value={`${Math.round(weight.weight * 100)}%`} />
                  ))}
                </Panel>
                <Panel>
                  <PanelHeader><div><PanelTitle>Limitations</PanelTitle><PanelDescription>Read this before acting on a score.</PanelDescription></div></PanelHeader>
                  <ul style={{ margin: 0, paddingLeft: 18, display: 'grid', gap: 8 }}>
                    {result.methodology.limitations.map((limitation) => (
                      <li key={limitation} style={{ fontSize: 11.5, lineHeight: 1.65 }}>{limitation}</li>
                    ))}
                  </ul>
                </Panel>
              </Grid>
            ) : null}

            <div style={{ height: 14 }} />
            <LearnPanel
              items={[
                {
                  title: 'What a crawl-based audit can and cannot see',
                  what: 'SEOGram requests pages like a search crawler, then analyses the HTML, response headers, links, and crawl controls it receives.',
                  why: 'Most technical SEO problems are visible in the raw response: missing metadata, broken canonicals, blocked resources, and slow responses.',
                  how: 'Each page is fetched once, parsed without executing JavaScript, and scored against deterministic checks.',
                  interpret: 'A high score means the sampled pages follow the measured best practices. It does not predict rankings or revenue.',
                  improve: 'Fix critical and high issues first. Re-run the audit after deploying changes and compare like-for-like.',
                  example: 'Example: A missing canonical on every template is one fix in the template, not five fixes across five pages. A page can look fine in a browser but ship an empty HTML shell to crawlers if content is injected client-side.',
                },
                {
                  title: 'Why category weights matter',
                  what: 'The overall score is a weighted average of technical, on-page, performance, mobile, content, accessibility, and security checks.',
                  why: 'A single missing alt attribute should not outweigh a site-wide indexing block.',
                  how: 'Severity determines each check’s weight, and categories are combined using fixed public weights.',
                  interpret: 'Use category scores to decide where to work next, not to compare unrelated websites.',
                  improve: 'Bring every category above 80 before chasing marginal gains.',
                  example: 'Example: A missing alt attribute is low severity; a noindex on the homepage is critical and dominates the weighted score.',
                },
                {
                  title: 'Crawl limits are a feature',
                  what: 'A free public tool must not overload other people’s servers.',
                  why: 'Aggressive crawling costs bandwidth, can trigger rate limits, and is indistinguishable from abuse.',
                  how: 'SEOGram caps pages, depth, concurrency, response size, and request duration. Results are cached for a short period.',
                  interpret: 'A five-page sample is enough to find systemic issues but cannot certify an entire site.',
                  improve: 'Audit key templates separately: homepage, product/service page, article, category, and checkout or contact flow.',
                  example: 'Example: Ten product URLs can reveal a template issue that a 10,000-URL crawl would only repeat.',
                },
              ]}
            />
          </>
        ) : null}

        {!result && !loading && !error ? (
          <Panel>
            <PanelHeader>
              <div>
                <PanelTitle>What you will get</PanelTitle>
                <PanelDescription>A real crawl, not a checklist generated from the URL string.</PanelDescription>
              </div>
            </PanelHeader>
            <Grid $min="220px">
              {[
                { icon: Search, title: 'Metadata & headings', text: 'Titles, descriptions, H1 structure, canonicals, and indexability on every crawled page.' },
                { icon: Link2Icon, title: 'Links & images', text: 'Internal and external links, broken-link probes, alt coverage, and image formats.' },
                { icon: ShieldAlert, title: 'Security & crawl controls', text: 'HTTPS, security headers, robots.txt, sitemaps, and noindex signals.' },
                { icon: Gauge, title: 'Performance signals', text: 'TTFB, response time, HTML weight, compression, and render-blocking assets.' },
                { icon: Layers, title: 'Structured data', text: 'JSON-LD types, validity, and common schema gaps.' },
                { icon: Sparkles, title: 'Explainable results', text: 'Learn what each check means, how it is measured, and what to change.' },
              ].map((item) => {
                const Icon = item.icon;
                return (
                  <div key={item.title} style={{ border: '1px solid var(--seogram-border)', borderRadius: 9, padding: 14 }}>
                    <Icon size={16} style={{ opacity: 0.7 }} />
                    <div style={{ fontSize: 12.5, fontWeight: 650, marginTop: 8 }}>{item.title}</div>
                    <div style={{ fontSize: 11.5, lineHeight: 1.6, color: 'var(--seogram-secondary)', marginTop: 4 }}>{item.text}</div>
                  </div>
                );
              })}
            </Grid>
          </Panel>
        ) : null}
      </Container>
    </ToolPage>
  );
}

const tableHeadStyle: React.CSSProperties = {
  textAlign: 'left',
  padding: '10px 14px',
  borderBottom: '1px solid var(--seogram-border)',
  color: 'var(--seogram-muted)',
  fontSize: 9.5,
  textTransform: 'uppercase',
  letterSpacing: '0.06em',
  whiteSpace: 'nowrap',
};

const tableCellStyle: React.CSSProperties = {
  padding: '10px 14px',
  borderBottom: '1px solid var(--seogram-border-light)',
  lineHeight: 1.5,
};

const miniHeading: React.CSSProperties = {
  fontSize: 9.5,
  fontWeight: 700,
  letterSpacing: '0.07em',
  textTransform: 'uppercase',
  color: 'var(--seogram-muted)',
  marginBottom: 8,
};

function SummaryLine({ label, value, tone }: { label: string; value: string; tone?: 'pass' | 'warn' | 'fail' }) {
  return (
    <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 12, padding: '7px 0', borderBottom: '1px solid var(--seogram-border-light)', fontSize: 11.5 }}>
      <span style={{ color: 'var(--seogram-secondary)', minWidth: 0, overflowWrap: 'anywhere' }}>{label}</span>
      <span style={{ textAlign: 'right', fontWeight: 550, overflowWrap: 'anywhere' }}>
        {tone ? <StatusPill $status={tone}>{tone === 'pass' ? 'ok' : tone}</StatusPill> : null} {value}
      </span>
    </div>
  );
}

function downloadCsv(filename: string, content: string) {
  const blob = new Blob([content], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}

// Aliases keep the feature grid expressive without colliding with lucide's Link icon spelling.
const Link2Icon = ({ size, style }: { size?: number; style?: React.CSSProperties }) => (
  <svg width={size ?? 16} height={size ?? 16} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={style} aria-hidden="true">
    <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71" />
    <path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71" />
  </svg>
);
