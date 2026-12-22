/** Checks that generated text adds no number or name that the source facts lack. */
const WORDS = {
  two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12,
  thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16, seventeen: 17, eighteen: 18, nineteen: 19, twenty: 20,
  thirty: 30, forty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90, hundred: 100, century: 100,
  double: 2, triple: 3, pair: 2, brace: 2, dozen: 12, 'hat-trick': 3, 'half-century': 50,
};
const WORD_RE = new RegExp(`\\b(${Object.keys(WORDS).sort((a, b) => b.length - a.length).join('|')})\\b`, 'gi');

export function numbersIn(text) {
  const digits = [...text.matchAll(/\d+(?:\.\d+)?/g)].map((m) => Number(m[0]));
  const words = [...text.matchAll(WORD_RE)].map((m) => WORDS[m[1].toLowerCase()]);
  return new Set([...digits, ...words]);
}

const properNouns = (text) => {
  const out = [];
  for (const sentence of text.split(/(?<=[.!?:])\s+/)) {
    const words = sentence.match(/[\p{L}\p{N}'’-]+/gu) ?? [];
    words.slice(1).forEach((w) => /^\p{Lu}\p{Ll}/u.test(w) && out.push(w.replace(/['’]s$/, '').toLowerCase()));
  }
  return out;
};

/**
 * True when every number and proper noun in `text` is in `source`.
 * `roster` words are also rejected anywhere (even opening a sentence) unless
 * the source names that player. `mustKeep` lists values that may not be dropped.
 */
export function isGrounded(text, source, { roster = [], mustKeep = [] } = {}) {
  const allowed = numbersIn(source);
  for (const n of numbersIn(text)) if (!allowed.has(n)) return false;
  const sourceWords = new Set((source.toLowerCase().match(/[\p{L}\p{N}'’-]+/gu) ?? []).map((w) => w.replace(/['’]s$/, '')));
  if (properNouns(text).some((w) => !sourceWords.has(w))) return false;
  const lower = text.toLowerCase();
  for (const w of roster) {
    const word = w.toLowerCase();
    if (!sourceWords.has(word) && new RegExp(`\\b${word}\\b`).test(lower)) return false;
  }
  return mustKeep.every((v) => lower.includes(String(v).toLowerCase()));
}

export const rosterWords = (teams) => teams.flatMap((t) => t.players.flatMap((p) => p.name.split(' ')));
