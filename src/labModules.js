// ومضة — وحدات المختبر: سيرفو، حساس مسافة، شاشة LCD، حساس حرارة، حساس حركة
// توضع خلف البريدبورد وتوصل بالأسلاك مثل المشاريع الحقيقية. النماذج من وحدات طاولة العمل.
import * as THREE from 'three';
import { buildModule } from './boards/modules.js';

export const LAB_MODULES = {
  servo: { prefix: 'SV', name: 'سيرفو SG90', icon: 'servo', load: 220, vmin: 4.2, w: 14 },
  hcsr04: { prefix: 'US', name: 'حساس مسافة HC-SR04', icon: 'radar', load: 330, vmin: 4.5, w: 18, props: { distance: 25 } },
  lcd: { prefix: 'LCD', name: 'شاشة LCD 16×2 ‏(I2C)', icon: 'monitor', load: 170, vmin: 4.5, w: 32, wide: true },
  tmp36: { prefix: 'TMP', name: 'حساس حرارة TMP36', icon: 'temp', load: 50000, vmin: 2.7, w: 5, props: { temp: 25 } },
  pir: { prefix: 'PIR', name: 'حساس حركة PIR', icon: 'motion', load: 100000, vmin: 4.5, w: 10, props: { motion: false } },
};
export const MODULE_TYPES = Object.keys(LAB_MODULES);
export const isModule = (t) => !!LAB_MODULES[t];

// أماكن الوحدات خلف البريدبورد (صفّان). الشاشة تأخذ صفاً كاملاً.
export const MOD_SLOTS = [
  { x: -13, z: -22 }, { x: 3, z: -22 }, { x: 18, z: -22 },
  { x: -13, z: -37 }, { x: 3, z: -37 }, { x: 18, z: -37 },
];
const ROW = (s) => (s < 3 ? 0 : 1);

/** أول مكان فاضي يناسب الوحدة */
export function freeSlot(components, type) {
  const used = new Set();
  for (const c of components) if (isModule(c.type) && c.props.slot != null) {
    if (LAB_MODULES[c.type].wide) { const r = ROW(c.props.slot); for (let k = 0; k < 3; k++) used.add(r * 3 + k); }
    else used.add(c.props.slot);
  }
  if (LAB_MODULES[type].wide) {
    for (const r of [1, 0]) if (![0, 1, 2].some((k) => used.has(r * 3 + k))) return r * 3 + 1;
    return null;
  }
  for (let i = 0; i < MOD_SLOTS.length; i++) if (!used.has(i)) return i;
  return null;
}
export function slotPos(type, slot) {
  const s = MOD_SLOTS[slot] || MOD_SLOTS[0];
  if (LAB_MODULES[type].wide) return new THREE.Vector3(3, 0, s.z - 3);
  return new THREE.Vector3(s.x, 0, s.z);
}

/** يبني النموذج ويعيد أسماء الأطراف ومواضعها العالمية */
export function buildLabModule(c, root) {
  const o = buildModule(c.type, c.props);
  o.position.copy(slotPos(c.type, c.props.slot));
  root.add(o);
  o.updateMatrixWorld(true);
  const pr = o.userData.pinRoot || o;
  const pins = (o.userData.pins || []).map((p) => ({ name: p.id, pos: pr.localToWorld(p.pos.clone()) }));
  return { obj: o, pins };
}

/** حالة شاشة LCD تتغير بأوامر LiquidCrystal_I2C من الكود */
export function lcdReducer(L, o) {
  if (o.op === 'init') { L.init = true; L.lines = ['', '']; L.cur = [0, 0]; L.backlight = true; }
  if (o.op === 'clear') { L.lines = ['', '']; L.cur = [0, 0]; }
  if (o.op === 'cursor') L.cur = [Math.max(0, Math.min(15, o.c | 0)), Math.max(0, Math.min(1, o.r | 0))];
  if (o.op === 'backlight') L.backlight = !!o.on;
  if (o.op === 'print') { const [c, r] = L.cur; const line = (L.lines[r] || '').padEnd(16, ' '); const t = String(o.text); L.lines[r] = (line.slice(0, c) + t + line.slice(c + t.length)).slice(0, 16); L.cur = [Math.min(16, c + t.length), r]; }
  L.lines = [...L.lines];
  return L;
}
