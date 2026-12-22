// SYNAPSE 1.0 — QOIDALAR. Sof funksiyalar: bazaga ham, tarmoqqa ham chiqmaydi, shuning uchun to'liq sinaladi (test/).
// 1) judge     — matn va profil moderatsiyasi (yaratishda ham, TAHRIRLASHDA ham bir xil)
// 2) deal      — kelishuv holatlari: kim, qachon, nima qila oladi
// 3) trust     — qaysi baho reytingga qo'shiladi (soxta reytingga qarshi)
// 4) identity  — ✔ belgisi qachon bekor bo'ladi

// ---------- 0) Versiya bayrog'i ----------
// 1.0: ilova ichida pul aylanmaydi. 2.0 tayyor bo'lganda shu yer o'zgaradi.
const PAID = false;

// ---------- 1) Moderatsiya ----------
// Aldash usullarini tekislash: k.a.z.i.n.o, KAZIN0, кaзино (aralash alifbo)
const MIX = { а: 'a', е: 'e', о: 'o', р: 'r', с: 's', у: 'u', х: 'x', к: 'k', м: 'm', т: 't', в: 'v', н: 'n', и: 'i', з: 'z', б: 'b', п: 'p', д: 'd', л: 'l', г: 'g', й: 'y', ф: 'f', ы: 'i', э: 'e', я: 'ya', ю: 'yu', ш: 'sh', щ: 'sh', ч: 'ch', ж: 'j', ц: 's', ь: '', ъ: '', ё: 'yo' };
const flat = s => String(s || '').toLowerCase().replace(/[а-яё]/g, c => MIX[c] ?? c).replace(/0/g, 'o').replace(/[@]/g, 'a').replace(/[‘’ʻʼ`']/g, '');
const glue = s => flat(s).replace(/(?<=\b[a-z0-9])[\s.\-_*]+(?=[a-z0-9]\b)/g, ''); // "k a z i n o" -> "kazino"
// Faqat aniq taqiqlangan mavzular. "0,5 stavka", "suhbat", "alifbet" kabi oddiy so'zlar ushlanmaydi.
const BANNED = [
  [/\b(ka[zs]ino|casino|1x ?bet|mostbet|melbet|1win|pin ?up ?bet|bukmeker|slot oyin)/, 'qimor'],
  [/\b(porno|pornhub|onlyfans|intim xizmat|eskort|escort|prostitut|18\+)/, 'kattalar uchun kontent'],
  [/\b(narkotik|mefedron|geroin|gashish|kokain|zakladka)/, 'taqiqlangan modda'],
  [/\b(kripto ?signal|piramida|oson pul|tez pul ishla|kuniga \$?\d+ ?\$? kafolat)/, 'firibgarlik belgisi']
];
function banned(...texts) {
  const raw = texts.filter(Boolean).join(' \n ');
  for (const v of [flat(raw), glue(raw)]) for (const [re, why] of BANNED) if (re.test(v)) return why;
  return '';
}
const LINK = /(https?:\/\/|www\.|t\.me\/|telegram\.me\/)/i;
// why — taqiqlangan mavzu: profil yashiriladi, admin ko'radi. fix — saqlashdan oldin tuzatish so'raladi. tips — ko'rinadi, lekin egasiga maslahat beriladi.
function judge(d) {
  const hard = [], fix = [], tips = [], bio = String(d.bio || '').trim();
  const b = banned(d.name, bio, d.links, d.city, d.experience, d.price_from, d.params, JSON.stringify(d.details || {}), JSON.stringify(d.packages || []), JSON.stringify(d.videos || []), JSON.stringify(d.mediakit || []));
  if (b) hard.push(b);
  if (LINK.test(bio) || LINK.test(d.name || '')) fix.push('Tavsif va ismga havola yozmang — Instagram/Telegram uchun pastda alohida qator bor');
  if (/(.)\1{7,}/.test(bio)) fix.push('Tavsifdagi takroriy belgilarni olib tashlang');
  const letters = bio.match(/\p{L}/gu) || [];
  if (letters.length > 40 && (bio.match(/\p{Lu}/gu) || []).length > letters.length * 0.7) fix.push('Tavsifni oddiy harflarda yozing — hammasi KATTA harfda');
  if (!d.avatar_id) tips.push('rasm qo‘ying');
  if (bio.length < 60) tips.push('tavsifni to‘ldiring');
  return { ok: !hard.length, why: hard, fix, tips };
}

// ---------- 2) Kelishuv ----------
// offer → accepted (ish ketyapti) → delivered → done. Yon yo'llar: declined, cancelled, dispute.
const HOURS = 36e5, AUTO_DONE_H = 72, REOPEN_D = 7;
const WORKING = ['accepted', 'paid', 'paying_direct']; // paid/paying_direct — 1.0 dan oldingi kelishuvlar
const CHECKING = ['delivered', 'paying2'];
const OPEN = ['offer', ...WORKING, ...CHECKING, 'paying', 'dispute'];
const CANCELLER = /^\[bekor:(\d+)\]/;
/** d: kelishuv qatori, uid: kim, act: nima, note: izoh. Qaytaradi {to, set, say} yoki {error, code}. */
function deal(d, uid, act, note, now = Date.now()) {
  const me = String(uid), client = String(d.client) === me, worker = String(d.worker) === me;
  if (!client && !worker) return { error: 'Kelishuv topilmadi', code: 404 };
  const mine = String(d.by_user) === me, iso = new Date(now).toISOString(), n = String(note || '').trim();
  const who = client ? 'Mijoz' : 'Ijrochi', st = d.status, no = { error: 'Bu amal hozir mumkin emas. Sahifani yangilang', code: 409 };
  switch (act) {
    case 'accept': return st === 'offer' && !mine ? { to: 'accepted', set: {}, say: '🤝 Kelishildi! Ish boshlandi. Shartlar shu yerda yozilib turibdi.' } : no;
    case 'decline': return st === 'offer' && !mine ? { to: 'declined', set: {}, say: '✖️ Taklif rad etildi' } : no;
    case 'cancel':
      if (st === 'offer' && mine) return { to: 'cancelled', set: {}, say: '✖️ Taklif qaytarib olindi' };
      if (!WORKING.includes(st)) return no;
      if (n.length < 10) return { error: 'Sababini yozing (kamida 10 belgi) — ikkinchi tomon ko‘radi', code: 400 };
      return { to: 'cancelled', set: { dispute_note: '[bekor:' + me + '] ' + n }, say: '✖️ ' + who + ' kelishuvni bekor qildi.\nSabab: ' + n + '\nRozi bo‘lmasangiz, ' + REOPEN_D + ' kun ichida «⚖️ Nizo» oching.' };
    case 'deliver': return worker && WORKING.includes(st) ? { to: 'delivered', set: { delivered_at: iso }, say: '📦 Ish topshirildi' + (n ? ': ' + n : '') + '\nMijoz ' + AUTO_DONE_H + ' soat ichida javob bermasa, avtomatik qabul qilinadi.' } : no;
    case 'revise':
      if (!client || !CHECKING.includes(st)) return no;
      if ((d.rev_used || 0) >= (d.revisions || 0)) return { error: 'Kelishilgan tuzatishlar tugagan. Qabul qiling yoki nizo oching', code: 409 };
      if (n.length < 5) return { error: 'Nimani tuzatish kerakligini yozing', code: 400 };
      return { to: 'accepted', set: { rev_used: (d.rev_used || 0) + 1, delivered_at: null }, say: '🔁 Mijoz tuzatish so‘radi: ' + n };
    case 'done': return client && CHECKING.includes(st) ? { to: 'done', set: { done_at: iso }, say: '✅ Ish qabul qilindi. Bir-biringizga baho qo‘ying!' } : no;
    case 'dispute': {
      const c = CANCELLER.exec(d.dispute_note || '');
      const reopen = st === 'cancelled' && c && c[1] !== me && now - new Date(d.updated_at || 0).getTime() < REOPEN_D * 24 * HOURS;
      if (![...WORKING, ...CHECKING, 'paying'].includes(st) && !reopen) return no;
      if (n.length < 10) return { error: 'Muammoni yozing (kamida 10 belgi)', code: 400 };
      return { to: 'dispute', set: { dispute_note: n }, say: '⚖️ ' + who + ' nizo ochdi. Admin ikkala tomonni ko‘rib chiqadi.' };
    }
    default: return { error: 'Noma’lum amal', code: 400 };
  }
}
const autoDue = (d, now = Date.now()) => d.status === 'delivered' && !!d.delivered_at && now - new Date(d.delivered_at).getTime() > AUTO_DONE_H * HOURS;
/** Ekranda qaysi tugmalar chiqadi — server aytadi, telefon o'ylab topmaydi */
function can(d, uid, now) {
  const long = 'xxxxxxxxxxxxxxx';
  return ['accept', 'decline', 'deliver', 'done', 'revise', 'cancel', 'dispute'].filter(a => !deal(d, uid, a, long, now).error);
}

// ---------- 3) Ishonch ----------
/** Baho reytingga qo'shiladimi? Sharh har doim ko'rinadi, lekin yulduz faqat haqiqiy ishdan sanaladi. */
function counts({ deal: d, msgsA, msgsB, earlier, now = Date.now() }) {
  if (earlier) return { ok: false, why: 'bu odamni avval ham baholagansiz' };
  if (!(msgsA >= 1 && msgsB >= 1)) return { ok: false, why: 'chatda ikki tomon ham yozishmagan' };
  if (now - new Date(d.created_at).getTime() < HOURS) return { ok: false, why: 'kelishuv 1 soatdan ham tez yopilgan' };
  return { ok: true, why: '' };
}

// ---------- 4) ✔ belgisi ----------
const ig = p => String((p && p.socials && p.socials.ig) || '').toLowerCase();
/** Tasdiqlangan odam ismini yoki Instagram'ini boshqasiga almashtirsa — qayta tasdiqlaydi */
function identityChanged(old, next) {
  if (!old || !old.verified) return false;
  if (flat(old.name).replace(/\s+/g, ' ').trim() !== flat(next.name).replace(/\s+/g, ' ').trim()) return true;
  const was = String(old.ig_handle || ig(old)).toLowerCase(), now = ig(next);
  return !!(now && was && now !== was) || !!(now && !was && ig(old) !== now);
}

module.exports = { PAID, banned, judge, deal, can, autoDue, counts, identityChanged, OPEN, WORKING, CHECKING, AUTO_DONE_H, flat };
