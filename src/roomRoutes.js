import { landingDistance, rideMs } from "./liftMotion.js";
import { servedLevels, stationElevators, tripLift, guideChoices } from "./stationGuides.js";
import { planLifts } from "./stationPlans.js";

// These are control points on the cutaways, not measured walking directions.
// Each row gives the side the door opens on, a walk on that platform, and
// the turns from the other landing. Both walks share the cabin's threshold.
const front=[0,1], left=[-1,0], right=[1,0];
const paths={
  seoul:{
    "4|내부#1":[front,[[-13.5,10.18],[-15.1,10.62],[-17.3,13.56]],[[-21.5,15.5]]],
  },
  hyehwa:{
    "4|내부#1":[right,[[.5,-4.02],[-6.84,-4.02]],[[-6.84,-3.93],[-5.88,-3.93],[-5.88,0],[2.45,0],[2.45,6.05]]],
    "4|내부#2":[right,[[.5,4.02],[-6.84,4.02]],[[-6.84,3.93],[-5.88,3.93],[-5.88,0],[2.45,0],[2.45,6.05]]],
  },
  seongsu:{
    "2|내부#1":[left,[[-8.2,4.36],[-6,3.5]],[[1.84,.35],[-5.5,.35],[-10,-3],[-13,-3]]],
    "2|내부#2":[left,[[-8.2,-4.36],[-6,-3.5]],[[-4,-3.5],[-7,-3]]],
  },
  ddp:{
    "4|내부#1":[front,[[-7.8,1.98],[-6.5,1.56]],[[1,3.15],[7.88,3.15]]],
  },
  cityhall:{
    "2|내부#1":[left,[[9.12,20.8],[9.44,19]],[[7.92,13]]],
  },
  dongdaemun:{
    "1|내부#1":[right,[[4,-8.11],[1,-8.22],[-2.3,-6.7]],[[-3.44,-12],[8,-12],[10,-12.2]]],
    "1|내부#2":[front,[[4,-15.87],[2,-15.74]],[[-5,-12],[8,-12],[10,-12.2]]],
  },
  jamsil:{
    "2|내부#1":[left,[[-23,-2.01],[-19,-.7]],[[-15.56,-6],[-2.48,-6],[-2.48,.2],[-5.03,.2]]],
    "2|내부#2":[front,[[-21,-9.99],[-19,-9.74]],[[-14,-6],[-2.48,-6],[-2.48,.2],[-5.03,.2]]],
    "8|1":[front,[[17,2.98],[19,3.26]],[[26.45,3.26],[26.45,7],[15.05,7],[15.05,10.4]]],
    "8|2":[left,[[16,11.02],[19,12.3]],[[21.3,10.76],[21.3,7],[15.05,7],[15.05,10.4]]],
  },
  gangnam:{
    "2|내부#1":[front,[[2,12.75],[4,12.86]],[[9.5,12.92],[-16.58,12.92]]],
    "2|내부#2":[front,[[2,2.15],[4,2.26]],[[-2,2.26],[-3,3.26],[-3,12.92],[-16.58,12.92]]],
  },
  gangbyeon:{
    "2|내부#1":[front,[[-19.5,6.72],[-18,6.86]],[[-9.7,6.86],[-8.4,5.8],[-8.4,2.6],[-6,1],[5,1],[8,-2.8]]],
    "2|내부#2":[front,[[-19.5,-4.05],[-18,-3.74]],[[-10,-2.8],[-6,-2.8],[-4,.45],[5,.45],[8,-2.8]]],
  },
  samseong:{
    "2|내부#1":[front,[[-3.2,2],[-5,1.56]],[[-7.53,1.56]]],
  },
  ichon:{
    "4|내부#1":[front,[[-6,-4.1],[-2,-3.75]],[[1,-.55],[7.42,-.55]]],
    "4|내부#2":[left,[[-6,4.2],[-3,5.3]],[[-.55,1.4],[7.42,1.4]]],
  },
  gangdong:{
    "5|1":[front,[[2,-4.2],[5,-3.7]],[[10,0],[-17,0]]],
    "5|3":[left,[[2,4],[5,5.3]],[[8.4,0],[-17,0]]],
  },
  "hanam-city-hall":{
    "5|1":[front,[[1,-4.05],[-3,-3.75]],[[-6,0],[9.6,0],[9.6,4.3],[15.42,4.3]]],
    "5|2":[right,[[1,4.12],[-2,5.3]],[[-4.4,0],[9.6,0],[9.6,4.3],[15.42,4.3]]],
  },
  oksu:{
    "3|내부#1":[front,[[10,-4.1],[15,-3.7]],[[18,3.75],[11.42,3.75]]],
    "3|내부#2":[left,[[10,4.08],[13,5.3]],[[11.42,5.3]]],
  },
  express:{
    "3|내부#1":[front,[[7,-15.1],[10,-14.9]],[[13,-11],[30.42,-11]]],
    "3|내부#2":[right,[[20,-7],[17,-5.7]],[[14.9,-5.7],[14.9,-11],[30.42,-11]]],
  },
  bulgwang:{
    "6|map":[front,[[3,1.96],[0,1.65]],[[-5,2.1],[-16.58,2.1]]],
  },
  taereung:{
    "7|2":[left,[[-7,4.2],[-5,5.3]],[[-2.85,0],[-16.65,0]]],
  },
  wangsimni:{
    "5|2":[left,[[-9,6.52],[-6,7.7]],[[-6,-2.58],[-2.22,-2.58]]],
    "5|3":[left,[[-9,17.1],[-6,18.3]],[[-6,-2.58],[-2.22,-2.58]]],
  },
  cheonggu:{
    "5|1":[front,[[7,1.86],[3,1.6]],[[2.5,2.5],[2.5,6.16],[-.28,6.16],[-.28,9.6]]],
  },
  dogok:{
    "3|map":[right,[[3.8,3.98],[1.4,5.3]],[[-2,4.2]]],
  },
};

// The intermediate walks below connect two specific, drawn elevator doors.
// A shared station name or overlapping floor ranges do not make a transfer.
const changes={
  wangsimni:{line:"5",equipment:"5",from:["2","3"],floor:"B4",next:"1",axis:front,
    via:lift=>[[-4.2,lift.z],[-4.2,-2.55],[-6,-2.55]]},
  cheonggu:{line:"5",equipment:"6",from:["1"],floor:"B3",next:"3",axis:front,
    via:()=>[[2.65,2.4]]},
};

// Explicit intermediate stops transcribed from SeoulMetroFaciInfo OPR_SEC
// on 2026-12-15. https://data.seoul.go.kr/dataList/OA-15994/S/1/datasetView.do
// The installation snapshot only lists B3 ↔ B1. A different shaft, or an
// updated, matched service report, must not inherit this additional landing.
const b2Stops={
  시청:["2|내부#1"], 잠실:["8|1","8|2"], 사당:["4|내부#1"], 노원:["7|1"],
  약수:["6|3"], 아차산:["5|1","5|2"], 하계:["7|2"], 어린이대공원:["7|1","7|2"], 모란:["8|1"],
};

// These installation labels mention a passage, an exit or a line terminus.
// The same operator's internal lift names, served levels and platform signs
// identify the corresponding platform. Keep current availability separate.
const platformReports={
  "광화문|5|2":["B4","B2","서대문 방면1-1,종로3가 방면8-4"],
  "공덕|5|1":["B3","B1","환승통로(애오개 방면8-4 마포 방면1-1)"],
  "암사역사공원|8|1":["B2","B1","암사 방면3-4"],
  "암사역사공원|8|2":["B2","B1","장자호수공원 방면6-1"],
  "청구|6|3":["B3","B1","신당 방면6-2"],
};

function platformRecord(record,facilities) {
  const {station,line,id,lower,upper}=record;
  const evidence=platformReports[[station,line,id].join("|")];
  if (!evidence || lower!==evidence[0] || upper!==evidence[1]) return record;
  const matches=facilities.filter(f=>{
    if (String(f.line)!==line || f.location?.replaceAll(" ","")!==evidence[2].replaceAll(" ","")) return false;
    const floors=servedLevels(f.section);
    return floors[0]===lower && floors.at(-1)===upper && (!f.name ||
      f.name.includes(station) && f.name.match(/(내부|외부)\s*(\d+)(?:호기)?$/)?.slice(1).join("")==="내부"+id);
  });
  return {...record,platformFloor:lower,facility:record.facility || (matches.length===1 ? matches[0] : undefined)};
}

export const cabinScale=.8;
const threshold=cabinScale*landingDistance;
export function roomEntrance(place) {
  return [place.x-(place.room.viaOffice ? .72 : .58),place.z+1.6];
}

function serves(lift,level) {
  // A drawing can show an actual landing omitted in a two-endpoint
  // inventory. Never interpolate one just because a shaft passes a floor.
  if (lift.mapLevels) return lift.mapLevels.includes(level);
  const reported=lift.facility && servedLevels(lift.facility.section);
  if (reported && reported.length!==2) return reported.includes(level);
  if (lift.landings?.includes(level)) return true;
  if (reported) return reported.includes(level);
  if (level===lift.lower || level===lift.upper) return true;
  return level==="B2" && lift.lower==="B3" && lift.upper==="B1" &&
    b2Stops[lift.station]?.includes(lift.line+"|"+lift.id);
}

// A few platform signs name only the up/down side. Keep those labels intact
// instead of inferring a car and door from the floor pair.
function platformLevel(lift) {
  if (lift.platformFloor) return lift.platformFloor;
  const side=/^(내부 [상하]선측|.+방면\([상하]선\))$/.test(lift.place);
  if ((!lift.signs.length && !side) || lift.street || !lift.lower || !lift.upper) return;
  if (lift.lower.startsWith("B") && lift.upper.startsWith("B")) return lift.lower;
  if (/^\d+F$/.test(lift.lower) && /^\d+F$/.test(lift.upper)) return lift.upper;
}

export function roomLifts(plan,place,facilities=[]) {
  if (!place?.room || place.room.station!==plan.station || place.room.floor!==place.floor ||
    place.room.line!==place.line) return [];
  const {line,floor}=place;
  const platform=plan.platforms.find(p=>p.line===line);
  const {records}=stationElevators(plan.station,facilities);
  const lifts=plan.landmarkOnly ? records.map(r=>platformRecord(r,facilities)) : planLifts(plan).map(p=>{
    const record=records.find(r=>r.line===p.line && r.id===p.id);
    const {facility}=platformRecord(record,facilities);
    return {...p,signs:record.signs,facility};
  });
  // The drawings show a door, but do not match it to an equipment number.
  // Avoid assigning a sign or service status to either of these shafts.
  const mapped=plan.id==="dogok" && line==="3" || plan.id==="bulgwang" && line==="6";
  const connection=mapped && plan.connections?.find(([a,b,,,stops])=>
    a===platform?.floor && (b===floor || stops?.includes(floor)));
  if (connection) {
    const [lower,upper,x,z,landings]=connection;
    const possibleOutage=facilities.some(f=>String(f.line)===line && f.operating===false &&
      servedLevels(f.section).includes(lower));
    lifts.push({station:plan.station,line,lower,upper,x,z,landings,id:"map",signs:[],mapOnly:true,possibleOutage});
  }
  const change=changes[plan.id];
  if (change?.line===line) {
    const second=lifts.find(l=>l.line===change.equipment && l.id===change.next);
    if (!second || !serves(second,change.floor) || !serves(second,floor)) return [];
    return lifts.filter(l=>l.line===change.equipment && change.from.includes(l.id) &&
      serves(l,platform.floor) && serves(l,change.floor)).map(first=>({
        ...first,equipmentLine:first.line,line,from:platform.floor,to:floor,
        transfer:{floor:change.floor,lift:second},
      }));
  }
  return lifts.flatMap(lift=>{
    if (lift.line!==line || !serves(lift,floor)) return [];
    if (!plan.landmarkOnly && !paths[plan.id]?.[line+"|"+lift.id]) return [];
    const from=platform?.floor || platformLevel(lift);
    if (!from || from===floor || !serves(lift,from)) return [];
    return [{...lift,from,to:floor}];
  });
}

// A rider's chosen direction (or an unambiguous trip) takes precedence over
// the generic preview. Never switch to the opposite platform on an outage.
export function roomStart(lifts,target,journey,key) {
  const choices=guideChoices(lifts);
  const first=lifts[0];
  if (!first) return {choices};
  const explicit=choices.find(c=>c.key===key);
  const selected=choices.find(c=>c.line===target?.line && c.id===target.id && c.sign?.door===target.door);
  if (explicit || selected) return {choices,preferred:explicit || selected,lift:explicit || selected};
  // One platform can have a direct lift while the opposite platform only
  // reaches a transfer level. Do not substitute the other side for a trip.
  if ((target?.line===first.line && !first.mapOnly) || key) return {choices};
  if (journey && !first.mapOnly) {
    const matched=tripLift(choices,first.line,journey);
    if (matched) return {choices,preferred:matched,lift:matched};
    const all=guideChoices(stationElevators(first.station).records);
    const other=tripLift(all,first.line,journey);
    if (other && !lifts.some(l=>l.id===other.id)) return {choices};
  }
  return {choices,lift:first};
}

function illustration(plan,place,lift) {
  const {from,to}=lift;
  const floors=from===lift.lower ? [from,to] : [to,from];
  return {...plan,floors,
    platforms:[{line:place.line,floor:from,x:-2,z:-1.3,length:36,shape:"island"}],
    halls:{[to]:[...plan.halls[to],[-5.95,0,7,7.5]]},
    connections:[[...floors,lift.x,lift.z]],
  };
}

function lastTurns(plan,line,door) {
  if (plan.landmarkOnly) return [[-4.25,2.92],[door[0],2.92]];
  // Both drawings locate a room on a separate wing with an unconfirmed
  // elevator connection. Stop at the room-floor approach.
  if (line==="5" && plan.id==="ddp") return [[17,25.8],[17,28.8]];
  if (line==="7" && plan.id==="express") return [[-12,15.3],[-4.72,15.3]];
  // If the chosen platform can't serve this room, the last turn on the
  // room floor remains usable without drawing a line to a different lift.
  const path=Object.entries(paths[plan.id] || {}).find(([key])=>key.startsWith(line+"|"));
  return path && path[1][2].slice(-1);
}

export function roomRideBlocked(lift) {
  return !!(lift?.possibleOutage || lift?.facility?.operating===false ||
    lift?.transfer?.lift.facility?.operating===false);
}

export function roomRoute(plan,place,choice) {
  if (!place?.room || place.room.station!==plan.station || place.room.line!==place.line ||
    place.room.floor!==place.floor) return;
  const door=roomEntrance(place);
  const to=place.floor;
  if (!choice) {
    const start=lastTurns(plan,place.line,door);
    if (!start?.length) return;
    return {plan,to,approach:[...start,door]};
  }
  if (roomRideBlocked(choice) || choice.station!==plan.station ||
    choice.line!==place.line || choice.to!==to || !choice.from || choice.from===to) return;
  const {from,line,id}=choice;
  const lift=plan.landmarkOnly ? {...choice,x:-7,z:-1.3} : choice;
  const [axis,platform,approach]=plan.landmarkOnly
    ? [front,[[1.3,.75],[-.4,.26]],[[-7,2.8],[door[0],2.8]]]
    : paths[plan.id][line+"|"+id];
  const sill=(car,dir)=>[car.x+threshold*dir[0],car.z+threshold*dir[1]];
  const landing=sill(lift,axis);
  const model=plan.landmarkOnly ? illustration(plan,place,lift) : plan;
  let transfer,finalLanding=landing;
  if (choice.transfer) {
    const change=changes[plan.id];
    const {floor,lift:second}=choice.transfer;
    finalLanding=sill(second,change.axis);
    transfer={floor,lift:second,angle:Math.atan2(...change.axis),
      points:[landing,...change.via(lift),finalLanding]};
  }
  return {plan:model,from,to,lift,angle:Math.atan2(...axis),transfer,
    descending:model.floors.indexOf(from)>model.floors.indexOf(to),
    platform:[...platform,landing],approach:[finalLanding,...approach,door]};
}

// Playback time is for legibility. Drawing distances have no physical scale.
export function roomTimeline(route) {
  const steps=[];
  let duration=0;
  function segment(type,floor,ms,to) {
    steps.push({type,floor,start:duration,ms,to});
    duration+=ms;
  }
  if (route.lift) {
    segment("platform",route.from,3900);
    const via=route.transfer?.floor;
    segment("lift",route.from,rideMs,via || route.to);
    if (via) {
      segment("transfer",via,walkTime(route.transfer.points));
      segment("lift",via,rideMs,route.to);
    }
  }
  function walkTime(points) {
    const distance=points.slice(1).reduce((sum,[x,z],i)=>
      sum+Math.hypot(x-points[i][0],z-points[i][1]),0);
    return Math.min(10500,Math.round(2200+distance*235));
  }
  segment("approach",route.to,walkTime(route.approach));
  segment("arrived",route.to,0);
  return {steps,duration};
}

export function roomFrame(timeline,ms) {
  const elapsed=Math.min(timeline.duration,Math.max(0,ms));
  const index=timeline.steps.findLastIndex(step=>elapsed>=step.start);
  const step=timeline.steps[index];
  return {index,type:step.type,floor:step.floor,progress:step.ms ? (elapsed-step.start)/step.ms : 1};
}
