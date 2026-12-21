# Public beta technical audit checklist

Scope: maintenance and data reliability before the planned 31 December 2026 beta. This is a working checklist; automated checks do not constitute an on-site route inspection.

## Already completed in the repository

- [x] Server-side API keys, React station-to-station search, Korean and English search aliases, station maps, nursing-room inventory, and the 3D stroller walkthrough with 2× playback exist.
- [x] Direction selection avoids a door command when a station direction cannot be matched or door records conflict.
- [x] Existing unit and UI tests cover some direction, transfer, nursing-room, and missing-data cases.

## Needs improvement in this branch

- [x] Separate departure platform access from the train-door recommendation for the *next alighting station*.
- [x] Prevent a transfer corridor or conventional fast-exit record from being presented as a boarding-door recommendation.
- [x] Test direct, one-transfer, multi-transfer, opposite-direction, missing, and conflicting cases.
- [x] Run a structural audit of local station/elevator records. Identity, direction, floor accuracy and provenance still require source/field checks.
- [x] Review nursing-room, translation, asset, error-state, and tracked credential handling; record unresolved items in the data audit.
- [x] Run tests and production build. Production deployment comparison remains outstanding because this branch is intentionally not deployed.

## Requires further research

- [x] Review official catalog fields, authentication, stated cadence, terms and intended coverage; record integration status in a source inventory. Actual keyed responses and source accuracy still require checking.
- [ ] Resolve conflicts between official platform records, cached station data, and field reports for 사당, 신당, and 동대문역사문화공원.
- [ ] Check attribution and usage permission for every published map/photo source.

## Requires user review or approval

- [ ] Review draft privacy, data-credit, and navigation-limit text before publication.
- [ ] Approve any merge to `main` or production deployment. Do not force-push.
- [ ] Review proposed replacement of conflicting field observations if authoritative evidence becomes available.

## Requires on-site verification

- [ ] Confirm 사당 2→4 (reported 4-4), 신당 6 toward 청구 (reported 4-4), and both 동대문역사문화공원 4→2 and 4→5 routes (reported 7-1/B1 and 2-3/5-2).
- [ ] Walk departure entrance → gate → platform, each transfer corridor, and arrival platform → requested exit for selected beta routes.
- [ ] Photograph elevator signage, floor stops, direction, door marks, and fare-gate side with date and line.

Deferred: major UI redesign, new animation, AI comparisons, AR, Busan, and nursing rooms outside stations.
