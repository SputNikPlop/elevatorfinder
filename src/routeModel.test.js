import assert from "node:assert/strict";
import test from "node:test";
import { findElevatorMovement, findTransferMovement } from "./api/routeApi.js";
import { elevatorLookupLine, elevatorStops, lineLabel, routeTransfers, stopKey, subwayLine } from "./routeModel.js";
import { adjacentStations, directionNeighbor, directionTerminus } from "./subwayNetwork.js";
import { stationTripOptions } from "./stationTripModel.js";
import stationNames from "../server/seoulStationNames.js";

const leg = (route, ...stops) => ({
  route, stops, mode: "SUBWAY",
  start: { name: stops[0] }, end: { name: stops.at(-1) },
});

test("preserves named line keys without a blank or redundant 호선", () => {
  for (const name of ["신분당선", "경의중앙선", "수인분당선", "우이신설선", "김포골드라인", "서해선"]) {
    for (const route of [name, "수도권 전철 " + name]) {
      const line = subwayLine({ route });
      assert.equal(line, name);
      assert.equal(lineLabel(line, "ko"), name);
      assert.equal(elevatorLookupLine(line), "");
    }
  }
  assert.equal(subwayLine({ lane: [{ route: "지하철 9호선 급행" }] }), "9");
  assert.equal(subwayLine({ route: "경의·중앙선" }), "경의중앙선");
  assert.equal(lineLabel("신분당선", "en"), "Shinbundang Line");
  assert.equal(lineLabel("", "ko"), "지하철");
  assert.equal(lineLabel("2", "en"), "Line 2");
});

test("Gangnam to Gimpo Airport keeps the operator and Line 9 separate", async ({ mock }) => {
  const route = { legs: [leg("신분당선", "강남", "신논현"), leg("9호선", "신논현", "고속터미널", "김포공항")] };
  assert.deepEqual(elevatorStops(route).map(s => stopKey(s.name, s.line)), [
    "강남|신분당선", "신논현|신분당선", "신논현|9", "김포공항|9",
  ]);
  const [transfer] = routeTransfers(route);
  assert.equal(transfer.fromLine, "신분당선");
  assert.equal(transfer.toLine, "9");
  const calls = [];
  mock.method(globalThis, "fetch", async url => {
    calls.push(new URL(url, "https://example.test"));
    return Response.json({ status: "available", facilities: [{ line: "2" }] });
  });
  const elevators = await findElevatorMovement("강남", "신분당선");
  assert.equal(elevators.status, "unsupported");
  assert.deepEqual(elevators.facilities, []);
  assert.equal(calls[0].searchParams.get("line"), "");
  assert.equal((await findTransferMovement(transfer)).status, "unsupported");
  assert.equal(calls.length, 1);
});

test("station order covers numbered lines, branches and one-way loops", () => {
  for (const [station, labels] of Object.entries(stationNames)) {
    for (const line of Object.keys(labels)) {
      const neighbors = adjacentStations(station, line);
      assert.ok(neighbors.length, line + " " + station);
      for (const other of neighbors) assert.ok(stationNames[other]?.[line], other);
    }
  }
  assert.deepEqual(new Set(adjacentStations("성수", "2")), new Set(["뚝섬", "건대입구", "용답"]));
  assert.deepEqual(new Set(adjacentStations("신도림", "2")), new Set(["문래", "대림", "도림천"]));
  assert.deepEqual(new Set(adjacentStations("강동", "5")), new Set(["천호", "길동", "둔촌동"]));
  assert.deepEqual(adjacentStations("구산", "6"), ["응암"]);
  assert.deepEqual(adjacentStations("별내역", "8"), ["다산"]);
  assert.equal(directionTerminus("공덕", "5", "마포"), "방화");
  assert.equal(directionTerminus("공덕", "5", "애오개"), "");
  assert.equal(directionNeighbor("가락시장", "8", "암사"), "송파");
  assert.equal(directionNeighbor("사당", "2", "신도림"), "신도림");
});

test("the direct Line 5 option remains selectable when a faster transfer is offered", () => {
  const direct = { totalTime: 1461, legs: [leg("5호선", "종로3가", "을지로4가", "왕십리")] };
  const change = { totalTime: 1204, legs: [
    leg("3호선", "종로3가", "을지로3가"), leg("2호선", "을지로3가", "왕십리"),
  ] };
  const wrongStart = { totalTime: 900, legs: [leg("2호선", "을지로4가", "왕십리")] };
  assert.deepEqual(stationTripOptions([wrongStart, direct, change], "종로3가", "왕십리"), [change, direct]);
});
