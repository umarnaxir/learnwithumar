import type { Metadata } from 'next';
import { DomainClient } from './DomainClient';

export const metadata: Metadata = {
  title: 'Domain Overview & Registration Data',
  description:
    'Check RDAP registration dates, registrar, domain age, and provider-backed rank and backlink metrics. SEOGram never invents Domain Authority or organic traffic.',
  alternates: { canonical: '/seogram/domain' },
};

export default function DomainPage() {
  return <DomainClient />;
}
