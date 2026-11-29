// ومضة — واجهة «ابنِ فكرتي»: فكرة ← خطة بصرية (قطع + منافذ + كود) ← بناء موجّه أو تركيب فوري
import { buildIdea } from './core/ai';
import { icon } from './core/icons';
import { KIND, TEMPLATES, normalizePlan, layoutPlan, toLesson, checkCode } from './builder.js';
import { LED_COLORS } from './sim.js';

const $ = (s, r = document) => r.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** المنافذ اللي تستخدمها الكتلة (للخريطة البصرية) */
function pinsOf(b) {
  if (b.kind === 'ultrasonic') return [`D${b.trig}`, `D${b.echo}`];
  if (b.kind === 'lcd') return ['SDA', 'SCL'];
  if (typeof b.pin === 'number') return ['D' + b.pin];
  return b.pin ? [b.pin] : [];
}

export function initBuilder(app) {
  const modal = $('#buildModal'), body = $('#bdBody'), input = $('#bdIn');
  const st = { plan: null, layout: null, ctrl: null, idea: '' };

  const chipsHTML = () => TEMPLATES.map((t) => `<button type="button" class="idea-chip" data-tpl="${t.id}">${esc(t.chip)}</button>`).join('');
  $('#bdChips').innerHTML = chipsHTML();
  $('#ideaChips').innerHTML = chipsHTML();

  function open(text) {
    if (app.guide.lesson && !confirm('تطلع من الدرس الحالي وتبني فكرة جديدة؟')) return false;
    modal.classList.remove('hidden');
    if (text != null) input.value = text;
    if (!st.plan) renderEmpty();
    setTimeout(() => input.focus(), 50);
    return true;
  }
  function close() { st.ctrl?.abort(); modal.classList.add('hidden'); }
  app.openBuilder = open;

  function renderEmpty() {
    body.innerHTML = `<div class="bd-empty">
      <div class="bd-how"><span>${icon('sparkles')}<b>صف</b></span><i></i><span>${icon('chip')}<b>القطع</b></span><i></i><span>${icon('code')}<b>الكود</b></span><i></i><span>${icon('hand')}<b>ابنِ</b></span></div>
    </div>`;
  }
  function renderLoading() {
    body.innerHTML = `<div class="bd-loading">
      <div class="bl-step" style="--d:0s">${icon('sparkles')}<b>يفهم فكرتك</b></div>
      <div class="bl-step" style="--d:1.2s">${icon('chip')}<b>يختار القطع</b></div>
      <div class="bl-step" style="--d:2.4s">${icon('code')}<b>يكتب الكود</b></div>
      <button type="button" class="c-btn sm" id="bdCancel">إلغاء</button>
    </div>`;
    $('#bdCancel').onclick = () => { st.ctrl?.abort(); st.plan ? renderPlan() : renderEmpty(); };
  }
  function renderError(msg) {
    body.innerHTML = `<div class="bd-err">${icon('zap')}<b>${esc(msg)}</b><small>جرّب مرة ثانية، أو اختر فكرة جاهزة من فوق</small>
      <button type="button" class="c-btn" id="bdRetry">إعادة المحاولة</button></div>`;
    $('#bdRetry').onclick = () => run(st.idea);
  }
  function renderPlan() {
    const p = st.plan, L = st.layout;
    const wires = L.data.components.filter((c) => c.type === 'wire').length;
    const parts = L.data.components.length - wires;
    const lines = p.code.split('\n').length;
    const rows = p.blocks.map((b) => {
      const k = KIND[b.kind];
      const dot = b.kind === 'led' ? `<i class="bp-dot" style="background:#${(LED_COLORS[b.color]?.hex ?? 0xff2a2a).toString(16).padStart(6, '0')}"></i>` : '';
      return `<div class="bp-row"><span class="bp-pins">${pinsOf(b).map((x) => `<code>${esc(x)}</code>`).join('')}</span><span class="bp-line"></span><span class="bp-part">${icon(k.icon)}${dot}<b>${esc(b.label || k.name)}</b></span></div>`;
    }).join('');
    const warn = [...(p.issues || []), ...(L.skipped.length ? [`ما لقيت مكان لـ: ${L.skipped.join('، ')}`] : []), ...(p.codeErr ? ['الكود فيه ملاحظة — بتشوفها في المحرر'] : [])];
    body.innerHTML = `<div class="bp">
      <div class="bp-hero"><span class="bp-emoji">${esc(p.emoji || '✨')}</span><div><h3>${esc(p.title)}</h3><p>${esc(p.summary)}</p></div></div>
      <div class="bp-map"><div class="bp-ard">${icon('cpu')}<b>Arduino</b></div><div class="bp-rows">${rows || '<small>بدون قطع</small>'}</div></div>
      <div class="bp-stats"><span>${icon('layers')}<b>${parts}</b>قطعة</span><span>${icon('cable')}<b>${wires}</b>سلك</span><span>${icon('code')}<b>${lines}</b>سطر كود</span></div>
      ${p.note ? `<div class="bp-note">${icon('info')}<span>${esc(p.note)}</span></div>` : ''}
      ${warn.length ? `<div class="bp-warn">${warn.map((w) => `<span>${esc(w)}</span>`).join('')}</div>` : ''}
      <details class="bp-code"><summary>${icon('code')} الكود</summary><pre dir="ltr">${esc(p.code)}</pre></details>
      <div class="bp-go">
        <button type="button" class="c-btn primary big" id="bdGuide">${icon('hand')} ابنِها معي خطوة خطوة</button>
        <button type="button" class="c-btn big" id="bdAuto">${icon('zap')} ركّبها فوراً</button>
      </div>
      <form class="bp-refine" id="bdRefine"><input id="bdRefineIn" maxlength="300" placeholder="عدّل… مثلاً: أضف زر يطفيها" autocomplete="off"/><button class="c-btn" type="submit">${icon('wand')}</button></form>
    </div>`;
    $('#bdGuide').onclick = startGuided;
    $('#bdAuto').onclick = startAuto;
    $('#bdRefine').onsubmit = (e) => { e.preventDefault(); const t = $('#bdRefineIn').value.trim(); if (t) run(t, true); };
  }

  function accept(raw) {
    const plan = normalizePlan(raw);
    plan.code = String(plan.code || '').trim() + '\n';
    plan.codeErr = checkCode(plan.code);
    st.plan = plan; st.layout = layoutPlan(plan);
    renderPlan();
  }
  async function run(text, refine = false) {
    text = String(text || '').trim(); if (!text) return input.focus();
    const tpl = TEMPLATES.find((t) => t.chip === text);
    if (tpl && !refine) { st.idea = text; return accept(structuredClone(tpl.plan)); }
    st.idea = text;
    st.ctrl?.abort(); const ctrl = (st.ctrl = new AbortController());
    renderLoading();
    try {
      const prev = refine && st.plan ? { title: st.plan.title, blocks: st.plan.blocks, code: st.plan.code } : undefined;
      const raw = await buildIdea(text, prev, ctrl.signal);
      if (ctrl.signal.aborted) return;
      if (!raw?.blocks || !raw?.code) throw new Error('رد المساعد ما اكتمل — جرّب مرة ثانية');
      accept(raw);
    } catch (e) {
      if (ctrl.signal.aborted || e.name === 'AbortError') return;
      renderError(e.message || 'تعذّر الاتصال بالمساعد');
    }
  }

  function prepLab() {
    close();
    if (app.boardsOpen) app.boardsPage?.close();
    app.guide.lesson && app.guide.cleanup();
    app.arduinoRT.stop();
    app.hideHome(); app.setMode('lab');
  }
  function startGuided() {
    const L = toLesson(st.plan, st.layout);
    prepLab();
    app.guide.begin(L);
  }
  async function startAuto() {
    const { plan, layout } = st; const lab = app.lab;
    prepLab();
    lab.setInventory(null);
    lab.load({ components: [], battery: { v: 9 } });
    app.goView('overview');
    app.setCode('ard', plan.code);
    // تركيب متتابع: القطع تنزل وحدة وحدة (المدة الكلية محدودة حتى لو الجهاز بطيء)
    const items = layout.data.components; const T = Math.min(2800, items.length * 95); const t0 = performance.now();
    for (let i = 0; i < items.length;) {
      const due = Math.max(i + 1, Math.ceil(((performance.now() - t0) / T) * items.length));
      for (; i < Math.min(items.length, due); i++) { const c = items[i]; lab.add(c.type, [...c.t], { ...c.props }, { id: c.id, history: false }); }
      await sleep(40);
    }
    lab.history = [];
    app.openCode('ard');
    await sleep(250);
    await app.runActive();
    app.toast(`${plan.emoji || '✨'} «${plan.title}» يشتغل — ${plan.tips?.[0] || 'جرّب وتحكّم بالقطع'}`, 'good');
  }

  // ——— الربط
  $('#bdClose').onclick = close;
  modal.addEventListener('click', (e) => { if (e.target === modal) close(); });
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && !modal.classList.contains('hidden')) close(); });
  $('#bdForm').onsubmit = (e) => { e.preventDefault(); run(input.value); };
  const onChip = (e) => { const b = e.target.closest('[data-tpl]'); if (!b) return; const t = TEMPLATES.find((x) => x.id === b.dataset.tpl); if (modal.classList.contains('hidden') && !open(t.chip)) return; input.value = t.chip; run(t.chip); };
  $('#bdChips').addEventListener('click', onChip);
  $('#ideaChips').addEventListener('click', onChip);
  $('#btnBuild').onclick = () => open();
  $('#homeIdea').onsubmit = (e) => { e.preventDefault(); const t = $('#homeIdeaIn').value.trim(); if (!open(t)) return; if (t) run(t); };
  return { open, run, close, state: st };
}
