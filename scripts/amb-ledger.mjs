// 녹음 팩 v3 ⓐ-2 장면 소리 출처 · 장부 v2 (앱 저장소 docs/research/SCENE_REAL_SYNTH_1204.md 8-4 ⓐ-2 · T10 · T16 · 규칙 scripts/amb-rules.mjs).
//  ① 찾기: 위키미디어 공용 API(파일 원본) + 인터넷 아카이브(항목 라이선스 CC0 · PD · BY — 12-04 외부 검토) + Openverse(위키미디어 쪽만 · 찾기 도구일 뿐 · 프리사운드 미리 듣기는 안 받음 — 약관 · 품질) ② 원본 페이지를 받아 라이선스 문구를 다시 확인 · 페이지 사본(gz) · sha256 · 날짜
//  ③ 원본 통째로 받기(sha256 — 팩 공장 ⓐ-3 이 같은 파일인지 확인) → ffprobe(코덱 · 표본률 · 채널 · 비트레이트 · 길이 · 무손실?) → 측정(앞 180초: 꼭대기 · 클리핑 비율 · 대역 · 크기)
//  ④ 기계 귀(YAMNet — 앱과 같은 전처리 scripts/lib/yamnet.js): 0.48초 창마다 그 종류 같음 · 말소리 · 음악(창 비율 · 말소리 창 시각)
//  ⑤ 제외 규칙 · 원본 등급(A 무손실 · B 손실 고음질 · C 안 씀) · 메타 추정(실내외 · 거리 · 규모 · 밀도) → 장부 한 줄(빈칸 0 검사)
//  ⑥ 검토용 사본(모노 Opus 48 kbps · 45초 — 사람 귀 · 다시 검사용 · 팩엔 안 씀: 팩은 원본에서 한 번만 인코딩 — T6)
//  지난 팩 v2 교훈(12-04 ⓐ-1): 프리사운드 미리 듣기 mp3 → 24 kHz Opus 후보 → 팩 Opus 로 세 번 손실 · 12 kHz 위가 없음 → 원본 우선 · 대역 검사.
//  실행: node scripts/amb-ledger.mjs <출력 폴더> <종류> [최대 후보=24]   (Node 20 · ffmpeg · onnxruntime-node · models/yamnet.onnx · 인터넷)
import { mkdirSync, writeFileSync, readFileSync, existsSync, rmSync, statSync, readdirSync } from 'node:fs'
import { execFileSync, spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { gzipSync } from 'node:zlib'
import { join } from 'node:path'
import { createRequire } from 'node:module'
import * as RU from './amb-rules.mjs'
import * as Y from './lib/yamnet.js'
const T0 = Date.now(), FILE = process.env.LEDGER_FILE /* 시험: 받은 파일 하나만 재고 끝(네트워크 없이) */, OUT = process.argv[2] || 'ledger', KIND = process.argv[3], MAX = +(process.argv[4] || 24), UA = 'djs-amb-ledger/2 (open-source research; github.com/sin1311/djs-packs)', TODAY = new Date().toISOString().slice(0, 10)
if (!RU.KINDS.includes(KIND)) { console.log('종류를 주세요:', RU.KINDS.join(' ')); process.exit(1) }
/* 종류마다 성격이 다른 녹음을 모으는 검색어(T10 — 장소 규모 · 거리 · 밀도 · 실내외가 갈리게) */
const Q = {
  waves: ['ocean waves beach', 'waves on rocks', 'gentle waves shore', 'sea waves distant', 'surf crashing', 'lake waves'],
  rain: ['rain', 'rain on window', 'heavy rain', 'light rain forest', 'rain on tent', 'rain on roof', 'rain city street'],
  wind: ['wind', 'wind in trees', 'wind howling', 'wind field', 'gentle breeze leaves', 'wind mountain'],
  city: ['city ambience', 'street traffic', 'distant traffic', 'city park ambience', 'urban ambience night', 'traffic road'],
  birds: ['birds', 'birdsong forest', 'dawn chorus', 'birds morning garden', 'birds park', 'songbirds'],
  stream: ['stream', 'creek', 'brook', 'river flowing', 'small waterfall', 'water stream forest'],
  fire: ['campfire', 'fireplace', 'fire crackling', 'bonfire', 'wood stove fire'],
  thunder: ['thunder', 'thunderstorm', 'distant thunder', 'thunder rain storm', 'thunderclap', 'thunder clap', 'thunder crack', 'lightning strike', 'close thunder', 'lightning'], /* 12-06 뒤 여섯 = 가까운 낙뢰 균열음(앱 EAR_AMB10 3-1 — 팩 천둥은 굴림뿐이라 노트북에서 "바람") · 균열 층 재료는 measure.crack · crack_excluded 로 따로 판정 */
  insects: ['crickets', 'crickets night', 'cicadas', 'insects night', 'summer night ambience insects'],
  typing: ['keyboard typing', 'typing computer', 'mechanical keyboard', 'typewriter'],
  paper: ['page turning', 'paper rustle', 'book pages', 'newspaper pages', 'paper handling'],
  cups: ['cup clink', 'tea cup saucer', 'glass clink', 'spoon stirring cup', 'dishes kitchen'],
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms)), sha = (b) => createHash('sha256').update(b).digest('hex')
let gap = 0 /* 12-04 첫 엄격 실행에서 위키미디어 받기 104개가 429 · 5xx 로 "다시 해도 실패" — 서버가 말한 만큼(Retry-After) 기다리고 · 받기 사이 간격을 늘림 */
async function get(u, { json = false, bin = false, max = 800e6 } = {}) { /* 12-04 160 MB → 800 MB: 긴 무손실 원본(키보드 771초 WAV 272 MB)을 크기 때문에 놓쳤음 · 측정은 앞 180초만이라 메모리는 그대로 */
  let last = ''
  for (let k = 0; k < 5; k++) {
    try { if (bin && gap) await sleep(gap)
      const r = await fetch(u, { headers: { 'User-Agent': UA }, redirect: 'follow', signal: AbortSignal.timeout(180000) })
      if (r.status === 429 || r.status >= 500) { last = 'HTTP ' + r.status; const ra = +(r.headers.get('retry-after') || 0); gap = Math.min(20000, Math.max(gap, 3000) * 1.5); await sleep(Math.min(120000, Math.max(ra * 1000, 15000 * 2 ** k))); continue }
      if (!r.ok) return { err: 'HTTP ' + r.status }
      const n = +(r.headers.get('content-length') || 0); if (n > max) return { err: '너무 큼 ' + Math.round(n / 1e6) + ' MB' }
      if (json) return { v: await r.json() }
      const b = Buffer.from(await r.arrayBuffer()); if (b.length > max) return { err: '너무 큼' }
      return { v: bin ? b : b.toString('utf8'), type: r.headers.get('content-type') || '' }
    } catch (e) { last = String(e).slice(0, 120); if (k === 4) return { err: last }; await sleep(5000 * (k + 1)) }
  }
  return { err: '다시 해도 실패(' + last + ')' }
}
/* ① 찾기 */
const cands = [], seen = new Set(), ONLY_CUR = process.env.SOURCES === 'curated' /* 12-05 손으로 고른 출처만(나머지는 합칠 때 앞 장부에서 이어 실음) */
const push = (c) => { const key = c.landing || c.url; if (!key || seen.has(key)) return; seen.add(key); cands.push(c) }
for (const q of FILE || ONLY_CUR ? [] : Q[KIND]) {
  const ov = await get(`https://api.openverse.org/v1/audio/?q=${encodeURIComponent(q)}&license=cc0,pdm,by&source=wikimedia_audio&page_size=20&mature=false`, { json: true }); await sleep(4000)
  for (const it of (ov.v && ov.v.results) || []) push({ via: 'openverse', q, id: 'ov-' + it.id, title: it.title || '', creator: it.creator || 'unknown', creator_url: it.creator_url || '', provider: it.provider || it.source || 'unknown', landing: it.foreign_landing_url || '', url: it.url || '', license: it.license || '', license_version: it.license_version || '', license_url: it.license_url || '', tags: (it.tags || []).map((t) => t.name), description: '', duration_hint: (it.duration || 0) / 1000 })
  const cm = await get(`https://commons.wikimedia.org/w/api.php?action=query&format=json&generator=search&gsrnamespace=6&gsrlimit=20&gsrsearch=${encodeURIComponent(q + ' filetype:audio')}&prop=imageinfo&iiprop=url|mime|size|sha1|extmetadata&iiextmetadatafilter=LicenseShortName|LicenseUrl|Artist|ImageDescription|Categories`, { json: true }); await sleep(1500)
  for (const p of Object.values((cm.v && cm.v.query && cm.v.query.pages) || {})) { const ii = (p.imageinfo || [])[0]; if (!ii) continue; const em = ii.extmetadata || {}, ls = String((em.LicenseShortName || {}).value || ''), strip = (h) => String(h || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim()
    const lic = /^cc0/i.test(ls) ? 'cc0' : /public domain|^pd/i.test(ls) ? 'pdm' : (ls.match(/^CC (BY(?:-[A-Z]+)*) ([\d.]+)/i) || []).length ? ls.match(/^CC (BY(?:-[A-Z]+)*)/i)[1].toLowerCase() : ls.toLowerCase()
    push({ via: 'commons', q, id: 'wm-' + p.pageid, title: p.title.replace(/^File:/, ''), creator: strip((em.Artist || {}).value) || 'unknown', creator_url: '', provider: 'wikimedia_commons', landing: ii.descriptionurl, url: ii.url, license: lic, license_version: (ls.match(/([\d.]+)$/) || [])[1] || '', license_url: (em.LicenseUrl || {}).value || '', tags: strip((em.Categories || {}).value).split('|').filter(Boolean), description: strip((em.ImageDescription || {}).value).slice(0, 400), commons_sha1: ii.sha1, bytes_hint: ii.size }) }
}
/* 인터넷 아카이브(12-04 외부 검토 — 항목 메타데이터에 CC0 · 공유 저작물 · CC BY 가 적힌 것만 · 파일은 처리할 때 메타데이터에서 무손실 먼저) */
const iaLic = (u) => /publicdomain\/zero/i.test(u) ? 'cc0' : /publicdomain\/mark/i.test(u) ? 'pdm' : /licenses\/by\/[\d.]+\/?$/i.test(u) ? 'by' : 'unknown:' + u
for (const q of FILE || ONLY_CUR ? [] : Q[KIND].slice(0, 4)) {
  const ia = await get(`https://archive.org/advancedsearch.php?q=${encodeURIComponent(`(${q}) AND mediatype:(audio)`)}&fl[]=identifier&fl[]=title&fl[]=creator&fl[]=licenseurl&fl[]=subject&fl[]=description&rows=500&sort[]=downloads+desc&sort[]=identifier+asc&output=json`, { json: true }); await sleep(1500) /* 12-04 순서 고정(내려받기 많은 순 · 같으면 이름) · 500개(전엔 60개 · 순서 없음 → 실행마다 후보가 달라져 새 항목 하나를 잃음) · 라이선스는 받은 뒤 걸러요(검색식 앞 별표가 안 먹어 12-04 첫 실행 후보 0) */
  const docs = ((ia.v && ia.v.response && ia.v.response.docs) || []).filter((d) => /publicdomain|licenses\/by\/[\d.]+\/?$/i.test(String(d.licenseurl || ''))); console.log('archive', JSON.stringify(q), ia.err || `${((ia.v && ia.v.response && ia.v.response.docs) || []).length} → CC0 · PD · BY ${docs.length}`)
  for (const d of docs) { const arr = (v) => (Array.isArray(v) ? v : v ? [v] : []).map(String)
    push({ via: 'archive', q, id: 'ia-' + d.identifier, ia: d.identifier, title: arr(d.title)[0] || d.identifier, creator: arr(d.creator)[0] || 'unknown', creator_url: '', provider: 'internet_archive', landing: `https://archive.org/details/${d.identifier}`, url: '', license: iaLic(arr(d.licenseurl)[0] || ''), license_version: (arr(d.licenseurl)[0] || '').match(/\/([\d.]+)\/?$/)?.[1] || '', license_url: arr(d.licenseurl)[0] || '', tags: arr(d.subject), description: arr(d.description).join(' ').replace(/<[^>]+>/g, ' ').slice(0, 400) }) }
}
async function iaFile(id) { /* 무손실(flac · wav · aiff) 먼저 · 160 MB 이하 */
  const md = await get(`https://archive.org/metadata/${id}`, { json: true }); if (md.err) return { err: md.err }
  const fs = (md.v.files || []).filter((f) => +f.size <= 800e6 && /flac|wav|aiff|ogg|mp3/i.test(f.format || ''))
  const pick = fs.find((f) => /flac|wav|aiff/i.test(f.format)) || fs.find((f) => /ogg/i.test(f.format)) || fs.find((f) => /mp3/i.test(f.format))
  return pick ? { url: `https://archive.org/download/${id}/${pick.name.split('/').map(encodeURIComponent).join('/')}`, file: pick.name, format: pick.format, files: fs.length } : { err: '오디오 파일 없음' }
}
/* 12-05 ⓐ-2b 손으로 고른 출처(앱 저장소 SCENE_REAL_SYNTH 8-9): ① BigSoundBank — 한 사람(Joseph SARDIN)이 녹음해 소리마다 CC0 로 낸 곳 · 페이지만 확인(robots.txt 가 소리 파일 /UPLOAD/ 를 모든 로봇에 막음 · ai.txt 학습 금지 → 파일은 사람이 받음) ② 미국 국립공원관리청 소리 목록 — 목록 페이지에 "공유 저작물" 문구 · 크레딧이 NPS 만인 것만 그 근거가 닿음(공동 크레딧은 사람 확인). 검색 · 페이지는 2초 간격 */
const NPS_PAGE = { waves: /ocean|surf|wave|soundscape/, rain: /rain|soundscape/, wind: /wind|soundscape/, city: /city|traffic/, birds: /dawnchorus|birdchorus|soundscape/, stream: /stream|creek|river|soundscape/, fire: /fire|soundscape/, thunder: /thunder|soundscape/, insects: /cricket|grasshopper|cicada|insect|soundscape/ }
const NPS_RE = { waves: /\bocean|\bsurf\b|\bwaves?\b/i, rain: /\brain/i, wind: /\bwind\b/i, city: /traffic|\bcity\b|\bstreet\b/i, birds: /dawn ?chorus|bird ?chorus|birdsong|\bbirds\b/i, stream: /stream|creek|brook|river|trickl|waterfall/i, fire: /\bfire\b|woodstove|campfire|flames/i, thunder: /thunder/i, insects: /cricket|cicada|insect|grasshopper|katydid/i }
const CUR = { bsb: 0, nps: 0, nps_pages: 0, errors: [] }
if (!FILE && process.env.CURATED !== 'no') {
  mkdirSync(join(OUT, 'pages'), { recursive: true })
  for (const q of Q[KIND]) { const r = await get('https://bigsoundbank.com/search?q=' + encodeURIComponent(q)); await sleep(2000); if (r.err) { CUR.errors.push('bsb ' + q + ' ' + r.err); continue }
    for (const m of r.v.matchAll(/href='\/([a-z0-9-]+-s(\d+))\.html'[^>]*>(?!more\b)([^<]{2,120})</gi)) { const n = cands.length; push({ via: 'bsb', q, id: 'bsb-' + m[2], title: m[3].trim(), creator: 'Joseph SARDIN', creator_url: 'https://bigsoundbank.com/about.html', provider: 'bigsoundbank', landing: `https://bigsoundbank.com/${m[1]}.html`, url: '', license: 'cc0', license_version: '1.0', license_url: 'https://bigsoundbank.com/licenses.html', tags: [q], description: '' }); CUR.bsb += cands.length - n } }
  if (NPS_PAGE[KIND]) { const pages = new Map()
    for (const [i, [u, re]] of [['https://www.nps.gov/subjects/sound/gallery.htm', /\/subjects\/sound\/sounds-[a-z0-9_-]+\.htm/g], ['https://www.nps.gov/yell/learn/photosmultimedia/soundlibrary.htm', /\/yell\/learn\/photosmultimedia\/sounds-[a-z0-9_-]+\.htm/g]].entries()) {
      const r = await get(u); await sleep(2000); if (r.err) { CUR.errors.push('nps ' + u + ' ' + r.err); continue }
      const ok = RU.npsStatementOk(r.v), h = sha(r.v), copy = `pages/nps-statement-${i}.html.gz`; writeFileSync(join(OUT, copy), gzipSync(r.v))
      const t = r.v.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' '), at = t.search(/public domain/i), st = { url: u, ok, sha256: h, copy, at: TODAY, excerpt: at < 0 ? '' : t.slice(Math.max(0, at - 120), at + 140).trim() }
      for (const m of r.v.matchAll(re)) { const pu = 'https://www.nps.gov' + m[0]; if (NPS_PAGE[KIND].test(m[0]) && !pages.has(pu)) pages.set(pu, st) } }
    for (const [pu, st] of pages) { const r = await get(pu); await sleep(2000); CUR.nps_pages++; if (r.err) { CUR.errors.push('nps ' + pu + ' ' + r.err); continue }
      for (const b of RU.npsBlocks(r.v)) { if (!NPS_RE[KIND].test(`${b.title} ${b.caption} ${b.file}`) || cands.some((x) => x.url === b.url)) continue
        push({ via: 'nps', q: pu.split('/').pop(), id: 'nps-' + b.file.replace(/\.mp3$/i, ''), title: (b.title + (b.caption ? ' — ' + b.caption : '')).slice(0, 200), creator: b.credit || 'unknown', creator_url: '', provider: 'nps_gov', landing: pu + '#' + b.file, url: b.url, license: st.ok ? 'pd' : 'unknown:목록 페이지 공유 저작물 문구 없음', license_version: '', license_url: st.url, tags: [KIND], description: b.caption.slice(0, 400), nps: { statement: st, credit: b.credit, date: b.date || 'unknown' } }); CUR.nps++ } } }
  console.log(KIND, '손으로 고른 출처 후보', JSON.stringify(CUR))
}
console.log(KIND, '후보', cands.length)
/* 기계 귀 준비 */
const require = createRequire(import.meta.url), ort = require('onnxruntime-node'), MD = process.env.YAMNET_DIR || 'models'
const NJ = JSON.parse(readFileSync(join(MD, 'yamnet-classes.json'), 'utf8')), names = Array.isArray(NJ) ? NJ : NJ.names || NJ.classes || Object.values(NJ), sess = await ort.InferenceSession.create(join(MD, 'yamnet.onnx')), inN = sess.inputNames[0], outN = sess.outputNames[0]
const TARGET = { waves: ['Waves, surf', 'Ocean'], rain: ['Rain', 'Rain on surface', 'Raindrop'], wind: ['Wind', 'Wind noise (microphone)', 'Rustling leaves'], city: ['Traffic noise, roadway noise', 'Vehicle', 'Car passing by', 'Car'], birds: ['Bird vocalization, bird call, bird song', 'Bird', 'Chirp, tweet'], stream: ['Stream', 'Waterfall', 'Water'], fire: ['Fire', 'Crackle'], thunder: ['Thunder', 'Thunderstorm'], insects: ['Cricket', 'Insect'], typing: ['Typing', 'Computer keyboard', 'Typewriter'], paper: ['Rustle', 'Crumpling, crinkling'], cups: ['Chink, clink', 'Glass', 'Dishes, pots, and pans', 'Cutlery, silverware'] } /* 앱 scripts/amb-judge.mjs 와 같음 */
const OWN_EXTRA = RU.OWN_EXTRA /* 12-06 바람 — 설명은 amb-rules.mjs */
const ix = (ns) => ns.map((n) => names.indexOf(n)).filter((i) => i >= 0), SPEECH = ix(['Speech', 'Conversation', 'Narration, monologue', 'Child speech, kid speaking', 'Male speech, man speaking', 'Female speech, woman speaking']), MUSIC = ix(['Music', 'Musical instrument', 'Singing'])
async function screen(f) {
  const b = execFileSync('ffmpeg', ['-v', 'error', '-t', '180', '-i', f, '-ac', '1', '-ar', '16000', '-f', 'f32le', '-'], { maxBuffer: 1 << 28 }), x = new Float32Array(b.buffer, b.byteOffset, b.length >> 2)
  let p = 0; for (const v of x) p = Math.max(p, Math.abs(v)); const y = Float32Array.from(x, (v) => v * (p > 0 ? 0.5 / p : 1))
  const fr = await Y.readSounds(y, async (data, n) => { const r = await sess.run({ [inN]: new ort.Tensor('float32', new Float32Array(data), [n, 96, 64]) }); return { scores: r[outN].data } })
  const mx = (pp, I) => Math.max(0, ...I.map((i) => pp[i])), own = ix([...TARGET[KIND], ...(OWN_EXTRA[KIND] || [])]), oth = Object.entries(TARGET).filter(([k]) => k !== KIND).map(([, v]) => ix(v))
  let o = 0, sp = 0, mu = 0; const spT = []
  for (const f2 of fr) { const a = mx(f2.p, own); if (a > 0.1 && oth.every((I) => a >= mx(f2.p, I))) o++; if (mx(f2.p, SPEECH) >= 0.3) { sp++; spT.push(f2.t) } if (mx(f2.p, MUSIC) >= 0.3) mu++ }
  const N = Math.max(1, fr.length); return { frames: fr.length, own_share: +(o / N).toFixed(3), speech: +(sp / N).toFixed(3), music: +(mu / N).toFixed(3), speech_t: spT.slice(0, 40) }
}
/* 측정: 앞 180초 · 원래 채널 · 48 kHz 로 대역(4 ~ 8 kHz 평균보다 50 dB 안쪽인 가장 높은 500 Hz 띠) */
function fft(re, im) { const n = re.length; for (let i = 1, j = 0; i < n; i++) { let bit = n >> 1; for (; j & bit; bit >>= 1) j ^= bit; j ^= bit; if (i < j) { [re[i], re[j]] = [re[j], re[i]]; [im[i], im[j]] = [im[j], im[i]] } }
  for (let len = 2; len <= n; len <<= 1) { const a = -2 * Math.PI / len, wr = Math.cos(a), wi = Math.sin(a); for (let i = 0; i < n; i += len) { let cr = 1, ci = 0; for (let k = 0; k < len / 2; k++) { const ur = re[i + k], ui = im[i + k], vr = re[i + k + len / 2] * cr - im[i + k + len / 2] * ci, vi = re[i + k + len / 2] * ci + im[i + k + len / 2] * cr; re[i + k] = ur + vr; im[i + k] = ui + vi; re[i + k + len / 2] = ur - vr; im[i + k + len / 2] = ui - vi; const t = cr * wr - ci * wi; ci = cr * wi + ci * wr; cr = t } } } }
function measure(f, probe) {
  const st = probe.streams.find((s) => s.codec_type === 'audio') || {}, ch = +st.channels || 1, srO = +st.sample_rate || 0
  const b = execFileSync('ffmpeg', ['-v', 'error', '-t', '180', '-i', f, '-ac', String(Math.min(2, ch)), '-ar', '48000', '-f', 'f32le', '-'], { maxBuffer: 1 << 30 }), x = new Float32Array(b.buffer, b.byteOffset, b.length >> 2), C = Math.min(2, ch)
  let pk = 0, cl = 0; for (const v of x) { const a = Math.abs(v); if (a > pk) pk = a; if (a >= 0.999) cl++ }
  const n = Math.floor(x.length / C), y = new Float32Array(n); for (let i = 0; i < n; i++) { let s = 0; for (let c = 0; c < C; c++) s += x[i * C + c]; y[i] = s / C }
  /* 좌우 상관(위상 반전 r < 0 = 모노 합치면 사라짐) · DC */
  let rLR = null, dc = 0; { const mu = [0, 0]; for (let i = 0; i < n; i++) for (let c = 0; c < C; c++) mu[c] += x[i * C + c] / n; dc = Math.max(...mu.slice(0, C).map(Math.abs))
    if (C === 2) { let sxy = 0, sxx = 0, syy = 0; for (let i = 0; i < n; i++) { const a = x[2 * i] - mu[0], d = x[2 * i + 1] - mu[1]; sxy += a * d; sxx += a * a; syy += d * d } rLR = +(sxy / Math.sqrt(sxx * syy + 1e-30)).toFixed(3) } }
  /* 끊김: 100 ms 창 RMS −70 dBFS 아래가 앞뒤 무음 빼고 가장 길게 이어진 초 */
  const W = 4800, nW = Math.floor(n / W), sil = []; for (let w = 0; w < nW; w++) { let s = 0; for (let i = w * W; i < (w + 1) * W; i++) s += y[i] * y[i]; sil.push(10 * Math.log10(s / W + 1e-30) < -70) }
  let a0 = sil.indexOf(false), a1 = sil.lastIndexOf(false), run = 0, best = 0; for (let w = Math.max(0, a0); w <= a1; w++) { run = sil[w] ? run + 1 : 0; best = Math.max(best, run) }
  /* 띠 에너지(4096 FFT · 홉 2048 ≈ 43 ms): 대역 · 초저역 비(바람 마이크) · 저역 단독 튐(손 잡음) */
  const N = 4096, P = new Float64Array(N / 2), bin = 48000 / N, fr = [], idx = (f0, f1) => [Math.floor(f0 / bin), Math.min(N / 2, Math.ceil(f1 / bin))]
  const [s0, s1] = idx(20, 100), [m0, m1] = idx(300, 3000), [l0, l1] = idx(30, 250), [h0, h1] = idx(2000, 8000), win = Float64Array.from({ length: N }, (_, i) => 0.5 - 0.5 * Math.cos(2 * Math.PI * i / N))
  for (let o = 0; o + N <= n; o += 2048) { const re = new Float64Array(N), im = new Float64Array(N); for (let i = 0; i < N; i++) re[i] = y[o + i] * win[i]; fft(re, im); const e = { s: 0, m: 0, l: 0, h: 0, t: o / 48000 }; for (let i = 0; i < N / 2; i++) { const pw = re[i] * re[i] + im[i] * im[i]; P[i] += pw; if (i >= s0 && i < s1) e.s += pw; if (i >= m0 && i < m1) e.m += pw; if (i >= l0 && i < l1) e.l += pw; if (i >= h0 && i < h1) e.h += pw } fr.push(e) }
  const band = (f0, f1) => { let s = 0, k = 0; for (let i = Math.floor(f0 / bin); i < Math.min(N / 2, Math.ceil(f1 / bin)); i++) { s += P[i]; k++ } return 10 * Math.log10(s / Math.max(1, k) + 1e-30) }
  const ref = band(4000, 8000); let bw = 0; for (let fq = 23500; fq >= 2000; fq -= 500) if (band(fq, fq + 500) >= ref - 50) { bw = fq + 500; break }
  if (srO) bw = Math.min(bw, srO / 2)
  const dB = (v) => 10 * Math.log10(v + 1e-30), med = (a) => { const s = [...a].sort((p, q) => p - q); return s[Math.floor(s.length / 2)] || 0 }, pct = (a, q) => { const s = [...a].sort((p, q2) => p - q2); return s[Math.floor(q * (s.length - 1))] || 0 }
  const fa = fr.filter((e) => dB(e.m + e.h) > -90) /* 무음 창은 빼고(끊김 검사가 따로 잡음) */
  const S = fa.reduce((a, e) => a + e.s, 0), M = fa.reduce((a, e) => a + e.m, 0), subDb = fa.map((e) => dB(e.s)), mu = subDb.reduce((a, v) => a + v, 0) / Math.max(1, subDb.length)
  const rSub = +(dB(S) - dB(M)).toFixed(1), subSd = +Math.sqrt(subDb.reduce((a, v) => a + (v - mu) ** 2, 0) / Math.max(1, subDb.length)).toFixed(1)
  const lo = fa.map((e) => dB(e.l)), hi = fa.map((e) => dB(e.h)), mLo = med(lo), mHi = med(hi); let hits = 0, ev = 0, hr = 0; const evT = []; for (let i = 0; i <= fa.length; i++) { const h = i < fa.length && lo[i] > mLo + 15 && hi[i] < mHi + 3; if (h) { hits++; hr++ } else { if (hr > 0 && hr <= 8) { ev++; if (evT.length < 20) evT.push(+(fa[i - hr].t || 0).toFixed(1)) } hr = 0 } } /* 손 잡음 = 짧은 저역 툭(창 8개 ≈ 0.34초 이하) — 더 길게 이어지는 저역 부풂(먼 천둥 · 파도 밀림)은 손이 아님(12-04 — 천둥에도 검사를 켜며 고침) */
  /* 전기 험(16384 FFT · 2.9 Hz): 50 · 60 Hz 와 2 · 3배 돌출 dB */
  const NH = 16384, PH = new Float64Array(NH / 2), K = Math.min(40, Math.max(1, Math.floor(n / NH))); for (let k = 0; k < K; k++) { const o = Math.floor(k * Math.max(0, n - NH) / Math.max(1, K - 1)), re = new Float64Array(NH), im = new Float64Array(NH); for (let i = 0; i < NH && o + i < n; i++) re[i] = y[o + i] * (0.5 - 0.5 * Math.cos(2 * Math.PI * i / NH)); fft(re, im); for (let i = 0; i < NH / 2; i++) PH[i] += re[i] * re[i] + im[i] * im[i] }
  const hb = 48000 / NH, pkAt = (f0) => { let m = 0; for (let i = Math.floor((f0 - 1.5) / hb); i <= Math.ceil((f0 + 1.5) / hb); i++) m = Math.max(m, PH[i]); let s = 0, c = 0; for (const [u, v] of [[f0 - 18, f0 - 7], [f0 + 7, f0 + 18]]) for (let i = Math.ceil(u / hb); i <= Math.floor(v / hb); i++) /* 옆 띠는 ±7 Hz 밖부터(한 창의 주엽 ±2 칸 = ±5.9 Hz 새어 나옴 — 외부 답 ±4 Hz 는 이 해상도에서 너무 가까움) */ { s += PH[i]; c++ } return dB(m) - dB(s / c) }
  const hum = [50, 60].map((f0) => ({ f0, d: pkAt(f0), h: Math.max(pkAt(2 * f0), pkAt(3 * f0)) })).sort((p, q) => q.d - p.d)[0]
  /* 잔향(앞 60초): 25 ms 창 · 홉 6.25 ms 포락선 → 250 ms 직선 맞춤(r² 0.9 이상 · 하강) 기울기의 10 백분위 → RT60 = −60 / 기울기 · 맞는 창 20개 미만이면 모름 */
  let rt60 = null; { const E = [], wl = 1200, hp = 300, lim = Math.min(n, 60 * 48000); for (let o = 0; o + wl <= lim; o += hp) { let s = 0; for (let i = o; i < o + wl; i++) s += y[i] * y[i]; E.push(dB(s / wl)) } const floor = pct(E, 0.05), sl = [], L2 = 40, tt = Array.from({ length: L2 }, (_, i) => i * hp / 48000), tm = tt.reduce((a, v) => a + v, 0) / L2
    for (let i = 0; i + L2 <= E.length; i += 8) { if (E[i] < floor + 20) continue; let em = 0; for (let j = 0; j < L2; j++) em += E[i + j] / L2; let sxy = 0, sxx = 0, syy = 0; for (let j = 0; j < L2; j++) { const dt = tt[j] - tm, de = E[i + j] - em; sxy += dt * de; sxx += dt * dt; syy += de * de } const slope = sxy / sxx, r2 = (sxy * sxy) / (sxx * syy + 1e-30); if (slope < 0 && r2 >= 0.9) sl.push(slope) }
    if (sl.length >= 20) rt60 = +(-60 / pct(sl, 0.1)).toFixed(2) }
  /* 메타데이터 흔적(상용 효과음 라이브러리 · 권리 유보 문구) */
  const tags = JSON.stringify({ ...(probe.format.tags || {}), ...(st.tags || {}) }), lib = RU.libTag({ ...(probe.format.tags || {}), ...(st.tags || {}) })
  const lu = spawnSync('ffmpeg', ['-hide_banner', '-nostats', '-t', '180', '-i', f, '-af', 'ebur128', '-f', 'null', '-'], { encoding: 'utf8' }), I = +((lu.stderr || '').match(/I:\s+(-?[\d.]+) LUFS\s*\n\s*Threshold/) || [])[1]
  const codec = st.codec_name || 'unknown', lossless = /^(pcm_|flac|alac|wavpack|ape|tta)/.test(codec)
  return { codec, sr: srO, channels: ch, bitrate_kbps: Math.round((+st.bit_rate || +probe.format.bit_rate || 0) / 1000), duration: +(+probe.format.duration || 0).toFixed(1), lossless, peak_dbfs: +(20 * Math.log10(pk + 1e-9)).toFixed(1), clip_ratio: +(cl / Math.max(1, x.length)).toFixed(5), bandwidth_hz: bw, lufs: Number.isFinite(I) ? I : -99,
    stereo_r: rLR, dc_dbfs: +(20 * Math.log10(dc + 1e-9)).toFixed(1), dropout_s: +(best * 0.1).toFixed(1), lead_sil_s: +(Math.max(0, a0) * 0.1).toFixed(1), tail_sil_s: +(a1 >= 0 ? (nW - 1 - a1) * 0.1 : 0).toFixed(1),
    r_sub_db: rSub, sub_sd_db: subSd, handling_spike_db: +(pct(lo, 0.99) - mLo).toFixed(1), handling_events: ev, handling_t: evT, hum_f0: hum.f0, hum_db: +hum.d.toFixed(1), hum_harm_db: +hum.h.toFixed(1), rt60_s: rt60, lib_tag: lib, tags_text: tags.slice(0, 300), ...(KIND === 'thunder' ? { crack: RU.crackOf(y, 48000) } : {}) } /* 12-06 천둥만 균열음 모양(앞 180초) */
}
if (FILE) { const probe = JSON.parse(execFileSync('ffprobe', ['-v', 'error', '-show_streams', '-show_format', '-of', 'json', FILE], { encoding: 'utf8' })), m = measure(FILE, probe); console.log(JSON.stringify({ measure: m, grade: RU.sourceGrade(m), screen: await screen(FILE) })); process.exit(0) }
/* ② ~ ⑥ */
const recs = [], W = join(OUT, 'work'); mkdirSync(W, { recursive: true }); mkdirSync(join(OUT, 'pages'), { recursive: true }); mkdirSync(join(OUT, 'review', KIND), { recursive: true })
const order = cands.map((c, i) => [c, (c.via === 'openverse' ? 1 : 0) + (RU.licenseTier(c.license) === 1 ? 0 : 2) + i / 1000]).sort((a, b) => a[1] - b[1]).map(([c]) => c) /* 위키미디어 · 인터넷 아카이브(원본 파일) · CC0 먼저 */
const BUDGET = +(process.env.BUDGET_MIN || 58) * 60000; let unseen = 0, unseenMax = 0 /* 12-04 시냇물 후보 141개로 70분 시간 끝에 걸려 결과를 잃음 — 예산이 끝나면 지금까지를 적고 멈춤 */
const later = [], PREV = process.env.PREV_LEDGER, done = new Set(); let resumed = 0 /* 12-04 이어 하기: 앞 장부에서 이미 받아 잰 후보는 건너뜀(합칠 때 앞 장부에서 이어 실고 지금 규칙으로 다시 판정) — 상한에 걸린 종류를 처음부터 다시 받지 않게 */
if (PREV && existsSync(PREV)) { try { for (const r of JSON.parse(readFileSync(PREV, 'utf8')).recs || []) if (r.download && /^[0-9a-f]{64}$/.test(r.download.sha256 || '') && r.measure && r.measure.duration != null && !r.measure.lib_tag && !(process.env.REMEASURE_XMP && /XMP/.test(r.measure.tags_text || ''))) done.add(r.id) } /* 12-05 옛 라이브러리 흔적 검출(16진 ID 속 "bbc")에 걸린 원본은 다시 받아 잼 */ catch (e) { console.log('앞 장부 못 읽음', String(e).slice(0, 80)) } console.log(KIND, '앞 장부에서 받아 잰 후보', done.size) }
for (const c of order) {
  if (done.has(c.id)) { resumed++; continue }
  if (Date.now() - T0 > BUDGET) { unseen++; continue }
  if (recs.filter((r) => r.download && /^[0-9a-f]{64}$/.test(r.download.sha256 || '')).length >= MAX) { unseenMax++; continue } /* 실제로 받은 원본만 셈(미리 빠진 후보 · 받기 실패는 안 셈) · 12-04 상한에 걸린 뒤 남은 후보도 셈(전엔 말없이 멈춤) */
  const rec = { kind: KIND, ...c, tier: RU.licenseTier(c.license, c.license_version), checked_at: TODAY }
  const pre = RU.exclude({ ...rec, measure: null, screen: null, page: null }, { final: false }).filter((w) => !/^인터넷 아카이브|^사람 확인 필요/.test(w)) /* 아카이브 · 사람 확인 보류는 받아서 재 둠 — 품질이 되는 것만 사람 권리 확인 목록으로 */
  if (pre.length) { recs.push(fill(rec, pre)); continue } /* 라이선스 · 낱말로 이미 빠짐 — 받지 않음 */
  const pg = await get(c.landing); await sleep(1200)
  if (pg.err) rec.page = { ok: false, why: '페이지 못 엶 ' + pg.err, at: TODAY }
  else { const h = sha(pg.v); let lo
    if (c.via === 'bsb') { lo = RU.bsbPage(pg.v); if (lo.ok) { c.url = rec.url = lo.url; rec.bsb = { author: lo.author || 'unknown', tech: lo.tech }; rec.creator = RU.creatorOf(rec); if (lo.hold) rec.hold = lo.hold } } /* 그 소리의 CC0 줄 · 무손실 원본 주소를 페이지에서 */
    else if (c.via === 'nps') { const b = RU.npsBlocks(pg.v).find((x) => x.url === c.url); lo = !b ? { ok: false, why: '페이지에 그 오디오 없음' } : !c.nps.statement.ok ? { ok: false, why: '목록 페이지에 공유 저작물 문구 없음' } : { ok: true, excerpt: `${c.nps.statement.excerpt} | 이 소리 Credit / Author: ${b.credit || '없음'}` }; if (b && !RU.npsCreditOk(b.credit)) rec.hold = `크레딧에 NPS 밖 이름(${b.credit || '없음'}) — 공동 · 외부 녹음이면 연방 공유 저작물 근거가 다 닿지 않음` }
    else lo = RU.licenseOnPage(pg.v, rec.tier)
    writeFileSync(join(OUT, 'pages', rec.id + '.html.gz'), gzipSync(pg.v)); rec.page = lo.ok ? { ok: true, sha256: h, excerpt: lo.excerpt, at: TODAY, copy: `pages/${rec.id}.html.gz` } : { ok: false, why: lo.why, sha256: h, at: TODAY, copy: `pages/${rec.id}.html.gz` } }
  if (!rec.page.ok) { recs.push(fill(rec, RU.exclude(rec))); continue }
  if (c.via === 'bsb') { rec.no_training = true; const num = rec.id.slice(4), MD2 = process.env.MANUAL_DIR || 'amb-manual', mf = existsSync(MD2) ? readdirSync(MD2).find((f) => new RegExp('(^|[^0-9])0*' + +num + '\\.(flac|wav|aiff?)$', 'i').test(f)) : '' /* 사람이 페이지에서 받아 amb-manual/<번호>.flac 로 넣은 파일 */
    if (mf) { const b = readFileSync(join(MD2, mf)); rec.manual_file = { name: mf, by: 'human', note: '사람이 빅사운드뱅크 페이지에서 받음(로봇 받기 아님)' }; await measureInto(rec, c, { v: b, type: 'audio/' + mf.split('.').pop() }); continue }
    rec.download = { sha256: 'none', why: '자동 받기 안 함 — robots.txt 가 /UPLOAD/(소리 파일)를 모든 로봇에 막음 · ai.txt: 소리 파일 학습 금지(2026-11-17) · 사람이 받아 넣으면 같은 검사' }; recs.push(fill(rec, ['사람 받기 필요 — 빅사운드뱅크는 소리 파일 자동 받기를 막음(robots.txt · ai.txt) · 페이지 라이선스는 확인됨'])); continue } /* 12-05: 페이지는 열려 있고 파일만 막힘 — 파일 주소 · 기술 정보만 적고 받지 않음 */
  if (c.ia) { const r = await iaFile(c.ia); if (r.err) { rec.download = { sha256: 'none', why: r.err }; recs.push(fill(rec, ['받기 실패 ' + r.err])); continue } c.url = rec.url = r.url; rec.ia_file = { name: r.file, format: r.format, audio_files: r.files } }
  const dl = await get(c.url, { bin: true }); if (dl.err) { if (/HTTP (429|5\d\d)/.test(dl.err)) { later.push([c, rec]); continue } rec.download = { sha256: 'none', why: dl.err }; recs.push(fill(rec, ['받기 실패 ' + dl.err])); continue }
  await measureInto(rec, c, dl)
}
/* 12-04 뒤로 미뤄 다시 받기: 429 · 5xx 로 끝내 못 받은 원본은 끝에서 쉬었다가 한 번 더(1차 22개가 이것으로 남음) */
if (later.length) { console.log(KIND, '미뤄 다시 받기', later.length); await sleep(240000); gap = 20000
  for (const [c, rec] of later) { if (Date.now() - T0 > BUDGET) { rec.download = { sha256: 'none', why: '시간 예산 끝 — 다시 받기 못 함' }; recs.push(fill(rec, ['받기 실패 시간 예산 끝'])); continue }
    const dl = await get(c.url, { bin: true }); if (dl.err) { rec.download = { sha256: 'none', why: dl.err }; recs.push(fill(rec, ['받기 실패(미뤄 다시 받기도) ' + dl.err])); continue }
    await measureInto(rec, c, dl) } }
async function measureInto(rec, c, dl) {
  const h0 = sha(dl.v), twin = recs.find((r) => r.download && r.download.sha256 === h0); if (twin) { rec.download = { sha256: h0, bytes: dl.v.length, type: dl.type, same_as: twin.id }; recs.push(fill(rec, ['같은 원본 중복(이미 장부에 있음 ' + twin.id + ')'])); return } /* 12-04 위키미디어 · Openverse 로 같은 파일이 두 번 들어옴 */
  const ext = (c.url.split('?')[0].match(/\.(\w{2,5})$/) || [, 'bin'])[1], f = join(W, rec.id + '.' + ext); writeFileSync(f, dl.v)
  rec.download = { sha256: sha(dl.v), bytes: dl.v.length, type: dl.type, ...(c.commons_sha1 ? { commons_sha1_match: createHash('sha1').update(dl.v).digest('hex') === c.commons_sha1 } : {}) }
  try { const probe = JSON.parse(execFileSync('ffprobe', ['-v', 'error', '-show_streams', '-show_format', '-of', 'json', f], { encoding: 'utf8' })); rec.measure = measure(f, probe); rec.grade = RU.sourceGrade(rec.measure); rec.screen = await screen(f)
    execFileSync('ffmpeg', ['-v', 'error', '-y', '-t', '45', '-i', f, '-ar', '48000', '-c:a', 'libopus', '-b:a', '64k', join(OUT, 'review', KIND, rec.id + '.ogg')]); rec.review = `review/${KIND}/${rec.id}.ogg`
  } catch (e) { rec.measure = rec.measure || { why: '측정 실패 ' + String(e).slice(0, 100) } }
  rmSync(f, { force: true }); recs.push(fill(rec, RU.exclude(rec))); console.log(KIND, recs.length, rec.grade, rec.excluded.length ? '빠짐 ' + rec.excluded[0] : '통과', rec.title.slice(0, 50))
}
function fill(rec, why) { /* 빈칸 0: 못 잰 칸은 이유를 적은 값으로 */
  rec.excluded = why; rec.meta = RU.guessMeta(rec)
  if (rec.kind === 'thunder') rec.crack_excluded = rec.measure && rec.measure.crack !== undefined ? RU.exclude(rec, { role: 'crack' }) : ['균열음 측정 없음'] /* 12-06 균열 층 재료 판정(바탕 · 여운 판정과 따로) */
  for (const k of ['page', 'download', 'measure', 'screen']) if (!rec[k]) rec[k] = { skipped: why[0] || '앞 단계에서 멈춤' }
  if (!rec.grade) rec.grade = 'unknown'
  for (const k of ['creator', 'title', 'license_url', 'landing', 'url', 'provider']) if (!rec[k]) rec[k] = 'unknown'
  return rec
}
rmSync(W, { recursive: true, force: true })
const miss = recs.map((r) => [r.id, RU.missingKeys(r)]).filter(([, m]) => m.length)
writeFileSync(join(OUT, KIND + '.json'), JSON.stringify({ format: 'djs-amb-ledger/2', made: TODAY, kind: KIND, queries: Q[KIND], rules: 'scripts/amb-rules.mjs', coverage: RU.kindCoverage(recs.filter((r) => r.measure && r.measure.duration)), missing: miss, unseen_by_budget: unseen, unseen_by_max: unseenMax, resumed_skip: resumed, curated: CUR, recs }, null, 1))
console.log(KIND, '장부', recs.length, '통과', recs.filter((r) => !r.excluded.length).length, '빈칸', miss.length, '시간 예산으로 못 본 후보', unseen, '받기 상한으로 못 본 후보', unseenMax, '앞 장부에서 이어 받은 후보', resumed)
