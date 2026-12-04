'use client';

import React from 'react';
import Link from 'next/link';
import styled from 'styled-components';
import {
  ArrowRight,
  ArrowUpRight,
  BarChart3,
  BookOpen,
  FileCode2,
  Gauge,
  Globe2,
  Keyboard,
  Link2,
  MapPin,
  ScanSearch,
  Search,
  Settings2,
  ShieldCheck,
  Swords,
  Wrench,
} from 'lucide-react';
import type { ProviderStatus } from '@/types/seogram';
import { Container } from '@/components/ui/primitives';
import { HeroGraphBackground } from '@/components/ui/HeroGraphBackground';
import { CardCarousel } from '@/components/seogram/CardCarousel';
import {
  Chip,
  Eyebrow,
  Grid,
  LearnPanel,
  PageLead,
  PageTitle,
  Panel,
  PanelDescription,
  PanelHeader,
  PanelTitle,
  StatusPill,
  ToolLinkCard,
  ToolPage,
} from '@/components/seogram/ui';

const TOOL_GROUPS = [
  {
    title: 'Analyse a site',
    description: 'Crawl real pages and measure what search engines and browsers receive.',
    tools: [
      { href: '/seogram/audit', label: 'Website audit', description: 'Crawl up to 10 pages and score seven categories with a prioritised issue list.', icon: ScanSearch },
      { href: '/seogram/pagespeed', label: 'PageSpeed Insights', description: 'Official Lighthouse lab metrics and CrUX field data for mobile and desktop.', icon: Gauge },
      { href: '/seogram/on-page', label: 'On-page analysis', description: 'Metadata, SERP preview, readability, headings, links, images, and schema.', icon: Search },
      { href: '/seogram/local', label: 'Local SEO audit', description: 'LocalBusiness schema, NAP signals, maps, and service-area content.', icon: MapPin },
    ],
  },
  {
    title: 'Research demand and authority',
    description: 'Use real public suggestions and clearly labelled provider data. No invented metrics.',
    tools: [
      { href: '/seogram/keywords', label: 'Keyword research', description: 'Google Autocomplete ideas, long-tail variations, questions, and intent clusters.', icon: Keyboard },
      { href: '/seogram/backlinks', label: 'Backlink analysis', description: 'Referring domains, anchors, follow distribution, and risk when a provider is connected.', icon: Link2 },
      { href: '/seogram/domain', label: 'Domain overview', description: 'RDAP registration dates and provider-backed rank and backlink metrics.', icon: Globe2 },
      { href: '/seogram/competitors', label: 'Competitor comparison', description: 'Compare two to four homepages on measured crawl, content, and delivery signals.', icon: Swords },
    ],
  },
  {
    title: 'Fix and build',
    description: 'Focused diagnostics and generators that produce deployable output.',
    tools: [
      { href: '/seogram/technical', label: 'Technical tools', description: 'robots.txt, sitemaps, canonicals, redirects, broken links, indexability, schema, hreflang.', icon: Settings2 },
      { href: '/seogram/utilities', label: 'SEO utilities', description: 'Status, headers, DNS, SSL, RDAP, favicon, HTML, metadata, images, links, mobile.', icon: Wrench },
      { href: '/seogram/generators', label: 'Generators', description: 'Sitemap, robots.txt, llms.txt, meta tags, and schema with validation warnings.', icon: FileCode2 },
      { href: '/seogram/reports', label: 'Saved reports', description: 'Open, export, and print audits saved locally in this browser.', icon: BarChart3 },
    ],
  },
];

const Hero = styled.section`
  position: relative;
  overflow: hidden;
  padding: 34px 0 26px;
  border-bottom: 1px solid ${({ theme }) => theme.colors.border};

  @media (min-width: 768px) {
    padding: 46px 0 34px;
  }
`;

const HeroGrid = styled.div`
  display: grid;
  grid-template-columns: 1fr;
  gap: 26px;
  align-items: end;

  @media (min-width: 900px) {
    grid-template-columns: minmax(0, 1.35fr) minmax(300px, 0.65fr);
  }
`;

const HeroAside = styled.div`
  border: 1px solid ${({ theme }) => theme.colors.border};
  border-radius: 14px;
  padding: 17px;
  background: ${({ theme }) => (theme.mode === 'dark' ? '#0E0E0E' : 'var(--seogram-surface)')};

  .row {
    display: flex;
    justify-content: space-between;
    gap: 10px;
    padding: 8px 0;
    border-bottom: 1px solid ${({ theme }) => theme.colors.borderLight};
    font-size: 11.5px;
  }

  .row:last-child {
    border-bottom: none;
  }

  .label {
    color: ${({ theme }) => theme.colors.textMuted};
  }

  .value {
    font-weight: 600;
    text-align: right;
    overflow-wrap: anywhere;
  }
`;

const Section = styled.section`
  padding: 26px 0 0;
`;

const SectionHead = styled.div`
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 16px;
  flex-wrap: wrap;
  margin-bottom: 13px;
`;

const SectionTitle = styled.h2`
  font-family: ${({ theme }) => theme.fonts.sans};
  font-size: clamp(22px, 3.2vw, 28px);
  letter-spacing: -0.035em;
  font-weight: 500;
  margin: 0;
  color: ${({ theme }) => theme.colors.text};
`;

const SectionLead = styled.p`
  font-family: ${({ theme }) => theme.fonts.sans};
  margin: 6px 0 0;
  font-size: 15.5px;
  line-height: 1.65;
  color: ${({ theme }) => theme.colors.textMuted};
  max-width: 680px;
`;

const PrimaryCta = styled(Link)`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  height: 44px;
  padding: 0 19px;
  border-radius: 8px;
  background: ${({ theme }) => theme.colors.primary};
  color: ${({ theme }) => theme.colors.textInverse};
  font-size: 12.5px;
  font-weight: 650;
  text-decoration: none;
  transition: transform 0.18s ease, box-shadow 0.18s ease;

  &:hover {
    transform: translateY(-1px);
    box-shadow: 0 8px 22px rgba(0, 0, 0, 0.16);
  }
`;

const SecondaryCta = styled(Link)`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 7px;
  height: 44px;
  padding: 0 16px;
  border-radius: 8px;
  border: 1px solid ${({ theme }) => theme.colors.border};
  color: ${({ theme }) => theme.colors.text};
  font-size: 12.5px;
  font-weight: 600;
  text-decoration: none;
  transition: border-color 0.15s ease;

  &:hover {
    border-color: ${({ theme }) => theme.colors.primary};
  }
`;

const CtaRow = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 22px;
`;

function providerTone(configured: boolean, integrated = true) {
  if (!integrated) return 'info' as const;
  return configured ? ('pass' as const) : ('warn' as const);
}

export function SeoGramHomeClient({ providers }: { providers: ProviderStatus }) {
  return (
    <ToolPage>
      <Hero>
        <HeroGraphBackground />
        <Container style={{ position: 'relative', zIndex: 1 }}>
          <HeroGrid>
            <div>
              <Eyebrow>SEOGram · Free SEO toolkit</Eyebrow>
              <PageTitle>SEO tools that show their work.</PageTitle>
              <PageLead>
                Crawl real websites, measure real pages, and learn why each result matters. SEOGram combines audits, technical checks, PageSpeed data, keyword research, and generators in one free toolkit.
                Proprietary metrics stay unavailable until a supported provider is connected. Nothing is guessed.
              </PageLead>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                <Chip $tone="success">Free, no account</Chip>
                <Chip>Real measured data</Chip>
                <Chip>Explainable scores</Chip>
                <Chip>SSRF-protected</Chip>
              </div>
              <CtaRow>
                <PrimaryCta href="/seogram/audit">Run a free audit <ArrowRight size={14} /></PrimaryCta>
                <SecondaryCta href="/seogram/pagespeed">Check PageSpeed <Gauge size={14} /></SecondaryCta>
                <SecondaryCta href="/seogram/learn">Learn SEO <BookOpen size={14} /></SecondaryCta>
              </CtaRow>
            </div>
            <HeroAside>
              <div style={{ fontSize: 9.5, fontWeight: 700, letterSpacing: '0.08em', textTransform: 'uppercase', color: 'var(--seogram-muted)', marginBottom: 6 }}>Toolkit at a glance</div>
              <div className="row"><span className="label">Audit categories</span><span className="value">7</span></div>
              <div className="row"><span className="label">Technical checks</span><span className="value">8</span></div>
              <div className="row"><span className="label">Utilities</span><span className="value">11</span></div>
              <div className="row"><span className="label">Generators</span><span className="value">5</span></div>
              <div className="row"><span className="label">PageSpeed provider</span><span className="value">{providers.pagespeed.configured ? 'API key' : 'Public quota'}</span></div>
              <div className="row"><span className="label">Backlink provider</span><span className="value">{providers.dataforseo.configured ? 'Connected' : 'Not connected'}</span></div>
              <div className="row"><span className="label">Invented metrics</span><span className="value">None</span></div>
            </HeroAside>
          </HeroGrid>
        </Container>
      </Hero>

      <Container>
        {TOOL_GROUPS.map((group) => (
          <Section key={group.title}>
            <SectionHead>
              <div>
                <SectionTitle>{group.title}</SectionTitle>
                <SectionLead>{group.description}</SectionLead>
              </div>
            </SectionHead>
            <CardCarousel>
              {group.tools.map((tool) => {
                const Icon = tool.icon;
                return (
                  <ToolLinkCard key={tool.href} href={tool.href}>
                    <span className="icon"><Icon size={15} /></span>
                    <span className="title">{tool.label} <ArrowUpRight size={12} style={{ opacity: 0.4 }} /></span>
                    <span className="desc">{tool.description}</span>
                  </ToolLinkCard>
                );
              })}
            </CardCarousel>
          </Section>
        ))}

        <Section>
          <SectionHead>
            <div>
              <SectionTitle>Data sources, stated plainly</SectionTitle>
              <SectionLead>
                SEOGram is explicit about what it measures, what a provider supplies, and what is unavailable. That is the difference between a tool and a random number generator.
              </SectionLead>
            </div>
          </SectionHead>
          <CardCarousel>
            <Panel>
              <PanelHeader>
                <div>
                  <PanelTitle>Google PageSpeed Insights</PanelTitle>
                  <PanelDescription>{providers.pagespeed.note}</PanelDescription>
                </div>
                <StatusPill $status={providerTone(providers.pagespeed.configured)}>
                  {providers.pagespeed.configured ? 'Key connected' : 'Public quota'}
                </StatusPill>
              </PanelHeader>
              <div style={{ fontSize: 11.5, lineHeight: 1.65, color: 'var(--seogram-secondary)' }}>
                Lighthouse lab audits and Chrome UX Report field data, fetched server-side from Google’s official API. No key is exposed to the browser.
              </div>
            </Panel>
            <Panel>
              <PanelHeader>
                <div>
                  <PanelTitle>Google Autocomplete</PanelTitle>
                  <PanelDescription>{providers.googleSuggest.note}</PanelDescription>
                </div>
                <StatusPill $status="pass">Free</StatusPill>
              </PanelHeader>
              <div style={{ fontSize: 11.5, lineHeight: 1.65, color: 'var(--seogram-secondary)' }}>
                Real query completions for keyword discovery. These are suggestions, not search volume. Volume and difficulty require a provider.
              </div>
            </Panel>
            <Panel>
              <PanelHeader>
                <div>
                  <PanelTitle>DataForSEO</PanelTitle>
                  <PanelDescription>{providers.dataforseo.note}</PanelDescription>
                </div>
                <StatusPill $status={providerTone(providers.dataforseo.configured)}>
                  {providers.dataforseo.configured ? 'Connected' : 'Optional'}
                </StatusPill>
              </PanelHeader>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
                {providers.dataforseo.features.map((feature) => (
                  <Chip key={feature.label} $tone={feature.configured ? 'success' : 'neutral'}>{feature.label}</Chip>
                ))}
              </div>
            </Panel>
            <Panel>
              <PanelHeader>
                <div>
                  <PanelTitle>Not integrated</PanelTitle>
                  <PanelDescription>Proprietary authority and traffic indexes.</PanelDescription>
                </div>
                <StatusPill $status="info">Unavailable</StatusPill>
              </PanelHeader>
              <div style={{ display: 'grid', gap: 6 }}>
                {[providers.moz, providers.ahrefs, providers.semrush].map((provider) => (
                  <div key={provider.label} style={{ display: 'flex', justifyContent: 'space-between', gap: 8, fontSize: 11, lineHeight: 1.5 }}>
                    <span style={{ fontWeight: 600 }}>{provider.label}</span>
                    <span style={{ color: 'var(--seogram-muted)', textAlign: 'right' }}>{provider.metrics.join(', ')}</span>
                  </div>
                ))}
              </div>
              <div style={{ marginTop: 8, fontSize: 10.5, lineHeight: 1.55, color: 'var(--seogram-muted)' }}>
                Domain Authority, Domain Rating, Authority Score, and organic traffic estimates are never generated by SEOGram.
              </div>
            </Panel>
          </CardCarousel>
        </Section>

        <Section>
          <SectionHead>
            <div>
              <SectionTitle>Built for learning, not just scoring</SectionTitle>
              <SectionLead>Every tool explains what it measures, how to read the result, and what to change. The score is a starting point, not a verdict.</SectionLead>
            </div>
          </SectionHead>
          <div style={{ display: 'flex', flexDirection: 'column' }}>
            {[
              { step: '01', accent: '#16A34A', title: 'Safe by default', text: 'SSRF protection, DNS validation, redirect checks, request caps, response limits, timeouts, caching, and rate limits on every expensive route.' },
              { step: '02', accent: '#EA580C', title: 'Evidence, not vibes', text: 'Checks report the measured value and the affected pages. Missing provider data is shown as unavailable, never filled with a plausible-looking number.' },
              { step: '03', accent: '#71717A', title: 'SEO education included', text: 'Plain-English explanations cover what a signal is, why it matters, how it is measured, how to interpret it, and how to improve it.' },
              { step: '04', accent: '#16A34A', title: 'Exports that work', text: 'Copy JSON, download CSV, or share/print a clean report. Saved audits stay in your browser; no account and no server-side report database.' },
            ].map((item, idx) => (
              <div
                key={item.title}
                style={{
                  display: 'grid',
                  gridTemplateColumns: '48px 1fr',
                  gap: 16,
                  alignItems: 'start',
                  padding: '20px 0',
                  borderTop: idx === 0 ? 'none' : '1px solid var(--seogram-border)',
                }}
              >
                <div style={{ fontSize: 14, fontWeight: 700, color: item.accent, letterSpacing: '0.06em', paddingTop: 2 }}>
                  {item.step}
                </div>
                <div>
                  <div style={{ fontSize: 17, fontWeight: 650, letterSpacing: '-0.015em' }}>{item.title}</div>
                  <div style={{ fontSize: 15, lineHeight: 1.65, color: 'var(--seogram-secondary)', marginTop: 6, maxWidth: 740 }}>{item.text}</div>
                </div>
              </div>
            ))}
          </div>
        </Section>

        <Section>
          <SectionHead>
            <div>
              <SectionTitle>Start here</SectionTitle>
              <SectionLead>New to SEO? Learn the concepts first. In a hurry? Run the audit, then read the explanations inside each issue.</SectionLead>
            </div>
            <SecondaryCta href="/seogram/learn" style={{ height: 34, fontSize: 11.5 }}>Open the learning hub <ArrowRight size={12} /></SecondaryCta>
          </SectionHead>
            <LearnPanel
              title="How to use SEOGram honestly"
              items={[
                {
                  title: 'Audit a sample, then audit templates',
                  what: 'A crawl limit means you see a sample. That is enough to find systemic problems but not enough to certify every URL.',
                  why: 'Different templates have different metadata, schema, and performance profiles.',
                  how: 'Start with the homepage and a handful of key pages, then run on-page analysis on one page from each template.',
                  interpret: 'A homepage score of 85 with a product template at 45 is a template problem, not a site-wide success.',
                  improve: 'Fix the template, redeploy, and re-audit a page that uses it.',
                  example: 'Example: A homepage score of 90 and a product template score of 45 means the template needs work.',
                },
                {
                  title: 'Treat scores as diagnostics',
                  what: 'The overall score is a weighted average of measurable checks.',
                  why: 'Scores compress complexity. Two sites with the same score can have completely different problems.',
                  interpret: 'Read the category scores and the issue list. A single critical issue matters more than a ten-point difference in a vanity score.',
                  how: 'SEOGram weights by severity and publishes the category weights in every audit.',
                  improve: 'Set a minimum bar for critical and high issues, then work on the weakest category.',
                  example: 'Example: A 90 score built from cosmetic warnings is weaker than an 80 dragged down by one site-wide indexing failure.',
                },
                {
                  title: 'Never buy a metric you cannot verify',
                  what: 'Authority scores and traffic estimates are proprietary models.',
                  why: 'They can be useful for relative comparison but are not Google metrics and should not be presented as facts.',
                  how: 'SEOGram labels provider data and shows explicit unavailable states elsewhere.',
                  interpret: 'A missing metric is more honest than a fabricated one.',
                  improve: 'Use first-party analytics, Search Console, and real conversions to judge SEO performance.',
                  example: 'Example: A purchased link package can raise a third-party authority number without moving a single valuable query.',
                },
              ]}
            />
        </Section>

        <div style={{ height: 40 }} />
      </Container>
    </ToolPage>
  );
}
