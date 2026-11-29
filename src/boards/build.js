// ومضة — بنّاء اللوحات: PCB بطبقات (قناع، مسارات، طباعة، وسائد) + القطع + المنافذ
import * as THREE from 'three';
import { BUILDERS, PM, box, mesh, legs } from './parts3d.js';
import { boardPins } from './defs.js';

export const T = 0.63; // سماكة اللوحة 1.6mm
const S = 52; // بكسل لكل وحدة في نسيج اللوحة (أعلى = طباعة ومسارات أوضح)

function rng(seed) { let s = 0; for (const c of seed) s = (s * 31 + c.charCodeAt(0)) >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
function shade(hex, k) { const c = new THREE.Color(hex); const h = {}; c.getHSL(h); c.setHSL(h.h, Math.min(1, h.s * (k > 1 ? 0.95 : 1)), Math.max(0, Math.min(1, h.l * k + (k > 1 ? 0.03 : 0)))); return '#' + c.getHexString(); }

function boardShape(def, withHoles = true) {
  const { W, D } = def; const r = def.shape === 'microbit' ? 1.3 : 0.6;
  const s = new THREE.Shape();
  const x0 = -W / 2, x1 = W / 2, y0 = -D / 2, y1 = D / 2;
  s.moveTo(x0 + r, y0); s.lineTo(x1 - r, y0); s.quadraticCurveTo(x1, y0, x1, y0 + r); s.lineTo(x1, y1 - r); s.quadraticCurveTo(x1, y1, x1 - r, y1);
  s.lineTo(x0 + r, y1); s.quadraticCurveTo(x0, y1, x0, y1 - r); s.lineTo(x0, y0 + r); s.quadraticCurveTo(x0, y0, x0 + r, y0);
  if (withHoles) {
    for (const [x, z] of def.holes || []) { const h = new THREE.Path(); h.absarc(x, -z, 0.62, 0, Math.PI * 2, true); s.holes.push(h); }
    for (const hd of def.headers) if (hd.rings) for (const p of hd.pins) { const h = new THREE.Path(); h.absarc(p.x, -p.z, 0.78, 0, Math.PI * 2, true); s.holes.push(h); }
  }
  return s;
}

/** خرائط واقعية من طبقة الألوان: قناع لامع، وسائد معدنية بدون طلاء، طباعة مطفية، ومسارات بارزة تحت القناع.
 *  ORM: R = طبقة الطلاء الشفاف، G = الخشونة، B = المعدنية. والبروز في خريطة منفصلة. (بنصف الدقة لتوفير الوقت) */
function pbrMaps(c, cols) {
  const w = Math.max(2, c.width >> 1), h = Math.max(2, c.height >> 1);
  const tmp = document.createElement('canvas'); tmp.width = w; tmp.height = h;
  const tg = tmp.getContext('2d', { willReadFrequently: true }); tg.drawImage(c, 0, 0, w, h);
  const src = tg.getImageData(0, 0, w, h).data;
  const rgb = (x) => { const k = new THREE.Color(x); return [k.r * 255, k.g * 255, k.b * 255]; };
  //         لون             طلاء  خشونة  معدن  بروز
  const K = [[rgb(cols.mask), 1, 0.42, 0, 0.30], [rgb(cols.pour), 1, 0.42, 0, 0.36], [rgb(cols.trace), 1, 0.38, 0, 0.58],
    [rgb(cols.pad), 0, 0.26, 1, 0.78], [rgb(cols.silk), 0.25, 0.78, 0, 0.64], [[17, 17, 17], 0, 0.9, 0, 0]];
  const orm = document.createElement('canvas'); orm.width = w; orm.height = h; const og = orm.getContext('2d'); const oi = og.createImageData(w, h); const od = oi.data;
  const bmp = document.createElement('canvas'); bmp.width = w; bmp.height = h; const bg = bmp.getContext('2d'); const bi = bg.createImageData(w, h); const bd = bi.data;
  for (let i = 0; i < src.length; i += 4) {
    const r = src[i], g = src[i + 1], b = src[i + 2]; let best = K[0], bd2 = 1e9;
    for (const k of K) { const q = k[0]; const d = (r - q[0]) ** 2 + (g - q[1]) ** 2 + (b - q[2]) ** 2; if (d < bd2) { bd2 = d; best = k; } }
    od[i] = best[1] * 255; od[i + 1] = best[2] * 255; od[i + 2] = best[3] * 255; od[i + 3] = 255;
    bd[i] = bd[i + 1] = bd[i + 2] = best[4] * 255; bd[i + 3] = 255;
  }
  og.putImageData(oi, 0, 0); bg.putImageData(bi, 0, 0);
  return { orm, bump: bmp };
}

// تحويل إحداثي محلي لقطعة إلى إحداثي اللوحة
function toBoard(p, x, z) { const c = Math.cos(p.rot || 0), s = Math.sin(p.rot || 0); const X = x * c + z * s, Z = -x * s + z * c; return p.side === 'bottom' ? [p.x + X, p.z - Z] : [p.x + X, p.z + Z]; }

/** يبني لوحة كاملة. يرجع { group, parts: Map, pins: [...], setPower, setLed } */
export function buildBoard(def) {
  const group = new THREE.Group(); group.name = def.id;
  const parts = new Map();
  const rand = rng(def.id);
  const gold = ['esp32', 'esp8266', 'pico', 'microbit', 'pi4'].includes(def.id);
  const padCol = gold ? '#d9b45e' : '#c9ccd1';

  // —— بناء القطع أولاً (نحتاج بصماتها للرسم)
  const placed = [];
  for (const p of def.parts) {
    const b = BUILDERS[p.kind]; if (!b) { console.warn('no builder', p.kind); continue; }
    const obj = b(p);
    const holder = new THREE.Group();
    const inner = new THREE.Group(); inner.add(obj); inner.rotation.y = (p.rot || 0) + (p.rotY || 0);
    if (p.side === 'bottom') { holder.position.set(p.x, 0, p.z); holder.rotation.x = Math.PI; }
    else holder.position.set(p.x, T, p.z);
    holder.add(inner);
    holder.userData.part = p.id;
    holder.traverse((o) => { o.userData.part = p.id; });
    group.add(holder);
    const fpd = obj.userData.fp || { w: 1, d: 1 };
    placed.push({ p: { ...p, rot: (p.rot || 0) + (p.rotY || 0) }, fp: fpd, obj, holder });
    parts.set(p.id, { def: p, holder, obj, fp: fpd, side: p.side || 'top', home: holder.position.clone(), homeRot: holder.rotation.clone(), joints: [] });
  }

  // —— المنافذ (الهيدرات)
  const pinList = boardPins(def);
  const pinPos = new Map();
  const headerParts = [];
  for (const h of def.headers) {
    const xs = h.pins.map((p) => p.x), zs = h.pins.map((p) => p.z);
    const minX = Math.min(...xs), maxX = Math.max(...xs), minZ = Math.min(...zs), maxZ = Math.max(...zs);
    const cx = (minX + maxX) / 2, cz = (minZ + maxZ) / 2, w = maxX - minX + 1, d = maxZ - minZ + 1;
    const holder = new THREE.Group(); holder.position.set(cx, T, cz);
    let topY = 0.02;
    if (h.female) {
      holder.add(box(w - 0.04, 3.3, d - 0.04, PM.black(), 0, 1.65));
      const holes = []; for (const p of h.pins) holes.push([0.36, 0.02, 0.36, p.x - cx, 3.305, p.z - cz]);
      holder.add(legs(holes, PM.hole()));
      topY = 3.3;
    } else if (h.male && h.down) {
      holder.add(box(w - 0.04, 1.0, d - 0.04, PM.black(), 0, -T - 0.5));
      const P = []; for (const p of h.pins) P.push([0.25, 3.9, 0.25, p.x - cx, -T - 1.45 + 0.2, p.z - cz]);
      holder.add(legs(P, PM.gold()));
      topY = 0.6;
    } else if (h.male) {
      holder.add(box(w - 0.04, 1.0, d - 0.04, PM.black(), 0, 0.5));
      const P = []; for (const p of h.pins) P.push([0.25, 4.0, 0.25, p.x - cx, 1.4, p.z - cz]);
      holder.add(legs(P, PM.gold()));
      topY = 3.4;
    } else if (h.rings) {
      for (const p of h.pins) {
        const ring = mesh(new THREE.RingGeometry(0.8, 1.35, 32), PM.gold(), p.x - cx, 0.012, p.z - cz); ring.rotation.x = -Math.PI / 2; holder.add(ring);
        const ringB = ring.clone(); ringB.position.y = -T - 0.012; ringB.rotation.x = Math.PI / 2; holder.add(ringB);
        const wall = mesh(new THREE.CylinderGeometry(0.8, 0.8, T, 32, 1, true), PM.gold(), p.x - cx, -T / 2, p.z - cz); wall.material = PM.gold(); holder.add(wall);
      }
      topY = 0.03;
    } else if (h.castellated) {
      topY = 0.02;
    }
    holder.traverse((o) => { o.userData.part = 'hdr:' + h.id; });
    group.add(holder);
    const isAsm = h.female || h.male;
    const names = h.pins.map((p) => p.name);
    const nm = h.id === 'GPIO' ? 'هيدر GPIO ذو 40 دبوس' : h.rings ? 'الحلقات الخمس (0، 1، 2، 3V، GND)' : h.edge ? 'منافذ الحافة الذهبية' : h.castellated ? `صف الدبابيس (${names[0]} … ${names[names.length - 1]})` : `هيدر ${names[0]} … ${names[names.length - 1]}`;
    const desc = h.female ? 'مقبس أنثى: تدخل فيه أسلاك الجمبر مباشرة.' : h.male && h.down ? 'دبابيس ذكر تحت اللوحة: تنغرس في البريدبورد.' : h.male ? 'دبابيس ذكر: تركب عليها أسلاك جمبر أنثى أو قبعات (HATs).' : h.castellated ? 'وسائد نصف مقطوعة على الحافة: تقدر تلحم البيكو مباشرة فوق لوحة ثانية، أو تركب له دبابيس.' : 'نقاط توصيل كبيرة لمشابك التمساح.';
    const fpD = { w, d, tht: h.pins.map((p) => [p.x - cx, p.z - cz]), ring: true };
    const pdef = { id: 'hdr:' + h.id, kind: 'header', x: cx, z: cz, rot: 0, asm: isAsm, name: nm, desc, header: true };
    parts.set(pdef.id, { def: pdef, holder, obj: holder, fp: fpD, side: 'top', home: holder.position.clone(), homeRot: holder.rotation.clone(), joints: [] });
    headerParts.push({ p: pdef, fp: fpD, h });
    for (const p of h.pins) {
      const key = pinList.find((q) => q.header === h && q.x === p.x && q.z === p.z)?.id;
      if (key) pinPos.set(key, new THREE.Vector3(p.x, T + topY, p.z));
    }
  }

  // —— قطع صغيرة مبعثرة حول الشرائح (واقعية)
  const occupied = [];
  const aabb = (pp, f) => { const c = Math.abs(Math.cos(pp.rot || 0)), s = Math.abs(Math.sin(pp.rot || 0)); const w = f.w * c + f.d * s, d = f.w * s + f.d * c; return [pp.x - w / 2, pp.z - d / 2, pp.x + w / 2, pp.z + d / 2, pp.side || 'top']; };
  for (const q of placed) if (!q.fp.region) occupied.push(aabb(q.p, q.fp));
  for (const q of headerParts) occupied.push(aabb(q.p, q.fp));
  for (const [x, z] of def.holes || []) occupied.push([x - 1, z - 1, x + 1, z + 1, 'both']);
  for (const s of def.silk || []) { const w = (s.t.length * s.s * 0.62) / 2 + 0.2; occupied.push([s.x - w, s.z - s.s * 0.6, s.x + w, s.z + s.s * 0.6, 'top']); }
  const passives = [];
  const chips = placed.filter((q) => ['qfp', 'qfn', 'soic', 'soc', 'modEsp32', 'modEsp12', 'sot223', 'dip'].includes(q.p.kind));
  for (const q of chips) {
    const tries = q.p.kind === 'qfp' ? 14 : q.p.kind === 'soc' ? 16 : 7;
    for (let k = 0; k < tries * 3 && passives.filter((x) => x.near === q.p.id).length < tries; k++) {
      const a = rand() * Math.PI * 2, r = Math.max(q.fp.w, q.fp.d) / 2 + 0.6 + rand() * 2.2;
      const x = q.p.x + Math.cos(a) * r, z = q.p.z + Math.sin(a) * r; const rot = rand() < 0.5 ? 0 : Math.PI / 2;
      const sz = rand() < 0.7 ? 0.63 : 0.8; const w = rot ? sz * 0.5 : sz, d = rot ? sz : sz * 0.5; const side = q.p.side || 'top';
      const bb = [x - w / 2 - 0.15, z - d / 2 - 0.15, x + w / 2 + 0.15, z + d / 2 + 0.15];
      if (bb[0] < -def.W / 2 + 0.5 || bb[2] > def.W / 2 - 0.5 || bb[1] < -def.D / 2 + 0.5 || bb[3] > def.D / 2 - 0.5) continue;
      if (occupied.some((o) => (o[4] === side || o[4] === 'both') && !(bb[2] < o[0] || bb[0] > o[2] || bb[3] < o[1] || bb[1] > o[3]))) continue;
      occupied.push([...bb, side]);
      passives.push({ x, z, rot, sz, kind: rand() < 0.55 ? 'cap' : 'res', side, near: q.p.id });
    }
  }
  for (const ps of passives) {
    const o = BUILDERS.passive({ kind: ps.kind, size: ps.sz });
    o.rotation.y = ps.rot;
    if (ps.side === 'bottom') { const w = new THREE.Group(); w.add(o); w.position.set(ps.x, 0, ps.z); w.rotation.x = Math.PI; group.add(w); }
    else { o.position.set(ps.x, T, ps.z); group.add(o); }
  }

  // —— نسيج الوجهين
  const W = def.W, D = def.D;
  const mk = (side) => {
    const c = document.createElement('canvas'); c.width = Math.round(W * S); c.height = Math.round(D * S);
    const g = c.getContext('2d');
    const X = (x) => (x + W / 2) * S, Y = (z) => (side === 'top' ? z + D / 2 : D / 2 - z) * S;
    // القناع
    g.fillStyle = def.color; g.fillRect(0, 0, c.width, c.height);
    const img = g.getImageData(0, 0, c.width, c.height); const dd = img.data;
    for (let i = 0; i < dd.length; i += 4) { const n = (Math.random() - 0.5) * 7; dd[i] += n; dd[i + 1] += n; dd[i + 2] += n; }
    g.putImageData(img, 0, 0);
    // صبّ أرضي (نحاس تحت القناع) مع هوامش
    const pour = shade(def.color, 1.1);
    g.fillStyle = pour; g.globalAlpha = 0.55;
    g.fillRect(0.5 * S, 0.5 * S, c.width - S, c.height - S); g.globalAlpha = 1;
    g.fillStyle = def.color;
    const clear = (x0, z0, x1, z1) => { const a = X(x0), b = Y(z0), a2 = X(x1), b2 = Y(z1); g.fillRect(Math.min(a, a2), Math.min(b, b2), Math.abs(a2 - a), Math.abs(b2 - b)); };
    for (const o of occupied) if (o[4] === side || o[4] === 'both') clear(o[0] - 0.35, o[1] - 0.35, o[2] + 0.35, o[3] + 0.35);
    // مسارات
    const tr = shade(def.color, 1.32);
    const anchors = [];
    for (const q of placed) if (!q.fp.region && (q.p.side || 'top') === side) anchors.push([q.p.x, q.p.z]);
    for (const [k, v] of pinPos) anchors.push([v.x, v.z, 'pin']);
    const r2 = rng(def.id + side);
    g.strokeStyle = tr; g.lineCap = 'round'; g.lineJoin = 'round';
    const route = (a, b, wdt) => {
      g.lineWidth = wdt * S; g.beginPath(); g.moveTo(X(a[0]), Y(a[1]));
      const dx = b[0] - a[0], dz = b[1] - a[1]; const ax = Math.abs(dx), az = Math.abs(dz);
      if (ax > az) { const m = [a[0] + Math.sign(dx) * (ax - az), a[1]]; g.lineTo(X(m[0]), Y(m[1])); }
      else { const m = [a[0], a[1] + Math.sign(dz) * (az - ax)]; g.lineTo(X(m[0]), Y(m[1])); }
      g.lineTo(X(b[0]), Y(b[1])); g.stroke();
    };
    const pins = [...pinPos.values()];
    for (const pin of pins) {
      if (r2() < 0.35) continue;
      const tgt = anchors.filter((a) => a[2] !== 'pin').sort((p, q) => Math.hypot(p[0] - pin.x, p[1] - pin.z) - Math.hypot(q[0] - pin.x, q[1] - pin.z))[Math.floor(r2() * 3)];
      if (!tgt) continue;
      const off = [(r2() - 0.5) * 1.6, (r2() - 0.5) * 1.6];
      route([pin.x, pin.z], [tgt[0] + off[0], tgt[1] + off[1]], 0.1 + r2() * 0.06);
    }
    for (let i = 0; i < anchors.length; i++) for (let j = i + 1; j < anchors.length; j++) {
      if (anchors[i][2] || anchors[j][2]) continue;
      if (Math.hypot(anchors[i][0] - anchors[j][0], anchors[i][1] - anchors[j][1]) < 12 && r2() < 0.5) {
        for (let k = 0; k < 2 + Math.floor(r2() * 3); k++) route([anchors[i][0] + (r2() - 0.5), anchors[i][1] + (k - 1) * 0.35], [anchors[j][0] + (r2() - 0.5), anchors[j][1] + (k - 1) * 0.35], 0.1);
      }
    }
    // مسار طاقة عريض
    g.globalAlpha = 0.9; for (let k = 0; k < 2; k++) { const a = anchors[Math.floor(r2() * anchors.length)], b = anchors[Math.floor(r2() * anchors.length)]; if (a && b) route([a[0], a[1]], [b[0], b[1]], 0.35); } g.globalAlpha = 1;
    // ثقوب عبور (vias)
    for (let i = 0; i < W * D * 0.12; i++) {
      const x = -W / 2 + 1 + r2() * (W - 2), z = -D / 2 + 1 + r2() * (D - 2);
      if (occupied.some((o) => !(x < o[0] - 0.2 || x > o[2] + 0.2 || z < o[1] - 0.2 || z > o[3] + 0.2))) continue;
      g.fillStyle = shade(def.color, 1.25); g.beginPath(); g.arc(X(x), Y(z), 0.2 * S, 0, 7); g.fill();
      g.fillStyle = '#0b0b0b'; g.beginPath(); g.arc(X(x), Y(z), 0.09 * S, 0, 7); g.fill();
    }
    // الوسائد
    const drawPads = (q, mirror) => {
      const sideP = q.p.side || 'top';
      g.save(); g.translate(X(q.p.x), Y(q.p.z)); if (mirror) g.scale(1, -1); g.rotate(-(q.p.rot || 0));
      if (sideP === side) for (const [x, z, w, d] of q.fp.pads || []) { g.fillStyle = padCol; g.fillRect((x - w / 2) * S, (z - d / 2) * S, w * S, d * S); }
      for (const [x, z] of q.fp.tht || []) {
        g.fillStyle = padCol; g.beginPath(); g.arc(x * S, z * S, 0.34 * S, 0, 7); g.fill();
        g.fillStyle = '#111'; g.beginPath(); g.arc(x * S, z * S, 0.17 * S, 0, 7); g.fill();
      }
      g.restore();
    };
    for (const q of placed) drawPads(q, side === 'bottom' && (q.p.side || 'top') === 'top');
    for (const q of headerParts) {
      if (q.h.castellated) {
        for (const p of q.h.pins) {
          g.fillStyle = padCol; g.fillRect(X(p.x) - 0.32 * S, Y(p.z) - 0.4 * S, 0.64 * S, 0.8 * S);
          const ez = p.z < 0 ? -D / 2 : D / 2; g.fillRect(X(p.x) - 0.32 * S, Math.min(Y(p.z), Y(ez)), 0.64 * S, Math.abs(Y(ez) - Y(p.z)));
          g.fillStyle = '#111'; g.beginPath(); g.arc(X(p.x), Y(p.z), 0.18 * S, 0, 7); g.fill();
          g.fillStyle = 'rgba(0,0,0,.55)'; g.beginPath(); g.arc(X(p.x), Y(ez), 0.28 * S, 0, 7); g.fill();
        }
      } else if (q.h.edge) {
        // أصابع الحافة تُرسم مع شكل المايكروبت
      } else if (!q.h.rings) drawPads({ p: q.p, fp: q.fp }, side === 'bottom');
    }
    if (def.shape === 'microbit') {
      // الحافة الذهبية
      g.fillStyle = '#d9b45e';
      for (let i = 0; i < 25; i++) { const x = -7.9 + i * (15.8 / 24); if ((def.headers[0].pins.some((p) => Math.abs(p.x - x) < 1.4))) continue; const y0 = Y(D / 2 - 1.5), y1 = Y(D / 2); g.fillRect(X(x) - 0.14 * S, Math.min(y0, y1), 0.28 * S, Math.abs(y1 - y0)); }
    }
    // الطباعة البيضاء
    g.fillStyle = def.silkColor; g.strokeStyle = def.silkColor; g.lineWidth = 0.08 * S;
    if (side === 'top') {
      for (const q of placed) {
        if (q.fp.region || (q.p.side || 'top') !== 'top' || q.p.kind === 'none') continue;
        g.save(); g.translate(X(q.p.x), Y(q.p.z)); g.rotate(-(q.p.rot || 0));
        const w = q.fp.w + 0.25, d = q.fp.d + 0.25;
        if (!['ledMatrix', 'logoTouch', 'pads'].includes(q.p.kind)) g.strokeRect((-w / 2) * S, (-d / 2) * S, w * S, d * S);
        if (q.fp.pin1) { g.beginPath(); g.arc((q.fp.pin1[0] - 0.55) * S, (q.fp.pin1[1] + 0.55) * S, 0.14 * S, 0, 7); g.fill(); }
        g.restore();
      }
      g.textAlign = 'center'; g.textBaseline = 'middle';
      for (const s of def.silk || []) { g.save(); g.translate(X(s.x), Y(s.z)); g.rotate(-(s.rot || 0)); g.font = `700 ${s.s * S}px "JetBrains Mono", "Thmanyah Sans", sans-serif`; g.fillText(s.t, 0, 0); g.restore(); }
    }
    // أسماء المنافذ قرب الهيدرات
    const labelSide = (def.id === 'pico' ? 'bottom' : 'top');
    if (side === labelSide && !['pi4', 'microbit'].includes(def.id)) {
      g.textAlign = 'center'; g.textBaseline = 'middle';
      for (const h of def.headers) for (const p of h.pins) {
        const inward = p.z < 0 ? 1 : -1; const t = p.name.replace('GPIO', '');
        const vertical = t.length > 3 || def.D < 12;
        g.save();
        const off = def.id === 'uno' || def.id === 'mega' ? (h.rows2 ? 0 : 1.05) : 1.2;
        if (h.rows2) { g.translate(X(p.x + (p.x > 18.5 ? 1.1 : -1.1)), Y(p.z)); g.font = `700 ${0.42 * S}px "JetBrains Mono", monospace`; g.fillText(t.replace('D', ''), 0, 0); g.restore(); continue; }
        g.translate(X(p.x), Y(p.z + inward * off * (vertical ? 1.15 : 1)));
        if (vertical) g.rotate(side === 'top' ? -Math.PI / 2 : Math.PI / 2);
        g.font = `700 ${(vertical ? 0.42 : 0.5) * S}px "JetBrains Mono", monospace`;
        g.fillText(t, 0, 0); g.restore();
      }
    }
    if (side === 'bottom') {
      g.textAlign = 'center'; g.font = `700 ${0.5 * S}px "JetBrains Mono", monospace`; g.fillStyle = def.silkColor;
      g.fillText(def.name.toUpperCase(), X(0), Y(def.D / 2 - 2.2));
      // باركود صغير
      const bx = X(-def.W / 4), by = Y(-def.D / 2 + 2.4);
      g.fillStyle = '#f1f1f1'; g.fillRect(bx - 1.5 * S, by - 0.35 * S, 3 * S, 0.7 * S); g.fillStyle = '#111';
      for (let i = 0; i < 30; i++) if (r2() < 0.55) g.fillRect(bx - 1.4 * S + i * 0.093 * S, by - 0.28 * S, 0.05 * S + r2() * 0.04 * S, 0.56 * S);
    }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 16;
    t.repeat.set(1 / W, 1 / D); t.offset.set(0.5, 0.5);
    const m = pbrMaps(c, { mask: def.color, pour, trace: tr, pad: padCol, silk: def.silkColor });
    const tex = (cv) => { const x = new THREE.CanvasTexture(cv); x.anisotropy = 8; x.repeat.copy(t.repeat); x.offset.copy(t.offset); return x; };
    t.userData.orm = tex(m.orm); t.userData.bump = tex(m.bump);
    return t;
  };

  const shape = boardShape(def);
  const edge = new THREE.MeshStandardMaterial({ color: shade(def.color, 0.75), roughness: 0.6 });
  const core = new THREE.ExtrudeGeometry(shape, { depth: T, bevelEnabled: false, curveSegments: 20 }); core.rotateX(-Math.PI / 2);
  const pcb = mesh(core, edge); group.add(pcb);
  const topTex = mk('top'), botTex = mk('bottom');
  const topG = new THREE.ShapeGeometry(shape, 20); topG.rotateX(-Math.PI / 2); topG.translate(0, T + 0.003, 0);
  const pbr = (tx, cc) => ({ map: tx, roughnessMap: tx.userData.orm, metalnessMap: tx.userData.orm, clearcoatMap: tx.userData.orm, roughness: 1, metalness: 1, bumpMap: tx.userData.bump, bumpScale: 1.2, clearcoat: cc, clearcoatRoughness: 0.3 });
  const topM = new THREE.MeshPhysicalMaterial(pbr(topTex, 0.45));
  const top = mesh(topG, topM); top.receiveShadow = true; group.add(top);
  // ShapeGeometry UV = (x, y) → v = y/D+0.5. للوجه السفلي نعكس
  const botG = new THREE.ShapeGeometry(shape, 20); botG.rotateX(-Math.PI / 2); botG.scale(1, -1, 1); botG.translate(0, -0.003, 0);
  const botM = new THREE.MeshPhysicalMaterial(pbr(botTex, 0.35));
  { const uv = botG.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setY(i, -uv.getY(i)); }
  group.add(mesh(botG, botM));
  [pcb, top].forEach((m) => (m.userData.part = 'pcb'));

  // —— نقاط اللحام (مخروط لامع) للقطع ذات الثقوب
  const jointGeo = new THREE.ConeGeometry(0.34, 0.42, 14); jointGeo.translate(0, 0.21, 0);
  const jm = PM.tin();
  const addJoints = (entry, list, onTop) => {
    if (!list.length) return;
    const im = new THREE.InstancedMesh(jointGeo, jm, list.length); im.castShadow = true;
    const M4 = new THREE.Matrix4(); const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(onTop ? 0 : Math.PI, 0, 0));
    list.forEach(([x, z], i) => {
      M4.compose(new THREE.Vector3(x, onTop ? T : 0, z), q, new THREE.Vector3(1, 1, 1)); im.setMatrixAt(i, M4);
    });
    group.add(im); entry.joints.push(im);
  };
  for (const [id, e] of parts) {
    const list = (e.fp.tht || []).map(([x, z]) => toBoard({ ...e.def, rot: e.def.header ? 0 : (e.def.rot || 0) + (e.def.rotY || 0), side: e.side }, x, z));
    if (!list.length) continue;
    const isDown = e.def.header && def.headers.find((h) => 'hdr:' + h.id === id)?.down;
    addJoints(e, list, !!isDown);
  }

  // —— الأضواء
  const leds = new Map();
  for (const [id, e] of parts) { const L = e.obj.userData?.led; if (L) leds.set(id, { ...L, on: !!e.def.on }); }
  let matrix = null; for (const [, e] of parts) if (e.obj.userData?.matrix) matrix = e.obj.userData.matrix;
  const setLed = (id, b) => { const L = leds.get(id); if (L) L.mat.emissiveIntensity = b * 2.6; };
  const setPower = (on) => { for (const [id, L] of leds) setLed(id, on && L.on ? 1 : 0); };
  const setMatrix = (arr) => { if (!matrix) return; matrix.forEach((m, i) => (m.emissiveIntensity = (arr?.[i] || 0) * 3)); };

  // مراكز التسميات
  group.updateMatrixWorld(true);
  for (const [, e] of parts) {
    const b = new THREE.Box3().setFromObject(e.holder);
    if (b.isEmpty()) b.setFromCenterAndSize(e.holder.position, new THREE.Vector3(1, 1, 1));
    e.box = b; e.center = b.getCenter(new THREE.Vector3());
    e.anchor = new THREE.Vector3(e.center.x, e.side === 'bottom' ? b.min.y : b.max.y, e.center.z);
  }

  return { group, parts, pins: pinList, pinPos, setLed, setPower, setMatrix, def, T };
}
