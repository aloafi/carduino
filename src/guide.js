// ومضة — مشغّل الدروس الموجّهة: المدرب يجهّز ← يوري ← المتدرب يطبّق ← تحقق تلقائي
import { LESSONS, newTracker, track } from './lessons.js';
import { COMP_NAMES } from './sim.js';
import { icon } from './core/icons';

const $ = (s) => document.querySelector(s);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const PART_ICON = { resistor: '〰️', led: '💡', button: '🔘', buzzer: '🔊', pot: '🎛️', ldr: '☀️', wire: '🧵' };
const COLOR_AR = { red: 'أحمر', green: 'أخضر', yellow: 'أصفر', blue: 'أزرق', white: 'أبيض' };

export function partLabel(p) {
  let s = COMP_NAMES[p.type].split(' (')[0];
  if (p.props?.ohms) s += ' ' + (p.props.ohms >= 1000 ? p.props.ohms / 1000 + 'kΩ' : p.props.ohms + 'Ω');
  if (p.props?.color) s += ' ' + COLOR_AR[p.props.color];
  return s;
}

export class Guide {
  constructor(app) {
    this.app = app;
    this.lesson = null;
    this.i = 0;
    this.progress = app.store.get('progress', {});
    this.lab = app.lab;
    this.lab.on('sim', (r) => { if (this.lesson) { track(this.tr, app, r); this.checkSoon(); } });
    this.lab.on('added', (c) => this.onAdded(c));
    app.solder.on('update', () => { if (this.lesson?.mode === 'solder') this.checkSoon(); });
    setInterval(() => this.lesson && this.check(), 500);
    $('#gShow').onclick = () => this.demo();
    $('#gHint').onclick = () => this.hint();
    $('#gAsk').onclick = () => { const s = this.step; app.askAI(`أنا في درس «${this.lesson.title}» الخطوة ${this.i + 1}: «${s.do}». شوف وضعي الحالي ووجّهني للخطوة بدون ما تحلها عني بالكامل.`); };
    $('#gExit').onclick = () => { if (confirm('تبغى تطلع من الدرس؟ (تقدر ترجع له من مسار التعلم)')) this.exit(); };
    $('#gMin').onclick = () => $('#coach').classList.toggle('mini');
    $('#gDo').onclick = () => this.doForMe();
  }
  get step() { return this.lesson?.steps[this.i]; }

  // ——————————————— شاشة البداية
  open(id) {
    const L = LESSONS.find((l) => l.id === id); if (!L) return;
    const m = $('#lessonIntro');
    const parts = L.parts.length ? L.parts.map((p) => `<li><span class="pi">${PART_ICON[p.type]}</span>${esc(partLabel(p))}<b>×${p.count}</b></li>`).join('') + '<li><span class="pi">🧵</span>أسلاك توصيل<b>∞</b></li>' : `<li><span class="pi">${L.mode === 'solder' ? '🔥' : '🔬'}</span>${L.mode === 'solder' ? (L.project ? 'لوحة PCB + كيس القطع + محطة لحام' : 'محطة لحام + قصدير + لوحة تدريب') : 'الدائرة جاهزة على الطاولة + الملتيميتر'}</li>`;
    m.querySelector('.li-body').innerHTML = `
      <div class="li-emoji">${L.emoji}</div>
      <div class="li-tags"><span class="tag lv-${L.level}">${L.level}</span><span class="tag">⏱ ${L.minutes} دقائق</span>${L.challenge ? '<span class="tag hot">🏆 تحدّي</span>' : ''}</div>
      <h2>${esc(L.title)}</h2><p class="li-goal">${esc(L.goal)}</p>
      <h4>🧺 ${L.parts.length ? 'القطع اللي بجهّزها لك في الصينية' : 'اللي بنستخدمه'}</h4><ul class="li-parts">${parts}</ul>
      <div class="li-how"><div><b>١</b>أوريك وين تروح القطعة (شبح أزرق)</div><div><b>٢</b>تقدر تطلب «وريني» وأركّبها قدامك</div><div><b>٣</b>أنت تطبّق بيدك وأنا أتحقق</div></div>`;
    m.classList.remove('hidden');
    $('#liStart').onclick = () => { m.classList.add('hidden'); this.begin(L); };
    $('#liCancel').onclick = () => m.classList.add('hidden');
  }

  // ——————————————— بدء الدرس
  async begin(L) {
    const app = this.app;
    app.arduinoRT.stop(); app.piRT.stop();
    app.hideHome();
    this.lesson = L; this.i = 0; this.tr = newTracker(); this.claimed = new Set();
    this.stats = { demos: 0, hints: 0, wrong: 0, t0: Date.now() };
    app.setMode(L.mode);
    if (L.mode === 'lab') {
      this.lab.setTool('select');
      this.lab.load(L.setup || { components: [] });
      this.lab.history = [];
      this.lab.setInventory(L.parts.length ? L.parts : []);
      this.lab.meter = { red: null, black: null };
      app.goView('tray');
    } else {
      app.solder.loadProject(L.project || 'practice'); app.solder.cleanCount = 0;
    }
    document.body.classList.add('in-lesson');
    $('#coach').classList.remove('hidden', 'mini');
    $('#coachTitle').textContent = `${L.emoji} ${L.title}`;
    this.say(L.custom ? 'القطع في الصينية 🧺 — اتبع الأشباح الزرقاء' : L.mode === 'lab' && L.parts.length ? 'جهّزت لك القطع في الصينية قدامك 🧺 — يلا نبدأ!' : 'جاهز؟ يلا نبدأ!', '', 'happy');
    await new Promise((r) => setTimeout(r, L.custom ? 900 : 1400));
    this.go(0);
  }
  go(i) {
    this.i = i; this.typed = false; this.warned = false; this.busy = false;
    const s = this.step, app = this.app;
    this.renderDots();
    this.say(s.say, s.do, 'talk', s.icon);
    $('#gShow').classList.toggle('hidden', !s.ghost || !!this.lesson.challenge);
    $('#gHint').classList.toggle('hidden', !s.hint);
    $('#gDo').classList.toggle('hidden', !this.lesson.custom);
    document.querySelectorAll('.hint-pulse').forEach((e) => e.classList.remove('hint-pulse'));
    if (s.addModule) document.querySelector(`#palette [data-mod="${s.addModule}"]`)?.classList.add('hint-pulse');
    if (s.run) document.querySelector('#btnRun')?.classList.add('hint-pulse');
    if (this.lesson.mode === 'lab') {
      this.lab.showGhost(this.lesson.challenge ? null : s.ghost);
      if (s.focus) app.goView(s.focus);
      if (s.ghost && s.ghost.type === 'wire') this.lab.setTool('wire');
      else if (s.ghost && s.ghost.type === 'mark') this.lab.setTool('meter');
      else if (s.ghost) { const idx = this.lab.traySpec().findIndex((x) => x.type === s.ghost.type && x.left > 0); if (idx >= 0) this.lab.chooseTray(idx); }
      else if (this.lab.tool !== 'meter' || i === 0) this.lab.setTool('select');
    } else app.solder.highlight(s.solderPad ?? -1);
    if (s.typeCode) this.typeCode(s.typeCode.tab, s.typeCode.code);
    this.check();
  }
  say(say, doText, mood, ic) {
    const c = $('#coach');
    c.dataset.mood = mood || 'talk';
    $('#coachSay').textContent = say;
    $('#coachSay').classList.toggle('hidden', !say);
    $('#coachDo').innerHTML = doText ? `<span class="cd-ic">${ic ? icon(ic) : '👉'}</span> ${esc(doText)}` : '';
    $('#coachDo').classList.toggle('hidden', !doText);
    c.classList.remove('pop'); void c.offsetWidth; c.classList.add('pop');
  }
  renderDots() {
    const n = this.lesson.steps.length;
    $('#coachDots').innerHTML = Array.from({ length: n }, (_, k) => `<i class="${k < this.i ? 'done' : k === this.i ? 'cur' : ''}"></i>`).join('') + `<small>${this.i + 1}/${n}</small>`;
  }
  ctx() { return { lab: this.lab, res: this.lab.result, app: this.app, track: this.tr, guide: this }; }
  checkSoon() { if (!this._t) this._t = setTimeout(() => { this._t = null; this.check(); }, 120); }
  check() {
    const s = this.step; if (!s || this.busy) return;
    if (this.lesson.mode === 'lab' && !this.lab.result) return;
    let ok = false;
    try { ok = !!s.check(this.ctx()); } catch (e) { console.warn(e); }
    if (!ok && s.wrongCode && !this.warned) { const m = s.wrongCode(this.ctx()); if (m) { this.warned = true; this.say('🤔 قريب…', m, 'think'); this.stats.wrong++; } }
    if (ok) this.complete();
  }
  complete() {
    this.busy = true;
    this.lab.clearGhosts();
    const s = this.step;
    if (s?.addModule) this.claimModule(s);
    const praise = ['ممتاز! 👏', 'أحسنت! ✨', 'بالضبط كذا 💯', 'رهيب! 🔥', 'كفو! 🌟', 'تمام التمام ✅'];
    const c = $('#coach'); c.dataset.mood = 'happy';
    $('#coachDo').innerHTML = `<span>✅</span> ${praise[Math.floor(Math.random() * praise.length)]}`;
    this.app.sfx('ding');
    this.renderDots();
    setTimeout(() => {
      if (!this.lesson) return;
      if (this.i + 1 < this.lesson.steps.length) this.go(this.i + 1);
      else this.finish();
    }, this.lesson.custom ? 850 : 1300);
  }
  onAdded(c) {
    const s = this.step;
    if (!this.lesson || !s?.ghost || this.lesson.challenge) return;
    setTimeout(() => {
      if (!this.lesson || this.step !== s) return;
      this.lab.ensureSim();
      let ok = false; try { ok = s.check(this.ctx()); } catch {}
      if (ok || c.type !== s.ghost.type) return;
      this.stats.wrong++;
      const L = (t) => this.lab.terminals.get(t).label.replace(/^أردوينو /, 'منفذ ').replace(/^راسبيري: /, '');
      const want = s.ghost.t.map(L).join(' ← ');
      let why = '';
      if (c.type === 'led') {
        const got = c.t.map(this.lab.netOf), w = s.ghost.t.map(this.lab.netOf);
        if (got[0] === w[1] && got[1] === w[0]) why = 'الـLED مقلوب! أول نقرة لازم تكون للساق الموجبة (+).';
      }
      if (!why && c.t.map(this.lab.netOf).some((n, k) => n === c.t.map(this.lab.netOf)[k === 0 ? 1 : 0])) why = 'الطرفين في نفس العمود — يعني القطعة مقصورة.';
      this.say('قريب! 🤏', `${why ? why + ' ' : ''}المكان المطلوب: ${want}. اضغط ↶ تراجع وجرّب مرة ثانية.`, 'think');
      this.app.toast(`${c.id} مو في مكانه — المطلوب: ${want}`, 'warn', { ask: true });
    }, 150);
  }
  async demo() {
    const s = this.step; if (!s?.ghost || this.demoing) return;
    this.demoing = true; this.stats.demos++;
    $('#gShow').disabled = true;
    this.say('شوف معي… 👀', 'راقب وين تروح القطعة، وبعدها دورك.', 'talk');
    if (s.ghost.type === 'mark') {
      this.lab.setTool('meter');
      this.lab.meter = { red: s.ghost.t[0], black: null }; this.lab.updateProbes();
      await new Promise((r) => setTimeout(r, 900));
      this.lab.meter.black = s.ghost.t[1]; this.lab.updateProbes();
      await new Promise((r) => setTimeout(r, 1800));
      this.lab.meter = { red: null, black: null }; this.lab.updateProbes();
    } else await this.lab.demo(s.ghost);
    this.demoing = false; $('#gShow').disabled = false;
    if (this.step === s) this.say('دورك الحين! 💪', s.do, 'talk');
  }
  hint() {
    const s = this.step; if (!s?.hint) return;
    this.stats.hints++;
    this.say('تلميح 💡', s.hint, 'think');
  }
  typeCode(tab, code) {
    const app = this.app;
    app.openCode(tab);
    const ed = app.editors[tab];
    ed.dispatch({ changes: { from: 0, to: ed.state.doc.length, insert: '' } });
    let i = 0; const t0 = performance.now();
    clearInterval(this.typer);
    this.typer = setInterval(() => {
      if (!this.lesson) return clearInterval(this.typer);
      const target = Math.min(code.length, Math.floor(((performance.now() - t0) / 1000) * 150));
      if (target <= i) return;
      const chunk = code.slice(i, target); i = target;
      ed.dispatch({ changes: { from: ed.state.doc.length, insert: chunk }, selection: { anchor: ed.state.doc.length + chunk.length }, scrollIntoView: true });
      if (i >= code.length) { clearInterval(this.typer); this.typed = true; const k = code.indexOf('__'); if (k >= 0) { ed.dispatch({ selection: { anchor: k, head: k + (code.startsWith('____', k) ? 4 : 2) }, scrollIntoView: true }); ed.focus(); } this.check(); }
    }, 30);
  }
  /** يربط الوحدة اللي أضافها المستخدم برقمها المتوقع في الخطة (لو اختلف الرقم نعدّل الأشباح التالية) */
  claimModule(s) {
    const got = [...this.lab.components].reverse().find((c) => c.type === s.addModule && !this.claimed.has(c.id));
    if (!got) return;
    this.claimed.add(got.id);
    if (!s.comp || got.id === s.comp) return;
    const from = s.comp + ':';
    for (const st of this.lesson.steps.slice(this.i + 1)) if (st.ghost?.t) st.ghost.t = st.ghost.t.map((t) => (t.startsWith(from) ? got.id + ':' + t.slice(from.length) : t));
  }
  /** «سوّها عني»: ينفّذ الخطة الحالية مباشرة */
  async doForMe() {
    const s = this.step, app = this.app; if (!s || this.busy || this.demoing) return;
    this.stats.demos++;
    if (s.addModule) { app.addModuleFor(s.addModule); return; }
    if (s.ghost) {
      const g = s.ghost; const lab = this.lab;
      const c = lab.add(g.type, [...g.t], { ...(g.props || {}) });
      if (c && lab.inventory) { const it = lab.inventory.find((x) => x.type === g.type && x.left > 0 && (g.type !== 'led' || x.props?.color === g.props?.color) && (g.type !== 'resistor' || x.props?.ohms === g.props?.ohms)); if (it) { c.inv = it.key; lab.syncInventory(); } }
      return;
    }
    if (s.typeCode) {
      clearInterval(this.typer);
      app.setCode(s.typeCode.tab, s.typeCode.code); app.openCode(s.typeCode.tab);
      this.typed = true; this.check(); return;
    }
    if (s.run) { await app.runActive(); }
  }
  finishCustom() {
    const L = this.lesson, st = this.stats;
    const mins = Math.max(1, Math.round((Date.now() - st.t0) / 60000));
    const m = $('#lessonDone');
    m.querySelector('.ld-body').innerHTML = `
      <div class="ld-emoji">${L.emoji}</div>
      <h2>«${esc(L.title)}» يشتغل!</h2>
      <div class="ld-tips">${(L.tips || []).slice(0, 3).map((t) => `<span>${icon('sparkles')} ${esc(t)}</span>`).join('')}</div>
      <div class="ld-stats"><div><b>${mins}</b><small>دقيقة</small></div><div><b>${L.steps.length}</b><small>خطوة</small></div><div><b>${st.demos}</b><small>مساعدة</small></div></div>`;
    $('#ldNext').classList.add('hidden');
    $('#ldLab').onclick = () => { m.classList.add('hidden'); this.cleanup(); };
    $('#ldHome').onclick = () => { m.classList.add('hidden'); this.cleanup(); this.app.showHome(); };
    m.classList.remove('hidden');
    this.app.celebrate();
    this.app.sfx('win');
  }
  finish() {
    if (this.lesson.custom) return this.finishCustom();
    const L = this.lesson, st = this.stats;
    let stars = 3; if (st.demos) stars--; if (st.hints > 1 || st.wrong > 2) stars--; stars = Math.max(1, stars);
    const prev = this.progress[L.id] || 0;
    this.progress[L.id] = Math.max(prev, stars);
    this.app.store.set('progress', this.progress);
    const mins = Math.max(1, Math.round((Date.now() - st.t0) / 60000));
    const next = LESSONS[LESSONS.findIndex((l) => l.id === L.id) + 1];
    const m = $('#lessonDone');
    m.querySelector('.ld-body').innerHTML = `
      <div class="ld-stars">${[1, 2, 3].map((k) => `<span class="${k <= stars ? 'on' : ''}" style="animation-delay:${k * 0.18}s">★</span>`).join('')}</div>
      <h2>أنجزت «${esc(L.title)}»!</h2><p>${esc(L.outro)}</p>
      <div class="ld-stats"><div><b>${mins}</b><small>دقيقة</small></div><div><b>${st.demos}</b><small>مرات «وريني»</small></div><div><b>${st.wrong}</b><small>محاولات خاطئة</small></div></div>`;
    $('#ldNext').classList.toggle('hidden', !next);
    $('#ldNext').onclick = () => { m.classList.add('hidden'); this.cleanup(); this.open(next.id); };
    $('#ldLab').onclick = () => { m.classList.add('hidden'); this.cleanup(); };
    $('#ldHome').onclick = () => { m.classList.add('hidden'); this.cleanup(); this.app.showHome(); };
    m.classList.remove('hidden');
    this.app.celebrate();
    this.app.sfx('win');
  }
  cleanup() {
    clearInterval(this.typer);
    this.lesson = null;
    document.querySelectorAll('.hint-pulse').forEach((e) => e.classList.remove('hint-pulse'));
    this.lab.clearGhosts();
    this.lab.setInventory(null);
    this.app.solder.highlight(-1);
    document.body.classList.remove('in-lesson');
    $('#coach').classList.add('hidden');
  }
  exit() { this.cleanup(); this.app.showHome(); }
}
