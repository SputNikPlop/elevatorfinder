import test from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import * as T from "three";
import { stationPlans, planFor, planImage, planLifts } from "./stationPlans.js";
import { exitFloors, floorHeight, lineColors, visibleLabels, waypointsFor, waypointTitle } from "./stationWaypoints.js";
import { buildPlan, floorTiles, framePlan, showFloor } from "./stationPlanScene.js";
import { createTranslator } from "./i18n/messages.js";
import { streetLayout } from "./stationExits.js";

const includes=(rectangles,x,z)=>rectangles?.some(([cx,cz,w,d])=>Math.abs(cx-x)<=w/2 && Math.abs(cz-z)<=d/2);
const hasFile=path=>existsSync(new URL("../public/"+path,import.meta.url));
const places=station=>waypointsFor(planFor(station));

test("station sheets, preview images and signs agree for each mapped line",()=>{
  const en=createTranslator("en"), ko=createTranslator("ko");
  assert.equal(new Set(stationPlans.map(p=>p.id)).size,25);
  assert.equal(stationPlans.flatMap(p=>p.exits).length,206);
  assert.equal(stationPlans.flatMap(p=>p.platforms).length,37);
  for (const plan of stationPlans) {
    const {id,station,platforms}=plan;
    assert.ok(hasFile("briefings/plan-"+id+".webp"),id);
    assert.deepEqual(platforms.map(p=>p.line),Object.keys(plan.files),id);
    for (const {line,floor} of platforms) {
      assert.equal(planFor(station+"역",line),plan,id);
      assert.ok(lineColors[line]);
      assert.ok(hasFile(planImage(station,line)),id);
      assert.ok(plan.floors.includes(floor),id);
    }
    assert.equal(new Set(plan.floors).size,plan.floors.length);
    for (const [from,to] of plan.stairs) {
      assert.ok(floorHeight(plan,from)>=0 && floorHeight(plan,to)>floorHeight(plan,from),id);
    }
    const waypoints=waypointsFor(plan);
    assert.equal(waypoints.length,new Set(waypoints.map(p=>p.id)).size,id);
    for (const p of waypoints) {
      const note=id+" "+p.id;
      assert.ok(plan.floors.includes(p.floor),note);
      assert.ok(Number.isFinite(p.x) && Number.isFinite(p.z),note);
      if (p.type==="room") {
        assert.equal(p.room.line,p.line,note);
        assert.ok(includes(plan.halls[p.floor],p.x,p.z),note);
      }
      if (p.hall) assert.ok(includes(plan.halls[p.hall],p.hallX,p.hallZ),note);
      if (p.sourceLine) assert.ok(plan.files[p.sourceLine],note);
      assert.doesNotMatch(waypointTitle(p,en),/undefined|\{|[가-힣]/,note);
      assert.doesNotMatch(waypointTitle(p,ko),/undefined|\{/,note);
    }
    for (const number of [...plan.escalators || [],...Object.keys(plan.exitDetails || {})])
      assert.ok(waypoints.some(p=>p.exit===number),id+" "+number);
    const lifts=planLifts(plan);
    assert.equal(lifts.length,plan.lifts.length,id);
    for (const lift of lifts) {
      assert.ok(plan.floors.includes(lift.lower) && plan.floors.includes(lift.upper),id);
      assert.ok(plan.files[lift.line],id);
      if (lift.exit || lift.mapExit) assert.ok(waypoints.some(w=>w.exit===(lift.mapExit || lift.exit) &&
        w.lift?.line===lift.line && w.lift?.id===lift.id),id);
    }
  }
});

test("the preset journey has a plan for every stop on both sides of the transfer",()=>{
  for (const [line,stops] of [
    ["4",["혜화","동대문","동대문역사문화공원"]],
    ["2",["동대문역사문화공원","신당","상왕십리","왕십리","한양대","뚝섬","성수"]],
  ]) for (const stop of stops) assert.ok(planFor(stop,line),stop);
  assert.equal(planFor("Hyehwa Station","4").id,"hyehwa");
  assert.equal(planFor("Gangnam","2").id,"gangnam");
  assert.equal(planFor("강남","9"),undefined);
  assert.equal(planImage("unknown","4"),undefined);
  assert.equal(planFor("성수").platforms[0].shape,"doubleIsland");
  assert.equal(places("성수")[0].floor,"3F");
  assert.deepEqual(places("동대문역사문화공원").filter(p=>p.type==="platform").map(p=>p.floor),["B2","B3","B5"]);
  assert.deepEqual(places("동대문역사문화공원").filter(p=>p.room).map(p=>p.id),["room-4","room-5"]);
  assert.equal(places("한양대").find(p=>p.exit==="2").floor,"2F");
  assert.ok(places("한양대").find(p=>p.exit==="2").rise>0);
  assert.equal(places("왕십리").find(p=>p.exit==="12").hall,"2F");
});

test("map-only symbols, shared lifts, fractional exits and restrictions keep their meanings",()=>{
  assert.deepEqual(places("혜화").filter(p=>p.lift).map(p=>p.exit),["2","3"]);
  assert.deepEqual(places("서울").filter(p=>p.lift).map(p=>p.exit),["2","3","4","12"]);
  assert.ok(places("서울").some(p=>p.exit==="9-1"));
  assert.ok(places("상왕십리").find(p=>p.exit==="1-1").lift);
  assert.deepEqual(places("삼성").filter(p=>p.closureOnMap).map(p=>p.exit),["6","7"]);
  const city=places("시청");
  const between=city.find(p=>p.type==="between");
  for (const exit of ["1","2"]) {
    const marker=city.find(p=>p.exit===exit);
    assert.equal(marker.nearby,between);
    assert.equal(marker.lift,undefined);
  }
  assert.equal(between.lift.line,"1");
  assert.deepEqual(planLifts(planFor("도곡")),[]);
  assert.equal(places("도곡").filter(p=>p.lift).length,0);
  assert.equal(places("도곡").find(p=>p.room).floor,"B2");
});

test("Seoul separates a map-only symbol, escalators and the AREX passage from registered lifts",()=>{
  const exits=places("서울").filter(p=>p.exit);
  assert.deepEqual(exits.filter(p=>p.escalator).map(p=>p.exit),["1","9-1"]);
  const one=exits.find(p=>p.exit==="1");
  assert.ok(one.drawnLift);
  assert.equal(one.lift,undefined);
  const passage=exits.find(p=>p.exit==="15");
  assert.equal(passage.passage,"arex");
  assert.deepEqual(exitFloors(passage),["B1"]);
  assert.equal(waypointTitle(passage,createTranslator("en")),"Exit 15 · Airport Railroad");
  assert.equal(places("이촌").find(p=>p.exit==="4").passage,"gyeongui");
  assert.deepEqual(places("고속터미널").filter(p=>p.viaLine==="9").map(p=>p.exit),["8-1","8-2"]);
});

test("an elevated street lift and an underground pair identify both nearby exits",()=>{
  for (const [name,numbers,hall] of [["시청",["1","2"],"B1"],["옥수",["4","5"],"3F"],
    ["하남시청",["5","6"],"B1"],["한성대입구",["3","4"],"B1"]]) {
    const points=places(name);
    const lift=points.find(p=>p.type==="between");
    assert.equal(lift.hall,hall,name);
    assert.deepEqual(points.filter(p=>p.nearby===lift).map(p=>p.exit),numbers,name);
    assert.equal(lift.near,name==="옥수");
  }
});

test("the selected door sign labels only its own line's mapped elevator",()=>{
  const plan=planFor("동대문역사문화공원");
  const marker=waypointsFor(plan,{line:"2",id:"내부#2",door:"3-2"}).find(p=>p.type==="boarding");
  assert.equal(marker.floor,"B2");
  assert.equal(marker.lift.line,"2");
  assert.equal(marker.x,marker.lift.x);
  assert.equal(marker.z,marker.lift.z);
  assert.equal(waypointTitle(marker,createTranslator("en")),"Line 2 elevator near 3-2");
  assert.equal(waypointsFor(plan,{line:"4",id:"내부#2",door:"3-2"}).some(p=>p.type==="boarding"),false);
  assert.equal(waypointsFor(plan,{line:"2",id:"내부#2"}).some(p=>p.type==="boarding"),false);
  assert.equal(waypointsFor(plan).some(p=>p.type==="boarding"),false);
});

test("concourses have one top surface and leave openings for stairs and lift shafts",()=>{
  const wing=[0,0,10,6], annex=[4,0,6,4], opening=[0,0,2,2];
  const tiles=floorTiles([wing,annex],[opening]);
  assert.equal(tiles.reduce((area,[,,w,d])=>area+w*d,0),60+8-4);
  assert.ok(!includes(tiles,0,0));
  for (const [i,[x,z,w,d]] of tiles.entries()) {
    assert.ok(w>0 && d>0);
    for (const [a,b,c,e] of tiles.slice(i+1)) {
      assert.ok(Math.abs(a-x)>=(w+c)/2 || Math.abs(b-z)>=(d+e)/2);
    }
  }
});

test("phone and landscape views contain the whole model and isolate every named floor",()=>{
  const camera=new T.OrthographicCamera(-1,1,1,-1,.1,480);
  const unit=new T.Box3(new T.Vector3(-.5,-.5,-.5),new T.Vector3(.5,.5,.5));
  const shape=new T.Box3(), matrix=new T.Matrix4(), view=new T.Matrix4(), target=new T.Vector3();
  for (const plan of stationPlans) {
    const root=new T.Group();
    const bounds=buildPlan(root,plan);
    assert.ok(!bounds.isEmpty(),plan.id);
    for (const floor of ["",...plan.floors]) {
      showFloor(root,floor);
      const visible=root.children.filter(mesh=>mesh.visible);
      assert.ok(visible.length,plan.id+" "+floor);
      if (floor) assert.ok(visible.every(mesh=>mesh.userData.floors[0]===floor &&
        [undefined,"landing"].includes(mesh.userData.floors[1])),plan.id+" "+floor);
      for (const [width,height] of [[320,435],[420,244]]) {
        framePlan(root,camera,target,plan,width,height,{floor});
        view.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
        for (const mesh of visible) for (let i=0;i<mesh.count;i++) {
          mesh.getMatrixAt(i,matrix);
          shape.copy(unit).applyMatrix4(matrix.premultiply(view));
          assert.ok(shape.min.x>=-1 && shape.max.x<=1 && shape.min.y>=-1 && shape.max.y<=1 &&
            shape.min.z>=-1 && shape.max.z<=1,plan.id+" "+floor+" "+width);
        }
      }
    }
  }
});

test("street stairs reach the hall at a walking pitch and leave the elevator clear",()=>{
  for (const plan of stationPlans) {
    const lifts=planLifts(plan);
    const {entrances,pavement,wells}=streetLayout(plan,lifts);
    const sidewalk=floorTiles(pavement,wells);
    for (const [i,p] of entrances.entries()) {
      const note=plan.id+" exit "+p.exit;
      assert.equal(Number(!!p.ux)+Number(!!p.uz),1,note);
      assert.ok(p.length>0 && Math.abs(p.dy)/p.length<=.75,note);
      assert.ok(includes(plan.halls[p.hall],p.hallX,p.hallZ),note);
      for (const side of [-1.18,1.18]) {
        assert.ok(includes([p.apron],p.hallX-p.ux*.25-side*p.uz,p.hallZ-p.uz*.25+side*p.ux),note);
      }
      for (const other of entrances.slice(i+1)) {
        if (other.floor!==p.floor || other.rise!==p.rise) continue;
        assert.ok(Math.max(Math.abs(p.x-other.x),Math.abs(p.z-other.z))>=3.2,note+" near "+other.exit);
      }
      if (!p.rise && !p.passage) {
        assert.ok(includes(sidewalk,p.x+.6*p.ux,p.z+.6*p.uz),note);
        if (p.dy>0) assert.ok(!includes(sidewalk,p.x-p.ux,p.z-p.uz),note);
      }
      for (const lift of lifts) {
        if (![lift.upper,lift.lower].includes(p.hall)) continue;
        const dx=lift.x-p.hallX,dz=lift.z-p.hallZ;
        const run=dx*p.ux+dz*p.uz;
        if (run<=-1 || run>=p.length+1) continue;
        assert.ok(Math.abs(dx*p.uz-dz*p.ux)>2.16,note+" crosses lift "+lift.id);
      }
    }
  }
});

test("an exit close-up frames both ends and its lift on a phone",()=>{
  const camera=new T.OrthographicCamera(-1,1,1,-1,.1,480);
  for (const plan of stationPlans) {
    for (const focus of waypointsFor(plan).filter(p=>p.hall)) {
      const model=new T.Group(),note=plan.id+" "+focus.id;
      buildPlan(model,plan,focus);
      showFloor(model,"",undefined,undefined,focus);
      const layers=new Set(exitFloors(focus));
      for (const m of model.children.filter(m=>m.visible)) {
        const [a,b]=m.userData.floors;
        assert.ok(layers.has(a) && (!b || b==="landing" || layers.has(b)),note);
      }
      for(const [w,h] of [[320,412],[430,255]]) {
        framePlan(model,camera,new T.Vector3(),plan,w,h,{focus});
        const y=floorHeight(plan,focus.floor)+(focus.rise||0);
        const points=[[focus.hallX,floorHeight(plan,focus.hall),focus.hallZ],[focus.x,y+2.7,focus.z]];
        const lift=focus.lift || focus.nearby?.lift || focus.drawnLift;
        if (lift) {
          points.push([lift.x,floorHeight(plan,lift.upper)+2.85,lift.z]);
          if (layers.has(lift.lower)) points.push([lift.x,floorHeight(plan,lift.lower),lift.z]);
        }
        if (focus.type==="between") {
          for (const p of waypointsFor(plan).filter(p=>p.nearby?.id===focus.id))
            points.push([p.x,floorHeight(plan,p.floor)+p.rise+2.7,p.z]);
        }
        for(const coords of points) {
          const v=new T.Vector3(...coords).project(camera);
          assert.ok(Math.abs(v.x)<.94 && Math.abs(v.y)<.91,note+" at "+w);
        }
      }
    }
  }
});

test("crowded pins preserve the selected room, respect controls and do not share touch targets",()=>{
  const crowded=[
    {id:"exit",type:"exit",left:160,top:160},
    {id:"lift",type:"exit",lift:{},left:162,top:158},
    {id:"room",type:"room",left:160,top:160},
    {id:"office",type:"reference",left:160,top:160,width:114},
    {id:"off",type:"exit",left:-1,top:160},
    {id:"control",type:"exit",left:50,top:38},
  ];
  const labels=visibleLabels(crowded,320,355,"room");
  assert.equal(labels[0].id,"room");
  assert.ok(labels.some(p=>p.id==="lift" && (p.dx || p.dy)));
  assert.ok(labels.some(p=>p.id==="office"));
  assert.ok(labels.every(p=>!["off","control"].includes(p.id)));
  for (const [i,p] of labels.entries()) for (const other of labels.slice(i+1)) {
    assert.ok(Math.abs(p.top-other.top)>=44 || Math.abs(p.left-other.left)>=((p.width || 44)+(other.width || 44))/2);
  }
});
