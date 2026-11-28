// ومضة — موجّه بسيط على الـhash: #uno، #bpBench، #p=<مشروع مضغوط>
type Handler = (m: RegExpMatchArray) => boolean | void;
const routes: { re: RegExp; fn: Handler }[] = [];

export function route(re: RegExp, fn: Handler): void { routes.push({ re, fn }); }

/** يرجّع true لو مسار طابق وتعامل معه */
export function dispatch(hash = location.hash.slice(1)): boolean {
  for (const r of routes) { const m = hash.match(r.re); if (m && r.fn(m) !== false) return true; }
  return false;
}
export function startRouter(): boolean { window.addEventListener('hashchange', () => dispatch()); return dispatch(); }
export function setHash(h: string, push = false): void {
  const url = location.pathname + location.search + (h ? '#' + h : '');
  if (push) history.pushState(null, '', url); else history.replaceState(null, '', url);
}
