// Which letter to practise next, and what she already knows.
// Pure functions (no screen, no sound) so they can be tested.
//
// Each letter sits in a "box" from 0 to 4. A right answer moves it up a box,
// a miss moves it back to box 0. Letters in low boxes come back sooner.
// All 26 letters are in play; letters she hasn't met yet are asked first.

import { PHONICS_ORDER, WORDS } from '../data/content.js';

const GAP = [1, 2, 4, 7, 12];   // turns until a letter in each box comes back
export const START_LETTERS = 26; // all letters are in play from the start
export const KNOWN_BOX = 2;      // box 2 or higher = "she knows this sound"
export const WORDS_AT = 15;      // the word game opens when she knows 15 sounds

export function fresh() {
  return { turn: 0, unlocked: START_LETTERS, letters: {}, correctTotal: 0, stickers: [], last: null };
}

const info = (p, l) => p.letters[l] || (p.letters[l] = { box: 0, due: 0, right: 0, wrong: 0 });

export function active(p) { return PHONICS_ORDER.slice(0, Math.max(p.unlocked || 0, START_LETTERS)); }

export function known(p) {
  return PHONICS_ORDER.filter(l => p.letters[l] && p.letters[l].box >= KNOWN_BOX);
}

export function pickNext(p, rand = Math.random) {
  const letters = active(p).filter(l => l !== p.last);
  // 1. A letter she just missed comes back as soon as it is due.
  const missed = letters.filter(l => p.letters[l] && p.letters[l].box === 0 && p.letters[l].wrong > 0 && p.letters[l].due <= p.turn);
  if (missed.length) return missed[Math.floor(rand() * missed.length)];
  // 2. Letters she has never been asked: pick one at random.
  const fresh = letters.filter(l => !p.letters[l]);
  if (fresh.length) return fresh[Math.floor(rand() * fresh.length)];
  // 3. Otherwise letters that are due, lowest box first (ties at random).
  const due = letters.filter(l => info(p, l).due <= p.turn);
  const pool = due.length ? due : letters;
  const minBox = Math.min(...pool.map(l => info(p, l).box));
  const best = pool.filter(l => info(p, l).box === minBox);
  return best[Math.floor(rand() * best.length)];
}

// Returns { newLetter } if this answer unlocked a new letter.
export function record(p, letter, correct) {
  const i = info(p, letter);
  p.turn++;
  p.last = letter;
  if (correct) {
    i.right++; p.correctTotal++;
    i.box = Math.min(4, i.box + 1);
  } else {
    i.wrong++;
    i.box = 0;
  }
  i.due = p.turn + GAP[i.box];

  // Add a new letter when the newest one has reached box 2.
  const newest = PHONICS_ORDER[p.unlocked - 1];
  if (p.unlocked < PHONICS_ORDER.length && info(p, newest).box >= KNOWN_BOX) {
    p.unlocked++;
    return { newLetter: PHONICS_ORDER[p.unlocked - 1] };
  }
  return {};
}

// A sticker every 5 right answers.
export function earnedSticker(p) { return p.correctTotal > 0 && p.correctTotal % 5 === 0; }

export function wordsOpen(p, settings = {}) {
  return settings.wordsUnlocked || known(p).length >= WORDS_AT;
}

// Words whose letters she has met (all of them if the parent unlocked words).
export function availableWords(p, settings = {}) {
  if (settings.wordsUnlocked && known(p).length < WORDS_AT) return WORDS;
  const met = new Set(active(p));
  const list = WORDS.filter(w => [...w.word].every(ch => met.has(ch)));
  return list.length ? list : WORDS;
}

// Letters for the warm-up boxes. `avoid` = last round's letters, so each round is new.
export function warmupLetters(p, n = 3, rand = Math.random, avoid = []) {
  let pool = active(p).filter(l => !avoid.includes(l));
  if (pool.length < n) pool = active(p).slice();
  const out = [];
  while (out.length < n && pool.length) out.push(pool.splice(Math.floor(rand() * pool.length), 1)[0]);
  return out;
}
