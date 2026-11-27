// ومضة — مشغّل MicroPython (راسبيري بيكو + مايكروبت) فوق Pyodide المشترك
import { getPyodide, transformPython, translatePyError } from '../pi.js';

const PY_MACHINE = `
import js_mp, asyncio
class Pin:
    IN = 0
    OUT = 1
    OPEN_DRAIN = 2
    PULL_UP = 1
    PULL_DOWN = 2
    IRQ_RISING = 4
    IRQ_FALLING = 8
    def __init__(self, id, mode=-1, pull=-1, value=None):
        self.id = js_mp.pin_id(id)
        if mode != -1 or pull != -1:
            self.init(mode, pull, value)
    def init(self, mode=-1, pull=-1, value=None):
        js_mp.pin_mode(self.id, mode, pull)
        if value is not None:
            self.value(value)
    def value(self, v=None):
        if v is None:
            return js_mp.pin_read(self.id)
        js_mp.pin_write(self.id, 1 if v else 0)
    def __call__(self, v=None):
        return self.value(v)
    def on(self):
        self.value(1)
    def off(self):
        self.value(0)
    def high(self):
        self.value(1)
    def low(self):
        self.value(0)
    def toggle(self):
        js_mp.pin_write(self.id, 0 if js_mp.pin_state(self.id) else 1)
    def irq(self, handler=None, trigger=12):
        self._h = handler; self._t = trigger; self._last = self.value()
        asyncio.ensure_future(self._watch())
    async def _watch(self):
        while js_mp.running():
            await js_mp.sleep(0.01)
            v = self.value()
            if v != self._last:
                rising = v == 1
                self._last = v
                if self._h and ((rising and self._t & 4) or ((not rising) and self._t & 8)):
                    r = self._h(self)
                    if asyncio.iscoroutine(r):
                        await r
    def __repr__(self):
        return "Pin(GPIO%d)" % self.id
class PWM:
    def __init__(self, pin, freq=None, duty_u16=None):
        self.id = pin.id if isinstance(pin, Pin) else js_mp.pin_id(pin)
        self._f = 1000
        self._d = 0
        js_mp.pin_mode(self.id, 1, -1)
        if freq:
            self.freq(freq)
        if duty_u16 is not None:
            self.duty_u16(duty_u16)
    def freq(self, f=None):
        if f is None:
            return self._f
        self._f = f
        js_mp.pwm(self.id, self._f, self._d)
    def duty_u16(self, d=None):
        if d is None:
            return self._d
        if d < 0 or d > 65535:
            raise ValueError("duty_u16 لازم تكون بين 0 و 65535")
        self._d = int(d)
        js_mp.pwm(self.id, self._f, self._d)
    def duty_ns(self, ns=None):
        if ns is None:
            return int(self._d / 65535 * 1e9 / self._f)
        self.duty_u16(min(65535, int(ns * self._f * 65535 / 1e9)))
    def deinit(self):
        js_mp.pwm(self.id, self._f, 0)
class ADC:
    CORE_TEMP = 4
    def __init__(self, pin):
        self.id = js_mp.adc_id(pin.id if isinstance(pin, Pin) else pin)
    def read_u16(self):
        return js_mp.adc(self.id)
class I2C:
    def __init__(self, id=0, sda=None, scl=None, freq=400000):
        self.sda = sda.id if isinstance(sda, Pin) else sda
        self.scl = scl.id if isinstance(scl, Pin) else scl
        js_mp.i2c(id, -1 if self.sda is None else self.sda, -1 if self.scl is None else self.scl)
    def scan(self):
        return list(js_mp.i2c_scan())
    def writeto(self, addr, buf):
        pass
class SoftI2C(I2C):
    pass
async def time_pulse_us(pin, level, timeout_us=1000000):
    return await js_mp.pulse(pin.id, level, timeout_us)
def freq(f=None):
    return 125000000
def reset():
    pass
def unique_id():
    return b"\\xe6\\x60\\x58\\x38\\x83\\x4b\\x2a\\x2f"
`;

const PY_UTIME = `
import js_mp
def sleep(s):
    pass
def sleep_ms(ms):
    pass
def sleep_us(us):
    pass
def ticks_ms():
    return js_mp.ticks_ms()
def ticks_us():
    return js_mp.ticks_ms() * 1000
def ticks_diff(a, b):
    return a - b
def ticks_add(a, b):
    return a + b
def time():
    return js_mp.ticks_ms() // 1000
`;

const PY_LCD = `
import js_mp
class I2cLcd:
    def __init__(self, i2c, i2c_addr=0x27, num_lines=2, num_columns=16):
        self.addr = i2c_addr
        js_mp.lcd("init", 0, 0, "")
    def clear(self):
        js_mp.lcd("clear", 0, 0, "")
    def move_to(self, col, row):
        js_mp.lcd("cursor", col, row, "")
    def putstr(self, s):
        js_mp.lcd("print", 0, 0, str(s))
    def backlight_on(self):
        js_mp.lcd("backlight", 1, 0, "")
    def backlight_off(self):
        js_mp.lcd("backlight", 0, 0, "")
`;

// —— خط 5×5 للمايكروبت
const FONT = {
  ' ': '00000,00000,00000,00000,00000', '0': '01100,10010,10010,10010,01100', '1': '00100,01100,00100,00100,01110', '2': '11100,00010,01100,10000,11110', '3': '11110,00010,00100,10010,01100',
  '4': '00110,01010,10010,11111,00010', '5': '11111,10000,11110,00001,11110', '6': '00010,00100,01110,10001,01110', '7': '11111,00010,00100,01000,10000', '8': '01110,10001,01110,10001,01110', '9': '01110,10001,01110,00100,01000',
  A: '01100,10010,11110,10010,10010', B: '11100,10010,11100,10010,11100', C: '01110,10000,10000,10000,01110', D: '11100,10010,10010,10010,11100', E: '11110,10000,11100,10000,11110', F: '11110,10000,11100,10000,10000',
  G: '01110,10000,10011,10001,01110', H: '10010,10010,11110,10010,10010', I: '11100,01000,01000,01000,11100', J: '11110,00010,00010,10010,01100', K: '10010,10100,11000,10100,10010', L: '10000,10000,10000,10000,11110',
  M: '10001,11011,10101,10001,10001', N: '10001,11001,10101,10011,10001', O: '01100,10010,10010,10010,01100', P: '11100,10010,11100,10000,10000', Q: '01100,10010,10010,01100,00110', R: '11100,10010,11100,10010,10001',
  S: '01110,10000,01100,00010,11100', T: '11111,00100,00100,00100,00100', U: '10010,10010,10010,10010,01100', V: '10001,10001,10001,01010,00100', W: '10001,10001,10101,11011,10001', X: '10010,10010,01100,10010,10010',
  Y: '10001,01010,00100,00100,00100', Z: '11110,00100,01000,10000,11110', '!': '01000,01000,01000,00000,01000', '?': '01100,10010,00100,00000,00100', '.': '00000,00000,00000,00000,01000', ':': '00000,01000,00000,01000,00000',
  '-': '00000,00000,11100,00000,00000', '+': '00000,01000,11100,01000,00000', '=': '00000,11110,00000,11110,00000', '%': '11001,11010,00100,01011,10011', '<': '00010,00100,01000,00100,00010', '>': '01000,00100,00010,00100,01000',
};
const glyph = (ch) => (FONT[ch] || FONT[String(ch).toUpperCase()] || FONT['?']).split(',').map((r) => r.split('').map(Number));

const PY_MICROBIT = `
import js_mp, asyncio
class Image:
    def __init__(self, s="00000:00000:00000:00000:00000"):
        if isinstance(s, str):
            s = s.replace("\\n", ":").strip(":")
            self.rows = [[int(c) for c in r] for r in s.split(":")]
        else:
            self.rows = s
    def __repr__(self):
        return "Image('" + ":".join("".join(str(c) for c in r) for r in self.rows) + "')"
    def flat(self):
        out = []
        for r in self.rows:
            for c in r:
                out.append(c / 9)
        return out
Image.HEART = Image("09090:99999:99999:09990:00900")
Image.HEART_SMALL = Image("00000:09090:09990:00900:00000")
Image.HAPPY = Image("00000:09090:00000:90009:09990")
Image.SMILE = Image("00000:00000:00000:90009:09990")
Image.SAD = Image("00000:09090:00000:09990:90009")
Image.SURPRISED = Image("09090:00000:00900:09090:00900")
Image.ANGRY = Image("90009:09090:00000:99999:90909")
Image.YES = Image("00000:00009:00090:90900:09000")
Image.NO = Image("90009:09090:00900:09090:90009")
Image.SQUARE = Image("99999:90009:90009:90009:99999")
Image.SQUARE_SMALL = Image("00000:09990:09090:09990:00000")
Image.DIAMOND = Image("00900:09090:90009:09090:00900")
Image.TRIANGLE = Image("00000:00900:09090:99999:00000")
Image.ARROW_N = Image("00900:09990:90909:00900:00900")
Image.ARROW_S = Image("00900:00900:90909:09990:00900")
Image.ARROW_E = Image("00900:00090:99999:00090:00900")
Image.ARROW_W = Image("00900:09000:99999:09000:00900")
Image.SKULL = Image("09990:90909:99999:09990:09990")
Image.MUSIC_QUAVER = Image("00900:00990:00909:99900:99900")
Image.ALL_CLOCKS = []
class _Display:
    def __init__(self):
        self.px = [0] * 25
        self.on_ = True
    def _push(self):
        js_mp.matrix(self.px)
    def clear(self):
        self.px = [0] * 25
        self._push()
    def set_pixel(self, x, y, v):
        self.px[y * 5 + x] = v / 9
        self._push()
    def get_pixel(self, x, y):
        return round(self.px[y * 5 + x] * 9)
    async def show(self, x, delay=400, wait=True, loop=False, clear=False):
        if isinstance(x, Image):
            self.px = x.flat(); self._push(); return
        if isinstance(x, (list, tuple)):
            for im in x:
                await self.show(im)
                await js_mp.sleep(delay / 1000)
            return
        s = str(x)
        if len(s) == 1:
            self.px = list(js_mp.glyph(s)); self._push(); return
        for ch in s:
            self.px = list(js_mp.glyph(ch)); self._push()
            await js_mp.sleep(delay / 1000)
        if clear:
            self.clear()
    async def scroll(self, text, delay=150, wait=True, loop=False):
        cols = list(js_mp.scroll_cols(str(text)))
        for i in range(len(cols) - 4):
            px = []
            for y in range(5):
                for x in range(5):
                    px.append(cols[i + x][y])
            self.px = px; self._push()
            await js_mp.sleep(delay / 1000)
    def read_light_level(self):
        return js_mp.light()
    def on(self):
        self.on_ = True
    def off(self):
        self.on_ = False
display = _Display()
class _Button:
    def __init__(self, n):
        self.n = n
        self._was = False
        self._count = 0
        self._last = False
        asyncio.ensure_future(self._watch())
    async def _watch(self):
        while js_mp.running():
            await js_mp.sleep(0.02)
            p = self.is_pressed()
            if p and not self._last:
                self._was = True
                self._count += 1
            self._last = p
    def is_pressed(self):
        return bool(js_mp.button(self.n))
    def was_pressed(self):
        w = self._was
        self._was = False
        return w
    def get_presses(self):
        c = self._count
        self._count = 0
        return c
button_a = _Button("A")
button_b = _Button("B")
class _Pin:
    def __init__(self, n):
        self.n = n
        self._period = 20
    def write_digital(self, v):
        js_mp.pin_mode(self.n, 1, -1)
        js_mp.pin_write(self.n, 1 if v else 0)
    def read_digital(self):
        return js_mp.pin_read(self.n)
    def write_analog(self, v):
        if v < 0 or v > 1023:
            raise ValueError("write_analog: القيمة لازم تكون بين 0 و 1023")
        js_mp.pin_mode(self.n, 1, -1)
        js_mp.pwm(self.n, 1000 / self._period, int(v * 65535 / 1023))
    def read_analog(self):
        return js_mp.adc(self.n) >> 6
    def set_analog_period(self, ms):
        self._period = ms
    def set_analog_period_microseconds(self, us):
        self._period = us / 1000
    def set_pull(self, p):
        js_mp.pin_mode(self.n, 0, p)
    def is_touched(self):
        return bool(js_mp.touch(self.n))
pin0 = _Pin(0); pin1 = _Pin(1); pin2 = _Pin(2); pin3 = _Pin(3); pin4 = _Pin(4); pin8 = _Pin(8); pin10 = _Pin(10)
pin12 = _Pin(12); pin13 = _Pin(13); pin14 = _Pin(14); pin15 = _Pin(15); pin16 = _Pin(16); pin19 = _Pin(19); pin20 = _Pin(20)
pin_logo = _Pin(99)
def running_time():
    return js_mp.ticks_ms()
def temperature():
    return js_mp.temperature()
def panic(n=0):
    raise RuntimeError("panic %d" % n)
def reset():
    pass
class _Accel:
    def get_x(self): return 0
    def get_y(self): return 0
    def get_z(self): return -1024
    def was_gesture(self, g): return False
    def is_gesture(self, g): return g == "face up"
    def current_gesture(self): return "face up"
accelerometer = _Accel()
`;

const PY_MUSIC = `
import js_mp
def pitch(freq, duration=-1, pin=None, wait=True):
    js_mp.tone(freq, duration)
def stop(pin=None):
    js_mp.tone(0, 0)
def play(music, pin=None, wait=True, loop=False):
    js_mp.tone(523, 300)
DADADADUM = BIRTHDAY = ENTERTAINER = PRELUDE = ODE = NYAN = RINGTONE = FUNK = BLUES = WEDDING = FUNERAL = PUNCHLINE = PYTHON = BADDY = CHASE = BA_DING = WAWAWAWAA = JUMP_UP = JUMP_DOWN = POWER_UP = POWER_DOWN = []
`;

const PRELUDE = `
import js_mp, asyncio
async def __sleep(t):
    await js_mp.sleep(t)
async def __sleep_ms(t):
    await js_mp.sleep(t / 1000)
async def __yield():
    await js_mp.breathe()
`;

/** يحوّل كود MicroPython إلى بايثون غير متزامن يشتغل في Pyodide */
export function transformMicroPython(src, kind) {
  let s = src.replace(/\t/g, '    ');
  s = s.replace(/^(\s*)import\s+time\s*$/gm, '$1import utime as time');
  s = s.replace(/^(\s*)from\s+time\s+import\s+/gm, '$1from utime import ');
  s = s.replace(/\b(?:u?time\.)?sleep_ms\s*\(/g, '__SLEEPMS__(');
  s = s.replace(/\b(?:u?time\.)?sleep_us\s*\(/g, '__SLEEPUS__(');
  s = s.replace(/\butime\.sleep\s*\(/g, 'time.sleep(');
  if (kind === 'microbit') s = s.replace(/(^|[^\w.])sleep\s*\(/gm, '$1__SLEEPMS__(');
  s = s.replace(/\b(machine\.)?time_pulse_us\s*\(/g, (m, pre) => `await ${pre || ''}time_pulse_us(`);
  s = s.replace(/\bdisplay\.(show|scroll)\s*\(/g, 'await display.$1(');
  let { py } = transformPython(s);
  py = py.replace(/__SLEEPMS__\(/g, 'await __sleep_ms(').replace(/__SLEEPUS__\(/g, 'await __sleep_ms(0.001*');
  return py;
}

export class MicroPyRuntime {
  constructor(hooks, kind = 'pico') {
    this.hooks = hooks; // {onPins, readPin(gpio)->{v,floating}, out, onError, onState, onLoading, adc(gpio)->v, button(n), matrix(arr), lcd(), pulse(), tone()}
    this.kind = kind;
    this.pins = {};
    this.running = false;
    this.i2cBus = null;
  }
  pin(n) { return (this.pins[n] ||= { mode: 'IN', value: 0, duty: null, pull: 'OFF', servo: null }); }
  pinId(id) {
    if (typeof id === 'string') {
      const u = id.toUpperCase();
      if (u === 'LED' || u === 'WL_GPIO0') return 25;
      const m = u.match(/^GP?(\d+)$/); if (m) return +m[1];
      throw new Error(`Pin("${id}") غير معروف — اكتب رقم GP مثل Pin(15) أو Pin("LED")`);
    }
    const n = Number(id);
    if (this.kind === 'pico' && !(n >= 0 && n <= 29)) throw new Error(`GP${n} غير موجود — منافذ البيكو من GP0 إلى GP28`);
    if (this.kind === 'pico' && [23, 24, 29].includes(n)) throw new Error(`GP${n} داخلي (للطاقة) وما هو متاح على الدبابيس`);
    return n;
  }
  bridge() {
    const self = this;
    const alive = () => { if (!self.running) throw new Error('STOP'); };
    return {
      running: () => self.running,
      pin_id: (id) => self.pinId(id),
      adc_id: (id) => {
        const n = Number(id);
        if (self.kind === 'pico') { if (n >= 0 && n <= 3) return 26 + n; if (n === 4) return 99; if (n < 26 || n > 28) throw new Error(`GP${n} ما يقرأ تناظري — ADC فقط على GP26 و GP27 و GP28`); }
        return n;
      },
      pin_mode(n, mode, pull) {
        alive(); const p = self.pin(n);
        if (mode === 1 || mode === 2) p.mode = 'OUT'; else if (mode === 0) p.mode = 'IN';
        if (pull === 1) p.pull = 'UP'; else if (pull === 2) p.pull = 'DOWN'; else if (mode === 0 && pull === -1 && self.kind === 'microbit') p.pull = 'DOWN';
        p.duty = null; p.servo = null; self.hooks.onPins();
      },
      pin_write(n, v) { alive(); const p = self.pin(n); if (p.mode !== 'OUT') p.mode = 'OUT'; p.value = v; p.duty = null; p.servo = null; self.hooks.onPins(); },
      pin_state: (n) => self.pin(n).value,
      pin_read(n) {
        alive(); const p = self.pin(n);
        if (p.mode === 'OUT') return p.value;
        if (self.kind === 'microbit' && p.pull === 'OFF') p.pull = 'DOWN';
        const r = self.hooks.readPin(n, p.pull);
        if (r.floating) return Math.random() < 0.5 ? 1 : 0;
        return r.v > 1.65 ? 1 : 0;
      },
      pwm(n, f, d) {
        alive(); const p = self.pin(n); p.mode = 'OUT';
        const duty = d / 65535; p.value = duty > 0 ? 1 : 0; p.duty = duty > 0 && duty < 1 ? duty : null;
        // سيرفو: 50Hz ونبضة 0.5–2.5ms
        const pulse = (duty / f) * 1000;
        p.servo = f >= 40 && f <= 60 && pulse >= 0.4 && pulse <= 2.6 ? Math.max(0, Math.min(180, ((pulse - 0.5) / 2) * 180)) : null;
        self.hooks.onPins();
      },
      adc(n) {
        alive();
        if (n === 99) return Math.round(((0.706 - (27 - 25) * 0.001721) / 3.3) * 65535);
        const r = self.hooks.readPin(n, 'OFF');
        if (r.floating) return Math.floor(20000 + Math.random() * 20000);
        return Math.max(0, Math.min(65535, Math.round((r.v / 3.3) * 65535)));
      },
      i2c(id, sda, scl) { self.i2cBus = { id, sda: sda < 0 ? null : sda, scl: scl < 0 ? null : scl }; self.hooks.i2c?.(self.i2cBus); },
      i2c_scan: () => (self.hooks.i2cScan?.() || []),
      lcd(op, a, b, text) { alive(); self.hooks.lcd?.({ op, c: a, r: b, on: !!a, text }); },
      pulse: (n, level, timeout) => (self.hooks.pulseIn ? self.hooks.pulseIn(n, level, timeout) : Promise.resolve(-1)),
      ticks_ms: () => Math.floor(performance.now() - self.t0),
      matrix: (px) => self.hooks.matrix?.(px.toJs ? px.toJs() : px),
      glyph: (ch) => glyph(ch).flat().map((x) => x),
      scroll_cols(text) {
        const cols = [[0, 0, 0, 0, 0], [0, 0, 0, 0, 0], [0, 0, 0, 0, 0], [0, 0, 0, 0, 0], [0, 0, 0, 0, 0]];
        for (const ch of String(text)) { const g = glyph(ch); for (let x = 0; x < 5; x++) { const col = g.map((r) => r[x]); if (x < 4 || col.some(Boolean)) cols.push(col); } cols.push([0, 0, 0, 0, 0]); }
        for (let i = 0; i < 5; i++) cols.push([0, 0, 0, 0, 0]);
        return cols;
      },
      button: (n) => (self.hooks.button ? self.hooks.button(n) : 0),
      touch: (n) => (self.hooks.touch ? self.hooks.touch(n) : 0),
      light: () => Math.round((self.hooks.light?.() ?? 0.5) * 255),
      temperature: () => Math.round(self.hooks.temperature?.() ?? 24),
      tone(f, d) { self.hooks.tone?.(f, d); },
      sleep: (t) => new Promise((res, rej) => {
        if (!self.running) return rej(new Error('STOP'));
        const end = performance.now() + Math.max(0, Number(t) * 1000);
        const tick = () => { if (!self.running) return rej(new Error('STOP')); const left = end - performance.now(); if (left <= 0) res(); else setTimeout(tick, Math.min(40, left)); };
        tick();
      }),
      breathe: () => new Promise((res, rej) => {
        if (!self.running) return rej(new Error('STOP'));
        const now = performance.now();
        if (now - (self._ly || 0) > 12) { self._ly = now; setTimeout(() => (self.running ? res() : rej(new Error('STOP'))), 0); } else res();
      }),
    };
  }
  async start(code) {
    this.stop();
    let py;
    try { py = await getPyodide(this.hooks.onLoading); } catch (e) { this.hooks.onError(e.message); return false; }
    py.FS.writeFile('/home/pyodide/machine.py', PY_MACHINE);
    py.FS.writeFile('/home/pyodide/utime.py', PY_UTIME);
    py.FS.writeFile('/home/pyodide/pico_i2c_lcd.py', PY_LCD);
    py.FS.writeFile('/home/pyodide/microbit.py', PY_MICROBIT);
    py.FS.writeFile('/home/pyodide/music.py', PY_MUSIC);
    this.pins = {}; this.t0 = performance.now(); this.i2cBus = null;
    this.running = true; this.hooks.onState(true);
    py.registerJsModule('js_mp', this.bridge());
    py.setStdout({ batched: (t) => this.hooks.out(t + '\n') });
    py.setStderr({ batched: (t) => this.hooks.out(t + '\n') });
    const src = transformMicroPython(code, this.kind);
    const head = `import sys\nfor _m in ['machine','utime','pico_i2c_lcd','microbit','music','js_mp']:\n    sys.modules.pop(_m, None)\n` + PRELUDE + '\n';
    const off = head.split('\n').length - 1;
    const runId = (this.runId = (this.runId || 0) + 1);
    try {
      await py.runPythonAsync(head + src);
      if (this.runId === runId && this.running) {
        // ننتظر المهام الخلفية (irq/أزرار) أو ننهي
        this.running = false; this.hooks.onState(false, true);
      }
    } catch (e) {
      const msg = String(e.message || e);
      if (/STOP/.test(msg) && !this.running) return true;
      if (this.runId === runId) { this.hooks.onError(translateMicroPyError(msg, off)); this.stop(); }
    }
    return true;
  }
  stop() {
    const was = this.running;
    this.running = false;
    for (const k in this.pins) Object.assign(this.pins[k], { mode: 'IN', value: 0, duty: null, pull: 'OFF', servo: null });
    if (was) this.hooks.onState(false);
    this.hooks.onPins();
    this.hooks.matrix?.(null);
  }
}

export function translateMicroPyError(msg, off) {
  const last = msg.trim().split('\n').pop();
  if (/ModuleNotFoundError: No module named '([\w.]+)'/.test(last)) { const m = last.match(/'([\w.]+)'/)[1]; return `${last}\n← المكتبة "${m}" غير متوفرة في المحاكي. المتاح: machine، time/utime، microbit، music، pico_i2c_lcd.`; }
  if (/RPi|gpiozero/.test(last)) return `${last}\n← هذي مكتبات راسبيري باي 4 (لينكس). البيكو يستخدم machine.Pin.`;
  return translatePyError(msg, off);
}
