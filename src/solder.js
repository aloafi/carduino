// ومضة — ورشة اللحام الواقعية: أدوات بمقاسات حقيقية + فيزياء حرارية (src/solder/physics.ts)
// المسار: تركيب ← قلب ← لحام ← قص ← تنظيف بالكحول ← اختبار، مع تقييم IPC‑A‑610 الفئة 2
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { glowTexture, makeBattery, canvasTex, M } from './models.js';
import { SolderPointer } from './solder/pointer.js';
import { kicad, atPin1 } from './kicad.js';
import { PROJECTS, reverseMap } from './projects.js';
import { LED_COLORS } from './sim.js';
import { SolderSim, ALLOYS, TIPS, ROOM } from './solder/physics';
import * as TL from './solder/tools.js';

const { mm } = TL;
const T = 0.63;               // سماكة اللوحة 1.6mm
export const BOARD_Y = mm(36); // ارتفاع اللوحة في الملزمة
const U2MM = 2.54;
export { ALLOYS, TIPS };
export const PHASES = [
  { id: 'insert', name: 'تركيب', icon: '🧩' },
  { id: 'solder', name: 'لحام', icon: '🔥' },
  { id: 'trim', name: 'قص', icon: '✂️' },
  { id: 'clean', name: 'تنظيف', icon: '🧴' },
  { id: 'test', name: 'اختبار', icon: '⚡' },
];
export const TOOLS = [
  { id: 'hand', icon: '🖐️', name: 'يد', key: '1' },
  { id: 'iron', icon: '🔥', name: 'كاوية', key: '2' },
  { id: 'flux', icon: '💧', name: 'فلكس', key: '3' },
  { id: 'wick', icon: '🟫', name: 'فتيل', key: '4' },
  { id: 'pump', icon: '🧹', name: 'شفاط', key: '5' },
  { id: 'cutter', icon: '✂️', name: 'قطّاعة', key: '6' },
  { id: 'brush', icon: '🧴', name: 'كحول', key: '7' },
  { id: 'inspect', icon: '🔍', name: 'فحص', key: '8' },
];

// مواصفات النقاط حسب نوع القطعة (ملم) — قطر الرجل، الثقب، الوسادة، السعة الحرارية، حدود ورقة البيانات، البروز قبل القص
const SPEC = {
  resistor: { lead: 0.6, hole: 1.0, pad: 1.8, C: 0.08, comp: null, prot: 8 },
  led: { lead: 0.56, hole: 0.9, pad: 1.8, C: 0.07, comp: { limit: 260, fail: 3.5 }, prot: 10 },
  header: { lead: 0.72, hole: 1.0, pad: 1.7, C: 0.075, comp: { limit: 300, fail: 6 }, prot: 1.4 },
  cap: { lead: 0.5, hole: 0.8, pad: 1.6, C: 0.07, comp: { limit: 260, fail: 5 }, prot: 8 },
  cdisc: { lead: 0.5, hole: 0.8, pad: 1.6, C: 0.065, comp: { limit: 270, fail: 6 }, prot: 8 },
  ic: { lead: 0.5, hole: 0.8, pad: 1.6, C: 0.06, comp: { limit: 280, fail: 6 }, prot: 1.7 },
  transistor: { lead: 0.45, hole: 0.75, pad: 1.4, C: 0.055, comp: { limit: 270, fail: 5 }, prot: 8 },
  buzzer: { lead: 0.6, hole: 1.0, pad: 1.9, C: 0.08, comp: { limit: 260, fail: 5 }, prot: 2.2 },
  button: { lead: 0.7, hole: 1.1, pad: 2.0, C: 0.085, comp: { limit: 260, fail: 5 }, prot: 2.0 },
  terminal: { lead: 1.1, hole: 1.3, pad: 2.6, C: 0.2, comp: { limit: 300, fail: 8 }, prot: 2.0 },
  ldr: { lead: 0.5, hole: 0.8, pad: 1.6, C: 0.06, comp: { limit: 260, fail: 5 }, prot: 10 },
  pot: { lead: 0.5, hole: 0.9, pad: 1.6, C: 0.06, comp: { limit: 260, fail: 5 }, prot: 1.8 }, // Bourns 3296W
};
const LONG_LEADS = new Set(['resistor', 'led', 'cap', 'cdisc', 'transistor', 'ldr']);

// خريطة ألوان الكاميرا الحرارية (inferno مبسطة)
function thermal(t) {
  const s = Math.max(0, Math.min(1, (t - 25) / 375));
  const stops = [[0, [0.05, 0.03, 0.2]], [0.25, [0.45, 0.06, 0.45]], [0.5, [0.85, 0.2, 0.2]], [0.75, [0.98, 0.6, 0.05]], [1, [1, 0.98, 0.7]]];
  for (let i = 1; i < stops.length; i++) if (s <= stops[i][0]) { const [a, ca] = stops[i - 1], [b, cb] = stops[i]; const k = (s - a) / (b - a); return new THREE.Color(ca[0] + (cb[0] - ca[0]) * k, ca[1] + (cb[1] - ca[1]) * k, ca[2] + (cb[2] - ca[2]) * k); }
  return new THREE.Color(1, 1, 0.8);
}

export class SolderBench {
  constructor(app) {
    this.app = app;
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(40, 1, 0.05, 900);
    this.camera.position.set(-6, BOARD_Y + 40, 40);
    this.sim = new SolderSim();
    this.listeners = {};
    this.tool = 'iron'; this.touching = false; this.feeding = false; this.pointer = null; this.pointerLocal = null;
    this.joints = []; this.smoke = []; this.debris = [];
    this.stats = { boards: 0 }; this.inputs = { pressed: false, light: 0.9 };
    this.sponge = 1; this.glasses = false; this.thermalView = false; this.cleanCount = 0;
    this.wireUsed = 0; this.flags = {};
    this.build();
    this.loadProject('practice');
  }
  on(e, f) { (this.listeners[e] ||= []).push(f); }
  emit(e, ...a) { (this.listeners[e] || []).forEach((f) => f(...a)); }
  // واجهة متوافقة مع الدروس والواجهة القديمة
  get setTemp() { return this.sim.iron.set; } set setTemp(v) { this.sim.iron.set = Math.max(50, Math.min(480, Math.round(v))); }
  get tipTemp() { return this.sim.iron.T; }
  get oxid() { return this.sim.iron.oxid; }
  get powered() { return this.sim.iron.on; } set powered(v) { this.sim.iron.on = !!v; }
  get solderType() { return this.sim.alloy.id; } set solderType(k) { if (ALLOYS[k]) this.sim.alloy = ALLOYS[k]; this.refreshReelLabel(); }
  get alloy() { return this.sim.alloy; }

  // ——————————————————————————— المشهد
  build() {
    const s = this.scene;
    s.background = canvasTex(16, 512, (c) => { const g = c.createLinearGradient(0, 0, 0, 512); g.addColorStop(0, '#f2f2f0'); g.addColorStop(1, '#e4e3df'); c.fillStyle = g; c.fillRect(0, 0, 16, 512); });
    s.add(new THREE.HemisphereLight(0xf2f6ff, 0x4a3b2c, 0.75));
    const key = new THREE.DirectionalLight(0xfff3e2, 2.2); key.position.set(40, 160, 90); key.castShadow = true;
    key.shadow.mapSize.set(2048, 2048); Object.assign(key.shadow.camera, { left: -100, right: 100, top: 80, bottom: -80, near: 10, far: 400 }); key.shadow.bias = -0.0003; key.shadow.normalBias = 0.02; s.add(key);
    const rim = new THREE.DirectionalLight(0xa9c8ff, 0.55); rim.position.set(-80, 60, -70); s.add(rim);
    // مصباح عمل فوق اللوحة (إضاءة مركزة)
    const lamp = new THREE.SpotLight(0xfff6e8, 260, 140, 0.5, 0.6, 1.6); lamp.position.set(-10, BOARD_Y + 70, 20); lamp.target.position.set(0, BOARD_Y, 0); s.add(lamp, lamp.target);
    // سطح المكتب الخشبي
    const wood = canvasTex(1024, 1024, (c, w, h) => { c.fillStyle = '#b88a5a'; c.fillRect(0, 0, w, h); for (let i = 0; i < 160; i++) { c.strokeStyle = `rgba(${90 + Math.random() * 40},${55 + Math.random() * 30},${25 + Math.random() * 20},${0.12 + Math.random() * 0.18})`; c.lineWidth = 1 + Math.random() * 4; c.beginPath(); const y = Math.random() * h; c.moveTo(0, y); for (let x = 0; x <= w; x += 64) c.lineTo(x, y + Math.sin(x / 90 + i) * 6); c.stroke(); } });
    wood.wrapS = wood.wrapT = THREE.RepeatWrapping; wood.repeat.set(2, 2);
    const desk = new THREE.Mesh(new THREE.BoxGeometry(mm(1400), mm(30), mm(800)), new THREE.MeshStandardMaterial({ map: wood, roughness: 0.6 }));
    desk.position.set(0, -mm(4) - mm(15), mm(40)); desk.receiveShadow = true; s.add(desk);
    s.add(TL.makeMat());
    // الأدوات بمواقع طاولة عمل حقيقية (يد يمنى)
    const place = (o, x, z, ry = 0, y = 0) => { o.position.set(mm(x), mm(y), mm(z)); o.rotation.y = ry; s.add(o); return o; };
    this.station = place(TL.makeStation(), 235, -115, -0.45);
    this.holder = place(TL.makeHolder(), 190, 45, -0.3);
    this.reel = place(TL.makeSolderReel(0.8), -175, -35, 0.35);
    this.fluxPen = TL.makeFluxPen(); this.fluxPenRest = { pos: new THREE.Vector3(mm(-95), mm(7), mm(85)), rot: new THREE.Euler(Math.PI / 2, 0, 0.5) };
    this.fluxPen.position.copy(this.fluxPenRest.pos); this.fluxPen.rotation.copy(this.fluxPenRest.rot); s.add(this.fluxPen);
    this.ipa = place(TL.makeIPA(), -200, -120, 0);
    this.brush = TL.makeBrush(); this.brushRest = { pos: new THREE.Vector3(mm(-135), 0, mm(105)), rot: new THREE.Euler(0, 0.6, 0) }; this.brush.position.copy(this.brushRest.pos); this.brush.rotation.copy(this.brushRest.rot); s.add(this.brush);
    this.wickBob = place(TL.makeWick(), 110, 105, 0.3);
    this.wickStrip = TL.makeWickStrip(); this.wickStrip.visible = false; s.add(this.wickStrip);
    this.sucker = TL.makeSucker(); this.suckerRest = { pos: new THREE.Vector3(mm(20), mm(10.6), mm(112)), rot: new THREE.Euler(0, 0, Math.PI / 2) }; this.sucker.position.copy(this.suckerRest.pos); this.sucker.rotation.copy(this.suckerRest.rot); s.add(this.sucker);
    this.cutter = TL.makeCutters(); this.cutterRest = { pos: new THREE.Vector3(mm(-55), mm(1), mm(100)), rot: new THREE.Euler(0, 0.3, 0) }; this.cutter.position.copy(this.cutterRest.pos); this.cutter.rotation.copy(this.cutterRest.rot); s.add(this.cutter);
    place(TL.makeTweezers(), -70, 60, 0.9);
    this.fume = place(TL.makeFumeExtractor(), -120, -165, 0.5);
    this.glassesObj = place(TL.makeGlasses(), 95, -125, -0.2);
    // البطارية للاختبار
    this.battery = makeBattery(); this.battery.rotation.set(Math.PI / 2, 0, 0); this.battery.position.set(mm(10), mm(9), mm(-75)); this.battery.visible = false; s.add(this.battery);
    this.clipWires = new THREE.Group(); s.add(this.clipWires);
    // اللوحة
    this.pcb = new THREE.Group(); this.pcb.position.y = BOARD_Y; s.add(this.pcb);
    this.vise = null;
    // الكاوية والسلك والكيبل
    this.iron = TL.makeIron(); s.add(this.iron);
    this.cordMat = new THREE.MeshStandardMaterial({ color: 0x1d2025, roughness: 0.6 });
    this.cord = new THREE.Mesh(new THREE.BufferGeometry(), this.cordMat); this.cord.castShadow = true; s.add(this.cord);
    this.wireMat = new THREE.MeshStandardMaterial({ color: 0xc9ced6, metalness: 1, roughness: 0.3 });
    this.wire = new THREE.Mesh(new THREE.BufferGeometry(), this.wireMat); this.wire.castShadow = true; s.add(this.wire);
    this.hl = new THREE.Group(); s.add(this.hl);
    // مؤشر الهدف (حلقة صغيرة على النقطة)
    this.aimRing = new THREE.Mesh(new THREE.RingGeometry(mm(1.4), mm(1.7), 32), new THREE.MeshBasicMaterial({ color: 0x3ad6ff, transparent: true, opacity: 0.8, depthWrite: false })); this.aimRing.rotation.x = -Math.PI / 2; this.aimRing.visible = false; s.add(this.aimRing);
    this.brushZone = new THREE.Mesh(new THREE.RingGeometry(mm(3.6), mm(4), 40), new THREE.MeshBasicMaterial({ color: 0x7fd8ff, transparent: true, opacity: 0.7, depthWrite: false })); this.brushZone.rotation.x = -Math.PI / 2; this.brushZone.visible = false; s.add(this.brushZone);
    // الوضع الافتراضي للكاوية في الحامل
    this.ironQ = new THREE.Quaternion(); this.dockIron(true);
  }

  holderDock() {
    this.holder.updateMatrixWorld(true);
    const d = this.holder.userData.dock;
    const pos = this.holder.localToWorld(d.pos.clone());
    const dir = d.dir.clone().applyQuaternion(this.holder.quaternion).normalize();
    return { pos, dir };
  }
  dockIron(instant) {
    const { pos, dir } = this.holderDock();
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
    if (instant) { this.iron.position.copy(pos); this.iron.quaternion.copy(q); }
    return { pos, q };
  }
  refreshReelLabel() {}

  // ——————————————————————————— المشروع
  loadProject(id) {
    const P = PROJECTS.find((p) => p.id === id) || PROJECTS[0];
    this.project = P;
    for (const o of [...this.pcb.children]) { this.pcb.remove(o); o.traverse((x) => x.geometry?.dispose?.()); }
    if (this.vise) { this.scene.remove(this.vise); this.vise = null; }
    this.joints = []; this.parts = {}; this.debris.forEach((d) => this.scene.remove(d.mesh)); this.debris = [];
    this.powerOn = false; this.batteryOn = false; this.battery.visible = false; this.clearClips();
    this.selected = null; this.inspected = null; this.stats.boards++; this.flags = {};
    this.sim.compDamage = []; this.sim.bridges.clear(); this.sim.fumes = 0; this.sim.joints = [];
    this.netOfPin = {};
    for (const n in P.nets) for (const r of P.nets[n]) this.netOfPin[r] = n;
    this.buildBoard();
    this.vise = TL.makePcbHolder(this.W, this.D, BOARD_Y); this.scene.add(this.vise);
    const bag = new Map();
    for (const part of P.parts) {
      const key = part.type + '|' + part.value;
      if (!bag.has(key)) bag.set(key, { key, type: part.type, value: part.value, color: part.color, ohms: part.ohms, refs: [], placed: 0 });
      bag.get(key).refs.push(part.ref);
      this.parts[part.ref] = { def: part, placed: false, reversed: false, obj: null, joints: [], anim: 0 };
    }
    this.bag = [...bag.values()];
    if (P.practice) { for (const part of P.parts) this.place(part.ref, false, true); this.pcb.rotation.z = Math.PI; this.flipped = true; this.phase = 'solder'; }
    else { this.pcb.rotation.z = 0; this.flipped = false; this.phase = 'insert'; }
    this.flipAnim = null;
    this.syncSim();
    this.setTool(this.phase === 'insert' ? 'hand' : 'iron');
    this.emit('project', P); this.emit('update');
  }
  newBoard() { this.loadProject(this.project?.id || 'practice'); }

  /** يبني قائمة نقاط المحاكي من النقاط المركبة (مع الحفاظ على حالتها) */
  syncSim() {
    const list = this.joints.map((j) => {
      const def = this.parts[j.ref].def, sp = SPEC[def.type] || SPEC.resistor;
      const pinKey = `${j.ref}.${j.pin}`; const net = this.netOfPin[pinKey];
      const netSize = net ? this.project.nets[net].length : 1;
      const Gs = 0.014 + 0.004 * netSize + (net === 'GND' || net === 'VCC' ? 0.008 : 0);
      return { spec: { lead: sp.lead, hole: sp.hole, pad: sp.pad, C: sp.C, Gs, pitch: 2.54, comp: sp.comp }, x: j.x * U2MM, z: j.z * U2MM, protrusion: sp.prot, comp: Object.keys(this.parts).indexOf(j.ref) };
    });
    const old = this.sim.joints, oldBridges = [...this.sim.bridges], oldDmg = this.sim.compDamage.slice();
    this.sim.setJoints(list);
    // استعادة الحالة للنقاط الموجودة سابقاً (بالهوية، لأن الفهارس قد تتغير)
    const remap = new Map();
    this.joints.forEach((j, i) => { if (j.sj && old.includes(j.sj)) { remap.set(old.indexOf(j.sj), i); const n = this.sim.joints[i]; Object.assign(n, j.sj, { spec: n.spec, V: n.V }); } j.sj = this.sim.joints[i]; j.i = i; });
    for (const k of oldBridges) { const [a, b] = k.split('-').map(Number); if (remap.has(a) && remap.has(b)) this.sim.bridges.add(this.sim.bridgeKey(remap.get(a), remap.get(b))); }
    this.sim.compDamage = oldDmg;
  }

  buildBoard() {
    const P = this.project; const [W, D] = P.size;
    this.W = W; this.D = D;
    const PXU = 64;
    const X = (x) => (x + W / 2) * PXU, Z = (z) => (z + D / 2) * PXU;
    const allPads = P.parts.flatMap((p) => p.pads.map((q, i) => ({ part: p, i, x: q[0], z: q[1] })));
    const top = canvasTex(W * PXU, D * PXU, (c, w, h) => {
      const g = c.createLinearGradient(0, 0, w, h); g.addColorStop(0, '#1d7a46'); g.addColorStop(1, '#176a3c');
      c.fillStyle = g; c.fillRect(0, 0, w, h);
      c.strokeStyle = 'rgba(70,170,100,0.35)'; c.lineWidth = 0.55 * PXU; c.lineCap = 'round'; c.lineJoin = 'round';
      this.drawTraces(c, X, Z);
      c.strokeStyle = '#f3f6f2'; c.fillStyle = '#f3f6f2'; c.lineWidth = 5; c.textAlign = 'center'; c.textBaseline = 'middle';
      for (const p of P.parts) this.drawSilk(c, p, X, Z, PXU);
      c.font = `bold ${0.7 * PXU}px sans-serif`; c.textAlign = 'right';
      c.fillText(P.practice ? 'WAMDA TRAINER' : `WAMDA KIT • ${P.id.toUpperCase()}`, w - 0.6 * PXU, h - 0.6 * PXU);
      c.textAlign = 'left'; c.font = `${0.45 * PXU}px monospace`; c.fillText('REV 2.0  FR4 1.6mm  1oz Cu  HASL', 0.6 * PXU, h - 0.55 * PXU);
      for (const [mx, mz] of [[-W / 2 + 1, -D / 2 + 1], [W / 2 - 1, -D / 2 + 1], [-W / 2 + 1, D / 2 - 1], [W / 2 - 1, D / 2 - 1]]) {
        c.fillStyle = '#c9ced4'; c.beginPath(); c.arc(X(mx), Z(mz), 0.55 * PXU, 0, Math.PI * 2); c.fill(); c.fillStyle = '#0c2a18'; c.beginPath(); c.arc(X(mx), Z(mz), 0.3 * PXU, 0, Math.PI * 2); c.fill();
      }
      for (const a of allPads) { const sp = SPEC[a.part.type] || SPEC.resistor; this.drawPad(c, X(a.x), Z(a.z), PXU, a.i === 0 && a.part.pads.length > 1 && !['resistor', 'button', 'header'].includes(a.part.type), sp); }
    });
    const bot = canvasTex(W * PXU, D * PXU, (c, w, h) => {
      c.fillStyle = '#176a3c'; c.fillRect(0, 0, w, h);
      c.save(); c.translate(w, 0); c.scale(-1, 1);
      c.strokeStyle = '#2f9a5a'; c.lineWidth = 0.6 * PXU; c.lineCap = 'round'; c.lineJoin = 'round';
      this.drawTraces(c, X, Z);
      c.strokeStyle = 'rgba(255,255,255,0.06)'; c.lineWidth = 0.6 * PXU - 6; this.drawTraces(c, X, Z);
      for (const a of allPads) { const sp = SPEC[a.part.type] || SPEC.resistor; this.drawPad(c, X(a.x), Z(a.z), PXU, false, sp); }
      c.restore();
      c.fillStyle = '#e8efe9'; c.font = `bold ${0.55 * PXU}px sans-serif`; c.textAlign = 'center';
      c.fillText('BOTTOM • SOLDER SIDE', w / 2, h - 0.6 * PXU);
    });
    const side = new THREE.MeshStandardMaterial({ color: 0xcdb57d, roughness: 0.7 });
    const topM = new THREE.MeshPhysicalMaterial({ map: top, roughness: 0.45, clearcoat: 0.45, clearcoatRoughness: 0.35 });
    const botM = new THREE.MeshPhysicalMaterial({ map: bot, roughness: 0.45, clearcoat: 0.45, clearcoatRoughness: 0.35 });
    const board = new THREE.Mesh(new RoundedBoxGeometry(W, T, D, 1, 0.05), [side, side, topM, botM, side, side]);
    board.castShadow = true; board.receiveShadow = true; this.pcb.add(board);
  }
  drawPad(c, x, z, PXU, square, sp) {
    const r = (sp.pad / 2 / U2MM) * PXU, hr = (sp.hole / 2 / U2MM) * PXU;
    c.fillStyle = '#d5d9de';
    if (square) c.fillRect(x - r, z - r, 2 * r, 2 * r); else { c.beginPath(); c.arc(x, z, r, 0, Math.PI * 2); c.fill(); }
    c.fillStyle = '#111'; c.beginPath(); c.arc(x, z, hr, 0, Math.PI * 2); c.fill();
  }
  drawTraces(c, X, Z) {
    const P = this.project;
    const pos = (r) => { const [ref, i] = r.split('.'); const p = P.parts.find((q) => q.ref === ref); return p?.pads[+i]; };
    for (const n in P.nets) {
      const pts = P.nets[n].map(pos).filter(Boolean);
      if (pts.length < 2) continue;
      const done = [pts[0]]; const rest = pts.slice(1);
      while (rest.length) {
        let bi = 0, bj = 0, bd = Infinity;
        rest.forEach((r, i) => done.forEach((d, j) => { const dd = Math.abs(r[0] - d[0]) + Math.abs(r[1] - d[1]); if (dd < bd) { bd = dd; bi = i; bj = j; } }));
        const a = done[bj], b = rest.splice(bi, 1)[0]; done.push(b);
        c.beginPath(); c.moveTo(X(a[0]), Z(a[1]));
        const dx = b[0] - a[0], dz = b[1] - a[1];
        const diag = Math.min(Math.abs(dx), Math.abs(dz));
        const mx = a[0] + Math.sign(dx) * (Math.abs(dx) - diag), mz = a[1];
        c.lineTo(X(mx), Z(mz)); c.lineTo(X(b[0]), Z(b[1])); c.stroke();
      }
    }
  }
  drawSilk(c, p, X, Z, U) {
    const xs = p.pads.map((q) => q[0]), zs = p.pads.map((q) => q[1]);
    const minx = Math.min(...xs), maxx = Math.max(...xs), minz = Math.min(...zs), maxz = Math.max(...zs);
    const cx = (minx + maxx) / 2, cz = (minz + maxz) / 2;
    c.lineWidth = 0.09 * U;
    const label = (txt, x, z, size = 0.5) => { c.font = `bold ${size * U}px sans-serif`; c.fillText(txt, X(x), Z(z)); };
    switch (p.type) {
      case 'resistor': c.strokeRect(X(cx - 1.3), Z(cz - 0.55), 2.6 * U, 1.1 * U); c.beginPath(); c.moveTo(X(minx + 0.45), Z(cz)); c.lineTo(X(cx - 1.3), Z(cz)); c.moveTo(X(cx + 1.3), Z(cz)); c.lineTo(X(maxx - 0.45), Z(cz)); c.stroke(); label(p.ref, cx, cz - 1.05); label(p.value, cx, cz + 1.05, 0.42); break;
      case 'led': { c.beginPath(); c.arc(X(cx), Z(cz), 1.05 * U, 0.3 + Math.PI, Math.PI * 3 - 0.3, false); c.stroke(); c.beginPath(); c.moveTo(X(minx - 0.5), Z(cz - 0.95)); c.lineTo(X(minx - 0.5), Z(cz + 0.95)); c.stroke(); label(p.ref, cx, cz - 1.7); label('+', maxx + 0.2, cz + 1.5, 0.6); break; }
      case 'cap': c.beginPath(); c.arc(X(cx), Z(cz), 1.35 * U, 0, Math.PI * 2); c.stroke(); c.save(); c.beginPath(); c.arc(X(cx), Z(cz), 1.35 * U, -Math.PI / 2, Math.PI / 2); c.lineTo(X(cx), Z(cz - 1.35)); c.clip(); c.fillStyle = 'rgba(243,246,242,0.5)'; c.fillRect(X(cx), Z(cz - 1.4), 1.4 * U, 2.8 * U); c.restore(); label('+', minx - 0.4, cz - 1.1, 0.6); label(p.ref, cx, cz - 1.95); label(p.value, cx, cz + 1.95, 0.42); break;
      case 'cdisc': c.beginPath(); c.ellipse(X(cx), Z(cz), 1.5 * U, 0.55 * U, 0, 0, Math.PI * 2); c.stroke(); label(p.ref, cx, cz - 1.0); label(p.value, cx, cz + 1.0, 0.42); break;
      case 'ic': c.strokeRect(X(minx + 0.5), Z(minz - 0.7), (maxx - minx - 1) * U, (maxz - minz + 1.4) * U); c.beginPath(); c.arc(X(cx), Z(minz - 0.7), 0.4 * U, 0, Math.PI); c.stroke(); c.beginPath(); c.arc(X(minx + 0.95), Z(minz - 0.15), 0.12 * U, 0, Math.PI * 2); c.fill(); label(p.ref, cx, maxz + 1.2); label(p.value, cx, cz, 0.42); break;
      case 'transistor': c.beginPath(); c.arc(X(cx), Z(cz + 0.15), 1.05 * U, Math.PI * 1.05, Math.PI * 1.95, true); c.closePath(); c.stroke(); label(p.ref, cx, cz + 1.9); ['E', 'B', 'C'].forEach((t, i) => label(t, xs[i], cz - 0.75, 0.32)); break;
      case 'buzzer': c.beginPath(); c.arc(X(cx), Z(cz), 2.3 * U, 0, Math.PI * 2); c.stroke(); label('+', minx, cz - 1.1, 0.7); label(p.ref, cx, cz + 2.9); break;
      case 'button': c.strokeRect(X(minx - 0.2), Z(minz - 0.2), (maxx - minx + 0.4) * U, (maxz - minz + 0.4) * U); c.beginPath(); c.arc(X(cx), Z(cz), 0.65 * U, 0, Math.PI * 2); c.stroke(); label(p.ref, cx, minz - 0.85); break;
      case 'terminal': c.strokeRect(X(minx - 0.8), Z(cz - 1.5), (maxx - minx + 1.6) * U, 3 * U); label('+', minx, cz + 2.1, 0.6); label('−', maxx, cz + 2.1, 0.6); label('9V', cx, cz - 2.1, 0.55); break;
      case 'ldr': c.beginPath(); c.arc(X(cx), Z(cz), 1.1 * U, 0, Math.PI * 2); c.stroke(); label(p.ref, cx, cz - 1.75); break;
      case 'header': c.strokeRect(X(minx - 0.5), Z(cz - 0.5), (maxx - minx + 1) * U, U); if (p.padNames) p.pads.forEach((q, i) => label(p.padNames[i] || '', q[0], cz - 1.0, 0.36)); label(p.ref, cx, cz + 1.0, 0.42); break;
      case 'pot': c.strokeRect(X(minx - 0.9), Z(cz - 1.0), (maxx - minx + 1.8) * U, 2 * U); label(p.ref, cx, cz - 1.6); label(p.value || '', cx, cz + 1.6, 0.36); break;
    }
  }

  // ——————————————————————————— التركيب
  setTool(t) {
    if (!TOOLS.some((x) => x.id === t)) return;
    if (this.tool === 'pump' && t !== 'pump') this.touching = false;
    this.tool = t; this.feeding = false;
    if (t !== 'inspect' && this.inspected != null) { this.inspected = null; this.emit('inspect', null); }
    this.emit('tool', t);
  }
  selectBag(i) { this.selected = this.bag[i] || null; this.renderHighlights(); this.emit('update'); }
  renderHighlights() {
    for (const o of [...this.hl.children]) this.hl.remove(o);
    if (this.phase !== 'insert' || !this.selected) return;
    for (const ref of this.selected.refs) {
      const P = this.parts[ref]; if (P.placed) continue;
      P.def.pads.forEach((q, i) => {
        const ring = new THREE.Mesh(new THREE.TorusGeometry(i === 0 && P.def.polar ? 0.6 : 0.5, 0.07, 8, 24), new THREE.MeshBasicMaterial({ color: i === 0 && P.def.polar ? 0xffd23f : 0x3ad6ff }));
        ring.rotation.x = Math.PI / 2; ring.position.copy(this.pcb.localToWorld(new THREE.Vector3(q[0], T / 2 + 0.08, q[1]))); this.hl.add(ring);
      });
    }
  }
  partAtPointer() {
    if (!this.pointerLocal) return null;
    let best = null, bd = 0.75;
    for (const ref in this.parts) this.parts[ref].def.pads.forEach((q, i) => { const d = Math.hypot(q[0] - this.pointerLocal.x, q[1] - this.pointerLocal.z); if (d < bd) { bd = d; best = { ref, pad: i }; } });
    return best;
  }
  clickInsert() {
    const hit = this.partAtPointer();
    if (!hit) return;
    const P = this.parts[hit.ref];
    if (P.placed) {
      if (P.joints.some((j) => j.sj.vol > 0.3)) return this.emit('toast', `${hit.ref} ملحومة — فك لحامها بالشفاط أو الفتيل أولاً`, 'warn');
      this.unplace(hit.ref); this.emit('toast', `رجّعت ${hit.ref} للكيس`, 'info'); return;
    }
    if (!this.selected) return this.emit('toast', `هذا مكان ${hit.ref} (${P.def.value}) — اختر القطعة المناسبة من الكيس أولاً`, 'info');
    if (!this.selected.refs.includes(hit.ref)) {
      const want = this.bag.find((b) => b.refs.includes(hit.ref));
      return this.emit('toast', `القطعة اللي بيدك ${this.selected.value} — هذا المكان مكتوب عليه ${hit.ref} = ${want.value}`, 'warn', { ask: true });
    }
    const d = P.def;
    let reversed = false;
    if (d.polar) reversed = d.type === 'ic' ? hit.pad >= 4 : hit.pad === d.pads.length - 1;
    this.place(hit.ref, reversed);
    this.emit('sound', 'click');
    const b = this.selected; if (b.refs.every((r) => this.parts[r].placed)) this.selected = null;
    this.renderHighlights(); this.emit('update');
  }
  place(ref, reversed, instant = false) {
    const P = this.parts[ref], d = P.def;
    P.placed = true; P.reversed = !!reversed;
    let body = null;
    if (d.type === 'led') {
      const info = LED_COLORS[d.color || 'red'];
      P.ledMat = new THREE.MeshPhysicalMaterial({ color: new THREE.Color(info.hex).lerp(new THREE.Color(0xffffff), 0.12), roughness: 0.08, transparent: true, opacity: 0.68, emissive: info.hex, emissiveIntensity: 0, clearcoat: 1 });
      body = kicad(d.model, { body: P.ledMat });
    } else body = kicad(d.model);
    if (body && d.type === 'resistor') this.addBands(body, d.ohms);
    let obj; const pads = d.pads;
    if (d.type === 'ic') { const o = reversed ? pads[4] : pads[0]; obj = atPin1(body || new THREE.Group(), o[0], T / 2, o[1], reversed ? Math.PI : 0); }
    else if (d.rotY != null) obj = atPin1(body || new THREE.Group(), pads[0][0], T / 2, pads[0][1], d.rotY);
    else if (d.type === 'button') obj = atPin1(body || new THREE.Group(), pads[0][0], T / 2, pads[0][1], 0);
    else { const a = reversed ? pads[pads.length - 1] : pads[0], b = reversed ? pads[0] : pads[pads.length - 1]; obj = atPin1(body || new THREE.Group(), a[0], T / 2, a[1], -Math.atan2(b[1] - a[1], b[0] - a[0])); }
    obj.userData.ref = ref;
    if (d.type === 'led') {
      const info = LED_COLORS[d.color || 'red'];
      P.glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), color: info.hex, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }));
      P.glow.position.set(0.5, 3.2, 0); P.glow.scale.setScalar(5); body?.add(P.glow);
    }
    this.pcb.add(obj); P.obj = obj;
    P.anim = instant ? 1 : 0; obj.userData.finalY = obj.position.y;
    if (!instant) obj.position.y += 9;
    P.joints = pads.map((q, i) => this.makeJoint(ref, i, q[0], q[1]));
    this.syncSim();
  }
  addBands(body, ohms) {
    const pts = []; body.traverse((o) => { if (o.isMesh && o.userData.kmat === 'k_e1b57d') { o.geometry.computeBoundingBox(); pts.push(o.geometry.boundingBox); } });
    if (!pts.length) return;
    const b = pts[0]; const cx0 = (b.min.x + b.max.x) / 2, len = b.max.x - b.min.x, r = (b.max.y - b.min.y) / 2 + 0.012, cy = (b.min.y + b.max.y) / 2, cz = (b.min.z + b.max.z) / 2;
    const BAND = ['#111111', '#7b3f00', '#e02020', '#ff7a00', '#f5d400', '#1ea83c', '#1f5bff', '#8a2be2', '#888888', '#ffffff'];
    let exp = 0, v = ohms; while (v >= 100) { v /= 10; exp++; } v = Math.round(v);
    const cols = [BAND[Math.floor(v / 10)], BAND[v % 10], BAND[exp], '#d4af37'];
    [-0.3, -0.17, -0.04, 0.26].forEach((t, i) => {
      const band = new THREE.Mesh(new THREE.CylinderGeometry(r, r, len * 0.055, 28, 1, true), new THREE.MeshStandardMaterial({ color: cols[i], roughness: 0.45, metalness: i === 3 ? 0.8 : 0 }));
      band.rotation.z = Math.PI / 2; band.position.set(cx0 + t * len, cy, cz); body.add(band);
    });
  }
  unplace(ref) {
    const P = this.parts[ref];
    if (P.obj) this.pcb.remove(P.obj);
    for (const j of P.joints) { this.pcb.remove(j.group); this.pcb.remove(j.topGroup); this.joints.splice(this.joints.indexOf(j), 1); }
    P.joints = []; P.placed = false; P.obj = null;
    this.syncSim(); this.renderHighlights(); this.emit('update');
  }

  /** نقطة لحام بأبعادها الحقيقية: وسادة، ثقب، رجل، فيليه (أسفل وأعلى)، بقايا فلكس، نتوء، تلوّن حراري */
  makeJoint(ref, i, x, z) {
    const d = this.parts[ref].def, sp = SPEC[d.type] || SPEC.resistor;
    const R = (v) => mm(v / 2);
    const g = new THREE.Group(); g.position.set(x, -T / 2, z); g.rotation.x = Math.PI; // +Y المحلي = بعيداً عن الوجه السفلي
    const padM = new THREE.MeshStandardMaterial({ color: 0xb4bac2, metalness: 1, roughness: 0.34, envMapIntensity: 0.55 });
    const pad = new THREE.Mesh(new THREE.RingGeometry(R(sp.hole), R(sp.pad), 40), padM); pad.rotation.x = -Math.PI / 2; pad.position.y = 0.006; pad.receiveShadow = true; g.add(pad);
    const holeM = new THREE.MeshStandardMaterial({ color: 0x0b0b0b, roughness: 1 });
    const hole = new THREE.Mesh(new THREE.RingGeometry(R(sp.lead), R(sp.hole), 32), holeM); hole.rotation.x = -Math.PI / 2; hole.position.y = 0.007; g.add(hole);
    const legM = new THREE.MeshStandardMaterial({ color: 0xc9ced5, metalness: 1, roughness: 0.25 });
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(R(sp.lead), R(sp.lead), 1, 12), legM);
    const prot = mm(sp.prot); leg.scale.y = prot; leg.position.y = prot / 2; leg.castShadow = true; g.add(leg);
    const blobMat = new THREE.MeshStandardMaterial({ color: 0xd6dadf, metalness: 1, roughness: 0.18 });
    const blob = new THREE.Mesh(new THREE.BufferGeometry(), blobMat); blob.castShadow = true; g.add(blob);
    const spike = new THREE.Mesh(new THREE.ConeGeometry(mm(0.35), mm(1.2), 10), blobMat); spike.visible = false; g.add(spike);
    const resM = new THREE.MeshPhysicalMaterial({ color: 0xc98a1c, roughness: 0.15, transparent: true, opacity: 0, depthWrite: false, clearcoat: 1 });
    const residue = new THREE.Mesh(new THREE.CircleGeometry(R(sp.pad) * 2.3, 40), resM); residue.rotation.x = -Math.PI / 2; residue.position.y = 0.01; g.add(residue);
    const burnM = new THREE.MeshBasicMaterial({ color: 0x5a3a12, transparent: true, opacity: 0, depthWrite: false });
    const burn = new THREE.Mesh(new THREE.RingGeometry(R(sp.pad), R(sp.pad) * 2.6, 40), burnM); burn.rotation.x = -Math.PI / 2; burn.position.y = 0.004; g.add(burn);
    const thermM = new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0, depthWrite: false });
    const therm = new THREE.Mesh(new THREE.CircleGeometry(R(sp.pad) * 2.8, 40), thermM); therm.rotation.x = -Math.PI / 2; therm.position.y = 0.012; therm.renderOrder = 3; g.add(therm);
    this.pcb.add(g);
    // جهة القطع (الأعلى): فيليه صغير يظهر عند امتلاء الثقب
    const tg = new THREE.Group(); tg.position.set(x, T / 2, z);
    const topBlob = new THREE.Mesh(new THREE.BufferGeometry(), blobMat); tg.add(topBlob);
    const topFill = new THREE.Mesh(new THREE.RingGeometry(R(sp.lead), R(sp.hole), 32), new THREE.MeshStandardMaterial({ color: 0xd6dadf, metalness: 1, roughness: 0.2, transparent: true, opacity: 0 })); topFill.rotation.x = -Math.PI / 2; topFill.position.y = 0.008; tg.add(topFill);
    this.pcb.add(tg);
    const names = d.padNames || null;
    const label = '⁦' + `${ref}-${names ? names[this.parts[ref].reversed && d.polar ? reverseMap(d)[i] : i] : i + 1}` + '⁩';
    const jt = {
      ref, pin: i, x, z, i: this.joints.length, label, sp, group: g, topGroup: tg, pad, padM, hole, holeM, leg, legM, blob, blobMat, spike, residue, resM, burn, burnM, therm, thermM, topBlob, topFill,
      legLen: prot, score: null, issues: [], items: [], grade: null, sj: null, _sig: '',
      get temp() { return this.sj ? this.sj.T : ROOM; },
      get solder() { return this.sj ? this.sj.rel : 0; },
      get trimmed() { return this.sj ? this.sj.trimmed || !LONG_LEADS.has(d.type) : false; },
    };
    this.joints.push(jt);
    return jt;
  }

  // ——————————————————————————— القلب والمراحل
  flip(toBottom) {
    const to = toBottom ? Math.PI : 0;
    if (Math.abs(this.pcb.rotation.z - to) < 1e-3 && !this.flipAnim) { this.flipped = toBottom; return; }
    const moved = this.sim.disturb();
    if (moved.length) this.emit('toast', `⚠ قلبت اللوحة والقصدير ما تجمّد في ${moved.map((i) => this.joints[i].label).join('، ')} — صار لحام مهتز`, 'danger');
    this.flipAnim = { from: this.pcb.rotation.z, to, t: 0 };
    this.flipped = toBottom; this.touching = false;
    this.emit('sound', 'flip');
  }
  setPhase(ph) {
    this.phase = ph;
    if (ph === 'insert') { this.flip(false); this.setTool('hand'); }
    if (ph === 'solder') { if (!this.flipped) this.flip(true); this.setTool('iron'); }
    if (ph === 'trim') { if (!this.flipped) this.flip(true); this.setTool('cutter'); }
    if (ph === 'clean') { if (!this.flipped) this.flip(true); this.setTool('brush'); }
    if (ph === 'test') { if (this.flipped) this.flip(false); this.setTool('hand'); }
    this.selected = null; this.renderHighlights();
    this.emit('update');
  }

  // ——————————————————————————— المؤشر والتفاعل
  setPointer(x, y) {
    const r = this.app.renderer.domElement.getBoundingClientRect();
    const v = new THREE.Vector2((x / r.width) * 2 - 1, -(y / r.height) * 2 + 1);
    const rc = new THREE.Raycaster(); rc.setFromCamera(v, this.camera);
    const p = new THREE.Vector3();
    const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -(BOARD_Y + T / 2));
    if (rc.ray.intersectPlane(plane, p)) {
      const inside = Math.abs(p.x) < this.W / 2 + 6 && Math.abs(p.z) < this.D / 2 + 6;
      this.pointer = inside ? p : null;
      this.pointerLocal = inside ? this.pcb.worldToLocal(p.clone()) : null;
    } else { this.pointer = null; this.pointerLocal = null; }
  }
  jointWorld(j, up = 0) { return this.pcb.localToWorld(new THREE.Vector3(j.x, this.flipped ? -T / 2 - up : T / 2 + up, j.z)); }
  nearest(maxD = 0.9) {
    if (!this.pointerLocal || !this.flipped || this.flipAnim) return null;
    let best = null, bd = maxD;
    for (const j of this.joints) { const d = Math.hypot(j.x - this.pointerLocal.x, j.z - this.pointerLocal.z); if (d < bd) { bd = d; best = j; } }
    return best;
  }
  pointerDown() {
    if (this.phase === 'insert' && this.tool === 'hand') return this.clickInsert();
    if (this.tool === 'hand') {
      if (this.phase === 'test' && !this.flipped) { const hit = this.partAtPointer(); if (hit && this.parts[hit.ref].def.type === 'button') { this.inputs.pressed = true; this.pressRef = hit.ref; this.pressAnim(true); } }
      return;
    }
    if (!this.flipped) return this.emit('toast', 'الأدوات تشتغل على وجه اللحام — اقلب اللوحة أولاً 🔄', 'info');
    const j = this.nearest();
    if (this.tool === 'cutter') return this.cut(j);
    if (this.tool === 'flux') return this.dabFlux(j);
    if (this.tool === 'inspect') return this.inspect(j);
    if (this.tool === 'wick' && this.sim.wickLoad >= this.sim.wickCap - 0.05) return this.emit('toast', 'طرف الفتيل مشبّع بالقصدير — قص الجزء المستعمل («قص الفتيل») واستخدم جزءاً جديداً', 'warn');
    this.touching = true;
  }
  pointerUp() {
    if (this.tool === 'pump' && this.touching) this.firePump();
    this.touching = false;
    if (this.pressRef) { this.inputs.pressed = false; this.pressAnim(false); this.pressRef = null; }
  }
  pressAnim(v) { const P = this.parts[this.pressRef]; if (P?.obj) P.obj.position.y = P.obj.userData.finalY - (v ? 0.1 : 0); }

  // ——————————————————————————— الأدوات
  clean() { return this.wipeSponge(); }
  wipeSponge() {
    const r = this.sim.iron.sponge(this.sponge);
    this.cleanCount++;
    if (r === 'dry') { this.emit('toast', '🔥 الإسفنجة ناشفة! الإسفنجة الجافة تحترق وتخرّب الرأس — بلّلها بالماء أولاً', 'danger'); return r; }
    if (r === 'cold') { this.emit('toast', 'الرأس بارد — التنظيف يكون والكاوية ساخنة', 'info'); return r; }
    this.sponge = Math.max(0, this.sponge - 0.07);
    this.ironAnim = { kind: 'sponge', t: 0 };
    this.emit('sound', 'sizzle');
    this.emit('toast', 'مسحت الرأس بالإسفنجة المبللة ✨ (لاحظ نزول الحرارة لحظياً — صدمة حرارية)', 'info');
    return r;
  }
  wetSponge() { this.sponge = 1; this.emit('toast', '💧 بلّلت الإسفنجة بماء مقطّر — اعصرها: لازم رطبة مو غرقانة', 'info'); }
  brassWool() {
    const r = this.sim.iron.brass(); this.cleanCount++;
    if (r === 'cold') return this.emit('toast', 'الرأس بارد — استخدم الصوف النحاسي والكاوية ساخنة', 'info');
    this.ironAnim = { kind: 'wool', t: 0 };
    this.emit('sound', 'click');
    this.emit('toast', 'غرزت الرأس في الصوف النحاسي — نظّف الأكسدة بدون صدمة حرارية 👍', 'info');
  }
  tipTinner() {
    const r = this.sim.iron.tinner();
    if (r === 'cold') return this.emit('toast', 'منشّط الرأس يحتاج رأس ساخن (فوق 250°)', 'info');
    this.puff(this.ironTipWorld(), 10, 0xffffff); this.emit('sound', 'sizzle');
    this.emit('toast', '🧪 عالجت الرأس بالمنشّط — رجع يلمع ويمسك القصدير', 'good');
  }
  tinTip() {
    const iron = this.sim.iron;
    if (iron.T < this.alloy.liquidus) return this.emit('toast', 'الرأس بارد — القصدير ما يذوب', 'info');
    if (iron.oxid > 0.6) return this.emit('toast', 'الرأس متأكسد بشدة وما يمسك القصدير — نظّفه بالصوف النحاسي أو المنشّط', 'warn');
    iron.tin = 1; this.wireUsed += 3; this.puff(this.ironTipWorld(), 3);
    this.emit('toast', 'قصدرت الرأس ✨ — طبقة القصدير تحميه وتنقل الحرارة أسرع', 'info');
  }
  setTip(id) { if (!TIPS[id]) return; this.sim.iron.tip = id; this.iron.userData.setTip(id); this.emit('update'); }
  setWire(d) { this.sim.wire = d; this.emit('update'); }
  setGlasses(v) { this.glasses = v; this.glassesObj.visible = !v; this.emit('update'); }
  setExtractor(v) { this.sim.extractor = v; this.emit('sound', 'click'); this.emit('update'); }
  cutWick() { const was = this.sim.cutWick(); this.emit('sound', 'snip'); this.emit('toast', was > 0.1 ? `✂️ قصيت الجزء المشبّع (${was.toFixed(1)} mm³ قصدير)` : 'الفتيل نظيف أصلاً', 'info'); }

  dabFlux(j) {
    if (!j) return;
    const r = this.sim.applyFlux(j.i);
    this.penAnim = { j, t: 0 };
    if (r === 'sizzle') { this.emit('sound', 'sizzle'); this.puff(this.jointWorld(j, 0.3), 4, 0xffffff); }
    this.emit('toast', `💧 فلكس على ${j.label} — ينظّف الأكسدة ويحسّن الترطيب${this.sim.isBridged(j.i) ? '. سخّنها الحين والجسر بينفصل بالتوتر السطحي' : ''}`, 'info');
  }
  firePump() {
    const j = this.nearest();
    if (!j) return;
    const r = this.sim.pump(j.i);
    this.pumpAnim = { t: 0 };
    this.emit('sound', 'pump');
    const msg = { ok: `🧹 شفطت القصدير من ${j.label}`, partial: 'شفطت جزء — القصدير كان يتجمد. اضغط والنقطة ذائبة بالكامل', solid: 'القصدير صلب! سخّن النقطة حتى يذوب بالكامل ثم أطلق الشفاط مباشرة', empty: 'ما فيه قصدير هنا' }[r];
    this.emit('toast', msg, r === 'ok' ? 'info' : 'warn');
  }
  cut(j) {
    if (!j) return;
    const d = this.parts[j.ref].def;
    if (!LONG_LEADS.has(d.type)) return this.emit('toast', 'أطراف هذي القطعة قصيرة أصلاً (أقل من 2.5mm) — ما تحتاج قص', 'info');
    if (j.sj.trimmed) return this.emit('toast', 'هذي الرجل مقصوصة ✓', 'info');
    if (j.sj.vol < 0.3 * j.sj.V.ideal) return this.emit('toast', 'الحم النقطة أولاً ثم قص الرجل — القص قبل اللحام يخلي القطعة تطيح', 'warn');
    const wasHot = j.sj.T >= this.alloy.solidus - 2;
    this.sim.trim(j.i);
    if (wasHot) this.emit('toast', '⚠ قصيت والقصدير ما تجمد — الهز يسبب لحام مهتز. انتظر لين يبرد', 'danger');
    if (!this.glasses && !this.flags.glassesWarn) { this.flags.glassesWarn = true; this.emit('toast', '🥽 القطعة المقصوصة ممكن تطير لعينك — البس نظارة السلامة', 'warn'); }
    const len = j.legLen - mm(j.sj.protrusion);
    const piece = new THREE.Mesh(new THREE.CylinderGeometry(mm(j.sp.lead / 2), mm(j.sp.lead / 2), len, 8), j.legM);
    const w = this.jointWorld(j, mm(j.sj.protrusion) + len / 2); piece.position.copy(w); piece.castShadow = true;
    this.scene.add(piece);
    this.debris.push({ mesh: piece, v: new THREE.Vector3((Math.random() - 0.5) * 30, 18 + Math.random() * 10, (Math.random() - 0.5) * 30), w: new THREE.Vector3(Math.random() * 12, Math.random() * 12, Math.random() * 12), life: 3 });
    j.legLen = mm(j.sj.protrusion); j.leg.scale.y = j.legLen; j.leg.position.y = j.legLen / 2;
    this.cutAnim = { t: 0, at: this.jointWorld(j, j.legLen + mm(1.5)) };
    this.emit('sound', 'snip'); this.emit('update');
  }
  inspect(j) {
    this.inspected = j ? j.i : null;
    this.emit('inspect', j ? this.jointReport(j) : null);
    if (j) this.flyTo('joint', j);
  }
  jointReport(j) {
    const s = j.sj, e = this.sim.evaluate(j.i);
    return { label: j.label, ref: j.ref, score: e.score, grade: e.grade, items: e.items, metrics: { temp: Math.round(s.T), vol: +s.vol.toFixed(2), ideal: +s.V.ideal.toFixed(2), rel: Math.round(s.rel * 100), wet: Math.round(s.wet * 100), leadWet: Math.round(s.leadWet * 100), fill: Math.round(s.fill * 100), angle: s.vol > 0.05 ? s.angle() : null, protrusion: +s.protrusion.toFixed(1), residue: +s.residue.toFixed(2), pad: Math.round(Math.min(100, (s.padDmg / 6) * 100)) } };
  }
  highlight(i) {
    if (!this.hlRing) { this.hlRing = new THREE.Mesh(new THREE.TorusGeometry(mm(2.4), mm(0.25), 8, 40), new THREE.MeshBasicMaterial({ color: 0x3ad6ff, transparent: true, opacity: 0.9 })); this.hlRing.rotation.x = Math.PI / 2; this.scene.add(this.hlRing); }
    this.hlIndex = i; this.hlRing.visible = !!this.joints[i];
  }
  neighbors(j) { return this.sim.neighbors[j.i].map((k) => this.joints[k]); }

  // ——————————————————————————— الكاميرا
  flyTo(view, j) {
    const c = this.controls; if (!c) return;
    let p, t;
    if (view === 'bench') { p = new THREE.Vector3(0, mm(380), mm(430)); t = new THREE.Vector3(0, mm(20), mm(-10)); }
    else if (view === 'station') { const s = this.station.position; p = new THREE.Vector3(s.x - mm(60), mm(160), s.z + mm(240)); t = new THREE.Vector3(s.x, mm(55), s.z); }
    else if (view === 'joint' && j) { const w = this.jointWorld(j); p = w.clone().add(new THREE.Vector3(-mm(6), mm(26), mm(22))); t = w; }
    else { p = new THREE.Vector3(-mm(15), BOARD_Y + mm(105), mm(110)); t = new THREE.Vector3(0, BOARD_Y, 0); }
    this.camTween = { p0: this.camera.position.clone(), p1: p, t0: c.target.clone(), t1: t, k: 0 };
  }

  // ——————————————————————————— الطاقة والاختبار
  clearClips() { for (const o of [...this.clipWires.children]) this.clipWires.remove(o); }
  connectBattery(v) {
    const J = this.parts.J1;
    if (v && (!J || !J.placed)) return this.emit('toast', 'ما فيه طرفية بطارية مركّبة (J1)', 'warn');
    this.batteryOn = v; this.battery.visible = v; this.clearClips();
    if (!v) { this.powerOn = false; return this.emit('update'); }
    const term = (i) => this.pcb.localToWorld(new THREE.Vector3(J.def.pads[i][0], T / 2 + 1.6, J.def.pads[i][1] + 0.6));
    const bplus = this.battery.localToWorld(new THREE.Vector3(2.5, 20, 0)), bminus = this.battery.localToWorld(new THREE.Vector3(-2.5, 20, 0));
    [[bplus, term(0), 0xd32f2f], [bminus, term(1), 0x18181a]].forEach(([a, b, col]) => {
      const mid = a.clone().lerp(b, 0.5); mid.y = Math.max(a.y, b.y) + 3;
      const t = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([a, a.clone().add(new THREE.Vector3(2, 2, 0)), mid, b.clone().add(new THREE.Vector3(0, 2, 2)), b]), 40, 0.22, 8), new THREE.MeshStandardMaterial({ color: col, roughness: 0.5 }));
      t.castShadow = true; this.clipWires.add(t);
    });
    const snap = new THREE.Mesh(new RoundedBoxGeometry(6.4, 1.2, 3.2, 2, 0.3), M.blackPlastic()); snap.position.copy(this.battery.localToWorld(new THREE.Vector3(0, 19.8, 0))); this.clipWires.add(snap);
    this.emit('sound', 'click'); this.emit('update');
  }
  connState(j) {
    const s = j.sj;
    if (s.rel < 0.3 || s.padDmg >= 6) return 'open';
    if (s.wet < 0.55 && s.leadWet < 0.5) return 'open';
    if (s.disturbed || s.wet < 0.55 || s.leadWet < 0.5 || s.balled > 0.5) return 'flaky';
    return 'ok';
  }
  partDead(ref) { const idx = Object.keys(this.parts).indexOf(ref); const sp = SPEC[this.parts[ref].def.type]; return !!(sp?.comp && (this.sim.compDamage[idx] || 0) >= sp.comp.fail); }
  health() {
    const issues = []; const parts = {};
    for (const ref in this.parts) {
      const S = this.parts[ref], d = S.def;
      const st = { placed: S.placed, reversed: S.placed && d.polar && S.reversed, states: S.joints.map((j) => this.connState(j)), dead: S.placed && this.partDead(ref) };
      st.open = st.states.includes('open') || st.dead; st.flaky = st.states.includes('flaky');
      parts[ref] = st;
      if (!S.placed) issues.push({ level: 'danger', ref, msg: `${ref} (${d.value}) غير مركّبة` });
      else {
        if (st.reversed) issues.push({ level: 'danger', ref, msg: polarityMsg(d) });
        if (st.dead) issues.push({ level: 'danger', ref, msg: `${ref} تلفت من الحرارة الزائدة — تجاوزت حد ورقة البيانات (مثلاً 260°C لمدة 5 ثوانٍ للـLED)` });
        S.joints.forEach((j, k) => { const s = st.states[k]; if (s === 'open') issues.push({ level: 'danger', ref, msg: `${j.label}: ${j.sj.rel < 0.3 ? 'غير ملحومة — ما فيه توصيل' : j.sj.padDmg >= 6 ? 'الوسادة انفصلت — المسار مقطوع' : 'لحام بارد بدون ترطيب — ما يوصل'}` }); else if (s === 'flaky') issues.push({ level: 'warn', ref, msg: `${j.label}: توصيل متقطع (لحام بارد/مهتز) — الدائرة تشتغل وتطفي` }); });
        S.joints.forEach((j) => { if (LONG_LEADS.has(d.type) && !j.sj.trimmed) issues.push({ level: 'info', ref, msg: `${j.label}: الرجل بارزة ${j.sj.protrusion.toFixed(0)}mm — الحد الأقصى 2.5mm (IPC) وممكن تسبب قصر` }); });
      }
    }
    let short = false;
    for (const key of this.sim.bridges) {
      const [ia, ib] = key.split('-').map(Number); const j = this.joints[ia], n = this.joints[ib];
      const pinOf = (jj) => { const S = this.parts[jj.ref]; const pin = S.reversed && S.def.polar ? reverseMap(S.def)[jj.pin] : jj.pin; return `${jj.ref}.${pin}`; };
      const a = this.netOfPin[pinOf(j)], b = this.netOfPin[pinOf(n)];
      if (a && b && a !== b) {
        const isShort = a === 'VCC' && b === 'GND' || a === 'GND' && b === 'VCC';
        if (isShort) short = true;
        issues.push({ level: 'danger', ref: j.ref, msg: `جسر قصدير بين ${j.label} و ${n.label} (${a} ↔ ${b})${isShort ? ' = قصر مباشر للبطارية! 🔥' : ' — يخرب عمل الدائرة'}` });
        parts[j.ref].open = true; parts[n.ref].open = true;
      }
    }
    const h = { ok: (...refs) => refs.every((r) => parts[r] && parts[r].placed && !parts[r].reversed && !parts[r].open), flaky: (...refs) => refs.some((r) => parts[r]?.flaky) };
    return { parts, issues, short, h };
  }
  testReport() {
    const { issues, short, h } = this.health();
    const out = this.project.run ? this.project.run(h, this.inputs, performance.now() / 1000) : {};
    return { issues, short, notes: out.notes || [], works: !short && Object.values(this.parts).every((p) => p.placed) && !issues.some((i) => i.level === 'danger') };
  }
  setPower(v) {
    if (v && !this.batteryOn) return this.emit('toast', 'وصّل البطارية أولاً 🔋', 'info');
    this.powerOn = v;
    if (v) {
      const r = this.testReport();
      if (r.short) { for (let k = 0; k < 4; k++) setTimeout(() => this.puff(this.pcb.localToWorld(new THREE.Vector3(0, T / 2 + 1, 0)), 6, 0x777777), k * 200); this.emit('sound', 'zap'); }
      this.emit('report', r);
    } else this.emit('buzz', null);
    this.emit('update');
  }

  /** تقرير الفحص الكامل (IPC‑A‑610 الفئة 2) + النظافة والسلامة */
  inspection() {
    const joints = this.joints.map((j) => this.jointReport(j));
    const board = [];
    const done = joints.filter((r) => r.score != null);
    const residue = this.joints.reduce((a, j) => a + j.sj.residue, 0);
    if (done.length && residue / Math.max(1, done.length) > 0.04) board.push({ level: 'warn', msg: `بقايا فلكس الصنوبر (RMA) على ${this.joints.filter((j) => j.sj.residue > 0.04).length} نقطة — نظّفها بالكحول IPA والفرشاة (البقايا تمتص رطوبة وتسبب تآكل/تسريب)` });
    else if (done.length) board.push({ level: 'good', msg: 'اللوحة نظيفة من بقايا الفلكس ✓' });
    const char = this.joints.filter((j) => j.sj.char > 0.4).length; if (char) board.push({ level: 'warn', msg: `فلكس محروق على ${char} نقطة — يحتاج فرك أطول، وخفّف الحرارة` });
    const long = this.joints.filter((j) => LONG_LEADS.has(this.parts[j.ref].def.type) && !j.sj.trimmed).length;
    if (long) board.push({ level: 'danger', msg: `${long} رجل أطول من 2.5mm — تخالف حد البروز للفئة 2` });
    for (const ref in this.parts) { const P = this.parts[ref]; if (P.placed && P.def.polar && P.reversed) board.push({ level: 'danger', msg: polarityMsg(P.def) }); if (P.placed && this.partDead(ref)) board.push({ level: 'danger', msg: `${ref} متضررة حرارياً` }); }
    if (this.sim.fumes > 6 && !this.sim.extractor) board.push({ level: 'warn', msg: '💨 استنشقت دخان الفلكس بكثرة — شغّل شفاط الدخان (دخان الصنوبر يهيّج الجهاز التنفسي)' });
    if (this.flags.cutNoGlasses) board.push({ level: 'warn', msg: '🥽 قصيت أرجل بدون نظارة سلامة' });
    if (this.alloy.lead && done.length) board.push({ level: 'info', msg: '🧼 قصدير بالرصاص: اغسل يدينك بالماء والصابون بعد الشغل ولا تاكل على الطاولة' });
    const avg = done.length ? Math.round(done.reduce((a, b) => a + b.score, 0) / done.length) : null;
    const counts = { target: 0, acceptable: 0, indicator: 0, defect: 0 }; done.forEach((r) => counts[r.grade]++);
    return { joints, board, avg, counts, done: done.length, total: joints.length, alloy: this.alloy.short, tip: this.sim.iron.tip, wire: this.sim.wire };
  }

  // ——————————————————————————— الحلقة
  ironTipWorld() { return this.iron.localToWorld(new THREE.Vector3(0, 0, 0)); }
  update(dt) {
    this._t = (this._t || 0) + dt;
    if (!this.cursor && document.getElementById('stage')) this.cursor = new SolderPointer(this);
    this.cursor?.update(this._t);
    const sim = this.sim, iron = sim.iron, A = this.alloy;
    // تحريك اللوحة والقطع والكاميرا
    if (this.flipAnim) {
      const f = this.flipAnim; f.t = Math.min(1, f.t + dt / 0.9); const k = f.t < 0.5 ? 2 * f.t * f.t : 1 - Math.pow(-2 * f.t + 2, 2) / 2;
      this.pcb.rotation.z = f.from + (f.to - f.from) * k; this.pcb.position.y = BOARD_Y + Math.sin(Math.PI * f.t) * 6;
      if (f.t >= 1) { this.flipAnim = null; this.pcb.position.y = BOARD_Y; this.renderHighlights(); }
    }
    for (const ref in this.parts) { const P = this.parts[ref]; if (P.obj && P.anim < 1) { P.anim = Math.min(1, P.anim + dt * 2.5); const e = 1 - Math.pow(1 - P.anim, 3); P.obj.position.y = P.obj.userData.finalY + (1 - e) * 9; } }
    if (this.camTween && this.controls) { const c = this.camTween; c.k = Math.min(1, c.k + dt / 0.9); const e = 1 - Math.pow(1 - c.k, 3); this.camera.position.lerpVectors(c.p0, c.p1, e); this.controls.target.lerpVectors(c.t0, c.t1, e); if (c.k >= 1) this.camTween = null; }
    // ——— المدخلات للمحاكي
    const usesIron = ['iron', 'wick', 'pump'].includes(this.tool);
    const j0 = this.nearest();
    const inHand = usesIron && this.flipped && !this.flipAnim && !!this.pointer;
    iron.inHolder = !inHand;
    const aimMM = j0 && this.pointerLocal ? Math.hypot(j0.x - this.pointerLocal.x, j0.z - this.pointerLocal.z) * U2MM : 9;
    const touchIdx = this.touching && usesIron && j0 ? j0.i : -1;
    const ev = sim.step(dt, { touch: touchIdx, aim: aimMM, feed: this.feeding && this.tool === 'iron', wick: this.tool === 'wick' && touchIdx >= 0 });
    if (this.feeding && this.tool === 'iron') {
      this.wireUsed += dt * 3;
      if (touchIdx < 0 && inHand && iron.T >= A.liquidus && iron.oxid < 0.6) iron.tin = Math.min(1, iron.tin + dt * 1.5);
    }
    for (const e of ev) this.onSimEvent(e);
    this.sponge = Math.max(0, this.sponge - dt * 0.0015);
    // الفرشاة
    if (this.tool === 'brush' && this.touching && this.pointerLocal && this.flipped) {
      for (const j of this.joints) if (Math.hypot(j.x - this.pointerLocal.x, j.z - this.pointerLocal.z) < mm(4.2)) sim.clean(j.i, dt);
      this.scrubT = (this.scrubT || 0) + dt;
    }
    // ——— الكاوية
    this.updateIron(dt, j0, inHand, touchIdx, aimMM);
    this.updateHandTools(dt, j0);
    this.updateWire(j0, touchIdx);
    // ——— النقاط
    for (const j of this.joints) this.renderJoint(j);
    if (this.hlRing?.visible && this.joints[this.hlIndex]) { const w = this.jointWorld(this.joints[this.hlIndex], 0.01); this.hlRing.position.copy(w); const k = 0.5 + 0.5 * Math.sin(performance.now() / 180); this.hlRing.scale.setScalar(1 + k * 0.2); this.hlRing.material.opacity = 0.5 + k * 0.5; this.hlRing.visible = this.flipped && !this.flipAnim; }
    // حلقة الهدف
    this.aimRing.visible = !!(j0 && ['iron', 'wick', 'pump', 'flux', 'cutter', 'inspect'].includes(this.tool));
    if (this.aimRing.visible) { this.aimRing.position.copy(this.jointWorld(j0, 0.02)); this.aimRing.material.color.set(touchIdx >= 0 ? 0xffb020 : 0x3ad6ff); }
    this.brushZone.visible = this.tool === 'brush' && !!this.pointer && this.flipped;
    if (this.brushZone.visible) { this.brushZone.position.copy(this.pointer).add(new THREE.Vector3(0, 0.02, 0)); }
    // ——— دخان الفلكس
    if (sim.fumeRate > 0.01 && touchIdx >= 0 && Math.random() < Math.min(0.9, sim.fumeRate * 1.2)) this.puff(this.jointWorld(this.joints[touchIdx], mm(1.5)), 1);
    this.updateParticles(dt);
    // ——— المحطة والشفاط
    this._lcdT = (this._lcdT || 0) + dt;
    if (this._lcdT > 0.1) { this._lcdT = 0; this.station.userData.draw({ T: iron.T, set: iron.set, on: iron.on, sleeping: iron.sleeping, heating: iron.power > 8, alarm: false }); }
    const fu = this.fume.userData; if (sim.extractor) fu.fan.rotation.z += dt * 40; fu.led.material.emissiveIntensity = sim.extractor ? 2 : 0;
    const sp = this.holder.userData.spongeM; sp.color.setRGB(0.91 - this.sponge * 0.16, 0.77 - this.sponge * 0.13, 0.31 - this.sponge * 0.1);
    this.reel.userData.spool.rotation.x = -this.wireUsed * 0.02;
    this.runProject();
    this._t = (this._t || 0) + dt;
    if (this._t > 0.15) { this._t = 0; this.evaluateAll(); this.emit('update'); }
  }
  onSimEvent(e) {
    const j = e.joint != null ? this.joints[e.joint] : null;
    switch (e.type) {
      case 'solderOnTip': this.emit('toast', `⚠ القصدير ذاب على رأس الكاوية مو على ${j.label}! النقطة باردة (${Math.round(j.sj.T)}°) — سخّن الوسادة والرجل أولاً ثم ادخل السلك من الجهة الثانية`, 'warn'); break;
      case 'wireCold': this.emit('toast', 'السلك ما يذوب — الكاوية باردة. انتظر لين توصل حرارتها', 'warn'); break;
      case 'bridge': this.emit('toast', `⚠ جسر قصدير بين ${j.label} و ${this.joints[e.other].label}! قصدير زائد. استخدم الفتيل أو فلكس + تسخين`, 'danger'); this.emit('sound', 'err'); break;
      case 'unbridge': this.emit('toast', `✨ الجسر انفصل بين ${j.label} و ${this.joints[e.other].label} (التوتر السطحي + الفلكس)`, 'good'); break;
      case 'spike': this.emit('toast', `${j.label}: طلع نتوء/ذيل — الفلكس احترق قبل ما ترفع. أضف فلكس وسخّن ثانية`, 'warn'); break;
      case 'padLift': this.emit('toast', `💥 ${j.label}: الوسادة انفصلت من التسخين الطويل! (القاعدة: 3–5 ثوانٍ بالكثير)`, 'danger'); this.emit('sound', 'burn'); break;
      case 'compDamage': this.emit('toast', `🔥 ${j.ref} تضررت من الحرارة — تجاوزت حد ورقة البيانات`, 'danger'); this.emit('sound', 'burn'); break;
      case 'melt': this.emit('sound', 'pop'); break;
    }
  }
  updateIron(dt, j0, inHand, touchIdx, aimMM) {
    const iron = this.sim.iron;
    let pos, q;
    const dirHand = new THREE.Vector3(0.5, 0.72, 0.48).normalize();
    if (this.ironAnim) {
      const a = this.ironAnim; a.t += dt; const hu = this.holder.userData;
      const tgt = this.holder.localToWorld((a.kind === 'sponge' ? hu.spongeTop : hu.woolTop).clone()).add(new THREE.Vector3(Math.sin(a.t * 18) * mm(10), mm(a.kind === 'wool' ? -4 : 0), 0));
      pos = tgt; q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(0.3, 0.8, 0.5).normalize());
      if (a.t > 0.9) this.ironAnim = null;
    } else if (inHand) {
      q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dirHand);
      if (touchIdx >= 0) {
        const j = this.joints[touchIdx];
        // الرأس يلامس الوسادة والرجل: إزاحة صغيرة نحو جهة الكاوية حسب التصويب
        const off = Math.min(mm(1.2), mm(aimMM * 0.6));
        pos = this.jointWorld(j, mm(0.35) + (this.tool === 'wick' ? mm(0.55) : 0)).add(new THREE.Vector3(off * 0.7 + mm(0.3), 0, off * 0.5));
      } else pos = this.pointer.clone().add(new THREE.Vector3(mm(0.3), mm(this.touching ? 1 : 6), 0));
    } else ({ pos, q } = this.dockIron(false));
    const k = 1 - Math.exp(-dt * (inHand ? 22 : 7));
    this.iron.position.lerp(pos, k); this.iron.quaternion.slerp(q, k);
    // مظهر الرأس: أكسدة (أسود/أزرق) والقصدير يلمع
    const ox = iron.oxid; const tm = this.iron.userData.tipM;
    if (this.thermalView) { tm.color.copy(thermal(iron.T)); tm.emissive = thermal(iron.T); tm.emissiveIntensity = 0.8; }
    else { tm.emissiveIntensity = 0; tm.color.setRGB(0.78 - ox * 0.6, 0.8 - ox * 0.62, 0.84 - ox * 0.55 + (iron.T > 380 ? 0.04 : 0)); tm.roughness = 0.2 + ox * 0.6; }
    const tb = this.iron.userData.tinBlob; tb.visible = iron.tin > 0.12 && iron.T >= this.alloy.liquidus - 30; tb.scale.setScalar(0.4 + iron.tin * 0.6); tb.scale.y *= 0.75;
    this.iron.userData.tinM.roughness = iron.T >= this.alloy.liquidus ? 0.04 : 0.3;
    // الكيبل إلى المحطة
    this.station.updateMatrixWorld(true);
    const back = this.iron.localToWorld(new THREE.Vector3(0, this.iron.userData.back, 0));
    const sock = this.station.localToWorld(this.station.userData.socketWorld.clone());
    if (!this._cordPrev || this._cordPrev.distanceToSquared(back) > 1e-4) {
      this._cordPrev = back.clone(); this.cord.geometry.dispose();
      const dropA = back.clone().add(new THREE.Vector3(0, -mm(10), 0)); const ground = back.clone().lerp(sock, 0.5); ground.y = mm(4);
      this.cord.geometry = new THREE.TubeGeometry(new THREE.CatmullRomCurve3([back, dropA, ground, sock.clone().add(new THREE.Vector3(0, -mm(8), mm(25))), sock], false, 'centripetal'), 60, mm(2.4), 8);
    }
  }
  updateHandTools(dt, j0) {
    const lerp = (o, p, r, k) => { o.position.lerp(p, k); o.quaternion.slerp(new THREE.Quaternion().setFromEuler(r), k); };
    const k = 1 - Math.exp(-dt * 14);
    const P = this.pointer && this.flipped ? this.pointer : null;
    // قلم الفلكس
    if (this.tool === 'flux' && P) {
      let tip = (j0 ? this.jointWorld(j0, mm(0.2)) : P.clone());
      if (this.penAnim) { this.penAnim.t += dt; if (this.penAnim.t > 0.45) this.penAnim = null; }
      const lift = this.penAnim ? 0 : mm(5);
      const dir = new THREE.Vector3(-0.35, 0.86, 0.36).normalize();
      const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
      this.fluxPen.position.lerp(tip.add(new THREE.Vector3(0, lift, 0)), k); this.fluxPen.quaternion.slerp(q, k);
    } else lerp(this.fluxPen, this.fluxPenRest.pos, this.fluxPenRest.rot, k * 0.6);
    // فرشاة الكحول
    if (this.tool === 'brush' && P) {
      const wob = this.touching ? Math.sin(performance.now() / 60) * mm(2.5) : 0;
      const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.75, 0.25, 0));
      const tipLocal = this.brush.userData.tip.clone().applyQuaternion(q);
      const tgt = P.clone().add(new THREE.Vector3(wob, this.touching ? mm(0.5) : mm(6), 0)).sub(tipLocal);
      this.brush.position.lerp(tgt, k); this.brush.quaternion.slerp(q, k);
      this.brush.userData.wet.material.opacity = 0.5;
    } else { lerp(this.brush, this.brushRest.pos, this.brushRest.rot, k * 0.6); this.brush.userData.wet.material.opacity = 0; }
    // الشفاط
    if (this.tool === 'pump' && P) {
      const at = j0 ? this.jointWorld(j0, mm(0.6)) : P.clone().add(new THREE.Vector3(0, mm(3), 0));
      const dir = new THREE.Vector3(-0.55, 0.78, 0.28).normalize();
      const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
      this.sucker.position.lerp(at.clone().add(dir.clone().multiplyScalar(this.touching ? mm(1) : mm(8))), k); this.sucker.quaternion.slerp(q, k);
    } else lerp(this.sucker, this.suckerRest.pos, this.suckerRest.rot, k * 0.6);
    const pl = this.sucker.userData.plunger;
    if (this.pumpAnim) { this.pumpAnim.t += dt; pl.position.y = mm(144 + 40 * Math.min(1, this.pumpAnim.t * 8)); if (this.pumpAnim.t > 0.9) { this.pumpAnim = null; } }
    else pl.position.y += (mm(this.tool === 'pump' ? 144 : 184) - pl.position.y) * k * 0.5;
    // القطّاعة
    if (this.tool === 'cutter' && P) {
      const tgt = (j0 ? this.jointWorld(j0, j0.legLen + mm(1)) : P.clone().add(new THREE.Vector3(0, mm(8), 0)));
      const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(-1.05, 0.5, 0));
      this.cutter.position.lerp(tgt, k); this.cutter.quaternion.slerp(q, k);
    } else lerp(this.cutter, this.cutterRest.pos, this.cutterRest.rot, k * 0.6);
    // الفتيل
    const wk = this.wickStrip;
    wk.visible = this.tool === 'wick' && !!P;
    if (wk.visible) {
      const at = j0 ? this.jointWorld(j0, mm(0.3)) : P.clone().add(new THREE.Vector3(0, mm(this.touching ? 0.3 : 3), 0));
      wk.position.lerp(at, k); wk.rotation.set(-0.38, 0.75, 0);
      const used = wk.userData.used; const L = Math.max(0.5, (this.sim.wickLoad / this.sim.wickCap) * 10);
      used.scale.z = L; used.position.z = mm(L / 2);
    }
  }
  updateWire(j0, touchIdx) {
    const out = this.reel.localToWorld(this.reel.userData.outlet.clone());
    let end;
    const show = this.tool === 'iron' && this.flipped && !!this.pointer;
    if (show) {
      const base = j0 ? this.jointWorld(j0, mm(0.4)) : this.pointer.clone().add(new THREE.Vector3(0, mm(2), 0));
      const side = new THREE.Vector3(-1, 0.18, 0.15).normalize();
      end = this.feeding ? base.add(side.multiplyScalar(touchIdx >= 0 ? mm(0.9) : mm(1.4))) : base.add(side.multiplyScalar(mm(9))).add(new THREE.Vector3(0, mm(5), 0));
      if (this.feeding && touchIdx < 0) end = this.ironTipWorld().add(new THREE.Vector3(-mm(1.2), mm(0.4), 0));
    } else end = out.clone().add(new THREE.Vector3(mm(25), -mm(16), mm(10)));
    if (this._wireEnd && this._wireEnd.distanceToSquared(end) < 1e-6) return;
    this._wireEnd = end.clone();
    const hand = end.clone().add(new THREE.Vector3(-mm(45), mm(30), mm(25)));
    const mid = out.clone().lerp(hand, 0.5); mid.y = Math.min(out.y, hand.y) - mm(8);
    this.wire.geometry.dispose();
    this.wire.geometry = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(show ? [out, mid, hand, hand.clone().lerp(end, 0.6), end] : [out, out.clone().lerp(end, 0.5).add(new THREE.Vector3(0, -mm(4), 0)), end], false, 'centripetal'), 70, mm(this.sim.wire / 2), 6);
  }
  updateParticles(dt) {
    for (let i = this.debris.length - 1; i >= 0; i--) {
      const d = this.debris[i]; d.life -= dt; d.v.y -= 60 * dt; d.mesh.position.addScaledVector(d.v, dt); d.mesh.rotation.x += d.w.x * dt; d.mesh.rotation.z += d.w.z * dt;
      if (d.mesh.position.y < 0.1) { d.mesh.position.y = 0.1; d.v.multiplyScalar(0.3); d.v.y = Math.abs(d.v.y) * 0.3; d.w.multiplyScalar(0.5); }
      if (d.life < 0) { this.scene.remove(d.mesh); this.debris.splice(i, 1); }
    }
    const intake = this.sim.extractor ? this.fume.localToWorld(this.fume.userData.intake.clone()) : null;
    for (let i = this.smoke.length - 1; i >= 0; i--) {
      const s = this.smoke[i]; const u = s.userData; u.life -= dt;
      if (intake) { const toward = intake.clone().sub(s.position); const d = toward.length(); toward.normalize().multiplyScalar(Math.min(60, 900 / (d + 10))); s.position.addScaledVector(toward, dt); if (d < 6) u.life = 0; }
      else { s.position.y += u.vy * dt; s.position.x += u.vx * dt + Math.sin(u.life * 3 + i) * dt * 0.6; }
      s.scale.multiplyScalar(1 + dt * 0.8); s.material.opacity = Math.max(0, Math.min(0.32, u.life * 0.18));
      if (u.life <= 0) { this.scene.remove(s); s.material.dispose(); this.smoke.splice(i, 1); }
    }
  }
  runProject() {
    const P = this.project;
    let leds = {}, buzz = false;
    if (this.powerOn && P.run) {
      const hh = this.health();
      if (!hh.short) {
        const out = P.run(hh.h, this.inputs, performance.now() / 1000);
        leds = out.leds || {}; buzz = !!out.buzz;
        if (out.flaky) { if (!this._fl || performance.now() > this._flT) { this._fl = Math.random() < 0.55; this._flT = performance.now() + 80 + Math.random() * 220; } if (!this._fl) { leds = {}; buzz = false; } }
      }
    }
    for (const ref in this.parts) { const S = this.parts[ref]; if (S.ledMat) { const v = leds[ref] || 0; S.ledMat.emissiveIntensity = v * 3; if (S.glow) S.glow.material.opacity = v * 0.85; } }
    if (buzz !== this._buzz) { this._buzz = buzz; this.emit('buzz', buzz ? { freq: 2600, level: 0.8 } : null); }
  }
  puff(pos, n = 1, color = 0xd9dee5) {
    for (let i = 0; i < n; i++) {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), color, transparent: true, opacity: 0.25, depthWrite: false }));
      s.position.copy(pos).add(new THREE.Vector3((Math.random() - 0.5) * 0.3, 0, (Math.random() - 0.5) * 0.3)); s.scale.setScalar(0.5 + Math.random() * 0.5);
      s.userData = { vy: 3 + Math.random() * 3, vx: (Math.random() - 0.3) * 1.2, life: 1.6 + Math.random() * 1.2 };
      this.scene.add(s); this.smoke.push(s);
    }
  }

  /** شكل الفيليه بأبعاد حقيقية من الحجم وزاوية الترطيب */
  renderJoint(j) {
    const s = j.sj; if (!s) return;
    const A = this.alloy, sp = j.sp;
    const rl = mm(sp.lead / 2), rp = mm(sp.pad / 2);
    const molten = s.molten(A);
    const srcVol = Math.max(0, s.vol - s.fill * s.V.barrel - s.top * s.V.dest);
    const bridged = this.sim.isBridged(j.i);
    const sig = [Math.round(srcVol * 40), Math.round(s.wet * 10), Math.round(s.balled * 5), bridged ? 1 : 0, s.spike ? 1 : 0, s.disturbed ? 1 : 0, Math.round(s.top * 5), Math.round(s.leadWet * 5)].join();
    if (sig !== j._sig) {
      j._sig = sig;
      j.blob.geometry.dispose();
      if (srcVol < 0.02) j.blob.geometry = new THREE.BufferGeometry();
      else {
        const N = 22, pts = [];
        const cover = s.balled > 0.4 || s.wet < 0.4 ? 0.35 + s.wet * 0.4 : Math.min(1, 0.4 + s.wet * 0.62);
        const rb = rl + (rp - rl) * cover;
        const rel = s.rel;
        const prof = (t) => {
          if (s.balled > 0.4 || s.wet < 0.4) return rl + (rb - rl + mm(0.25)) * Math.sin(Math.PI * (0.18 + t * 0.82)); // كرة لا تبلل
          if (rel > 1.45) return rl + (rb - rl) * Math.pow(1 - t * t, 0.55);                                        // محدّب
          return rl + (rb - rl) * Math.pow(1 - t, 1.9 - Math.min(0.7, Math.max(0, rel - 1) * 1.2));                 // مقعّر (الهدف)
        };
        let integ = 0; for (let i = 0; i < 40; i++) { const r = prof((i + 0.5) / 40); integ += (r * r - rl * rl) / 40; }
        const volU = srcVol / (U2MM * U2MM * U2MM);
        let H = volU / (Math.PI * Math.max(1e-5, integ));
        H = Math.max(mm(0.08), Math.min(mm(3.2), H));
        for (let i = 0; i <= N; i++) { const t = i / N; pts.push(new THREE.Vector2(Math.max(rl * 1.01, prof(t)), t * H)); }
        pts.unshift(new THREE.Vector2(rl * 1.01, 0));
        j.blob.geometry = new THREE.LatheGeometry(pts, 40);
        j._H = H;
      }
      // الجسر
      if (j.bridge) { j.group.remove(j.bridge); j.bridge.geometry.dispose(); j.bridge = null; }
      for (const n of this.neighbors(j)) {
        if (n.i > j.i && this.sim.bridges.has(this.sim.bridgeKey(j.i, n.i))) {
          const dx = n.x - j.x, dz = n.z - j.z, L = Math.hypot(dx, dz);
          const geo = new THREE.CapsuleGeometry(mm(0.62), Math.max(0.01, L - mm(0.6)), 8, 18); geo.rotateZ(Math.PI / 2); geo.scale(1, 0.55, 0.85);
          const b = new THREE.Mesh(geo, j.blobMat); b.castShadow = true;
          b.position.set(dx / 2, mm(0.28), -dz / 2); b.rotation.y = Math.atan2(dz, dx);
          j.group.add(b); j.bridge = b;
        }
      }
      // جهة القطعة
      j.topBlob.geometry.dispose();
      if (s.top > 0.05) {
        const H = mm(0.18 + 0.35 * Math.min(1.2, s.top)); const rb = rl + (rp - rl) * Math.min(1, 0.3 + s.top * 0.5);
        const pts = []; for (let i = 0; i <= 12; i++) { const t = i / 12; pts.push(new THREE.Vector2(Math.max(rl * 1.01, rl + (rb - rl) * Math.pow(1 - t, 2)), t * H)); }
        j.topBlob.geometry = new THREE.LatheGeometry(pts, 32);
      } else j.topBlob.geometry = new THREE.BufferGeometry();
      j.spike.visible = s.spike; if (s.spike) j.spike.position.y = (j._H || mm(1)) + mm(0.5);
    }
    // المادة: ذائب = مرآة، بالرصاص = لامع، خالي من الرصاص = ساتان، بارد/مهتز = باهت حبيبي
    const bad = Math.max(s.balled, s.disturbed ? 0.8 : 0, s.grain, s.wet < 0.5 && s.vol > 0.1 ? 0.7 : 0);
    const base = A.finish === 'satin' ? 0.4 : 0.16;
    j.blobMat.roughness = molten ? 0.04 : Math.min(0.9, base + bad * 0.5);
    const L = molten ? 0.9 : (A.finish === 'satin' ? 0.8 : 0.84) - bad * 0.16;
    j.blobMat.color.setRGB(L, L + 0.01, L + 0.025);
    // جهة القطعة: لمعان داخل الثقب
    j.topFill.material.opacity = Math.min(1, s.fill * 1.1);
    j.holeM.color.setRGB(0.05 + s.fill * 0.75, 0.05 + s.fill * 0.76, 0.05 + s.fill * 0.78); j.holeM.metalness = s.fill > 0.3 ? 1 : 0; j.holeM.roughness = s.fill > 0.3 ? 0.2 : 1;
    // بقايا الفلكس والفلكس السائل
    const res = Math.min(1, s.residue / 0.25), liq = Math.min(1, s.liquidFlux / 0.5);
    j.resM.opacity = Math.max(res * 0.72, liq * 0.55);
    j.resM.color.setRGB(0.86 - s.char * 0.55 + liq * 0.1, 0.56 - s.char * 0.4 + liq * 0.28, 0.08 - s.char * 0.04 + liq * 0.22);
    j.resM.roughness = liq > 0.2 ? 0.02 : 0.25;
    // الوسادة: تحترق وتنفصل
    const pd = Math.min(1, s.padDmg / 6);
    j.burnM.opacity = Math.max(0, (s.padDmg - 2) / 6) * 0.7;
    if (s.padDmg >= 6) { j.pad.position.y = mm(0.18); j.pad.rotation.z = 0.25; j.padM.color.setRGB(0.75, 0.45, 0.3); } else { j.pad.position.y = 0.006; j.pad.rotation.z = 0; j.padM.color.setRGB(0.7 - pd * 0.1, 0.73 - pd * 0.3, 0.76 - pd * 0.45); }
    // الكاميرا الحرارية
    if (this.thermalView) { j.thermM.color.copy(thermal(s.T)); j.thermM.opacity = 0.85; } else j.thermM.opacity = 0;
  }
  evaluateAll() {
    for (const j of this.joints) {
      const e = this.sim.evaluate(j.i);
      j.score = e.score; j.grade = e.grade; j.items = e.items; j.issues = e.items.filter((f) => f.level !== 'target').map((f) => f.msg); j.molten = !!e.molten;
    }
    if (this.inspected != null && this.joints[this.inspected]) this.emit('inspect', this.jointReport(this.joints[this.inspected]));
  }
  summary() {
    const ins = this.inspection();
    const iron = this.sim.iron;
    const s = {
      project: this.project.title, phase: this.phase, alloy: this.alloy.name, tip: TIPS[iron.tip].name, wireDiameter: this.sim.wire + 'mm',
      setTemp: iron.set, tipTemp: Math.round(iron.T), tipOxidation: Math.round(iron.oxid * 100) + '%', tipTinned: Math.round(iron.tin * 100) + '%', sponge: Math.round(this.sponge * 100) + '% wet',
      safety: { glasses: this.glasses, fumeExtractor: this.sim.extractor, fumeExposure: +this.sim.fumes.toFixed(1) },
      parts: Object.entries(this.parts).map(([ref, p]) => ({ ref, value: p.def.value, placed: p.placed, reversed: p.placed && p.def.polar ? p.reversed : undefined, heatDamaged: p.placed ? this.partDead(ref) : undefined })),
      joints: ins.joints.map((r, i) => ({ pad: r.label, grade: r.grade, score: r.score, preheatSeconds: this.joints[i].sj.preheat >= 0 ? +this.joints[i].sj.preheat.toFixed(1) : null, maxTemp: Math.round(this.joints[i].sj._maxT), ...r.metrics, findings: r.items.map((f) => `${f.level}: ${f.msg}`) })),
      board: ins.board.map((b) => b.msg), average: ins.avg, done: ins.done, total: ins.total, ipcCounts: ins.counts,
    };
    if (this.project.run) { const r = this.testReport(); s.test = { battery: this.batteryOn, power: this.powerOn, problems: r.issues.map((i) => i.msg), notes: r.notes }; }
    return s;
  }
}

function polarityMsg(d) {
  switch (d.type) {
    case 'led': return `${d.ref} مقلوب: الكاثود (الرجل القصيرة / الحافة المسطحة) لازم يكون على الوسادة المربعة`;
    case 'cap': return `${d.ref} المكثف الكيميائي مقلوب! الشريط (−) لازم يكون عكس علامة + — ممكن ينتفخ أو ينفجر`;
    case 'ic': return `${d.ref} مقلوب: النتوء (Notch) والنقطة لازم يطابقون رسمة اللوحة — الدبوس 1 عند المربع`;
    case 'transistor': return `${d.ref} مقلوب: الجهة المسطحة لازم تطابق الرسمة (E-B-C)`;
    case 'buzzer': return `${d.ref} مقلوب: الطرف + لازم على علامة +`;
    default: return `${d.ref} مقلوب`;
  }
}
