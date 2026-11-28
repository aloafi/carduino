// فحص مؤقت لاتصال المساعد (من الخادم): /api/ai-check  أو  /api/ai-check?ping=1
const URL_AI = 'https://lsvzudrcmjxeerarfevw.supabase.co/functions/v1/wamda-ai';
export default async function handler(req, res) {
  try {
    const health = await fetch(URL_AI).then((r) => r.json());
    let ping = null;
    if (req.query?.ping) ping = await fetch(URL_AI, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ mode: 'ping' }) }).then(async (r) => ({ status: r.status, body: await r.json().catch(() => null) }));
    let build = null;
    if (req.query?.build) build = await fetch(URL_AI, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ mode: 'build', idea: String(req.query.build).slice(0, 200) }) }).then(async (r) => ({ status: r.status, body: await r.json().catch(() => null) }));
    res.status(200).json({ health, ping, build });
  } catch (e) {
    res.status(500).json({ error: String(e) });
  }
}
