// 녹음 팩 v3 ⓐ-3 팩 공장: 장부(amb-v3-ledger)에서 통과한 원본만 → 팩 v3(djs-amb/2 · amb-v3 가지). 앱 저장소 docs/research/SCENE_REAL_SYNTH_1204.md 8-4 ⓐ-3 · 8-3 T6 · T7 · T9 · T10 · 8-7 G3 · G6 · G7 · P4 · P7.
//  ① 원본을 다시 받아 장부 sha256 과 같은지(다르면 그 원본은 안 씀 — 닫힌 쪽 실패) · 사람이 받은 원본(amb-manual)은 파일에서
//  ② 20 Hz 고역 통과 · 48 kHz · 근접 소리(키보드 · 종이 · 찻잔)는 모노 · 나머지는 원본 채널(T7) · 앞 600초만 살핌
//  ③ 구간(8 ~ 20초) 창마다 상태 + 기계 귀(그 종류 · 말소리 · 음악 — 창 하나라도 말소리 · 음악이면 못 씀) → 원본마다 예산(A 무게 2) 안에서 점수 높은 구간 · 파도 · 사건형은 골에서 자름(T9)
//  ④ 종류마다 구간을 이어 붙인 파일 하나 · 팩 안 크기 −26 LUFS · 실제 피크 −2 dBTP(G7) · 곡 속 자리는 play_gain_db(지금 앱 팩 v2 와 같은 자리 — 곡 속 크기는 ⓐ-5)
//  ⑤ 구간마다 시작 · 끝 0.5초 상태 → 이웃 표(ⓐ-4 엔진이 주소로 고름) · 지금 엔진용 2.6초 조각 16개까지
//  ⑥ 비트레이트 격자(스테레오 64 · 96 · 128 · 160 / 모노 32 · 48 · 64 · 96 · VBR) → 기본 · 고품질 두 단(T6 · HEURISTIC — 귀 비교 7 로 확정) · 메타데이터 모두 지움(G6 — GPS 등)
//  ⑦ manifest.json · credits.json(권리 근거 · 크레딧 · 수정 사실 · 학습 금지) · licenses/ · SHA256SUMS · README(“모두 앱 라이선스와 같음” 아님 — P7) · grid.md
//  실행: node scripts/amb-pack.mjs <장부 폴더> <출력 폴더>   (Node 20 · ffmpeg · onnxruntime-node · models/yamnet.onnx · 인터넷)
import { mkdirSync, writeFileSync, readFileSync, existsSync, rmSync, readdirSync } from 'node:fs'
import { execFileSync, spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { join } from 'node:path'
import { createRequire } from 'node:module'
import * as RU from './amb-rules.mjs'
import * as P from './amb-packlib.mjs'
import * as Y from './lib/yamnet.js'
const LG = process.argv[2] || 'ledger', OUT = process.argv[3] || 'amb3', MAN = process.env.MANUAL_DIR || 'amb-manual', SR = 48000, AMAX = 600, TOTAL = 180, UA = 'djs-amb-pack/1 (open-source research; github.com/sin1311/djs-packs)', TODAY = new Date().toISOString().slice(0, 10)
const sha = (b) => createHash('sha256').update(b).digest('hex'), sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const W = join(OUT, '.work'); mkdirSync(W, { recursive: true }); mkdirSync(join(OUT, 'licenses'), { recursive: true })
async function get(u) { let last = ''; for (let k = 0; k < 5; k++) { try { const r = await fetch(u, { headers: { 'User-Agent': UA }, redirect: 'follow', signal: AbortSignal.timeout(300000) }); if (r.status === 429 || r.status >= 500) { last = 'HTTP ' + r.status; await sleep(15000 * (k + 1)); continue } if (!r.ok) return { err: 'HTTP ' + r.status }; return { v: Buffer.from(await r.arrayBuffer()) } } catch (e) { last = String(e).slice(0, 120); await sleep(5000 * (k + 1)) } } return { err: '다시 해도 실패 ' + last } }
/* 기계 귀(장부와 같은 판정) */
const require = createRequire(import.meta.url), MD = process.env.YAMNET_DIR || 'models', ort = process.env.EAR_STUB ? null : require('onnxruntime-node')
const NJ = process.env.EAR_STUB ? [] : JSON.parse(readFileSync(join(MD, 'yamnet-classes.json'), 'utf8')), names = Array.isArray(NJ) ? NJ : NJ.names || NJ.classes || Object.values(NJ), sess = ort ? await ort.InferenceSession.create(join(MD, 'yamnet.onnx')) : null, inN = sess && sess.inputNames[0], outN = sess && sess.outputNames[0]
const ix = (ns) => ns.map((n) => names.indexOf(n)).filter((i) => i >= 0), SPEECH = ix(['Speech', 'Conversation', 'Narration, monologue', 'Child speech, kid speaking', 'Male speech, man speaking', 'Female speech, woman speaking']), MUSIC = ix(['Music', 'Musical instrument', 'Singing'])
const TARGET = { waves: ['Waves, surf', 'Ocean'], rain: ['Rain', 'Rain on surface', 'Raindrop'], wind: ['Wind', 'Wind noise (microphone)', 'Rustling leaves'], city: ['Traffic noise, roadway noise', 'Vehicle', 'Car passing by', 'Car'], birds: ['Bird vocalization, bird call, bird song', 'Bird', 'Chirp, tweet'], stream: ['Stream', 'Waterfall', 'Water'], fire: ['Fire', 'Crackle'], thunder: ['Thunder', 'Thunderstorm'], insects: ['Cricket', 'Insect'], typing: ['Typing', 'Computer keyboard', 'Typewriter'], paper: ['Rustle', 'Crumpling, crinkling'], cups: ['Chink, clink', 'Glass', 'Dishes, pots, and pans', 'Cutlery, silverware'] } /* 장부 amb-ledger.mjs 와 같음 */
async function ear(x16, kind) { if (process.env.EAR_STUB) return { own: 0.9, speech: 0, music: 0 } /* 시험 전용(로컬 흐름 시험 — Actions 에선 안 씀) */
  let p = 0; for (const v of x16) p = Math.max(p, Math.abs(v)); const y = Float32Array.from(x16, (v) => v * (p > 0 ? 0.5 / p : 1))
  const fr = await Y.readSounds(y, async (data, n) => { const r = await sess.run({ [inN]: new ort.Tensor('float32', new Float32Array(data), [n, 96, 64]) }); return { scores: r[outN].data } })
  const mx = (pp, I) => Math.max(0, ...I.map((i) => pp[i])), own = ix([...TARGET[kind], ...(RU.OWN_EXTRA[kind] || [])]), oth = Object.entries(TARGET).filter(([k]) => k !== kind).map(([, v]) => ix(v)); let o = 0, sp = 0, mu = 0
  for (const f of fr) { const a = mx(f.p, own); if (a > 0.1 && oth.every((I) => a >= mx(f.p, I))) o++; if (mx(f.p, SPEECH) >= 0.3) sp++; if (mx(f.p, MUSIC) >= 0.3) mu++ }
  const N = Math.max(1, fr.length); return { own: +(o / N).toFixed(3), speech: +(sp / N).toFixed(3), music: +(mu / N).toFixed(3) } }
const decode = (f, C, sr, extra = []) => { const b = execFileSync('ffmpeg', ['-v', 'error', '-t', String(AMAX), '-i', f, ...extra, '-ac', String(C), '-ar', String(sr), '-f', 'f32le', '-'], { maxBuffer: 2 ** 31 }), x = new Float32Array(b.buffer, b.byteOffset, b.length >> 2), n = Math.floor(x.length / C), ch = Array.from({ length: C }, () => new Float32Array(n)); for (let i = 0; i < n; i++) for (let c = 0; c < C; c++) ch[c][i] = x[i * C + c]; return ch }
const writeRaw = (f, ch) => { const n = ch[0].length, C = ch.length, x = new Float32Array(n * C); for (let i = 0; i < n; i++) for (let c = 0; c < C; c++) x[i * C + c] = ch[c][i]; writeFileSync(f, Buffer.from(x.buffer)) }
function loud(raw, C) { const r = spawnSync('ffmpeg', ['-hide_banner', '-nostats', '-f', 'f32le', '-ar', String(SR), '-ac', String(C), '-i', raw, '-af', 'ebur128=peak=true', '-f', 'null', '-'], { encoding: 'utf8', maxBuffer: 1 << 26 }), t = r.stderr || ''
  const I = [...t.matchAll(/I:\s+(-?[\d.]+) LUFS/g)].pop(), Pk = [...t.matchAll(/Peak:\s+(-?[\d.]+|-inf) dBFS/g)].pop(); return { I: I ? +I[1] : null, TP: Pk && Pk[1] !== '-inf' ? +Pk[1] : -120 } }
const enc = (raw, C, kbps, out) => execFileSync('ffmpeg', ['-v', 'error', '-y', '-f', 'f32le', '-ar', String(SR), '-ac', String(C), '-i', raw, '-map_metadata', '-1', '-fflags', '+bitexact', '-flags:a', '+bitexact', '-c:a', 'libopus', '-b:a', kbps + 'k', '-vbr', 'on', '-application', 'audio', '-frame_duration', '20', out])
const st95 = (x) => { const w = Math.round(0.4 * SR), a = []; for (let i = 0; i + w <= x.length; i += w >> 1) { let s = 0; for (let j = i; j < i + w; j++) s += x[j] * x[j]; a.push(10 * Math.log10(s / w + 1e-20)) } a.sort((p, q) => p - q); return a[Math.floor(a.length * 0.95)] ?? -200 }
const pack = { format: 'djs-amb/2', made: TODAY, ledger: process.env.LEDGER_COMMIT || 'unknown', rules: 'djs-packs scripts/amb-pack.mjs · amb-packlib.mjs(시험 amb-packlib.test.mjs)', note: '장면 소리 팩 v3 — 장부(amb-v3-ledger)에서 통과한 원본만 · 원본에서 한 번만 인코딩(손실 원본 B 는 한 번 더 손실) · 출처마다 권리 근거가 다름(credits.json · licenses/) · 학습 금지 표시(no_training)가 있는 원본은 어떤 모델 학습에도 쓰지 않음', sr: SR, lufs: P.PACK_LUFS, tp_db: P.PACK_TP, xfade_s: [2, 4], kinds: {} }
const credits = [], rep = [`# 장면 소리 팩 v3 만들기 보고(${TODAY})\n`, '| 종류 | 원본 | 구간 | 길이 | 채널 | 기본 · 고품질 kbps | 크기(기본) | 기계 귀 평균 | 이웃 평균 |', '|---|---|---|---|---|---|---|---|---|'], grid = [`# 비트레이트 격자(${TODAY} · 긴 구간 평균 스펙트럼 거리 2 ~ 18 kHz · 대역 · 크기 — HEURISTIC 기준: 기본 1.2 dB · 고품질 0.6 dB · 귀 비교 7 로 확정)\n`, '| 종류 | kbps | 거리 dB | 대역 Hz | 원본 대역 | KB · 분당 |', '|---|---|---|---|---|---|'], fails = []
for (const kind of RU.KINDS) {
  const f = join(LG, kind + '.json'); if (!existsSync(f)) continue
  const recs = JSON.parse(readFileSync(f, 'utf8')).recs.filter((r) => !r.excluded.length && r.download && /^[0-9a-f]{64}$/.test(r.download.sha256 || ''))
  if (!recs.length) { console.log(kind, '통과 원본 없음 — 합성 그대로'); continue }
  const near = P.NEAR.includes(kind), segSec = P.SEG[kind], segN = segSec * SR, srcs = []
  for (const r of recs) {
    const rb = P.rightsBasis(r); if (!rb) { fails.push(`${kind} ${r.id}: 권리 근거 모름(${r.license})`); continue }
    let buf
    if (r.manual_file) { const p = join(MAN, r.manual_file.name); if (!existsSync(p)) { fails.push(`${kind} ${r.id}: 사람이 받은 파일 없음`); continue } buf = readFileSync(p) }
    else { const d = await get(r.url); await sleep(1500); if (d.err) { fails.push(`${kind} ${r.id}: 받기 실패 ${d.err}`); continue } buf = d.v }
    if (sha(buf) !== r.download.sha256) { fails.push(`${kind} ${r.id}: 원본 sha256 이 장부와 다름(안 씀)`); continue }
    const tf = join(W, r.id.replace(/[^\w.-]/g, '_')); writeFileSync(tf, buf)
    const probe = JSON.parse(execFileSync('ffprobe', ['-v', 'error', '-show_streams', '-of', 'json', tf], { encoding: 'utf8' })), ast = probe.streams.find((s) => s.codec_type === 'audio') || {}, sc = +(ast.channels || 1), bits = +(ast.bits_per_raw_sample || 0) || (/s32|flt|dbl/.test(ast.sample_fmt || '') ? 24 : /s16/.test(ast.sample_fmt || '') ? 16 : 0)
    const C = near ? 1 : Math.min(2, sc), ch = decode(tf, C, SR, ['-af', 'highpass=f=20']), x16 = decode(tf, 1, 16000, ['-af', 'highpass=f=20'])[0], m = P.mono(ch), e = P.env10(m, SR), wins = []
    for (let i = 0; i + segN <= ch[0].length; i += segN >> 1) { const s = P.stats(ch, SR, i, segN, e), y = await ear(x16.subarray(Math.floor(i / 3), Math.floor((i + segN) / 3)), kind); wins.push({ i, ...s, ...y }) }
    const med = [...wins.map((w) => w.rms_db)].sort((a, b) => a - b)[Math.floor(wins.length / 2)] ?? -40
    for (const w of wins) Object.assign(w, P.winScore(w, med, { sparse: P.SPARSE.includes(kind) }))
    const okN = wins.filter((w) => w.ok).length; rmSync(tf)
    console.log(kind, r.id, `채널 ${C} · ${bits || '?'}비트 · 피크 ${(r.measure || {}).peak_dbfs} dBFS · ${(ch[0].length / SR).toFixed(0)}초 살핌 · 창 ${wins.length} · 쓸 수 있음 ${okN} · 가운데 크기 ${med.toFixed(1)} dB`)
    if (!okN) { fails.push(`${kind} ${r.id}: 쓸 수 있는 구간 0(말소리 · 음악 창 · 그 종류 50 % 미만)`); continue }
    srcs.push({ r, rb, ch, e, wins, bits, grade: r.grade, availSec: Math.floor(okN / 3 + 1) * segSec })
  }
  if (!srcs.length) { console.log(kind, '쓸 원본 없음'); continue }
  const C = near ? 1 : Math.max(...srcs.map((s) => s.ch.length)), alloc = P.allocate(srcs, Math.min(P.BUDGET.max, TOTAL)), parts = [], segs = []; let t = 0
  srcs.forEach((s, si) => { for (const w of P.pickSegments(s.wins, segN, SR, alloc[si])) {
    let a = w.i, b = w.i + segN; if (P.EVENTY.includes(kind)) { a = P.troughNear(s.e, SR, w.i, 2); b = P.troughNear(s.e, SR, w.i + segN, 2); if (b - a < segN * 0.75) { a = w.i; b = w.i + segN } }
    a = Math.max(0, a); b = Math.min(s.ch[0].length, b); const n = b - a, fade = Math.round(0.01 * SR), seg = Array.from({ length: C }, (_, c) => { const src = s.ch[Math.min(c, s.ch.length - 1)], y = src.slice(a, b); for (let i = 0; i < fade; i++) { const g = i / fade; y[i] *= g; y[n - 1 - i] *= g } return y })
    parts.push(seg); segs.push({ t0: +(t / SR).toFixed(4), len: +(n / SR).toFixed(4), src: s.r.id, at_s: +(a / SR).toFixed(2), own: w.own, c: w.centroid_hz, r: w.rms_db }) /* 12-06 c · r = 그 창 전체 무게중심 Hz · 크기 dB(종류다움 점검 · 보고) */; t += n } })
  const tot = t, all = Array.from({ length: C }, () => new Float32Array(tot)); { let o = 0; for (const seg of parts) { for (let c = 0; c < C; c++) all[c].set(seg[c], o); o += seg[0].length } }
  const raw = join(W, kind + '.f32'); writeRaw(raw, all); const L0 = loud(raw, C); let gdb = P.PACK_LUFS - (L0.I ?? -40); if (L0.TP + gdb > P.PACK_TP) gdb = P.PACK_TP - L0.TP
  const g = 10 ** (gdb / 20); for (const c of all) for (let i = 0; i < c.length; i++) c[i] *= g; writeRaw(raw, all); const L1 = loud(raw, C), monoAll = P.mono(all), eAll = P.env10(monoAll, SR)
  for (const s of segs) { const i0 = Math.round(s.t0 * SR), n = Math.round(s.len * SR), h = Math.round(0.5 * SR); s.state = { s: P.stats(all, SR, i0, h, eAll), e: P.stats(all, SR, i0 + n - h, h, eAll) } }
  let nb = P.neighborTable(segs);
  const grains = P.grainsFrom(segs), spO = P.avgSpec(monoAll, 0, monoAll.length), bwO = P.bandwidth(spO, SR), rows = []
  for (const kb of C === 2 ? [64, 96, 128, 160] : [32, 48, 64, 96]) { const of = join(W, `${kind}.${kb}.ogg`); enc(raw, C, kb, of); const d = P.mono(decode(of, C, SR)), sp = P.avgSpec(d, 0, Math.min(d.length, monoAll.length)), bytes = readFileSync(of).length
    rows.push({ kbps: kb, lsd_db: P.lsd(spO, sp, SR, 2048, 2000, P.lsdTop(bwO)), bw_hz: P.bandwidth(sp, SR), bytes }); grid.push(`| ${kind} | ${kb} | ${rows.at(-1).lsd_db} | ${rows.at(-1).bw_hz} | ${bwO} | ${Math.round(bytes / 1024 / (tot / SR / 60))} |`) }
  const ch2 = P.gridChoose(rows, bwO), fs = { std: `${kind}.ogg`, hq: `${kind}.hq.ogg` }
  writeFileSync(join(OUT, fs.std), readFileSync(join(W, `${kind}.${ch2.std}.ogg`))); writeFileSync(join(OUT, fs.hq), readFileSync(join(W, `${kind}.${ch2.hq}.ogg`)))
  const bStd = readFileSync(join(OUT, fs.std)), bHq = readFileSync(join(OUT, fs.hq)), used = new Set(segs.map((s) => s.src))
  const sources = srcs.filter((s) => used.has(s.r.id)).map((s) => ({ id: s.r.id, title: s.r.title, creator: RU.creatorOf(s.r), landing: s.r.landing, provider: s.r.provider, license: s.r.license, license_version: s.r.license_version || '', ...s.rb, orig_sha256: s.r.download.sha256, grade: s.r.grade, channels_orig: (s.r.measure || {}).channels || 'unknown', bits_orig: s.bits || 'unknown', peak_dbfs_orig: (s.r.measure || {}).peak_dbfs ?? 'unknown', lossy_orig: !((s.r.measure || {}).lossless), no_training: !!s.r.no_training, human_check: s.r.human ? { rights_ok: s.r.human.rights_ok, at: s.r.human.at, level: s.r.human.level || undefined } : undefined, page_copy: (s.r.page || {}).copy || 'unknown', page_at: (s.r.page || {}).at || 'unknown', third_party: s.r.screen ? { speech: s.r.screen.speech ?? 'unknown', music: s.r.screen.music ?? 'unknown' } : 'unknown' })) /* 12-08 외부 검토 AMB_RIGHTS 챗지피티: 장부에 페이지 저장 날짜 · 제3자 소리(말소리 · 음악) 검사 · 사람 확인 근거 수준 */
  for (const s of sources) credits.push({ kind, ...s })
  const allow = segs.map((sg, i) => i).filter((i) => P.charOk(kind, segs[i])); if (P.KIND_CHAR[kind] && !allow.length) fails.push(`${kind}: 종류다움 점검(무게중심 ≤ ${P.KIND_CHAR[kind].cen} Hz)을 넘은 구간 0 — 재생 묶음은 예전대로 다 씀(귀로 확인 필요)`); else if (allow.length < segs.length) console.log(kind, `종류다움 점검: 구간 ${segs.length - allow.length}개 재생 묶음에서 뺌(무게중심 ${segs.filter((sg, i) => !allow.includes(i)).map((sg) => sg.c).join(' · ')} Hz)`)
  const pIdx = P.playSubset(segs, nb, P.PLAY_SEC, { ok: P.FLOOR_KINDS.includes(kind) ? P.JOIN_FLOOR : P.JOIN_OK, allow }); nb = P.playNeighbors(segs, pIdx, nb); const pFile = `${kind}.play.ogg`, pSegs = []; { let o = 0; const pn = pIdx.reduce((a, i) => a + Math.round(segs[i].len * SR), 0), pAll = Array.from({ length: C }, () => new Float32Array(pn)); for (const i of pIdx) { const i0 = Math.round(segs[i].t0 * SR), n = Math.round(segs[i].len * SR); for (let c = 0; c < C; c++) pAll[c].set(all[c].subarray(i0, i0 + n), o); pSegs.push({ i, t0: +(o / SR).toFixed(4), len: segs[i].len }); o += n } const pr = join(W, kind + '.play.f32'); writeRaw(pr, pAll); enc(pr, C, ch2.std, join(OUT, pFile)); if (ch2.hq !== ch2.std) enc(pr, C, ch2.hq, join(OUT, `${kind}.play.hq.ogg`)) } /* ⓐ-4 재생 묶음(앱이 받는 파일 · 기본 비트레이트) · 12-07 고품질 판(같은 원음 · 같은 구간을 고품질 비트레이트로 — 앱 저장소 docs/research/LOWSPEC_AUDIT_1207.md H5) */
  const bPlay = readFileSync(join(OUT, pFile)), pHq = ch2.hq !== ch2.std ? `${kind}.play.hq.ogg` : pFile, bPlayHq = readFileSync(join(OUT, pHq)), playBlock = { file: pFile, sha256: sha(bPlay), bytes: bPlay.length, kbps: ch2.std, file_hq: pHq, sha256_hq: sha(bPlayHq), bytes_hq: bPlayHq.length, kbps_hq: ch2.hq, sec: +pSegs.reduce((a, q) => a + q.len, 0).toFixed(4), segs: pSegs }
  const st = st95(monoAll), play = +(P.TARGET_DB[kind] - st).toFixed(2)
  pack.kinds[kind] = { file: fs.std, sha256: sha(bStd), bytes: bStd.length, kbps: ch2.std, file_hq: fs.hq, sha256_hq: sha(bHq), bytes_hq: bHq.length, kbps_hq: ch2.hq, channels: C, near, sec: +(tot / SR).toFixed(2), lufs: L1.I, tp_db: L1.TP, play_gain_db: play, target_db: P.TARGET_DB[kind], seg_len: segSec, segments: segs, neighbors: nb, grains, play: playBlock, sources }
  const nbAvg = (Object.values(nb).flat().reduce((a, [, v]) => a + v, 0) / Math.max(1, Object.values(nb).flat().length)).toFixed(2)
  rep.push(`| ${kind} | ${sources.length} | ${segs.length} | ${(tot / SR).toFixed(0)}초 | ${C} | ${ch2.std} · ${ch2.hq} | ${Math.round(bStd.length / 1024)} KB | ${(segs.reduce((a, s) => a + s.own, 0) / segs.length).toFixed(2)} | ${nbAvg} |`)
  console.log(kind, `재생 묶음 ${pIdx.join(',')} · ${playBlock.sec.toFixed(0)}초 · ${Math.round(bPlay.length / 1024)} KB`); console.log(kind, `구간 ${segs.length} · ${(tot / SR).toFixed(0)}초 · ${C}ch · ${ch2.std}/${ch2.hq} kbps · ${Math.round(bStd.length / 1024)} KB · LUFS ${L1.I} · TP ${L1.TP} · 곡 속 ${play} dB`)
}
const chk = P.checkPack(pack, RU.KINDS); if (!chk.ok) { console.log('팩 검사 실패', chk.bad); process.exit(1) }
if (!Object.keys(pack.kinds).length) { console.log('팩에 실을 종류 없음'); process.exit(1) }
writeFileSync(join(OUT, 'manifest.json'), JSON.stringify(pack, null, 1))
writeFileSync(join(OUT, 'credits.json'), JSON.stringify({ format: 'djs-amb-credits/1', made: TODAY, note: '소리마다 권리 근거가 다름 — 이 팩 전체가 앱 라이선스와 같은 것이 아님. 크레딧이 필요한 것(credit_required) · 요청된 것(credit_requested)은 앱 크레딧 화면에 표시. 학습 금지(no_training) 원본은 어떤 모델 학습에도 쓰지 않음.', sources: credits }, null, 1))
writeFileSync(join(OUT, 'licenses', 'README.md'), `# 권리 근거(장면 소리 팩 v3 · ${TODAY})\n\n소리마다 근거가 달라요. 각 소리의 근거 · 원본 페이지 · 원본 sha256 은 \`credits.json\` 에 있고, 원본 페이지 사본은 djs-packs \`amb-v3-ledger\` 가지 \`pages/\` 에 있어요.\n\n- **cc0** — Creative Commons Zero 1.0 Universal(권리 포기): https://creativecommons.org/publicdomain/zero/1.0/legalcode\n- **pdm** — Public Domain Mark 1.0(공유 저작물 표시): https://creativecommons.org/publicdomain/mark/1.0/\n- **us-gov-pd** — 미국 연방 정부 직원이 직무로 만든 저작물(17 U.S.C. §105) · 미국 국립공원관리청 목록 페이지 문구 "public domain" · 크레딧 요청: "National Park Service"(앱 크레딧 화면에 표시)\n- **by** — Creative Commons Attribution(크레딧 · 수정 사실 표시 필수): 소리마다 \`credit_text\`\n\n모든 소리는 원본에서 잘라 내고 20 Hz 고역 통과 · 크기 맞춤 · Opus 로 다시 인코딩했어요(수정 사실).\n`)
const files = readdirSync(OUT).filter((f) => !f.startsWith('.') && f !== 'SHA256SUMS' && f !== 'licenses').sort()
writeFileSync(join(OUT, 'SHA256SUMS'), files.map((f) => `${sha(readFileSync(join(OUT, f)))}  ${f}`).join('\n') + '\n')
writeFileSync(join(OUT, 'README.md'), `# 장면 소리 팩 v3 (djs-amb/2 · ${TODAY})\n\n- 만든 곳: djs-packs \`scripts/amb-pack.mjs\` · 장부 \`amb-v3-ledger\` ${pack.ledger}\n- 종류: ${Object.keys(pack.kinds).join(' · ')} (나머지 종류는 앱이 합성으로)\n- 파일: 종류마다 \`<종류>.ogg\`(기본 · 모든 구간) · \`<종류>.hq.ogg\`(고품질) · \`<종류>.play.ogg\`(앱이 받는 재생 묶음 — 구간 일부 약 64초 · 기본 비트레이트) — Opus VBR 48 kHz · 메타데이터 없음\n- **권리는 소리마다 다름** — \`credits.json\` · \`licenses/README.md\`. 이 팩이 통째로 앱 라이선스를 따르는 것이 아님.\n- 검증: \`SHA256SUMS\` · 매니페스트의 파일 sha256 · 원본 sha256(장부와 같은지 받을 때 확인)\n- 같은 이름 파일을 새 내용으로 바꾸지 않음 — 앱은 커밋을 고정해 받음(새 판 = 새 커밋)\n`)
writeFileSync(join(OUT, 'report.md'), rep.join('\n') + `\n\n${fails.length ? '## 안 쓴 원본\n\n' + fails.map((x) => '- ' + x).join('\n') + '\n' : ''}\n` + grid.join('\n') + '\n')
rmSync(W, { recursive: true, force: true })
console.log(rep.join('\n')); if (fails.length) console.log('안 쓴 원본:\n' + fails.join('\n'))
