import type { Metadata } from 'next';
import { AuditClient } from './AuditClient';

export const metadata: Metadata = {
  title: 'Free Website SEO Audit',
  description:
    'Crawl a real website and get an explainable SEO score across technical, on-page, performance, mobile, content, accessibility, and security checks.',
  alternates: { canonical: '/seogram/audit' },
};

export default function AuditPage() {
  return <AuditClient />;
}
