# Nursing-room routes checked against station maps

The 10 rooms below originally had a location but no platform walkthrough. These checks use the [Seoul Metro station maps](https://www.seoulmetro.co.kr/kr/cyberStation.do?menuIdx=538), the [city's nursing-room directory](https://data.seoul.go.kr/dataList/OA-22737/A/1/datasetView.do), [elevator inventory](https://data.seoul.go.kr/dataList/OA-22740/A/1/datasetView.do) and [operating sections](https://data.seoul.go.kr/dataList/OA-15994/S/1/datasetView.do). The drawings and reports were compared on December 15, 2026.

## What a walkthrough means

A preview illustrates how the floors and landmarks connect. The walking lines, stairs, sidewalk edges and camera distances are schematic. Station maps do not establish the exact walking distance, the usable width of a passage, an accessible fare gate, the current condition of an elevator or the rider's position. Follow posted signs and ask staff to confirm access.

A shaft crossing a floor is insufficient evidence of a stop. Check for a door on the drawing, an explicit stop in the operating section or a matching endpoint on the inventory. The app keeps a room-floor view when it cannot connect the platform to the room. A confirmed outage on either selected elevator prevents playback of that route.

## Results

| Station and room | Preview | Evidence and limits |
| --- | --- | --- |
| [Wangsimni, Line 5](../public/station-maps/wangsimni-line5.jpg) | B5 → B4 → B1 | The two platforms have separate lifts to B4. The drawing shows the Exit 4 lift opening on B1. The room is inside the Line 5 office toward Exit 5. |
| [Cheonggu, Line 5](../public/station-maps/cheonggu-line5.jpg) | B4 → B3 → B1 | The first lift serves the Line 5 island but is registered under Line 6. The [Line 6 sheet](../public/station-maps/cheonggu-line6.jpg) shows the office on the Exit 3 side. The operating section of the second lift lists B3, B2 and B1. |
| [Ichon, Line 4](../public/station-maps/ichon-line4.jpg) | B2 → B1 | The map and the city room directory place the room beside the B1 office. The June file says 2F. |
| [Gangdong, Line 5](../public/station-maps/gangdong-line5.jpg) | B4 → B3 | The room symbol and the office are on B3. B2 is the parking level. |
| [Oksu, Line 3](../public/station-maps/oksu-line3.jpg) | 4F → 3F | The map shows elevated platforms and the room by the 3F gates. The city room record says F3. The June file says B3. The lift inventory calls the same pair of levels 3F and 2F. The preview flags the numbering difference. |
| [Hanam City Hall, Line 5](../public/station-maps/hanam-city-hall-line5.jpg) | B2 → B1 | The station drawing labels the platforms B2 and the office level B1. The lift inventory labels the platform lifts B3–B2. The preview uses the drawing and flags this difference. |
| [Bulgwang, Line 6](../public/station-maps/bulgwang-line6.jpg) | B4 → B2 | The drawing shows a landing on the B2 office side. The city and installation records use different platform signs. The preview leaves the car, door and equipment number unspecified. |
| [Taereung, Line 7](../public/station-maps/taereung-line7.jpg) | B4 → B3 | The [interchange view](../public/station-maps/taereung-line6.jpg) shows a B3 door on the shaft that continues to the street. The other B4 lift is not used for this room. Verify the B3 stop on the panel. |
| [Dongdaemun History & Culture Park, Line 5](../public/station-maps/ddp-line5.jpg) | B2 room floor only | The B5 platform and the B4 lift by Exits 6–7 are separated by stairs on the map. The transfer lift at the opposite end goes to the Line 4 platform. A separate [Line 4 room](../public/station-maps/ddp-line4.jpg) has a preview from its own platform. |
| [Express Bus Terminal, Line 7](../public/station-maps/express-line7.jpg) | B1 room floor only | The platform lifts reach B2. The [city's description of the new Exit 4 elevator](https://mediahub.seoul.go.kr/archives/2016717) does not list B1. The app offers the [Line 3 room](../public/station-maps/express-line3.jpg) as a separate destination. |

Opening an alternate room changes the starting line. It does not assert that there is a missing step-free connection between the two rooms.

## Reading the exits

The models include 206 numbered destinations across 25 stations. The app uses an elevator's reported section and exact exit number, pair of numbers or station-specific equipment match. Only the close-up hides other levels. An unavailable elevator is still visible for orientation but is left out of the suggestions. No report means availability is unknown.

- At [Seoul Station](../public/station-maps/seoul-line1.jpg), the inventory identifies street lifts at 2, 3, 4 and 12. The drawing also shows a lift at 1. Its symbol is marked as map-only. Exit 9-1 has its own escalator. Exit 15 points along a connection to the Airport Railroad.
- The [Ichon drawing](../public/station-maps/ichon-line4.jpg) directs riders toward the Gyeongui–Jungang Line concourse for Exit 4. The [Express Bus Terminal map](../public/station-maps/express-line3.jpg) places 8-1 and 8-2 on the Line 9 side. The diagram does not establish a step-free transfer between operators.
- [City Hall](../public/station-maps/cityhall-line2.jpg), [Hansung University](../public/station-maps/hansung-line4.jpg) and [Hanam City Hall](../public/station-maps/hanam-city-hall-line5.jpg) have a single lift between two exits. [Oksu](../public/station-maps/oksu-line3.jpg) has one on the 4–5 side in the installation records. The city's equipment detail also refers to 5–6. The app flags the discrepancy. Confirm the location and level on site.
- [Samseong](../public/station-maps/samseong-line2.jpg) marks 6 and 7 as temporarily closed. Check current access with station staff.
- [Taereung](../public/station-maps/taereung-line7.jpg) identifies the Line 7 lift by the platform sign in the installation list. The [city equipment data](https://data.seoul.go.kr/dataList/OA-22740/A/1/datasetView.do) locates the same B4–1F lift at Exit 2. The drawing shows intermediate doors at B3 and B1.
- The [Gangdong](../public/station-maps/gangdong-line5.jpg) and [Express Bus Terminal](../public/station-maps/express-line7.jpg) close-ups show different lower levels for the elevator and the stairs. Check the actual elevator panel for intermediate stops.

Escalator symbols identify equipment on the drawing. The model simplifies the number of flights, direction, canopy design and spacing. A stair or an escalator symbol does not establish that a wheelchair route is available.

## Maintaining the drawings

The original, unedited Seoul Metro JPGs in [public/station-maps](../public/station-maps) are opened on demand. Seoul Metro's [public download](https://www.data.go.kr/data/15004974/fileData.do) and [individual station pages](https://www.seoulmetro.co.kr/kr/cyberStation.do?menuIdx=538) are the sources. The additional station files correspond to these operator station IDs.

| Line | Station IDs |
| --- | --- |
| 3 | Bulgwang 0312, Oksu 0325, Express Bus Terminal 0329 |
| 4 | Ichon 0430 |
| 5 | DDP 2537, Cheonggu 2538, Wangsimni 2541, Gangdong 2549, Hanam City Hall 2565 |
| 6 | Bulgwang 2613, Cheonggu 2635, Taereung 2646 |
| 7 | Taereung 2719, Express Bus Terminal 2736 |

The [station plans](../src/stationPlans.js) and [additional room plans](../src/roomStationPlans.js) contain the relative geometry. The [walk definitions](../src/roomRoutes.js) identify which equipment and landings can be used. When changing a plan, check both the full station and the focused exit, then run the room and station tests. A platform preview needs continuous floor support for the traveler, including the segment between elevators.
