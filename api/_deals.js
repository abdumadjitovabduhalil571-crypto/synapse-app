// SYNAPSE: ilova ichidagi chat, kelishuv (kafolatli to'lov), baho va sharh, shikoyat
// Pul oqimi: mijoz platforma kartasiga to'laydi -> admin tasdiqlaydi -> ijrochi ishni topshiradi ->
// mijoz qabul qiladi -> admin ijrochiga (komissiyasiz qismini) o'tkazadi. Nizo bo'lsa admin hal qiladi.

const MSG_MAX = 1000;
const AUTO_DONE_H = 72; // topshirilgandan keyin mijoz javob bermasa, ish avtomatik qabul qilinadi
const rate = new Map();
const N = v => Number(v);
const isId = v => /^\d{1,15}$/.test(String(v || ''));
const clean = (v, max) => String(v == null ? '' : v).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u202A-\u202E\u2066-\u2069]/g, '').trim().slice(0, max);
const som = n => Number(n || 0).toLocaleString('ru-RU').replace(/\u00a0/g, ' ') + ' so‘m';
const fee = () => { const p = Number(process.env.COMMISSION || 10); return Number.isFinite(p) && p >= 0 && p <= 30 ? p : 10; };
const ST = {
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
    const [bu] = o ? [o] : await db('bot_users?select=id&id=eq.' + N(otherId)).catch(() => []);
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
    await db('chats?id=eq.' + c.id, { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ [col]: new Date().toISOString() }) }).catch(() => {});
    await say(N(to), text, openBtn(c.id));
  }

  // 72 soat ichida mijoz javob bermasa — avtomatik qabul
  async function autoDone(d) {
    if (d.status === 'delivered' && d.delivered_at && Date.now() - new Date(d.delivered_at).getTime() > AUTO_DONE_H * 36e5) {
      const [x] = await upd('deals?id=eq.' + d.id + '&status=eq.delivered', { status: 'done', done_at: new Date().toISOString() }).catch(() => []);
      if (x) { await afterDone(x, true); return x; }
    }
    return d;
  }
  async function afterDone(d, auto) {
    const [p] = await db('profiles?select=deals_done&user_id=eq.' + N(d.worker)).catch(() => []);
    if (p) await db('profiles?user_id=eq.' + N(d.worker), { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ deals_done: (p.deals_done || 0) + 1 }) }).catch(() => {});
    const net = Math.round(d.price * (100 - (d.fee ?? fee())) / 100);
    await say(adminId(), '💸 IJROCHIGA TO‘LASH KERAK' + (auto ? ' (avto-qabul, 72 soat)' : '') + '\nKelishuv #' + d.id + ': ' + d.title + '\nSumma: ' + som(d.price) + ' → ijrochiga ' + som(net) + ' (' + (d.fee ?? fee()) + '% komissiya)\nIjrochi ID: ' + d.worker,
      [[{ text: '✅ To‘landi', callback_data: 'po:' + d.id }]]);
  }

  const dealView = (d, uid) => ({
    id: d.id, chat_id: d.chat_id, title: d.title, details: d.details, price: d.price, deadline: d.deadline, revisions: d.revisions, rev_used: d.rev_used || 0,
    status: d.status, fee: d.fee ?? fee(), by: String(d.by_user) === String(uid) ? 'me' : 'them', role: String(d.client) === String(uid) ? 'client' : 'worker',
    created_at: d.created_at, delivered_at: d.delivered_at, paid_out: !!d.paid_out
  });

  async function route(req, user, isAdmin, send) {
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
        db('profiles?select=user_id,name,avatar_id,verified,rating_sum,rating_n,deals_done,specialties&user_id=eq.' + N(c[o])).catch(() => [])
      ]);
      if (c[s + '_unread']) await db('chats?id=eq.' + c.id, { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ [s + '_unread']: 0 }) }).catch(() => {});
      const ds = []; for (const d of deals) ds.push(dealView(await autoDone(d), uid));
      const doneIds = ds.filter(d => d.status === 'done').map(d => d.id);
      const rated = doneIds.length ? (await db('reviews?select=deal_id&author=eq.' + uid + '&deal_id=in.(' + doneIds.join(',') + ')').catch(() => [])).map(r => r.deal_id) : [];
      const p = prof[0];
      return send(200, {
        chat: { id: c.id, with: c[o], name: c[o + '_name'], blocked: !!c.blocked_by, blockedByMe: String(c.blocked_by) === String(uid) },
        who: p ? { id: p.user_id, avatar: p.avatar_id ? '/api/posts?r=people&img=' + p.avatar_id + '&s=t' : null, verified: !!p.verified, rating: p.rating_n ? Math.round(p.rating_sum / p.rating_n * 10) / 10 : null, reviews: p.rating_n || 0, done: p.deals_done || 0, spec: (p.specialties || [])[0] || '' } : null,
        messages: msgs.reverse().map(m => ({ id: m.id, me: String(m.sender) === String(uid), sys: m.sender == null || m.kind !== 'text', text: m.text, kind: m.kind, deal: m.deal_id, at: m.created_at })),
        deals: ds, rated, fee: fee(), card: process.env.PAY_CARD ? { number: process.env.PAY_CARD.trim(), name: String(process.env.PAY_NAME || '').trim() } : null
      });
    }
    if (M === 'POST' && q.msg != null) {
      if (!need()) return;
      const c = await getChat(q.msg, uid); if (!c) return send(404, { error: 'Chat topilmadi' });
      if (c.blocked_by) return send(403, { error: 'Bu chat bloklangan' });
      const text = clean(b.text, MSG_MAX);
      if (!text) return send(400, { error: 'Xabar bo‘sh' });
      if (limited('m' + uid, 600, 40)) return send(429, { error: 'Juda tez yozyapsiz, biroz kuting' });
      const m = await addMsg(c, uid, text, 'text');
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
      const open = await db('deals?select=id&chat_id=eq.' + c.id + '&status=in.(offer,accepted,paying,paid,delivered,dispute)');
      if (open.length >= 3) return send(400, { error: 'Bu chatda 3 ta ochiq kelishuv bor. Avval ularni yakunlang' });
      if (limited('d' + uid, 3000, 10)) return send(429, { error: 'Biroz kuting' });
      const o = other(c, uid), iAmClient = b.role !== 'worker';
      const [d] = await ins('deals', { chat_id: c.id, client: iAmClient ? uid : N(o), worker: iAmClient ? N(o) : uid, by_user: uid, title, details, price, deadline, revisions, rev_used: 0, fee: fee(), status: 'offer' });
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
      const T = {
        accept: [d.status === 'offer' && !byMe, 'accepted', {}, '🤝 Taklif qabul qilindi. Endi mijoz to‘lovni platformaga o‘tkazadi.'],
        decline: [d.status === 'offer' && !byMe, 'declined', {}, '✖️ Taklif rad etildi'],
        cancel: [(d.status === 'offer' && byMe) || d.status === 'accepted', 'cancelled', {}, '✖️ Kelishuv bekor qilindi'],
        pay: [d.status === 'accepted' && isClient && !!process.env.PAY_CARD, 'paying', { pay_ref: note || null }, '⏳ Mijoz to‘lov qildi, admin tekshiryapti'],
        deliver: [d.status === 'paid' && isWorker, 'delivered', { delivered_at: now }, '📦 Ish topshirildi' + (note ? ': ' + note : '') + '\nMijoz 72 soat ichida qabul qilmasa, avtomatik qabul qilinadi.'],
        revise: [d.status === 'delivered' && isClient && (d.rev_used || 0) < (d.revisions || 0), 'paid', { rev_used: (d.rev_used || 0) + 1, delivered_at: null }, '🔁 Mijoz tuzatish so‘radi' + (note ? ': ' + note : '')],
        done: [d.status === 'delivered' && isClient, 'done', { done_at: now }, '✅ Ish qabul qilindi. Ijrochiga to‘lov o‘tkaziladi. Endi bir-biringizga baho qo‘ying!'],
        dispute: [['paid', 'delivered'].includes(d.status), 'dispute', { dispute_note: note || null }, '⚖️ Nizo ochildi. Admin ikkala tomonni ko‘rib chiqadi.']
      }[act];
      if (!T) return send(400, { error: 'Noma’lum amal' });
      if (act === 'pay' && !process.env.PAY_CARD) return send(400, { error: 'Karta orqali to‘lov hali yoqilmagan' });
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
      if (act === 'done') await afterDone(x);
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
      if (limited('r' + uid, 20000, 5)) return send(429, { error: 'Shikoyat yuborildi. Biroz kuting' });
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

  return { route, adminButton };
};
