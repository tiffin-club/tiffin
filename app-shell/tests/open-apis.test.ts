import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { CATALOG, CATALOG_META, type CatalogItem } from '../src/make/catalog.js';
import {
  allowedBy, buildToolsPrompt, executeTool, guardedGet, MAX_BYTES, POLICY, READERS, readJson, simpleTool, TOOLS, UA, visibleTools,
} from '../src/make/tools.js';
import { privateHost } from '../src/safety/hosts.js';

const PHASE_1A = CATALOG.filter((i) => i.phase === 1 && i.id !== 'openverse');

describe('the 100-API catalog and the registry built from it', () => {
  it('has 100 items with unique ids and the counts the spec fixed', () => {
    expect(CATALOG).toHaveLength(100);
    expect(new Set(CATALOG.map((i) => i.id)).size).toBe(100);
    expect(CATALOG.filter((i) => i.phase === 1)).toHaveLength(27);
    expect(CATALOG.filter((i) => i.phase === 2)).toHaveLength(19);
    expect(CATALOG.filter((i) => i.phase === 3)).toHaveLength(49);
    expect(CATALOG.filter((i) => i.phase === undefined)).toHaveLength(5);
    expect(PHASE_1A).toHaveLength(26);
    expect(CATALOG.filter((i) => i.authType === 'none')).toHaveLength(82);
    expect(CATALOG.filter((i) => i.authType === 'free_key')).toHaveLength(18);
    expect(CATALOG.filter((i) => i.commercialSafe)).toHaveLength(45);
    expect(CATALOG.filter((i) => i.license === 'noncommercial').every((i) => !i.commercialSafe && i.phase === undefined)).toBe(true);
    expect(CATALOG_META.schemaVersion).toBe('1.0.0');
  });

  it('keeps every item well-formed: enums, base host allowed, keyEnv on free keys, lowercase hosts', () => {
    const cats = new Set(['art', 'space', 'science', 'books', 'earth', 'media', 'life', 'finance', 'play', 'news', 'utility']);
    const licenses = new Set(['cc0_pd', 'mit_bsd', 'noncommercial', 'attribution', 'by_sa', 'check_tos']);
    const statuses = new Set(['ok', 'rate_limited', 'broken', 'untested']);
    for (const i of CATALOG) {
      expect(cats.has(i.category), i.id).toBe(true);
      expect(licenses.has(i.license), i.id).toBe(true);
      expect(statuses.has(i.verifiedStatus), i.id).toBe(true);
      expect(i.allowedHosts.length, i.id).toBeGreaterThan(0);
      expect(i.allowedHosts.every((h) => h === h.toLowerCase() && !h.includes('*')), i.id).toBe(true);
      expect(i.allowedHosts, i.id).toContain(new URL(i.baseUrl).hostname);
      if (i.authType === 'free_key') expect(i.keyEnv, i.id).toBeTruthy();
      expect(i.verifiedAt, i.id).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    }
  });

  it('puts in TOOLS exactly the 26 Phase 1A APIs and the MET Norway weather tool — nothing unimplemented or non-commercial', () => {
    const ids = Object.keys(TOOLS).sort();
    expect(ids).toContain('weather');
    for (const i of PHASE_1A) expect(ids, i.id).toContain(i.id);
    expect(ids).toHaveLength(PHASE_1A.length + 1);
    // 1B Openverse, every Phase 2/3 and non-commercial API stay data only.
    for (const id of ['openverse', 'gbif', 'open-meteo', 'harvard-art', 'itunes-search', 'who-gho', 'guardian', 'semantic-scholar']) expect(TOOLS[id]).toBeUndefined();
    expect(TOOLS.weather).toMatchObject({ license: 'attribution', commercialSafe: true, verifiedStatus: 'ok' });
    expect(TOOLS.weather!.allowedHosts).toEqual(['api.met.no', 'nominatim.openstreetmap.org']);
    // Every id with a reader is in TOOLS, and there is no reader without catalog data (bar weather).
    expect(Object.keys(READERS).sort()).toEqual([...PHASE_1A.map((i) => i.id)].sort());
  });

  it('shows all of TOOLS to the lens by name, and filters by policy', () => {
    const prompt = buildToolsPrompt();
    for (const t of Object.values(TOOLS)) expect(prompt).toContain(`${t.id} (${t.about})`);
    expect(visibleTools(POLICY)).toHaveLength(Object.keys(TOOLS).length);
    // A non-commercial or unverified tool is hidden and refused without a policy that allows it.
    const commercial = TOOLS.weather!;
    const fake = { ...commercial, id: 'fake-nc', license: 'noncommercial' as const, commercialSafe: false };
    expect(allowedBy(fake, POLICY)).toBe(false);
    expect(allowedBy(fake, { ...POLICY, commercialOnly: false, allowNonCommercial: true })).toBe(true);
    expect(allowedBy(fake, { ...POLICY, commercialOnly: false, allowNonCommercial: false })).toBe(false);
    const rl = { ...commercial, id: 'fake-rl', verifiedStatus: 'rate_limited' as const };
    expect(allowedBy(rl, POLICY)).toBe(false);
    expect(allowedBy(rl, { ...POLICY, allowRateLimited: true })).toBe(true);
    // A code-side license filter (Openverse) is the only way a check_tos item could pass commercialOnly.
    const ov = { ...commercial, id: 'fake-ov', license: 'check_tos' as const, commercialSafe: false, licenseFilter: 'license in {cc0, pdm}' };
    expect(allowedBy(ov, POLICY)).toBe(true);
  });
});

describe('the guard on what a tool request may reach', () => {
  const base = CATALOG.find((i) => i.id === 'openalex')!;
  const probe = (over: Partial<CatalogItem> = {}, url: (q: string) => string | null = (q) => `https://api.example.org/x?q=${encodeURIComponent(q)}`) => simpleTool({
    ...base, ...over, id: 'probe', baseUrl: 'https://api.example.org', allowedHosts: ['api.example.org'],
    about: 'probe', url, summarize: (b) => (typeof (b as { ok?: unknown })?.ok === 'string' ? String((b as { ok: string }).ok) : null),
  });
  const asked = (body: unknown = { ok: 'fine' }, status = 200): { get: (u: RequestInfo | URL, init?: RequestInit) => Promise<Response>; seen: { url: string; init?: RequestInit }[] } => {
    const seen: { url: string; init?: RequestInit }[] = [];
    return { seen, get: async (u, init) => { seen.push({ url: String(u), init }); return Response.json(body, { status }); } };
  };

  it('asks only https on an allowed, public host, with GET, a manual redirect that is refused, the fixed UA and an edge cache TTL', async () => {
    const { get, seen } = asked();
    const r = await probe().read('hi', { get });
    expect(r).toMatchObject({ tool: 'probe', text: 'fine', host: 'api.example.org' });
    const init = seen[0]!.init!;
    expect(init.method).toBe('GET');
    expect(init.redirect).toBe('manual');
    expect(init.redirect).not.toBe('error'); // Cloudflare Workers (workerd) throws on redirect: 'error'
    expect(init.headers).toMatchObject({ accept: 'application/json', 'user-agent': UA });
    expect((init as { cf?: unknown }).cf).toEqual({ cacheEverything: true, cacheTtlByStatus: { '200-299': 86_400, '400-599': 0 } });
    expect(init.signal).toBeInstanceOf(AbortSignal);
  });

  it('refuses any host not in allowedHosts, and private hosts even if listed', async () => {
    for (const url of ['https://evil.example/x', 'https://api.example.org.evil.example/x', 'http://api.example.org/x', 'https://user:pass@api.example.org/x', 'https://api.example.org:8443/x']) {
      const { get, seen } = asked();
      expect(await guardedGet(probe(), url, { get }), url).toBeNull();
      expect(seen, url).toHaveLength(0);
    }
    for (const host of ['127.0.0.1', 'localhost', '169.254.169.254', '10.0.0.1', '192.168.1.1', 'x.internal', '[::1]']) {
      expect(privateHost(host), host).toBe(true);
      const { get, seen } = asked();
      expect(await guardedGet(probe({ allowedHosts: [host] }), `https://${host}/x`, { get }), host).toBeNull();
      expect(seen, host).toHaveLength(0);
    }
    expect(privateHost('api.example.org')).toBe(false);
  });

  it('puts q only in the query string: something that looks like an address stays a search term', async () => {
    const { get, seen } = asked();
    await probe().read('https://evil.example/x?y=1', { get });
    expect(new URL(seen[0]!.url).hostname).toBe('api.example.org');
    expect(new URL(seen[0]!.url).searchParams.get('q')).toBe('https://evil.example/x?y=1');
  });

  it('treats a refusal, a 302 redirect, a redirect that throws, a network error, HTML, a big body, and a timeout as no answer', async () => {
    for (const status of [403, 429, 500, 503]) expect(await guardedGet(probe(), 'https://api.example.org/x', { get: asked({ ok: 'x' }, status).get })).toBeNull();
    // workerd returns a 302 under redirect: 'manual' rather than throwing: guardedGet refuses it and never follows.
    const moved = async () => new Response(null, { status: 302, headers: { location: 'https://evil.example/next' } });
    expect(await guardedGet(probe(), 'https://api.example.org/x', { get: moved })).toBeNull();
    expect(await probe().read('hi', { get: moved })).toBeNull();
    expect(await guardedGet(probe(), 'https://api.example.org/x', { get: async () => { throw new TypeError('redirect'); } })).toBeNull();
    expect(await probe().read('hi', { get: async () => new Response('<html>no</html>', { status: 200, headers: { 'content-type': 'text/html' } }) })).toBeNull();
    expect(await guardedGet(probe(), 'https://api.example.org/x', { get: async () => new Response('{"ok":"x"}', { headers: { 'content-type': 'application/json', 'content-length': String(MAX_BYTES + 1) } }) })).toBeNull();
    // A stream with no content-length over the cap is cut off.
    const huge = new Response(JSON.stringify({ ok: 'x'.repeat(MAX_BYTES + 10) }), { headers: { 'content-type': 'application/json' } });
    expect(await readJson(huge, MAX_BYTES)).toBeNull();
    // An unknown tool or an empty q is nothing, and a registered tool never gets past the tool's own policy check.
    expect(await executeTool({ tool: 'not-a-tool', q: 'hi' })).toBeNull();
    expect(await executeTool({ tool: 'weather', q: '   ' })).toBeNull();
    expect(await executeTool({ tool: 'openverse', q: 'cat' })).toBeNull();
  });

  it('never asks fetch for redirect: error — workerd accepts only follow or manual', () => {
    const SRC = new URL('../src/', import.meta.url).pathname;
    const files = (dir: string): string[] => readdirSync(dir).flatMap((f) => { const p = join(dir, f); return statSync(p).isDirectory() ? files(p) : /\.[cm]?[jt]sx?$/.test(f) ? [p] : []; });
    const offenders = files(SRC).filter((p) => /redirect\s*:\s*['"]error['"]/.test(readFileSync(p, 'utf8')));
    expect(offenders).toEqual([]);
  });
});

/* --- The 26 Phase 1A readers: each one, with a response of the shape its API gives. --- */

const ROUTES: { id: string; q: string; routes: [RegExp, unknown][]; expect: string }[] = [
  { id: 'met-collection', q: 'sunflowers', routes: [[/\/v1\.1\/search\?/, { total: 179, objectIDs: [436524] }], [/\/objects\/436524$/, { title: 'Sunflowers', artistDisplayName: 'Vincent van Gogh', objectDate: '1889', medium: 'Oil on canvas', isPublicDomain: true }]], expect: 'The Met: 179 works match "sunflowers". Top: Sunflowers, by Vincent van Gogh, 1889, Oil on canvas, public domain (object 436524)' },
  { id: 'artic', q: 'sunflowers', routes: [[/api\.artic\.edu\/api\/v1\/artworks\/search\?/, { pagination: { total: 133668 }, data: [{ title: 'Sunflowers', artist_display: 'Georges Lemmen\nBelgian, 1865-1916', date_display: 'August 20, 1895', is_public_domain: true }] }]], expect: 'Art Institute of Chicago: 133668 works match "sunflowers". Sunflowers, by Georges Lemmen, August 20, 1895, public domain' },
  { id: 'cleveland-art', q: 'sunflowers', routes: [[/openaccess-api\.clevelandart\.org\/api\/artworks\/\?/, { info: { total: 31 }, data: [{ title: 'Dying Sunflowers', creators: [{ description: 'Charles Burchfield (American, 1893–1967)' }], creation_date: '1916', type: 'Drawing' }] }]], expect: 'Cleveland Museum of Art: 31 works match "sunflowers". Dying Sunflowers, by Charles Burchfield (American, 1893–1967), 1916, Drawing' },
  { id: 'rijksmuseum', q: 'rembrandt', routes: [[/data\.rijksmuseum\.nl\/search\/collection\?/, { partOf: { totalItems: 1469 }, orderedItems: [{ id: 'https://id.rijksmuseum.nl/200106038', type: 'HumanMadeObject' }] }]], expect: 'Rijksmuseum: 1469 objects match "rembrandt"; first ids 200106038' },
  { id: 'nasa-cmr', q: 'climate', routes: [[/cmr\.earthdata\.nasa\.gov\/search\/collections\.json\?/, { feed: { entry: [{ title: 'COAPEC climate dataset', data_center: 'SCIOPS', time_start: '2020-01-01T00:00:00.000Z' }] } }]], expect: 'NASA Earthdata CMR: top datasets for "climate": COAPEC climate dataset, SCIOPS, 2020' },
  { id: 'jpl-horizons', q: '499', routes: [[/ssd\.jpl\.nasa\.gov\/api\/horizons\.api\?/, " Revised: June 02, 2025                 Mars                            499 / 4\n Vol. mean radius (km) = 3389.92+-0.04\n Mass x10^23 (kg)      =    6.4171\n Mean temperature (K)  =  210\n Mean sidereal orb per =    1.88081578 y\n"]], expect: "JPL Horizons: Mars (499); mean radius 3389.92 km; mass 6.4171e23 kg; mean temperature 210 K; orbital period 1.88081578 y" },
  { id: 'jpl-sbdb', q: '433', routes: [[/ssd-api\.jpl\.nasa\.gov\/sbdb\.api\?/, { object: { fullname: '433 Eros (A898 PA)', orbit_class: { name: 'Amor' }, neo: true, pha: false }, orbit: { elements: [{ name: 'a', value: '1.46' }, { name: 'e', value: '0.223' }, { name: 'i', value: '10.8' }, { name: 'q', value: '1.13' }] }, phys_par: [{ name: 'diameter', value: '16.84' }, { name: 'H', value: '10.40' }] }]], expect: '433 Eros (A898 PA) (Amor class, near-Earth): a=1.46 au; e=0.223; i=10.8°; q=1.13 au; diameter 16.84 km; H=10.40' },
  { id: 'nasa-exoplanet', q: 'kepler-14', routes: [[/exoplanetarchive\.ipac\.caltech\.edu\/TAP\/sync\?/, [{ pl_name: 'Kepler-14 b', hostname: 'Kepler-14', pl_rade: null, pl_bmasse: null, pl_orbper: 6.7901211029, discoverymethod: 'Transit', disc_year: 2011 }]]], expect: 'NASA Exoplanet Archive: 1 matches for "kepler-14". Kepler-14 b, orbit 6.79 d, Transit 2011' },
  { id: 'usgs-earthquake', q: '4.5', routes: [[/earthquake\.usgs\.gov\/fdsnws\/event\/1\/query\?/, { features: [{ properties: { mag: 4.7, place: 'southern Mid-Atlantic Ridge', time: 1797759855524 } }] }]], expect: 'USGS latest earthquakes at or above M4.5: M4.7 southern Mid-Atlantic Ridge 2026-12-20 09:44 UTC' },
  { id: 'usgs-epqs', q: '40,-100', routes: [[/epqs\.nationalmap\.gov\/v1\/json\?/, { value: 2259.055783129678 }]], expect: 'Elevation at 40, -100: 2259 ft (689 m) — USGS National Map' },
  { id: 'noaa-nws', q: '39.7456,-97.0892', routes: [[/api\.weather\.gov\/points\/39\.7456,-97\.0892$/, { properties: { forecast: 'https://api.weather.gov/gridpoints/TOP/32,81/forecast', relativeLocation: { properties: { city: 'Linn', state: 'KS' } } } }], [/api\.weather\.gov\/gridpoints\/TOP\/32,81\/forecast$/, { properties: { periods: [{ name: 'Today', temperature: 45, temperatureUnit: 'F', shortForecast: 'Sunny', windSpeed: '10 mph' }] } }]], expect: 'NWS Linn, KS: Today, 45°F, Sunny, wind 10 mph' },
  { id: 'noaa-coops', q: '9414290', routes: [[/api\.tidesandcurrents\.noaa\.gov\/api\/prod\/datagetter\?/, { metadata: { id: '9414290', name: 'San Francisco' }, data: [{ t: '2026-12-20 11:06', v: '1.361' }] }]], expect: 'NOAA tide gauge San Francisco (9414290): water level 1.361 m MLLW at 2026-12-20 11:06 GMT' },
  { id: 'openalex', q: 'transformer', routes: [[/api\.openalex\.org\/works\?/, { meta: { count: 1695583 }, results: [{ display_name: 'Transformer in Transformer', publication_year: 2021, cited_by_count: 1415 }] }]], expect: 'OpenAlex: 1695583 works match "transformer". Transformer in Transformer, 2021, 1415 citations' },
  { id: 'crossref', q: 'transformer', routes: [[/api\.crossref\.org\/works\?/, { message: { 'total-results': 112441, items: [{ title: ['Transformer ratings and transformer life'], author: [{ family: 'Simonson' }], issued: { 'date-parts': [[1998]] }, 'is-referenced-by-count': 2 }] } }]], expect: 'Crossref: 112441 works match "transformer". Transformer ratings and transformer life, Simonson, 1998, 2 citations' },
  { id: 'arxiv', q: 'electron', routes: [[/export\.arxiv\.org\/api\/query\?/, '<?xml version="1.0"?><feed><opensearch:totalResults>190724</opensearch:totalResults><entry><title>The electronic structure of cuprates</title><published>2000-11-15T16:19:15Z</published></entry></feed>']], expect: 'arXiv: 190724 papers match "electron". The electronic structure of cuprates, 2000-11-15' },
  { id: 'pubmed', q: 'cancer', routes: [[/eutils\.ncbi\.nlm\.nih\.gov\/entrez\/eutils\/esearch\.fcgi\?/, { esearchresult: { count: '5770352', idlist: ['29860986'] } }], [/eutils\.ncbi\.nlm\.nih\.gov\/entrez\/eutils\/esummary\.fcgi\?/, { result: { uids: ['29860986'], '29860986': { title: 'A cancer study', source: 'Trends Cancer', pubdate: '2018 Jun' } } }]], expect: 'PubMed: 5770352 articles match "cancer". A cancer study, Trends Cancer, 2018 Jun' },
  { id: 'rcsb-pdb', q: '1crn', routes: [[/data\.rcsb\.org\/rest\/v1\/core\/entry\/1CRN$/, { rcsb_id: '1CRN', struct: { title: 'WATER STRUCTURE OF A HYDROPHOBIC PROTEIN' }, exptl: [{ method: 'X-RAY DIFFRACTION' }], rcsb_entry_info: { resolution_combined: [1.5], polymer_entity_count: 1 }, rcsb_accession_info: { initial_release_date: '1981-07-28T00:00:00.000+00:00' } }]], expect: 'PDB 1CRN: WATER STRUCTURE OF A HYDROPHOBIC PROTEIN — X-RAY DIFFRACTION; 1.5 Å resolution; 1 polymer entities; released 1981-07-28' },
  { id: 'pubchem', q: 'caffeine', routes: [[/pubchem\.ncbi\.nlm\.nih\.gov\/rest\/pug\/compound\/name\/caffeine\/property\//, { PropertyTable: { Properties: [{ CID: 2519, MolecularFormula: 'C8H10N4O2', MolecularWeight: '194.19', XLogP: -0.1, HBondDonorCount: 0, HBondAcceptorCount: 6 }] } }]], expect: 'PubChem CID 2519: C8H10N4O2, MW 194.19, XLogP -0.1, H-bond donors 0, acceptors 6' },
  { id: 'open-library', q: 'lord of the rings', routes: [[/openlibrary\.org\/search\.json\?/, { numFound: 1132, docs: [{ title: 'The Lord of the Rings', author_name: ['J.R.R. Tolkien'], first_publish_year: 1954 }] }]], expect: 'Open Library: 1132 books match "lord of the rings". The Lord of the Rings, J.R.R. Tolkien, 1954' },
  { id: 'wikidata', q: 'seoul', routes: [[/www\.wikidata\.org\/w\/api\.php\?/, { search: [{ id: 'Q8684', label: 'Seoul', description: 'capital and largest city of South Korea' }] }]], expect: 'Wikidata matches for "seoul": Q8684 Seoul, capital and largest city of South Korea' },
  { id: 'musicbrainz', q: 'radiohead', routes: [[/musicbrainz\.org\/ws\/2\/artist\/\?/, { count: 31, artists: [{ name: 'Radiohead', type: 'Group', country: 'GB', 'life-span': { begin: '1985' } }] }]], expect: 'MusicBrainz: 31 artists match "radiohead". Radiohead, Group, GB, since 1985' },
  { id: 'openfda', q: 'advil', routes: [[/api\.fda\.gov\/drug\/label\.json\?/, { meta: { results: { total: 39 } }, results: [{ openfda: { brand_name: ['Advil'], generic_name: ['IBUPROFEN'], manufacturer_name: ['Haleon'] }, indications_and_usage: ['temporarily relieves minor aches and pains'] }] }]], expect: 'openFDA drug label (39 match) for "advil": Advil — generic IBUPROFEN — Haleon. Uses: temporarily relieves minor aches and pains' },
  { id: 'clinicaltrials', q: 'diabetes', routes: [[/clinicaltrials\.gov\/api\/v2\/studies\?/, { studies: [{ protocolSection: { identificationModule: { nctId: 'NCT03039933', briefTitle: 'Diabetes study' }, statusModule: { overallStatus: 'COMPLETED', startDateStruct: { date: '2016-08' } }, conditionsModule: { conditions: ['Type1diabetes'] }, designModule: { phases: ['NA'], enrollmentInfo: { count: 43 } } } }] }]], expect: 'ClinicalTrials.gov: 1 studies for "diabetes". NCT03039933: Diabetes study, COMPLETED, Type1diabetes, 43 enrolled, from 2016-08' },
  { id: 'rxnorm', q: 'lipitor', routes: [[/rxnav\.nlm\.nih\.gov\/REST\/rxcui\.json\?/, { idGroup: { rxnormId: ['153165'] } }], [/rxnav\.nlm\.nih\.gov\/REST\/rxcui\/153165\/properties\.json$/, { properties: { name: 'Lipitor', tty: 'BN' } }]], expect: 'RxNorm: "lipitor" → RxCUI 153165 (Lipitor, BN)' },
  { id: 'us-treasury', q: 'Treasury Bills', routes: [[/api\.fiscaldata\.treasury\.gov\/services\/api\/fiscal_service\/v2\/accounting\/od\/avg_interest_rates\?/, { data: [{ record_date: '2026-11-30', security_desc: 'Treasury Bills', avg_interest_rate_amt: '4.101' }] }]], expect: 'US Treasury average interest rates (2026-11-30, Treasury Bills): Treasury Bills 4.101%' },
  { id: 'sec-edgar', q: '0000320193 Revenues', routes: [[/data\.sec\.gov\/api\/xbrl\/companyconcept\/CIK0000320193\/us-gaap\/Revenues\.json$/, { entityName: 'Apple Inc.', tag: 'Revenues', label: 'Revenues', units: { USD: [{ end: '2025-09-27', val: 416200000000, fy: 2025, fp: 'FY', form: '10-K', filed: '2025-10-31' }] } }]], expect: 'Apple Inc. — Revenues (Revenues): $416.2bn for 10-K FY2025 ended 2025-09-27' },
];

describe('the 26 Phase 1A readers', () => {
  for (const row of ROUTES) {
    it(`${row.id} reads its API and returns a short fact (host in allowedHosts only)`, async () => {
      const tool = TOOLS[row.id]!;
      expect(tool).toBeTruthy();
      const seen: string[] = [];
      const get = async (u: RequestInfo | URL): Promise<Response> => {
        const url = String(u);
        seen.push(url);
        const host = new URL(url).hostname;
        expect(tool.allowedHosts).toContain(host);
        expect(url.startsWith('https://')).toBe(true);
        const hit = row.routes.find(([re]) => re.test(url));
        if (!hit) return new Response('nope', { status: 404 });
        const body = hit[1];
        return typeof body === 'string' ? new Response(body, { headers: { 'content-type': url.includes('arxiv') ? 'application/atom+xml' : 'text/plain' } }) : Response.json(body);
      };
      const r = await executeTool({ tool: row.id, q: row.q }, { get });
      expect(r, row.id).not.toBeNull();
      expect(r!.text, row.id).toBe(row.expect);
      expect(r!.host, row.id).toBe(tool.allowedHosts[0]);
      expect(seen.length, row.id).toBeGreaterThan(0);
      expect(r!.readAt, row.id).toBeTypeOf('number');
    });
  }

  it('returns null cleanly (never throws) when an API answers 500, junk, or an error body', async () => {
    for (const id of Object.keys(READERS)) {
      expect(await executeTool({ tool: id, q: 'x' }, { get: async () => new Response('{"error":"no"}', { status: 500, headers: { 'content-type': 'application/json' } }) }), id).toBeNull();
      expect(await executeTool({ tool: id, q: '' }, { get: async () => { throw new Error('offline'); } }), id).toBeNull();
    }
    // id-specific refusals: a bad point, a bad PDB id, a bad station id, a bad CIK, an empty SQL term.
    expect(await executeTool({ tool: 'usgs-epqs', q: 'nowhere' }, { get: async () => Response.json({}) })).toBeNull();
    expect(await executeTool({ tool: 'rcsb-pdb', q: 'not-an-id' }, { get: async () => Response.json({}) })).toBeNull();
    expect(await executeTool({ tool: 'noaa-coops', q: 'abc' }, { get: async () => Response.json({}) })).toBeNull();
    expect(await executeTool({ tool: 'sec-edgar', q: 'apple' }, { get: async () => Response.json({}) })).toBeNull();
    expect(await executeTool({ tool: 'usgs-epqs', q: '40,-100' }, { get: async () => Response.json({}) })).toBeNull();
    expect(await executeTool({ tool: 'nasa-exoplanet', q: "'; drop table ps; --" }, { get: async () => Response.json([]) })).toBeNull();
  });
});
