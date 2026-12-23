import assert from "node:assert/strict";
import test from "node:test";
import { selectDirectionalElevators } from "./elevatorDirection.js";
import { facilityPosition } from "./elevatorPresentation.js";

const cityHall = [
  { name: "외부", location: "9번 출입구" },
  { name: "내부", location: "충정로 방면6-2, 을지로입구 방면5-3" },
];
const jamsil = [
  { name: "내선", location: "잠실새내 방면6-3" },
  { name: "외선", location: "잠실나루 방면5-2" },
  { name: "외부", location: "1번 출입구" },
];

test("boarding shows only the direction of the next station", () => {
  assert.deepEqual(selectDirectionalElevators(cityHall, { nextStation: "을지로입구역" }), {
    status: "matched",
    direction: "을지로입구",
    facilities: [{ name: "내부", location: "을지로입구 방면5-3" }],
  });
});

test("a disputed door stays hidden after the platform is selected", () => {
  const facility = { line: "6", name: "승강기)엘리베이터-약수(6) 내부2", location: "청구 방면4-4", section: "B2-B3" };
  const selected = selectDirectionalElevators([facility], { station: "약수", line: "6", nextStation: "청구" });
  assert.equal(selected.status, "matched");
  assert.deepEqual(facilityPosition(selected.facilities[0], key => key), {
    label: "승강장 엘리베이터 위치 확인 필요", door: "",
  });
});

test("alighting uses the opposite platform direction from the incoming station", () => {
  assert.deepEqual(selectDirectionalElevators(jamsil, { previousStation: "잠실나루" }), {
    status: "matched",
    direction: "잠실새내",
    facilities: [{ name: "내선", location: "잠실새내 방면6-3" }],
  });
});

test("does not guess when the platform direction cannot be verified", () => {
  assert.deepEqual(selectDirectionalElevators(jamsil, { previousStation: "모르는역" }), {
    status: "unverified", facilities: jamsil.slice(0, 2), direction: "",
  });
});

test("keeps nondirectional data but labels it as such", () => {
  const facilities = [{ name: "외부", location: "1번 출입구" }];
  assert.deepEqual(selectDirectionalElevators(facilities, { nextStation: "잠실나루" }), {
    status: "undirected", facilities, direction: "",
  });
});

test("extracts both signs inside a transfer passage, even without a comma", () => {
  const locations = [
    ["환승통로(광화문 방면8-4 을지로4가 방면1-1)", "광화문", "을지로4가"],
    ["경사형 연결통로(애오개 방면8-4 마포 방면1-1)", "애오개", "마포"],
    ["대합실(애오개방면 8-4·마포 방면(1-1))", "애오개", "마포"],
  ];
  for (const [location, a, b] of locations) {
    for (const [nextStation, door] of [[a, "8-4"], [b, "1-1"]]) {
      const selected = selectDirectionalElevators([{ location }], { nextStation });
      assert.equal(selected.status, "matched", location);
      assert.equal(selected.facilities[0].location, nextStation + " 방면" + door);
    }
  }
});

test("source corrections are restricted to the affected station, line and direction", () => {
  const cases = [
    ["동대문역사문화공원", "4", "혜화", "충무로"],
    ["한성대입구", "4", "길음", "혜화"],
    ["공덕", "6", "효창공원", "효창공원앞"],
    ["석촌", "8", "모란", "송파"],
    ["석촌", "8", "암사", "잠실"],
    ["청담", "7", "장암", "자양"],
    ["청담", "7", "석남", "강남구청"],
  ];
  for (const [station, line, label, nextStation] of cases) {
    const selected = selectDirectionalElevators([{ line, location: label + " 방면3-4" }], { station, nextStation });
    assert.equal(selected.direction, nextStation, station + " " + label);
    assert.equal(selected.facilities[0].location, nextStation + " 방면3-4");
  }
});

test("only one Line 4 door is shown on arrival at DDP, with a corrected sign", () => {
  const lift = { line: "4", name: "섬식(상)4-4 내부#1", location: "동대문 방면4-4,혜화 방면6-1" };
  const result = selectDirectionalElevators([lift], { station: "동대문역사문화공원(DDP)", previousStation: "동대문" });
  assert.equal(result.direction, "충무로");
  assert.equal(result.facilities.length, 1);
  assert.equal(result.facilities[0].location, "충무로 방면6-1");
  assert.equal(lift.location, "동대문 방면4-4,혜화 방면6-1");
});

test("a real Hyehwa stop is never mistaken for DDP's misprinted Hyehwa sign", () => {
  const lifts = [{ line: "4", location: "동대문 방면4-4,혜화 방면6-1" }];
  const station = "동대문역사문화공원";
  // When there is no stop list, the itinerary supplies the other endpoint.
  const arrive = selectDirectionalElevators(lifts, { station, previousStation: "혜화" });
  const board = selectDirectionalElevators(lifts, { station, nextStation: "혜화" });
  assert.equal(arrive.facilities[0].location, "충무로 방면6-1");
  assert.equal(board.facilities[0].location, "동대문 방면4-4");
});

test("Sadang cannot use a Bangbae sign to recommend a door toward Nakseongdae", () => {
  const lifts = [{ line: "2", location: "방배 방면4-4" }];
  for (const nextStation of ["낙성대", "신도림"]) {
    assert.deepEqual(selectDirectionalElevators(lifts, { station: "사당", nextStation }),
      { status: "unverified", facilities: lifts, direction: "" });
  }
});

test("a wrong-line or current-station label cannot become a directional door", () => {
  const wrongLine = { line: "6", location: "신금호 방면5-3, 동대문역사문화공원 방면4-1" };
  const self = { line: "2", location: "도림천 방면2-4" };
  assert.deepEqual(selectDirectionalElevators([wrongLine], {
    station: "청구", line: "6", nextStation: "약수",
  }), { status: "undirected", facilities: [wrongLine], direction: "" });
  assert.deepEqual(selectDirectionalElevators([self], {
    station: "도림천", line: "2", nextStation: "신도림",
  }), { status: "undirected", facilities: [self], direction: "" });
});

test("approaches to Seongsu and Yeouido use the side ahead of the train", () => {
  const cases = [
    ["성수", "2", "뚝섬", "건대입구", "4-4"],
    ["여의도", "5", "신길", "여의나루", "6-4"],
    ["여의도", "5", "여의나루", "신길", "6-4"],
  ];
  for (const [station, line, previousStation, ahead, door] of cases) {
    const lifts = [previousStation, ahead].map(s => ({ line, location: s + " 방면" + door }));
    const selected = selectDirectionalElevators(lifts, { station, previousStation });
    assert.equal(selected.direction, ahead);
    assert.equal(selected.facilities.length, 1);
  }
});
