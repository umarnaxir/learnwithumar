import type { Metadata } from 'next';
import { GeneratorsClient } from './GeneratorsClient';

export const metadata: Metadata = {
  title: 'Free SEO Generators',
  description:
    'Generate XML sitemaps, robots.txt, llms.txt, meta tags, and schema markup with validation warnings. Free, client-side, and ready to download.',
  alternates: { canonical: '/seogram/generators' },
};

export default function GeneratorsPage() {
  return <GeneratorsClient />;
}
