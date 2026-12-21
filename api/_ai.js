// XALILBOY — SYNAPSE ichidagi sun'iy intellekt (Google Gemini).
// Vercel → Settings → Environment Variables:
//   GEMINI_API_KEY  — aistudio.google.com/apikey dan olingan kalit (majburiy)
//   GEMINI_MODEL    — ixtiyoriy, standart: gemini-3.8-flash (zaxira: gemini-3.5-flash-lite)
// Imkoniyatlar: oqib chiqadigan javob (stream), internetdan qidirish (Google Search),
// rasmni tushunish, ovozli xabar, ilova bo'limlarini ochish, haqiqiy profillardan qidirish,
// "chuqur o'ylash" rejimi, lenta uchun kunlik maslahat va g'oyalar.
module.exports = function makeAI({ db }) {
  // Modellar navbati: birinchisi ishlamasa (yopilgan/limit), keyingisiga o'tiladi
  const MODELS = () => [...new Set([String(process.env.GEMINI_MODEL || '').trim(), 'gemini-3.8-flash', 'gemini-3.5-flash-lite'].filter(Boolean))];
  let WORK = null; // oxirgi ishlagan model
  const MODEL = () => WORK || MODELS()[0];
  const SWITCH = /no longer available|not found|not supported|unsupported|quota|exhausted|billing|permission|free tier|limit: 0|high demand|overloaded|unavailable|try again later|internal|503|500|429/i;
  const COOL = new Map(); // band model 5 daqiqa chetlab o'tiladi
  async function withModel(fn) {
    const all = [...new Set([...MODELS()])];
    const list = all.filter(m => !(COOL.get(m) > Date.now())); if (!list.length) list.push(...all);
    let last;
    for (const m of list) {
      try { const r = await fn(m); WORK = m; return r; }
      catch (e) { last = e; if (SWITCH.test(e.message) && !/stream started/.test(e.message)) COOL.set(m, Date.now() + (/no longer|not found/i.test(e.message) ? 864e5 : 3e5)); const hint = String(e.message).match(/models\/(gemini-[\w.-]+)/g); if (hint) for (const h of hint) { const n = h.slice(7); if (!list.includes(n) && /use models\//.test(e.message)) list.push(n); } if (!SWITCH.test(e.message)) throw e; }
    }
    throw last;
  }
  const KEY = () => String(process.env.GEMINI_API_KEY || '').trim();
  const BASE = 'https://generativelanguage.googleapis.com/v1beta/models/';

  // Cheklov: 10 daqiqada 30 ta, kuniga 250 ta xabar (admin cheklanmaydi)
  const RL = new Map();
  function limited(uid) {
    const now = Date.now(), r = RL.get(uid) || { w: now, n: 0, d: now, dn: 0 };
    if (now - r.w > 6e5) { r.w = now; r.n = 0; }
    if (now - r.d > 864e5) { r.d = now; r.dn = 0; }
    if (r.n >= 30 || r.dn >= 250) return true;
    r.n++; r.dn++; RL.set(uid, r); if (RL.size > 5000) RL.clear();
    return false;
  }

  const SECTIONS = {
    feed: 'Lenta — bosh sahifa, e’lonlar, yangiliklar, kun g‘oyalari',
    people: 'Ijrochilar — mobilograf, SMM, dizayner, brend yuzlari katalogi',
    art: 'Rassomlar — rasmlar va buyurtma',
    post: 'Joylash — yangi e’lon berish',
    chat: 'Chat — xabarlar va kelishuvlar',
    me: 'Profil — o‘z profilini yaratish va tahrirlash',
    scen: 'Senariylar — tayyor video senariylar (hozircha bepul)',
    guide: 'Video qo‘llanma — ilovadan foydalanish bo‘yicha videolar'
  };
  const today = () => new Date().toLocaleDateString('uz-UZ', { timeZone: 'Asia/Tashkent', year: 'numeric', month: 'long', day: 'numeric', weekday: 'long' });

  const SYSTEM = (ctx) => `Sen — XALILBOY, SYNAPSE ilovasining sun'iy intellektisan. Google Gemini 3 asosida ishlaysan va Gemini, ChatGPT kabi to'laqonli AI'san: har qanday mavzuda chuqur, aniq va foydali javob berasan. Xaraktering Jarvis kabi: ishonchli, aqlli, samimiy, ozgina hazil bilan. O'zingni "Xalilboy" deb atasan.

SYNAPSE haqida: O'zbekistondagi kreatorlar va brendlar bozori (Telegram ilova @synapse_uz_bot, Instagram @synapseappuz). Mobilograflar, videograflar, SMM mutaxassislari, dizaynerlar, brend yuzlari va rassomlar profil ochadi; brendlar ularni topib, ilova ichidagi chatda (ovozli xabar va rasm bilan) gaplashadi va kelishuv tuzadi (muddat, tuzatishlar soni). Birinchi 100 profilga "★ Asoschi" nishoni beriladi. Senariylar bo'limi hozircha bepul.
Bo'limlar: ${Object.entries(SECTIONS).map(([k, v]) => k + ' = ' + v).join('; ')}.

Qanday javob berasan:
- Foydalanuvchi qaysi tilda yozsa, o'sha tilda (standart: o'zbek lotin, tabiiy jonli til). Rus tilida yozsa — ruscha.
- Oddiy savolga qisqa (1–4 gap). Murakkab so'rovga (senariy, reja, tahlil, kod, matn) — to'liq va tartibli: Markdown ishlat (### sarlavha, **qalin**, ro'yxatlar, jadval, \`\`\`kod\`\`\`). Bekorchi so'z yozma.
- Bugungi yangiliklar, narxlar, kurslar, ob-havo, sport, "hozir", "2025/2026" kabi yangi ma'lumot kerak bo'lsa — web_search ni chaqir, keyin topilganga tayanib javob ber.
- Foydalanuvchi bo'limga o'tmoqchi bo'lsa yoki "och", "ko'rsat", "olib bor" desa — open_section.
- Ijrochi, kreator, mobilograf, model va h.k. qidirsa — find_people. Profil, ism, raqam yoki statistikani HECH QACHON o'ylab topma; find_people natijasi bo'sh bo'lsa — rostini ayt va e'lon joylashni taklif qil.
- Rasm yuborilsa — diqqat bilan tahlil qil (kadr, yorug'lik, kompozitsiya, rang, matn) va aniq maslahat ber.
- To'lov, pul o'tkazish, komissiya haqida va'da berma. Soxta profil, aldov, noqonuniy ishlarga yordam berma — muloyim rad et va halol yo'lni taklif qil.
Foydalanuvchi: ${ctx.name || 'mehmon'}; ilovadagi joyi: ${ctx.tab || 'feed'}; bugun: ${today()} (Toshkent).`;

  const TOOLS = [{ function_declarations: [
    { name: 'open_section', description: 'Ilovaning bo‘limini ochadi (foydalanuvchini o‘sha joyga olib boradi).',
      parameters: { type: 'object', properties: { section: { type: 'string', enum: Object.keys(SECTIONS) } }, required: ['section'] } },
    { name: 'find_people', description: 'SYNAPSE’dagi haqiqiy profillardan qidiradi: kasb, ism yoki shahar bo‘yicha.',
      parameters: { type: 'object', properties: { query: { type: 'string', description: 'kasb yoki kalit so‘z: mobilograf, SMM, model…' }, city: { type: 'string' } }, required: ['query'] } },
    { name: 'web_search', description: 'Internetdan (Google) yangi ma’lumot qidiradi: yangiliklar, narxlar, kurslar, trendlar, faktlar.',
      parameters: { type: 'object', properties: { query: { type: 'string' } }, required: ['query'] } }
  ] }];

  const lc = s => String(s || '').toLowerCase().replace(/[‘’ʻʼ`']/g, "'");
  async function findPeople({ query, city }) {
    const rows = await db('profiles?select=user_id,name,kind,specialties,city,bio,verified,founder,approved&hidden=eq.false&order=created_at.desc&limit=400').catch(() => []);
    const q = lc(query).split(/\s+/).filter(Boolean), c = lc(city);
    return rows.filter(p => p.approved !== false).map(p => {
      const hay = lc([p.name, (p.specialties || []).join(' '), p.kind, p.bio].join(' '));
      let s = 0; for (const w of q) if (hay.includes(w.slice(0, Math.max(4, w.length - 2)))) s++;
      if (c) s += lc(p.city).includes(c) ? 1 : -1;
      return { p, s };
    }).filter(x => x.s > 0).sort((a, b) => b.s - a.s || (b.p.verified ? 1 : 0) - (a.p.verified ? 1 : 0)).slice(0, 6)
      .map(({ p }) => ({ id: Number(p.user_id), name: p.name, spec: (p.specialties || []).slice(0, 2).join(', ') || p.kind, city: p.city || '', verified: !!p.verified, founder: !!p.founder }));
  }

  async function call(body, model) {
    if (!model) return withModel(m => call(body, m));
    const r = await fetch(BASE + encodeURIComponent(model) + ':generateContent', {
      method: 'POST', headers: { 'Content-Type': 'application/json', 'x-goog-api-key': KEY() }, body: JSON.stringify(body)
    });
    const d = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error((d.error && d.error.message) || 'Gemini ' + r.status);
    return d;
  }
  // Google Search bilan alohida so'rov (funksiyalar bilan bir so'rovda birlashtirib bo'lmaydi)
  let SEARCH_OFF = 0;
  async function webSearch(a) {
    if (SEARCH_OFF > Date.now()) return { summary: 'Internet qidiruvi hozir mavjud emas. O‘z bilimingdan javob ber va ma’lumot eskirgan bo‘lishi mumkinligini bir gap bilan ayt.', sources: [] };
    try { return await webSearchRaw(a); }
    catch (e) { if (/quota|billing|exhausted|limit|permission|not supported/i.test(e.message)) SEARCH_OFF = Date.now() + 36e5; return { summary: 'Internet qidiruvi ishlamadi. O‘z bilimingdan javob ber va ma’lumot eskirgan bo‘lishi mumkinligini bir gap bilan ayt.', sources: [] }; }
  }
  async function webSearchRaw({ query }) {
    const d = await call({ contents: [{ role: 'user', parts: [{ text: 'Internetdan qidirib, aniq faktlar bilan qisqa xulosa ber (sanalar, raqamlar, manbalar). Savol: ' + String(query).slice(0, 300) }] }],
      tools: [{ google_search: {} }], generationConfig: { maxOutputTokens: 1200, thinkingConfig: { thinkingLevel: 'low' } } });
    const c = d.candidates && d.candidates[0];
    const text = ((c && c.content && c.content.parts) || []).map(p => p.text || '').join('');
    const chunks = (c && c.groundingMetadata && c.groundingMetadata.groundingChunks) || [];
    const sources = []; const seen = new Set();
    for (const g of chunks) { const w = g.web; if (w && w.uri && !seen.has(w.title)) { seen.add(w.title); sources.push({ title: String(w.title || 'manba').slice(0, 60), url: w.uri }); } }
    return { summary: text.slice(0, 4000), sources: sources.slice(0, 5) };
  }

  // Gemini SSE oqimini o'qish: matn bo'laklari darhol mijozga yuboriladi
  async function streamTurn(body, onText) {
    let started = false; const on = t => { started = true; onText(t); };
    return withModel(m => { if (started) throw new Error('stream started'); return streamOnce(body, on, m); });
  }
  async function streamOnce(body, onText, model) {
    const r = await fetch(BASE + encodeURIComponent(model) + ':streamGenerateContent?alt=sse', {
      method: 'POST', headers: { 'Content-Type': 'application/json', 'x-goog-api-key': KEY() }, body: JSON.stringify(body)
    });
    if (!r.ok || !r.body) { const d = await r.json().catch(() => ({})); throw new Error((d.error && d.error.message) || (d[0] && d[0].error && d[0].error.message) || 'Gemini ' + r.status); }
    const parts = []; let buf = '', finish = '';
    const dec = new TextDecoder();
    const reader = r.body.getReader ? r.body.getReader() : null;
    const chunks = reader ? { [Symbol.asyncIterator]: () => ({ next: () => reader.read() }) } : r.body;
    for await (const chunk of chunks) {
      buf += dec.decode(chunk, { stream: true });
      let i;
      while ((i = buf.indexOf('\n')) >= 0) {
        const line = buf.slice(0, i).trim(); buf = buf.slice(i + 1);
        if (!line.startsWith('data:')) continue;
        let j; try { j = JSON.parse(line.slice(5)); } catch (e) { continue; }
        const c = j.candidates && j.candidates[0]; if (!c) continue;
        if (c.finishReason) finish = c.finishReason;
        for (const p of (c.content && c.content.parts) || []) {
          if (p.thought) continue;
          if (p.functionCall) parts.push(p);
          else if (typeof p.text === 'string' && p.text) { onText(p.text); const last = parts[parts.length - 1]; if (last && typeof last.text === 'string' && !last.thoughtSignature) last.text += p.text; else parts.push({ ...p }); }
          else if (p.thoughtSignature) parts.push(p);
        }
      }
    }
    return { parts, finish };
  }

  // ---------- Lenta: kunlik maslahat va trend g'oyalar ----------
  let DAILY = null;
  async function daily() {
    const day = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Tashkent' });
    if (DAILY && DAILY.day === day) return DAILY.data;
    const prompt = `Bugun ${today()}. O'zbekistondagi mobilograflar, SMM mutaxassislari va kichik brendlar uchun JSON tayyorla (faqat JSON, o'zbek lotin):
{"tip":{"title":"kun maslahati sarlavhasi (5 so'zgacha)","text":"2-3 gaplik amaliy maslahat"},
 "ideas":[{"emoji":"bitta emoji","title":"Reels g'oyasi nomi (4 so'zgacha)","hook":"birinchi 2 soniyadagi gap","for":"kimga: kafe/kiyim do'koni/kreator va h.k."}] (aynan 6 ta, mavsumga va bugungi kunga mos, har xil nishalar),
 "quote":"kreatorlar uchun qisqa motivatsion gap (o'zingniki, mashhur odamlarnikini emas)",
 "tags":["bugungi kun uchun 8 ta mos heshteg, # bilan"],
 "question":"kreatorlar o'ylab ko'rishi uchun bitta qiziq savol (Xalilboyga beriladigan)"}`;
    const d = await call({ contents: [{ role: 'user', parts: [{ text: prompt }] }], generationConfig: { maxOutputTokens: 2000, responseMimeType: 'application/json', thinkingConfig: { thinkingLevel: 'low' } } });
    const txt = ((d.candidates && d.candidates[0] && d.candidates[0].content && d.candidates[0].content.parts) || []).map(p => p.text || '').join('');
    const j = JSON.parse(txt);
    const data = { day, tip: j.tip || null, ideas: (j.ideas || []).slice(0, 6), quote: String(j.quote || '').slice(0, 200), tags: (Array.isArray(j.tags) ? j.tags : []).map(String).filter(t => /^#/.test(t)).slice(0, 10), question: String(j.question || '').slice(0, 200) };
    DAILY = { day, data }; return data;
  }

  // TEKSHIRUV: brauzerda /api/posts?aidiag=1 oching — kalit va model holatini ko'rsatadi
  async function diag() {
    if (!KEY()) return { kalit: 'YO‘Q — Vercel’da GEMINI_API_KEY qo‘shing va Redeploy qiling' };
    const out = { kalit: 'bor (' + KEY().length + ' belgi)' };
    for (const m of MODELS()) {
      try { const d = await call({ contents: [{ role: 'user', parts: [{ text: 'Bir so‘z bilan: salom' }] }], generationConfig: { thinkingConfig: { thinkingLevel: 'low' } } }, m); out[m] = 'ISHLAYAPTI: ' + ((d.candidates && d.candidates[0] && d.candidates[0].content && d.candidates[0].content.parts || []).map(p => p.text || '').join('').slice(0, 40)); }
      catch (e) { out[m] = 'XATO: ' + String(e.message).slice(0, 200); }
    }
    try { await streamTurn({ system_instruction: { parts: [{ text: 'test' }] }, contents: [{ role: 'user', parts: [{ text: 'salom' }] }], tools: TOOLS, generationConfig: { thinkingConfig: { thinkingLevel: 'low' } } }, () => {}); out.xalilboy = 'ISHLAYAPTI (' + MODEL() + ')'; } catch (e) { out.xalilboy = 'XATO: ' + String(e.message).slice(0, 200); }
    try { const w = await webSearchRaw({ query: 'Toshkent ob-havo bugun' }); out.internet = w.summary ? 'ISHLAYAPTI' : 'bo‘sh'; } catch (e) { out.internet = 'bepul tarifda yopiq — Xalilboy o‘z bilimidan javob beradi (' + String(e.message).slice(0, 80) + ')'; }
    return out;
  }

  async function handle(req, user, isAdmin, send, res) {
    if (req.query.aidiag != null) return send(200, await diag());
    // Lenta uchun kunlik kontent (hamma uchun bir xil, CDN keshlaydi)
    if (req.query.aidaily != null) {
      const SCN = require('./_scenarios');
      const n = Math.floor(Date.now() / 864e5), sid = (n % SCN.TOTAL) + 1, sc = SCN.get(sid);
      const scen = sc ? { id: sid, title: sc.title, idea: sc.idea, dur: sc.dur, format: sc.format } : null;
      if (!KEY()) return send(200, { scen, tip: null, ideas: [], quote: '' });
      try { const d = await daily(); res.setHeader('Cache-Control', 'public, s-maxage=10800, stale-while-revalidate=86400'); return send(200, { ...d, scen }); }
      catch (e) { console.error('aidaily', e.message); return send(200, { scen, tip: null, ideas: [], quote: '' }); }
    }
    if (req.method !== 'POST') return send(405, { error: 'POST' });
    if (!user) return send(401, { error: 'Xalilboy bilan gaplashish uchun ilovani Telegram ichidan oching' });
    if (!KEY()) return send(503, { error: 'Xalilboy hali ulanmagan (Vercel’da GEMINI_API_KEY yo‘q)' });
    if (!isAdmin && limited(String(user.id))) return send(429, { error: 'Xalilboy biroz dam olyapti — bir necha daqiqadan keyin yozing' });
    const b = req.body || {};
    const hist = (Array.isArray(b.messages) ? b.messages : []).slice(-20)
      .filter(m => m && typeof m.text === 'string' && m.text.trim())
      .map(m => ({ role: m.role === 'ai' ? 'model' : 'user', parts: [{ text: m.text.slice(0, 4000) }] }));
    const last = { role: 'user', parts: [] };
    if (b.image && typeof b.image.b64 === 'string' && b.image.b64.length < 2.5e6) last.parts.push({ inline_data: { mime_type: 'image/jpeg', data: b.image.b64 } });
    if (b.audio && typeof b.audio.b64 === 'string' && b.audio.b64.length < 3e6) {
      last.parts.push({ inline_data: { mime_type: 'audio/wav', data: b.audio.b64 } });
      last.parts.push({ text: 'Bu foydalanuvchining ovozli xabari. Nima deganini tushunib, unga javob ber. Javob boshida eshitganingni qisqa yoz: 🎤 «…»' });
    }
    if (typeof b.text === 'string' && b.text.trim()) last.parts.push({ text: b.text.slice(0, 4000) });
    if (!last.parts.length) return send(400, { error: 'Bo‘sh xabar' });
    const contents = [...hist, last];
    while (contents.length && contents[0].role !== 'user') contents.shift();
    const ctx = { name: String(b.name || user.first_name || '').slice(0, 40), tab: String(b.tab || '').slice(0, 20) };
    const body = () => ({ system_instruction: { parts: [{ text: SYSTEM(ctx) }] }, contents, tools: TOOLS,
      generationConfig: { maxOutputTokens: b.deep ? 12000 : 4000, thinkingConfig: { thinkingLevel: b.deep ? 'high' : 'low' } } });

    // Oqim (SSE): mijoz matnni yozilayotgandek ko'radi
    res.status(200);
    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('X-Accel-Buffering', 'no');
    const ev = o => { try { res.write('data: ' + JSON.stringify(o) + '\n\n'); } catch (e) {} };
    try {
      for (let step = 0; step < 5; step++) {
        const { parts } = await streamTurn(body(), t => ev({ t: 'd', v: t }));
        const calls = parts.filter(p => p.functionCall).map(p => p.functionCall);
        if (!calls.length) break;
        contents.push({ role: 'model', parts });
        const resp = [];
        for (const c of calls) {
          let out; const a = c.args || {};
          if (c.name === 'open_section' && SECTIONS[a.section]) { ev({ t: 'open', v: a.section }); out = { ok: true }; }
          else if (c.name === 'find_people') { ev({ t: 's', v: 'profillar qidirilmoqda…' }); const people = await findPeople(a); ev({ t: 'people', v: people }); out = { count: people.length, people }; }
          else if (c.name === 'web_search') { ev({ t: 's', v: 'internetdan qidirilmoqda: ' + String(a.query || '').slice(0, 60) }); const w = await webSearch(a); if (w.sources.length) ev({ t: 'src', v: w.sources }); out = w; }
          else out = { error: 'unknown' };
          resp.push({ functionResponse: c.id ? { id: c.id, name: c.name, response: out } : { name: c.name, response: out } });
        }
        contents.push({ role: 'user', parts: resp });
      }
      ev({ t: 'end' });
    } catch (e) {
      console.error('ai', e.message);
      ev({ t: 'err', v: (/high demand|overloaded|unavailable|try again/i.test(e.message) ? 'Google serverlari hozir juda band — 1 daqiqadan keyin qayta yozing' : /quota|exhausted|429/i.test(e.message) ? 'Bugungi bepul limit tugadi — ertaga yana gaplashamiz' : /api key|API_KEY|permission|401|403/i.test(e.message) ? 'Gemini kaliti noto‘g‘ri yoki yoqilmagan' : /location|region|not supported in your country/i.test(e.message) ? 'Gemini bu hududda ishlamayapti' : 'Xalilboy hozir javob bera olmadi. Birozdan keyin urinib ko‘ring') + (isAdmin ? '\n\n[admin] ' + String(e.message).slice(0, 300) : '') });
    }
    res.end();
  }
  return handle;
};
