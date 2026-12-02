import type { Metadata } from 'next';
import { KeywordsClient } from './KeywordsClient';

export const metadata: Metadata = {
  title: 'Free Keyword Research',
  description:
    'Find real Google Autocomplete keyword suggestions, classify search intent, build topic clusters, and export keyword lists. Provider metrics are clearly labelled and never invented.',
  alternates: { canonical: '/seogram/keywords' },
};

export default function KeywordsPage() {
  return <KeywordsClient />;
}
