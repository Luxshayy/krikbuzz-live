import { getMatch } from './modules/matches/match.service.js';

const SITE = 'Krikbuzz Live';
const ABOUT = 'Live cricket ball by ball: watch every delivery, call the next over, chat, and ask questions of the match data.';
const SHARE_ALT = 'Krikbuzz Live. Every ball. Every moment. Every fan.';
const escape = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const versus = (teams) => teams.map((t) => t.name).join(' v ');

const FRIENDLY = { title: 'Friendly match', about: 'A friendly match, scored ball by ball by the people playing it.', hidden: true };
const MISSING = { title: 'Page not found', about: ABOUT, hidden: true, status: 404 };
const own = (title) => () => ({ title, about: ABOUT, hidden: true });

async function mainMatch(id) {
  try {
    const m = await getMatch(id);
    return { title: m.title, about: `A simulated T${m.state.oversPerInnings} at ${m.venue}. Watch it ball by ball, call the next over and chat.` };
  } catch (e) {
    if (e.status === 404) return { ...MISSING, title: 'Match not found' };
    throw e;
  }
}

const STANDS = { upcoming: 'Upcoming friendly match', live: 'Friendly match, now being played', completed: 'Finished friendly match' };

/**
 * Asked for as a stranger, so a private match, a draft and an address that never existed
 * all look the same. Public ones are named for whoever shares the link, never their players,
 * and stay out of search engines: the people in them are not public figures.
 */
async function friendlyMatch(id, community) {
  const m = await community?.service?.see(id, null).catch((e) => { if (e.status === 404) return null; throw e; });
  if (!m) return FRIENDLY;
  const place = [m.ground, m.city].filter(Boolean).join(', ');
  return { title: m.name, about: `${versus(m.teams)}. ${STANDS[m.status]}${place ? ` at ${place}` : ''}. Follow it ball by ball.`, hidden: true };
}

// The addresses the page itself knows (client/src/main.jsx and community/Community.jsx).
const PAGES = [
  [/^\/$/, () => ({ title: 'Krikbuzz Live: cricket, ball by ball', whole: true, about: ABOUT })],
  [/^\/match\/([^/]+)$/i, (id) => mainMatch(id), { title: 'Live match', about: ABOUT }],
  [/^\/admin$/i, own('Match control')],
  [/^\/community$/i, () => ({ title: 'Community matches', about: 'Real friendly matches, scored ball by ball by the people playing them. Set up your own and share it.' })],
  [/^\/community\/new$/i, own('Create a match')],
  [/^\/community\/mine$/i, own('Your matches')],
  [/^\/community\/join$/i, () => ({ title: 'Invitation to a match', about: 'Open the link to join a friendly match on Krikbuzz Live.', hidden: true })],
  [/^\/community\/reports$/i, own('Reported matches')],
  [/^\/community\/[^/]+\/setup$/i, own('Set up a match')],
  [/^\/community\/[^/]+\/score$/i, own('Score a match')],
  [/^\/community\/([^/]+)$/i, friendlyMatch, FRIENDLY],
];

/**
 * Serves the page with a head that fits its address. Link previews and search engines
 * don't run the page's scripts, so what they read has to be there from the start.
 */
export function pageServer({ html, origin, community, patience = 1500 }) {
  const known = origin?.replace(/\/+$/, '');
  async function describe(path) {
    const [match, read, plain] = PAGES.map(([re, ...rest]) => [path.match(re), ...rest]).find(([m]) => m) ?? [];
    if (!match) return MISSING;
    if (!plain) return read();
    // The page can always be opened, even if the database is slow or away.
    let timer;
    const late = new Promise((r) => { timer = setTimeout(r, patience, plain); });
    try { return await Promise.race([read(match[1], community), late]); } catch { return plain; } finally { clearTimeout(timer); }
  }
  return async (req, res) => {
    const path = req.path.replace(/(.)\/+$/, '$1');
    const page = await describe(path);
    const site = known ?? `${req.protocol}://${req.get('host')}`;
    const url = escape(`${site}${path}`);
    const [name, about] = [escape(page.title), escape(page.about)];
    const head = [
      page.hidden ? '<meta name="robots" content="noindex" />' : `<link rel="canonical" href="${url}" />`,
      `<meta property="og:site_name" content="${SITE}" />`,
      '<meta property="og:type" content="website" />',
      `<meta property="og:title" content="${name}" />`,
      `<meta property="og:description" content="${about}" />`,
      `<meta property="og:url" content="${url}" />`,
      `<meta property="og:image" content="${escape(site)}/share.png" />`,
      '<meta property="og:image:width" content="1200" />',
      '<meta property="og:image:height" content="630" />',
      `<meta property="og:image:alt" content="${SHARE_ALT}" />`,
      '<meta name="twitter:card" content="summary_large_image" />',
    ].join('\n    ');
    // Functions, because a name may hold a `$`, which means something in a replacement text.
    const text = html
      .replace(/<title>.*?<\/title>/s, () => `<title>${page.whole ? name : `${name} | ${SITE}`}</title>`)
      .replace(/(<meta name="description" content=")[^"]*/, (_, start) => `${start}${about}`)
      .replace('</head>', () => `  ${head}\n  </head>`);
    res.status(page.status ?? 200).set('Cache-Control', 'no-cache').type('html').send(text);
  };
}
