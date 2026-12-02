'use client';

import React, { useState } from 'react';
import { AlertTriangle, ArrowRight, Gauge, Monitor, Smartphone } from 'lucide-react';
import type { PageSpeedFinding, PageSpeedReport } from '@/types/seogram';
import { ApiClientError, postSeoGram } from '@/lib/seogram/client/api';
import { Container } from '@/components/ui/primitives';
import {
  Chip,
  ErrorBox,
  Field,
  Grid,
  Hint,
  InfoBox,
  Input,
  Label,
  LearnPanel,
  MetricMini,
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

type TabId = 'lab' | 'field' | 'opportunities' | 'diagnostics';

function FindingList({ findings, empty }: { findings: PageSpeedFinding[]; empty: string }) {
  if (findings.length === 0) return <InfoBox>{empty}</InfoBox>;
  return (
    <div style={{ display: 'grid', gap: 8 }}>
      {findings.map((finding) => (
        <details
          key={finding.id}
          style={{ border: '1px solid var(--seogram-border)', borderRadius: 9, padding: '11px 13px', background: 'var(--seogram-card)' }}
        >
          <summary style={{ cursor: 'pointer', display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap', listStyle: 'none' }}>
            <StatusPill $status={finding.score === null ? 'info' : finding.score >= 0.9 ? 'pass' : finding.score >= 0.5 ? 'warn' : 'fail'}>
              {finding.score === null ? 'n/a' : `${Math.round(finding.score * 100)}`}
            </StatusPill>
            <strong style={{ fontSize: 12 }}>{finding.title}</strong>
            {finding.displayValue ? <span style={{ fontSize: 11, color: 'var(--seogram-secondary)' }}>{finding.displayValue}</span> : null}
            {finding.savingsMs ? <Chip>{Math.round(finding.savingsMs)} ms potential</Chip> : null}
            {finding.savingsBytes ? <Chip>{(finding.savingsBytes / 1024).toFixed(0)} KB potential</Chip> : null}
          </summary>
          <div style={{ fontSize: 11.5, lineHeight: 1.65, color: 'var(--seogram-secondary)', marginTop: 8 }}>{finding.description}</div>
          {finding.items.length ? (
            <div style={{ marginTop: 8, display: 'grid', gap: 4 }}>
              {finding.items.slice(0, 8).map((item, index) => (
                <div key={`${finding.id}-${index}`} style={{ fontSize: 10.5, lineHeight: 1.55, color: 'var(--seogram-secondary)', overflowWrap: 'anywhere' }}>
                  <strong>{item.label}</strong>{item.value ? ` · ${item.value}` : ''}
                  {item.url ? <div style={{ color: 'var(--seogram-muted)' }}>{item.url}</div> : null}
                </div>
              ))}
            </div>
          ) : null}
        </details>
      ))}
    </div>
  );
}

export function PageSpeedClient() {
  const [url, setUrl] = useState('');
  const [strategy, setStrategy] = useState<'mobile' | 'desktop'>('mobile');
  const [report, setReport] = useState<PageSpeedReport | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<ApiClientError | null>(null);
  const [tab, setTab] = useState<TabId>('lab');

  async function run(event: React.FormEvent) {
    event.preventDefault();
    if (!url.trim()) {
      setError(new ApiClientError('Enter a URL to analyse.', 'INVALID_INPUT'));
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const response = await postSeoGram<{ report: PageSpeedReport }>('pagespeed', {
        url: url.trim(),
        strategy,
      });
      setReport(response.report);
      setTab('lab');
    } catch (caught) {
      setError(caught instanceof ApiClientError ? caught : new ApiClientError('PageSpeed analysis failed.'));
      setReport(null);
    } finally {
      setLoading(false);
    }
  }

  return (
    <ToolPage>
      <Container>
        <ToolHero
          title="PageSpeed Insights"
          lead="Real Lighthouse lab metrics and Chrome UX Report field data from Google's official PageSpeed Insights API. Mobile and desktop strategies, with plain-English explanations."
          chips={['Official Google API', 'Mobile + desktop', 'Lab and field data', 'No invented scores']}
        />

        <Panel>
          <form onSubmit={run}>
            <Grid $min="200px">
              <Field style={{ gridColumn: '1 / -1' }}>
                <Label htmlFor="psi-url">Page URL</Label>
                <Input
                  id="psi-url"
                  type="url"
                  value={url}
                  onChange={(event) => setUrl(event.target.value)}
                  placeholder="https://example.com/page"
                  required
                />
                <Hint>The page must be publicly reachable. Google fetches it independently from its own infrastructure.</Hint>
              </Field>
              <Field>
                <Label htmlFor="psi-strategy">Strategy</Label>
                <Select
                  id="psi-strategy"
                  value={strategy}
                  onChange={(event) => setStrategy(event.target.value === 'desktop' ? 'desktop' : 'mobile')}
                >
                  <option value="mobile">Mobile (recommended)</option>
                  <option value="desktop">Desktop</option>
                </Select>
              </Field>
              <Field style={{ justifyContent: 'flex-end' }}>
                <SubmitButton type="submit" disabled={loading}>
                  {loading ? 'Running Lighthouse…' : 'Analyse with Google'}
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
              {error.code === 'PROVIDER_QUOTA' ? (
                <div style={{ marginTop: 6, lineHeight: 1.6 }}>
                  Google limits anonymous PageSpeed requests. The site owner can set <code>PAGESPEED_API_KEY</code> on the server for reliable quota.
                  SEOGram never shows estimated or placeholder scores when Google is unavailable.
                </div>
              ) : null}
              {error.retryAfterSeconds ? <div><code>Try again in {error.retryAfterSeconds} seconds.</code></div> : null}
            </div>
          </ErrorBox>
        ) : null}

        {loading ? (
          <SpinnerText>
            Google is loading the page in a real Chrome environment. This can take 20–60 seconds.
          </SpinnerText>
        ) : null}

        {report ? (
          <>
            <Panel>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 22, alignItems: 'flex-start', justifyContent: 'space-between' }}>
                <div style={{ display: 'flex', gap: 20, flexWrap: 'wrap' }}>
                  {[
                    { score: report.scores.performance, label: 'Performance' },
                    { score: report.scores.accessibility, label: 'Accessibility' },
                    { score: report.scores.bestPractices, label: 'Best practices' },
                    { score: report.scores.seo, label: 'SEO' },
                  ].map((item) => (
                    <ScoreRing key={item.label} score={item.score === null ? null : Math.round(item.score * 100)} size={94} label={item.label} />
                  ))}
                </div>
                <div style={{ minWidth: 230, flex: 1 }}>
                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 10 }}>
                    <Chip $tone="success">Google PageSpeed</Chip>
                    <Chip>{report.meta.strategy === 'mobile' ? <><Smartphone size={10} /> Mobile</> : <><Monitor size={10} /> Desktop</>}</Chip>
                    {report.meta.lighthouseVersion ? <Chip>Lighthouse {report.meta.lighthouseVersion}</Chip> : null}
                    <Chip>{report.meta.fieldDataAvailable ? 'CrUX field data' : 'Lab data only'}</Chip>
                  </div>
                  <div style={{ fontSize: 14, fontWeight: 650, overflowWrap: 'anywhere' }}>{report.meta.finalUrl}</div>
                  <div style={{ fontSize: 11, color: 'var(--seogram-secondary)', marginTop: 3 }}>
                    Fetched {new Date(report.meta.fetchedAt).toLocaleString()} · {report.meta.formFactor ?? report.meta.strategy}
                  </div>
                  <div style={{ marginTop: 12 }}>
                    <ReportActions
                      filename={`seogram-pagespeed-${report.meta.strategy}.json`}
                      content={JSON.stringify(report, null, 2)}
                      json={report}
                      mimeType="application/json"
                    />
                  </div>
                </div>
              </div>
            </Panel>

            <div style={{ height: 14 }} />
            <Grid $min="190px">
              {report.lab.metrics.slice(0, 6).map((metric) => (
                <MetricMini key={metric.id} metric={metric} />
              ))}
            </Grid>

            <div style={{ height: 14 }} />
            <Tabs
              items={[
                { id: 'lab', label: `Lab findings (${report.lab.failed.length})` },
                { id: 'field', label: `Field data (${report.field.metrics.length})` },
                { id: 'opportunities', label: `Opportunities (${report.lab.opportunities.length})` },
                { id: 'diagnostics', label: `Diagnostics (${report.lab.diagnostics.length})` },
              ]}
              active={tab}
              onChange={setTab}
            />

            {tab === 'lab' ? (
              <Panel>
                <PanelHeader>
                  <div>
                    <PanelTitle>Failed lab audits</PanelTitle>
                    <PanelDescription>Lighthouse audits scoring below 1.0. Each item includes the measured evidence.</PanelDescription>
                  </div>
                </PanelHeader>
                <FindingList findings={report.lab.failed} empty="No failed lab audits. Lighthouse passed every audited check." />
                {report.lab.passed.length ? (
                  <div style={{ marginTop: 16 }}>
                    <PanelTitle style={{ marginBottom: 8 }}>Passed audits ({report.lab.passed.length})</PanelTitle>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                      {report.lab.passed.map((finding) => (
                        <Chip key={finding.id} $tone="success">{finding.title}</Chip>
                      ))}
                    </div>
                  </div>
                ) : null}
              </Panel>
            ) : null}

            {tab === 'field' ? (
              <Panel>
                <PanelHeader>
                  <div>
                    <PanelTitle>Chrome UX Report field data</PanelTitle>
                    <PanelDescription>
                      Real aggregated measurements from Chrome users over the last 28 days. Field data is only available for sufficiently popular pages.
                    </PanelDescription>
                  </div>
                </PanelHeader>
                {report.field.metrics.length ? (
                  <Grid $min="170px">
                    {report.field.metrics.map((metric) => <MetricMini key={metric.id} metric={metric} />)}
                  </Grid>
                ) : (
                  <InfoBox>
                    Google did not return field data for this URL. That usually means the page or origin does not have enough eligible Chrome traffic.
                    Lab data above is still real Lighthouse data.
                  </InfoBox>
                )}
              </Panel>
            ) : null}

            {tab === 'opportunities' ? (
              <Panel>
                <PanelHeader>
                  <div>
                    <PanelTitle>Performance opportunities</PanelTitle>
                    <PanelDescription>Estimated savings are Lighthouse estimates, not guarantees. Fix the largest savings first.</PanelDescription>
                  </div>
                </PanelHeader>
                <FindingList findings={report.lab.opportunities} empty="No performance opportunities were identified." />
              </Panel>
            ) : null}

            {tab === 'diagnostics' ? (
              <Panel>
                <PanelHeader>
                  <div>
                    <PanelTitle>Diagnostics</PanelTitle>
                    <PanelDescription>Additional lab diagnostics that can explain performance problems.</PanelDescription>
                  </div>
                </PanelHeader>
                <FindingList findings={report.lab.diagnostics} empty="No additional diagnostics." />
              </Panel>
            ) : null}

            <div style={{ height: 14 }} />
            <Grid $min="280px">
              <Panel>
                <PanelHeader><div><PanelTitle>Recommended actions</PanelTitle><PanelDescription>Derived from this specific report.</PanelDescription></div></PanelHeader>
                <div style={{ display: 'grid', gap: 10 }}>
                  {report.recommendations.map((recommendation) => (
                    <div key={recommendation.title} style={{ border: '1px solid var(--seogram-border)', borderRadius: 8, padding: '10px 12px' }}>
                      <div style={{ display: 'flex', gap: 6, alignItems: 'center', marginBottom: 4 }}>
                        <StatusPill $status={recommendation.impact === 'high' ? 'fail' : recommendation.impact === 'medium' ? 'warn' : 'info'}>{recommendation.impact}</StatusPill>
                        <strong style={{ fontSize: 12 }}>{recommendation.title}</strong>
                      </div>
                      <div style={{ fontSize: 11.5, lineHeight: 1.65, color: 'var(--seogram-secondary)' }}>{recommendation.description}</div>
                    </div>
                  ))}
                </div>
              </Panel>
              <Panel>
                <PanelHeader><div><PanelTitle>Notes and limits</PanelTitle><PanelDescription>How to read PageSpeed results honestly.</PanelDescription></div></PanelHeader>
                <ul style={{ margin: 0, paddingLeft: 18, display: 'grid', gap: 8 }}>
                  {report.notes.map((note) => (
                    <li key={note} style={{ fontSize: 11.5, lineHeight: 1.65 }}>{note}</li>
                  ))}
                </ul>
              </Panel>
            </Grid>

            <div style={{ height: 14 }} />
            <LearnPanel
              items={[
                {
                  title: 'Lab data vs field data',
                  what: 'Lab data is one controlled Lighthouse run. Field data is aggregated from real Chrome users over 28 days.',
                  why: 'A page can test well in a lab and still feel slow for users on budget phones or congested networks.',
                  how: 'Google returns Lighthouse metrics and CrUX metrics separately. SEOGram labels every metric as lab or field.',
                  interpret: 'Prioritise field data when it exists. Use lab data to debug specific causes.',
                  improve: 'Track LCP, INP, and CLS at the 75th percentile. Optimise for real users, not a single synthetic run.',
                  example: 'Example: Lab LCP of 2.1 s but field LCP of 4.8 s means real users hit conditions the lab run missed.',
                },
                {
                  title: 'What the four scores mean',
                  what: 'Performance measures speed and responsiveness. Accessibility measures inclusive design. Best practices covers security and modern APIs. SEO covers basic crawl and snippet hygiene.',
                  why: 'A perfect performance score does not mean a page is accessible or indexable.',
                  how: 'Each score is Lighthouse’s weighted audit result, shown as 0–100.',
                  interpret: '90+ is good, 50–89 needs work, below 50 is poor. These thresholds are Lighthouse’s, not Google ranking thresholds.',
                  improve: 'Fix failed audits rather than chasing a perfect number. Some audits have no meaningful impact on users.',
                  example: 'Example: A page can score 100 on performance and 60 on accessibility; the performance score says nothing about keyboard use.',
                },
                {
                  title: 'Why field data can be missing',
                  what: 'CrUX only publishes data for pages and origins with enough eligible traffic and data.',
                  why: 'Absence of field data is not a failure. It means Google does not have enough observations.',
                  how: 'SEOGram displays an explicit unavailable state rather than inventing values.',
                  interpret: 'Use lab data and your own Real User Monitoring (RUM) until field data is available.',
                  improve: 'Install a RUM tool or use web-vitals in production to collect your own field measurements.',
                  example: 'Example: CrUX only reports pages with enough real Chrome traffic; a new or low-traffic page will show lab data only.',
                },
              ]}
            />
          </>
        ) : null}

        {!report && !loading && !error ? (
          <Panel>
            <PanelHeader>
              <div>
                <PanelTitle>About this integration</PanelTitle>
                <PanelDescription>SEOGram calls the official PageSpeed Insights API server-side.</PanelDescription>
              </div>
            </PanelHeader>
            <Grid $min="220px">
              <StatTile>
                <div className="label">Provider</div>
                <div className="value" style={{ fontSize: 15 }}>Google PageSpeed Insights</div>
                <div className="hint">Lighthouse lab audits plus CrUX field data.</div>
              </StatTile>
              <StatTile>
                <div className="label">Strategies</div>
                <div className="value" style={{ fontSize: 15 }}>Mobile / Desktop</div>
                <div className="hint">Mobile-first is the realistic default.</div>
              </StatTile>
              <StatTile>
                <div className="label">Quota</div>
                <div className="value" style={{ fontSize: 15 }}>Shared public quota</div>
                <div className="hint">Anonymous requests can be rate-limited. A server API key resolves this.</div>
              </StatTile>
            </Grid>
            <div style={{ height: 12 }} />
            <InfoBox>
              <Gauge size={15} style={{ flexShrink: 0, marginTop: 1 }} />
              <span>No key is exposed to your browser. All API calls run on the server and every expensive request is rate-limited and cached.</span>
            </InfoBox>
          </Panel>
        ) : null}
      </Container>
    </ToolPage>
  );
}
