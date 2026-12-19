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
ok('악기 표: 열(kb-inst 넷 · kb-inst2 넷 · kb-inst3 둘) · 고정 커밋 40자 · Karoryfer 저장소 · 거름(타악 빼기 · 콘덴서 마이크만)', Object.keys(K.INST).length === 10 && Object.keys(K.INST).filter((k) => K.packOf(k) === 'kb-inst2').join() === 'bsax,mbarco,bcstac,wtuba' && Object.keys(K.INST).filter((k) => K.packOf(k) === 'kb-inst3').join() === 'bsaxst,wtubas' && Object.values(K.INST).every((d) => /^[0-9a-f]{40}$/.test(d.commit) && /^sfzinstruments\/karoryfer/.test(d.repo) && d.maxRr >= 1) && K.INST.mbass.skip.test('perc1.wav') && K.INST.asax.keep.test('a2_f_rr1_cnd.wav') && !K.INST.asax.keep.test('a2_f_rr1_dnm.wav'))
ok('이름 2부: 활 down · up · 세기 + 번호(mp3 · mf_2) · 튜바 짧은 음 · 바리톤 거름(지속음 p · f 만 — 0.5 초 스타카토 · 닫힌 · 열린 음 빼기)', P('a0_vl3_up.wav') === '{"key":21,"dyn":3,"rr":1}' && P('A1_mf_2.wav') === '{"key":33,"dyn":4,"rr":1}' && P('Eb2_mp3.wav') === '{"key":39,"dyn":3,"rr":2}' && K.INST.wtuba.keep.test('a0_s_vl1_rr2_cnd.wav') && !K.INST.wtuba.keep.test('a0_ss_vl1_rr2_cnd.wav') && !K.INST.wtuba.keep.test('a0_s_vl1_rr2_dyn.wav') && K.INST.bsax.keep.test('a1_looped_f.wav') && K.INST.bsax.keep.test('c2_looped_p.wav') && !K.INST.bsax.keep.test('a1_vl4_rr3.wav') && !K.INST.bsax.keep.test('a1_close_rr1.wav') && P('c2_looped_p.wav') === '{"key":36,"dyn":2,"rr":0}')
ok('이름 3부: 튜바 지속음(세기 꼬리표 없음 → 한 층) · 바리톤 스타카토 vl 만', P('gb1_sus_cnd.wav') === '{"key":30,"dyn":4,"rr":0}' && K.INST.wtubas.keep.test('gb1_sus_cnd.wav') && !K.INST.wtubas.keep.test('gb1_sus_dyn.wav') && K.INST.bsaxst.keep.test('f3_vl4_rr1.wav') && !K.INST.bsaxst.keep.test('f3_looped_f.wav'), P('gb1_sus_cnd.wav'))
console.log(`${pass} pass · ${fail} fail`); if (fail) process.exit(1)
