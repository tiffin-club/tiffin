# Tiffin open APIs 100 — docs, catalog, and Phase 1A tools

This folder holds the research and the machine-readable catalog of 100 keyless/free open APIs tiffin can read, and
the spec for wiring them into `app-shell/src/make/tools.ts`. The Phase 1A implementation lives on branch
`feat/open-apis-100-phase-1a`.

| File | What it is |
|---|---|
| `spec.md` | The design spec: counts, catalog schema, `tools.ts` guard architecture, Phase 1A/1B/2/3 split, license policy, decisions (2026-12-18). |
| `catalog.json` | The 100-item catalog (`schemaVersion 1.0.0`, `catalogVersion 2026-12-16`): id, category, baseUrl, allowedHosts, authType, license, commercialSafe, verifiedStatus, sampleEndpoint, responseShape, useCases, phase. `app-shell/src/make/catalog.ts` is generated from this file. |
| `apis-100.csv` | The 2026-12-16 survey sheet as CSV (one row per API). |
| `apis-100.md` | The 2026-12-16 survey summary as Markdown. |

## Counts (denominator 100)

| Metric | Value |
|---|---:|
| Total APIs | 100 |
| No key (`authType = none`) | 82 |
| Free API key (`free_key`) | 18 |
| Phase 1A (no key + CC0/PD + verified ok) | **26** |
| Phase 1B (no key + code-side license filter) | 1 (Openverse) |
| Phase 2 (conditions: attribution / share-alike / free key) | 19 |
| Phase 3 (terms review, sequential) | 49 |
| Excluded (non-commercial only) | 5 |
| `commercialSafe = true` | 45 |

## What this PR implements

### 1. Phase 1A — 26 / 26 tools, live in `TOOLS`

Each is keyless, CC0/PD, verified ok, and built through the same guard (`guardedGet`): https only, exact
`allowedHosts`, no private hosts, no redirects, GET only, fixed `accept` + `User-Agent`, timeout 5–6 s, 64 KB cap,
edge cache TTL by category, 800-char sanitized summary, error → `null` (never throws).

| Category | Tool id (catalog №) | Endpoint used by the tool | q is |
|---|---|---|---|
| art | `met-collection` (1) | `/public/collection/v1.1/search` then `/objects/{id}` | title / artist / subject |
| art | `artic` (2) | `/api/v1/artworks/search` | title / artist / subject |
| art | `cleveland-art` (3) | `/api/artworks/?q=` | title / artist / subject |
| art | `rijksmuseum` (4) | `/search/collection?title=` (Linked Art search; object records are >100 KB) | title / subject |
| space | `nasa-cmr` (11) | `/search/collections.json?keyword=` | topic |
| space | `jpl-horizons` (12) | `/api/horizons.api` `COMMAND`, `OBJ_DATA=YES`, `MAKE_EPHEM=NO` (text) | body name or id |
| space | `jpl-sbdb` (13) | `/sbdb.api?sstr=&phys-par=1` | asteroid/comet name or number |
| space | `nasa-exoplanet` (14) | `/TAP/sync` (TAP SQL, term sanitized to `[A-Za-z0-9 .-]`) | planet or star name |
| space | `usgs-earthquake` (15) | `/fdsnws/event/1/query` GeoJSON `minmagnitude` | minimum magnitude number |
| space | `usgs-epqs` (16) | `/v1/json?x=&y=` | `"lat,lon"` |
| space | `noaa-nws` (17) | `/points/{lat},{lon}` then the returned `/gridpoints/…/forecast` | `"lat,lon"` (US) |
| space | `noaa-coops` (18) | `/api/prod/datagetter` water_level `date=latest` | 7-digit station id |
| science | `openalex` (20) | `/works?search=` | research topic |
| science | `crossref` (21) | `/works?query=` | title / author / topic |
| science | `arxiv` (22) | `/api/query?search_query=all:` (Atom XML parsed as text, no DTD) | topic / title |
| science | `pubmed` (24) | `esearch.fcgi` then `esummary.fcgi` | condition / term |
| science | `rcsb-pdb` (26) | `/rest/v1/core/entry/{4-char id}` | 4-character PDB id |
| science | `pubchem` (29) | `/rest/pug/compound/name/{name}/property/…/JSON` (name is one URL-encoded path segment) | compound name |
| books | `open-library` (31) | `/search.json?q=` | title / author / subject |
| books | `wikidata` (35) | `/w/api.php?action=wbsearchentities` | name |
| media | `musicbrainz` (51) | `/ws/2/artist/?query=` | artist name |
| life | `openfda` (64) | `/drug/label.json?search=openfda.brand_name:"…"` | drug name |
| life | `clinicaltrials` (65) | `/api/v2/studies?query.term=` with `fields=` (3 records fit in 64 KB) | condition / term |
| life | `rxnorm` (66) | `/REST/rxcui.json?name=` then `/rxcui/{id}/properties.json` | drug name |
| finance | `us-treasury` (75) | `/v2/accounting/od/avg_interest_rates` (filter by `security_desc`, or `latest`) | security type or `latest` |
| finance | `sec-edgar` (76) | `/api/xbrl/companyconcept/CIK{10-digit}/{tag}.json` (tag defaults to `Revenues`) | `"CIK tag"` |

Deferred, honestly: **Phase 1B Openverse (55)** is not in this PR (next PR: code-side `license in {cc0, pdm}`
filter). Phase 2 (19) and Phase 3 (49) have no readers; the 5 non-commercial APIs (Open-Meteo, Harvard, iTunes,
WHO GHO, Guardian) are catalog data only and never enter `TOOLS`. No tool is stubbed.

### 2. Weather: Open-Meteo → MET Norway (and OpenStreetMap Nominatim)

Open-Meteo's free API is non-commercial (`license: noncommercial`, catalog №40), so it is removed from the running
code:

- `src/weather/weather.ts` reads **MET Norway Locationforecast 2.0 (`complete`)** at
  `https://api.met.no/weatherapi/locationforecast/2.0/complete?lat=&lon=` with
  `User-Agent: tiffin.club weather (+https://tiffin.club)` (MET Norway asks for an identifying User-Agent).
  Temperatures are converted to °C/°F and wind from m/s to km/h or mph in code; `apparent_air_temperature`,
  `ultraviolet_index_clear_sky`, `probability_of_precipitation` and `next_6_hours` high/low are read where MET
  gives them. Sunrise/sunset come from the standard NOAA solar calculation (matches MET's Sunrise API within a
  minute); local hours come from the tzdb `zone.tab` country→zone table in `src/weather/tz.ts` (`Intl` applies
  daylight saving).
- Geocoding (weather place search, the weather tool's place, and the travel tiffin's `placeNamed`) moves from
  Open-Meteo's geocoder to **OpenStreetMap Nominatim** (`https://nominatim.openstreetmap.org/search` and
  `/reverse`), the same geocoder `cityOf` already used; ODbL attribution is shown and answers are cached in code
  (`cf` 24 h for search, 7 d for reverse; one request per page load). The Open-Meteo forecast source in
  `src/make/maker.ts` (travel tiffins) also switches to MET Norway Locationforecast.
- Attribution (required by MET Norway CC BY 4.0 / NLOD and OSM ODbL) is shown on the weather page's back
  (`Weather data from MET Norway (CC BY 4.0 / NLOD) · Place names © OpenStreetMap contributors (ODbL)`) and in the
  `weather` tool's reading text; `weather` is the one legacy tool outside the 100 catalog (key stays `weather`,
  backed by catalog item №41 `met-norway`).

### Notes and deviations

- **Met search**: `/public/collection/v1/search` was retired 2026-10-01 (410 Gone); `met-collection` uses
  `/public/collection/v1.1/search?q=&limit=3` (same host), then fetches the first object.
- **Size cap**: the default and hard cap for catalog tools is 64 KB. The legacy `weather` tool sets its own cap to
  160 KB because MET Norway's `complete` forecast is 60–100 KB for a 9-day series.
- **MusicBrainz** occasionally answers 503 (server busy); by design the guard does not retry and the reading is
  simply absent. It answered again on the next try.
- **Catalog field name**: the lens now asks tools for `{ "tool", "q" }` (spec §4.4/§8-2); `place` is no longer
  accepted.
- **Policy**: `POLICY = { commercialOnly: true, allowRateLimited: false, allowNonCommercial: false }`; a catalog
  item with a reader is in `TOOLS` only if it passes `allowedBy(t, POLICY)`. Openverse's future `licenseFilter`
  is the only path for a `check_tos` item to pass `commercialOnly`.
- **ODbL (`by_sa`)**: Nominatim is ODbL; attribution is shown, and the share-alike question flagged in spec §8-7
  remains a Phase 2 legal-review item before relying on Nominatim data beyond place names on the weather page.
