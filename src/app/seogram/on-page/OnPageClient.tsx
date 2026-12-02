'use client';

import React, { useState } from 'react';
import { AlertTriangle, ArrowRight, Download } from 'lucide-react';
import type { OnPageResult } from '@/types/seogram';
import { ApiClientError, postSeoGram, toCsv } from '@/lib/seogram/client/api';
import { formatBytes, formatMs, formatNumber } from '@/lib/seogram/utils/text';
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
  SpinnerText,
  StatTile,
  StatusPill,
  SubmitButton,
  Tabs,
  ToolHero,
  ToolPage,
} from '@/components/seogram/ui';

type TabId = 'overview' | 'content' | 'headings' | 'links' | 'schema' | 'checks';

function statusFor(condition: boolean, warn = false): 'pass' | 'warn' | 'fail' {
  return condition ? 'pass' : warn ? 'warn' : 'fail';
}

function Line({ label, value, tone }: { label: string; value: React.ReactNode; tone?: 'pass' | 'warn' | 'fail' }) {
  return (
    <div style={{ display: 'flex', gap: 14, justifyContent: 'space-between', alignItems: 'flex-start', padding: '7px 0', borderBottom: '1px solid var(--seogram-border-light)', fontSize: 11.5 }}>
      <span style={{ color: 'var(--seogram-secondary)', minWidth: 0 }}>{label}</span>
      <span style={{ textAlign: 'right', fontWeight: 550, overflowWrap: 'anywhere', minWidth: 0 }}>
        {tone ? <StatusPill $status={tone}>{tone === 'pass' ? 'ok' : tone}</StatusPill> : null} {value}
      </span>
    </div>
  );
}

function onPageCsv(result: OnPageResult): string {
  return toCsv([
    ['Check', 'Category', 'Severity', 'Status', 'Value', 'Why it matters', 'How to fix'],
    ...result.checks.map((check) => [check.label, check.category, check.severity, check.status, check.value, check.whyItMatters, check.howToFix]),
  ]);
}

export function OnPageClient() {
  const [url, setUrl] = useState('');
  const [keyword, setKeyword] = useState('');
  const [result, setResult] = useState<OnPageResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<ApiClientError | null>(null);
  const [tab, setTab] = useState<TabId>('overview');

  async function run(event: React.FormEvent) {
    event.preventDefault();
    if (!url.trim()) {
      setError(new ApiClientError('Enter a page URL.', 'INVALID_INPUT'));
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const response = await postSeoGram<OnPageResult>('onpage', {
        url: url.trim(),
        targetKeyword: keyword.trim() || undefined,
      });
      setResult(response);
      setTab('overview');
    } catch (caught) {
      setError(caught instanceof ApiClientError ? caught : new ApiClientError('The on-page analysis failed.'));
      setResult(null);
    } finally {
      setLoading(false);
    }
  }

  const page = result?.page;
  const meta = page?.meta;
  const metadata = page?.metadata;
  const content = page?.content;
  const headings = page?.headings;
  const links = page?.links;
  const images = page?.images;

  return (
    <ToolPage>
      <Container>
        <ToolHero
          title="On-page analysis"
          lead="A deep single-page review: metadata and SERP preview, content depth and readability, headings, links, images, structured data, security, and every scored check."
          chips={['One page, full detail', 'SERP preview', 'Readability', 'Exportable']}
        />

        <Panel>
          <form onSubmit={run}>
            <Grid $min="220px">
              <Field style={{ gridColumn: '1 / -1' }}>
                <Label htmlFor="onpage-url">Page URL</Label>
                <Input id="onpage-url" type="url" value={url} onChange={(event) => setUrl(event.target.value)} placeholder="https://example.com/blog/post" required />
              </Field>
              <Field>
                <Label htmlFor="onpage-keyword">Target keyword (optional)</Label>
                <Input id="onpage-keyword" value={keyword} onChange={(event) => setKeyword(event.target.value)} placeholder="e.g. react server components" maxLength={120} />
                <Hint>Adds title, description, H1, and body placement checks.</Hint>
              </Field>
              <Field style={{ justifyContent: 'flex-end' }}>
                <SubmitButton type="submit" disabled={loading}>
                  {loading ? 'Analysing page…' : 'Analyse page'}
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

        {loading ? <SpinnerText>Fetching the page, robots.txt, and parsing the document. Usually under 10 seconds.</SpinnerText> : null}

        {result && page && meta && metadata && content && headings && links && images ? (
          <>
            <Panel>
              <div style={{ display: 'flex', gap: 22, flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                <div style={{ display: 'flex', gap: 20, alignItems: 'center', flexWrap: 'wrap' }}>
                  <ScoreRing score={result.scores.overall} label="On-page" />
                  <div>
                    <div style={{ fontSize: 10, fontWeight: 700, letterSpacing: '0.08em', textTransform: 'uppercase', color: 'var(--seogram-muted)', marginBottom: 5 }}>Page</div>
                    <div style={{ fontSize: 14, fontWeight: 650, overflowWrap: 'anywhere', maxWidth: 520 }}>{meta.finalUrl}</div>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 9 }}>
                      <Chip $tone={meta.status >= 200 && meta.status < 300 ? 'success' : 'warn'}>HTTP {meta.status}</Chip>
                      <Chip>{meta.contentType || 'HTML'}</Chip>
                      <Chip>{formatMs(meta.responseTimeMs)}</Chip>
                      <Chip>{formatBytes(meta.htmlBytes)}</Chip>
                      <Chip>{meta.redirects.length} redirect{meta.redirects.length === 1 ? '' : 's'}</Chip>
                    </div>
                  </div>
                </div>
                <ReportActions
                  filename={`seogram-onpage-${meta.domain}.json`}
                  content={JSON.stringify(result, null, 2)}
                  json={result}
                  csv={onPageCsv(result)}
                  mimeType="application/json"
                />
              </div>
              <div style={{ height: 16 }} />
              <Grid $min="150px">
                <StatTile><div className="label">Words</div><div className="value">{formatNumber(content.wordCount)}</div><div className="hint">{content.readability.label} readability</div></StatTile>
                <StatTile><div className="label">Issues</div><div className="value">{result.summary.totalIssues}</div><div className="hint">{result.summary.critical} critical · {result.summary.high} high</div></StatTile>
                <StatTile><div className="label">Internal links</div><div className="value">{links.uniqueInternal}</div><div className="hint">{links.uniqueExternal} unique external</div></StatTile>
                <StatTile><div className="label">Images missing alt</div><div className="value">{images.missingAlt}</div><div className="hint">{images.total} images total</div></StatTile>
                <StatTile><div className="label">Schema types</div><div className="value" style={{ fontSize: 15 }}>{page.structuredData.types.slice(0, 2).join(', ') || 'None'}</div><div className="hint">{page.structuredData.jsonLdBlocks} JSON-LD blocks</div></StatTile>
              </Grid>
            </Panel>

            <div style={{ height: 14 }} />
            <Tabs
              items={[
                { id: 'overview', label: 'Overview' },
                { id: 'content', label: 'Content' },
                { id: 'headings', label: 'Headings' },
                { id: 'links', label: 'Links & images' },
                { id: 'schema', label: 'Schema & security' },
                { id: 'checks', label: `Checks (${result.checks.length})` },
              ]}
              active={tab}
              onChange={setTab}
            />

            {tab === 'overview' ? (
              <Grid $min="360px">
                <Panel>
                  <PanelHeader><div><PanelTitle>Search result preview</PanelTitle><PanelDescription>Approximate desktop snippet. Google may rewrite it.</PanelDescription></div></PanelHeader>
                  <div style={{ border: '1px solid var(--seogram-border)', borderRadius: 9, padding: 14, background: '#FFFFFF' }}>
                    <div style={{ fontSize: 12.5, color: '#1a0dab', lineHeight: 1.4 }}>{page.serpPreview.title}</div>
                    <div style={{ fontSize: 10.5, color: '#006621', marginTop: 4, overflowWrap: 'anywhere' }}>{page.serpPreview.url}</div>
                    <div style={{ fontSize: 11.5, lineHeight: 1.55, color: '#545454', marginTop: 5 }}>{page.serpPreview.description}</div>
                  </div>
                  <div style={{ marginTop: 12 }}>
                    <Line label="Title length" value={`${metadata.titleLength} characters`} tone={metadata.titleLength >= 30 && metadata.titleLength <= 60 ? 'pass' : 'warn'} />
                    <Line label="Description length" value={`${metadata.descriptionLength} characters`} tone={metadata.descriptionLength >= 70 && metadata.descriptionLength <= 160 ? 'pass' : 'warn'} />
                    <Line label="Canonical" value={metadata.canonical ?? 'Missing'} tone={metadata.canonicalCount === 1 ? 'pass' : 'warn'} />
                    <Line label="Indexable" value={metadata.indexable ? 'Yes' : 'No'} tone={statusFor(metadata.indexable)} />
                    <Line label="Language" value={metadata.language ?? 'Not declared'} tone={statusFor(Boolean(metadata.language), true)} />
                    <Line label="Viewport" value={metadata.viewport ?? 'Missing'} tone={statusFor(Boolean(metadata.viewport))} />
                  </div>
                </Panel>
                <Panel>
                  <PanelHeader><div><PanelTitle>Metadata & social</PanelTitle><PanelDescription>Search and social preview fields.</PanelDescription></div></PanelHeader>
                  <Line label="Title" value={metadata.title ?? 'Missing'} tone={statusFor(Boolean(metadata.title))} />
                  <Line label="Meta description" value={metadata.description ?? 'Missing'} tone={statusFor(Boolean(metadata.description))} />
                  <Line label="Meta robots" value={metadata.metaRobots ?? 'Not set'} />
                  <Line label="X-Robots-Tag" value={metadata.xRobotsTag ?? 'Not set'} />
                  <Line label="og:title" value={metadata.ogTitle ?? 'Missing'} tone={statusFor(Boolean(metadata.ogTitle), true)} />
                  <Line label="og:image" value={metadata.ogImage ?? 'Missing'} tone={statusFor(Boolean(metadata.ogImage), true)} />
                  <Line label="twitter:card" value={metadata.twitterCard ?? 'Missing'} tone={statusFor(Boolean(metadata.twitterCard), true)} />
                  <Line label="Favicon" value={metadata.favicon ?? 'Not declared'} />
                  <Line label="Hreflang" value={metadata.hreflang.length ? `${metadata.hreflang.length} annotations` : 'None'} />
                </Panel>
                <Panel>
                  <PanelHeader><div><PanelTitle>Category scores</PanelTitle><PanelDescription>The same checks grouped by area.</PanelDescription></div></PanelHeader>
                  <CategoryScores categories={result.scores.categories} />
                </Panel>
                <Panel>
                  <PanelHeader><div><PanelTitle>URL structure</PanelTitle><PanelDescription>Readable URLs help users and can help search engines understand hierarchy.</PanelDescription></div></PanelHeader>
                  <Line label="Length" value={`${page.url.length} characters`} tone={page.url.length <= 75 ? 'pass' : 'warn'} />
                  <Line label="Slug" value={page.url.slug || '/'} />
                  <Line label="Query string" value={page.url.hasQuery ? page.url.queryParameters.join(', ') : 'None'} />
                  <Line label="SEO-friendly" value={page.url.isSeoFriendly ? 'Yes' : 'Review'} tone={page.url.isSeoFriendly ? 'pass' : 'warn'} />
                  {page.url.notes.map((note) => <Hint key={note} style={{ display: 'block', marginTop: 8 }}>{note}</Hint>)}
                </Panel>
              </Grid>
            ) : null}

            {tab === 'content' ? (
              <Grid $min="280px">
                <Panel>
                  <PanelHeader><div><PanelTitle>Content depth</PanelTitle><PanelDescription>Measured from visible text in the initial HTML.</PanelDescription></div></PanelHeader>
                  <Line label="Words" value={formatNumber(content.wordCount)} />
                  <Line label="Characters" value={formatNumber(content.characterCount)} />
                  <Line label="Paragraphs" value={String(content.paragraphCount)} />
                  <Line label="Average paragraph" value={`${content.averageParagraphWords} words`} />
                  <Line label="Sentences" value={formatNumber(content.sentenceCount)} />
                  <Line label="Average sentence" value={`${content.averageSentenceWords} words`} />
                  <Line label="Text-to-HTML ratio" value={`${content.textHtmlRatio}%`} tone={content.textHtmlRatio >= 10 ? 'pass' : 'warn'} />
                  <Line label="Readability" value={`${content.readability.score} · ${content.readability.label}`} tone={content.readability.score >= 50 ? 'pass' : 'warn'} />
                  <Hint style={{ display: 'block', marginTop: 9 }}>{content.readability.explanation}</Hint>
                </Panel>
                <Panel>
                  <PanelHeader><div><PanelTitle>Keyword density</PanelTitle><PanelDescription>Top terms after stop-word removal. Density is a diagnostic, not a ranking target.</PanelDescription></div></PanelHeader>
                  {content.keywords.length ? content.keywords.map((item) => (
                    <Line key={item.keyword} label={item.keyword} value={`${item.count}× · ${item.density}%`} />
                  )) : <Hint>No keyword data available.</Hint>}
                  {content.phrases.length ? (
                    <>
                      <div style={{ fontSize: 9.5, fontWeight: 700, letterSpacing: '0.07em', textTransform: 'uppercase', color: 'var(--seogram-muted)', margin: '14px 0 6px' }}>Repeated phrases</div>
                      {content.phrases.slice(0, 8).map((phrase) => <Line key={phrase.phrase} label={phrase.phrase} value={`${phrase.count}×`} />)}
                    </>
                  ) : null}
                </Panel>
                <Panel>
                  <PanelHeader><div><PanelTitle>Questions & opening</PanelTitle><PanelDescription>Question-style headings can align with informational intent.</PanelDescription></div></PanelHeader>
                  {content.questions.length ? (
                    <ul style={{ margin: 0, paddingLeft: 18, display: 'grid', gap: 6 }}>
                      {content.questions.map((question) => <li key={question} style={{ fontSize: 11.5, lineHeight: 1.6 }}>{question}</li>)}
                    </ul>
                  ) : <Hint>No question-style headings or sentences detected.</Hint>}
                  {content.firstParagraphExcerpt ? (
                    <div style={{ marginTop: 14 }}>
                      <div style={{ fontSize: 9.5, fontWeight: 700, letterSpacing: '0.07em', textTransform: 'uppercase', color: 'var(--seogram-muted)', marginBottom: 6 }}>Opening excerpt</div>
                      <div style={{ fontSize: 11.5, lineHeight: 1.7, color: 'var(--seogram-secondary)', borderLeft: '2px solid var(--seogram-text)', paddingLeft: 10 }}>{content.firstParagraphExcerpt}</div>
                    </div>
                  ) : null}
                </Panel>
              </Grid>
            ) : null}

            {tab === 'headings' ? (
              <Grid $min="300px">
                <Panel>
                  <PanelHeader><div><PanelTitle>Heading outline</PanelTitle><PanelDescription>H1–H6 in document order. A clear hierarchy helps readers and crawlers.</PanelDescription></div></PanelHeader>
                  {headings.order.length ? headings.order.map((heading, index) => (
                    <div key={`${heading.level}-${index}`} style={{ display: 'flex', gap: 10, padding: '6px 0', borderBottom: '1px solid var(--seogram-border-light)', fontSize: 11.5, paddingLeft: (heading.level - 1) * 12 }}>
                      <StatusPill $status={heading.level === 1 ? 'pass' : 'info'}>H{heading.level}</StatusPill>
                      <span style={{ lineHeight: 1.5 }}>{heading.text}</span>
                    </div>
                  )) : <Hint>No headings were found. Add a descriptive H1 and section headings.</Hint>}
                </Panel>
                <Panel>
                  <PanelHeader><div><PanelTitle>Heading counts</PanelTitle><PanelDescription>One H1 per page is a reliable default.</PanelDescription></div></PanelHeader>
                  {[1, 2, 3, 4, 5, 6].map((level) => (
                    <Line key={level} label={`H${level}`} value={String(headings.counts[`h${level}`] ?? 0)} tone={level === 1 ? (headings.counts.h1 === 1 ? 'pass' : 'warn') : undefined} />
                  ))}
                  <Hint style={{ display: 'block', marginTop: 10 }}>
                    Headings should describe the content that follows them. Do not skip levels for styling reasons; use CSS instead.
                  </Hint>
                </Panel>
              </Grid>
            ) : null}

            {tab === 'links' ? (
              <Grid $min="300px">
                <Panel>
                  <PanelHeader><div><PanelTitle>Link inventory</PanelTitle><PanelDescription>Initial HTML links, grouped by destination.</PanelDescription></div></PanelHeader>
                  <Line label="Internal links" value={`${links.totalInternal} total · ${links.uniqueInternal} unique`} tone={links.uniqueInternal >= 3 ? 'pass' : 'warn'} />
                  <Line label="External links" value={`${links.totalExternal} total · ${links.uniqueExternal} unique`} />
                  <Line label="Nofollow / sponsored / UGC" value={String(links.nofollow)} />
                  {links.externalDomains.length ? (
                    <div style={{ marginTop: 10 }}>
                      <div style={{ fontSize: 9.5, fontWeight: 700, letterSpacing: '0.07em', textTransform: 'uppercase', color: 'var(--seogram-muted)', marginBottom: 6 }}>External domains</div>
                      {links.externalDomains.map((domain) => <Line key={domain.domain} label={domain.domain} value={String(domain.count)} />)}
                    </div>
                  ) : null}
                </Panel>
                <Panel>
                  <PanelHeader><div><PanelTitle>Page links</PanelTitle><PanelDescription>First 40 links in document order.</PanelDescription></div></PanelHeader>
                  <div style={{ display: 'grid', gap: 6 }}>
                    {links.items.slice(0, 40).map((link) => (
                      <div key={`${link.href}-${link.anchorText}`} style={{ fontSize: 11, lineHeight: 1.55, borderBottom: '1px solid var(--seogram-border-light)', paddingBottom: 6 }}>
                        <div style={{ display: 'flex', gap: 6, alignItems: 'center', flexWrap: 'wrap' }}>
                          <StatusPill $status={link.type === 'internal' ? 'info' : 'pass'}>{link.type}</StatusPill>
                          <strong style={{ overflowWrap: 'anywhere' }}>{link.anchorText || '(no anchor text)'}</strong>
                          {link.nofollow ? <StatusPill $status="warn">nofollow</StatusPill> : null}
                        </div>
                        <div style={{ color: 'var(--seogram-muted)', overflowWrap: 'anywhere' }}>{link.href}</div>
                      </div>
                    ))}
                  </div>
                </Panel>
                <Panel>
                  <PanelHeader><div><PanelTitle>Image SEO</PanelTitle><PanelDescription>Alt coverage, lazy loading, formats, and dimensions.</PanelDescription></div></PanelHeader>
                  <Line label="Images" value={String(images.total)} />
                  <Line label="Missing alt" value={String(images.missingAlt)} tone={images.missingAlt ? 'fail' : 'pass'} />
                  <Line label="Empty alt (decorative)" value={String(images.emptyAlt)} />
                  <Line label="Lazy loaded" value={String(images.lazy)} />
                  <Line label="WebP / AVIF" value={String(images.modernFormats)} />
                  <Line label="Declared dimensions" value={String(images.withDimensions)} />
                  {images.byFormat.map((format) => <Line key={format.format} label={format.format} value={String(format.count)} />)}
                  {images.items.length ? (
                    <div style={{ marginTop: 12 }}>
                      <div style={{ fontSize: 9.5, fontWeight: 700, letterSpacing: '0.07em', textTransform: 'uppercase', color: 'var(--seogram-muted)', marginBottom: 6 }}>Images</div>
                      {images.items.slice(0, 10).map((image, index) => (
                        <div key={`${image.src}-${index}`} style={{ fontSize: 10.5, lineHeight: 1.55, color: 'var(--seogram-secondary)', padding: '5px 0', borderBottom: '1px solid var(--seogram-border-light)', overflowWrap: 'anywhere' }}>
                          <strong>{image.format}</strong> · {image.alt === null ? 'missing alt' : image.alt || 'empty alt'}<br />{image.src}
                        </div>
                      ))}
                    </div>
                  ) : null}
                </Panel>
              </Grid>
            ) : null}

            {tab === 'schema' ? (
              <Grid $min="300px">
                <Panel>
                  <PanelHeader><div><PanelTitle>Structured data</PanelTitle><PanelDescription>JSON-LD, microdata, and RDFa detected on the page.</PanelDescription></div></PanelHeader>
                  <Line label="JSON-LD blocks" value={String(page.structuredData.jsonLdBlocks)} />
                  <Line label="Invalid blocks" value={String(page.structuredData.invalidBlocks)} tone={page.structuredData.invalidBlocks ? 'fail' : 'pass'} />
                  <Line label="Types" value={page.structuredData.types.join(', ') || 'None'} />
                  {page.structuredData.jsonLd.map((block, index) => (
                    <Line key={`${block.type}-${index}`} label={block.type} value={`${block.valid ? 'valid' : 'invalid'} · ${block.fields.length} fields`} tone={block.valid ? 'pass' : 'fail'} />
                  ))}
                  {page.structuredData.errors.map((message) => <Hint key={message} style={{ display: 'block', marginTop: 6, color: 'var(--seogram-danger)' }}>{message}</Hint>)}
                </Panel>
                <Panel>
                  <PanelHeader><div><PanelTitle>Security & response</PanelTitle><PanelDescription>Headers that affect browser security and delivery.</PanelDescription></div></PanelHeader>
                  <Line label="HTTPS" value={page.security.https ? 'Yes' : 'No'} tone={statusFor(page.security.https)} />
                  <Line label="HSTS" value={page.security.hsts ? 'Present' : 'Not set'} tone={statusFor(page.security.hsts, true)} />
                  <Line label="CSP" value={page.security.csp ? 'Present' : 'Not set'} tone={statusFor(page.security.csp, true)} />
                  <Line label="X-Content-Type-Options" value={page.security.xContentTypeOptions ? 'Present' : 'Not set'} />
                  <Line label="Referrer-Policy" value={page.security.referrerPolicy ? 'Present' : 'Not set'} />
                  <Line label="Frame protection" value={page.security.frameProtection ? 'Present' : 'Not set'} />
                  <Line label="Mixed content" value={String(page.security.mixedContentCount)} tone={page.security.mixedContentCount ? 'warn' : 'pass'} />
                  <Line label="Compression" value={meta.compression ?? 'None'} tone={statusFor(Boolean(meta.compression), true)} />
                  <Line label="TTFB" value={formatMs(meta.ttfbMs)} tone={meta.ttfbMs < 800 ? 'pass' : meta.ttfbMs < 1800 ? 'warn' : 'fail'} />
                  <Line label="Server" value={meta.server ?? 'Not disclosed'} />
                  <Line label="Structured data" value={`${page.structuredData.types.length} types`} />
                </Panel>
              </Grid>
            ) : null}

            {tab === 'checks' ? (
              <Grid $min="300px">
                <Panel>
                  <PanelHeader>
                    <div>
                      <PanelTitle>Scored checks</PanelTitle>
                      <PanelDescription>Open a check to see the explanation and fix.</PanelDescription>
                    </div>
                    <GhostButton type="button" onClick={() => downloadCsv(`seogram-onpage-checks-${meta.domain}.csv`, onPageCsv(result))}>
                      <Download size={13} /> CSV
                    </GhostButton>
                  </PanelHeader>
                  <ChecksList checks={result.checks} />
                </Panel>
                <Panel>
                  <PanelHeader><div><PanelTitle>Issues</PanelTitle><PanelDescription>Failures and warnings ordered by severity.</PanelDescription></div></PanelHeader>
                  <IssuesList issues={result.issues} limit={30} />
                </Panel>
              </Grid>
            ) : null}

            <div style={{ height: 14 }} />
            <LearnPanel
              items={[
                {
                  title: 'How to write a title and meta description',
                  what: 'The title is a ranking-relevant summary. The meta description is a suggestion for the snippet.',
                  why: 'Both influence click-through even when rankings are stable.',
                  how: 'SEOGram measures length and checks whether the target keyword appears naturally.',
                  interpret: 'Aim for roughly 30–60 characters for titles and 70–160 for descriptions. Search engines may rewrite either.',
                  improve: 'Lead with the page benefit, include the primary topic, and avoid boilerplate on every page.',
                  example: '<title>Technical SEO Audit: Find Crawl Issues Fast | Brand</title>',
                },
                {
                  title: 'Readability is not a ranking score',
                  what: 'Flesch reading ease estimates how easy text is to read based on sentence and word length.',
                  why: 'Clear writing helps visitors understand and act, which supports engagement and conversions.',
                  how: 'SEOGram computes the score from visible text.',
                  interpret: '60–70 is plain English. Technical audiences can tolerate lower scores, but very low scores suggest long, dense sentences.',
                  improve: 'Shorten sentences, use familiar words, and break long paragraphs into scannable sections.',
                  example: 'Example: A 40-word sentence with three clauses is harder to parse than two 15-word sentences.',
                },
                {
                  title: 'Canonicals consolidate signals',
                  what: 'A canonical link tells search engines which URL is the preferred version.',
                  why: 'Duplicate URLs split links and can cause the wrong version to rank.',
                  how: 'SEOGram checks canonical count and whether it matches the final URL.',
                  interpret: 'One self-referencing canonical is the normal case. Multiple conflicting canonicals are a problem.',
                  improve: 'Use absolute HTTPS URLs and keep canonical, sitemap, internal links, and hreflang consistent.',
                  example: 'Example: A canonical pointing to a redirected URL passes signals to the redirect, not directly to the final page.',
                },
              ]}
            />
          </>
        ) : null}

        {!result && !loading && !error ? (
          <Panel>
            <PanelHeader><div><PanelTitle>What this analysis covers</PanelTitle><PanelDescription>One request, one page, every measurable on-page signal.</PanelDescription></div></PanelHeader>
            <Grid $min="220px">
              {[
                ['SERP & metadata', 'Title, description, canonical, robots, Open Graph, Twitter cards, favicon, hreflang.'],
                ['Content & readability', 'Words, paragraphs, sentences, text-to-HTML ratio, keyword density, repeated phrases, questions.'],
                ['Headings & structure', 'Complete H1–H6 outline and count.'],
                ['Links & images', 'Internal/external inventory, rel attributes, alt coverage, formats, dimensions, lazy loading.'],
                ['Schema & security', 'JSON-LD validity, detected types, HTTPS, HSTS, CSP, and other headers.'],
                ['Explainable checks', 'A scored checklist with reasons and fixes, not a black-box grade.'],
              ].map(([title, description]) => (
                <div key={title} style={{ border: '1px solid var(--seogram-border)', borderRadius: 9, padding: 14 }}>
                  <div style={{ fontSize: 12.5, fontWeight: 650 }}>{title}</div>
                  <div style={{ fontSize: 11.5, lineHeight: 1.6, color: 'var(--seogram-secondary)', marginTop: 4 }}>{description}</div>
                </div>
              ))}
            </Grid>
          </Panel>
        ) : null}
      </Container>
    </ToolPage>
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
