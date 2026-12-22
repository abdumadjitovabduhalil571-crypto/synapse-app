// SYNAPSE: ilova ichidagi chat, kelishuv (kafolatli to'lov), baho va sharh, shikoyat
// Pul oqimi: mijoz platforma kartasiga to'laydi -> admin tasdiqlaydi -> ijrochi ishni topshiradi ->
// mijoz qabul qiladi -> admin ijrochiga (komissiyasiz qismini) o'tkazadi. Nizo bo'lsa admin hal qiladi.

const MSG_MAX = 1000;
const IMG_FULL = 420 * 1024, IMG_THUMB = 120 * 1024;
const OPEN_ST = '(offer,accepted,paying,paying_direct,paid,delivered,paying2,dispute)';
const checkJpeg = (b64, max) => { const s = String(b64 || '').replace(/^data:image\/jpeg;base64,/, ''); if (!s || s.length > max * 1.4 || !/^[A-Za-z0-9+/]+=*$/.test(s)) return null; const buf = Buffer.from(s, 'base64'); return buf.length >= 100 && buf.length <= max && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff ? s : null; };
const cardDigits = v => String(v || '').replace(/\D/g, '');
const REF_DAYS = 3;
const FOUNDERS = 100;                          // birinchi 100 ta profil — «🌱 Asoschi»
const FOUNDER_UNTIL = '2027-04-01T00:00:00Z';  // asoschilar uchun 0% komissiya shu sanagacha
const IG_RE = /^[a-z0-9._]{2,30}$/;
// Brifdagi so'zlar -> yo'nalishlar (aqlli tanlash)
const SYN = {
  reels: ['Mobilograf', 'Reels-maker', 'Montajchi'], rils: ['Mobilograf', 'Reels-maker'], mobilograf: ['Mobilograf'], video: ['Videograf', 'Mobilograf', 'Montajchi'], ролик: ['Videograf', 'Mobilograf'], видео: ['Videograf', 'Mobilograf'],
  montaj: ['Montajchi'], монтаж: ['Montajchi'], foto: ['Fotograf'], фото: ['Fotograf'], suratga: ['Fotograf', 'Mobilograf'], photo: ['Fotograf'], dron: ['Dron-operator'], дрон: ['Dron-operator'],
  smm: ['SMM-menejer', 'Kontent-menejer'], смм: ['SMM-menejer'], instagram: ['SMM-menejer', 'Blogger', 'Mobilograf'], target: ['Targetolog'], таргет: ['Targetolog'], reklama: ['Targetolog', 'Marketolog', 'Blogger'], реклам: ['Targetolog', 'Blogger'],
  marketing: ['Marketolog'], маркетинг: ['Marketolog'], kontent: ['Kontent-menejer', 'SMM-menejer'], matn: ['Kopirayter'], текст: ['Kopirayter'], kopirayt: ['Kopirayter'], ssenariy: ['Ssenarist'], сценари: ['Ssenarist'],
  logo: ['Logo va brend-dizayner', 'Grafik dizayner'], лого: ['Logo va brend-dizayner'], dizayn: ['Grafik dizayner', 'UI/UX dizayner'], дизайн: ['Grafik dizayner'], banner: ['Grafik dizayner'], sayt: ['UI/UX dizayner'], ilova: ['UI/UX dizayner'],
  motion: ['Motion-dizayner'], animatsiya: ['Motion-dizayner'], анимац: ['Motion-dizayner'], '3d': ['3D-dizayner'], illyustr: ['Illyustrator'],
  model: ['Model'], модел: ['Model'], bloger: ['Blogger'], blogger: ['Blogger'], блогер: ['Blogger'], ugc: ['UGC-kreator'], aktyor: ['Aktyor'], актер: ['Aktyor'], diktor: ['Diktor'], ovoz: ['Diktor'], озвуч: ['Diktor'], boshlovchi: ['Boshlovchi (MC)'], ведущ: ['Boshlovchi (MC)'], elchi: ['Brend elchisi'], yuz: ['Model', 'Brend elchisi'],
  'to‘y': ['Videograf', 'Fotograf', 'Boshlovchi (MC)'], "to'y": ['Videograf', 'Fotograf', 'Boshlovchi (MC)'], свадьб: ['Videograf', 'Fotograf', 'Boshlovchi (MC)']
};
const AUTO_DONE_H = 72; // topshirilgandan keyin mijoz javob bermasa, ish avtomatik qabul qilinadi
const rate = new Map();
const CARD_RE = /(^|\D)(8600|9860|5614|4\d{3}|5[1-5]\d{2}|6262)( ?\d{4}){3}(\D|$)/;
const lastSeenW = new Map();
const clickCfg = () => { const s = String(process.env.CLICK_SERVICE_ID || '').trim(), m = String(process.env.CLICK_MERCHANT_ID || '').trim(), k = String(process.env.CLICK_SECRET_KEY || '').trim(); return s && m && k ? { service: s, merchant: m, secret: k } : null; };
const N = v => Number(v);
const isId = v => /^\d{1,15}$/.test(String(v || ''));
const clean = (v, max) => String(v == null ? '' : v).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u202A-\u202E\u2066-\u2069]/g, '').trim().slice(0, max);
const som = n => Number(n || 0).toLocaleString('ru-RU').replace(/\u00a0/g, ' ') + ' so‘m';
const fee = () => { const p = Number(process.env.COMMISSION || 10); return Number.isFinite(p) && p >= 0 && p <= 30 ? p : 10; };
const ST = {
  paying_direct: '⏳ Ijrochi to‘lovni tasdiqlashi kerak', paying2: '⏳ Qolgan to‘lov tasdiqlanmoqda',
  offer: '🟡 Taklif', accepted: '🤝 Kelishildi', paying: '⏳ To‘lov tekshirilmoqda', paid: '🔒 Pul platformada', delivered: '📦 Topshirildi',
  done: '✅ Yakunlandi', dispute: '⚖️ Nizo', cancelled: '✖️ Bekor qilindi', declined: '✖️ Rad etildi', refunded: '↩️ Pul qaytarildi'
};

function limited(uid, burstMs, perMin) {
  const now = Date.now(), r = rate.get(uid) || { last: 0, win: now, n: 0 };
  if (now - r.win > 60000) { r.win = now; r.n = 0; }
  if (now - r.last < burstMs || r.n >= perMin) return true;
  r.last = now; r.n++; rate.set(uid, r);
  if (rate.size > 5000) rate.clear();
  return false;
}

module.exports = function makeDeals(ctx) {
  const { db, tg, adminId, appUrl } = ctx;
  const ins = (t, row) => db(t, { method: 'POST', headers: { Prefer: 'return=representation' }, body: JSON.stringify(row) });
  const upd = (path, data) => db(path, { method: 'PATCH', headers: { Prefer: 'return=representation' }, body: JSON.stringify(data) });
  const say = (chat, text, kb) => tg('sendMessage', { chat_id: chat, text, ...(kb && { reply_markup: { inline_keyboard: kb } }) }).catch(() => {});
  const openBtn = chatId => [[{ text: '💬 Ilovada ochish', web_app: { url: appUrl() + '/?chat=' + chatId } }]];

  async function respUpdate(uid, mins) {
    const [p] = await db('profiles?select=resp_avg,resp_n&user_id=eq.' + N(uid)).catch(() => []);
    if (!p) return;
    const n = Math.min(50, p.resp_n || 0), avg = Math.round(((p.resp_avg || 0) * n + mins) / (n + 1));
    await db('profiles?user_id=eq.' + N(uid), { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ resp_avg: avg, resp_n: n + 1 }) }).catch(() => {});
  }
  function seen(uid) {
    const k = String(uid), t = lastSeenW.get(k) || 0;
    if (Date.now() - t < 5 * 6e4) return;
    lastSeenW.set(k, Date.now()); if (lastSeenW.size > 20000) lastSeenW.clear();
    return db('profiles?user_id=eq.' + N(uid), { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ last_seen: new Date().toISOString() }) }).catch(() => {});
  }
  async function nameOf(uid, fallback) {
    const [p] = await db('profiles?select=name,username&user_id=eq.' + N(uid)).catch(() => []);
    return { name: clean((p && p.name) || fallback || 'Foydalanuvchi', 60), username: (p && p.username) || null };
  }
  async function getChat(id, uid) {
    if (!isId(id)) return null;
    const [c] = await db('chats?select=*&id=eq.' + N(id));
    if (!c || (String(c.a) !== String(uid) && String(c.b) !== String(uid))) return null;
    return c;
  }
  const side = (c, uid) => (String(c.a) === String(uid) ? 'a' : 'b');
  const other = (c, uid) => (side(c, uid) === 'a' ? c.b : c.a);

  async function openChat(me, meName, otherId) {
    if (!isId(otherId) || String(otherId) === String(me)) throw Object.assign(new Error('O‘zingiz bilan chat ochib bo‘lmaydi'), { code: 400 });
    const a = Math.min(N(me), N(otherId)), b = Math.max(N(me), N(otherId));
    const [ex] = await db('chats?select=*&a=eq.' + a + '&b=eq.' + b);
    if (ex) return ex;
    const [o] = await db('profiles?select=user_id&user_id=eq.' + N(otherId)).catch(() => []);
    const [bu] = o ? [o] : await db('bot_users?select=user_id&user_id=eq.' + N(otherId)).catch(() => []);
    if (!bu) throw Object.assign(new Error('Foydalanuvchi topilmadi'), { code: 404 });
    const mine = await nameOf(me, meName), his = await nameOf(otherId);
    const row = { a, b, a_name: a === N(me) ? mine.name : his.name, b_name: b === N(me) ? mine.name : his.name, a_unread: 0, b_unread: 0, last_text: '', last_at: new Date().toISOString() };
    try { return (await ins('chats', row))[0]; }
    catch (e) { if (/23505|duplicate/.test(e.message)) return (await db('chats?select=*&a=eq.' + a + '&b=eq.' + b))[0]; throw e; }
  }

  async function addMsg(c, sender, text, kind, dealId) {
    const [m] = await ins('messages', { chat_id: c.id, sender: sender == null ? null : N(sender), text: clean(text, MSG_MAX), kind: kind || 'text', deal_id: dealId || null });
    const s = sender == null ? null : side(c, sender);
    const patch = { last_text: clean(text, 120), last_at: new Date().toISOString() };
    if (s !== 'a') patch.a_unread = (c.a_unread || 0) + 1;
    if (s !== 'b') patch.b_unread = (c.b_unread || 0) + 1;
    await db('chats?id=eq.' + c.id, { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify(patch) }).catch(() => {});
    Object.assign(c, patch);
    return m;
  }

  // Botdan xabar: chat ochiq turganda har xabarga emas — 3 daqiqada bir marta
  async function ping(c, to, text, force) {
    const k = String(to) === String(c.a) ? 'a' : 'b', col = k + '_notified';
    if (!force && c[col] && Date.now() - new Date(c[col]).getTime() < 180000) return;
    if (!force && !(await prefsOf(to)).chat) return;
    await db('chats?id=eq.' + c.id, { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ [col]: new Date().toISOString() }) }).catch(() => {});
    await say(N(to), text, openBtn(c.id));
  }

  // 72 soat ichida mijoz javob bermasa — avtomatik qabul
  async function autoDone(d) {
    if (d.status === 'delivered' && !(d.pay_mode === 'direct' && d.split) && d.delivered_at && Date.now() - new Date(d.delivered_at).getTime() > AUTO_DONE_H * 36e5) {
      const [x] = await upd('deals?id=eq.' + d.id + '&status=eq.delivered', { status: 'done', done_at: new Date().toISOString() }).catch(() => []);
      if (x) { await afterDone(x, true); return x; }
    }
    return d;
  }
  async function afterDone(d, auto) {
    const [p] = await db('profiles?select=deals_done&user_id=eq.' + N(d.worker)).catch(() => []);
    if (p) await db('profiles?user_id=eq.' + N(d.worker), { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ deals_done: (p.deals_done || 0) + 1 }) }).catch(() => {});
    if (d.pay_mode === 'direct') return; // pul to'g'ridan ijrochiga o'tgan
    const net = Math.round(d.price * (100 - (d.fee ?? fee())) / 100);
    await say(adminId(), '💸 IJROCHIGA TO‘LASH KERAK' + (auto ? ' (avto-qabul, 72 soat)' : '') + '\nKelishuv #' + d.id + ': ' + d.title + '\nSumma: ' + som(d.price) + ' → ijrochiga ' + som(net) + ' (' + (d.fee ?? fee()) + '% komissiya)\nIjrochi ID: ' + d.worker,
      [[{ text: '✅ To‘landi', callback_data: 'po:' + d.id }]]);
  }

  async function dbLimited(key, win, max) {
    try { const r = await db('rpc/hit_rate', { method: 'POST', body: JSON.stringify({ k: String(key).slice(0, 80), win, mx: max }) }); return r === false || (Array.isArray(r) && r[0] === false); }
    catch (e) { return false; }
  }
  async function insDeal(row, mode, split) {
    try { return (await ins('deals', { ...row, pay_mode: mode, split }))[0]; }
    catch (e) { if (!/pay_mode|split|column/i.test(e.message)) throw e; return (await ins('deals', { ...row, fee: row.fee || fee() }))[0]; }
  }
  async function workerFee(workerId) {
    if (Date.now() >= Date.parse(FOUNDER_UNTIL)) return fee();
    const [p] = await db('profiles?select=founder&user_id=eq.' + N(workerId)).catch(() => []);
    return p && p.founder ? 0 : fee();
  }
  // Bildirishnoma sozlamalari (jadval yo'q bo'lsa — hammasi yoqiq)
  async function prefsOf(uid) {
    const [r] = await db('notif_prefs?select=chat,jobs,digest&user_id=eq.' + N(uid)).catch(() => []);
    return { chat: !r || r.chat !== false, jobs: !r || r.jobs !== false, digest: !r || r.digest !== false };
  }
  const igCode = (uid, h) => 'SYN-' + require('crypto').createHmac('sha256', String(process.env.BOT_TOKEN || 'x')).update('ig:' + uid + ':' + h).digest('hex').slice(0, 6).toUpperCase();
  const mediaSig = path => require('crypto').createHmac('sha256', String(process.env.BOT_TOKEN || 'x')).update('media:' + path).digest('hex').slice(0, 24);
  const imgSig = id => require('crypto').createHmac('sha256', String(process.env.BOT_TOKEN || 'x')).update('cimg:' + id).digest('hex').slice(0, 20);
  const escrowOn = () => !!(process.env.PAY_CARD || clickCfg());
  const aktSig = (id, uid) => require('crypto').createHmac('sha256', String(process.env.BOT_TOKEN || 'x')).update('akt:' + id + ':' + uid).digest('hex').slice(0, 24);
  const dealView = (d, uid) => ({
    id: d.id, chat_id: d.chat_id, title: d.title, details: d.details, price: d.price, deadline: d.deadline, revisions: d.revisions, rev_used: d.rev_used || 0,
    status: d.status, fee: d.fee ?? fee(), by: String(d.by_user) === String(uid) ? 'me' : 'them', role: String(d.client) === String(uid) ? 'client' : 'worker',
    created_at: d.created_at, delivered_at: d.delivered_at, paid_out: !!d.paid_out,
    mode: d.pay_mode === 'direct' ? 'direct' : 'escrow', split: !!d.split,
    card: d.worker_card ? (String(d.worker) === String(uid) ? '•••• ' + String(d.worker_card).slice(-4) : (['accepted', 'delivered', 'paying_direct', 'paying2'].includes(d.status) ? String(d.worker_card).replace(/(\d{4})(?=\d)/g, '$1 ') : '•••• ' + String(d.worker_card).slice(-4))) : null,
    due: d.pay_mode === 'direct' ? (d.split ? Math.round(d.price / 2) : d.price) : d.price
  });

  async function route(req, user, isAdmin, send, res) {
    const q = req.query || {}, b = req.body || {}, M = req.method;
    const need = () => { if (!user) { send(401, { error: 'Ilovani Telegram bot ichidan oching' }); return false; } return true; };
    const uid = user && N(user.id);

    if (M === 'GET' && q.unread != null) {
      if (!user) return send(200, { n: 0 });
      const [x, y] = await Promise.all([db('chats?select=a_unread&a=eq.' + uid + '&a_unread=gt.0'), db('chats?select=b_unread&b=eq.' + uid + '&b_unread=gt.0')]).catch(() => [[], []]);
      return send(200, { n: x.reduce((s, r) => s + r.a_unread, 0) + y.reduce((s, r) => s + r.b_unread, 0) });
    }
    if (M === 'GET' && q.chats != null) {
      if (!need()) return;
      const [x, y] = await Promise.all([db('chats?select=*&a=eq.' + uid + '&order=last_at.desc&limit=100'), db('chats?select=*&b=eq.' + uid + '&order=last_at.desc&limit=100')]);
      const all = [...x, ...y].sort((p, r) => (p.last_at < r.last_at ? 1 : -1)).slice(0, 100);
      return send(200, { items: all.map(c => { const s = side(c, uid), o = s === 'a' ? 'b' : 'a'; return { id: c.id, with: c[o], name: c[o + '_name'], last: c.last_text, at: c.last_at, unread: c[s + '_unread'] || 0, blocked: !!c.blocked_by }; }) });
    }
    if (M === 'POST' && q.chatstart != null) {
      if (!need()) return;
      let target = null;
      if (isId(b.user)) target = N(b.user);
      else if (isId(b.post)) { const [p] = await db('posts?select=user_id&id=eq.' + N(b.post)); target = p && p.user_id; }
      else if (isId(b.app)) {
        const [a] = await db('campaign_apps?select=user_id,campaign_id&id=eq.' + N(b.app));
        const [c] = a ? await db('campaigns?select=user_id&id=eq.' + N(a.campaign_id)) : [];
        if (!c || String(c.user_id) !== String(uid)) return send(403, { error: 'Ruxsat yo‘q' });
        target = a.user_id;
      }
      if (!target) return send(404, { error: 'Foydalanuvchi topilmadi' });
      if (await dbLimited('c:' + uid, 3600, 40)) return send(429, { error: 'Bir soatda juda ko‘p yangi chat. Keyinroq urinib ko‘ring' });
      try { const c = await openChat(uid, user.first_name, target); return send(200, { chat: c.id }); }
      catch (e) { if (e.code) return send(e.code, { error: e.message }); throw e; }
    }
    if (M === 'GET' && q.msgs != null) {
      if (!need()) return;
      const c = await getChat(q.msgs, uid); if (!c) return send(404, { error: 'Chat topilmadi' });
      const s = side(c, uid), o = s === 'a' ? 'b' : 'a';
      const after = isId(q.after) ? '&id=gt.' + N(q.after) : '';
      const [msgs, deals, prof] = await Promise.all([
        db('messages?select=id,sender,text,kind,deal_id,created_at&chat_id=eq.' + c.id + after + '&order=id.desc&limit=80'),
        db('deals?select=*&chat_id=eq.' + c.id + '&order=id.desc&limit=20'),
        db('profiles?select=*&user_id=eq.' + N(c[o])).catch(() => [])
      ]);
      await seen(uid);
      if (c[s + '_unread']) await db('chats?id=eq.' + c.id, { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ [s + '_unread']: 0 }) }).catch(() => {});
      const ds = []; for (const d of deals) ds.push(dealView(await autoDone(d), uid));
      const doneIds = ds.filter(d => d.status === 'done').map(d => d.id);
      const rated = doneIds.length ? (await db('reviews?select=deal_id&author=eq.' + uid + '&deal_id=in.(' + doneIds.join(',') + ')').catch(() => [])).map(r => r.deal_id) : [];
      const p = prof[0];
      return send(200, {
        chat: { id: c.id, with: c[o], name: c[o + '_name'], blocked: !!c.blocked_by, blockedByMe: String(c.blocked_by) === String(uid) },
        who: p ? { id: p.user_id, avatar: p.avatar_id ? '/api/posts?r=people&img=' + p.avatar_id + '&s=t' : null, verified: !!p.verified, rating: p.rating_n ? Math.round(p.rating_sum / p.rating_n * 10) / 10 : null, reviews: p.rating_n || 0, done: p.deals_done || 0, spec: (p.specialties || [])[0] || '', seen: p.last_seen || null, resp: p.resp_n >= 2 ? p.resp_avg : null, premium: !!p.tg_premium, pstatus: p.pstatus || null, ig: (p.socials && p.socials.ig) || p.ig_handle || null } : null,
        messages: msgs.reverse().map(m => { if (m.kind === 'voice' && /^media:tg\|/.test(m.text || '')) return { id: m.id, me: String(m.sender) === String(uid), sys: false, kind: 'voice', text: '🎤', media: '/api/posts?ctg=' + m.id + '&s=' + mediaSig('tg:' + m.id), dur: Number(m.text.split('|')[1]) || 0, deal: null, at: m.created_at }; if ((m.kind === 'video' || m.kind === 'voice') && /^media:expired\|/.test(m.text || '')) return { id: m.id, me: String(m.sender) === String(uid), sys: false, kind: m.kind, text: m.kind === 'video' ? '🎬' : '🎤', media: null, gone: true, dur: Number(m.text.split('|')[1]) || 0, deal: null, at: m.created_at }; const md = (m.kind === 'video' || m.kind === 'voice') && /^media:[0-9a-z/._-]+\|\d{0,5}(\|\d{0,8})?$/i.test(m.text || '') ? m.text.slice(6).split('|') : null; if (md) return { id: m.id, me: String(m.sender) === String(uid), sys: false, kind: m.kind, text: m.kind === 'video' ? '🎬' : '🎤', media: '/api/posts?cmedia=' + encodeURIComponent(md[0]) + '&s=' + mediaSig(md[0]), dur: Number(md[1]) || 0, deal: null, at: m.created_at }; const im = m.kind === 'image' && /^img:\d+$/.test(m.text || '') ? m.text.slice(4) : null; return { id: m.id, me: String(m.sender) === String(uid), sys: m.sender == null || (m.kind !== 'text' && m.kind !== 'image'), text: im ? '📷' : m.text, kind: m.kind, img: im ? '/api/posts?cimg=' + im + '&s=' + imgSig(im) : null, deal: m.deal_id, at: m.created_at }; }),
        deals: ds, rated, fee: fee(), click: !!clickCfg(), escrow: escrowOn(), card: process.env.PAY_CARD ? { number: process.env.PAY_CARD.trim(), name: String(process.env.PAY_NAME || '').trim() } : null
      });
    }
    if (M === 'POST' && q.msg != null) {
      if (!need()) return;
      const c = await getChat(q.msg, uid); if (!c) return send(404, { error: 'Chat topilmadi' });
      if (c.blocked_by) return send(403, { error: 'Bu chat bloklangan' });
      const text = clean(b.text, MSG_MAX);
      if (!text) return send(400, { error: 'Xabar bo‘sh' });
      if (limited('m' + uid, 600, 40) || await dbLimited('m:' + uid, 60, 40)) return send(429, { error: 'Juda tez yozyapsiz, biroz kuting' });
      if (CARD_RE.test(text.replace(/[\s-]/g, ' '))) return send(400, { error: 'Karta raqamini chatda yubormang. To‘lov faqat «🤝 Kelishuv» orqali — shunda pulingiz himoyada.' });
      const [prev] = await db('messages?select=sender,created_at&chat_id=eq.' + c.id + '&order=id.desc&limit=1').catch(() => []);
      const m = await addMsg(c, uid, text, 'text');
      if (prev && prev.sender != null && String(prev.sender) !== String(uid)) {
        const mins = Math.max(1, Math.round((Date.now() - new Date(prev.created_at).getTime()) / 6e4));
        if (mins < 48 * 60) await respUpdate(uid, mins);
      }
      seen(uid);
      const me = side(c, uid);
      await ping(c, other(c, uid), '💬 ' + c[me + '_name'] + ':\n' + text.slice(0, 300));
      return send(200, { ok: true, id: m && m.id });
    }
    if (M === 'POST' && q.chatblock != null) {
      if (!need()) return;
      const c = await getChat(q.chatblock, uid); if (!c) return send(404, { error: 'Chat topilmadi' });
      if (c.blocked_by && String(c.blocked_by) !== String(uid)) return send(403, { error: 'Ruxsat yo‘q' });
      await db('chats?id=eq.' + c.id, { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ blocked_by: b.on ? uid : null }) });
      return send(200, { ok: true });
    }
    if (M === 'POST' && q.deal != null) {
      if (!need()) return;
      const c = await getChat(b.chat, uid); if (!c) return send(404, { error: 'Chat topilmadi' });
      if (c.blocked_by) return send(403, { error: 'Bu chat bloklangan' });
      const title = clean(b.title, 90), details = clean(b.details, 800);
      const price = Math.floor(Number(b.price) || 0), revisions = Math.max(0, Math.min(5, Math.floor(Number(b.revisions) || 0)));
      const deadline = /^\d{4}-\d{2}-\d{2}$/.test(String(b.deadline || '')) ? b.deadline : null;
      if (title.length < 3) return send(400, { error: 'Ish nomini yozing' });
      if (price < 10000 || price > 1e9) return send(400, { error: 'Narx 10 000 so‘mdan 1 mlrd so‘mgacha bo‘lsin' });
      if (deadline && deadline < new Date().toISOString().slice(0, 10)) return send(400, { error: 'Muddat o‘tib ketgan sana bo‘lmasin' });
      const open = await db('deals?select=id&chat_id=eq.' + c.id + '&status=in.' + OPEN_ST);
      if (open.length >= 3) return send(400, { error: 'Bu chatda 3 ta ochiq kelishuv bor. Avval ularni yakunlang' });
      if (limited('d' + uid, 3000, 10) || await dbLimited('d:' + uid, 600, 12)) return send(429, { error: 'Biroz kuting' });
      const o = other(c, uid), iAmClient = b.role !== 'worker';
      const mode = b.mode === 'escrow' && escrowOn() ? 'escrow' : 'direct', split = mode === 'direct' && !!b.split;
      const row = { chat_id: c.id, client: iAmClient ? uid : N(o), worker: iAmClient ? N(o) : uid, by_user: uid, title, details, price, deadline, revisions, rev_used: 0, fee: mode === 'direct' ? 0 : await workerFee(iAmClient ? N(o) : uid), status: 'offer' };
      const d = await insDeal(row, mode, split);
      await addMsg(c, null, '🤝 Yangi taklif: ' + title + ' — ' + som(price), 'deal', d.id);
      await ping(c, o, '🤝 Sizga kelishuv taklifi: ' + title + '\nNarx: ' + som(price) + (deadline ? '\nMuddat: ' + deadline : ''), true);
      return send(200, { ok: true, deal: dealView(d, uid) });
    }
    if (M === 'POST' && q.dealact != null) {
      if (!need()) return;
      if (!isId(q.dealact)) return send(400, { error: 'ID noto‘g‘ri' });
      let [d] = await db('deals?select=*&id=eq.' + N(q.dealact));
      if (!d || (String(d.client) !== String(uid) && String(d.worker) !== String(uid))) return send(404, { error: 'Kelishuv topilmadi' });
      d = await autoDone(d);
      const [c] = await db('chats?select=*&id=eq.' + N(d.chat_id));
      const isClient = String(d.client) === String(uid), isWorker = !isClient, byMe = String(d.by_user) === String(uid);
      const act = String(b.act || ''), note = clean(b.note, 500), now = new Date().toISOString();
      const direct = d.pay_mode === 'direct', split = direct && !!d.split, half = Math.round(d.price / 2);
      if (act === 'setcard') {
        if (!direct || !isWorker || !['accepted', 'paying_direct', 'delivered', 'paying2', 'paid'].includes(d.status)) return send(409, { error: 'Bu amal hozir mumkin emas' });
        const cd = cardDigits(b.card);
        if (!/^(8600|9860|5614|4\d{3}|5[1-5]\d{2}|6262|2\d{3})\d{12}$/.test(cd)) return send(400, { error: 'Karta raqami 16 ta raqam bo‘lsin (Uzcard, Humo, Visa, Mastercard)' });
        await db('deals?id=eq.' + d.id, { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ worker_card: cd }) });
        if (c) { await addMsg(c, null, '💳 Ijrochi to‘lov uchun kartasini qo‘shdi (•••• ' + cd.slice(-4) + ')', 'deal', d.id); await ping(c, d.client, '💳 Ijrochi kartasini qo‘shdi — endi to‘lashingiz mumkin\n«' + d.title + '»', true); }
        return send(200, { ok: true });
      }
      const T = {
        dpaid: [direct && isClient && d.status === 'accepted' && !!d.worker_card, 'paying_direct', { pay_ref: note || null }, '💸 Mijoz ' + som(split ? half : d.price) + (split ? ' (50% oldindan)' : '') + ' o‘tkazdi. Ijrochi, pul kelganini tasdiqlang.'],
        dpaid2: [split && isClient && d.status === 'delivered', 'paying2', {}, '💸 Mijoz qolgan ' + som(d.price - half) + ' ni o‘tkazdi. Ijrochi, pul kelganini tasdiqlang.'],
        got: [direct && isWorker && ['paying_direct', 'paying2'].includes(d.status), d.status === 'paying2' ? 'done' : 'paid', d.status === 'paying2' ? { done_at: now } : { paid_at: now }, d.status === 'paying2' ? '✅ Ijrochi qolgan to‘lovni oldi. Kelishuv yakunlandi — bir-biringizga baho qo‘ying!' : '🔒 Ijrochi to‘lovni oldi. Ish boshlandi.'],
        notgot: [direct && isWorker && ['paying_direct', 'paying2'].includes(d.status), d.status === 'paying2' ? 'delivered' : 'accepted', {}, '⚠️ Ijrochi pul hali kelmaganini aytdi. Chekni chatga yuboring yoki tekshirib, qayta urinib ko‘ring.'],
        accept: [d.status === 'offer' && !byMe, 'accepted', {}, direct ? '🤝 Taklif qabul qilindi. Ijrochi kartasini qo‘shadi, mijoz ' + (split ? '50% oldindan' : 'to‘lovni') + ' to‘g‘ridan-to‘g‘ri ijrochiga o‘tkazadi.' : '🤝 Taklif qabul qilindi. Endi mijoz to‘lovni platformaga o‘tkazadi.'],
        decline: [d.status === 'offer' && !byMe, 'declined', {}, '✖️ Taklif rad etildi'],
        cancel: [(d.status === 'offer' && byMe) || d.status === 'accepted', 'cancelled', {}, '✖️ Kelishuv bekor qilindi'],
        pay: [!direct && d.status === 'accepted' && isClient && !!process.env.PAY_CARD, 'paying', { pay_ref: note || null }, '⏳ Mijoz to‘lov qildi, admin tekshiryapti'],
        deliver: [d.status === 'paid' && isWorker, 'delivered', { delivered_at: now }, '📦 Ish topshirildi' + (note ? ': ' + note : '') + '\nMijoz 72 soat ichida qabul qilmasa, avtomatik qabul qilinadi.'],
        revise: [d.status === 'delivered' && isClient && (d.rev_used || 0) < (d.revisions || 0), 'paid', { rev_used: (d.rev_used || 0) + 1, delivered_at: null }, '🔁 Mijoz tuzatish so‘radi' + (note ? ': ' + note : '')],
        done: [d.status === 'delivered' && isClient && !split, 'done', { done_at: now }, direct ? '✅ Ish qabul qilindi. Kelishuv yakunlandi — bir-biringizga baho qo‘ying!' : '✅ Ish qabul qilindi. Ijrochiga to‘lov o‘tkaziladi. Endi bir-biringizga baho qo‘ying!'],
        dispute: [['paid', 'delivered', 'paying_direct', 'paying2'].includes(d.status), 'dispute', { dispute_note: note || null }, '⚖️ Nizo ochildi. Admin ikkala tomonni ko‘rib chiqadi.']
      }[act];
      if (!T) return send(400, { error: 'Noma’lum amal' });
      if (act === 'pay' && !process.env.PAY_CARD) return send(400, { error: 'Karta orqali to‘lov hali yoqilmagan' });
      if (act === 'dpaid' && direct && !d.worker_card) return send(400, { error: 'Ijrochi hali kartasini qo‘shmagan' });
      if (!T[0]) return send(409, { error: 'Bu amal hozir mumkin emas. Sahifani yangilang' });
      if (act === 'dispute' && note.length < 10) return send(400, { error: 'Muammoni qisqacha yozing (kamida 10 belgi)' });
      const [x] = await upd('deals?id=eq.' + d.id + '&status=eq.' + d.status, { status: T[1], updated_at: now, ...T[2] });
      if (!x) return send(409, { error: 'Holat o‘zgardi. Sahifani yangilang' });
      if (c) {
        await addMsg(c, null, T[3], 'deal', d.id);
        const o = other(c, uid);
        await ping(c, o, T[3] + '\n«' + d.title + '»', true);
      }
      if (act === 'pay') await say(adminId(), '💳 KELISHUV TO‘LOVI (escrow)\n#' + d.id + ': ' + d.title + '\nSumma: ' + som(d.price) + '\nMijoz ID: ' + d.client + (user.username ? ' @' + user.username : '') + (note ? '\nIzoh: ' + note : '') + '\nKartaga tushganini tekshiring.',
        [[{ text: '✅ Pul tushdi', callback_data: 'dp:' + d.id }, { text: '❌ Tushmadi', callback_data: 'dn:' + d.id }]]);
      if (act === 'dispute') await say(adminId(), '⚖️ NIZO\nKelishuv #' + d.id + ': ' + d.title + '\nSumma: ' + som(d.price) + '\nOchdi: ' + (isClient ? 'mijoz' : 'ijrochi') + ' (' + uid + ')\nSabab: ' + note + '\nMijoz: ' + d.client + ' · Ijrochi: ' + d.worker,
        [[{ text: '✅ Ijrochi haq (to‘lash)', callback_data: 'dw:' + d.id }], [{ text: '↩️ Mijozga qaytarish', callback_data: 'dc:' + d.id }]]);
      if (act === 'done' || (act === 'got' && x.status === 'done')) await afterDone(x);
      return send(200, { ok: true, deal: dealView(x, uid) });
    }
    if (M === 'POST' && q.review != null) {
      if (!need()) return;
      if (!isId(b.deal)) return send(400, { error: 'ID noto‘g‘ri' });
      const [d] = await db('deals?select=*&id=eq.' + N(b.deal));
      if (!d || (String(d.client) !== String(uid) && String(d.worker) !== String(uid))) return send(404, { error: 'Kelishuv topilmadi' });
      if (d.status !== 'done') return send(400, { error: 'Baho faqat yakunlangan ishga qo‘yiladi' });
      const stars = Math.floor(Number(b.stars));
      if (!(stars >= 1 && stars <= 5)) return send(400, { error: '1 dan 5 gacha yulduz tanlang' });
      const text = clean(b.text, 500), target = String(d.client) === String(uid) ? d.worker : d.client;
      const [ex] = await db('reviews?select=id&deal_id=eq.' + d.id + '&author=eq.' + uid);
      if (ex) return send(409, { error: 'Bu ishga baho qo‘ygansiz' });
      const me = await nameOf(uid, user.first_name);
      try { await ins('reviews', { deal_id: d.id, author: uid, author_name: me.name, target: N(target), stars, text, role: String(d.client) === String(uid) ? 'client' : 'worker' }); }
      catch (e) { if (/23505|duplicate/.test(e.message)) return send(409, { error: 'Bu ishga baho qo‘ygansiz' }); throw e; }
      const [p] = await db('profiles?select=rating_sum,rating_n&user_id=eq.' + N(target)).catch(() => []);
      if (p) await db('profiles?user_id=eq.' + N(target), { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ rating_sum: (p.rating_sum || 0) + stars, rating_n: (p.rating_n || 0) + 1 }) }).catch(() => {});
      await say(N(target), '⭐ Sizga yangi baho: ' + '★'.repeat(stars) + '☆'.repeat(5 - stars) + (text ? '\n«' + text.slice(0, 200) + '»' : ''));
      return send(200, { ok: true });
    }
    if (M === 'GET' && q.reviews != null) {
      if (!isId(q.reviews)) return send(400, { error: 'ID noto‘g‘ri' });
      const items = await db('reviews?select=id,author_name,stars,text,role,created_at&target=eq.' + N(q.reviews) + '&order=id.desc&limit=30').catch(() => []);
      const mine = user ? await db('reviews?select=deal_id&author=eq.' + uid + '&limit=500').catch(() => []) : [];
      return send(200, { items, mine: mine.map(r => r.deal_id) });
    }
    if (M === 'POST' && q.ureport != null) {
      if (!need()) return;
      if (!isId(b.target) || String(b.target) === String(uid)) return send(400, { error: 'ID noto‘g‘ri' });
      const reasons = ['fraud', 'spam', 'rude', 'fake', 'other'];
      const reason = reasons.includes(b.reason) ? b.reason : 'other', text = clean(b.text, 500);
      if (limited('r' + uid, 20000, 5) || await dbLimited('r:' + uid, 3600, 8)) return send(429, { error: 'Shikoyat yuborildi. Biroz kuting' });
      await ins('reports', { author: uid, target: N(b.target), reason, text, status: 'new' });
      await say(adminId(), '🚩 SHIKOYAT\nKimga: ' + b.target + '\nKimdan: ' + uid + (user.username ? ' @' + user.username : '') + '\nSabab: ' + { fraud: 'Firibgarlik', spam: 'Spam', rude: 'Haqorat', fake: 'Soxta profil', other: 'Boshqa' }[reason] + (text ? '\n' + text : ''));
      return send(200, { ok: true });
    }
    if (M === 'GET' && q.mydeals != null) {
      if (!need()) return;
      const [x, y] = await Promise.all([db('deals?select=*&client=eq.' + uid + '&order=id.desc&limit=50'), db('deals?select=*&worker=eq.' + uid + '&order=id.desc&limit=50')]);
      const all = [...x, ...y].sort((p, r) => r.id - p.id);
      const done = all.filter(d => d.status === 'done' && String(d.worker) === String(uid));
      return send(200, { items: all.map(d => dealView(d, uid)), earned: done.reduce((s, d) => s + Math.round(d.price * (100 - (d.fee ?? fee())) / 100), 0), active: all.filter(d => ['accepted', 'paying', 'paid', 'delivered', 'dispute'].includes(d.status)).length });
    }

    // ===== Paketni buyurtma qilish: chat + tayyor kelishuv taklifi =====
    if (M === 'POST' && q.pkgorder != null) {
      if (!need()) return;
      if (!isId(b.user)) return send(400, { error: 'ID noto‘g‘ri' });
      const [p] = await db('profiles?select=user_id,name,packages,busy&user_id=eq.' + N(b.user));
      const pk = p && Array.isArray(p.packages) ? p.packages[Math.floor(Number(b.i))] : null;
      if (!pk || !(pk.p >= 10000)) return send(404, { error: 'Paket topilmadi' });
      if (p.busy === 'away') return send(400, { error: 'Ijrochi hozir ta’tilda. Keyinroq urinib ko‘ring yoki yozib qoldiring' });
      if (limited('d' + uid, 3000, 10)) return send(429, { error: 'Biroz kuting' });
      let c; try { c = await openChat(uid, user.first_name, p.user_id); } catch (e) { if (e.code) return send(e.code, { error: e.message }); throw e; }
      if (c.blocked_by) return send(403, { error: 'Bu chat bloklangan' });
      const open = await db('deals?select=id&chat_id=eq.' + c.id + '&status=in.' + OPEN_ST);
      if (open.length >= 3) return send(200, { chat: c.id, note: 'open' });
      const tier = { basic: 'Basic', standard: 'Standard', premium: 'Premium' }[pk.n] || 'Paket';
      const dl = new Date(Date.now() + (pk.d || 3) * 864e5).toISOString().slice(0, 10);
      const brief = clean(b.brief, 600);
      const [d] = await ins('deals', { chat_id: c.id, client: uid, worker: N(p.user_id), by_user: uid, title: clean(tier + ': ' + pk.t, 90), details: clean((pk.inc ? 'Paketga kiradi: ' + pk.inc : '') + (brief ? '\nBrif: ' + brief : ''), 800), price: pk.p, deadline: dl, revisions: pk.r || 0, rev_used: 0, fee: await workerFee(p.user_id), status: 'offer' });
      await addMsg(c, null, '📦 Paket buyurtmasi: ' + tier + ' — ' + som(pk.p), 'deal', d.id);
      await ping(c, p.user_id, '📦 Yangi buyurtma: ' + tier + ' «' + pk.t + '» — ' + som(pk.p) + '\nQabul qilish uchun chatni oching.', true);
      return send(200, { chat: c.id });
    }
    // ===== Aqlli tanlash: brif bo'yicha mos ijrochilar =====
    if (M === 'GET' && q.match != null) {
      const brief = String(q.match || '').toLowerCase().slice(0, 600);
      if (brief.trim().length < 4) return send(400, { error: 'Brifni yozing: nima kerak, qayerda, qancha budjet' });
      if (limited('x' + (uid || req.headers['x-forwarded-for'] || 'anon'), 800, 30)) return send(429, { error: 'Biroz kuting' });
      const rows = await db('profiles?select=*&hidden=eq.false&kind=in.(specialist,face)&limit=600');
      const want = new Set(); Object.entries(SYN).forEach(([k, v]) => { if (brief.includes(k)) v.forEach(x => want.add(x)); });
      const words = brief.replace(/[^\p{L}\p{N}\s]/gu, ' ').split(/\s+/).filter(w => w.length > 3);
      const budget = Number((brief.match(/(\d[\d\s.]{3,})\s*(so|сум|sum|uzs|ming|k\b|mln|million)/) || [])[1]?.replace(/[\s.]/g, '')) * (/(mln|million)/.test(brief) ? 1e6 : /(ming|k\b)/.test(brief) ? 1e3 : 1) || 0;
      const cityHit = p => p.city && brief.includes(String(p.city).toLowerCase().slice(0, 5));
      const out = rows.map(p => {
        const specs = (p.specialties || []), why = [];
        let sc = 0;
        const sm = specs.filter(x => want.has(x)); if (sm.length) { sc += 40; why.push(sm[0]); }
        const hay = (specs.join(' ') + ' ' + (p.bio || '') + ' ' + (p.name || '')).toLowerCase();
        const wh = words.filter(w => hay.includes(w)).length; sc += Math.min(20, wh * 5);
        if (cityHit(p)) { sc += 10; why.push('📍 ' + p.city); }
        const r = p.rating_n ? p.rating_sum / p.rating_n : 0; if (r) { sc += r * 4; why.push('★ ' + r.toFixed(1)); }
        if (p.deals_done) { sc += Math.min(12, p.deals_done * 2); why.push('✓ ' + p.deals_done + ' ish'); }
        if (p.verified) sc += 5;
        if (p.approved === false) sc -= 10;
        if (p.busy === 'free') { sc += 6; why.push('🟢 bo‘sh'); } else if (p.busy === 'away') { sc -= 15; why.push('🌙 ta’tilda'); }
        if (p.resp_n >= 2 && p.resp_avg <= 60) { sc += 4; why.push('⚡ tez javob'); }
        const pk = Array.isArray(p.packages) ? p.packages.map(x => x.p).filter(Boolean) : [];
        if (budget && pk.length) { if (Math.min(...pk) <= budget) { sc += 8; why.splice(sm.length ? 1 : 0, 0, '💰 budjetga mos'); } else sc -= 6; }
        return { p, sc, why, hit: sm.length > 0 };
      }).filter(x => want.size ? x.hit : x.sc >= 8).sort((a, z) => z.sc - a.sc).slice(0, 6);
      return send(200, { items: out.map(({ p, sc, why }) => ({ id: p.user_id, name: p.name, specialties: p.specialties, city: p.city, verified: !!p.verified, avatar: p.avatar_id ? '/api/posts?r=people&img=' + p.avatar_id + '&s=t' : null, rating: p.rating_n ? Math.round(p.rating_sum / p.rating_n * 10) / 10 : null, reviews: p.rating_n || 0, done: p.deals_done || 0, score: Math.min(99, Math.round(sc)), why: why.slice(0, 5), from: Array.isArray(p.packages) && p.packages.length ? Math.min(...p.packages.map(x => x.p)) : null })), understood: [...want].slice(0, 4) });
    }
    // ===== Saqlangan qidiruv (mos e'lon chiqsa botdan xabar) =====
    if (q.saved != null) {
      if (!need()) return;
      if (M === 'GET') return send(200, { items: await db('saved_searches?select=id,cat,role,city,q,created_at&user_id=eq.' + uid + '&order=id.desc&limit=10').catch(() => []) });
      const cat = clean(b.cat, 60), role = ['Brend', 'Ijrochi'].includes(b.role) ? b.role : null, city = clean(b.city, 40), qq = clean(b.q, 60);
      if (!cat && !qq) return send(400, { error: 'Yo‘nalish yoki kalit so‘zni tanlang' });
      const mine = await db('saved_searches?select=id&user_id=eq.' + uid);
      if (mine.length >= 5) return send(400, { error: 'Ko‘pi bilan 5 ta qidiruv saqlanadi. Eskisini o‘chiring' });
      await ins('saved_searches', { user_id: uid, cat: cat || null, role, city: city || null, q: qq || null });
      return send(200, { ok: true });
    }
    if (M === 'POST' && q.savedel != null) {
      if (!need()) return;
      if (!isId(q.savedel)) return send(400, { error: 'ID noto‘g‘ri' });
      await db('saved_searches?id=eq.' + N(q.savedel) + '&user_id=eq.' + uid, { method: 'DELETE' });
      return send(200, { ok: true });
    }
    // ===== Taklif qilish (referal) =====
    if (M === 'POST' && q.refjoin != null) {
      if (!user) return send(200, { ok: false });
      const sp = new URLSearchParams(String(req.headers['x-telegram-init-data'] || '')).get('start_param') || '';
      const m = /^ref_(\d{1,15})$/.exec(sp);
      if (!m || m[1] === String(uid)) return send(200, { ok: false });
      const [me] = await db('profiles?select=user_id&user_id=eq.' + uid).catch(() => []);
      if (me) return send(200, { ok: false }); // allaqachon profili bor — eski foydalanuvchi
      await db('referrals?on_conflict=user_id', { method: 'POST', headers: { Prefer: 'resolution=ignore-duplicates,return=minimal' }, body: JSON.stringify({ user_id: uid, ref_by: N(m[1]), rewarded: false }) }).catch(() => {});
      return send(200, { ok: true });
    }
    if (M === 'GET' && q.refme != null) {
      if (!need()) return;
      const [rows, [p]] = await Promise.all([db('referrals?select=user_id,rewarded&ref_by=eq.' + uid + '&limit=500').catch(() => []), db('profiles?select=boost_until&user_id=eq.' + uid).catch(() => [])]);
      return send(200, { link: 'https://t.me/' + (process.env.BOT_USERNAME || 'synapse_uz_bot') + '/app?startapp=ref_' + uid, invited: rows.length, joined: rows.filter(r => r.rewarded).length, boost: p && p.boost_until && new Date(p.boost_until) > new Date() ? p.boost_until : null, days: REF_DAYS });
    }
    // ===== Haftaning eng yaxshilari (Lenta) =====
    if (M === 'GET' && q.topweek != null) {
      res && res.setHeader('Cache-Control', 'public, s-maxage=120, stale-while-revalidate=600');
      const rows = await db('profiles?select=user_id,name,specialties,avatar_id,verified,rating_sum,rating_n,deals_done&hidden=eq.false&deals_done=gt.0&order=deals_done.desc&limit=40').catch(() => []);
      const top = rows.map(p => ({ p, s: (p.rating_n ? p.rating_sum / p.rating_n : 3.5) * Math.log2(2 + (p.deals_done || 0)) })).sort((a, z) => z.s - a.s).slice(0, 8);
      return send(200, { items: top.map(({ p }) => ({ id: p.user_id, name: p.name, spec: (p.specialties || [])[0] || '', verified: !!p.verified, avatar: p.avatar_id ? '/api/posts?r=people&img=' + p.avatar_id + '&s=t' : null, rating: p.rating_n ? Math.round(p.rating_sum / p.rating_n * 10) / 10 : null, done: p.deals_done || 0 })) });
    }
    // ===== ADMIN PANELI =====
    if (q.adm != null) {
      if (!isAdmin) return send(403, { error: 'Ruxsat yo‘q' });
      if (M === 'GET' && q.adm === 'stats') {
        const day = new Date(Date.now() - 864e5).toISOString(), week = new Date(Date.now() - 7 * 864e5).toISOString();
        const cnt = p => ctx.dbCount(p).catch(() => null);
        const [users, profiles, posts, chats, msgs24, newProf7, deals, reports] = await Promise.all([
          cnt('bot_users?select=user_id'), cnt('profiles?select=user_id'), cnt('posts?select=id'), cnt('chats?select=id'), cnt('messages?select=id&created_at=gte.' + day), cnt('profiles?select=user_id&created_at=gte.' + week),
          db('deals?select=id,status,price,fee,paid_out&limit=5000').catch(() => []), cnt('reports?select=id&status=eq.new')
        ]);
        const by = {}; deals.forEach(d => { by[d.status] = (by[d.status] || 0) + 1; });
        const done = deals.filter(d => d.status === 'done');
        const gmv = done.reduce((a, d) => a + Number(d.price || 0), 0), comm = done.reduce((a, d) => a + Math.round(Number(d.price || 0) * Number(d.fee ?? fee()) / 100), 0);
        const held = deals.filter(d => ['paid', 'delivered', 'dispute'].includes(d.status)).reduce((a, d) => a + Number(d.price || 0), 0);
        return send(200, { users, profiles, posts, chats, msgs24, newProf7, reports, deals: by, total: deals.length, gmv, comm, held, payout: done.filter(d => !d.paid_out).length, fee: fee() });
      }
      if (M === 'GET' && q.adm === 'deals') {
        const st = String(q.st || '');
        const path = st === 'payout' ? 'deals?select=*&status=eq.done&paid_out=eq.false&order=id.desc&limit=50' : ['paying', 'dispute', 'paid', 'delivered', 'offer', 'accepted', 'done', 'refunded', 'cancelled'].includes(st) ? 'deals?select=*&status=eq.' + st + '&order=id.desc&limit=50' : 'deals?select=*&order=id.desc&limit=50';
        const rows = await db(path);
        const ids = [...new Set(rows.flatMap(d => [d.client, d.worker]))];
        const ps = ids.length ? await db('profiles?select=user_id,name,username&user_id=in.(' + ids.join(',') + ')').catch(() => []) : [];
        const nm = Object.fromEntries(ps.map(p => [String(p.user_id), { name: p.name, username: p.username }]));
        return send(200, { items: rows.map(d => ({ id: d.id, title: d.title, price: d.price, fee: d.fee ?? fee(), status: d.status, paid_out: !!d.paid_out, pay_ref: d.pay_ref, dispute_note: d.dispute_note, created_at: d.created_at, client: { id: d.client, ...(nm[String(d.client)] || {}) }, worker: { id: d.worker, ...(nm[String(d.worker)] || {}) } })) });
      }
      if (M === 'POST' && q.adm === 'act') {
        const kind = String(b.kind || '');
        if (!['dp', 'dn', 'dw', 'dc', 'po'].includes(kind)) return send(400, { error: 'Noma’lum amal' });
        return send(200, { result: await adminButton(kind, b.id) });
      }
      if (M === 'GET' && q.adm === 'reports') return send(200, { items: await db('reports?select=*&order=id.desc&limit=60').catch(() => []) });
      if (M === 'POST' && q.adm === 'report') {
        if (!isId(b.id)) return send(400, { error: 'ID noto‘g‘ri' });
        await db('reports?id=eq.' + N(b.id), { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ status: b.status === 'done' ? 'done' : 'new' }) });
        if (b.hide && isId(b.target)) await db('profiles?user_id=eq.' + N(b.target), { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ hidden: true }) });
        return send(200, { ok: true });
      }
      if (!['funnel', 'newprof', 'approve', 'backup', 'archtest'].includes(String(q.adm))) return send(400, { error: 'Noma’lum so‘rov' });
    }



    // ===== Chatda video va ovozli xabar: fayl Supabase Storage'ga to'g'ridan yuklanadi (Vercel 4.5 MB chekloviga tushmaydi) =====
    if (M === 'POST' && q.mediaup != null) {
      if (!need()) return;
      const c = await getChat(b.chat, uid); if (!c) return send(404, { error: 'Chat topilmadi' });
      if (c.blocked_by) return send(403, { error: 'Bu chat bloklangan' });
      if (b.kind === 'video') return send(400, { error: 'Video yuborish o‘chirilgan. Videoni Telegram’da yuboring yoki havola tashlang' });
      const kind = b.kind === 'voice' ? 'voice' : null;
      const mime = String(b.mime || '').toLowerCase().split(';')[0].trim(), size = Number(b.size) || 0;
      const EXT = { 'video/mp4': 'mp4', 'video/quicktime': 'mov', 'video/webm': 'webm', 'audio/mp4': 'm4a', 'audio/x-m4a': 'm4a', 'audio/aac': 'aac', 'audio/mpeg': 'mp3', 'audio/webm': 'webm', 'audio/ogg': 'ogg', 'audio/wav': 'wav', 'video/x-m4v': 'm4v' };
      if (!kind || !EXT[mime] || (kind === 'video') !== mime.startsWith('video/') && !(kind === 'voice' && mime === 'video/webm')) return send(400, { error: 'Bu fayl turi qo‘llab-quvvatlanmaydi' });
      const MAX = 5 * 1024 * 1024;
      if (!(size > 0 && size <= MAX)) return send(400, { error: 'Ovozli xabar juda uzun (5 daqiqagacha)' });
      if (limited('v' + uid, 3000, 10) || await dbLimited('v:' + uid, 3600, 40)) return send(429, { error: 'Juda ko‘p fayl. Biroz kuting' });
      const path = c.id + '/' + uid + '-' + Date.now() + '-' + require('crypto').randomBytes(4).toString('hex') + '.' + EXT[mime];
      try {
        await ensureBucket();
        const r = await sto('object/upload/sign/' + BUCKET + '/' + path, { method: 'POST', body: '{}' });
        if (!r.url) throw new Error('imzo yo‘q');
        return send(200, { upload: stoBase() + '/storage/v1' + r.url, path });
      } catch (e) { console.error('mediaup', e.message); return send(500, { error: 'Fayl omboriga ulanib bo‘lmadi. Birozdan keyin urinib ko‘ring' }); }
    }
    if (M === 'POST' && q.mediadone != null) {
      if (!need()) return;
      const c = await getChat(b.chat, uid); if (!c) return send(404, { error: 'Chat topilmadi' });
      const path = String(b.path || ''), kind = 'voice', size = Math.max(0, Math.min(5242880, Math.round(Number(b.size) || 0))), dur = Math.max(0, Math.min(36000, Math.round(Number(b.dur) || 0)));
      if (!new RegExp('^' + c.id + '/' + uid + '-\\d+-[0-9a-f]{8}\\.(mp4|mov|webm|m4a|aac|mp3|ogg|wav|m4v)$').test(path)) return send(400, { error: 'Fayl topilmadi' });
      const exists = await fetch(stoBase() + '/storage/v1/object/authenticated/' + BUCKET + '/' + path, { method: 'HEAD', headers: stoHeaders() }).then(r => r.ok).catch(() => false);
      if (!exists) return send(400, { error: 'Fayl yuklanmadi. Qayta urinib ko‘ring' });
      const [dup] = await db('messages?select=id&chat_id=eq.' + c.id + '&text=like.' + encodeURIComponent('media:' + path + '|*')).catch(() => []);
      if (dup) return send(200, { ok: true });
      const vm = await addMsg(c, uid, 'media:' + path + '|' + dur + '|' + size, kind);
      if (vm) await archiveVoice(vm, c).catch(e => console.error('arxiv ovoz', e.message));
      await db('chats?id=eq.' + c.id, { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ last_text: kind === 'video' ? '🎬 Video' : '🎤 Ovozli xabar' }) }).catch(() => {});
      await ping(c, other(c, uid), (kind === 'video' ? '🎬 ' : '🎤 ') + c[side(c, uid) + '_name'] + (kind === 'video' ? ' video yubordi' : ' ovozli xabar yubordi'));
      return send(200, { ok: true });
    }
    if (M === 'GET' && q.ctg != null) {
      const id = String(q.ctg), sig = String(q.s || '');
      if (!isId(id) || sig.length !== 24 || !require('crypto').timingSafeEqual(Buffer.from(sig), Buffer.from(mediaSig('tg:' + id)))) { res.status(403); return res.end(); }
      const [m] = await db('messages?select=tg_file,text&id=eq.' + N(id)).catch(() => []);
      if (!m || !m.tg_file) { res.status(404); return res.end(); }
      return tgProxy(res, m.tg_file, /\.webm\|?/.test(m.text) ? 'audio/webm' : /\.ogg/.test(m.text) ? 'audio/ogg' : 'audio/mp4');
    }
    if (M === 'GET' && q.cmedia != null) {
      const path = String(q.cmedia), sig = String(q.s || '');
      if (!/^[0-9a-z/._-]{10,120}$/i.test(path) || path.includes('..') || sig.length !== 24 || !require('crypto').timingSafeEqual(Buffer.from(sig), Buffer.from(mediaSig(path)))) { res.status(403); return res.end(); }
      try {
        const r = await sto('object/sign/' + BUCKET + '/' + path, { method: 'POST', body: JSON.stringify({ expiresIn: 3600 }) });
        if (!r.signedURL) throw new Error('imzo yo‘q');
        res.setHeader('Cache-Control', 'private, max-age=1800'); res.setHeader('Location', stoBase() + '/storage/v1' + r.signedURL);
        res.status(302); return res.end();
      } catch (e) { res.status(404); return res.end(); }
    }
    // ===== Chatda rasm =====
    if (M === 'POST' && q.chatimg != null) {
      if (!need()) return;
      const c = await getChat(b.chat, uid); if (!c) return send(404, { error: 'Chat topilmadi' });
      if (c.blocked_by) return send(403, { error: 'Bu chat bloklangan' });
      const f = checkJpeg(b.full, IMG_FULL), t = checkJpeg(b.thumb, IMG_THUMB);
      if (!f || !t) return send(400, { error: 'Rasm juda katta yoki noto‘g‘ri' });
      if (limited('i' + uid, 2000, 15) || await dbLimited('i:' + uid, 3600, 60)) return send(429, { error: 'Juda ko‘p rasm. Biroz kuting' });
      let row;
      try { [row] = await ins('chat_images', { chat_id: c.id, user_id: uid, img_full: f, img_thumb: t }); }
      catch (e) { if (/chat_images|42P01|PGRST205/.test(e.message)) return send(400, { error: 'Rasm yuborish uchun bazani yangilash kerak (SQL)' }); throw e; }
      const im = await addMsg(c, uid, 'img:' + row.id, 'image');
      await archiveImage(row.id, Buffer.from(f, 'base64'), c, uid, im && im.id).catch(e => console.error('arxiv rasm', e.message));
      await db('chats?id=eq.' + c.id, { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ last_text: '📷 Rasm' }) }).catch(() => {});
      await ping(c, other(c, uid), '📷 ' + c[side(c, uid) + '_name'] + ' rasm yubordi');
      return send(200, { ok: true });
    }
    if (M === 'GET' && q.cimg != null) {
      const id = String(q.cimg), sig = String(q.s || '');
      if (!isId(id) || sig.length !== 20 || !require('crypto').timingSafeEqual(Buffer.from(sig), Buffer.from(imgSig(id)))) { res.status(403); return res.end(); }
      const col = q.t === '1' ? 'img_thumb' : 'img_full';
      let [r] = await db('chat_images?select=' + col + ',tg_file&id=eq.' + N(id)).catch(() => []);
      if (!r) [r] = await db('chat_images?select=' + col + '&id=eq.' + N(id)).catch(() => []);
      if (!r) { res.status(404); return res.end(); }
      if (!r[col] && r.tg_file) return tgProxy(res, r.tg_file, 'image/jpeg');
      res.setHeader('Content-Type', 'image/jpeg'); res.setHeader('Cache-Control', 'private, max-age=31536000, immutable');
      return res.status(200).end(Buffer.from(r[col], 'base64'));
    }
    // ===== Takliflar (proposals): brend e'loniga ijrochilar narx bilan taklif yuboradi =====
    if (M === 'POST' && q.propose != null) {
      if (!need()) return;
      if (!isId(b.post)) return send(400, { error: 'ID noto‘g‘ri' });
      const [p] = await db('posts?select=id,user_id,title,role,cat&id=eq.' + N(b.post));
      if (!p) return send(404, { error: 'E’lon topilmadi' });
      if (String(p.user_id) === String(uid)) return send(400, { error: 'O‘z e’loningizga taklif yuborib bo‘lmaydi' });
      if (p.role !== 'Brend') return send(400, { error: 'Taklif faqat brend ish e’lonlariga yuboriladi' });
      const [me] = await db('profiles?select=user_id,name&user_id=eq.' + uid).catch(() => []);
      if (!me) return send(400, { error: 'Avval profil yarating — brend kimligingizni ko‘rishi kerak' });
      const price = Math.floor(Number(b.price) || 0), days = Math.max(1, Math.min(90, Math.floor(Number(b.days) || 3))), note = clean(b.note, 600);
      if (price < 10000 || price > 1e9) return send(400, { error: 'Narx 10 000 so‘mdan 1 mlrd so‘mgacha bo‘lsin' });
      if (note.length < 15) return send(400, { error: 'Qisqacha yozing: nima qilasiz va nega aynan siz (kamida 15 belgi)' });
      if (limited('p' + uid, 3000, 10) || await dbLimited('p:' + uid, 86400, 30)) return send(429, { error: 'Bugun juda ko‘p taklif. Ertaga urinib ko‘ring' });
      const row = { post_id: p.id, user_id: uid, price, days, note, status: 'new' };
      try { await ins('proposals', row); }
      catch (e) { if (/23505|duplicate/.test(e.message)) return send(409, { error: 'Bu e’longa taklif yuborgansiz' }); if (/proposals|42P01|PGRST205/.test(e.message)) return send(400, { error: 'Takliflar uchun bazani yangilash kerak (SQL)' }); throw e; }
      await say(N(p.user_id), '📨 Yangi taklif: «' + clean(p.title, 80) + '»\n' + clean(me.name, 60) + ' — ' + som(price) + ', ' + days + ' kun\n«' + note.slice(0, 200) + '»', [[{ text: '👀 Takliflarni ko‘rish', web_app: { url: appUrl() + '/?props=' + p.id } }]]);
      return send(200, { ok: true });
    }
    if (M === 'GET' && q.props != null) {
      if (!need()) return;
      if (!isId(q.props)) return send(400, { error: 'ID noto‘g‘ri' });
      const [p] = await db('posts?select=id,user_id,title&id=eq.' + N(q.props));
      if (!p || (String(p.user_id) !== String(uid) && !isAdmin)) return send(404, { error: 'E’lon topilmadi' });
      const rows = await db('proposals?select=*&post_id=eq.' + p.id + '&order=id.desc&limit=100').catch(() => []);
      const ids = [...new Set(rows.map(r => r.user_id))];
      const ps = ids.length ? await db('profiles?select=user_id,name,specialties,city,verified,founder,avatar_id,rating_sum,rating_n,deals_done,tg_premium,pstatus,socials&user_id=in.(' + ids.join(',') + ')').catch(() => []) : [];
      const P = Object.fromEntries(ps.map(x => [String(x.user_id), x]));
      return send(200, { post: { id: p.id, title: p.title }, items: rows.map(r => { const x = P[String(r.user_id)] || {}; return { id: r.id, price: r.price, days: r.days, note: r.note, status: r.status, at: r.created_at, who: { id: r.user_id, name: x.name || 'Ijrochi', spec: (x.specialties || [])[0] || '', city: x.city || '', verified: !!x.verified, founder: !!x.founder, premium: !!x.tg_premium, pstatus: x.pstatus || null, ig: x.socials && x.socials.ig || null, avatar: x.avatar_id ? '/api/posts?r=people&img=' + x.avatar_id + '&s=t' : null, rating: x.rating_n ? Math.round(x.rating_sum / x.rating_n * 10) / 10 : null, reviews: x.rating_n || 0, done: x.deals_done || 0 } }; }) });
    }
    if (M === 'GET' && q.myprops != null) {
      if (!need()) return;
      const rows = await db('proposals?select=id,post_id,price,days,status,created_at&user_id=eq.' + uid + '&order=id.desc&limit=50').catch(() => []);
      return send(200, { items: rows });
    }
    if (M === 'POST' && (q.propacc != null || q.propdec != null)) {
      if (!need()) return;
      const id = q.propacc != null ? q.propacc : q.propdec;
      if (!isId(id)) return send(400, { error: 'ID noto‘g‘ri' });
      const [r] = await db('proposals?select=*&id=eq.' + N(id));
      const [p] = r ? await db('posts?select=id,user_id,title,description&id=eq.' + N(r.post_id)) : [];
      if (!r || !p || String(p.user_id) !== String(uid)) return send(404, { error: 'Taklif topilmadi' });
      if (r.status !== 'new') return send(409, { error: 'Bu taklifga javob berilgan' });
      if (q.propdec != null) {
        await upd('proposals?id=eq.' + r.id + '&status=eq.new', { status: 'declined' });
        await say(N(r.user_id), 'Taklifingiz bu safar tanlanmadi: «' + clean(p.title, 80) + '». Boshqa e’lonlarga ham yuboring — omad!');
        return send(200, { ok: true });
      }
      const [x] = await upd('proposals?id=eq.' + r.id + '&status=eq.new', { status: 'accepted' });
      if (!x) return send(409, { error: 'Bu taklifga javob berilgan' });
      let c; try { c = await openChat(uid, user.first_name, r.user_id); } catch (e) { if (e.code) return send(e.code, { error: e.message }); throw e; }
      const dl = new Date(Date.now() + (r.days || 3) * 864e5).toISOString().slice(0, 10);
      const d = await insDeal({ chat_id: c.id, client: uid, worker: N(r.user_id), by_user: N(r.user_id), title: clean(p.title, 90), details: clean('Taklif: ' + r.note, 800), price: r.price, deadline: dl, revisions: 1, rev_used: 0, fee: 0, status: 'accepted' }, 'direct', !!b.split);
      await addMsg(c, null, '📨 Taklif qabul qilindi: ' + clean(p.title, 80) + ' — ' + som(r.price), 'deal', d.id);
      await ping(c, r.user_id, '🎉 Taklifingiz qabul qilindi!\n«' + clean(p.title, 80) + '» — ' + som(r.price) + '\nChatda kartangizni qo‘shing va ishni boshlang.', true);
      return send(200, { chat: c.id });
    }
    // ===== Bloger to'plami: shaxsiy havola va natija =====
    if (M === 'GET' && q.kit != null) {
      if (!need()) return;
      const rows = await db('referrals?select=user_id,rewarded,created_at&ref_by=eq.' + uid + '&limit=1000').catch(() => []);
      const wk = Date.now() - 7 * 864e5;
      return send(200, { link: 'https://t.me/' + (process.env.BOT_USERNAME || 'synapse_uz_bot') + '/app?startapp=ref_' + uid, web: appUrl() + '/?how=1', invited: rows.length, joined: rows.filter(r => r.rewarded).length, week: rows.filter(r => new Date(r.created_at).getTime() > wk).length, days: REF_DAYS });
    }
    // ===== Profil statistikasi (faqat egasi ko'radi) =====
    if (M === 'GET' && q.mystats != null) {
      if (!need()) return;
      const d7 = new Date(Date.now() - 7 * 864e5).toISOString().slice(0, 10), d30 = new Date(Date.now() - 30 * 864e5).toISOString().slice(0, 10);
      const cnt = p => ctx.dbCount(p).catch(() => 0);
      const [v7, v30, ca, cb, dw, [p]] = await Promise.all([cnt('profile_views?select=viewer&profile_id=eq.' + uid + '&day=gte.' + d7), cnt('profile_views?select=viewer&profile_id=eq.' + uid + '&day=gte.' + d30),
        cnt('chats?select=id&a=eq.' + uid), cnt('chats?select=id&b=eq.' + uid), cnt('deals?select=id&worker=eq.' + uid), db('profiles?select=*&user_id=eq.' + uid).catch(() => [])]);
      if (p && !!user.is_premium !== !!p.tg_premium) await db('profiles?user_id=eq.' + uid, { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ tg_premium: !!user.is_premium }) }).catch(() => {});
      const steps = p ? [!!p.avatar_id, (p.bio || '').length >= 60, Array.isArray(p.packages) && p.packages.length > 0, Array.isArray(p.videos) && p.videos.length > 0, !!p.verified] : [];
      return send(200, { premium: !!user.is_premium, pstatus: p && p.pstatus || null, has: !!p, views7: v7, views30: v30, chats: ca + cb, deals: dw, rating: p && p.rating_n ? Math.round(p.rating_sum / p.rating_n * 10) / 10 : null, done: p ? p.deals_done || 0 : 0, verified: !!(p && p.verified), founder: !!(p && p.founder), ig: p && p.ig_handle || null, complete: steps.length ? Math.round(steps.filter(Boolean).length / steps.length * 100) : 0, missing: ['photo', 'bio', 'packages', 'videos', 'verified'].filter((k, i) => steps.length && !steps[i]), link: appUrl() + '/?u=' + uid });
    }
    // ===== Bildirishnoma sozlamalari =====
    if (q.notif != null) {
      if (!need()) return;
      if (M === 'GET') return send(200, await prefsOf(uid));
      const row = { user_id: uid, chat: b.chat !== false, jobs: b.jobs !== false, digest: b.digest !== false };
      await db('notif_prefs?on_conflict=user_id', { method: 'POST', headers: { Prefer: 'resolution=merge-duplicates,return=minimal' }, body: JSON.stringify(row) });
      return send(200, { ok: true });
    }
    // ===== Instagram orqali tasdiqlash: bio'ga kod -> avtomatik tekshiruv, bo'lmasa admin bir bosishda =====
    if (M === 'POST' && q.igverify != null) {
      if (!need()) return;
      const h = String(b.handle || '').trim().replace(/^@+/, '').replace(/^https?:\/\/(www\.)?instagram\.com\//i, '').replace(/\/.*$/, '').toLowerCase();
      if (!IG_RE.test(h)) return send(400, { error: 'Instagram username noto‘g‘ri' });
      const [p] = await db('profiles?select=user_id,name,verified&user_id=eq.' + uid);
      if (!p) return send(400, { error: 'Avval profil yarating' });
      if (p.verified) return send(200, { verified: true });
      const code = igCode(uid, h);
      if (!b.check) return send(200, { code, handle: h });
      if (limited('ig' + uid, 30000, 4)) return send(429, { error: 'Biroz kutib, qayta tekshiring' });
      let found = false;
      try {
        const ctl = new AbortController(), tm = setTimeout(() => ctl.abort(), 6000);
        const r = await fetch('https://www.instagram.com/' + h + '/', { signal: ctl.signal, headers: { 'User-Agent': 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1', 'Accept-Language': 'en' } });
        clearTimeout(tm);
        if (r.ok) found = (await r.text()).toUpperCase().includes(code);
      } catch (e) {}
      if (found) {
        await db('profiles?user_id=eq.' + uid, { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ verified: true, ig_handle: h }) });
        return send(200, { verified: true });
      }
      await db('profiles?user_id=eq.' + uid, { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ ig_handle: h }) }).catch(() => {});
      await say(adminId(), '✔ TASDIQLASH SO‘ROVI\n' + clean(p.name, 60) + ' (ID ' + uid + (user.username ? ', @' + user.username : '') + ')\nInstagram: https://instagram.com/' + h + '\nBio’da kod bo‘lishi kerak: ' + code, [[{ text: '✅ Tasdiqlash', callback_data: 'iv:' + uid }, { text: '❌ Rad etish', callback_data: 'ix:' + uid }]]);
      return send(200, { pending: true });
    }
    // ===== Akt (bajarilgan ish dalolatnomasi) — imzolangan havola =====
    if (M === 'POST' && q.aktlink != null) {
      if (!need()) return;
      if (!isId(b.deal)) return send(400, { error: 'ID noto‘g‘ri' });
      const [d] = await db('deals?select=id,client,worker,status&id=eq.' + N(b.deal));
      if (!d || (String(d.client) !== String(uid) && String(d.worker) !== String(uid))) return send(404, { error: 'Kelishuv topilmadi' });
      if (d.status !== 'done') return send(400, { error: 'Akt faqat yakunlangan ish uchun' });
      return send(200, { url: appUrl() + '/api/posts?akt=' + d.id + '&u=' + uid + '&s=' + aktSig(d.id, uid) });
    }
    if (M === 'GET' && q.akt != null) {
      const id = String(q.akt), u = String(q.u || ''), sig = String(q.s || '');
      if (!isId(id) || !isId(u) || sig.length !== 24 || !require('crypto').timingSafeEqual(Buffer.from(sig), Buffer.from(aktSig(id, u)))) { res.status(403); res.setHeader('Content-Type', 'text/plain; charset=utf-8'); return res.end('Havola noto‘g‘ri'); }
      const [d] = await db('deals?select=*&id=eq.' + N(id));
      if (!d || (String(d.client) !== u && String(d.worker) !== u) || d.status !== 'done') { res.status(404); res.setHeader('Content-Type', 'text/plain; charset=utf-8'); return res.end('Topilmadi'); }
      const ps = await db('profiles?select=user_id,name,username,city&user_id=in.(' + N(d.client) + ',' + N(d.worker) + ')').catch(() => []);
      const P = id => ps.find(p => String(p.user_id) === String(id)) || {};
      const H = v => String(v == null ? '' : v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
      const dt = v => v ? new Date(v).toLocaleDateString('uz-UZ', { timeZone: 'Asia/Tashkent', day: '2-digit', month: '2-digit', year: 'numeric' }) : '—';
      const f = Number(d.fee ?? fee()), net = Math.round(d.price * (100 - f) / 100);
      const party = (r, p) => '<tr><td>' + r + '</td><td><b>' + H(p.name || 'ID ' + (p.user_id || '')) + '</b>' + (p.username ? ' (@' + H(p.username) + ')' : '') + (p.city ? '<br><small>' + H(p.city) + '</small>' : '') + '</td></tr>';
      res.setHeader('Content-Type', 'text/html; charset=utf-8'); res.setHeader('Cache-Control', 'private, no-store'); res.setHeader('X-Robots-Tag', 'noindex');
      return res.status(200).end('<!DOCTYPE html><html lang="uz"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Akt №' + d.id + '</title><style>body{font:15px/1.55 -apple-system,Segoe UI,Arial,sans-serif;color:#111;max-width:720px;margin:0 auto;padding:28px 20px;background:#fff}h1{font-size:22px;margin:0 0 4px}small{color:#666}table{width:100%;border-collapse:collapse;margin:16px 0}td{border:1px solid #ddd;padding:10px;vertical-align:top}td:first-child{width:34%;color:#555}.sum{font-size:20px;font-weight:700}.sig{display:flex;gap:30px;margin-top:40px}.sig div{flex:1;border-top:1px solid #333;padding-top:6px;font-size:13px;color:#444}.btn{display:inline-block;margin-top:24px;padding:12px 20px;border-radius:10px;background:#111;color:#fff;text-decoration:none;font-weight:600}@media print{.btn{display:none}}</style></head><body>' +
        '<h1>BAJARILGAN ISHLAR DALOLATNOMASI (AKT) №' + d.id + '</h1><small>SYNAPSE platformasi orqali tuzilgan elektron kelishuv · ' + dt(d.done_at || d.updated_at) + '</small>' +
        '<table>' + party('Buyurtmachi (mijoz)', P(d.client)) + party('Ijrochi', P(d.worker)) +
        '<tr><td>Bajarilgan ish</td><td><b>' + H(d.title) + '</b>' + (d.details ? '<br><small>' + H(d.details).replace(/\n/g, '<br>') + '</small>' : '') + '</td></tr>' +
        '<tr><td>Kelishuv sanasi</td><td>' + dt(d.created_at) + '</td></tr><tr><td>To‘lov sanasi</td><td>' + dt(d.paid_at) + '</td></tr><tr><td>Topshirilgan / qabul qilingan</td><td>' + dt(d.delivered_at) + ' / ' + dt(d.done_at) + '</td></tr>' +
        '<tr><td>Ish qiymati</td><td class="sum">' + H(Number(d.price).toLocaleString('ru-RU')) + ' so‘m</td></tr><tr><td>Platforma komissiyasi</td><td>' + f + '% (ijrochi summasidan)</td></tr><tr><td>Ijrochiga o‘tkaziladigan summa</td><td>' + H(net.toLocaleString('ru-RU')) + ' so‘m</td></tr></table>' +
        '<p>Yuqorida ko‘rsatilgan ish to‘liq hajmda va belgilangan muddatda bajarildi. Buyurtmachi ish sifati va muddati bo‘yicha e’tirozga ega emas. Ushbu dalolatnoma SYNAPSE platformasida tomonlarning elektron tasdig‘i asosida shakllantirildi.</p>' +
        '<div class="sig"><div>Buyurtmachi: ' + H(P(d.client).name || '') + '</div><div>Ijrochi: ' + H(P(d.worker).name || '') + '</div></div>' +
        '<a class="btn" href="javascript:print()">🖨 Chop etish / PDF saqlash</a></body></html>');
    }

    // ===== Click: kelishuv to'lovi havolasi =====
    if (M === 'POST' && q.clicklink != null) {
      if (!need()) return;
      const cfg = clickCfg(); if (!cfg) return send(400, { error: 'Click hali ulanmagan' });
      if (!isId(b.deal)) return send(400, { error: 'ID noto‘g‘ri' });
      const [d] = await db('deals?select=id,client,price,status,chat_id,pay_mode&id=eq.' + N(b.deal));
      if (!d || String(d.client) !== String(uid)) return send(404, { error: 'Kelishuv topilmadi' });
      if (d.status !== 'accepted') return send(409, { error: 'Bu kelishuvni hozir to‘lab bo‘lmaydi' });
      if (d.pay_mode === 'direct') return send(409, { error: 'Bu kelishuvda to‘lov ijrochiga to‘g‘ridan-to‘g‘ri' });
      const url = 'https://my.click.uz/services/pay?service_id=' + encodeURIComponent(cfg.service) + '&merchant_id=' + encodeURIComponent(cfg.merchant) + '&amount=' + Number(d.price).toFixed(2) + '&transaction_param=D' + d.id + '&return_url=' + encodeURIComponent(appUrl() + '/?chat=' + d.chat_id);
      return send(200, { url });
    }
    // ===== Admin: voronka, yangi profillar, zaxira =====
    if (M === 'GET' && q.adm === 'funnel') {
      if (!isAdmin) return send(403, { error: 'Ruxsat yo‘q' });
      const since = new Date(Date.now() - 7 * 864e5).toISOString(), d7 = since.slice(0, 10), cnt = p => ctx.dbCount(p).catch(() => null);
      const [opens, profs, chats, deals, paid, done] = await Promise.all([cnt('app_opens?select=user_id&day=gte.' + d7), cnt('profiles?select=user_id&created_at=gte.' + since), cnt('chats?select=id&created_at=gte.' + since), cnt('deals?select=id&created_at=gte.' + since), cnt('deals?select=id&paid_at=gte.' + since), cnt('deals?select=id&done_at=gte.' + since)]);
      return send(200, { steps: [['opens', opens], ['profiles', profs], ['chats', chats], ['deals', deals], ['paid', paid], ['done', done]] });
    }
    if (M === 'GET' && q.adm === 'newprof') {
      if (!isAdmin) return send(403, { error: 'Ruxsat yo‘q' });
      return send(200, { items: await db('profiles?select=user_id,name,username,kind,specialties,city,bio,avatar_id,created_at&approved=eq.false&hidden=eq.false&order=created_at.desc&limit=50').catch(() => []) });
    }
    if (M === 'POST' && q.adm === 'approve') {
      if (!isAdmin) return send(403, { error: 'Ruxsat yo‘q' });
      if (!isId(b.id)) return send(400, { error: 'ID noto‘g‘ri' });
      await db('profiles?user_id=eq.' + N(b.id), { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify(b.hide ? { hidden: true } : { approved: true }) });
      return send(200, { ok: true });
    }
    if (M === 'POST' && q.adm === 'archtest') {
      if (!isAdmin) return send(403, { error: 'Ruxsat yo‘q' });
      const to = archiveChat();
      try {
        const fid = await tgUpload(Buffer.from('SYNAPSE arxiv sinovi\n' + new Date().toISOString() + '\nBu chatga har bir ovozli xabar va rasmning nusxasi keladi. Bu chatni o‘chirmang.\n'), 'arxiv_sinov.txt', 'text/plain', '🗄 SYNAPSE arxiv sinovi — shu chat arxiv. Chat tarixidagi ovoz va rasmlar nusxasi shu yerga keladi.');
        return send(200, { ok: !!fid, to, channel: !!process.env.ARCHIVE_CHAT_ID });
      } catch (e) { return send(400, { error: 'Arxivga yuborib bo‘lmadi: ' + e.message + (process.env.ARCHIVE_CHAT_ID ? ' — bot kanalda admin ekanini tekshiring' : '') }); }
    }
    if (M === 'POST' && q.adm === 'backup') {
      if (!isAdmin) return send(403, { error: 'Ruxsat yo‘q' });
      return send(200, { result: await backup() });
    }
    // ===== Ilova ochilishi (voronka uchun, kuniga 1 marta) =====
    if (M === 'POST' && q.ping != null) {
      if (user) await db('app_opens?on_conflict=day,user_id', { method: 'POST', headers: { Prefer: 'resolution=ignore-duplicates,return=minimal' }, body: JSON.stringify({ day: new Date(Date.now() + 5 * 36e5).toISOString().slice(0, 10), user_id: uid }) }).catch(() => {});
      return send(200, { ok: true });
    }
    // ===== Ilovadagi xatolar adminga (10 daqiqada bir xil xato 1 marta) =====
    if (M === 'POST' && q.clienterr != null) {
      const msg = clean(b.msg, 300), where = clean(b.where, 200);
      if (msg && !limited('ce' + (uid || 'anon'), 5000, 5)) await reportError('📱 Ilova xatosi', msg + (where ? '\n' + where : '') + (uid ? '\nFoydalanuvchi: ' + uid : ''));
      return send(200, { ok: true });
    }

    // ===== Kunlik xizmat (Vercel cron): Supabase uxlab qolmasin + ombor to'lsa tozalash + dushanba dayjest + yakshanba zaxira =====
    if (M === 'GET' && q.cron === 'daily') {
      const ok = process.env.CRON_SECRET ? req.headers.authorization === 'Bearer ' + process.env.CRON_SECRET : /vercel-cron/i.test(String(req.headers['user-agent'] || ''));
      if (!ok && !isAdmin) return send(401, { error: 'Ruxsat yo‘q' });
      const out = {};
      try { out.alive = await keepAlive(); } catch (e) { out.alive = 'xato: ' + e.message; }
      try { out.clean = await cleanup(); } catch (e) { out.clean = 'xato: ' + e.message; await reportError('🧹 Tozalashda xato', e.message).catch(() => {}); }
      // Avto-moderatsiya: navbatda qolgan profillar standartdan o'tsa — ochiladi
      try {
        const pend = await db('profiles?select=user_id,name,bio,links,city,specialties,avatar_id&approved=eq.false&hidden=eq.false&created_at=lt.' + new Date(Date.now() - 2 * 36e5).toISOString() + '&limit=100');
        const okIds = pend.filter(p => ctx.autoOk && ctx.autoOk(p).ok).map(p => Number(p.user_id));
        if (okIds.length) await db('profiles?user_id=in.(' + okIds.join(',') + ')', { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ approved: true }) });
        out.autoApproved = okIds.length; out.pending = pend.length - okIds.length;
      } catch (e) { out.autoApproved = 'xato: ' + e.message; }
      const wd = new Date(Date.now() + 5 * 36e5).getUTCDay();
      if (wd === 1) { try { out.digest = await digest(); } catch (e) { out.digest = 'xato: ' + e.message; } }
      if (wd === 0) { try { out.backup = await backup(); } catch (e) { out.backup = 'xato: ' + e.message; } }
      return send(200, out);
    }
    if (M === 'GET' && q.cron === 'clean') {
      const ok = process.env.CRON_SECRET ? req.headers.authorization === 'Bearer ' + process.env.CRON_SECRET : /vercel-cron/i.test(String(req.headers['user-agent'] || ''));
      if (!ok && !isAdmin) return send(401, { error: 'Ruxsat yo‘q' });
      return send(200, { result: await cleanup(true) });
    }
    // ===== Zaxira (Vercel cron, yakshanba 02:00) =====
    if (M === 'GET' && q.cron === 'backup') {
      const ok = process.env.CRON_SECRET ? req.headers.authorization === 'Bearer ' + process.env.CRON_SECRET : /vercel-cron/i.test(String(req.headers['user-agent'] || ''));
      if (!ok && !isAdmin) return send(401, { error: 'Ruxsat yo‘q' });
      return send(200, { result: await backup() });
    }
    // ===== Haftalik dayjest (Vercel cron, dushanba 10:00) =====
    if (M === 'GET' && q.cron === 'digest') {
      const ok = process.env.CRON_SECRET ? req.headers.authorization === 'Bearer ' + process.env.CRON_SECRET : /vercel-cron/i.test(String(req.headers['user-agent'] || '')); // haftasiga bir marta: digest_runs takrorni to'xtatadi
      if (!ok && !isAdmin) return send(401, { error: 'Ruxsat yo‘q' });
      return send(200, { result: await digest() });
    }
    return false; // bu modulga tegishli emas
  }

  // Admin tugmalari: dp/dn (to'lov), dw/dc (nizo), po (ijrochiga to'landi)
  async function adminButton(kind, id) {
    if (!isId(id)) return 'ID noto‘g‘ri';
    const [d] = await db('deals?select=*&id=eq.' + N(id));
    if (!d) return 'Kelishuv topilmadi';
    const [c] = await db('chats?select=*&id=eq.' + N(d.chat_id)).catch(() => []);
    const now = new Date().toISOString();
    const step = async (from, to, extra, text, who) => {
      const [x] = await upd('deals?id=eq.' + d.id + '&status=eq.' + from, { status: to, updated_at: now, ...extra });
      if (!x) return null;
      if (c) await addMsg(c, null, text, 'deal', d.id);
      for (const u of who) if (c) await ping(c, u, text + '\n«' + d.title + '»', true);
      return x;
    };
    if (kind === 'dp') return (await step('paying', 'paid', { paid_at: now }, '🔒 To‘lov tasdiqlandi — pul platformada. Ijrochi ishni boshlashi mumkin.', [d.client, d.worker])) ? '✅ Tasdiqlandi' : 'Holat allaqachon o‘zgargan';
    if (kind === 'dn') return (await step('paying', 'accepted', { pay_ref: null }, '❌ To‘lov topilmadi. Chekni tekshirib, qayta yuboring.', [d.client])) ? '❌ Rad etildi' : 'Holat allaqachon o‘zgargan';
    if (kind === 'dw') { const x = await step('dispute', 'done', { done_at: now }, '⚖️ Nizo hal qilindi: ish qabul qilindi, ijrochiga to‘lanadi.', [d.client, d.worker]); if (x) await afterDone(x); return x ? '✅ Ijrochi foydasiga' : 'Holat allaqachon o‘zgargan'; }
    if (kind === 'dc') return (await step('dispute', 'refunded', {}, '↩️ Nizo hal qilindi: pul mijozga qaytariladi.', [d.client, d.worker])) ? '↩️ Mijozga qaytarish belgilandi — pulni qaytaring' : 'Holat allaqachon o‘zgargan';
    if (kind === 'po') { await upd('deals?id=eq.' + d.id, { paid_out: true }); await say(N(d.worker), '💸 «' + d.title + '» uchun to‘lov kartangizga o‘tkazildi. Rahmat!'); return '💸 To‘landi deb belgilandi'; }
    return null;
  }


  // Yangi e'lon: saqlangan qidiruvlar va mos mutaxassislarga botdan xabar (spamsiz: 1 kishiga 3 soatda 1 marta)
  async function onNewPost(p) {
    try {
      const txt = (String(p.title || '') + ' ' + String(p.description || '')).toLowerCase();
      const to = new Map();
      const saved = await db('saved_searches?select=user_id,cat,role,city,q&limit=2000').catch(() => []);
      saved.forEach(s => {
        if (String(s.user_id) === String(p.user_id)) return;
        if (s.cat && s.cat !== p.cat) return; if (s.role && s.role !== p.role) return;
        if (s.city && !String(p.city || '').toLowerCase().includes(String(s.city).toLowerCase())) return;
        if (s.q && !txt.includes(String(s.q).toLowerCase())) return;
        to.set(String(s.user_id), '🔔 Saqlangan qidiruvingizga mos e’lon');
      });
      if (p.role === 'Brend') {
        const pros = await db('profiles?select=user_id,specialties,city,busy,alert_at&hidden=eq.false&limit=1000').catch(() => []);
        // Aynan shu kasb + o'sha guruhdagi yaqin kasblar (masalan Mobilograf e'loni → Videograf, Montajchi ham ko'radi)
        const grp = Object.values(ctx.groups || {}).find(g => (g.items || []).includes(p.cat)), near = new Set(grp ? grp.items : [p.cat]);
        pros.filter(x => (x.specialties || []).some(sp => near.has(sp)) && x.busy !== 'away' && String(x.user_id) !== String(p.user_id) && (!p.city || !x.city || String(x.city).toLowerCase().slice(0, 5) === String(p.city).toLowerCase().slice(0, 5)))
          .sort((a, b) => ((b.specialties || []).includes(p.cat) ? 1 : 0) - ((a.specialties || []).includes(p.cat) ? 1 : 0))
          .forEach(x => { if (!to.has(String(x.user_id)) && (!x.alert_at || Date.now() - new Date(x.alert_at).getTime() > 3 * 36e5)) to.set(String(x.user_id), (x.specialties || []).includes(p.cat) ? '💼 Sizga mos yangi ish' : '💼 Sohangizga yaqin yangi ish'); });
      }
      const off = new Set((await db('notif_prefs?select=user_id&jobs=eq.false&limit=5000').catch(() => [])).map(r => String(r.user_id)));
      let n = 0;
      for (const [u, head] of to) {
        if (off.has(u)) continue;
        if (n >= 40) break; n++;
        await say(N(u), head + ':\n' + p.cat + ' · ' + clean(p.title, 100) + '\n💰 ' + clean(p.price, 40) + (p.city ? ' · 📍 ' + clean(p.city, 40) : ''), [[{ text: '👀 Ko‘rish', web_app: { url: appUrl() + '/?post=' + Number(p.id || 0) } }]]);
        await db('profiles?user_id=eq.' + N(u), { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ alert_at: new Date().toISOString() }) }).catch(() => {});
      }
      return n;
    } catch (e) { console.error('onNewPost', e.message); return 0; }
  }
  // Taklif qilingan odam profil yaratsa — taklif qilganga «Ko'tarish» (ro'yxatda tepada) +REF_DAYS kun
  async function onProfileCreated(uid) {
    try {
      const [r] = await db('referrals?select=*&user_id=eq.' + N(uid) + '&rewarded=eq.false');
      if (!r) return;
      const [x] = await upd('referrals?user_id=eq.' + N(uid) + '&rewarded=eq.false', { rewarded: true });
      if (!x) return;
      const [p] = await db('profiles?select=boost_until&user_id=eq.' + N(r.ref_by));
      if (!p) return;
      const base = p.boost_until && new Date(p.boost_until) > new Date() ? new Date(p.boost_until).getTime() : Date.now();
      await db('profiles?user_id=eq.' + N(r.ref_by), { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ boost_until: new Date(base + REF_DAYS * 864e5).toISOString() }) });
      await say(N(r.ref_by), '🎁 Siz taklif qilgan do‘stingiz profil yaratdi! Profilingiz ' + REF_DAYS + ' kun ro‘yxatda tepada turadi 🚀');
    } catch (e) { console.error('ref', e.message); }
  }


  // Haftalik dayjest: hafta kaliti bo'yicha davom etadi (vaqt tugasa — admin «Davom ettirish» bosadi)
  async function digest() {
    const started = Date.now(), wk = new Date(Date.now() + 5 * 36e5); const week = wk.getUTCFullYear() + '-' + Math.ceil(((wk - new Date(Date.UTC(wk.getUTCFullYear(), 0, 1))) / 864e5 + 1) / 7);
    const since = new Date(Date.now() - 7 * 864e5).toISOString();
    const [posts, camps, profs] = await Promise.all([db('posts?select=cat,role&created_at=gte.' + since + '&limit=2000').catch(() => []), ctx.dbCount('campaigns?select=id&created_at=gte.' + since).catch(() => 0), ctx.dbCount('profiles?select=user_id&created_at=gte.' + since).catch(() => 0)]);
    const jobs = posts.filter(p => p.role === 'Brend'), by = {}; jobs.forEach(p => { by[p.cat] = (by[p.cat] || 0) + 1; });
    const top = Object.entries(by).sort((a, z) => z[1] - a[1]).slice(0, 3).map(([c, n]) => '• ' + c + ' — ' + n + ' ta').join('\n');
    if (!jobs.length && !camps && !profs) return 'ℹ️ Bu hafta yangilik yo‘q — dayjest yuborilmadi';
    const msg = '📬 SYNAPSE — haftalik dayjest\n\n💼 ' + jobs.length + ' ta yangi ish e’loni' + (camps ? '\n📢 ' + camps + ' ta bloger reklamasi' : '') + (profs ? '\n🆕 ' + profs + ' ta yangi ijrochi' : '') + (top ? '\n\nEng ko‘p so‘ralganlar:\n' + top : '') + '\n\n🎬 Bu hafta yangi senariy bilan biror narsa suratga oling!';
    const [st] = await db('digest_runs?select=*&week=eq.' + week).catch(() => []);
    if (st && st.done) return '✅ Bu hafta dayjest allaqachon yuborilgan';
    let last = st ? Number(st.last_user_id || 0) : 0, sent = st ? st.sent || 0 : 0, complete = true;
    if (!st) await db('digest_runs', { method: 'POST', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ week, last_user_id: 0, sent: 0, done: false }) }).catch(() => {});
    const off = new Set((await db('notif_prefs?select=user_id&digest=eq.false&limit=10000').catch(() => [])).map(r => String(r.user_id)));
    const kb = { inline_keyboard: [[{ text: '👀 Ishlarni ko‘rish', web_app: { url: appUrl() } }]] };
    for (;;) {
      if (Date.now() - started > 45000) { complete = false; break; }
      const users = await db('bot_users?select=user_id,chat_id&active=eq.true&user_id=gt.' + last + '&order=user_id.asc&limit=250').catch(() => []);
      if (!users.length) break;
      const list = users.filter(u => !off.has(String(u.user_id)));
      for (let i = 0; i < list.length; i += 25) {
        const r = await Promise.all(list.slice(i, i + 25).map(u => tg('sendMessage', { chat_id: u.chat_id, text: msg, reply_markup: kb }).then(() => 1, () => 0)));
        sent += r.reduce((a, x) => a + x, 0);
        await new Promise(r => setTimeout(r, 1000));
      }
      last = Number(users[users.length - 1].user_id);
      await db('digest_runs?week=eq.' + week, { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ last_user_id: last, sent }) }).catch(() => {});
    }
    await db('digest_runs?week=eq.' + week, { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ done: complete, sent, last_user_id: last }) }).catch(() => {});
    if (!complete) await say(adminId(), '⏸ Dayjest qisman yuborildi (' + sent + ' ta). Davom ettirish:', [[{ text: '▶️ Davom ettirish', callback_data: 'dg:1' }]]);
    return (complete ? '✅ Dayjest yuborildi: ' : '⏸ Qisman: ') + sent + ' ta';
  }
  async function igButton(kind, id) {
    if (!isId(id)) return 'ID noto‘g‘ri';
    if (kind === 'iv') { await db('profiles?user_id=eq.' + N(id), { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ verified: true }) }); await say(N(id), '✔ Profilingiz tasdiqlandi! Endi ismingiz yonida ✔ belgisi turadi.'); return '✅ Tasdiqlandi'; }
    if (kind === 'ix') { await say(N(id), 'Tasdiqlash amalga oshmadi: bio’da kod topilmadi. Kodni Instagram bio’ga qo‘yib, qayta urinib ko‘ring.'); return '❌ Rad etildi'; }
    return null;
  }



  // ===== Supabase Storage =====
  const BUCKET = 'chat-media';
  const stoBase = () => String(process.env.SUPABASE_URL || '').trim().replace(/\/+$/, '').replace(/\/rest\/v1$/, '');
  const stoHeaders = () => { const k = String(process.env.SUPABASE_KEY || '').trim(); return { apikey: k, Authorization: 'Bearer ' + k }; };
  async function sto(path, opts) {
    const r = await fetch(stoBase() + '/storage/v1/' + path, { ...opts, headers: { ...stoHeaders(), 'Content-Type': 'application/json', ...(opts && opts.headers) } });
    const t = await r.text(); let j = {}; try { j = JSON.parse(t); } catch (e) {}
    if (!r.ok) throw Object.assign(new Error('storage ' + r.status + ' ' + t.slice(0, 160)), { status: r.status, body: j });
    return j;
  }
  let bucketOk = false;
  async function ensureBucket() {
    if (bucketOk) return;
    try { await sto('bucket', { method: 'POST', body: JSON.stringify({ id: BUCKET, name: BUCKET, public: false, file_size_limit: 5242880 }) }); }
    catch (e) { if (!/already exists|Duplicate|409/i.test(e.message + JSON.stringify(e.body || {}))) throw e; }
    bucketOk = true;
  }


  // ===== Supabase uyg'oq tursin: kuniga bir marta haqiqiy so'rov (o'qish + yozish) =====
  async function keepAlive() {
    const t = new Date().toISOString();
    await db('profiles?select=user_id&limit=1');
    await db('rate_limits?on_conflict=key', { method: 'POST', headers: { Prefer: 'resolution=merge-duplicates,return=minimal' }, body: JSON.stringify({ key: 'keepalive', n: 1, win_start: t }) }).catch(() => {});
    await fetch(stoBase() + '/storage/v1/bucket/' + BUCKET, { headers: stoHeaders() }).catch(() => {});
    return t;
  }
  // ===== TELEGRAM ARXIVI: har bir ovoz va rasm yopiq Telegram kanal/chatga ham yuboriladi =====
  // Supabase to'lsa faqat Telegram'da nusxasi bor fayl Supabase'dan olinadi. Chat tarixi hech qachon o'chmaydi:
  // odamlar eski ovoz va rasmlarni Telegram arxividan ko'raveradi.
  const archiveChat = () => String(process.env.ARCHIVE_CHAT_ID || process.env.ADMIN_ID || '').trim();
  async function tgUpload(buf, name, mime, caption) {
    const chat = archiveChat(); if (!chat || !process.env.BOT_TOKEN) throw new Error('ARCHIVE_CHAT_ID/ADMIN_ID yo‘q');
    const fd = new FormData();
    fd.append('chat_id', chat); fd.append('caption', String(caption).slice(0, 1000)); fd.append('disable_notification', 'true');
    fd.append('document', new Blob([buf], { type: mime }), name);
    const r = await fetch('https://api.telegram.org/bot' + String(process.env.BOT_TOKEN).trim() + '/sendDocument', { method: 'POST', body: fd });
    const j = await r.json().catch(() => ({}));
    if (!j.ok) throw new Error('telegram ' + (j.description || r.status));
    const d = j.result && (j.result.document || j.result.audio || j.result.voice || j.result.video || (j.result.photo && j.result.photo[j.result.photo.length - 1]));
    if (!d || !d.file_id) throw new Error('file_id yo‘q');
    return d.file_id;
  }
  const arcCap = (kind, c, uid, msgId, at) => '🗄 SYNAPSE arxiv · ' + kind + '\nChat #' + (c && c.id) + ' · ' + (c ? (c.a_name || c.a) + ' ↔ ' + (c.b_name || c.b) : '') + '\nYuboruvchi ID: ' + uid + (msgId ? ' · xabar #' + msgId : '') + '\nVaqt: ' + (at || new Date().toISOString());
  async function archiveImage(imgId, buf, c, uid, msgId) {
    const fid = await tgUpload(buf, 'chat' + (c && c.id) + '_img' + imgId + '.jpg', 'image/jpeg', arcCap('rasm', c, uid, msgId));
    await db('chat_images?id=eq.' + N(imgId), { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ tg_file: fid }) });
    return fid;
  }
  async function archiveVoice(m, c) {
    const path = String(m.text || '').slice(6).split('|')[0];
    if (!/^[0-9a-z/._-]+$/i.test(path)) return null;
    const r = await fetch(stoBase() + '/storage/v1/object/authenticated/' + BUCKET + '/' + path, { headers: stoHeaders() });
    if (!r.ok) throw new Error('fayl ombordan olinmadi ' + r.status);
    const buf = Buffer.from(await r.arrayBuffer());
    const ext = (path.split('.').pop() || 'm4a').toLowerCase();
    const mime = { webm: 'audio/webm', ogg: 'audio/ogg', mp3: 'audio/mpeg', wav: 'audio/wav', aac: 'audio/aac' }[ext] || 'audio/mp4';
    if (!c) [c] = await db('chats?select=id,a,b,a_name,b_name&id=eq.' + N(m.chat_id)).catch(() => []);
    const fid = await tgUpload(buf, 'chat' + (c && c.id) + '_ovoz' + m.id + '.' + ext, mime, arcCap('ovozli xabar', c, m.sender, m.id, m.created_at));
    await db('messages?id=eq.' + N(m.id), { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ tg_file: fid }) });
    return fid;
  }
  async function tgProxy(res, fileId, mime) {
    try {
      const tok = String(process.env.BOT_TOKEN).trim();
      const g = await (await fetch('https://api.telegram.org/bot' + tok + '/getFile?file_id=' + encodeURIComponent(fileId))).json();
      if (!g.ok || !g.result || !g.result.file_path) throw new Error('getFile');
      const f = await fetch('https://api.telegram.org/file/bot' + tok + '/' + g.result.file_path);
      if (!f.ok) throw new Error('download');
      const buf = Buffer.from(await f.arrayBuffer());
      res.setHeader('Content-Type', mime); res.setHeader('Cache-Control', 'private, max-age=86400');
      return res.status(200).end(buf);
    } catch (e) { res.status(404); return res.end(); }
  }
  // ===== Ombor to'lsa: faqat Telegram'da nusxasi bor fayllar Supabase'dan olinadi. Hech narsa yo'qolmaydi =====
  const MB = 1024 * 1024;
  const CLEAN = { stoHigh: 600 * MB, stoLow: 350 * MB, imgHigh: 150 * MB, imgLow: 80 * MB };
  const rpc = (fn, body) => db('rpc/' + fn, { method: 'POST', body: JSON.stringify(body || {}) });
  const wait = ms => new Promise(r => setTimeout(r, ms));
  async function cleanup(force) {
    const res = { archived: 0, audio: 0, images: 0, notArchived: 0 }, t0 = Date.now(), time = () => Date.now() - t0 < 40000;
    // 0) Nusxasi yo'q eski fayllarni Telegram'ga yuborish (kuniga ko'pi bilan ~25 ta, Telegram cheklovi uchun)
    try {
      const v = await db('messages?select=id,chat_id,sender,text,created_at&kind=eq.voice&tg_file=is.null&text=like.media:*&order=id.asc&limit=15');
      for (const m of v) { if (!time() || /^media:(expired|tg)\|/.test(m.text)) continue; try { await archiveVoice(m); res.archived++; } catch (e) {} await wait(1100); }
      const im = await db('chat_images?select=id,chat_id,user_id,img_full,created_at&tg_file=is.null&order=id.asc&limit=10');
      for (const x of im) { if (!time() || !x.img_full) continue; try { const [c] = await db('chats?select=id,a,b,a_name,b_name&id=eq.' + N(x.chat_id)).catch(() => []); await archiveImage(x.id, Buffer.from(x.img_full, 'base64'), c, x.user_id); res.archived++; } catch (e) {} await wait(1100); }
    } catch (e) { res.archiveErr = 'SQL yangilanmagan (tg_file ustuni yo‘q)'; }
    // 1) Ovozlar (Supabase Storage, bepulda ~1 GB)
    let used = 0; try { const r = await rpc('syn_media_bytes'); used = Number(Array.isArray(r) ? r[0] : r) || 0; } catch (e) {}
    res.audioUsedMB = Math.round(used / MB);
    if (used > CLEAN.stoHigh || (force && used > CLEAN.stoLow)) {
      let guard = 0;
      while (used > CLEAN.stoLow && guard++ < 30 && time()) {
        const old = await db('messages?select=id,text,tg_file&kind=eq.voice&tg_file=not.is.null&text=like.media:*&order=id.asc&limit=50').catch(() => []);
        const live = old.filter(m => !/^media:(expired|tg)\|/.test(m.text));
        if (!live.length) break;
        await fetch(stoBase() + '/storage/v1/object/' + BUCKET, { method: 'DELETE', headers: { ...stoHeaders(), 'Content-Type': 'application/json' }, body: JSON.stringify({ prefixes: live.map(m => String(m.text).slice(6).split('|')[0]) }) }).catch(() => {});
        for (const m of live) {
          const p = String(m.text).split('|'); used -= Number(p[2]) || 2 * MB;
          await db('messages?id=eq.' + m.id, { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ text: 'media:tg|' + (Number(p[1]) || 0) + '|' + (Number(p[2]) || 0) }) }).catch(() => {});
          res.audio++;
        }
      }
      if (used > CLEAN.stoHigh) res.notArchived++;
    }
    // 2) Chat rasmlari (Postgres, bepulda 500 MB) — bayt Telegram nusxasi bor bo'lsa bo'shatiladi, qator qoladi
    let ib = 0; try { const r = await rpc('syn_chatimg_bytes'); ib = Number(Array.isArray(r) ? r[0] : r) || 0; } catch (e) {}
    res.imagesUsedMB = Math.round(ib / MB);
    if (ib > CLEAN.imgHigh || (force && ib > CLEAN.imgLow)) {
      let guard = 0;
      while (ib > CLEAN.imgLow && guard++ < 30 && time()) {
        const old = await db('chat_images?select=id,img_full,img_thumb&tg_file=not.is.null&img_full=neq.&order=id.asc&limit=40').catch(() => []);
        if (!old.length) break;
        await db('chat_images?id=in.(' + old.map(x => N(x.id)).join(',') + ')', { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ img_full: '', img_thumb: '' }) });
        old.forEach(x => { ib -= String(x.img_full || '').length + String(x.img_thumb || '').length; res.images++; });
      }
      if (ib > CLEAN.imgHigh) res.notArchived++;
    }
    if (res.audio || res.images || res.notArchived) await reportError('🗄 Ombor', 'Supabase’dan bo‘shatildi (Telegram arxivida bor): ovoz ' + res.audio + ', rasm ' + res.images + '. Chat tarixi to‘liq, hammasi ko‘rinadi.' + (res.notArchived ? '\n⚠️ Ba’zi fayllar hali arxivlanmagan — ular o‘chirilmadi. ARCHIVE_CHAT_ID ni tekshiring.' : '')).catch(() => {});
    return res;
  }

  // ===== CLICK SHOP-API =====
  // Prepare (action=0): md5(click_trans_id + service_id + SECRET + merchant_trans_id + amount + action + sign_time)
  // Complete (action=1): md5(click_trans_id + service_id + SECRET + merchant_trans_id + merchant_prepare_id + amount + action + sign_time)
  async function clickCallback(p) {
    const cfg = clickCfg();
    const out = (error, note, extra) => ({ click_trans_id: p.click_trans_id != null ? String(p.click_trans_id) : null, merchant_trans_id: p.merchant_trans_id != null ? String(p.merchant_trans_id) : null, error, error_note: note, ...extra });
    if (!cfg) return out(-8, 'Click is not configured');
    const need = ['click_trans_id', 'service_id', 'merchant_trans_id', 'amount', 'action', 'sign_time', 'sign_string'];
    if (need.some(k => p[k] == null || p[k] === '')) return out(-8, 'Error in request from click');
    const action = String(p.action);
    if (action !== '0' && action !== '1') return out(-3, 'Action not found');
    const md5 = v => require('crypto').createHash('md5').update(v).digest('hex');
    const base = String(p.click_trans_id) + String(p.service_id) + cfg.secret + String(p.merchant_trans_id) + (action === '1' ? String(p.merchant_prepare_id == null ? '' : p.merchant_prepare_id) : '') + String(p.amount) + action + String(p.sign_time);
    const sig = String(p.sign_string || '').toLowerCase(), want = md5(base);
    if (sig.length !== want.length || !require('crypto').timingSafeEqual(Buffer.from(sig), Buffer.from(want))) return out(-1, 'SIGN CHECK FAILED!');
    if (String(p.service_id) !== String(cfg.service)) return out(-8, 'Error in request from click');
    const m = /^D(\d{1,15})$/.exec(String(p.merchant_trans_id));
    if (!m) return out(-5, 'User does not exist');
    const [d] = await db('deals?select=*&id=eq.' + N(m[1]));
    if (!d) return out(-5, 'User does not exist');
    const amount = Number(p.amount);
    if (!Number.isFinite(amount) || Math.abs(amount - Number(d.price)) > 0.01) return out(-2, 'Incorrect parameter amount');
    const ctid = String(p.click_trans_id).slice(0, 30);
    if (action === '0') {
      if (['paid', 'delivered', 'done'].includes(d.status)) return out(-4, 'Already paid');
      if (!['accepted', 'paying'].includes(d.status)) return out(-9, 'Transaction cancelled');
      if (d.pay_mode === 'direct') return out(-9, 'Transaction cancelled');
      const [ex] = await db('click_tx?select=*&click_trans_id=eq.' + encodeURIComponent(ctid));
      if (ex) return ex.status === 'cancelled' ? out(-9, 'Transaction cancelled') : out(0, 'Success', { merchant_prepare_id: ex.id });
      const [row] = await ins('click_tx', { click_trans_id: ctid, deal_id: d.id, amount, status: 'prepared' });
      return out(0, 'Success', { merchant_prepare_id: row.id });
    }
    // action = 1 (Complete)
    if (!isId(p.merchant_prepare_id)) return out(-6, 'Transaction does not exist');
    const [tx] = await db('click_tx?select=*&id=eq.' + N(p.merchant_prepare_id));
    if (!tx || String(tx.click_trans_id) !== ctid || String(tx.deal_id) !== String(d.id)) return out(-6, 'Transaction does not exist');
    if (tx.status === 'confirmed') return out(-4, 'Already paid', { merchant_confirm_id: tx.id });
    if (tx.status === 'cancelled') return out(-9, 'Transaction cancelled');
    if (Number(p.error) < 0) { await db('click_tx?id=eq.' + tx.id, { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ status: 'cancelled' }) }).catch(() => {}); return out(-9, 'Transaction cancelled'); }
    const now = new Date().toISOString();
    const [x] = await upd('deals?id=eq.' + d.id + '&status=in.(accepted,paying)', { status: 'paid', paid_at: now, updated_at: now, pay_ref: 'click:' + ctid });
    if (!x) { await db('click_tx?id=eq.' + tx.id, { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ status: 'cancelled' }) }).catch(() => {}); return out(-9, 'Transaction cancelled'); }
    await db('click_tx?id=eq.' + tx.id, { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ status: 'confirmed', confirmed_at: now }) }).catch(() => {});
    const [c] = await db('chats?select=*&id=eq.' + N(d.chat_id)).catch(() => []);
    const text = '🔒 Click orqali to‘lov tushdi — pul platformada. Ijrochi ishni boshlashi mumkin.';
    if (c) { await addMsg(c, null, text, 'deal', d.id); await ping(c, d.worker, text + '\n«' + d.title + '»', true); await ping(c, d.client, '✅ To‘lovingiz qabul qilindi: ' + som(d.price) + '\n«' + d.title + '»', true); }
    await say(adminId(), '💳 CLICK: kelishuv #' + d.id + ' to‘landi — ' + som(d.price) + ' (click_trans_id ' + ctid + ')');
    return out(0, 'Success', { merchant_confirm_id: tx.id });
  }
  // Server xatolari adminga — bir xil xato 10 daqiqada 1 marta
  const errSeen = new Map();
  async function reportError(head, text) {
    const k = String(text).slice(0, 80), t = errSeen.get(k) || 0;
    if (Date.now() - t < 600000) return; errSeen.set(k, Date.now()); if (errSeen.size > 500) errSeen.clear();
    await say(adminId(), '⚠️ ' + head + '\n' + String(text).slice(0, 900));
  }
  // Haftalik zaxira: asosiy jadvallar JSON.gz holida admin Telegramiga
  async function backup() {
    const TABLES = ['profiles', 'posts', 'works', 'deals', 'chats', 'messages', 'reviews', 'reports', 'campaigns', 'campaign_apps', 'orders', 'payments', 'subs', 'scen_access', 'referrals', 'saved_searches', 'notif_prefs', 'bot_users', 'quotes', 'click_tx'];
    const started = Date.now(), dump = { created_at: new Date().toISOString(), tables: {} }, counts = [];
    for (const t of TABLES) {
      const rows = []; let off = 0;
      try {
        for (;;) {
          if (Date.now() - started > 40000) break;
          const part = await db(t + '?select=*&order=' + (t === 'profiles' || t === 'bot_users' || t === 'notif_prefs' || t === 'referrals' || t === 'scen_access' || t === 'subs' ? 'user_id' : 'id') + '.asc&limit=1000&offset=' + off);
          rows.push(...part); if (part.length < 1000) break; off += 1000;
        }
        dump.tables[t] = rows; counts.push(t + ': ' + rows.length);
      } catch (e) { counts.push(t + ': —'); }
    }
    const gz = require('zlib').gzipSync(Buffer.from(JSON.stringify(dump)));
    const name = 'synapse-backup-' + dump.created_at.slice(0, 10) + '.json.gz';
    const fd = new FormData();
    fd.append('chat_id', adminId()); fd.append('caption', '💾 SYNAPSE zaxira nusxasi\n' + counts.join(' · ').slice(0, 900));
    fd.append('document', new Blob([gz], { type: 'application/gzip' }), name);
    try {
      const r = await fetch('https://api.telegram.org/bot' + String(process.env.BOT_TOKEN).trim() + '/sendDocument', { method: 'POST', body: fd });
      const j = await r.json().catch(() => ({}));
      if (!j.ok) throw new Error(j.description || 'Telegram ' + r.status);
    } catch (e) { return '❌ Zaxira yuborilmadi: ' + e.message; }
    return '✅ Zaxira yuborildi (' + Math.round(gz.length / 1024) + ' KB)';
  }

  return { route, adminButton, onNewPost, onProfileCreated, digest, igButton, clickCallback, reportError, backup };
};
