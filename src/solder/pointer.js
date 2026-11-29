// ومضة — مؤشر اللحام المخصص
// حلقة ثلاثية الأبعاد ملتصقة بسطح اللوحة عند نقطة التفاعل الفعلية (تنجذب للهدف الصالح القريب)،
// تُرسم فوق كل شي (ما تختفي خلف المشهد)، ولونها يقول هل المكان صالح للأداة الحالية،
// وبطاقة صغيرة تتبع الماوس/الإصبع فيها الأداة والهدف وماذا سيحدث عند النقر.
import * as THREE from 'three';

const COL = { ok: 0x22c55e, warn: 0xf59e0b, bad: 0xef4444, idle: 0x94a3b8 };
const TOOL_NAME = { hand: 'اليد', iron: 'الكاوية', flux: 'الفلكس', wick: 'الفتيل', pump: 'الشفاط', cutter: 'القطّاعة', brush: 'الفرشاة', inspect: 'العدسة' };
const ACTION = { iron: 'المس ثم غذِّ القصدير', flux: 'انقر لوضع الفلكس', wick: 'اضغط بالفتيل والكاوية', pump: 'انقر لشفط القصدير', cutter: 'انقر لقص الرجل', brush: 'اسحب للتنظيف', inspect: 'انقر للفحص' };

export class SolderPointer {
  constructor(S) {
    this.S = S;
    const mk = (geo, op) => { const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: COL.idle, transparent: true, opacity: op, depthTest: false, depthWrite: false })); m.renderOrder = 999; m.rotation.x = -Math.PI / 2; return m; };
    this.g = new THREE.Group(); this.g.visible = false;
    this.ring = mk(new THREE.RingGeometry(0.62, 0.74, 48), 0.95);
    this.dot = mk(new THREE.CircleGeometry(0.09, 20), 1);
    this.halo = mk(new THREE.RingGeometry(0.74, 1.05, 48), 0.18);
    this.g.add(this.halo, this.ring, this.dot);
    S.scene.add(this.g);
    this.el = document.createElement('div'); this.el.id = 'shCursor'; this.el.className = 'hidden';
    document.getElementById('stage').appendChild(this.el);
    this.px = 0; this.py = 0; this.key = '';
  }
  move(x, y, touch = false) { this.px = x; this.py = y; this.touch = touch; }
  hide() { this.g.visible = false; this.el.classList.add('hidden'); }

  /** يحسب حالة المؤشر من حالة المحاكاة الفعلية (ليس رسوم مسبقة) */
  state() {
    const S = this.S; if (!S.pointer) return null;
    const t = S.tool;
    if (S.phase === 'insert' || t === 'hand') {
      const hit = S.partAtPointer?.();
      if (S.phase === 'insert' && t === 'hand') return hit ? { kind: 'ok', label: `${hit.ref} · وسادة ${hit.pad + 1}`, hint: 'انقر لتركيب الرجل هنا', at: S.pcb.localToWorld(new THREE.Vector3(S.parts[hit.ref].def.pads[hit.pad][0], 0.06, S.parts[hit.ref].def.pads[hit.pad][1])) } : { kind: 'idle', label: 'اختر وسادة', hint: 'قرّب من وسادة على اللوحة' };
      return { kind: 'idle', label: TOOL_NAME.hand, hint: 'اسحب لتدوير المنظر' };
    }
    if (!S.flipped) return { kind: 'bad', label: TOOL_NAME[t], hint: 'اقلب اللوحة أولاً — اللحام من الوجه الخلفي' };
    if (t === 'brush') return { kind: 'ok', label: TOOL_NAME.brush, hint: ACTION.brush };
    const j = S.nearest();
    if (!j) return { kind: 'idle', label: TOOL_NAME[t], hint: 'قرّب من نقطة لحام' };
    const w = S.jointWorld(j, 0.02);
    const s = j.sj;
    if (t === 'cutter') { const ok = s && s.rel > 0.5 && s.T < 150 && !s.trimmed; return { kind: ok ? 'ok' : s?.trimmed ? 'idle' : 'warn', label: j.label, hint: s?.trimmed ? 'مقصوصة' : ok ? ACTION.cutter : 'انتظر يتجمد اللحام أولاً', at: w }; }
    if (t === 'iron') {
      const T = Math.round(s ? s.T : 25);
      return { kind: 'ok', label: `${j.label} · ${T}°`, hint: S.touching ? (S.feeding ? 'يغذّي القصدير…' : 'سخّنت — غذِّ القصدير (Space)') : ACTION.iron, at: w };
    }
    return { kind: 'ok', label: j.label, hint: ACTION[t] || '', at: w };
  }

  update(t) {
    const st = this.state();
    if (!st) return this.hide();
    const S = this.S;
    // الحلقة على السطح: عند الهدف إن وجد وإلا عند نقطة الماوس على اللوحة
    const at = st.at || S.pointer.clone().add(new THREE.Vector3(0, 0.03, 0));
    this.g.position.copy(at); this.g.visible = true;
    // الوجه الحالي للوحة (مقلوبة أو لا): الحلقة دائماً موازية للسطح وتتبع الكاميرا في الحجم
    const dist = S.camera.position.distanceTo(at); const k = Math.max(0.55, Math.min(2.4, dist / 26));
    const snap = !!st.at; const pulse = snap ? 1 + Math.sin(t * 6) * 0.06 : 1;
    this.g.scale.setScalar(k * (snap ? 0.85 : 1) * pulse);
    const c = COL[st.kind]; for (const m of [this.ring, this.dot, this.halo]) m.material.color.setHex(c);
    this.halo.material.opacity = snap ? 0.28 : 0.12;
    // البطاقة: تتبع المؤشر الحقيقي، بإزاحة بسيطة حتى ما تغطي مكان العمل
    const key = st.kind + st.label + st.hint;
    if (key !== this.key) { this.key = key; this.el.dataset.kind = st.kind; this.el.innerHTML = `<b>${st.label}</b><small>${st.hint}</small>`; }
    // باللمس نرفع البطاقة فوق الإصبع
    this.el.style.transform = this.touch ? `translate(${this.px - 60}px, ${this.py - 86}px)` : `translate(${this.px + 22}px, ${this.py + 18}px)`;
    this.el.classList.remove('hidden');
  }
}
