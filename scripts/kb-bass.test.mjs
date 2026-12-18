// 일렉 베이스 공장(kb-bass) 순수 부분 시험: node scripts/kb-bass.test.mjs
import * as K from './kb-bass.mjs'
let pass = 0, fail = 0; const ok = (n, c, x = '') => { c ? pass++ : fail++; console.log((c ? 'PASS ' : 'FAIL ') + n + (x !== '' ? '  → ' + x : '')) }
const sfz = `<control>
default_path=
//==== 주석
<group>
lokey=44
hikey=46
pitch_keycenter=45
seq_length=2
<region>
sample=sustain\\a2_pp_rr1.wav
hivel=40
seq_position=1
<region> sample=sustain\\a2_pp_rr2.wav hivel=40 seq_position=2
<region>
sample=sustain\\a2_ff_rr1.wav
lovel=41
seq_position=1
<group>
pitch_keycenter=81
<region>
sample=scrape\\scrape_1_rr1.wav
hirand=0.250`
const R = K.parseSfz(sfz)
ok('SFZ: 영역 넷 · 그룹 물려받기(키 중심) · 역슬래시 → 빗금 · 한 줄 여러 값', R.length === 4 && R[0].key === 45 && R[3].key === 81 && R[1].sample === 'sustain/a2_pp_rr2.wav' && R[1].seq === 2 && R[1].hivel === 40, JSON.stringify(R[1]))
const L = K.layerRr(R.filter((r) => r.sample.startsWith('sustain/')))
ok('층 = lovel 순위 · rr = seq 순위', L.layers === 2 && L.regs.map((r) => r.layer + ':' + r.rr).join(',') === '0:0,0:1,1:0', L.regs.map((r) => r.layer + ':' + r.rr).join(','))
ok('뿌리음: 한 옥타브 아래로 울리는 악기 · 잰 소수 · 너무 멀면 키 그대로', K.rootOf(45, 33.1).root === 33.1 && K.rootOf(45, 33.1).oct === -12 && K.rootOf(45, 45.02).how === 'det' && K.rootOf(45, 39).how === 'key-far' && K.rootOf(45, null).how === 'key')
ok('악기 표: 두 악기 · 고정 커밋 40자 · CC0 문장 · 라운드 로빈 상한', Object.keys(K.INST).length === 2 && Object.values(K.INST).every((d) => /^[0-9a-f]{40}$/.test(d.commit) && /^sfzinstruments\/karoryfer\./.test(d.repo)) && K.CC0 === 'CC0 1.0 Universal' && K.MAX_RR === 3)
const c = [new Float32Array(48000 * 5), new Float32Array(48000 * 5)]; for (let i = 4800; i < c[0].length; i++) { c[0][i] = c[1][i] = Math.sin(i / 20) * 0.5 }
const t = K.trim(c, 3)
ok('다듬기: 앞 무음 잘림 · 길이 상한 3초 · 끝 0', t[0].length === 48000 * 3 && Math.abs(t[0][0]) < 0.5 && t[0][t[0].length - 1] === 0 && Math.abs(t[0][200]) > 0.01)
console.log(`${pass} pass · ${fail} fail`); if (fail) process.exit(1)
