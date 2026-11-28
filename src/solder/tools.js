// ومضة — أدوات طاولة اللحام بمقاساتها الحقيقية (وحدة المشهد = 2.54mm)
// المراجع (أبعاد فقط، بدون علامات تجارية): محطة 70W بأبعاد 100×120×120mm، قلم كاوية طوله 217mm،
// رأس إزميل 1.6mm بطول 14.5mm، بكرة قصدير 0.8mm، فتيل 2.0mm، شفاط 195mm، قطّاعة 125mm.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { canvasTex, mat } from '../models.js';

export const MM = 1 / 2.54;
export const mm = (v) => v * MM;
const V2 = (r, y) => new THREE.Vector2(mm(r), mm(y));
const shadow = (g) => { g.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } }); return g; };
const lathe = (pts, m, seg = 40) => new THREE.Mesh(new THREE.LatheGeometry(pts.map(([r, y]) => V2(r, y)), seg), m);
const box = (w, h, d, m, r = 1) => new THREE.Mesh(new RoundedBoxGeometry(mm(w), mm(h), mm(d), 3, mm(Math.min(r, w / 2 - 0.01, h / 2 - 0.01, d / 2 - 0.01))), m);
const cyl = (r1, r2, h, m, seg = 32) => new THREE.Mesh(new THREE.CylinderGeometry(mm(r1), mm(r2), mm(h), seg), m);
const at = (o, x, y, z) => { o.position.set(mm(x), mm(y), mm(z)); return o; };

export const MAT = {
  steel: () => mat('t_steel', { color: 0xb9bec6, metalness: 1, roughness: 0.28 }),
  chrome: () => mat('t_chrome', { color: 0xe7eaee, metalness: 1, roughness: 0.12 }),
  ironTip: () => mat('t_tip', { color: 0xc8ccd2, metalness: 1, roughness: 0.22 }),
  plastic: (c, r = 0.45, key) => mat(key || 't_pl' + c.toString(16) + r, { color: c, roughness: r }),
  rubber: (c) => mat('t_rub' + c.toString(16), { color: c, roughness: 0.85 }),
  brass: () => mat('t_brass', { color: 0xc9a24a, metalness: 1, roughness: 0.42 }),
  copper: () => mat('t_cu', { color: 0xc8743f, metalness: 1, roughness: 0.32 }),
  alu: () => mat('t_alu', { color: 0xc4c9cf, metalness: 0.95, roughness: 0.35 }),
};

// ———————————————————————————— حصيرة السيليكون 450×300mm
export function makeMat() {
  const W = 450, D = 300;
  const tex = canvasTex(2048, 1366, (c, w, h) => {
    const s = w / W;
    c.fillStyle = '#3f6f8f'; c.fillRect(0, 0, w, h);
    // شبكة مليمترية كل 10mm وخطوط أقوى كل 50mm
    for (let x = 0; x <= W; x += 10) { c.strokeStyle = x % 50 ? 'rgba(255,255,255,0.09)' : 'rgba(255,255,255,0.2)'; c.lineWidth = x % 50 ? 1 : 2; c.beginPath(); c.moveTo(x * s, 0); c.lineTo(x * s, h); c.stroke(); }
    for (let y = 0; y <= D; y += 10) { c.strokeStyle = y % 50 ? 'rgba(255,255,255,0.09)' : 'rgba(255,255,255,0.2)'; c.lineWidth = y % 50 ? 1 : 2; c.beginPath(); c.moveTo(0, y * s); c.lineTo(w, y * s); c.stroke(); }
    // مسطرة على الحافة الأمامية
    c.fillStyle = 'rgba(255,255,255,0.85)'; c.font = `${4 * s}px monospace`; c.textAlign = 'center';
    for (let x = 0; x <= 400; x += 10) { const tall = x % 50 === 0; c.fillRect((25 + x) * s - 1, h - (tall ? 14 : 9) * s, 2, (tall ? 9 : 5) * s); if (tall) c.fillText(String(x / 10), (25 + x) * s, h - 16 * s); }
    c.fillText('cm', 440 * s, h - 9 * s);
    // دوائر للبراغي ومربعات للقطع
    for (let i = 0; i < 6; i++) { c.strokeStyle = 'rgba(255,255,255,0.28)'; c.lineWidth = 3; c.beginPath(); c.arc((395 + (i % 2) * 28) * s, (40 + Math.floor(i / 2) * 28) * s, 11 * s, 0, Math.PI * 2); c.stroke(); }
    c.fillStyle = 'rgba(255,255,255,0.5)'; c.font = `bold ${7 * s}px sans-serif`; c.textAlign = 'left';
    c.fillText('HEAT RESISTANT SILICONE • 500°C', 18 * s, 18 * s);
    c.font = `${5 * s}px sans-serif`; c.fillText('ESD SAFE • 10⁶–10⁹ Ω', 18 * s, 27 * s);
  });
  const m = new THREE.Mesh(new RoundedBoxGeometry(mm(W), mm(4), mm(D), 3, mm(1.5)), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.92 }));
  m.position.y = -mm(2); m.receiveShadow = true;
  return m;
}

// ———————————————————————————— قلم الكاوية (217mm مع الرأس)
/** الرأس عند الأصل والمحور على +Y. يعيد Group مع userData.tip (مادة الرأس) و setTip(id) */
export function makeIron() {
  const g = new THREE.Group();
  const tipM = new THREE.MeshStandardMaterial({ color: 0xc8ccd2, metalness: 1, roughness: 0.22 });
  const tipG = new THREE.Group(); g.add(tipG);
  // غلاف الرأس (nipple) من الفولاذ: 14.5→40mm
  g.add(lathe([[0, 14.5], [2.6, 14.5], [3.2, 22], [3.4, 38], [4.2, 39], [4.2, 41], [0, 41]], MAT.steel()));
  // الصامولة المحززة
  const nut = lathe([[0, 40], [5.2, 40], [5.6, 41], [5.6, 51], [5.0, 52.5], [0, 52.5]], MAT.chrome()); g.add(nut);
  for (let i = 0; i < 24; i++) { const k = new THREE.Mesh(new THREE.BoxGeometry(mm(0.5), mm(9), mm(0.5)), MAT.steel()); const a = (i / 24) * Math.PI * 2; k.position.set(Math.cos(a) * mm(5.6), mm(46), Math.sin(a) * mm(5.6)); k.rotation.y = -a; g.add(k); }
  // واقي الأصابع + المقبض المطاطي (ألوان ومضة)
  const grip = MAT.rubber(0x2f3a4a);
  g.add(lathe([[0, 52], [6.8, 52], [8.6, 55], [8.4, 58], [7.0, 61], [6.6, 66], [6.9, 100], [7.4, 128], [7.6, 134], [0, 134]], grip, 48));
  for (let i = 0; i < 9; i++) { const r = new THREE.Mesh(new THREE.TorusGeometry(mm(6.85 + i * 0.05), mm(0.45), 8, 40), MAT.rubber(0x1f2732)); r.rotation.x = Math.PI / 2; r.position.y = mm(70 + i * 6.5); g.add(r); }
  const band = lathe([[7.45, 134], [7.7, 134], [7.7, 140], [7.45, 140]], MAT.plastic(0xffc928, 0.4)); g.add(band);
  // المقبض الخلفي وواقي السلك
  g.add(lathe([[0, 139.5], [7.6, 139.5], [7.4, 176], [6.4, 192], [5.2, 200], [3.6, 210], [2.8, 217], [0, 217]], MAT.plastic(0x23272e, 0.5), 40));
  for (let i = 0; i < 5; i++) { const r = new THREE.Mesh(new THREE.TorusGeometry(mm(4.4 - i * 0.35), mm(0.35), 6, 24), MAT.plastic(0x15181c)); r.rotation.x = Math.PI / 2; r.position.y = mm(202 + i * 3); g.add(r); }
  // القصدير على الرأس
  const tinM = new THREE.MeshStandardMaterial({ color: 0xe8ebef, metalness: 1, roughness: 0.06 });
  const tinBlob = new THREE.Mesh(new THREE.SphereGeometry(mm(1.0), 20, 14), tinM); tinBlob.scale.set(1, 0.75, 1); tinBlob.position.y = mm(0.9); g.add(tinBlob);
  function setTip(id) {
    tipG.clear();
    // جسم الرأس المخروطي داخل الغلاف وحتى الطرف
    if (id === 'T18-B' || id === 'T18-I') {
      const r = id === 'T18-B' ? 0.5 : 0.2;
      tipG.add(lathe([[0, 0], [r, r * 0.4], [r * 1.2, 1.2], [1.2, 5], [2.2, 10], [2.6, 14.6], [0, 14.6]], tipM, 32));
    } else if (id === 'T18-C2') {
      const body = lathe([[0, 3.2], [1.0, 3.2], [1.05, 6], [2.2, 10.5], [2.6, 14.6], [0, 14.6]], tipM, 32); tipG.add(body);
      const bevel = cyl(1, 1, 3.4, tipM, 28); bevel.position.y = mm(1.7); tipG.add(bevel);
      const cut = new THREE.Mesh(new THREE.CircleGeometry(mm(1.42), 28), tipM); cut.scale.set(1, 0.7, 1); cut.rotation.x = -Math.PI / 2 + 0.78; cut.position.set(0, mm(1.2), mm(0)); tipG.add(cut);
    } else {
      const w = id === 'T18-D24' ? 2.4 : 1.6;
      const taper = lathe([[0, 4.5], [1.0, 4.5], [1.6, 8], [2.2, 11.5], [2.6, 14.6], [0, 14.6]], tipM, 32); tipG.add(taper);
      // الإزميل: يضيق من 2mm إلى سماكة 0.5mm عند الطرف
      const geo = new THREE.CylinderGeometry(1, 1, 1, 4, 6, false);
      const pos = geo.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        const y = pos.getY(i) + 0.5; // 0..1
        const ang = Math.atan2(pos.getZ(i), pos.getX(i));
        const thick = 0.25 + y * 0.85, wide = w / 2 + y * 0.35;
        pos.setX(i, Math.sign(Math.cos(ang)) * wide); pos.setZ(i, Math.sign(Math.sin(ang)) * thick); pos.setY(i, y * 4.8);
      }
      geo.computeVertexNormals(); geo.scale(MM, MM, MM);
      const ch = new THREE.Mesh(geo, tipM); tipG.add(ch);
    }
    tipG.traverse((o) => (o.castShadow = true));
  }
  setTip('T18-D16');
  g.userData = { tipM, tinM, tinBlob, setTip, length: mm(217), back: mm(217) };
  return shadow(g);
}

// ———————————————————————————— المحطة 100×120×120mm
export function makeStation() {
  const g = new THREE.Group();
  const body = MAT.plastic(0x2a2e35, 0.42, 't_stbody');
  const shell = box(100, 112, 120, body, 6); at(shell, 0, 60, 0); g.add(shell);
  const feet = MAT.rubber(0x111111);
  for (const [x, z] of [[-40, -48], [40, -48], [-40, 48], [40, 48]]) g.add(at(cyl(5, 5, 4, feet, 16), x, 2, z));
  // تهوية علوية
  for (let i = 0; i < 9; i++) g.add(at(box(70, 1.2, 3, MAT.plastic(0x16181c, 0.6), 0.5), 0, 116.2, -38 + i * 7));
  // الوجه الأمامي المائل قليلاً
  const face = new THREE.Group(); face.position.set(0, mm(60), mm(60.4)); g.add(face);
  const panel = box(92, 104, 2, MAT.plastic(0x1d2026, 0.35, 't_stface'), 1); face.add(panel);
  const accent = box(92, 6, 2.4, MAT.plastic(0xffc928, 0.4, 't_staccent'), 1); at(accent, 0, 50, 0.2); face.add(accent);
  // الشاشة
  const lcdC = document.createElement('canvas'); lcdC.width = 512; lcdC.height = 288;
  const lcdT = new THREE.CanvasTexture(lcdC); lcdT.colorSpace = THREE.SRGBColorSpace;
  const bez = box(64, 38, 3, MAT.plastic(0x0b0c0e, 0.2), 1.5); at(bez, 0, 20, 1); face.add(bez);
  const lcd = new THREE.Mesh(new THREE.PlaneGeometry(mm(58), mm(32.6)), new THREE.MeshStandardMaterial({ map: lcdT, emissive: 0xffffff, emissiveMap: lcdT, emissiveIntensity: 0.9, roughness: 0.15 }));
  lcd.position.set(0, mm(20), mm(2.6)); face.add(lcd);
  // الأزرار ▲ ▼ ومفتاح التشغيل
  const btnM = MAT.plastic(0x3a3f48, 0.4);
  const mkBtn = (x, y, label) => {
    const b = cyl(6, 6, 3, btnM, 24); b.rotation.x = Math.PI / 2; at(b, x, y, 2); face.add(b);
    const t = canvasTex(64, 64, (c) => { c.fillStyle = '#e8ecf2'; c.font = 'bold 44px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(label, 32, 34); });
    const p = new THREE.Mesh(new THREE.PlaneGeometry(mm(8), mm(8)), new THREE.MeshBasicMaterial({ map: t, transparent: true })); p.position.set(mm(x), mm(y), mm(3.6)); face.add(p);
    return b;
  };
  const up = mkBtn(-26, -12, '▲'), down = mkBtn(0, -12, '▼'), mode = mkBtn(26, -12, '*');
  const sw = box(14, 20, 6, MAT.plastic(0x8b1d1d, 0.5), 2); at(sw, 30, -36, 3); face.add(sw);
  // مقبس سلك الكاوية (5 أطراف)
  const sock = cyl(8, 8, 6, MAT.steel(), 32); sock.rotation.x = Math.PI / 2; at(sock, -22, -36, 3); face.add(sock);
  const sockIn = cyl(5.5, 5.5, 6.2, MAT.plastic(0x0d0e10), 24); sockIn.rotation.x = Math.PI / 2; at(sockIn, -22, -36, 3.2); face.add(sockIn);
  const label = canvasTex(512, 64, (c) => { c.fillStyle = '#9aa4b2'; c.font = 'bold 30px sans-serif'; c.textAlign = 'center'; c.fillText('WAMDA SD-70 • 70W • 50–480°C', 256, 44, 490); });
  const lab = new THREE.Mesh(new THREE.PlaneGeometry(mm(80), mm(10)), new THREE.MeshBasicMaterial({ map: label, transparent: true })); lab.position.set(0, mm(41), mm(1.3)); face.add(lab);
  const socketWorld = new THREE.Vector3(mm(-22), mm(60 - 36), mm(60.4 + 6));
  function draw({ T, set, on, sleeping, heating, alarm }) {
    const c = lcdC.getContext('2d');
    c.fillStyle = on ? '#0b1f17' : '#0a0c0b'; c.fillRect(0, 0, 512, 288);
    if (!on) { lcdT.needsUpdate = true; return; }
    c.fillStyle = alarm ? '#ff6b5a' : Math.abs(T - set) < 6 ? '#59ffb0' : '#ffb84a';
    c.font = 'bold 150px "JetBrains Mono", monospace'; c.textAlign = 'right'; c.fillText(String(Math.round(T)), 400, 170);
    c.font = 'bold 64px sans-serif'; c.fillText('°C', 500, 120);
    c.fillStyle = '#7fd8ff'; c.font = 'bold 40px "JetBrains Mono", monospace'; c.textAlign = 'left'; c.fillText(`SET ${set}`, 24, 260);
    if (sleeping) { c.fillStyle = '#c9a7ff'; c.fillText('SLEEP', 330, 260); }
    else if (heating) { c.fillStyle = '#ff7a59'; c.beginPath(); c.arc(470, 245, 14, 0, Math.PI * 2); c.fill(); }
    lcdT.needsUpdate = true;
  }
  draw({ T: 25, set: 340, on: true });
  g.userData = { draw, socketWorld, buttons: { up, down, mode, sw } };
  return shadow(g);
}

// ———————————————————————————— حامل الكاوية مع الإسفنجة والصوف النحاسي
export function makeHolder() {
  const g = new THREE.Group();
  const base = MAT.plastic(0x24272d, 0.5, 't_hbase');
  g.add(at(box(92, 22, 140, base, 6), 0, 11, 0));
  // حوض الإسفنجة (60×45mm)
  g.add(at(box(70, 4, 56, MAT.plastic(0x15171a, 0.6), 2), 0, 22, 32));
  const spongeM = new THREE.MeshStandardMaterial({ color: 0xe8c450, roughness: 0.95 });
  const spongeTex = canvasTex(256, 256, (c) => { c.fillStyle = '#888'; c.fillRect(0, 0, 256, 256); for (let i = 0; i < 1800; i++) { c.fillStyle = Math.random() < 0.5 ? '#555' : '#bbb'; const r = 1 + Math.random() * 3; c.beginPath(); c.arc(Math.random() * 256, Math.random() * 256, r, 0, Math.PI * 2); c.fill(); } }, false);
  spongeM.bumpMap = spongeTex; spongeM.bumpScale = 2.5;
  const sponge = box(60, 8, 45, spongeM, 2.5); at(sponge, 0, 27, 32); g.add(sponge);
  const slit = box(3, 2, 22, MAT.plastic(0x7a5a10, 0.9), 0.5); at(slit, 0, 31, 32); g.add(slit);
  // كوب الصوف النحاسي (Ø50mm)
  const cup = lathe([[0, 22], [24, 22], [25, 23], [25, 44], [23.5, 44], [23.5, 25], [0, 25]], MAT.plastic(0x2f333a, 0.4), 40); at(cup, 0, 0, -34); g.add(cup);
  const woolG = new THREE.Group(); at(woolG, 0, 30, -34); g.add(woolG);
  for (let i = 0; i < 36; i++) {
    const pts = []; const a0 = Math.random() * Math.PI * 2, r0 = Math.random() * 18;
    for (let k = 0; k < 14; k++) { const a = a0 + k * 0.7; pts.push(new THREE.Vector3(mm(Math.cos(a) * (r0 + Math.sin(k) * 3)), mm(Math.random() * 12 - 4), mm(Math.sin(a) * (r0 + Math.cos(k) * 3)))); }
    woolG.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 40, mm(0.25), 4), MAT.brass()));
  }
  // النابض الحلزوني المائل (الكاوية تدخل برأسها)
  const coilG = new THREE.Group(); g.add(coilG);
  const axis = new THREE.Vector3(-0.08, 0.6, 0.8).normalize();
  const origin = new THREE.Vector3(mm(10), mm(34), mm(-6));
  const L = 105;
  const pts = [];
  for (let t = 0; t <= 1; t += 1 / 420) {
    const r = 9 + t * 7.5; const a = t * Math.PI * 2 * 21;
    pts.push(new THREE.Vector3(Math.cos(a) * r, t * L, Math.sin(a) * r));
  }
  const coil = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => p.multiplyScalar(MM))), 900, mm(0.9), 5), MAT.steel());
  coilG.add(coil);
  coilG.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), axis); coilG.position.copy(origin);
  // دعامة ورأس الحامل
  const strut = cyl(3, 3, 40, MAT.steel(), 16); at(strut, 10, 32, -6); strut.rotation.x = 0.1; g.add(strut);
  const capRing = new THREE.Mesh(new THREE.TorusGeometry(mm(17), mm(2.2), 10, 36), MAT.plastic(0x2f333a, 0.4)); capRing.position.copy(origin.clone().addScaledVector(axis, mm(L))); capRing.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), axis); g.add(capRing);
  // مكان رسو الكاوية: الرأس داخل النابض، المقبض للخارج
  const dockPos = origin.clone().addScaledVector(axis, mm(8));
  g.userData = { sponge, spongeM, wool: woolG, dock: { pos: dockPos, dir: axis.clone() }, spongeTop: new THREE.Vector3(0, mm(31.5), mm(32)), woolTop: new THREE.Vector3(0, mm(40), mm(-34)) };
  return shadow(g);
}

// ———————————————————————————— بكرة القصدير على حامل (0.8mm، 100g)
export function makeSolderReel(diameter = 0.8) {
  const g = new THREE.Group();
  const stand = MAT.plastic(0x2b2f36, 0.5);
  g.add(at(box(80, 10, 60, stand, 3), 0, 5, 0));
  for (const x of [-22, 22]) g.add(at(box(6, 44, 14, stand, 2), x, 30, 0));
  const axle = cyl(3, 3, 52, MAT.steel(), 16); axle.rotation.z = Math.PI / 2; at(axle, 0, 46, 0); g.add(axle);
  const spool = new THREE.Group(); at(spool, 0, 46, 0); g.add(spool);
  const flangeM = MAT.plastic(0xd8432f, 0.45);
  const lbl = canvasTex(512, 512, (c) => { c.fillStyle = '#d8432f'; c.fillRect(0, 0, 512, 512); c.fillStyle = '#fff'; c.textAlign = 'center'; c.font = 'bold 54px sans-serif'; c.fillText('SOLDER WIRE', 256, 150); c.font = 'bold 86px sans-serif'; c.fillText('Sn60Pb40', 256, 262); c.font = 'bold 50px sans-serif'; c.fillText(`Ø ${diameter.toFixed(1)} mm`, 256, 340); c.font = '36px sans-serif'; c.fillText('ROSIN CORE 2.2%  •  100 g', 256, 410); });
  const lblM = new THREE.MeshStandardMaterial({ map: lbl, roughness: 0.5 });
  for (const x of [-15.5, 15.5]) {
    const f = cyl(25, 25, 2, [flangeM, x > 0 ? lblM : flangeM, flangeM], 48); f.rotation.z = Math.PI / 2; at(f, x, 0, 0); spool.add(f);
  }
  const wireM = new THREE.MeshStandardMaterial({ color: 0xc9ced6, metalness: 1, roughness: 0.32 });
  const wound = cyl(19, 19, 29, wireM, 48); wound.rotation.z = Math.PI / 2; spool.add(wound);
  // خطوط اللفّ
  const windTex = canvasTex(64, 512, (c) => { for (let y = 0; y < 512; y += 4) { c.fillStyle = y % 8 ? '#b9bec6' : '#dfe3e8'; c.fillRect(0, y, 64, 4); } });
  windTex.wrapS = windTex.wrapT = THREE.RepeatWrapping; windTex.repeat.set(1, 3); wireM.map = windTex;
  const nozzle = cyl(2.5, 2.5, 14, MAT.steel(), 12); nozzle.rotation.z = Math.PI / 2; at(nozzle, 34, 22, 18); g.add(nozzle);
  g.userData = { spool, outlet: new THREE.Vector3(mm(41), mm(22), mm(18)), wireM, top: new THREE.Vector3(0, mm(65), mm(19)) };
  return shadow(g);
}

// ———————————————————————————— قلم الفلكس (140×14mm)
export function makeFluxPen() {
  const g = new THREE.Group();
  const lbl = canvasTex(512, 128, (c) => { c.fillStyle = '#f4f1e6'; c.fillRect(0, 0, 512, 128); c.fillStyle = '#b8860b'; c.fillRect(0, 0, 512, 22); c.fillRect(0, 106, 512, 22); c.fillStyle = '#222'; c.font = 'bold 46px sans-serif'; c.textAlign = 'center'; c.fillText('FLUX PEN  RMA', 256, 78); });
  lbl.wrapS = THREE.RepeatWrapping;
  const bodyM = new THREE.MeshStandardMaterial({ map: lbl, roughness: 0.4 });
  const body = cyl(7, 7, 100, [bodyM, MAT.plastic(0xf4f1e6), MAT.plastic(0xf4f1e6)], 32); at(body, 0, 60, 0); g.add(body);
  g.add(at(lathe([[0, 0], [1.5, 0], [2, 3], [3.5, 7], [6.2, 10], [0, 10]], MAT.plastic(0xd9c79a, 0.6)), 0, 0, 0));
  const nib = cyl(0.9, 1.6, 4, MAT.plastic(0xe7d8a8, 0.9), 12); at(nib, 0, -1.5, 0); g.add(nib);
  g.add(at(cyl(7.2, 7.2, 30, MAT.plastic(0xb8860b, 0.45), 32), 0, 125, 0));
  g.userData = { nibOffset: 0 };
  return shadow(g);
}

// ———————————————————————————— قنينة كحول IPA بمضخة (Ø75×120mm) + فرشاة ESD
export function makeIPA() {
  const g = new THREE.Group();
  const bottleM = new THREE.MeshPhysicalMaterial({ color: 0xf2f6fa, roughness: 0.25, transmission: 0.35, thickness: 2, transparent: true, opacity: 0.92 });
  g.add(lathe([[0, 0], [36, 0], [37.5, 3], [37.5, 96], [33, 104], [14, 108], [14, 114], [0, 114]], bottleM, 48));
  const liquid = lathe([[0, 2], [35.5, 2], [35.5, 58], [0, 58]], new THREE.MeshPhysicalMaterial({ color: 0xdff1ff, roughness: 0.05, transmission: 0.6, transparent: true, opacity: 0.55 }), 40); g.add(liquid);
  const lbl = canvasTex(1024, 256, (c) => { c.fillStyle = '#fff'; c.fillRect(0, 0, 1024, 256); c.fillStyle = '#1565c0'; c.fillRect(0, 0, 1024, 60); c.fillStyle = '#fff'; c.font = 'bold 44px sans-serif'; c.textAlign = 'center'; c.fillText('ISOPROPYL ALCOHOL', 512, 46); c.fillStyle = '#1565c0'; c.font = 'bold 110px sans-serif'; c.fillText('IPA 99.9%', 512, 175); c.fillStyle = '#c62828'; c.font = 'bold 34px sans-serif'; c.fillText('🔥 FLAMMABLE • FLUX REMOVER', 512, 232); });
  const lblMesh = new THREE.Mesh(new THREE.CylinderGeometry(mm(37.7), mm(37.7), mm(48), 48, 1, true), new THREE.MeshStandardMaterial({ map: lbl, roughness: 0.5 })); at(lblMesh, 0, 50, 0); g.add(lblMesh);
  // طبق المضخة المعدني
  g.add(at(lathe([[0, 0], [22, 0], [24, 2], [23, 6], [20, 6], [19, 3], [0, 3]], MAT.alu(), 40), 0, 114, 0));
  g.add(at(cyl(14.5, 14.5, 8, MAT.plastic(0x1565c0, 0.4), 32), 0, 110, 0));
  g.userData = { top: new THREE.Vector3(0, mm(118), 0) };
  return shadow(g);
}
export function makeBrush() {
  const g = new THREE.Group();
  g.add(at(box(9, 6, 120, MAT.plastic(0x1b1d22, 0.5), 2.5), 0, 3, 50));
  g.add(at(box(14, 8, 16, MAT.alu(), 1.5), 0, 4, -14));
  const bristleM = MAT.plastic(0x1a1a1a, 0.8, 't_bristle');
  for (let i = 0; i < 70; i++) { const b = cyl(0.25, 0.25, 22, bristleM, 4); b.rotation.x = Math.PI / 2 + (Math.random() - 0.5) * 0.12; b.rotation.z = (Math.random() - 0.5) * 0.1; at(b, (Math.random() - 0.5) * 12, 2 + Math.random() * 5, -32); g.add(b); }
  const wet = new THREE.Mesh(new THREE.BoxGeometry(mm(12), mm(6), mm(20)), new THREE.MeshPhysicalMaterial({ color: 0xbfe3ff, roughness: 0.05, transparent: true, opacity: 0, transmission: 0.5 })); at(wet, 0, 5, -33); g.add(wet);
  g.userData = { tip: new THREE.Vector3(0, mm(4), mm(-43)), wet };
  return shadow(g);
}

// ———————————————————————————— فتيل شفط القصدير 2.0mm (بكرة Ø40mm)
export function makeWick() {
  const g = new THREE.Group();
  const lbl = canvasTex(256, 256, (c) => { c.fillStyle = '#0e7c55'; c.beginPath(); c.arc(128, 128, 128, 0, Math.PI * 2); c.fill(); c.fillStyle = '#fff'; c.textAlign = 'center'; c.font = 'bold 34px sans-serif'; c.fillText('DESOLDER', 128, 100); c.fillText('WICK', 128, 140); c.font = 'bold 30px sans-serif'; c.fillText('2.0mm × 1.5m', 128, 186); });
  const face = new THREE.MeshStandardMaterial({ map: lbl, roughness: 0.6 });
  const bob = cyl(20, 20, 10, [MAT.plastic(0x0e7c55, 0.5), face, face], 40); at(bob, 0, 5, 0); g.add(bob);
  // طرف الفتيل الخارج
  const braidTex = canvasTex(64, 256, (c) => { c.fillStyle = '#b8682f'; c.fillRect(0, 0, 64, 256); for (let y = 0; y < 256; y += 8) for (let x = 0; x < 64; x += 8) { c.fillStyle = (x + y) % 16 ? '#e09a5c' : '#8a4a1c'; c.fillRect(x, y, 6, 6); } }, true);
  braidTex.wrapS = braidTex.wrapT = THREE.RepeatWrapping;
  const braidM = new THREE.MeshStandardMaterial({ map: braidTex, metalness: 0.8, roughness: 0.45, color: 0xffffff });
  const tail = new THREE.Mesh(new THREE.BoxGeometry(mm(2), mm(0.6), mm(18)), braidM); at(tail, 0, 1, -28); g.add(tail);
  g.userData = { braidM, braidTex };
  return shadow(g);
}
/** شريط فتيل يمتد من يد المستخدم إلى النقطة */
export function makeWickStrip() {
  const tex = canvasTex(64, 512, (c) => { for (let y = 0; y < 512; y += 8) for (let x = 0; x < 64; x += 8) { c.fillStyle = (x + y) % 16 ? '#e2a066' : '#8c4b1d'; c.fillRect(x, y, 7, 7); } });
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  const m = new THREE.MeshStandardMaterial({ map: tex, metalness: 0.85, roughness: 0.4 });
  const strip = new THREE.Mesh(new THREE.BoxGeometry(mm(2), mm(0.55), mm(40)), m);
  const used = new THREE.Mesh(new THREE.BoxGeometry(mm(2.05), mm(0.6), mm(1)), new THREE.MeshStandardMaterial({ color: 0xd8dce2, metalness: 1, roughness: 0.15 }));
  const g = new THREE.Group(); strip.position.z = mm(20); g.add(strip); used.position.z = mm(0.5); g.add(used);
  g.userData = { used };
  return shadow(g);
}

// ———————————————————————————— شفاط القصدير (195×20mm)
export function makeSucker() {
  const g = new THREE.Group();
  g.add(lathe([[0, 0], [1.6, 0], [2.2, 2], [4.2, 14], [5.5, 20], [0, 20]], MAT.plastic(0xf6f6f2, 0.5), 28)); // فوهة PTFE
  g.add(at(lathe([[5.5, 0], [8.6, 3], [10, 8], [10, 120], [9.4, 124], [0, 124], [0, 0]], MAT.alu(), 40), 0, 20, 0));
  const grip = lathe([[10.1, 0], [10.6, 2], [10.6, 52], [10.1, 54]], MAT.rubber(0x1e5bb8), 40); at(grip, 0, 40, 0); g.add(grip);
  const btn = box(7, 5, 10, MAT.plastic(0xd32f2f, 0.4), 1.5); at(btn, 0, 112, 10.5); g.add(btn);
  const plunger = new THREE.Group(); at(plunger, 0, 144, 0); g.add(plunger);
  plunger.add(at(cyl(2, 2, 40, MAT.steel(), 12), 0, 10, 0));
  plunger.add(at(lathe([[0, 0], [7, 0], [8, 3], [8, 9], [6, 12], [0, 12]], MAT.plastic(0x1e5bb8, 0.4), 28), 0, 30, 0));
  g.userData = { plunger };
  return shadow(g);
}

// ———————————————————————————— قطّاعة مستوية (125mm)
export function makeCutters() {
  const g = new THREE.Group();
  const steel = MAT.steel();
  const jawGeo = new THREE.CylinderGeometry(mm(3.6), mm(0.4), mm(16), 3); jawGeo.scale(1, 1, 0.45);
  const jaws = new THREE.Group(); g.add(jaws);
  for (const s of [-1, 1]) {
    const jaw = new THREE.Mesh(jawGeo, steel); jaw.rotation.x = -Math.PI / 2; jaw.rotation.y = s * 0.12; jaw.position.set(s * mm(1.6), mm(3), mm(-9)); jaws.add(jaw);
    const hp = [new THREE.Vector3(s * 2, 3, 6), new THREE.Vector3(s * 5, 3, 30), new THREE.Vector3(s * 11, 3, 70), new THREE.Vector3(s * 15, 3, 104)].map((v) => v.multiplyScalar(MM));
    g.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(hp), 40, mm(4.2), 14), MAT.rubber(0xd8262e)));
    g.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new THREE.Vector3(s * 1.2, 3, -2), new THREE.Vector3(s * 2, 3, 8)].map((v) => v.multiplyScalar(MM))), 4, mm(2.6), 10), steel));
  }
  const pivot = cyl(4.5, 4.5, 7, MAT.chrome(), 24); at(pivot, 0, 3, 1); g.add(pivot);
  const spring = new THREE.Mesh(new THREE.TorusGeometry(mm(4), mm(0.7), 8, 24, Math.PI), steel); spring.rotation.x = Math.PI / 2; at(spring, 0, 3, 14); g.add(spring);
  return shadow(g);
}

// ———————————————————————————— ملقط (120mm)
export function makeTweezers() {
  const g = new THREE.Group();
  for (const s of [-1, 1]) { const b = box(1.2, 2, 118, MAT.steel(), 0.4); b.rotation.y = s * 0.035; at(b, s * 2.2, 1, 0); g.add(b); }
  g.add(at(box(6, 2.4, 12, MAT.steel(), 0.8), 0, 1.1, 54));
  return shadow(g);
}

// ———————————————————————————— شفاط الدخان بفلتر كربوني (190×230×120mm)
export function makeFumeExtractor() {
  const g = new THREE.Group();
  const body = MAT.plastic(0x30343b, 0.45, 't_fume');
  g.add(at(box(190, 230, 120, body, 10), 0, 120, 0));
  const filterTex = canvasTex(512, 512, (c) => { c.fillStyle = '#121416'; c.fillRect(0, 0, 512, 512); c.strokeStyle = '#2a2e33'; c.lineWidth = 6; for (let i = -512; i < 512; i += 22) { c.beginPath(); c.moveTo(i, 0); c.lineTo(i + 512, 512); c.stroke(); c.beginPath(); c.moveTo(i + 512, 0); c.lineTo(i, 512); c.stroke(); } });
  const grill = new THREE.Mesh(new THREE.PlaneGeometry(mm(160), mm(160)), new THREE.MeshStandardMaterial({ map: filterTex, roughness: 0.9 })); grill.position.set(0, mm(130), mm(60.5)); g.add(grill);
  const frame = new THREE.Mesh(new THREE.TorusGeometry(mm(78), mm(3), 8, 4), MAT.plastic(0x1f2227)); frame.rotation.z = Math.PI / 4; frame.scale.set(1.02, 1.02, 1); frame.position.set(0, mm(130), mm(61)); g.add(frame);
  const fan = new THREE.Group(); fan.position.set(0, mm(130), mm(58)); g.add(fan);
  for (let i = 0; i < 7; i++) { const blade = box(10, 60, 2, MAT.plastic(0x5a6068, 0.5), 1); blade.position.y = mm(30); const piv = new THREE.Group(); piv.rotation.z = (i / 7) * Math.PI * 2; blade.rotation.y = 0.4; piv.add(blade); fan.add(piv); }
  const sw = box(16, 10, 6, MAT.plastic(0x2e7d32, 0.4), 2); at(sw, 70, 20, 60); g.add(sw);
  const led = new THREE.Mesh(new THREE.SphereGeometry(mm(2.2), 12, 8), new THREE.MeshStandardMaterial({ color: 0x113311, emissive: 0x00ff66, emissiveIntensity: 0 })); at(led, 50, 20, 61); g.add(led);
  g.userData = { fan, led, intake: new THREE.Vector3(0, mm(130), mm(70)) };
  return shadow(g);
}

// ———————————————————————————— نظارة السلامة
export function makeGlasses() {
  const g = new THREE.Group();
  const lensM = new THREE.MeshPhysicalMaterial({ color: 0xeef6ff, roughness: 0.04, transmission: 0.9, transparent: true, opacity: 0.4, thickness: 1 });
  const frameM = MAT.plastic(0x1e88e5, 0.38, 't_glassframe');
  const lensShape = (k = 1) => { const sh = new THREE.Shape(); sh.moveTo(-75 * k, 0); sh.quadraticCurveTo(-75 * k, 34 * k, -40 * k, 38 * k); sh.lineTo(40 * k, 38 * k); sh.quadraticCurveTo(75 * k, 34 * k, 75 * k, 0); sh.quadraticCurveTo(70 * k, -16 * k, 40 * k, -16 * k); sh.lineTo(12 * k, -11 * k); sh.quadraticCurveTo(0, 2 * k, -12 * k, -11 * k); sh.lineTo(-40 * k, -16 * k); sh.quadraticCurveTo(-70 * k, -16 * k, -75 * k, 0); return sh; };
  const face = new THREE.Group(); face.rotation.x = -0.25; face.position.y = mm(18); g.add(face);
  const lens = new THREE.Mesh(new THREE.ExtrudeGeometry(lensShape(), { depth: 1.5, bevelEnabled: false }), lensM); lens.scale.setScalar(MM); face.add(lens);
  const outer = lensShape(1.06); outer.holes.push(lensShape(0.98));
  const frame = new THREE.Mesh(new THREE.ExtrudeGeometry(outer, { depth: 3, bevelEnabled: true, bevelSize: 0.6, bevelThickness: 0.6, bevelSegments: 2 }), frameM); frame.scale.setScalar(MM); frame.position.z = -mm(0.8); face.add(frame);
  // الذراعان مطويّتان خلف العدسة
  for (const s of [-1, 1]) { const arm = box(118, 4, 3, frameM, 1.2); arm.position.set(s * mm(16), mm(16 + s * 4), -mm(16)); arm.rotation.y = s * 0.06; face.add(arm); }
  return shadow(g);
}

// ———————————————————————————— حامل اللوحة (ملزمة PCB) — اللوحة على ارتفاع ~36mm
export function makePcbHolder(boardW, boardD, boardY) {
  const g = new THREE.Group();
  const base = MAT.plastic(0x1d2025, 0.5, 't_vise');
  const railM = MAT.alu();
  const span = boardW / MM + 34;
  for (const z of [-1, 1]) g.add(at(box(span + 30, 8, 16, base, 3), 0, 4, z * (boardD / MM / 2 + 6)));
  for (const x of [-1, 1]) {
    const col = box(12, boardY / MM - 4, 12, railM, 2); at(col, x * (span / 2), (boardY / MM) / 2, 0); g.add(col);
    const jaw = box(12, 10, boardD / MM + 22, MAT.plastic(0x2c3036, 0.38, 't_jaw'), 2.5); at(jaw, x * (boardW / MM / 2 + 5), boardY / MM, 0); g.add(jaw);
    const slot = box(4, 2.2, boardD / MM + 18, MAT.plastic(0x2a0d0d, 0.8), 0.8); at(slot, x * (boardW / MM / 2 + 0.5), boardY / MM, 0); g.add(slot);
    const knob = cyl(7, 7, 8, MAT.plastic(0xd32f2f, 0.4), 18); knob.rotation.z = Math.PI / 2; at(knob, x * (span / 2 + 10), boardY / MM, 0); g.add(knob);
  }
  for (const z of [-1, 1]) { const rod = cyl(3, 3, span, MAT.chrome(), 16); rod.rotation.z = Math.PI / 2; at(rod, 0, 10, z * (boardD / MM / 2 + 6)); g.add(rod); }
  return shadow(g);
}

/** سلك/كيبل مرن بين نقطتين بانحناء طبيعي */
export function cable(a, b, sag, r, m, seg = 40) {
  const mid = a.clone().lerp(b, 0.5); mid.y = Math.min(a.y, b.y) - sag;
  const c = new THREE.CatmullRomCurve3([a, a.clone().lerp(mid, 0.45).add(new THREE.Vector3(0, sag * 0.4, 0)), mid, b.clone().lerp(mid, 0.4), b], false, 'centripetal');
  return new THREE.TubeGeometry(c, seg, r, 8, false);
}
