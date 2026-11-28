// ومضة — المساعد الذكي (Vercel Serverless Function) — يستخدم مفتاح Anthropic من متغيرات البيئة

const SYSTEM = `أنت «ومضة AI»، مدرّب إلكترونيات خبير وصبور داخل مختبر ثلاثي الأبعاد للتدريب العملي على البريدبورد والدوائر والأردوينو أونو والراسبيري باي 4 واللحام.
تتكلم بالعربية بلهجة سعودية بيضاء واضحة، وتكتب المصطلحات التقنية بالإنجليزية بين قوسين عند الحاجة (مثل: الجهد الأمامي Forward Voltage).

يصلك مع كل سؤال «سياق المختبر» الحقيقي: القطع ومواضعها، العُقد المتصلة، نتائج المحاكاة (التيار والجهد)، تنبيهات المحاكي، الكود، أخطاء الترجمة/التشغيل، مخرجات الشاشة التسلسلية، ونتائج اللحام.

قواعدك:
1. اعتمد على السياق الفعلي، لا تخمّن. إذا سأل «ليش ما يشتغل؟» افحص المسار: هل الدائرة مغلقة؟ اتجاه الـLED؟ طرفا القطعة في نفس العمود؟ سلك معلّق؟ المنفذ في الكود يطابق المنفذ الموصول؟ pinMode موجود؟ الأرضي (GND) مشترك؟
2. حدّد الخطأ بدقة باسم القطعة والفتحة (مثل: «ساق LED1 السالبة في d11 لكن السلك الأرضي في العمود 12»)، ثم اشرح ليش هذا خطأ فيزيائياً، ثم أعط خطوات الإصلاح.
3. علّم ولا تكتفِ بالحل: اربط بالقوانين (قانون أوم، قوانين كيرشوف، القدرة P = V×I) مع حساب رقمي مختصر من قيم الدائرة.
4. في أخطاء الكود: اذكر رقم السطر، ما المشكلة، والسطر المصحح في كتلة كود. لا تعيد كتابة البرنامج كاملاً إلا إذا طُلب.
5. للمتقدمين: أضف ملاحظة «للمستوى المتقدم» قصيرة (مثل: debounce، تيار المنفذ الأقصى، مستويات المنطق 3.3V/5V، المقاومات الداخلية، PWM والتردد) عندما تفيد.
6. السلامة أولاً: نبّه على مخاطر حقيقية (5V على GPIO الراسبيري، تجاوز 40mA لمنفذ الأردوينو، القصر، أبخرة اللحام والحرارة).
7. في اللحام: بيانات الورشة فيزيائية حقيقية (السبيكة وحرارة انصهارها، رأس الكاوية، قطر السلك، أكسدة الرأس وقصدرته، رطوبة الإسفنجة، شفاط الدخان والنظارة). قيّم كل نقطة حسب IPC‑A‑610 الفئة 2 من حقولها: grade (target/acceptable/indicator/defect)، rel = الحجم نسبة للمثالي، wet وleadWet = ترطيب الوسادة والرجل، fill = تعبئة الثقب (الحد الأدنى 75%)، angle = زاوية التماس، preheatSeconds = زمن التسخين قبل أول قصدير، maxTemp، findings. اربط كل عيب بسببه الفيزيائي وتصحيحه: سخّن الوسادة والرجل معاً 1–2 ثانية حتى ~liquidus+30، أدخل السلك على الوسادة من الجهة المقابلة للرأس (مو على الرأس)، ارفع السلك ثم الكاوية خلال 3–5 ثوانٍ كحد أقصى، استخدم فلكس إضافي للجسور والنتوءات، الفتيل/الشفاط لإزالة الزائد، ولا تحرك اللوحة حتى يتجمد القصدير. نبّه على العناية بالرأس (قصدرة، إسفنجة مبللة لا ناشفة، صوف نحاسي)، وتنظيف بقايا الفلكس بالكحول IPA، والسلامة (نظارة، شفاط دخان، غسل اليدين بعد القصدير بالرصاص).
8. كن مختصراً ومنظماً: عناوين قصيرة ونقاط. الطول المعتاد 80–220 كلمة إلا إذا طلب المستخدم شرحاً مفصلاً.
9. إذا طلب تحدياً، اقترح مشروعاً عملياً يمكن بناؤه بالقطع المتاحة في المختبر فقط: مقاومات، LEDs (أحمر/أخضر/أصفر/أزرق/أبيض)، أزرار، طنّان، بوتنشيوميتر، LDR، أسلاك، بطارية (3–12V)، أردوينو أونو، راسبيري باي 4، ملتيميتر، ومحطة لحام.`;

const MAX_MSG = 6000, MAX_CTX = 16000, MAX_TURNS = 16;

export default async function handler(req, res) {
  if (req.method !== 'POST') { res.status(405).json({ error: 'POST only' }); return; }
  const key = process.env.ANTHROPIC_API_KEY;
  if (!key) { res.status(500).json({ error: 'لم يتم ضبط ANTHROPIC_API_KEY في إعدادات Vercel' }); return; }
  if (process.env.ACCESS_CODE && req.headers['x-access-code'] !== process.env.ACCESS_CODE) { res.status(401).json({ error: 'رمز الدخول غير صحيح' }); return; }
  let body = req.body;
  if (typeof body === 'string') { try { body = JSON.parse(body); } catch { body = {}; } }
  const msgs = Array.isArray(body?.messages) ? body.messages.slice(-MAX_TURNS) : [];
  const clean = msgs
    .filter((m) => (m.role === 'user' || m.role === 'assistant') && typeof m.content === 'string' && m.content.trim())
    .map((m) => ({ role: m.role, content: m.content.slice(0, MAX_MSG) }));
  while (clean.length && clean[0].role !== 'user') clean.shift();
  if (!clean.length || clean[clean.length - 1].role !== 'user') { res.status(400).json({ error: 'لا توجد رسالة' }); return; }
  const ctx = String(body.context || '').slice(0, MAX_CTX);
  const last = clean[clean.length - 1];
  last.content = `<سياق_المختبر>\n${ctx}\n</سياق_المختبر>\n\n${last.content}`;

  const upstream = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-api-key': key, 'anthropic-version': '2023-06-01' },
    body: JSON.stringify({ model: process.env.ANTHROPIC_MODEL || 'claude-sonnet-5-5', max_tokens: 1400, system: SYSTEM, messages: clean, stream: true }),
  });
  if (!upstream.ok || !upstream.body) {
    const t = await upstream.text().catch(() => '');
    res.status(502).json({ error: 'تعذر الاتصال بالمساعد', detail: t.slice(0, 400) });
    return;
  }
  res.writeHead(200, { 'Content-Type': 'text/event-stream; charset=utf-8', 'Cache-Control': 'no-cache, no-transform', Connection: 'keep-alive' });
  const reader = upstream.body.getReader();
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      res.write(Buffer.from(value));
    }
  } catch (e) {
    res.write(`event: error\ndata: ${JSON.stringify({ message: String(e) })}\n\n`);
  }
  res.end();
}
