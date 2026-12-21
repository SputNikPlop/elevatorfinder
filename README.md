# 🚇 Elego | 엘리고

> Find the best subway car and door to get you closer to the elevator.

Elego is an accessibility-focused subway tool that helps riders figure out **where to board the train before arriving at their destination**.

Instead of getting off the train and walking the length of the platform looking for an elevator, Elego helps you choose the train car and door that puts you closer to it.

## 💛 Why I Built This

Navigating the subway with a stroller completely changed the way I use public transportation.

A transfer or exit that takes only a few minutes using the stairs can become much more complicated when you're traveling with a baby, stroller, wheelchair, luggage, or anything else that makes stairs difficult.

The elevator exists — but knowing **where it is before you get off the train** can make the trip much easier.

That's the idea behind Elego.

## ✨ What It Does

Search for a station or a trip between two places, and Elego shows:

- 🚇 Platform elevator positions by line and travel direction, including train-door labels such as `6-3`
- ↕️ Elevator operating status and ground-level exit names
- 🔄 Transfer-station guidance for the arriving and departing lines when a route changes lines
- 📝 A station-to-station guide with 3D previews for boarding, transfers and arrival. Open the stop list on the 혜화역 → 성수역 example to explore any intermediate station.
- 🍼 A nursing-room search by English or Korean station name, subway line and fare-gate side, with a 3D waypoint for each listing
- ⭐ Favorite destinations and stations, plus recent station-to-station trips

The goal is simple:

**Board smarter → get off closer → spend less time searching for the elevator.**

## 🧪 Current Prototype

Elego is a React webapp focused on the **Seoul subway system**. It uses Kakao for place and transit searches and Seoul Metro's elevator records for station equipment. A clearly labeled fictional route preview is available without API keys.

For the dated progress record and what remains to verify, see [PROJECT_UPDATES.md](PROJECT_UPDATES.md).

For the current beta routing rules, official source inventory, reported station conflicts and field-check plan, see [the beta data audit](docs/beta-data-audit.md). Public privacy and navigation copy is being prepared for owner review.

### Route and elevator guidance

**Station to station** starts with the quickest matching subway itinerary. Use the route selector to compare alternatives, including direct trains. The incoming stop and the next stop determine which platform sign to show. The same rule applies in **Route search**. Each step separates platform, concourse, transfer corridor and street elevators.

- For 혜화 → 성수, check the Line 4 arrival at 동대문역사문화공원 and the Line 2 arrival at 성수. The illustrated ride and the arrival card should agree on 4-4 at 성수 when the current records support it.
- For 성신여대입구 → 여의도, the Line 5 concourse lift between Exits 6 and 7 serves B1–B4. The separate platform lift serves B1–B5. At 여의도, both directions list 6-4. The incoming stop determines which side to display.
- For 종로3가 → 왕십리, select the direct Line 5 option if available. The transfer passage lists two directions. A passage sign never generates a boarding instruction.
- For 사당 → 신도림, a single sign toward 방배 cannot confirm travel toward 낙성대. The app keeps candidate locations visible. Conflicting numbers and service interruptions suppress automatic door instructions.
- For 강남 → 김포공항, the Shinbundang and Line 9 legs keep their own labels and availability. A station on multiple lines can have data for some lines only.

[Seoul Metro’s network map](https://www.seoulmetro.co.kr/kr/cyberStation.do?menuIdx=538) and the [city’s English route map](https://english.seoul.go.kr/wp-content/uploads/2025/09/route-map.pdf) inform the stop order and branch connections in [subwayNetwork.js](src/subwayNetwork.js). The stop order is for interpreting signs. Kakao supplies the actual train itineraries. Direction corrections are scoped to individual lines and stations. Single-line station names, alternate names and parenthetical subtitles are normalized for lookup.

The app handles gaps in Seoul Metro’s data separately from unrecognized searches and service errors. Live records take precedence over the older installation list. A 3D ride can inherit a newer door when the line, equipment, floor pair and direction agree. If the records cannot be reconciled, confirm the sign at the station. A door position does not prove that every connecting path is step-free.

### Interactive station maps

Open **Station to station** and choose **Show station guide**, or search in **Station elevators**. **Explore in 3D** opens the station model where available. Tap a line, exit or purple nursing-room pin, or choose the waypoint from the list. The list includes markers hidden when labels would overlap. Use the floor selector to see one level at a time. Drag to rotate, pinch to zoom, or use the arrow and +/− keys with the canvas focused.

The 25 station models cover 37 line platforms and 206 numbered destinations. Tap a number on the map or swipe the **Exits** row to find it. Green numbers with arrows indicate a listed elevator. Select a number to see its landing, then use **Show the whole station** to return. The picker also lists shared lifts between exits.

**Find a street elevator** shows other listed options at that station. It excludes exits marked closed on the map and elevators with matched outage reports. A symbol marked **Elevator on map only** has no matching equipment record in the app. Check posted signs and current service. Some exit numbers lead to another operator's concourse, where the guided preview ends.

**Nursing rooms** searches 86 listings at 80 stations. Tap **3D waypoint** or choose the purple room pin on a station or trip map. The traveler follows the green line, steps inside the elevator, rides up or down, and walks to the purple door. Use the platform selector when available, pause or step through the preview, or tap **Show room** to skip to the entrance. Rotating and zooming keep the walk playing. Reduced-motion mode starts paused.

The app previews the walk from the platform for 84 listings. Twenty use station models and 64 use example layouts based on the listed floors and landmarks. At Wangsimni and Cheonggu the traveler changes elevators. At DDP on Line 5 and Express Bus Terminal on Line 7, the room-floor view offers another listed room at the station. See [how the ten routes were checked](docs/station-room-routes.md) for floor discrepancies and missing connections.

Hyehwa's B1 room symbol remains a separate map-only lead. A matched outage suppresses the affected ride. The diagrams cannot confirm step-free access, live elevator availability or the rider's indoor position. Other stations with recorded elevator floor pairs use the individual ride illustration. The original JPG opens separately, including on phones without WebGL.

- The relative positions in [stationPlans.js](src/stationPlans.js) are transcribed from [Seoul Metro station diagrams](https://www.data.go.kr/data/15004974/fileData.do). These cutaways are schematic and cover selected lines at interchanges. Consult the original drawing, current signs and staff before relying on an exit.
- [Elevator installation records](https://www.data.go.kr/data/15044261/fileData.do) supply line, equipment ID, signs and levels. The diagrams alone cannot confirm service. An ambiguous direction stays selectable instead of recommending a door.
- [Elevator operating sections](https://data.seoul.go.kr/dataList/OA-15994/S/1/datasetView.do) name additional platform stops in [roomRoutes.js](src/roomRoutes.js). A floor between two listed endpoints is never assumed to be a stop. The Line 7 inventory uses [Jayang's former name, Ttukseom Resort](https://mediahub.seoul.go.kr/archives/2011260).
- [Nursing-room records](https://www.data.go.kr/data/15044264/fileData.do) supply the description, fare side and changing-table count. Three floor labels in the June 16, 2026 snapshot are corrected using the [city room directory](https://data.seoul.go.kr/dataList/OA-22737/A/1/datasetView.do) and matching station maps.

Run `npm test` to check room lookups, trip directions, original map files, waypoint labels, model framing and other app behavior. Run `npm run build` to create the production site.

### 2026-11-18 update

- Made station cards easier to scan, with separate platform direction, train position, and operating status.
- Moved ground-level exit elevators out of the platform list so exit names appear once.
- Removed unverified map coordinates after two markers appeared to point to escalators. Ground-level exits now come only from records identified as elevators.
- Added a visible transfer-station label to route choices and numbered guidance for the arriving and departing platforms.
- Added optional KRIC transfer-movement lookup. When a verified connecting path is unavailable, the app states that the step-free connection is unconfirmed.

### 2026-11-23 update

- Added a **Station to station** tab, prefilled with 혜화역 → 성수역. It shows the subway stops, platform elevator positions, transfer, and all reported street-level elevators at the stations on the route.
- Added the first four [official Seoul Metro station maps](https://www.data.go.kr/data/15004974/fileData.do) for 혜화, 동대문역사문화공원 (Lines 4 and 2), and 성수. Larger previews open a full-screen viewer with zoom controls on phones.
- Added illustrated elevator sign cues for boarding, transferring, and exiting. These are visual hints, not photos of the signs at those stations.
- Removed the street-level entrance picker. Each elevator option now shows its location, floors served, and whether it is in service, out of service, or unconfirmed. Records marked for repair or inspection count as out of service.
- Exact walking paths and the closest exit cannot be inferred from the current elevator records. The guide labels these gaps instead of guessing. Detailed step-free transfer instructions appear only when the optional KRIC data is configured and available.
- Tested the layout at phone width and confirmed the local Wi-Fi address responds. The phone and computer must be on the same Wi-Fi while the local server is running.

> ⚠️ Elevator locations, platform layouts, construction, and accessibility conditions can change. Always follow current station signage and staff guidance when traveling.

## 🛠️ Built With

- React
- Three.js
- Vite
- JavaScript
- CSS
- LocalStorage for saved stations

## 🚀 Run It Locally

### 1. Clone the repository

```bash
git clone https://github.com/chococappucino/elevatorfinder.git
cd elevatorfinder
```

### 2. Install dependencies

Using pnpm:

```bash
pnpm install
```

### 3. Start the development server

```bash
pnpm dev
```

Vite will provide a local URL where you can open the app in your browser.

To preview the page on a phone on the same Wi-Fi, run `pnpm dev --host 0.0.0.0`, then open the Network URL printed by Vite on the phone. The computer and development server must stay running.

### Install the web app

Run `pnpm build` and then `pnpm preview` to test installation and offline access on localhost. Use an HTTPS deployment to test on a phone.

- In Chrome on Android or Chrome and Edge on desktop, use **Install app** when it appears or open the browser’s install option.
- On iPhone, open the app in Safari and choose **Share → Add to Home Screen**. Turn on **Open as Web App** if shown, then tap **Add**.

After an online visit has prepared the app for offline use, the main entry and shared `app.html` page can reopen to show favorites and the fictional demo. The optional 3D engine and original station drawings load on demand. Live route searches, maps, and elevator status require a connection.

## 🌐 GitHub Pages

The repository includes a GitHub Actions workflow that builds the app for `https://chococappucino.github.io/elevatorfinder/`. Enable **Settings → Pages → Build and deployment → Source: GitHub Actions** once in GitHub. Pushes to `main` then publish the site automatically.

GitHub Pages serves static files and cannot run the private API code in `server/`. The GitHub Actions workflow builds the frontend with `VITE_API_BASE_URL` pointing to the separate public backend, which allows requests from `https://chococappucino.github.io`. Live route, station, and elevator searches use that backend. The fictional route demo remains available without a search. The standalone API must also be updated for the latest station aliases and data-availability badges. Include the shared parsing modules imported from `src/` when packaging the backend.

Keep Kakao REST, Seoul, and optional KRIC keys in the backend's private settings. The Kakao JavaScript map key is browser-visible by design; restrict it to the GitHub Pages domain in Kakao Developers.

## 📁 Project Structure

```text
elevatorfinder/
├── src/
│   ├── api/
│   │   ├── kakaoMaps.js
│   │   └── routeApi.js
│   ├── navigationMain.jsx
│   ├── StationSearch.jsx
│   ├── StationTrip.jsx
│   ├── TransferCard.jsx
│   └── navigation.css
├── server/
│   ├── api.js
│   ├── kakaoRoutes.js
│   └── seoulElevators.js
├── SETUP.md
├── index.html
├── package.json
└── pnpm-lock.yaml
```

## 🔌 API Integration

Use [SETUP.md](SETUP.md) and [.env.example](.env.example) to configure keys locally. `.env.local` is ignored by Git and must stay private. Kakao's JavaScript map key is exposed to the browser, so restrict its allowed domains. Kakao REST, Seoul, and optional KRIC keys are read by the local server.

**Never commit a private API key directly to the public repository.**

For production use, requests requiring private credentials should be handled through a secure backend or serverless function rather than exposing the key in client-side JavaScript.

## 🗺️ Roadmap

Future ideas for Elego include:

- More Seoul subway stations
- Verified elevator locations
- Verify ground-level elevator coordinates against the named facilities
- Verify step-free transfer corridors across more stations
- Accessible route planning
- Community reporting for outdated information
- Expansion beyond Seoul and Korea

## ♿ Who It's For

Elego is being designed with accessibility and convenience in mind, especially for:

- 👶 Parents with strollers
- ♿ Wheelchair users
- 🧳 Travelers with luggage
- 👵 Older passengers
- 🩼 Riders with temporary mobility limitations
- 💛 Anyone who prefers or needs an elevator

## 🤝 Contributing

Elego is still in its early stages.

If you find incorrect station information, have accessibility data to contribute, or want to help improve the project, feel free to open an Issue or Pull Request.

### Contributors

- [chococappucino](https://github.com/chococappucino) — project creator
- [imSlicedBread](https://github.com/imSlicedBread)
- [SputNikPlop](https://github.com/SputNikPlop)

### Interface languages

Elego remembers the selected language, then falls back to the browser’s supported language or Korean. English suggestions include independently matched station and tollgate labels alongside the Korean names. The station lookup accepts English station names through these suggestions. Addresses, directions, and place names without a matching English label appear as supplied by their providers.

English station names are from [Seoul Metro’s multilingual station-name data](https://data.seoul.go.kr/dataList/OA-2751/F/1/datasetView.do), November 1, 2024, licensed under [KOGL Type 1](https://www.kogl.or.kr/info/licenseType1.do). The app retains the English primary names and associates them with Korean station names and lines.

Tollgate labels are romanized from the [Korea Expressway Corporation toll office directory](https://www.data.go.kr/data/15085270/fileData.do) and matched by name and municipality. The [road operator’s directory](https://www.ksroad.co.kr/page/company/overview.php) supplies Uiwang.

To add a language, copy `src/i18n/ko.js` into a catalog named for the new locale. Translate each message, keeping its key and named placeholders such as `{station}`. For phrases that change with quantity, provide the appropriate `Intl.PluralRules` forms and an `other` form. Register the catalog and the language’s native name in `src/i18n/messages.js`, then run `npm test` and check the language in the demo.

## 🌏 The Bigger Idea

This project started with one simple problem:

**"Where should I get on the train so I'm closest to the elevator when I get off?"**

The long-term goal is to make that answer easy to find — first in Korea, and eventually anywhere public transportation can be made a little easier to navigate.

---

Made with 💛 for easier, more accessible journeys.
