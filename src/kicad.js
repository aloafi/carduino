// ومضة — نماذج KiCad الحقيقية (CC-BY-SA 4.0) مع مواد PBR واقعية
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

export const K = {
  R: 'R_Axial_DIN0207_L6.3mm_D2.5mm_P10.16mm_Horizontal',
  LED: 'LED_D5.0mm',
  SW: 'SW_PUSH_6mm',
  BZ: 'Buzzer_12x9.5RM7.6',
  POT: 'Potentiometer_Bourns_3296W_Vertical',
  LDR: 'R_LDR_5.1x4.3mm_P3.4mm_Vertical',
  CP: 'CP_Radial_D6.3mm_P2.50mm',
  CP5: 'CP_Radial_D5.0mm_P2.00mm',
  CD: 'C_Disc_D5.0mm_W2.5mm_P5.00mm',
  D: 'D_DO-41_SOD81_P10.16mm_Horizontal',
  DIP8: 'DIP-8_W7.62mm',
  DIP28: 'DIP-28_W7.62mm',
  TO92: 'TO-92_Inline',
  XTAL: 'Crystal_HC49-U_Vertical',
  JACK: 'BarrelJack_CUI_PJ-063AH_Horizontal',
  RJ45: 'RJ45_Amphenol_RJHSE538X',
  H2x20: 'PinHeader_2x20_P2.54mm_Vertical',
  H1x2: 'PinHeader_1x02_P2.54mm_Vertical',
  S1x6: 'PinSocket_1x06_P2.54mm_Vertical',
  S1x8: 'PinSocket_1x08_P2.54mm_Vertical',
  S1x10: 'PinSocket_1x10_P2.54mm_Vertical',
  TB2: 'TerminalBlock_P5.08mm',
};

// ألوان مكتبة KiCad القياسية ← مواد فيزيائية
const M = {};
const std = (k, o) => (M[k] ||= new THREE.MeshStandardMaterial(o));
const phys = (k, o) => (M[k] ||= new THREE.MeshPhysicalMaterial(o));
export const METAL_KEYS = new Set(['k_d2d1c7', 'k_dbbc7e']);
function realMat(name) {
  switch (name) {
    case 'k_d2d1c7': return std('tin', { color: 0xc9ced5, metalness: 1, roughness: 0.26 });
    case 'k_dbbc7e': return std('goldpin', { color: 0xe8c36e, metalness: 1, roughness: 0.2 });
    case 'k_262525': return phys('blackplastic', { color: 0x1b1c20, roughness: 0.48, clearcoat: 0.15 });
    case 'k_e1b57d': return phys('resbody', { color: 0xd8c093, roughness: 0.42, clearcoat: 0.35, clearcoatRoughness: 0.3 });
    case 'k_2367b9': return phys('bluesleeve', { color: 0x1d4fb5, roughness: 0.28, clearcoat: 0.8, clearcoatRoughness: 0.12 });
    case 'k_b0a998': return std('alutop', { color: 0xcfd3d8, metalness: 0.95, roughness: 0.32 });
    case 'k_ce6d26': return phys('ceramic', { color: 0xd9782c, roughness: 0.55, clearcoat: 0.3 });
    case 'k_e4e3cf': return std('whiteceramic', { color: 0xeeebdc, roughness: 0.5 });
    case 'k_818181': return phys('ldrwin', { color: 0xb8bcc2, roughness: 0.15, clearcoat: 1 });
    case 'k_b31a0d': return phys('ledred', { color: 0xd8261a, roughness: 0.1, transparent: true, opacity: 0.75, clearcoat: 1 });
    case 'k_717171': return std('xtalcan', { color: 0xcfd4da, metalness: 1, roughness: 0.22 });
    case 'k_664600': return std('xtalbase', { color: 0x3d2a12, roughness: 0.6 });
    case 'k_464646': return std('darkgray', { color: 0x2f3034, roughness: 0.5 });
    case 'k_66b326': return std('rjgreen', { color: 0x66b326, roughness: 0.4, emissive: 0x2a5a10, emissiveIntensity: 0.4 });
    case 'k_b66d2e': return std('brass', { color: 0xc8963e, metalness: 1, roughness: 0.3 });
    case 'k_57ad71': return phys('tbgreen', { color: 0x2f9a5c, roughness: 0.45, clearcoat: 0.2 });
    default: return std(name, { color: 0x888888, roughness: 0.5 });
  }
}

const protos = {};
export async function loadKicad(onProgress) {
  const loader = new GLTFLoader();
  const keys = Object.values(K);
  let n = 0;
  await Promise.all(keys.map(async (key) => {
    try {
      const g = await loader.loadAsync(`/models/kicad/${key}.glb`);
      const root = g.scene;
      root.traverse((o) => {
        if (!o.isMesh) return;
        const nm = o.material.name || o.name;
        o.material = realMat(nm);
        o.userData.kmat = nm;
        o.castShadow = true; o.receiveShadow = true;
      });
      protos[key] = root;
    } catch (e) { console.warn('KiCad model failed', key, e); }
    onProgress?.(++n / keys.length);
  }));
}
export const kicadReady = (key) => !!protos[key];

/**
 * نسخة من نموذج: الأصل عند الدبوس 1 (حسب KiCad)، Y للأعلى، الوحدة = 2.54mm
 * opts.noLegs: يزيل الأرجل/الدبابيس المعدنية (لما نرسم أرجل مرنة بأنفسنا)
 * opts.material: يستبدل مادة جسم البلاستيك
 */
export function kicad(key, opts = {}) {
  const p = protos[key];
  if (!p) return null;
  const o = p.clone(true);
  if (opts.noLegs) { const rm = []; o.traverse((m) => { if (m.isMesh && METAL_KEYS.has(m.userData.kmat)) rm.push(m); }); rm.forEach((m) => m.parent.remove(m)); }
  if (opts.body) o.traverse((m) => { if (m.isMesh && !METAL_KEYS.has(m.userData.kmat)) m.material = opts.body; });
  return o;
}

/** يضع نموذجاً بحيث يكون مركز صندوقه (x,z) في نقطة، وقاعدته على ارتفاع y */
export function fitTo(obj, x, y, z, rotY = 0) {
  const g = new THREE.Group(); g.add(obj); g.rotation.y = rotY; g.updateMatrixWorld(true);
  const b = new THREE.Box3().setFromObject(g); const c = b.getCenter(new THREE.Vector3());
  g.position.set(x - c.x, y - b.min.y, z - c.z);
  return g;
}
/** يضع نموذجاً بحيث يكون الدبوس 1 في نقطة */
export function atPin1(obj, x, y, z, rotY = 0) {
  const g = new THREE.Group(); g.add(obj); g.rotation.y = rotY; g.position.set(x, y, z); return g;
}

/** يضع نموذج KiCad على سطح (مستوى اللوحة y) بحيث يتوسط صندوقه النقطة (x,z) */
export function onBoard(obj, x, y, z, rotY = 0) {
  const g = new THREE.Group(); g.add(obj); g.rotation.y = rotY; g.updateMatrixWorld(true);
  const b = new THREE.Box3().setFromObject(g); const c = b.getCenter(new THREE.Vector3());
  g.position.set(x - c.x, y, z - c.z);
  return g;
}
