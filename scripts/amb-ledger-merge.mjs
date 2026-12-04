// 녹음 팩 v3 ⓐ-2 장부 합치기: 종류마다 <종류>.json → ledger.json(djs-amb-ledger/2) + report.md(사람이 읽는 요약). 실행: node scripts/amb-ledger-merge.mjs <폴더>
import { readFileSync, writeFileSync, existsSync } from 'node:fs'
import { join } from 'node:path'
import * as RU from './amb-rules.mjs'
const D = process.argv[2] || 'ledger', kinds = {}, rows = []
for (const k of RU.KINDS) { const f = join(D, k + '.json'); if (!existsSync(f)) { rows.push(`| ${k} | 없음(작업 실패) | | | | | | |`); continue } const j = JSON.parse(readFileSync(f, 'utf8')); kinds[k] = j
  const ok = j.recs.filter((r) => !r.excluded.length), why = {}; for (const r of j.recs) for (const w of r.excluded.slice(0, 1)) { const key = w.replace(/[\d.]+.*$/, '').trim(); why[key] = (why[key] || 0) + 1 }
  const cv = RU.kindCoverage(j.recs.filter((r) => r.measure && r.measure.duration))
  rows.push(`| ${k} | ${j.recs.length} | ${ok.length} | ${ok.filter((r) => r.grade === 'A').length} · ${ok.filter((r) => r.grade === 'B').length} | ${cv.sec}초 | ${cv.variety} | ${j.missing.length} | ${Object.entries(why).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([w, n]) => w + ' ' + n).join(' · ')} |`) }
const made = new Date().toISOString().slice(0, 10)
writeFileSync(join(D, 'ledger.json'), JSON.stringify({ format: 'djs-amb-ledger/2', made, rules: 'scripts/amb-rules.mjs', note: '장면 소리 출처 장부 — 원본 sha256 · 페이지 사본(pages/) · 측정 · 기계 귀 · 제외 이유. 검토용 사본(review/)은 팩에 쓰지 않음(팩은 원본에서 한 번만 인코딩).', kinds }, null, 1))
writeFileSync(join(D, 'report.md'), `# 장면 소리 출처 장부 v2 (${made})\n\n| 종류 | 후보 | 통과 | 등급 A · B | 통과 원본 길이 | 다양성 | 빈칸 | 많이 빠진 이유 |\n|---|---|---|---|---|---|---|---|\n${rows.join('\n')}\n\n- 등급 A = 무손실 + 실제 대역 18 kHz 이상 · B = 무손실 16 ~ 18 kHz 또는 손실 160 kbps 이상 + 대역 16 kHz 이상 · C = 팩에 안 씀(12-04 엄격)\n- 다양성 = 실내외 · 거리 · 규모 · 밀도 추정값 종류 수의 합(T10)\n- 규칙 = scripts/amb-rules.mjs(시험 scripts/amb-rules.test.mjs)\n`)
console.log(rows.join('\n'))
