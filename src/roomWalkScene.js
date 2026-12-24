import * as T from "three";
import { liftMotion } from "./liftMotion.js";
import { cabinScale } from "./roomRoutes.js";
import { buildLift, createTraveler, trailLine, trailMaterials } from "./stationMeshes.js";
import { floorHeight } from "./stationWaypoints.js";

const {clamp,lerp,smoothstep}=T.MathUtils;
const turn=(a,b,t)=>a+Math.atan2(Math.sin(b-a),Math.cos(b-a))*t;

// Round each bend inside its two incident legs. Both the line and the walk
// use these same vertices, avoiding spline overshoot around corners and gates.
export function walkingPath(points,y) {
  const corners=points.map(([x,z])=>new T.Vector3(x,y,z));
  const line=[corners[0]];
  for (let i=1;i<corners.length-1;i++) {
    const p=corners[i], a=corners[i-1], b=corners[i+1];
    const before=p.distanceTo(a),after=p.distanceTo(b);
    const radius=Math.min(.58,before*.36,after*.36);
    if (!radius) continue;
    const curve=new T.QuadraticBezierCurve3(p.clone().lerp(a,radius/before),p,p.clone().lerp(b,radius/after));
    line.push(...curve.getPoints(6));
  }
  line.push(corners.at(-1));
  const lengths=[0];
  for(let i=1;i<line.length;i++) lengths.push(lengths.at(-1)+line[i-1].distanceTo(line[i]));
  const length=lengths.at(-1);
  function at(distance,out) {
    if (distance<=0) return out.copy(line[0]);
    if (distance>=length) return out.copy(line.at(-1));
    let i=1;
    while (i<line.length-1 && lengths[i]<distance) i++;
    return out.lerpVectors(line[i-1],line[i],(distance-lengths[i-1])/(lengths[i]-lengths[i-1]));
  }
  return {line,length,at};
}

// Accelerate and stop gently without slowing down in the middle of a long hall.
function walkFraction(t) {
  const ease=u=>u<.12 ? u*u/.24 : u-.06;
  return t<.5 ? ease(t)/.88 : 1-ease(1-t)/.88;
}

function platformAngle(angle) {
  return angle ? angle*.65 : -.53;
}

// Pick a stable cutaway for the whole ride. A foreground train that would
// screen the path or cabin is omitted as a unit. All remaining cars are
// solid and continue to occlude the trail when the user orbits the camera.
export function foregroundTrains(model,route) {
  const cutaway=new Set();
  if (!route.lift) return cutaway;
  const ray=new T.Ray();
  const y=floorHeight(route.plan,route.from);
  const points=[...route.platform,[route.lift.x,route.lift.z]];
  for (const mesh of model.children) {
    const [floor,,kind]=mesh.userData.floors;
    if (floor!==route.from || kind!=="train") continue;
    for (const [x,z] of points) {
      ray.origin.set(x,y+.04,z);
      for (const u of [0,.5,1]) {
        const angle=turn(platformAngle(route.angle),route.angle-.16,u);
        ray.direction.set(Math.sin(angle),Math.tan(lerp(.82,.25,u)),Math.cos(angle)).normalize();
        if (ray.intersectsBox(mesh.boundingBox)) cutaway.add(mesh);
      }
    }
  }
  return cutaway;
}

export function buildRoomWalk(parent,route,place) {
  const {plan,from,to,angle=0,descending}=route;
  const y=f=>floorHeight(plan,f);
  const {rider,step}=createTraveler(parent);
  const shadow=new T.Mesh(new T.CircleGeometry(.38,24),
    new T.MeshBasicMaterial({color:0x385454,transparent:true,opacity:.35,depthWrite:false}));
  shadow.rotation.x=-Math.PI/2;
  parent.add(shadow);
  const strokes=trailMaterials();
  const {transfer}=route;
  function flight(car,start,end,rotation) {
    const height=Math.abs(y(end)-y(start));
    const lift=buildLift(parent,new T.BoxGeometry(),car.x,car.z,1,height/cabinScale);
    lift.root.position.y=Math.min(y(end),y(start));
    lift.root.rotation.y=rotation;
    lift.root.scale.setScalar(cabinScale);
    // Show the landing on the active deck. The passenger and moving cabin
    // are never clipped, including while changing elevators.
    const bottom=new T.Plane(new T.Vector3(0,1,0)), top=new T.Plane(new T.Vector3(0,-1,0));
    for (const mesh of [lift.shaft,lift.landings]) mesh.material.clippingPlanes=[bottom,top];
    function set(phase,visible,close=0) {
      lift.root.visible=visible;
      if (!visible) return;
      const reveal=smoothstep(phase,.22,.38), finish=smoothstep(phase,.66,.82);
      const low=lift.root.position.y;
      bottom.constant=.28-lerp(lerp(y(start),low,reveal),y(end),finish);
      top.constant=2.3+lerp(lerp(y(start),low+height,reveal),y(end),finish);
      const motion=liftMotion(phase,y(start)>y(end));
      motion.door*=1-close;
      lift.setPose(motion);
      return motion;
    }
    return {lift,car,rotation,start,end,set};
  }
  const first=route.lift && flight(route.lift,from,transfer?.floor || to,angle);
  const second=transfer && flight(transfer.lift,transfer.floor,to,transfer.angle);
  function trail(points,floor,entry,exit) {
    const path=walkingPath(points,y(floor)+.082);
    const line=path.line.slice();
    // Continue the same line up to the sill at both ends of a transfer.
    const edge=1.2*cabinScale;
    const sill=({car,rotation})=>new T.Vector3(car.x+Math.sin(rotation)*edge,line[0].y,car.z+Math.cos(rotation)*edge);
    if (entry) line.unshift(sill(entry));
    if (exit) line.push(sill(exit));
    const group=trailLine(line,strokes);
    parent.add(group);
    return {...path,group};
  }
  const platform=first && trail(route.platform,from,null,first);
  const change=transfer && trail(transfer.points,transfer.floor,first,second);
  const approach=trail(route.approach,to,second || first);

  const position=new T.Vector3(),direction=new T.Vector3(), ahead=new T.Vector3();
  const room=new T.Vector3(place.x,y(to)+1,place.z);
  const center=new T.Vector3();
  function pose({type,progress,floor:level}) {
    const t=type==="arrived" ? 1 : progress;
    const boarding=type==="platform", riding=type==="lift", connecting=type==="transfer";
    const final=type==="approach" || type==="arrived";
    const lastRide=!!second && riding && level===transfer.floor;
    const active=lastRide ? second : first;
    const firstRide=riding && !lastRide;
    const close=smoothstep(t,0,.2);
    const leavingFirst=connecting || (!second && final);
    const a=first?.set(boarding ? 0 : firstRide ? t : 1,
      !second || boarding || firstRide || connecting || (lastRide && t<.38),
      leavingFirst ? close : lastRide ? 1 : 0);
    const b=second?.set(lastRide ? t : final ? 1 : 0,
      (firstRide && t>=.66) || connecting || lastRide || final,final ? close : 0);
    const motion=lastRide ? b : a;
    if (platform) platform.group.visible=boarding || (firstRide && t<.29);
    if (change) change.group.visible=connecting || (firstRide && t>=.74) || (lastRide && t<.29);
    approach.group.visible=final || (riding && (!second || lastRide) && t>=.74);
    const container=riding ? active.lift.cabin : parent;
    if (rider.parent!==container) container.add(rider);
    rider.scale.setScalar(riding ? 1 : cabinScale);
    let stride,arrival=0;
    if (riding) {
      // Boarding, turning, riding and alighting are all cabin-local, even
      // when the platform is the top floor or the doors face sideways.
      stride=motion.stride;
      rider.position.set(0,.05+.025*stride*stride,motion.distance);
      rider.rotation.y=Math.PI*(motion.turn-1);
      rider.getWorldPosition(position);
      center.copy(position);
    } else {
      const path=boarding ? platform : connecting ? change : approach;
      const distance=path.length*walkFraction(t);
      path.at(distance,position);
      position.y-=.042;
      path.at(distance+.18,ahead);
      path.at(distance-.18,direction);
      direction.subVectors(ahead,direction);
      let yaw=Math.atan2(direction.x,direction.z);
      if (boarding) yaw=turn(yaw,angle-Math.PI,smoothstep(t,.86,1));
      else if (connecting) {
        yaw=turn(angle,yaw,smoothstep(t,0,.12));
        yaw=turn(yaw,second.rotation-Math.PI,smoothstep(t,.86,1));
      } else {
        if (first) yaw=turn((second || first).rotation,yaw,smoothstep(t,0,.12));
        arrival=smoothstep(t,.78,1);
        yaw=turn(yaw,plan.angle*.7,arrival);
      }
      stride=Math.sin(walkFraction(t)*Math.PI*2*clamp(Math.round(path.length/.96),4,19));
      rider.rotation.y=yaw;
      rider.position.copy(position);
      rider.position.y+=.02*stride*stride;
      // Look ahead on the path while keeping the traveler in the center third.
      const look=boarding ? 3.6 : 2.3*smoothstep(t,0,.24);
      path.at(distance+look,ahead);
      ahead.y=position.y;
      center.copy(position).lerp(ahead,.62);
    }
    step(stride);
    shadow.visible=!riding || motion.distance>1.2;
    shadow.position.copy(position);
    shadow.position.y-=.022;
    center.y+=.87;
    center.lerp(room,arrival);

    const platformDeck=boarding || (riding && (descending ? t<.38 : t<.66));
    const floor=riding ? (platformDeck ? active.start : active.end) :
      boarding ? from : connecting ? transfer.floor : to;
    const focus=riding ? smoothstep(t,0,.3)*(1-smoothstep(t,.69,1)) : 0;
    const hall=plan.id==="seoul" ? .18 : plan.id==="jamsil" ? .35 :
      plan.id==="seongsu" ? -.36 : plan.approachAngle ?? plan.angle;
    const facing=platformAngle(active?.rotation ?? angle);
    const transferView=transfer ? platformAngle(angle) : hall;
    // Each leg starts with the previous leg's heading, even after a seek.
    let yaw;
    if (boarding) yaw=facing;
    else if (connecting) yaw=turn(transferView,platformAngle(second.rotation),smoothstep(t,.2,1));
    else if (riding) yaw=turn(turn(facing,active.rotation-.16,smoothstep(t,0,.3)),
      lastRide ? hall : transferView,smoothstep(t,.44,.82));
    else yaw=turn(hall,plan.angle,smoothstep(t,.85,1));
    const overhead=final && plan.approachPitch ? lerp(.82,plan.approachPitch,smoothstep(t,0,.18)) : .82;
    const pitch=riding ? lerp(.82,.25,smoothstep(t,.04,.32)*(1-smoothstep(t,.52,.78))) :
      lerp(overhead,.65,arrival);
    return {floor,center,position,yaw,pitch,focus,arrival,boarding,riding,
      showRoom:final || (riding && (!second || lastRide) && t>=.74),
      showLift:boarding || connecting,connecting,
      deckOpacity:riding ? (descending && platformDeck ? 1-smoothstep(t,.31,.38)
        : !descending && !platformDeck ? smoothstep(t,.66,.73) : 1) : 1};
  }
  return {pose,lift:first?.lift,secondLift:second?.lift,rider,platform,change,approach};
}

// Translate with the passenger, keeping any manual orbit, pitch and zoom.
// No changes to the playback clock are made by the controls.
export function frameRoomWalk(camera,target,width,height,pose,manual) {
  const aspect=width/height;
  const {center,yaw,pitch,focus,arrival}=pose;
  const span=Math.max(lerp(13.6+arrival,8.1,focus)/aspect,
    lerp(8.4,6.8,focus)*height/Math.max(height*.52,height-118));
  camera.left=-span*aspect/2; camera.right=-camera.left;
  camera.top=span/2; camera.bottom=-camera.top;
  if (manual) camera.position.sub(target);
  else camera.position.set(Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),Math.cos(yaw)*Math.cos(pitch)).multiplyScalar(180);
  target.copy(center);
  // At high magnification the normal look-ahead can move the traveler
  // outside the frame. Tighten the follow point as the rider zooms in.
  const follow=smoothstep(camera.zoom,1,2.4);
  target.lerp(pose.position,follow);
  target.y+=.76*follow;
  camera.position.add(target);
  camera.lookAt(target);
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld();
}
