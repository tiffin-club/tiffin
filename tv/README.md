# Tiffin TV

`/tv` — 티핀의 린백(TV) 셸. `app-shell/web/tv.html` + `app-shell/web/src/tv/`에서 빌드되어 `app-shell/src/app.ts`의 Worker가 `/tv`(그리고 `/tv/pair`)로 서빙합니다.
앱의 번들·스타일과 분리된 자체 엔트리(`dist/tv.html`)라 TV에서 가볍게 열립니다.

## 폰 페어링 (Step 2)

- **게이트(`/tv`)**: 앱에 `POST /api/tv/pair`로 4자리 코드와 TV 세션(베어러 비밀 2개: `token`, `frame` — 저장소에는 SHA-256만)을 받아 QR(`/tv/pair?c=XXXX`)과 코드를 그립니다. 로그인한 폰이 코드를 `claim`하면 게이트가 **저절로** 닫히고 `Mine` 선반으로 들어갑니다.
- **폰 컨트롤러(`/tv/pair?c=XXXX` → `PairPage.tsx`, 390×844)**:
  - 비로그인 → 티핀 로그인(`then=/tv/pair?c=XXXX`로 복귀) → `[이 TV 연결하기]` 원탭 `claim`.
  - 연결 후: 지금 TV에서 재생 중인 작품과 상태(재생 중/일시정지) · 가상 리모컨(◀ 이전 · ⏯ · ▶ 다음 · 선반 · 처음부터) · 🎤 말하기(`hearing.ts`; 명령은 TV로, 명령이 아닌 말은 코멘트 입력으로) · `Mine` 1탭 TV 전송 · 현재 작품에 `@에이전트` 코멘트(`POST /api/pages/{id}/asks`).
- **선반**: `Mine` ↔ `공개 Lounge` 탭. 리모컨 `▲`를 맨 윗줄에서 누르면 전환(미페어링 TV는 Lounge만). `Mine`은 페어링된 TV의 베어러 토큰(`GET /api/tv/feed?tab=mine`)이 있어야 열립니다.
- **API (`app-shell/src/tv/tv.ts`, `frame.ts`)**: `POST /api/tv/pair`, `POST /api/tv/pair/claim`(로그인 필수·x-tiffin), `GET /api/tv/state`(TV=베어러, 폰=쿠키), `POST /api/tv/command`(claim한 사람만), `POST /api/tv/playing`(TV가 재생 작품·일시정지 보고), `GET /api/tv/feed?tab=mine|lounge`.
- **에이전트 수정 감지**: `/api/tv/state`의 `playing.rev`(페이지 최신 버전 + 대기 중 변경)가 바뀌면 TV는 "새 수정본이 도착했어요" 토스트와 함께 스테이지를 갱신하고, 폰은 `새 수정본 도착`을 표시합니다.
- 보안 정책은 그대로입니다: `app-shell/src/play/serve.ts`의 `sandbox allow-scripts allow-pointer-lock`·`frame-ancestors`(일반 재생은 앱 오리진만), `SHELL_CSP` 한 줄도 완화하지 않았습니다. 페어링된 TV는 자기 `frame` 키(`/play/<id>?tvk=…`)로만 그 사람의 `Mine`을 재생하며, 그 재생 응답에 한해 `frame-ancestors`에 `file:`을 더합니다(로컬 `.wgt`가 `file://`에서 프레임을 띄우기 위한 최소 범위).

## 로컬 번들 `.wgt` (Step 3)

- `cd app-shell && npm run build:tv-wgt` — TV 셸만 `file://`용으로 따로 빌드(`vite build --mode tvwgt`: `base './'`, `publicDir: false`, 앱 오리진 `https://staging.tiffin.club`를 `__TV_API_ORIGIN__`으로 주입) → `tv/tizen/tv.html`·`assets/`로 복사 → 미서명 zip `.wgt`(`tv/TiffinTV-unsigned.wgt`)까지 생성합니다.
- `tv/tizen/`의 `config.xml`은 `<content src="tv.html"/>` — 패키지 안의 로컬 번들에서 바로 부팅하고, API·재생 프레임·폰 페어링 페이지만 앱 오리진에 묻습니다.
- `file://`(Origin `null`)에서 오는 API 요청은 `app-shell/src/tv/tv.ts`의 `tvPreflight`/`tvCors`가 `/api/tv/*`, `/api/feed`, `/api/pages/*`, `/api/hear*`에 한해 **쿠키 없이** 허용합니다(TV는 베어러 토큰, `Access-Control-Allow-Credentials` 없음).
- `tizen/` — 삼성 TV / 삼탠바이미용 껍데기(`config.xml`, `icon.png`)와 설치 안내. 자세한 리모컨 매핑·문제 해결은 [`tizen/README.md`](tizen/README.md).
