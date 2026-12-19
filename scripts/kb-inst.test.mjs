// 녹음 악기 공장 2(kb-inst) 순수 부분 시험: node scripts/kb-inst.test.mjs
import * as K from './kb-inst.mjs'
let pass = 0, fail = 0; const ok = (n, c, x = '') => { c ? pass++ : fail++; console.log((c ? 'PASS ' : 'FAIL ') + n + (x !== '' ? '  → ' + x : '')) }
const P = (f) => JSON.stringify(K.parseName(f))
ok('이름: 기타(음 · 세기 · rr)', P('notes/db2_mf_rr3.wav') === '{"key":37,"dyn":4,"rr":2}', P('notes/db2_mf_rr3.wav'))
ok('이름: 콘트라베이스 vl 층', P('Samples/pizz/a0_vl4_rr2.wav') === '{"key":21,"dyn":4,"rr":1}', P('Samples/pizz/a0_vl4_rr2.wav'))
ok('이름: 색소폰 마이크 꼬리표 · bb 는 시 플랫', P('bb2_p_rr2_cnd.wav') === '{"key":46,"dyn":2,"rr":1}', P('bb2_p_rr2_cnd.wav'))
ok('이름: 첼로 대문자 · 활 방향 d = 0 · g = 1', K.parseName('Eb3_f_d.wav').rr === 0 && K.parseName('Gb2_mp_g.wav').rr === 1 && K.parseName('Gb2_mp_g.wav').key === 42)
ok('이름: 음이 아닌 파일(타악 소리)은 버림', K.parseName('perc_slap_1.wav') === null && K.parseName('a2_rr1.wav') === null)
const L = K.layersOf([{ dyn: 5 }, { dyn: 2 }, { dyn: 3 }, { dyn: 2 }])
ok('층 = 세기 순위', L.n === 3 && L.of(2) === 0 && L.of(3) === 1 && L.of(5) === 2)
ok('악기 표: 넷 · 고정 커밋 40자 · Karoryfer 저장소 · 거름(타악 빼기 · 콘덴서 마이크만)', Object.keys(K.INST).length === 4 && Object.values(K.INST).every((d) => /^[0-9a-f]{40}$/.test(d.commit) && /^sfzinstruments\/karoryfer/.test(d.repo) && d.maxRr >= 2) && K.INST.mbass.skip.test('perc1.wav') && K.INST.asax.keep.test('a2_f_rr1_cnd.wav') && !K.INST.asax.keep.test('a2_f_rr1_dnm.wav'))
console.log(`${pass} pass · ${fail} fail`); if (fail) process.exit(1)
