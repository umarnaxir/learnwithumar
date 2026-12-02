const NAMED_ENTITIES: Record<string, string> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  nbsp: ' ',
  ndash: '–',
  mdash: '—',
  hellip: '…',
  rsquo: '’',
  lsquo: '‘',
  ldquo: '“',
  rdquo: '”',
  copy: '©',
  reg: '®',
  trade: '™',
  times: '×',
  divide: '÷',
  euro: '€',
  pound: '£',
  yen: '¥',
  cent: '¢',
  middot: '·',
  bull: '•',
  deg: '°',
  plusmn: '±',
  frac12: '½',
  frac14: '¼',
  frac34: '¾',
  para: '¶',
  sect: '§',
};

export function decodeHtmlEntities(value: string): string {
  if (!value || !value.includes('&')) return value || '';
  return value.replace(/&(#x?[0-9a-fA-F]+|[a-zA-Z][a-zA-Z0-9]+);/g, (match, entity: string) => {
    if (entity.startsWith('#x') || entity.startsWith('#X')) {
      const code = Number.parseInt(entity.slice(2), 16);
      return Number.isFinite(code) ? safeCodePoint(code) : match;
    }
    if (entity.startsWith('#')) {
      const code = Number.parseInt(entity.slice(1), 10);
      return Number.isFinite(code) ? safeCodePoint(code) : match;
    }
    return NAMED_ENTITIES[entity.toLowerCase()] ?? match;
  });
}

function safeCodePoint(code: number): string {
  if (!Number.isFinite(code) || code < 0 || code > 0x10ffff) return '';
  try {
    return String.fromCodePoint(code);
  } catch {
    return '';
  }
}

export function stripHtml(html: string): string {
  return decodeHtmlEntities(
    html
      .replace(/<script\b[\s\S]*?<\/script>/gi, ' ')
      .replace(/<style\b[\s\S]*?<\/style>/gi, ' ')
      .replace(/<noscript\b[\s\S]*?<\/noscript>/gi, ' ')
      .replace(/<svg\b[\s\S]*?<\/svg>/gi, ' ')
      .replace(/<[^>]+>/g, ' ')
  );
}

export function normalizeText(value: string): string {
  return value.replace(/\s+/g, ' ').trim();
}

export function normalizeForComparison(value: string): string {
  return normalizeText(value)
    .toLowerCase()
    .replace(/[“”"'’]/g, '')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function countWords(value: string): number {
  const normalized = normalizeText(value);
  if (!normalized) return 0;
  const matches = normalized.match(/[\p{L}\p{N}]+(?:['’.-][\p{L}\p{N}]+)*/gu);
  return matches ? matches.length : 0;
}

export function countCharacters(value: string): number {
  return Array.from(value).length;
}

export function splitSentences(value: string): string[] {
  const normalized = normalizeText(value);
  if (!normalized) return [];
  return normalized
    .split(/(?<=[.!?])\s+(?=[A-Z0-9“"'(])/g)
    .map((sentence) => sentence.trim())
    .filter((sentence) => countWords(sentence) > 1);
}

export function countSyllables(word: string): number {
  const clean = word.toLowerCase().replace(/[^a-z]/g, '');
  if (!clean) return 0;
  if (clean.length <= 3) return 1;
  const trimmed = clean.replace(/(?:[^laeiouy]es|ed|[^laeiouy]e)$/, '').replace(/^y/, '');
  const groups = trimmed.match(/[aeiouy]{1,2}/g);
  return Math.max(1, groups ? groups.length : 1);
}

export function fleschReadingEase(text: string): number {
  const words = countWords(text);
  if (words === 0) return 0;
  const sentences = Math.max(1, splitSentences(text).length);
  const syllables = normalizeText(text)
    .split(/\s+/)
    .reduce((total, word) => total + countSyllables(word), 0);
  const score = 206.835 - 1.015 * (words / sentences) - 84.6 * (syllables / words);
  return Math.round(Math.max(0, Math.min(100, score)));
}

export function readabilityLabel(score: number): { label: string; explanation: string } {
  if (score >= 80) {
    return {
      label: 'Very easy',
      explanation: 'Short sentences and simple words. Accessible to a broad audience.',
    };
  }
  if (score >= 60) {
    return {
      label: 'Easy',
      explanation: 'Plain English. Suitable for most general-interest pages.',
    };
  }
  if (score >= 50) {
    return {
      label: 'Fairly difficult',
      explanation: 'Longer sentences. Some readers may need to slow down.',
    };
  }
  if (score >= 30) {
    return {
      label: 'Difficult',
      explanation: 'Dense prose. Consider shorter sentences and simpler wording.',
    };
  }
  return {
    label: 'Very difficult',
    explanation: 'Highly complex. Best suited to specialist or academic audiences.',
  };
}

export const STOPWORDS = new Set([
  'a', 'about', 'above', 'after', 'again', 'against', 'all', 'am', 'an', 'and', 'any', 'are', 'as', 'at',
  'be', 'because', 'been', 'before', 'being', 'below', 'between', 'both', 'but', 'by', 'can', 'could',
  'did', 'do', 'does', 'doing', 'down', 'during', 'each', 'few', 'for', 'from', 'further', 'had', 'has',
  'have', 'having', 'he', 'her', 'here', 'hers', 'herself', 'him', 'himself', 'his', 'how', 'i', 'if',
  'in', 'into', 'is', 'it', 'its', 'itself', 'just', 'me', 'more', 'most', 'my', 'myself', 'no', 'nor',
  'not', 'now', 'of', 'off', 'on', 'once', 'only', 'or', 'other', 'our', 'ours', 'ourselves', 'out',
  'over', 'own', 'same', 'she', 'should', 'so', 'some', 'such', 'than', 'that', 'the', 'their', 'theirs',
  'them', 'themselves', 'then', 'there', 'these', 'they', 'this', 'those', 'through', 'to', 'too',
  'under', 'until', 'up', 'very', 'was', 'we', 'were', 'what', 'when', 'where', 'which', 'while', 'who',
  'whom', 'why', 'will', 'with', 'would', 'you', 'your', 'yours', 'yourself', 'yourselves', 'also',
  'may', 'might', 'must', 'shall', 'us', 'its', 'it’s', 'don’t', 'can’t', 'won’t', 'get', 'gets', 'got',
  'make', 'makes', 'made', 'use', 'uses', 'used', 'using', 'one', 'two', 'three', 'many', 'much', 'like',
  'need', 'needs', 'want', 'wants', 'see', 'know', 'learn', 'read', 'click', 'https', 'http', 'www', 'com',
]);

export function tokenizeWords(text: string): string[] {
  const matches = normalizeText(text).toLowerCase().match(/[\p{L}\p{N}]+(?:['’-][\p{L}\p{N}]+)*/gu);
  return matches ?? [];
}

export function keywordDensity(text: string, limit = 15): { keyword: string; count: number; density: number }[] {
  const words = tokenizeWords(text);
  if (words.length === 0) return [];
  const counts = new Map<string, number>();
  for (const word of words) {
    if (word.length < 3 || STOPWORDS.has(word) || /^\d+$/.test(word)) continue;
    counts.set(word, (counts.get(word) ?? 0) + 1);
  }
  return [...counts.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, limit)
    .map(([keyword, count]) => ({
      keyword,
      count,
      density: Math.round((count / words.length) * 10000) / 100,
    }));
}

export function extractPhrases(text: string, limit = 12, size = 2): { phrase: string; count: number }[] {
  const words = tokenizeWords(text).filter((word) => word.length > 1);
  if (words.length < size) return [];
  const counts = new Map<string, number>();
  for (let index = 0; index <= words.length - size; index += 1) {
    const sequence = words.slice(index, index + size);
    if (sequence.every((word) => STOPWORDS.has(word))) continue;
    if (STOPWORDS.has(sequence[0]) || STOPWORDS.has(sequence[sequence.length - 1])) continue;
    const phrase = sequence.join(' ');
    counts.set(phrase, (counts.get(phrase) ?? 0) + 1);
  }
  return [...counts.entries()]
    .filter(([, count]) => count > 1)
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, limit)
    .map(([phrase, count]) => ({ phrase, count }));
}

export function extractQuestions(values: string[], limit = 12): string[] {
  const questions = new Set<string>();
  for (const value of values) {
    const sentences = splitSentences(value);
    for (const sentence of sentences) {
      if (/\?$/.test(sentence) && sentence.length <= 180) {
        questions.add(sentence.replace(/\s+/g, ' ').trim());
      }
    }
    if (/^(how|what|why|when|where|who|which|can|should|is|are|does|do)\b/i.test(value) && value.length <= 180) {
      questions.add(value.replace(/\s+/g, ' ').trim());
    }
    if (questions.size >= limit) break;
  }
  return [...questions].slice(0, limit);
}

const INTENT_PATTERNS: { intent: string; tokens: string[] }[] = [
  {
    intent: 'transactional',
    tokens: ['buy', 'price', 'pricing', 'cheap', 'deal', 'coupon', 'discount', 'order', 'purchase', 'subscription', 'hire', 'download', 'trial', 'book', 'booking', 'quote'],
  },
  {
    intent: 'commercial',
    tokens: ['best', 'top', 'review', 'reviews', 'comparison', 'compare', 'vs', 'alternative', 'alternatives', 'software', 'tool', 'tools', 'service', 'services', 'agency', 'course', 'courses', 'template', 'templates'],
  },
  {
    intent: 'navigational',
    tokens: ['login', 'signin', 'sign', 'official', 'website', 'app', 'account', 'dashboard', 'portal'],
  },
  {
    intent: 'informational',
    tokens: ['how', 'what', 'why', 'when', 'where', 'who', 'guide', 'tutorial', 'examples', 'example', 'meaning', 'definition', 'tips', 'checklist', 'ideas', 'learn'],
  },
];

export function classifySearchIntent(keyword: string): string {
  const normalized = ` ${normalizeForComparison(keyword)} `;
  for (const group of INTENT_PATTERNS) {
    if (group.tokens.some((token) => normalized.includes(` ${token} `))) {
      return group.intent;
    }
  }
  return 'informational';
}

export function classifyIntentDetailed(keyword: string): { intent: string; reason: string } {
  const normalized = ` ${normalizeForComparison(keyword)} `;
  for (const group of INTENT_PATTERNS) {
    const matched = group.tokens.find((token) => normalized.includes(` ${token} `));
    if (matched) {
      return { intent: group.intent, reason: `Contains the modifier “${matched}”.` };
    }
  }
  return { intent: 'informational', reason: 'No transactional, commercial, or navigational modifier detected.' };
}

export function normalizePhone(value: string): string {
  const digits = value.replace(/[^\d]/g, '');
  return digits;
}

export function slugify(value: string): string {
  return value
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/['’"]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .replace(/-{2,}/g, '-')
    .slice(0, 90);
}

export function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export function escapeHtmlAttribute(value: string): string {
  return escapeXml(value).replace(/`/g, '&#96;');
}

export function truncateText(value: string, length: number): string {
  if (value.length <= length) return value;
  return `${value.slice(0, Math.max(0, length - 1)).trimEnd()}…`;
}

export function formatNumber(value: number | null | undefined): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return 'Unavailable';
  return new Intl.NumberFormat('en-US').format(value);
}

export function compactNumber(value: number | null | undefined): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return '—';
  return new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 1 }).format(value);
}

export function formatBytes(bytes: number | null | undefined): string {
  if (bytes === null || bytes === undefined || !Number.isFinite(bytes) || bytes < 0) return '—';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function formatMs(ms: number | null | undefined): string {
  if (ms === null || ms === undefined || !Number.isFinite(ms)) return '—';
  if (ms < 1000) return `${Math.round(ms)} ms`;
  return `${(ms / 1000).toFixed(2)} s`;
}

export function percentage(part: number, total: number): number {
  if (!total) return 0;
  return Math.round((part / total) * 100);
}

export function uniqueBy<T>(values: T[], key: (value: T) => string): T[] {
  const seen = new Set<string>();
  const output: T[] = [];
  for (const value of values) {
    const identifier = key(value);
    if (seen.has(identifier)) continue;
    seen.add(identifier);
    output.push(value);
  }
  return output;
}

export function safeJsonParse<T = unknown>(value: string): T | null {
  try {
    return JSON.parse(value) as T;
  } catch {
    return null;
  }
}

export function initialsFromDomain(domain: string): string {
  const parts = domain.replace(/^www\./, '').split('.').filter(Boolean);
  return (parts[0]?.slice(0, 2) || 'SEO').toUpperCase();
}
