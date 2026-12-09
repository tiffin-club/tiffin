# Campsite 백엔드·ERD PR 전수 리뷰 → tiffin 격차

2026-12-09. Campsite `main` 0cf5056(#610)의 코드와 이 원장(#1–#609)의 백엔드 행 전부(ops-infra, cron-rules, DB·KV·R2·DO·Queue)를 대조했다.

## 0. 먼저 바로잡을 것

- **Campsite는 Cloudflare Workflows를 쓰지 않았다.** `WorkflowEntrypoint`나 `workflows` 바인딩이 저장소 어디에도 없다. 실제로 쓴 것은 다음과 같다.
  - SQLite Durable Object 넷:
    - `CampsiteSql` (#47)
    - `PersonSpace` (#202)
    - `Playbook` (#316)
    - `CSide` (#317)
  - Queue `campsite-runs-<target>` (#314). staging에서만 켜져 있었다.
  - 15분 cron (#263)
  - R2 둘: 작품 파일은 내용 해시로 저장(#205), 나머지는 백업(#198)
  - KV
- **tiffin CLAUDE.md의 "정본 ERD"는 이미 은퇴한 Core의 것이다.** `users → workspaces → channels → runs → vistas → revisions → feed_entries`는 `packages/contracts`(옛 Core)의 ERD이고, #4의 재시작과 #196의 `campsite-core` 은퇴로 쓰이지 않게 됐다. 살아 있는 정본은 `next/docs/erd-account-do.md`(#338)이며, `tests/erd.test.ts`가 그 문서를 `CREATE TABLE`과 맞춰 본다.

## 1. Campsite의 살아 있는 ERD

| 저장소 | 단위 | 표 |
|---|---|---|
| `CampsiteSql` (`main`) | 전역 하나 | `works`, `posts`(workspace_id), `post_media`, `post_tags`, `post_access`, `events`, `work_stats`, `work_profiles`, `camp_run_log`, `browse_log`, `ops_day`/`ops_seen`/`ops_log`, `ops_alerts`, `ops_drill` |
| `PersonSpace` | 사람 하나 | `meta`, `lists`, `seen`, `mem`, `schedule`, `purge`, `dropkeys`, `camp`, `episode`, `rhythm`, `curation`, **`run`**, **`run_cost`** |
| `Playbook` | 전역 하나 | `entry`, `rev`, `rev_text` |
| R2 `WORKS` | — | `html/{sha256}`, `poster/{sha256}`. 버전은 레코드의 `versions`에 최대 20개 |
| KV | — | 작품·계정 레코드, 세션, 봉인 키 |

## 2. 실행 한 번 (Campsite 최종형, #160 → #263 → #314 → #315 → #316 → #539 → #546 → #595)

1. 사람이 누르거나 시각이 되면 `PersonSpace` 안에서 **한 트랜잭션**이 돈다.
   - 플랜 확인.
   - 한 사람에 한 번에 하나의 실행만 허용하는 잠금.
   - `run` 행 생성.
   - DO가 깨어 있는 시간은 몇 ms뿐이다.
2. 실행을 Queue로 넘기면 consumer Worker가 모델 루프를 돈다.
   - Worker는 CPU로 과금되고, DO는 기다린 시간까지 과금된다(#263).
   - 이 Worker의 벽시계 한도는 15분이다.
3. 끝나면 `finishRun`이 한 트랜잭션으로 다음을 한다.
   - 에피소드 한 행을 더한다.
   - `run_cost` 줄을 쓴다: 토큰, 비용, 브라우저 시간(#315).
   - 잠금을 푼다.
   - 다음 알람을 건다.
4. 안전장치
   - **20분 STALE**: Worker가 돌아오지 않아도 다음 실행을 막지 않는다(#546).
   - **멈춤**: `stop:` 키를 모든 `ask`가 확인한다(#539).
   - **연타는 실행 한 번**(#595).
   - 실행마다 **플레이북 판 번호**를 고정한다(#316, #338).
   - **앱을 꺼도 첫 회차가 만들어진다**(#419).
   - **읽은 것이 없으면 회차도 없다**(#591).

## 3. tiffin 지금

- 저장소는 D1 하나와 R2 `pages/{id}.html`뿐이다. DO도 Queue도 cron도 없다.
  - D1 표: `people`, `sessions`, `held`, `plans`, `spend`, `tiffins`, `apps`, `app_tokens`, `published`, `talk_tiffins`, `pages`.
- 페이지 만들기는 `POST /api/page` 요청의 NDJSON 스트림 안에서 돈다.
  - 앱이 닫히거나 연결이 끊기면 그 실행은 사라진다.
  - 그래서 Campsite #160 이전, 13분 마감 시절과 같은 상태다.

## 4. 격차 (중요한 순서)

| # | 빠진 것 | Campsite PR | tiffin에 넣을 모양 |
|---|---|---|---|
| 1 | **실행이 요청보다 오래 산다** | #160, #263, #314 | D1에 `runs`(id, person, place, brief, state, step, started_at, ended_at, code, playbook_rev)를 둔다. `POST /api/page`는 run을 만들고 202로 답한다. **Queue consumer**가 실제로 만든다. 앱은 `GET /api/runs/:id`로 카드를 다시 붙인다. Queue를 고른 이유는 Campsite가 이 경로로 출시했고 15분 벽시계 안에 들기 때문이다. |
| 2 | 잠금·STALE·멈춤·연타 | #546, #539, #595 | 조건부 `UPDATE runs` 하나로 한 사람당 실행 하나만 허용한다. 20분이 지나면 STALE로 닫는다. `stop`은 run의 state로 두고 `ask`마다 확인한다. |
| 3 | 실행별 원가 장부 | #315 | `run_cost`(run_id, rail, model, tokens_in/out, searches, cost_micros)를 둔다. 지금 `spend`는 하루 횟수만 센다. |
| 4 | 플레이북 판 고정 | #316, #338 | 당장은 run에 릴리스 sha를 남기는 것으로 충분하다. DO는 필요 없다. |
| 5 | 페이지 파일을 내용 해시로, 버전 보관 | #205, #206, `revisions.ts` | `pages/{sha256}`를 immutable로 저장하고, `page_versions` 또는 page 행의 sha 목록에 둔다. 고치기 라운드(#420, #515)와 되돌리기의 전제다. |
| 6 | 백업·복원 연습 | #198, #201 | D1은 Time Travel이 있지만 R2 페이지는 포함되지 않는다. 복원 연습 한 번이 필요하다. |
| 7 | 실행 지연·실패율 검사 | #210, #235 | `runs`가 생기면 SQL 한 줄로 볼 수 있다. ops 화면은 나중에 만든다. |
| 8 | 랭킹 이벤트·공유 범위 | #46, #57 | replay 7–8단계에서 한다. 지금은 아니다. |
| 9 | cron 정기 채움 | #263, #419 | replay 6단계에서 하고, #1의 `runs` 위에 cron이 run을 만드는 것만 더하면 된다. |

## 5. 옮기지 않는 것과 이유

- **PersonSpace DO**(#202)를 둔 이유는 KV 목록 덮어쓰기가 동시 좋아요를 잃었기 때문이다(20개 중 2개만 남음). tiffin은 목록이 D1 행이라 이 문제가 없다. D1 단일 쓰기 처리량은 `runs`의 step 쓰기를 실행당 십여 행 안쪽으로 제한해 지킨다.
- **KV 핫키 싸움**(#203–#228): tiffin은 KV를 쓰지 않는다. 이대로 유지한다.
- **실행을 DO 알람 안에서 돌리기**(#160): DO는 대기 시간이 과금되기 때문에 #263에서 되돌렸다.
- **옛 Core ERD**(workspaces/channels/feed_entries): 은퇴한 설계다. tiffin의 `tiffins`/`talk_tiffins`/`pages`가 next의 `camp`/`episode`에 해당한다.
