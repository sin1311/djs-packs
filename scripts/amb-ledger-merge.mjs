// 녹음 팩 v3 ⓐ-2 장부 합치기: 종류마다 <종류>.json → ledger.json(djs-amb-ledger/2) + report.md(사람이 읽는 요약). 실행: node scripts/amb-ledger-merge.mjs <폴더>
import { readFileSync, writeFileSync, existsSync } from 'node:fs'
import { join } from 'node:path'
import * as RU from './amb-rules.mjs'
const D = process.argv[2] || 'ledger', kinds = {}, rows = []
for (const k of RU.KINDS) { const f = join(D, k + '.json'); if (!existsSync(f)) { rows.push(`| ${k} | 없음(작업 실패) | | | | | | |`); continue } const j = JSON.parse(readFileSync(f, 'utf8')); kinds[k] = j
  const ok = j.recs.filter((r) => !r.excluded.length), why = {}; for (const r of j.recs) for (const w of r.excluded.slice(0, 1)) { const key = w.replace(/[\d.]+.*$/, '').trim(); why[key] = (why[key] || 0) + 1 }
  const cv = RU.kindCoverage(j.recs.filter((r) => r.measure && r.measure.duration))
  rows.push(`| ${k} | ${j.recs.length} | ${ok.length} | ${ok.filter((r) => r.grade === 'A').length} · ${ok.filter((r) => r.grade === 'B').length} | ${cv.sec}초 | ${cv.variety} | ${j.missing.length}${j.unseen_by_budget ? ` (시간 예산으로 못 본 후보 ${j.unseen_by_budget})` : ''}${j.unseen_by_max ? ` (받기 상한으로 못 본 후보 ${j.unseen_by_max})` : ''} | ${Object.entries(why).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([w, n]) => w + ' ' + n).join(' · ')} |`) }
const IA = /^인터넷 아카이브/, held = [], one = [], allWhy = {}
for (const [k, j] of Object.entries(kinds)) for (const r of j.recs) { if (!(r.measure && r.measure.duration)) continue
  for (const w of r.excluded) { const key = k + '|' + w.replace(/\(.*$/, '').replace(/[\d.]+.*$/, '').trim(); allWhy[key] = (allWhy[key] || 0) + 1 }
  if (/^[AB]$/.test(r.grade) && r.excluded.length === 1 && !IA.test(r.excluded[0])) one.push(`| ${k} | ${r.grade} | ${r.measure.duration}초 · ${r.measure.channels}ch · ${r.measure.bandwidth_hz} Hz | ${r.excluded[0].slice(0, 60)}${r.measure.handling_t && /손 잡음/.test(r.excluded[0]) ? ' · 시각 ' + r.measure.handling_t.slice(0, 8).join(' · ') + '초' : ''} | ${r.title.slice(0, 50)} | ${r.landing} |`)
  if (r.excluded.length && r.excluded.every((w) => IA.test(w))) held.push(`| ${k} | ${r.grade} | ${r.measure.duration}초 · ${r.measure.channels}ch · ${r.measure.bandwidth_hz} Hz | ${r.license} | ${r.title.slice(0, 60)} | ${r.landing} |`) }
const whyRows = RU.KINDS.map((k) => { const e = Object.entries(allWhy).filter(([x]) => x.startsWith(k + '|')).sort((a, b) => b[1] - a[1]).slice(0, 6); return e.length ? `| ${k} | ${e.map(([x, n]) => x.split('|')[1] + ' ' + n).join(' · ')} |` : `| ${k} | 잰 원본 없음 |` })
const made = new Date().toISOString().slice(0, 10)
writeFileSync(join(D, 'ledger.json'), JSON.stringify({ format: 'djs-amb-ledger/2', made, rules: 'scripts/amb-rules.mjs', note: '장면 소리 출처 장부 — 원본 sha256 · 페이지 사본(pages/) · 측정 · 기계 귀 · 제외 이유. 검토용 사본(review/)은 팩에 쓰지 않음(팩은 원본에서 한 번만 인코딩).', kinds }, null, 1))
writeFileSync(join(D, 'report.md'), `# 장면 소리 출처 장부 v2 (${made})\n\n| 종류 | 후보 | 통과 | 등급 A · B | 통과 원본 길이 | 다양성 | 빈칸 | 많이 빠진 이유 |\n|---|---|---|---|---|---|---|---|\n${rows.join('\n')}\n\n- 등급 A = 무손실 + 실제 대역 18 kHz 이상 · B = 무손실 16 ~ 18 kHz 또는 손실 160 kbps 이상 + 대역 16 kHz 이상 · C = 팩에 안 씀(12-04 엄격)\n- 다양성 = 실내외 · 거리 · 규모 · 밀도 추정값 종류 수의 합(T10)\n- 규칙 = scripts/amb-rules.mjs(시험 scripts/amb-rules.test.mjs)\n`)
writeFileSync(join(D, 'report.md'), readFileSync(join(D, 'report.md'), 'utf8') + `\n## 받아서 잰 원본의 빠진 이유(한 원본에 여럿 — 겹쳐 셈)\n\n| 종류 | 이유 · 수 |\n|---|---|\n${whyRows.join('\n')}\n\n## 결함 하나만 걸린 A · B 원본(엄격 규칙으로는 빠짐 — 사람 귀로 그 결함이 정말 있는지 확인하면 검출기 보정 · 구간 피해 자르기 판단에 씀)\n\n| 종류 | 등급 | 원본 | 걸린 것 | 제목 | 페이지 |\n|---|---|---|---|---|---|\n${one.join('\n') || '| 없음 | | | | | |'}\n\n## 사람 권리 확인 후보(인터넷 아카이브 — 품질 · 기계 귀는 통과, 올린 사람이 녹음 권리를 가졌는지 사람이 확인하면 통과)\n\n| 종류 | 등급 | 원본 | 라이선스 | 제목 | 페이지 |\n|---|---|---|---|---|---|\n${held.join('\n') || '| 없음 | | | | | |'}\n`)
console.log(rows.join('\n'))
