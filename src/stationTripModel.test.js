import assert from "node:assert/strict";
import test from "node:test";
import { chooseStationTrip, groundElevators, resolveStationQuery } from "./stationTripModel.js";

test("chooses a subway trip with a same-station transfer instead of a bus route", () => {
  const rail = {
    totalTime: 1080,
    legs: [
      { mode: "SUBWAY", start: { name: "혜화" }, end: { name: "동대문역사문화공원(DDP)" } },
      { mode: "WALK", start: { name: "동대문역사문화공원(DDP)" }, end: { name: "동대문역사문화공원(DDP)" } },
      { mode: "SUBWAY", start: { name: "동대문역사문화공원(DDP)" }, end: { name: "성수" } },
    ],
  };
  const bus = { totalTime: 600, legs: [{ mode: "BUS", start: { name: "혜화" }, end: { name: "성수" } }] };

  assert.equal(chooseStationTrip([bus, rail], "혜화역", "성수역"), rail);
  assert.equal(chooseStationTrip([rail], "혜화역", "잠실역"), null);
  assert.equal(chooseStationTrip(null, "혜화역", "성수역"), null);
  assert.equal(chooseStationTrip([rail], "", "성수역"), null);
});

test("resolves a shortened station name only when the match is unambiguous", () => {
  assert.equal(resolveStationQuery("성신여대역", [{ name: "성신여대입구역" }]), "성신여대입구");
  assert.equal(resolveStationQuery("잠실역", [{ name: "잠실역" }, { name: "잠실나루역" }]), "잠실");
  assert.equal(resolveStationQuery("서울역", [{ name: "서울대입구역" }, { name: "서울숲역" }]), "서울");
});

test("resolves English station queries via englishName and handles empty input", () => {
  const suggestions = [
    { name: "강남역", englishName: "Gangnam Station" },
    { name: "강남구청역", englishName: "Gangnam-gu Office Station" },
  ];

  assert.equal(resolveStationQuery("Gangnam", suggestions), "강남");
  assert.equal(resolveStationQuery("Gangnam Station", suggestions), "강남");
  assert.equal(resolveStationQuery("  ", suggestions), "");
  assert.equal(resolveStationQuery(null, suggestions), "");
});

test("filters and deduplicates ground elevators", () => {
  const result = {
    facilities: [
      { id: "g1", name: "1번출구 승강기", location: "출구 1", section: "B1-1F", operating: true },
      { id: "g1", name: "1번출구 승강기", location: "출구 1", section: "B1-1F", operating: true },
      { id: "p1", name: "승강장 승강기", location: "2호선 내선", operating: true },
    ],
  };

  assert.deepEqual(groundElevators(result), [
    { id: "g1", name: "1번출구 승강기", location: "출구 1", section: "B1-1F", operating: true },
  ]);
  assert.deepEqual(groundElevators(null), []);
});
