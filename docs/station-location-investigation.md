# Station elevator location investigation

Automated check on 2026-12-23 UTC. This checked the **record associations and printed fields**, not the physical positions of elevators. No station was marked physically verified. The local Seoul API key was used only to query the official feed; it is not in these files.

## Scope and results

- Checked all 242 stations in `metroDirectory.json`. The station inventory contains 868 elevator rows across 273 station-line combinations. Two entries have no direct lift rows: 도곡 and 자양. 자양 is an alias of the former 뚝섬유원지 inventory in the application.
- Compared the official `SeoulMetroFaciInfo` elevator rows with the saved inventory. There were 867 live rows in the comparison (including 자양), 769 matched to a unique saved equipment row, 98 unmatched live rows, and 99 unmatched saved rows. These counts are equipment matching results, not proof that the locations are wrong.
- Found 25 differing door readings across 17 station-line combinations where an equipment match was possible. The detailed list is in `station-live-comparison.csv`.
- Found 13 stored direction labels that do not identify an adjacent station on the stated line. The detailed list is in `station-elevator-audit.csv`. These include self-referential labels and a 청구 Line 6 record that names Line 5 neighbors.
- Found 18 live rows whose equipment **name** contains a different door number than the **installation position**. This is an internal discrepancy in the live response. The app had promoted the name number to the main location, which could create a wrong instruction. It now retains the installation-position number and marks the pair as conflicting.
- 도곡 has no direct saved lift rows and returned no EV rows in this live feed. Its room/map entry is not evidence of a lift. Neither feed is a complete physical survey.

## Why a user could see the wrong number

1. The published version may still use the earlier station-to-station logic. That logic showed a lift at the **current boarding station** as a place to stand on the train. The corrected local branch shows the **next alighting station's** platform lift location in the boarding instruction, using the arriving line and approach direction. The same location appears in the arrival card. This branch has not been published.
2. The official status feed sometimes disagrees with itself. For example, a 동대입구 row names `3-3` but places the lift at `3-1`. Previously the parser chose `3-3`. The saved installation inventory also says `3-1`. This shows a parser error; it does not establish the physical door without a station check.
3. Some source direction labels are inconsistent with the line graph. A wrong-line or self-referential label could be interpreted as a direction. The app now excludes such labels from direction-based recommendations while retaining the source text for review.
4. A live equipment row and the saved installation record can disagree even when the equipment match is unique. The trip guide now withholds a single recommended door unless both records agree. Disagreements and unmatched records require source or on-site resolution.

No evidence in this audit shows that the app deliberately chose a **random station**. The known errors are the use of the boarding station for an arrival recommendation and conflicting or misinterpreted source fields. A mistaken station/line mapping remains possible for an individual route and needs a trip-specific trace.

### 약수 → 고려대 clarification

The rider clarified that their dot-marked observation was at **고려대**, the arrival station. For this trip, `4-4` is the source-reported location of the **약수 Line 6 platform-access lift**; the source-reported arrival lift at 고려대 is `월곡 방면3-2`. The rider said the 고려대 lift was not at `4-4`. This does not establish whether the actual 고려대 location is `3-2`; the dot-marked position is not available in the project notes. The station-to-station trip screen now shows the next alighting station's platform elevator number while telling the rider which train to take. It no longer shows the departing station's platform elevator number or 3D preview. Ground-level entrance information remains for reaching the starting station. The mistaken 약수 dispute flag was removed.

The final arrival card now opens a 3D station layout at the reported platform lift when a mapped layout and street-lift exits exist. It shows the modeled street-lift exits for selection, without repeating the platform door number as another alighting instruction. This is a relative station layout, not a verified continuous corridor route. 고려대 has no mapped 3D layout, so the page retains its reported street-level elevator locations instead of fabricating a 3D route.

## How to repeat

Run `node scripts/auditStationLocations.mjs` for the saved inventory. With `SEOUL_API_KEY` configured locally, run `node scripts/auditLiveElevators.mjs` to refresh the official comparison. Both CSV files include a `physical_location_verified` column set to `no`; only dated, on-site evidence should change that.

Before publishing a door as physically checked, record the station, line, travel direction, equipment ID, floors served, train door marker, date, and a photo of the platform and elevator signs. The reported 사당, 신당, and 동대문역사문화공원 disagreements remain open for that check.
