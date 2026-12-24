// The lines as work for the speaker: node tools/voice/lines.mjs [part] > lines.json
const part = +process.argv[2] || 1;
const { LINES } = await import(`../../src/${part > 1 ? `part${part}/` : ''}lines.js`);
// who reads whom (Qwen3-TTS CustomVoice, Apache-2.0), and the lines she says in borrowed voices
const CAST = { rin: 'vivian', marta: 'serena', ban: 'uncle_fu', doha: 'dylan', sera: 'sohee', jun: 'aiden', sori: 'eric', bongim: 'serena', deoksu: 'uncle_fu', haru: 'ono_anna', ina: 'ono_anna', nera: 'aiden' };
// one voice serves two people a few semitones apart
const TONE = { bongim: -3.5, haru: 3, ina: -1 };
const WORN = part > 1 ? {} : { c4: ['jun', 'ban', 'doha', 'sera'], c8: ['jun', 'ban', 'doha', 'sera'], b13: ['jun'], b17: ['jun'], c16: ['rin'] };
const out = [];
for (const [i, lang] of [[1, 'ko'], [2, 'en']]) for (const [key, l] of Object.entries(LINES)) for (const who of WORN[key] || [l[0]]) out.push({ id: `${lang}_${key}${WORN[key] ? '_' + who : ''}`, lang, key, who, sp: CAST[who], ...(TONE[who] ? { tone: TONE[who] } : {}), text: l[i] });
console.log(JSON.stringify(out));
