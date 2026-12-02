'use client';

import React from 'react';
import Link from 'next/link';
import styled from 'styled-components';
import { ArrowRight } from 'lucide-react';
import { Container } from '@/components/ui/primitives';
import {
  ToolPage,
  Eyebrow,
  PageTitle,
  PageLead,
  ChipRow,
  Chip,
  Panel,
  PanelHeader,
  PanelTitle,
  PanelDescription,
} from '@/components/seogram/ui';

const GuideGrid = styled.div`
  display: grid;
  grid-template-columns: 1fr;
  gap: 16px;

  @media (min-width: 768px) {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
`;

const StepList = styled.ol`
  margin: 12px 0 16px;
  padding-left: 18px;
  display: flex;
  flex-direction: column;
  gap: 6px;
  font-size: 13.5px;
  line-height: 1.55;
  color: ${({ theme }) => theme.colors.textSecondary};
`;

const OpenToolLink = styled(Link)`
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 12.5px;
  font-weight: 600;
  color: ${({ theme }) => theme.colors.text};
  text-decoration: none;
  padding: 6px 12px;
  border-radius: 8px;
  border: 1px solid ${({ theme }) => theme.colors.border};
  background: ${({ theme }) => theme.colors.surface};
  transition: all 0.15s ease;

  &:hover {
    border-color: ${({ theme }) => theme.colors.borderHover};
    transform: translateY(-1px);
  }
`;

const guides = [
  {
    title: '1. Website SEO Audit',
    href: '/seogram/audit',
    summary: 'Crawl your site and get an explainable SEO score with critical, warning, and info checks.',
    steps: [
      'Enter your full website URL (e.g. https://example.com).',
      'Choose how many pages to crawl (5 pages is recommended) and crawl depth.',
      'Optionally enter a target keyword to check placement on the homepage.',
      'Click "Run free audit" to inspect titles, meta descriptions, headings, canonicals, images, and broken links.',
      'Use Share, JSON, CSV, or Print / Save PDF to export your audit report.',
    ],
  },
  {
    title: '2. PageSpeed Insights',
    href: '/seogram/pagespeed',
    summary: 'Measure Core Web Vitals and Lighthouse performance for Mobile and Desktop.',
    steps: [
      'Paste any publicly reachable page URL.',
      'Select Mobile (recommended) or Desktop strategy.',
      'Click "Analyse with Google" to fetch real Lighthouse lab & CrUX field metrics.',
      'Note: If Google’s shared anonymous quota is exhausted, add PAGESPEED_API_KEY in .env.local.',
    ],
  },
  {
    title: '3. On-Page SEO',
    href: '/seogram/on-page',
    summary: 'Deep-dive into a single page’s metadata, headings, content structure, and keyword usage.',
    steps: [
      'Enter the exact page URL you want to optimise.',
      'Add your target keyword (optional) to check title, H1, and body placement.',
      'Review the actionable checklist and fix missing alt text, duplicate headings, or thin copy.',
    ],
  },
  {
    title: '4. Keyword Research',
    href: '/seogram/keywords',
    summary: 'Discover real keyword suggestions, related queries, and long-tail opportunities.',
    steps: [
      'Enter a short seed keyword (e.g. "software", "seo audit") — avoid full sentences.',
      'Select your target Location and Language.',
      'Click "Find keywords" to get real Google Autocomplete suggestions (plus volume/CPC if DataForSEO is connected).',
    ],
  },
  {
    title: '5. Backlink Analysis',
    href: '/seogram/backlinks',
    summary: 'Inspect referring domains, anchor text distribution, and link risk.',
    steps: [
      'Enter a root domain or full URL.',
      'Click "Analyse backlinks" to query referring domains and anchors.',
      'Note: Live backlink counts require DATAFORSEO_LOGIN and DATAFORSEO_PASSWORD on the server.',
    ],
  },
  {
    title: '6. Domain Analysis',
    href: '/seogram/domain',
    summary: 'Check RDAP domain registration, domain age, and provider-backed authority metrics.',
    steps: [
      'Enter a root domain (e.g. example.com).',
      'Click "Analyse domain" to view factual RDAP registration dates and nameservers.',
      'Export the report anytime using Copy JSON, JSON, Share, or Print / Save PDF.',
    ],
  },
  {
    title: '7. Competitor Analysis',
    href: '/seogram/competitors',
    summary: 'Compare your domain side-by-side against competing websites.',
    steps: [
      'Enter your domain and one or more competitor domains.',
      'Run the comparison to inspect on-page signals, structure, and available metrics.',
    ],
  },
  {
    title: '8. Technical SEO',
    href: '/seogram/technical',
    summary: 'Verify robots.txt, XML sitemaps, canonicals, redirects, and indexability.',
    steps: [
      'Enter your website URL.',
      'Inspect crawlability, status codes, redirect chains, and structured data.',
    ],
  },
  {
    title: '9. Local SEO',
    href: '/seogram/local',
    summary: 'Audit local business signals, NAP consistency, and local keyword opportunities.',
    steps: [
      'Enter your business name, city/region, or website URL.',
      'Follow the local checklist for Google Business Profile and local schema.',
    ],
  },
  {
    title: '10. SEO Utilities & Generators',
    href: '/seogram/generators',
    summary: 'Generate valid XML sitemaps, robots.txt, llms.txt, meta tags, and JSON-LD schema.',
    steps: [
      'Pick a generator tab (Sitemap, robots.txt, llms.txt, Meta tags, or Schema).',
      'Fill in your URLs or site details and click Generate.',
      'Copy or download the validated output directly into your project.',
    ],
  },
  {
    title: '11. SEO Utilities',
    href: '/seogram/utilities',
    summary: 'Inspect HTTP headers, redirect chains, SERP snippets, and URL parameters.',
    steps: [
      'Choose a utility tab (Headers, Redirects, SERP Preview, or URL Inspector).',
      'Enter the target URL and run the check to see live server responses.',
    ],
  },
  {
    title: '12. Reports & Learning Centre',
    href: '/seogram/reports',
    summary: 'Review saved reports, share/print as PDF, and learn every SEO concept.',
    steps: [
      'Open Reports to view recent audits and export them as JSON, CSV, or Share/Print as PDF.',
      'Visit Learn (/seogram/learn) to understand what each metric means and how to fix issues.',
    ],
  },
];

export function HowToUseClient() {
  return (
    <ToolPage>
      <Container>
        <Eyebrow>SEOGRAM DOCUMENTATION</Eyebrow>
        <PageTitle>How to Use SEOGram</PageTitle>
        <PageLead>
          A simple, step-by-step guide to every tool in SEOGram—what to enter, how to read the results, and how to share or save your reports as PDF.
        </PageLead>

        <ChipRow>
          <Chip>14 SEO Tools</Chip>
          <Chip>Step-by-step</Chip>
          <Chip>Print / Save PDF</Chip>
          <Chip>No fake metrics</Chip>
        </ChipRow>

        <GuideGrid>
          {guides.map((guide) => (
            <Panel key={guide.href}>
              <PanelHeader>
                <div>
                  <PanelTitle>{guide.title}</PanelTitle>
                  <PanelDescription>{guide.summary}</PanelDescription>
                </div>
              </PanelHeader>
              <StepList>
                {guide.steps.map((step) => (
                  <li key={step}>{step}</li>
                ))}
              </StepList>
              <OpenToolLink href={guide.href}>
                Open tool <ArrowRight size={13} />
              </OpenToolLink>
            </Panel>
          ))}
        </GuideGrid>
      </Container>
    </ToolPage>
  );
}
