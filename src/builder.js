// ومضة — «ابنِ فكرتي»: الذكاء الاصطناعي يختار الكتل ويكتب الكود، ومحرك الترتيب يضعها على البريدبورد بدقة،
// ثم يوجّه المستخدم بصرياً خطوة بخطوة (أشباح القطع في أماكنها) أو يركّبها له فوراً.
import { BB } from './models.js';
import { LED_COLORS } from './sim.js';
import { transpileArduino } from './arduino.js';
import { LAB_MODULES, freeSlot, slotPos } from './labModules.js';
import { placedLike } from './lessons.js';

const DIGITAL = [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13];
const ANALOG = ['A0', 'A1', 'A2', 'A3'];
const LIMITS = { led: 6, button: 3, buzzer: 1, servo: 2, ultrasonic: 1, lcd: 1, pir: 1, pot: 4, ldr: 4, tmp36: 4 };
const SIG = ['yellow', 'green', 'blue', 'orange', 'white', 'purple'];
const RAIL_OK = (p) => p >= 0 && p <= 28 && p % 6 !== 5;
export const KIND = {
  led: { icon: 'led', name: 'LED' }, button: { icon: 'button', name: 'زر' }, buzzer: { icon: 'buzzer', name: 'طنّان' },
  pot: { icon: 'pot', name: 'مقاومة متغيرة' }, ldr: { icon: 'ldr', name: 'حساس ضوء' }, tmp36: { icon: 'temp', name: 'حساس حرارة' },
  pir: { icon: 'motion', name: 'حساس حركة' }, servo: { icon: 'servo', name: 'سيرفو' }, ultrasonic: { icon: 'radar', name: 'حساس مسافة' }, lcd: { icon: 'monitor', name: 'شاشة LCD' },
};

// ———————————————————————————— قوالب جاهزة (فورية وبدون إنترنت)
export const TEMPLATES = [
  { id: 'traffic', chip: '🚦 إشارة مرور بزر', plan: { title: 'إشارة مرور ذكية', emoji: '🚦', summary: 'إشارة تتبدّل تلقائياً، وزر المشاة يقلب الإشارة حمراء.', tips: ['شغّل وشوف الأخضر ثم الأصفر ثم الأحمر', 'اضغط الزر وراقب الإشارة تتغير'], note: '',
    blocks: [{ kind: 'led', pin: 12, color: 'red', label: 'أحمر' }, { kind: 'led', pin: 11, color: 'yellow', label: 'أصفر' }, { kind: 'led', pin: 10, color: 'green', label: 'أخضر' }, { kind: 'button', pin: 2, label: 'زر المشاة' }],
    code: `// إشارة مرور مع زر للمشاة
const int RED = 12;
const int YELLOW = 11;
const int GREEN = 10;
const int BTN = 2;

void setup() {
  Serial.begin(9600);
  pinMode(RED, OUTPUT);
  pinMode(YELLOW, OUTPUT);
  pinMode(GREEN, OUTPUT);
  pinMode(BTN, INPUT_PULLUP); // الضغط = LOW
}

void light(int r, int y, int g) {
  digitalWrite(RED, r);
  digitalWrite(YELLOW, y);
  digitalWrite(GREEN, g);
}

void loop() {
  light(LOW, LOW, HIGH);
  Serial.println("أخضر");
  for (int i = 0; i < 50; i++) { // 5 ثوانٍ أو حتى يضغط أحد الزر
    if (digitalRead(BTN) == LOW) break;
    delay(100);
  }
  light(LOW, HIGH, LOW);
  Serial.println("أصفر");
  delay(1500);
  light(HIGH, LOW, LOW);
  Serial.println("أحمر — اعبر");
  delay(4000);
}
` } },
  { id: 'parking', chip: '🚗 حساس ركن السيارة', plan: { title: 'حساس ركن السيارة', emoji: '🚗', summary: 'يقيس المسافة ويصفّر أسرع كل ما قربت، والمسافة على الشاشة.', tips: ['اختر الحساس وحرّك شريط المسافة', 'قرّب لأقل من 10 سم واسمع الصفير'], note: '',
    blocks: [{ kind: 'ultrasonic', trig: 7, echo: 8 }, { kind: 'buzzer', pin: 9 }, { kind: 'lcd' }],
    code: `// حساس ركن: كل ما قربت زاد الصفير
#include <LiquidCrystal_I2C.h>
LiquidCrystal_I2C lcd(0x27, 16, 2);
const int TRIG = 7;
const int ECHO = 8;
const int BUZZ = 9;

void setup() {
  Serial.begin(9600);
  pinMode(TRIG, OUTPUT);
  pinMode(ECHO, INPUT);
  pinMode(BUZZ, OUTPUT);
  lcd.init();
  lcd.backlight();
  lcd.print("Parking Sensor");
}

int readCm() {
  digitalWrite(TRIG, LOW);
  delayMicroseconds(2);
  digitalWrite(TRIG, HIGH);
  delayMicroseconds(10);
  digitalWrite(TRIG, LOW);
  long d = pulseIn(ECHO, HIGH);
  return d / 58;
}

void loop() {
  int cm = readCm();
  lcd.setCursor(0, 1);
  lcd.print("Dist: ");
  lcd.print(cm);
  lcd.print(" cm    ");
  Serial.println(cm);
  if (cm < 10) {
    tone(BUZZ, 2000);
    delay(100);
  } else if (cm < 40) {
    tone(BUZZ, 1500, 60);
    delay(cm * 8);
  } else {
    noTone(BUZZ);
    delay(200);
  }
}
` } },
  { id: 'thermo', chip: '🌡️ ميزان حرارة', plan: { title: 'ميزان حرارة رقمي', emoji: '🌡️', summary: 'يعرض الحرارة على الشاشة، والـLED الأحمر ينبّه إذا زادت عن 30°.', tips: ['اختر الحساس وغيّر حرارة الغرفة', 'فوق 30° يضيء الأحمر'], note: '',
    blocks: [{ kind: 'tmp36', pin: 'A0' }, { kind: 'lcd' }, { kind: 'led', pin: 12, color: 'red', label: 'تنبيه' }],
    code: `// ميزان حرارة مع تنبيه
#include <LiquidCrystal_I2C.h>
LiquidCrystal_I2C lcd(0x27, 16, 2);
const int SENSOR = A0;
const int ALARM = 12;

void setup() {
  Serial.begin(9600);
  pinMode(ALARM, OUTPUT);
  lcd.init();
  lcd.backlight();
}

void loop() {
  float volts = analogRead(SENSOR) * 5.0 / 1023.0;
  int c = (volts - 0.5) * 100.0;
  lcd.setCursor(0, 0);
  lcd.print("Temp: ");
  lcd.print(c);
  lcd.print(" C    ");
  bool hot = c > 30;
  digitalWrite(ALARM, hot ? HIGH : LOW);
  lcd.setCursor(0, 1);
  lcd.print(hot ? "HOT!            " : "Normal          ");
  Serial.println(c);
  delay(500);
}
` } },
  { id: 'door', chip: '🚪 باب بسيرفو', plan: { title: 'باب يتحكم فيه المقبض', emoji: '🚪', summary: 'تلف المقبض فيتحرك السيرفو من 0 إلى 180 درجة.', tips: ['اختر المقاومة المتغيرة وحرّك المقبض', 'راقب ذراع السيرفو يدور'], note: '',
    blocks: [{ kind: 'pot', pin: 'A0', label: 'المقبض' }, { kind: 'servo', pin: 9 }],
    code: `// المقبض يحرّك السيرفو
#include <Servo.h>
Servo door;
const int KNOB = A0;

void setup() {
  Serial.begin(9600);
  door.attach(9);
}

void loop() {
  int v = analogRead(KNOB);
  int angle = map(v, 0, 1023, 0, 180);
  door.write(angle);
  Serial.println(angle);
  delay(30);
}
` } },
  { id: 'alarm', chip: '🚨 إنذار حركة', plan: { title: 'إنذار الحركة', emoji: '🚨', summary: 'إذا حس الحساس بحركة يصفّر الطنّان ويومض الـLED.', tips: ['اختر حساس الحركة واضغط «حرّك شخصاً»', 'اسمع الإنذار وشوف الوميض'], note: '',
    blocks: [{ kind: 'pir', pin: 4 }, { kind: 'buzzer', pin: 9 }, { kind: 'led', pin: 12, color: 'red' }],
    code: `// إنذار حركة
const int PIR_PIN = 4;
const int BUZZ = 9;
const int LED = 12;

void setup() {
  Serial.begin(9600);
  pinMode(PIR_PIN, INPUT);
  pinMode(BUZZ, OUTPUT);
  pinMode(LED, OUTPUT);
}

void loop() {
  if (digitalRead(PIR_PIN) == HIGH) {
    Serial.println("حركة!");
    digitalWrite(LED, HIGH);
    tone(BUZZ, 2500, 150);
    delay(200);
    digitalWrite(LED, LOW);
    delay(200);
  } else {
    digitalWrite(LED, LOW);
    noTone(BUZZ);
    delay(100);
  }
}
` } },
  { id: 'night', chip: '🌙 مصباح ليلي', plan: { title: 'مصباح ليلي تلقائي', emoji: '🌙', summary: 'كل ما قلّ الضوء في الغرفة زاد سطوع المصباح.', tips: ['اختر حساس الضوء وخفّف الإضاءة', 'شوف الـLED يزيد سطوعه'], note: '',
    blocks: [{ kind: 'ldr', pin: 'A0' }, { kind: 'led', pin: 9, color: 'white', label: 'المصباح' }],
    code: `// مصباح ليلي: الظلام = سطوع أعلى
const int LDR_PIN = A0;
const int LAMP = 9; // منفذ PWM

void setup() {
  Serial.begin(9600);
  pinMode(LAMP, OUTPUT);
}

void loop() {
  int light = analogRead(LDR_PIN);
  int level = map(light, 0, 1023, 255, 0);
  analogWrite(LAMP, constrain(level, 0, 255));
  Serial.println(light);
  delay(100);
}
` } },
];

// ———————————————————————————— تنظيف الخطة والتحقق منها
const asDigital = (v) => { const n = typeof v === 'string' ? parseInt(v.replace(/^D/i, ''), 10) : v; return DIGITAL.includes(n) ? n : null; };
const asAnalog = (v) => { const s = typeof v === 'number' ? (v >= 14 && v <= 17 ? 'A' + (v - 14) : 'A' + v) : String(v).toUpperCase(); return ANALOG.includes(s) ? s : null; };
export function normalizePlan(plan) {
  const used = new Set(); const count = {}; const issues = []; const blocks = [];
  const take = (p) => { if (p == null || used.has(String(p))) return false; used.add(String(p)); return true; };
  for (const raw of plan.blocks || []) {
    const b = { ...raw, kind: String(raw.kind || '').toLowerCase() };
    if (!KIND[b.kind]) { issues.push(`نوع غير معروف: ${raw.kind}`); continue; }
    count[b.kind] = (count[b.kind] || 0) + 1;
    if (count[b.kind] > LIMITS[b.kind]) { issues.push(`عدد ${KIND[b.kind].name} أكثر من المسموح`); continue; }
    if (['led', 'button', 'buzzer', 'pir', 'servo'].includes(b.kind)) { b.pin = asDigital(b.pin); if (!take(b.pin)) { issues.push(`منفذ غير صالح أو مكرر لـ ${KIND[b.kind].name}`); continue; } }
    if (['pot', 'ldr', 'tmp36'].includes(b.kind)) { b.pin = asAnalog(b.pin); if (!take(b.pin)) { issues.push(`مدخل تناظري غير صالح لـ ${KIND[b.kind].name}`); continue; } }
    if (b.kind === 'ultrasonic') { b.trig = asDigital(b.trig); b.echo = asDigital(b.echo); if (!take(b.trig) || !take(b.echo)) { issues.push('منافذ حساس المسافة غير صالحة'); continue; } }
    if (b.kind === 'led') b.color = LED_COLORS[b.color] ? b.color : 'red';
    blocks.push(b);
  }
  return { ...plan, blocks, issues };
}
export function checkCode(code) {
  try { transpileArduino(code); return null; } catch (e) { return e.errors?.map((x) => `سطر ${x.line}: ${x.message}`).join(' | ') || e.message; }
}

// ———————————————————————————— محرك الترتيب على البريدبورد
const MIRROR = { a: 'j', b: 'i', c: 'h', d: 'g', e: 'f' };
export function layoutPlan(plan) {
  const comps = []; const steps = []; const used = new Set(); const ctr = {};
  const id = (p) => { ctr[p] = (ctr[p] || 0) + 1; return p + ctr[p]; };
  let sig = 0; const sigColor = () => SIG[sig++ % SIG.length];
  const rails = new Set();
  const rail = (name, x) => {
    const want = Math.round(x + 14);
    for (let d = 0; d < 29; d++) for (const p of [want - d, want + d]) if (RAIL_OK(p) && !rails.has(name + p)) { rails.add(name + p); return `bb:${name}${p}`; }
    return null;
  };
  const colX = (c) => c - 15.5;
  const hole = (row, c) => { const t = `bb:${row}${c}`; used.add(t); return t; };
  const add = (type, t, props = {}, step) => { const c = { id: id(type === 'wire' ? 'W' : type === 'resistor' ? 'R' : type === 'led' ? 'LED' : type === 'button' ? 'SW' : type === 'buzzer' ? 'BZ' : type === 'pot' ? 'POT' : 'LDR'), type, t, props }; comps.push(c); if (step) steps.push({ ...step, ghost: { type, t, props }, comp: c.id }); return c; };
  const wire = (a, b, color, step) => add('wire', [a, b], { color }, step);
  const pinT = (p) => (typeof p === 'string' ? 'ard:' + p : 'ard:D' + p);
  const pinName = (p) => (typeof p === 'string' ? p : 'D' + p);

  const blocks = plan.blocks;
  const buttons = blocks.filter((b) => b.kind === 'button');
  const mods = blocks.filter((b) => ['servo', 'ultrasonic', 'lcd', 'tmp36', 'pir'].includes(b.kind));
  const parts = blocks.filter((b) => ['led', 'buzzer', 'pot', 'ldr'].includes(b.kind));
  const width = { led: 6, buzzer: 5, pot: 4, ldr: 3 };
  // الأزرار عبر القناة الوسطى من اليمين
  const btnCols = buttons.map((_, i) => 29 - i * 4);
  const right = buttons.length ? Math.min(...btnCols) - 1 : 31;
  // الكتل الأخرى: الصف العلوي ثم السفلي
  let top = 2, bot = 2; const place = [];
  for (const b of parts) {
    const w = width[b.kind];
    if (top + w - 1 <= right - 1) { place.push({ b, lane: 'top', c: top }); top += w; }
    else if (bot + w - 1 <= right - 1) { place.push({ b, lane: 'bot', c: bot }); bot += w; }
    else place.push({ b, skip: true });
  }
  const needBotN = buttons.length > 0 || place.some((p) => p.lane === 'bot');
  const needBotP = place.some((p) => p.lane === 'bot' && ['pot', 'ldr'].includes(p.b.kind));
  const needPower = blocks.length > 0;
  // الطاقة: 5V والأرضي إلى الخطوط العلوية
  const S = (icon, label) => ({ icon, label });
  if (needPower) {
    wire('ard:5V', rail('tp', -14), 'red', { ...S('zap', 'الطاقة'), do: '5V من الأردوينو ← خط + الأحمر', say: 'نوصل الطاقة للبريدبورد أول شي.' });
    wire('ard:GND1', rail('tn', -14), 'black', { ...S('zap', 'الطاقة'), do: 'GND ← خط − الأزرق', say: 'والأرضي (السالب) للخط الأزرق.' });
  }
  if (needBotN) wire(rail('tn', 14), rail('bn', 14), 'black', { ...S('zap', 'الطاقة'), do: 'خط − العلوي ← خط − السفلي', say: 'الخط السفلي يحتاج أرضي كمان.' });
  if (needBotP) wire(rail('tp', 13), rail('bp', 13), 'red', { ...S('zap', 'الطاقة'), do: 'خط + العلوي ← خط + السفلي', say: '' });
  const R = (lane, row) => (lane === 'top' ? row : MIRROR[row]);
  const RN = (lane, k) => (lane === 'top' ? 't' + k : 'b' + k);
  for (const p of place) {
    if (p.skip) continue;
    const { b, lane, c } = p; const L = b.label ? `«${b.label}» ` : '';
    const st = S(KIND[b.kind].icon, b.label || KIND[b.kind].name);
    if (b.kind === 'led') {
      const col = LED_COLORS[b.color]?.name || '';
      add('resistor', [hole(R(lane, 'c'), c), hole(R(lane, 'c'), c + 3)], { ohms: 220 }, { ...st, do: `مقاومة 220Ω: ${R(lane, 'c')}${c} ← ${R(lane, 'c')}${c + 3}`, say: `${L}تحمي الـLED من التيار الزايد.` });
      add('led', [hole(R(lane, 'd'), c + 3), hole(R(lane, 'd'), c + 4)], { color: b.color }, { ...st, do: `LED ${col}: الطويلة (+) في ${R(lane, 'd')}${c + 3}`, say: 'الرجل الطويلة جهة المقاومة.' });
      wire(pinT(b.pin), hole(R(lane, 'a'), c), sigColor(), { ...st, do: `${pinName(b.pin)} ← ${R(lane, 'a')}${c}`, say: `المنفذ ${pinName(b.pin)} يتحكم فيه.` });
      wire(hole(R(lane, 'a'), c + 4), rail(RN(lane, 'n'), colX(c + 4)), 'black', { ...st, do: `${R(lane, 'a')}${c + 4} ← خط −`, say: 'نكمل الدائرة للأرضي.' });
    }
    if (b.kind === 'buzzer') {
      add('buzzer', [hole(R(lane, 'e'), c), hole(R(lane, 'e'), c + 3)], {}, { ...st, do: `الطنّان: + في ${R(lane, 'e')}${c}`, say: 'علامة + على الطنّان جهة المنفذ.' });
      wire(pinT(b.pin), hole(R(lane, 'a'), c), sigColor(), { ...st, do: `${pinName(b.pin)} ← ${R(lane, 'a')}${c}`, say: '' });
      wire(hole(R(lane, 'a'), c + 3), rail(RN(lane, 'n'), colX(c + 3)), 'black', { ...st, do: `${R(lane, 'a')}${c + 3} ← خط −`, say: '' });
    }
    if (b.kind === 'pot') {
      add('pot', [hole(R(lane, 'e'), c), hole(R(lane, 'e'), c + 1), hole(R(lane, 'e'), c + 2)], { ohms: 10000, pos: 0.5 }, { ...st, do: `المقاومة المتغيرة: ${R(lane, 'e')}${c}–${c + 2}`, say: `${L}ثلاث أرجل: الوسطى هي الإشارة.` });
      wire(hole(R(lane, 'a'), c), rail(RN(lane, 'p'), colX(c)), 'red', { ...st, do: `${R(lane, 'a')}${c} ← خط +`, say: '' });
      wire(hole(R(lane, 'a'), c + 1), pinT(b.pin), sigColor(), { ...st, do: `الوسطى ${R(lane, 'a')}${c + 1} ← ${b.pin}`, say: '' });
      wire(hole(R(lane, 'a'), c + 2), rail(RN(lane, 'n'), colX(c + 2)), 'black', { ...st, do: `${R(lane, 'a')}${c + 2} ← خط −`, say: '' });
    }
    if (b.kind === 'ldr') {
      add('ldr', [hole(R(lane, 'e'), c), hole(R(lane, 'e'), c + 1)], {}, { ...st, do: `حساس الضوء: ${R(lane, 'e')}${c} و ${R(lane, 'e')}${c + 1}`, say: `${L}مقاومته تقل مع الضوء.` });
      wire(hole(R(lane, 'a'), c), rail(RN(lane, 'p'), colX(c)), 'red', { ...st, do: `${R(lane, 'a')}${c} ← خط +`, say: '' });
      add('resistor', [hole(R(lane, 'b'), c + 1), rail(RN(lane, 'n'), colX(c + 1))], { ohms: 10000 }, { ...st, do: `مقاومة 10kΩ: ${R(lane, 'b')}${c + 1} ← خط −`, say: 'تكوّن مع الحساس «مقسم جهد».' });
      wire(hole(R(lane, 'a'), c + 1), pinT(b.pin), sigColor(), { ...st, do: `${R(lane, 'a')}${c + 1} ← ${b.pin}`, say: '' });
    }
  }
  buttons.forEach((b, i) => {
    const c = btnCols[i]; const st = S('button', b.label || 'زر');
    add('button', [hole('e', c), hole('f', c)], {}, { ...st, do: `الزر فوق القناة: e${c} ← f${c}`, say: `${b.label ? `«${b.label}» ` : ''}يربط النصفين لما تضغطه.` });
    wire(pinT(b.pin), hole('a', c), sigColor(), { ...st, do: `${pinName(b.pin)} ← a${c}`, say: 'الضغط يقرأ LOW (INPUT_PULLUP).' });
    wire(hole('j', c), rail('bn', colX(c)), 'black', { ...st, do: `j${c} ← خط − السفلي`, say: '' });
  });
  // الوحدات خلف البريدبورد
  const shadow = [];
  for (const b of mods) {
    const type = b.kind === 'ultrasonic' ? 'hcsr04' : b.kind;
    const slot = freeSlot(shadow, type); if (slot == null) continue;
    const mid = (ctr[LAB_MODULES[type].prefix] || 0) + 1; ctr[LAB_MODULES[type].prefix] = mid;
    const m = { id: LAB_MODULES[type].prefix + mid, type, t: [], pins: [], props: { ...(LAB_MODULES[type].props || {}), slot } };
    shadow.push(m); comps.push(m);
    const x = slotPos(type, slot).x; const st = S(KIND[b.kind].icon, KIND[b.kind].name);
    steps.push({ ...st, addModule: type, comp: m.id, do: `أضف ${KIND[b.kind].name} من لوحة القطع`, say: `${LAB_MODULES[type].name} — نركّبها خلف البريدبورد.` });
    const P = (pin) => `${m.id}:${pin}`;
    wire(P('VCC'), rail('tp', x - 2), 'red', { ...st, do: 'VCC ← خط +', say: '' });
    wire(P('GND'), rail('tn', x + 2), 'black', { ...st, do: 'GND ← خط −', say: '' });
    if (type === 'servo') wire(P('SIG'), pinT(b.pin), 'orange', { ...st, do: `الإشارة ← ${pinName(b.pin)}`, say: 'السلك البرتقالي للإشارة.' });
    if (type === 'hcsr04') { wire(P('TRIG'), pinT(b.trig), sigColor(), { ...st, do: `TRIG ← ${pinName(b.trig)}`, say: 'TRIG يرسل النبضة.' }); wire(P('ECHO'), pinT(b.echo), sigColor(), { ...st, do: `ECHO ← ${pinName(b.echo)}`, say: 'ECHO يرجّع زمن الصدى.' }); }
    if (type === 'lcd') { wire(P('SDA'), 'ard:SDA', 'blue', { ...st, do: 'SDA ← SDA (A4)', say: 'I2C: سلكين فقط للبيانات.' }); wire(P('SCL'), 'ard:SCL', 'green', { ...st, do: 'SCL ← SCL (A5)', say: '' }); }
    if (type === 'tmp36') wire(P('OUT'), pinT(b.pin), sigColor(), { ...st, do: `OUT ← ${b.pin}`, say: '' });
    if (type === 'pir') wire(P('OUT'), pinT(b.pin), sigColor(), { ...st, do: `OUT ← ${pinName(b.pin)}`, say: '' });
  }
  const skipped = place.filter((p) => p.skip).map((p) => KIND[p.b.kind].name);
  return { data: { components: comps, battery: { v: 9 } }, steps, skipped };
}

/** قائمة القطع للصينية (الأسلاك غير محدودة) */
function trayParts(layout) {
  const m = new Map();
  for (const c of layout.data.components) {
    if (!['resistor', 'led', 'button', 'buzzer', 'pot', 'ldr'].includes(c.type)) continue;
    const props = c.type === 'resistor' ? { ohms: c.props.ohms } : c.type === 'led' ? { color: c.props.color } : {};
    const k = c.type + JSON.stringify(props);
    if (!m.has(k)) m.set(k, { type: c.type, props, count: 0 }); m.get(k).count++;
  }
  return [...m.values()];
}

/** يحوّل الخطة إلى درس موجّه بصرياً يشغّله المدرب */
export function toLesson(plan, layout) {
  const steps = layout.steps.map((s, i) => {
    const t = s.ghost?.t || []; const ard = t.some((x) => x.startsWith('ard:')); const mod = t.some((x) => !/^(bb|ard):/.test(x));
    const focus = s.addModule ? 'modules' : mod && ard ? 'overview' : mod ? 'modules' : ard ? 'wiring' : 'breadboard';
    const base = { say: s.say || '', do: s.do, focus, icon: s.icon, label: s.label };
    if (s.addModule) {
      const n = layout.steps.slice(0, i + 1).filter((x) => x.addModule === s.addModule).length;
      return { ...base, addModule: s.addModule, comp: s.comp, check: (c) => c.lab.components.filter((x) => x.type === s.addModule).length >= n };
    }
    return { ...base, ghost: s.ghost, check: (c) => placedLike(c, s.ghost.type, s.ghost.t, s.ghost.type === 'led' ? { color: s.ghost.props.color } : {}) };
  });
  steps.push({ say: 'التوصيل جاهز! الحين أكتب لك الكود ✍️', do: 'تابع الكود في المحرر', typeCode: { tab: 'ard', code: plan.code }, check: (c) => c.guide.typed, icon: 'code', label: 'الكود' });
  steps.push({ say: plan.tips?.[0] ? `جرّب: ${plan.tips[0]}` : 'شغّل وشوف مشروعك يشتغل!', do: 'اضغط ▶ تشغيل', check: (c) => c.app.arduinoRT.running, run: true, icon: 'play', label: 'تشغيل' });
  return {
    id: 'ai-' + Date.now(), custom: true, mode: 'lab', emoji: plan.emoji || '✨', title: plan.title, level: 'مشروعك', minutes: Math.max(3, Math.round(steps.length / 2)),
    goal: plan.summary, outro: (plan.tips || []).join(' • ') || 'مشروعك يشتغل!', tips: plan.tips || [], code: plan.code, parts: trayParts(layout), setup: { components: [] }, steps,
  };
}
