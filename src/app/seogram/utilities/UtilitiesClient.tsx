'use client';

import React, { useState } from 'react';
import { AlertTriangle, ArrowRight, Braces, Code, Globe2, ImageIcon, Info, Link2, ScanLine, Server, ShieldCheck, Smartphone } from 'lucide-react';
import type { UtilityResult, UtilityTool } from '@/types/seogram';
import { ApiClientError, postSeoGram, toCsv } from '@/lib/seogram/client/api';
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
  NotesList,
  Panel,
  PanelDescription,
  PanelHeader,
  PanelTitle,
  ReportActions,
  ResultTable,
  SpinnerText,
  StatTile,
  StatusPill,
  SubmitButton,
  TechnicalIssues,
  ToolHero,
  ToolPage,
} from '@/components/seogram/ui';

const TOOLS: { id: UtilityTool; label: string; description: string; icon: React.ComponentType<{ size?: number; style?: React.CSSProperties }> }[] = [
  { id: 'status', label: 'HTTP status', description: 'Status code, final URL, redirects, and timing.', icon: ScanLine },
  { id: 'headers', label: 'HTTP headers', description: 'Compression, caching, HSTS, CSP, and frame protection.', icon: Server },
  { id: 'dns', label: 'DNS lookup', description: 'A, AAAA, CNAME, MX, NS, and TXT records.', icon: Globe2 },
  { id: 'ssl', label: 'SSL certificate', description: 'Issuer, dates, SANs, chain trust, and hostname match.', icon: ShieldCheck },
  { id: 'rdap', label: 'Domain age / RDAP', description: 'Creation, update, expiry, registrar, and status.', icon: Info },
  { id: 'favicon', label: 'Favicon', description: 'Declared icons and /favicon.ico fallback.', icon: ImageIcon },
  { id: 'html', label: 'HTML source', description: 'Doctype, language, size, headings, and source sample.', icon: Code },
  { id: 'metadata', label: 'Metadata', description: 'Title, description, canonical, social tags, and robots.', icon: Braces },
  { id: 'images', label: 'Image SEO', description: 'Alt text, formats, dimensions, and lazy loading.', icon: ImageIcon },
  { id: 'links', label: 'Link inventory', description: 'Internal, external, nofollow, and anchor text.', icon: Link2 },
  { id: 'mobile', label: 'Mobile readiness', description: 'Viewport, responsive images, and static mobile signals.', icon: Smartphone },
];

function utilityCsv(result: UtilityResult): string {
  return toCsv([
    ['Tool', result.tool],
    ['Target', result.target],
    ['Checked at', result.checkedAt],
    [],
    ['Summary', 'Value', 'Status'],
    ...result.summary.map((item) => [item.label, item.value, item.status ?? '']),
  ]);
}

export function UtilitiesClient() {
  const [tool, setTool] = useState<UtilityTool>('status');
  const [url, setUrl] = useState('');
  const [result, setResult] = useState<UtilityResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<ApiClientError | null>(null);
  const active = TOOLS.find((item) => item.id === tool) ?? TOOLS[0];

  async function run(event: React.FormEvent) {
    event.preventDefault();
    if (!url.trim()) {
      setError(new ApiClientError('Enter a URL or domain.', 'INVALID_INPUT'));
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const response = await postSeoGram<UtilityResult>('utility', { tool, url: url.trim() });
      setResult(response);
    } catch (caught) {
      setError(caught instanceof ApiClientError ? caught : new ApiClientError('The utility check failed.'));
      setResult(null);
    } finally {
      setLoading(false);
    }
  }

  return (
    <ToolPage>
      <Container>
        <ToolHero
          title="SEO utilities"
          lead="Eleven quick, focused checks for status codes, headers, DNS, TLS, domain registration, favicons, HTML, metadata, images, links, and mobile signals."
          chips={['11 free tools', 'Real protocol data', 'SSRF-protected', 'No sign-up']}
        />

        <Panel>
          <form onSubmit={run}>
            <Grid $min="220px">
              <Field>
                <Label htmlFor="utility-tool">Tool</Label>
                <select
                  id="utility-tool"
                  value={tool}
                  onChange={(event) => setTool(event.target.value as UtilityTool)}
                  style={{ width: '100%', height: 42, padding: '0 12px', borderRadius: 8, border: '1px solid var(--seogram-border)', background: 'var(--seogram-card)', color: 'var(--seogram-text)', fontSize: 13, font: 'inherit' }}
                >
                  {TOOLS.map((item) => <option key={item.id} value={item.id}>{item.label} — {item.description}</option>)}
                </select>
              </Field>
              <Field>
                <Label htmlFor="utility-url">URL or domain</Label>
                <Input
                  id="utility-url"
                  value={url}
                  onChange={(event) => setUrl(event.target.value)}
                  placeholder={tool === 'dns' || tool === 'rdap' ? 'example.com' : 'https://example.com'}
                  required
                />
                <Hint>
                  {tool === 'dns' || tool === 'rdap'
                    ? 'Enter a public domain. Private and reserved hosts are blocked.'
                    : 'Only http and https on ports 80 and 443 are allowed.'}
                </Hint>
              </Field>
              <Field style={{ justifyContent: 'flex-end' }}>
                <SubmitButton type="submit" disabled={loading}>
                  {loading ? 'Running…' : `Run ${active.label}`}
                  <ArrowRight size={14} />
                </SubmitButton>
              </Field>
            </Grid>
          </form>
        </Panel>

        <div style={{ height: 16 }} />
        <Grid $min="165px">
          {TOOLS.map((item) => {
            const Icon = item.icon;
            const selected = item.id === tool;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => { setTool(item.id); setResult(null); setError(null); }}
                style={{
                  textAlign: 'left',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 6,
                  padding: '11px 12px',
                  borderRadius: 9,
                  border: `1px solid ${selected ? 'var(--seogram-text)' : 'var(--seogram-border)'}`,
                  background: selected ? 'var(--seogram-surface-hover)' : 'var(--seogram-card)',
                  cursor: 'pointer',
                  font: 'inherit',
                  minHeight: 88,
                }}
              >
                <Icon size={15} style={{ opacity: 0.7 }} />
                <span style={{ fontSize: 11.5, fontWeight: 650 }}>{item.label}</span>
                <span style={{ fontSize: 10.5, lineHeight: 1.5, color: 'var(--seogram-secondary)' }}>{item.description}</span>
              </button>
            );
          })}
        </Grid>

        <div style={{ height: 16 }} />

        {error ? (
          <ErrorBox role="alert">
            <AlertTriangle size={16} style={{ flexShrink: 0, marginTop: 1 }} />
            <div><strong>{error.message}</strong>{error.detail ? <span>{error.detail}</span> : null}</div>
          </ErrorBox>
        ) : null}

        {loading ? <SpinnerText>Running the {active.label.toLowerCase()} check against the live target.</SpinnerText> : null}

        {result ? (
          <>
            <Panel>
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: 16, flexWrap: 'wrap', alignItems: 'flex-start' }}>
                <div>
                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 8 }}>
                    <Chip>{result.tool}</Chip>
                    <Chip>{new Date(result.checkedAt).toLocaleString()}</Chip>
                    <Chip>{result.durationMs < 1 ? '<1' : result.durationMs} ms</Chip>
                  </div>
                  <div style={{ fontSize: 14, fontWeight: 650, overflowWrap: 'anywhere' }}>{result.target}</div>
                </div>
                <ReportActions
                  filename={`seogram-${result.tool}.json`}
                  content={JSON.stringify(result, null, 2)}
                  json={result}
                  csv={utilityCsv(result)}
                  mimeType="application/json"
                />
              </div>
              <div style={{ height: 14 }} />
              <Grid $min="170px">
                {result.summary.map((item) => (
                  <StatTile key={item.label}>
                    <div className="label">{item.label}</div>
                    <div className="value" style={{ fontSize: item.value.length > 22 ? 12.5 : 18 }}>{item.value}</div>
                    {item.status ? <div style={{ marginTop: 5 }}><StatusPill $status={item.status}>{item.status === 'pass' ? 'ok' : item.status}</StatusPill></div> : null}
                  </StatTile>
                ))}
              </Grid>
            </Panel>

            <div style={{ height: 14 }} />
            {result.tables.map((table) => <div key={table.title} style={{ marginBottom: 14 }}><ResultTable table={table} /></div>)}

            {result.blocks.length ? (
              <Panel>
                <PanelHeader><div><PanelTitle>{result.blocks[0].title}</PanelTitle><PanelDescription>Raw source as delivered to SEOGram. Review before reusing.</PanelDescription></div></PanelHeader>
                <pre style={{ margin: 0, padding: 14, borderRadius: 8, background: 'var(--seogram-code-bg)', color: 'var(--seogram-code-text)', fontSize: 10.5, lineHeight: 1.6, overflowX: 'auto', maxHeight: 460 }}>
                  <code>{result.blocks[0].content}</code>
                </pre>
              </Panel>
            ) : null}

            {result.issues.length ? (
              <>
                <div style={{ height: 14 }} />
                <TechnicalIssues issues={result.issues} />
              </>
            ) : null}
            {result.notes.length ? (
              <>
                <div style={{ height: 14 }} />
                <NotesList notes={result.notes} />
              </>
            ) : null}

            <div style={{ height: 14 }} />
            <LearnPanel
              items={[
                {
                  title: `About the ${active.label} check`,
                  what: active.description,
                  why: 'Small protocol-level problems often explain bigger SEO symptoms: slow responses, failed canonicalisation, mixed content, or unreachable pages.',
                  how: 'SEOGram performs a direct, SSRF-protected request and reports the exact fields it received. Nothing is inferred from the URL alone.',
                  interpret: 'Look for warnings first. A single warning is not always urgent, but a failed status or invalid certificate is.',
                  improve: 'Apply the fix in the issues panel, then re-run the check to confirm the measured result changed.',
                  example: 'Example: A 200 status with a 3.4 s TTFB tells you the page exists but the server or cache is the bottleneck.',
                },
                {
                  title: 'Why SEOGram blocks private addresses',
                  what: 'SSRF protection prevents a public tool from being used to reach internal services, localhost, or cloud metadata endpoints.',
                  why: 'Without it, an attacker could use the server to probe infrastructure that is not meant to be public.',
                  how: 'SEOGram validates the scheme, port, hostname, and resolved IP addresses, and re-validates on redirects.',
                  interpret: 'A blocked URL is a safety decision, not a statement about the website.',
                  improve: 'Use a public staging domain or host the target behind authentication outside SEOGram.',
                  example: 'Example: A request for http://169.254.169.254 would reach cloud metadata, so SEOGram rejects it before making a connection.',
                },
              ]}
            />
          </>
        ) : null}

        {!result && !loading && !error ? (
          <Panel>
            <PanelHeader><div><PanelTitle>Pick a diagnostic</PanelTitle><PanelDescription>Every utility is free and requires no account.</PanelDescription></div></PanelHeader>
            <Grid $min="210px">
              <StatTile><div className="label">Not sure where to start?</div><div className="value" style={{ fontSize: 14 }}>Run HTTP status</div><div className="hint">Confirms the page is reachable before anything else.</div></StatTile>
              <StatTile><div className="label">Suspicious redirects?</div><div className="value" style={{ fontSize: 14 }}>Run HTTP headers</div><div className="hint">Inspect cache, compression, and security headers.</div></StatTile>
              <StatTile><div className="label">Certificate warning?</div><div className="value" style={{ fontSize: 14 }}>Run SSL</div><div className="hint">Read the certificate dates, issuer, and trust chain.</div></StatTile>
              <StatTile><div className="label">New domain?</div><div className="value" style={{ fontSize: 14 }}>Run RDAP</div><div className="hint">Verify registration dates before buying or partnering.</div></StatTile>
            </Grid>
          </Panel>
        ) : null}
      </Container>
    </ToolPage>
  );
}
