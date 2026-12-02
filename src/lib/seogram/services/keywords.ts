import { fetchAutocompleteExpanded } from '@/lib/seogram/providers/autocomplete';
import { fetchKeywordIdeas, isDataForSeoConfigured } from '@/lib/seogram/providers/dataforseo';
import { cacheKey, getOrSetCached } from '@/lib/seogram/security/cache';
import { SeoGramError } from '@/lib/seogram/security/errors';
import type { KeywordCluster, KeywordResearchResult, KeywordRow } from '@/types/seogram';
import { classifyIntentDetailed, uniqueBy } from '@/lib/seogram/utils/text';

const LOCATION_CODES: Record<string, number> = {
  'united states': 2840,
  us: 2840,
  usa: 2840,
  'united kingdom': 2826,
  uk: 2826,
  gb: 2826,
  canada: 2124,
  ca: 2124,
  australia: 2036,
  au: 2036,
  india: 2356,
  in: 2356,
  germany: 2276,
  de: 2276,
  france: 2250,
  fr: 2250,
  spain: 2724,
  es: 2724,
  italy: 2380,
  it: 2380,
  netherlands: 2528,
  nl: 2528,
  brazil: 2076,
  br: 2076,
  japan: 2392,
  jp: 2392,
  singapore: 2702,
  sg: 2702,
  'united arab emirates': 2784,
  uae: 2784,
  ae: 2784,
  pakistan: 2586,
  pk: 2586,
};

export function resolveLocationCode(location: string): { code: number; label: string } {
  const normalized = location.trim().toLowerCase();
  const code = LOCATION_CODES[normalized];
  if (!code) {
    return { code: 2840, label: 'United States' };
  }
  const label = Object.entries(LOCATION_CODES).find(([, value]) => value === code)?.[0] ?? 'United States';
  return { code, label: label.replace(/\b\w/g, (char) => char.toUpperCase()) };
}

function clusterKeywords(rows: KeywordRow[], seed: string): KeywordCluster[] {
  const clusters: Record<string, string[]> = {
    Questions: [],
    Comparisons: [],
    'Tools and templates': [],
    'Beginner guides': [],
    'Related topics': [],
  };
  const normalizedSeed = seed.toLowerCase();
  for (const row of rows) {
    const keyword = row.keyword;
    if (keyword === seed) continue;
    const lower = keyword.toLowerCase();
    if (/^(how|what|why|when|where|who|which|can|should|is|are|does|do)\b/.test(lower) || lower.includes('?')) {
      clusters.Questions.push(keyword);
    } else if (/\b(vs|versus|compare|comparison|alternative|alternatives|best)\b/.test(lower)) {
      clusters.Comparisons.push(keyword);
    } else if (/\b(tool|tools|generator|template|checklist|software|app)\b/.test(lower)) {
      clusters['Tools and templates'].push(keyword);
    } else if (/\b(for beginners|beginner|guide|tutorial|learn|course|examples?)\b/.test(lower)) {
      clusters['Beginner guides'].push(keyword);
    } else if (lower.includes(normalizedSeed)) {
      clusters['Related topics'].push(keyword);
    }
  }
  return Object.entries(clusters)
    .filter(([, keywords]) => keywords.length > 0)
    .map(([label, keywords]) => ({
      label,
      keywords: keywords.slice(0, 10),
    }));
}

export async function runKeywordResearch(input: {
  seed: string;
  location?: string;
  language?: string;
}): Promise<KeywordResearchResult> {
  const seed = input.seed.trim();
  if (!seed) throw new SeoGramError('INVALID_INPUT', 'Enter a seed keyword.', 400);
  if (seed.length > 100) throw new SeoGramError('INVALID_INPUT', 'Keep the seed keyword under 100 characters.', 400);
  const location = resolveLocationCode(input.location ?? 'United States');
  const language = (input.language ?? 'en').toLowerCase().slice(0, 5);
  const key = cacheKey('keywords', seed.toLowerCase(), location.code, language);
  return getOrSetCached(key, 15 * 60_000, async () => {
    const notes: string[] = [];
    let rows: KeywordRow[] = [];
    let provider: KeywordResearchResult['provider'] = 'Google Autocomplete';
    let metricsAvailable = false;

    if (isDataForSeoConfigured()) {
      try {
        rows = await fetchKeywordIdeas(seed, location.code, language, 40);
        provider = 'DataForSEO';
        metricsAvailable = rows.some(
          (row) => row.searchVolume !== null || row.difficulty !== null || row.cpc !== null
        );
        notes.push(
          'Search volume, CPC, competition, and keyword difficulty come from DataForSEO. They are estimates, not Google Ads or Search Console data.'
        );
      } catch (error) {
        notes.push(
          `DataForSEO could not return keyword metrics for this request (${
            error instanceof Error ? error.message : 'provider error'
          }). Suggestions below come from Google Autocomplete and carry no volume or difficulty data.`
        );
      }
    } else {
      notes.push(
        'Search volume, CPC, competition, and keyword difficulty are unavailable because no keyword data provider is connected. SEOGram never invents these numbers.'
      );
    }

    if (rows.length === 0) {
      const suggestions = await fetchAutocompleteExpanded(seed, {
        language,
        country: location.code === 2840 ? 'us' : 'us',
      });
      const baseRow: KeywordRow = {
        keyword: seed,
        searchVolume: null,
        difficulty: null,
        cpc: null,
        competition: null,
        competitionLevel: null,
        intent: classifyIntentDetailed(seed).intent,
        intentSource: 'estimated',
        source: 'google-autocomplete',
        trend: [],
      };
      rows = [baseRow, ...suggestions.map((suggestion) => ({
        keyword: suggestion.keyword,
        searchVolume: null,
        difficulty: null,
        cpc: null,
        competition: null,
        competitionLevel: null,
        intent: classifyIntentDetailed(suggestion.keyword).intent,
        intentSource: 'estimated' as const,
        source: 'google-autocomplete' as const,
        trend: [],
      }))];
      notes.push(
        'Autocomplete suggestions reflect what people type into Google. They are demand signals, not measured search volume.'
      );
    }

    rows = uniqueBy(rows, (row) => row.keyword.toLowerCase()).sort((a, b) => {
      if (a.keyword === seed) return -1;
      if (b.keyword === seed) return 1;
      return (b.searchVolume ?? 0) - (a.searchVolume ?? 0) || a.keyword.localeCompare(b.keyword);
    });

    const questions = rows
      .map((row) => row.keyword)
      .filter((keyword) => /^(how|what|why|when|where|who|which|can|should|is|are|does|do)\b/i.test(keyword))
      .slice(0, 12);
    const longTail = rows
      .filter((row) => row.keyword.split(/\s+/).length >= 4 && row.keyword !== seed)
      .map((row) => row.keyword)
      .slice(0, 12);

    if (rows.length <= 1) {
      notes.push('Google returned no additional suggestions for this seed. Try a broader topic or a different phrasing.');
    }

    return {
      seed,
      location: location.label,
      language,
      checkedAt: new Date().toISOString(),
      provider,
      metricsAvailable,
      rows: rows.slice(0, 60),
      questions,
      longTail,
      clusters: clusterKeywords(rows, seed),
      notes: [
        ...notes,
        'Keyword research is directional. Validate demand with your own analytics, Search Console, or ads data before committing to a content plan.',
      ],
    };
  });
}
