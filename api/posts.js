const crypto = require('crypto');

const CATS = ['G‘oya sotuvi', 'Mobilograf', 'SMM'];
const ROLES = ['Brend', 'SMM', 'Mobilograf'];

// NARXLAR VA LIMITLAR: shu yerdan o'zgartirasiz
const PRODUCTS = {
  vip: { name: 'VIP e’lon', stars: 50, uzs: 15000 },
  middle: { name: 'Middle (30 kun)', stars: 150, uzs: 39000 },
  pro: { name: 'Pro (30 kun)', stars: 350, uzs: 89000 }
};
const LIMITS = { free: 3, middle: 10, pro: 30 }; // 24 soatda e'lon soni

// Telegram foydalanuvchisini tekshirish (soxtalashtirib bo'lmaydi)
function getUser(initData) {
  if (!initData || !process.env.BOT_TOKEN) return null;
  const params = new URLSearchParams(initData);
  const hash = params.get('hash');
  if (!hash) return null;
  params.delete('hash');
  const check = [...params.entries()].map(([k, v]) => k + '=' + v).sort().join('\n');
  const secret = crypto.createHmac('sha256', 'WebAppData').update(process.env.BOT_TOKEN.trim()).digest();
  const sign = crypto.createHmac('sha256', secret).update(check).digest('hex');
  if (sign.length !== hash.length || !crypto.timingSafeEqual(Buffer.from(sign), Buffer.from(hash))) return null;
  if (Date.now() / 1000 - Number(params.get('auth_date')) > 86400) return null;
  try { return JSON.parse(params.get('user')); } catch (e) { return null; }
}

async function db(path, options = {}) {
  const url = process.env.SUPABASE_URL.trim().replace(/\/+$/, '').replace(/\/rest\/v1$/, '');
  const key = process.env.SUPABASE_KEY.trim();
  const headers = { apikey: key, 'Content-Type': 'application/json', ...options.headers };
  if (key.startsWith('eyJ')) headers.Authorization = 'Bearer ' + key;
  const r = await fetch(url + '/rest/v1/' + path, { ...options, headers });
  if (!r.ok) throw new Error(r.status + ' ' + (await r.text()));
  const text = await r.text();
  return text ? JSON.parse(text) : [];
}

const post = data => ({ method: 'POST', body: JSON.stringify(data) });
const patch = data => ({ method: 'PATCH', body: JSON.stringify(data) });
const rpc = (name, data) => db('rpc/' + name, post(data));
const adminId = () => String(process.env.ADMIN_ID || '').trim();

async function tg(method, data) {
  const r = await fetch('https://api.telegram.org/bot' + process.env.BOT_TOKEN.trim() + '/' + method, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data)
  });
  const out = await r.json().catch(() => ({}));
  if (!r.ok || out.ok === false) throw new Error('Telegram ' + method + ': ' + (out.description || r.status));
  return out.result;
}
const notify = (chat, text) => tg('sendMessage', { chat_id: chat, text }).catch(e => console.error(e));

const hookSecret = () => crypto.createHmac('sha256', process.env.BOT_TOKEN.trim()).update('webhook').digest('hex');

async function activeSub(userId) {
  const [s] = await db('subs?select=*&user_id=eq.' + Number(userId) + '&expires_at=gt.' + new Date().toISOString());
  return s || null;
}

// Sotib olish mumkinligini tekshiradi, xato bo'lsa matn qaytaradi
async function cannotBuy(userId, product, postId) {
  if (!PRODUCTS[product]) return 'Bunday tarif yo‘q';
  if (product === 'vip') {
    const [p] = await db('posts?select=*&id=eq.' + Number(postId) + '&user_id=eq.' + Number(userId));
    if (!p) return 'E’lon topilmadi';
    if (p.vip) return 'Bu e’lon allaqachon VIP';
  } else if (product === 'middle') {
    const s = await activeSub(userId);
    if (s && s.plan === 'pro') return 'Sizda Pro faol';
  }
  return null;
}

// Telegram'dan keladigan xabarlar (to'lov shu yerga tushadi)
async function webhook(update) {
  const q = update.pre_checkout_query;
  if (q) {
    const [product, postId] = String(q.invoice_payload).split(':');
    let error = await cannotBuy(q.from.id, product, postId);
    if (!error && (q.currency !== 'XTR' || q.total_amount !== PRODUCTS[product].stars)) error = 'Narx o‘zgargan, qaytadan urinib ko‘ring';
    return tg('answerPreCheckoutQuery', { pre_checkout_query_id: q.id, ok: !error, ...(error && { error_message: error }) });
  }

  const m = update.message;
  if (!m || !m.from) return;
  const paid = m.successful_payment;

  if (paid) {
    const [product, postId] = String(paid.invoice_payload).split(':');
    const charge = paid.telegram_payment_charge_id;
    const find = () => db('payments?select=*&charge_id=eq.' + encodeURIComponent(charge));
    let [row] = await find();
    if (!row) {
      await db('payments', post({
        user_id: m.from.id, username: m.from.username || null, product, post_id: Number(postId) || null,
        method: 'stars', amount: paid.total_amount, charge_id: charge
      }));
      [row] = await find();
    }
    if (row.status !== 'pending') return;
    try {
      await rpc('apply_payment', { p_id: row.id });
    } catch (e) {
      // Xizmatni berib bo'lmasa, Stars qaytariladi
      if (!/post_topilmadi|pro_faol/.test(e.message)) throw e;
      await tg('refundStarPayment', { user_id: m.from.id, telegram_payment_charge_id: charge });
      await db('payments?id=eq.' + row.id, patch({ status: 'refunded' }));
      return notify(m.chat.id, 'Xizmatni yoqib bo‘lmadi, Stars qaytarildi.');
    }
    await notify(m.chat.id, 'To‘lov qabul qilindi ✅ ' + PRODUCTS[product].name + ' yoqildi.');
    return notify(adminId(), 'YANGI TO‘LOV #' + row.id + '\n' + PRODUCTS[product].name + ': ' + paid.total_amount + ' Stars\nKimdan: ' + (m.from.username ? '@' + m.from.username : m.from.id));
  }

  const text = String(m.text || '');
  const cmd = text.split(/[\s@]/)[0];
  if (cmd === '/start') return notify(m.chat.id, 'SYNAPSE’ga xush kelibsiz! Pastdagi Synapse tugmasini bosing.\n/terms - shartlar\n/paysupport - to‘lov bo‘yicha yordam');
  if (cmd === '/terms') return notify(m.chat.id, 'Shartlar: VIP e’lonni lentada yuqoriga chiqaradi. Middle va Pro 30 kun amal qiladi, avtomatik uzaytirilmaydi. Xizmat yoqilmasa, pul qaytariladi. SYNAPSE e’lon egalari o‘rtasidagi bitimga kafil emas. Yordam: /paysupport');
  if (cmd === '/paysupport' || cmd === '/support') {
    const rest = text.slice(cmd.length).trim();
    if (!rest) return notify(m.chat.id, 'Muammoni shunday yozing:\n/paysupport muammo matni');
    await notify(adminId(), 'YORDAM so‘rovi\nKimdan: ' + (m.from.username ? '@' + m.from.username : m.from.id) + '\n' + rest);
    return notify(m.chat.id, 'So‘rovingiz adminga yuborildi.');
  }
  if (cmd === '/refund' && String(m.from.id) === adminId()) {
    const id = Number(text.split(/\s+/)[1]);
    const [p] = id ? await db('payments?select=*&id=eq.' + id) : [];
    if (!p || p.status !== 'paid') return notify(m.chat.id, 'Bunday to‘langan to‘lov topilmadi. Namuna: /refund 12');
    if (p.method === 'stars') await tg('refundStarPayment', { user_id: p.user_id, telegram_payment_charge_id: p.charge_id });
    await rpc('refund_payment', { p_id: p.id });
    return notify(m.chat.id, p.method === 'stars' ? 'Stars qaytarildi, xizmat bekor qilindi.' : 'Xizmat bekor qilindi. Pulni kartadan o‘zingiz qaytaring.');
  }
}

// Shikoyatni adminga bot orqali yuborish
const lastReport = new Map();

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  const act = String(req.query.act || '');

  if (req.query.hook) {
    if (req.method !== 'POST' || !process.env.BOT_TOKEN || req.headers['x-telegram-bot-api-secret-token'] !== hookSecret()) return res.status(401).json({});
    try {
      await webhook(req.body || {});
      return res.status(200).json({ ok: true });
    } catch (e) {
      console.error(e);
      return res.status(500).json({}); // Telegram qayta yuboradi
    }
  }

  const user = getUser(req.headers['x-telegram-init-data']);
  const isAdmin = !!user && String(user.id) === String(process.env.ADMIN_ID || '').trim();
  const send = (code, data) => res.status(code).json(data);

  try {
    if (req.method === 'GET') {
      const rows = await db('posts?select=*&order=vip.desc,created_at.desc&limit=200');
      // Tolov jadvali hali yaratilmagan bo'lsa ham lenta ishlayveradi
      let subs = [], pay = null;
      try {
        subs = await db('subs?select=*&expires_at=gt.' + new Date().toISOString());
        const mine = user && subs.find(s => String(s.user_id) === String(user.id));
        pay = {
          products: PRODUCTS, limits: LIMITS,
          me: mine ? { plan: mine.plan, expires: mine.expires_at, vipLeft: mine.vip_left } : { plan: 'free' },
          card: user && process.env.PAY_CARD ? { number: process.env.PAY_CARD.trim(), name: String(process.env.PAY_NAME || '').trim() } : null,
          pending: isAdmin ? await db('payments?select=*&status=eq.pending&method=eq.card&order=created_at.asc') : []
        };
      } catch (e) {
        console.error(e);
      }
      return send(200, {
        isAdmin, pay,
        posts: rows.map(p => ({
          id: p.id, cat: p.cat, role: p.role, title: p.title, desc: p.description,
          price: p.price, contact: p.contact, vip: p.vip,
          plan: (subs.find(s => String(s.user_id) === String(p.user_id)) || {}).plan || null,
          mine: !!user && String(p.user_id) === String(user.id),
          canDelete: !!user && (isAdmin || String(p.user_id) === String(user.id))
        }))
      });
    }

    if (!user) return send(401, { error: 'Ilovani Telegram bot ichidan oching' });

    if (req.method === 'POST' && act) {
      const b = req.body || {};

      if (act === 'setup' && isAdmin) {
        await tg('setWebhook', {
          url: 'https://' + req.headers.host + '/api/posts?hook=1',
          secret_token: hookSecret(), allowed_updates: ['message', 'pre_checkout_query']
        });
        return send(200, { ok: true });
      }

      if (act === 'decide' && isAdmin) {
        const [p] = await db('payments?select=*&method=eq.card&status=eq.pending&id=eq.' + Number(b.id));
        if (!p) return send(404, { error: 'To‘lov topilmadi' });
        if (b.ok === true) await rpc('apply_payment', { p_id: p.id });
        else await db('payments?id=eq.' + p.id, patch({ status: 'rejected' }));
        await notify(p.user_id, b.ok === true ? 'To‘lov tasdiqlandi ✅ ' + PRODUCTS[p.product].name + ' yoqildi.' : 'To‘lov tasdiqlanmadi. Yordam: /paysupport');
        return send(200, { ok: true });
      }

      if (act === 'usevip') {
        const ok = await rpc('use_vip', { p_user: user.id, p_post: Number(b.postId) }).catch(e => { if (/post_topilmadi/.test(e.message)) return false; throw e; });
        return ok === true ? send(200, { ok: true }) : send(400, { error: 'Bepul VIP qolmagan yoki e’lon allaqachon VIP' });
      }

      if (act === 'invoice' || act === 'card') {
        const postId = b.product === 'vip' ? Number(b.postId) || 0 : 0;
        const error = await cannotBuy(user.id, b.product, postId);
        if (error) return send(400, { error });
        const item = PRODUCTS[b.product];

        if (act === 'invoice') {
          const link = await tg('createInvoiceLink', {
            title: item.name, description: 'SYNAPSE: ' + item.name,
            payload: b.product + ':' + postId, currency: 'XTR',
            prices: [{ label: item.name, amount: item.stars }]
          });
          return send(200, { link });
        }

        if (!process.env.PAY_CARD) return send(400, { error: 'Karta orqali to‘lov yoqilmagan' });
        const ref = String(b.ref || '').trim();
        if (ref.length < 3 || ref.length > 100) return send(400, { error: 'Ismingiz va to‘lov vaqtini yozing' });
        const waiting = await db('payments?select=*&status=eq.pending&method=eq.card&user_id=eq.' + Number(user.id));
        if (waiting.some(w => w.product === b.product && (w.post_id || 0) === postId)) return send(400, { error: 'Bu to‘lov tekshirilmoqda' });
        if (waiting.length >= 3) return send(429, { error: 'Avvalgi to‘lovlar tekshirilishini kuting' });
        await db('payments', post({
          user_id: user.id, username: user.username || null, product: b.product, post_id: postId || null,
          method: 'card', amount: item.uzs, ref
        }));
        await notify(adminId(), 'KARTA TO‘LOVI kutilmoqda\n' + item.name + ': ' + item.uzs + ' so‘m\nKimdan: ' + (user.username ? '@' + user.username : user.id) + '\nIzoh: ' + ref + '\nBankda tekshirib, ilovadagi Tariflar bo‘limida tasdiqlang.');
        return send(200, { ok: true });
      }

      return send(403, { error: 'Ruxsat yo‘q' });
    }

    if (req.method === 'POST' && req.query.report) {
      const id = String(req.query.report);
      if (!/^\d+$/.test(id)) return send(400, { error: 'ID noto‘g‘ri' });
      if (Date.now() - (lastReport.get(user.id) || 0) < 60000) return send(429, { error: '1 daqiqadan keyin urinib ko‘ring' });
      const [p] = await db('posts?select=*&id=eq.' + id);
      if (!p) return send(404, { error: 'E’lon topilmadi' });
      const who = user.username ? '@' + user.username : 'ID ' + user.id;
      const r = await fetch('https://api.telegram.org/bot' + process.env.BOT_TOKEN.trim() + '/sendMessage', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          chat_id: String(process.env.ADMIN_ID || '').trim(),
          text: 'SHIKOYAT\nE’lon #' + p.id + ': ' + p.title + '\nEgasi: @' + p.contact + '\nShikoyatchi: ' + who
        })
      });
      if (!r.ok) return send(502, { error: 'Shikoyat yuborilmadi' });
      lastReport.set(user.id, Date.now());
      return send(200, { ok: true });
    }

    if (req.method === 'POST') {
      const b = req.body || {};
      const str = v => String(v || '').trim();
      const title = str(b.title), desc = str(b.desc), price = str(b.price) || 'Kelishiladi';
      // Oddiy foydalanuvchi faqat o'z username'i bilan joylaydi
      const typed = str(b.contact).replace(/^https?:\/\/t\.me\//i, '').replace(/^@+/, '');
      const contact = isAdmin ? (typed || user.username || '') : (user.username || '');
      if (!contact) return send(400, { error: 'Telegram sozlamalarida username o‘rnating' });

      if (!CATS.includes(b.cat) || !ROLES.includes(b.role)) return send(400, { error: 'Yo‘nalish noto‘g‘ri' });
      if (!title || title.length > 120) return send(400, { error: 'Sarlavha 1–120 belgi bo‘lsin' });
      if (!desc || desc.length > 1500) return send(400, { error: 'Tavsif 1–1500 belgi bo‘lsin' });
      if (price.length > 60) return send(400, { error: 'Narx juda uzun' });
      if (!/^[A-Za-z0-9_]{4,32}$/.test(contact)) return send(400, { error: 'Telegram @username kiriting' });

      // Tarif bo'yicha kunlik limit
      if (!isAdmin) {
        const sub = await activeSub(user.id).catch(() => null);
        const limit = LIMITS[sub ? sub.plan : 'free'];
        const since = new Date(Date.now() - 86400000).toISOString();
        const recent = await db('posts?select=id&user_id=eq.' + Number(user.id) + '&created_at=gte.' + since);
        if (recent.length >= limit) return send(429, { error: '24 soatlik limit tugadi (' + limit + ' ta). Tariflar bo‘limiga qarang' });
      }

      await db('posts', {
        method: 'POST',
        body: JSON.stringify({
          user_id: user.id, cat: b.cat, role: b.role, title, description: desc,
          price, contact, vip: isAdmin && b.vip === true
        })
      });
      return send(201, { ok: true });
    }

    if (req.method === 'DELETE') {
      const id = String(req.query.id || '');
      if (!/^\d+$/.test(id)) return send(400, { error: 'ID noto‘g‘ri' });
      const owner = isAdmin ? '' : '&user_id=eq.' + Number(user.id);
      const gone = await db('posts?id=eq.' + id + owner, { method: 'DELETE', headers: { Prefer: 'return=representation' } });
      if (!gone.length) return send(403, { error: 'Faqat o‘z e’loningizni o‘chira olasiz' });
      return send(200, { ok: true });
    }

    return send(405, { error: 'Ruxsat yo‘q' });
  } catch (e) {
    console.error(e);
    return send(500, { error: 'Baza bilan aloqa yo‘q' });
  }
};
