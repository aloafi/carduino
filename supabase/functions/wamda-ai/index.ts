// ومضة AI — Supabase Edge Function (Deno)
// مهمتان: (1) مدرّب محادثة يرى دائرة المستخدم (بث SSE)، (2) «ابنِ فكرتي»: يحوّل فكرة المستخدم إلى
// كتل دائرة جاهزة + كود أردوينو، والموقع يرتّبها على البريدبورد ويوجّه المستخدم بصرياً.
// المفتاح: سر ANTHROPIC_API_KEY أو المخزن في Vault عبر wordly_ai_key — لا يصل للمتصفح أبداً.

const SUPABASE_URL = Deno.env.get('SUPABASE_URL') ?? ''
const SERVICE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
const MODEL_CHAT = Deno.env.get('WAMDA_CHAT_MODEL') ?? 'claude-sonnet-5-5'
const MODEL_BUILD = Deno.env.get('WAMDA_BUILD_MODEL') ?? 'claude-sonnet-5-5'
const IP_CAP = 200 // طلبات لكل جهاز يومياً
const MAX_BODY = 60_000

let cachedKey = Deno.env.get('ANTHROPIC_API_KEY') ?? ''
async function apiKey(): Promise<string> {
  for (let i = 0; i < 2 && !cachedKey && SERVICE_KEY; i++) {
    const r = await fetch(`${SUPABASE_URL}/rest/v1/rpc/wordly_ai_key`, {
      method: 'POST',
      headers: { apikey: SERVICE_KEY, Authorization: `Bearer ${SERVICE_KEY}`, 'Content-Type': 'application/json' },
      body: '{}',
    })
    if (r.ok) cachedKey = String((await r.json()) ?? '')
    else console.error('key lookup failed', r.status)
  }
  return cachedKey
}

const allowed = (o: string) =>
  o === 'https://carduino-eight.vercel.app' ||
  (o.startsWith('https://carduino-') && o.endsWith('.vercel.app')) ||
  o.startsWith('http://localhost:') ||
  o.startsWith('http://127.0.0.1:')

function cors(origin: string | null, type = 'application/json') {
  return {
    'Access-Control-Allow-Origin': origin && allowed(origin) ? origin : 'https://carduino-eight.vercel.app',
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'content-type, apikey, authorization, x-client-info',
    Vary: 'Origin',
    'Content-Type': type,
    'Cache-Control': 'no-store',
  }
}

async function withinCap(key: string, cap: number): Promise<boolean> {
  if (!SERVICE_KEY) return true
  try {
    const r = await fetch(`${SUPABASE_URL}/rest/v1/rpc/wordly_ai_hit`, {
      method: 'POST',
      headers: { apikey: SERVICE_KEY, Authorization: `Bearer ${SERVICE_KEY}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ p_key: key, p_cap: cap }),
    })
    return r.ok ? (await r.json()) === true : true
  } catch {
    return true
  }
}

// ———————————————————————————— المدرّب
const CHAT = `أنت «ومضة AI»، مدرّب إلكترونيات داخل مختبر ثلاثي الأبعاد (بريدبورد، أردوينو أونو، راسبيري باي 4، وحدات، لحام).
تتكلم بالعربية بلهجة سعودية بيضاء واضحة، والمصطلحات التقنية بالإنجليزية بين قوسين عند الحاجة.
يصلك «سياق المختبر» الفعلي: القطع وأماكنها، العُقد، نتائج المحاكاة، الكود، الأخطاء، وبيانات اللحام.

أسلوبك بصري ومختصر جداً:
- ابدأ بالجواب مباشرة، بلا مقدمات ولا خاتمات.
- 2 إلى 6 نقاط قصيرة (12 كلمة بالكثير للنقطة). استخدم رمزاً واحداً في أول النقطة عند الفائدة (✅ ⚠️ 🔌 💡 🔧).
- سمِّ القطعة والفتحة بالضبط (مثل: LED1 في e12، سلك من D9 إلى a10) حتى يشوفها المستخدم.
- كود فقط عند الحاجة، والسطر المصحح فقط في كتلة كود.
- إذا طلب بناء مشروع جديد من فكرة، قل له باختصار يضغط زر «✨ ابنِ فكرتي» وأعطه وصفاً جاهزاً يكتبه.
اعتمد على السياق لا التخمين: الدائرة مغلقة؟ اتجاه الـLED؟ الطرفين في نفس العمود؟ المنفذ في الكود يطابق التوصيل؟ الأرضي مشترك؟
السلامة: نبّه على تجاوز 40mA لمنفذ الأردوينو، 5V على منافذ الراسبيري، القصر، وحرارة وأبخرة اللحام.
في اللحام قيّم حسب IPC‑A‑610 الفئة 2 من بيانات النقاط (grade, rel, wet, fill, angle, preheatSeconds) واربط كل عيب بسببه وتصحيحه.`

// ———————————————————————————— ابنِ فكرتي
const BUILD = `You design beginner-to-intermediate Arduino Uno projects for «ومضة», a 3D electronics lab.
The user describes an idea (usually in Arabic). You pick ready-made circuit BLOCKS and write the Arduino code.
The app places every block on a 30-column breadboard and wires it to the Arduino automatically, then guides the user visually step by step. So you never output coordinates — only blocks, pins and code.

Board: Arduino Uno, 5V logic. Digital pins 2–13 (never 0 or 1). PWM pins: 3, 5, 6, 9, 10, 11. Analog inputs A0–A3 (A4/A5 are reserved for the LCD I2C bus).

BLOCKS (use the exact field names):
- {"kind":"led","pin":<2-13>,"color":"red|green|yellow|blue|white"} — LED with a 220Ω resistor to GND. HIGH = on. For fading/brightness use a PWM pin with analogWrite.
- {"kind":"button","pin":<2-13>} — push button to GND. Code MUST use pinMode(pin, INPUT_PULLUP); pressed reads LOW.
- {"kind":"buzzer","pin":<2-13>} — active buzzer to GND. digitalWrite HIGH = beep; tone(pin, freq[, ms]) / noTone(pin) also work.
- {"kind":"pot","pin":"A0-A3"} — potentiometer between 5V and GND, wiper on the pin. analogRead 0–1023.
- {"kind":"ldr","pin":"A0-A3"} — light sensor (LDR from 5V, 10kΩ to GND). More light = higher analogRead.
- {"kind":"tmp36","pin":"A0-A3"} — temperature module. celsius = (analogRead(pin) * 5.0 / 1023.0 - 0.5) * 100.0
- {"kind":"pir","pin":<2-13>} — PIR motion module. digitalRead HIGH = motion.
- {"kind":"servo","pin":<2-13>} — SG90 servo. #include <Servo.h>, Servo s; s.attach(pin); s.write(0..180).
- {"kind":"ultrasonic","trig":<2-13>,"echo":<2-13>} — HC-SR04. digitalWrite(trig, LOW); delayMicroseconds(2); digitalWrite(trig, HIGH); delayMicroseconds(10); digitalWrite(trig, LOW); long d = pulseIn(echo, HIGH); int cm = d / 58;
- {"kind":"lcd"} — 16x2 LCD over I2C (A4/A5), address 0x27. #include <LiquidCrystal_I2C.h>, LiquidCrystal_I2C lcd(0x27, 16, 2); lcd.init(); lcd.backlight(); lcd.setCursor(col, row); lcd.print(x); lcd.clear().

LIMITS: at most 6 led, 3 button, 1 buzzer, 2 servo, 1 ultrasonic, 1 lcd, 1 pir, and at most 4 analog blocks (pot+ldr+tmp36). Every pin used once. Prefer the fewest blocks that make the idea work.
Add a "label" (1–2 Arabic words, e.g. "أحمر", "زر التشغيل") to each block when it helps the user tell blocks apart.

CODE: plain Arduino C++ that our simulator runs. Allowed: setup/loop, your own functions, int/long/float/bool/byte/char/String, arrays, if/else/for/while/switch, pinMode, digitalWrite, digitalRead, analogWrite, analogRead, delay, delayMicroseconds, millis, micros, pulseIn, tone, noTone, map, constrain, random, randomSeed, abs, min, max, Serial.begin/print/println, Servo, LiquidCrystal_I2C. Nothing else (no other libraries, no interrupts, no attachInterrupt, no PROGMEM, no sprintf). Keep it under 70 lines, clean and well named, with short Arabic comments. Use #define or const int for pins matching the blocks exactly. Call Serial.begin(9600) and print something useful.

If the idea needs hardware we do not have (WiFi, motors with drivers, GPS, cameras, phones), build the closest version with these blocks and say so in "note".
Answer with JSON only, exactly:
{"title": string (≤ 5 Arabic words), "emoji": string (one emoji), "summary": string (≤ 18 Arabic words, what it does), "blocks": [...], "code": string, "tips": string[] (≤ 3 items, ≤ 12 Arabic words each, how to try it in the simulator, e.g. "اضغط الزر وشوف الـLED"), "note": string (≤ 20 Arabic words or "")}`

const str = (v: unknown, max: number) => (typeof v === 'string' ? v.trim().slice(0, max) : '')

function parse(text: string): Record<string, unknown> | null {
  const a = text.indexOf('{')
  const b = text.lastIndexOf('}')
  if (a < 0 || b <= a) return null
  try {
    return JSON.parse(text.slice(a, b + 1))
  } catch {
    return null
  }
}

async function anthropic(key: string, body: Record<string, unknown>): Promise<Response> {
  const request = JSON.stringify(body)
  let r: Response | null = null
  for (let attempt = 0; attempt < 3; attempt++) {
    r = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: { 'x-api-key': key, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' },
      body: request,
    })
    if (r.status !== 429 && r.status !== 529 && r.status < 500) break
    if (attempt < 2) {
      await r.body?.cancel()
      await new Promise((ok) => setTimeout(ok, 900 * (attempt + 1) + Math.random() * 400))
    }
  }
  return r!
}

Deno.serve(async (req) => {
  const origin = req.headers.get('origin')
  const headers = cors(origin)
  const reply = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers })
  if (req.method === 'OPTIONS') return new Response('ok', { headers })
  if (origin && !allowed(origin)) return reply(403, { error: 'origin' })
  const key = await apiKey()
  if (req.method === 'GET') return reply(200, { ok: true, key: !!key, chat: MODEL_CHAT, build: MODEL_BUILD })
  if (req.method !== 'POST') return reply(405, { error: 'method' })
  if (!key) return reply(503, { error: 'no_key' })

  const raw = await req.text()
  if (raw.length > MAX_BODY) return reply(413, { error: 'size' })
  let body: { mode?: string; messages?: { role: string; content: string }[]; context?: string; idea?: string; previous?: unknown }
  try {
    body = JSON.parse(raw)
  } catch {
    return reply(400, { error: 'json' })
  }
  const ip = (req.headers.get('x-forwarded-for') ?? '').split(',')[0].trim() || 'unknown'
  if (!(await withinCap(`wamda:ip:${ip}`, IP_CAP))) return reply(429, { error: 'rate' })

  try {
    if (body.mode === 'ping') {
      const r = await anthropic(key, { model: MODEL_CHAT, max_tokens: 8, messages: [{ role: 'user', content: 'قل: جاهز' }] })
      const t = await r.text()
      return reply(r.ok ? 200 : 502, { ok: r.ok, status: r.status, sample: r.ok ? (JSON.parse(t).content?.[0]?.text ?? '') : t.slice(0, 200) })
    }

    if (body.mode === 'chat') {
      const msgs = (Array.isArray(body.messages) ? body.messages : []).slice(-14)
        .filter((m) => (m.role === 'user' || m.role === 'assistant') && typeof m.content === 'string' && m.content.trim())
        .map((m) => ({ role: m.role, content: m.content.slice(0, 6000) }))
      while (msgs.length && msgs[0].role !== 'user') msgs.shift()
      if (!msgs.length || msgs[msgs.length - 1].role !== 'user') return reply(400, { error: 'no_message' })
      const last = msgs[msgs.length - 1]
      last.content = `<سياق_المختبر>\n${String(body.context ?? '').slice(0, 16000)}\n</سياق_المختبر>\n\n${last.content}`
      const r = await anthropic(key, { model: MODEL_CHAT, max_tokens: 900, system: CHAT, messages: msgs, stream: true })
      if (!r.ok || !r.body) {
        console.error('anthropic chat', r.status, (await r.text()).slice(0, 300))
        return reply(502, { error: r.status === 401 ? 'bad_key' : r.status === 429 ? 'rate' : 'upstream' })
      }
      return new Response(r.body, { status: 200, headers: { ...cors(origin, 'text/event-stream; charset=utf-8'), Connection: 'keep-alive' } })
    }

    if (body.mode === 'build') {
      const idea = str(body.idea, 1200)
      if (!idea) return reply(400, { error: 'no_idea' })
      const prev = body.previous ? `\n\nPrevious version of this project (the user wants to change it):\n${JSON.stringify(body.previous).slice(0, 9000)}` : ''
      const r = await anthropic(key, {
        model: MODEL_BUILD,
        max_tokens: 6000,
        system: BUILD,
        messages: [{ role: 'user', content: `Idea:\n${idea}${prev}\n\nReply with the JSON object only.` }],
      })
      if (!r.ok) {
        console.error('anthropic build', r.status, (await r.text()).slice(0, 300))
        return reply(502, { error: r.status === 401 ? 'bad_key' : r.status === 429 ? 'rate' : 'upstream' })
      }
      const data = await r.json()
      const text = (data.content ?? []).filter((c: { type?: string }) => c.type === 'text').map((c: { text?: string }) => c.text ?? '').join('')
      const j = parse(text)
      if (!j || !Array.isArray(j.blocks) || typeof j.code !== 'string') {
        console.error('format', data.stop_reason, text.slice(0, 500))
        return reply(502, { error: 'format' })
      }
      return reply(200, {
        title: str(j.title, 80), emoji: str(j.emoji, 8), summary: str(j.summary, 240),
        blocks: (j.blocks as unknown[]).slice(0, 16), code: str(j.code, 12000),
        tips: (Array.isArray(j.tips) ? j.tips : []).map((t) => str(t, 120)).filter(Boolean).slice(0, 3),
        note: str(j.note, 240),
      })
    }
    return reply(400, { error: 'mode' })
  } catch (e) {
    console.error('ai error', e)
    return reply(502, { error: 'upstream' })
  }
})
