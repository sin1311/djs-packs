/* 12-19 FreePats 악기 팩 공장(앱 ④-1c 2부 ② — 녹음 공장 팩 나머지).
   원본 = FreePats 프로젝트(freepats.zenvoid.org) 소리 은행 — 페이지 원문 "Published under the terms of the Creative Commons CC0 1.0 public domain dedication."
     - tsax: 테너 색소폰(Versilian Community Sample Library 의 실제 녹음 · CC0) → 앱 's-tsax'(지금까지 알토로 가까이 내던 테너 자리)
     - accord: 버튼 아코디언(Hohner 실제 녹음 · Jeff Stauffer 2023 · CC0 · GitHub 배포) → 앱 's-accord'
     - dorgan · rorgan: 드로바 오르간 · 록 오르간 — **실제 악기 녹음이 아니라 setBfree(자유 소프트웨어 톤휠 오르간 흉내) 렌더**(페이지 원문 그대로 적음)
     - porgan: 파이프 오르간 — Aeolus(자유 소프트웨어 파이프 오르간 합성기) 렌더
     → 오르간 셋은 "흉내 소리를 녹음한 것"이라 실녹음 동등(A99 · ④-1d)의 정답으로 쓰지 않음 · 지금 앱의 합성 오르간보다 나은 판으로만 열어 둠(앱 credits 에 그대로 적음).
   하는 일: 페이지를 받아 CC0 문장 확인(없으면 멈춤 · 페이지 sha256 기록) → 묶음 받기(sha256 기록) → 풀기(tar · 7z) → SFZ 읽기(#include · #define · 음 이름 키 → 숫자 · kb-bass 의 parseSfz)
     → 영역마다 층(lovel 순위) · rr → YIN 음높이 확인(rootOf · 악기 대부분의 옥타브) → 다듬기 · 정규화 · Opus 스프라이트 · djs-pack/1 + validatePack.
   실행: node scripts/fp-inst.mjs --out out/fp [--only tsax,accord] [--src .cache/fp-src] */
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, writeFileSync, readFileSync, rmSync, readdirSync, statSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { validatePack } from '../src/learn/core/license.js'
import { parseSfz, layerRr, rootOf, trim, decode, encodeOpus, pitchOf } from './kb-bass.mjs'

const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i > 0 ? process.argv[i + 1] : d }
const OUT = arg('out', 'out/fp'), SRC = arg('src', '.cache/fp-src'), ONLY = arg('only', ''), SR = 48000, KBPS = +arg('kbps', 80)
export const TERMS = 'Published under the terms of the Creative Commons CC0 1.0 public domain dedication'
const FP = 'https://freepats.zenvoid.org/'
/* 악기: 페이지 · 묶음 주소 · SFZ 고르기(정규식 — 여럿이면 첫째) · 층 상한 · rr 상한 · 길이 상한 · 흉내 렌더인가 */
export const INST = {
  tsax: { page: FP + 'Reed/saxophone.html', url: FP + 'Reed/TenorSaxophone/TenorSaxophone-SFZ-20200717.tar.xz', sfz: /\.sfz$/i, title: '테너 색소폰 (FreePats · Versilian)', author: 'Versilian Studios LLC (VSCO Community) · FreePats roberto@zenvoid.org', cap: 3.4, maxRr: 1, emu: false },
  accord: { page: FP + 'Organ/accordion.html', url: 'https://github.com/freepats/button-accordion-HN/releases/download/2024-03-29/ButtonAccordionHN-SFZ+WAV-20240329.7z', sfz: /\.sfz$/i, title: '버튼 아코디언 (FreePats · Hohner)', author: 'Jeff Stauffer (녹음) · michael02022 (은행) · FreePats', cap: 3.4, maxRr: 1, emu: false },
  dorgan: { page: FP + 'Organ/electric-organ.html', url: FP + 'Organ/DrawbarOrganEmulation/DrawbarOrganEmulation-SFZ-20190712.tar.xz', sfz: /\.sfz$/i, title: '드로바 오르간 (FreePats · setBfree 렌더)', author: 'FreePats roberto@zenvoid.org (setBfree 렌더)', cap: 3.6, maxRr: 1, emu: true, trustKey: true },
  rorgan: { page: FP + 'Organ/electric-organ.html', url: FP + 'Organ/RockOrganEmulation/RockOrganEmulation-SFZ-20190715.tar.xz', sfz: /\.sfz$/i, title: '록 오르간 (FreePats · setBfree 렌더)', author: 'Strix SoundFont Team (setBfree 렌더) · FreePats', cap: 3.6, maxRr: 1, emu: true, trustKey: true },
  porgan: { page: FP + 'Organ/pipe-organ.html', url: FP + 'Organ/ChurchOrganEmulation/ChurchOrganEmulation-SFZ-20190924.tar.xz', sfz: /\.sfz$/i, title: '파이프 오르간 (FreePats · Aeolus 렌더)', author: 'FreePats roberto@zenvoid.org (Aeolus 렌더)', cap: 3.6, maxRr: 1, emu: true, trustKey: true },
}
const NOTE = { c: 0, d: 2, e: 4, f: 5, g: 7, a: 9, b: 11 }
/* 음 이름 → MIDI (SFZ 관례 c4 = 60) */
export function noteNum(s) { const m = /^([a-g])([#b]?)(-?\d)$/i.exec(String(s).trim()); if (!m) return null; return 12 * (+m[3] + 1) + NOTE[m[1].toLowerCase()] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0) }
/* SFZ 앞손질: #include 펼치기(그 SFZ 폴더 기준) · #define $X 값 바꾸기 · 키 값의 음 이름 → 숫자 · <master> 는 <global> 처럼 */
export function prepSfz(text, readInc = () => '', depth = 0) {
  const defs = {}
  let t = text.replace(/\/\/[^\n]*/g, '').replace(/#include\s+"([^"]+)"/g, (_, f) => (depth < 4 ? prepSfz(readInc(f), readInc, depth + 1) : ''))
  t = t.replace(/#define\s+(\$[A-Za-z0-9_]+)\s+(\S+)/g, (_, k, v) => { defs[k] = v; return '' })
  for (const [k, v] of Object.entries(defs).sort((a, b) => b[0].length - a[0].length)) t = t.split(k).join(v)
  t = t.replace(/<master>/g, '<global>')
  return t.replace(/\b(pitch_keycenter|key|lokey|hikey)=([A-Ga-g][#b]?-?\d)(?=\s|$)/g, (m, k, v) => { const n = noteNum(v); return n == null ? m : k + '=' + n })
}
const sha = (b) => createHash('sha256').update(b).digest('hex')
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
async function get(url, as = 'buf') {
  for (let k = 0; k < 5; k++) {
    try { const r = await fetch(url, { headers: { 'user-agent': 'djs-packs-factory' } }); if (!r.ok) throw new Error('HTTP ' + r.status); const b = Buffer.from(await r.arrayBuffer()); return as === 'text' ? b.toString('utf8') : b }
    catch (e) { if (k === 4) throw new Error(url + ': ' + e.message); await sleep(2000 * 2 ** k) }
  }
}
const walk = (d) => readdirSync(d).flatMap((f) => { const p = join(d, f); return statSync(p).isDirectory() ? walk(p) : [p] })

/* 12-19 실측: 테너 색소폰 두 층이 같은 크기로 정규화돼 있음(원래 은행은 amp_veltrack 으로 세기를 냄 · 층은 음색만) → 여린 층이 센 층보다 크게 남(−18.8 > −20.9 LUFS).
   mis-winds 와 같은 층 크기 띠: 맨 위 층 대비 층 둘 = 아래 층 −9 ~ −4 dB · 층 셋 = pp −18 ~ −10 · mf −9 ~ −4 (띠 안이면 그대로). */
export const bandOf = (n, l) => (n === 2 ? (l === 0 ? [-9, -4] : null) : n >= 3 ? (l === 0 ? [-18, -10] : l < n - 1 ? [-9, -4] : null) : null)
export function layerTarget(db, n) { const out = {}, top = db[n - 1]; for (let l = 0; l < n - 1; l++) { const b = bandOf(n, l); if (!b || db[l] == null || top == null) continue; const d = db[l] - top; out[l] = d < b[0] ? b[0] - d : d > b[1] ? b[1] - d : 0 } return out }
function layerFix(parts, n) {
  const rms = (c) => { const a = Math.round(SR * 0.1), b = Math.min(c[0].length, Math.round(SR * 1.0)); let e = 0, k = 0; for (let i = a; i < b; i++) { e += c[0][i] * c[0][i] + c[1][i] * c[1][i]; k += 2 } return k ? 10 * Math.log10(e / k + 1e-20) : null }
  const med = (v) => { v = v.filter((x) => x != null).sort((a, b) => a - b); return v.length ? v[v.length >> 1] : null }
  const before = {}; for (let l = 0; l < n; l++) before[l] = med(parts.filter((q) => q.layer === l).map((q) => rms(q.c)))
  const add = layerTarget(before, n), gain = {}
  for (const [l, dB] of Object.entries(add)) { const g = 10 ** (dB / 20); gain[l] = +dB.toFixed(1); for (const q of parts) if (q.layer === +l) q.c = q.c.map((x) => x.map((v) => v * g)) }
  for (let l = 0; l < n; l++) if (before[l] != null) before[l] = +before[l].toFixed(1)
  return { before, gain }
}
async function main() {
  if (existsSync(OUT)) rmSync(OUT, { recursive: true }); mkdirSync(OUT, { recursive: true }); mkdirSync(SRC, { recursive: true })
  const instruments = {}, files = {}, sources = [], report = {}, assets = []
  for (const [id, D] of Object.entries(INST)) {
    if (ONLY && !ONLY.split(',').includes(id)) continue
    const page = await get(D.page, 'text'), txt = page.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ')
    if (!txt.includes(TERMS)) throw new Error(D.page + ' 에 CC0 문장이 없어요 — 멈춤(사람이 원문 다시 확인)')
    const terms = { url: D.page, quote: TERMS + '.', page_sha256: sha(Buffer.from(page)) }
    const arc = join(SRC, D.url.split('/').pop()); if (!existsSync(arc)) writeFileSync(arc, await get(D.url))
    const ab = readFileSync(arc), dir = join(SRC, id); sources.push({ url: D.url, sha256: sha(ab), bytes: ab.length })
    if (!existsSync(dir)) { mkdirSync(dir, { recursive: true }); if (/\.7z$/i.test(arc)) execFileSync('7z', ['x', '-y', '-o' + dir, arc], { stdio: 'ignore' }); else execFileSync('tar', ['-xf', arc, '-C', dir], { stdio: 'inherit' }) }
    const sfzs = walk(dir).filter((p) => D.sfz.test(p)).sort(), R = { sfz: sfzs.map((p) => p.slice(dir.length + 1)), how: {}, far: [], octs: {} }
    if (!sfzs.length) throw new Error(id + ': SFZ 없음')
    const sf = sfzs[0], base = dirname(sf), text = prepSfz(readFileSync(sf, 'utf8'), (f) => { const p = join(base, f.replace(/\\/g, '/')); return existsSync(p) ? readFileSync(p, 'utf8') : '' })
    const seen = new Set(), all = parseSfz(text).filter((r) => Number.isFinite(r.key) && !seen.has(r.sample + ':' + r.key + ':' + r.lovel) && seen.add(r.sample + ':' + r.key + ':' + r.lovel) && existsSync(join(base, r.sample)))
    const { regs: rAll, layers } = layerRr(all), regs = rAll.filter((r) => r.rr < D.maxRr); R.regions = regs.length; R.layers = layers; R.used = R.sfz[0]
    const parts = []
    for (const r of regs) {
      const p = join(base, r.sample), c = trim(decode(p), D.cap), det = pitchOf(c), ro = rootOf(r.key, det)
      R.how[ro.how] = (R.how[ro.how] || 0) + 1; if (ro.oct != null) R.octs[ro.oct] = (R.octs[ro.oct] || 0) + 1
      if (ro.how === 'key-far' && R.far.length < 12) R.far.push([r.sample, r.key, det == null ? null : +det.toFixed(2)])
      parts.push({ ...r, ...ro, c })
    }
    if (!parts.length) throw new Error(id + ': 영역 없음 ' + JSON.stringify(R.sfz))
    const mainOct = D.trustKey ? 0 : +Object.entries(R.octs).sort((a, b) => b[1] - a[1])[0]?.[0] || 0 /* 12-19 실측: 드로바 16 피트가 센 오르간은 YIN 이 한 옥타브 아래(버금 피트)를 잡음 → 흉내 렌더는 SFZ 키 중심이 정답(센트만 살림) */
    for (const q of parts) { if (q.how === 'key' || q.how === 'key-far') q.root = q.key + mainOct; else if ((q.oct || 0) !== mainOct) { q.root = +(q.key + mainOct + (q.root - q.key - (q.oct || 0))).toFixed(3); R.fixOct = (R.fixOct || 0) + 1 } }
    R.mainOct = mainOct
    if (layers > 1) { const lay = layerFix(parts, layers); R.layerDb = lay.before; R.layerFix = lay.gain }
    let pk = 0; for (const q of parts) for (const x of q.c) for (let i = 0; i < x.length; i++) pk = Math.max(pk, Math.abs(x[i]))
    const norm = 0.89 / (pk || 1), gap = Math.round(SR * 0.06), MAXSEC = Math.floor((12 * 1048576 * 8) / (KBPS * 1000)), sprites = [], zones = []; let cur = null
    for (const q of parts) { const n = q.c[0].length; if (!cur || (cur.t + n) / SR > MAXSEC) { cur = { parts: [], t: gap }; sprites.push(cur) } zones.push({ root: q.root, midi: Math.round(q.root), layer: q.layer, rr: q.rr, t0: +(cur.t / SR).toFixed(5), len: +(n / SR).toFixed(5), ...(sprites.length > 1 ? { f: sprites.length - 1 } : {}) }); cur.parts.push(q.c); cur.t += n + gap }
    const fl = sprites.map((sp, j) => { const out = [new Float32Array(sp.t), new Float32Array(sp.t)]; let o = gap; for (const c of sp.parts) { out[0].set(c[0].map((v) => v * norm), o); out[1].set(c[1].map((v) => v * norm), o); o += c[0].length + gap } const f = id + (sprites.length > 1 ? '-' + j : '') + '.ogg'; encodeOpus(out, join(OUT, f), KBPS); return f })
    for (const f of fl) { const b = readFileSync(join(OUT, f)); files[f] = { sha256: sha(b), bytes: b.length } }
    if (sprites.length > 1) for (const z of zones) if (z.f == null) z.f = 0
    instruments[id] = { title: D.title, file: fl[0], ...(fl.length > 1 ? { files: fl } : {}), ch: 2, layers, rr: Math.max(...zones.map((z) => z.rr)) + 1, env: { a: 0.01, r: 0.2 }, zones, ...(D.emu ? { emu: true } : {}) }
    assets.push({ id: 'freepats-' + id, kind: 'sample', title: D.title, source: 'FreePats project (freepats.zenvoid.org)', url: D.page, license: 'CC0-1.0', author: D.author, use: 'ship', terms, ...(D.emu ? { note: '실제 악기 녹음이 아니라 자유 소프트웨어 합성기 렌더' } : {}) })
    const roots = zones.map((z) => z.root)
    report[id] = { ...R, zones: zones.length, range: [Math.min(...roots), Math.max(...roots)], sec: +(sprites.reduce((a, s) => a + s.t, 0) / SR).toFixed(1), files: fl.length }
    console.log(`  ${id}: 존 ${zones.length} · 층 ${layers} · 음역 ${report[id].range.join('~')} · ${report[id].sec}초 · 옥타브 ${mainOct} · ${JSON.stringify(R.how)} · SFZ ${R.sfz.length}개`)
  }
  const man = { format: 'djs-pack/1', id: 'fp-inst', tier: 'addon', pack: 'core', license: 'CC0-1.0', sr: SR, codec: 'opus', built: 'scripts/fp-inst.mjs', assets, files, instruments }
  const v = validatePack(man); if (!v.ok) throw new Error('라이선스 검사 실패: ' + v.problems.join(' / '))
  man.credits = v.credits
  writeFileSync(join(OUT, 'manifest.json'), JSON.stringify(man)); writeFileSync(join(OUT, 'sources.json'), JSON.stringify({ sources }, null, 1)); writeFileSync(join(OUT, 'report.json'), JSON.stringify(report, null, 1))
  const total = Object.values(files).reduce((a, f) => a + f.bytes, 0)
  console.log(`끝: 파일 ${Object.keys(files).length} · ${(total / 1048576).toFixed(2)} MB`); console.log(JSON.stringify(report, null, 1))
  if (total > 45 * 1048576) throw new Error('jsDelivr 가지 한도(50MB) 넘음')
}
if (process.argv[1] && process.argv[1].endsWith('fp-inst.mjs')) main().catch((e) => { console.error(e); process.exit(1) })
