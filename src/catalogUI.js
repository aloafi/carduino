// ومضة — كتالوج القطع: بطاقات بمعاينات ثلاثية الأبعاد حقيقية، بحث، وفئات.
// البطاقة تنفّذ نفس فعل زر الشريط (ما في قطع شكلية بدون سلوك).
import * as THREE from 'three';
import { CATALOG, CATS, QUALITY } from './core/catalog.js';
import { renderThumbs, cachedThumbs } from './core/thumbs.js';
import { makeResistor, makeLED, makeButton, makeBuzzer, makePot, makeLDR, makeWire } from './models.js';
import { buildModule } from './boards/modules.js';
import { makeMultimeter } from './props.js';
import { icon } from './core/icons';

const V = (x, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const MAKERS = {
  wire: { make: () => makeWire(V(-3), V(3), 'yellow'), view: [0.2, 0.8, 1] },
  resistor: { make: () => makeResistor(V(-2), V(2), 220), view: [0.3, 0.7, 1] },
  led: { make: () => makeLED(V(-0.5), V(0.5), 'red'), view: [0.5, 0.45, 1] },
  button: { make: () => makeButton(V(0, 0, -1.5), V(0, 0, 1.5)) },
  buzzer: { make: () => makeBuzzer(V(-1.5), V(1.5)) },
  pot: { make: () => makePot([V(-1), V(0), V(1)], 0.5) },
  ldr: { make: () => makeLDR(V(-0.5), V(0.5)), view: [0.4, 0.6, 1] },
};
MAKERS.meter = { make: () => makeMultimeter(), view: [0.15, 1, 0.75] };
for (const id of ['servo', 'hcsr04', 'lcd', 'tmp36', 'pir']) MAKERS[id] = { make: () => buildModule(id), view: [0.35, 0.9, 0.9] };
const ICON = { wire: 'cable', resistor: 'resistor', led: 'led', button: 'button', buzzer: 'buzzer', pot: 'pot', ldr: 'ldr', servo: 'servo', hcsr04: 'radar', lcd: 'monitor', tmp36: 'temp', pir: 'motion', meter: 'meter' };
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

export function initCatalog(app) {
  let thumbs = cachedThumbs() || {};
  const btnFor = (c) => document.querySelector(c.kind === 'mod' ? `#palette [data-mod="${c.id}"]` : `#palette [data-tool="${c.id}"]`);
  // اللوحة المنبثقة
  const pop = document.createElement('div'); pop.id = 'catalog'; pop.className = 'panel hidden';
  pop.innerHTML = `<div class="ct-head"><div class="ct-search">${icon('inspect')}<input id="ctQ" type="search" placeholder="ابحث عن قطعة…" autocomplete="off"/></div><button class="mini-btn" id="ctClose" title="إغلاق">✕</button></div>
    <div class="ct-cats" id="ctCats"><button data-cat="" class="on">الكل</button><button data-cat="fav">★ المفضلة</button><button data-cat="recent">الأخيرة</button>${Object.entries(CATS).map(([k, v]) => `<button data-cat="${k}">${v}</button>`).join('')}</div>
    <div class="ct-grid" id="ctGrid"></div><div class="ct-info" id="ctInfo"></div>`;
  document.getElementById('stage').appendChild(pop);
  const opener = document.createElement('button'); opener.id = 'btnCatalog'; opener.title = 'كل القطع (بحث)'; opener.innerHTML = `${icon('layers')}<span>كل القطع</span>`;
  document.getElementById('palette').prepend(opener);
  let cat = '', q = '';
  const ls = (k, d) => { try { return JSON.parse(localStorage.getItem(k) || 'null') ?? d; } catch { return d; } };
  const save = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* */ } };
  let recent = ls('cat-recent', []), favs = new Set(ls('cat-favs', []));
  const img = (id) => (thumbs[id] ? `<img src="${thumbs[id]}" alt="" draggable="false"/>` : `<span class="ct-load">${icon(ICON[id] || 'chip')}</span>`);
  const active = () => app.lab.tool;
  function render() {
    const words = q.trim().toLowerCase();
    const base = cat === 'recent' ? recent.map((id) => CATALOG.find((c) => c.id === id)).filter(Boolean) : CATALOG;
    const list = base.filter((c) => (!cat || cat === 'recent' || (cat === 'fav' ? favs.has(c.id) : c.cat === cat)) && (!words || (c.name + ' ' + c.desc + ' ' + (c.tags || '') + ' ' + c.id).toLowerCase().includes(words)));
    document.getElementById('ctGrid').innerHTML = list.length ? list.map((c) => `<button class="ct-card${active() === c.id ? ' on' : ''}" data-id="${c.id}" title="${esc(c.desc)}"><span class="ct-fav${favs.has(c.id) ? ' on' : ''}" data-fav="${c.id}" title="مفضلة">★</span><span class="ct-img">${img(c.id)}</span><b>${esc(c.name)}</b><small>${CATS[c.cat]}</small></button>`).join('') : (cat === 'fav' && !q ? `<div class="ct-empty">★<b>ما عندك مفضلة بعد</b><small>اضغط النجمة على أي قطعة</small></div>` : cat === 'recent' && !q ? `<div class="ct-empty">${icon('layers')}<b>ما استخدمت قطع من هنا بعد</b></div>` : `<div class="ct-empty">${icon('inspect')}<b>ما لقينا «${esc(q)}»</b><small>جرّب: مقاومة، حساس، شاشة</small></div>`);
  }
  function info(c) {
    document.getElementById('ctInfo').innerHTML = `<div class="ci-top"><span class="ct-img">${img(c.id)}</span><div><b>${esc(c.name)}</b><p>${esc(c.desc)}</p></div></div>
      <div class="ci-row"><span>الأطراف</span><div>${c.pins.map((p) => `<code>${esc(p)}</code>`).join('')}</div></div>
      <div class="ci-row"><span>في المحاكي</span><div>${esc(c.sim)}</div></div>
      <div class="ci-row"><span>النموذج</span><div><i class="q-badge q-${c.quality}">${c.quality} · ${QUALITY[c.quality]}</i> ${esc(c.model)}</div></div>`;
  }
  const open = () => { pop.classList.remove('hidden'); opener.classList.add('active'); render(); info(CATALOG.find((c) => c.id === active()) || CATALOG[1]); setTimeout(() => document.getElementById('ctQ').focus(), 30); };
  const close = () => { pop.classList.add('hidden'); opener.classList.remove('active'); };
  opener.onclick = () => (pop.classList.contains('hidden') ? open() : close());
  document.getElementById('ctClose').onclick = close;
  document.getElementById('ctQ').oninput = (e) => { q = e.target.value; render(); };
  document.getElementById('ctCats').onclick = (e) => { const b = e.target.closest('[data-cat]'); if (!b) return; cat = b.dataset.cat; document.querySelectorAll('#ctCats button').forEach((x) => x.classList.toggle('on', x === b)); render(); };
  const grid = document.getElementById('ctGrid');
  grid.addEventListener('pointerover', (e) => { const b = e.target.closest('.ct-card'); if (b) info(CATALOG.find((c) => c.id === b.dataset.id)); });
  grid.onclick = (e) => {
    const fv = e.target.closest('[data-fav]');
    if (fv) { const id = fv.dataset.fav; favs.has(id) ? favs.delete(id) : favs.add(id); save('cat-favs', [...favs]); render(); return; }
    const b = e.target.closest('.ct-card'); if (!b) return;
    recent = [b.dataset.id, ...recent.filter((x) => x !== b.dataset.id)].slice(0, 8); save('cat-recent', recent); const c = CATALOG.find((x) => x.id === b.dataset.id); btnFor(c)?.click(); render(); if (innerWidth < 700) close(); };
  addEventListener('keydown', (e) => { if (e.key === 'Escape') close(); });
  app.lab.on('tool', () => { if (!pop.classList.contains('hidden')) render(); });

  // صور الشريط الجانبي: من التخزين فوراً، أو نرسمها بعد ما يهدأ التحميل
  function applyPalette() {
    for (const c of CATALOG) { const b = btnFor(c); const i = b?.querySelector('i'); if (i && thumbs[c.id] && !i.querySelector('img')) { i.innerHTML = `<img class="pal-thumb" src="${thumbs[c.id]}" alt="" draggable="false"/>`; b.classList.add('has-thumb'); } }
    if (!pop.classList.contains('hidden')) render();
  }
  const need = Object.keys(MAKERS).some((k) => !thumbs[k]);
  if (!need) applyPalette();
  else (window.requestIdleCallback || ((f) => setTimeout(f, 1200)))(() => { thumbs = renderThumbs(Object.entries(MAKERS).map(([key, m]) => ({ key, ...m }))); applyPalette(); }, { timeout: 3000 });
  return { open, close };
}
