import type { Metadata } from 'next';
import { UtilitiesClient } from './UtilitiesClient';

export const metadata: Metadata = {
  title: 'Free SEO Utilities',
  description:
    'Check HTTP status, headers, DNS, SSL certificates, RDAP domain age, favicons, HTML source, metadata, images, links, and mobile readiness. Free and SSRF-protected.',
  alternates: { canonical: '/seogram/utilities' },
};

export default function UtilitiesPage() {
  return <UtilitiesClient />;
}
