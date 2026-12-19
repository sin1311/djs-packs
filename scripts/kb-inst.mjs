/* 12-19 녹음 악기 팩 공장 2(앱 FINAL_PLAN 8장 ④-1c SR3-a2 3부 1부 — 화음 · 선율 층 탈합성).
   원본 = Karoryfer Samples 공개 악기(sfzinstruments · LICENSE = CC0 1.0 Universal 원문 — 공장이 다시 받아 문장 확인 · sha256 기록):
     - emilyguitar: Epiphone 일렉 기타 · 플랫와운드 · 두 픽업 직결 · 4층(p · mp · mf · f) × 라운드 로빈 3 → 앱 's-egtr'(시티팝 · 로파이 · 록 · 발라드의 클린 기타 화음)
     - meatbass: 1958 Otto Rubner 콘트라베이스 피치카토 · 4층 × 4(셋만 씀) → 앱 's-mbass'(VSCO 한 층 콘트라베이스보다 세기 · 손맛 폭이 넓은 판 — 둘 다 열어 둠)
     - weresax: 알토 색소폰 · 반음마다 · 2층(p · f) × 2 · 콘덴서 마이크만 → 앱 's-asax'(재즈 · 로파이 · 시티팝 · 발라드 선율)
     - bigcat cello: 첼로 서스테인(연주 Kamila Borowiak) · 4층 × 활 방향 둘(d = 내림 · g = 올림) → 앱 's-bcello'(Iowa 첼로 한 활보다 넓은 판 — 둘 다 열어 둠)
   SFZ 대신 **파일 이름**으로 층 · 라운드 로빈을 읽음(이 저장소들은 SFZ 가 #include · 키스위치 · 마이크 겹침으로 복잡 — 이름은 음 · 세기 · rr 이 한결같음).
   음높이 = YIN 실측(이름 옥타브 관례가 악기마다 달라 kb-bass 의 rootOf · 악기 대부분의 옥타브로 맞춤) · 다듬기 · Opus 스프라이트 · djs-pack/1 + validatePack.
   실행: node scripts/kb-inst.mjs --out out/ki [--only egtr,asax] [--src .cache/kb-src] */
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, writeFileSync, readFileSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { validatePack } from '../src/learn/core/license.js'
import { CC0, rootOf, trim, decode, encodeOpus, pitchOf } from './kb-bass.mjs'

const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i > 0 ? process.argv[i + 1] : d }
const OUT = arg('out', 'out/ki'), SRC = arg('src', '.cache/kb-src'), ONLY = arg('only', ''), PACK = arg('pack', 'kb-inst'), SR = 48000, KBPS = +arg('kbps', 56)
export const DYN = { ppp: 0, pp: 1, p: 2, mp: 3, mf: 4, f: 5, ff: 6, fff: 7 }
/* 악기: 저장소 · 고정 커밋 · 폴더 · 이름 거름 · rr 읽기 · 상한(rr 수 · 초) */
export const INST = {
  egtr: { repo: 'sfzinstruments/karoryfer.emilyguitar', commit: 'b4920dc662fd9cad6dcaccdeecffdd91c8725d8c', dir: 'notes', id: 'egtr', title: '일렉 기타 클린(Karoryfer Emilyguitar)', cap: 3.0, maxRr: 3, env: { a: 0.002, r: 0.15 } },
  mbass: { repo: 'sfzinstruments/karoryfer.meatbass', commit: 'ac9e859564bda286ab5ec672d00ff1aa2fef2895', dir: 'Samples/pizz', skip: /^perc/, id: 'mbass', title: '콘트라베이스 피치카토(Karoryfer Meatbass)', cap: 3.0, maxRr: 3, env: { a: 0.002, r: 0.12 } },
  asax: { repo: 'sfzinstruments/karoryfer.weresax', commit: 'a4d756b21d2a573aca0d840cce7e71ba5effd4c6', dir: 'Samples/alto', keep: /_cnd\.wav$/i, id: 'asax', title: '알토 색소폰(Karoryfer Weresax)', cap: 3.4, maxRr: 2, env: { a: 0.012, r: 0.18 } },
  bcello: { repo: 'sfzinstruments/karoryfer-bigcat.cello', commit: '6fd75fbfc1dbb3109bf26220ba1adea46188a18b', dir: 'Samples/sus', id: 'bcello', title: '첼로(Karoryfer × bigcat)', cap: 3.6, maxRr: 2, env: { a: 0.015, r: 0.3 } },
  /* 12-19 ④-1c 2부(팩 kb-inst2): 바리톤 색소폰 · 콘트라베이스 활 다섯 세기 · 첼로 스타카토 · 튜바
     Bear Sax 의 vl1 ~ 4 × rr 파일은 0.5 초 스타카토(readme: 지속음 세기는 CC1 · 스타카토 세기는 velocity) → 지속음 looped_p · looped_f(7.6 초 · 앞 3.4 초)를 두 층으로 · 스타카토 판은 다음(열어 둠) */
  bsax: { pack: 'kb-inst2', repo: 'sfzinstruments/karoryfer.bear-sax', commit: '7abb3c652525a15dfac80e1b5dfbba9964ee568f', dir: 'Samples', keep: /_looped_[pf]\.wav$/i, id: 'bsax', title: '바리톤 색소폰(Karoryfer Bear Sax · 1926 Conn — 지속음 p · f)', cap: 3.4, maxRr: 1, env: { a: 0.012, r: 0.18 } },
  mbarco: { pack: 'kb-inst2', repo: 'sfzinstruments/karoryfer.meatbass', commit: 'ac9e859564bda286ab5ec672d00ff1aa2fef2895', dir: 'Samples/arco', id: 'mbarco', title: '콘트라베이스 활(Karoryfer Meatbass)', cap: 3.6, maxRr: 2, env: { a: 0.02, r: 0.3 } },
  bcstac: { pack: 'kb-inst2', repo: 'sfzinstruments/karoryfer-bigcat.cello', commit: '6fd75fbfc1dbb3109bf26220ba1adea46188a18b', dir: 'Samples/staccato', id: 'bcstac', title: '첼로 스타카토(Karoryfer × bigcat)', cap: 1.6, maxRr: 3, env: { a: 0.003, r: 0.12 } },
  wtuba: { pack: 'kb-inst2', repo: 'sfzinstruments/karoryfer.war-tuba', commit: '5b62dd6ef6b00281bb734769e44a63f5e013018a', dir: 'Samples', keep: /_s_vl\d_rr\d_cnd\.wav$/i, id: 'wtuba', title: '튜바(Karoryfer War Tuba)', cap: 2.0, maxRr: 3, env: { a: 0.006, r: 0.15 } },
  /* 12-19 ④-1c 2부 ② kb-inst3: 같은 녹음의 다른 주법 둘(A100 — 같은 악기도 여러 판) */
  bsaxst: { pack: 'kb-inst3', repo: 'sfzinstruments/karoryfer.bear-sax', commit: '7abb3c652525a15dfac80e1b5dfbba9964ee568f', dir: 'Samples', keep: /_vl\d_rr\d\.wav$/i, id: 'bsaxst', title: '바리톤 색소폰 스타카토(Karoryfer Bear Sax · 1926 Conn — 짧은 음 네 세기)', cap: 0.9, maxRr: 2, env: { a: 0.004, r: 0.1 } },
  wtubas: { pack: 'kb-inst3', repo: 'sfzinstruments/karoryfer.war-tuba', commit: '5b62dd6ef6b00281bb734769e44a63f5e013018a', dir: 'Samples', keep: /_sus_cnd\.wav$/i, id: 'wtubas', title: '튜바 긴 음(Karoryfer War Tuba — 지속음 · 콘덴서 마이크)', cap: 3.4, maxRr: 1, env: { a: 0.015, r: 0.25 } },
}
export const packOf = (k) => INST[k].pack || 'kb-inst'
/* 파일 이름 → { key(표준 MIDI — 옥타브 관례는 실측이 고침), dyn(세기 순서 값), rr } · 못 읽으면 null
   예: a2_f_rr1.wav · a0_vl4_rr2.wav · a2_f_rr1_cnd.wav · A1_f_d.wav(d = 내림 활 · g = 올림 활) · a0_vl3_up.wav(down · up) · A1_mf_2.wav · Eb2_mp3.wav(세기 + 번호) · a0_s_vl1_rr1_cnd.wav(s = 짧은 음 — 거름이 고름) */
export function parseName(f) {
  const b = f.split('/').pop().replace(/\.(wav|flac)$/i, ''), t = b.split('_'), m = /^([a-gA-G])([b#]?)(-?\d)$/.exec(t[0]); if (!m) return null
  const pc = { c: 0, d: 2, e: 4, f: 5, g: 7, a: 9, b: 11 }[m[1].toLowerCase()] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0), key = 12 * (+m[3] + 1) + pc
  let dyn = null, rr = 0
  for (const x of t.slice(1)) { const l = x.toLowerCase(); if (l in DYN) dyn = DYN[l]; else if (/^vl\d$/.test(l)) dyn = +l.slice(2); else if (l === 'sus') dyn = dyn ?? 4; /* 12-19 War Tuba 지속음(세기 꼬리표 없음 — 한 층) */ else if (/^rr\d+$/.test(l)) rr = +l.slice(2) - 1; else if (l === 'd' || l === 'down') rr = 0; else if (l === 'g' || l === 'up') rr = 1; else if (/^\d$/.test(l)) rr = +l - 1; else { const dm = /^(ppp|pp|p|mp|mf|f|ff|fff)(\d)$/.exec(l); if (dm) { dyn = DYN[dm[1]]; rr = +dm[2] - 1 } } }
  return dyn == null ? null : { key, dyn, rr }
}
/* 층 = 그 악기에 있는 세기 값들의 순위 */
export function layersOf(items) { const lv = [...new Set(items.map((x) => x.dyn))].sort((a, b) => a - b); return { n: lv.length, of: (d) => lv.indexOf(d) } }
const sha = (b) => createHash('sha256').update(b).digest('hex')
function fetchRepo(D) {
  const dir = join(SRC, D.repo.split('/')[1])
  const tries = (f) => { for (let k = 1; ; k++) { try { return f() } catch (e) { if (k >= 4) throw e; console.log(`  다시 받기 ${k}/3 (${D.repo}) — 그물 끊김`); execFileSync('sleep', [String(15 * k)]) } } } /* 12-19 Actions 러너에서 GitHub 받기가 5분 막혀 실패한 적 있음 */
  if (!existsSync(join(dir, '.git'))) { mkdirSync(SRC, { recursive: true }); tries(() => execFileSync('git', ['clone', '-q', '--filter=blob:none', '--no-checkout', 'https://github.com/' + D.repo, dir], { stdio: 'inherit' })) }
  tries(() => execFileSync('git', ['-C', dir, 'checkout', '-q', D.commit, '--', 'LICENSE', D.dir], { stdio: 'inherit' }))
  return dir
}

async function main() {
  if (existsSync(OUT)) rmSync(OUT, { recursive: true }); mkdirSync(OUT, { recursive: true })
  const instruments = {}, files = {}, sources = [], report = {}, assets = []
  for (const [k, D] of Object.entries(INST)) {
    if ((D.pack || 'kb-inst') !== PACK || (ONLY && !ONLY.split(',').includes(k))) continue
    const dir = fetchRepo(D), lic = readFileSync(join(dir, 'LICENSE'))
    if (!lic.toString('utf8').includes(CC0)) throw new Error(D.repo + ' LICENSE 에 "' + CC0 + '" 이 없어요 — 멈춤(사람이 원문 다시 확인)')
    assets.push({ id: 'karoryfer-' + k, kind: 'sample', title: D.title, source: 'Karoryfer Samples (sfzinstruments)', url: 'https://github.com/' + D.repo, license: 'CC0-1.0', author: 'Karoryfer Samples', use: 'ship', terms: { url: `https://github.com/${D.repo}/blob/${D.commit}/LICENSE`, quote: CC0, license_sha256: sha(lic), commit: D.commit } })
    const names = execFileSync('git', ['-C', dir, 'ls-tree', '-r', '--name-only', D.commit, D.dir]).toString().split('\n').filter((f) => /\.(wav|flac)$/i.test(f))
    const items = names.filter((f) => !(D.skip && D.skip.test(f.split('/').pop())) && (!D.keep || D.keep.test(f))).map((f) => ({ f, ...parseName(f) })).filter((x) => x.key != null && x.dyn != null && x.rr < D.maxRr)
    const L = layersOf(items), R = { files: items.length, layers: L.n, how: {}, octs: {}, far: [] }, parts = []
    for (const it of items.sort((a, b) => a.key - b.key || a.dyn - b.dyn || a.rr - b.rr)) {
      const p = join(dir, it.f), raw = readFileSync(p); sources.push({ repo: D.repo, commit: D.commit, file: it.f, sha256: sha(raw), bytes: raw.length })
      const c = trim(decode(p), D.cap), det = pitchOf(c), ro = rootOf(it.key, det)
      R.how[ro.how] = (R.how[ro.how] || 0) + 1; if (ro.oct != null) R.octs[ro.oct] = (R.octs[ro.oct] || 0) + 1
      if (ro.how === 'key-far' && R.far.length < 12) R.far.push([it.f, it.key, det == null ? null : +det.toFixed(2)])
      parts.push({ ...it, ...ro, layer: L.of(it.dyn), c })
    }
    const mainOct = +Object.entries(R.octs).sort((a, b) => b[1] - a[1])[0]?.[0] || 0; R.mainOct = mainOct
    for (const q of parts) { if (q.how === 'key' || q.how === 'key-far') q.root = q.key + mainOct; else if ((q.oct || 0) !== mainOct) { q.root = +(q.key + mainOct + (q.root - q.key - (q.oct || 0))).toFixed(3); R.fixOct = (R.fixOct || 0) + 1 } }
    let pk = 0; for (const q of parts) for (const x of q.c) for (let i = 0; i < x.length; i++) pk = Math.max(pk, Math.abs(x[i]))
    const norm = 0.89 / (pk || 1), gap = Math.round(SR * 0.06), MAXSEC = Math.floor((12 * 1048576 * 8) / (KBPS * 1000)), sprites = [], zones = []; let cur = null
    for (const q of parts) { const n = q.c[0].length; if (!cur || (cur.t + n) / SR > MAXSEC) { cur = { parts: [], t: gap }; sprites.push(cur) } zones.push({ root: q.root, midi: Math.round(q.root), layer: q.layer, rr: q.rr, t0: +(cur.t / SR).toFixed(5), len: +(n / SR).toFixed(5), f: sprites.length - 1 }); cur.parts.push(q.c); cur.t += n + gap }
    const fl = sprites.map((sp, j) => { const out = [new Float32Array(sp.t), new Float32Array(sp.t)]; let o = gap; for (const c of sp.parts) { out[0].set(c[0].map((v) => v * norm), o); out[1].set(c[1].map((v) => v * norm), o); o += c[0].length + gap } const f = D.id + (sprites.length > 1 ? '-' + j : '') + '.ogg'; encodeOpus(out, join(OUT, f), KBPS); return f })
    if (sprites.length === 1) for (const z of zones) delete z.f
    for (const f of fl) { const b = readFileSync(join(OUT, f)); files[f] = { sha256: sha(b), bytes: b.length } }
    instruments[D.id] = { title: D.title, file: fl[0], ...(fl.length > 1 ? { files: fl } : {}), ch: 2, layers: L.n, rr: Math.max(...zones.map((z) => z.rr)) + 1, env: D.env, zones }
    const roots = zones.map((z) => z.root)
    report[k] = { ...R, zones: zones.length, range: [Math.min(...roots), Math.max(...roots)], sec: +(sprites.reduce((a, s) => a + s.t, 0) / SR).toFixed(1), files: fl.length }
    console.log(`  ${D.id}: 존 ${zones.length} · 층 ${L.n} · 음역 ${report[k].range.join('~')} · ${report[k].sec}초 · 옥타브 ${mainOct} · ${JSON.stringify(R.how)}`)
  }
  const man = { format: 'djs-pack/1', id: PACK, tier: 'addon', pack: 'core', license: 'CC0-1.0', sr: SR, codec: 'opus', built: 'scripts/kb-inst.mjs', assets, files, instruments }
  const v = validatePack(man); if (!v.ok) throw new Error('라이선스 검사 실패: ' + v.problems.join(' / '))
  man.credits = v.credits
  writeFileSync(join(OUT, 'manifest.json'), JSON.stringify(man)); writeFileSync(join(OUT, 'sources.json'), JSON.stringify({ sources }, null, 1)); writeFileSync(join(OUT, 'report.json'), JSON.stringify(report, null, 1))
  const total = Object.values(files).reduce((a, f) => a + f.bytes, 0)
  console.log(`끝: 파일 ${Object.keys(files).length} · ${(total / 1048576).toFixed(2)} MB`)
  if (total > 45 * 1048576) throw new Error('jsDelivr 가지 한도(50MB) 넘음')
}
if (process.argv[1] && process.argv[1].endsWith('kb-inst.mjs')) main().catch((e) => { console.error(e); process.exit(1) })
