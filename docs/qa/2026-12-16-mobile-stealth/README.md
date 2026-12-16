# 모바일·스텔스 UX 스펙 (2026-12-16) — 전/후

390×844, DPR 2, `hasTouch`, 로컬 `wrangler dev`(실제 브리지 주입), CDP 실터치. Chromium 기준이며 실기기(WebKit)가 아니다.
다시 찍기: `cd app-shell && npx vite build && node ../docs/qa/2026-12-16-mobile-stealth/shots.mjs ../docs/qa/2026-12-16-mobile-stealth after`.
한 장 비교: `compare.png` (위 전, 아래 후).
수치는 `before.json`(HEAD `052f718` 계열)과 `after.json`에 있다.

| # | 판정 | 전 | 후 | 잡는 테스트 |
|---|---|---|---|---|
| 1 | 캔버스 장: foot 스와이프·`‹/›`·점, 가장자리 존 | 넘어가지 않음, 화살표 없음, 점 10×30 | 모두 넘어감, 화살표 40×44, 점 24×44 | `foot-turn.e2e` (#596) |
| 2 | Focus에서 네 경로 막힘, 22px 격자 덮임 없음 | — | 통과 | `focus.e2e` |
| 3 | 드래그 취소 뒤 450ms 안 평평, 선택 0 | 선택 "aits for it…" | 평평, 선택 "" | `single-mount.e2e`, `leaf-cancel.test` (#601) |
| 4 | 정지 1개 / 넘김 중 2개 / 뒤 1개 | 2 / – / 2 | 1 / 2 / 1 | `single-mount.e2e` (#601) |
| 5 | 무대 밖 `tiffin.action` 즉시 답, 타임아웃 0 | ok 0 · fail 3 "did not answer" | 29/29 답, TIMEOUT 0. 넘어오는 중인 장은 최대 3s 붙잡았다 도착하면 답(의도) | `offstage-ask.e2e` (#602) |
| 6 | pause 동안 rAF 0, resume 후 정상 | Chromium이 1→1로 얼림 | 시트 아래 0프레임, 놓으면 60 | `offstage-ask.e2e` (#602) |
| 7 | Focus 박스 ⊇ `⛶`·기기 인셋, 첫 프레임부터 | `64,0,0,0`, `⛶` 미포함 | `56,56,0,0`(⛶ 334–378×12–56 포함). 장은 박스를 잰 뒤에만 마운트되어 첫 `?tfsafe=`가 `0,0,0,0`일 수 없다. Focus 안에서 새 장이 마운트되는 길은 없다(넘김이 막힘). 그래서 컷 10은 찍을 장면이 없다 | `focus.e2e`, `safe.test` |
| 8 | 페이지 100% 전면, 상시 크롬 ≤100px, 2.5s 뒤 물러남, 200ms 안 복귀 | 390×622 (73.7%), 3s 뒤에도 전부 보임 | 390×844. 100px 이하는 물러난 뒤에만 지킨다: 92px(`‹/›`·점·Focus). 깨어 있을 때는 276px(헤더 56 + 레일 + foot). 스펙의 두 띠 합도 56 + 96 = 152라서 100에 닿을 수 없다. 물러나도 페이지가 받는 박스는 그대로(`56,60,104,0`)라 페이지가 움직이지 않는다. 복귀 87ms | `stealth.e2e`, `stealth.test` |
| 9 | 회귀 | focus·switch 빨강(기존) | check, vitest, e2e focus·turning·play·face·hear·keyboard·stealth·foot-turn·single-mount·offstage-ask 통과. switch는 기존 실패 그대로(캡슐 208px ≠ 126) | |
| 10 | 주장 안 하는 장은 페이지 드래그로 넘어감 | 통과 | 통과 | `turning.e2e`, `single-mount.e2e` |

실기기에서만 볼 수 있는 것(스펙 §8): 노치·홈 바 컷 13, iOS 선택 핸들, WebKit의 무대 밖 rAF, 물러난 뒤 사람이 나가는 길을 찾는지.
