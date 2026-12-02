import { SeoGramError } from '@/lib/seogram/security/errors';

const SUGGEST_ENDPOINT = 'https://suggestqueries.google.com/complete/search';

export interface AutocompleteSuggestion {
  keyword: string;
  source: 'google-autocomplete';
}

export async function fetchAutocomplete(
  seed: string,
  options?: { language?: string; country?: string }
): Promise<string[]> {
  const query = seed.trim().slice(0, 120);
  if (!query) return [];
  const url = new URL(SUGGEST_ENDPOINT);
  url.searchParams.set('client', 'firefox');
  url.searchParams.set('hl', options?.language ?? 'en');
  url.searchParams.set('gl', options?.country ?? 'us');
  url.searchParams.set('q', query);

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8_000);
  let response: Response;
  try {
    response = await fetch(url, {
      headers: {
        accept: 'application/json,text/javascript,*/*;q=0.8',
        'user-agent': 'SEOGramBot/1.0 (+https://learnwithumar.vercel.app/seogram)',
      },
      signal: controller.signal,
      cache: 'no-store',
    });
  } catch (error) {
    const aborted = error instanceof Error && error.name === 'AbortError';
    throw new SeoGramError(
      aborted ? 'PROVIDER_TIMEOUT' : 'PROVIDER_ERROR',
      aborted
        ? 'Google Autocomplete took too long to respond. Try again shortly.'
        : 'Google Autocomplete is unavailable right now. You can still analyze a page for keyword usage.',
      aborted ? 504 : 502,
      { cause: error }
    );
  } finally {
    clearTimeout(timer);
  }

  if (!response.ok) {
    throw new SeoGramError(
      'PROVIDER_ERROR',
      'Google Autocomplete returned an error. Try again in a moment.',
      502
    );
  }

  const text = await response.text();
  try {
    const parsed = JSON.parse(text) as unknown;
    if (!Array.isArray(parsed) || !Array.isArray(parsed[1])) return [];
    return parsed[1]
      .filter((value): value is string => typeof value === 'string')
      .map((value) => value.trim())
      .filter(Boolean)
      .slice(0, 20);
  } catch {
    return [];
  }
}

export async function fetchAutocompleteExpanded(
  seed: string,
  options?: { language?: string; country?: string }
): Promise<AutocompleteSuggestion[]> {
  const modifiers = ['', ' how', ' what', ' best', ' vs ', ' for beginners', ' tools', ' checklist'];
  const suggestions = new Set<string>();
  const base = seed.trim();
  for (const modifier of modifiers.slice(0, 5)) {
    try {
      const results = await fetchAutocomplete(`${base}${modifier}`, options);
      results.forEach((keyword) => suggestions.add(keyword));
    } catch (error) {
      if (modifier === '' && error instanceof SeoGramError) throw error;
    }
    if (suggestions.size >= 30) break;
  }
  return [...suggestions].slice(0, 30).map((keyword) => ({ keyword, source: 'google-autocomplete' }));
}
