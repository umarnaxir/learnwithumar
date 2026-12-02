import type { Metadata } from 'next';
import { HowToUseClient } from './HowToUseClient';

export const metadata: Metadata = {
  title: 'How to Use SEOGram — Step-by-Step Guide',
  description:
    'Step-by-step guide to using every SEOGram tool: Website Audit, PageSpeed, On-Page, Keywords, Backlinks, Domain, Competitors, Local, Technical, Utilities, Generators, and Reports.',
};

export default function HowToUsePage() {
  return <HowToUseClient />;
}
