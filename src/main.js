import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { EditorView, basicSetup } from 'codemirror';
import { keymap } from '@codemirror/view';
import { cpp } from '@codemirror/lang-cpp';
import { python } from '@codemirror/lang-python';
import { oneDark } from '@codemirror/theme-one-dark';
import { Lab, EXAMPLES, ARD_POS, PI_POS, BAT_POS, DMM_POS, TRAY_POS } from './lab.js';
import { Guide } from './guide.js';
import { ArduinoRuntime, ARDUINO_EXAMPLES } from './arduino.js';
import { PiRuntime, PI_EXAMPLES } from './pi.js';
import { SolderBench, SOLDERS, PHASES } from './solder.js';
import { PROJECTS } from './projects.js';
import { loadKicad } from './kicad.js';
import { LESSONS, ledResistor } from './lessons.js';
import { LED_COLORS, formatI, formatOhms, COMP_NAMES } from './sim.js';
import { resistorBands, BAND_NAMES, WIRE_COLORS, WIRE_COLOR_NAMES } from './models.js';
import './style.css';

const $ = (s) => document.querySelector(s);
const $$ = (s) => [...document.querySelectorAll(s)];
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const store = {
  get(k, d) { try { const v = localStorage.getItem('wamda:' + k); return v == null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { localStorage.setItem('wamda:' + k, JSON.stringify(v)); } catch {} },
};

// ———————————————————————————— المشهد
const canvas = $('#c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;

const scene = new THREE.Scene();
const skyTex = (() => { const c = document.createElement('canvas'); c.width = 16; c.height = 512; const g = c.getContext('2d'); const gr = g.createLinearGradient(0, 0, 0, 512); gr.addColorStop(0, '#bfe3ff'); gr.addColorStop(0.55, '#fff1d6'); gr.addColorStop(1, '#ffd9a8'); g.fillStyle = gr; g.fillRect(0, 0, 16, 512); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; })();
scene.background = skyTex;
const pmrem = new THREE.PMREMGenerator(renderer);
const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
scene.environment = envTex;
scene.environmentIntensity = 0.8;
scene.add(new THREE.HemisphereLight(0xdfe9ff, 0x2a2418, 0.55));
const sun = new THREE.DirectionalLight(0xfff3e0, 2.0);
sun.position.set(34, 80, 46); sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -80, right: 80, top: 60, bottom: -60, near: 10, far: 220 });
sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.02;
scene.add(sun);
const fill = new THREE.DirectionalLight(0x9bbcff, 0.5); fill.position.set(-40, 30, -30); scene.add(fill);

const camera = new THREE.PerspectiveCamera(42, 1, 0.5, 600);
camera.position.set(0, 70, 86);
const controls = new OrbitControls(camera, canvas);
controls.target.set(0, 0, 8);
controls.enableDamping = true; controls.dampingFactor = 0.08;
controls.maxPolarAngle = Math.PI * 0.46; controls.minDistance = 10; controls.maxDistance = 200;
controls.screenSpacePanning = true;

const app = { scene, camera, renderer, controls, mode: 'lab' };
await loadKicad((f) => { const b = document.querySelector('#loadBar'); if (b) b.style.width = Math.round(f * 100) + '%'; const t = document.querySelector('#loadTxt'); if (t) t.textContent = 'جاري تحميل القطع الحقيقية (KiCad)… ' + Math.round(f * 100) + '%'; });
window.__app = app;

// ———————————————————————————— المشغّلات
const lab = new Lab(app);
app.lab = lab;
let serialTx = 0;
app.arduinoRT = new ArduinoRuntime({
  onPins: () => { lab.dirty = true; },
  readPin: (p) => lab.readArduinoPin(p),
  serial: (t) => { appendOut('ard', t); lab.ard.userData.ledTX.emissiveIntensity = 3; serialTx++; },
  onError: (e) => showErrors('ard', e),
  onState: (r) => { setDot('ard', r); lab._floatWarned = false; if (r) clearErrors('ard'); lab.log({ type: r ? 'arduino-start' : 'arduino-stop' }); },
  warn: (m) => toast(m, 'warn'),
});
app.piRT = new PiRuntime({
  onPins: () => { lab.dirty = true; },
  readPin: (b) => lab.readPiPin(b),
  out: (t) => appendOut('pi', t),
  onError: (m) => showErrors('pi', { type: 'runtime', message: m }),
  onState: (r, finished) => { setDot('pi', r); lab._pfloatWarned = false; if (r) clearErrors('pi'); if (finished) appendOut('pi', '\n— انتهى البرنامج —\n'); },
  onLoading: (m) => { let b = $('#pybadge'); if (m) { if (!b) { b = document.createElement('div'); b.id = 'pybadge'; b.className = 'pybadge'; $('#stage').appendChild(b); } b.textContent = '⏳ ' + m; } else b?.remove(); },
});
const solder = new SolderBench(app);
app.solder = solder;

// ———————————————————————————— الصوت
const audio = { ctx: null, on: store.get('sound', true) };
function ensureAudio() {
  if (!audio.on) return null;
  if (!audio.ctx) {
    try {
      const ctx = new (window.AudioContext || window.webkitAudioContext)();
      const gain = ctx.createGain(); gain.gain.value = 0; gain.connect(ctx.destination);
      const osc = ctx.createOscillator(); osc.type = 'square'; osc.frequency.value = 2400; osc.connect(gain); osc.start();
      Object.assign(audio, { ctx, gain, osc });
    } catch { return null; }
  }
  if (audio.ctx.state === 'suspended') audio.ctx.resume();
  return audio.ctx;
}
function setBuzz(b) {
  if (!audio.ctx) { if (b) ensureAudio(); if (!audio.ctx) return; }
  const t = audio.ctx.currentTime;
  audio.gain.gain.setTargetAtTime(b && audio.on ? 0.035 * Math.max(0.3, b.level) : 0, t, 0.01);
  if (b) audio.osc.frequency.setTargetAtTime(b.freq, t, 0.005);
}
function noise(dur = 0.4, freq = 3000, vol = 0.12) {
  const ctx = ensureAudio(); if (!ctx) return;
  const buf = ctx.createBuffer(1, ctx.sampleRate * dur, ctx.sampleRate); const d = buf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length);
  const src = ctx.createBufferSource(); src.buffer = buf;
  const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = freq;
  const g = ctx.createGain(); g.gain.value = vol;
  src.connect(f).connect(g).connect(ctx.destination); src.start();
}
function tone(freqs, dur = 0.12, type = 'sine', vol = 0.12) {
  const ctx = ensureAudio(); if (!ctx) return;
  freqs.forEach((f, i) => {
    const o = ctx.createOscillator(), g = ctx.createGain(); o.type = type; o.frequency.value = f;
    const t0 = ctx.currentTime + i * dur * 0.8;
    g.gain.setValueAtTime(0, t0); g.gain.linearRampToValueAtTime(vol, t0 + 0.01); g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    o.connect(g).connect(ctx.destination); o.start(t0); o.stop(t0 + dur + 0.05);
  });
}
app.sfx = (k) => { if (k === 'ding') tone([880, 1320], 0.16); else if (k === 'win') tone([523, 659, 784, 1047], 0.18, 'triangle', 0.14); else if (k === 'pop') tone([600], 0.06, 'square', 0.04); };
lab.on('added', () => app.sfx('pop'));
lab.on('buzz', setBuzz);
lab.on('burn', () => noise(0.5, 900, 0.25));
solder.on('sound', (s) => ({ sizzle: () => noise(0.5, 5000, 0.12), pump: () => noise(0.15, 600, 0.3), snip: () => { noise(0.06, 7000, 0.25); tone([2200], 0.04, 'square', 0.03); }, click: () => tone([900, 600], 0.05, 'square', 0.05), flip: () => noise(0.35, 400, 0.12), zap: () => noise(0.8, 300, 0.35) })[s]?.());

// ———————————————————————————— التنبيهات
function toast(msg, level = 'info', meta) {
  const box = $('#toasts');
  const el = document.createElement('div');
  el.className = 'toast ' + level;
  el.innerHTML = `<div class="tx">${esc(msg)}</div>`;
  if (level === 'danger' || level === 'warn' || meta?.ask) {
    const b = document.createElement('button'); b.textContent = '✨ ليش؟';
    b.onclick = () => { el.remove(); askAI(`ظهر لي هذا التنبيه: «${msg}». اشرح لي السبب فيزيائياً بالتفصيل من دائرتي الحالية، وكيف أصلحه خطوة بخطوة.`); };
    el.appendChild(b);
  }
  const x = document.createElement('button'); x.textContent = '×'; x.className = 'ghost'; x.onclick = () => el.remove(); el.appendChild(x);
  box.appendChild(el);
  while (box.children.length > 3) box.firstChild.remove();
  setTimeout(() => el.remove(), level === 'danger' ? 11000 : 7000);
}
lab.on('toast', toast);
solder.on('toast', toast);

// ———————————————————————————— الأدوات
const TOOL_HINTS = {
  select: '', wire: 'سلك: انقر نقطة البداية ثم النهاية (بريدبورد، أردوينو، راسبيري، بطارية)',
  resistor: 'مقاومة: انقر فتحتين', led: 'LED: الفتحة الأولى = الأنود (+ الساق الطويلة)، الثانية = الكاثود (−)',
  button: 'زر: انقر فتحتين (يفضل عبر القناة الوسطى)', buzzer: 'طنّان: الأولى = الموجب (+)', pot: 'مقاومة متغيرة: انقر فتحة البداية (تأخذ 3 فتحات متتالية)',
  ldr: 'حساس ضوء: انقر فتحتين', meter: 'ملتيميتر: انقر نقطة للمجس الأحمر ثم نقطة للمجس الأسود',
};
const OHMS = [10, 47, 100, 150, 220, 330, 470, 680, 1000, 2200, 4700, 10000, 22000, 47000, 100000, 1000000];
function ohmOptions(sel) { return OHMS.map((o) => `<option value="${o}" ${o === sel ? 'selected' : ''}>${formatOhms(o)}</option>`).join(''); }
function colorOptions(sel) { return Object.entries(LED_COLORS).map(([k, v]) => `<option value="${k}" ${k === sel ? 'selected' : ''}>${v.name} (${v.vf}V)</option>`).join(''); }
function renderHint(step) {
  const h = $('#hint'); const t = lab.tool;
  if (t === 'select') { h.innerHTML = ''; return; }
  let extra = '';
  if (lab.toolKey && lab.inventory) extra = `<span class="hint-part">🧺 ${esc(Object.entries(lab.toolProps).map(([k, v]) => k === 'ohms' ? formatOhms(v) : LED_COLORS[v]?.name || v).join(' '))}</span>`;
  else if (lab.toolKey) extra = '';
  else if (t === 'resistor') extra = `<select id="hOhms">${ohmOptions(lab.defaults.ohms)}</select>`;
  else if (t === 'led') extra = `<select id="hColor">${colorOptions(lab.defaults.color)}</select>`;
  h.innerHTML = `<span>${step === 2 ? '✅ الآن انقر النقطة الثانية' : esc(TOOL_HINTS[t])}</span>${extra}<button class="sm ghost" id="hCancel">إلغاء</button>`;
  $('#hOhms')?.addEventListener('change', (e) => (lab.defaults.ohms = +e.target.value));
  $('#hColor')?.addEventListener('change', (e) => (lab.defaults.color = e.target.value));
  $('#hCancel').onclick = () => setTool('select');
}
function setTool(t) { lab.setTool(t); }
lab.on('tool', (t) => {
  $$('#palette button').forEach((b) => b.classList.toggle('active', b.dataset.tool === t));
  renderHint();
  $('#dmm').classList.toggle('hidden', t !== 'meter' || app.mode !== 'lab');
  canvas.style.cursor = t === 'select' ? 'default' : 'crosshair';
});
$$('#palette button').forEach((b) => (b.onclick = () => { ensureAudio(); setTool(b.dataset.tool); }));
lab.on('hint', (s) => renderHint(s));
lab.on('trayPick', () => renderHint());
lab.on('meter', (r) => {
  if (!r) { $('#dmmVal').textContent = '-.--'; $('#dmmRed').textContent = 'انقر نقطة للمجس الأحمر'; $('#dmmBlack').textContent = 'ثم نقطة للمجس الأسود'; return; }
  $('#dmmRed').textContent = r.red; $('#dmmBlack').textContent = r.black || 'انقر نقطة للمجس الأسود';
  $('#dmmVal').textContent = r.v == null ? '-.--' : r.open ? '0.00' : (Math.abs(r.v) < 10 ? r.v.toFixed(3) : r.v.toFixed(2));
});
$('#dmmClose').onclick = () => setTool('select');

// ———————————————————————————— الخصائص
function reading(label, val) { return `<div><small>${label}</small><b>${val}</b></div>`; }
function renderProps(c, board) {
  const p = $('#props');
  if (!c && !board) { p.classList.add('hidden'); return; }
  p.classList.remove('hidden');
  const st = lab.result?.comp[c?.id] || {};
  let h = '';
  if (board === 'arduino') {
    h = `<h3>🟦 أردوينو أونو R3 <button class="ghost sm" data-x>×</button></h3><div class="note">معالج ATmega328P بتردد 16MHz • منطق 5V • 14 منفذ رقمي (6 PWM ~) • 6 مداخل تناظرية 10-bit • الحد الأقصى 40mA للمنفذ.<br/>اللوحة تعمل من USB. المنفذ D13 موصول بـ LED صغير (L) على اللوحة.</div>
      <div class="btns"><button data-open="ard">💻 افتح محرر الأردوينو</button><button data-view="arduino">🔍 قرّب</button></div>`;
  } else if (board === 'pi') {
    h = `<h3>🟩 راسبيري باي 4 <button class="ghost sm" data-x>×</button></h3><div class="note">منطق 3.3V فقط ⚠ • 26 منفذ GPIO • ~16mA لكل منفذ • لا يوجد مدخل تناظري (استخدم ADC مثل MCP3008).<br/>انتبه للفرق بين رقم الدبوس (Physical) ورقم BCM — مرّر فوق أي دبوس لترى اسمه.</div>
      <div class="btns"><button data-open="pi">💻 افتح محرر بايثون</button><button data-view="pi">🔍 قرّب</button></div>`;
  } else if (board === 'battery') {
    h = `<h3>🔋 مصدر الطاقة <button class="ghost sm" data-x>×</button></h3>
      <div class="row"><span>الجهد</span><select id="pBat">${[3, 4.5, 5, 6, 9, 12].map((v) => `<option value="${v}" ${v === lab.battery.v ? 'selected' : ''}>${v}V</option>`).join('')}</select></div>
      <div class="readings">${reading('التيار المسحوب', formatI(lab.result?.src.bat?.i || 0))}${reading('المقاومة الداخلية', '1.5Ω')}${reading('القدرة', ((lab.result?.src.bat?.i || 0) * lab.battery.v * 1000).toFixed(0) + 'mW')}</div>
      <div class="note">وصّل الأقطاب بخطوط الطاقة في البريدبورد بسلكين: أحمر للموجب وأسود للسالب.</div>`;
  } else {
    const name = COMP_NAMES[c.type];
    h = `<h3>${c.id} <button class="ghost sm" data-x>×</button></h3><div class="sub">${name}${c.burned ? ' — <span style="color:#ff8b8b">محترقة 💥</span>' : ''}</div>`;
    if (c.type === 'resistor') {
      const bands = resistorBands(c.props.ohms);
      h += `<div class="row"><span>القيمة</span><select id="pOhms">${ohmOptions(c.props.ohms)}</select></div>
        <div class="row"><span>الألوان</span><span class="bandrow">${bands.map((b) => `<i style="background:${b}"></i>`).join('')}</span></div>`;
    }
    if (c.type === 'led') h += `<div class="row"><span>اللون</span><select id="pColor">${colorOptions(c.props.color)}</select></div>`;
    if (c.type === 'wire') h += `<div class="row"><span>لون السلك</span><span class="swatches">${Object.keys(WIRE_COLORS).map((k) => `<i data-wc="${k}" title="${WIRE_COLOR_NAMES[k]}" class="${k === c.props.color ? 'sel' : ''}" style="background:#${WIRE_COLORS[k].toString(16).padStart(6, '0')}"></i>`).join('')}</span></div>`;
    if (c.type === 'pot') h += `<div class="row"><span>المقبض</span><b>${Math.round(c.props.pos * 100)}%</b></div><input id="pPos" type="range" min="0" max="1" step="0.01" value="${c.props.pos}" />
      <div class="row"><span>المقاومة الكلية</span><select id="pPotR">${[1000, 10000, 100000].map((o) => `<option value="${o}" ${o === c.props.ohms ? 'selected' : ''}>${formatOhms(o)}</option>`).join('')}</select></div>`;
    if (c.type === 'ldr') h += `<div class="row"><span>الإضاءة المحيطة ☀️</span><b>${Math.round(lab.light * 100)}%</b></div><input id="pLight" type="range" min="0" max="1" step="0.01" value="${lab.light}" />
      <div class="note">مقاومة الـLDR الآن ≈ ${formatOhms(Math.pow(10, 6 - 3 * lab.light))} (ظلام ≈ 1MΩ، إضاءة قوية ≈ 1kΩ)</div>`;
    if (c.type === 'button') h += `<button class="wide holdbtn" id="pHold">✋ اضغط مطولاً هنا</button>`;
    if (c.type === 'pot') h += `<div class="readings">${reading('جهد الطرف الأوسط', (lab.voltageAt(lab.netOf(c.t[1])) ?? 0).toFixed(2) + 'V')}${reading('التيار', formatI(st.i || 0))}${reading('القدرة', ((st.p || 0) * 1000).toFixed(1) + 'mW')}</div>`;
    else if (c.type !== 'wire') h += `<div class="readings">${reading('التيار', formatI(st.i || 0))}${reading('الجهد', (st.v || 0).toFixed(2) + 'V')}${reading('القدرة', ((st.p || 0) * 1000).toFixed(1) + 'mW')}</div>`;
    else h += `<div class="readings">${reading('التيار', formatI(st.i || 0))}${reading('من', lab.terminals.get(c.t[0]).label.replace(/^(أردوينو|راسبيري: )/, ''))}${reading('إلى', lab.terminals.get(c.t[1]).label.replace(/^(أردوينو|راسبيري: )/, ''))}</div>`;
    if (c.type === 'led') h += `<div class="note">الأنود (+) في <b>${lab.terminals.get(c.t[0]).label}</b> • الكاثود (−) في <b>${lab.terminals.get(c.t[1]).label}</b>${st.active ? ` • السطوع ${Math.round(Math.min(1, st.brightness) * 100)}%` : ''}</div>`;
    h += `<div class="btns">${c.burned ? '<button id="pFix">🔧 استبدال بقطعة جديدة</button>' : ''}<button id="pAsk">✨ اشرح القطعة</button><button id="pDel" class="danger">🗑️ حذف</button></div>`;
  }
  p.innerHTML = h;
  p.querySelector('[data-x]')?.addEventListener('click', () => lab.select(null));
  p.querySelector('[data-open]')?.addEventListener('click', (e) => { openCode(e.target.dataset.open); });
  p.querySelector('[data-view]')?.addEventListener('click', (e) => goView(e.target.dataset.view));
  $('#pBat')?.addEventListener('change', (e) => lab.setBattery(+e.target.value));
  if (!c) return;
  $('#pOhms')?.addEventListener('change', (e) => lab.update(c.id, { ohms: +e.target.value }));
  $('#pColor')?.addEventListener('change', (e) => lab.update(c.id, { color: e.target.value }));
  $('#pPotR')?.addEventListener('change', (e) => lab.update(c.id, { ohms: +e.target.value }));
  $$('#props [data-wc]').forEach((i) => (i.onclick = () => lab.update(c.id, { color: i.dataset.wc })));
  $('#pPos')?.addEventListener('input', (e) => { c.props.pos = +e.target.value; const o = lab.objects.get(c.id); o?.userData.setPos?.(c.props.pos); lab.dirty = true; propsDirty = true; });
  $('#pLight')?.addEventListener('input', (e) => { lab.light = +e.target.value; lab.dirty = true; propsDirty = true; });
  $('#pDel')?.addEventListener('click', () => lab.remove(c.id));
  $('#pFix')?.addEventListener('click', () => lab.repair(c.id));
  $('#pAsk')?.addEventListener('click', () => askAI(`اشرح لي القطعة ${c.id} (${COMP_NAMES[c.type]}) في دائرتي: وظيفتها، هل هي موصولة صح، وقيم التيار والجهد عليها وهل هي آمنة؟`));
  const hold = $('#pHold');
  if (hold) {
    const down = (e) => { e.preventDefault(); hold.classList.add('down'); lab.setPressed(c, true); };
    const up = () => { if (!c.props.pressed) return; hold.classList.remove('down'); lab.setPressed(c, false); };
    hold.addEventListener('pointerdown', down); hold.addEventListener('pointerup', up); hold.addEventListener('pointerleave', up); hold.addEventListener('pointercancel', up);
  }
}
let propsDirty = false, selState = { c: null, board: null };
lab.on('select', (c, board) => { selState = { c, board }; renderProps(c, board); });
lab.on('sim', () => { propsDirty = true; });
setInterval(() => {
  if (!propsDirty) return; propsDirty = false;
  const { c, board } = selState;
  if (!c && !board) return;
  if (document.activeElement?.closest?.('#props') && document.activeElement.tagName !== 'BUTTON') {
    // حدّث القراءات فقط بدون إعادة بناء المدخلات
    const st = lab.result?.comp[c?.id];
    const r = $('#props .readings');
    if (r && st && c.type !== 'pot') r.innerHTML = reading('التيار', formatI(st.i || 0)) + reading('الجهد', (st.v || 0).toFixed(2) + 'V') + reading('القدرة', ((st.p || 0) * 1000).toFixed(1) + 'mW');
    if (r && c?.type === 'pot') r.innerHTML = reading('جهد الطرف الأوسط', (lab.voltageAt(lab.netOf(c.t[1])) ?? 0).toFixed(2) + 'V') + reading('التيار', formatI(st?.i || 0)) + reading('القدرة', ((st?.p || 0) * 1000).toFixed(1) + 'mW');
    const b = $('#props .row b'); if (b && c?.type === 'pot') b.textContent = Math.round(c.props.pos * 100) + '%';
    if (b && c?.type === 'ldr') b.textContent = Math.round(lab.light * 100) + '%';
    return;
  }
  if (c && !lab.components.includes(c)) return lab.select(null);
  if ($('#pHold')?.classList.contains('down')) return;
  renderProps(c, board);
}, 250);

// ———————————————————————————— التحذيرات
let currentWarnings = [];
lab.on('warnings', (ws) => {
  currentWarnings = ws;
  const chip = $('#warnChip');
  const d = ws.filter((w) => w.level === 'danger').length;
  if (!ws.length) { chip.className = 'chip ok'; chip.textContent = '✓ لا توجد مشاكل'; }
  else { chip.className = 'chip ' + (d ? 'danger' : 'warn'); chip.textContent = `${d ? '⛔' : '⚠️'} ${ws.length} ${ws.length === 1 ? 'تنبيه' : 'تنبيهات'}`; }
  if (!$('#warnList').classList.contains('hidden')) renderWarnList();
});
function renderWarnList() {
  const l = $('#warnList');
  l.innerHTML = currentWarnings.length ? currentWarnings.map((w, i) => `<div class="w ${w.level}">${esc(w.msg)}<br/><button class="sm" data-wi="${i}">✨ اشرح لي</button></div>`).join('') : '<div class="w info">الدائرة سليمة حسب المحاكي ✓</div>';
  l.querySelectorAll('[data-wi]').forEach((b) => (b.onclick = () => askAI(`اشرح التنبيه: «${currentWarnings[+b.dataset.wi].msg}» في دائرتي، وكيف أصلحه.`)));
}
$('#warnChip').onclick = () => { const l = $('#warnList'); l.classList.toggle('hidden'); renderWarnList(); };

// ———————————————————————————— التفاعل مع المشهد
let down = null, pressedBtn = null;
const rel = (e) => { const r = canvas.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
canvas.addEventListener('pointerdown', (e) => {
  ensureAudio();
  const p = rel(e);
  if (app.mode === 'solder') {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    solder.setPointer(p.x, p.y); solder.pointerDown(); return;
  }
  down = { ...p, t: performance.now(), id: e.pointerId, touch: e.pointerType !== 'mouse', button: e.button };
  if (e.button === 0 || e.pointerType !== 'mouse') {
    const b = lab.pressAt(p.x, p.y);
    if (b) { pressedBtn = b; controls.enabled = false; }
  }
});
canvas.addEventListener('pointermove', (e) => {
  const p = rel(e);
  if (app.mode === 'solder') { solder.setPointer(p.x, p.y); return; }
  if (e.pointerType === 'touch' && down) return;
  const t = lab.hover(p.x, p.y, e.pointerType !== 'mouse');
  const tip = $('#tooltip');
  const txt = lab.tooltipFor(t);
  if (txt && e.pointerType === 'mouse') { tip.style.display = 'block'; tip.style.left = p.x + 'px'; tip.style.top = p.y + 'px'; tip.textContent = txt; }
  else tip.style.display = 'none';
});
const up = (e) => {
  if (app.mode === 'solder') { solder.pointerUp(); return; }
  if (pressedBtn) { lab.setPressed(pressedBtn, false); pressedBtn = null; controls.enabled = true; down = null; return; }
  if (!down || e.pointerId !== down.id) return;
  const p = rel(e);
  const moved = Math.hypot(p.x - down.x, p.y - down.y);
  if (moved < 8 && performance.now() - down.t < 700 && (down.button === 0 || down.touch)) {
    if (down.touch) lab.hover(p.x, p.y, true);
    lab.click(p.x, p.y, down.touch);
    if (down.touch) { const t = lab.hoverT; const tip = $('#tooltip'); const txt = lab.tooltipFor(t); if (txt && lab.tool !== 'select') { tip.style.display = 'block'; tip.style.left = p.x + 'px'; tip.style.top = p.y + 'px'; tip.textContent = txt; setTimeout(() => (tip.style.display = 'none'), 1400); } }
  }
  down = null;
};
canvas.addEventListener('pointerup', up);
canvas.addEventListener('pointercancel', up);
canvas.addEventListener('pointerleave', () => { $('#tooltip').style.display = 'none'; if (app.mode === 'solder') solder.pointerUp(); });
canvas.addEventListener('contextmenu', (e) => e.preventDefault());

window.addEventListener('keydown', (e) => {
  if (e.target.closest?.('.cm-editor, textarea, input, select')) return;
  if (app.mode === 'solder' && (e.code === 'Space' || e.key === 'f')) { e.preventDefault(); setFeed(true); return; }
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); e.shiftKey ? lab.redo() : lab.undo(); return; }
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') { e.preventDefault(); lab.redo(); return; }
  if ((e.key === 'Delete' || e.key === 'Backspace') && lab.selected) { lab.remove(lab.selected); return; }
  if (e.key === 'Escape') { setTool('select'); lab.select(null); }
  const keys = { 1: 'select', 2: 'wire', 3: 'resistor', 4: 'led', 5: 'button', 6: 'buzzer', 7: 'pot', 8: 'ldr', 9: 'meter' };
  if (keys[e.key] && app.mode === 'lab' && !e.ctrlKey) setTool(keys[e.key]);
});
window.addEventListener('keyup', (e) => { if (app.mode === 'solder' && (e.code === 'Space' || e.key === 'f')) setFeed(false); });

// ———————————————————————————— الكاميرا
const VIEWS = {
  overview: { p: [0, 70, 86], t: [0, 0, 8] },
  breadboard: { p: [0, 34, 36], t: [0, 0, 3] },
  battery: { p: [-24, 36, 50], t: [-22, 0, 12] },
  tray: { p: [0, 40, 66], t: [0, 0, 18] },
  dmm: { p: [30, 44, 62], t: [28, 0, 18] },
  arduino: { p: [ARD_POS.x + 2, 30, 27], t: [ARD_POS.x, 0, -1] },
  pi: { p: [PI_POS.x - 2, 30, 26], t: [PI_POS.x, 0, -4] },
};
let tween = null;
app.goView = (n) => goView(n);
function goView(name) {
  const v = VIEWS[name]; if (!v) return;
  tween = { t: 0, p0: camera.position.clone(), t0: controls.target.clone(), p1: new THREE.Vector3(...v.p), t1: new THREE.Vector3(...v.t) };
}
$$('#statusbar [data-view]').forEach((b) => (b.onclick = () => goView(b.dataset.view)));

// ———————————————————————————— شريط الحالة
const exSel = $('#exampleSel');
for (const k in EXAMPLES) exSel.insertAdjacentHTML('beforeend', `<option value="${k}">${EXAMPLES[k].name}</option>`);
exSel.onchange = () => { const k = exSel.value; exSel.value = ''; if (k) loadExample(k); };
function loadExample(k) {
  const ex = EXAMPLES[k]; if (!ex) return;
  app.arduinoRT.stop(); app.piRT.stop();
  lab.load(ex.data);
  if (ex.code) { setCode('ard', ARDUINO_EXAMPLES[ex.code].code); }
  if (ex.piCode) { setCode('pi', PI_EXAMPLES[ex.piCode].code); }
  if (ex.code || ex.piCode) { openCode(ex.code ? 'ard' : 'pi'); toast(`تم تحميل «${ex.name}» مع الكود — اضغط ▶ تشغيل`, 'success'); }
  else toast(`تم تحميل «${ex.name}»`, 'success');
  goView(ex.piCode ? 'overview' : 'breadboard');
}
$('#btnUndo').onclick = () => lab.undo();
$('#btnRedo').onclick = () => lab.redo();
$('#btnClear').onclick = () => { if (lab.components.length && confirm('مسح كل القطع من الطاولة؟')) { app.arduinoRT.stop(); app.piRT.stop(); lab.clear(); } };
$('#btnFlow').onclick = (e) => { lab.showFlow = !lab.showFlow; e.currentTarget.classList.toggle('on', lab.showFlow); };
$('#btnSound').onclick = (e) => { audio.on = !audio.on; store.set('sound', audio.on); e.currentTarget.classList.toggle('on', audio.on); e.currentTarget.textContent = audio.on ? '🔊' : '🔇'; if (!audio.on) setBuzz(null); };
if (!audio.on) { $('#btnSound').classList.remove('on'); $('#btnSound').textContent = '🔇'; }

// ———————————————————————————— محرر الكود
const editors = {};
const runKeys = keymap.of([{ key: 'Mod-Enter', run: () => { runActive(); return true; } }]);
function mkEditor(el, lang, doc) {
  return new EditorView({ doc, extensions: [basicSetup, lang, oneDark, runKeys, EditorView.updateListener.of((u) => { if (u.docChanged) saveSoon(); })], parent: el });
}
editors.ard = mkEditor($('#edArd'), cpp(), store.get('ardCode', ARDUINO_EXAMPLES.blink.code));
editors.pi = mkEditor($('#edPi'), python(), store.get('piCode', PI_EXAMPLES.blink.code));
app.getCode = (k) => editors[k].state.doc.toString();
function setCode(k, code) { editors[k].dispatch({ changes: { from: 0, to: editors[k].state.doc.length, insert: code } }); }
let ctab = 'ard';
function setCTab(k) {
  ctab = k;
  $$('[data-ctab]').forEach((b) => b.classList.toggle('active', b.dataset.ctab === k));
  $('#edArd').classList.toggle('hidden', k !== 'ard'); $('#edPi').classList.toggle('hidden', k !== 'pi');
  $('#outArd').classList.toggle('hidden', k !== 'ard'); $('#outPi').classList.toggle('hidden', k !== 'pi');
  $('#consoleTitle').textContent = k === 'ard' ? 'الشاشة التسلسلية (Serial Monitor · 9600)' : 'الطرفية (Terminal · python3)';
  const ex = k === 'ard' ? ARDUINO_EXAMPLES : PI_EXAMPLES;
  $('#codeExamples').innerHTML = '<option value="">📂 أمثلة جاهزة…</option>' + Object.entries(ex).map(([key, v]) => `<option value="${key}">${v.name}</option>`).join('');
  renderErrors();
}
$$('[data-ctab]').forEach((b) => (b.onclick = () => setCTab(b.dataset.ctab)));
$('#codeExamples').onchange = (e) => {
  const k = e.target.value; e.target.value = ''; if (!k) return;
  const ex = (ctab === 'ard' ? ARDUINO_EXAMPLES : PI_EXAMPLES)[k];
  if (app.getCode(ctab).trim() && !confirm('استبدال الكود الحالي بالمثال؟')) return;
  setCode(ctab, ex.code);
};
app.editors = editors; app.setCode = (k, c) => setCode(k, c); app.openCode = (k) => openCode(k);
function openCode(k) { $('#code').classList.remove('hidden', 'min'); setCTab(k || ctab); setTimeout(onResize, 30); }
$('#btnCode').onclick = () => { const c = $('#code'); if (c.classList.contains('hidden')) openCode(); else { c.classList.add('hidden'); } setTimeout(onResize, 30); };
$('#codeMin').onclick = () => { $('#code').classList.toggle('min'); $('#codeMin').textContent = $('#code').classList.contains('min') ? '▴' : '▾'; setTimeout(onResize, 30); };
async function runActive() {
  ensureAudio();
  if (ctab === 'ard') { $('#outArd').textContent = ''; serialBuf.ard = ''; await app.arduinoRT.start(app.getCode('ard')); }
  else { $('#outPi').textContent = ''; serialBuf.pi = ''; appendOut('pi', '$ python3 main.py\n'); await app.piRT.start(app.getCode('pi')); }
}
$('#btnRun').onclick = runActive;
$('#btnStop').onclick = () => (ctab === 'ard' ? app.arduinoRT.stop() : app.piRT.stop());
$('#btnClearOut').onclick = () => { serialBuf[ctab] = ''; $(ctab === 'ard' ? '#outArd' : '#outPi').textContent = ''; };
$('#btnExplain').onclick = () => askAI(ctab === 'ard' ? 'اشرح كود الأردوينو الحالي باختصار، وهل التوصيل في المختبر يطابق المنافذ المستخدمة في الكود؟ ونبهني على أي خطأ أو تحسين.' : 'اشرح كود بايثون للراسبيري باختصار، وهل التوصيل يطابق أرقام GPIO؟ ونبهني على أي خطأ.');
function setDot(k, on) { $(k === 'ard' ? '#dotArd' : '#dotPi').classList.toggle('on', on); }
const serialBuf = { ard: '', pi: '' };
let outFlush = null;
function appendOut(k, t) {
  serialBuf[k] += t;
  if (serialBuf[k].length > 20000) serialBuf[k] = serialBuf[k].slice(-15000);
  if (!outFlush) outFlush = requestAnimationFrame(() => {
    outFlush = null;
    for (const key of ['ard', 'pi']) { const el = $(key === 'ard' ? '#outArd' : '#outPi'); if (el.textContent !== serialBuf[key]) { const atBottom = el.scrollHeight - el.scrollTop - el.clientHeight < 40; el.textContent = serialBuf[key]; if (atBottom) el.scrollTop = el.scrollHeight; } }
  });
}
app.serialLines = () => serialBuf.ard.split('\n').length;
const errs = { ard: null, pi: null };
function showErrors(k, e) {
  errs[k] = e;
  lab.log({ type: k + '-error', msg: e.type === 'compile' ? e.errors.map((x) => `سطر ${x.line}: ${x.message}`).join(' | ') : e.message });
  openCode(k);
  renderErrors();
  toast(k === 'ard' ? (e.type === 'compile' ? `فشل الرفع: ${e.errors.length} خطأ في الكود` : 'توقف البرنامج بسبب خطأ') : 'خطأ في بايثون', 'danger', { ask: true });
}
function clearErrors(k) { errs[k] = null; renderErrors(); }
function renderErrors() {
  const box = $('#errBox'); const e = errs[ctab];
  if (!e) { box.classList.add('hidden'); return; }
  box.classList.remove('hidden');
  const items = e.type === 'compile' ? e.errors.map((x) => ({ line: x.line, msg: x.message })) : [{ line: (e.message.match(/السطر (\d+)/) || [])[1], msg: e.message }];
  box.innerHTML = `<div style="margin-bottom:4px;font-weight:700">${e.type === 'compile' ? '❌ أخطاء الترجمة (Compilation)' : '⛔ خطأ أثناء التشغيل'}</div>` +
    items.map((x, i) => `<div class="e" data-l="${x.line || ''}">${x.line ? `<b>سطر ${x.line}:</b> ` : ''}${esc(x.msg)}</div>`).join('') +
    `<button class="sm" id="errAsk" style="margin-top:6px">✨ اشرح الخطأ وكيف أصلحه</button>`;
  box.querySelectorAll('.e[data-l]').forEach((d) => d.addEventListener('click', () => { const l = +d.dataset.l; if (!l) return; const ed = editors[ctab]; const line = ed.state.doc.line(Math.min(l, ed.state.doc.lines)); ed.dispatch({ selection: { anchor: line.from, head: line.to }, scrollIntoView: true }); ed.focus(); }));
  $('#errAsk').onclick = () => askAI(`الكود ${ctab === 'ard' ? 'في الأردوينو' : 'في الراسبيري'} طلّع هذا الخطأ:\n${items.map((x) => (x.line ? `سطر ${x.line}: ` : '') + x.msg).join('\n')}\nاشرح لي سببه بالضبط وأعطني السطر المصحح.`);
}

// ———————————————————————————— الحفظ
let saveT = null;
function saveSoon() { clearTimeout(saveT); saveT = setTimeout(() => { store.set('lab', JSON.parse(lab.snapshot())); store.set('ardCode', app.getCode('ard')); store.set('piCode', app.getCode('pi')); }, 600); }
lab.on('change', saveSoon);

// ———————————————————————————— الأوضاع
function setMode(m) {
  app.mode = m;
  document.body.classList.toggle('mode-solder', m === 'solder');
  document.body.classList.toggle('mode-lab', m === 'lab');
  $$('.modes button').forEach((b) => b.classList.toggle('active', b.dataset.mode === m));
  $('#solderHud').classList.toggle('hidden', m !== 'solder');
  $('#feedBtn').classList.toggle('hidden', m !== 'solder');
  $('#props').classList.toggle('hidden', m !== 'lab' || (!selState.c && !selState.board));
  $('#dmm').classList.toggle('hidden', m !== 'lab' || lab.tool !== 'meter');
  $('#warnList').classList.add('hidden');
  controls.enabled = m === 'lab';
  solderControls.enabled = m === 'solder';
  setBuzz(null);
  canvas.style.cursor = m === 'solder' ? 'none' : lab.tool === 'select' ? 'default' : 'crosshair';
  onResize();
  if (m === 'solder') solder.emit('update');
}
$$('.modes button').forEach((b) => (b.onclick = () => setMode(b.dataset.mode)));
app.setMode = (m) => setMode(m);
app.store = store; app.toast = toast;

// ———————————————————————————— ورشة اللحام
const solderControls = new OrbitControls(solder.camera, canvas);
solderControls.target.set(-5, 6, 2);
solder.scene.environment = envTex;
solder.scene.environmentIntensity = 0.7;
scene.environmentIntensity = 0.8;
solderControls.enableDamping = true;
solderControls.mouseButtons = { LEFT: null, MIDDLE: THREE.MOUSE.DOLLY, RIGHT: THREE.MOUSE.ROTATE };
solderControls.touches = { ONE: null, TWO: THREE.TOUCH.DOLLY_ROTATE };
solderControls.maxPolarAngle = Math.PI * 0.45; solderControls.minDistance = 8; solderControls.maxDistance = 80;
solderControls.enabled = false;
const shType = $('#shType');
for (const k in SOLDERS) shType.insertAdjacentHTML('beforeend', `<option value="${k}">${SOLDERS[k].name} (ينصهر ${SOLDERS[k].melt}°C)</option>`);
function updIdeal() { const S = SOLDERS[solder.solderType]; $('#shIdeal').textContent = `المثالي لهذا القصدير: ${S.ideal[0]}–${S.ideal[1]}°C`; }
shType.onchange = () => { solder.solderType = shType.value; updIdeal(); };
$('#shTemp').oninput = (e) => { solder.setTemp = +e.target.value; $('#shSetT').textContent = solder.setTemp + '°C'; };
$('#shClean').onclick = () => solder.clean();
$('#shPump').onclick = () => solder.pump();
$('#shNew').onclick = () => { if (confirm('تبدأ المشروع من جديد؟')) solder.newBoard(); };
$('#shAsk').onclick = () => askAI(solder.phase === 'test' ? 'شغّلت مشروعي في ورشة اللحام. حلّل تقرير الاختبار ونقاط اللحام: ليش الدائرة تشتغل أو ما تشتغل؟ وش أصلح بالترتيب؟' : 'قيّم شغلي في ورشة اللحام: التركيب والاتجاهات ونقاط اللحام نقطة نقطة، وكيف أحسّن تقنيتي؟');
$('#shToSolder').onclick = () => { const left = Object.values(solder.parts).filter((p) => !p.placed).length; if (left && !confirm(`باقي ${left} قطع ما ركبتها. تقلب اللوحة على كذا؟`)) return; solder.setPhase('solder'); };
$('#shToTrim').onclick = () => solder.setPhase('trim');
$('#shToTest').onclick = () => solder.setPhase('test');
$('#shBat').onclick = () => solder.connectBattery(!solder.batteryOn);
$('#shPower').onclick = () => solder.setPower(!solder.powerOn);
$('#shProjects').onclick = () => openProjects();
$('#projClose').onclick = () => $('#projModal').classList.add('hidden');
function openProjects() {
  $('#projList').innerHTML = PROJECTS.map((p) => `<button class="proj" data-p="${p.id}"><span class="pe">${p.emoji}</span><span class="tag lv-${p.level}">${p.level}</span><b>${esc(p.title)}</b><small>${esc(p.desc)}</small><small>🧩 ${p.parts.length} قطع • ${p.parts.reduce((a, q) => a + q.pads.length, 0)} نقطة لحام</small></button>`).join('');
  $$('#projList [data-p]').forEach((b) => (b.onclick = () => { $('#projModal').classList.add('hidden'); solder.loadProject(b.dataset.p); }));
  $('#projModal').classList.remove('hidden');
}
app.openProjects = openProjects;
updIdeal();
const feedBtn = $('#feedBtn');
function setFeed(v) { solder.feeding = v && solder.tool === 'iron'; feedBtn.classList.toggle('down', solder.feeding); if (v) ensureAudio(); }
feedBtn.addEventListener('pointerdown', (e) => { e.preventDefault(); feedBtn.setPointerCapture?.(e.pointerId); setFeed(true); });
['pointerup', 'pointercancel', 'lostpointercapture'].forEach((ev) => feedBtn.addEventListener(ev, () => setFeed(false)));
solder.on('buzz', (b) => setBuzz(b));
solder.on('report', (r) => renderReport(r));
solder.on('project', () => { $('#shReport').innerHTML = ''; bagSig = ''; });
const PICON = { resistor: '〰️', led: '💡', button: '🔘', buzzer: '🔊', cap: '🥫', cdisc: '🟠', ic: '🔲', transistor: '🔺', terminal: '🔌', ldr: '☀️', header: '📍' };
let bagSig = '';
function renderReport(r) {
  const ul = $('#shReport');
  const items = [];
  if (r.works && !r.issues.length) items.push({ level: 'good', msg: '✅ الدائرة سليمة 100% — كل القطع بالاتجاه الصحيح وكل النقاط موصولة!' });
  else if (r.short) items.push({ level: 'danger', msg: '💥 قصر في الدائرة! افصل البطارية فوراً وابحث عن الجسور.' });
  r.issues.slice(0, 12).forEach((i) => items.push(i));
  r.notes.forEach((n) => items.push({ level: 'info', msg: n }));
  ul.innerHTML = items.map((i) => `<li class="${i.level}">${esc(i.msg)}</li>`).join('');
}
solder.on('update', () => {
  const ph = solder.phase, P = solder.project;
  $('#shProjName').textContent = `${P.emoji} ${P.title}`;
  $('#shSteps').innerHTML = PHASES.map((q, i) => { const idx = PHASES.findIndex((x) => x.id === ph); return `<button data-ph="${q.id}" class="${q.id === ph ? 'cur' : i < idx ? 'done' : ''}" ${P.practice && q.id !== 'solder' ? 'disabled' : ''}>${q.icon} ${q.name}</button>`; }).join('');
  $$('#shSteps [data-ph]').forEach((b) => (b.onclick = () => solder.setPhase(b.dataset.ph)));
  $('#shInsert').classList.toggle('hidden', ph !== 'insert');
  $('#shIron').classList.toggle('hidden', ph !== 'solder');
  $('#shTrim').classList.toggle('hidden', ph !== 'trim');
  $('#shTest').classList.toggle('hidden', ph !== 'test');
  $('#shToTrim').classList.toggle('hidden', !!P.practice);
  feedBtn.classList.toggle('hidden', app.mode !== 'solder' || ph !== 'solder');
  canvas.style.cursor = app.mode !== 'solder' ? canvas.style.cursor : ph === 'insert' || ph === 'test' ? 'pointer' : 'none';
  if (ph === 'insert') {
    const sig = solder.bag.map((b) => b.key + b.refs.filter((r) => solder.parts[r].placed).length).join() + (solder.selected?.key || '');
    if (sig !== bagSig) {
      bagSig = sig;
      $('#shBag').innerHTML = solder.bag.map((b, i) => {
        const placed = b.refs.filter((r) => solder.parts[r].placed).length, left = b.refs.length - placed;
        const bands = b.type === 'resistor' ? `<span class="bands">${resistorBands(b.ohms).map((c) => `<i style="background:${c}"></i>`).join('')}</span>` : '';
        return `<button data-b="${i}" class="${solder.selected?.key === b.key ? 'sel' : ''} ${left === 0 ? 'done' : ''}"><i>${PICON[b.type] || '🧩'}</i><span>${esc(b.value)} ${bands}<small>${left ? `×${left} في الكيس` : '✓ رُكّبت'}</small></span></button>`;
      }).join('');
      $$('#shBag [data-b]').forEach((el) => (el.onclick = () => solder.selectBag(+el.dataset.b)));
    }
  }
  if (ph === 'solder') {
    $('#shTip').textContent = Math.round(solder.tipTemp) + '°';
    const j = solder.nearest();
    $('#shPad').textContent = j ? Math.round(j.temp) + '°' : '—';
    $('#shOx').style.width = Math.round(solder.oxid * 100) + '%';
    const S = SOLDERS[solder.solderType];
    let tip = 'اضغط مطولاً على وسادة لتسخينها ثم أضف القصدير.';
    if (!solder.flipped) tip = '🔄 اقلب اللوحة — اللحام من الوجه الخلفي.';
    else if (solder.tipTemp < S.melt) tip = '⏳ الكاوية تسخن… انتظر حتى تتجاوز حرارة الانصهار.';
    else if (solder.setTemp > 410) tip = '⚠ الحرارة عالية جداً: تحرق الفلكس والوسادات وتؤكسد الرأس بسرعة.';
    else if (solder.setTemp < S.ideal[0] - 20) tip = '❄ الحرارة منخفضة: خطر اللحام البارد. ارفعها قليلاً.';
    else if (solder.oxid > 0.5) tip = '🧽 رأس الكاوية متأكسد (أسود) — نظّفه بالإسفنجة.';
    else if (j && solder.touching && j.temp < S.melt + 25) tip = `🔥 النقطة تسخن (${Math.round(j.temp)}°)… انتظر حتى ~${S.melt + 30}° ثم أدخل القصدير.`;
    else if (j && solder.touching) tip = '✅ النقطة جاهزة — أضف القصدير الآن (زر «قصدير» أو Space).';
    else if (j && j.contact > 5) tip = '⏱ لا تطوّل التسخين أكثر من 3–4 ثواني.';
    $('#shTipText').textContent = tip;
  }
  if (ph === 'trim') {
    const legs = solder.joints.filter((j) => j.legLen > 1.5 || j.trimmed && j.legLen <= 1.5 && !['ic', 'header', 'terminal', 'button'].includes(solder.parts[j.ref].def.type));
    const long = solder.joints.filter((j) => !['ic', 'header', 'terminal', 'button'].includes(solder.parts[j.ref].def.type));
    const cut = long.filter((j) => j.trimmed).length;
    $('#shTrimBar').style.width = (long.length ? (cut / long.length) * 100 : 100) + '%';
    $('#shTrimTxt').textContent = `قصّيت ${cut} من ${long.length} رجل`;
  }
  if (ph === 'test') {
    $('#shBat').textContent = solder.batteryOn ? '🔌 افصل البطارية' : '🔋 وصّل البطارية';
    $('#shPower').textContent = solder.powerOn ? '⏻ إطفاء' : '⏻ تشغيل';
    $('#shPower').classList.toggle('red', solder.powerOn);
    const inp = P.inputs || [];
    const want = inp.join();
    if ($('#shInputs').dataset.k !== want + P.id) {
      $('#shInputs').dataset.k = want + P.id;
      $('#shInputs').innerHTML = (inp.includes('press') ? '<p class="sh-help">🔘 اضغط مطولاً على الزر SW1 في اللوحة لتجربته.</p>' : '') + (inp.includes('light') ? `<label>☀️ إضاءة الغرفة: <b id="shLightV">${Math.round(solder.inputs.light * 100)}%</b></label><input id="shLight" type="range" min="0" max="1" step="0.01" value="${solder.inputs.light}" />` : '');
      $('#shLight')?.addEventListener('input', (e) => { solder.inputs.light = +e.target.value; $('#shLightV').textContent = Math.round(solder.inputs.light * 100) + '%'; });
    }
  }
  const s = solder.summary();
  $('#shAvg').textContent = s.average != null ? `المتوسط ${s.average} • ${s.done}/${s.total}` : `${s.done}/${s.total}`;
  $('#shList').innerHTML = solder.joints.map((j) => {
    const sc = j.score; const cls = sc == null ? '' : sc >= 80 ? 'sc-g' : sc >= 55 ? 'sc-m' : 'sc-b';
    return `<li><span>${j.label}</span><b class="${cls}">${sc == null ? (j.molten ? '🔥' : '—') : sc}</b><span>${j.issues.length ? esc(j.issues[0]) : sc != null ? 'ممتاز: مخروط لامع ✨' : ''}</span></li>`;
  }).join('');
});
solder.on('tool', () => solder.emit('update'));

// ———————————————————————————— الشاشة الرئيسية ومسار التعلّم
function celebrate() {
  const c = document.createElement('canvas'); c.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:90'; c.width = innerWidth; c.height = innerHeight; document.body.appendChild(c);
  const g = c.getContext('2d'); const cols = ['#ffd23f', '#3ddc97', '#4cc9f0', '#ff6b9a', '#9b5de5', '#ff8c42'];
  const P = Array.from({ length: 160 }, () => ({ x: innerWidth / 2, y: innerHeight / 3, vx: (Math.random() - 0.5) * 16, vy: -Math.random() * 13 - 3, c: cols[Math.floor(Math.random() * cols.length)], s: 6 + Math.random() * 7, r: Math.random() * 6 }));
  let f = 0; const step = () => { g.clearRect(0, 0, c.width, c.height); P.forEach((p) => { p.vy += 0.35; p.x += p.vx; p.y += p.vy; p.r += 0.15; g.save(); g.translate(p.x, p.y); g.rotate(p.r); g.fillStyle = p.c; g.strokeStyle = '#1b1b2f'; g.lineWidth = 2; g.fillRect(-p.s / 2, -p.s / 3, p.s, p.s * 0.66); g.strokeRect(-p.s / 2, -p.s / 3, p.s, p.s * 0.66); g.restore(); }); if (++f < 140) requestAnimationFrame(step); else c.remove(); }; step();
}
app.celebrate = celebrate;
const guide = new Guide(app);
app.guide = guide;
function renderHome() {
  const prog = store.get('progress', {});
  const total = LESSONS.length, doneN = LESSONS.filter((l) => prog[l.id]).length;
  const stars = Object.values(prog).reduce((a, b) => a + b, 0);
  $('#homeStats').innerHTML = `<span>⭐ ${stars}</span><span>✅ ${doneN}/${total}</span>`;
  $('#path').innerHTML = LESSONS.map((l, i) => {
    const st = prog[l.id] || 0;
    const next = !st && LESSONS.slice(0, i).every((x) => prog[x.id]);
    return `<button class="node ${st ? 'done' : ''} ${next ? 'next' : ''} ${l.challenge ? 'challenge' : ''}" data-l="${l.id}" style="--i:${i}">
      <span class="nb">${l.emoji}</span><span class="nt"><b>${l.title}</b><small>${l.level} • ${l.minutes} د ${l.mode === 'solder' ? '• لحام' : ''}</small></span>
      <span class="ns">${[1, 2, 3].map((k) => `<i class="${k <= st ? 'on' : ''}">★</i>`).join('')}</span>${next ? '<span class="go">ابدأ ←</span>' : ''}</button>`;
  }).join('');
  $$('#path [data-l]').forEach((b) => (b.onclick = () => guide.open(b.dataset.l)));
}
app.showHome = () => { renderHome(); $('#home').classList.remove('hidden'); };
app.hideHome = () => $('#home').classList.add('hidden');
$('#hLab').onclick = () => { app.hideHome(); setMode('lab'); };
$('#hSolder').onclick = () => { app.hideHome(); setMode('solder'); };
$('#hLearn').onclick = () => { const prog = store.get('progress', {}); const n = LESSONS.find((l) => !prog[l.id]) || LESSONS[0]; guide.open(n.id); };
$('#btnHome').onclick = () => { if (guide.lesson && !confirm('تطلع من الدرس الحالي؟')) return; if (guide.lesson) guide.cleanup(); app.showHome(); };

// ———————————————————————————— اللوحة الجانبية
function openSide(tab) {
  $('#side').classList.remove('hidden');
  $$('[data-stab]').forEach((b) => b.classList.toggle('active', b.dataset.stab === tab));
  $('#tabAi').classList.toggle('hidden', tab !== 'ai'); $('#tabTools').classList.toggle('hidden', tab !== 'tools');
  if (tab === 'tools') calc();
  setTimeout(onResize, 30);
}
function closeSide() { $('#side').classList.add('hidden'); setTimeout(onResize, 30); }
$$('[data-stab]').forEach((b) => (b.onclick = () => openSide(b.dataset.stab)));
$('#sideClose').onclick = closeSide;
$('#btnAI').onclick = () => ($('#side').classList.contains('hidden') || $('#tabAi').classList.contains('hidden') ? openSide('ai') : closeSide());
$('#btnLessons').onclick = () => app.showHome();
app.openAI = () => ($('#side').classList.contains('hidden') || $('#tabAi').classList.contains('hidden') ? openSide('ai') : closeSide());

// ———————————————————————————— مختبر اللوحات (يُحمّل عند الطلب)
const BOARD_IDS = ['uno', 'nano', 'mega', 'esp32', 'esp8266', 'pico', 'microbit', 'pi4'];
let boardsMod = null;
async function openBoards(id, section) {
  app.hideHome(); guide.lesson && guide.cleanup();
  const ld = document.createElement('div'); ld.className = 'pybadge'; ld.textContent = '⏳ جاري تجهيز مختبر اللوحات…'; document.body.appendChild(ld);
  try {
    boardsMod ||= await import('./boards/page.js');
    app.boardsPage ||= new boardsMod.BoardsPage(app);
    app.boardsPage.open(id || store.get('lastBoard', 'uno'), section);
    if (id) store.set('lastBoard', id);
  } finally { ld.remove(); }
  closeSide();
}
app.openBoards = openBoards;
$$('[data-open-boards]').forEach((b) => (b.onclick = () => openBoards(null)));
function routeHash() {
  const h = location.hash.slice(1);
  if (BOARD_IDS.includes(h)) { if (!app.boardsOpen || app.boardsPage?.def?.id !== h) openBoards(h); return true; }
  if (['boards', 'bpBench', 'bpLesson', 'bpQuiz', 'bpCompare'].includes(h)) { openBoards(null, h === 'boards' ? null : h); return true; }
  return false;
}
window.addEventListener('hashchange', routeHash);

// ———————————————————————————— الحاسبات
$('#calcC').innerHTML = colorOptions('red');
$('#bandSel').innerHTML = ohmOptions(220);
function calc() {
  const r = ledResistor(+$('#calcV').value, $('#calcC').value, +$('#calcI').value);
  $('#calcOut').innerHTML = r.exact <= 0 ? '⚠ جهد المصدر أقل من الجهد الأمامي للـLED — لن يضيء.' : `R = (V − Vf) ÷ I = <b>${r.exact.toFixed(0)}Ω</b><br/>أقرب قيمة قياسية أعلى: <b style="color:var(--acc)">${formatOhms(r.standard)}</b><br/>القدرة على المقاومة: ${(r.power * 1000).toFixed(1)}mW ${r.power > 0.25 ? '⚠ استخدم مقاومة ½W' : '(¼W تكفي)'}`;
  const ohm = +$('#bandSel').value; const b = resistorBands(ohm);
  const names = b.map((c, i) => (i === 3 ? 'ذهبي ±5%' : i === 2 && c === '#d4af37' ? 'ذهبي ×0.1' : BAND_NAMES[['#111111', '#7b3f00', '#e02020', '#ff7a00', '#f5d400', '#1ea83c', '#1f5bff', '#8a2be2', '#888888', '#ffffff'].indexOf(c)]));
  $('#bandOut').innerHTML = b.map((c, i) => `<span><i style="background:${c}"></i>${names[i]}</span>`).join('') + `<span style="margin-inline-start:8px">= ${formatOhms(ohm)}</span>`;
}
['#calcV', '#calcC', '#calcI', '#bandSel'].forEach((s) => $(s).addEventListener('input', calc));
['#ohV', '#ohI', '#ohR'].forEach((s) => $(s).addEventListener('input', () => {
  const V = parseFloat($('#ohV').value), I = parseFloat($('#ohI').value) / 1000, R = parseFloat($('#ohR').value);
  let out = 'اكتب أي قيمتين وتطلع الثالثة.';
  if (!isNaN(V) && !isNaN(I) && isNaN(R) && I) out = `R = V ÷ I = <b>${formatOhms(V / I)}</b> • P = ${(V * I * 1000).toFixed(1)}mW`;
  else if (!isNaN(V) && !isNaN(R) && isNaN(I) && R) out = `I = V ÷ R = <b>${formatI(V / R)}</b> • P = ${((V * V) / R * 1000).toFixed(1)}mW`;
  else if (!isNaN(I) && !isNaN(R) && isNaN(V)) out = `V = I × R = <b>${(I * R).toFixed(3)}V</b> • P = ${(I * I * R * 1000).toFixed(1)}mW`;
  $('#ohOut').innerHTML = out;
}));

// ———————————————————————————— المساعد الذكي
const chat = { msgs: store.get('chat', []), busy: false };
function md(s) {
  const blocks = [];
  s = s.replace(/```(\w*)\n?([\s\S]*?)(```|$)/g, (m, l, code) => { blocks.push(`<pre><code>${esc(code.replace(/\n$/, ''))}</code></pre>`); return `\u0000${blocks.length - 1}\u0000`; });
  s = esc(s);
  s = s.replace(/`([^`\n]+)`/g, '<code>$1</code>').replace(/\*\*([^*\n]+)\*\*/g, '<b>$1</b>');
  const lines = s.split('\n'); let out = '', list = null;
  const close = () => { if (list) { out += `</${list}>`; list = null; } };
  for (const ln of lines) {
    let m;
    if ((m = ln.match(/^#{1,4}\s+(.*)/))) { close(); out += `<h4>${m[1]}</h4>`; }
    else if ((m = ln.match(/^\s*[-*•]\s+(.*)/))) { if (list !== 'ul') { close(); out += '<ul>'; list = 'ul'; } out += `<li>${m[1]}</li>`; }
    else if ((m = ln.match(/^\s*\d+[.)]\s+(.*)/))) { if (list !== 'ol') { close(); out += '<ol>'; list = 'ol'; } out += `<li>${m[1]}</li>`; }
    else if (!ln.trim()) { close(); }
    else { close(); out += `<p>${ln}</p>`; }
  }
  close();
  return out.replace(/\u0000(\d+)\u0000/g, (m, i) => blocks[+i]).replace(/<p>(<pre>[\s\S]*?<\/pre>)<\/p>/g, '$1');
}
function renderChat() {
  const box = $('#chat');
  if (!chat.msgs.length) {
    box.innerHTML = `<div class="welcome">👋 أنا <b>ومضة AI</b>، مدرّبك في الإلكترونيات.<br/>أشوف دائرتك وكودك ولحامك <b>لحظياً</b>، فاسألني مثلاً:<br/>• ليش الـLED ما يضيء؟<br/>• وش قيمة المقاومة المناسبة؟<br/>• وش معنى خطأ expected ';'؟<br/>• كيف أوصل حساس 5V بالراسبيري بأمان؟</div>`;
    return;
  }
  box.innerHTML = chat.msgs.map((m, i) => `<div class="msg ${m.role} ${chat.busy && i === chat.msgs.length - 1 && m.role === 'assistant' ? 'typing' : ''}">${m.role === 'user' ? esc(m.display || m.content).replace(/\n/g, '<br/>') : md(m.content)}</div>`).join('') + (chat.msgs.length ? '<div style="text-align:center"><button class="ghost sm" id="chatReset">🧹 محادثة جديدة</button></div>' : '');
  $('#chatReset')?.addEventListener('click', () => { chat.msgs = []; store.set('chat', []); renderChat(); });
  box.scrollTop = box.scrollHeight;
}
function numbered(code) { return code.split('\n').map((l, i) => `${String(i + 1).padStart(3)}| ${l}`).join('\n'); }
function buildContext() {
  const parts = [];
  if (app.boardsOpen && app.boardsPage) return app.boardsPage.context() + '\n\nمستوى المستخدم: يريد شرحاً متقدماً وعملياً.';
  parts.push(`الوضع الحالي للمستخدم: ${app.mode === 'lab' ? 'المختبر (البريدبورد والدوائر)' : 'محطة اللحام'}. مستوى المستخدم: يريد شرحاً متقدماً وعملياً.`);
  const L = guide.lesson;
  if (L) parts.push(`المستخدم داخل درس موجّه: «${L.title}» — الخطوة ${guide.i + 1} من ${L.steps.length}: «${guide.step.do}». (ساعده على هذه الخطوة تحديداً)`);
  parts.push('## الدائرة في المختبر\n' + lab.describe());
  const ard = app.getCode('ard');
  parts.push(`## كود الأردوينو (${app.arduinoRT.running ? 'يعمل الآن' : 'متوقف'})\n${numbered(ard).slice(0, 5000)}`);
  if (app.arduinoRT.running) parts.push('حالة منافذ الأردوينو المستخدمة: ' + app.arduinoRT.pins.map((p, i) => (p.mode !== 'INPUT' || p.value ? `${i >= 14 ? 'A' + (i - 14) : 'D' + i}=${p.mode}${p.mode === 'OUTPUT' ? (p.duty ? ` PWM ${Math.round(p.duty * 255)}` : p.value ? ' HIGH' : ' LOW') : ''}` : null)).filter(Boolean).join('، '));
  if (errs.ard) parts.push('أخطاء الأردوينو: ' + (errs.ard.type === 'compile' ? errs.ard.errors.map((x) => `سطر ${x.line}: ${x.message}`).join(' | ') : errs.ard.message));
  if (serialBuf.ard) parts.push('آخر مخرجات Serial:\n' + serialBuf.ard.split('\n').slice(-14).join('\n'));
  const pi = app.getCode('pi');
  if (app.piRT.running || errs.pi || serialBuf.pi || ctab === 'pi' || lab.components.some((c) => c.t.some((t) => t.startsWith('pi:')))) {
    parts.push(`## كود بايثون للراسبيري (${app.piRT.running ? 'يعمل' : 'متوقف'})\n${numbered(pi).slice(0, 4000)}`);
    if (errs.pi) parts.push('خطأ بايثون: ' + errs.pi.message);
    if (serialBuf.pi) parts.push('آخر مخرجات الطرفية:\n' + serialBuf.pi.split('\n').slice(-12).join('\n'));
  }
  if (app.mode === 'solder' || solder.joints.some((j) => j.solder > 0.1)) parts.push('## بيانات محطة اللحام\n' + JSON.stringify(solder.summary()));
  return parts.join('\n\n');
}
async function askAI(text, display) {
  openSide('ai');
  if (chat.busy) return toast('انتظر حتى ينتهي الرد الحالي', 'info');
  chat.msgs.push({ role: 'user', content: text, display });
  const reply = { role: 'assistant', content: '' };
  chat.msgs.push(reply);
  chat.busy = true; renderChat();
  try {
    const headers = { 'Content-Type': 'application/json' };
    const code = store.get('access', null); if (code) headers['x-access-code'] = code;
    const res = await fetch('/api/tutor', { method: 'POST', headers, body: JSON.stringify({ context: buildContext(), messages: chat.msgs.slice(0, -1).slice(-12).map(({ role, content }) => ({ role, content })) }) });
    if (res.status === 401) {
      const c = prompt('المساعد محمي برمز دخول. أدخل الرمز:');
      if (c) { store.set('access', c); chat.msgs.splice(-2); chat.busy = false; return askAI(text, display); }
      throw new Error('رمز الدخول مطلوب');
    }
    if (!res.ok || !res.body) { const j = await res.json().catch(() => ({})); throw new Error(j.error || `خطأ ${res.status}`); }
    const reader = res.body.getReader(); const dec = new TextDecoder(); let buf = '';
    let last = 0;
    for (;;) {
      const { done: d, value } = await reader.read(); if (d) break;
      buf += dec.decode(value, { stream: true });
      let k;
      while ((k = buf.indexOf('\n\n')) >= 0) {
        const ev = buf.slice(0, k); buf = buf.slice(k + 2);
        const data = ev.split('\n').filter((l) => l.startsWith('data:')).map((l) => l.slice(5).trim()).join('');
        if (!data) continue;
        try { const j = JSON.parse(data); if (j.type === 'content_block_delta' && j.delta?.text) reply.content += j.delta.text; if (j.type === 'error') throw new Error(j.error?.message || 'خطأ'); } catch (e) { if (e.message && !/JSON/.test(e.message)) throw e; }
      }
      if (performance.now() - last > 60) { last = performance.now(); renderChat(); }
    }
    if (!reply.content) reply.content = 'ما وصلني رد — جرّب مرة ثانية.';
  } catch (e) {
    reply.content = `⚠️ تعذر الوصول للمساعد: ${e.message}\n\nتأكد أن \`ANTHROPIC_API_KEY\` مضبوط في إعدادات Vercel.`;
  }
  chat.busy = false; renderChat();
  store.set('chat', chat.msgs.slice(-30));
}
app.askAI = askAI;
$('#chatForm').onsubmit = (e) => { e.preventDefault(); const t = $('#chatIn').value.trim(); if (!t) return; $('#chatIn').value = ''; $('#chatIn').style.height = ''; askAI(t); };
$('#chatIn').addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); $('#chatForm').requestSubmit(); } });
$('#chatIn').addEventListener('input', (e) => { e.target.style.height = 'auto'; e.target.style.height = Math.min(140, e.target.scrollHeight) + 'px'; });
$$('#chips [data-q]').forEach((b) => (b.onclick = () => askAI(b.dataset.q)));
renderChat();

// ———————————————————————————— الحجم والحلقة
function onResize() {
  const r = $('#stage').getBoundingClientRect();
  renderer.setSize(r.width, r.height, false);
  camera.aspect = r.width / r.height; camera.updateProjectionMatrix();
  solder.camera.aspect = r.width / r.height; solder.camera.updateProjectionMatrix();
  if (r.width < 600) { camera.fov = 46; solder.camera.fov = 50; } else { camera.fov = 42; solder.camera.fov = 40; }
  camera.updateProjectionMatrix(); solder.camera.updateProjectionMatrix();
}
new ResizeObserver(onResize).observe($('#stage'));
let lastT = performance.now(), elapsed = 0;
function loop() {
  if (app.boardsOpen) { lastT = performance.now(); requestAnimationFrame(loop); return; }
  const now = performance.now(); const dt = Math.min(0.05, (now - lastT) / 1000); lastT = now; elapsed += dt; const t = elapsed;
  if (tween) {
    tween.t = Math.min(1, tween.t + dt / 0.8); const k = 1 - Math.pow(1 - tween.t, 3);
    camera.position.lerpVectors(tween.p0, tween.p1, k); controls.target.lerpVectors(tween.t0, tween.t1, k);
    if (tween.t >= 1) tween = null;
  }
  if (app.mode === 'lab') { controls.update(); lab.frame(dt, t); renderer.render(scene, camera); }
  else { solderControls.update(); solder.update(dt); renderer.render(solder.scene, solder.camera); }
  requestAnimationFrame(loop);
}

// ———————————————————————————— البدء
setMode('lab');
setCTab('ard');
const saved = store.get('lab', null);
if (saved?.components?.length) lab.load(saved, false);
else lab.load(EXAMPLES.arduinoBlink.data, false);
lab.history = [];
onResize();
loop();
requestAnimationFrame(() => { $('#loading').style.opacity = 0; setTimeout(() => $('#loading').remove(), 450); });
if (!routeHash()) app.showHome();
if (innerWidth < 600) {
  camera.position.set(0, 130, 46); controls.target.set(0, 0, 10);
  Object.assign(VIEWS, { overview: { p: [0, 130, 46], t: [0, 0, 10] }, breadboard: { p: [0, 74, 30], t: [0, 0, 3] }, tray: { p: [0, 80, 50], t: [0, 0, 22] }, battery: { p: [-22, 80, 44], t: [-18, 0, 14] }, dmm: { p: [36, 88, 48], t: [34, 0, 22] }, arduino: { p: [ARD_POS.x + 6, 80, 26], t: [ARD_POS.x + 6, 0, 0] }, pi: { p: [PI_POS.x - 6, 80, 26], t: [PI_POS.x - 6, 0, -2] } });
  solder.camera.position.set(0, 50, 38); solderControls.target.set(0, 5, 11);
}
