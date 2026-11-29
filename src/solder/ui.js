// ومضة — واجهة ورشة اللحام: المحطة، حزام الأدوات، القراءات الحية، بطاقة الفحص، وتقرير IPC
import { PHASES, TOOLS, ALLOYS, TIPS } from '../solder.js';
import { icon } from '../core/icons';
const TOOL_IC = { hand: 'hand', iron: 'flame', flux: 'flux', wick: 'wick', pump: 'pump', cutter: 'cutter', brush: 'brush', inspect: 'inspect' };
const PHASE_IC = { insert: 'chip', solder: 'flame', trim: 'cutter', clean: 'brush', test: 'zap' };
import { WIRE_DIAMETERS } from './physics';
import { PROJECTS } from '../projects.js';

const GRADE = { target: ['هدف', 'g-target'], acceptable: ['مقبول', 'g-ok'], indicator: ['مؤشر عملية', 'g-ind'], defect: ['عيب', 'g-def'] };
const PICON = { resistor: '〰️', led: '💡', button: '🔘', buzzer: '🔊', cap: '🥫', cdisc: '🟠', ic: '🔲', transistor: '🔺', terminal: '🔌', ldr: '☀️', header: '📍' };

export function mountSolderUI({ solder, $, $$, esc, toast, askAI, ensureAudio, setBuzz }) {
  const S = solder;
  // ——— المحطة
  const shType = $('#shType'), shTip = $('#shTipSel'), shWire = $('#shWire');
  for (const k in ALLOYS) shType.insertAdjacentHTML('beforeend', `<option value="${k}">${ALLOYS[k].name} (${ALLOYS[k].solidus === ALLOYS[k].liquidus ? ALLOYS[k].solidus : ALLOYS[k].solidus + '–' + ALLOYS[k].liquidus}°C)</option>`);
  for (const k in TIPS) shTip.insertAdjacentHTML('beforeend', `<option value="${k}">${k} — ${TIPS[k].name.split('—')[0].trim()}</option>`);
  for (const d of WIRE_DIAMETERS) shWire.insertAdjacentHTML('beforeend', `<option value="${d}">Ø ${d.toFixed(1)} mm</option>`);
  shType.value = S.solderType; shTip.value = S.sim.iron.tip; shWire.value = String(S.sim.wire);
  const setT = (v) => { S.setTemp = v; $('#shTemp').value = S.setTemp; };
  const updIdeal = () => { const A = S.alloy; $('#shIdeal').textContent = `${A.short}: ينصهر ${A.solidus === A.liquidus ? A.solidus : A.solidus + '–' + A.liquidus}°C • حرارة الرأس الموصى بها ${A.tip[0]}–${A.tip[1]}°C`; };
  shType.onchange = () => { S.solderType = shType.value; updIdeal(); };
  shTip.onchange = () => S.setTip(shTip.value);
  shWire.onchange = () => S.setWire(+shWire.value);
  $('#shTemp').oninput = (e) => setT(+e.target.value);
  const hold = (el, fn) => { let t; const go = () => { fn(); t = setTimeout(rep, 380); }; const rep = () => { fn(); t = setTimeout(rep, 70); }; el.addEventListener('pointerdown', (e) => { e.preventDefault(); go(); }); ['pointerup', 'pointerleave', 'pointercancel'].forEach((ev) => el.addEventListener(ev, () => clearTimeout(t))); };
  hold($('#stUp'), () => setT(S.setTemp + 5)); hold($('#stDown'), () => setT(S.setTemp - 5));
  $('#stOn').onclick = () => { S.powered = !S.powered; S.emit('sound', 'click'); S.emit('update'); };
  $('#shSleep').onchange = (e) => { S.sim.iron.sleepEnabled = e.target.checked; };
  $('#shSponge').onclick = () => S.wipeSponge();
  $('#shWetBtn').onclick = () => S.wetSponge();
  $('#shBrass').onclick = () => S.brassWool();
  $('#shTinner').onclick = () => S.tipTinner();
  $('#shTinTip').onclick = () => S.tinTip();
  $('#shGlasses').onclick = () => { S.setGlasses(!S.glasses); document.body.classList.toggle('wear-glasses', S.glasses); };
  $('#shFume').onclick = () => S.setExtractor(!S.sim.extractor);
  $('#shThermal').onclick = () => { S.thermalView = !S.thermalView; S.emit('update'); };
  updIdeal();
  // ——— المراحل والمشاريع
  $('#shNew').onclick = () => { if (confirm('تبدأ المشروع من جديد على لوحة جديدة؟')) S.newBoard(); };
  $('#shAsk').onclick = () => askAI(S.phase === 'test' ? 'شغّلت مشروعي في ورشة اللحام. حلّل تقرير الاختبار ونقاط اللحام: ليش الدائرة تشتغل أو ما تشتغل؟ وش أصلح بالترتيب؟' : 'قيّم شغلي في ورشة اللحام حسب IPC‑A‑610 الفئة 2: التقنية (زمن التسخين قبل القصدير، الحرارة)، ونقاط اللحام نقطة نقطة، والعناية بالرأس والسلامة. وش أحسّن؟');
  $('#shToSolder').onclick = () => { const left = Object.values(S.parts).filter((p) => !p.placed).length; if (left && !confirm(`باقي ${left} قطع ما ركبتها. تقلب اللوحة على كذا؟`)) return; S.setPhase('solder'); };
  $('#shToClean').onclick = () => S.setPhase('clean');
  $('#shToTest').onclick = () => S.setPhase('test');
  $('#shBat').onclick = () => S.connectBattery(!S.batteryOn);
  $('#shPower').onclick = () => S.setPower(!S.powerOn);
  // ——— حزام الأدوات
  $('#shTools').innerHTML = TOOLS.map((t) => `<button data-tool="${t.id}" title="${t.name} (${t.key})"><i>${icon(TOOL_IC[t.id]) || t.icon}</i><span>${t.name}</span><kbd>${t.key}</kbd></button>`).join('');
  $$('#shTools [data-tool]').forEach((b) => (b.onclick = () => S.setTool(b.dataset.tool)));
  $$('#shBelt [data-sv]').forEach((b) => (b.onclick = () => S.flyTo(b.dataset.sv)));
  $('#shCutWick').onclick = () => S.cutWick();
  document.querySelector('.sh-joints h4')?.addEventListener('click', () => document.querySelector('.sh-joints').classList.toggle('open'));
  const feedBtn = $('#feedBtn');
  function setFeed(v) { S.feeding = v && S.tool === 'iron'; feedBtn.classList.toggle('down', S.feeding); if (v) ensureAudio(); }
  feedBtn.addEventListener('pointerdown', (e) => { e.preventDefault(); feedBtn.setPointerCapture?.(e.pointerId); setFeed(true); });
  ['pointerup', 'pointercancel', 'lostpointercapture'].forEach((ev) => feedBtn.addEventListener(ev, () => setFeed(false)));
  // ——— الأحداث
  S.on('buzz', (b) => setBuzz(b));
  S.on('report', (r) => renderReport(r));
  S.on('project', () => { $('#shReport').innerHTML = ''; bagSig = ''; });
  // مؤشر الماوس ظاهر دائماً: يد للتحريك، وتصويب دقيق لبقية الأدوات
  S.on('tool', (t) => { const c = S.app.renderer?.domElement; if (c) c.style.cursor = t === 'hand' ? 'grab' : t === 'inspect' ? 'zoom-in' : 'crosshair'; S.emit('update'); });
  S.on('inspect', (r) => renderInspect(r));
  // ——— تقرير IPC
  $('#shIPC').onclick = () => openIPC();
  $('#ipcClose').onclick = () => $('#ipcModal').classList.add('hidden');
  function openIPC() {
    const r = S.inspection();
    const chip = (g) => g ? `<span class="gchip ${GRADE[g][1]}">${GRADE[g][0]}</span>` : '<span class="gchip">—</span>';
    const rows = r.joints.map((j) => `<tr><td>${j.label}</td><td>${chip(j.grade)}</td><td>${j.score ?? '—'}</td><td>${j.metrics.rel}%</td><td>${j.metrics.wet}%</td><td>${j.metrics.fill}%</td><td>${j.metrics.angle ?? '—'}°</td><td>${j.metrics.protrusion}mm</td><td class="fx">${j.score == null ? (j.items[0] ? esc(j.items[0].msg) : '— لم تُلحم بعد') : j.items.filter((f) => f.level !== 'target').map((f) => esc(f.msg)).join('<br>') || '✓ هدف'}</td></tr>`).join('');
    $('#ipcBody').innerHTML = `
      <div class="ipc-sum"><div><b>${r.avg ?? '—'}</b><small>المتوسط</small></div><div><b>${r.counts.target}</b><small>هدف</small></div><div><b>${r.counts.acceptable}</b><small>مقبول</small></div><div><b>${r.counts.indicator}</b><small>مؤشر</small></div><div><b class="bad">${r.counts.defect}</b><small>عيب</small></div><div><b>${r.done}/${r.total}</b><small>ملحومة</small></div></div>
      <p class="ipc-meta">السبيكة ${r.alloy} • الرأس ${r.tip} • السلك Ø${r.wire}mm • المعيار: IPC‑A‑610 الفئة 2 (إلكترونيات الخدمة المخصّصة)</p>
      <ul class="ipc-board">${r.board.map((b) => `<li class="${b.level}">${esc(b.msg)}</li>`).join('')}</ul>
      <div class="ipc-scroll"><table class="ipc-t"><thead><tr><th>النقطة</th><th>الحكم</th><th>الدرجة</th><th>الحجم/المثالي</th><th>الترطيب</th><th>تعبئة الثقب</th><th>زاوية التماس</th><th>البروز</th><th>الملاحظات</th></tr></thead><tbody>${rows}</tbody></table></div>
      <p class="ipc-note">المعايير: تعبئة عمودية ≥75% (الهدف 100%)، ترطيب الوسادة والرجل بزاوية تماس أقل من 90° (الهدف ~20–30°)، فيليه مقعّر يبيّن شكل الرجل، بلا جسور أو نتوءات أو اهتزاز، بروز الرجل ≤2.5mm، وبلا بقايا فلكس نشط.</p>`;
    $('#ipcModal').classList.remove('hidden');
  }
  function renderReport(r) {
    const items = [];
    if (r.works && !r.issues.length) items.push({ level: 'good', msg: '✅ الدائرة سليمة 100% — كل القطع بالاتجاه الصحيح وكل النقاط موصولة!' });
    else if (r.short) items.push({ level: 'danger', msg: '💥 قصر في الدائرة! افصل البطارية فوراً وابحث عن الجسور.' });
    r.issues.slice(0, 12).forEach((i) => items.push(i));
    r.notes.forEach((n) => items.push({ level: 'info', msg: n }));
    $('#shReport').innerHTML = items.map((i) => `<li class="${i.level}">${esc(i.msg)}</li>`).join('');
  }
  function renderInspect(r) {
    const box = $('#shInspect');
    if (!r) { box.classList.add('hidden'); return; }
    const m = r.metrics, g = r.grade ? GRADE[r.grade] : null;
    box.innerHTML = `<div class="ins-head"><b>🔍 ${r.label}</b>${g ? `<span class="gchip ${g[1]}">${g[0]}</span>` : ''}<button class="mini-btn" id="insClose">✕</button></div>
      <div class="ins-grid"><div><small>الحرارة</small><b>${m.temp}°</b></div><div><small>الحجم</small><b>${m.rel}%</b></div><div><small>الترطيب</small><b>${m.wet}%</b></div><div><small>الرجل</small><b>${m.leadWet}%</b></div><div><small>تعبئة الثقب</small><b>${m.fill}%</b></div><div><small>زاوية التماس</small><b>${m.angle ?? '—'}°</b></div><div><small>البروز</small><b>${m.protrusion}mm</b></div><div><small>بقايا فلكس</small><b>${m.residue}</b></div></div>
      <ul class="ins-items">${r.items.length ? r.items.map((f) => `<li class="${f.level}">${esc(f.msg)}</li>`).join('') : r.score != null ? '<li class="target">نقطة مثالية: مخروط مقعّر لامع، ترطيب كامل، الثقب ممتلئ ✨</li>' : '<li>ما فيها قصدير بعد</li>'}</ul>
      <button class="c-btn sm" id="insBack">🎯 رجوع لمنظر العمل</button>`;
    box.classList.remove('hidden');
    $('#insClose').onclick = () => S.inspect(null);
    $('#insBack').onclick = () => { S.inspect(null); S.flyTo('work'); };
  }
  // ——— التحديث الدوري للواجهة
  let bagSig = '';
  const bar = (id, v) => { const el = $(id); if (el) el.style.width = Math.round(Math.max(0, Math.min(1, v)) * 100) + '%'; };
  S.on('update', () => {
    const ph = S.phase, P = S.project, iron = S.sim.iron, A = S.alloy;
    $('#shProjName').textContent = `${P.emoji} ${P.title}`;
    const idx = PHASES.findIndex((x) => x.id === ph);
    $('#shSteps').innerHTML = PHASES.map((q, i) => `<button data-ph="${q.id}" class="${q.id === ph ? 'cur' : i < idx ? 'done' : ''}" ${P.practice && (q.id === 'insert' || q.id === 'test') ? 'disabled' : ''}>${icon(PHASE_IC[q.id]) || q.icon}<span>${q.name}</span></button>`).join('');
    $$('#shSteps [data-ph]').forEach((b) => (b.onclick = () => S.setPhase(b.dataset.ph)));
    $('#shInsert').classList.toggle('hidden', ph !== 'insert');
    $('#shStation').classList.toggle('hidden', ph === 'insert' || ph === 'test');
    $('#shTrim').classList.toggle('hidden', ph !== 'trim');
    $('#shClean').classList.toggle('hidden', ph !== 'clean');
    $('#shTest').classList.toggle('hidden', ph !== 'test');
    $('#shToClean').classList.toggle('hidden', !!P.practice);
    $('#shToTest').classList.toggle('hidden', !!P.practice);
    $$('#shTools [data-tool]').forEach((b) => b.classList.toggle('on', b.dataset.tool === S.tool));
    $('#feedBtn').classList.toggle('hidden', S.tool !== 'iron');
    $('#shCutWick').classList.toggle('hidden', S.tool !== 'wick');
    if (ph === 'insert') {
      const sig = S.bag.map((b) => b.key + b.refs.filter((r) => S.parts[r].placed).length).join() + (S.selected?.key || '');
      if (sig !== bagSig) {
        bagSig = sig;
        $('#shBag').innerHTML = S.bag.map((b, i) => {
          const placed = b.refs.filter((r) => S.parts[r].placed).length, left = b.refs.length - placed;
          return `<button data-b="${i}" class="${S.selected?.key === b.key ? 'sel' : ''} ${left === 0 ? 'done' : ''}"><i>${PICON[b.type] || '🧩'}</i><span>${esc(b.value)}<small>${left ? `×${left} في الكيس` : '✓ رُكّبت'}</small></span></button>`;
        }).join('');
        $$('#shBag [data-b]').forEach((el) => (el.onclick = () => S.selectBag(+el.dataset.b)));
      }
    }
    // المحطة
    $('#stT').textContent = iron.on ? Math.round(iron.T) + '°' : 'OFF';
    $('#stT').className = !iron.on ? '' : Math.abs(iron.T - iron.set) < 6 ? 'ok' : iron.sleeping ? 'sleep' : 'warm';
    $('#stSet').textContent = iron.set + '°'; $('#shTemp').value = iron.set;
    $('#stW').textContent = Math.round(iron.power) + 'W';
    $('#stOn').classList.toggle('mint', iron.on); $('#stOn').classList.toggle('red', !iron.on);
    bar('#shOx', iron.oxid); bar('#shTin', iron.tin); bar('#shWet', S.sponge); bar('#shFumes', Math.min(1, S.sim.fumes / 10));
    $('#shGlasses').classList.toggle('on', S.glasses); $('#shFume').classList.toggle('on', S.sim.extractor); $('#shThermal').classList.toggle('on', S.thermalView);
    // نصيحة سياقية
    const j = S.nearest(); const sj = j?.sj;
    let tip = '';
    if (!iron.on) tip = '⏻ المحطة مطفأة — شغّلها.';
    else if (!S.flipped && ph !== 'insert' && ph !== 'test') tip = '🔄 اقلب اللوحة — اللحام من الوجه الخلفي.';
    else if (iron.sleeping) tip = '💤 الكاوية في وضع السكون (200°) لأنها في الحامل — ترجع لحرارتها أول ما تمسكها.';
    else if (iron.T < A.liquidus) tip = `⏳ الكاوية تسخن (${Math.round(iron.T)}°)… انتظر حتى تتجاوز ${A.liquidus}°.`;
    else if (iron.set > A.tip[1] + 30) tip = '⚠ الحرارة أعلى من اللازم: تحرق الفلكس، تؤكسد الرأس، وتفصل الوسادات.';
    else if (iron.set < A.tip[0] - 20) tip = '❄ الحرارة منخفضة لهذي السبيكة: خطر لحام بارد. ارفعها.';
    else if (iron.oxid > 0.45) tip = '⚫ الرأس متأكسد وما ينقل الحرارة — صوف نحاسي أو منشّط، ثم قصدره.';
    else if (iron.tin < 0.15 && S.tool === 'iron') tip = '✨ الرأس ناشف — قصدره (✨ أو Space والكاوية بالهواء): القصدير يعمل جسر حراري.';
    else if (sj && S.touching && S.tool === 'iron') {
      const c = sj.contact.toFixed(1);
      if (sj.T < A.liquidus + 20) tip = `🔥 تسخين ${c}ث — النقطة ${Math.round(sj.T)}°. انتظر توصل ~${A.liquidus + 25}° ثم أدخل السلك من الجهة المقابلة.`;
      else if (sj.rel < 0.8) tip = `✅ النقطة جاهزة (${Math.round(sj.T)}°) — أضف القصدير الآن (Space).`;
      else if (sj.rel <= 1.35) tip = `👌 الكمية ممتازة (${Math.round(sj.rel * 100)}%) — ارفع السلك أولاً ثم الكاوية خلال ثانية.`;
      else tip = '🛑 قصدير كثير! ارفع السلك. الزائد يسبب جسور.';
      if (sj.contact > 4) tip = `⏱️ ${c} ثانية على النقطة — طوّلت! الوسادة والقطعة يتضررون. ارفع الكاوية.`;
    } else if (S.tool === 'wick') tip = '🟫 ضع الفتيل على النقطة واضغط بالكاوية فوقه — القصدير ينسحب للفتيل. ارفعهم معاً.';
    else if (S.tool === 'pump') tip = '🧹 اضغط مطولاً لتسخين النقطة بالكاوية، وأفلت لما تذوب = يطلق الشفاط.';
    else if (S.tool === 'flux') tip = '💧 انقر على نقطة لإضافة فلكس — يساعد الترطيب ويفصل الجسور.';
    else if (S.tool === 'brush') tip = '🧴 اضغط واسحب فوق النقاط لفرك بقايا الفلكس بالكحول.';
    else if (S.tool === 'inspect') tip = '🔍 انقر نقطة لتكبيرها وفحصها حسب IPC‑A‑610.';
    else if (ph === 'solder') tip = '🎯 ضع الرأس ليلمس الوسادة والرجل معاً (اضغط مطولاً)، 1–2 ثانية، ثم Space للقصدير.';
    $('#shTipText').textContent = tip;
    // القراءة الحية
    const live = $('#shLive');
    if (sj && S.flipped && $('#shInspect').classList.contains('hidden') && ['iron', 'wick', 'pump', 'flux', 'inspect', 'cutter', 'brush'].includes(S.tool)) {
      const st = sj.molten(A) ? '🔥 ذائبة' : sj.vol > 0.05 ? (sj.T >= A.solidus - 2 ? '⏳ تتجمد' : '🧊 متجمدة') : '—';
      const c = sj.contact; const cc = c > 5 ? 'bad' : c > 3 ? 'mid' : 'good';
      live.innerHTML = `<b>${j.label}</b><span>${st}</span>
        <div class="lv"><small>الحرارة</small><b>${Math.round(sj.T)}°</b></div>
        <div class="lv"><small>زمن التلامس</small><b class="${S.touching ? cc : ''}">${S.touching ? c.toFixed(1) + 'ث' : '—'}</b></div>
        <div class="lv"><small>القصدير</small><b>${Math.round(sj.rel * 100)}%</b></div>
        <div class="lv"><small>فلكس</small><div class="bar flux"><i style="width:${Math.round(Math.min(1, (sj.flux + sj.liquidFlux) / 0.4) * 100)}%"></i></div></div>
        <div class="lv"><small>ترطيب</small><div class="bar"><i style="width:${Math.round(sj.wet * 100)}%"></i></div></div>
        <div class="lv"><small>تعبئة الثقب</small><div class="bar"><i style="width:${Math.round(sj.fill * 100)}%"></i></div></div>`;
      live.classList.remove('hidden');
    } else live.classList.add('hidden');
    if (ph === 'trim') {
      const long = S.joints.filter((jj) => ['resistor', 'led', 'cap', 'cdisc', 'transistor', 'ldr'].includes(S.parts[jj.ref].def.type));
      const cut = long.filter((jj) => jj.sj.trimmed).length;
      bar('#shTrimBar', long.length ? cut / long.length : 1); $('#shTrimTxt').textContent = `قصّيت ${cut} من ${long.length} رجل`;
    }
    if (ph === 'clean') {
      const dirty = S.joints.filter((jj) => jj.sj.residue > 0.04).length;
      bar('#shResBar', S.joints.length ? 1 - dirty / S.joints.length : 1); $('#shResTxt').textContent = dirty ? `باقي بقايا فلكس على ${dirty} نقطة` : 'اللوحة نظيفة ✓ ✨';
    }
    if (ph === 'test') {
      $('#shBat').textContent = S.batteryOn ? '🔌 افصل البطارية' : '🔋 وصّل البطارية';
      $('#shPower').textContent = S.powerOn ? '⏻ إطفاء' : '⏻ تشغيل'; $('#shPower').classList.toggle('red', S.powerOn);
      const inp = P.inputs || []; const want = inp.join();
      if ($('#shInputs').dataset.k !== want + P.id) {
        $('#shInputs').dataset.k = want + P.id;
        $('#shInputs').innerHTML = (inp.includes('press') ? '<p class="sh-help">🔘 اضغط مطولاً على الزر SW1 في اللوحة لتجربته.</p>' : '') + (inp.includes('light') ? `<label>☀️ إضاءة الغرفة: <b id="shLightV">${Math.round(S.inputs.light * 100)}%</b></label><input id="shLight" type="range" min="0" max="1" step="0.01" value="${S.inputs.light}" />` : '');
        $('#shLight')?.addEventListener('input', (e) => { S.inputs.light = +e.target.value; $('#shLightV').textContent = Math.round(S.inputs.light * 100) + '%'; });
      }
    }
    // قائمة النقاط
    const done = S.joints.filter((x) => x.score != null);
    $('#shAvg').textContent = done.length ? `المتوسط ${Math.round(done.reduce((a, b) => a + b.score, 0) / done.length)} • ${done.length}/${S.joints.length}` : `0/${S.joints.length}`;
    const html = S.joints.map((x) => {
      const g = x.grade ? GRADE[x.grade] : null;
      const first = x.items.find((f) => f.level !== 'target');
      return `<li data-j="${x.i}"><span>${x.label}</span>${g ? `<span class="gchip ${g[1]}">${g[0]}</span>` : `<span class="gchip">${x.molten ? '🔥' : '—'}</span>`}<b>${x.score ?? ''}</b><span>${first ? esc(first.msg) : x.score != null ? 'مخروط مقعّر لامع ✨' : ''}</span></li>`;
    }).join('');
    if (html !== listSig) { listSig = html; $('#shList').innerHTML = html; $$('#shList [data-j]').forEach((li) => (li.onclick = () => { S.setTool('inspect'); S.inspect(S.joints[+li.dataset.j]); })); }
  });
  let listSig = '';
  // ——— لوحة المفاتيح
  function key(e, down) {
    if (e.target.closest?.('.cm-editor, textarea, input, select')) return false;
    if (e.code === 'Space' || e.key === 'f') { e.preventDefault(); setFeed(down); return true; }
    if (!down) return false;
    const t = TOOLS.find((x) => x.key === e.key); if (t) { S.setTool(t.id); return true; }
    if (e.key === '+' || e.key === '=') { setT(S.setTemp + 5); return true; }
    if (e.key === '-') { setT(S.setTemp - 5); return true; }
    if (e.key === 'w') { S.wipeSponge(); return true; }
    if (e.key === 'Escape') { S.inspect(null); S.flyTo('work'); return true; }
    return false;
  }
  return { setFeed, key, openIPC, projects: PROJECTS };
}
