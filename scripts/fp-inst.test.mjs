// FreePats 악기 팩 공장(fp-inst) 순수 부분 시험: node scripts/fp-inst.test.mjs
import * as F from './fp-inst.mjs'
import { parseSfz } from './kb-bass.mjs'
let pass = 0, fail = 0; const ok = (n, c, x = '') => { c ? pass++ : fail++; console.log((c ? 'PASS ' : 'FAIL ') + n + (x !== '' ? '  → ' + x : '')) }
ok('음 이름: c4 = 60 · a#3 = 58 · Bb2 = 46 · c-1 = 0', F.noteNum('c4') === 60 && F.noteNum('a#3') === 58 && F.noteNum('Bb2') === 46 && F.noteNum('c-1') === 0 && F.noteNum('x') === null)
const t = F.prepSfz('#define $V 64\n<master> amp_veltrack=100\n#include "regions.sfz"\n', (f) => f === 'regions.sfz' ? '<group> lovel=1 hivel=$V\n<region> sample=Tenor Sax A2.wav pitch_keycenter=a2 lokey=g#2 hikey=a#2 // 주석\n<group> lovel=65\n<region> sample=s/B2.wav key=b2' : '')
const r = parseSfz(t)
ok('앞손질: #include · #define · 음 이름 키 · 빈칸 낀 샘플 이름', r.length === 2 && r[0].sample === 'Tenor Sax A2.wav' && r[0].key === 45 && r[0].hivel === 64 && r[1].key === 47 && r[1].lovel === 65, JSON.stringify(r))
ok('악기 표: 다섯 · 흉내 렌더 표시(오르간 셋) · CC0 문장', Object.keys(F.INST).join() === 'tsax,accord,dorgan,rorgan,porgan' && ['dorgan', 'rorgan', 'porgan'].every((k) => F.INST[k].emu && F.INST[k].trustKey) && !F.INST.tsax.emu && !F.INST.accord.emu && /CC0 1\.0/.test(F.TERMS))
ok('층 크기 띠: 아래 층이 1.1 dB 크면 −5.1 dB(4 dB 아래로) · 이미 6 dB 작으면 그대로 · 층 하나는 없음', (() => { const a = F.layerTarget({ 0: -5.6, 1: -6.7 }, 2), b = F.layerTarget({ 0: -12, 1: -6 }, 2); return Math.abs(a[0] - -5.1) < 1e-9 && b[0] === 0 && F.bandOf(1, 0) === null })(), JSON.stringify(F.layerTarget({ 0: -5.6, 1: -6.7 }, 2)))
console.log(`${pass} pass · ${fail} fail`); if (fail) process.exit(1)
