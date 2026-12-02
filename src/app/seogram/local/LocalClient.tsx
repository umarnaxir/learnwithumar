'use client';

import React, { useState } from 'react';
import { AlertTriangle, ArrowRight, MapPin } from 'lucide-react';
import type { LocalAuditResult } from '@/types/seogram';
import { ApiClientError, postSeoGram, toCsv } from '@/lib/seogram/client/api';
import { Container } from '@/components/ui/primitives';
import {
  ChecksList,
  Chip,
  ErrorBox,
  Field,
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
  SpinnerText,
  StatTile,
  StatusPill,
  SubmitButton,
  ToolHero,
  ToolPage,
} from '@/components/seogram/ui';

function localCsv(result: LocalAuditResult): string {
  return toCsv([
    ['Check', 'Status', 'Severity', 'Value', 'How to fix'],
    ...result.checks.map((check) => [check.label, check.status, check.severity, check.value, check.howToFix]),
  ]);
}

export function LocalClient() {
  const [url, setUrl] = useState('');
  const [businessName, setBusinessName] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [city, setCity] = useState('');
  const [service, setService] = useState('');
  const [result, setResult] = useState<LocalAuditResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<ApiClientError | null>(null);

  async function run(event: React.FormEvent) {
    event.preventDefault();
    if (!url.trim()) {
      setError(new ApiClientError('Enter the business page URL.', 'INVALID_INPUT'));
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const response = await postSeoGram<LocalAuditResult>('local', {
        url: url.trim(),
        businessName: businessName.trim() || undefined,
        phone: phone.trim() || undefined,
        address: address.trim() || undefined,
        city: city.trim() || undefined,
        service: service.trim() || undefined,
      });
      setResult(response);
    } catch (caught) {
      setError(caught instanceof ApiClientError ? caught : new ApiClientError('Local audit failed.'));
      setResult(null);
    } finally {
      setLoading(false);
    }
  }

  return (
    <ToolPage>
      <Container>
        <ToolHero
          title="Local SEO audit"
          lead="Check LocalBusiness schema, NAP consistency signals, tap-to-call, map embeds, service-area content, and location relevance on a real page. This does not query Google Maps rankings."
          chips={['LocalBusiness schema', 'NAP checks', 'No fake map ranks', 'Free']}
        />

        <Panel>
          <form onSubmit={run}>
            <Grid $min="180px">
              <Field style={{ gridColumn: '1 / -1' }}>
                <Label htmlFor="local-url">Business page URL</Label>
                <Input id="local-url" type="url" value={url} onChange={(event) => setUrl(event.target.value)} placeholder="https://example.com/contact" required />
              </Field>
              <Field>
                <Label htmlFor="local-name">Business name (optional)</Label>
                <Input id="local-name" value={businessName} onChange={(event) => setBusinessName(event.target.value)} placeholder="Acme Plumbing" maxLength={160} />
              </Field>
              <Field>
                <Label htmlFor="local-phone">Phone (optional)</Label>
                <Input id="local-phone" value={phone} onChange={(event) => setPhone(event.target.value)} placeholder="+1 512 555 0100" maxLength={40} />
              </Field>
              <Field>
                <Label htmlFor="local-city">City / area (optional)</Label>
                <Input id="local-city" value={city} onChange={(event) => setCity(event.target.value)} placeholder="Austin" maxLength={120} />
              </Field>
              <Field>
                <Label htmlFor="local-address">Street address (optional)</Label>
                <Input id="local-address" value={address} onChange={(event) => setAddress(event.target.value)} placeholder="100 Main Street" maxLength={240} />
              </Field>
              <Field>
                <Label htmlFor="local-service">Primary service (optional)</Label>
                <Input id="local-service" value={service} onChange={(event) => setService(event.target.value)} placeholder="Emergency plumbing" maxLength={160} />
              </Field>
              <Field style={{ justifyContent: 'flex-end' }}>
                <SubmitButton type="submit" disabled={loading}>
                  {loading ? 'Checking local signals…' : 'Run local audit'}
                  <ArrowRight size={14} />
                </SubmitButton>
              </Field>
            </Grid>
          </form>
          <Hint style={{ display: 'block', marginTop: 10 }}>
            Providing the real business details lets SEOGram compare what is visible and marked up. Leave fields blank to inspect the page’s own data.
          </Hint>
        </Panel>

        <div style={{ height: 18 }} />

        {error ? (
          <ErrorBox role="alert">
            <AlertTriangle size={16} style={{ flexShrink: 0, marginTop: 1 }} />
            <div><strong>{error.message}</strong>{error.detail ? <span>{error.detail}</span> : null}</div>
          </ErrorBox>
        ) : null}

        {loading ? <SpinnerText>Fetching the page and inspecting LocalBusiness markup.</SpinnerText> : null}

        {result ? (
          <>
            <Panel>
              <div style={{ display: 'flex', gap: 22, flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                <div style={{ display: 'flex', gap: 20, alignItems: 'center', flexWrap: 'wrap' }}>
                  <ScoreRing score={result.score} label="Local" />
                  <div>
                    <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 7 }}>
                      <Chip $tone="success">Page measured</Chip>
                      <Chip>HTTP {result.meta.status}</Chip>
                      <Chip>{result.meta.finalUrl.replace(/^https?:\/\//, '').split('/')[0]}</Chip>
                    </div>
                    <div style={{ display: 'flex', gap: 7, alignItems: 'center' }}>
                      <MapPin size={16} style={{ opacity: 0.6 }} />
                      <span style={{ fontSize: 15, fontWeight: 650 }}>{result.business.name ?? result.meta.finalUrl}</span>
                    </div>
                    <div style={{ fontSize: 11.5, color: 'var(--seogram-secondary)', marginTop: 3 }}>{result.business.address ?? result.business.city ?? 'No address detected'}</div>
                  </div>
                </div>
                <ReportActions
                  filename={`seogram-local-${new URL(result.meta.finalUrl).hostname}.json`}
                  content={JSON.stringify(result, null, 2)}
                  json={result}
                  csv={localCsv(result)}
                  mimeType="application/json"
                />
              </div>
              <div style={{ height: 16 }} />
              <Grid $min="155px">
                <StatTile><div className="label">Checks passed</div><div className="value">{result.checks.filter((check) => check.status === 'pass').length}/{result.checks.length}</div><div className="hint">{result.issues.length} issues</div></StatTile>
                <StatTile><div className="label">Name found</div><div className="value" style={{ fontSize: 15 }}><StatusPill $status={result.nap.nameFound ? 'pass' : 'fail'}>{result.nap.nameFound ? 'Yes' : 'No'}</StatusPill></div><div className="hint">Visible or in schema</div></StatTile>
                <StatTile><div className="label">Phone found</div><div className="value" style={{ fontSize: 15 }}><StatusPill $status={result.nap.phoneFound ? 'pass' : 'fail'}>{result.nap.phoneFound ? 'Yes' : 'No'}</StatusPill></div><div className="hint">{result.nap.phoneLinks} tel: links</div></StatTile>
                <StatTile><div className="label">Address found</div><div className="value" style={{ fontSize: 15 }}><StatusPill $status={result.nap.addressFound ? 'pass' : 'fail'}>{result.nap.addressFound ? 'Yes' : 'No'}</StatusPill></div><div className="hint">Schema or visible</div></StatTile>
                <StatTile><div className="label">Map embed</div><div className="value" style={{ fontSize: 15 }}>{result.nap.mapEmbed ? 'Yes' : 'No'}</div><div className="hint">Directions / map iframe</div></StatTile>
                <StatTile><div className="label">Contact path</div><div className="value" style={{ fontSize: 15 }}>{result.nap.contactLink ? 'Yes' : 'No'}</div><div className="hint">Contact or booking link</div></StatTile>
              </Grid>
            </Panel>

            <div style={{ height: 14 }} />
            <Grid $min="300px">
              <Panel>
                <PanelHeader>
                  <div>
                    <PanelTitle>Local checks</PanelTitle>
                    <PanelDescription>Open each check for what it means and how to improve it.</PanelDescription>
                  </div>
                </PanelHeader>
                <ChecksList checks={result.checks} />
              </Panel>
              <Panel>
                <PanelHeader><div><PanelTitle>Issues</PanelTitle><PanelDescription>Prioritised by severity.</PanelDescription></div></PanelHeader>
                <IssuesList issues={result.issues} limit={20} />
              </Panel>
              <Panel>
                <PanelHeader><div><PanelTitle>LocalBusiness schema</PanelTitle><PanelDescription>Detected structured data for the business.</PanelDescription></div></PanelHeader>
                <div style={{ fontSize: 11.5, lineHeight: 1.6, marginBottom: 8 }}><strong>Types:</strong> {result.schema.types.join(', ') || 'None detected'}</div>
                {result.schema.localBusiness ? (
                  <>
                    <Row label="Primary type" value={result.schema.localBusiness.type} />
                    <Row label="Fields present" value={result.schema.localBusiness.fields.join(', ') || 'None'} />
                    <Row label="Missing recommended fields" value={result.schema.localBusiness.missing.join(', ') || 'None'} />
                  </>
                ) : (
                  <Hint>No LocalBusiness entity was found. Add JSON-LD with the most specific subtype for the business.</Hint>
                )}
              </Panel>
            </Grid>

            <div style={{ height: 14 }} />
            <Panel>
              <PanelHeader><div><PanelTitle>Notes and limits</PanelTitle><PanelDescription>Local SEO is bigger than one page.</PanelDescription></div></PanelHeader>
              <ul style={{ margin: 0, paddingLeft: 18, display: 'grid', gap: 8 }}>
                {result.notes.map((note) => <li key={note} style={{ fontSize: 11.5, lineHeight: 1.65 }}>{note}</li>)}
              </ul>
            </Panel>

            <div style={{ height: 14 }} />
            <LearnPanel
              items={[
                {
                  title: 'What NAP consistency means',
                  what: 'NAP stands for Name, Address, and Phone. Consistency means the same details appear everywhere.',
                  why: 'Search engines use these details to match a page to a business entity. Conflicting details weaken confidence.',
                  how: 'SEOGram compares the supplied details with schema and visible page text.',
                  interpret: 'A match is a good signal, not a ranking guarantee. Google Business Profile verification matters more.',
                  improve: 'Audit your site, GBP, Bing Places, Apple Business Connect, and major directories. Fix old suite numbers and tracking numbers.',
                  example: 'Example: “Suite 4, 100 Main St” on the website and “100 Main Street #4” on Google Business Profile is a consistency problem.',
                },
                {
                  title: 'Schema must describe visible content',
                  what: 'LocalBusiness JSON-LD tells search engines the type, location, hours, and contact details of the business.',
                  why: 'It can improve eligibility for local rich results and helps disambiguate similar business names.',
                  how: 'SEOGram parses JSON-LD and checks for common LocalBusiness fields.',
                  interpret: 'Valid schema that contradicts the page is worse than no schema. Do not mark up a fake address or reviews.',
                  improve: 'Use the most specific subtype, add areaServed for service businesses, and keep hours current.',
                  example: 'Example: JSON-LD listing opening hours that contradict the visible footer erodes trust and may be ignored.',
                },
                {
                  title: 'Local rankings are not page-only',
                  what: 'Local pack rankings depend heavily on proximity, prominence, reviews, and Google Business Profile signals.',
                  why: 'A technically perfect page can still lose to a closer, more reviewed business.',
                  how: 'This tool audits page signals only. It does not query Google Maps or local pack positions.',
                  interpret: 'Use the score to fix controllable page issues, then work on reviews, citations, and profile completeness.',
                  improve: 'Ask genuine customers for reviews, respond to them, and keep service and category information accurate.',
                  example: 'Example: A page optimised for “plumber Austin” will not rank in a nearby suburb without coverage, reviews, and proximity signals.',
                },
              ]}
            />
          </>
        ) : null}

        {!result && !loading && !error ? (
          <Panel>
            <PanelHeader><div><PanelTitle>What this local audit measures</PanelTitle><PanelDescription>Controllable on-page local signals.</PanelDescription></div></PanelHeader>
            <Grid $min="200px">
              {['LocalBusiness schema and subtype', 'Business name, phone, and address presence', 'Tap-to-call links', 'Map or directions embed', 'Contact or booking path', 'Location relevance in title and content'].map((item) => (
                <StatTile key={item}><div className="label">Checked</div><div className="value" style={{ fontSize: 14 }}>{item}</div></StatTile>
              ))}
            </Grid>
          </Panel>
        ) : null}
      </Container>
    </ToolPage>
  );
}

function Row({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10, padding: '6px 0', borderBottom: '1px solid var(--seogram-border-light)', fontSize: 11.5 }}>
      <span style={{ color: 'var(--seogram-secondary)' }}>{label}</span>
      <span style={{ textAlign: 'right', fontWeight: 550, overflowWrap: 'anywhere' }}>{value}</span>
    </div>
  );
}
