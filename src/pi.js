// ومضة — مشغّل بايثون للراسبيري باي عبر Pyodide مع مكتبتي RPi.GPIO و gpiozero محاكاتين

export const PI_HEADER = [
  '3V3', '5V', 'GPIO2', '5V', 'GPIO3', 'GND', 'GPIO4', 'GPIO14', 'GND', 'GPIO15',
  'GPIO17', 'GPIO18', 'GPIO27', 'GND', 'GPIO22', 'GPIO23', '3V3', 'GPIO24', 'GPIO10', 'GND',
  'GPIO9', 'GPIO25', 'GPIO11', 'GPIO8', 'GND', 'GPIO7', 'GPIO0', 'GPIO1', 'GPIO5', 'GND',
  'GPIO6', 'GPIO12', 'GPIO13', 'GND', 'GPIO19', 'GPIO16', 'GPIO26', 'GPIO20', 'GND', 'GPIO21',
];
const PYODIDE_BASE = (typeof window !== 'undefined' && window.PYODIDE_BASE) || 'https://cdn.jsdelivr.net/pyodide/v0.27.2/full/';
const BOARD_TO_BCM = {};
PI_HEADER.forEach((n, i) => { const m = n.match(/^GPIO(\d+)$/); if (m) BOARD_TO_BCM[i + 1] = +m[1]; });

const PY_GPIO = `
import js_pi
BCM = 11
BOARD = 10
OUT = 0
IN = 1
HIGH = 1
LOW = 0
PUD_OFF = 20
PUD_DOWN = 21
PUD_UP = 22
RISING = 31
FALLING = 32
BOTH = 33
_mode = None
def _list(ch):
    return ch if isinstance(ch, (list, tuple)) else [ch]
def setmode(m):
    global _mode
    _mode = m
    js_pi.setmode(m)
def getmode():
    return _mode
def setwarnings(flag):
    pass
def setup(channel, direction, pull_up_down=PUD_OFF, initial=-1):
    if _mode is None:
        raise RuntimeError("Please set pin numbering mode using GPIO.setmode(GPIO.BOARD) or GPIO.setmode(GPIO.BCM)")
    for c in _list(channel):
        js_pi.setup(c, direction, pull_up_down, initial)
def output(channel, value):
    vals = value if isinstance(value, (list, tuple)) else [value] * len(_list(channel))
    for c, v in zip(_list(channel), vals):
        js_pi.output(c, 1 if v else 0)
def input(channel):
    return js_pi.input(channel)
def cleanup(channel=None):
    js_pi.cleanup()
class PWM:
    def __init__(self, channel, frequency):
        self.ch = channel
        self.f = frequency
    def start(self, dc):
        js_pi.pwm(self.ch, dc)
    def ChangeDutyCycle(self, dc):
        js_pi.pwm(self.ch, dc)
    def ChangeFrequency(self, f):
        self.f = f
    def stop(self):
        js_pi.pwm(self.ch, 0)
`;

const PY_GPIOZERO = `
import js_pi, asyncio
def _pin(p):
    if isinstance(p, str):
        p = p.upper().replace("GPIO", "").replace("BCM", "")
        if p.startswith("BOARD"):
            return js_pi.board_to_bcm(int(p[5:]))
        return int(p)
    return p
class OutputDevice:
    def __init__(self, pin, active_high=True, initial_value=False):
        self.pin = _pin(pin)
        self.active_high = active_high
        js_pi.zsetup(self.pin, 0, 0)
        self._v = 0
        if initial_value: self.on()
    def on(self):
        js_pi.stopblink(self.pin)
        self._v = 1
        js_pi.zout(self.pin, 1 if self.active_high else 0)
    def off(self):
        js_pi.stopblink(self.pin)
        self._v = 0
        js_pi.zout(self.pin, 0 if self.active_high else 1)
    def toggle(self):
        self.off() if self._v else self.on()
    @property
    def value(self):
        return self._v
    @value.setter
    def value(self, v):
        self.on() if v else self.off()
    @property
    def is_lit(self):
        return bool(self._v)
    @property
    def is_active(self):
        return bool(self._v)
    def blink(self, on_time=1, off_time=1, n=None, background=True):
        js_pi.blink(self.pin, on_time, off_time, -1 if n is None else n)
    def beep(self, on_time=1, off_time=1, n=None, background=True):
        self.blink(on_time, off_time, n)
    def close(self):
        self.off()
class LED(OutputDevice):
    pass
class Buzzer(OutputDevice):
    pass
class DigitalOutputDevice(OutputDevice):
    pass
class PWMLED:
    def __init__(self, pin, active_high=True, initial_value=0, frequency=100):
        self.pin = _pin(pin)
        js_pi.zsetup(self.pin, 0, 0)
        self._v = 0
        self.value = initial_value
    @property
    def value(self):
        return self._v
    @value.setter
    def value(self, v):
        if v < 0 or v > 1:
            raise ValueError("PWMLED.value لازم تكون بين 0 و 1")
        self._v = v
        js_pi.stopblink(self.pin)
        js_pi.pwm(self.pin, v * 100)
    def on(self):
        self.value = 1
    def off(self):
        self.value = 0
    def toggle(self):
        self.value = 0 if self._v else 1
    @property
    def is_lit(self):
        return self._v > 0
    def pulse(self, fade_in_time=1, fade_out_time=1, n=None, background=True):
        js_pi.pulse(self.pin, fade_in_time, fade_out_time)
    def blink(self, on_time=1, off_time=1, n=None, background=True):
        js_pi.blink(self.pin, on_time, off_time, -1 if n is None else n)
    def close(self):
        self.off()
class Button:
    def __init__(self, pin, pull_up=True, bounce_time=None, hold_time=1):
        self.pin = _pin(pin)
        self.pull_up = pull_up
        js_pi.zsetup(self.pin, 1, 22 if pull_up else 21)
        self.when_pressed = None
        self.when_released = None
        self._last = self.is_pressed
        asyncio.ensure_future(self._watch())
    @property
    def is_pressed(self):
        v = js_pi.input(self.pin)
        return (v == 0) if self.pull_up else (v == 1)
    @property
    def value(self):
        return 1 if self.is_pressed else 0
    async def _watch(self):
        while js_pi.running():
            await js_pi.sleep(0.02)
            p = self.is_pressed
            if p != self._last:
                self._last = p
                cb = self.when_pressed if p else self.when_released
                if cb:
                    r = cb()
                    if asyncio.iscoroutine(r):
                        await r
    def close(self):
        pass
class MotionSensor(Button):
    def __init__(self, pin, pull_up=False, **kw):
        Button.__init__(self, pin, pull_up=pull_up)
    @property
    def motion_detected(self):
        return self.is_pressed
    @property
    def when_motion(self):
        return self.when_pressed
    @when_motion.setter
    def when_motion(self, f):
        self.when_pressed = f
    @property
    def when_no_motion(self):
        return self.when_released
    @when_no_motion.setter
    def when_no_motion(self, f):
        self.when_released = f
class Motor:
    def __init__(self, forward, backward, enable=None, pwm=True):
        self.f = _pin(forward); self.b = _pin(backward)
        self.e = _pin(enable) if enable is not None else None
        js_pi.zsetup(self.f, 0, 0); js_pi.zsetup(self.b, 0, 0)
        if self.e is not None: js_pi.zsetup(self.e, 0, 0)
        self._v = 0
    def _set(self, v):
        if v < -1 or v > 1:
            raise ValueError("سرعة المحرك لازم تكون بين 0 و 1")
        self._v = v; s = abs(v)
        if self.e is None:
            js_pi.pwm(self.f, s * 100 if v > 0 else 0); js_pi.pwm(self.b, s * 100 if v < 0 else 0)
        else:
            js_pi.zout(self.f, 1 if v > 0 else 0); js_pi.zout(self.b, 1 if v < 0 else 0); js_pi.pwm(self.e, s * 100)
    def forward(self, speed=1):
        self._set(speed)
    def backward(self, speed=1):
        self._set(-speed)
    def stop(self):
        self._set(0)
    def reverse(self):
        self._set(-self._v)
    @property
    def value(self):
        return self._v
    @value.setter
    def value(self, v):
        self._set(v)
    @property
    def is_active(self):
        return self._v != 0
class Servo:
    def __init__(self, pin, initial_value=0, min_pulse_width=1/1000, max_pulse_width=2/1000, frame_width=20/1000):
        self.pin = _pin(pin)
        js_pi.zsetup(self.pin, 0, 0)
        self._v = 0
        self.value = initial_value
    @property
    def value(self):
        return self._v
    @value.setter
    def value(self, v):
        if v is None:
            return
        if v < -1 or v > 1:
            raise ValueError("قيمة السيرفو لازم تكون بين -1 و 1")
        self._v = v
        js_pi.servo(self.pin, (v + 1) * 90)
    def min(self):
        self.value = -1
    def mid(self):
        self.value = 0
    def max(self):
        self.value = 1
class AngularServo(Servo):
    def __init__(self, pin, initial_angle=0, min_angle=-90, max_angle=90, **kw):
        self.min_angle = min_angle; self.max_angle = max_angle
        Servo.__init__(self, pin)
        self.angle = initial_angle
    @property
    def angle(self):
        return self.min_angle + (self._v + 1) / 2 * (self.max_angle - self.min_angle)
    @angle.setter
    def angle(self, a):
        self.value = (a - self.min_angle) / (self.max_angle - self.min_angle) * 2 - 1
class DistanceSensor:
    def __init__(self, echo, trigger, max_distance=1, **kw):
        self.echo = _pin(echo); self.trig = _pin(trigger); self.max_distance = max_distance
        js_pi.zsetup(self.trig, 0, 0); js_pi.zsetup(self.echo, 1, 20)
    @property
    def distance(self):
        return min(self.max_distance, js_pi.distance(self.echo, self.trig))
`;

const PY_PRELUDE = `
import js_pi, asyncio
async def __sleep(t):
    await js_pi.sleep(t)
async def __yield():
    await js_pi.breathe()
async def __pause():
    while True:
        await js_pi.sleep(0.2)
async def __wait_btn(b, pressed):
    while b.is_pressed != pressed:
        await js_pi.sleep(0.02)
`;

export function transformPython(src) {
  let lines = src.replace(/\t/g, '    ').split('\n');
  const userFns = [];
  lines = lines.map((l) => {
    const m = l.match(/^def\s+(\w+)\s*\(/);
    if (m) { userFns.push(m[1]); return l.replace(/^def\s+/, 'async def '); }
    return l;
  });
  let s = lines.join('\n');
  s = s.replace(/^(\s*)from\s+signal\s+import\s+pause\s*$/gm, '$1pass');
  s = s.replace(/\bsignal\.pause\s*\(\s*\)/g, 'await __pause()');
  s = s.replace(/\btime\.sleep\s*\(/g, 'await __sleep(');
  s = s.replace(/(^|[^\w.])sleep\s*\(/gm, '$1await __sleep(');
  s = s.replace(/(^|[^\w.])pause\s*\(\s*\)/gm, '$1await __pause()');
  s = s.replace(/(\w+)\.wait_for_press\s*\(\s*\)/g, 'await __wait_btn($1, True)');
  s = s.replace(/(\w+)\.wait_for_release\s*\(\s*\)/g, 'await __wait_btn($1, False)');
  for (const f of userFns) s = s.replace(new RegExp('(^|[^\\w.])(?<!def )' + f + '\\s*\\(', 'gm'), (m, pre) => `${pre}await ${f}(`);
  // لا تضف await قبل اسم دالة مُمرّرة كقيمة (when_pressed = f) — هذا تلقائياً لأنه بدون أقواس
  // نقاط تنفّس داخل الحلقات
  const out = [];
  const L = s.split('\n');
  for (let i = 0; i < L.length; i++) {
    out.push(L[i]);
    const t = L[i].replace(/#.*$/, '').trimEnd();
    if (/^\s*(while|for)\b.*:$/.test(t)) {
      let j = i + 1; while (j < L.length && !L[j].trim()) j++;
      const ind = j < L.length ? L[j].match(/^\s*/)[0] : '    ';
      const cur = L[i].match(/^\s*/)[0];
      if (ind.length > cur.length) {
        if (/^\s*(if|for|while|try|with|def|class|async|@|elif|else|except|finally|match)\b/.test(L[j]) || L[j].trim().startsWith('#')) out.push(ind + 'await __yield()');
        else { for (let k = i + 1; k < j; k++) out.push(L[k]); out.push(ind + 'await __yield(); ' + L[j].trim()); i = j; }
      }
    }
  }
  return { py: out.join('\n'), lineOffset: 0 };
}

// Pyodide مشترك لكل مشغّلات بايثون (يُحمّل مرة واحدة)
let _py = null;
export async function getPyodide(onLoading) {
  if (_py) return _py;
  _py = (async () => {
    onLoading?.('جاري تحميل بايثون (Pyodide) لأول مرة… ~10MB');
    if (!window.loadPyodide) {
      await new Promise((res, rej) => {
        const s = document.createElement('script');
        s.src = PYODIDE_BASE + 'pyodide.js';
        s.onload = res; s.onerror = () => rej(new Error('تعذر تحميل Pyodide — تأكد من الاتصال بالإنترنت'));
        document.head.appendChild(s);
      });
    }
    const py = await window.loadPyodide({ indexURL: PYODIDE_BASE });
    onLoading?.(null);
    return py;
  })();
  try { return await _py; } catch (e) { _py = null; onLoading?.(null); throw e; }
}

export class PiRuntime {
  constructor(hooks) {
    this.hooks = hooks; // {onPins, readPin(bcm)->{v,floating}, out(text), onError(msg), onState(running), onLoading(state)}
    this.pyodide = null;
    this.reset();
  }
  reset() {
    this.pins = {}; // bcm -> {mode:'OUT'|'IN', value, duty, pull}
    this.mode = null;
    this.timers = [];
    this.running = false;
  }
  pin(b) { return (this.pins[b] ||= { mode: 'IN', value: 0, duty: null, pull: 'OFF' }); }
  async load() {
    if (this.pyodide) return this.pyodide;
    if (this._loading) return this._loading;
    this._loading = (async () => {
      const py = await getPyodide(this.hooks.onLoading);
      py.FS.mkdirTree('/home/pyodide/RPi');
      py.FS.writeFile('/home/pyodide/RPi/__init__.py', '');
      py.FS.writeFile('/home/pyodide/RPi/GPIO.py', PY_GPIO);
      py.FS.writeFile('/home/pyodide/gpiozero.py', PY_GPIOZERO);
      this.bridge = this.makeBridge();
      this.pyodide = py;
      return py;
    })();
    try { return await this._loading; } catch (e) { this._loading = null; this.hooks.onLoading(null); throw e; }
  }
  bcm(ch) {
    ch = Number(ch);
    if (this.mode === 10) {
      const b = BOARD_TO_BCM[ch];
      if (b === undefined) throw new Error(`الدبوس رقم ${ch} (BOARD) ليس GPIO — هو ${PI_HEADER[ch - 1] || 'غير موجود'}`);
      return b;
    }
    if (!(ch >= 0 && ch <= 27)) throw new Error(`GPIO${ch} غير موجود — أرقام BCM من 0 إلى 27`);
    return ch;
  }
  makeBridge() {
    const self = this;
    const alive = () => { if (!self.running) throw new Error('STOP'); };
    return {
      setmode(m) { self.mode = m; },
      board_to_bcm: (n) => BOARD_TO_BCM[n],
      setup(ch, dir, pud, initial) {
        alive();
        const p = self.pin(self.bcm(ch));
        p.mode = dir === 0 ? 'OUT' : 'IN';
        p.pull = pud === 22 ? 'UP' : pud === 21 ? 'DOWN' : 'OFF';
        p.value = initial === 1 ? 1 : 0; p.duty = null;
        self.hooks.onPins();
      },
      zsetup(b, dir, pud) { alive(); const p = self.pin(b); p.mode = dir === 0 ? 'OUT' : 'IN'; p.pull = pud === 22 ? 'UP' : pud === 21 ? 'DOWN' : 'OFF'; p.duty = null; self.hooks.onPins(); },
      output(ch, v) {
        alive();
        const b = self.bcm(ch); const p = self.pin(b);
        if (p.mode !== 'OUT') throw new Error(`The GPIO channel has not been set up as an OUTPUT — لازم GPIO.setup(${ch}, GPIO.OUT) قبل output`);
        p.value = v; p.duty = null; self.hooks.onPins();
      },
      zout(b, v) { alive(); const p = self.pin(b); p.value = v; p.duty = null; self.hooks.onPins(); },
      input(ch) {
        alive();
        const b = self.mode === null ? Number(ch) : self.bcm(ch);
        const p = self.pin(b);
        if (p.mode === 'OUT') return p.value;
        const r = self.hooks.readPin(b);
        if (r.floating) return Math.random() < 0.5 ? 1 : 0;
        return r.v > 1.65 ? 1 : 0;
      },
      pwm(ch, dc) {
        alive();
        const b = typeof ch === 'number' && self.mode !== null ? self.bcm(ch) : Number(ch);
        const p = self.pin(b); p.mode = 'OUT';
        dc = Math.max(0, Math.min(100, dc)) / 100;
        p.value = dc > 0 ? 1 : 0; p.duty = dc > 0 && dc < 1 ? dc : null; self.hooks.onPins();
      },
      blink(b, on, off, n) {
        self.clearPinTimer(b);
        const p = self.pin(b); p.mode = 'OUT';
        let count = 0, state = 0;
        const step = () => {
          if (!self.running) return;
          state = 1 - state; p.value = state; p.duty = null; self.hooks.onPins();
          if (!state) count++;
          if (n >= 0 && count >= n) return;
          const t = setTimeout(step, (state ? on : off) * 1000); self.timers.push({ b, t });
        };
        step();
      },
      pulse(b, fin, fout) {
        self.clearPinTimer(b);
        const p = self.pin(b); p.mode = 'OUT';
        const t0 = performance.now();
        const t = setInterval(() => {
          const T = (fin + fout) * 1000; const x = ((performance.now() - t0) % T) / 1000;
          const v = x < fin ? x / fin : 1 - (x - fin) / fout;
          p.value = v > 0.01 ? 1 : 0; p.duty = v > 0.01 && v < 0.99 ? v : null; self.hooks.onPins();
        }, 40);
        self.timers.push({ b, t, interval: true });
      },
      stopblink(b) { self.clearPinTimer(b); },
      servo(b, a) { alive(); const p = self.pin(b); p.mode = 'OUT'; p.value = 1; p.duty = 0.075; p.servo = Math.max(0, Math.min(180, a)); self.hooks.onPins(); },
      distance(echo, trig) { const d = self.hooks.distance?.(echo, trig); return d == null ? 1.0 : d; },
      cleanup() { for (const k in self.pins) Object.assign(self.pins[k], { mode: 'IN', value: 0, duty: null, pull: 'OFF' }); self.hooks.onPins(); },
      running: () => self.running,
      sleep: (t) => new Promise((res, rej) => {
        if (!self.running) return rej(new Error('STOP'));
        const ms = Math.max(0, Number(t) * 1000);
        const end = performance.now() + ms;
        const tick = () => { if (!self.running) return rej(new Error('STOP')); const left = end - performance.now(); if (left <= 0) res(); else setTimeout(tick, Math.min(50, left)); };
        tick();
      }),
      breathe: () => new Promise((res, rej) => {
        if (!self.running) return rej(new Error('STOP'));
        const now = performance.now();
        if (now - (self._ly || 0) > 12) { self._ly = now; setTimeout(() => (self.running ? res() : rej(new Error('STOP'))), 0); } else res();
      }),
    };
  }
  clearPinTimer(b) {
    this.timers = this.timers.filter((x) => { if (x.b === b) { x.interval ? clearInterval(x.t) : clearTimeout(x.t); return false; } return true; });
  }
  async start(code) {
    this.stop();
    let py;
    try { py = await this.load(); } catch (e) { this.hooks.onError(e.message); return false; }
    this.reset();
    this.running = true;
    this.hooks.onState(true);
    // كل مشغّل يسجّل جسره ومخرجاته قبل التشغيل (Pyodide مشترك)
    py.registerJsModule('js_pi', this.bridge);
    py.setStdout({ batched: (t) => this.hooks.out(t + '\n') });
    py.setStderr({ batched: (t) => this.hooks.out(t + '\n') });
    const { py: src } = transformPython(code);
    const runId = (this.runId = (this.runId || 0) + 1);
    try {
      // أعد تحميل الوحدات لتصفير الحالة بين التشغيلات
      const head = `import sys\nfor _m in ['RPi.GPIO','RPi','gpiozero','js_pi']:\n    sys.modules.pop(_m, None)\n` + PY_PRELUDE + '\n';
      this.lineOffset = head.split('\n').length - 1;
      await py.runPythonAsync(head + src);
      if (this.runId === runId && this.running) {
        // انتهى البرنامج؛ نُبقي حالة المنافذ كما هي (مثل الواقع) ما لم يستدع cleanup
        const hasTimers = this.timers.length > 0;
        if (!hasTimers) { this.running = false; this.hooks.onState(false, true); }
      }
    } catch (e) {
      const msg = String(e.message || e);
      if (/STOP/.test(msg) && !this.running) return true;
      if (this.runId === runId) { this.hooks.onError(translatePyError(msg, this.lineOffset)); this.stop(); }
    }
    return true;
  }
  stop() {
    const was = this.running;
    this.running = false;
    for (const x of this.timers) x.interval ? clearInterval(x.t) : clearTimeout(x.t);
    this.timers = [];
    for (const k in this.pins) Object.assign(this.pins[k], { mode: 'IN', value: 0, duty: null, pull: 'OFF' });
    if (was) this.hooks.onState(false);
    this.hooks.onPins();
  }
}

export function translatePyError(msg, offset = 0) {
  const lines = msg.trim().split('\n').filter((l) => !/File "<exec>"|pyodide|_pyodide|^\s*\^+\s*$|^\s+/.test(l) || /line \d+/.test(l));
  const last = msg.trim().split('\n').pop();
  const lineM = [...msg.matchAll(/File "<exec>", line (\d+)/g)].pop();
  const ln = lineM ? ` (السطر ${Math.max(1, +lineM[1] - offset)})` : '';
  let m;
  if ((m = last.match(/NameError: name '(\w+)' is not defined/))) return `${last}${ln}\n← الاسم "${m[1]}" غير معرّف. هل نسيت الاستيراد (import) أو أخطأت في الكتابة؟`;
  if (/IndentationError/.test(last)) return `${last}${ln}\n← خطأ في المسافات البادئة: بايثون يعتمد على المسافات لتحديد الكتل. استخدم 4 مسافات بشكل ثابت.`;
  if (/SyntaxError/.test(last)) return `${last}${ln}\n← خطأ في الصياغة: راجع النقطتين ":" بعد if/while/def والأقواس.`;
  if ((m = last.match(/ModuleNotFoundError: No module named '([\w.]+)'/))) return `${last}\n← المكتبة "${m[1]}" غير متوفرة في المحاكي. المتاح: RPi.GPIO و gpiozero و time.`;
  if (/RuntimeError: Please set pin numbering/.test(last)) return `${last}\n← لازم تحدد نظام الترقيم أولاً: GPIO.setmode(GPIO.BCM)`;
  return last + ln;
}

export const PI_EXAMPLES = {
  blink: { name: 'وميض LED بـ gpiozero', code: `# LED على GPIO17 (الدبوس 11) مع مقاومة 330Ω إلى GND
from gpiozero import LED
from time import sleep

led = LED(17)

while True:
    led.on()
    print("LED ON")
    sleep(0.5)
    led.off()
    print("LED OFF")
    sleep(0.5)
` },
  rpigpio: { name: 'وميض بـ RPi.GPIO', code: `import RPi.GPIO as GPIO
import time

GPIO.setmode(GPIO.BCM)
GPIO.setup(17, GPIO.OUT)

try:
    for i in range(10):
        GPIO.output(17, GPIO.HIGH)
        time.sleep(0.3)
        GPIO.output(17, GPIO.LOW)
        time.sleep(0.3)
        print("مرة", i + 1)
finally:
    GPIO.cleanup()
` },
  button: { name: 'زر + LED', code: `# زر بين GPIO27 (الدبوس 13) و GND، و LED على GPIO17
from gpiozero import LED, Button
from signal import pause

led = LED(17)
button = Button(27)

def pressed():
    print("انضغط الزر!")
    led.on()

def released():
    led.off()

button.when_pressed = pressed
button.when_released = released

pause()
` },
  pwm: { name: 'تنفّس LED (PWM)', code: `from gpiozero import PWMLED
from time import sleep

led = PWMLED(18)

while True:
    for i in range(0, 101, 5):
        led.value = i / 100
        sleep(0.03)
    for i in range(100, -1, -5):
        led.value = i / 100
        sleep(0.03)
` },
};
