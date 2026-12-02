'use client';

import React, { useState } from 'react';
import { AlertTriangle, ArrowRight, Swords } from 'lucide-react';
import type { CompetitorResult } from '@/types/seogram';
import { ApiClientError, postSeoGram, toCsv } from '@/lib/seogram/client/api';
import { formatBytes, formatMs, formatNumber } from '@/lib/seogram/utils/text';
import { Container } from '@/components/ui/primitives';
import {
  Chip,
  ErrorBox,
  Field,
  Grid,
  Hint,
  Input,
  Label,
  LearnPanel,
  Panel,
  PanelDescription,
  PanelHeader,
  PanelTitle,
  ReportActions,
  ScoreRing,
  SpinnerText,
  StatTile,
  StatusPill,
  SubmitButton,
  TextArea,
  ToolHero,
  ToolPage,
} from '@/components/seogram/ui';

function competitorsCsv(result: CompetitorResult): string {
  return toCsv([
    ['Domain', 'Overall', 'On-page', 'Technical', 'Performance', 'Words', 'Internal links', 'External links', 'Missing alt', 'Response ms', 'HTML bytes', 'Indexable', 'Strengths', 'Weaknesses'],
    ...result.domains.map((domain) => [
      domain.domain,
      domain.overallScore ?? '',
      domain.onPageScore ?? '',
      domain.technicalScore ?? '',
      domain.performanceScore ?? '',
      domain.wordCount,
      domain.internalLinks,
      domain.externalLinks,
      domain.missingAlt,
      domain.responseTimeMs,
      domain.htmlBytes,
      domain.indexable ? 'yes' : 'no',
      domain.strengths.join(' | '),
      domain.weaknesses.join(' | '),
    ]),
  ]);
}

export function CompetitorsClient() {
  const [domains, setDomains] = useState('');
  const [keyword, setKeyword] = useState('');
  const [result, setResult] = useState<CompetitorResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<ApiClientError | null>(null);

  async function run(event: React.FormEvent) {
    event.preventDefault();
    const list = domains.split(/[\n,]+/).map((item) => item.trim()).filter(Boolean);
    if (list.length < 2) {
      setError(new ApiClientError('Enter at least two domains to compare.', 'INVALID_INPUT'));
      return;
    }
    if (list.length > 4) {
      setError(new ApiClientError('Compare up to four domains at a time.', 'INVALID_INPUT'));
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const response = await postSeoGram<CompetitorResult>('competitors', {
        domains: list,
        targetKeyword: keyword.trim() || undefined,
      });
      setResult(response);
    } catch (caught) {
      setError(caught instanceof ApiClientError ? caught : new ApiClientError('Competitor analysis failed.'));
      setResult(null);
    } finally {
      setLoading(false);
    }
  }

  return (
    <ToolPage>
      <Container>
        <ToolHero
          title="Competitor analysis"
          lead="Compare what SEOGram can actually measure by crawling each homepage: metadata, content depth, links, images, response time, and security headers. No invented traffic or keyword estimates."
          chips={['2–4 domains', 'Real crawl signals', 'Side-by-side', 'No provider guesses']}
        />

        <Panel>
          <form onSubmit={run}>
            <Grid $min="220px">
              <Field style={{ gridColumn: '1 / -1' }}>
                <Label htmlFor="competitors-domains">Domains to compare</Label>
                <TextArea
                  id="competitors-domains"
                  value={domains}
                  onChange={(event) => setDomains(event.target.value)}
                  placeholder={'example.com\ncompetitor.com\nanother-competitor.com'}
                  rows={4}
                />
                <Hint>One domain per line, or separate with commas. Use 2–4 public domains.</Hint>
              </Field>
              <Field>
                <Label htmlFor="competitors-keyword">Target keyword (optional)</Label>
                <Input id="competitors-keyword" value={keyword} onChange={(event) => setKeyword(event.target.value)} placeholder="e.g. project management software" maxLength={120} />
              </Field>
              <Field style={{ justifyContent: 'flex-end' }}>
                <SubmitButton type="submit" disabled={loading}>
                  {loading ? 'Crawling competitors…' : 'Compare websites'}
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
            <div><strong>{error.message}</strong>{error.detail ? <span>{error.detail}</span> : null}</div>
          </ErrorBox>
        ) : null}

        {loading ? <SpinnerText>Crawling each homepage sequentially with respectful concurrency. Large sites may take up to a minute.</SpinnerText> : null}

        {result ? (
          <>
            <Panel>
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: 16, flexWrap: 'wrap', alignItems: 'flex-start' }}>
                <div>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 8 }}>
                    <Chip $tone="success">Measured crawl data</Chip>
                    <Chip>{result.domains.length} domains</Chip>
                    <Chip>{new Date(result.scannedAt).toLocaleString()}</Chip>
                    {result.targetKeyword ? <Chip>Keyword: {result.targetKeyword}</Chip> : null}
                  </div>
                  <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                    <Swords size={19} style={{ opacity: 0.65 }} />
                    <span style={{ fontSize: 16, fontWeight: 650 }}>Homepage comparison</span>
                  </div>
                </div>
                <ReportActions
                  filename="seogram-competitors.json"
                  content={JSON.stringify(result, null, 2)}
                  json={result}
                  csv={competitorsCsv(result)}
                  mimeType="application/json"
                />
              </div>
              <div style={{ height: 12 }} />
              <div style={{ fontSize: 11.5, lineHeight: 1.7, color: 'var(--seogram-secondary)', borderLeft: '2px solid var(--seogram-text)', paddingLeft: 10 }}>
                {result.notes[0]}
              </div>
            </Panel>

            <div style={{ height: 14 }} />
            <Grid $min="280px">
              {result.domains.map((domain) => (
                <Panel key={domain.domain}>
                  <PanelHeader>
                    <div>
                      <PanelTitle>{domain.domain}</PanelTitle>
                      <PanelDescription>{domain.finalUrl}</PanelDescription>
                    </div>
                    <StatusPill $status={domain.ok ? 'pass' : 'fail'}>{domain.status}</StatusPill>
                  </PanelHeader>
                  <div style={{ display: 'flex', gap: 16, alignItems: 'center', flexWrap: 'wrap' }}>
                    <ScoreRing score={domain.overallScore} size={92} label="Overall" />
                    <div style={{ display: 'grid', gap: 6, flex: 1, minWidth: 160 }}>
                      <MiniScore label="On-page" score={domain.onPageScore} />
                      <MiniScore label="Technical" score={domain.technicalScore} />
                      <MiniScore label="Performance" score={domain.performanceScore} />
                    </div>
                  </div>
                  <div style={{ height: 10 }} />
                  <div style={{ display: 'grid', gap: 0 }}>
                    <Row label="Title" value={domain.title ?? 'Missing'} />
                    <Row label="Title length" value={`${domain.titleLength} chars`} />
                    <Row label="H1 count" value={String(domain.h1Count)} />
                    <Row label="Words" value={formatNumber(domain.wordCount)} />
                    <Row label="Internal links" value={formatNumber(domain.internalLinks)} />
                    <Row label="External links" value={formatNumber(domain.externalLinks)} />
                    <Row label="Images / missing alt" value={`${domain.images} / ${domain.missingAlt}`} />
                    <Row label="Response time" value={formatMs(domain.responseTimeMs)} />
                    <Row label="HTML size" value={formatBytes(domain.htmlBytes)} />
                    <Row label="Indexable" value={domain.indexable ? 'Yes' : 'No'} />
                    <Row label="Structured data" value={domain.structuredDataTypes.slice(0, 3).join(', ') || 'None'} />
                  </div>
                  <div style={{ marginTop: 10 }}>
                    <div style={miniHeading}>Strengths</div>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
                      {domain.strengths.length ? domain.strengths.map((strength) => <Chip key={strength} $tone="success">{strength}</Chip>) : <Hint>None recorded.</Hint>}
                    </div>
                    <div style={{ ...miniHeading, marginTop: 10 }}>Weaknesses</div>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
                      {domain.weaknesses.length ? domain.weaknesses.map((weakness) => <Chip key={weakness} $tone="warn">{weakness}</Chip>) : <Hint>None recorded.</Hint>}
                    </div>
                  </div>
                </Panel>
              ))}
            </Grid>

            <div style={{ height: 14 }} />
            <Panel>
              <PanelHeader><div><PanelTitle>What this comparison does not include</PanelTitle><PanelDescription>Honesty about provider-only data.</PanelDescription></div></PanelHeader>
              <ul style={{ margin: 0, paddingLeft: 18, display: 'grid', gap: 8 }}>
                {result.notes.slice(1).map((note) => <li key={note} style={{ fontSize: 11.5, lineHeight: 1.65 }}>{note}</li>)}
                <li style={{ fontSize: 11.5, lineHeight: 1.65 }}>
                  Organic traffic, keyword rankings, Domain Authority, Domain Rating, and backlink counts are not measured here. They require a proprietary provider and are never estimated by SEOGram.
                </li>
                <li style={{ fontSize: 11.5, lineHeight: 1.65 }}>
                  Each homepage is a sample. A competitor can have a weak homepage and strong product pages, or the reverse.
                </li>
              </ul>
            </Panel>

            <div style={{ height: 14 }} />
            <LearnPanel
              items={[
                {
                  title: 'How to use a homepage benchmark',
                  what: 'A homepage benchmark compares the front door of each business on the same measurable checks.',
                  why: 'It reveals obvious gaps in metadata, content depth, link architecture, and delivery speed.',
                  how: 'SEOGram crawls each homepage once, applies the same scoring engine, and lists strengths and weaknesses from passed and failed checks.',
                  interpret: 'Use the gaps to form hypotheses, not conclusions. Validate with real landing pages and search performance data.',
                  improve: 'Match table stakes first: clear title, sufficient content, visible H1, fast response, and secure headers. Then differentiate.',
                  example: 'Example: One competitor may win on response time while losing on content depth and internal linking.',
                },
                {
                  title: 'Why traffic estimates are excluded',
                  what: 'Third-party traffic estimates are modelled from clickstream and search data, not measured from a competitor’s analytics.',
                  why: 'Presenting them as facts misleads learners and encourages bad decisions.',
                  how: 'SEOGram only shows data it can measure directly or receive from a clearly labelled provider.',
                  interpret: 'A competitor with more estimated traffic may still be less profitable or less relevant to your audience.',
                  improve: 'Study competitor positioning, offers, and content quality directly. Use your own analytics to judge results.',
                  example: 'Example: A competitor may look weaker on-page but still attract more branded demand from years of advertising.',
                },
              ]}
            />
          </>
        ) : null}

        {!result && !loading && !error ? (
          <Panel>
            <PanelHeader><div><PanelTitle>Measured, not modelled</PanelTitle><PanelDescription>Every comparison field comes from the live homepage response.</PanelDescription></div></PanelHeader>
            <Grid $min="200px">
              {['Metadata and headings', 'Content depth', 'Internal and external links', 'Image alt coverage', 'Response time and HTML weight', 'Security headers and schema'].map((item) => (
                <StatTile key={item}><div className="label">Measured</div><div className="value" style={{ fontSize: 14 }}>{item}</div><div className="hint">From the same crawl and parser used by the audit.</div></StatTile>
              ))}
            </Grid>
          </Panel>
        ) : null}
      </Container>
    </ToolPage>
  );
}

function MiniScore({ label, score }: { label: string; score: number | null }) {
  const color = score === null ? 'var(--seogram-muted)' : score >= 80 ? '#10B981' : score >= 50 ? '#F59E0B' : '#EF4444';
  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 10, marginBottom: 3 }}>
        <span style={{ color: 'var(--seogram-secondary)' }}>{label}</span>
        <span style={{ fontWeight: 650 }}>{score ?? '—'}</span>
      </div>
      <div style={{ height: 4, borderRadius: 99, background: 'var(--seogram-border-light)', overflow: 'hidden' }}>
        <div style={{ height: '100%', width: `${score ?? 0}%`, background: color }} />
      </div>
    </div>
  );
}

function Row({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10, padding: '6px 0', borderBottom: '1px solid var(--seogram-border-light)', fontSize: 11 }}>
      <span style={{ color: 'var(--seogram-secondary)' }}>{label}</span>
      <span style={{ textAlign: 'right', fontWeight: 550, overflowWrap: 'anywhere' }}>{value}</span>
    </div>
  );
}

const miniHeading: React.CSSProperties = { fontSize: 9.5, fontWeight: 700, letterSpacing: '0.07em', textTransform: 'uppercase', color: 'var(--seogram-muted)', marginBottom: 6 };
