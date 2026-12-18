# 엘리고 (Elego) project updates

This record catches up on work through December 18, 2026. Dates below follow the repository's commits; work discussed between commits is grouped with the closest update rather than assigned an invented date.

## September 2026 — first prototype

- Started the React subway elevator guide around the question: which train door puts a rider closest to the elevator?
- Added the first station and direction selection, platform position display, and project explanation.

## November 17–18 — navigation and accessibility data

- Expanded the app to place-to-place route search with Kakao, Seoul Metro elevator records, and optional KRIC transfer movement data. Private REST keys stay on the server; the Kakao JavaScript map key is restricted by its allowed domains.
- Added separate station elevator search, direction-aware platform locations, ground-level elevator options, operating status, and transfer guidance.
- Removed unverified ground-level map markers after they appeared to point to escalators. Only records identified as elevators are shown as elevators.
- Added Korean and English UI, station name suggestions, an installable web app, and a fictional route preview that works without live API keys.

## November 23 — station-to-station guide and phone access

- Added the station-to-station tab with the 혜화역 → 성수역 example, route steps, transfer information, platform locations, and ground-level elevator options.
- Added official Seoul Metro station-map images for 혜화, 동대문역사문화공원 Lines 4 and 2, and 성수, with a phone-friendly enlarged viewer.
- Prepared GitHub Pages for phone testing and documented its separate backend for private API calls. API keys remain outside the public repository.

## December 1–2 — live searches and station names

- Enabled live route, station, and elevator searches from the GitHub Pages build.
- Improved matching when a typed station name is shorter than the official name; for example, 성신여대역 can resolve to 성신여대입구역.
- Refreshed the offline cache and Pages entry so phones receive updated app versions.

## December 4 — simpler guide and saved places

- Put station-to-station first and moved its search results to a separate guide view. Added recent station trips for quick repeat searches.
- Shortened parts of the journey guide and hid street-level elevator lists during transfer steps.
- Added saved stations to the station elevator tab with a star beside the station name. Place favorites remain in the full-trip tab.
- Fixed the “Unknown line” label for 혜화 elevator records by using the published station-line reference when a station has one unambiguous line. Verified that the live site now returns Line 4 for 혜화.
- Published the current Site at [naeriljari-elevator.business-jinritv.chatgpt.site](https://naeriljari-elevator.business-jinritv.chatgpt.site/). The GitHub Pages version is at [chococappucino.github.io/elevatorfinder](https://chococappucino.github.io/elevatorfinder/).

## December 18 — Elego name and stroller preview

- Merged the 3D station and elevator guide and added contributor credits to the GitHub Pages app.
- Renamed the visible app and install label to Elego / 엘리고. The GitHub repository and Pages URL remain the same.
- Replaced the small 3D traveler with a person pushing a stroller in station and elevator previews.
- Added three tappable ride steps and made the train door and route instructions easier to scan.
- Reduced visual clutter in the 3D background and made station guide preview cards more compact.
- Added a 2× playback button to the stroller walkthrough; tapping it again returns to normal speed. Verified the control on the published site after the Pages deployment.
- The app passed 111 code tests, 18 interface tests, and a production build before publication.

## Research for the next session

- [Seoul Metro station maps](https://www.data.go.kr/data/15004974/fileData.do) show layouts, elevators, exits, transfer passages, and restrooms. They can support a more visual route guide, but exact sign arrows and walking distances are not available as structured data in the sources checked so far.
- Seoul's [nursing room API](https://data.seoul.go.kr/dataList/OA-22737/A/1/datasetView.do) includes floor, detailed location, gate side, stroller access, hours, and diaper-changing facilities; the app now has a nursing room search. Its [restroom API](https://data.seoul.go.kr/dataList/OA-22726/A/1/datasetView.do) includes floor, detailed location, gate side, and wheelchair access. Restrooms are not displayed yet.
- The [fare-gate dataset](https://data.seoul.go.kr/dataList/OA-13294/F/1/datasetView.do) counts elevator and accessible gates by station but does not identify which gate connects to a particular elevator. For 성신여대입구역, verify the correct gate and its approach against the station map and on-site evidence before adding a turn-by-turn instruction. The [Seongbuk local archive](https://archive.sb.go.kr/folder/123) has a photo of an accessible gate at that station.
- Step-free transfer corridors and the exact closest street elevator for every origin and destination remain unverified. Do not infer a complete accessible route from elevator presence alone.
