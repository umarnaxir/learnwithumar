import type { ProviderStatus } from '@/types/seogram';

export function getProviderStatus(): ProviderStatus {
  const pageSpeedKey = Boolean(process.env.PAGESPEED_API_KEY?.trim());
  const dataForSeo = Boolean(
    process.env.DATAFORSEO_LOGIN?.trim() && process.env.DATAFORSEO_PASSWORD?.trim()
  );
  return {
    pagespeed: {
      integrated: true,
      configured: pageSpeedKey,
      mode: pageSpeedKey ? 'api-key' : 'public-quota',
      label: 'Google PageSpeed Insights',
      docsUrl: 'https://developers.google.com/speed/docs/insights/v5/get-started',
      note: pageSpeedKey
        ? 'Using the configured Google API key. Real Lighthouse lab data and CrUX field data are available.'
        : 'Using Google’s public quota. Google can reject anonymous requests when shared quota is exhausted. Add PAGESPEED_API_KEY for reliable access.',
    },
    googleSuggest: {
      integrated: true,
      configured: true,
      label: 'Google Autocomplete',
      note: 'Free suggestion endpoint. Returns real query suggestions, never search volume.',
    },
    dataforseo: {
      integrated: true,
      configured: dataForSeo,
      label: 'DataForSEO',
      features: [
        { label: 'Backlink summary', configured: dataForSeo },
        { label: 'Backlink rows and anchors', configured: dataForSeo },
        { label: 'DataForSEO rank', configured: dataForSeo },
        { label: 'Keyword ideas, volume, CPC, difficulty', configured: dataForSeo },
        { label: 'Domain organic estimates', configured: dataForSeo },
      ],
      docsUrl: 'https://docs.dataforseo.com/v3/',
      note: dataForSeo
        ? 'Connected. Provider data is labelled in every result and is never presented as Google data.'
        : 'Not connected. Backlink and domain metrics show “Data unavailable – connect a supported data provider.” Keyword suggestions still work through Google Autocomplete.',
    },
    moz: {
      integrated: false,
      configured: false,
      label: 'Moz',
      metrics: ['Domain Authority', 'Page Authority', 'Spam Score'],
      docsUrl: 'https://moz.com/products/api',
      note: 'Not integrated. DA, PA, and Spam Score are proprietary Moz metrics. SEOGram never estimates them.',
    },
    ahrefs: {
      integrated: false,
      configured: false,
      label: 'Ahrefs',
      metrics: ['Domain Rating', 'URL Rating', 'Backlinks'],
      docsUrl: 'https://ahrefs.com/api',
      note: 'Not integrated. Domain Rating and Ahrefs backlink indexes are proprietary and are never estimated.',
    },
    semrush: {
      integrated: false,
      configured: false,
      label: 'Semrush',
      metrics: ['Authority Score', 'Organic traffic', 'Keyword rankings'],
      docsUrl: 'https://www.semrush.com/api/',
      note: 'Not integrated. Authority Score and Semrush traffic estimates are proprietary and are never estimated.',
    },
    searchConsole: {
      integrated: false,
      configured: false,
      label: 'Google Search Console',
      note: 'Not connected. Search Console requires the site owner to authorise a Google account. SEOGram does not claim to show your real impressions, clicks, or queries.',
    },
  };
}
