// ومضة — صفحة «مختبر اللوحات»: العارض، طاولة العمل، الدرس، الاختبار والتركيب، المقارنة
import { Vector3 } from 'three';
import { EditorView, basicSetup } from 'codemirror';
import { Compartment } from '@codemirror/state';
import { keymap } from '@codemirror/view';
import { cpp } from '@codemirror/lang-cpp';
import { python } from '@codemirror/lang-python';
import { oneDark } from '@codemirror/theme-one-dark';
import { BOARDS, BOARD, LESSON, COMPARE_COLS } from './defs.js';
import { BoardViewer } from './viewer.js';
import { Bench } from './bench.js';
import { MODULES, MODULE_ORDER } from './modules.js';
import { missionsFor, examplesFor, codeFor } from './missions.js';

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const ltr = (s) => `<bdi dir="ltr">${esc(s)}</bdi>`;
const LANG_NAME = { arduino: 'Arduino C++', micropython: 'MicroPython', microbit: 'MicroPython (micro:bit)', python: 'Python (gpiozero)' };

const HTML = `
<div class="bp-top">
  <button class="c-btn" id="bpBack">→ ومضة</button>
  <div class="bp-brand"><b>مختبر اللوحات</b><small>8 لوحات حقيقية: فكّها، ركّبها، وصّلها، وشغّلها</small></div>
  <nav class="bp-nav">
    <a href="#bpHero" data-s="bpHero">اللوحات</a><a href="#bpBench" data-s="bpBench">طاولة العمل</a><a href="#bpLesson" data-s="bpLesson">الدرس</a><a href="#bpQuiz" data-s="bpQuiz">الاختبار</a><a href="#bpCompare" data-s="bpCompare">قارن</a>
  </nav>
  <button class="c-btn pink" id="bpAI">✨ <span class="lbl">ومضة AI</span></button>
</div>
<div class="bp-scroll" id="bpScroll">
  <a class="skip" href="#bpLesson">تخطَّ إلى الدرس</a>
  <section id="bpHero" class="bp-sec">
    <div class="bp-chips" id="bpChips"></div>
    <div class="bp-hero-grid">
      <div class="bp-viewer" id="bpViewer">
        <canvas id="bpCanvas"></canvas>
        <div class="bp-labels" id="bpLabels"></div>
        <div class="bp-vtools">
          <div class="seg" id="bpViews"><button data-v="34" class="on">¾</button><button data-v="top">فوق</button><button data-v="bottom">تحت</button><button data-v="front">أمام</button></div>
          <button class="tgl" id="bpRotate">⟳ تدوير</button>
          <button class="tgl" id="bpLabelsBtn">🏷️ التسميات</button>
        </div>
        <div class="bp-vactions">
          <button class="c-btn yellow" id="bpFind">🔎 وين القطعة؟</button>
          <button class="c-btn mint" id="bpAsm">🔧 ركّبها بنفسك</button>
        </div>
        <div class="zoom-hint">للتكبير: <b>Ctrl</b> + عجلة الماوس، أو اقرص بإصبعين</div>
        <div class="bp-info hidden" id="bpInfo"></div>
        <div class="bp-panel hidden" id="bpQuizPanel"></div>
        <div class="bp-panel hidden" id="bpAsmPanel"></div>
      </div>
      <aside class="bp-hero-side" id="bpHeroSide"></aside>
    </div>
  </section>

  <section id="bpBench" class="bp-sec">
    <div class="sec-h"><span class="num">01</span><div><h2>طاولة العمل</h2><p>حط اللوحة، أضف حساسات ومحركات وشاشات، ومد أسلاك جمبر من منفذ لمنفذ. اضغط تشغيل — الطاولة تفحص التوصيلات قبل ما توصل الكهرباء.</p></div></div>
    <div class="bench-shell" id="benchShell">
      <div class="bench-bar">
        <div class="seg" id="bMode"><button data-m="mission" class="on">🎯 مهمات موجّهة</button><button data-m="free">🛠️ بناء حر</button></div>
        <select id="bMission" class="c-sel"></select>
        <span class="sp"></span>
        <button class="c-btn" id="bCheck">🔍 افحص التوصيلات</button>
        <button class="c-btn mint" id="bRun">▶ تشغيل</button>
        <button class="c-btn" id="bClear" title="مسح الطاولة">🗑️</button>
        <button class="c-btn" id="bFull" title="ملء الشاشة">⛶</button>
      </div>
      <div class="bench-pal hidden" id="bPal"></div>
      <div class="bench-main">
        <div class="bench-view" id="benchView"><canvas id="benchCanvas"></canvas><div class="bench-status" id="bStatus">⏻ الكهرباء مفصولة</div><div class="bench-hint">انقر منفذ ثم منفذ ثاني = سلك • اسحب الوحدة لتحريكها • Delete للحذف</div></div>
        <div class="bench-side">
          <div class="tabs" id="bTabs"><button data-t="mission" class="on">🎯 المهمة</button><button data-t="ctl">🎛️ التحكم</button><button data-t="serial">📟 الشاشة</button><button data-t="code">💻 الكود</button></div>
          <div class="tab" id="tMission"></div>
          <div class="tab hidden" id="tCtl"></div>
          <div class="tab hidden" id="tSerial"><div class="ser-bar"><span id="serTitle">الشاشة التسلسلية</span><button class="mini" id="serClear">مسح</button></div><pre id="serOut" class="ser-out"></pre></div>
          <div class="tab hidden" id="tCode"><div class="code-bar"><span id="codeLang"></span><select id="codeEx" class="c-sel"></select></div><div id="bEditor" class="b-editor"></div><div class="code-err hidden" id="codeErr"></div></div>
        </div>
      </div>
    </div>
  </section>

  <section id="bpLesson" class="bp-sec">
    <div class="sec-h"><span class="num">02</span><div><h2 id="lsTitle">تعرّف على اللوحة</h2><p>انقر على أي قطعة بالأصفر حتى تشوفها على المجسّم.</p></div></div>
    <div id="lsBody" class="ls-body"></div>
  </section>

  <section id="bpQuiz" class="bp-sec">
    <div class="sec-h"><span class="num">03</span><div><h2>الاختبار والتركيب</h2><p>اختبر نفسك: تعرف أماكن القطع؟ وتقدر تركّب اللوحة من الصفر؟</p></div></div>
    <div class="qa-cards">
      <div class="qa-card"><span class="qa-emoji">🔎</span><h3>وين القطعة؟</h3><p>دقيقة واحدة: يسألك عن قطعة وأنت تنقر عليها في المجسّم. تقدر تطلب تلميح أو تتخطى وتشوف الجواب — بس النقاط فقط للإجابة الصحيحة من أول محاولة بدون تلميح.</p><div class="qa-best" id="qbFind"></div><button class="c-btn yellow big" id="qaFind">ابدأ الاختبار</button></div>
      <div class="qa-card"><span class="qa-emoji">🔧</span><h3>ركّبها بنفسك</h3><p>بضع دقائق: نفكّ اللوحة ونحط قطعها في صينية. ركّب كل شريحة ومنفذ وهيدر وزر على بصمته الصحيحة وبالاتجاه الصحيح، ثم الحمها.</p><div class="qa-best" id="qbAsm"></div><button class="c-btn mint big" id="qaAsm">ابدأ التركيب</button></div>
    </div>
  </section>

  <section id="bpCompare" class="bp-sec">
    <div class="sec-h"><span class="num">04</span><div><h2>قارن اللوحات</h2><p>كل المواصفات اللي تهمك وقت تختار. انقر على أي صف حتى تحمّل اللوحة على الطاولة وفي الدرس.</p></div></div>
    <div class="cmp-warn">⚠️ <b>المنطق (Logic)</b> = جهد إشارات المنافذ. <b>لا تدخل 5V أبداً على لوحة 3.3V</b> — تحتاج مقسّم جهد أو محوّل مستويات.</div>
    <div class="cmp-wrap"><table class="cmp" id="cmpTable"></table></div>
    <p class="cmp-note">الأسعار تقريبية حسب أسعار السوق الشائعة وتتغيّر. «المنطق» = جهد الإشارة على منافذ الإدخال والإخراج.</p>
  </section>
  <footer class="bp-foot">النماذج مبنية بالكود داخل المتصفح (شكل اللوحة، المسارات، الطباعة والعلامات) بدون صور — مع قطع من مكتبة KiCad 3D ‏(CC‑BY‑SA 4.0). مبني بـ three.js و WebGL. <a href="#bpHero">↑ للأعلى</a></footer>
</div>
<div class="modal hidden" id="bCheckModal"><div class="modal-card wide-card"><h3 id="bcTitle">الفحص قبل التشغيل</h3><ul class="check-list" id="bcList"></ul><div class="modal-btns" id="bcBtns"></div></div></div>
<div class="modal hidden" id="bpResult"><div class="modal-card done"><svg class="done-mascot"><use href="#mascot"/></svg><div id="bpResBody"></div><div class="modal-btns"><button class="c-btn mint big" id="bpResOk">تمام</button></div></div></div>
`;

export class BoardsPage {
  constructor(app) {
    this.app = app;
    const el = (this.el = document.createElement('div'));
    el.id = 'boardsPage'; el.className = 'hidden';
    el.innerHTML = HTML;
    document.getElementById('app').appendChild(el);
    this.$ = (s) => el.querySelector(s);
    this.$$ = (s) => [...el.querySelectorAll(s)];
    this.audio = this.makeAudio();
    this.viewer = new BoardViewer(this.$('#bpCanvas'), this.$('#bpLabels'), this.$('#bpViewer'));
    this.bench = new Bench(this.$('#benchCanvas'), this.$('#benchView'), {
      toast: (m, l) => app.toast(m, l), sfx: (k) => this.sfx(k), buzz: (b) => this.setBuzz(b),
      onSerial: (t) => this.serial(t), onError: (e) => this.showErr(e), onState: (r, fin) => this.onRunState(r, fin),
      onLoading: (m) => { this.$('#bStatus').textContent = m ? '⏳ ' + m : this.bench.powered ? '⚡ الكهرباء موصولة' : '⏻ الكهرباء مفصولة'; },
    });
    this.mode = 'mission'; this.ctx = { potSpan: 0, potMin: 1, potMax: 0 };
    this.bindViewer(); this.bindBench(); this.bindNav(); this.makeEditor();
    this.renderCompare();
    this.$('#qaFind').onclick = () => { this.scrollTo('bpHero'); setTimeout(() => this.startQuiz(), 350); };
    this.$('#qaAsm').onclick = () => { this.scrollTo('bpHero'); setTimeout(() => this.startAsm(), 350); };
    this.$('#bpResOk').onclick = () => this.$('#bpResult').classList.add('hidden');
    setInterval(() => this.tick(), 250);
  }

  // ———————————————————————————— الفتح والإغلاق
  open(id, section) {
    this.el.classList.remove('hidden'); document.body.classList.add('boards-open'); this.app.boardsOpen = true;
    const def = BOARD[id] || this.def || BOARD.uno;
    if (this.def !== def) this.setBoard(def.id);
    if (section) setTimeout(() => this.scrollTo(section), 60);
    setTimeout(() => { this.viewer.resize(); this.bench.resize(); }, 30);
  }
  close() {
    this.el.classList.add('hidden'); document.body.classList.remove('boards-open'); this.app.boardsOpen = false;
    this.bench.stop(); this.endQuiz(true); this.viewer.exitAssembly(true); this.setBuzz(null);
    history.replaceState(null, '', location.pathname + location.search);
  }
  scrollTo(id) { const s = this.$('#' + id); if (s) this.$('#bpScroll').scrollTo({ top: s.offsetTop - 64, behavior: 'smooth' }); }
  bindNav() {
    this.$('#bpBack').onclick = () => { this.close(); this.app.showHome?.(); };
    this.$$('.bp-nav a, .bp-foot a, .skip').forEach((a) => (a.onclick = (e) => { e.preventDefault(); this.scrollTo(a.getAttribute('href').slice(1)); }));
    this.$('#bpAI').onclick = () => this.app.openAI?.();
  }

  setBoard(id) {
    const def = BOARD[id]; if (!def) return;
    this.endQuiz(true);
    this.def = def;
    history.replaceState(null, '', '#' + id);
    this.$('#bpChips').innerHTML = BOARDS.map((b) => `<button class="bchip ${b.id === id ? 'on' : ''}" data-b="${b.id}"><span>${b.emoji}</span><b>${esc(b.ar)}</b><small>${b.logic}V</small></button>`).join('');
    this.$$('#bpChips [data-b]').forEach((b) => (b.onclick = () => this.setBoard(b.dataset.b)));
    this.$('#bpViewer').classList.add('loading');
    requestAnimationFrame(() => {
      this.viewer.setBoard(def);
      this.$('#bpViewer').classList.remove('loading');
      this.bench.setBoard(def);
      this.afterBench();
    });
    this.renderHeroSide(); this.renderLesson();
    this.$('#bpInfo').classList.add('hidden');
    this.$$('#cmpTable tr[data-b]').forEach((r) => r.classList.toggle('on', r.dataset.b === id));
    this.renderBest();
  }
  afterBench() {
    const def = this.def;
    this.setLang(def.lang);
    this.$('#codeLang').textContent = LANG_NAME[def.lang];
    this.$('#codeEx').innerHTML = `<option value="">📚 أمثلة…</option>` + examplesFor(def).map((e) => `<option value="${e.key}">${esc(e.name)}</option>`).join('');
    this.missions = missionsFor(def);
    this.$('#bMission').innerHTML = this.missions.map((m, i) => `<option value="${i}">${m.emoji} المهمة ${i + 1}: ${esc(m.title)}</option>`).join('');
    const saved = this.app.store.get('bench:' + def.id, null);
    if (this.mode === 'free') { if (saved) this.bench.load(saved.layout); this.setCode(saved?.code || codeFor(def, 'blink')); this.renderFree(); }
    else this.startMission(0);
    this.$('#serTitle').textContent = def.lang === 'arduino' ? 'الشاشة التسلسلية (Serial Monitor)' : 'مخرجات بايثون (REPL)';
  }
  renderHeroSide() {
    const d = this.def; const s = d.specs;
    this.$('#bpHeroSide').innerHTML = `<div class="hs-card"><div class="hs-top"><span class="hs-emoji">${d.emoji}</span><div><h1>${esc(d.ar)}</h1><small>${ltr(d.name)}</small></div><span class="logic-badge l${d.logic === 5 ? 5 : 3}">${d.logic}V</span></div>
      <p>${esc(d.tagline)}</p>
      <dl class="hs-specs"><dt>المعالج</dt><dd>${ltr(s.mcu)}</dd><dt>السرعة</dt><dd>${ltr(s.clock)}</dd><dt>الذاكرة</dt><dd>${ltr(s.flash)} • ${ltr(s.ram)}</dd><dt>المنافذ</dt><dd>${esc(s.digital)} رقمي • ${esc(s.analog)} تناظري</dd><dt>اللاسلكي</dt><dd>${esc(s.wireless)}</dd><dt>البرمجة</dt><dd>${esc(s.lang)}</dd><dt>الطاقة</dt><dd>${esc(s.vin)}</dd><dt>المقاس</dt><dd>${ltr(s.size)}</dd></dl>
      <div class="hs-btns"><button class="c-btn" data-go="bpLesson">📖 الدرس</button><button class="c-btn mint" data-go="bpBench">🔌 جرّبها على الطاولة</button></div></div>`;
    this.$$('#bpHeroSide [data-go]').forEach((b) => (b.onclick = () => this.scrollTo(b.dataset.go)));
  }

  // ———————————————————————————— العارض
  bindViewer() {
    const v = this.viewer;
    this.$$('#bpViews button').forEach((b) => (b.onclick = () => { this.$$('#bpViews button').forEach((x) => x.classList.toggle('on', x === b)); v.view(b.dataset.v); }));
    this.$('#bpRotate').onclick = (e) => { const on = !v.controls.autoRotate; v.setRotate(on); e.currentTarget.classList.toggle('on', on); };
    this.$('#bpLabelsBtn').onclick = (e) => { if (this.quiz) return; const on = !v.showLabels; v.setLabels(on); e.currentTarget.classList.toggle('on', on); };
    this.$('#bpFind').onclick = () => (this.quiz ? this.endQuiz() : this.startQuiz());
    this.$('#bpAsm').onclick = () => (v.mode === 'assemble' ? this.endAsm() : this.startAsm());
    v.on('pick', (id, fromLabel) => {
      if (this.quiz) return this.quizPick(id);
      if (!id) { v.highlight(null); this.$('#bpInfo').classList.add('hidden'); return; }
      this.showPart(id, fromLabel);
    });
    v.on('sfx', (k) => this.sfx(k));
    v.on('asm', (st) => this.renderAsm(st));
    v.on('asmMsg', (m, l) => { const b = this.$('#asmMsg'); if (b) { b.textContent = m; b.className = 'asm-msg ' + (l || ''); } });
    v.on('asmDone', (st) => this.asmDone(st));
    window.addEventListener('keydown', (e) => { if (!this.app.boardsOpen) return; if ((e.key === 'r' || e.key === 'R' || e.key === 'ر') && v.mode === 'assemble') v.rotateSelected(); });
  }
  showPart(id, focus) {
    const e = this.viewer.board.parts.get(id); if (!e) return;
    this.viewer.highlight(id);
    if (focus) this.viewer.focus(id);
    const info = this.$('#bpInfo');
    info.innerHTML = `<button class="x" aria-label="إغلاق">✕</button><b>${esc(e.def.name)}</b>${e.side === 'bottom' ? '<span class="side-tag">تحت اللوحة</span>' : ''}<p>${esc(e.def.desc || '')}</p><button class="mini" id="infoAsk">✨ اشرح لي أكثر</button>`;
    info.classList.remove('hidden');
    info.querySelector('.x').onclick = () => { info.classList.add('hidden'); this.viewer.highlight(null); };
    info.querySelector('#infoAsk').onclick = () => this.app.askAI(`في لوحة ${this.def.name}: وش وظيفة «${e.def.name}» بالتفصيل؟ وليش موجودة في هذا المكان؟ وش يصير لو تلفت؟`);
  }

  // —— الاختبار: وين القطعة؟
  startQuiz() {
    const v = this.viewer; if (v.mode === 'assemble') this.endAsm(true);
    const pool = [...v.board.parts.values()].filter((e) => e.def.name && e.def.kind !== 'none' || e.def.id === 'antenna');
    const qs = pool.sort(() => Math.random() - 0.5).slice(0, Math.min(8, pool.length)).map((e) => ({ id: e.def.id, e, tries: 0, hint: false, done: false, ok: false }));
    this.quiz = { qs, i: 0, score: 0, end: performance.now() + 60000, start: performance.now() };
    v.setLabels(false); this.$('#bpLabelsBtn').classList.remove('on'); v.setRotate(false); this.$('#bpRotate').classList.remove('on');
    this.$('#bpFind').textContent = '⏹ إنهاء الاختبار';
    this.$('#bpInfo').classList.add('hidden');
    v.view('34');
    this.renderQuiz();
  }
  renderQuiz(flash) {
    const q = this.quiz; const p = this.$('#bpQuizPanel'); if (!q) { p.classList.add('hidden'); return; }
    const cur = q.qs[q.i]; const left = Math.max(0, Math.ceil((q.end - performance.now()) / 1000));
    p.classList.remove('hidden');
    p.innerHTML = `<div class="qz-top"><span class="qz-time ${left <= 10 ? 'low' : ''}">⏱️ ${left}ث</span><span class="qz-dots">${q.qs.map((x, i) => `<i class="${x.done ? (x.ok ? 'ok' : 'bad') : i === q.i ? 'cur' : ''}"></i>`).join('')}</span><span class="qz-score">⭐ ${q.score}</span></div>
      <div class="qz-q">وين <b>«${esc(cur.e.def.name)}»</b>؟ ${cur.e.side === 'bottom' ? '<small>(تحت اللوحة — قلّبها)</small>' : ''}</div>
      ${flash ? `<div class="qz-flash ${flash.cls}">${flash.msg}</div>` : ''}
      ${cur.hint ? `<div class="qz-hint">💡 ${esc(cur.e.def.desc || '')}</div>` : ''}
      <div class="qz-btns"><button class="mini" id="qzHint" ${cur.hint ? 'disabled' : ''}>💡 تلميح</button><button class="mini" id="qzSkip">⏭️ تخطَّ وأرني</button></div>`;
    p.querySelector('#qzHint').onclick = () => { cur.hint = true; this.viewer.view(cur.e.side === 'bottom' ? 'bottom' : '34'); setTimeout(() => this.viewer.focus(cur.id), 300); this.renderQuiz(); };
    p.querySelector('#qzSkip').onclick = () => { cur.done = true; cur.ok = false; this.viewer.highlight(cur.id, 0xffd23f); this.viewer.focus(cur.id); this.renderQuiz({ cls: 'info', msg: `هذي «${esc(cur.e.def.name)}» 👆` }); setTimeout(() => this.nextQ(), 1600); };
  }
  quizPick(id) {
    const q = this.quiz; const cur = q.qs[q.i]; if (!cur || cur.done || this._qLock) return;
    if (!id) return;
    cur.tries++;
    if (id === cur.id || (this.viewer.board.parts.get(id)?.def.name === cur.e.def.name)) {
      cur.done = true; cur.ok = true;
      const pts = cur.tries === 1 && !cur.hint;
      if (pts) q.score++;
      this.viewer.highlight(id, 0x3ddc97); this.sfx('ding');
      this.renderQuiz({ cls: 'good', msg: pts ? '✅ صح! +1' : '✅ صح — بدون نقطة (مو من أول مرة أو مع تلميح)' });
      this._qLock = true; setTimeout(() => { this._qLock = false; this.nextQ(); }, 900);
    } else {
      const e = this.viewer.board.parts.get(id);
      this.viewer.highlight(id, 0xff5d5d); this.sfx('err');
      this.renderQuiz({ cls: 'bad', msg: `✗ هذي «${esc(e?.def.name || 'قطعة ثانية')}» — حاول مرة ثانية` });
      setTimeout(() => { if (this.viewer.hlId === id) this.viewer.highlight(null); }, 900);
    }
  }
  nextQ() {
    const q = this.quiz; if (!q) return;
    this.viewer.highlight(null);
    q.i++;
    if (q.i >= q.qs.length) return this.endQuiz();
    this.renderQuiz();
  }
  endQuiz(silent) {
    const q = this.quiz; if (!q) return;
    this.quiz = null; this.$('#bpQuizPanel').classList.add('hidden'); this.$('#bpFind').textContent = '🔎 وين القطعة؟'; this.viewer.highlight(null);
    if (silent) return;
    const total = q.qs.length; const t = Math.round((performance.now() - q.start) / 1000);
    const key = 'quiz:' + this.def.id; const best = this.app.store.get(key, 0); if (q.score > best) this.app.store.set(key, q.score);
    const stars = q.score >= total * 0.85 ? 3 : q.score >= total * 0.5 ? 2 : q.score > 0 ? 1 : 0;
    if (stars >= 2) this.app.celebrate?.();
    this.result(`<h2>${stars === 3 ? 'خبير! 🏆' : stars === 2 ? 'ممتاز 👏' : 'بداية حلوة 💪'}</h2><div class="stars">${[1, 2, 3].map((k) => `<i class="${k <= stars ? 'on' : ''}">★</i>`).join('')}</div><p>عرفت <b>${q.score}</b> من <b>${total}</b> قطع من أول محاولة في ${t} ثانية على ${esc(this.def.ar)}.</p><p class="muted">أفضل نتيجة: ${Math.max(best, q.score)}/${total}</p>`);
    this.renderBest();
  }
  // —— التركيب
  startAsm() {
    this.endQuiz(true);
    this.$('#bpInfo').classList.add('hidden');
    this.viewer.setLabels(false); this.$('#bpLabelsBtn').classList.remove('on'); this.viewer.setRotate(false); this.$('#bpRotate').classList.remove('on');
    this.viewer.startAssembly();
    this.$('#bpAsm').textContent = '⏹ إنهاء التركيب';
  }
  renderAsm(st) {
    const p = this.$('#bpAsmPanel'); if (!st) { p.classList.add('hidden'); return; }
    p.classList.remove('hidden');
    const keep = this.$('#asmMsg')?.outerHTML;
    p.innerHTML = `<div class="qz-top"><span>🔧 التركيب</span><span class="qz-score">✅ ${st.done}/${st.total} • ✗ ${st.mistakes}</span></div>
      <div class="asm-bar"><i style="width:${(st.done / st.total) * 100}%"></i><b style="width:${((st.placed - st.done) / st.total) * 100}%"></b></div>
      <div class="asm-sel">${st.sel ? `بيدك: <b>${esc(st.sel.name)}</b>${st.sel.pol ? ' <small>(قطبية — انتبه للاتجاه)</small>' : ''}` : 'اختر قطعة من الصينية الزرقاء 👇'}</div>
      ${keep || '<div class="asm-msg" id="asmMsg">انقر قطعة من الصينية، ثم انقر بصمتها على اللوحة.</div>'}
      <div class="qz-btns"><button class="mini" id="asmRot" ${st.sel ? '' : 'disabled'}>↻ تدوير (R)</button><button class="mini" id="asmHint">💡 وين مكانها؟</button>${st.needSolder.length ? `<button class="mini hot" id="asmSolder">🔥 الحم المركّب (${st.needSolder.length})</button>` : ''}</div>`;
    p.querySelector('#asmRot').onclick = () => this.viewer.rotateSelected();
    p.querySelector('#asmHint').onclick = () => this.viewer.hintAssembly();
    p.querySelector('#asmSolder')?.addEventListener('click', () => this.viewer.solderAll());
  }
  endAsm(silent) { this.viewer.exitAssembly(silent); this.$('#bpAsmPanel').classList.add('hidden'); this.$('#bpAsm').textContent = '🔧 ركّبها بنفسك'; }
  asmDone(st) {
    this.$('#bpAsmPanel').classList.add('hidden'); this.$('#bpAsm').textContent = '🔧 ركّبها بنفسك';
    const t = Math.round(st.time); const stars = st.mistakes === 0 ? 3 : st.mistakes <= 3 ? 2 : 1;
    const key = 'asm:' + this.def.id; const best = this.app.store.get(key, null); if (!best || t < best.t || stars > best.stars) this.app.store.set(key, { t, stars });
    this.app.celebrate?.(); this.sfx('win');
    this.result(`<h2>اللوحة اشتغلت! ⚡</h2><div class="stars">${[1, 2, 3].map((k) => `<i class="${k <= stars ? 'on' : ''}">★</i>`).join('')}</div><p>ركّبت ${st.total} قطعة ولحمتها في ${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')} مع ${st.mistakes} ${st.mistakes === 1 ? 'خطأ' : 'أخطاء'}.</p><p class="muted">شوف ضوء الطاقة — اشتغل 💡</p>`);
    this.renderBest();
  }
  renderBest() {
    if (!this.def) return;
    const q = this.app.store.get('quiz:' + this.def.id, null), a = this.app.store.get('asm:' + this.def.id, null);
    this.$('#qbFind').textContent = q != null ? `أفضل نتيجة لك على ${this.def.ar}: ${q} ⭐` : `لوحة الاختبار: ${this.def.ar}`;
    this.$('#qbAsm').textContent = a ? `أفضل وقت: ${Math.floor(a.t / 60)}:${String(a.t % 60).padStart(2, '0')} • ${'★'.repeat(a.stars)}` : `لوحة التركيب: ${this.def.ar}`;
  }
  result(html) { this.$('#bpResBody').innerHTML = html; this.$('#bpResult').classList.remove('hidden'); }

  // ———————————————————————————— الدرس
  renderLesson() {
    const d = this.def, L = LESSON[d.id];
    this.$('#lsTitle').textContent = `تعرّف على ${d.ar}`;
    const chip = (id) => { const e = this.viewer.board?.parts.get(id) || { def: d.parts.find((p) => p.id === id) }; return e.def ? `<button class="pchip" data-p="${id}">${esc(e.def.name)}</button>` : ''; };
    this.$('#lsBody').innerHTML = `<div class="ls-intro"><p>${esc(L.intro)}</p></div>
      <div class="ls-grid">${L.sections.map((s) => `<article class="ls-card"><h3>${esc(s.h)}</h3><p>${esc(s.p)}</p><div class="pchips">${s.parts.map(chip).join('')}</div></article>`).join('')}</div>
      <div class="ls-two"><article class="ls-card warn"><h3>⚠️ أخطاء شائعة</h3><ul>${L.pitfalls.map((x) => `<li>${esc(x)}</li>`).join('')}</ul></article>
      <article class="ls-card good"><h3>🎯 تناسب</h3><ul>${L.best.map((x) => `<li>${esc(x)}</li>`).join('')}</ul><button class="c-btn mint" id="lsTry">🔌 جرّب ${esc(d.ar)} على الطاولة</button></article></div>
      <article class="ls-card pins"><h3>📍 خريطة المنافذ</h3><div class="pinmap">${this.pinMap()}</div></article>`;
    this.$$('#lsBody [data-p]').forEach((b) => (b.onclick = () => { this.scrollTo('bpHero'); setTimeout(() => { const e = this.viewer.board.parts.get(b.dataset.p); if (e?.side === 'bottom') this.viewer.view('bottom'); this.showPart(b.dataset.p, true); }, 400); }));
    this.$('#lsTry').onclick = () => this.scrollTo('bpBench');
  }
  pinMap() {
    const out = [];
    for (const h of this.def.headers) for (const p of h.pins) {
      const name = p.name; const k = /^(GND|AGND)$/.test(name) ? 'gnd' : /^(5V|3V3|3V|VIN|Vin|VBUS|VSYS|IOREF)$/.test(name) ? 'pwr' : /^(A\d|ADC)|GP2[678]/.test(name) || (this.def.id === 'esp32' && /D3[2-9]|VP|VN/.test(name)) ? 'adc' : 'gpio';
      out.push(`<span class="pm ${k}" title="${esc(name)}">${ltr(name)}</span>`);
    }
    const uniq = [...new Set(out)];
    return uniq.join('') + `<div class="pm-legend"><span class="pm pwr">طاقة</span><span class="pm gnd">أرضي</span><span class="pm adc">تناظري</span><span class="pm gpio">رقمي</span></div>`;
  }

  // ———————————————————————————— المقارنة
  renderCompare() {
    this.$('#cmpTable').innerHTML = `<thead><tr><th>اللوحة</th>${COMPARE_COLS.map(([, n]) => `<th>${n}</th>`).join('')}</tr></thead><tbody>${BOARDS.map((b) => `<tr data-b="${b.id}"><th><span>${b.emoji}</span> ${esc(b.ar)}<small>${ltr(b.name)}</small></th>${COMPARE_COLS.map(([k]) => `<td class="${k === 'logicV' ? (b.logic === 5 ? 'l5' : 'l3') : ''}">${k === 'logicV' || k === 'clock' || k === 'flash' || k === 'ram' ? ltr(b.specs[k]) : esc(b.specs[k])}</td>`).join('')}</tr>`).join('')}</tbody>`;
    this.$$('#cmpTable tr[data-b]').forEach((r) => (r.onclick = () => { this.setBoard(r.dataset.b); this.scrollTo('bpBench'); }));
  }

  // ———————————————————————————— طاولة العمل
  bindBench() {
    const B = this.bench;
    this.$$('#bMode button').forEach((b) => (b.onclick = () => this.setMode(b.dataset.m)));
    this.$('#bMission').onchange = (e) => this.startMission(+e.target.value);
    this.$('#bCheck').onclick = () => this.check(true);
    this.$('#bRun').onclick = () => (B.powered ? this.stopRun() : this.run());
    this.$('#bClear').onclick = () => { if (!confirm('تمسح كل الوحدات والأسلاك من الطاولة؟')) return; B.clearAll(); if (this.mode === 'mission') this.startMission(this.mi || 0); };
    this.$('#bFull').onclick = () => this.toggleFull();
    this.$$('#bTabs button').forEach((b) => (b.onclick = () => this.tab(b.dataset.t)));
    this.$('#serClear').onclick = () => { this.$('#serOut').textContent = ''; };
    this.$('#codeEx').onchange = (e) => { const k = e.target.value; if (!k) return; this.setCode(codeFor(this.def, k)); e.target.value = ''; this.app.toast('تم تحميل المثال — شوف التعليقات في الكود لمعرفة التوصيلات', 'info'); };
    B.on('change', () => { this.onBenchChange(); this.saveSoon(); });
    B.on('select', (s) => { this.renderCtl(); if (s) this.tab('ctl'); });
    B.on('part', (id) => { if (this.def.id === 'microbit' && (id === 'btnA' || id === 'btnB')) return; });
    B.on('power', (on) => { this.$('#bRun').textContent = on ? '⏹ إيقاف' : '▶ تشغيل'; this.$('#bRun').classList.toggle('pink', on); this.$('#bRun').classList.toggle('mint', !on); this.$('#bStatus').textContent = on ? '⚡ الكهرباء موصولة' : '⏻ الكهرباء مفصولة'; this.$('#bStatus').classList.toggle('on', on); });
    B.on('pending', (t) => { this.$('#bStatus').textContent = `🧵 من: ${t.label} — اختر المنفذ الثاني (Esc للإلغاء)`; });
    B.on('wire', () => { this.$('#bStatus').textContent = this.bench.powered ? '⚡ الكهرباء موصولة' : '⏻ الكهرباء مفصولة'; });
    document.addEventListener('fullscreenchange', () => { const on = document.fullscreenElement === this.$('#benchShell'); this.bench.fullscreen = on; this.$('#benchShell').classList.toggle('full', on); setTimeout(() => this.bench.resize(), 60); });
  }
  setMode(m) {
    this.mode = m;
    this.$$('#bMode button').forEach((b) => b.classList.toggle('on', b.dataset.m === m));
    this.$('#bMission').classList.toggle('hidden', m !== 'mission');
    this.$('#bPal').classList.toggle('hidden', m !== 'free');
    this.bench.stop(); this.bench.clearGhost();
    if (m === 'mission') this.startMission(this.mi || 0);
    else { const saved = this.app.store.get('bench:' + this.def.id, null); this.bench.clearAll(); if (saved) this.bench.load(saved.layout); this.setCode(saved?.code || codeFor(this.def, 'blink')); this.renderFree(); }
  }
  renderFree() {
    const cats = {}; for (const k of MODULE_ORDER) (cats[MODULES[k].cat] ||= []).push(k);
    this.$('#bPal').innerHTML = Object.entries(cats).map(([c, ks]) => `<div class="pal-g"><small>${c}</small>${ks.map((k) => `<button class="pal-b" data-add="${k}" title="${esc(MODULES[k].desc)}"><i>${MODULES[k].emoji}</i>${esc(MODULES[k].name)}</button>`).join('')}</div>`).join('');
    this.$$('#bPal [data-add]').forEach((b) => (b.onclick = () => { const m = this.bench.addModule(b.dataset.add, b.dataset.add === 'pot' ? { pos: 0.5 } : b.dataset.add === 'hcsr04' ? { dist: 30 } : b.dataset.add === 'ldr' ? { light: 0.6 } : b.dataset.add === 'tmp36' ? { temp: 25 } : {}); if (m) { this.bench.select({ kind: 'mod', id: m.id }); } }));
    this.$('#tMission').innerHTML = `<div class="ms-card"><h3>🛠️ بناء حر على ${esc(this.def.ar)}</h3><p>أضف وحدات من الشريط فوق، مد الأسلاك، اكتب الكود (أو اختر مثال من تبويب الكود)، ثم «▶ تشغيل».</p>
      <ul class="tips"><li>كل وحدة لازم لها <b>VCC</b> و <b>GND</b>.</li><li>منطق ${esc(this.def.ar)}: <b>${this.def.logic}V</b>${this.def.logic < 4 ? ' — لا تدخل 5V على منافذها!' : ''}</li><li>المحركات دايماً عبر درايفر L298N وبطارية.</li></ul>
      <button class="c-btn pink" id="freeAsk">✨ راجع توصيلاتي</button></div>`;
    this.$('#freeAsk').onclick = () => this.askAboutBench('راجع توصيلات الطاولة والكود، وقل لي وش الغلط أو وش ناقص، ووش راح يصير لو شغلت.');
  }
  startMission(i) {
    const B = this.bench; this.mi = i; const ms = this.missions[i]; if (!ms) return;
    this.$('#bMission').value = i;
    B.stop(); B.clearAll(); B.clearGhost();
    const slotsFor = { blink: [[16, -10]], sensor: [[18, -6]], motor: [[30, -16], [52, -14], [30, 18]] };
    ms.modules.forEach((m, k) => { const s = slotsFor[ms.id]?.[k]; B.addModule(m.type, { ...m.props }, s ? new Vector3(s[0], 0, s[1]) : null, m.id); });
    this.setCode(ms.code);
    this.ctx = { potSpan: 0, potMin: 1, potMax: 0, checked: false, ran: false, done: false, errorsSeen: 0 };
    this.mission = ms;
    this.renderMission();
    this.tab('mission');
  }
  resolve(spec) {
    if (spec.startsWith('M:')) return spec;
    const t = [...this.bench.terms.values()].find((x) => x.owner === 'board' && x.pin.name === spec);
    return t?.key;
  }
  stepDone(s) {
    const B = this.bench, c = this.ctx;
    if (s.kind === 'wire') { const a = this.resolve(s.a), b = this.resolve(s.b); return !!(a && b && B.connected(a, b)); }
    if (s.kind === 'check') return c.checked;
    if (s.kind === 'run') return c.ran;
    if (s.kind === 'observe') return !!s.test(B, c);
    return false;
  }
  missionProgress() {
    const ms = this.mission; if (!ms) return null;
    const st = ms.steps.map((s) => this.stepDone(s));
    // خطوات الفحص والتشغيل والمراقبة لازم تكون بالترتيب
    let cur = st.findIndex((x) => !x);
    return { st, cur };
  }
  renderMission() {
    const ms = this.mission; if (!ms || this.mode !== 'mission') return;
    const pr = this.missionProgress(); const done = pr.cur < 0;
    const step = done ? null : ms.steps[pr.cur];
    this.$('#tMission').innerHTML = `<div class="ms-card"><div class="ms-h"><span>${ms.emoji}</span><div><h3>${esc(ms.title)}</h3><p>${esc(ms.desc)}</p></div></div>
      <ol class="ms-steps">${ms.steps.map((s, i) => `<li class="${pr.st[i] ? 'ok' : i === pr.cur ? 'cur' : ''}"><i>${pr.st[i] ? '✓' : i + 1}</i><span>${esc(s.text)}</span></li>`).join('')}</ol>
      ${done ? `<div class="ms-done">🎉 أنجزت المهمة! ${this.mi < this.missions.length - 1 ? '<button class="c-btn mint" id="msNext">المهمة التالية ←</button>' : ''}</div>` : `<div class="ms-coach"><svg class="mini-mascot"><use href="#mascot"/></svg><div><b>الحين:</b> ${esc(step.text)}${step.why ? `<small>${esc(step.why)}</small>` : ''}</div></div>
      <div class="ms-btns">${step.kind === 'wire' ? '<button class="c-btn yellow" id="msShow">👀 أرني</button>' : ''}${step.kind === 'check' ? '<button class="c-btn" id="msCheck">🔍 افحص</button>' : ''}${step.kind === 'run' ? '<button class="c-btn mint" id="msRun">▶ تشغيل</button>' : ''}<button class="c-btn pink" id="msAsk">✨ اسأل ومضة</button></div>`}</div>`;
    this.$('#msShow')?.addEventListener('click', () => { const a = this.resolve(step.a), b = this.resolve(step.b); this.bench.ghostWire(a, b); this.sfx('pop'); });
    this.$('#msCheck')?.addEventListener('click', () => this.check(true));
    this.$('#msRun')?.addEventListener('click', () => this.run());
    this.$('#msNext')?.addEventListener('click', () => this.startMission(this.mi + 1));
    this.$('#msAsk')?.addEventListener('click', () => this.askAboutBench(`أنا في مهمة «${ms.title}» على ${this.def.name}، وصلت للخطوة: «${step?.text}». ساعدني: وش أسوي بالضبط ولماذا؟ وراجع توصيلاتي الحالية.`));
    this._lastPr = JSON.stringify(pr);
  }
  onBenchChange() {
    if (this.mode === 'mission' && this.mission) {
      const pr = this.missionProgress(); const key = JSON.stringify(pr);
      if (key !== this._lastPr) {
        const prev = this._lastPr ? JSON.parse(this._lastPr) : null;
        if (prev && pr.st.filter(Boolean).length > prev.st.filter(Boolean).length) { this.sfx('ding'); this.bench.clearGhost(); }
        if (pr.cur < 0 && !this.ctx.done) this.missionDone();
        this.renderMission();
      }
    }
    if (this.bench.selected) this.renderCtl();
  }
  missionDone() {
    this.ctx.done = true; this.app.celebrate?.(); this.sfx('win');
    const key = 'mission:' + this.def.id + ':' + this.mission.id; const stars = this.ctx.errorsSeen ? 2 : 3;
    this.app.store.set(key, Math.max(stars, this.app.store.get(key, 0)));
    this.app.toast(`🎉 أنجزت «${this.mission.title}» على ${this.def.ar}!`, 'good');
  }
  check(show) {
    const r = this.bench.precheck();
    if (r.errors) this.ctx.errorsSeen++;
    if (!r.errors && this.bench.wires.length) this.ctx.checked = true;
    if (show) this.showCheck(r, false);
    this.onBenchChange();
    return r;
  }
  showCheck(r, forRun) {
    const m = this.$('#bCheckModal');
    this.$('#bcTitle').textContent = r.errors ? '⛔ لازم تصلّح قبل ما توصل الكهرباء' : r.warns ? '⚠️ فيه ملاحظات' : '✅ الفحص سليم';
    this.$('#bcList').innerHTML = r.items.map((x, i) => `<li class="${x.level}" data-i="${i}"><span>${esc(x.msg).replace(/⁦|⁩/g, '')}</span>${x.hint ? `<small>${esc(x.hint)}</small>` : ''}${x.keys.length ? '<button class="mini">📍 وريني</button>' : ''}</li>`).join('');
    this.$$('#bcList li').forEach((li) => li.querySelector('button')?.addEventListener('click', () => { const it = r.items[+li.dataset.i]; m.classList.add('hidden'); this.bench.focus(it.keys); this.flashKeys(it.keys); }));
    const btns = [];
    if (forRun && !r.errors) btns.push('<button class="c-btn mint big" id="bcGo">⚡ شغّل رغم الملاحظات</button>');
    if (!forRun && !r.errors && this.bench.wires.length) btns.push('<button class="c-btn mint big" id="bcGo">⚡ وصّل الكهرباء وشغّل</button>');
    btns.push(`<button class="c-btn" id="bcFix">${r.errors ? '🛠️ أصلّحها' : 'رجوع'}</button>`);
    if (r.errors || r.warns) btns.push('<button class="c-btn pink" id="bcAsk">✨ اشرح لي</button>');
    this.$('#bcBtns').innerHTML = btns.join('');
    this.$('#bcGo')?.addEventListener('click', () => { m.classList.add('hidden'); this.start(); });
    this.$('#bcFix').onclick = () => m.classList.add('hidden');
    this.$('#bcAsk')?.addEventListener('click', () => { m.classList.add('hidden'); this.askAboutBench('الفحص قبل التشغيل طلّع هذي النتائج. اشرح لي كل مشكلة: ليش هي خطيرة أو مهمة، وكيف أصلحها بالضبط على اللوحة اللي عندي.'); });
    m.classList.remove('hidden');
  }
  flashKeys(keys) {
    const B = this.bench; if (keys.length >= 2) B.ghostWire(keys[0], keys[1]); else if (keys.length === 1) { B.clearGhost(); B.focus(keys); const t = B.terms.get(keys[0]); if (t) { const r = B.hover.clone(); r.material = r.material.clone(); r.material.color.set(0xff5d5d); r.position.copy(t.pos); r.scale.setScalar(1.8); B.ghosts.add(r); } }
    setTimeout(() => B.clearGhost(), 3500);
  }
  async run() {
    const r = this.check(false);
    if (r.errors || r.warns) return this.showCheck(r, true);
    this.app.toast('✅ الفحص سليم — الكهرباء موصولة', 'good');
    this.start();
  }
  async start() {
    this.$('#codeErr').classList.add('hidden');
    this.$('#serOut').textContent = '';
    this.ctx.potMin = 1; this.ctx.potMax = 0; this.ctx.potSpan = 0;
    if (this.mission?.steps.find((s) => s.kind === 'check')) this.ctx.checked = this.ctx.checked || !this.bench.lastCheck?.errors;
    const code = this.editor.state.doc.toString();
    if (this.def.lang !== 'arduino' || /Serial\.print/.test(code)) this.tab('serial');
    this.bench.run(code); // برامج بايثون اللانهائية ما ترجع — نتابع الحالة عبر onState
    this.onBenchChange();
  }
  stopRun() { this.bench.stop(); this.onBenchChange(); }
  onRunState(r, fin) { if (r) { this.ctx.ran = true; this.onBenchChange(); } if (!r && fin) this.serial('\n— انتهى البرنامج —\n'); }
  showErr(e) {
    const box = this.$('#codeErr');
    const items = e.type === 'compile' ? e.errors.map((x) => ({ line: x.line, msg: x.message })) : [{ msg: e.message }];
    box.innerHTML = `<b>${e.type === 'compile' ? '❌ خطأ في الترجمة' : '❌ خطأ أثناء التشغيل'}</b>${items.map((x) => `<div class="e">${x.line ? `<span>سطر ${x.line}</span> ` : ''}${esc(x.msg)}</div>`).join('')}<button class="mini" id="errAsk">✨ اشرح الخطأ</button>`;
    box.classList.remove('hidden'); this.tab('code');
    this.$('#errAsk').onclick = () => this.askAboutBench(`الكود طلّع هذا الخطأ:\n${items.map((x) => (x.line ? `سطر ${x.line}: ` : '') + x.msg).join('\n')}\nاشرح لي السبب وأعطني السطر المصحح.`);
    this.bench.stop();
  }
  serial(t) { const o = this.$('#serOut'); o.textContent += t; if (o.textContent.length > 12000) o.textContent = o.textContent.slice(-9000); o.scrollTop = o.scrollHeight; }
  tab(t) { this.$$('#bTabs button').forEach((b) => b.classList.toggle('on', b.dataset.t === t)); for (const [k, id] of [['mission', '#tMission'], ['ctl', '#tCtl'], ['serial', '#tSerial'], ['code', '#tCode']]) this.$(id).classList.toggle('hidden', k !== t); if (t === 'ctl') this.renderCtl(); if (t === 'code') requestAnimationFrame(() => this.editor.requestMeasure()); }
  renderCtl() {
    const s = this.bench.selected; const box = this.$('#tCtl');
    const inputs = this.bench.modules.filter((m) => ['pot', 'ldr', 'tmp36', 'pir', 'hcsr04', 'button'].includes(m.type));
    const ctlFor = (m) => {
      const id = m.id;
      switch (m.type) {
        case 'pot': return `<label>🎚️ ${esc(m.spec.name)} <b>${Math.round((m.props.pos ?? 0.5) * 100)}%</b><input type="range" min="0" max="1" step="0.01" value="${m.props.pos ?? 0.5}" data-in="${id}" data-k="pos"></label>`;
        case 'ldr': return `<label>☀️ شدة الضوء <b>${Math.round((m.props.light ?? 0.6) * 100)}%</b><input type="range" min="0" max="1" step="0.01" value="${m.props.light ?? 0.6}" data-in="${id}" data-k="light"></label>`;
        case 'tmp36': return `<label>🌡️ الحرارة <b>${m.props.temp ?? 25}°C</b><input type="range" min="-10" max="80" step="1" value="${m.props.temp ?? 25}" data-in="${id}" data-k="temp"></label>`;
        case 'hcsr04': return `<label>📏 المسافة للعائق <b>${m.props.dist ?? 30} سم</b><input type="range" min="2" max="300" step="1" value="${m.props.dist ?? 30}" data-in="${id}" data-k="dist"></label>`;
        case 'pir': return `<button class="c-btn hold" data-motion="${id}">🚶 حركة (اضغط مطولاً)</button>`;
        case 'button': return `<button class="c-btn hold" data-press="${id}">🔘 اضغط الزر (مطولاً)</button>`;
      }
      return '';
    };
    let head = '';
    if (s?.kind === 'mod') { const m = this.bench.modules.find((x) => x.id === s.id); if (m) head = `<div class="ctl-sel"><b>${m.spec.emoji} ${esc(m.spec.name)}</b><p>${esc(m.spec.desc)}</p><div class="ctl-pins">${Object.keys(m.spec.pins).map((p) => `<span>${ltr(p)}</span>`).join('')}</div><button class="mini danger" id="ctlDel">🗑️ حذف الوحدة</button></div>`; }
    if (s?.kind === 'wire') { const w = this.bench.wires.find((x) => x.id === s.id); if (w) head = `<div class="ctl-sel"><b>🧵 سلك</b><p>${esc(this.bench.terms.get(w.a)?.label)} ↔ ${esc(this.bench.terms.get(w.b)?.label)}</p><button class="mini danger" id="ctlDel">🗑️ حذف السلك</button></div>`; }
    box.innerHTML = head + (inputs.length ? `<div class="ctl-inputs"><h4>🎛️ تحكم بالحساسات</h4>${inputs.map(ctlFor).join('')}</div>` : '<p class="muted">أضف حساس (مقاومة متغيرة، ضوء، حرارة، حركة، مسافة) حتى تتحكم فيه من هنا.</p>') + (this.def.id === 'microbit' ? '<p class="muted">زرّي A و B في المايكروبت: اضغطهم مطولاً على المجسّم.</p>' : '');
    box.querySelector('#ctlDel')?.addEventListener('click', () => this.bench.deleteSelected());
    box.querySelectorAll('input[data-in]').forEach((inp) => inp.addEventListener('input', () => {
      const m = this.bench.modules.find((x) => x.id === inp.dataset.in); this.bench.setInput(m, inp.dataset.k, +inp.value);
      inp.previousElementSibling.textContent = inp.dataset.k === 'temp' ? `${inp.value}°C` : inp.dataset.k === 'dist' ? `${inp.value} سم` : `${Math.round(inp.value * 100)}%`;
      if (m.type === 'pot' && this.bench.powered) { this.ctx.potMin = Math.min(this.ctx.potMin, +inp.value); this.ctx.potMax = Math.max(this.ctx.potMax, +inp.value); this.ctx.potSpan = this.ctx.potMax - this.ctx.potMin; this.onBenchChange(); }
    }));
    const hold = (sel, on, off) => box.querySelectorAll(sel).forEach((b) => { b.onpointerdown = (e) => { e.preventDefault(); on(b); b.classList.add('down'); }; b.onpointerup = b.onpointerleave = () => { off(b); b.classList.remove('down'); }; });
    hold('[data-motion]', (b) => { this.bench.setMotion(this.bench.modules.find((x) => x.id === b.dataset.motion), true); this.onBenchChange(); }, (b) => this.bench.setMotion(this.bench.modules.find((x) => x.id === b.dataset.motion), false));
    hold('[data-press]', (b) => { this.bench.inputs.pressed[b.dataset.press] = true; this.sfx('click'); }, (b) => { this.bench.inputs.pressed[b.dataset.press] = false; });
  }
  tick() {
    if (!this.app.boardsOpen) return;
    if (this.quiz) { if (performance.now() > this.quiz.end) this.endQuiz(); else { const t = this.$('.qz-time'); if (t) { const left = Math.max(0, Math.ceil((this.quiz.end - performance.now()) / 1000)); t.textContent = `⏱️ ${left}ث`; t.classList.toggle('low', left <= 10); } } }
    if (this.mode === 'mission' && this.bench.powered) this.onBenchChange();
    if (this.viewer.mode === 'assemble') { const st = this.viewer.asmState(); const s = this.$('#bpAsmPanel .qz-top span'); if (s && st) s.textContent = `🔧 التركيب • ${Math.floor(st.time / 60)}:${String(Math.floor(st.time % 60)).padStart(2, '0')}`; }
  }
  toggleFull() {
    const sh = this.$('#benchShell');
    if (document.fullscreenElement) { document.exitFullscreen(); return; }
    if (sh.requestFullscreen) sh.requestFullscreen().catch(() => this.fakeFull(sh)); else this.fakeFull(sh);
  }
  fakeFull(sh) { const on = !sh.classList.contains('full'); sh.classList.toggle('full', on); this.bench.fullscreen = on; setTimeout(() => this.bench.resize(), 60); }

  // ———————————————————————————— الكود
  makeEditor() {
    this.langC = new Compartment();
    this.editor = new EditorView({
      parent: this.$('#bEditor'),
      extensions: [basicSetup, this.langC.of(cpp()), oneDark, keymap.of([{ key: 'Mod-Enter', run: () => { this.run(); return true; } }]), EditorView.updateListener.of((u) => { if (u.docChanged) this.saveSoon(); }), EditorView.theme({ '&': { height: '100%', fontSize: '13px' }, '.cm-scroller': { fontFamily: '"JetBrains Mono", monospace' } })],
    });
    this.editor.dom.setAttribute('dir', 'ltr');
  }
  setLang(l) { this.editor.dispatch({ effects: this.langC.reconfigure(l === 'arduino' ? cpp() : python()) }); }
  setCode(code) { this.editor.dispatch({ changes: { from: 0, to: this.editor.state.doc.length, insert: code || '' } }); }
  saveSoon() { if (this.mode !== 'free' || !this.def) return; clearTimeout(this._sv); this._sv = setTimeout(() => this.app.store.set('bench:' + this.def.id, { layout: this.bench.serialize(), code: this.editor.state.doc.toString() }), 700); }

  // ———————————————————————————— المساعد
  askAboutBench(q) { this.app.askAI(q); }
  context() {
    if (!this.def) return '';
    const L = [`المستخدم في «مختبر اللوحات» على لوحة ${this.def.name} (${this.def.ar}) — منطق ${this.def.logic}V، لغة البرمجة: ${LANG_NAME[this.def.lang]}.`];
    if (this.quiz) L.push('يحل اختبار «وين القطعة؟» الآن — لا تعطه الجواب مباشرة، أعطه تلميح.');
    if (this.viewer.mode === 'assemble') L.push('يركّب اللوحة قطعة قطعة الآن (تمرين التركيب).');
    if (this.mode === 'mission' && this.mission) { const pr = this.missionProgress(); L.push(`مهمة موجّهة: «${this.mission.title}» — ${pr.cur < 0 ? 'أنجزها' : `الخطوة ${pr.cur + 1}: ${this.mission.steps[pr.cur].text}`}`); }
    L.push('## طاولة العمل\n' + this.bench.describe());
    L.push('## الكود\n```\n' + this.editor.state.doc.toString().slice(0, 3000) + '\n```');
    const ser = this.$('#serOut').textContent.slice(-800); if (ser.trim()) L.push('## آخر مخرجات\n' + ser);
    const err = this.$('#codeErr'); if (!err.classList.contains('hidden')) L.push('## آخر خطأ\n' + err.textContent);
    return L.join('\n\n');
  }

  // ———————————————————————————— الصوت
  makeAudio() { return { ctx: null }; }
  ac() { const a = this.audio; if (!a.ctx) { try { a.ctx = new (window.AudioContext || window.webkitAudioContext)(); a.g = a.ctx.createGain(); a.g.gain.value = 0; a.g.connect(a.ctx.destination); a.o = a.ctx.createOscillator(); a.o.type = 'square'; a.o.connect(a.g); a.o.start(); } catch { return null; } } if (a.ctx.state === 'suspended') a.ctx.resume(); return a.ctx; }
  setBuzz(b) { const a = this.audio; if (!a.ctx && !b) return; if (this.app.store.get('sound', true) === false) b = null; const c = this.ac(); if (!c) return; const key = b ? b.freq + ':' + b.level : ''; if (key === this._bk) return; this._bk = key; a.g.gain.setTargetAtTime(b ? 0.03 * Math.max(0.3, b.level) : 0, c.currentTime, 0.01); if (b) a.o.frequency.setTargetAtTime(b.freq, c.currentTime, 0.005); }
  sfx(k) {
    if (this.app.store.get('sound', true) === false) return;
    const c = this.ac(); if (!c) return;
    const tone = (fs, d = 0.1, type = 'sine', v = 0.1) => fs.forEach((f, i) => { const o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.value = f; g.gain.setValueAtTime(v, c.currentTime + i * d); g.gain.exponentialRampToValueAtTime(0.001, c.currentTime + (i + 1) * d); o.connect(g).connect(c.destination); o.start(c.currentTime + i * d); o.stop(c.currentTime + (i + 1) * d + 0.02); });
    const noise = (d, f, v) => { const b = c.createBuffer(1, c.sampleRate * d, c.sampleRate); const x = b.getChannelData(0); for (let i = 0; i < x.length; i++) x[i] = (Math.random() * 2 - 1) * (1 - i / x.length); const s = c.createBufferSource(); s.buffer = b; const fl = c.createBiquadFilter(); fl.type = 'bandpass'; fl.frequency.value = f; const g = c.createGain(); g.gain.value = v; s.connect(fl).connect(g).connect(c.destination); s.start(); };
    ({ pop: () => tone([620], 0.06, 'square', 0.035), click: () => tone([900, 620], 0.04, 'square', 0.04), ding: () => tone([880, 1320], 0.14), win: () => tone([523, 659, 784, 1047], 0.16, 'triangle', 0.12), err: () => tone([220, 180], 0.09, 'sawtooth', 0.05), sizzle: () => noise(0.6, 5200, 0.12) })[k]?.();
  }
}
