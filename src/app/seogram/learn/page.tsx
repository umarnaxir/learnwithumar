import type { Metadata } from 'next';
import { LearnClient } from './LearnClient';

export const metadata: Metadata = {
  title: 'Learn SEO',
  description:
    'Practical SEO education: crawling and indexing, on-page relevance, Core Web Vitals, links, local SEO, international targeting, and how SEOGram scores work.',
  alternates: { canonical: '/seogram/learn' },
};

export default function LearnPage() {
  return <LearnClient />;
}
