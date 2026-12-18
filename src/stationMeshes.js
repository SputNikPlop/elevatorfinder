import * as T from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";

import { Line2 } from "three/addons/lines/Line2.js";
import { LineMaterial } from "three/addons/lines/LineMaterial.js";
import { LineGeometry } from "three/addons/lines/LineGeometry.js";

// Phones have a small pool of WebGL contexts. Disposing GPU resources
// alone leaves the context alive until the canvas is garbage collected.
// A still-mounted canvas can be reused when switching models.
export function releaseRenderer(renderer) {
  renderer.dispose();
  if (!renderer.domElement.isConnected && !renderer.getContext().isContextLost()) {
    renderer.forceContextLoss();
  }
}

// Batch repeated architectural details into a single draw call per moving part.
export function blocks(parent, geometry, build) {
  const parts = [];
  build((color, x, y, z, w, h, d) => parts.push({ color, x, y, z, w, h, d }));
  const mesh = new T.InstancedMesh(geometry, new T.MeshLambertMaterial(), parts.length);
  const matrix = new T.Matrix4();
  parts.forEach(({ color, x, y, z, w, h, d }, i) => {
    mesh.setMatrixAt(i, matrix.makeScale(w, h, d).setPosition(x, y, z));
    mesh.setColorAt(i, new T.Color(color));
  });
  parent.add(mesh);
  return mesh;
}

// The parent and stroller travel as one object through the station and lift.
// Keep both inside the cabin footprint, with the stroller facing local +Z.
export function createTraveler(scene) {
  const navy = 0x17364a, coat = 0xe76c45, skin = 0xffc18e;
  const stroller = 0x087964, canopy = 0xffd978, wheel = 0x263d43;
  const rider = new T.Group();
  scene.add(rider);
  const limbs = [];
  const figure = blocks(rider, new RoundedBoxGeometry(1,1,1,2,.18), box => {
    let count = 0;
    function part(...args) {
      box(...args);
      return count++;
    }
    // The face is visible from the usual elevated camera angle.
    part(navy, 0,1.46,-.38, .46,.49,.43);
    part(skin, 0,1.43,-.12, .39,.39,.34);
    part(navy, 0,1.67,-.29, .48,.16,.43);
    part(coat, 0,.91,-.34, .48,.67,.38);
    part(0xffe9a0, 0,.98,-.135, .32,.12,.045);
    for (const s of [-1,1]) {
      part(navy, s*.11,1.45,.065, .045,.06,.018);
      const leg = part(navy, s*.13,.36,-.34, .18,.57,.23);
      part(0xffffff, s*.13,.08,-.28, .21,.12,.32);
      const arm = part(coat, s*.3,.98,0, .15,.18,.62);
      part(skin, s*.3,.91,.31, .13,.11,.13);
      limbs.push({leg,arm,s});
    }
    // Open handle, frame, basket and sun hood make the stroller readable.
    for (const s of [-1,1]) {
      part(wheel, s*.37,.37,.56, .055,.69,.055);
      part(wheel, s*.35,.64,.35, .055,.54,.055);
      part(stroller, s*.33,.47,.85, .065,.45,.065);
      part(wheel, s*.32,.24,.93, .055,.3,.055);
    }
    part(wheel, 0,.88,.31, .72,.065,.065);
    part(stroller, 0,.54,.76, .72,.32,.68);
    part(canopy, 0,.83,.68, .79,.12,.56);
    part(canopy, 0,.68,1.01, .79,.3,.12);
    part(navy, 0,.24,.68, .65,.12,.58);
  });
  rider.name = "preview";
  figure.frustumCulled = false;
  const wheels = new T.Group();
  const tyre = new T.CylinderGeometry(.18,.18,.075,12);
  const tyreMaterial = new T.MeshLambertMaterial({color:wheel});
  for (const z of [.5,.86]) for (const x of [-.39,.39]) {
    const disc = new T.Mesh(tyre,tyreMaterial);
    disc.rotation.z = Math.PI/2;
    disc.position.set(x,.18,z);
    wheels.add(disc);
  }
  rider.add(wheels);
  const rest = Array.from({length:figure.count}, (_, i) => {
    const matrix = new T.Matrix4();
    figure.getMatrixAt(i,matrix);
    return matrix;
  });
  const pose = new T.Matrix4(), pivot = new T.Matrix4();
  function swing(index, y, angle) {
    pose.makeRotationX(angle).multiply(pivot.makeTranslation(0,-y,0));
    pose.premultiply(pivot.makeTranslation(0,y,0));
    for (const i of [index,index+1]) figure.setMatrixAt(i, pivot.multiplyMatrices(pose,rest[i]));
  }
  function step(stride) {
    for (const {leg,arm,s} of limbs) {
      swing(leg,.48,s*stride*.55);
      swing(arm,.835,-s*stride*.54);
    }
    figure.instanceMatrix.needsUpdate = true;
  }
  return {rider,step};
}

const ink = 0x254953, teal = 0x08755e, glass = 0x85dbbd;

// Each car uses local coordinates with the doorway facing +Z. Mirroring the
// entire lift keeps the rider, sill and doors together on either platform.
export function buildLift(parent, cube, x, z, s, height) {
  const root = new T.Group(), cabin = new T.Group();
  root.position.set(x,0,z);
  root.rotation.y = s === 1 ? 0 : Math.PI;
  parent.add(root);
  root.add(cabin);
  const shaft = blocks(root,cube,box => {
    const top = height+2.7;
    for (const dx of [-1.12,1.12]) for (const dz of [-1.12,1.12])
      box(0x28655c,dx,top/2,dz,.12,top,.12);
    // Open perimeter beams leave the full center of the shaft clear.
    for (const dx of [-1.12,1.12]) {
      box(teal,dx,height-.10,0,.15,.20,2.35);
      box(teal,dx,top+.01,0,.18,.16,2.4);
    }
    for (const dz of [-1.12,1.12]) box(teal,0,top+.01,dz,2.07,.16,.18);
    for (const y of [0,height]) {
      box(0x91b3ac,0,y+.019,1.11,1.97,.038,.24);
      box(teal,0,y+2.41,1.12,2.08,.15,.14);
      for (const side of [-1,1]) box(0x7ab6a6,side*.992,y+1.18,1.128,.12,2.30,.106);
      box(ink,.99,y+1.26,1.194,.104,.23,.032);
      box(0xffe48b,.99,y+1.29,1.215,.056,.059,.015);
    }
  });
  // The landing doors stay on their own floor when the cabin departs.
  // Animate all four glass leaves together in one instanced draw.
  const landings = blocks(root,cube,box => {
    for (const y of [0,height]) for (const side of [-1,1])
      box(0x61aa9c,side*.47,y+1.18,1.066,.91,2.28,.036);
  });
  const leaf = new T.Matrix4();
  let lowerDoor, upperDoor;
  function slideLanding(index,y,open) {
    const width = .91-.58*open;
    for (const side of [-1,1]) {
      const x = side*(.47+.29*open);
      landings.setMatrixAt(index++,leaf.makeScale(width,2.28,.036).setPosition(x,y+1.18,1.066));
    }
    landings.instanceMatrix.needsUpdate = true;
  }
  const body = blocks(cabin,cube,box => {
    box(teal,0,-.048,0,1.99,.15,1.96);
    box(0xe5f5e8,0,.036,0,1.95,.018,1.94);
    box(teal,0,.86,-.88,1.91,.055,.055);
    for (const side of [-1,1]) {
      box(teal,side*.96,1.18,-.93,.08,2.3,.11);
      box(teal,side*.96,1.18,.95,.08,2.3,.09);
      box(teal,side*.96,2.33,0,.09,.13,1.97);
      box(teal,side*.95,.21,0,.08,.32,1.92);
      box(0x409c83,side*.78,1.17,.825,.37,2.22,.075);
    }
    box(teal,0,2.33,.94,1.84,.14,.10);
    box(0xf6ffdd,0,2.33,1.0,1.45,.065,.025);
    box(ink,.77,1.27,.88,.115,.27,.03);
    box(0xffde78,.77,1.32,.9,.06,.06,.02);
  });
  const sides = blocks(cabin,cube,box => {
    box(glass,0,1.18,-.94,1.94,2.27,.07);
    for (const side of [-1,1]) box(glass,side*.95,1.32,0,.02,1.90,1.75);
    box(glass,0,2.34,0,1.8,.025,1.76);
  });
  const doors = [-1,1].map(side => {
    const panel = new T.Group();
    cabin.add(panel);
    const trim = blocks(panel,cube,box => {
      box(teal,0,.16,.934,.57,.22,.06);
      box(teal,0,2.19,.934,.57,.10,.06);
      box(teal,-side*.273,1.205,.934,.025,1.87,.06);
      box(teal,side*.262,1.205,.934,.046,1.87,.06);
    });
    const pane = blocks(panel,cube,box => box(glass,-side*.01,1.205,.934,.496,1.87,.025));
    return {panel, side, trim, pane};
  });
  const solid = [shaft,body,...doors.map(d => d.trim)];
  const windows = [sides,...doors.map(d => d.pane)];
  for (const mesh of windows) fade(mesh,.23);
  fade(landings,.36);
  let active = true;
  function setPose({rise,door}, visible = true) {
    cabin.position.y = height*rise;
    for (const {panel,side} of doors) panel.position.x = side*(.29+.585*door);
    const lower = rise === 0 ? door : 0;
    const upper = rise === 1 ? door : 0;
    if (lowerDoor !== lower) slideLanding(0,0,lower);
    if (upperDoor !== upper) slideLanding(2,height,upper);
    lowerDoor = lower;
    upperDoor = upper;
    if (active !== visible) {
      active = visible;
      for (const mesh of solid) fade(mesh,active ? 1 : .15);
      for (const mesh of windows) fade(mesh,active ? .23 : .04);
      fade(landings,active ? .36 : .05);
    }
  }
  setPose({rise:0,door:0});
  return {root,s,shaft,cabin,landings,setPose,height};
}

export function fade(mesh, opacity) {
  mesh.visible = opacity > .01;
  fadeMaterial(mesh.material,opacity);
}

export function fadeMaterial(material, opacity) {
  const transparent = opacity < .99;
  material.opacity = opacity;
  if (material.transparent !== transparent) {
    material.transparent = transparent;
    material.depthWrite = !transparent;
    material.needsUpdate = true;
  }
}

// Shared centerline for the solid outline and the dotted, depth-tested path.
export function trailMaterials() {
  return [
    new LineMaterial({color:0xffffff, linewidth:10, depthWrite:false}),
    new LineMaterial({color:0x00604e, linewidth:7, depthWrite:false}),
    new LineMaterial({color:0xc5ff65, linewidth:3.5, depthWrite:false, dashed:true, dashSize:.25, gapSize:.44}),
  ];
}

export function trailLine(points,strokes) {
  const geometry = new LineGeometry().setPositions(points.flatMap(p => p.toArray()));
  const group = new T.Group();
  strokes.forEach((material,i) => {
    const layer = new Line2(geometry,material);
    layer.renderOrder = i+1;
    if (i === 0) layer.computeLineDistances();
    group.add(layer);
  });
  return group;
}
