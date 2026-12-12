// Pure bookmark helpers — no DOM, no browser APIs.
// Safe to import from the client <script> and from Node unit tests.

export interface Bookmark {
  url: string;
  slug: string;
}

export const STORAGE_KEY = 'mona-bookmarks';
export const SLUG_PREFIX = 'mona-';
export const SEPARATOR = ' :: ';

const BASE62 = '0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ';
const SLUG_PATTERN = /^mona-[0-9a-zA-Z]{1,16}$/;

/**
 * Normalise whatever the user typed into a canonical http(s) URL.
 * "example.com", "https://example.com" and "  HTTPS://Example.com/ " all
 * become "https://example.com". Returns null when the input isn't a usable URL.
 */
export function normalizeUrl(input: unknown): string | null {
  if (typeof input !== 'string') return null;
  let value = input.trim();
  if (!value || /\s/.test(value)) return null;

  // Add a scheme when the user left it off (also handles "//example.com").
  if (!/^[a-z][a-z0-9+.-]*:/i.test(value)) {
    value = 'https://' + value.replace(/^\/+/, '');
  }

  let parsed: URL;
  try {
    parsed = new URL(value);
  } catch {
    return null;
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return null;
  // Require something domain-like (a dot) or localhost.
  if (!parsed.hostname.includes('.') && parsed.hostname !== 'localhost') return null;

  let href = parsed.href;
  // Drop the lone trailing slash on bare origins so both spellings match.
  if (parsed.pathname === '/' && !parsed.search && !parsed.hash) {
    href = href.replace(/\/$/, '');
  }
  return href;
}

/** Encode a non-negative integer in base62. */
export function toBase62(n: number): string {
  let num = Math.max(0, Math.floor(n));
  if (num === 0) return '0';
  let out = '';
  while (num > 0) {
    out = BASE62[num % 62] + out;
    num = Math.floor(num / 62);
  }
  return out;
}

/**
 * Generate a short "mona-xxxx" slug that doesn't collide with existing ones.
 * `random` is injectable so tests are deterministic.
 */
export function generateSlug(
  existing: Iterable<string> = [],
  random: () => number = Math.random,
  length = 4,
): string {
  const taken = new Set(existing);
  for (let attempt = 0; attempt < 1000; attempt++) {
    const len = length + Math.floor(attempt / 100); // grow if crowded
    let body = '';
    for (let i = 0; i < len; i++) {
      body += BASE62[Math.floor(random() * 62) % 62];
    }
    const slug = SLUG_PREFIX + body;
    if (!taken.has(slug)) return slug;
  }
  return SLUG_PREFIX + toBase62(Date.now());
}

export function isValidSlug(value: unknown): value is string {
  return typeof value === 'string' && SLUG_PATTERN.test(value);
}

/** Format a bookmark exactly as "<url> :: <slug>". */
export function formatBookmark(bookmark: Bookmark): string {
  return `${bookmark.url}${SEPARATOR}${bookmark.slug}`;
}

/** Validate one untrusted entry; returns a clean Bookmark or null. */
function sanitizeEntry(entry: unknown): Bookmark | null {
  if (!entry || typeof entry !== 'object' || Array.isArray(entry)) return null;
  const { url, slug } = entry as Record<string, unknown>;
  const cleanUrl = normalizeUrl(url);
  if (!cleanUrl || !isValidSlug(slug)) return null;
  return { url: cleanUrl, slug };
}

/**
 * Parse the raw localStorage value. Never throws.
 * - null / empty / corrupted JSON / non-array → []
 * - legacy arrays of plain URL strings → migrated with fresh slugs
 * - legacy { bookmarks: [...] } wrapper → unwrapped
 * - malformed entries and duplicate slugs are dropped
 */
export function parseBookmarks(
  raw: unknown,
  random: () => number = Math.random,
): Bookmark[] {
  if (typeof raw !== 'string' || raw.trim() === '') return [];

  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return [];
  }

  if (data && typeof data === 'object' && !Array.isArray(data)) {
    const wrapped = (data as Record<string, unknown>).bookmarks;
    data = Array.isArray(wrapped) ? wrapped : null;
  }
  if (!Array.isArray(data)) return [];

  const result: Bookmark[] = [];
  const slugs = new Set<string>();
  for (const entry of data) {
    let clean: Bookmark | null = null;
    if (typeof entry === 'string') {
      const url = normalizeUrl(entry);
      if (url) clean = { url, slug: generateSlug(slugs, random) };
    } else {
      clean = sanitizeEntry(entry);
    }
    if (clean && !slugs.has(clean.slug)) {
      slugs.add(clean.slug);
      result.push(clean);
    }
  }
  return result;
}

export function serializeBookmarks(bookmarks: Bookmark[]): string {
  return JSON.stringify(bookmarks.map(({ url, slug }) => ({ url, slug })));
}

/**
 * Add a URL to the list. Returns the new list plus the bookmark that was
 * added (or the existing one if that URL was already saved).
 */
export function addBookmark(
  list: Bookmark[],
  input: unknown,
  random: () => number = Math.random,
): { list: Bookmark[]; bookmark: Bookmark; added: boolean } | null {
  const url = normalizeUrl(input);
  if (!url) return null;
  const existing = list.find((b) => b.url === url);
  if (existing) return { list, bookmark: existing, added: false };
  const bookmark = { url, slug: generateSlug(list.map((b) => b.slug), random) };
  return { list: [bookmark, ...list], bookmark, added: true };
}
