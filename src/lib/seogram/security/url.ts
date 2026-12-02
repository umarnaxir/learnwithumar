import { lookup as dnsLookup } from 'node:dns/promises';
import type { LookupAddress } from 'node:dns';
import { request as httpRequest, type IncomingHttpHeaders } from 'node:http';
import { request as httpsRequest } from 'node:https';
import type { LookupFunction } from 'node:net';
import net from 'node:net';
import zlib from 'node:zlib';
import { SeoGramError } from './errors';

export const SEOGRAM_USER_AGENT =
  'SEOGramBot/1.0 (+https://learnwithumar.vercel.app/seogram; website analysis; contact via site)';

const MAX_URL_LENGTH = 4096;
const DEFAULT_TIMEOUT_MS = 12_000;
const DEFAULT_MAX_BYTES = 2 * 1024 * 1024;
const MAX_REDIRECTS = 5;
const DNS_CACHE_TTL_MS = 60_000;

const dnsCache = new Map<string, { expiresAt: number; addresses: LookupAddress[] }>();

const BLOCKED_HOSTNAMES = new Set([
  'localhost',
  'localhost.localdomain',
  'metadata',
  'metadata.google.internal',
  'instance-data',
  'instance-data.ec2.internal',
  'kubernetes',
  'kubernetes.default',
  'kubernetes.default.svc',
  'host.docker.internal',
  'gateway.docker.internal',
]);

const BLOCKED_HOST_SUFFIXES = [
  '.localhost',
  '.local',
  '.localdomain',
  '.internal',
  '.intranet',
  '.lan',
  '.home',
  '.home.arpa',
  '.corp',
  '.private',
  '.test',
  '.invalid',
  '.example',
  '.onion',
  '.arpa',
];

export interface ValidatedTarget {
  url: URL;
  hostname: string;
  addresses: LookupAddress[];
}

export interface FetchHopTimings {
  ttfbMs: number;
  totalMs: number;
}

export interface RedirectHop {
  from: string;
  to: string;
  status: number;
}

export interface SafeFetchResult {
  requestedUrl: string;
  finalUrl: string;
  status: number;
  statusText: string;
  ok: boolean;
  headers: Record<string, string>;
  body: string;
  contentType: string;
  bytes: number;
  compressedBytes: number;
  truncated: boolean;
  timings: FetchHopTimings;
  totalDurationMs: number;
  redirects: RedirectHop[];
  method: string;
}

export interface SafeFetchOptions {
  method?: 'GET' | 'HEAD';
  headers?: Record<string, string>;
  maxBytes?: number;
  timeoutMs?: number;
  maxRedirects?: number;
  followRedirects?: boolean;
  readBody?: boolean;
}

export function normalizeTargetUrl(input: string): URL {
  if (typeof input !== 'string') {
    throw new SeoGramError('INVALID_URL', 'Enter a valid website URL.');
  }
  let raw = input.trim();
  if (!raw) {
    throw new SeoGramError('INVALID_URL', 'Enter a website URL to analyze.');
  }
  if (raw.length > MAX_URL_LENGTH) {
    throw new SeoGramError('INVALID_URL', 'That URL is too long to analyze.', 400);
  }
  if (!/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(raw)) {
    raw = `https://${raw}`;
  }

  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw new SeoGramError(
      'INVALID_URL',
      'Enter a valid URL, for example https://example.com.',
      400
    );
  }

  if (url.protocol !== 'http:' && url.protocol !== 'https:') {
    throw new SeoGramError('INVALID_URL', 'Only http:// and https:// URLs can be analyzed.', 400);
  }
  if (url.username || url.password) {
    throw new SeoGramError('BLOCKED_URL', 'URLs containing embedded credentials are not allowed.', 400);
  }
  if (url.port && url.port !== '80' && url.port !== '443') {
    throw new SeoGramError(
      'BLOCKED_URL',
      'Only standard web ports (80 and 443) are supported for security reasons.',
      400
    );
  }

  url.hash = '';
  const rawHost = url.hostname.toLowerCase();
  const bracketed = rawHost.startsWith('[') && rawHost.endsWith(']');
  const host = bracketed ? rawHost.slice(1, -1) : rawHost.replace(/\.$/, '');

  if (!host) {
    throw new SeoGramError('INVALID_URL', 'That URL does not include a hostname.', 400);
  }
  if (host.length > 253) {
    throw new SeoGramError('INVALID_URL', 'That hostname is too long.', 400);
  }

  const ipVersion = net.isIP(host);
  if (ipVersion === 0) {
    if (host.includes('%')) {
      throw new SeoGramError('BLOCKED_URL', 'That hostname is not allowed.', 400);
    }
    if (BLOCKED_HOSTNAMES.has(host) || BLOCKED_HOST_SUFFIXES.some((suffix) => host.endsWith(suffix))) {
      throw new SeoGramError(
        'BLOCKED_URL',
        'Local, private, and reserved hostnames cannot be scanned.',
        400
      );
    }
    if (!host.includes('.')) {
      throw new SeoGramError(
        'BLOCKED_URL',
        'Enter a public domain name. Single-label hostnames are not allowed.',
        400
      );
    }
    url.hostname = host;
  } else if (isBlockedIp(host)) {
    throw new SeoGramError(
      'BLOCKED_URL',
      'That IP address is private or reserved and cannot be scanned.',
      400
    );
  }

  return url;
}

export async function validateUrlAndResolve(input: string | URL): Promise<ValidatedTarget> {
  const url = input instanceof URL ? normalizeTargetUrl(input.toString()) : normalizeTargetUrl(input);
  const rawHost = url.hostname.toLowerCase();
  const host = rawHost.startsWith('[') ? rawHost.slice(1, -1) : rawHost.replace(/\.$/, '');

  if (net.isIP(host) !== 0) {
    if (isBlockedIp(host)) {
      throw new SeoGramError('BLOCKED_URL', 'Private and reserved IP addresses cannot be scanned.', 400);
    }
    return { url, hostname: host, addresses: [] };
  }

  const addresses = await resolvePublicHost(host);
  return { url, hostname: host, addresses };
}

export async function normalizeDomainTarget(input: string): Promise<{ domain: string; url: URL }> {
  const url = normalizeTargetUrl(input);
  if (url.pathname !== '/' && url.pathname !== '') {
    throw new SeoGramError(
      'INVALID_INPUT',
      'Enter a domain (for example example.com) rather than a deep page URL.',
      400
    );
  }
  const domain = url.hostname.toLowerCase().replace(/\.$/, '');
  await validateUrlAndResolve(url);
  return { domain, url };
}

export async function resolvePublicHost(host: string): Promise<LookupAddress[]> {
  const normalized = host.toLowerCase().replace(/\.$/, '');
  const cached = dnsCache.get(normalized);
  if (cached && cached.expiresAt > Date.now()) return cached.addresses;

  let addresses: LookupAddress[];
  try {
    addresses = await dnsLookup(normalized, { all: true, verbatim: true });
  } catch {
    throw new SeoGramError(
      'DNS_FAILED',
      `The domain “${normalized}” could not be resolved. Check the spelling and try again.`,
      502
    );
  }

  if (!addresses.length) {
    throw new SeoGramError('DNS_FAILED', `No DNS records were found for “${normalized}”.`, 502);
  }

  for (const address of addresses) {
    if (isBlockedIp(address.address)) {
      throw new SeoGramError(
        'BLOCKED_URL',
        'That domain resolves to a private or reserved network address and cannot be scanned.',
        400
      );
    }
  }

  dnsCache.set(normalized, { expiresAt: Date.now() + DNS_CACHE_TTL_MS, addresses });
  if (dnsCache.size > 300) {
    const oldest = dnsCache.keys().next().value;
    if (oldest) dnsCache.delete(oldest);
  }
  return addresses;
}

export function isBlockedIp(address: string): boolean {
  const family = net.isIP(address);
  if (family === 4) return isBlockedIpv4(address);
  if (family === 6) return isBlockedIpv6(address);
  return true;
}

function isBlockedIpv4(address: string): boolean {
  const parts = address.split('.').map((part) => Number.parseInt(part, 10));
  if (parts.length !== 4 || parts.some((part) => !Number.isInteger(part) || part < 0 || part > 255)) {
    return true;
  }
  const [a, b, c] = parts;

  if (a === 0 || a === 10 || a === 127 || a >= 224) return true;
  if (a === 100 && b >= 64 && b <= 127) return true;
  if (a === 169 && b === 254) return true;
  if (a === 172 && b >= 16 && b <= 31) return true;
  if (a === 192 && b === 168) return true;
  if (a === 192 && b === 0 && (c === 0 || c === 2)) return true;
  if (a === 192 && b === 88 && c === 99) return true;
  if (a === 198 && (b === 18 || b === 19)) return true;
  if (a === 198 && b === 51 && c === 100) return true;
  if (a === 203 && b === 0 && c === 113) return true;
  if (a === 255) return true;
  return false;
}

function parseIpv6(address: string): number[] | null {
  let input = address.toLowerCase();
  const zoneIndex = input.indexOf('%');
  if (zoneIndex >= 0) input = input.slice(0, zoneIndex);
  if (!input.includes(':')) return null;

  const lastColon = input.lastIndexOf(':');
  const tail = input.slice(lastColon + 1);
  if (tail.includes('.')) {
    const v4 = tail.split('.').map((part) => Number.parseInt(part, 10));
    if (v4.length !== 4 || v4.some((part) => !Number.isInteger(part) || part < 0 || part > 255)) {
      return null;
    }
    const high = ((v4[0] << 8) | v4[1]).toString(16);
    const low = ((v4[2] << 8) | v4[3]).toString(16);
    input = `${input.slice(0, lastColon + 1)}${high}:${low}`;
  }

  const doubleIndex = input.indexOf('::');
  let groups: string[];
  if (doubleIndex >= 0) {
    if (input.indexOf('::', doubleIndex + 1) >= 0) return null;
    const head = input.slice(0, doubleIndex);
    const rest = input.slice(doubleIndex + 2);
    const headParts = head ? head.split(':') : [];
    const tailParts = rest ? rest.split(':') : [];
    const missing = 8 - headParts.length - tailParts.length;
    if (missing < 1) return null;
    groups = [...headParts, ...Array.from({ length: missing }, () => '0'), ...tailParts];
  } else {
    groups = input.split(':');
    if (groups.length !== 8) return null;
  }

  const values: number[] = [];
  for (const group of groups) {
    if (!/^[0-9a-f]{1,4}$/.test(group)) return null;
    values.push(Number.parseInt(group, 16));
  }
  return values.length === 8 ? values : null;
}

function isBlockedIpv6(address: string): boolean {
  const groups = parseIpv6(address);
  if (!groups) return true;

  const [g0, g1, g2, g3, g4, g5, g6, g7] = groups;

  if (g0 === 0 && g1 === 0 && g2 === 0 && g3 === 0 && g4 === 0 && g5 === 0 && g6 === 0) {
    return true;
  }

  if (g0 === 0 && g1 === 0 && g2 === 0 && g3 === 0 && g4 === 0 && g5 === 0xffff) {
    const ipv4 = `${g6 >> 8}.${g6 & 0xff}.${g7 >> 8}.${g7 & 0xff}`;
    return isBlockedIpv4(ipv4);
  }

  if (g0 === 0x64 && g1 === 0xff9b) return true;
  if (g0 === 0x2002) return true;
  if (g0 === 0x2001 && g1 === 0x0000) return true;
  if (g0 === 0x2001 && g1 === 0x0db8) return true;
  if (g0 === 0x2001 && g1 === 0x0002) return true;
  if (g0 === 0x2001 && (g1 & 0xfff0) === 0x0010) return true;
  if (g0 === 0x0100 && g1 === 0 && g2 === 0 && g3 === 0) return true;

  return (g0 & 0xe000) !== 0x2000;
}

export function createPinnedLookup(addresses: LookupAddress[]): LookupFunction {
  const first = addresses[0];
  const fn = (
    _hostname: string,
    options: unknown,
    callback?: (error: NodeJS.ErrnoException | null, address?: unknown, family?: number) => void
  ) => {
    let callbackFn = callback;
    let lookupOptions: { all?: boolean } = {};
    if (typeof options === 'function') {
      callbackFn = options as typeof callback;
    } else if (options && typeof options === 'object') {
      lookupOptions = options as { all?: boolean };
    }
    if (!callbackFn) return;
    if (!first) {
      callbackFn(Object.assign(new Error('No validated address available.'), { code: 'ENOTFOUND' }));
      return;
    }
    if (lookupOptions.all) {
      callbackFn(null, addresses);
      return;
    }
    callbackFn(null, first.address, first.family);
  };
  return fn as unknown as LookupFunction;
}

function headersToRecord(headers: IncomingHttpHeaders): Record<string, string> {
  const record: Record<string, string> = {};
  for (const [key, value] of Object.entries(headers)) {
    if (value === undefined) continue;
    record[key] = Array.isArray(value) ? value.join(', ') : String(value);
  }
  return record;
}

function zlibDecode(
  buffer: Buffer,
  encoding: 'gzip' | 'deflate' | 'br',
  maxBytes: number
): Promise<{ buffer: Buffer; truncated: boolean }> {
  return new Promise((resolve, reject) => {
    const options = { maxOutputLength: maxBytes + 1 };
    const handle = (error: NodeJS.ErrnoException | null, output?: Buffer) => {
      if (!error && output) {
        const truncated = output.length > maxBytes;
        resolve({ buffer: truncated ? output.subarray(0, maxBytes) : output, truncated });
        return;
      }
      if (error && (error.name === 'RangeError' || error.code === 'ERR_BUFFER_TOO_LARGE')) {
        resolve({ buffer: Buffer.alloc(0), truncated: true });
        return;
      }
      if (encoding === 'deflate') {
        zlib.inflateRaw(buffer, options, (rawError, rawOutput) => {
          if (!rawError && rawOutput) {
            const truncated = rawOutput.length > maxBytes;
            resolve({
              buffer: truncated ? rawOutput.subarray(0, maxBytes) : rawOutput,
              truncated,
            });
          } else {
            reject(rawError ?? error);
          }
        });
        return;
      }
      reject(error);
    };

    if (encoding === 'br') {
      zlib.brotliDecompress(buffer, options, handle);
    } else if (encoding === 'deflate') {
      zlib.inflate(buffer, options, (error, output) => {
        if (!error && output) {
          handle(null, output);
        } else {
          zlib.inflateRaw(buffer, options, handle);
        }
      });
    } else {
      zlib.gunzip(buffer, options, handle);
    }
  });
}

async function decodeResponseBody(
  raw: Buffer,
  contentEncoding: string | null,
  maxBytes: number
): Promise<{ body: string; truncated: boolean; bytes: number }> {
  if (!raw.length) return { body: '', truncated: false, bytes: 0 };

  const encoding = (contentEncoding ?? '').toLowerCase().split(',')[0]?.trim();
  let decoded: Buffer;
  let truncated = false;

  if (encoding === 'gzip' || encoding === 'x-gzip' || encoding === 'deflate' || encoding === 'br') {
    try {
      const result = await zlibDecode(
        raw,
        encoding === 'x-gzip' ? 'gzip' : (encoding as 'gzip' | 'deflate' | 'br'),
        maxBytes
      );
      decoded = result.buffer;
      truncated = result.truncated;
    } catch {
      return { body: '', truncated: true, bytes: 0 };
    }
  } else {
    decoded = raw.length > maxBytes ? raw.subarray(0, maxBytes) : raw;
    truncated = raw.length > maxBytes;
  }

  return {
    body: decoded.toString('utf8').replace(/^\uFEFF/, ''),
    truncated,
    bytes: decoded.length,
  };
}

function requestHop(
  target: ValidatedTarget,
  method: string,
  options: SafeFetchOptions
): Promise<SafeFetchResult> {
  const proxy = options.method === 'HEAD' || options.readBody === false ? 'discard' : 'read';
  const maxBytes = Math.max(1024, Math.min(options.maxBytes ?? DEFAULT_MAX_BYTES, 5 * 1024 * 1024));
  const timeoutMs = Math.max(1_000, Math.min(options.timeoutMs ?? DEFAULT_TIMEOUT_MS, 30_000));
  const started = performance.now();

  const requestHeaders: Record<string, string> = {
    'user-agent': SEOGRAM_USER_AGENT,
    accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,text/plain;q=0.8,*/*;q=0.5',
    'accept-language': 'en-US,en;q=0.9',
    'accept-encoding': 'gzip, deflate, br',
    connection: 'close',
    ...(options.headers ?? {}),
  };

  return new Promise<SafeFetchResult>((resolve, reject) => {
    let settled = false;
    let ttfbMs = 0;
    let compressedBytes = 0;
    let truncatedCompressed = false;
    const chunks: Buffer[] = [];
    const maxCompressedBytes = Math.min(maxBytes * 2 + 64 * 1024, 8 * 1024 * 1024);

    const settle = (result: SafeFetchResult) => {
      if (settled) return;
      settled = true;
      clearTimeout(overallTimer);
      resolve(result);
    };

    const fail = (error: unknown) => {
      if (settled) return;
      settled = true;
      clearTimeout(overallTimer);
      reject(error);
    };

    const lookupFunction =
      target.addresses.length > 0 ? createPinnedLookup(target.addresses) : undefined;

    const client = target.url.protocol === 'https:' ? httpsRequest : httpRequest;
    const request = client(
      target.url,
      {
        method,
        headers: requestHeaders,
        agent: false,
        lookup: lookupFunction,
        timeout: timeoutMs,
      },
      (response) => {
        ttfbMs = performance.now() - started;
        const contentType = String(response.headers['content-type'] ?? '');
        const headers = headersToRecord(response.headers);
        const status = response.statusCode ?? 0;

        const buildResult = (body: string, bodyBytes: number, truncated: boolean): SafeFetchResult => ({
          requestedUrl: target.url.toString(),
          finalUrl: target.url.toString(),
          status,
          statusText: response.statusMessage ?? '',
          ok: status >= 200 && status < 300,
          headers,
          body,
          contentType,
          bytes: bodyBytes,
          compressedBytes,
          truncated,
          timings: {
            ttfbMs: Math.round(ttfbMs),
            totalMs: Math.round(performance.now() - started),
          },
          totalDurationMs: Math.round(performance.now() - started),
          redirects: [],
          method,
        });

        if (proxy === 'discard' || method === 'HEAD' || status === 204 || status === 304) {
          response.resume();
          settle(buildResult('', 0, false));
          return;
        }

        response.on('data', (chunk: Buffer) => {
          compressedBytes += chunk.length;
          if (compressedBytes > maxCompressedBytes) {
            truncatedCompressed = true;
            response.destroy();
            return;
          }
          chunks.push(chunk);
        });

        response.on('end', async () => {
          if (settled) return;
          try {
            const raw = Buffer.concat(chunks);
            const decoded = await decodeResponseBody(
              raw,
              headers['content-encoding'] ?? null,
              maxBytes
            );
            settle(buildResult(decoded.body, decoded.bytes, decoded.truncated || truncatedCompressed));
          } catch (error) {
            fail(
              new SeoGramError('FETCH_FAILED', 'The response could not be decoded.', 502, {
                cause: error,
              })
            );
          }
        });

        response.on('error', (error) => {
          if (settled) return;
          if (truncatedCompressed) {
            settle(buildResult('', 0, true));
            return;
          }
          fail(
            new SeoGramError('FETCH_FAILED', 'The website connection failed while reading the response.', 502, {
              cause: error,
            })
          );
        });
      }
    );

    const overallTimer = setTimeout(() => {
      request.destroy(Object.assign(new Error('Request timed out.'), { code: 'SEogram_TIMEOUT' }));
    }, timeoutMs);

    request.on('timeout', () => {
      request.destroy(Object.assign(new Error('Request timed out.'), { code: 'SEogram_TIMEOUT' }));
    });

    request.on('error', (error: NodeJS.ErrnoException) => {
      if (settled) return;
      if (truncatedCompressed) return;
      const isTimeout =
        error.code === 'SEogram_TIMEOUT' ||
        error.code === 'ETIMEDOUT' ||
        /timed out/i.test(error.message);
      fail(
        new SeoGramError(
          isTimeout ? 'TIMEOUT' : 'FETCH_FAILED',
          isTimeout
            ? 'The website took too long to respond.'
            : `Could not reach the website${error.code ? ` (${error.code})` : ''}.`,
          isTimeout ? 504 : 502,
          { cause: error }
        )
      );
    });

    request.end();
  });
}

export async function safeFetch(
  input: string | URL,
  options: SafeFetchOptions = {}
): Promise<SafeFetchResult> {
  const original = input instanceof URL ? input.toString() : String(input);
  let current = normalizeTargetUrl(original);
  let method: string = options.method ?? 'GET';
  const maxRedirects = Math.max(0, Math.min(options.maxRedirects ?? MAX_REDIRECTS, 10));
  const redirects: RedirectHop[] = [];
  const overallStarted = performance.now();

  for (let hop = 0; hop <= maxRedirects; hop += 1) {
    const target = await validateUrlAndResolve(current);
    const result = await requestHop(target, method, options);

    if (options.followRedirects === false || ![301, 302, 303, 307, 308].includes(result.status)) {
      return {
        ...result,
        requestedUrl: original,
        redirects,
        totalDurationMs: Math.round(performance.now() - overallStarted),
      };
    }

    const location = result.headers.location;
    if (!location) {
      return {
        ...result,
        requestedUrl: original,
        redirects,
        totalDurationMs: Math.round(performance.now() - overallStarted),
      };
    }

    let next: URL;
    try {
      next = new URL(location, current);
    } catch {
      throw new SeoGramError('FETCH_FAILED', 'The website returned an invalid redirect.', 502);
    }

    redirects.push({
      from: current.toString(),
      to: next.toString(),
      status: result.status,
    });

    if (hop === maxRedirects) {
      throw new SeoGramError('FETCH_FAILED', 'The website redirected too many times.', 508);
    }

    if ([301, 302, 303].includes(result.status) && method !== 'HEAD') {
      method = 'GET';
    }
    current = next;
  }

  throw new SeoGramError('FETCH_FAILED', 'The website redirected too many times.', 508);
}

export async function probeUrl(
  input: string,
  options?: { timeoutMs?: number }
): Promise<SafeFetchResult> {
  const timeoutMs = options?.timeoutMs ?? 7_000;
  try {
    const head = await safeFetch(input, {
      method: 'HEAD',
      readBody: false,
      followRedirects: false,
      timeoutMs,
    });
    if ([403, 405, 501].includes(head.status)) {
      const get = await safeFetch(input, {
        method: 'GET',
        readBody: false,
        followRedirects: false,
        timeoutMs,
      });
      return get;
    }
    return head;
  } catch (headError) {
    try {
      return await safeFetch(input, {
        method: 'GET',
        readBody: false,
        followRedirects: false,
        timeoutMs,
      });
    } catch {
      throw headError;
    }
  }
}

export interface RedirectTraceHop {
  url: string;
  status: number;
  location: string | null;
  responseTimeMs: number;
}

export interface RedirectTrace {
  startUrl: string;
  finalUrl: string;
  status: number;
  hops: RedirectTraceHop[];
  loop: boolean;
  tooLong: boolean;
}

export async function traceRedirects(input: string): Promise<RedirectTrace> {
  let current = normalizeTargetUrl(input);
  const hops: RedirectTraceHop[] = [];
  const seen = new Set<string>();

  for (let index = 0; index < 10; index += 1) {
    const key = current.toString();
    if (seen.has(key)) {
      return {
        startUrl: normalizeTargetUrl(input).toString(),
        finalUrl: current.toString(),
        status: hops[hops.length - 1]?.status ?? 0,
        hops,
        loop: true,
        tooLong: false,
      };
    }
    seen.add(key);

    const result = await safeFetch(current, {
      method: 'GET',
      readBody: false,
      followRedirects: false,
      timeoutMs: 10_000,
    });
    const location = result.headers.location ?? null;
    hops.push({
      url: current.toString(),
      status: result.status,
      location,
      responseTimeMs: result.timings.totalMs,
    });

    if (!location || ![301, 302, 303, 307, 308].includes(result.status)) {
      return {
        startUrl: normalizeTargetUrl(input).toString(),
        finalUrl: current.toString(),
        status: result.status,
        hops,
        loop: false,
        tooLong: false,
      };
    }

    try {
      current = new URL(location, current);
    } catch {
      return {
        startUrl: normalizeTargetUrl(input).toString(),
        finalUrl: current.toString(),
        status: result.status,
        hops,
        loop: false,
        tooLong: false,
      };
    }
  }

  return {
    startUrl: normalizeTargetUrl(input).toString(),
    finalUrl: current.toString(),
    status: hops[hops.length - 1]?.status ?? 0,
    hops,
    loop: false,
    tooLong: true,
  };
}

export function getOrigin(input: string | URL): string {
  const url = input instanceof URL ? input : normalizeTargetUrl(input);
  return url.origin;
}

export function isSameOrigin(a: string | URL, b: string | URL): boolean {
  try {
    return getOrigin(a) === getOrigin(b);
  } catch {
    return false;
  }
}
