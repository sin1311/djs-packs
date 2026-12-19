/* 12-19 목관 · 금관 팩 공장(앱 ④-1c 2부 ② — 녹음 공장 팩 나머지).
   원본 = University of Iowa Musical Instrument Samples(MIS) 목관(플루트 비브라토 · 오보에 · B♭ 클라리넷 · 바순 · 알토 색소폰 비브라토) · 금관(호른 · 테너 트롬본 · 튜바).
     ① "MIS Pitches - 2014" ff 한 음씩 파일(Iowa 가 이미 자름 · 스테레오) ② 옛 MIS 반음계 파일 pp · mf(ff 는 ①이 있으면 ①).
   권리 근거 = mis-strings.mjs 와 같은 MIS 첫 페이지 원문 — 공장이 다시 받아 문장이 그대로 있는지 확인(없으면 멈춤) · 페이지 sha256 을 기록.
   음 나누기 · 음 이름(YIN) · 다듬기 · Opus 스프라이트는 mis-strings.mjs 의 것을 그대로 씀(같은 녹음실 · 같은 꼴).
   현과 다른 점: 현 고르기가 없음(관악은 한 음 = 한 운지) · 주법 = 비브라토 있고 없음 중 하나를 고름(style).
   실행: node scripts/mis-winds.mjs --out out/mis-wind [--only oboe,horn] [--src 원본폴더] [--local 폴더 (시험: 받지 않고 폴더의 aif 를 씀)] */
import { existsSync, mkdirSync, writeFileSync, readFileSync, readdirSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { validatePack } from '../src/learn/core/license.js'
import { TERMS_URL, TERMS, nm, sha, get, links, decode, encodeOpus, segment, segPitch, label } from './mis-strings.mjs'

const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i > 0 ? process.argv[i + 1] : d }
const OUT = arg('out', 'out/mis-wind'), SRC = arg('src', '.cache/mis-wind-src'), LOCAL = arg('local', ''), ONLY = arg('only', ''), SR = 48000, KBPS = +arg('kbps', 80)
const BASE = 'https://theremin.music.uiowa.edu/'
/* 악기: 옛 페이지 · 한 음 페이지 · 이름 머리(옛 · 한 음 — 클라리넷은 둘이 다름) · 주법(style — 없으면 주법 꼬리표 없는 파일) · 길이 상한(초) */
export const INST = {
  iflute: { page: 'MISflute.html', notes: 'MIS-Pitches-2012/MISFlute2012.html', heads: ['Flute'], style: 'vib', title: '플루트 비브라토', cap: 3.2 },
  oboe: { page: 'MISoboe.html', notes: 'MIS-Pitches-2012/MISOboe2012.html', heads: ['Oboe'], title: '오보에', cap: 3.2 },
  clar: { page: 'MISBbclarinet.html', notes: 'MIS-Pitches-2012/MISBbClarinet2012.html', heads: ['BbClar', 'BbClarinet'], title: 'B♭ 클라리넷', cap: 3.2 },
  bassoon: { page: 'MISbassoon.html', notes: 'MIS-Pitches-2012/MISBassoon2012.html', heads: ['Bassoon'], title: '바순', cap: 3.2 },
  isax: { page: 'MISaltosaxophone.html', notes: 'MIS-Pitches-2012/MISEbAltoSaxophone2012.html', heads: ['AltoSax'], style: 'vib', title: '알토 색소폰 비브라토', cap: 3.2 },
  horn: { page: 'MISFrenchhorn.html', notes: 'MIS-Pitches-2012/MISHorn2012.html', heads: ['Horn'], title: '호른', cap: 3.4 },
  tbone: { page: 'MIStenortrombone.html', notes: 'MIS-Pitches-2012/MISTenorTrombone2012.html', heads: ['TenorTrombone'], title: '테너 트롬본', cap: 3.2 },
  ituba: { page: 'MIStuba.html', notes: 'MIS-Pitches-2012/MISTuba2012.html', heads: ['Tuba'], title: '튜바 지속음', cap: 3.4 },
}
/* 파일 이름 → { head, style, dyn, lo, hi } 또는 null.
   예: Flute.vib.ff.B3B4.aiff · AltoSax.NoVib.mf.C4B4.aiff · TenorTrombone.mf. E2B2.aiff(빈칸) · BbClarinet.ff.A3.stereo.aif · BbClar.ambient.silence.aiff(버림) */
export function parseName(file) {
  const b = decodeURIComponent(file.split('/').pop()).replace(/\s+/g, '').replace(/\.stereo\.aiff?$/i, '').replace(/\.aiff?$/i, ''), t = b.split('.')
  const dyn = t.find((x) => /^(pp|mf|ff)$/.test(x)), st = t.find((x) => /^(no)?(non)?vib$/i.test(x)), rg = t[t.length - 1]
  const m = /^([A-G](?:#|b)?-?\d)([A-G](?:#|b)?-?\d)?$/.exec(rg); if (!dyn || !m) return null
  const lo = nm(m[1]), hi = m[2] ? nm(m[2]) : lo; if (lo == null || hi == null || hi < lo) return null
  return { head: t[0], style: st ? (/^(no|non)/i.test(st) ? 'nonvib' : 'vib') : '', dyn, lo, hi }
}
/* 주소 안 겹친 빗금(//)을 하나로 — Iowa 클라리넷 한 음 페이지 링크가 "Bb Clarinet//BbClarinet.ff.E3" 꼴(12-19 실측 · 거름 정규식이 놓침) · 받기는 원래 주소 그대로 */
export const slash1 = (u) => u.replace(/([^:])\/{2,}/g, '$1/')
/* 이 악기의 파일인가: 이름 머리 · 주법이 맞아야 */
export const fits = (p, D) => !!p && D.heads.includes(p.head) && p.style === (D.style || '')

/* 12-19 실측: ff 는 2014 한 음 파일 · pp · mf 는 옛 반음계 녹음이라 녹음 크기 차가 섞여 층 사이가 20 ~ 42 dB(튜바 pp − ff) 벌어짐 → 여린 음이 거의 안 들림.
   층마다 몸통(0.1 ~ 1.0 초) RMS 중앙값을 재고, ff 대비 pp 는 −18 ~ −10 dB · mf 는 −9 ~ −4 dB 안으로 당김(안에 있으면 그대로 — 실제 세기 차는 살림) · 층 안 음끼리의 차는 그대로. */
export const LAYER_BAND = { 0: [-18, -10], 1: [-9, -4] }
export function layerTarget(db) { const out = {}; const ff = db[2]; for (const l of [0, 1]) { if (db[l] == null || ff == null) continue; const [lo, hi] = LAYER_BAND[l], d = db[l] - ff; out[l] = d < lo ? lo - d : d > hi ? hi - d : 0 } return out }
function layerFix(parts) {
  const rms = (c) => { const a = Math.round(SR * 0.1), b = Math.min(c[0].length, Math.round(SR * 1.0)); let e = 0, n = 0; for (let i = a; i < b; i++) { e += c[0][i] * c[0][i] + c[1][i] * c[1][i]; n += 2 } return n ? 10 * Math.log10(e / n + 1e-20) : null }
  const med = (v) => { v = v.filter((x) => x != null).sort((a, b) => a - b); return v.length ? v[v.length >> 1] : null }
  const before = {}; for (const l of [0, 1, 2]) before[l] = med(parts.filter((q) => q.layer === l).map((q) => rms(q.c)))
  const add = layerTarget(before), gain = {}
  for (const [l, dB] of Object.entries(add)) { const g = 10 ** (dB / 20); gain[l] = +dB.toFixed(1); for (const q of parts) if (q.layer === +l) q.c = q.c.map((x) => x.map((v) => v * g)) }
  for (const l of [0, 1, 2]) if (before[l] != null) before[l] = +before[l].toFixed(1)
  return { before, gain }
}
/* 12-19 실측: 옛 반음계 클라리넷 mf 조각 다수가 앞 1 초 동안 −75 dB(딸깍 소리가 표본 큰 값 1 % 문턱을 먼저 넘어 음 앞의 무음부터 잘림) →
   10 ms 창 에너지로 음 시작 = 이어지는 50 ms 평균이 조각 안 가장 큰 창의 −15 dB 를 처음 넘는 창(20 ms 앞부터 — 딸깍 한 창은 못 넘음) · 길이 상한 · 끝 페이드. 몸통(0.1 ~ 1.0 초)이 가장 큰 창보다 25 dB 넘게 작으면 null(이어지지 않는 조각 — 버림). */
export function trimOn(chs, s, e, cap, fade = 0.08) {
  const H = Math.round(SR * 0.01), F = Math.floor((e - s) / H); if (F < 3) return null
  const db = new Float64Array(F); let top = -200
  for (let f = 0; f < F; f++) { let q = 0; for (let i = s + f * H; i < s + (f + 1) * H; i++) q += chs[0][i] * chs[0][i] + chs[1][i] * chs[1][i]; db[f] = 10 * Math.log10(q / (2 * H) + 1e-20); if (db[f] > top) top = db[f] }
  const run = (f) => { let q = 0, k = 0; for (let j = f; j < Math.min(F, f + 5); j++) { q += 10 ** (db[j] / 10); k++ } return 10 * Math.log10(q / k + 1e-20) } /* 50 ms 평균 — 딸깍(한 창)은 못 넘음 */
  let on = 0; while (on < F && run(on) < top - 15) on++
  const a = Math.max(s, s + on * H - Math.round(SR * 0.02)), b = Math.min(e, a + Math.round(cap * SR)), f0 = Math.min(Math.round(fade * SR), b - a)
  const c = chs.map((x) => { const o = x.slice(a, b); for (let i = 0; i < f0; i++) o[o.length - 1 - i] *= (i / f0) ** 1.5; return o })
  const b0 = Math.round(SR * 0.1), b1 = Math.min(c[0].length, Math.round(SR * 1.0)); let q = 0, n = 0; for (let i = b0; i < b1; i++) { q += c[0][i] * c[0][i] + c[1][i] * c[1][i]; n += 2 }
  const body = n ? 10 * Math.log10(q / n + 1e-20) : -200
  return body < top - 25 ? null : c
}
async function main() {
  if (existsSync(OUT)) rmSync(OUT, { recursive: true }); mkdirSync(OUT, { recursive: true }); mkdirSync(SRC, { recursive: true })
  let terms = { url: TERMS_URL, quote: TERMS, page_sha256: 'local-test' }
  if (!LOCAL) { const page = await get(TERMS_URL, 'text'); const txt = page.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' '); if (!txt.includes(TERMS)) throw new Error('MIS 사용 조건 문장이 페이지에 없어요 — 멈춤(사람이 원문 다시 확인)'); terms = { url: TERMS_URL, quote: 'Since 1997, these recordings have been freely available on this website and may be downloaded and used for any projects, without restrictions.', page_sha256: sha(Buffer.from(page)) }; writeFileSync(join(SRC, 'MIS-terms.html'), page) }
  const instruments = {}, files = {}, sources = [], report = {}
  for (const [id, D] of Object.entries(INST)) {
    if (ONLY && !ONLY.split(',').includes(id)) continue
    let list
    if (LOCAL) list = readdirSync(join(LOCAL, id)).filter((f) => /\.aiff?$/i.test(f)).map((f) => ({ url: 'local/' + f, local: join(LOCAL, id, f), one: /\.stereo\.aif$/i.test(f) }))
    else {
      const html = await get(BASE + D.page, 'text'), nh = await get(BASE + D.notes, 'text')
      const one = [...new Set(links(nh).filter((u) => /\/MIS Pitches - 2014\/(Woodwinds|Brass)\/[^/]+\/[^/]+\.stereo\.aiff?$/i.test(slash1(u))))].map((u) => ({ url: u, one: true }))
      const hasOne = one.some((x) => fits(parseName(x.url), D))
      list = [...one, ...[...new Set(links(html).filter((u) => /\/MIS\/(Woodwinds|Brass)\/[^/]+\/[^/]+\.aiff?$/i.test(slash1(u))))].map((u) => ({ url: u })).filter((x) => { const q = parseName(x.url); return !(q && q.dyn === 'ff' && hasOne) })] /* 옛 반음계는 pp · mf(ff 는 한 음씩 파일이 있으면 그것) */
    }
    list = list.filter((x) => fits(parseName(x.url), D))
    const recs = {}; report[id] = { files: list.length, one: list.filter((x) => x.one).length, bad: [], how: {} }
    for (const L of list) {
      const p = parseName(L.url)
      let path = L.local
      if (!path) { path = join(SRC, id, decodeURIComponent(L.url.split('/').pop()).replace(/\s+/g, '')); if (!existsSync(path)) { mkdirSync(join(SRC, id), { recursive: true }); writeFileSync(path, await get(L.url)) } }
      const raw = readFileSync(path); sources.push({ url: L.url, sha256: sha(raw), bytes: raw.length })
      let chs = decode(path), segs = segment(chs); if (L.one && !segs.length) segs = [{ s: 0, e: chs[0].length }] /* 12-19 실측: 한 음 파일은 Iowa 가 이미 잘라 앞뒤 무음이 없음 → 잡음 바닥 = 음 자체라 나누기가 빈손 → 파일 전체가 그 음 */
      let pit = segs.map((g) => segPitch(chs, g))
      { const v = pit.filter((x) => x != null).sort((a, b) => a - b), med = v.length ? v[Math.floor(v.length / 2)] : null, sh = 12 * Math.log2(96000 / 44100)
        if (med != null && !L.one && Math.abs((p.lo + p.hi) / 2 - med - sh) < 3.5) { chs = decode(path, 96000); segs = segment(chs); pit = segs.map((g) => segPitch(chs, g)); report[id].srFix = (report[id].srFix || 0) + 1 } } /* 머리글 표본율이 틀린 파일 고침(현 공장과 같은 판정) */
      let lab
      if (L.one) { let b = -1; segs.forEach((g, i) => { if (b < 0 || g.e - g.s > segs[b].e - segs[b].s) b = i }); const pp = b >= 0 ? pit[b] : null, near = pp == null || [0, 12, -12, 19, 24].some((o) => Math.abs(pp - o - p.lo) < 0.6); if (!near) report[id].offName = (report[id].offName || 0) + 1; lab = { how: 'one', notes: b >= 0 ? [{ ...segs[b], midi: p.lo, det: pp != null && Math.abs(pp - p.lo) < 0.6 ? pp : null }] : [] } }
      else lab = label(segs, pit, p.lo, p.hi)
      report[id].how[lab.how] = (report[id].how[lab.how] || 0) + 1
      if (lab.notes.length < p.hi - p.lo + 1) report[id].bad.push(`${L.url.split('/').pop()}: 조각 ${segs.length} · 이름 ${lab.notes.length}/${p.hi - p.lo + 1}`)
      for (const nt of lab.notes) { const k = p.dyn + ':' + nt.midi, c = trimOn(chs, nt.s, nt.e, D.cap), o = recs[k]; if (!c) { report[id].dropped = (report[id].dropped || 0) + 1; continue } if (!o || (L.one && !o.one) || (!!L.one === !!o.one && c[0].length > o.c[0].length)) recs[k] = { c, det: nt.det, one: !!L.one } } /* 같은 음 · 세기가 둘이면 한 음 파일 → 긴 것 */
    }
    const parts = Object.entries(recs).map(([k, q]) => { const [dyn, m] = k.split(':'); return { midi: +m, layer: { pp: 0, mf: 1, ff: 2 }[dyn], ...q } }).sort((a, b) => a.midi - b.midi || a.layer - b.layer)
    if (!parts.length) { report[id].bad.push('존 없음'); continue }
    { const lay = layerFix(parts); report[id].layerDb = lay.before; report[id].layerFix = lay.gain }
    let pk = 0; for (const q of parts) for (const x of q.c) for (let i = 0; i < x.length; i++) pk = Math.max(pk, Math.abs(x[i]))
    const norm = 0.89 / (pk || 1), gap = Math.round(SR * 0.08), MAXSEC = Math.floor((12 * 1048576 * 8) / (KBPS * 1000)), sprites = [], zones = []; let cur = null
    for (const q of parts) { const n = q.c[0].length; if (!cur || (cur.t + n) / SR > MAXSEC) { cur = { parts: [], t: gap }; sprites.push(cur) } zones.push({ root: q.det != null ? +q.det.toFixed(3) : q.midi, midi: q.midi, layer: q.layer, rr: 0, t0: +(cur.t / SR).toFixed(5), len: +(n / SR).toFixed(5), ...(sprites.length > 1 ? { f: sprites.length - 1 } : {}), ...(q.det != null ? { cents: Math.round((q.det - q.midi) * 100) } : {}) }); cur.parts.push(q.c); cur.t += n + gap }
    const fl = sprites.map((sp, k) => { const out = [new Float32Array(sp.t), new Float32Array(sp.t)]; let o = gap; for (const c of sp.parts) { out[0].set(c[0].map((v) => v * norm), o); out[1].set(c[1].map((v) => v * norm), o); o += c[0].length + gap } const f = id + (sprites.length > 1 ? '-' + k : '') + '.ogg'; encodeOpus(out, join(OUT, f)); return f })
    for (const f of fl) { const b = readFileSync(join(OUT, f)); files[f] = { sha256: sha(b), bytes: b.length } }
    instruments[id] = { title: D.title + ' (Iowa MIS)', file: fl[0], ...(fl.length > 1 ? { files: fl } : {}), ch: 2, layers: 3, rr: 1, env: { a: 0.015, r: 0.25 }, zones }
    const cov = [0, 1, 2].map((l) => zones.filter((z) => z.layer === l).length)
    report[id].zones = zones.length; report[id].layers = cov; report[id].range = [zones[0].midi, zones[zones.length - 1].midi]; report[id].sec = +(sprites.reduce((a, s) => a + s.t, 0) / SR).toFixed(1); report[id].cents = Math.max(...zones.map((z) => Math.abs(z.cents ?? 0)))
    console.log(`  ${id}: 존 ${zones.length} (pp ${cov[0]} · mf ${cov[1]} · ff ${cov[2]}) · 음역 ${zones[0].midi}~${zones[zones.length - 1].midi} · ${report[id].sec}초 · 파일 ${fl.length}`)
  }
  const assets = [{ id: 'uiowa-mis-wind', kind: 'sample', title: 'University of Iowa Musical Instrument Samples (목관 · 금관)', source: 'University of Iowa Electronic Music Studios (theremin.music.uiowa.edu)', url: TERMS_URL, license: 'LicenseRef-UIowa-MIS', author: 'University of Iowa Electronic Music Studios · Lawrence Fritts', use: 'ship', terms, changes: '음 자르기 · 다듬기 · 크기 맞춤 · Opus 압축(수정 사실)' }]
  const man = { format: 'djs-pack/1', id: 'mis-wind', tier: 'addon', pack: 'core', license: 'LicenseRef-UIowa-MIS', sr: SR, codec: 'opus', built: 'scripts/mis-winds.mjs', assets, files, instruments }
  const v = validatePack(man); if (!v.ok) throw new Error('라이선스 검사 실패: ' + v.problems.join(' / '))
  man.credits = v.credits
  writeFileSync(join(OUT, 'manifest.json'), JSON.stringify(man)); writeFileSync(join(OUT, 'sources.json'), JSON.stringify({ terms, sources }, null, 1)); writeFileSync(join(OUT, 'report.json'), JSON.stringify(report, null, 1))
  const total = Object.values(files).reduce((a, f) => a + f.bytes, 0)
  console.log(`끝: 파일 ${Object.keys(files).length} · ${(total / 1048576).toFixed(2)} MB`); console.log(JSON.stringify(report, null, 1))
  if (total > 45 * 1048576) throw new Error('jsDelivr 가지 한도(50MB) 넘음')
}
if (process.argv[1] && process.argv[1].endsWith('mis-winds.mjs')) main().catch((e) => { console.error(e); process.exit(1) })
