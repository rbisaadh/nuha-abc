import { BANGLA } from './bangla.js';
import { FRUITS } from './fruits.js';
import { ARABIC } from './arabic.js';
import { DUAS, SURAS, PHRASES } from './duas.js';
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
  p: { sound: '/p/', word: 'pen', emoji: '🖊️' },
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
  er_uccharon:  'এর উচ্চারণ হবে…',
  ar:           'আর',
  sticker_soon: 'নুহা, আরেকটু লিখলেই স্টিকার পাবে!',
  tell_papa:    'নুহা, পাপাকে বলো তুমি পেরেছো!',
  tell_ma:      'নুহা, মাকে বলো তুমি পেরেছো!',
  eat_well:     'Good job নুহা! আজকে কিন্তু বেশি করে খেতে হবে!',
  trace_dots:   'নুহা, ডট এর উপর দিয়ে লিখো তো!',
  trace_again:  'আরেকবার, ডট এর উপর দিয়ে!',
  color_it:     'এবার রং করো!',
  shape_done:   'কি সুন্দর হয়েছে নুহা!',
  shape_trace:  'নুহা, ডট এর উপর দিয়ে আঁকো তো!',
  draw_circle:   'নুহা, একটা circle আঁকো তো! circle মানে গোল।',
  draw_square:   'নুহা, একটা square আঁকো তো! square মানে চারকোনা।',
  draw_triangle: 'নুহা, একটা triangle আঁকো তো! triangle মানে তিনকোনা।',
  draw_rectangle:'নুহা, একটা rectangle আঁকো তো! লম্বা চারকোনা।',
  draw_diamond:  'নুহা, একটা diamond আঁকো তো!',
  draw_star:     'নুহা, একটা star আঁকো তো! star মানে তারা।',
  draw_heart:    'নুহা, একটা heart আঁকো তো! heart মানে লাভ।',
  // Round 2
  write_lead: 'নুহা,',
  likho_to: 'লিখো তো!',
  te: 'তে',
  bangla_intro: 'নুহা, চলো বাংলা বর্ণ লিখি! ডট এর উপর দিয়ে লিখবে।',
  numbers_intro: 'নুহা, চলো সংখ্যা লিখি আর গুনি!',
  count_q: 'কয়টা আছে? গুনে দেখো তো!',
  pick_num: 'এবার বলো তো, কয়টা?',
  count_together: 'চলো একসাথে গুনি!',
  fruits_intro: 'নুহা, চলো ফল আর সবজি চিনি!',
  which_here: 'নুহা, এখানে কোনটা',
  yes: 'হ্যাঁ!',
  eta: 'নুহা, এটা',
  er_bangla: 'এর বাংলা',
  look_again: 'আবার খুঁজে দেখো!',
  er_english: 'এর ইংরেজি',
  // Round 3
  fam_intro: 'নুহা, চলো পরিবারের সবাইকে চিনি!',
  konta: 'কোনটা?',
  fam_empty: 'বাবা মাকে বলো, পরিবারের ছবি যোগ করে দিতে!',
  arabic_intro: 'নুহা, চলো আরবি হরফ লিখি! ডট এর উপর দিয়ে লিখবে।',
  dua_intro: 'নুহা, চলো দোয়া শিখি!',
  sura_intro: 'নুহা, চলো সূরা শিখি!',
  listen: 'মন দিয়ে শোনো।',
  your_turn: 'এবার তুমি বলো!',
  meaning_is: 'এর মানে হলো,',
};

// Lines said now and then after a right answer (never the same one twice in a row).
export const CHEERS = ['tell_papa', 'tell_ma', 'eat_well'];

// English sound clips are audio/en/sound_<letter>.mp3, "A for apple" are
// audio/en/word_<letter>.mp3, and blended words are audio/en/cvc_<word>.mp3.
export const clipId = {
  sound: l => `en/sound_${l}`,
  word: l => `en/word_${l}`,
  cvc: w => `en/cvc_${w}`,
  name: l => `en/name_${l}`,
  bn: id => `bn/${id}`,
};

// Sticker book: page 1 is animals and fun things, page 2 is food.
export const STICKER_PAGES = [
  ['🦄', '🌈', '⭐', '🐼', '🦋', '🎈', '🐬', '🌸', '🚀', '🧸', '🐥', '🦁', '👑', '🎀', '🐢', '🌻', '🐨', '🐰', '🦒', '🐙'],
  ['🍔', '🍟', '🍕', '🌭', '🍩', '🧁', '🍪', '🍿', '🥤', '🌮', '🍗', '🍦', '🥞', '🧇', '🍫', '🍰', '🥨', '🍉', '🍓', '🧃'],
];
export const STICKERS = STICKER_PAGES.flat();

// Every clip the app can play (used by tests to check no file is missing).
export function allClipIds() {
  const L = Object.keys(LETTERS);
  return [
    ...Object.keys(BN).map(clipId.bn),
    ...L.map(clipId.sound), ...L.map(clipId.word), ...L.map(clipId.name),
    ...WORDS.map(w => clipId.cvc(w.word)),
    ...BANGLA.flatMap((_, i) => [`bnl/name_${i}`, `bnl/word_${i}`]),
    ...Array.from({ length: 20 }, (_, i) => [`en/num_${i + 1}`, `bnn/num_${i + 1}`]).flat(),
    ...FRUITS.flatMap(f => [`en/fv_${f.en}`, `bn/fv_${f.en}`]),
    ...ARABIC.flatMap((_, i) => [`ar/name_${i}`, `ar/word_${i}`]),
    ...PHRASES.map((_, n) => `dua/p_${n}`),
    ...DUAS.flatMap(d => [d.meaningClip, d.titleClip]),
    ...SURAS.flatMap(s => [s.titleClip, ...s.verses.map(v => v.clip)]),
  ];
}

// Voices still to be made (ElevenLabs credits reset around 11 December).
// Until then the app shows these as text only; the test allows them to be missing.
export const LATER = [
  ...ARABIC.map((_, i) => `ar/word_${i}`),
  ...DUAS.flatMap(d => [d.meaningClip, d.titleClip]),
  ...SURAS.map(s => s.titleClip),
];
