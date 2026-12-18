import assert from "node:assert/strict";
import test from "node:test";
import * as T from "three";
import { findRooms, nursingRooms, hyehwaMapRoom } from "./nursingRooms.js";
import { servedLevels } from "./stationGuides.js";
import { planFor } from "./stationPlans.js";
import { roomLandmark, waypointsFor, floorHeight } from "./stationWaypoints.js";
import { roomEntrance, roomLifts, roomStart, roomRoute, roomTimeline, roomFrame } from "./roomRoutes.js";
import { buildPlan, showFloor } from "./stationPlanScene.js";
import { walkingPath, buildRoomWalk, foregroundTrains, frameRoomWalk } from "./roomWalkScene.js";

function example(room,reports) {
  const plan=planFor(room.station,room.line) || roomLandmark(room);
  const place=waypointsFor(plan).find(point=>point.room===room);
  assert.ok(place,room.key);
  return {plan,place,lifts:roomLifts(plan,place,reports)};
}

const find=(key,reports)=>example(nursingRooms.find(room=>room.key===key),reports);

test("Taereung's Exit 2 report applies only to the mapped Line 7 platform shaft",()=>{
  const report={name:"태릉입구(7) 외부2",line:"7",location:"2번 출입구",section:"B4-1F",operating:false};
  const {plan,place,lifts:[lift]}=find("태릉입구|7",[report]);
  const exit=waypointsFor(plan).find(p=>p.exit==="2");
  assert.equal(exit.lift.id,lift.id);
  assert.deepEqual(exit.lift.landings,["B3","B1"]);
  assert.equal(roomRoute(plan,place,lift),undefined);
  for (const wrong of [{line:"6"},{name:"태릉입구(7) 외부1"},{section:"B1-1F"}]) {
    assert.equal(find("태릉입구|7",[{...report,...wrong}]).lifts[0].facility,undefined);
  }
});

test("match explicit landings on the right line, never interpolate a stop",()=>{
  assert.deepEqual(servedLevels(" B1 – B2 – B3 "),["B3","B2","B1"]);
  assert.deepEqual(servedLevels("2F-3F"),["2F","3F"]);
  for (const invalid of ["B1", "B1-?", "B1-B3-B2","B2-B2",undefined]) {
    assert.deepEqual(servedLevels(invalid),[]);
  }
  const {plan,place,lifts}=find("서울|4");
  assert.deepEqual(lifts.map(l=>[l.line,l.id,l.from,l.to]),[["4","내부#1","B2","B1"]]);
  assert.deepEqual(roomLifts(plan,{...place,line:"1"}),[]);
  const {lifts:[city]}=find("시청|2");
  assert.equal(city.from,"B3");
  assert.equal(city.to,"B2");
  const report={line:city.line,location:city.place,section:"B1-B3",operating:true};
  assert.equal(find("시청|2",[report]).lifts.length,0);
  assert.equal(find("시청|2",[{...report,section:"B1-B2-B3"}]).lifts[0].facility.operating,true);
  const {lifts:[dogok]}=find("도곡|3");
  assert.equal(dogok.mapOnly,true);
  assert.equal(dogok.facility,undefined);
});

test("platform reports distinguish a signed internal lift from an exit with the same door codes",()=>{
  const location="서대문 방면1-1,종로3가 방면8-4";
  const inside={line:"5",section:"B2-B4",location,name:"승강기)엘리베이터-광화문 내부2",operating:false};
  const street={...inside,section:"B2-B1-1F",name:"승강기)엘리베이터-광화문 외부1",operating:true};
  const {lifts,plan,place}=find("광화문|5",[street,inside]);
  assert.deepEqual(lifts.map(l=>[l.from,l.to]),[["B4","B2"]]);
  assert.equal(lifts[0].facility,inside);
  assert.equal(roomRoute(plan,place,lifts[0]),undefined);
  assert.equal(find("광화문|5",[street]).lifts[0].facility,undefined);
  assert.equal(find("광화문|5",[inside,inside]).lifts[0].facility,undefined);
  assert.equal(find("공덕|5").lifts[0].from,"B3");
  const amsa=find("암사역사공원|8",[{line:"8",location:"장자호수공원 방면6-1",section:"B1-B2",
    name:"승강기)엘리베이터-암사역사공원 내부 2호기",operating:false}]);
  assert.deepEqual(amsa.lifts.map(l=>l.facility?.operating),[undefined,false]);
});

test("Jayang uses the former Ttukseom Resort inventory and avoids the Line 2 namesake",()=>{
  const {lifts,plan,place}=find("자양|7");
  for (const query of ["Jayang","Ttukseom Resort","뚝섬유원지역"]) {
    assert.deepEqual(findRooms({query}),[place.room]);
  }
  assert.ok(!findRooms({query:"뚝섬역"}).includes(place.room));
  assert.equal(lifts.length,2);
  for (const lift of lifts) {
    assert.deepEqual([lift.station,lift.line,lift.from,lift.to],["자양","7","3F","2F"]);
    assert.ok(roomRoute(plan,place,lift).descending);
  }
});

test("a selected platform or a trip sets the starting lift without bypassing outages",()=>{
  const {lifts,plan,place}=find("성수|2",[{line:"2",location:"건대입구 방면4-4",section:"3F-2F",operating:false}]);
  const journey={fromLine:"2",previousStation:"뚝섬"};
  const trip=roomStart(lifts,null,journey);
  assert.equal(trip.preferred.sign.door,"4-4");
  assert.equal(roomRoute(plan,place,trip.lift),undefined);
  const other=roomStart(lifts,null,journey,"2|내부#1|뚝섬|7-1");
  assert.equal(other.lift.id,"내부#1");
  assert.equal(roomRoute(plan,place,other.lift).descending,true);
  const {lifts:oneSide}=find("합정|6");
  assert.equal(roomStart(oneSide,null,{previousStation:"망원",fromLine:"6"}).lift,undefined);
  assert.equal(roomStart(oneSide,{line:"6",id:"2",door:"6-2"}).lift,undefined);
  const hyehwa=example(hyehwaMapRoom);
  const side=roomStart(hyehwa.lifts,{line:"4",id:"내부#2",door:"3-4"});
  assert.equal(side.lift.z,5.45);
  assert.equal(roomStart(hyehwa.lifts).preferred,undefined);
});

test("an unconfirmed connection shows just the room approach, without an elevator",()=>{
  for (const key of ["동대문역사문화공원|5","고속터미널|7"]) {
    const {plan,place,lifts}=find(key);
    assert.deepEqual(lifts,[]);
    const route=roomRoute(plan,place);
    const time=roomTimeline(route);
    assert.deepEqual(time.steps.map(s=>s.type),["approach","arrived"]);
    const walk=buildRoomWalk(new T.Group(),route,place);
    assert.equal(walk.lift,undefined);
    const pose=walk.pose(roomFrame(time,time.duration+100));
    assert.equal(pose.floor,place.floor);
    assert.deepEqual([pose.position.x,pose.position.z],roomEntrance(place));
  }
});

test("station drawings correct the room floors and identify individual intermediate doors",()=>{
  for (const [key,from,to] of [
    ["이촌|4","B2","B1"],["강동|5","B4","B3"],["옥수|3","4F","3F"],
    ["하남시청|5","B2","B1"],["태릉입구|7","B4","B3"],["불광|6","B4","B2"],
  ]) {
    const {place,lifts}=find(key);
    assert.equal(place.floor,to,key);
    assert.ok(lifts.length,key);
    for(const lift of lifts) assert.deepEqual([lift.from,lift.to],[from,to],key);
  }
  assert.equal(find("불광|6").lifts[0].mapOnly,true);
  assert.deepEqual(find("태릉입구|7").lifts.map(l=>l.id),["2"]);
  assert.equal(find("옥수|3").lifts.every(l=>l.mapLevels),true);
  const {plan,place,lifts}=find("하남시청|5",[
    {line:"5",location:"하남풍산 방면5-1",section:"B3-B2",operating:false},
  ]);
  assert.equal(roomRoute(plan,place,lifts[0]),undefined);
  assert.ok(roomRoute(plan,place,lifts[1]));
  // An unmarked intermediate level or different lift is not a fallback.
  const wang=find("왕십리|5",[{line:"5",location:"4번 출입구",section:"B4-B2-1F",operating:true}]);
  assert.equal(wang.lifts.length,0);
});

test("either elevator being out of service blocks the selected two-lift route",()=>{
  for (const [key,line,location,section] of [
    ["왕십리|5","5","4번 출입구","B4-1F"],
    ["청구|5","6","신당 방면6-2","B3-B2-B1"],
    ["청구|5","6","신금호 방면5-3, 동대문역사문화공원 방면4-1","B3-B4"],
  ]) {
    const {place,plan,lifts}=find(key,[{line,location,section,operating:false}]);
    assert.ok(lifts.length,key);
    for (const lift of lifts) assert.equal(roomRoute(plan,place,lift),undefined,key+" "+location);
  }
  const cheonggu=find("청구|5");
  assert.equal(cheonggu.lifts[0].equipmentLine,"6");
  assert.equal(roomStart(cheonggu.lifts,null,{nextStation:"신금호",toLine:"5"}).preferred.sign.door,"5-3");
});

test("the traveler alights, crosses the transfer floor and boards the second cabin without jumping",()=>{
  for (const [key,floors] of [["왕십리|5",["B5","B4","B1"]],["청구|5",["B4","B3","B1"]]]) {
    const {plan,place,lifts}=find(key);
    assert.ok(lifts.length);
    for (const lift of lifts) {
      const route=roomRoute(plan,place,lift);
      const time=roomTimeline(route), parent=new T.Group();
      const walk=buildRoomWalk(parent,route,place);
      assert.deepEqual(time.steps.map(s=>s.type),["platform","lift","transfer","lift","approach","arrived"]);
      assert.deepEqual([route.from,route.transfer.floor,route.to],floors);
      assert.deepEqual(time.steps.filter(s=>s.type==="lift").map(s=>s.to),floors.slice(1));
      const point=()=>walk.rider.getWorldPosition(new T.Vector3());
      const at=(i,progress)=>walk.pose({...time.steps[i],progress});
      for (const i of [1,2,3,4,5]) {
        at(i-1,1);
        const last=point();
        at(i,0);
        assert.ok(point().distanceTo(last)<1e-6,key+" step "+i);
      }
      for(const i of [1,3,1,3]) {
        const car=i===1 ? walk.lift : walk.secondLift;
        const coords=i===1 ? route.lift : route.transfer.lift;
        const frame=time.steps[i];
        walk.pose(roomFrame(time,frame.start+frame.ms*.52));
        assert.equal(walk.rider.parent,car.cabin);
        assert.ok(car.root.visible);
        const center=point();
        const height=(floorHeight(plan,frame.floor)+floorHeight(plan,frame.to))/2;
        assert.ok(center.distanceTo(new T.Vector3(coords.x,height+.04,coords.z))<1e-6);
        assert.ok(!walk.change.group.visible && !walk.approach.group.visible);
        const change=at(2,.5);
        assert.equal(change.floor,route.transfer.floor);
        assert.equal(walk.rider.parent,parent);
        assert.ok(walk.change.group.visible && walk.secondLift.root.visible);
        assert.ok(!change.showRoom && change.showLift);
        const middle=walk.change.at(walk.change.length/2,new T.Vector3());
        assert.ok(Math.hypot(middle.x-change.position.x,middle.z-change.position.z)<1e-6);
      }
      const end=walk.pose(roomFrame(time,time.duration));
      assert.ok(end.showRoom && !walk.lift.root.visible);
      assert.deepEqual([point().x,point().z],roomEntrance(place));
    }
  }
});

test("the traveler follows the rendered vertices and rides inside the cabin in both directions",()=>{
  for (const key of ["서울|4","성수|2","강변|2","도곡|3","사당|4"]) {
    const {plan,place,lifts}=find(key);
    for (const lift of lifts) {
      const route=roomRoute(plan,place,lift);
      const time=roomTimeline(route);
      const parent=new T.Group();
      const walk=buildRoomWalk(parent,route,place);
      const {rider,platform,approach}=walk;
      const {cabin}=walk.lift;
      assert.deepEqual(time.steps.map(s=>s.type),["platform","lift","approach","arrived"]);
      const point=()=>rider.getWorldPosition(new T.Vector3());
      const set=(type,progress)=>walk.pose({type,progress});
      const half=set("platform",.5);
      const middle=platform.at(platform.length/2,new T.Vector3());
      assert.ok(Math.hypot(half.position.x-middle.x,half.position.z-middle.z)<1e-6);
      assert.equal(platform.group.visible,true);
      assert.equal(approach.group.visible,false);
      for (const path of [platform,approach]) {
        assert.ok(path.group.children.every(layer=>layer.material.depthTest));
        const starts=path.group.children[0].geometry.getAttribute("instanceStart");
        const offset=path===approach ? 1 : 0; // The extra vertex touches the sill.
        assert.equal(starts.count,path.line.length);
        for (let i=0;i<path.line.length-1;i++) {
          assert.ok(new T.Vector3().fromBufferAttribute(starts,i+offset).distanceTo(path.line[i])<.00001);
        }
      }
      set("platform",1);
      const landing=point();
      set("lift",0);
      assert.equal(rider.parent,cabin);
      assert.ok(point().distanceTo(landing)<1e-6,key+" boarding jump");
      set("lift",.52);
      assert.equal(rider.parent,cabin);
      assert.equal(platform.group.visible,false);
      assert.equal(approach.group.visible,false);
      const center=point();
      const height=f=>floorHeight(route.plan,f);
      assert.ok(Math.abs(center.y-(height(route.from)+height(route.to))/2-.04)<1e-6);
      assert.ok(Math.hypot(center.x-route.lift.x,center.z-route.lift.z)<1e-6);
      set("lift",1);
      const exit=point();
      set("approach",0);
      assert.ok(point().distanceTo(exit)<1e-6,key+" exit jump");
      assert.equal(rider.parent,parent);
      assert.equal(approach.group.visible,true);
      assert.equal(platform.group.visible,false);
      walk.pose(roomFrame(time,time.duration));
      assert.deepEqual([point().x,point().z],roomEntrance(place));
      assert.ok(Math.abs(point().y-height(place.floor)-.04)<1e-6);
      // Replay and reverse seeking rebuild the same world pose.
      walk.pose(roomFrame(time,0));
      set("lift",.52);
      assert.ok(center.distanceTo(point())<1e-6);
    }
  }
});

// Check actual instanced floors, openings and walls, not just control points.
// A path can have legal endpoints and still cross a stairwell around a bend.
function checkWalkway(model,route,points,level,note) {
  const y=floorHeight(route.plan,level);
  const path=walkingPath(points,y);
  showFloor(model,level,[route.lift,route.transfer?.lift].filter(Boolean));
  const floors=[],obstacles=[];
  const matrix=new T.Matrix4(),p=new T.Vector3(),foot=new T.Vector3();
  for (const mesh of model.children) {
    if (!mesh.visible) continue;
    mesh.geometry.computeBoundingBox();
    for (let i=0;i<mesh.count;i++) {
      mesh.getMatrixAt(i,matrix);
      const box=mesh.geometry.boundingBox.clone().applyMatrix4(matrix);
      if (Math.abs(box.max.y-y)<.02 && box.min.y<y) floors.push(box.expandByScalar(.0001));
      if (box.max.y>y+.16 && box.min.y<y+1.5) obstacles.push(box);
    }
  }
  const samples=Math.ceil(path.length/.08);
  const footprint=[[0,0],[-.3,0],[.3,0],[0,-.3],[0,.3]];
  for (let i=0;i<=samples;i++) {
    path.at(path.length*i/samples,p);
    for (const [dx,dz] of footprint) {
      foot.set(p.x+dx,y-.025,p.z+dz);
      assert.ok(floors.some(b=>b.containsPoint(foot)),note+" off floor "+level);
    }
    for (const b of obstacles) {
      foot.set(p.x,b.min.y,p.z);
      assert.ok(b.distanceToPoint(foot)>=.36,note+" obstruction "+level);
    }
  }
}

test("every modeled path stays on a walkable deck and ends at its own room door",()=>{
  let departures=0,full=0;
  for (const room of [...nursingRooms,hyehwaMapRoom]) {
    const {plan,place,lifts}=example(room);
    if (lifts.length && !room.mapOnly) full++;
    // Also test the fallback when the requested platform loses its stop.
    for (const lift of [...lifts,undefined]) {
      const route=roomRoute(plan,place,lift);
      const note=room.key+" "+(lift?.id || "approach only");
      assert.equal(route.to,room.floor,note);
      assert.deepEqual(route.approach.at(-1),roomEntrance(place),note);
      const model=new T.Group();
      buildPlan(model,route.plan);
      if (lift) {
        departures++;
        assert.equal(route.plan.platforms.find(p=>p.line===room.line).floor,route.from,note);
        assert.equal(lift.line,room.line,note);
        assert.notEqual(route.from,route.to,note);
        if (route.transfer) {
          assert.deepEqual(route.platform.at(-1),route.transfer.points[0],note);
          assert.deepEqual(route.transfer.points.at(-1),route.approach[0],note);
          checkWalkway(model,route,route.transfer.points,route.transfer.floor,note);
        } else assert.deepEqual(route.platform.at(-1),route.approach[0],note);
        checkWalkway(model,route,route.platform,route.from,note);
      }
      checkWalkway(model,route,route.approach,route.to,note);
    }
  }
  assert.equal(full,84);
  assert.ok(departures>=146);
});

test("the automatic camera clears the offices, lifts and gates on mapped walks",()=>{
  const camera=new T.OrthographicCamera(-1,1,1,-1,.1,480);
  const ray=new T.Raycaster(),target=new T.Vector3(),head=new T.Vector3(0,.97,0);
  for (const room of [...nursingRooms,hyehwaMapRoom]) {
    const {plan,place,lifts}=example(room);
    if (plan.landmarkOnly) continue;
    const model=new T.Group();
    buildPlan(model,plan);
    model.updateMatrixWorld(true);
    for (const lift of lifts.length ? lifts : [undefined]) {
      const route=roomRoute(plan,place,lift);
      const walk=buildRoomWalk(new T.Group(),route,place);
      const cut=foregroundTrains(model,route);
      for (const {type,floor} of roomTimeline(route).steps) {
        if (type==="lift" || type==="arrived") continue;
        showFloor(model,floor,[lift,route.transfer?.lift].filter(Boolean),cut);
        const visible=model.children.filter(m=>m.visible);
        for (let i=0;i<=36;i++) {
          const pose=walk.pose({type,floor,progress:i/36});
          frameRoomWalk(camera,target,390,530,pose,false);
          ray.set(pose.position.clone().add(head),camera.position.clone().sub(target).normalize());
          assert.equal(ray.intersectObjects(visible,false).length,0,room.key+" "+type+" "+i);
        }
      }
    }
  }
});

test("camera follows the passenger through orbit and zoom, keeping foreground trains out of the cutaway",()=>{
  const {plan,place,lifts}=find("서울|4");
  const route=roomRoute(plan,place,lifts[0]);
  const model=new T.Group();
  buildPlan(model,plan);
  const cut=foregroundTrains(model,route);
  assert.ok(cut.size>0);
  showFloor(model,route.from,route.lift,cut);
  assert.ok([...cut].every(mesh=>!mesh.visible && mesh.userData.floors[2]==="train"));
  assert.ok(model.children.some(mesh=>mesh.visible && mesh.userData.floors[2]==="train"));
  showFloor(model,"");
  assert.ok([...cut].every(mesh=>mesh.visible));
  const walk=buildRoomWalk(new T.Group(),route,place);
  const time=roomTimeline(route);
  const camera=new T.OrthographicCamera(-1,1,1,-1,.1,480);
  const target=new T.Vector3();
  const orbit=new T.Vector3(80,90,-100);
  camera.position.copy(orbit);
  for (const [width,height,zoom] of [[320,256,1],[390,552,6],[800,240,2]]) {
    camera.zoom=zoom;
    for (let i=0;i<=70;i++) {
      const pose=walk.pose(roomFrame(time,time.duration*i/70));
      frameRoomWalk(camera,target,width,height,pose,true);
      assert.ok(camera.position.clone().sub(target).distanceTo(orbit)<1e-6);
      const point=pose.position.clone();
      point.y+=.76;
      point.project(camera);
      assert.ok(Math.abs(point.x)<.7 && Math.abs(point.y)<.7 && Math.abs(point.z)<1);
    }
  }
});
