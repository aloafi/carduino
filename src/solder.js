// ومضة — محطة تدريب اللحام
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { glowTexture, M, mat } from './models.js';

const ROOM = 25;
export const SOLDERS = {
  leaded: { name: 'قصدير بالرصاص 60/40', melt: 188, ideal: [320, 360] },
  leadfree: { name: 'خالٍ من الرصاص SAC305', melt: 217, ideal: [350, 380] },
};

export class SolderBench {
  constructor(app) {
    this.app = app;
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x14181f);
    this.camera = new THREE.PerspectiveCamera(40, 1, 0.1, 500);
    this.camera.position.set(0, 26, 22);
    this.setTemp = 340;
    this.solderType = 'leaded';
    this.tipTemp = ROOM;
    this.powered = true;
    this.oxid = 0;
    this.tinned = 0;
    this.feeding = false;
    this.touching = false;
    this.pointer = null;
    this.joints = [];
    this.smoke = [];
    this.stats = { boards: 0 };
    this.listeners = {};
    this.build();
    this.newBoard();
  }
  on(e, f) { (this.listeners[e] ||= []).push(f); }
  emit(e, ...a) { (this.listeners[e] || []).forEach((f) => f(...a)); }

  build() {
    const s = this.scene;
    s.add(new THREE.HemisphereLight(0xdfe8ff, 0x302820, 0.8));
    const key = new THREE.DirectionalLight(0xffffff, 2.2); key.position.set(10, 30, 14); key.castShadow = true;
    key.shadow.mapSize.set(2048, 2048); Object.assign(key.shadow.camera, { left: -25, right: 25, top: 25, bottom: -25 }); s.add(key);
    const rim = new THREE.DirectionalLight(0x88aaff, 0.8); rim.position.set(-20, 12, -20); s.add(rim);
    // سطح عمل مقاوم للحرارة
    const matTex = (() => {
      const c = document.createElement('canvas'); c.width = c.height = 1024; const g = c.getContext('2d');
      g.fillStyle = '#2a5f9e'; g.fillRect(0, 0, 1024, 1024);
      g.strokeStyle = 'rgba(255,255,255,0.12)'; g.lineWidth = 2; for (let i = 0; i < 1024; i += 32) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, 1024); g.stroke(); g.beginPath(); g.moveTo(0, i); g.lineTo(1024, i); g.stroke(); }
      g.fillStyle = 'rgba(255,255,255,0.25)'; g.font = 'bold 40px sans-serif'; g.fillText('SILICONE HEAT MAT  500°C', 40, 990);
      const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
    })();
    const mt = new THREE.Mesh(new THREE.BoxGeometry(70, 0.6, 46), new THREE.MeshStandardMaterial({ map: matTex, roughness: 0.85 }));
    mt.position.y = -0.3; mt.receiveShadow = true; s.add(mt);
    // اللوحة
    this.pcb = new THREE.Group(); s.add(this.pcb);
    const pcbTex = (() => {
      const c = document.createElement('canvas'); c.width = 1536; c.height = 896; const g = c.getContext('2d');
      g.fillStyle = '#1b6b3a'; g.fillRect(0, 0, 1536, 896);
      g.strokeStyle = '#2b8a4f'; g.lineWidth = 18; g.lineCap = 'round';
      const X = (x) => (x + 12) * 64, Z = (z) => (z + 7) * 64;
      const path = (pts) => { g.beginPath(); pts.forEach(([x, z], i) => (i ? g.lineTo(X(x), Z(z)) : g.moveTo(X(x), Z(z)))); g.stroke(); };
      path([[-8, -3], [-8, -5], [3, -5], [3, -3]]); path([[-3, -3], [-3, 0], [-6, 0], [-6, 3]]); path([[6, -3], [9, -3], [9, 3]]); path([[-1, 3], [-1, 5], [4, 5]]);
      g.fillStyle = '#e8f2e8'; g.font = 'bold 34px monospace';
      g.fillText('R1', X(-5.9), Z(-3.8)); g.fillText('D1', X(3.6), Z(-3.8)); g.fillText('J1', X(-7.5), Z(4.6));
      g.font = '26px monospace'; g.fillText('WAMDA TRAINER v1', X(5), Z(6.4));
      g.fillText('+', X(2.4), Z(-1.6));
      const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
    })();
    const side = new THREE.MeshStandardMaterial({ color: 0xc8b27a, roughness: 0.7 });
    const board = new THREE.Mesh(new THREE.BoxGeometry(24, 0.6, 14), [side, side, new THREE.MeshStandardMaterial({ map: pcbTex, roughness: 0.45 }), side, side, side]);
    board.position.y = 2.7; board.castShadow = true; board.receiveShadow = true; this.pcb.add(board);
    this.boardTop = 3.0;
    // حامل اللوحة (Helping hands)
    for (const x of [-13, 13]) {
      const clamp = new THREE.Mesh(new THREE.BoxGeometry(2, 3.4, 4), M.metal()); clamp.position.set(x, 1.7, 0); clamp.castShadow = true; s.add(clamp);
    }
    // الكاوية
    this.iron = new THREE.Group();
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.28, 2.4, 20), mat('tip', { color: 0xb8bcc4, metalness: 1, roughness: 0.25 }));
    tip.rotation.x = Math.PI; tip.position.y = 1.2; this.tipMesh = tip; this.iron.add(tip);
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 5, 20), M.metal()); shaft.position.y = 4.9; this.iron.add(shaft);
    const nut = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.62, 0.8, 20), mat('nut', { color: 0x8c9096, metalness: 1, roughness: 0.35 })); nut.position.y = 7.6; this.iron.add(nut);
    const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 0.75, 5.2, 24), mat('grip', { color: 0x2b6cff, roughness: 0.6 })); grip.position.y = 10.6; this.iron.add(grip);
    for (let i = 0; i < 6; i++) { const r = new THREE.Mesh(new THREE.TorusGeometry(0.88, 0.07, 6, 24), M.black()); r.rotation.x = Math.PI / 2; r.position.y = 8.8 + i * 0.7; this.iron.add(r); }
    const back = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.4, 2.4, 20), M.black()); back.position.y = 14.4; this.iron.add(back);
    const cable = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new THREE.Vector3(0, 15.4, 0), new THREE.Vector3(0, 19, 1), new THREE.Vector3(2, 24, 6), new THREE.Vector3(8, 26, 14)]), 30, 0.25, 8), M.black()); this.iron.add(cable);
    this.iron.traverse((o) => (o.castShadow = true));
    this.tipGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), color: 0xff6a20, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }));
    this.tipGlow.scale.setScalar(2.2); this.tipGlow.position.y = 0.3; this.iron.add(this.tipGlow);
    this.tipBlob = new THREE.Mesh(new THREE.SphereGeometry(0.3, 16, 12), mat('blob', { color: 0xdfe3e8, metalness: 1, roughness: 0.1 }));
    this.tipBlob.position.y = 0.15; this.tipBlob.visible = false; this.iron.add(this.tipBlob);
    this.iron.rotation.set(-0.5, 0, -0.55);
    s.add(this.iron);
    // سلك القصدير
    this.wireMat = mat('solderwire', { color: 0xc9ced6, metalness: 1, roughness: 0.3 });
    this.wire = new THREE.Mesh(new THREE.BufferGeometry(), this.wireMat); this.wire.castShadow = true; s.add(this.wire);
    const spool = new THREE.Mesh(new THREE.CylinderGeometry(3, 3, 2.6, 32), mat('spool', { color: 0xd23a2a, roughness: 0.5 })); spool.rotation.z = Math.PI / 2; spool.position.set(-26, 3, -10); spool.castShadow = true; s.add(spool);
    const core = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 2.2, 2.7, 32), this.wireMat); core.rotation.z = Math.PI / 2; core.position.copy(spool.position); s.add(core);
    // حامل الكاوية والإسفنجة
    const stand = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 2.2, 6, 24, 1, true), mat('coil', { color: 0x6f747a, metalness: 1, roughness: 0.4, side: THREE.DoubleSide })); stand.position.set(24, 4, 8); stand.rotation.z = 0.9; s.add(stand);
    const base = new THREE.Mesh(new RoundedBoxGeometry(10, 1.4, 8, 2, 0.3), M.blackPlastic()); base.position.set(24, 0.7, 10); base.castShadow = true; s.add(base);
    this.sponge = new THREE.Mesh(new RoundedBoxGeometry(5, 1.2, 4, 2, 0.3), mat('sponge', { color: 0xf2c94c, roughness: 0.95 })); this.sponge.position.set(23, 1.8, 11.5); s.add(this.sponge);
    // محطة اللحام (الشاشة)
    this.station = new THREE.Group();
    const st = new THREE.Mesh(new RoundedBoxGeometry(12, 7, 8, 3, 0.5), mat('station', { color: 0x23262d, roughness: 0.5 })); st.position.y = 3.5; st.castShadow = true; this.station.add(st);
    this.lcdCanvas = document.createElement('canvas'); this.lcdCanvas.width = 512; this.lcdCanvas.height = 256;
    this.lcdTex = new THREE.CanvasTexture(this.lcdCanvas); this.lcdTex.colorSpace = THREE.SRGBColorSpace;
    const lcd = new THREE.Mesh(new THREE.PlaneGeometry(8, 4), new THREE.MeshBasicMaterial({ map: this.lcdTex })); lcd.position.set(0, 4.2, 4.01); this.station.add(lcd);
    this.station.position.set(-24, 0, 10); this.station.rotation.y = 0.35; s.add(this.station);
    this.raycastPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -this.boardTop);
  }

  newBoard() {
    for (const j of this.joints) { this.pcb.remove(j.group); }
    this.joints = [];
    const pads = [
      { x: -8, z: -3, group: 'R1', label: 'R1-1' }, { x: -3, z: -3, group: 'R1', label: 'R1-2' },
      { x: 3, z: -3, group: 'D1', label: 'D1 +' }, { x: 6, z: -3, group: 'D1', label: 'D1 −' },
      { x: -6, z: 3, group: 'J1', label: 'J1-1' }, { x: -5, z: 3, group: 'J1', label: 'J1-2' }, { x: -4, z: 3, group: 'J1', label: 'J1-3' }, { x: -3, z: 3, group: 'J1', label: 'J1-4' },
      { x: -1, z: 3, group: 'C1', label: 'C1-1' }, { x: 9, z: 3, group: 'C1', label: 'C1-2' },
    ];
    pads.forEach((p, i) => {
      const g = new THREE.Group(); g.position.set(p.x, this.boardTop, p.z);
      const ring = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.46, 0.06, 28), new THREE.MeshStandardMaterial({ color: 0xd9a066, metalness: 1, roughness: 0.32 }));
      ring.position.y = 0.03; ring.receiveShadow = true; g.add(ring);
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 1.3, 10), M.metal()); leg.position.y = 0.65; leg.castShadow = true; g.add(leg);
      const blobMat = new THREE.MeshStandardMaterial({ color: 0xd4d9df, metalness: 1, roughness: 0.15, emissive: 0xff6a00, emissiveIntensity: 0 });
      const blob = new THREE.Mesh(new THREE.BufferGeometry(), blobMat); blob.castShadow = true; g.add(blob);
      const heat = new THREE.Mesh(new THREE.RingGeometry(0.5, 0.75, 28), new THREE.MeshBasicMaterial({ color: 0xff5a1f, transparent: true, opacity: 0, depthWrite: false }));
      heat.rotation.x = -Math.PI / 2; heat.position.y = 0.07; g.add(heat);
      this.pcb.add(g);
      this.joints.push({ ...p, i, group: g, ring, blob, blobMat, heat, groupName: p.group, temp: ROOM, solder: 0, cold: 0, flux: 0, burn: 0, contact: 0, bridged: false, lastVol: -1, everMelted: false, score: null, issues: [] });
    });
    this.tipBlob.visible = false; this.tinned = 0;
    this.stats.boards++;
    this.emit('update');
  }

  neighbors(j) { return this.joints.filter((k) => k !== j && Math.hypot(k.x - j.x, k.z - j.z) < 1.3); }

  setPointer(x, y) {
    const r = this.app.renderer.domElement.getBoundingClientRect();
    const v = new THREE.Vector2((x / r.width) * 2 - 1, -(y / r.height) * 2 + 1);
    const rc = new THREE.Raycaster(); rc.setFromCamera(v, this.camera);
    const p = new THREE.Vector3();
    if (rc.ray.intersectPlane(this.raycastPlane, p)) { p.x = THREE.MathUtils.clamp(p.x, -16, 16); p.z = THREE.MathUtils.clamp(p.z, -11, 11); this.pointer = p; }
  }
  nearest() {
    if (!this.pointer) return null;
    let best = null, bd = 0.85;
    for (const j of this.joints) { const d = Math.hypot(j.x - this.pointer.x, j.z - this.pointer.z); if (d < bd) { bd = d; best = j; } }
    return best;
  }
  highlight(i) {
    if (!this.hl) { this.hl = new THREE.Mesh(new THREE.TorusGeometry(0.85, 0.1, 8, 32), new THREE.MeshBasicMaterial({ color: 0x3ad6ff, transparent: true, opacity: 0.9 })); this.hl.rotation.x = Math.PI / 2; this.scene.add(this.hl); }
    const j = this.joints[i];
    this.hl.visible = !!j;
    if (j) this.hl.position.set(j.x, this.boardTop + 0.12, j.z);
  }
  clean() {
    this.cleanCount = (this.cleanCount || 0) + 1;
    this.oxid = Math.max(0, this.oxid - 0.85);
    if (this.tipTemp > 150) this.puff(this.iron.position.clone().add(new THREE.Vector3(0, 0.5, 0)), 6, 0xffffff);
    this.emit('toast', this.tipTemp > 150 ? 'تمّ تنظيف رأس الكاوية بالإسفنجة المبللة — صار لامع ✨' : 'نظّفت الرأس… لكنه بارد، التنظيف أفضل والكاوية ساخنة', 'info');
    this.emit('sound', 'sizzle');
  }
  pump() {
    const j = this.touching ? this.nearest() : null;
    if (!j) return this.emit('toast', 'ضع الكاوية على النقطة أولاً، ثم استخدم شفاط القصدير', 'warn');
    if (j.temp < SOLDERS[this.solderType].melt) return this.emit('toast', 'القصدير ما زال صلباً — سخّن النقطة حتى يذوب ثم اشفطه', 'warn');
    j.solder *= 0.12; j.cold *= 0.1; j.bridged = false; j.score = null; j.issues = [];
    for (const n of this.neighbors(j)) if (n.bridged) { n.bridged = false; }
    this.emit('sound', 'pump');
    this.emit('toast', `تمّ شفط القصدير من ${j.label} 🧹`, 'info');
  }

  update(dt) {
    const S = SOLDERS[this.solderType];
    // حرارة الرأس
    const target = this.powered ? this.setTemp : ROOM;
    const load = this.touching && this.nearest() ? 0.85 : 1;
    this.tipTemp += (target * load + ROOM * (1 - load) - this.tipTemp) * (1 - Math.exp(-dt * 0.9));
    if (this.tipTemp > 250 && !this.tinned) this.oxid = Math.min(1, this.oxid + dt * (this.tipTemp > 400 ? 0.03 : 0.012));
    this.tinned = Math.max(0, this.tinned - dt * 0.02);
    const eff = 1 - 0.75 * this.oxid;
    this.tipMesh.material.color.setHSL(0.6, 0.03, 0.72 - this.oxid * 0.45);
    // موضع الكاوية
    const j0 = this.nearest();
    if (this.pointer) {
      const tgt = this.pointer.clone();
      if (this.touching && j0) { tgt.x = j0.x + 0.38; tgt.z = j0.z + 0.2; tgt.y = this.boardTop + 0.12; }
      else tgt.y = this.boardTop + (this.touching ? 0.2 : 1.4);
      this.iron.position.lerp(tgt, 1 - Math.exp(-dt * 18));
    }
    this.tipGlow.material.opacity = Math.max(0, (this.tipTemp - 300) / 300) * 0.6;
    // مفاصل
    for (const j of this.joints) {
      const touched = this.touching && j === j0;
      const rate = touched ? 1.9 * eff * (j.solder > 0.2 || this.tinned > 0.2 ? 1.6 : 1) : 0;
      if (touched) {
        j.temp += (this.tipTemp - j.temp) * (1 - Math.exp(-dt * rate));
        j.contact += dt;
        for (const n of this.neighbors(j)) n.temp += (j.temp - n.temp) * dt * 0.08;
      } else {
        j.temp += (ROOM - j.temp) * (1 - Math.exp(-dt * 0.55));
        j.contact = Math.max(0, j.contact - dt * 2);
      }
      if (j.temp > 395) j.burn += dt * (j.temp - 380) / 40;
      if (j.contact > 7) j.burn += dt * 0.6;
      if (j.temp > S.melt && j.flux > 0) j.flux = Math.max(0, j.flux - dt * 0.12 * (j.temp > 380 ? 2.5 : 1));
      // التغذية بالقصدير
      if (this.feeding && touched) {
        const add = 0.55 * dt;
        if (j.temp >= S.melt + 25) { j.solder += add; j.flux = Math.min(1.5, j.flux + add * 1.2); j.everMelted = true; if (Math.random() < 0.18) this.puff(j.group.position.clone().add(new THREE.Vector3(0, 0.8, 0)), 1); }
        else if (this.tipTemp >= S.melt) { j.solder += add * 0.8; j.cold += add * 0.8; this.tinned = Math.min(1, this.tinned + add); if (Math.random() < 0.3) this.puff(this.iron.position.clone(), 1); }
        else if (!this._coldWarned) { this._coldWarned = true; this.emit('toast', 'القصدير ما يذوب — الكاوية باردة. ارفع الحرارة أو انتظر لين تسخن.', 'warn'); }
      } else if (this.feeding && !touched && this.tipTemp >= S.melt) {
        this.tinned = Math.min(1, this.tinned + dt * 0.8); this.tipBlob.visible = true;
        if (Math.random() < 0.3) this.puff(this.iron.position.clone(), 1);
      }
      // إعادة التسخين بدون فلكس → سطح باهت
      if (j.solder > 0.2 && j.temp > S.melt && j.flux <= 0 && touched) j.dull = Math.min(1, (j.dull || 0) + dt * 0.25);
      // تذويب نقطة باردة بحرارة كافية يحسنها إذا فيه فلكس
      if (j.cold > 0 && j.temp > S.melt + 30 && j.flux > 0.15) j.cold = Math.max(0, j.cold - dt * 0.6);
      // الجسور
      if (!j.bridged && j.solder > 1.8) for (const n of this.neighbors(j)) if (n.solder > 0.4 || j.solder > 2.3) { j.bridged = n.bridged = true; this.emit('toast', `⚠ جسر قصدير بين ${j.label} و ${n.label}! هذا قصر كهربائي. استخدم الشفاط أو اسحب القصدير بالكاوية النظيفة.`, 'danger'); }
      this.renderJoint(j, S);
    }
    if (!this.feeding && this.tinned < 0.05) this.tipBlob.visible = false;
    for (let i = this.smoke.length - 1; i >= 0; i--) {
      const s = this.smoke[i]; const u = s.userData; u.life -= dt; s.position.y += u.vy * dt; s.position.x += u.vx * dt; s.scale.multiplyScalar(1 + dt * 0.7); s.material.opacity = Math.max(0, u.life * 0.14);
      if (u.life <= 0) { this.scene.remove(s); s.material.dispose(); this.smoke.splice(i, 1); }
    }
    this.updateWire();
    this.drawLCD();
    if (this.hl?.visible) { const k = 0.5 + 0.5 * Math.sin(performance.now() / 180); this.hl.scale.setScalar(1 + k * 0.25); this.hl.material.opacity = 0.5 + k * 0.5; }
    this._t = (this._t || 0) + dt;
    if (this._t > 0.15) { this._t = 0; this.evaluateAll(); this.emit('update'); }
  }
  puff(pos, n = 1, color = 0xcfd6df) {
    for (let i = 0; i < n; i++) {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), color, transparent: true, opacity: 0.25, depthWrite: false }));
      s.position.copy(pos).add(new THREE.Vector3((Math.random() - 0.5) * 0.4, 0, (Math.random() - 0.5) * 0.4)); s.scale.setScalar(0.35 + Math.random() * 0.35);
      s.userData = { vy: 2 + Math.random() * 2, vx: (Math.random() - 0.3) * 0.8, life: 1.4 + Math.random() };
      this.scene.add(s); this.smoke.push(s);
    }
  }
  renderJoint(j, S) {
    const v = j.solder;
    const coldR = v > 0 ? j.cold / v : 0;
    const vq = Math.round(v * 20) / 20;
    if (vq !== j.lastVol || j._coldQ !== Math.round(coldR * 10)) {
      j.lastVol = vq; j._coldQ = Math.round(coldR * 10);
      j.blob.geometry.dispose();
      if (v < 0.03) j.blob.geometry = new THREE.BufferGeometry();
      else {
        const pts = [];
        const wet = 1 - Math.min(1, coldR * 1.4);
        const base = THREE.MathUtils.lerp(0.22, 0.46 + Math.min(0.25, (v - 1) * 0.12), wet) * Math.min(1.15, 0.55 + v * 0.45);
        const height = 0.25 + Math.min(1.25, v * 0.55);
        const N = 14;
        for (let i = 0; i <= N; i++) {
          const t = i / N;
          let r;
          if (wet > 0.5) r = 0.11 + (base - 0.11) * Math.pow(1 - t, 1.8 + (v > 1.5 ? -0.9 : 0)); // مخروط مقعر (بركان)
          else r = 0.11 + base * Math.sin(Math.PI * (0.15 + t * 0.85)) * 1.25; // كرة لا تبلل الوسادة
          if (v > 1.6) r *= 1 + (v - 1.6) * 0.35 * Math.sin(Math.PI * t);
          pts.push(new THREE.Vector2(Math.max(0.111, r), t * height + 0.04));
        }
        pts.push(new THREE.Vector2(0.111, height + 0.06));
        j.blob.geometry = new THREE.LatheGeometry(pts, 32);
      }
      if (j.bridged && !j.bridge) {
        const n = this.neighbors(j).find((k) => k.bridged);
        if (n && n.i > j.i) {
          const b = new THREE.Mesh(new THREE.CapsuleGeometry(0.28, Math.hypot(n.x - j.x, n.z - j.z) - 0.2, 6, 12), j.blobMat);
          b.rotation.z = Math.PI / 2; b.position.set((n.x - j.x) / 2, 0.25, (n.z - j.z) / 2); b.rotation.y = -Math.atan2(n.z - j.z, n.x - j.x);
          j.group.add(b); j.bridge = b;
        }
      }
      if (!j.bridged && j.bridge) { j.group.remove(j.bridge); j.bridge = null; }
    }
    const molten = j.temp > S.melt && v > 0.03;
    j.blobMat.roughness = molten ? 0.05 : Math.min(0.85, 0.12 + coldR * 0.75 + (j.dull || 0) * 0.35 + (j.burn > 2 ? 0.2 : 0));
    j.blobMat.color.setHSL(0.58, 0.04, molten ? 0.9 : 0.82 - coldR * 0.22 - (j.dull || 0) * 0.15);
    j.blobMat.emissiveIntensity = molten ? 0.05 : 0;
    j.heat.material.opacity = Math.max(0, Math.min(0.7, (j.temp - 80) / 300));
    j.ring.material.color.setHSL(0.08, 0.6 - Math.min(0.5, j.burn * 0.1), 0.62 - Math.min(0.45, j.burn * 0.08));
  }
  evaluate(j) {
    const S = SOLDERS[this.solderType];
    if (j.solder < 0.12) return { score: null, issues: [] };
    if (j.temp > S.melt) return { score: null, issues: ['ما زال ذائباً — لا تحرك القطعة حتى يبرد'], molten: true };
    let score = 100; const issues = [];
    const v = j.solder, coldR = j.cold / v;
    if (j.bridged) { score -= 55; issues.push('جسر قصدير مع النقطة المجاورة (قصر)'); }
    if (coldR > 0.35) { score -= 45; issues.push('لحام بارد: القصدير ما بلّل الوسادة — سخّن الوسادة والساق 1–2 ثانية قبل إدخال القصدير'); }
    else if (coldR > 0.12) { score -= 18; issues.push('ترطيب ضعيف جزئياً'); }
    if (v < 0.5) { score -= 40; issues.push('قصدير قليل جداً — الوصلة ضعيفة'); }
    else if (v < 0.75) { score -= 14; issues.push('القصدير أقل من المثالي'); }
    else if (v > 2.0) { score -= 32; issues.push('كتلة قصدير زائدة (Blob) — يخفي عيوب ويقرب الجسور'); }
    else if (v > 1.45) { score -= 14; issues.push('قصدير زائد قليلاً'); }
    if (j.burn > 3) { score -= 35; issues.push('حرارة زائدة: الوسادة احترقت أو انفصلت عن اللوحة'); }
    else if (j.burn > 1.2) { score -= 12; issues.push('تسخين طويل/حار — خطر على الوسادة والقطعة'); }
    if ((j.dull || 0) > 0.5) { score -= 10; issues.push('سطح باهت: احترق الفلكس من كثرة إعادة التسخين'); }
    return { score: Math.max(0, Math.round(score)), issues };
  }
  evaluateAll() { for (const j of this.joints) Object.assign(j, this.evaluate(j)); }
  summary() {
    const done = this.joints.filter((j) => j.score != null);
    return {
      solder: SOLDERS[this.solderType].name, setTemp: this.setTemp, tipTemp: Math.round(this.tipTemp), tipOxidation: Math.round(this.oxid * 100) + '%',
      joints: this.joints.map((j) => ({ pad: j.label, volume: +j.solder.toFixed(2), score: j.score, issues: j.issues, peakTemp: Math.round(j.temp) })),
      average: done.length ? Math.round(done.reduce((a, b) => a + b.score, 0) / done.length) : null, done: done.length, total: this.joints.length,
    };
  }
  updateWire() {
    const tipW = this.iron.localToWorld(new THREE.Vector3(0, 0.15, 0));
    const start = new THREE.Vector3(-24, 5, -9);
    const j = this.nearest();
    const end = this.feeding ? (this.touching && j ? new THREE.Vector3(j.x - 0.35, this.boardTop + 0.35, j.z - 0.1) : tipW.clone().add(new THREE.Vector3(-0.3, 0.1, 0))) : tipW.clone().add(new THREE.Vector3(-3.5, 2, -1.5));
    const mid = start.clone().lerp(end, 0.6); mid.y += 4;
    const curve = new THREE.QuadraticBezierCurve3(start, mid, end);
    this.wire.geometry.dispose();
    this.wire.geometry = new THREE.TubeGeometry(curve, 24, 0.09, 6, false);
  }
  drawLCD() {
    const c = this.lcdCanvas.getContext('2d');
    c.fillStyle = '#071a12'; c.fillRect(0, 0, 512, 256);
    c.fillStyle = this.tipTemp > this.setTemp - 10 ? '#3dff9a' : '#ffb84a';
    c.font = 'bold 120px monospace'; c.textAlign = 'center'; c.fillText(Math.round(this.tipTemp) + '°', 256, 140);
    c.font = 'bold 36px monospace'; c.fillStyle = '#7fd8ff'; c.fillText('SET ' + this.setTemp + '°C', 256, 210);
    this.lcdTex.needsUpdate = true;
  }
}
