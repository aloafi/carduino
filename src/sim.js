// ومضة — محاكي الدوائر (تحليل العُقد MNA مع نموذج خطي متقطع للدايودات)
// الوحدات: فولت، أمبير، أوم

export const LED_COLORS = {
  red:    { vf: 1.8, hex: 0xff2a2a, name: 'أحمر' },
  green:  { vf: 2.1, hex: 0x22ff66, name: 'أخضر' },
  yellow: { vf: 2.0, hex: 0xffd000, name: 'أصفر' },
  blue:   { vf: 3.0, hex: 0x3a86ff, name: 'أزرق' },
  white:  { vf: 3.0, hex: 0xf4f7ff, name: 'أبيض' },
};

export const COMP_NAMES = {
  resistor: 'مقاومة', led: 'ثنائي باعث للضوء LED', button: 'زر ضغاط', buzzer: 'طنّان (Buzzer)',
  pot: 'مقاومة متغيرة (Potentiometer)', ldr: 'حساس ضوء LDR', wire: 'سلك توصيل',
  servo: 'سيرفو SG90', hcsr04: 'حساس مسافة HC-SR04', lcd: 'شاشة LCD 16×2 (I2C)', tmp36: 'حساس حرارة TMP36', pir: 'حساس حركة PIR',
};
const MOD_LOAD = { servo: 220, hcsr04: 330, lcd: 170, tmp36: 50000, pir: 100000 };

const GMIN = 1e-9;
const LED_RON = 18;      // مقاومة الـLED الداخلية عند التوصيل
const BUZZ_VF = 1.2, BUZZ_RON = 140;

export function formatOhms(r) {
  if (r >= 1e6) return +(r / 1e6).toFixed(2) + 'MΩ';
  if (r >= 1e3) return +(r / 1e3).toFixed(2) + 'kΩ';
  return +r.toFixed(1) + 'Ω';
}
export const ltr = (s) => '\u2066' + s + '\u2069';
export function formatI(a) {
  const x = Math.abs(a);
  if (x < 1e-6) return ltr('0 mA');
  if (x < 1e-3) return ltr((a * 1e6).toFixed(0) + ' µA');
  if (x < 1) return ltr((a * 1e3).toFixed(1) + ' mA');
  return ltr(a.toFixed(2) + ' A');
}

function gauss(A, b, n) {
  const x = new Float64Array(n);
  for (let c = 0; c < n; c++) {
    let piv = c, best = Math.abs(A[c * n + c]);
    for (let r = c + 1; r < n; r++) { const v = Math.abs(A[r * n + c]); if (v > best) { best = v; piv = r; } }
    if (best < 1e-18) continue;
    if (piv !== c) {
      for (let k = 0; k < n; k++) { const t = A[c * n + k]; A[c * n + k] = A[piv * n + k]; A[piv * n + k] = t; }
      const t = b[c]; b[c] = b[piv]; b[piv] = t;
    }
    const d = A[c * n + c];
    for (let r = c + 1; r < n; r++) {
      const f = A[r * n + c] / d;
      if (f === 0) continue;
      for (let k = c; k < n; k++) A[r * n + k] -= f * A[c * n + k];
      b[r] -= f * b[c];
    }
  }
  for (let r = n - 1; r >= 0; r--) {
    let s = b[r];
    for (let k = r + 1; k < n; k++) s -= A[r * n + k] * x[k];
    const d = A[r * n + r];
    x[r] = Math.abs(d) < 1e-18 ? 0 : s / d;
  }
  return x;
}

/**
 * حل مباشر لدائرة من عناصر بسيطة.
 * elems: {id, kind:'R'|'D', a, b, r?, vf?, ron?}  (a,b أسماء شبكات)
 * srcs:  {id, p, n, v, r}
 */
export function solveRaw(elems, srcs, diodeHint = {}) {
  const idx = new Map(); const nets = [];
  const add = (n) => { let i = idx.get(n); if (i === undefined) { i = nets.length; idx.set(n, i); nets.push(n); } return i; };
  for (const e of elems) { e._a = add(e.a); e._b = add(e.b); }
  for (const s of srcs) { s._p = add(s.p); s._n = add(s.n); }
  const N = nets.length;
  const on = {};
  for (const e of elems) if (e.kind === 'D') on[e.id] = !!diodeHint[e.id];
  let V = new Float64Array(N);
  if (N === 0) return { V: new Map(), I: {}, S: {}, on };
  for (let iter = 0; iter < 60; iter++) {
    const G = new Float64Array(N * N), I = new Float64Array(N);
    const st = (i, j, g) => { G[i * N + i] += g; G[j * N + j] += g; G[i * N + j] -= g; G[j * N + i] -= g; };
    for (let k = 0; k < N; k++) G[k * N + k] += GMIN;
    for (const e of elems) {
      if (e._a === e._b) continue;
      if (e.kind === 'R') st(e._a, e._b, 1 / e.r);
      else if (e.kind === 'D') {
        if (on[e.id]) { const g = 1 / e.ron; st(e._a, e._b, g); I[e._a] += e.vf * g; I[e._b] -= e.vf * g; }
        else st(e._a, e._b, GMIN);
      }
    }
    for (const s of srcs) { if (s._p === s._n) continue; const g = 1 / s.r; st(s._p, s._n, g); I[s._p] += s.v * g; I[s._n] -= s.v * g; }
    V = gauss(G, I, N);
    let changed = false;
    for (const e of elems) {
      if (e.kind !== 'D' || e._a === e._b) continue;
      const vd = V[e._a] - V[e._b];
      if (!on[e.id] && vd > e.vf + 1e-6) { on[e.id] = true; changed = true; }
      else if (on[e.id] && vd < e.vf - 1e-9) { on[e.id] = false; changed = true; }
    }
    if (!changed) break;
  }
  const Vm = new Map(); nets.forEach((n, i) => Vm.set(n, V[i]));
  const Ie = {};
  for (const e of elems) {
    const vd = V[e._a] - V[e._b];
    if (e._a === e._b) Ie[e.id] = { i: 0, v: 0 };
    else if (e.kind === 'R') Ie[e.id] = { i: vd / e.r, v: vd };
    else Ie[e.id] = { i: on[e.id] ? Math.max(0, (vd - e.vf) / e.ron) : 0, v: vd };
  }
  const S = {};
  for (const s of srcs) { const vd = V[s._p] - V[s._n]; S[s.id] = { i: s._p === s._n ? 0 : (s.v - vd) / s.r, v: vd }; }
  return { V: Vm, I: Ie, S, on };
}

/**
 * تحويل مكونات المختبر إلى عناصر حل.
 * comp: {id, type, t:[terminalIds], props:{}, burned}
 */
export function buildElements(components, netOf, env = {}) {
  const elems = [];
  const light = env.light ?? 0.6;
  for (const c of components) {
    if (c.burned && c.type !== 'wire') continue;
    const n = c.t.map(netOf);
    switch (c.type) {
      case 'wire': elems.push({ id: c.id, kind: 'R', a: n[0], b: n[1], r: 0.02, comp: c.id }); break;
      case 'resistor': elems.push({ id: c.id, kind: 'R', a: n[0], b: n[1], r: c.props.ohms, comp: c.id }); break;
      case 'button': if (c.props.pressed) elems.push({ id: c.id, kind: 'R', a: n[0], b: n[1], r: 0.05, comp: c.id }); break;
      case 'led': elems.push({ id: c.id, kind: 'D', a: n[0], b: n[1], vf: LED_COLORS[c.props.color || 'red'].vf, ron: LED_RON, comp: c.id }); break;
      case 'buzzer': elems.push({ id: c.id, kind: 'D', a: n[0], b: n[1], vf: BUZZ_VF, ron: BUZZ_RON, comp: c.id }); break;
      case 'ldr': {
        // ظلام ≈ 1MΩ، إضاءة قوية ≈ 1kΩ
        const r = Math.pow(10, 6 - 3 * light);
        elems.push({ id: c.id, kind: 'R', a: n[0], b: n[1], r, comp: c.id }); break;
      }
      case 'servo': case 'hcsr04': case 'lcd': case 'tmp36': case 'pir': {
        const vi = (c.pins || []).indexOf('VCC'), gi = (c.pins || []).indexOf('GND');
        if (vi >= 0 && gi >= 0) elems.push({ id: c.id, kind: 'R', a: n[vi], b: n[gi], r: MOD_LOAD[c.type], comp: c.id });
        break;
      }
      case 'pot': {
        const R = c.props.ohms || 10000, p = Math.min(1, Math.max(0, c.props.pos ?? 0.5));
        elems.push({ id: c.id + ':1', kind: 'R', a: n[0], b: n[1], r: Math.max(1, R * p), comp: c.id });
        elems.push({ id: c.id + ':2', kind: 'R', a: n[1], b: n[2], r: Math.max(1, R * (1 - p)), comp: c.id });
        break;
      }
    }
  }
  return elems;
}

const cloneEl = (a) => a.map((e) => ({ ...e }));

/**
 * محاكاة كاملة مع PWM (تراكب) وتحذيرات تعليمية.
 * sources: {id, p, n, v, r, duty?, kind, label, limit?}
 */
export function simulate(components, netOf, sources, env = {}, hint = {}) {
  const elems = buildElements(components, netOf, env);
  const pwm = sources.filter((s) => s.duty != null && s.duty > 0 && s.duty < 1);
  const fixed = sources.filter((s) => !pwm.includes(s));
  const mk = (highSet) => [...fixed.map((s) => ({ ...s })), ...pwm.map((s) => ({ ...s, v: highSet.has(s) ? s.v : 0 }))];

  const base = solveRaw(cloneEl(elems), mk(new Set()), hint);
  let res = base;
  const peakI = {};
  for (const id in base.I) peakI[id] = Math.abs(base.I[id].i);
  const peakS = {};
  for (const id in base.S) peakS[id] = Math.abs(base.S[id].i);
  if (pwm.length) {
    const avgI = {}; const avgV = new Map(base.V); const avgS = {};
    for (const id in base.I) avgI[id] = { ...base.I[id] };
    for (const id in base.S) avgS[id] = { ...base.S[id] };
    const all = solveRaw(cloneEl(elems), mk(new Set(pwm)), base.on);
    for (const id in all.I) peakI[id] = Math.max(peakI[id], Math.abs(all.I[id].i));
    for (const id in all.S) peakS[id] = Math.max(peakS[id] || 0, Math.abs(all.S[id].i));
    for (const p of pwm) {
      const r = solveRaw(cloneEl(elems), mk(new Set([p])), base.on);
      for (const id in r.I) {
        avgI[id].i += p.duty * (r.I[id].i - base.I[id].i);
        avgI[id].v += p.duty * (r.I[id].v - base.I[id].v);
        peakI[id] = Math.max(peakI[id], Math.abs(r.I[id].i));
      }
      for (const [k, v] of r.V) avgV.set(k, avgV.get(k) + p.duty * (v - base.V.get(k)));
      for (const id in r.S) { avgS[id].i += p.duty * (r.S[id].i - base.S[id].i); peakS[id] = Math.max(peakS[id] || 0, Math.abs(r.S[id].i)); }
    }
    res = { V: avgV, I: avgI, S: avgS, on: all.on };
  }

  // تجميع حسب المكون
  const comp = {};
  const warnings = [];
  const events = [];
  for (const c of components) {
    const n = c.t.map(netOf);
    const out = { i: 0, v: 0, p: 0, peak: 0, brightness: 0, active: false };
    if (c.type === 'pot') {
      const a = res.I[c.id + ':1'], b = res.I[c.id + ':2'];
      if (a && b) { out.i = (Math.abs(a.i) + Math.abs(b.i)) / 2; out.v = a.v + b.v; out.p = Math.abs(a.i * a.v) + Math.abs(b.i * b.v); out.wiper = res.V.get(n[1]) - res.V.get(n[2]); }
    } else if (res.I[c.id]) {
      const r = res.I[c.id];
      out.i = r.i; out.v = r.v; out.p = Math.abs(r.i * r.v); out.peak = peakI[c.id] || 0;
    } else if (c.type === 'button' && !c.burned) {
      out.v = (res.V.get(n[0]) ?? 0) - (res.V.get(n[1]) ?? 0);
    }
    if (c.type === 'led' && !c.burned) {
      out.brightness = Math.min(1.4, Math.pow(Math.max(0, out.i) / 0.018, 0.6));
      out.active = out.i > 0.0004;
      if (out.peak > 0.045) { events.push({ type: 'burn', id: c.id }); }
      else if (out.peak > 0.026) warnings.push({ code: 'LED_HIGH', id: c.id, level: 'warn', msg: `التيار في ${c.id} = ${formatI(out.peak)} — قريب من حد الاحتراق (الآمن 10–20mA). كبّر المقاومة.` });
      if (!out.active && out.v < -1.2) warnings.push({ code: 'LED_REVERSE', id: c.id, level: 'info', msg: `${c.id} موصول بالعكس: الساق الطويلة (الأنود +) لازم تكون جهة الموجب.` });
    }
    if (c.type === 'buzzer' && !c.burned) out.active = out.i > 0.004;
    if (c.type === 'resistor' && !c.burned) {
      const pk = Math.max(out.p, (out.peak || 0) ** 2 * c.props.ohms);
      if (pk > 1.2) events.push({ type: 'burn', id: c.id });
      else if (pk > 0.25) warnings.push({ code: 'RES_HOT', id: c.id, level: 'warn', msg: `${c.id} تستهلك ${ltr((pk * 1000).toFixed(0) + ' mW')} وهي أكثر من قدرتها (250mW) — بتسخن جداً.` });
    }
    if (c.type !== 'wire' && n.length >= 2 && n[0] === n[1] && c.type !== 'pot' && !MOD_LOAD[c.type]) {
      warnings.push({ code: 'SAME_NET', id: c.id, level: 'warn', msg: `طرفا ${c.id} في نفس العمود المتصل بالبريدبورد — القطعة مقصورة ولن يمر فيها تيار. حط كل ساق في عمود مختلف.` });
    }
    comp[c.id] = out;
  }

  // مصادر
  const src = {};
  for (const s of sources) {
    const r = res.S[s.id] || { i: 0, v: 0 };
    const pk = peakS[s.id] || 0;
    src[s.id] = { i: r.i, peak: pk };
    if (s.limit && pk > s.limit) {
      if (s.kind === 'pin') warnings.push({ code: s.board === 'pi' ? 'PI_PIN_OVERCURRENT' : 'PIN_OVERCURRENT', id: s.id, level: 'danger', msg: `${s.label} يمر فيه ${formatI(pk)} — الحد الأقصى ${formatI(s.limit)}. ضع مقاومة لا تقل عن ${s.board === 'pi' ? '220Ω' : '220Ω'} على التوالي.` });
      else warnings.push({ code: 'SHORT', id: s.id, level: 'danger', msg: `قصر في الدائرة! ${s.label} يسحب ${formatI(pk)}. يوجد مسار بدون مقاومة بين الموجب والسالب.` });
    }
  }

  // حماية GPIO الراسبيري من 5V
  if (env.piGpioNets) {
    for (const [net, label] of env.piGpioNets) {
      const v = (res.V.get(net) ?? 0) - (res.V.get('pi:GND') ?? 0);
      if (v > 3.7) warnings.push({ code: 'PI_OVERVOLT', id: net, level: 'danger', msg: `جهد ${ltr(v.toFixed(1) + 'V')} على ${label}! منافذ الراسبيري تتحمل 3.3V فقط — 5V تتلف المعالج.` });
    }
  }

  return { V: res.V, comp, src, warnings, events, diodeOn: res.on };
}
