// ومضة — أدوات الطاولة الواقعية: الملتيميتر، صينية القطع، القطّاعة، كابل USB، والأشباح التعليمية
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { canvasTex, mat, M } from './models.js';

// ———————————————————————————— ملتيميتر رقمي
export function makeMultimeter() {
  const g = new THREE.Group();
  const W = 22, H = 5.5, D = 38;
  const holster = new THREE.Mesh(new RoundedBoxGeometry(W, H, D, 4, 1.6), new THREE.MeshStandardMaterial({ color: 0xf2b705, roughness: 0.78 }));
  holster.position.y = H / 2; holster.castShadow = true; holster.receiveShadow = true; g.add(holster);
  // الوجه المطبوع
  const faceTex = canvasTex(740, 1280, (c, w, h) => {
    c.fillStyle = '#2b2e35'; c.fillRect(0, 0, w, h);
    c.fillStyle = '#ffcf3a'; c.font = 'bold 38px sans-serif'; c.textAlign = 'center'; c.fillText('WAMDA  DMM-9', w / 2, 52);
    c.fillStyle = '#9aa3ad'; c.font = '24px sans-serif'; c.fillText('TRUE RMS • AUTO RANGE • CAT III 600V', w / 2, 86);
    // تدريج القرص
    const cx = w / 2, cy = 760, R = 225;
    const labels = [['OFF', -150, '#ddd'], ['V⎓', -110, '#fff'], ['V~', -70, '#fff'], ['mV', -30, '#fff'], ['Ω', 10, '#fff'], ['•))', 50, '#fff'], ['A⎓', 90, '#ff6b6b'], ['mA', 130, '#ff6b6b']];
    c.font = 'bold 34px sans-serif';
    for (const [t, a, col] of labels) { const r = (a - 90) * Math.PI / 180; c.fillStyle = col; c.fillText(t, cx + Math.cos(r) * R, cy + Math.sin(r) * R + 12); }
    c.strokeStyle = '#555b64'; c.lineWidth = 6; c.beginPath(); c.arc(cx, cy, 180, 0, Math.PI * 2); c.stroke();
    // أزرار
    const btn = (x, y, t, col) => { c.fillStyle = col; c.beginPath(); c.roundRect(x - 70, y - 30, 140, 60, 14); c.fill(); c.fillStyle = '#111'; c.font = 'bold 26px sans-serif'; c.fillText(t, x, y + 9); };
    btn(160, 468, 'HOLD', '#ffcf3a'); btn(370, 468, 'SELECT', '#7dd3fc'); btn(580, 468, 'RANGE', '#cbd5e1');
    // المقابس
    c.font = 'bold 26px sans-serif';
    [['10A', 150, '#ff6b6b'], ['COM', 370, '#ddd'], ['VΩmA', 590, '#ff6b6b']].forEach(([t, x, col]) => { c.fillStyle = col; c.fillText(t, x, 1215); });
    c.fillStyle = '#ff6b6b'; c.font = '20px sans-serif'; c.fillText('FUSED', 150, 1245); c.fillText('MAX 600V', 590, 1245);
  });
  const face = new THREE.Mesh(new RoundedBoxGeometry(18.6, 1, 33, 3, 0.6), [mat('dmmface', { color: 0x2b2e35, roughness: 0.6 }), mat('dmmface', {}), new THREE.MeshStandardMaterial({ map: faceTex, roughness: 0.55 }), mat('dmmface', {}), mat('dmmface', {}), mat('dmmface', {})]);
  face.position.set(0, H - 0.2, 0.3); g.add(face);
  // الشاشة
  const lcdC = document.createElement('canvas'); lcdC.width = 640; lcdC.height = 280;
  const lcdT = new THREE.CanvasTexture(lcdC); lcdT.colorSpace = THREE.SRGBColorSpace;
  const bezel = new THREE.Mesh(new RoundedBoxGeometry(16, 0.5, 8, 2, 0.4), mat('bezel', { color: 0x15171b, roughness: 0.3 })); bezel.position.set(0, H + 0.4, -9.35); g.add(bezel);
  const lcd = new THREE.Mesh(new THREE.PlaneGeometry(14.4, 6.3), new THREE.MeshStandardMaterial({ map: lcdT, roughness: 0.25, metalness: 0, emissive: 0xffffff, emissiveMap: lcdT, emissiveIntensity: 0.18 }));
  lcd.rotation.x = -Math.PI / 2; lcd.position.set(0, H + 0.66, -9.35); g.add(lcd);
  const glass = new THREE.Mesh(new THREE.PlaneGeometry(14.6, 6.5), new THREE.MeshPhysicalMaterial({ color: 0xffffff, transparent: true, opacity: 0.08, roughness: 0.02, clearcoat: 1 }));
  glass.rotation.x = -Math.PI / 2; glass.position.set(0, H + 0.7, -9.35); g.add(glass);
  // القرص الدوّار
  const dial = new THREE.Group();
  const knob = new THREE.Mesh(new THREE.CylinderGeometry(4.6, 4.8, 1.4, 40), mat('dial', { color: 0x1d1f24, roughness: 0.5 })); dial.add(knob);
  const grip = new THREE.Mesh(new RoundedBoxGeometry(1.8, 1.2, 8.2, 2, 0.4), mat('dialgrip', { color: 0x2c2f36, roughness: 0.45 })); grip.position.y = 0.9; dial.add(grip);
  const ptr = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.1, 3.2), new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xffffff, emissiveIntensity: 0.1 })); ptr.position.set(0, 1.55, -2.2); dial.add(ptr);
  dial.position.set(0, H + 0.6, (760 / 1280 - 0.5) * 33 + 0.3);
  dial.rotation.y = -((-110) * Math.PI / 180); // على V⎓
  g.add(dial);
  // المقابس
  const jacks = {};
  [['A', -6.4, 0xd32f2f], ['COM', 0, 0x111111], ['V', 6.4, 0xd32f2f]].forEach(([k, x, col]) => {
    const ring = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.15, 0.7, 24), new THREE.MeshStandardMaterial({ color: col, roughness: 0.45 }));
    const z = (1150 / 1280 - 0.5) * 33 + 0.3;
    ring.position.set(x, H + 0.3, z); g.add(ring);
    const hole = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.72, 16), mat('jackhole', { color: 0x050505 })); hole.position.set(x, H + 0.32, z); g.add(hole);
    jacks[k] = new THREE.Vector3(x, H + 0.6, z);
  });
  // المجسات
  const probe = (col) => {
    const p = new THREE.Group();
    const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.58, 8.5, 20), new THREE.MeshStandardMaterial({ color: col, roughness: 0.4 })); handle.position.y = 5.6; p.add(handle);
    const guard = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 0.75, 0.6, 20), new THREE.MeshStandardMaterial({ color: col, roughness: 0.4 })); guard.position.y = 1.4; p.add(guard);
    const boot = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.6, 2.2, 16), new THREE.MeshStandardMaterial({ color: col, roughness: 0.5 })); boot.position.y = 10.9; p.add(boot);
    const tip = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.02, 1.2, 10), M.metal()); tip.position.y = 0.6; p.add(tip);
    const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.3, 0.3, 12), M.metal()); sleeve.position.y = 1.15; p.add(sleeve);
    p.traverse((o) => (o.castShadow = true));
    return p;
  };
  const red = probe(0xd32f2f), black = probe(0x1a1a1a);
  g.add(red, black);
  const leadM = { red: new THREE.MeshStandardMaterial({ color: 0xc62828, roughness: 0.5 }), black: new THREE.MeshStandardMaterial({ color: 0x18181a, roughness: 0.5 }) };
  const leads = { red: new THREE.Mesh(new THREE.BufferGeometry(), leadM.red), black: new THREE.Mesh(new THREE.BufferGeometry(), leadM.black) };
  leads.red.castShadow = leads.black.castShadow = true;
  g.add(leads.red, leads.black);
  const idle = { red: { pos: new THREE.Vector3(13.6, 0.6, -4), dir: new THREE.Vector3(0, 0.06, 1).normalize() }, black: { pos: new THREE.Vector3(15.6, 0.6, -2), dir: new THREE.Vector3(0, 0.06, 1).normalize() } };
  const up = new THREE.Vector3(0, 1, 0);
  function place(pr, key, tipWorld) {
    let pos, dir;
    if (tipWorld) { pos = g.worldToLocal(tipWorld.clone()); dir = new THREE.Vector3(key === 'red' ? 0.18 : -0.18, 1, 0.38).normalize(); }
    else ({ pos, dir } = idle[key]);
    pr.position.copy(pos); pr.quaternion.setFromUnitVectors(up, dir);
    const back = pos.clone().addScaledVector(dir, 12);
    const jack = jacks[key === 'red' ? 'V' : 'COM'];
    const mid = back.clone().lerp(jack, 0.5); mid.y = Math.max(back.y, jack.y) + 3;
    const sag = back.clone().lerp(jack, 0.8); sag.y = 1.2;
    const curve = new THREE.CatmullRomCurve3([back, back.clone().addScaledVector(dir, 2), mid, sag, jack.clone().add(new THREE.Vector3(0, 2.5, 1.5)), jack.clone().add(new THREE.Vector3(0, 0.3, 0))]);
    leads[key].geometry.dispose();
    leads[key].geometry = new THREE.TubeGeometry(curve, 60, 0.2, 8, false);
  }
  let reading = null;
  function draw(text, sub, active) {
    const c = lcdC.getContext('2d');
    c.fillStyle = '#b8c7a0'; c.fillRect(0, 0, 640, 280);
    const grd = c.createLinearGradient(0, 0, 0, 280); grd.addColorStop(0, 'rgba(255,255,255,0.12)'); grd.addColorStop(1, 'rgba(0,0,0,0.06)'); c.fillStyle = grd; c.fillRect(0, 0, 640, 280);
    c.fillStyle = 'rgba(30,40,20,0.08)'; c.font = 'bold 150px monospace'; c.textAlign = 'right'; c.fillText('8.8.8.8', 560, 200);
    c.fillStyle = '#1e2a12'; c.fillText(text, 560, 200);
    c.font = 'bold 54px sans-serif'; c.textAlign = 'left'; c.fillText(sub, 568, 200);
    c.font = 'bold 32px sans-serif'; c.fillText('DC', 30, 60); c.fillText('AUTO', 110, 60);
    if (active) { c.fillText('⚡', 560, 60); }
    lcdT.needsUpdate = true;
  }
  draw('0.000', 'V', false);
  place(red, 'red', null); place(black, 'black', null);
  g.userData = {
    kind: 'multimeter',
    setProbes(rTip, bTip) { place(red, 'red', rTip); place(black, 'black', bTip); },
    setReading(v) {
      const key = v == null ? 'none' : v.toFixed(3);
      if (key === reading) return; reading = key;
      if (v == null) return draw('- - - -', 'V', false);
      const a = Math.abs(v);
      draw(a >= 100 ? v.toFixed(1) : a >= 10 ? v.toFixed(2) : v.toFixed(3), 'V', a > 0.01);
    },
  };
  return g;
}

// ———————————————————————————— صينية القطع (مع إسفنج مضاد للكهرباء الساكنة)
export const TRAY = { slots: 6, slotW: 6.4, x0: -16.5 };
export function makeTray() {
  const g = new THREE.Group();
  const L = TRAY.slots * TRAY.slotW + 1.2, Wd = 11;
  const plastic = new THREE.MeshPhysicalMaterial({ color: 0xdfe7ef, roughness: 0.25, transparent: true, opacity: 0.78, clearcoat: 0.6, transmission: 0 });
  const base = new THREE.Mesh(new RoundedBoxGeometry(L, 0.5, Wd, 2, 0.25), plastic); base.position.y = 0.25; base.receiveShadow = true; g.add(base);
  const wallH = 2.2;
  for (const z of [-Wd / 2 + 0.2, Wd / 2 - 0.2]) { const w = new THREE.Mesh(new THREE.BoxGeometry(L, wallH, 0.35), plastic); w.position.set(0, wallH / 2, z); w.castShadow = true; g.add(w); }
  for (let i = 0; i <= TRAY.slots; i++) { const x = -L / 2 + 0.6 + i * TRAY.slotW; const w = new THREE.Mesh(new THREE.BoxGeometry(0.35, wallH, Wd - 0.4), plastic); w.position.set(x, wallH / 2, 0); w.castShadow = true; g.add(w); }
  const foamTex = canvasTex(256, 256, (c) => { c.fillStyle = '#26282c'; c.fillRect(0, 0, 256, 256); for (let i = 0; i < 2500; i++) { c.fillStyle = `rgba(${Math.random() < 0.5 ? 0 : 90},${Math.random() < 0.5 ? 0 : 90},${Math.random() < 0.5 ? 0 : 90},0.25)`; c.fillRect(Math.random() * 256, Math.random() * 256, 2, 2); } }, false);
  const foam = new THREE.Mesh(new THREE.BoxGeometry(L - 0.8, 0.9, Wd - 0.8), new THREE.MeshStandardMaterial({ color: 0x2a2c31, roughness: 1, bumpMap: foamTex, bumpScale: 1.5 }));
  foam.position.y = 0.95; foam.receiveShadow = true; g.add(foam);
  g.userData = { foamTop: 1.4, slotX: (i) => -L / 2 + 0.6 + TRAY.slotW * (i + 0.5), L, Wd };
  return g;
}

// ———————————————————————————— قطّاعة أسلاك (ديكور واقعي)
export function makeCutters() {
  const g = new THREE.Group();
  const steel = mat('steel', { color: 0x9aa1aa, metalness: 1, roughness: 0.3 });
  const rubber = new THREE.MeshStandardMaterial({ color: 0xd8262e, roughness: 0.6 });
  for (const s of [-1, 1]) {
    const hp = [new THREE.Vector3(0, 0.6, 0), new THREE.Vector3(s * 0.8, 0.6, 4), new THREE.Vector3(s * 2.2, 0.6, 9), new THREE.Vector3(s * 3.0, 0.6, 14)];
    const h = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(hp), 30, 0.7, 12, false), rubber); h.castShadow = true; g.add(h);
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.7, 12, 10), rubber); cap.position.copy(hp[3]); g.add(cap);
    const jaw = new THREE.Mesh(new THREE.ConeGeometry(0.9, 4.2, 4), steel); jaw.rotation.x = -Math.PI / 2; jaw.rotation.y = Math.PI / 4; jaw.position.set(s * 0.45, 0.6, -2.6); jaw.scale.set(0.6, 1, 1); jaw.castShadow = true; g.add(jaw);
  }
  const pivot = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.75, 1.5, 20), steel); pivot.position.set(0, 0.7, -0.2); g.add(pivot);
  const spring = new THREE.Mesh(new THREE.TorusGeometry(0.6, 0.12, 6, 20, Math.PI), steel); spring.position.set(0, 0.6, 1.6); spring.rotation.x = Math.PI / 2; g.add(spring);
  return g;
}

// ———————————————————————————— كابل USB موصول بالأردوينو
export function makeUsbCable(points) {
  const g = new THREE.Group();
  const curve = new THREE.CatmullRomCurve3(points, false, 'centripetal');
  const t = new THREE.Mesh(new THREE.TubeGeometry(curve, 80, 0.75, 12, false), mat('usbcable', { color: 0x2b2d33, roughness: 0.55 })); t.castShadow = true; g.add(t);
  const plug = new THREE.Mesh(new RoundedBoxGeometry(5.5, 3.6, 4.2, 2, 0.5), mat('usbplug', { color: 0x1f2125, roughness: 0.45 }));
  const a = points[0], b = points[1];
  plug.position.copy(a.clone().lerp(b, 0.5)); plug.lookAt(b); plug.rotateY(Math.PI / 2); plug.castShadow = true; g.add(plug);
  return g;
}

// ———————————————————————————— الأشباح التعليمية (مكان القطعة المطلوب)
const ghostMat = new THREE.MeshStandardMaterial({ color: 0x3ad6ff, emissive: 0x18b8ff, emissiveIntensity: 0.9, transparent: true, opacity: 0.42, depthWrite: false, roughness: 0.4 });
export function ghostify(group) {
  group.traverse((o) => {
    if (o.isSprite) o.visible = false;
    else if (o.isMesh) { o.material = ghostMat; o.castShadow = false; o.renderOrder = 5; }
  });
  group.userData.ghost = true;
  return group;
}
export function ghostPulse(t) { ghostMat.opacity = 0.3 + 0.2 * (0.5 + 0.5 * Math.sin(t * 4)); ghostMat.emissiveIntensity = 0.6 + 0.5 * (0.5 + 0.5 * Math.sin(t * 4)); }

export function textSprite(text, { bg = '#ffd23f', fg = '#1b1b2f', size = 64 } = {}) {
  const c = document.createElement('canvas'); const ctx = c.getContext('2d');
  ctx.font = `bold ${size}px "Thmanyah Sans", sans-serif`;
  const w = Math.ceil(ctx.measureText(text).width) + size; c.width = w; c.height = size * 1.6;
  const ctx2 = c.getContext('2d');
  ctx2.fillStyle = bg; ctx2.strokeStyle = '#1b1b2f'; ctx2.lineWidth = 6;
  ctx2.beginPath(); ctx2.roundRect(3, 3, w - 6, c.height - 6, c.height / 2); ctx2.fill(); ctx2.stroke();
  ctx2.fillStyle = fg; ctx2.font = `bold ${size}px "Thmanyah Sans", sans-serif`; ctx2.textAlign = 'center'; ctx2.textBaseline = 'middle';
  ctx2.fillText(text, w / 2, c.height / 2 + 4);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthTest: false, transparent: true }));
  s.renderOrder = 20;
  const h = 1.6; s.scale.set((h * w) / c.height, h, 1);
  return s;
}
