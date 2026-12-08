// Text matching primitives shared by every stage. Pure functions, no DOM.
// The learner's original words are kept for display; matching always runs on normalize(text).

const ONES = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve',
  'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen'];
const TENS = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];

export function numberWords(n) {
  n = Number(n);
  if (!Number.isFinite(n) || n < 0) return String(n);
  if (n < 20) return ONES[n];
  if (n < 100) return TENS[Math.floor(n / 10)] + (n % 10 ? ' ' + ONES[n % 10] : '');
  if (n < 1000) return ONES[Math.floor(n / 100)] + ' hundred' + (n % 100 ? ' ' + numberWords(n % 100) : '');
  return String(n).split('').map((d) => ONES[+d]).join(' ');
}

function timeWords(h, m) {
  h = Number(h); m = Number(m);
  if (m === 0) return numberWords(h) + ' o clock';
  return numberWords(h) + ' ' + (m < 10 ? 'o ' + numberWords(m) : numberWords(m));
}

/**
 * Lower-cases, expands short forms, writes numbers and clock times as words, removes punctuation
 * and hyphens, and collapses whitespace: "Room 12" -> "room twelve", "10:30" -> "ten thirty",
 * "ten-thirty" -> "ten thirty", "Type-C" -> "type c", "5pm" / "5 P.M." -> "five pm".
 */
export function normalize(raw) {
  let s = String(raw ?? '').toLowerCase();
  s = s.replace(/[’‘`´]/g, "'").replace(/[“”]/g, '"');
  // short forms a learner (or a speech engine) may produce
  s = s.replace(/\bcan't\b/g, 'cannot').replace(/\bwon't\b/g, 'will not').replace(/n't\b/g, ' not')
    .replace(/\bi'm\b/g, 'i am').replace(/\blet's\b/g, 'let us').replace(/'re\b/g, ' are')
    .replace(/'ll\b/g, ' will').replace(/'ve\b/g, ' have')
    .replace(/\b(it|that|she|he|what|where|there|here|who|this)'s\b/g, '$1 is');
  s = s.replace(/\b([ap])\.\s?m\b\.?/g, '$1m');
  s = s.replace(/(\d)\s?([ap]m)\b/g, '$1 $2');
  s = s.replace(/\b(\d{1,2})[:.](\d{2})\b/g, (_, h, m) => ' ' + timeWords(h, m) + ' ');
  s = s.replace(/\b(\d{1,2})(\d{2})\b/g, (all, h, m) => (+h >= 1 && +h <= 12 && +m < 60 ? ' ' + timeWords(h, m) + ' ' : all));
  s = s.replace(/\d+/g, (d) => ' ' + numberWords(+d) + ' ');
  s = s.replace(/[-–—_/]/g, ' ').replace(/[^a-z\s]/g, ' ').replace(/\s+/g, ' ').trim();
  // equivalent spellings and common speech-to-text homophones
  s = s.replace(/\btype c\b|\bc type\b|\btypec\b/g, 'type c')
    .replace(/\bpassed\b/g, 'past').replace(/\bjust pass\b/g, 'just past').replace(/\bpass the\b/g, 'past the')
    .replace(/\bthanks\b/g, 'thank you').replace(/\bthankyou\b/g, 'thank you')
    .replace(/\bin front off\b/g, 'in front of').replace(/\binfront of\b/g, 'in front of')
    .replace(/\bok\b/g, 'okay');
  return s;
}

export const tokens = (norm) => (norm ? norm.split(' ') : []);

/** Whole-word / whole-phrase test on normalized text. */
export function has(norm, phrase) {
  const p = normalize(phrase);
  return p !== '' && (' ' + norm + ' ').includes(' ' + p + ' ');
}
export const hasAny = (norm, phrases) => phrases.some((p) => has(norm, p));
export const firstOf = (norm, phrases) => phrases.find((p) => has(norm, p)) || null;

const FILLERS = ['excuse me', 'sorry', 'please', 'hello', 'hi', 'hey', 'um', 'uh', 'so', 'okay', 'oh', 'well', 'pardon',
  'madam', 'maam', 'sir', 'aunty', 'auntie', 'uncle', 'bhaiya', 'didi', 'miss', 'namaste'];

/** Removes leading politeness words so that question-start checks see "could you ...". */
export function stripFillers(norm) {
  let s = norm, changed = true;
  while (changed) {
    changed = false;
    for (const f of FILLERS) {
      if (s === f) return '';
      if (s.startsWith(f + ' ')) { s = s.slice(f.length + 1); changed = true; }
    }
  }
  return s;
}

/** True when any sentence in the reply starts (after fillers) with one of the given openers. */
export function startsWithAny(raw, openers) {
  const sentences = String(raw ?? '').split(/[.!?]+/).map((p) => stripFillers(normalize(p))).filter(Boolean);
  const whole = stripFillers(normalize(raw));
  return [whole, ...sentences].some((s) => openers.some((o) => s === o || s.startsWith(o + ' ')));
}

// ---------- place words ----------
export const PLACE_WORDS = ['on the other side of', 'at the back of', 'in front of', 'across from', 'next to', 'close to',
  'opposite', 'behind', 'beside', 'between', 'past', 'near', 'after', 'before', 'above', 'below', 'under', 'inside', 'outside'];
const SKIP = new Set(['the', 'a', 'an', 'that', 'this', 'your', 'my', 'our', 'his', 'her', 'shop', 'big', 'small', 'main', 'old']);

function findPhrase(toks, phrase, from = 0) {
  const p = phrase.split(' ');
  for (let i = from; i <= toks.length - p.length; i++) {
    if (p.every((w, k) => toks[i + k] === w)) return i;
  }
  return -1;
}

/**
 * Finds every mention of an object and the place word attached to it.
 * "it is just in front of the red box" + ['red box','box'] -> [{object:'red box', rel:'in front of', said:'in front of'}]
 * rel is null when the object is named without a place word in front of it.
 */
export function relationsTo(norm, objectPhrases) {
  const toks = tokens(norm);
  const objs = [...objectPhrases].map(normalize).sort((a, b) => b.split(' ').length - a.split(' ').length);
  const out = [];
  const taken = new Set();
  for (const obj of objs) {
    let at = findPhrase(toks, obj, 0);
    while (at !== -1) {
      const len = obj.split(' ').length;
      if (!taken.has(at)) {
        for (let k = 0; k < len; k++) taken.add(at + k);
        let j = at - 1;
        while (j >= 0 && SKIP.has(toks[j])) j--;
        let rel = null;
        for (const pw of PLACE_WORDS) {
          const p = pw.split(' ');
          const start = j - p.length + 1;
          if (start >= 0 && p.every((w, k) => toks[start + k] === w)) {
            rel = pw;
            const just = toks[start - 1] === 'just' ? 'just ' : '';
            out.push({ object: obj, rel, said: just + pw, index: at });
            break;
          }
        }
        if (!rel) out.push({ object: obj, rel: null, said: null, index: at });
      }
      at = findPhrase(toks, obj, at + 1);
    }
  }
  return out.sort((a, b) => a.index - b.index);
}

/**
 * Judges a "place word + object" key point.
 *  ok      : the object is named with an accepted place word
 *  wrong   : the object is named with a different place word (contradiction) -> said/object returned
 *  missing : the object, or any place word for it, is not there
 */
export function checkRelation(norm, objectPhrases, accepted) {
  const rels = relationsTo(norm, objectPhrases);
  if (!rels.length) return { status: 'missing' };
  const bad = rels.find((r) => r.rel && !accepted.includes(r.rel));
  if (bad) return { status: 'wrong', said: bad.said, object: bad.object };
  if (rels.some((r) => r.rel)) return { status: 'ok' };
  // Object named with no place word directly before it: accept a place word a few words earlier
  // ("past, yes, the Reception"), otherwise the place word is missing.
  const toks = tokens(norm);
  for (const r of rels) {
    const windowText = toks.slice(Math.max(0, r.index - 5), r.index).join(' ');
    if (accepted.some((a) => has(windowText, a))) return { status: 'ok' };
  }
  return { status: 'missing', objectNamed: true };
}

// ---------- shared key-point helpers ----------
const CAP = { sorry: 'Sorry', please: 'please', 'excuse me': 'Excuse me' };

/** ✓ "You said ‘Sorry’." / ✗ the supplied reason. */
export function politeLine(norm, words, badText) {
  const w = firstOf(norm, words);
  return w ? { ok: true, text: `You said ‘${CAP[w] || w}’.` } : { ok: false, text: badText };
}

export const QUESTION_OPENERS = ['could you', 'can you', 'would you', 'will you', 'could u', 'can u', 'may you'];
export const SAY_AGAIN = ['repeat', 'again', 'say that', 'say it'];
export const THANKS = ['thank you', 'thank'];
export const JOINERS = ['and', 'but', 'because'];

export const line = (ok, okText, badText) => ({ ok, text: ok ? okText : badText });
export const allOk = (lines) => lines.every((l) => l.ok);

/** Joining words in the order they appear (whole words only, so "band" or "sand" never count). */
export function joiningWords(raw) {
  return tokens(normalize(raw)).filter((t) => JOINERS.includes(t));
}
