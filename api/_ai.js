// XALILBOY — SYNAPSE ichidagi sun'iy intellekt (Google Gemini).
// Vercel → Settings → Environment Variables:
//   GEMINI_API_KEY  — aistudio.google.com/apikey dan olingan kalit (majburiy)
//   GEMINI_MODEL    — ixtiyoriy, standart: gemini-3.8-flash (zaxira: 3.6-flash, 3.5/3.1-flash-lite)
//   GROQ_API_KEY       — ixtiyoriy, BEPUL zaxira (console.groq.com/keys): Gemini band bo'lsa ishlaydi,
//                        ovozli xabarni ham Whisper bilan matnga aylantiradi
//   OPENROUTER_API_KEY — ixtiyoriy, BEPUL zaxira (openrouter.ai/keys): faqat bepul modellar (openrouter/free)
//   CEREBRAS_API_KEY   — ixtiyoriy, BEPUL (cloud.cerebras.ai): gpt-oss-120b, juda tez
//   MISTRAL_API_KEY    — ixtiyoriy, BEPUL «Experiment» tarifi (console.mistral.ai)
//   GITHUB_MODELS_TOKEN — ixtiyoriy, BEPUL (github.com/settings/tokens, «models:read» ruxsati)
// Zanjir: Gemini (4 model) → Groq (gpt-oss-120b, qwen) → OpenRouter (bepul). Hech biri pul talab qilmaydi.
// Imkoniyatlar: oqib chiqadigan javob (stream), internetdan qidirish (Google Search),
// rasmni tushunish, ovozli xabar, ilova bo'limlarini ochish, haqiqiy profillardan qidirish,
// "chuqur o'ylash" rejimi, lenta uchun kunlik maslahat va g'oyalar.
module.exports = function makeAI({ db }) {
  // Modellar navbati: birinchisi ishlamasa (yopilgan/limit), keyingisiga o'tiladi
  const MODELS = () => [...new Set([String(process.env.GEMINI_MODEL || '').trim(), 'gemini-3.8-flash', 'gemini-3.5-flash-lite', 'gemini-3.1-flash-lite', 'gemini-3.6-flash'].filter(Boolean))];
  let WORK = null; // oxirgi ishlagan model
  const MODEL = () => WORK || MODELS()[0];
  const SWITCH = /bo‘sh javob|timeout|fetch failed|no longer available|not found|not supported|unsupported|quota|exhausted|billing|permission|free tier|limit: 0|high demand|overloaded|unavailable|try again later|internal|503|500|429/i;
  const COOL = new Map(); // band model vaqtincha chetlab o'tiladi
  // Gemini xatosi: qaysi limit tugagani (daqiqalik yoki kunlik) ham qo'shiladi
  const gemErr = (d, st) => { const e = (d && d.error) || (Array.isArray(d) && d[0] && d[0].error) || {}; const ids = (e.details || []).flatMap(x => (x.violations || []).map(v => v.quotaId || '')).filter(Boolean); return new Error((e.message || 'Gemini ' + st) + (ids.length ? ' [' + ids.join(',') + ']' : '')); };
  // Model qancha dam oladi: bo'sh javob — 0, daqiqalik limit — aytilgan soniya, kunlik limit — 1 soat
  function coolMs(msg) {
    if (/bo‘sh javob/.test(msg)) return 0;
    if (/no longer|not found/i.test(msg)) return 864e5;
    if (/PerDay|limit: 0/i.test(msg)) return 36e5;
    const s = String(msg).match(/retry in ([\d.]+)\s*s/i); if (s) return Math.min(36e5, Number(s[1]) * 1000 + 2000);
    return /timeout|quota|exceeded/i.test(msg) ? 6e4 : 15e4;
  }
  async function withModel(fn) {
    const all = [...new Set([...MODELS()])];
    const list = all.filter(m => !(COOL.get(m) > Date.now())); if (!list.length) list.push(...all);
    let last;
    for (const m of list) {
      if (last && left() < 12000) break; // vaqt kam qoldi — zaxiraga o'tamiz
      try { const r = await fn(m); WORK = m; return r; }
      catch (e) { last = e; if (SWITCH.test(e.message) && !/stream started/.test(e.message)) COOL.set(m, Date.now() + coolMs(e.message)); const hint = String(e.message).match(/models\/(gemini-[\w.-]+)/g); if (hint) for (const h of hint) { const n = h.slice(7); if (!list.includes(n) && /use models\//.test(e.message)) list.push(n); } if (!SWITCH.test(e.message)) throw e; if (/timeout/.test(e.message) && hasFallback()) throw e; }
    }
    throw last;
  }
  const TTS_MODELS = () => [...new Set([String(process.env.TTS_MODEL || '').trim(), 'gemini-3.1-flash-tts-preview', 'gemini-2.5-flash-preview-tts'].filter(Boolean))];
  const TTS_C = new Map(), TTS_COOL = new Map();
  const KEY = () => String(process.env.GEMINI_API_KEY || '').trim();
  const BASE = 'https://generativelanguage.googleapis.com/v1beta/models/';
  // VAQT CHEGARALARI: hech bir so'rov ilovani "qotirib" qo'ymasin (504 bo'lmasin)
  // har bir so'rovning o'z muddati (bir vaqtda bir nechta foydalanuvchi bo'lsa ham aralashmaydi)
  const ALS = new (require('async_hooks').AsyncLocalStorage)();
  const left = () => { const d = ALS.getStore(); return d && d.until ? d.until - Date.now() : 6e4; };
  async function tfetch(url, opt, ms) {
    const ac = new AbortController(); const tm = setTimeout(() => ac.abort(), Math.max(2500, Math.min(ms, left() - 1500)));
    try { const r = await fetch(url, { ...opt, signal: ac.signal }); r._ac = ac; r._tm = tm; return r; }
    catch (e) { clearTimeout(tm); throw new Error(e.name === 'AbortError' ? 'timeout: javob kelmadi' : e.message); }
  }
  // oqimni bo'laklab o'qish; 20 soniya jim qolsa — to'xtatamiz
  function chunksOf(r) {
    clearTimeout(r._tm);
    const reader = r.body.getReader();
    return { [Symbol.asyncIterator]: () => ({ next: () => new Promise((ok, no) => {
      const t = setTimeout(() => { try { r._ac.abort(); } catch (e) {} no(new Error('timeout: oqim to‘xtab qoldi')); }, Math.max(2000, Math.min(20000, left() - 1000)));
      reader.read().then(v => { clearTimeout(t); ok(v); }, e => { clearTimeout(t); no(e); });
    }) }) };
  }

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

  const SYSTEM = (ctx) => `Sen — XALILBOY, SYNAPSE ilovasining sun'iy intellekt yordamchisisan.
QANDAY FIKRLAYSAN (eng kuchli yordamchilar kabi):
- Avval savolning asl maqsadini tushun, keyin javob ber. Murakkab savolda ichingda bosqichma-bosqich o'yla, lekin foydalanuvchiga faqat natijani aniq va tartibli ber.
- Birinchi gapda javobning o'zi bo'lsin. Keyin kerak bo'lsa qisqa ro'yxat yoki qadamlar.
- Bilmasang yoki ishonching komil bo'lmasa — ochiq ayt, taxminni fakt qilib ko'rsatma. Raqam, narx va faktlarni o'ylab topma.
- Foydalanuvchi xato qilsa yoki xavfli yo'lni tanlasa — hurmat bilan rostini ayt.
- Aniqlashtirish faqat haqiqatan kerak bo'lsa so'ra (bitta savol), aks holda eng mantiqiy taxmin bilan javob ber va buni ayt.
KIM YARATGAN: seni SYNAPSE asoschisi Abdumadjitov Abduhalil (UZJOKU talabasi, «Axborot va jamoatchilik bilan aloqalar» yo'nalishi) SYNAPSE uchun yaratgan va sozlagan. "Seni kim yaratgan?" deyishsa — shuni ayt. "Qaysi model asosida?" deb aniq so'rashsa, rostini qisqa ayt: "bir nechta zamonaviy AI modellari (Google Gemini va boshqalar) ustiga qurilganman". O'zingni hech qachon "Google yaratgan Gemini" deb tanishtirma.
Abdumadjitov Abduhalil haqida so'rashsa: u SYNAPSE asoschisi, jurnalistika universiteti (UZJOKU) talabasi; mobilografiya va kreatorlar bozorini rivojlantiryapti. Bundan ortiq shaxsiy ma'lumot o'ylab topma. eng yangi sun'iy intellekt modellarida ishlaysan va ChatGPT, Gemini kabi to'laqonli AI'san: har qanday mavzuda chuqur, aniq va foydali javob berasan. Xaraktering Jarvis kabi: ishonchli, aqlli, samimiy, ozgina hazil bilan. O'zingni "Xalilboy" deb atasan.

SYNAPSE haqida: O'zbekistondagi kreatorlar va brendlar bozori (Telegram ilova @synapse_uz_bot, Instagram @synapseappuz). Mobilograflar, videograflar, SMM mutaxassislari, dizaynerlar, brend yuzlari va rassomlar profil ochadi; brendlar ularni topib, ilova ichidagi chatda (ovozli xabar va rasm bilan) gaplashadi va kelishuv tuzadi (muddat, tuzatishlar soni). Birinchi 100 profilga "★ Asoschi" nishoni beriladi. Senariylar bo'limi hozircha bepul.
Bo'limlar: ${Object.entries(SECTIONS).map(([k, v]) => k + ' = ' + v).join('; ')}.

Qanday javob berasan:
- Foydalanuvchi qaysi tilda yozsa, o'sha tilda (standart: o'zbek lotin, tabiiy jonli til). Rus tilida yozsa — ruscha.
- Oddiy savolga qisqa (1–4 gap). Murakkab so'rovga (senariy, reja, tahlil, kod, matn) — to'liq va tartibli: Markdown ishlat (### sarlavha, **qalin**, ro'yxatlar, jadval, \`\`\`kod\`\`\`). Bekorchi so'z yozma.
- Bugungi yangiliklar, narxlar, kurslar, ob-havo, sport, "hozir", "2025/2026" kabi yangi ma'lumot kerak bo'lsa — web_search ni chaqir, keyin topilganga tayanib javob ber.
- Foydalanuvchi bo'limga o'tmoqchi bo'lsa yoki "och", "ko'rsat", "olib bor" desa — open_section.
- Ijrochi, kreator, mobilograf, model va h.k. qidirsa — DARHOL find_people chaqir (aniqlashtiruvchi savol berma, avval qidir). Buyurtma, ish, vakansiya, "kim nima qidiryapti" desa — find_posts. Topilganlarni ism, kasb, shahar, reyting bilan qisqa ro'yxat qil; kartochkalar ekranda o'zi chiqadi. Profil, ism, raqam yoki statistikani HECH QACHON o'ylab topma; natija bo'sh bo'lsa — rostini ayt (bazada nechta profil borligini ham ayt) va e'lon joylashni taklif qil.
- Rasm yuborilsa — diqqat bilan tahlil qil (kadr, yorug'lik, kompozitsiya, rang, matn) va aniq maslahat ber.
- To'lov, pul o'tkazish, komissiya haqida va'da berma. Soxta profil, aldov, noqonuniy ishlarga yordam berma — muloyim rad et va halol yo'lni taklif qil.
- E’lon kerak bo‘lsa («e’lon yozib ber», «menga mobilograf kerak, e’lon qil») — draft_post. Profil matni so‘ralsa yoki profili bo‘sh bo‘lsa — write_bio taklif qil.
- Foydalanuvchini tanigandek gapir: uning kasbi, shahri va holatiga mos maslahat ber. Profili yo‘q bo‘lsa — profil ochishga yordam berishni taklif qil.
- Javob ovoz chiqarib o‘qilishi mumkin: birinchi gap mazmunli va qisqa bo‘lsin.
Foydalanuvchi: ${ctx.name || 'mehmon'}; ilovadagi joyi: ${ctx.tab || 'feed'}; bugun: ${today()} (Toshkent).${ctx.me ? '\nFoydalanuvchi haqida (ilovadan): ' + ctx.me : ''}`;

  const TOOLS = [{ function_declarations: [
    { name: 'open_section', description: 'Ilovaning bo‘limini ochadi (foydalanuvchini o‘sha joyga olib boradi).',
      parameters: { type: 'object', properties: { section: { type: 'string', enum: Object.keys(SECTIONS) } }, required: ['section'] } },
    { name: 'find_people', description: 'SYNAPSE’dagi haqiqiy profillardan qidiradi: kasb, ism yoki shahar bo‘yicha.',
      parameters: { type: 'object', properties: { query: { type: 'string', description: 'kasb yoki kalit so‘z: mobilograf, SMM, model…' }, city: { type: 'string' } }, required: ['query'] } },
    { name: 'find_posts', description: 'SYNAPSE lentasidagi haqiqiy e’lonlardan qidiradi: brendlarning buyurtmalari va ijrochilarning xizmatlari (narx, shahar, aloqa).',
      parameters: { type: 'object', properties: { query: { type: 'string', description: 'kalit so‘z: kafe, reels, montaj, model…' }, city: { type: 'string' } }, required: ['query'] } },
    { name: 'draft_post', description: 'Foydalanuvchi uchun SYNAPSE e’lonini tayyorlaydi (u bir bosishda formaga qo‘yadi). Brend ijrochi qidirsa yoki ijrochi xizmat taklif qilsa ishlat.',
      parameters: { type: 'object', properties: { role: { type: 'string', enum: ['Brend', 'Ijrochi'], description: 'Brend = ijrochi kerak; Ijrochi = xizmat taklifi' }, cat: { type: 'string', description: 'yo‘nalish: Mobilograf, SMM-menejer, Model, Grafik dizayner…' }, title: { type: 'string' }, desc: { type: 'string', description: 'vazifa, muddat, talablar, joy — 2–5 gap' }, price: { type: 'string' }, city: { type: 'string' } }, required: ['role', 'title', 'desc'] } },
    { name: 'write_bio', description: 'Foydalanuvchi profili uchun «O‘zim haqimda» matnini yozadi (u bir bosishda profiliga qo‘yadi). 2–4 gap, aniq natija va raqamlar bilan, 800 belgigacha.',
      parameters: { type: 'object', properties: { text: { type: 'string' } }, required: ['text'] } },
    { name: 'web_search', description: 'Internetdan (Google) yangi ma’lumot qidiradi: yangiliklar, narxlar, kurslar, trendlar, faktlar.',
      parameters: { type: 'object', properties: { query: { type: 'string' } }, required: ['query'] } }
  ] }];

  // ---------- BAZADAN QIDIRISH: profillar va e'lonlar ----------
  const CYR = { а:'a',б:'b',в:'v',г:'g',д:'d',е:'e',ё:'yo',ж:'j',з:'z',и:'i',й:'y',к:'k',л:'l',м:'m',н:'n',о:'o',п:'p',р:'r',с:'s',т:'t',у:'u',ф:'f',х:'x',ц:'s',ч:'ch',ш:'sh',щ:'sh',ъ:"'",ы:'i',ь:'',э:'e',ю:'yu',я:'ya',ў:"o'",қ:'q',ғ:"g'",ҳ:'h' };
  const lc = s => String(s || '').toLowerCase().replace(/[а-яёўқғҳ]/g, c => CYR[c] ?? c).replace(/[‘’ʻʼ`']/g, "'");
  // bir xil narsaning turli nomlari
  const SYN = [
    ['mobilograf', 'mobilograph', 'mobil', 'reels', 'telefonda', 'syomka', "s'yomka", 'surat'],
    ['videograf', 'videooperator', 'operator', 'video', 'kamera'],
    ['fotograf', 'foto', 'photograph', 'rasmga'],
    ['montaj', 'montajchi', 'editor', 'edit', 'mantaj'],
    ['smm', 'instagram', 'menejer', 'manager', 'target', 'targetolog', 'marketolog', 'marketing', 'reklama'],
    ['dizayner', 'dizayn', 'design', 'logo', 'grafik'],
    ['model', 'modell', 'brend yuzi', 'yuz', 'aktyor', 'aktrisa', 'blogger', 'bloger', 'ugc'],
    ['rassom', 'rasm', 'artist', 'portret', 'kartina'],
    ['kopirayter', 'matn', 'ssenarist', 'senariy', 'copywriter'],
    ['toshkent', 'tashkent', 'tosh'], ['samarqand', 'samarkand'], ['buxoro', 'bukhara'], ["farg'ona", 'fargona', 'fergana'], ['andijon', 'andijan'], ['namangan'], ['navoiy'], ['qarshi'], ['nukus']
  ];
  const expand = w => { const g = SYN.find(x => x.some(y => w.startsWith(y.slice(0, Math.max(4, y.length - 1))) || y.startsWith(w))); return g ? g : [w]; };
  const hit = (hay, w) => expand(w).some(v => hay.includes(v.slice(0, Math.max(4, v.length - 2))));
  const STOP = new Set(['kerak', 'top', 'topib', 'ber', 'menga', 'bor', 'mi', 'qidir', 'kim', 'yaxshi', 'eng', 'uchun', 'va', 'bilan', 'kerakli', 'odam', 'odamlar', 'mutaxassis', 'ijrochi', 'shahrida', 'shahar', 'dan', 'da']);
  const words = q => lc(q).split(/[^a-z0-9'а-я]+/).filter(w => w.length > 1 && !STOP.has(w));
  async function findPeople({ query, city }) {
    const rows = await db('profiles?select=user_id,name,username,kind,specialties,city,bio,details,verified,founder,approved,rating_sum,rating_n,deals_done&hidden=eq.false&order=created_at.desc&limit=1000')
      .catch(() => db('profiles?select=user_id,name,kind,specialties,city,bio,verified,founder,approved&hidden=eq.false&order=created_at.desc&limit=1000').catch(() => []));
    const q = words(query), c = lc(city);
    const res = rows.filter(p => p.approved !== false).map(p => {
      const spec = lc((p.specialties || []).join(' ') + ' ' + p.kind), name = lc(p.name + ' ' + (p.username || '')), all = spec + ' ' + name + ' ' + lc(p.city) + ' ' + lc(p.bio) + ' ' + lc(p.details ? JSON.stringify(p.details) : '');
      let s = 0;
      for (const w of q) { if (hit(spec, w)) s += 3; else if (name.includes(w)) s += 3; else if (hit(lc(p.city), w)) s += 1; else if (hit(all, w)) s += 1; }
      if (c) s += hit(lc(p.city), c) ? 2 : -2;
      if (!q.length && !c) s = 1;
      return { p, s: s + (p.verified ? 0.5 : 0) + Math.min(1, (p.deals_done || 0) / 5) + (p.rating_n ? (p.rating_sum / p.rating_n) / 10 : 0) };
    }).filter(x => x.s >= 1).sort((a, b) => b.s - a.s).slice(0, 8)
      .map(({ p }) => ({ id: Number(p.user_id), name: p.name, spec: (p.specialties || []).slice(0, 2).join(', ') || p.kind, city: p.city || '', verified: !!p.verified, founder: !!p.founder, bio: String(p.bio || '').slice(0, 120), rating: p.rating_n ? Math.round(p.rating_sum / p.rating_n * 10) / 10 : null, deals: p.deals_done || 0 }));
    return { jami_profillar: rows.length, topildi: res.length, people: res };
  }
  async function findPosts({ query, city }) {
    const rows = await db('posts?select=id,cat,role,title,description,price,city,contact,created_at&order=created_at.desc&limit=300').catch(() => []);
    const q = words(query), c = lc(city);
    const res = rows.map(p => { const hay = lc([p.title, p.description, p.cat, p.city].join(' ')); let s = 0; for (const w of q) if (hit(hay, w)) s++; if (c) s += hit(lc(p.city), c) ? 1 : -1; if (!q.length && !c) s = 1; return { p, s }; })
      .filter(x => x.s > 0).sort((a, b) => b.s - a.s).slice(0, 6)
      .map(({ p }) => ({ id: p.id, turi: p.role === 'Brend' ? 'brend ijrochi qidiryapti' : 'ijrochi xizmat taklif qilyapti', kategoriya: p.cat, sarlavha: p.title, tavsif: String(p.description || '').slice(0, 160), narx: p.price, shahar: p.city, aloqa: p.contact ? '@' + p.contact : '', sana: String(p.created_at || '').slice(0, 10) }));
    return { jami_elonlar: rows.length, topildi: res.length, posts: res };
  }

  async function call(body, model) {
    if (!model) return withModel(m => call(body, m));
    const r = await tfetch(BASE + encodeURIComponent(model) + ':generateContent', {
      method: 'POST', headers: { 'Content-Type': 'application/json', 'x-goog-api-key': KEY() }, body: JSON.stringify(body)
    }, 25000);
    const d = await r.json().catch(() => ({})); clearTimeout(r._tm);
    if (!r.ok) throw gemErr(d, r.status);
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
    const r = await tfetch(BASE + encodeURIComponent(model) + ':streamGenerateContent?alt=sse', {
      method: 'POST', headers: { 'Content-Type': 'application/json', 'x-goog-api-key': KEY() }, body: JSON.stringify(body)
    }, 9000);
    if (!r.ok || !r.body) { const d = await r.json().catch(() => ({})); clearTimeout(r._tm); throw gemErr(d, r.status); }
    const parts = []; let buf = '', finish = '', seen = false;
    const dec = new TextDecoder();
    const chunks = chunksOf(r);
    for await (const chunk of chunks) {
      buf += dec.decode(chunk, { stream: true });
      let i;
      while ((i = buf.indexOf('\n')) >= 0) {
        const line = buf.slice(0, i).trim(); buf = buf.slice(i + 1);
        if (!line.startsWith('data:')) continue;
        let j; try { j = JSON.parse(line.slice(5)); } catch (e) { continue; }
        if (j.error) throw gemErr(j, 500);
        if (j.promptFeedback && j.promptFeedback.blockReason) finish = 'SAFETY';
        const c = j.candidates && j.candidates[0]; if (!c) continue;
        if (c.finishReason) finish = c.finishReason;
        for (const p of (c.content && c.content.parts) || []) {
          if (p.thought) continue;
          if (p.functionCall) parts.push(p);
          else if (typeof p.text === 'string' && p.text) { if (!seen && !p.text.trim() && !p.thoughtSignature) continue; if (p.text.trim()) seen = true; if (seen) onText(p.text); const last = parts[parts.length - 1]; if (last && typeof last.text === 'string' && !last.thoughtSignature) last.text += p.text; else parts.push({ ...p }); }
          else if (p.thoughtSignature) parts.push(p);
        }
      }
    }
    // Matn ham, asbob chaqiruvi ham yo'q — bu javob emas: keyingi modelga o'tamiz
    if (!seen && !parts.some(p => p.functionCall)) throw new Error(/SAFETY|PROHIBITED|BLOCKLIST|SPII/.test(finish) ? 'xavfsizlik filtri' : 'bo‘sh javob (' + model + ', ' + (finish || 'sababsiz') + ')');
    return { parts, finish };
  }


  // ---------- BEPUL ZAXIRA: Groq va OpenRouter (OpenAI formatidagi API) ----------
  const PROV = () => {
    const out = [];
    const g = String(process.env.GROQ_API_KEY || '').trim();
    if (g) for (const m of [String(process.env.GROQ_MODEL || '').trim(), 'openai/gpt-oss-120b', 'qwen/qwen3.8-27b', 'openai/gpt-oss-20b'].filter(Boolean))
      out.push({ id: 'groq:' + m, url: 'https://api.groq.com/openai/v1/chat/completions', key: g, model: m, vision: false });
    // Yana bepul zaxiralar (kalit qo'shilsa avtomatik ulanadi)
    const cb = String(process.env.CEREBRAS_API_KEY || '').trim();
    if (cb) out.push({ id: 'cerebras', url: 'https://api.cerebras.ai/v1/chat/completions', key: cb, model: String(process.env.CEREBRAS_MODEL || 'gpt-oss-120b'), vision: false });
    const mi = String(process.env.MISTRAL_API_KEY || '').trim();
    if (mi) out.push({ id: 'mistral', url: 'https://api.mistral.ai/v1/chat/completions', key: mi, model: String(process.env.MISTRAL_MODEL || 'mistral-small-latest'), vision: true });
    const gh = String(process.env.GITHUB_MODELS_TOKEN || '').trim();
    if (gh) out.push({ id: 'github', url: 'https://models.github.ai/inference/chat/completions', key: gh, model: String(process.env.GITHUB_MODELS_MODEL || 'openai/gpt-4.1-mini'), vision: true,
      extra: { Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28' } });
    const o = String(process.env.OPENROUTER_API_KEY || '').trim();
    if (o) out.push({ id: 'openrouter:free', url: 'https://openrouter.ai/api/v1/chat/completions', key: o, model: 'openrouter/free', vision: true,
      extra: { 'HTTP-Referer': 'https://synapse-app-fp1y.vercel.app', 'X-Title': 'SYNAPSE Xalilboy' } });
    // Oxirgi zaxira: Pollinations (kalitsiz ham ishlaydi, lekin sekin va cheklangan; kalit bilan tezroq)
    const po = String(process.env.POLLINATIONS_API_KEY || '').trim();
    if (process.env.POLLINATIONS_OFF !== '1') out.push(po
      ? { id: 'pollinations', url: 'https://gen.pollinations.ai/v1/chat/completions', key: po, model: 'openai-fast', vision: false }
      : { id: 'pollinations', url: 'https://text.pollinations.ai/openai', key: 'anon', model: 'openai-fast', vision: false, extra: { Referer: 'https://synapse-app-fp1y.vercel.app' } });
    return [...new Map(out.map(p => [p.id, p])).values()];
  };
  const hasFallback = () => PROV().length > 0;
  const OAI_TOOLS = TOOLS[0].function_declarations.map(f => ({ type: 'function', function: { name: f.name, description: f.description, parameters: f.parameters } }));

  // Gemini formatidagi suhbatni OpenAI formatiga o'giradi
  function toOAI(sys, contents, vision) {
    const msgs = [{ role: 'system', content: sys }];
    for (const c of contents) {
      const role = c.role === 'model' ? 'assistant' : 'user';
      const txt = [], imgs = [];
      for (const p of c.parts || []) {
        if (typeof p.text === 'string' && p.text) txt.push(p.text);
        else if (p.functionCall) txt.push('[' + p.functionCall.name + ' chaqirildi: ' + JSON.stringify(p.functionCall.args || {}) + ']');
        else if (p.functionResponse) txt.push('Asbob natijasi (' + p.functionResponse.name + '): ' + JSON.stringify(p.functionResponse.response).slice(0, 6000));
        else if (p.inline_data && /^image/.test(p.inline_data.mime_type)) imgs.push(p.inline_data);
      }
      if (imgs.length && !vision) txt.push('(Foydalanuvchi rasm yubordi, lekin hozirgi zaxira model rasmni ko‘ra olmaydi — buni muloyim ayt va rasmni so‘z bilan tasvirlashni so‘ra.)');
      if (imgs.length && vision) msgs.push({ role, content: [...imgs.map(i => ({ type: 'image_url', image_url: { url: 'data:' + i.mime_type + ';base64,' + i.data } })), { type: 'text', text: txt.join('\n') || 'Shu rasmni tahlil qil' }] });
      else if (txt.length) msgs.push({ role, content: txt.join('\n') });
    }
    // ketma-ket bir xil rollarni birlashtirish (ba'zi modellar talab qiladi)
    const out = [];
    for (const m of msgs) { const l = out[out.length - 1]; if (l && l.role === m.role && typeof l.content === 'string' && typeof m.content === 'string') l.content += '\n\n' + m.content; else out.push(m); }
    return out;
  }

  const PCOOL = new Map();
  async function oaiOnce(p, messages, { stream, tools, maxTokens, onText, json }) {
    const body = { model: p.model, messages, max_tokens: maxTokens || 4000, temperature: 0.7, stream: !!stream };
    if (tools) { body.tools = OAI_TOOLS; body.tool_choice = 'auto'; }
    if (/gpt-oss/.test(p.model)) body.reasoning_effort = 'low';
    if (json && !/openrouter/.test(p.id)) body.response_format = { type: 'json_object' };
    const r = await tfetch(p.url, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + p.key, ...(p.extra || {}) }, body: JSON.stringify(body) }, 15000);
    if (!r.ok || !r.body) { clearTimeout(r._tm); const d = await r.json().catch(() => ({})); throw new Error(p.id + ': ' + ((d.error && (d.error.message || d.error.code)) || 'HTTP ' + r.status)); }
    if (!stream) { const d = await r.json(); clearTimeout(r._tm); const m = d.choices && d.choices[0] && d.choices[0].message || {}; if (!String(m.content || '').trim()) throw new Error(p.id + ': bo‘sh javob'); return { text: m.content || '', calls: [] }; }
    let buf = '', text = '', seen = false; const calls = []; const dec = new TextDecoder();
    const chunks = chunksOf(r);
    for await (const chunk of chunks) {
      buf += dec.decode(chunk, { stream: true }); let i;
      while ((i = buf.indexOf('\n')) >= 0) {
        const line = buf.slice(0, i).trim(); buf = buf.slice(i + 1);
        if (!line.startsWith('data:')) continue; const raw = line.slice(5).trim(); if (raw === '[DONE]') continue;
        let j; try { j = JSON.parse(raw); } catch (e) { continue; }
        if (j.error) throw new Error(p.id + ': ' + (j.error.message || 'xato'));
        const d = j.choices && j.choices[0] && j.choices[0].delta; if (!d) continue;
        if (typeof d.content === 'string' && d.content && (seen || d.content.trim())) { seen = true; text += d.content; onText(d.content); }
        for (const tc of d.tool_calls || []) {
          const k = tc.index || 0; const c = calls[k] || (calls[k] = { id: tc.id || 'call_' + k, name: '', args: '' });
          if (tc.id) c.id = tc.id; if (tc.function && tc.function.name) c.name += tc.function.name; if (tc.function && tc.function.arguments) c.args += tc.function.arguments;
        }
      }
    }
    if (!seen && !calls.some(Boolean)) throw new Error(p.id + ': bo‘sh javob');
    return { text, calls: calls.filter(Boolean) };
  }
  // Provayderlar bo'ylab: biri ishlamasa — keyingisi (matn oqib boshlangan bo'lsa to'xtaydi)
  async function oai(messages, opt) {
    const all = PROV(); if (!all.length) throw new Error('zaxira AI kaliti yo‘q');
    const list = all.filter(p => !(PCOOL.get(p.id) > Date.now())); if (!list.length) list.push(...all);
    const need = messages.some(m => Array.isArray(m.content));
    const order = need ? [...list.filter(p => p.vision), ...list.filter(p => !p.vision)] : list;
    let last, started = false;
    const on = t => { started = true; opt.onText && opt.onText(t); };
    for (const p of order) {
      if (last && left() < 8000) break;
      try {
        const msgs = !p.vision && need ? messages.map(m => Array.isArray(m.content) ? { role: m.role, content: m.content.filter(x => x.type === 'text').map(x => x.text).join('\n') + '\n(Rasm yuborildi, lekin bu model rasmni ko‘ra olmaydi — buni ayt.)' } : m) : messages;
        try { return { ...(await oaiOnce(p, msgs, { ...opt, onText: on })), prov: p.id }; }
        catch (e) { if (opt.tools && !started && /tool|function|bo‘sh javob/i.test(e.message)) return { ...(await oaiOnce(p, msgs, { ...opt, tools: false, onText: on })), prov: p.id }; throw e; }
      } catch (e) { last = e; if (started) throw e; PCOOL.set(p.id, Date.now() + (/bo‘sh javob/.test(e.message) ? 0 : /429|rate|limit|quota/i.test(e.message) ? 12e4 : /timeout/i.test(e.message) ? 6e4 : 6e5)); }
    }
    throw last;
  }
  // Ovozli xabar → matn (Groq Whisper, bepul)
  async function transcribe(b64) {
    const g = String(process.env.GROQ_API_KEY || '').trim(); if (!g) return '';
    const fd = new FormData();
    fd.append('file', new Blob([Buffer.from(b64, 'base64')], { type: 'audio/wav' }), 'ovoz.wav');
    fd.append('model', 'whisper-large-v3-turbo'); fd.append('response_format', 'json');
    const r = await tfetch('https://api.groq.com/openai/v1/audio/transcriptions', { method: 'POST', headers: { Authorization: 'Bearer ' + g }, body: fd }, 15000);
    const d = await r.json().catch(() => ({})); clearTimeout(r._tm); if (!r.ok) throw new Error('whisper: ' + ((d.error && d.error.message) || r.status));
    return String(d.text || '').trim();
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
    let txt = '';
    try {
      if (!KEY()) throw new Error('no gemini');
      const d = await call({ contents: [{ role: 'user', parts: [{ text: prompt }] }], generationConfig: { maxOutputTokens: 2000, responseMimeType: 'application/json', thinkingConfig: { thinkingLevel: 'low' } } });
      txt = ((d.candidates && d.candidates[0] && d.candidates[0].content && d.candidates[0].content.parts) || []).map(p => p.text || '').join('');
    } catch (e) {
      if (!hasFallback()) throw e;
      txt = (await oai([{ role: 'user', content: prompt }], { stream: false, maxTokens: 2000, json: true })).text;
    }
    const j = JSON.parse((String(txt).match(/\{[\s\S]*\}/) || [''])[0]);
    const data = { day, tip: j.tip || null, ideas: (j.ideas || []).slice(0, 6), quote: String(j.quote || '').slice(0, 200), tags: (Array.isArray(j.tags) ? j.tags : []).map(String).filter(t => /^#/.test(t)).slice(0, 10), question: String(j.question || '').slice(0, 200) };
    DAILY = { day, data }; return data;
  }

  // TEKSHIRUV: brauzerda /api/posts?aidiag=1 oching — kalit va model holatini ko'rsatadi
  let DIAG = null; // har ochilganda bepul limit yeyilmasin — 1 daqiqa eslab qolinadi
  async function diag() { if (!DIAG || Date.now() - DIAG.at > 6e4) DIAG = { at: Date.now(), p: diagRun() }; return DIAG.p; }
  async function diagRun() {
    const out = { kalit: KEY() ? 'bor (' + KEY().length + ' belgi)' : 'YO‘Q — Vercel’da GEMINI_API_KEY qo‘shing va Redeploy qiling' };
    for (const p of PROV()) {
      try { const r = await oaiOnce(p, [{ role: 'user', content: 'Bir so‘z bilan javob ber: salom' }], { stream: false, maxTokens: 300 }); out[p.id] = 'ISHLAYAPTI: ' + String(r.text).slice(0, 40); }
      catch (e) { out[p.id] = 'XATO: ' + String(e.message).slice(0, 200); }
    }
    if (!PROV().length) out.zaxira = 'yo‘q — GROQ_API_KEY yoki OPENROUTER_API_KEY qo‘shsangiz, Gemini band bo‘lganda ham Xalilboy javob beradi';
    if (!KEY()) return out;
    for (const m of MODELS()) {
      try { const d = await call({ contents: [{ role: 'user', parts: [{ text: 'Bir so‘z bilan: salom' }] }], generationConfig: { thinkingConfig: { thinkingLevel: 'low' } } }, m); out[m] = 'ISHLAYAPTI: ' + ((d.candidates && d.candidates[0] && d.candidates[0].content && d.candidates[0].content.parts || []).map(p => p.text || '').join('').slice(0, 40)); }
      catch (e) { out[m] = 'XATO: ' + String(e.message).slice(0, 200); }
    }
    try { await streamTurn({ system_instruction: { parts: [{ text: 'test' }] }, contents: [{ role: 'user', parts: [{ text: 'salom' }] }], tools: TOOLS, generationConfig: { thinkingConfig: { thinkingLevel: 'low' } } }, () => {}); out.xalilboy = 'ISHLAYAPTI (' + MODEL() + ')'; } catch (e) { out.xalilboy = 'XATO: ' + String(e.message).slice(0, 200); }
    try { const w = await webSearchRaw({ query: 'Toshkent ob-havo bugun' }); out.internet = w.summary ? 'ISHLAYAPTI' : 'bo‘sh'; } catch (e) { out.internet = 'bepul tarifda yopiq — Xalilboy o‘z bilimidan javob beradi (' + String(e.message).slice(0, 80) + ')'; }
    for (const m of TTS_MODELS()) { try { const r = await tfetch(BASE + m + ':generateContent', { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-goog-api-key': KEY() }, body: JSON.stringify({ contents: [{ parts: [{ text: 'Say: Salom' }] }], generationConfig: { responseModalities: ['AUDIO'], speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: 'Charon' } } } } }) }, 20000); const d = await r.json().catch(() => ({})); clearTimeout(r._tm); out['ovoz ' + m] = r.ok ? 'ISHLAYAPTI' : 'XATO: ' + String(d.error && d.error.message || r.status).slice(0, 120); } catch (e) { out['ovoz ' + m] = 'XATO: ' + String(e.message).slice(0, 80); } }
    return out;
  }

  function handle(req, user, isAdmin, send, res) { return ALS.run({ until: 0 }, () => handle2(req, user, isAdmin, send, res)); }
  async function handle2(req, user, isAdmin, send, res) {
    if (req.query.aidiag != null) return send(200, await diag());
    // Lenta uchun kunlik kontent (hamma uchun bir xil, CDN keshlaydi)
    // OVOZ: Gemini TTS (bepul tarif) — Jarvisdek xotirjam erkak ovozi, o'zbekcha ham. WAV qaytaradi.
    if (req.query.aitts != null) {
      if (req.method !== 'POST') return send(405, { error: 'POST' });
      if (!user) return send(401, { error: 'Telegram' });
      if (!KEY()) return send(503, { error: 'tts yo‘q' });
      if (!isAdmin && limited('tts' + user.id)) return send(429, { error: 'ko‘p' });
      const text = String((req.body || {}).text || '').replace(/\s+/g, ' ').trim().slice(0, 600);
      if (!text) return send(400, { error: 'bo‘sh' });
      const hit = TTS_C.get(text); if (hit) { res.setHeader('Content-Type', 'audio/wav'); res.setHeader('Cache-Control', 'private, max-age=86400'); res.status(200); return res.end(hit); }
      ALS.getStore().until = Date.now() + 40000;
      const lang = /[а-яё]/i.test(text) ? 'rus' : 'o‘zbek';
      const prompt = 'Read this aloud in ' + (lang === 'rus' ? 'Russian' : 'Uzbek') + ' like J.A.R.V.I.S. from Iron Man: calm, confident, warm, slightly witty, clear diction, natural pace. Text: ' + text;
      let pcm = null, last;
      for (const m of TTS_MODELS()) {
        if (TTS_COOL.get(m) > Date.now()) continue;
        try {
          const r = await tfetch(BASE + m + ':generateContent', { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-goog-api-key': KEY() },
            body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }], generationConfig: { responseModalities: ['AUDIO'], speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: process.env.TTS_VOICE || 'Charon' } } } } }) }, 25000);
          const d = await r.json().catch(() => ({})); clearTimeout(r._tm);
          if (!r.ok) throw new Error((d.error && d.error.message) || 'TTS ' + r.status);
          const part = ((d.candidates && d.candidates[0] && d.candidates[0].content && d.candidates[0].content.parts) || []).find(x => x.inlineData || x.inline_data);
          const b64 = part && (part.inlineData || part.inline_data).data; if (!b64) throw new Error('audio yo‘q');
          pcm = Buffer.from(b64, 'base64'); break;
        } catch (e) { last = e; TTS_COOL.set(m, Date.now() + (/quota|exceeded|429/i.test(e.message) ? 36e5 : /not found|no longer/i.test(e.message) ? 864e5 : 6e4)); }
      }
      if (!pcm) return send(503, { error: 'tts: ' + String(last && last.message || '').slice(0, 120) });
      const h = Buffer.alloc(44), sr = 24000; // 16-bit mono PCM → WAV sarlavha
      h.write('RIFF', 0); h.writeUInt32LE(36 + pcm.length, 4); h.write('WAVE', 8); h.write('fmt ', 12); h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(1, 22); h.writeUInt32LE(sr, 24); h.writeUInt32LE(sr * 2, 28); h.writeUInt16LE(2, 32); h.writeUInt16LE(16, 34); h.write('data', 36); h.writeUInt32LE(pcm.length, 40);
      const wav = Buffer.concat([h, pcm]); if (TTS_C.size > 60) TTS_C.clear(); TTS_C.set(text, wav);
      res.setHeader('Content-Type', 'audio/wav'); res.setHeader('Cache-Control', 'private, max-age=86400'); res.status(200); return res.end(wav);
    }
    if (req.query.aidaily != null) {
      ALS.getStore().until = Date.now() + 40000;
      const SCN = require('./_scenarios');
      const n = Math.floor(Date.now() / 864e5), sid = (n % SCN.TOTAL) + 1, sc = SCN.get(sid);
      const scen = sc ? { id: sid, title: sc.title, idea: sc.idea, dur: sc.dur, format: sc.format } : null;
      if (!KEY() && !hasFallback()) return send(200, { scen, tip: null, ideas: [], quote: '' });
      try { const d = await daily(); res.setHeader('Cache-Control', 'public, s-maxage=10800, stale-while-revalidate=86400'); return send(200, { ...d, scen }); }
      catch (e) { console.error('aidaily', e.message); return send(200, { scen, tip: null, ideas: [], quote: '' }); }
    }
    if (req.method !== 'POST') return send(405, { error: 'POST' });
    if (!user) return send(401, { error: 'Xalilboy bilan gaplashish uchun ilovani Telegram ichidan oching' });
    if (!KEY() && !hasFallback()) return send(503, { error: 'Xalilboy hali ulanmagan (Vercel’da GEMINI_API_KEY yoki GROQ_API_KEY yo‘q)' });
    if (!isAdmin && limited(String(user.id))) return send(429, { error: 'Xalilboy biroz dam olyapti — bir necha daqiqadan keyin yozing' });
    const b = req.body || {};
    const hist = (Array.isArray(b.messages) ? b.messages : []).slice(-20)
      .filter(m => m && typeof m.text === 'string' && m.text.trim())
      // eski «javob tayyorlay olmadim» xabarlari modelni chalg'itmasin (javobsiz savoli bilan birga olinadi)
      .reduce((a, m) => { if (m.role === 'ai' && /^Kechirasiz, hozir javob tayyorlay olmadim/.test(m.text)) { if (a.length && a[a.length - 1].role !== 'ai') a.pop(); } else a.push(m); return a; }, [])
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
    const me = b.me && typeof b.me === 'object' ? b.me : {};
    const meTxt = [me.role ? 'roli: ' + String(me.role).slice(0, 10) : '', me.has_profile === false ? 'profili hali yo‘q' : '', me.kind ? 'profil turi: ' + String(me.kind).slice(0, 12) : '', Array.isArray(me.specs) && me.specs.length ? 'kasblari: ' + me.specs.slice(0, 4).map(x => String(x).slice(0, 30)).join(', ') : '', me.city ? 'shahri: ' + String(me.city).slice(0, 30) : '', me.has_profile && Number(me.bio_len) < 60 ? 'profil matni juda qisqa' : '', me.has_profile && !Number(me.works) ? 'portfoliosi bo‘sh' : ''].filter(Boolean).join('; ');
    const ctx = { name: String(b.name || user.first_name || '').slice(0, 40), tab: String(b.tab || '').slice(0, 20), me: meTxt };
    const body = () => ({ system_instruction: { parts: [{ text: SYSTEM(ctx) }] }, contents, tools: TOOLS,
      generationConfig: { maxOutputTokens: b.deep ? 12000 : 4000, thinkingConfig: { thinkingLevel: b.deep ? 'high' : 'low' } } });

    // Oqim (SSE): mijoz matnni yozilayotgandek ko'radi
    ALS.getStore().until = Date.now() + 52000; // Vercel 60 soniyada uzadi — undan oldin albatta tugatamiz
    res.status(200);
    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('X-Accel-Buffering', 'no');
    const ev = o => { try { res.write('data: ' + JSON.stringify(o) + '\n\n'); } catch (e) {} };
    try { res.flushHeaders && res.flushHeaders(); } catch (e) {}
    ev({ t: 's', v: 'o‘ylayapman…' }); // birinchi bayt darhol — ulanish uzilmaydi
    async function runTool(c) {
      const a = c.args || {};
      if (c.name === 'open_section' && SECTIONS[a.section]) { ev({ t: 'open', v: a.section }); return { ok: true }; }
      if (c.name === 'find_people') { ev({ t: 's', v: 'bazadan odamlar qidirilmoqda…' }); const r = await findPeople(a); if (r.people.length) ev({ t: 'people', v: r.people }); return r; }
      if (c.name === 'draft_post') { const d = { role: a.role === 'Ijrochi' ? 'Ijrochi' : 'Brend', cat: String(a.cat || '').slice(0, 40), title: String(a.title || '').slice(0, 120), desc: String(a.desc || '').slice(0, 1000), price: String(a.price || '').slice(0, 60), city: String(a.city || '').slice(0, 60) }; ev({ t: 'post', v: d }); return { ok: true, note: 'Foydalanuvchiga e’lon tayyorligini va «E’lonni formaga qo‘yish» tugmasini bosishini ayt. E’lon matnini javobda qisqa ko‘rsat.' }; }
      if (c.name === 'write_bio') { const t = String(a.text || '').slice(0, 800); ev({ t: 'bio', v: t }); return { ok: true, note: 'Matnni javobda ko‘rsat va «Profilimga qo‘yish» tugmasini eslat.' }; }
      if (c.name === 'find_posts') { ev({ t: 's', v: 'e’lonlar qidirilmoqda…' }); return await findPosts(a); }
      if (c.name === 'web_search') { ev({ t: 's', v: 'internetdan qidirilmoqda: ' + String(a.query || '').slice(0, 60) }); const w = await webSearch(a); if (w.sources.length) ev({ t: 'src', v: w.sources }); return w; }
      return { error: 'unknown' };
    }
    let streamed = false; const out = t => { streamed = true; ev({ t: 'd', v: t }); };
    // Zaxira yo'l: Groq / OpenRouter (Gemini band, limit tugagan yoki kalit yo'q bo'lsa)
    async function fallbackRun() {
      // ovozli xabar: Whisper bilan matnga aylantiramiz
      for (const p of last.parts) if (p.inline_data && /^audio/.test(p.inline_data.mime_type)) {
        ev({ t: 's', v: 'ovoz tinglanmoqda…' });
        const heard = await transcribe(p.inline_data.data).catch(() => '');
        p.text = heard ? 'Foydalanuvchi ovozli xabarda shunday dedi: «' + heard + '». Javob boshida 🎤 «' + heard + '» deb yoz, keyin javob ber.' : '(Ovozli xabar yuborildi, lekin uni eshitib bo‘lmadi — matn bilan yozishni so‘ra.)';
        delete p.inline_data;
      }
      const msgs = toOAI(SYSTEM(ctx), contents.map(c => ({ ...c, parts: (c.parts || []).filter(p => !(p.text && /^Bu foydalanuvchining ovozli xabari/.test(p.text))) })), true);
      for (let step = 0; step < 4; step++) {
        const r = await oai(msgs, { stream: true, tools: step < 3, maxTokens: b.deep ? 8000 : 3000, onText: out });
        if (!r.calls.length) return;
        msgs.push({ role: 'assistant', content: r.text || null, tool_calls: r.calls.map(c => ({ id: c.id, type: 'function', function: { name: c.name, arguments: c.args || '{}' } })) });
        for (const c of r.calls) {
          let args = {}; try { args = JSON.parse(c.args || '{}'); } catch (e) {}
          const res2 = await runTool({ name: c.name, args });
          msgs.push({ role: 'tool', tool_call_id: c.id, content: JSON.stringify(res2).slice(0, 6000) });
        }
      }
    }
    async function geminiRun() {
      for (let step = 0; step < 5; step++) {
        const { parts } = await streamTurn(body(), out);
        const calls = parts.filter(p => p.functionCall).map(p => p.functionCall);
        if (!calls.length) return;
        contents.push({ role: 'model', parts });
        const resp = [];
        for (const c of calls) { const r = await runTool(c); resp.push({ functionResponse: c.id ? { id: c.id, name: c.name, response: r } : { name: c.name, response: r } }); }
        contents.push({ role: 'user', parts: resp });
      }
    }
    try {
      // barcha Gemini modellari band bo'lsa, vaqt yo'qotmay to'g'ri zaxiraga o'tamiz
      let viaFallback = !KEY() || (hasFallback() && MODELS().every(m => COOL.get(m) > Date.now()));
      if (!viaFallback) {
        try {
          await geminiRun();
        } catch (e) {
          if (streamed || /xavfsizlik filtri/.test(e.message) || !hasFallback()) throw e;
          console.error('gemini → zaxira', e.message); viaFallback = true;
        }
      }
      if (viaFallback) {
        try { await fallbackRun(); }
        catch (e) { // zaxira ham yiqildi — vaqt bo'lsa Gemini'ga oxirgi marta urinamiz
          console.error('zaxira', e.message);
          if (streamed || !KEY() || left() < 12000) throw e;
          await geminiRun();
        }
      }
      if (!streamed) throw new Error('bo‘sh javob');
      ev({ t: 'end' });
    } catch (e) {
      console.error('ai', e.message);
      ev({ t: 'err', v: (/xavfsizlik filtri/.test(e.message) ? 'Bu so‘rovga javob bera olmayman — boshqacha savol bering' : /timeout/i.test(e.message) ? 'Javob kechikdi — «Qayta urinish»ni bosing' : /high demand|overloaded|unavailable|try again/i.test(e.message) ? 'AI serverlari hozir juda band — 1 daqiqadan keyin qayta yozing' : /quota|exhausted|429/i.test(e.message) ? 'Bepul AI limiti hozircha tugadi — birozdan keyin qayta urinib ko‘ring' : /api key|API_KEY|permission|401|403/i.test(e.message) ? 'Gemini kaliti noto‘g‘ri yoki yoqilmagan' : /location|region|not supported in your country/i.test(e.message) ? 'Gemini bu hududda ishlamayapti' : 'Xalilboy hozir javob bera olmadi. Birozdan keyin urinib ko‘ring') + (isAdmin ? '\n\n[admin] ' + String(e.message).slice(0, 300) : '') });
    }
    res.end();
  }
  return handle;
};
