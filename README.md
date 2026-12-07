# djs-packs — AI 뮤직 DJ 스튜디오 음원 팩

이 저장소는 AI 뮤직 DJ 스튜디오가 GPU 등급에 따라 받아 가는 **실제 악기 샘플 팩**만 담아요(앱 코드는 따로 있어요).
악기 한 음씩 녹음한 공개 라이선스 샘플과, 이 프로젝트가 직접 합성한 소리뿐이에요. 저작권 곡은 들어 있지 않아요.

| 가지 | 대상 | 내용 |
|---|---|---|
| `lite` | T0 · T1 (GPU 없음 · 저사양) | 피아노 세기 4단 · 약 8.6MB (앱에도 들어 있어요) |
| `standard` | T2 · T3 | 피아노 세기 6단 · 더 긴 음 · 약 23MB |
| `full` | T4 · T5 | 피아노 세기 10단 · 가장 긴 음 · 약 45MB |
| `main` | — | 팩 공장(`scripts/build-packs.mjs`) · 워크플로 |

받는 주소: `https://cdn.jsdelivr.net/gh/sin1311/djs-packs@<가지>/manifest.json` (막히면 `https://raw.githubusercontent.com/sin1311/djs-packs/<가지>/`)

## 출처 · 라이선스
- **Salamander Grand Piano V3** — Alexander Holm, [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/). 원본: https://archive.org/details/SalamanderGrandPianoV3 (sfz 정리본: GitHub sfzinstruments/SalamanderGrandPiano). 변경: 세기 레이어 일부만 골라 길이를 줄이고 Opus 로 다시 압축했어요.
- **VS Chamber Orchestra: Community Edition** — Versilian Studios (Sam Gossner · Simon Dalzell 외), [CC0](https://creativecommons.org/publicdomain/zero/1.0/). https://github.com/sgossner/VSCO-2-CE — 현악 · 플루트 · 트럼펫 · 하프 · 콘트라베이스.
- **어쿠스틱 기타 · 공간 응답(IR) 3종** — 이 프로젝트가 물리 모델(확장 카플러스-스트롱 · 영상원 + 지수 감쇠)로 직접 합성, CC0.

각 팩의 `manifest.json` 에 파일마다 sha256 · 출처 · 라이선스가 들어 있고, 앱은 라이선스 검사(상업 배포 안전 모드)와 sha256 확인을 통과한 팩만 써요.

## 다시 만들기
Actions 탭 → **build-packs** → **Run workflow**. 로컬에서는 `node scripts/build-packs.mjs --tier standard --out out/standard` (ffmpeg · git · 인터넷 필요).


## 장면 팩 (v1.0-C) — `scenes` 가지
- 만들기: Actions → **build-scenes** → Run workflow. 주제 10개(노을 도시 · 도시 야경 · 한낮 도심 · 겨울 광장 · 클럽 · 노을 들판 · 숲 · 바다 · 공장 · 아늑한 실내) × count 개를 Poly Haven 태그로 자동으로 골라요. 장면은 `scenes-1` · `scenes-2` … 가지에 40MB 씩 나눠 담고, 목록 `index.json` 은 `scenes` 가지에 있어요. `scripts/scene-factory.mjs` (앱 저장소의 같은 파일 사본) 이 Poly Haven(CC0) HDRI 를 받아 깊이 · 지면 캘리브레이션 · 2~3층 LDI 팩으로 만들어요.
- 모델: Depth Anything V2 **Small** (Apache-2.0 — Base/Large 는 비상업이라 쓰지 않아요) · YuNet 얼굴 검출 (MIT). 번호판은 휴리스틱 후보를 흐리고 사람 확인 목록(`report.json`)에 올려요.
- 형식: `index.json` (djs-scenes/1) → 장면마다 `manifest.json` (djs-scene/1, 파일마다 sha256) · 층마다 색 `l<k>.webp`(알파 포함) · 거리 `l<k>-dist.png`(log 거리 16비트, R = 위 · G = 아래 8비트).
- 장면 카드에는 "재구성 장면 · CC 자산" 처럼 정직하게 표시돼요. 출처 · 저작자는 manifest 의 `sources` 에 있어요.

## 대량 장면 (v1.0-D) — Actions → **build-mass**
- 후보 5000곳 이상(Poly Haven · ambientCG · 위키미디어 공용 · Panoramax · Mapillary) → 라이선스 · 품질 관문 → 분위기 서술어 72칸을 고르게 채우도록 선별(2000~3000곳) → 20개 작업이 나눠 만들어요.
- 두 번째 실행부터는 이어서 모으기: 이미 있는 장면은 그대로 두고, 지난번 `gaps.json` 의 빈 칸 검색어로 더 모아요.
- 저장소: 비밀값 `HF_TOKEN` + 입력 `hf_repo` 가 있으면 Hugging Face 데이터셋, 없으면 이 저장소의 가지(`scenes-r<회차>-<조각>`). 목록 · 빈 칸 보고서 · 하늘 도서관은 늘 `scenes` 가지.
- (선택) 비밀값 `MAPILLARY_TOKEN`: Mapillary 거리 사진(CC BY-SA → SA 팩).

## 장면 소리 출처 장부 v2 (녹음 팩 v3 ⓐ-2) — Actions → **amb-ledger**
- 종류마다 Openverse(찾기 도구일 뿐) + 위키미디어 공용 → **원본 페이지에서 라이선스 문구를 다시 확인**(페이지 사본 `pages/*.html.gz` · sha256 · 날짜) → 원본 통째로 받아 sha256 → ffprobe · 측정(꼭대기 · 클리핑 · 대역 · 크기) → YAMNet(말소리 · 음악 · 그 종류 같음) → 제외 규칙 · 원본 등급(A 무손실 · B 손실 고음질 · C 안 씀) → `amb-v3-ledger` 가지(`ledger.json` · `report.md` · 검토용 사본 `review/` — 팩엔 안 씀).
- 규칙 `scripts/amb-rules.mjs`(시험 `node scripts/amb-rules.test.mjs`): CC0 · PD 1순위 · CC BY 2순위 · SA · NC · ND · 샘플링+ · BBC · 소니스 · 픽사베이 제외 · 장부 빈칸 0.
- **12-04 엄격판(외부 검토 제미나이 · 지피티)**: 출처 = 위키미디어 공용 + 인터넷 아카이브(사람이 녹음 권리를 확인하기 전엔 보류 — 보고서 "사람 권리 확인 후보" 표) · 프리사운드 미리 듣기는 받지 않음(약관 · 손실 품질) · 원본 등급 A = 무손실 + 실제 대역 18 kHz · B = 무손실 16 ~ 18 kHz 또는 손실 160 kbps + 16 kHz · C 제외 · 결함 검사(모든 종류 같음 · 45초 이상 · 클리핑 · 대역 16 kHz · 좌우 위상 반전 · 2초 끊김 · 바람 마이크 · 손 잡음(짧은 저역 툭) · 전기 험 · 잔향 · 상용 라이브러리 꼬리표 · 말소리 · 음악 5 %) · 종류별 차이는 가까운 소리 잔향 0.45초(더 엄격) · 파도 · 천둥 바람 문턱 18 dB 둘뿐.
- **12-04 빠짐없이 보기**: 받기 상한(입력 `max`) · 시간 예산(입력 `budget` 분)에 걸려 못 본 후보도 보고서에 숫자로 · **이어 하기**(앞 장부에서 이미 받아 잰 후보는 건너뜀 · 입력 `fresh=yes` 면 처음부터) · 429 · 5xx 로 못 받은 원본은 끝에서 쉬고 다시 받기 · 받기 크기 800 MB · 인터넷 아카이브 검색 순서 고정(내려받기 순 500개) · 한 번 본 후보는 장부에서 사라지지 않음(이어 실음)
- **12-04 닫힌 쪽 실패**: 통과는 받고 · 재고 · 기계 귀를 거치고 · 등급 A · B 일 때만(측정 실패 · MIDI · 그림 · 영상 주소는 통과 못 함) · 같은 원본(sha256) 중복 제외 · 설명에 원래 출처가 적힌 사본(프리사운드 거울 · 픽사베이 · 믹스킷 · 효과음 라이브러리) 제외 · 합칠 때 받은 원본을 지금 규칙으로 다시 판정
- 지난 팩(`amb` 가지 dbcd1057)은 프리사운드 미리 듣기 mp3 → 24 kHz 후보 → 팩으로 세 번 손실돼 12 kHz 위가 거의 없어요 — v3 팩은 원본에서 한 번만 인코딩해요.
