// ومضة — المختبر: الطاولة، المكونات، التوصيل، والمحاكاة الحية
import * as THREE from 'three';
const _FLOW_M = new THREE.Matrix4();
/** تحرير موارد قطعة محذوفة: الهندسة + الأنسجة المرسومة خصيصاً لها (ألوان المقاومة، النصوص…) */
function disposeObj(o) {
  o.traverse((x) => {
    x.geometry?.dispose?.();
    for (const m of [].concat(x.material || [])) for (const k of ['map', 'emissiveMap', 'alphaMap']) if (m[k]?.isCanvasTexture && !m[k].userData?.shared) m[k].dispose();
  });
}
import {
  makeBench, makeBreadboard, makeBattery, makeResistor, makeLED, makeButton, makeBuzzer,
  makePot, makeLDR, makeWire, BB, BAT, WIRE_COLORS, glowTexture,
} from './models.js';
import { makeLabArduino, makeLabPi, LAB_ARD_DIGITAL, LAB_ARD_POWER } from './boards/labBoards.js';
import { simulate, LED_COLORS, formatI, formatOhms, COMP_NAMES, ltr } from './sim.js';
import { PI_HEADER } from './pi.js';
import { makeMultimeter, makeTray, makeCutters, makeUsbCable, ghostify, ghostPulse, textSprite, TRAY } from './props.js';

import { LAB_MODULES, isModule, freeSlot, buildLabModule, lcdReducer } from './labModules.js';
const PREFIX = { resistor: 'R', led: 'LED', button: 'SW', buzzer: 'BZ', pot: 'POT', ldr: 'LDR', wire: 'W', ...Object.fromEntries(Object.entries(LAB_MODULES).map(([k, v]) => [k, v.prefix])) };
const MAX_SPAN = { resistor: 9, led: 4.2, button: 4.2, buzzer: 5.2, ldr: 4.2 };
const WIRE_CYCLE = ['red', 'black', 'yellow', 'green', 'blue', 'orange', 'white', 'purple'];
export const ARD_POS = new THREE.Vector3(-38, 0, -1);
export const PI_POS = new THREE.Vector3(40, 0, -1);
export const BAT_POS = new THREE.Vector3(-41, BAT.D / 2, 22);
export const DMM_POS = new THREE.Vector3(46, 0, 30);
export const TRAY_POS = new THREE.Vector3(0, 0, 34);
const FREE_TRAY = [
  { type: 'resistor', props: { ohms: 220 } }, { type: 'led', props: { color: 'red' } }, { type: 'button', props: {} },
  { type: 'buzzer', props: {} }, { type: 'pot', props: {} }, { type: 'ldr', props: {} },
];

export class Lab {
  constructor(app) {
    this.app = app;
    this.scene = app.scene;
    this.root = new THREE.Group();
    this.scene.add(this.root);
    this.terminals = new Map();
    this.components = [];
    this.objects = new Map();
    this.occupied = new Map();
    this.counters = {};
    this.tool = 'select';
    this.pending = [];
    this.defaults = { ohms: 220, color: 'red', wireColor: 0 };
    this.battery = { v: 9 };
    this.light = 0.6;
    this.showFlow = true;
    this.result = null;
    this.dirty = true;
    this.history = [];
    this.future = [];
    this.warnKeys = new Set();
    this.events = [];
    this.flow = new Map();
    this.meter = { red: null, black: null };
    this.listeners = {};
    this.build();
  }
  on(ev, fn) { (this.listeners[ev] ||= []).push(fn); }
  emit(ev, ...a) { (this.listeners[ev] || []).forEach((f) => f(...a)); }

  // ——————————————————————————— البناء
  build() {
    this.root.add(makeBench());
    this.bb = makeBreadboard(); this.root.add(this.bb);
    this.ard = makeLabArduino(); this.ard.position.copy(ARD_POS); this.root.add(this.ard);
    this.pi = makeLabPi(); this.pi.position.copy(PI_POS); this.root.add(this.pi);
    this.bat = makeBattery(); this.bat.rotation.x = -Math.PI / 2;
    this.batHolder = new THREE.Group(); this.batHolder.add(this.bat); this.batHolder.rotation.y = -Math.PI / 2; this.batHolder.position.copy(BAT_POS); this.root.add(this.batHolder);
    this.dmm = makeMultimeter(); this.dmm.position.copy(DMM_POS); this.dmm.rotation.y = -0.12; this.root.add(this.dmm);
    this.tray = makeTray(); this.tray.position.copy(TRAY_POS); this.root.add(this.tray);
    this.trayItems = new THREE.Group(); this.root.add(this.trayItems);
    const cut = makeCutters(); cut.position.set(-60, 0, 36); cut.rotation.y = 0.7; this.root.add(cut);
    const usbP = [[-55.4, 4.0, -6.0], [-60.2, 4.0, -6.0], [-63.5, 3.0, -6.4], [-67, 0.9, -9], [-74, 0.8, -16], [-84, -0.5, -22], [-104, -1, -26]].map((a) => new THREE.Vector3(...a));
    this.root.add(makeUsbCable(usbP));
    this.root.updateMatrixWorld(true);

    const T = (id, net, pos, owner, label) => this.terminals.set(id, { id, net, pos, owner, label });
    for (let c = 1; c <= BB.cols; c++) {
      for (const r of BB.rowsTop) T(`bb:${r}${c}`, `bb:T${c}`, new THREE.Vector3(BB.colX(c), BB.H, BB.rowZ[r]), 'bb', `${r}${c}`);
      for (const r of BB.rowsBot) T(`bb:${r}${c}`, `bb:B${c}`, new THREE.Vector3(BB.colX(c), BB.H, BB.rowZ[r]), 'bb', `${r}${c}`);
    }
    const railName = { tn: 'خط السالب العلوي (−)', tp: 'خط الموجب العلوي (+)', bp: 'خط الموجب السفلي (+)', bn: 'خط السالب السفلي (−)' };
    for (const p of BB.railPositions()) for (const k in BB.rails) T(`bb:${k}${p}`, `bb:${k.toUpperCase()}`, new THREE.Vector3(BB.railX(p), BB.H, BB.rails[k]), 'bb', railName[k]);

    const ardNet = (k) => (/^GND/.test(k) ? 'ard:GND' : k === 'SDA' ? 'ard:A4' : k === 'SCL' ? 'ard:A5' : k === 'IOREF' ? 'ard:5V' : 'ard:' + k);
    const ardLabel = (k) => (/^GND/.test(k) ? 'GND' : k === 'SDA' ? 'SDA (A4)' : k === 'SCL' ? 'SCL (A5)' : k);
    this.root.updateMatrixWorld(true);
    for (const k of [...LAB_ARD_DIGITAL, ...LAB_ARD_POWER]) T('ard:' + k, ardNet(k), this.ard.localToWorld(this.ard.userData.pin(k)), 'ard', 'أردوينو ' + ardLabel(k));
    for (let n = 1; n <= 40; n++) {
      const name = PI_HEADER[n - 1];
      T('pi:' + n, 'pi:' + name, this.pi.localToWorld(this.pi.userData.pin(n)), 'pi', `راسبيري: دبوس ${n} — ${name}`);
    }
    T('bat:+', 'bat:+', this.bat.localToWorld(new THREE.Vector3(BAT.plusX, BAT.H + 1.0, 0)), 'bat', 'البطارية (+)');
    T('bat:-', 'bat:-', this.bat.localToWorld(new THREE.Vector3(BAT.minusX, BAT.H + 1.0, 0)), 'bat', 'البطارية (−)');
    this.termList = [...this.terminals.values()];
    this.piGpioNets = [];
    PI_HEADER.forEach((n) => { if (/^GPIO/.test(n)) this.piGpioNets.push(['pi:' + n, n]); });
    this.piGpioNets = [...new Map(this.piGpioNets).entries()];

    // مؤشرات
    this.hoverRing = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.08, 8, 24), new THREE.MeshBasicMaterial({ color: 0x35f0a0 }));
    this.hoverRing.rotation.x = Math.PI / 2; this.hoverRing.visible = false; this.root.add(this.hoverRing);
    this.netDots = new THREE.InstancedMesh(new THREE.CircleGeometry(0.3, 16), new THREE.MeshBasicMaterial({ color: 0x35f0a0, transparent: true, opacity: 0.55, depthWrite: false }), 80);
    this.netDots.count = 0; this.netDots.frustumCulled = false; this.root.add(this.netDots);
    this.pendingRing = this.hoverRing.clone(); this.pendingRing.material = new THREE.MeshBasicMaterial({ color: 0xffc23a }); this.root.add(this.pendingRing); this.pendingRing.visible = false;
    this.preview = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]), new THREE.LineDashedMaterial({ color: 0xffc23a, dashSize: 0.6, gapSize: 0.4 }));
    this.preview.visible = false; this.root.add(this.preview);
    this.selBox = new THREE.BoxHelper(undefined, 0xffd84a); this.selBox.visible = false; this.root.add(this.selBox);
    this.ghosts = new THREE.Group(); this.root.add(this.ghosts);
    this.demos = [];
    this.inventory = null;
    this.toolProps = {};
    this.setInventory(null);
    // أضواء مشتركة لأقوى الـLEDs
    this.ledLights = [0, 1, 2, 3].map(() => { const l = new THREE.PointLight(0xffffff, 0, 16, 2); this.root.add(l); return l; });
    this.smoke = [];
  }

  // ——————————————————————————— المصادر
  sources() {
    const s = [];
    const rt = this.app.arduinoRT, prt = this.app.piRT;
    s.push({ id: 'ard5V', p: 'ard:5V', n: 'ard:GND', v: 5, r: 0.15, kind: 'rail', label: 'منفذ 5V في الأردوينو', limit: 0.5 });
    s.push({ id: 'ard3V3', p: 'ard:3V3', n: 'ard:GND', v: 3.3, r: 1.5, kind: 'rail', label: 'منفذ 3.3V في الأردوينو', limit: 0.15 });
    if (rt) rt.pins.forEach((p, i) => {
      const net = i >= 14 ? 'ard:A' + (i - 14) : 'ard:D' + i;
      const name = i >= 14 ? 'A' + (i - 14) : 'D' + i;
      if (p.mode === 'OUTPUT') s.push({ id: 'ardpin' + i, p: net, n: 'ard:GND', v: 5, r: 25, duty: p.value ? p.duty : 0, kind: 'pin', board: 'ard', label: `منفذ ${name}`, limit: 0.04, ...(p.value ? {} : { v: 0, duty: null }) });
      else if (p.mode === 'INPUT_PULLUP') s.push({ id: 'ardpu' + i, p: net, n: 'ard:GND', v: 5, r: 35000, kind: 'pullup', label: name });
    });
    s.push({ id: 'pi3V3', p: 'pi:3V3', n: 'pi:GND', v: 3.3, r: 0.4, kind: 'rail', label: 'منفذ 3.3V في الراسبيري', limit: 0.8 });
    s.push({ id: 'pi5V', p: 'pi:5V', n: 'pi:GND', v: 5.1, r: 0.15, kind: 'rail', label: 'منفذ 5V في الراسبيري', limit: 2.0 });
    if (prt) for (const b in prt.pins) {
      const p = prt.pins[b]; const net = 'pi:GPIO' + b;
      if (p.mode === 'OUT') s.push({ id: 'pipin' + b, p: net, n: 'pi:GND', v: p.value ? 3.3 : 0, r: 45, duty: p.value ? p.duty : null, kind: 'pin', board: 'pi', label: `GPIO${b}`, limit: 0.016 });
      else if (p.pull === 'UP') s.push({ id: 'pipu' + b, p: net, n: 'pi:GND', v: 3.3, r: 50000, kind: 'pullup', label: 'GPIO' + b });
      else if (p.pull === 'DOWN') s.push({ id: 'pipd' + b, p: net, n: 'pi:GND', v: 0, r: 50000, kind: 'pullup', label: 'GPIO' + b });
    }
    s.push({ id: 'bat', p: 'bat:+', n: 'bat:-', v: this.battery.v, r: 1.5, kind: 'battery', label: `البطارية ${this.battery.v}V`, limit: 1.2 });
    for (const c of this.components) {
      if (!isModule(c.type) || !this.modPowered(c)) continue;
      const out = (pin, v) => s.push({ id: `${c.id}:${pin}`, p: this.modPin(c, pin), n: this.modPin(c, 'GND'), v, r: 200, kind: 'sensor', label: `${c.id} ${pin}` });
      if (c.type === 'tmp36') out('OUT', 0.5 + 0.01 * (c.props.temp ?? 25));
      if (c.type === 'pir') out('OUT', c.props.motion ? 3.3 : 0);
      if (c.type === 'hcsr04') out('ECHO', 0);
    }
    return s;
  }
  netOf = (t) => this.terminals.get(t)?.net ?? t;
  /** هل الوحدة موصولة بجهد كافٍ؟ (من نتيجة المحاكاة السابقة) */
  modPowered(c) {
    const V = this.result?.V; if (!V) return false;
    const vcc = this.modPin(c, 'VCC'), gnd = this.modPin(c, 'GND'); if (!vcc || !gnd) return false;
    return (V.get(this.netOf(vcc)) ?? 0) - (V.get(this.netOf(gnd)) ?? 0) >= LAB_MODULES[c.type].vmin;
  }
  /** توصيل بالأسلاك فقط (لمعرفة أي منفذ يتحكم بالسيرفو أو يقرأ الحساس) */
  wired(a, b) { return !!this.wireGroupOf && this.wireGroupOf(a) === this.wireGroupOf(b); }
  ardPinOf(net) { for (let i = 0; i < 20; i++) if (this.wired(net, i >= 14 ? 'ard:A' + (i - 14) : 'ard:D' + i)) return i; return -1; }
  lcdOp(o) {
    this.lcdState = lcdReducer(this.lcdState || { lines: ['', ''], cur: [0, 0], backlight: true }, o);
    if (o.op === 'init' && !this.components.some((c) => c.type === 'lcd')) this.emit('toast', 'الكود يستخدم شاشة LCD — أضف شاشة من لوحة القطع', 'warn');
  }
  async pulseIn(p, level, timeout) {
    this.ensureSim();
    const net = p >= 14 ? 'ard:A' + (p - 14) : 'ard:D' + p;
    const m = this.components.find((c) => c.type === 'hcsr04' && this.wired(this.netOf(this.modPin(c, 'ECHO')), net));
    let us = 0;
    if (m && this.modPowered(m) && this.ardPinOf(this.netOf(this.modPin(m, 'TRIG'))) >= 0) us = Math.round((m.props.distance ?? 25) * 58 * (1 + (Math.random() - 0.5) * 0.01));
    await new Promise((r) => setTimeout(r, us ? Math.max(1, us / 1000) : Math.min(40, timeout / 1000)));
    return us;
  }

  // ——————————————————————————— المحاكاة
  runSim() {
    const srcs = this.sources();
    const hint = this.result?.diodeOn || {};
    const r = simulate(this.components, this.netOf, srcs, { light: this.light, piGpioNets: this.piGpioNets }, hint);
    this.result = r; this.srcList = srcs;
    this.dirty = false;
    // مجموعات الاتصال للمرجع الأرضي
    const parent = new Map();
    const f = (x) => { while (parent.has(x) && parent.get(x) !== x) x = parent.get(x); return x; };
    const u = (a, b) => { const A = f(a), B = f(b); if (A !== B) parent.set(A, B); if (!parent.has(B)) parent.set(B, B); };
    for (const c of this.components) {
      if (c.burned && c.type !== 'wire') continue;
      if (c.type === 'button' && !c.props.pressed) continue;
      if ((c.type === 'led' || c.type === 'buzzer') && !r.diodeOn?.[c.id]) continue;
      for (let i = 1; i < c.t.length; i++) u(this.netOf(c.t[0]), this.netOf(c.t[i]));
    }
    for (const s of srcs) u(s.p, s.n);
    this.groupOf = f;
    const wp = new Map(); const wf = (x) => { while (wp.has(x) && wp.get(x) !== x) x = wp.get(x); return x; };
    for (const c of this.components) if (c.type === 'wire') { const A = wf(this.netOf(c.t[0])), B = wf(this.netOf(c.t[1])); if (A !== B) wp.set(A, B); if (!wp.has(B)) wp.set(B, B); }
    this.wireGroupOf = wf;
    const powerSig = this.components.filter((c) => isModule(c.type)).map((c) => (this.modPowered(c) ? 1 : 0)).join('');
    if (powerSig !== this._powerSig) { this._powerSig = powerSig; this.dirty = true; }
    // أصفر قراءات العُقد العائمة (بقايا عددية بلا معنى فيزيائي)
    for (const c of this.components) {
      const st = r.comp[c.id]; if (!st) continue;
      if (c.t.some((t) => !this.refNet(this.netOf(t)))) { st.v = 0; st.floating = true; }
    }
    for (const e of r.events) this.burn(e.id);
    if (r.events.length) return this.runSim();
    this.applyVisuals();
    this.handleWarnings(r.warnings);
    this.emit('sim', r);
  }
  ensureSim() { if (this.dirty) this.runSim(); }
  refNet(net) {
    const g = this.groupOf?.(net);
    for (const gnd of ['ard:GND', 'pi:GND', 'bat:-']) if (this.groupOf?.(gnd) === g) return gnd;
    return null;
  }
  voltageAt(net) {
    if (!this.result) return null;
    const ref = this.refNet(net);
    if (!ref) return null;
    return (this.result.V.get(net) ?? 0) - (this.result.V.get(ref) ?? 0);
  }
  // هل المنفذ عائم؟ (بحث في الرسم البياني عن مسار موصل لمصدر)
  isFloating(net, selfSrcId) {
    const adj = new Map();
    const add = (a, b) => { (adj.get(a) || adj.set(a, []).get(a)).push(b); (adj.get(b) || adj.set(b, []).get(b)).push(a); };
    for (const c of this.components) {
      if (c.burned && c.type !== 'wire') continue;
      if (c.type === 'button' && !c.props.pressed) continue;
      if ((c.type === 'led' || c.type === 'buzzer') && !this.result?.diodeOn?.[c.id]) continue;
      const n = c.t.map(this.netOf);
      for (let i = 1; i < n.length; i++) add(n[0], n[i]);
    }
    const srcNets = new Set();
    for (const s of this.srcList || []) if (s.id !== selfSrcId) { srcNets.add(s.p); srcNets.add(s.n); }
    const seen = new Set([net]); const q = [net];
    while (q.length) { const x = q.shift(); if (srcNets.has(x)) return false; for (const y of adj.get(x) || []) if (!seen.has(y)) { seen.add(y); q.push(y); } }
    return true;
  }
  readArduinoPin(i) {
    this.ensureSim();
    const net = i >= 14 ? 'ard:A' + (i - 14) : 'ard:D' + i;
    const pin = this.app.arduinoRT.pins[i];
    const floating = pin.mode === 'INPUT' && this.isFloating(net, null);
    if (floating && !this._floatWarned) { this._floatWarned = true; this.emit('toast', `المنفذ ${i >= 14 ? 'A' + (i - 14) : 'D' + i} عائم (Floating) — قراءته عشوائية! استخدم INPUT_PULLUP أو مقاومة سحب 10kΩ.`, 'warn', { code: 'FLOATING', pin: i }); }
    const v = (this.result.V.get(net) ?? 0) - (this.result.V.get('ard:GND') ?? 0);
    return { v, floating };
  }
  readPiPin(b) {
    this.ensureSim();
    const net = 'pi:GPIO' + b;
    const pin = this.app.piRT.pins[b] || { pull: 'OFF', mode: 'IN' };
    const floating = pin.pull === 'OFF' && this.isFloating(net, null);
    if (floating && !this._pfloatWarned) { this._pfloatWarned = true; this.emit('toast', `GPIO${b} عائم — اضبط pull_up_down=GPIO.PUD_UP أو استخدم Button من gpiozero.`, 'warn', { code: 'FLOATING' }); }
    const v = (this.result.V.get(net) ?? 0) - (this.result.V.get('pi:GND') ?? 0);
    return { v, floating };
  }

  handleWarnings(ws) {
    const keys = new Set(ws.map((w) => w.code + ':' + w.id));
    for (const w of ws) {
      const k = w.code + ':' + w.id;
      if (!this.warnKeys.has(k)) { this.emit('toast', w.msg, w.level === 'danger' ? 'danger' : w.level === 'info' ? 'info' : 'warn', w); this.log({ type: 'warning', code: w.code, msg: w.msg }); }
    }
    this.warnKeys = keys;
    this.emit('warnings', ws);
  }
  log(e) { e.t = Date.now(); this.events.push(e); if (this.events.length > 40) this.events.shift(); }

  burn(id) {
    const c = this.components.find((x) => x.id === id);
    if (!c || c.burned) return;
    c.burned = true;
    const o = this.objects.get(id);
    const center = o?.userData.center || new THREE.Vector3();
    this.puff(center, 14);
    const pk = this.result?.comp?.[id]?.peak || 0;
    let msg;
    if (c.type === 'led') {
      const vf = LED_COLORS[c.props.color].vf;
      msg = `💥 احترق ${id}! مر فيه ${formatI(pk)} والحد الأقصى ~20mA. الحل: مقاومة على التوالي، قيمتها ${ltr(`R = (V − ${vf}) ÷ 0.015`)}.`;
    } else msg = `💥 احترقت ${id} — القدرة تجاوزت تحمّلها. استخدم قيمة أكبر أو مقاومة بقدرة أعلى.`;
    this.emit('toast', msg, 'danger', { code: 'BURN', id });
    this.log({ type: 'burn', id, comp: c.type, peak_mA: +(pk * 1000).toFixed(1) });
    this.emit('burn', c);
    this.rebuild(c);
  }

  // ——————————————————————————— المكونات
  nextId(type) {
    const p = PREFIX[type];
    let n = (this.counters[type] || 0) + 1;
    while (this.components.some((c) => c.id === p + n)) n++;
    this.counters[type] = n;
    return p + n;
  }
  snapshot() { return JSON.stringify({ components: this.components, battery: this.battery, light: this.light }); }
  pushHistory() { this.history.push(this.snapshot()); if (this.history.length > 60) this.history.shift(); this.future = []; }
  undo() { if (!this.history.length) return; this.future.push(this.snapshot()); this.load(JSON.parse(this.history.pop()), false); }
  redo() { if (!this.future.length) return; this.history.push(this.snapshot()); this.load(JSON.parse(this.future.pop()), false); }

  validate(type, t) {
    for (const id of t) {
      if (!this.terminals.has(id)) return 'نقطة توصيل غير موجودة';
      if (this.occupied.has(id)) return `الفتحة ${this.terminals.get(id).label} مشغولة بـ ${this.occupied.get(id)}`;
    }
    if (new Set(t).size !== t.length) return 'اختر نقطتين مختلفتين';
    if (type !== 'wire') {
      if (t.some((id) => !id.startsWith('bb:'))) return 'ركّب القطع على البريدبورد، واستخدم الأسلاك للتوصيل مع الأردوينو أو الراسبيري أو البطارية';
      if (MAX_SPAN[type]) {
        const d = this.terminals.get(t[0]).pos.distanceTo(this.terminals.get(t[1]).pos);
        if (d > MAX_SPAN[type]) return `أطراف ${COMP_NAMES[type]} ما تمتد لهذه المسافة — قرّب النقطتين (حد أقصى ${Math.floor(MAX_SPAN[type])} فتحات)`;
      }
    }
    return null;
  }
  add(type, t, props = {}, opts = {}) {
    if (isModule(type)) return this.addModule(type, props, opts);
    const err = this.validate(type, t);
    if (err) { this.emit('toast', err, 'warn'); return null; }
    if (opts.history !== false) this.pushHistory();
    if (opts.fromTool && this.inventory && !(type === 'wire' && !this.inventory.some((x) => x.type === 'wire'))) {
      const it = this.inventory.find((x) => x.type === type && x.key === this.toolKey);
      if (!it || it.left <= 0) { this.emit('toast', 'ما بقي من هذه القطعة في الصينية', 'warn'); return null; }
    }
    const c = { id: opts.id || this.nextId(type), type, t, props: { ...(opts.fromTool ? this.toolProps : {}), ...props }, burned: false };
    if (type === 'resistor') c.props.ohms ??= this.defaults.ohms;
    if (type === 'led') c.props.color ??= this.defaults.color;
    if (type === 'pot') { c.props.ohms ??= 10000; c.props.pos ??= 0.5; }
    if (type === 'wire') c.props.color ??= WIRE_CYCLE[this.defaults.wireColor++ % WIRE_CYCLE.length];
    if (type === 'button') c.props.pressed = false;
    this.components.push(c);
    t.forEach((id) => this.occupied.set(id, c.id));
    this.rebuild(c);
    this.dirty = true;
    this.log({ type: 'add', id: c.id, what: COMP_NAMES[type], at: t.map((x) => this.terminals.get(x).label).join(' ↔ ') });
    if (opts.fromTool && this.inventory && this.toolKey) {
      c.inv = this.toolKey; this.syncInventory();
      const it = this.inventory.find((x) => x.key === this.toolKey);
      if (it && it.left <= 0 && type !== 'wire') this.setTool('select');
    }
    this.emit('change');
    this.emit('added', c);
    return c;
  }
  /** وحدة (سيرفو/حساس/شاشة): تأخذ مكاناً خلف البريدبورد وأطرافها نقاط توصيل جديدة للأسلاك */
  addModule(type, props = {}, opts = {}) {
    const slot = props.slot ?? freeSlot(this.components, type);
    if (slot == null) { this.emit('toast', 'ما فيه مكان لوحدة جديدة خلف البريدبورد — احذف وحدة أولاً', 'warn'); return null; }
    if (opts.history !== false) this.pushHistory();
    const c = { id: opts.id || this.nextId(type), type, t: [], pins: [], props: { ...(LAB_MODULES[type].props || {}), ...props, slot }, burned: false };
    this.components.push(c);
    this.rebuild(c);
    this.dirty = true;
    this.log({ type: 'add', id: c.id, what: LAB_MODULES[type].name });
    this.emit('change'); this.emit('added', c);
    return c;
  }
  modPin(c, name) { const i = c.pins.indexOf(name); return i < 0 ? null : c.t[i]; }
  remove(id, history = true) {
    const i = this.components.findIndex((c) => c.id === id);
    if (i < 0) return;
    if (history) this.pushHistory();
    const c = this.components[i];
    if (isModule(c.type)) {
      for (const w of this.components.filter((x) => x.type === 'wire' && x.t.some((t) => c.t.includes(t)))) this.remove(w.id, false);
      const j = this.components.indexOf(c); if (j >= 0) this.components.splice(j, 1);
      c.t.forEach((t) => this.terminals.delete(t)); this.termList = [...this.terminals.values()];
      this.disposeObj(id); if (this.selected === id) this.select(null);
      this.dirty = true; this.emit('change'); return;
    }
    this.components.splice(i, 1);
    c.t.forEach((t) => this.occupied.delete(t));
    this.disposeObj(id);
    this.syncInventory();
    if (this.selected === id) this.select(null);
    this.dirty = true;
    this.log({ type: 'remove', id });
    this.emit('change');
  }
  update(id, props, history = true) {
    const c = this.components.find((x) => x.id === id);
    if (!c) return;
    if (history) this.pushHistory();
    Object.assign(c.props, props);
    if ('ohms' in props || 'color' in props) c.burned = false;
    this.rebuild(c);
    this.dirty = true;
    this.emit('change');
  }
  repair(id) { const c = this.components.find((x) => x.id === id); if (c) { this.pushHistory(); c.burned = false; this.rebuild(c); this.dirty = true; this.emit('change'); } }
  disposeObj(id) {
    const o = this.objects.get(id);
    if (o) { this.root.remove(o); disposeObj(o); this.objects.delete(id); }
    const f = this.flow.get(id); if (f) { this.root.remove(f.mesh); f.mesh.geometry.dispose(); this.flow.delete(id); }
  }
  rebuild(c) {
    this.disposeObj(c.id);
    if (isModule(c.type)) {
      const { obj, pins } = buildLabModule(c, this.root);
      c.pins = pins.map((p) => p.name); c.t = pins.map((p) => `${c.id}:${p.name}`);
      pins.forEach((p, k) => this.terminals.set(c.t[k], { id: c.t[k], net: c.t[k], pos: p.pos.clone().add(new THREE.Vector3(0, 0.2, 0)), owner: 'mod', label: `${c.id} ${p.name}` }));
      this.termList = [...this.terminals.values()];
      obj.userData.compId = c.id; obj.traverse((x) => (x.userData.compId = c.id));
      this.objects.set(c.id, obj);
      if (this.selected === c.id) this.select(c.id);
      return;
    }
    const P = c.t.map((t) => this.terminals.get(t).pos.clone());
    let o;
    switch (c.type) {
      case 'resistor': o = makeResistor(P[0], P[1], c.props.ohms); break;
      case 'led': o = makeLED(P[0], P[1], c.props.color); break;
      case 'button': o = makeButton(P[0], P[1]); break;
      case 'buzzer': o = makeBuzzer(P[0], P[1]); break;
      case 'pot': o = makePot(P, c.props.pos); break;
      case 'ldr': o = makeLDR(P[0], P[1]); break;
      case 'wire': o = makeWire(P[0], P[1], c.props.color); break;
    }
    o.userData.compId = c.id;
    o.traverse((x) => (x.userData.compId = c.id));
    if (c.burned) {
      if (c.type === 'led') { o.userData.bodyMat.color.set(0x2a2420); o.userData.bodyMat.opacity = 1; o.userData.bodyMat.emissiveIntensity = 0; }
      if (c.type === 'resistor') o.userData.bodyMat.color.set(0x2b2016);
    }
    if (c.type === 'button' && c.props.pressed) o.userData.cap.position.y = o.userData.capY - (o.userData.pressDepth ?? 0.25);
    this.root.add(o);
    this.objects.set(c.id, o);
    if (c.type === 'wire') {
      const mesh = new THREE.InstancedMesh(new THREE.SphereGeometry(0.17, 8, 6), new THREE.MeshBasicMaterial({ color: 0xfff3a0, transparent: true, opacity: 0.95 }), 8);
      mesh.count = 0; mesh.frustumCulled = false; this.root.add(mesh);
      this.flow.set(c.id, { mesh, curve: o.userData.curve, phase: Math.random(), speed: 0 });
    }
    if (this.selected === c.id) this.select(c.id);
  }
  clear() { this.pushHistory(); for (const c of [...this.components]) this.remove(c.id, false); this.counters = {}; this.emit('change'); }
  load(data, history = true) {
    if (history) this.pushHistory();
    for (const c of [...this.components]) { this.components.splice(0); this.disposeObj(c.id); }
    this.components = []; this.occupied.clear(); this.counters = {};
    this.select(null);
    if (data.battery) this.setBattery(data.battery.v, false);
    if (data.light != null) this.light = data.light;
    for (const t of [...this.terminals.keys()]) if (this.terminals.get(t).owner === 'mod') this.terminals.delete(t);
    this.termList = [...this.terminals.values()];
    const list = [...(data.components || [])].sort((a, b) => (isModule(b.type) ? 1 : 0) - (isModule(a.type) ? 1 : 0));
    for (const c of list) {
      const cc = { ...c, props: { ...c.props } };
      if (isModule(c.type)) { cc.t = []; cc.pins = []; this.components.push(cc); this.rebuild(cc); continue; }
      if (c.t.some((t) => !this.terminals.has(t) || this.occupied.has(t))) continue;
      this.components.push(cc); cc.t.forEach((t) => this.occupied.set(t, cc.id)); this.rebuild(cc);
    }
    this.syncInventory();
    this.dirty = true;
    this.emit('change');
  }
  setBattery(v, history = true) { if (history) this.pushHistory(); this.battery.v = v; this.bat.userData.setLabel(v); this.dirty = true; this.emit('change'); }

  // ——————————————————————————— التفاعل
  setTool(t, key) {
    this.tool = t; this.pending = [];
    if (key === undefined) {
      this.toolKey = null; this.toolProps = {};
      if (this.inventory && !['select', 'meter'].includes(t)) {
        const it = this.inventory.find((x) => x.type === t && x.left > 0);
        if (it) { this.toolKey = it.key; this.toolProps = { ...(it.props || {}) }; }
        else if (t !== 'wire') { this.emit('toast', 'هذه القطعة مو ضمن قطع الدرس — خذ القطع من الصينية 🧺', 'info'); t = 'select'; this.tool = 'select'; }
      }
      if (this.trayItems) this.renderTray();
    } this.pendingRing.visible = false; this.preview.visible = false;
    if (t !== 'meter') { this.meter = { red: null, black: null }; this.dmm.userData.setProbes(null, null); this.dmm.userData.setReading(null); this.emit('meter', null); }
    if (t === 'meter') this.dmm.userData.setReading(0);
    this.emit('tool', t);
  }
  screenPos(v) {
    const p = v.clone().project(this.app.camera);
    const r = this.app.renderer.domElement.getBoundingClientRect();
    return { x: (p.x + 1) / 2 * r.width, y: (1 - p.y) / 2 * r.height, z: p.z };
  }
  pickTerminal(x, y, touch) {
    const R = touch ? 34 : 22;
    let best = null, bd = R * R;
    for (const t of this.termList) {
      const s = this.screenPos(t.pos);
      if (s.z > 1) continue;
      const d = (s.x - x) ** 2 + (s.y - y) ** 2;
      if (d < bd) { bd = d; best = t; }
    }
    return best;
  }
  pickComponent(x, y) {
    const r = this.app.renderer.domElement.getBoundingClientRect();
    const v = new THREE.Vector2((x / r.width) * 2 - 1, -(y / r.height) * 2 + 1);
    const rc = new THREE.Raycaster(); rc.setFromCamera(v, this.app.camera);
    const objs = [...this.objects.values(), this.ard, this.pi, this.bat];
    const hits = rc.intersectObjects(objs, true);
    for (const h of hits) {
      let o = h.object;
      while (o) { if (o.userData.compId) return { comp: o.userData.compId }; if (o === this.ard) return { board: 'arduino' }; if (o === this.pi) return { board: 'pi' }; if (o === this.bat) return { board: 'battery' }; o = o.parent; }
    }
    return null;
  }
  hover(x, y, touch) {
    const placing = this.tool !== 'select';
    const t = this.pickTerminal(x, y, touch);
    this.hoverT = t;
    if (t) {
      this.hoverRing.visible = true; this.hoverRing.position.copy(t.pos).add(new THREE.Vector3(0, 0.06, 0));
      // إظهار النقاط المتصلة
      const same = this.termList.filter((o) => o.net === t.net && o.owner === 'bb');
      const m = new THREE.Matrix4(); const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 2, 0, 0));
      this.netDots.count = 0;
      same.slice(0, 80).forEach((o, i) => { m.compose(o.pos.clone().add(new THREE.Vector3(0, 0.04, 0)), q, new THREE.Vector3(1, 1, 1)); this.netDots.setMatrixAt(i, m); this.netDots.count = i + 1; });
      this.netDots.instanceMatrix.needsUpdate = true;
    } else { this.hoverRing.visible = false; this.netDots.count = 0; }
    if (placing && this.pending.length && t) {
      const a = this.terminals.get(this.pending[0]).pos;
      this.preview.geometry.setFromPoints([a.clone().setY(a.y + 0.3), t.pos.clone().setY(t.pos.y + 0.3)]);
      this.preview.computeLineDistances(); this.preview.visible = true;
    } else this.preview.visible = false;
    return t;
  }
  tooltipFor(t) {
    if (!t) return null;
    const v = this.voltageAt(t.net);
    let s = t.owner === 'bb' && /^bb:[a-j]/.test(t.id) ? `فتحة ${t.label} — العمود ${t.label.slice(1)} (${/^bb:[a-e]/.test(t.id) ? 'a–e' : 'f–j'}) متصل` : t.label;
    if (this.occupied.has(t.id)) s += ` • ${this.occupied.get(t.id)}`;
    if (v != null && Math.abs(v) > 0.005) s += ` • ${v.toFixed(2)}V`;
    return s;
  }
  click(x, y, touch) {
    const th = this.pickTray(x, y);
    if (th != null) { this.chooseTray(th); return; }
    if (this.tool === 'select') {
      const hit = this.pickComponent(x, y);
      if (hit?.comp) this.select(hit.comp);
      else if (hit?.board) this.select(null, hit.board);
      else this.select(null);
      return;
    }
    const t = this.pickTerminal(x, y, touch);
    if (!t) { if (this.pending.length) { this.pending = []; this.pendingRing.visible = false; this.emit('hint'); } return; }
    if (this.tool === 'meter') {
      if (!this.meter.red || this.meter.black) { this.meter = { red: t.id, black: null }; }
      else this.meter.black = t.id;
      this.updateProbes(); return;
    }
    if (this.tool === 'pot') {
      const m = t.id.match(/^bb:([a-j])(\d+)$/);
      if (!m) return this.emit('toast', 'ركّب المقاومة المتغيرة في المنطقة الرئيسية للبريدبورد', 'warn');
      const c = +m[2]; if (c > 28) return this.emit('toast', 'ما فيه مكان لثلاث أرجل هنا — اختر عموداً أبعد عن الطرف', 'warn');
      this.add('pot', [0, 1, 2].map((k) => `bb:${m[1]}${c + k}`), {}, { fromTool: true });
      return;
    }
    if (!this.pending.length) {
      if (this.occupied.has(t.id)) return this.emit('toast', `الفتحة مشغولة بـ ${this.occupied.get(t.id)}`, 'warn');
      this.pending = [t.id]; this.pendingRing.visible = true; this.pendingRing.position.copy(t.pos).add(new THREE.Vector3(0, 0.07, 0));
      this.emit('hint', 2);
    } else {
      if (t.id === this.pending[0]) { this.pending = []; this.pendingRing.visible = false; this.emit('hint'); return; }
      const ids = [this.pending[0], t.id];
      this.pending = []; this.pendingRing.visible = false; this.preview.visible = false;
      this.add(this.tool, ids, {}, { fromTool: true });
      this.emit('hint');
    }
  }
  updateProbes() {
    const { red, black } = this.meter;
    const tp = (id) => id && this.terminals.get(id).pos.clone().add(new THREE.Vector3(0, 0.15, 0));
    this.dmm.userData.setProbes(tp(red), tp(black));
    const r = this.meterReading();
    this.dmm.userData.setReading(r?.v ?? 0);
    this.emit('meter', r);
  }
  meterReading() {
    const { red, black } = this.meter;
    if (!red) return null;
    const out = { red: this.terminals.get(red).label, black: black ? this.terminals.get(black).label : null, v: null };
    if (black && this.result) {
      const a = this.netOf(red), b = this.netOf(black);
      if (this.groupOf(a) !== this.groupOf(b)) out.v = 0, out.open = true;
      else out.v = (this.result.V.get(a) ?? 0) - (this.result.V.get(b) ?? 0);
    }
    return out;
  }
  select(id, board) {
    this.selected = id;
    if (id && this.objects.get(id)) { this.selBox.setFromObject(this.objects.get(id)); this.selBox.visible = true; }
    else this.selBox.visible = false;
    this.emit('select', id ? this.components.find((c) => c.id === id) : null, board);
  }
  pressAt(x, y) {
    if (this.tool !== 'select') return false;
    const hit = this.pickComponent(x, y);
    const c = hit?.comp && this.components.find((k) => k.id === hit.comp);
    if (c?.type === 'button') { this.setPressed(c, true); return c; }
    return false;
  }
  setPressed(c, v) {
    c.props.pressed = v;
    const o = this.objects.get(c.id);
    if (o) o.userData.cap.position.y = o.userData.capY - (v ? (o.userData.pressDepth ?? 0.25) : 0);
    this.dirty = true;
    this.log({ type: v ? 'press' : 'release', id: c.id });
    this.emit('press', c, v);
  }

  // ——————————————————————————— المؤثرات
  puff(pos, n = 8, color = 0x888888) {
    for (let i = 0; i < n; i++) {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), color, transparent: true, opacity: 0.6, depthWrite: false }));
      s.position.copy(pos).add(new THREE.Vector3((Math.random() - 0.5) * 0.8, Math.random() * 0.5, (Math.random() - 0.5) * 0.8));
      s.scale.setScalar(1 + Math.random());
      s.userData = { vy: 1.5 + Math.random() * 1.5, vx: (Math.random() - 0.5) * 0.6, life: 1.6 + Math.random() };
      this.root.add(s); this.smoke.push(s);
    }
  }
  applyVisuals() {
    const r = this.result; if (!r) return;
    const leds = [];
    for (const c of this.components) {
      const o = this.objects.get(c.id); const st = r.comp[c.id]; if (!o || !st) continue;
      if (c.type === 'led' && !c.burned) {
        const b = st.brightness;
        o.userData.bodyMat.emissiveIntensity = b * 3; o.userData.dieMat.emissiveIntensity = b * 6;
        o.userData.glow.material.opacity = Math.min(0.95, b * 0.8);
        o.userData.glow.scale.setScalar(3 + b * 4);
        if (b > 0.03) leds.push({ b, pos: o.userData.center, color: o.userData.color });
      }
      if (c.type === 'resistor' && !c.burned) {
        const hot = Math.min(1, Math.max(0, (st.p - 0.15) / 0.6));
        o.userData.bodyMat.emissive?.setRGB(hot * 0.9, hot * 0.25, 0);
      }
      if (c.type === 'wire') { const f = this.flow.get(c.id); if (f) f.speed = Math.abs(st.i) < 0.0004 ? 0 : Math.sign(st.i) * Math.min(0.7, 0.06 + Math.abs(st.i) * 6); }
    }
    leds.sort((a, b) => b.b - a.b);
    this.ledLights.forEach((l, i) => { const L = leds[i]; if (L) { l.intensity = L.b * 40; l.color.set(L.color); l.position.copy(L.pos).add(new THREE.Vector3(0, 1.2, 0)); } else l.intensity = 0; });
    // الوحدات
    const rt0 = this.app.arduinoRT;
    for (const c of this.components) {
      if (!isModule(c.type)) continue;
      const o = this.objects.get(c.id); const on = this.modPowered(c);
      const st = (c._st ||= {}); st.on = on;
      if (c.type === 'servo') { const p = this.ardPinOf(this.netOf(this.modPin(c, 'SIG'))); st.angle = p >= 0 ? rt0?.pins[p]?.servo ?? null : null; }
      if (c.type === 'lcd') { const L = this.lcdState; st.ok = on && !!L?.init && this.wired(this.netOf(this.modPin(c, 'SDA')), 'ard:A4') && this.wired(this.netOf(this.modPin(c, 'SCL')), 'ard:A5'); st.lines = L?.lines; st.backlight = L?.backlight !== false; }
      if (c.type === 'pir') st.motion = !!c.props.motion;
      if (c.type !== 'servo') o?.userData.update?.(st, 0);
    }
    // LED اللوحة
    const v13 = (r.V.get('ard:D13') ?? 0) - (r.V.get('ard:GND') ?? 0);
    this.ard.userData.ledL.emissiveIntensity = v13 > 2.5 ? 3 : v13 > 0.5 ? v13 * 0.6 : 0;
    // الطنان
    const buzz = this.components.find((c) => c.type === 'buzzer' && r.comp[c.id]?.active);
    let freq = 2400;
    const rt = this.app.arduinoRT; const tp = rt?.pins.find((p) => p.tone);
    if (tp) freq = tp.tone;
    this.emit('buzz', buzz ? { freq, level: Math.min(1, r.comp[buzz.id].i / 0.02) } : null);
    if (this.meter.red) { const mr = this.meterReading(); this.dmm.userData.setReading(mr?.v ?? 0); this.emit('meter', mr); }
  }
  /** هل في شي يتحرك ويحتاج رسم إطار جديد؟ (الرسم عند الحاجة فقط) */
  isAnimating() {
    if (this.dirty || this.demos.length || this.smoke.length || this.ghosts.children.length) return true;
    if (this.showFlow) for (const f of this.flow.values()) if (f.speed) return true;
    for (const c of this.components) {
      if (c.type === 'buzzer' && this.result?.comp[c.id]?.active) return true;
    }
    return this.ard.userData.ledTX.emissiveIntensity > 0;
  }
  frame(dt, t) {
    if (this.dirty) this.runSim();
    ghostPulse(t);
    for (let i = this.demos.length - 1; i >= 0; i--) {
      const d = this.demos[i]; d.t += dt / d.dur;
      const k = Math.min(1, d.t);
      if (k < 0.7) { const e = k / 0.7; const s2 = 1 - Math.pow(1 - e, 3); d.obj.position.lerpVectors(d.from, new THREE.Vector3(), s2); d.obj.position.y += Math.sin(Math.PI * s2) * 12; }
      else d.obj.position.set(0, 0, 0);
      if (k >= 1) { this.root.remove(d.obj); this.demos.splice(i, 1); d.done(); }
    }
    for (const [id, f] of this.flow) {
      if (!this.showFlow || !f.speed) { f.mesh.count = 0; continue; }
      f.phase = (f.phase + f.speed * dt + 1) % 1;
      const m = _FLOW_M; const N = 8;
      for (let i = 0; i < N; i++) { m.makeTranslation(f.curve.getPointAt((f.phase + i / N) % 1)); f.mesh.setMatrixAt(i, m); }
      f.mesh.count = N; f.mesh.instanceMatrix.needsUpdate = true;
    }
    for (let i = this.smoke.length - 1; i >= 0; i--) {
      const s = this.smoke[i]; const u = s.userData;
      u.life -= dt; s.position.y += u.vy * dt; s.position.x += u.vx * dt; s.scale.multiplyScalar(1 + dt * 0.8);
      s.material.opacity = Math.max(0, u.life * 0.35);
      if (u.life <= 0) { this.root.remove(s); s.material.dispose(); this.smoke.splice(i, 1); }
    }
    for (const c of this.components) if (c.type === 'buzzer' && this.result?.comp[c.id]?.active) { const o = this.objects.get(c.id); o.userData.body.position.y = o.userData.baseY + Math.sin(t * 90) * 0.03; }
    for (const c of this.components) if (c.type === 'servo' && c._st) this.objects.get(c.id)?.userData.update?.(c._st, dt);
    if (this.selected && this.selBox.visible) this.selBox.update();
    if (this.app.piRT?.running) this.pi.userData.ledAct.emissiveIntensity = Math.random() < 0.2 ? 3 : 0.3; else this.pi.userData.ledAct.emissiveIntensity = 0;
    this.ard.userData.ledTX.emissiveIntensity = Math.max(0, this.ard.userData.ledTX.emissiveIntensity - dt * 12);
  }

  // ——————————————————————————— صينية القطع والدروس الموجّهة
  setInventory(list) {
    this.inventory = list ? list.map((x, i) => ({ key: 'k' + i, left: x.count ?? 1, ...x })) : null;
    this.renderTray();
  }
  syncInventory() {
    if (!this.inventory) return;
    let changed = false;
    for (const it of this.inventory) { const left = (it.count ?? 1) - this.components.filter((c) => c.inv === it.key).length; if (left !== it.left) { it.left = left; changed = true; } }
    if (changed) this.renderTray();
  }
  traySpec() { return this.inventory ? this.inventory.filter((x) => x.type !== 'wire').slice(0, TRAY.slots) : FREE_TRAY.map((x, i) => ({ ...x, key: 'f' + i, left: Infinity })); }
  renderTray() {
    for (const o of [...this.trayItems.children]) { this.trayItems.remove(o); disposeObj(o); }
    const spec = this.traySpec();
    const ud = this.tray.userData;
    spec.forEach((it, i) => {
      const sx = TRAY_POS.x + ud.slotX(i), sz = TRAY_POS.z, y = ud.foamTop;
      const P = (dx, dz = 0) => new THREE.Vector3(sx + dx, y, sz + dz);
      const n = Math.min(3, it.left === Infinity ? 2 : it.left);
      const grp = new THREE.Group(); grp.userData.trayIdx = i;
      for (let k = 0; k < n; k++) {
        const dz = (k - (n - 1) / 2) * 2.6;
        let o;
        switch (it.type) {
          case 'resistor': o = makeResistor(P(-1.9, dz), P(1.9, dz), it.props.ohms || 220); break;
          case 'led': o = makeLED(P(-0.5, dz), P(0.5, dz), it.props.color || 'red'); break;
          case 'button': o = makeButton(P(-1.1, dz), P(1.1, dz)); break;
          case 'buzzer': o = makeBuzzer(P(-1.2, 0), P(1.2, 0)); break;
          case 'pot': o = makePot([P(-1, 1.2), P(0, 1.2), P(1, 1.2)], 0.5); break;
          case 'ldr': o = makeLDR(P(-0.5, dz), P(0.5, dz)); break;
        }
        if (!o) continue;
        o.traverse((x) => { x.userData.trayIdx = i; if (x.isSprite) x.visible = false; });
        grp.add(o);
        if (it.type === 'buzzer' || it.type === 'pot') break;
      }
      if (it.left !== Infinity) {
        const lbl = textSprite(it.left > 0 ? '×' + it.left : '✓', { bg: it.left > 0 ? '#ffd23f' : '#3ddc97' });
        lbl.position.set(sx, 7.5, sz + 4); grp.add(lbl);
      }
      if (this.toolKey && it.key === this.toolKey) {
        const ring = new THREE.Mesh(new THREE.BoxGeometry(TRAY.slotW - 0.6, 0.2, ud.Wd - 0.6), new THREE.MeshBasicMaterial({ color: 0xffd23f, transparent: true, opacity: 0.55 }));
        ring.position.set(sx, 2.3, sz); grp.add(ring);
      }
      this.trayItems.add(grp);
    });
  }
  pickTray(x, y) {
    const r = this.app.renderer.domElement.getBoundingClientRect();
    const v = new THREE.Vector2((x / r.width) * 2 - 1, -(y / r.height) * 2 + 1);
    const rc = new THREE.Raycaster(); rc.setFromCamera(v, this.app.camera);
    const hits = rc.intersectObjects([...this.trayItems.children, this.tray], true);
    for (const h of hits) {
      if (h.object.userData.trayIdx != null) return h.object.userData.trayIdx;
      if (h.object.parent === this.tray) {
        const lx = h.point.x - TRAY_POS.x; const i = Math.floor((lx + this.tray.userData.L / 2 - 0.6) / TRAY.slotW);
        if (i >= 0 && i < this.traySpec().length) return i;
      }
    }
    return null;
  }
  chooseTray(i) {
    const it = this.traySpec()[i]; if (!it) return;
    if (it.left <= 0) return this.emit('toast', 'خلصت هذه القطعة من الصينية ✓', 'info');
    this.setTool(it.type, it.key);
    this.toolKey = it.key; this.toolProps = { ...it.props };
    this.renderTray();
    this.emit('trayPick', it);
  }
  chooseInventoryWire() {
    const it = this.inventory?.find((x) => x.type === 'wire');
    this.setTool('wire', it ? it.key : undefined);
    if (it) { this.toolKey = it.key; this.toolProps = { ...(it.props || {}) }; }
  }
  clearGhosts() { for (const o of [...this.ghosts.children]) { this.ghosts.remove(o); disposeObj(o); } }
  buildComp(spec, terms) {
    const P = terms.map((t) => this.terminals.get(t).pos.clone());
    const pr = spec.props || {};
    switch (spec.type) {
      case 'resistor': return makeResistor(P[0], P[1], pr.ohms || 220);
      case 'led': return makeLED(P[0], P[1], pr.color || 'red');
      case 'button': return makeButton(P[0], P[1]);
      case 'buzzer': return makeBuzzer(P[0], P[1]);
      case 'pot': return makePot(P, pr.pos ?? 0.5);
      case 'ldr': return makeLDR(P[0], P[1]);
      case 'wire': return makeWire(P[0], P[1], pr.color || 'yellow');
    }
  }
  showGhost(specs) {
    this.clearGhosts();
    for (const sp of [].concat(specs || [])) {
      if (!sp.t || sp.t.some((t) => !this.terminals.has(t))) continue;
      if (sp.type !== 'mark') { const g = ghostify(this.buildComp(sp, sp.t)); this.ghosts.add(g); }
      sp.t.forEach((t, i) => {
        const term = this.terminals.get(t);
        let txt = term.label.replace(/^أردوينو /, '').replace(/^راسبيري: /, '').replace(/^البطارية /, '');
        if (/^bb:(tp|bp)/.test(t)) txt = '+'; if (/^bb:(tn|bn)/.test(t)) txt = '−';
        if (sp.type === 'led') txt += i === 0 ? ' (+)' : ' (−)';
        if (sp.type === 'mark') txt = (i === 0 ? '🔴 ' : '⚫ ') + txt;
        const s = textSprite(txt, { bg: sp.type === 'mark' ? (i === 0 ? '#ff8fa3' : '#d9dde3') : sp.type === 'led' && i === 0 ? '#ff6b9a' : '#4cc9f0', size: 52 });
        s.position.copy(term.pos).add(new THREE.Vector3(0, sp.type === 'wire' ? 9 : sp.type === 'mark' ? 4 : 6, 0)); s.scale.multiplyScalar(0.8);
        this.ghosts.add(s);
        const ring = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.1, 8, 24), new THREE.MeshBasicMaterial({ color: 0x3ad6ff }));
        ring.rotation.x = Math.PI / 2; ring.position.copy(term.pos).add(new THREE.Vector3(0, 0.1, 0)); this.ghosts.add(ring);
      });
    }
  }
  demo(spec) {
    return new Promise((done) => {
      if (!spec?.t) return done();
      const obj = this.buildComp(spec, spec.t);
      const center = new THREE.Box3().setFromObject(obj).getCenter(new THREE.Vector3());
      const spec2 = this.traySpec(); const idx = spec2.findIndex((x) => x.type === spec.type);
      const src = idx >= 0 ? new THREE.Vector3(TRAY_POS.x + this.tray.userData.slotX(idx), 3, TRAY_POS.z) : new THREE.Vector3(TRAY_POS.x, 12, TRAY_POS.z + 4);
      const from = src.sub(center);
      obj.position.copy(from);
      this.root.add(obj);
      this.demos.push({ obj, from, t: 0, dur: 2.6, done });
    });
  }

  // ——————————————————————————— وصف للمساعد الذكي
  describe() {
    const r = this.result;
    const lines = [];
    const L = (t) => this.terminals.get(t).label;
    lines.push(`البطارية: ${this.battery.v}V. الإضاءة المحيطة (للـLDR): ${(this.light * 100).toFixed(0)}%.`);
    if (!this.components.length) lines.push('لا توجد قطع على الطاولة.');
    for (const c of this.components) {
      const st = r?.comp[c.id] || {};
      if (isModule(c.type)) {
        const pins = c.pins.map((p) => { const net = this.netOf(this.modPin(c, p)); const ap = this.ardPinOf(net); const ws = this.components.filter((w) => w.type === 'wire' && w.t.includes(this.modPin(c, p))); return `${p}→${ap >= 0 ? (ap >= 14 ? 'A' + (ap - 14) : 'D' + ap) : ws.length ? ws.map((w) => this.terminals.get(w.t.find((t) => t !== this.modPin(c, p))).label).join('/') : 'غير موصول'}`; });
        let extra = c.type === 'hcsr04' ? ` مسافة الجسم ${c.props.distance}cm` : c.type === 'tmp36' ? ` حرارة ${c.props.temp}°C` : c.type === 'pir' ? (c.props.motion ? ' يرصد حركة' : ' لا حركة') : c.type === 'servo' ? ` الزاوية ${c._st?.angle ?? '—'}` : c.type === 'lcd' ? ` النص: «${(this.lcdState?.lines || []).join(' | ')}»` : '';
        lines.push(`- ${c.id} (${COMP_NAMES[c.type]}) الطاقة ${this.modPowered(c) ? '✓' : '✗ غير موصولة'} — ${pins.join('، ')}.${extra}`);
        continue;
      }
      let d = `- ${c.id} (${COMP_NAMES[c.type]}`;
      if (c.type === 'resistor') d += ` ${formatOhms(c.props.ohms)}`;
      if (c.type === 'led') d += ` ${LED_COLORS[c.props.color].name}, Vf≈${LED_COLORS[c.props.color].vf}V`;
      if (c.type === 'pot') d += ` ${formatOhms(c.props.ohms)} موضع ${(c.props.pos * 100).toFixed(0)}%`;
      if (c.type === 'button') d += c.props.pressed ? ' مضغوط' : ' غير مضغوط';
      d += ')';
      if (c.type === 'led') d += ` الأنود(+)=${L(c.t[0])}، الكاثود(−)=${L(c.t[1])}`;
      else if (c.type === 'buzzer') d += ` الموجب=${L(c.t[0])}، السالب=${L(c.t[1])}`;
      else if (c.type === 'pot') d += ` الأطراف: ${L(c.t[0])} | الأوسط(Wiper)=${L(c.t[1])} | ${L(c.t[2])}`;
      else d += ` بين ${L(c.t[0])} و ${L(c.t[1])}`;
      if (c.burned) d += ' — محترقة!';
      else if (c.type !== 'wire') d += ` | تيار ${formatI(st.i || 0)}، ${st.floating ? 'طرف عائم (غير موصول بمسار مغلق لمصدر)' : `جهد ${(st.v || 0).toFixed(2)}V`}${c.type === 'led' ? (st.active ? '، مضيء' : '، مطفأ') : ''}`;
      else if (Math.abs(st.i || 0) > 1e-4) d += ` | تيار ${formatI(st.i)}`;
      lines.push(d);
    }
    // الشبكات المستخدمة
    const nets = new Map();
    for (const c of this.components) c.t.forEach((t, i) => { const n = this.netOf(t); (nets.get(n) || nets.set(n, []).get(n)).push(`${c.id}${c.t.length > 1 ? '[' + (i + 1) + ']' : ''}`); });
    lines.push('\nالعُقد الكهربائية (ما هو متصل ببعض):');
    for (const [n, list] of nets) {
      const v = this.voltageAt(n);
      lines.push(`  • ${netLabel(n)}: ${list.join('، ')}${v != null ? ` — ${v.toFixed(2)}V` : ' — عائمة (بدون مسار لمصدر)'}${list.length === 1 && n.startsWith('bb:') ? ' ⚠ طرف معلّق غير متصل بشيء' : ''}`);
    }
    if (r?.warnings.length) { lines.push('\nتنبيهات المحاكي الحالية:'); r.warnings.forEach((w) => lines.push('  ! ' + w.msg)); }
    const ev = this.events.slice(-12).map((e) => `${new Date(e.t).toLocaleTimeString('en-GB')} ${e.type} ${e.id || ''} ${e.msg || e.what || ''} ${e.at || ''} ${e.peak_mA ? e.peak_mA + 'mA' : ''}`);
    if (ev.length) lines.push('\nآخر الأحداث:\n' + ev.join('\n'));
    return lines.join('\n');
  }
}

export function netLabel(n) {
  let m;
  if ((m = n.match(/^bb:T(\d+)$/))) return `عمود ${m[1]} (a–e)`;
  if ((m = n.match(/^bb:B(\d+)$/))) return `عمود ${m[1]} (f–j)`;
  const rails = { 'bb:TN': 'خط السالب العلوي', 'bb:TP': 'خط الموجب العلوي', 'bb:BP': 'خط الموجب السفلي', 'bb:BN': 'خط السالب السفلي' };
  if (rails[n]) return rails[n];
  if (n.startsWith('ard:')) return 'أردوينو ' + n.slice(4);
  if (n.startsWith('pi:')) return 'راسبيري ' + n.slice(3);
  if (n === 'bat:+') return 'البطارية +'; if (n === 'bat:-') return 'البطارية −';
  return n;
}

export const EXAMPLES = {
  battery: { name: 'LED مع بطارية', data: { battery: { v: 9 }, components: [
    { id: 'W1', type: 'wire', t: ['bat:+', 'bb:bp1'], props: { color: 'red' } },
    { id: 'W2', type: 'wire', t: ['bat:-', 'bb:bn1'], props: { color: 'black' } },
    { id: 'W3', type: 'wire', t: ['bb:bp6', 'bb:j8'], props: { color: 'red' } },
    { id: 'R1', type: 'resistor', t: ['bb:g8', 'bb:g12'], props: { ohms: 470 } },
    { id: 'LED1', type: 'led', t: ['bb:f12', 'bb:f13'], props: { color: 'red' } },
    { id: 'W4', type: 'wire', t: ['bb:j13', 'bb:bn12'], props: { color: 'black' } },
  ] } },
  arduinoBlink: { name: 'أردوينو: وميض', code: 'blink', data: { components: [
    { id: 'W1', type: 'wire', t: ['ard:D13', 'bb:a6'], props: { color: 'yellow' } },
    { id: 'R1', type: 'resistor', t: ['bb:c6', 'bb:c10'], props: { ohms: 220 } },
    { id: 'LED1', type: 'led', t: ['bb:d10', 'bb:d11'], props: { color: 'green' } },
    { id: 'W2', type: 'wire', t: ['bb:a11', 'bb:tn9'], props: { color: 'black' } },
    { id: 'W3', type: 'wire', t: ['ard:GND1', 'bb:tn1'], props: { color: 'black' } },
  ] } },
  arduinoButton: { name: 'أردوينو: زر و LED', code: 'button', data: { components: [
    { id: 'W1', type: 'wire', t: ['ard:D13', 'bb:a6'], props: { color: 'yellow' } },
    { id: 'R1', type: 'resistor', t: ['bb:c6', 'bb:c10'], props: { ohms: 330 } },
    { id: 'LED1', type: 'led', t: ['bb:d10', 'bb:d11'], props: { color: 'red' } },
    { id: 'W2', type: 'wire', t: ['bb:a11', 'bb:tn9'], props: { color: 'black' } },
    { id: 'W3', type: 'wire', t: ['ard:GND1', 'bb:tn1'], props: { color: 'black' } },
    { id: 'SW1', type: 'button', t: ['bb:e18', 'bb:f20'], props: {} },
    { id: 'W4', type: 'wire', t: ['ard:D2', 'bb:a18'], props: { color: 'blue' } },
    { id: 'W5', type: 'wire', t: ['bb:j20', 'bb:bn18'], props: { color: 'black' } },
    { id: 'W6', type: 'wire', t: ['bb:tn20', 'bb:bn22'], props: { color: 'black' } },
  ] } },
  arduinoPot: { name: 'أردوينو: بوتنشيوميتر', code: 'pot', data: { components: [
    { id: 'POT1', type: 'pot', t: ['bb:e14', 'bb:e15', 'bb:e16'], props: { ohms: 10000, pos: 0.5 } },
    { id: 'W1', type: 'wire', t: ['ard:5V', 'bb:a14'], props: { color: 'red' } },
    { id: 'W2', type: 'wire', t: ['ard:A0', 'bb:a15'], props: { color: 'yellow' } },
    { id: 'W3', type: 'wire', t: ['ard:GND2', 'bb:a16'], props: { color: 'black' } },
    { id: 'W4', type: 'wire', t: ['ard:D9', 'bb:a4'], props: { color: 'green' } },
    { id: 'R1', type: 'resistor', t: ['bb:c4', 'bb:c8'], props: { ohms: 220 } },
    { id: 'LED1', type: 'led', t: ['bb:d8', 'bb:d9'], props: { color: 'blue' } },
    { id: 'W5', type: 'wire', t: ['bb:a9', 'bb:tn8'], props: { color: 'black' } },
    { id: 'W6', type: 'wire', t: ['ard:GND1', 'bb:tn1'], props: { color: 'black' } },
  ] } },
  traffic: { name: 'أردوينو: إشارة مرور', code: 'traffic', data: { components: [
    { id: 'W1', type: 'wire', t: ['ard:D12', 'bb:a4'], props: { color: 'red' } },
    { id: 'W2', type: 'wire', t: ['ard:D11', 'bb:a10'], props: { color: 'yellow' } },
    { id: 'W3', type: 'wire', t: ['ard:D10', 'bb:a16'], props: { color: 'green' } },
    { id: 'R1', type: 'resistor', t: ['bb:c4', 'bb:c7'], props: { ohms: 220 } },
    { id: 'R2', type: 'resistor', t: ['bb:c10', 'bb:c13'], props: { ohms: 220 } },
    { id: 'R3', type: 'resistor', t: ['bb:c16', 'bb:c19'], props: { ohms: 220 } },
    { id: 'LED1', type: 'led', t: ['bb:d7', 'bb:d8'], props: { color: 'red' } },
    { id: 'LED2', type: 'led', t: ['bb:d13', 'bb:d14'], props: { color: 'yellow' } },
    { id: 'LED3', type: 'led', t: ['bb:d19', 'bb:d20'], props: { color: 'green' } },
    { id: 'W4', type: 'wire', t: ['bb:a8', 'bb:tn7'], props: { color: 'black' } },
    { id: 'W5', type: 'wire', t: ['bb:a14', 'bb:tn13'], props: { color: 'black' } },
    { id: 'W6', type: 'wire', t: ['bb:a20', 'bb:tn19'], props: { color: 'black' } },
    { id: 'W7', type: 'wire', t: ['ard:GND1', 'bb:tn1'], props: { color: 'black' } },
  ] } },
  piBlink: { name: 'راسبيري: وميض GPIO17', piCode: 'blink', data: { components: [
    { id: 'W1', type: 'wire', t: ['pi:11', 'bb:a25'], props: { color: 'yellow' } },
    { id: 'R1', type: 'resistor', t: ['bb:c25', 'bb:c21'], props: { ohms: 330 } },
    { id: 'LED1', type: 'led', t: ['bb:d21', 'bb:d20'], props: { color: 'red' } },
    { id: 'W2', type: 'wire', t: ['bb:a20', 'bb:tn19'], props: { color: 'black' } },
    { id: 'W3', type: 'wire', t: ['pi:9', 'bb:tn28'], props: { color: 'black' } },
  ] } },
  piButton: { name: 'راسبيري: زر و LED', piCode: 'button', data: { components: [
    { id: 'W1', type: 'wire', t: ['pi:11', 'bb:a25'], props: { color: 'yellow' } },
    { id: 'R1', type: 'resistor', t: ['bb:c25', 'bb:c21'], props: { ohms: 330 } },
    { id: 'LED1', type: 'led', t: ['bb:d21', 'bb:d20'], props: { color: 'green' } },
    { id: 'W2', type: 'wire', t: ['bb:a20', 'bb:tn19'], props: { color: 'black' } },
    { id: 'W3', type: 'wire', t: ['pi:9', 'bb:tn28'], props: { color: 'black' } },
    { id: 'SW1', type: 'button', t: ['bb:e12', 'bb:f14'], props: {} },
    { id: 'W4', type: 'wire', t: ['pi:13', 'bb:a12'], props: { color: 'blue' } },
    { id: 'W5', type: 'wire', t: ['bb:j14', 'bb:bn12'], props: { color: 'black' } },
    { id: 'W6', type: 'wire', t: ['pi:14', 'bb:bn20'], props: { color: 'black' } },
  ] } },
};
