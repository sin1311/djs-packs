// 앱 저장소 sin1311/- src/ai/yamnet.js 그대로 복사(12-04 · 녹음 팩 v3 ⓐ-2 장부 기계 귀 — 전처리가 앱과 같아야 해서 · 고치면 둘 다)
/* 24장 V8-1 소리 사건 읽기 — YAMNet(tensorflow/models research/audioset/yamnet · Apache-2.0 · 원문 docs/quality/LICENSES_AUDIO.md).
   영상 원래 소리(16 kHz 모노 — VideoBrief 가 이미 만듦) → 로그 멜 조각(96 프레임 × 64 띠) → ONNX(djs-packs yamnet-prep 이 TF 원본에서 변환) → 0.48초마다 521가지 점수.
   전처리는 TF 원본 features.py 와 같게: 창 25 ms(400) · 홉 10 ms(160) · FFT 512 · 주기형 한 창 · 크기 스펙트럼 · HTK 멜 64띠(125 ~ 7500 Hz, DC 0) ·
   log(멜 + 0.001) · 조각 0.96초(96) · 홉 0.48초(48) · 짧으면 0 으로 채움(pad_waveform). 같은지는 기준값(yamnet-ref.json — TF 가 만든 값)으로 unit153 이 확인.
   소리는 기기 밖으로 안 나가요. 모델 15 MB(동의 없이 받는 크기 아래 · 캐시). 순수 함수 + run 주입(시험에서 바꿔 끼움). */
export const YP = { sr: 16000, win: 400, hop: 160, nfft: 512, mel: 64, fmin: 125, fmax: 7500, logOff: 0.001, pw: 96, ph: 48, patchSec: 0.96, hopSec: 0.48 }
const MIN = Math.round((0.96 + 0.025 - 0.010) * 16000), PHOP = Math.round(0.48 * 16000) /* 15600 · 7680 */
/* TF pad_waveform: 최소 한 조각 + 남는 건 조각 홉의 정수배로 0 채움 */
export function padWave(x) { const n = Math.max(x.length, MIN), hops = Math.ceil((n - MIN) / PHOP), tot = MIN + hops * PHOP; if (tot === x.length) return x; const y = new Float32Array(tot); y.set(x); return y }
const hz2mel = (f) => 1127 * Math.log(1 + f / 700)
/* tf.signal.linear_to_mel_weight_matrix(64, 257, 16000, 125, 7500) — [257][64], 첫 줄(DC) 0 */
export function melMatrix({ bins = YP.nfft / 2 + 1, mel = YP.mel, sr = YP.sr, fmin = YP.fmin, fmax = YP.fmax } = {}) {
  const nyq = sr / 2, M = new Float32Array(bins * mel), lo = hz2mel(fmin), hi = hz2mel(fmax), edge = (i) => lo + ((hi - lo) * i) / (mel + 1)
  for (let k = 1; k < bins; k++) { const sm = hz2mel((nyq * k) / (bins - 1))
    for (let m = 0; m < mel; m++) { const a = edge(m), c = edge(m + 1), b = edge(m + 2), w = Math.min((sm - a) / (c - a), (b - sm) / (b - c)); M[k * mel + m] = w > 0 ? w : 0 } }
  return M
}
/* 실수 FFT 512(반복형 기수 2) — 크기 257 */
function fftPlan(N) { const rev = new Uint32Array(N), lg = Math.log2(N); for (let i = 0; i < N; i++) { let r = 0; for (let b = 0; b < lg; b++) r |= ((i >> b) & 1) << (lg - 1 - b); rev[i] = r } const cs = new Float64Array(N / 2), sn = new Float64Array(N / 2); for (let i = 0; i < N / 2; i++) { cs[i] = Math.cos((-2 * Math.PI * i) / N); sn[i] = Math.sin((-2 * Math.PI * i) / N) } return { N, rev, cs, sn } }
function magSpec(fr, P, re, im, out) { const N = P.N; for (let i = 0; i < N; i++) { re[P.rev[i]] = i < fr.length ? fr[i] : 0; im[P.rev[i]] = 0 }
  for (let s = 2; s <= N; s <<= 1) { const h = s >> 1, st = N / s; for (let i = 0; i < N; i += s) for (let j = 0; j < h; j++) { const wr = P.cs[j * st], wi = P.sn[j * st], a = i + j, b = a + h, tr = re[b] * wr - im[b] * wi, ti = re[b] * wi + im[b] * wr; re[b] = re[a] - tr; im[b] = im[a] - ti; re[a] += tr; im[a] += ti } }
  for (let k = 0; k <= N / 2; k++) out[k] = Math.hypot(re[k], im[k]) }
let PLAN = null, MEL = null, HANN = null
/* 소리(이미 0 채움) → 로그 멜 [프레임][64] (Float32Array · 프레임 수) */
export function logMel(x) {
  if (!PLAN) { PLAN = fftPlan(YP.nfft); MEL = melMatrix(); HANN = Float64Array.from({ length: YP.win }, (_, i) => 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / YP.win)) }
  const F = x.length < YP.win ? 0 : 1 + Math.floor((x.length - YP.win) / YP.hop), B = YP.nfft / 2 + 1, out = new Float32Array(F * YP.mel), fr = new Float64Array(YP.win), re = new Float64Array(YP.nfft), im = new Float64Array(YP.nfft), mag = new Float64Array(B)
  for (let f = 0; f < F; f++) { const o = f * YP.hop; for (let i = 0; i < YP.win; i++) fr[i] = x[o + i] * HANN[i]; magSpec(fr, PLAN, re, im, mag)
    for (let m = 0; m < YP.mel; m++) { let s = 0; for (let k = 1; k < B; k++) s += mag[k] * MEL[k * YP.mel + m]; out[f * YP.mel + m] = Math.log(s + YP.logOff) } }
  return { lm: out, frames: F }
}
/* 로그 멜 → 조각 [N][96][64] (tf.signal.frame 96 · 48) */
export function patchesOf({ lm, frames }) { const N = frames < YP.pw ? 0 : 1 + Math.floor((frames - YP.pw) / YP.ph), D = YP.pw * YP.mel, P = new Float32Array(N * D); for (let n = 0; n < N; n++) P.set(lm.subarray(n * YP.ph * YP.mel, n * YP.ph * YP.mel + D), n * D); return { data: P, n: N } }
/* 16 kHz 모노 → 조각들 (한 번에) */
export function wavePatches(x16) { return patchesOf(logMel(padWave(x16))) }
/* 실행: run(data, n) → { scores: Float32Array(n × 521) } — 64조각씩 나눠 돌려 메모리 아낌. 결과 frames[i] = { t(조각 가운데 초), p(Float32Array 521) } */
export async function readSounds(x16, run, { batch = 64, classes = 521 } = {}) {
  const P = wavePatches(x16), D = YP.pw * YP.mel, frames = []
  for (let s = 0; s < P.n; s += batch) { const n = Math.min(batch, P.n - s), r = await run(P.data.subarray(s * D, (s + n) * D), n); for (let i = 0; i < n; i++) frames.push({ t: Math.round(((s + i) * YP.hopSec + YP.patchSec / 2) * 100) / 100, p: r.scores.subarray(i * classes, (i + 1) * classes) }) }
  return frames
}
