'use client';

import React, { useState } from 'react';
import { AlertTriangle, ArrowRight, Link2, ShieldCheck } from 'lucide-react';
import type { BacklinkResult } from '@/types/seogram';
import { ApiClientError, postSeoGram, toCsv } from '@/lib/seogram/client/api';
import { formatNumber } from '@/lib/seogram/utils/text';
import { Container } from '@/components/ui/primitives';
import {
  Chip,
  DataUnavailable,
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
  SpinnerText,
  StatTile,
  StatusPill,
  SubmitButton,
  ToolHero,
  ToolPage,
} from '@/components/seogram/ui';

function backlinksCsv(result: BacklinkResult): string {
  return toCsv([
    ['Source URL', 'Source domain', 'Target URL', 'Anchor text', 'Nofollow', 'Link type', 'First seen', 'Last seen', 'Broken'],
    ...result.rows.map((row) => [
      row.sourceUrl,
      row.sourceDomain,
      row.targetUrl,
      row.anchorText,
      row.nofollow ? 'yes' : 'no',
      row.linkType,
      row.firstSeen ?? '',
      row.lastSeen ?? '',
      row.isBroken ? 'yes' : 'no',
    ]),
  ]);
}

export function BacklinksClient() {
  const [domain, setDomain] = useState('');
  const [result, setResult] = useState<BacklinkResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<ApiClientError | null>(null);

  async function run(event: React.FormEvent) {
    event.preventDefault();
    if (!domain.trim()) {
      setError(new ApiClientError('Enter a domain.', 'INVALID_INPUT'));
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const response = await postSeoGram<BacklinkResult>('backlinks', { domain: domain.trim() });
      setResult(response);
    } catch (caught) {
      setError(caught instanceof ApiClientError ? caught : new ApiClientError('Backlink analysis failed.'));
      setResult(null);
    } finally {
      setLoading(false);
    }
  }

  return (
    <ToolPage>
      <Container>
        <ToolHero
          title="Backlink analysis"
          lead="Inspect referring domains, anchors, follow distribution, and link risk. Backlink indexes are proprietary, so SEOGram shows real provider data only when DataForSEO is connected — never estimates."
          chips={['Provider-backed', 'No invented links', 'Spam signals', 'CSV export']}
        />

        <Panel>
          <form onSubmit={run}>
            <Grid $min="240px">
              <Field>
                <Label htmlFor="backlinks-domain">Domain</Label>
                <Input id="backlinks-domain" value={domain} onChange={(event) => setDomain(event.target.value)} placeholder="example.com" required />
                <Hint>Enter a root domain or full URL. SEOGram normalises it before querying.</Hint>
              </Field>
              <Field style={{ justifyContent: 'flex-end' }}>
                <SubmitButton type="submit" disabled={loading}>
                  {loading ? 'Loading backlinks…' : 'Analyse backlinks'}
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

        {loading ? <SpinnerText>Querying the backlink provider. Cached results may return immediately.</SpinnerText> : null}

        {result ? (
          <>
            <Panel>
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: 16, flexWrap: 'wrap', alignItems: 'flex-start' }}>
                <div>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 10 }}>
                    <Chip $tone={result.provider === 'Not connected' ? 'warn' : 'success'}>{result.provider}</Chip>
                    <Chip>{new Date(result.checkedAt).toLocaleString()}</Chip>
                  </div>
                  <div style={{ fontSize: 17, fontWeight: 650, letterSpacing: '-0.02em', overflowWrap: 'anywhere' }}>{result.target}</div>
                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 9 }}>
                    <StatusPill $status={result.risk.level === 'low' ? 'pass' : result.risk.level === 'moderate' ? 'warn' : result.risk.level === 'elevated' ? 'fail' : 'info'}>
                      {result.risk.level} risk
                    </StatusPill>
                    {result.summary.filter((metric) => metric.availability === 'available').length} available metrics
                  </div>
                </div>
                <ReportActions
                  filename={`seogram-backlinks-${result.target.replace(/[^a-z0-9.-]/gi, '-')}.json`}
                  content={JSON.stringify(result, null, 2)}
                  json={result}
                  csv={result.rows.length ? backlinksCsv(result) : undefined}
                  mimeType="application/json"
                />
              </div>

              <div style={{ height: 16 }} />
              {result.summary.every((metric) => metric.availability === 'unavailable') ? (
                <DataUnavailable
                  message="Data unavailable – connect a supported data provider."
                  detail="SEOGram does not generate fake referring domains, backlink counts, or spam scores. Add DATAFORSEO_LOGIN and DATAFORSEO_PASSWORD on the server to enable real backlink data."
                />
              ) : (
                <Grid $min="160px">
                  {result.summary.map((metric) => (
                    <StatTile key={metric.id}>
                      <div className="label">{metric.label}</div>
                      <div className="value" style={{ fontSize: metric.value && metric.value.length > 12 ? 15 : 20 }}>
                        {metric.availability === 'available' && metric.value !== null ? metric.value : 'Unavailable'}
                      </div>
                      <div className="hint">{metric.note ?? metric.provider}</div>
                    </StatTile>
                  ))}
                </Grid>
              )}
            </Panel>

            <div style={{ height: 14 }} />
            <Grid $min="280px">
              <Panel>
                <PanelHeader><div><PanelTitle>Anchor text distribution</PanelTitle><PanelDescription>Over-optimised exact-match anchors can look manipulative. Brand and URL anchors are normal.</PanelDescription></div></PanelHeader>
                {result.anchors.length ? result.anchors.map((anchor) => (
                  <div key={anchor.label} style={{ padding: '7px 0', borderBottom: '1px solid var(--seogram-border-light)' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10, fontSize: 11.5 }}>
                      <span style={{ overflowWrap: 'anywhere' }}>{anchor.label}</span>
                      <span style={{ color: 'var(--seogram-secondary)', whiteSpace: 'nowrap' }}>{formatNumber(anchor.count)} · {anchor.percentage.toFixed(1)}%</span>
                    </div>
                    <div style={{ height: 4, borderRadius: 99, background: 'var(--seogram-border-light)', marginTop: 5, overflow: 'hidden' }}>
                      <div style={{ height: '100%', width: `${Math.min(100, anchor.percentage)}%`, background: 'var(--seogram-text)' }} />
                    </div>
                  </div>
                )) : <Hint>No anchor data available.</Hint>}
              </Panel>
              <Panel>
                <PanelHeader><div><PanelTitle>Top referring domains</PanelTitle><PanelDescription>Diversity matters more than raw volume. One domain linking thousands of times is not thousands of votes.</PanelDescription></div></PanelHeader>
                {result.topDomains.length ? result.topDomains.map((item) => (
                  <div key={item.domain} style={{ display: 'flex', justifyContent: 'space-between', gap: 10, padding: '7px 0', borderBottom: '1px solid var(--seogram-border-light)', fontSize: 11.5 }}>
                    <span style={{ overflowWrap: 'anywhere' }}>{item.domain}</span>
                    <span style={{ color: 'var(--seogram-secondary)', whiteSpace: 'nowrap' }}>{formatNumber(item.backlinks)} links{item.rank !== null ? ` · rank ${item.rank}` : ''}</span>
                  </div>
                )) : <Hint>No referring-domain data available.</Hint>}
              </Panel>
              <Panel>
                <PanelHeader><div><PanelTitle>Link risk</PanelTitle><PanelDescription>A provider-derived signal, not a Google penalty verdict.</PanelDescription></div></PanelHeader>
                <div style={{ fontSize: 11.5, lineHeight: 1.65, color: 'var(--seogram-secondary)', marginBottom: 10 }}>{result.risk.explanation}</div>
                {result.risk.signals.map((signal) => (
                  <div key={signal.label} style={{ display: 'flex', gap: 8, alignItems: 'flex-start', padding: '6px 0', borderBottom: '1px solid var(--seogram-border-light)' }}>
                    <StatusPill $status={signal.level === 'high' ? 'fail' : signal.level === 'warn' ? 'warn' : 'info'}>{signal.level}</StatusPill>
                    <div style={{ fontSize: 11.5, lineHeight: 1.6 }}>
                      <strong>{signal.label}: </strong>{signal.detail}
                    </div>
                  </div>
                ))}
                {result.followDistribution.length ? (
                  <div style={{ marginTop: 12 }}>
                    <div style={{ fontSize: 9.5, fontWeight: 700, letterSpacing: '0.07em', textTransform: 'uppercase', color: 'var(--seogram-muted)', marginBottom: 6 }}>Follow distribution</div>
                    {result.followDistribution.map((item) => (
                      <div key={item.label} style={{ display: 'flex', justifyContent: 'space-between', gap: 10, padding: '6px 0', borderBottom: '1px solid var(--seogram-border-light)', fontSize: 11.5 }}>
                        <span>{item.label}</span>
                        <span style={{ color: 'var(--seogram-secondary)' }}>{formatNumber(item.count)} · {item.percentage.toFixed(1)}%</span>
                      </div>
                    ))}
                  </div>
                ) : null}
              </Panel>
            </Grid>

            {result.rows.length ? (
              <>
                <div style={{ height: 14 }} />
                <Panel $flush>
                  <div style={{ padding: '18px 18px 0' }}>
                    <PanelHeader><div><PanelTitle>Backlink rows</PanelTitle><PanelDescription>Sample of individual links. New, lost, and broken flags come from the provider.</PanelDescription></div></PanelHeader>
                  </div>
                  <div style={{ overflowX: 'auto' }}>
                    <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 11.5, minWidth: 900 }}>
                      <thead>
                        <tr>
                          {['Source', 'Anchor', 'Type', 'Flags', 'First seen', 'Last seen'].map((heading) => (
                            <th key={heading} style={{ textAlign: 'left', padding: '9px 12px', borderBottom: '1px solid var(--seogram-border)', color: 'var(--seogram-muted)', fontSize: 9.5, textTransform: 'uppercase', letterSpacing: '0.06em', whiteSpace: 'nowrap' }}>{heading}</th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {result.rows.slice(0, 100).map((row, index) => (
                          <tr key={`${row.sourceUrl}-${index}`} style={{ verticalAlign: 'top' }}>
                            <td style={cell}>
                              <div style={{ fontWeight: 600 }}>{row.sourceDomain}</div>
                              <div style={{ color: 'var(--seogram-muted)', fontSize: 10.5, overflowWrap: 'anywhere' }}>{row.sourceUrl}</div>
                            </td>
                            <td style={cell}>{row.anchorText || '(empty)'}</td>
                            <td style={cell}>{row.nofollow ? 'nofollow' : 'follow'} · {row.linkType}</td>
                            <td style={cell}>
                              {row.isNew ? <StatusPill $status="pass">new</StatusPill> : null}
                              {row.isLost ? <StatusPill $status="warn">lost</StatusPill> : null}
                              {row.isBroken ? <StatusPill $status="fail">broken</StatusPill> : null}
                            </td>
                            <td style={cell}>{row.firstSeen ?? '—'}</td>
                            <td style={cell}>{row.lastSeen ?? '—'}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </Panel>
              </>
            ) : null}

            <div style={{ height: 14 }} />
            <Panel>
              <PanelHeader><div><PanelTitle>Notes and limits</PanelTitle><PanelDescription>Read this before judging a link profile.</PanelDescription></div></PanelHeader>
              <ul style={{ margin: 0, paddingLeft: 18, display: 'grid', gap: 8 }}>
                {result.notes.map((note) => <li key={note} style={{ fontSize: 11.5, lineHeight: 1.65 }}>{note}</li>)}
              </ul>
            </Panel>

            <div style={{ height: 14 }} />
            <LearnPanel
              items={[
                {
                  title: 'Why backlink data is proprietary',
                  what: 'No search engine publishes a complete backlink index. Providers crawl the web independently and sell access to their index.',
                  why: 'Any tool claiming to show every backlink for free is either sampling a tiny fraction or inventing numbers.',
                  how: 'SEOGram integrates DataForSEO. Without credentials it returns an explicit unavailable state.',
                  interpret: 'Different providers disagree. Use one provider consistently to track changes over time.',
                  improve: 'Earn links with useful assets, original research, and genuine relationships. Avoid bulk purchased links.',
                  example: 'Example: Two providers can report different backlink counts because each crawls a different slice of the web.',
                },
                {
                  title: 'Referring domains vs backlinks',
                  what: 'A backlink is one link. A referring domain is the site hosting it.',
                  why: 'One domain can create thousands of links. Domain diversity is a better proxy for editorial support.',
                  how: 'SEOGram shows both and never treats a raw link count as authority.',
                  interpret: 'A sudden spike from one domain may be a sitewide footer link, not a vote of confidence.',
                  improve: 'Track new referring domains, not just total links, and audit which pages attract them.',
                  example: 'Example: A footer link on a site with 10,000 pages creates 10,000 link rows but only one referring domain.',
                },
                {
                  title: 'Link risk is not a Google penalty',
                  what: 'Spam scores estimate how manipulative a link profile looks based on provider heuristics.',
                  why: 'A high score is a prompt to investigate, not proof of a manual action.',
                  how: 'SEOGram shows provider signals and labels the level unknown when no provider is connected.',
                  interpret: 'Check Search Console for manual actions before disavowing anything. Disavow is an advanced, risky tool.',
                  improve: 'Remove or disavow only clearly manipulative links after a manual review. Most sites never need it.',
                  example: 'Example: A spike of links from unrelated directories may be spam, but search engines usually ignore it rather than penalise the site.',
                },
              ]}
            />
          </>
        ) : null}

        {!result && !loading && !error ? (
          <Panel>
            <PanelHeader><div><PanelTitle>Transparent by design</PanelTitle><PanelDescription>Backlink metrics are the most commonly faked numbers in SEO.</PanelDescription></div></PanelHeader>
            <Grid $min="220px">
              <div style={{ border: '1px solid var(--seogram-border)', borderRadius: 9, padding: 14 }}>
                <Link2 size={16} style={{ opacity: 0.7 }} />
                <div style={{ fontSize: 12.5, fontWeight: 650, marginTop: 8 }}>Real provider data</div>
                <div style={{ fontSize: 11.5, lineHeight: 1.6, color: 'var(--seogram-secondary)', marginTop: 4 }}>DataForSEO backlink summary, rows, anchors, and domain rank.</div>
              </div>
              <div style={{ border: '1px solid var(--seogram-border)', borderRadius: 9, padding: 14 }}>
                <ShieldCheck size={16} style={{ opacity: 0.7 }} />
                <div style={{ fontSize: 12.5, fontWeight: 650, marginTop: 8 }}>No fake authority</div>
                <div style={{ fontSize: 11.5, lineHeight: 1.6, color: 'var(--seogram-secondary)', marginTop: 4 }}>Moz DA, Ahrefs DR, and Semrush AS are never estimated.</div>
              </div>
              <div style={{ border: '1px solid var(--seogram-border)', borderRadius: 9, padding: 14 }}>
                <AlertTriangle size={16} style={{ opacity: 0.7 }} />
                <div style={{ fontSize: 12.5, fontWeight: 650, marginTop: 8 }}>Honest unavailable state</div>
                <div style={{ fontSize: 11.5, lineHeight: 1.6, color: 'var(--seogram-secondary)', marginTop: 4 }}>If credentials are missing, the tool says so instead of showing zeros.</div>
              </div>
            </Grid>
          </Panel>
        ) : null}
      </Container>
    </ToolPage>
  );
}

const cell: React.CSSProperties = { padding: '9px 12px', borderBottom: '1px solid var(--seogram-border-light)', lineHeight: 1.5, overflowWrap: 'anywhere' };
