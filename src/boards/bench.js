// ومضة — طاولة العمل: لوحة + وحدات + أسلاك جمبر من منفذ لمنفذ + فحص قبل التشغيل + تشغيل الكود
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { makeRenderer, studioLights } from './viewer.js';
import { buildBoard, T } from './build.js';
import { MODULES, buildModule } from './modules.js';
import { PROFILES, BUILTIN, MOUNT, USB_PART } from './profiles.js';
import { makeWire, canvasTex, makeBench as makeMat } from '../models.js';
import { PM, box, mesh } from './parts3d.js';
import { ArduinoRuntime } from '../arduino.js';
import { PiRuntime } from '../pi.js';
import { MicroPyRuntime } from './micropy.js';

const ROLE_COLOR = { vcc: 'red', gnd: 'black', 'bat+': 'red', 'bat-': 'black', vm: 'red' };
const SIG_COLORS = ['yellow', 'green', 'blue', 'orange', 'purple', 'white'];
const SLOTS = [[16, -20], [34, -20], [52, -20], [16, -2], [34, -2], [52, -2], [16, 16], [34, 16], [52, 16], [-30, 26], [-10, 26], [8, 32], [28, 34], [48, 34]];
const BIG = { l298n: 2, lcd: 2, hcsr04: 2, pir: 1.5, battery: 1.2 };
const isGnd = (r) => r === 'gnd';
const ltr = (s) => `⁦${s}⁩`;

export class Bench {
  constructor(canvas, wrap, hooks = {}) {
    this.canvas = canvas; this.wrap = wrap; this.hooks = hooks;
    this.renderer = makeRenderer(canvas);
    this.scene = new THREE.Scene();
    studioLights(this.scene, this.renderer, 80);
    this.scene.environmentIntensity = 0.7;
    this.mat = makeMat(); this.mat.position.y = -0.02; this.scene.add(this.mat);
    this.camera = new THREE.PerspectiveCamera(38, 1, 0.5, 900);
    this.controls = new OrbitControls(this.camera, canvas);
    Object.assign(this.controls, { enableDamping: true, dampingFactor: 0.08, maxPolarAngle: Math.PI * 0.46, minDistance: 14, maxDistance: 220, screenSpacePanning: true });
    this.controls.mouseButtons = { LEFT: THREE.MOUSE.ROTATE, MIDDLE: THREE.MOUSE.DOLLY, RIGHT: THREE.MOUSE.PAN };
    this.camera.position.set(6, 92, 88); this.controls.target.set(6, 0, 4);
    wrap.addEventListener('wheel', (e) => { if (!e.ctrlKey && !e.metaKey && !this.fullscreen) e.stopPropagation(); }, { capture: true });
    this.modules = []; this.wires = []; this.terms = new Map(); this.counter = 0; this.colorI = 0;
    this.pending = null; this.listeners = {};
    this.powered = false; this.rt = null; this.inputs = { pressed: {}, mb: { A: false, B: false } };
    this.lcdState = { init: false, backlight: true, lines: ['', ''], cur: [0, 0] };
    this.ray = new THREE.Raycaster(); this.ndc = new THREE.Vector2();
    this.hover = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.12, 8, 28), new THREE.MeshBasicMaterial({ color: 0x35f0a0, depthTest: false })); this.hover.rotation.x = Math.PI / 2; this.hover.renderOrder = 9; this.hover.visible = false; this.scene.add(this.hover);
    this.pendRing = this.hover.clone(); this.pendRing.material = new THREE.MeshBasicMaterial({ color: 0xffc23a, depthTest: false }); this.scene.add(this.pendRing);
    this.preview = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]), new THREE.LineDashedMaterial({ color: 0xffc23a, dashSize: 0.8, gapSize: 0.5, depthTest: false })); this.preview.visible = false; this.preview.renderOrder = 9; this.scene.add(this.preview);
    this.ghosts = new THREE.Group(); this.scene.add(this.ghosts);
    this.tip = document.createElement('div'); this.tip.className = 'pin-tip'; wrap.appendChild(this.tip);
    canvas.addEventListener('pointerdown', (e) => this.onDown(e));
    canvas.addEventListener('pointermove', (e) => this.onMove(e));
    canvas.addEventListener('pointerup', (e) => this.onUp(e));
    canvas.addEventListener('pointerleave', () => { this.hover.visible = false; this.tip.style.display = 'none'; });
    window.addEventListener('keydown', (e) => { if (!this.active) return; if (e.key === 'Escape') this.cancelWire(); if ((e.key === 'Delete' || e.key === 'Backspace') && this.selected && !/INPUT|TEXTAREA/.test(document.activeElement?.tagName) && !document.activeElement?.closest?.('.cm-editor')) this.deleteSelected(); });
    new ResizeObserver(() => this.resize()).observe(wrap);
    new IntersectionObserver((en) => { this.visible = en[0].isIntersecting; }).observe(wrap);
    this.visible = true; this.t = 0;
    this.loop = this.loop.bind(this); requestAnimationFrame(this.loop);
  }
  on(ev, f) { (this.listeners[ev] ||= []).push(f); }
  emit(ev, ...a) { (this.listeners[ev] || []).forEach((f) => f(...a)); }
  toast(m, l = 'info') { this.hooks.toast?.(m, l); }

  // ———————————————————————————— اللوحة
  setBoard(def, keep = false) {
    this.stop();
    const prevMods = keep ? this.modules.map((m) => ({ type: m.type, props: m.props, pos: m.obj.position.clone() })) : [];
    for (const w of [...this.wires]) this.removeWire(w.id, true);
    for (const m of [...this.modules]) this.removeModule(m.id, true);
    if (this.boardRoot) this.scene.remove(this.boardRoot);
    this.def = def; this.profile = PROFILES[def.id];
    const b = (this.board = buildBoard(def));
    const root = (this.boardRoot = new THREE.Group());
    const bx = -12 - def.W / 2, bz = -2;
    const mount = MOUNT[def.id];
    let by = 1.2;
    if (mount === 'breadboard') {
      const bbW = def.W + 5, bbD = def.D + 5, bbH = 3.3;
      const tex = canvasTex(Math.round(bbW * 24), Math.round(bbD * 24), (g, w, h) => { g.fillStyle = '#f2f0ea'; g.fillRect(0, 0, w, h); g.fillStyle = '#1d1d1f'; for (let x = 12; x < w - 8; x += 24) for (let y = 12; y < h - 8; y += 24) { if (Math.abs(y - h / 2) < 18) continue; g.fillRect(x - 4, y - 4, 8, 8); } g.fillStyle = '#d9d5ca'; g.fillRect(0, h / 2 - 10, w, 20); g.fillStyle = '#d33'; g.fillRect(6, 4, w - 12, 3); g.fillStyle = '#25c'; g.fillRect(6, h - 7, w - 12, 3); });
      const top = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.7 }); const side = new THREE.MeshStandardMaterial({ color: 0xe7e4dc, roughness: 0.7 });
      const bb = mesh(new THREE.BoxGeometry(bbW, bbH, bbD), [side, side, top, side, side, side], 0, bbH / 2, 0); bb.receiveShadow = true; root.add(bb);
      by = bbH + 1.0 + T;
    } else if (mount === 'standoff') {
      for (const [x, z] of def.holes) { root.add(mesh(new THREE.CylinderGeometry(0.45, 0.45, 1.2, 12), PM.brushed(), x, 0.6, z)); root.add(mesh(new THREE.CylinderGeometry(0.62, 0.62, 0.3, 6), PM.brushed(), x, 1.2 + T + 0.15, z)); }
    } else { by = 0.45; for (const [x, z] of [[-def.W / 2 + 1.5, -def.D / 2 + 1.5], [def.W / 2 - 1.5, -def.D / 2 + 1.5], [-def.W / 2 + 1.5, def.D / 2 - 1.5], [def.W / 2 - 1.5, def.D / 2 - 1.5]]) root.add(mesh(new THREE.CylinderGeometry(0.6, 0.7, 0.45, 14), PM.black(), x, 0.225, z)); }
    b.group.position.y = mount === 'breadboard' ? by - T : by;
    if (mount === 'breadboard') b.group.position.y = 3.3 + 1.0 + T - T; // قاعدة الفاصل فوق البريدبورد
    root.add(b.group);
    root.position.set(bx, 0, bz);
    this.scene.add(root);
    root.updateMatrixWorld(true);
    b.setPower(false);
    this.addUsbCable();
    // نقاط التوصيل للوحة
    this.terms = new Map();
    for (const p of b.pins) {
      const lp = b.pinPos.get(p.id); if (!lp) continue;
      const wp = b.group.localToWorld(lp.clone());
      this.terms.set('B:' + p.id, { key: 'B:' + p.id, owner: 'board', pin: p, label: p.label, pos: wp, role: p.kind });
    }
    this.frame();
    for (const m of prevMods) this.addModule(m.type, m.props, m.pos);
    this.emit('change');
  }
  addUsbCable() {
    const id = USB_PART[this.def.id]; const e = id && this.board.parts.get(id); if (!e) return;
    const rot = (e.def.rot || 0);
    const dir = new THREE.Vector3(-Math.cos(rot), 0, Math.sin(rot));
    const c = e.center.clone(); this.board.group.localToWorld(c);
    const plugLen = 3.2; const start = c.clone().add(dir.clone().multiplyScalar(e.fp.w / 2 + plugLen / 2 - 0.3));
    const plug = new THREE.Mesh(new THREE.BoxGeometry(plugLen, 1.6, 2.6), new THREE.MeshStandardMaterial({ color: 0x1a1b1f, roughness: 0.5 })); plug.position.copy(start); plug.rotation.y = rot; plug.castShadow = true;
    const end = start.clone().add(dir.clone().multiplyScalar(plugLen / 2));
    const pts = [end, end.clone().add(dir.clone().multiplyScalar(4)).setY(end.y * 0.6), end.clone().add(dir.clone().multiplyScalar(12)).add(new THREE.Vector3(0, 0, 8)).setY(0.5), end.clone().add(dir.clone().multiplyScalar(26)).add(new THREE.Vector3(0, 0, 14)).setY(0.5)];
    const cable = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 40, 0.45, 10), new THREE.MeshStandardMaterial({ color: 0x1d1e22, roughness: 0.6 })); cable.castShadow = true;
    const g = new THREE.Group(); g.add(plug, cable); this.boardRoot.parent.add(g); this.usbCable = g;
    this.boardRoot.userData.cable = g;
  }
  frame() {
    const big = this.def ? Math.max(this.def.W, 20) : 30;
    const d = 62 + big * 0.5;
    this.camera.position.set(4, d * 0.82, d * 0.7); this.controls.target.set(8, 0, 2); this.controls.update();
    if (this.wrap.clientWidth < 600) { this.camera.position.set(0, d * 1.12, d * 0.55); this.controls.target.set(0, 0, 4); }
  }
  focus(keys) {
    const pts = keys.map((k) => this.terms.get(k)?.pos).filter(Boolean); if (!pts.length) return;
    const c = pts.reduce((a, p) => a.add(p), new THREE.Vector3()).multiplyScalar(1 / pts.length);
    const span = Math.max(14, ...pts.map((p) => p.distanceTo(c) * 2.4));
    const dir = this.camera.position.clone().sub(this.controls.target).normalize();
    this.tween = { p0: this.camera.position.clone(), p1: c.clone().add(dir.multiplyScalar(span + 26)), t0: this.controls.target.clone(), t1: c.clone(), k: 0 };
  }

  // ———————————————————————————— الوحدات
  freeSlot(type) {
    const used = this.modules.map((m) => m.obj.position);
    const big = BIG[type] || 1;
    for (const [x, z] of SLOTS) { if (used.every((p) => Math.hypot(p.x - x, p.z - z) > 9 * Math.max(big, 1))) return new THREE.Vector3(x, 0, z); }
    return new THREE.Vector3(20 + Math.random() * 30, 0, -10 + Math.random() * 30);
  }
  addModule(type, props = {}, pos = null, id = null) {
    if (!MODULES[type]) return null;
    const obj = buildModule(type, props);
    obj.position.copy(pos || this.freeSlot(type));
    if (type === 'l298n' || type === 'lcd') obj.rotation.y = 0;
    const m = { id: id || type + (++this.counter), type, props, obj, state: {}, spec: MODULES[type] };
    while (this.modules.some((x) => x.id === m.id && x !== m)) m.id = type + (++this.counter);
    obj.traverse((o) => { o.userData.mod = m.id; });
    this.scene.add(obj);
    this.modules.push(m);
    this.syncModuleTerms(m);
    this.emit('change'); this.hooks.sfx?.('pop');
    return m;
  }
  syncModuleTerms(m) {
    m.obj.updateMatrixWorld(true);
    const root = m.obj.userData.pinRoot || m.obj;
    for (const p of m.obj.userData.pins) {
      const key = `M:${m.id}:${p.id}`;
      const role = m.spec.pins[p.id];
      this.terms.set(key, { key, owner: m.id, mod: m, pin: p.id, label: `${m.spec.name} — ${p.id}`, pos: root.localToWorld(p.pos.clone()), role });
    }
    for (const w of this.wires) if (w.a.startsWith(`M:${m.id}:`) || w.b.startsWith(`M:${m.id}:`)) this.redrawWire(w);
  }
  removeModule(id, silent) {
    const m = this.modules.find((x) => x.id === id); if (!m) return;
    for (const w of this.wires.filter((w) => w.a.startsWith(`M:${id}:`) || w.b.startsWith(`M:${id}:`))) this.removeWire(w.id, true);
    this.scene.remove(m.obj);
    for (const k of [...this.terms.keys()]) if (k.startsWith(`M:${id}:`)) this.terms.delete(k);
    this.modules = this.modules.filter((x) => x !== m);
    if (this.selected?.kind === 'mod' && this.selected.id === id) this.select(null);
    if (!silent) { this.emit('change'); }
  }
  clearAll() { this.stop(); for (const w of [...this.wires]) this.removeWire(w.id, true); for (const m of [...this.modules]) this.removeModule(m.id, true); this.emit('change'); }

  // ———————————————————————————— الأسلاك
  addWire(a, b, color, silent) {
    if (a === b) return null;
    if (this.wires.some((w) => (w.a === a && w.b === b) || (w.a === b && w.b === a))) { if (!silent) this.toast('هذا السلك موجود من قبل', 'info'); return null; }
    const count = (k) => this.wires.filter((w) => w.a === k || w.b === k).length;
    for (const k of [a, b]) if (count(k) >= 2) { if (!silent) this.toast(`${this.terms.get(k)?.label} فيه سلكين — ما يتسع لثالث`, 'warn'); return null; }
    const ra = this.terms.get(a)?.role, rb = this.terms.get(b)?.role;
    if (!color) color = isGnd(ra) || isGnd(rb) || ra === 'bat-' || rb === 'bat-' ? 'black' : ['vcc', 'power', 'bat+', 'vm'].includes(ra) || ['vcc', 'power', 'bat+', 'vm'].includes(rb) ? 'red' : SIG_COLORS[this.colorI++ % SIG_COLORS.length];
    const w = { id: 'w' + (++this.counter), a, b, color };
    this.wires.push(w); this.redrawWire(w);
    if (!silent) { this.hooks.sfx?.('pop'); this.emit('wire', w); this.emit('change'); }
    if (this.powered) this.dirty = true;
    return w;
  }
  redrawWire(w) {
    if (w.obj) { this.scene.remove(w.obj); w.obj.traverse((o) => o.geometry?.dispose?.()); }
    const A = this.terms.get(w.a)?.pos, B = this.terms.get(w.b)?.pos; if (!A || !B) return;
    w.obj = makeWire(A, B, w.color); w.obj.traverse((o) => { o.userData.wire = w.id; }); this.scene.add(w.obj);
  }
  removeWire(id, silent) {
    const w = this.wires.find((x) => x.id === id); if (!w) return;
    if (w.obj) this.scene.remove(w.obj);
    this.wires = this.wires.filter((x) => x !== w);
    if (this.selected?.kind === 'wire' && this.selected.id === id) this.select(null);
    if (!silent) { this.emit('change'); this.hooks.sfx?.('pop'); }
    if (this.powered) this.dirty = true;
  }
  cancelWire() { this.pending = null; this.pendRing.visible = false; this.preview.visible = false; }
  select(sel) {
    this.selected = sel;
    if (this.selBox) { this.scene.remove(this.selBox); this.selBox = null; }
    if (sel?.kind === 'mod') { const m = this.modules.find((x) => x.id === sel.id); if (m) { this.selBox = new THREE.BoxHelper(m.obj, 0xffd23f); this.scene.add(this.selBox); } }
    if (sel?.kind === 'wire') { const w = this.wires.find((x) => x.id === sel.id); if (w) { this.selBox = new THREE.BoxHelper(w.obj, 0xffd23f); this.scene.add(this.selBox); } }
    this.emit('select', sel);
  }
  deleteSelected() { const s = this.selected; if (!s) return; if (s.kind === 'wire') this.removeWire(s.id); else if (s.kind === 'mod') this.removeModule(s.id); this.select(null); }

  // ———————————————————————————— المؤشر
  toNdc(e) { const r = this.canvas.getBoundingClientRect(); this.ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1); return r; }
  nearestTerm(e) {
    const r = this.canvas.getBoundingClientRect();
    const mx = e.clientX - r.left, my = e.clientY - r.top; const v = new THREE.Vector3();
    let best = null, bd = e.pointerType === 'touch' ? 26 : 15;
    for (const t of this.terms.values()) {
      v.copy(t.pos).project(this.camera); if (v.z > 1) continue;
      const x = (v.x * 0.5 + 0.5) * r.width, y = (-v.y * 0.5 + 0.5) * r.height;
      const d = Math.hypot(x - mx, y - my);
      if (d < bd) { bd = d; best = t; }
    }
    return best;
  }
  hitObject(e) {
    this.toNdc(e); this.ray.setFromCamera(this.ndc, this.camera);
    const hits = this.ray.intersectObjects([...this.modules.map((m) => m.obj), ...this.wires.map((w) => w.obj).filter(Boolean), this.boardRoot].filter(Boolean), true);
    for (const h of hits) { const u = h.object.userData; if (u.wire) return { kind: 'wire', id: u.wire }; if (u.mod) return { kind: 'mod', id: u.mod, point: h.point }; if (u.part) return { kind: 'part', id: u.part, point: h.point }; }
    return null;
  }
  onDown(e) {
    this.down = { x: e.clientX, y: e.clientY, t: performance.now() };
    const term = this.nearestTerm(e);
    if (term) { this.down.term = term; return; }
    const hit = this.hitObject(e);
    this.down.hit = hit;
    if (hit?.kind === 'mod') {
      const m = this.modules.find((x) => x.id === hit.id);
      // زر الوحدة: ضغط مستمر
      if (m.type === 'button') { this.inputs.pressed[m.id] = true; this.dirty = true; this.down.press = m.id; this.hooks.sfx?.('click'); }
      this.down.dragMod = m; this.down.plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0); const p = new THREE.Vector3(); this.ray.ray.intersectPlane(this.down.plane, p); this.down.off = m.obj.position.clone().sub(p);
    }
    if (hit?.kind === 'part' && this.def?.id === 'microbit' && (hit.id === 'btnA' || hit.id === 'btnB')) { this.inputs.mb[hit.id === 'btnA' ? 'A' : 'B'] = true; this.down.mb = hit.id === 'btnA' ? 'A' : 'B'; this.hooks.sfx?.('click'); }
  }
  onMove(e) {
    const d = this.down;
    if (d?.dragMod && !d.press && Math.hypot(e.clientX - d.x, e.clientY - d.y) > 6) {
      this.controls.enabled = false; d.dragging = true;
      this.toNdc(e); this.ray.setFromCamera(this.ndc, this.camera); const p = new THREE.Vector3();
      if (this.ray.ray.intersectPlane(d.plane, p)) { p.add(d.off); p.y = 0; p.x = Math.max(-70, Math.min(70, p.x)); p.z = Math.max(-45, Math.min(48, p.z)); d.dragMod.obj.position.copy(p); this.syncModuleTerms(d.dragMod); if (this.selBox) this.selBox.update(); }
      return;
    }
    if (e.pointerType === 'touch' && !this.pending) return;
    const t = this.nearestTerm(e);
    if (t) {
      this.hover.visible = true; this.hover.position.copy(t.pos).add(new THREE.Vector3(0, 0.15, 0));
      this.canvas.style.cursor = 'crosshair';
      const r = this.canvas.getBoundingClientRect();
      this.tip.style.display = 'block'; this.tip.textContent = t.label + (this.wires.some((w) => w.a === t.key || w.b === t.key) ? ' • موصول' : '');
      this.tip.style.left = e.clientX - r.left + 'px'; this.tip.style.top = e.clientY - r.top + 'px';
    } else { this.hover.visible = false; this.tip.style.display = 'none'; this.canvas.style.cursor = 'grab'; }
    if (this.pending) {
      const a = this.terms.get(this.pending).pos; let b;
      if (t) b = t.pos; else { this.toNdc(e); this.ray.setFromCamera(this.ndc, this.camera); b = new THREE.Vector3(); this.ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), -a.y), b); }
      if (b) { this.preview.geometry.setFromPoints([a, b]); this.preview.computeLineDistances(); this.preview.visible = true; }
    }
  }
  onUp(e) {
    const d = this.down; this.down = null; this.controls.enabled = true;
    if (d?.press) { this.inputs.pressed[d.press] = false; this.dirty = true; }
    if (d?.mb) { this.inputs.mb[d.mb] = false; }
    if (!d) return;
    if (d.dragging) { this.emit('change'); return; }
    if (Math.hypot(e.clientX - d.x, e.clientY - d.y) > 7) return;
    if (d.term) return this.clickTerm(d.term);
    if (this.pending) { this.cancelWire(); return; }
    const hit = d.hit;
    if (hit?.kind === 'wire' || hit?.kind === 'mod') this.select({ kind: hit.kind, id: hit.id });
    else if (hit?.kind === 'part') { this.select(null); this.emit('part', hit.id); }
    else this.select(null);
  }
  clickTerm(t) {
    if (!this.pending) {
      this.pending = t.key; this.pendRing.visible = true; this.pendRing.position.copy(t.pos).add(new THREE.Vector3(0, 0.15, 0));
      this.hooks.sfx?.('click'); this.emit('pending', t);
      return;
    }
    if (this.pending === t.key) { this.cancelWire(); return; }
    const a = this.pending; this.cancelWire();
    this.addWire(a, t.key);
  }

  // ———————————————————————————— الشبكات
  nets() {
    const parent = new Map();
    const f = (x) => { if (!parent.has(x)) parent.set(x, x); while (parent.get(x) !== x) { parent.set(x, parent.get(parent.get(x))); x = parent.get(x); } return x; };
    const u = (a, b) => { const A = f(a), B = f(b); if (A !== B) parent.set(A, B); };
    for (const k of this.terms.keys()) f(k);
    for (const w of this.wires) u(w.a, w.b);
    // روابط داخلية في اللوحة
    const byName = new Map(); const byGpio = new Map();
    for (const [k, t] of this.terms) if (t.owner === 'board') {
      const p = t.pin;
      if (p.kind === 'gnd') u(k, '__GND');
      if (p.kind === 'power') u(k, '__PWR_' + p.name);
      if (p.kind === 'gpio') { const g = p.gpio; if (byGpio.has(g)) u(k, byGpio.get(g)); else byGpio.set(g, k); }
      if (p.name === 'RST' || p.name === 'RESET') u(k, '__RST');
      byName.set(p.name, k);
    }
    const groups = new Map();
    for (const k of this.terms.keys()) { const r = f(k); (groups.get(r) || groups.set(r, []).get(r)).push(k); }
    this.netOf = (k) => f(k);
    return groups;
  }
  netInfo(keys) {
    const info = { keys, gpios: [], supplies: [], gnd: false, batPlus: null, batMinus: false, mods: [], wired: false };
    for (const k of keys) {
      const t = this.terms.get(k); if (!t) continue;
      if (this.wires.some((w) => w.a === k || w.b === k)) info.wired = true;
      if (t.owner === 'board') {
        if (t.pin.kind === 'gpio') info.gpios.push(t.pin);
        else if (t.pin.kind === 'power') info.supplies.push({ v: t.pin.v, label: t.pin.label, key: k, board: true, maxI: t.pin.maxI, vin: t.pin.vin });
        else if (t.pin.kind === 'gnd') info.gnd = true;
        else info.other = t.pin;
      } else {
        info.mods.push({ m: t.mod, pin: t.pin, role: t.role, key: k });
        if (t.role === 'bat+') { info.supplies.push({ v: 6, label: 'البطارية (+)', key: k, battery: true }); info.batPlus = t.mod; }
        if (t.role === 'bat-') info.batMinus = true;
      }
    }
    // تكرار مصادر متطابقة (مثلاً 5V مرتين)
    const seen = new Set(); info.supplies = info.supplies.filter((s) => { const id = s.board ? 'b' + s.label : s.key; if (seen.has(id)) return false; seen.add(id); return true; });
    return info;
  }
  analyze() {
    const groups = this.nets();
    const byKey = new Map();
    const infos = [];
    for (const [root, keys] of groups) { const inf = this.netInfo(keys); inf.root = root; infos.push(inf); for (const k of keys) byKey.set(k, inf); }
    this.byKey = byKey; this.infos = infos;
    // مجالات الأرضي: أرضي اللوحة و سالب البطارية
    this.boardGnd = infos.find((i) => i.gnd) || null;
    this.batGnd = infos.find((i) => i.batMinus) || null;
    return { byKey, infos };
  }
  net(k) { return this.byKey?.get(k); }
  modNet(m, pin) { return this.net(`M:${m.id}:${pin}`); }
  // جهد تغذية الوحدة (أو null)
  supplyOf(m) {
    const spec = m.spec;
    const vccPin = Object.keys(spec.pins).find((p) => spec.pins[p] === 'vcc' || spec.pins[p] === 'vm');
    const gndPin = Object.keys(spec.pins).find((p) => spec.pins[p] === 'gnd');
    const vn = vccPin && this.modNet(m, vccPin), gn = gndPin && this.modNet(m, gndPin);
    const gndOk = gn && (gn.gnd || gn.batMinus);
    const sup = vn?.supplies?.[0];
    return { vccPin, gndPin, vn, gn, gndOk, v: sup && gndOk ? sup.v : 0, src: sup, commonWithBoard: gn?.gnd };
  }

  // ———————————————————————————— الفحص قبل التشغيل
  precheck() {
    this.analyze();
    const out = []; const add = (level, msg, keys = [], hint = '') => out.push({ level, msg, keys, hint });
    const logic = this.def.logic; const B = this.def;
    for (const n of this.infos) {
      if (!n.wired) continue;
      const nm = n.keys.map((k) => this.terms.get(k)?.label).filter(Boolean);
      // قصر
      if (n.supplies.length && (n.gnd || n.batMinus)) add('error', `⛔ قصر كهربائي! ${n.supplies.map((s) => s.label).join(' و ')} موصول مباشرة بالأرضي.`, n.keys, 'هذا يحرق المنظّم أو المنفذ. افصل السلك اللي يربط الموجب بالسالب.');
      const vs = [...new Set(n.supplies.map((s) => s.v))];
      if (vs.length > 1) add('error', `⛔ وصّلت مصدرين بجهدين مختلفين ببعض: ${n.supplies.map((s) => s.label).join(' + ')}.`, n.keys, 'كل مصدر يحاول يفرض جهده — تيار كبير يمر بينهم.');
      // منفذ GPIO
      for (const g of n.gpios) {
        const where = `${B.ar}: ${g.label}`;
        const hi = n.supplies.find((s) => s.v > logic + 0.4);
        if (hi && logic < 4) add('error', `⛔ ${ltr(hi.label)} داخل على المنفذ ${ltr(g.label)} — لوحة ${B.ar} تشتغل على 3.3V! لا تدخل 5V على لوحة 3.3V.`, n.keys, 'هذا يتلف المنفذ أو الشريحة كلها. استخدم 3V3 أو مقسّم جهد.');
        else if (n.supplies.length) add('warn', `⚠️ المنفذ ${ltr(g.label)} موصول مباشرة بمصدر ${n.supplies[0].label}. لو صار OUTPUT LOW راح يصير قصر.`, n.keys);
        if (n.gnd && !n.supplies.length) add('warn', `⚠️ المنفذ ${ltr(g.label)} موصول مباشرة بالأرضي. لو صار OUTPUT HIGH = قصر.`, n.keys);
        if (g.serial && B.family === 'avr') add('warn', `⚠️ ${ltr(g.label)} منفذ اتصال تسلسلي — يتعارض مع رفع الكود والشاشة التسلسلية.`, n.keys, 'استخدم منفذ من 2 وفوق.');
        if (g.strap) add('warn', `⚠️ ${ltr(g.label)} منفذ إقلاع (Strapping) — لو انسحب لمستوى غلط وقت التشغيل ممكن ما تقلع اللوحة.`, n.keys);
        if (g.flashPin) add('error', `⛔ ${ltr(g.label)} موصول بذاكرة الفلاش الداخلية — لا تستخدمه.`, n.keys);
      }
      if (n.gpios.length > 1 && new Set(n.gpios.map((g) => g.gpio)).size > 1) add('warn', `⚠️ منفذين من اللوحة موصولين ببعض (${n.gpios.map((g) => ltr(g.label)).join(' و ')}).`, n.keys);
      if (n.other && n.keys.length > 1) add('warn', `⚠️ ${ltr(n.other.label)} مو منفذ عام — ما يفيد توصيل وحدة عليه.`, n.keys);
      // وحدات على هذه الشبكة
      for (const mp of n.mods) {
        const m = mp.m; const role = mp.role;
        if (role === 'motor') {
          if (n.gpios.length || n.supplies.some((s) => s.board)) add('error', `⛔ المحرك موصول مباشرة بـ${n.gpios.length ? 'منفذ ' + ltr(n.gpios[0].label) : 'منفذ طاقة اللوحة'}. المحرك يسحب 150–250mA والمنفذ يتحمل ~20mA!`, n.keys, 'وصّل المحرك على OUT1/OUT2 في درايفر L298N، والدرايفر ياخذ الأوامر من اللوحة.');
        }
        if ((role === 'out' || role === 'aout' || role === 'dout') && n.gpios.length) {
          const sup = this.supplyOf(m);
          const v = role === 'dout' ? this.dividerOut(m) : sup.v;
          if (v > logic + 0.4 && logic < 4) add('error', `⛔ إشارة ${ltr(v.toFixed(1) + 'V')} من «${m.spec.name}» تدخل منفذ ${ltr(n.gpios[0].label)} في لوحة 3.3V!`, n.keys, m.type === 'hcsr04' ? 'HC-SR04 لازم يتغذى 5V، فخرج ECHO يطلع 5V. حط «مقسّم جهد 5V→3.3V» بين ECHO والمنفذ.' : `غذّ «${m.spec.name}» من 3V3 بدل 5V.`);
          if (role === 'aout' && n.gpios.every((g) => !g.adc)) add(B.id === 'pi4' ? 'error' : 'warn', B.id === 'pi4' ? `⛔ الراسبيري باي ما يقرأ تناظري — «${m.spec.name}» يحتاج محوّل ADC مثل MCP3008.` : `⚠️ «${m.spec.name}» تناظري لكن ${ltr(n.gpios[0].label)} ما يقرأ تناظري. اختر منفذ ADC.`, n.keys);
        }
        if (role === 'in' && n.gpios.some((g) => g.inputOnly)) add('error', `⛔ ${ltr(n.gpios.find((g) => g.inputOnly).label)} إدخال فقط (Input only) — ما يقدر يشغّل «${m.spec.name}».`, n.keys, 'استخدم منفذ ثاني مثل 23 أو 25.');
        if ((role === 'in') && n.gpios.some((g) => g.analogOnly)) add('error', `⛔ ${ltr(n.gpios[0].label)} منفذ تناظري فقط — ما يطلع إشارة.`, n.keys);
      }
    }
    // كل وحدة
    for (const m of this.modules) {
      const spec = m.spec; const s = this.supplyOf(m);
      const connected = Object.keys(spec.pins).some((p) => this.modNet(m, p)?.wired);
      if (!connected) { add('warn', `⚠️ «${spec.name}» موجود على الطاولة بس ما فيه ولا سلك.`, []); continue; }
      if (s.vccPin) {
        if (!s.vn?.wired) add('error', `⛔ «${spec.name}»: الطرف ${s.vccPin} غير موصول — الوحدة بدون كهرباء.`, [`M:${m.id}:${s.vccPin}`]);
        else if (!s.vn.supplies.length) add('error', `⛔ «${spec.name}»: ${s.vccPin} موصول بس مو على مصدر طاقة (5V أو 3V3 أو بطارية).`, [`M:${m.id}:${s.vccPin}`]);
      }
      if (s.gndPin) {
        if (!s.gn?.wired) add('error', `⛔ «${spec.name}»: GND غير موصول — بدون أرضي ما تكتمل الدائرة.`, [`M:${m.id}:${s.gndPin}`]);
        else if (!s.gndOk) add('error', `⛔ «${spec.name}»: GND موصول بس مو على أرضي.`, [`M:${m.id}:${s.gndPin}`]);
      }
      if (spec.vcc && s.v) {
        if (s.v > spec.vcc[1] + 0.2) add('error', `⛔ «${spec.name}» يتحمل حتى ${spec.vcc[1]}V وأنت معطيه ${s.v}V.`, [`M:${m.id}:${s.vccPin}`]);
        else if (s.v < spec.vcc[0] - 0.05) add('warn', `⚠️ «${spec.name}» يحتاج ${spec.vcc[0]}–${spec.vcc[1]}V وهو على ${s.v}V — ${m.type === 'servo' ? 'راح يرجف أو ما يتحرك' : m.type === 'lcd' ? 'الشاشة راح تكون باهتة/ما تظهر' : 'غالباً ما راح يشتغل'}.`, [`M:${m.id}:${s.vccPin}`], m.type === 'pir' || m.type === 'hcsr04' || m.type === 'servo' || m.type === 'lcd' ? `وصّل VCC على ${B.id === 'pico' ? 'VBUS' : B.id === 'microbit' ? 'مصدر خارجي' : B.id === 'esp32' || B.id === 'esp8266' ? 'VIN' : '5V'}.` : '');
      }
      if (s.src?.maxI && (m.spec.current || 0) > s.src.maxI * 0.8) add('warn', `⚠️ «${spec.name}» يسحب تيار أكبر من قدرة ${s.src.label}.`, [`M:${m.id}:${s.vccPin}`]);
      // إشارات غير موصولة
      for (const [p, role] of Object.entries(spec.pins)) {
        if (['in', 'out', 'aout', 'out33', 'sda', 'scl', 'din', 'dout'].includes(role) && !(spec.optional || []).includes(p) && !this.modNet(m, p)?.wired) add('warn', `⚠️ «${spec.name}»: الطرف ${p} غير موصول.`, [`M:${m.id}:${p}`]);
        if (['in', 'sda', 'scl'].includes(role) && this.modNet(m, p)?.wired && s.gn && s.gn.batMinus && !s.gn.gnd) add('error', `⛔ «${spec.name}» ياخذ إشارات من اللوحة بس أرضيه مو مشترك معها.`, [`M:${m.id}:${s.gndPin}`], 'وصّل GND الوحدة بـGND اللوحة (أرضي مشترك).');
      }
      if (m.type === 'l298n') {
        const vm = this.modNet(m, '12V');
        if (!vm?.wired) add('error', '⛔ L298N: طرف 12V فاضي — المحرك يحتاج مصدر طاقة (البطارية).', [`M:${m.id}:12V`]);
        else if (vm.supplies.some((x) => x.board)) add('warn', '⚠️ L298N متغذي من اللوحة: يشتغل بس ضعيف (الدرايفر يسقط ~2V)، وممكن يعيد تشغيل اللوحة. الأفضل بطارية.', [`M:${m.id}:12V`]);
        const gn = this.modNet(m, 'GND');
        if (gn?.wired && vm?.supplies.some((x) => x.battery) && !gn.batMinus) add('error', '⛔ L298N: سالب البطارية مو موصول بـGND الدرايفر.', [`M:${m.id}:GND`]);
        if (gn?.wired && !gn.gnd && ['IN1', 'IN2', 'ENA'].some((p) => this.modNet(m, p)?.gpios.length)) add('error', '⛔ L298N: لازم GND الدرايفر يتوصل بـGND اللوحة (أرضي مشترك)، وإلا الأوامر ما توصل صح.', [`M:${m.id}:GND`]);
      }
      if (m.type === 'motor') {
        const a = this.modNet(m, 'M+'), b = this.modNet(m, 'M-');
        if (a?.wired && b?.wired && !(a.mods.some((x) => x.role === 'mout') && b.mods.some((x) => x.role === 'mout'))) add('warn', '⚠️ المحرك مو موصول على مخرجي الدرايفر (OUT1/OUT2).', []);
      }
      if (m.type === 'lcd') {
        for (const [pin, flag] of [['SDA', 'sda'], ['SCL', 'scl']]) { const n = this.modNet(m, pin); if (n?.gpios.length && !n.gpios.some((g) => g[flag])) add('warn', `⚠️ الشاشة: ${pin} لازم يروح على منفذ ${pin} في اللوحة (${this.i2cHint(flag)}).`, [`M:${m.id}:${pin}`]); }
      }
    }
    if (!this.wires.length) add('info', 'ℹ️ ما فيه أسلاك بعد — اختر منفذ ثم منفذ ثاني حتى تمد سلك.', []);
    const errors = out.filter((x) => x.level === 'error').length, warns = out.filter((x) => x.level === 'warn').length;
    if (!errors && !warns && this.wires.length) add('ok', '✅ كل التوصيلات سليمة — جاهز للتشغيل!', []);
    // إزالة التكرار
    const seen = new Set(); const res = out.filter((x) => (seen.has(x.msg) ? false : seen.add(x.msg)));
    this.lastCheck = { items: res, errors, warns };
    return this.lastCheck;
  }
  i2cHint(flag) { const p = this.board.pins.filter((x) => x[flag] && !x.alias).map((x) => x.name); const pref = { uno: { sda: 'A4', scl: 'A5' }, nano: { sda: 'A4', scl: 'A5' }, mega: { sda: 'D20', scl: 'D21' }, esp32: { sda: 'D21', scl: 'D22' }, esp8266: { sda: 'D2', scl: 'D1' }, pico: { sda: 'GP4', scl: 'GP5' }, microbit: { sda: 'P20', scl: 'P19' }, pi4: { sda: 'GPIO2', scl: 'GPIO3' } }[this.def.id]; return pref?.[flag] || p[0]; }
  dividerOut(m) { const n = this.modNet(m, 'IN'); const v = n ? this.netVoltage(n, new Set([m.id])) : null; return v == null ? 0 : v * (2 / 3); }

  // ———————————————————————————— المحاكاة
  pinState(g) {
    const rt = this.rt; if (!rt || !this.powered) return null;
    const p = rt.pins?.[g]; if (!p) return null;
    const out = p.mode === 'OUTPUT' || p.mode === 'OUT';
    return { out, value: p.value, duty: p.duty, tone: p.tone, servo: p.servo, mode: p.mode, pull: p.pull };
  }
  // جهد شبكة (أو null = عائمة)
  netVoltage(n, visiting = new Set()) {
    if (!n || !this.powered) return null;
    if (n.supplies.length) return n.supplies[0].v;
    if (n.gnd || n.batMinus) return 0;
    for (const g of n.gpios) { const s = this.pinState(g.gpio); if (s?.out) return s.value ? this.def.logic : 0; }
    for (const mp of n.mods) {
      const m = mp.m; if (visiting.has(m.id)) continue;
      const sup = this.supplyOf(m); const v = sup.v; const powered = v > 0 && (!m.spec.vcc || v >= m.spec.vcc[0] - 0.05);
      switch (mp.role) {
        case 'out': if (m.type === 'button' && sup.gndOk && v) return this.inputs.pressed[m.id] ? v : 0; if (m.type === 'hcsr04') return powered ? 0 : null; break;
        case 'out33': if (powered) return this.inputs.motion?.[m.id] ? 3.3 : 0; break;
        case 'aout': if (v && sup.gndOk) { if (m.type === 'pot') return (m.props.pos ?? 0.5) * v; if (m.type === 'ldr') return v * (0.08 + 0.84 * (1 - (m.props.light ?? 0.6))); if (m.type === 'tmp36') return Math.min(v, 0.5 + 0.01 * (m.props.temp ?? 25)); } break;
        case 'dout': { const s2 = new Set(visiting); s2.add(m.id); const nin = this.modNet(m, 'IN'); const vi = nin ? this.netVoltage(nin, s2) : null; if (vi != null && sup.gndOk) return vi * (2 / 3); break; }
        case 'out5': if (powered) return 5; break;
      }
    }
    return null;
  }
  readGpio(g, pull) {
    this.ensure();
    const pin = this.board.pins.find((p) => p.kind === 'gpio' && p.gpio === g);
    const n = pin ? this.net('B:' + pin.id) : null;
    const v = n ? this.netVoltage(n) : null;
    if (v != null) return { v, floating: false };
    const st = this.rt?.pins?.[g];
    const pl = pull || st?.pull || (st?.mode === 'INPUT_PULLUP' ? 'UP' : st?.mode === 'INPUT_PULLDOWN' ? 'DOWN' : 'OFF');
    if (pl === 'UP') return { v: this.def.logic, floating: false };
    if (pl === 'DOWN') return { v: 0, floating: false };
    return { v: 0, floating: true };
  }
  drive(n) {
    if (!n || !this.powered) return null;
    for (const g of n.gpios) { const s = this.pinState(g.gpio); if (s?.out) return { v: s.value ? this.def.logic : 0, duty: s.duty, tone: s.tone, servo: s.servo, pin: g }; }
    if (n.supplies.length) return { v: n.supplies[0].v, duty: null };
    if (n.gnd) return { v: 0 };
    const v = this.netVoltage(n);
    return v == null ? null : { v };
  }
  ensure() { if (!this.byKey || this.dirtyNets) { this.analyze(); this.dirtyNets = false; } }
  updateModules(dt) {
    this.ensure();
    let buzz = null;
    for (const m of this.modules) {
      const sup = this.supplyOf(m); const P = this.powered;
      const st = { on: false };
      switch (m.type) {
        case 'led': case 'buzzer': {
          const d = this.drive(this.modNet(m, 'S')); const gn = this.modNet(m, '-');
          const ok = P && d && d.v > 1.6 && gn && (gn.gnd || gn.batMinus);
          st.on = !!ok; st.b = ok ? (d.duty ?? 1) : 0;
          if (m.type === 'buzzer' && ok) buzz = { freq: d.tone || 2300, level: d.duty ?? 1 };
          m.blinks = (m.blinks || 0) + (st.on !== m.prevOn ? 1 : 0); m.prevOn = st.on;
          break;
        }
        case 'servo': { st.on = P && sup.v >= 4; const d = this.drive(this.modNet(m, 'SIG')); st.angle = d?.servo ?? null; if (st.on && st.angle != null) { m.moved = Math.max(m.moved || 0, Math.abs(st.angle - (m.firstAngle ??= st.angle))); } break; }
        case 'button': st.pressed = !!this.inputs.pressed[m.id]; break;
        case 'pot': st.pos = m.props.pos ?? 0.5; break;
        case 'pir': st.on = P && sup.v >= 4.4; st.motion = !!this.inputs.motion?.[m.id]; break;
        case 'lcd': {
          st.on = P && sup.v >= 3; st.backlight = this.lcdState.backlight;
          st.ok = st.on && sup.v >= 4.4 && this.lcdState.init && this.lcdWiringOk(m);
          st.lines = this.lcdState.lines;
          break;
        }
        case 'l298n': {
          const vm = this.modNet(m, '12V'); const vmV = vm?.supplies?.[0]?.v || 0; const gn = this.modNet(m, 'GND');
          st.on = P && vmV > 0 && gn && (gn.gnd || gn.batMinus);
          const lv = (p) => { const d = this.drive(this.modNet(m, p)); return d ? d.v > 1.5 : false; };
          const en = (p) => { const n = this.modNet(m, p); if (!n?.wired) return 1; const d = this.drive(n); return d ? (d.v > 1.5 ? d.duty ?? 1 : 0) : 0; };
          const k = Math.max(0, Math.min(1, (vmV - 2) / 4.2));
          const common = gn?.gnd;
          const ch = (a, b, e) => { if (!st.on || !common) return 0; const A = lv(a), B = lv(b); return (A && !B ? 1 : !A && B ? -1 : 0) * en(e) * k; };
          m.out = { A: ch('IN1', 'IN2', 'ENA'), B: ch('IN3', 'IN4', 'ENB') };
          break;
        }
        case 'motor': {
          const a = this.modNet(m, 'M+'), b = this.modNet(m, 'M-'); let sp = 0;
          const drv = this.modules.find((x) => x.type === 'l298n' && a && b && a.mods.some((q) => q.m === x && (q.pin === 'OUT1' || q.pin === 'OUT3')) && b.mods.some((q) => q.m === x && (q.pin === 'OUT2' || q.pin === 'OUT4')));
          const drvR = this.modules.find((x) => x.type === 'l298n' && a && b && a.mods.some((q) => q.m === x && (q.pin === 'OUT2' || q.pin === 'OUT4')) && b.mods.some((q) => q.m === x && (q.pin === 'OUT1' || q.pin === 'OUT3')));
          if (drv?.out) sp = a.mods.some((q) => q.m === drv && q.pin === 'OUT1') ? drv.out.A : drv.out.B;
          else if (drvR?.out) sp = -(a.mods.some((q) => q.m === drvR && q.pin === 'OUT2') ? drvR.out.A : drvR.out.B);
          st.speed = sp;
          if (sp > 0.1) m.fwd = true; if (sp < -0.1) m.back = true;
          break;
        }
      }
      m.state = st;
      m.obj.userData.update?.(st, dt);
    }
    // ضوء اللوحة المدمج
    const bl = BUILTIN[this.def.id];
    if (bl) { const s = this.pinState(bl.gpio); let b = s?.out ? (s.value ? s.duty ?? 1 : 0) : 0; if (bl.activeLow && s?.out) b = s.value ? 0 : 1; this.board.setLed(bl.part, this.powered ? b : 0); if (this.powered) { const on = b > 0.5; if (on !== this._blPrev) { this.builtinToggles = (this.builtinToggles || 0) + 1; this._blPrev = on; } } }
    this.hooks.buzz?.(buzz);
  }
  lcdWiringOk(m) {
    const sda = this.modNet(m, 'SDA'), scl = this.modNet(m, 'SCL');
    const want = this.rt?.i2cBus || (this.rt?.i2c && this.rt.i2c.sda != null ? this.rt.i2c : null);
    const has = (n, flag, g) => n?.gpios.some((p) => (g != null ? p.gpio === g : p[flag]));
    return has(sda, 'sda', want?.sda) && has(scl, 'scl', want?.scl);
  }
  lcdOp(o) {
    const L = this.lcdState;
    if (o.op === 'init') { L.init = true; L.lines = ['', '']; L.cur = [0, 0]; const m = this.modules.find((x) => x.type === 'lcd'); if (!m) this.toast('الكود يستخدم شاشة LCD بس ما فيه شاشة على الطاولة', 'warn'); else if (!this.lcdWiringOk(m) && !this._lcdWarn) { this._lcdWarn = true; this.toast(`الشاشة ما ردّت على I2C — تأكد: SDA ← ${this.i2cHint('sda')} و SCL ← ${this.i2cHint('scl')}`, 'warn'); } }
    if (o.op === 'clear') { L.lines = ['', '']; L.cur = [0, 0]; }
    if (o.op === 'cursor') L.cur = [Math.max(0, Math.min(15, o.c | 0)), Math.max(0, Math.min(1, o.r | 0))];
    if (o.op === 'backlight') L.backlight = !!o.on;
    if (o.op === 'print') { const [c, r] = L.cur; const line = (L.lines[r] || '').padEnd(16, ' '); const t = String(o.text); L.lines[r] = (line.slice(0, c) + t + line.slice(c + t.length)).slice(0, 16); L.cur = [Math.min(16, c + t.length), r]; }
    L.lines = [...L.lines];
  }
  async pulseIn(p, level, timeout) {
    this.ensure();
    const pin = this.board.pins.find((x) => x.kind === 'gpio' && x.gpio === p);
    const n = pin && this.net('B:' + pin.id);
    const us = this.echoFor(n);
    const ms = us ? Math.max(1, us / 1000) : Math.min(60, timeout / 1000);
    await new Promise((r) => setTimeout(r, ms));
    return us || 0;
  }
  echoFor(n) {
    if (!n) return 0;
    // ECHO مباشر أو عبر المقسّم
    let m = n.mods.find((x) => x.m.type === 'hcsr04' && x.pin === 'ECHO')?.m;
    if (!m) { const dv = n.mods.find((x) => x.m.type === 'divider' && x.pin === 'OUT')?.m; const nin = dv && this.modNet(dv, 'IN'); m = nin?.mods.find((x) => x.m.type === 'hcsr04' && x.pin === 'ECHO')?.m; }
    if (!m) return 0;
    const sup = this.supplyOf(m); if (sup.v < 4.4 || !sup.gndOk) return 0;
    const trig = this.modNet(m, 'TRIG'); if (!trig?.gpios.some((g) => this.pinState(g.gpio)?.out)) return 0;
    const cm = (m.props.dist ?? 30) * (1 + (Math.random() - 0.5) * 0.01);
    m.pinged = true;
    return Math.round(cm * 58.3);
  }

  // ———————————————————————————— التشغيل
  makeRuntime() {
    const self = this; const id = this.def.id;
    const common = { onPins: () => { self.dirtyDrive = true; }, onError: (e) => self.hooks.onError?.(e), onState: (r, fin) => self.hooks.onState?.(r, fin), warn: (m) => self.toast(m, 'warn') };
    if (this.def.lang === 'arduino') {
      return new ArduinoRuntime({ ...common, readPin: (p) => self.readGpio(p), serial: (t) => self.hooks.onSerial?.(t), lcd: (o) => self.lcdOp(o), pulseIn: (p, l, t) => self.pulseIn(p, l, t) }, PROFILES[id]);
    }
    if (this.def.lang === 'python') {
      return new PiRuntime({ ...common, onError: (m) => self.hooks.onError?.({ type: 'runtime', message: m }), readPin: (b) => self.readGpio(b), out: (t) => self.hooks.onSerial?.(t), onLoading: (m) => self.hooks.onLoading?.(m), distance: (echo) => { self.ensure(); const pin = self.board.pins.find((x) => x.gpio === echo); const us = self.echoFor(pin && self.net('B:' + pin.id)); return us ? us / 58.3 / 100 : 1.0; } });
    }
    return new MicroPyRuntime({
      ...common, onError: (m) => self.hooks.onError?.({ type: 'runtime', message: m }), readPin: (g, pull) => self.readGpio(g, pull === 'OFF' ? null : pull), out: (t) => self.hooks.onSerial?.(t), onLoading: (m) => self.hooks.onLoading?.(m),
      matrix: (px) => self.board.setMatrix(px), button: (n) => (self.inputs.mb[n] ? 1 : 0), lcd: (o) => self.lcdOp(o), pulseIn: (p, l, t) => self.pulseIn(p, l, t), tone: (f, d) => { self.hooks.buzz?.(f ? { freq: f, level: 1 } : null); if (f && d > 0) setTimeout(() => self.hooks.buzz?.(null), d); },
      light: () => 0.5, temperature: () => 24, i2cScan: () => { const m = self.modules.find((x) => x.type === 'lcd'); return m && self.lcdWiringOk(m) && self.supplyOf(m).v > 4 ? [0x27] : []; },
    }, this.def.lang === 'microbit' ? 'microbit' : 'pico');
  }
  powerOn() { this.powered = true; this.board.setPower(true); this.dirtyNets = true; this.emit('power', true); }
  async run(code) {
    this.stop(false);
    this.powerOn();
    this.lcdState = { init: false, backlight: true, lines: ['', ''], cur: [0, 0] }; this._lcdWarn = false;
    for (const m of this.modules) { m.blinks = 0; m.fwd = m.back = false; m.moved = 0; m.firstAngle = undefined; m.pinged = false; }
    this.builtinToggles = 0;
    if (!this.rt || this.rt._board !== this.def.id) { this.rt = this.makeRuntime(); this.rt._board = this.def.id; }
    this.runStart = performance.now();
    const ok = await this.rt.start(code);
    if (ok === false) this.stop();
    return ok;
  }
  stop(emit = true) {
    try { this.rt?.stop(); } catch {}
    if (this.powered) { this.powered = false; this.board?.setPower(false); this.board?.setMatrix?.(null); this.hooks.buzz?.(null); if (emit) this.emit('power', false); }
    for (const m of this.modules) { m.state = { on: false }; m.obj.userData.update?.({ on: false, pos: m.props.pos ?? 0.5, speed: 0 }, 0.016); }
  }
  setInput(m, k, v) { m.props[k] = v; this.dirtyDrive = true; this.emit('input', m); }
  setMotion(m, on) { (this.inputs.motion ||= {})[m.id] = on; this.dirtyDrive = true; }

  // ———————————————————————————— الأشباح (أرني)
  ghostWire(a, b) {
    this.clearGhost();
    const A = this.terms.get(a)?.pos, B = this.terms.get(b)?.pos; if (!A || !B) return;
    const w = makeWire(A, B, 'yellow');
    w.traverse((o) => { if (o.material) { o.material = o.material.clone(); o.material.transparent = true; o.material.opacity = 0.45; o.material.depthWrite = false; if (o.material.emissive) { o.material.emissive.set(0xffd23f); o.material.emissiveIntensity = 0.5; } } });
    this.ghosts.add(w);
    for (const p of [A, B]) { const r = this.hover.clone(); r.material = new THREE.MeshBasicMaterial({ color: 0xffd23f, depthTest: false }); r.position.copy(p).add(new THREE.Vector3(0, 0.2, 0)); r.scale.setScalar(1.4); this.ghosts.add(r); }
    this.focus([a, b]);
  }
  clearGhost() { while (this.ghosts.children.length) this.ghosts.remove(this.ghosts.children[0]); }
  connected(a, b) { this.analyze(); return this.netOf?.(a) === this.netOf?.(b) && this.terms.has(a) && this.terms.has(b); }

  // ———————————————————————————— وصف للمساعد الذكي
  describe() {
    this.analyze();
    const L = [`اللوحة: ${this.def.name} (منطق ${this.def.logic}V)`];
    L.push('الوحدات: ' + (this.modules.map((m) => `${m.id}=${m.spec.name}${m.type === 'pot' ? ` (المقبض ${Math.round((m.props.pos ?? 0.5) * 100)}%)` : ''}`).join('، ') || 'لا شيء'));
    L.push('الأسلاك:');
    for (const w of this.wires) L.push(`- ${this.terms.get(w.a)?.label} ↔ ${this.terms.get(w.b)?.label}`);
    if (this.lastCheck) L.push('نتيجة الفحص قبل التشغيل:\n' + this.lastCheck.items.map((x) => '  ' + x.msg).join('\n'));
    L.push(`الحالة: ${this.powered ? 'يعمل' : 'مطفأ'}`);
    return L.join('\n');
  }
  serialize() { return { board: this.def.id, modules: this.modules.map((m) => ({ id: m.id, type: m.type, props: m.props, pos: [m.obj.position.x, m.obj.position.z] })), wires: this.wires.map((w) => ({ a: w.a, b: w.b, color: w.color })) }; }
  load(d) {
    this.clearAll();
    for (const m of d.modules || []) this.addModule(m.type, { ...m.props }, new THREE.Vector3(m.pos[0], 0, m.pos[1]), m.id);
    const ids = this.modules.map((m) => +m.id.replace(/\D/g, '')).filter(Boolean); this.counter = Math.max(this.counter, ...ids, 0);
    for (const w of d.wires || []) if (this.terms.has(w.a) && this.terms.has(w.b)) this.addWire(w.a, w.b, w.color, true);
    this.emit('change');
  }

  // ———————————————————————————— الحلقة
  resize() { const r = this.wrap.getBoundingClientRect(); if (!r.width) return; this.renderer.setSize(r.width, r.height, false); this.camera.aspect = r.width / r.height; this.camera.fov = r.width < 600 ? 46 : 38; this.camera.updateProjectionMatrix(); }
  loop(now) {
    requestAnimationFrame(this.loop);
    if (!this.def) return;
    const dt = Math.min(0.05, (now - (this._last || now)) / 1000); this._last = now; this.t += dt;
    // المحاكاة تستمر حتى لو الطاولة خارج الشاشة؛ الرسم فقط يتوقف
    if (!this.visible || document.hidden) { this.dirtyNets = this.dirtyNets || this._wc !== this.wires.length + ':' + this.modules.length; this._wc = this.wires.length + ':' + this.modules.length; if (this.powered) this.updateModules(dt); return; }
    if (this.tween) { this.tween.k = Math.min(1, this.tween.k + dt / 0.8); const k = 1 - Math.pow(1 - this.tween.k, 3); this.camera.position.lerpVectors(this.tween.p0, this.tween.p1, k); this.controls.target.lerpVectors(this.tween.t0, this.tween.t1, k); if (this.tween.k >= 1) this.tween = null; }
    this.dirtyNets = this.dirtyNets || this._wc !== this.wires.length + ':' + this.modules.length; this._wc = this.wires.length + ':' + this.modules.length;
    this.updateModules(dt);
    if (this.pending) { const s = 1 + 0.25 * Math.sin(this.t * 8); this.pendRing.scale.setScalar(s); }
    this.ghosts.children.forEach((g, i) => { if (g.isMesh) g.scale.setScalar(1.3 + 0.3 * Math.sin(this.t * 6 + i)); });
    if (this.selBox) this.selBox.update();
    this.controls.update();
    this.renderer.render(this.scene, this.camera);
  }
}
