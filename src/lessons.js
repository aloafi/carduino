// ومضة — الدروس العملية الموجّهة: المدرب يجهّز القطع ويوري، والمتدرب يطبّق بنفسه
import { LED_COLORS } from './sim.js';

// ———————————————————————————— أدوات التحقق
const nets = (ctx, ts) => ts.map(ctx.lab.netOf);
const POLAR = { led: true, buzzer: true };
/** يتحقق أن قطعة من نوع معين موصولة «كهربائياً» مثل الهدف (أي فتحة في نفس العمود مقبولة) */
export function placedLike(ctx, type, target, props = {}) {
  const want = nets(ctx, target);
  return ctx.lab.components.some((c) => {
    if (c.type !== type || c.burned) return false;
    if (props.color && c.props.color !== props.color) return false;
    if (props.ohms && c.props.ohms !== props.ohms) return false;
    const got = nets(ctx, c.t);
    if (type === 'pot') return got[1] === want[1] && new Set([got[0], got[2]]).size === 2 && [got[0], got[2]].every((n) => n === want[0] || n === want[2]);
    if (POLAR[type]) return got[0] === want[0] && got[1] === want[1];
    return (got[0] === want[0] && got[1] === want[1]) || (got[0] === want[1] && got[1] === want[0]);
  });
}
const ledOnAny = (ctx) => ctx.lab.components.some((c) => c.type === 'led' && ctx.res?.comp[c.id]?.active);
const meterOn = (ctx, a, b, lo, hi) => {
  const m = ctx.lab.meter; if (!m.red || !m.black) return false;
  const r = ctx.lab.meterReading(); if (r?.v == null) return false;
  const na = ctx.lab.netOf(m.red), nb = ctx.lab.netOf(m.black);
  return na === ctx.lab.netOf(a) && nb === ctx.lab.netOf(b) && r.v >= lo && r.v <= hi;
};
const code = (ctx, k) => ctx.app.getCode(k).replace(/\/\/[^\n]*/g, '').replace(/#[^\n]*/g, '');
const W = (a, b, color = 'yellow') => ({ type: 'wire', t: [a, b], props: { color } });

// ———————————————————————————— قوالب الكود
const BLINK = `// برنامج الوميض — أول برنامج لكل مبرمج أردوينو
const int ledPin = 13;      // المنفذ الموصول بالـLED

void setup() {
  pinMode(ledPin, OUTPUT);  // نجهّز المنفذ كمخرج
}

void loop() {
  digitalWrite(ledPin, HIGH);  // تشغيل: 5V
  delay(1000);                 // انتظر ثانية
  digitalWrite(ledPin, LOW);   // إطفاء: 0V
  delay(1000);
}
`;
const BUTTON = `// قراءة زر مع مقاومة السحب الداخلية
const int buttonPin = 2;
const int ledPin = 13;

void setup() {
  pinMode(buttonPin, INPUT_PULLUP);  // الراحة = HIGH، الضغط = LOW
  pinMode(ledPin, OUTPUT);
}

void loop() {
  if (digitalRead(buttonPin) == ____) {   // ← اكتب الحالة عند الضغط
    digitalWrite(ledPin, HIGH);
  } else {
    digitalWrite(ledPin, LOW);
  }
}
`;
const DIMMER = `// البوتنشيوميتر يتحكم في سطوع الـLED
void setup() {
  pinMode(9, OUTPUT);
  Serial.begin(9600);
}

void loop() {
  int value = analogRead(A0);                    // 0 – 1023
  int bright = map(value, 0, 1023, 0, ____);     // ← أقصى قيمة لـ PWM؟
  analogWrite(9, bright);
  Serial.println(value);
  delay(20);
}
`;
const PI_BLINK = `# وميض LED من الراسبيري باي بلغة بايثون
from gpiozero import LED
from time import sleep

led = LED(__)     # ← اكتب رقم GPIO (ترقيم BCM) للدبوس 11

while True:
    led.on()
    print("ON")
    sleep(0.5)
    led.off()
    print("OFF")
    sleep(0.5)
`;

// ———————————————————————————— الدروس
export const LESSONS = [
  {
    id: 'first-circuit', emoji: '💡', level: 'مبتدئ', mode: 'lab', minutes: 5,
    title: 'أول دائرة: نولّع LED',
    goal: 'تبني دائرة مغلقة من البطارية إلى LED وتفهم ليش نحتاج المقاومة.',
    parts: [{ type: 'resistor', props: { ohms: 470 }, count: 1 }, { type: 'led', props: { color: 'red' }, count: 1 }],
    setup: { battery: { v: 9 }, components: [] },
    steps: [
      { say: 'هذي بطارية 9 فولت. أول خطوة ننقل الطاقة للبريدبورد عن طريق «خطوط الطاقة» الطويلة على الأطراف.', do: 'اختر أداة «سلك» ثم وصّل قطب البطارية الموجب (+) بخط الموجب الأحمر في الأسفل.', focus: 'battery', ghost: W('bat:+', 'bb:bp1', 'red'), check: (c) => placedLike(c, 'wire', ['bat:+', 'bb:bp1']), hint: 'انقر على القطب + فوق البطارية، ثم انقر أي فتحة في الخط الأحمر (+) أسفل البريدبورد.' },
      { say: 'ممتاز! الحين نوصّل السالب. اللون الأسود للسالب عادة متعارف عليه بين المهندسين.', do: 'وصّل قطب البطارية السالب (−) بخط السالب الأزرق.', focus: 'battery', ghost: W('bat:-', 'bb:bn1', 'black'), check: (c) => placedLike(c, 'wire', ['bat:-', 'bb:bn1']) },
      { say: 'جهّزت لك في الصينية مقاومة 470Ω (أصفر-بنفسجي-بني). المقاومة تحدّ من التيار عشان ما يحترق الـLED.', do: 'خذ المقاومة من الصينية وركّبها: طرف في خط الموجب، والطرف الثاني في العمود 10.', focus: 'breadboard', ghost: { type: 'resistor', t: ['bb:bp8', 'bb:j10'], props: { ohms: 470 } }, check: (c) => placedLike(c, 'resistor', ['bb:bp8', 'bb:j10']), hint: 'كل فتحات العمود الواحد (f إلى j) متصلة ببعض — مرّر الماوس فوق أي فتحة وشوف.' },
      { say: 'الـLED له اتجاه! الساق الطويلة هي الأنود (+) والقصيرة الكاثود (−)، وجهة الكاثود فيها حافة مسطّحة.', do: 'ركّب الـLED: أول نقرة (الموجب) في العمود 10، والثانية في العمود 11.', focus: 'breadboard', ghost: { type: 'led', t: ['bb:f10', 'bb:f11'], props: { color: 'red' } }, check: (c) => placedLike(c, 'led', ['bb:f10', 'bb:f11']), hint: 'أول فتحة تنقرها للـLED هي الموجب (+).' },
      { say: 'باقي شي واحد: التيار لازم يرجع للبطارية. الدائرة لازم تكون «مغلقة».', do: 'وصّل سلك من العمود 11 إلى خط السالب الأزرق.', focus: 'breadboard', ghost: W('bb:j11', 'bb:bn12', 'black'), check: (c) => ledOnAny(c), hint: 'السلك يبدأ من أي فتحة في العمود 11 (f–j) وينتهي في الخط الأزرق.' },
      { say: '🎉 ولّع! شايف النقاط الذهبية تمشي في الأسلاك؟ هذا اتجاه التيار الاصطلاحي من + إلى −.', do: 'اضغط على البطارية وغيّر جهدها إلى 5V، ولاحظ كيف يخف السطوع.', focus: 'battery', check: (c) => c.lab.battery.v === 5 && ledOnAny(c), hint: 'استخدم أداة «تحديد» واضغط على جسم البطارية، تطلع لك لوحة فيها الجهد.' },
      { say: 'التيار قلّ لأن الجهد قلّ — هذا قانون أوم: I = (V − 1.8) ÷ R.', do: 'اضغط على الـLED وشوف قراءة التيار الحيّة في لوحة الخصائص.', check: (c) => c.lab.components.find((x) => x.id === c.lab.selected)?.type === 'led' },
    ],
    outro: 'بنيت أول دائرة كاملة: مصدر ← مقاومة ← LED ← رجوع للمصدر. هذا المسار المغلق هو أساس كل الإلكترونيات.',
  },
  {
    id: 'ohm-meter', emoji: '🔬', level: 'مبتدئ', mode: 'lab', minutes: 6,
    title: 'الملتيميتر وقانون أوم عملياً',
    goal: 'تقيس الجهد بالملتيميتر الحقيقي وتتحقق من قانون أوم بيدك.',
    parts: [],
    setup: { battery: { v: 9 }, components: [W('bat:+', 'bb:bp1', 'red'), W('bat:-', 'bb:bn1', 'black'), { id: 'R1', type: 'resistor', t: ['bb:bp8', 'bb:j10'], props: { ohms: 470 } }, { id: 'LED1', type: 'led', t: ['bb:f10', 'bb:f11'], props: { color: 'red' } }, W('bb:j11', 'bb:bn12', 'black')].map((x, i) => ({ id: x.id || 'W' + (i + 1), ...x })) },
    steps: [
      { say: 'جهّزت لك دائرة الدرس السابق. على يمين الطاولة ملتيميتر رقمي — قرصه مضبوط على V⎓ (جهد مستمر).', do: 'اختر أداة «ملتيميتر» من الأدوات.', focus: 'dmm', check: (c) => c.lab.tool === 'meter' },
      { say: 'الجهد دائماً يُقاس بين نقطتين. المجس الأحمر على النقطة الأعلى جهداً، والأسود على المرجع.', do: 'ضع المجس الأحمر على خط الموجب (+) والأسود على خط السالب (−).', focus: 'breadboard', ghost: { type: 'mark', t: ['bb:bp14', 'bb:bn20'] }, check: (c) => meterOn(c, 'bb:bp14', 'bb:bn20', 7, 9.5), hint: 'انقر فتحة في الخط الأحمر أولاً (المجس الأحمر)، ثم فتحة في الخط الأزرق.' },
      { say: 'تقريباً 9V — جهد البطارية مع هبوط بسيط بسبب مقاومتها الداخلية.', do: 'الحين قس الجهد على المقاومة: الأحمر على خط الموجب، والأسود على العمود 10.', focus: 'breadboard', ghost: { type: 'mark', t: ['bb:bp14', 'bb:g10'] }, check: (c) => meterOn(c, 'bb:bp14', 'bb:g10', 5, 8.5) },
      { say: 'حوالي 7V على المقاومة. يعني التيار = 7 ÷ 470 ≈ 15mA. 👌', do: 'قس الجهد على الـLED نفسه: الأحمر على العمود 10، والأسود على العمود 11.', focus: 'breadboard', ghost: { type: 'mark', t: ['bb:g10', 'bb:g11'] }, check: (c) => meterOn(c, 'bb:g10', 'bb:g11', 1.5, 2.6) },
      { say: 'حوالي 2V فقط! هذا «الجهد الأمامي» للـLED، وهو شبه ثابت. 9V = 7V (مقاومة) + 2V (LED) — هذا قانون كيرشوف للجهد.', do: 'اختر «تحديد»، اضغط على المقاومة وغيّرها إلى 1kΩ وراقب السطوع.', focus: 'breadboard', check: (c) => c.lab.components.some((x) => x.type === 'resistor' && x.props.ohms === 1000) },
      { say: 'السطوع خفّ لأن التيار صار ≈ 7mA. القاعدة: مقاومة أكبر ← تيار أقل.', do: 'تحدّي: اختر قيمة مقاومة تخلي تيار الـLED بين 10 و 20mA.', check: (c) => c.lab.components.some((x) => x.type === 'led' && (c.res.comp[x.id]?.i || 0) >= 0.01 && c.res.comp[x.id].i <= 0.02) && !c.lab.components.some((x) => x.type === 'resistor' && x.props.ohms === 1000), hint: 'جرّب 470Ω أو 680Ω — استخدم حاسبة المقاومة إذا تبغى.' },
    ],
    outro: 'صرت تقيس مثل الفنيين: الجهد بين نقطتين، وتتحقق من قانون أوم وقانون كيرشوف بأرقام حقيقية.',
  },
  {
    id: 'button', emoji: '🔘', level: 'مبتدئ', mode: 'lab', minutes: 6,
    title: 'الزر الضغاط: تحكّم يدوي',
    goal: 'تركّب زر فوق القناة الوسطى وتفهم كيف يقطع ويوصل الدائرة.',
    parts: [{ type: 'button', props: {}, count: 1 }, { type: 'resistor', props: { ohms: 330 }, count: 1 }, { type: 'led', props: { color: 'green' }, count: 1 }],
    setup: { battery: { v: 9 }, components: [{ id: 'W1', ...W('bat:+', 'bb:tp1', 'red') }, { id: 'W2', ...W('bat:-', 'bb:tn2', 'black') }, { id: 'W3', ...W('bb:tn26', 'bb:bn26', 'black') }] },
    steps: [
      { say: 'جهّزت الطاقة على الخطوط العلوية، ووصلت السالب العلوي بالسفلي بسلك أسود.', do: 'خذ الزر وركّبه فوق القناة الوسطى: طرف في e15 والثاني في f15.', focus: 'breadboard', ghost: { type: 'button', t: ['bb:e15', 'bb:f15'] }, check: (c) => placedLike(c, 'button', ['bb:e15', 'bb:f15']), hint: 'القناة الوسطى تفصل النصفين — الزر يربطهم بس لما تضغطه.' },
      { say: 'الحين نوصّل الموجب لطرف الزر العلوي.', do: 'سلك من خط الموجب العلوي إلى العمود 15 (فوق).', focus: 'breadboard', ghost: W('bb:tp13', 'bb:a15', 'red'), check: (c) => placedLike(c, 'wire', ['bb:tp13', 'bb:a15']) },
      { say: 'الطرف السفلي للزر يكمل للمقاومة.', do: 'ركّب المقاومة 330Ω من العمود 15 (تحت) إلى العمود 19.', focus: 'breadboard', ghost: { type: 'resistor', t: ['bb:j15', 'bb:j19'], props: { ohms: 330 } }, check: (c) => placedLike(c, 'resistor', ['bb:j15', 'bb:j19']) },
      { say: 'ثم الـLED الأخضر — انتبه للاتجاه.', do: 'الـLED: الموجب في العمود 19، والسالب في العمود 20.', focus: 'breadboard', ghost: { type: 'led', t: ['bb:i19', 'bb:i20'], props: { color: 'green' } }, check: (c) => placedLike(c, 'led', ['bb:i19', 'bb:i20']) },
      { say: 'آخر توصيلة للأرضي.', do: 'سلك من العمود 20 إلى خط السالب السفلي.', focus: 'breadboard', ghost: W('bb:h20', 'bb:bn20', 'black'), check: (c) => placedLike(c, 'wire', ['bb:h20', 'bb:bn20']) },
      { say: 'الدائرة جاهزة لكنها «مفتوحة» — الزر قاطع المسار.', do: 'بأداة «تحديد»، اضغط مطولاً على الزر وشوف الـLED.', focus: 'breadboard', check: (c) => Object.values(c.track.btn).some((b) => b.onP), hint: 'اضغط واستمر ضاغط على غطاء الزر الأسود.' },
      { say: 'ولّع مع الضغط! 👏', do: 'اترك الزر وتأكد أن الـLED ينطفي.', check: (c) => Object.values(c.track.btn).some((b) => b.onP && b.offR) },
    ],
    outro: 'الزر مفتاح «مؤقت» (Momentary): يوصل بس وقت الضغط. هذا نفس مبدأ أزرار الريموت ولوحة المفاتيح.',
  },
  {
    id: 'ard-blink', emoji: '🟦', level: 'متوسط', mode: 'lab', minutes: 8,
    title: 'الأردوينو: أول برنامج Blink',
    goal: 'توصّل LED بمنفذ رقمي، تقرأ الكود، تعدّله بنفسك وتشوف النتيجة.',
    parts: [{ type: 'resistor', props: { ohms: 220 }, count: 1 }, { type: 'led', props: { color: 'green' }, count: 1 }],
    setup: { components: [] },
    steps: [
      { say: 'هذا أردوينو أونو، يشتغل من كابل USB. المنفذ 13 مخرج رقمي يعطي 5V أو 0V حسب الكود.', do: 'سلك من منفذ 13 في الأردوينو إلى العمود 6 (فوق).', focus: 'arduino', ghost: W('ard:D13', 'bb:a6', 'yellow'), check: (c) => placedLike(c, 'wire', ['ard:D13', 'bb:a6']), hint: 'المنفذ 13 في الصف العلوي من الأردوينو — مرّر فوقه وتشوف اسمه.' },
      { say: 'منافذ الأردوينو تتحمل 40mA كحد أقصى، فالمقاومة ضرورية.', do: 'ركّب المقاومة 220Ω من العمود 6 إلى العمود 10.', focus: 'breadboard', ghost: { type: 'resistor', t: ['bb:c6', 'bb:c10'], props: { ohms: 220 } }, check: (c) => placedLike(c, 'resistor', ['bb:c6', 'bb:c10']) },
      { say: 'الـLED الأخضر.', do: 'الموجب في العمود 10 والسالب في العمود 11.', focus: 'breadboard', ghost: { type: 'led', t: ['bb:d10', 'bb:d11'], props: { color: 'green' } }, check: (c) => placedLike(c, 'led', ['bb:d10', 'bb:d11']) },
      { say: 'الأرضي (GND) هو المرجع المشترك — بدونه ما فيه دائرة.', do: 'سلك من GND في الأردوينو إلى خط السالب العلوي.', focus: 'arduino', ghost: W('ard:GND1', 'bb:tn1', 'black'), check: (c) => placedLike(c, 'wire', ['ard:GND1', 'bb:tn1']) },
      { say: 'وأكمل من الـLED للأرضي.', do: 'سلك من العمود 11 إلى خط السالب العلوي.', focus: 'breadboard', ghost: W('bb:a11', 'bb:tn9', 'black'), check: (c) => placedLike(c, 'wire', ['bb:a11', 'bb:tn9']) },
      { say: 'التوصيل جاهز! الحين خلني أكتب لك الكود… ✍️ تابع معي سطر سطر.', do: 'اقرأ الكود: setup تشتغل مرة وحدة، وloop تتكرر للأبد.', typeCode: { tab: 'ard', code: BLINK }, check: (c) => c.guide.typed },
      { say: 'pinMode تجهّز المنفذ كمخرج، وdigitalWrite تشغّل وتطفي، وdelay تنتظر بالمللي ثانية (1000 = ثانية).', do: 'اضغط ▶ تشغيل لرفع الكود للأردوينو.', check: (c) => c.app.arduinoRT.running },
      { say: 'شايفه يومض كل ثانية؟ ولاحظ الـLED الصغير (L) على اللوحة — هو بعد موصول بالمنفذ 13.', do: 'دورك: خلّ الوميض أسرع — غيّر الرقمين 1000 إلى 200، ثم اضغط ▶ تشغيل مرة ثانية.', check: (c) => (code(c, 'ard').match(/delay\s*\(\s*200\s*\)/g) || []).length >= 2 && c.app.arduinoRT.running && c.app.arduinoRT.code === c.app.getCode('ard'), hint: 'عدّل في المحرر مباشرة: delay(1000) ← delay(200) في السطرين.' },
    ],
    outro: 'برمجت أول متحكم دقيق! كل جهاز ذكي يبدأ من نفس الفكرة: مخرج رقمي + توقيت.',
  },
  {
    id: 'ard-button', emoji: '👆', level: 'متوسط', mode: 'lab', minutes: 8,
    title: 'الأردوينو يقرأ زر (INPUT_PULLUP)',
    goal: 'تفهم المدخل العائم ومقاومة السحب الداخلية وتكمل الكود بنفسك.',
    parts: [{ type: 'button', props: {}, count: 1 }],
    setup: { components: [W('ard:D13', 'bb:a6', 'yellow'), { type: 'resistor', t: ['bb:c6', 'bb:c10'], props: { ohms: 220 } }, { type: 'led', t: ['bb:d10', 'bb:d11'], props: { color: 'red' } }, W('ard:GND1', 'bb:tn1', 'black'), W('bb:a11', 'bb:tn9', 'black'), W('bb:tn26', 'bb:bn26', 'black')].map((x, i) => ({ id: x.type === 'wire' ? 'W' + (i + 1) : x.type === 'led' ? 'LED1' : 'R1', ...x })) },
    steps: [
      { say: 'دائرة الـLED على المنفذ 13 جاهزة. الحين نضيف زر يقرأه الأردوينو.', do: 'ركّب الزر فوق القناة: e18 و f18.', focus: 'breadboard', ghost: { type: 'button', t: ['bb:e18', 'bb:f18'] }, check: (c) => placedLike(c, 'button', ['bb:e18', 'bb:f18']) },
      { say: 'طرف الزر الأول يروح لمنفذ رقمي — نستخدم المنفذ 2.', do: 'سلك من المنفذ 2 إلى العمود 18 (فوق).', focus: 'arduino', ghost: W('ard:D2', 'bb:a18', 'blue'), check: (c) => placedLike(c, 'wire', ['ard:D2', 'bb:a18']) },
      { say: 'والطرف الثاني للأرضي. يعني الضغط يسحب المنفذ إلى 0V.', do: 'سلك من العمود 18 (تحت) إلى خط السالب السفلي.', focus: 'breadboard', ghost: W('bb:j18', 'bb:bn16', 'black'), check: (c) => placedLike(c, 'wire', ['bb:j18', 'bb:bn16']) },
      { say: 'لاحظ: وقت ما يكون الزر مضغوط، المنفذ ما هو موصول بشي = «عائم» ويقرأ عشوائي. الحل INPUT_PULLUP: مقاومة داخلية تسحبه لـ5V. خلني أكتب الكود…', do: 'تابع الكود — فيه فراغ ____ لازم تكمله أنت.', typeCode: { tab: 'ard', code: BUTTON }, check: (c) => c.guide.typed },
      { say: 'مع PULLUP: الراحة = HIGH، والضغط يوصل المنفذ بالأرضي…', do: 'اكتب مكان ____ الحالة الصحيحة عند الضغط (HIGH أو LOW)، ثم ▶ تشغيل.', check: (c) => /digitalRead\s*\(\s*buttonPin\s*\)\s*==\s*LOW/.test(code(c, 'ard')) && c.app.arduinoRT.running, hint: 'الضغط يوصل المنفذ بالـGND = صفر فولت = LOW.', wrongCode: (c) => /==\s*HIGH/.test(code(c, 'ard')) && c.app.arduinoRT.running ? 'مع HIGH بيصير الـLED شغّال وقت الراحة — عكس المطلوب. فكّر: الضغط يوصل المنفذ بأي جهد؟' : null },
      { say: 'الكود شغّال 👌', do: 'اضغط الزر في المشهد مطولاً وشوف الـLED يستجيب.', focus: 'breadboard', check: (c) => Object.values(c.track.btn).some((b) => b.onP && b.ard) },
    ],
    outro: 'تعلّمت أهم فكرة في المداخل الرقمية: لا تخلّي المدخل عائم أبداً — استخدم PULLUP أو مقاومة سحب خارجية 10kΩ.',
  },
  {
    id: 'ard-dimmer', emoji: '🎛️', level: 'متقدم', mode: 'lab', minutes: 10,
    title: 'مُخفّت إضاءة: بوتنشيوميتر + PWM',
    goal: 'تقرأ إشارة تناظرية وتحوّلها لسطوع باستخدام map و analogWrite.',
    parts: [{ type: 'pot', props: { ohms: 10000 }, count: 1 }],
    setup: { components: [W('ard:D9', 'bb:a4', 'green'), { type: 'resistor', t: ['bb:c4', 'bb:c8'], props: { ohms: 220 } }, { type: 'led', t: ['bb:d8', 'bb:d9'], props: { color: 'blue' } }, W('bb:a9', 'bb:tn8', 'black'), W('ard:GND1', 'bb:tn1', 'black')].map((x, i) => ({ id: x.type === 'wire' ? 'W' + (i + 1) : x.type === 'led' ? 'LED1' : 'R1', ...x })) },
    steps: [
      { say: 'جهّزت LED أزرق على المنفذ 9 (يدعم PWM — لاحظ علامة ~ جنبه). البوتنشيوميتر «مقسم جهد» بثلاث أرجل.', do: 'ركّب البوتنشيوميتر بدءاً من e14 (يأخذ 14 و15 و16).', focus: 'breadboard', ghost: { type: 'pot', t: ['bb:e14', 'bb:e15', 'bb:e16'] }, check: (c) => placedLike(c, 'pot', ['bb:e14', 'bb:e15', 'bb:e16']) },
      { say: 'الطرف الأول يأخذ 5V…', do: 'سلك من منفذ 5V في الأردوينو إلى العمود 14.', focus: 'arduino', ghost: W('ard:5V', 'bb:a14', 'red'), check: (c) => placedLike(c, 'wire', ['ard:5V', 'bb:a14']) },
      { say: '…والطرف الثالث للأرضي.', do: 'سلك من GND (بجانب 5V) إلى العمود 16.', focus: 'arduino', ghost: W('ard:GND2', 'bb:a16', 'black'), check: (c) => placedLike(c, 'wire', ['ard:GND2', 'bb:a16']) },
      { say: 'الطرف الأوسط (Wiper) يعطي جهد بين 0 و5V حسب المقبض.', do: 'سلك من A0 إلى العمود 15.', focus: 'arduino', ghost: W('ard:A0', 'bb:a15', 'yellow'), check: (c) => placedLike(c, 'wire', ['ard:A0', 'bb:a15']) },
      { say: 'analogRead يرجع رقم من 0 إلى 1023 (محوّل 10-bit)، لكن analogWrite يقبل من 0 إلى 255 (8-bit). نحتاج نحوّل بين المقياسين…', do: 'تابع الكود — فيه فراغ مهم.', typeCode: { tab: 'ard', code: DIMMER }, check: (c) => c.guide.typed },
      { say: 'map تحوّل الرقم من مدى لمدى.', do: 'اكتب أقصى قيمة لـ analogWrite مكان ____ ثم ▶ تشغيل.', check: (c) => /map\s*\(\s*value\s*,\s*0\s*,\s*1023\s*,\s*0\s*,\s*255\s*\)/.test(code(c, 'ard')) && c.app.arduinoRT.running, hint: 'PWM في الأونو 8-bit = 2⁸ − 1.' },
      { say: 'الحين جرّب بيدك!', do: 'اضغط على البوتنشيوميتر وحرّك المقبض وشوف السطوع والقراءات في الشاشة التسلسلية.', focus: 'breadboard', check: (c) => c.track.midBright && c.track.potMoved, hint: 'بأداة «تحديد» اضغط على البوتنشيوميتر الأزرق، وحرّك المؤشر في اللوحة.' },
    ],
    outro: 'هذا بالضبط مبدأ مخفّت الإضاءة الذكي: مدخل تناظري ← معالجة ← مخرج PWM.',
  },
  {
    id: 'pi-blink', emoji: '🟩', level: 'متوسط', mode: 'lab', minutes: 8,
    title: 'الراسبيري باي: GPIO ببايثون',
    goal: 'تفرّق بين رقم الدبوس وترقيم BCM، وتبرمج GPIO ببايثون حقيقي.',
    parts: [{ type: 'resistor', props: { ohms: 330 }, count: 1 }, { type: 'led', props: { color: 'red' }, count: 1 }],
    setup: { components: [] },
    steps: [
      { say: 'الراسبيري كمبيوتر كامل، ومنافذه تشتغل على 3.3V فقط ⚠ وتتحمل ~16mA. الدبوس الفيزيائي 11 اسمه GPIO17.', do: 'سلك من الدبوس 11 في الراسبيري إلى العمود 25 (فوق).', focus: 'pi', ghost: W('pi:11', 'bb:a25', 'yellow'), check: (c) => placedLike(c, 'wire', ['pi:11', 'bb:a25']), hint: 'الدبابيس الفردية (1، 3، 5…) في الصف الداخلي. مرّر فوقها لتعرف الاسم.' },
      { say: 'مقاومة 330Ω مناسبة لـ3.3V.', do: 'ركّب المقاومة من العمود 25 إلى العمود 21.', focus: 'breadboard', ghost: { type: 'resistor', t: ['bb:c25', 'bb:c21'], props: { ohms: 330 } }, check: (c) => placedLike(c, 'resistor', ['bb:c25', 'bb:c21']) },
      { say: 'انتبه: التيار جاي من اليمين هالمرة.', do: 'الـLED: الموجب في العمود 21، والسالب في العمود 20.', focus: 'breadboard', ghost: { type: 'led', t: ['bb:d21', 'bb:d20'], props: { color: 'red' } }, check: (c) => placedLike(c, 'led', ['bb:d21', 'bb:d20']) },
      { say: 'الدبوس 9 أرضي (GND).', do: 'سلك من الدبوس 9 إلى خط السالب العلوي.', focus: 'pi', ghost: W('pi:9', 'bb:tn28', 'black'), check: (c) => placedLike(c, 'wire', ['pi:9', 'bb:tn28']) },
      { say: 'وأخيراً الـLED للأرضي.', do: 'سلك من العمود 20 إلى خط السالب العلوي.', focus: 'breadboard', ghost: W('bb:a20', 'bb:tn19', 'black'), check: (c) => placedLike(c, 'wire', ['bb:a20', 'bb:tn19']) },
      { say: 'الحين بايثون… أكتب لك الكود بمكتبة gpiozero.', do: 'تابع الكود — فيه فراغ __ لرقم المنفذ.', typeCode: { tab: 'pi', code: PI_BLINK }, check: (c) => c.guide.typed },
      { say: 'gpiozero تستخدم ترقيم BCM (اسم GPIO) مو رقم الدبوس الفيزيائي.', do: 'اكتب الرقم الصحيح مكان __ ثم ▶ تشغيل.', check: (c) => /LED\s*\(\s*17\s*\)/.test(code(c, 'pi')) && c.app.piRT.running && c.track.toggles > 1, hint: 'الدبوس 11 = GPIO17.', wrongCode: (c) => /LED\s*\(\s*11\s*\)/.test(code(c, 'pi')) && c.app.piRT.running ? 'كتبت 11 (رقم الدبوس) — gpiozero يبغى رقم BCM. الدبوس 11 اسمه GPIO17.' : null },
    ],
    outro: 'تقدر الحين تتحكم بالعالم الحقيقي من بايثون. الفرق المهم بين الأردوينو والراسبيري: 5V مقابل 3.3V.',
  },
  {
    id: 'solder-basics', emoji: '🔥', level: 'مبتدئ', mode: 'solder', minutes: 6,
    title: 'اللحام: نقطة مثالية «بركان لامع»',
    goal: 'تتعلم التسلسل الصحيح: حرارة ← تنظيف ← تسخين ← قصدير ← تبريد.',
    parts: [],
    steps: [
      { say: 'هذي محطة لحام حقيقية. للقصدير بالرصاص 60/40 الحرارة المثالية 320–360°C.', do: 'اضبط حرارة الكاوية بين 320 و 360°C من لوحة المحطة.', check: (c) => c.app.solder.setTemp >= 320 && c.app.solder.setTemp <= 360 },
      { say: 'انتظر الكاوية لين توصل الحرارة — راقب شاشة المحطة.', do: 'انتظر حتى تتجاوز حرارة الرأس 300°C.', check: (c) => c.app.solder.tipTemp > 300 },
      { say: 'الرأس المتأكسد ما ينقل الحرارة. المحترفين ينظفونه قبل كل نقطة.', do: 'اضغط «🧽 إسفنجة» تحت المحطة — تمسح الرأس على الإسفنجة المبللة.', check: (c) => c.app.solder.cleanCount > 0 },
      { say: 'السر: سخّن الوسادة النحاسية والساق معاً، مو القصدير.', do: 'اضغط مطولاً على الوسادة المضيئة (R1-1) واستمر لين تسخن.', solderPad: 0, check: (c) => c.app.solder.joints[0].temp > 230, hint: 'ثبّت الضغط على الوسادة المضيئة 1–2 ثانية.' },
      { say: 'الحين أدخل القصدير على الوسادة وأنت لا تزال ماسك الكاوية.', do: 'وأنت ضاغط على الوسادة، اضغط «قصدير» (أو مسطرة المسافة) ثانية تقريباً.', solderPad: 0, check: (c) => c.app.solder.joints[0].solder > 0.75 },
      { say: 'ارفع القصدير ثم الكاوية، ولا تحرك القطعة وهي تبرد.', do: 'اترك وانتظر النقطة تبرد وتتقيّم.', solderPad: 0, check: (c) => c.app.solder.joints[0].score != null },
      { say: 'شوف شكلها وتقييمها في القائمة. الحين دورك بدون مساعدة!', do: 'الحم النقطة R1-2 واحصل على 80 أو أكثر.', solderPad: 1, check: (c) => (c.app.solder.joints[1].score || 0) >= 80, hint: 'نفس التسلسل: سخّن 1–2 ثانية ← قصدير ثانية ونص ← ارفع.' },
    ],
    outro: 'أتقنت التسلسل الذهبي للحام. النقطة الممتازة لامعة، مقعّرة، وتغطي الوسادة كاملة.',
  },
  {
    id: 'solder-project', emoji: '🛠️', level: 'متوسط', mode: 'solder', project: 'push-led', minutes: 12,
    title: 'مشروعك الأول: مصباح بزر على PCB',
    goal: 'تبني دائرة حقيقية على لوحة PCB: تركيب القطع بالاتجاه الصحيح ← لحام ← قص ← تشغيل.',
    parts: [],
    steps: [
      { say: 'هذي لوحة PCB حقيقية. الطباعة البيضاء (Silkscreen) تقول لك وين تروح كل قطعة واتجاهها.', do: 'اختر «طرفية 9V» من الكيس، ثم انقر وسادتها في مكان J1.', check: (c) => c.app.solder.parts.J1?.placed },
      { say: 'الزر اللمسي له 4 أرجل، كل رجلين متقابلتين موصولتين من الداخل.', do: 'ركّب الزر في مكان SW1.', check: (c) => c.app.solder.parts.SW1?.placed },
      { say: 'المقاومة ما لها اتجاه. لاحظ الألوان: أصفر-بنفسجي-بني = 470Ω.', do: 'ركّب المقاومة في مكان R1.', check: (c) => c.app.solder.parts.R1?.placed },
      { say: 'الـLED له اتجاه! في الرسمة، الخط المستقيم والوسادة المربعة = الكاثود (−) الرجل القصيرة.', do: 'ركّب الـLED: انقر الوسادة المربعة أولاً.', check: (c) => c.app.solder.parts.D1?.placed && !c.app.solder.parts.D1.reversed, wrongCode: (c) => c.app.solder.parts.D1?.placed && c.app.solder.parts.D1.reversed ? 'الـLED انركب مقلوب! انقر عليه يرجع للكيس، وركّبه بالنقر على الوسادة المربعة أولاً.' : null },
      { say: 'كل القطع في مكانها. اللحام يكون من الوجه الخلفي حيث تطلع الأرجل.', do: 'اضغط «اقلب اللوحة وابدأ اللحام».', check: (c) => c.app.solder.phase === 'solder' && c.app.solder.flipped },
      { say: 'الحين الجد! نفس التقنية: سخّن ← قصدير ← ارفع. وانتبه لنقاط الزر المتقاربة.', do: 'الحم كل النقاط — لازم كل نقطة 60 أو أكثر.', check: (c) => c.app.solder.joints.length > 0 && c.app.solder.joints.every((j) => (j.score || 0) >= 60), hint: 'إذا نقطة ضعيفة: سخّنها من جديد وأضف قليل قصدير، أو اشفطها وابدأ.' },
      { say: 'لحام نظيف 👌 الأرجل الطويلة لازم تنقص عشان ما تلمس شي وتسبب قصر.', do: 'اضغط «التالي: قص الأرجل» وقص أرجل المقاومة والـLED.', check: (c) => { const s = c.app.solder; return s.phase === 'trim' && s.joints.filter((j) => ['resistor', 'led'].includes(s.parts[j.ref].def.type)).every((j) => j.trimmed); } },
      { say: 'فلكس الصنوبر يترك بقايا صفراء لزجة تمتص الرطوبة مع الوقت. المصانع تنظفها بالكحول IPA.', do: 'اضغط «التالي: التنظيف بالكحول» وافرك النقاط بالفرشاة (اضغط واسحب) لين تختفي البقايا.', check: (c) => { const s = c.app.solder; return s.phase === 'clean' && s.joints.every((j) => j.sj.residue <= 0.04); }, hint: 'حرّك الفرشاة فوق كل النقاط وأنت ضاغط — الشريط يوضح كم باقي.' },
      { say: 'لحظة الحقيقة ⚡', do: 'اضغط «التالي: الاختبار»، وصّل البطارية ثم شغّل.', check: (c) => c.app.solder.powerOn },
      { say: 'الدائرة مشغّلة… لكن الزر قاطعها.', do: 'اضغط مطولاً على الزر SW1 في اللوحة وشوف الـLED!', check: (c) => (c.app.solder.parts.D1?.ledMat?.emissiveIntensity || 0) > 0.5 },
    ],
    outro: 'بنيت أول جهاز إلكتروني حقيقي بيدك من الصفر! نفس الخطوات تُستخدم في المصانع ومعامل الهواة حول العالم.',
  },
  {
    id: 'traffic', emoji: '🚦', level: 'متقدم', mode: 'lab', minutes: 15, challenge: true,
    title: 'تحدّي: إشارة مرور كاملة',
    goal: 'بدون أشباح ولا عرض — تبني وتبرمج إشارة مرور من الصفر.',
    parts: [{ type: 'led', props: { color: 'red' }, count: 1 }, { type: 'led', props: { color: 'yellow' }, count: 1 }, { type: 'led', props: { color: 'green' }, count: 1 }, { type: 'resistor', props: { ohms: 220 }, count: 3 }],
    setup: { components: [] },
    steps: [
      { say: 'هذا تحدّي حر 🏆 القطع في الصينية، والمحرر فاضي لك.', do: 'وصّل 3 LEDs على المنافذ 12 و11 و10 (كل واحد بمقاومة) واكتب كود يشغّل: أحمر ← أخضر ← أصفر.', check: (c) => c.app.arduinoRT.running && ['red', 'yellow', 'green'].every((x) => c.track.colors.has(x)), hint: 'اكتب دالة setLights(r, y, g) تسهّل عليك. واسأل ومضة إذا علقت.' },
    ],
    outro: 'بنيت نظام تحكم كامل من الصفر. 🚦 هذا نفس منطق إشارات المرور الحقيقية (لكن مع حساسات).',
  },
];

// ———————————————————————————— متتبّع السلوك
export function newTracker() {
  return { toggles: 0, last: {}, btn: {}, burnedLed: false, midBright: false, colors: new Set(), potMoved: false, potStart: null };
}
export function track(tr, app, res) {
  const lab = app.lab;
  const ard = app.arduinoRT.running, pi = app.piRT.running;
  const pressed = lab.components.some((c) => c.type === 'button' && c.props.pressed);
  for (const c of lab.components) {
    if (c.type === 'pot') { if (tr.potStart == null) tr.potStart = c.props.pos; else if (Math.abs(c.props.pos - tr.potStart) > 0.15) tr.potMoved = true; }
    if (c.type !== 'led') continue;
    if (c.burned) { tr.burnedLed = true; continue; }
    const st = res.comp[c.id]; if (!st) continue;
    const on = st.active;
    if (tr.last[c.id] !== undefined && tr.last[c.id] !== on && (ard || pi)) tr.toggles++;
    tr.last[c.id] = on;
    if (on && st.brightness > 0.1 && st.brightness < 0.85 && lab.srcList?.some((s) => s.duty)) tr.midBright = true;
    if (on && (ard || pi)) tr.colors.add(c.props.color);
    const b = (tr.btn[c.id] ||= {});
    if (pressed && on) { b.onP = true; b.ard ||= ard; b.pi ||= pi; }
    if (!pressed && !on && b.onP) b.offR = true;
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
