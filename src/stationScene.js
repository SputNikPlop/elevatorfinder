import * as T from "three";
import { blocks, createTraveler, buildLift, fade, releaseRenderer, trailMaterials, trailLine } from "./stationMeshes.js";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { landingDistance, liftMotion } from "./liftMotion.js";

const stationHeight = 4.6;
// Explode the two levels in the isolated cutaway so a phone can show the
// whole width of the platform without the concourse covering the train.
const diagramHeight = 6.6;
const platformDoorX = 4.8;
const liftX = -2.6;
const doorX = 1.35;
const liftZ = 5.65;
const landingZ = liftZ + landingDistance;
const ink = 0x254953, teal = 0x08755e, cream = 0xfff9e5, stone = 0xb5c9c7;

// Stack the finish directly on its support. Overlap would put two different
// colors at identical depths along every exposed edge of the cutaway.
function slab(box, x, top, z, width, depth, thickness, finish = .1) {
  box(stone, x, top - (thickness + finish)/2, z, width, thickness - finish, depth);
  box(cream, x, top - finish/2, z, width, finish, depth);
}

export function buildStation(scene) {
  const height = stationHeight;
  const cube = new T.BoxGeometry();
  const lower = blocks(scene, cube, box => {
    box(0x62777b, 0, -.74, 0, 24, .32, 6);
    for (const s of [-1, 1]) {
      slab(box, 0, 0, s*5.7, 24, 5.4, .64, .16);
      box(0xe8a520, 0, .013, s * 3.5, 24, .026, .15);
      for (const z of [.83, 2.17]) box(ink, 0, -.47, s*z, 24, .16, .1);
      for (let x = -11.5; x < 12; x++) {
        box(0x405861, x, -.55, s*1.5, .23, .1, 2.25);
        box(0xd4d8cd, x, .002, s*5.8, .021, .02, 5.1);
      }
      // Platform screen doors with clear openings and a Line 4 stripe.
      for (let x = -11.25; x < 12; x += 1.5) {
        box(0x768e92, x, .33, s*3.08, .095, .66, .12);
        box(stone, x, 1.6, s*3.08, .065, 1.9, .09);
      }
      box(ink, 0, 2.55, s*3.08, 24, .16, .13);
      box(0x1189ac, 0, .64, s*3.08, 24, .12, .13);
      for (const x of [-10, 0, 10]) {
        box(stone, x, (height-.41)/2, s*4.35, .32, height-.41, .32);
        box(0x1485a7, x, 2, s*4.35, .35, .38, .35);
      }
      for (let i = 0; i < 18; i++) {
        const y = (height-.02)*(i+1)/18;
        box(0xe8e8d9, 4.5+i*.29, y-.15, s*5.9, .31, .3, 1.7);
        for (const edge of [-.82,.82]) box(ink, 4.5+i*.29, y+.35, s*5.9+edge, .3, 1, .075);
      }
    }
  });
  // Split along the tracks so the far landing and ticket gates remain
  // visible while the nearer half is cut away to reveal the platform.
  const upper = [-1,1].map(s => ({
    s, mesh: blocks(scene,cube,box => {
      slab(box,0,height,s*2.025,24,4.05,.46,.12);
      for (const [x,w] of [[-7.95,8.1],[1.5,5.6],[10.65,2.7]]) {
        slab(box, x, height, s*6.225, w, 4.35, .41);
        box(ink, x, height+.8, s*8.35, w, .06, .07);
        for (let j = .1; j < w; j+=1) box(stone,x-w/2+j,height+.4,s*8.35,.055,.8,.055);
      }
      slab(box,liftX,height,s*7.615,2.6,1.57,.41);
      box(ink,liftX,height+.8,s*8.35,2.6,.06,.07);
      for (let i = 0; i < 5; i++) {
        const z = s*(.46+i*.77);
        box(0x91a8ae, 3, height+.45, z, 1.24, .9, .3);
        box(ink, 3, height+.95, z, 1.25, .1, .31);
        box(0x67edbc, 2.6, height+1.02, z, .24, .04, .21);
      }
    }),
  }));
  const trains = blocks(scene, cube, box => {
    for (const s of [-1,1]) {
      box(ink, 0, -.12, s*1.5, 23.74, .53, 2.35);
      box(0xe4eeee, 0, 1.42, s*1.5, 23.8, 2.82, 2.68);
      box(0xf7f9ee, 0, 2.89, s*1.5, 23.75, .17, 2.47);
      for (const x of [-8, -2, 4, 9]) box(stone, x, 3.03, s*1.5, 1.8,.14,1.35);
      for (const z of [s*.14,s*2.86]) {
        box(0x078bb9, 0,.54,z,23.74,.29,.05);
        for (let x = doorX-12; x < 12; x+=4) {
          box(0x91abb0, x, 1.32,z,1.48,2.5,.09);
          box(ink,x,1.32,z,.045,2.46,.12);
          for (const offset of [-.35,.35]) box(ink,x+offset,1.78,z,.52,.97,.12);
          if (x < 9) box(ink,x+2,1.78,z,2.04,1.02,.07);
        }
      }
    }
  });
  const door = blocks(scene, cube, box => {
    box(0xb2ed59, doorX,1.31,2.98,1.5,2.54,.06);
    for (const offset of [-.35,.35]) box(teal,doorX+offset,1.78,3.02,.53,1,.02);
    box(teal,doorX,1.31,3.02,.04,2.54,.02);
    box(0xb2ed59,doorX,.01,3.95,1.6,.06,1.6);
  });
  const lifts = [-1,1].map(s => buildLift(scene,cube,liftX,s*liftZ,s,height));
  return {lower,upper,trains,door,lifts};
}

// Context for the two-floor schematic. Only the landing and door are route
// endpoints. The other fixtures never become selectable landmarks.
function fareGates(box,x,y,z) {
  for (let i=0;i<4;i++) {
    const lane = x+i*1.1;
    box(0x8ea7a7,lane,y+.46,z,.35,.92,1.43);
    box(ink,lane,y+.99,z,.37,.14,1.48);
    box(0x78e9be,lane,y+1.08,z+.46,.21,.05,.32);
    box(0xffdd7d,lane,y+.74,z+.73,.19,.082,.05);
    if (i<3) box(0x4c7776,lane+.55,y+.57,z,.71,.46,.09);
  }
}

function seats(box,x,y,z) {
  for (const side of [-1,1]) box(ink,x+side*1.1,y+.22,z,.14,.44,.61);
  for (let i=-1;i<=1;i++) {
    box(0x6ba6ac,x+i,y+.51,z,.95,.14,.82);
    box(0x438895,x+i,y+.8,z-.34,.95,.44,.12);
  }
}

function platformTrain(box) {
  // Rails and a short car behind the walking route. Keep real depth here
  // so rotating behind the train still occludes the path and the rider.
  const z = -5.55;
  box(0x6c8386,0,-.72,z,17,.3,3.1);
  for (let i=-8;i<=8;i++) box(0x4a6267,i,-.54,z,.20,.09,2.36);
  for (const s of [-1,1]) box(ink,0,-.42,z+s*.72,17,.14,.1);
  box(ink,0,-.095,z,16.22,.51,2.33);
  box(0xd5e4e5,0,1.44,z,16.52,2.73,2.75);
  box(0xf5f8ef,0,2.89,z,16.45,.17,2.58);
  for (const x of [-5.2,0,5.2]) box(stone,x,3.05,z,2.08,.15,1.34);
  for (const s of [-1,1]) {
    const front = z+s*1.395;
    box(0x277aa0,0,.55,front,16.44,.25,.05);
    for (const x of [platformDoorX-11.4,platformDoorX-5.7,platformDoorX]) {
      const highlight = x===platformDoorX && s===1;
      box(highlight ? 0xbcea6c : 0x91a9af,x,1.31,front,1.63,2.48,.105);
      box(ink,x,1.34,front+s*.057,.042,2.38,.026);
      for (const offset of [-.39,.39]) box(ink,x+offset,1.77,front+s*.065,.56,.95,.04);
      for (const offset of [1.81,3.87]) {
        if (x+offset < 7.4) box(ink,x+offset,1.75,front,1.72,1.02,.083);
      }
    }
  }
  box(0xefb12e,0,.016,-3.59,17,.032,.16);
  box(0xbcea6c,platformDoorX,.024,-3.18,1.7,.035,1.1);
}

// The street and transfer variants don't infer a platform from floor numbers.
export function buildStreet(scene, layout = "street") {
  const height = diagramHeight;
  const indoor = layout !== "street";
  const platform = layout === "platform";
  const group = new T.Group();
  scene.add(group);
  const cube = new T.BoxGeometry();
  const lift = buildLift(group,cube,0,0,1,height);
  blocks(group, cube, box => {
    slab(box, 0, 0, 0, 17, 8, .585);
    box(0xe7ac36,0,.02,2.15,17,.04,.22);
    if (platform) platformTrain(box);
    else fareGates(box,-7.1,0,-.55);
    if (platform) seats(box,-4.7,0,-.55);
    else seats(box,4.8,0,-1.55);
    for (const s of [-1,1]) {
      box(stone,s*7.42,(height-.49)/2,-2.45,.44,height-.49,.44);
      box(0x277aa0,s*7.42,2.04,-2.45,.46,.5,.46);
      box(ink,s*7.42,height-.66,-2.45,.56,.3,.56);
    }
  });
  const decks = [-1,1].map(s => {
    const wing = blocks(group,cube,box => {
      slab(box, s*5, height, 0, 7.6, 8, .49);
      box(ink,s*5,height+.7,3.9,7.6,.07,.07);
      for (let i=2;i<=8;i++) {
        box(stone,s*i,height+.35,3.9,.05,.7,.05);
        box(0xd7dace,s*i,height,0,.025,.02,7.96);
      }
      if (!indoor) for (const x of [4.5,7.6]) {
        box(0x866248,s*x,height+1.08,-2,.26,1.84,.26);
        box(0xabbab0,s*x,height+.08,-2,1.35,.16,1.35);
        box(0x597d63,s*x,height+.17,-2,1.1,.04,1.1);
      }
      if (indoor && s<0) fareGates(box,-6.83,height+.012,-.66);
      else seats(box,s*4.94,height+.012,indoor ? -.9 : -.2);
      for (let z=-3;z<=3;z++) box(0xd7dace,s*5,height,z,7.56,.02,.025);
      box(0xe7ac36,s*4.9,height+.03,1.7,7.8,.06,.2);
    });
    const trees = !indoor && blocks(group, new T.IcosahedronGeometry(1,1), crown => {
      for (const x of [4.5*s,7.6*s]) {
        const y = height + (Math.abs(x) > 6 ? 2.1 : 2.45);
        crown(0x538765,x,y,-2,1.08,1.1,1);
        crown(0x80b578,x+.27,y+.68,-2,.83,.87,.84);
        crown(0x689e63,x-.55,y+.19,-1.6,.72,.73,.64);
        crown(0xd5d8c6,x,height+.012,-2,1.42,.016,1.2);
      }
    });
    return {wing,s,trees};
  });
  const landing = blocks(group,cube,box => slab(box,0,height,2.59,2.4,2.82,.44));
  // Project the passenger's feet and head onto the upper floor along the
  // viewing ray. Only fade pieces between the camera and the passenger.
  const position = new T.Vector3(), view = new T.Vector3();
  function cutaway(camera, rider) {
    const y = rider?.visible ? rider.getWorldPosition(position).y : height;
    camera.getWorldDirection(view).negate();
    const feet = Math.max(0,height-y)/Math.max(view.y,.01);
    const head = Math.max(0,height-y-2.3)/Math.max(view.y,.01);
    const mid = (feet+head)/2, half = (feet-head)/2;
    const length = Math.hypot(view.x,view.z) || 1;
    const nx = view.z/length, nz = -view.x/length;
    function opacity(x,z,halfWidth,halfDepth) {
      const dx = x-position.x, dz = z-position.z;
      // The two deck axes and the normal of the projected line segment
      // distinguish a true obstruction from a near miss at a deck corner.
      const overlap = Math.min(
        halfWidth + Math.abs(view.x)*half - Math.abs(dx-view.x*mid),
        halfDepth + Math.abs(view.z)*half - Math.abs(dz-view.z*mid),
        halfWidth*Math.abs(nx) + halfDepth*Math.abs(nz) - Math.abs(nx*dx+nz*dz)
      );
      return 1-.94*T.MathUtils.smoothstep(height-y,0,.4)*T.MathUtils.smoothstep(overlap,-.72,-.35);
    }
    fade(landing,opacity(0,2.59,1.2,1.41));
    for (const {wing,s,trees} of decks) {
      const alpha = opacity(s*5,0,3.8,4);
      fade(wing,alpha);
      if (trees) fade(trees,alpha);
    }
  }
  return {group, ...lift, cutaway};
}

function markerTexture(kind) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 128;
  const ctx = canvas.getContext("2d");
  ctx.scale(2,2);
  function disc(radius, color) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(32,32,radius,0,Math.PI*2);
    ctx.fill();
  }
  disc(11,"white");
  disc(8,kind === "target" ? "#00604e" : "#1163d8");
  if (kind === "target") {
    disc(5,"#c5ff65");
    ctx.lineCap = ctx.lineJoin = "round";
    ctx.beginPath();
    ctx.moveTo(24,8); ctx.lineTo(32,16); ctx.lineTo(40,8);
    ctx.strokeStyle = "#00604e"; ctx.lineWidth = 6; ctx.stroke();
    ctx.strokeStyle = "#c5ff65"; ctx.lineWidth = 3; ctx.stroke();
  }
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  return map;
}

// A small traveler facing local +Z. Pose the limbs by distance, so pausing or
// rotating the camera never advances the gait. Batch all pieces in one draw.
function buildRider(scene) {
  const {rider,step}=createTraveler(scene);
  const direction = new T.Vector3();
  return function place(visible, curve, progress, side, cabin, motion) {
    rider.visible = visible;
    if (!visible) return null;
    // A passenger belongs to the moving car from boarding through alighting.
    // Only the walk to the landing is positioned in world space.
    const parent = curve ? scene : cabin;
    if (rider.parent !== parent) parent.add(rider);
    const stride = curve ? Math.sin(progress * Math.PI * 10) : motion.stride;
    const footY = .045 + .025*stride*stride;
    if (curve) {
      curve.getPointAt(progress, rider.position);
      curve.getTangentAt(progress, direction);
      const heading = Math.atan2(direction.x,direction.z);
      const faceLift = side === 1 ? -Math.PI : 0;
      rider.rotation.y = T.MathUtils.lerp(heading,faceLift,T.MathUtils.smoothstep(progress,.91,1));
      rider.position.y = (rider.position.y > diagramHeight/2 ? diagramHeight : 0) + footY;
    } else {
      rider.rotation.y = Math.PI*(motion.turn-1);
      rider.position.set(0,footY,motion.distance);
    }
    step(stride);
    return rider;
  };
}

// Keep screen-sized strokes, but test every fragment against the station depth buffer.
// The three strokes share a centerline and must not occlude each other.
export function buildWaypoints(scene, makeTexture = markerTexture, layout = "street") {
  const trail = new T.Group();
  scene.add(trail);
  const strokes=trailMaterials();
  const routes = new Map();
  function route(key, curve) {
    const points = curve.getPoints(curve.isLineCurve3 ? 1 : 24);
    const group=trailLine(points,strokes);
    trail.add(group);
    routes.set(key, {group, curve, end:points.at(-1)});
  }
  for (const s of [-1,1]) {
    const z = s*landingZ;
    const bottom = new T.Vector3(liftX,.22,z);
    route("walk"+s, new T.CubicBezierCurve3(new T.Vector3(doorX,.18,s*3.96),
      new T.Vector3(doorX,.2,z), new T.Vector3(.6,.22,z), bottom));
  }
  for (const y of [0,diagramHeight]) {
    const start = new T.Vector3(platformDoorX,y+.22,landingDistance);
    const end = new T.Vector3(0,y+.22,landingDistance);
    const path = !y && layout === "platform" ? new T.CubicBezierCurve3(
      new T.Vector3(platformDoorX,.22,-3.15), start, new T.Vector3(4.3,.22,landingDistance), end
    ) : new T.LineCurve3(start,end);
    route(y ? "topWalk" : "baseWalk",path);
  }

  function marker(kind) {
    const map = makeTexture(kind);
    const sprite = new T.Sprite(new T.SpriteMaterial({map, depthWrite:false}));
    sprite.name = kind;
    sprite.renderOrder = kind === "pin" ? 6 : kind === "target" ? 5 : 4;
    scene.add(sprite);
    return sprite;
  }
  const facing = new T.Vector3();
  const target = marker("target"), pin = marker("pin");
  const placeRider = buildRider(scene);
  return {
    update(state, s, unitsPerPixel, confirmed, camera, cabin, motion) {
      const {segment,phase,reduced} = state;
      const current = !state.outage && (routes.get(segment) || (segment && routes.get(segment+s)));
      for (const route of routes.values()) route.group.visible = route === current;
      const progress = segment === "walk"
        ? state.step === "arrive" ? phase*.4 : .4 + phase*.6
        : phase;
      const ride = segment === "street" || segment === "rise";
      const showRider = (!!current || ride) && !state.outage && !state.floor && (state.diagram || !reduced);
      const rider = placeRider(showRider, current?.curve, progress, s, cabin, motion);
      // Only draw walking paths on the floor. The cabin itself shows vertical movement.
      target.visible = !!current && progress < .91;
      if (current) target.position.copy(current.end);
      pin.visible = !!confirmed;
      if (confirmed) pin.position.set(...confirmed);
      // Pull the billboards slightly forward along the orthographic view ray.
      // Their centers stay aligned with the trail while the floor clears the rim.
      camera.getWorldDirection(facing);
      const clearance = Math.min(.55, unitsPerPixel*14);
      if (target.visible) target.position.addScaledVector(facing, -clearance);
      if (pin.visible) pin.position.addScaledVector(facing, -clearance);
      target.scale.setScalar(64*unitsPerPixel);
      pin.scale.copy(target.scale);
      return rider;
    },
    dispose() {
      target.material.map.dispose();
      pin.material.map.dispose();
    },
  };
}

// A drag that returns to its starting point is still a drag. Cancel the tap as
// soon as it moves out of the touch tolerance or becomes a pinch.
export function onLandmarkTap(canvas, select) {
  let start;
  function down(event) {
    start = event.isPrimary && event.button === 0 ? event : null;
  }
  function move(event) {
    if (start && Math.hypot(event.clientX-start.clientX,event.clientY-start.clientY) > 6) cancel();
  }
  function cancel() { start = null; }
  function up(event) {
    move(event);
    const tapped = start && event.pointerId === start.pointerId;
    cancel();
    if (tapped) select(event);
  }
  const handlers = {pointerdown:down, pointermove:move, pointerup:up, pointercancel:cancel, lostpointercapture:cancel};
  for (const [type,handle] of Object.entries(handlers)) canvas.addEventListener(type,handle);
  return () => {
    for (const [type,handle] of Object.entries(handlers)) canvas.removeEventListener(type,handle);
  };
}

// Fit both levels at the widest angle of the ride. Keep the scale stable as
// the rider moves, reserving space above and below for the viewer controls.
const viewSize = {
  station:  {width:30.6, height:20.5, centerY:2.5},
  platform: {width:22.2, height:14.2, centerY:3.3},
  indoor:   {width:21.4, height:14.7, centerY:3.3},
  street:   {width:21.4, height:16.8, centerY:4.65},
};

export function frameStation(camera, target, width, heightPx, layout, state, rise, manual, inset = 60) {
  const view = viewSize[layout];
  const aspect = width/heightPx;
  const clearHeight = Math.max(heightPx*.56,heightPx-2*inset);
  const span = Math.max(view.width/aspect,view.height*heightPx/clearHeight);
  camera.left = -span*aspect/2; camera.right = -camera.left;
  camera.top = span/2; camera.bottom = -camera.top;
  camera.updateProjectionMatrix();

  // Zooming in follows the lift. Dragging preserves the rider's camera angle.
  if (manual) camera.position.sub(target);
  const focus = T.MathUtils.smoothstep(camera.zoom,1,2.1);
  if (layout === "station") {
    const s = state.side === "hansung" ? -1 : 1;
    const all = state.overview || state.side === "unknown";
    const follow = all ? 0 : focus;
    target.set((state.step === "arrive" ? .2 : -1.85)*follow,
      T.MathUtils.lerp(view.centerY,2.2+rise*.48,follow),s*4.9*follow);
    if (!manual) camera.position.set(-11*s,all ? 19 : 17,26*s);
  } else {
    const ride = rise / diagramHeight;
    target.set(0,T.MathUtils.lerp(view.centerY,1.8+ride*5.5,focus),
      layout === "platform" ? -1.25*(1-focus) : 0);
    if (!manual) {
      const front = state.segment === "street" ? T.MathUtils.smoothstep(state.phase,0,.34)*(1-T.MathUtils.smoothstep(state.phase,.7,1)) : 0;
      const angle = T.MathUtils.lerp(11,2.7,front);
      const elevation = layout === "platform" ? 9.4 : 13;
      camera.position.set(state.exit === "2" || layout === "platform" ? -angle : angle,
        T.MathUtils.lerp(elevation+ride*2,7,front),26);
    }
  }
  camera.position.add(target);
}

export function createStationScene(canvas, {label, fail, pick, layout = "street", levels, inset}) {
  const renderer = new T.WebGLRenderer({canvas, alpha:true, antialias:true});
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75));
  const scene = new T.Scene();
  scene.add(new T.HemisphereLight(0xffffff,0xb4cecb,2.12));
  const sun = new T.DirectionalLight(0xfff9e9,2.1);
  sun.position.set(4,10,5);
  scene.add(sun);
  const platforms = new T.Group();
  scene.add(platforms);
  const station = buildStation(platforms);
  const street = buildStreet(scene, layout);
  const grid = new T.GridHelper(90,60,0xbacfc9,0xbacfc9);
  grid.position.y = -1.1;
  grid.material.transparent = true;
  grid.material.opacity = .18;
  scene.add(grid);
  const shadowCanvas = document.createElement("canvas");
  shadowCanvas.width = shadowCanvas.height = 128;
  const ctx = shadowCanvas.getContext("2d");
  const blur = ctx.createRadialGradient(64,64,5,64,64,64);
  blur.addColorStop(0,"#304e48"); blur.addColorStop(1,"#304e4800");
  ctx.fillStyle = blur; ctx.fillRect(0,0,128,128);
  const texture = new T.CanvasTexture(shadowCanvas);
  const shadow = new T.Mesh(new T.PlaneGeometry(36,24),new T.MeshBasicMaterial({map:texture,transparent:true,opacity:.45}));
  shadow.rotation.x = -Math.PI/2;
  shadow.position.y = -1;
  scene.add(shadow);

  const camera = new T.OrthographicCamera(-1,1,1,-1,1,100);
  const controls = new OrbitControls(camera,canvas);
  controls.enablePan = false;
  controls.minZoom = .55;
  controls.maxZoom = 4;
  controls.minPolarAngle = .24;
  controls.maxPolarAngle = 1.51;
  let state, motion, width, heightPx, framedZoom, manual = false;
  const point = new T.Vector3();
  const waypoints = buildWaypoints(scene, markerTexture, layout);
  function project(el, xyz) {
    if (!xyz) { el.hidden = true; return; }
    point.set(...xyz).project(camera);
    const x = (point.x+1)*width/2, y = (1-point.y)*heightPx/2;
    el.hidden = x < 0 || x > width || y < 0 || y > heightPx;
    el.style.left = x+"px";
    el.style.top = y+"px";
  }
  function draw() {
    if (!state || !width || !heightPx) return;
    if (camera.zoom !== framedZoom) return fit();
    const {side,position,step,overview} = state;
    const s = !street.group.visible && side === "hansung" ? -1 : 1;
    const lift = street.group.visible ? street : station.lifts.find(l => l.s === s);
    const height = lift.height;
    const anchors = street.group.visible
      ? state.positionExit === state.exit ? { lobby:[0,.22,landingDistance], outside:[0,height+.15,landingDistance] } : {}
      : { door:[doorX,.18,s*3.96], lower:[liftX,.22,s*landingZ], upper:[liftX,height+.15,s*landingZ] };
    const rider = waypoints.update(state, s, (camera.top-camera.bottom)/(heightPx*camera.zoom), anchors[position], camera, lift.cabin, motion);
    if (street.group.visible) street.cutaway(camera,rider);
    renderer.render(scene,camera);
    if (street.group.visible) {
      if (label) project(label, [0,height+2.8,0]);
      if (levels) {
        project(levels.lower, [-6.4,.2,3.42]);
        project(levels.upper, [-6.4,height+.2,3.42]);
      }
      return;
    }
    project(label,overview || step === "street" || side === "unknown" ? null :
      step === "arrive" ? [doorX,2.72,s*3.03] :
      [liftX, height+2.8, s*liftZ]);
  }
  function fit() {
    if (!state || !width || !heightPx) return;
    const active = street.group.visible ? street : station.lifts[state.side === "hansung" ? 0 : 1];
    frameStation(camera,controls.target,width,heightPx,street.group.visible ? layout : "station",
      state,active.cabin.position.y,manual,inset);
    framedZoom = camera.zoom;
    // A camera change already renders via OrbitControls' change event.
    if (!controls.update()) draw();
  }
  const resize = new ResizeObserver(() => {
    width = canvas.clientWidth; heightPx = canvas.clientHeight;
    if (width && heightPx) renderer.setSize(width,heightPx,false);
    fit();
  });
  resize.observe(canvas);
  function interact() { manual = true; }
  controls.addEventListener("start", interact);
  controls.addEventListener("change", draw);
  canvas.addEventListener("webglcontextlost",fail);
  function selectLandmark(event) {
    if (!state || street.group.visible) return;
    const rect = canvas.getBoundingClientRect();
    const ray = new T.Raycaster();
    ray.setFromCamera({ x:2*(event.clientX-rect.left)/width-1, y:1-2*(event.clientY-rect.top)/heightPx },camera);
    const targets = station.lifts.flatMap(l => [l.cabin, l.shaft, l.landings]);
    if (station.door.visible) targets.push(station.door);
    const hit = ray.intersectObjects(targets,true).find(hit => hit.object.name !== "preview");
    if (hit) pick(hit.object === station.door ? "door" : hit.point.y >= stationHeight ? "upper" : "lower");
  }
  const removeTap = pick && onLandmarkTap(canvas, selectLandmark);
  return {
    update(next) {
      if (next.view !== state?.view) { manual = false; camera.zoom = 1; }
      state = next;
      const {side,step,phase,floor,overview,outage} = next;
      const all = overview || side === "unknown";
      street.group.visible = next.diagram || (step === "street" && Boolean(next.exit) && !overview);
      platforms.visible = !street.group.visible;
      const riding = !outage && !overview && !floor && (step === "ride" || next.segment === "street");
      const atTop = floor === "B1" || next.segment === "topWalk" ||
        (step === "street" && (!next.exit || next.position === "outside" && next.positionExit === next.exit));
      motion = riding ? liftMotion(phase, next.descending) : liftMotion(0,atTop);
      if (street.group.visible) {
        street.setPose(motion);
        fit();
        return;
      }
      const arriving = step === "arrive" && !overview;
      station.door.visible = arriving;
      station.door.scale.z = side === "hansung" ? -1 : 1;
      fade(station.trains,floor === "B1" ? .13 : 1);
      const deck = step === "street" ? 1 : step === "ride" ? T.MathUtils.smoothstep(motion.rise,.76,.98) : 0;
      for (const {mesh,s} of station.upper) {
        const farSide = s !== (side === "hansung" ? -1 : 1);
        fade(mesh,floor === "B2" ? 0 : overview || floor === "B1" || farSide ? 1 : deck);
      }
      fade(station.lower,floor === "B1" ? .13 : 1);
      for (const lift of station.lifts) {
        const active = all || lift.s === (side === "hansung" ? -1 : 1);
        lift.setPose(active ? motion : {rise:0,door:0},active);
      }
      fit();
    },
    adjust(action) {
      if (action === "reset") {
        manual = false;
        camera.zoom = 1;
        fit();
        return;
      }
      interact();
      if (action === "left" || action === "right") {
        camera.position.sub(controls.target).applyAxisAngle(new T.Vector3(0,1,0),action === "left" ? -.32 : .32).add(controls.target);
      } else {
        camera.zoom = T.MathUtils.clamp(camera.zoom*action,controls.minZoom,controls.maxZoom);
        camera.updateProjectionMatrix();
      }
      if (!controls.update()) draw();
    },
    dispose() {
      resize.disconnect();
      removeTap?.();
      controls.removeEventListener("start",interact);
      controls.removeEventListener("change",draw);
      canvas.removeEventListener("webglcontextlost",fail);
      controls.dispose();
      scene.traverse(obj => {
        obj.geometry?.dispose();
        obj.material?.dispose();
        if (obj.isInstancedMesh) obj.dispose();
      });
      waypoints.dispose();
      texture.dispose();
      releaseRenderer(renderer);
    },
  };
}
