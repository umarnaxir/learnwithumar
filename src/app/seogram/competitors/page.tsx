import type { Metadata } from 'next';
import { CompetitorsClient } from './CompetitorsClient';

export const metadata: Metadata = {
  title: 'Competitor Website Comparison',
  description:
    'Compare two to four homepages on measured crawl signals: metadata, content depth, links, images, performance, and security. No invented traffic or authority estimates.',
  alternates: { canonical: '/seogram/competitors' },
};

export default function CompetitorsPage() {
  return <CompetitorsClient />;
}
