import { describe, it, expect } from 'vitest';
import { SolderSim, Iron, ALLOYS, volumes, type JointSpec } from '../../src/solder/physics';

const RES: JointSpec = { lead: 0.6, hole: 1.0, pad: 1.8, C: 0.08, Gs: 0.025, pitch: 10.16, comp: null };
const LED: JointSpec = { lead: 0.56, hole: 0.9, pad: 1.8, C: 0.07, Gs: 0.022, pitch: 2.54, comp: { limit: 260, fail: 3.5 } };

function sim(specs: { spec: JointSpec; x: number; z: number; comp?: number }[] = [{ spec: RES, x: 0, z: 0 }]) {
  const s = new SolderSim();
  s.setJoints(specs);
  s.iron.T = 340; s.iron.set = 340; s.iron.inHolder = false;
  return s;
}
const run = (s: SolderSim, secs: number, inp: Partial<{ touch: number; aim: number; feed: boolean; wick: boolean }>) => {
  const ev: string[] = [];
  for (let t = 0; t < secs; t += 1 / 60) s.step(1 / 60, { touch: -1, aim: 0.3, feed: false, wick: false, ...inp }).forEach((e) => ev.push(e.type));
  return ev;
};
/** تقنية صحيحة: سخّن ← قصدير حتى الحجم المثالي ← انتظر ← ارفع ← برّد */
function goodJoint(s: SolderSim, i = 0) {
  run(s, 1.2, { touch: i });
  const j = s.joints[i];
  for (let t = 0; t < 4 && j.rel < 1.0; t += 1 / 60) s.step(1 / 60, { touch: i, aim: 0.3, feed: true, wick: false });
  run(s, 0.7, { touch: i });
  run(s, 6, {});
  return s.evaluate(i);
}

describe('محطة اللحام', () => {
  it('تسخن من 25° إلى 340° خلال 15–35 ثانية وتثبت', () => {
    const iron = new Iron(); iron.inHolder = false; let t = 0;
    while (iron.T < 335 && t < 60) { iron.step(0.05, 0); t += 0.05; }
    expect(t).toBeGreaterThan(12); expect(t).toBeLessThan(35);
    for (let k = 0; k < 400; k++) iron.step(0.05, 0);
    expect(Math.abs(iron.T - 340)).toBeLessThan(4);
  });
  it('وضع السكون في الحامل ينزل الحرارة إلى 200°', () => {
    const iron = new Iron(); iron.T = 340; iron.inHolder = true;
    for (let k = 0; k < 1600; k++) iron.step(0.05, 0);
    expect(iron.sleeping).toBe(true); expect(iron.T).toBeLessThan(215);
  });
  it('الإسفنجة المبللة تبرّد الرأس، والجافة ما تنظف', () => {
    const iron = new Iron(); iron.T = 340; iron.oxid = 0.5;
    expect(iron.sponge(1)).toBe('ok'); expect(iron.T).toBeLessThan(310); expect(iron.oxid).toBeLessThan(0.2);
    iron.oxid = 0.5; expect(iron.sponge(0)).toBe('dry'); expect(iron.oxid).toBeGreaterThan(0.5);
  });
});

describe('نقطة اللحام', () => {
  it('حجم الثقب والفيليه منطقي لرجل 0.6mm في ثقب 1.0mm ووسادة 1.8mm', () => {
    const v = volumes(RES);
    expect(v.barrel).toBeCloseTo(0.804, 2);
    expect(v.ideal).toBeGreaterThan(1.3); expect(v.ideal).toBeLessThan(2.2);
  });
  it('الرأس المقصدر يوصل النقطة لحرارة الصهر خلال 0.5–2 ثانية', () => {
    const s = sim(); let t = 0;
    while (s.joints[0].T < ALLOYS.sn60.liquidus + 8 && t < 5) { s.step(1 / 60, { touch: 0, aim: 0.3, feed: false, wick: false }); t += 1 / 60; }
    expect(t).toBeGreaterThan(0.4); expect(t).toBeLessThan(2);
  });
  it('التقنية الصحيحة = هدف IPC (ترطيب كامل، تعبئة ≥95%)', () => {
    const s = sim(); const r = goodJoint(s);
    expect(r.score).toBeGreaterThanOrEqual(90);
    expect(s.joints[0].fill).toBeGreaterThan(0.95);
    expect(s.joints[0].angle()).toBeLessThan(40);
    expect(r.items.filter((f) => f.level === 'defect')).toEqual([]);
  });
  it('القصدير على الرأس قبل تسخين النقطة = عدم ترطيب (لحام بارد)', () => {
    const s = sim(); s.iron.tin = 0; s.iron.T = 340;
    const ev = run(s, 0.9, { touch: 0, feed: true });
    expect(ev).toContain('solderOnTip');
    run(s, 0.05, {}); run(s, 6, {});
    const r = s.evaluate(0);
    expect(r.items.map((f) => f.code)).toContain('nonwet');
  });
  it('رأس متأكسد بالكامل ما يوصل الحرارة', () => {
    const s = sim(); s.iron.oxid = 1; s.iron.tin = 0;
    run(s, 4, { touch: 0 });
    expect(s.joints[0].T).toBeLessThan(ALLOYS.sn60.liquidus);
  });
  it('تسخين طويل بحرارة عالية يفصل الوسادة', () => {
    const s = sim(); s.iron.set = 400; s.iron.T = 400;
    goodJoint(s);
    const ev = run(s, 9, { touch: 0 }); run(s, 6, {});
    expect(ev).toContain('padLift');
    expect(s.evaluate(0).items.map((f) => f.code)).toContain('pad');
  });
  it('قصدير زائد على خطوة 2.54mm = جسر، والفتيل + فلكس يفصله', () => {
    const s = sim([{ spec: LED, x: 0, z: 0 }, { spec: LED, x: 2.54, z: 0 }]);
    run(s, 1.2, { touch: 0 });
    const ev = run(s, 3, { touch: 0, feed: true });
    expect(ev).toContain('bridge');
    expect(s.isBridged(0)).toBe(true);
    run(s, 2.5, { touch: 0, wick: true });
    s.applyFlux(0); s.applyFlux(1);
    run(s, 1.2, { touch: 1 }); run(s, 1.2, { touch: 0 });
    expect(s.isBridged(0)).toBe(false);
  });
  it('رفع الكاوية بعد نفاد الفلكس يترك نتوء، وإعادة الصهر بفلكس تصلحه', () => {
    const s = sim(); goodJoint(s);
    run(s, 5.5, { touch: 0 });
    const ev = run(s, 0.1, {});
    expect(ev).toContain('spike');
    run(s, 6, {}); expect(s.evaluate(0).items.map((f) => f.code)).toContain('spike');
    s.applyFlux(0); run(s, 1.0, { touch: 0 }); run(s, 6, {});
    expect(s.joints[0].spike).toBe(false);
  });
  it('تحريك اللوحة أثناء التجمد = لحام مهتز (Sn60Pb40 له مدى عجيني)', () => {
    const s = sim(); goodJoint(s);
    run(s, 0.8, { touch: 0 }); run(s, 0.05, {});
    const j = s.joints[0];
    let moved: number[] = [];
    for (let t = 0; t < 3 && !moved.length; t += 1 / 120) { s.step(1 / 120, { touch: -1, aim: 0, feed: false, wick: false }); if (j.T <= ALLOYS.sn60.liquidus) moved = s.disturb(); }
    expect(moved).toEqual([0]);
    run(s, 6, {});
    expect(s.evaluate(0).items.map((f) => f.code)).toContain('disturbed');
  });
  it('الشفاط يسحب ~85% من القصدير الذائب ولا يسحب الصلب', () => {
    const s = sim(); goodJoint(s);
    expect(s.pump(0)).toBe('solid');
    run(s, 1.0, { touch: 0 });
    const before = s.joints[0].vol;
    expect(s.pump(0)).toBe('ok');
    expect(s.joints[0].vol).toBeCloseTo(before * 0.15, 3);
  });
  it('الـLED يتضرر لو تجاوز حد 260° لفترة طويلة', () => {
    const s = sim([{ spec: LED, x: 0, z: 0, comp: 0 }]); s.iron.T = 380; s.iron.set = 380;
    goodJoint(s);
    const ev = run(s, 8, { touch: 0 });
    expect(ev).toContain('compDamage');
  });
  it('الدخان يُحسب، وشفاط الدخان يقلل التعرض', () => {
    const a = sim(); goodJoint(a); const b = sim(); b.extractor = true; goodJoint(b);
    expect(a.fumes).toBeGreaterThan(0); expect(b.fumes).toBeLessThan(a.fumes * 0.2);
  });
});
