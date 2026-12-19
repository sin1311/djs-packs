/* 12-07 솔로 현 팩 공장(앱 FINAL_PLAN 6-2 ⓑ · SOUND_SCOPE_SYNTH_1204 5-3 "Iowa MIS 솔로 현").
   원본 = University of Iowa Musical Instrument Samples(MIS) 2012 현악(바이올린 · 비올라 · 첼로 · 더블베이스) — 무향실 · Earthworks QTC40 디카 트리 좌우 · 16/44.1 스테레오 반음계 파일.
   권리 근거 = MIS 첫 페이지 원문(12-07 web-probe 로 받아 확인): "Since 1997, these recordings have been freely available on this website and may be downloaded and used for any projects, without restrictions."
     → 공장이 그 페이지를 다시 받아 이 문장이 그대로 있는지 확인하고(없으면 멈춤) 페이지 sha256 을 매니페스트에 적어요.
   하는 일: 악기 페이지에서 ".stereo.aif" 링크 모으기 → 받기(원본 sha256 기록) → 음 나누기(크기 문턱 + 히스테리시스) → 음 이름 붙이기(파일 이름 범위 + YIN 확인)
     → 음마다 현 하나 고르기(그 음을 낼 수 있는 가장 높은 현 = 낮은 포지션 — 통상 운지) → 다듬기(앞 무음 · 길이 상한 · 끝 페이드) → Opus 스프라이트 + djs-pack/1 매니페스트.
   세기 = pp · mf · ff 세 층(레이어 0 · 1 · 2 — 녹음 크기 차를 그대로 둠: 악기 하나에 한 번만 정규화).
   실행: node scripts/mis-strings.mjs --out out/mis [--only violin] [--src 원본폴더 (받은 것 다시 씀)] [--local 폴더 (시험: 받지 않고 폴더의 aif 를 씀)] */
import { execFileSync, spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, writeFileSync, readFileSync, readdirSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { validatePack } from '../src/learn/core/license.js'

const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i > 0 ? process.argv[i + 1] : d }
const OUT = arg('out', 'out/mis'), SRC = arg('src', '.cache/mis-src'), LOCAL = arg('local', ''), ONLY = arg('only', ''), SR = 48000, KBPS = +arg('kbps', 80) /* 악기 하나 받는 크기를 줄이려 80 kbps 스테레오(현 · 무향실 — 귀로 다시 봄) */
const BASE = 'https://theremin.music.uiowa.edu/'
export const TERMS_URL = BASE + 'MIS.html'
export const TERMS = 'may be downloaded and used for any projects, without restrictions'
const NOTE = { C: 0, 'C#': 1, Db: 1, D: 2, 'D#': 3, Eb: 3, E: 4, F: 5, 'F#': 6, Gb: 6, G: 7, 'G#': 8, Ab: 8, A: 9, 'A#': 10, Bb: 10, B: 11 }
export const nm = (s) => { const m = /^([A-G](?:#|b)?)(-?\d)$/.exec(s); return m ? 12 * (+m[2] + 1) + NOTE[m[1]] : null }
/* 악기: 페이지 · 현(열린 현 MIDI) · 길이 상한(초 — 활 · 피치카토) */
export const INST = {
  violin: { page: 'MISviolin2012.html', notes: 'MIS-Pitches-2012/MISViolin2012.html', title: '바이올린', strings: { G: 55, D: 62, A: 69, E: 76 }, cap: { arco: 3.2, pizz: 1.4 } },
  viola: { page: 'MISviola2012.html', notes: 'MIS-Pitches-2012/MISViola2012.html', title: '비올라', strings: { C: 48, G: 55, D: 62, A: 69 }, cap: { arco: 3.2, pizz: 1.6 } },
  cello: { page: 'MIScello2012.html', notes: 'MIS-Pitches-2012/MISCello2012.html', title: '첼로', strings: { C: 36, G: 43, D: 50, A: 57 }, cap: { arco: 3.6, pizz: 2 } },
  dbass: { page: 'MISdoublebass2012.html', notes: 'MIS-Pitches-2012/MISDoubleBass2012.html', title: '더블베이스', strings: { C: 24, E: 28, A: 33, D: 38, G: 43 }, cap: { arco: 3.6, pizz: 2.4 } }, /* C 현 = C 확장(C1 ~ Eb1) */
}
/* 파일 이름 → { inst, art, dyn, str, lo, hi } — 두 가지 순서가 섞여 있어요(Violin.arco.ff.sulA.A4B4 · Viola.arco.sulA.ff.A4B4) */
export function parseName(file) {
  const b = file.split('/').pop().replace(/\.stereo\.aiff?$/i, ''), t = b.split('.')
  const art = t.find((x) => /^(arco|pizz)$/.test(x)), dyn = t.find((x) => /^(pp|mf|ff)$/.test(x)), sul = t.find((x) => /^sul[A-G]$/.test(x)), rg = t[t.length - 1]
  const m = /^([A-G](?:#|b)?-?\d)([A-G](?:#|b)?-?\d)?$/.exec(rg); if (!art || !dyn || !sul || !m) return null
  const lo = nm(m[1]), hi = m[2] ? nm(m[2]) : lo; if (lo == null || hi == null || hi < lo) return null
  return { art, dyn, str: sul.slice(3), lo, hi }
}
export const sha = (b) => createHash('sha256').update(b).digest('hex')
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
export async function get(url, as = 'buf') {
  for (let k = 0; k < 5; k++) {
    try { const r = await fetch(encodeURI(url), { headers: { 'user-agent': 'djs-packs-factory' } }); if (!r.ok) throw new Error('HTTP ' + r.status); const b = Buffer.from(await r.arrayBuffer()); return as === 'text' ? b.toString('utf8') : b }
    catch (e) { if (k === 4) throw new Error(url + ': ' + e.message); await sleep(2000 * 2 ** k) }
  }
}
export const links = (html) => [...html.matchAll(/href\s*=\s*"([^"]+)"/gi)].map((m) => new URL(m[1].replace(/&amp;/g, '&'), BASE).href.replace(/%20/g, ' '))

/* ---------------- 오디오 */
export function decode(file, srFix = 0) {
  const r = spawnSync('ffmpeg', ['-v', 'error', '-i', file, ...(srFix ? ['-af', `asetrate=${srFix},aresample=${SR}`] : []), '-ac', '2', '-ar', String(SR), '-f', 'f32le', '-'], { maxBuffer: 1 << 30 }) /* srFix = 머리글 표본율이 틀린 파일(비올라 반음계 — 96 kHz 소리에 44.1 kHz 머리글: 모든 음이 13.5 반음 낮게 · 2.18 배 길게)을 진짜 표본율로 다시 읽기 */
  if (r.status !== 0) throw new Error('ffmpeg 해독 실패: ' + file + ' ' + r.stderr)
  const b = r.stdout, f = new Float32Array(b.buffer, b.byteOffset, b.length / 4), n = f.length / 2, L = new Float32Array(n), R = new Float32Array(n)
  for (let i = 0; i < n; i++) { L[i] = f[2 * i]; R[i] = f[2 * i + 1] }
  return [L, R]
}
export function encodeOpus(chs, file) {
  const n = chs[0].length, o = new Float32Array(n * 2); for (let i = 0; i < n; i++) { o[2 * i] = chs[0][i]; o[2 * i + 1] = chs[1][i] }
  const r = spawnSync('ffmpeg', ['-v', 'error', '-y', '-f', 'f32le', '-ar', String(SR), '-ac', '2', '-i', '-', '-c:a', 'libopus', '-b:a', KBPS + 'k', '-vbr', 'on', '-compression_level', '10', '-application', 'audio', '-fflags', '+bitexact', '-flags:a', '+bitexact', file], { input: Buffer.from(o.buffer), maxBuffer: 1 << 26 })
  if (r.status !== 0) throw new Error('Opus 인코딩 실패: ' + r.stderr)
}
/* YIN(de Cheveigné & Kawahara 2002) — 한 창(가운데) */
export function yinAt(x, st, fmin = 28, fmax = 3600) {
  const W = 4096; if (st + W * 2 > x.length) st = Math.max(0, x.length - W * 2); if (x.length < W * 2) return 0
  const tmax = Math.min(W, Math.floor(SR / fmin)), tmin = Math.max(2, Math.floor(SR / fmax)), d = new Float64Array(tmax)
  for (let t = 1; t < tmax; t++) { let s = 0; for (let i = 0; i < W; i++) { const v = x[st + i] - x[st + i + t]; s += v * v } d[t] = s }
  let run = 0; const cm = new Float64Array(tmax); cm[0] = 1; for (let t = 1; t < tmax; t++) { run += d[t]; cm[t] = run ? (d[t] * t) / run : 1 }
  let tau = -1; for (let t = tmin; t < tmax - 1; t++) if (cm[t] < 0.15) { while (t + 1 < tmax && cm[t + 1] < cm[t]) t++; tau = t; break }
  if (tau < 0) { let b = tmin; for (let t = tmin; t < tmax; t++) if (cm[t] < cm[b]) b = t; if (cm[b] > 0.4) return 0; tau = b }
  const a = cm[tau - 1], b = cm[tau], c = cm[tau + 1] ?? b, den = a - 2 * b + c, fr = den ? (a - c) / (2 * den) : 0
  return SR / (tau + fr)
}
/* 음 나누기: 10 ms 창 RMS(dB · 두 채널 합) → 켜짐 = 파일 큰 값 −40 dB 위 · 꺼짐 = −52 dB 아래가 120 ms 이어짐 · 짧은 조각 버림.
   반환 = [{ s, e }] 표본 번호(켜짐 앞 20 ms · 꺼짐 뒤 그대로) */
export function segment(chs, { on = -40, off = -52, hold = 0.12, minLen = 0.12 } = {}) {
  const H = Math.round(SR * 0.01), n = chs[0].length, F = Math.floor(n / H), db = new Float64Array(F)
  for (let f = 0; f < F; f++) { let s = 0; for (let i = f * H; i < (f + 1) * H; i++) { const a = chs[0][i], b = chs[1][i]; s += a * a + b * b } db[f] = 10 * Math.log10(s / (2 * H) + 1e-20) }
  let top = -200; for (const v of db) if (v > top) top = v
  const fl = Float64Array.from(db).sort()[Math.floor(F * 0.1)], ON = Math.max(top + on, fl + 16), OFF = Math.max(top + off, fl + 8) /* 잡음 바닥(10 백분위) 위로 — 조용한 파일(mf 꼭대기 −28 dB)에서 꺼짐 문턱이 바닥 아래라 음이 붙던 것 */
  const segs = [], hf = Math.round(hold / 0.01); let st = -1, low = 0
  for (let f = 0; f < F; f++) {
    if (st < 0) { if (db[f] > ON) { st = f; low = 0 } continue }
    if (db[f] < OFF) { low++; if (low >= hf) { segs.push([st, f - low + 1]); st = -1 } } else low = 0
  }
  if (st >= 0) segs.push([st, F])
  return segs.filter(([a, b]) => (b - a) * 0.01 >= minLen).map(([a, b]) => ({ s: Math.max(0, a * H - Math.round(SR * 0.02)), e: Math.min(n, b * H) }))
}
/* 진단: 10 ms 창 dB 의 큰 값 · 10 · 50 · 90 백분위 */
function envStats(chs) { const H = 480, F = Math.floor(chs[0].length / H), d = []; for (let f = 0; f < F; f++) { let s = 0; for (let i = f * H; i < (f + 1) * H; i++) s += chs[0][i] * chs[0][i] + chs[1][i] * chs[1][i]; d.push(10 * Math.log10(s / (2 * H) + 1e-20)) } d.sort((a, b) => a - b); const q = (x) => +d[Math.floor(x * (d.length - 1))].toFixed(1); return { top: q(1), p10: q(0.1), p50: q(0.5), p90: q(0.9) } }
const toMidi = (f) => (f > 0 ? 69 + 12 * Math.log2(f / 440) : null)
/* 조각의 음높이: 시작 0.15 초 뒤 · 가운데 · 3/4 세 곳의 중앙값(활 시작 · 끝의 흔들림을 피함) */
export function segPitch(chs, g, pizz = false) {
  const mono = new Float32Array(g.e - g.s); for (let i = 0; i < mono.length; i++) mono[i] = chs[0][g.s + i] + chs[1][g.s + i]
  const L = mono.length, at = (pizz ? [Math.round(SR * 0.03), Math.round(SR * 0.08), Math.round(SR * 0.14)] : [Math.round(SR * 0.15), Math.round(L * 0.25), Math.round(L * 0.4), Math.round(L * 0.55), Math.round(L * 0.7), Math.round(L * 0.85)]) /* 활: 여섯 곳 중앙값(비브라토 · 활 바꿈 흔들림을 고르게) */ /* 피치카토는 빨리 사라져서 앞쪽 셋 */.map((x) => Math.min(Math.max(0, L - 8192), x))
  const ms = at.map((s) => toMidi(yinAt(mono, s))).filter((x) => x != null).sort((a, b) => a - b)
  return ms.length ? ms[Math.floor(ms.length / 2)] : null
}
/* 이름 붙이기: 조각 수 = 범위 음 수면 순서대로(YIN 이 ±0.6 반음 · 옥타브 오차 안에서 맞는지 확인) · 아니면 YIN 반올림으로(범위 안 · 같은 음은 긴 조각) */
export function label(segs, pitches, lo, hi) {
  const want = hi - lo + 1, near = (p, m) => p != null && [0, 12, -12, 19, 24].some((o) => Math.abs(p - o - m) < 0.6)
  if (segs.length === want) { const ok = segs.every((g, i) => pitches[i] == null || near(pitches[i], lo + i)); if (ok) return { how: 'order', notes: segs.map((g, i) => ({ ...g, midi: lo + i, det: pitches[i] != null && Math.abs(pitches[i] - lo - i) < 0.6 ? pitches[i] : null })) } } /* 옥타브 틀린 YIN 값은 센트 기록에 안 씀 */
  const best = new Map()
  segs.forEach((g, i) => { const p = pitches[i]; if (p == null) return; const m = Math.round(p); if (m < lo - 3 || m > hi + 3 || Math.abs(p - m) > 0.45) return; /* 파일 이름 범위가 실제와 조금 다른 것이 있음(예: sulG.C4B5 에 12음) → ± 3 반음 여유 */ const o = best.get(m); if (!o || g.e - g.s > o.e - o.s) best.set(m, { ...g, midi: m, det: p }) })
  return { how: 'yin', notes: [...best.values()].sort((a, b) => a.midi - b.midi) }
}
/* 음마다 현 고르기: 그 음을 낼 수 있는(열린 현 ≤ 음) 가장 높은 현 · 없으면 가장 낮은 현 */
export const pickString = (cands, strings) => cands.slice().sort((a, b) => (strings[b.str] ?? 0) - (strings[a.str] ?? 0))[0]
export function trim(chs, s, e, cap, fade = 0.08) {
  let pk = 0; for (let i = s; i < e; i++) pk = Math.max(pk, Math.abs(chs[0][i]), Math.abs(chs[1][i]))
  const th = pk * 0.01; let a = s; while (a < e && Math.abs(chs[0][a]) < th && Math.abs(chs[1][a]) < th) a++
  a = Math.max(s, a - Math.round(SR * 0.004)); const b = Math.min(e, a + Math.round(cap * SR)), f = Math.min(Math.round(fade * SR), b - a)
  return chs.map((x) => { const o = x.slice(a, b); for (let i = 0; i < f; i++) o[o.length - 1 - i] *= (i / f) ** 1.5; return o })
}

async function main() {
  if (existsSync(OUT)) rmSync(OUT, { recursive: true }); mkdirSync(OUT, { recursive: true }); mkdirSync(SRC, { recursive: true })
  let terms = { url: TERMS_URL, quote: TERMS, page_sha256: 'local-test' }
  if (!LOCAL) { const page = await get(TERMS_URL, 'text'); const txt = page.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' '); if (!txt.includes(TERMS)) throw new Error('MIS 사용 조건 문장이 페이지에 없어요 — 멈춤(사람이 원문 다시 확인)'); terms = { url: TERMS_URL, quote: 'Since 1997, these recordings have been freely available on this website and ' + TERMS + '.', page_sha256: sha(Buffer.from(page)), checked: new Date().toISOString().slice(0, 10) }; writeFileSync(join(SRC, 'MIS-terms.html'), page) /* 원문 페이지는 공장 기록(Actions 산출물)에만 — 가지에는 인용 문장 · sha256 만 */ }
  const instruments = {}, files = {}, sources = [], report = {}
  for (const [id, D] of Object.entries(INST)) {
    if (ONLY && !ONLY.split(',').includes(id)) continue
    let list
    if (LOCAL) list = readdirSync(join(LOCAL, id)).filter((f) => /\.stereo\.aiff?$/i.test(f)).map((f) => ({ url: 'file:' + f, local: join(LOCAL, id, f) }))
    else {
      const html = await get(BASE + D.page, 'text'), nh = D.notes ? await get(BASE + D.notes, 'text') : ''
      const one = [...new Set(links(nh).filter((u) => /\/MIS Pitches - 2014\/Strings\/[^/]+\/[^/]+\.stereo\.aiff?$/i.test(u)))].map((u) => ({ url: u, one: true })) /* ff 한 음씩 파일(Iowa 가 이미 자름 — 음 나누기 필요 없음) */
      const ffOne = new Set(one.map((x) => { const q = parseName(x.url); return q ? q.art : '' }))
      list = [...one, ...[...new Set(links(html).filter((u) => /\/MIS\/Strings\/[^/]+2012\/[^/]+\.stereo\.aiff?$/i.test(u)))].map((u) => ({ url: u })).filter((x) => { const q = parseName(x.url); return !(q && q.dyn === 'ff' && ffOne.has(q.art)) })] /* 반음계 파일은 pp · mf(ff 는 한 음씩 파일이 있으면 그것) */
    }
    const recs = { arco: {}, pizz: {} }; report[id] = { files: list.length, one: list.filter((x) => x.one).length, bad: [], how: {}, diag: [] }
    for (const L of list) {
      const p = parseName(L.url); if (!p) { report[id].bad.push('이름: ' + L.url.split('/').pop()); continue }
      let path = L.local
      if (!path) { path = join(SRC, id, L.url.split('/').pop()); if (!existsSync(path)) { mkdirSync(join(SRC, id), { recursive: true }); writeFileSync(path, await get(L.url)) } }
      const raw = readFileSync(path), so = p.art === 'pizz' ? { off: -50, hold: 0.08, minLen: 0.06 } : {}, pz = p.art === 'pizz'; sources.push({ url: L.url, sha256: sha(raw), bytes: raw.length })
      let chs = decode(path), segs = segment(chs, so), pit = segs.map((g) => segPitch(chs, g, pz))
      { const v = pit.filter((x) => x != null).sort((a, b) => a - b), med = v.length ? v[Math.floor(v.length / 2)] : null, sh = 12 * Math.log2(96000 / 44100)
        if (med != null && !L.one && Math.abs((p.lo + p.hi) / 2 - med - sh) < 3.5) { chs = decode(path, 96000); segs = segment(chs, so); pit = segs.map((g) => segPitch(chs, g, pz)); report[id].srFix = (report[id].srFix || 0) + 1 } } /* 가운데 음이 이름보다 13.5 반음(96/44.1) 낮으면 표본율 고침 */
      let lab
      if (L.one) { let b = -1; segs.forEach((g, i) => { if (b < 0 || g.e - g.s > segs[b].e - segs[b].s) b = i }); const pp = b >= 0 ? pit[b] : null, near = pp == null || [0, 12, -12, 19, 24].some((o) => Math.abs(pp - o - p.lo) < 0.6); if (!near) report[id].offName = (report[id].offName || 0) + 1; lab = { how: 'one', notes: b >= 0 ? [{ ...segs[b], midi: p.lo, det: pp != null && Math.abs(pp - p.lo) < 0.6 ? pp : null }] : [] } } /* 한 음씩 파일 = Iowa 가 자르고 이름 붙임 → 이름을 믿음(YIN 이 못 맞힌 수만 기록 · 재생 음높이는 앱 시험 unit247 이 다시 봄) */
      else lab = label(segs, pit, p.lo, p.hi)
      if (report[id].diag.length < 8 && !L.one && lab.notes.length < p.hi - p.lo + 1) report[id].diag.push({ f: L.url.split('/').pop(), sec: +(chs[0].length / SR).toFixed(1), ...envStats(chs), segs: segs.slice(0, 30).map((g, i) => [+(g.s / SR).toFixed(2), +((g.e - g.s) / SR).toFixed(2), pit[i] == null ? null : +pit[i].toFixed(2)]) })
      report[id].how[lab.how] = (report[id].how[lab.how] || 0) + 1
      if (lab.notes.length < p.hi - p.lo + 1) report[id].bad.push(`${L.url.split('/').pop()}: 조각 ${segs.length} · 이름 ${lab.notes.length}/${p.hi - p.lo + 1}`)
      for (const nt of lab.notes) { const k = p.dyn + ':' + nt.midi; (recs[p.art][k] = recs[p.art][k] || []).push({ str: p.str, c: trim(chs, nt.s, nt.e, D.cap[p.art]), det: nt.det, file: L.url.split('/').pop() }) } /* 다듬은 조각만 남김(원본 전체를 들고 있지 않음 — 메모리) */
    }
    for (const art of ['arco', 'pizz']) {
      const iid = art === 'arco' ? id : id + '-pz', picked = Object.entries(recs[art]).map(([k, c]) => { const [dyn, m] = k.split(':'); return { dyn, midi: +m, ...pickString(c.filter((x) => (D.strings[x.str] ?? 0) <= +m).length ? c.filter((x) => (D.strings[x.str] ?? 0) <= +m) : c, D.strings) } })
      if (!picked.length) continue
      const parts = picked.map((q) => ({ ...q, layer: { pp: 0, mf: 1, ff: 2 }[q.dyn], c: q.c })).sort((a, b) => a.midi - b.midi || a.layer - b.layer)
      let pk = 0; for (const q of parts) for (const x of q.c) for (let i = 0; i < x.length; i++) pk = Math.max(pk, Math.abs(x[i]))
      const norm = 0.89 / (pk || 1), gap = Math.round(SR * 0.08), MAXSEC = Math.floor((12 * 1048576 * 8) / (KBPS * 1000)), sprites = [], zones = []; let cur = null
      for (const q of parts) { const n = q.c[0].length; if (!cur || (cur.t + n) / SR > MAXSEC) { cur = { parts: [], t: gap }; sprites.push(cur) } zones.push({ root: q.det != null ? +(q.midi + (q.det - q.midi)).toFixed(3) : q.midi /* 음 맞춤: 잰 음높이를 뿌리음으로(소수 — 두 코어는 m − root 로 재생 비율을 셈 → 연주자 음정 차 ± 60 센트까지 고침 · 못 잰 음은 이름 그대로) */, midi: q.midi, layer: q.layer, rr: 0, t0: +(cur.t / SR).toFixed(5), len: +(n / SR).toFixed(5), ...(sprites.length > 1 ? { f: sprites.length - 1 } : {}), cents: q.det != null ? Math.round((q.det - q.midi) * 100) : null, str: q.str }); cur.parts.push(q.c); cur.t += n + gap }
      const fl = sprites.map((sp, k) => { const out = [new Float32Array(sp.t), new Float32Array(sp.t)]; let o = gap; for (const c of sp.parts) { out[0].set(c[0].map((v) => v * norm), o); out[1].set(c[1].map((v) => v * norm), o); o += c[0].length + gap } const f = iid + (sprites.length > 1 ? '-' + k : '') + '.ogg'; encodeOpus(out, join(OUT, f)); return f })
      for (const f of fl) { const b = readFileSync(join(OUT, f)); files[f] = { sha256: sha(b), bytes: b.length } }
      instruments[iid] = { title: D.title + (art === 'pizz' ? ' 피치카토' : '') + ' (Iowa MIS)', file: fl[0], ...(fl.length > 1 ? { files: fl } : {}), ch: 2, layers: 3, rr: 1, env: art === 'arco' ? { a: 0.012, r: 0.3 } : { a: 0.002, r: 0.2 }, zones }
      const cov = [0, 1, 2].map((l) => zones.filter((z) => z.layer === l).length)
      report[id][art] = { zones: zones.length, layers: cov, range: [zones[0].root, zones[zones.length - 1].root], sec: +(sprites.reduce((a, s) => a + s.t, 0) / SR).toFixed(1), cents: Math.max(...zones.map((z) => Math.abs(z.cents ?? 0))) }
      console.log(`  ${iid}: 존 ${zones.length} (pp ${cov[0]} · mf ${cov[1]} · ff ${cov[2]}) · 음역 ${zones[0].root}~${zones[zones.length - 1].root} · ${report[id][art].sec}초 · 파일 ${fl.length}`)
    }
  }
  const assets = [{ id: 'uiowa-mis', kind: 'sample', title: 'University of Iowa Musical Instrument Samples (2012 현악)', source: 'University of Iowa Electronic Music Studios (theremin.music.uiowa.edu)', url: TERMS_URL, license: 'LicenseRef-UIowa-MIS', author: 'University of Iowa Electronic Music Studios · Lawrence Fritts', use: 'ship', terms }]
  const man = { format: 'djs-pack/1', id: 'mis-strings', tier: 'addon', pack: 'core', license: 'LicenseRef-UIowa-MIS', sr: SR, codec: 'opus', built: 'scripts/mis-strings.mjs', assets, files, instruments }
  const v = validatePack(man); if (!v.ok) throw new Error('라이선스 검사 실패: ' + v.problems.join(' / '))
  man.credits = v.credits
  writeFileSync(join(OUT, 'manifest.json'), JSON.stringify(man)); writeFileSync(join(OUT, 'sources.json'), JSON.stringify({ terms, sources }, null, 1)); writeFileSync(join(OUT, 'report.json'), JSON.stringify(report, null, 1))
  const total = Object.values(files).reduce((a, f) => a + f.bytes, 0)
  console.log(`끝: 파일 ${Object.keys(files).length} · ${(total / 1048576).toFixed(2)} MB`); console.log(JSON.stringify(report, null, 1))
  if (total > 45 * 1048576) throw new Error('jsDelivr 가지 한도(50MB) 넘음')
}
if (process.argv[1] && process.argv[1].endsWith('mis-strings.mjs')) main().catch((e) => { console.error(e); process.exit(1) })
void execFileSync
