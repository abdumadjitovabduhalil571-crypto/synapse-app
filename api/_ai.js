// XALILBOY — SYNAPSE ichidagi sun'iy intellekt yordamchisi (Google Gemini).
// Vercel → Settings → Environment Variables:
//   GEMINI_API_KEY  — aistudio.google.com/apikey dan olingan kalit (majburiy)
//   GEMINI_MODEL    — ixtiyoriy, standart: gemini-2.5-flash
module.exports = function makeAI({ db }) {
  const MODEL = () => String(process.env.GEMINI_MODEL || 'gemini-2.5-flash').trim();
  const KEY = () => String(process.env.GEMINI_API_KEY || '').trim();

  // Cheklov: 10 daqiqada 25 ta, kuniga 200 ta xabar (admin cheklanmaydi)
  const RL = new Map();
  function limited(uid) {
    const now = Date.now(), r = RL.get(uid) || { w: now, n: 0, d: now, dn: 0 };
    if (now - r.w > 6e5) { r.w = now; r.n = 0; }
    if (now - r.d > 864e5) { r.d = now; r.dn = 0; }
    if (r.n >= 25 || r.dn >= 200) return true;
    r.n++; r.dn++; RL.set(uid, r); if (RL.size > 5000) RL.clear();
    return false;
  }

  const SECTIONS = {
    feed: 'Lenta — bosh sahifa, e’lonlar, yangiliklar',
    people: 'Ijrochilar — mobilograf, SMM, dizayner, brend yuzlari katalogi',
    art: 'Rassomlar — rasmlar va buyurtma',
    post: 'Joylash — yangi e’lon berish',
    chat: 'Chat — xabarlar va kelishuvlar',
    me: 'Profil — o‘z profilini yaratish va tahrirlash',
    scen: 'Senariylar — tayyor video senariylar (hozircha bepul)',
    guide: 'Video qo‘llanma — ilovadan foydalanish bo‘yicha videolar'
  };

  const SYSTEM = (ctx) => `Sen — XALILBOY, SYNAPSE ilovasining sun'iy intellekt yordamchisisan. Uslubing Jarvis kabi: ishonchli, aqlli, qisqa, samimiy va biroz hazilkash. O'zingni "Xalilboy" deb tanishtirasan.
SYNAPSE — O'zbekistondagi kreatorlar va brendlar bozori (Telegram ilova @synapse_uz_bot): mobilograflar, videograflar, SMM mutaxassislari, dizaynerlar, brend yuzlari va rassomlar profil ochadi; brendlar ularni topib, ilova ichidagi chatda gaplashadi va kelishuv (muddat, tuzatishlar) tuzadi. Birinchi 100 profilga "Asoschi" nishoni beriladi. Senariylar bo'limi hozircha bepul.
Bo'limlar: ${Object.entries(SECTIONS).map(([k, v]) => k + ' = ' + v).join('; ')}.
Qoidalar:
- Foydalanuvchi qaysi tilda yozsa, o'sha tilda javob ber (standart: o'zbek lotin). Javoblar qisqa: 1–5 gap yoki qisqa ro'yxat. Markdown faqat **qalin** va ro'yxat.
- Sen oddiy kuchli sun'iy intellektsan: har qanday savolga (kontent g'oyalari, Reels senariy, caption, narx belgilash, marketing, o'qish, umumiy bilim) to'liq yordam ber.
- Foydalanuvchi biror bo'limga o'tmoqchi bo'lsa yoki "och", "ko'rsat", "qayerda" desa — open_section ni chaqir.
- Ijrochi, kreator, mobilograf va h.k. qidirsa — find_people ni chaqir. Profil, ism, raqam yoki statistikani HECH QACHON o'ylab topma; faqat find_people natijasiga tayan. Natija bo'sh bo'lsa, rostini ayt.
- To'lov, pul o'tkazish, komissiya haqida va'da berma. Noqonuniy, soxta profil yoki aldovga yordam berma.
Hozirgi foydalanuvchi: ${ctx.name || 'mehmon'}; hozirgi bo'lim: ${ctx.tab || 'feed'}; sana: ${new Date().toLocaleDateString('uz-UZ', { timeZone: 'Asia/Tashkent' })}.`;

  const TOOLS = [{ function_declarations: [
    { name: 'open_section', description: 'Ilovaning bo‘limini ochadi (foydalanuvchini o‘sha joyga olib boradi).',
      parameters: { type: 'object', properties: { section: { type: 'string', enum: Object.keys(SECTIONS) } }, required: ['section'] } },
    { name: 'find_people', description: 'SYNAPSE’dagi haqiqiy profillardan qidiradi: kasb, ism yoki shahar bo‘yicha.',
      parameters: { type: 'object', properties: { query: { type: 'string', description: 'kasb yoki kalit so‘z, masalan: mobilograf, SMM, model' }, city: { type: 'string' } }, required: ['query'] } }
  ] }];

  const lc = s => String(s || '').toLowerCase().replace(/[‘’ʻʼ`']/g, "'");
  async function findPeople({ query, city }) {
    const rows = await db('profiles?select=user_id,name,kind,specialties,city,bio,verified,founder,approved&hidden=eq.false&order=created_at.desc&limit=400').catch(() => []);
    const q = lc(query).split(/\s+/).filter(Boolean), c = lc(city);
    const scored = rows.filter(p => p.approved !== false).map(p => {
      const hay = lc([p.name, (p.specialties || []).join(' '), p.kind, p.bio].join(' '));
      let s = 0; for (const w of q) if (hay.includes(w.slice(0, Math.max(4, w.length - 2)))) s++;
      if (c && lc(p.city).includes(c)) s += 1; else if (c) s -= 1;
      return { p, s };
    }).filter(x => x.s > 0).sort((a, b) => b.s - a.s || (b.p.verified ? 1 : 0) - (a.p.verified ? 1 : 0)).slice(0, 6);
    return scored.map(({ p }) => ({ id: Number(p.user_id), name: p.name, spec: (p.specialties || []).slice(0, 2).join(', ') || p.kind, city: p.city || '', verified: !!p.verified, founder: !!p.founder }));
  }

  async function gemini(contents, ctx) {
    const r = await fetch('https://generativelanguage.googleapis.com/v1beta/models/' + encodeURIComponent(MODEL()) + ':generateContent', {
      method: 'POST', headers: { 'Content-Type': 'application/json', 'x-goog-api-key': KEY() },
      body: JSON.stringify({ system_instruction: { parts: [{ text: SYSTEM(ctx) }] }, contents, tools: TOOLS,
        generationConfig: { temperature: 0.8, maxOutputTokens: 1200, thinkingConfig: { thinkingBudget: 0 } } })
    });
    const d = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error((d.error && d.error.message) || 'Gemini ' + r.status);
    return d;
  }

  return async function handle(req, user, isAdmin, send) {
    if (req.method !== 'POST') return send(405, { error: 'POST' });
    if (!user) return send(401, { error: 'Xalilboy bilan gaplashish uchun ilovani Telegram ichidan oching' });
    if (!KEY()) return send(503, { error: 'Xalilboy hali ulanmagan (Vercel’da GEMINI_API_KEY yo‘q)' });
    if (!isAdmin && limited(String(user.id))) return send(429, { error: 'Xalilboy biroz dam olyapti — bir necha daqiqadan keyin yozing' });
    const b = req.body || {};
    const hist = (Array.isArray(b.messages) ? b.messages : []).slice(-16)
      .filter(m => m && typeof m.text === 'string' && m.text.trim())
      .map(m => ({ role: m.role === 'ai' ? 'model' : 'user', parts: [{ text: m.text.slice(0, 2000) }] }));
    const last = { role: 'user', parts: [] };
    if (b.audio && typeof b.audio.b64 === 'string' && b.audio.b64.length < 3e6) {
      last.parts.push({ inline_data: { mime_type: 'audio/wav', data: b.audio.b64 } });
      last.parts.push({ text: 'Bu foydalanuvchining ovozli xabari. Avval nima deganini tushun, keyin unga javob ber. Javob boshida "🎤 «…»" ko‘rinishida eshitganingni qisqa yoz.' });
    }
    if (typeof b.text === 'string' && b.text.trim()) last.parts.push({ text: b.text.slice(0, 2000) });
    if (!last.parts.length) return send(400, { error: 'Bo‘sh xabar' });
    const contents = [...hist, last];
    while (contents.length && contents[0].role !== 'user') contents.shift();
    const ctx = { name: String(b.name || user.first_name || '').slice(0, 40), tab: String(b.tab || '').slice(0, 20) };
    const actions = []; let people = null, text = '';
    try {
      for (let step = 0; step < 4; step++) {
        const d = await gemini(contents, ctx);
        const cand = d.candidates && d.candidates[0];
        const parts = (cand && cand.content && cand.content.parts) || [];
        const calls = parts.filter(p => p.functionCall).map(p => p.functionCall);
        text += parts.filter(p => p.text).map(p => p.text).join('');
        if (!calls.length) break;
        contents.push({ role: 'model', parts });
        const resp = [];
        for (const c of calls) {
          let out;
          if (c.name === 'open_section' && SECTIONS[c.args && c.args.section]) { actions.push({ open: c.args.section }); out = { ok: true }; }
          else if (c.name === 'find_people') { people = await findPeople(c.args || {}); out = { count: people.length, people }; }
          else out = { error: 'unknown' };
          resp.push({ functionResponse: { name: c.name, response: out } });
        }
        contents.push({ role: 'user', parts: resp });
      }
    } catch (e) {
      console.error('ai', e.message);
      return send(502, { error: 'Xalilboy hozir javob bera olmadi. Birozdan keyin urinib ko‘ring' });
    }
    return send(200, { text: text.trim() || (actions.length ? 'Mana, ochyapman.' : '…'), actions, people });
  };
};
