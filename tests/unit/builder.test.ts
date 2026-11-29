import { describe, it, expect } from 'vitest';
// @ts-expect-error — وحدة JS
import { TEMPLATES, normalizePlan, layoutPlan, checkCode, toLesson } from '../../src/builder.js';

// خطة حقيقية رجعت من wamda-ai (وضع build) — جرس باب بحساس مسافة وشاشة
const AI_DOORBELL = {
  title: 'جرس باب ذكي', emoji: '🔔', summary: 'حساس مسافة يصفّر البازر عند اقتراب شخص من الباب.',
  blocks: [{ kind: 'ultrasonic', trig: 9, echo: 10, label: 'حساس المسافة' }, { kind: 'buzzer', pin: 8, label: 'الجرس' }, { kind: 'lcd', label: 'الشاشة' }],
  code: '#include <LiquidCrystal_I2C.h>\nLiquidCrystal_I2C lcd(0x27, 16, 2);\nint readDistance() {\n  digitalWrite(9, LOW);\n  delayMicroseconds(2);\n  digitalWrite(9, HIGH);\n  delayMicroseconds(10);\n  digitalWrite(9, LOW);\n  long duration = pulseIn(10, HIGH);\n  return duration / 58;\n}\nvoid setup() {\n  pinMode(9, OUTPUT);\n  pinMode(10, INPUT);\n  pinMode(8, OUTPUT);\n  lcd.init();\n  lcd.backlight();\n}\nvoid loop() {\n  int cm = readDistance();\n  lcd.setCursor(0, 1);\n  lcd.print(cm);\n  if (cm > 0 && cm < 30) tone(8, 880, 200);\n  delay(100);\n}\n',
  tips: [], note: '',
};

const plans = [...TEMPLATES.map((t: any) => [t.id, t.plan]), ['ai-doorbell', AI_DOORBELL]] as [string, any][];

describe('ابنِ فكرتي: محرك الترتيب على البريدبورد', () => {
  for (const [id, raw] of plans) {
    it(`${id}: كل القطع لها مكان، بدون تعارض في الفتحات، والكود يترجم`, () => {
      const plan = normalizePlan(structuredClone(raw));
      expect(plan.issues).toEqual([]);
      expect(checkCode(plan.code)).toBeNull();
      const L = layoutPlan(plan);
      expect(L.skipped).toEqual([]);
      const used = new Map<string, string>();
      for (const c of L.data.components) {
        for (const t of c.t) {
          expect(t, `${c.id}`).toMatch(/^(bb:([a-j]([1-9]|[12]\d|30)|[tb][pn]\d+)|ard:\w+|[A-Z]+\d+:\w+)$/);
          if (t.startsWith('bb:')) { expect(used.has(t), `${t} مستخدمة مرتين (${used.get(t)} و ${c.id})`).toBe(false); used.set(t, c.id); }
          if (/^bb:[tb][pn]/.test(t)) { const p = +t.replace(/^bb:[tb][pn]/, ''); expect(p % 6, t).not.toBe(5); expect(p).toBeLessThanOrEqual(28); }
        }
      }
      // منافذ الأردوينو ما تتكرر
      const ard = L.data.components.flatMap((c: any) => c.t.filter((t: string) => t.startsWith('ard:')));
      expect(new Set(ard).size).toBe(ard.length);
      const lesson = toLesson(plan, L);
      expect(lesson.steps.length).toBe(L.steps.length + 2);
      expect(lesson.parts.every((p: any) => p.type !== 'wire')).toBe(true);
    });
  }
  it('يرفض المنافذ غير الصالحة والمكررة', () => {
    const p = normalizePlan({ title: 'x', blocks: [{ kind: 'led', pin: 13 }, { kind: 'led', pin: 13 }, { kind: 'led', pin: 'A4' }, { kind: 'rocket', pin: 2 }, { kind: 'pot', pin: 'A9' }], code: '' });
    expect(p.blocks.length).toBe(1);
    expect(p.issues.length).toBe(4);
  });
});
