// ومضة — عميل الذكاء الاصطناعي (دالة wamda-ai على Supabase). المفتاح في أسرار Supabase ولا يصل للمتصفح.
export const AI_URL = 'https://lsvzudrcmjxeerarfevw.supabase.co/functions/v1/wamda-ai';

export interface ChatMsg { role: 'user' | 'assistant'; content: string }

const ERR: Record<string, string> = {
  rate: 'وصلت الحد اليومي للمساعد — جرّب بعد شوي',
  no_key: 'المساعد غير مهيأ حالياً',
  bad_key: 'مفتاح المساعد غير صالح',
  upstream: 'المساعد مشغول — جرّب مرة ثانية',
  format: 'رد المساعد ما اكتمل — جرّب مرة ثانية',
  origin: 'هذا النطاق غير مسموح له',
};
async function fail(res: Response): Promise<never> {
  const j = await res.json().catch(() => ({} as { error?: string }));
  throw new Error(ERR[j.error ?? ''] || `خطأ ${res.status}`);
}

/** محادثة مع بث الرد كلمة كلمة */
export async function chatStream(messages: ChatMsg[], context: string, onDelta: (t: string) => void, signal?: AbortSignal) {
  const res = await fetch(AI_URL, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ mode: 'chat', messages, context }), signal });
  if (!res.ok || !res.body) await fail(res);
  const reader = res.body!.getReader(); const dec = new TextDecoder(); let buf = '';
  for (;;) {
    const { done, value } = await reader.read(); if (done) break;
    buf += dec.decode(value, { stream: true });
    let k;
    while ((k = buf.indexOf('\n\n')) >= 0) {
      const ev = buf.slice(0, k); buf = buf.slice(k + 2);
      const data = ev.split('\n').filter((l) => l.startsWith('data:')).map((l) => l.slice(5).trim()).join('');
      if (!data) continue;
      let j: { type?: string; delta?: { text?: string }; error?: { message?: string } };
      try { j = JSON.parse(data); } catch { continue; }
      if (j.type === 'content_block_delta' && j.delta?.text) onDelta(j.delta.text);
      if (j.type === 'error') throw new Error(j.error?.message || 'خطأ');
    }
  }
}

export interface BuildPlan { title: string; emoji: string; summary: string; blocks: Record<string, unknown>[]; code: string; tips: string[]; note: string }
/** «ابنِ فكرتي»: فكرة نصية → كتل دائرة + كود */
export async function buildIdea(idea: string, previous?: unknown, signal?: AbortSignal): Promise<BuildPlan> {
  const res = await fetch(AI_URL, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ mode: 'build', idea, previous }), signal });
  if (!res.ok) await fail(res);
  return res.json();
}
