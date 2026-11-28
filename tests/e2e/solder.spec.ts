import { test, expect, type Page } from '@playwright/test';
import { ready } from './helpers';

/** أدوات داخل الصفحة: نضع المؤشر على نقطة ونشغّل المحاكاة بخطوات زمنية حقيقية (مستقلة عن سرعة الرسم) */
async function bench(page: Page, project = 'practice') {
  await ready(page);
  await page.evaluate((id) => {
    const a = (window as any).__app; a.hideHome(); a.setMode('solder');
    const s = a.solder; s.loadProject(id); s.sim.iron.T = 340;
    const w = window as any;
    w.__at = (i: number) => { const j = s.joints[i]; const p = s.jointWorld(j); s.pointer = p.clone(); s.pointerLocal = s.pcb.worldToLocal(p.clone()); return j; };
    w.__pad = (x: number, z: number) => { const p = s.pcb.localToWorld(new (s.pcb.position.constructor)(x, 0.32, z)); s.pointer = p; s.pointerLocal = s.pcb.worldToLocal(p.clone()); };
    w.__step = (sec: number) => { for (let t = 0; t < sec; t += 1 / 60) s.update(1 / 60); };
    w.__solder = (i: number) => { w.__at(i); s.setTool('iron'); s.touching = true; w.__step(1.2); s.feeding = true; let t = 0; while (s.joints[i].sj.rel < 1 && t < 4) { s.update(1 / 60); t += 1 / 60; } s.feeding = false; w.__step(0.6); s.touching = false; w.__step(0.1); };
  }, project);
}

test('اللحام: التقنية الصحيحة = هدف IPC، والقصدير على الرأس = لحام بارد', async ({ page }) => {
  await bench(page);
  const r = await page.evaluate(() => {
    const w = window as any, s = w.__app.solder;
    w.__solder(0);
    w.__at(1); s.setTool('iron'); s.sim.iron.tin = 0; s.touching = true; s.feeding = true; w.__step(0.8); s.feeding = false; s.touching = false; w.__step(5);
    return s.joints.slice(0, 2).map((j: any) => ({ score: j.score, grade: j.grade, codes: j.items.map((f: any) => f.code) }));
  });
  expect(r[0].grade).toBe('target');
  expect(r[0].score).toBe(100);
  expect(r[1].codes).toContain('nonwet');
});

test('اللحام: مشروع الزر والـLED كاملاً — تركيب، لحام، قص، تنظيف، اختبار', async ({ page }) => {
  await bench(page, 'push-led');
  const out = await page.evaluate(() => {
    const w = window as any, s = w.__app.solder;
    // تركيب كل قطعة بالنقر على الوسادة الأولى (الاتجاه الصحيح)
    s.bag.forEach((b: any, i: number) => { s.selectBag(i); for (const ref of b.refs) { const pd = s.parts[ref].def.pads[0]; w.__pad(pd[0], pd[1]); s.clickInsert(); } });
    const placed = Object.values(s.parts).every((p: any) => p.placed && !p.reversed);
    s.setPhase('solder'); w.__step(1.2);
    s.sim.iron.T = 340;
    for (let i = 0; i < s.joints.length; i++) w.__solder(i);
    w.__step(5);
    const grades = s.joints.map((j: any) => j.grade);
    s.setPhase('trim'); w.__step(1);
    s.joints.forEach((j: any, i: number) => { w.__at(i); s.pointerDown(); });
    const trimmed = s.joints.every((j: any) => j.trimmed);
    s.setPhase('clean'); w.__step(1);
    for (let k = 0; k < 3; k++) s.joints.forEach((_: any, i: number) => { w.__at(i); s.touching = true; w.__step(0.4); s.touching = false; });
    const clean = s.joints.every((j: any) => j.sj.residue <= 0.04);
    s.setPhase('test'); w.__step(1.2);
    s.connectBattery(true); s.setPower(true);
    s.inputs.pressed = true; w.__step(0.3);
    const led = s.parts.D1.ledMat.emissiveIntensity;
    const ins = s.inspection();
    return { placed, grades, trimmed, clean, led, avg: ins.avg, defects: ins.counts.defect, board: ins.board.map((b: any) => b.level) };
  });
  expect(out.placed).toBe(true);
  expect(out.grades.every((g: string) => g === 'target' || g === 'acceptable')).toBe(true);
  expect(out.trimmed).toBe(true);
  expect(out.clean).toBe(true);
  expect(out.led).toBeGreaterThan(0.5);
  expect(out.avg).toBeGreaterThanOrEqual(90);
  expect(out.defects).toBe(0);
  expect(out.board).not.toContain('danger');
});

test('اللحام: جسر بين نقطتي الـLED يسبب قصر، والفتيل يصلحه', async ({ page }) => {
  await bench(page);
  const r = await page.evaluate(() => {
    const w = window as any, s = w.__app.solder;
    const i = s.joints.findIndex((j: any) => j.ref === 'D1');
    w.__at(i); s.setTool('iron'); s.touching = true; w.__step(1.2); s.feeding = true; w.__step(3); s.feeding = false; w.__step(0.3); s.touching = false; w.__step(4);
    const bridged = s.sim.isBridged(i);
    w.__at(i); s.setTool('wick'); s.touching = true; w.__step(2.5); s.touching = false; w.__step(4);
    return { bridged, after: s.sim.isBridged(i) };
  });
  expect(r.bridged).toBe(true);
  expect(r.after).toBe(false);
});
