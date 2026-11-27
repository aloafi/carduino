// ومضة — ملفات تعريف التشغيل لكل لوحة (أرقام المنافذ، ADC، PWM، الضوء المدمج)
import { UNO_PROFILE } from '../arduino.js';

const range = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => a + i);
const ESP32_VALID = [0, 1, 2, 3, 4, 5, ...range(12, 19), 21, 22, 23, 25, 26, 27, ...range(32, 39)];

export const PROFILES = {
  uno: UNO_PROFILE,
  nano: {
    ...UNO_PROFILE, name: 'النانو', pinCount: 22, consts: { A0: 14, A1: 15, A2: 16, A3: 17, A4: 18, A5: 19, A6: 20, A7: 21 }, analogCount: 8,
    range: 'منافذ النانو: 0–13 و A0–A7', analogOnly: [20, 21], label: (p) => (p >= 14 ? 'A' + (p - 14) : 'D' + p),
    invalid: () => null,
  },
  mega: {
    ...UNO_PROFILE, name: 'الميغا', pinCount: 70, pwm: [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 44, 45, 46],
    consts: Object.fromEntries(range(0, 15).map((i) => ['A' + i, 54 + i])), analogBase: 54, analogCount: 16,
    range: 'منافذ الميغا: 0–53 و A0–A15', label: (p) => (p >= 54 ? 'A' + (p - 54) : 'D' + p),
  },
  esp32: {
    name: 'ESP32', pinCount: 40, logic: 3.3, adcBits: 12, ledBuiltin: 2, pwm: 'all', inputOnly: [34, 35, 36, 39],
    adcPins: [32, 33, 34, 35, 36, 39, 25, 26, 27, 14, 12, 13, 4, 2, 15], adcHint: 'المنافذ التناظرية: 32–39 (ADC1) أو 25، 26، 27… (ADC2).',
    consts: { A0: 36, A3: 39, A4: 32, A5: 33, A6: 34, A7: 35 }, analogBase: null,
    range: 'أرقام GPIO للـESP32 (مثل 23 أو 34)', label: (p) => 'GPIO' + p,
    invalid: (p) => (p >= 6 && p <= 11 ? 'المنافذ 6–11 موصولة بذاكرة الفلاش الداخلية — استخدامها يعلّق اللوحة' : !ESP32_VALID.includes(p) ? `GPIO${p} غير موجود في ESP32` : null),
  },
  esp8266: {
    name: 'NodeMCU', pinCount: 18, logic: 3.3, adcBits: 10, adcRef: 3.3, ledBuiltin: 2, pwm: 'all', noPwm: [16, 17], adcPins: [17],
    adcHint: 'الـESP8266 فيه منفذ تناظري واحد فقط: A0.',
    consts: { D0: 16, D1: 5, D2: 4, D3: 0, D4: 2, D5: 14, D6: 12, D7: 13, D8: 15, RX: 3, TX: 1, A0: 17 }, analogBase: null, analogOnly: [17],
    range: 'منافذ NodeMCU: D0–D8 أو A0', label: (p) => ({ 16: 'D0', 5: 'D1', 4: 'D2', 0: 'D3', 2: 'D4', 14: 'D5', 12: 'D6', 13: 'D7', 15: 'D8', 3: 'RX', 1: 'TX', 17: 'A0' }[p] || 'GPIO' + p),
    invalid: (p) => ([6, 7, 8, 11].includes(p) ? 'هذا المنفذ موصول بالفلاش الداخلي' : [9, 10].includes(p) ? 'SD2/SD3 مشغولة بالفلاش في أغلب النسخ' : null),
  },
};

// الضوء المدمج القابل للتحكم في كل لوحة
export const BUILTIN = {
  uno: { part: 'ledL', gpio: 13 }, nano: { part: 'ledL', gpio: 13 }, mega: { part: 'ledL', gpio: 13 },
  esp32: { part: 'ledBlue', gpio: 2 }, esp8266: { part: 'ledBlue', gpio: 2, activeLow: true }, pico: { part: 'led', gpio: 25 },
};
// قاعدة اللوحة على الطاولة
export const MOUNT = { uno: 'standoff', mega: 'standoff', pi4: 'standoff', nano: 'breadboard', esp32: 'breadboard', esp8266: 'breadboard', pico: 'feet', microbit: 'feet' };
export const USB_PART = { uno: 'usb', nano: 'usb', mega: 'usb', esp32: 'usb', esp8266: 'usb', pico: 'usb', microbit: null, pi4: 'usbc' };
