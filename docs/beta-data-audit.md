# Public beta data and route audit

Checked against the repository and linked provider catalog pages in December 2026. A catalog description is evidence of an offered field, **not** a live response or a physically checked route. Do not place credentials in this document.

## Routing rules now used by Station to station

1. The departure station's direction-matched platform lift is shown as **platform access**. Its door is never converted into a boarding recommendation.
2. For each subway leg, a proposed boarding position comes from the elevator record on that leg's **next alighting station and arriving line**. Arrival direction is inferred from the previous stop. A transfer creates another leg and therefore another separate proposal.
3. A proposal appears only with a single direction-matched, in-service platform-door number. Multiple numbers, contradictory signs, closed lifts, corridor lifts and unknown direction produce no single recommended number. The current transit response has no train-set/car-layout identifier, so even a single proposal is labeled as unverified for that service.
4. Arriving platform, transfer corridor, departing platform and street exit remain distinct. A platform lift or a KRIC movement description is not proof of a continuous step-free route. The destination exit is a list of available recorded choices, not a calculated nearest exit.

## Provider inventory

| Source | Current use / next action | Fields and limits | Access / cadence / terms |
| --- | --- | --- | --- |
| [KRIC transferMovement](https://data.kric.go.kr/rips/M_01_02/detail.do?id=307&operation=transferMovement&service=vulnerableUserInfo) | Server integration for transfer descriptions. Retain as descriptive steps, not verified lift connections. | Takes incoming line, previous station, target line and next station codes; returns ordered movement text and start/end locations. No confirmed step-free flag in documented fields. | KRIC `serviceKey`, JSON/XML; attribution required. Update frequency and station completeness not specified on detail page. |
| [KRIC stationElevatorMovement](https://data.kric.go.kr/rips/M_01_02/detail.do?id=208&operation=stationElevatorMovement&service=vulnerableUserInfo) | Server integration for station movement descriptions. | Ordered movement text, path type and distance; no platform train-door field in documented output. | KRIC `serviceKey`, JSON/XML; attribution required. Freshness/coverage unknown. |
| [KRIC stinElevatorMovement](https://data.kric.go.kr/rips/M_01_02/detail.do?id=391&operation=stinElevatorMovement&service=trafficWeekInfo) | **Not integrated.** Compare responses with stationElevatorMovement before any replacement. | Similar documented movement fields; not evidence that the two services are equivalent. | KRIC `serviceKey`, JSON/XML; attribution required. Freshness/coverage unknown. |
| [Seoul Metro elevator installation CSV](https://www.data.go.kr/data/15044261/fileData.do) | Transcribed into `metroDirectory.json`; snapshot reference for IDs, line and floor pairs. | 2026-09-01 snapshot. Does not directly prove train direction or door for every lift; no live service state. | Free CSV, public portal lists unrestricted use; half-year update. Keep source credit. |
| [Seoul Metro convenience facility API](https://www.data.go.kr/data/15143841/openapi.do) | **Not integrated.** Candidate for comparing elevator inventory, toilets and nursing rooms. | Station/line/equipment location and operation fields. Catalog says lift/escalator fields every five minutes, toilets/nursing daily; exact response compatibility requires a keyed sample. | Public data portal `serviceKey`; free, listed unrestricted use. |
| [Seoul Metro accessibility API](https://www.data.go.kr/data/15143843/openapi.do) | **Not integrated.** Candidate cross-check for accessible facilities. | Nine categories including elevators and accessible toilets. Does not itself document a full step-free transfer path. | Public data portal `serviceKey`; free, listed unrestricted use; cadence varies by category. |
| [Seoul live lift/equipment status OA-15994](https://data.seoul.go.kr/dataList/OA-15994/A/1/datasetView.do) | Server integration `SeoulMetroFaciInfo`. Filter to elevators; an equipment status match is not a full-route guarantee. | Station code/name, lift name, operating section, installation position and status. Includes escalators, so type filtering matters. | Seoul API key; catalog currently says hourly and last data update 2026-12-07. Catalog entries have shown differing license text; confirm current reuse terms before beta. |
| [Seoul Metro fast-exit API](https://www.data.go.kr/data/15143840/openapi.do) | **Not integrated.** Research only. Never use unfiltered quick-exit numbers as elevator positions. | Catalog mentions stairs and elevators; would need equipment-type, direction, line, train layout and a matched equipment ID before any accessible recommendation. | Public data portal `serviceKey`; free, listed unrestricted use; updates as needed. |
| [Seoul nursing-room CSV](https://www.data.go.kr/data/15044264/fileData.do) | Transcribed into `metroDirectory.json`; 86 room rows. | 2026-06-16 snapshot with line, location, fare side, office passage and equipment. Hours and independent accessibility are not in this CSV. | Free CSV; listed unrestricted use; occasional one-off update. |
| [Seoul nursing-room API OA-22737](https://data.seoul.go.kr/dataList/OA-22737/A/1/datasetView.do) | Used to cross-check three room floors; no live integration. Candidate to reconcile all rooms. | Includes station code, floor, gate side, stroller access and hours among many fields. Some fields may be blank; fetch and compare keyed results before filling gaps. | Seoul API key; page lists frequent update and unrestricted use. |
| [KRIC stationDairyRoom](https://data.kric.go.kr/rips/M_01_02/detail.do?id=188&operation=stationDairyRoom&service=convenientInfo) | **Not integrated.** Candidate for room hours, floor and equipment; compare provenance with Seoul Metro first. | Documented location, floor, opening hours and equipment. Fare-gate side not listed on detail page. | KRIC `serviceKey`, JSON/XML; attribution required. Freshness/coverage unknown. |
| [Seoul Metro station maps](https://www.data.go.kr/data/15004974/fileData.do) | Published JPG reference maps and source for selected schematic plans. | 2026-08-31 maps may differ after construction. A diagram alone does not prove a traversable or operating route. | Free JPG; portal lists unrestricted use. Preserve credits and originals. |

The provider pages do not establish live API availability with this project's private keys. Integration testing must use server-side credentials and must not print request URLs containing keys.

## Local snapshot checks

`metroDirectory.json` currently has 242 station entries, 868 lift rows and 86 room rows. An automated shape check found no duplicate `station|line|equipment ID` keys, blank lift lines, blank equipment IDs, blank floor-pair fields or obviously malformed door tokens in the checked pattern. This does **not** prove that equipment IDs match the operator, that every door label is valid for the train type, or that the floor sequence is correct. Station codes are not stored in this snapshot; the server looks them up from provider APIs at request time. An explicit confidence/provenance field and classification for every record remain future data work.

The room data covers subway stations only. A missing fare-side value remains unknown; it must not be displayed as outside the gates. Hyehwa's room is a map-only lead, separate from the 86 operator-list rows. Opening hours and stroller access must be checked against a current source before display. External building nursing rooms are deferred.

## Reported station conflicts awaiting field and source checks

| Station / journey | Current source record | User observation | Status / next evidence |
| --- | --- | --- | --- |
| 사당 2→4 | Cached Line 2 `방배 방면4-4`; Line 4 `총신대입구 방면9-2`. Existing direction selector rejects the Line 2 방배 sign for travel toward 낙성대. | `4-4` reported for a transfer. | **Conflicting / unverified.** The earlier mix-up can result from using a departure or wrong-direction door as boarding guidance. Need incoming direction, equipment ID, lift floor stops and photos of each transfer stage. Do not overwrite Line 4 with 4-4. |
| 신당 Line 6 toward 청구 | Cached Line 6 `청구 방면5-3, 동묘앞 방면4-2`. | `4-4` reported. | **Conflicting / unverified.** Check current official facility API, equipment ID, sign and direction on site. No automatic substitution. |
| 동대문역사문화공원 4→2 | Cached Line 4 `동대문 방면4-4`, B3↔B1; Line 2 lift records are separate. A live example has a competing Line 4 `6-1` sign that existing scoped correction presents toward 충무로. | `7-1` and B1 concourse reported. | **Partially verified only as record categories.** Identify exact incoming direction and equipment ID; compare live record, map and photos. Never treat this lift alone as a complete 4→2 transfer. |
| 동대문역사문화공원 4→5 | Cached Line 5 has a separate transfer-passage record and B4↔B1 concourse lift. | Corridor near `2-3 / 5-2` reported. | **Unverified.** Trace each floor and lift stage with KRIC transfer path, official map and on-site photographs. A 4-platform-to-B1 lift does not establish access to the Line 5 platform. |

## Reference assets and maintenance findings

- `public/station-maps` contains operator JPGs; `public/briefings` contains derived preview WebPs. The existing `stationPlans` test checks that mapped file names exist. No original field photos were removed.
- The largest station map, `oksu-line3.jpg`, is about 6 MB; `hanam-city-hall-line5.jpg` is about 3.4 MB. They open on demand, but should be optimized only after comparing legibility on a phone and checking reuse/attribution terms.
- A tracked-file name scan found `.env.example` only; no tracked `.env.local` or obvious credential filename. This is a narrow check, not a credential history audit.
- Current route/elevator requests are made through the server. The static GitHub Pages site depends on its separately deployed backend for live search. API failure and no-data states are distinct in the client.
- GitHub Actions reports a successful Pages publish run for `main` at `dc93b83`. This audit branch has not been deployed. The live page could not be loaded for a visual comparison during this audit, so mobile rendering and live backend behavior remain release checks.

## Beta release and field checklist

- [ ] Reconcile the three reported station conflicts with dated official records and site photographs.
- [ ] Verify a direct trip in both directions, one 2→4 and one 4→5 transfer, a two-transfer route, and an arrival with multiple exit lifts. Record every gate, lift ID, floor, door and sign.
- [ ] Test a closed lift and a provider outage without private keys in logs.
- [ ] Confirm API rate limits, allowed reuse, attribution text and current catalog/actual response cadence.
- [ ] Compare the 86 room rows against a current OA-22737 response, including gate side, floor, opening hours and stroller access.
- [ ] Check phone display, original map legibility and 3D playback speed in the release build.
- [ ] Obtain user review of the draft privacy and safety text; only then consider publication.
- [ ] Merge and deploy only after explicit approval.

Deferred backlog: station-level provenance schema; matched train-set layouts; full-room refresh; external nursing rooms; redesign, AR, Busan and new 3D animation.
