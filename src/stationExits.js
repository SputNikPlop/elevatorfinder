import { sharedExits } from "./stationGuides.js";
import { exitPoints, floorHeight } from "./stationWaypoints.js";

const concrete=0x96acac, stone=0xe1e4dc, metal=0x365962, ink=0x163b43;
const glass=0x8ac8c2, amber=0xffbf29;
const width=2.36;

// Entrances and elevator aprons on the same block share one sidewalk. These
// small patches leave the concourse visible in section. They don't describe
// street crossings, or imply a lift at an unmarked exit.
export function streetLayout(plan,lifts) {
  const entrances=exitPoints(plan).map(p=>{
    const dx=p.x-p.hallX, dz=p.z-p.hallZ;
    const length=Math.hypot(dx,dz);
    const y=floorHeight(plan,p.floor)+p.rise;
    const dy=y-floorHeight(plan,p.hall);
    const ux=dx/length, uz=dz/length;
    const lift=p.drawnLift || lifts.find(l=>{
      if ((l.mapExit || l.exit)===p.exit) return true;
      const pair=l.upper==="1F" && sharedExits(l.place);
      return pair && !pair.near && (pair.a===p.exit || pair.b===p.exit);
    });
    const side=lift && dy>0 ? Math.sign(ux*(lift.z-p.z)-uz*(lift.x-p.x)) || 1 : 0;
    const apron=[p.hallX-.8*ux,p.hallZ-.8*uz,ux ? 1.6 : 2.8,ux ? 2.8 : 1.6];
    return {...p,length,y,dy,ux,uz,lift,side,apron};
  });
  const pavement=[],wells=[];
  const footprint=(a,b,c,d)=>[(a+c)/2,(b+d)/2,Math.abs(a-c),Math.abs(b-d)];
  const pad=(x,z,r)=>[x-r,z-r,x+r,z+r];
  const addBlock=rects=>pavement.push(footprint(Math.min(...rects.map(r=>r[0])),Math.min(...rects.map(r=>r[1])),
    Math.max(...rects.map(r=>r[2])),Math.max(...rects.map(r=>r[3]))));
  for (const p of entrances) {
    if (p.passage || p.rise) continue; // The uphill campus landing is above the street.
    const {x,z,hallX:a,hallZ:b,dy}=p;
    const block=[pad(x,z,2.34)];
    if (dy>0) wells.push([(a+x)/2,(b+z)/2,Math.abs(x-a)||width,Math.abs(z-b)||width]);
    if (dy===0) block.push(pad(a,b,1.65));
    if (dy<0) block.push(pad(a,b,1.72));
    addBlock(block);
    if (p.side) {
      // Cut away the camera-facing half of the pavement. Keep a walkable
      // strip on the lift side, with a guard rail along the open stairwell.
      const {ux,uz,side,lift}=p;
      const across=side*(width/2+1.06);
      const strip=(cx,cz)=>pad(cx-uz*across,cz+ux*across,1.06);
      // Keep long shared landings open in the middle of the cutaway.
      if (sharedExits(lift.place)) {
        const turn=ux ? [lift.x,b+ux*across] : [a-uz*across,lift.z];
        const bend=pad(...turn,1.06);
        addBlock([strip(x,z),strip(a,b),bend]);
        addBlock([bend,pad(lift.x,lift.z,1.06)]);
      } else addBlock([strip(x,z),strip(a,b),pad(lift.x,lift.z,1.94)]);
    }
  }
  for (const ids of plan.sidewalks || []) {
    addBlock(entrances.filter(p=>ids.includes(p.exit)).map(p=>pad(p.x,p.z,2.34)));
  }
  for (const l of lifts) {
    if (l.upper==="1F" || (l.lower==="1F" && !plan.platforms.some(p=>p.floor==="1F")))
      addBlock([pad(l.x,l.z,1.94)]);
  }
  return {entrances,pavement,wells};
}

// Share the roof center with the projected sign so it stays attached during
// rotations, including where the street lies below the concourse.
export function canopyOffset(dy) {
  return dy<0 ? .95 : -.78;
}

// Run is measured along the stairs, from the concourse to the sidewalk.
// The same local frame orients the treads, railings, canopy and tactile tiles.
function local(box,p) {
  return (color,run,y,side,length,h,d,tilt=0)=>box(color,
    p.hallX+p.ux*run-p.uz*side,y,p.hallZ+p.uz*run+p.ux*side,
    length,h,d,-Math.atan2(p.uz,p.ux),tilt);
}

function stair(box,p,first=0,last=1) {
  const {y,dy,length}=p;
  const count=16, tread=length/count, rise=dy/count;
  const start=Math.round(first*count), end=Math.round(last*count);
  const add=local(box,p);
  for (let i=start;i<end;i++) {
    const top=y-dy+rise*(i+.5);
    add(stone,(i+.5)*tread,top-.18,0,tread,.36,width);
    add(concrete,(i+(dy>0 ? .08 : .92))*tread,top+.01,0,tread*.16,.02,width-.16);
    if (p.escalator) {
      add(metal,(i+.5)*tread,top+.018,.55,tread*.965,.045,1.04);
      add(amber,(i+.1)*tread,top+.048,.55,tread*.145,.017,.96);
    }
  }
  const t=(start+end)/(2*count), h=y-dy+dy*t;
  const slope=Math.atan2(dy,length), run=Math.hypot(dy,length)*(end-start)/count;
  if (p.escalator) {
    for (const s of [0,1.09]) {
      add(glass,t*length,h+.44,s,run,.81,.113,slope);
      add(ink,t*length,h+.91,s,run,.12,.155,slope);
    }
  }
  add(concrete,t*length,h-.36,0,run,.33,width-.07,slope);
  for (const s of [-1,1]) {
    // Compact stone stringers and a raised steel handrail with real returns.
    add(concrete,t*length,h-.065,s*(width/2-.055),run,.48,.17,slope);
    add(metal,t*length,h+.79,s*(width/2-.085),run,.094,.094,slope);
    for (let i=start;i<=end;i+=4)
      add(metal,tread*i,y-dy+i*rise+.41,s*(width/2-.085),.085,.8,.085);
  }
}

export function buildEntrance(group,p,closed) {
  const {hall,floor,dy,y,length}=p;
  const street=group(floor);
  const add=local(street,p);
  if (p.passage) {
    // Seoul's Exit 15 arrow points along an indoor passage to AREX.
    // End the blue path at the extent of the Metro sheet.
    const blue=0x087da3;
    add(blue,length/2,y+.021,0,length,.042,.64);
    for (const s of [-1,1]) {
      add(metal,length-.62,y+1.22,s*1.29,.14,2.44,.14);
      add(blue,length-1.05,y+.062,s*.38,.35,.058,.32);
      add(blue,length-1.36,y+.062,s*.56,.34,.058,.32);
    }
    add(blue,length-.62,y+2.36,0,.31,.59,2.95);
    add(0xe6fbff,length-.8,y+2.36,0,.07,.13,1.98);
    return;
  }
  if (dy) {
    stair(hall===floor ? street : group(hall,floor),p);
    if (hall!==floor) {
      // Keep the cut end of a flight visible in both single-floor views.
      stair(group(floor,"landing",undefined,undefined,hall),p,.625,1);
      stair(group(hall,"landing",undefined,undefined,floor),p,0,.25);
    }
  }
  if (p.rise) {
    add(concrete,length+1,y-.27,0,2,.47,4.2);
    add(stone,length+1,y-.06,0,2,.12,4.2);
    for (const s of [-1,1]) add(stone,length-1.1,y-.2,s*1.64,2.2,.4,.92);
  }
  // The two side screens and the projecting glazed canopy frame the stair
  // opening. Level and descending exits have their canopy at the outer lip.
  if (p.side) {
    const edge=p.side*(width/2+.14);
    const span=length-1.85;
    add(metal,span/2,y+.86,edge,span,.085,.085);
    add(glass,span/2,y+.43,edge,span,.73,.054);
    for (const t of [.015,.5,.985]) add(metal,span*t,y+.43,edge,.086,.86,.086);
  }
  const center=length+canopyOffset(dy);
  for (const s of [-1,1]) {
    const side=s*1.34;
    add(metal,center,y+.12,side,2.35,.24,.26);
    add(glass,center,y+.59,side,1.96,.74,.082);
    add(ink,center,y+1,side,2.2,.082,.14);
    for (const dx of [-1,1]) add(ink,center+dx,y+1.27,side,.144,2.06,.156);
    add(metal,center,y+2.3,side,2.85,.17,.16);
  }
  add(ink,center,y+2.37,0,2.97,.16,3.16);
  add(glass,center,y+2.47,0,2.76,.09,2.98);
  for (const dx of [-.6,.6]) add(metal,center+dx,y+2.525,0,.072,.04,3.03);
  add(0xc4e5de,center-.48,y+2.522,0,.125,.014,2.89);
  // A restrained yellow fascia pairs with the exit number above it.
  for (const dir of [-1,1]) {
    const end=center+dir*1.39;
    add(ink,end,y+2.18,0,.17,.32,3.08);
    add(closed ? 0xc4522c : amber,end+dir*.09,y+2.2,0,.04,.19,2.94);
  }
  for (const dx of [.34,.61]) add(amber,length+dx,y+.021,0,.2,.042,2.12);
  if (closed) add(0xc4522c,length+.11,y+.85,0,.1,.26,2.54);
}
