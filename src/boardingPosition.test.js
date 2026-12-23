import assert from "node:assert/strict";
import test from "node:test";
import { boardingPosition } from "./boardingPosition.js";
import { stopKey } from "./routeModel.js";

const leg = (line, ...stops) => ({ mode: "SUBWAY", route: `${line}호선`, stops,
  start: { name: stops[0] }, end: { name: stops.at(-1) } });
const lift = (line, location, extra = {}) => ({ line, location, section: "B2-B1", operating: true, ...extra });
const data = (station, line, ...facilities) => ({ [stopKey(station, line)]: { facilities } });

test("direct trip uses the arrival station, not the departure platform lift", () => {
  const ride = leg(2, "시청", "을지로입구", "을지로3가");
  const records = { ...data("시청", "2", lift("2", "을지로입구 방면1-1")),
    ...data("을지로3가", "2", lift("2", "을지로4가 방면7-1"), lift("2", "을지로입구 방면4-4")) };
  assert.deepEqual(boardingPosition(ride, records).doors, ["7-1"]);
  assert.equal(boardingPosition(ride, records).station, "을지로3가");
});

test("one transfer uses the transfer arrival and the final destination separately", () => {
  const first = leg(4, "혜화", "동대문", "동대문역사문화공원");
  const second = leg(2, "동대문역사문화공원", "신당", "상왕십리");
  const records = { ...data("동대문역사문화공원", "4", lift("4", "충무로 방면7-1")),
    ...data("상왕십리", "2", lift("2", "왕십리 방면3-4")) };
  assert.deepEqual(boardingPosition(first, records).doors, ["7-1"]);
  assert.deepEqual(boardingPosition(second, records).doors, ["3-4"]);
});

test("each leg of a multi-transfer trip gets its own alighting station", () => {
  const rides = [leg(4, "혜화", "동대문", "동대문역사문화공원"),
    leg(2, "동대문역사문화공원", "신당", "왕십리"),
    leg(5, "왕십리", "마장", "답십리")];
  const records = { ...data("동대문역사문화공원", "4", lift("4", "충무로 방면7-1")),
    ...data("왕십리", "2", lift("2", "한양대 방면3-2")),
    ...data("답십리", "5", lift("5", "장한평 방면5-1")) };
  assert.deepEqual(rides.map(ride => boardingPosition(ride, records).station),
    ["동대문역사문화공원", "왕십리", "답십리"]);
});

test("opposite arrivals choose opposite platform signs", () => {
  const records = data("성수", "2", lift("2", "건대입구 방면4-4"), lift("2", "뚝섬 방면7-1"));
  assert.deepEqual(boardingPosition(leg(2, "뚝섬", "성수"), records).doors, ["4-4"]);
  assert.deepEqual(boardingPosition(leg(2, "건대입구", "성수"), records).doors, ["7-1"]);
});

test("missing, closed, multiple and conflicting data never become a single recommendation", () => {
  const ride = leg(2, "뚝섬", "성수");
  assert.equal(boardingPosition(ride, {}).status, "missing");
  assert.equal(boardingPosition(ride, data("성수", "2", lift("2", "건대입구 방면4-4", { operating: false }))).status, "unverified");
  assert.equal(boardingPosition(leg(2, "신당", "상왕십리"), data("상왕십리", "2", lift("2", "왕십리 방면4-4"), lift("2", "왕십리 방면5-1"))).status, "multiple");
  assert.equal(boardingPosition(leg(2, "신당", "상왕십리"), data("상왕십리", "2", lift("2", "왕십리 방면4-4", { name: "내부 3-2" }))).status, "conflict");
  assert.equal(boardingPosition(ride, data("성수", "2", lift("2", "환승통로 건대입구 방면4-4"))).status, "missing");
});

test("public trip guide requires the live door to agree with the station inventory", () => {
  const ride = leg(4, "성신여대입구", "한성대입구", "혜화");
  const base = lift("4", "동대문 방면3-4", { id: "hyehwa-2", name: "혜화 내부#2" });
  const verified = data("혜화", "4", base);
  const changed = data("혜화", "4", { ...base, location: "동대문 방면5-1" });
  const option = { requireSnapshotAgreement: true };
  assert.equal(boardingPosition(ride, verified, option).status, "candidate");
  assert.equal(boardingPosition(ride, changed, option).status, "conflict");
});

test("a rider-disputed Yaksu door cannot be recommended even when both feeds agree", () => {
  const ride = leg(6, "버티고개", "약수");
  const facility = lift("6", "청구 방면4-4", {
    id: "yaksu-6-2", name: "승강기)엘리베이터-약수(6) 내부2", section: "B2-B3",
  });
  const position = boardingPosition(ride, data("약수", "6", facility), { requireSnapshotAgreement: true });
  assert.notEqual(position.status, "candidate");
  assert.deepEqual(position.doors, []);
});
