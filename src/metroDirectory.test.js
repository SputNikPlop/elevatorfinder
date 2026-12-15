import test from "node:test";
import assert from "node:assert/strict";
import directory from "./metroDirectory.json" with { type: "json" };
import { platformDoors } from "./hyehwaGuide.js";
import { arrivalChoice, availableGuides, guideChoices, guideLayout, guideStation, liftLabel, stationElevators, stationGuides } from "./stationGuides.js";
import { createTranslator } from "./i18n/messages.js";
import { locationLabel } from "./i18n/stationLocations.js";

test("every station with recorded elevators has at least one usable ride", () => {
  const stations = Object.keys(directory).filter(name => directory[name].lifts.length);
  assert.equal(stations.length,240);
  for (const station of stations) {
    const guides = stationGuides(station);
    assert.ok(guides.length,station);
    assert.equal(guides.length,directory[station].lifts.filter(row=> {
      const [a,b] = row[3].split(" ↔ ");
      return a !== b;
    }).length);
  }
  assert.deepEqual(stationGuides("도곡"),[]);
  assert.deepEqual(stationGuides("unknown"),[]);
});

test("English searches and Korean trip arrivals use the right station and line", () => {
  assert.equal(guideStation("Gangnam Station"),"강남");
  assert.equal(guideStation("Seoul Station"),"서울");
  assert.equal(guideStation("hyehwa"),"혜화");
  assert.deepEqual(stationGuides("강남역"),stationGuides("Gangnam"));
  const lifts = stationGuides("잠실역","8");
  assert.deepEqual(lifts.map(lift=>lift.id),["1","2","3"]);
  assert.ok(lifts.every(lift=>lift.line==="8"));
  assert.equal(lifts[0].lower,"B3");
  assert.equal(lifts[0].upper,"B1");
  assert.deepEqual(stationGuides("강남","9"),[]);
});

test("the preview only shows a lower-level train for underground rides with a boarding sign", () => {
  const options = guideChoices(stationGuides("서울","1"));
  assert.equal(guideLayout(options[0]),"platform");
  assert.equal(guideLayout(options.find(o=>o.exit==="2")),"street");
  assert.equal(guideLayout({...options[0],sign:null}),"indoor");
  assert.equal(guideLayout(guideChoices(stationGuides("한양대"))[0]),"indoor");
});

test("a shared platform elevator has one directory row but both door choices", () => {
  const platform = {line:"1", location:"시청 방면 5-1, 남영 방면 6-4", section:"B2-B1", operating:true};
  const exit = {line:4, location:"12번 출구측", section:"1F~B1", operating:false};
  const {records,remaining} = stationElevators("Seoul Station",[platform,exit]);
  assert.equal(records.length,6);
  assert.deepEqual(remaining,[]);
  assert.equal(records.filter(r=>r.facility===platform).length,1);
  assert.equal(records.find(r=>r.exit==="2").facility,undefined);
  assert.equal(records.find(r=>r.exit==="12").facility,exit);
  const choices = guideChoices(availableGuides(records,"1"));
  assert.deepEqual(choices.map(c=>c.sign?.door || c.exit),["5-1","6-4","2","3","4"]);
  assert.equal(choices[0].facility,choices[1].facility);
  assert.equal(choices[0].english,"Seoul Station");
  assert.equal(liftLabel(choices[0],choices[0].sign,"en",createTranslator("en")),"Toward City Hall");
  assert.equal(liftLabel(choices[1],choices[1].sign,"ko",createTranslator("ko")),"남영 방면");
  assert.equal(arrivalChoice(choices,"시청역").sign.door,"6-4");
  assert.equal(arrivalChoice(choices,"남영").sign.door,"5-1");
  assert.equal(arrivalChoice(choices,"unknown"),undefined);
  assert.equal(stationGuides("서울")[0].signs.length,1);
});

test("a shared street outage requires the same exit pair, line and section",()=>{
  const report={line:"1",location:"1,2번 출입구 사이",section:"B1-1F",operating:false};
  const {records}=stationElevators("시청",[report]);
  const shared=records.find(r=>r.place==="1,2번 출구 사이");
  assert.equal(shared.facility,report);
  assert.ok(records.filter(r=>r!==shared).every(r=>!r.facility));
  for (const mismatch of [{line:"2"},{section:"B2-1F"},{location:"1,3번 출입구 사이"},{location:"1번 출입구"}]) {
    const other={...report,...mismatch};
    assert.deepEqual(stationElevators("시청",[other]).remaining,[other]);
  }
});

test("ambiguous, wrong-line and wrong-floor reports never supply an operating status", () => {
  const report = {line:"1",location:"2번 출구 측",section:"1F-B1",operating:true};
  for (const reports of [
    [report,{...report,operating:false}],
    [{...report,line:"4"}],
    [{...report,section:"B1-B2"}],
    [{...report,section:undefined}],
    [{...report,location:"12번 출구 측"}],
    [{...report,location:"1,2번 출구 사이"}],
  ]) {
    const {records,remaining} = stationElevators("서울",reports);
    assert.ok(records.every(r=>!r.facility));
    assert.deepEqual(remaining,reports);
  }
  const {remaining} = stationElevators("시청",[
    {...report,line:"2",section:"B3-B1",location:"충정로 방면6-2, 을지로입구 방면5-4"},
  ]);
  assert.equal(remaining.length,1);
});

test("station choices are distinct, and multiple exits or unusual signs stay intact", () => {
  const en = createTranslator("en");
  for (const [name,entry] of Object.entries(directory)) {
    const options = guideChoices(stationGuides(name));
    assert.equal(new Set(options.map(o=>o.key)).size,options.length,name);
    for (const option of options) {
      const label = liftLabel(option,option.sign,"en",en);
      assert.doesNotMatch(label,/[가-힣]|undefined|\{\w+\}/,name+" "+label);
    }
    for (const [,place] of entry.rooms) {
      assert.equal(locationLabel(place,"ko"),place);
      assert.notEqual(locationLabel(place,"en"),place);
    }
  }
  const between = stationGuides("시청","1").find(r=>r.place==="1,2번 출구 사이");
  assert.equal(between.exit,undefined);
  assert.equal(liftLabel(between,null,"en",en),"Between exits 1 and 2");
  assert.deepEqual(stationGuides("동묘앞").find(r=>r.place==="신설동 방면4-8").signs,[]);
  assert.equal(locationLabel("B1 여자화장실 인접","en"),"B1 · By the women’s restroom");
  assert.equal(locationLabel("미등록","en"),"미등록");
});

test("both Hyehwa door markers match the installation records", () => {
  assert.equal(platformDoors.dongdaemun.door, "3-4");
  assert.equal(platformDoors.hansung.door, "7-4");
  assert.deepEqual(directory.혜화.lifts.filter(row => row[3] === "B1 ↔ 1F").map(row => row[2]), ["2번 출구 측","3번 출구 측"]);
  assert.equal(directory.혜화.rooms.length, 0);
});

test("Seoul Metro snapshot preserves lines, paid areas and room equipment", () => {
  const entries = Object.values(directory);
  assert.equal(entries.flatMap(e => e.lifts).length, 868);
  assert.equal(entries.flatMap(e => e.rooms).length, 86);
  assert.deepEqual(directory.성수.rooms[0], ["2","1번출구방면 게이트 안쪽",true,false,1]);
  assert.deepEqual(directory.잠실.rooms.map(r => r[0]), ["2","8"]);
});
