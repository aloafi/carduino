// ومضة — مشغّل كود الأردوينو (تحويل مجموعة من لغة Arduino C++ إلى JavaScript غير متزامن)

const TYPES = '(?:unsigned\\s+|signed\\s+)?(?:long\\s+long|long|int|short|float|double|bool|boolean|byte|char|word|String|uint8_t|uint16_t|uint32_t|int8_t|int16_t|int32_t|size_t|void)';
const INTT = '(?:unsigned\\s+|signed\\s+)?(?:long\\s+long|long|int|short|byte|word|uint8_t|uint16_t|uint32_t|int8_t|int16_t|int32_t|size_t)';
export const PWM_PINS = [3, 5, 6, 9, 10, 11];

export class CompileError extends Error {
  constructor(msg, line) { super(msg); this.line = line; }
}

function stripComments(src) {
  // يستبدل التعليقات بمسافات للحفاظ على أرقام الأسطر
  return src.replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, ' ')).replace(/\/\/[^\n]*/g, (m) => ' '.repeat(m.length));
}

/** فحص الأخطاء الشائعة كما يفعل مترجم الأردوينو */
export function lintArduino(src) {
  const errors = [];
  const code = stripComments(src);
  const lines = code.split('\n');
  // الأقواس
  let depth = 0, pd = 0;
  lines.forEach((l, i) => {
    for (const ch of l.replace(/"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'/g, '""')) {
      if (ch === '{') depth++;
      if (ch === '}') { depth--; if (depth < 0) { errors.push(new CompileError(`قوس إغلاق } زائد`, i + 1)); depth = 0; } }
      if (ch === '(') pd++;
      if (ch === ')') pd--;
    }
    if (pd !== 0 && !/[,(&|+\-*/]\s*$/.test(l.trim())) {
      errors.push(new CompileError(`عدد الأقواس ( ) غير متطابق في هذا السطر`, i + 1)); pd = 0;
    }
    pd = 0;
  });
  if (depth > 0) errors.push(new CompileError(`ناقص قوس إغلاق } — كل { لازم يقابلها }`, lines.length));
  if (!/\bvoid\s+setup\s*\(\s*\)/.test(code)) errors.push(new CompileError('الدالة void setup() غير موجودة — كل برنامج أردوينو يحتاجها', 1));
  if (!/\bvoid\s+loop\s*\(\s*\)/.test(code)) errors.push(new CompileError('الدالة void loop() غير موجودة — كل برنامج أردوينو يحتاجها', 1));
  // الفاصلة المنقوطة
  for (let i = 0; i < lines.length; i++) {
    const t = lines[i].trim();
    if (!t || t.startsWith('#')) continue;
    if (/[;{},:]$/.test(t) || /^(else|do)\b/.test(t)) continue;
    if (/^(if|for|while|switch)\s*\(.*\)$/.test(t)) continue;
    if (/^(case\s+.*|default)\s*:$/.test(t)) continue;
    if (new RegExp('^(?:static\\s+)?' + TYPES + '\\s+\\w+\\s*\\(.*\\)$').test(t)) continue; // ترويسة دالة
    let j = i + 1; while (j < lines.length && !lines[j].trim()) j++;
    const next = j < lines.length ? lines[j].trim() : '';
    if (next.startsWith('{') || /^[)&|+\-*/?.]/.test(next) || /[,(&|+\-*/=]$/.test(t)) continue;
    errors.push(new CompileError(`expected ';' — ناقص فاصلة منقوطة ; في آخر السطر`, i + 1));
  }
  // أخطاء حالة الأحرف الشائعة
  const casing = { digitalwrite: 'digitalWrite', digitalread: 'digitalRead', pinmode: 'pinMode', analogwrite: 'analogWrite', analogread: 'analogRead', 'serial.println': 'Serial.println', 'serial.begin': 'Serial.begin', 'serial.print': 'Serial.print', Delay: 'delay', DigitalWrite: 'digitalWrite', PinMode: 'pinMode' };
  lines.forEach((l, i) => {
    for (const bad in casing) {
      const re = new RegExp('(^|[^\\w.])' + bad.replace('.', '\\.') + '\\s*\\(');
      if (re.test(l) && !l.includes(casing[bad] + '(')) errors.push(new CompileError(`'${bad}' was not declared — الأردوينو حساس لحالة الأحرف، اكتبها: ${casing[bad]}`, i + 1));
    }
    if (/\b(high|low|output|input)\b/.test(l) && /(digitalWrite|pinMode)/.test(l)) errors.push(new CompileError(`استخدم الأحرف الكبيرة: HIGH / LOW / OUTPUT / INPUT`, i + 1));
  });
  return errors;
}

function findMatching(s, i, open = '(', close = ')') {
  let d = 0;
  for (let k = i; k < s.length; k++) {
    if (s[k] === open) d++;
    else if (s[k] === close) { d--; if (d === 0) return k; }
  }
  return -1;
}

export function transpileArduino(src) {
  let s = stripComments(src);
  s = s.replace(/^\s*#include[^\n]*/gm, '');
  // كائنات المكتبات: Servo s; LiquidCrystal_I2C lcd(0x27, 16, 2);
  s = s.replace(/(^|\n)([ \t]*)(Servo|LiquidCrystal_I2C)\s+(\w+)\s*(?:\(([^)]*)\))?\s*;/g, (m, nl, ind, cls, name, args) => `${nl}${ind}let ${name} = new ${cls}(${args || ''});`);
  s = s.replace(/^\s*#define\s+(\w+)\s+([^\n]+)/gm, 'const $1 = $2;');
  s = s.replace(/\bsizeof\s*\(\s*(\w+)\s*\)\s*\/\s*sizeof\s*\(\s*\1\s*\[\s*0\s*\]\s*\)/g, '$1.length');
  s = s.replace(/\b(\d+(?:\.\d+)?)[fFuUlL]+\b/g, '$1');
  // تعريفات الدوال
  const fnNames = [];
  s = s.replace(new RegExp('(^|\\n)([ \\t]*)(?:static\\s+|inline\\s+)*' + TYPES + '\\s+(\\w+)\\s*\\(([^)]*)\\)\\s*\\{', 'g'), (m, nl, ind, name, params) => {
    fnNames.push(name);
    const ps = params.trim() === '' || params.trim() === 'void' ? '' : params.split(',').map((p) => {
      const mm = p.trim().replace(/\[\s*\]/g, '').replace(/[&*]/g, ' ').match(/(\w+)\s*(=.*)?$/);
      return mm ? mm[1] + (mm[2] ? mm[2] : '') : p;
    }).join(', ');
    return `${nl}${ind}async function ${name}(${ps}) {`;
  });
  // الأعداد الصحيحة: القسمة والتحويل تقطع الكسور مثل أردوينو الحقيقي
  const intVars = new Set();
  s = s.replace(new RegExp('(^|[;{}\\s(])((?:static\\s+|volatile\\s+|const\\s+)*' + INTT + ')\\s+([^;()]+);', 'g'), (m, pre, type, decl) => {
    if (/[\[{"]/.test(decl)) return m;
    const parts = decl.split(',').map((d) => {
      const mm = d.match(/^\s*(\w+)\s*(?:=\s*([\s\S]+))?$/); if (!mm) return d;
      intVars.add(mm[1]);
      return mm[2] !== undefined ? `${mm[1]} = __int(${mm[2].trim()})` : `${mm[1]} = 0`;
    });
    return `${pre}${type} ${parts.join(', ')};`;
  });
  s = s.replace(new RegExp('\\(\\s*' + INTT + '\\s*\\)\\s*\\(', 'g'), '__int(');
  s = s.replace(new RegExp('\\(\\s*' + INTT + '\\s*\\)\\s*([\\w.]+(?:\\([^()]*\\))?)', 'g'), '__int($1)');
  for (const v of intVars) s = s.replace(new RegExp('(^|[;{}()\\n]\\s*)' + v + '\\s*(=|\\+=|-=|\\*=|/=)(?!=)\\s*([^;]+);', 'gm'), (m, pre, op, expr) => `${pre}${v} = __int(${op === '=' ? '' : v + ' ' + op[0] + ' '}(${expr}));`);
  // التحويلات (casts)
  s = s.replace(new RegExp('\\(\\s*' + TYPES + '\\s*\\)\\s*', 'g'), '');
  // المتغيرات
  s = s.replace(new RegExp('\\b(?:static\\s+|volatile\\s+)*const\\s+' + TYPES + '\\s+(?=[A-Za-z_])', 'g'), 'const ');
  s = s.replace(new RegExp('\\b(?:static\\s+|volatile\\s+)*' + TYPES + '\\s+(?=[A-Za-z_])', 'g'), 'let ');
  // المصفوفات
  s = s.replace(/\b(let|const)\s+(\w+)\s*\[\s*\w*\s*\]\s*=\s*\{([^}]*)\}/g, '$1 $2 = [$3]');
  s = s.replace(/\b(let|const)\s+(\w+)\s*\[\s*\w*\s*\]\s*=\s*("(?:\\.|[^"\\])*")/g, '$1 $2 = $3');
  s = s.replace(/\blet\s+(\w+)\s*\[\s*(\w+)\s*\]\s*;/g, 'let $1 = new Array($2).fill(0);');
  // تأخير
  s = s.replace(/\bdelayMicroseconds\s*\(/g, 'await __delayUs(');
  s = s.replace(/(^|[^\w.])delay\s*\(/g, '$1await __delay(');
  s = s.replace(/(^|[^\w.])pulseIn\s*\(/g, '$1await pulseIn(');
  // استدعاء دوال المستخدم
  for (const f of fnNames) {
    if (f === 'setup' || f === 'loop') continue;
    s = s.replace(new RegExp('(^|[^\\w.])(?<!function )' + f + '\\s*\\(', 'g'), (m, pre) => `${pre}(await ${f}(`)
      ;
    // أغلق القوس الإضافي: نعيد بناءه بالمسح
    let out = '', i = 0;
    const tag = `(await ${f}(`;
    while (i < s.length) {
      const k = s.indexOf(tag, i);
      if (k < 0) { out += s.slice(i); break; }
      out += s.slice(i, k) + tag;
      const open = k + tag.length - 1;
      const close = findMatching(s, open);
      if (close < 0) { out += s.slice(open + 1); i = s.length; break; }
      out += s.slice(open + 1, close + 1) + ')';
      i = close + 1;
    }
    s = out;
  }
  // نقاط تنفّس داخل الحلقات لتجنّب تجميد المتصفح
  let out = '', i = 0;
  const re = /\b(while|for)\s*\(/g;
  let m;
  while ((m = re.exec(s))) {
    const open = s.indexOf('(', m.index);
    const close = findMatching(s, open);
    if (close < 0) break;
    let k = close + 1; while (k < s.length && /\s/.test(s[k])) k++;
    if (s[k] === '{') {
      out += s.slice(i, k + 1) + ' await __y();'; i = k + 1;
    } else if (s[k] === ';' && m[1] === 'while' && !/\}\s*$/.test(s.slice(0, m.index))) {
      out += s.slice(i, k) + '{ await __y(); }'; i = k + 1;
    } else {
      // جملة واحدة بدون أقواس
      let e = s.indexOf(';', k);
      if (e > 0) { out += s.slice(i, k) + '{ await __y(); ' + s.slice(k, e + 1) + ' }'; i = e + 1; }
    }
    re.lastIndex = Math.max(re.lastIndex, i);
  }
  out += s.slice(i);
  s = out;
  s = s.replace(/\bdo\s*\{/g, 'do { await __y();');
  return { js: s, functions: fnNames };
}

const STOP = Symbol('stop');

export const UNO_PROFILE = {
  name: 'الأونو', pinCount: 20, logic: 5, adcBits: 10, ledBuiltin: 13, pwm: PWM_PINS,
  consts: { A0: 14, A1: 15, A2: 16, A3: 17, A4: 18, A5: 19 },
  analogBase: 14, analogCount: 6, range: 'منافذ الأونو: 0–13 و A0–A5',
  label: (p) => (p >= 14 ? 'A' + (p - 14) : 'D' + p),
};

export class ArduinoRuntime {
  constructor(hooks, profile = UNO_PROFILE) {
    this.hooks = hooks; // {onPins, readPin(pin)->{v,floating}, serial(text), onError(e), onState(running), servo?, lcd?, pulseIn?}
    this.profile = profile;
    this.reset();
  }
  reset() {
    this.pins = Array.from({ length: this.profile.pinCount }, () => ({ mode: 'INPUT', value: 0, duty: null, tone: null, servo: null }));
    this.running = false;
    this.startTime = performance.now();
  }
  pinName(p) { return this.profile.label(p); }
  checkPin(p, fn) {
    const P = this.profile;
    if (typeof p !== 'number' || !Number.isFinite(p) || p < 0 || p >= P.pinCount) throw new Error(`رقم المنفذ ${p} غير صحيح في ${fn}() — ${P.range}`);
    p = Math.trunc(p);
    const bad = P.invalid?.(p);
    if (bad) throw new Error(`${fn}(${p}): ${bad}`);
    return p;
  }
  async start(code) {
    this.stop();
    const errors = lintArduino(code);
    if (errors.length) { this.hooks.onError({ type: 'compile', errors }); return false; }
    let tr;
    try { tr = transpileArduino(code); } catch (e) { this.hooks.onError({ type: 'compile', errors: [new CompileError(e.message, 0)] }); return false; }
    this.reset();
    this.code = code;
    const token = (this.token = {});
    const self = this;
    let lastYield = performance.now();
    const alive = () => { if (self.token !== token) throw STOP; };
    const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
    const api = {
      HIGH: 1, LOW: 0, OUTPUT: 'OUTPUT', INPUT: 'INPUT', INPUT_PULLUP: 'INPUT_PULLUP', INPUT_PULLDOWN: 'INPUT_PULLDOWN', LED_BUILTIN: self.profile.ledBuiltin,
      ...self.profile.consts,
      PI: Math.PI, DEC: 10, HEX: 16, BIN: 2,
      pinMode(p, m) {
        alive(); p = self.checkPin(p, 'pinMode');
        if (!['OUTPUT', 'INPUT', 'INPUT_PULLUP', 'INPUT_PULLDOWN'].includes(m)) throw new Error(`pinMode: الوضع لازم يكون OUTPUT أو INPUT أو INPUT_PULLUP`);
        if (m === 'OUTPUT' && self.profile.inputOnly?.includes(p)) throw new Error(`GPIO${p} إدخال فقط (Input only) — ما يقدر يكون OUTPUT. استخدم منفذ ثاني مثل 23 أو 25.`);
        if (m === 'OUTPUT' && self.profile.analogOnly?.includes(p)) throw new Error(`${self.pinName(p)} منفذ تناظري فقط — ما يقدر يكون OUTPUT.`);
        Object.assign(self.pins[p], { mode: m, duty: null, value: 0, servo: null });
        self.hooks.onPins();
      },
      digitalWrite(p, v) {
        alive(); p = self.checkPin(p, 'digitalWrite');
        const pin = self.pins[p];
        v = v ? 1 : 0;
        if (pin.mode === 'OUTPUT') { pin.value = v; pin.duty = null; }
        else { pin.mode = v ? 'INPUT_PULLUP' : 'INPUT'; pin._noPinMode = true; } // سلوك حقيقي: يفعّل مقاومة السحب
        self.hooks.onPins();
      },
      digitalRead(p) {
        alive(); p = self.checkPin(p, 'digitalRead');
        const pin = self.pins[p];
        if (pin.mode === 'OUTPUT') return pin.value;
        const r = self.hooks.readPin(p);
        if (r.floating) { self.floatingWarn?.(p); return Math.random() < 0.5 ? 1 : 0; }
        return r.v > self.profile.logic / 2 ? 1 : 0;
      },
      analogWrite(p, v) {
        alive(); p = self.checkPin(p, 'analogWrite');
        const pin = self.pins[p];
        v = Math.max(0, Math.min(255, Math.round(v)));
        const pwmOk = self.profile.pwm === 'all' ? !(self.profile.inputOnly || []).includes(p) && !(self.profile.noPwm || []).includes(p) : self.profile.pwm.includes(p);
        if (!pwmOk) { self.hooks.warn?.(`analogWrite على ${self.pinName(p)}: هذا المنفذ ما يدعم PWM — راح يشتغل كـ HIGH/LOW`); pin.mode = 'OUTPUT'; pin.value = v >= 128 ? 1 : 0; pin.duty = null; }
        else { pin.mode = 'OUTPUT'; pin.value = v > 0 ? 1 : 0; pin.duty = v === 0 || v === 255 ? null : v / 255; }
        self.hooks.onPins();
      },
      analogRead(p) {
        alive();
        const P = self.profile;
        if (P.analogBase != null && p >= 0 && p < P.analogCount) p += P.analogBase;
        p = self.checkPin(p, 'analogRead');
        if (!(P.adcPins ? P.adcPins.includes(p) : p >= P.analogBase)) throw new Error(`analogRead على ${self.pinName(p)}: هذا المنفذ ما يقرأ تناظري. ${P.adcHint || ''}`);
        const max = (1 << P.adcBits) - 1;
        const r = self.hooks.readPin(p);
        if (r.floating) return Math.floor(max * (0.3 + Math.random() * 0.3));
        return Math.max(0, Math.min(max, Math.round((r.v / (P.adcRef || P.logic)) * max)));
      },
      analogReadResolution() {}, analogWriteResolution() {},
      ledcAttach(p, f, res) { p = self.checkPin(p, 'ledcAttach'); self.pins[p].mode = 'OUTPUT'; self.pins[p].res = res || 8; return true; },
      ledcWrite(p, d) { p = self.checkPin(p, 'ledcWrite'); const pin = self.pins[p]; const max = (1 << (pin.res || 8)) - 1; d = Math.max(0, Math.min(max, d)); pin.mode = 'OUTPUT'; pin.value = d > 0 ? 1 : 0; pin.duty = d === 0 || d === max ? null : d / max; self.hooks.onPins(); },
      Servo: class {
        constructor() { this.p = null; this.a = 90; }
        attach(p) { this.p = self.checkPin(p, 'servo.attach'); Object.assign(self.pins[this.p], { mode: 'OUTPUT', value: 1, duty: 0.075, servo: this.a }); self.hooks.onPins(); return 1; }
        write(a) { alive(); this.a = Math.max(0, Math.min(180, Math.round(a))); if (this.p != null) { self.pins[this.p].servo = this.a; self.hooks.onPins(); } }
        read() { return this.a; }
        attached() { return this.p != null; }
        detach() { if (this.p != null) { self.pins[this.p].servo = null; self.pins[this.p].duty = null; self.pins[this.p].value = 0; self.hooks.onPins(); } this.p = null; }
      },
      LiquidCrystal_I2C: class {
        constructor(addr = 0x27, cols = 16, rows = 2) { this.addr = addr; this.cols = cols; this.rows = rows; }
        _(op, a) { alive(); self.hooks.lcd?.({ op, ...a, addr: this.addr }); }
        init() { this._('init'); } begin() { this._('init'); } backlight() { this._('backlight', { on: true }); } noBacklight() { this._('backlight', { on: false }); }
        clear() { this._('clear'); } home() { this._('cursor', { c: 0, r: 0 }); } setCursor(c, r) { this._('cursor', { c, r }); }
        print(x) { this._('print', { text: typeof x === 'number' && !Number.isInteger(x) ? x.toFixed(2) : String(x) }); }
      },
      Wire: { begin(sda, scl) { self.i2c = { sda, scl }; }, setClock() {} },
      tone(p, f, d) {
        alive(); p = self.checkPin(p, 'tone');
        Object.assign(self.pins[p], { mode: 'OUTPUT', value: 1, duty: 0.5, tone: f, servo: null });
        self.hooks.onPins();
        if (d) setTimeout(() => { if (self.token === token && self.pins[p].tone === f) api.noTone(p); }, d);
      },
      noTone(p) { p = self.checkPin(p, 'noTone'); Object.assign(self.pins[p], { value: 0, duty: null, tone: null }); self.hooks.onPins(); },
      millis: () => Math.floor(performance.now() - self.startTime),
      micros: () => Math.floor((performance.now() - self.startTime) * 1000),
      map: (x, a, b, c, d) => Math.trunc(((x - a) * (d - c)) / (b - a) + c),
      constrain: (x, a, b) => Math.min(b, Math.max(a, x)),
      __int: (x) => { const n = Number(x); return Number.isFinite(n) ? Math.trunc(n) : 0; },
      random: (a, b) => (b === undefined ? Math.floor(Math.random() * a) : Math.floor(a + Math.random() * (b - a))),
      randomSeed() {}, abs: Math.abs, min: Math.min, max: Math.max, pow: Math.pow, sqrt: Math.sqrt, sq: (x) => x * x,
      sin: Math.sin, cos: Math.cos, floor: Math.floor, ceil: Math.ceil, round: Math.round,
      bitRead: (x, n) => (x >> n) & 1,
      String: (x) => String(x),
      async pulseIn(p, level = 1, timeout = 1000000) { alive(); p = self.checkPin(p, 'pulseIn'); const r = self.hooks.pulseIn ? await self.hooks.pulseIn(p, level, timeout) : 0; alive(); return r; },
      Serial: {
        begin(b) { self.baud = b; },
        print(x, f) { alive(); self.hooks.serial(f === 16 ? Number(x).toString(16).toUpperCase() : f === 2 ? Number(x).toString(2) : typeof x === 'number' && !Number.isInteger(x) ? x.toFixed(2) : String(x)); },
        println(x = '', f) { this.print(x, f); self.hooks.serial('\n'); },
        available: () => 0, read: () => -1, write(x) { this.print(x); },
      },
      async __delay(ms) {
        alive();
        if (!(ms >= 0)) throw new Error('delay() يحتاج رقم موجب بالمللي ثانية');
        const end = performance.now() + ms;
        while (performance.now() < end) { alive(); await sleep(Math.min(50, end - performance.now())); }
        lastYield = performance.now(); alive();
      },
      async __delayUs(us) { await api.__delay(us / 1000); },
      async __y() {
        alive();
        if (performance.now() - lastYield > 12) { await sleep(0); lastYield = performance.now(); alive(); }
      },
    };
    // كائن يتحقق من التعريفات
    const names = Object.keys(api);
    let fn;
    try {
      const AsyncFunction = Object.getPrototypeOf(async function () {}).constructor;
      fn = new AsyncFunction(...names, `"use strict";\n${tr.js}\n;return { setup: typeof setup==='function'?setup:null, loop: typeof loop==='function'?loop:null };`);
    } catch (e) {
      this.hooks.onError({ type: 'compile', errors: [new CompileError(translateJsError(e.message), 0)] });
      return false;
    }
    this.running = true;
    this.hooks.onState(true);
    this.hooks.onPins();
    (async () => {
      try {
        const prog = await fn(...names.map((n) => api[n]));
        if (prog.setup) await prog.setup();
        while (self.token === token) {
          if (prog.loop) await prog.loop();
          await api.__y();
          if (!prog.loop) await sleep(100);
        }
      } catch (e) {
        if (e === STOP) return;
        if (self.token === token) {
          self.hooks.onError({ type: 'runtime', message: translateJsError(e.message || String(e)) });
          self.stop();
        }
      }
    })();
    return true;
  }
  stop() {
    this.token = null;
    if (this.running) {
      this.running = false;
      this.pins.forEach((p) => Object.assign(p, { mode: 'INPUT', value: 0, duty: null, tone: null, servo: null }));
      this.hooks.onState(false);
      this.hooks.onPins();
    }
  }
}

export function translateJsError(msg) {
  let m = msg.match(/^(\w+) is not defined/);
  if (m) return `'${m[1]}' was not declared in this scope — المتغير أو الدالة "${m[1]}" غير معرّف. تأكد من الكتابة وحالة الأحرف، أو عرّفه قبل الاستخدام.`;
  m = msg.match(/Assignment to constant variable/);
  if (m) return 'assignment of read-only variable — تحاول تغيير قيمة ثابت (const).';
  m = msg.match(/Unexpected token '?(.+?)'?$/);
  if (m) return `خطأ في الصياغة قرب '${m[1]}' — راجع الأقواس والفواصل المنقوطة.`;
  m = msg.match(/(\S+) is not a function/);
  if (m) return `'${m[1]}' ليست دالة معروفة في الأردوينو.`;
  return msg;
}

export const ARDUINO_EXAMPLES = {
  blink: { name: 'وميض LED (Blink)', code: `// وميض LED على المنفذ 13
const int ledPin = 13;

void setup() {
  pinMode(ledPin, OUTPUT);
  Serial.begin(9600);
}

void loop() {
  digitalWrite(ledPin, HIGH);
  Serial.println("ON");
  delay(500);
  digitalWrite(ledPin, LOW);
  Serial.println("OFF");
  delay(500);
}
` },
  fade: { name: 'تلاشي الإضاءة PWM', code: `// تلاشي LED بالـ PWM على المنفذ 9
int led = 9;
int brightness = 0;
int step = 5;

void setup() {
  pinMode(led, OUTPUT);
}

void loop() {
  analogWrite(led, brightness);
  brightness = brightness + step;
  if (brightness <= 0 || brightness >= 255) {
    step = -step;
  }
  delay(30);
}
` },
  button: { name: 'زر يتحكم في LED', code: `// زر على المنفذ 2 (مع GND) و LED على المنفذ 13
const int buttonPin = 2;
const int ledPin = 13;

void setup() {
  pinMode(buttonPin, INPUT_PULLUP);
  pinMode(ledPin, OUTPUT);
  Serial.begin(9600);
}

void loop() {
  int state = digitalRead(buttonPin);
  if (state == LOW) {          // مع PULLUP: الضغط = LOW
    digitalWrite(ledPin, HIGH);
  } else {
    digitalWrite(ledPin, LOW);
  }
  delay(10);
}
` },
  pot: { name: 'قراءة البوتنشيوميتر', code: `// البوتنشيوميتر: الطرفين على 5V و GND والأوسط على A0
void setup() {
  Serial.begin(9600);
  pinMode(9, OUTPUT);
}

void loop() {
  int value = analogRead(A0);
  float volts = value * (5.0 / 1023.0);
  Serial.print("A0 = ");
  Serial.print(value);
  Serial.print("  V = ");
  Serial.println(volts);
  analogWrite(9, map(value, 0, 1023, 0, 255));
  delay(200);
}
` },
  traffic: { name: 'إشارة مرور', code: `// إشارة مرور: أحمر 12، أصفر 11، أخضر 10
int red = 12, yellow = 11, green = 10;

void setLights(int r, int y, int g) {
  digitalWrite(red, r);
  digitalWrite(yellow, y);
  digitalWrite(green, g);
}

void setup() {
  pinMode(red, OUTPUT);
  pinMode(yellow, OUTPUT);
  pinMode(green, OUTPUT);
}

void loop() {
  setLights(HIGH, LOW, LOW);
  delay(2000);
  setLights(LOW, LOW, HIGH);
  delay(2000);
  setLights(LOW, HIGH, LOW);
  delay(700);
}
` },
  buzzer: { name: 'نغمة بالطنّان', code: `// طنّان على المنفذ 8
int melody[] = {262, 294, 330, 349, 392, 440, 494, 523};

void setup() {
}

void loop() {
  for (int i = 0; i < 8; i++) {
    tone(8, melody[i], 200);
    delay(260);
  }
  noTone(8);
  delay(1000);
}
` },
  ldr: { name: 'حساس الضوء', code: `// LDR مع مقاومة 10k كمقسم جهد على A0
void setup() {
  Serial.begin(9600);
  pinMode(13, OUTPUT);
}

void loop() {
  int light = analogRead(A0);
  Serial.println(light);
  if (light < 400) {
    digitalWrite(13, HIGH);   // الجو مظلم: شغّل الإضاءة
  } else {
    digitalWrite(13, LOW);
  }
  delay(250);
}
` },
};
