import type { Metadata } from 'next';
import { PageSpeedClient } from './PageSpeedClient';

export const metadata: Metadata = {
  title: 'PageSpeed Insights — Mobile & Desktop',
  description:
    'Run Google PageSpeed Insights on any public page. Real Lighthouse lab metrics, Chrome UX Report field data, and plain-English recommendations for mobile and desktop.',
  alternates: { canonical: '/seogram/pagespeed' },
};

export default function PageSpeedPage() {
  return <PageSpeedClient />;
}
