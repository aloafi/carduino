// ومضة — مشاريع ورشة اللحام: لوحات PCB حقيقية بتخطيط، طباعة، ومسارات نحاسية
// الإحداثيات بوحدات 2.54mm على سطح اللوحة (x عرض، z عمق)، الأصل في منتصف اللوحة
import { K } from './kicad.js';

const R = (ref, value, ohms, x, z, rot = 0) => ({ ref, type: 'resistor', model: K.R, value, ohms, pads: rot ? [[x, z], [x, z + 4]] : [[x, z], [x + 4, z]] });

export const PROJECTS = [
  {
    id: 'practice', emoji: '🎯', title: 'لوحة التدريب', level: 'تمهيدي',
    desc: 'لوحة فيها القطع مركّبة مسبقاً — تدرّب على النقطة المثالية قبل المشاريع.',
    size: [26, 16], practice: true,
    parts: [
      R('R1', '470Ω', 470, -9, -3),
      { ref: 'D1', type: 'led', model: K.LED, value: 'LED أحمر', color: 'red', polar: true, pads: [[3, -3], [4, -3]], padNames: ['−', '+'] },
      { ref: 'J1', type: 'header', model: K.H1x2, value: 'هيدر', pads: [[-7, 3], [-6, 3]], rotY: Math.PI / 2 },
      { ref: 'J2', type: 'header', model: K.H1x2, value: 'هيدر', pads: [[-5, 3], [-4, 3]], rotY: Math.PI / 2 },
      { ref: 'C1', type: 'cap', model: K.CP, value: '10µF', polar: true, pads: [[3, 3], [3.984, 3]], padNames: ['+', '−'] },
    ],
    nets: {},
  },
  {
    id: 'push-led', emoji: '🔘', title: 'مصباح بزر', level: 'مبتدئ',
    desc: 'أول مشروع حقيقي: بطارية ← زر ← مقاومة ← LED. اضغط الزر يولّع.',
    size: [26, 16],
    parts: [
      { ref: 'J1', type: 'terminal', model: K.TB2, value: 'طرفية 9V', pads: [[-10, 3], [-8, 3]], padNames: ['+', '−'] },
      { ref: 'SW1', type: 'button', model: K.SW, value: 'زر 6×6', pads: [[-5, -3], [-2.44, -3], [-5, -1.23], [-2.44, -1.23]] },
      R('R1', '470Ω', 470, 1, -3),
      { ref: 'D1', type: 'led', model: K.LED, value: 'LED أحمر', color: 'red', polar: true, pads: [[8, -3], [9, -3]], padNames: ['K', 'A'] },
    ],
    nets: { VCC: ['J1.0', 'SW1.0', 'SW1.2'], SW: ['SW1.1', 'SW1.3', 'R1.0'], LEDA: ['R1.1', 'D1.1'], GND: ['D1.0', 'J1.1'] },
    run(h, inp, t) {
      const works = h.ok('J1', 'SW1', 'R1', 'D1');
      return { leds: { D1: works && inp.pressed ? 1 : 0 }, flaky: h.flaky('J1', 'SW1', 'R1', 'D1') };
    },
    inputs: ['press'],
  },
  {
    id: 'flasher555', emoji: '⏱️', title: 'وميض بالمؤقت 555', level: 'متوسط',
    desc: 'دائرة المؤقت الأشهر في العالم بوضع Astable: LED يومض تلقائياً ~1.5 مرة بالثانية.',
    size: [28, 16],
    parts: [
      { ref: 'J1', type: 'terminal', model: K.TB2, value: 'طرفية 9V', pads: [[-11, 4], [-9, 4]], padNames: ['+', '−'] },
      { ref: 'U1', type: 'ic', model: K.DIP8, value: 'NE555', polar: true, pads: [[-2, -2], [-2, -1], [-2, 0], [-2, 1], [1, 1], [1, 0], [1, -1], [1, -2]], padNames: ['GND', 'TRIG', 'OUT', 'RESET', 'CTRL', 'THR', 'DIS', 'VCC'] },
      R('R1', '1kΩ', 1000, 5, -5),
      R('R2', '47kΩ', 47000, 5, -2),
      { ref: 'C1', type: 'cap', model: K.CP, value: '10µF', polar: true, pads: [[5, 2], [5.984, 2]], padNames: ['+', '−'] },
      { ref: 'C2', type: 'cdisc', model: K.CD, value: '10nF', pads: [[5, 5], [6.97, 5]] },
      R('R3', '470Ω', 470, -9, -2),
      { ref: 'D1', type: 'led', model: K.LED, value: 'LED أحمر', color: 'red', polar: true, pads: [[-11, 1], [-10, 1]], padNames: ['K', 'A'] },
    ],
    nets: {
      VCC: ['J1.0', 'U1.7', 'U1.3', 'R1.1'], GND: ['J1.1', 'U1.0', 'C1.1', 'C2.1', 'D1.0'],
      DIS: ['U1.6', 'R1.0', 'R2.0'], THR: ['U1.5', 'U1.1', 'R2.1', 'C1.0'], CTRL: ['U1.4', 'C2.0'], OUT: ['U1.2', 'R3.0'], LEDA: ['R3.1', 'D1.1'],
    },
    run(h, inp, t) {
      const core = h.ok('J1', 'U1', 'R1', 'R2', 'C1');
      const led = h.ok('R3', 'D1');
      const f = 1.44 / ((1000 + 2 * 47000) * 10e-6), duty = (1000 + 47000) / (1000 + 2 * 47000);
      const phase = (t * f) % 1;
      const out = core ? (phase < duty ? 1 : 0) : 0;
      const notes = [];
      if (core) notes.push(`التردد المحسوب: f = 1.44 ÷ ((R1 + 2·R2)·C1) ≈ ${f.toFixed(2)} Hz`);
      if (!h.ok('C2') && core) notes.push('C2 غير مركّب/ملحوم جيداً: الدائرة تشتغل لكن أقل ثباتاً ضد الضوضاء.');
      return { leds: { D1: led ? out : 0 }, flaky: h.flaky('J1', 'U1', 'R1', 'R2', 'C1', 'R3', 'D1'), notes };
    },
    inputs: [],
  },
  {
    id: 'dark-alarm', emoji: '🌙', title: 'إنذار الظلام', level: 'متقدم',
    desc: 'حساس ضوء + ترانزستور NPN يشغّل طنّان لما يظلم المكان. مبدأ أضواء الشوارع التلقائية.',
    size: [26, 16],
    parts: [
      { ref: 'J1', type: 'terminal', model: K.TB2, value: 'طرفية 9V', pads: [[-11, 4], [-9, 4]], padNames: ['+', '−'] },
      R('R1', '47kΩ', 47000, -6, -5),
      { ref: 'LDR1', type: 'ldr', model: K.LDR, value: 'حساس ضوء', pads: [[0, -3], [1.339, -3]] },
      R('R2', '1kΩ', 1000, -6, -1),
      { ref: 'Q1', type: 'transistor', model: K.TO92, value: '2N2222', polar: true, pads: [[2, 1], [2.5, 1], [3, 1]], padNames: ['E', 'B', 'C'] },
      { ref: 'BZ1', type: 'buzzer', model: K.BZ, value: 'طنّان 9V', polar: true, pads: [[6, -3], [8.99, -3]], padNames: ['+', '−'] },
    ],
    nets: { VCC: ['J1.0', 'R1.0', 'BZ1.0'], NODEB: ['R1.1', 'LDR1.0', 'R2.0'], BASE: ['R2.1', 'Q1.1'], GND: ['J1.1', 'LDR1.1', 'Q1.0'], COL: ['Q1.2', 'BZ1.1'] },
    run(h, inp) {
      const ok = h.ok('J1', 'R1', 'LDR1', 'R2', 'Q1', 'BZ1');
      const ldr = Math.pow(10, 6 - 3 * inp.light);
      const vth = (9 * ldr) / (47000 + ldr);
      const dark = vth > 0.75;
      return { buzz: ok && dark, flaky: h.flaky('J1', 'R1', 'LDR1', 'R2', 'Q1', 'BZ1'), notes: [`جهد العقدة B ≈ ${vth.toFixed(2)}V — الترانزستور ${vth > 0.75 ? 'يوصل (ON)' : 'مقفل (OFF)'}`] };
    },
    inputs: ['light'],
  },
];

/** خريطة عكس الأطراف عند تركيب القطعة بالمقلوب */
export function reverseMap(part) {
  const n = part.pads.length;
  if (part.type === 'ic') return part.pads.map((_, i) => (i + 4) % 8);
  return part.pads.map((_, i) => n - 1 - i);
}
