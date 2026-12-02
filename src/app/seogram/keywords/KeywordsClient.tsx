'use client';

import React, { useState } from 'react';
import { AlertTriangle, ArrowRight } from 'lucide-react';
import type { KeywordResearchResult } from '@/types/seogram';
import { ApiClientError, postSeoGram, toCsv } from '@/lib/seogram/client/api';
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
  Select,
  SpinnerText,
  StatTile,
  StatusPill,
  SubmitButton,
  ToolHero,
  ToolPage,
} from '@/components/seogram/ui';

const LOCATIONS = [
  'United States',
  'United Kingdom',
  'Canada',
  'Australia',
  'India',
  'Germany',
  'France',
  'Spain',
  'Netherlands',
  'Brazil',
  'United Arab Emirates',
  'Pakistan',
  'Singapore',
  'South Africa',
];

function keywordsCsv(result: KeywordResearchResult): string {
  return toCsv([
    ['Keyword', 'Search volume', 'Difficulty', 'CPC', 'Competition', 'Intent', 'Intent source', 'Source'],
    ...result.rows.map((row) => [
      row.keyword,
      row.searchVolume ?? '',
      row.difficulty ?? '',
      row.cpc ?? '',
      row.competition ?? '',
      row.intent ?? '',
      row.intentSource,
      row.source,
    ]),
  ]);
}

export function KeywordsClient() {
  const [seed, setSeed] = useState('');
  const [location, setLocation] = useState('United States');
  const [language, setLanguage] = useState('en');
  const [result, setResult] = useState<KeywordResearchResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<ApiClientError | null>(null);

  async function run(event: React.FormEvent) {
    event.preventDefault();
    if (!seed.trim()) {
      setError(new ApiClientError('Enter a seed keyword.', 'INVALID_INPUT'));
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const response = await postSeoGram<KeywordResearchResult>('keywords', {
        seed: seed.trim(),
        location,
        language,
      });
      setResult(response);
    } catch (caught) {
      setError(caught instanceof ApiClientError ? caught : new ApiClientError('Keyword research failed.'));
      setResult(null);
    } finally {
      setLoading(false);
    }
  }

  return (
    <ToolPage>
      <Container>
        <ToolHero
          title="Keyword research"
          lead="Discover real Google Autocomplete suggestions, generate long-tail variations, and cluster keywords by intent. Search volume, CPC, and difficulty appear only when a supported data provider is connected."
          chips={['Google Autocomplete', 'No invented volumes', 'Intent clustering', 'CSV export']}
        />

        <Panel>
          <form onSubmit={run}>
            <Grid $min="190px">
              <Field>
                <Label htmlFor="kw-seed">Seed keyword</Label>
                <Input id="kw-seed" value={seed} onChange={(event) => setSeed(event.target.value)} placeholder="e.g. email marketing" maxLength={100} required />
                <Hint>Enter a topic, product, or problem. Avoid full sentences.</Hint>
              </Field>
              <Field>
                <Label htmlFor="kw-location">Location</Label>
                <Select id="kw-location" value={location} onChange={(event) => setLocation(event.target.value)}>
                  {LOCATIONS.map((option) => <option key={option} value={option}>{option}</option>)}
                </Select>
              </Field>
              <Field>
                <Label htmlFor="kw-language">Language</Label>
                <Select id="kw-language" value={language} onChange={(event) => setLanguage(event.target.value)}>
                  <option value="en">English</option>
                  <option value="es">Spanish</option>
                  <option value="fr">French</option>
                  <option value="de">German</option>
                  <option value="pt">Portuguese</option>
                  <option value="it">Italian</option>
                  <option value="nl">Dutch</option>
                  <option value="hi">Hindi</option>
                  <option value="ur">Urdu</option>
                </Select>
              </Field>
              <Field style={{ justifyContent: 'flex-end' }}>
                <SubmitButton type="submit" disabled={loading}>
                  {loading ? 'Researching…' : 'Find keywords'}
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

        {loading ? <SpinnerText>Requesting live suggestions and building clusters.</SpinnerText> : null}

        {result ? (
          <>
            <Panel>
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: 16, flexWrap: 'wrap', alignItems: 'flex-start' }}>
                <div>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 10 }}>
                    <Chip $tone={result.metricsAvailable ? 'success' : 'warn'}>{result.provider}</Chip>
                    <Chip>{result.rows.length} keywords</Chip>
                    <Chip>{result.clusters.length} clusters</Chip>
                    <Chip>{result.location}</Chip>
                    <Chip>{result.language}</Chip>
                  </div>
                  <div style={{ fontSize: 17, fontWeight: 650, letterSpacing: '-0.02em' }}>“{result.seed}”</div>
                  <div style={{ fontSize: 11.5, color: 'var(--seogram-secondary)', marginTop: 3 }}>Checked {new Date(result.checkedAt).toLocaleString()}</div>
                </div>
                <ReportActions
                  filename={`seogram-keywords-${result.seed.replace(/\s+/g, '-').slice(0, 40)}.json`}
                  content={JSON.stringify(result, null, 2)}
                  json={result}
                  csv={keywordsCsv(result)}
                  mimeType="application/json"
                />
              </div>
              {!result.metricsAvailable ? (
                <div style={{ marginTop: 14 }}>
                  <DataUnavailable
                    message="Data unavailable – connect a supported data provider."
                    detail="Search volume, CPC, difficulty, and competition are proprietary dataset metrics. SEOGram shows suggestions and intent from real public data and never invents numbers. Connect DataForSEO on the server to load provider metrics."
                  />
                </div>
              ) : (
                <div style={{ marginTop: 14 }}>
                  <StatusPill $status="pass">Provider metrics connected</StatusPill>
                  <span style={{ fontSize: 11, color: 'var(--seogram-secondary)', marginLeft: 8 }}>Volume, CPC, difficulty, and competition come from {result.provider}.</span>
                </div>
              )}
            </Panel>

            <div style={{ height: 14 }} />
            <Panel>
              <PanelHeader><div><PanelTitle>Keyword ideas</PanelTitle><PanelDescription>Suggestions are real query completions and derived variations. Metrics appear when a provider is connected.</PanelDescription></div></PanelHeader>
              <div style={{ overflowX: 'auto', margin: '0 -18px' }}>
                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 11.5, minWidth: 720 }}>
                  <thead>
                    <tr>
                      {['Keyword', 'Volume', 'Difficulty', 'CPC', 'Intent', 'Source'].map((heading) => (
                        <th key={heading} style={{ textAlign: 'left', padding: '8px 10px', borderBottom: '1px solid var(--seogram-border)', color: 'var(--seogram-muted)', fontSize: 9.5, textTransform: 'uppercase', letterSpacing: '0.06em', whiteSpace: 'nowrap' }}>{heading}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {result.rows.map((row) => (
                      <tr key={row.keyword} style={{ verticalAlign: 'top' }}>
                        <td style={{ padding: '8px 10px', borderBottom: '1px solid var(--seogram-border-light)', fontWeight: 550, overflowWrap: 'anywhere' }}>{row.keyword}</td>
                        <td style={cell}>{row.searchVolume === null ? <span style={{ color: 'var(--seogram-muted)' }}>Unavailable</span> : row.searchVolume.toLocaleString()}</td>
                        <td style={cell}>{row.difficulty === null ? <span style={{ color: 'var(--seogram-muted)' }}>Unavailable</span> : row.difficulty}</td>
                        <td style={cell}>{row.cpc === null ? <span style={{ color: 'var(--seogram-muted)' }}>Unavailable</span> : `$${row.cpc.toFixed(2)}`}</td>
                        <td style={cell}>{row.intent ? <><StatusPill $status="info">{row.intent}</StatusPill><div style={{ fontSize: 9.5, color: 'var(--seogram-muted)', marginTop: 2 }}>{row.intentSource}</div></> : '—'}</td>
                        <td style={cell}>{row.source}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Panel>

            <div style={{ height: 14 }} />
            <Grid $min="280px">
              <Panel>
                <PanelHeader><div><PanelTitle>Intent clusters</PanelTitle><PanelDescription>Group keywords by the job the searcher is trying to do.</PanelDescription></div></PanelHeader>
                {result.clusters.map((cluster) => (
                  <div key={cluster.label} style={{ marginBottom: 12 }}>
                    <div style={{ display: 'flex', gap: 6, alignItems: 'center', marginBottom: 5 }}>
                      <StatusPill $status="info">{cluster.label}</StatusPill>
                      <span style={{ fontSize: 10.5, color: 'var(--seogram-muted)' }}>{cluster.keywords.length} keywords</span>
                    </div>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
                      {cluster.keywords.slice(0, 16).map((keyword) => <Chip key={keyword}>{keyword}</Chip>)}
                    </div>
                  </div>
                ))}
              </Panel>
              <Panel>
                <PanelHeader><div><PanelTitle>Questions</PanelTitle><PanelDescription>Question-style suggestions and seeds. Useful for FAQ and informational content.</PanelDescription></div></PanelHeader>
                {result.questions.length ? (
                  <ul style={{ margin: 0, paddingLeft: 18, display: 'grid', gap: 6 }}>
                    {result.questions.map((question) => <li key={question} style={{ fontSize: 11.5, lineHeight: 1.6 }}>{question}</li>)}
                  </ul>
                ) : <Hint>No questions detected for this seed.</Hint>}
                {result.longTail.length ? (
                  <div style={{ marginTop: 14 }}>
                    <div style={{ fontSize: 9.5, fontWeight: 700, letterSpacing: '0.07em', textTransform: 'uppercase', color: 'var(--seogram-muted)', marginBottom: 6 }}>Long-tail variations</div>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
                      {result.longTail.slice(0, 20).map((keyword) => <Chip key={keyword}>{keyword}</Chip>)}
                    </div>
                  </div>
                ) : null}
              </Panel>
            </Grid>

            <div style={{ height: 14 }} />
            <Panel>
              <PanelHeader><div><PanelTitle>How to use this list</PanelTitle><PanelDescription>Keywords are inputs to content decisions, not a to-do list of pages.</PanelDescription></div></PanelHeader>
              <ul style={{ margin: 0, paddingLeft: 18, display: 'grid', gap: 8 }}>
                {result.notes.map((note) => <li key={note} style={{ fontSize: 11.5, lineHeight: 1.65 }}>{note}</li>)}
              </ul>
            </Panel>

            <div style={{ height: 14 }} />
            <LearnPanel
              items={[
                {
                  title: 'Search volume is a provider estimate',
                  what: 'Volume estimates how often a query is searched in a location over a period.',
                  why: 'It helps prioritise demand, but it is modelled data, not a count from Google.',
                  how: 'SEOGram only shows volume when DataForSEO is configured. Otherwise the field says unavailable.',
                  interpret: 'Treat volume as directional. A low-volume, high-intent query can be more valuable than a broad head term.',
                  improve: 'Validate demand with Search Console impressions, paid search data, or sales conversations.',
                  example: 'Example: A tool may show 1,000 searches while Search Console records 300 impressions for the pages that actually rank.',
                },
                {
                  title: 'Intent beats volume',
                  what: 'Intent describes whether a searcher wants to learn, compare, buy, or find a specific site.',
                  why: 'The wrong intent produces traffic that never converts.',
                  how: 'SEOGram classifies obvious patterns and marks estimated intent. Provider intent is labelled separately.',
                  interpret: 'Informational queries need education. Commercial queries need comparison. Transactional queries need a clear action.',
                  improve: 'Map one primary intent per page and satisfy it above the fold.',
                  example: 'Example: “enterprise crm implementation” may have low volume but far higher commercial intent than “what is crm”.',
                },
                {
                  title: 'Build topic clusters, not orphan pages',
                  what: 'A cluster is a pillar page plus supporting pages that cover related questions.',
                  why: 'Clusters build topical depth and internal linking opportunities.',
                  how: 'SEOGram groups suggestions by shared modifiers and question patterns.',
                  interpret: 'A cluster with twenty thin pages is worse than five useful ones.',
                  improve: 'Create pages only when you can add original value. Link supporting pages to the pillar and to each other.',
                  example: 'Example: Five thin pages targeting “CRM for real estate” variants compete with each other; one deep page plus supporting FAQs works better.',
                },
              ]}
            />
          </>
        ) : null}

        {!result && !loading && !error ? (
          <Panel>
            <PanelHeader><div><PanelTitle>What is available for free</PanelTitle><PanelDescription>Transparent data sources, no fake metrics.</PanelDescription></div></PanelHeader>
            <Grid $min="220px">
              <StatTile><div className="label">Suggestions</div><div className="value" style={{ fontSize: 15 }}>Google Autocomplete</div><div className="hint">Real query completions from Google’s public endpoint.</div></StatTile>
              <StatTile><div className="label">Intent</div><div className="value" style={{ fontSize: 15 }}>Rule-based</div><div className="hint">Deterministic patterns, labelled as estimated.</div></StatTile>
              <StatTile><div className="label">Provider metrics</div><div className="value" style={{ fontSize: 15 }}>Optional</div><div className="hint">Volume, CPC, and difficulty require DataForSEO credentials.</div></StatTile>
              <StatTile><div className="label">Invented data</div><div className="value" style={{ fontSize: 15 }}>Never</div><div className="hint">Unavailable metrics are shown as unavailable.</div></StatTile>
            </Grid>
          </Panel>
        ) : null}
      </Container>
    </ToolPage>
  );
}

const cell: React.CSSProperties = { padding: '8px 10px', borderBottom: '1px solid var(--seogram-border-light)', lineHeight: 1.5, overflowWrap: 'anywhere' };
