import assert from "node:assert/strict";
import test from "node:test";
import { arrivalChoice, guideChoices, preferredLift, startsDown, stationElevators, stationGuides, tripLift } from "./stationGuides.js";
import { planFor } from "./stationPlans.js";

const choices=station=>guideChoices(stationGuides(station));
const down=(lift,journey)=>startsDown(lift,journey,
  planFor(lift.station,lift.line)?.platforms.find(p=>p.line===lift.line)?.floor);

test("trip cards are oriented to the departure, both transfer sides, and the arrival",()=>{
  const departure={departure:true,fromLine:"4",nextStation:"동대문역"};
  const guide=preferredLift(choices("혜화"),"4",departure);
  assert.equal(guide.sign.door,"3-4");
  assert.equal(down(guide,departure),true);
  const transfer={fromLine:"4",toLine:"2",previousStation:"동대문",nextStation:"신당역"};
  const live={line:"4",location:"동대문 방면4-4, 충무로 방면6-1",section:"B3-B1",operating:true};
  const options=guideChoices(stationElevators("동대문역사문화공원",[live]).records);
  const arrive=tripLift(options,"4",transfer);
  const depart=tripLift(options,"2",transfer);
  assert.equal(arrive.sign.door,"6-1");
  assert.equal(arrive.facility,live);
  assert.equal(down(arrive,transfer),false);
  assert.equal(depart.sign.door,"3-2");
  assert.equal(down(depart,transfer),true);
  const arrival={fromLine:"2",previousStation:"뚝섬역"};
  const end=tripLift(choices("성수"),"2",arrival);
  assert.equal(end.sign.door,"4-4");
  assert.equal(down(end,arrival),true);
});

test("a missing direction, a one-sided record or multiple matches never recommend a random door",()=>{
  const one=choices("서울").filter(c=>c.line==="1");
  assert.equal(preferredLift(one,"1",{previousStation:"남영"}).unconfirmed,true);
  assert.equal(preferredLift(one,"1",{nextStation:"unknown"}).unconfirmed,true);
  assert.equal(tripLift(one,"2",{nextStation:"시청"}),undefined);
  const ambiguous=choices("혜화");
  ambiguous.push({...ambiguous[0],id:"another lift"});
  assert.equal(arrivalChoice(ambiguous,ambiguous[1].sign.direction),undefined);
  assert.equal(tripLift(ambiguous,"4",{nextStation:ambiguous[0].sign.direction}),undefined);
  assert.equal(preferredLift(ambiguous,"4",{fromLine:"4"}).key,"");
  const bad={line:"4",location:"동대문 방면4-1, 충무로 방면6-1",section:"B3-B1",operating:true};
  assert.deepEqual(stationElevators("동대문역사문화공원",[bad]).remaining,[bad]);
});

test("street rides reverse for an elevated concourse, and hillside platforms use their actual floor",()=>{
  const boarding={departure:true,fromLine:"2"};
  const leaving={fromLine:"2"};
  for (const [name,platformDown,streetDown] of [["혜화",true,true],["성수",false,false],["한양대",true,false]]) {
    const options=choices(name);
    const platform=options.find(l=>l.sign);
    const street=options.find(l=>l.place.includes("출구"));
    assert.equal(down(platform,boarding),platformDown,name);
    assert.equal(down(platform,leaving),!platformDown,name);
    assert.equal(down(street,boarding),streetDown,name);
    assert.equal(down(street,leaving),!streetDown,name);
  }
});

test("the trip model and the text use the same corrected DDP signs on both lines", () => {
  const reports = [
    { line:"4", name:"동역사(4) 섬식(상)4-4 내부#1", location:"동대문 방면4-4,혜화 방면6-1", section:"B3-B1", operating:true },
    { line:"5", name:"동역사(5) 내부2", location:"청구방면 1-1,을지로4가 방면10-4", section:"B1-B5", operating:true },
    { line:"5", name:"동역사(5) 내부1", location:"대합실(6,7번 출입구 사이)", section:"B1-B4", operating:true },
  ];
  const { records, remaining } = stationElevators("동대문역사문화공원", reports);
  const journey = { fromLine:"4", toLine:"5", previousStation:"동대문", nextStation:"을지로4가" };
  const options = guideChoices(records);
  assert.deepEqual(remaining, []);
  assert.equal(tripLift(options, "4", journey).sign.door, "6-1");
  assert.equal(tripLift(options, "5", journey).sign.door, "10-4");
  assert.equal(records.find(r=>r.facility===reports[2]).signs.length, 0);
});

test("accept a newer door only for matching lift, level pair and direction", () => {
  const report = {
    line:"2", name:"서울대입구 섬식(외)6-3 내부#1", location:"봉천 방면5-2, 낙성대 방면6-3",
    section:"B2-B1", operating:true,
  };
  const journey = { nextStation:"낙성대" };
  const trip = facility => preferredLift(
    guideChoices(stationElevators("서울대입구", [facility]).records), "2", journey);
  // The live report disagrees with the saved inventory for this shaft.
  assert.equal(trip(report).unconfirmed, true);
  assert.equal(trip({ ...report, section:"B3-B2" }).unconfirmed, true);
  assert.equal(trip({ ...report, name:"서울대입구 내부#7" }).unconfirmed, true);
  assert.equal(trip({ ...report, name:"서울대입구 내부#1", location:"대림 방면6-3" }).unconfirmed, true);
});

test("a conflicting name or unassigned outage cannot start an automatic 3D ride", () => {
  const report = { line:"2", name:"신촌 외선 8-4 내부#1", location:"홍대입구 방면6-4", section:"B2-B1", operating:true };
  const options = guideChoices(stationElevators("신촌", [report]).records);
  assert.equal(preferredLift(options, "2", { nextStation:"홍대입구" }).unconfirmed, true);
  const closed = { line:"5", name:"마곡 내부2", location:"발산 방면5-1", section:"B1-B2", operating:false };
  const magok = stationElevators("마곡", [closed]);
  assert.equal(magok.remaining.length, 1);
  assert.equal(magok.records.filter(r=>r.possibleOutage).length, 2);
  assert.ok(magok.records.every(r=>!r.facility));
});

test("old and current Line 4 names open the same 3D records", () => {
  const buramsan = stationGuides("Buramsan Station");
  assert.ok(buramsan.length > 0);
  assert.deepEqual(buramsan, stationGuides("당고개"));
  assert.deepEqual(buramsan, stationGuides("불암산역"));
});
