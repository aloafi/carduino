// ومضة — تخزين محلي آمن (مفاتيح بالبادئة wamda:)
const P = 'wamda:';
export const store = {
  get<T>(k: string, d: T): T {
    try { const v = localStorage.getItem(P + k); return v == null ? d : (JSON.parse(v) as T); } catch { return d; }
  },
  set(k: string, v: unknown): void {
    try { localStorage.setItem(P + k, JSON.stringify(v)); } catch { /* المساحة ممتلئة أو وضع خاص */ }
  },
  remove(k: string): void { try { localStorage.removeItem(P + k); } catch { /* */ } },
};
