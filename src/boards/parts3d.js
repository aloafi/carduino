// ومضة — قطع إلكترونية إجرائية دقيقة (شرائح، منافذ، أزرار، وحدات…)
// كل قطعة: الأصل في مركز بصمتها على سطح اللوحة (y=0)، والفتحات تواجه −x عند rot=0.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { kicad, kicadReady, K } from '../kicad.js';
import { canvasTex } from '../models.js';

const cache = {};
const std = (k, o) => (cache[k] ||= new THREE.MeshStandardMaterial(o));
const phys = (k, o) => (cache[k] ||= new THREE.MeshPhysicalMaterial(o));
export const PM = {
  epoxy: () => phys('epoxy', { color: 0x16171b, roughness: 0.62, clearcoat: 0.05 }),
  epoxyGloss: () => phys('epoxyG', { color: 0x141518, roughness: 0.3, clearcoat: 0.35, clearcoatRoughness: 0.4 }),
  tin: () => std('tin', { color: 0xcdd2d8, metalness: 1, roughness: 0.24 }),
  gold: () => std('gold', { color: 0xe7c26c, metalness: 1, roughness: 0.22 }),
  shell: () => std('shell', { color: 0xd4d8de, metalness: 1, roughness: 0.3 }),
  brushed: () => std('brushed', { color: 0xc2c7cd, metalness: 1, roughness: 0.38 }),
  black: () => std('blackP', { color: 0x1a1b1f, roughness: 0.5 }),
  white: () => std('whiteP', { color: 0xefeee8, roughness: 0.55 }),
  cream: () => std('creamP', { color: 0xe9dfc5, roughness: 0.6 }),
  blueP: () => std('blueP', { color: 0x1f5fd6, roughness: 0.45 }),
  hole: () => std('holeP', { color: 0x040404, roughness: 1 }),
  ceramicTan: () => std('ctan', { color: 0xb7955f, roughness: 0.6 }),
  ceramicDark: () => std('cdark', { color: 0x3a3127, roughness: 0.55 }),
  substrate: () => std('subs', { color: 0x2f5b3a, roughness: 0.5 }),
  invisible: () => (cache.inv ||= new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false })),
};

function mesh(geo, mat, x = 0, y = 0, z = 0) { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true; return m; }
const box = (w, h, d, mat, x = 0, y = h / 2, z = 0) => mesh(new THREE.BoxGeometry(w, h, d), mat, x, y, z);
const rbox = (w, h, d, r, mat, x = 0, y = h / 2, z = 0) => mesh(new RoundedBoxGeometry(w, h, d, 2, Math.min(r, w / 2.01, h / 2.01, d / 2.01)), mat, x, y, z);

// نص محفور بالليزر على سطح شريحة
const textCache = {};
function laser(w, d, lines, opts = {}) {
  const key = [w, d, lines.join('|'), opts.color || '', opts.dot ? 1 : 0].join(':');
  let tex = textCache[key];
  if (!tex) {
    const S = 64;
    tex = textCache[key] = canvasTex(Math.max(16, Math.round(w * S)), Math.max(16, Math.round(d * S)), (g, W, H) => {
      g.clearRect(0, 0, W, H);
      g.fillStyle = opts.color || 'rgba(200,202,206,0.72)';
      g.textAlign = 'center'; g.textBaseline = 'middle';
      const n = lines.length;
      lines.forEach((t, i) => {
        let fs = Math.min(H / (n + 0.8), (W * 0.9) / Math.max(4, t.length * 0.62));
        g.font = `600 ${fs}px "JetBrains Mono", monospace`;
        g.fillText(t, W / 2, H * ((i + 1) / (n + 1)));
      });
      if (opts.dot) { g.beginPath(); g.arc(W * 0.12, H * 0.82, Math.min(W, H) * 0.06, 0, Math.PI * 2); g.fillStyle = 'rgba(0,0,0,0.6)'; g.fill(); g.strokeStyle = 'rgba(255,255,255,0.18)'; g.stroke(); }
    });
  }
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshStandardMaterial({ map: tex, transparent: true, roughness: 0.7, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }));
  m.rotation.x = -Math.PI / 2;
  return m;
}

// —— أرجل مدمجة في هندسة واحدة (أداء أفضل)
function legs(list, mat) {
  if (!list.length) return null;
  const gs = list.map(([w, h, d, x, y, z]) => new THREE.BoxGeometry(w, h, d).translate(x, y, z));
  return mesh(mergeGeometries(gs), mat);
}
function gullWing(n, len, side, pitch, bodyHalf, legLen = 0.32, t = 0.06, w = 0.12) {
  // يرجع صناديق لرجل على شكل جناح النورس
  const out = [];
  for (let i = 0; i < n; i++) {
    const o = (i - (n - 1) / 2) * pitch;
    const pts = [[legLen * 0.45, t, w, bodyHalf + legLen * 0.2, 0.22, 0], [t, 0.22, w, bodyHalf + legLen * 0.45, 0.12, 0], [legLen * 0.5, t, w, bodyHalf + legLen * 0.72, 0.03, 0]];
    for (const [a, b, c, x, y] of pts) {
      if (side === 0) out.push([a, b, c, x, y, o]);
      if (side === 1) out.push([a, b, c, -x, y, o]);
      if (side === 2) out.push([c, b, a, o, y, x]);
      if (side === 3) out.push([c, b, a, o, y, -x]);
    }
  }
  return out;
}

const fp = (g, w, d, extra = {}) => { g.userData.fp = { w, d, ...extra }; return g; };

// ———————————————————————————— الشرائح
export function qfp({ w = 2.8, d = 2.8, pins = 8, label = '', h = 0.42 }) {
  const g = new THREE.Group();
  g.add(rbox(w, h, d, 0.05, PM.epoxy(), 0, h / 2 + 0.04));
  const pitch = (w * 0.9) / pins;
  const L = [];
  for (let s = 0; s < 4; s++) L.push(...gullWing(pins, w, s, pitch, (s < 2 ? w : d) / 2));
  g.add(legs(L, PM.tin()));
  const t = laser(w * 0.86, d * 0.86, label ? [label, 'AU 2347'] : ['', ''], { dot: true }); t.position.y = h + 0.045; g.add(t);
  const pad = []; for (let s = 0; s < 4; s++) for (let i = 0; i < pins; i++) { const o = (i - (pins - 1) / 2) * pitch; const e = (s < 2 ? w : d) / 2 + 0.25; pad.push(s === 0 ? [e, o, 0.4, pitch * 0.6] : s === 1 ? [-e, o, 0.4, pitch * 0.6] : s === 2 ? [o, e, pitch * 0.6, 0.4] : [o, -e, pitch * 0.6, 0.4]); }
  return fp(g, w + 0.7, d + 0.7, { pads: pad, pin1: [-w / 2 + 0.3, d / 2 - 0.3] });
}
export function qfn({ w = 2, d = 2, label = '', h = 0.32 }) {
  const g = new THREE.Group();
  g.add(rbox(w, h, d, 0.03, PM.epoxy(), 0, h / 2 + 0.02));
  const n = Math.max(4, Math.round(w * 3.2)); const pitch = (w * 0.8) / n;
  const L = [];
  for (let i = 0; i < n; i++) { const o = (i - (n - 1) / 2) * pitch; L.push([0.14, 0.05, pitch * 0.55, w / 2 + 0.01, 0.045, o], [0.14, 0.05, pitch * 0.55, -w / 2 - 0.01, 0.045, o], [pitch * 0.55, 0.05, 0.14, o, 0.045, d / 2 + 0.01], [pitch * 0.55, 0.05, 0.14, o, 0.045, -d / 2 - 0.01]); }
  g.add(legs(L, PM.tin()));
  if (w >= 0.9) { const t = laser(w * 0.86, d * 0.86, label ? [label, '2301'] : [''], { dot: true }); t.position.y = h + 0.025; g.add(t); }
  const pads = []; for (let i = 0; i < n; i++) { const o = (i - (n - 1) / 2) * pitch; pads.push([w / 2 + 0.05, o, 0.25, pitch * 0.6], [-w / 2 - 0.05, o, 0.25, pitch * 0.6], [o, d / 2 + 0.05, pitch * 0.6, 0.25], [o, -d / 2 - 0.05, pitch * 0.6, 0.25]); }
  pads.push([0, 0, w * 0.6, d * 0.6]);
  return fp(g, w + 0.4, d + 0.4, { pads, pin1: [-w / 2 + 0.25, d / 2 - 0.25] });
}
export function soic({ n = 8, label = '' }) {
  const g = new THREE.Group();
  const per = n / 2; const pitch = 0.5; const len = per * pitch + 0.1; const wid = n > 8 ? 1.55 : 1.55;
  g.add(rbox(len, 0.55, wid, 0.04, PM.epoxy(), 0, 0.3));
  const L = [];
  for (let i = 0; i < per; i++) {
    const o = (i - (per - 1) / 2) * pitch;
    for (const s of [1, -1]) L.push([0.16, 0.07, 0.3, o, 0.42, s * (wid / 2 + 0.1)], [0.16, 0.34, 0.07, o, 0.24, s * (wid / 2 + 0.24)], [0.16, 0.07, 0.28, o, 0.035, s * (wid / 2 + 0.36)]);
  }
  g.add(legs(L, PM.tin()));
  const t = laser(len * 0.9, wid * 0.85, [label || 'IC', '2252'], { dot: true }); t.position.y = 0.581; g.add(t);
  const pads = []; for (let i = 0; i < per; i++) { const o = (i - (per - 1) / 2) * pitch; pads.push([o, wid / 2 + 0.4, 0.26, 0.6], [o, -(wid / 2 + 0.4), 0.26, 0.6]); }
  return fp(g, len + 0.3, wid + 1.3, { pads, pin1: [-len / 2 + 0.25, wid / 2 - 0.25] });
}
export function dip({ n = 28, label = '' }) {
  const g = new THREE.Group();
  const per = n / 2; const len = per;
  const key = n === 28 ? K.DIP28 : n === 8 ? K.DIP8 : null;
  let body;
  if (key && kicadReady(key)) {
    body = kicad(key);
    const w = new THREE.Group(); w.add(body); w.rotation.y = Math.PI / 2; w.updateMatrixWorld(true);
    const b = new THREE.Box3().setFromObject(w); const c = b.getCenter(new THREE.Vector3());
    w.position.set(-c.x, 0, -c.z); g.add(w);
  } else {
    g.add(rbox(len - 0.1, 1.3, 2.6, 0.08, PM.epoxyGloss(), 0, 0.85));
  }
  const t = laser(len * 0.78, 1.4, [label || 'IC', '2244'], { dot: false }); t.position.set(0.4, 1.46, 0); g.add(t);
  const notch = mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.04, 20, 1, false, 0, Math.PI), PM.hole()); notch.rotation.y = Math.PI / 2; notch.position.set(-len / 2 + 0.06, 1.455, 0); g.add(notch);
  const tht = []; for (let i = 0; i < per; i++) tht.push([i - (per - 1) / 2, 1.5], [i - (per - 1) / 2, -1.5]);
  return fp(g, len + 0.2, 3.4, { tht, pin1: [-(per - 1) / 2, 1.5], ring: true });
}
export function soc({ label = 'BCM2711' }) {
  const g = new THREE.Group();
  g.add(box(6.2, 0.18, 6.2, PM.substrate(), 0, 0.12));
  g.add(rbox(5.0, 0.42, 5.0, 0.12, PM.brushed(), 0, 0.42));
  const t = laser(4.2, 2.2, ['BROADCOM', label, 'KR2350 TB0'], { color: 'rgba(90,96,104,0.65)' }); t.position.y = 0.635; g.add(t);
  return fp(g, 6.6, 6.6, { pads: [[0, 0, 6.2, 6.2]] });
}
export function ram({ label = 'LPDDR4' }) {
  const g = new THREE.Group();
  g.add(rbox(5.8, 0.4, 4.3, 0.06, PM.epoxy(), 0, 0.24));
  const t = laser(5, 3.4, ['MICRON', label, 'D9ZCN'], {}); t.position.y = 0.445; g.add(t);
  return fp(g, 6.2, 4.7, { pads: [[0, 0, 5.8, 4.3]] });
}

// ———————————————————————————— القطع الصغيرة
export function led({ color = 'red' }) {
  const col = { red: 0xff2a1a, green: 0x23e05a, blue: 0x2a7bff, yellow: 0xffd21f, orange: 0xff9a1a, white: 0xffffff }[color] ?? 0xff2a1a;
  const g = new THREE.Group();
  g.add(box(0.8, 0.12, 0.5, PM.white(), 0, 0.06));
  const lens = mesh(new THREE.BoxGeometry(0.66, 0.2, 0.42), new THREE.MeshPhysicalMaterial({ color: col, emissive: col, emissiveIntensity: 0, roughness: 0.15, transmission: 0.3, thickness: 0.2, clearcoat: 1 }), 0, 0.2, 0);
  g.add(lens);
  g.add(box(0.12, 0.13, 0.5, PM.tin(), 0.4, 0.065), box(0.12, 0.13, 0.5, PM.tin(), -0.4, 0.065));
  g.userData.led = { mat: lens.material, color: col };
  return fp(g, 1.1, 0.7, { pads: [[0.42, 0, 0.35, 0.55], [-0.42, 0, 0.35, 0.55]] });
}
export function passive({ kind = 'cap', size = 0.63 }) {
  const g = new THREE.Group(); const w = size, d = size * 0.5, h = size * 0.45;
  g.add(box(w * 0.7, h, d, kind === 'res' ? PM.black() : PM.ceramicTan(), 0, h / 2));
  g.add(box(w * 0.16, h * 1.02, d * 1.02, PM.tin(), w * 0.42, h / 2), box(w * 0.16, h * 1.02, d * 1.02, PM.tin(), -w * 0.42, h / 2));
  return fp(g, w, d);
}
export function capElec({ r = 1.25, h = 2.2 }) {
  const g = new THREE.Group();
  g.add(box(r * 2.1, 0.35, r * 2.1, PM.black(), 0, 0.175));
  const can = mesh(new THREE.CylinderGeometry(r, r, h - 0.35, 28), PM.brushed(), 0, 0.35 + (h - 0.35) / 2, 0); g.add(can);
  const top = mesh(new THREE.CircleGeometry(r * 0.98, 28), new THREE.MeshStandardMaterial({ map: canvasTex(128, 128, (c) => { c.fillStyle = '#c9ced4'; c.fillRect(0, 0, 128, 128); c.fillStyle = '#20242a'; c.beginPath(); c.moveTo(64, 64); c.arc(64, 64, 64, Math.PI * 0.75, Math.PI * 1.25); c.fill(); c.strokeStyle = 'rgba(60,64,70,.6)'; c.lineWidth = 4; c.beginPath(); c.moveTo(30, 64); c.lineTo(98, 64); c.moveTo(64, 30); c.lineTo(64, 98); c.stroke(); c.fillStyle = '#eee'; c.font = 'bold 22px monospace'; c.textAlign = 'center'; c.fillText('47', 84, 50); }), metalness: 0.9, roughness: 0.35 }), 0, h + 0.002, 0);
  top.rotation.x = -Math.PI / 2; g.add(top);
  return fp(g, r * 2.3, r * 2.3, { pads: [[r * 0.8, 0, r * 0.7, r * 0.9], [-r * 0.8, 0, r * 0.7, r * 0.9]] });
}
export function xtalSmd() {
  const g = new THREE.Group();
  const shape = new THREE.Shape(); const L = 4.2, W = 1.7, R = W / 2;
  shape.absarc(L / 2 - R, 0, R, -Math.PI / 2, Math.PI / 2); shape.absarc(-L / 2 + R, 0, R, Math.PI / 2, Math.PI * 1.5);
  const geo = new THREE.ExtrudeGeometry(shape, { depth: 1.3, bevelEnabled: true, bevelSize: 0.08, bevelThickness: 0.08, bevelSegments: 3 }); geo.rotateX(-Math.PI / 2); geo.translate(0, 0.25, 0);
  g.add(mesh(geo, PM.shell()));
  g.add(box(L - 0.4, 0.25, W - 0.3, PM.black(), 0, 0.125));
  const t = laser(2.8, 1.2, ['16.000'], { color: 'rgba(60,64,70,0.7)' }); t.position.y = 1.66; g.add(t);
  return fp(g, L + 0.6, W + 0.4, { pads: [[1.6, 0, 1.2, 1.4], [-1.6, 0, 1.2, 1.4]] });
}
export const xtalSmall = () => { const g = new THREE.Group(); g.add(box(1.26, 0.12, 1.0, PM.cream(), 0, 0.06)); g.add(rbox(1.18, 0.22, 0.92, 0.03, PM.shell(), 0, 0.22)); return fp(g, 1.5, 1.2, { pads: [[0.4, 0.3, 0.4, 0.35], [-0.4, -0.3, 0.4, 0.35], [0.4, -0.3, 0.4, 0.35], [-0.4, 0.3, 0.4, 0.35]] }); };
export const resonator = () => { const g = new THREE.Group(); g.add(rbox(1.3, 0.5, 0.55, 0.06, std('reso', { color: 0x3c7fbf, roughness: 0.5 }), 0, 0.25)); g.add(box(0.18, 0.3, 0.6, PM.tin(), 0.6, 0.15), box(0.18, 0.3, 0.6, PM.tin(), -0.6, 0.15)); return fp(g, 1.6, 0.8); };
export function sot223({ label = '' }) {
  const g = new THREE.Group();
  g.add(rbox(2.6, 0.65, 1.4, 0.04, PM.epoxy(), 0, 0.35));
  g.add(legs([[1.2, 0.07, 0.3, 0, 0.3, -0.95], [1.2, 0.06, 0.4, 0, 0.04, -1.1]], PM.tin()));
  const L = []; for (const x of [-0.9, 0, 0.9]) L.push([0.28, 0.07, 0.4, x, 0.3, 0.86], [0.28, 0.06, 0.4, x, 0.04, 1.06]);
  g.add(legs(L, PM.tin()));
  const t = laser(2.3, 1.1, [label || '1117', '3.3'], {}); t.position.y = 0.675; g.add(t);
  return fp(g, 2.9, 2.8, { pads: [[0, -1.15, 1.4, 0.55], [-0.9, 1.1, 0.4, 0.55], [0, 1.1, 0.4, 0.55], [0.9, 1.1, 0.4, 0.55]] });
}
export function sot23({ label = '' }) {
  const g = new THREE.Group();
  g.add(rbox(1.15, 0.42, 0.65, 0.03, PM.epoxy(), 0, 0.24));
  g.add(legs([[0.16, 0.06, 0.32, -0.38, 0.05, 0.42], [0.16, 0.06, 0.32, 0.38, 0.05, 0.42], [0.16, 0.06, 0.32, 0, 0.05, -0.42]], PM.tin()));
  if (label) { const t = laser(1.0, 0.55, [label], {}); t.position.y = 0.455; g.add(t); }
  return fp(g, 1.4, 1.3);
}
export const sod = () => { const g = new THREE.Group(); g.add(rbox(1.1, 0.42, 0.62, 0.05, PM.epoxy(), 0, 0.22)); g.add(box(0.14, 0.43, 0.63, PM.white(), -0.36, 0.22)); g.add(box(0.15, 0.2, 0.42, PM.tin(), 0.62, 0.1), box(0.15, 0.2, 0.42, PM.tin(), -0.62, 0.1)); return fp(g, 1.5, 0.8); };
export const polyfuse = () => { const g = new THREE.Group(); g.add(rbox(1.3, 0.38, 0.66, 0.05, std('pfuse', { color: 0x8f8a3a, roughness: 0.6 }), 0, 0.2)); g.add(box(0.2, 0.4, 0.68, PM.tin(), 0.6, 0.2), box(0.2, 0.4, 0.68, PM.tin(), -0.6, 0.2)); return fp(g, 1.6, 0.9); };
export const inductor = () => { const g = new THREE.Group(); g.add(rbox(1.6, 0.7, 1.6, 0.18, std('ind', { color: 0x2c2c2f, roughness: 0.7 }), 0, 0.35)); const t = laser(1.2, 0.8, ['3R3'], {}); t.position.y = 0.705; g.add(t); return fp(g, 1.8, 1.8); };
export function tact({ s = 2.4, white = false }) {
  const g = new THREE.Group();
  g.add(box(s, 0.5, s, PM.black(), 0, 0.25));
  g.add(box(s * 0.98, 0.08, s * 0.98, PM.shell(), 0, 0.54));
  const cap = mesh(new THREE.CylinderGeometry(s * 0.27, s * 0.29, 0.45, 24), white ? PM.white() : PM.black(), 0, 0.8, 0); g.add(cap);
  const L = []; for (const x of [-1, 1]) for (const z of [-1, 1]) L.push([0.35, 0.08, 0.2, x * (s / 2 + 0.12), 0.04, z * s * 0.32]);
  g.add(legs(L, PM.tin()));
  g.userData.cap = cap;
  return fp(g, s + 0.6, s + 0.2);
}
export function tactBig() {
  const g = new THREE.Group();
  g.add(rbox(2.4, 0.9, 2.4, 0.08, PM.black(), 0, 0.45));
  const cap = mesh(new THREE.CylinderGeometry(0.82, 0.85, 0.6, 32), std('mbcap', { color: 0x0e0f12, roughness: 0.35 }), 0, 1.15, 0); g.add(cap);
  g.userData.cap = cap;
  return fp(g, 2.8, 2.6);
}

// ———————————————————————————— المنافذ (الفتحة نحو −x)
export function usbB() {
  const g = new THREE.Group();
  const W = 4.7, Dp = 6.3, H = 4.3; // z, x, y
  const sh = rbox(Dp, H, W, 0.12, PM.shell(), 0, H / 2 + 0.02); g.add(sh);
  const mouth = box(0.1, H * 0.72, W * 0.76, PM.hole(), -Dp / 2 - 0.01, H * 0.5); g.add(mouth);
  const tongue = box(1.6, H * 0.42, W * 0.36, PM.white(), -Dp / 2 + 0.75, H * 0.52); g.add(tongue);
  const t = laser(Dp * 0.7, W * 0.6, ['USB-B'], { color: 'rgba(110,114,120,0.35)' }); t.position.y = H + 0.03; g.add(t);
  g.position.x = -1.2; // يبرز خارج اللوحة
  const w = new THREE.Group(); w.add(g);
  return fp(w, Dp, W + 0.4, { tht: [[0.6, 0.5], [0.6, -0.5], [-0.4, 0.5], [-0.4, -0.5], [1.8, 2.4], [1.8, -2.4]], ring: true, overhang: true });
}
export function usbMicro() {
  const g = new THREE.Group();
  const sh = rbox(2.2, 1.12, 3.0, 0.2, PM.shell(), -0.2, 0.58); g.add(sh);
  g.add(box(0.05, 0.62, 2.4, PM.hole(), -1.31, 0.58));
  g.add(box(0.9, 0.16, 1.8, PM.black(), -0.9, 0.62));
  g.add(box(0.5, 0.08, 0.5, PM.shell(), 0.5, 0.04, 1.6), box(0.5, 0.08, 0.5, PM.shell(), 0.5, 0.04, -1.6));
  return fp(g, 2.4, 3.6, { overhang: true, pads: [[0.6, 0, 0.6, 1.2], [0.4, 1.5, 0.8, 0.6], [0.4, -1.5, 0.8, 0.6]] });
}
export function usbMini() {
  const g = new THREE.Group();
  g.add(rbox(3.6, 1.55, 3.0, 0.12, PM.shell(), -0.3, 0.8));
  g.add(box(0.05, 1.0, 2.5, PM.hole(), -2.11, 0.8)); g.add(box(1.4, 0.22, 1.9, PM.black(), -1.5, 0.85));
  return fp(g, 3.8, 3.6, { overhang: true, pads: [[0.9, 0, 0.8, 1.4], [0.6, 1.5, 1.2, 0.6], [0.6, -1.5, 1.2, 0.6]] });
}
export function usbC() {
  const g = new THREE.Group();
  const shape = new THREE.Shape(); const w = 3.5, h = 1.28, r = h / 2;
  shape.absarc(w / 2 - r, 0, r, -Math.PI / 2, Math.PI / 2); shape.absarc(-w / 2 + r, 0, r, Math.PI / 2, Math.PI * 1.5);
  const geo = new THREE.ExtrudeGeometry(shape, { depth: 2.9, bevelEnabled: false, curveSegments: 18 });
  // الفتحة نحو −x: نحوّل المحور z للبثق إلى x
  geo.rotateY(-Math.PI / 2); geo.translate(1.45 - 0.3, h / 2 + 0.02, 0);
  g.add(mesh(geo, PM.shell()));
  const hole = new THREE.Shape(); const w2 = 3.0, h2 = 0.8, r2 = h2 / 2;
  hole.absarc(w2 / 2 - r2, 0, r2, -Math.PI / 2, Math.PI / 2); hole.absarc(-w2 / 2 + r2, 0, r2, Math.PI / 2, Math.PI * 1.5);
  const hg = new THREE.ShapeGeometry(hole, 18); hg.rotateY(-Math.PI / 2); hg.translate(-1.76, h / 2 + 0.02, 0);
  g.add(mesh(hg, PM.hole())); g.add(box(0.8, 0.12, 2.2, PM.black(), -1.3, h / 2 + 0.02));
  return fp(g, 3.2, 4.0, { overhang: true });
}
export function usbA2({ blue = false }) {
  const g = new THREE.Group();
  const Dp = 6.9, W = 5.2, H = 6.3;
  g.add(rbox(Dp, H, W, 0.08, PM.shell(), 0, H / 2));
  for (const y of [H * 0.27, H * 0.73]) {
    g.add(box(0.1, 0.95, W * 0.82, PM.hole(), -Dp / 2 - 0.01, y));
    g.add(box(2.4, 0.38, W * 0.62, blue ? PM.blueP() : PM.black(), -Dp / 2 + 1.25, y - 0.12));
  }
  const w = new THREE.Group(); g.position.x = -0.9; w.add(g);
  return fp(w, Dp, W + 0.3, { tht: [[1.5, 1.8], [1.5, -1.8], [-1.6, 2.6], [-1.6, -2.6]], ring: true, overhang: true });
}
export function microHdmi() {
  const g = new THREE.Group();
  g.add(rbox(3.0, 1.35, 2.7, 0.12, PM.shell(), -0.2, 0.7));
  g.add(box(0.05, 0.75, 2.2, PM.hole(), -1.71, 0.7)); g.add(box(1.2, 0.2, 1.6, PM.black(), -1.1, 0.7));
  return fp(g, 3.2, 3.2, { overhang: true });
}
export function audio() {
  const g = new THREE.Group();
  g.add(rbox(4.8, 2.4, 2.6, 0.1, PM.black(), 0, 1.2));
  const ring = mesh(new THREE.CylinderGeometry(1.0, 1.0, 1.0, 24), PM.black(), -2.8, 1.25, 0); ring.rotation.z = Math.PI / 2; g.add(ring);
  const hl = mesh(new THREE.CircleGeometry(0.6, 20), PM.hole(), -3.31, 1.25, 0); hl.rotation.y = -Math.PI / 2; g.add(hl);
  return fp(g, 5, 2.8, { tht: [[1.6, 0.8], [1.6, -0.8], [-0.6, 0.9], [-0.6, -0.9]], ring: true });
}
export function jack() {
  const g = new THREE.Group();
  if (kicadReady(K.JACK)) {
    const o = kicad(K.JACK); const w = new THREE.Group(); w.add(o); w.rotation.y = -Math.PI / 2; w.updateMatrixWorld(true);
    const b = new THREE.Box3().setFromObject(w); const c = b.getCenter(new THREE.Vector3()); w.position.set(-c.x - 0.4, 0, -c.z); g.add(w);
  } else { g.add(rbox(5.6, 4.3, 3.6, 0.2, PM.black(), 0, 2.15)); }
  return fp(g, 5.6, 3.8, { tht: [[1.8, 0], [-0.6, 0], [0.6, 1.6]], ring: true, overhang: true });
}
export function rj45() {
  const g = new THREE.Group();
  if (kicadReady(K.RJ45)) {
    const o = kicad(K.RJ45); const w = new THREE.Group(); w.add(o); w.updateMatrixWorld(true);
    const b = new THREE.Box3().setFromObject(w); const c = b.getCenter(new THREE.Vector3()); w.position.set(-c.x, 0, -c.z); g.add(w);
  } else { g.add(rbox(6.3, 5.3, 8.3, 0.1, PM.shell(), 0, 2.65)); }
  return fp(g, 6.6, 8.4, { tht: [[-1, -2], [-1, 2], [1.5, -2.6], [1.5, 2.6], [0, 0]], ring: true, overhang: true });
}
export function microsd() {
  const g = new THREE.Group();
  g.add(rbox(5.6, 0.7, 4.8, 0.04, PM.shell(), 0, 0.35));
  g.add(box(0.05, 0.35, 4.3, PM.hole(), -2.81, 0.35));
  return fp(g, 5.8, 5);
}
export function fpc() {
  const g = new THREE.Group();
  g.add(box(3.6, 0.9, 0.9, PM.cream(), 0, 0.45)); g.add(box(3.7, 0.35, 0.5, PM.black(), 0, 1.05, -0.15));
  g.add(box(3.0, 0.05, 0.2, PM.gold(), 0, 0.91, 0.2));
  return fp(g, 3.9, 1.2);
}
export function jst() {
  const g = new THREE.Group();
  g.add(rbox(2.4, 1.9, 1.8, 0.05, PM.white(), 0, 0.95));
  g.add(box(1.7, 1.2, 0.05, PM.hole(), 0, 1.0, -0.91));
  return fp(g, 2.6, 2.2);
}
export function speaker() {
  const g = new THREE.Group();
  const s = mesh(new THREE.CylinderGeometry(1.9, 1.9, 1.1, 36), PM.black(), 0, 0.55, 0); g.add(s);
  const top = mesh(new THREE.CircleGeometry(1.88, 36), new THREE.MeshStandardMaterial({ map: canvasTex(128, 128, (c) => { c.fillStyle = '#18191c'; c.fillRect(0, 0, 128, 128); c.fillStyle = '#000'; for (let i = 0; i < 7; i++) for (let j = 0; j < 7; j++) { const x = 22 + i * 14, y = 22 + j * 14; if ((x - 64) ** 2 + (y - 64) ** 2 < 46 ** 2) { c.beginPath(); c.arc(x, y, 3.2, 0, 7); c.fill(); } } }), roughness: 0.6 }), 0, 1.101, 0);
  top.rotation.x = -Math.PI / 2; g.add(top);
  return fp(g, 4.0, 4.0);
}
export const mic = () => { const g = new THREE.Group(); g.add(rbox(1.4, 0.45, 1.1, 0.04, PM.shell(), 0, 0.23)); g.add(mesh(new THREE.CircleGeometry(0.15, 12), PM.hole(), 0.3, 0.46, 0).rotateX(-Math.PI / 2)); return fp(g, 1.6, 1.3); };
export function header({ rows = 2, cols = 3, small = false }) {
  const g = new THREE.Group();
  const L = small ? 1.6 : 2.4;
  g.add(box(cols, 1.0, rows, PM.black(), 0, 0.5));
  const P = [];
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) P.push([0.25, L + 1.0, 0.25, c - (cols - 1) / 2, (L + 1.0) / 2, r - (rows - 1) / 2]);
  g.add(legs(P, PM.gold()));
  const tht = []; for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) tht.push([c - (cols - 1) / 2, r - (rows - 1) / 2]);
  return fp(g, cols + 0.2, rows + 0.2, { tht, ring: true, pin1: [-(cols - 1) / 2, -(rows - 1) / 2] });
}
export function pads({ rows = 2, cols = 3 }) {
  const g = new THREE.Group();
  const tht = []; for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) tht.push([c - (cols - 1) / 2, r - (rows - 1) / 2]);
  return fp(g, cols, rows, { tht, ring: true, flat: true });
}
export function ledMatrix() {
  const g = new THREE.Group();
  const pitch = 1.9; const dies = [];
  for (let r = 0; r < 5; r++) for (let c = 0; c < 5; c++) {
    const x = (c - 2) * pitch, z = (r - 2) * pitch;
    g.add(box(0.62, 0.22, 0.34, PM.white(), x, 0.11, z));
    const m = new THREE.MeshStandardMaterial({ color: 0xff2a1a, emissive: 0xff1a0a, emissiveIntensity: 0, roughness: 0.3 });
    const d = box(0.5, 0.05, 0.26, m, x, 0.245, z); g.add(d); dies.push(m);
  }
  g.userData.matrix = dies;
  return fp(g, pitch * 4 + 1, pitch * 4 + 0.8);
}
export function logoTouch() {
  const g = new THREE.Group();
  const sh = new THREE.Shape(); sh.absellipse(0, 0, 1.7, 0.95, 0, Math.PI * 2);
  const inner = new THREE.Path(); inner.absellipse(0, 0, 1.15, 0.5, 0, Math.PI * 2); sh.holes.push(inner);
  const geo = new THREE.ExtrudeGeometry(sh, { depth: 0.05, bevelEnabled: false, curveSegments: 32 }); geo.rotateX(-Math.PI / 2);
  g.add(mesh(geo, PM.gold()));
  for (const x of [-0.5, 0.5]) { const d = mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.05, 16), PM.gold(), x, 0.025, 0); g.add(d); }
  return fp(g, 3.6, 2.1);
}

// ———————————————————————————— الوحدات اللاسلكية
function rfModule({ L, W, shieldL, text }) {
  const g = new THREE.Group();
  // لوحة الوحدة
  const pcbM = new THREE.MeshStandardMaterial({ roughness: 0.55, map: canvasTex(Math.round(L * 40), Math.round(W * 40), (c, w, h) => {
    c.fillStyle = '#161a22'; c.fillRect(0, 0, w, h);
    // هوائي متعرّج
    const ax = (shieldL + 0.25) * 40; c.strokeStyle = '#2b3442'; c.lineWidth = 5;
    c.beginPath(); let y = h * 0.15; c.moveTo(ax, y);
    for (let i = 0; i < 7; i++) { const x2 = w - 12; c.lineTo(i % 2 ? ax + 6 : x2, y); y += h * 0.1; c.lineTo(i % 2 ? ax + 6 : x2, y); }
    c.stroke();
    // وسائد مقطّعة على الجوانب
    c.fillStyle = '#d7b35c'; const n = Math.round(shieldL / 0.5);
    for (let i = 0; i < n; i++) { const x = (i + 0.5) * 0.5 * 40; c.fillRect(x - 6, 0, 12, 14); c.fillRect(x - 6, h - 14, 12, 14); }
  }), metalness: 0.1 });
  const base = mesh(new THREE.BoxGeometry(L, 0.32, W), [PM.black(), PM.black(), pcbM, PM.black(), PM.black(), PM.black()], 0, 0.16, 0); g.add(base);
  // الغطاء المعدني
  const sx = -L / 2 + shieldL / 2 + 0.1;
  g.add(rbox(shieldL, 0.95, W - 0.5, 0.05, PM.brushed(), sx, 0.32 + 0.475));
  const t = laser(shieldL * 0.82, W * 0.6, text, { color: 'rgba(60,64,70,0.6)' }); t.position.set(sx, 1.276, 0); g.add(t);
  // الوسائد المقطّعة (حواف ذهبية)
  const P = []; const n = Math.round(shieldL / 0.5);
  for (let i = 0; i < n; i++) { const x = -L / 2 + (i + 0.5) * 0.5; P.push([0.24, 0.34, 0.08, x, 0.17, W / 2], [0.24, 0.34, 0.08, x, 0.17, -W / 2]); }
  g.add(legs(P, PM.gold()));
  const pads = []; for (let i = 0; i < n; i++) { const x = -L / 2 + (i + 0.5) * 0.5; pads.push([x, W / 2 - 0.2, 0.26, 0.7], [x, -W / 2 + 0.2, 0.26, 0.7]); }
  return fp(g, L + 0.1, W + 0.4, { pads });
}
export const modEsp32 = () => rfModule({ L: 10.0, W: 7.1, shieldL: 6.9, text: ['ESP32-WROOM-32', '', 'FCC ID 2AC7Z', '211-161007'] });
export const modEsp12 = () => rfModule({ L: 9.4, W: 6.3, shieldL: 6.2, text: ['ESP-12E', '', 'WI-FI', 'ESP8266MOD'] });
export function wifiShield() {
  const g = new THREE.Group();
  g.add(rbox(4.0, 0.55, 4.4, 0.04, PM.brushed(), 0, 0.28));
  const t = laser(3, 1.6, ['', 'CYW43455'], { color: 'rgba(80,85,90,0.5)' }); t.position.y = 0.556; g.add(t);
  return fp(g, 4.3, 4.7);
}

export function none() { const g = new THREE.Group(); g.add(mesh(new THREE.BoxGeometry(2.2, 0.4, 6), PM.invisible(), 0, 0.2, 0)); return fp(g, 0, 0, { region: true }); }

export const BUILDERS = { qfp, qfn, soic, dip, soc, ram, led, capElec, xtalSmd, xtalSmall, resonator, sot223, sot23, sod, polyfuse, inductor, tact, tactBig, usbB, usbMicro, usbMini, usbC, usbA2, microHdmi, audio, jack, rj45, microsd, fpc, jst, speaker, mic, header, pads, ledMatrix, logoTouch, modEsp32, modEsp12, wifiShield, none, passive };
export { laser, legs, box, rbox, mesh };
