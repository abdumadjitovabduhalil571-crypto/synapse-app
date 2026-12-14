const crypto = require('crypto');

const CATS = ['G‘oya sotuvi', 'Mobilograf', 'SMM'];
const ROLES = ['Brend', 'SMM', 'Mobilograf'];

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

async function db(query, options = {}) {
  const url = process.env.SUPABASE_URL.trim().replace(/\/+$/, '').replace(/\/rest\/v1$/, '');
  const key = process.env.SUPABASE_KEY.trim();
  const headers = { apikey: key, 'Content-Type': 'application/json', ...options.headers };
  if (key.startsWith('eyJ')) headers.Authorization = 'Bearer ' + key;
  const r = await fetch(url + '/rest/v1/posts' + query, { ...options, headers });
  if (!r.ok) throw new Error(r.status + ' ' + (await r.text()));
  const text = await r.text();
  return text ? JSON.parse(text) : [];
}

// Shikoyatni adminga bot orqali yuborish
const lastReport = new Map();

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  const user = getUser(req.headers['x-telegram-init-data']);
  const isAdmin = !!user && String(user.id) === String(process.env.ADMIN_ID || '').trim();
  const send = (code, data) => res.status(code).json(data);

  try {
    if (req.method === 'GET') {
      const rows = await db('?select=*&order=vip.desc,created_at.desc&limit=200');
      return send(200, {
        isAdmin,
        posts: rows.map(p => ({
          id: p.id, cat: p.cat, role: p.role, title: p.title, desc: p.description,
          price: p.price, contact: p.contact, vip: p.vip,
          canDelete: !!user && (isAdmin || String(p.user_id) === String(user.id))
        }))
      });
    }

    if (!user) return send(401, { error: 'Ilovani Telegram bot ichidan oching' });

    if (req.method === 'POST' && req.query.report) {
      const id = String(req.query.report);
      if (!/^\d+$/.test(id)) return send(400, { error: 'ID noto‘g‘ri' });
      if (Date.now() - (lastReport.get(user.id) || 0) < 60000) return send(429, { error: '1 daqiqadan keyin urinib ko‘ring' });
      const [p] = await db('?select=*&id=eq.' + id);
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

      // Spamdan himoya: 1 soatda 5 ta e'lon
      if (!isAdmin) {
        const since = new Date(Date.now() - 3600000).toISOString();
        const recent = await db('?select=id&user_id=eq.' + Number(user.id) + '&created_at=gte.' + since);
        if (recent.length >= 5) return send(429, { error: '1 soatda 5 tagacha e’lon joylash mumkin' });
      }

      await db('', {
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
      const gone = await db('?id=eq.' + id + owner, { method: 'DELETE', headers: { Prefer: 'return=representation' } });
      if (!gone.length) return send(403, { error: 'Faqat o‘z e’loningizni o‘chira olasiz' });
      return send(200, { ok: true });
    }

    return send(405, { error: 'Ruxsat yo‘q' });
  } catch (e) {
    console.error(e);
    return send(500, { error: 'Baza bilan aloqa yo‘q' });
  }
};
