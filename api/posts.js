// SYNAPSE: yagona server fayli (Vercel: api/posts.js)
const crypto = require('crypto');
const meta = (() => {
// Yo'nalishlar ro'yxati. Yangi kasb qo'shish: tegishli items ichiga yozing, boshqa joyga tegmang.
const GROUPS = {
  smm: {
    title: 'SMM va marketing', kind: 'specialist',
    items: ['SMM-menejer', 'Marketolog', 'Targetolog', 'Kontent-menejer', 'Kopirayter', 'Ssenarist', 'Community-menejer', 'Influencer-menejer']
  },
  media: {
    title: 'Foto va video', kind: 'specialist',
    items: ['Mobilograf', 'Videograf', 'Fotograf', 'Montajchi', 'Dron-operator', 'Reels-maker']
  },
  design: {
    title: 'Dizayn', kind: 'specialist',
    items: ['Grafik dizayner', 'Motion-dizayner', 'UI/UX dizayner', 'Logo va brend-dizayner', '3D-dizayner', 'Illyustrator']
  },
  face: {
    title: 'Model va bloger', kind: 'face',
    items: ['Model', 'Blogger', 'UGC-kreator', 'Aktyor', 'Diktor', 'Boshlovchi (MC)', 'Brend elchisi']
  },
  art: {
    title: 'Rassomlar', kind: 'artist',
    items: ['Moybo‘yoq', 'Akril', 'Akvarel', 'Grafika', 'Portret', 'Raqamli san‘at', 'Kalligrafiya', 'Boshqa']
  }
};

const kindItems = kind => Object.values(GROUPS).filter(g => g.kind === kind).flatMap(g => g.items);

// Lentadagi e'lon kategoriyalari: barcha kasblar + rasm buyurtmasi
const FEED_CATS = [...kindItems('specialist'), ...GROUPS.face.items, 'Rassom (buyurtma)'];

// Tarif bo'yicha portfoliodagi ishlar soni
const WORKS_LIMIT = { free: 20, middle: 40, pro: 80 };

return { GROUPS, FEED_CATS, WORKS_LIMIT, kindItems };

})();
const RULES = require('./_rules'), NET = require('./_net');
const judgeText = (...t) => { const w = RULES.banned(...t); return w ? 'Bu matnni joylab bo‘lmaydi: ' + w + '. Matnni o‘zgartiring.' : ''; };
const peopleHandler = (() => {

const KINDS = ['specialist', 'face', 'artist'];
const SECTION = { specialist: 'portfolio', face: 'photo', artist: 'art' };
const PLAN_RANK = { pro: 4, middle: 2, free: 0 };
const MAX_FULL = 420 * 1024; // bayt
const MAX_THUMB = 120 * 1024;
const lastReport = new Map();
const memo = NET.memo, cache = { delete: k => NET.drop(k) };

// Telegram foydalanuvchisini tekshirish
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
  const r = await NET.dbFetch(url + '/rest/v1/' + path, { ...options, headers });
  if (!r.ok) throw new Error(r.status + ' ' + (await r.text()));
  const text = await r.text();
  return text ? JSON.parse(text) : [];
}

// Qatorlar sonini tez hisoblash (butun ro'yxatni yuklamasdan)
async function dbCount(path) {
  const url = process.env.SUPABASE_URL.trim().replace(/\/+$/, '').replace(/\/rest\/v1$/, '');
  const key = process.env.SUPABASE_KEY.trim();
  const headers = { apikey: key, Prefer: 'count=exact', 'Range-Unit': 'items', Range: '0-0' };
  if (key.startsWith('eyJ')) headers.Authorization = 'Bearer ' + key;
  const r = await NET.dbFetch(url + '/rest/v1/' + path, { headers });
  const m = /\/(\d+)$/.exec(r.headers.get('content-range') || '');
  if (!r.ok && r.status !== 206 || !m) throw new Error('count');
  return Number(m[1]);
}

const post = (data, prefer) => ({ method: 'POST', body: JSON.stringify(data), headers: prefer ? { Prefer: prefer } : {} });
const patch = data => ({ method: 'PATCH', body: JSON.stringify(data) });
const rpc = (name, data) => db('rpc/' + name, post(data));
const adminId = () => String(process.env.ADMIN_ID || '').trim();

async function notify(chat, text, kb) {
  try {
    await fetch('https://api.telegram.org/bot' + process.env.BOT_TOKEN.trim() + '/sendMessage', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ chat_id: chat, text, ...(kb && { reply_markup: { inline_keyboard: kb } }) })
    });
  } catch (e) { console.error(e); }
}

async function plans() {
  try {
    const rows = await memo('plans', 20000, () => db('subs?select=user_id,plan&expires_at=gt.' + new Date().toISOString()));
    return new Map(rows.map(r => [String(r.user_id), r.plan]));
  } catch (e) { return new Map(); }
}

const clean = (v, max) => String(v == null ? '' : v).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '').trim().slice(0, max + 1);
const avatarUrl = p => (p.avatar_id ? '/api/posts?r=people&img=' + p.avatar_id + '&s=t' : null);
const rt = p => (p.rating_n ? p.rating_sum / p.rating_n : 0);
const boosted = p => !!(p.boost_until && new Date(p.boost_until) > new Date());
const score = x => PLAN_RANK[x.plan] + (x.p.verified ? 1 : 0) + Math.min(2, (x.p.deals_done || 0) / 5) + (boosted(x.p) ? 3 : 0) + (rt(x.p) >= 4.5 ? 1 : 0) - (x.p.busy === 'away' ? 2 : 0);
const locked = p => p.hidden === true && p.approved === false;
const lc = v => String(v || '').toLowerCase().replace(/[‘’ʻʼ'`]/g, '');

// Base64 rasmni tekshiradi: faqat JPEG va kichik hajm
function checkImage(b64, max) {
  const s = String(b64 || '').replace(/^data:image\/jpeg;base64,/, '');
  if (!s || !/^[A-Za-z0-9+/]+=*$/.test(s)) return null;
  const buf = Buffer.from(s, 'base64');
  if (buf.length < 100 || buf.length > max) return null;
  if (!(buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff)) return null;
  return s;
}

async function saveImage(userId, full, thumb) {
  const f = checkImage(full, MAX_FULL);
  const t = checkImage(thumb, MAX_THUMB);
  if (!f || !t) return null;
  const [row] = await db('images', post({ user_id: userId, full: f, thumb: t }, 'return=representation'));
  return row.id;
}

return async (req, res) => {
  const q = req.query || {};
  const send = (code, data) => res.status(code).json(data);

  try {
    // Rasm berish: ochiq, brauzer 1 yil saqlaydi
    if (q.img) {
      const id = String(q.img);
      if (!/^\d+$/.test(id)) return send(400, { error: 'ID noto‘g‘ri' });
      const col = q.s === 't' ? 'thumb' : 'full';
      const [row] = await db('images?select=' + col + '&id=eq.' + id);
      if (!row) { res.setHeader('Cache-Control', 'no-store'); return send(404, { error: 'Rasm topilmadi' }); }
      res.setHeader('Content-Type', 'image/jpeg');
      res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
      return res.status(200).end(Buffer.from(row[col], 'base64'));
    }

    res.setHeader('Cache-Control', 'no-store');
  const user = getUser(req.headers['x-telegram-init-data']);
    const isAdmin = !!user && String(user.id) === adminId();

    if (req.method !== 'GET') { const clr = () => ['home', 'art', 'plans', ...KINDS.map(k => 'rows:' + k)].forEach(k => NET.drop(k, true)); clr(); if (res.once) res.once('finish', clr); }
    // ---------- O'QISH ----------
    if (req.method === 'GET') {
      if (q.meta) {
        res.setHeader('Cache-Control', 'public, s-maxage=600, stale-while-revalidate=86400');
        const ig = String(process.env.INSTAGRAM || 'synapseappuz').trim().replace(/^https?:\/\/(www\.)?instagram\.com\//i, '').replace(/^@/, '').replace(/[/?#].*$/, '');
        return send(200, { groups: meta.GROUPS, feedCats: meta.FEED_CATS, worksLimit: meta.WORKS_LIMIT, instagram: /^[A-Za-z0-9._]{2,30}$/.test(ig) ? ig : '' });
      }

      if (q.home) {
        if (q.fresh) cache.delete('home');
        else res.setHeader('Cache-Control', 'public, s-maxage=10, stale-while-revalidate=60');
      }
      if (q.home) return send(200, await memo('home', 15000, async () => {
        const [ps, ws, posts, nProfiles, nWorks, nPosts, nArtists] = await Promise.all([
          db('profiles?select=user_id,name,kind,specialties,verified,avatar_id&hidden=eq.false&approved=not.is.false&order=created_at.desc&limit=300'),
          db('works?select=id,user_id,section,title,price,image_id,status&order=created_at.desc&limit=300'),
          Promise.resolve([]),
          dbCount('profiles?select=user_id&hidden=eq.false&approved=not.is.false').catch(() => null),
          dbCount('works?select=id').catch(() => null),
          dbCount('posts?select=id').catch(() => null),
          dbCount('profiles?select=user_id&hidden=eq.false&approved=not.is.false&kind=eq.artist').catch(() => null)
        ]);
        const byId = new Map(ps.map(p => [String(p.user_id), p]));
        const planMap = await plans();
        const rank = p => PLAN_RANK[planMap.get(String(p.user_id)) || 'free'] + (p.verified ? 1 : 0);
        const newest = [...ps].sort((a, b) => rank(b) - rank(a)).slice(0, 10).map(p => ({
          id: p.user_id, name: p.name, kind: p.kind, spec: p.specialties[0], verified: p.verified, avatar: avatarUrl(p)
        }));
        const art = ws.filter(w => w.section === 'art' && w.status !== 'sold' && byId.has(String(w.user_id))).slice(0, 10)
          .map(w => ({ id: w.id, title: w.title, price: w.price, image_id: w.image_id, artist: byId.get(String(w.user_id)).name }));
        return {
          stats: {
            profiles: nProfiles == null ? ps.length : nProfiles, works: nWorks == null ? ws.length : nWorks,
            posts: nPosts == null ? 0 : nPosts, artists: nArtists == null ? ps.filter(p => p.kind === 'artist').length : nArtists
          },
          profiles: newest, art
        };
      }));

      if (q.me) {
        if (!user) return send(401, { error: 'Ilovani Telegram bot ichidan oching' });
        const [profile] = await db('profiles?select=*&user_id=eq.' + Number(user.id));
        const works = profile ? await db('works?select=*&user_id=eq.' + Number(user.id) + '&order=created_at.desc') : [];
        const plan = (await plans()).get(String(user.id)) || 'free';
        return send(200, {
          plan, limit: meta.WORKS_LIMIT[plan], username: user.username || '',
          profile: profile ? { ...profile, avatar: avatarUrl(profile) } : null,
          works: works.map(w => ({ ...w, image_id: w.image_id }))
        });
      }

      if (q.profile) {
        const id = String(q.profile);
        if (!/^\d+$/.test(id)) return send(400, { error: 'ID noto‘g‘ri' });
        const [p] = await db('profiles?select=*&user_id=eq.' + id);
        if (!p || ((p.hidden || p.approved === false) && !isAdmin && !(user && String(user.id) === id))) return send(404, { error: 'Profil topilmadi' });
        if (user && String(user.id) !== id) await db('profile_views?on_conflict=profile_id,viewer,day', { method: 'POST', headers: { Prefer: 'resolution=ignore-duplicates,return=minimal' }, body: JSON.stringify({ profile_id: Number(id), viewer: Number(user.id), day: new Date(Date.now() + 5 * 36e5).toISOString().slice(0, 10) }) }).catch(() => {});
        const works = await db('works?select=*&user_id=eq.' + id + '&order=created_at.desc');
        const plan = (await plans()).get(id) || 'free';
        return send(200, {
          profile: { ...p, avatar: avatarUrl(p), plan }, works,
          mine: !!user && String(user.id) === id, isAdmin
        });
      }

      if (q.art) {
        if (q.fresh) { cache.delete('plans'); cache.delete('art'); }
        else res.setHeader('Cache-Control', 'public, s-maxage=6, stale-while-revalidate=30');
        const [works, profs] = await memo('art', 8000, () => Promise.all([
          db('works?select=*&section=eq.art&order=created_at.desc&limit=300'),
          db('profiles?select=user_id,kind,name,username,city,verified,founder,specialties,avatar_id,created_at&hidden=eq.false&approved=not.is.false&order=created_at.desc&limit=1000')
        ]));
        // Galereya hammaga ochiq: mobilograf ham rasm chizishi mumkin. Rassom = turi rassom YOKI galereyada asari bor
        const byId = new Map(profs.map(p => [String(p.user_id), p]));
        const planMap = await plans();
        const s = lc(q.q), style = String(q.style || '');
        const items = works
          .filter(w => byId.has(String(w.user_id)))
          .map(w => {
            const p = byId.get(String(w.user_id));
            return {
              id: w.id, title: w.title, description: w.description, price: w.price, style: w.style, status: w.status, at: w.created_at,
              image_id: w.image_id, artist: { id: p.user_id, city: p.city, name: p.name, username: p.username, verified: p.verified, plan: planMap.get(String(p.user_id)) || 'free', avatar: avatarUrl(p) }
            };
          })
          .filter(w => (!style || w.style === style) && (!s || lc([w.title, w.description, w.style, w.artist.name].join(' ')).includes(s)))
          .sort((a, b) => (a.status === 'sold') - (b.status === 'sold') || PLAN_RANK[b.artist.plan] - PLAN_RANK[a.artist.plan]);
        const nOf = {}; works.forEach(w => { nOf[w.user_id] = (nOf[w.user_id] || 0) + 1; });
        const stOf = {}; works.forEach(w => { if (w.style) (stOf[w.user_id] = stOf[w.user_id] || new Set()).add(w.style); });
        const artists = profs.filter(a => a.kind === 'artist' || nOf[a.user_id]).map(a => ({ id: a.user_id, name: a.name, city: a.city, verified: a.verified, founder: !!a.founder, avatar: avatarUrl(a), styles: a.kind === 'artist' ? a.specialties || [] : [...(stOf[a.user_id] || [])], works: nOf[a.user_id] || 0 }))
          .sort((a, b) => (b.works > 0) - (a.works > 0) || b.works - a.works).slice(0, 30);
        return send(200, { items: items.slice(0, 120), artists, total: works.filter(w => byId.has(String(w.user_id))).length });
      }

      // Profillar ro'yxati (Ijrochilar / Model va bloger)
      const kind = KINDS.includes(q.kind) ? q.kind : 'specialist';
      if (q.fresh) { cache.delete('rows:' + kind); cache.delete('plans'); }
      else res.setHeader('Cache-Control', 'public, s-maxage=6, stale-while-revalidate=30');
      const [rows, planMap] = await Promise.all([
        memo('rows:' + kind, 8000, () => db('profiles?select=*&hidden=eq.false&approved=not.is.false&kind=eq.' + kind + '&order=created_at.desc&limit=500')),
        plans()
      ]);
      const s = lc(q.q), city = lc(q.city), spec = String(q.spec || '');
      const group = Object.hasOwn(meta.GROUPS, String(q.group)) ? meta.GROUPS[q.group] : null;
      const list = rows
        .filter(p => !group || p.specialties.some(x => group.items.includes(x)))
        .filter(p => !spec || p.specialties.includes(spec))
        .filter(p => !city || lc(p.city).includes(city))
        .filter(p => !s || lc([p.name, p.bio, p.city, p.username, p.specialties.join(' ')].join(' ')).includes(s))
        .filter(p => !q.top || rt(p) >= 4.5)
        .filter(p => !q.free || !p.busy || p.busy === 'free')
        .map(p => ({ p, plan: planMap.get(String(p.user_id)) || 'free' }))
        .sort((a, b) => q.sort === 'rating' ? rt(b.p) - rt(a.p) || (b.p.rating_n || 0) - (a.p.rating_n || 0)
          : q.sort === 'deals' ? (b.p.deals_done || 0) - (a.p.deals_done || 0)
          : q.sort === 'new' ? (a.p.created_at < b.p.created_at ? 1 : -1)
          : score(b) - score(a))
        .slice(0, 60);
      const ids = list.map(x => x.p.user_id);
      const works = ids.length ? await memo('pw:' + ids.join(','), 8000, () => db('works?select=id,user_id,image_id&user_id=in.(' + ids.join(',') + ')&order=created_at.desc&limit=600')) : [];
      return send(200, {
        items: list.map(({ p, plan }) => {
          const mine = works.filter(w => String(w.user_id) === String(p.user_id));
          return {
            id: p.user_id, kind: p.kind, name: p.name, username: p.username, city: p.city, specialties: p.specialties,
            bio: p.bio.length > 130 ? p.bio.slice(0, 130) + '…' : p.bio, experience: p.experience, price_from: p.price_from,
            params: p.params, verified: p.verified, plan, avatar: avatarUrl(p),
            worksCount: mine.length, previews: mine.slice(0, 3).map(w => w.image_id),
            rating: p.rating_n ? Math.round(rt(p) * 10) / 10 : null, reviews: p.rating_n || 0, done: p.deals_done || 0,
            busy: p.busy || null, founder: !!p.founder, fresh: p.approved === false, premium: !!p.tg_premium, pstatus: p.pstatus || null, socials: p.socials && typeof p.socials === 'object' ? { ig: p.socials.ig || undefined, tt: p.socials.tt || undefined, yt: p.socials.yt || undefined, tg: p.socials.tg || undefined } : null, boost: boosted(p), from: Array.isArray(p.packages) && p.packages.length ? Math.min(...p.packages.map(x => x.p)) : null, resp: p.resp_n >= 2 ? p.resp_avg : null, seen: p.last_seen || null
          };
        })
      });
    }

    // ---------- YOZISH ----------
    if (!user) return send(401, { error: 'Ilovani Telegram bot ichidan oching' });
    const b = req.body || {};
    const act = String(q.act || '');
    
    const uid = Number(user.id);

    if (act === 'profile') {
      if (!user.username || !/^[A-Za-z0-9_]{4,32}$/.test(user.username)) return send(400, { error: 'Telegram sozlamalarida username o‘rnating, keyin qayta urinib ko‘ring' });
      const kind = b.kind;
      if (!KINDS.includes(kind)) return send(400, { error: 'Profil turini tanlang' });
      const name = clean(b.name, 60), bio = clean(b.bio, 800), city = clean(b.city, 40);
      const experience = clean(b.experience, 60), price_from = clean(b.price_from, 60), links = clean(b.links, 300);
      const params = kind === 'face' ? clean(b.params, 120) : '';
      if (name.length < 2 || name.length > 60) return send(400, { error: 'Ism 2–60 belgi bo‘lsin' });
      if (bio.length < 10 || bio.length > 800) return send(400, { error: 'O‘zingiz haqingizda kamida 10 belgi yozing (ko‘pi bilan 800)' });
      if (city.length > 40 || experience.length > 60 || price_from.length > 60 || links.length > 300 || params.length > 120) return send(400, { error: 'Maydonlardan biri juda uzun' });
      const allowed = meta.kindItems(kind);
      const specs = [...new Set(Array.isArray(b.specialties) ? b.specialties : [])];
      if (!specs.length || specs.length > 4 || !specs.every(x => allowed.includes(x))) return send(400, { error: 'Yo‘nalishni 1–4 ta tanlang' });

      const [old] = await db('profiles?select=*&user_id=eq.' + uid);
      if (!old && b.agree !== true) return send(400, { error: 'Qoidalarga rozilik bildiring' });
      if (old && old.kind !== kind) {
        const own = await db('works?select=id&user_id=eq.' + uid + '&limit=1');
        if (own.length) return send(400, { error: 'Profil turini o‘zgartirish uchun avval ishlaringizni o‘chiring' });
      }

      let avatarId = old ? old.avatar_id : null;
      if (b.avatar) {
        const av = typeof b.avatar === 'string' ? { full: b.avatar, thumb: b.avatar } : b.avatar;
        const newId = await saveImage(uid, av && av.full, av && av.thumb);
        if (!newId) return send(400, { error: 'Rasm noto‘g‘ri yoki juda katta' });
        avatarId = newId;
        if (old && old.avatar_id) await db('images?id=eq.' + old.avatar_id, { method: 'DELETE' }).catch(() => {});
      }

      const unver = { on: false };
      const data = {
        kind, name, bio, city: city || null, specialties: specs, experience: experience || null, price_from: price_from || null,
        params: params || null, links: links || null, avatar_id: avatarId, hidden: b.hidden === true, updated_at: new Date().toISOString()
      };
      // Avatar sozlamasi (rasm orqasidagi avatar) va media-kit: kichik, tekshirilgan JSON
      const extra = {};
      if (b.avatar_cfg && typeof b.avatar_cfg === 'object') {
        const c = {};
        for (const k of ['skin', 'hair', 'hairc', 'eyes', 'mouth', 'beard', 'cloth', 'clothc', 'acc', 'bg', 'emo']) { const v = Math.floor(Number(b.avatar_cfg[k])); if (v >= 0 && v < 20) c[k] = v; }
        extra.avatar_cfg = c;
      }
      if (Array.isArray(b.mediakit)) {
        extra.mediakit = b.mediakit.slice(0, 6).map(x => ({
          p: ['instagram', 'telegram', 'youtube', 'tiktok', 'other'].includes(x && x.p) ? x.p : 'other',
          h: clean(x && x.h, 40), f: Math.max(0, Math.min(1e9, Math.floor(Number(x && x.f) || 0))),
          post: Math.max(0, Math.min(1e10, Math.floor(Number(x && x.post) || 0))), story: Math.max(0, Math.min(1e10, Math.floor(Number(x && x.story) || 0))), reels: Math.max(0, Math.min(1e10, Math.floor(Number(x && x.reels) || 0)))
        })).filter(x => x.h || x.f);
      }
      // Paket narxlar (Basic/Standard/Premium), video portfolio havolalari, bandlik holati
      if (Array.isArray(b.packages)) {
        extra.packages = b.packages.slice(0, 3).map((x, i) => ({
          n: ['basic', 'standard', 'premium'][i], t: clean(x && x.t, 60), inc: clean(x && x.inc, 240),
          p: Math.max(0, Math.min(1e9, Math.floor(Number(x && x.p) || 0))), d: Math.max(1, Math.min(90, Math.floor(Number(x && x.d) || 3))), r: Math.max(0, Math.min(5, Math.floor(Number(x && x.r) || 0)))
        })).filter(x => x.t && x.p >= 10000);
      }
      if (Array.isArray(b.videos)) {
        extra.videos = b.videos.slice(0, 8).map(x => ({ u: String((x && x.u) || '').trim().slice(0, 300), t: clean(x && x.t, 60) }))
          .filter(x => { try { const u = new URL(x.u); return u.protocol === 'https:' && /(^|\.)(instagram\.com|tiktok\.com|youtube\.com|youtu\.be|t\.me|vimeo\.com|drive\.google\.com|behance\.net|dribbble\.com|pinterest\.com)$/.test(u.hostname); } catch (e) { return false; } });
      }
      if (['free', 'busy', 'away'].includes(b.busy)) extra.busy = b.busy;
      // Yo'nalishga xos tafsilotlar (har bir kasbning o'z anketasi): kichik, tekshirilgan JSON
      if (b.details && typeof b.details === 'object' && !Array.isArray(b.details)) {
        const dt = {};
        for (const [k, v] of Object.entries(b.details).slice(0, 12)) {
          if (!/^[a-z]{2,12}$/.test(k)) continue;
          if (Array.isArray(v)) { const arr = [...new Set(v.map(x => clean(x, 40).slice(0, 40)).filter(Boolean))].slice(0, 8); if (arr.length) dt[k] = arr; }
          else { const t = clean(v, 120).slice(0, 120); if (t) dt[k] = t; }
        }
        extra.details = dt;
      }
      // Ijtimoiy tarmoqlar: brend bir bosishda ko'radi (faqat username, havola emas)
      if (b.socials && typeof b.socials === 'object') {
        const h = (v, re) => { let s = String(v || '').trim().replace(/^https?:\/\/(www\.|m\.)?(instagram\.com|tiktok\.com|youtube\.com|t\.me|telegram\.me)\//i, '').replace(/^@+/, '').replace(/[/?#].*$/, ''); return re.test(s) ? s : ''; };
        const so = { ig: h(b.socials.ig, /^[A-Za-z0-9._]{2,30}$/), tt: h(b.socials.tt, /^[A-Za-z0-9._]{2,30}$/), yt: h(b.socials.yt, /^[A-Za-z0-9._-]{3,40}$/), tg: h(b.socials.tg, /^[A-Za-z][A-Za-z0-9_]{4,31}$/) };
        Object.keys(so).forEach(k => { if (!so[k]) delete so[k]; });
        extra.socials = so;
      }
      // Telegram Premium: belgi Telegram'ning o'zi bergan ma'lumotdan (initData) olinadi, soxtalashtirib bo'lmaydi
      data.tg_premium = !!user.is_premium;
      const PST = ['fire', 'star', 'crown', 'rocket', 'diamond', 'camera', 'heart', 'bolt', 'sparkle', 'music'];
      if (PST.includes(b.pstatus) || b.pstatus === '') extra.pstatus = b.pstatus || null; // maxsus belgi hammaga ochiq
      if (Object.keys(extra).length) Object.assign(data, extra);
      // SQL hali ishga tushmagan bo'lsa (ustun yo'q), profil baribir saqlanadi
      const noCol = e => /details|avatar_cfg|mediakit|packages|videos|busy|founder|approved|socials|pstatus|tg_premium|column/i.test(String(e && e.message));
      const dropExtra = () => { Object.keys(extra).forEach(k => delete data[k]); delete data.founder; delete data.approved; delete data.tg_premium; };
      // Moderatsiya yaratishda ham, TAHRIRLASHDA ham bir xil ishlaydi
      const j = RULES.judge(data);
      if (!isAdmin && j.fix.length) return send(400, { error: j.fix[0] });
      data.approved = isAdmin || j.ok;
      // Admin yashirgan profil (hidden + approved=false): egasi saqlab ham, turini almashtirib ham ocholmaydi
      if (old && !isAdmin && locked(old)) { data.hidden = true; data.approved = false; }
      if (old && !isAdmin && RULES.identityChanged(old, data)) { data.verified = false; unver.on = true; }
      if (old) {
        await db('profiles?user_id=eq.' + uid, patch({ ...data, username: user.username })).catch(async e => {
          if (!noCol(e)) throw e; dropExtra(); await db('profiles?user_id=eq.' + uid, patch({ ...data, username: user.username }));
        });
        if (!isAdmin && !j.ok) await notify(adminId(), '🛑 TAHRIRDAN KEYIN YASHIRILDI (' + j.why.join(', ') + ')\n' + name + ' (@' + user.username + ')\n\n' + bio.slice(0, 300), [[{ text: '✅ Tasdiqlash', callback_data: 'ap:' + uid }, { text: '🙈 Yashirish', callback_data: 'rh:' + uid }]]);
        else if (!isAdmin && unver.on) await notify(adminId(), '✔ belgisi olindi: ' + old.name + ' → ' + name + ' (@' + user.username + ')');
      } else {
        const total = await dbCount('profiles?select=user_id').catch(() => 999999);
        if (total < 100) data.founder = true;
        await db('profiles', post({ ...data, user_id: uid, username: user.username })).catch(async e => {
          if (!noCol(e)) throw e; dropExtra(); await db('profiles', post({ ...data, user_id: uid, username: user.username }));
        });
        if (j.ok) await notify(adminId(), '✅ YANGI PROFIL (avtomatik ochildi)\n' + name + ' (@' + user.username + ')\n' + kind + ': ' + specs.join(', ') + '\n\n' + bio.slice(0, 300), [[{ text: '🙈 Yashirish', callback_data: 'rh:' + uid }]]).catch(() => {});
        else await notify(adminId(), 'YANGI PROFIL (tekshiring: ' + j.why.join(', ') + ')\n' + name + ' (@' + user.username + ')\n' + kind + ': ' + specs.join(', ') + '\n\n' + bio.slice(0, 300), [[{ text: '✅ Tasdiqlash', callback_data: 'ap:' + uid }, { text: '🙈 Yashirish', callback_data: 'rh:' + uid }]]);
        await DEALS().onProfileCreated(uid);
      }
      return send(200, { ok: true, review: !data.approved, why: data.approved ? [] : j.why.length ? j.why : ['profilni admin yashirgan'], tips: j.tips, unverified: unver.on });
    }
        if (act === 'work') {
      const [p] = await db('profiles?select=*&user_id=eq.' + uid);
      if (!p) return send(400, { error: 'Avval profil yarating' });
      const section = b.art === true ? 'art' : SECTION[p.kind];
      const title = clean(b.title, 80), description = clean(b.description, 500);
      const price = section === 'art' ? clean(b.price, 40) : '';
      const style = section === 'art' ? clean(b.style, 40) : '';
      if (!title || title.length > 80) return send(400, { error: 'Nomi 1–80 belgi bo‘lsin' });
      if (description.length > 500 || price.length > 40) return send(400, { error: 'Matn juda uzun' });
      { const bad = !isAdmin && judgeText(title, description, price); if (bad) return send(400, { error: bad }); }
      if (section === 'art' && !meta.GROUPS.art.items.includes(style)) return send(400, { error: 'Rasm turini tanlang' });

      const plan = (await plans()).get(String(uid)) || 'free';
      const limit = meta.WORKS_LIMIT[plan];
      const mine = await db('works?select=id,created_at&user_id=eq.' + uid);
      if (mine.length >= limit) return send(429, { error: 'Ishlar limiti tugadi (' + limit + ' ta). Tariflar bo‘limiga qarang' });
      const since = Date.now() - 3600000;
      if (!isAdmin && mine.filter(w => new Date(w.created_at).getTime() > since).length >= 10) return send(429, { error: 'Bir soatda 10 tagacha ish qo‘shish mumkin' });

      const imageId = await saveImage(uid, b.image && b.image.full, b.image && b.image.thumb);
      if (!imageId) return send(400, { error: 'Rasm noto‘g‘ri yoki juda katta' });
      try {
        await db('works', post({ user_id: uid, section, title, description: description || null, price: price || null, style: style || null, image_id: imageId }));
      } catch (e) {
        await db('images?id=eq.' + imageId, { method: 'DELETE' }).catch(() => {});
        throw e;
      }
      if (!isAdmin) await notify(adminId(), 'YANGI ISH\n' + p.name + ' (@' + p.username + ')\n' + title + (price ? ' · ' + price : ''));
      return send(201, { ok: true });
    }

    // O'z profilini yashirinlikdan chiqarish: qoidadan o'tsa darrov ochiladi
    if (act === 'show') {
      const [p] = await db('profiles?select=*&user_id=eq.' + uid); if (!p) return send(400, { error: 'Avval profil yarating' });
      const j = RULES.judge(p), ok = isAdmin || j.ok;
      if (!isAdmin && locked(p)) {
        if (Date.now() - (lastReport.get('s' + uid) || 0) > 6 * 36e5) { lastReport.set('s' + uid, Date.now()); await notify(adminId(), '🙋 Yashirilgan profil egasi qayta ko‘rib chiqishni so‘rayapti\n' + p.name + ' (@' + p.username + ')\n\n' + String(p.bio || '').slice(0, 300), [[{ text: '✅ Ochish', callback_data: 'ap:' + uid }, { text: '🙈 Yashirin qolsin', callback_data: 'rh:' + uid }]]); }
        return send(200, { ok: true, open: false, why: ['profilni admin yashirgan'] });
      }
      await db('profiles?user_id=eq.' + uid, patch({ hidden: false, approved: ok }));
      ['home', 'art', 'rows:' + p.kind].forEach(k => cache.delete(k));
      return send(200, { ok: true, open: ok, why: ok ? [] : j.why });
    }

    // Portfoliodagi rasmni galereyaga o'tkazish (rasm qayta yuklanmaydi)
    if (act === 'toart') {
      const title = clean(b.title, 80), description = clean(b.description, 500), price = clean(b.price, 40), style = clean(b.style, 40);
      if (!/^\d+$/.test(String(b.id)) || !title) return send(400, { error: 'Asar nomini yozing' });
      if (!meta.GROUPS.art.items.includes(style)) return send(400, { error: 'Rasm turini tanlang' });
      { const bad = !isAdmin && judgeText(title, description, price); if (bad) return send(400, { error: bad }); }
      const r = await db('works?id=eq.' + Number(b.id) + '&user_id=eq.' + uid, { ...patch({ section: 'art', title, description: description || null, price: price || null, style, status: 'active' }), headers: { Prefer: 'return=representation' } });
      return Array.isArray(r) && r.length ? send(200, { ok: true }) : send(404, { error: 'Topilmadi' });
    }

    if (act === 'workstatus') {
      if (!/^\d+$/.test(String(b.id)) || !['active', 'sold'].includes(b.status)) return send(400, { error: 'Noto‘g‘ri so‘rov' });
      await db('works?id=eq.' + Number(b.id) + '&user_id=eq.' + uid, patch({ status: b.status }));
      return send(200, { ok: true });
    }

    if (act === 'delwork') {
      const ok = await rpc('remove_work', { p_id: Number(b.id), p_user: uid, p_admin: isAdmin });
      return ok === true ? send(200, { ok: true }) : send(403, { error: 'Faqat o‘z ishingizni o‘chira olasiz' });
    }

    if (act === 'delprofile') {
      const target = isAdmin && b.userId ? Number(b.userId) : uid;
      await rpc('remove_profile', { p_user: target });
      return send(200, { ok: true });
    }

    if (act === 'verify') {
      if (!isAdmin) return send(403, { error: 'Ruxsat yo‘q' });
      await db('profiles?user_id=eq.' + Number(b.userId), patch({ verified: b.on === true }));
      return send(200, { ok: true });
    }

    if (act === 'report') {
      if (Date.now() - (lastReport.get(uid) || 0) < 60000) return send(429, { error: '1 daqiqadan keyin urinib ko‘ring' });
      const type = b.type === 'work' ? 'work' : 'profile';
      const id = Number(b.id);
      let line;
      if (type === 'work') {
        const [w] = await db('works?select=*&id=eq.' + id);
        if (!w) return send(404, { error: 'Topilmadi' });
        const [o] = await db('profiles?select=name,username&user_id=eq.' + w.user_id);
        line = 'Ish #' + w.id + ': ' + w.title + '\nEgasi: ' + (o ? o.name + ' @' + o.username : w.user_id);
      } else {
        const [p] = await db('profiles?select=*&user_id=eq.' + id);
        if (!p) return send(404, { error: 'Topilmadi' });
        line = 'Profil: ' + p.name + ' @' + p.username + ' (ID ' + p.user_id + ')';
      }
      lastReport.set(uid, Date.now());
      const kb = type === 'work'
        ? [[{ text: '🗑 Ishni o‘chirish', callback_data: 'rw:' + id }, { text: '✅ Qoldirish', callback_data: 'ok' }]]
        : [[{ text: '🙈 Profilni yashirish', callback_data: 'rh:' + id }, { text: '✅ Qoldirish', callback_data: 'ok' }]];
      await notify(adminId(), '⚠️ SHIKOYAT\n' + line + '\nShikoyatchi: ' + (user.username ? '@' + user.username : uid) + '\n\nQaror qabul qiling 👇', kb);
      return send(200, { ok: true });
    }

    return send(403, { error: 'Ruxsat yo‘q' });
  } catch (e) {
    console.error(e);
    // Jadval yo'q bo'lsa — aniq aytamiz, "aloqa yo'q" deb yashirmaymiz
    const m = String(e && e.message || '');
    const tb = (m.match(/relation "(?:public\.)?([a-z_]+)" does not exist/) || m.match(/table '?(?:public\.)?([a-z_]+)'? in the schema cache/i) || [])[1];
    if (tb || /PGRST205|42P01/.test(m)) return send(500, { error: 'Bazada «' + (tb || 'kerakli') + '» jadvali yo‘q. Supabase → SQL Editor’da sql/HAMMASI.sql faylini ishga tushiring.' });
    if (/42501|row-level security/i.test(m)) return send(500, { error: 'Bazada ruxsat yo‘q (GRANT). Supabase → SQL Editor’da sql/RUXSAT.sql faylini ishga tushiring.' });
    if (/column .* does not exist|PGRST204/.test(m)) return send(500, { error: 'Bazada ustun yetishmayapti. Supabase’da sql/HAMMASI.sql faylini ishga tushiring.' });
    await DEALS().reportError('Server xatosi', (req.method + ' ' + Object.keys(req.query || {}).slice(0, 4).join(',')) + '\n' + m.slice(0, 600)).catch(() => {});
    return send(500, { error: 'Baza bilan aloqa yo‘q' });
  }
};

})();

const POST_TYPES = ['Brend', 'Ijrochi']; // Brend = kerak, Ijrochi = xizmat taklif qiladi

// NARXLAR VA LIMITLAR: shu yerdan o'zgartirasiz
const PRODUCTS = {
  vip: { name: 'Uchqun — VIP e’lon', stars: 15, uzs: 4000 },
  middle: { name: 'Parvoz (30 kun)', stars: 49, uzs: 12000 },
  pro: { name: 'Cho‘qqi (30 kun)', stars: 99, uzs: 25000 },
  scen: { name: 'Professional senariylar to‘plami', stars: 225, uzs: 55000 }
};
let AI = null; // Xalilboy (birinchi so'rovda yuklanadi)
const SCN = require('./_scenarios'); // 1000 ta senariy faqat serverda
// Senariylar sotuvi: false — bo'lim faqat admin (siz) uchun ochiq. Sotuvni yoqish uchun true qiling.
const SCEN_SALE = true;

// Senariylar bo'limiga kirish (Supabase: scen_access jadvali)
const SCEN_C = new Map(); // ko'p foydalanuvchida bazaga har safar bormaslik uchun
async function hasScen(userId) {
  const k = String(userId), c = SCEN_C.get(k);
  if (c && Date.now() - c.t < (c.v ? 6e5 : 3e4)) return c.v;
  let v = false;
  try { v = (await db('scen_access?select=user_id&user_id=eq.' + Number(userId))).length > 0; } catch (e) { return false; }
  if (SCEN_C.size > 5000) SCEN_C.clear();
  SCEN_C.set(k, { t: Date.now(), v }); return v;
}
async function grantScen(userId, charge, method) {
  SCEN_C.delete(String(userId));
  await db('scen_access', { method: 'POST', headers: { Prefer: 'resolution=ignore-duplicates' }, body: JSON.stringify({ user_id: Number(userId), charge_id: charge || null, method }) });
}
const LIMITS = { free: 15, middle: 40, pro: 100 }; // 24 soatda e'lon soni — bozor boshida e'lon cheklanmaydi, faqat spamdan himoya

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
  const r = await NET.dbFetch(url + '/rest/v1/' + path, { ...options, headers });
  if (!r.ok) throw new Error(r.status + ' ' + (await r.text()));
  const text = await r.text();
  return text ? JSON.parse(text) : [];
}

// Yozuvlar sonini hisoblash (asosiy qism uchun; peopleHandler ichidagisi bu yerdan ko'rinmaydi)
async function dbCount(path) {
  const url = process.env.SUPABASE_URL.trim().replace(/\/+$/, '').replace(/\/rest\/v1$/, '');
  const key = process.env.SUPABASE_KEY.trim();
  const headers = { apikey: key, Prefer: 'count=exact', 'Range-Unit': 'items', Range: '0-0' };
  if (key.startsWith('eyJ')) headers.Authorization = 'Bearer ' + key;
  const r = await NET.dbFetch(url + '/rest/v1/' + path, { headers });
  const m = /\/(\d+)$/.exec(r.headers.get('content-range') || '');
  if (!r.ok && r.status !== 206 || !m) throw new Error('count');
  return Number(m[1]);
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
const notify = (chat, text, kb) => tg('sendMessage', { chat_id: chat, text, ...(kb && { reply_markup: { inline_keyboard: kb } }) }).catch(e => console.error(e));

// Karta to'lovini tasdiqlash yoki rad etish (ilovadan ham, bot tugmasidan ham)
async function decidePayment(id, ok) {
  // Atomik "egallash": ikki marta bosilsa ham (bot + ilova) faqat bittasi o'tadi
  const [p] = await db('payments?method=eq.card&status=eq.pending&id=eq.' + Number(id), { method: 'PATCH', headers: { Prefer: 'return=representation' }, body: JSON.stringify({ status: 'processing' }) });
  if (!p) return null;
  try {
    if (ok && p.product === 'scen') { await grantScen(p.user_id, null, 'card'); await db('payments?id=eq.' + p.id, patch({ status: 'paid' })); }
    else if (ok) { await db('payments?id=eq.' + p.id, patch({ status: 'pending' })); await rpc('apply_payment', { p_id: p.id }); }
    else await db('payments?id=eq.' + p.id, patch({ status: 'rejected' }));
  } catch (e) { await db('payments?id=eq.' + p.id + '&status=eq.processing', patch({ status: 'pending' })).catch(() => {}); throw e; }
  await notify(p.user_id, ok ? 'To‘lov tasdiqlandi ✅ ' + PRODUCTS[p.product].name + ' yoqildi.' : 'To‘lov tasdiqlanmadi. Yordam: /paysupport');
  return p;
}

// Admin xabaridagi tugmalar bosilganda
// ===== BOT FOYDALANUVCHILARI VA YANGILIKLAR =====
const sleep = ms => new Promise(r => setTimeout(r, ms));
const knownBotUsers = new Map(); // user_id -> oxirgi saqlangan vaqt (bazaga kamroq yozish uchun)
async function remember(m) {
  const id = String(m.from.id), last = knownBotUsers.get(id) || 0;
  if (Date.now() - last < 6 * 3600 * 1000) return;
  if (knownBotUsers.size > 20000) knownBotUsers.clear();
  knownBotUsers.set(id, Date.now());
  try {
    await db('bot_users?on_conflict=user_id', { method: 'POST', headers: { Prefer: 'resolution=merge-duplicates,return=minimal' }, body: JSON.stringify({ user_id: m.from.id, chat_id: m.chat.id, username: m.from.username || null, active: true }) });
  } catch (e) { knownBotUsers.delete(id); console.error('bot_users:', e.message); }
}
async function sendNews(u, msg) {
  const send = () => tg('sendMessage', { chat_id: u.chat_id, text: msg });
  try { await send(); return true; } catch (e) {
    const wait = /retry after (\d+)/i.exec(e.message);
    if (wait) { await sleep(Number(wait[1]) * 1000); try { await send(); return true; } catch (e2) { return false; } }
    if (/blocked|deactivated|chat not found|kicked/i.test(e.message)) await db('bot_users?user_id=eq.' + u.user_id, { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ active: false }) }).catch(() => {});
    return false;
  }
}
// Yangilikni hammaga yuboradi. Bir so'rovda ~42 soniya ishlaydi; vaqt tugasa 'partial' bo'lib qoladi
// va admin tugmani yana bosganda kerakli joyidan davom etadi (dublikat yuborilmaydi).
async function broadcastNews(id) {
  const started = Date.now();
  const claimed = await db('news?id=eq.' + id + '&status=in.(draft,partial)', { method: 'PATCH', headers: { Prefer: 'return=representation' }, body: JSON.stringify({ status: 'sending' }) });
  if (!claimed.length) {
    const [cur] = await db('news?id=eq.' + id + '&select=status');
    return !cur ? '❓ Yangilik topilmadi' : cur.status === 'done' ? '✅ Allaqachon hammaga yuborilgan' : 'ℹ️ Yuborish hozir davom etmoqda';
  }
  const row = claimed[0], msg = '📣 SYNAPSE yangiligi\n\n' + row.text;
  let last = Number(row.last_user_id || 0), sent = row.sent || 0, failed = row.failed || 0, complete = true;
  for (;;) {
    if (Date.now() - started > 42000) { complete = false; break; }
    const users = await db('bot_users?select=user_id,chat_id&active=eq.true&user_id=gt.' + last + '&order=user_id.asc&limit=250');
    if (!users.length) break;
    for (let i = 0; i < users.length; i += 25) {
      const res = await Promise.all(users.slice(i, i + 25).map(u => sendNews(u, msg)));
      sent += res.filter(Boolean).length; failed += res.filter(x => !x).length;
      await sleep(1000); // Telegram: soniyada ~30 ta xabar chegarasi
    }
    last = Number(users[users.length - 1].user_id);
    await db('news?id=eq.' + id, { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ sent, failed, last_user_id: last }) }).catch(() => {});
  }
  await db('news?id=eq.' + id, { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ status: complete ? 'done' : 'partial', sent, failed, last_user_id: last }) });
  return (complete ? '✅ Yuborildi' : '⏸ Vaqt tugadi — davom ettirish uchun tugmani yana bosing') + ': ' + sent + ' ta yetdi, ' + failed + ' ta yetmadi';
}


// ===== Soha yangiliklari: SMM, media, brend, kreator iqtisodiyoti =====
let TOPS_C = null, NEWS_C = null, QUOTES_C = null;
const FEEDS = [
  { url: 'https://www.spot.uz/oz/rss/', src: 'Spot.uz' },
  { url: 'https://kun.uz/news/rss', src: 'Kun.uz', cat: /fan-texnologiya|texnologiya/i }
];
// O'zbekcha kalit so'zlar (lotin, yangi alifbo ö/ğ/ş/ç ham)
const NEWS_KW = /reklam|marketing|bloger|brend|kontent|media|influenser|instagram|youtube|tiktok|telegram|ijtimoiy tarmo|sun.?iy intellekt|chatgpt|openai|dizayn|video|kino|fotograf|startap|ilova|smartfon|jurnalist|ijodkor|kreator|podkast|striming|google|apple|samsung|neyrotarmoq/i;
// Qisqartmalar faqat KATTA harfda va atrofida harf bo'lmasa (ö/ş/ç ichidagi "si" ni ushlamasin)
const NEWS_ABBR = /(^|[^\p{L}])(SI|AI|IT|Meta)(?=[^\p{L}]|$)/u;
const NEWS_BAN = /prezident|mirziyoyev|hokim|vazir|sud\b|harbiy|urush|jinoyat|halok|zarba/i;
const unesc = s => String(s || '').replace(/<!\[CDATA\[|\]\]>/g, '').replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' ').replace(/&laquo;|&raquo;/g, '"').replace(/&mdash;/g, '—').replace(/&ndash;/g, '–').replace(/&rsquo;|&lsquo;/g, '’').replace(/&quot;/g, '"').replace(/&#0?39;/g, "'").replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/\s+/g, ' ').trim();
async function readFeed(f) {
  const ctl = new AbortController(), tm = setTimeout(() => ctl.abort(), 5000);
  try {
    const r = await fetch(f.url, { signal: ctl.signal, headers: { 'User-Agent': 'SynapseBot/1.0 (+https://t.me/synapse_uz_bot)' } });
    if (!r.ok) return [];
    const xml = await r.text();
    return (xml.match(/<item[\s>][\s\S]*?<\/item>/g) || []).slice(0, 40).map(it => {
      const g = tag => { const m = it.match(new RegExp('<' + tag + '[^>]*>([\\s\\S]*?)</' + tag + '>')); return m ? unesc(m[1]) : ''; };
      const link = g('link') || g('guid');
      const enc = (it.match(/<enclosure[^>]+url="(https:[^"]+)"/) || it.match(/<media:(?:content|thumbnail)[^>]+url="(https:[^"]+)"/) || [])[1] || '';
      return { title: g('title').slice(0, 200), link: /^https:\/\//.test(link) ? link : '', date: new Date(g('pubDate') || Date.now()).toISOString(), src: f.src, c: g('category'), img: enc };
    }).filter(x => x.title && x.link && !NEWS_BAN.test(x.title) && (NEWS_KW.test(x.title) || NEWS_ABBR.test(x.title) || (f.cat && f.cat.test(x.c)))).map(({ c, ...x }) => x);
  } catch (e) { return []; } finally { clearTimeout(tm); }
}
// Rasmi yo'q xabar uchun maqola sahifasidagi og:image olinadi (3 soniya chegarasi)
async function ogImage(url) {
  const ctl = new AbortController(), tm = setTimeout(() => ctl.abort(), 3000);
  try {
    const r = await fetch(url, { signal: ctl.signal, headers: { 'User-Agent': 'SynapseBot/1.0 (+https://t.me/synapse_uz_bot)' } });
    if (!r.ok) return '';
    const h = (await r.text()).slice(0, 60000);
    const m = h.match(/<meta[^>]+property=["']og:image["'][^>]+content=["'](https:[^"']+)["']/i) || h.match(/<meta[^>]+content=["'](https:[^"']+)["'][^>]+property=["']og:image["']/i);
    return m ? m[1].replace(/&amp;/g, '&') : '';
  } catch (e) { return ''; } finally { clearTimeout(tm); }
}
const newsKey = link => crypto.createHash('sha1').update(String(link)).digest('hex').slice(0, 16);
async function industryNews() {
  if (NEWS_C && Date.now() - NEWS_C.t < 18e5 && NEWS_C.v.length) return NEWS_C.v;
  const all = (await Promise.all(FEEDS.map(readFeed))).flat().sort((a, b) => b.date.localeCompare(a.date)).slice(0, 24);
  const old = new Map(((NEWS_C && NEWS_C.v) || []).map(x => [x.link, x.img]));
  await Promise.all(all.map(async (x, i) => { x.key = newsKey(x.link); if (!x.img) x.img = old.get(x.link) || (i < 14 ? await ogImage(x.link) : ''); }));
  if (all.length || !NEWS_C) NEWS_C = { t: Date.now(), v: all };
  return NEWS_C.v;
}

// ===== Reklama birjasi: brend kampaniyasi ↔ bloger arizasi =====
let CAMPS_C = null;
const CAMP_PLAT = ['instagram', 'telegram', 'youtube', 'tiktok'];
const CAMP_FMT = ['reels', 'stories', 'post', 'video', 'integratsiya', 'ugc'];
const somFmt = n => Number(n || 0).toLocaleString('ru-RU').replace(/\u00a0/g, ' ') + ' so‘m';
async function onCampButton(q, answer) {
  const [kind, id] = String(q.data).split(':');
  const [a] = await db('campaign_apps?select=*&id=eq.' + Number(id)).catch(() => []);
  if (!a) return answer('Ariza topilmadi');
  const [c] = await db('campaigns?select=*&id=eq.' + Number(a.campaign_id)).catch(() => []);
  if (!c || String(c.user_id) !== String(q.from.id)) return answer('Ruxsat yo‘q');
  if (a.status !== 'new') return answer('Bu ariza allaqachon ko‘rib chiqilgan');
  const ok = kind === 'aa';
  const [upd] = await db('campaign_apps?id=eq.' + a.id + '&status=eq.new', { method: 'PATCH', headers: { Prefer: 'return=representation' }, body: JSON.stringify({ status: ok ? 'accepted' : 'rejected' }) });
  if (!upd) return answer('Bu ariza allaqachon ko‘rib chiqilgan');
  await tg('sendMessage', { chat_id: Number(a.user_id), text: ok
    ? '🎉 Arizangiz qabul qilindi!\n«' + c.title + '» — ' + (c.brand || 'brend') + '\nBrend bilan bog‘laning: ' + (c.username ? '@' + c.username : 'bot orqali') + '\nKelishilgan narx: ' + somFmt(a.price)
    : '«' + c.title + '» kampaniyasi bo‘yicha arizangiz bu safar tanlanmadi. Boshqa kampaniyalarni ko‘rib chiqing — omad!' }).catch(() => {});
  await answer(ok ? '✅ Qabul qilindi, blogerga xabar ketdi' : '❌ Rad etildi');
  await tg('editMessageReplyMarkup', { chat_id: q.message.chat.id, message_id: q.message.message_id, reply_markup: { inline_keyboard: [[{ text: ok ? '✅ Qabul qilingan' + (a.username ? ' — @' + a.username : '') : '❌ Rad etilgan', callback_data: 'noop' }]] } }).catch(() => {});
}
const ORDER_RL = new Map();
const MENU_PRICES = { 'Ertalabki kombo': 13000, 'Do‘stlar kombosi': 34000, 'Choy kombo': 10000, 'Americano': 10000, 'Cappuccino': 15000, 'Latte': 15000, '3in1': 8000, 'Green tea': 5000, 'Black tea': 5000, 'Lemon tea': 8000, 'Water 0,5': 4000, 'Snickers': 10000, 'Bounty': 10000, 'Pankie': 5000, 'Krember croissant': 5000, 'Bruni': 4000 };
async function onAdminButton(q) {
  const answer = text => tg('answerCallbackQuery', { callback_query_id: q.id, text, show_alert: false }).catch(() => {});
  if (/^a[ar]:/.test(String(q.data || ''))) return onCampButton(q, answer);
  if (String(q.from.id) !== adminId()) return answer('Ruxsat yo‘q');
  const [kind, id] = String(q.data || '').split(':');
  let result = '';
  try {
    if (kind === 'ka' || kind === 'kr' || kind === 'kd') {
      const msg = { ka: '✅ Buyurtmangiz qabul qilindi, tayyorlanmoqda ☕', kd: '🔔 Buyurtmangiz tayyor! Olib ketishingiz mumkin.', kr: '❌ Kechirasiz, buyurtmangizni hozir bajara olmaymiz.' }[kind];
      await tg('sendMessage', { chat_id: Number(id), text: msg }).catch(() => {});
      const oid = Number(String(q.data).split(':')[2]);
      if (oid) await db('orders?id=eq.' + oid, patch({ status: { ka: 'accepted', kd: 'ready', kr: 'rejected' }[kind] })).catch(() => {});
      result = { ka: '✅ Qabul qilindi', kd: '🔔 Tayyor deb xabar berildi', kr: '❌ Rad etildi' }[kind];
      if (kind === 'ka') { await answer(result); await tg('editMessageReplyMarkup', { chat_id: q.message.chat.id, message_id: q.message.message_id, reply_markup: { inline_keyboard: [[{ text: '🔔 Tayyor', callback_data: 'kd:' + String(q.data).split(':').slice(1).join(':') }]] } }).catch(() => {}); return; }
    } else if (kind === 'nx') {
      await db('news?id=eq.' + Number(id) + '&status=eq.draft', { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ status: 'cancelled' }) });
      result = '❌ Bekor qilindi';
    } else if (kind === 'nw') {
      await answer('📣 Yuborish boshlandi...');
      result = await broadcastNews(Number(id));
    } else if (kind === 'pok' || kind === 'pno') {
      const p = await decidePayment(id, kind === 'pok');
      result = !p ? 'ℹ️ Bu to‘lov allaqachon ko‘rib chiqilgan' : kind === 'pok' ? '✅ TASDIQLANDI — xizmat yoqildi' : '❌ RAD ETILDI';
    } else if (kind === 'rp') {
      const gone = await db('posts?id=eq.' + Number(id), { method: 'DELETE', headers: { Prefer: 'return=representation' } });
      result = gone.length ? '🗑 E’lon o‘chirildi' : 'ℹ️ E’lon allaqachon yo‘q';
    } else if (kind === 'rw') {
      const gone = await db('works?id=eq.' + Number(id), { method: 'DELETE', headers: { Prefer: 'return=representation' } });
      result = gone.length ? '🗑 Ish o‘chirildi' : 'ℹ️ Ish allaqachon yo‘q';
    } else if (kind === 'rh') {
      await db('profiles?user_id=eq.' + Number(id), patch({ hidden: true, approved: false }));
      result = '🙈 Profil yashirildi';
    } else if (kind === 'ap') {
      await db('profiles?user_id=eq.' + Number(id), patch({ approved: true, hidden: false }));
      result = '✅ Profil tasdiqlandi';
    } else if (kind === 'iv' || kind === 'ix') {
      result = await DEALS().igButton(kind, id) || 'Noma’lum amal';
    } else if (kind === 'dg') {
      await answer('▶️ Davom etmoqda...'); result = await DEALS().digest();
    } else if (['dp', 'dn', 'dw', 'dc', 'po'].includes(kind)) {
      result = await DEALS().adminButton(kind, id) || 'Noma’lum amal';
    } else if (kind === 'ok') {
      result = '✅ Ko‘rib chiqildi — o‘zgarish qilinmadi';
    } else return answer('Noma’lum amal');
  } catch (e) { console.error(e); return answer('Xatolik: ' + String(e.message).slice(0, 150)); }
  await answer(result);
  if (q.message) await tg('editMessageText', { chat_id: q.message.chat.id, message_id: q.message.message_id, text: q.message.text + '\n\n' + result }).catch(() => {});
}

let DEALS_M = null;
const DEALS = () => DEALS_M || (DEALS_M = require('./_deals.js')({ db, tg, adminId, appUrl, dbCount, groups: meta.GROUPS, judge: RULES.judge, rules: RULES, setHook }));
const hookSecret = () => crypto.createHmac('sha256', process.env.BOT_TOKEN.trim()).update('webhook').digest('hex');

// ===== TIZIM HOLATI (faqat admin): bot, webhook, jadvallar =====
const TABLES = ['posts', 'profiles', 'works', 'images', 'payments', 'subs', 'scen_access', 'bot_users', 'news', 'quotes', 'quote_likes', 'orders', 'campaigns', 'campaign_apps', 'news_likes', 'news_comments', 'chats', 'messages', 'deals', 'reviews', 'reports', 'saved_searches', 'referrals', 'profile_views', 'notif_prefs', 'digest_runs', 'click_tx', 'app_opens', 'rate_limits', 'proposals', 'chat_images'];
const setHook = () => tg('setWebhook', { url: appUrl() + '/api/posts?hook=1', secret_token: hookSecret(), allowed_updates: ['message', 'pre_checkout_query', 'callback_query'] });
async function health(rehook) {
  const out = { versiya: '1.0', pul: RULES.PAID ? 'yoqilgan' : 'o‘chiq (1.0 bepul)' };
  try {
    out.bot = '@' + (await tg('getMe', {})).username;
    if (rehook) { await setHook(); out.webhook_qayta_ulandi = 'ha'; }
    const w = await tg('getWebhookInfo', {});
    out.webhook = w.url || 'YO‘Q'; out.kutilayotgan = w.pending_update_count || 0; out.oxirgi_xato = w.last_error_message || 'yo‘q';
  } catch (e) { out.bot_xato = e.message; }
  const st = await Promise.all(TABLES.map(t => db(t + '?select=*&limit=1').then(() => '', e => /42P01|PGRST205|does not exist|schema cache/.test(e.message) ? 'YO‘Q' : 'xato')));
  out.jadvallar = TABLES.length - st.filter(Boolean).length + '/' + TABLES.length;
  const bad = TABLES.filter((t, i) => st[i]); if (bad.length) out.yetishmaydi = bad.join(', ');
  try {
    const [ws, ps] = await Promise.all([db('works?select=user_id&section=eq.art&limit=1000'), db('profiles?select=user_id,name,hidden,approved&limit=1000')]), by = new Map(ps.map(p => [String(p.user_id), p])), off = {};
    ws.forEach(w => { const p = by.get(String(w.user_id)), why = !p ? 'profili yo‘q' : p.hidden ? p.name + ' — profil yashirin' : p.approved === false ? p.name + ' — tekshiruvda' : ''; if (why) off[why] = (off[why] || 0) + 1; });
    out.asarlar = ws.length; if (Object.keys(off).length) out.korinmayotgan_asarlar = Object.entries(off).map(([k, n]) => n + ' ta: ' + k).join('; ');
  } catch (e) { out.asarlar = 'xato'; }
  out.maxfiy_arxiv = process.env.ARCHIVE_CHAT_ID ? 'alohida kanal' : 'o‘chiq';
  out.cron_kaliti = process.env.CRON_SECRET ? 'bor' : 'yo‘q (kuniga 1 marta cheklangan)';
  return out;
}

async function activeSub(userId) {
  const [s] = await db('subs?select=*&user_id=eq.' + Number(userId) + '&expires_at=gt.' + new Date().toISOString());
  return s || null;
}

// Sotib olish mumkinligini tekshiradi, xato bo'lsa matn qaytaradi
async function cannotBuy(userId, product, postId) {
  if (!PRODUCTS[product]) return 'Bunday tarif yo‘q';
  if (!RULES.PAID) return 'SYNAPSE 1.0 to‘liq bepul — hech narsa uchun to‘lash shart emas';
  if (product === 'vip') {
    const [p] = await db('posts?select=*&id=eq.' + Number(postId) + '&user_id=eq.' + Number(userId));
    if (!p) return 'E’lon topilmadi';
    if (p.vip) return 'Bu e’lon allaqachon VIP';
  } else if (product === 'scen') {
    if (!SCEN_SALE) return 'Senariylar bo‘limi tez kunda ochiladi';
    if (await hasScen(userId)) return 'Senariylar sizda allaqachon ochiq';
  } else if (product === 'middle') {
    const s = await activeSub(userId);
    if (s && s.plan === 'pro') return 'Sizda Cho‘qqi faol';
  }
  return null;
}

const appUrl = () => String(process.env.APP_URL || 'https://synapse-app-fp1y.vercel.app').trim().replace(/\/+$/, '');
const BOT = {
  uz: {
    open: '🚀 SYNAPSE ni ochish', share: '📣 Do‘stlarga ulashish', shareText: 'SYNAPSE: brend, mutaxassis, model va bloger va rassomlar bozori',
    start: 'Salom{name}! 👋\nSYNAPSE: brend, mutaxassis, model va bloger va rassomlarni birlashtiruvchi onlayn bozor.\n\n⭐ Model va bloger · 📈 SMM · 🎬 Mobilograf · 🖌 Dizayn · 🎨 Rassomlar\n\nBoshlash uchun pastdagi tugmani bosing 👇',
    help: 'Yordam ℹ️\n\n1) E’lon berish: ilovada «E’lon» → yo‘nalish tanlang → shablonni to‘ldiring.\n2) Profil: «Kabinet» → profil yarating va portfolio qo‘shing.\n3) Rasmlar avtomatik kichraytiriladi, tiniqligi saqlanadi.\n4) Rassomlar: asaringizni galereyaga qo‘ying. Hammasi bepul.\n5) Telegram sozlamalarida @username o‘rnatilgan bo‘lishi kerak.\n\nMuammo bo‘lsa: /paysupport muammo matni\nShartlar: /terms',
    terms: 'SYNAPSE 1.0 to‘liq bepul: obuna, komissiya va pullik e’lon yo‘q. Ilova pul qabul qilmaydi va saqlamaydi. To‘lovni tomonlar o‘zaro kelishadi — ishni ko‘rmay turib to‘liq summani oldindan bermang. Muammo bo‘lsa kelishuvda «Nizo» oching. Yordam: /support',
    supportAsk: 'Muammoni shunday yozing:\n/paysupport muammo matni', supportSent: 'So‘rovingiz adminga yuborildi ✅',
    unknown: 'Buyruqlar: /help — yordam, /terms — shartlar. Ilovani pastdagi tugma orqali oching 👇'
  },
  ru: {
    open: '🚀 Открыть SYNAPSE', share: '📣 Поделиться с друзьями', shareText: 'SYNAPSE: площадка брендов, специалистов, моделей и блогеров и художников',
    start: 'Привет{name}! 👋\nSYNAPSE — онлайн-площадка для брендов, специалистов, моделей и блогеров и художников.\n\n⭐ Модель и блогер · 📈 SMM · 🎬 Мобилограф · 🖌 Дизайн · 🎨 Художники\n\nНажмите кнопку ниже, чтобы начать 👇',
    help: 'Помощь ℹ️\n\n1) Объявление: в приложении «Объявл.» → выберите направление → заполните шаблон.\n2) Профиль: «Кабинет» → создайте профиль и добавьте портфолио.\n3) Фото сжимаются автоматически, чёткость сохраняется.\n4) Художники: добавьте картины в галерею. Всё бесплатно.\n5) В настройках Telegram должен быть задан @username.\n\nЕсли проблема: /paysupport текст проблемы\nУсловия: /terms',
    terms: 'SYNAPSE 1.0 полностью бесплатен: без подписок, комиссий и платных объявлений. Приложение не принимает и не хранит деньги. Об оплате стороны договариваются сами — не платите всю сумму вперёд. При проблеме откройте «Спор» в сделке. Помощь: /support',
    supportAsk: 'Опишите проблему так:\n/paysupport текст проблемы', supportSent: 'Ваш запрос отправлен администратору ✅',
    unknown: 'Команды: /help — помощь, /terms — условия. Откройте приложение кнопкой ниже 👇'
  },
  en: {
    open: '🚀 Open SYNAPSE', share: '📣 Share with friends', shareText: 'SYNAPSE: a marketplace for brands, specialists, models & bloggers and artists',
    start: 'Hi{name}! 👋\nSYNAPSE is an online marketplace that connects brands, specialists, models & bloggers and artists.\n\n⭐ Model & blogger · 📈 SMM · 🎬 Mobile video · 🖌 Design · 🎨 Artists\n\nTap the button below to start 👇',
    help: 'Help ℹ️\n\n1) Post: in the app open “Post” → pick a category → fill in the template.\n2) Profile: “Account” → create a profile and add a portfolio.\n3) Images are resized automatically and stay sharp.\n4) Artists: add your work to the gallery. Everything is free.\n5) A Telegram @username must be set in your Telegram settings.\n\nProblem? /paysupport your message\nTerms: /terms',
    terms: 'SYNAPSE 1.0 is completely free: no subscriptions, fees or paid posts. The app never takes or holds money; parties arrange payment themselves, so never pay the full amount upfront. Open a Dispute in the deal if something goes wrong. Help: /support',
    supportAsk: 'Describe the problem like this:\n/paysupport your message', supportSent: 'Your request was sent to the admin ✅',
    unknown: 'Commands: /help for help, /terms for terms. Open the app with the button below 👇'
  }
};

// Telegram'dan keladigan xabarlar (to'lov shu yerga tushadi)
async function webhook(update) {
  if (update.callback_query) return onAdminButton(update.callback_query);
  const q = update.pre_checkout_query;
  if (q) {
    const [product, postId] = String(q.invoice_payload).split(':');
    let error = await cannotBuy(q.from.id, product, postId);
    if (!error && (q.currency !== 'XTR' || q.total_amount !== PRODUCTS[product].stars)) error = 'Narx o‘zgargan, qaytadan urinib ko‘ring';
    return tg('answerPreCheckoutQuery', { pre_checkout_query_id: q.id, ok: !error, ...(error && { error_message: error }) });
  }

  const m = update.message;
  if (!m || !m.from) return;
  if (m.chat && m.chat.type === 'private' && !m.from.is_bot) await remember(m);
  const paid = m.successful_payment;

  if (paid) {
    const [product, postId] = String(paid.invoice_payload).split(':');
    const charge = paid.telegram_payment_charge_id;
    if (product === 'scen') {
      // Telegram webhookni qayta yuborsa ham bitta yozuv qoladi (charge_id unikal)
      const dup = await db('payments?select=id&charge_id=eq.' + encodeURIComponent(charge)).catch(() => []);
      await grantScen(m.from.id, charge, 'stars');
      if (dup.length) return;
      await db('payments?on_conflict=charge_id', { method: 'POST', headers: { Prefer: 'resolution=ignore-duplicates,return=minimal' }, body: JSON.stringify({ user_id: m.from.id, username: m.from.username || null, product, post_id: null, method: 'stars', amount: paid.total_amount, charge_id: charge, status: 'paid' }) }).catch(e => console.error(e));
      await notify(m.chat.id, 'To‘lov qabul qilindi ✅ Professional senariylar bo‘limi siz uchun ochildi.');
      return notify(adminId(), 'YANGI TO‘LOV\nSenariylar: ' + paid.total_amount + ' Stars\nKimdan: ' + (m.from.username ? '@' + m.from.username : m.from.id));
    }
    const find = () => db('payments?select=*&charge_id=eq.' + encodeURIComponent(charge));
    let [row] = await find();
    if (!row) {
      await db('payments?on_conflict=charge_id', { method: 'POST', headers: { Prefer: 'resolution=ignore-duplicates,return=minimal' }, body: JSON.stringify({
        user_id: m.from.id, username: m.from.username || null, product, post_id: Number(postId) || null,
        method: 'stars', amount: paid.total_amount, charge_id: charge
      }) }).catch(async e => { if (!(await find()).length) throw e; });
      [row] = await find();
    }
    if (!row || row.status !== 'pending') return;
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
    return notify(adminId(), '⭐ YANGI TO‘LOV #' + row.id + ' (Stars — avtomatik tasdiqlandi)\n' + PRODUCTS[product].name + ': ' + paid.total_amount + ' Stars\nKimdan: ' + (m.from.username ? '@' + m.from.username : m.from.id) + '\nQaytarish kerak bo‘lsa: /refund ' + row.id);
  }

  const text = String(m.text || '');
  const cmd = text.split(/[\s@]/)[0];
  const L = BOT[['ru', 'en'].includes(String(m.from.language_code || '').slice(0, 2)) ? String(m.from.language_code).slice(0, 2) : 'uz'];
  const kb = { inline_keyboard: [[{ text: L.open, web_app: { url: appUrl() } }], [{ text: L.share, url: 'https://t.me/share/url?url=' + encodeURIComponent('https://t.me/synapse_uz_bot/app') + '&text=' + encodeURIComponent(L.shareText) }]] };
  const reply = (txt, markup) => tg('sendMessage', { chat_id: m.chat.id, text: txt, ...(markup && { reply_markup: markup }) }).catch(e => console.error(e));
  // Spamdan himoya: bir foydalanuvchiga 1,2 soniyada bir marta
  const now = Date.now();
  if (now - (botSeen.get(m.from.id) || 0) < 1200 && String(m.from.id) !== adminId()) return;
  botSeen.set(m.from.id, now);
  if (botSeen.size > 5000) botSeen.clear();
  if (cmd === '/start') {
    await tg('sendChatAction', { chat_id: m.chat.id, action: 'typing' }).catch(() => {});
    return reply(L.start.replace('{name}', m.from.first_name ? ', ' + String(m.from.first_name).slice(0, 40) : ''), kb);
  }
  if (cmd === '/help') return reply(L.help, kb);
  if ((cmd === '/yangilik' || cmd === '/news') && String(m.from.id) === adminId()) {
    const body = text.slice(cmd.length).trim().slice(0, 3500);
    if (body.length < 5) return reply('Namuna: /yangilik Yangi imkoniyat haqida matn...');
    let row;
    try { [row] = await db('news', { method: 'POST', headers: { Prefer: 'return=representation' }, body: JSON.stringify({ text: body, status: 'draft' }) }); }
    catch (e) { return reply('XATO: yangilik saqlanmadi.\n' + String(e.message).slice(0, 300) + '\n\nSupabase’da news jadvali yaratilganmi?'); }
    return tg('sendMessage', { chat_id: m.chat.id, text: 'YANGILIK #' + row.id + ' (qoralama)\n\n' + body + '\n\nHammaga yuborilsinmi? (barcha faol bot foydalanuvchilari)', reply_markup: { inline_keyboard: [[{ text: '📣 Hammaga yuborish', callback_data: 'nw:' + row.id }], [{ text: '❌ Bekor qilish', callback_data: 'nx:' + row.id }]] } }).catch(e => console.error(e));
  }
  if (cmd === '/holat' && String(m.from.id) === adminId()) {
    if (/\bai\b/i.test(text)) { AI = AI || require('./_ai')({ db, feedCats: meta.FEED_CATS }); return reply(Object.entries(await AI.diag()).map(([k, v]) => k + ': ' + v).join('\n').slice(0, 3900)); }
    return reply(Object.entries(await health(true)).map(([k, v]) => k + ': ' + v).join('\n').slice(0, 3900));
  }
  if (cmd === '/terms') return reply(L.terms);
  if (cmd === '/paysupport' || cmd === '/support') {
    const rest = text.slice(cmd.length).trim();
    if (!rest) return reply(L.supportAsk);
    await notify(adminId(), 'YORDAM so‘rovi\nKimdan: ' + (m.from.username ? '@' + m.from.username : m.from.id) + '\n' + rest.slice(0, 1500));
    return reply(L.supportSent);
  }
  if (cmd === '/refund' && String(m.from.id) === adminId()) {
    const id = Number(text.split(/\s+/)[1]);
    const [p] = id ? await db('payments?select=*&id=eq.' + id) : [];
    if (!p || p.status !== 'paid') return notify(m.chat.id, 'Bunday to‘langan to‘lov topilmadi. Namuna: /refund 12');
    if (p.method === 'stars') await tg('refundStarPayment', { user_id: p.user_id, telegram_payment_charge_id: p.charge_id });
    if (p.product === 'scen') {
      await db('scen_access?user_id=eq.' + Number(p.user_id), { method: 'DELETE' });
      await db('payments?id=eq.' + p.id, patch({ status: 'refunded' }));
    } else await rpc('refund_payment', { p_id: p.id });
    return notify(m.chat.id, p.method === 'stars' ? 'Stars qaytarildi, xizmat bekor qilindi.' : 'Xizmat bekor qilindi. Pulni kartadan o‘zingiz qaytaring.');
  }
  if (m.chat.type === 'private') {
    if (text && !text.startsWith('/') && String(m.from.id) !== adminId()) {
      await notify(adminId(), 'XABAR (bot)\nKimdan: ' + (m.from.username ? '@' + m.from.username : m.from.id) + ' (' + String(m.from.first_name || '').slice(0, 40) + ')\n\n' + text.slice(0, 1500));
      return reply(L.supportSent, kb);
    }
    return reply(L.unknown, kb);
  }
}

// Shikoyatni adminga bot orqali yuborish
const lastReport = new Map();
const botSeen = new Map(); // bot: bir foydalanuvchiga juda tez-tez javob bermaslik
const lastFb = new Map();
// Lenta keshini faqat lentani o'zgartiradigan yozuv tozalaydi (chat xabari emas)
const NOT_FEED = ['unread', 'chatstart', 'msg', 'chatblock', 'deal', 'dealact', 'review', 'ureport', 'saved', 'savedel', 'refjoin', 'notif', 'ping', 'clienterr', 'chatimg', 'propose', 'propacc', 'propdec', 'mediaup', 'mediadone', 'ai', 'aitts', 'match', 'igverify', 'view', 'quote', 'like', 'order'];
const seenViews = new Set();

module.exports = async (req, res) => {
  if (req.query.r === 'people') return peopleHandler(req, res);
  res.setHeader('Cache-Control', 'no-store');
  const wrote = req.method !== 'GET' && !NOT_FEED.some(k => req.query[k] != null); if (wrote) { NET.drop('feed', true); if (res.once) res.once('finish', () => NET.drop('feed', true)); }
  const act = String(req.query.act || '');

  // Click SHOP-API (Prepare/Complete) — Click serveridan keladi, Telegram initData yo'q
  if (req.query.click != null && req.method === 'POST') {
    let b = req.body || {};
    if (typeof b === 'string') b = Object.fromEntries(new URLSearchParams(b));
    try { return res.status(200).json(await DEALS().clickCallback(b)); }
    catch (e) { console.error('click', e); await DEALS().reportError('Click xatosi', e.message).catch(() => {}); return res.status(200).json({ click_trans_id: b.click_trans_id || null, merchant_trans_id: b.merchant_trans_id || null, error: -7, error_note: 'Failed to update user' }); }
  }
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
    // Tizim holati: faqat admin (ilovadan yoki botda /holat)
    if (req.query.diag != null) { if (!isAdmin) return send(403, { error: 'Faqat admin. Botda /holat yozing' }); return send(200, await health(req.query.rehook != null)); }
    if (req.query.aidiag != null && !isAdmin) return send(403, { error: 'Faqat admin. Botda /holat ai yozing' });
    // Xalilboy — sun'iy intellekt yordamchisi (api/_ai.js)
    if (req.query.ai != null || req.query.aitts != null || req.query.aidaily != null || req.query.aidiag != null) { AI = AI || require('./_ai')({ db, feedCats: meta.FEED_CATS }); return await AI(req, user, isAdmin, send, res); }
    // Chat, kelishuv, baho, shikoyat — api/_deals.js
    if (['unread', 'chats', 'chatstart', 'msgs', 'msg', 'chatblock', 'deal', 'dealact', 'review', 'reviews', 'ureport', 'mydeals', 'pkgorder', 'match', 'saved', 'savedel', 'refjoin', 'refme', 'topweek', 'adm', 'mystats', 'notif', 'igverify', 'aktlink', 'akt', 'cron', 'clicklink', 'ping', 'clienterr', 'chatimg', 'cimg', 'propose', 'props', 'myprops', 'propacc', 'propdec', 'kit', 'mediaup', 'mediadone', 'cmedia', 'ctg'].some(k => req.query[k] != null)) {
      const r = await DEALS().route(req, user, isAdmin, send, res);
      if (r !== false) return;
    }
    if (req.method === 'GET' && req.query.quotes) {
      try {
        const since = new Date(Date.now() - 7 * 864e5).toISOString();
        const fresh = req.query.fresh || !QUOTES_C || Date.now() - QUOTES_C.t > 5000;
        const [items, win, mine] = await Promise.all([
          fresh ? db('quotes?select=id,name,text,likes&order=likes.desc,id.desc&limit=40') : QUOTES_C.items,
          fresh ? db('quotes?select=id,name,text,likes&created_at=gte.' + since + '&likes=gt.0&order=likes.desc,id.asc&limit=1') : QUOTES_C.win,
          user ? db('quote_likes?select=quote_id&user_id=eq.' + Number(user.id)) : Promise.resolve([])
        ]);
        if (fresh) QUOTES_C = { t: Date.now(), items, win };
        return send(200, { items: Array.isArray(items) ? items : [], winner: (Array.isArray(win) && win[0]) || null, mine: (Array.isArray(mine) ? mine : []).map(r => r.quote_id) });
      } catch (e) { return send(200, { items: [], winner: null, mine: [] }); }
    }
    // ===== Reklama birjasi =====
    if (req.method === 'GET' && req.query.camps) {
      try {
        if (req.query.fresh || !CAMPS_C || Date.now() - CAMPS_C.t > 10000) {
          const rows = await db('campaigns?select=id,user_id,brand,title,platforms,format,budget,deadline,niche,requirements,created_at,apps&status=eq.open&order=created_at.desc&limit=80');
          CAMPS_C = { t: Date.now(), rows };
        }
        const items = CAMPS_C.rows.map(({ user_id, ...c }) => ({ ...c, mine: !!user && String(user_id) === String(user.id) }));
        const [mine, applied] = user ? await Promise.all([
          db('campaigns?select=id,title,status,apps,budget,created_at&user_id=eq.' + Number(user.id) + '&order=created_at.desc&limit=20'),
          db('campaign_apps?select=campaign_id,status&user_id=eq.' + Number(user.id) + '&limit=200')
        ]) : [[], []];
        return send(200, { items, mine, applied });
      } catch (e) { return send(200, { items: [], mine: [], applied: [], off: true }); }
    }
    if (req.method === 'GET' && req.query.campapps) {
      if (!user) return send(401, { error: 'Ilovani Telegram bot ichidan oching' });
      const [c] = await db('campaigns?select=id,user_id&id=eq.' + Number(req.query.campapps));
      if (!c || String(c.user_id) !== String(user.id)) return send(403, { error: 'Ruxsat yo‘q' });
      return send(200, { items: await db('campaign_apps?select=id,name,username,price,message,status,created_at&campaign_id=eq.' + c.id + '&order=created_at.desc&limit=200') });
    }
    if (req.method === 'POST' && req.query.camp) {
      if (!user) return send(401, { error: 'Ilovani Telegram bot ichidan oching' });
      if (!user.username) return send(400, { error: 'Telegram sozlamalarida username o‘rnating — blogerlar siz bilan bog‘lanishi uchun kerak' });
      const b = req.body || {};
      const title = String(b.title || '').trim().slice(0, 90), brand = String(b.brand || '').trim().slice(0, 60);
      const reqs = String(b.requirements || '').trim().slice(0, 800), niche = String(b.niche || '').trim().slice(0, 40);
      const platforms = [...new Set((Array.isArray(b.platforms) ? b.platforms : []).filter(x => CAMP_PLAT.includes(x)))];
      const format = CAMP_FMT.includes(b.format) ? b.format : 'post';
      const budget = Math.max(0, Math.min(1e11, Math.floor(Number(b.budget) || 0)));
      const deadline = /^\d{4}-\d{2}-\d{2}$/.test(String(b.deadline || '')) ? b.deadline : null;
      { const bad = !isAdmin && judgeText(title, brand, reqs, niche); if (bad) return send(400, { error: bad }); }
      if (title.length < 5) return send(400, { error: 'Kampaniya nomini yozing (kamida 5 belgi)' });
      if (!platforms.length) return send(400, { error: 'Kamida bitta platformani tanlang' });
      if (reqs.length < 15) return send(400, { error: 'Talablarni batafsilroq yozing (kamida 15 belgi)' });
      const recent = await db('campaigns?select=id&user_id=eq.' + Number(user.id) + '&created_at=gte.' + new Date(Date.now() - 864e5).toISOString());
      if (recent.length >= 3 && !isAdmin) return send(429, { error: 'Kuniga 3 tagacha kampaniya joylash mumkin' });
      await db('campaigns', { method: 'POST', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ user_id: Number(user.id), username: user.username, brand: brand || null, title, platforms, format, budget, deadline, niche: niche || null, requirements: reqs, status: 'open', apps: 0 }) });
      CAMPS_C = null;
      await notify(adminId(), '📢 YANGI KAMPANIYA\n' + title + (brand ? ' — ' + brand : '') + '\nByudjet: ' + somFmt(budget) + '\n@' + user.username).catch(() => {});
      return send(200, { ok: true });
    }
    if (req.method === 'POST' && req.query.campclose) {
      if (!user) return send(401, { error: 'Ilovani Telegram bot ichidan oching' });
      await db('campaigns?id=eq.' + Number(req.query.campclose) + (isAdmin ? '' : '&user_id=eq.' + Number(user.id)), { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ status: 'closed' }) });
      CAMPS_C = null; return send(200, { ok: true });
    }
    if (req.method === 'POST' && req.query.apply) {
      if (!user) return send(401, { error: 'Ilovani Telegram bot ichidan oching' });
      if (!user.username) return send(400, { error: 'Telegram sozlamalarida username o‘rnating — brend siz bilan bog‘lanishi uchun kerak' });
      const b = req.body || {};
      const [c] = await db('campaigns?select=*&id=eq.' + Number(req.query.apply) + '&status=eq.open');
      if (!c) return send(404, { error: 'Kampaniya yopilgan yoki topilmadi' });
      if (String(c.user_id) === String(user.id)) return send(400, { error: 'O‘z kampaniyangizga ariza bera olmaysiz' });
      const price = Math.max(0, Math.min(1e11, Math.floor(Number(b.price) || 0)));
      const message = String(b.message || '').trim().slice(0, 500);
      { const bad = judgeText(message); if (bad) return send(400, { error: bad }); }
      if (message.length < 10) return send(400, { error: 'Brendga qisqacha yozing: auditoriyangiz va g‘oyangiz (kamida 10 belgi)' });
      const [prof] = await db('profiles?select=name,mediakit&user_id=eq.' + Number(user.id)).catch(() => []);
      const name = String((prof && prof.name) || user.first_name || user.username).slice(0, 60);
      let app;
      try {
        [app] = await db('campaign_apps', { method: 'POST', headers: { Prefer: 'return=representation' }, body: JSON.stringify({ campaign_id: c.id, user_id: Number(user.id), username: user.username, name, price, message, status: 'new' }) });
      } catch (e) {
        if (/duplicate|23505|unique/i.test(e.message)) return send(400, { error: 'Siz bu kampaniyaga allaqachon ariza bergansiz' });
        throw e;
      }
      const n = await dbCount('campaign_apps?campaign_id=eq.' + c.id).catch(() => (c.apps || 0) + 1);
      await db('campaigns?id=eq.' + c.id, { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ apps: n }) }).catch(() => {});
      CAMPS_C = null;
      const mk = (prof && Array.isArray(prof.mediakit) ? prof.mediakit : []).map(x => '• ' + x.p + (x.h ? ' ' + x.h : '') + (x.f ? ' — ' + Number(x.f).toLocaleString('ru-RU') + ' obunachi' : '')).join('\n');
      await tg('sendMessage', { chat_id: Number(c.user_id), text: '📩 YANGI ARIZA #' + app.id + '\n«' + c.title + '»\n\n👤 ' + name + ' (@' + user.username + ')\n💰 Taklif: ' + somFmt(price) + '\n💬 ' + message + (mk ? '\n\n📊 Auditoriya:\n' + mk : ''),
        reply_markup: { inline_keyboard: [[{ text: '✅ Qabul qilish', callback_data: 'aa:' + app.id }, { text: '❌ Rad etish', callback_data: 'ar:' + app.id }]] } }).catch(() => {});
      return send(200, { ok: true });
    }
    // ===== Yangilik rasmi proksi: saytlar boshqa domendan rasmni bloklasa ham ko'rinadi (1 kun CDN kesh) =====
    if (req.method === 'GET' && req.query.nimg) {
      let u; try { u = new URL(String(req.query.nimg)); } catch (e) { return res.status(400).end(); }
      if (u.protocol !== 'https:' || !/(^|\.)(spot\.uz|kun\.uz)$/.test(u.hostname)) return res.status(403).end();
      const ctl = new AbortController(), tm = setTimeout(() => ctl.abort(), 6000);
      try {
        const r = await fetch(u.href, { signal: ctl.signal, headers: { 'User-Agent': 'Mozilla/5.0 SynapseBot/1.0', Referer: u.origin + '/' } });
        const ct = r.headers.get('content-type') || '';
        if (!r.ok || !/^image\//.test(ct)) return res.status(404).end();
        const buf = Buffer.from(await r.arrayBuffer());
        if (buf.length > 3e6) return res.status(413).end();
        res.setHeader('Content-Type', ct); res.setHeader('Cache-Control', 'public, max-age=86400, s-maxage=604800, immutable');
        return res.status(200).send(buf);
      } catch (e) { return res.status(504).end(); } finally { clearTimeout(tm); }
    }
    // ===== Yangiliklar: layk va izohlar =====
    if (req.method === 'GET' && req.query.nstats) {
      const keys = String(req.query.keys || '').split(',').filter(k => /^[a-f0-9]{16}$/.test(k)).slice(0, 30);
      if (!keys.length) return send(200, { likes: {}, coms: {}, mine: [] });
      try {
        const inn = 'key=in.(' + keys.join(',') + ')';
        const [L, C] = await Promise.all([db('news_likes?select=key,user_id&' + inn + '&limit=20000'), db('news_comments?select=key&' + inn + '&limit=20000')]);
        const likes = {}, coms = {};
        L.forEach(r => { likes[r.key] = (likes[r.key] || 0) + 1; }); C.forEach(r => { coms[r.key] = (coms[r.key] || 0) + 1; });
        return send(200, { likes, coms, mine: user ? L.filter(r => String(r.user_id) === String(user.id)).map(r => r.key) : [] });
      } catch (e) { return send(200, { likes: {}, coms: {}, mine: [], off: true }); }
    }
    if (req.method === 'GET' && req.query.ncom) {
      const k = String(req.query.ncom); if (!/^[a-f0-9]{16}$/.test(k)) return send(400, { error: 'Noto‘g‘ri so‘rov' });
      try { return send(200, { items: await db('news_comments?select=id,name,text,created_at&key=eq.' + k + '&order=created_at.desc&limit=100') }); }
      catch (e) { return send(200, { items: [], off: true }); }
    }
    if (req.method === 'POST' && req.query.nlike) {
      if (!user) return send(401, { error: 'Ilovani Telegram bot ichidan oching' });
      const k = String(req.query.nlike); if (!/^[a-f0-9]{16}$/.test(k)) return send(400, { error: 'Noto‘g‘ri so‘rov' });
      const f = 'news_likes?key=eq.' + k + '&user_id=eq.' + Number(user.id);
      const ex = await db(f.replace('news_likes?', 'news_likes?select=key&'));
      if (ex.length) await db(f, { method: 'DELETE', headers: { Prefer: 'return=minimal' } });
      else await db('news_likes', { method: 'POST', headers: { Prefer: 'resolution=ignore-duplicates,return=minimal' }, body: JSON.stringify({ key: k, user_id: Number(user.id) }) });
      return send(200, { ok: true, liked: !ex.length, likes: await dbCount('news_likes?key=eq.' + k).catch(() => null) });
    }
    if (req.method === 'POST' && req.query.ncom) {
      if (!user) return send(401, { error: 'Ilovani Telegram bot ichidan oching' });
      const k = String(req.query.ncom); if (!/^[a-f0-9]{16}$/.test(k)) return send(400, { error: 'Noto‘g‘ri so‘rov' });
      const text = String((req.body || {}).text || '').replace(/\s+/g, ' ').trim().slice(0, 300);
      if (text.length < 2) return send(400, { error: 'Izoh juda qisqa' });
      { const bad = judgeText(text); if (bad) return send(400, { error: bad }); }
      const recent = await db('news_comments?select=id&user_id=eq.' + Number(user.id) + '&created_at=gte.' + new Date(Date.now() - 36e5).toISOString() + '&limit=20');
      if (recent.length >= 15 && !isAdmin) return send(429, { error: 'Biroz dam oling — soatiga 15 tagacha izoh' });
      const name = String(user.first_name || user.username || 'Mehmon').slice(0, 40);
      await db('news_comments', { method: 'POST', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ key: k, user_id: Number(user.id), name, text }) });
      return send(200, { ok: true });
    }
    // ===== Soha yangiliklari (RSS, 30 daqiqa kesh) =====
    if (req.method === 'GET' && req.query.feed) {
      res.setHeader('Cache-Control', 'public, s-maxage=600, stale-while-revalidate=1800');
      return send(200, { items: await industryNews() });
    }
    // ===== Hafta toplari =====
    if (req.method === 'GET' && req.query.tops) {
      res.setHeader('Cache-Control', 'public, s-maxage=120, stale-while-revalidate=600');
      if (!TOPS_C || Date.now() - TOPS_C.t > 120000) {
        const since = new Date(Date.now() - 7 * 864e5).toISOString();
        const [q, p] = await Promise.all([
          db('quotes?select=id,name,text,likes&created_at=gte.' + since + '&likes=gt.0&order=likes.desc,id.asc&limit=3').catch(() => []),
          db('posts?select=id,title,cat,views&created_at=gte.' + since + '&order=views.desc.nullslast&limit=3').catch(() => [])
        ]);
        TOPS_C = { t: Date.now(), v: { quotes: q || [], posts: (p || []).filter(x => x.views > 0) } };
      }
      return send(200, TOPS_C.v);
    }
    if (req.method === 'GET' && req.query.news) {
      // Lentadagi yangiliklar: faqat bot orqali haqiqatan yuborilganlari (done/partial)
      try {
        const rows = await db('news?select=id,text&status=in.(done,partial)&order=id.desc&limit=5');
        return send(200, { items: (Array.isArray(rows) ? rows : []).map(r => ({ id: r.id, text: String(r.text || '').slice(0, 1000) })) });
      } catch (e) { return send(200, { items: [] }); }
    }
    if (req.method === 'GET' && req.query.scen) {
      // Senariylar hamma uchun BEPUL — ilhom va bozorga kirish eshigi
      res.setHeader('Cache-Control', 'public, s-maxage=300, stale-while-revalidate=3600');
      const id = Number(req.query.id);
      if (id) { const one = SCN.get(id); return one ? send(200, one) : send(404, { error: 'Topilmadi' }); }
      const r = SCN.list({ cat: String(req.query.cat || ''), style: String(req.query.style ?? ''), q: String(req.query.q || '').slice(0, 60), page: Math.max(0, Number(req.query.page) || 0) });
      return send(200, { ...r, all: SCN.TOTAL, cats: SCN.CATS, styles: SCN.STYLES, owner: false });
    }
    if (req.method === 'GET') {
      if (req.query.fresh) NET.drop('feed');
      const { rows, subs: subsAll } = await NET.memo('feed', 5000, async () => {
        const [r, sa] = await Promise.all([
          db('posts?select=*&order=vip.desc,created_at.desc&limit=200'),
          db('subs?select=*&expires_at=gt.' + new Date().toISOString()).catch(() => null)
        ]);
        return { rows: r, subs: sa };
      });
      NET.canBg() && DEALS().tick(NET.bg); // o'zini o'zi yuritish: foydalanuvchini kuttirmaydi
      // Tolov jadvali hali yaratilmagan bo'lsa ham lenta ishlayveradi
      let subs = [], pay = null;
      try {
        if (!subsAll) throw new Error('subs yo‘q');
        subs = subsAll;
        const mine = user && subs.find(s => String(s.user_id) === String(user.id));
        pay = {
          products: PRODUCTS, limits: LIMITS, scenSale: SCEN_SALE,
          me: { ...(mine ? { plan: mine.plan, expires: mine.expires_at, vipLeft: mine.vip_left } : { plan: 'free' }), scen: !!user && (isAdmin || await hasScen(user.id)) },
          paid: RULES.PAID,
          card: RULES.PAID && user && process.env.PAY_CARD ? { number: process.env.PAY_CARD.trim(), name: String(process.env.PAY_NAME || '').trim() } : null,
          pending: isAdmin ? await db('payments?select=*&status=eq.pending&method=eq.card&order=created_at.asc') : []
        };
      } catch (e) {
        console.error(e);
      }
      return send(200, {
        isAdmin, pay,
        posts: rows.map(p => ({
          id: p.id, cat: p.cat, role: p.role, title: p.title, desc: p.description,
          price: p.price, contact: p.contact, vip: p.vip, views: p.views || 0,
          city: p.city, deadline: p.deadline, format: p.format, created: p.created_at,
          plan: (subs.find(s => String(s.user_id) === String(p.user_id)) || {}).plan || null,
          mine: !!user && String(p.user_id) === String(user.id),
          canDelete: !!user && (isAdmin || String(p.user_id) === String(user.id))
        }))
      });
    }

    if (!user) return send(401, { error: 'Ilovani Telegram bot ichidan oching' });

    // E'lon ko'rilganlar soni (bir foydalanuvchi bir e'lonni bir marta sanaladi)
    // ===== Kofe: sitatalar taxtasi (quotes / quote_likes jadvallari) =====
    // ===== Kofe: buyurtma va chaqirish (narx serverda hisoblanadi) =====
    if (req.method === 'POST' && req.query.order) {
      if (!user) return send(401, { error: 'Ilovani Telegram bot ichidan oching' });
      const now = Date.now(), last = ORDER_RL.get(user.id) || 0;
      if (now - last < 20000) return send(429, { error: 'Biroz kuting, keyin qayta yuboring' });
      const b = req.body || {}, type = b.type === 'call' ? 'call' : 'order';
      const place = String(b.place || '').trim().slice(0, 60), note = String(b.note || '').trim().slice(0, 200);
      const who = (user.first_name || '') + (user.username ? ' (@' + user.username + ')' : '') + ' · ID ' + user.id;
      let text;
      if (type === 'call') {
        text = '🛎 CHAQIRUV\n👤 ' + who + (place ? '\n📍 ' + place : '') + (note ? '\n💬 ' + note : '');
      } else {
        const lines = []; let sum = 0;
        for (const it of (Array.isArray(b.items) ? b.items : []).slice(0, 20)) {
          const price = MENU_PRICES[String(it.n)], q = Math.max(0, Math.min(20, Math.floor(Number(it.q) || 0)));
          if (!price || !q) continue; sum += price * q; lines.push('• ' + it.n + ' × ' + q + ' = ' + (price * q).toLocaleString('ru-RU').replace(/\u00a0/g, '.') + ' so‘m');
        }
        if (!lines.length) return send(400, { error: 'Savat bo‘sh' });
        text = '☕ YANGI BUYURTMA\n👤 ' + who + (place ? '\n📍 ' + place : '') + '\n\n' + lines.join('\n') + '\n\n💰 Jami: ' + sum.toLocaleString('ru-RU').replace(/\u00a0/g, '.') + ' so‘m' + (note ? '\n💬 ' + note : '');
      }
      if (!adminId()) return send(500, { error: 'Admin sozlanmagan' });
      // Bazaga yozib qo'yamiz (orders jadvali bo'lmasa ham buyurtma adminga yetadi)
      let oid = '';
      try {
        const [o] = await db('orders', { method: 'POST', headers: { Prefer: 'return=representation' }, body: JSON.stringify({ user_id: Number(user.id), username: user.username || null, type, items: type === 'order' ? b.items : null, total: type === 'order' ? Number((text.match(/Jami: ([\d.]+)/) || [])[1]?.replace(/\./g, '') || 0) : 0, place: place || null, note: note || null, status: 'new' }) });
        if (o && o.id) { oid = ':' + o.id; text = text.replace(/^(☕ YANGI BUYURTMA|🛎 CHAQIRUV)/, '$1 #' + o.id); }
      } catch (e) { console.error('orders', e.message); }
      await tg('sendMessage', { chat_id: adminId(), text, reply_markup: { inline_keyboard: type === 'call' ? [[{ text: '✅ Boryapmiz', callback_data: 'ka:' + user.id + oid }]] : [[{ text: '✅ Qabul', callback_data: 'ka:' + user.id + oid }, { text: '❌ Rad', callback_data: 'kr:' + user.id + oid }]] } });
      ORDER_RL.set(user.id, now);
      await tg('sendMessage', { chat_id: user.id, text: type === 'call' ? '🛎 Chaqiruvingiz yuborildi. Hozir kelishadi.' : '🧾 Buyurtmangiz yuborildi:\n\n' + text.split('\n\n').slice(1).join('\n\n') }).catch(() => {});
      return send(200, { ok: true });
    }
    if (req.method === 'POST' && req.query.quote) {
      if (!user) return send(401, { error: 'Ilovani Telegram bot ichidan oching' });
      const text = String((req.body || {}).text || '').trim().slice(0, 200);
      if (text.length < 3) return send(400, { error: 'Kamida 3 belgi yozing' });
      { const bad = judgeText(text); if (bad) return send(400, { error: bad }); }
      const recent = await db('quotes?select=id&user_id=eq.' + Number(user.id) + '&created_at=gte.' + new Date(Date.now() - 864e5).toISOString() + '&limit=3');
      if (recent.length >= 3) return send(429, { error: 'Kuniga 3 tagacha sitata yozish mumkin' });
      const name = String(user.first_name || user.username || 'Mehmon').slice(0, 40);
      await db('quotes', { method: 'POST', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ user_id: Number(user.id), name, text }) });
      return send(200, { ok: true });
    }
    if (req.method === 'POST' && req.query.like) {
      if (!user) return send(401, { error: 'Ilovani Telegram bot ichidan oching' });
      const qid = Number(req.query.like); if (!qid) return send(400, { error: 'Noto‘g‘ri so‘rov' });
      const ex = await db('quote_likes?select=quote_id&quote_id=eq.' + qid + '&user_id=eq.' + Number(user.id));
      if (ex.length) await db('quote_likes?quote_id=eq.' + qid + '&user_id=eq.' + Number(user.id), { method: 'DELETE', headers: { Prefer: 'return=minimal' } });
      else await db('quote_likes', { method: 'POST', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ quote_id: qid, user_id: Number(user.id) }) });
      const n = await dbCount('quote_likes?quote_id=eq.' + qid);
      await db('quotes?id=eq.' + qid, { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ likes: n }) });
      return send(200, { ok: true, liked: !ex.length, likes: n });
    }
    if (req.method === 'POST' && req.query.view) {
      const id = Number(req.query.view), key = user.id + ':' + id;
      if (id && !seenViews.has(key)) {
        seenViews.add(key); if (seenViews.size > 50000) seenViews.clear();
        await rpc('inc_post_view', { p_id: id }).catch(e => console.error(e));
      }
      return send(200, { ok: true });
    }

    if (req.method === 'POST' && act) {
      const b = req.body || {};

      if (act === 'feedback') {
        const text = String(b.text || '').trim().slice(0, 1000);
        if (text.length < 5) return send(400, { error: 'Kamida 5 belgi yozing' });
        if (Date.now() - (lastFb.get(user.id) || 0) < 30000) return send(429, { error: '1 daqiqadan keyin urinib ko‘ring' });
        lastFb.set(user.id, Date.now()); if (lastFb.size > 5000) lastFb.clear();
        await notify(adminId(), '💬 SHIKOYAT / TAKLIF\nKimdan: ' + (user.username ? '@' + user.username : user.id) + ' (' + String(user.first_name || '').slice(0, 40) + ')\n\n' + text, [[{ text: '✅ Ko‘rib chiqildi', callback_data: 'ok' }]]);
        return send(200, { ok: true });
      }

      if (act === 'setup' && isAdmin) {
        await setHook();
        // Bot menyusi, buyruqlar va tavsif (3 tilda)
        const cmds = {
          uz: [['start', 'Boshlash'], ['help', 'Yordam'], ['terms', 'Shartlar'], ['paysupport', 'To‘lov bo‘yicha yordam']],
          ru: [['start', 'Начать'], ['help', 'Помощь'], ['terms', 'Условия'], ['paysupport', 'Помощь по оплате']],
          en: [['start', 'Start'], ['help', 'Help'], ['terms', 'Terms'], ['paysupport', 'Payment support']]
        };
        const desc = { uz: BOT.uz.start.replace('{name}', '').split('\n\n')[0].replace('\n', ' '), ru: BOT.ru.start.replace('{name}', '').split('\n\n')[0].replace('\n', ' '), en: BOT.en.start.replace('{name}', '').split('\n\n')[0].replace('\n', ' ') };
        const jobs = [tg('setChatMenuButton', { menu_button: { type: 'web_app', text: 'SYNAPSE', web_app: { url: appUrl() } } })];
        for (const l of ['uz', 'ru', 'en']) {
          const lang = l === 'uz' ? {} : { language_code: l };
          jobs.push(tg('setMyCommands', { commands: cmds[l].map(([command, description]) => ({ command, description })), ...lang }));
          jobs.push(tg('setMyDescription', { description: desc[l], ...lang }));
          jobs.push(tg('setMyShortDescription', { short_description: desc[l].slice(0, 120), ...lang }));
        }
        await Promise.allSettled(jobs);
        return send(200, { ok: true });
      }

      if (act === 'decide' && isAdmin) {
        const p = await decidePayment(b.id, b.ok === true);
        if (!p) return send(404, { error: 'To‘lov topilmadi' });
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
        const [np] = await db('payments?select=id&status=eq.pending&method=eq.card&user_id=eq.' + Number(user.id) + '&order=id.desc&limit=1');
        await notify(adminId(), '💳 KARTA TO‘LOVI kutilmoqda' + (np ? ' #' + np.id : '') + '\n' + item.name + ': ' + item.uzs + ' so‘m\nKimdan: ' + (user.username ? '@' + user.username : user.id) + '\nIzoh: ' + ref + '\n\nKartangizga pul tushganini tekshiring va tanlang 👇',
          np ? [[{ text: '✅ Pul tushdi — tasdiqlash', callback_data: 'pok:' + np.id }], [{ text: '❌ Rad etish', callback_data: 'pno:' + np.id }]] : null);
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
          text: '⚠️ SHIKOYAT\nE’lon #' + p.id + ': ' + p.title + '\nEgasi: @' + p.contact + '\nShikoyatchi: ' + who + '\n\nQaror qabul qiling 👇',
          reply_markup: { inline_keyboard: [[{ text: '🗑 E’lonni o‘chirish', callback_data: 'rp:' + p.id }, { text: '✅ Qoldirish', callback_data: 'ok' }]] }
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

      if (!meta.FEED_CATS.includes(b.cat) || !POST_TYPES.includes(b.role)) return send(400, { error: 'Yo‘nalish noto‘g‘ri' });
      { const bad = !isAdmin && judgeText(title, desc, price, b.city, b.deadline); if (bad) return send(400, { error: bad }); }
      if (!title || title.length > 120) return send(400, { error: 'Sarlavha 1–120 belgi bo‘lsin' });
      if (!desc || desc.length > 1500) return send(400, { error: 'Tavsif 1–1500 belgi bo‘lsin' });
      if (price.length > 60) return send(400, { error: 'Narx juda uzun' });
      const city = str(b.city), deadline = str(b.deadline), format = str(b.format);
      if (city.length > 60 || deadline.length > 60) return send(400, { error: 'Shahar yoki muddat juda uzun' });
      if (!['', 'Ofisda', 'Masofaviy', 'Aralash'].includes(format)) return send(400, { error: 'Ish formati noto‘g‘ri' });
      if (!/^[A-Za-z0-9_]{4,32}$/.test(contact)) return send(400, { error: 'Telegram @username kiriting' });

      // Tarif bo'yicha kunlik limit
      if (!isAdmin) {
        const sub = await activeSub(user.id).catch(() => null);
        const limit = LIMITS[sub ? sub.plan : 'free'];
        const since = new Date(Date.now() - 86400000).toISOString();
        const recent = await db('posts?select=id&user_id=eq.' + Number(user.id) + '&created_at=gte.' + since);
        if (recent.length >= limit) return send(429, { error: '24 soatlik limit tugadi (' + limit + ' ta). Tariflar bo‘limiga qarang' });
      }

      const [np] = await db('posts', {
        method: 'POST', headers: { Prefer: 'return=representation' },
        body: JSON.stringify({
          user_id: user.id, cat: b.cat, role: b.role, title, description: desc,
          price, contact, vip: isAdmin && b.vip === true,
          city: city || null, deadline: deadline || null, format: format || null
        })
      });
      if (np) await DEALS().onNewPost(np).catch(() => {});
      if (!isAdmin) await notify(adminId(), 'YANGI E’LON\n' + b.cat + ' · ' + (b.role === 'Brend' ? 'kerak' : 'xizmat') + '\n' + title + '\n' + price + '\nAloqa: @' + contact + '\nKim: ' + (user.username ? '@' + user.username : user.id));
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
    // Jadval yo'q bo'lsa — aniq aytamiz, "aloqa yo'q" deb yashirmaymiz
    const m = String(e && e.message || '');
    const tb = (m.match(/relation "(?:public\.)?([a-z_]+)" does not exist/) || m.match(/table '?(?:public\.)?([a-z_]+)'? in the schema cache/i) || [])[1];
    if (tb || /PGRST205|42P01/.test(m)) return send(500, { error: 'Bazada «' + (tb || 'kerakli') + '» jadvali yo‘q. Supabase → SQL Editor’da sql/HAMMASI.sql faylini ishga tushiring.' });
    if (/42501|row-level security/i.test(m)) return send(500, { error: 'Bazada ruxsat yo‘q (GRANT). Supabase → SQL Editor’da sql/RUXSAT.sql faylini ishga tushiring.' });
    if (/column .* does not exist|PGRST204/.test(m)) return send(500, { error: 'Bazada ustun yetishmayapti. Supabase’da sql/HAMMASI.sql faylini ishga tushiring.' });
    await DEALS().reportError('Server xatosi', (req.method + ' ' + Object.keys(req.query || {}).slice(0, 4).join(',')) + '\n' + m.slice(0, 600)).catch(() => {});
    return send(500, { error: 'Baza bilan aloqa yo‘q' });
  }
};
