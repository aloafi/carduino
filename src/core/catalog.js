// ومضة — سجل القطع الموحّد: كل قطعة قابلة للاختيار لها هوية، فئة، وصف، أطراف، وسلوك محاكاة فعلي.
// لا نضيف هنا إلا قطعاً تشتغل فعلاً في المحاكي.
export const CATS = { basic: 'أساسية', sensor: 'حساسات', output: 'مخرجات', motion: 'حركة', display: 'شاشات', tool: 'أدوات' };

/** kind: tool = تُوضع على البريدبورد بأداة، mod = وحدة تُضاف للطاولة */
export const CATALOG = [
  { id: 'wire', quality: 'C', model: 'نموذج إجرائي: عازل PVC وطرف ذكر؛ القطر تقريبي', kind: 'tool', cat: 'basic', name: 'سلك توصيل', desc: 'يوصل نقطتين: بريدبورد، أردوينو، راسبيري، بطارية', pins: ['طرف 1', 'طرف 2'], sim: 'موصل مثالي' },
  { id: 'resistor', quality: 'B', model: 'KiCad R_Axial_DIN0207: جسم 6.3×⌀2.5mm وتباعد 10.16mm — مقاس داخل الملف', kind: 'tool', cat: 'basic', name: 'مقاومة', desc: 'تحدّ التيار — 220Ω لحماية الـLED', pins: ['طرف 1', 'طرف 2'], sim: 'قانون أوم، حرارة واحتراق عند تجاوز ¼ واط', tags: 'resistor ohm مقاومه' },
  { id: 'led', quality: 'B', model: 'KiCad LED_D5.0mm: حافة ⌀5.8mm وتباعد 2.54mm — مقاس داخل الملف', kind: 'tool', cat: 'output', name: 'LED', desc: 'يضيء لما يمر التيار من + (الرجل الطويلة) إلى −', pins: ['أنود +', 'كاثود −'], sim: 'دايود بجهد أمامي حسب اللون، سطوع حسب التيار، يحترق فوق 30mA', tags: 'led light ضوء ليد' },
  { id: 'button', quality: 'B', model: 'KiCad SW_PUSH_6mm: جسم 6×6mm — مقاس داخل الملف', kind: 'tool', cat: 'basic', name: 'زر ضغاط', desc: 'يوصل الدائرة وقت الضغط', pins: ['طرف 1', 'طرف 2'], sim: 'مفتاح مفتوح/مغلق بالضغط', tags: 'button switch زر' },
  { id: 'buzzer', quality: 'B', model: 'KiCad Buzzer_12x9.5 RM7.6: ⌀12mm — مقاس داخل الملف', kind: 'tool', cat: 'output', name: 'طنّان', desc: 'يصدر صوتاً — يعزف نغمات بـ tone()', pins: ['+', '−'], sim: 'حمل كهربائي + صوت فعلي بالتردد', tags: 'buzzer sound صوت' },
  { id: 'pot', quality: 'B', model: 'KiCad Bourns 3296W: 9.53×4.83mm — مقاس داخل الملف', kind: 'tool', cat: 'basic', name: 'مقاومة متغيرة', desc: 'مقبض يغيّر الجهد على الطرف الأوسط', pins: ['طرف 1', 'المنزلق', 'طرف 3'], sim: 'مقسّم جهد حسب موضع المقبض', tags: 'potentiometer pot مقاومه متغيره' },
  { id: 'ldr', quality: 'B', model: 'KiCad R_LDR_5.1x4.3mm — مقاس داخل الملف', kind: 'tool', cat: 'sensor', name: 'حساس ضوء LDR', desc: 'مقاومته تقل كل ما زاد الضوء', pins: ['طرف 1', 'طرف 2'], sim: 'مقاومة تتغير مع شدة الضوء', tags: 'ldr light sensor ضوء' },
  { id: 'servo', quality: 'C', model: 'نموذج إجرائي بنسب SG90 التقريبية', kind: 'mod', cat: 'motion', name: 'سيرفو SG90', desc: 'محرك يتحرك لزاوية 0–180°', pins: ['GND', 'VCC 5V', 'SIG'], sim: 'زاوية من Servo.write، يحتاج 4.2V على الأقل', tags: 'servo motor محرك' },
  { id: 'hcsr04', quality: 'C', model: 'نموذج إجرائي بنسب HC-SR04 التقريبية', kind: 'mod', cat: 'sensor', name: 'حساس مسافة', desc: 'HC-SR04: يقيس المسافة بموجات فوق صوتية', pins: ['VCC', 'TRIG', 'ECHO', 'GND'], sim: 'pulseIn يرجع زمن الصدى حسب المسافة', tags: 'ultrasonic distance hc-sr04 مسافه' },
  { id: 'lcd', quality: 'C', model: 'نموذج إجرائي لشاشة 16×2 مع لوحة I2C — تقريبي', kind: 'mod', cat: 'display', name: 'شاشة LCD', desc: 'سطرين × 16 حرف عبر I2C', pins: ['GND', 'VCC', 'SDA', 'SCL'], sim: 'LiquidCrystal_I2C: print / setCursor / clear', tags: 'lcd display screen شاشه' },
  { id: 'tmp36', quality: 'C', model: 'لوحة صغيرة إجرائية بحزمة TO-92 — تقريبي', kind: 'mod', cat: 'sensor', name: 'حساس حرارة', desc: 'TMP36: الجهد = 0.5V + 10mV لكل درجة', pins: ['VCC', 'OUT', 'GND'], sim: 'جهد تماثلي حسب الحرارة', tags: 'temperature tmp36 حراره' },
  { id: 'pir', quality: 'C', model: 'نموذج إجرائي لـ HC-SR501 — تقريبي', kind: 'mod', cat: 'sensor', name: 'حساس حركة', desc: 'PIR: يطلع HIGH لما يحس بحركة', pins: ['VCC', 'OUT', 'GND'], sim: 'خرج رقمي 3.3V عند الحركة', tags: 'pir motion حركه' },
  { id: 'meter', quality: 'C', model: 'أداة قياس إجرائية — تقريبي', kind: 'tool', cat: 'tool', name: 'ملتيميتر', desc: 'يقيس الجهد بين أي نقطتين', pins: ['مجس أحمر', 'مجس أسود'], sim: 'فرق الجهد الفعلي من المحاكي', tags: 'multimeter meter قياس' },
];
/** تصنيف الجودة: لا نخفي الفرق بين النماذج المقاسة والتقريبية
 *  A = مطابق لمخطط الشركة المصنّعة (لم نصنّف أي نموذج A بعد: يتطلب مقارنة بالمخطط الرسمي)
 *  B = مرجعي: أبعاد حزمة قياسية من مكتبة KiCad، مقاسة داخل ملف GLB (scripts/model_audit.py)
 *  C = تقريبي: نموذج إجرائي بنسب تقريبية */
export const QUALITY = { A: 'مطابق للمصنّع', B: 'مرجعي (KiCad)', C: 'تقريبي' };
export const byId = (id) => CATALOG.find((c) => c.id === id);
