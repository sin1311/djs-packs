// 녹음 팩 v3 ⓐ-2 장면 소리 출처 규칙(순수 함수 — 시험 scripts/amb-rules.test.mjs). 앱 저장소 docs/research/SCENE_REAL_SYNTH_1204.md 8장 T10 · T16 · DATA_RIGHTS 12-04 줄.
//  1순위 CC0 · 공유 저작물(PD · PDM) / 2순위 CC BY(크레딧 · 수정 사실 표시) / 제외: SA · NC · ND · 샘플링+ · BBC · 소니스 · 픽사베이 · 음악 녹음에서 잘라낸 것.
//  Openverse 는 찾기 도구일 뿐 — 원본 페이지에서 라이선스 문구를 다시 확인해야 통과(페이지 사본 · 날짜를 장부에).
//  장부 v2 칸은 빈칸 0: 모르는 칸은 'unknown' 과 이유를 적고(빈 문자열 · null 금지), 추정 칸은 출처 'guess' 를 함께.

export const KINDS = ['waves', 'rain', 'wind', 'city', 'birds', 'stream', 'fire', 'thunder', 'insects', 'typing', 'paper', 'cups']
export const NEAR = ['typing', 'paper', 'cups'] /* 가까운 소리(모노 괜찮음 · 잔향 문턱은 더 엄격한 0.45초 — 12-04 사용자: 길이 등 다른 기준은 모든 종류 같게) */
export const PHASE_R = -0.2 /* 12-06 위상 반전 문턱: 전엔 r < 0 이면 뺐는데 r ≈ 0 은 넓은 스테레오(ORTF · AB — 좌우가 서로 독립)의 자연스러운 값이라 빅사운드뱅크 파도 2개(r −0.005 · −0.018)가 잘못 빠짐 · 모노로 합쳐 사라지는 진짜 반전은 r 이 크게 음수 */
export const HANDLING_SKIP = ['thunder', 'paper', 'cups'] /* 12-06 손 잡음 검사 빼는 종류(사용자 승인 · 권장안): 천둥은 낮은 우르릉 자체가 '저역만 튐'(빅사운드뱅크 0740 · 0820 · 2719 의 13 ~ 86번은 천둥 소리) · 종이 · 컵은 손으로 다루는 소리 자체(0669 · 1251 · 1193 이 3 ~ 7번으로 빠짐) — 바람 마이크 · 대역 · 험 검사는 그대로 */
export const OWN_LOOSE = { thunder: 0.15 } /* 12-06 띄엄띄엄 오는 사건 종류의 '그 종류 같음' 문턱: 천둥은 몇 번 치고 그 사이는 비라 창 중 25 % 면 진짜 천둥 녹음(2719 — 기계 귀 상위 Thunderstorm 0.37 · Thunder 0.32) · 다른 종류는 0.3 그대로 */
export const WORD_NEED = { wind: /\b(wind|winds|windy|breeze|gust|gusts|gale|storm|blizzard|vent|venteux)\b/i } /* 12-06 기계 귀가 바람을 잡음 · 바깥 소리로만 들어 제 종류 이름을 넓혔으니(장부 OWN_EXTRA) 그만큼 제목 · 설명에 바람 낱말이 있어야 함 — 'Campaign at night'(빅사운드뱅크 1469 · 먼 도로 소리)가 바람으로 통과하던 것 막음 · 꼬리표는 안 봄(검색어 종류가 꼬리표로 붙음) */
export const OWN_EXTRA = { wind: ['Noise', 'Pink noise', 'White noise', 'Environmental noise', 'Outside, rural or natural'] } /* 12-06 제 종류 쪽에만 더하는 기계 귀 이름(남과 겨룰 때는 안 씀 — 넣으면 비 · 파도 · 시냇물 녹음의 '잡음' 창을 바람이 빼앗음): 바람은 기계 귀가 'Wind' 로 거의 부르지 않고 잡음 · 분홍 잡음 · 바깥(시골)으로 들음(빅사운드뱅크 'Wind in the Trees' 0904 상위 = Outside, rural 0.32 · 'Strong wind and trees' 1451 = Noise 0.28 · Pink 0.27 — Wind 0.08) · 다른 종류 이름이 더 크면 여전히 짐 · 장부(amb-ledger)와 팩 공장(amb-pack) 창 검사가 함께 씀 */
export const creatorOf = (r) => (r && r.bsb && r.bsb.author && r.bsb.author !== 'unknown' ? r.bsb.author : (r && r.creator) || 'unknown') /* 12-06 빅사운드뱅크는 후보 단계 지은이가 사이트 기본값(Joseph SARDIN)이라 페이지에서 읽은 지은이를 씀(시냇물 2754 · 2755 = Pierre SIBANARCO — 크레딧이 틀릴 뻔함) */
export const SUB_LOOSE = ['waves', 'thunder'] /* 초저역이 소리 자체인 종류 — 바람 마이크 문턱만 18 dB(두 외부 답 모두 종류별 문턱 권고 · 12 dB 면 진짜 천둥 · 파도가 다 빠짐) · 손 잡음 검사는 다른 종류와 같게(저역만 튀고 고역은 그대로인 것만 잡아 천둥 · 파도 부서짐은 안 걸림) */
export const UNHEARD = ['stream', 'thunder', 'typing', 'paper'] /* 귀 비교 6 에 안 넣은 종류 — 자동은 그대로지만 재료 기준은 똑같이 엄격(12-04 사용자 · 예외 없음 · 시험) */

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
/* 12-05 ⓐ-2b 손으로 고른 출처 — 사이트마다 라이선스가 적힌 자리를 정확히 봄(꼬리말 "CC0" 같은 사이트 전체 문구로는 통과 안 함) */
const untag = (h) => String(h || '').replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/gi, ' ').replace(/<[^>]+>/g, ' ').replace(/&amp;/g, '&').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ')
/* BigSoundBank 소리 페이지: 그 소리의 "License CC0 (public domain)" 줄 · 지은이(사이트는 한 사람 Joseph SARDIN 이 녹음 — 다른 이름이면 사람 확인) · 원본 파일 주소(무손실 FLAC · WAV 먼저) */
export function bsbPage(html) {
  const t = untag(html), lic = t.match(/License\s+CC0 \(public domain\)\s*:\s*Free and royalty-free/i), au = (t.match(/Author\s*:\s*([^:]{2,60}?)\s+Sound number/i) || [])[1] || ''
  const urls = [...new Set((String(html || '').match(/https:\/\/bigsoundbank\.com\/UPLOAD\/[a-z-]+\/\d+\.(?:flac|wav|mp3)/gi) || []))]
  const pick = urls.find((u) => /\.flac$/i.test(u)) || urls.find((u) => /\.wav$/i.test(u)) || ''
  const tech = {}; for (const k of ['Length', 'UCS Category', 'Type', 'Channels', 'Conditions', 'Realism', 'Sampling Rate', 'Bit Depth', 'Equipment']) { const m = t.match(new RegExp(k + '\\s*:\\s*(.{1,60}?)\\s+(?:Length|UCS Category|Type|Channels|Conditions|Realism|Sampling Rate|Bit Depth|Equipment|Author)\\s*:')); if (m) tech[k] = m[1].trim() }
  if (!lic) return { ok: false, why: '그 소리의 CC0 줄 없음(사이트 꼬리말만으로는 통과 안 함)', author: au, url: pick, tech }
  if (!pick) return { ok: false, why: '무손실 원본 주소 없음', author: au, url: '', tech }
  const i = Math.max(0, lic.index - 60); return { ok: true, excerpt: t.slice(i, lic.index + lic[0].length + 60).trim(), author: au, url: pick, tech, hold: /^joseph sardin$/i.test(au) ? '' : '지은이가 Joseph SARDIN 이 아님(' + (au || '모름') + ')' }
}
/* 미국 국립공원관리청(NPS) 소리 페이지: 오디오 하나마다 제목 · 설명 · 크레딧 · 날짜. 공유 저작물 근거는 목록 페이지 문구(연방 공무원 저작물) — 크레딧이 NPS 만일 때만 그 근거가 닿음 */
export function npsBlocks(html) {
  const out = [], s = String(html || ''), re = /<source\s+src="(https:\/\/www\.nps\.gov\/[^"]+\.mp3)"/gi; let m
  while ((m = re.exec(s))) {
    const before = s.slice(Math.max(0, m.index - 1500), m.index), after = s.slice(m.index, m.index + 12000)
    const h3 = [...before.matchAll(/<h3[^>]*>([\s\S]*?)<\/h3>/gi)].pop(), cap = after.match(/<div class="left">[\s\S]*?<p>([\s\S]*?)<\/p>/i), cr = after.match(/Credit \/ Author:\s*<\/dt>\s*<dd>([\s\S]*?)<\/dd>/i), dt = after.match(/Date created:\s*<\/dt>\s*<dd>([\s\S]*?)<\/dd>/i)
    if (out.some((b) => b.url === m[1])) continue
    out.push({ url: m[1], file: m[1].split('/').pop(), title: untag(h3 ? h3[1] : '').trim(), caption: untag(cap ? cap[1] : '').trim(), credit: untag(cr ? cr[1] : '').trim(), date: untag(dt ? dt[1] : '').trim() })
  }
  return out
}
export const npsCreditOk = (c) => /^NPS(?:\s*\/\s*[A-Za-z][A-Za-z .'-]{1,40})?$/.test(String(c || '').trim()) /* "NPS" · "NPS/Neal Herbert" 만 — "NPS & MSU Acoustic Atlas" 같은 공동 · 외부 크레딧은 사람 확인 */
export const npsStatementOk = (text) => /recorded in the park and are in the public domain|files are in the public domain/i.test(untag(text))
/* 상용 라이브러리 · 권리 유보 흔적(파일 메타데이터) — 12-05: 옛 검사는 꼬리표 전체에서 대소문자 무시로 찾아 XMP 의 16진 ID(…3bbc4…)를 BBC 로 봄(21개 오탐 · NPS 산불 녹음 하나가 이것만으로 빠짐) → 낱말 경계로(16진 ID 속 글자는 안 걸림) */
export const libTagText = (t) => (String(t || '').match(/\b(BBC|Sound Ideas|Hollywood Edge|Pro Sound Effects|Boom Library|Sonniss|Soundsnap|Zapsplat|Epidemic Sound|All Rights Reserved)\b/i) || [''])[0]
export function libTag(tags) { return libTagText(Object.values(tags || {}).map((v) => String(v)).join(' | ')) } /* XMP 도 봄(그 안의 dc:rights "All rights reserved" 는 진짜 신호 — 12-05 처음 고침에서 XMP 를 통째로 빼 하나를 놓침) · 16진 ID 는 낱말 경계로 안 걸림 */
const BANNED_PROVIDER = /bbc|sonniss|pixabay|zapsplat|soundsnap|epidemic/i
const MUSIC_WORDS = /\b(music|song|loop|beat|melod|piano|guitar|synth|drum|sing|vocal|voice|speech|talk|narrat|podcast|radio|tv|announc|chant|choir|crowd|applause|concert)\w*/i
/* 제외 규칙 — 이유 목록(빈 목록 = 통과). rec 는 장부 칸(측정 칸이 없으면 그 검사는 건너뜀) */
export function exclude(rec, { final = true, role = 'bed' } = {}) { /* 12-06 role 'crack' = 천둥 균열 층 재료: 짧아도 됨(한 번 치는 녹음) · 그 종류 창 비율은 바탕 문턱 대신 2 % 만(한 번 친 뒤 조용함) · 대신 균열음 모양(crackOk)이 필요 — 다른 검사는 그대로 */ /* final = 받아서 잰 뒤 마지막 판정(받기 전 미리 걸러 보기는 final: false) */
  const why = []
  if (!KINDS.includes(rec.kind)) why.push('모르는 종류')
  const tier = licenseTier(rec.license, rec.license_version); if (!tier) why.push('라이선스 안 씀: ' + rec.license)
  if (BANNED_PROVIDER.test(`${rec.provider || ''} ${rec.landing || ''} ${rec.url || ''}`)) why.push('안 쓰는 출처')
  if (/freesound/i.test(`${rec.provider || ''} ${rec.url || ''}`)) why.push('프리사운드 미리 듣기 — 자동 받기 안 함(웹 약관 · 손실 품질 — 외부 검토 12-04)')
  if (/internet_archive|archive\.org/i.test(`${rec.provider || ''} ${rec.landing || ''}`) && !(rec.human && rec.human.rights_ok)) why.push('인터넷 아카이브 — 올린 사람의 라이선스 선언만 있고 보증 없음 · 사람이 녹음 권리를 확인하기 전엔 보류(지피티 12-04)')
  const prov = `${rec.description || ''} ${rec.creator || ''} ${rec.title || ''}` /* 12-04 인터넷 아카이브에 다시 올린 사본(설명에 원래 출처가 적힘) */
  if (/freesound/i.test(prov)) why.push('프리사운드 사본(다른 곳에 다시 올린 것 — 프리사운드는 서면 허락 전엔 안 씀)')
  if (/^\d{3,7}(?:__?| )[a-z0-9][\w.-]*(?:__?| )\S/i.test(rec.title || '') && !(rec.human && rec.human.rights_ok)) why.push('사람 확인 필요 — 제목이 프리사운드 받은 파일 이름 꼴(번호 · 올린 이 · 이름) · 올린 이가 녹음한 사람인지 확인 전엔 보류')
  if (/pixabay|mixkit|zapsplat|soundsnap|epidemic sound|envato|audiojungle|storyblocks/i.test(prov)) why.push('안 쓰는 출처의 사본(픽사베이 · 믹스킷 등 — 단독 재배포 금지 약관)')
  if (/sunset editorial|usc cinema|sound ideas|hollywood edge|bbc sound effects|sonniss|boom library|pro sound effects/i.test(prov)) why.push('효과음 라이브러리 사본(권리 사슬 불명)')
  if (rec.hold && !(rec.human && rec.human.rights_ok)) why.push('사람 확인 필요 — ' + rec.hold)
  if (/^pdm|public-domain-mark/.test(String(rec.license || '').toLowerCase()) && !(rec.human && rec.human.rights_ok)) why.push('사람 확인 필요 — 공유 저작물 "표시"(PDM)는 권리 포기가 아님 · 최근 녹음이면 표시를 잘못 붙였을 수 있음 · 페이지에서 작성자 포기 문구나 보호 기간 끝남을 확인하기 전엔 보류(12-08 외부 검토 AMB_RIGHTS 2 · 팩의 위키미디어 7개 중 5개는 pdsounds.org 작성자 포기 = amb-human.json · 타자 2개는 작성자 이름 어긋남으로 보류 — 12-08 챗지피티 6)')
  if (rec.human && rec.human.rights_ok === false) why.push('사람 확인: 권리 안 됨 — ' + String(rec.human.evidence || '').slice(0, 80))
  if (rec.page && rec.page.ok === false) why.push('원본 페이지 확인 실패: ' + (rec.page.why || ''))
  if (/\.(mid|midi|kar|pdf|svg|png|jpe?g|gif|tiff?|ogv|mp4|mov)(\?|$)/i.test(rec.url || '')) why.push('오디오 녹음 아님(MIDI · 그림 · 영상 파일)')
  const words = `${rec.title || ''} ${(rec.tags || []).join(' ')}`
  const mw = words.match(MUSIC_WORDS); if (mw) why.push('음악 · 말 낱말: ' + mw[0])
  if (WORD_NEED[rec.kind] && !WORD_NEED[rec.kind].test(`${rec.title || ''} ${rec.description || ''}`)) why.push('제목 · 설명에 그 종류 낱말 없음(기계 귀가 이름을 거의 못 붙이는 종류라 제목으로 확인)')
  if (/derived|excerpt from|recorded (at|during) (a |the )?(concert|opera|performance)/i.test(rec.description || '')) why.push('공연 · 음악 녹음에서 잘라낸 것')
  const m = rec.measure
  if (m && m.duration != null) {
    const near = NEAR.includes(rec.kind)
    if (role === 'crack') { if (m.duration < 1) why.push(`너무 짧음 ${m.duration}초`); if (!crackOk(m.crack)) why.push('균열음 모양 아님(' + (m.crack ? `오름 ${m.crack.rise_ms} ms · 저역/중역 ${m.crack.low_mid_db} dB · 빗소리 바닥 ${m.crack.rain_db} dB` : '튀는 꼭대기 없음') + ')') }
    else if (m.duration < 45) why.push(`너무 짧음 ${m.duration}초(45초 미만 — 반복이 들림)`)
    if (m.clip_ratio > 0.001) why.push(`클리핑 ${(m.clip_ratio * 100).toFixed(2)} %`)
    if (m.bandwidth_hz < 16000) why.push(`대역 좁음 ${m.bandwidth_hz} Hz(16 kHz 미만 — 손실 원본 · 낮은 표본률)`)
    if (m.lufs < -60) why.push('거의 무음')
    if (m.stereo_r != null && m.stereo_r < PHASE_R) why.push(`좌우 위상 반전 r ${m.stereo_r}(모노로 합치면 사라짐)`)
    if (m.dropout_s >= 2) why.push(`중간 끊김 ${m.dropout_s}초`)
    const subLim = SUB_LOOSE.includes(rec.kind) ? 18 : 12
    if (m.r_sub_db != null && (m.r_sub_db > subLim || (!SUB_LOOSE.includes(rec.kind) && m.r_sub_db > 6 && m.sub_sd_db > 6))) why.push(`바람 마이크 잡음(초저역 비 ${m.r_sub_db} dB · 흔들림 ${m.sub_sd_db} dB)`)
    if (m.handling_events > 0 && !HANDLING_SKIP.includes(rec.kind)) why.push(`손 잡음(저역만 튐 ${m.handling_events}번)`)
    if (m.hum_db != null && (m.hum_db >= 10 || (m.hum_db >= 6 && m.hum_harm_db >= 6))) why.push(`전기 험 ${m.hum_f0} Hz +${m.hum_db} dB`)
    if (m.rt60_s != null && m.rt60_s > (near ? 0.45 : 0.7)) why.push(`잔향 김 RT60 ${m.rt60_s}초`)
    if (m.lib_tag) why.push('상용 라이브러리 · 권리 유보 흔적: ' + m.lib_tag)
    if (sourceGrade(m) === 'C') why.push('원본 등급 C(손실 저음질)')
  }
  const s = rec.screen
  if (s) {
    if (s.speech > 0.05) why.push(`말소리 ${s.speech.toFixed(2)}`)
    if (s.music > 0.05) why.push(`음악 ${s.music.toFixed(2)}`)
    if (role === 'crack' && s.own_share < CRACK.ownMin) why.push(`천둥 창 없음(창 중 ${Math.round(s.own_share * 100)} % — 균열 재료도 기계 귀가 천둥으로 들은 창이 있어야 함)`)
    if (role !== 'crack' && s.own_share < (OWN_LOOSE[rec.kind] ?? 0.3)) why.push(`그 종류 같지 않음(창 중 ${Math.round(s.own_share * 100)} %)`)
  }
  /* 12-04 닫힌 쪽으로 실패: 통과는 받고 · 재고 · 기계 귀를 거치고 · 등급 A · B 일 때만(전엔 MIDI 파일이 측정 실패로 빈 채 통과함) */
  if (final && !why.length) {
    if (!(rec.download && /^[0-9a-f]{64}$/.test(rec.download.sha256 || ''))) why.push('원본을 받지 못함(통과 못 함)')
    else if (!(m && m.duration != null)) why.push('측정 실패(통과 못 함): ' + ((m && m.why) || '측정값 없음').slice(0, 80))
    else if (!(s && s.own_share != null)) why.push('기계 귀를 거치지 못함(통과 못 함)')
    else if (!['A', 'B'].includes(sourceGrade(m))) why.push('원본 등급 모름(통과 못 함)')
  }
  return why
}
/* 원본 등급(12-04 엄격): A = 무손실 + 실제 대역 18 kHz 이상 / B = 무손실인데 대역 16 ~ 18 kHz(업샘플 의심) 또는 손실 스테레오 160 kbps · 모노 96 kbps 이상 + 대역 16 kHz 이상 / C = 그 밖(팩에 안 씀 · 제외) */
export function sourceGrade(m) {
  if (!m || m.duration == null) return 'unknown'
  if (m.lossless && (m.bandwidth_hz || 0) >= 18000) return 'A'
  if (m.lossless && (m.bandwidth_hz || 0) >= 16000) return 'B'
  const need = (m.channels || 2) >= 2 ? 160 : 96 /* 12-04: 채널당 같은 품질선 — 스테레오 160k = 채널당 80k 인데 모노에 160k 를 요구하면 모노만 두 배 엄격(위키미디어 모노 Vorbis 110k · 대역 20 kHz 키보드 녹음이 C 로 빠짐) · 모노는 채널당 80 보다 엄격한 96 */
  if ((m.bitrate_kbps || 0) >= need && (m.bandwidth_hz || 0) >= 16000) return 'B'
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
  return { n: ok.length, sec: Math.round(sec), gradeA: ok.filter((r) => r.grade === 'A').length, stereo: ok.filter((r) => r.measure && r.measure.channels >= 2).length, variety: vars.reduce((a, b) => a + b, 0), ok60: sec >= 60, ok120: sec >= 120 } /* 12-04 엄격: 종류마다 통과 원본 120초 이상을 목표(외부 검토 — 45 ~ 90초 넘는 원본 · 반복 방지) */
}
/* 12-06 천둥 균열음(가까운 낙뢰 '쩍' — 앱 저장소 docs/quality/EAR_AMB10.md 3-1 · docs/research/AMB_THUNDER_1206.md 2-1): 귀 비교 10 에서 팩 천둥이 노트북에서 "바람"으로 들림 —
   크기만 보고 고른 조각이 0.2 ~ 0.35초에 부풀어 오르는 굴림이었음. 균열 층 재료는 따로 찾고 모양으로 검사함:
   0.5 ~ 4 kHz 5 ms 포락선의 튀는 꼭대기(가운데값 + 12 dB 이상)마다 꼭대기 −15 dB 에서 꼭대기까지 오름 시간 · 꼭대기 ±100 ms 저역(250 Hz 아래) / 중역 비 ·
   치기 전 1초(오름이 시작되기 10 ms 전까지) 4 kHz 위 가운데값이 꼭대기보다 얼마나 낮은가(빗소리 · 쉭 잡음 바닥 — 균열 자신의 꼬리는 안 셈) — 오름 ≤ 100 ms 인 것 중 가장 큰 것, 없으면 가장 빠른 것을 돌려줌.
   제외 규칙이 아님(천둥 바탕 · 여운은 굴림이 맞음) — 장부에 measure.crack · crack_ok 로 적고 팩 공장이 균열 층 재료를 고를 때 씀 */
export const CRACK = { riseMs: 100, lowMidDb: 6, overMedDb: 12, rainDb: -30, ownMin: 0.02 } /* ownMin 12-06: 첫 장부 돌림에서 'Getting set to chat'(자판 · 웃음 · 창문 — 천둥 창 0 %)이 빠른 꼭대기 27개로 통과 → 균열 재료도 천둥 창이 조금은 있어야 함(통과한 진짜 천둥은 16 ~ 60 %) */
function biq(x, sr, type, f, q = Math.SQRT1_2) { /* RBJ 2차 · 앞으로만 */
  const w = 2 * Math.PI * f / sr, c = Math.cos(w), al = Math.sin(w) / (2 * q)
  const [b0, b1, b2] = type === 'lp' ? [(1 - c) / 2, 1 - c, (1 - c) / 2] : [(1 + c) / 2, -(1 + c), (1 + c) / 2], a0 = 1 + al, a1 = -2 * c, a2 = 1 - al
  const y = new Float32Array(x.length); let x1 = 0, x2 = 0, y1 = 0, y2 = 0
  for (let i = 0; i < x.length; i++) { const v = x[i], o = (b0 * v + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2) / a0; x2 = x1; x1 = v; y2 = y1; y1 = o; y[i] = o }
  return y
}
const lr4 = (x, sr, type, f) => biq(biq(x, sr, type, f), sr, type, f)
export function crackOf(y, sr = 48000) {
  const W = Math.round(sr * 0.005), nW = Math.floor(y.length / W); if (nW < 40) return null
  const env = (s) => { const e = new Float32Array(nW); for (let k = 0; k < nW; k++) { let a = 0; for (let i = k * W; i < (k + 1) * W; i++) a += s[i] * s[i]; e[k] = 10 * Math.log10(a / W + 1e-20) } return e }
  const mid = env(lr4(lr4(y, sr, 'hp', 500), sr, 'lp', 4000)), low = env(lr4(y, sr, 'lp', 250)), high = env(lr4(y, sr, 'hp', 4000))
  const med = (a) => { const s = Float32Array.from(a).sort(); return s.length ? s[s.length >> 1] : -200 }
  const mMed = med(mid), R = 200, peaks = [] /* 1초(200 창) 안 가장 큰 것만 */
  for (let k = 0; k < nW; k++) { if (mid[k] < mMed + CRACK.overMedDb) continue; let top = true; for (let j = Math.max(0, k - R); j <= Math.min(nW - 1, k + R); j++) if (mid[j] > mid[k] || (mid[j] === mid[k] && j < k)) { top = false; break } if (top) peaks.push(k) }
  const pw = (e, a, b) => { let s = 0, n = 0; for (let k = Math.max(0, a); k <= Math.min(nW - 1, b); k++) { s += 10 ** (e[k] / 10); n++ } return n ? 10 * Math.log10(s / n + 1e-20) : -200 }
  const out = peaks.map((k) => {
    let j = k; while (j > 0 && mid[j] > mid[k] - 15 && k - j < 200) j--
    const around = []; for (let i = j - 2 - R; i <= j - 2; i++) if (i >= 0) around.push(high[i])
    return { t: +(k * 0.005).toFixed(2), peak_db: +mid[k].toFixed(1), over_med_db: +(mid[k] - mMed).toFixed(1), rise_ms: (k - j) * 5, low_mid_db: +(pw(low, k - 20, k + 20) - pw(mid, k - 20, k + 20)).toFixed(1), rain_db: +((around.length ? med(around) : -200) - mid[k]).toFixed(1) }
  })
  const fast = out.filter((c) => c.rise_ms <= CRACK.riseMs).sort((a, b) => b.peak_db - a.peak_db)
  const best = fast[0] || out.slice().sort((a, b) => a.rise_ms - b.rise_ms || b.peak_db - a.peak_db)[0] || null
  return best && { ...best, peaks: out.length, fast: fast.length }
}
export const crackOk = (c) => !!(c && c.rise_ms <= CRACK.riseMs && c.low_mid_db <= CRACK.lowMidDb && c.rain_db <= CRACK.rainDb && c.over_med_db >= CRACK.overMedDb)
