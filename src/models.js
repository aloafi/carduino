// ومضة — نماذج ثلاثية الأبعاد إجرائية (بدون ملفات خارجية)
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { LED_COLORS } from './sim.js';
import { PI_HEADER } from './pi.js';
import { kicad, kicadReady, K, fitTo, atPin1, onBoard } from './kicad.js';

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

export function canvasTex(w, h, draw, srgb = true) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d'); draw(g, w, h);
  const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}

// ———————————————————————————— الطاولة
export function makeBench() {
  const g = new THREE.Group();
  // حصيرة ESD مطاطية واقعية
  const W = 150, D = 104;
  const tex = canvasTex(2048, 1420, (c, w, h) => {
    c.fillStyle = '#2f6f5e'; c.fillRect(0, 0, w, h);
    const img = c.getImageData(0, 0, w, h); const d = img.data;
    for (let i = 0; i < d.length; i += 4) { const n = (Math.random() - 0.5) * 14; d[i] += n; d[i + 1] += n; d[i + 2] += n; }
    c.putImageData(img, 0, 0);
    const step = w / 75;
    for (let i = 0; i <= 75; i++) {
      c.strokeStyle = i % 5 === 0 ? 'rgba(255,255,255,0.20)' : 'rgba(255,255,255,0.07)'; c.lineWidth = i % 5 === 0 ? 2.5 : 1.2;
      c.beginPath(); c.moveTo(i * step, 0); c.lineTo(i * step, h); c.stroke();
      if (i * step < h) { c.beginPath(); c.moveTo(0, i * step); c.lineTo(w, i * step); c.stroke(); }
    }
    c.fillStyle = 'rgba(255,255,255,0.22)'; c.font = 'bold 30px sans-serif';
    for (let i = 0; i < 75; i += 10) c.fillText(String(i), i * step + 5, 30);
    c.font = 'bold 34px sans-serif'; c.fillStyle = 'rgba(255,255,255,0.28)';
    c.fillText('ESD SAFE WORK MAT  ⏚  ANTI-STATIC 10⁶–10⁹ Ω', 40, h - 34);
    c.strokeStyle = 'rgba(255,255,255,0.3)'; c.lineWidth = 3;
    c.beginPath(); c.arc(w - 120, h - 120, 60, 0, Math.PI * 2); c.stroke();
    c.beginPath(); c.moveTo(w - 120, h - 160); c.lineTo(w - 120, h - 120); c.moveTo(w - 150, h - 120); c.lineTo(w - 90, h - 120); c.moveTo(w - 140, h - 105); c.lineTo(w - 100, h - 105); c.moveTo(w - 130, h - 92); c.lineTo(w - 110, h - 92); c.stroke();
  });
  const bump = noiseTexture(512, 18);
  bump.repeat.set(8, 6); bump.wrapS = bump.wrapT = THREE.RepeatWrapping;
  const matM = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.93, bumpMap: bump, bumpScale: 0.6 });
  const edge = new THREE.MeshStandardMaterial({ color: 0x24584a, roughness: 0.9 });
  const mesh = new THREE.Mesh(new RoundedBoxGeometry(W, 1.2, D, 2, 0.5), [edge, edge, matM, edge, edge, edge]);
  mesh.position.y = -0.6; mesh.receiveShadow = true;
  g.add(mesh);
  // مكتب خشبي
  const wood = canvasTex(2048, 1024, (c, w, h) => {
    const grd = c.createLinearGradient(0, 0, 0, h); grd.addColorStop(0, '#a26b3f'); grd.addColorStop(1, '#8a5530');
    c.fillStyle = grd; c.fillRect(0, 0, w, h);
    for (let i = 0; i < 260; i++) {
      const y = Math.random() * h; const a = 0.04 + Math.random() * 0.1;
      c.strokeStyle = Math.random() < 0.5 ? `rgba(60,30,10,${a})` : `rgba(255,210,160,${a * 0.6})`;
      c.lineWidth = 1 + Math.random() * 4; c.beginPath(); c.moveTo(0, y);
      for (let x = 0; x <= w; x += 64) c.lineTo(x, y + Math.sin(x / 180 + i) * 6 + Math.sin(x / 47) * 2);
      c.stroke();
    }
    for (let k = 0; k < 7; k++) { const x = Math.random() * w, y = Math.random() * h; const r = c.createRadialGradient(x, y, 2, x, y, 40); r.addColorStop(0, 'rgba(70,35,12,0.55)'); r.addColorStop(1, 'rgba(70,35,12,0)'); c.fillStyle = r; c.beginPath(); c.ellipse(x, y, 40, 16, 0, 0, Math.PI * 2); c.fill(); }
  });
  wood.wrapS = wood.wrapT = THREE.RepeatWrapping; wood.repeat.set(1.4, 1);
  const desk = new THREE.Mesh(new RoundedBoxGeometry(210, 4, 150, 3, 1), new THREE.MeshStandardMaterial({ map: wood, roughness: 0.55, metalness: 0.0 }));
  desk.position.y = -3.2; desk.receiveShadow = true;
  g.add(desk);
  return g;
}

export function noiseTexture(size = 256, amp = 30) {
  return canvasTex(size, size, (c, w, h) => {
    const img = c.createImageData(w, h); const d = img.data;
    for (let i = 0; i < d.length; i += 4) { const v = 128 + (Math.random() - 0.5) * amp * 2; d[i] = d[i + 1] = d[i + 2] = v; d[i + 3] = 255; }
    c.putImageData(img, 0, 0);
  }, false);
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
  const bump = canvasTex(W * 24, D * 24, (c, w, h) => {
    c.fillStyle = '#fff'; c.fillRect(0, 0, w, h);
    const X = (x) => (x + W / 2) * 24, Z = (z) => (z + D / 2) * 24;
    c.fillStyle = '#9a9a9a'; c.fillRect(0, Z(-0.45), w, 0.9 * 24);
    const hole = (x, z) => { c.fillStyle = '#000'; c.fillRect(X(x) - 5, Z(z) - 5, 10, 10); };
    for (let col = 1; col <= 30; col++) for (const r of [...BB.rowsTop, ...BB.rowsBot]) hole(BB.colX(col), BB.rowZ[r]);
    for (const p of BB.railPositions()) for (const k in BB.rails) hole(BB.railX(p), BB.rails[k]);
  }, false);
  const top = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.62, bumpMap: bump, bumpScale: 2.2 });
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
  W: 27, D: 21, top: 1.0, headerH: 2.7,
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
  if (kicadReady(K.S1x8)) {
    // هيدرات أنثى حقيقية من KiCad (ارتفاع 8.5mm)
    g.add(atPin1(kicad(K.S1x8), ARD.digital.D0, ARD.top, ARD.zDig, -Math.PI / 2));
    g.add(atPin1(kicad(K.S1x10), ARD.digital.D8, ARD.top, ARD.zDig, -Math.PI / 2));
    g.add(atPin1(kicad(K.S1x8), -3.5, ARD.top, ARD.zPow, Math.PI / 2));
    g.add(atPin1(kicad(K.S1x6), ARD.power.A0, ARD.top, ARD.zPow, Math.PI / 2));
    // معالج ATmega328P في حزمة DIP-28 حقيقية
    g.add(atPin1(kicad(K.DIP28), 11.5, ARD.top + 0.35, 2.3, -Math.PI / 2));
    const sock = new THREE.Mesh(new RoundedBoxGeometry(14.2, 0.35, 3.9, 2, 0.08), M.black()); sock.position.set(5, ARD.top + 0.17, 3.8); g.add(sock);
    const lblT = canvasTex(640, 120, (c, w, h) => { c.fillStyle = '#1b1c20'; c.fillRect(0, 0, w, h); c.fillStyle = '#a2a8b0'; c.font = 'bold 46px monospace'; c.textAlign = 'center'; c.fillText('ATMEGA328P-PU', w / 2, 58); c.font = '28px monospace'; c.fillText('1927  AVR  16MHz', w / 2, 100); });
    const lbl = new THREE.Mesh(new THREE.PlaneGeometry(11.5, 2.15), new THREE.MeshStandardMaterial({ map: lblT, roughness: 0.45, transparent: true, opacity: 0.85 })); lbl.rotation.x = -Math.PI / 2; lbl.position.set(5, ARD.top + 0.35 + 1.46, 3.8); g.add(lbl);
    // الكريستال والمكثفات وقابس الطاقة
    g.add(atPin1(kicad(K.XTAL), 1.0, ARD.top, -1.4));
    g.add(atPin1(kicad(K.CP), -7.4, ARD.top, 7.4));
    g.add(atPin1(kicad(K.CP), -7.4, ARD.top, 4.4));
    g.add(fitTo(kicad(K.JACK), -10.6, ARD.top, 6.6, -Math.PI / 2));
  } else {
    const h1 = header(8); h1.position.set((ARD.digital.D0 + ARD.digital.D7) / 2, ARD.top, ARD.zDig); g.add(h1);
    const h2 = header(10); h2.position.set((ARD.digital.D8 + ARD.digital.SCL) / 2, ARD.top, ARD.zDig); g.add(h2);
    const h3 = header(8); h3.position.set(0, ARD.top, ARD.zPow); g.add(h3);
    const h4 = header(6); h4.position.set(8, ARD.top, ARD.zPow); g.add(h4);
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
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.1, 2.6, 20), mat('cap', { color: 0x1a1a1a, roughness: 0.4, metalness: 0.4 })); cap.position.set(-6.5, ARD.top + 1.3, 6.5); g.add(cap);
    const capTop = new THREE.Mesh(new THREE.CylinderGeometry(1.05, 1.05, 0.05, 20), M.metal()); capTop.position.set(-6.5, ARD.top + 2.62, 6.5); g.add(capTop);

  }
  // زر إعادة التشغيل ومنظم الجهد
  const rst = new THREE.Mesh(new THREE.BoxGeometry(2.4, 1.0, 2.4), M.metal()); rst.position.set(-10, ARD.top + 0.5, -8.2); g.add(rst);
  const rstB = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.7, 0.5, 16), mat('red', { color: 0xc4262e, roughness: 0.5 })); rstB.position.set(-10, ARD.top + 1.2, -8.2); g.add(rstB);
  const reg = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.2, 2.6), M.chip()); reg.position.set(-9.5, ARD.top + 0.6, 1.2); g.add(reg);
  // USB-B
  const usb = new THREE.Mesh(new THREE.BoxGeometry(6.4, 4.3, 4.8), M.metal()); usb.position.set(-11.6, ARD.top + 2.15, -4.2); usb.castShadow = true; g.add(usb);
  const usbIn = new THREE.Mesh(new THREE.BoxGeometry(0.1, 2.8, 3.2), M.black()); usbIn.position.set(-14.81, ARD.top + 2.1, -4.2); g.add(usbIn);
  const icsp = header(3, false); icsp.position.set(12.4, ARD.top, 1); icsp.rotation.y = Math.PI / 2; g.add(icsp);
  // LEDs اللوحة
  const mkLed = (x, z, color) => {
    const m = new THREE.MeshStandardMaterial({ color: 0x333333, emissive: color, emissiveIntensity: 0, roughness: 0.3 });
    const l = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.35, 0.5), m); l.position.set(x, ARD.top + 0.18, z); g.add(l);
    return m;
  };
  g.userData.ledL = mkLed(-7.2, -5.6, 0xffa020);
  g.userData.ledOn = mkLed(8.6, -5.4, 0x30ff60);
  g.userData.ledOn.emissiveIntensity = 3;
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
  if (kicadReady(K.H2x20)) g.add(atPin1(kicad(K.H2x20), PI.x0, PI.top, PI.zOdd, Math.PI / 2));
  else {
    const base = new THREE.Mesh(new THREE.BoxGeometry(20, 0.9, 2), M.black()); base.position.set(PI.x0 + 9.5, PI.top + 0.45, (PI.zOdd + PI.zEven) / 2); base.castShadow = true; g.add(base);
    const pinGeo = new THREE.BoxGeometry(0.25, 2.4, 0.25);
    const pins = new THREE.InstancedMesh(pinGeo, M.gold(), 40);
    const m4 = new THREE.Matrix4();
    for (let n = 1; n <= 40; n++) { const p = piPinPos(n); m4.makeTranslation(p.x, PI.top + 0.2, p.z); pins.setMatrixAt(n - 1, m4); }
    pins.castShadow = true; g.add(pins);
  }
  // المعالج والذاكرة
  const soc = new THREE.Mesh(new RoundedBoxGeometry(5.9, 0.9, 5.9, 2, 0.15), M.metal()); soc.position.set(-3.6, PI.top + 0.45, -1.2); soc.castShadow = true; g.add(soc);
  const socL = canvasTex(256, 256, (c) => { c.fillStyle = '#c9ced4'; c.fillRect(0, 0, 256, 256); c.fillStyle = '#5c636b'; c.font = 'bold 30px monospace'; c.textAlign = 'center'; c.fillText('BCM2711', 128, 110); c.font = '22px monospace'; c.fillText('ARM Cortex-A72', 128, 150); });
  const sl = new THREE.Mesh(new THREE.PlaneGeometry(5.6, 5.6), new THREE.MeshStandardMaterial({ map: socL, metalness: 0.8, roughness: 0.35 })); sl.rotation.x = -Math.PI / 2; sl.position.set(-3.6, PI.top + 0.91, -1.2); g.add(sl);
  const ram = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.6, 5.4), M.chip()); ram.position.set(2.6, PI.top + 0.3, -1.2); g.add(ram);
  // المنافذ
  if (kicadReady(K.RJ45)) g.add(fitTo(kicad(K.RJ45), 13.0, PI.top, 4.6, -Math.PI / 2));
  else { const eth = new THREE.Mesh(new THREE.BoxGeometry(8.4, 5.3, 6.3), M.metal()); eth.position.set(13.6, PI.top + 2.65, 4.6); eth.castShadow = true; g.add(eth); }
  for (const z of [-5.6, -0.4]) {
    const usb = new THREE.Mesh(new THREE.BoxGeometry(6.9, 6.2, 5.8), M.metal()); usb.position.set(14, PI.top + 3.1, z); usb.castShadow = true; g.add(usb);
    const blue = new THREE.Mesh(new THREE.BoxGeometry(0.1, 1.2, 4.4), mat('usbBlue', { color: 0x1f5fff, roughness: 0.4 })); blue.position.set(17.5, PI.top + 4.4, z); g.add(blue);
    const blk = new THREE.Mesh(new THREE.BoxGeometry(0.1, 1.2, 4.4), M.black()); blk.position.set(17.5, PI.top + 1.8, z); g.add(blk);
  }
  for (const x of [-9.8, -5.6]) { const h = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.2, 3), M.metal()); h.position.set(x, PI.top + 0.6, 10.2); g.add(h); }
  const usbc = new THREE.Mesh(new THREE.BoxGeometry(3.6, 1.3, 2.9), M.metal()); usbc.position.set(-13, PI.top + 0.65, 10.3); g.add(usbc);
  const audio = new THREE.Mesh(new THREE.BoxGeometry(2.6, 2.4, 4.8), M.black()); audio.position.set(-0.8, PI.top + 1.2, 9.4); g.add(audio);
  const mk = (x, z, color) => { const m = new THREE.MeshStandardMaterial({ color: 0x333333, emissive: color, emissiveIntensity: 0, roughness: 0.3 }); const l = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.35, 0.5), m); l.position.set(x, PI.top + 0.18, z); g.add(l); return m; };
  g.userData.ledPwr = mk(-15.6, 3.2, 0xff2020); g.userData.ledPwr.emissiveIntensity = 3;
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

// ———————————————————————————— المكونات (نماذج واقعية)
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
const tinned = () => mat('tinned', { color: 0xc9ced4, metalness: 1, roughness: 0.22 });

// مقاومة بشكل «عظمة الكلب» الحقيقي
function dogbone(L) {
  const R = (y) => { const t = Math.abs(y) / (L / 2); if (t > 0.97) return 0.07 + (1 - t) / 0.03 * 0.2; if (t > 0.62) return 0.34; if (t > 0.5) return 0.34 - (0.62 - t) / 0.12 * 0.06; return 0.28; };
  const pts = []; const N = 40;
  for (let i = 0; i <= N; i++) { const y = -L / 2 + (L * i) / N; pts.push(new THREE.Vector2(Math.max(0.07, R(y)), y)); }
  return { geo: new THREE.LatheGeometry(pts, 28), R };
}
export function makeResistor(p1, p2, ohms) {
  const g = new THREE.Group();
  const d = p2.clone().sub(p1); d.y = 0;
  const len = d.length();
  const mid = p1.clone().add(p2).multiplyScalar(0.5);
  const h = Math.max(p1.y, p2.y) + 0.9;
  const dir = d.lengthSq() ? d.clone().normalize() : new THREE.Vector3(1, 0, 0);
  const useK = kicadReady(K.R);
  const bodyLen = useK ? 2.48 : Math.min(2.6, Math.max(1.5, len - 0.9));
  const e1 = mid.clone().addScaledVector(dir, -bodyLen / 2); e1.y = h;
  const e2 = mid.clone().addScaledVector(dir, bodyLen / 2); e2.y = h;
  g.add(tube(legPath(p1, h, e1), 0.065, tinned(), 0.1));
  g.add(tube(legPath(p2, h, e2), 0.065, tinned(), 0.1));
  const body = new THREE.Group();
  const bodyM = new THREE.MeshPhysicalMaterial({ color: 0xd8c093, roughness: 0.42, clearcoat: 0.35, clearcoatRoughness: 0.3, emissive: 0x000000 });
  let R;
  if (useK) {
    const kb = kicad(K.R, { noLegs: true, body: bodyM });
    const kg = new THREE.Group(); kg.add(kb); const bb = new THREE.Box3().setFromObject(kg); const c0 = bb.getCenter(new THREE.Vector3());
    kb.position.sub(c0); body.add(kb);
    const rad = (bb.max.y - bb.min.y) / 2;
    R = () => rad;
  } else {
    const d = dogbone(bodyLen); R = d.R;
    const m = new THREE.Mesh(d.geo, bodyM); m.rotation.z = Math.PI / 2; m.castShadow = true; body.add(m);
  }
  const bands = resistorBands(ohms);
  const pos = (useK ? [-0.3, -0.17, -0.04, 0.26] : [-0.36, -0.2, -0.04, 0.32]).map((t) => t * bodyLen);
  bands.forEach((c, i) => {
    const r = R(pos[i]) + 0.012;
    const b = new THREE.Mesh(new THREE.CylinderGeometry(r, r, bodyLen * 0.055, 28, 1, true), new THREE.MeshStandardMaterial({ color: c, roughness: 0.45, metalness: c === '#d4af37' ? 0.85 : 0 }));
    b.rotation.z = Math.PI / 2; b.position.x = pos[i]; body.add(b);
  });
  body.position.copy(mid); body.position.y = h;
  body.rotation.y = -Math.atan2(dir.z, dir.x);
  g.add(body);
  g.userData.bodyMat = bodyM;
  g.userData.center = body.position.clone();
  return g;
}

// LED 5mm حقيقي: إيبوكسي شفاف مع السندان والعمود الداخليين
export function makeLED(p1, p2, color) {
  const g = new THREE.Group();
  const info = LED_COLORS[color] || LED_COLORS.red;
  const mid = p1.clone().add(p2).multiplyScalar(0.5);
  const h = Math.max(p1.y, p2.y) + 2.0;
  const d = p2.clone().sub(p1); d.y = 0; const dir = d.lengthSq() ? d.clone().normalize() : new THREE.Vector3(1, 0, 0);
  const a = mid.clone().addScaledVector(dir, -0.25); a.y = h;
  const k = mid.clone().addScaledVector(dir, 0.25); k.y = h;
  const leg = (p, e, bend) => tube([new THREE.Vector3(p.x, p.y - 0.4, p.z), new THREE.Vector3(p.x, p.y + 0.1, p.z), new THREE.Vector3(p.x, h - 0.9 - bend, p.z), new THREE.Vector3(e.x, h - 0.35, e.z), e], 0.05, tinned(), 0.1);
  g.add(leg(p1, a, 0.3));
  g.add(leg(p2, k, 0));
  const tint = new THREE.Color(info.hex);
  const bodyM = new THREE.MeshPhysicalMaterial({ color: tint.clone().multiplyScalar(0.9), roughness: 0.08, transparent: true, opacity: 0.8, emissive: info.hex, emissiveIntensity: 0, clearcoat: 1, clearcoatRoughness: 0.05, ior: 1.5, depthWrite: false });
  const body = new THREE.Group();
  let H = 2.67, R = 0.95;
  if (kicadReady(K.LED)) {
    const kb = kicad(K.LED, { noLegs: true, body: bodyM });
    const kg = new THREE.Group(); kg.add(kb); const bb = new THREE.Box3().setFromObject(kg); const c0 = bb.getCenter(new THREE.Vector3());
    kb.position.set(-c0.x, -bb.min.y, -c0.z); body.add(kb);
    H = bb.max.y - bb.min.y; R = (bb.max.z - bb.min.z) / 2 * 0.86;
  } else {
    const cyl = new THREE.Mesh(new THREE.CylinderGeometry(R, R, 1.55, 36), bodyM); cyl.position.y = 0.95; body.add(cyl);
    const dome = new THREE.Mesh(new THREE.SphereGeometry(R, 36, 18, 0, Math.PI * 2, 0, Math.PI / 2), bodyM); dome.position.y = 1.72; body.add(dome);
    const rim = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.1, 0.3, 36, 1, false, 0.35, Math.PI * 2 - 0.7), bodyM); rim.position.y = 0.15; body.add(rim);
  }
  const fr = H / 2.67;
  const metal = mat('ledframe', { color: 0x8d9299, metalness: 1, roughness: 0.35 });
  const anvil = new THREE.Mesh(new THREE.BoxGeometry(0.55, 1.1 * fr, 0.16), metal); anvil.position.set(-0.28, 1.0 * fr, 0); body.add(anvil);
  const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.14, 0.18, 12), metal); cup.position.set(-0.2, 1.62 * fr, 0); body.add(cup);
  const post = new THREE.Mesh(new THREE.BoxGeometry(0.16, 1.25 * fr, 0.12), metal); post.position.set(0.3, 1.0 * fr, 0); body.add(post);
  const die = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.06, 0.12), new THREE.MeshStandardMaterial({ color: 0x222222, emissive: info.hex, emissiveIntensity: 0 })); die.position.set(-0.2, 1.73 * fr, 0); body.add(die);
  const bond = new THREE.Mesh(new THREE.TorusGeometry(0.25, 0.012, 4, 12, Math.PI), M.gold()); bond.position.set(0.05, 1.72 * fr, 0); body.add(bond);
  body.position.set(mid.x, h - 0.3, mid.z);
  body.rotation.y = -Math.atan2(-dir.z, -dir.x); // محور KiCad: من الكاثود (المسطح) إلى الأنود
  body.traverse((o) => (o.castShadow = true));
  g.add(body);
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), color: info.hex, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }));
  glow.position.set(mid.x, h + H * 0.6, mid.z); glow.scale.set(5, 5, 5);
  g.add(glow);
  g.userData = { bodyMat: bodyM, dieMat: die.material, glow, center: new THREE.Vector3(mid.x, h + 0.8, mid.z), color: info.hex };
  return g;
}

let _glow;
export function glowTexture() {
  if (_glow) return _glow;
  _glow = canvasTex(128, 128, (c) => {
    const g = c.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.25, 'rgba(255,255,255,0.5)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = g; c.fillRect(0, 0, 128, 128);
  });
  return _glow;
}

// زر لمسي 6×6mm حقيقي
export function makeButton(p1, p2) {
  if (kicadReady(K.SW)) {
    const g = new THREE.Group();
    const mid = p1.clone().add(p2).multiplyScalar(0.5);
    const dir = p2.clone().sub(p1).setY(0);
    const sw = onBoard(kicad(K.SW), mid.x, Math.max(p1.y, p2.y), mid.z, -Math.atan2(dir.z, dir.x));
    g.add(sw);
    g.userData = { cap: sw, capY: sw.position.y, pressDepth: 0.1, center: new THREE.Vector3(mid.x, p1.y + 1.5, mid.z) };
    return g;
  }
  const g = new THREE.Group();
  const mid = p1.clone().add(p2).multiplyScalar(0.5);
  const h = Math.max(p1.y, p2.y) + 0.35;
  const dir = p2.clone().sub(p1).setY(0); const ang = -Math.atan2(dir.z, dir.x);
  for (const p of [p1, p2]) g.add(tube([new THREE.Vector3(p.x, p.y - 0.4, p.z), new THREE.Vector3(p.x, p.y + 0.1, p.z), new THREE.Vector3(p.x, h, p.z), new THREE.Vector3((p.x * 0.6 + mid.x * 0.4), h + 0.1, (p.z * 0.6 + mid.z * 0.4))], 0.07, tinned(), 0));
  const sw = new THREE.Group();
  const body = new THREE.Mesh(new RoundedBoxGeometry(2.36, 0.9, 2.36, 2, 0.08), mat('swbody', { color: 0x1b1c1f, roughness: 0.6 })); body.position.y = 0.45; body.castShadow = true; sw.add(body);
  const plate = new THREE.Mesh(new THREE.BoxGeometry(2.38, 0.06, 2.38), mat('swplate', { color: 0xbfc4ca, metalness: 1, roughness: 0.3 })); plate.position.y = 0.93; sw.add(plate);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) { const dim = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.04, 10), mat('swdim', { color: 0x9097a0, metalness: 1, roughness: 0.4 })); dim.position.set(sx * 0.85, 0.97, sz * 0.85); sw.add(dim); }
  const ring = new THREE.Mesh(new THREE.CylinderGeometry(0.72, 0.72, 0.12, 28), mat('swring', { color: 0x2a2b30, roughness: 0.5 })); ring.position.y = 1.0; sw.add(ring);
  const capM = new THREE.MeshStandardMaterial({ color: 0x24252a, roughness: 0.55 });
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.58, 0.55, 28), capM); cap.position.y = 1.3; cap.castShadow = true; sw.add(cap);
  sw.position.set(mid.x, h, mid.z); sw.rotation.y = ang;
  g.add(sw);
  g.userData = { cap, capY: 1.3, center: new THREE.Vector3(mid.x, h + 1.2, mid.z) };
  return g;
}

// طنّان نشط مع ملصقه الشهير
export function makeBuzzer(p1, p2) {
  if (kicadReady(K.BZ)) {
    const g = new THREE.Group();
    const mid = p1.clone().add(p2).multiplyScalar(0.5);
    const h = Math.max(p1.y, p2.y) + 0.45;
    for (const p of [p1, p2]) g.add(tube([new THREE.Vector3(p.x, p.y - 0.4, p.z), new THREE.Vector3(p.x, p.y + 0.1, p.z), new THREE.Vector3(p.x, h - 0.1, p.z), new THREE.Vector3((p.x + mid.x) / 2, h + 0.05, (p.z + mid.z) / 2)], 0.06, tinned(), 0));
    const dp = p2.clone().sub(p1).setY(0);
    const body = onBoard(kicad(K.BZ, { noLegs: true }), mid.x, h, mid.z, -Math.atan2(dp.z, dp.x));
    const bb = new THREE.Box3().setFromObject(body); const top = bb.max.y, rad = (bb.max.x - bb.min.x) / 2;
    const lbl = canvasTex(512, 512, (c) => {
      c.fillStyle = '#f4f4ee'; c.beginPath(); c.arc(256, 256, 250, 0, Math.PI * 2); c.fill();
      c.fillStyle = '#111'; c.textAlign = 'center'; c.font = 'bold 44px sans-serif';
      c.fillText('REMOVE SEAL', 256, 200); c.fillText('AFTER', 256, 256); c.fillText('WASHING', 256, 312);
      c.font = 'bold 70px sans-serif'; c.fillText('+', 90, 270);
    });
    const sticker = new THREE.Mesh(new THREE.CircleGeometry(rad * 0.8, 40), new THREE.MeshStandardMaterial({ map: lbl, roughness: 0.6 }));
    sticker.rotation.x = -Math.PI / 2; sticker.rotation.z = Math.atan2(dp.z, dp.x) + Math.PI; sticker.position.set(mid.x, top + 0.01, mid.z); g.add(sticker);
    g.add(body);
    g.userData = { body, baseY: body.position.y, center: new THREE.Vector3(mid.x, top, mid.z) };
    return g;
  }
  const g = new THREE.Group();
  const mid = p1.clone().add(p2).multiplyScalar(0.5);
  const h = Math.max(p1.y, p2.y) + 0.35;
  for (const p of [p1, p2]) g.add(tube([new THREE.Vector3(p.x, p.y - 0.4, p.z), new THREE.Vector3(p.x, p.y + 0.1, p.z), new THREE.Vector3(p.x, h, p.z), new THREE.Vector3((p.x + mid.x) / 2, h + 0.1, (p.z + mid.z) / 2)], 0.06, tinned(), 0));
  const body = new THREE.Group();
  const bm = mat('buzz', { color: 0x161618, roughness: 0.45 });
  const cyl = new THREE.Mesh(new THREE.CylinderGeometry(2.3, 2.3, 3.4, 40), bm); cyl.position.y = 1.7; cyl.castShadow = true; body.add(cyl);
  const lbl = canvasTex(512, 512, (c) => {
    c.fillStyle = '#f4f4ee'; c.beginPath(); c.arc(256, 256, 250, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#111'; c.textAlign = 'center'; c.font = 'bold 44px sans-serif';
    c.fillText('REMOVE SEAL', 256, 200); c.fillText('AFTER', 256, 256); c.fillText('WASHING', 256, 312);
    c.font = 'bold 70px sans-serif'; c.fillText('+', 90, 270);
  });
  const sticker = new THREE.Mesh(new THREE.CircleGeometry(2.05, 40), new THREE.MeshStandardMaterial({ map: lbl, roughness: 0.6 }));
  sticker.rotation.x = -Math.PI / 2; sticker.position.y = 3.41; body.add(sticker);
  const dp = p1.clone().sub(mid).setY(0); body.rotation.y = -Math.atan2(dp.z, dp.x) + Math.PI;
  body.position.set(mid.x, h, mid.z);
  g.add(body);
  g.userData = { body, baseY: h, center: new THREE.Vector3(mid.x, h + 3, mid.z) };
  return g;
}

export function makePot(ps, pos) {
  if (kicadReady(K.POT)) {
    const g = new THREE.Group();
    const m = kicad(K.POT);
    // افصل برغي الضبط النحاسي ليدور حول محوره
    let screw = null; m.traverse((o) => { if (o.isMesh && o.userData.kmat === 'k_b66d2e') screw = o; });
    const pot = atPin1(m, ps[0].x, ps[0].y, ps[0].z, Math.PI);
    g.add(pot);
    let pivot = null;
    if (screw) {
      screw.geometry.computeBoundingBox(); const c = screw.geometry.boundingBox.getCenter(new THREE.Vector3());
      pivot = new THREE.Group(); pivot.position.copy(c); screw.parent.add(pivot); screw.position.sub(c); pivot.add(screw);
    }
    const setPos = (p) => { if (pivot) pivot.rotation.y = (0.5 - p) * Math.PI * 1.6; };
    setPos(pos);
    g.userData = { setPos, center: new THREE.Vector3(ps[1].x, ps[1].y + 2, ps[1].z) };
    return g;
  }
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
  const setPos = (p) => { knob.rotation.z = (0.5 - p) * Math.PI * 1.5; };
  setPos(pos);
  g.userData = { knob, setPos, center: new THREE.Vector3(mid.x, h + 1, mid.z) };
  return g;
}

export function makeLDR(p1, p2) {
  if (kicadReady(K.LDR)) {
    const g = new THREE.Group();
    const mid = p1.clone().add(p2).multiplyScalar(0.5);
    const h = Math.max(p1.y, p2.y) + 1.3;
    for (const p of [p1, p2]) g.add(tube([new THREE.Vector3(p.x, p.y - 0.4, p.z), new THREE.Vector3(p.x, p.y + 0.1, p.z), new THREE.Vector3(p.x, h - 0.3, p.z), new THREE.Vector3((p.x + mid.x) / 2, h, (p.z + mid.z) / 2)], 0.05, tinned(), 0));
    const d = p2.clone().sub(p1).setY(0);
    g.add(onBoard(kicad(K.LDR, { noLegs: true }), mid.x, h, mid.z, -Math.atan2(d.z, d.x)));
    g.userData = { center: new THREE.Vector3(mid.x, h + 1, mid.z) };
    return g;
  }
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
  const a = new THREE.Vector3(p1.x, p1.y + 4.2, p1.z);
  const b = new THREE.Vector3(p2.x, p2.y + 4.2, p2.z);
  const top = Math.max(a.y, b.y) + lift;
  const m1 = a.clone().lerp(b, 0.25); m1.y = top - lift * 0.15;
  const m2 = a.clone().lerp(b, 0.75); m2.y = top - lift * 0.15;
  return new THREE.CatmullRomCurve3([new THREE.Vector3(p1.x, p1.y + 3.2, p1.z), a, m1, m2, b, new THREE.Vector3(p2.x, p2.y + 3.2, p2.z)], false, 'centripetal');
}

export function makeWire(p1, p2, color) {
  const g = new THREE.Group();
  const curve = wireCurve(p1, p2);
  const m = new THREE.MeshStandardMaterial({ color: WIRE_COLORS[color] ?? WIRE_COLORS.red, roughness: 0.38, metalness: 0.0 });
  const t = new THREE.Mesh(new THREE.TubeGeometry(curve, 72, 0.2, 10, false), m); t.castShadow = true; g.add(t);
  const housingM = mat('dupont', { color: 0x141416, roughness: 0.55 });
  for (const p of [p1, p2]) {
    const pin = new THREE.Mesh(new THREE.BoxGeometry(0.16, 1.0, 0.16), mat('pinMetal', { color: 0xe3c06a, metalness: 1, roughness: 0.25 })); pin.position.set(p.x, p.y - 0.1, p.z); g.add(pin);
    const hs = new THREE.Mesh(new RoundedBoxGeometry(0.92, 2.6, 0.92, 2, 0.08), housingM); hs.position.set(p.x, p.y + 1.7, p.z); hs.castShadow = true; g.add(hs);
    const crimp = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.3, 0.5, 12), m); crimp.position.set(p.x, p.y + 3.15, p.z); g.add(crimp);
  }
  g.userData = { curve, mat: m, center: curve.getPoint(0.5) };
  return g;
}
