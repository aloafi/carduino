// ومضة — وحدات طاولة العمل: حساسات، محركات، شاشات، مصادر طاقة (نماذج ثلاثية الأبعاد + مواصفات)
import * as THREE from 'three';
import { PM, box, rbox, mesh, legs, laser } from './parts3d.js';
import { canvasTex } from '../models.js';

const std = (o) => new THREE.MeshStandardMaterial(o);

// لوحة وحدة صغيرة مع هيدر دبابيس للأعلى + أسماء مطبوعة
function modulePcb(w, d, color, pinNames, opts = {}) {
  const g = new THREE.Group();
  const tex = canvasTex(Math.round(w * 48), Math.round(d * 48), (c, W, H) => {
    c.fillStyle = color; c.fillRect(0, 0, W, H);
    c.fillStyle = 'rgba(255,255,255,0.08)'; for (let i = 0; i < 8; i++) c.fillRect(Math.random() * W, Math.random() * H, 30 + Math.random() * 60, 3);
    c.fillStyle = '#f4f4f4'; c.font = `700 ${0.34 * 48}px "JetBrains Mono", monospace`; c.textAlign = 'center';
    const n = pinNames.length; const x0 = W / 2 - ((n - 1) / 2) * 48;
    pinNames.forEach((p, i) => c.fillText(p, x0 + i * 48, H - 0.95 * 48));
    if (opts.title) { c.font = `700 ${0.4 * 48}px "JetBrains Mono", monospace`; c.fillText(opts.title, W / 2, 0.55 * 48); }
    c.fillStyle = '#d9b45e'; pinNames.forEach((p, i) => { c.beginPath(); c.arc(x0 + i * 48, H - 0.45 * 48, 14, 0, 7); c.fill(); });
  });
  const top = new THREE.MeshPhysicalMaterial({ map: tex, roughness: 0.45, clearcoat: 0.3 });
  const side = std({ color: new THREE.Color(color).multiplyScalar(0.7), roughness: 0.6 });
  g.add(mesh(new THREE.BoxGeometry(w, 0.63, d), [side, side, top, side, side, side], 0, 0.315, 0));
  // هيدر ذكر للأعلى عند الحافة الأمامية
  const n = pinNames.length; const pins = [];
  const z = d / 2 - 0.45;
  g.add(box(n, 1.0, 1.0, PM.black(), 0, 0.63 + 0.5, z));
  const P = []; pinNames.forEach((p, i) => { const x = (i - (n - 1) / 2); P.push([0.25, 3.0, 0.25, x, 0.63 + 1.4, z]); pins.push({ id: p, pos: new THREE.Vector3(x, 0.63 + 2.9, z) }); });
  g.add(legs(P, PM.gold()));
  g.userData.pins = pins;
  return g;
}
function standoffs(g, w, d, h = 0.9) {
  for (const [x, z] of [[-w / 2 + 0.6, -d / 2 + 0.6], [w / 2 - 0.6, -d / 2 + 0.6], [-w / 2 + 0.6, d / 2 - 0.6], [w / 2 - 0.6, d / 2 - 0.6]]) g.add(mesh(new THREE.CylinderGeometry(0.3, 0.3, h, 10), PM.brushed(), x, -h / 2, z));
}
function lift(g, h) { const w = new THREE.Group(); g.position.y = h; w.add(g); g.userData.pinRoot = g; w.userData = g.userData; return w; }

// ———————————————————————————— النماذج
function ledModule({ color = 'red' }) {
  const col = { red: 0xff2a1a, green: 0x23e05a, blue: 0x2a7bff, yellow: 0xffd21f }[color] || 0xff2a1a;
  const g = modulePcb(3.2, 4.2, '#1d2a6b', ['S', '-']);
  const domeM = new THREE.MeshPhysicalMaterial({ color: col, emissive: col, emissiveIntensity: 0, roughness: 0.12, transmission: 0.35, thickness: 1, clearcoat: 1, transparent: true, opacity: 0.85 });
  const dome = mesh(new THREE.CylinderGeometry(0.98, 0.98, 2.2, 28), domeM, 0, 0.63 + 1.4, -0.6); g.add(dome);
  const cap = mesh(new THREE.SphereGeometry(0.98, 28, 14, 0, Math.PI * 2, 0, Math.PI / 2), domeM, 0, 0.63 + 2.5, -0.6); g.add(cap);
  g.add(box(2.3, 0.15, 2.3, domeM, 0, 0.63 + 0.35, -0.6));
  g.add(box(0.7, 0.25, 0.35, PM.black(), 1.1, 0.75, 0.6));
  const glow = new THREE.PointLight(col, 0, 14, 2); glow.position.set(0, 4, -0.6); g.add(glow);
  g.userData.update = (st) => { const b = st.on ? st.b : 0; domeM.emissiveIntensity = b * 2.8; glow.intensity = b * 30; };
  standoffs(g, 3.2, 4.2);
  return lift(g, 0.9);
}
function buttonModule() {
  const g = modulePcb(3.6, 4.2, '#b8261b', ['VCC', 'OUT', 'GND'], { title: 'KEY' });
  g.add(box(2.4, 0.8, 2.4, PM.black(), 0, 0.63 + 0.4, -0.5));
  g.add(box(2.36, 0.08, 2.36, PM.shell(), 0, 0.63 + 0.84, -0.5));
  const cap = mesh(new THREE.CylinderGeometry(0.75, 0.8, 0.9, 24), std({ color: 0x2b2d33, roughness: 0.45 }), 0, 0.63 + 1.3, -0.5); g.add(cap);
  g.userData.cap = cap;
  g.userData.update = (st) => { cap.position.y = 0.63 + 1.3 - (st.pressed ? 0.3 : 0); };
  standoffs(g, 3.6, 4.2);
  return lift(g, 0.9);
}
function potModule() {
  const g = modulePcb(3.6, 4.6, '#145e9e', ['VCC', 'OUT', 'GND']);
  g.add(box(2.4, 0.9, 2.4, std({ color: 0x1d58c8, roughness: 0.45 }), 0, 0.63 + 0.45, -0.7));
  g.add(mesh(new THREE.CylinderGeometry(0.4, 0.4, 0.9, 16), PM.brushed(), 0, 0.63 + 1.35, -0.7));
  const knob = new THREE.Group(); knob.position.set(0, 0.63 + 1.8, -0.7);
  knob.add(mesh(new THREE.CylinderGeometry(1.1, 1.15, 1.2, 28), std({ color: 0x18191c, roughness: 0.5 }), 0, 0.6, 0));
  knob.add(box(0.18, 0.06, 0.9, PM.white(), 0, 1.22, -0.45));
  g.add(knob);
  g.userData.update = (st) => { knob.rotation.y = -(st.pos - 0.5) * Math.PI * 1.5; };
  standoffs(g, 3.6, 4.6);
  return lift(g, 0.9);
}
function ldrModule() {
  const g = modulePcb(3.6, 4.6, '#145e9e', ['VCC', 'GND', 'AO'], { title: 'LDR' });
  const head = mesh(new THREE.CylinderGeometry(0.85, 0.85, 0.5, 24), std({ color: 0xd88a3a, roughness: 0.4 }), 0, 0.63 + 1.4, -1.0); g.add(head);
  const face = mesh(new THREE.CircleGeometry(0.8, 24), new THREE.MeshStandardMaterial({ map: canvasTex(64, 64, (c) => { c.fillStyle = '#d8b06a'; c.fillRect(0, 0, 64, 64); c.strokeStyle = '#8a3a12'; c.lineWidth = 4; c.beginPath(); for (let i = 0; i < 6; i++) { c.moveTo(12, 10 + i * 8); c.lineTo(52, 14 + i * 8); } c.stroke(); }), roughness: 0.3 }), 0, 0.63 + 1.66, -1.0);
  face.rotation.x = -Math.PI / 2; g.add(face);
  g.add(legs([[0.08, 1.2, 0.08, -0.3, 0.63 + 0.6, -1.0], [0.08, 1.2, 0.08, 0.3, 0.63 + 0.6, -1.0]], PM.tin()));
  g.add(box(1.0, 0.8, 1.0, std({ color: 0x1f5fd6, roughness: 0.45 }), 1.0, 0.63 + 0.4, 0.4));
  standoffs(g, 3.6, 4.6);
  return lift(g, 0.9);
}
function tmpModule() {
  const g = modulePcb(3.2, 4.0, '#0f5a32', ['VCC', 'OUT', 'GND'], { title: 'TMP36' });
  const t = new THREE.Group(); t.position.set(0, 0.63, -0.6);
  const sh = new THREE.Shape(); sh.absarc(0, 0, 0.8, 0, Math.PI); sh.lineTo(-0.8, 0); const geo = new THREE.ExtrudeGeometry(sh, { depth: 1.8, bevelEnabled: false }); geo.rotateX(-Math.PI / 2); geo.rotateY(Math.PI); geo.translate(0, 1.0, -0.3);
  t.add(mesh(geo, PM.black()));
  t.add(legs([[0.1, 1.0, 0.1, -0.5, 0.5, 0], [0.1, 1.0, 0.1, 0, 0.5, 0], [0.1, 1.0, 0.1, 0.5, 0.5, 0]], PM.tin()));
  g.add(t);
  standoffs(g, 3.2, 4.0);
  return lift(g, 0.9);
}
function pirModule() {
  const g = modulePcb(9.6, 9.6, '#1f7a3c', ['VCC', 'OUT', 'GND'], { title: 'HC-SR501' });
  const domeM = new THREE.MeshPhysicalMaterial({ color: 0xf4f2ea, roughness: 0.5, transmission: 0.1, thickness: 0.5 });
  const dome = mesh(new THREE.SphereGeometry(4.0, 40, 20, 0, Math.PI * 2, 0, Math.PI / 2), domeM, 0, 0.63 + 0.9, -0.8); g.add(dome);
  // حلقات فرينل
  for (let i = 1; i < 5; i++) { const r = mesh(new THREE.TorusGeometry(i * 0.85, 0.05, 6, 40), domeM, 0, 0.63 + 0.9 + Math.sqrt(16 - (i * 0.85) ** 2), -0.8); r.rotation.x = Math.PI / 2; g.add(r); }
  g.add(box(8.4, 0.9, 8.4, std({ color: 0xe9e6dc, roughness: 0.6 }), 0, 0.63 + 0.45, -0.8));
  const led = mesh(new THREE.SphereGeometry(0.35, 12, 8), new THREE.MeshStandardMaterial({ color: 0xff3333, emissive: 0xff2222, emissiveIntensity: 0 }), 3.8, 0.63 + 0.3, 3.6); g.add(led);
  g.userData.update = (st) => { led.material.emissiveIntensity = st.on && st.motion ? 3 : 0; };
  standoffs(g, 9.6, 9.6);
  return lift(g, 0.9);
}
function hcsr04Module() {
  const g = modulePcb(17.7, 8.0, '#1b4fa8', ['VCC', 'TRIG', 'ECHO', 'GND'], { title: 'HC-SR04' });
  for (const x of [-5.1, 5.1]) {
    const can = mesh(new THREE.CylinderGeometry(3.2, 3.2, 4.8, 36), PM.brushed(), x, 0.63 + 2.4, -0.8); can.rotation.x = 0; g.add(can);
    const mesh2 = mesh(new THREE.CircleGeometry(3.0, 32), new THREE.MeshStandardMaterial({ map: canvasTex(128, 128, (c) => { c.fillStyle = '#2a2a2c'; c.fillRect(0, 0, 128, 128); c.strokeStyle = '#4a4a4e'; c.lineWidth = 2; for (let i = 0; i < 128; i += 6) { c.beginPath(); c.moveTo(i, 0); c.lineTo(i, 128); c.moveTo(0, i); c.lineTo(128, i); c.stroke(); } }), roughness: 0.8 }), x, 0.63 + 4.81, -0.8);
    mesh2.rotation.x = -Math.PI / 2; g.add(mesh2);
  }
  g.add(xtal(0, -2.6));
  function xtal(x, z) { return rbox(2.4, 0.9, 1.0, 0.3, PM.shell(), x, 0.63 + 0.45, z); }
  standoffs(g, 17.7, 8.0);
  return lift(g, 0.9);
}
function buzzerModule() {
  const g = modulePcb(3.6, 4.4, '#1d1f24', ['S', '-']);
  const b = mesh(new THREE.CylinderGeometry(1.5, 1.5, 1.8, 32), std({ color: 0x15161a, roughness: 0.5 }), 0, 0.63 + 0.9, -0.6); g.add(b);
  const hole = mesh(new THREE.CircleGeometry(0.3, 16), PM.hole(), 0, 0.63 + 1.81, -0.6); hole.rotation.x = -Math.PI / 2; g.add(hole);
  const st = canvasTex(64, 64, (c) => { c.fillStyle = '#f4f4f4'; c.fillRect(0, 0, 64, 64); c.fillStyle = '#c22'; c.font = 'bold 22px sans-serif'; c.textAlign = 'center'; c.fillText('+', 22, 40); });
  const sticker = mesh(new THREE.CircleGeometry(1.0, 24), new THREE.MeshStandardMaterial({ map: st }), 0, 0.63 + 1.815, -0.6); sticker.rotation.x = -Math.PI / 2; g.add(sticker);
  g.userData.update = (s) => { b.scale.setScalar(s.on ? 1 + Math.sin(performance.now() / 18) * 0.012 : 1); };
  standoffs(g, 3.6, 4.4);
  return lift(g, 0.9);
}
function servoModule() {
  const g = new THREE.Group();
  const blue = new THREE.MeshPhysicalMaterial({ color: 0x2a62c9, roughness: 0.35, transmission: 0.15, thickness: 1, clearcoat: 0.3 });
  g.add(rbox(9.1, 8.7, 4.8, 0.3, blue, 0, 4.35, 0));
  g.add(rbox(12.8, 0.9, 4.8, 0.1, blue, 0, 6.0, 0));
  g.add(mesh(new THREE.CylinderGeometry(2.3, 2.3, 1.2, 28), blue, -2.2, 9.3, 0));
  g.add(mesh(new THREE.CylinderGeometry(0.9, 0.9, 1.4, 16), PM.white(), -2.2, 9.9, 0));
  const horn = new THREE.Group(); horn.position.set(-2.2, 10.7, 0);
  const hm = PM.white();
  horn.add(mesh(new THREE.CylinderGeometry(1.0, 1.0, 0.6, 20), hm, 0, 0, 0));
  const arm = mesh(new THREE.BoxGeometry(7.4, 0.5, 1.2), hm, 3.2, 0, 0); horn.add(arm);
  horn.add(mesh(new THREE.CylinderGeometry(0.6, 0.6, 0.5, 14), hm, 6.8, 0, 0));
  g.add(horn);
  const lbl = laser(6, 2.4, ['SG90', '9g Micro Servo'], { color: 'rgba(255,255,255,0.85)' }); lbl.rotation.set(0, 0, 0); lbl.position.set(0, 4.5, 2.41); g.add(lbl);
  // كيبل بثلاث ألوان ينتهي بموصل أنثى
  const cols = [0x6b3a1c, 0xd9302b, 0xf29b1c];
  const conn = new THREE.Vector3(4.0, 1.4, 9.5);
  cols.forEach((c, i) => {
    const off = (i - 1) * 0.3;
    const curve = new THREE.CatmullRomCurve3([new THREE.Vector3(4.6, 1.6, off), new THREE.Vector3(6.5, 1.0, 2 + off), new THREE.Vector3(5.5, 0.6, 6), new THREE.Vector3(conn.x + (i - 1), 0.7, conn.z - 1.6)]);
    g.add(mesh(new THREE.TubeGeometry(curve, 24, 0.16, 8), std({ color: c, roughness: 0.5 })));
  });
  g.add(box(3.0, 1.0, 1.8, PM.black(), conn.x, 0.5, conn.z));
  const pins = [{ id: 'GND', pos: new THREE.Vector3(conn.x - 1, 1.0, conn.z) }, { id: 'VCC', pos: new THREE.Vector3(conn.x, 1.0, conn.z) }, { id: 'SIG', pos: new THREE.Vector3(conn.x + 1, 1.0, conn.z) }];
  const holes = pins.map((p) => [0.36, 0.02, 0.36, p.pos.x, 1.01, p.pos.z]); g.add(legs(holes, PM.hole()));
  g.userData.pins = pins;
  let cur = 90;
  g.userData.update = (st, dt) => { const tgt = st.on && st.angle != null ? st.angle : cur; cur += Math.sign(tgt - cur) * Math.min(Math.abs(tgt - cur), dt * 600); horn.rotation.y = ((cur - 90) * Math.PI) / 180; };
  return g;
}
function motorModule() {
  const g = new THREE.Group();
  const yellow = std({ color: 0xf2c31b, roughness: 0.45 });
  g.add(rbox(7.0, 2.2, 3.7, 0.2, yellow, 0, 1.1, 0));
  const can = mesh(new THREE.CylinderGeometry(1.0, 1.0, 2.6, 24), PM.brushed(), 4.6, 1.1, 0); can.rotation.z = Math.PI / 2; g.add(can);
  g.add(box(0.2, 0.6, 0.5, PM.tin(), 5.95, 1.6, 0.5), box(0.2, 0.6, 0.5, PM.tin(), 5.95, 1.6, -0.5));
  // عجلة
  const wheel = new THREE.Group(); wheel.position.set(-1.4, 1.1, 3.4);
  const tire = mesh(new THREE.TorusGeometry(2.6, 0.9, 16, 40), std({ color: 0x1b1b1d, roughness: 0.85 })); wheel.add(tire);
  const rim = mesh(new THREE.CylinderGeometry(2.0, 2.0, 1.4, 24), yellow); rim.rotation.x = Math.PI / 2; wheel.add(rim);
  for (let i = 0; i < 5; i++) { const sp = mesh(new THREE.BoxGeometry(0.4, 3.2, 1.5), std({ color: 0xd9a90f })); sp.rotation.z = (i / 5) * Math.PI * 2; wheel.add(sp); }
  wheel.position.y = 3.5; g.add(wheel);
  const pins = [{ id: 'M+', pos: new THREE.Vector3(6.05, 1.9, 0.5) }, { id: 'M-', pos: new THREE.Vector3(6.05, 1.9, -0.5) }];
  g.userData.pins = pins;
  g.userData.update = (st, dt) => { wheel.rotation.z -= (st.speed || 0) * dt * 14; };
  return g;
}
function l298nModule() {
  const g = new THREE.Group();
  const W = 17, D = 17;
  const tex = canvasTex(W * 32, D * 32, (c, w, h) => { c.fillStyle = '#b3201a'; c.fillRect(0, 0, w, h); c.fillStyle = '#f2f2f2'; c.font = 'bold 26px "JetBrains Mono", monospace'; c.textAlign = 'center'; c.fillText('L298N', w / 2, h * 0.58); c.font = 'bold 17px monospace'; c.fillText('OUT1 OUT2', w * 0.12, h * 0.36); c.fillText('OUT3 OUT4', w * 0.88, h * 0.36); c.fillText('12V GND 5V', w * 0.3, h * 0.93); c.fillText('ENA IN1 IN2 IN3 IN4 ENB', w * 0.67, h * 0.8); });
  const top = new THREE.MeshPhysicalMaterial({ map: tex, roughness: 0.45, clearcoat: 0.3 });
  const side = std({ color: 0x7a1510 });
  g.add(mesh(new THREE.BoxGeometry(W, 0.63, D), [side, side, top, side, side, side], 0, 0.315, 0));
  // المشتت الحراري
  const hs = new THREE.Group(); hs.position.set(0, 0.63, -4.5);
  hs.add(box(9.5, 0.6, 2.4, std({ color: 0x15161a, roughness: 0.4, metalness: 0.4 }), 0, 0.3, 0));
  for (let i = 0; i < 9; i++) hs.add(box(0.35, 9, 2.4, std({ color: 0x1b1c20, roughness: 0.35, metalness: 0.5 }), -4.2 + i * 1.05, 4.6, 0));
  g.add(hs);
  // أطراف لولبية (زرقاء)
  const screw = (n, x, z, rot = 0) => {
    const t = new THREE.Group(); t.position.set(x, 0.63, z); t.rotation.y = rot;
    t.add(rbox(n * 2, 2.6, 2.6, 0.1, std({ color: 0x2466d6, roughness: 0.45 }), 0, 1.3, 0));
    for (let i = 0; i < n; i++) { const sx = (i - (n - 1) / 2) * 2; t.add(mesh(new THREE.CylinderGeometry(0.55, 0.55, 0.2, 16), PM.brushed(), sx, 2.61, -0.3)); t.add(box(0.9, 0.12, 0.15, PM.hole(), sx, 2.72, -0.3)); t.add(box(1.2, 1.0, 0.1, PM.hole(), sx, 1.2, 1.31)); }
    g.add(t); return t;
  };
  screw(2, -7.0, -2.0, Math.PI / 2); screw(2, 7.0, -2.0, -Math.PI / 2); screw(3, -4.4, 6.8, 0);
  // هيدر الإدخال (6 دبابيس) + جمبرات ENA/ENB
  const hdrX = [1.8, 2.8, 3.8, 4.8, 5.8, 6.8]; const names = ['ENA', 'IN1', 'IN2', 'IN3', 'IN4', 'ENB'];
  g.add(box(6, 1, 1, PM.black(), 4.3, 1.13, 6.6));
  const P = hdrX.map((x) => [0.25, 3.0, 0.25, x, 2.0, 6.6]); g.add(legs(P, PM.gold()));
  const pins = names.map((n, i) => ({ id: n, pos: new THREE.Vector3(hdrX[i], 3.5, 6.6) }));
  // نقاط الأطراف اللولبية
  pins.push({ id: 'OUT1', pos: new THREE.Vector3(-7.3, 3.4, -3.0) }, { id: 'OUT2', pos: new THREE.Vector3(-7.3, 3.4, -1.0) });
  pins.push({ id: 'OUT3', pos: new THREE.Vector3(7.3, 3.4, -1.0) }, { id: 'OUT4', pos: new THREE.Vector3(7.3, 3.4, -3.0) });
  pins.push({ id: '12V', pos: new THREE.Vector3(-6.4, 3.4, 6.5) }, { id: 'GND', pos: new THREE.Vector3(-4.4, 3.4, 6.5) }, { id: '5V', pos: new THREE.Vector3(-2.4, 3.4, 6.5) });
  const led = mesh(new THREE.BoxGeometry(0.6, 0.3, 0.4), new THREE.MeshStandardMaterial({ color: 0xff3333, emissive: 0xff2020, emissiveIntensity: 0 }), -1, 0.78, 3.8); g.add(led);
  g.add(rbox(1.9, 2.2, 1.9, 0.6, std({ color: 0x15161a }), -6.0, 1.73, 2.6));
  g.userData.pins = pins;
  g.userData.update = (st) => { led.material.emissiveIntensity = st.on ? 3 : 0; };
  return g;
}
function batteryModule() {
  const g = new THREE.Group();
  g.add(rbox(6.4, 1.8, 11.0, 0.2, std({ color: 0x18191c, roughness: 0.55 }), 0, 0.9, 0));
  const cellM = std({ color: 0x2b8a4a, roughness: 0.35, metalness: 0.2 });
  for (let i = 0; i < 4; i++) {
    const x = -2.25 + i * 1.5 + (i - 1.5) * 0.02;
    const c = mesh(new THREE.CylinderGeometry(0.7, 0.7, 9.4, 20), cellM, x, 1.6, 0); c.rotation.x = Math.PI / 2; g.add(c);
    const cap = mesh(new THREE.CylinderGeometry(0.25, 0.25, 0.3, 12), PM.brushed(), x, 1.6, (i % 2 ? -1 : 1) * 4.85); cap.rotation.x = Math.PI / 2; g.add(cap);
    const band = mesh(new THREE.CylinderGeometry(0.71, 0.71, 1.4, 20), std({ color: 0x111111 }), x, 1.6, (i % 2 ? 1 : -1) * 3.9); band.rotation.x = Math.PI / 2; g.add(band);
  }
  const wire = (c, x, endX) => { const cu = new THREE.CatmullRomCurve3([new THREE.Vector3(x, 1.2, 5.5), new THREE.Vector3(x, 0.6, 7.5), new THREE.Vector3(endX, 0.6, 9.0), new THREE.Vector3(endX, 1.0, 10.2)]); g.add(mesh(new THREE.TubeGeometry(cu, 20, 0.2, 8), std({ color: c, roughness: 0.5 }))); g.add(box(0.5, 0.5, 0.8, PM.tin(), endX, 1.0, 10.6)); };
  wire(0xd9302b, 1.5, 1.2); wire(0x1b1b1d, -1.5, -1.2);
  g.userData.pins = [{ id: '+', pos: new THREE.Vector3(1.2, 1.3, 10.8) }, { id: '-', pos: new THREE.Vector3(-1.2, 1.3, 10.8) }];
  return g;
}
function lcdModule() {
  const g = new THREE.Group();
  const W = 31.5, D = 14.2;
  g.add(box(W, 0.63, D, std({ color: 0x1a6d36, roughness: 0.5 }), 0, 0.315 + 2.0, 0));
  g.add(box(28.2, 3.4, 10.2, std({ color: 0x15161a, roughness: 0.5 }), 0, 0.63 + 2.0 + 0.4, -0.4));
  const lc = document.createElement('canvas'); lc.width = 512; lc.height = 128;
  const tex = new THREE.CanvasTexture(lc); tex.colorSpace = THREE.SRGBColorSpace;
  const screen = mesh(new THREE.PlaneGeometry(25.6, 6.6), new THREE.MeshStandardMaterial({ map: tex, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.9, roughness: 0.9, metalness: 0, color: 0x000000 }), 0, 0.63 + 2.0 + 2.12, -0.4);
  screen.rotation.x = -Math.PI / 2; g.add(screen);
  // لوحة I2C الخلفية (تظهر بارزة من الجانب الأمامي)
  g.add(box(16.0, 0.5, 3.2, std({ color: 0x18181b }), 0, 1.5, D / 2 + 1.0));
  g.add(box(4, 1, 1, PM.black(), 0, 2.0, D / 2 + 2.2));
  const names = ['GND', 'VCC', 'SDA', 'SCL']; const P = names.map((n, i) => [0.25, 3.0, 0.25, -1.5 + i, 2.9, D / 2 + 2.2]); g.add(legs(P, PM.gold()));
  g.add(mesh(new THREE.CylinderGeometry(0.7, 0.7, 0.8, 16), std({ color: 0x2466d6 }), 4, 2.1, D / 2 + 1.2));
  for (const [x, z] of [[-W / 2 + 1.3, -D / 2 + 1.3], [W / 2 - 1.3, -D / 2 + 1.3], [-W / 2 + 1.3, D / 2 - 1.3], [W / 2 - 1.3, D / 2 - 1.3]]) g.add(mesh(new THREE.CylinderGeometry(0.35, 0.35, 2.0, 10), PM.brushed(), x, 1.0, z));
  g.userData.pins = names.map((n, i) => ({ id: n, pos: new THREE.Vector3(-1.5 + i, 4.3, D / 2 + 2.2) }));
  const draw = (st) => {
    const c = lc.getContext('2d');
    const on = st.on, bl = st.backlight !== false;
    c.fillStyle = on && bl ? '#1f6fe0' : on ? '#163562' : '#0c1a2b'; c.fillRect(0, 0, 512, 128);
    const cw = 512 / 16, ch = 64;
    for (let r = 0; r < 2; r++) for (let k = 0; k < 16; k++) { c.fillStyle = on ? 'rgba(255,255,255,0.07)' : 'rgba(255,255,255,0.03)'; c.fillRect(k * cw + 2, r * ch + 4, cw - 4, ch - 8); }
    if (on && st.ok) {
      c.fillStyle = '#eef6ff'; c.font = '700 44px "JetBrains Mono", monospace'; c.textBaseline = 'middle';
      for (let r = 0; r < 2; r++) { const line = (st.lines?.[r] || '').padEnd(16).slice(0, 16); for (let k = 0; k < 16; k++) c.fillText(line[k], k * cw + 5, r * ch + 34); }
    } else if (on && !st.ok) {
      // صف المربعات = الشاشة شغالة بدون بيانات (تباين بدون تهيئة)
      c.fillStyle = 'rgba(230,240,255,0.55)'; for (let k = 0; k < 16; k++) c.fillRect(k * cw + 4, 8, cw - 8, ch - 16);
    }
    tex.needsUpdate = true;
  };
  draw({ on: false });
  let last = '';
  g.userData.update = (st) => { const key = JSON.stringify([st.on, st.ok, st.backlight, st.lines]); if (key !== last) { last = key; draw(st); } };
  return g;
}
function dividerModule() {
  const g = modulePcb(3.6, 4.4, '#2a2a30', ['IN', 'OUT', 'GND'], { title: '5V→3V3' });
  const res = (x) => { g.add(mesh(new THREE.CylinderGeometry(0.42, 0.42, 1.9, 16), std({ color: 0x5aa3d9, roughness: 0.4 }), x, 0.63 + 0.6, -0.6).rotateZ(Math.PI / 2)); };
  res(-0.6); res(0.9);
  standoffs(g, 3.6, 4.4);
  return lift(g, 0.9);
}

// ———————————————————————————— المواصفات
export const MODULES = {
  led: { name: 'وحدة LED', emoji: '💡', cat: 'إخراج', build: ledModule, pins: { S: 'in', '-': 'gnd' }, desc: 'LED مع مقاومة حماية جاهزة. S للإشارة و − للأرضي.', current: 0.012 },
  buzzer: { name: 'طنّان (Buzzer)', emoji: '🔔', cat: 'إخراج', build: buzzerModule, pins: { S: 'in', '-': 'gnd' }, desc: 'طنّان فعّال: يصفّر لما تعطيه HIGH، أو يعزف نغمة بـ tone().', current: 0.025 },
  servo: { name: 'سيرفو SG90', emoji: '🦾', cat: 'حركة', build: servoModule, pins: { GND: 'gnd', VCC: 'vcc', SIG: 'in' }, vcc: [4.5, 6.2], desc: 'محرك يتحرك لزاوية محددة (0–180°). البني GND، الأحمر 5V، البرتقالي الإشارة.', current: 0.25 },
  motor: { name: 'محرك DC بعجلة', emoji: '⚙️', cat: 'حركة', build: motorModule, pins: { 'M+': 'motor', 'M-': 'motor' }, desc: 'محرك TT أصفر بعجلة. يسحب 150–250mA — لازم درايفر، لا توصله بالمنفذ مباشرة!' },
  l298n: { name: 'درايفر محركات L298N', emoji: '🎛️', cat: 'حركة', build: l298nModule, pins: { ENA: 'in', IN1: 'in', IN2: 'in', IN3: 'in', IN4: 'in', ENB: 'in', OUT1: 'mout', OUT2: 'mout', OUT3: 'mout', OUT4: 'mout', '12V': 'vm', GND: 'gnd', '5V': 'out5' }, desc: 'يتحكم بمحركين: IN1/IN2 للاتجاه و ENA للسرعة (PWM). يحتاج مصدر خارجي على 12V وأرضي مشترك مع اللوحة.', optional: ['IN3', 'IN4', 'ENB', 'OUT3', 'OUT4', '5V', 'ENA'] },
  battery: { name: 'حامل بطاريات 4×AA ‏(6V)', emoji: '🔋', cat: 'طاقة', build: batteryModule, pins: { '+': 'bat+', '-': 'bat-' }, desc: 'مصدر طاقة منفصل للمحركات (6V).' },
  button: { name: 'وحدة زر', emoji: '🔘', cat: 'حساسات', build: buttonModule, pins: { VCC: 'vcc', OUT: 'out', GND: 'gnd' }, vcc: [2.7, 5.5], desc: 'زر مع مقاومة سحب للأسفل: الضغط = HIGH.', current: 0.001 },
  pot: { name: 'مقاومة متغيرة', emoji: '🎚️', cat: 'حساسات', build: potModule, pins: { VCC: 'vcc', OUT: 'aout', GND: 'gnd' }, vcc: [0, 5.5], desc: 'لف المقبض: الجهد على OUT يتغير من 0 إلى VCC.', current: 0.0005 },
  ldr: { name: 'حساس ضوء LDR', emoji: '☀️', cat: 'حساسات', build: ldrModule, pins: { VCC: 'vcc', GND: 'gnd', AO: 'aout' }, vcc: [3.0, 5.5], desc: 'كل ما زاد الضوء نزل الجهد على AO.', current: 0.002 },
  tmp36: { name: 'حساس حرارة TMP36', emoji: '🌡️', cat: 'حساسات', build: tmpModule, pins: { VCC: 'vcc', OUT: 'aout', GND: 'gnd' }, vcc: [2.7, 5.5], desc: 'الجهد = 0.5V + 10mV لكل درجة مئوية.', current: 0.0001 },
  pir: { name: 'حساس حركة PIR', emoji: '🚶', cat: 'حساسات', build: pirModule, pins: { VCC: 'vcc', OUT: 'out33', GND: 'gnd' }, vcc: [4.5, 20], desc: 'HC-SR501: يطلع 3.3V لما يحس بحركة إنسان. آمن على لوحات 3.3V.', current: 0.0001 },
  hcsr04: { name: 'حساس مسافة HC-SR04', emoji: '📏', cat: 'حساسات', build: hcsr04Module, pins: { VCC: 'vcc', TRIG: 'in', ECHO: 'out', GND: 'gnd' }, vcc: [4.5, 5.5], desc: 'يرسل موجة فوق صوتية ويقيس زمن رجوعها. ECHO يطلع 5V!', current: 0.015 },
  lcd: { name: 'شاشة LCD 16×2 ‏(I2C)', emoji: '🖥️', cat: 'شاشات', build: lcdModule, pins: { GND: 'gnd', VCC: 'vcc', SDA: 'sda', SCL: 'scl' }, vcc: [4.5, 5.5], desc: 'شاشة سطرين بـ4 أسلاك فقط عبر I2C (العنوان 0x27).', current: 0.03 },
  divider: { name: 'مقسّم جهد 5V→3.3V', emoji: '🪜', cat: 'طاقة', build: dividerModule, pins: { IN: 'din', OUT: 'dout', GND: 'gnd' }, desc: 'مقاومتين (1k + 2k): يحوّل إشارة 5V إلى 3.3V حتى تحمي لوحات 3.3V.' },
};
export const MODULE_ORDER = ['led', 'buzzer', 'button', 'pot', 'ldr', 'tmp36', 'pir', 'hcsr04', 'servo', 'motor', 'l298n', 'battery', 'lcd', 'divider'];

export function buildModule(type, props = {}) {
  const spec = MODULES[type];
  const g = spec.build(props);
  g.traverse((o) => { o.castShadow = true; });
  g.userData.type = type;
  if (!g.userData.pinRoot) g.userData.pinRoot = g;
  return g;
}
