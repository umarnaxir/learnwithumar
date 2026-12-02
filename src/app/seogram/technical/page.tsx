import type { Metadata } from 'next';
import { TechnicalClient } from './TechnicalClient';

export const metadata: Metadata = {
  title: 'Technical SEO Tools',
  description:
    'Check robots.txt, XML sitemaps, canonicals, redirect chains, broken links, indexability, structured data, and hreflang with real requests and explainable results.',
  alternates: { canonical: '/seogram/technical' },
};

export default function TechnicalPage() {
  return <TechnicalClient />;
}
