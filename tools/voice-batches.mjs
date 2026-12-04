// The text of each voice batch. Each batch is generated as one recording,
// then cut into one file per item (tools/split-audio.py).
import { BN, LETTERS, WORDS } from '../data/content.js';
import { BANGLA, NUM_EN, NUM_BN } from '../data/bangla.js';
import { FRUITS } from '../data/fruits.js';
import { ARABIC } from '../data/arabic.js';
import { DUAS, SURAS, PHRASES } from '../data/duas.js';
export const IPA = { a:'æ', b:'b', c:'k', d:'d', e:'ɛ', f:'fff', g:'ɡ', h:'h', i:'ɪ', j:'dʒ', k:'k', l:'lll', m:'mmm', n:'nnn', o:'ɒ', p:'p', q:'kw', r:'rrr', s:'sss', t:'t', u:'ʌ', v:'vvv', w:'w', x:'ks', y:'j', z:'zzz' };
const L = Object.keys(LETTERS);
// BN lines from this key on were added in round 2.
const R2_FROM = Object.keys(BN).indexOf('write_lead');
const R2B_FROM = Object.keys(BN).indexOf('er_english');
const R3_FROM = Object.keys(BN).indexOf('fam_intro');
export const batches = {
  sounds: { sep: ' [long pause] ', items: L.map(l => [`en/sound_${l}`, `/${IPA[l]}/`]) },
  words:  { sep: ' [pause] ', lead: '[warmly] ', items: L.map(l => [`en/word_${l}`, `${l.toUpperCase()} ${l === 'x' ? 'as in' : 'for'} ${LETTERS[l].word}!`]) },
  cvc:    { sep: ' [pause] ', items: WORDS.map(w => [`en/cvc_${w.word}`, `${w.word}!`]) },
  bn:     { sep: ' [pause] ', lead: '[warmly] ', items: Object.entries(BN).slice(0, 16).map(([k, t]) => [`bn/${k}`, t]) },
  // Round 1 additions (to generate when ElevenLabs is signed in again)
  r1_en:  { sep: ' [long pause] ', items: [...L.map(l => [`en/name_${l}`, `${l.toUpperCase()}.`]), ['en/word_p', 'P for pen!']] },
  r1_bn:  { sep: ' [pause] ', lead: '[warmly] ', items: Object.entries(BN).slice(16, R2_FROM).map(([k, t]) => [`bn/${k}`, t]) },
  // Round 2: short separators (". " / "। ") to save credits; cut by word timings.
  r2_bnl_names: { sep: '। ', end: '।', items: BANGLA.map((x, i) => [`bnl/name_${i}`, x.name]) },
  r2_bnl_words: { sep: '। ', end: '।', items: BANGLA.map((x, i) => [`bnl/word_${i}`, x.word]) },
  r2_bnn:  { sep: '। ', end: '।', items: NUM_BN.slice(1).map((w, i) => [`bnn/num_${i + 1}`, w]) },
  r2_en_num: { sep: '. ', end: '.', items: NUM_EN.slice(1).map((w, i) => [`en/num_${i + 1}`, w[0].toUpperCase() + w.slice(1)]) },
  r2_fv_en: { sep: '. ', end: '.', items: FRUITS.map(f => [`en/fv_${f.en}`, f.en[0].toUpperCase() + f.en.slice(1)]) },
  r2_fv_bn: { sep: '। ', end: '।', items: FRUITS.map(f => [`bn/fv_${f.en}`, f.bn]) },
  r2_bn:  { sep: ' … ', lead: '[warmly] ', items: Object.entries(BN).slice(R2_FROM, R2B_FROM).map(([k, t]) => [`bn/${k}`, t]) },
  // Fruits asked in Bangla: "পেঁয়াজ এর ইংরেজি onion".
  r2b_bn: { sep: ' … ', lead: '[warmly] ', items: Object.entries(BN).slice(R2B_FROM, R3_FROM).map(([k, t]) => [`bn/${k}`, t]) },
  // Round 3. Bangla (Farzana): new lines and the dua / sura titles.
  r3_bn: { sep: ' … ', lead: '[warmly] ', items: Object.entries(BN).slice(R3_FROM).map(([k, t]) => [`bn/${k}`, t]) },
  r3_bn_titles: { sep: ' … ', lead: '[warmly] ', items: [...DUAS.map(d => [d.titleClip, d.title]), ...SURAS.map(s => [s.titleClip, s.title])] },
  // Arabic (Razan): letter names, example words, dua phrases.
  r3_ar_names: { sep: '. ', end: '.', items: ARABIC.map((x, i) => [`ar/name_${i}`, x.name]) },
  r3_ar_words: { sep: '. ', end: '.', items: ARABIC.map((x, i) => [`ar/word_${i}`, x.word]) },
  r3_dua_ar: { sep: ' … ', end: '', items: PHRASES.map((ph, n) => [`dua/p_${n}`, ph]) },
  // Bangla meanings of the duas (Farzana).
  r3_dua_bn: { sep: ' … ', lead: '[warmly] ', items: DUAS.map(d => [d.meaningClip, d.meaning]) },
};
export const prompt = b => (b.lead || '') + b.items.map(i => i[1]).join(b.sep) + (b.end || '');
const isMain = import.meta.url === `file://${process.argv[1]}`;
if (!isMain) { /* imported */ } else if (process.argv[2]) console.log(prompt(batches[process.argv[2]]));
else for (const [k, b] of Object.entries(batches)) console.log(k, prompt(b).length, 'chars');
