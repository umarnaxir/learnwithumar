import type { AuditResult, SavedAuditSummary } from '@/types/seogram';

const STORAGE_KEY = 'seogram:audits:v1';
const MAX_SAVED = 5;

interface StoredAudit {
  summary: SavedAuditSummary;
  result: AuditResult;
}

function readStore(): StoredAudit[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is StoredAudit =>
        Boolean(item) &&
        typeof item === 'object' &&
        typeof (item as StoredAudit).summary?.id === 'string' &&
        Boolean((item as StoredAudit).result?.meta)
    );
  } catch {
    return [];
  }
}

function writeStore(items: StoredAudit[]) {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(items.slice(0, MAX_SAVED)));
  } catch {
    // Storage can be full or disabled. Saving is a convenience, not a requirement.
  }
}

export function saveAuditResult(result: AuditResult): SavedAuditSummary {
  const id = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const summary: SavedAuditSummary = {
    id,
    url: result.meta.finalUrl,
    domain: result.meta.domain,
    scannedAt: result.meta.scannedAt,
    overall: result.scores.overall,
    issues: result.summary.totalIssues,
    critical: result.summary.critical,
    pagesCrawled: result.meta.crawl.pagesCrawled,
  };
  const existing = readStore().filter((item) => item.summary.url !== summary.url);
  writeStore([{ summary, result }, ...existing]);
  return summary;
}

export function listSavedAudits(): SavedAuditSummary[] {
  return readStore().map((item) => item.summary);
}

export function getSavedAudit(id: string): AuditResult | null {
  return readStore().find((item) => item.summary.id === id)?.result ?? null;
}

export function removeSavedAudit(id: string) {
  writeStore(readStore().filter((item) => item.summary.id !== id));
}

export function clearSavedAudits() {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // ignore
  }
}
