import type { Metadata } from 'next';
import { BacklinksClient } from './BacklinksClient';

export const metadata: Metadata = {
  title: 'Backlink Checker',
  description:
    'Check referring domains, backlink rows, anchor text, follow distribution, and link risk with real provider data. SEOGram never fabricates backlink counts or spam scores.',
  alternates: { canonical: '/seogram/backlinks' },
};

export default function BacklinksPage() {
  return <BacklinksClient />;
}
