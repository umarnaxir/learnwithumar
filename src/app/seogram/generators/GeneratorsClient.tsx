'use client';

import React, { useMemo, useState } from 'react';
import { AlertTriangle, ArrowRight, Check, Copy, Download, FileCode2 } from 'lucide-react';
import { generateLlmsTxt, generateMetaTags, generateRobots, generateSchema, generateSitemap, type GeneratorOutput, type SchemaGeneratorType } from '@/lib/seogram/generators';
import { Container } from '@/components/ui/primitives';
import {
  Chip,
  Field,
  GhostButton,
  Grid,
  Hint,
  Input,
  Label,
  LearnPanel,
  Panel,
  PanelDescription,
  PanelHeader,
  PanelTitle,
  Select,
  StatTile,
  StatusPill,
  SubmitButton,
  Tabs,
  TextArea,
  ToolHero,
  ToolPage,
} from '@/components/seogram/ui';

type GeneratorId = 'sitemap' | 'robots' | 'llms' | 'meta' | 'schema';

const SCHEMA_FIELDS: Record<SchemaGeneratorType, { key: string; label: string; placeholder?: string; textarea?: boolean }[]> = {
  Article: [
    { key: 'headline', label: 'Headline' },
    { key: 'description', label: 'Description', textarea: true },
    { key: 'authorName', label: 'Author name' },
    { key: 'authorUrl', label: 'Author URL' },
    { key: 'datePublished', label: 'Date published', placeholder: '2026-05-01' },
    { key: 'dateModified', label: 'Date modified', placeholder: '2026-05-10' },
    { key: 'publisherName', label: 'Publisher name' },
    { key: 'logo', label: 'Publisher logo URL' },
    { key: 'image', label: 'Article image URL' },
    { key: 'url', label: 'Article URL' },
  ],
  Organization: [
    { key: 'name', label: 'Organization name' },
    { key: 'url', label: 'Website URL' },
    { key: 'logo', label: 'Logo URL' },
    { key: 'description', label: 'Description', textarea: true },
    { key: 'sameAs', label: 'Social profile URLs', placeholder: 'One URL per line', textarea: true },
    { key: 'phone', label: 'Phone' },
    { key: 'contactType', label: 'Contact type', placeholder: 'customer service' },
  ],
  LocalBusiness: [
    { key: 'name', label: 'Business name' },
    { key: 'businessType', label: 'Schema type', placeholder: 'Restaurant, Dentist, Plumber…' },
    { key: 'telephone', label: 'Phone' },
    { key: 'streetAddress', label: 'Street address' },
    { key: 'city', label: 'City' },
    { key: 'region', label: 'Region / state' },
    { key: 'postalCode', label: 'Postal code' },
    { key: 'country', label: 'Country code', placeholder: 'US' },
    { key: 'url', label: 'Website URL' },
    { key: 'priceRange', label: 'Price range', placeholder: '$$' },
    { key: 'image', label: 'Image URL' },
    { key: 'areaServed', label: 'Areas served', placeholder: 'Austin, Round Rock' },
    { key: 'openingHours', label: 'Opening hours', placeholder: 'Mo-Fr 09:00-17:00' },
  ],
  Product: [
    { key: 'name', label: 'Product name' },
    { key: 'description', label: 'Description', textarea: true },
    { key: 'image', label: 'Image URL' },
    { key: 'brand', label: 'Brand' },
    { key: 'sku', label: 'SKU' },
    { key: 'price', label: 'Price', placeholder: '49.00' },
    { key: 'currency', label: 'Currency', placeholder: 'USD' },
    { key: 'availability', label: 'Availability', placeholder: 'https://schema.org/InStock' },
    { key: 'url', label: 'Product URL' },
  ],
  FAQPage: [
    { key: 'question1', label: 'Question 1' },
    { key: 'answer1', label: 'Answer 1', textarea: true },
    { key: 'question2', label: 'Question 2' },
    { key: 'answer2', label: 'Answer 2', textarea: true },
    { key: 'question3', label: 'Question 3' },
    { key: 'answer3', label: 'Answer 3', textarea: true },
    { key: 'question4', label: 'Question 4' },
    { key: 'answer4', label: 'Answer 4', textarea: true },
  ],
  BreadcrumbList: [
    { key: 'name1', label: 'Item 1 name' },
    { key: 'url1', label: 'Item 1 URL' },
    { key: 'name2', label: 'Item 2 name' },
    { key: 'url2', label: 'Item 2 URL' },
    { key: 'name3', label: 'Item 3 name' },
    { key: 'url3', label: 'Item 3 URL' },
    { key: 'name4', label: 'Item 4 name' },
    { key: 'url4', label: 'Item 4 URL' },
  ],
};

export function GeneratorsClient() {
  const [tab, setTab] = useState<GeneratorId>('sitemap');
  const [output, setOutput] = useState<GeneratorOutput | null>(null);
  const [copied, setCopied] = useState(false);

  const [sitemapText, setSitemapText] = useState('');
  const [agents, setAgents] = useState('*');
  const [allow, setAllow] = useState('/');
  const [disallow, setDisallow] = useState('');
  const [sitemaps, setSitemaps] = useState('');
  const [crawlDelay, setCrawlDelay] = useState('');
  const [siteName, setSiteName] = useState('');
  const [summary, setSummary] = useState('');
  const [details, setDetails] = useState('');
  const [llmsLinks, setLlmsLinks] = useState('');
  const [contact, setContact] = useState('');
  const [metaTitle, setMetaTitle] = useState('');
  const [metaDescription, setMetaDescription] = useState('');
  const [metaCanonical, setMetaCanonical] = useState('');
  const [metaImage, setMetaImage] = useState('');
  const [metaSiteName, setMetaSiteName] = useState('');
  const [metaTwitter, setMetaTwitter] = useState('');
  const [metaRobots, setMetaRobots] = useState('index, follow');
  const [schemaType, setSchemaType] = useState<SchemaGeneratorType>('Article');
  const [schemaFields, setSchemaFields] = useState<Record<string, string>>({});

  const fieldList = useMemo(() => SCHEMA_FIELDS[schemaType], [schemaType]);

  function resetOutput() {
    setOutput(null);
    setCopied(false);
  }

  function build() {
    if (tab === 'sitemap') {
      const entries = sitemapText
        .split('\n')
        .map((line) => line.trim())
        .filter(Boolean)
        .map((line) => {
          const [url, lastmod, changefreq, priority] = line.split('|').map((part) => part.trim());
          return { url, lastmod, changefreq, priority };
        });
      setOutput(generateSitemap(entries));
    } else if (tab === 'robots') {
      setOutput(
        generateRobots({
          userAgents: agents.split(/[\n,]+/),
          allow: allow.split('\n'),
          disallow: disallow.split('\n'),
          sitemaps: sitemaps.split('\n'),
          crawlDelay,
        })
      );
    } else if (tab === 'llms') {
      const links = llmsLinks
        .split('\n')
        .map((line) => line.trim())
        .filter(Boolean)
        .map((line) => {
          const [title, url, description] = line.split('|').map((part) => part.trim());
          return { title: title ?? '', url: url ?? '', description };
        })
        .filter((link) => link.title && link.url);
      setOutput(
        generateLlmsTxt({
          siteName,
          summary,
          details,
          contact,
          sections: links.length ? [{ title: 'Key pages', links }] : [],
        })
      );
    } else if (tab === 'meta') {
      setOutput(
        generateMetaTags({
          title: metaTitle,
          description: metaDescription,
          canonical: metaCanonical,
          image: metaImage,
          siteName: metaSiteName,
          twitterHandle: metaTwitter,
          robots: metaRobots,
        })
      );
    } else {
      setOutput(generateSchema({ type: schemaType, fields: schemaFields }));
    }
    setCopied(false);
  }

  async function copyOutput() {
    if (!output) return;
    try {
      await navigator.clipboard.writeText(output.output);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  }

  function download() {
    if (!output) return;
    const blob = new Blob([output.output], { type: `${output.mimeType};charset=utf-8` });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = output.filename;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    URL.revokeObjectURL(url);
  }

  return (
    <ToolPage>
      <Container>
        <ToolHero
          title="SEO generators"
          lead="Generate valid sitemaps, robots.txt, llms.txt, meta tags, and schema markup. Outputs are checked for common mistakes and can be downloaded immediately."
          chips={['5 generators', 'No account', 'Validation warnings', 'Copy or download']}
        />

        <Tabs
          items={[
            { id: 'sitemap', label: 'Sitemap' },
            { id: 'robots', label: 'robots.txt' },
            { id: 'llms', label: 'llms.txt' },
            { id: 'meta', label: 'Meta tags' },
            { id: 'schema', label: 'Schema' },
          ]}
          active={tab}
          onChange={(id) => { setTab(id); resetOutput(); }}
        />

        <Grid $min="300px">
          <Panel>
            <PanelHeader>
              <div>
                <PanelTitle>
                  {tab === 'sitemap' ? 'XML sitemap' : tab === 'robots' ? 'robots.txt' : tab === 'llms' ? 'llms.txt' : tab === 'meta' ? 'Meta tags' : 'Structured data'}
                </PanelTitle>
                <PanelDescription>
                  {tab === 'sitemap'
                    ? 'One URL per line. Optionally add lastmod, changefreq, and priority separated by pipes: URL | 2026-05-01 | weekly | 0.8'
                    : tab === 'robots'
                      ? 'Crawling rules only. robots.txt does not remove a page from search results.'
                      : tab === 'llms'
                        ? 'A community convention for AI-readable site summaries. It is not an official search standard.'
                        : tab === 'meta'
                          ? 'Primary search and social metadata for one page.'
                          : 'Schema markup must describe visible content on the page. Validate before deploying.'}
                </PanelDescription>
              </div>
            </PanelHeader>

            {tab === 'sitemap' ? (
              <Field>
                <Label htmlFor="gen-sitemap">URLs</Label>
                <TextArea id="gen-sitemap" value={sitemapText} onChange={(event) => { setSitemapText(event.target.value); resetOutput(); }} rows={10} placeholder={'https://example.com/\nhttps://example.com/about | 2026-05-01 | monthly | 0.7\nhttps://example.com/blog'} />
                <Hint>Maximum 50,000 URLs per sitemap. Duplicate and invalid URLs are skipped with a warning.</Hint>
              </Field>
            ) : null}

            {tab === 'robots' ? (
              <div style={{ display: 'grid', gap: 12 }}>
                <Field><Label htmlFor="gen-agents">User agents (comma or newline)</Label><TextArea id="gen-agents" value={agents} onChange={(event) => { setAgents(event.target.value); resetOutput(); }} rows={2} placeholder="*" /></Field>
                <Field><Label htmlFor="gen-allow">Allow paths</Label><TextArea id="gen-allow" value={allow} onChange={(event) => { setAllow(event.target.value); resetOutput(); }} rows={2} placeholder="/" /></Field>
                <Field><Label htmlFor="gen-disallow">Disallow paths</Label><TextArea id="gen-disallow" value={disallow} onChange={(event) => { setDisallow(event.target.value); resetOutput(); }} rows={3} placeholder={'/admin/\n/search'} /></Field>
                <Field><Label htmlFor="gen-sitemaps">Sitemaps (one absolute URL per line)</Label><TextArea id="gen-sitemaps" value={sitemaps} onChange={(event) => { setSitemaps(event.target.value); resetOutput(); }} rows={2} placeholder="https://example.com/sitemap.xml" /></Field>
                <Field><Label htmlFor="gen-crawl">Crawl delay (optional)</Label><Input id="gen-crawl" value={crawlDelay} onChange={(event) => { setCrawlDelay(event.target.value); resetOutput(); }} placeholder="1" /></Field>
              </div>
            ) : null}

            {tab === 'llms' ? (
              <div style={{ display: 'grid', gap: 12 }}>
                <Field><Label htmlFor="gen-site">Site name</Label><Input id="gen-site" value={siteName} onChange={(event) => { setSiteName(event.target.value); resetOutput(); }} placeholder="Acme Docs" /></Field>
                <Field><Label htmlFor="gen-summary">Short summary</Label><TextArea id="gen-summary" value={summary} onChange={(event) => { setSummary(event.target.value); resetOutput(); }} rows={2} placeholder="What this site is and who it helps." /></Field>
                <Field><Label htmlFor="gen-details">Details (optional)</Label><TextArea id="gen-details" value={details} onChange={(event) => { setDetails(event.target.value); resetOutput(); }} rows={3} /></Field>
                <Field><Label htmlFor="gen-links">Links (Title | URL | Description per line)</Label><TextArea id="gen-links" value={llmsLinks} onChange={(event) => { setLlmsLinks(event.target.value); resetOutput(); }} rows={5} placeholder={'Getting started | https://example.com/docs/start | Install and configure\nAPI reference | https://example.com/docs/api'} /></Field>
                <Field><Label htmlFor="gen-contact">Contact (optional)</Label><Input id="gen-contact" value={contact} onChange={(event) => { setContact(event.target.value); resetOutput(); }} placeholder="support@example.com" /></Field>
              </div>
            ) : null}

            {tab === 'meta' ? (
              <div style={{ display: 'grid', gap: 12 }}>
                <Field><Label htmlFor="gen-title">Title</Label><Input id="gen-title" value={metaTitle} onChange={(event) => { setMetaTitle(event.target.value); resetOutput(); }} maxLength={120} placeholder="Page title" /></Field>
                <Field><Label htmlFor="gen-desc">Meta description</Label><TextArea id="gen-desc" value={metaDescription} onChange={(event) => { setMetaDescription(event.target.value); resetOutput(); }} rows={3} maxLength={320} placeholder="A clear reason to click." /></Field>
                <Field><Label htmlFor="gen-canonical">Canonical URL</Label><Input id="gen-canonical" value={metaCanonical} onChange={(event) => { setMetaCanonical(event.target.value); resetOutput(); }} placeholder="https://example.com/page" /></Field>
                <Field><Label htmlFor="gen-image">Social image URL</Label><Input id="gen-image" value={metaImage} onChange={(event) => { setMetaImage(event.target.value); resetOutput(); }} placeholder="https://example.com/og.png" /></Field>
                <Field><Label htmlFor="gen-site-name">Site name</Label><Input id="gen-site-name" value={metaSiteName} onChange={(event) => { setMetaSiteName(event.target.value); resetOutput(); }} placeholder="Acme" /></Field>
                <Field><Label htmlFor="gen-twitter">Twitter / X handle</Label><Input id="gen-twitter" value={metaTwitter} onChange={(event) => { setMetaTwitter(event.target.value); resetOutput(); }} placeholder="@acme" /></Field>
                <Field><Label htmlFor="gen-robots-meta">Robots directive</Label><Input id="gen-robots-meta" value={metaRobots} onChange={(event) => { setMetaRobots(event.target.value); resetOutput(); }} placeholder="index, follow" /></Field>
              </div>
            ) : null}

            {tab === 'schema' ? (
              <div style={{ display: 'grid', gap: 12 }}>
                <Field>
                  <Label htmlFor="gen-schema-type">Schema type</Label>
                  <Select id="gen-schema-type" value={schemaType} onChange={(event) => { setSchemaType(event.target.value as SchemaGeneratorType); setSchemaFields({}); resetOutput(); }}>
                    {Object.keys(SCHEMA_FIELDS).map((type) => <option key={type} value={type}>{type}</option>)}
                  </Select>
                </Field>
                <div style={{ display: 'grid', gap: 10 }}>
                  {fieldList.map((field) => (
                    <Field key={field.key}>
                      <Label htmlFor={`schema-${field.key}`}>{field.label}</Label>
                      {field.textarea ? (
                        <TextArea id={`schema-${field.key}`} value={schemaFields[field.key] ?? ''} onChange={(event) => { setSchemaFields((current) => ({ ...current, [field.key]: event.target.value })); resetOutput(); }} rows={2} placeholder={field.placeholder} />
                      ) : (
                        <Input id={`schema-${field.key}`} value={schemaFields[field.key] ?? ''} onChange={(event) => { setSchemaFields((current) => ({ ...current, [field.key]: event.target.value })); resetOutput(); }} placeholder={field.placeholder} />
                      )}
                    </Field>
                  ))}
                </div>
              </div>
            ) : null}

            <div style={{ marginTop: 14 }}>
              <SubmitButton type="button" onClick={build}>
                Generate {tab === 'sitemap' ? 'sitemap' : tab === 'schema' ? 'schema' : tab}
                <ArrowRight size={14} />
              </SubmitButton>
            </div>
          </Panel>

          <Panel>
            <PanelHeader>
              <div>
                <PanelTitle>Output</PanelTitle>
                <PanelDescription>Review warnings before copying anything into production.</PanelDescription>
              </div>
              {output ? (
                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                  <GhostButton type="button" onClick={copyOutput}>{copied ? <Check size={13} /> : <Copy size={13} />}{copied ? 'Copied' : 'Copy'}</GhostButton>
                  <GhostButton type="button" onClick={download}><Download size={13} />Download</GhostButton>
                </div>
              ) : null}
            </PanelHeader>

            {output ? (
              <>
                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 10 }}>
                  {output.stats.map((stat) => <Chip key={stat.label}>{stat.label}: {stat.value}</Chip>)}
                  <Chip>{output.filename}</Chip>
                </div>
                {output.warnings.length ? (
                  <div style={{ display: 'grid', gap: 6, marginBottom: 12 }}>
                    {output.warnings.map((warning) => (
                      <div key={warning} style={{ display: 'flex', gap: 7, alignItems: 'flex-start', fontSize: 11, lineHeight: 1.6, color: 'var(--seogram-warning-text)', background: 'var(--seogram-warning-bg)', border: '1px solid var(--seogram-warning-border)', borderRadius: 7, padding: '7px 9px' }}>
                        <AlertTriangle size={12} style={{ flexShrink: 0, marginTop: 2 }} />
                        <span>{warning}</span>
                      </div>
                    ))}
                  </div>
                ) : <div style={{ marginBottom: 12 }}><StatusPill $status="pass">No validation warnings</StatusPill></div>}
                <pre style={{ margin: 0, padding: 14, borderRadius: 8, background: 'var(--seogram-code-bg)', color: 'var(--seogram-code-text)', fontSize: 10.5, lineHeight: 1.65, overflowX: 'auto', maxHeight: 560 }}>
                  <code>{output.output}</code>
                </pre>
              </>
            ) : (
              <div style={{ border: '1px dashed var(--seogram-border)', borderRadius: 9, padding: 22, textAlign: 'center', color: 'var(--seogram-muted)' }}>
                <FileCode2 size={22} style={{ opacity: 0.5 }} />
                <div style={{ fontSize: 12, marginTop: 8 }}>Fill in the fields and generate an output.</div>
              </div>
            )}
          </Panel>
        </Grid>

        <div style={{ height: 14 }} />
        <Panel>
          <PanelHeader><div><PanelTitle>Validation checklist</PanelTitle><PanelDescription>Generation is the easy part. These checks prevent common mistakes.</PanelDescription></div></PanelHeader>
          <Grid $min="220px">
            <StatTile><div className="label">Sitemap</div><div className="value" style={{ fontSize: 13.5, lineHeight: 1.45 }}>Only canonical, indexable URLs</div><div className="hint">Exclude redirects, 404s, and noindex pages. Keep lastmod truthful.</div></StatTile>
            <StatTile><div className="label">robots.txt</div><div className="value" style={{ fontSize: 13.5, lineHeight: 1.45 }}>Do not block CSS or JS</div><div className="hint">Google needs rendering resources to understand the page.</div></StatTile>
            <StatTile><div className="label">Meta tags</div><div className="value" style={{ fontSize: 13.5, lineHeight: 1.45 }}>One title and canonical</div><div className="hint">Duplicate tags create ambiguity. Match the final URL.</div></StatTile>
            <StatTile><div className="label">Schema</div><div className="value" style={{ fontSize: 13.5, lineHeight: 1.45 }}>Visible content only</div><div className="hint">Never mark up reviews, prices, or FAQs that users cannot see.</div></StatTile>
          </Grid>
        </Panel>

        <div style={{ height: 14 }} />
        <LearnPanel
          items={[
            {
              title: 'Sitemaps are discovery aids, not indexing guarantees',
              what: 'An XML sitemap lists URLs you want search engines to know about.',
              why: 'It speeds discovery, especially for new or deeply linked pages.',
              how: 'SEOGram generates valid XML, escapes URLs, removes duplicates, and warns about invalid dates or priorities.',
              interpret: 'A URL in a sitemap can still be noindexed or ignored. Check the sitemap report in Search Console after submitting.',
              improve: 'Generate sitemaps from your canonical URL list, keep lastmod accurate, and split large sites into multiple files.',
              example: 'Example: A sitemap that includes /cart and /search wastes crawl budget and may expose thin pages.',
            },
            {
              title: 'robots.txt is a crawling directive',
              what: 'robots.txt tells crawlers which paths they may request.',
              why: 'It protects admin areas and prevents wasteful crawling, but it is public and not a security control.',
              how: 'SEOGram builds valid groups and warns about missing leading slashes, site-wide disallows, and missing sitemap declarations.',
              interpret: 'Disallow prevents crawling, not indexing. A blocked URL can still appear in results with no snippet.',
              improve: 'Use noindex for pages that must stay out of search, and authentication for pages that must stay private.',
              example: 'Example: Disallowing /blog/ stops crawling but does not remove an already-indexed blog URL from results.',
            },
            {
              title: 'Schema should answer a real question',
              what: 'Structured data describes entities and relationships on the page in a machine-readable format.',
              why: 'It can improve eligibility for rich results and helps search engines understand the page.',
              how: 'SEOGram outputs JSON-LD with the fields you provide and warns about missing required fields.',
              interpret: 'Markup that does not match visible content violates Google’s guidelines and can lead to manual actions.',
              improve: 'Validate with the Schema Markup Validator and Google’s Rich Results Test. Keep markup in sync with the page.',
              example: 'Example: Marking up a price the page never shows can trigger a manual action or simply be ignored.',
            },
          ]}
        />
      </Container>
    </ToolPage>
  );
}
