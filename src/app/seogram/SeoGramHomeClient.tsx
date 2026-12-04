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
  display: flex;
  align-items: flex-end;
  min-height: 100vh;
  margin-top: -72px;
  padding: 112px 0 56px;
  background: ${({ theme }) =>
    theme.mode === 'dark'
      ? `
        radial-gradient(circle at 18% 20%, rgba(255, 107, 53, 0.12) 0%, transparent 50%),
        radial-gradient(circle at 82% 25%, rgba(139, 92, 246, 0.14) 0%, transparent 52%),
        #000000
      `
      : `
        radial-gradient(circle at 18% 20%, rgba(255, 107, 53, 0.08) 0%, transparent 52%),
        radial-gradient(circle at 82% 25%, rgba(139, 92, 246, 0.08) 0%, transparent 54%),
        #FFFFFF
      `};
  border-bottom: 1px solid ${({ theme }) => theme.colors.border};

  @media (min-width: 768px) {
    min-height: 100vh;
    padding: 132px 0 72px;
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
  position: relative;
  overflow: hidden;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  height: 44px;
  padding: 0 19px;
  border-radius: 10px;
  background: ${({ theme }) =>
    theme.mode === 'dark' ? 'rgba(255, 255, 255, 0.92)' : 'rgba(15, 15, 18, 0.88)'};
  backdrop-filter: blur(14px) saturate(180%);
  -webkit-backdrop-filter: blur(14px) saturate(180%);
  border: 1px solid ${({ theme }) =>
    theme.mode === 'dark' ? 'rgba(255, 255, 255, 0.35)' : 'rgba(255, 255, 255, 0.18)'};
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.12), inset 0 1px 0 rgba(255, 255, 255, 0.28);
  color: ${({ theme }) => theme.colors.textInverse};
  font-size: 12.5px;
  font-weight: 500;
  text-decoration: none;
  transition: transform 0.2s ease, box-shadow 0.2s ease;

  &::after {
    content: '';
    position: absolute;
    top: 0;
    left: -100%;
    width: 60%;
    height: 100%;
    background: linear-gradient(90deg, transparent, rgba(255, 255, 255, 0.28), transparent);
    transform: skewX(-20deg);
    transition: left 0.55s ease;
  }

  &:hover::after {
    left: 140%;
  }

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

const FeatureList = styled.div`
  border: 1px solid ${({ theme }) => theme.colors.border};
  border-radius: 16px;
  overflow: hidden;
  background: ${({ theme }) => (theme.mode === 'dark' ? 'rgba(16, 16, 16, 0.72)' : 'rgba(255, 255, 255, 0.85)')};
`;

const FeatureRow = styled(Link)`
  display: grid;
  grid-template-columns: auto 1fr auto;
  align-items: center;
  gap: 16px;
  padding: 18px 22px;
  text-decoration: none;
  border-bottom: 1px solid ${({ theme }) => theme.colors.borderLight};
  transition: background-color 0.18s ease;

  &:last-child {
    border-bottom: none;
  }

  &:hover {
    background: ${({ theme }) => theme.colors.surface};
  }

  &:hover .row-icon {
    border-color: rgba(255, 107, 53, 0.45);
    color: rgb(255, 107, 53);
    background: rgba(255, 107, 53, 0.08);
  }

  .row-icon {
    width: 36px;
    height: 36px;
    border-radius: 9px;
    display: flex;
    align-items: center;
    justify-content: center;
    background: ${({ theme }) => theme.colors.surface};
    border: 1px solid ${({ theme }) => theme.colors.border};
    color: ${({ theme }) => theme.colors.text};
    transition: all 0.18s ease;
  }

  .row-title {
    font-family: ${({ theme }) => theme.fonts.sans};
    font-size: 15px;
    font-weight: 500;
    color: ${({ theme }) => theme.colors.text};
    margin-bottom: 2px;
  }

  .row-desc {
    font-size: 13px;
    color: ${({ theme }) => theme.colors.textMuted};
    line-height: 1.5;
  }

  .row-arrow {
    color: ${({ theme }) => theme.colors.textMuted};
    opacity: 0.55;
    transition: transform 0.18s ease, color 0.18s ease, opacity 0.18s ease;
  }

  &:hover .row-arrow {
    opacity: 1;
    color: rgb(255, 107, 53);
    transform: translate(2px, -2px);
  }
`;

const UtilityStrip = styled.div`
  display: grid;
  grid-template-columns: 1fr;
  border: 1px solid ${({ theme }) => theme.colors.border};
  border-radius: 16px;
  overflow: hidden;
  background: ${({ theme }) => (theme.mode === 'dark' ? 'rgba(16, 16, 16, 0.72)' : 'rgba(255, 255, 255, 0.85)')};

  @media (min-width: 768px) {
    grid-template-columns: repeat(2, 1fr);
  }
`;

const UtilityItem = styled(Link)`
  display: flex;
  align-items: flex-start;
  gap: 14px;
  padding: 20px 22px;
  text-decoration: none;
  border-bottom: 1px solid ${({ theme }) => theme.colors.borderLight};
  transition: background-color 0.18s ease;

  @media (min-width: 768px) {
    &:nth-child(odd) {
      border-right: 1px solid ${({ theme }) => theme.colors.borderLight};
    }
    &:nth-last-child(-n + 2) {
      border-bottom: none;
    }
  }

  &:last-child {
    border-bottom: none;
  }

  &:hover {
    background: ${({ theme }) => theme.colors.surface};
  }

  .u-icon {
    width: 34px;
    height: 34px;
    flex-shrink: 0;
    border-radius: 8px;
    display: flex;
    align-items: center;
    justify-content: center;
    background: rgba(255, 107, 53, 0.08);
    border: 1px solid rgba(255, 107, 53, 0.22);
    color: rgb(255, 107, 53);
  }

  .u-title {
    font-family: ${({ theme }) => theme.fonts.sans};
    font-size: 15px;
    font-weight: 500;
    color: ${({ theme }) => theme.colors.text};
    display: flex;
    align-items: center;
    gap: 6px;
    margin-bottom: 4px;
  }

  .u-desc {
    font-size: 13px;
    line-height: 1.55;
    color: ${({ theme }) => theme.colors.textMuted};
  }
`;



export function SeoGramHomeClient({ providers }: { providers: ProviderStatus }) {
  return (
    <ToolPage style={{ paddingTop: 0 }}>
      <Hero>
        <HeroGraphBackground />
        <Container style={{ position: 'relative', zIndex: 1 }}>
          <HeroGrid>
            <div>
              <Eyebrow>SEOGram · Free SEO toolkit</Eyebrow>
              <PageTitle>
                SEO tools that
                <br />
                <span
                  style={{
                    display: 'inline-block',
                    paddingLeft: 'clamp(20px, 5vw, 64px)',
                    position: 'relative',
                  }}
                >
                  show their work.
                  <svg
                    viewBox="0 0 320 18"
                    fill="none"
                    preserveAspectRatio="none"
                    aria-hidden="true"
                    style={{
                      position: 'absolute',
                      left: 'clamp(20px, 5vw, 64px)',
                      right: 0,
                      bottom: '-8px',
                      width: 'calc(100% - clamp(20px, 5vw, 64px))',
                      height: '12px',
                      pointerEvents: 'none',
                    }}
                  >
                    <path
                      d="M4 13 C 85 3, 215 3, 316 11"
                      stroke="rgb(255, 107, 53)"
                      strokeWidth="3.5"
                      strokeLinecap="round"
                    />
                  </svg>
                </span>
              </PageTitle>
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
        {TOOL_GROUPS.map((group, idx) => (
          <Section key={group.title}>
            <SectionHead>
              <div>
                <SectionTitle>{group.title}</SectionTitle>
                <SectionLead>{group.description}</SectionLead>
              </div>
            </SectionHead>
            {idx === 0 && (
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
            )}
            {idx === 1 && (
              <FeatureList>
                {group.tools.map((tool) => {
                  const Icon = tool.icon;
                  return (
                    <FeatureRow key={tool.href} href={tool.href}>
                      <span className="row-icon"><Icon size={16} /></span>
                      <div>
                        <div className="row-title">{tool.label}</div>
                        <div className="row-desc">{tool.description}</div>
                      </div>
                      <ArrowUpRight size={15} className="row-arrow" />
                    </FeatureRow>
                  );
                })}
              </FeatureList>
            )}
            {idx === 2 && (
              <UtilityStrip>
                {group.tools.map((tool) => {
                  const Icon = tool.icon;
                  return (
                    <UtilityItem key={tool.href} href={tool.href}>
                      <span className="u-icon"><Icon size={16} /></span>
                      <div>
                        <div className="u-title">{tool.label} <ArrowUpRight size={12} style={{ opacity: 0.45 }} /></div>
                        <div className="u-desc">{tool.description}</div>
                      </div>
                    </UtilityItem>
                  );
                })}
              </UtilityStrip>
            )}
          </Section>
        ))}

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
