// ومضة — فيزياء اللحام اليدوي لثقوب PCB المطلية (THT)
// نموذج حراري مجمّع (lumped): رأس الكاوية ← نقطة اللحام ← اللوحة، مع السبائك (solidus/liquidus)،
// الفلكس واستهلاكه، الترطيب، تعبئة الثقب، الجسور، والتقييم حسب IPC‑A‑610 الفئة 2.
// الوحدات: °C، ثانية، واط، جول، ملم، ملم³، ملغ.

export const ROOM = 25;

// ———————————————————————————— السبائك
export interface Alloy {
  id: string; name: string; short: string;
  solidus: number; liquidus: number; lead: boolean;
  tip: [number, number];          // حرارة الرأس الموصى بها
  finish: 'shiny' | 'satin';      // اللمعان الطبيعي بعد التجمد
  heat: number;                   // جول لكل ملم³ (تسخين من 25° + حرارة كامنة)
}
export const ALLOYS: Record<string, Alloy> = {
  sn63: { id: 'sn63', name: 'Sn63Pb37 — يوتكتيك بالرصاص', short: 'Sn63Pb37', solidus: 183, liquidus: 183, lead: true, tip: [315, 345], finish: 'shiny', heat: 0.55 },
  sn60: { id: 'sn60', name: 'Sn60Pb40 — بالرصاص', short: 'Sn60Pb40', solidus: 183, liquidus: 190, lead: true, tip: [320, 360], finish: 'shiny', heat: 0.56 },
  sac305: { id: 'sac305', name: 'SAC305 — خالٍ من الرصاص', short: 'SAC305', solidus: 217, liquidus: 220, lead: false, tip: [350, 380], finish: 'satin', heat: 0.76 },
  sncu: { id: 'sncu', name: 'Sn99.3Cu0.7 — خالٍ من الرصاص', short: 'Sn99.3Cu0.7', solidus: 227, liquidus: 227, lead: false, tip: [360, 390], finish: 'satin', heat: 0.78 },
};

// ———————————————————————————— رؤوس الكاوية (سلسلة T18، طول الجزء المكشوف 14.5mm)
export interface TipDef { id: string; name: string; shape: 'conical' | 'chisel' | 'bevel'; size: number; G: number }
export const TIPS: Record<string, TipDef> = {
  'T18-I': { id: 'T18-I', name: 'مخروطي دقيق I — R0.2', shape: 'conical', size: 0.4, G: 0.35 },
  'T18-B': { id: 'T18-B', name: 'مخروطي B — R0.5', shape: 'conical', size: 1.0, G: 0.55 },
  'T18-D16': { id: 'T18-D16', name: 'إزميل D16 — 1.6×0.5mm', shape: 'chisel', size: 1.6, G: 1.0 },
  'T18-D24': { id: 'T18-D24', name: 'إزميل D24 — 2.4mm', shape: 'chisel', size: 2.4, G: 1.3 },
  'T18-C2': { id: 'T18-C2', name: 'مشطوف C2 — Ø2mm', shape: 'bevel', size: 2.0, G: 1.22 },
};

/** أقطار سلك القصدير المتاحة (ملم) وسرعة التغذية اليدوية النموذجية */
export const WIRE_DIAMETERS = [0.5, 0.8, 1.0];
export const FEED_SPEED = 3; // ملم من السلك في الثانية
export const wireRate = (d: number) => (Math.PI * d * d) / 4 * FEED_SPEED; // ملم³/ث

// ———————————————————————————— الكاوية والمحطة (70W، عنصر سيراميك)
export class Iron {
  T = ROOM; set = 340; on = true; sleepEnabled = true; sleepAfter = 10;
  inHolder = true; idle = 0; tin = 0.8; oxid = 0; tip = 'T18-D16'; power = 0;
  readonly C = 3.0;     // السعة الحرارية للرأس+السخان (J/K)
  readonly Pmax = 65;   // قدرة السخان
  readonly kAir = 0.03; // فقد الحرارة للهواء (W/K)
  get sleeping() { return this.on && this.sleepEnabled && this.inHolder && this.idle > this.sleepAfter; }
  target() { return !this.on ? ROOM : this.sleeping ? Math.min(this.set, 200) : this.set; }
  /** ناقلية التلامس مع النقطة (W/K): تعتمد على شكل الرأس، الجسر الحراري (قصدير ذائب)، والأكسدة */
  contactG(bridge: boolean) { return 0.11 * TIPS[this.tip].G * (bridge ? 1 : 0.18) * (1 - 0.85 * this.oxid); }
  step(dt: number, Qout: number) {
    const tgt = this.target();
    // متحكم PID مبسّط: تغذية أمامية لتعويض الفقد + تناسبي + جزء من الحمل
    const P = Math.max(0, Math.min(this.Pmax, 4 * (tgt - this.T) + this.kAir * (tgt - ROOM) + 0.6 * Qout));
    this.power = tgt > ROOM ? P : 0;
    this.T += ((this.power - this.kAir * (this.T - ROOM) - Qout) / this.C) * dt;
    this.idle = this.inHolder ? this.idle + dt : 0;
    // الطبقة القصديرية تتبخر/تتأكسد، والرأس غير المقصدر يتأكسد بسرعة أكبر مع الحرارة
    if (this.T > 200) this.tin = Math.max(0, this.tin - dt * 0.004 * Math.exp((this.T - 300) / 60) * (this.inHolder ? 0.5 : 1));
    if (this.T > 250 && this.tin < 0.15) this.oxid = Math.min(1, this.oxid + dt * 0.018 * Math.exp((this.T - 300) / 70) * (1 - this.tin / 0.15));
  }
  /** تنظيف بالإسفنجة المبللة: صدمة حرارية + يزيل القصدير وجزءاً من الأكسدة */
  sponge(water: number): 'ok' | 'dry' | 'cold' {
    if (water < 0.2) { if (this.T > 200) this.oxid = Math.min(1, this.oxid + 0.05); return 'dry'; }
    if (this.T < 150) return 'cold';
    this.T -= 35 * water; this.tin = Math.max(0, this.tin - 0.7); this.oxid = Math.max(0, this.oxid - 0.35);
    return 'ok';
  }
  /** سلك النحاس/الصوف النحاسي: بدون صدمة حرارية ويزيل أكسدة أكثر */
  brass(): 'ok' | 'cold' {
    if (this.T < 150) return 'cold';
    this.tin = Math.min(this.tin, 0.25); this.oxid = Math.max(0, this.oxid - 0.6); return 'ok';
  }
  /** منشّط الرأس (Tip tinner): يعالج الرأس المتأكسد بشدة */
  tinner(): 'ok' | 'cold' {
    if (this.T < 250) return 'cold';
    this.oxid = Math.max(0, this.oxid - 0.9); this.tin = 1; return 'ok';
  }
}

// ———————————————————————————— مواصفات النقطة
export interface JointSpec {
  lead: number;   // قطر الرجل المكافئ (ملم)
  hole: number;   // قطر الثقب المطلي
  pad: number;    // قطر الوسادة
  board?: number; // سماكة اللوحة
  C: number;      // سعة حرارية (J/K)
  Gs: number;     // تسريب للوحة/النحاس (W/K)
  pitch: number;  // المسافة لأقرب نقطة مجاورة (ملم)
  comp?: { limit: number; fail: number } | null; // حدود ورقة البيانات للحرارة
}
export function volumes(s: JointSpec) {
  const t = s.board ?? 1.6;
  const barrel = (Math.PI / 4) * (s.hole * s.hole - s.lead * s.lead) * t;
  const ring = (Math.PI / 4) * (s.pad * s.pad - s.lead * s.lead);
  const source = ring * 0.85 * 0.42;   // مخروط مقعّر بارتفاع ~0.85mm
  const dest = ring * 0.35 * 0.38;     // فيليه صغير في جهة القطعة
  return { barrel, source, dest, ideal: barrel + source + dest };
}

export type Level = 'target' | 'acceptable' | 'indicator' | 'defect';
export interface Finding { code: string; level: Level; msg: string }

export class Joint {
  spec: JointSpec; V: ReturnType<typeof volumes>;
  T = ROOM; vol = 0; flux = 0; wet = 0; leadWet = 0; fill = 0; top = 0;
  padDmg = 0; char = 0; residue = 0; grain = 0; disturbed = false; spike = false; balled = 0;
  solid = true; everMolten = false; contact = 0; preheat = -1; feedOnTip = 0; reflowOk = 0; liquidFlux = 0;
  protrusion: number; trimmed = false; reworks = 0;
  _warnTip = false; _warnCold = false; _maxT = ROOM;
  constructor(spec: JointSpec, protrusion = 1.5) { this.spec = spec; this.V = volumes(spec); this.protrusion = protrusion; }
  get rel() { return this.vol / this.V.ideal; }
  liquidFrac(a: Alloy) { if (this.T >= a.liquidus) return 1; if (this.T <= a.solidus) return 0; return (this.T - a.solidus) / Math.max(0.1, a.liquidus - a.solidus); }
  molten(a: Alloy) { return this.vol > 0.02 && this.T >= a.liquidus; }
  pasty(a: Alloy) { return this.vol > 0.02 && this.T >= a.solidus - 2 && this.T <= a.liquidus + 3; }
  /** زاوية التماس التقريبية (درجات): أقل من 90° = ترطيب */
  angle() { return Math.round(18 + (1 - this.wet) * 110 + Math.max(0, this.rel - 1.4) * 18); }
}

export interface SimEvent { type: string; joint?: number; other?: number; msg?: string }
export interface Input {
  touch: number;        // فهرس النقطة الملامَسة بالكاوية (-1 لا شيء)
  aim: number;          // بُعد الرأس عن مركز النقطة (ملم): قريب = يلمس الوسادة والرجل معاً
  feed: boolean;        // تغذية سلك القصدير
  wick: boolean;        // فتيل الشفط تحت الرأس
}

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

export class SolderSim {
  iron = new Iron();
  alloy: Alloy = ALLOYS.sn60;
  wire = 0.8;
  joints: Joint[] = [];
  neighbors: number[][] = [];
  spacing: number[][] = [];
  bridges = new Set<string>();
  wickLoad = 0;            // ملم³ ممتصة في الجزء الحالي من الفتيل
  readonly wickCap = 3.2;  // سعة 10mm من فتيل 2.0mm
  fumes = 0; extractor = false; fumeRate = 0;
  compDamage: number[] = []; jointComp: number[] = [];
  private last: Input = { touch: -1, aim: 0, feed: false, wick: false };

  setJoints(list: { spec: JointSpec; x: number; z: number; protrusion?: number; comp?: number }[]) {
    this.joints = list.map((j) => new Joint(j.spec, j.protrusion));
    this.jointComp = list.map((j) => j.comp ?? -1);
    this.compDamage = [];
    this.neighbors = list.map(() => []); this.spacing = list.map(() => []);
    list.forEach((a, i) => list.forEach((b, k) => {
      if (i === k) return; const d = Math.hypot(a.x - b.x, a.z - b.z);
      if (d < 3.2) { this.neighbors[i].push(k); this.spacing[i][k] = d; }
    }));
    this.bridges.clear(); this.wickLoad = 0;
  }
  bridgeKey(a: number, b: number) { return a < b ? `${a}-${b}` : `${b}-${a}`; }
  isBridged(i: number) { for (const k of this.bridges) { const [a, b] = k.split('-').map(Number); if (a === i || b === i) return true; } return false; }
  bridgeThreshold(i: number, k: number) { const p = this.spacing[i][k] ?? 9; return 0.95 + 0.55 * (p / 2.54); }

  /** خطوة محاكاة (يُقسّم داخلياً لخطوات صغيرة لثبات الحل) */
  step(dt: number, inp: Input): SimEvent[] {
    const ev: SimEvent[] = [];
    const n = Math.max(1, Math.ceil(dt / (1 / 120)));
    const h = dt / n;
    for (let s = 0; s < n; s++) this.sub(h, inp, ev, s === 0);
    // رفع الكاوية عن نقطة ذائبة
    if (this.last.touch >= 0 && this.last.touch !== inp.touch) this.release(this.last.touch, ev);
    this.last = { ...inp };
    return ev;
  }

  private sub(dt: number, inp: Input, ev: SimEvent[], first: boolean) {
    const a = this.alloy, iron = this.iron;
    let Qout = 0; this.fumeRate = 0;
    for (let i = 0; i < this.joints.length; i++) {
      const j = this.joints[i];
      const touched = inp.touch === i;
      // ——— الحرارة
      let Qin = 0;
      if (touched) {
        const bridge = (iron.tin > 0.25 && iron.T >= a.liquidus) || j.molten(a) || j.feedOnTip > 0.05;
        const G = iron.contactG(bridge) * (inp.wick ? 0.72 : 1);
        Qin = G * (iron.T - j.T); Qout += Qin;
        j.contact += dt;
      } else j.contact = 0;
      const loss = j.spec.Gs * (j.T - ROOM) + 0.004 * (j.T - ROOM);
      // التوصيل للجيران عبر المسارات/الجسور
      let Qn = 0;
      for (const k of this.neighbors[i]) { const b = this.bridges.has(this.bridgeKey(i, k)) ? 0.06 : 0.004; Qn += b * (this.joints[k].T - j.T); }
      // تغذية القصدير
      let Qmelt = 0;
      if (touched && inp.feed && !inp.wick) {
        const rate = wireRate(this.wire) * dt;
        if (j.T >= a.liquidus + 8) {
          // يذوب على الوسادة مباشرة: الطريقة الصحيحة — فلكس السلك يدخل النقطة
          j.vol += rate + j.feedOnTip; j.feedOnTip = 0; j.flux += rate * 0.2; Qmelt = rate * a.heat / dt;
          if (j.preheat < 0) j.preheat = j.contact;
          if (!j.everMolten) ev.push({ type: 'melt', joint: i });
          j.everMolten = true;
        } else if (iron.T >= a.liquidus) {
          // يذوب على الرأس: الفلكس يحترق على الرأس ويوصل القصدير كرة بلا ترطيب
          j.feedOnTip += rate; iron.tin = Math.min(1, iron.tin + rate * 0.5);
          this.fumeRate += rate * 0.2 / dt * 0.6;
          if (j.feedOnTip > 0.25) { j.vol += j.feedOnTip; j.balled = Math.min(1, j.balled + j.feedOnTip * 0.6); j.feedOnTip = 0; }
          if (first && !j._warnTip) { j._warnTip = true; ev.push({ type: 'solderOnTip', joint: i }); }
        } else if (first && !j._warnCold) { j._warnCold = true; ev.push({ type: 'wireCold', joint: i }); }
      }
      j.T += ((Qin - loss + Qn - Qmelt) / j.spec.C) * dt;
      if (j.T > j._maxT) j._maxT = j.T;
      // ——— الفلكس: يتنشط فوق ~100° ويُستهلك أسرع مع الحرارة
      const fluxTotal = j.flux + j.liquidFlux;
      if (fluxTotal > 0 && j.T > 120) {
        const k = 0.8 * Math.exp((j.T - 300) / 45);
        const use = Math.min(fluxTotal, fluxTotal * k * dt + (j.liquidFlux > 0 && j.T > 150 ? 0.25 * dt : 0));
        const fromLiquid = Math.min(j.liquidFlux, use * (j.liquidFlux / fluxTotal));
        j.liquidFlux -= fromLiquid; j.flux = Math.max(0, j.flux - (use - fromLiquid));
        j.residue += use * 0.55;
        this.fumeRate += use / dt;
      }
      if (j.T > 390) j.char = Math.min(1, j.char + dt * (j.T - 390) / 70 * (j.residue > 0.02 ? 1 : 0.3));
      const active = j.flux + j.liquidFlux > 0.05;
      // ——— الترطيب وتعبئة الثقب
      if (j.molten(a)) {
        const tf = clamp((j.T - a.liquidus) / 35, 0, 1.4);
        const fx = active ? 1 : 0.06;
        const prev = j.wet;
        j.wet = Math.min(1, j.wet + dt * 2.2 * fx * tf * (1 - j.wet * 0.2));
        const leadHeat = inp.aim < 0.7 || j.wet > 0.5 ? 1 : 0.35;
        if (touched || j.T > a.liquidus + 10) j.leadWet = Math.min(1, j.leadWet + dt * 2.0 * fx * tf * leadHeat);
        if (j.wet > prev) j.balled = Math.max(0, j.balled - dt * 1.5 * fx * tf);
        const fillMax = clamp((j.vol - j.V.source * 0.35) / j.V.barrel, 0, 1);
        if (j.wet > 0.45) j.fill = Math.min(fillMax, j.fill + dt * 2.6 * j.wet * tf);
        else j.fill = Math.min(j.fill, fillMax);
        const topMax = clamp((j.vol - j.V.barrel - j.V.source * 0.6) / j.V.dest, 0, 1.3);
        if (j.fill > 0.95 && j.leadWet > 0.6) j.top = Math.min(topMax, j.top + dt * 2 * tf);
        // إعادة الصهر الجيدة تصلح الاهتزاز والنتوءات
        if (active && j.T > a.liquidus + 20) { j.reflowOk += dt; if (j.reflowOk > 0.35) { j.disturbed = false; j.spike = false; } } else j.reflowOk = 0;
        // نمو الطبقة بين المعدنية عند الحرارة الزائدة لفترة طويلة
        if (j.T > a.liquidus + 200) j.grain = Math.min(1, j.grain + dt * 0.25);
        j.solid = false;
      } else if (!j.solid && j.T < a.solidus) {
        j.solid = true; ev.push({ type: 'solid', joint: i });
      }
      // ——— الضرر الحراري: الوسادة والقطعة
      if (j.T > 260) { const before = j.padDmg; j.padDmg += dt * (j.T - 260) / 45; if (before < 6 && j.padDmg >= 6) ev.push({ type: 'padLift', joint: i }); }
      const c = this.jointComp[i];
      if (c >= 0 && j.spec.comp && j.T > j.spec.comp.limit) {
        const before = this.compDamage[c] || 0;
        this.compDamage[c] = before + dt * (j.T - j.spec.comp.limit) / 90;
        if (before < j.spec.comp.fail && this.compDamage[c] >= j.spec.comp.fail) ev.push({ type: 'compDamage', joint: i });
      }
    }
    // ——— الجسور: قصدير زائد يفيض للوسادة المجاورة / تنفصل بالتوتر السطحي مع فلكس
    for (let i = 0; i < this.joints.length; i++) {
      const j = this.joints[i]; if (!j.molten(a)) continue;
      const active = j.flux + j.liquidFlux > 0.05;
      for (const k of this.neighbors[i]) {
        const key = this.bridgeKey(i, k), thr = this.bridgeThreshold(i, k) * (active ? 1 : 0.82);
        const o = this.joints[k];
        if (!this.bridges.has(key) && j.rel > thr) {
          this.bridges.add(key); const spill = (j.rel - thr * 0.9) * j.V.ideal * 0.5; j.vol -= spill; o.vol += spill;
          ev.push({ type: 'bridge', joint: i, other: k });
        } else if (this.bridges.has(key) && o.molten(a) && active && j.rel < thr * 0.92 && o.rel < thr * 0.92) {
          this.bridges.delete(key); ev.push({ type: 'unbridge', joint: i, other: k });
        }
      }
    }
    // ——— فتيل الشفط
    if (inp.wick && inp.touch >= 0) {
      const j = this.joints[inp.touch];
      if (j.molten(a)) {
        const floor = j.fill * j.V.barrel * 0.85 + 0.03;
        const free = Math.max(0, this.wickCap - this.wickLoad);
        const take = Math.min(Math.max(0, j.vol - floor), 5 * dt * (free / this.wickCap), free);
        j.vol -= take; this.wickLoad += take;
        if (take > 0) { j.top = Math.min(j.top, clamp((j.vol - j.V.barrel) / j.V.dest, 0, 1.3)); for (const k of this.neighbors[inp.touch]) if (j.rel < 1.2) this.bridges.delete(this.bridgeKey(inp.touch, k)); }
        j.flux += 0.15 * dt; // الفتيل مشبّع بفلكس
      }
    }
    // ——— المحطة
    iron.step(dt, Qout);
    this.fumes += this.fumeRate * dt * (this.extractor ? 0.08 : 1);
  }

  private release(i: number, ev: SimEvent[]) {
    const j = this.joints[i];
    if (j.feedOnTip > 0) { j.vol += j.feedOnTip; j.balled = Math.min(1, j.balled + 0.4); j.feedOnTip = 0; }
    if (j.molten(this.alloy) && j.flux + j.liquidFlux < 0.04 && j.vol > j.V.ideal * 0.4) { j.spike = true; ev.push({ type: 'spike', joint: i }); }
  }

  // ———————————————————————————— أدوات
  applyFlux(i: number) { const j = this.joints[i]; j.liquidFlux = Math.min(1.2, j.liquidFlux + 0.5); return j.T > 150 ? 'sizzle' : 'ok'; }
  pump(i: number): 'ok' | 'partial' | 'solid' | 'empty' {
    const j = this.joints[i]; if (j.vol < 0.05) return 'empty';
    const lf = j.liquidFrac(this.alloy); if (lf <= 0) return 'solid';
    const keep = lf >= 1 ? 0.15 : 0.6;
    j.vol *= keep; j.fill *= lf >= 1 ? 0.15 : 0.6; j.top = 0; j.reworks++;
    for (const k of this.neighbors[i]) this.bridges.delete(this.bridgeKey(i, k));
    return lf >= 1 ? 'ok' : 'partial';
  }
  cutWick() { const was = this.wickLoad; this.wickLoad = 0; return was; }
  clean(i: number, dt: number) { const j = this.joints[i]; j.residue = Math.max(0, j.residue - dt * 0.5 * (1 - 0.75 * j.char)); if (j.residue < 0.01) j.char = Math.max(0, j.char - dt * 0.15); j.liquidFlux = Math.max(0, j.liquidFlux - dt * 0.6); }
  /** حركة ميكانيكية (قلب اللوحة، قص الرجل…) أثناء التجمد = لحام مهتز */
  disturb(only?: number) {
    const out: number[] = [];
    this.joints.forEach((j, i) => { if ((only == null || only === i) && j.pasty(this.alloy) && j.vol > j.V.ideal * 0.3) { j.disturbed = true; out.push(i); } });
    return out;
  }
  trim(i: number) { const j = this.joints[i]; if (j.trimmed) return 'done'; if (!j.solid || j.T >= this.alloy.solidus - 2) { this.disturb(i); } j.trimmed = true; j.protrusion = 0.9 + Math.random() * 0.6; return 'ok'; }

  // ———————————————————————————— التقييم (IPC‑A‑610، الفئة 2)
  evaluate(i: number): { score: number | null; grade: Level | null; items: Finding[]; molten?: boolean } {
    const j = this.joints[i], a = this.alloy;
    if (j.vol < 0.05 * j.V.ideal) return { score: null, grade: null, items: [] };
    if (j.T >= a.solidus) return { score: null, grade: null, items: [{ code: 'molten', level: 'indicator', msg: 'ما زالت ذائبة — لا تحرك اللوحة حتى تتجمد' }], molten: true };
    const it: Finding[] = [];
    const r = j.rel, ang = j.angle();
    if (this.isBridged(i)) it.push({ code: 'bridge', level: 'defect', msg: 'جسر قصدير مع النقطة المجاورة (Solder bridge) = قصر' });
    if (j.padDmg >= 6) it.push({ code: 'pad', level: 'defect', msg: 'الوسادة انفصلت عن اللوحة (Lifted pad) — تسخين طويل/متكرر' });
    else if (j.padDmg >= 3.5) it.push({ code: 'padStress', level: 'indicator', msg: 'إجهاد حراري على الوسادة — قلّل زمن التسخين (3–5 ثوانٍ كحد أقصى)' });
    if (j.wet < 0.55 || j.balled > 0.5) it.push({ code: 'nonwet', level: 'defect', msg: `عدم ترطيب (Non‑wetting/Cold): كرة فوق الوسادة بزاوية ~${ang}° — سخّن الوسادة والرجل قبل القصدير` });
    else if (j.wet < 0.8) it.push({ code: 'partwet', level: 'acceptable', msg: `ترطيب جزئي: زاوية ~${ang}° — الهدف أقل من 30°` });
    if (j.leadWet < 0.5 && j.wet >= 0.55) it.push({ code: 'leadnonwet', level: 'defect', msg: 'الرجل ما تبللت — ضع الرأس ليلمس الوسادة والرجل معاً' });
    if (r < 0.5) it.push({ code: 'insufficient', level: 'defect', msg: 'قصدير ناقص (Insufficient) — الوسادة ما تغطت' });
    else if (r < 0.78) it.push({ code: 'low', level: 'acceptable', msg: 'القصدير أقل من الهدف لكن مقبول' });
    else if (r > 2.1) it.push({ code: 'excess', level: 'defect', msg: 'قصدير زائد: شكل الرجل ما يبان (Lead not discernible)' });
    else if (r > 1.4) it.push({ code: 'convex', level: 'acceptable', msg: 'فيليه محدّب — مقبول لكن الهدف مقعّر' });
    const fillPct = Math.round(j.fill * 100);
    if (j.fill < 0.75) it.push({ code: 'fill', level: 'defect', msg: `تعبئة الثقب ${fillPct}% — أقل من 75% المطلوبة للفئة 2` });
    else if (j.fill < 0.97) it.push({ code: 'fillok', level: 'acceptable', msg: `تعبئة الثقب ${fillPct}% (مقبول ≥75%، الهدف 100%)` });
    if (j.spike) it.push({ code: 'spike', level: 'defect', msg: 'نتوء قصدير (Icicle/Projection) — الفلكس خلص قبل رفع الكاوية' });
    if (j.disturbed) it.push({ code: 'disturbed', level: 'defect', msg: 'لحام مهتز (Disturbed): تحرّك وهو يتجمد — خطوط وتشققات' });
    if (j.grain > 0.5) it.push({ code: 'overheat', level: 'indicator', msg: 'سطح خشن من الحرارة الزائدة (Overheated)' });
    if (j.char > 0.4) it.push({ code: 'char', level: 'indicator', msg: 'فلكس محروق (Charred) — الحرارة عالية أو التسخين طويل' });
    const c = this.jointComp[i];
    if (c >= 0 && j.spec.comp && (this.compDamage[c] || 0) >= j.spec.comp.fail) it.push({ code: 'comp', level: 'defect', msg: 'القطعة تضررت حرارياً — تجاوزت حد ورقة البيانات' });
    const rank: Record<Level, number> = { target: 0, acceptable: 1, indicator: 2, defect: 3 };
    const worst = it.reduce<Level>((w, f) => (rank[f.level] > rank[w] ? f.level : w), 'target');
    let score = 100;
    for (const f of it) score -= f.level === 'defect' ? 34 : f.level === 'indicator' ? 9 : 5;
    return { score: Math.max(0, score), grade: worst, items: it };
  }
}

