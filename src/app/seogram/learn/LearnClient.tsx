'use client';

import React from 'react';
import Link from 'next/link';
import { ArrowRight, BookOpen, Compass, Gauge, Globe2, Link2, MapPin, Search, ShieldCheck, Swords, Wrench } from 'lucide-react';
import { Container } from '@/components/ui/primitives';
import {
  Chip,
  Grid,
  LearnPanel,
  Panel,
  PanelDescription,
  PanelHeader,
  PanelTitle,
  ToolHero,
  ToolLinkCard,
  ToolPage,
} from '@/components/seogram/ui';

const TOPICS = [
  {
    icon: Compass,
    title: 'What SEO actually is',
    body: 'SEO is the practice of helping people find useful pages through search. It combines crawling, indexing, relevance, experience, and trust. No single trick replaces a clear page that satisfies a real query.',
    link: { href: '/digital-marketing/seo-fundamentals', label: 'SEO fundamentals course' },
  },
  {
    icon: Search,
    title: 'Crawling, indexing, ranking',
    body: 'Crawlers discover URLs, fetch them, and decide whether to index them. Ranking happens later, using hundreds of signals. A page cannot rank if it cannot be crawled, is noindexed, or duplicates another URL.',
    link: { href: '/seogram/technical', label: 'Technical tools' },
  },
  {
    icon: Gauge,
    title: 'Performance and Core Web Vitals',
    body: 'LCP measures loading, INP measures responsiveness, and CLS measures visual stability. Field data from real users matters more than a single lab run, but lab data helps you find the cause.',
    link: { href: '/seogram/pagespeed', label: 'PageSpeed Insights' },
  },
  {
    icon: Link2,
    title: 'Links and authority',
    body: 'Links are discovery paths and editorial signals. Quality and relevance matter more than raw count. Authority scores are third-party models, not Google metrics. Never buy links or fake reviews.',
    link: { href: '/seogram/backlinks', label: 'Backlink analysis' },
  },
  {
    icon: MapPin,
    title: 'Local SEO',
    body: 'Local results depend on proximity, prominence, and relevance. Your Google Business Profile, reviews, citations, and consistent NAP data often matter more than on-page tweaks. Do not create thin doorway pages for every suburb.',
    link: { href: '/seogram/local', label: 'Local audit' },
  },
  {
    icon: Globe2,
    title: 'International SEO',
    body: 'Use hreflang to connect language and region variants, and self-referencing canonicals to consolidate duplicates. Do not mix hreflang, canonical, and redirect signals across conflicting URLs.',
    link: { href: '/seogram/technical', label: 'Hreflang checker' },
  },
  {
    icon: ShieldCheck,
    title: 'SEO myths to unlearn',
    body: 'Meta keywords are ignored. Keyword density is not a ranking target. Domain age is not a score. More pages do not automatically mean more traffic. Google does not have a single “SEO score” you can max out.',
    link: { href: '/seogram/audit', label: 'Run an evidence-based audit' },
  },
  {
    icon: Swords,
    title: 'Competitive research',
    body: 'Study competitor positioning, offers, information architecture, and content quality directly. Third-party traffic estimates are models. Use them for hypotheses, never as facts in a client report.',
    link: { href: '/seogram/competitors', label: 'Compare homepages' },
  },
];

const SCORE_ITEMS = [
  {
    title: 'The score formula',
    what: 'Each check has a severity. The overall score is a weighted average of passing, warning, and failing checks, grouped into seven categories.',
    why: 'Weighting prevents a minor image issue from outweighing a site-wide indexing block.',
    how: 'SEOGram publishes the category weights and every check value in the audit result. Checks marked informational are excluded.',
    interpret: '90+ is strong, 70–89 needs work, below 70 has significant issues. These are SEOGram bands, not Google ranking thresholds.',
    improve: 'Fix critical and high severity issues first. Re-run after deployment and compare the same pages.',
    example: 'Example: One critical noindex can outweigh ten low-severity image warnings because severity is weighted.',
  },
  {
    title: 'What is not in the score',
    what: 'Backlink authority, organic traffic, keyword rankings, and conversion data are not part of the score.',
    why: 'They require provider data or first-party analytics that a crawl cannot see.',
    how: 'The audit lists its limitations and labels provider-only metrics separately.',
    interpret: 'A perfect technical score does not guarantee rankings. It removes avoidable obstacles.',
    improve: 'Combine SEOGram with Search Console, analytics, and real revenue data.',
    example: 'Example: A site can score 95 on the crawl and still get zero organic traffic because it targets queries nobody searches.',
  },
  {
    title: 'Why two audits can differ',
    what: 'Websites change, CDNs route differently, A/B tests run, and providers update data.',
    why: 'Point-in-time measurements are not permanent facts.',
    how: 'SEOGram records the scan time, response timing, and user agent. Expensive results are cached briefly.',
    interpret: 'Compare audits run close together and on the same URL set. Do not compare a homepage audit to a deep-page audit.',
    improve: 'Keep an export of the before state and document what changed between runs.',
    example: 'Example: A CDN cache purge between runs can change TTFB and performance signals without any code change.',
  },
];

export function LearnClient() {
  return (
    <ToolPage>
      <Container>
        <ToolHero
          title="Learn SEO by doing"
          lead="Short, practical explanations of the concepts behind every SEOGram tool. Read the idea, run the check on a real site, and apply the fix."
          chips={['No fluff', 'Beginner to intermediate', 'Linked to tools', 'Free']}
        />

        <Panel>
          <PanelHeader>
            <div>
              <PanelTitle>The three jobs of SEO</PanelTitle>
              <PanelDescription>Every tactic should serve discovery, relevance, or trust. If it serves none, it is probably noise.</PanelDescription>
            </div>
          </PanelHeader>
          <Grid $min="220px">
            <div style={{ border: '1px solid var(--seogram-border)', borderRadius: 9, padding: 14 }}>
              <div style={{ fontSize: 9.5, fontWeight: 700, letterSpacing: '0.08em', textTransform: 'uppercase', color: 'var(--seogram-muted)' }}>1 · Discovery</div>
              <div style={{ fontSize: 13, fontWeight: 650, marginTop: 4 }}>Can search engines find and access the page?</div>
              <div style={{ fontSize: 11.5, lineHeight: 1.65, color: 'var(--seogram-secondary)', marginTop: 4 }}>
                Crawlable HTML, working status codes, sensible internal links, robots.txt, sitemaps, and no accidental blocks. Technical SEO is mostly removing friction here.
              </div>
            </div>
            <div style={{ border: '1px solid var(--seogram-border)', borderRadius: 9, padding: 14 }}>
              <div style={{ fontSize: 9.5, fontWeight: 700, letterSpacing: '0.08em', textTransform: 'uppercase', color: 'var(--seogram-muted)' }}>2 · Relevance</div>
              <div style={{ fontSize: 13, fontWeight: 650, marginTop: 4 }}>Does the page answer the query better than alternatives?</div>
              <div style={{ fontSize: 11.5, lineHeight: 1.65, color: 'var(--seogram-secondary)', marginTop: 4 }}>
                Search intent, clear titles, useful depth, original information, good structure, and internal links that establish context.
              </div>
            </div>
            <div style={{ border: '1px solid var(--seogram-border)', borderRadius: 9, padding: 14 }}>
              <div style={{ fontSize: 9.5, fontWeight: 700, letterSpacing: '0.08em', textTransform: 'uppercase', color: 'var(--seogram-muted)' }}>3 · Trust</div>
              <div style={{ fontSize: 13, fontWeight: 650, marginTop: 4 }}>Would a person and a search engine recommend this page?</div>
              <div style={{ fontSize: 11.5, lineHeight: 1.65, color: 'var(--seogram-secondary)', marginTop: 4 }}>
                Accurate claims, real authorship, secure delivery, accessible design, genuine reviews, and links earned because the page deserves them.
              </div>
            </div>
          </Grid>
        </Panel>

        <div style={{ height: 14 }} />
        <Grid $min="235px">
          {TOPICS.map((topic) => {
            const Icon = topic.icon;
            return (
              <div key={topic.title} style={{ border: '1px solid var(--seogram-border)', borderRadius: 10, padding: 16, background: 'var(--seogram-card)', display: 'flex', flexDirection: 'column', gap: 8 }}>
                <Icon size={17} style={{ opacity: 0.7 }} />
                <div style={{ fontSize: 13, fontWeight: 650, letterSpacing: '-0.01em' }}>{topic.title}</div>
                <div style={{ fontSize: 11.5, lineHeight: 1.65, color: 'var(--seogram-secondary)', flex: 1 }}>{topic.body}</div>
                <Link href={topic.link.href} style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: 11, fontWeight: 650, marginTop: 2 }}>
                  {topic.link.label} <ArrowRight size={11} />
                </Link>
              </div>
            );
          })}
        </Grid>

        <div style={{ height: 14 }} />
        <LearnPanel title="How SEOGram scores work" items={SCORE_ITEMS} />

        <div style={{ height: 14 }} />
        <Panel>
          <PanelHeader>
            <div>
              <PanelTitle>Put it into practice</PanelTitle>
              <PanelDescription>Run a real audit and use the explanations inside each issue as your lesson.</PanelDescription>
            </div>
          </PanelHeader>
          <Grid $min="220px">
            <ToolLinkCard href="/seogram/audit">
              <span className="icon"><Search size={15} /></span>
              <span className="title">Audit a website <ArrowRight size={12} style={{ opacity: 0.4 }} /></span>
              <span className="desc">Find systemic issues across a small, respectful crawl.</span>
            </ToolLinkCard>
            <ToolLinkCard href="/seogram/on-page">
              <span className="icon"><BookOpen size={15} /></span>
              <span className="title">Analyse one page <ArrowRight size={12} style={{ opacity: 0.4 }} /></span>
              <span className="desc">Study metadata, content, headings, links, and schema in detail.</span>
            </ToolLinkCard>
            <ToolLinkCard href="/seogram/technical">
              <span className="icon"><Wrench size={15} /></span>
              <span className="title">Diagnose a hunch <ArrowRight size={12} style={{ opacity: 0.4 }} /></span>
              <span className="desc">Check robots, sitemaps, canonicals, redirects, and indexability.</span>
            </ToolLinkCard>
          </Grid>
        </Panel>

        <div style={{ height: 14 }} />
        <Panel>
          <PanelHeader>
            <div>
              <PanelTitle>Recommended learning path</PanelTitle>
              <PanelDescription>A sensible order for someone new to SEO.</PanelDescription>
            </div>
          </PanelHeader>
          <ol style={{ margin: 0, paddingLeft: 20, display: 'grid', gap: 9 }}>
            {[
              'Understand search intent: what problem is the searcher trying to solve?',
              'Learn how crawling and indexing work, then check a real site for accidental blocks.',
              'Practice writing titles, descriptions, and H1s that describe the page honestly.',
              'Study information architecture: which pages link to which, and why.',
              'Measure performance with field data, then use lab data to find causes.',
              'Learn how links and mentions are earned, not bought.',
              'Build a measurement habit: Search Console, analytics, and one SEOGram export per release.',
            ].map((step, index) => (
              <li key={step} style={{ fontSize: 11.5, lineHeight: 1.65 }}>
                <strong>Step {index + 1}: </strong>{step}
              </li>
            ))}
          </ol>
          <div style={{ height: 10 }} />
          <Chip $tone="success">Free forever</Chip>
          <span style={{ fontSize: 11, color: 'var(--seogram-secondary)', marginLeft: 8 }}>No account, no paid plans, no premium labels.</span>
        </Panel>

        <div style={{ height: 40 }} />
      </Container>
    </ToolPage>
  );
}
