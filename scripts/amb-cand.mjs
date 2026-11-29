// stdio 24장 V8-3h 장면 소리 CC0 후보 모으기 (SCENE_SOUND_PLAN 2-C · 사용자 11-29 "당겨 넣어도 됨").
//  Openverse 오디오 검색(키 없음) → license = cc0 만(항목마다 라이선스 원문 주소 기록) → 내려받기 → ffmpeg 모노 24 kHz · 앞 1초 빼고 최대 40초 → Opus 48 kbps.
//  BBC 효과음(RemArc 비상업) · 비 CC0 는 받지 않아요. 고르기(기계 귀 YAMNet · 말소리 · 음악 거르기)는 앱 저장소 scripts/amb-pick.mjs 에서.
//  실행: node scripts/amb-cand.mjs [출력 폴더=cand]   (Node 20 · ffmpeg · 인터넷)
import { mkdirSync, writeFileSync, existsSync, statSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { join } from 'node:path'
const OUT = process.argv[2] || 'cand', API = 'https://api.openverse.org/v1/audio/'
const KINDS = {
  fire: ['campfire crackling', 'fireplace crackle', 'bonfire crackling', 'wood fire crackling'],
  city: ['city traffic ambience', 'street ambience traffic', 'city street ambience', 'urban traffic distant'],
  rain: ['rain ambience', 'light rain', 'rain on roof', 'rain on leaves'],
  waves: ['ocean waves beach', 'sea waves shore', 'waves crashing'],
  wind: ['wind ambience', 'wind field', 'wind trees'],
  birds: ['birds chirping morning', 'forest birds', 'birdsong ambience'],
  stream: ['stream water', 'creek babbling', 'brook water flowing'],
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
async function search(q) {
  const u = `${API}?q=${encodeURIComponent(q)}&license=cc0&page_size=20&mature=false`
  for (let k = 0; k < 4; k++) { const r = await fetch(u, { headers: { 'User-Agent': 'stdio-amb-pack/1 (open-source research; github.com/sin1311/djs-packs)' } }); if (r.ok) return (await r.json()).results || []; console.log('검색 실패', r.status, q); await sleep(15000 * (k + 1)) }
  return []
}
const meta = {}, seen = new Set()
for (const [kind, qs] of Object.entries(KINDS)) {
  mkdirSync(join(OUT, kind), { recursive: true }); meta[kind] = []
  for (const q of qs) {
    const res = await search(q); await sleep(4000)
    for (const it of res) {
      if (meta[kind].length >= 16) break
      if (seen.has(it.id) || String(it.license).toLowerCase() !== 'cc0') continue
      const dur = (it.duration || 0) / 1000; if (dur && (dur < 12 || dur > 900)) continue
      if (/music|song|loop|beat|melod|voice|speech|talk|crowd|chant/i.test(`${it.title} ${(it.tags || []).map((t) => t.name).join(' ')}`)) continue
      seen.add(it.id)
      const raw = join(OUT, kind, it.id + '.src'), out = join(OUT, kind, it.id + '.ogg')
      try {
        const r = await fetch(it.url, { headers: { 'User-Agent': 'stdio-amb-pack/1' } }); if (!r.ok) { console.log('받기 실패', r.status, it.url); continue }
        writeFileSync(raw, Buffer.from(await r.arrayBuffer()))
        execFileSync('ffmpeg', ['-v', 'error', '-y', '-ss', '1', '-t', '40', '-i', raw, '-ac', '1', '-ar', '24000', '-c:a', 'libopus', '-b:a', '48k', out])
        if (!existsSync(out) || statSync(out).size < 20000) continue
        meta[kind].push({ id: it.id, title: it.title, creator: it.creator, creator_url: it.creator_url, landing: it.foreign_landing_url, url: it.url, license: it.license, license_version: it.license_version, license_url: it.license_url, provider: it.provider, source: it.source, duration: dur, query: q, file: `${kind}/${it.id}.ogg` })
        console.log(kind, meta[kind].length, it.title)
      } catch (e) { console.log('변환 실패', it.id, String(e).slice(0, 120)) }
      await sleep(800)
    }
  }
}
writeFileSync(join(OUT, 'meta.json'), JSON.stringify({ v: 1, made: new Date().toISOString(), api: API, rule: 'license=cc0 · 제목/꼬리표에 음악 · 말소리 낱말 제외 · 12초 ~ 15분', kinds: meta }, null, 1))
console.log(Object.entries(meta).map(([k, v]) => `${k} ${v.length}`).join(' · '))
