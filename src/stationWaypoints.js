import { roomsForStation } from "./nursingRooms.js";
import { planLifts } from "./stationPlans.js";
import { sharedExits } from "./stationGuides.js";

export const lineColors = { 1:"#274989", 2:"#138556", 3:"#bd4a09", 4:"#067fa5", 5:"#7744ad", 6:"#a04d14", 7:"#606e13", 8:"#c73969" };

function landmarkKind({location}) {
  if (location.includes("게이트")) return "gates";
  if (location.includes("화장실")) return "restroom";
  if (location.includes("아이센터")) return "center";
  if (location.includes("안내센터")) return "info";
  if (location.includes("승강지원단")) return "assistance";
  if (location.includes("러너스테이션")) return "runner";
  if (location.includes("③,④")) return "exits34";
  if (location.includes("고객안전실")) return "office";
}

// A written landmark can still be illustrated, but has no station coordinates.
// Never manufacture an exit, an elevator route or a street from a room record.
export function roomLandmark(room) {
  const floor = room.floor || "?";
  const kind=landmarkKind(room);
  const separate=kind && !room.viaOffice && !["gates","restroom","exits34"].includes(kind);
  const front=room.location.includes("고객안전실 앞");
  return {
    station:room.station, landmarkOnly:true, floors:[floor], platforms:[],
    height:8, angle:front ? -.91 : -.52, halls:{[floor]:[[0,0,10,front ? 10 : 7.5]]}, lifts:[], exits:[], stairs:[],
    offices:separate ? [[floor,front ? .85 : -1.65,front ? -3 : -1.3]] : [],
    restrooms:kind==="restroom" ? [[floor,-1.65,-1.3]] : [],
    gates:kind==="gates" ? [[floor,-2,0,true]] : [],
    signs:kind==="exits34" ? [[floor,-2,-1]] : [],
    rooms:[[room.line,floor,room.viaOffice ? 0 : front ? -.65 : 1.55,front ? .3 : -1.3]],
  };
}

// Label one nearby point of reference only while a room is in focus.
// A room inside the office shares its building and pin.
export function roomReference(plan,place) {
  if (!place?.room || place.room.viaOffice) return;
  const kind=landmarkKind(place.room);
  const candidates=kind==="gates" ? plan.gates : kind==="restroom" ? plan.restrooms :
    kind==="exits34" ? plan.signs : plan.offices;
  const distance=([,x,z])=>Math.hypot(x-place.x,z-place.z);
  const nearest=candidates?.filter(([level])=>level===place.floor).sort((a,b)=>distance(a)-distance(b))[0];
  if (!kind || !nearest) return;
  const [floor,x,z]=nearest;
  return {id:"reference",type:"reference",floor,x,z,kind};
}

export function floorHeight(plan,floor) {
  // Explode the train decks for visibility, but keep the outdoor stairs at
  // a walkable pitch. At elevated stations the concourse is above the street.
  const i=plan.floors.indexOf(floor);
  const street=plan.floors.indexOf("1F");
  let y=i*plan.height;
  if (street<0 || !plan.exits.length) return y;
  const compression=plan.height-3.85;
  if (street>0 && i>=street) y-=compression;
  if (i>street && plan.halls["2F"]) y-=compression;
  return y;
}

export function waypointsFor(plan,boarding) {
  const lifts = planLifts(plan);
  const rooms = roomsForStation(plan.station);
  const platforms = plan.platforms.map(p=>({
    id:"platform-"+p.line, type:"platform", line:p.line, floor:p.floor, x:p.x,z:p.z,
  }));
  const between = lifts.flatMap(lift=>{
    const hall=lift.upper==="1F" ? lift.lower : lift.lower==="1F" ? lift.upper : null;
    const pair=hall && sharedExits(lift.place);
    return pair ? [{id:"lift-"+lift.line+"-"+lift.id,type:"between",...pair,
      x:lift.x,z:lift.z,floor:"1F",hall,hallX:lift.x,hallZ:lift.z,lift}] : [];
  });
  const exits = exitPoints(plan).map(point=>({
    ...point, id:"exit-"+point.exit, type:"exit",
    closureOnMap:plan.closureOnMap?.includes(point.exit),
    lift:lifts.find(l=>(l.mapExit || l.exit)===point.exit && [l.lower,l.upper].includes(point.floor)),
    nearby:between.find(p=>p.a===point.exit || p.b===point.exit),
  }));
  const facilities = plan.rooms.map(([line,floor,x,z])=>({
    id:"room-"+line, type:"room", line, floor,x,z,
    room:rooms.find(r=>r.line===line),
  }));
  // Pin the shaft that the sign refers to. The drawings don't supply a
  // measured train-door position, and a floor pair alone isn't a match.
  const platform=platforms.find(p=>p.line===boarding?.line);
  const lift=boarding?.door && lifts.find(l=>l.line===boarding.line && l.id===boarding.id);
  const target=lift && platform && [lift.lower,lift.upper].includes(platform.floor)
    ? [{id:"boarding-"+lift.line,type:"boarding",floor:platform.floor,line:lift.line,
        door:boarding.door,x:lift.x,z:lift.z,lift,width:60}] : [];
  return [...target,...platforms,...facilities,...between,...exits];
}

export function exitLevel(plan) {
  return plan.floors.includes("B1") ? "B1" : plan.halls["2F"] ? "2F" : "1F";
}

// Some exits branch from an upper concourse or open on a hillside. Keep the
// physical sign, the two projected pin positions and the floor picker aligned.
export function exitPoints(plan) {
  return plan.exits.map(([exit,hallX,hallZ,x,z,hall=exitLevel(plan),floor="1F",rise=0])=>
    ({exit,hallX,hallZ,x,z,hall,floor,rise,escalator:plan.escalators?.includes(exit),...plan.exitDetails?.[exit]}));
}

// Some street lifts bypass the stair concourse. Include the actual lower
// landing in the close-up unless the drawing shows a door on that hall.
export function exitFloors(place) {
  if (!place?.hall) return [];
  const levels=new Set([place.hall,place.floor]);
  const lift=place.lift || place.nearby?.lift;
  if (lift && !lift.landings?.includes(place.hall)) {
    levels.add(lift.lower);
    levels.add(lift.upper);
  }
  return [...levels];
}

export function waypointTitle(place,t) {
  if (place.type==="boarding") return t("plan.elevatorByDoor",place);
  if (place.type==="platform") return t("plan.platform",{line:place.line,floor:place.floor});
  if (place.type==="room") return t("metro.room")+" · "+t("line.title",place);
  if (place.type==="between") return t("guide.lift")+" · "+t(place.near ? "diagram.nearPair" : "diagram.between",place);
  const detail=place.closureOnMap ? "plan.check" : place.lift ? "guide.lift" :
    place.passage ? "plan."+place.passage : place.viaLine ? "plan.otherConcourse" :
    place.drawnLift ? "plan.mapLift" : place.escalator ? "plan.escalator" : null;
  return t("guide.exit",place)+(detail ? " · "+t(detail,place) : "");
}

// Prioritize the selected marker, then the rooms and the lift exits. Even
// suppressed labels remain available through the keyboard-accessible picker.
export function visibleLabels(labels,width,height,selected,traveler) {
  const rank = p=>p.id===selected ? 5 : p.type==="reference" || p.type==="boarding" ? 4 :
    p.type==="room" ? 3 : p.type==="platform" ? 2 : p.lift ? 1 : 0;
  const visible = [];
  for (const p of [...labels].sort((a,b)=>rank(b)-rank(a))) {
    if (p.left<0 || p.left>width || p.top<-12 || p.top>height) continue;
    const half=Math.max(22,(p.width || 0)/2);
    const offsets=p.type==="reference" ? [[0,0],[0,-48],[-half,0],[half,0],[-half,-48],[half,-48],[0,44],[-half,36],[half,36]] :
      rank(p)>0 ? [[0,0],[0,-45],[-54,0],[54,0],[0,45],[-54,-45],[54,-45]] : [[0,0]];
    for (const [dx,dy] of offsets) {
      const x=p.left+dx, y=p.top+dy;
      if (x<half || y<22 || x>width-half || y>height-22 || (y<78 && (x<117+half || x>width-145-half))) continue;
      if (selected && y>height-76 && Math.abs(x-width/2)<100+half) continue;
      if (traveler && Math.abs(x-traveler.left)<half+traveler.radius &&
        Math.abs(y-traveler.top)<19+traveler.radius*1.6) continue;
      if (visible.some(q=>Math.abs(x-q.left)<half+Math.max(22,(q.width || 0)/2) && Math.abs(y-q.top)<44)) continue;
      visible.push({...p,left:x,top:y,dx,dy});
      break;
    }
  }
  return visible;
}
