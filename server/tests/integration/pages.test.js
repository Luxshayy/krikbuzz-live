import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { existsSync } from 'node:fs';
import { boot } from '../helpers.js';
import { pageServer } from '../../src/pages.js';

const HTML = '<!doctype html><html><head><meta name="description" content="Default words" /><title>Krikbuzz Live</title></head><body></body></html>';
const C = '/api/community';
let app;
let owner;
let serve;

const squad = (id) => [1, 2].map((n) => ({ id: `${id}${n}`, name: `${id === 'a' ? 'Asha' : 'Bilal'} ${n}` }));
const body = (extra) => ({
  name: 'Sunday Cup', visibility: 'public', overs: 2, you: { plays: false }, toss: { winner: 'a', chose: 'bat' }, city: 'Pune', description: 'Bring water',
  teams: [{ name: 'Street Kings', players: squad('a') }, { name: 'Park XI', players: squad('b') }], ...extra,
});
async function match(extra) {
  const { id } = (await app.api.post(`${C}/matches`).set(owner.auth).send(body(extra)).expect(201)).body.match;
  await app.api.post(`${C}/matches/${id}/publish`).set(owner.auth).send({}).expect(200);
  return id;
}
/** The page as a crawler reads it: no script runs. */
async function open(path) {
  const res = { headers: {}, code: 200, set(k, v) { this.headers[k] = v; return this; }, status(c) { this.code = c; return this; }, type() { return this; }, send(t) { this.text = t; } };
  await serve({ path, protocol: 'https', get: () => 'cricket.example' }, res);
  const meta = (k) => res.text.match(new RegExp(`<meta (?:name|property)="${k}" content="([^"]*)"`))?.[1];
  return { res, meta, text: res.text, title: res.text.match(/<title>(.*?)<\/title>/)[1], canonical: res.text.match(/<link rel="canonical" href="([^"]*)"/)?.[1] };
}

beforeAll(async () => {
  app = await boot();
  await app.community.ready;
  owner = await app.fan('Olivia');
  serve = pageServer({ html: HTML, community: app.community });
});
afterAll(() => app.close());

describe('what a shared link shows', () => {
  it('names the main match and its teams, and says it is simulated', async () => {
    const p = await open('/match/demo');
    expect(p.res.code).toBe(200);
    expect(p.title).toBe('Mumbai Tides v Delhi Comets | Krikbuzz Live');
    expect(p.meta('og:title')).toBe('Mumbai Tides v Delhi Comets');
    expect(p.meta('og:description')).toMatch(/simulated T20/i);
    expect(p.meta('og:image')).toBe('https://cricket.example/share.png');
    expect(p.meta('twitter:card')).toBe('summary_large_image');
    expect(p.canonical).toBe('https://cricket.example/match/demo');
    expect(p.meta('robots')).toBeUndefined();
  });

  it('names a public friendly match, its teams and how it stands, but keeps it and its players out of search engines', async () => {
    const p = await open(`/community/${await match()}`);
    expect(p.title).toBe('Sunday Cup | Krikbuzz Live');
    expect(p.meta('og:description')).toMatch(/Street Kings v Park XI/);
    expect(p.meta('og:description')).toMatch(/upcoming/i);
    expect(p.text).not.toMatch(/Asha|Bilal|Olivia/);
    expect(p.meta('robots')).toBe('noindex');
  });

  it('says exactly the same for a private match, a draft and one that never existed', async () => {
    const secret = await match({ name: 'Family secret', visibility: 'private' });
    const draft = (await app.api.post(`${C}/matches`).set(owner.auth).send({ name: 'Half made' }).expect(201)).body.match.id;
    const pages = await Promise.all([secret, draft, 'nosuchmatch'].map((id) => open(`/community/${id}`)));
    for (const p of pages) expect(p.text).not.toMatch(/Family secret|Half made|Street Kings|Park XI|Pune/);
    const [a, b, c] = pages.map((p, i) => [p.res.code, p.text.replaceAll([secret, draft, 'nosuchmatch'][i], 'ID')]);
    expect(b).toEqual(a);
    expect(c).toEqual(a);
    expect(pages[0].meta('robots')).toBe('noindex');
  });

  it('cannot be used to put code in the page', async () => {
    const p = pageServer({ html: HTML, community: { service: { see: async () => ({ name: '"><script>x</script>$&', teams: [{ name: 'A&B' }, { name: '<i>' }], status: 'live' }) } } });
    serve = p;
    const got = await open('/community/abcdefgh');
    serve = pageServer({ html: HTML, community: app.community });
    expect(got.text).not.toMatch(/<script>|<i>/);
    expect(got.title).toBe('&quot;&gt;&lt;script&gt;x&lt;/script&gt;$&amp; | Krikbuzz Live');
  });
});

describe('page addresses', () => {
  it('answers 404 for an address that is not a page, and for a main match that does not exist', async () => {
    for (const path of ['/nowhere', '/community/a/b/c', '/match/none', '/match', '/assets/old.js']) {
      const p = await open(path);
      expect([path, p.res.code, p.meta('robots')]).toEqual([path, 404, 'noindex']);
    }
  });

  it('keeps personal and admin pages out of search engines, and the public ones in', async () => {
    for (const path of ['/admin', '/community/new', '/community/mine', '/community/join', '/community/reports', '/community/abc/setup', '/community/abc/score']) {
      const p = await open(path);
      expect([path, p.res.code, p.meta('robots')]).toEqual([path, 200, 'noindex']);
    }
    for (const path of ['/', '/community', '/community/', '/Community']) {
      const p = await open(path);
      expect([path, p.res.code, p.meta('robots')]).toEqual([path, 200, undefined]);
    }
    expect((await open('/community/')).canonical).toBe('https://cricket.example/community');
  });

  it('still opens when the database does not answer', async () => {
    serve = pageServer({ html: HTML, patience: 50, community: { service: { see: () => new Promise(() => {}) } } });
    const p = await open('/community/abcdefgh');
    serve = pageServer({ html: HTML, community: app.community });
    expect(p.res.code).toBe(200);
    expect(p.title).toBe('Friendly match | Krikbuzz Live');
  });

  it('uses the address the site is set up with, before the one in the request', async () => {
    serve = pageServer({ html: HTML, origin: 'https://live.example/', community: app.community });
    const p = await open('/');
    serve = pageServer({ html: HTML, community: app.community });
    expect(p.canonical).toBe('https://live.example/');
    expect(p.meta('og:url')).toBe('https://live.example/');
  });

  // CI builds the site before it tests, so there it always runs.
  it.runIf(existsSync(new URL('../../../client/dist/index.html', import.meta.url)))('serves them from the real app, with every file they name', async () => {
    const r = await app.api.get('/match/demo').expect(200);
    expect(r.text).toMatch(/og:title" content="Mumbai Tides v Delhi Comets"/);
    expect(r.text.match(/name="description"/g)).toHaveLength(1);
    expect(r.text.match(/<title>/g)).toHaveLength(1);
    await app.api.get('/nowhere').expect(404).expect('Content-Type', /html/);
    for (const [file, type] of [['/share.png', /png/], ['/apple-touch-icon.png', /png/], ['/favicon.ico', /icon/], ['/icon-192.png', /png/], ['/robots.txt', /plain/]]) {
      const f = await app.api.get(file).expect(200).expect('Content-Type', type);
      expect(Number(f.headers['content-length'])).toBeGreaterThan(20);
    }
  });
});
