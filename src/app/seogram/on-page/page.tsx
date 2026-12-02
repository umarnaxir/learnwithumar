import type { Metadata } from 'next';
import { OnPageClient } from './OnPageClient';

export const metadata: Metadata = {
  title: 'On-Page SEO Analysis',
  description:
    'Analyse a single page in depth: SERP preview, metadata, readability, headings, keyword density, links, images, structured data, and actionable on-page checks.',
  alternates: { canonical: '/seogram/on-page' },
};

export default function OnPagePage() {
  return <OnPageClient />;
}
