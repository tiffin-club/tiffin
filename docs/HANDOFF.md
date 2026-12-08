# 새 세션이 이어받는 법

이 문서를 먼저 읽는다. 이전 세션의 메모는 다른 저장소에 있어서 이 저장소의 세션은 읽지 못한다. 결정은 여기에만 있다.

너는 tiffin-club/tiffin 저장소에서 tiffin을 만든다. tiffin은 Campsite(relioptic/campsite)를 옮겨 오는 것이다. 다만 복사가 아니라 리베이스식 이관이다: Campsite의 모듈을 하나씩 가져와 이름을 바꾸고, 죽은 기능을 잘라 내고, 테스트로 고정한 뒤 올린다. Campsite 코드가 필요하면 relioptic/campsite를 읽기로만 붙여서 본다(add_repo). Campsite production의 D1/R2를 쓰거나 campsite-web을 재배포하지 않는다.

## 정체성
- 한 줄: "The concierge curator."
- 용어: app = tiffin. 페이지 묶음 하나 = a tiffin (예전 camp). 한 장 = page (예전 Vista. 앞면은 움직이고 뒷면은 멈춘 양면). 에이전트 = tiffin agent. 공개 = Publish (예전 Discover).
- 본질은 쇼핑이 아니다. 사람이 관심 있는 주제를 큐레이션하고, 컨시어지처럼 그것을 관리하고, 앱 안에서 YouTube를 재생하고, 다시 오게 만드는 것이다.
- 공개 문구에서 잡지와 비교하지 않는다. 동물과 스킨은 뺐다.
- 에이전트: 보이는 역할은 이미지 큐레이터와 컨시어지, 보이지 않는 역할은 퍼스널 쇼퍼와 편집자.
- 공개 페이지는 tiffin을 Campsite로 소개하지 않는다. 사용자 화면에 날짜와 마감을 쓰지 않는다.

## 사업 구조 (코드가 지켜야 하는 것)
- 구매 수수료 권리는 약관이 아니라 구조로 지킨다. 페이지는 샌드박스 안에서 브리지의 'open' 메시지로만 밖에 나갈 수 있다. 앱은 그 링크를 서버의 /go 리다이렉트로 보낸다. /go는 클릭을 기록하고, 남의 제휴 태그를 지우고, tiffin의 태그를 붙인다.
- 수익은 제휴 링크 수수료부터 시작한다. 브랜드와 직접 계약하면 4%다. 브랜드 tiffin은 광고이므로 AD 표시를 단다. 나중에 경매(입찰가 × 구매 확률 × tiffin 적합도, 광고 비율 상한)를 붙인다. 구독은 웹 결제로 받는다. 제작자 정산은 MAU 1만 이후다.
- 미국 시장이 기준이다(UCP/ACP 프로토콜과 핵심 브랜드가 미국).

## 모델
- 이중 레일이다. 사용자가 ChatGPT 플랜(OAuth)을 연결했으면 그것을 먼저 쓴다. 안 됐거나 막히면 tiffin 키로 넘어가고, tiffin 키에는 호출 빈도 한도를 둔다. 두 레일의 비용은 섞지 않는다.
- 모든 모델 호출은 src/model/ask.ts의 ask() 하나로만 한다. 보안 계층(CONFIDENTIAL, 무작위 이름의 펜스, 답 검사)도 여기서 적용된다.

## 지금 상태
- PR #1 (claude/play-engine-port), 열려 있음:
  - 재생 엔진: CSP 샌드박스 페이지, 브리지, 앱 셸.
  - 보안 계층: outside.ts, confidential.ts, ask.ts.
  - 검증: 단위 테스트 28개, tsc, Playwright e2e 통과. 배포는 안 됐다(Cloudflare 자격 증명 없음).
  - 브랜치 claude/tagline-concierge-curator와 app-shell/src/worker.js에서 충돌한다. 삭제 쪽을 남겨서 푼다.
- 할 일 1: PR #1을 리뷰할 수 있는 상태로 만들고 머지 준비. 그다음 태그라인 PR.

## 만드는 순서 (한 문제에 PR 하나, 영역 라벨)
1. 레일: ChatGPT OAuth 레일 + tiffin 키 레일 (src/model/rails/).
2. 저장소 + MCP 커넥터 + 코드 기반 플레이북. Claude와 ChatGPT가 tiffin에 직접 올린다. 본체는 tiffin agent다.
3. tiffin agent + 커튼. 우산이 접히고 펴지는 모션으로 열고 닫는다. 아주 정밀하게.
4. 옆으로 넘기는 페이지 + tiffin마다 정하는 주기(기본은 매일).
5. YouTube 수준의 재생: 미리 받기, 콜드 스타트에 브랜드 마크 먼저.
6. GWS 360 프로필:
   - 소스는 YouTube, Calendar, Gmail, Drive.
   - 프로필은 화면에 보이지 않는다. 커튼이 프로필에 대해 답하고, 대화로 고치고 지운다.
   - Gmail은 제한 범위라 CASA 심사 전에는 테스트 사용자 100명까지다.
7. 커머스: /go + offers/UCP + 구매 확인 모션(원탭 결제는 반품을 부르므로).
8. Publish/공유.
9. iOS 셸(웹이 먼저).

## 일하는 방식
- 만들기 전에 가정을 말한다. 최소한의 코드만 쓰고, 과제에 필요한 곳만 건드린다.
- 끝났다고 하기 전에, 무엇으로 확인했는지 보인다(먼저 실패하는 테스트, 실제 화면).
- 비밀값은 출력하지도 커밋하지도 않는다. main에 force-push하지 않는다.
- 오너에게는 한국어 존댓말로 짧게, 화면과 증거로 보고한다.

## 오너가 할 일 (막히면 해당 항목만 요청)
- Cloudflare 자격 증명
- 제휴 네트워크 가입
- 미국 상표 출원(9/35/41/42류)
- Google Cloud OAuth 프로젝트
- README의 리드 문장 결정
