# 개인화 콘텐츠 공급: Edition

크리에이터가 올린 살아있는 무대를 사용자의 에이전트가 그 사람에게 맞게 바꾸고, 매일 유지해 Living에 놓는 구조입니다.

- 상태: 제안. `app-shell/`은 바꾸지 않았습니다. 아래에서 **신설**이라고 적은 것은 아직 없는 것입니다.
- 체험: 같은 폴더의 `poc.html` (단독 파일, 저장·네트워크 없음)
- 기준 코드: `main` `4dcd66b` (#1006~#1013). `work/hermes-tiffin-backend-spec.md`는 저장소에서 찾지 못해 병합된 코드를 계약으로 삼았습니다.

## 1. 이름과 기존 계약

**Edition(내 에디션)**: 한 사람이 다른 사람의 페이지를 바탕으로 만든 자기 소유의 페이지입니다. 자기 에이전트가 유지하고, 바탕이 된 **원본(Origin)** 이 어느 판인지 기억합니다.

| 이미 있는 말 | Edition과의 차이 |
|---|---|
| Fork (`src/store/fork.ts`) | 스토어 복제본. 원본이 바뀌어도 따라가지 않음 |
| Remix (`src/page/remix.ts`) | 스타터의 1회 복제. 원본과의 연결은 `remixed_from` 기록뿐 |
| Save | 복제하지 않고 다시 찾아올 길만 보관 |
| Subscription | 다시 볼 페이지로 고정. Edition도 이것으로 Living에 놓임 |

브리프의 용어는 다음과 같이 옮깁니다.

| 브리프 | 실제 코드 |
|---|---|
| `subscriptions` | `page_subscriptions`, `/api/subscriptions` |
| `delta` | `/api/subscriptions/delta?after=<change_id>` |
| `changelog_line` | `page_changes.line` (200자 한 줄) |
| `maintainer_runs` | 해당 테이블 없음. `page_maintainers`(정책), `page_maintainer_triggers`(깨우기), `hermes_wakes`(전달 기록)로 나뉨 |

## 2. 원본과 Edition의 관계

### 2.1 소유
Edition은 사용자가 만든 페이지(`pages.made_by = 사용자`)입니다. 깨우기는 페이지 소유자의 에이전트에게만 가고, Living도 소유자에게만 유지 상태를 보여 주기 때문입니다. 원본 위에 덧씌우는 방식으로는 이 둘을 쓸 수 없습니다.

### 2.2 네 층

| 층 | 있는 곳 | 바꾸는 쪽 | 원본이 갱신될 때 |
|---|---|---|---|
| **뼈대**: 구조, 그림, 상호작용 | `index.html`, `assets/` | 크리에이터 | 새 뼈대를 받음 |
| **내용**: 오늘 보여 줄 것 | `data.json` | 에이전트, 파이프 | 내가 바꾼 경로만 유지, 나머지는 새 값 |
| **의도**: 무엇을 왜 바꿨는지 | `page_editions.intent` (**신설**) | 에이전트, 사용자 | 유지. 다시 적용하는 근거 |
| **흔적**: 다시 들은 음절, 진도 | `page_state` (`tiffin.action`) | 사용자 | 손대지 않음 |

흔적은 지금도 페이지·사람별로 HTML과 따로 저장되고, `update_page`는 페이지 id를 유지합니다. 그래서 뼈대를 바꿔도 남습니다. 단, 새 뼈대가 같은 키를 읽어야 합니다.

### 2.3 자리(Slot): 크리에이터가 열어 둔 곳
**신설.** 크리에이터는 바뀌어도 되는 데이터 경로를 HTML 머리에 선언합니다. `tiffin-keep` 블록과 같은 방식입니다.

```html
<script type="application/json" id="tiffin-slots">
{ "edition": true,
  "slots": {
    "place": { "path": "place", "of": ["floor", "table"], "says": "where the scene happens" },
    "level": { "path": "level", "of": ["few", "all"], "says": "how much is said at once" },
    "scenes": { "path": "scenes", "says": "one scene a day: a picture and three phrases" } },
  "state": ["held"] }
</script>
```

- `edition: true`가 있는 페이지만 개인화할 수 있습니다. 기본은 닫힘입니다.
- `of`가 있으면 크리에이터가 준비한 선택지라 **모델 없이 즉시** 바뀝니다. 없으면 에이전트가 내용을 씁니다.
- `state`는 새 뼈대도 계속 읽겠다고 약속하는 흔적의 키입니다.

### 2.4 개인화의 두 깊이

| 깊이 | 바꾸는 것 | 쓰는 도구 | 원본 갱신 |
|---|---|---|---|
| `data` (기본) | 자리의 내용만 | `set_page_data` | 코드가 자동 병합, 모델 비용 없음 |
| `structure` | HTML까지 | `update_page` | 에이전트가 의도를 다시 적용 |

대부분은 `data`에 머무는 것이 좋습니다. 갱신이 안전하고, 크리에이터의 완성도가 그대로 남습니다.

### 2.5 원본 갱신의 병합
비교하는 셋은 **바탕**(개인화할 때의 원본), **새 원본**, **내 것**입니다.

| 경로의 상태 | 결과 |
|---|---|
| 나만 바꿈 | 내 것 |
| 원본만 바꿈 | 새 원본 |
| 둘 다 바꿈 | 내 것. 원본의 변화는 다음 깨우기에 알림 |
| 원본이 새로 추가 | 새 원본 |
| 내가 바꾼 자리를 원본이 없앰 | 자동 병합을 멈추고 이전 판 유지. 에이전트에게 넘김 |

`data` 깊이의 순서:
1. 새 원본의 뼈대에 병합한 데이터를 넣어 임시로 만듭니다.
2. 다른 업로드와 같은 관문(재생 검사, 형태 검사)을 통과시킵니다.
3. 통과하면 새 판으로 올리고 `page_changes`에 한 줄을 남깁니다. 바탕을 새 원본으로 옮깁니다.
4. 통과하지 못하면 지금 판을 그대로 둡니다.

`structure` 깊이는 HTML을 글자 단위로 합치지 않습니다. 에이전트가 새 원본과 의도를 받아 그 자리에서 다시 만듭니다.

- **바탕 보관:** 판은 최근 10개, 30일까지만 남습니다(`VERSIONS_KEPT`, `VERSIONS_DAYS`). 원본의 판 번호만 기억하면 비교할 대상이 사라지므로, 개인화 시점의 HTML과 데이터를 Edition 쪽에 복사해 둡니다.
- **되돌리기:** 기존 `revert_page`를 씁니다. 되돌린 판의 원본 갱신은 다시 권하지 않습니다.
- **원본이 사라질 때:** Edition은 남고 갱신만 멈춥니다. 원본이 안전 문제로 내려간 경우는 예외이며 9장에서 결정이 필요합니다.
- **크리에이터의 허용 철회:** 새 Edition만 막습니다. 이미 만든 것은 남습니다.

### 2.6 신설 테이블
추가만 하는 형태입니다. 병합할 때는 `docs/ERD.md`도 함께 바꿉니다.

```sql
CREATE TABLE page_editions (
  page_id TEXT PRIMARY KEY REFERENCES pages(id) ON DELETE CASCADE,
  place TEXT NOT NULL DEFAULT '',
  origin_id TEXT NOT NULL,              -- 외래 키 아님: 원본이 지워져도 Edition은 남는다
  base_version INTEGER NOT NULL,        -- 바탕이 된 원본의 판
  base_html_sha TEXT NOT NULL,          -- pages/{page_id}/base/ 에 둔 복사본
  base_data_sha TEXT,
  origin_seen INTEGER NOT NULL,         -- 마지막으로 살펴본 원본의 판
  depth TEXT NOT NULL DEFAULT 'data' CHECK (depth IN ('data', 'structure')),
  follows INTEGER NOT NULL DEFAULT 1,   -- 0: 원본을 더 따라가지 않음
  intent TEXT NOT NULL DEFAULT '{}',    -- JSON {경로: 짧은 이유}
  made_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);
CREATE INDEX page_editions_origin ON page_editions (origin_id, follows);
```

`pages.remixed_from`도 함께 적어 Details의 출처 표시와 크리에이터의 리믹스 수를 그대로 씁니다.

## 3. 맥락 주입 루프

### 3.1 맥락이 있는 곳
맥락은 사용자의 에이전트(Hermes)에 있습니다. tiffin은 관심사·일정·지역 프로필을 만들지 않습니다.

| 정보 | Hermes | tiffin | 크리에이터 | 링크로 연 사람 |
|---|---|---|---|---|
| "목요일 14시, ○○ 공장" | 앎 | 모름 | 모름 | 모름 |
| 장소가 공장, 문장은 짧게 | 앎 | `data.json` | 모름 | 보임 |
| 다시 들은 음절 | 깨어날 때 받음 | `page_state` | 모름 | 모름 |

- 페이지, `line`, `intent`에는 원문을 넣지 않고 **변주된 결과**만 담습니다. `line`에 "목요일 방문 전" 대신 "The samples are on the table"이라고 씁니다.
- Edition은 비공개로 시작하고, 구독은 만든 사람에게 알리지 않습니다. 크리에이터에게는 지금처럼 총 수만 보입니다.

### 3.2 언제 제안하는가

| 신호 | 아는 곳 | 하는 일 |
|---|---|---|
| 페이지 안에서 다시 듣거나 다른 문장을 고름 | 페이지와 앱, 그 자리에서만 | `Make my edition` 버튼이 옅은 색에서 진한 색으로 바뀜 |
| 같은 원본을 다른 날 다시 엶 | 그 기기 | 처음부터 진한 색 |
| 에이전트가 아는 일정·일과 원본이 맞음 | Hermes | 대화에서 한 번 제안. tiffin이 띄우는 알림은 없음 |

- 버튼은 늘 같은 자리에 있습니다. 팝업, 배너, 질문 폼을 쓰지 않습니다.
- 누르지 않고 닫으면 끝입니다. 거절을 묻거나 기록하지 않습니다.
- Hermes의 제안은 원본마다 한 번입니다.

### 3.3 처음 만들 때
1. 누르는 즉시 1:1 사본과 구독을 만듭니다. 화면은 그대로 이어집니다.
2. 자리에 `of`가 있으면 가장 가까운 선택으로 바로 바뀝니다. Hermes가 연결돼 있지 않으면 크리에이터의 첫 선택입니다.
3. Hermes를 `manual`로 깨웁니다. 에이전트의 변주는 도착하는 대로 같은 페이지에 들어옵니다. 보고 있으면 그 자리에서, 닫았으면 Living의 한 줄로 보입니다.
4. 맞지 않는 맥락은 하단의 문장에서 고칩니다. *On the factory floor*를 누르면 *At the dinner table*이 됩니다. 이 선택은 `intent`에 사용자의 결정으로 남고, 에이전트가 덮어쓰지 않습니다.

### 3.4 매일의 유지

```
시계(schedule) ─ page_maintainer_triggers ─ GET /api/maintainer/next ─ Hermes
                                                                       │ 흔적 + 맥락 + 원본 변화를 읽고 판단
사용자의 흔적(page_state) ◀─ 소비 ─ Living ◀─ page_changes ◀─ set_page_data 또는 update_page
```

기본 정책은 `mode: agent`, `trigger: schedule`, `every_s: 86400`이고, 휴지 6시간과 하루 3회 상한은 지금 기본값을 씁니다. 파이프가 있는 페이지는 `both`여야 합니다. `agent`에서는 파이프가 멈추기 때문입니다.

깨우기 응답에 더할 것(**신설**):

```json
{ "edition": {
    "slots": { "place": "floor", "level": "few" },
    "intent": { "place": "chosen by the person" },
    "mine": { "held": { "lead": ["期"] } },
    "origin": { "changed": true, "version": 7, "line": "The other side answers now" } } }
```

- `mine`이 핵심입니다. 지금 깨우기 응답에는 사용자의 흔적이 없어서, 에이전트가 어제 무엇에 막혔는지 알 수 없습니다.
- 새 깨우기 이유 `origin_changed`는 만들지 않습니다. `reason`은 세 값만 받고, 자동 깨우기는 정책의 `trigger`와 같아야 합니다. 원본 변화는 다음 정기 깨우기에 함께 싣습니다.
- `set_page_data`는 깨우기를 닫지 않습니다. `update_page`만 자동으로 닫으므로, 데이터만 바꾼 에이전트는 `ack`를 `done`으로 보내야 합니다. 바꿀 것이 없으면 `skipped`입니다.
- 에이전트에게는 사실만 전합니다. 무엇을 만들지는 에이전트가 정합니다.

**실패할 때:** 24시간 안에 답이 없으면 만료되고, 세 번 이어지면 깨우기를 멈춥니다. 페이지는 마지막 상태로 계속 재생되고, `data` 깊이의 원본 갱신은 모델이 필요 없어 계속 들어옵니다.

## 4. 공급 UX

앱의 틀(버튼, 하단 문장, Living)과 페이지의 내용은 `CONTENT_BOUNDARY.md`대로 나눕니다.

### 4.1 발견: Lounge
| 보이는 것 | 할 수 있는 것 |
|---|---|
| 원본이 큰 한 장으로 놓임. 이름과 만든 곳 | 열면 전체 화면. 문장이 재생되고 성조가 지평선을 따라 흐름 |
| 하단에 `Make my edition` | 문장을 하나라도 만지면 버튼이 진해짐 |

### 4.2 내 맥락 입히기: Personalize & Keep
| 보이는 것 | 할 수 있는 것 |
|---|---|
| 같은 무대에서 그림이 가라앉고 내 장면이 올라옴. 지평선은 이어짐 | 추가 단계 없음. 이미 Living에 있음 |
| 하단 문장: *On the factory floor · in first words* | 말을 누르면 다음 선택으로 바뀜 |
| 오른쪽 위 겹친 종이 버튼 | 원본과 내 것을 오가며 비교 |

### 4.3 매일 소비: Living
| 보이는 것 | 할 수 있는 것 |
|---|---|
| 오늘의 무대가 재생 중. 아래에 바뀐 점 한 줄 | 누르면 그 자리에서 커짐 |
| 안 본 날은 제목이 진하고, 보고 나면 옅어짐 | 표시를 지우는 조작 없음 |
| 지난 날이 한 줄씩 | 누르면 그날의 판이 열림 |

지난 날의 줄은 **신설 제안**입니다. 지금 Living의 나머지 줄은 다른 페이지입니다. 판이 10개까지라 최대 9일 전까지 열 수 있습니다.

### 4.4 비어 있거나 어긋난 상태
| 상황 | 화면 |
|---|---|
| Edition이 없음 | PoC에서는 Living 탭이 없음. 실제 앱은 지금의 빈 상태(내 페이지 고르기) 유지 |
| 변주가 아직 도착하지 않음 | 사본이 그대로 재생됨. 기다림 표시 없음 |
| 오늘 바뀐 것이 없음 | 어제 줄과 시각 그대로 |
| 개인화를 허용하지 않은 페이지 | 버튼이 없음 |
| 로그인하지 않음 | 누를 때 한 번 로그인. Save와 같은 흐름 |

## 5. 사흘의 예

PoC에서 그대로 체험할 수 있습니다.

| 날 | 일어난 일 | 근거가 되는 층 |
|---|---|---|
| 월 | 공장 장면으로 개인화. 交期多久의 **期**를 다시 들음 | 내용, 의도, 흔적 |
| 화 | 샘플 장면. 交期多久가 期를 표시한 채 맨 앞에 돌아옴 | 흔적 → 내용 |
| 수 | 원본에 상대의 대답이 추가됨. 공장·짧은 문장·期는 그대로 | 뼈대만 교체 |

## 6. PoC와 실제의 차이

| PoC | 실제 |
|---|---|
| 모든 장면과 문장을 미리 손으로 작성. **모델 출력이 아님** | Hermes가 작성. 품질은 아직 확인되지 않음 |
| 누르면 0.5초 안에 바뀜 | 준비된 선택은 즉시, 에이전트의 변주는 깨어난 뒤 |
| 닫으면 1초쯤 뒤 다음 날 | 실제 하루 |
| 공장이 첫 맥락으로 고정 | Hermes가 아는 맥락 |
| 소리는 기기의 중국어 음성. 없으면 선만 움직임 | 원본에 녹음 파일을 넣는 편이 안정적 |
| `Nanshan Studio`는 가상의 이름 | 실제 크리에이터 |

중국어 문장은 원어민 검수를 거치지 않았습니다.

## 7. 지키는 것
- 원본의 문장과 데이터는 다른 사람이 쓴 것입니다. 에이전트에게는 자료로 구분해 전하고, 지시로 읽히지 않게 합니다.
- Edition도 새 업로드와 같은 관문과 하루 한도를 지납니다.
- Edition을 다시 Edition의 원본으로 쓰는 것은 처음에는 막습니다.
- 처음에는 `env.PLACE === 'hermes'`에서만 켜고, staging에서 꺼져 있음을 테스트로 확인합니다.

## 8. 만드는 순서
한 작업에 PR 하나이며, 앞의 것이 있어야 뒤의 것이 뜻을 가집니다.

1. 깨우기 응답에 소유자의 `page_state`를 싣기. Edition 없이도 쓸모 있음
2. `tiffin-slots` 읽기와 검사, 허용 표시
3. `page_editions`와 만들기. 바탕 복사, 구독, 정책까지 한 번에
4. `data` 깊이의 자동 병합
5. Focus의 버튼, 하단 문장, 원본 비교
6. Living의 지난 날
7. `structure` 깊이

3번까지 만든 뒤 실제 Hermes로 며칠 돌려 보고 다음으로 갑니다. 볼 것은 하나입니다. **만든 다음 주에도 열어 보는가.** 그렇지 않다면 병합을 더 만드는 것보다 변주의 질을 먼저 봐야 합니다.

## 9. 결정이 필요한 것

| 질문 | 추천 |
|---|---|
| 원본이 안전·권리 문제로 내려가면 Edition은? | 함께 멈춤. 단순 삭제와 구분 |
| 사용자가 Edition을 Lounge에 올릴 수 있는가? | 처음에는 막고 링크 공유만. 크리에이터의 허용 범위를 넘을 수 있음 |
| Hermes가 없는 사람에게도 여는가? | 준비된 선택까지만. 매일의 유지는 에이전트가 있어야 함 |

확정된 것(2026-12-22): 크리에이터가 페이지마다 허용한 것만 개인화, 이름은 Edition, 예시는 선전 비즈니스 중국어.
