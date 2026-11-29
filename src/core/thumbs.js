// صور معاينة حقيقية للقطع: نرسم كل نموذج ثلاثي الأبعاد مرة واحدة في رسّام صغير ونحفظ الصورة.
// تُخزَّن في localStorage حسب الإصدار، فالزيارات التالية ما تعيد الرسم.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

const VER = 'thumbs-v2';
export function cachedThumbs() { try { return JSON.parse(localStorage.getItem(VER) || 'null'); } catch { return null; } }

export function renderThumbs(items, size = 96) {
  const out = {};
  const canvas = document.createElement('canvas');
  const r = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: true });
  r.setPixelRatio(2); r.setSize(size, size, false);
  r.toneMapping = THREE.ACESFilmicToneMapping; r.outputColorSpace = THREE.SRGBColorSpace;
  const scene = new THREE.Scene();
  const pm = new THREE.PMREMGenerator(r); scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture;
  const key = new THREE.DirectionalLight(0xffffff, 1.6); key.position.set(3, 6, 4); scene.add(key, new THREE.HemisphereLight(0xffffff, 0xdddddd, 0.6));
  const cam = new THREE.PerspectiveCamera(28, 1, 0.01, 1000);
  for (const it of items) {
    let obj;
    try { obj = it.make(); } catch { continue; }
    if (!obj) continue;
    scene.add(obj);
    const box = new THREE.Box3().setFromObject(obj); const c = box.getCenter(new THREE.Vector3()); const sph = box.getBoundingSphere(new THREE.Sphere());
    const dir = new THREE.Vector3(...(it.view || [0.55, 0.75, 1])).normalize();
    const dist = sph.radius / Math.sin(THREE.MathUtils.degToRad(cam.fov / 2)) * 1.02;
    cam.position.copy(c).addScaledVector(dir, dist); cam.lookAt(c); cam.near = dist / 50; cam.far = dist * 4; cam.updateProjectionMatrix();
    r.render(scene, cam);
    out[it.key] = canvas.toDataURL('image/webp', 0.9);
    scene.remove(obj); // الهندسة مشتركة مع نماذج KiCad الأصلية: لا نتخلص منها
  }
  pm.dispose(); r.dispose(); r.forceContextLoss();
  try { localStorage.setItem(VER, JSON.stringify(out)); } catch { /* المساحة ممتلئة: نكمل بدون تخزين */ }
  return out;
}
