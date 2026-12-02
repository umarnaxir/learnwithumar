import type { Metadata } from 'next';
import { getProviderStatus } from '@/lib/seogram/services/providers';
import { SeoGramHomeClient } from './SeoGramHomeClient';

const baseUrl = process.env.NEXT_PUBLIC_SITE_URL || 'https://learnwithumar.vercel.app';

export const metadata: Metadata = {
  title: 'SEOGram — Free SEO Audit, Analysis & Learning Tools',
  description:
    'A free SEO toolkit with real website audits, PageSpeed Insights, on-page analysis, keyword research, technical checks, local SEO, generators, and exports. No invented metrics.',
  alternates: { canonical: `${baseUrl}/seogram` },
  openGraph: {
    title: 'SEOGram — Free SEO Audit & Analysis Toolkit',
    description:
      'Crawl real websites, measure real pages, and learn why each result matters. PageSpeed, technical SEO, keywords, backlinks, generators, and reports.',
    url: `${baseUrl}/seogram`,
    type: 'website',
    images: [{ url: '/opengraph-image', width: 1200, height: 630, alt: 'SEOGram — free SEO toolkit by Learn with Umar' }],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'SEOGram — Free SEO Audit & Analysis Toolkit',
    description: 'Real crawls, explainable scores, PageSpeed data, technical checks, and free generators.',
    images: ['/twitter-image'],
  },
};

export default function SeoGramOverviewPage() {
  return <SeoGramHomeClient providers={getProviderStatus()} />;
}
