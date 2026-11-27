// ومضة — الدروس والتحديات العملية (يتم التحقق منها تلقائياً من المحاكي)
import { LED_COLORS } from './sim.js';

const leds = (ctx) => ctx.lab.components.filter((c) => c.type === 'led');
const ledOn = (ctx, c) => !!ctx.res?.comp[c.id]?.active;
const hasWireBetween = (ctx, netA, prefix) => ctx.lab.components.some((c) => c.type === 'wire' && c.t.map(ctx.lab.netOf).some((n) => n === netA) && c.t.map(ctx.lab.netOf).some((n) => n.startsWith(prefix)));

export const LESSONS = [
  {
    id: 'first-led', level: 'مبتدئ', mode: 'lab', title: 'أول دائرة: LED وبطارية',
    theory: 'الدائرة الكهربائية مسار مغلق يتحرك فيه التيار من الموجب (+) عبر الأحمال ثم يعود إلى السالب (−). الـLED ثنائي له اتجاه: الساق الطويلة (الأنود) جهة الموجب.',
    steps: ['اختر أداة «سلك» ووصّل قطب البطارية (+) بخط الموجب في البريدبورد، والقطب (−) بخط السالب.', 'ركّب مقاومة 470Ω من عمود متصل بالموجب إلى عمود جديد.', 'ركّب LED: أول نقرة = الأنود (+) في عمود المقاومة، الثانية = الكاثود في عمود آخر.', 'وصّل عمود الكاثود بخط السالب بسلك أسود.'],
    example: 'battery',
    check: (ctx) => (ctx.res?.src.bat?.i || 0) > 0.001 && leds(ctx).some((c) => ledOn(ctx, c)),
  },
  {
    id: 'why-resistor', level: 'مبتدئ', mode: 'lab', title: 'ليش نحتاج المقاومة؟ (تجربة الاحتراق)',
    theory: 'الـLED ما يحد التيار بنفسه. بدون مقاومة يمر تيار كبير جداً فيحترق. المقاومة تحد التيار حسب قانون أوم: I = (V − Vf) ÷ R.',
    steps: ['وصّل LED مباشرة بالبطارية 9V بدون مقاومة وراقب ما يحدث 💥', 'احذف الـLED المحترق (أو أصلحه من لوحة الخصائص).', 'أضف مقاومة مناسبة على التوالي وتأكد أن الـLED يضيء بأمان.'],
    check: (ctx) => ctx.track.burnedLed && leds(ctx).some((c) => ledOn(ctx, c) && ctx.res.comp[c.id].i < 0.021),
  },
  {
    id: 'ohms-law', level: 'مبتدئ', mode: 'lab', title: 'قانون أوم: احسب المقاومة المثالية',
    theory: 'لـLED أحمر (Vf≈1.8V) مع بطارية 9V وتيار مستهدف 15mA: R = (9 − 1.8) ÷ 0.015 = 480Ω → أقرب قيمة قياسية 470Ω. جرّب الحاسبة أسفل الصفحة.',
    steps: ['ركّب دائرة LED مع البطارية.', 'غيّر قيمة المقاومة من لوحة الخصائص حتى يصير التيار بين 10 و 20mA.', 'اختر الـLED وشاهد قراءة التيار الحية.'],
    check: (ctx) => (ctx.res?.src.bat?.i || 0) > 0 && leds(ctx).some((c) => { const i = ctx.res.comp[c.id]?.i || 0; return i >= 0.010 && i <= 0.020; }),
  },
  {
    id: 'parallel', level: 'مبتدئ', mode: 'lab', title: 'التوازي: أكثر من LED',
    theory: 'في التوازي كل فرع يأخذ نفس الجهد، لذلك كل LED يحتاج مقاومته الخاصة. لو شاركوا مقاومة واحدة، الـLED ذو الـVf الأقل يسحب أغلب التيار.',
    steps: ['ركّب LEDين بلونين مختلفين، كل واحد مع مقاومته.', 'وصّلهم على التوازي بين الموجب والسالب.', 'تأكد أن الاثنين مضيئين.'],
    check: (ctx) => leds(ctx).filter((c) => ledOn(ctx, c)).length >= 2,
  },
  {
    id: 'button', level: 'مبتدئ', mode: 'lab', title: 'الزر الضغاط: تحكم يدوي',
    theory: 'الزر يغلق الدائرة فقط أثناء الضغط. ركّبه فوق القناة الوسطى ليفصل بين نصفي البريدبورد.',
    steps: ['أضف زراً على التوالي مع LED ومقاومة.', 'في وضع «تحديد»، اضغط مطولاً على الزر في المشهد (أو من لوحة خصائصه).', 'الـLED لازم يضيء مع الضغط فقط.'],
    check: (ctx) => Object.values(ctx.track.btn).some((b) => b.onP && b.offR),
  },
  {
    id: 'meter', level: 'مبتدئ', mode: 'lab', title: 'الملتيميتر: قياس الجهد',
    theory: 'الجهد يُقاس بين نقطتين. ضع المجس الأحمر على النقطة الأعلى جهداً والأسود على الأرضي أو الطرف الآخر من القطعة.',
    steps: ['شغّل أي دائرة فيها مقاومة يمر بها تيار.', 'اختر أداة «ملتيميتر».', 'انقر طرف المقاومة الأول (أحمر) ثم الثاني (أسود). لاحظ هبوط الجهد = I × R.'],
    check: (ctx) => {
      const m = ctx.lab.meter; if (!m.red || !m.black) return false;
      const a = ctx.lab.netOf(m.red), b = ctx.lab.netOf(m.black);
      return ctx.lab.components.some((c) => c.type === 'resistor' && new Set(c.t.map(ctx.lab.netOf)).has(a) && new Set(c.t.map(ctx.lab.netOf)).has(b) && a !== b && Math.abs(ctx.res.comp[c.id]?.v || 0) > 0.3);
    },
  },
  {
    id: 'ard-blink', level: 'متوسط', mode: 'lab', title: 'الأردوينو: أول برنامج Blink',
    theory: 'منافذ الأردوينو الرقمية تعطي 5V (HIGH) أو 0V (LOW) وتتحمل حتى 40mA. pinMode تحدد الاتجاه، وdigitalWrite تغيّر الحالة، وdelay تنتظر بالمللي ثانية.',
    steps: ['وصّل منفذ D13 بمقاومة 220Ω ثم LED ثم GND.', 'افتح محرر الأردوينو وحمّل مثال «وميض LED».', 'اضغط ▶ تشغيل وراقب الـLED (والـLED الصغير L على اللوحة).'],
    example: 'arduinoBlink', code: 'blink',
    check: (ctx) => ctx.app.arduinoRT.running && Object.entries(ctx.track.toggles).some(([id, n]) => n >= 4 && ctx.track.by[id] === 'ard'),
  },
  {
    id: 'ard-pwm', level: 'متوسط', mode: 'lab', title: 'PWM: التحكم في السطوع',
    theory: 'الأردوينو ما يعطي جهداً متغيراً حقيقياً؛ يشغّل ويطفي المنفذ بسرعة (PWM). analogWrite(pin, 0–255) يحدد نسبة التشغيل. فقط المنافذ ~3 ~5 ~6 ~9 ~10 ~11 تدعمه.',
    steps: ['وصّل LED مع مقاومة على المنفذ 9.', 'حمّل مثال «تلاشي الإضاءة PWM».', 'شغّل الكود وراقب السطوع يتدرج.'],
    code: 'fade',
    check: (ctx) => ctx.app.arduinoRT.running && ctx.track.midBright,
  },
  {
    id: 'ard-button', level: 'متوسط', mode: 'lab', title: 'قراءة زر بالأردوينو (INPUT_PULLUP)',
    theory: 'المدخل غير الموصول «عائم» ويقرأ قيم عشوائية. INPUT_PULLUP يفعّل مقاومة داخلية 35kΩ للـ5V، فيقرأ HIGH وقت الراحة وLOW وقت الضغط (الزر بين المنفذ والـGND).',
    steps: ['حمّل مثال الدائرة «أردوينو: زر و LED».', 'حمّل الكود «زر يتحكم في LED» وشغّله.', 'اضغط الزر وتأكد أن الـLED يستجيب.', 'جرّب تغيير INPUT_PULLUP إلى INPUT ولاحظ مشكلة التعويم!'],
    example: 'arduinoButton', code: 'button',
    check: (ctx) => ctx.app.arduinoRT.running && /digitalRead/.test(ctx.app.getCode('ard')) && Object.values(ctx.track.btn).some((b) => b.onP && b.offR && b.ard),
  },
  {
    id: 'ard-pot', level: 'متوسط', mode: 'lab', title: 'المدخل التناظري: البوتنشيوميتر',
    theory: 'البوتنشيوميتر مقسم جهد: الطرفان على 5V و GND، والطرف الأوسط يعطي جهداً بينهما. analogRead يحوّل 0–5V إلى 0–1023 (محول 10-bit).',
    steps: ['وصّل الطرفين بـ5V و GND والأوسط بـA0.', 'حمّل مثال «قراءة البوتنشيوميتر» وشغّله.', 'حرّك المقبض من لوحة الخصائص وراقب «الشاشة التسلسلية».'],
    example: 'arduinoPot', code: 'pot',
    check: (ctx) => ctx.app.arduinoRT.running && /analogRead/.test(ctx.app.getCode('ard')) && ctx.app.serialLines() > 3 && ctx.lab.components.some((c) => c.type === 'pot' && hasWireBetween(ctx, ctx.lab.netOf(c.t[1]), 'ard:A')),
  },
  {
    id: 'ldr', level: 'متقدم', mode: 'lab', title: 'إنارة ليلية ذكية بحساس الضوء',
    theory: 'مقاومة الـLDR تنخفض مع زيادة الضوء. مع مقاومة ثابتة 10kΩ نكوّن مقسم جهد يقرأه A0. القرار في الكود: إذا القراءة أقل من حد معين → شغّل الإضاءة.',
    steps: ['ركّب LDR بين 5V و A0، ومقاومة 10kΩ بين A0 و GND.', 'حمّل مثال «حساس الضوء» وشغّله مع LED على D13.', 'غيّر الإضاءة المحيطة من لوحة خصائص الـLDR: ظلام → الـLED يضيء، إضاءة → ينطفئ.'],
    code: 'ldr',
    check: (ctx) => ctx.app.arduinoRT.running && ctx.track.ldrDark && ctx.track.ldrBright,
  },
  {
    id: 'traffic', level: 'متقدم', mode: 'lab', title: 'تحدي: إشارة مرور كاملة',
    theory: 'تنظيم البرنامج في دوال (مثل setLights) يجعل الكود أوضح. كل LED يحتاج مقاومته ومنفذه.',
    steps: ['ركّب 3 LEDs (أحمر، أصفر، أخضر) على المنافذ 12، 11، 10 مع مقاومات.', 'اكتب كود التسلسل: أحمر ← أخضر ← أصفر ← أحمر.', 'شغّل وتأكد أن كل لون أضاء.'],
    example: 'traffic', code: 'traffic',
    check: (ctx) => ctx.app.arduinoRT.running && ['red', 'yellow', 'green'].every((c) => ctx.track.colors.has(c)),
  },
  {
    id: 'pi-blink', level: 'متوسط', mode: 'lab', title: 'الراسبيري باي: GPIO مع بايثون',
    theory: 'منافذ الراسبيري تعمل على 3.3V وتتحمل ~16mA فقط لكل منفذ. انتبه: ترقيم BCM (GPIO17) يختلف عن رقم الدبوس الفعلي (11). مكتبة gpiozero هي الأسهل.',
    steps: ['وصّل الدبوس 11 (GPIO17) بمقاومة 330Ω ثم LED ثم GND (الدبوس 9).', 'افتح تبويب «راسبيري باي» وحمّل مثال «وميض LED بـ gpiozero».', 'شغّل (أول مرة يحمّل بايثون في المتصفح).'],
    example: 'piBlink', piCode: 'blink',
    check: (ctx) => ctx.app.piRT.running && Object.entries(ctx.track.toggles).some(([id, n]) => n >= 4 && ctx.track.by[id] === 'pi'),
  },
  {
    id: 'pi-button', level: 'متقدم', mode: 'lab', title: 'الراسبيري: أحداث الزر (when_pressed)',
    theory: 'بدلاً من الاستعلام المتكرر، gpiozero يسمح بربط دالة تُستدعى عند الضغط. Button يفعّل مقاومة السحب الداخلية تلقائياً.',
    steps: ['حمّل الدائرة «راسبيري: زر و LED».', 'حمّل الكود «زر + LED» وشغّله.', 'اضغط الزر وراقب الـLED والطرفية.'],
    example: 'piButton', piCode: 'button',
    check: (ctx) => ctx.app.piRT.running && Object.values(ctx.track.btn).some((b) => b.onP && b.offR && b.pi),
  },
  {
    id: 'pi-volt', level: 'متقدم', mode: 'lab', title: 'خطر 5V على الراسبيري',
    theory: 'منطق الراسبيري 3.3V. توصيل 5V (مثلاً من حساس أو من الأردوينو) مباشرة على GPIO يتلف المعالج. الحل: مقسم جهد أو محوّل مستوى (Level Shifter).',
    steps: ['شغّل كود يجعل GPIO17 = HIGH.', 'بالملتيميتر: الأحمر على الدبوس 11 والأسود على GND (الدبوس 9) — لازم تقرأ ~3.3V.', 'اسأل المساعد: كيف أوصل حساس 5V بالراسبيري بأمان؟'],
    check: (ctx) => { const r = ctx.lab.meterReading(); return r && r.v != null && /GPIO/.test(r.red) && /GND/.test(r.black || '') && r.v > 3.0 && r.v < 3.4; },
  },
  {
    id: 'solder-1', level: 'مبتدئ', mode: 'solder', title: 'اللحام: أول 4 نقاط ممتازة',
    theory: 'القاعدة الذهبية: سخّن الوسادة والساق معاً 1–2 ثانية، ثم أدخل القصدير على الوسادة (لا على الرأس)، أبعد القصدير ثم الكاوية. النتيجة المثالية: مخروط لامع مقعر مثل «البركان».',
    steps: ['اضبط الحرارة 330–360°C للقصدير بالرصاص.', 'اضغط مطولاً على وسادة لتسخينها، وبعد ثانية اضغط «قصدير» مطولاً (أو مفتاح المسافة).', 'كرر على 4 نقاط واحصل على 80+ في كل منها.'],
    check: (ctx) => ctx.app.solder.joints.filter((j) => (j.score || 0) >= 80).length >= 4,
  },
  {
    id: 'solder-2', level: 'متقدم', mode: 'solder', title: 'اللحام الاحترافي: اللوحة كاملة بدون جسور',
    theory: 'نقاط الهيدر J1 متقاربة (2.54mm) — زيادة القصدير تسبب جسراً (قصر). نظّف الرأس بانتظام، والقصدير الخالي من الرصاص يحتاج حرارة أعلى.',
    steps: ['الحم كل النقاط العشر.', 'لا جسور، ولا لحام بارد.', 'متوسط الدرجات 85+.'],
    check: (ctx) => { const s = ctx.app.solder.summary(); return s.done === s.total && s.average >= 85 && !ctx.app.solder.joints.some((j) => j.bridged); },
  },
];

export function newTracker() {
  return { toggles: {}, last: {}, by: {}, btn: {}, burnedLed: false, midBright: false, colors: new Set(), ldrDark: false, ldrBright: false };
}

/** يُستدعى بعد كل محاكاة لتحديث سجل السلوك */
export function track(tr, app, res) {
  const lab = app.lab;
  const ard = app.arduinoRT.running, pi = app.piRT.running;
  const pressed = lab.components.filter((c) => c.type === 'button' && c.props.pressed);
  const anyBtn = lab.components.some((c) => c.type === 'button');
  for (const c of lab.components) {
    if (c.type !== 'led') continue;
    if (c.burned) { tr.burnedLed = true; continue; }
    const st = res.comp[c.id]; if (!st) continue;
    const on = st.active;
    if (tr.last[c.id] !== undefined && tr.last[c.id] !== on && (ard || pi)) { tr.toggles[c.id] = (tr.toggles[c.id] || 0) + 1; tr.by[c.id] = ard ? 'ard' : 'pi'; }
    tr.last[c.id] = on;
    if (on && st.brightness > 0.12 && st.brightness < 0.8 && app.lab.srcList?.some((s) => s.duty)) tr.midBright = true;
    if (on && (ard || pi)) tr.colors.add(c.props.color);
    if (anyBtn) {
      const b = (tr.btn[c.id] ||= {});
      if (pressed.length && on) { b.onP = true; b.ard ||= ard; b.pi ||= pi; }
      if (!pressed.length && !on && b.onP) { b.offR = true; }
    }
    if (lab.components.some((k) => k.type === 'ldr') && ard) {
      if (lab.light < 0.3 && on) tr.ldrDark = true;
      if (lab.light > 0.7 && !on && tr.ldrDark) tr.ldrBright = true;
    }
  }
}

export function ledResistor(v, color, mA) {
  const vf = LED_COLORS[color].vf;
  const r = (v - vf) / (mA / 1000);
  const E12 = [10, 12, 15, 18, 22, 27, 33, 39, 47, 56, 68, 82];
  let best = null;
  for (let d = 1; d <= 1e5; d *= 10) for (const e of E12) { const x = e * d; if (x >= r && (best === null || x < best)) best = x; }
  return { exact: r, standard: best, power: (mA / 1000) ** 2 * (best || r) };
}
