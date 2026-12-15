import test from "node:test";
import assert from "node:assert/strict";
import { findRooms, hyehwaMapRoom, nursingRooms, roomDescription, roomsForStation } from "./nursingRooms.js";
import { planFor } from "./stationPlans.js";
import { roomLandmark, roomReference, waypointsFor } from "./stationWaypoints.js";

test("the English and Korean searches reach each directory room on its own line", () => {
  assert.equal(findRooms().length,86);
  assert.equal(new Set(nursingRooms.map(r=>r.key)).size,86);
  assert.equal(new Set(nursingRooms.map(r=>r.station)).size,80);
  for (const item of nursingRooms) {
    const {station,english,line,floor}=item;
    assert.ok(english && floor,item.key);
    assert.equal(findRooms({query:english,line})[0],item,english);
    assert.equal(findRooms({query:station+"역",line})[0],item,station);
    const description=roomDescription(item,"en");
    assert.ok(description.startsWith(floor),description);
    // Retain the letter printed on Gangil's "B (나)" sign.
    assert.doesNotMatch(description.replace("B (나)","B"),/[가-힣]|undefined|^(\w+) · \1\b/);
  }
  assert.deepEqual(findRooms({query:" dDp "}).map(r=>r.line),["4","5"]);
  assert.deepEqual(findRooms({query:"동대문역사",line:"5"}),roomsForStation("동대문역사문화공원역").filter(r=>r.line==="5"));
  assert.equal(findRooms({query:"서울역"})[0].english,"Seoul Station");
  assert.equal(findRooms({query:"Namwirye"})[0].floor,"2F");
  assert.equal(roomDescription(findRooms({query:"남위례"})[0],"ko"),"2층 게이트 옆");
  assert.deepEqual(findRooms({query:"No such station"}),[]);
});

test("fare filters preserve the recorded side and line when stations have multiple rooms", () => {
  const inside=findRooms({gate:"inside"});
  const outside=findRooms({gate:"outside"});
  assert.equal(inside.length,44);
  assert.equal(outside.length,42);
  assert.ok(inside.every(r=>r.inside===true));
  assert.ok(outside.every(r=>r.inside===false));
  assert.equal(findRooms({query:"Jamsil",line:"8",gate:"outside"})[0].floor,"B2");
  assert.deepEqual(findRooms({query:"Jamsil",line:"8",gate:"inside"}),[]);
  assert.equal(findRooms({query:"강변",gate:"inside"})[0].floor,"1F");
  assert.equal(findRooms({query:"성수",gate:"inside"})[0].floor,"2F");
});

test("Hyehwa's map symbol does not add to the directory or imply fare access or equipment",()=>{
  assert.equal(nursingRooms.includes(hyehwaMapRoom),false);
  assert.equal(findRooms().includes(hyehwaMapRoom),false);
  assert.deepEqual(findRooms({query:"Hyehwa Station",line:"4"}),[hyehwaMapRoom]);
  assert.deepEqual(findRooms({query:"혜화역"}),roomsForStation("혜화"));
  assert.deepEqual(findRooms({query:"혜화",line:"2"}),[]);
  for (const gate of ["inside","outside"]) assert.deepEqual(findRooms({query:"Hyehwa",gate}),[]);
  assert.equal(hyehwaMapRoom.inside,undefined);
  assert.equal(hyehwaMapRoom.tables,undefined);
  assert.equal(hyehwaMapRoom.mapOnly,true);
});

test("each room opens exactly its own waypoint, including landmark-only illustrations",()=>{
  for (const room of [...nursingRooms,hyehwaMapRoom]) {
    const plan=planFor(room.station,room.line) || roomLandmark(room);
    const matches=waypointsFor(plan).filter(p=>p.room===room);
    assert.equal(matches.length,1,room.key);
    const [place]=matches;
    assert.equal(place.floor,room.floor);
    assert.equal(place.id,"room-"+room.line);
    assert.equal(place.room.station,plan.station);
    if (room.viaOffice) assert.equal(roomReference(plan,place),undefined);
    else assert.ok(roomReference(plan,place),room.key);
    if (!plan.landmarkOnly) continue;
    assert.equal(waypointsFor(plan).length,1);
    assert.deepEqual(plan.exits,[]);
    assert.deepEqual(plan.platforms,[]);
    assert.deepEqual(plan.lifts,[]);
    if (room.viaOffice) assert.deepEqual(plan.offices,[]);
  }
});
