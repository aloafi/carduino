import { test, expect } from '@playwright/test';
import { ready } from './helpers';

/** مشروع المختبر ← لوحة لحام بنفس القطع والتوصيلات ← تركيب ولحام ← اختبار استمرارية حقيقي */
test('نقل مشروع المختبر للحام: نفس القطع والتوصيلات، والاختبار يعكس جودة اللحام فعلاً', async ({ page }) => {
  test.setTimeout(300_000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await ready(page);
  const out = await page.evaluate(() => {
    const a = (window as any).__app; a.hideHome();
    // دائرة حقيقية: D12 ← مقاومة 220 ← LED ← GND، وزر على D2
    a.lab.load({ components: [
      { id: 'W1', type: 'wire', t: ['ard:D12', 'bb:a3'], props: { color: 'yellow' } },
      { id: 'R1', type: 'resistor', t: ['bb:c3', 'bb:c7'], props: { ohms: 220 } },
      { id: 'LED1', type: 'led', t: ['bb:d7', 'bb:d8'], props: { color: 'green' } },
      { id: 'W2', type: 'wire', t: ['bb:a8', 'bb:tn6'], props: { color: 'black' } },
      { id: 'W3', type: 'wire', t: ['ard:GND1', 'bb:tn2'], props: { color: 'black' } },
      { id: 'B1', type: 'button', t: ['bb:e20', 'bb:f20'], props: {} },
      { id: 'W4', type: 'wire', t: ['ard:D2', 'bb:a20'], props: { color: 'blue' } },
      { id: 'W5', type: 'wire', t: ['bb:j20', 'bb:bn18'], props: { color: 'black' } },
      { id: 'W6', type: 'wire', t: ['bb:tn26', 'bb:bn26'], props: { color: 'black' } },
    ], battery: { v: 9 } }, false);
    const r = a.solderMyProject();
    const s = a.solder; const P = s.project;
    const w = window as any;
    w.__at = (i: number) => { const j = s.joints[i]; const p = s.jointWorld(j); s.pointer = p.clone(); s.pointerLocal = s.pcb.worldToLocal(p.clone()); };
    w.__pad = (x: number, z: number) => { const p = s.pcb.localToWorld(new (s.pcb.position.constructor)(x, 0.32, z)); s.pointer = p; s.pointerLocal = s.pcb.worldToLocal(p.clone()); };
    w.__step = (sec: number) => { for (let t = 0; t < sec; t += 1 / 60) s.update(1 / 60); };
    w.__solder = (i: number) => { w.__at(i); s.setTool('iron'); s.touching = true; w.__step(1.2); s.feeding = true; let t = 0; while (s.joints[i].sj.rel < 1 && t < 4) { s.update(1 / 60); t += 1 / 60; } s.feeding = false; w.__step(0.6); s.touching = false; w.__step(0.1); };
    const types = P.parts.map((p: any) => p.type).sort().join(',');
    const nets = Object.fromEntries(Object.entries(P.nets).map(([k, v]: any) => [k, v.slice().sort().join(' ')]));
    // تركيب + لحام كل النقاط ما عدا أول نقطة في الـLED
    s.bag.forEach((b: any, i: number) => { s.selectBag(i); for (const ref of b.refs) { const pd = s.parts[ref].def.pads[0]; w.__pad(pd[0], pd[1]); s.clickInsert(); } });
    s.setPhase('solder'); w.__step(1.2); s.sim.iron.T = 340;
    const skip = s.joints.findIndex((j: any) => j.ref === 'D1');
    for (let i = 0; i < s.joints.length; i++) if (i !== skip) w.__solder(i);
    w.__step(4);
    s.setPhase('test'); w.__step(1); s.connectBattery(true); s.setPower(true); w.__step(0.3);
    const before = { led: s.parts.D1.ledMat.emissiveIntensity, notes: s.testReport().notes };
    // نلحم النقطة الناقصة ← الدائرة تكتمل
    s.setPhase('solder'); w.__step(1); w.__solder(skip); w.__step(4);
    s.setPhase('test'); w.__step(1); s.connectBattery(true); s.setPower(true); w.__step(0.3);
    const after = { led: s.parts.D1.ledMat.emissiveIntensity, notes: s.testReport().notes };
    return { report: r.report, types, nets, before, after };
  });
  // نفس القطع (المقاومة، الـLED، الزر) + هيدرات للأردوينو
  expect(out.types).toBe('button,header,header,led,resistor');
  // الشبكة D12 تربط هيدر الأردوينو بالمقاومة؛ GND يربط الكاثود والزر والهيدر
  expect(Object.keys(out.nets)).toEqual(expect.arrayContaining(['D12', 'GND', 'D2']));
  expect(out.nets.D12).toMatch(/R1\.\d/);
  expect(out.nets.GND).toMatch(/D1\.0/);
  expect(out.nets.GND).toMatch(/SW1\./);
  // قبل: نقطة ناقصة ← الـLED طافي والتقرير يحدد الشبكة المقطوعة
  expect(out.before.led).toBeLessThan(0.1);
  expect(out.before.notes.join(' ')).toMatch(/مقطوعة عند D1|D1/);
  // بعد: كل الشبكات سليمة والـLED يضيء
  expect(out.after.led).toBeGreaterThan(0.5);
  expect(out.after.notes[0]).toMatch(/(\d+)\/\1 شبكة سليمة/);
  expect(errors).toEqual([]);
});
