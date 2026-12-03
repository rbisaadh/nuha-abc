// All learning content and every spoken line lives here.
// To change a phrase, edit the text below. To change how it SOUNDS, record
// your own voice for it in the parent screen (long-press the ⚙️ on Home).

export const CHILD_NAME = 'নুহা';

// Letters in the order phonics is usually taught (so she can blend words early).
export const PHONICS_ORDER = 's a t p i n m d g o c k e u r h b f l j v w x y z q'.split(' ');

// sound: how the letter sounds (shown to the parent); word/emoji: the picture.
export const LETTERS = {
  a: { sound: '/a/', word: 'apple', emoji: '🍎' },
  b: { sound: '/b/', word: 'ball', emoji: '⚽' },
  c: { sound: '/k/', word: 'cat', emoji: '🐱' },
  d: { sound: '/d/', word: 'dog', emoji: '🐶' },
  e: { sound: '/e/', word: 'egg', emoji: '🥚' },
  f: { sound: '/f/', word: 'fish', emoji: '🐟' },
  g: { sound: '/g/', word: 'goat', emoji: '🐐' },
  h: { sound: '/h/', word: 'hat', emoji: '🎩' },
  i: { sound: '/i/', word: 'insect', emoji: '🐛' },
  j: { sound: '/j/', word: 'juice', emoji: '🧃' },
  k: { sound: '/k/', word: 'kite', emoji: '🪁' },
  l: { sound: '/l/', word: 'lion', emoji: '🦁' },
  m: { sound: '/m/', word: 'moon', emoji: '🌙' },
  n: { sound: '/n/', word: 'nest', emoji: '🪺' },
  o: { sound: '/o/', word: 'octopus', emoji: '🐙' },
  p: { sound: '/p/', word: 'pig', emoji: '🐷' },
  q: { sound: '/kw/', word: 'queen', emoji: '👸' },
  r: { sound: '/r/', word: 'rabbit', emoji: '🐰' },
  s: { sound: '/s/', word: 'sun', emoji: '☀️' },
  t: { sound: '/t/', word: 'tiger', emoji: '🐯' },
  u: { sound: '/u/', word: 'umbrella', emoji: '☂️' },
  v: { sound: '/v/', word: 'van', emoji: '🚐' },
  w: { sound: '/w/', word: 'whale', emoji: '🐳' },
  x: { sound: '/ks/', word: 'fox', emoji: '🦊' },
  y: { sound: '/y/', word: 'yo-yo', emoji: '🪀' },
  z: { sound: '/z/', word: 'zebra', emoji: '🦓' },
};

// Three-letter words for the word game. A word unlocks once she knows all its letters.
export const WORDS = [
  { word: 'cat', emoji: '🐱' }, { word: 'dog', emoji: '🐶' },
  { word: 'sun', emoji: '☀️' }, { word: 'pig', emoji: '🐷' }, { word: 'hat', emoji: '🎩' },
  { word: 'bus', emoji: '🚌' }, { word: 'cup', emoji: '🥤' }, { word: 'bed', emoji: '🛏️' },
  { word: 'hen', emoji: '🐔' }, { word: 'fox', emoji: '🦊' }, { word: 'box', emoji: '📦' },
  { word: 'pen', emoji: '🖊️' }, { word: 'map', emoji: '🗺️' }, { word: 'bat', emoji: '🦇' },
  { word: 'ant', emoji: '🐜' }, { word: 'net', emoji: '🥅' }, { word: 'pot', emoji: '🍲' },
  { word: 'nut', emoji: '🥜' }, { word: 'bug', emoji: '🐞' }, { word: 'van', emoji: '🚐' },
  { word: 'web', emoji: '🕸️' }, { word: 'log', emoji: '🪵' }, { word: 'bag', emoji: '👜' },
  { word: 'six', emoji: '6️⃣' }, { word: 'ten', emoji: '🔟' }, { word: 'red', emoji: '🟥' },
  { word: 'pin', emoji: '📌' }, { word: 'tap', emoji: '🚰' },
];

// Bangla lines. Each has an id (its audio file is audio/bn/<id>.mp3).
export const BN = {
  welcome:      'হ্যালো নুহা! চলো, আজকে মজা করে শিখি!',
  free_prompt:  'নুহা, যেকোনো একটা অক্ষর লিখো তো!',
  this_sound:   'নুহা, এটার উচ্চারণ হবে…',
  quiz_prompt:  'নুহা, শোনো তো! কোন অক্ষর এই শব্দ করে? লিখো তো!',
  warmup_prompt:'নুহা, এই অক্ষরগুলো লিখো তো!',
  which_one:    'নুহা, তুমি কোনটা লিখেছো? আঙুল দিয়ে ছুঁয়ে দেখাও!',
  again:        'নুহা, আরেকবার লিখো তো!',
  almost:       'প্রায় হয়েছে নুহা! আরেকবার শোনো।',
  praise1:      'দারুণ নুহা!',
  praise2:      'খুব ভালো নুহা!',
  praise3:      'বাহ্ নুহা, একদম ঠিক!',
  praise4:      'শাবাশ নুহা! তুমি তো অনেক পারো!',
  word_prompt:  'নুহা, শব্দটা শোনো, তারপর লিখো তো!',
  word_blend:   'এবার একসাথে বলো…',
  sticker:      'ইয়েএ! নুহা, তুমি একটা নতুন স্টিকার পেয়েছো!',
  words_open:   'নুহা, এখন তুমি শব্দও লিখতে পারবে!',
};

// English sound clips are audio/en/sound_<letter>.mp3, "A for apple" are
// audio/en/word_<letter>.mp3, and blended words are audio/en/cvc_<word>.mp3.
export const clipId = {
  sound: l => `en/sound_${l}`,
  word: l => `en/word_${l}`,
  cvc: w => `en/cvc_${w}`,
  bn: id => `bn/${id}`,
};

// Only used if there is no recording and no audio file: spellings that make
// the iPad's built-in voice say the letter's sound rather than its name.
const SOUND_SPELLING = {
  a: 'ah', b: 'buh', c: 'kuh', d: 'duh', e: 'eh', f: 'fff', g: 'guh', h: 'huh', i: 'ih',
  j: 'juh', k: 'kuh', l: 'lll', m: 'mmm', n: 'nnn', o: 'aw', p: 'puh', q: 'kwuh', r: 'rrr',
  s: 'sss', t: 'tuh', u: 'uh', v: 'vvv', w: 'wuh', x: 'ks', y: 'yuh', z: 'zzz',
};

// What the browser's built-in voice says if an audio file is missing.
export function fallbackText(id) {
  const [lang, name] = id.split('/');
  if (lang === 'bn') return { text: BN[name] || '', lang: 'bn-BD' };
  if (name.startsWith('sound_')) return { text: SOUND_SPELLING[name.slice(6)], lang: 'en-US' };
  if (name.startsWith('word_')) {
    const l = name.slice(5);
    return { text: `${l.toUpperCase()} for ${LETTERS[l].word}`, lang: 'en-US' };
  }
  if (name.startsWith('cvc_')) return { text: name.slice(4), lang: 'en-US' };
  return { text: '', lang: 'en-US' };
}

export const STICKERS = ['🦄', '🌈', '⭐', '🐼', '🦋', '🍦', '🎈', '🐬', '🌸', '🚀', '🧸', '🐥', '🍭', '🦁', '👑', '🎀', '🐢', '🌻', '🍓', '🐨'];
