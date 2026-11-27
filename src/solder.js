// ومضة — ورشة اللحام: مشاريع PCB حقيقية (تركيب ← قلب ← لحام ← قص ← اختبار) + لوحة تدريب
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { glowTexture, M, mat, makeBattery, canvasTex } from './models.js';
import { kicad, atPin1, K } from './kicad.js';
import { PROJECTS, reverseMap } from './projects.js';
import { LED_COLORS } from './sim.js';

const ROOM = 25;
const T = 0.63;           // سماكة اللوحة 1.6mm
const BOARD_Y = 7;        // ارتفاع مركز اللوحة فوق الحصيرة (على الحامل)
const PROTRUDE = 3.0;     // طول الأرجل البارزة قبل القص
export const SOLDERS = {
  leaded: { name: 'قصدير بالرصاص 60/40', melt: 188, ideal: [320, 360] },
  leadfree: { name: 'خالٍ من الرصاص SAC305', melt: 217, ideal: [350, 380] },
};
export const PHASES = [
  { id: 'insert', name: 'تركيب', icon: '🧩' },
  { id: 'solder', name: 'لحام', icon: '🔥' },
  { id: 'trim', name: 'قص الأرجل', icon: '✂️' },
  { id: 'test', name: 'اختبار', icon: '⚡' },
];

export class SolderBench {
  constructor(app) {
    this.app = app;
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(40, 1, 0.1, 500);
    this.camera.position.set(-5, 30, 28);
    this.setTemp = 340; this.solderType = 'leaded';
    this.tipTemp = ROOM; this.powered = true; this.oxid = 0; this.tinned = 0;
    this.feeding = false; this.touching = false; this.pointer = null;
    this.joints = []; this.smoke = []; this.debris = [];
    this.stats = { boards: 0 };
    this.listeners = {};
    this.tool = 'iron';
    this.inputs = { pressed: false, light: 0.9 };
    this.build();
    this.loadProject('practice');
  }
  on(e, f) { (this.listeners[e] ||= []).push(f); }
  emit(e, ...a) { (this.listeners[e] || []).forEach((f) => f(...a)); }

  // ——————————————————————————— المشهد الثابت
  build() {
    const s = this.scene;
    const sky = canvasTex(16, 512, (c) => { const g = c.createLinearGradient(0, 0, 0, 512); g.addColorStop(0, '#cfe6ff'); g.addColorStop(1, '#ffe6c4'); c.fillStyle = g; c.fillRect(0, 0, 16, 512); });
    s.background = sky;
    s.add(new THREE.HemisphereLight(0xeaf2ff, 0x40352a, 0.7));
    const key = new THREE.DirectionalLight(0xfff4e6, 2.3); key.position.set(14, 40, 18); key.castShadow = true;
    key.shadow.mapSize.set(2048, 2048); Object.assign(key.shadow.camera, { left: -30, right: 30, top: 30, bottom: -30 }); key.shadow.bias = -0.0004; s.add(key);
    const rim = new THREE.DirectionalLight(0x9fc2ff, 0.7); rim.position.set(-22, 16, -20); s.add(rim);
    // حصيرة سيليكون مقاومة للحرارة
    const matTex = canvasTex(1024, 1024, (g) => {
      g.fillStyle = '#2d6aa8'; g.fillRect(0, 0, 1024, 1024);
      g.strokeStyle = 'rgba(255,255,255,0.13)'; g.lineWidth = 2; for (let i = 0; i < 1024; i += 32) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, 1024); g.stroke(); g.beginPath(); g.moveTo(0, i); g.lineTo(1024, i); g.stroke(); }
      g.fillStyle = 'rgba(255,255,255,0.3)'; g.font = 'bold 40px sans-serif'; g.fillText('SILICONE SOLDERING MAT  •  500°C', 40, 990);
      for (let i = 0; i < 8; i++) { g.strokeStyle = 'rgba(255,255,255,0.25)'; g.strokeRect(780 + (i % 4) * 56, 60 + Math.floor(i / 4) * 56, 44, 44); }
    });
    const mt = new THREE.Mesh(new RoundedBoxGeometry(92, 0.6, 72, 2, 0.3), new THREE.MeshStandardMaterial({ map: matTex, roughness: 0.85 }));
    mt.position.y = -0.3; mt.receiveShadow = true; s.add(mt);
    // حامل اللوحة (الأيدي المساعدة)
    const steel = mat('steel', { color: 0x9aa1aa, metalness: 1, roughness: 0.3 });
    for (const x of [-16, 16]) {
      const base = new THREE.Mesh(new RoundedBoxGeometry(5, 1.2, 7, 2, 0.3), M.blackPlastic()); base.position.set(x, 0.6, 0); base.castShadow = true; s.add(base);
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, BOARD_Y, 14), steel); post.position.set(x, BOARD_Y / 2, 0); post.castShadow = true; s.add(post);
      const clamp = new THREE.Mesh(new RoundedBoxGeometry(2.4, 2.2, 4.2, 2, 0.2), mat('clampred', { color: 0xc62828, roughness: 0.5 })); clamp.position.set(x - Math.sign(x) * 1.4, BOARD_Y, 0); clamp.castShadow = true; s.add(clamp);
    }
    this.pcb = new THREE.Group(); this.pcb.position.y = BOARD_Y; s.add(this.pcb);
    // الكاوية
    this.iron = new THREE.Group();
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.28, 2.4, 20), mat('tip', { color: 0xb8bcc4, metalness: 1, roughness: 0.25 }));
    tip.rotation.x = Math.PI; tip.position.y = 1.2; this.tipMesh = tip; this.iron.add(tip);
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 5, 20), M.metal()); shaft.position.y = 4.9; this.iron.add(shaft);
    const nut = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.62, 0.8, 20), mat('nut', { color: 0x8c9096, metalness: 1, roughness: 0.35 })); nut.position.y = 7.6; this.iron.add(nut);
    const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 0.75, 5.2, 24), mat('grip', { color: 0x2b6cff, roughness: 0.6 })); grip.position.y = 10.6; this.iron.add(grip);
    for (let i = 0; i < 6; i++) { const r = new THREE.Mesh(new THREE.TorusGeometry(0.88, 0.07, 6, 24), M.black()); r.rotation.x = Math.PI / 2; r.position.y = 8.8 + i * 0.7; this.iron.add(r); }
    const back = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.4, 2.4, 20), M.black()); back.position.y = 14.4; this.iron.add(back);
    const cable = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new THREE.Vector3(0, 15.4, 0), new THREE.Vector3(0, 19, 1), new THREE.Vector3(2, 24, 6), new THREE.Vector3(8, 26, 14)]), 30, 0.25, 8), M.black()); this.iron.add(cable);
    this.iron.traverse((o) => (o.castShadow = true));
    this.tipGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), color: 0xff6a20, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }));
    this.tipGlow.scale.setScalar(2.2); this.tipGlow.position.y = 0.3; this.iron.add(this.tipGlow);
    this.tipBlob = new THREE.Mesh(new THREE.SphereGeometry(0.3, 16, 12), mat('blob', { color: 0xdfe3e8, metalness: 1, roughness: 0.1 }));
    this.tipBlob.position.y = 0.15; this.tipBlob.visible = false; this.iron.add(this.tipBlob);
    this.iron.rotation.set(-0.5, 0, -0.55);
    this.ironPark = new THREE.Vector3(26, 6.5, 9);
    this.iron.position.copy(this.ironPark);
    s.add(this.iron);
    // القطّاعة (تظهر في مرحلة القص)
    this.cutter = new THREE.Group();
    const rubber = mat('cutrubber', { color: 0xd8262e, roughness: 0.6 });
    for (const sg of [-1, 1]) {
      const hp = [new THREE.Vector3(0, 0, 0), new THREE.Vector3(sg * 0.6, 2.5, 1.2), new THREE.Vector3(sg * 1.6, 6, 2.6), new THREE.Vector3(sg * 2.2, 9.5, 3.6)];
      const h = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(hp), 24, 0.55, 10), rubber); this.cutter.add(h);
      const jaw = new THREE.Mesh(new THREE.ConeGeometry(0.6, 2.4, 4), steel); jaw.position.set(sg * 0.25, -1, -0.2); jaw.rotation.x = Math.PI; this.cutter.add(jaw);
    }
    this.cutter.traverse((o) => (o.castShadow = true));
    this.cutter.visible = false; s.add(this.cutter);
    // سلك القصدير
    this.wireMat = mat('solderwire', { color: 0xc9ced6, metalness: 1, roughness: 0.3 });
    this.wire = new THREE.Mesh(new THREE.BufferGeometry(), this.wireMat); this.wire.castShadow = true; s.add(this.wire);
    const spool = new THREE.Mesh(new THREE.CylinderGeometry(3, 3, 2.6, 32), mat('spool', { color: 0xd23a2a, roughness: 0.5 })); spool.rotation.z = Math.PI / 2; spool.position.set(-27, 3, -12); spool.castShadow = true; s.add(spool);
    const core = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 2.2, 2.7, 32), this.wireMat); core.rotation.z = Math.PI / 2; core.position.copy(spool.position); s.add(core);
    // حامل الكاوية والإسفنجة
    const stand = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 2.2, 6, 24, 1, true), mat('coil', { color: 0x6f747a, metalness: 1, roughness: 0.4, side: THREE.DoubleSide })); stand.position.set(28, 4, 10); stand.rotation.z = 0.9; s.add(stand);
    const sbase = new THREE.Mesh(new RoundedBoxGeometry(10, 1.4, 8, 2, 0.3), M.blackPlastic()); sbase.position.set(28, 0.7, 12); sbase.castShadow = true; s.add(sbase);
    const sponge = new THREE.Mesh(new RoundedBoxGeometry(5, 1.2, 4, 2, 0.3), mat('sponge', { color: 0xf2c94c, roughness: 0.95 })); sponge.position.set(27, 1.8, 13.5); s.add(sponge);
    // المحطة
    this.station = new THREE.Group();
    const st = new THREE.Mesh(new RoundedBoxGeometry(12, 7, 8, 3, 0.5), mat('station', { color: 0x23262d, roughness: 0.5 })); st.position.y = 3.5; st.castShadow = true; this.station.add(st);
    this.lcdCanvas = document.createElement('canvas'); this.lcdCanvas.width = 512; this.lcdCanvas.height = 256;
    this.lcdTex = new THREE.CanvasTexture(this.lcdCanvas); this.lcdTex.colorSpace = THREE.SRGBColorSpace;
    const lcd = new THREE.Mesh(new THREE.PlaneGeometry(8, 4), new THREE.MeshBasicMaterial({ map: this.lcdTex })); lcd.position.set(0, 4.2, 4.01); this.station.add(lcd);
    this.station.position.set(-27, 0, 12); this.station.rotation.y = 0.35; s.add(this.station);
    // بطارية الاختبار
    this.battery = makeBattery(); this.battery.rotation.set(Math.PI / 2, 0, 0); this.battery.position.set(4, 3.45, -31); this.battery.visible = false; s.add(this.battery);
    this.clipWires = new THREE.Group(); s.add(this.clipWires);
    this.hl = new THREE.Group(); s.add(this.hl);
  }

  // ——————————————————————————— تحميل مشروع
  loadProject(id) {
    const P = PROJECTS.find((p) => p.id === id) || PROJECTS[0];
    this.project = P;
    for (const o of [...this.pcb.children]) { this.pcb.remove(o); o.traverse((x) => x.geometry?.dispose?.()); }
    this.joints = []; this.parts = {}; this.debris.forEach((d) => this.scene.remove(d.mesh)); this.debris = [];
    this.powerOn = false; this.batteryOn = false; this.battery.visible = false; this.clearClips();
    this.selected = null; this.tipBlob.visible = false; this.tinned = 0;
    this.stats.boards++;
    // جدول الأطراف ← الشبكات
    this.netOfPin = {};
    for (const n in P.nets) for (const r of P.nets[n]) this.netOfPin[r] = n;
    this.buildBoard();
    // الكيس
    const bag = new Map();
    for (const part of P.parts) {
      const key = part.type + '|' + part.value;
      if (!bag.has(key)) bag.set(key, { key, type: part.type, value: part.value, color: part.color, ohms: part.ohms, refs: [], placed: 0 });
      bag.get(key).refs.push(part.ref);
      this.parts[part.ref] = { def: part, placed: false, reversed: false, obj: null, joints: [], anim: 0 };
    }
    this.bag = [...bag.values()];
    if (P.practice) {
      for (const part of P.parts) this.place(part.ref, 0, true);
      this.pcb.rotation.z = Math.PI; this.flipped = true; this.phase = 'solder';
    } else { this.pcb.rotation.z = 0; this.flipped = false; this.phase = 'insert'; }
    this.flipAnim = null;
    this.setTool(this.phase === 'insert' ? 'hand' : 'iron');
    this.emit('project', P);
    this.emit('update');
  }
  newBoard() { this.loadProject(this.project?.id || 'practice'); }

  buildBoard() {
    const P = this.project; const [W, D] = P.size;
    this.W = W; this.D = D;
    const PXU = 64;
    const X = (x) => (x + W / 2) * PXU, Z = (z) => (z + D / 2) * PXU;
    const allPads = P.parts.flatMap((p) => p.pads.map((q, i) => ({ part: p, i, x: q[0], z: q[1] })));
    const padNet = (p, i) => this.netOfPin[`${p.ref}.${i}`];
    // ——— الوجه العلوي: قناع لحام + طباعة بيضاء
    const top = canvasTex(W * PXU, D * PXU, (c, w, h) => {
      const g = c.createLinearGradient(0, 0, w, h); g.addColorStop(0, '#1d7a46'); g.addColorStop(1, '#176a3c');
      c.fillStyle = g; c.fillRect(0, 0, w, h);
      // مسارات تحت القناع (تظهر خفيفة من الأعلى)
      c.strokeStyle = 'rgba(70,170,100,0.35)'; c.lineWidth = 0.55 * PXU; c.lineCap = 'round'; c.lineJoin = 'round';
      this.drawTraces(c, X, Z, true);
      c.strokeStyle = '#f3f6f2'; c.fillStyle = '#f3f6f2'; c.lineWidth = 5; c.textAlign = 'center'; c.textBaseline = 'middle';
      for (const p of P.parts) this.drawSilk(c, p, X, Z, PXU);
      c.font = `bold ${0.7 * PXU}px sans-serif`; c.textAlign = 'right';
      c.fillText(P.practice ? 'WAMDA TRAINER' : `WAMDA KIT • ${P.title.replace(/[^\x20-\x7E]/g, '').trim() || P.id.toUpperCase()}`, w - 0.6 * PXU, h - 0.6 * PXU);
      c.textAlign = 'left'; c.font = `${0.45 * PXU}px monospace`; c.fillText('REV 1.0  ⚡ ' + P.id.toUpperCase(), 0.6 * PXU, h - 0.55 * PXU);
      // ثقوب التثبيت
      for (const [mx, mz] of [[-W / 2 + 1, -D / 2 + 1], [W / 2 - 1, -D / 2 + 1], [-W / 2 + 1, D / 2 - 1], [W / 2 - 1, D / 2 - 1]]) {
        c.fillStyle = '#c9ced4'; c.beginPath(); c.arc(X(mx), Z(mz), 0.55 * PXU, 0, Math.PI * 2); c.fill(); c.fillStyle = '#0c2a18'; c.beginPath(); c.arc(X(mx), Z(mz), 0.3 * PXU, 0, Math.PI * 2); c.fill();
      }
      for (const a of allPads) this.drawPad(c, X(a.x), Z(a.z), PXU, a.i === 0 && a.part.pads.length > 1 && a.part.type !== 'resistor' && a.part.type !== 'button' && a.part.type !== 'header');
    });
    // ——— الوجه السفلي: مسارات نحاسية واضحة
    const bot = canvasTex(W * PXU, D * PXU, (c, w, h) => {
      c.fillStyle = '#176a3c'; c.fillRect(0, 0, w, h);
      c.save(); c.translate(w, 0); c.scale(-1, 1); // مرآة لأن اللوحة مقلوبة حول المحور Z
      c.strokeStyle = '#2f9a5a'; c.lineWidth = 0.6 * PXU; c.lineCap = 'round'; c.lineJoin = 'round';
      this.drawTraces(c, X, Z, false);
      c.strokeStyle = 'rgba(255,255,255,0.06)'; c.lineWidth = 0.6 * PXU - 6; this.drawTraces(c, X, Z, false);
      for (const a of allPads) this.drawPad(c, X(a.x), Z(a.z), PXU, false);
      c.restore();
      c.fillStyle = '#e8efe9'; c.font = `bold ${0.55 * PXU}px sans-serif`; c.textAlign = 'center';
      c.fillText('BOTTOM • SOLDER SIDE', w / 2, h - 0.6 * PXU);
    });
    const side = new THREE.MeshStandardMaterial({ color: 0xcdb57d, roughness: 0.7 });
    const topM = new THREE.MeshPhysicalMaterial({ map: top, roughness: 0.45, clearcoat: 0.45, clearcoatRoughness: 0.35 });
    const botM = new THREE.MeshPhysicalMaterial({ map: bot, roughness: 0.45, clearcoat: 0.45, clearcoatRoughness: 0.35 });
    // BoxGeometry: [px, nx, py, ny, pz, nz]
    const board = new THREE.Mesh(new RoundedBoxGeometry(W, T, D, 1, 0.05), [side, side, topM, botM, side, side]);
    board.castShadow = true; board.receiveShadow = true; this.pcb.add(board);
    // وسادات معدنية ثلاثية الأبعاد على الوجهين
    const padM = mat('hasl', { color: 0xd5d9de, metalness: 1, roughness: 0.25 });
    const padGeo = new THREE.CylinderGeometry(0.4, 0.4, 0.04, 24);
    const holeM = mat('padhole', { color: 0x0a0a0a, roughness: 1 });
    const holeGeo = new THREE.CylinderGeometry(0.17, 0.17, 0.05, 12);
    for (const a of allPads) for (const sgn of [1, -1]) {
      const pm = new THREE.Mesh(padGeo, padM); pm.position.set(a.x, sgn * (T / 2 + 0.02), a.z); pm.receiveShadow = true; this.pcb.add(pm);
      const hm = new THREE.Mesh(holeGeo, holeM); hm.position.set(a.x, sgn * (T / 2 + 0.025), a.z); this.pcb.add(hm);
    }
  }
  drawPad(c, x, z, PXU, square) {
    c.fillStyle = '#d5d9de';
    if (square) c.fillRect(x - 0.42 * PXU, z - 0.42 * PXU, 0.84 * PXU, 0.84 * PXU);
    else { c.beginPath(); c.arc(x, z, 0.42 * PXU, 0, Math.PI * 2); c.fill(); }
    c.fillStyle = '#111'; c.beginPath(); c.arc(x, z, 0.17 * PXU, 0, Math.PI * 2); c.fill();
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
      case 'header': c.strokeRect(X(minx - 0.5), Z(cz - 0.5), (maxx - minx + 1) * U, U); label(p.ref, cx, cz + 1.0, 0.42); break;
    }
  }

  // ——————————————————————————— التركيب
  setTool(t) {
    this.tool = t;
    this.cutter.visible = t === 'cutter';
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
    for (const ref in this.parts) {
      this.parts[ref].def.pads.forEach((q, i) => { const d = Math.hypot(q[0] - this.pointerLocal.x, q[1] - this.pointerLocal.z); if (d < bd) { bd = d; best = { ref, pad: i }; } });
    }
    return best;
  }
  clickInsert() {
    const hit = this.partAtPointer();
    if (!hit) return;
    const P = this.parts[hit.ref];
    if (P.placed) {
      if (P.joints.some((j) => j.solder > 0.2)) return this.emit('toast', `${hit.ref} ملحومة — لازم تفك لحامها بالشفاط أولاً`, 'warn');
      this.unplace(hit.ref); this.emit('toast', `رجّعت ${hit.ref} للكيس`, 'info'); return;
    }
    if (!this.selected) return this.emit('toast', `هذا مكان ${hit.ref} (${P.def.value}) — اختر القطعة المناسبة من الكيس أولاً`, 'info');
    if (!this.selected.refs.includes(hit.ref)) {
      const want = this.bag.find((b) => b.refs.includes(hit.ref));
      return this.emit('toast', `القطعة اللي بيدك ${this.selected.value} — هذا المكان مكتوب عليه ${hit.ref} = ${want.value}`, 'warn', { ask: true });
    }
    const d = P.def;
    // الوسادة اللي تنقرها = مكان الطرف الأول (الدبوس 1) — هكذا يتحدد الاتجاه
    let reversed = false;
    if (d.polar) reversed = d.type === 'ic' ? hit.pad >= 4 : hit.pad === d.pads.length - 1;
    this.place(hit.ref, reversed);
    this.emit('sound', 'click');
    const b = this.selected; if (b.refs.every((r) => this.parts[r].placed)) this.selected = null;
    this.renderHighlights();
    this.emit('update');
  }
  place(ref, reversed, instant = false) {
    const P = this.parts[ref], d = P.def;
    P.placed = true; P.reversed = !!reversed;
    // النموذج
    let body = null;
    if (d.type === 'led') {
      const info = LED_COLORS[d.color || 'red'];
      P.ledMat = new THREE.MeshPhysicalMaterial({ color: new THREE.Color(info.hex).lerp(new THREE.Color(0xffffff), 0.12), roughness: 0.08, transparent: true, opacity: 0.68, emissive: info.hex, emissiveIntensity: 0, clearcoat: 1 });
      body = kicad(d.model, { body: P.ledMat });
    } else body = kicad(d.model);
    if (body && d.type === 'resistor') this.addBands(body, d.ohms);
    let obj;
    const pads = d.pads;
    if (d.type === 'ic') {
      const o = reversed ? pads[4] : pads[0];
      obj = atPin1(body || new THREE.Group(), o[0], T / 2, o[1], reversed ? Math.PI : 0);
    } else if (d.rotY != null) obj = atPin1(body || new THREE.Group(), pads[0][0], T / 2, pads[0][1], d.rotY);
    else if (d.type === 'button') obj = atPin1(body || new THREE.Group(), pads[0][0], T / 2, pads[0][1], 0);
    else {
      const a = reversed ? pads[pads.length - 1] : pads[0], b = reversed ? pads[0] : pads[pads.length - 1];
      obj = atPin1(body || new THREE.Group(), a[0], T / 2, a[1], -Math.atan2(b[1] - a[1], b[0] - a[0]));
    }
    obj.userData.ref = ref;
    if (d.type === 'led') {
      const info = LED_COLORS[d.color || 'red'];
      P.glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), color: info.hex, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }));
      P.glow.position.set(0.5, 3.2, 0); P.glow.scale.setScalar(5); body?.add(P.glow);
    }
    this.pcb.add(obj); P.obj = obj;
    P.anim = instant ? 1 : 0; obj.userData.finalY = obj.position.y;
    if (!instant) obj.position.y += 9;
    // الأرجل البارزة من الخلف + مفاصل اللحام
    P.joints = pads.map((q, i) => this.makeJoint(ref, i, q[0], q[1]));
  }
  addBands(body, ohms) {
    const bb = new THREE.Box3().setFromObject(body);
    let pts = []; body.traverse((o) => { if (o.isMesh && o.userData.kmat === 'k_e1b57d') { o.geometry.computeBoundingBox(); pts.push(o.geometry.boundingBox); } });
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
    for (const j of P.joints) { this.pcb.remove(j.group); this.joints.splice(this.joints.indexOf(j), 1); }
    P.joints = []; P.placed = false; P.obj = null;
    this.renderHighlights(); this.emit('update');
  }
  makeJoint(ref, i, x, z) {
    const d = this.parts[ref].def;
    const g = new THREE.Group(); g.position.set(x, -T / 2, z); g.rotation.x = Math.PI;
    const ring = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.46, 0.06, 28), new THREE.MeshStandardMaterial({ color: 0xd9dde2, metalness: 1, roughness: 0.25 }));
    ring.position.y = 0.03; ring.receiveShadow = true; g.add(ring);
    const legM = mat('legtin', { color: 0xc9ced5, metalness: 1, roughness: 0.25 });
    const thick = d.type === 'ic' || d.type === 'header' ? 0.1 : d.type === 'terminal' ? 0.16 : 0.09;
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(thick, thick, 1, 10), legM);
    const prot = d.type === 'ic' || d.type === 'header' || d.type === 'terminal' || d.type === 'button' ? 0.9 : PROTRUDE;
    leg.scale.y = prot; leg.position.y = prot / 2; leg.castShadow = true; g.add(leg);
    const blobMat = new THREE.MeshStandardMaterial({ color: 0xd4d9df, metalness: 1, roughness: 0.15, emissive: 0xff6a00, emissiveIntensity: 0 });
    const blob = new THREE.Mesh(new THREE.BufferGeometry(), blobMat); blob.castShadow = true; g.add(blob);
    const heat = new THREE.Mesh(new THREE.RingGeometry(0.5, 0.75, 28), new THREE.MeshBasicMaterial({ color: 0xff5a1f, transparent: true, opacity: 0, depthWrite: false }));
    heat.rotation.x = -Math.PI / 2; heat.position.y = 0.07; g.add(heat);
    this.pcb.add(g);
    const names = d.padNames ? d.padNames : null;
    const label = '\u2066' + `${ref}-${names ? names[this.parts[ref].reversed && d.polar ? reverseMap(d)[i] : i] : i + 1}` + '\u2069';
    const j = { ref, pin: i, x, z, i: this.joints.length, label, group: g, ring, leg, legLen: prot, trimmed: prot < 1.5, blob, blobMat, heat, temp: ROOM, solder: 0, cold: 0, flux: 0, burn: 0, contact: 0, bridged: false, lastVol: -1, score: null, issues: [] };
    this.joints.push(j);
    return j;
  }

  // ——————————————————————————— القلب
  flip(toBottom) {
    const to = toBottom ? Math.PI : 0;
    if (Math.abs(this.pcb.rotation.z - to) < 1e-3 && !this.flipAnim) { this.flipped = toBottom; return; }
    this.flipAnim = { from: this.pcb.rotation.z, to, t: 0 };
    this.flipped = toBottom;
    this.emit('sound', 'flip');
  }
  setPhase(ph) {
    this.phase = ph;
    if (ph === 'insert') { this.flip(false); this.setTool('hand'); }
    if (ph === 'solder') { if (!this.flipped) this.flip(true); this.setTool('iron'); }
    if (ph === 'trim') { if (!this.flipped) this.flip(true); this.setTool('cutter'); }
    if (ph === 'test') { if (this.flipped) this.flip(false); this.setTool('hand'); }
    this.selected = null; this.renderHighlights();
    this.emit('update');
  }

  // ——————————————————————————— المؤشر
  setPointer(x, y) {
    const r = this.app.renderer.domElement.getBoundingClientRect();
    const v = new THREE.Vector2((x / r.width) * 2 - 1, -(y / r.height) * 2 + 1);
    const rc = new THREE.Raycaster(); rc.setFromCamera(v, this.camera);
    const p = new THREE.Vector3();
    const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -(BOARD_Y + T / 2));
    if (rc.ray.intersectPlane(plane, p)) {
      p.x = THREE.MathUtils.clamp(p.x, -20, 20); p.z = THREE.MathUtils.clamp(p.z, -13, 13);
      this.pointer = p;
      this.pointerLocal = this.pcb.worldToLocal(p.clone());
    }
  }
  jointWorld(j) { return this.pcb.localToWorld(new THREE.Vector3(j.x, this.flipped ? -T / 2 : T / 2, j.z)); }
  nearest() {
    if (!this.pointerLocal || !this.flipped || this.flipAnim) return null;
    let best = null, bd = 0.85;
    for (const j of this.joints) { const d = Math.hypot(j.x - this.pointerLocal.x, j.z - this.pointerLocal.z); if (d < bd) { bd = d; best = j; } }
    return best;
  }
  pointerDown() {
    if (this.phase === 'insert' || (this.phase === 'test' && !this.flipped)) {
      if (this.phase === 'insert') return this.clickInsert();
      const hit = this.partAtPointer();
      if (hit && this.parts[hit.ref].def.type === 'button') { this.inputs.pressed = true; this.pressRef = hit.ref; this.pressAnim(true); }
      return;
    }
    if (this.tool === 'cutter') return this.cut();
    if (!this.flipped) return this.emit('toast', 'اللحام يكون من الوجه الخلفي — اقلب اللوحة أولاً 🔄', 'info');
    this.touching = true;
  }
  pointerUp() { this.touching = false; if (this.pressRef) { this.inputs.pressed = false; this.pressAnim(false); this.pressRef = null; } }
  pressAnim(v) { const P = this.parts[this.pressRef]; if (P?.obj) P.obj.position.y = P.obj.userData.finalY - (v ? 0.1 : 0); }

  // ——————————————————————————— القص
  cut() {
    const j = this.nearest();
    if (!j) return;
    if (j.trimmed) return this.emit('toast', 'هذه الرجل مقصوصة ✓', 'info');
    if (j.solder < 0.3) return this.emit('toast', 'الحم النقطة أولاً ثم قص الرجل — القص قبل اللحام يخلي القطعة تطيح', 'warn');
    const cutAt = Math.max(0.45, Math.min(1.2, j.solder * 0.55 + 0.35));
    const piece = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, j.legLen - cutAt, 8), mat('legtin', {}));
    const w = this.jointWorld(j); piece.position.set(w.x, w.y + cutAt + (j.legLen - cutAt) / 2, w.z); piece.castShadow = true;
    this.scene.add(piece);
    this.debris.push({ mesh: piece, v: new THREE.Vector3((Math.random() - 0.5) * 6, 5 + Math.random() * 3, (Math.random() - 0.5) * 6), w: new THREE.Vector3(Math.random() * 8, Math.random() * 8, Math.random() * 8), life: 2.5 });
    j.legLen = cutAt; j.leg.scale.y = cutAt; j.leg.position.y = cutAt / 2; j.trimmed = true;
    this.cutter.position.copy(w).add(new THREE.Vector3(0, cutAt + 0.6, 0));
    this.emit('sound', 'snip');
    this.emit('update');
  }

  clean() {
    this.cleanCount = (this.cleanCount || 0) + 1;
    this.oxid = Math.max(0, this.oxid - 0.85);
    if (this.tipTemp > 150) this.puff(this.iron.position.clone().add(new THREE.Vector3(0, 0.5, 0)), 6, 0xffffff);
    this.emit('toast', this.tipTemp > 150 ? 'تمّ تنظيف رأس الكاوية بالإسفنجة المبللة — صار لامع ✨' : 'نظّفت الرأس… لكنه بارد، التنظيف أفضل والكاوية ساخنة', 'info');
    this.emit('sound', 'sizzle');
  }
  highlight(i) {
    if (!this.hlRing) { this.hlRing = new THREE.Mesh(new THREE.TorusGeometry(0.85, 0.1, 8, 32), new THREE.MeshBasicMaterial({ color: 0x3ad6ff, transparent: true, opacity: 0.9 })); this.hlRing.rotation.x = Math.PI / 2; this.scene.add(this.hlRing); }
    this.hlIndex = i;
    this.hlRing.visible = !!this.joints[i];
  }
  pump() {
    const j = this.touching ? this.nearest() : null;
    if (!j) return this.emit('toast', 'ضع الكاوية على النقطة أولاً، ثم استخدم شفاط القصدير', 'warn');
    if (j.temp < SOLDERS[this.solderType].melt) return this.emit('toast', 'القصدير ما زال صلباً — سخّن النقطة حتى يذوب ثم اشفطه', 'warn');
    j.solder *= 0.12; j.cold *= 0.1; j.bridged = false; j.score = null; j.issues = [];
    for (const n of this.neighbors(j)) if (n.bridged) n.bridged = false;
    this.emit('sound', 'pump');
    this.emit('toast', `تمّ شفط القصدير من ${j.label} 🧹`, 'info');
  }
  neighbors(j) { return this.joints.filter((k) => k !== j && Math.hypot(k.x - j.x, k.z - j.z) < 1.3); }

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
    if (j.solder < 0.3 || j.burn > 3) return 'open';
    if (j.cold / Math.max(0.01, j.solder) > 0.35) return 'flaky';
    return 'ok';
  }
  /** تقرير الصحة الكهربائية للمشروع */
  health() {
    const P = this.project; const parts = {}; const issues = [];
    for (const ref in this.parts) {
      const S = this.parts[ref], d = S.def;
      const st = { placed: S.placed, reversed: S.placed && d.polar && S.reversed, states: S.joints.map((j) => this.connState(j)) };
      st.open = st.states.includes('open'); st.flaky = st.states.includes('flaky');
      parts[ref] = st;
      if (!S.placed) issues.push({ level: 'danger', ref, msg: `${ref} (${d.value}) غير مركّبة` });
      else {
        if (st.reversed) issues.push({ level: 'danger', ref, msg: polarityMsg(d) });
        S.joints.forEach((j, k) => { const s = st.states[k]; if (s === 'open') issues.push({ level: 'danger', ref, msg: `${j.label}: ${j.solder < 0.3 ? 'غير ملحومة — ما فيه توصيل' : 'الوسادة احترقت/انفصلت'}` }); else if (s === 'flaky') issues.push({ level: 'warn', ref, msg: `${j.label}: لحام بارد — توصيل متقطع (الدائرة تشتغل وتطفي)` }); });
        S.joints.forEach((j) => { if (!j.trimmed && j.legLen > 1.5) issues.push({ level: 'info', ref, msg: `${j.label}: الرجل ما انقصت — ممكن تلمس شي وتسبب قصر` }); });
      }
    }
    // الجسور
    let short = false; const seen = new Set();
    for (const j of this.joints) if (j.bridged) for (const n of this.neighbors(j)) if (n.bridged) {
      const key = [j.i, n.i].sort().join('-'); if (seen.has(key)) continue; seen.add(key);
      const pinOf = (jj) => { const S = this.parts[jj.ref]; const pin = S.reversed && S.def.polar ? reverseMap(S.def)[jj.pin] : jj.pin; return `${jj.ref}.${pin}`; };
      const a = this.netOfPin[pinOf(j)], b = this.netOfPin[pinOf(n)];
      if (a && b && a !== b) {
        const vg = new Set([a, b]); const isShort = vg.has('VCC') && vg.has('GND');
        if (isShort) short = true;
        issues.push({ level: 'danger', ref: j.ref, msg: `جسر قصدير بين ${j.label} و ${n.label} (${a} ↔ ${b})${isShort ? ' = قصر مباشر للبطارية! 🔥' : ' — يخرب عمل الدائرة'}` });
        parts[j.ref].open = true; parts[n.ref].open = true;
      }
    }
    const h = {
      ok: (...refs) => refs.every((r) => parts[r] && parts[r].placed && !parts[r].reversed && !parts[r].open),
      flaky: (...refs) => refs.some((r) => parts[r]?.flaky),
    };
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

  // ——————————————————————————— الحلقة
  update(dt) {
    const S = SOLDERS[this.solderType];
    // تحريك اللوحة والقطع
    if (this.flipAnim) {
      const f = this.flipAnim; f.t = Math.min(1, f.t + dt / 0.9); const k = f.t < 0.5 ? 2 * f.t * f.t : 1 - Math.pow(-2 * f.t + 2, 2) / 2;
      this.pcb.rotation.z = f.from + (f.to - f.from) * k; this.pcb.position.y = BOARD_Y + Math.sin(Math.PI * f.t) * 4;
      if (f.t >= 1) { this.flipAnim = null; this.pcb.position.y = BOARD_Y; this.renderHighlights(); }
    }
    for (const ref in this.parts) { const P = this.parts[ref]; if (P.obj && P.anim < 1) { P.anim = Math.min(1, P.anim + dt * 2.5); const e = 1 - Math.pow(1 - P.anim, 3); P.obj.position.y = P.obj.userData.finalY + (1 - e) * 9; } }
    // الرأس
    const target = this.powered ? this.setTemp : ROOM;
    const j0 = this.nearest();
    const load = this.touching && j0 ? 0.85 : 1;
    this.tipTemp += (target * load + ROOM * (1 - load) - this.tipTemp) * (1 - Math.exp(-dt * 0.9));
    if (this.tipTemp > 250 && !this.tinned) this.oxid = Math.min(1, this.oxid + dt * (this.tipTemp > 400 ? 0.03 : 0.012));
    this.tinned = Math.max(0, this.tinned - dt * 0.02);
    const eff = 1 - 0.75 * this.oxid;
    this.tipMesh.material.color.setHSL(0.6, 0.03, 0.72 - this.oxid * 0.45);
    // موضع الأدوات
    const ironActive = this.tool === 'iron' && this.flipped && !this.flipAnim && this.pointer;
    if (ironActive) {
      let tgt = this.pointer.clone();
      if (this.touching && j0) { const w = this.jointWorld(j0); tgt = w.add(new THREE.Vector3(0.38, 0.12 + (j0.trimmed ? j0.legLen * 0.4 : 0.6), 0.2)); }
      else tgt.y = BOARD_Y + T / 2 + (this.touching ? 0.25 : 1.6);
      this.iron.position.lerp(tgt, 1 - Math.exp(-dt * 18));
    } else this.iron.position.lerp(this.ironPark, 1 - Math.exp(-dt * 6));
    if (this.tool === 'cutter' && this.pointer && !this.flipAnim) this.cutter.position.lerp(this.pointer.clone().add(new THREE.Vector3(0, 4.2, 0)), 1 - Math.exp(-dt * 14));
    this.tipGlow.material.opacity = Math.max(0, (this.tipTemp - 300) / 300) * 0.6;
    // المفاصل
    for (const j of this.joints) {
      const touched = this.touching && j === j0;
      const rate = touched ? 1.9 * eff * (j.solder > 0.2 || this.tinned > 0.2 ? 1.6 : 1) : 0;
      if (touched) { j.temp += (this.tipTemp - j.temp) * (1 - Math.exp(-dt * rate)); j.contact += dt; for (const n of this.neighbors(j)) n.temp += (j.temp - n.temp) * dt * 0.08; }
      else { j.temp += (ROOM - j.temp) * (1 - Math.exp(-dt * 0.55)); j.contact = Math.max(0, j.contact - dt * 2); }
      if (j.temp > 395) j.burn += dt * (j.temp - 380) / 40;
      if (j.contact > 7) j.burn += dt * 0.6;
      if (j.temp > S.melt && j.flux > 0) j.flux = Math.max(0, j.flux - dt * 0.12 * (j.temp > 380 ? 2.5 : 1));
      if (this.feeding && touched) {
        const add = 0.55 * dt;
        if (j.temp >= S.melt + 25) { j.solder += add; j.flux = Math.min(1.5, j.flux + add * 1.2); if (Math.random() < 0.18) this.puff(this.jointWorld(j).add(new THREE.Vector3(0, 0.8, 0)), 1); }
        else if (this.tipTemp >= S.melt) { j.solder += add * 0.8; j.cold += add * 0.8; this.tinned = Math.min(1, this.tinned + add); }
        else if (!this._coldWarned) { this._coldWarned = true; this.emit('toast', 'القصدير ما يذوب — الكاوية باردة. ارفع الحرارة أو انتظر لين تسخن.', 'warn'); }
      } else if (this.feeding && !touched && this.tipTemp >= S.melt) { this.tinned = Math.min(1, this.tinned + dt * 0.8); this.tipBlob.visible = true; }
      if (j.solder > 0.2 && j.temp > S.melt && j.flux <= 0 && touched) j.dull = Math.min(1, (j.dull || 0) + dt * 0.25);
      if (j.cold > 0 && j.temp > S.melt + 30 && j.flux > 0.15) j.cold = Math.max(0, j.cold - dt * 0.6);
      if (!j.bridged && j.solder > 1.8) for (const n of this.neighbors(j)) if (n.solder > 0.4 || j.solder > 2.3) { j.bridged = n.bridged = true; this.emit('toast', `⚠ جسر قصدير بين ${j.label} و ${n.label}! هذا قصر كهربائي. استخدم الشفاط.`, 'danger'); }
      this.renderJoint(j, S);
    }
    if (!this.feeding && this.tinned < 0.05) this.tipBlob.visible = false;
    if (this.hlRing?.visible && this.joints[this.hlIndex]) { const w = this.jointWorld(this.joints[this.hlIndex]); this.hlRing.position.set(w.x, w.y + 0.12, w.z); const k = 0.5 + 0.5 * Math.sin(performance.now() / 180); this.hlRing.scale.setScalar(1 + k * 0.25); this.hlRing.material.opacity = 0.5 + k * 0.5; this.hlRing.visible = this.flipped && !this.flipAnim; }
    // الحطام والدخان
    for (let i = this.debris.length - 1; i >= 0; i--) {
      const d = this.debris[i]; d.life -= dt; d.v.y -= 30 * dt; d.mesh.position.addScaledVector(d.v, dt); d.mesh.rotation.x += d.w.x * dt; d.mesh.rotation.z += d.w.z * dt;
      if (d.mesh.position.y < 0.15) { d.mesh.position.y = 0.15; d.v.multiplyScalar(0.3); d.v.y = Math.abs(d.v.y) * 0.3; d.w.multiplyScalar(0.5); }
      if (d.life < 0) { this.scene.remove(d.mesh); this.debris.splice(i, 1); }
    }
    for (let i = this.smoke.length - 1; i >= 0; i--) {
      const s = this.smoke[i]; const u = s.userData; u.life -= dt; s.position.y += u.vy * dt; s.position.x += u.vx * dt; s.scale.multiplyScalar(1 + dt * 0.7); s.material.opacity = Math.max(0, u.life * 0.14);
      if (u.life <= 0) { this.scene.remove(s); s.material.dispose(); this.smoke.splice(i, 1); }
    }
    // تشغيل المشروع
    this.runProject();
    this.updateWire();
    this.drawLCD();
    this._t = (this._t || 0) + dt;
    if (this._t > 0.15) { this._t = 0; this.evaluateAll(); this.emit('update'); }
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
  puff(pos, n = 1, color = 0xcfd6df) {
    for (let i = 0; i < n; i++) {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), color, transparent: true, opacity: 0.25, depthWrite: false }));
      s.position.copy(pos).add(new THREE.Vector3((Math.random() - 0.5) * 0.4, 0, (Math.random() - 0.5) * 0.4)); s.scale.setScalar(0.35 + Math.random() * 0.35);
      s.userData = { vy: 2 + Math.random() * 2, vx: (Math.random() - 0.3) * 0.8, life: 1.4 + Math.random() };
      this.scene.add(s); this.smoke.push(s);
    }
  }
  renderJoint(j, S) {
    const v = j.solder;
    const coldR = v > 0 ? j.cold / v : 0;
    const vq = Math.round(v * 20) / 20;
    if (vq !== j.lastVol || j._coldQ !== Math.round(coldR * 10) || j._bq !== j.bridged) {
      j.lastVol = vq; j._coldQ = Math.round(coldR * 10); j._bq = j.bridged;
      j.blob.geometry.dispose();
      if (v < 0.03) j.blob.geometry = new THREE.BufferGeometry();
      else {
        const pts = []; const wet = 1 - Math.min(1, coldR * 1.4);
        const base = THREE.MathUtils.lerp(0.22, 0.46 + Math.min(0.25, (v - 1) * 0.12), wet) * Math.min(1.15, 0.55 + v * 0.45);
        const height = 0.25 + Math.min(1.25, v * 0.55); const N = 14;
        for (let i = 0; i <= N; i++) {
          const t = i / N; let r;
          if (wet > 0.5) r = 0.11 + (base - 0.11) * Math.pow(1 - t, 1.8 + (v > 1.5 ? -0.9 : 0));
          else r = 0.11 + base * Math.sin(Math.PI * (0.15 + t * 0.85)) * 1.25;
          if (v > 1.6) r *= 1 + (v - 1.6) * 0.35 * Math.sin(Math.PI * t);
          pts.push(new THREE.Vector2(Math.max(0.111, r), t * height + 0.04));
        }
        pts.push(new THREE.Vector2(0.111, height + 0.06));
        j.blob.geometry = new THREE.LatheGeometry(pts, 32);
      }
      if (j.bridged && !j.bridge) {
        const n = this.neighbors(j).find((k) => k.bridged);
        if (n && n.i > j.i) {
          const dx = n.x - j.x, dz = n.z - j.z;
          const b = new THREE.Mesh(new THREE.CapsuleGeometry(0.28, Math.hypot(dx, dz) - 0.2, 6, 12), j.blobMat);
          b.rotation.z = Math.PI / 2; b.position.set(dx / 2, 0.25, -dz / 2); b.rotation.y = -Math.atan2(-dz, dx);
          j.group.add(b); j.bridge = b;
        }
      }
      if (!j.bridged && j.bridge) { j.group.remove(j.bridge); j.bridge = null; }
    }
    const molten = j.temp > S.melt && v > 0.03;
    j.blobMat.roughness = molten ? 0.14 : Math.min(0.85, 0.3 + coldR * 0.6 + (j.dull || 0) * 0.35 + (j.burn > 2 ? 0.2 : 0));
    j.blobMat.color.setHSL(0.58, 0.04, molten ? 0.85 : 0.74 - coldR * 0.22 - (j.dull || 0) * 0.15);
    j.heat.material.opacity = Math.max(0, Math.min(0.7, (j.temp - 80) / 300));
    j.ring.material.color.setHSL(0.58, 0.05 - Math.min(0.05, j.burn * 0.01), 0.85 - Math.min(0.5, j.burn * 0.1));
    if (j.burn > 1.5) j.ring.material.color.setHSL(0.07, 0.5, 0.35);
  }
  evaluate(j) {
    const S = SOLDERS[this.solderType];
    if (j.solder < 0.12) return { score: null, issues: [] };
    if (j.temp > S.melt) return { score: null, issues: ['ما زال ذائباً — لا تحرك القطعة حتى يبرد'], molten: true };
    let score = 100; const issues = [];
    const v = j.solder, coldR = j.cold / v;
    if (j.bridged) { score -= 55; issues.push('جسر قصدير مع النقطة المجاورة (قصر)'); }
    if (coldR > 0.35) { score -= 45; issues.push('لحام بارد: القصدير ما بلّل الوسادة — سخّن الوسادة والساق 1–2 ثانية قبل إدخال القصدير'); }
    else if (coldR > 0.12) { score -= 18; issues.push('ترطيب ضعيف جزئياً'); }
    if (v < 0.5) { score -= 40; issues.push('قصدير قليل جداً — الوصلة ضعيفة'); }
    else if (v < 0.75) { score -= 14; issues.push('القصدير أقل من المثالي'); }
    else if (v > 2.0) { score -= 32; issues.push('كتلة قصدير زائدة (Blob)'); }
    else if (v > 1.45) { score -= 14; issues.push('قصدير زائد قليلاً'); }
    if (j.burn > 3) { score -= 35; issues.push('حرارة زائدة: الوسادة احترقت أو انفصلت'); }
    else if (j.burn > 1.2) { score -= 12; issues.push('تسخين طويل/حار — خطر على الوسادة والقطعة'); }
    if ((j.dull || 0) > 0.5) { score -= 10; issues.push('سطح باهت: احترق الفلكس من كثرة إعادة التسخين'); }
    return { score: Math.max(0, Math.round(score)), issues };
  }
  evaluateAll() { for (const j of this.joints) Object.assign(j, this.evaluate(j)); }
  summary() {
    const done = this.joints.filter((j) => j.score != null);
    const s = {
      project: this.project.title, phase: this.phase, solder: SOLDERS[this.solderType].name, setTemp: this.setTemp, tipTemp: Math.round(this.tipTemp), tipOxidation: Math.round(this.oxid * 100) + '%',
      parts: Object.entries(this.parts).map(([ref, p]) => ({ ref, value: p.def.value, placed: p.placed, reversed: p.placed && p.def.polar ? p.reversed : undefined })),
      joints: this.joints.map((j) => ({ pad: j.label, volume: +j.solder.toFixed(2), score: j.score, issues: j.issues, trimmed: j.trimmed })),
      average: done.length ? Math.round(done.reduce((a, b) => a + b.score, 0) / done.length) : null, done: done.length, total: this.joints.length,
    };
    if (this.project.run) { const r = this.testReport(); s.test = { battery: this.batteryOn, power: this.powerOn, problems: r.issues.map((i) => i.msg), notes: r.notes }; }
    return s;
  }
  updateWire() {
    const tipW = this.iron.localToWorld(new THREE.Vector3(0, 0.15, 0));
    const start = new THREE.Vector3(-25, 5, -11);
    const j = this.nearest();
    const show = this.tool === 'iron' && this.flipped;
    this.wire.visible = show;
    if (!show) return;
    const end = this.feeding ? (this.touching && j ? this.jointWorld(j).add(new THREE.Vector3(-0.35, 0.35, -0.1)) : tipW.clone().add(new THREE.Vector3(-0.3, 0.1, 0))) : tipW.clone().add(new THREE.Vector3(-3.5, 2, -1.5));
    const mid = start.clone().lerp(end, 0.6); mid.y += 4;
    this.wire.geometry.dispose();
    this.wire.geometry = new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(start, mid, end), 24, 0.09, 6, false);
  }
  drawLCD() {
    const c = this.lcdCanvas.getContext('2d');
    c.fillStyle = '#071a12'; c.fillRect(0, 0, 512, 256);
    c.fillStyle = this.tipTemp > this.setTemp - 10 ? '#3dff9a' : '#ffb84a';
    c.font = 'bold 120px monospace'; c.textAlign = 'center'; c.fillText(Math.round(this.tipTemp) + '°', 256, 140);
    c.font = 'bold 36px monospace'; c.fillStyle = '#7fd8ff'; c.fillText('SET ' + this.setTemp + '°C', 256, 210);
    this.lcdTex.needsUpdate = true;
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
