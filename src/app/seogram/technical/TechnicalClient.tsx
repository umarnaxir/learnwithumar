'use client';

import React, { useState } from 'react';
import { AlertTriangle, ArrowRight, Braces, FileCode2, FolderTree, GitCompareArrows, Link2Off, SearchCheck, ShieldCheck, Tags } from 'lucide-react';
import type { TechnicalResult, TechnicalTool } from '@/types/seogram';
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
  Select,
  SpinnerText,
  StatTile,
  StatusPill,
  SubmitButton,
  TechnicalIssues,
  ToolHero,
  ToolPage,
} from '@/components/seogram/ui';

const TOOLS: { id: TechnicalTool; label: string; description: string; icon: React.ComponentType<{ size?: number; style?: React.CSSProperties }> }[] = [
  { id: 'robots', label: 'robots.txt', description: 'Parse directives, sitemaps, and blocked paths.', icon: FileCode2 },
  { id: 'sitemap', label: 'XML sitemap', description: 'Validate URL sets, indexes, and common errors.', icon: FolderTree },
  { id: 'canonical', label: 'Canonical URLs', description: 'Check canonical count, targets, and consistency.', icon: Tags },
  { id: 'redirects', label: 'Redirect chains', description: 'Trace hops, loops, and redirect types.', icon: GitCompareArrows },
  { id: 'broken-links', label: 'Broken links', description: 'Probe internal and external links on a page.', icon: Link2Off },
  { id: 'indexability', label: 'Indexability', description: 'Combine robots, meta robots, X-Robots-Tag, and canonicals.', icon: SearchCheck },
  { id: 'schema', label: 'Structured data', description: 'Inventory JSON-LD types and validation errors.', icon: Braces },
  { id: 'hreflang', label: 'Hreflang', description: 'Check language and region annotations.', icon: ShieldCheck },
];

function technicalCsv(result: TechnicalResult): string {
  return toCsv([
    ['Tool', result.tool],
    ['Target', result.target],
    ['Checked at', result.checkedAt],
    [],
    ['Summary', 'Value', 'Status'],
    ...result.summary.map((item) => [item.label, item.value, item.status ?? '']),
  ]);
}

export function TechnicalClient() {
  const [tool, setTool] = useState<TechnicalTool>('robots');
  const [url, setUrl] = useState('');
  const [maxLinks, setMaxLinks] = useState('25');
  const [result, setResult] = useState<TechnicalResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<ApiClientError | null>(null);
  const active = TOOLS.find((item) => item.id === tool) ?? TOOLS[0];

  async function run(event: React.FormEvent) {
    event.preventDefault();
    if (!url.trim()) {
      setError(new ApiClientError('Enter a URL.', 'INVALID_INPUT'));
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const response = await postSeoGram<TechnicalResult>('technical', {
        tool,
        url: url.trim(),
        maxLinks: Number(maxLinks),
      });
      setResult(response);
    } catch (caught) {
      setError(caught instanceof ApiClientError ? caught : new ApiClientError('The technical check failed.'));
      setResult(null);
    } finally {
      setLoading(false);
    }
  }

  return (
    <ToolPage>
      <Container>
        <ToolHero
          title="Technical SEO tools"
          lead="Eight focused checks for crawlability, indexation, canonicalisation, redirects, broken links, structured data, and international targeting. Every result includes evidence and a fix."
          chips={['8 tools', 'Real requests', 'Safe link probing', 'Learning built in']}
        />

        <Panel>
          <form onSubmit={run}>
            <Grid $min="200px">
              <Field style={{ gridColumn: '1 / -1' }}>
                <Label htmlFor="tech-tool">Tool</Label>
                <Select id="tech-tool" value={tool} onChange={(event) => setTool(event.target.value as TechnicalTool)}>
                  {TOOLS.map((item) => <option key={item.id} value={item.id}>{item.label} — {item.description}</option>)}
                </Select>
              </Field>
              <Field>
                <Label htmlFor="tech-url">URL</Label>
                <Input id="tech-url" type="url" value={url} onChange={(event) => setUrl(event.target.value)} placeholder={tool === 'robots' || tool === 'sitemap' ? 'https://example.com' : 'https://example.com/page'} required />
                <Hint>{tool === 'robots' || tool === 'sitemap' ? 'Uses the origin of this URL.' : 'The exact page is requested.'}</Hint>
              </Field>
              {tool === 'broken-links' ? (
                <Field>
                  <Label htmlFor="tech-links">Links to probe</Label>
                  <Select id="tech-links" value={maxLinks} onChange={(event) => setMaxLinks(event.target.value)}>
                    <option value="10">10 links</option>
                    <option value="25">25 links</option>
                    <option value="40">40 links</option>
                    <option value="50">50 links</option>
                  </Select>
                </Field>
              ) : null}
              <Field style={{ justifyContent: 'flex-end' }}>
                <SubmitButton type="submit" disabled={loading}>
                  {loading ? 'Checking…' : `Run ${active.label}`}
                  <ArrowRight size={14} />
                </SubmitButton>
              </Field>
            </Grid>
          </form>
        </Panel>

        <div style={{ height: 16 }} />
        <Grid $min="180px">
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
                  gap: 9,
                  alignItems: 'flex-start',
                  padding: '11px 12px',
                  borderRadius: 9,
                  border: `1px solid ${selected ? 'var(--seogram-text)' : 'var(--seogram-border)'}`,
                  background: selected ? 'var(--seogram-surface-hover)' : 'var(--seogram-card)',
                  cursor: 'pointer',
                  font: 'inherit',
                }}
              >
                <Icon size={15} style={{ opacity: 0.7, marginTop: 1, flexShrink: 0 }} />
                <span>
                  <span style={{ display: 'block', fontSize: 11.5, fontWeight: 650 }}>{item.label}</span>
                  <span style={{ display: 'block', fontSize: 10.5, lineHeight: 1.5, color: 'var(--seogram-secondary)', marginTop: 2 }}>{item.description}</span>
                </span>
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

        {loading ? <SpinnerText>Requesting the target and applying the {active.label.toLowerCase()} checks.</SpinnerText> : null}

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
                  csv={technicalCsv(result)}
                  mimeType="application/json"
                />
              </div>
              <div style={{ height: 14 }} />
              <Grid $min="170px">
                {result.summary.map((item) => (
                  <StatTile key={item.label}>
                    <div className="label">{item.label}</div>
                    <div className="value" style={{ fontSize: item.value.length > 20 ? 13 : 18 }}>{item.value}</div>
                    {item.hint ? <div className="hint">{item.hint}</div> : null}
                    {item.status ? <div style={{ marginTop: 5 }}><StatusPill $status={item.status}>{item.status === 'pass' ? 'ok' : item.status}</StatusPill></div> : null}
                  </StatTile>
                ))}
              </Grid>
            </Panel>

            <div style={{ height: 14 }} />
            {result.tables.map((table) => <div key={table.title} style={{ marginBottom: 14 }}><ResultTable table={table} /></div>)}

            {result.blocks.length ? (
              <Panel>
                <PanelHeader><div><PanelTitle>{result.blocks[0].title}</PanelTitle><PanelDescription>Raw content as returned by the server. Review before copying into production.</PanelDescription></div></PanelHeader>
                <pre style={{ margin: 0, padding: 14, borderRadius: 8, background: 'var(--seogram-code-bg)', color: 'var(--seogram-code-text)', fontSize: 10.5, lineHeight: 1.6, overflowX: 'auto', maxHeight: 460 }}>
                  <code>{result.blocks[0].content}</code>
                </pre>
                {result.blocks.length > 1 ? (
                  <div style={{ marginTop: 10 }}>
                    {result.blocks.slice(1).map((block) => (
                      <details key={block.title} style={{ marginTop: 8 }}>
                        <summary style={{ cursor: 'pointer', fontSize: 11.5, fontWeight: 600 }}>{block.title}</summary>
                        <pre style={{ margin: '8px 0 0', padding: 14, borderRadius: 8, background: 'var(--seogram-code-bg)', color: 'var(--seogram-code-text)', fontSize: 10.5, lineHeight: 1.6, overflowX: 'auto', maxHeight: 360 }}>
                          <code>{block.content}</code>
                        </pre>
                      </details>
                    ))}
                  </div>
                ) : null}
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
                  title: `How the ${active.label} check works`,
                  what: active.description,
                  why: 'This check catches a specific class of technical problem that can block discovery, split signals, or waste crawl budget.',
                  how: 'SEOGram fetches the relevant resource safely, parses it deterministically, and reports measured evidence rather than a vague pass or fail.',
                  interpret: 'Read the summary first, then the detail table. A warning is worth fixing but may not be urgent.',
                  improve: 'Apply the fix shown with each issue, deploy it, and re-run the check. Compare the evidence before and after.',
                  example: 'Example: A canonical pointing to a redirected URL splits signals; point it at the final 200 URL instead.',
                },
                {
                  title: 'Crawl controls are directives, not guarantees',
                  what: 'robots.txt controls crawling. Meta robots and X-Robots-Tag control indexing. Canonicals consolidate duplicate URLs.',
                  why: 'Using the wrong control can hide a page from search or keep a duplicate indexable.',
                  how: 'SEOGram evaluates these signals together in the indexability tool.',
                  interpret: 'robots.txt disallow does not remove a URL from the index. Use noindex for that, and allow crawling so the noindex can be seen.',
                  improve: 'Document which URLs should be public, private, or consolidated. Apply one consistent control per intent.',
                  example: 'Example: A page blocked in robots.txt can still appear in results with a snippet; a noindex directive requires crawling to be seen.',
                },
              ]}
            />
          </>
        ) : null}

        {!result && !loading && !error ? (
          <Panel>
            <PanelHeader><div><PanelTitle>Start with the problem, not the tool</PanelTitle><PanelDescription>Common symptoms and the check that finds the cause.</PanelDescription></div></PanelHeader>
            <Grid $min="230px">
              {[
                ['Pages not appearing in search', 'Indexability + robots.txt + sitemap'],
                ['Wrong URL ranking', 'Canonical URLs + redirects'],
                ['Traffic dropped after a migration', 'Redirects + broken links + sitemap'],
                ['Duplicate content across regions', 'Hreflang + canonical URLs'],
                ['Rich results disappeared', 'Structured data'],
              ].map(([symptom, solution]) => (
                <StatTile key={symptom}>
                  <div className="label">{symptom}</div>
                  <div className="value" style={{ fontSize: 13.5, lineHeight: 1.4 }}>{solution}</div>
                </StatTile>
              ))}
            </Grid>
          </Panel>
        ) : null}
      </Container>
    </ToolPage>
  );
}
