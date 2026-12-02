import type { Metadata } from 'next';
import { LocalClient } from './LocalClient';

export const metadata: Metadata = {
  title: 'Local SEO Audit',
  description:
    'Audit LocalBusiness schema, NAP signals, tap-to-call links, maps, service areas, and local page content. SEOGram does not fabricate local pack rankings.',
  alternates: { canonical: '/seogram/local' },
};

export default function LocalPage() {
  return <LocalClient />;
}
