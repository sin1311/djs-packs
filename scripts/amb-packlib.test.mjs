// 녹음 팩 v3 ⓐ-3 팩 공장 순수 함수 시험: node scripts/amb-packlib.test.mjs
import * as P from './amb-packlib.mjs'
let pass = 0, fail = 0; const ok = (n, c, x = '') => { c ? pass++ : fail++; console.log((c ? 'PASS ' : 'FAIL ') + n + (x !== '' ? '  → ' + x : '')) }
const SR = 48000, rnd = (s) => () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296 - 0.5 }
const noise = (sec, g = 0.1, seed = 1) => { const r = rnd(seed), x = new Float32Array(sec * SR); for (let i = 0; i < x.length; i++) x[i] = r() * 2 * g; return x }
const tone = (sec, f, g = 0.3) => Float32Array.from({ length: sec * SR }, (_, i) => g * Math.sin((2 * Math.PI * f * i) / SR))
/* 상태 */
const a = P.stats([tone(1, 1000)], SR, 0, SR), b = P.stats([tone(1, 8000)], SR, 0, SR), n1 = noise(1), st = P.stats([n1, n1.map((v) => -v)], SR, 0, SR), st2 = P.stats([n1, n1], SR, 0, SR)
ok('상태: 1 kHz 소리 중심 ≈ 1 kHz · 8 kHz 는 높은 띠 · 크기 · 좌우 상관(같음 1 · 반전 −1) · 모노는 상관 없음', Math.abs(a.centroid_hz - 1000) < 120 && b.b3_db[2] > -1 && Math.abs(a.rms_db - (20 * Math.log10(0.3 / Math.SQRT2))) < 0.3 && st.lr_corr < -0.99 && st2.lr_corr > 0.99 && a.lr_corr === null, JSON.stringify(a))
/* 사건 밀도 · 골 */
const clicks = new Float32Array(4 * SR).fill(0.001); for (let t = 0.25; t < 4; t += 0.5) for (let i = 0; i < 480; i++) clicks[Math.round(t * SR) + i] = 0.5
const e = P.env10(clicks, SR)
ok('사건 밀도: 0.5초마다 딸깍 → 초당 2 · 조용한 바닥은 0', Math.abs(P.eventsPerSec(e, 0, e.length) - 2) < 0.3 && P.eventsPerSec(P.env10(noise(2, 0.05), SR), 0, 200) < 1, P.eventsPerSec(e, 0, e.length))
const wav = Float32Array.from({ length: 10 * SR }, (_, i) => (0.05 + 0.45 * (0.5 + 0.5 * Math.sin((2 * Math.PI * i) / (4 * SR)))) * Math.sin(i * 0.37))
const tr = P.troughNear(P.env10(wav, SR), SR, 5 * SR, 2) / SR
ok('골 찾기: 4초 주기 파도 꼴에서 5초 근처 가장 조용한 곳 = 7초(±2초 안 · 사인 골 3 · 7초)', Math.abs(tr - 7) < 0.15 || Math.abs(tr - 3) < 0.15, tr)
/* 창 점수 · 고르기 */
ok('창 점수: 말소리 · 음악 창 하나라도 · 그 종류 50 % 미만 · 넘침 · 무음이면 못 씀 · 중간 크기에 가까울수록 높음', P.winScore({ own: 0.9, speech: 0, music: 0, peak_db: -6, rms_db: -30 }, -30).ok && !P.winScore({ own: 0.9, speech: 0.02, music: 0, peak_db: -6, rms_db: -30 }, -30).ok && !P.winScore({ own: 0.4, speech: 0, music: 0, peak_db: -6, rms_db: -30 }, -30).ok && !P.winScore({ own: 0.9, speech: 0, music: 0, peak_db: -0.1, rms_db: -30 }, -30).ok && P.winScore({ own: 0.9, speech: 0, music: 0, peak_db: -6, rms_db: -30 }, -30).score > P.winScore({ own: 0.9, speech: 0, music: 0, peak_db: -6, rms_db: -42 }, -30).score)
const W = Array.from({ length: 20 }, (_, k) => ({ i: k * 8 * SR, ok: k !== 3, score: k === 3 ? 9 : 1 - k / 100 }))
const pk = P.pickSegments(W, 16 * SR, SR, 64)
ok('구간 고르기: 예산 64초 = 16초 구간 4개 · 못 쓰는 창 안 고름 · 서로 1.5 구간 이상 떨어짐 · 시간 순', pk.length === 4 && !pk.some((w) => w.i === 3 * 8 * SR) && pk.every((w, j) => !j || w.i - pk[j - 1].i >= 24 * SR), pk.map((w) => w.i / SR).join(','))
const al = P.allocate([{ grade: 'A', availSec: 500 }, { grade: 'B', availSec: 500 }, { grade: 'B', availSec: 20 }], 120)
ok('예산 나누기: A 는 B 의 두 배 무게 · 쓸 수 있는 길이를 넘지 않고 남는 몫은 다른 원본에 · 합 = 120', al[2] <= 20 && al[0] > al[1] && al.reduce((x, y) => x + y, 0) === 120, al.join(','))
/* 이웃 표 · 조각 */
const S = (rms, cen) => ({ rms_db: rms, centroid_hz: cen, b3_db: [-10, -3, -8], lr_corr: 0.3, bal_db: 0, events_per_s: 1 })
const segs = [{ t0: 0, len: 16, src: 'a', state: { s: S(-30, 2000), e: S(-30, 2000) } }, { t0: 16, len: 16, src: 'a', state: { s: S(-31, 2100), e: S(-31, 2100) } }, { t0: 32, len: 16, src: 'b', state: { s: S(-12, 6000), e: S(-12, 6000) } }]
const nt = P.neighborTable(segs)
ok('이웃 표: 크기 · 밝기가 비슷한 구간끼리 먼저 · 자기 자신 없음 · 최소 2개(먼 것도 비용과 함께)', nt[0][0][0] === 1 && nt[0].every(([j]) => j !== 0) && nt[2].length === 2 && P.joinCost(S(-30, 2000), S(-30, 2000)) === 0 && P.joinCost(S(-30, 2000), S(-12, 6000)) > P.JOIN_OK, JSON.stringify(nt))
const gr = P.grainsFrom(segs)
ok('지금 엔진용 조각: 16개까지 · 2.6초 · 구간 경계를 넘지 않음 · 구간마다 고르게', gr.length === 16 && gr.every((g) => { const s = segs[g.seg]; return g.len === 2.6 && g.t0 >= s.t0 && g.t0 + g.len <= s.t0 + s.len + 1e-6 }) && (() => { const c = [0, 1, 2].map((i) => gr.filter((g) => g.seg === i).length); return Math.max(...c) - Math.min(...c) <= 1 })(), gr.length)
/* 대역 · 스펙트럼 거리 · 격자 */
const wn = noise(2, 0.2, 7), lp = new Float32Array(wn.length); { let y = 0; for (let i = 0; i < wn.length; i++) { y += 0.15 * (wn[i] - y); lp[i] = y } }
const spW = P.avgSpec(wn, 0, wn.length), spL = P.avgSpec(lp, 0, lp.length)
ok('대역 · 거리: 흰 잡음 대역 24 kHz 근처 · 같은 소리 거리 0 · 저역 통과는 거리 큼', P.bandwidth(spW, SR) >= 23000 && P.lsd(spW, spW, SR) === 0 && P.lsd(spW, spL, SR) > 6, P.bandwidth(spW, SR) + ' / ' + P.lsd(spW, spL, SR))
/* 대역 끊긴 원본(16.5 kHz MP3) + 위를 잡음으로 채운 사본 → 원본 대역 안에서만 재면 거리 작음 */
const cut = P.avgSpec(lp, 0, lp.length), fill = Float64Array.from(cut, (v, k) => (k * SR / 2048 > 16500 ? v + 1e-6 : v)), cut2 = Float64Array.from(cut, (v, k) => (k * SR / 2048 > 16500 ? 0 : v)), fill2 = Float64Array.from(cut2, (v, k) => (k * SR / 2048 > 16500 ? 1e-5 : v))
ok('대역 끊긴 원본: 빈 띠의 잡음 채움은 원본 대역 −1 kHz 까지만 재면 거리 0 · 18 kHz 까지 재면 큼 · 위 끝은 4 ~ 18 kHz', P.lsd(cut2, fill2, SR, 2048, 2000, P.lsdTop(16500)) === 0 && P.lsd(cut2, fill2, SR) > 3 && P.lsdTop(24000) === 18000 && P.lsdTop(16500) === 15500 && P.lsdTop(3000) === 4000, P.lsd(cut2, fill2, SR) + ' / ' + P.lsd(cut, fill, SR))
ok('창 점수: 조용히 녹음한 원본(가운데 −62 dB)도 쓸 수 있음 · 그 원본 가운데보다 24 dB 넘게 작은 창은 무음', P.winScore({ own: 0.9, speech: 0, music: 0, peak_db: -40, rms_db: -62 }, -62).ok && !P.winScore({ own: 0.9, speech: 0, music: 0, peak_db: -40, rms_db: -90 }, -62).ok && !P.winScore({ own: 0.9, speech: 0, music: 0, peak_db: -10, rms_db: -55 }, -30).ok)
const g = P.gridChoose([{ kbps: 64, lsd_db: 2.1, bw_hz: 12000 }, { kbps: 96, lsd_db: 1.0, bw_hz: 20000 }, { kbps: 128, lsd_db: 0.5, bw_hz: 20000 }, { kbps: 160, lsd_db: 0.3, bw_hz: 20000 }], 20000)
ok('격자 고르기(두 단): 기본 = 1.2 dB 안 + 대역 유지 중 가장 낮은 96 · 고품질 = 0.6 dB 안 128 · 다 못 넘으면 가장 높은 것', g.std === 96 && g.hq === 128 && P.gridChoose([{ kbps: 32, lsd_db: 3, bw_hz: 8000 }, { kbps: 48, lsd_db: 2, bw_hz: 9000 }], 20000).std === 48, JSON.stringify(g))
/* 권리 근거 · 검사 */
const nps = P.rightsBasis({ license: 'pd', provider: 'nps_gov', license_url: 'https://www.nps.gov/yell/learn/photosmultimedia/soundlibrary.htm', title: 'Dawn Chorus', creator: 'NPS/Neal Herbert' })
ok('권리 근거: CC0 · PDM 공식 주소 · NPS 는 미국 정부 저작물 + "National Park Service" 크레딧 · BY 는 크레딧 필수 · 모르는 것 · NC 는 null', P.rightsBasis({ license: 'cc0' }).basis === 'cc0' && P.rightsBasis({ license: 'pdm' }).license_url.includes('publicdomain/mark') && nps.basis === 'us-gov-pd' && nps.credit_requested === 'National Park Service' && P.rightsBasis({ license: 'by', license_version: '4.0', license_url: 'https://creativecommons.org/licenses/by/4.0/', title: 't', creator: 'c', landing: 'l' }).credit_required && P.rightsBasis({ license: 'by-nc' }) === null && P.rightsBasis({ license: 'pd', provider: 'internet_archive', license_url: 'x' }) === null)
const src = (id, basis = 'cc0') => ({ id, basis, orig_sha256: 'a'.repeat(64) })
const M = { format: 'djs-amb/2', kinds: { stream: { file: 'stream.ogg', sha256: 'b'.repeat(64), channels: 2, grains: [{ t0: 0, len: 2.6 }], segments: [{ src: 'x', len: 16 }], play: { file: 'stream.play.ogg', sha256: 'c'.repeat(64), sec: 16, segs: [{ i: 0, t0: 0, len: 16 }] }, sources: [src('x')] } } }
const bad = JSON.parse(JSON.stringify(M)); bad.kinds.stream.sources[0].basis = 'by'
const bad2 = JSON.parse(JSON.stringify(M)); bad2.kinds.stream.segments[0].src = 'y'
ok('매니페스트 v2 검사: 통과 · BY 인데 크레딧 없음 · 구간 출처가 출처 목록에 없음 · 형식 v1 · 모르는 종류 → 거절', P.checkPack(M, ['stream']).ok && !P.checkPack(bad).ok && !P.checkPack(bad2).ok && !P.checkPack({ ...M, format: 'djs-amb/1' }).ok && !P.checkPack(M, ['rain']).ok, P.checkPack(M).bad.join())
{ const lp = 'https://commons.wikimedia.org/wiki/File:Computer_keyboard.ogg', pa = P.rightsBasis({ license: 'pdm', title: 'Computer keyboard', creator: 'russiandoll', landing: lp, human: { rights_ok: true, basis: 'pd-author', orig_url: 'http://www.pdsounds.org/sounds/computer_keyboard', transferred_by: 'Fæ' } }), pn = P.rightsBasis({ license: 'pdm', landing: 'https://archive.org/details/x', human: { rights_ok: true, basis: 'pd-author' } }), pm = JSON.parse(JSON.stringify(M)); pm.kinds.stream.sources[0].basis = 'pd-author'
  ok('권리 근거 작성자 포기(12-08): 위키미디어 원본 페이지 + 사람 기록 basis pd-author 면 pd-author · 원본 페이지가 근거 주소 · 권리 상태 문구(CC0 · PDM 아님 — 챗지피티 6) · 자발 크레딧(원래 pdsounds 주소 · 옮긴 이) · 위키미디어 아니면 PDM 그대로 · 매니페스트 검사 통과', pa.basis === 'pd-author' && pa.license_url === lp && !pa.credit_required && /Not CC0 1\.0 and not Public Domain Mark/.test(pa.rights_note) && /pdsounds\.org\/sounds\/computer_keyboard/.test(pa.credit_text) && /transferred by Fæ/.test(pa.credit_text) && pn.basis === 'pdm' && P.checkPack(pm, ['stream']).ok, JSON.stringify(pa)) }
{ const sg = Array.from({ length: 8 }, (_, i) => ({ t0: i * 16, len: 16, src: i < 6 ? 'a' : 'b', own: i === 2 ? 1 : 0.8 })), nbt = Object.fromEntries(sg.map((_, i) => [i, [[(i + 1) % 8, 0.5], [(i + 7) % 8, 2]]])), pk = P.playSubset(sg, nbt), b3 = JSON.parse(JSON.stringify(M)), b4 = JSON.parse(JSON.stringify(M)); b3.kinds.stream.play.segs[0].i = 5; delete b4.kinds.stream.play
  const sh = Array.from({ length: 4 }, (_, i) => ({ t0: i * 16, len: 16, src: 'c' + i, own: 0.8 })), sm = [...sg.slice(0, 2), { t0: 200, len: 20, src: 'b', own: 0.9 }]
  const st = (r) => ({ rms_db: r, centroid_hz: 1000, b3_db: [0, 0, 0], lr_corr: 0.5, bal_db: 0, events_per_s: 1 }), sf = [0, 6, 100, 106, 200].map((r, i) => ({ t0: i * 16, len: 16, src: 'f', own: i === 3 ? 1 : i === 4 ? 0.9 : 0.5, state: { s: st(r), e: st(r) } }))
  const pn = P.playNeighbors(sf, [1, 3, 4], { 0: [[1, 0.1]], 1: [[0, 0.1]] })
  ok('재생 묶음 이웃(12-05 외부 답 2 정해 둔 전환 길): 묶음 구간(1 · 3 · 4)은 묶음 안에서만 다시 잰 이웃(좋은 이음이 없으면 가장 가까운 둘 — 묶음 밖 0 · 2 안 나옴) · 묶음 밖 구간(0)은 예전 그대로', [1, 3, 4].every((i) => pn[i].length === 2 && pn[i].every(([j]) => [1, 3, 4].includes(j) && j !== i)) && JSON.stringify(pn[0]) === '[[1,0.1]]', JSON.stringify(pn[1]))
  ok('재생 묶음 바닥형 상한(12-05 외부 답 1 — 이음 2.0 은 사건형 1.5 엔 나쁨 · 바닥형 2.5 엔 좋음): 상한 2.5 = 이음 좋은 짝(2 · 3) · 1.5 = 좋은 짝이 없어 기계 귀로(3 · 4) · 실제 상태(state)가 있으면 이음 값을 바로 잼', P.playSubset(sf, {}, 32, { ok: 2.5 }).join() === '2,3' && P.playSubset(sf, {}, 32, { ok: 1.5 }).join() === '3,4' && P.JOIN_FLOOR === 2.5 && P.FLOOR_KINDS.includes('stream') && !P.FLOOR_KINDS.includes('typing'), P.playSubset(sf, {}, 32, { ok: 2.5 }).join() + ' / ' + P.playSubset(sf, {}, 32, { ok: 1.5 }).join())
  ok('재생 묶음(ⓐ-4 · 12-05 외부 답 1 이음 먼저): 예산 64초 = 16초 구간 4개 · 기계 귀 가장 높은 구간(2)부터 · 가장 긴 원본(a 96초) 하나에서만(b 안 섞음) · 시간 순 · 예산보다 짧으면 그 원본 전부 · 32초 넘는 원본이 없으면 예전처럼 섞음 · 원본 길이 같으면 기계 귀 평균 높은 쪽 · 묶음 없거나 구간 번호가 틀리면 검사 거절', pk.length === 4 && pk.includes(2) && pk.every((i) => i < 6) && P.playSrc(sg) === 'a' && P.playSubset(sh, {}).join() === '0,1,2,3' && P.playSrc(sh) === null && P.playSrc(sm) === 'a' && P.playSubset(sm, {}).join() === '0,1' && pk.every((v, j) => !j || v > pk[j - 1]) && P.playSubset(sg.slice(0, 3), nbt).join() === '0,1,2' && !P.checkPack(b3).ok && !P.checkPack(b4).ok, pk.join()) }
ok('설정: 근접 = 키보드 · 종이 · 찻잔(모노) · 파도 · 천둥은 골에서 · 구간 8 ~ 25초 · 예산 120 / 240 · 팩 안 −26 LUFS · −2 dBTP', P.NEAR.join() === 'typing,paper,cups' && P.EVENTY.includes('waves') && Object.values(P.SEG).every((s) => s >= 8 && s <= 25) && P.BUDGET.target === 120 && P.PACK_LUFS === -26 && P.PACK_TP === -2)
/* 12-06 띄엄띄엄 오는 사건(천둥) · 종류다움(앱 귀 비교 8 곡 3 — 천둥 재생 묶음이 "Rain and Thunder" 의 비 구간뿐) */
{ const base = { own: 0.6, speech: 0, music: 0, peak_db: -12 }, rain = P.winScore({ ...base, rms_db: -40 }, -40), boom = P.winScore({ ...base, rms_db: -28 }, -40), rainS = P.winScore({ ...base, rms_db: -40 }, -40, { sparse: true }), boomS = P.winScore({ ...base, rms_db: -28 }, -40, { sparse: true }), quietS = P.winScore({ ...base, rms_db: -64 }, -40, { sparse: true })
  ok('사건 종류(천둥): 예전 점수는 천둥 든 창(가운데 +12 dB)이 비만 든 창보다 낮음 → sparse 면 높음(+1) · 아주 작은 창은 감점 −2 상한 · 다른 종류는 그대로 · SPARSE = 천둥', boom.score < rain.score && boomS.score > rainS.score && boomS.score === 1.6 && quietS.score === -1.4 && P.SPARSE.join() === 'thunder', [rain.score, boom.score, rainS.score, boomS.score, quietS.score].join(' · ')) }
{ const sg = [3020, 3159, 2949, 104, 357, 240, 721, 189].map((c, i) => ({ t0: i * 20, len: [22.3, 19.6, 18.5, 19, 22.9, 19.3, 18.8, 23.8][i], src: i < 3 ? 'bsb-2719' : 'o' + i, own: [0.585, 0.512, 0.561, 0.561, 0.585, 0.659, 0.732, 0.951][i], c }))
  const nbt = Object.fromEntries(sg.map((_, i) => [i, sg.map((__, j) => [j, i === j ? 9 : 1]).filter(([j]) => j !== i)])), allow = sg.map((s, i) => i).filter((i) => P.charOk('thunder', sg[i]))
  const old = P.playSubset(sg, nbt, P.PLAY_SEC), now = P.playSubset(sg, nbt, P.PLAY_SEC, { allow })
  ok('종류다움(안전망): 천둥 창 무게중심 1500 Hz 넘으면 재생 묶음에서 뺌(가짜 값 — 높은 소리만 든 창 셋을 꾸밈) · 그 창 셋이 가장 긴 원본이면 예전엔 그것만 → 이제 나머지 구간만 · 다른 종류 · 무게중심 모름은 통과', old.join() === '0,1,2' && now.length > 0 && now.every((i) => i >= 3) && allow.join() === '3,4,5,6,7' && P.charOk('rain', { c: 5000 }) && P.charOk('thunder', {}), `예전 ${old.join()} → ${now.join()}`) }
console.log(`\n${pass} PASS / ${fail} FAIL`); process.exit(fail ? 1 : 0)
