// 녹음 팩 v3 ⓐ-3 팩 공장 순수 함수(시험 scripts/amb-packlib.test.mjs). 앱 저장소 docs/research/SCENE_REAL_SYNTH_1204.md 8-3 T6 · T7 · T9 · T10 · 8-7 G3 · G6 · G7 · P4 · P7.
//  창 상태(크기 · 스펙트럼 중심 · 3대역 · 좌우 상관 · 좌우 균형 · 사건 밀도) · 골 찾기(파도 · 사건형 — 가장 조용한 곳에서 자름) · 구간 고르기 · 이웃 표(이어 붙여도 되는 다음 구간)
//  · 지금 엔진용 조각(2.6초 · 종류마다 16개까지) · 비트레이트 격자 고르기 · 권리 근거(CC0 · PDM · 미국 정부 저작물 · CC BY 크레딧)
export const NEAR = ['typing', 'paper', 'cups'] /* T7: 근접 소리는 모노(가짜 넓히기 금지) */
export const EVENTY = ['waves', 'thunder', 'fire', 'typing', 'paper', 'cups'] /* T9: 사건 · 주기가 있는 바닥은 골에서 자름 */
export const SEG = { waves: 20, thunder: 20, rain: 16, wind: 16, city: 16, birds: 16, stream: 16, fire: 16, insects: 16, typing: 12, paper: 12, cups: 12 } /* 구간 길이(초) — T9 두 답(8 ~ 25초) · 엔진이 이 안에서 3 · 8 · 16초로 잘라 귀 비교 */
export const BUDGET = { target: 120, max: 240 } /* T10: 종류마다 통과 원본에서 120초 목표 · 240초 상한(팩 크기) */
export const TARGET_DB = { waves: -20.2, rain: -27.1, wind: -22.6, city: -19.6, birds: -18.5, stream: -19.7, fire: -28.1, cups: -21.2, insects: -21.4, paper: -16.9, typing: -31, thunder: -24 } /* 앱 scripts/amb-pick.mjs 의 곡 속 자리(400 ms 창 95 %) — 팩 안은 −26 LUFS 로 맞추고 이 자리까지는 매니페스트 play_gain_db 로(곡 속 크기는 ⓐ-5 에서 다시) · 천둥은 새(HEURISTIC) */
export const PACK_LUFS = -26, PACK_TP = -2 /* G7 팩 안 기준 */
export const GRAIN = 2.6, GRAINS_MAX = 16 /* 지금 엔진(wdsp GR · lib.rs Gr — 2.4초 창 · 구역 root = 16 × 종류 + 번호) */

const db = (p) => 10 * Math.log10(p + 1e-20)
/* 실수 FFT 크기(2의 거듭제곱) */
const PLANS = new Map()
function plan(N) { if (PLANS.has(N)) return PLANS.get(N); const rev = new Uint32Array(N), lg = Math.log2(N); for (let i = 0; i < N; i++) { let r = 0; for (let b = 0; b < lg; b++) r |= ((i >> b) & 1) << (lg - 1 - b); rev[i] = r }
  const cs = new Float64Array(N / 2), sn = new Float64Array(N / 2); for (let i = 0; i < N / 2; i++) { cs[i] = Math.cos((-2 * Math.PI * i) / N); sn[i] = Math.sin((-2 * Math.PI * i) / N) }
  const hann = Float64Array.from({ length: N }, (_, i) => 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / N)), p = { N, rev, cs, sn, hann, re: new Float64Array(N), im: new Float64Array(N) }; PLANS.set(N, p); return p }
export function powSpec(x, o, N, out) { const P = plan(N), re = P.re, im = P.im; for (let i = 0; i < N; i++) { re[P.rev[i]] = (x[o + i] || 0) * P.hann[i]; im[P.rev[i]] = 0 }
  for (let s = 2; s <= N; s <<= 1) { const h = s >> 1, st = N / s; for (let i = 0; i < N; i += s) for (let j = 0; j < h; j++) { const wr = P.cs[j * st], wi = P.sn[j * st], a = i + j, b = a + h, tr = re[b] * wr - im[b] * wi, ti = re[b] * wi + im[b] * wr; re[b] = re[a] - tr; im[b] = im[a] - ti; re[a] += tr; im[a] += ti } }
  for (let k = 0; k <= N / 2; k++) out[k] += re[k] * re[k] + im[k] * im[k] }
/* 긴 구간 평균 파워 스펙트럼(2048 · 홉 1024) */
export function avgSpec(x, i0, n, N = 2048) { const out = new Float64Array(N / 2 + 1); let f = 0; for (let o = i0; o + N <= i0 + n; o += N >> 1) { powSpec(x, o, N, out); f++ } if (!f && n > 0) { powSpec(x, i0, N, out); f = 1 } for (let k = 0; k < out.length; k++) out[k] /= Math.max(1, f); return out }
export const mono = (ch) => { if (ch.length === 1) return ch[0]; const n = ch[0].length, y = new Float32Array(n); for (let i = 0; i < n; i++) y[i] = 0.5 * (ch[0][i] + ch[1][i]); return y }
/* 10 ms 크기 곡선(dB) */
export function env10(x, sr) { const w = Math.round(sr / 100), n = Math.floor(x.length / w), e = new Float32Array(n); for (let k = 0; k < n; k++) { let s = 0; for (let i = k * w; i < (k + 1) * w; i++) s += x[i] * x[i]; e[k] = db(s / w) } return e }
/* 사건 밀도: 10 ms 크기가 앞 50 ms 최솟값보다 6 dB 넘게 오르면 사건 · 100 ms 안 다시 안 셈 → 초당 */
export function eventsPerSec(e, k0, k1) { let n = 0, last = -1e9; for (let k = Math.max(5, k0); k < k1; k++) { let m = Infinity; for (let j = k - 5; j < k; j++) m = Math.min(m, e[j]); if (e[k] - m > 6 && e[k] > -70 && k - last >= 10) { n++; last = k } } return +(n / Math.max(0.01, (k1 - k0) / 100)).toFixed(2) }
/* 구간 상태: 크기 · 꼭대기 · 스펙트럼 중심 · 3대역(250 Hz · 4 kHz 경계) · 좌우 상관 · 좌우 균형 · 사건 밀도 */
export function stats(ch, sr, i0, n, e = null) {
  const x = mono(ch).subarray(i0, i0 + n); let s = 0, pk = 0; for (const v of x) { s += v * v; pk = Math.max(pk, Math.abs(v)) }
  const N = n >= 2048 ? 2048 : 512, sp = avgSpec(x, 0, x.length, N), bin = sr / N; let tot = 0, cen = 0; const b3 = [0, 0, 0]
  for (let k = 1; k < sp.length; k++) { const f = k * bin; tot += sp[k]; cen += sp[k] * f; b3[f < 250 ? 0 : f < 4000 ? 1 : 2] += sp[k] }
  let corr = null, bal = 0; if (ch.length === 2) { const L = ch[0].subarray(i0, i0 + n), R = ch[1].subarray(i0, i0 + n); let sxy = 0, sxx = 0, syy = 0; for (let i = 0; i < L.length; i++) { sxy += L[i] * R[i]; sxx += L[i] * L[i]; syy += R[i] * R[i] } corr = +(sxy / Math.sqrt(sxx * syy + 1e-30)).toFixed(3); bal = +(db(sxx) - db(syy)).toFixed(2) }
  const ee = e || env10(x, sr), k0 = e ? Math.floor(i0 / (sr / 100)) : 0, k1 = e ? Math.floor((i0 + n) / (sr / 100)) : ee.length
  return { rms_db: +db(s / Math.max(1, n)).toFixed(2), peak_db: +(20 * Math.log10(pk + 1e-20)).toFixed(2), centroid_hz: Math.round(cen / (tot + 1e-30)), b3_db: b3.map((v) => +db(v / (tot + 1e-30)).toFixed(2)), lr_corr: corr, bal_db: bal, events_per_s: eventsPerSec(ee, k0, k1) }
}
/* 골 찾기: 표본 i 근처(±r 초)에서 10 ms 크기가 가장 낮은 곳 */
export function troughNear(e, sr, i, r) { const k = Math.round(i / (sr / 100)), R = Math.round(r * 100); let best = k, bv = Infinity; for (let j = Math.max(0, k - R); j <= Math.min(e.length - 1, k + R); j++) if (e[j] < bv) { bv = e[j]; best = j } return best * Math.round(sr / 100) }
/* 창 점수(높을수록 좋음): 기계 귀 그 종류 − 말소리 · 음악 · 원본 중간 크기에서 먼 정도 · 꼭대기 넘침. 말소리 · 음악 창이 하나라도 있거나 그 종류 50 % 미만이면 못 씀 */
/* 12-06 띄엄띄엄 오는 사건 종류(SPARSE): 사건(천둥 우르릉)이 든 창은 원본 가운데 크기보다 큼 — 예전처럼 "가운데에서 먼 만큼 감점"이면 사건 사이 조용한 비 구간만 뽑힘
   (앱 귀 비교 8 곡 3: 사용자 "천둥이 아니라 비소리" → 팩 amb3(f837ed82) 천둥 재생 묶음 = 빅사운드뱅크 2719 "Rain and Thunder" 의 천둥 사이 구간 셋 · 60초 중 크게 친 초(초 크기 > 가운데 + 6 dB) 1 · 초 크기 폭(90 − 10번째 백분위) 10.4 dB → 이 판 뒤 58e64ee3: 65초 중 12 · 19.4 dB)
   → SPARSE 는 가운데보다 큰 창에 더함(12 dB 당 +1 · 최대 +1) · 작은 창은 예전처럼 감점(최대 −2) */
export const SPARSE = ['thunder']
export function winScore(w, medDb, { sparse = false } = {}) { const ok = w.speech === 0 && w.music === 0 && w.own >= 0.5 && w.peak_db < -0.5 && w.rms_db > medDb - 24 && w.rms_db > -90; /* 무음 = 그 원본 가운데 크기보다 24 dB 아래(절대 −60 이면 조용히 녹음한 좋은 원본이 통째로 빠짐 — 12-05 시냇물 A · 피크 −40 dBFS) */ const lv = sparse ? Math.max(-2, Math.min(1, (w.rms_db - medDb) / 12)) : -Math.abs(w.rms_db - medDb) / 12; return { ok, score: +(w.own + lv - (w.peak_db > -3 ? 0.2 : 0)).toFixed(4) } }
/* 12-06 종류다움 점검(KIND_CHAR — 재생 묶음에 들어갈 구간의 창 무게중심 상한 Hz · 안전망): 천둥은 낮은 우르릉이 힘의 대부분 — 고친 판의 천둥 창 전체 무게중심 117 ~ 474 Hz · 높은 소리(비 · 빗방울)만 든 창을 막음
   (주의: 예전 매니페스트의 2949 ~ 3159 Hz 는 구간 끝 0.5초만 잰 값 — 예전 묶음도 파일 전체로는 가운데 406 Hz 라 이 점검만으로는 안 걸렸을 것 · 진짜 고침은 위 SPARSE)
   → 상한 1500 Hz 를 넘는 구간은 재생 묶음에서 뺌(팩 전체 구간 · 고품질 파일엔 남음) · 넘지 않는 구간이 하나도 없으면 예전대로 다 씀 + 보고에 경고 */
export const KIND_CHAR = { thunder: { cen: 1500 } }
export const charOk = (kind, seg) => { const c = KIND_CHAR[kind]; return !c || seg.c == null || seg.c <= c.cen }
/* 구간 고르기: 점수 높은 순 · 겹치지 않게 · 서로 반 구간 이상 떨어지게 · 예산(초)까지 → 시간 순 */
export function pickSegments(wins, segN, sr, budgetSec) { const out = [], need = Math.max(1, Math.floor((budgetSec * sr) / segN))
  for (const w of [...wins].filter((x) => x.ok).sort((a, b) => b.score - a.score || a.i - b.i)) { if (out.length >= need) break; if (out.every((p) => Math.abs(p.i - w.i) >= segN * 1.5)) out.push(w) }
  return out.sort((a, b) => a.i - b.i) }
/* 원본마다 예산 나누기: 등급 A = 2 · B = 1 무게 · 쓸 수 있는 창 길이를 넘지 않게 · 남는 몫은 다른 원본에 */
export function allocate(srcs, total) { const w = srcs.map((s) => (s.grade === 'A' ? 2 : 1)), cap = srcs.map((s) => s.availSec), out = srcs.map(() => 0); let left = total, live = srcs.map((_, i) => i).filter((i) => cap[i] > 0)
  for (let it = 0; it < 6 && left > 0.5 && live.length; it++) { const W = live.reduce((a, i) => a + w[i], 0); let used = 0; for (const i of live) { const g = Math.min(cap[i] - out[i], (left * w[i]) / W); out[i] += g; used += g } left -= used; live = live.filter((i) => cap[i] - out[i] > 0.5) }
  return out.map((v) => Math.round(v)) }
/* 이어 붙임 비용(앞 구간 끝 0.5초 → 다음 구간 시작 0.5초) · 이웃 표 */
export function joinCost(a, b) { const c = Math.abs(a.rms_db - b.rms_db) / 3 + Math.abs(Math.log2((a.centroid_hz + 1) / (b.centroid_hz + 1))) * 2 + a.b3_db.reduce((s, v, i) => s + Math.abs(v - b.b3_db[i]), 0) / 12 + (a.lr_corr != null && b.lr_corr != null ? Math.abs(a.lr_corr - b.lr_corr) * 2 : 0) + Math.abs(a.bal_db - b.bal_db) / 3 + Math.abs(a.events_per_s - b.events_per_s) / 4; return +c.toFixed(3) }
export const JOIN_OK = 1.5 /* HEURISTIC — ⓐ-4 귀 비교(이음 A/B)로 다시 */
export function neighborTable(segs, { max = 8, min = 2 } = {}) { const t = {}
  segs.forEach((a, i) => { const c = segs.map((b, j) => [j, i === j ? Infinity : joinCost(a.state.e, b.state.s)]).filter(([, v]) => v < Infinity).sort((p, q) => p[1] - q[1] || p[0] - q[0]); const good = c.filter(([, v]) => v <= JOIN_OK); t[i] = (good.length >= min ? good : c.slice(0, min)).slice(0, max).map(([j, v]) => [j, v]) })
  return t }
/* ⓐ-4 재생 묶음(앱이 받는 파일): 종류마다 구간 일부만 약 64초(HEURISTIC — 저사양 메모리: 48 kHz 스테레오 16비트 64초 = 약 12 MB · 전부 받으면 종류당 30 MB 넘음)
   12-05 외부 검토 제미나이 답(앱 docs/research/review/AMB_SUBSET_TRADEOFF_ANSWER_GEMINI_1205.md · 판정 SCENE_REAL_SYNTH 8-15): 원본 다양성보다 이음이 먼저(다른 녹음 사이 이음은 룸톤 · 음색이 튐 — 실측 키보드 원본 넷 섞으면 구간 여섯 중 셋이 좋은 이음 0)
   → 가장 긴 원본 하나에서만 고름(같으면 기계 귀 평균 · 이름 순) · 그 원본이 PLAY_ONE_MIN 초보다 짧으면 예전처럼 섞음(새 원본 +2)
   고르기(결정적): 기계 귀 점수가 가장 높은 구간에서 시작 → 이미 고른 구간과 이음 좋음(JOIN_OK 안 · 양쪽 방향)마다 +0.5 · 기계 귀 점수 → 가장 높은 것(같으면 앞 번호) · 합이 예산에 닿으면 멈춤 · 시간 순 */
export const PLAY_SEC = 64, PLAY_ONE_MIN = 32 /* HEURISTIC — 한 원본이 이만큼 있으면 섞지 않음(구간 12 ~ 20초 두 개 이상) */
export function playSrc(segs, min = PLAY_ONE_MIN) { const by = {}; segs.forEach((s) => { const k = String(s.src); (by[k] = by[k] || { t: 0, o: 0, n: 0 }); by[k].t += s.len; by[k].o += s.own || 0; by[k].n++ })
  const best = Object.entries(by).sort((a, b) => b[1].t - a[1].t || b[1].o / b[1].n - a[1].o / a[1].n || (a[0] < b[0] ? -1 : 1))[0]; return best && best[1].t >= min - 1e-6 ? best[0] : null }
export const JOIN_FLOOR = 2.5, FLOOR_KINDS = ['stream', 'insects', 'rain', 'waves', 'wind', 'city'] /* 12-05 외부 답 1: 바닥형(층 둘 · 교차 2 ~ 4초)은 이음 상한을 2.0 ~ 2.5 로 넓혀도 됨(경험칙) · 사건형은 1.5 그대로 */
/* 고르기(결정적 · 12-05 이음 먼저 판): 원본 하나의 구간이 16개 이하면 모든 묶음을 따져 ① 묶음 안에 좋은 이음(상한 ok · 양쪽 방향)이 있는 구간 비율 ② 길이(예산까지) ③ 덜 넘침 ④ 좋은 이음 수 ⑤ 기계 귀 합 순 · 길이는 min(예산, 32초) 이상 · 예산 + 가장 긴 구간 이하
   (16개 넘으면 예전 탐욕 — 기계 귀 높은 구간부터 · 이음 좋은 짝 +0.5 · 섞을 땐 새 원본 +2) */
export function playSubset(segs, nb, budget = PLAY_SEC, { ok = JOIN_OK, allow = null } = {}) { const al = allow && allow.length ? allow : segs.map((s, i) => i), one = playSrc(al.map((i) => segs[i])), pool = al.filter((i) => one == null || String(segs[i].src) === one) /* 12-06 allow = 종류다움을 넘은 구간 번호만(번호는 전체 구간 번호 그대로) */, tot = pool.reduce((a, i) => a + segs[i].len, 0); if (tot <= budget + 1e-6) return pool
  const jc = (a, b) => (segs[a].state && segs[b].state ? joinCost(segs[a].state.e, segs[b].state.s) : ((nb[a] || []).find(([j]) => j === b) || [0, Infinity])[1]), good = (a, b) => jc(a, b) <= ok || jc(b, a) <= ok
  if (pool.length <= 16) { const lo = Math.min(budget, PLAY_ONE_MIN), hi = budget + Math.max(...pool.map((i) => segs[i].len)), n = pool.length; let best = null, bs = null
    for (let mask = 1; mask < (1 << n); mask++) { const ids = pool.filter((_, k) => (mask >> k) & 1), t = ids.reduce((a, i) => a + segs[i].len, 0); if (t < lo - 1e-6 || t > hi + 1e-6) continue
      let cov = 0, links = 0, own = 0; for (const i of ids) { let c = 0; for (const j of ids) if (j !== i && good(i, j)) c++; if (c) cov++; links += c; own += segs[i].own || 0 }
      const sc = [cov / ids.length, Math.min(t, budget), -t, links, own]; let better = !bs; if (bs) for (let q = 0; q < sc.length; q++) { if (sc[q] > bs[q] + 1e-9) { better = true; break } if (sc[q] < bs[q] - 1e-9) break }
      if (better) { best = ids; bs = sc } }
    if (best) return best }
  const ch = []; let best = pool[0]; for (const i of pool) if ((segs[i].own || 0) > (segs[best].own || 0)) best = i; ch.push(best); let sum = segs[best].len
  while (sum < budget && ch.length < pool.length) { let bj = -1, bsc = -Infinity; for (const j of pool) { if (ch.includes(j)) continue; const sc = (one != null || ch.some((c) => segs[c].src === segs[j].src) ? 0 : 2) + 0.5 * ch.filter((c) => good(c, j) || good(j, c)).length + (segs[j].own || 0); if (sc > bsc) { bsc = sc; bj = j } } ch.push(bj); sum += segs[bj].len }
  return ch.sort((a, b) => a - b) }
/* 12-05 재생 묶음 이웃(외부 답 2 "좋은 이음이 없는 구간은 아무 데로가 아니라 정해 둔 전환 길로"): 앱 엔진은 묶음 안 이웃만 씀(ambbank segMask — 묶음 밖은 버림)
   → 묶음 구간의 이웃 = 묶음 안에서만 다시 잰 표(좋은 이음 · 없으면 가장 가까운 둘) · 묶음 밖 구간은 예전 표 그대로 · 번호는 전체 구간 번호 */
export function playNeighbors(segs, pIdx, nb) { const out = { ...nb }, t = neighborTable(pIdx.map((i) => segs[i])); for (const [a, l] of Object.entries(t)) out[pIdx[+a]] = l.map(([b, v]) => [pIdx[b], v]); return out }
/* 지금 엔진용 조각: 구간 안에서만(경계를 넘지 않게) · 구간마다 고르게 돌아가며 · 16개까지 */
export function grainsFrom(segs, { len = GRAIN, max = GRAINS_MAX } = {}) { const out = [], per = segs.map((s) => Math.max(0, Math.floor((s.len - 0.2) / len))); let r = 0
  while (out.length < max && per.some((p, i) => p > r)) { segs.forEach((s, i) => { if (out.length < max && per[i] > r) { const n = per[i], off = ((s.len - n * len) / 2) + r * len; out.push({ t0: +(s.t0 + off).toFixed(4), len, seg: i, src: s.src }) } }); r++ }
  return out.sort((a, b) => a.t0 - b.t0) }
/* 실제 대역: 4 ~ 8 kHz 평균보다 50 dB 안쪽인 가장 높은 500 Hz 띠(장부와 같은 정의) */
export function bandwidth(sp, sr, N = 2048) { const bin = sr / N, band = (f0, f1) => { let s = 0, c = 0; for (let k = Math.ceil(f0 / bin); k <= Math.min(sp.length - 1, Math.floor(f1 / bin)); k++) { s += sp[k]; c++ } return c ? s / c : 0 }
  const ref = db(band(4000, 8000)); let bw = 0; for (let f = 500; f + 500 <= sr / 2; f += 500) if (db(band(f, f + 500)) > ref - 50) bw = f + 500; return bw }
/* 긴 구간 평균 스펙트럼 거리(dB · 2 ~ 18 kHz) — 정렬이 필요 없음(Opus 지연 무관) · 원본 꼭대기보다 70 dB 아래는 바닥으로 묶음(빈 띠의 잡음 채움이 거리를 부풀리지 않게) */
export function lsd(spA, spB, sr, N = 2048, f0 = 2000, f1 = 18000) { const bin = sr / N, k0 = Math.ceil(f0 / bin), k1 = Math.min(spA.length - 1, Math.floor(f1 / bin)); let top = -Infinity; for (let k = k0; k <= k1; k++) top = Math.max(top, db(spA[k])); const fl = top - 70; let s = 0, c = 0; for (let k = k0; k <= k1; k++) { const d = Math.max(fl, db(spA[k])) - Math.max(fl, db(spB[k])); s += d * d; c++ } return +Math.sqrt(s / Math.max(1, c)).toFixed(3) }
/* 거리 재는 위 끝 = 18 kHz 와 원본 대역 −1 kHz 중 낮은 쪽(원본이 16.5 kHz 에서 끊긴 MP3 면 Opus 가 빈 곳을 잡음으로 채워 거리가 20 dB 로 부풂 — 12-05) */
export const lsdTop = (origBw) => Math.max(4000, Math.min(18000, origBw - 1000))
/* 격자 고르기(T6 VBR 두 단): 기본 = 스펙트럼 거리 1.2 dB 안 + 대역 유지(원본 · 16 kHz 중 낮은 쪽 −500 Hz) 중 가장 낮은 비트레이트 / 고품질 = 0.6 dB 안 + 18 kHz 유지 — HEURISTIC · 귀 비교 7 로 확정 */
export function gridChoose(rows, origBw) { const s = [...rows].sort((a, b) => a.kbps - b.kbps), top = s[s.length - 1]
  const std = s.find((r) => r.lsd_db <= 1.2 && r.bw_hz >= Math.min(origBw, 16000) - 500) || top, hq = s.find((r) => r.kbps >= std.kbps && r.lsd_db <= 0.6 && r.bw_hz >= Math.min(origBw, 18000) - 500) || top
  return { std: std.kbps, hq: Math.max(hq.kbps, std.kbps) } }
/* 권리 근거(P7): 장부 줄 → 근거 종류 · 공식 주소 · 크레딧 */
export function rightsBasis(r) { const l = String(r.license || '').toLowerCase(), mod = '잘라냄 · 20 Hz 고역 통과 · 크기 맞춤 · Opus 로 다시 인코딩(djs-packs scripts/amb-pack.mjs)'
  if (/^cc0/.test(l)) return { basis: 'cc0', license_url: 'https://creativecommons.org/publicdomain/zero/1.0/', credit_required: false, modified: mod }
  if (/^pdm/.test(l) && r.human && r.human.rights_ok && r.human.basis === 'pd-author' && /^https:\/\/commons\.wikimedia\.org\/wiki\/File:/.test(String(r.landing || ''))) { const h = r.human; return { basis: 'pd-author', license_url: r.landing, credit_required: false, rights_note: 'Author-declared public-domain dedication under the PDSounds.org submission policy, with fallback permission to use for any purpose without conditions, as recorded on the Wikimedia Commons file page. Not CC0 1.0 and not Public Domain Mark 1.0.', credit_requested: 'voluntary', credit_text: `${r.title} — ${r.creator}${h.orig_url ? ' — original ' + h.orig_url : ''} — Wikimedia Commons ${r.landing}${h.transferred_by ? ' (transferred by ' + h.transferred_by + ')' : ''}`, modified: mod } } /* 12-08 위키미디어 "Public domain" 틀 중 작성자 본인 포기(PD-author · pdsounds.org 옮김) — PDM 공식 주소를 달면 틀린 표시라 원본 페이지(포기 문구 · 대체 허락이 적힘)를 근거로 */
  if (/^pdm/.test(l)) return { basis: 'pdm', license_url: 'https://creativecommons.org/publicdomain/mark/1.0/', credit_required: false, modified: mod }
  if (/^pd/.test(l) && /nps/.test(String(r.provider || '')) && /^https:\/\/www\.nps\.gov\//.test(String(r.license_url || ''))) return { basis: 'us-gov-pd', license_url: r.license_url, credit_required: false, credit_requested: 'National Park Service', credit_text: `${r.title} — National Park Service (${r.creator})`, modified: mod }
  if (/^(cc-)?by(-[\d.]+)?$/.test(l) && /creativecommons\.org\/licenses\/by\//.test(String(r.license_url || ''))) return { basis: 'by', license_url: r.license_url, credit_required: true, credit_text: `"${r.title}" — ${r.creator} — CC BY ${r.license_version || ''} — ${r.landing} — ${mod}`.replace(/\s+—\s+—/g, ' —'), modified: mod }
  return null }
/* 매니페스트 v2 검사(앱 src/audio/ambbank.js checkAmbManifest 와 같은 규칙 — 고치면 둘 다) */
export function checkPack(m, kinds) { const bad = []
  if (!m || m.format !== 'djs-amb/2') bad.push('형식')
  for (const [k, o] of Object.entries((m && m.kinds) || {})) {
    if (kinds && !kinds.includes(k)) bad.push('종류 ' + k)
    if (!o.file || !/^[0-9a-f]{64}$/.test(o.sha256 || '')) bad.push(k + ' 파일')
    if (!(o.grains || []).length || o.grains.length > GRAINS_MAX) bad.push(k + ' 조각 수')
    for (const g of o.grains || []) if (!(g.len >= 2.45)) bad.push(k + ' 조각 길이')
    if (![1, 2].includes(o.channels)) bad.push(k + ' 채널')
    if (!(o.sources || []).length) bad.push(k + ' 출처 없음')
    for (const s of o.sources || []) { if (!['cc0', 'pdm', 'pd-author', 'us-gov-pd', 'by'].includes(s.basis)) bad.push(k + ' 권리 근거 ' + s.id); if (s.basis === 'by' && !s.credit_text) bad.push(k + ' BY 크레딧 ' + s.id); if (!/^[0-9a-f]{64}$/.test(s.orig_sha256 || '')) bad.push(k + ' 원본 sha ' + s.id) }
    const ids = new Set((o.sources || []).map((s) => s.id)); for (const g of o.segments || []) if (!ids.has(g.src)) bad.push(k + ' 구간 출처 ' + g.src)
    { const pl = o.play, S = o.segments || []; if (!pl || !pl.file || !/^[0-9a-f]{64}$/.test(pl.sha256 || '') || !(pl.segs || []).length || pl.segs.length > 16) bad.push(k + ' 재생 묶음'); else { let t = 0; for (const q of pl.segs) { if (!S[q.i] || Math.abs(S[q.i].len - q.len) > 0.011 || Math.abs(q.t0 - t) > 0.011) bad.push(k + ' 재생 구간 ' + q.i); t += q.len } if (!(pl.sec >= t - 0.02)) bad.push(k + ' 재생 길이') } } /* ⓐ-4 재생 묶음: 구간 번호가 있고 · 길이 같음 · 이어 붙인 자리 그대로 · 16개 이하(앱 은행 구역 = 16 × 종류 + 번호) */
  }
  return { ok: !bad.length, bad } }
