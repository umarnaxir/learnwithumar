'use client';

import React, { useState } from 'react';
import { AlertTriangle, ArrowRight, CalendarDays, Globe2, ShieldQuestion } from 'lucide-react';
import type { DomainMetricsResult } from '@/types/seogram';
import { ApiClientError, postSeoGram } from '@/lib/seogram/client/api';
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

const PROPRIETARY = [
  { label: 'Domain Authority (DA)', provider: 'Moz' },
  { label: 'Page Authority (PA)', provider: 'Moz' },
  { label: 'Spam Score', provider: 'Moz' },
  { label: 'Domain Rating (DR)', provider: 'Ahrefs' },
  { label: 'URL Rating (UR)', provider: 'Ahrefs' },
  { label: 'Authority Score', provider: 'Semrush' },
];

export function DomainClient() {
  const [domain, setDomain] = useState('');
  const [result, setResult] = useState<DomainMetricsResult | null>(null);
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
      const response = await postSeoGram<DomainMetricsResult>('domain', { domain: domain.trim() });
      setResult(response);
    } catch (caught) {
      setError(caught instanceof ApiClientError ? caught : new ApiClientError('Domain analysis failed.'));
      setResult(null);
    } finally {
      setLoading(false);
    }
  }

  return (
    <ToolPage>
      <Container>
        <ToolHero
          title="Domain overview"
          lead="Registration data from RDAP plus real domain and backlink metrics when a supported provider is connected. Domain age is factual; authority scores are never guessed."
          chips={['RDAP domain age', 'Provider-backed rank', 'No DA invention', 'JSON export']}
        />

        <Panel>
          <form onSubmit={run}>
            <Grid $min="240px">
              <Field>
                <Label htmlFor="domain-input">Domain</Label>
                <Input id="domain-input" value={domain} onChange={(event) => setDomain(event.target.value)} placeholder="example.com" required />
                <Hint>Enter a root domain such as example.com. SEOGram validates it and blocks private hosts.</Hint>
              </Field>
              <Field style={{ justifyContent: 'flex-end' }}>
                <SubmitButton type="submit" disabled={loading}>
                  {loading ? 'Loading domain data…' : 'Analyse domain'}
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

        {loading ? <SpinnerText>Querying RDAP and any configured domain provider.</SpinnerText> : null}

        {result ? (
          <>
            <Panel>
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: 16, flexWrap: 'wrap', alignItems: 'flex-start' }}>
                <div>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 9 }}>
                    <Chip $tone="success">RDAP registry data</Chip>
                    <Chip>{result.metrics.filter((metric) => metric.availability === 'available').length} provider metrics</Chip>
                    <Chip>{new Date(result.checkedAt).toLocaleString()}</Chip>
                  </div>
                  <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                    <Globe2 size={20} style={{ opacity: 0.65 }} />
                    <span style={{ fontSize: 19, fontWeight: 650, letterSpacing: '-0.025em', overflowWrap: 'anywhere' }}>{result.domain}</span>
                  </div>
                </div>
                <ReportActions
                  filename={`seogram-domain-${result.domain}.json`}
                  content={JSON.stringify(result, null, 2)}
                  json={result}
                  mimeType="application/json"
                />
              </div>

              <div style={{ height: 16 }} />
              <Grid $min="165px">
                {result.metrics.map((metric) => (
                  <StatTile key={metric.id}>
                    <div className="label">{metric.label}</div>
                    <div className="value" style={{ fontSize: metric.value && metric.value.length > 12 ? 15 : 20 }}>
                      {metric.availability === 'available' && metric.value !== null ? metric.value : 'Unavailable'}
                    </div>
                    <div className="hint">{metric.note ?? (metric.availability === 'available' ? metric.provider : 'Connect a supported data provider')}</div>
                  </StatTile>
                ))}
              </Grid>
              {result.metrics.every((metric) => metric.availability === 'unavailable') ? (
                <div style={{ marginTop: 12 }}>
                  <DataUnavailable
                    message="Data unavailable – connect a supported data provider."
                    detail="Backlink counts, domain rank, and organic estimates require DataForSEO credentials. SEOGram does not substitute made-up values."
                  />
                </div>
              ) : null}
            </Panel>

            <div style={{ height: 14 }} />
            <Grid $min="300px">
              <Panel>
                <PanelHeader><div><PanelTitle>Registration data</PanelTitle><PanelDescription>From the authoritative RDAP registry. Privacy redaction can hide registrant details.</PanelDescription></div></PanelHeader>
                {result.domainAge ? (
                  <>
                    <Row label="Status" value={result.domainAge.available ? 'Registration data found' : 'Unavailable'} tone={result.domainAge.available ? 'pass' : 'warn'} />
                    <Row label="Created" value={result.domainAge.createdDate ?? 'Unavailable'} />
                    <Row label="Last changed" value={result.domainAge.updatedDate ?? 'Unavailable'} />
                    <Row label="Expires" value={result.domainAge.expiryDate ?? 'Unavailable'} />
                    <Row label="Registrar" value={result.domainAge.registrar ?? 'Unavailable'} />
                    <Row label="Domain age" value={result.domainAge.ageInDays === null ? 'Unavailable' : `${Math.floor(result.domainAge.ageInDays / 365)} years (${result.domainAge.ageInDays.toLocaleString()} days)`} />
                    {result.domainAge.error ? <Hint style={{ display: 'block', marginTop: 8 }}>{result.domainAge.error}</Hint> : null}
                  </>
                ) : <Hint>RDAP data was not returned.</Hint>}
              </Panel>
              <Panel>
                <PanelHeader><div><PanelTitle>Provider notes</PanelTitle><PanelDescription>What comes from where.</PanelDescription></div></PanelHeader>
                <ul style={{ margin: 0, paddingLeft: 18, display: 'grid', gap: 8 }}>
                  {result.providerNotes.map((note) => <li key={note} style={{ fontSize: 11.5, lineHeight: 1.65 }}>{note}</li>)}
                </ul>
              </Panel>
            </Grid>

            <div style={{ height: 14 }} />
            <Panel>
              <PanelHeader>
                <div>
                  <PanelTitle>Authority scores SEOGram will not invent</PanelTitle>
                  <PanelDescription>
                    These are proprietary provider indexes. They appear here as unavailable unless the corresponding provider is integrated.
                  </PanelDescription>
                </div>
                <ShieldQuestion size={18} style={{ opacity: 0.5 }} />
              </PanelHeader>
              <Grid $min="180px">
                {PROPRIETARY.map((item) => (
                  <div key={item.label} style={{ border: '1px solid var(--seogram-border)', borderRadius: 9, padding: 12 }}>
                    <div style={{ fontSize: 9.5, fontWeight: 700, letterSpacing: '0.07em', textTransform: 'uppercase', color: 'var(--seogram-muted)' }}>{item.provider}</div>
                    <div style={{ fontSize: 12, fontWeight: 600, marginTop: 3 }}>{item.label}</div>
                    <div style={{ marginTop: 7 }}><StatusPill $status="info">Unavailable</StatusPill></div>
                    <div style={{ fontSize: 10.5, lineHeight: 1.5, color: 'var(--seogram-muted)', marginTop: 5 }}>Connect {item.provider} to load this metric.</div>
                  </div>
                ))}
              </Grid>
            </Panel>

            <div style={{ height: 14 }} />
            <LearnPanel
              items={[
                {
                  title: 'Domain age is factual, not a ranking score',
                  what: 'Domain age is the time since the current registration was created.',
                  why: 'Older domains often have more history, links, and brand recognition, but age itself is not a direct ranking factor.',
                  how: 'SEOGram reads the creation date from RDAP and calculates the elapsed days.',
                  interpret: 'A new domain can outrank an old one with better content and links. A dropped and re-registered domain resets its registration age.',
                  improve: 'Focus on useful content and earning links. Do not buy an old domain expecting automatic authority.',
                  example: 'Example: A domain registered in 1996 can still rank below a two-year-old site that answers the query better.',
                },
                {
                  title: 'DA, DR, and Authority Score are different indexes',
                  what: 'Moz, Ahrefs, and Semrush each compute their own authority-like score from their own crawl and link data.',
                  why: 'They are useful for relative comparison within one provider, not as Google metrics.',
                  how: 'SEOGram does not approximate them. It labels them unavailable until a provider adapter is connected.',
                  interpret: 'A DA of 40 from Moz and a DR of 40 from Ahrefs do not mean the same thing. Never compare across providers.',
                  improve: 'Choose one provider for tracking, and use real ranking, traffic, and conversion data to judge SEO performance.',
                  example: 'Example: A domain can score 60 DR and 45 DA on the same day because the providers weight different link graphs.',
                },
              ]}
            />
          </>
        ) : null}

        {!result && !loading && !error ? (
          <Panel>
            <PanelHeader><div><PanelTitle>What you can verify for free</PanelTitle><PanelDescription>Facts first, provider metrics second.</PanelDescription></div></PanelHeader>
            <Grid $min="220px">
              <StatTile><div className="label">Registration</div><div className="value" style={{ fontSize: 15 }}>RDAP</div><div className="hint">Creation, update, expiry, registrar, and status codes.</div></StatTile>
              <StatTile><div className="label">Provider rank</div><div className="value" style={{ fontSize: 15 }}>Optional</div><div className="hint">DataForSEO rank and backlink summary.</div></StatTile>
              <StatTile><div className="label">Organic estimates</div><div className="value" style={{ fontSize: 15 }}>Provider only</div><div className="hint">Traffic and keyword counts are modelled provider data.</div></StatTile>
              <StatTile><div className="label">Fabrication</div><div className="value" style={{ fontSize: 15 }}>None</div><div className="hint">Missing data is a visible unavailable state.</div></StatTile>
            </Grid>
          </Panel>
        ) : null}
      </Container>
    </ToolPage>
  );
}

function Row({ label, value, tone }: { label: string; value: React.ReactNode; tone?: 'pass' | 'warn' | 'fail' }) {
  return (
    <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, padding: '7px 0', borderBottom: '1px solid var(--seogram-border-light)', fontSize: 11.5 }}>
      <span style={{ color: 'var(--seogram-secondary)', display: 'inline-flex', gap: 5, alignItems: 'center' }}>{label === 'Created' ? <CalendarDays size={11} /> : null}{label}</span>
      <span style={{ textAlign: 'right', fontWeight: 550, overflowWrap: 'anywhere' }}>{tone ? <StatusPill $status={tone}>{tone === 'pass' ? 'ok' : tone}</StatusPill> : null} {value}</span>
    </div>
  );
}
