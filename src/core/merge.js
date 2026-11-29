// دمج الشبكات الثابتة حسب المادة: مئات قطع اللوحة تصير عشرات نداءات رسم فقط.
// المواد تبقى نفسها (فتغيير توهج LED بعد الدمج يشتغل)، والأجسام المتحركة/الشفافة تُترك.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const ATTRS = ['position', 'normal', 'uv'];
function normalize(g) {
  let x = g.index ? g : g.clone().setIndex([...Array(g.attributes.position.count).keys()]);
  if (x === g) x = g.clone();
  for (const k of Object.keys(x.attributes)) if (!ATTRS.includes(k)) x.deleteAttribute(k);
  if (!x.attributes.normal) x.computeVertexNormals();
  if (!x.attributes.uv) x.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(x.attributes.position.count * 2), 2));
  for (const k of ATTRS) if (x.attributes[k].isInterleavedBufferAttribute) x.setAttribute(k, x.attributes[k].clone());
  x.morphAttributes = {}; x.clearGroups();
  return x;
}

/** يدمج كل الشبكات العادية تحت root (ما عدا keep) في شبكة لكل مادة. يرجّع عدد الشبكات قبل/بعد. */
export function mergeStatic(root, keep = () => false) {
  root.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(root.matrixWorld).invert();
  const buckets = new Map(); const victims = [];
  root.traverse((o) => {
    if (!o.isMesh || o.isInstancedMesh || o.isSkinnedMesh || Array.isArray(o.material) || keep(o)) return;
    for (let p = o; p && p !== root; p = p.parent) if (keep(p)) return;
    const m = o.material; const g = normalize(o.geometry);
    g.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld));
    if (o.matrixWorld.determinant() < 0) { const idx = g.index.array; for (let i = 0; i < idx.length; i += 3) { const t = idx[i]; idx[i] = idx[i + 2]; idx[i + 2] = t; } }
    const key = m.uuid + (o.castShadow ? 's' : '') + (o.receiveShadow ? 'r' : '');
    if (!buckets.has(key)) buckets.set(key, { m, cast: o.castShadow, recv: o.receiveShadow, geos: [] });
    buckets.get(key).geos.push(g); victims.push(o);
  });
  const before = victims.length;
  for (const o of victims) o.parent.remove(o);
  for (const b of buckets.values()) {
    const g = mergeGeometries(b.geos, false); for (const x of b.geos) x.dispose();
    if (!g) continue;
    const mesh = new THREE.Mesh(g, b.m); mesh.castShadow = b.cast; mesh.receiveShadow = b.recv; mesh.matrixAutoUpdate = false;
    root.add(mesh);
  }
  return { before, after: buckets.size };
}
