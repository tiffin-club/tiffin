// The lines as work for the speaker: node tools/voice/lines.mjs > lines.json
import { LINES } from '../../src/lines.js';
// who reads whom (Qwen3-TTS CustomVoice, Apache-2.0), and the lines she says in borrowed voices
const CAST = { rin: 'vivian', marta: 'serena', ban: 'uncle_fu', doha: 'dylan', sera: 'sohee', jun: 'aiden' };
const WORN = { c4: ['jun', 'ban', 'doha', 'sera'], c8: ['jun', 'ban', 'doha', 'sera'], b13: ['jun'], b17: ['jun'], c16: ['rin'] };
const out = [];
for (const [i, lang] of [[1, 'ko'], [2, 'en']]) for (const [key, l] of Object.entries(LINES)) for (const who of WORN[key] || [l[0]]) out.push({ id: `${lang}_${key}${WORN[key] ? '_' + who : ''}`, lang, key, who, sp: CAST[who], text: l[i] });
console.log(JSON.stringify(out));
