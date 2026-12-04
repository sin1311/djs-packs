// 녹음 팩 v3 ⓐ-2 장면 소리 출처 규칙(순수 함수 — 시험 scripts/amb-rules.test.mjs). 앱 저장소 docs/research/SCENE_REAL_SYNTH_1204.md 8장 T10 · T16 · DATA_RIGHTS 12-04 줄.
//  1순위 CC0 · 공유 저작물(PD · PDM) / 2순위 CC BY(크레딧 · 수정 사실 표시) / 제외: SA · NC · ND · 샘플링+ · BBC · 소니스 · 픽사베이 · 음악 녹음에서 잘라낸 것.
//  Openverse 는 찾기 도구일 뿐 — 원본 페이지에서 라이선스 문구를 다시 확인해야 통과(페이지 사본 · 날짜를 장부에).
//  장부 v2 칸은 빈칸 0: 모르는 칸은 'unknown' 과 이유를 적고(빈 문자열 · null 금지), 추정 칸은 출처 'guess' 를 함께.

export const KINDS = ['waves', 'rain', 'wind', 'city', 'birds', 'stream', 'fire', 'thunder', 'insects', 'typing', 'paper', 'cups']

/* 라이선스 이름 → 등급(1 = CC0 · PD / 2 = CC BY / 0 = 안 씀) */
export function licenseTier(lic, ver = '') {
  const l = String(lic || '').toLowerCase().replace(/[\s_]+/g, '-')
  if (/^(cc0|cc-zero|publicdomain-zero|pdm|pd|public-domain|publicdomain|public-domain-mark)/.test(l)) return 1
  if (/(^|-)(nc|nd|sa)(-|$)|sampling|noncommercial|noderiv|sharealike|gfdl|gpl/.test(l)) return 0
  if (/^(by|cc-by)$/.test(l) || /^cc-by(-\d)/.test(l) || l === 'cc-by') return 2
  return 0
}
/* 원본 페이지 글에서 라이선스를 찾음 — 페이지에 그 라이선스가 실제로 적혀 있어야 통과 */
export function licenseOnPage(text, tier) {
  const t = String(text || '')
  const pd = /creativecommons\.org\/publicdomain\/zero\/1\.0|creativecommons\.org\/publicdomain\/mark\/1\.0|\bCC0\b|Creative Commons 0|Public domain|public domain/i
  const by = /creativecommons\.org\/licenses\/by\/[1-4]\.0|\bCC BY [1-4]\.0\b|Attribution [1-4]\.0/i
  const bad = /creativecommons\.org\/licenses\/by-(nc|nd|sa)|Noncommercial|NonCommercial|ShareAlike|NoDerivs|Sampling\+/
  const m = tier === 1 ? t.match(pd) : tier === 2 ? t.match(by) : null
  if (!m) return { ok: false, why: '페이지에 라이선스 문구 없음' }
  if (tier === 2 && bad.test(t)) return { ok: false, why: '페이지에 BY 와 함께 SA · NC · ND 문구' }
  const i = Math.max(0, m.index - 80); return { ok: true, excerpt: t.slice(i, m.index + m[0].length + 80).replace(/\s+/g, ' ').trim() }
}
const BANNED_PROVIDER = /bbc|sonniss|pixabay|zapsplat|soundsnap|epidemic/i
const MUSIC_WORDS = /\b(music|song|loop|beat|melod|piano|guitar|synth|drum|sing|vocal|voice|speech|talk|narrat|podcast|radio|tv|announc|chant|choir|crowd|applause|concert)\w*/i
/* 제외 규칙 — 이유 목록(빈 목록 = 통과). rec 는 장부 칸(측정 칸이 없으면 그 검사는 건너뜀) */
export function exclude(rec) {
  const why = []
  if (!KINDS.includes(rec.kind)) why.push('모르는 종류')
  const tier = licenseTier(rec.license, rec.license_version); if (!tier) why.push('라이선스 안 씀: ' + rec.license)
  if (BANNED_PROVIDER.test(`${rec.provider || ''} ${rec.landing || ''} ${rec.url || ''}`)) why.push('안 쓰는 출처')
  if (rec.page && rec.page.ok === false) why.push('원본 페이지 확인 실패: ' + (rec.page.why || ''))
  const words = `${rec.title || ''} ${(rec.tags || []).join(' ')}`
  const mw = words.match(MUSIC_WORDS); if (mw) why.push('음악 · 말 낱말: ' + mw[0])
  if (/derived|excerpt from|recorded (at|during) (a |the )?(concert|opera|performance)/i.test(rec.description || '')) why.push('공연 · 음악 녹음에서 잘라낸 것')
  const m = rec.measure
  if (m) {
    if (m.duration < 20) why.push(`너무 짧음 ${m.duration}초(20초 미만)`)
    if (m.clip_ratio > 0.001) why.push(`클리핑 ${(m.clip_ratio * 100).toFixed(2)} %`)
    if (m.bandwidth_hz < 11000) why.push(`대역 좁음 ${m.bandwidth_hz} Hz(11 kHz 미만 — 손실 원본 · 낮은 표본률)`)
    if (m.lufs < -60) why.push('거의 무음')
  }
  const s = rec.screen
  if (s) {
    if (s.speech > 0.15) why.push(`말소리 ${s.speech.toFixed(2)}`)
    if (s.music > 0.15) why.push(`음악 ${s.music.toFixed(2)}`)
    if (s.own_share < 0.3) why.push(`그 종류 같지 않음(창 중 ${Math.round(s.own_share * 100)} %)`)
  }
  return why
}
/* 손실 원본 등급: 무손실 = A · 손실 128 kbps 이상 + 대역 15 kHz 이상 = B · 그 밖 = C(팩에 넣지 않음 — 비교용) */
export function sourceGrade(m) {
  if (!m) return 'unknown'
  if (m.lossless) return 'A'
  if ((m.bitrate_kbps || 0) >= 128 && (m.bandwidth_hz || 0) >= 15000) return 'B'
  return 'C'
}
/* 제목 · 꼬리표 · 설명에서 장소 규모 · 거리 · 실내외 · 밀도 추정(T10 메타데이터 — 모르면 unknown) */
export function guessMeta(rec) {
  const t = `${rec.title || ''} ${(rec.tags || []).join(' ')} ${rec.description || ''}`.toLowerCase(), g = (v) => ({ v, src: 'guess' }), u = (why) => ({ v: 'unknown', src: why })
  const inout = /indoor|inside|interior|room|kitchen|cafe|café|office|library|window|roof|tent|car interior/.test(t) ? g('indoor') : /outdoor|outside|forest|beach|field|park|street|garden|mountain|river|shore|meadow|jungle|lake/.test(t) ? g('outdoor') : u('제목 · 설명에 실내외 낱말 없음')
  const distance = /close|close-up|closeup|near|contact|detail|macro|on the mic/.test(t) ? g('near') : /distant|far|faraway|background|in the distance|from afar/.test(t) ? g('far') : u('제목 · 설명에 거리 낱말 없음')
  const scale = /huge|vast|stadium|valley|open sea|wide|big city|downtown/.test(t) ? g('large') : /small|tiny|cup|desk|room|kitchen|creek|brook/.test(t) ? g('small') : u('제목 · 설명에 규모 낱말 없음')
  const density = /heavy|dense|busy|downpour|storm|crowded|rush|loud|strong/.test(t) ? g('dense') : /light|gentle|soft|sparse|calm|quiet|distant|occasional|drizzle/.test(t) ? g('sparse') : u('제목 · 설명에 밀도 낱말 없음')
  return { inout, distance, scale, density }
}
/* 장부 v2 한 줄의 꼭 있어야 할 칸 — 빈 문자열 · null · undefined 면 빠진 칸 */
export const LEDGER_KEYS = ['kind', 'id', 'title', 'creator', 'provider', 'landing', 'url', 'license', 'license_url', 'tier', 'page', 'download', 'measure', 'grade', 'meta', 'screen', 'excluded', 'checked_at']
export function missingKeys(rec) {
  const bad = []
  for (const k of LEDGER_KEYS) { const v = rec[k]; if (v === undefined || v === null || v === '') bad.push(k) }
  if (rec.page && rec.page.ok === false && !rec.page.why) bad.push('page.why')
  if (rec.page && rec.page.ok && (!rec.page.sha256 || !rec.page.excerpt || !rec.page.at)) bad.push('page.sha256|excerpt|at')
  if (rec.meta) for (const [k, o] of Object.entries(rec.meta)) if (!o || !o.v || !o.src) bad.push('meta.' + k)
  return bad
}
/* 종류마다 고른 녹음이 T10 을 채우나: 원본 총길이 60초 이상 · 녹음 수 · 성격 다양성(실내외 · 거리 · 규모 · 밀도 값 종류 수) */
export function kindCoverage(recs) {
  const ok = recs.filter((r) => !r.excluded.length), sec = ok.reduce((a, r) => a + ((r.measure && r.measure.duration) || 0), 0)
  const vars = ['inout', 'distance', 'scale', 'density'].map((k) => new Set(ok.map((r) => r.meta[k].v).filter((v) => v !== 'unknown')).size)
  return { n: ok.length, sec: Math.round(sec), gradeA: ok.filter((r) => r.grade === 'A').length, variety: vars.reduce((a, b) => a + b, 0), ok60: sec >= 60 }
}
