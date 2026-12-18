// Selected wings of the Seoul Metro diagrams named in each plan. Coordinates
// are schematic. As in stationPlans.js, the lowest floor is listed first.
// A sixth lift field records a different numbering scheme on the drawing.
// Preserve the supplied equipment ID and its original operating section.
const ichon={
  id:"ichon",station:"이촌",files:{4:"ichon-line4"},
  escalators:["1","2"],
  floors:["B2","B1","1F"],angle:-.52,height:8.6,
  platforms:[{line:"4",floor:"B2",x:0,z:0,length:48,shape:"sides"}],
  halls:{B1:[[0,0,47,15],[-17,0,12,19],[17,0,13,19],[-6,-10,5,8]]},
  stairs:[-5.3,5.3].flatMap(z=>[["B2","B1",-18,z,-14,z],["B2","B1",-4,z,-8,z],
    ["B2","B1",10,z,14,z],["B2","B1",20,z,16,z]]),
  gates:[["B1",-12,0,true],["B1",15,0,true]],
  exits:[["1",-21,-9.5,-21,-15.5],["2",15,-9.5,15,-15.5],
    ["3",20,-9.5,20,-15.5],["3-1",20,9.5,20,15.5],
    ["4",-7,7.5,-7,13.5,"B1","B1"],["5",-17,-9.5,-17,-15.5]],
  exitDetails:{"4":{passage:"gyeongui"}},
  sidewalks:[["1","5"],["2","3"]],
  // Exit 4 uses the other operator's concourse. The extra lift is a rail
  // transfer, not a street entrance on this Line 4 cutaway.
  lifts:[["4","내부#1",1,-5.3],["4","내부#2",1,5.3],
    ["4","외부#1",-19,-7.6],["4","외부#2",13,-7.5]],
  rooms:[["4","B1",8,-2.6]],offices:[["B1",10.95,-2.6]],restrooms:[["B1",8,-5.5]],
};

const gangdong={
  id:"gangdong",station:"강동",files:{5:"gangdong-line5"},
  escalators:["1","2-1","4"],
  floors:["B4","B3","B1","1F"],angle:-.55,height:7.9,
  platforms:[{line:"5",floor:"B4",x:0,z:0,length:48,shape:"sides"}],
  halls:{
    B3:[[0,0,47,15],[-17,0,12,18],[17,0,11,18]],
    B1:[[-1,0,39,12],[-14,0,11,17],[7,0,12,16],[18,0,8,14]],
  },
  stairs:[-5.3,5.3].flatMap(z=>[["B4","B3",-18,z,-14,z],["B4","B3",20,z,16,z]])
    .concat([["B3","B1",-12.6,4.8,-8,4.8],["B3","B1",13,-4.8,7,-4.8]]),
  gates:[["B3",-8,0,true],["B3",14,0,true]],
  exits:[["1",18,-7,18,-13],["2",-18,8.5,-18,14.5],["2-1",-13,8.5,-13,14.5],
    ["3",-13,-8.5,-13,-14.5],["4",8,-8,8,-14]],
  sidewalks:[["2","2-1"]],
  lifts:[["5","1",10,-5.3],["5","3",10,5.3],["5","2",19,-2.5]],
  rooms:[["5","B3",-18,-2.65]],offices:[],restrooms:[["B1",1,-3.6]],
};

const hanam={
  id:"hanam-city-hall",station:"하남시청",files:{5:"hanam-city-hall-line5"},
  floors:["B2","B1","1F"],angle:-.5,height:8.5,
  platforms:[{line:"5",floor:"B2",x:0,z:0,length:46,shape:"sides"}],
  halls:{B1:[[0,0,44,15],[11,-10,6,9],[17,0,11,18],[-16,-7,8,8]]},
  stairs:[-5.3,5.3].flatMap(z=>[["B2","B1",-17,z,-13,z],["B2","B1",2,z,6,z]]),
  gates:[["B1",8,0,true]],
  exits:[["1",9,-14.5,9,-20.5],["2",13,-14.5,13,-20.5],["3",22,5,28,5],
    ["4",22,-1,28,-1],["5",6,-7.5,6,-13.5],["6",-17,-11,-17,-17]],
  sidewalks:[["1","2"],["3","4"]],
  lifts:[["5","1",-6,-5.3,null,["B2","B1"]],["5","2",-6,5.3,null,["B2","B1"]],
    ["5","3",19.5,4,null,["B1","1F"]],["5","4",2,-5,null,["B1","1F"]]],
  rooms:[["5","B1",16,2]],offices:[["B1",12.9,2]],restrooms:[["B1",17,-5]],
};

// Line 3 is elevated. The uphill exits from the 3F concourse (2 and 5)
// are distinct from the long flights to the lower street.
const oksu={
  id:"oksu",station:"옥수",files:{3:"oksu-line3"},
  escalators:["4"],
  floors:["1F","2F","3F","4F"],angle:-.56,approachAngle:-1.08,height:7.6,
  platforms:[{line:"3",floor:"4F",x:0,z:0,length:48,shape:"sides"}],
  halls:{
    "3F":[[0,0,47,15],[16,0,15,19],[-12,0,15,18],[-6,10,5,6]],
    "2F":[[-12,0,18,14],[12,0,10,14]],
  },
  stairs:[-5.3,5.3].flatMap(z=>[["3F","4F",-14,z,-18,z],["3F","4F",7,z,3,z],
    ["2F","3F",-17,z,-13,z]]).concat([["2F","3F",13,-2,9,-2]]),
  gates:[["3F",9,3,true],["3F",-5,0,true]],
  exits:[["1",-17,-9,-17,-25,"3F"],["2",-1,-7.5,-1,-13.5,"3F","3F",4],
    ["3",13,7,13,13,"2F"],["4",-6,13,-6,29,"3F"],
    ["5",-17,9,-17,15,"3F","3F",4],["6",-11,9,-11,25,"3F"],["7",-21,0,-27,0,"2F"]],
  lifts:[["3","내부#1",18,-5.3,null,["3F","4F"]],["3","내부#2",18,5.3,null,["3F","4F"]],
    ["3","외부#1",-9,6,null,["1F","3F"]]],
  rooms:[["3","3F",12,1.4]],offices:[["3F",14.9,1.4]],restrooms:[["3F",-19,2]],
};

const cheonggu={
  id:"cheonggu",station:"청구",files:{5:"cheonggu-line5",6:"cheonggu-line6"},
  approachPitch:1.24, // The approach passes behind the office before turning to its door.
  escalators:["1","3"],
  floors:["B4","B3","B2","B1","1F"],angle:-.54,height:7.5,
  platforms:[{line:"5",floor:"B4",x:0,z:0,length:40,shape:"island"},
    {line:"6",floor:"B2",x:0,z:0,length:38,shape:"sides",across:true}],
  halls:{B3:[[0,0,16,25]],B1:[[0,0,16,35],[0,12,21,10],[-8,-5,7,4]]},
  stairs:[["B4","B3",-10,0,-6.7,0],["B4","B3",10,0,6.7,0],
    ...[-5.3,5.3].flatMap(x=>[["B3","B2",x,-5,x,-9],["B3","B2",x,5,x,9],
      ["B2","B1",x,-14,x,-10],["B2","B1",x,14,x,10]])],
  gates:[["B1",2.5,5],["B1",-2.5,-5]],
  exits:[["1",-4,-17.5,-4,-23.5],["2",-11.5,-5,-17.5,-5],["3",4,17.5,4,23.5]],
  // The operator files the Line 5 island lift under Line 6. Use the
  // equipment line for reports, the platform line for trip directions.
  lifts:[["6","1",0,0],["6","2",-5.3,0],["6","3",5.3,0],
    ["6","4",1.4,14],["6","5",-1.5,-14]],
  landings:{"6|2":["B2"],"6|3":["B2"]},
  rooms:[["5","B1",2.6,8]],offices:[],restrooms:[["B1",-2,9]],
};

// The Line 7 room is on the B3 concourse, above only one of the two
// documented B4 landings with a door on B3. Line 6 is on B2.
const taereung={
  id:"taereung",station:"태릉입구",files:{6:"taereung-line6",7:"taereung-line7"},
  escalators:["6","7"],
  floors:["B4","B3","B2","B1","1F"],angle:-.65,height:7.6,
  platforms:[{line:"6",floor:"B2",x:23,z:9,length:38,shape:"sides",across:true},
    {line:"7",floor:"B4",x:0,z:0,length:46,shape:"sides"}],
  halls:{
    B3:[[0,0,43,15],[17,4,11,11]],
    B1:[[-1,0,43,14],[-13,0,11,17],[23,9,16,38],[14,-4,13,10]],
  },
  stairs:[...[-5.3,5.3].flatMap(z=>[["B4","B3",-18,z,-14,z],["B4","B3",16,z,12,z]]),
    ["B3","B1",-8,5.2,-14,5.2],["B3","B1",7,-4,13,-4],
    ...[17.7,28.3].flatMap(x=>[["B2","B1",x,0,x,4],["B2","B1",x,22,x,18]])],
  gates:[["B3",-4,0,true],["B1",23,4]],
  exits:[["1",31,9,37,9],["2",-8.5,8.5,-8.5,14.5],["3",-16,8.5,-16,14.5],
    ["4",-16,-8.5,-16,-14.5],["5",-10,-8.5,-10,-14.5],["6",15,-9,15,-15],
    ["7",21,-10,21,-16],["8",28,-10,28,-16]],
  sidewalks:[["2","3"],["4","5"],["6","7","8"]],
  lifts:[["6","1",17.7,11],["6","2",28.3,11],["6","3",28,-7],["6","4",14,-6],
    ["7","1",1,-5.3],["7","2",-1.25,5.3,"2"]],
  landings:{"7|2":["B3","B1"]},
  rooms:[["7","B3",-17,-1.6]],offices:[],restrooms:[["B3",-4,-4]],
};

// Two Line 6 shafts share a platform. The door on the B2 office landing
// is drawn on the station sheet, but the two sign inventories disagree.
const bulgwang={
  id:"bulgwang",station:"불광",files:{3:"bulgwang-line3",6:"bulgwang-line6"},
  escalators:["5"],
  floors:["B4","B2","B1","1F"],angle:-.56,height:8.3,
  platforms:[{line:"3",floor:"B2",x:17,z:-12,length:40,shape:"sides",across:true},
    {line:"6",floor:"B4",x:0,z:0,length:41,shape:"island"}],
  halls:{B2:[[-6,0,29,10]],B1:[[-6,0,29,12],[-12,0,12,17],[17,-12,15,40],[7,-5,11,7]]},
  stairs:[["B4","B2",-16,0,-12,0],["B4","B2",10,0,6,0],
    ["B2","B1",-11,2.6,-15,2.6],["B2","B1",1,-3,5,-3],
    ...[11.7,22.3].flatMap(x=>[["B2","B1",x,-24,x,-28],["B2","B1",x,-8,x,-4]])],
  gates:[["B1",17,-21],["B2",2,0,true]],
  exits:[["1",9.5,-21,3.5,-21],["2",14,-32,14,-38],["3",20,-32,20,-38],
    ["4",24.5,-16,30.5,-16],["5",24.5,-9,30.5,-9],["6",-9,8.5,-9,14.5],
    ["7",-15,8.5,-15,14.5],["8",-16,-8.5,-16,-14.5],["9",-10,-8.5,-10,-14.5]],
  sidewalks:[["2","3"],["6","7"],["8","9"]],
  lifts:[["3","내부#1",11.7,-15],["3","내부#2",22.3,-15],["3","외부#1",12,-21],
    ["3","외부#2",20,-30],["6","3",-14,-6]],
  connections:[["B4","B1",-5,0,["B2"]],["B4","B1",2,0]],
  rooms:[["6","B2",-16,-2.35]],offices:[["B2",-19,-2.35]],restrooms:[["B1",-17,3]],
};

// The Line 9 concourse on the Line 3 drawing includes 8-1 and 8-2.
// Line 7's B1 office is separate from the B2 Line 3 room.
const express={
  id:"express",station:"고속터미널",files:{3:"express-line3",7:"express-line7"},
  escalators:["1","3","4","8-1","8-2"],
  floors:["B3","B2","B1","1F"],angle:-.65,approachAngle:-.99,height:8.4,
  platforms:[{line:"3",floor:"B3",x:17,z:-11,length:41,shape:"sides"},
    {line:"7",floor:"B3",x:-16,z:13,length:38,shape:"sides"}],
  halls:{
    B2:[[17,-11,41,15],[-16,13,38,15],[-1,1,5,12],[31,-19,10,7]],
    B1:[[17,-11,40,10],[30,-13,12,14],[42,-11,14,11],[-15,13,37,10],[-27,13,13,15]],
  },
  stairs:[...[-16.3,-5.7].flatMap(z=>[["B3","B2",1,z,5,z],["B3","B2",21,z,17,z]]),
    ...[7.7,18.3].flatMap(z=>[["B3","B2",-29,z,-25,z],["B3","B2",-6,z,-10,z]]),
    ["B2","B1",6,-11,10,-11],["B2","B1",29,-11,25,-11],
    ["B2","B1",-26,13,-22,13],["B2","B1",-6,13,-10,13]],
  gates:[["B2",6,-11,true],["B2",28,-11,true],["B1",-20,13,true]],
  exits:[["1",32,-20,32,-26],["2",5,-6,5,0],["3",0,18,0,24],
    ["4",-31,20.5,-31,26.5],["5",-26,20.5,-26,26.5],["6",-32,5.5,-32,-.5],
    ["7",5,-16,5,-22],["8",27,-20,27,-26],
    ["8-1",39,-16.5,39,-22.5],["8-2",46,-16.5,46,-22.5]],
  exitDetails:{
    "8-1":{viaLine:"9",sourceLine:"3",drawnLift:{x:42.5,z:-14.8,lower:"B1",upper:"1F"}},
    "8-2":{viaLine:"9",sourceLine:"3"},
  },
  sidewalks:[["4","5"],["1","8"],["8-1","8-2"]],
  lifts:[["3","내부#1",13,-16.3],["3","내부#2",13,-5.7],
    ["7","1",-14,7.7],["7","2",-14,18.3],["7","3",-30,17.5]],
  rooms:[["3","B2",31,-14],["7","B1",-4,11]],
  offices:[["B2",17,-9]],restrooms:[["B1",-8,11]],
};

export const roomStationPlans=[ichon,gangdong,hanam,oksu,cheonggu,taereung,bulgwang,express];
