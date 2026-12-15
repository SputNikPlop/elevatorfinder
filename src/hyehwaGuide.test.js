import test from "node:test";
import assert from "node:assert/strict";
import { hyehwaApproach } from "./stationTripModel.js";
import { waypointSegment, confirmedView, guideSteps, liftStatus, locate, startGuide, streetStatus, streetView, streetLifts } from "./hyehwaGuide.js";

test("only the correct Line 4 approach enables the door in a trip", () => {
  const leg = { mode: "SUBWAY", route: "4호선", end: { name: "혜화" } };
  for (const [previous, expected] of [["한성대입구역", "dongdaemun"], ["동대문", "hansung"], ["길음", "unknown"]]) {
    const side = hyehwaApproach({ ...leg, stops: [previous, "혜화역"] });
    assert.equal(side, expected);
    assert.equal(guideSteps(side, side).includes("arrive"), side !== "unknown");
  }
  assert.equal(hyehwaApproach({ ...leg, stops: ["한성대입구", "길음"] }), "unknown");
  assert.equal(hyehwaApproach({ ...leg, route: "2호선" }), null);
});

test("manual positions require a side and a matching landmark", () => {
  assert.equal(startGuide("search").position, null);
  assert.equal(locate("search", "unknown", "upper"), null);
  assert.equal(locate("unknown", "dongdaemun", "door"), null);
  assert.equal(locate("search", "hansung", "door").side, "hansung");
  assert.equal(locate("dongdaemun", "hansung", "door"), null);
  assert.equal(locate("search", "dongdaemun", "door").step, "arrive");
  assert.equal(locate("hansung", "hansung", "lower").floor, "B2");
  assert.equal(locate("search", "dongdaemun", "upper").floor, "B1");
});

test("status cannot leak across platforms or from a street elevator", () => {
  const facilities = [
    { location: "동대문 방면3-4", operating: true },
    { location: "한성대입구 방면", operating: false },
    { location: "동대문 방면 2번 출구", section: "B1-1F", operating: false },
  ];
  assert.equal(liftStatus(facilities, "dongdaemun"), "working");
  assert.equal(liftStatus(facilities, "hansung"), "outage");
  assert.equal(liftStatus(facilities, "unknown"), "unknown");
  assert.equal(liftStatus([], "hansung"), "unknown");
});

test("exit selection and preview preserve confirmed progress", () => {
  assert.deepEqual(streetLifts.map(l => l.exit), ["2", "3"]);
  const start = locate("search", "dongdaemun", "upper");
  assert.equal(streetView(start, "1"), null);
  assert.equal(streetView(start, "2").position, "upper");
  const lobby = streetView(start, "2", "B1");
  assert.equal(streetView(lobby, "3").positionExit, "2");
  assert.equal(streetView(lobby, "2", "1F").position, "outside");
  assert.equal(guideSteps("unknown","unknown").at(-1), "street");
});

test("exit status stays separate from the platform and other exits", () => {
  const rows = [
    {location:"2번 출구 측", section:"B1-1F", operating:false},
    {location:"3번 출입구", section:"지상", operating:true},
    {location:"3번 출구", section:"B2-B1", operating:false},
  ];
  assert.equal(streetStatus(rows,"2"),"outage");
  assert.equal(streetStatus(rows,"3"),"working");
  assert.equal(streetStatus([{location:"12번 출구", section:"B1-1F", operating:true}],"2"),"unknown");
});

test("returning to a pin restores the confirmed level and exit, not preview progress", () => {
  const door = locate("search","hansung","door");
  const street = streetView(door,"2");
  assert.equal(confirmedView(street).step,"arrive");
  assert.equal(confirmedView(street).floor,"B2");
  const outside = streetView(street,"2","1F");
  assert.equal(confirmedView(streetView(outside,"3")).exit,"2");
  assert.equal(confirmedView({ ...outside,position:null }),null);
});

test("waypoints only connect modeled landmarks, never a guessed street corridor", () => {
  const guide = startGuide("dongdaemun");
  assert.equal(waypointSegment(guide), "walk");
  assert.equal(waypointSegment(startGuide("unknown")), null);
  assert.equal(waypointSegment({...guide, outage:true}), null);
  assert.equal(waypointSegment({...guide, overview:true}), null);
  assert.equal(waypointSegment(locate("search","hansung","lower")), "rise");
  assert.equal(waypointSegment(locate("search","hansung","upper")), null);
  assert.equal(waypointSegment({...guide, step:"street"}), null);
  const done = streetView(guide,"2","1F");
  assert.equal(waypointSegment(done), null);
  assert.equal(waypointSegment(streetView(done,"3")), "street");
});
