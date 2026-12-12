// Unit tests for the pure bookmark helpers. Runs in Node — no browser.
//   npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  addBookmark,
  formatBookmark,
  generateSlug,
  normalizeUrl,
  parseBookmarks,
  serializeBookmarks,
} from '../src/lib/bookmarks.ts';

// Deterministic "random" for repeatable slugs.
function seeded(seed = 42) {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

test('a URL with and without https:// normalises to the same saved value', () => {
  const expected = 'https://example.com';
  assert.equal(normalizeUrl('example.com'), expected);
  assert.equal(normalizeUrl('https://example.com'), expected);
  assert.equal(normalizeUrl('https://example.com/'), expected);
  assert.equal(normalizeUrl('  HTTPS://Example.com  '), expected);
  assert.equal(normalizeUrl('github.com/lawyki'), normalizeUrl('https://github.com/lawyki'));

  const a = addBookmark([], 'example.com', seeded());
  const b = addBookmark(a!.list, 'https://example.com', seeded(7));
  assert.equal(a!.bookmark.url, expected);
  assert.equal(b!.added, false, 'same URL should not be saved twice');
  assert.equal(b!.list.length, 1);
});

test('invalid input is rejected', () => {
  for (const bad of ['', '   ', 'not a url', 'javascript:alert(1)', 'ftp://example.com', 'localhostx', null, 42]) {
    assert.equal(normalizeUrl(bad), null, `expected ${String(bad)} to be rejected`);
  }
});

test('slugs are mona- prefixed base62 and unique', () => {
  const rand = seeded();
  const seen = new Set<string>();
  for (let i = 0; i < 500; i++) {
    const slug = generateSlug(seen, rand);
    assert.match(slug, /^mona-[0-9a-zA-Z]{4,}$/);
    assert.ok(!seen.has(slug));
    seen.add(slug);
  }
});

test('loading empty, corrupted, legacy or non-array "mona-bookmarks" recovers without throwing', () => {
  const cases: unknown[] = [
    null,
    undefined,
    '',
    '   ',
    '{not json',
    'undefined',
    'null',
    '42',
    '"just a string"',
    'true',
    '{}',
    '{"url":"https://example.com","slug":"mona-abcd"}',
    '[null, 1, "x", {}, {"url": 5, "slug": "mona-abcd"}, {"url":"https://a.com","slug":"bad slug"}]',
  ];
  for (const raw of cases) {
    assert.doesNotThrow(() => parseBookmarks(raw));
    const result = parseBookmarks(raw);
    assert.ok(Array.isArray(result));
    for (const b of result) {
      assert.deepEqual(Object.keys(b).sort(), ['slug', 'url']);
    }
  }
  assert.deepEqual(parseBookmarks('{not json'), []);
  assert.deepEqual(parseBookmarks('42'), []);
});

test('legacy formats are migrated', () => {
  // Array of plain URL strings.
  const fromStrings = parseBookmarks(JSON.stringify(['example.com', 'https://github.com']), seeded());
  assert.equal(fromStrings.length, 2);
  assert.equal(fromStrings[0].url, 'https://example.com');
  assert.match(fromStrings[0].slug, /^mona-/);

  // { bookmarks: [...] } wrapper.
  const wrapped = parseBookmarks(JSON.stringify({ bookmarks: [{ url: 'https://a.com', slug: 'mona-a1B2' }] }));
  assert.deepEqual(wrapped, [{ url: 'https://a.com', slug: 'mona-a1B2' }]);
});

test('valid entries survive a round trip and extra fields are dropped', () => {
  const raw = JSON.stringify([
    { url: 'https://a.com', slug: 'mona-a1B2', evil: '<img onerror=x>' },
    { url: 'https://b.com', slug: 'mona-a1B2' }, // duplicate slug dropped
    { url: 'https://c.com', slug: 'mona-c3D4' },
  ]);
  const parsed = parseBookmarks(raw);
  assert.deepEqual(parsed, [
    { url: 'https://a.com', slug: 'mona-a1B2' },
    { url: 'https://c.com', slug: 'mona-c3D4' },
  ]);
  assert.deepEqual(parseBookmarks(serializeBookmarks(parsed)), parsed);
});

test('a saved bookmark formats as "<url> :: <slug>" with the exact separator', () => {
  assert.equal(
    formatBookmark({ url: 'https://example.com', slug: 'mona-7fk2' }),
    'https://example.com :: mona-7fk2',
  );
  const { bookmark } = addBookmark([], 'example.com', seeded())!;
  const text = formatBookmark(bookmark);
  assert.equal(text.split(' :: ').length, 2);
  assert.ok(text.startsWith('https://example.com :: mona-'));
});
