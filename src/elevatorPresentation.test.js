import assert from "node:assert/strict";
import test from "node:test";
import { directionGroups, elevatorLocationParts, facilityRole, groupFacilities, isGroundExitFacility, isTransferFacility } from "./elevatorPresentation.js";

test("separates the train-door position from a platform direction", () => {
  assert.deepEqual(elevatorLocationParts("잠실새내 방면6-3"), { label: "잠실새내 방면", door: "6-3" });
  assert.deepEqual(elevatorLocationParts("9번 출입구"), { label: "9번 출입구", door: "" });
  assert.deepEqual(elevatorLocationParts("동대문 방면4-4,혜화 방면6-1"), { label: "동대문 방면 4-4 · 혜화 방면 6-1", door: "" });
});

test("only calls an elevator transfer-specific when the label says so", () => {
  assert.equal(isTransferFacility({ location: "2호선 환승 통로" }), true);
  assert.equal(isTransferFacility({ location: "잠실새내 방면6-3" }), false);
});

test("keeps ground-level elevator exits separate from platform equipment", () => {
  assert.equal(isGroundExitFacility({ location: "1번 출입구", section: "B1-1F" }), true);
  assert.equal(isGroundExitFacility({ location: "6,7번 출입구 사이", section: "BM1-1F" }), true);
  assert.equal(isGroundExitFacility({ location: "잠실새내 방면6-3", section: "B2-B1" }), false);
  assert.equal(isGroundExitFacility({ location: "2번 출입구", section: "B2-B1" }), true);
});

test("DDP Line 5 separates platform, concourse, passage and street signs", () => {
  const lifts = [
    { location: "청구방면 1-1,을지로4가 방면10-4", section: "B1-B5" },
    { location: "대합실(6,7번 출입구 사이)", section: "B1-B4" },
    { location: "연결통로(광화문 방면8-4 을지로4가 방면1-1)", section: "B1-B4" },
    { location: "1번 출입구", section: "2F-3F" },
    { location: "내부", section: "B1-B3" },
  ];
  const groups = groupFacilities(lifts, "B5");
  assert.deepEqual(groups.platform, [lifts[0]]);
  assert.deepEqual(groups.concourse, [lifts[1], lifts[4]]);
  assert.deepEqual(groups.corridor, [lifts[2]]);
  assert.deepEqual(groups.street, [lifts[3]]);
  assert.equal(elevatorLocationParts(lifts[1].location).label, "6·7번 출입구 사이");
  assert.equal(elevatorLocationParts(lifts[1].location, "", "en").label, "Between exits 6 and 7");
});

test("street notation includes F1 and Korean ground labels without matching B1 or 11F", () => {
  for (const section of ["B1-F1", "1F-2F", "B1-1층", "지상", "B1-지상 1층"]) {
    assert.equal(facilityRole({ section }), "street", section);
  }
  for (const section of ["B1-B2", "11F-12F", "B11-B1", "BM1-B1"]) {
    assert.equal(isGroundExitFacility({ section }), false, section);
  }
  assert.equal(facilityRole({ location: "2번 출구", section: "B2-B1" }), "street");
  assert.equal(facilityRole({ location: "환승통로(1번 출구)", section: "B1-1F" }), "corridor");
});

test("preserve the installation-position door and expose conflicting name readings", () => {
  assert.deepEqual(elevatorLocationParts("대림 방면4-4", "섬식 3-2 내부#1"), { label: "대림 방면 4-4 / 3-2", door: "" });
  assert.equal(elevatorLocationParts("대림 방면4-4", "1-2번 출구측 외부#1").door, "4-4");
  const records = [
    { location: "대림 방면4-4,문래 방면7-4", name: "섬식 3-2 내부#1", operating: true },
    { location: "대림 방면3-2", name: "섬식 4-4 내부#2", operating: false },
  ];
  const groups = directionGroups(records);
  assert.equal(groups.length, 2);
  assert.deepEqual(groups[0].doors, ["4-4", "3-2"]);
  assert.deepEqual(groups[0].rows.map(r => r.operating), [true, false]);
  assert.deepEqual(groups[1].doors, ["7-4"]);
});

test("a landmark between two doors is never an instruction to board at one door", () => {
  const row = elevatorLocationParts("명일 방면3-2, 3-3 사이", "", "en");
  assert.equal(row.door, "");
  assert.match(row.label, /Between 3-2 and 3-3/);
  assert.equal(elevatorLocationParts("2번 출입구", "", "en").label, "Exit 2");
  assert.equal(elevatorLocationParts("동대문(4) 방면3-4", "", "en").label, "Toward Dongdaemun");
});

test("an internal lift to an elevated train is not presented as a street entrance", () => {
  const record = { name: "강변 외선 7-3 내부#2", location: "잠실나루 방면7-3", section: "1F-2F" };
  assert.equal(facilityRole(record), "platform");
  assert.equal(isGroundExitFacility(record), false);
});
