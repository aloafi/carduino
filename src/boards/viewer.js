// ومضة — عارض اللوحات: زوايا، تدوير، تسميات، «وين القطعة؟» و«ركّبها بنفسك»
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { buildBoard, T } from './build.js';
import { canvasTex } from '../models.js';

const ease = (k) => 1 - Math.pow(1 - k, 3);

export function makeRenderer(canvas) {
  const r = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  r.setPixelRatio(Math.min(devicePixelRatio, 2));
  r.outputColorSpace = THREE.SRGBColorSpace; r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.05;
  r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap;
  return r;
}
export function studioLights(scene, renderer, size = 60) {
  const pm = new THREE.PMREMGenerator(renderer);
  scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture; scene.environmentIntensity = 0.75;
  scene.add(new THREE.HemisphereLight(0xeef3ff, 0x3a3020, 0.5));
  const key = new THREE.DirectionalLight(0xfff4e2, 2.1); key.position.set(size * 0.5, size * 1.2, size * 0.7); key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048); Object.assign(key.shadow.camera, { left: -size, right: size, top: size, bottom: -size, near: 1, far: size * 4 }); key.shadow.bias = -0.0003; key.shadow.normalBias = 0.02;
  scene.add(key);
  const rim = new THREE.DirectionalLight(0xa9c6ff, 0.7); rim.position.set(-size, size * 0.4, -size * 0.8); scene.add(rim);
  const under = new THREE.DirectionalLight(0xffffff, 0.55); under.position.set(0, -size, size * 0.3); scene.add(under);
  return { key };
}

export class BoardViewer {
  constructor(canvas, overlay, wrap) {
    this.canvas = canvas; this.overlay = overlay; this.wrap = wrap;
    this.renderer = makeRenderer(canvas);
    this.scene = new THREE.Scene();
    this.lights = studioLights(this.scene, this.renderer, 40);
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(400, 400), new THREE.ShadowMaterial({ opacity: 0.18 }));
    ground.rotation.x = -Math.PI / 2; ground.position.y = -5.2; ground.receiveShadow = true; this.scene.add(ground); this.ground = ground;
    this.camera = new THREE.PerspectiveCamera(32, 1, 0.5, 800);
    this.controls = new OrbitControls(this.camera, canvas);
    Object.assign(this.controls, { enableDamping: true, dampingFactor: 0.08, autoRotateSpeed: 1.4, minDistance: 8, maxDistance: 200, enablePan: false });
    this.controls.touches = { ONE: THREE.TOUCH.ROTATE, TWO: THREE.TOUCH.DOLLY_ROTATE };
    // عجلة الماوس بدون Ctrl = تمرير الصفحة (مثل المواقع الحديثة)
    wrap.addEventListener('wheel', (e) => { if (!e.ctrlKey && !e.metaKey) { e.stopPropagation(); this.flashZoomHint(); } else e.preventDefault(); }, { capture: true, passive: false });
    this.listeners = {}; this.labels = []; this.showLabels = false; this.tween = null; this.mode = 'view';
    this.ray = new THREE.Raycaster(); this.ndc = new THREE.Vector2();
    this.hl = this.makeHighlight(); this.scene.add(this.hl);
    this.visible = true; this.t = 0;
    canvas.addEventListener('pointerdown', (e) => { this.down = { x: e.clientX, y: e.clientY, t: performance.now() }; });
    canvas.addEventListener('pointerup', (e) => { if (!this.down) return; const moved = Math.hypot(e.clientX - this.down.x, e.clientY - this.down.y); this.down = null; if (moved < 7) this.click(e); });
    canvas.addEventListener('pointermove', (e) => this.move(e));
    new ResizeObserver(() => this.resize()).observe(wrap);
    new IntersectionObserver((en) => { this.visible = en[0].isIntersecting; }).observe(wrap);
    this.controls.addEventListener('start', () => { this.tween = null; this.userTouched = true; });
    this.loop = this.loop.bind(this); requestAnimationFrame(this.loop);
  }
  on(ev, f) { (this.listeners[ev] ||= []).push(f); }
  emit(ev, ...a) { (this.listeners[ev] || []).forEach((f) => f(...a)); }
  flashZoomHint() { const h = this.wrap.querySelector('.zoom-hint'); if (!h) return; h.classList.add('show'); clearTimeout(this._zh); this._zh = setTimeout(() => h.classList.remove('show'), 1300); }

  makeHighlight() {
    const g = new THREE.Group(); g.visible = false;
    const m = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ color: 0xffd23f, transparent: true, opacity: 0.22, depthWrite: false }));
    const e = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(1, 1, 1)), new THREE.LineBasicMaterial({ color: 0xffb703 }));
    g.add(m, e); g.userData = { m, e }; g.renderOrder = 5;
    return g;
  }
  highlight(id, color = 0xffd23f) {
    if (!id) { this.hl.visible = false; this.hlId = null; return; }
    const e = this.board?.parts.get(id); if (!e) return;
    const b = new THREE.Box3().setFromObject(e.holder); if (b.isEmpty()) b.setFromCenterAndSize(e.center, new THREE.Vector3(2, 0.6, 2));
    const s = b.getSize(new THREE.Vector3()).addScalar(0.5); const c = b.getCenter(new THREE.Vector3());
    this.hl.position.copy(c); this.hl.scale.copy(s); this.hl.visible = true; this.hlId = id;
    this.hl.userData.m.material.color.set(color); this.hl.userData.e.material.color.set(color);
  }

  setBoard(def) {
    if (this.board) { this.scene.remove(this.board.group); this.board.group.traverse((o) => { o.geometry?.dispose?.(); }); }
    this.exitAssembly(true);
    this.def = def;
    this.board = buildBoard(def);
    this.scene.add(this.board.group);
    this.board.setPower(true);
    this.size = Math.max(def.W, def.D);
    this.ground.position.y = -4.5;
    this.highlight(null);
    this.buildLabels();
    this.view('34', true);
    this.emit('board', def);
  }
  viewPose(name) {
    const s = this.size; const d = s * 2.05 + 6;
    const P = { '34': [d * 0.55, d * 0.62, d * 0.72], top: [0, d * 1.12, 0.01], bottom: [0, -d * 1.1, 0.01], front: [0, d * 0.16, d * 1.05] }[name] || [d, d, d];
    const tgt = new THREE.Vector3(0, name === 'bottom' ? -0.4 : 0.6, 0);
    if (this.mode === 'assemble' && this.asmFrame && (name === '34' || name === 'front')) {
      const f = this.asmFrame; const span = Math.max(f.w * 0.85, f.z1 - f.z0);
      const dist = span * (this.camera.aspect < 1 ? 2.6 : 1.95) + 10;
      const cz = (f.z0 + f.z1) / 2; const cx = this.camera.aspect < 1 ? 0 : -f.w * 0.16;
      return { p: new THREE.Vector3(0.1, 0.9, 0.55).normalize().multiplyScalar(dist).add(new THREE.Vector3(cx, 0, cz)), t: new THREE.Vector3(cx, 0, cz) };
    }
    return { p: new THREE.Vector3(...P).add(new THREE.Vector3(0, 0, name === 'top' || name === 'bottom' ? 0 : 0)), t: tgt };
  }
  view(name, instant = false) {
    this.currentView = name;
    const { p, t } = this.viewPose(name);
    this.camera.up.set(0, 1, 0);
    if (name === 'top' || name === 'bottom') { p.z = name === 'top' ? 0.001 : -0.001; }
    if (instant) { this.camera.position.copy(p); this.controls.target.copy(t); this.controls.update(); return; }
    this.tween = { p0: this.camera.position.clone(), p1: p, t0: this.controls.target.clone(), t1: t, k: 0 };
  }
  focus(id) {
    const e = this.board?.parts.get(id); if (!e) return;
    const bottom = e.side === 'bottom';
    const dir = new THREE.Vector3(0.35, bottom ? -1 : 1, 0.75).normalize();
    const dist = Math.max(10, this.size * 0.95);
    this.tween = { p0: this.camera.position.clone(), p1: e.center.clone().add(dir.multiplyScalar(dist)), t0: this.controls.target.clone(), t1: e.center.clone(), k: 0 };
  }
  setRotate(on) { this.controls.autoRotate = on; }

  // —— التسميات
  buildLabels() {
    this.overlay.innerHTML = '';
    this.labels = [];
    for (const [id, e] of this.board.parts) {
      if (e.def.kind === 'pcb') continue;
      const el = document.createElement('button'); el.className = 'part-label'; el.textContent = e.def.name; el.dataset.id = id;
      el.onclick = () => { this.emit('pick', id, true); };
      this.overlay.appendChild(el);
      this.labels.push({ id, el, e });
    }
    this.overlay.classList.toggle('on', this.showLabels);
  }
  setLabels(on) { this.showLabels = on; this.overlay.classList.toggle('on', on); }
  updateLabels() {
    if (!this.showLabels || !this.labels.length) return;
    const r = this.canvas.getBoundingClientRect(); const v = new THREE.Vector3();
    const camUp = this.camera.position.y - this.controls.target.y;
    const placed = [];
    const check = (this._lf = (this._lf || 0) + 1) % 8 === 0;
    for (const L of this.labels) {
      const facing = L.e.side === 'bottom' ? camUp < 0 : camUp > -1;
      if (this.mode === 'assemble' && L.e.state && L.e.state !== 'done') { L.el.style.display = 'none'; continue; }
      v.copy(L.e.anchor).project(this.camera);
      if (!facing || v.z > 1) { L.el.style.display = 'none'; continue; }
      let x = (v.x * 0.5 + 0.5) * r.width, y = (-v.y * 0.5 + 0.5) * r.height;
      if (check) {
        // إخفاء المحجوب
        this.ray.setFromCamera(new THREE.Vector2(v.x, v.y), this.camera);
        const hit = this.ray.intersectObject(this.board.group, true).find((h) => h.object.visible && h.object.material?.opacity !== 0);
        const dist = this.camera.position.distanceTo(L.e.anchor);
        L.hidden = hit && hit.distance < dist - 1.2 && hit.object.userData.part !== L.id;
      }
      if (L.hidden) { L.el.style.display = 'none'; continue; }
      // تجنّب التداخل
      for (let k = 0; k < 6; k++) { const o = placed.find((p) => Math.abs(p[0] - x) < 70 && Math.abs(p[1] - y) < 20); if (!o) break; y = o[1] - 22; }
      placed.push([x, y]);
      L.el.style.display = '';
      L.el.style.transform = `translate(${x}px, ${y}px) translate(-50%, -120%)`;
    }
  }

  // —— الالتقاط
  pickAt(e, list) {
    const r = this.canvas.getBoundingClientRect();
    this.ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    this.ray.setFromCamera(this.ndc, this.camera);
    return this.ray.intersectObjects(list, true);
  }
  partAt(e) {
    const hits = this.pickAt(e, [this.board.group]);
    for (const h of hits) { if (!h.object.visible) continue; let o = h.object; while (o && o.userData.part === undefined) o = o.parent; const id = o?.userData.part; if (id && id !== 'pcb' && this.board.parts.has(id)) { if (this.board.parts.get(id).holder.visible === false) continue; return { id, point: h.point }; } if (id === 'pcb') return { id: 'pcb', point: h.point }; }
    return null;
  }
  click(e) {
    if (!this.board) return;
    if (this.mode === 'assemble') return this.asmClick(e);
    const hit = this.partAt(e);
    this.emit('pick', hit && hit.id !== 'pcb' ? hit.id : null, false, hit?.point);
  }
  move(e) {
    if (this.mode === 'assemble') return this.asmMove(e);
    if (!this.board || e.pointerType === 'touch') return;
    const now = performance.now(); if (now - (this._mv || 0) < 50) return; this._mv = now;
    const hit = this.partAt(e);
    const id = hit && hit.id !== 'pcb' ? hit.id : null;
    this.canvas.style.cursor = id ? 'pointer' : 'grab';
    if (id !== this.hoverId) { this.hoverId = id; this.emit('hover', id); }
  }

  // ———————————————————————————— التركيب
  startAssembly() {
    const B = this.board; if (!B) return;
    this.mode = 'assemble'; this.highlight(null);
    const list = [...B.parts.values()].filter((e) => e.def.asm);
    // الصينية أمام اللوحة
    const tray = (this.tray = new THREE.Group());
    const cols = Math.min(7, Math.max(4, Math.ceil(Math.sqrt(list.length * 2))));
    const cellW = Math.max(7.5, this.def.W / cols + 1.5), cellD = 7.5;
    const rows = Math.ceil(list.length / cols);
    const tw = cols * cellW + 2, td = rows * cellD + 2;
    this.trayZ = this.def.D / 2 + 4 + td / 2;
    this.asmFrame = { z0: -this.def.D / 2, z1: this.trayZ + td / 2, w: Math.max(tw, this.def.W) };
    const wood = new THREE.MeshStandardMaterial({ map: canvasTex(512, 256, (g, w, h) => { g.fillStyle = '#3a6ea5'; g.fillRect(0, 0, w, h); for (let i = 0; i < 60; i++) { g.fillStyle = `rgba(255,255,255,${Math.random() * 0.04})`; g.fillRect(Math.random() * w, Math.random() * h, 40 + Math.random() * 80, 2); } }), roughness: 0.75 });
    const base = new THREE.Mesh(new THREE.BoxGeometry(tw, 0.6, td), wood); base.position.set(0, -0.3 - 0.6, 0); base.receiveShadow = true; tray.add(base);
    const rim = new THREE.MeshStandardMaterial({ color: 0x2c5a8a, roughness: 0.6 });
    for (const [w, d, x, z] of [[tw, 0.5, 0, -td / 2], [tw, 0.5, 0, td / 2], [0.5, td, -tw / 2, 0], [0.5, td, tw / 2, 0]]) { const m = new THREE.Mesh(new THREE.BoxGeometry(w, 1.4, d), rim); m.position.set(x, -0.2, z); m.castShadow = true; tray.add(m); }
    tray.position.set(0, -T, this.trayZ);
    this.scene.add(tray);
    this.asm = { list, sel: null, mistakes: 0, hints: 0, start: performance.now(), done: 0 };
    const order = [...list].sort(() => Math.random() - 0.5);
    order.forEach((e, i) => {
      const c = i % cols, r = Math.floor(i / cols);
      const slot = new THREE.Vector3(-tw / 2 + 1 + cellW * (c + 0.5), 0.2, -td / 2 + 1 + cellD * (r + 0.5)).add(tray.position);
      e.slot = slot; e.state = 'tray';
      // اتجاه عشوائي للقطع القطبية (لازم يعدّلها المتدرب)
      e.asmRot = e.def.pol ? [0, 1, 2, 3][Math.floor(Math.random() * 4)] * (Math.PI / 2) : 0;
      e.holder.rotation.set(0, 0, 0);
      e.holder.position.copy(slot);
      e.holder.children[0].rotation.y = (e.def.header ? 0 : (e.def.rot || 0) + (e.def.rotY || 0)) + e.asmRot;
      if (e.side === 'bottom') { e.holder.rotation.x = 0; }
      e.joints.forEach((j) => (j.visible = false));
      // تصغير القطع الكبيرة لتناسب الخانة
      const b = new THREE.Box3().setFromObject(e.holder); const sz = b.getSize(new THREE.Vector3());
      const k = Math.min(1, (cellW - 1.4) / Math.max(sz.x, 0.01), (cellD - 1.4) / Math.max(sz.z, 0.01));
      e.holder.scale.setScalar(k); e.trayScale = k;
      // بعد التدوير والتصغير، ضعها على أرضية الصينية
      e.holder.updateMatrixWorld(true); const b2 = new THREE.Box3().setFromObject(e.holder); e.holder.position.y += slot.y - b2.min.y; e.holder.position.x += slot.x - (b2.min.x + b2.max.x) / 2; e.holder.position.z += slot.z - (b2.min.z + b2.max.z) / 2;
      e.slotPos = e.holder.position.clone();
    });
    this.board.setPower(false);
    this.view('34');
    this.emit('asm', this.asmState());
  }
  asmState() {
    const a = this.asm; if (!a) return null;
    const placed = a.list.filter((e) => e.state === 'placed' || e.state === 'done').length;
    const done = a.list.filter((e) => e.state === 'done').length;
    return { total: a.list.length, placed, done, mistakes: a.mistakes, sel: a.sel ? a.sel.def : null, time: (performance.now() - a.start) / 1000, needSolder: a.list.filter((e) => e.state === 'placed').map((e) => e.def.id) };
  }
  exitAssembly(silent) {
    if (this.mode !== 'assemble' || !this.board) { this.mode = 'view'; return; }
    for (const e of this.asm.list) this.resetPart(e);
    this.scene.remove(this.tray); this.tray = null; this.asm = null; this.mode = 'view';
    this.board.setPower(true);
    if (!silent) this.view('34');
  }
  resetPart(e) {
    e.holder.position.copy(e.home); e.holder.rotation.copy(e.homeRot); e.holder.scale.setScalar(1);
    e.holder.children[0].rotation.y = e.def.header ? 0 : (e.def.rot || 0) + (e.def.rotY || 0);
    e.joints.forEach((j) => { j.visible = true; j.count = j.instanceMatrix.count; });
    e.state = null; e.holder.visible = true;
  }
  rotateSelected() {
    const s = this.asm?.sel; if (!s) return this.emit('asmMsg', 'اختر قطعة من الصينية أولاً', 'info');
    if (s.def.header) return this.emit('asmMsg', 'الهيدر متماثل — ما يحتاج تدوير', 'info');
    s.asmRot = (s.asmRot + Math.PI / 2) % (Math.PI * 2);
    s.holder.children[0].rotation.y = (s.def.header ? 0 : (s.def.rot || 0) + (s.def.rotY || 0)) + s.asmRot;
    this.emit('asmMsg', 'دوّرتها 90°', 'info');
  }
  footprintAt(point, side) {
    // أقرب بصمة تحت المؤشر
    let best = null;
    for (const e of this.asm.list) {
      if (e.state === 'placed' || e.state === 'done') continue;
      if ((e.side || 'top') !== side) continue;
      const dx = point.x - e.home.x, dz = point.z - e.home.z;
      const r = e.def.header ? 0 : (e.def.rot || 0) + (e.def.rotY || 0);
      const c = Math.cos(r), s = Math.sin(r);
      const lx = Math.abs(dx * c - dz * s), lz = Math.abs(dx * s + dz * c);
      const w = Math.max(1.6, e.fp.w) / 2 + 0.4, d = Math.max(1.6, e.fp.d) / 2 + 0.4;
      if (lx <= w && lz <= d) { const sc = lx / w + lz / d; if (!best || sc < best.sc) best = { e, sc }; }
    }
    return best?.e || null;
  }
  boardPoint(e) {
    const skip = new Set((this.asm?.list || []).filter((x) => x.state === 'tray' || x.state === 'held' || x.state === 'placing').map((x) => x.def.id));
    const hits = this.pickAt(e, [this.board.group]).filter((h) => (h.object.userData.part === 'pcb' || this.board.parts.has(h.object.userData.part)) && !skip.has(h.object.userData.part));
    const h = hits.find((x) => x.object.visible);
    if (!h) return null;
    return { point: h.point, side: h.point.y < T / 2 ? 'bottom' : 'top' };
  }
  asmClick(e) {
    const a = this.asm;
    // نقر على قطعة في الصينية؟
    const trayHits = this.pickAt(e, a.list.filter((x) => x.state === 'tray').map((x) => x.holder));
    if (trayHits.length) {
      let o = trayHits[0].object; while (o && !a.list.some((x) => x.holder === o)) o = o.parent;
      const ent = a.list.find((x) => x.holder === o);
      if (ent) {
        if (a.sel && a.sel !== ent) this.dropToTray(a.sel);
        a.sel = ent; ent.state = 'held';
        ent.holder.scale.setScalar(1);
        this.emit('sfx', 'pop');
        if (ent.side === 'bottom' && this.currentView !== 'bottom') this.view('bottom');
        if (ent.side !== 'bottom' && this.currentView === 'bottom') this.view('34');
        this.emit('asm', this.asmState());
        return;
      }
    }
    // نقر على قطعة مركّبة تحتاج لحام؟
    const placedHits = this.pickAt(e, a.list.filter((x) => x.state === 'placed').map((x) => x.holder));
    if (placedHits.length && !a.sel) {
      let o = placedHits[0].object; while (o && !a.list.some((x) => x.holder === o)) o = o.parent;
      const ent = a.list.find((x) => x.holder === o); if (ent) return this.solderPart(ent);
    }
    if (!a.sel) {
      const bp = this.boardPoint(e);
      if (bp) { const fpE = this.footprintAt(bp.point, bp.side); if (fpE) { this.emit('asmMsg', `هذا مكان «${fpE.def.name}» — اختر القطعة من الصينية أولاً`, 'info'); this.flashFootprint(fpE, 0x4cc9f0); } }
      else this.emit('asmMsg', 'اختر قطعة من الصينية الزرقاء', 'info');
      return;
    }
    const bp = this.boardPoint(e);
    if (!bp) { this.emit('asmMsg', 'حطها على اللوحة فوق البصمة المطبوعة', 'info'); return; }
    const target = this.footprintAt(bp.point, bp.side);
    const sel = a.sel;
    if (!target) { this.emit('asmMsg', 'ما فيه بصمة هنا — دوّر على المستطيل المطبوع والوسائد الفضية', 'warn'); return; }
    const sameKind = (x, y) => x === y || (x.def.header && y.def.header && x.fp.tht.length === y.fp.tht.length && Math.abs(x.fp.w - y.fp.w) < 0.01) || (x.def.kind === y.def.kind && !x.def.header && JSON.stringify([x.fp.w, x.fp.d]) === JSON.stringify([y.fp.w, y.fp.d]) && x.def.label === y.def.label);
    if (!sameKind(target, sel)) {
      a.mistakes++; this.flashFootprint(target, 0xff5d5d); this.emit('sfx', 'err');
      this.emit('asmMsg', `غلط — هذا مكان «${target.def.name}». قارن شكل البصمة وعدد الوسائد بالقطعة اللي بيدك.`, 'warn');
      this.emit('asm', this.asmState()); return;
    }
    // الاتجاه
    const rot = ((sel.asmRot % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
    const ok = sel.def.header ? true : sel.def.pol ? rot < 0.01 || rot > Math.PI * 2 - 0.01 : Math.abs(Math.sin(rot)) < 0.01;
    if (!ok) {
      a.mistakes++; this.emit('sfx', 'err');
      this.emit('asmMsg', sel.def.pol ? 'المكان صح لكن الاتجاه غلط ↻ — طابق النقطة/الحز أو جهة الفتحة مع الطباعة على اللوحة، ودوّرها بزر «تدوير» أو حرف R.' : 'دوّرها 90° حتى تطابق اتجاه البصمة.', 'warn');
      this.emit('asm', this.asmState()); return;
    }
    // تبادل قطعتين متشابهتين
    if (target !== sel) { const tmp = { home: sel.home, homeRot: sel.homeRot, def: sel.def, center: sel.center, anchor: sel.anchor }; sel.home = target.home; sel.homeRot = target.homeRot; target.home = tmp.home; target.homeRot = tmp.homeRot; sel.center = target.center; sel.anchor = target.anchor; target.center = tmp.center; target.anchor = tmp.anchor; const j = sel.joints; sel.joints = target.joints; target.joints = j; }
    a.sel = null;
    sel.state = 'placing';
    const from = sel.holder.position.clone(); const fromRot = sel.holder.rotation.clone();
    sel.anim = { k: 0, from, to: sel.home.clone(), fromRot, toRot: sel.homeRot.clone(), done: () => { sel.state = 'placed'; sel.holder.children[0].rotation.y = sel.def.header ? 0 : (sel.def.rot || 0) + (sel.def.rotY || 0); this.emit('sfx', 'click'); this.emit('asmMsg', `✔ «${sel.def.name}» في مكانه — الحين انقر عليه حتى تلحمه 🔥`, 'good'); this.emit('asm', this.asmState()); } };
    this.emit('asm', this.asmState());
  }
  dropToTray(ent) {
    ent.state = 'tray'; ent.holder.position.copy(ent.slotPos); ent.holder.scale.setScalar(ent.trayScale); ent.holder.rotation.set(0, 0, 0);
  }
  solderPart(ent) {
    if (ent.state !== 'placed') return;
    ent.state = 'soldering';
    const js = ent.joints; const total = js.reduce((s, j) => s + j.instanceMatrix.count, 0);
    js.forEach((j) => { j.visible = true; j.count = 0; });
    const steps = Math.max(1, total); let i = 0;
    this.emit('sfx', 'sizzle');
    this.puff(ent.center);
    const tick = () => {
      if (ent.state !== 'soldering') return;
      i = Math.min(steps, i + Math.max(1, Math.ceil(steps / 14)));
      let left = i; for (const j of js) { const n = j.instanceMatrix.count; j.count = Math.min(n, left); left -= Math.min(n, left); }
      if (i >= steps) {
        ent.state = 'done'; this.emit('sfx', 'ding');
        this.emit('asmMsg', `🔥 تم لحام «${ent.def.name}»`, 'good');
        const st = this.asmState(); this.emit('asm', st);
        if (st.done === st.total) this.finishAssembly();
        return;
      }
      setTimeout(tick, 70);
    };
    tick();
  }
  solderAll() { for (const e of this.asm?.list || []) if (e.state === 'placed') this.solderPart(e); }
  finishAssembly() {
    this.board.setPower(true);
    this.scene.remove(this.tray); this.tray = null;
    const st = this.asmState();
    this.mode = 'view'; this.asm = null;
    for (const [, e] of this.board.parts) e.state = null;
    this.view('34');
    this.emit('asmDone', st);
  }
  hintAssembly() {
    const a = this.asm; if (!a) return;
    a.hints++;
    const ent = a.sel || a.list.find((x) => x.state === 'tray');
    if (!ent) { const p = a.list.find((x) => x.state === 'placed'); if (p) { this.emit('asmMsg', `باقي تلحم «${p.def.name}» — انقر عليه`, 'info'); this.flashFootprint(p, 0xffd23f); } return; }
    // ابحث عن بصمة فاضية من نفس النوع
    const tgt = a.list.find((x) => (x === ent || (x.def.kind === ent.def.kind && x.def.label === ent.def.label)) && x.state !== 'done' && x.state !== 'placed');
    this.flashFootprint(tgt || ent, 0xffd23f);
    this.emit('asmMsg', `«${ent.def.name}» مكانها اللي يومض بالأصفر${ent.def.pol ? ' — وانتبه للاتجاه' : ''}`, 'info');
  }
  flashFootprint(e, color) {
    const r = e.def.header ? 0 : (e.def.rot || 0) + (e.def.rotY || 0);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(Math.max(1.2, e.fp.w) + 0.4, Math.max(1.2, e.fp.d) + 0.4), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.7, depthWrite: false, side: THREE.DoubleSide }));
    m.rotation.x = -Math.PI / 2; m.rotation.z = r;
    m.position.set(e.home.x, e.side === 'bottom' ? -0.05 : T + 0.06, e.home.z); m.renderOrder = 4;
    this.scene.add(m); const t0 = performance.now();
    const f = () => { const k = (performance.now() - t0) / 1600; m.material.opacity = 0.7 * (0.5 + 0.5 * Math.cos(k * Math.PI * 6)) * (1 - k); if (k < 1) requestAnimationFrame(f); else { this.scene.remove(m); m.geometry.dispose(); m.material.dispose(); } };
    f();
  }
  puff(at) {
    const tex = this._smokeTex ||= canvasTex(64, 64, (g) => { const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(240,240,240,.8)'); gr.addColorStop(1, 'rgba(240,240,240,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); });
    for (let i = 0; i < 6; i++) {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, opacity: 0.6 }));
      s.position.copy(at).add(new THREE.Vector3((Math.random() - 0.5) * 1.5, 0.5, (Math.random() - 0.5) * 1.5)); s.scale.setScalar(1.5); this.scene.add(s);
      const t0 = performance.now(), vy = 0.6 + Math.random() * 0.6;
      const f = () => { const k = (performance.now() - t0) / 1400; s.position.y += vy * 0.06; s.scale.setScalar(1.5 + k * 4); s.material.opacity = 0.55 * (1 - k); if (k < 1) requestAnimationFrame(f); else { this.scene.remove(s); s.material.dispose(); } };
      f();
    }
  }
  asmMove(e) {
    const a = this.asm; if (!a?.sel || this.down) return;
    const bp = this.boardPoint(e);
    let p;
    if (bp) p = bp.point.clone();
    else {
      // إسقاط على مستوى اللوحة
      const r = this.canvas.getBoundingClientRect(); this.ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
      this.ray.setFromCamera(this.ndc, this.camera);
      const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -T); p = new THREE.Vector3(); if (!this.ray.ray.intersectPlane(plane, p)) return;
    }
    const s = a.sel; const bottom = s.side === 'bottom';
    s.holder.position.set(p.x, bottom ? -2.2 : T + 2.2, p.z);
    s.holder.rotation.set(bottom ? Math.PI : 0, 0, 0);
    const tgt = bp ? this.footprintAt(bp.point, bp.side) : null;
    if (tgt !== this._hov) { this._hov = tgt; if (tgt) this.flashFootprint(tgt, 0x3ddc97); }
  }

  // —— الحلقة
  resize() {
    const r = this.wrap.getBoundingClientRect(); if (!r.width) return;
    this.renderer.setSize(r.width, r.height, false);
    this.camera.aspect = r.width / r.height; this.camera.fov = r.width < 600 ? 40 : 32; this.camera.updateProjectionMatrix();
  }
  loop(now) {
    requestAnimationFrame(this.loop);
    if (!this.visible || document.hidden || this.paused) return;
    const dt = Math.min(0.05, (now - (this._last || now)) / 1000); this._last = now; this.t += dt;
    if (this.tween) {
      this.tween.k = Math.min(1, this.tween.k + dt / 0.9); const k = ease(this.tween.k);
      this.camera.position.lerpVectors(this.tween.p0, this.tween.p1, k); this.controls.target.lerpVectors(this.tween.t0, this.tween.t1, k);
      if (this.tween.k >= 1) this.tween = null;
    }
    if (this.asm) for (const e of this.asm.list) {
      if (e.anim) {
        e.anim.k = Math.min(1, e.anim.k + dt / 0.45); const k = ease(e.anim.k);
        e.holder.position.lerpVectors(e.anim.from, e.anim.to, k); e.holder.position.y += Math.sin(k * Math.PI) * 2.5 * (e.side === 'bottom' ? -1 : 1);
        e.holder.rotation.x = e.anim.fromRot.x + (e.anim.toRot.x - e.anim.fromRot.x) * k;
        if (e.anim.k >= 1) { const d = e.anim.done; e.anim = null; e.holder.position.copy(e.home); e.holder.rotation.copy(e.homeRot); d(); }
      }
      if (e.state === 'placed') { const p = 0.5 + 0.5 * Math.sin(this.t * 6); e.holder.position.y = e.home.y + (e.side === 'bottom' ? -1 : 1) * p * 0.12; }
    }
    if (this.hl.visible) this.hl.userData.m.material.opacity = 0.14 + 0.12 * (0.5 + 0.5 * Math.sin(this.t * 5));
    if (this.ledBlink) this.board?.setLed(this.ledBlink, Math.sin(this.t * 6) > 0 ? 1 : 0);
    this.controls.update();
    this.renderer.render(this.scene, this.camera);
    this.updateLabels();
  }
}
