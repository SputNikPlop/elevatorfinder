// Relative positions transcribed from Seoul Metro's axonometric diagrams.
// X and Z are drawing coordinates. They are never metres or a device location.
// Floor order runs from lowest to highest. Hall rectangles are [x, z, w, d].
// Stairs join two landings. Exit coordinates run from the hall to the street,
// including at elevated stations where street level is below the concourse.
// Exit runs follow the street grid. Sidewalk groups join adjacent landings
// in the schematic, without implying a route between entrances at grade.
// Each lift must match a line and equipment ID in metroDirectory.json.
import { guideStation, stationElevators } from "./stationGuides.js";
import { roomStationPlans } from "./roomStationPlans.js";

const hyehwa = {
  id:"hyehwa", station:"혜화", files:{4:"hyehwa-line4"},
  escalators:["1","3"],
  floors:["B2","B1","1F"], angle:-.46, height:10,
  platforms:[{line:"4", floor:"B2", x:0,z:0,length:48, shape:"sides"}],
  halls:{
    B1:[[-15,0,15,15.6],[1,0,17,13],[16,0,13,15.6],[-19,0,4,24],
      [21,-7.1,11,2.4],[17,8.5,4,3],[-11,-8.5,4,2.8]],
  },
  stairs:[-5.3,5.3].flatMap(z=>[
    ["B2","B1",-15,z,-11,z],["B2","B1",-3,z,-6,z],
    ["B2","B1",5,z,8.5,z],["B2","B1",16,z,12,z],
  ]),
  gates:[["B1",-8.4,-2.95],["B1",-8.4,2.95],["B1",10.2,2.95],["B1",10.2,-2.95]],
  exits:[
    ["1",17,10,17,15.6],["2",-21,10,-27,10],["3",-21,-10,-27,-10],["4",26.5,-7.1,32,-7.1],
  ],
  lifts:[["4","내부#1",-8.4,-5.45],["4","내부#2",-8.4,5.45],
    ["4","외부#1",-17.9,10.8],["4","외부#2",-17.9,-10.8]],
  rooms:[["4","B1",5.1,4.45]],
  offices:[["B1",5.1,2.15]], restrooms:[["B1",-11,-8.5]],
};

const seongsu = {
  id:"seongsu", station:"성수", files:{2:"seongsu-line2"},
  escalators:["1","2","3","4"],
  floors:["1F","2F","3F"], angle:.55, height:10,
  platforms:[{line:"2",floor:"3F",x:0,z:0,length:46,shape:"doubleIsland"}],
  halls:{
    "1F":[[0,0,47,18.5]],
    "2F":[[0,0,46,11],[-17,0,10,15],[16,0,12,15],[-10,0,3.6,17]],
  },
  stairs:[-3.5,3.5].flatMap(z=>[
    ["2F","3F",-20,z,-15,z],["2F","3F",20,z,15,z],
  ]),
  gates:[["2F",-17,0,true],["2F",17,0,true],["2F",3.5,0,true]],
  exits:[
    ["1",-14,-7.5,-14,-13.5],["2",17,-7.5,17,-13.5],["3",17,7.5,17,13.5],["4",-14,7.5,-14,13.5],
  ],
  lifts:[["2","내부#1",3.4,3.5],["2","내부#2",3.4,-3.5],
    ["2","외부#1",-10,-7.1],["2","외부#2",-10,7.1]],
  rooms:[["2","2F",-14.5,-4.6]],
  offices:[["2F",-1.7,4.1]], restrooms:[["2F",6.5,-3.9]],
};

// Map 422 shows all three lines. The Line 5 platforms sit two levels
// below Line 4. Exits 11–14 branch off the Euljiro underground passage.
const ddp = {
  id:"ddp", station:"동대문역사문화공원", files:{2:"ddp-line2",4:"ddp-line4",5:"ddp-line5"},
  escalators:["3","12"],
  floors:["B5","B4","B3","B2","B1","1F"], angle:-.66, height:7.6,
  platforms:[
    {line:"2",floor:"B2",x:-17,z:-13,length:36,shape:"sides",across:true},
    {line:"4",floor:"B3",x:0,z:0,length:47,shape:"island"},
    {line:"5",floor:"B5",x:20,z:14,length:32,shape:"island",across:true},
  ],
  halls:{
    B1:[[-17,-15,14.6,32],[-4,0,42,8],[15,0,13,11],
      [-8,-8,10,3],[-4,-5,3,7],[0,6,13,4],[20,25,9,10]],
    B2:[[5,0,33,7.5],[20,25,8,9]],
    B4:[[20,25,8,9]],
  },
  stairs:[
    ...[-22.2,-11.8].flatMap(x=>[["B2","B1",x,-24,x,-20],["B2","B1",x,-14,x,-18],
      ["B2","B1",x,-6,x,-9],["B3","B2",x,0,x,4]]),
    ["B3","B2",-5,0,-9,0],["B3","B2",8,0,5,0],["B3","B2",17,0,13,0],
    ["B2","B1",-8,1,-5,1],["B2","B1",6,1,3,1],["B2","B1",14,-1,17,-1],
    ["B5","B3",21,4,21,0],["B5","B4",20,21,20,25],
    ["B4","B2",18,26,18,22],["B2","B1",18,22,18,26],
  ],
  gates:[["B1",-17,-22],["B1",-17,-10],["B1",-4,0,true],["B1",12,0,true],["B2",20,24,true]],
  exits:[
    ["1",-24.2,-9,-30,-9],["2",-21,-31,-21,-37],["3",-13,-31,-13,-37],["4",13,-5.5,13,-11.5],
    ["5",21.5,0,27.5,0],["6",22,30,22,36],["7",18,30,18,36],["8",15,5.5,15,11.5],
    ["9",-1,8,-1,14],["10",4,8,4,14],["11",-3,-8,3,-8],["12",-5,-9.5,-5,-15],
    ["13",-9,-9.5,-9,-15],["14",-13,-8,-18.5,-8],
  ],
  sidewalks:[["2","3"],["6","7"],["9","10"],["12","13"]],
  lifts:[["2","내부#1",-22.3,-19],["2","내부#2",-11.7,-19],["2","외부#1",-23,-5.8],
    ["4","내부#1",1,0],["4","외부#1",10.5,-3.6],["5","1",22,25]],
  // The diagram only depicts a connection between B5 and B3 here.
  // Do not extend that shaft to B1 based solely on the inventory.
  connections:[["B5","B3",18.95,.7]],
  // Line 4's room is inside the station office. Line 5's is next door.
  rooms:[["4","B1",8.6,.6],["5","B2",22,27.2]],
  offices:[["B1",-16,-13],["B2",19.1,27.2]],restrooms:[["B1",-17.8,-18],["B2",-3,2]],
};

// The same sheet shows Lines 1 and 4, the offset transfer link, and
// the branch to the Airport Railroad. The other railways are not modeled.
const seoul = {
  id:"seoul", station:"서울", files:{1:"seoul-line1",4:"seoul-line1"},
  escalators:["1","9-1"],
  floors:["B2","B1","1F"], angle:-.54, phoneAngle:-1.24, height:11,
  platforms:[
    {line:"1",floor:"B2",x:15,z:-10,length:40,shape:"island"},
    {line:"4",floor:"B2",x:-17,z:12,length:40,shape:"island"},
  ],
  halls:{
    B1:[[15,-10,40,8],[1,-5,4,8],[3,3,4,11.6],[2,0,6,4],[8,2,9,3],
      [-13,12,36,7],[-21,12,12,11],[9,-16,4,5],[30,-10,4,14],
      [18,-3,3,7],[22,1,11,3],[25,4.5,3,7],
      [-12,-10,14,3],[-20,-8,4,7],[-28,-6,14,3],[-31,2,3,14],[-26,8,10,3],[-4.5,-12,3,4]],
  },
  stairs:[
    ["B2","B1",-1,-10,2,-10],["B2","B1",7,-10,10,-10],
    ["B2","B1",23,-10,20,-10],["B2","B1",30,-10,27,-10],
    ["B2","B1",-27,12,-24,12],["B2","B1",-16,12,-19,12],
    ["B2","B1",-10,12,-7,12],["B2","B1",1,12,4,12],
  ],
  gates:[["B1",3.35,-10,true],["B1",12,-10,true],["B1",25,-10,true],["B1",-14,12,true]],
  exits:[
    ["1",-2,-14,-2,-20],["2",8.5,-18.5,8.5,-24.5],["3",32,-16,38,-16],["4",32,-3,38,-3],
    ["5",28,-6,28,-0.5],["6",23,-0.5,23,-6],["7",27.5,2,33.5,2],["8",26.5,7.5,32.5,7.5],
    ["9",24,8,24,14],["9-1",12.5,2,18,2],["10",3.9,14,10,14],["11",-13,15.5,-13,21.5],
    ["12",-26,17.5,-26,23.5],["13",-31,12,-37,12],["14",-26,6.5,-26,0.5],["15",-35,-6,-41,-6,"B1","B1"],
  ],
  // Line 1 shows an elevator symbol at Exit 1 without a matching city
  // equipment record. Keep it out of operating reports and ride choices.
  exitDetails:{
    "1":{drawnLift:{x:-4.8,z:-12.4,lower:"B1",upper:"1F"}},
    "15":{passage:"arex"},
  },
  sidewalks:[["7","8"]],
  lifts:[["1","내부#1",15,-10],["1","외부#1",10,-16.8],["1","외부#2",31,-5.4],
    ["1","외부#3",29.3,-15.5],["4","내부#1",-21.5,12],["4","외부#1",-23,16]],
  rooms:[["4","B1",-18.95,13.9]],
  offices:[["B1",10,-12.35],["B1",-15.95,13.9]],
  restrooms:[["B1",18,-12.4],["B1",-18.95,9.8],["B1",-6,14]],
};

// The map for each interchange includes the other operator's levels
// visible on that sheet. A shared image does not imply a shared lift.
const cityhall = {
  id:"cityhall", station:"시청", files:{1:"cityhall-line2",2:"cityhall-line2"},
  floors:["B3","B2","B1","1F"], angle:-.78, height:8.6,
  platforms:[
    {line:"1",floor:"B2",x:-12,z:-10,length:39,shape:"sides"},
    {line:"2",floor:"B3",x:11,z:10,length:37,shape:"island",across:true},
  ],
  halls:{
    B1:[[-12,-10,40,13],[-27,-10,5,19],[5,-10,12,15],[11,6,7,39],[11,22,13,7]],
    B2:[[11,10,9,32],[5,0,7,3]],
  },
  stairs:[
    ...[-15.3,-4.7].flatMap(z=>[["B2","B1",-27,z,-23,z],["B2","B1",-15,z,-18,z],
      ["B2","B1",-9,z,-5,z],["B2","B1",0,z,-3,z]]),
    ["B2","B1",11,1,11,-3],["B2","B1",11,20,11,24],
    ...[-2,4,9,17,23].map(z=>["B3","B2",11,z,11,z<15?z+3:z-3]),
  ],
  gates:[["B1",-24,-10,true],["B1",-7,-10,true],["B2",11.7,8.35]],
  exits:[
    ["1",-2.5,-3.5,-2.5,2.5],["2",-17,-3.5,-17,2.5],["3",-26,-0.5,-26,5.5],["4",-32,-10,-38,-10],
    ["5",-27,-19.5,-27,-25.5],["6",0,-17.5,0,-23.5],["7",5,-17.5,5,-23.5],["8",14.5,-6,20.5,-6],
    ["9",17.5,23,23.5,23],["10",11,25.5,11,31.5],["11",7.5,2,2,2],["12",7.5,-2,2,-2],
  ],
  sidewalks:[["6","7"],["11","12"]],
  lifts:[["1","내부#1",-21,-4.7],["1","내부#2",-21,-15.3],["1","외부#1",-9,-7.5],
    ["2","내부#1",11,13],["2","외부#1",16,21]],
  rooms:[["2","B2",8.5,10]], offices:[["B2",8.5,7.25],["B1",-13,-12]],
  restrooms:[["B2",13,4],["B1",13.4,23]],
};

const dongdaemun = {
  id:"dongdaemun", station:"동대문", files:{1:"dongdaemun-line1",4:"dongdaemun-line1"},
  escalators:["1","8","9"],
  floors:["B4","B3","B2","B1","1F"], angle:-.71, height:7.7,
  platforms:[
    {line:"1",floor:"B2",x:12,z:-12,length:39,shape:"sides"},
    {line:"4",floor:"B4",x:-13,z:8,length:46,shape:"island",across:true},
  ],
  halls:{
    B1:[[12,-12,39,13.4],[26,-12,5,19],[-12,-12,10,3.4],[-13,-7,4,11],[-13,8,10,21],[-19,-11,9,3.1]],
    B2:[[-13,8,10,20]],B3:[[-13,8,10,20]],
  },
  stairs:[
    ...[-17.3,-6.7].flatMap(z=>[["B2","B1",3,z,0,z],["B2","B1",8,z,12,z],
      ["B2","B1",18,z,15,z],["B2","B1",21,z,24,z],["B2","B1",29,z,26,z]]),
    ["B4","B3",-13,0,-13,4],["B4","B3",-13,17,-13,13],
    ["B3","B2",-14,4,-14,0],["B3","B2",-14,13,-14,17],
    ["B2","B1",-13,0,-13,4],["B2","B1",-13,17,-13,13],
  ],
  gates:[["B1",5,-12,true],["B1",23,-12,true],["B1",-13,12]],
  exits:[
    ["1",1,-18.7,1,-24.7],["2",24,-21,24,-27],["3",27.8,-21,27.8,-27],["4",31.5,-8,37.5,-8],
    ["5",26,-2.5,26,3.5],["6",3,-5.3,3,0.7],["7",-8,14,-2,14],["8",-11,18.5,-11,24.5],
    ["9",-18,7.6,-24,7.6],["10",-23.5,-11,-29.5,-11],
  ],
  sidewalks:[["2","3"]],
  lifts:[["1","내부#1",-5,-6.7],["1","내부#2",-5,-17.3],["1","외부#1",.4,-9.2],
    ["4","내부#1",-13,8],["4","외부#1",-16,5]],
  rooms:[["1","B1",13,-13.8]], offices:[["B1",16,-13.8],["B2",-15.8,8]],
  restrooms:[["B1",27,-11],["B2",-12,11]],
};

const jamsil = {
  id:"jamsil", station:"잠실", files:{2:"jamsil-line2",8:"jamsil-line8"},
  escalators:["1","2","2-1","5","7","8","9","10","11"],
  floors:["B3","B2","B1","1F"], angle:-.6, height:8.6,
  platforms:[
    {line:"2",floor:"B2",x:-18,z:-6,length:38,shape:"sides"},
    {line:"8",floor:"B3",x:19,z:7,length:32,shape:"sides"},
  ],
  halls:{
    B1:[[-18,-6,36,16],[-26,-6,5,20],[-12,-6,8,19],[-3,-6,5.5,20],
      [3,-1,10,3],[7,2,3,8],[20,7,30,13],[32,7,4,17]],
    B2:[[19,7,30,13],[2,3,9,3]],
  },
  stairs:[
    ...[-11.3,-.7].flatMap(z=>[["B2","B1",-31,z,-27,z],["B2","B1",-19,z,-22,z],
      ["B2","B1",-10,z,-6,z]]),
    ...[1.7,12.3].flatMap(z=>[["B3","B2",12,z,16,z],["B3","B2",21,z,18,z],
      ["B3","B2",30,z,27,z]]),
    ["B2","B1",10,7,7,7],["B2","B1",29,7,33,7],
  ],
  gates:[["B1",-26,-6,true],["B1",-9,-6,true],["B2",19,7,true],["B2",24,7,true]],
  exits:[
    ["1",-1,4,-1,10],["2",-10,3.5,-10,9.5],["2-1",-15,3.5,-15,9.5],["3",-26,4,-26,10],
    ["4",-35,2,-35,8],["5",-35,-14,-35,-20],["6",-31,-14,-31,-20],["7",-24,-14,-24,-20],
    ["8",-10,-15,-10,-21],["9",31,-1.5,31,-7.5],["10",35,6,41,6],["11",32,15.5,32,21.5],
  ],
  sidewalks:[["2","2-1"],["5","6","7"]],
  lifts:[["2","내부#1",-14,-.7],["2","내부#2",-14,-11.3],["2","외부#1",-33,-12],["2","외부#2",-3,2.8],
    ["8","1",25,1.7],["8","2",25,12.3],["8","3",31,0]],
  rooms:[["2","B1",-4.45,-1.7],["8","B2",12,8.8]],
  offices:[["B1",-11.7,-3]], restrooms:[["B1",-8.3,-2.93],["B1",31,11]],
};

// The western arm on the Line 2 sheet is the Shinbundang concourse to
// exits 3–6. Its platform is outside the Line 2 elevator inventory.
const gangnam = {
  id:"gangnam", station:"강남", files:{2:"gangnam-line2"},
  escalators:["3","4","5","6","8"],
  floors:["B2","B1","1F"],angle:-.66,height:10.5,
  platforms:[{line:"2",floor:"B2",x:0,z:6,length:48,shape:"sides"}],
  halls:{B1:[[0,6,45,15],[0,-14,10,25],[0,-24,15,6],[0,-13,15,5],[-13,6,4,21],[11,6,4,21]]},
  stairs:[.7,11.3].flatMap(z=>[
    ["B2","B1",-16.8,z,-13.65,z],["B2","B1",-9,z,-12,z],
    ["B2","B1",4,z,7,z],["B2","B1",16,z,13,z],
  ]),
  gates:[["B1",-13,6,true],["B1",9,6,true],["B1",0,-17]],
  exits:[
    ["1",-14,-4.5,-14,-10.5],["2",-5,-6,-11,-6],["3",-7.5,-15,-13.5,-15],["4",-6,-27,-6,-33],
    ["5",6,-27,6,-33],["6",7.5,-14.2,13.5,-14.2],["7",11,-4.5,11,-10],["8",20,-1.5,20,-7.5],
    ["9",22.5,9,28.5,9],["10",12,16.5,12,22.5],["11",1,13.5,1,19.5],["12",-14,16.5,-14,22.5],
  ],
  lifts:[["2","내부#1",10,11.3],["2","내부#2",10,.7],["2","외부#1",-12.8,-2.7],["2","외부#2",11,15.4]],
  rooms:[["2","B1",-16,9.1]], offices:[["B1",-16,6.6]],restrooms:[["B1",-19,8],["B1",16,7]],
};

const gangbyeon = {
  id:"gangbyeon",station:"강변",files:{2:"gangbyeon-line2"},
  floors:["1F","2F"], angle:-.6,height:11,
  platforms:[{line:"2",floor:"2F",x:0,z:0,length:45,shape:"sides"}],
  halls:{"1F":[[0,0,34,15],[-7,0,4,18],[8,0,4,18]]},
  stairs:[-5.3,5.3].flatMap(z=>[
    ["1F","2F",-14,z,-17,z],["1F","2F",-7,z,-3,z],["1F","2F",16,z,12,z],
  ]),
  gates:[["1F",-9,0,true],["1F",11,0,true]],
  exits:[["1",-7,-8,-7,-12],["2",8,-8,8,-12],["3",8,8,8,12],["4",-7,8,-7,12]],
  lifts:[["2","내부#1",-11.8,5.3],["2","내부#2",-11.8,-5.3]],
  rooms:[["2","1F",11.5,-4.4]],offices:[["1F",2,5]],restrooms:[["1F",1,-3]],
};

const samseong = {
  id:"samseong",station:"삼성",files:{2:"samseong-line2"},
  escalators:["3"],
  floors:["B2","B1","1F"],angle:-.58,height:10,
  platforms:[{line:"2",floor:"B2",x:0,z:0,length:48,shape:"island"}],
  halls:{B1:[[0,0,48,8.5],[-16,0,3.5,25],[14,0,3.5,25],[-16,-11,9,4],
    [14,-11,9,4],[14,11,9,4],[-16,11,9,4]]},
  stairs:[["B2","B1",-17,0,-14,0],["B2","B1",-7,0,-10,0],
    ["B2","B1",7,0,10,0],["B2","B1",17,0,14,0]],
  gates:[["B1",-14,-2.5],["B1",-9,2.95],["B1",12,0,true]],
  exits:[
    ["1",-19,-13,-19,-19],["2",-13,-13,-13,-19],["3",11,-13,11,-19],["4",17,-13,17,-19],
    ["5",17,13,17,19],["6",11,13,11,19],["7",-13,13,-13,19],["8",-19,13,-19,19],
  ],
  sidewalks:[["1","2"],["3","4"],["5","6"],["7","8"]],
  closureOnMap:["6","7"],
  lifts:[["2","내부#1",-12,0],["2","외부#1",-19,-10],["2","외부#2",12,10],["2","외부#4",17,-10]],
  rooms:[["2","B1",-6.95,-2.5]],offices:[["B1",-4,-2.5],["B1",5,-2.5]],restrooms:[["B1",0,-2.65]],
};

const hansung = {
  id:"hansung",station:"한성대입구",files:{4:"hansung-line4"},
  escalators:["5"],
  floors:["B2","B1","1F"],angle:-.55,height:10,
  platforms:[{line:"4",floor:"B2",x:0,z:0,length:48,shape:"island"}],
  halls:{B1:[[0,0,47,8],[-10,-6,3.5,5],[5,-6,3.5,5],[8,6,4,5],[-7,5.5,7,4],[-15,4,4,4]]},
  stairs:[["B2","B1",-17,0,-14,0],["B2","B1",-6,0,-3,0],
    ["B2","B1",8,0,5,0],["B2","B1",17,0,14,0]],
  gates:[["B1",-12,0,true],["B1",11,0,true]],
  exits:[
    ["1",-11.75,-7,-17.75,-7],["2",-9,-8.5,-9,-14.5],["3",3.25,-8.5,3.25,-14.5],["4",6.75,-8.5,6.75,-14.5],
    ["5",7,8.5,7,14.5],["6",-5,7.5,-5,13.5],["7",-9,7.5,-9,13.5],
  ],
  sidewalks:[["3","4"],["6","7"]],
  lifts:[["4","내부#1",0,0],["4","외부#1",5,-7],["4","외부#2",9,7]],
  offices:[["B1",1.8,2.6]],restrooms:[["B1",-15,4.5]],rooms:[],
};

// The Line 2 drawing shows the perpendicular Line 6 concourse, with its
// own exits. It depicts two separate shafts near exit 11. Don't collapse
// them into a single direct ride using the Line 6 inventory's floor range.
const sindang = {
  id:"sindang",station:"신당",files:{2:"sindang-line2",6:"sindang-line2"},
  escalators:["3","6","10","11"],
  floors:["B3","B2","B1","1F"],angle:-.68,height:9,
  platforms:[{line:"2",floor:"B2",x:10,z:0,length:43,shape:"sides"},
    {line:"6",floor:"B3",x:-26,z:-6,length:33,shape:"island",across:true}],
  halls:{
    B1:[[10,0,44,14],[-15,0,8,4],[-26,-6,8,36],[-21,7,6,5],[-18,4,3,6],[-4,0,5,18],[26,-7,4,6]],
    B2:[[-26,-6,8,33],[-21,10,8,3]],
  },
  stairs:[...[-5.3,5.3].flatMap(z=>[["B2","B1",-9,z,-12,z],["B2","B1",4,z,1,z],
    ["B2","B1",11,z,14,z],["B2","B1",24,z,21,z],["B2","B1",28,z,31,z]]),
    ["B3","B2",-26,5,-26,9],["B3","B2",-26,-6,-26,-2],["B3","B2",-26,-16,-26,-19],
    ["B2","B1",-27,-5,-27,-9],["B2","B1",-17,10,-17,6]],
  gates:[["B1",-1,0,true],["B1",24,0,true],["B1",-26,-15],["B1",-26,-3]],
  exits:[
    ["1",-4,-9,-4,-15],["2",26,-10,26,-16],["3",32,4,38,4],["4",-4,9,-4,15],
    ["5",-13,-2,-13,-8],["6",-16.5,5,-10.5,5],["7",-19,9.5,-19,15.5],["8",-23,12,-23,18],
    ["9",-30,3,-36,3],["10",-30,-17,-36,-17],["11",-22,-18,-16,-18],["12",-22,-4,-16,-4],
  ],
  sidewalks:[["7","8"]],
  lifts:[["2","내부#1",-4,5.3],["2","내부#2",-4,-5.3],["2","외부#1",24.9,-8.5]],
  connections:[["B3","B1",-26,-11],["B1","1F",-23.5,-18]],
  rooms:[],offices:[["B1",4,1.4],["B1",-27,-13.2]],restrooms:[["B1",13,-2],["B1",-28,6]],
};

const sangwangsimni = {
  id:"sangwangsimni",station:"상왕십리",files:{2:"sangwangsimni-line2"},
  escalators:["1"],
  floors:["B2","B1","1F"],angle:-.62,height:10,
  platforms:[{line:"2",floor:"B2",x:0,z:0,length:46,shape:"sides"}],
  halls:{B1:[[0,0,46,13.6],[-18,0,5,19],[1,0,8,18],[-4,-7,3,3]]},
  stairs:[-5.3,5.3].flatMap(z=>[["B2","B1",-13,z,-10,z],["B2","B1",-4,z,-7,z],
    ["B2","B1",12,z,15,z],["B2","B1",20,z,17,z]]),
  gates:[["B1",-11,0,true],["B1",6,0,true]],
  exits:[
    ["1",4,9,4,15],["1-1",-1.5,9,-1.5,15],["2",-16.5,9.5,-16.5,15.5],["3",-20,9.5,-20,15.5],
    ["4",-18,-9.5,-18,-15.5],["5",-1.5,-9,-1.5,-15],["6",2.5,-9,2.5,-15],
  ],
  sidewalks:[["1","1-1"],["2","3"],["5","6"]],
  lifts:[["2","내부#1",-8.6,-5.3],["2","내부#2",-8.6,5.3],["2","외부#1",-1.5,7.5]],
  rooms:[],offices:[["B1",-5,1.9]],restrooms:[["B1",-4,-7.4]],
};

// The B1 link reaches the Korail building. Exits 12 and 13 are shown on
// that building's upper concourse. Only Lines 2 and 5 are modeled here.
const wangsimni = {
  id:"wangsimni",station:"왕십리",files:{2:"wangsimni-line2",5:"wangsimni-line5"},
  escalators:["3","6-1","12"],
  floors:["B5","B4","B2","B1","1F","2F"],angle:.58,height:7.7,
  platforms:[{line:"2",floor:"B2",x:0,z:0,length:42,shape:"sides"},
    {line:"5",floor:"B5",x:11,z:13,length:42,shape:"sides"}],
  halls:{
    B1:[[0,0,42,14],[-25,1,22,4],[-33,0,4,14],[-29,-5,9,3],[-28,5,10,3],
      [4,-6,17,8],[15,-11,15,15],[24,1,9,3],[-10,-7,4,4]],
    B4:[[-1,13,13,16],[-5.5,1,6,16]],
    "2F":[[15,-11,16,15],[7,-9,4,5]],
  },
  stairs:[...[-5.3,5.3].flatMap(z=>[["B2","B1",-14,z,-11,z],["B2","B1",-7.45,z,-10.5,z],
    ["B2","B1",7,z,10,z],["B2","B1",14,z,11,z],["B2","B1",17,z,20,z]]),
    ["B5","B4",6,7.7,2,7.7],["B5","B4",6,18.3,2,18.3],["B4","B2",-6,9,-6,5],
    ["B1","2F",10,-8,10,-12],["B1","2F",19,-14,19,-10]],
  gates:[["B1",-12,0,true],["B1",7,0,true],["B1",17,-7],["B4",0,12],["2F",15,-10]],
  exits:[
    ["1",-29,-6.5,-29,-12.5],["2",-25,-6.5,-25,-12.5],["3",-20,-1,-20,-7],["4",-10,-9,-10,-15],
    ["5",0,-10,0,-16],["6",28.5,1,34.5,1],["6-1",2,7,2,13],["7",-24,6.5,-24,12.5],
    ["8",-28,6.5,-28,12.5],["9",-35,5,-41,5],["10",-35,-3,-41,-3],["11",-33,-7,-33,-13],
    ["12",14,-18.5,14,-24.5,"2F"],["13",23,-8,29,-8,"2F"],
  ],
  sidewalks:[["1","2","11"],["7","8"],["9","10"]],
  lifts:[["2","내부#1",4,-5.3],["2","내부#2",4,5.3],["5","1",-6,-5.8],
    ["5","2",-2,7.7],["5","3",-2,18.3]],
  landings:{"5|1":["B1","B2"]},
  rooms:[["5","B1",-1.5,-5.5]],offices:[["B1",-8,2.1]],restrooms:[["B1",14,2],["2F",16,-14]],
};

// Hanyang Univ. is on a hillside. The Exit 2 stairs go up from the 2F
// concourse to campus. The other exits lead down to the lower street.
const hanyang = {
  id:"hanyang",station:"한양대",files:{2:"hanyang-line2"},
  escalators:["1","2"],
  floors:["1F","2F"],angle:-.47,height:10,
  platforms:[{line:"2",floor:"1F",x:0,z:0,length:47,shape:"sides"}],
  halls:{"2F":[[0,0,49,14],[-6,-9,3,6],[1,11,3.6,9],[3,-7,4,3]]},
  stairs:[-5.3,5.3].flatMap(z=>[["1F","2F",-17,z,-14,z],["1F","2F",-6,z,-9,z],
    ["1F","2F",9,z,12,z],["1F","2F",18,z,15,z]]),
  gates:[["2F",-10,0,true],["2F",12,0,true]],
  exits:[
    ["1",-24.5,5,-30.5,5],["2",-6,-12,-6,-18,"2F","2F",4],["3",24.5,4,30.5,4],["4",1,15.5,1,21.5],
  ],
  lifts:[["2","내부#1",-11.6,5.3],["2","외부#1",2,13.5,"4"]],
  connections:[["1F","2F",-11.6,-5.3]],
  rooms:[],offices:[["2F",5,2.4]],restrooms:[["2F",3,-7]],
};

const ttukseom = {
  id:"ttukseom",station:"뚝섬",files:{2:"ttukseom-line2"},
  escalators:["2","3","5","8"],
  floors:["1F","2F","3F"],angle:-.51,height:9.8,
  platforms:[{line:"2",floor:"3F",x:0,z:0,length:47,shape:"sides"}],
  halls:{"1F":[[0,0,52,20]],"2F":[[0,0,47,13.5],[-18,0,9,17],[18,0,10,17]]},
  stairs:[-5.3,5.3].flatMap(z=>[["2F","3F",-8,z,-11,z],["2F","3F",-7,z,-4,z],
    ["2F","3F",8,z,5,z],["2F","3F",10,z,13,z]]),
  gates:[["2F",-10,0,true],["2F",12,0,true]],
  exits:[
    ["1",22.5,8.5,22.5,14.5],["2",17,8.5,17,14.5],["3",-17,8.5,-17,14.5],["4",-22,8.5,-22,14.5],
    ["5",-22,-8.5,-22,-14.5],["6",-17,-8.5,-17,-14.5],["7",17,-8.5,17,-14.5],["8",22.5,-8.5,22.5,-14.5],
  ],
  sidewalks:[["1","2"],["3","4"],["5","6"],["7","8"]],
  lifts:[["2","내부#1",-2,5.3],["2","내부#2",2,-5.3],["2","외부#1",-15.3,7],["2","외부#2",-15.3,-7]],
  rooms:[],offices:[["2F",3,1]],restrooms:[["2F",0,1]],
};

// Dogok has an official diagram and a room listing but no lift installation
// row in this snapshot. Show only the drawn shafts, never a service status.
const dogok = {
  id:"dogok",station:"도곡",files:{3:"dogok-line3"},
  escalators:["1","3"],
  floors:["B4","B3","B2","B1","1F"],angle:-.66,height:8,
  platforms:[{line:"3",floor:"B4",x:0,z:0,length:46,shape:"sides"}],
  halls:{
    B1:[[0,0,15,15],[0,-7,7,10],[0,7,7,10]],
    B2:[[0,0,20,15],[0,-10,8,9],[0,10,8,9]],
    B3:[[0,0,17,14],[0,-9,8,6],[0,9,8,6]],
  },
  stairs:[...[-5.3,5.3].flatMap(z=>[["B4","B2",-13,z,-9,z],["B4","B2",14,z,10,z],
    ["B2","B1",-7,z,-4,z],["B2","B1",6,z,3,z]]),
    ["B3","B2",0,7,0,11],["B3","B2",0,-7,0,-11]],
  gates:[["B1",0,-6],["B2",-3,0,true],["B2",0,7]],
  exits:[
    ["1",-2,-12,-2,-18],["2",2,-12,2,-18],["3",2,12,2,18],["4",-2,12,-2,18],
  ],
  sidewalks:[["1","2"],["3","4"]],
  lifts:[],connections:[["B4","B2",-5.7,5.3],["B4","1F",5.8,-5.3]],
  rooms:[["3","B2",4.2,2.6]],offices:[["B2",5,-.7]],restrooms:[["B2",-7,-1],["B1",0,4]],
};

export const stationPlans = [hyehwa,seongsu,ddp,seoul,cityhall,dongdaemun,jamsil,gangnam,gangbyeon,samseong,
  hansung,sindang,sangwangsimni,wangsimni,hanyang,ttukseom,dogok,...roomStationPlans];

export function planFor(station,line) {
  const name = guideStation(station);
  return stationPlans.find(plan=>plan.station===name && (!line || Object.hasOwn(plan.files,line)));
}

export function planImage(station,line) {
  const id = planFor(station,line)?.files[line];
  return id && "station-maps/"+id+".jpg";
}

export function planLifts(plan) {
  const { records } = stationElevators(plan.station);
  return plan.lifts.map(([line,id,x,z,mapExit,mapLevels])=>{
    const match = records.find(record=>record.line===line && record.id===id);
    if (!match) return;
    const mapped=mapLevels && {lower:mapLevels[0],upper:mapLevels[1],levels:mapLevels.join(" ↔ "),mapLevels};
    const landings=plan.landings?.[line+"|"+id];
    return {...match,...mapped,x,z,mapExit,landings};
  }).filter(Boolean);
}
