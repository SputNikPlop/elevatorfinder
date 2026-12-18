import assert from "node:assert/strict";
import test from "node:test";
import * as T from "three";
import { buildStation, buildStreet, buildWaypoints, frameStation, onLandmarkTap } from "./stationScene.js";
import { landingDistance, liftMotion } from "./liftMotion.js";
import { stationPlans } from "./stationPlans.js";
import { buildPlan, showFloor } from "./stationPlanScene.js";
import { releaseRenderer } from "./stationMeshes.js";

test("closing a viewer releases its WebGL context without invalidating a canvas still in use",()=>{
  for (const [isConnected,lost] of [[false,false],[true,false],[false,true]]) {
    const calls=[];
    releaseRenderer({
      domElement:{isConnected},
      getContext:()=>({isContextLost:()=>lost}),
      dispose:()=>calls.push("dispose"),
      forceContextLoss:()=>calls.push("release"),
    });
    assert.deepEqual(calls,!isConnected && !lost ? ["dispose","release"] : ["dispose"]);
  }
});

test("orbiting and pinching never trigger a landmark tap, even when ending over the start", () => {
  const canvas = new EventTarget();
  let taps = 0;
  const detach = onLandmarkTap(canvas, () => taps++);
  function pointer(type,x = 0,id = 1) {
    canvas.dispatchEvent(Object.assign(new Event(type), {
      clientX:x, clientY:0, button:0, pointerId:id, isPrimary:id === 1,
    }));
  }
  pointer("pointerdown");
  pointer("pointermove",60);
  pointer("pointermove",0);
  pointer("pointerup");
  pointer("pointerdown");
  pointer("pointerdown",0,2);
  pointer("pointerup",0,2);
  pointer("pointerup");
  pointer("pointerdown");
  pointer("pointercancel");
  pointer("pointerup");
  assert.equal(taps,0);
  pointer("pointerdown");
  pointer("pointerup",2);
  assert.equal(taps,1);
  detach();
  pointer("pointerdown");
  pointer("pointerup");
  assert.equal(taps,1);
});

// Instanced station blocks are axis-aligned, including the mirrored train door.
// Shared edges and opposing faces at a joint are fine. Two different finishes
// facing the camera over the same area at the same depth will flicker.
function checkFaces(scene, planView=false) {
  const faces = new Map();
  const matrix = new T.Matrix4();
  const color = new T.Color();
  scene.updateMatrixWorld();
  scene.traverse(mesh => {
    if (!mesh.isInstancedMesh || mesh.geometry.type !== "BoxGeometry") return;
    if (planView && !mesh.visible) return;
    mesh.geometry.computeBoundingBox();
    for (let i = 0; i < mesh.count; i++) {
      mesh.getMatrixAt(i, matrix);
      // A tilted railing's bounding box does not describe its face planes.
      if (planView && [1,2,4,6,8,9].some(j=>Math.abs(matrix.elements[j])>1e-7)) continue;
      mesh.getColorAt(i, color);
      const box = mesh.geometry.boundingBox.clone().applyMatrix4(matrix.premultiply(mesh.matrixWorld));
      const finish = color.getHexString();
      for (const axis of ["x", "y", "z"]) {
        for (const side of ["min", "max"]) {
          const plane = [axis, side, box[side][axis].toFixed(5)].join(" ");
          const others = faces.get(plane) ?? [];
          for (const other of others) {
            if (finish === other.finish) continue;
            const overlap = box.clone().intersect(other.box).getSize(new T.Vector3());
            const area = ["x", "y", "z"].filter(a => a !== axis).every(a => overlap[a] > 1e-5);
            assert.ok(!area, `Overlapping #${finish} and #${other.finish} faces on ${plane}`);
          }
          others.push({ box, finish });
          faces.set(plane, others);
        }
      }
    }
  });
  assert.ok(faces.size > 0);
}

test("station models have no coincident aligned finishes in overview and single-floor views",()=>{
  for (const plan of stationPlans) {
    const root=new T.Group();
    buildPlan(root,plan);
    for (const floor of ["",...plan.floors]) {
      showFloor(root,floor);
      checkFaces(root,true);
    }
  }
});

test("station and street finishes do not share exposed planes", () => {
  const platform = new T.Group(), street = new T.Group();
  const { lifts, door } = buildStation(platform);
  const elevator = buildStreet(street);
  for (const layout of ["indoor","platform"]) {
    const floor = new T.Group();
    const lift = buildStreet(floor,layout);
    checkFaces(floor);
    lift.setPose(liftMotion(1));
    checkFaces(floor);
  }
  checkFaces(platform);
  door.scale.z = -1;
  checkFaces(platform);
  checkFaces(street);
  for (const car of [...lifts,elevator]) car.setPose(liftMotion(1));
  checkFaces(platform);
  checkFaces(street);
});

function cutawayPoints(scene) {
  const points = [];
  const matrix = new T.Matrix4();
  scene.updateMatrixWorld();
  scene.traverseVisible(mesh => {
    if (!mesh.isInstancedMesh) return;
    mesh.geometry.computeBoundingBox();
    const {min,max} = mesh.geometry.boundingBox;
    for (let i=0;i<mesh.count;i++) {
      mesh.getMatrixAt(i,matrix);
      matrix.premultiply(mesh.matrixWorld);
      for (const x of [min.x,max.x]) for (const y of [min.y,max.y]) for (const z of [min.z,max.z])
        points.push(new T.Vector3(x,y,z).applyMatrix4(matrix));
    }
  });
  return points;
}

test("the default camera fits the entire cutaway on phones, tablets and preview cards", () => {
  const camera = new T.OrthographicCamera(-1,1,1,-1,1,100);
  const target = new T.Vector3(), p = new T.Vector3();
  for (const layout of ["station","platform","street","indoor"]) {
    const scene = new T.Group();
    const model = layout==="station" ? buildStation(scene) : buildStreet(scene,layout);
    const points = cutawayPoints(scene);
    const views = layout==="station"
      ? [{side:"dongdaemun"},{side:"hansung"},{side:"unknown"}]
      : [{segment:"baseWalk",phase:0},{segment:"street",phase:.52},{segment:"street",phase:1},{segment:"street",phase:1,exit:"2"}];
    for (const state of views) {
      const rise = state.segment==="street" ? liftMotion(state.phase).rise*model.height : 0;
      for (const [w,h,inset] of [[320,350,60],[375,572,60],[451,308,60],[672,552,60],[632,394,0]]) {
        frameStation(camera,target,w,h,layout,state,rise,false,inset);
        camera.lookAt(target);
        camera.updateMatrixWorld();
        const bounds = new T.Box3();
        for (const point of points) bounds.expandByPoint(p.copy(point).project(camera));
        const msg = JSON.stringify({layout,state,w,h,bounds});
        assert.ok(bounds.min.x > -1 && bounds.max.x < 1,msg);
        const clear = 1-2*Math.min(inset,54)/h;
        assert.ok(bounds.min.y > -clear && bounds.max.y < clear,msg);
        assert.ok(bounds.max.x-bounds.min.x > 1.55 || w>h,msg);
      }
    }
  }
});

test("preview follows the route without moving the confirmed pin or bypassing depth", () => {
  const scene = new T.Scene();
  const markers = buildWaypoints(scene, () => new T.Texture());
  const camera = new T.OrthographicCamera();
  const pin = scene.getObjectByName("pin");
  const rider = scene.getObjectByName("preview");
  const start = [1.35,.18,3.96];
  const update = (step,phase,reduced=false) =>
    markers.update({ segment:"walk", step, phase, reduced }, 1, .04, start, camera);
  update("arrive",0);
  const confirmed = pin.position.clone();
  const initial = rider.position.clone();
  update("arrive",1);
  const transition = rider.position.clone();
  assert.ok(initial.distanceTo(transition) > 1);
  update("find",0);
  assert.ok(rider.position.equals(transition));
  update("find",.85);
  assert.ok(rider.position.distanceTo(transition) > 1);
  assert.ok(pin.position.equals(confirmed));
  scene.traverse(obj => {
    if (obj.material) assert.equal(obj.material.depthTest, true);
  });
  update("find",.85,true);
  assert.equal(rider.visible, false);
  markers.dispose();
});

test("platform and reverse walks meet the cabin threshold on the correct floor", () => {
  const scene = new T.Scene();
  const lift = buildStreet(scene,"platform");
  const camera = new T.OrthographicCamera();
  const markers = buildWaypoints(scene,()=>new T.Texture(),"platform");
  const rider = scene.getObjectByName("preview");
  for (const descending of [false,true]) {
    const pose = liftMotion(0,descending);
    lift.setPose(pose);
    const sample = (segment,phase) => {
      markers.update({diagram:true,segment,phase,descending},1,.04,null,camera,lift.cabin,pose);
      return rider.getWorldPosition(new T.Vector3());
    };
    const path = descending ? "topWalk" : "baseWalk";
    const first = sample(path,0);
    const last = sample(path,1);
    assert.ok(descending ? first.z === landingDistance : first.z < -3);
    assert.ok(first.x>last.x);
    assert.equal(first.y,last.y);
    assert.ok(last.distanceTo(sample("street",0))<1e-6);
  }
  markers.dispose();
});

test("doors clear the passenger before entry and stay closed while travelling", () => {
  for (const down of [false,true]) {
    for (let i=0;i<=1000;i++) {
      const pose = liftMotion(i/1000,down);
      if (pose.rise > 0 && pose.rise < 1) {
        assert.equal(pose.door,0);
        assert.equal(pose.distance,0);
        assert.equal(pose.turn,1);
      }
      if (pose.distance > .36 && pose.distance < 1.5) assert.equal(pose.door,1);
    }
  }
});

test("only the landing aligned with the cabin opens, in either direction", () => {
  const lift = buildStreet(new T.Group());
  const matrix = new T.Matrix4();
  for (const descending of [false,true]) {
    for (const phase of [0,.18,.32,.52,.72,.86,1]) {
      const pose = liftMotion(phase,descending);
      lift.setPose(pose);
      for (let i=0; i<4; i++) {
        lift.landings.getMatrixAt(i,matrix);
        const floor = Math.floor(i/2);
        const open = floor===pose.rise ? pose.door : 0;
        const innerEdge = Math.abs(matrix.elements[12])-matrix.elements[0]/2;
        assert.ok(Math.abs(innerEdge-(.015+.58*open))<1e-6);
        assert.ok(Math.abs(matrix.elements[13]-(floor*lift.height+1.18))<1e-6);
      }
    }
  }
});

test("turning the camera cuts away the obstructing landing and restores it on arrival", () => {
  const scene = new T.Scene();
  const lift = buildStreet(scene,"indoor");
  const camera = new T.OrthographicCamera();
  const rider = new T.Group();
  lift.cabin.add(rider);
  const faded = () => lift.group.children.filter(o=>o.material?.opacity < .5);
  const look = (x,z) => {
    camera.position.set(x,9,z);
    camera.lookAt(0,0,0);
    lift.cutaway(camera,rider);
    return faded();
  };
  lift.setPose(liftMotion(.52));
  const front = look(0,26), right = look(26,0), left = look(-26,0);
  assert.equal(front.length,1);
  assert.equal(right.length,1);
  assert.equal(left.length,1);
  assert.equal(new Set([...front,...right,...left]).size,3);
  lift.setPose(liftMotion(1));
  assert.equal(look(-26,0).length,0);
  lift.setPose(liftMotion(.52));
  lift.cutaway(camera,null);
  assert.equal(faded().length,0);
});

test("an outage removes both the moving preview and the walking target", () => {
  const scene = new T.Scene();
  const lift = buildStreet(scene);
  const markers = buildWaypoints(scene, () => new T.Texture());
  const camera = new T.OrthographicCamera();
  for (const segment of ["baseWalk","street"]) {
    markers.update({diagram:true,segment,phase:.2,outage:true},1,.04,null,camera,lift.cabin,liftMotion(.2));
    assert.equal(scene.getObjectByName("preview").visible,false);
    assert.equal(scene.getObjectByName("target").visible,false);
    scene.traverseVisible(obj=>assert.ok(!obj.isLine2));
  }
  markers.dispose();
});

test("the traveler walks through the door, rides inside the car and exits on the other floor", () => {
  const scene = new T.Group();
  const station = buildStation(scene);
  const street = buildStreet(scene);
  const markers = buildWaypoints(scene, () => new T.Texture());
  const rider = scene.getObjectByName("preview");
  const camera = new T.OrthographicCamera();
  for (const lift of [...station.lifts,street]) {
    const {cabin,s} = lift;
    for (const descending of [false,true]) {
      const segment = lift === street ? "street" : "rise";
      const sample = phase => {
        const pose = liftMotion(phase, descending);
        lift.setPose(pose);
        markers.update({segment,phase,descending},s,.04,null,camera,cabin,pose);
        assert.equal(rider.parent,cabin);
        assert.ok(rider.visible);
        return rider.getWorldPosition(new T.Vector3());
      };
      const start = sample(0);
      const inside = sample(.35);
      assert.ok(Math.abs((start.z-inside.z)*s-landingDistance)<1e-5);
      assert.equal(inside.y,start.y);
      const middle = sample(.52);
      assert.ok(Math.abs(middle.y-(lift.height/2+.045))<1e-5);
      assert.equal(middle.z,inside.z);
      assert.ok(Math.abs(rider.position.z)<1e-5);
      const end = sample(1);
      assert.ok(Math.abs(end.z-start.z)<1e-5);
      assert.ok(Math.abs(end.y-start.y-(descending?-lift.height:lift.height))<1e-5);
    }
  }
  markers.dispose();
});
