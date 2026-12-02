import type { Metadata } from 'next';
import { SeoGramNav } from '@/components/seogram/SeoGramNav';
import { Footer } from '@/components/navigation/Footer';
import { PrintHelper } from '@/components/seogram/PrintHelper';

const baseUrl = process.env.NEXT_PUBLIC_SITE_URL || 'https://learnwithumar.vercel.app';

export const metadata: Metadata = {
  title: {
    default: 'SEOGram — Free SEO Audit, Analysis & Learning Tools',
    template: '%s | SEOGram by Learn with Umar',
  },
  description:
    'Run free, real SEO audits with crawlability, indexability, on-page checks, PageSpeed lab and field data, keyword suggestions, domain registration data, technical tools, and generators. Every score is explainable.',
  alternates: {
    canonical: `${baseUrl}/seogram`,
  },
  openGraph: {
    title: 'SEOGram — Free SEO Audit & Analysis Toolkit',
    description:
      'A free SEO toolkit with real crawls, explainable scores, PageSpeed integration, technical checks, generators, and learning material.',
    url: `${baseUrl}/seogram`,
    type: 'website',
    images: [
      {
        url: '/opengraph-image',
        width: 1200,
        height: 630,
        alt: 'SEOGram — free SEO toolkit by Learn with Umar',
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'SEOGram — Free SEO Audit & Analysis Toolkit',
    description:
      'Real crawls, explainable scores, PageSpeed data, technical checks, and free generators. No paid plans.',
    images: ['/twitter-image'],
  },
};

export default function SeoGramLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <SeoGramNav />
      <PrintHelper />
      <main>{children}</main>
      <Footer />
    </>
  );
}