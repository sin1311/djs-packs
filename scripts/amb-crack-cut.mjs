/* 12-06 천둥 균열 층 재료 잘라 보기(앱 저장소 docs/quality/EAR_AMB10.md 3-1 · docs/research/AMB_THUNDER_1206.md 2-2): 장부(thunder.json)에서
   지금 규칙으로 균열 재료 판정(exclude role 'crack')을 통과한 원본만 다시 받아 균열 꼭대기 앞 1초 ~ 뒤 3초를 48 kHz FLAC 로 자름 → 귀 비교 · 팩 공장이 고름.
   12-06 CUT_LEN · CUT_SUF: 귀 비교 11 뒤 외부 답 A(굴림까지 2.5 ~ 4.5초) — 꼭대기 앞 1초 ~ 뒤 6초를 '.roll.flac' 로도 자름.
   원본 · 라이선스 · 지은이 · 페이지는 장부 그대로 적음(crack-cands.json) · 자른 조각을 다시 재서 꼭대기가 1초 둘레에 있는지 확인 */
import { readFileSync, writeFileSync, mkdirSync, rmSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { join } from 'node:path'
import * as RU from './amb-rules.mjs'
const [LED, OUT = 'crack'] = process.argv.slice(2), LEN = +(process.env.CUT_LEN || 4), SUF = process.env.CUT_SUF || 'crack', UA = 'djs-amb-ledger/2 (open-source research; github.com/sin1311/djs-packs)'
mkdirSync(OUT, { recursive: true })
const j = JSON.parse(readFileSync(LED, 'utf8')), list = []
for (const r of j.recs) {
  if (r.kind !== 'thunder' || !(r.measure && r.measure.crack) || RU.exclude(r, { role: 'crack' }).length) continue
  const c = r.measure.crack, item = { id: r.id, title: r.title, creator: RU.creatorOf(r), license: r.license, license_url: r.license_url, landing: r.landing, url: r.url, sha256: r.download.sha256, crack: c }
  try {
    let res; for (let k = 0; k < 5; k++) { await new Promise((ok) => setTimeout(ok, k ? 30000 * k : 3000)); res = await fetch(r.url, { headers: { 'User-Agent': UA } }); if (res.ok || !/^(429|5\d\d)$/.test(String(res.status))) break } /* 위키미디어 429 — 쉬었다 다시 */
    if (!res.ok) throw new Error('HTTP ' + res.status)
    const b = Buffer.from(await res.arrayBuffer()), h = createHash('sha256').update(b).digest('hex'); item.same_file = h === r.download.sha256
    const src = join(OUT, 'src.bin'); writeFileSync(src, b)
    const t0 = Math.max(0, c.t - 1), f = join(OUT, r.id + '.' + SUF + '.flac')
    execFileSync('ffmpeg', ['-v', 'error', '-y', '-ss', String(t0), '-t', String(LEN), '-i', src, '-ar', '48000', '-c:a', 'flac', f]); rmSync(src)
    const y = execFileSync('ffmpeg', ['-v', 'error', '-i', f, '-ac', '1', '-f', 'f32le', '-'], { maxBuffer: 1 << 26 }), m = RU.crackOf(new Float32Array(y.buffer, y.byteOffset, y.length >> 2), 48000)
    Object.assign(item, { file: r.id + '.' + SUF + '.flac', cut_at_s: +t0.toFixed(2), recheck: m, recheck_ok: RU.crackOk(m) && Math.abs(m.t - (c.t - t0)) < 0.1 })
  } catch (e) { item.err = String(e).slice(0, 120) }
  list.push(item); console.log(item.id, item.err || `오름 ${c.rise_ms} ms · 다시 잼 ${item.recheck && item.recheck.rise_ms} ms · ${item.recheck_ok ? '맞음' : '어긋남'}`)
}
writeFileSync(join(OUT, SUF === 'crack' ? 'crack-cands.json' : SUF + '-cands.json'), JSON.stringify({ format: 'djs-amb-crack/1', made: new Date().toISOString().slice(0, 10), rules: RU.CRACK, ledger_made: j.made, cands: list }, null, 1))
console.log('균열 재료', list.length, '잘림', list.filter((x) => x.file).length)
