# Tiffin for Samsung TV (Tizen local bundle)

`/tv`는 app-shell의 Worker가 서빙하는 별도 셸(`app-shell/web/tv.html` → `dist/tv.html`, `app-shell/web/src/tv/`)입니다.
이 폴더의 `.wgt`는 **로컬 번들(Step 3)**입니다: `cd app-shell && npm run build:tv-wgt`가 TV 셸만 따로 빌드해 `tv/tizen/tv.html`·`assets/`로 복사하고 미서명 `tv/TiffinTV-unsigned.wgt`를 묶습니다. 앱 껍데기는 패키지 안에서 바로 부팅하고(네트워크 없음), API·재생 프레임·폰 페어링 페이지만 `https://staging.tiffin.club`에 묻습니다(`src/tv/tv.ts`, `tvData.ts`의 `API_ORIGIN`).
`app-shell/src/play/serve.ts`의 `sandbox allow-scripts allow-pointer-lock` · `frame-ancestors`와 `shell.ts`의 `SHELL_CSP`는 **한 줄도 풀지 않았습니다** — 페어링된 TV의 재생(`/play/<id>?tvk=…`)에만 `frame-ancestors`에 `file:`을 더합니다.

---

## 0. 삼탠바이미(Samsung Smart Monitor M5/M7/M8) 브라우저에서 바로 열기 — 설치 0

머지 후 삼탠바이미에 딸린 리모컨으로 **브라우저** 앱을 열고 주소창에 한 줄:

```
https://staging.tiffin.club/tv
```

- 즐겨찾기(★)에 넣어 두면 리모컨 두 번으로 열립니다. `.wgt` 설치, Developer Mode, 인증서 — 아무것도 필요 없습니다.
- 화면을 세로로 돌려도 페어링 게이트·채널 선반·HUD·🎤 말하기·종료 확인창이 모두 `1080×1920`으로 다시 배치됩니다(세이프 박스 5%: 좌우 54px · 상하 96px).
- 마우스/터치패드도 됩니다: 선반 카드 클릭, HUD의 `말하기` 클릭, HUD가 숨은 뒤엔 왼쪽 위 `TIFFIN TV` 칩에 마우스를 올리면 HUD가 돌아옵니다.
- 이 브라우저에서 `staging.tiffin.club`에 로그인해 둔 세션이 있으면 🎤 `말하기`가 실제로 `/api/hear`(ElevenLabs Scribe)로 연결됩니다. 로그인 전이면 "TV가 로그인돼 있지 않아요"라고 정직하게 말합니다.

## 1. 같은 브라우저 — 이 말이 꼭 필요합니다

| 무엇 | 이 TV에서 정말 되는가 |
| --- | --- |
| 리모컨 D-pad · OK · ↩(10009) · ⏯(10252) · 채널 로커(427/428) | **됩니다** (Tizen keyCode, `web/src/tv/tvKeys.ts`) |
| 음량 +/- · 음소거 | TV OS가 직접 처리합니다. 앱이 가로채지 않습니다. |
| 리모컨 오른쪽 위 **🎤 버튼** | **앱이 가로챌 수 없습니다.** 삼성 Bixby/Alexa(설정에 따라 Google)가 가집니다. `tvinputdevice.registerKey`에도 없습니다. 그래서 말하기는 **화면의 🎤 말하기 pill을 `▼`로 포커스하고 `OK`**로 시작합니다. |
| TV 자체 마이크로 `getUserMedia({audio:true})` | **Tizen TV WebEngine은 대개 세 번째 앱에 마이크를 열어 주지 않습니다.** 그래서 기능 감지(`canOpenMic`)를 하고, 없거나 거부되면 "TV 마이크 권한/미지원 — 페어링된 폰 마이크로 말해 주세요"를 띄웁니다. 조용히 실패하지 않습니다. |
| 말하기의 서버 경로 (`/api/hear` → `/api/hear/done`, `wss://api.elevenlabs.io`) | **진짜입니다.** 앱의 `web/src/hearing.ts`를 그대로 재사용합니다(토큰은 Worker가 발급, `src/hear/hear.ts`). 이 PR에서 `/api/hear`를 app origin(core)에도 연결했습니다 — 단 `ELEVENLABS_API_KEY`와 `HEAR_DAY_SECONDS`가 있는 Worker에서만 열립니다(없으면 404 `NOT_HERE`, 스테이징은 값이 있고 프로덕션은 아직 없음). 로그인 세션이 필요합니다(401 `SIGN_IN`). |
| 폰 페어링(`/tv/pair?c=XXXX` · `/api/tv/pair*`) | **됩니다(Step 2).** 게이트가 앱에서 받은 4자리 코드를 QR로 그립니다. 로그인한 폰이 코드를 `claim`하면 게이트가 저절로 닫히고 `Mine` 선반으로 들어가며, 폰은 리모컨·🎤 말하기·`Mine` 1탭 전송·`@에이전트` 코멘트 컨트롤러가 됩니다(`app-shell/web/src/tv/PairPage.tsx`). |
| 로컬 번들 부팅(Step 3) | **됩니다(빌드).** `npm run build:tv-wgt`가 `tv/tizen/tv.html`+`assets/`와 미서명 `tv/TiffinTV-unsigned.wgt`를 만듭니다. 실기기 Tizen 서명·설치는 PC의 Tizen Studio 인증서가 필요합니다. |
| `.wgt` 서명·패키징 | 이 작업 환경에는 Tizen Studio/`tizen` CLI·`sdb`가 없어 **실행하지 못했습니다.** 서명된 `.wgt`를 지어내지 않았습니다. 아래 절차로 PC에서 만드세요. |

## 2. 삼성 TV / 삼탠바이미에 `.wgt` 사이드로드 (개발자 모드)

### 2.1 준비물 (PC)
- **Tizen Studio** + **TV Extensions 6.0 이상** (또는 Samsung Extension for Visual Studio Code)
- **Samsung Certificate Extension**: Samsung 계정 로그인 → Certificate Profile 생성 (TV용 `Samsung` 인증서). 없으면 패키징이 서명에서 멈춥니다.
- `sdb`·`tizen` CLI가 PATH에 있어야 합니다: 보통 `~/tizen-studio/tools`와 `~/tizen-studio/tools/ide/bin`

### 2.2 TV에서 개발자 모드 켜기
1. 리모컨으로 **Apps** → 상단 검색/앱 목록에서 리모컨 숫자 **`1` `2` `3` `4` `5`** 순서 입력 (또는 Apps 화면에서 `123` 버튼).
2. **Developer Mode ON**, **Host PC IP**에 개발 PC의 IP 입력 → **OK** → TV 재부팅(전원 껐다 켜기).

### 2.3 빌드 · 설치 · 실행
```bash
# 1) TV와 연결 (같은 네트워크, 첫 연결 때 TV 화면의 허용 팝업 확인)
sdb connect <TV_IP>:26101
sdb devices                         # TV가 목록에 보여야 함

# 2) 서명 프로파일로 패키지 (Tizen Studio에서 만든 프로파일 이름)
tizen package -t wgt -s <CERT_PROFILE> -- tv/tizen
#   → tv/tizen/Tiffin.wgt (또는 tiffinclub-0.1.0.wgt)

# 3) 설치와 실행
tizen install -n Tiffin.wgt -t <TV_DEVICE_NAME>
tizen run -p tiffinclub.TiffinTV -t <TV_DEVICE_NAME>
```

### 2.4 개발 중 빠른 반복
- 껍데기가 패키지 안의 로컬 번들이라, UI를 바꿨으면 `cd app-shell && npm run build:tv-wgt`로 다시 묶고 `.wgt`를 다시 설치해야 합니다(설치 전에는 `https://staging.tiffin.club/tv`를 브라우저로 열어 보는 편이 빠릅니다).
- 빌드 산출물(`tv/tizen/tv.html`, `tv/tizen/assets/`, `tv/*.wgt`)은 git에 들어가지 않습니다(`.gitignore`).
- QR 주소 직행 테스트: `https://staging.tiffin.club/tv?p=<page_id>&k=<share_key>` (단일 페이지 바로 재생)
- 개발용 페어링 스킵: `https://staging.tiffin.club/tv?code=4829` → 게이트를 건너뛰고 선반부터
- 오버스캔 가이드: `.../tv?guide=1` 또는 리모컨 노란색 키(있을 때만)
- PC 브라우저에서 리모컨 흉내: 방향키 · `Enter` · `Esc`/`Backspace` · `v`(말하기) · 채널 로커는 키보드에 없으므로 마우스로 선반 카드 클릭

## 3. 리모컨 — 흰색 SolarCell 리모컨 실제 버튼 기준

흰색 SolarCell(2022+)에는 **되감기/빨리감기 버튼과 별도 색상 버튼이 없습니다.** 그래서 HUD 힌트에도 그것들을 표시하지 않습니다.

| 리모컨 | Tizen keyCode | TV에서 하는 일 |
| --- | --- | --- |
| D-pad `◀` `▶` | 37 / 39 | 이전 / 다음 채널 (선반에서는 이동) |
| D-pad `▲` `▼` | 38 / 40 | `▲` 채널 선반 열기 · `▼` HUD의 🎤 말하기 pill 포커스 (선반에서는 행 이동) |
| OK | 13 | 재생/일시정지 · 말하기 pill에선 듣기 시작 · 메뉴에선 선택 |
| `↩` Return | **10009** | 선반 닫기 → 말하기 취소 → (루트에서) 종료 확인창. 확인 시 `tizen.application.getCurrentApplication().exit()` |
| `⏯` Play/Pause | **10252** | 재생/일시정지 (말하기 중엔 멈추기) |
| 채널 로커 `▲` `▼` | **427 / 428** | 다음 / 이전 채널로 바로 전환 (선반에서는 한 줄씩 넘기기) |
| 음량 `+` `-`, 음소거 | (OS) | TV가 직접 처리 — 가로채지 않음 |
| `123`/설정 | (제공 시) | 아래 색상 키 대체 동작 — 저장소형 리모컨/구형 리모컨·키보드에서만 의미 |
| 색상 키 빨강/초록/노랑/파랑 | 403–406 | (이 리모컨엔 없음) 빨강=재생/정지 · 초록=선반 · 노랑=오버스캔 가이드 · 파랑=새 페어링 코드 |
| 키보드 `v` | — | 🎤 말하기 시작/멈추기 (개발·PC 테스트용) |

`MediaPlayPause` · `ChannelUp/ChannelDown` · `ColorF0Red–Blue`는 `tizen.tvinputdevice.registerKey(...)`로 등록합니다 — 위젯의 로컬 번들(`tv.html`, 위젯 자신의 `file://` 오리진)에서 `main.tsx`가 첫 렌더 전에 `tvKeys.ts`의 `TIZEN_REGISTER` 11키를 등록합니다(일반 브라우저에선 가드). 방향키·OK·Return·채널 로커는 등록 없이 Tizen TV가 모든 앱에 보냅니다.

## 4. 화면 규칙 요약

- **1920×1080 가로**와 **1080×1920 세로** 모두: 글자 크기는 `vmin`(짧은 변 1080px 기준 1vmin = 10.8px)이라 두 방향에서 물리 크기가 같습니다. 본문 ≥ 24px, 라벨 ≥ 18px, 헤드라인 ≥ 44px.
- **오버스캔 5%**: 가로는 좌우 96px · 상하 54px, 세로는 좌우 54px · 상하 96px. 재생 프레임에는 같은 값을 `?tfsafe=top,right,bottom,left`와 `{tiffin:'safe'}` 브리지 메시지로 알려 줍니다(화면을 돌리면 다시 보냄).
- **선반**: 가로 4열 · 세로 2열. 포커스 링은 타일마다 그리는 대신 **하나의 액체 유리 렌즈**(`lens.ts`)가 `transform`만으로 타일 사이를 미끄러집니다(`cubic-bezier(.22,1,.36,1)`).
- **Liquid Glass**: 게이트 QR 카드, 선반 헤더/카운트/카드, HUD의 🎤 pill, 말하기 카드, 종료 확인창, 토스트에만 적용합니다. **재생 중인 샌드박스 iframe 위에 전체 화면 WebGL 굴절 셰이더는 두지 않습니다** — 부모 셸은 다른 출처 없는 프레임의 픽셀을 읽을 수 없고, 삼탠바이미 GPU는 3D/게임 페이지에서 프레임을 잃습니다. 대신:
  - `@supports not (backdrop-filter: blur(1px))` 폴백(불투명 틴트)
  - GPU를 쓰는 페이지(`feat.kind`가 `scene`/`canvas`, `cat=game`, `tags`의 `game`/`webgl`, 2MB 초과 번들)가 재생 중이면 `.tv[data-heavy='true']`로 **블러를 끕니다** — 앱의 `[data-game]` 규칙과 같은 철학.
  - 추가 런타임 의존성 없음(`bilalgursen/liquid-glass` 미사용, Tiffin 자체 CSS·토큰만). 앱 토큰 `--glass-fill`, `--glass-filter`, `--glass-edge`, `--ease`, `--accent`를 TV 시트에 같은 이름으로 옮겨 씁니다.
  - `prefers-reduced-motion: reduce`에서 모든 전환·애니메이션을 끕니다.

## 5. 문제 해결

- **`tizen package`가 서명에서 실패** → Tizen Studio의 Certificate Extension에서 TV용 Samsung 인증서 프로파일을 먼저 만드세요. `-s <프로파일명>`이 그 이름과 같아야 합니다.
- **`sdb devices`에 TV가 안 보임** → TV 개발자 모드의 Host PC IP가 개발 PC IP와 같은지, 26101 포트가 막히지 않았는지(같은 Wi-Fi/AP isolation 끄기) 확인.
- **TV에서 흰 화면** → 먼저 `npm run build:tv-wgt`로 `tv/tizen/tv.html`·`assets/`가 들어 있는지 확인. 그다음 TV 인터넷 연결과 `https://staging.tiffin.club` 접근 가능 여부(`config.xml`의 `<access origin>`).
- **`/api/hear`가 404 `NOT_HERE`** → 그 Worker에 `ELEVENLABS_API_KEY` 비밀값과 `HEAR_DAY_SECONDS` 변수가 없습니다(`src/hear/hear.ts`). 스테이징은 변수가 설정돼 있고, 키는 대시보드에서 한 번 넣어 주세요.
- **말하기가 401 `SIGN_IN`** → TV가 페어링되지 않았습니다. 폰으로 QR을 찍어 연결하면 TV의 베어러 토큰으로 `/api/hear`가 열립니다(폰 컨트롤러의 🎤 말하기는 언제나 폰 마이크로 됩니다).
- **말하기가 즉시 "TV 마이크 권한/미지원"** → 그 엔진이 `getUserMedia`를 열지 않았거나 사용자가 거부한 경우입니다. 페어링된 폰 마이크로 말해 주세요.

## 6. 스토어 출시(Phase 1.5) 전에 남은 것

- Samsung Seller Office 계정·파트너 인증, `https://tiffin.club/tv`로 전환(`config.xml`의 `content`·`access`).
- 오디오 자동재생: 첫 `OK`(사용자 제스처) 뒤 나레이션이 나오는지 실기기 Tizen WebEngine에서 확인 필요.
- 마이크를 쓰는 앱으로 심사를 받을 경우 Seller Office의 음성 수집 소명 자료.
