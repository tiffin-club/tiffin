/*
 * The 100 open APIs tiffin knows about, as data (docs/open-apis-100/catalog.json is the source of truth; this file
 * is generated from it). A catalog entry is not a tool: only the ids with a reader in tools.ts, passing POLICY, are in
 * TOOLS, and the lens sees only those. Adding an API to the catalog adds nothing any model can call.
 */
export type Category = 'art' | 'space' | 'science' | 'books' | 'earth' | 'media' | 'life' | 'finance' | 'play' | 'news' | 'utility';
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
  verifiedAt: string;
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

export const CATALOG_META = {
  "schemaVersion": "1.0.0",
  "catalogVersion": "2026-12-16",
  "generatedAt": "2026-12-18",
  "counts": {
    "total": 100,
    "authType": {
      "none": 82,
      "free_key": 18
    },
    "license": {
      "cc0_pd": 29,
      "check_tos": 48,
      "noncommercial": 5,
      "by_sa": 10,
      "attribution": 7,
      "mit_bsd": 1
    },
    "commercialSafe": {
      "true": 45,
      "false": 55
    },
    "verifiedStatus": {
      "ok": 94,
      "broken": 3,
      "rate_limited": 3
    },
    "phase": {
      "1": 27,
      "2": 19,
      "3": 49,
      "excluded": 5
    }
  }
} as const;

export const CATALOG: readonly CatalogItem[] = [
  {
    "no": 1,
    "id": "met-collection",
    "name": "The Met Collection API (메트로폴리탄 미술관)",
    "category": "art",
    "baseUrl": "https://collectionapi.metmuseum.org/public/collection/v1",
    "allowedHosts": [
      "collectionapi.metmuseum.org"
    ],
    "authType": "none",
    "license": "cc0_pd",
    "commercialSafe": true,
    "verifiedStatus": "ok",
    "verifiedAt": "2026-12-16",
    "sampleEndpoint": "https://collectionapi.metmuseum.org/public/collection/v1/objects/436535",
    "responseShape": "메트 소장품 50만여 점의 오브젝트 메타데이터(작가·연대·재료·이미지 URL·공개도메인 여부). 공개도메인 작품은 고해상도 이미지 URL 제공.",
    "useCases": [
      "하루 한 점 '데일리 아트' 카드, 공개도메인 명화로 만든 시각 매거진/배경화면 피드."
    ],
    "licenseNote": "CC0 / Public Domain (Open Access 이미지·데이터)",
    "phase": 1
  },
  {
    "no": 2,
    "id": "artic",
    "name": "Art Institute of Chicago API (시카고 미술관)",
    "category": "art",
    "baseUrl": "https://api.artic.edu/api/v1",
    "allowedHosts": [
      "api.artic.edu"
    ],
    "authType": "none",
    "license": "cc0_pd",
    "commercialSafe": true,
    "verifiedStatus": "ok",
    "verifiedAt": "2026-12-16",
    "sampleEndpoint": "https://api.artic.edu/api/v1/artworks/129884",
    "responseShape": "시카고 미술관 소장품·전시·작가·이미지(IIIF) 데이터. 작품별 `is_public_domain` 플래그와 이미지 URL 제공.",
    "useCases": [
      "공개도메인 작품만 필터해 고해상도 이미지 카드뉴스·컬렉션 피드 생성. IIIF로 확대 보기."
    ],
    "licenseNote": "CC0 / Public Domain (Open Access)",
    "phase": 1
  },
  {
    "no": 3,
    "id": "cleveland-art",
    "name": "Cleveland Museum of Art Open Access API",
    "category": "art",
    "baseUrl": "https://openaccess-api.clevelandart.org/api",
    "allowedHosts": [
      "openaccess-api.clevelandart.org"
    ],
    "authType": "none",
    "license": "cc0_pd",
    "commercialSafe": true,
    "verifiedStatus": "ok",
    "verifiedAt": "2026-12-16",
    "sampleEndpoint": "https://openaccess-api.clevelandart.org/api/artworks/?limit=1",
    "responseShape": "클리블랜드 미술관 소장품 메타데이터·이미지 URL. 작품별 라이선스/공개여부 필드 포함, 공개도메인 작품 다수.",
    "useCases": [
      "시대·지역별로 묶은 큐레이션 카드, 명화+짧은 해설 조합 콘텐츠."
    ],
    "licenseNote": "CC0 / Public Domain (Open Access)",
    "phase": 1
  },
  {
    "no": 4,
    "id": "rijksmuseum",
    "name": "Rijksmuseum Data Services API (네덜란드 국립미술관)",
    "category": "art",
    "baseUrl": "https://data.rijksmuseum.nl",
    "allowedHosts": [
      "data.rijksmuseum.nl"
    ],
    "authType": "none",
    "license": "cc0_pd",
    "commercialSafe": true,
    "verifiedStatus": "ok",
    "verifiedAt": "2026-12-16",
    "sampleEndpoint": "https://data.rijksmuseum.nl/search/collection",
    "responseShape": "렘브란트 등 네덜란드 국립미술관 소장품 약 84만 점의 검색(Linked Art Search API)·메타데이터·고해상도 이미지(IIIF)·OAI-PMH.",
    "useCases": [
      "황금시대 명화 테마 피드, 작품 속 디테일 크롭(IIIF)으로 카드 이미지 제작."
    ],
    "licenseNote": "Public Domain / CC0 (컬렉션 데이터·이미지 항목별 표기, 정책문서 CC BY 4.0)",
    "notes": "컬렉션 데이터·이미지는 항목별 CC0/PD 표기, 정책 문서는 CC BY 4.0.",
    "phase": 1
  },
  {
    "no": 5,
    "id": "smithsonian-open-access",
    "name": "Smithsonian Open Access API",
    "category": "art",
    "baseUrl": "https://api.si.edu/openaccess/api/v1.0",
    "allowedHosts": [
      "api.si.edu"
    ],
    "authType": "free_key",
    "license": "cc0_pd",
    "commercialSafe": true,
    "verifiedStatus": "ok",
    "verifiedAt": "2026-12-16",
    "sampleEndpoint": "https://api.si.edu/openaccess/api/v1.0/search?api_key=DEMO_KEY&q=apollo&rows=1",
    "responseShape": "스미소니언 19개 박물관·연구소의 소장품 메타데이터와 CC0 이미지(수백만 건 규모).",
    "useCases": [
      "항공우주·자연사·역사 유물을 묶은 '스미소니언 한 컷' 카드, CC0 이미지로 안전하게 재가공."
    ],
    "licenseNote": "CC0 / Public Domain (Open Access)",
    "keyEnv": "TOOL_KEY_SMITHSONIAN_OPEN_ACCESS",
    "phase": 2
  },
  {
    "no": 6,
    "id": "europeana",
    "name": "Europeana API",
    "category": "art",
    "baseUrl": "https://api.europeana.eu/record/v2",
    "allowedHosts": [
      "api.europeana.eu"
    ],
    "authType": "free_key",
    "license": "check_tos",
    "commercialSafe": false,
    "verifiedStatus": "ok",
    "verifiedAt": "2026-12-16",
    "sampleEndpoint": "https://api.europeana.eu/record/v2/search.json?wskey=api2demo&query=*&rows=1",
    "responseShape": "유럽 40여 개국 박물관·도서관·아카이브의 통합 문화유산 검색(수천만 건). 라이선스/재사용 권한 필드 포함.",
    "useCases": [
      "유럽 미술관·박물관 유물을 주제별로 모은 컬렉션 피드, `REUSABILITY=open` 필터로 상업 안전한 항목만 추출."
    ],
    "licenseNote": "메타데이터 CC0 / 객체·이미지 라이선스는 건별 상이(CC BY, CC BY-SA, PD 등 필터 가능)",
    "keyEnv": "TOOL_KEY_EUROPEANA",
    "phase": 3
  },
  {
    "no": 7,
    "id": "harvard-art",
    "name": "Harvard Art Museums API",
    "category": "art",
    "baseUrl": "https://api.harvardartmuseums.org",
    "allowedHosts": [
      "api.harvardartmuseums.org"
    ],
    "authType": "free_key",
    "license": "noncommercial",
    "commercialSafe": false,
    "verifiedStatus": "ok",
    "verifiedAt": "2026-12-16",
    "sampleEndpoint": "https://api.harvardartmuseums.org/object?size=1",
    "responseShape": "하버드 미술관 3개관(포그·부쉬-라이징거·현대미술) 소장품·전시·이미지 메타데이터.",
    "useCases": [
      "학술 해설이 붙은 미술 카드, 대학·교육 콘텐츠 시리즈."
    ],
    "licenseNote": "CC0 / Public Domain (Open Access 이미지, 작품별 확인 필요)",
    "keyEnv": "TOOL_KEY_HARVARD_ART"
  },
  {
    "no": 8,
    "id": "vam",
    "name": "Victoria and Albert Museum API (V&A)",
    "category": "art",
    "baseUrl": "https://api.vam.ac.uk/v2",
    "allowedHosts": [
      "api.vam.ac.uk"
    ],
    "authType": "none",
    "license": "check_tos",
    "commercialSafe": false,
    "verifiedStatus": "ok",
    "verifiedAt": "2026-12-16",
    "sampleEndpoint": "https://api.vam.ac.uk/v2/objects/search?q=ring&page_size=1",
    "responseShape": "V&A 박물관 소장품 검색·오브젝트·이미지(IIIF) API. 디자인·공예·패션 컬렉션 강점.",
    "useCases": [
      "빈티지 패션·가구·포스터 디자인 아카이브 카드, 디자이너별 무드보드."
    ],
    "licenseNote": "Check ToS / 건별 라이선스 (V&A 데이터·이미지는 자체 정책 확인 필요)",
    "phase": 3
  },
  {
    "no": 9,
    "id": "kopis",
    "name": "KOPIS 공연예술통합전산망 Open API",
    "category": "art",
    "baseUrl": "http://www.kopis.or.kr/openApi/restful",
    "allowedHosts": [
      "www.kopis.or.kr"
    ],
    "authType": "free_key",
    "license": "check_tos",
    "commercialSafe": false,
    "verifiedStatus": "ok",
    "verifiedAt": "2026-12-16",
    "sampleEndpoint": "http://www.kopis.or.kr/openApi/restful/pblprfr?service=TEST&stdate=20261201&eddate=20261231&cpage=1&rows=1",
    "responseShape": "전국 공연(연극·뮤지컬·클래식·무용 등) 목록·상세·공연장·축제 정보 및 예매처 링크.",
    "useCases": [
      "이번 주 서울 공연 캘린더, 장르별 추천 카드, 티켓 링크 연결형 주말 문화 가이드."
    ],
    "licenseNote": "공공데이터 (공공누리 출처표시 조건, 상세 이용약관 확인)",
    "keyEnv": "TOOL_KEY_KOPIS",
    "notes": "2026-12-16 실측 URL이 http뿐 — https 확인 또는 명시적 http 예외 필요.",
    "phase": 3
  },
  {
    "no": 10,
    "id": "nasa-open-apis",
    "name": "NASA Open APIs (api.nasa.gov)",
    "category": "space",
    "baseUrl": "https://api.nasa.gov",
    "allowedHosts": [
      "api.nasa.gov"
    ],
    "authType": "free_key",
    "license": "cc0_pd",
    "commercialSafe": true,
    "verifiedStatus": "broken",
    "verifiedAt": "2026-12-16",
    "sampleEndpoint": "https://api.nasa.gov/planetary/apod?api_key=DEMO_KEY",
    "responseShape": "APOD(천문사진), 근지구천체, 화성 로버 사진, 지구 관측 이미지 등 NASA 오픈 API 모음.",
    "useCases": [
      "매일 아침 우주 사진 한 장 카드(APOD), 화성 로버 사진 피드."
    ],
    "licenseNote": "Public Domain (NASA 미디어 이용 지침, 로고 사용 제한)",
    "keyEnv": "TOOL_KEY_NASA_OPEN_APIS",
    "notes": "2026-12-16 실측 503(업스트림 오류). 재검증 전까지 broken. DEMO_KEY는 스모크용, 운영은 무료 키.",
    "phase": 2
  },
  {
    "no": 11,
    "id": "nasa-cmr",
    "name": "NASA Earthdata CMR API",
    "category": "space",
    "baseUrl": "https://cmr.earthdata.nasa.gov/search",
    "allowedHosts": [
      "cmr.earthdata.nasa.gov"
    ],
    "authType": "none",
    "license": "cc0_pd",
    "commercialSafe": true,
    "verifiedStatus": "ok",
    "verifiedAt": "2026-12-16",
    "sampleEndpoint": "https://cmr.earthdata.nasa.gov/search/collections.json?page_size=1",
    "responseShape": "NASA·NOAA·USGS 위성·지구관측 데이터셋 검색(컬렉션·그래뉼 메타데이터) API.",
    "useCases": [
      "지구 곳곳 위성 사진/관측 데이터를 찾아 보여주는 환경·기후 카드."
    ],
    "licenseNote": "Public Domain (NASA)",
    "phase": 1
  },
  {
    "no": 12,
    "id": "jpl-horizons",
    "name": "JPL Horizons API (NASA/JPL)",
    "category": "space",
    "baseUrl": "https://ssd.jpl.nasa.gov/api/horizons.api",
    "allowedHosts": [
      "ssd.jpl.nasa.gov"
    ],
    "authType": "none",
    "license": "cc0_pd",
    "commercialSafe": true,
    "verifiedStatus": "ok",
    "verifiedAt": "2026-12-16",
    "sampleEndpoint": "https://ssd.jpl.nasa.gov/api/horizons.api?format=text&COMMAND='499'&OBJ_DATA='YES'&MAKE_EPHEM='NO'",
    "responseShape": "태양계 천체·인공위성의 정밀 위치(ephemeris)·고도·질량 등 계산 결과를 텍스트/JSON으로 제공.",
    "useCases": [
      "오늘 밤 내 위치 기준 행성 고도/방위, '지금 하늘 위 행성은' 카드."
    ],
    "licenseNote": "Public Domain (NASA/JPL)",
    "phase": 1
  },
  {
    "no": 13,
    "id": "jpl-sbdb",
    "name": "JPL Small-Body Database (SBDB) API",
    "category": "space",
    "baseUrl": "https://ssd-api.jpl.nasa.gov/sbdb.api",
    "allowedHosts": [
      "ssd-api.jpl.nasa.gov"
    ],
    "authType": "none",
    "license": "cc0_pd",
    "commercialSafe": true,
    "verifiedStatus": "ok",
    "verifiedAt": "2026-12-16",
    "sampleEndpoint": "https://ssd-api.jpl.nasa.gov/sbdb.api?sstr=433",
    "responseShape": "소행성·혜성의 궤도 요소, 물리적 특성, 접근 이벤트(지구 근접) 데이터.",
    "useCases": [
      "지구 근접 소행성 '오늘의 접근' 알림 카드, 궤도 시각화."
    ],
    "licenseNote": "Public Domain (NASA/JPL)",
    "phase": 1
  },
  {
    "no": 14,
    "id": "nasa-exoplanet",
    "name": "NASA Exoplanet Archive TAP (외계행성 아카이브)",
    "category": "space",
    "baseUrl": "https://exoplanetarchive.ipac.caltech.edu/TAP",
    "allowedHosts": [
      "exoplanetarchive.ipac.caltech.edu"
    ],
    "authType": "none",
    "license": "cc0_pd",
    "commercialSafe": true,
    "verifiedStatus": "ok",
    "verifiedAt": "2026-12-16",
    "sampleEndpoint": "https://exoplanetarchive.ipac.caltech.edu/TAP/sync?query=select+top+1+pl_name+from+ps&format=json",
    "responseShape": "확인된 외계행성·후보 행성의 질량·반지름·궤도주기·발견 방법 등을 TAP(SQL)로 조회.",
    "useCases": [
      "'오늘의 외계행성' 카드, 크기·온도 비교 인포그래픽."
    ],
    "licenseNote": "Public Domain (NASA / Caltech)",
    "phase": 1
  },
  {
    "no": 15,
    "id": "usgs-earthquake",
    "name": "USGS Earthquake Catalog API",
    "category": "space",
    "baseUrl": "https://earthquake.usgs.gov/fdsnws/event/1",
    "allowedHosts": [
      "earthquake.usgs.gov"
    ],
    "authType": "none",
    "license": "cc0_pd",
    "commercialSafe": true,
    "verifiedStatus": "ok",
    "verifiedAt": "2026-12-16",
    "sampleEndpoint": "https://earthquake.usgs.gov/fdsnws/event/1/query?format=geojson&limit=1",
    "responseShape": "전 세계 지진 발생 목록(규모·진원·시각·지진계 정보)을 기간·지역·규모로 조회(GeoJSON).",
    "useCases": [
      "실시간 지진 피드 카드·세계 지도 시각화, 한반도 지진 알림."
    ],
    "licenseNote": "Public Domain (USGS)",
    "phase": 1
  },
  {
    "no": 16,
    "id": "usgs-epqs",
    "name": "USGS National Map Elevation Point Query Service (EPQS)",
    "category": "space",
    "baseUrl": "https://epqs.nationalmap.gov/v1",
    "allowedHosts": [
      "epqs.nationalmap.gov"
    ],
    "authType": "none",
    "license": "cc0_pd",
    "commercialSafe": true,
    "verifiedStatus": "ok",
    "verifiedAt": "2026-12-16",
    "sampleEndpoint": "https://epqs.nationalmap.gov/v1/json?x=-100&y=40&units=feet&wkid=4326",
    "responseShape": "좌표(lat/lon) 한 점의 지표 고도(해발)를 조회하여 반환.",
    "useCases": [
      "등산·자전거 코스의 고도 프로파일, 도시별 해발고도 비교 카드."
    ],
    "licenseNote": "Public Domain (USGS)",
    "phase": 1
  },
  {
    "no": 17,
    "id": "noaa-nws",
    "name": "NOAA National Weather Service (NWS) API",
    "category": "space",
    "baseUrl": "https://api.weather.gov",
    "allowedHosts": [
      "api.weather.gov"
    ],
    "authType": "none",
    "license": "cc0_pd",
    "commercialSafe": true,
    "verifiedStatus": "ok",
    "verifiedAt": "2026-12-16",
    "sampleEndpoint": "https://api.weather.gov/points/39.7456,-97.0892",
    "responseShape": "미국 지역 예보·경보·관측값·레이더 등 NOAA 공식 날씨 데이터(JSON).",
    "useCases": [
      "미국 여행·출장 지역 날씨·특보 카드. 위경도→예보 그리드 조회가 직관적."
    ],
    "licenseNote": "Public Domain (미국 연방정부, NOAA)",
    "phase": 1
  },
  {
    "no": 18,
    "id": "noaa-coops",
    "name": "NOAA CO-OPS Tides & Currents API",
    "category": "space",
    "baseUrl": "https://api.tidesandcurrents.noaa.gov/api/prod",
    "allowedHosts": [
      "api.tidesandcurrents.noaa.gov"
    ],
    "authType": "none",
    "license": "cc0_pd",
    "commercialSafe": true,
    "verifiedStatus": "ok",
    "verifiedAt": "2026-12-16",
    "sampleEndpoint": "https://api.tidesandcurrents.noaa.gov/api/prod/datagetter?product=water_level&application=NOS.COOPS.TAC.WL&begin_date=20261216&end_date=20261216&datum=MLLW&station=9414290&time_zone=GMT&units=english&format=json",
    "responseShape": "미국 연안·항구의 조위(조수 높이), 조류, 수온, 기압 등 실측·예측 데이터.",
    "useCases": [
      "해안 여행지의 만조·간조 시각 카드, 낚시·해변 활동 타이밍 안내."
    ],
    "licenseNote": "Public Domain (NOAA)",
    "phase": 1
  },
  {
    "no": 19,
    "id": "esa-gaia",
    "name": "ESA Gaia Archive TAP (유럽우주국)",
    "category": "space",
    "baseUrl": "https://gea.esac.esa.int/tap-server/tap",
    "allowedHosts": [
      "gea.esac.esa.int"
    ],
    "authType": "none",
    "license": "by_sa",
    "commercialSafe": true,
    "verifiedStatus": "ok",
    "verifiedAt": "2026-12-16",
    "sampleEndpoint": "https://gea.esac.esa.int/tap-server/tap/sync?REQUEST=doQuery&LANG=ADQL&FORMAT=json&QUERY=SELECT+TOP+1+source_id+FROM+gaiadr3.gaia_source",
    "responseShape": "Gaia 우주망원경의 약 18억 천체 시차·고유운동·광도 데이터를 ADQL(TAP)로 조회.",
    "useCases": [
      "실제 Gaia 데이터로 만든 '하늘의 별 지도', 별의 고유운동 시각화."
    ],
    "licenseNote": "CC BY-SA 3.0 IGO (ESA Gaia 데이터 공개 정책, 출처 표시)",
    "phase": 2
  },
  {
    "no": 20,
    "id": "openalex",
    "name": "OpenAlex API",
    "category": "science",
    "baseUrl": "https://api.openalex.org",
    "allowedHosts": [
      "api.openalex.org"
    ],
    "authType": "none",
    "license": "cc0_pd",
    "commercialSafe": true,
    "verifiedStatus": "ok",
    "verifiedAt": "2026-12-16",
    "sampleEndpoint": "https://api.openalex.org/works?per_page=1&mailto=research@example.com",
    "responseShape": "전 세계 논문·저자·소속기관·연구주제·인용관계 메타데이터 2.5억 건 이상을 개방형으로 제공.",
    "useCases": [
      "연구 트렌드 카드, 토픽별 논문 다이제스트, 인용 기반 '이 주제 핵심 논문' 추천."
    ],
    "licenseNote": "CC0 1.0 (메타데이터)",
    "phase": 1
  },
  {
    "no": 21,
    "id": "crossref",
    "name": "Crossref REST API",
    "category": "science",
    "baseUrl": "https://api.crossref.org",
    "allowedHosts": [
      "api.crossref.org"
    ],
    "authType": "none",
    "license": "cc0_pd",
    "commercialSafe": true,
    "verifiedStatus": "ok",
    "verifiedAt": "2026-12-16",
    "sampleEndpoint": "https://api.crossref.org/works?rows=1&mailto=research@example.com",
    "responseShape": "DOI 등록 논문·저널·학회의 서지정보, 인용수, 라이선스·펀딩 정보를 조회.",
    "useCases": [
      "DOI 하나로 논문 카드 생성, 인용수·라이선스 확인용 메타 조회."
    ],
    "licenseNote": "CC0 1.0 (Crossref 메타데이터)",
    "phase": 1
  },
  {
    "no": 22,
    "id": "arxiv",
    "name": "arXiv API",
    "category": "science",
    "baseUrl": "https://export.arxiv.org/api",
    "allowedHosts": [
      "export.arxiv.org"
    ],
    "authType": "none",
    "license": "cc0_pd",
    "commercialSafe": true,
    "verifiedStatus": "ok",
    "verifiedAt": "2026-12-16",
    "sampleEndpoint": "https://export.arxiv.org/api/query?search_query=all:electron&max_results=1",
    "responseShape": "물리·수학·컴퓨터과학·통계 등 arXiv 논문의 제목·초록·저자·카테고리를 Atom 피드로 조회.",
    "useCases": [
      "AI·물리 최신 논문 아침 브리핑, 카테고리별 논문 요약 카드."
    ],
    "licenseNote": "메타데이터 CC0 (개별 논문 라이선스는 논문별 상이)",
    "notes": "메타데이터 CC0 1.0, 논문 본문은 논문별 라이선스.",
    "phase": 1
  },
  {
    "no": 23,
    "id": "semantic-scholar",
    "name": "Semantic Scholar Graph API (Allen Institute)",
    "category": "science",
    "baseUrl": "https://api.semanticscholar.org/graph/v1",
    "allowedHosts": [
      "api.semanticscholar.org"
    ],
    "authType": "none",
    "license": "check_tos",
    "commercialSafe": false,
    "verifiedStatus": "rate_limited",
    "verifiedAt": "2026-12-16",
    "sampleEndpoint": "https://api.semanticscholar.org/graph/v1/paper/search?query=transformer&limit=1&fields=title,year",
    "responseShape": "논문 초록·TLDR 요약·인용/피인용 그래프·저자 정보를 검색·조회.",
    "useCases": [
      "논문별 AI TLDR 한 줄 요약 카드, 인용 네트워크 탐색."
    ],
    "licenseNote": "Check ToS (S2 Corpus 데이터 라이선스 조건 확인)",
    "phase": 3
  },
  {
    "no": 24,
    "id": "pubmed",
    "name": "PubMed E-utilities (NCBI/NLM)",
    "category": "science",
    "baseUrl": "https://eutils.ncbi.nlm.nih.gov/entrez/eutils",
    "allowedHosts": [
      "eutils.ncbi.nlm.nih.gov"
    ],
    "authType": "none",
    "license": "cc0_pd",
    "commercialSafe": true,
    "verifiedStatus": "ok",
    "verifiedAt": "2026-12-16",
    "sampleEndpoint": "https://eutils.ncbi.nlm.nih.gov/entrez/eutils/esearch.fcgi?db=pubmed&term=cancer&retmax=1&retmode=json",
    "responseShape": "PubMed 생의학 논문 검색·초록·저자·MeSH 용어 조회. esearch/efetch/esummary 엔드포인트.",
    "useCases": [
      "질환·영양·건강 주제 최신 연구 브리핑, 의학 용어 사전 카드."
    ],
    "licenseNote": "Public Domain (NLM)",
    "phase": 1
  },
  {
    "no": 25,
    "id": "gbif",
    "name": "GBIF API (세계 생물다양성정보기구)",
    "category": "science",
    "baseUrl": "https://api.gbif.org/v1",
    "allowedHosts": [
      "api.gbif.org"
    ],
    "authType": "none",
    "license": "check_tos",
    "commercialSafe": false,
    "verifiedStatus": "ok",
    "verifiedAt": "2026-12-16",
    "sampleEndpoint": "https://api.gbif.org/v1/occurrence/search?limit=1",
    "responseShape": "전 세계 생물종 출현(occurrence) 기록·분류·데이터셋 메타데이터 검색.",
    "useCases": [
      "'우리 동네 새/식물' 관찰 지도, 종 분포 시각화 카드."
    ],
    "licenseNote": "데이터셋별 상이 (CC0 / CC BY / CC BY-NC 등), API 메타데이터 확인",
    "phase": 3
  },
  {
    "no": 26,
    "id": "rcsb-pdb",
    "name": "RCSB PDB Data API",
    "category": "science",
    "baseUrl": "https://data.rcsb.org/rest/v1",
    "allowedHosts": [
      "data.rcsb.org"
    ],
    "authType": "none",
    "license": "cc0_pd",
    "commercialSafe": true,
    "verifiedStatus": "ok",
    "verifiedAt": "2026-12-16",
    "sampleEndpoint": "https://data.rcsb.org/rest/v1/core/entry/1CRN",
    "responseShape": "단백질·핵산 3D 구조(PDB)의 실험정보·좌표파일·리간드·인용 정보 조회.",
    "useCases": [
      "'이 단백질의 모양' 3D 뷰어 카드, 신약 타깃 구조 해설."
    ],
    "licenseNote": "CC0 1.0 (PDB 구조 데이터)",
    "phase": 1
  },
  {
    "no": 27,
    "id": "alphafold",
    "name": "AlphaFold Protein Structure Database API (EMBL-EBI/DeepMind)",
    "category": "science",
    "baseUrl": "https://alphafold.ebi.ac.uk/api",
    "allowedHosts": [
      "alphafold.ebi.ac.uk"
    ],
    "authType": "none",
    "license": "attribution",
    "commercialSafe": true,
    "verifiedStatus": "ok",
    "verifiedAt": "2026-12-16",
    "sampleEndpoint": "https://alphafold.ebi.ac.uk/api/prediction/P69905",
    "responseShape": "2억 개 이상 단백질의 AlphaFold 예측 3D 구조(PDB/mmCIF 파일 URL)와 신뢰도 지표 조회.",
    "useCases": [
      "유전자 하나로 단백질 3D 구조 카드 생성, AI 구조 예측 신뢰도(pLDDT) 시각화."
    ],
    "licenseNote": "CC BY 4.0",
    "phase": 2
  },
  {
    "no": 28,
    "id": "uniprot",
    "name": "UniProt REST API",
    "category": "science",
    "baseUrl": "https://rest.uniprot.org",
    "allowedHosts": [
      "rest.uniprot.org"
    ],
    "authType": "none",
    "license": "attribution",
    "commercialSafe": true,
    "verifiedStatus": "ok",
    "verifiedAt": "2026-12-16",
    "sampleEndpoint": "https://rest.uniprot.org/uniprotkb/P69905.json",
    "responseShape": "단백질 서열·기능·주석·질환 연관·유전자 정보 검색 및 FASTA/JSON 조회.",
    "useCases": [
      "유전자/단백질 백과 카드, 질환 연관 단백질 해설."
    ],
    "licenseNote": "CC BY 4.0",
    "phase": 2
  },
  {
    "no": 29,
    "id": "pubchem",
    "name": "PubChem PUG REST API (NCBI)",
    "category": "science",
    "baseUrl": "https://pubchem.ncbi.nlm.nih.gov/rest/pug",
    "allowedHosts": [
      "pubchem.ncbi.nlm.nih.gov"
    ],
    "authType": "none",
    "license": "cc0_pd",
    "commercialSafe": true,
    "verifiedStatus": "ok",
    "verifiedAt": "2026-12-16",
    "sampleEndpoint": "https://pubchem.ncbi.nlm.nih.gov/rest/pug/compound/cid/2244/property/MolecularWeight/JSON",
    "responseShape": "화합물의 분자식·분자량·구조·성질·생물학적 활성 등 화학 정보 조회.",
    "useCases": [
      "'오늘의 분자' 카드(카페인·아스피린), 구조식 이미지 자동 생성."
    ],
    "licenseNote": "Public Domain (NLM)",
    "phase": 1
  },
  {
    "no": 30,
    "id": "inaturalist",
    "name": "iNaturalist API",
    "category": "science",
    "baseUrl": "https://api.inaturalist.org/v1",
    "allowedHosts": [
      "api.inaturalist.org"
    ],
    "authType": "none",
    "license": "check_tos",
    "commercialSafe": false,
    "verifiedStatus": "ok",
    "verifiedAt": "2026-12-16",
    "sampleEndpoint": "https://api.inaturalist.org/v1/observations?per_page=1",
    "responseShape": "시민과학 관찰 기록(종·위치·사진·관찰자) 검색, 종 정보 조회.",
    "useCases": [
      "동네에서 관찰된 생물 지도, '이 꽃 이름은?' 시민과학 카드."
    ],
    "licenseNote": "관찰·사진별 상이 (CC0 / CC BY / CC BY-NC), 라이선스 필터 가능",
    "phase": 3
  },
  {
    "no": 31,
    "id": "open-library",
    "name": "Open Library API (Internet Archive)",
    "category": "books",
    "baseUrl": "https://openlibrary.org",
    "allowedHosts": [
      "openlibrary.org"
    ],
    "authType": "none",
    "license": "cc0_pd",
    "commercialSafe": true,
    "verifiedStatus": "ok",
    "verifiedAt": "2026-12-16",
    "sampleEndpoint": "https://openlibrary.org/search.json?q=the+lord+of+the+rings&limit=1",
    "responseShape": "도서 서지정보·표지·저자·주제·대출 가능 여부 검색. ISBN/OLID 조회.",
    "useCases": [
      "ISBN 하나로 책 카드(표지+서지+대출 링크) 생성, 독서 목록 위젯."
    ],
    "licenseNote": "CC0 1.0 (Open Library 데이터)",
    "phase": 1
  },
  {
    "no": 32,
    "id": "gutendex",
    "name": "Gutendex API (Project Gutenberg)",
    "category": "books",
    "baseUrl": "https://gutendex.com",
    "allowedHosts": [
      "gutendex.com"
    ],
    "authType": "none",
    "license": "check_tos",
    "commercialSafe": false,
    "verifiedStatus": "broken",
    "verifiedAt": "2026-12-16",
    "sampleEndpoint": null,
    "responseShape": "Project Gutenberg의 공개도메인 전자책 7만여 권 메타데이터·다운로드 링크(EPUB/TXT/HTML·오디오) 검색.",
    "useCases": [
      "고전 명문장 카드, 공개도메인 전자책 추천·원문 미리보기."
    ],
    "licenseNote": "Public Domain (미국 저작권 만료 작품, Project Gutenberg 라이선스 조건 확인)",
    "notes": "원본 시트의 CC0/PD 26에는 포함됐으나 Project Gutenberg 라이선스 조건 확인 필요 → check_tos로 보수 판정. 실측 타임아웃.",
    "phase": 3
  },
  {
    "no": 33,
    "id": "wikipedia-rest",
    "name": "Wikipedia REST API (Wikimedia)",
    "category": "books",
    "baseUrl": "https://en.wikipedia.org/api/rest_v1",
    "allowedHosts": [
      "en.wikipedia.org"
    ],
    "authType": "none",
    "license": "by_sa",
    "commercialSafe": true,
    "verifiedStatus": "ok",
    "verifiedAt": "2026-12-16",
    "sampleEndpoint": "https://en.wikipedia.org/api/rest_v1/page/summary/Seoul",
    "responseShape": "문서 요약, 미디어 목록, '오늘의 역사' 등 위키백과 콘텐츠를 REST로 조회.",
    "useCases": [
      "검색어 한 줄 요약 카드, '오늘의 역사' 데일리 피드."
    ],
    "licenseNote": "CC BY-SA 4.0 (위키백과 본문, 출처 표시·동일조건 변경허락)",
    "phase": 2
  },
  {
    "no": 34,
    "id": "mediawiki-action",
    "name": "MediaWiki Action API (Wikipedia)",
    "category": "books",
    "baseUrl": "https://en.wikipedia.org/w",
    "allowedHosts": [
      "en.wikipedia.org"
    ],
    "authType": "none",
    "license": "by_sa",
    "commercialSafe": true,
    "verifiedStatus": "ok",
    "verifiedAt": "2026-12-16",
    "sampleEndpoint": "https://en.wikipedia.org/w/api.php?action=query&format=json&titles=Seoul&prop=extracts&explaintext=1&exintro=1",
    "responseShape": "위키백과 문서 검색·본문 추출·카테고리·링크·편집이력 등 전체 기능 조회.",
    "useCases": [
      "주제별 위키 문서 묶음 요약, 관련 문서 그래프."
    ],
    "licenseNote": "CC BY-SA 4.0 (위키백과 본문)",
    "phase": 2
  },
  {
    "no": 35,
    "id": "wikidata",
    "name": "Wikidata API / SPARQL",
    "category": "books",
    "baseUrl": "https://www.wikidata.org/w",
    "allowedHosts": [
      "www.wikidata.org"
    ],
    "authType": "none",
    "license": "cc0_pd",
    "commercialSafe": true,
    "verifiedStatus": "ok",
    "verifiedAt": "2026-12-16",
    "sampleEndpoint": "https://www.wikidata.org/w/api.php?action=wbgetentities&ids=Q884&format=json",
    "responseShape": "위키데이터의 구조화된 사실(인물·장소·개념의 속성·관계)을 JSON/SPARQL로 조회.",
    "useCases": [
      "인물·도시·작품의 구조화된 팩트 카드(생년월일·국적·작품 목록), 시대별 타임라인."
    ],
    "licenseNote": "CC0 1.0",
    "phase": 1
  },
  {
    "no": 36,
    "id": "wikimedia-commons",
    "name": "Wikimedia Commons API",
    "category": "books",
    "baseUrl": "https://commons.wikimedia.org/w",
    "allowedHosts": [
      "commons.wikimedia.org"
    ],
    "authType": "none",
    "license": "check_tos",
    "commercialSafe": false,
    "verifiedStatus": "ok",
    "verifiedAt": "2026-12-16",
    "sampleEndpoint": "https://commons.wikimedia.org/w/api.php?action=query&format=json&list=search&srsearch=cat&srnamespace=6&srlimit=1",
    "responseShape": "위키미디어 공용의 자유 라이선스 이미지·영상·오디오 1억여 점 검색 및 메타데이터 조회.",
    "useCases": [
      "지명·역사·과학 사진 카드에 출처·라이선스 자동 부착, 테마별 이미지 컬렉션."
    ],
    "licenseNote": "파일별 상이 (CC0 / CC BY / CC BY-SA / Public Domain), 파일별 라이선스 필드 제공",
    "phase": 3
  },
  {
    "no": 37,
    "id": "datamuse",
    "name": "Datamuse API",
    "category": "books",
    "baseUrl": "https://api.datamuse.com",
    "allowedHosts": [
      "api.datamuse.com"
    ],
    "authType": "none",
    "license": "check_tos",
    "commercialSafe": false,
    "verifiedStatus": "ok",
    "verifiedAt": "2026-12-16",
    "sampleEndpoint": "https://api.datamuse.com/words?rel_syn=happy&max=2",
    "responseShape": "유의어·반의어·운율·연상어·정의 등 영어 단어 관계 검색 API.",
    "useCases": [
      "영단어 학습 카드, 작문·번역 보조 유의어 칩."
    ],
    "licenseNote": "무료 제공 (상업적 이용 조건은 사이트 약관 확인)",
    "notes": "현재 무키. 2027-02-01부터 Free API Key 필수 예정. 현재 무키. 2027-02-01부터 Free API Key 필수 예정.",
    "phase": 3
  },
  {
    "no": 38,
    "id": "free-dictionary",
    "name": "Free Dictionary API (dictionaryapi.dev)",
    "category": "books",
    "baseUrl": "https://api.dictionaryapi.dev/api/v2",
    "allowedHosts": [
      "api.dictionaryapi.dev"
    ],
    "authType": "none",
    "license": "check_tos",
    "commercialSafe": false,
    "verifiedStatus": "ok",
    "verifiedAt": "2026-12-16",
    "sampleEndpoint": "https://api.dictionaryapi.dev/api/v2/entries/en/hello",
    "responseShape": "영어 단어의 발음(오디오 URL)·품사·정의·예문·동의어 제공.",
    "useCases": [
      "'오늘의 영단어' 카드(발음 오디오+뜻+예문)."
    ],
    "licenseNote": "Check ToS (Wiktionary 기반, CC BY-SA 출처 확인)",
    "phase": 3
  },
  {
    "no": 39,
    "id": "google-books",
    "name": "Google Books API",
    "category": "books",
    "baseUrl": "https://www.googleapis.com/books/v1",
    "allowedHosts": [
      "www.googleapis.com"
    ],
    "authType": "none",
    "license": "check_tos",
    "commercialSafe": false,
    "verifiedStatus": "rate_limited",
    "verifiedAt": "2026-12-16",
    "sampleEndpoint": "https://www.googleapis.com/books/v1/volumes?q=harry+potter&maxResults=1",
    "responseShape": "도서 검색·판매 정보·미리보기 링크·ISBN 메타데이터 조회.",
    "useCases": [
      "책 제목 검색 → 표지·ISBN·미리보기 링크 카드."
    ],
    "licenseNote": "Check ToS (Google API 약관, 도서 내용은 출판사 저작권)",
    "phase": 3
  },
  {
    "no": 40,
    "id": "open-meteo",
    "name": "Open-Meteo API",
    "category": "earth",
    "baseUrl": "https://api.open-meteo.com/v1",
    "allowedHosts": [
      "api.open-meteo.com"
    ],
    "authType": "none",
    "license": "noncommercial",
    "commercialSafe": false,
    "verifiedStatus": "ok",
    "verifiedAt": "2026-12-16",
    "sampleEndpoint": "https://api.open-meteo.com/v1/forecast?latitude=37.5665&longitude=126.9780&current=temperature_2m",
    "responseShape": "전 세계 예보·현재 날씨·대기질·해양·지오코딩을 한 API에서 제공. 유럽·미국 등 공식 기상 모델 기반.",
    "useCases": [
      "위치 기반 시간별·주간 날씨 카드, 미세먼지 포스터/캘린더."
    ],
    "licenseNote": "Non-commercial (무료 API는 비상업용, 상업 이용은 유료 플랜 필요) / 데이터 CC BY 4.0"
  },
  {
    "no": 41,
    "id": "met-norway",
    "name": "MET Norway Locationforecast API (노르웨이 기상청)",
    "category": "earth",
    "baseUrl": "https://api.met.no/weatherapi/locationforecast/2.0",
    "allowedHosts": [
      "api.met.no"
    ],
    "authType": "none",
    "license": "attribution",
    "commercialSafe": true,
    "verifiedStatus": "ok",
    "verifiedAt": "2026-12-16",
    "sampleEndpoint": "https://api.met.no/weatherapi/locationforecast/2.0/compact?lat=37.5665&lon=126.9780",
    "responseShape": "전 세계 9km 격자 상세 기상 예보(기온·강수·바람·구름·기압)를 시간별로 제공.",
    "useCases": [
      "유럽 여행 지역 상세 날씨 카드, 시간대별 강수 확률 그래프."
    ],
    "licenseNote": "CC BY 4.0 / NLOD (노르웨이 정부 오픈데이터)",
    "phase": 2
  },
  {
    "no": 42,
    "id": "nominatim",
    "name": "OpenStreetMap Nominatim Geocoding API",
    "category": "earth",
    "baseUrl": "https://nominatim.openstreetmap.org",
    "allowedHosts": [
      "nominatim.openstreetmap.org"
    ],
    "authType": "none",
    "license": "by_sa",
    "commercialSafe": true,
    "verifiedStatus": "ok",
    "verifiedAt": "2026-12-16",
    "sampleEndpoint": "https://nominatim.openstreetmap.org/search?q=Seoul&format=json&limit=1",
    "responseShape": "지명·주소 → 위경도(지오코딩), 위경도 → 역지오코딩. 전 세계 OpenStreetMap 기반.",
    "useCases": [
      "주소 검색 → 지도 핀 카드, 여행지 좌표 변환 유틸."
    ],
    "licenseNote": "ODbL 1.0 (OpenStreetMap 데이터, 출처 표시·동일조건 공유)",
    "phase": 2
  },
  {
    "no": 43,
    "id": "overpass",
    "name": "Overpass API (OpenStreetMap)",
    "category": "earth",
    "baseUrl": "https://overpass-api.de/api",
    "allowedHosts": [
      "overpass-api.de"
    ],
    "authType": "none",
    "license": "by_sa",
    "commercialSafe": true,
    "verifiedStatus": "rate_limited",
    "verifiedAt": "2026-12-16",
    "sampleEndpoint": "https://overpass-api.de/api/interpreter?data=%5Bout%3Ajson%5D%3Bnode(37.55%2C126.97%2C37.57%2C126.99)%5Bamenity%3Dcafe%5D%3Bout%201%3B",
    "responseShape": "OpenStreetMap 원시 데이터를 태그·반경·영역으로 쿼리(예: 반경 1km 카페, 자전거 도로).",
    "useCases": [
      "'내 주변 카페·공원·약국' 지도 카드, 도시 산책 코스용 POI 추출."
    ],
    "licenseNote": "ODbL 1.0 (OpenStreetMap 데이터)",
    "notes": "공식 overpass-api.de는 502(과부하), 대체 미러는 200. 미러 사용 여부 결정 필요.",
    "phase": 2
  },
  {
    "no": 44,
    "id": "osrm",
    "name": "OSRM Demo Server (Open Source Routing Machine)",
    "category": "earth",
    "baseUrl": "https://router.project-osrm.org",
    "allowedHosts": [
      "router.project-osrm.org"
    ],
    "authType": "none",
    "license": "by_sa",
    "commercialSafe": true,
    "verifiedStatus": "ok",
    "verifiedAt": "2026-12-16",
    "sampleEndpoint": "https://router.project-osrm.org/route/v1/driving/126.9780,37.5665;127.0000,37.5700?overview=false",
    "responseShape": "두 좌표 사이 자동차·자전거·도보 경로, 거리, 예상 시간, GeoJSON 경로 형상 반환.",
    "useCases": [
      "출발지→도착지 경로 요약 카드(거리·시간·지도 폴리라인)."
    ],
    "licenseNote": "ODbL 1.0 (경로 데이터 출처: OpenStreetMap) / OSRM 소프트웨어는 BSD",
    "phase": 2
  },
  {
    "no": 45,
    "id": "photon",
    "name": "Photon Geocoder (Komoot)",
    "category": "earth",
    "baseUrl": "https://photon.komoot.io",
    "allowedHosts": [
      "photon.komoot.io"
    ],
    "authType": "none",
    "license": "by_sa",
    "commercialSafe": true,
    "verifiedStatus": "ok",
    "verifiedAt": "2026-12-16",
    "sampleEndpoint": "https://photon.komoot.io/api/?q=Seoul&limit=1",
    "responseShape": "OpenStreetMap 기반 빠른 지오코딩·역지오코딩(자동완성에 적합).",
    "useCases": [
      "장소 검색 자동완성, 도시명 → 좌표 변환."
    ],
    "licenseNote": "ODbL 1.0 (OpenStreetMap 데이터 기반)",
    "phase": 2
  },
  {
    "no": 46,
    "id": "open-charge-map",
    "name": "Open Charge Map API (전기차 충전소)",
    "category": "earth",
    "baseUrl": "https://api.openchargemap.io/v3",
    "allowedHosts": [
      "api.openchargemap.io"
    ],
    "authType": "free_key",
    "license": "check_tos",
    "commercialSafe": false,
    "verifiedStatus": "ok",
    "verifiedAt": "2026-12-16",
    "sampleEndpoint": "https://api.openchargemap.io/v3/poi/?output=json&latitude=37.5665&longitude=126.9780&maxresults=1",
    "responseShape": "전 세계 전기차 충전소 위치·커넥터 종류·출력·요금·이용가능 여부 데이터.",
    "useCases": [
      "전국 EV 충전소 지도, 충전기 스펙 비교 카드."
    ],
    "licenseNote": "CC BY-SA 4.0 (데이터), 상업 이용 시 조건 확인",
    "keyEnv": "TOOL_KEY_OPEN_CHARGE_MAP",
    "phase": 3
  },
  {
    "no": 47,
    "id": "openweathermap",
    "name": "OpenWeatherMap API",
    "category": "earth",
    "baseUrl": "https://api.openweathermap.org/data/2.5",
    "allowedHosts": [
      "api.openweathermap.org"
    ],
    "authType": "free_key",
    "license": "check_tos",
    "commercialSafe": false,
    "verifiedStatus": "ok",
    "verifiedAt": "2026-12-16",
    "sampleEndpoint": "https://api.openweathermap.org/data/2.5/weather?q=Seoul",
    "responseShape": "현재 날씨·예보·대기질·위성/레이더 등 종합 기상 API. 도시명 또는 좌표 조회.",
    "useCases": [
      "도시별 현재 날씨 카드, 미세먼지 지수 위젯."
    ],
    "licenseNote": "Check ToS (무료 티어 상업 이용·출처표시 조건은 약관 확인)",
    "keyEnv": "TOOL_KEY_OPENWEATHERMAP",
    "phase": 3
  },
  {
    "no": 48,
    "id": "kma-forecast",
    "name": "기상청 단기예보 조회서비스 (공공데이터포털)",
    "category": "earth",
    "baseUrl": "https://apis.data.go.kr/1360000/VilageFcstInfoService_2.0",
    "allowedHosts": [
      "apis.data.go.kr"
    ],
    "authType": "free_key",
    "license": "check_tos",
    "commercialSafe": false,
    "verifiedStatus": "ok",
    "verifiedAt": "2026-12-16",
    "sampleEndpoint": "https://apis.data.go.kr/1360000/VilageFcstInfoService_2.0/getVilageFcst?serviceKey=TEST&pageNo=1&numOfRows=1&dataType=JSON&base_date=20261216&base_time=0500&nx=60&ny=127",
    "responseShape": "기상청 동네예보(격자 nx/ny)의 시간별 기온·강수·풍속·하늘상태 예보(초단기·단기).",
    "useCases": [
      "한국 지역 초정밀 시간별 날씨 카드, '오늘 우산 필요?' 요약."
    ],
    "licenseNote": "공공누리 제1유형(출처표시) — 공공데이터포털 이용조건 확인",
    "keyEnv": "TOOL_KEY_KMA_FORECAST",
    "phase": 3
  },
  {
    "no": 49,
    "id": "kakao-local",
    "name": "카카오 로컬 API (Kakao Developers)",
    "category": "earth",
    "baseUrl": "https://dapi.kakao.com/v2/local",
    "allowedHosts": [
      "dapi.kakao.com"
    ],
    "authType": "free_key",
    "license": "check_tos",
    "commercialSafe": false,
    "verifiedStatus": "ok",
    "verifiedAt": "2026-12-16",
    "sampleEndpoint": "https://dapi.kakao.com/v2/local/search/keyword.json?query=%EC%B9%B4%EC%B9%B4%EC%98%A4",
    "responseShape": "한국 주소·키워드 검색(장소), 좌표→행정구역 변환, 카테고리 주변 검색.",
    "useCases": [
      "한국 장소 검색 카드, 맛집·병원·약국 주변 검색 위젯."
    ],
    "licenseNote": "Check ToS (카카오 디벨로퍼스 약관·무료 쿼터, 상업 이용 시 약관 확인)",
    "keyEnv": "TOOL_KEY_KAKAO_LOCAL",
    "phase": 3
  },
  {
    "no": 50,
    "id": "tour-api",
    "name": "한국관광공사 TourAPI 4.0 (KorService2)",
    "category": "earth",
    "baseUrl": "https://apis.data.go.kr/B551011/KorService2",
    "allowedHosts": [
      "apis.data.go.kr"
    ],
    "authType": "free_key",
    "license": "check_tos",
    "commercialSafe": false,
    "verifiedStatus": "ok",
    "verifiedAt": "2026-12-16",
    "sampleEndpoint": "https://apis.data.go.kr/B551011/KorService2/areaBasedList2?serviceKey=TEST&pageNo=1&numOfRows=1&MobileOS=ETC&MobileApp=Test&_type=json",
    "responseShape": "전국 관광지·축제·문화시설·숙박·코스·후기 등 한국 관광 콘텐츠 및 이미지·좌표.",
    "useCases": [
      "지역별 주말 여행 코스 카드, 축제 캘린더, 관광지 사진 피드."
    ],
    "licenseNote": "공공누리 제1유형(출처표시) — TourAPI 이용약관 확인",
    "keyEnv": "TOOL_KEY_TOUR_API",
    "phase": 3
  },
  {
    "no": 51,
    "id": "musicbrainz",
    "name": "MusicBrainz Web Service",
    "category": "media",
    "baseUrl": "https://musicbrainz.org/ws/2",
    "allowedHosts": [
      "musicbrainz.org"
    ],
    "authType": "none",
    "license": "cc0_pd",
    "commercialSafe": true,
    "verifiedStatus": "ok",
    "verifiedAt": "2026-12-16",
    "sampleEndpoint": "https://musicbrainz.org/ws/2/artist/?query=radiohead&fmt=json&limit=1",
    "responseShape": "아티스트·음반(릴리스)·트랙·레이블·녹음의 개방형 음악 메타데이터 및 관계 정보.",
    "useCases": [
      "아티스트 디스코그래피 카드, 음반 메타데이터 자동 보강."
    ],
    "licenseNote": "CC0 1.0 / Public Domain (MusicBrainz 핵심 데이터)",
    "notes": "핵심 데이터 CC0, 추가 데이터는 별도 라이선스. 1 req/s 제한.",
    "phase": 1
  },
  {
    "no": 52,
    "id": "cover-art-archive",
    "name": "Cover Art Archive API",
    "category": "media",
    "baseUrl": "https://coverartarchive.org",
    "allowedHosts": [
      "coverartarchive.org"
    ],
    "authType": "none",
    "license": "check_tos",
    "commercialSafe": false,
    "verifiedStatus": "ok",
    "verifiedAt": "2026-12-16",
    "sampleEndpoint": "https://coverartarchive.org/release/de3726da-05b8-4c1a-a19d-1bf53b7889ea",
    "responseShape": "MusicBrainz 릴리스 ID로 앨범 커버 아트 이미지 URL·썸네일 조회.",
    "useCases": [
      "음반 커버 월, 앨범 카드에 커버아트 자동 매칭(권리 확인 로직 병행)."
    ],
    "licenseNote": "Check ToS / 앨범아트별 저작권 상이 (MusicBrainz 연계, 문서상 이용조건 확인)",
    "notes": "coverartarchive.org가 archive.org 스토리지 노드(dn710009.ca.archive.org)로 리다이렉트 — redirect 금지 가드와 충돌, 리다이렉트 정책 결정 필요.",
    "phase": 3
  },
  {
    "no": 53,
    "id": "internet-archive",
    "name": "Internet Archive Advanced Search API",
    "category": "media",
    "baseUrl": "https://archive.org",
    "allowedHosts": [
      "archive.org"
    ],
    "authType": "none",
    "license": "check_tos",
    "commercialSafe": false,
    "verifiedStatus": "ok",
    "verifiedAt": "2026-12-16",
    "sampleEndpoint": "https://archive.org/advancedsearch.php?q=collection%3Aprelinger&fl%5B%5D=identifier&rows=1&output=json",
    "responseShape": "인터넷 아카이브의 책·음악·영화·웹·소프트웨어 컬렉션 수백만 건 검색·메타데이터 조회.",
    "useCases": [
      "공개도메인 옛 영화·재즈 음반·고서 컬렉션 카드, 라이선스 필드로 상업 안전 항목만 추출."
    ],
    "licenseNote": "항목별 상이 (Public Domain / CC 라이선스 / 권리 제한), 메타데이터 필터 가능",
    "phase": 3
  },
  {
    "no": 54,
    "id": "wayback",
    "name": "Wayback Machine Availability API",
    "category": "media",
    "baseUrl": "https://archive.org",
    "allowedHosts": [
      "archive.org"
    ],
    "authType": "none",
    "license": "check_tos",
    "commercialSafe": false,
    "verifiedStatus": "ok",
    "verifiedAt": "2026-12-16",
    "sampleEndpoint": "https://archive.org/wayback/available?url=example.com",
    "responseShape": "특정 URL의 웨이백 머신 스냅샷 존재 여부와 가장 가까운 아카이브 시각·링크 조회.",
    "useCases": [
      "'그때 이 사이트는' 카드, 기사 원문이 사라졌을 때 아카이브 링크 제공."
    ],
    "licenseNote": "Check ToS (Internet Archive 웨이백 아카이브 이용약관)",
    "phase": 3
  },
  {
    "no": 55,
    "id": "openverse",
    "name": "Openverse API (WordPress)",
    "category": "media",
    "baseUrl": "https://api.openverse.org/v1",
    "allowedHosts": [
      "api.openverse.org"
    ],
    "authType": "none",
    "license": "check_tos",
    "commercialSafe": false,
    "verifiedStatus": "ok",
    "verifiedAt": "2026-12-16",
    "sampleEndpoint": "https://api.openverse.org/v1/images/?q=cat&page_size=1",
    "responseShape": "CC 라이선스 이미지·오디오 통합 검색(수억 점), 라이선스·출처 메타데이터 제공.",
    "useCases": [
      "CC0/PDM으로 필터한 라이선스 안전 이미지·오디오 검색 카드(출처 표시 의무 없음)."
    ],
    "licenseNote": "CC 라이선스 집합 (CC0 / CC BY / CC BY-SA / CC BY-NC 등, 항목별 라이선스 필드)",
    "notes": "항목별 CC 라이선스 필드(cc0/by/by-sa/by-nc 등). Phase 1B는 코드에서 license가 cc0 또는 pdm인 항목만 채택하고, 응답 결과의 license 필드를 다시 확인한다.",
    "licenseFilter": "license in {cc0, pdm} (code-side allowlist; CC BY is attribution-required and outside Phase 1B)",
    "phase": 1
  },
  {
    "no": 56,
    "id": "freesound",
    "name": "Freesound API",
    "category": "media",
    "baseUrl": "https://freesound.org/apiv2",
    "allowedHosts": [
      "freesound.org"
    ],
    "authType": "free_key",
    "license": "check_tos",
    "commercialSafe": false,
    "verifiedStatus": "ok",
    "verifiedAt": "2026-12-16",
    "sampleEndpoint": "https://freesound.org/apiv2/search/text/?query=wind",
    "responseShape": "창작 공유 효과음·필드 레코딩 수십만 건 검색·미리듣기·메타데이터 조회.",
    "useCases": [
      "영상·팟캐스트용 효과음 팩 검색 카드, CC0 사운드만 모은 번들."
    ],
    "licenseNote": "사운드별 상이 (CC0 / CC BY / CC BY-NC), 라이선스 필터 제공",
    "keyEnv": "TOOL_KEY_FREESOUND",
    "phase": 3
  },
  {
    "no": 57,
    "id": "audius",
    "name": "Audius API",
    "category": "media",
    "baseUrl": "https://discoveryprovider.audius.co/v1",
    "allowedHosts": [
      "discoveryprovider.audius.co"
    ],
    "authType": "none",
    "license": "check_tos",
    "commercialSafe": false,
    "verifiedStatus": "ok",
    "verifiedAt": "2026-12-16",
    "sampleEndpoint": "https://discoveryprovider.audius.co/v1/tracks/trending?app_name=TIFFIN&limit=1",
    "responseShape": "탈중앙 음악 스트리밍 Audius의 트랙·아티스트·플레이리스트·트렌딩 차트 검색 및 스트림 URL.",
    "useCases": [
      "인디 뮤직 신곡 피드, 장르별 트렌딩 트랙 카드."
    ],
    "licenseNote": "Check ToS (아티스트별 업로드 약관, Audius 탈중앙 음악 플랫폼)",
    "phase": 3
  },
  {
    "no": 58,
    "id": "deezer",
    "name": "Deezer API",
    "category": "media",
    "baseUrl": "https://api.deezer.com",
    "allowedHosts": [
      "api.deezer.com"
    ],
    "authType": "none",
    "license": "check_tos",
    "commercialSafe": false,
    "verifiedStatus": "ok",
    "verifiedAt": "2026-12-16",
    "sampleEndpoint": "https://api.deezer.com/chart/0/tracks?limit=1",
    "responseShape": "음악 차트·아티스트·앨범·트랙 검색, 30초 미리듣기 URL, 장르 정보.",
    "useCases": [
      "'오늘의 차트' 카드, 아티스트 프로필+미리듣기."
    ],
    "licenseNote": "Check ToS (Deezer API 약관, 상업적 이용 제한 확인)",
    "phase": 3
  },
  {
    "no": 59,
    "id": "itunes-search",
    "name": "iTunes Search API (Apple)",
    "category": "media",
    "baseUrl": "https://itunes.apple.com",
    "allowedHosts": [
      "itunes.apple.com"
    ],
    "authType": "none",
    "license": "noncommercial",
    "commercialSafe": false,
    "verifiedStatus": "ok",
    "verifiedAt": "2026-12-16",
    "sampleEndpoint": "https://itunes.apple.com/search?term=beatles&media=music&limit=1",
    "responseShape": "iTunes Store·Apple Books·App Store의 음악·앱·팟캐스트·영화 메타데이터 및 미리듣기 URL 검색.",
    "useCases": [
      "팟캐스트·앨범 검색 카드, 미리듣기 링크가 붙은 음악 소개."
    ],
    "licenseNote": "Check ToS (Apple Search API 이용약관, 콘텐츠는 Apple/저작권자 소유)"
  },
  {
    "no": 60,
    "id": "open-food-facts",
    "name": "Open Food Facts API",
    "category": "life",
    "baseUrl": "https://world.openfoodfacts.org",
    "allowedHosts": [
      "world.openfoodfacts.org"
    ],
    "authType": "none",
    "license": "by_sa",
    "commercialSafe": true,
    "verifiedStatus": "ok",
    "verifiedAt": "2026-12-16",
    "sampleEndpoint": "https://world.openfoodfacts.org/api/v2/product/737628064502.json",
    "responseShape": "세계 식품 바코드별 영양성분·원재료·알레르기·NOVA 가공도·Nutri-Score 데이터(수백만 건).",
    "useCases": [
      "바코드 스캔 → 한글 영양 카드, 같은 제품 대안 추천."
    ],
    "licenseNote": "ODbL 1.0 (데이터) / CC BY-SA 3.0 (제품 이미지)",
    "phase": 2
  },
  {
    "no": 61,
    "id": "usda-fooddata",
    "name": "USDA FoodData Central API",
    "category": "life",
    "baseUrl": "https://api.nal.usda.gov/fdc/v1",
    "allowedHosts": [
      "api.nal.usda.gov"
    ],
    "authType": "free_key",
    "license": "cc0_pd",
    "commercialSafe": true,
    "verifiedStatus": "ok",
    "verifiedAt": "2026-12-16",
    "sampleEndpoint": "https://api.nal.usda.gov/fdc/v1/foods/search?query=cheddar&pageSize=1&api_key=DEMO_KEY",
    "responseShape": "미국 농무부 식품 영양 데이터베이스 검색·영양소 상세·식품 성분 조회.",
    "useCases": [
      "레시피 재료의 영양 계산 카드, 식단 영양 비교."
    ],
    "licenseNote": "Public Domain (USDA)",
    "keyEnv": "TOOL_KEY_USDA_FOODDATA",
    "phase": 2
  },
  {
    "no": 62,
    "id": "themealdb",
    "name": "TheMealDB API",
    "category": "life",
    "baseUrl": "https://www.themealdb.com/api/json/v1",
    "allowedHosts": [
      "www.themealdb.com"
    ],
    "authType": "free_key",
    "license": "check_tos",
    "commercialSafe": false,
    "verifiedStatus": "ok",
    "verifiedAt": "2026-12-16",
    "sampleEndpoint": "https://www.themealdb.com/api/json/v1/1/search.php?s=Arrabiata",
    "responseShape": "세계 요리 레시피(재료·조리법·국가·카테고리·이미지) 검색 및 랜덤 레시피.",
    "useCases": [
      "'오늘 뭐 먹지?' 랜덤 레시피 카드, 국가별 요리 퀴즈."
    ],
    "licenseNote": "Check ToS (무료 테스트 키 이용조건·이미지 저작권 확인)",
    "keyEnv": "TOOL_KEY_THEMEALDB",
    "phase": 3
  },
  {
    "no": 63,
    "id": "thecocktaildb",
    "name": "TheCocktailDB API",
    "category": "life",
    "baseUrl": "https://www.thecocktaildb.com/api/json/v1",
    "allowedHosts": [
      "www.thecocktaildb.com"
    ],
    "authType": "free_key",
    "license": "check_tos",
    "commercialSafe": false,
    "verifiedStatus": "ok",
    "verifiedAt": "2026-12-16",
    "sampleEndpoint": "https://www.thecocktaildb.com/api/json/v1/1/search.php?s=margarita",
    "responseShape": "칵테일 레시피·재료·잔 종류·이미지 검색 및 랜덤 칵테일.",
    "useCases": [
      "금요일 칵테일 카드, 홈바 레시피 컬렉션."
    ],
    "licenseNote": "Check ToS (무료 테스트 키 이용조건·이미지 저작권 확인)",
    "keyEnv": "TOOL_KEY_THECOCKTAILDB",
    "phase": 3
  },
  {
    "no": 64,
    "id": "openfda",
    "name": "openFDA API (미국 FDA)",
    "category": "life",
    "baseUrl": "https://api.fda.gov",
    "allowedHosts": [
      "api.fda.gov"
    ],
    "authType": "none",
    "license": "cc0_pd",
    "commercialSafe": true,
    "verifiedStatus": "ok",
    "verifiedAt": "2026-12-16",
    "sampleEndpoint": "https://api.fda.gov/drug/label.json?limit=1",
    "responseShape": "의약품 라벨·부작용 신고·리콜·의료기기·식품 회수 데이터 검색.",
    "useCases": [
      "약 성분·주의사항 카드, 리콜 알림."
    ],
    "licenseNote": "Public Domain (US FDA)",
    "phase": 1
  },
  {
    "no": 65,
    "id": "clinicaltrials",
    "name": "ClinicalTrials.gov API v2 (NLM)",
    "category": "life",
    "baseUrl": "https://clinicaltrials.gov/api/v2",
    "allowedHosts": [
      "clinicaltrials.gov"
    ],
    "authType": "none",
    "license": "cc0_pd",
    "commercialSafe": true,
    "verifiedStatus": "ok",
    "verifiedAt": "2026-12-16",
    "sampleEndpoint": "https://clinicaltrials.gov/api/v2/studies?pageSize=1",
    "responseShape": "전 세계 임상시험 등록 정보(질환·중재·모집상태·결과) 검색·조회.",
    "useCases": [
      "질환별 진행 중 임상시험 카드, 신약 개발 현황 브리핑."
    ],
    "licenseNote": "Public Domain (NLM)",
    "phase": 1
  },
  {
    "no": 66,
    "id": "rxnorm",
    "name": "RxNorm / RxNav API (NLM)",
    "category": "life",
    "baseUrl": "https://rxnav.nlm.nih.gov/REST",
    "allowedHosts": [
      "rxnav.nlm.nih.gov"
    ],
    "authType": "none",
    "license": "cc0_pd",
    "commercialSafe": true,
    "verifiedStatus": "ok",
    "verifiedAt": "2026-12-16",
    "sampleEndpoint": "https://rxnav.nlm.nih.gov/REST/rxcui.json?name=lipitor",
    "responseShape": "의약품 성분명·상품명·코드(RxCUI) 매핑, 상호작용·성분 정보 조회.",
    "useCases": [
      "약 이름 → 성분·제형 카드, 약 용어 정규화."
    ],
    "licenseNote": "Public Domain (NLM)",
    "phase": 1
  },
  {
    "no": 67,
    "id": "who-gho",
    "name": "WHO Global Health Observatory (GHO) OData API",
    "category": "life",
    "baseUrl": "https://ghoapi.azureedge.net/api",
    "allowedHosts": [
      "ghoapi.azureedge.net"
    ],
    "authType": "none",
    "license": "noncommercial",
    "commercialSafe": false,
    "verifiedStatus": "ok",
    "verifiedAt": "2026-12-16",
    "sampleEndpoint": "https://ghoapi.azureedge.net/api/Indicator?$top=1",
    "responseShape": "세계보건기구의 기대수명·사망원인·보건지표·질병 통계 데이터 조회(OData).",
    "useCases": [
      "국가별 기대수명·보건 통계 비교 카드. (비상업 사용 시에만)"
    ],
    "licenseNote": "Non-commercial / CC BY-NC-SA 3.0 IGO (비상업·출처표시)"
  },
  {
    "no": 68,
    "id": "sunrise-sunset",
    "name": "Sunrise-Sunset API",
    "category": "life",
    "baseUrl": "https://api.sunrise-sunset.org",
    "allowedHosts": [
      "api.sunrise-sunset.org"
    ],
    "authType": "none",
    "license": "attribution",
    "commercialSafe": false,
    "verifiedStatus": "ok",
    "verifiedAt": "2026-12-16",
    "sampleEndpoint": "https://api.sunrise-sunset.org/json?lat=37.5665&lng=126.9780",
    "responseShape": "위경도·날짜별 일출·일몰·박명 시각 및 낮 길이 조회.",
    "useCases": [
      "여행지 일출·일몰 시각 카드, '오늘 해 진 시간' 알림."
    ],
    "licenseNote": "Check ToS (사이트 약관 확인)",
    "notes": "출처 표시 필수(sunrise-sunset.org 링크), 상업 이용 조건은 약관 확인 필요 → commercialSafe=false.",
    "phase": 3
  },
  {
    "no": 69,
    "id": "world-bank",
    "name": "World Bank Open Data API",
    "category": "finance",
    "baseUrl": "https://api.worldbank.org/v2",
    "allowedHosts": [
      "api.worldbank.org"
    ],
    "authType": "none",
    "license": "attribution",
    "commercialSafe": true,
    "verifiedStatus": "ok",
    "verifiedAt": "2026-12-16",
    "sampleEndpoint": "https://api.worldbank.org/v2/country/KOR/indicator/NY.GDP.MKTP.CD?format=json&per_page=1",
    "responseShape": "세계은행의 국가별 GDP·인구·빈곤·교육·환경 등 1만여 개 개발지표 시계열 조회.",
    "useCases": [
      "국가 비교 인포그래픽, '한국의 30년' 경제 지표 카드."
    ],
    "licenseNote": "CC BY 4.0",
    "phase": 2
  },
  {
    "no": 70,
    "id": "fred",
    "name": "FRED API (세인트루이스 연방준비은행)",
    "category": "finance",
    "baseUrl": "https://api.stlouisfed.org/fred",
    "allowedHosts": [
      "api.stlouisfed.org"
    ],
    "authType": "free_key",
    "license": "check_tos",
    "commercialSafe": false,
    "verifiedStatus": "ok",
    "verifiedAt": "2026-12-16",
    "sampleEndpoint": "https://api.stlouisfed.org/fred/series?series_id=GDP",
    "responseShape": "미국·글로벌 거시경제 시계열 80만 개 이상(금리·물가·고용·GDP) 조회.",
    "useCases": [
      "경제 지표 대시보드 카드(금리·물가 추이 그래프)."
    ],
    "licenseNote": "Check ToS (FRED 이용약관, 시리즈별 저작권·출처조건 확인)",
    "keyEnv": "TOOL_KEY_FRED",
    "phase": 3
  },
  {
    "no": 71,
    "id": "frankfurter",
    "name": "Frankfurter API",
    "category": "finance",
    "baseUrl": "https://api.frankfurter.dev/v1",
    "allowedHosts": [
      "api.frankfurter.dev"
    ],
    "authType": "none",
    "license": "attribution",
    "commercialSafe": true,
    "verifiedStatus": "ok",
    "verifiedAt": "2026-12-16",
    "sampleEndpoint": "https://api.frankfurter.app/latest?from=USD&to=KRW",
    "responseShape": "ECB 기준 환율을 이용한 환율·통화 변환·과거 시계열 조회.",
    "useCases": [
      "실시간 환율 카드, 여행 경비 환산 위젯."
    ],
    "licenseNote": "무료 오픈소스(MIT) / 환율 데이터 출처 ECB",
    "notes": "소프트웨어 MIT, 환율 데이터 출처 ECB. 2026-12-16 실측에서 api.frankfurter.app → api.frankfurter.dev/v1로 리다이렉트(200).",
    "phase": 2
  },
  {
    "no": 72,
    "id": "imf",
    "name": "IMF Data API (SDMX)",
    "category": "finance",
    "baseUrl": "https://api.imf.org/external/sdmx/2.1",
    "allowedHosts": [
      "api.imf.org"
    ],
    "authType": "none",
    "license": "check_tos",
    "commercialSafe": false,
    "verifiedStatus": "ok",
    "verifiedAt": "2026-12-16",
    "sampleEndpoint": "https://api.imf.org/external/sdmx/2.1/dataflow/IMF.RES",
    "responseShape": "국제통화기금의 GDP·물가·환율·재정·국제수지 통계 시계열(SDMX-JSON/XML).",
    "useCases": [
      "국가별 거시 지표 비교 카드, 세계 경제 전망 요약."
    ],
    "licenseNote": "Check ToS (IMF 데이터 이용약관, 출처표시·재사용 조건 확인)",
    "notes": "신 API 엔드포인트는 200, 문서 페이지는 403(해외 접근 차단).",
    "phase": 3
  },
  {
    "no": 73,
    "id": "oecd",
    "name": "OECD Data API (SDMX)",
    "category": "finance",
    "baseUrl": "https://sdmx.oecd.org/public/rest",
    "allowedHosts": [
      "sdmx.oecd.org"
    ],
    "authType": "none",
    "license": "check_tos",
    "commercialSafe": false,
    "verifiedStatus": "ok",
    "verifiedAt": "2026-12-16",
    "sampleEndpoint": "https://sdmx.oecd.org/public/rest/dataflow/OECD.SDD.STES?format=structure",
    "responseShape": "OECD 회원국·주요국의 경제·사회·환경·교육 통계 데이터셋을 SDMX로 조회.",
    "useCases": [
      "OECD 국가 비교 순위 카드(행복·교육·세금 등)."
    ],
    "licenseNote": "Check ToS (OECD 이용약관, CC BY 4.0 계열 확인)",
    "phase": 3
  },
  {
    "no": 74,
    "id": "ecb",
    "name": "ECB Data Portal API (유럽중앙은행)",
    "category": "finance",
    "baseUrl": "https://data-api.ecb.europa.eu/service",
    "allowedHosts": [
      "data-api.ecb.europa.eu"
    ],
    "authType": "none",
    "license": "check_tos",
    "commercialSafe": false,
    "verifiedStatus": "ok",
    "verifiedAt": "2026-12-16",
    "sampleEndpoint": "https://data-api.ecb.europa.eu/service/data/EXR/D.USD.EUR.SP00.A?format=csvdata&lastNObservations=1",
    "responseShape": "유로 지역 금리·환율·물가·은행 통계 등 ECB 공식 시계열(SDMX).",
    "useCases": [
      "유로 환율·금리 추이 카드, 유럽 여행 전 환율 비교."
    ],
    "licenseNote": "Check ToS (ECB 데이터 재사용 조건·출처표시)",
    "phase": 3
  },
  {
    "no": 75,
    "id": "us-treasury",
    "name": "US Treasury Fiscal Data API (미국 재무부)",
    "category": "finance",
    "baseUrl": "https://api.fiscaldata.treasury.gov/services/api/fiscal_service",
    "allowedHosts": [
      "api.fiscaldata.treasury.gov"
    ],
    "authType": "none",
    "license": "cc0_pd",
    "commercialSafe": true,
    "verifiedStatus": "ok",
    "verifiedAt": "2026-12-16",
    "sampleEndpoint": "https://api.fiscaldata.treasury.gov/services/api/fiscal_service/v2/accounting/od/avg_interest_rates?page%5Bsize%5D=1",
    "responseShape": "미국 연방 부채·금리·지출·환율 등 재무 데이터 조회 및 필터링.",
    "useCases": [
      "미 국채 금리 추이 카드, 글로벌 금리 비교."
    ],
    "licenseNote": "Public Domain (미국 연방정부)",
    "phase": 1
  },
  {
    "no": 76,
    "id": "sec-edgar",
    "name": "SEC EDGAR APIs (미국 증권거래위원회)",
    "category": "finance",
    "baseUrl": "https://data.sec.gov",
    "allowedHosts": [
      "data.sec.gov"
    ],
    "authType": "none",
    "license": "cc0_pd",
    "commercialSafe": true,
    "verifiedStatus": "ok",
    "verifiedAt": "2026-12-16",
    "sampleEndpoint": "https://data.sec.gov/api/xbrl/companyconcept/CIK0000320193/us-gaap/Revenues.json",
    "responseShape": "미국 상장사 공시(XBRL) 재무제표·회사 정보·공시 목록 조회.",
    "useCases": [
      "기업 실적 카드, 공시 알림."
    ],
    "licenseNote": "Public Domain (미국 연방정부)",
    "phase": 1
  },
  {
    "no": 77,
    "id": "coingecko",
    "name": "CoinGecko API",
    "category": "finance",
    "baseUrl": "https://api.coingecko.com/api/v3",
    "allowedHosts": [
      "api.coingecko.com"
    ],
    "authType": "none",
    "license": "check_tos",
    "commercialSafe": false,
    "verifiedStatus": "ok",
    "verifiedAt": "2026-12-16",
    "sampleEndpoint": "https://api.coingecko.com/api/v3/ping",
    "responseShape": "암호화폐 시세·시가총액·거래량·차트·거래소 데이터 조회.",
    "useCases": [
      "비트코인 시세 카드, 코인 시가총액 순위 위젯."
    ],
    "licenseNote": "Check ToS (CoinGecko API 약관, 상업 이용·출처표시 조건 확인)",
    "phase": 3
  },
  {
    "no": 78,
    "id": "bok-ecos",
    "name": "한국은행 ECOS Open API",
    "category": "finance",
    "baseUrl": "https://ecos.bok.or.kr/api",
    "allowedHosts": [
      "ecos.bok.or.kr"
    ],
    "authType": "free_key",
    "license": "check_tos",
    "commercialSafe": false,
    "verifiedStatus": "ok",
    "verifiedAt": "2026-12-16",
    "sampleEndpoint": "https://ecos.bok.or.kr/api/StatisticSearch/TEST/json/kr/1/1/901Y009/M/202401/202401",
    "responseShape": "한국은행 경제통계(기준금리·환율·통화량·물가·국민계정) 시계열 조회.",
    "useCases": [
      "한국 경제 지표 카드(기준금리·환율·물가 추이 그래프)."
    ],
    "licenseNote": "공공데이터 (한국은행 이용약관·출처표시)",
    "keyEnv": "TOOL_KEY_BOK_ECOS",
    "phase": 3
  },
  {
    "no": 79,
    "id": "pokeapi",
    "name": "PokéAPI",
    "category": "play",
    "baseUrl": "https://pokeapi.co/api/v2",
    "allowedHosts": [
      "pokeapi.co"
    ],
    "authType": "none",
    "license": "check_tos",
    "commercialSafe": false,
    "verifiedStatus": "ok",
    "verifiedAt": "2026-12-16",
    "sampleEndpoint": "https://pokeapi.co/api/v2/pokemon/25",
    "responseShape": "포켓몬 도감(능력치·타입·기술·진화·이미지·지역) 데이터 전 세대 제공.",
    "useCases": [
      "포켓몬 도감 카드, '오늘의 포켓몬' 퀴즈."
    ],
    "licenseNote": "Check ToS (코드 오픈소스, 포켓몬 이름·이미지는 Nintendo/Game Freak 저작권 — 팬 프로젝트 용도)",
    "phase": 3
  },
  {
    "no": 80,
    "id": "scryfall",
    "name": "Scryfall API (매직: 더 개더링)",
    "category": "play",
    "baseUrl": "https://api.scryfall.com",
    "allowedHosts": [
      "api.scryfall.com"
    ],
    "authType": "none",
    "license": "check_tos",
    "commercialSafe": false,
    "verifiedStatus": "ok",
    "verifiedAt": "2026-12-16",
    "sampleEndpoint": "https://api.scryfall.com/cards/named?fuzzy=black+lotus",
    "responseShape": "매직: 더 개더링 카드 검색·랜덤 카드·가격·룰 텍스트·이미지(다국어 포함).",
    "useCases": [
      "'오늘의 MTG 카드' 카드, 랜덤 카드 뽑기."
    ],
    "licenseNote": "Check ToS / Wizards of the Coast Fan Content Policy (카드 이미지·텍스트 © WotC)",
    "phase": 3
  },
  {
    "no": 81,
    "id": "lichess",
    "name": "Lichess API",
    "category": "play",
    "baseUrl": "https://lichess.org/api",
    "allowedHosts": [
      "lichess.org"
    ],
    "authType": "none",
    "license": "check_tos",
    "commercialSafe": false,
    "verifiedStatus": "ok",
    "verifiedAt": "2026-12-16",
    "sampleEndpoint": "https://lichess.org/api/user/lichess",
    "responseShape": "체스 플레이어 프로필·전적·레이팅·게임 기록·오프닝·퍼즐 데이터 조회.",
    "useCases": [
      "체스 레이팅 카드, 퍼즐·오프닝 학습 위젯."
    ],
    "licenseNote": "Check ToS (Lichess 오픈소스·데이터 이용조건 확인)",
    "phase": 3
  },
  {
    "no": 82,
    "id": "chess-com",
    "name": "Chess.com Public Data API",
    "category": "play",
    "baseUrl": "https://api.chess.com/pub",
    "allowedHosts": [
      "api.chess.com"
    ],
    "authType": "none",
    "license": "check_tos",
    "commercialSafe": false,
    "verifiedStatus": "ok",
    "verifiedAt": "2026-12-16",
    "sampleEndpoint": "https://api.chess.com/pub/player/hikaru",
    "responseShape": "체스닷컴 플레이어 프로필·레이팅·월별 게임 기록·클럽·토너먼트 데이터(읽기 전용).",
    "useCases": [
      "친구 레이팅 비교 카드, 월별 전적 요약."
    ],
    "licenseNote": "Check ToS (Chess.com 데이터 이용 정책 확인)",
    "phase": 3
  },
  {
    "no": 83,
    "id": "open-trivia",
    "name": "Open Trivia Database (Open Trivia DB)",
    "category": "play",
    "baseUrl": "https://opentdb.com",
    "allowedHosts": [
      "opentdb.com"
    ],
    "authType": "none",
    "license": "by_sa",
    "commercialSafe": true,
    "verifiedStatus": "ok",
    "verifiedAt": "2026-12-16",
    "sampleEndpoint": "https://opentdb.com/api.php?amount=1",
    "responseShape": "카테고리·난이도·유형별 퀴즈 4,000여 문항(객관식/참거짓) JSON 제공.",
    "useCases": [
      "오늘의 상식 퀴즈 카드, 잡학 퀴즈 배틀."
    ],
    "licenseNote": "CC BY-SA 4.0 (문제 콘텐츠)",
    "phase": 2
  },
  {
    "no": 84,
    "id": "tvmaze",
    "name": "TVMaze API",
    "category": "play",
    "baseUrl": "https://api.tvmaze.com",
    "allowedHosts": [
      "api.tvmaze.com"
    ],
    "authType": "none",
    "license": "check_tos",
    "commercialSafe": false,
    "verifiedStatus": "ok",
    "verifiedAt": "2026-12-16",
    "sampleEndpoint": "https://api.tvmaze.com/shows?page=1",
    "responseShape": "TV 프로그램·배우·에피소드·방영 일정·시청률 데이터 검색.",
    "useCases": [
      "'오늘 방영되는 드라마' 캘린더 카드, 프로그램 정보 카드."
    ],
    "licenseNote": "Check ToS (TVmaze 데이터 라이선스·출처표시 조건 확인)",
    "phase": 3
  },
  {
    "no": 85,
    "id": "jikan",
    "name": "Jikan API (MyAnimeList 비공식)",
    "category": "play",
    "baseUrl": "https://api.jikan.moe/v4",
    "allowedHosts": [
      "api.jikan.moe"
    ],
    "authType": "none",
    "license": "check_tos",
    "commercialSafe": false,
    "verifiedStatus": "broken",
    "verifiedAt": "2026-12-16",
    "sampleEndpoint": null,
    "responseShape": "애니메이션·만화 정보·시즌 목록·랭킹·캐릭터 정보 조회.",
    "useCases": [
      "'이번 시즌 애니' 랭킹 카드, 애니 정보 카드."
    ],
    "licenseNote": "Check ToS (MyAnimeList 데이터 비공식 API, 콘텐츠 권리 MAL)",
    "phase": 3
  },
  {
    "no": 86,
    "id": "boardgamegeek",
    "name": "BoardGameGeek XML API2",
    "category": "play",
    "baseUrl": "https://boardgamegeek.com/xmlapi2",
    "allowedHosts": [
      "boardgamegeek.com"
    ],
    "authType": "free_key",
    "license": "check_tos",
    "commercialSafe": false,
    "verifiedStatus": "ok",
    "verifiedAt": "2026-12-16",
    "sampleEndpoint": "https://boardgamegeek.com/xmlapi2/thing?id=174430",
    "responseShape": "보드게임·확장판 정보(순위·평점·인원·플레이타임·카테고리) 조회(XML).",
    "useCases": [
      "주말 보드게임 추천 카드, 인원별 베스트 보드게임."
    ],
    "licenseNote": "Check ToS (BGG 데이터 이용약관 확인)",
    "notes": "무인증 401(Bearer 토큰 필요), 문서 페이지는 Cloudflare 403.",
    "phase": 3,
    "keyEnv": "TOOL_KEY_BOARDGAMEGEEK"
  },
  {
    "no": 87,
    "id": "hacker-news",
    "name": "Hacker News API (Firebase)",
    "category": "news",
    "baseUrl": "https://hacker-news.firebaseio.com/v0",
    "allowedHosts": [
      "hacker-news.firebaseio.com"
    ],
    "authType": "none",
    "license": "mit_bsd",
    "commercialSafe": false,
    "verifiedStatus": "ok",
    "verifiedAt": "2026-12-16",
    "sampleEndpoint": "https://hacker-news.firebaseio.com/v0/topstories.json",
    "responseShape": "Hacker News의 상위·신규·베스트 스토리 ID와 아이템(제목·점수·댓글) 조회.",
    "useCases": [
      "테크 뉴스 아침 브리핑 카드, 인기 글 TOP 5."
    ],
    "licenseNote": "MIT (API 문서·코드) / 게시글 권리는 작성자",
    "notes": "API 문서·코드는 MIT, 게시글 권리는 작성자 → commercialSafe=false.",
    "phase": 3
  },
  {
    "no": 88,
    "id": "hn-algolia",
    "name": "HN Algolia Search API",
    "category": "news",
    "baseUrl": "https://hn.algolia.com/api/v1",
    "allowedHosts": [
      "hn.algolia.com"
    ],
    "authType": "none",
    "license": "check_tos",
    "commercialSafe": false,
    "verifiedStatus": "ok",
    "verifiedAt": "2026-12-16",
    "sampleEndpoint": "https://hn.algolia.com/api/v1/search?query=openai&hitsPerPage=1",
    "responseShape": "Hacker News 글·댓글 전문 검색(기간·점수·태그 필터).",
    "useCases": [
      "특정 키워드(예: AI) HN 반응 모아보기 카드."
    ],
    "licenseNote": "Check ToS (Algolia 호스팅 HN 검색 API, 콘텐츠 권리는 작성자)",
    "phase": 3
  },
  {
    "no": 89,
    "id": "dev-to",
    "name": "DEV Community (Forem) API",
    "category": "news",
    "baseUrl": "https://dev.to/api",
    "allowedHosts": [
      "dev.to"
    ],
    "authType": "none",
    "license": "check_tos",
    "commercialSafe": false,
    "verifiedStatus": "ok",
    "verifiedAt": "2026-12-16",
    "sampleEndpoint": "https://dev.to/api/articles?per_page=1",
    "responseShape": "개발자 커뮤니티 글 목록·태그·인기 글·사용자 정보 조회.",
    "useCases": [
      "개발 아티클 트렌딩 카드, 태그별 기술 글 모음."
    ],
    "licenseNote": "게시글별 상이 (작성자가 고르는 라이선스), API는 Forem 약관",
    "phase": 3
  },
  {
    "no": 90,
    "id": "gdelt",
    "name": "GDELT DOC 2.0 API",
    "category": "news",
    "baseUrl": "https://api.gdeltproject.org/api/v2/doc",
    "allowedHosts": [
      "api.gdeltproject.org"
    ],
    "authType": "none",
    "license": "attribution",
    "commercialSafe": true,
    "verifiedStatus": "ok",
    "verifiedAt": "2026-12-16",
    "sampleEndpoint": "https://api.gdeltproject.org/api/v2/doc/doc?query=seoul&mode=artlist&maxrecords=1&format=json",
    "responseShape": "전 세계 뉴스·미디어의 이벤트·인물·감정 분석 데이터 및 기사 검색.",
    "useCases": [
      "주제별 세계 뉴스 톤 분석 카드, 국가별 이슈 히트맵."
    ],
    "licenseNote": "Check ToS (GDELT 데이터 CC BY 4.0 계열, 출처표시 조건 확인)",
    "phase": 2
  },
  {
    "no": 91,
    "id": "guardian",
    "name": "The Guardian Open Platform API",
    "category": "news",
    "baseUrl": "https://content.guardianapis.com",
    "allowedHosts": [
      "content.guardianapis.com"
    ],
    "authType": "free_key",
    "license": "noncommercial",
    "commercialSafe": false,
    "verifiedStatus": "ok",
    "verifiedAt": "2026-12-16",
    "sampleEndpoint": "https://content.guardianapis.com/search?api-key=test&page-size=1",
    "responseShape": "가디언 기사 검색·본문·섹션·태그·사진 메타데이터.",
    "useCases": [
      "가디언 기사 큐레이션 카드(비상업 범위에서), 섹션별 헤드라인."
    ],
    "licenseNote": "Non-commercial (무료 키는 비상업 조건, 상업 이용 별도 라이선스)",
    "keyEnv": "TOOL_KEY_GUARDIAN",
    "notes": "Developer 키는 비상업용. 상업 이용은 별도 계약."
  },
  {
    "no": 92,
    "id": "mastodon",
    "name": "Mastodon Public API",
    "category": "news",
    "baseUrl": "https://mastodon.social/api/v1",
    "allowedHosts": [
      "mastodon.social"
    ],
    "authType": "none",
    "license": "check_tos",
    "commercialSafe": false,
    "verifiedStatus": "ok",
    "verifiedAt": "2026-12-16",
    "sampleEndpoint": "https://mastodon.social/api/v1/timelines/tag/news?limit=1",
    "responseShape": "마스토돈 인스턴스의 해시태그 타임라인·인스턴스 정보·계정 정보 조회(공개 타임라인은 인스턴스 정책에 따라 인증 필요).",
    "useCases": [
      "연합우주(Fediverse) 해시태그별 공개 글 피드."
    ],
    "licenseNote": "게시글별 상이 (인스턴스·작성자 설정), 소프트웨어 AGPL",
    "phase": 3
  },
  {
    "no": 93,
    "id": "bluesky",
    "name": "Bluesky Public API (AT Protocol)",
    "category": "news",
    "baseUrl": "https://public.api.bsky.app/xrpc",
    "allowedHosts": [
      "public.api.bsky.app"
    ],
    "authType": "none",
    "license": "check_tos",
    "commercialSafe": false,
    "verifiedStatus": "ok",
    "verifiedAt": "2026-12-16",
    "sampleEndpoint": "https://public.api.bsky.app/xrpc/app.bsky.feed.getAuthorFeed?actor=bsky.app&limit=1",
    "responseShape": "Bluesky 공개 포스트·프로필·팔로우·피드 조회(XRPC).",
    "useCases": [
      "공개 포스트 피드 카드, 주제별 Bluesky 반응 모음."
    ],
    "licenseNote": "게시글별 상이 (작성자 소유), AT 프로토콜 표준",
    "phase": 3
  },
  {
    "no": 94,
    "id": "huggingface",
    "name": "Hugging Face Hub API",
    "category": "utility",
    "baseUrl": "https://huggingface.co/api",
    "allowedHosts": [
      "huggingface.co"
    ],
    "authType": "none",
    "license": "check_tos",
    "commercialSafe": false,
    "verifiedStatus": "ok",
    "verifiedAt": "2026-12-16",
    "sampleEndpoint": "https://huggingface.co/api/models?limit=1",
    "responseShape": "허깅페이스의 모델·데이터셋·스페이스 메타데이터·다운로드 URL 검색.",
    "useCases": [
      "오픈소스 AI 모델 카드(다운로드·라이선스 표시), 이번 주 인기 모델 순위."
    ],
    "licenseNote": "모델별 상이 (Apache 2.0 / MIT / Llama 라이선스 등 각 모델 카드 확인)",
    "phase": 3
  },
  {
    "no": 95,
    "id": "github",
    "name": "GitHub REST API",
    "category": "utility",
    "baseUrl": "https://api.github.com",
    "allowedHosts": [
      "api.github.com"
    ],
    "authType": "none",
    "license": "check_tos",
    "commercialSafe": false,
    "verifiedStatus": "ok",
    "verifiedAt": "2026-12-16",
    "sampleEndpoint": "https://api.github.com/repos/octocat/Hello-World",
    "responseShape": "저장소·이슈·PR·커밋·사용자·릴리스·트렌딩 정보 조회 및 쓰기.",
    "useCases": [
      "GitHub 트렌딩 저장소 카드, 내 저장소 이슈 알림."
    ],
    "licenseNote": "Check ToS (GitHub API 약관, 저장소별 코드 라이선스)",
    "phase": 3
  },
  {
    "no": 96,
    "id": "stack-exchange",
    "name": "Stack Exchange API",
    "category": "utility",
    "baseUrl": "https://api.stackexchange.com/2.3",
    "allowedHosts": [
      "api.stackexchange.com"
    ],
    "authType": "none",
    "license": "by_sa",
    "commercialSafe": true,
    "verifiedStatus": "ok",
    "verifiedAt": "2026-12-16",
    "sampleEndpoint": "https://api.stackexchange.com/2.3/questions?site=stackoverflow&pagesize=1",
    "responseShape": "Stack Overflow 등 Stack Exchange 사이트의 질문·답변·태그·사용자 정보 검색.",
    "useCases": [
      "에러 메시지 검색 → 베스트 답변 카드, 주간 인기 개발 질문."
    ],
    "licenseNote": "CC BY-SA (질문·답변 콘텐츠)",
    "phase": 2
  },
  {
    "no": 97,
    "id": "npm",
    "name": "npm Registry API",
    "category": "utility",
    "baseUrl": "https://registry.npmjs.org",
    "allowedHosts": [
      "registry.npmjs.org"
    ],
    "authType": "none",
    "license": "check_tos",
    "commercialSafe": false,
    "verifiedStatus": "ok",
    "verifiedAt": "2026-12-16",
    "sampleEndpoint": "https://registry.npmjs.org/react/latest",
    "responseShape": "npm 패키지 메타데이터·버전·의존성·다운로드 수 조회.",
    "useCases": [
      "라이브러리 비교 카드, 패키지 버전·라이선스 확인."
    ],
    "licenseNote": "패키지별 상이 (각 패키지 라이선스 필드)",
    "phase": 3
  },
  {
    "no": 98,
    "id": "pypi",
    "name": "PyPI JSON API",
    "category": "utility",
    "baseUrl": "https://pypi.org/pypi",
    "allowedHosts": [
      "pypi.org"
    ],
    "authType": "none",
    "license": "check_tos",
    "commercialSafe": false,
    "verifiedStatus": "ok",
    "verifiedAt": "2026-12-16",
    "sampleEndpoint": "https://pypi.org/pypi/requests/json",
    "responseShape": "Python 패키지의 최신 버전·릴리스 파일·의존성·분류·라이선스 정보 조회.",
    "useCases": [
      "Python 라이브러리 정보 카드, 버전 릴리스 타임라인."
    ],
    "licenseNote": "패키지별 상이 (메타데이터의 license 필드)",
    "phase": 3
  },
  {
    "no": 99,
    "id": "qr-server",
    "name": "QR Server API (goQR.me)",
    "category": "utility",
    "baseUrl": "https://api.qrserver.com/v1",
    "allowedHosts": [
      "api.qrserver.com"
    ],
    "authType": "none",
    "license": "check_tos",
    "commercialSafe": false,
    "verifiedStatus": "ok",
    "verifiedAt": "2026-12-16",
    "sampleEndpoint": "https://api.qrserver.com/v1/create-qr-code/?size=100x100&data=https://tiffin.club",
    "responseShape": "텍스트·URL·연락처 등을 QR 코드 이미지(PNG/SVG)로 생성.",
    "useCases": [
      "티핀 카드 공유용 QR 이미지 자동 생성."
    ],
    "licenseNote": "Check ToS (무료 API 이용조건 확인)",
    "phase": 3
  },
  {
    "no": 100,
    "id": "ipify",
    "name": "ipify API",
    "category": "utility",
    "baseUrl": "https://api.ipify.org",
    "allowedHosts": [
      "api.ipify.org"
    ],
    "authType": "none",
    "license": "check_tos",
    "commercialSafe": false,
    "verifiedStatus": "ok",
    "verifiedAt": "2026-12-16",
    "sampleEndpoint": "https://api.ipify.org?format=json",
    "responseShape": "호출한 클라이언트의 공인 IP 주소를 JSON/텍스트로 반환.",
    "useCases": [
      "간단한 네트워크 진단·IP 확인 위젯."
    ],
    "licenseNote": "Check ToS (무료 공개 서비스 이용약관 확인)",
    "phase": 3
  }
];
