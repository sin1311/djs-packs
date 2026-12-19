/* 12-18 일렉 베이스 녹음 팩 공장(앱 FINAL_PLAN 8장 ④-1b SR3-a2 2부 · F50 — 앱 베이스 120곡이 모두 합성음이던 것).
   원본 = Karoryfer Samples 공개 악기(sfzinstruments 저장소 · LICENSE = CC0 1.0 Universal 원문 — 공장이 다시 받아 문장 확인 · sha256 기록):
     - growlybass: Squier Jazz Bass · 라운드와운드 · 두 픽업 · 직결 녹음 · 서스테인 4층(pp · p · f · ff) × 라운드 로빈 4 → 앱 's-ebass'(록 · 시티팝 · 팝)
     - swagbass: Ibanez BTB · 플랫와운드(오래된 줄) · 넥 픽업 · 직결 · 3층(p · f · fff) × 4 → 앱 's-ebflat'(로파이 · 발라드 · 소울의 둥근 베이스)
   하는 일: 저장소를 고정 커밋으로 받기(필요한 폴더만) → SFZ 읽기(<group> · <region> 물려받기) → 영역마다 세기 층(lovel 순위) · 라운드 로빈(lorand · seq_position 순위)
     → YIN 으로 실제 음높이를 재서 뿌리음 = 잰 값(SFZ 키 중심 ± 옥타브 중 가까운 것 · ±0.6 반음 밖이면 키 중심 그대로 + 기록) → 앞 무음 다듬기 · 길이 상한 · 끝 페이드
     → Opus 스프라이트(악기 하나에 한 번만 정규화 — 층 사이 크기 차를 그대로) + djs-pack/1 매니페스트(라이선스 검사 validatePack).
   실행: node scripts/kb-bass.mjs --out out/kb [--only growly] [--src .cache/kb-src] */
import { spawnSync, execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, writeFileSync, readFileSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { validatePack } from '../src/learn/core/license.js'
import { yinAt } from './mis-strings.mjs'

const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i > 0 ? process.argv[i + 1] : d }
const OUT = arg('out', 'out/kb'), SRC = arg('src', '.cache/kb-src'), ONLY = arg('only', ''), SR = 48000, KBPS = +arg('kbps', 48) /* 직결 녹음 베이스 · 저역 위주 — 48 kbps 스테레오(두 채널 같아 실제로는 거의 모노 비용) */
export const MAX_RR = 3 /* 라운드 로빈 넷 중 셋(같은 음 되풀이 기계음 막기 · 크기 — 악기 하나 약 3 MB) */
export const CC0 = 'CC0 1.0 Universal'
/* 악기: 저장소 · 고정 커밋 · SFZ · 쓸 폴더 · 앱 id · 길이 상한(초) */
export const INST = {
  growly: { repo: 'sfzinstruments/karoryfer.growlybass', commit: '4f483268fc66b5a6d5781d421c0d11b8d08d3fc6', sfz: 'growlybass_clean.sfz', dir: 'sustain', id: 'ebass', title: '일렉 베이스 라운드(Karoryfer Growlybass)', cap: 3.0 },
  swag: { repo: 'sfzinstruments/karoryfer.swagbass', commit: '9d10fcae71af1975988ddecd5af1c95d372c7355', sfz: 'swagbass_clean.sfz', dir: 'notes', id: 'ebflat', title: '일렉 베이스 플랫(Karoryfer Swagbass)', cap: 3.0 },
}
/* SFZ → 영역 목록 [{ sample, key, lovel, hivel, lorand, seq }] — <control> default_path · <global> · <group> 물려받기 · 줄 주석(//) 지움 */
export function parseSfz(text) {
  const out = []; let glob = {}, grp = {}, reg = null, mode = '', path = ''
  const flush = () => { if (reg) { const o = { ...glob, ...grp, ...reg }; if (o.sample) out.push(o) } reg = null }
  const toks = text.replace(/\/\/[^\n]*/g, '').split('\n')
  for (const line of toks) {
    const s = line.trim(); if (!s) continue
    const parts = s.split(/(<[a-z]+>)/).filter((x) => x.trim())
    for (const p of parts) {
      const h = /^<([a-z]+)>$/.exec(p.trim())
      if (h) { flush(); mode = h[1]; if (mode === 'group') grp = {}; if (mode === 'global') glob = {}; if (mode === 'region') reg = {}; continue }
      const kv = [...p.matchAll(/([a-z_0-9]+)=(.*?)(?=\s+[a-z_0-9]+=|$)/g)]
      for (const [, k, v] of kv) { const val = v.trim(); if (mode === 'control') { if (k === 'default_path') path = val.replace(/\\/g, '/') } else if (mode === 'region') reg[k] = val; else if (mode === 'group') grp[k] = val; else if (mode === 'global') glob[k] = val }
    }
  }
  flush()
  return out.map((o) => ({ sample: (path + o.sample).replace(/\\/g, '/'), key: +(o.pitch_keycenter ?? o.key ?? o.lokey), lovel: +(o.lovel ?? 1), hivel: +(o.hivel ?? 127), lorand: +(o.lorand ?? 0), seq: +(o.seq_position ?? 1) }))
}
/* 층 · 라운드 로빈 번호 붙이기: 층 = 그 키의 서로 다른 lovel 순위 · rr = 같은 키 · 같은 층 안에서 (seq, lorand) 순위 */
export function layerRr(regs) {
  const lv = [...new Set(regs.map((r) => r.lovel))].sort((a, b) => a - b)
  const g = new Map(); for (const r of regs) { const k = r.key + ':' + r.lovel; (g.get(k) || g.set(k, []).get(k)).push(r) }
  const out = []; for (const arr of g.values()) arr.slice().sort((a, b) => a.seq - b.seq || a.lorand - b.lorand).forEach((r, i) => out.push({ ...r, layer: lv.indexOf(r.lovel), rr: i }))
  return { regs: out.sort((a, b) => a.key - b.key || a.layer - b.layer || a.rr - b.rr), layers: lv.length }
}
/* 잰 음높이 → 뿌리음: 키 중심에서 ±12 · ±24 중 가장 가까운 옥타브 · 0.6 반음 안이면 잰 값(소수) */
export function rootOf(key, det) {
  if (det == null) return { root: key, how: 'key' }
  let best = null; for (const o of [0, -12, 12, -24, 24]) { const d = det - (key + o); if (Math.abs(d) < 0.6 && (!best || Math.abs(d) < Math.abs(best.d))) best = { o, d } }
  return best ? { root: +(det).toFixed(3), how: best.o ? 'oct' + best.o : 'det', oct: best.o } : { root: key, how: 'key-far' }
}
const sha = (b) => createHash('sha256').update(b).digest('hex')
const toMidi = (f) => (f > 0 ? 69 + 12 * Math.log2(f / 440) : null)
export function decode(file) {
  const r = spawnSync('ffmpeg', ['-v', 'error', '-i', file, '-ac', '2', '-ar', String(SR), '-f', 'f32le', '-'], { maxBuffer: 1 << 30 })
  if (r.status !== 0) throw new Error('ffmpeg 해독 실패: ' + file + ' ' + r.stderr)
  const b = r.stdout, f = new Float32Array(b.buffer, b.byteOffset, b.length / 4), n = f.length / 2, L = new Float32Array(n), R = new Float32Array(n)
  for (let i = 0; i < n; i++) { L[i] = f[2 * i]; R[i] = f[2 * i + 1] }
  return [L, R]
}
export function encodeOpus(chs, file, kbps = KBPS) {
  const n = chs[0].length, o = new Float32Array(n * 2); for (let i = 0; i < n; i++) { o[2 * i] = chs[0][i]; o[2 * i + 1] = chs[1][i] }
  const r = spawnSync('ffmpeg', ['-v', 'error', '-y', '-f', 'f32le', '-ar', String(SR), '-ac', '2', '-i', '-', '-c:a', 'libopus', '-b:a', kbps + 'k', '-vbr', 'on', '-compression_level', '10', '-application', 'audio', '-fflags', '+bitexact', '-flags:a', '+bitexact', file], { input: Buffer.from(o.buffer), maxBuffer: 1 << 26 })
  if (r.status !== 0) throw new Error('Opus 인코딩 실패: ' + r.stderr)
}
/* 앞 무음 다듬기(큰 값 1 % 아래) · 길이 상한 · 끝 페이드(곱 1.5) */
export function trim(chs, cap, fade = 0.08) {
  const n = chs[0].length; let pk = 0; for (let i = 0; i < n; i++) pk = Math.max(pk, Math.abs(chs[0][i]), Math.abs(chs[1][i]))
  const th = pk * 0.01; let a = 0; while (a < n && Math.abs(chs[0][a]) < th && Math.abs(chs[1][a]) < th) a++
  a = Math.max(0, a - Math.round(SR * 0.003)); const b = Math.min(n, a + Math.round(cap * SR)), f = Math.min(Math.round(fade * SR), b - a)
  return chs.map((x) => { const o = x.slice(a, b); for (let i = 0; i < f; i++) o[o.length - 1 - i] *= (i / f) ** 1.5; return o })
}
/* 음높이: 0.3 · 0.5 · 0.8 · 1.2 초 네 곳 중앙값 — 세게 뜯은 줄은 처음에 장력이 커져 높게 울리다 가라앉음(12-18 실측: 앞쪽에서 재면 센 층 · 낮은 음이 +40 ~ 50 센트) → 가라앉은 뒤로 맞춤 */
export function pitchOf(chs) {
  const L = chs[0].length, mono = new Float32Array(L); for (let i = 0; i < L; i++) mono[i] = chs[0][i] + chs[1][i]
  const ms = [0.3, 0.5, 0.8, 1.2].map((t) => Math.min(Math.max(0, L - 8192), Math.round(SR * t))).map((s) => toMidi(yinAt(mono, s, 25, 1200))).filter((x) => x != null).sort((a, b) => a - b)
  return ms.length ? ms[Math.floor(ms.length / 2)] : null
}
function fetchRepo(D) {
  const dir = join(SRC, D.repo.split('/')[1])
  if (!existsSync(join(dir, '.git'))) { mkdirSync(SRC, { recursive: true }); execFileSync('git', ['clone', '-q', '--filter=blob:none', '--no-checkout', 'https://github.com/' + D.repo, dir], { stdio: 'inherit' }) }
  execFileSync('git', ['-C', dir, 'checkout', '-q', D.commit, '--', 'LICENSE', D.sfz, D.dir], { stdio: 'inherit' })
  return dir
}

async function main() {
  if (existsSync(OUT)) rmSync(OUT, { recursive: true }); mkdirSync(OUT, { recursive: true })
  const instruments = {}, files = {}, sources = [], report = {}, assets = []
  for (const [k, D] of Object.entries(INST)) {
    if (ONLY && !ONLY.split(',').includes(k)) continue
    const dir = fetchRepo(D), lic = readFileSync(join(dir, 'LICENSE'))
    if (!lic.toString('utf8').includes(CC0)) throw new Error(D.repo + ' LICENSE 에 "' + CC0 + '" 이 없어요 — 멈춤(사람이 원문 다시 확인)')
    const terms = { url: `https://github.com/${D.repo}/blob/${D.commit}/LICENSE`, quote: CC0, license_sha256: sha(lic), commit: D.commit }
    assets.push({ id: 'karoryfer-' + k, kind: 'sample', title: D.title, source: 'Karoryfer Samples (sfzinstruments)', url: 'https://github.com/' + D.repo, license: 'CC0-1.0', author: 'Karoryfer Samples · D. Smolken', use: 'ship', terms })
    const all = parseSfz(readFileSync(join(dir, D.sfz), 'utf8')).filter((r) => r.sample.startsWith(D.dir + '/'))
    const { regs: rAll, layers } = layerRr(all), regs = rAll.filter((r) => r.rr < MAX_RR), R = { regions: regs.length, layers, how: {}, far: [], octs: {} }
    const parts = []
    for (const r of regs) {
      const p = join(dir, r.sample), raw = readFileSync(p); sources.push({ repo: D.repo, commit: D.commit, file: r.sample, sha256: sha(raw), bytes: raw.length })
      const c = trim(decode(p), D.cap), det = pitchOf(c), ro = rootOf(r.key, det)
      R.how[ro.how] = (R.how[ro.how] || 0) + 1; if (ro.oct != null) R.octs[ro.oct] = (R.octs[ro.oct] || 0) + 1
      if (ro.how === 'key-far' && R.far.length < 12) R.far.push([r.sample, r.key, det == null ? null : +det.toFixed(2)])
      parts.push({ ...r, ...ro, c })
    }
    /* 키 중심과 실제 소리가 한 옥타브 다르게 적힌 악기(샘플러 관례)면 대부분이 같은 옥타브로 나옴 → 못 잰 음 · 먼 음도 그 옥타브로 맞춤 */
    const mainOct = +Object.entries(R.octs).sort((a, b) => b[1] - a[1])[0]?.[0] || 0
    for (const q of parts) { if (q.how === 'key' || q.how === 'key-far') q.root = q.key + mainOct; else if ((q.oct || 0) !== mainOct) { q.root = +(q.key + mainOct + (q.root - q.key - (q.oct || 0))).toFixed(3); R.fixOct = (R.fixOct || 0) + 1 } } /* 몇 음만 다른 옥타브로 잰 것(YIN 버금음 잡힘)은 센트만 살리고 옥타브는 악기 대부분에 맞춤 */
    R.mainOct = mainOct
    let pk = 0; for (const q of parts) for (const x of q.c) for (let i = 0; i < x.length; i++) pk = Math.max(pk, Math.abs(x[i]))
    const norm = 0.89 / (pk || 1), gap = Math.round(SR * 0.06), MAXSEC = Math.floor((12 * 1048576 * 8) / (KBPS * 1000)), sprites = [], zones = []; let cur = null
    for (const q of parts) { const n = q.c[0].length; if (!cur || (cur.t + n) / SR > MAXSEC) { cur = { parts: [], t: gap }; sprites.push(cur) } zones.push({ root: q.root, midi: Math.round(q.root), layer: q.layer, rr: q.rr, t0: +(cur.t / SR).toFixed(5), len: +(n / SR).toFixed(5), ...(sprites.length > 1 ? { f: sprites.length - 1 } : {}) }); cur.parts.push(q.c); cur.t += n + gap }
    const fl = sprites.map((sp, j) => { const out = [new Float32Array(sp.t), new Float32Array(sp.t)]; let o = gap; for (const c of sp.parts) { out[0].set(c[0].map((v) => v * norm), o); out[1].set(c[1].map((v) => v * norm), o); o += c[0].length + gap } const f = D.id + (sprites.length > 1 ? '-' + j : '') + '.ogg'; encodeOpus(out, join(OUT, f)); return f })
    for (const f of fl) { const b = readFileSync(join(OUT, f)); files[f] = { sha256: sha(b), bytes: b.length } }
    if (sprites.length > 1) for (const z of zones) if (z.f == null) z.f = 0
    instruments[D.id] = { title: D.title, file: fl[0], ...(fl.length > 1 ? { files: fl } : {}), ch: 2, layers, rr: Math.max(...zones.map((z) => z.rr)) + 1, env: { a: 0.002, r: 0.12 }, zones }
    const roots = zones.map((z) => z.root)
    report[k] = { ...R, zones: zones.length, range: [Math.min(...roots), Math.max(...roots)], sec: +(sprites.reduce((a, s) => a + s.t, 0) / SR).toFixed(1), files: fl.length }
    console.log(`  ${D.id}: 존 ${zones.length} · 층 ${layers} · 음역 ${report[k].range.join('~')} · ${report[k].sec}초 · 옥타브 ${mainOct} · ${JSON.stringify(R.how)}`)
  }
  const man = { format: 'djs-pack/1', id: 'kb-bass', tier: 'addon', pack: 'core', license: 'CC0-1.0', sr: SR, codec: 'opus', built: 'scripts/kb-bass.mjs', assets, files, instruments }
  const v = validatePack(man); if (!v.ok) throw new Error('라이선스 검사 실패: ' + v.problems.join(' / '))
  man.credits = v.credits
  writeFileSync(join(OUT, 'manifest.json'), JSON.stringify(man)); writeFileSync(join(OUT, 'sources.json'), JSON.stringify({ sources }, null, 1)); writeFileSync(join(OUT, 'report.json'), JSON.stringify(report, null, 1))
  const total = Object.values(files).reduce((a, f) => a + f.bytes, 0)
  console.log(`끝: 파일 ${Object.keys(files).length} · ${(total / 1048576).toFixed(2)} MB`)
  if (total > 45 * 1048576) throw new Error('jsDelivr 가지 한도(50MB) 넘음')
}
if (process.argv[1] && process.argv[1].endsWith('kb-bass.mjs')) main().catch((e) => { console.error(e); process.exit(1) })
