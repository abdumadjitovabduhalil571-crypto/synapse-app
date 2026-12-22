// SYNAPSE — BOSIMGA CHIDAMLILIK. Baza va kesh bilan ishlashning bitta umumiy qoidasi:
// 1) bir xil so'rov bir vaqtda faqat bir marta bazaga boradi; 2) baza yiqilsa — oxirgi yaxshi javob beriladi;
// 3) har so'rovning vaqti cheklangan; o'qish qayta uriniladi, yozish HECH QACHON takrorlanmaydi (ikki marta yozilmasin).
const wait = ms => new Promise(r => setTimeout(r, ms));
const MAX = 100, HARD = 36e5; // bitta serverdan bazaga bir vaqtda ko‘pi bilan 100 ta so‘rov; eski javob ko'pi bilan 1 soat
let on = 0; const queue = [];
const take = () => on < MAX ? (on++, Promise.resolve()) : new Promise(r => queue.push(r));
const give = () => { const n = queue.shift(); if (n) n(); else on--; };

async function dbFetch(url, o = {}) {
  const read = !o.method || o.method === 'GET', t0 = Date.now();
  for (let k = 0; ; k++) {
    let r = null, err = null; await take();
    try { r = await fetch(url, { ...o, signal: AbortSignal.timeout(read ? 8000 : 15000) }); } catch (e) { err = e; } finally { give(); }
    const weak = err ? !/no net/.test(err.message) : r.status === 429 || r.status >= 502 && r.status <= 504;
    if (!read || !weak || k >= 2 || Date.now() - t0 > 9000) { if (err) throw err; return r; }
    await wait(120 * 2 ** k + Math.random() * 150);
  }
}

// Javob yuborilgandan keyin ham ish tugashini kutadi (Vercel). Boshqa muhitda oddiy fon ishi.
const ctxOf = () => { try { const c = globalThis[Symbol.for('@vercel/request-context')]; return c && c.get && c.get(); } catch (e) { return null; } };
const canBg = () => !!(ctxOf() || {}).waitUntil;
function bg(p) { p = Promise.resolve(p).catch(e => console.error('fon', e.message)); const c = ctxOf(); if (c && c.waitUntil) c.waitUntil(p); return p; }

const C = new Map(), D = new Map();
function load(key, fn) {
  let c = C.get(key); if (!c) C.set(key, c = { t: 0, at: 0, v: undefined, p: null, g: 0 });
  if (c.p) return c.p;
  const g = c.g; const p = c.p = (async () => { try { const v = await fn(); if (c.g === g) { c.v = v; c.t = c.at = Date.now(); c.bad = 0; } return v; } catch (e) { c.bad = Date.now(); throw e; } finally { if (c.p === p) c.p = null; } })();
  if (C.size > 400) for (const k of C.keys()) { if (C.size <= 300) break; if (k !== key) C.delete(k); }
  return p;
}
async function memo(key, ttl, fn) {
  const c = C.get(key), age = c && c.t ? Date.now() - c.t : 1e12;
  if (age < ttl) return c.v;
  if (c && c.v !== undefined) {
    if (c.bad && Date.now() - c.bad < 3000 && Date.now() - c.at < HARD) return c.v; // baza hozirgina yiqildi — uni qiynamaymiz
    if (age < ttl * 4) { bg(load(key, fn)); return c.v; }
    try { return await load(key, fn); } catch (e) { if (Date.now() - c.at < HARD) return c.v; throw e; }
  }
  return load(key, fn);
}
// Yangi yozuvdan keyin tozalash. Eski (yo'ldagi) o'qish yangi ma'lumotni bosib ketmaydi. Soniyasiga 10 martadan ko'p emas — keshni ataylab urib bo'lmaydi.
function drop(key, force) {
  const s = Math.floor(Date.now() / 1000), d = D.get(key); if (!force) { if (d && d.s === s) { if (++d.n > 10) return; } else D.set(key, { s, n: 1 }); if (D.size > 500) D.clear(); }
  const c = C.get(key); if (c) { c.g++; c.p = null; c.t = 0; }
}
// t=0 bo'lsa ham eski qiymat zaxirada qoladi, lekin odam uni faqat baza yiqilganda ko'radi
const stats = () => ({ yolda: on, navbat: queue.length, kesh: C.size });
module.exports = { _clear: () => { C.clear(); D.clear(); }, dbFetch, memo, drop, bg, canBg, stats };
