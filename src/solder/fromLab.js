// ومضة — نقل مشروع المختبر إلى ورشة اللحام
// يقرأ القطع الفعلية وتوصيلاتها (البريدبورد + الأسلاك) ويبني لوحة «شيلد» بفتحات (THT):
// كل قطعة منفصلة لها بصمتها الحقيقية من KiCad، وكل توصيل خارج اللوحة (منافذ الأردوينو،
// البطارية، الوحدات) يصير هيدر مُسمّى. التقييم = استمرارية كهربائية حقيقية لكل شبكة.
// صراحة: التوجيه تلقائي ومبسّط (للتوضيح) — غير مفحوص لقواعد التصنيع (DRC).
import { K } from '../kicad.js';
import { isModule } from '../labModules.js';

const FOOT = {
  // type: [model, عرض بوحدات 2.54mm، pads(x,z) نسبية، ربط أطراف المختبر ← الوسائد، أسماء الوسائد]
  resistor: { model: K.R, w: 6, pads: [[0, 0], [4, 0]], map: [[0], [1]], prefix: 'R' },
  led: { model: K.LED, w: 4, pads: [[0, 0], [1, 0]], map: [[1], [0]], names: ['K', 'A'], polar: true, prefix: 'D' }, // KiCad: الوسادة 1 = الكاثود
  button: { model: K.SW, w: 5, pads: [[0, 0], [2.56, 0], [0, 1.77], [2.56, 1.77]], map: [[0, 2], [1, 3]], prefix: 'SW' },
  buzzer: { model: K.BZ, w: 7, pads: [[0, 0], [2.99, 0]], map: [[0], [1]], names: ['+', '−'], polar: true, prefix: 'BZ' },
  ldr: { model: K.LDR, w: 4, pads: [[0, 0], [1.339, 0]], map: [[0], [1]], prefix: 'LDR' },
  pot: { model: K.POT, w: 5, pads: [[0, 0], [1, 0], [2, 0]], map: [[0], [1], [2]], names: ['1', 'W', '3'], prefix: 'RV' },
};
const DRIVE = /^(ard:D\d+|ard:A\d|ard:5V|ard:3V3|ard:VIN|bat:\+|pi:(3V3|5V|GPIO\d+))$/;
const GROUND = /^(ard:GND|bat:-|pi:GND)$/;
const pretty = (n) => n.replace(/^ard:/, '').replace(/^bat:\+$/, 'BAT+').replace(/^bat:-$/, 'BAT−').replace(/^pi:/, 'Pi ');

/** يحوّل حالة المختبر إلى مشروع لحام. يرجّع { project, report } أو { error } */
export function labToSolderProject(lab) {
  const comps = lab.components;
  const discrete = comps.filter((c) => FOOT[c.type]);
  if (!discrete.length) return { error: 'ما في قطع قابلة للحام في مشروعك — أضف مقاومة أو LED أو زر أولاً' };
  // 1) الشبكات الحقيقية: شرائح البريدبورد + الأسلاك (اتحاد المجموعات)
  const parent = new Map(); const f = (x) => { while (parent.has(x) && parent.get(x) !== x) x = parent.get(x); return x; };
  const u = (a, b) => { const A = f(a), B = f(b); if (A !== B) parent.set(A, B); };
  for (const c of comps) if (c.type === 'wire') u(lab.netOf(c.t[0]), lab.netOf(c.t[1]));
  const netKey = (t) => f(lab.netOf(t));
  // أسماء خارجية لكل مجموعة: منافذ الأردوينو/البطارية/الراسبيري الموصولة فيها، وأطراف الوحدات
  const ext = new Map(); const addExt = (k, name) => { if (!ext.has(k)) ext.set(k, new Set()); ext.get(k).add(name); };
  for (const [t, info] of lab.terminals) if (/^(ard|bat|pi):/.test(t)) addExt(f(info.net ?? t), info.net ?? t);
  for (const c of comps) if (isModule(c.type)) (c.pins || []).forEach((p, i) => addExt(netKey(c.t[i]), `${c.id}:${p.name || p}`));
  // 2) القطع + بصماتها
  const count = {}; const parts = []; const pinNet = new Map(); const report = { parts: [], skipped: [] };
  const rows = []; let row = [], rowW = 0; const MAXW = 24;
  for (const c of discrete) {
    const F = FOOT[c.type]; if (rowW + F.w > MAXW && row.length) { rows.push(row); row = []; rowW = 0; } row.push({ c, F }); rowW += F.w;
  }
  if (row.length) rows.push(row);
  const W = Math.max(18, Math.min(30, Math.max(...rows.map((r) => r.reduce((s, x) => s + x.F.w, 0))) + 4));
  const extNets = [...new Set(discrete.flatMap((c) => c.t.map(netKey)).filter((k) => ext.has(k)))];
  const headers = Math.ceil(extNets.length / 2);
  const D = Math.max(12, rows.length * 6 + (headers ? 5 : 0) + 3);
  rows.forEach((r, ri) => {
    let x = -W / 2 + 2.5; const z = -D / 2 + 3 + ri * 6;
    for (const { c, F } of r) {
      const n = (count[F.prefix] = (count[F.prefix] || 0) + 1); const ref = F.prefix + n;
      const pads = F.pads.map(([dx, dz]) => [+(x + dx).toFixed(3), +(z + dz).toFixed(3)]);
      const p = { ref, type: c.type, model: F.model, pads, labId: c.id };
      if (F.names) p.padNames = F.names; if (F.polar) p.polar = true;
      if (c.type === 'resistor') { p.ohms = c.props.ohms || 220; p.value = fmtOhm(p.ohms); }
      else if (c.type === 'led') { p.color = c.props.color || 'red'; p.value = 'LED ' + (COLOR_AR[p.color] || p.color); }
      else p.value = { button: 'زر 6×6', buzzer: 'طنّان', ldr: 'حساس ضوء', pot: 'مقاومة متغيرة 10k' }[c.type];
      F.map.forEach((padIdx, ti) => padIdx.forEach((pi) => pinNet.set(`${ref}.${pi}`, netKey(c.t[ti]))));
      parts.push(p); report.parts.push(`${c.id} → ${ref}`);
      x += F.w;
    }
  });
  // 3) الهيدرات للتوصيلات الخارجية (حقيقية: هيدر 2.54mm بدبوسين)
  for (let h = 0; h < headers; h++) {
    const nets = extNets.slice(h * 2, h * 2 + 2); const x = -W / 2 + 2.5 + h * 3.5, z = D / 2 - 3;
    const ref = 'J' + (h + 1);
    const names = nets.map((k) => [...ext.get(k)].filter((s) => /^(ard|bat|pi):/.test(s)).map(pretty)[0] || [...ext.get(k)][0].replace(/:.*$/, ''));
    const pads = nets.map((_, i) => [x + i, z]); if (pads.length === 1) pads.push([x + 1, z]);
    parts.push({ ref, type: 'header', model: K.H1x2, value: names.join(' · '), pads, padNames: [...names, ...(names.length < 2 ? ['NC'] : [])], rotY: Math.PI / 2 });
    nets.forEach((k, i) => pinNet.set(`${ref}.${i}`, k));
  }
  for (const c of comps) if (!FOOT[c.type] && c.type !== 'wire' && !isModule(c.type)) report.skipped.push(c.id);
  // 4) الشبكات بأسماء مقروءة
  const nets = {}; const nameOf = new Map(); let auto = 0;
  for (const [pin, k] of pinNet) {
    if (!nameOf.has(k)) { const e = ext.has(k) ? [...ext.get(k)].map((s) => (/^(ard|bat|pi):/.test(s) ? pretty(s) : s)) : []; nameOf.set(k, e.find((s) => /GND|BAT−/.test(s)) ? 'GND' : e[0] || 'N' + ++auto); }
    (nets[nameOf.get(k)] ||= []).push(pin);
  }
  for (const n in nets) if (nets[n].length < 2) delete nets[n];
  const drive = new Set(), ground = new Set();
  for (const [k, names] of ext) for (const s of names) { if (DRIVE.test(s)) drive.add(k); if (GROUND.test(s)) ground.add(k); }
  const hasBtn = parts.some((p) => p.type === 'button'), hasLdr = parts.some((p) => p.type === 'ldr');
  const project = {
    id: 'from-lab', emoji: '🧩', title: 'مشروعي من المختبر', level: 'مشروعك',
    desc: 'لوحة شيلد مولّدة من دائرتك الفعلية: نفس القطع ونفس التوصيلات. الهيدرات تروح للأردوينو والوحدات. المسارات توجيه تلقائي للتوضيح (غير مفحوص للتصنيع).',
    size: [W, D], parts, nets, fromLab: true,
    inputs: [...(hasBtn ? ['press'] : []), ...(hasLdr ? ['light'] : [])],
    run(h, inp) { return evaluate(this, h, inp, pinNet, drive, ground, nameOf); },
  };
  report.nets = Object.keys(nets).length; report.headers = headers;
  return { project, report };
}

/** تقييم حقيقي: استمرارية كل شبكة + هل يصل التيار من مصدر (منفذ إخراج/5V) عبر قطع ملحومة إلى الأرضي */
function evaluate(P, h, inp, pinNet, drive, ground, nameOf) {
  const okRef = (ref) => h.ok(ref);
  const notes = []; let good = 0, total = 0;
  for (const [name, pins] of Object.entries(P.nets)) {
    total++; const refs = [...new Set(pins.map((p) => p.split('.')[0]))]; const bad = refs.filter((r) => !okRef(r));
    if (!bad.length) good++; else notes.push(`✗ الشبكة ${name}: مقطوعة عند ${bad.join('، ')}`);
  }
  notes.unshift(`الاستمرارية: ${good}/${total} شبكة سليمة — الاختبار يعطي 5V لمنافذ الإخراج المستخدمة ويوصل الأرضي`);
  // رسم بياني: الشبكات عقد، والقطع الملحومة الموصِلة حواف
  const conducts = (p) => okRef(p.ref) && (p.type === 'resistor' || p.type === 'pot' || (p.type === 'ldr' && (inp.light ?? 0.6) > 0.15) || (p.type === 'button' && inp.pressed));
  const netsOf = (p) => p.pads.map((_, i) => pinNet.get(`${p.ref}.${i}`));
  const reach = (starts) => { const seen = new Set(starts); const q = [...starts]; while (q.length) { const n = q.pop(); for (const p of P.parts) { if (!conducts(p)) continue; const ns = netsOf(p); if (!ns.includes(n)) continue; for (const m of ns) if (m && !seen.has(m)) { seen.add(m); q.push(m); } } } return seen; };
  const hot = reach([...drive]), cold = reach([...ground]);
  const leds = {}; let buzz = false;
  for (const p of P.parts) {
    if (p.type !== 'led' && p.type !== 'buzzer') continue;
    const ns = netsOf(p); const [neg, pos] = p.type === 'led' ? [ns[0], ns[1]] : [ns[1], ns[0]];
    const on = okRef(p.ref) && hot.has(pos) && cold.has(neg);
    if (p.type === 'led') leds[p.ref] = on ? 1 : 0; else buzz = buzz || on;
    if (!on && okRef(p.ref)) notes.push(`${p.ref}: ${!hot.has(pos) ? 'ما يوصله جهد من المصدر' : 'ما يكتمل مساره للأرضي'}`);
  }
  return { leds, buzz, flaky: h.flaky(...P.parts.map((p) => p.ref)), notes };
}
const COLOR_AR = { red: 'أحمر', green: 'أخضر', blue: 'أزرق', yellow: 'أصفر', white: 'أبيض' };
function fmtOhm(o) { return o >= 1000 ? (o / 1000 + 'kΩ').replace('.0k', 'k') : o + 'Ω'; }
