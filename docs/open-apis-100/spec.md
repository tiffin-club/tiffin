# Tiffin 100선 오픈 API 카탈로그 · `tools.ts` 확장 스펙

- 상태: **설계 스펙만** (코드 수정·커밋·PR 없음)
- 작성일: 2026-12-18
- 대상 리포: `repos/tiffin` (main 기준, `app-shell/src/make/tools.ts` 주변)
- 동봉 초안: `downloads/tiffin-open-apis-100.catalog.json` (100건, 이 스펙 스키마를 적용한 기계 판독 드래프트)

**근거 자료**
- `downloads/tiffin-open-apis-100.md` / `.csv` (2026-12-16 실측 요약)
- `handoffs/📚-오픈-api-100선-조사-및-google-sheets-정리/work/verify_results.json` (100건 실측 원본: 호출 URL·상태·응답 길이·스니펫)
- 같은 폴더 `apis_final.json`, `data_part1~3.py`, `build_sheet_payload.py` (집계 산식)
- 코드: `app-shell/src/make/tools.ts`, `make/lens.ts`, `page/make.ts`, `weather/weather.ts`, `safety/outside.ts`, `play/serve.ts`, `tests/tools.test.ts`

---

## 0. 한 줄 요약

지금 `tools.ts`는 **비상업 라이선스인 Open-Meteo `weather` 1개**만 있고, 모델은 도구 이름과 한 개의 인자만 고르며 실제 요청·호스트 결정은 전부 서버 코드가 한다. 이 구조를 그대로 유지한 채 **100선 카탈로그(`CatalogItem`)를 데이터로 두고, 구현·활성화된 것만 `CatalogTool` 레지스트리(`TOOLS`)에 올리는 구조**로 확장한다.

- 페이지 샌드박스(`play/serve.ts`의 `connect-src blob: data:`)는 **바꾸지 않는다**. 페이지는 여전히 어떤 외부 서버도 호출하지 못하고, Worker 서버만 허용된 호스트로 GET 읽기를 한다.
- Phase 1로 **무키·CC0/PD·실측 ok 26개(1A)** + **Openverse 1개(1B, 응답 라이선스 `cc0`/`pdm`만 코드에서 채택)**를 먼저 연결한다.
- 비상업 전용 5개(Harvard, Open-Meteo, iTunes, WHO GHO, Guardian)는 `commercialSafe=false`·`license='noncommercial'`로 격리한다. **현재 운영 중인 `weather`(Open-Meteo)가 바로 이 비상업 그룹이라는 점은 결정이 필요하다(§8-1).**
- 원본 시트 요약의 "Free API Key 19개"는 Datamuse 중복 계상(82+19=101)이고, 정확히는 **무키 82 / 키 필요 18**이다(§1.1).

---

## 1. 근거와 집계 (분모 100)

### 1.1 원본 요약에서 바로잡을 것 2가지

| 항목 | 원본 표기 | 재계산 | 근거 |
|---|---|---|---|
| 인증 | No Key 82 · Free API Key 19 | **No Key 82 · 키 필요 18** (82+18=100) | `build_sheet_payload.py`에서 `nokey = auth.startswith("No Key")`, `withkey = auth != "No Key"`로 셈. 37번 Datamuse(`No Key (2027-02-01부터 Free API Key 필수 예정)`)가 양쪽에 모두 들어가 19가 됐다. |
| 무키+CC0/PD 26 | 26 | **26 (합계 동일, 구성 1건 교체)** | 원본 산식 `이 lic가 ^(CC0|Public Domain)`은 **32번 Gutendex를 포함**하고 **22번 arXiv를 제외**한다. 이 스펙의 라이선스 판정은 22번 arXiv(`메타데이터 CC0 1.0`)를 `cc0_pd`로 포함하고, 32번 Gutendex(`Public Domain이나 Project Gutenberg 라이선스 조건 확인 필요`)는 `check_tos`로 뺀다. |

> 원본 시트의 26 목록(№): 1, 2, 3, 4, 11, 12, 13, 14, 15, 16, 17, 18, 20, 21, 24, 26, 29, 31, 32, 35, 51, 64, 65, 66, 75, 76  
> 이 스펙의 카탈로그 26 목록(№): 1, 2, 3, 4, 11, 12, 13, 14, 15, 16, 17, 18, 20, 21, **22**, 24, 26, 29, 31, 35, 51, 64, 65, 66, 75, 76

### 1.2 기준 집계표 (분모 100)

| 지표 | 값 | 정의 / 분자 |
|---|---:|---|
| 전체 | **100** | 2026-12-16 시트 100행 |
| No Key (`authType='none'`) | **82** | 81행 + 37번 Datamuse(현재는 무키, 2027-02-01부터 키 필수 예정) |
| Free API Key (`authType='free_key'`) | **18** | DEMO_KEY 병기 2건(10 NASA, 61 USDA), Bearer 1건(86 BGG), 비상업 Developer 키 1건(91 Guardian) 포함 |
| 무키 + CC0/PD (`none` & `license='cc0_pd'`) | **26** | Phase 1A |
| `cc0_pd` 전체 (인증 무관) | **29** | 26 + 유료 키 3건(5 Smithsonian, 10 NASA, 61 USDA) |
| `attribution` (출처 표시) | **7** | 상업 가능 6(27, 28, 41, 69, 71, 90) + 상업 조건 미확인 1(68 Sunrise-Sunset) |
| `by_sa` (동일조건 공유) | **10** | 19, 33, 34, 42, 43, 44, 45, 60, 83, 96 (ODbL 포함) |
| `mit_bsd` | **1** | 87 Hacker News (문서·코드 MIT, 게시글 권리는 작성자 → `commercialSafe=false`) |
| `noncommercial` (비상업 전용) | **5** | 7 Harvard, 40 Open-Meteo, 59 iTunes, 67 WHO GHO, 91 Guardian |
| `check_tos` (약관·건별 확인 필요) | **48** | 무키 35 + 키 필요 13. 기본 `commercialSafe=false` |
| `commercialSafe=true` | **45** | 26(무키 `cc0_pd`) + 10(`by_sa`) + 6(`attribution`) + 3(키 필요 `cc0_pd`) |
| `commercialSafe=false` | **55** | 48 `check_tos` + 5 `noncommercial` + 1 `mit_bsd`(87) + 1 `attribution`(68) |
| `verifiedStatus='ok'` | **94** | 2026-12-16 실측 기준 |
| `verifiedStatus='rate_limited'` | **3** | 23 Semantic Scholar(429), 39 Google Books(429), 43 Overpass(공식 서버 502·미러 200) |
| `verifiedStatus='broken'` | **3** | 10 NASA Open APIs(503), 32 Gutendex(타임아웃), 85 Jikan(타임아웃) |
| `verifiedStatus='untested'` | **0** | — |

**원본 확인 상태와의 대응**: 원본은 `확인 완료 94 / 부분 확인 6`이다. 부분 확인 6건은 10·23·32·39·72·85인데, 카탈로그 `verifiedStatus`는 가동 상태 기준으로 10/32/85=`broken`, 23/39=`rate_limited`, **72 IMF=`ok`**(API 엔드포인트 200, 문서만 403)로 매핑했고, 원본에서 확인 완료로 센 43 Overpass는 공식 서버 502라 `rate_limited`로 올렸다. 결과는 우연히도 `ok 94 / 비정상 6`이다.

### 1.3 라이선스 × 인증 교차표

| `license` | `none` | `free_key` | 합계 | `commercialSafe=true` |
|---|---:|---:|---:|---:|
| `cc0_pd` | 26 | 3 | 29 | 29 |
| `attribution` | 7 | 0 | 7 | 6 |
| `by_sa` | 10 | 0 | 10 | 10 |
| `mit_bsd` | 1 | 0 | 1 | 0 |
| `noncommercial` | 3 | 2 | 5 | 0 |
| `check_tos` | 35 | 13 | 48 | 0 |
| **합계** | **82** | **18** | **100** | **45** |

### 1.4 카테고리별 집계

| 카테고리 (enum) | 전체 | 무키 | 무키+`cc0_pd` | commercialSafe | Phase 1 | Phase 2 | Phase 3 | 제외 |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| 미술·박물관·문화유산 (`art`) | 9 | 5 | 4 | 5 | 4 | 1 | 3 | 1 |
| 우주·천문·지구관측 (`space`) | 10 | 9 | 8 | 10 | 8 | 2 | 0 | 0 |
| 과학·학술·생물 (`science`) | 11 | 11 | 6 | 8 | 6 | 2 | 3 | 0 |
| 도서·백과·언어 (`books`) | 9 | 9 | 2 | 4 | 2 | 2 | 5 | 0 |
| 지도·날씨·교통 (`earth`) | 11 | 6 | 0 | 5 | 0 | 5 | 5 | 1 |
| 음악·오디오·미디어 (`media`) | 9 | 8 | 1 | 1 | 2* | 0 | 6 | 1 |
| 음식·건강·생활 (`life`) | 9 | 6 | 3 | 5 | 3 | 2 | 3 | 1 |
| 경제·금융·통계 (`finance`) | 10 | 8 | 2 | 4 | 2 | 2 | 6 | 0 |
| 게임·취미·기타 (`play`) | 8 | 7 | 0 | 1 | 0 | 1 | 7 | 0 |
| 뉴스·커뮤니티·웹 (`news`) | 7 | 6 | 0 | 1 | 0 | 1 | 5 | 1 |
| AI·개발자·유틸 (`utility`) | 7 | 7 | 0 | 1 | 0 | 1 | 6 | 0 |
| **합계** | **100** | **82** | **26** | **45** | **27** | **19** | **49** | **5** |

\* `media`의 Phase 1 2건 = MusicBrainz(1A) + Openverse(1B, 필터 조건부). Phase 1A는 26건, Phase 1B는 1건이다.  
Phase 분할 합계: 27 + 19 + 49 + 5 = 100.

---

## 2. 100선 카탈로그 JSON/TS 스키마

### 2.1 파일 구성

```
app-shell/src/make/
  catalog.ts     ← 100건 데이터 + 타입 (catalog.json에서 생성하거나 JSON 그대로 두고 tsconfig에 resolveJsonModule 추가)
  tools.ts       ← 가드된 실행기(executeTool), 레지스트리(TOOLS), 프롬프트(buildToolsPrompt), readings()
```

`tsconfig.json`에는 현재 `resolveJsonModule`이 없다. **권장: 동봉 `downloads/tiffin-open-apis-100.catalog.json`을 `app-shell/src/make/catalog.json`으로 복사하고 `resolveJsonModule: true`를 켜거나, 같은 내용을 `catalog.ts`의 `CATALOG = [...] satisfies readonly CatalogItem[]`로 옮긴다.** 어느 쪽이든 빌드 테스트에서 100건 스키마 검증을 건다.

### 2.2 필드 정의

| 필드 | 타입 | 필수 | 규칙 |
|---|---|---|---|
| `no` | `number` | 권장 | 원본 시트 번호 1–100 (추적용) |
| `id` | `string` | ✅ | kebab-case 안정 식별자. 소문자·숫자·하이픈, 100건 중복 없음. 모델과 코드는 이름이 아니라 이 `id`를 쓴다. 한번 정하면 바꾸지 않는다. |
| `name` | `string` | ✅ | 원본 공식 이름(한국어 병기 허용) |
| `category` | `Category` | ✅ | 11개 enum (§2.3) |
| `baseUrl` | `string` | ✅ | API 기본 주소. 쿼리·키 없음. `allowedHosts`의 호스트와 같아야 한다. |
| `allowedHosts` | `string[]` | ✅ | 서버가 요청할 수 있는 호스트의 **정확한 소문자 목록**(비어 있으면 안 됨, 기본 와일드카드 금지). `allowedHosts.includes(new URL(url).hostname)`만 통과. |
| `authType` | `'none' \| 'free_key' \| 'oauth'` | ✅ | 현재 100건은 `none` 82 / `free_key` 18 / `oauth` 0. `free_key`는 `keyEnv` 필요. |
| `license` | `License` | ✅ | 6개 enum (§2.3) |
| `commercialSafe` | `boolean` | ✅ | **이 스펙의 정의**: `license`가 `cc0_pd`·`mit_bsd`·`attribution`·`by_sa`이면서 별도의 상업 이용 유보가 없으면 `true`(출처·동일조건 의무 준수 전제). `noncommercial`·`check_tos`, 그리고 상업 조건이 미확인인 68번은 `false`. 상업 서비스 기본 모드에서는 `true`인 도구(또는 `licenseFilter`로 안전 부분집합만 채택하는 55 Openverse)만 활성화한다. |
| `verifiedStatus` | `'ok' \| 'rate_limited' \| 'broken' \| 'untested'` | ✅ | 2026-12-16 실측 기준 가동 상태. `ok`만 기본 활성화. `rate_limited`는 플래그로만, `broken`은 재검증 전까지 등록 금지. |
| `verifiedAt` | `string` | 권장 | 실측 날짜 `YYYY-MM-DD` |
| `sampleEndpoint` | `string \| null` | ✅ | 실측에 쓴 전체 GET URL(키 요구 응답 401/403/400 확인 포함). 타임아웃·연결 실패(32, 85)는 `null` |
| `responseShape` | `string` | ✅ | 응답이 담는 데이터·형태에 대한 짧은 설명. 구현 PR에서 실제 응답 필드 기준으로 다듬는다(현재는 조사 시트의 '제공 데이터 요약' 초안). |
| `useCases` | `string[]` | ✅ | Tiffin 페이지에서의 활용 1–3개 |
| `licenseNote` | `string` | 선택 | 원문 라이선스 문구(판정 근거 보존) |
| `attribution` | `string` | 선택 | `attribution`·`by_sa` 활성화 시 필수인 출처 표기 문구 |
| `licenseFilter` | `string` | 선택 | 항목별 라이선스 API의 코드 측 허용 규칙(예: Openverse `license in {cc0, pdm}`) |
| `keyEnv` | `string` | 선택 | `free_key`의 Worker 시크릿 환경변수 이름(`TOOL_KEY_<ID>`), 서버에만 존재 |
| `notes` | `string` | 선택 | 실측 특이사항(리다이렉트, http-only, 미러 등) |
| `phase` | `1 \| 2 \| 3` | 선택 | 활성화 단계(없으면 제외: 비상업 전용) |

### 2.3 enum과 원본 카테고리 매핑

**Category (11개 = 원본 시트 11개 분류와 1:1)**

| enum | 원본 분류 |
|---|---|
| `art` | 미술·박물관·문화유산 |
| `space` | 우주·천문·지구관측 |
| `science` | 과학·학술·생물 |
| `books` | 도서·백과·언어 |
| `earth` | 지도·날씨·교통 |
| `media` | 음악·오디오·미디어 |
| `life` | 음식·건강·생활 |
| `finance` | 경제·금융·통계 |
| `play` | 게임·취미·기타 |
| `news` | 뉴스·커뮤니티·웹 |
| `utility` | AI·개발자·유틸 |

**License (6개) 판정 규칙**

| enum | 의미 | 원본 표기 매핑 |
|---|---|---|
| `cc0_pd` | CC0 1.0 또는 Public Domain (NLM·미국 연방정부 등) | `CC0…`, `Public Domain…`, NASA PD |
| `mit_bsd` | MIT/BSD 등 퍼미시브 소프트웨어 라이선스 | `MIT…`, `…BSD`(단, 데이터 라이선스가 별도면 `check_tos`) |
| `attribution` | 출처 표시로 상업 이용 가능(CC BY 4.0, NLOD 1.0 등) | `CC BY 4.0`, `NLOD`, 출처표시 허용 |
| `by_sa` | 출처 표시 + 동일조건 공유(CC BY-SA, ODbL 등) | `CC BY-SA…`, `ODbL 1.0` |
| `noncommercial` | 비상업 전용(상업은 별도 계약) | `Non-commercial…` |
| `check_tos` | 약관·건별 라이선스 확인 필요, 혼재, 미확인 | `Check ToS`, `항목별 상이`, `모델별/패키지별 상이` |

> `commercialSafe`는 라이선스 enum만으로 기계적으로 정해지지 않는다. 예: 68 Sunrise-Sunset은 출처 표시(`attribution`)지만 "상업 이용 조건은 약관 확인"이라 `commercialSafe=false`; 87 Hacker News는 API 문서가 MIT지만 게시글 권리가 작성자라 `false`.

### 2.4 TypeScript 타입 (복사용)

```ts
// app-shell/src/make/catalog.ts
export type Category = 'art' | 'space' | 'science' | 'books' | 'earth' | 'media'
  | 'life' | 'finance' | 'play' | 'news' | 'utility';
export type AuthType = 'none' | 'free_key' | 'oauth';
export type License = 'cc0_pd' | 'mit_bsd' | 'noncommercial' | 'attribution' | 'by_sa' | 'check_tos';
export type VerifiedStatus = 'ok' | 'rate_limited' | 'broken' | 'untested';

export interface CatalogItem {
  no: number;
  id: string;
  name: string;
  category: Category;
  baseUrl: string;
  allowedHosts: readonly string[];
  authType: AuthType;
  license: License;
  commercialSafe: boolean;
  verifiedStatus: VerifiedStatus;
  verifiedAt: string;                 // 'YYYY-MM-DD'
  sampleEndpoint: string | null;
  responseShape: string;
  useCases: readonly string[];
  licenseNote?: string;
  attribution?: string;
  licenseFilter?: string;
  keyEnv?: string;
  notes?: string;
  phase?: 1 | 2 | 3;
}

export interface CatalogFile {
  schemaVersion: string;              // '1.0.0'
  catalogVersion: string;             // '2026-12-16'
  generatedAt: string;                // '2026-12-18'
  draft?: boolean;
  source: Record<string, string>;
  defaults: { timeoutMs: number; maxBytes: number; cacheTtlSec: number };
  counts: Record<string, unknown>;
  items: readonly CatalogItem[];
}
```

### 2.5 항목 예시 (동봉 `catalog.json` 1번·55번)

```json
{
  "no": 1,
  "id": "met-collection",
  "name": "The Met Collection API (메트로폴리탄 미술관)",
  "category": "art",
  "baseUrl": "https://collectionapi.metmuseum.org/public/collection/v1",
  "allowedHosts": ["collectionapi.metmuseum.org"],
  "authType": "none",
  "license": "cc0_pd",
  "commercialSafe": true,
  "verifiedStatus": "ok",
  "verifiedAt": "2026-12-16",
  "sampleEndpoint": "https://collectionapi.metmuseum.org/public/collection/v1/objects/436535",
  "responseShape": "메트 소장품 50만여 점의 오브젝트 메타데이터(작가·연대·재료·이미지 URL·공개도메인 여부). 공개도메인 작품은 고해상도 이미지 URL 제공.",
  "useCases": ["하루 한 점 '데일리 아트' 카드, 공개도메인 명화로 만든 시각 매거진/배경화면 피드."],
  "licenseNote": "CC0 / Public Domain (Open Access 이미지·데이터)",
  "phase": 1
}
```

```json
{
  "no": 55,
  "id": "openverse",
  "name": "Openverse API (WordPress)",
  "category": "media",
  "baseUrl": "https://api.openverse.org/v1",
  "allowedHosts": ["api.openverse.org"],
  "authType": "none",
  "license": "check_tos",
  "commercialSafe": false,
  "verifiedStatus": "ok",
  "verifiedAt": "2026-12-16",
  "sampleEndpoint": "https://api.openverse.org/v1/images/?q=cat&page_size=1",
  "responseShape": "CC 라이선스 이미지·오디오 통합 검색(수억 점), 라이선스·출처 메타데이터 제공.",
  "useCases": ["CC0/PDM으로 필터한 라이선스 안전 이미지·오디오 검색 카드(출처 표시 의무 없음)."],
  "licenseNote": "CC 라이선스 집합 (CC0 / CC BY / CC BY-SA / CC BY-NC 등, 항목별 라이선스 필드)",
  "licenseFilter": "license in {cc0, pdm} (code-side allowlist; CC BY is attribution-required and outside Phase 1B)",
  "notes": "항목별 CC 라이선스 필드(cc0/by/by-sa/by-nc 등). Phase 1B는 코드에서 license가 cc0 또는 pdm인 항목만 채택하고, 응답 결과의 license 필드를 다시 확인한다.",
  "phase": 1
}
```

---

## 3. 100선 분류 부록

전체 항목의 기계 판독 값은 `downloads/tiffin-open-apis-100.catalog.json`에 있다. 아래는 같은 값의 요약표(`phase —`는 비상업 전용 제외).

| No | id | 이름 | category | host | auth | license | safe | status | phase |
|---:|---|---|---|---|---|---|---|---|---|
| 1 | `met-collection` | The Met Collection API (메트로폴리탄 미술관) | `art` | `collectionapi.metmuseum.org` | none | `cc0_pd` | Y | `ok` | 1 |
| 2 | `artic` | Art Institute of Chicago API (시카고 미술관) | `art` | `api.artic.edu` | none | `cc0_pd` | Y | `ok` | 1 |
| 3 | `cleveland-art` | Cleveland Museum of Art Open Access API | `art` | `openaccess-api.clevelandart.org` | none | `cc0_pd` | Y | `ok` | 1 |
| 4 | `rijksmuseum` | Rijksmuseum Data Services API (네덜란드 국립미술관) | `art` | `data.rijksmuseum.nl` | none | `cc0_pd` | Y | `ok` | 1 |
| 5 | `smithsonian-open-access` | Smithsonian Open Access API | `art` | `api.si.edu` | free_key | `cc0_pd` | Y | `ok` | 2 |
| 6 | `europeana` | Europeana API | `art` | `api.europeana.eu` | free_key | `check_tos` | N | `ok` | 3 |
| 7 | `harvard-art` | Harvard Art Museums API | `art` | `api.harvardartmuseums.org` | free_key | `noncommercial` | N | `ok` | — |
| 8 | `vam` | Victoria and Albert Museum API (V&A) | `art` | `api.vam.ac.uk` | none | `check_tos` | N | `ok` | 3 |
| 9 | `kopis` | KOPIS 공연예술통합전산망 Open API | `art` | `www.kopis.or.kr` | free_key | `check_tos` | N | `ok` | 3 |
| 10 | `nasa-open-apis` | NASA Open APIs (api.nasa.gov) | `space` | `api.nasa.gov` | free_key | `cc0_pd` | Y | `broken` | 2 |
| 11 | `nasa-cmr` | NASA Earthdata CMR API | `space` | `cmr.earthdata.nasa.gov` | none | `cc0_pd` | Y | `ok` | 1 |
| 12 | `jpl-horizons` | JPL Horizons API (NASA/JPL) | `space` | `ssd.jpl.nasa.gov` | none | `cc0_pd` | Y | `ok` | 1 |
| 13 | `jpl-sbdb` | JPL Small-Body Database (SBDB) API | `space` | `ssd-api.jpl.nasa.gov` | none | `cc0_pd` | Y | `ok` | 1 |
| 14 | `nasa-exoplanet` | NASA Exoplanet Archive TAP (외계행성 아카이브) | `space` | `exoplanetarchive.ipac.caltech.edu` | none | `cc0_pd` | Y | `ok` | 1 |
| 15 | `usgs-earthquake` | USGS Earthquake Catalog API | `space` | `earthquake.usgs.gov` | none | `cc0_pd` | Y | `ok` | 1 |
| 16 | `usgs-epqs` | USGS National Map Elevation Point Query Service (EPQS) | `space` | `epqs.nationalmap.gov` | none | `cc0_pd` | Y | `ok` | 1 |
| 17 | `noaa-nws` | NOAA National Weather Service (NWS) API | `space` | `api.weather.gov` | none | `cc0_pd` | Y | `ok` | 1 |
| 18 | `noaa-coops` | NOAA CO-OPS Tides & Currents API | `space` | `api.tidesandcurrents.noaa.gov` | none | `cc0_pd` | Y | `ok` | 1 |
| 19 | `esa-gaia` | ESA Gaia Archive TAP (유럽우주국) | `space` | `gea.esac.esa.int` | none | `by_sa` | Y | `ok` | 2 |
| 20 | `openalex` | OpenAlex API | `science` | `api.openalex.org` | none | `cc0_pd` | Y | `ok` | 1 |
| 21 | `crossref` | Crossref REST API | `science` | `api.crossref.org` | none | `cc0_pd` | Y | `ok` | 1 |
| 22 | `arxiv` | arXiv API | `science` | `export.arxiv.org` | none | `cc0_pd` | Y | `ok` | 1 |
| 23 | `semantic-scholar` | Semantic Scholar Graph API (Allen Institute) | `science` | `api.semanticscholar.org` | none | `check_tos` | N | `rate_limited` | 3 |
| 24 | `pubmed` | PubMed E-utilities (NCBI/NLM) | `science` | `eutils.ncbi.nlm.nih.gov` | none | `cc0_pd` | Y | `ok` | 1 |
| 25 | `gbif` | GBIF API (세계 생물다양성정보기구) | `science` | `api.gbif.org` | none | `check_tos` | N | `ok` | 3 |
| 26 | `rcsb-pdb` | RCSB PDB Data API | `science` | `data.rcsb.org` | none | `cc0_pd` | Y | `ok` | 1 |
| 27 | `alphafold` | AlphaFold Protein Structure Database API (EMBL-EBI/DeepMind) | `science` | `alphafold.ebi.ac.uk` | none | `attribution` | Y | `ok` | 2 |
| 28 | `uniprot` | UniProt REST API | `science` | `rest.uniprot.org` | none | `attribution` | Y | `ok` | 2 |
| 29 | `pubchem` | PubChem PUG REST API (NCBI) | `science` | `pubchem.ncbi.nlm.nih.gov` | none | `cc0_pd` | Y | `ok` | 1 |
| 30 | `inaturalist` | iNaturalist API | `science` | `api.inaturalist.org` | none | `check_tos` | N | `ok` | 3 |
| 31 | `open-library` | Open Library API (Internet Archive) | `books` | `openlibrary.org` | none | `cc0_pd` | Y | `ok` | 1 |
| 32 | `gutendex` | Gutendex API (Project Gutenberg) | `books` | `gutendex.com` | none | `check_tos` | N | `broken` | 3 |
| 33 | `wikipedia-rest` | Wikipedia REST API (Wikimedia) | `books` | `en.wikipedia.org` | none | `by_sa` | Y | `ok` | 2 |
| 34 | `mediawiki-action` | MediaWiki Action API (Wikipedia) | `books` | `en.wikipedia.org` | none | `by_sa` | Y | `ok` | 2 |
| 35 | `wikidata` | Wikidata API / SPARQL | `books` | `www.wikidata.org` | none | `cc0_pd` | Y | `ok` | 1 |
| 36 | `wikimedia-commons` | Wikimedia Commons API | `books` | `commons.wikimedia.org` | none | `check_tos` | N | `ok` | 3 |
| 37 | `datamuse` | Datamuse API | `books` | `api.datamuse.com` | none | `check_tos` | N | `ok` | 3 |
| 38 | `free-dictionary` | Free Dictionary API (dictionaryapi.dev) | `books` | `api.dictionaryapi.dev` | none | `check_tos` | N | `ok` | 3 |
| 39 | `google-books` | Google Books API | `books` | `www.googleapis.com` | none | `check_tos` | N | `rate_limited` | 3 |
| 40 | `open-meteo` | Open-Meteo API | `earth` | `api.open-meteo.com` | none | `noncommercial` | N | `ok` | — |
| 41 | `met-norway` | MET Norway Locationforecast API (노르웨이 기상청) | `earth` | `api.met.no` | none | `attribution` | Y | `ok` | 2 |
| 42 | `nominatim` | OpenStreetMap Nominatim Geocoding API | `earth` | `nominatim.openstreetmap.org` | none | `by_sa` | Y | `ok` | 2 |
| 43 | `overpass` | Overpass API (OpenStreetMap) | `earth` | `overpass-api.de` | none | `by_sa` | Y | `rate_limited` | 2 |
| 44 | `osrm` | OSRM Demo Server (Open Source Routing Machine) | `earth` | `router.project-osrm.org` | none | `by_sa` | Y | `ok` | 2 |
| 45 | `photon` | Photon Geocoder (Komoot) | `earth` | `photon.komoot.io` | none | `by_sa` | Y | `ok` | 2 |
| 46 | `open-charge-map` | Open Charge Map API (전기차 충전소) | `earth` | `api.openchargemap.io` | free_key | `check_tos` | N | `ok` | 3 |
| 47 | `openweathermap` | OpenWeatherMap API | `earth` | `api.openweathermap.org` | free_key | `check_tos` | N | `ok` | 3 |
| 48 | `kma-forecast` | 기상청 단기예보 조회서비스 (공공데이터포털) | `earth` | `apis.data.go.kr` | free_key | `check_tos` | N | `ok` | 3 |
| 49 | `kakao-local` | 카카오 로컬 API (Kakao Developers) | `earth` | `dapi.kakao.com` | free_key | `check_tos` | N | `ok` | 3 |
| 50 | `tour-api` | 한국관광공사 TourAPI 4.0 (KorService2) | `earth` | `apis.data.go.kr` | free_key | `check_tos` | N | `ok` | 3 |
| 51 | `musicbrainz` | MusicBrainz Web Service | `media` | `musicbrainz.org` | none | `cc0_pd` | Y | `ok` | 1 |
| 52 | `cover-art-archive` | Cover Art Archive API | `media` | `coverartarchive.org` | none | `check_tos` | N | `ok` | 3 |
| 53 | `internet-archive` | Internet Archive Advanced Search API | `media` | `archive.org` | none | `check_tos` | N | `ok` | 3 |
| 54 | `wayback` | Wayback Machine Availability API | `media` | `archive.org` | none | `check_tos` | N | `ok` | 3 |
| 55 | `openverse` | Openverse API (WordPress) | `media` | `api.openverse.org` | none | `check_tos` | N | `ok` | 1 (1B) |
| 56 | `freesound` | Freesound API | `media` | `freesound.org` | free_key | `check_tos` | N | `ok` | 3 |
| 57 | `audius` | Audius API | `media` | `discoveryprovider.audius.co` | none | `check_tos` | N | `ok` | 3 |
| 58 | `deezer` | Deezer API | `media` | `api.deezer.com` | none | `check_tos` | N | `ok` | 3 |
| 59 | `itunes-search` | iTunes Search API (Apple) | `media` | `itunes.apple.com` | none | `noncommercial` | N | `ok` | — |
| 60 | `open-food-facts` | Open Food Facts API | `life` | `world.openfoodfacts.org` | none | `by_sa` | Y | `ok` | 2 |
| 61 | `usda-fooddata` | USDA FoodData Central API | `life` | `api.nal.usda.gov` | free_key | `cc0_pd` | Y | `ok` | 2 |
| 62 | `themealdb` | TheMealDB API | `life` | `www.themealdb.com` | free_key | `check_tos` | N | `ok` | 3 |
| 63 | `thecocktaildb` | TheCocktailDB API | `life` | `www.thecocktaildb.com` | free_key | `check_tos` | N | `ok` | 3 |
| 64 | `openfda` | openFDA API (미국 FDA) | `life` | `api.fda.gov` | none | `cc0_pd` | Y | `ok` | 1 |
| 65 | `clinicaltrials` | ClinicalTrials.gov API v2 (NLM) | `life` | `clinicaltrials.gov` | none | `cc0_pd` | Y | `ok` | 1 |
| 66 | `rxnorm` | RxNorm / RxNav API (NLM) | `life` | `rxnav.nlm.nih.gov` | none | `cc0_pd` | Y | `ok` | 1 |
| 67 | `who-gho` | WHO Global Health Observatory (GHO) OData API | `life` | `ghoapi.azureedge.net` | none | `noncommercial` | N | `ok` | — |
| 68 | `sunrise-sunset` | Sunrise-Sunset API | `life` | `api.sunrise-sunset.org` | none | `attribution` | N | `ok` | 3 |
| 69 | `world-bank` | World Bank Open Data API | `finance` | `api.worldbank.org` | none | `attribution` | Y | `ok` | 2 |
| 70 | `fred` | FRED API (세인트루이스 연방준비은행) | `finance` | `api.stlouisfed.org` | free_key | `check_tos` | N | `ok` | 3 |
| 71 | `frankfurter` | Frankfurter API | `finance` | `api.frankfurter.dev` | none | `attribution` | Y | `ok` | 2 |
| 72 | `imf` | IMF Data API (SDMX) | `finance` | `api.imf.org` | none | `check_tos` | N | `ok` | 3 |
| 73 | `oecd` | OECD Data API (SDMX) | `finance` | `sdmx.oecd.org` | none | `check_tos` | N | `ok` | 3 |
| 74 | `ecb` | ECB Data Portal API (유럽중앙은행) | `finance` | `data-api.ecb.europa.eu` | none | `check_tos` | N | `ok` | 3 |
| 75 | `us-treasury` | US Treasury Fiscal Data API (미국 재무부) | `finance` | `api.fiscaldata.treasury.gov` | none | `cc0_pd` | Y | `ok` | 1 |
| 76 | `sec-edgar` | SEC EDGAR APIs (미국 증권거래위원회) | `finance` | `data.sec.gov` | none | `cc0_pd` | Y | `ok` | 1 |
| 77 | `coingecko` | CoinGecko API | `finance` | `api.coingecko.com` | none | `check_tos` | N | `ok` | 3 |
| 78 | `bok-ecos` | 한국은행 ECOS Open API | `finance` | `ecos.bok.or.kr` | free_key | `check_tos` | N | `ok` | 3 |
| 79 | `pokeapi` | PokéAPI | `play` | `pokeapi.co` | none | `check_tos` | N | `ok` | 3 |
| 80 | `scryfall` | Scryfall API (매직: 더 개더링) | `play` | `api.scryfall.com` | none | `check_tos` | N | `ok` | 3 |
| 81 | `lichess` | Lichess API | `play` | `lichess.org` | none | `check_tos` | N | `ok` | 3 |
| 82 | `chess-com` | Chess.com Public Data API | `play` | `api.chess.com` | none | `check_tos` | N | `ok` | 3 |
| 83 | `open-trivia` | Open Trivia Database (Open Trivia DB) | `play` | `opentdb.com` | none | `by_sa` | Y | `ok` | 2 |
| 84 | `tvmaze` | TVMaze API | `play` | `api.tvmaze.com` | none | `check_tos` | N | `ok` | 3 |
| 85 | `jikan` | Jikan API (MyAnimeList 비공식) | `play` | `api.jikan.moe` | none | `check_tos` | N | `broken` | 3 |
| 86 | `boardgamegeek` | BoardGameGeek XML API2 | `play` | `boardgamegeek.com` | free_key | `check_tos` | N | `ok` | 3 |
| 87 | `hacker-news` | Hacker News API (Firebase) | `news` | `hacker-news.firebaseio.com` | none | `mit_bsd` | N | `ok` | 3 |
| 88 | `hn-algolia` | HN Algolia Search API | `news` | `hn.algolia.com` | none | `check_tos` | N | `ok` | 3 |
| 89 | `dev-to` | DEV Community (Forem) API | `news` | `dev.to` | none | `check_tos` | N | `ok` | 3 |
| 90 | `gdelt` | GDELT DOC 2.0 API | `news` | `api.gdeltproject.org` | none | `attribution` | Y | `ok` | 2 |
| 91 | `guardian` | The Guardian Open Platform API | `news` | `content.guardianapis.com` | free_key | `noncommercial` | N | `ok` | — |
| 92 | `mastodon` | Mastodon Public API | `news` | `mastodon.social` | none | `check_tos` | N | `ok` | 3 |
| 93 | `bluesky` | Bluesky Public API (AT Protocol) | `news` | `public.api.bsky.app` | none | `check_tos` | N | `ok` | 3 |
| 94 | `huggingface` | Hugging Face Hub API | `utility` | `huggingface.co` | none | `check_tos` | N | `ok` | 3 |
| 95 | `github` | GitHub REST API | `utility` | `api.github.com` | none | `check_tos` | N | `ok` | 3 |
| 96 | `stack-exchange` | Stack Exchange API | `utility` | `api.stackexchange.com` | none | `by_sa` | Y | `ok` | 2 |
| 97 | `npm` | npm Registry API | `utility` | `registry.npmjs.org` | none | `check_tos` | N | `ok` | 3 |
| 98 | `pypi` | PyPI JSON API | `utility` | `pypi.org` | none | `check_tos` | N | `ok` | 3 |
| 99 | `qr-server` | QR Server API (goQR.me) | `utility` | `api.qrserver.com` | none | `check_tos` | N | `ok` | 3 |
| 100 | `ipify` | ipify API | `utility` | `api.ipify.org` | none | `check_tos` | N | `ok` | 3 |

---

## 4. `app-shell/src/make/tools.ts` 확장 스펙

### 4.1 현행(As-Is) — 바뀌면 안 되는 불변식

| 요소 | 현재 |
|---|---|
| `Call` | `{ tool: string; place: string }` |
| `Tool` | `{ about: string; read(place: string, get: Fetch): Promise<string \| null> }` |
| `TOOLS` | `Record<string, Tool>` — 현재 `weather` 1개 |
| `MAX_CALLS` | `2` |
| `callsIn(raw)` | 모델 JSON의 `tools` 배열에서 `TOOLS`에 own-property로 있는 이름 + 60자 이내 `place`만, 중복 제거, 2개까지 |
| `readings(calls, get)` | 병렬 실행 → `Part { name: 'readings', text }`. 각 줄 `"<tool> (read just now from open-meteo.com): <text>"` — **호스트가 하드코딩**되어 있음 |
| `lens.ts` | `LENS` 상수 4번 줄이 `Object.entries(TOOLS)`로 만들어짐. `lensIn`이 `callsIn(j.tools)` 호출 |
| `page/make.ts:536` | `const read = lens?.tools.length ? await readings(lens.tools) : null;` → material `readings` Part로 주입 |
| `play/serve.ts` | 페이지 CSP `connect-src blob: data:` (번들만 `own` 허용). 페이지는 외부 호출 불가 |
| `safety/outside.ts` | 시스템 지시는 **매 호출 상수**; 읽은 내용은 무작위 이름의 펜스 안 material. `quoted()`로 정제 |
| `tests/tools.test.ts` | `callsIn`·`LENS`·`readings` 계약 테스트 6개 |

**불변식 (MUST)**
1. 페이지 샌드박스 CSP의 `connect-src`에 어떤 API 호스트도 추가하지 않는다.
2. 모델은 도구 **id**와 짧은 검색어 하나만 고른다. URL·호스트·경로·헤더는 서버 코드가 만든다.
3. `LENS`를 포함한 모든 시스템 지시는 **매 호출 동일한 상수**다 — 요청 내용에 따라 도구 목록을 동적으로 바꿔 지시에 넣지 않는다.
4. API 응답은 지시가 아니라 material(`readings` Part)로만 들어가고, 원문이 아니라 코드가 정제·요약한 짧은 사실만 넣는다.
5. 도구가 답하지 않으면 사실이 없는 것이며, 페이지는 그 사실을 빼고 만든다(지어내지 않는다).

### 4.2 목표(To-Be) 타입

```ts
// app-shell/src/make/tools.ts
import type { Part } from '../safety/outside.js';
import { quoted } from '../safety/outside.js';
import { privateHost } from '../safety/hosts.js';           // play/serve.ts에서 이동(중복 제거)
import { CATALOG, type CatalogItem } from './catalog.js';

export const DEFAULT_TIMEOUT_MS = 5_000;
export const MAX_BYTES = 64 * 1024;        // 응답 본문 상한 (하드 상한도 동일)
export const MAX_Q = 80;                   // 모델이 고른 검색어 최대 길이
export const MAX_CALLS = 2;                // 페이지당 최대 도구 호출 수 (유지)
export const MAX_READING_CHARS = 800;      // 도구 하나가 돌려주는 요약 텍스트 상한
export const UA = 'tiffin.club tools (+https://tiffin.club)';

export interface Call { tool: string; q: string }

export interface ToolPolicy {
  commercialOnly: boolean;       // default true — commercialSafe(또는 licenseFilter) 도구만 노출
  allowRateLimited: boolean;     // default false — verifiedStatus === 'rate_limited' 허용
  allowNonCommercial: boolean;   // default false — noncommercial 라이선스 허용(스테이징 데모 전용)
}
export const POLICY: ToolPolicy = { commercialOnly: true, allowRateLimited: false, allowNonCommercial: false };

export interface ToolContext {
  get?: Fetch;                                  // 기본 fetch (테스트 주입점, 현행 Fetch와 동일)
  signal?: AbortSignal;
  env?: Record<string, string | undefined>;     // 서버 시크릿. free_key 도구가 keyEnv로 읽는다
  policy?: ToolPolicy;
  now?: () => number;
}

export interface ToolResult {
  tool: string;    // id
  text: string;    // 코드가 요약한 사실(≤ 800자, plain/quoted 처리)
  host: string;    // 실제로 읽은 호스트 (provenance용, 쿼리·키 제외)
  readAt: number;  // epoch ms
}

export interface Tool {
  about: string;   // 프롬프트용 한 줄 설명(저자 작성 상수)
  read(q: string, ctx: ToolContext): Promise<ToolResult | null>;
}

/** 카탈로그 항목 + 실행 구현. TOOLS에는 "구현 & 정책상 활성"인 것만 올라간다. */
export type CatalogTool = CatalogItem & Tool;
```

**구현 패턴 두 가지**

```ts
// (a) 단순 GET 도구: url(q)와 summarize(json)만 정의하면 executeTool이 가드를 씌운다.
export interface SimpleToolSpec extends CatalogItem {
  about: string;
  accept?: string;                              // default 'application/json'
  timeoutMs?: number;                           // default 5_000
  maxBytes?: number;                            // default 65_536, 상한 65_536
  cacheTtlSec?: number;                         // 기본값: 아래 카테고리 TTL
  /** q는 검색어·id 등 하나. new URL(baseUrl) + searchParams로만 조립한다. */
  url(q: string, env: ToolContext['env']): string | null;
  summarize(body: unknown): string | null;      // 원문 → 짧은 사실 문장
}

// (b) 다단계 도구(weather: geocode → forecast): read를 직접 쓰되 각 요청은 guardedGet을 거친다.
export function simpleTool(spec: SimpleToolSpec): CatalogTool;
export function guardedGet(tool: CatalogTool, url: string, ctx: ToolContext, opts?: { accept?: string }): Promise<Response | null>;
export async function readJson(res: Response, maxBytes?: number): Promise<unknown | null>;
```

- `CATALOG: readonly CatalogItem[]` = 100건 전체(데이터).
- `READERS: Readonly<Record<string, (item: CatalogItem) => CatalogTool>>` = 실제 구현된 id만.
- `TOOLS: Readonly<Record<string, CatalogTool>>` = `CATALOG` 중 `READERS[id]`가 있고 정책 필터(`commercialOnly`/`allowRateLimited`/`allowNonCommercial`/`verifiedStatus==='ok'`)를 통과한 것만 빌드 시점에 고정 등록.
- **`licenseFilter` 예외**: 55 Openverse처럼 항목별 라이선스라 `commercialSafe=false`지만 코드가 안전 부분집합(`cc0`/`pdm`)만 채택하는 도구는 상업 정책에서 허용한다.

```ts
/** 상업 서비스 정책에서 활성 가능한가: 무조건 안전(commercialSafe)이거나, 코드 측 licenseFilter로 안전 부분집합만 채택. */
export const usableForCommercial = (t: CatalogTool): boolean => t.commercialSafe || Boolean(t.licenseFilter);
```

- **카탈로그에 있다고 모두 `TOOLS`에 들어가지 않는다.** 미구현·비활성 항목은 `CATALOG`에만 남고, `lens` 프롬프트(`buildToolsPrompt`)에도 나오지 않는다.

### 4.3 실행기: `executeTool`

```ts
export async function executeTool(call: Call, ctx: ToolContext = {}): Promise<ToolResult | null> {
  if (!Object.hasOwn(TOOLS, call.tool)) return null;                 // __proto__·constructor 차단
  const tool = TOOLS[call.tool]!;
  const policy = ctx.policy ?? POLICY;
  if (policy.commercialOnly && !usableForCommercial(tool)) return null; // commercialSafe 또는 licenseFilter 도구만
  if (tool.verifiedStatus !== 'ok' && !policy.allowRateLimited) return null;
  if (tool.license === 'noncommercial' && !policy.allowNonCommercial) return null;
  const q = quoted(call.q, MAX_Q);                                    // 정제 + 길이 제한
  if (!q) return null;
  try {
    const r = await tool.read(q, { ...ctx, get: ctx.get ?? fetch, now: ctx.now ?? Date.now });
    if (!r) return null;
    const text = quoted(r.text, MAX_READING_CHARS);
    return text ? { ...r, tool: tool.id, text } : null;
  } catch { return null; }
}
```

**`guardedGet` 통과 조건 (전부 MUST)**

1. `new URL(url)` 성공, `protocol === 'https:'` (예외는 카탈로그에 `notes`로 명시된 http-only 도구에 한해 정책 플래그, 기본 금지).
2. `username`·`password` 없음, `port` 없음(443 기본), URL fragment 제거.
3. `url.hostname.toLowerCase()`가 `tool.allowedHosts`에 **정확히 포함**. 와일드카드 없음. (다국어 Wikipedia처럼 서브도메인이 필요한 도구는 Phase 2에서 명시적 목록으로 열거하거나 별도 `allowedHostPatterns`를 설계한다.)
4. `privateHost(url.hostname)` 거짓 — loopback, 사설대역, link-local(169.254.x), `localhost`, `.internal`, IPv6 리터럴 거부. **현재 `play/serve.ts`의 `privateHost`를 `src/safety/hosts.ts`로 옮겨 공유**한다.
5. `free_key` 도구는 `env[tool.keyEnv]`가 있을 때만 실행. 키는 `url()` 안에서 쿼리나 도구가 정한 고정 헤더에만 넣고, `ToolResult`·로그·material에 절대 넣지 않는다. 키가 없으면 `null`.
6. 요청은 `method: 'GET'`, 본문 없음, 헤더는 도구가 정한 `accept`와 고정 `user-agent`뿐. 모델·material이 헤더를 정하지 못한다.
7. `redirect: 'error'` — 리다이렉트 금지(호스트 이탈·SSRF 우회 차단). 예: 71 Frankfurter는 `api.frankfurter.app → api.frankfurter.dev`로 307이므로 카탈로그 `baseUrl`을 최종 호스트 `.dev`로 둔다. 52 Cover Art Archive는 `coverartarchive.org → dn710009.ca.archive.org` 리다이렉트가 실측에서 관찰돼 Phase 3로 미룬다.
8. 타임아웃: `AbortSignal.any([AbortSignal.timeout(tool.timeoutMs ?? 5_000), ctx.signal])`. 도구별 override는 2–8초 범위만.
9. 크기 상한: 응답 전 `content-length > maxBytes`면 `body.cancel()` 후 `null`; 스트림을 `maxBytes + 1`까지 읽어 초과하면 `cancel()` 후 `null`. 기본·하드 상한 65,536바이트.
10. `res.ok` 아니면 `body.cancel()` 후 `null` (429·503 재시도 루프 없음; 캐시된 실패도 저장하지 않음).
11. 캐시: `cf: { cacheEverything: true, cacheTtlByStatus: { '200-299': ttl, '400-599': 0 } }` — `weather.ts`와 같은 방식. 기본 TTL:

| 카테고리 | 기본 TTL |
|---|---:|
| `art`, `books`, `science`, `space`(정적 카탈로그·통계·논문·천체) | 86,400초 (24시간) |
| `finance`, `life`(정부 통계·제품 DB) | 3,600초 (1시간) |
| `earth`, `news`(날씨·지진·뉴스) | 600초 (10분) |
| `media`, `play`, `utility`(검색·차트) | 3,600초 (1시간) |
| 기존 `weather` | 현행 유지(10분, `readWeather` 내부 설정) |

12. 응답 처리: JSON은 `await res.json()` 실패 시 `null`; XML/텍스트는 문자열로만 다룬다(외부 엔티티·DTD 해석 금지). HTML은 받지 않는다(content-type 화이트리스트: `application/json`, `application/geo+json`, `application/ld+json`, `text/plain`, `application/xml`, `text/xml`, `application/atom+xml`, `application/vnd.sdmx.structure+xml` 등 도구별 `accept`).
13. 파싱 결과의 문자열은 모두 `quoted(value, N)`/`plain()`으로 정제하고, 필수 필드가 없으면 추측하지 않고 `null`.

### 4.4 프롬프트: `buildToolsPrompt`

```ts
export function visibleTools(policy: ToolPolicy = POLICY): readonly CatalogTool[] {
  return Object.values(TOOLS).filter((t) =>
    (!policy.commercialOnly || usableForCommercial(t)) &&
    (t.verifiedStatus === 'ok' || policy.allowRateLimited) &&
    (t.license !== 'noncommercial' || policy.allowNonCommercial));
}

/** LENS 상수에 들어가는 도구 목록 문장. 반드시 모듈 로드 시점의 정적 레지스트리로만 만든다. */
export function buildToolsPrompt(tools: readonly CatalogTool[] = visibleTools()): string {
  return tools.map((t) => `${t.id} (${t.about})`).join('; ');
}
```

`lens.ts`의 4번 줄은 이렇게 바뀐다(나머지 지시 문장은 그대로):

```ts
`4. tiffin itself can read these for you, exact and live: ${buildToolsPrompt()}. For each that decides the matter, name it with what it is about (a place, title, word, or id) as usual in English; at most ${MAX_CALLS}, none where none matters.`
```

- **동적 필터 금지**: 요청 브리프/대화로 도구 목록을 거르는 것은 시스템 지시가 매 호출 달라지는 일이라 `outside.ts`의 불변식에 어긋난다. 활성 도구 집합은 배포 시점에 고정된 정책으로만 결정한다.
- Phase 1(1A 26개 + Openverse 1개)이면 프롬프트 4번 줄이 약 27 × 10단어(~350토큰)라 현행보다 늘지만 감당 가능하다. 100개 전부를 한 번에 올리면 ~1,500토큰이 되므로 **Phase 3까지 활성화하기 전에 카테고리별 묶음(예: `space: …; science: …`)이나 2단계 선택(카테고리 먼저 → 도구) 여부를 별도로 검토**한다.
- 모델 출력 JSON 스키마 6번 줄은 `{"tool": "…", "q": "…"}`로 바꾼다(`place` → `q`). `callsIn`은 `Object.hasOwn(TOOLS, tool)` + `quoted(q, MAX_Q)` + 중복 제거 + `MAX_CALLS=2`를 유지한다.

### 4.5 `readings`와 `page/make.ts` 연결

```ts
export async function readings(calls: readonly Call[], get: Fetch = fetch, ctx: Partial<ToolContext> = {}): Promise<Part | null> {
  const got = (await Promise.all(calls.map(async (c) => executeTool(c, { get, ...ctx }))))
    .filter((r): r is ToolResult => r !== null);
  return got.length
    ? { name: 'readings', text: quoted(got.map((r) => `${r.tool} (read just now from ${r.host}): ${r.text}`).join('\n'), 4_000) }
    : null;
}
```

- `page/make.ts:536`의 호출부 `readings(lens.tools)`는 **시그니처·Part 이름(`readings`) 그대로**라 수정이 필요 없다.
- 하드코딩된 `open-meteo.com`이 `r.host`로 바뀌어 도구마다 실제 출처 호스트가 표기된다(예: `usgs-earthquake (read just now from earthquake.usgs.gov): …`).
- `page/make.ts`의 `MAKE` 지시("When the material has \"readings\" …")는 그대로 유효하다.
- 기존 `weather`는 `id:'weather'`, `allowedHosts:['geocoding-api.open-meteo.com','api.open-meteo.com']`, `license:'noncommercial'`, `commercialSafe:false`인 `CatalogTool`로 등록한다. 내부 두 요청은 `guardedGet`을 거친다.

### 4.6 `weather` 마이그레이션 주의점

- 기존 테스트 `tests/tools.test.ts`의 `world()`는 `https://geocoding-api.open-meteo.com/...`와 `https://api.open-meteo.com/...` 두 호스트만 허용하고 나머지는 403으로 거부한다 — 새 `guardedGet` 아래에서도 그대로 통과해야 한다.
- 단, `guardedGet`이 `redirect:'error'`와 `cf` 옵션을 추가해도 테스트 목 `get`은 두 번째 인자를 무시하므로 기존 테스트는 유지된다. `readings` 테스트의 정규식(`read just now from open-meteo.com`)은 `r.host`가 `api.open-meteo.com` 또는 `geocoding-api.open-meteo.com`이 되므로 **호스트 표기만 기대값 조정**이 필요하다(어느 요청을 provenance로 삼을지: 다단계 도구는 최종 데이터 호스트 `api.open-meteo.com`을 `host`로 반환하도록 정한다).

---

## 5. 보안·안정성 가드 요약

| 위협/실패 | 가드 | 구현 위치 |
|---|---|---|
| 페이지가 API를 직접 호출 | CSP `connect-src blob: data:` 유지, 페이지에는 호스트를 열지 않음 | `play/serve.ts` 무변경 |
| 모델이 URL·호스트를 조작 | 모델은 `{tool, q}`만. `new URL(baseUrl)` + `searchParams`로 조립, `q`는 경로·호스트에 절대 넣지 않음 | 각 도구 `url(q)` |
| 허용되지 않은 호스트 | `allowedHosts` 정확 일치(소문자), 빈 목록 금지, 기본 와일드카드 없음 | `guardedGet` |
| SSRF(루프백·사설·메타데이터) | `privateHost()` 재사용, IP 리터럴·`.internal`·`localhost` 거부, 포트 443만 | `safety/hosts.ts` |
| 리다이렉트로 호스트 이탈 | `redirect: 'error'` | `guardedGet` |
| 쓰기·부작용 | `method:'GET'` 고정, 본문 없음, 모델이 헤더 지정 불가 | `guardedGet` |
| 느린 응답 | `AbortSignal.timeout(5_000)` 기본, `Promise.all`이라 최대 2개 병렬 | `guardedGet` |
| 큰 응답 | `content-length` 사전 검사 + 스트림 64KB 상한 초과 시 `cancel()` → `null` | `guardedGet` / `readJson` |
| 크기 상한을 넘는 좋은 응답(예: UniProt 241KB 실측) | 상한을 올리지 않고 도구가 `fields`/`_summary`/`format=txt` 등으로 응답을 줄여 요청 | 각 도구 `url()` |
| 응답 폭주·과금 | `MAX_CALLS=2`, 도구당 800자 요약, readings 전체 4,000자 상한 | `readings` |
| 레이트리밋 | 429/503이면 `null`(재시도 없음), Cloudflare 캐시 TTL, `mailto`·`user-agent` 정중한 풀, MusicBrainz 1 req/s 주의 | `guardedGet` / 도구 |
| 상업 라이선스 위반 | `commercialSafe`·`license`·`licenseFilter` 필터, `noncommercial` 5건은 정책 플래그 없이는 절대 미등록 | `TOOLS` 빌드 필터 / `executeTool` |
| 프롬프트 인젝션 | 응답 원문은 지시가 아닌 material 펜스 안으로만. 요약은 `quoted()` 정제, 지시 문장은 상수 | `safety/outside.ts` 유지 |
| 시크릿 노출 | `free_key`는 `env[keyEnv]`에서만 읽고 결과·로그·material에 미포함. provenance는 호스트만 | 도구 `url()` / `ToolResult` |
| 잘못된 도구 이름 | `Object.hasOwn(TOOLS, …)` (`__proto__`, `constructor` 거부) | `callsIn` / `executeTool` |

**알아 둘 한계 — 이미지**: Met·AIC·Rijksmuseum 등은 응답에 이미지 URL이 있지만, 모델 페이지의 `img-src`는 서버가 읽은 사진 호스트(`pictureHosts`)와 `i.ytimg.com`만 허용한다(`play/serve.ts`). 따라서 Phase 1 도구가 돌려주는 값은 **메타데이터·사실 텍스트**여야 하고, 그림 자체를 페이지에 띄우려면 기존 C-Side 사진 캡처·서버 저장 파이프라인을 거쳐야 한다. 이 스펙 범위에서는 도구가 이미지 URL을 반환하지 않는다(또는 URL을 텍스트에 넣지 않는다).

---

## 6. Phase 계획

### Phase 1A — 무키 · CC0/PD · 실측 ok · 즉시 연결 (26)

| 분야 | 도구 (№) |
|---|---|
| `art` (4) | The Met(1), Art Institute of Chicago(2), Cleveland Museum of Art(3), Rijksmuseum(4) |
| `space` (8) | NASA Earthdata CMR(11), JPL Horizons(12), JPL SBDB(13), NASA Exoplanet Archive(14), USGS Earthquake(15), USGS EPQS(16), NOAA NWS(17), NOAA CO-OPS(18) |
| `science` (6) | OpenAlex(20), Crossref(21), arXiv(22), PubMed(24), RCSB PDB(26), PubChem(29) |
| `books` (2) | Open Library(31), Wikidata(35) |
| `media` (1) | MusicBrainz(51) |
| `life` (3) | openFDA(64), ClinicalTrials.gov(65), RxNorm/RxNav(66) |
| `finance` (2) | US Treasury Fiscal Data(75), SEC EDGAR(76) |

- 공통: `authType:'none'`, `license:'cc0_pd'`, `commercialSafe:true`, `verifiedStatus:'ok'`, `phase:1`.
- 주의: 4 Rijksmuseum은 컬렉션 데이터·이미지 항목별 CC0/PD 표기(정책 문서 CC BY 4.0) — 메타데이터만 사용. 22 arXiv는 메타데이터 CC0(논문 본문은 논문별). 51 MusicBrainz는 1 req/s 제한·핵심 데이터 CC0.
- NASA/JPL은 `jpl-sbdb`(소행성·소천체 조회, `ssd-api.jpl.nasa.gov/sbdb.api`)와 `jpl-horizons`(에페메리스)를 포함한다.

### Phase 1B — 무키 + 코드 필터 조건부 (1)

| 도구 | 조건 |
|---|---|
| 55 Openverse | 응답 항목의 `license`가 `cc0` 또는 `pdm`인 것만 채택(`licenseFilter`). `by`·`by-sa`·`by-nc` 등은 제외. 응답의 라이선스 필드를 코드에서 재확인. |

후보 확장(검증 후): 36 Wikimedia Commons(파일별 라이선스 필드에서 PD/CC0만), 30 iNaturalist(관찰·사진 라이선스 필드 확인). 둘 다 `check_tos`이므로 Phase 1B 승격에는 라이선스 필터 테스트가 선행돼야 한다.

### Phase 2 — 조건 준수 후 연결 (19)

| 묶음 | 도구 |
|---|---|
| 키 필요 · CC0/PD (3) | Smithsonian(5, key), NASA Open APIs(10, key·**broken 재검증 필요**), USDA FoodData Central(61, key) |
| 무키 · 출처 표시 (`attribution`, 6) | AlphaFold(27), UniProt(28), MET Norway(41), World Bank(69), Frankfurter(71), GDELT(90) |
| 무키 · 동일조건 공유 (`by_sa`, 10) | ESA Gaia(19), Wikipedia REST(33), MediaWiki Action(34), Nominatim(42), Overpass(43, **rate_limited·미러 결정 필요**), OSRM(44), Photon(45), Open Food Facts(60), Open Trivia DB(83), Stack Exchange(96) |

**선행 조건**
1. **출처 표시 파이프라인**: `attribution`·`by_sa` 도구는 `ToolResult.text` 또는 `readings` 줄에 출처 문구를 포함하고, 페이지/응답에 표시할 규칙을 정한다. `CatalogItem.attribution`을 채운다.
2. **`by_sa`·ODbL 법적 검토**: Tiffin이 생성하는 페이지·요약이 2차 저작물/파생 DB에 해당하는지 검토. 특히 OSM ODbL(Nominatim·Overpass·OSRM·Photon)은 동일조건 공유 의무가 있어 상업 서비스 적용 전 확인 필요.
3. **`free_key` 관리**: `wrangler secret put TOOL_KEY_*`로 서버 시크릿 저장, `env`에서만 읽기. DEMO_KEY는 스모크 테스트 전용, 운영은 무료 키. NASA(10)는 2026-12-16 503으로 `broken` → 재실측 전까지 등록 금지.

### Phase 3 — 약관 검토 후 순차 연결 (49)

- 무키 `check_tos` 34개(55 Openverse 제외) + 키 필요 `check_tos` 13개 + 68 Sunrise-Sunset(attribution이나 상업 조건 미확인) + 87 Hacker News(게시글 권리).
- 우선 검토 후보(가치 높음): 25 GBIF, 36 Wikimedia Commons, 30 iNaturalist, 95 GitHub, 94 Hugging Face, 77 CoinGecko, 84 TVMaze, 79 PokéAPI, 81 Lichess, 97 npm, 98 PyPI, 53 Internet Archive, 58 Deezer, 57 Audius, 72–74 IMF/OECD/ECB, 48 기상청, 50 TourAPI, 49 카카오 로컬.
- 특이사항으로 바로 보류: 52 Cover Art Archive(리다이렉트), 9 KOPIS(http-only), 43 Overpass(공식 502), 37 Datamuse(2027-02-01 키 전환 예정), 39 Google Books(429), 23 Semantic Scholar(429), 32 Gutendex·85 Jikan(타임아웃).

### 제외 — 비상업 전용 (5)

`7 Harvard Art Museums`, `40 Open-Meteo`, `59 iTunes Search`, `67 WHO GHO`, `91 Guardian`  
→ `license:'noncommercial'`, `commercialSafe:false`, `phase` 없음. 정책 플래그 `allowNonCommercial` 없이는 `TOOLS`에 올리지 않는다.

---

## 7. 구현 PR 분할 · 테스트 · 수용 기준

### 7.1 PR 분할 제안 (작게)

1. **PR 1 — 타입·카탈로그·프롬프트**: `catalog.ts`(100건) + 타입 + `buildToolsPrompt` + `callsIn` `q` 전환 + `TOOLS` 정책 필터(아직 `weather`만 구현) + 스키마/카탈로그 검증 테스트. 동작 변화 없음.
2. **PR 2 — 가드 코어 + 대표 4종**: `safety/hosts.ts`(`privateHost` 이동), `guardedGet`, `readJson`, `simpleTool`, `executeTool`, `readings` provenance 수정 + `met-collection`·`usgs-earthquake`·`pubchem`·`wikidata` 4종 구현 + 보안 테스트(허용 호스트 이탈, 리다이렉트, 크기 초과, 타임아웃, SSRF, `q`에 URL 넣기).
3. **PR 3 — Phase 1A 나머지 22종**: 각 도구 `url`/`summarize` + 고정 응답 픽스처 테스트.
4. **PR 4 — Phase 1B Openverse**: 라이선스 화이트리스트(`cc0`·`pdm`) 필터 + 테스트.
5. 이후: Phase 2를 라이선스 묶음별로 분리(출처 표시 파이프라인 PR 먼저), Phase 3는 검토 완료분만.

### 7.2 꼭 필요한 테스트 (기존 `tests/tools.test.ts` 스타일)

- `callsIn`: `q` 필수·80자 절단, 모르는 도구·`__proto__`·`constructor`·빈 값 거부, 중복 제거, `MAX_CALLS=2`.
- `LENS`: 활성 `TOOLS`의 모든 `id (about)`가 4번 줄에 포함되는지.
- 가드: `allowedHosts` 밖 호스트 거부, `http:` 거부, `user:pass@`·비기본 포트 거부, `privateHost`(127.0.0.1, 169.254.169.254, `[::1]`, `x.internal`) 거부, `redirect` 응답 시 `null`, `content-length` 초과 시 `null`, 스트림 상한 초과 시 `null`, timeout 시 `null`.
- `q`에 `https://evil.example/x?y=1`을 넣어도 요청 URL이 `baseUrl` 호스트의 쿼리 파라미터로만 들어가는지.
- 정책 필터: `commercialSafe=false`이면서 `licenseFilter`도 없는 도구가 기본 정책에서 `executeTool`·`visibleTools()`에서 빠지는지; `licenseFilter` 도구(Openverse)는 허용되되 필터 밖 라이선스 항목이 결과에 새지 않는지; `allowNonCommercial` 없이는 `noncommercial` 도구가 절대 안 나오는지.
- `readings`: provenance가 실제 호스트(`r.host`)로 나오는지; 읽은 게 없으면 `null`.
- 카탈로그: 100건, `id` 유일, `category`·`license`·`authType`·`verifiedStatus` enum 유효, `baseUrl` 호스트 ∈ `allowedHosts`, `free_key`는 `keyEnv` 존재, `noncommercial`은 `commercialSafe=false`, 집계가 §1.2와 일치.
- 각 구현 도구: 실측 `sampleEndpoint` 수준의 픽스처로 `read`가 기대 문자열을 내는지, 필드 누락 시 `null`.

### 7.3 수용 기준 (MUST)

1. `app-shell`의 `npm run check`와 `npm test`가 통과한다.
2. `play/serve.ts`의 CSP `connect-src`가 변경되지 않았다.
3. Phase 1A 26개 + Openverse가 `TOOLS`에 올라간다. `commercialSafe=false`이면서 `licenseFilter`도 없는 도구는 기본 정책에서 빠지고, Openverse는 `licenseFilter`(cc0/pdm만 채택) 경로로만 읽힌다.
4. 어떤 도구도 `allowedHosts` 밖으로 요청하지 못한다(테스트로 증명).
5. `readings`의 각 줄이 실제 호스트를 provenance로 표시한다.
6. 100건 카탈로그가 스키마 검증을 통과하고 집계표(§1.2)와 일치한다.

---

## 8. 결정이 필요한 사항

1. **기존 `weather`의 비상업 라이선스(가장 중요)**: 현재 운영 중인 `weather`는 Open-Meteo 무료 API(비상업 전용)를 쓴다. Tiffin이 상업 서비스라면 라이선스 위반 소지가 있다. 선택지:
   - (a) `weather`를 스테이징 데모 전용으로 두고 프로덕션에서는 끈다(`allowNonCommercial=false` 일관 적용).
   - (b) Open-Meteo 유료 플랜 계약.
   - (c) 무키·상업 가능한 대체: **MET Norway Locationforecast(41, CC BY 4.0 — 출처 표시 필요)** 전 세계 커버, NOAA NWS(17, PD — 미국만), 기상청 단기예보(48, 키 필요 — 한국).
   - 권장: (c) MET Norway를 Phase 2 첫 번째로 올려 `weather`를 대체하고, 기존 Open-Meteo 도구는 `allowNonCommercial` 플래그(스테이징)로만 남긴다.
2. **`Call` 필드명**: `place` → `q`로 바꿀지(권장, 100선 도구 대부분이 장소가 아님) 또는 호환을 위해 `place`를 유지할지.
3. **`commercialSafe` 정의 확정**: 이 스펙은 "의무(출처·동일조건) 준수 시 상업 가능"까지 `true`로 본다(`by_sa`·`attribution` 포함, 45건). "무조건 CC0/PD만"으로 좁히면 `true`는 29(무키만 26)가 된다. UI/프롬프트에서 어느 쪽을 "상업 안전"이라 부를지 확정 필요.
4. **`verifiedStatus` 판정**: 43 Overpass를 `rate_limited`(미러 200), 72 IMF를 `ok`(API 200·문서 403)로 했다. 원본 94/6 집계를 그대로 쓸지, 이 가동 상태 기준을 쓸지.
5. **`MAX_CALLS`**: 2 유지 vs 3. 100개 도구로 늘어도 페이지당 2개가 지연·실패·토큰 예산에 안전(권장: 2 유지).
6. **이미지 처리**: 미술관 API의 이미지 URL을 페이지에 보여 줄 필요가 있는지. 필요하면 서버 이미지 프록시/캡처 파이프라인을 별도 스펙으로 설계(현 CSP로는 외부 이미지 직접 표시 불가).
7. **`by_sa`/ODbL 이용 정책**: OSM 계열·Wikipedia·Stack Exchange 데이터를 상업 페이지에 쓰는 것에 대한 출처 표기·동일조건 공유 문구를 어디에(페이지 하단·응답 메타) 넣을지.
8. **Gutendex(32) vs arXiv(22) 재분류 확정**: 이 스펙은 arXiv를 `cc0_pd`, Gutendex를 `check_tos`로 둔다(§1.1).

---

## 9. 산출물

| 파일 | 내용 |
|---|---|
| `downloads/tiffin-open-apis-100-spec.md` | 이 문서 (집계·스키마·`tools.ts` 확장·가드·Phase·테스트·결정 사항) |
| `downloads/tiffin-open-apis-100.catalog.json` | 100건 카탈로그 드래프트(schemaVersion 1.0.0, 필수 12필드 + 운영 메타). `responseShape`·`useCases`는 2026-12-16 조사 시트 초안, `license`·`commercialSafe`는 이 스펙 규정 적용값 |
| `downloads/tiffin-open-apis-100.md` / `.csv` | 원본 100선 실측 요약(2026-12-16) |

코드 변경은 없다(`repos/tiffin` 무수정).
