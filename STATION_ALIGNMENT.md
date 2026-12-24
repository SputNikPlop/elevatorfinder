# Hyehwa station alignment

Live distance measures the straight-line distance to a [station reference point](https://k-raildex.com/stations/stn-hyehwa/). This point is unsuitable for lining up a platform, exit or lift. The current Three.js cutaway uses illustrative units. Its blue pin represents only the rider's last confirmed landmark.

## Preparing an OpenStructure model

- Keep the authoring project in OpenStructure's native .osb format. Model the B2 platforms and B1 concourse as distinct levels. Record units, local origin, true north and level elevations. Use the [station diagram](https://www.data.go.kr/data/15004974/fileData.do) for context only.
- Identify both landings of each lift separately. Match internal #1 to the Hansung Univ. side (7-4) and #2 to the Dongdaemun side (3-4). External #1 and #2 are on the exit 2 and 3 sides respectively. Check the [installation records](https://www.data.go.kr/data/15044261/fileData.do) against current signage.
- Record at least three non-collinear surveyed control points with local XYZ, WGS84 coordinates, source and uncertainty. Fit the horizontal transform and check it against independent points on each level. Verify orientation, units and platform sides after export.
- [OpenStructure](https://github.com/imSlicedBread/OpenStructure) supports a subset of IFC4. Check the exported geometry against the native project before converting to mobile meshes. Keep landmark identifiers separate if the exchange drops metadata.

## Indoor limits

Georeferencing a building does not locate a phone inside it. A future indoor provider needs independent floor evidence and uncertainty small enough to distinguish adjacent platforms. Until then, keep the phone estimate separate from the selected landmark. Never infer an elevator ride from elapsed time or a preview animation.
