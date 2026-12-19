// 목관 · 금관 팩 공장(mis-winds) 순수 부분 시험: node scripts/mis-winds.test.mjs
import * as W from './mis-winds.mjs'
let pass = 0, fail = 0; const ok = (n, c, x = '') => { c ? pass++ : fail++; console.log((c ? 'PASS ' : 'FAIL ') + n + (x !== '' ? '  → ' + x : '')) }
const P = (f) => JSON.stringify(W.parseName(f))
ok('이름: 옛 반음계(주법 · 세기 · 범위)', P('sound files/MIS/Woodwinds/flute/Flute.vib.mf.B3B4.aiff') === '{"head":"Flute","style":"vib","dyn":"mf","lo":59,"hi":71}', P('Flute.vib.mf.B3B4.aiff'))
ok('이름: 한 음 스테레오 · 주법 없음', P('MIS Pitches - 2014/Woodwinds/Oboe/Oboe.ff.Ab4.stereo.aif') === '{"head":"Oboe","style":"","dyn":"ff","lo":68,"hi":68}')
ok('이름: 빈칸 낀 범위 · NoVib = 비브라토 없음 · nonvib 도', W.parseName('TenorTrombone.mf.%20E2B2.aiff').lo === 40 && W.parseName('AltoSax.NoVib.ff.C4B4.aiff').style === 'nonvib' && W.parseName('Flute.nonvib.pp.B3B4.aiff').style === 'nonvib' && W.parseName('AltoSax.Vib.pp.Db3B3.aiff').style === 'vib')
ok('이름: 음 아닌 파일은 버림', W.parseName('BbClar.ambient.silence.aiff') === null)
ok('악기 고르기: 클라리넷 옛 · 한 음 머리 둘 · 플루트는 비브라토만', W.fits(W.parseName('BbClar.pp.D3B3.aiff'), W.INST.clar) && W.fits(W.parseName('BbClarinet.ff.A3.stereo.aif'), W.INST.clar) && W.fits(W.parseName('Flute.vib.ff.A4.stereo.aif'), W.INST.iflute) && !W.fits(W.parseName('Flute.nonvib.ff.A4.stereo.aif'), W.INST.iflute) && !W.fits(W.parseName('Oboe.ff.A4.stereo.aif'), W.INST.clar))
ok('악기 표: 여덟 · 상한 3 ~ 3.5 초', Object.keys(W.INST).join() === 'iflute,oboe,clar,bassoon,isax,horn,tbone,ituba' && Object.values(W.INST).every((d) => d.cap >= 3 && d.cap <= 3.5))
ok('겹친 빗금 하나로(https:// 는 그대로)', W.slash1('https://x/sound files/MIS Pitches - 2014/Woodwinds/Bb Clarinet//BbClarinet.ff.E3.stereo.aif') === 'https://x/sound files/MIS Pitches - 2014/Woodwinds/Bb Clarinet/BbClarinet.ff.E3.stereo.aif')
ok('층 크기 띠: pp 가 ff 보다 42 dB 작으면 +24 · mf 가 26 dB 작으면 +17 · 2 dB 작으면 −2(최소 4 dB 차) · 띠 안이면 0', (() => { const t = W.layerTarget({ 0: -66, 1: -50, 2: -24 }), u = W.layerTarget({ 0: -38, 1: -26, 2: -24 }); return t[0] === 24 && t[1] === 17 && u[0] === 0 && u[1] === -2 })(), JSON.stringify(W.layerTarget({ 0: -66, 1: -50, 2: -24 })))
{ const SR = 48000, n = SR * 3, L = new Float32Array(n), R = new Float32Array(n); L[100] = R[100] = 0.9 /* 딸깍 */; for (let i = SR; i < n; i++) L[i] = R[i] = 0.3 * Math.sin(i * 0.05)
  const c = W.trimOn([L, R], 0, n, 1.5), dead = new Float32Array(n); dead[100] = 0.9
  ok('음 시작: 앞 딸깍 소리를 건너 실제 음(1 초)부터 · 이어지지 않는 조각은 버림', c && c[0].length === Math.round(1.5 * SR) && c[0].findIndex((v) => Math.abs(v) > 0.05) < 0.1 * SR && c[0].findIndex((v) => Math.abs(v) > 0.05) > 0 && W.trimOn([dead, dead], 0, n, 1.5) === null) }
console.log(`${pass} pass · ${fail} fail`); if (fail) process.exit(1)
