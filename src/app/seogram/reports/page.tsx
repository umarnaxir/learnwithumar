import type { Metadata } from 'next';
import { ReportsClient } from './ReportsClient';

export const metadata: Metadata = {
  title: 'Saved SEO Reports',
  description:
    'Open, export, print, or delete SEO audit reports saved in your browser. JSON, CSV, and print-to-PDF exports with no account required.',
  alternates: { canonical: '/seogram/reports' },
};

export default function ReportsPage() {
  return <ReportsClient />;
}
