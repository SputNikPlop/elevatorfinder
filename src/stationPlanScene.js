import * as T from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { planLifts } from "./stationPlans.js";
import { roomsForStation } from "./nursingRooms.js";
import { createTraveler, fadeMaterial, releaseRenderer } from "./stationMeshes.js";
import { exitFloors, exitPoints, floorHeight, lineColors, visibleLabels } from "./stationWaypoints.js";
import { buildEntrance, canopyOffset, streetLayout } from "./stationExits.js";
import { roomEntrance } from "./roomRoutes.js";
import { buildRoomWalk, foregroundTrains, frameRoomWalk } from "./roomWalkScene.js";

const ink=0x213e49, edge=0x8fa8a8, cream=0xf7f2e1, yellow=0xf7b42b, jade=0x087961, plum=0x743b9b;
const roomHeight=2.55;

// Tessellate the union of overlapping rectangular wings. A single finish per
// tile avoids coplanar surfaces at concourse intersections. Openings are kept
// for the shafts that pass through this level.
export function floorTiles(wings,holes=[]) {
  const edges = (i)=>[...new Set([...wings,...holes].flatMap(r=>[r[i]-r[i+2]/2,r[i]+r[i+2]/2]))].sort((a,b)=>a-b);
  const xs=edges(0), zs=edges(1), tiles=[];
  for (let j=1;j<zs.length;j++) {
    let last;
    for (let i=1;i<xs.length;i++) {
      const x=(xs[i-1]+xs[i])/2, z=(zs[j-1]+zs[j])/2;
      const contains=([cx,cz,w,d])=>Math.abs(x-cx)<w/2 && Math.abs(z-cz)<d/2;
      if (!wings.some(contains) || holes.some(contains)) {last=null;continue;}
      if (last) {
        const west=last[0]-last[2]/2;
        last[0]=(xs[i]+west)/2;
        last[2]=xs[i]-west;
      } else {
        last=[x,z,xs[i]-xs[i-1],zs[j]-zs[j-1]];
        tiles.push(last);
      }
    }
  }
  return tiles;
}

function slab(box,x,y,z,w,d,color=cream) {
  box(edge,x,y-.41,z,w,.54,d);
  box(color,x,y-.07,z,w,.14,d);
}

function platform(box,p,y,openings,train) {
  // Local X follows the rails. Across platforms cross a different line.
  const align = add=>(color,x,h,z,w,b,d)=>p.across
    ? add(color,p.x+z,y+h,p.z+x,d,b,w)
    : add(color,p.x+x,y+h,p.z+z,w,b,d);
  const place=align(box);
  const { length, shape }=p;
  const color=lineColors[p.line] || ink;
  const holes=openings.map(([x,z,w,d])=>p.across ? [z-p.z,x-p.x,d,w] : [x-p.x,z-p.z,w,d]);
  const tiles=shape==="island" ? [[0,6.4,[-1,1]]] : shape==="doubleIsland"
    ? [[-3.5,4,[-1,1]],[3.5,4,[-1,1]]] : [[-5.3,5.2,[1]],[5.3,5.2,[-1]]];
  for (const [z,depth,sides] of tiles) {
    const finish=new T.Color(color).lerp(new T.Color(0xffffff),.73);
    for (const [cx,cz,w,d] of floorTiles([[0,z,length,depth]],holes)) slab(place,cx,0,cz,w,d,finish);
    for (const s of sides) {
      const rim=z+s*depth/2;
      place(color,0,-.31,rim+s*.023,length,.4,.045);
      place(yellow,0,.038,rim-s*.37,length,.075,.22);
      for(let i=-length/2+1;i<length/2;i+=2) place(cream,i,.036,rim-s*.72,1.1,.07,.12);
    }
  }
  const tracks=shape==="island" ? [-4.6,4.6] : shape==="doubleIsland" ? [-6.85,-.72,.72,6.85] : [-1.32,1.32];
  for (const [index,z] of tracks.entries()) {
    const thin=shape==="doubleIsland" && Math.abs(z)<1;
    place(0x587075,0,-.62,z,length,.33,thin?1.4:2.57);
    for (let i=-length/2+.58;i<length/2;i+=1.18) place(0x394e57,i,-.42,z,.21,.1,thin?1.35:2);
    for (const sign of [-1,1]) place(0xb6c6c3,0,-.28,z+sign*(thin?.46:.69),length,.14,.12);
    if (thin) continue;
    // Leave some of each track exposed so the platform arrangement reads
    // at phone sizes, including the two islands on Seongsu's upper deck.
    const sign=index===0 ? 1 : -1;
    const car=align(train(index));
    for (let i=0;i<2;i++) {
      const x=sign*(length/2-5.7-8.8*i);
      car(ink,x,.015,z,8.45,.36,2);
      car(0xd4e0e1,x,1.08,z,8.57,1.91,2.21);
      car(0xf4f7ee,x,2.12,z,8.48,.17,2.18);
      for (const dx of [-2.3,2.3]) car(0xa8c0c2,x+dx,2.27,z,1.6,.15,1.34);
      for (const s of [-1,1]) {
        const face=z+s*1.111;
        car(color,x,.51,face,8.55,.19,.055);
        for (const dx of [-3.45,0,3.45]) car(ink,x+dx,1.32,face,dx ? 1.27 : 2.25,.68,.05);
        for (const dx of [-2,2]) {
          car(0x97adb2,x+dx,.99,face,1.26,1.69,.094);
          for (const offset of [-.31,.31]) car(ink,x+dx+offset,1.31,face+s*.056,.41,.67,.036);
        }
        car(ink,x+4.3*s,1.33,z,.053,.68,1.82);
        car(yellow,x+4.31*s,.65,z,.06,.11,1.58);
      }
    }
  }
}

function steps(box,a,b) {
  const [x,y,z]=a, dx=b[0]-x,dy=b[1]-y,dz=b[2]-z;
  const yaw=-Math.atan2(dz,dx), length=Math.hypot(dx,dz);
  const n=Math.max(10,Math.round(Math.abs(dy)*1.68));
  const step=length/n, width=1.72;
  for (let i=0;i<n;i++) {
    const k=(i+.5)/n;
    const h=y+dy*k;
    box(i%2===0 ? 0xd9ded6 : 0xb0bfbe,x+dx*k,h-.24,z+dz*k,step,Math.abs(dy)/n+.12,width,yaw);
  }
  // A continuous sloped rail marks each side of the open stair.
  for (const s of [-1,1]) {
    const px=(x+b[0])/2+Math.sin(yaw)*s*width/2;
    const pz=(z+b[2])/2+Math.cos(yaw)*s*width/2;
    for (const [h,color,w] of [[-.34,edge,.32],[.51,ink,.13]])
      box(color,px,(y+b[1])/2+h,pz,Math.hypot(length,dy),w,.16,yaw,Math.atan2(dy,length));
    for (const t of [-.43,-.17,.17,.43]) box(ink,px+dx*t+Math.sin(yaw)*s*.064,y+dy*(t+.5)+.16,
      pz+dz*t+Math.cos(yaw)*s*.064,.09,.72,.09);
  }
}

function elevator(box,x,z,from,to,stops,street) {
  const h=to-from+2.6;
  for(const dx of [-.89,.89]) for(const dz of [-.89,.89])
    box(0x0d6859,x+dx,from+h/2,z+dz,.16,h,.16);
  box(0x77cfaa,x,from+h/2,z,1.6,h,1.6);
  for(const y of [from,...stops,to]) {
    box(jade,x,y+2.27,z,1.95,.27,1.95);
    for(const s of [-1,1]) {
      box(0x336860,x+s*.36,y+1,z+.85,.64,1.91,.09);
      box(0xc7f3d6,x+s*.36,y+1.34,z+.91,.5,.76,.048);
    }
  }
  if (street!==undefined) {
    // Glazed street pavilion. The side windows distinguish it from the
    // shaft below, even when the doors face away from the camera.
    for (const s of [-1,1]) {
      box(0x2a6963,x+s*.82,street+1.32,z,.064,1.32,1.55);
      box(0xb0e4db,x+s*.867,street+1.32,z,.046,1.12,1.42);
      box(jade,x+s*.9,street+1.32,z,.045,1.14,.075);
    }
    box(0x2a6963,x,street+1.32,z-.82,1.55,1.32,.064);
    box(0xb0e4db,x,street+1.32,z-.867,1.42,1.12,.046);
    box(jade,x,street+1.32,z-.9,.075,1.14,.045);
  }
  box(0xb2f4c7,x,to+2.61,z,2.07,.28,2.07);
  box(jade,x-.51,to+2.79,z,.29,.08,1.23);
  box(jade,x+.51,to+2.792,z,.29,.082,1.23);
}

function kiosk(box,x,y,z,type) {
  if (type==="inside") {
    // One office with a reception window and a recessed purple doorway.
    // An open front makes the room inside visible from the concourse.
    box(0x277594,x,y+2.31,z,4.08,.31,2.53);
    box(0xbed8d9,x,y+2.53,z,3.82,.13,2.26);
    box(0xd5e2e3,x,y+1.08,z-1.02,3.91,2.16,.27);
    for (const dx of [-1.82,1.82]) box(0xd5e2e3,x+dx,y+1.08,z,.27,2.16,2.24);
    box(0xf3e0ff,x-.72,y+1.04,z-.52,1.91,2.08,.6);
    box(plum,x-.72,y+.98,z-.14,1.23,1.96,.16);
    box(0xd6b8ec,x-.72,y+.91,z-.02,1.04,1.82,.08);
    box(ink,x-.34,y+.88,z+.043,.08,.3,.045);
    box(0x277594,x+.94,y+.52,z+.77,1.48,1.04,.71);
    box(0xc6eae9,x+.97,y+1.15,z+.77,1.7,.22,.83);
    box(ink,x+.97,y+1.55,z+.8,.76,.53,.12);
    box(0x99cdd3,x+.97,y+1.55,z+.88,.61,.38,.055);
    box(plum,x-.7,y+2.33,z+1.29,1.65,.34,.07);
    return;
  }
  const nursing=type==="room", color=nursing ? plum : type==="office" ? 0x277594 : 0x4c757b;
  box(nursing ? 0xe8dbee : 0xd5e2e3,x,y+1.08,z,2.65,2.16,1.99);
  box(color,x,y+2.28,z,2.81,.25,2.14);
  box(nursing ? 0xc69ce4 : 0xabc8c8,x,y+2.48,z,2.53,.15,1.87);
  box(ink,x-.58,y+.95,z+1.033,.88,1.9,.075);
  box(nursing ? 0xccafe6 : 0xb4e3e5,x-.58,y+1.24,z+1.088,.69,.89,.035);
  box(color,x+.58,y+1.41,z+1,.89,.74,.055);
  if (type==="restroom") {
    for (const dx of [.4,.74]) {
      box(cream,x+dx,y+1.59,z+1.04,.1,.1,.035);
      box(cream,x+dx,y+1.35,z+1.04,.16,.28,.035);
    }
  } else {
    box(cream,x+.58,y+1.31,z+1.04,.14,.31,.035);
    box(cream,x+.58,y+1.58,z+1.04,.14,.14,.035);
  }
  if(nursing) {
    box(plum,x,y+2.59,z,1.29,.08,1.29);
    box(cream,x,y+2.65,z,.6,.052,.56);
  }
}

function gates(box,x,y,z,across) {
  // Leave a wider central passage for the traveler.
  for(const offset of [-1.5,-.7,.7,1.5]) {
    const cx=across ? x : x+offset, cz=across ? z+offset : z;
    box(edge,cx,y+.47,cz,across ? 1.14 : .38,.94,across ? .38 : 1.14);
    box(ink,cx,y+.99,cz,across ? 1.16 : .39,.1,across ? .39 : 1.16);
    box(0x8ef1aa,cx,y+1.08,cz,.24,.085,.24);
  }
}

// One instanced draw for each floor or vertical connection, including steps,
// trains and the small signs. No textures or diagram JPGs load with WebGL.
export function buildPlan(parent,plan,focus) {
  const geometry=new T.BoxGeometry(), material=new T.MeshLambertMaterial();
  const matrix=new T.Matrix4(), axis=new T.Euler(), quat=new T.Quaternion();
  const point=new T.Vector3(), scale=new T.Vector3(), bounds=new T.Box3();
  const batches=new Map(), levels=level=>floorHeight(plan,level);
  function group(...floors) {
    const key=floors.join("|");
    if (!batches.has(key)) batches.set(key,{floors,parts:[]});
    const {parts}=batches.get(key);
    return (color,x,y,z,w,h,d,yaw=0,tilt=0)=>{
      quat.setFromEuler(axis.set(0,yaw,tilt,"YXZ"));
      matrix.compose(point.set(x,y,z),quat,scale.set(w,h,d));
      parts.push({matrix:matrix.clone(),color:new T.Color(color)});
    };
  }
  let lifts=[...planLifts(plan),...(plan.connections || []).map(([lower,upper,x,z,landings])=>({lower,upper,x,z,landings}))];
  for (const {drawnLift} of Object.values(plan.exitDetails || {})) if (drawnLift) lifts.push(drawnLift);
  let street=plan;
  if (focus?.hall) {
    // A neighboring canopy can completely mask the selected stair. Keep
    // the concourse for orientation, and isolate just this street entrance.
    const shared=focus.type==="between" ? focus : focus.nearby;
    const exits=plan.exits.filter(([id])=>id===focus.exit || id===focus.a || id===focus.b);
    const sidewalks=plan.sidewalks?.filter(ids=>ids.every(id=>id===focus.a || id===focus.b));
    street={...plan,exits,sidewalks};
    const keep=focus.lift || shared?.lift || focus.drawnLift;
    lifts=lifts.filter(l=>![l.lower,l.upper].includes("1F") || (l.x===keep?.x && l.z===keep?.z));
    if (keep?.landings?.includes(focus.hall) && keep.upper===focus.floor) {
      lifts=lifts.map(l=>l.x===keep.x && l.z===keep.z ? {...l,lower:focus.hall,landings:[]} : l);
    }
  }
  const {entrances,pavement,wells}=streetLayout(street,lifts);
  const openings=floor=>{
    const holes=lifts.filter(l=>levels(l.lower)<levels(floor) && levels(l.upper)>=levels(floor))
      .map(l=>[l.x,l.z,1.91,1.91]);
    // Open the upper deck around each stair run. In a single-floor view,
    // show the first few treads below the edge instead of a floating rail.
    for (const [,to,x,z,tx,tz] of plan.stairs) {
      if (to!==floor) continue;
      const dx=tx-x, dz=tz-z;
      holes.push([tx-.32*dx,tz-.32*dz,dx ? Math.abs(dx)*.64 : 1.85,dz ? Math.abs(dz)*.64 : 1.85]);
    }
    return floor==="1F" ? [...holes,...wells] : holes;
  };
  const halls={...plan.halls};
  if (pavement.length) halls["1F"]=[...(halls["1F"] || []),...pavement];
  // Support the full stair width where a hall ends at a corner. Tessellate
  // the apron with the slab so the two finishes never overlap.
  for (const {hall,apron,passage,x,z,hallX,hallZ} of entrances) {
    halls[hall]=[...halls[hall],apron];
    if (passage) halls[hall].push([(x+hallX)/2,(z+hallZ)/2,Math.abs(x-hallX)||3,Math.abs(z-hallZ)||3]);
  }
  for (const [floor,wings] of Object.entries(halls)) {
    const box=group(floor);
    // Some transfer passages meet a different line's platform on this
    // same floor. End the concourse finish at the edge of its deck.
    const decks=plan.platforms.filter(p=>p.floor===floor).map(p=>{
      const depth=p.shape==="island" ? 11.8 : p.shape==="doubleIsland" ? 16.3 : 15.8;
      return p.across ? [p.x,p.z,depth,p.length] : [p.x,p.z,p.length,depth];
    });
    for (const [x,z,w,d] of floorTiles(wings,[...openings(floor),...decks])) {
      slab(box,x,levels(floor),z,w,d,floor==="1F" ? 0xceddd6 : cream);
    }
  }
  for (const p of plan.platforms) platform(group(p.floor),p,levels(p.floor),openings(p.floor),
    index=>group(p.floor,undefined,"train",p.line,index));
  for (const [from,to,x,z,tx,tz] of plan.stairs) {
    steps(group(from,to),[x,levels(from),z],[tx,levels(to),tz]);
    const landing=group(to,"landing");
    for (let i=0;i<6;i++) {
      const k=(i+.5)*.64/6;
      landing(i ? 0xb2c3c4 : yellow, tx+(x-tx)*k,levels(to)-i*.13-.075,tz+(z-tz)*k,
        tx===x ? 1.82 : Math.abs(tx-x)*.64/6,.14,tz===z ? 1.82 : Math.abs(tz-z)*.64/6);
    }
  }
  for (const [floor,x,z,axis] of plan.gates) gates(group(floor),x,levels(floor),z,axis);
  for (const {lower,upper,x,z,landings=[]} of lifts) {
    elevator(group(lower,upper),x,z,levels(lower),levels(upper),landings.map(levels),
      lower==="1F" || upper==="1F" ? levels("1F") : undefined);
    for (const floor of plan.floors.slice(plan.floors.indexOf(lower),plan.floors.indexOf(upper)+1)) {
      // Isolate each shaft so a moving cabin can replace just its own
      // landing without hiding other elevators on the same level.
      const box=group(floor,"landing",x,z,floor===lower ? upper : floor===upper ? lower : undefined);
      const y=levels(floor);
      if (floor!==lower && floor!==upper && !landings.includes(floor)) {
        box(edge,x,y+.83,z,1.91,1.86,1.91);
        continue;
      }
      box(jade,x,y+1.08,z,1.9,2.16,1.9);
      box(0x9be7c6,x,y+2.27,z,2.06,.23,2.06);
      box(ink,x,y+1.02,z+.96,1.32,1.98,.053);
      for(const dx of [-.33,.33]) box(0xbce4ce,x+dx,y+1.04,z+1,.6,1.91,.048);
    }
  }
  for (const p of entrances) buildEntrance(group,p,plan.closureOnMap?.includes(p.exit));
  for (const [floor,x,z] of plan.offices) kiosk(group(floor),x,levels(floor),z,"office");
  for (const [floor,x,z] of plan.restrooms) kiosk(group(floor),x,levels(floor),z,"restroom");
  for (const [floor,x,z] of plan.signs || []) {
    const box=group(floor);
    for (const dx of [-1,1]) box(ink,x+dx,levels(floor)+1,z,.11,2,.11);
    box(ink,x,levels(floor)+2.24,z,2.55,.62,.19);
    box(yellow,x,levels(floor)+2.24,z+.1,2.35,.43,.06);
  }
  const rooms=roomsForStation(plan.station);
  for (const [line,floor,x,z] of plan.rooms) {
    const inside=rooms.find(room=>room.line===line)?.viaOffice;
    kiosk(group(floor),x,levels(floor),z,inside ? "inside" : "room");
  }

  for (const {parts,floors} of batches.values()) {
    const mesh=new T.InstancedMesh(geometry,material,parts.length);
    parts.forEach(({matrix,color},i)=>{
      mesh.setMatrixAt(i,matrix); mesh.setColorAt(i,color);
    });
    mesh.userData.floors=floors;
    mesh.visible=floors[1]!=="landing";
    mesh.computeBoundingBox();
    bounds.union(mesh.boundingBox);
    parent.add(mesh);
  }
  return bounds;
}

export function showFloor(model,floor,activeLift,cutaway,exit) {
  const slice=exit?.hall && !floor ? new Set(exitFloors(exit)) : null;
  const shaft=exit?.lift || exit?.nearby?.lift || exit?.drawnLift;
  const moving=Array.isArray(activeLift) ? activeLift : activeLift ? [activeLift] : [];
  for (const mesh of model.children) {
    const [base,other,x,z,mate]=mesh.userData.floors;
    // At a selected exit, remove the train decks that would obscure its
    // approach. Keep the matching street and concourse landings together.
    if (slice) mesh.visible=slice.has(base) && (!other ||
      (other==="landing" ? !slice.has(mate) && !(shaft && x===shaft.x && z===shaft.z) : slice.has(other)));
    else if (!floor) mesh.visible=other!=="landing";
    else mesh.visible=base===floor && (!other || other==="landing") &&
      !moving.some(l=>x===l.x && z===l.z) && !cutaway?.has(mesh);
  }
}

function placeY(plan,p) {
  if (p.type==="reference") return floorHeight(plan,p.floor)+(p.kind==="gates" ? 1.1 : p.kind==="lift" ? 2.82 : roomHeight);
  return floorHeight(plan,p.floor)+(p.rise || 0)+(p.type==="platform" ? 1 : p.type==="room" ? roomHeight : 2.7);
}

// Fit the geometry on screen, not its axis-aligned world box. This matters
// for long offset interchanges like Seoul Station. Only run on view changes.
export function framePlan(model,camera,target,plan,width,height,selection,options={}) {
  const { floor, focus }=selection;
  const exit=focus?.type==="exit" ? focus : null;
  const shared=focus?.type==="between" ? exitPoints(plan).filter(p=>p.exit===focus.a || p.exit===focus.b) : null;
  const elevator=focus?.lift || focus?.nearby?.lift || focus?.drawnLift;
  const portrait=width<height*.85 && !focus && !floor && !options.poster;
  const elevated=plan.landmarkOnly ? .49 : exit || shared ? .57 : focus?.room ? .64 : floor ? .86 : portrait ? .69 : .42;
  // In a portrait viewport, look along the long concourse. This gives the
  // station more screen space without clipping the far entrances.
  let azimuth=portrait ? plan.phoneAngle ?? plan.angle : plan.angle;
  if (exit) {
    // Look up the flight from the side opposite its elevator, so the shaft
    // and stairs read side-by-side rather than hiding one another.
    const dx=exit.x-exit.hallX, dz=exit.z-exit.hallZ;
    const side=elevator && dx*(elevator.z-exit.z)-dz*(elevator.x-exit.x)>=0 ? -1 : 1;
    const down=floorHeight(plan,exit.floor)<floorHeight(plan,exit.hall);
    azimuth=Math.atan2(-dx,-dz)+side*(down ? 1.98 : .94);
  } else if (shared?.length) {
    const [a]=shared;
    const down=floorHeight(plan,a.floor)<floorHeight(plan,a.hall);
    // For parallel entrances, a near-front view keeps both flights in
    // sight on either side of the common pavement.
    azimuth=Math.atan2(a.hallX-a.x,a.hallZ-a.z)+(down ? Math.PI-.3 : .075);
  }
  const view=new T.Vector3(Math.sin(azimuth)*Math.cos(elevated),Math.sin(elevated),Math.cos(azimuth)*Math.cos(elevated));
  camera.position.copy(view).multiplyScalar(180);
  camera.lookAt(0,0,0);
  camera.updateMatrixWorld();
  const bounds=new T.Box3();
  const mat=new T.Matrix4();
  const one=new T.Box3(new T.Vector3(-.5,-.5,-.5),new T.Vector3(.5,.5,.5));
  const box=new T.Box3();
  for (const mesh of model.children) {
    if (!mesh.visible) continue;
    for (let i=0;i<mesh.count;i++) {
      mesh.getMatrixAt(i,mat);
      bounds.union(box.copy(one).applyMatrix4(mat.premultiply(camera.matrixWorldInverse)));
    }
  }
  const size=bounds.getSize(new T.Vector3());
  bounds.getCenter(target).applyMatrix4(camera.matrixWorld);
  const aspect=width/height;
  const inset=options.poster ? 0 : Math.min(88,height*.24);
  const room=width>420 ? 40 : 26;
  const availability=Math.max(.46,(height-inset-32)/height);
  const widthFit=width/Math.max(width-2*(options.poster ? 5 : room),width*.65);
  const fit=Math.max((size.x+1.1)*widthFit/aspect,(size.y+1.8)/(options.poster ? 1 : availability));
  let span=fit;
  if (focus && !plan.landmarkOnly && (!focus.room || floor)) {
    target.set(focus.x,placeY(plan,focus)-1,focus.z);
    if (focus.hall) {
      target.lerp(new T.Vector3(focus.hallX,floorHeight(plan,focus.hall),focus.hallZ),.46);
      const diameter=elevator ? 16.8 : 13.8;
      const flight=new T.Vector3(focus.x-focus.hallX,placeY(plan,focus)-floorHeight(plan,focus.hall),
        focus.z-focus.hallZ).applyQuaternion(camera.quaternion.clone().invert());
      span=Math.max(Math.max(diameter,Math.abs(flight.x)+6)/aspect,
        Math.max(12.2,Math.abs(flight.y)+5)/availability);
      // Fit a pair of entrances together with its shared lift. Include the
      // actual lower door if the shaft bypasses the stair concourse.
      if (elevator) {
        const {x,z,lower,upper,landings}=elevator;
        const bottom=landings?.includes(focus.hall) ? focus.hall : lower;
        const levels=[new T.Vector3(x,floorHeight(plan,bottom),z),
          new T.Vector3(x,floorHeight(plan,upper)+2.9,z)];
        for (const p of shared || [focus]) {
          levels.push(new T.Vector3(p.x,floorHeight(plan,p.floor)+p.rise+2.7,p.z),
            new T.Vector3(p.x,floorHeight(plan,p.floor)+p.rise,p.z),
            new T.Vector3(p.hallX,floorHeight(plan,p.hall),p.hallZ));
        }
        const inv=camera.quaternion.clone().invert();
        const range=new T.Box3().setFromPoints(levels.map(p=>p.applyQuaternion(inv)));
        range.getCenter(target).applyQuaternion(camera.quaternion);
        const span3=range.getSize(new T.Vector3());
        span=Math.max(span,(span3.x+6)/aspect,(span3.y+6)/availability);
      }
    } else if (focus.type==="platform") {
      const platform=plan.platforms.find(p=>p.line===focus.line);
      const length=platform.length+5;
      const angle=azimuth+(platform.across ? Math.PI/2 : 0);
      span=Math.min(fit,Math.max((Math.abs(Math.cos(angle))*length+15)/aspect,
        (Math.abs(Math.sin(angle))*length*.8+14)/availability));
    } else span=Math.min(fit,Math.max(15/aspect,11/availability));
  }
  if (!options.poster) target.addScaledVector(new T.Vector3().setFromMatrixColumn(camera.matrixWorld,1),span*(inset-32)/(2*height));
  camera.position.copy(view).multiplyScalar(180).add(target);
  camera.zoom=1;
  camera.top=span/2;
  camera.bottom=-camera.top;
  camera.right=span*aspect/2;
  camera.left=-camera.right;
  camera.lookAt(target);
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld();
}

function disposeGroup(group) {
  const resources=new Set();
  group.traverse(obj=>{
    if(obj.isInstancedMesh) obj.dispose();
    if(obj.geometry) resources.add(obj.geometry);
    if(obj.material) resources.add(obj.material);
  });
  for(const item of resources) item.dispose();
}

export function createPlanScene(canvas,{plan,labels,fail,poster=false}) {
  const renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true});
  renderer.localClippingEnabled=true;
  renderer.setPixelRatio(Math.min(devicePixelRatio,2));
  const scene=new T.Scene();
  scene.add(new T.HemisphereLight(0xffffff,0xb9d3d4,1.8));
  const sun=new T.DirectionalLight(0xfffbea,1.75);
  sun.position.set(-6,12,5);
  scene.add(sun);
  const model=new T.Group();
  scene.add(model);
  const bounds=buildPlan(model,plan);
  let focusedEntrance;
  // The static room view and the route use the same doorway.
  const {rider}=createTraveler(scene);
  const shadow=new T.Mesh(new T.CircleGeometry(.48,24),new T.MeshBasicMaterial({color:0x637576,transparent:true,opacity:.38}));
  shadow.rotation.x=-Math.PI/2;
  scene.add(shadow);
  const grid=new T.GridHelper(210,105,0xb8cec6,0xb8cec6);
  grid.material.opacity=.13;
  grid.material.transparent=true;
  scene.add(grid);
  // The halo is anchored to the same world point as the projected marker.
  // Its depth is tested normally, so it won't appear through other floors.
  const ring=new T.Mesh(new T.RingGeometry(.79,1.04,48),new T.MeshBasicMaterial({color:plum,side:T.DoubleSide}));
  ring.rotation.x=-Math.PI/2;
  scene.add(ring);
  const camera=new T.OrthographicCamera(-1,1,1,-1,.1,480);
  const controls=new OrbitControls(camera,canvas);
  controls.maxZoom=6;
  controls.minZoom=.48;
  controls.minPolarAngle=.08;
  controls.maxPolarAngle=1.51;
  controls.screenSpacePanning=true;
  const point=new T.Vector3();
  let selection={},width=0,height=0,walk,pose,manual=false;
  function render() {
    if (!width || !height) return;
    camera.updateMatrixWorld();
    renderer.render(scene,camera);
    if (!labels) return;
    const { focus,reference,places=[] }=selection;
    const floor=pose?.floor || selection.floor;
    const drawing=walk?.route.plan || plan;
    const candidates=[];
    const pins=walk ? pose.showRoom ? [focus,reference].filter(Boolean) :
      pose.showLift ? [pose.connecting ? walk.transferMarker : walk.marker] : [] :
      focus?.type==="between" ? [focus,...places.filter(p=>p.nearby===focus)] :
      focus?.hall ? [focus,reference].filter(Boolean) :
      reference ? [...places,reference] : places;
    for (const p of pins) {
      if (floor && p.floor!==floor) {
        if (p.hall!==floor) continue;
        point.set(p.hallX,floorHeight(drawing,floor),p.hallZ).project(camera);
      } else {
        point.set(p.x,placeY(drawing,p),p.z);
        if (p.type==="exit") {
          const dx=p.x-p.hallX, dz=p.z-p.hallZ;
          const offset=canopyOffset(floorHeight(drawing,p.floor)+(p.rise||0)-floorHeight(drawing,p.hall))/Math.hypot(dx,dz);
          point.x+=offset*dx;
          point.z+=offset*dz;
        }
        point.project(camera);
      }
      const offset=p.type==="platform" ? 0 : p.type==="reference" ? 30 : 20;
      candidates.push({...p,offset,left:(point.x+1)*width/2,top:(1-point.y)*height/2-offset});
    }
    let traveler;
    if (rider.visible || pose) {
      const size=pose ? .8 : rider.scale.x;
      point.copy(pose?.position || rider.position);
      point.y+=size*.9;
      point.project(camera);
      traveler={left:(1+point.x)*width/2,top:(1-point.y)*height/2,
        radius:size*height*camera.zoom*.68/(camera.top-camera.bottom)};
    }
    const active=new Set();
    for (const p of visibleLabels(candidates,width,height,focus?.id,traveler)) {
      const el=labels.get(p.id);
      if (!el) continue;
      el.style.left=p.left+"px"; el.style.top=p.top+"px";
      const leader=p.dx || p.dy || p.type==="reference";
      el.style.setProperty("--leader",(leader ? Math.hypot(p.dx,p.offset-p.dy) : 0)+"px");
      el.style.setProperty("--turn",Math.atan2(p.offset-p.dy,-p.dx)+"rad");
      el.hidden=false;
      active.add(p.id);
    }
    for (const [id,el] of labels) if (!active.has(id)) el.hidden=true;
  }
  function fit() {
    if (!width || !height) return;
    if (pose) frameRoomWalk(camera,controls.target,width,height,pose,manual);
    else framePlan(model,camera,controls.target,plan,width,height,selection,{poster});
    if (!controls.update()) render();
  }
  function drawWalk(frame) {
    if (!walk) return;
    const {route,levels}=walk;
    const next=walk.animation.pose(frame);
    if (next.floor!==pose?.floor) {
      showFloor(levels,next.floor,walk.moving,walk.cutaway);
      grid.position.y=floorHeight(route.plan,next.floor)-1.1;
    }
    // All static batches in a plan share this material.
    fadeMaterial(levels.children[0].material,next.deckOpacity);
    pose=next;
    ring.visible=pose.showRoom;
    fit();
  }
  function clearWalk() {
    if (!walk) return;
    fadeMaterial(walk.levels.children[0].material,1);
    scene.remove(walk.group);
    disposeGroup(walk.group);
    model.visible=true;
    walk=pose=null;
  }
  function measureReference() {
    const tag=selection.reference && labels?.get("reference");
    if (tag) {
      tag.hidden=false;
      selection.reference={...selection.reference,width:tag.offsetWidth+6};
    }
  }
  // An operating report can lengthen the label while a rider is rotating
  // the station. Reflow the pins while preserving the current camera.
  function refreshReference(reference) {
    if (selection.reference?.id!==reference.id || selection.reference.kind!==reference.kind ||
      selection.reference.x!==reference.x || selection.reference.z!==reference.z) return;
    measureReference();
    render();
  }
  function update(next) {
    clearWalk();
    selection={...next};
    measureReference();
    const entrance=next.focus?.hall ? next.focus.id : undefined;
    if (entrance!==focusedEntrance) {
      focusedEntrance=entrance;
      disposeGroup(model);
      model.clear();
      buildPlan(model,plan,next.focus);
    }
    showFloor(model,next.floor,undefined,undefined,next.focus);
    grid.position.y=next.floor ? floorHeight(plan,next.floor)-1.1 : bounds.min.y-.45;
    rider.visible=shadow.visible=!!(next.focus?.room && next.floor && !next.route);
    if (rider.visible) {
      const [x,z]=roomEntrance(next.focus);
      rider.position.set(x,floorHeight(plan,next.focus.floor)+.04,z);
      rider.rotation.y=plan.angle*.7;
      rider.scale.setScalar(plan.landmarkOnly ? .94 : .82);
      shadow.position.copy(rider.position);
      shadow.position.y-=.015;
    }
    ring.visible=!!next.focus && !next.focus.hall;
    if (ring.visible) {
      const p=next.focus;
      ring.position.set(p.x,placeY(next.route?.plan || plan,p)+.19,p.z);
      ring.material.color.set(p.type==="room" ? plum : lineColors[p.line]);
    }
    const {route}=next;
    if (route) {
      const group=new T.Group();
      scene.add(group);
      let levels=model;
      if (route.plan!==plan) {
        model.visible=false;
        levels=new T.Group();
        group.add(levels);
        buildPlan(levels,route.plan);
      }
      const tag=labels?.get("walk-lift");
      if (tag) tag.hidden=false;
      const pin=(lift,floor)=>lift && {id:"walk-lift",type:"reference",kind:"lift",floor,
        x:lift.x,z:lift.z,width:(tag?.offsetWidth || 70)+6};
      const moving=[route.lift,route.transfer?.lift].filter(Boolean);
      walk={group,levels,route,moving,marker:pin(route.lift,route.from),
        transferMarker:pin(route.transfer?.lift,route.transfer?.floor),
        cutaway:foregroundTrains(levels,route),
        animation:buildRoomWalk(group,route,next.focus)};
      manual=false;
      camera.zoom=1;
      drawWalk(next.frame);
      return;
    }
    fit();
  }
  function interact() {manual=true;}
  function adjust(action) {
    if (action==="reset") {manual=false;camera.zoom=1;fit();return;}
    if (action==="left" || action==="right") {
      interact();
      camera.position.sub(controls.target).applyAxisAngle(new T.Vector3(0,1,0),action==="left" ? -.28 : .28).add(controls.target);
    } else {
      camera.zoom=T.MathUtils.clamp(camera.zoom*action,controls.minZoom,controls.maxZoom);
      camera.updateProjectionMatrix();
    }
    if (pose) fit();
    else if (!controls.update()) render();
  }
  const resize=new ResizeObserver(()=>{
    width=canvas.clientWidth; height=canvas.clientHeight;
    if (!width || !height) return;
    renderer.setSize(width,height,false);
    fit();
  });
  resize.observe(canvas);
  controls.addEventListener("start",interact);
  controls.addEventListener("change",render);
  canvas.addEventListener("webglcontextlost",fail);
  update({});
  return {update,adjust,render,drawWalk,refreshReference,dispose(){
    resize.disconnect();
    canvas.removeEventListener("webglcontextlost",fail);
    controls.removeEventListener("start",interact);
    controls.removeEventListener("change",render);
    controls.dispose();
    disposeGroup(scene);
    releaseRenderer(renderer);
  }};
}
