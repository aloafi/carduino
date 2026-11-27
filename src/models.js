// ومضة — نماذج ثلاثية الأبعاد إجرائية (بدون ملفات خارجية)
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { LED_COLORS } from './sim.js';
import { PI_HEADER } from './pi.js';

export const PX = 48; // بكسل لكل وحدة (وحدة = 2.54mm)
const mats = {};
export function mat(key, opts) {
  if (!mats[key]) mats[key] = new THREE.MeshStandardMaterial(opts);
  return mats[key];
}
export const M = {
  metal: () => mat('metal', { color: 0xd9dde3, metalness: 1, roughness: 0.28 }),
  gold: () => mat('gold', { color: 0xe8c26a, metalness: 1, roughness: 0.25 }),
  black: () => mat('black', { color: 0x15161a, roughness: 0.55 }),
  blackPlastic: () => mat('blackPlastic', { color: 0x202227, roughness: 0.4 }),
  chip: () => mat('chip', { color: 0x1b1c20, roughness: 0.35, metalness: 0.1 }),
  white: () => mat('white', { color: 0xf3f1ea, roughness: 0.6 }),
  copper: () => mat('copper', { color: 0xd88b4a, metalness: 1, roughness: 0.3 }),
};

function canvasTex(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d'); draw(g, w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}

// ———————————————————————————— الطاولة
export function makeBench() {
  const g = new THREE.Group();
  const tex = canvasTex(2048, 2048, (c, w, h) => {
    c.fillStyle = '#1f5a4c'; c.fillRect(0, 0, w, h);
    const step = w / 64;
    for (let i = 0; i <= 64; i++) {
      c.strokeStyle = i % 8 === 0 ? 'rgba(255,255,255,0.22)' : 'rgba(255,255,255,0.08)';
      c.lineWidth = i % 8 === 0 ? 3 : 1.5;
      c.beginPath(); c.moveTo(i * step, 0); c.lineTo(i * step, h); c.stroke();
      c.beginPath(); c.moveTo(0, i * step); c.lineTo(w, i * step); c.stroke();
    }
    c.fillStyle = 'rgba(255,255,255,0.18)'; c.font = 'bold 34px sans-serif';
    for (let i = 0; i < 64; i += 8) c.fillText(String(i), i * step + 6, 36);
    c.save(); c.globalAlpha = 0.18; c.strokeStyle = '#fff'; c.lineWidth = 3;
    for (const a of [30, 45, 60]) { c.beginPath(); c.moveTo(w * 0.86, h * 0.92); c.lineTo(w * 0.86 - Math.cos(a * Math.PI / 180) * 260, h * 0.92 - Math.sin(a * Math.PI / 180) * 260); c.stroke(); }
    c.restore();
  });
  const mat1 = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.92 });
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(128, 1.2, 80), mat1);
  mesh.position.y = -0.6; mesh.receiveShadow = true;
  g.add(mesh);
  const desk = new THREE.Mesh(new THREE.BoxGeometry(170, 3, 110), new THREE.MeshStandardMaterial({ color: 0x4a3a2c, roughness: 0.7 }));
  desk.position.y = -2.7; desk.receiveShadow = true;
  g.add(desk);
  return g;
}

// ———————————————————————————— البريدبورد
export const BB = {
  cols: 30,
  rowsTop: ['a', 'b', 'c', 'd', 'e'], rowsBot: ['f', 'g', 'h', 'i', 'j'],
  colX: (c) => c - 15.5,
  rowZ: { a: -6, b: -5, c: -4, d: -3, e: -2, f: 2, g: 3, h: 4, i: 5, j: 6 },
  rails: { tn: -10, tp: -9, bp: 9, bn: 10 },
  railX: (p) => p - 14,
  railPositions: () => { const r = []; for (let p = 0; p <= 28; p++) if (p % 6 !== 5) r.push(p); return r; },
  W: 33, D: 23.4, H: 1.0,
};

export function makeBreadboard() {
  const g = new THREE.Group();
  const W = BB.W, D = BB.D;
  const tex = canvasTex(W * PX, D * PX, (c, w, h) => {
    c.fillStyle = '#f4f2ec'; c.fillRect(0, 0, w, h);
    const X = (x) => (x + W / 2) * PX, Z = (z) => (z + D / 2) * PX;
    // القناة الوسطى
    c.fillStyle = '#dedad0'; c.fillRect(0, Z(-0.45), w, 0.9 * PX);
    // خطوط القضبان
    const line = (z, col) => { c.strokeStyle = col; c.lineWidth = 4; c.beginPath(); c.moveTo(X(-14.6), Z(z)); c.lineTo(X(14.6), Z(z)); c.stroke(); };
    line(-11, '#2d6cdf'); line(-8.1, '#e0393e'); line(8.1, '#e0393e'); line(11, '#2d6cdf');
    c.font = 'bold 30px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillStyle = '#2d6cdf'; c.fillText('−', X(-15.6), Z(-10)); c.fillText('−', X(15.6), Z(10)); c.fillText('−', X(15.6), Z(-10)); c.fillText('−', X(-15.6), Z(10));
    c.fillStyle = '#e0393e'; c.fillText('+', X(-15.6), Z(-9)); c.fillText('+', X(15.6), Z(9)); c.fillText('+', X(15.6), Z(-9)); c.fillText('+', X(-15.6), Z(9));
    const hole = (x, z) => {
      c.fillStyle = '#c9c5ba'; c.fillRect(X(x) - 13, Z(z) - 13, 26, 26);
      c.fillStyle = '#26262a'; c.fillRect(X(x) - 9, Z(z) - 9, 18, 18);
    };
    for (let col = 1; col <= 30; col++) {
      for (const r of [...BB.rowsTop, ...BB.rowsBot]) hole(BB.colX(col), BB.rowZ[r]);
      if (col === 1 || col % 5 === 0) {
        c.fillStyle = '#555'; c.font = '22px sans-serif';
        c.fillText(String(col), X(BB.colX(col)), Z(-7.1)); c.fillText(String(col), X(BB.colX(col)), Z(7.1));
      }
    }
    c.font = 'bold 22px sans-serif'; c.fillStyle = '#555';
    for (const r of [...BB.rowsTop, ...BB.rowsBot]) { c.fillText(r, X(-15.4), Z(BB.rowZ[r])); c.fillText(r, X(15.4), Z(BB.rowZ[r])); }
    for (const p of BB.railPositions()) for (const k in BB.rails) hole(BB.railX(p), BB.rails[k]);
  });
  const top = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.75 });
  const side = new THREE.MeshStandardMaterial({ color: 0xeeebe3, roughness: 0.75 });
  const body = new THREE.Mesh(new THREE.BoxGeometry(W, BB.H, D), [side, side, top, side, side, side]);
  body.position.y = BB.H / 2; body.castShadow = true; body.receiveShadow = true;
  g.add(body);
  const groove = new THREE.Mesh(new THREE.BoxGeometry(W - 0.2, 0.05, 0.8), new THREE.MeshStandardMaterial({ color: 0xcfcabd, roughness: 0.9 }));
  groove.position.y = BB.H + 0.005; g.add(groove);
  g.userData.kind = 'breadboard';
  return g;
}

// ———————————————————————————— الأردوينو أونو
export const ARD = {
  W: 27, D: 21, top: 1.0, headerH: 0.85,
  digital: (() => {
    const d = {};
    for (let i = 0; i <= 7; i++) d['D' + i] = 11.5 - i;
    const h2 = ['D8', 'D9', 'D10', 'D11', 'D12', 'D13', 'GND1', 'AREF', 'SDA', 'SCL'];
    h2.forEach((n, i) => (d[n] = 2.9 - i));
    return d;
  })(),
  power: { IOREF: -2.5, RESET: -1.5, '3V3': -0.5, '5V': 0.5, GND2: 1.5, GND3: 2.5, VIN: 3.5, A0: 5.5, A1: 6.5, A2: 7.5, A3: 8.5, A4: 9.5, A5: 10.5 },
  zDig: -9.3, zPow: 9.3,
};

function header(n, female = true) {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.BoxGeometry(n, 0.85, 0.95), M.black());
  body.position.y = 0.425; body.castShadow = true; g.add(body);
  if (female) {
    const holeM = mat('hole', { color: 0x050505, roughness: 1 });
    for (let i = 0; i < n; i++) {
      const h = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.42), holeM);
      h.rotation.x = -Math.PI / 2; h.position.set(i - (n - 1) / 2, 0.856, 0); g.add(h);
    }
  }
  return g;
}

export function makeArduino() {
  const g = new THREE.Group();
  const { W, D } = ARD;
  const tex = canvasTex(W * PX, D * PX, (c, w, h) => {
    const grd = c.createLinearGradient(0, 0, w, h); grd.addColorStop(0, '#0a7f86'); grd.addColorStop(1, '#086a70');
    c.fillStyle = grd; c.fillRect(0, 0, w, h);
    const X = (x) => (x + W / 2) * PX, Z = (z) => (z + D / 2) * PX;
    c.strokeStyle = 'rgba(255,255,255,0.12)'; c.lineWidth = 3;
    for (let i = 0; i < 14; i++) { c.beginPath(); c.moveTo(X(-6 + i * 0.9), Z(-7.5)); c.lineTo(X(-6 + i * 0.9), Z(-3) + i * 4); c.lineTo(X(4 + i * 0.4), Z(1.2)); c.stroke(); }
    c.fillStyle = '#fff'; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.font = 'bold 120px sans-serif'; c.fillText('UNO', X(-4), Z(-1.3));
    c.font = 'bold 34px sans-serif'; c.fillText('ARDUINO-COMPATIBLE  •  R3', X(-4), Z(1.4));
    c.font = 'bold 26px sans-serif';
    c.fillText('DIGITAL (PWM ~)', X(5), Z(-7.3));
    c.fillText('POWER', X(0.5), Z(7.4)); c.fillText('ANALOG IN', X(8), Z(7.4));
    c.font = 'bold 20px monospace';
    for (const k in ARD.digital) {
      const lbl = k.replace(/^D/, '').replace(/GND1/, 'GND');
      const pwm = ['D3', 'D5', 'D6', 'D9', 'D10', 'D11'].includes(k) ? '~' : '';
      c.save(); c.translate(X(ARD.digital[k]), Z(-8.15)); c.rotate(-Math.PI / 2); c.fillText(pwm + lbl, 0, 0); c.restore();
    }
    for (const k in ARD.power) {
      const lbl = k.replace(/GND\d/, 'GND');
      c.save(); c.translate(X(ARD.power[k]), Z(8.3)); c.rotate(-Math.PI / 2); c.fillText(lbl, 0, 0); c.restore();
    }
    c.font = '18px monospace'; c.fillText('L', X(-6.2), Z(-5.6)); c.fillText('ON', X(9.6), Z(-5.4)); c.fillText('TX RX', X(-6.4), Z(-3.6));
    // ثقوب التثبيت
    c.fillStyle = '#f2f2f2';
    for (const [x, z] of [[-12, -8.5], [12.2, 9], [-12, 9], [10.8, -8.6]]) { c.beginPath(); c.arc(X(x), Z(z), 26, 0, Math.PI * 2); c.fill(); c.fillStyle = '#044'; c.beginPath(); c.arc(X(x), Z(z), 14, 0, Math.PI * 2); c.fill(); c.fillStyle = '#f2f2f2'; }
  });
  const side = new THREE.MeshStandardMaterial({ color: 0x075a60, roughness: 0.6 });
  const pcb = new THREE.Mesh(new THREE.BoxGeometry(W, 0.16, D), [side, side, new THREE.MeshStandardMaterial({ map: tex, roughness: 0.5, metalness: 0.05 }), side, side, side]);
  pcb.position.y = ARD.top - 0.08; pcb.castShadow = true; pcb.receiveShadow = true; g.add(pcb);
  // قوائم
  for (const [x, z] of [[-12, -8.5], [12.2, 9], [-12, 9], [10.8, -8.6]]) {
    const s = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, ARD.top - 0.16, 10), M.white()); s.position.set(x, (ARD.top - 0.16) / 2, z); g.add(s);
  }
  const h1 = header(8); h1.position.set((ARD.digital.D0 + ARD.digital.D7) / 2, ARD.top, ARD.zDig); g.add(h1);
  const h2 = header(10); h2.position.set((ARD.digital.D8 + ARD.digital.SCL) / 2, ARD.top, ARD.zDig); g.add(h2);
  const h3 = header(8); h3.position.set(0, ARD.top, ARD.zPow); g.add(h3);
  const h4 = header(6); h4.position.set(8, ARD.top, ARD.zPow); g.add(h4);
  // USB-B
  const usb = new THREE.Mesh(new THREE.BoxGeometry(6.4, 4.3, 4.8), M.metal()); usb.position.set(-11.6, ARD.top + 2.15, -4.2); usb.castShadow = true; g.add(usb);
  const usbIn = new THREE.Mesh(new THREE.BoxGeometry(0.1, 2.8, 3.2), M.black()); usbIn.position.set(-14.81, ARD.top + 2.1, -4.2); g.add(usbIn);
  // قابس الطاقة
  const dc = new THREE.Mesh(new THREE.BoxGeometry(5.6, 4.3, 3.6), M.blackPlastic()); dc.position.set(-11.2, ARD.top + 2.15, 6.6); dc.castShadow = true; g.add(dc);
  // المعالج ATmega328P
  const chip = new THREE.Mesh(new RoundedBoxGeometry(14, 1.3, 3.6, 2, 0.15), M.chip()); chip.position.set(5, ARD.top + 1.0, 3.8); chip.castShadow = true; g.add(chip);
  const sock = new THREE.Mesh(new THREE.BoxGeometry(14.4, 0.4, 4.4), M.black()); sock.position.set(5, ARD.top + 0.2, 3.8); g.add(sock);
  const chipLbl = canvasTex(560, 144, (c, w, h) => { c.fillStyle = '#1b1c20'; c.fillRect(0, 0, w, h); c.fillStyle = '#9aa0a8'; c.font = 'bold 44px monospace'; c.textAlign = 'center'; c.fillText('ATMEGA328P', w / 2, 66); c.font = '28px monospace'; c.fillText('8-bit AVR  16MHz', w / 2, 110); });
  const cl = new THREE.Mesh(new THREE.PlaneGeometry(12, 3.1), new THREE.MeshStandardMaterial({ map: chipLbl, roughness: 0.4 })); cl.rotation.x = -Math.PI / 2; cl.position.set(5, ARD.top + 1.66, 3.8); g.add(cl);
  for (let i = 0; i < 14; i++) for (const s of [-1, 1]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.7, 0.5), M.metal()); leg.position.set(5 - 6.5 + i, ARD.top + 0.6, 3.8 + s * 1.95); g.add(leg);
  }
  // كريستال وزر ريست ومنظم
  const xtal = new THREE.Mesh(new THREE.BoxGeometry(4.4, 1.4, 1.8), M.metal()); xtal.position.set(2, ARD.top + 0.7, -1.4); xtal.scale.set(1, 1, 1); g.add(xtal);
  const rst = new THREE.Mesh(new THREE.BoxGeometry(2.4, 1.0, 2.4), M.metal()); rst.position.set(-10, ARD.top + 0.5, -8.2); g.add(rst);
  const rstB = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.7, 0.5, 16), mat('red', { color: 0xc4262e, roughness: 0.5 })); rstB.position.set(-10, ARD.top + 1.2, -8.2); g.add(rstB);
  const reg = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.2, 2.6), M.chip()); reg.position.set(-9.5, ARD.top + 0.6, 1.2); g.add(reg);
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.1, 2.6, 20), mat('cap', { color: 0x1a1a1a, roughness: 0.4, metalness: 0.4 })); cap.position.set(-6.5, ARD.top + 1.3, 6.5); g.add(cap);
  const capTop = new THREE.Mesh(new THREE.CylinderGeometry(1.05, 1.05, 0.05, 20), M.metal()); capTop.position.set(-6.5, ARD.top + 2.62, 6.5); g.add(capTop);
  const icsp = header(3, false); icsp.position.set(12.4, ARD.top, 1); icsp.rotation.y = Math.PI / 2; g.add(icsp);
  // LEDs اللوحة
  const mkLed = (x, z, color) => {
    const m = new THREE.MeshStandardMaterial({ color: 0x333333, emissive: color, emissiveIntensity: 0, roughness: 0.3 });
    const l = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.35, 0.5), m); l.position.set(x, ARD.top + 0.18, z); g.add(l);
    return m;
  };
  g.userData.ledL = mkLed(-7.2, -5.6, 0xffa020);
  g.userData.ledOn = mkLed(8.6, -5.4, 0x30ff60);
  g.userData.ledOn.emissiveIntensity = 2.2;
  g.userData.ledTX = mkLed(-7.2, -3.6, 0xffa020);
  g.userData.kind = 'arduino';
  return g;
}

// ———————————————————————————— الراسبيري باي
export const PI = { W: 33.5, D: 22, top: 1.0, pinH: 0.95, x0: -13.5, zOdd: -8.9, zEven: -9.9 };
export function piPinPos(n) { // n: 1..40
  const k = Math.floor((n - 1) / 2);
  return { x: PI.x0 + k, z: n % 2 === 1 ? PI.zOdd : PI.zEven };
}

export function makePi() {
  const g = new THREE.Group();
  const { W, D } = PI;
  const tex = canvasTex(W * PX, D * PX, (c, w, h) => {
    const grd = c.createLinearGradient(0, 0, w, h); grd.addColorStop(0, '#1d7a43'); grd.addColorStop(1, '#16683a');
    c.fillStyle = grd; c.fillRect(0, 0, w, h);
    const X = (x) => (x + W / 2) * PX, Z = (z) => (z + D / 2) * PX;
    c.strokeStyle = 'rgba(255,230,140,0.12)'; c.lineWidth = 3;
    for (let i = 0; i < 20; i++) { c.beginPath(); c.moveTo(X(-10 + i), Z(-7.6)); c.lineTo(X(-6 + i * 0.6), Z(-3)); c.lineTo(X(-6 + i * 0.6), Z(4)); c.stroke(); }
    c.fillStyle = '#fff'; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.font = 'bold 46px sans-serif'; c.fillText('Raspberry Pi 4', X(-6), Z(6.2));
    c.font = '28px sans-serif'; c.fillText('Model B  •  40-pin GPIO  •  3.3V logic', X(-6), Z(7.8));
    c.font = 'bold 15px monospace';
    for (let n = 1; n <= 40; n++) {
      const p = piPinPos(n); const name = PI_HEADER[n - 1].replace('GPIO', 'G');
      c.fillStyle = name === 'GND' ? '#cfd3d8' : name.includes('V') ? '#ffb4b4' : '#ffe9a6';
      c.save(); c.translate(X(p.x), Z(n % 2 ? -7.7 : -10.75)); c.rotate(-Math.PI / 2); c.fillText(name, 0, 0); c.restore();
    }
    c.fillStyle = '#fff'; c.font = 'bold 18px monospace'; c.fillText('1', X(PI.x0) - 22, Z(PI.zOdd)); c.fillText('2', X(PI.x0) - 22, Z(PI.zEven));
    c.fillStyle = '#f2f2f2';
    for (const [x, z] of [[-13.2, -8.8], [9.6, -8.8], [-13.2, 8.8], [9.6, 8.8]]) { c.beginPath(); c.arc(X(x), Z(z), 28, 0, Math.PI * 2); c.fill(); c.fillStyle = '#063'; c.beginPath(); c.arc(X(x), Z(z), 15, 0, Math.PI * 2); c.fill(); c.fillStyle = '#f2f2f2'; }
  });
  const side = new THREE.MeshStandardMaterial({ color: 0x115a30, roughness: 0.6 });
  const pcb = new THREE.Mesh(new THREE.BoxGeometry(W, 0.16, D), [side, side, new THREE.MeshStandardMaterial({ map: tex, roughness: 0.5 }), side, side, side]);
  pcb.position.y = PI.top - 0.08; pcb.castShadow = true; pcb.receiveShadow = true; g.add(pcb);
  for (const [x, z] of [[-13.2, -8.8], [9.6, -8.8], [-13.2, 8.8], [9.6, 8.8]]) {
    const s = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.4, PI.top - 0.16, 10), M.metal()); s.position.set(x, (PI.top - 0.16) / 2, z); g.add(s);
  }
  // الهيدر 2×20 ذكور
  const base = new THREE.Mesh(new THREE.BoxGeometry(20, 0.9, 2), M.black()); base.position.set(PI.x0 + 9.5, PI.top + 0.45, (PI.zOdd + PI.zEven) / 2); base.castShadow = true; g.add(base);
  const pinGeo = new THREE.BoxGeometry(0.25, 2.4, 0.25);
  const pins = new THREE.InstancedMesh(pinGeo, M.gold(), 40);
  const m4 = new THREE.Matrix4();
  for (let n = 1; n <= 40; n++) { const p = piPinPos(n); m4.makeTranslation(p.x, PI.top + 0.2, p.z); pins.setMatrixAt(n - 1, m4); }
  pins.castShadow = true; g.add(pins);
  // المعالج والذاكرة
  const soc = new THREE.Mesh(new RoundedBoxGeometry(5.9, 0.9, 5.9, 2, 0.15), M.metal()); soc.position.set(-3.6, PI.top + 0.45, -1.2); soc.castShadow = true; g.add(soc);
  const socL = canvasTex(256, 256, (c) => { c.fillStyle = '#c9ced4'; c.fillRect(0, 0, 256, 256); c.fillStyle = '#5c636b'; c.font = 'bold 30px monospace'; c.textAlign = 'center'; c.fillText('BCM2711', 128, 110); c.font = '22px monospace'; c.fillText('ARM Cortex-A72', 128, 150); });
  const sl = new THREE.Mesh(new THREE.PlaneGeometry(5.6, 5.6), new THREE.MeshStandardMaterial({ map: socL, metalness: 0.8, roughness: 0.35 })); sl.rotation.x = -Math.PI / 2; sl.position.set(-3.6, PI.top + 0.91, -1.2); g.add(sl);
  const ram = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.6, 5.4), M.chip()); ram.position.set(2.6, PI.top + 0.3, -1.2); g.add(ram);
  // المنافذ
  const eth = new THREE.Mesh(new THREE.BoxGeometry(8.4, 5.3, 6.3), M.metal()); eth.position.set(13.6, PI.top + 2.65, 4.6); eth.castShadow = true; g.add(eth);
  for (const z of [-5.6, -0.4]) {
    const usb = new THREE.Mesh(new THREE.BoxGeometry(6.9, 6.2, 5.8), M.metal()); usb.position.set(14, PI.top + 3.1, z); usb.castShadow = true; g.add(usb);
    const blue = new THREE.Mesh(new THREE.BoxGeometry(0.1, 1.2, 4.4), mat('usbBlue', { color: 0x1f5fff, roughness: 0.4 })); blue.position.set(17.5, PI.top + 4.4, z); g.add(blue);
    const blk = new THREE.Mesh(new THREE.BoxGeometry(0.1, 1.2, 4.4), M.black()); blk.position.set(17.5, PI.top + 1.8, z); g.add(blk);
  }
  for (const x of [-9.8, -5.6]) { const h = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.2, 3), M.metal()); h.position.set(x, PI.top + 0.6, 10.2); g.add(h); }
  const usbc = new THREE.Mesh(new THREE.BoxGeometry(3.6, 1.3, 2.9), M.metal()); usbc.position.set(-13, PI.top + 0.65, 10.3); g.add(usbc);
  const audio = new THREE.Mesh(new THREE.BoxGeometry(2.6, 2.4, 4.8), M.black()); audio.position.set(-0.8, PI.top + 1.2, 9.4); g.add(audio);
  const mk = (x, z, color) => { const m = new THREE.MeshStandardMaterial({ color: 0x333333, emissive: color, emissiveIntensity: 0, roughness: 0.3 }); const l = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.35, 0.5), m); l.position.set(x, PI.top + 0.18, z); g.add(l); return m; };
  g.userData.ledPwr = mk(-15.6, 3.2, 0xff2020); g.userData.ledPwr.emissiveIntensity = 2;
  g.userData.ledAct = mk(-15.6, 4.4, 0x30ff60);
  g.userData.kind = 'pi';
  return g;
}

// ———————————————————————————— بطارية 9V
export const BAT = { W: 10.4, D: 6.9, H: 19, plusX: 2.5, minusX: -2.5 };
export function makeBattery() {
  const g = new THREE.Group();
  const tex = canvasTex(512, 1024, (c, w, h) => {
    const grd = c.createLinearGradient(0, 0, 0, h); grd.addColorStop(0, '#ffcf2e'); grd.addColorStop(0.5, '#ff9c1a'); grd.addColorStop(1, '#1b1b1b');
    c.fillStyle = grd; c.fillRect(0, 0, w, h);
    c.fillStyle = '#111'; c.textAlign = 'center'; c.font = 'bold 190px sans-serif'; c.fillText('9V', w / 2, 420);
    c.font = 'bold 54px sans-serif'; c.fillText('ALKALINE', w / 2, 520);
    c.fillStyle = '#ffd25a'; c.font = 'bold 40px sans-serif'; c.fillText('+   −', w / 2, 960);
  });
  const sideM = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.45, metalness: 0.2 });
  const darkM = new THREE.MeshStandardMaterial({ color: 0x202020, roughness: 0.5 });
  const body = new THREE.Mesh(new RoundedBoxGeometry(BAT.W, BAT.H, BAT.D, 3, 0.6), [sideM, sideM, darkM, darkM, sideM, sideM]);
  body.position.y = BAT.H / 2; body.castShadow = true; g.add(body);
  // الأقطاب
  const plus = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.1, 1.0, 6), M.metal()); plus.position.set(BAT.plusX, BAT.H + 0.5, 0); g.add(plus);
  const minus = new THREE.Mesh(new THREE.CylinderGeometry(1.35, 1.35, 1.0, 8, 1, true), M.metal()); minus.position.set(BAT.minusX, BAT.H + 0.5, 0); g.add(minus);
  const minusTop = new THREE.Mesh(new THREE.TorusGeometry(1.1, 0.25, 6, 12), M.metal()); minusTop.rotation.x = Math.PI / 2; minusTop.position.set(BAT.minusX, BAT.H + 1.0, 0); g.add(minusTop);
  g.userData.kind = 'battery';
  g.userData.setLabel = (v) => {
    const t = canvasTex(512, 1024, (c, w, h) => {
      const grd = c.createLinearGradient(0, 0, 0, h); grd.addColorStop(0, '#ffcf2e'); grd.addColorStop(0.5, '#ff9c1a'); grd.addColorStop(1, '#1b1b1b');
      c.fillStyle = grd; c.fillRect(0, 0, w, h);
      c.fillStyle = '#111'; c.textAlign = 'center'; c.font = 'bold 170px sans-serif'; c.fillText(v + 'V', w / 2, 420);
      c.font = 'bold 54px sans-serif'; c.fillText(v === 9 ? 'ALKALINE' : 'PACK', w / 2, 520);
    });
    sideM.map = t; sideM.needsUpdate = true;
  };
  return g;
}

// ———————————————————————————— المكونات
const BAND = ['#111111', '#7b3f00', '#e02020', '#ff7a00', '#f5d400', '#1ea83c', '#1f5bff', '#8a2be2', '#888888', '#ffffff'];
export function resistorBands(ohms) {
  let exp = 0, v = ohms;
  while (v >= 100) { v /= 10; exp++; }
  while (v < 10 && exp > -2) { v *= 10; exp--; }
  v = Math.round(v);
  if (v >= 100) { v = Math.round(v / 10); exp++; }
  const d1 = Math.floor(v / 10), d2 = v % 10;
  const mult = exp >= 0 ? BAND[exp] : exp === -1 ? '#d4af37' : '#c0c0c0';
  return [BAND[d1], BAND[d2], mult, '#d4af37'];
}
export const BAND_NAMES = ['أسود', 'بني', 'أحمر', 'برتقالي', 'أصفر', 'أخضر', 'أزرق', 'بنفسجي', 'رمادي', 'أبيض'];

function tube(points, r, material, tension = 0.0) {
  const curve = new THREE.CatmullRomCurve3(points, false, 'catmullrom', tension);
  const m = new THREE.Mesh(new THREE.TubeGeometry(curve, Math.max(8, points.length * 8), r, 8, false), material);
  m.castShadow = true;
  return m;
}

function legPath(p, top, end) {
  return [new THREE.Vector3(p.x, p.y - 0.4, p.z), new THREE.Vector3(p.x, p.y + 0.05, p.z), new THREE.Vector3(p.x, top - 0.25, p.z), new THREE.Vector3((p.x * 0.7 + end.x * 0.3), top - 0.05, (p.z * 0.7 + end.z * 0.3)), end];
}

export function makeResistor(p1, p2, ohms) {
  const g = new THREE.Group();
  const d = p2.clone().sub(p1); d.y = 0;
  const len = d.length();
  const mid = p1.clone().add(p2).multiplyScalar(0.5);
  const h = Math.max(p1.y, p2.y) + 0.9;
  const dir = d.clone().normalize();
  const bodyLen = Math.min(2.4, Math.max(1.3, len - 1.0));
  const e1 = mid.clone().addScaledVector(dir, -bodyLen / 2); e1.y = h;
  const e2 = mid.clone().addScaledVector(dir, bodyLen / 2); e2.y = h;
  g.add(tube(legPath(p1, h, e1), 0.07, M.metal(), 0.1));
  g.add(tube(legPath(p2, h, e2), 0.07, M.metal(), 0.1));
  const body = new THREE.Group();
  const bodyM = new THREE.MeshStandardMaterial({ color: 0xd8c39a, roughness: 0.55 });
  const cyl = new THREE.Mesh(new THREE.CapsuleGeometry(0.34, bodyLen - 0.6, 6, 16), bodyM); cyl.rotation.z = Math.PI / 2; cyl.castShadow = true; body.add(cyl);
  const bands = resistorBands(ohms);
  const positions = [-0.34, -0.14, 0.06, 0.36].map((t) => t * (bodyLen / 1.6));
  bands.forEach((c, i) => {
    const b = new THREE.Mesh(new THREE.CylinderGeometry(0.352, 0.352, 0.13, 16), new THREE.MeshStandardMaterial({ color: c, roughness: 0.5, metalness: c === '#d4af37' ? 0.8 : 0 }));
    b.rotation.z = Math.PI / 2; b.position.x = positions[i]; body.add(b);
  });
  body.position.copy(mid); body.position.y = h;
  body.rotation.y = -Math.atan2(dir.z, dir.x);
  g.add(body);
  g.userData.bodyMat = bodyM;
  g.userData.center = body.position.clone();
  return g;
}

export function makeLED(p1, p2, color) {
  const g = new THREE.Group();
  const info = LED_COLORS[color] || LED_COLORS.red;
  const mid = p1.clone().add(p2).multiplyScalar(0.5);
  const h = Math.max(p1.y, p2.y) + 2.2;
  const d = p2.clone().sub(p1); d.y = 0; const dir = d.lengthSq() ? d.clone().normalize() : new THREE.Vector3(1, 0, 0);
  const a = mid.clone().addScaledVector(dir, -0.25); a.y = h;
  const k = mid.clone().addScaledVector(dir, 0.25); k.y = h;
  const leg = (p, e, bend) => tube([new THREE.Vector3(p.x, p.y - 0.4, p.z), new THREE.Vector3(p.x, p.y + 0.1, p.z), new THREE.Vector3(p.x, h - 0.9 - bend, p.z), new THREE.Vector3(e.x, h - 0.35, e.z), e], 0.055, M.metal(), 0.1);
  g.add(leg(p1, a, 0.25)); // الأنود (أطول، مع انحناءة)
  g.add(leg(p2, k, 0));
  const bodyM = new THREE.MeshPhysicalMaterial({ color: info.hex, roughness: 0.15, transmission: 0.0, transparent: true, opacity: 0.82, emissive: info.hex, emissiveIntensity: 0, clearcoat: 1 });
  const body = new THREE.Group();
  const cyl = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.62, 0.95, 24), bodyM); cyl.position.y = 0.47; body.add(cyl);
  const dome = new THREE.Mesh(new THREE.SphereGeometry(0.62, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), bodyM); dome.position.y = 0.95; body.add(dome);
  const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.72, 0.72, 0.16, 24), bodyM); rim.position.y = 0.08; body.add(rim);
  // الجانب المسطح (الكاثود)
  const flat = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.16, 0.5), mat('ledflat', { color: 0x999999 }));
  flat.position.set(0.7, 0.08, 0); body.add(flat);
  body.position.set(mid.x, h, mid.z);
  body.rotation.y = -Math.atan2(dir.z, dir.x);
  body.traverse((o) => (o.castShadow = true));
  g.add(body);
  // توهج
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), color: info.hex, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }));
  glow.position.set(mid.x, h + 0.8, mid.z); glow.scale.set(5, 5, 5);
  g.add(glow);
  g.userData = { bodyMat: bodyM, glow, center: new THREE.Vector3(mid.x, h + 0.6, mid.z), color: info.hex };
  return g;
}

let _glow;
export function glowTexture() {
  if (_glow) return _glow;
  _glow = canvasTex(128, 128, (c) => {
    const g = c.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.25, 'rgba(255,255,255,0.55)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = g; c.fillRect(0, 0, 128, 128);
  });
  return _glow;
}

export function makeButton(p1, p2) {
  const g = new THREE.Group();
  const mid = p1.clone().add(p2).multiplyScalar(0.5);
  const h = Math.max(p1.y, p2.y) + 0.5;
  for (const p of [p1, p2]) g.add(tube([new THREE.Vector3(p.x, p.y - 0.4, p.z), new THREE.Vector3(p.x, p.y + 0.1, p.z), new THREE.Vector3(p.x, h, p.z), new THREE.Vector3((p.x + mid.x) / 2, h, (p.z + mid.z) / 2)], 0.07, M.metal(), 0));
  const body = new THREE.Mesh(new RoundedBoxGeometry(2.4, 0.7, 2.4, 2, 0.12), M.blackPlastic()); body.position.set(mid.x, h + 0.35, mid.z); body.castShadow = true; g.add(body);
  const plate = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.05, 2.3), M.metal()); plate.position.set(mid.x, h + 0.72, mid.z); g.add(plate);
  const capM = new THREE.MeshStandardMaterial({ color: 0xd8262e, roughness: 0.45 });
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.62, 0.55, 24), capM); cap.position.set(mid.x, h + 1.0, mid.z); cap.castShadow = true; g.add(cap);
  g.userData = { cap, capY: h + 1.0, center: new THREE.Vector3(mid.x, h + 1, mid.z) };
  return g;
}

export function makeBuzzer(p1, p2) {
  const g = new THREE.Group();
  const mid = p1.clone().add(p2).multiplyScalar(0.5);
  const h = Math.max(p1.y, p2.y) + 0.4;
  for (const p of [p1, p2]) g.add(tube([new THREE.Vector3(p.x, p.y - 0.4, p.z), new THREE.Vector3(p.x, p.y + 0.1, p.z), new THREE.Vector3(p.x, h, p.z), new THREE.Vector3((p.x + mid.x) / 2, h + 0.1, (p.z + mid.z) / 2)], 0.06, M.metal(), 0));
  const body = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.5, 1.2, 32), M.blackPlastic()); body.position.set(mid.x, h + 0.6, mid.z); body.castShadow = true; g.add(body);
  const hole = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.25, 0.02, 12), mat('hole', { color: 0x050505 })); hole.position.set(mid.x, h + 1.21, mid.z); g.add(hole);
  const lbl = canvasTex(128, 128, (c) => { c.fillStyle = '#fff'; c.font = 'bold 70px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('+', 64, 64); });
  const plus = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 0.8), new THREE.MeshBasicMaterial({ map: lbl, transparent: true }));
  plus.rotation.x = -Math.PI / 2; const d = p1.clone().sub(mid).setY(0).normalize(); plus.position.set(mid.x + d.x * 0.9, h + 1.215, mid.z + d.z * 0.9); g.add(plus);
  g.userData = { body, baseY: h + 0.6, center: new THREE.Vector3(mid.x, h + 1, mid.z) };
  return g;
}

export function makePot(ps, pos) {
  const g = new THREE.Group();
  const mid = ps[1].clone();
  const h = mid.y + 1.4;
  for (const p of ps) g.add(tube([new THREE.Vector3(p.x, p.y - 0.4, p.z), new THREE.Vector3(p.x, p.y + 0.1, p.z), new THREE.Vector3(p.x, h - 0.4, p.z), new THREE.Vector3(p.x, h - 0.4, p.z - 0.8)], 0.08, M.metal(), 0));
  const body = new THREE.Mesh(new RoundedBoxGeometry(3.6, 2.0, 1.4, 2, 0.15), mat('potBlue', { color: 0x1f63d6, roughness: 0.45 }));
  body.position.set(mid.x, h + 0.4, mid.z - 1.1); body.castShadow = true; g.add(body);
  const knob = new THREE.Group();
  const k = new THREE.Mesh(new THREE.CylinderGeometry(1.0, 1.1, 1.6, 24), mat('knob', { color: 0xf1f1f1, roughness: 0.5 })); k.rotation.x = Math.PI / 2; knob.add(k);
  const notch = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.9, 0.1), M.black()); notch.position.set(0, 0.45, 0.81); knob.add(notch);
  knob.position.set(mid.x, h + 0.4, mid.z - 0.1 + 0.6); g.add(knob);
  knob.rotation.z = (0.5 - pos) * Math.PI * 1.5;
  g.userData = { knob, center: new THREE.Vector3(mid.x, h + 1, mid.z) };
  return g;
}

export function makeLDR(p1, p2) {
  const g = new THREE.Group();
  const mid = p1.clone().add(p2).multiplyScalar(0.5);
  const h = Math.max(p1.y, p2.y) + 1.6;
  for (const p of [p1, p2]) g.add(tube([new THREE.Vector3(p.x, p.y - 0.4, p.z), new THREE.Vector3(p.x, p.y + 0.1, p.z), new THREE.Vector3(p.x, h - 0.6, p.z), new THREE.Vector3((p.x + mid.x) / 2, h - 0.15, (p.z + mid.z) / 2)], 0.05, M.metal(), 0));
  const t = canvasTex(128, 128, (c) => { c.fillStyle = '#f0e3c8'; c.fillRect(0, 0, 128, 128); c.strokeStyle = '#c0471a'; c.lineWidth = 9; c.beginPath(); for (let i = 0; i < 6; i++) { c.moveTo(20, 18 + i * 18); c.lineTo(108, 18 + i * 18); } c.stroke(); });
  const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.75, 0.35, 24), [mat('ldrside', { color: 0xe8d9b8, roughness: 0.5 }), new THREE.MeshStandardMaterial({ map: t, roughness: 0.3 }), mat('ldrside', {})]);
  const d = p2.clone().sub(p1).setY(0);
  disc.rotation.x = Math.PI / 2; disc.position.set(mid.x, h, mid.z);
  const holder = new THREE.Group(); holder.add(disc); g.add(holder);
  holder.rotation.y = -Math.atan2(d.z, d.x) + Math.PI / 2;
  holder.position.set(0, 0, 0);
  disc.position.set(0, 0, 0); holder.position.set(mid.x, h, mid.z);
  disc.castShadow = true;
  g.userData = { center: new THREE.Vector3(mid.x, h, mid.z) };
  return g;
}

export const WIRE_COLORS = { red: 0xe53935, black: 0x1d1d1f, yellow: 0xf9c80e, green: 0x2fb344, blue: 0x2b6be4, orange: 0xff8a1f, white: 0xf2f2f2, purple: 0x8e44ff };
export const WIRE_COLOR_NAMES = { red: 'أحمر', black: 'أسود', yellow: 'أصفر', green: 'أخضر', blue: 'أزرق', orange: 'برتقالي', white: 'أبيض', purple: 'بنفسجي' };

export function wireCurve(p1, p2) {
  const d = p1.distanceTo(p2);
  const lift = Math.min(9, 1.6 + d * 0.18);
  const a = new THREE.Vector3(p1.x, p1.y + 0.9, p1.z);
  const b = new THREE.Vector3(p2.x, p2.y + 0.9, p2.z);
  const top = Math.max(a.y, b.y) + lift;
  const m1 = a.clone().lerp(b, 0.25); m1.y = top - lift * 0.15;
  const m2 = a.clone().lerp(b, 0.75); m2.y = top - lift * 0.15;
  return new THREE.CatmullRomCurve3([new THREE.Vector3(p1.x, p1.y + 0.35, p1.z), a, m1, m2, b, new THREE.Vector3(p2.x, p2.y + 0.35, p2.z)], false, 'centripetal');
}

export function makeWire(p1, p2, color) {
  const g = new THREE.Group();
  const curve = wireCurve(p1, p2);
  const m = new THREE.MeshStandardMaterial({ color: WIRE_COLORS[color] ?? WIRE_COLORS.red, roughness: 0.45 });
  const t = new THREE.Mesh(new THREE.TubeGeometry(curve, 64, 0.2, 10, false), m); t.castShadow = true; g.add(t);
  for (const p of [p1, p2]) {
    const pin = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.9, 8), M.metal()); pin.position.set(p.x, p.y - 0.05, p.z); g.add(pin);
    const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.26, 0.7, 12), M.black()); sleeve.position.set(p.x, p.y + 0.6, p.z); sleeve.castShadow = true; g.add(sleeve);
  }
  g.userData = { curve, mat: m, center: curve.getPoint(0.5) };
  return g;
}
