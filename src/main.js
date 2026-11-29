import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { store } from './core/store';
import { sfx, buzz as setBuzz, soundOn, setSound, unlockAudio } from './core/audio';
import { createEditor } from './core/editor';
import { route, startRouter, setHash } from './core/router';
import { newProject, parseProject, shareUrl, decodeShare, downloadProject, pickProjectFile, ProjectError } from './core/project';
import { chatStream } from './core/ai';
import { applyIcons, icon } from './core/icons';
applyIcons();
import { Lab, EXAMPLES, ARD_POS, PI_POS, BAT_POS, DMM_POS, TRAY_POS } from './lab.js';
import { Guide } from './guide.js';
import { initBuilder } from './builderUI.js';
import { initCatalog } from './catalogUI.js';
import { ArduinoRuntime, ARDUINO_EXAMPLES } from './arduino.js';
import { PiRuntime, PI_EXAMPLES } from './pi.js';
import { SolderBench } from './solder.js';
import { mountSolderUI } from './solder/ui.js';
import { PROJECTS } from './projects.js';
import { labToSolderProject } from './solder/fromLab.js';
import { loadKicad } from './kicad.js';
import { LESSONS, ledResistor } from './lessons.js';
import { LED_COLORS, formatI, formatOhms, COMP_NAMES } from './sim.js';
import { resistorBands, BAND_NAMES, WIRE_COLORS, WIRE_COLOR_NAMES } from './models.js';
import './style.css';

const $ = (s) => document.querySelector(s);
const $$ = (s) => [...document.querySelectorAll(s)];
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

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
const skyTex = (() => { const c = document.createElement('canvas'); c.width = 16; c.height = 512; const g = c.getContext('2d'); const gr = g.createLinearGradient(0, 0, 0, 512); gr.addColorStop(0, '#f4f4f2'); gr.addColorStop(0.6, '#ecebe8'); gr.addColorStop(1, '#e2e1dd'); g.fillStyle = gr; g.fillRect(0, 0, 16, 512); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; })();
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
  onState: (r) => { setDot('ard', r); lab._floatWarned = false; if (r) { clearErrors('ard'); lab.lcdState = null; } lab.log({ type: r ? 'arduino-start' : 'arduino-stop' }); lab.dirty = true; },
  warn: (m) => toast(m, 'warn'),
  lcd: (o) => { lab.lcdOp(o); lab.dirty = true; },
  pulseIn: (p, l, t) => lab.pulseIn(p, l, t),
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
const ensureAudio = unlockAudio;
app.sfx = sfx;
lab.on('added', () => app.sfx('pop'));
lab.on('buzz', setBuzz);
lab.on('burn', () => sfx('burn'));
solder.on('sound', (k) => sfx(k));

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
  $$('#palette button[data-tool]').forEach((b) => b.classList.toggle('active', b.dataset.tool === t));
  renderHint();
  $('#dmm').classList.toggle('hidden', t !== 'meter' || app.mode !== 'lab');
  canvas.style.cursor = t === 'select' ? 'default' : 'crosshair';
});
$$('#palette button[data-tool]').forEach((b) => (b.onclick = () => { ensureAudio(); setTool(b.dataset.tool); }));
/** يضيف وحدة؛ داخل درس «ابنِ فكرتي» يأخذ الرقم المتوقع في الخطة عشان تطابق الأشباح */
/** يحوّل دائرة المختبر الفعلية إلى لوحة لحام (نفس القطع ونفس التوصيلات) */
app.solderMyProject = () => {
  const r = labToSolderProject(lab);
  if (r.error) return toast(r.error, 'warn');
  const i = PROJECTS.findIndex((p) => p.id === 'from-lab'); if (i >= 0) PROJECTS.splice(i, 1);
  PROJECTS.push(r.project);
  app.hideHome(); $('#code').classList.add('hidden'); setTimeout(onResize, 30); setMode('solder'); solder.loadProject('from-lab');
  toast(`لوحتك جاهزة: ${r.project.parts.length} قطعة · ${r.report.nets} توصيلة${r.report.headers ? ` · ${r.report.headers} هيدر للأردوينو والوحدات` : ''} — ركّب القطع ثم الحمها`, 'good');
  return r;
};
$('#btnToSolder').onclick = () => app.solderMyProject();
app.addModuleFor = (type) => {
  ensureAudio(); setTool('select');
  const s = guide.step; const want = s?.addModule === type && s.comp && !lab.components.some((x) => x.id === s.comp) ? s.comp : null;
  const c = lab.add(type, [], {}, want ? { id: want } : {});
  if (c) { lab.select(c.id); if (!guide.lesson) toast(`أضفت ${COMP_NAMES[c.type]} — وصّل أطرافه بالأسلاك`, 'info'); }
  return c;
};
$$('#palette button[data-mod]').forEach((b) => (b.onclick = () => app.addModuleFor(b.dataset.mod)));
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
    if (c.type === 'hcsr04') h += `<div class="row"><span>المسافة أمام الحساس</span><b>${c.props.distance} cm</b></div><input id="pDist" type="range" min="2" max="300" step="1" value="${c.props.distance}" />`;
    if (c.type === 'tmp36') h += `<div class="row"><span>حرارة الغرفة</span><b>${c.props.temp}°C</b></div><input id="pTemp" type="range" min="-10" max="60" step="1" value="${c.props.temp}" />`;
    if (c.type === 'pir') h += `<button class="wide holdbtn ${c.props.motion ? 'down' : ''}" id="pMotion">${c.props.motion ? '🚶 حركة الآن — اضغط للإيقاف' : '🚶 حرّك شخصاً أمام الحساس'}</button>`;
    if (c.type === 'servo') h += `<div class="row"><span>الزاوية</span><b>${c._st?.angle ?? '—'}°</b></div>`;
    if (['servo', 'hcsr04', 'lcd', 'tmp36', 'pir'].includes(c.type)) h += `<div class="note">${c.pins.map((p) => `<b>${p}</b> ${lab.components.some((w) => w.type === 'wire' && w.t.includes(c.id + ':' + p)) ? '✓' : '○'}`).join(' &nbsp; ')}</div>`;
    if (c.type === 'pot') h += `<div class="readings">${reading('جهد الطرف الأوسط', (lab.voltageAt(lab.netOf(c.t[1])) ?? 0).toFixed(2) + 'V')}${reading('التيار', formatI(st.i || 0))}${reading('القدرة', ((st.p || 0) * 1000).toFixed(1) + 'mW')}</div>`;
    else if (['servo', 'hcsr04', 'lcd', 'tmp36', 'pir'].includes(c.type)) h += `<div class="readings">${reading('الطاقة', lab.modPowered(c) ? '✓ موصولة' : '✗ غير موصولة')}${reading('التيار', formatI(st.i || 0))}</div>`;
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
  $('#pDist')?.addEventListener('input', (e) => { c.props.distance = +e.target.value; e.target.previousElementSibling.querySelector('b').textContent = c.props.distance + ' cm'; });
  $('#pTemp')?.addEventListener('input', (e) => { c.props.temp = +e.target.value; e.target.previousElementSibling.querySelector('b').textContent = c.props.temp + '°C'; lab.dirty = true; });
  $('#pMotion')?.addEventListener('click', () => { c.props.motion = !c.props.motion; lab.dirty = true; renderProps(c); });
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
    solder.setPointer(p.x, p.y); solder.cursor?.move(p.x, p.y, e.pointerType !== 'mouse'); solder.pointerDown(); return;
  }
  down = { ...p, t: performance.now(), id: e.pointerId, touch: e.pointerType !== 'mouse', button: e.button };
  if (e.button === 0 || e.pointerType !== 'mouse') {
    const b = lab.pressAt(p.x, p.y);
    if (b) { pressedBtn = b; controls.enabled = false; }
  }
});
canvas.addEventListener('pointermove', (e) => {
  const p = rel(e);
  if (app.mode === 'solder') { solder.setPointer(p.x, p.y); solder.cursor?.move(p.x, p.y, e.pointerType !== 'mouse'); return; }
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
canvas.addEventListener('pointerleave', (e) => { $('#tooltip').style.display = 'none'; if (app.mode === 'solder') { solder.pointerUp(); if (e.pointerType === 'mouse') { solder.pointer = null; solder.pointerLocal = null; } } });
canvas.addEventListener('contextmenu', (e) => e.preventDefault());

window.addEventListener('keydown', (e) => {
  if (e.target.closest?.('.cm-editor, textarea, input, select')) return;
  if (app.mode === 'solder') { solderUI.key(e, true); return; }
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); e.shiftKey ? lab.redo() : lab.undo(); return; }
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') { e.preventDefault(); lab.redo(); return; }
  if ((e.key === 'Delete' || e.key === 'Backspace') && lab.selected) { lab.remove(lab.selected); return; }
  if (e.key === 'Escape') { setTool('select'); lab.select(null); }
  const keys = { 1: 'select', 2: 'wire', 3: 'resistor', 4: 'led', 5: 'button', 6: 'buzzer', 7: 'pot', 8: 'ldr', 9: 'meter' };
  if (keys[e.key] && app.mode === 'lab' && !e.ctrlKey) setTool(keys[e.key]);
});
window.addEventListener('keyup', (e) => { if (app.mode === 'solder') solderUI.key(e, false); });

// ———————————————————————————— الكاميرا
const VIEWS = {
  overview: { p: [0, 70, 86], t: [0, 0, 8] },
  breadboard: { p: [0, 34, 36], t: [0, 0, 3] },
  battery: { p: [-24, 36, 50], t: [-22, 0, 12] },
  tray: { p: [0, 40, 66], t: [0, 0, 18] },
  dmm: { p: [30, 44, 62], t: [28, 0, 18] },
  arduino: { p: [ARD_POS.x + 2, 30, 27], t: [ARD_POS.x, 0, -1] },
  pi: { p: [PI_POS.x - 2, 30, 26], t: [PI_POS.x, 0, -4] },
  wiring: { p: [-17, 50, 48], t: [-17, 0, 0] },
  modules: { p: [0, 62, 34], t: [0, 0, -17] },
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
$('#btnSound').onclick = (e) => { setSound(!soundOn()); e.currentTarget.classList.toggle('on', soundOn()); e.currentTarget.textContent = soundOn() ? '🔊' : '🔇'; };
if (!soundOn()) { $('#btnSound').classList.remove('on'); $('#btnSound').textContent = '🔇'; }

// ———————————————————————————— محرر الكود
const editors = {};
const mkEditor = (el, lang, doc) => createEditor(el, { lang, doc, onRun: () => runActive(), onChange: () => saveSoon() }).view;
editors.ard = mkEditor($('#edArd'), 'cpp', store.get('ardCode', ARDUINO_EXAMPLES.blink.code));
editors.pi = mkEditor($('#edPi'), 'python', store.get('piCode', PI_EXAMPLES.blink.code));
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
app.runActive = () => { setCTab('ard'); return runActive(); };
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
  app.mode = m; if (m !== 'solder') solder.cursor?.hide(); renderer.shadowMap.needsUpdate = true; perf.wake = performance.now() + 1500;
  document.body.classList.toggle('mode-solder', m === 'solder');
  document.body.classList.toggle('mode-lab', m === 'lab');
  $$('.modes button').forEach((b) => b.classList.toggle('active', b.dataset.mode === m));
  $('#solderHud').classList.toggle('hidden', m !== 'solder');
  $('#shBelt').classList.toggle('hidden', m !== 'solder');
  $('#shLive').classList.toggle('hidden', m !== 'solder');
  $('#shInspect').classList.add('hidden');
  document.body.classList.toggle('wear-glasses', m === 'solder' && solder.glasses);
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
solderControls.target.set(0, solder.camera.position.y - 40, 0);
solder.scene.environment = envTex;
solder.scene.environmentIntensity = 0.7;
scene.environmentIntensity = 0.8;
solderControls.enableDamping = true;
solderControls.mouseButtons = { LEFT: null, MIDDLE: THREE.MOUSE.DOLLY, RIGHT: THREE.MOUSE.ROTATE };
solderControls.touches = { ONE: null, TWO: THREE.TOUCH.DOLLY_ROTATE };
solderControls.maxPolarAngle = Math.PI * 0.47; solderControls.minDistance = 3; solderControls.maxDistance = 420;
solderControls.enabled = false;
solder.controls = solderControls;
const solderUI = mountSolderUI({ solder, $, $$, esc, toast, askAI, ensureAudio, setBuzz });
const setFeed = solderUI.setFeed;
$('#shProjects').onclick = () => openProjects();
$('#projClose').onclick = () => $('#projModal').classList.add('hidden');
function openProjects() {
  $('#projList').innerHTML = PROJECTS.map((p) => `<button class="proj" data-p="${p.id}"><span class="pe">${p.emoji}</span><span class="tag lv-${p.level}">${p.level}</span><b>${esc(p.title)}</b><small>${esc(p.desc)}</small><small>🧩 ${p.parts.length} قطع • ${p.parts.reduce((a, q) => a + q.pads.length, 0)} نقطة لحام</small></button>`).join('');
  $$('#projList [data-p]').forEach((b) => (b.onclick = () => { $('#projModal').classList.add('hidden'); solder.loadProject(b.dataset.p); }));
  $('#projModal').classList.remove('hidden');
}
app.openProjects = openProjects;

// ———————————————————————————— الشاشة الرئيسية ومسار التعلّم
function celebrate() {
  const c = document.createElement('canvas'); c.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:90'; c.width = innerWidth; c.height = innerHeight; document.body.appendChild(c);
  const g = c.getContext('2d'); const cols = ['#f5a524', '#18181b', '#a1a1aa', '#16a34a', '#2563eb'];
  const P = Array.from({ length: 160 }, () => ({ x: innerWidth / 2, y: innerHeight / 3, vx: (Math.random() - 0.5) * 16, vy: -Math.random() * 13 - 3, c: cols[Math.floor(Math.random() * cols.length)], s: 6 + Math.random() * 7, r: Math.random() * 6 }));
  let f = 0; const step = () => { g.clearRect(0, 0, c.width, c.height); P.forEach((p) => { p.vy += 0.35; p.x += p.vx; p.y += p.vy; p.r += 0.15; g.save(); g.translate(p.x, p.y); g.rotate(p.r); g.fillStyle = p.c; g.fillRect(-p.s / 2, -p.s / 3, p.s, p.s * 0.66); g.restore(); }); if (++f < 140) requestAnimationFrame(step); else c.remove(); }; step();
}
app.celebrate = celebrate;
const guide = new Guide(app);
app.guide = guide;
initBuilder(app);
initCatalog(app);
function renderHome() {
  const prog = store.get('progress', {});
  const total = LESSONS.length, doneN = LESSONS.filter((l) => prog[l.id]).length;
  const stars = Object.values(prog).reduce((a, b) => a + b, 0);
  $('#homeStats').innerHTML = `<span>${doneN}/${total} درس</span><span>${stars} نجمة</span>`;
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
app.hideHome = () => { $('#home').classList.add('hidden'); renderer.shadowMap.needsUpdate = true; app.wake?.(1500); };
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
route(new RegExp(`^(${BOARD_IDS.join('|')})$`), (m) => { if (!app.boardsOpen || app.boardsPage?.def?.id !== m[1]) openBoards(m[1]); });
route(/^(boards|bpBench|bpLesson|bpQuiz|bpCompare)$/, (m) => { openBoards(null, m[1] === 'boards' ? null : m[1]); });
route(/^p=([\w-]+)$/, (m) => { decodeShare(m[1]).then((p) => openProject(p, true)).catch((e) => toast(e.message || 'تعذر فتح الرابط', 'warn')); });

// ———————————————————————————— حفظ وفتح ومشاركة المشاريع
const stamp = () => new Date().toLocaleDateString('ar-SA-u-nu-latn', { day: 'numeric', month: 'short' });
function labProject() {
  const d = JSON.parse(lab.snapshot());
  return newProject('lab', `مشروع مختبر — ${stamp()}`, { ...d, code: { arduino: editors.ard.state.doc.toString(), python: editors.pi.state.doc.toString() } });
}
app.currentProject = () => (app.boardsOpen && app.boardsPage ? app.boardsPage.project() : labProject());
async function openProject(p, fromLink) {
  if (p.kind === 'bench') { await openBoards(p.bench.board, 'bpBench'); app.boardsPage.loadProject(p); }
  else {
    if (app.boardsOpen) app.boardsPage.close();
    app.hideHome(); setMode('lab');
    lab.load({ components: p.lab.components, battery: p.lab.battery || { v: 9 }, light: p.lab.light ?? 0.6 });
    if (p.lab.code?.arduino) setCode('ard', p.lab.code.arduino);
    if (p.lab.code?.python) setCode('pi', p.lab.code.python);
  }
  toast(`📂 فُتح «${p.name}»${fromLink ? ' من الرابط' : ''}`, 'good');
  if (fromLink) setHash(p.kind === 'bench' ? p.bench.board : '');
}
app.shareLink = () => shareUrl(app.currentProject());
app.openProject = (p) => openProject(parseProject(p));
app.saveProject = () => { downloadProject(app.currentProject()); toast('💾 نزل ملف المشروع — تقدر تفتحه لاحقاً من «فتح»', 'good'); };
app.openProjectFile = () => pickProjectFile().then((p) => openProject(p)).catch((e) => { if (e instanceof ProjectError) toast(e.message, 'warn'); });
app.shareProject = async () => {
  const url = await shareUrl(app.currentProject());
  try { await navigator.clipboard.writeText(url); toast(url.length > 7000 ? '🔗 نُسخ الرابط — طويل لأن المشروع كبير، الأفضل تشاركين الملف' : '🔗 نُسخ رابط المشاركة — أي أحد يفتحه يشوف مشروعك ويقدر يعدّل نسخته', 'good'); }
  catch { prompt('انسخي الرابط:', url); }
};
$('#btnSaveP')?.addEventListener('click', app.saveProject);
$('#btnOpenP')?.addEventListener('click', app.openProjectFile);
$('#btnShareP')?.addEventListener('click', app.shareProject);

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
    let last = 0;
    await chatStream(chat.msgs.slice(0, -1).slice(-12).map(({ role, content }) => ({ role, content })), buildContext(), (t) => {
      reply.content += t;
      if (performance.now() - last > 60) { last = performance.now(); renderChat(); }
    });
    if (!reply.content) reply.content = 'ما وصلني رد — جرّب مرة ثانية.';
  } catch (e) {
    reply.content = `⚠️ ${e.message}`;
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
new ResizeObserver(() => { onResize(); renderer.shadowMap.needsUpdate = true; wake(); }).observe($('#stage'));
let lastT = performance.now(), elapsed = 0;
// ——— الرسم عند الحاجة: المشهد الثابت ما يُعاد رسمه، والظلال تُحدَّث فقط لما يتغير شي
const perf = { wake: performance.now(), frames: 0, slow: 0, acc: 0, n: 0, skipped: 0, pr: Math.min(window.devicePixelRatio, 2) };
const wake = (ms = 1200) => { perf.wake = Math.max(perf.wake, performance.now() + ms); };
app.wake = wake; app.perf = perf;
renderer.shadowMap.autoUpdate = false; renderer.shadowMap.needsUpdate = true;
const shadowsDirty = () => { renderer.shadowMap.needsUpdate = true; wake(); };
controls.addEventListener('change', () => wake(400));
for (const ev of ['pointermove', 'pointerdown', 'wheel', 'touchstart', 'keydown']) addEventListener(ev, () => wake(), { passive: true });
for (const ev of ['change', 'added', 'sim', 'select', 'press', 'tool', 'meter']) lab.on(ev, shadowsDirty);
const homeOpen = () => !$('#home').classList.contains('hidden');
/** دقة متكيفة: لو الإطارات بطيئة باستمرار ننزل دقة الرسم بدل ما يتجمد الموقع */
function adapt(ms) {
  perf.acc += ms; perf.n++;
  if (perf.n < 8 || perf.acc < 1500) return; // نقيّم كل ~1.5 ثانية من الرسم الفعلي
  const avg = perf.acc / perf.n; perf.acc = 0; perf.n = 0;
  const max = Math.min(window.devicePixelRatio, 2);
  let pr = perf.pr;
  if (avg > 34 && pr > 0.75) pr = Math.max(0.75, +(pr - 0.25).toFixed(2));
  else if (avg < 20 && pr < max) pr = Math.min(max, +(pr + 0.25).toFixed(2));
  if (pr !== perf.pr) { perf.pr = pr; renderer.setPixelRatio(pr); onResize(); }
}
function loop() {
  requestAnimationFrame(loop);
  const now = performance.now(); const raw = (now - lastT) / 1000; const dt = Math.min(0.05, raw); lastT = now;
  if (app.boardsOpen || document.hidden) return;
  elapsed += dt; const t = elapsed;
  if (tween) {
    tween.t = Math.min(1, tween.t + dt / 0.8); const k = 1 - Math.pow(1 - tween.t, 3);
    camera.position.lerpVectors(tween.p0, tween.p1, k); controls.target.lerpVectors(tween.t0, tween.t1, k);
    if (tween.t >= 1) tween = null;
    wake(300);
  }
  const t0 = performance.now();
  if (app.mode === 'lab') {
    controls.update(); lab.frame(dt, t);
    const busy = tween || app.arduinoRT.running || app.piRT.running || lab.isAnimating() || guide.lesson;
    if (homeOpen() || (!busy && now > perf.wake)) { perf.skipped++; return; } // المختبر مغطّى أو ساكن
    if (busy && ++perf.frames % 8 === 0) renderer.shadowMap.needsUpdate = true;
    renderer.render(scene, camera);
  } else {
    solderControls.update(); solder.update(Math.min(0.25, raw)); // الفيزياء بالزمن الحقيقي حتى لو الإطارات بطيئة
    renderer.shadowMap.needsUpdate = true;
    renderer.render(solder.scene, solder.camera);
  }
  adapt(Math.max(raw * 1000, performance.now() - t0));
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
if (!startRouter()) app.showHome();
if (innerWidth < 600) {
  camera.position.set(0, 130, 46); controls.target.set(0, 0, 10);
  Object.assign(VIEWS, { overview: { p: [0, 130, 46], t: [0, 0, 10] }, breadboard: { p: [0, 74, 30], t: [0, 0, 3] }, tray: { p: [0, 80, 50], t: [0, 0, 22] }, battery: { p: [-22, 80, 44], t: [-18, 0, 14] }, dmm: { p: [36, 88, 48], t: [34, 0, 22] }, arduino: { p: [ARD_POS.x + 6, 80, 26], t: [ARD_POS.x + 6, 0, 0] }, pi: { p: [PI_POS.x - 6, 80, 26], t: [PI_POS.x - 6, 0, -2] } });
  solder.camera.position.set(-2, 40, 46); solderControls.target.set(0, 12, 4);
}
