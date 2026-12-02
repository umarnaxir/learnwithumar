import { SeoGramError } from '@/lib/seogram/security/errors';
import { safeFetch } from '@/lib/seogram/security/url';

interface RdapEvent {
  eventAction?: string;
  eventDate?: string;
}

interface RdapEntity {
  roles?: string[];
  vcardArray?: unknown[];
  publicIds?: { type?: string; identifier?: string }[];
}

interface RdapResponse {
  ldhName?: string;
  events?: RdapEvent[];
  entities?: RdapEntity[];
  status?: string[];
}

export interface RdapDomainInfo {
  available: boolean;
  createdDate: string | null;
  updatedDate: string | null;
  expiryDate: string | null;
  registrar: string | null;
  ageInDays: number | null;
  statuses: string[];
  provider: string;
  error?: string;
}

const RDAP_ENDPOINTS = ['https://rdap.org/domain/', 'https://rdap.verisign.com/com/v1/domain/'];

export async function fetchRdapDomain(domain: string): Promise<RdapDomainInfo> {
  const clean = domain.toLowerCase().replace(/^www\./, '').replace(/\.$/, '');
  if (!clean || !clean.includes('.') || /[^a-z0-9.-]/.test(clean)) {
    throw new SeoGramError('INVALID_INPUT', 'Enter a valid domain, for example example.com.', 400);
  }

  let lastError = 'The domain registry did not return registration data.';
  for (const base of RDAP_ENDPOINTS) {
    try {
      const result = await safeFetch(`${base}${encodeURIComponent(clean)}`, {
        maxBytes: 512 * 1024,
        timeoutMs: 8_000,
        headers: { accept: 'application/rdap+json, application/json' },
      });
      if (!result.ok) {
        lastError = `RDAP returned HTTP ${result.status}.`;
        continue;
      }
      let payload: RdapResponse;
      try {
        payload = JSON.parse(result.body) as RdapResponse;
      } catch {
        lastError = 'RDAP returned an unreadable response.';
        continue;
      }
      const eventDate = (action: string): string | null =>
        payload.events?.find((event) => event.eventAction?.toLowerCase() === action)?.eventDate ?? null;
      const created = eventDate('registration');
      const updated = eventDate('last changed') ?? eventDate('last update of rdap database');
      const expiry = eventDate('expiration');
      const registrar = extractRegistrar(payload.entities);
      const ageInDays = created ? Math.max(0, Math.floor((Date.now() - Date.parse(created)) / 86_400_000)) : null;
      return {
        available: true,
        createdDate: created,
        updatedDate: updated,
        expiryDate: expiry,
        registrar,
        ageInDays: Number.isFinite(ageInDays) ? ageInDays : null,
        statuses: payload.status ?? [],
        provider: 'RDAP (registry data)',
      };
    } catch (error) {
      lastError = error instanceof Error ? error.message : 'RDAP lookup failed.';
    }
  }

  return {
    available: false,
    createdDate: null,
    updatedDate: null,
    expiryDate: null,
    registrar: null,
    ageInDays: null,
    statuses: [],
    provider: 'RDAP (registry data)',
    error: lastError,
  };
}

function extractRegistrar(entities: RdapEntity[] | undefined): string | null {
  if (!entities) return null;
  for (const entity of entities) {
    if (!entity.roles?.includes('registrar')) continue;
    const vcard = entity.vcardArray;
    if (Array.isArray(vcard) && Array.isArray(vcard[1])) {
      for (const field of vcard[1] as unknown[]) {
        if (Array.isArray(field) && field[0] === 'fn' && typeof field[3] === 'string') {
          return field[3];
        }
      }
    }
    const iana = entity.publicIds?.find((id) => (id.type ?? '').toLowerCase().includes('iana'));
    if (iana?.identifier) return `IANA registrar ${iana.identifier}`;
  }
  return null;
}
