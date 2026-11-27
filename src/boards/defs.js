// ومضة — بيانات اللوحات الثماني: المواصفات، القطع، المنافذ، والدرس
// الوحدة = 2.54mm (0.1in). x لليمين، z للأمام (نحو المشاهد). مركز اللوحة = الأصل.

const row = (names, x0, z, dx = 1) => names.map((n, i) => ({ name: n, x: x0 + i * dx, z }));

// ———————————————————————————— أردوينو أونو R3
const UNO = {
  id: 'uno', name: 'Arduino Uno R3', ar: 'أردوينو أونو', emoji: '🟦', W: 27, D: 21, color: '#0e7c86', silkColor: '#f4f6f6',
  family: 'avr', lang: 'arduino', logic: 5,
  tagline: 'لوحة البداية الكلاسيكية: متينة، 5V، وكل درس على الإنترنت مكتوب لها.',
  specs: { mcu: 'ATmega328P (8-bit AVR)', clock: '16 MHz', flash: '32 KB', ram: '2 KB', digital: '14', analog: '6 (10-bit)', pwm: '6', logicV: '5V', wireless: '—', usb: 'USB-B', lang: 'Arduino C++', vin: '7–12V (جاك أو VIN)', price: '≈ 27$ أصلية • 8$ نسخة', size: '68.6 × 53.4 mm' },
  headers: [
    { id: 'H1', female: true, pins: row(['SCL', 'SDA', 'AREF', 'GND', 'D13', 'D12', 'D11', 'D10', 'D9', 'D8'], -5.1, -9.5) },
    { id: 'H2', female: true, pins: row(['D7', 'D6', 'D5', 'D4', 'D3', 'D2', 'D1', 'D0'], 5.5, -9.5) },
    { id: 'H3', female: true, pins: row(['NC', 'IOREF', 'RESET', '3V3', '5V', 'GND', 'GND', 'VIN'], -1.5, 9.5) },
    { id: 'H4', female: true, pins: row(['A0', 'A1', 'A2', 'A3', 'A4', 'A5'], 7.5, 9.5) },
  ],
  holes: [[-8, 9.5], [-7.5, -9.5], [12.5, 7.5], [12.5, -3.5]],
  parts: [
    { id: 'usb', kind: 'usbB', x: -12.2, z: -5.0, rot: 0, asm: true, pol: true, name: 'منفذ USB-B', desc: 'يوصل الأونو بالكمبيوتر: يغذيها بـ5V ويرفع الكود ويفتح الشاشة التسلسلية.' },
    { id: 'jack', kind: 'jack', x: -11.6, z: 6.6, rot: 0, asm: true, pol: true, name: 'مقبس الطاقة (Barrel Jack)', desc: 'مدخل محوّل أو بطارية 7–12V. الموجب في الوسط. يمر على منظّم الجهد قبل ما يوصل للوحة.' },
    { id: 'mcu', kind: 'dip', n: 28, x: 6.2, z: 4.3, rot: 0, asm: true, pol: true, label: 'ATMEGA328P-PU', name: 'المعالج ATmega328P', desc: 'عقل الأونو: ينفّذ برنامجك. 32KB فلاش للكود و2KB ذاكرة. قابل للنزع واستبداله لأنه بحزمة DIP.' },
    { id: 'usbchip', kind: 'qfn', w: 2, d: 2, x: -5.6, z: -3.3, rot: 0, asm: true, pol: true, label: '16U2', name: 'شريحة USB ‏(ATmega16U2)', desc: 'تترجم بين USB والمنفذ التسلسلي للمعالج. هي اللي تخلي الكمبيوتر يشوف الأونو كمنفذ COM.' },
    { id: 'xtal', kind: 'xtalSmd', x: -8.2, z: -0.6, rot: 0, asm: true, name: 'كريستال 16MHz', desc: 'ساعة دقيقة لشريحة USB. تحدد سرعة نبضات الساعة؛ أي خلل فيها يخرب الاتصال.' },
    { id: 'reso', kind: 'resonator', x: 1.6, z: 6.1, rot: 0, name: 'رنّان 16MHz للمعالج', desc: 'يعطي المعالج نبضات ساعته: 16 مليون نبضة بالثانية.' },
    { id: 'reset', kind: 'tact', s: 2.4, x: -10.6, z: -8.8, rot: 0, asm: true, name: 'زر إعادة التشغيل (RESET)', desc: 'يعيد تشغيل البرنامج من البداية بدون ما يمسحه.' },
    { id: 'reg', kind: 'sot223', x: -6.4, z: 8.4, rot: 0, asm: true, pol: true, label: '1117 5.0', name: 'منظّم الجهد 5V', desc: 'يحوّل جهد الجاك (7–12V) إلى 5V ثابتة. يسخن إذا سحبت تيار كبير من جهد عالي.' },
    { id: 'reg33', kind: 'sot23', x: -0.4, z: 7.0, rot: 0, name: 'منظّم 3.3V', desc: 'يعطي منفذ 3V3 حتى 150mA تقريباً — مناسب لحساسات صغيرة فقط.' },
    { id: 'cap1', kind: 'capElec', r: 1.25, h: 2.2, x: -3.6, z: 6.0, asm: true, pol: true, name: 'مكثف تنعيم 47µF', desc: 'يخزّن شحنة ويمتص التذبذبات حتى يبقى الجهد مستقر.' },
    { id: 'cap2', kind: 'capElec', r: 1.25, h: 2.2, x: -9.0, z: 2.8, asm: true, pol: true, name: 'مكثف تنعيم 47µF (الثاني)', desc: 'على مدخل الجاك: يحمي من النبضات المفاجئة.' },
    { id: 'icsp', kind: 'header', rows: 2, cols: 3, x: 12.0, z: 0.2, rotY: Math.PI / 2, asm: true, name: 'منفذ ICSP للمعالج', desc: 'برمجة مباشرة للمعالج بدون USB (مثلاً لحرق الـbootloader). فيه MOSI/MISO/SCK.' },
    { id: 'icsp2', kind: 'header', rows: 2, cols: 3, x: -6.9, z: -7.6, rotY: 0, name: 'منفذ ICSP لشريحة USB', desc: 'لبرمجة شريحة 16U2 نفسها — نادراً ما تحتاجه.' },
    { id: 'ledL', kind: 'led', color: 'orange', x: -0.6, z: -6.7, name: 'ضوء L (المنفذ 13)', desc: 'LED موصول داخلياً بالمنفذ D13 — هو اللي يومض في مثال Blink.' },
    { id: 'ledTX', kind: 'led', color: 'yellow', x: -0.6, z: -5.4, name: 'ضوء TX', desc: 'يومض لما الأونو ترسل بيانات للكمبيوتر (Serial.print).' },
    { id: 'ledRX', kind: 'led', color: 'yellow', x: -0.6, z: -4.5, name: 'ضوء RX', desc: 'يومض لما الأونو تستقبل بيانات (مثل رفع الكود).' },
    { id: 'ledON', kind: 'led', color: 'green', x: 9.4, z: -5.6, on: true, name: 'ضوء ON', desc: 'يشتغل طول ما اللوحة فيها كهرباء.' },
    { id: 'fuse', kind: 'polyfuse', x: -7.4, z: -8.6, name: 'فيوز USB ذاتي الإرجاع', desc: 'يفصل إذا سحبت أكثر من 500mA من USB حتى يحمي منفذ الكمبيوتر، ويرجع بعد ما يبرد.' },
    { id: 'opamp', kind: 'soic', n: 8, x: -2.9, z: 2.6, rot: 0, label: 'LMV358', name: 'مقارن الطاقة LMV358', desc: 'يختار تلقائياً بين طاقة USB وطاقة الجاك.' },
  ],
  silk: [
    { t: 'UNO R3', x: 2.5, z: -1.5, s: 1.9 }, { t: 'DIGITAL (PWM~)', x: 4.2, z: -7.6, s: 0.55 }, { t: 'POWER', x: 2, z: 7.9, s: 0.55 }, { t: 'ANALOG IN', x: 10, z: 7.9, s: 0.55 },
    { t: 'TX', x: -1.8, z: -5.4, s: 0.45 }, { t: 'RX', x: -1.8, z: -4.5, s: 0.45 }, { t: 'L', x: -1.6, z: -6.7, s: 0.45 }, { t: 'ON', x: 10.4, z: -5.6, s: 0.45 },
    { t: 'RESET', x: -10.6, z: -7.1, s: 0.42 }, { t: 'ICSP', x: 12.0, z: -1.9, s: 0.42 },
  ],
};

// ———————————————————————————— أردوينو نانو
const NANO = {
  id: 'nano', name: 'Arduino Nano', ar: 'أردوينو نانو', emoji: '🟪', W: 17.7, D: 7.1, color: '#1c56b5', silkColor: '#f4f6f6',
  family: 'avr', lang: 'arduino', logic: 5,
  tagline: 'نفس قلب الأونو بحجم إصبع — تركبها مباشرة على البريدبورد.',
  specs: { mcu: 'ATmega328P (8-bit AVR)', clock: '16 MHz', flash: '32 KB', ram: '2 KB', digital: '14', analog: '8 (10-bit)', pwm: '6', logicV: '5V', wireless: '—', usb: 'Mini-USB', lang: 'Arduino C++', vin: '7–12V على VIN', price: '≈ 25$ أصلية • 4$ نسخة', size: '45 × 18 mm' },
  headers: [
    { id: 'J1', male: true, down: true, pins: row(['D13', '3V3', 'AREF', 'A0', 'A1', 'A2', 'A3', 'A4', 'A5', 'A6', 'A7', '5V', 'RST', 'GND', 'VIN'], -7, 3) },
    { id: 'J2', male: true, down: true, pins: row(['D12', 'D11', 'D10', 'D9', 'D8', 'D7', 'D6', 'D5', 'D4', 'D3', 'D2', 'GND', 'RST', 'RX0', 'TX1'], -7, -3) },
  ],
  holes: [[-8.1, -2.9], [-8.1, 2.9], [8.1, -2.9], [8.1, 2.9]],
  parts: [
    { id: 'usb', kind: 'usbMini', x: -8.0, z: 0, rot: 0, asm: true, pol: true, name: 'منفذ Mini-USB', desc: 'للطاقة ورفع الكود. النسخ الحديثة تستخدم USB-C أو Micro-USB.' },
    { id: 'mcu', kind: 'qfp', w: 2.8, d: 2.8, pins: 8, x: 1.4, z: 0, rot: Math.PI / 4, asm: true, pol: true, label: 'MEGA328P', name: 'المعالج ATmega328P', desc: 'نفس معالج الأونو لكن بحزمة سطحية صغيرة (TQFP-32) ومائلة 45°.' },
    { id: 'reset', kind: 'tact', s: 1.8, x: -2.4, z: 0, rot: 0, asm: true, name: 'زر RESET', desc: 'إعادة تشغيل البرنامج.' },
    { id: 'xtal', kind: 'resonator', x: 4.6, z: 1.6, rot: Math.PI / 2, name: 'رنّان 16MHz', desc: 'ساعة المعالج.' },
    { id: 'ledPWR', kind: 'led', color: 'blue', x: -4.6, z: 1.5, on: true, name: 'ضوء الطاقة', desc: 'يشتغل لما فيه كهرباء.' },
    { id: 'ledL', kind: 'led', color: 'orange', x: -4.6, z: -1.5, name: 'ضوء L (D13)', desc: 'موصول بالمنفذ D13.' },
    { id: 'ledTX', kind: 'led', color: 'red', x: -5.6, z: -1.5, name: 'ضوء TX', desc: 'إرسال تسلسلي.' },
    { id: 'ledRX', kind: 'led', color: 'red', x: -5.6, z: 1.5, name: 'ضوء RX', desc: 'استقبال تسلسلي.' },
    { id: 'icsp', kind: 'pads', rows: 2, cols: 3, x: 7.2, z: 0, rot: Math.PI / 2, name: 'نقاط ICSP', desc: 'برمجة مباشرة للمعالج (ثقوب بدون دبابيس غالباً).' },
    { id: 'usbchip', kind: 'soic', n: 16, x: 1.2, z: 0, rot: 0, side: 'bottom', asm: true, pol: true, label: 'CH340G', name: 'شريحة USB‑Serial (CH340)', desc: 'تحت اللوحة: تحوّل USB إلى Serial. النسخ الرخيصة تحتاج تعريف CH340 على الكمبيوتر.' },
    { id: 'reg', kind: 'sot223', x: -4.6, z: 0, rot: Math.PI / 2, side: 'bottom', asm: true, pol: true, label: '1117 5.0', name: 'منظّم الجهد 5V', desc: 'تحت اللوحة: يحوّل VIN إلى 5V.' },
    { id: 'xtal2', kind: 'xtalSmd', x: 5.8, z: 0, rot: Math.PI / 2, side: 'bottom', name: 'كريستال 12MHz لشريحة USB', desc: 'ساعة شريحة CH340.' },
  ],
  silk: [{ t: 'NANO', x: 1.5, z: 2.0, s: 0.9 }, { t: 'RESET', x: -2.4, z: -1.6, s: 0.38 }, { t: 'L  TX', x: -5.1, z: -2.25, s: 0.32 }, { t: 'PWR RX', x: -5.1, z: 2.25, s: 0.32 }],
};

// ———————————————————————————— أردوينو ميغا 2560
const megaDouble = [];
for (let r = 0; r < 18; r++) {
  const z = -8.5 + r;
  const a = r === 0 ? '5V' : r === 17 ? 'GND' : 'D' + (22 + (r - 1) * 2);
  const b = r === 0 ? '5V' : r === 17 ? 'GND' : 'D' + (23 + (r - 1) * 2);
  megaDouble.push({ name: a, x: 17.9, z }, { name: b, x: 18.9, z });
}
const MEGA = {
  id: 'mega', name: 'Arduino Mega 2560', ar: 'أردوينو ميغا', emoji: '🟩', W: 40, D: 21, color: '#0f7a80', silkColor: '#f4f6f6',
  family: 'avr', lang: 'arduino', logic: 5,
  tagline: 'منافذ بالكوم: 54 رقمي و16 تناظري و4 منافذ تسلسلية — للروبوتات الكبيرة والطابعات ثلاثية الأبعاد.',
  specs: { mcu: 'ATmega2560 (8-bit AVR)', clock: '16 MHz', flash: '256 KB', ram: '8 KB', digital: '54', analog: '16 (10-bit)', pwm: '15', logicV: '5V', wireless: '—', usb: 'USB-B', lang: 'Arduino C++', vin: '7–12V', price: '≈ 48$ أصلية • 15$ نسخة', size: '101.6 × 53.3 mm' },
  headers: [
    { id: 'H1', female: true, pins: row(['SCL', 'SDA', 'AREF', 'GND', 'D13', 'D12', 'D11', 'D10', 'D9', 'D8'], -11.6, -9.5) },
    { id: 'H2', female: true, pins: row(['D7', 'D6', 'D5', 'D4', 'D3', 'D2', 'D1', 'D0'], -1.0, -9.5) },
    { id: 'H5', female: true, pins: row(['D14', 'D15', 'D16', 'D17', 'D18', 'D19', 'D20', 'D21'], 7.6, -9.5) },
    { id: 'H3', female: true, pins: row(['NC', 'IOREF', 'RESET', '3V3', '5V', 'GND', 'GND', 'VIN'], -8.0, 9.5) },
    { id: 'H4', female: true, pins: row(['A0', 'A1', 'A2', 'A3', 'A4', 'A5', 'A6', 'A7'], 1.0, 9.5) },
    { id: 'H6', female: true, pins: row(['A8', 'A9', 'A10', 'A11', 'A12', 'A13', 'A14', 'A15'], 9.6, 9.5) },
    { id: 'H7', female: true, rows2: true, pins: megaDouble },
  ],
  holes: [[-14.5, 9.5], [-14, -9.5], [6, 7.5], [6, -3.5], [16.5, -9.5], [16.5, 9.5]],
  parts: [
    { id: 'usb', kind: 'usbB', x: -18.7, z: -5.0, rot: 0, asm: true, pol: true, name: 'منفذ USB-B', desc: 'طاقة + رفع الكود + الشاشة التسلسلية.' },
    { id: 'jack', kind: 'jack', x: -18.1, z: 6.6, rot: 0, asm: true, pol: true, name: 'مقبس الطاقة', desc: '7–12V، الموجب في الوسط.' },
    { id: 'mcu', kind: 'qfp', w: 5.5, d: 5.5, pins: 25, x: 4.2, z: 1.6, rot: Math.PI / 4, asm: true, pol: true, label: 'ATMEGA2560', name: 'المعالج ATmega2560', desc: 'معالج بـ100 رجل: 256KB فلاش و8KB ذاكرة و4 منافذ UART.' },
    { id: 'usbchip', kind: 'qfn', w: 2, d: 2, x: -12.1, z: -3.3, rot: 0, asm: true, pol: true, label: '16U2', name: 'شريحة USB (16U2)', desc: 'جسر USB ↔ Serial.' },
    { id: 'xtal', kind: 'xtalSmd', x: -14.7, z: -0.6, rot: 0, asm: true, name: 'كريستال 16MHz', desc: 'ساعة شريحة USB.' },
    { id: 'xtal2', kind: 'xtalSmd', x: 9.2, z: 4.6, rot: Math.PI / 2, name: 'كريستال 16MHz للمعالج', desc: 'ساعة المعالج الرئيسي.' },
    { id: 'reset', kind: 'tact', s: 2.4, x: -17.1, z: -8.8, rot: 0, asm: true, name: 'زر RESET', desc: 'إعادة تشغيل البرنامج.' },
    { id: 'reg', kind: 'sot223', x: -12.9, z: 8.4, rot: 0, asm: true, pol: true, label: '1117 5.0', name: 'منظّم الجهد 5V', desc: 'يحوّل 7–12V إلى 5V.' },
    { id: 'cap1', kind: 'capElec', r: 1.25, h: 2.2, x: -10.1, z: 6.0, asm: true, pol: true, name: 'مكثف 47µF', desc: 'تنعيم الجهد.' },
    { id: 'cap2', kind: 'capElec', r: 1.25, h: 2.2, x: -15.5, z: 2.8, asm: true, pol: true, name: 'مكثف 47µF (الثاني)', desc: 'تنعيم مدخل الجاك.' },
    { id: 'icsp', kind: 'header', rows: 2, cols: 3, x: 12.6, z: 1.6, rotY: Math.PI / 2, asm: true, name: 'منفذ ICSP', desc: 'برمجة مباشرة للمعالج.' },
    { id: 'ledL', kind: 'led', color: 'orange', x: -7.1, z: -6.7, name: 'ضوء L (D13)', desc: 'موصول بالمنفذ 13.' },
    { id: 'ledTX', kind: 'led', color: 'yellow', x: -7.1, z: -5.4, name: 'ضوء TX', desc: 'إرسال.' },
    { id: 'ledRX', kind: 'led', color: 'yellow', x: -7.1, z: -4.5, name: 'ضوء RX', desc: 'استقبال.' },
    { id: 'ledON', kind: 'led', color: 'green', x: 1.0, z: -6.0, on: true, name: 'ضوء ON', desc: 'الطاقة.' },
    { id: 'fuse', kind: 'polyfuse', x: -13.9, z: -8.6, name: 'فيوز USB', desc: 'يحمي منفذ الكمبيوتر من تيار أكبر من 500mA.' },
  ],
  silk: [
    { t: 'MEGA 2560', x: -3.5, z: -1.8, s: 1.6 }, { t: 'DIGITAL (PWM~)', x: -2.6, z: -7.6, s: 0.55 }, { t: 'COMMUNICATION', x: 11.1, z: -7.6, s: 0.5 }, { t: 'POWER', x: -4.5, z: 7.9, s: 0.55 },
    { t: 'ANALOG IN', x: 9, z: 7.9, s: 0.55 }, { t: 'TX', x: -8.3, z: -5.4, s: 0.45 }, { t: 'RX', x: -8.3, z: -4.5, s: 0.45 }, { t: 'L', x: -8.1, z: -6.7, s: 0.45 }, { t: 'ON', x: 2.0, z: -6.0, s: 0.45 },
  ],
};

// ———————————————————————————— ESP32 DevKit V1
const ESP32 = {
  id: 'esp32', name: 'ESP32 DevKit V1', ar: 'ESP32', emoji: '📶', W: 20.3, D: 11.1, color: '#1d1f24', silkColor: '#f0f0f0',
  family: 'esp32', lang: 'arduino', logic: 3.3,
  tagline: 'واي فاي وبلوتوث ومعالج ثنائي النواة 240MHz بسعر رمزي — نجم مشاريع إنترنت الأشياء.',
  specs: { mcu: 'ESP32 (Xtensa LX6 ثنائي النواة)', clock: '240 MHz', flash: '4 MB', ram: '520 KB', digital: '25 (منها 4 إدخال فقط)', analog: '15 (12-bit)', pwm: 'كل منافذ الإخراج (16 قناة)', logicV: '3.3V', wireless: 'Wi‑Fi + Bluetooth/BLE', usb: 'Micro-USB', lang: 'Arduino C++ / MicroPython', vin: '5V على VIN (أو USB)', price: '≈ 6–10$', size: '51.5 × 28.3 mm' },
  headers: [
    { id: 'JL', male: true, down: true, pins: row(['VIN', 'GND', 'D13', 'D12', 'D14', 'D27', 'D26', 'D25', 'D33', 'D32', 'D35', 'D34', 'VN', 'VP', 'EN'], -7, -5) },
    { id: 'JR', male: true, down: true, pins: row(['3V3', 'GND', 'D15', 'D2', 'D4', 'RX2', 'TX2', 'D5', 'D18', 'D19', 'D21', 'RX0', 'TX0', 'D22', 'D23'], -7, 5) },
  ],
  holes: [[-9.4, -4.4], [-9.4, 4.4]],
  parts: [
    { id: 'module', kind: 'modEsp32', x: 5.15, z: 0, rot: 0, asm: true, pol: true, name: 'وحدة ESP32-WROOM-32', desc: 'المعالج + ذاكرة فلاش 4MB + دائرة الراديو تحت غطاء معدني يحجب التشويش. الطرف المتعرّج هو هوائي الواي فاي — لا تغطّيه بمعدن.' },
    { id: 'antenna', kind: 'none', x: 9.0, z: 0, name: 'هوائي الواي فاي (PCB)', desc: 'خط نحاسي متعرّج مطبوع على اللوحة نفسها يرسل ويستقبل 2.4GHz.' },
    { id: 'usb', kind: 'usbMicro', x: -9.7, z: 0, rot: 0, asm: true, pol: true, name: 'منفذ Micro-USB', desc: 'طاقة 5V + رفع الكود. تأكد إن الكيبل يدعم البيانات مو شحن فقط!' },
    { id: 'usbchip', kind: 'qfn', w: 2, d: 2, x: -5.4, z: 0.6, rot: 0, asm: true, pol: true, label: 'CP2102', name: 'شريحة USB‑Serial ‏(CP2102)', desc: 'تحوّل USB إلى UART لبرمجة الـESP32. تحتاج تعريف CP210x.' },
    { id: 'reg', kind: 'sot223', x: -2.0, z: -2.0, rot: 0, asm: true, pol: true, label: 'AMS1117 3.3', name: 'منظّم 3.3V ‏(AMS1117)', desc: 'يحوّل 5V إلى 3.3V. الـESP32 يسحب حتى 500mA لحظياً وقت الواي فاي.' },
    { id: 'en', kind: 'tact', s: 1.5, x: -8.2, z: -3.4, rot: 0, asm: true, name: 'زر EN (إعادة التشغيل)', desc: 'يعيد تشغيل الشريحة.' },
    { id: 'boot', kind: 'tact', s: 1.5, x: -8.2, z: 3.4, rot: 0, asm: true, name: 'زر BOOT', desc: 'اضغطه وقت الرفع إذا ظهر خطأ "Failed to connect" — يدخل الشريحة في وضع البرمجة (GPIO0).' },
    { id: 'ledPWR', kind: 'led', color: 'red', x: -5.6, z: -2.9, on: true, name: 'ضوء الطاقة', desc: 'أحمر = فيه كهرباء.' },
    { id: 'ledBlue', kind: 'led', color: 'blue', x: -5.6, z: 2.9, name: 'الضوء الأزرق (GPIO2)', desc: 'LED_BUILTIN على المنفذ 2 — تقدر تتحكم فيه من الكود.' },
    { id: 'diode', kind: 'sod', x: -3.5, z: 2.2, rot: 0, name: 'ثنائي حماية', desc: 'يمنع رجوع التيار من VIN إلى منفذ USB.' },
  ],
  silk: [{ t: 'ESP32 DEVKIT V1', x: -3.6, z: 0, s: 0.48, rot: Math.PI / 2 }, { t: 'EN', x: -8.2, z: -2.1, s: 0.4 }, { t: 'BOOT', x: -8.2, z: 2.1, s: 0.4 }],
};

// ———————————————————————————— ESP8266 NodeMCU
const ESP8266 = {
  id: 'esp8266', name: 'NodeMCU ESP8266', ar: 'NodeMCU ESP8266', emoji: '🛰️', W: 19, D: 10.2, color: '#1b1c21', silkColor: '#eeeeee',
  family: 'esp8266', lang: 'arduino', logic: 3.3,
  tagline: 'أرخص طريقة توصل مشروعك بالواي فاي. منفذ تناظري واحد فقط.',
  specs: { mcu: 'ESP8266 (Tensilica L106)', clock: '80/160 MHz', flash: '4 MB', ram: '80 KB', digital: '11', analog: '1 (A0, 10-bit)', pwm: '10 (برمجي)', logicV: '3.3V', wireless: 'Wi‑Fi', usb: 'Micro-USB', lang: 'Arduino C++ / MicroPython', vin: '5V على Vin', price: '≈ 3–5$', size: '48 × 26 mm' },
  headers: [
    { id: 'JL', male: true, down: true, pins: row(['Vin', 'GND', 'RST', 'EN', '3V3', 'GND', 'CLK', 'SD0', 'CMD', 'SD1', 'SD2', 'SD3', 'RSV', 'RSV', 'A0'], -7, -4.5) },
    { id: 'JR', male: true, down: true, pins: row(['3V3', 'GND', 'TX', 'RX', 'D8', 'D7', 'D6', 'D5', 'GND', '3V3', 'D4', 'D3', 'D2', 'D1', 'D0'], -7, 4.5) },
  ],
  holes: [[-8.8, -4.4], [-8.8, 4.4], [8.8, -4.4], [8.8, 4.4]],
  parts: [
    { id: 'module', kind: 'modEsp12', x: 4.4, z: 0, rot: 0, asm: true, pol: true, name: 'وحدة ESP-12E', desc: 'شريحة ESP8266 + فلاش 4MB تحت غطاء معدني، والهوائي المتعرّج في الطرف.' },
    { id: 'usb', kind: 'usbMicro', x: -8.6, z: 0, rot: 0, asm: true, pol: true, name: 'منفذ Micro-USB', desc: 'طاقة + برمجة.' },
    { id: 'usbchip', kind: 'qfn', w: 2, d: 2, x: -5.0, z: 1.3, rot: 0, asm: true, pol: true, label: 'CP2102', name: 'شريحة USB‑Serial', desc: 'CP2102 أو CH340 حسب النسخة.' },
    { id: 'reg', kind: 'sot223', x: -2.6, z: -2.0, rot: 0, asm: true, pol: true, label: 'AMS1117 3.3', name: 'منظّم 3.3V', desc: 'يحوّل 5V من USB أو Vin إلى 3.3V.' },
    { id: 'rst', kind: 'tact', s: 1.5, x: -7.2, z: -2.9, rot: 0, asm: true, name: 'زر RST', desc: 'إعادة التشغيل.' },
    { id: 'flash', kind: 'tact', s: 1.5, x: -7.2, z: 2.9, rot: 0, asm: true, name: 'زر FLASH', desc: 'متصل بـGPIO0 (D3): لو ضغطته وقت التشغيل يدخل وضع البرمجة.' },
    { id: 'ledBlue', kind: 'led', color: 'blue', x: 1.0, z: 3.4, name: 'الضوء الأزرق (D4)', desc: 'على GPIO2 ويشتغل بالعكس: LOW = يضيء!' },
  ],
  silk: [{ t: 'NodeMCU', x: -4.2, z: -0.6, s: 0.7 }, { t: 'ESP8266', x: -4.2, z: 0.6, s: 0.5 }, { t: 'RST', x: -7.2, z: -1.7, s: 0.36 }, { t: 'FLASH', x: -7.2, z: 1.7, s: 0.36 }],
};

// ———————————————————————————— Raspberry Pi Pico
const PICO = {
  id: 'pico', name: 'Raspberry Pi Pico', ar: 'راسبيري باي بيكو', emoji: '🍓', W: 20, D: 8.3, color: '#1f7a3a', silkColor: '#f4f4f4',
  family: 'rp2040', lang: 'micropython', logic: 3.3,
  tagline: 'متحكم بـ4$ من مؤسسة راسبيري باي، ثنائي النواة، ويتبرمج بـMicroPython بسهولة.',
  specs: { mcu: 'RP2040 (Cortex‑M0+ ثنائي النواة)', clock: '133 MHz', flash: '2 MB', ram: '264 KB', digital: '26', analog: '3 (12-bit)', pwm: '16 قناة (كل المنافذ)', logicV: '3.3V', wireless: '— (نسخة Pico W فيها Wi‑Fi)', usb: 'Micro-USB', lang: 'MicroPython / C / Arduino', vin: '1.8–5.5V على VSYS', price: '≈ 4$', size: '51 × 21 mm' },
  headers: [
    { id: 'JT', castellated: true, pins: row(['VBUS', 'VSYS', 'GND', '3V3_EN', '3V3', 'ADC_VREF', 'GP28', 'AGND', 'GP27', 'GP26', 'RUN', 'GP22', 'GND', 'GP21', 'GP20', 'GP19', 'GP18', 'GND', 'GP17', 'GP16'], -9.5, -3.5) },
    { id: 'JB', castellated: true, pins: row(['GP0', 'GP1', 'GND', 'GP2', 'GP3', 'GP4', 'GP5', 'GND', 'GP6', 'GP7', 'GP8', 'GP9', 'GND', 'GP10', 'GP11', 'GP12', 'GP13', 'GND', 'GP14', 'GP15'], -9.5, 3.5) },
  ],
  holes: [[-9.1, -2.25], [-9.1, 2.25], [9.1, -2.25], [9.1, 2.25]],
  parts: [
    { id: 'mcu', kind: 'qfn', w: 2.76, d: 2.76, x: 0.8, z: 0, rot: 0, asm: true, pol: true, label: 'RP2-B2', name: 'المعالج RP2040', desc: 'شريحة صممتها راسبيري باي: نواتين Cortex‑M0+ و264KB ذاكرة، ومزيّة PIO لصنع بروتوكولات خاصة.' },
    { id: 'flash', kind: 'soic', n: 8, x: -3.9, z: 0, rot: 0, asm: true, pol: true, label: 'W25Q16', name: 'ذاكرة فلاش 2MB', desc: 'هنا ينحفظ برنامجك وملفات MicroPython — المعالج نفسه ما فيه فلاش.' },
    { id: 'usb', kind: 'usbMicro', x: -9.4, z: 0, rot: 0, asm: true, pol: true, name: 'منفذ Micro-USB', desc: 'طاقة + برمجة. يظهر كقرص اسمه RPI-RP2 لو ضغطت BOOTSEL.' },
    { id: 'bootsel', kind: 'tact', s: 1.4, x: -6.4, z: -1.9, rot: 0, white: true, asm: true, name: 'زر BOOTSEL', desc: 'اضغطه وأنت توصل الكيبل: البيكو يظهر كفلاشة وتسحب عليها ملف .uf2 (مثل MicroPython).' },
    { id: 'xtal', kind: 'xtalSmall', x: 3.6, z: 1.5, rot: 0, asm: true, name: 'كريستال 12MHz', desc: 'ساعة مرجعية يضاعفها المعالج حتى 133MHz.' },
    { id: 'led', kind: 'led', color: 'green', x: -8.0, z: -2.4, name: 'الضوء الأخضر (GP25)', desc: 'Pin("LED") في MicroPython.' },
    { id: 'reg', kind: 'sot23', x: 6.2, z: -1.2, rot: 0, asm: true, pol: true, label: 'RT6150', name: 'منظّم Buck-Boost', desc: 'يعطي 3.3V ثابتة من أي جهد بين 1.8 و5.5V — تقدر تشغّل البيكو ببطاريتين AA.' },
    { id: 'ind', kind: 'inductor', x: 6.2, z: 1.0, name: 'ملف المنظّم', desc: 'جزء من دائرة التحويل الكفؤة.' },
    { id: 'swd', kind: 'header', rows: 1, cols: 3, x: 9.6, z: 0, rotY: Math.PI / 2, small: true, name: 'منفذ SWD للتصحيح', desc: 'لربط مصحح (debugger) وتتبّع الكود خطوة بخطوة.' },
  ],
  silk: [{ t: 'Pico', x: 2.8, z: -1.7, s: 0.9 }, { t: 'BOOTSEL', x: -6.4, z: -0.9, s: 0.32 }, { t: 'LED', x: -8.0, z: -1.6, s: 0.3 }, { t: 'DEBUG', x: 8.4, z: 0, s: 0.3, rot: Math.PI / 2 }],
};

// ———————————————————————————— BBC micro:bit V2
const MICROBIT = {
  id: 'microbit', name: 'BBC micro:bit V2', ar: 'مايكروبت', emoji: '🔆', W: 20.3, D: 16.5, color: '#16181d', silkColor: '#eaeaea', shape: 'microbit',
  family: 'nrf52', lang: 'microbit', logic: 3.3,
  tagline: 'كل شي مدمج: شاشة 25 LED، زرين، مكبر صوت، ميكروفون، بوصلة وراديو — مثالية للمدارس.',
  specs: { mcu: 'nRF52833 (Cortex‑M4F)', clock: '64 MHz', flash: '512 KB', ram: '128 KB', digital: '19 على الحافة', analog: '6', pwm: 'أي منفذ (حتى 3 معاً)', logicV: '3.3V', wireless: 'Bluetooth LE + راديو', usb: 'Micro-USB', lang: 'MakeCode / MicroPython', vin: 'USB أو بطاريتين AAA (3V)', price: '≈ 18–20$', size: '51.6 × 42 mm' },
  headers: [
    { id: 'RING', rings: true, pins: [{ name: 'P0', x: -7.6, z: 6.4 }, { name: 'P1', x: -3.8, z: 6.4 }, { name: 'P2', x: 0, z: 6.4 }, { name: '3V', x: 3.8, z: 6.4 }, { name: 'GND', x: 7.6, z: 6.4 }] },
    { id: 'EDGE', edge: true, pins: [{ name: 'P8', x: -5.6, z: 7.6 }, { name: 'P12', x: -2.0, z: 7.6 }, { name: 'P13', x: 1.8, z: 7.6 }, { name: 'P14', x: 2.3, z: 7.6 }, { name: 'P15', x: 2.8, z: 7.6 }, { name: 'P16', x: 5.6, z: 7.6 }, { name: 'P19', x: 6.1, z: 7.6 }, { name: 'P20', x: 6.6, z: 7.6 }] },
  ],
  holes: [],
  parts: [
    { id: 'matrix', kind: 'ledMatrix', x: 0, z: -0.6, rot: 0, name: 'شاشة 5×5 LED', desc: '25 ضوء أحمر تعرض حروف وأيقونات، وتقيس شدة الضوء أيضاً!' },
    { id: 'btnA', kind: 'tactBig', x: -7.4, z: -0.6, rot: 0, asm: true, name: 'الزر A', desc: 'button_a في MicroPython. موصول بالمنفذ P5.' },
    { id: 'btnB', kind: 'tactBig', x: 7.4, z: -0.6, rot: 0, asm: true, name: 'الزر B', desc: 'button_b — موصول بالمنفذ P11.' },
    { id: 'logo', kind: 'logoTouch', x: 0, z: -6.6, name: 'الشعار اللمسي', desc: 'حساس لمس سعوي: pin_logo.is_touched().' },
    { id: 'mcu', kind: 'qfn', w: 2.76, d: 2.76, x: -3.2, z: -1.0, rot: 0, side: 'bottom', asm: true, pol: true, label: 'nRF52833', name: 'المعالج nRF52833', desc: 'خلف اللوحة: Cortex‑M4 مع بلوتوث مدمج.' },
    { id: 'iface', kind: 'qfn', w: 2, d: 2, x: 5.2, z: -4.6, rot: 0, side: 'bottom', asm: true, pol: true, label: 'nRF52820', name: 'شريحة الواجهة', desc: 'تتعامل مع USB وتخلي المايكروبت يظهر كفلاشة MICROBIT تسحب لها ملف .hex.' },
    { id: 'usb', kind: 'usbMicro', x: 3.0, z: -7.4, rot: Math.PI / 2, side: 'bottom', asm: true, pol: true, name: 'منفذ Micro-USB', desc: 'خلف اللوحة من فوق: طاقة وبرمجة.' },
    { id: 'jst', kind: 'jst', x: -3.0, z: -7.2, rot: 0, side: 'bottom', asm: true, pol: true, name: 'منفذ البطارية', desc: 'لحزمة بطاريتين AAA (3V). لا توصل أكثر من 3.6V!' },
    { id: 'reset', kind: 'tact', s: 1.4, x: -6.6, z: -6.6, rot: 0, side: 'bottom', name: 'زر Reset/Power', desc: 'إعادة تشغيل، والضغط الطويل يطفيها.' },
    { id: 'speaker', kind: 'speaker', x: 2.4, z: 1.8, side: 'bottom', asm: true, name: 'مكبر الصوت', desc: 'يشغّل نغمات وأصوات (V2 فقط).' },
    { id: 'mic', kind: 'mic', x: 6.0, z: -1.6, side: 'bottom', name: 'الميكروفون', desc: 'يقيس مستوى الصوت — يضيء له LED صغير بالأمام.' },
    { id: 'accel', kind: 'qfn', w: 1, d: 1, x: -6.8, z: 2.0, rot: 0, side: 'bottom', label: '', name: 'حساس الحركة والبوصلة', desc: 'LSM303: مقياس تسارع (هز، ميلان) ومغناطيسية (بوصلة).' },
  ],
  silk: [{ t: 'A', x: -7.4, z: -3.2, s: 0.9 }, { t: 'B', x: 7.4, z: -3.2, s: 0.9 }, { t: '0', x: -7.6, z: 4.4, s: 0.6 }, { t: '1', x: -3.8, z: 4.4, s: 0.6 }, { t: '2', x: 0, z: 4.4, s: 0.6 }, { t: '3V', x: 3.8, z: 4.4, s: 0.6 }, { t: 'GND', x: 7.6, z: 4.4, s: 0.55 }],
};

// ———————————————————————————— Raspberry Pi 4
const PI_HEADER = ['3V3', '5V', 'GPIO2', '5V', 'GPIO3', 'GND', 'GPIO4', 'GPIO14', 'GND', 'GPIO15', 'GPIO17', 'GPIO18', 'GPIO27', 'GND', 'GPIO22', 'GPIO23', '3V3', 'GPIO24', 'GPIO10', 'GND', 'GPIO9', 'GPIO25', 'GPIO11', 'GPIO8', 'GND', 'GPIO7', 'GPIO0', 'GPIO1', 'GPIO5', 'GND', 'GPIO6', 'GPIO12', 'GPIO13', 'GND', 'GPIO19', 'GPIO16', 'GPIO26', 'GPIO20', 'GND', 'GPIO21'];
const pi4pins = PI_HEADER.map((n, i) => ({ name: n, x: -13.95 + Math.floor(i / 2), z: i % 2 === 0 ? -9.0 : -10.0, num: i + 1 }));
const PI4 = {
  id: 'pi4', name: 'Raspberry Pi 4 Model B', ar: 'راسبيري باي 4', emoji: '🖥️', W: 33.5, D: 22, color: '#1d7a3c', silkColor: '#f4f4f4',
  family: 'bcm2711', lang: 'python', logic: 3.3,
  tagline: 'كمبيوتر كامل بنظام لينكس: شاشتين 4K، إنترنت، USB 3 — ومنافذ GPIO للإلكترونيات.',
  specs: { mcu: 'BCM2711 (4× Cortex‑A72)', clock: '1.5–1.8 GHz', flash: 'بطاقة microSD', ram: '1–8 GB', digital: '26 GPIO', analog: '0 (يحتاج محوّل ADC)', pwm: '2 قناة عتادية (+ برمجي)', logicV: '3.3V', wireless: 'Wi‑Fi + Bluetooth 5 + Ethernet', usb: 'USB‑C (طاقة) + 2×USB3 + 2×USB2', lang: 'Python / لينكس', vin: '5V 3A عبر USB‑C', price: '≈ 35–75$ حسب الذاكرة', size: '85 × 56 mm' },
  headers: [{ id: 'GPIO', male: true, rows2: true, pins: pi4pins }],
  holes: [[-13.4, -8.6], [9.4, -8.6], [-13.4, 8.6], [9.4, 8.6]],
  parts: [
    { id: 'soc', kind: 'soc', x: -6.4, z: -1.6, rot: 0, asm: true, pol: true, label: 'BCM2711', name: 'المعالج BCM2711', desc: '4 أنوية Cortex‑A72 تحت غطاء معدني لتوزيع الحرارة. يسخن — يُفضّل مشتت حراري.' },
    { id: 'ram', kind: 'ram', x: 0.6, z: -1.6, rot: 0, asm: true, pol: true, label: 'LPDDR4', name: 'ذاكرة RAM ‏LPDDR4', desc: 'من 1 إلى 8 جيجا حسب الموديل.' },
    { id: 'wifi', kind: 'wifiShield', x: -12.6, z: -3.6, rot: 0, asm: true, name: 'وحدة الواي فاي والبلوتوث', desc: 'شريحة CYW43455 تحت غطاء معدني، مع هوائي صغير على الحافة.' },
    { id: 'eth', kind: 'rj45', x: 13.4, z: -7.0, rot: -Math.PI / 2, asm: true, pol: true, name: 'منفذ الإيثرنت (Gigabit)', desc: 'إنترنت سلكي بسرعة 1Gbps.' },
    { id: 'usb3', kind: 'usbA2', blue: true, x: 13.4, z: 0.4, rot: Math.PI, asm: true, pol: true, name: 'منفذين USB 3.0 (أزرق)', desc: 'أسرع بـ10 مرات من USB 2 — للفلاشات والأقراص.' },
    { id: 'usb2', kind: 'usbA2', x: 13.4, z: 7.4, rot: Math.PI, asm: true, pol: true, name: 'منفذين USB 2.0', desc: 'للكيبورد والماوس.' },
    { id: 'usbc', kind: 'usbC', x: -12.3, z: 10.4, rot: Math.PI / 2, asm: true, pol: true, name: 'منفذ الطاقة USB‑C', desc: '5V 3A. شاحن ضعيف = برق أصفر على الشاشة وإعادة تشغيل عشوائية.' },
    { id: 'hdmi0', kind: 'microHdmi', x: -6.5, z: 10.4, rot: Math.PI / 2, asm: true, pol: true, name: 'micro‑HDMI 0', desc: 'شاشة أولى حتى 4K.' },
    { id: 'hdmi1', kind: 'microHdmi', x: -1.2, z: 10.4, rot: Math.PI / 2, asm: true, pol: true, name: 'micro‑HDMI 1', desc: 'شاشة ثانية.' },
    { id: 'audio', kind: 'audio', x: 4.3, z: 9.6, rot: Math.PI / 2, asm: true, pol: true, name: 'مقبس الصوت 3.5mm', desc: 'صوت + فيديو مركّب (Composite).' },
    { id: 'csi', kind: 'fpc', x: 1.3, z: 6.4, rot: 0, name: 'منفذ الكاميرا (CSI)', desc: 'لكاميرا راسبيري الرسمية بشريط مرن.' },
    { id: 'dsi', kind: 'fpc', x: -15.3, z: 0.6, rot: Math.PI / 2, name: 'منفذ الشاشة (DSI)', desc: 'لشاشات اللمس الرسمية.' },
    { id: 'usbctl', kind: 'qfn', w: 2.4, d: 2.4, x: 7.2, z: 3.6, rot: 0, asm: true, pol: true, label: 'VL805', name: 'متحكم USB 3 ‏(VL805)', desc: 'يدير منافذ USB الأربعة.' },
    { id: 'phy', kind: 'qfn', w: 2.4, d: 2.4, x: 7.2, z: -3.4, rot: 0, label: 'BCM54213', name: 'شريحة الإيثرنت', desc: 'تحوّل إشارات الشبكة لبيانات.' },
    { id: 'pmic', kind: 'qfn', w: 2, d: 2, x: -12.2, z: 5.4, rot: 0, label: 'MXL7704', name: 'متحكم الطاقة (PMIC)', desc: 'يوزع الجهود (5V، 3.3V، 1.8V، وجهد المعالج).' },
    { id: 'poe', kind: 'header', rows: 2, cols: 2, x: 9.2, z: -9.5, rotY: 0, name: 'منفذ PoE', desc: 'طاقة عبر كيبل الإيثرنت (يحتاج قبعة PoE).' },
    { id: 'leds', kind: 'led', color: 'red', x: -16.0, z: 6.6, on: true, name: 'ضوء الطاقة (أحمر)', desc: 'لو يومض: الشاحن ضعيف.' },
    { id: 'act', kind: 'led', color: 'green', x: -16.0, z: 7.6, name: 'ضوء النشاط (أخضر)', desc: 'يومض وقت القراءة من بطاقة SD.' },
    { id: 'sd', kind: 'microsd', x: -15.2, z: 0, rot: 0, side: 'bottom', asm: true, pol: true, name: 'منفذ بطاقة microSD', desc: 'تحت اللوحة: هنا نظام التشغيل وكل ملفاتك — ما فيه ذاكرة داخلية.' },
  ],
  silk: [{ t: 'Raspberry Pi 4 Model B', x: -2.6, z: 3.0, s: 0.75 }, { t: 'GPIO', x: -3.5, z: -7.6, s: 0.5 }, { t: 'PWR  ACT', x: -14.8, z: 8.6, s: 0.35 }],
};

export const BOARDS = [UNO, NANO, MEGA, ESP32, ESP8266, PICO, MICROBIT, PI4];
export const BOARD = Object.fromEntries(BOARDS.map((b) => [b.id, b]));
export { PI_HEADER as PI4_HEADER };

// ———————————————————————————— تصنيف المنافذ (لطاولة العمل)
const ESP8266_D = { D0: 16, D1: 5, D2: 4, D3: 0, D4: 2, D5: 14, D6: 12, D7: 13, D8: 15, RX: 3, TX: 1, SD2: 9, SD3: 10 };
const ESP32_ALIAS = { VP: 36, VN: 39, TX0: 1, RX0: 3, TX2: 17, RX2: 16 };
const UNO_PWM = [3, 5, 6, 9, 10, 11];
const MEGA_PWM = [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 44, 45, 46];

/** يرجع وصف منفذ: kind = gpio | power | gnd | other */
export function pinInfo(board, name) {
  const n = name;
  if (/^(GND|AGND)$/.test(n)) return { kind: 'gnd', label: 'GND' };
  const fam = board.family;
  if (fam === 'avr') {
    if (n === '5V' || n === 'IOREF') return { kind: 'power', v: 5, label: n };
    if (n === '3V3') return { kind: 'power', v: 3.3, label: '3.3V', maxI: 0.15 };
    if (n === 'VIN') return { kind: 'power', v: 4.6, label: 'VIN', vin: true };
    let m = n.match(/^D(\d+)$/);
    if (m) { const g = +m[1]; const pwm = (board.id === 'mega' ? MEGA_PWM : UNO_PWM).includes(g); return { kind: 'gpio', gpio: g, pwm, adc: false, label: n + (pwm ? '~' : ''), sda: board.id === 'mega' && g === 20, scl: board.id === 'mega' && g === 21, serial: g <= 1 }; }
    m = n.match(/^A(\d+)$/);
    if (m) { const a = +m[1]; const base = board.id === 'mega' ? 54 : 14; return { kind: 'gpio', gpio: base + a, adc: true, analogOnly: board.id === 'nano' && a >= 6, label: n, sda: board.id !== 'mega' && a === 4, scl: board.id !== 'mega' && a === 5 }; }
    if (n === 'SDA') return { kind: 'gpio', gpio: board.id === 'mega' ? 20 : 18, alias: true, sda: true, label: 'SDA' };
    if (n === 'SCL') return { kind: 'gpio', gpio: board.id === 'mega' ? 21 : 19, alias: true, scl: true, label: 'SCL' };
    if (n === 'RX0') return { kind: 'gpio', gpio: 0, serial: true, label: 'RX0 (D0)' };
    if (n === 'TX1') return { kind: 'gpio', gpio: 1, serial: true, label: 'TX1 (D1)' };
    return { kind: 'other', label: n };
  }
  if (fam === 'esp32') {
    if (n === '3V3') return { kind: 'power', v: 3.3, label: '3.3V' };
    if (n === 'VIN') return { kind: 'power', v: 4.7, label: 'VIN (5V)', vin: true };
    if (n === 'EN') return { kind: 'other', label: 'EN' };
    const g = ESP32_ALIAS[n] ?? (n.match(/^D(\d+)$/) ? +n.slice(1) : null);
    if (g == null) return { kind: 'other', label: n };
    const adc = [32, 33, 34, 35, 36, 39, 25, 26, 27, 14, 12, 13, 4, 2, 15].includes(g);
    return { kind: 'gpio', gpio: g, pwm: g < 34, adc, adc2: [25, 26, 27, 14, 12, 13, 4, 2, 15].includes(g), inputOnly: g >= 34, strap: [0, 2, 12, 15].includes(g), serial: g === 1 || g === 3, sda: g === 21, scl: g === 22, label: n === 'VP' || n === 'VN' ? `${n} (GPIO${g})` : `GPIO${g}` };
  }
  if (fam === 'esp8266') {
    if (n === '3V3') return { kind: 'power', v: 3.3, label: '3.3V' };
    if (n === 'Vin') return { kind: 'power', v: 4.7, label: 'Vin (5V)', vin: true };
    if (n === 'A0') return { kind: 'gpio', gpio: 17, adc: true, analogOnly: true, label: 'A0' };
    if (['CLK', 'SD0', 'SD1', 'CMD'].includes(n)) return { kind: 'other', flash: true, label: n };
    if (n in ESP8266_D) { const g = ESP8266_D[n]; return { kind: 'gpio', gpio: g, pwm: g !== 16, strap: [0, 2, 15].includes(g), flashPin: g === 9 || g === 10, serial: g === 1 || g === 3, sda: g === 4, scl: g === 5, label: `${n} (GPIO${g})` }; }
    return { kind: 'other', label: n };
  }
  if (fam === 'rp2040') {
    if (n === '3V3') return { kind: 'power', v: 3.3, label: '3.3V(OUT)', maxI: 0.3 };
    if (n === 'VBUS') return { kind: 'power', v: 5, label: 'VBUS (5V)', vin: true };
    if (n === 'VSYS') return { kind: 'power', v: 4.7, label: 'VSYS', vin: true };
    const m = n.match(/^GP(\d+)$/);
    if (m) { const g = +m[1]; const sdaSet = [0, 4, 8, 12, 16, 20, 2, 6, 10, 14, 18, 26]; const sclSet = [1, 5, 9, 13, 17, 21, 3, 7, 11, 15, 19, 27]; return { kind: 'gpio', gpio: g, pwm: true, adc: g >= 26, sda: sdaSet.includes(g), scl: sclSet.includes(g), label: n }; }
    return { kind: 'other', label: n };
  }
  if (fam === 'nrf52') {
    if (n === '3V') return { kind: 'power', v: 3.3, label: '3V', maxI: 0.19 };
    const m = n.match(/^P(\d+)$/);
    if (m) { const g = +m[1]; return { kind: 'gpio', gpio: g, pwm: true, adc: [0, 1, 2, 3, 4, 10].includes(g), sda: g === 20, scl: g === 19, label: n }; }
    return { kind: 'other', label: n };
  }
  if (fam === 'bcm2711') {
    if (n === '5V') return { kind: 'power', v: 5, label: '5V' };
    if (n === '3V3') return { kind: 'power', v: 3.3, label: '3.3V', maxI: 0.5 };
    const m = n.match(/^GPIO(\d+)$/);
    if (m) { const g = +m[1]; return { kind: 'gpio', gpio: g, pwm: true, hwpwm: [12, 13, 18, 19].includes(g), adc: false, sda: g === 2, scl: g === 3, label: n }; }
  }
  return { kind: 'other', label: n };
}

/** منافذ اللوحة مسطّحة (لطاولة العمل) */
export function boardPins(board) {
  const out = [];
  for (const h of board.headers) h.pins.forEach((p, i) => {
    const info = pinInfo(board, p.name);
    out.push({ id: `${h.id}:${i}`, name: p.name, x: p.x, z: p.z, header: h, num: p.num, ...info, label: (p.num ? `${p.num} — ` : '') + info.label });
  });
  return out;
}

// ———————————————————————————— الدرس: تعرّف على اللوحة
export const LESSON = {
  uno: {
    intro: 'الأونو هي أشهر لوحة أردوينو. تشتغل على 5V، فتتحمل أغلب الحساسات والوحدات بدون محوّلات، وأي خطأ بسيط ما يحرقها بسهولة. لو أول مرة تتعلم — ابدأ فيها.',
    sections: [
      { h: '⚡ كيف أشغّلها؟', p: 'ثلاث طرق: كيبل USB (5V من الكمبيوتر)، أو الجاك الأسود بمحوّل 7–12V، أو منفذ VIN بنفس الجهد. المنظّم يحوّل أي جهد أعلى إلى 5V ثابتة.', parts: ['usb', 'jack', 'reg', 'fuse'] },
      { h: '🧠 العقل', p: 'المعالج ATmega328P ينفذ برنامجك سطر سطر بسرعة 16 مليون نبضة بالثانية. برنامجك ينحفظ في ذاكرته الفلاش حتى لو فصلت الكهرباء.', parts: ['mcu', 'reso', 'usbchip', 'xtal'] },
      { h: '📍 المنافذ', p: 'D0–D13 رقمية (HIGH/LOW). اللي جنبها علامة ~ تدعم PWM (3، 5، 6، 9، 10، 11) للتحكم بالسطوع والسرعة. A0–A5 تقرأ جهد من 0 إلى 5V وتعطيك رقم من 0 إلى 1023. SDA/SCL هي نفس A4/A5 لـI2C.', parts: ['ledL', 'icsp'] },
      { h: '💡 أضواء تفيدك', p: 'ON = فيه كهرباء. L = المنفذ 13. TX/RX يومضون وقت رفع الكود وإرسال البيانات.', parts: ['ledON', 'ledL', 'ledTX', 'ledRX', 'reset'] },
    ],
    pitfalls: ['كل منفذ يتحمل 20mA بأمان (40mA حد أقصى) — لا تشغّل محرك أو أكثر من LED مباشرة.', 'المنفذين D0 و D1 مشغولين بالاتصال مع الكمبيوتر: لو وصّلت عليهم شي، ممكن يفشل رفع الكود.', 'منفذ 3V3 ضعيف (150mA) — لا تشغّل عليه وحدات واي فاي.'],
    best: ['أول مشروع لك', 'حساسات ووحدات 5V', 'روبوت بسيط بمحركين'],
  },
  nano: {
    intro: 'النانو = أونو مصغّرة. نفس المعالج ونفس الكود، لكن بدبابيس من تحت تنغرس مباشرة في البريدبورد — مثالية للمشاريع الصغيرة والنهائية.',
    sections: [
      { h: '⚡ الطاقة', p: 'Mini‑USB أو VIN (7–12V) أو 5V مباشرة على منفذ 5V. المنظّم تحت اللوحة.', parts: ['usb', 'reg'] },
      { h: '🧠 العقل', p: 'نفس ATmega328P لكن بحزمة سطحية TQFP مائلة 45°. عندها منفذين تناظريين زيادة عن الأونو: A6 و A7 (قراءة فقط).', parts: ['mcu', 'xtal'] },
      { h: '🔌 شريحة USB', p: 'أغلب النسخ الرخيصة فيها CH340 بدل الشريحة الأصلية — لو الكمبيوتر ما عرفها، نزّل تعريف CH340.', parts: ['usbchip', 'xtal2'] },
      { h: '💡 الأضواء والزر', p: 'PWR للطاقة، L للمنفذ 13، و TX/RX للاتصال.', parts: ['ledPWR', 'ledL', 'ledTX', 'ledRX', 'reset'] },
    ],
    pitfalls: ['A6 و A7 تناظرية فقط — ما تقدر تستخدمها كمخرج رقمي.', 'لا تحطها على البريدبورد بالعرض فوق نفس الأعمدة: كل صف لازم يكون على جهة من الخط الأوسط، وإلا قصّرت الدبابيس المتقابلة.', 'في Arduino IDE اختر المعالج "ATmega328P (Old Bootloader)" لو فشل الرفع.'],
    best: ['مشاريع صغيرة نهائية', 'مباشرة على البريدبورد', 'ساعات وأجهزة محمولة'],
  },
  mega: {
    intro: 'الميغا للمشاريع الكبيرة: لما تخلص منافذ الأونو. نفس الكود تقريباً، وأغلب دروع (Shields) الأونو تركب عليها.',
    sections: [
      { h: '⚡ الطاقة', p: 'نفس الأونو: USB أو جاك 7–12V أو VIN. وفيها منافذ 5V و GND زيادة في الهيدر المزدوج.', parts: ['usb', 'jack', 'reg'] },
      { h: '🧠 العقل', p: 'ATmega2560 بـ100 رجل: فلاش 256KB (8 أضعاف الأونو) و8KB ذاكرة.', parts: ['mcu', 'xtal2', 'usbchip'] },
      { h: '📍 المنافذ', p: '54 منفذ رقمي، 15 منها PWM. 16 تناظري (A0–A15). 4 منافذ تسلسلية (Serial، Serial1، Serial2، Serial3). I2C على D20/D21 — مو A4/A5 مثل الأونو!', parts: ['icsp'] },
      { h: '💡 الأضواء', p: 'نفس أضواء الأونو.', parts: ['ledON', 'ledL', 'ledTX', 'ledRX', 'reset'] },
    ],
    pitfalls: ['I2C على المنافذ 20 و 21 — الكود المكتوب للأونو اللي يستخدم A4/A5 ما يشتغل.', 'المنافذ 50–53 هي SPI — انتبه إذا ركّبت درع SD.', 'مجموع تيار كل المنافذ لا يتعدى 200mA.'],
    best: ['طابعات ثلاثية الأبعاد', 'روبوتات بمحركات وحساسات كثيرة', 'لوحات LED كبيرة'],
  },
  esp32: {
    intro: 'الـESP32 معالج قوي ثنائي النواة مع واي فاي وبلوتوث بسعر أقل من أردوينو أصلية. لكنه يشتغل على 3.3V — وهذا أهم شي تنتبه له.',
    sections: [
      { h: '⚡ الطاقة', p: 'Micro‑USB أو 5V على VIN. المنظّم AMS1117 يحوّلها لـ3.3V. منفذ 3V3 يعطي 3.3V للحساسات.', parts: ['usb', 'reg', 'diode', 'ledPWR'] },
      { h: '🧠 العقل والراديو', p: 'كل شي داخل وحدة WROOM تحت الغطاء المعدني: المعالج، الفلاش 4MB، ودائرة الراديو. الهوائي هو الخط المتعرّج في الطرف.', parts: ['module', 'antenna'] },
      { h: '📍 المنافذ', p: 'تستخدم رقم GPIO في الكود (مثلاً 23). كل منافذ الإخراج تدعم PWM. التناظري 12-bit يعطي 0–4095. المنافذ 34، 35، VP، VN إدخال فقط. I2C الافتراضي: SDA=21، SCL=22.', parts: ['ledBlue'] },
      { h: '🔘 الأزرار', p: 'EN يعيد التشغيل. BOOT تضغطه وقت الرفع إذا ظهر "Failed to connect to ESP32".', parts: ['en', 'boot', 'usbchip'] },
    ],
    pitfalls: ['⚠️ لا تدخل 5V على أي منفذ GPIO — الشريحة 3.3V وراح تتضرر. الحساسات اللي تطلع 5V (مثل HC‑SR04) تحتاج مقسّم جهد.', 'منافذ ADC2 ما تشتغل للقراءة التناظرية وقت تشغيل الواي فاي — استخدم 32–39.', 'المنافذ 6–11 موصولة بالفلاش الداخلي — لا تلمسها. و 0، 2، 12، 15 تأثر على الإقلاع.'],
    best: ['إنترنت الأشياء والمنزل الذكي', 'التحكم من الجوال بالبلوتوث', 'سيرفر ويب صغير'],
  },
  esp8266: {
    intro: 'NodeMCU لوحة واي فاي رخيصة جداً. أقل قوة من ESP32 ومنفذ تناظري واحد، لكنها ممتازة لمشاريع الاتصال البسيطة.',
    sections: [
      { h: '⚡ الطاقة', p: 'Micro‑USB أو 5V على Vin، والمنظّم يحوّل لـ3.3V.', parts: ['usb', 'reg'] },
      { h: '🧠 العقل', p: 'شريحة ESP8266 وفلاش 4MB تحت غطاء وحدة ESP‑12E، والهوائي في الطرف.', parts: ['module', 'usbchip'] },
      { h: '📍 المنافذ', p: 'أسماء D0–D8 على اللوحة تختلف عن أرقام GPIO: D1=GPIO5، D2=GPIO4، D4=GPIO2… في الكود اكتب D1 أو 5. A0 هو المنفذ التناظري الوحيد. I2C الافتراضي D2 (SDA) و D1 (SCL).', parts: ['ledBlue'] },
      { h: '🔘 الأزرار', p: 'RST يعيد التشغيل، FLASH يدخل وضع البرمجة.', parts: ['rst', 'flash'] },
    ],
    pitfalls: ['الضوء الأزرق يشتغل بالعكس: digitalWrite(LED_BUILTIN, LOW) يشغّله.', 'D3، D4، D8 تأثر على الإقلاع — لا تسحبها لمستوى غلط وقت التشغيل.', 'لا تدخل 5V على المنافذ. و A0 يتحمل حتى 3.3V فقط على NodeMCU.'],
    best: ['حساس يرسل قراءاته للإنترنت', 'مفتاح ذكي', 'محطة طقس'],
  },
  pico: {
    intro: 'بيكو متحكم دقيق (مو كمبيوتر مثل راسبيري باي 4). رخيص وسريع ويتبرمج بـMicroPython — تكتب الكود وتشغّله فوراً بدون ترجمة.',
    sections: [
      { h: '⚡ الطاقة', p: 'Micro‑USB أو أي جهد 1.8–5.5V على VSYS. المنظّم Buck‑Boost يعطي 3.3V ثابتة. VBUS = 5V من USB.', parts: ['usb', 'reg', 'ind'] },
      { h: '🧠 العقل', p: 'RP2040 بنواتين، والبرنامج محفوظ في شريحة فلاش منفصلة 2MB.', parts: ['mcu', 'flash', 'xtal'] },
      { h: '📍 المنافذ', p: 'GP0–GP28: كلها تدعم PWM و I2C/SPI/UART بمرونة. التناظري على GP26، GP27، GP28 فقط (read_u16 يعطي 0–65535). Pin("LED") هو الضوء الأخضر.', parts: ['led'] },
      { h: '🔘 BOOTSEL', p: 'لتثبيت MicroPython: اضغط BOOTSEL وأنت توصل الكيبل، يظهر قرص RPI‑RP2، اسحب عليه ملف .uf2.', parts: ['bootsel', 'swd'] },
    ],
    pitfalls: ['3.3V فقط — لا تدخل 5V على GP.', 'الترقيم: رقم GP مو رقم الدبوس الفعلي (GP15 هو الدبوس 20).', 'منفذ 3V3(OUT) يعطي حوالي 300mA — المحركات والسيرفو غذّها من VBUS أو مصدر خارجي.'],
    best: ['تعلّم MicroPython', 'مشاريع سريعة ورخيصة', 'تحكم دقيق بالتوقيت (PIO)'],
  },
  microbit: {
    intro: 'المايكروبت صُمم للتعليم: كل شي مدمج فيه — شاشة وأزرار وحساسات وصوت. تقدر تسوي مشروع كامل بدون ولا سلك!',
    sections: [
      { h: '😀 الوجه الأمامي', p: 'شاشة 5×5 LED تعرض أيقونات ونصوص متحركة، زرين A و B، وشعار يحس باللمس.', parts: ['matrix', 'btnA', 'btnB', 'logo'] },
      { h: '🧠 من الخلف', p: 'المعالج nRF52833 مع بلوتوث وراديو، وشريحة واجهة تخلي المايكروبت يظهر كفلاشة على الكمبيوتر.', parts: ['mcu', 'iface', 'accel'] },
      { h: '🔊 الصوت والطاقة', p: 'مكبر صوت وميكروفون مدمجين. الطاقة من USB أو بطاريتين AAA.', parts: ['speaker', 'mic', 'usb', 'jst', 'reset'] },
      { h: '📍 الحلقات الخمس', p: '0، 1، 2 منافذ كبيرة تقدر تمسكها بمشبك تمساح، وتقرأ تناظري ولمس. 3V و GND للطاقة. باقي المنافذ على الحافة الذهبية (تحتاج موسّع Edge connector).', parts: [] },
    ],
    pitfalls: ['3V فقط — لا تدخل 5V على الحلقات.', 'الحلقة 3V تعطي تيار محدود (~190mA) — السيرفو والمحركات تحتاج مصدر خارجي.', 'بعض منافذ الحافة مشغولة بالشاشة والأزرار (P3، P4، P5، P6، P7، P10، P11).'],
    best: ['التعليم والمدارس', 'ألعاب بالأزرار والشاشة', 'الرسائل بين جهازين بالراديو'],
  },
  pi4: {
    intro: 'راسبيري باي 4 كمبيوتر كامل بحجم بطاقة: يشغّل لينكس ومتصفح وبايثون. ويتحكم بالإلكترونيات عبر 40 منفذ GPIO — لكنه ما يقرأ تناظري مباشرة.',
    sections: [
      { h: '🧠 العقل والذاكرة', p: 'BCM2711 بأربع أنوية 1.5GHz مع ذاكرة RAM منفصلة. النظام كله على بطاقة microSD تحت اللوحة.', parts: ['soc', 'ram', 'sd', 'pmic'] },
      { h: '🔌 المنافذ الخارجية', p: 'USB‑C للطاقة (5V 3A)، شاشتين micro‑HDMI، 4 منافذ USB، إيثرنت، وصوت.', parts: ['usbc', 'hdmi0', 'hdmi1', 'usb3', 'usb2', 'eth', 'audio'] },
      { h: '📡 اللاسلكي والكاميرا', p: 'واي فاي وبلوتوث مدمجين. منفذ CSI للكاميرا و DSI للشاشة.', parts: ['wifi', 'csi', 'dsi'] },
      { h: '📍 منافذ GPIO الأربعين', p: 'الدبابيس مرقّمة 1–40 فعلياً، لكن الكود يستخدم أرقام BCM (مثلاً GPIO17 هو الدبوس 11). كل الإشارات 3.3V. I2C على GPIO2/3.', parts: ['poe', 'leds', 'act'] },
    ],
    pitfalls: ['⚠️ لا تدخل 5V على أي GPIO — ما فيه حماية والضرر دائم.', 'ما فيه ADC: للحساسات التناظرية تحتاج شريحة مثل MCP3008.', 'افصل الكهرباء بإيقاف النظام (sudo shutdown) مو بسحب الكيبل — ممكن تخرب بطاقة SD.'],
    best: ['مشاريع تحتاج إنترنت وشاشة وكاميرا', 'ذكاء اصطناعي ورؤية حاسوبية', 'سيرفر منزلي'],
  },
};

// مواصفات جدول المقارنة
export const COMPARE_COLS = [
  ['mcu', 'المعالج'], ['clock', 'السرعة'], ['flash', 'التخزين'], ['ram', 'الذاكرة'], ['digital', 'منافذ رقمية'], ['analog', 'تناظري'], ['pwm', 'PWM'],
  ['logicV', 'المنطق'], ['wireless', 'لاسلكي'], ['usb', 'USB'], ['lang', 'البرمجة'], ['price', 'السعر التقريبي'],
];
