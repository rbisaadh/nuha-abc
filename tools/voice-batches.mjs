// The text of each voice batch. Each batch is generated as one recording,
// then cut into one file per item (tools/split-audio.py).
import { BN, LETTERS, WORDS } from '../data/content.js';
export const IPA = { a:'æ', b:'b', c:'k', d:'d', e:'ɛ', f:'fff', g:'ɡ', h:'h', i:'ɪ', j:'dʒ', k:'k', l:'lll', m:'mmm', n:'nnn', o:'ɒ', p:'p', q:'kw', r:'rrr', s:'sss', t:'t', u:'ʌ', v:'vvv', w:'w', x:'ks', y:'j', z:'zzz' };
const L = Object.keys(LETTERS);
export const batches = {
  sounds: { sep: ' [long pause] ', items: L.map(l => [`en/sound_${l}`, `/${IPA[l]}/`]) },
  words:  { sep: ' [pause] ', lead: '[warmly] ', items: L.map(l => [`en/word_${l}`, `${l.toUpperCase()} ${l === 'x' ? 'as in' : 'for'} ${LETTERS[l].word}!`]) },
  cvc:    { sep: ' [pause] ', items: WORDS.map(w => [`en/cvc_${w.word}`, `${w.word}!`]) },
  bn:     { sep: ' [pause] ', lead: '[warmly] ', items: Object.entries(BN).slice(0, 16).map(([k, t]) => [`bn/${k}`, t]) },
  // Round 1 additions (to generate when ElevenLabs is signed in again)
  r1_en:  { sep: ' [long pause] ', items: [...L.map(l => [`en/name_${l}`, `${l.toUpperCase()}.`]), ['en/word_p', 'P for pen!']] },
  r1_bn:  { sep: ' [pause] ', lead: '[warmly] ', items: Object.entries(BN).slice(16).map(([k, t]) => [`bn/${k}`, t]) },
};
export const prompt = b => (b.lead || '') + b.items.map(i => i[1]).join(b.sep);
const isMain = import.meta.url === `file://${process.argv[1]}`;
if (!isMain) { /* imported */ } else if (process.argv[2]) console.log(prompt(batches[process.argv[2]]));
else for (const [k, b] of Object.entries(batches)) console.log(k, prompt(b).length, 'chars');
