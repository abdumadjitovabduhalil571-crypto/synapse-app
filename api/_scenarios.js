// SYNAPSE — professional senariylar (qo'lda yozilgan, har biri to'liq rejalashtirilgan).
// Faqat serverda saqlanadi; tekin foydalanuvchiga faqat ro'yxat ko'rinadi.

const STYLES = [
  { id: '0', name: 'Sinematik' },
  { id: '1', name: 'Dinamik' },
  { id: '2', name: 'Minimalistik' },
];

const CATS = [
  { id: 'restoran', name: 'Restoran' },
  { id: 'kofe', name: 'Kofe-shop' },
  { id: 'barber', name: 'Barbershop' },
  { id: 'kiyim', name: 'Kiyim do‘koni' },
  { id: 'fitnes', name: 'Fitnes klub' },
  { id: 'avto', name: 'Avto detailing' },
  { id: 'uy', name: 'Ko‘chmas mulk' },
  { id: 'yangilik', name: 'Yangiliklar' },
];

// shots: [soniya, nima bo‘ladi, kamera, ekrandagi matn] — vaqt kodlari avtomatik hisoblanadi
function timeline(shots) {
  let at = 0;
  return shots.map(([sec, what, cam, text]) => {
    const a = at, b = at + sec; at = b;
    const f = v => Math.floor(v / 60) + ':' + String(v % 60).padStart(2, '0');
    return { t: f(a) + '–' + f(b), what, cam, text };
  });
}

const BASE = [
  {
    title: 'Restoran: kechki zal — oldin / keyin', cat: 'restoran', style: '0', dur: 20, diff: 'Oson',
    format: 'Oldin / keyin', goal: 'Bo‘sh zal va to‘ldirilgan zalni solishtirib, restoranga kelish istagini uyg‘otish.',
    audience: 'oilalar va do‘stlar guruhi, 20–40 yosh', location: 'restoran zali — kechki iliq chiroqlar (3000K)',
    cast: 'oshpaz, ofitsiant, 2 mehmon', props: ['chiroyli likop', 'yog‘och taxta', 'bug‘ chiqayotgan taom'],
    equipment: ['Telefon (4K, 30 kadr/s)', 'Shtativ', 'Petlichka mikrofon'], light: 'kechki iliq chiroqlar, 3000K',
    music: 'yumshoq ambient yoki jazz', variant: 'Sinematik · 20 s',
    shots: [
      [3, 'Bo‘sh stol, yorug‘ tarelka yaqin planda. Ekranda katta raqam: “0 mehmon”', 'statik, ko‘z darajasida', '“Oldin…”'],
      [4, 'Ofitsiant chiroqlarni yoqadi, mehmonlar kiradi, stol to‘lib boradi', 'sekin dolly orqaga', ''],
      [5, 'Oshpaz taomni bezaydi, bug‘ ko‘tariladi, qo‘l harakati yaqin planda', 'makro, 60 kadr/s slow-mo', '“Keyin: 40 mehmon”'],
      [4, 'Mehmonlar kulib taomdan tatib ko‘radi', 'o‘rta plan, panorama', ''],
      [4, 'Logotip va manzil tasvir ustiga chiqadi', 'statik', 'Rezervatsiya: +998 __'],
    ],
  },
  {
    title: 'Kofe-shop: qahva tayyorlash (ASMR)', cat: 'kofe', style: '1', dur: 25, diff: 'O‘rta',
    format: 'Jarayon, ASMR', goal: 'Tayyorlash jarayonining tovushi va ritmi orqali sifatni his qildirish.',
    audience: 'yoshlar, kofe ixlosmandlari, 18–30 yosh', location: 'kofe-shop peshtaxtasi, tabiiy yorug‘lik',
    cast: 'barista (qo‘llar kadrda)', props: ['espresso mashina', 'qahva donalari', 'oq chashka', 'tarvuz rangli pardoz'],
    equipment: ['Telefon (4K, 60 kadr/s)', 'Makro obyektiv', 'Lavalier mikrofon'], light: 'tabiiy kunduzgi yorug‘lik',
    music: 'trend lo‘-fi beat', variant: 'Jarayon · ASMR · 25 s',
    shots: [
      [4, 'Qahva donalari tushadi, yaqin plan', 'makro, sekin', '“Donadan boshlanadi”'],
      [5, 'Qahva maydalanadi, tovush eshitiladi', 'yuqoridan', ''],
      [6, 'Espresso oqimi chashkaga tushadi', 'makro, 60 kadr/s', '“18 soniyada”'],
      [5, 'Sut ko‘pirtiriladi, latte naqshi chiqadi', 'yon tomondan', ''],
      [5, 'Chashka stolga qo‘yiladi, logotip paydo bo‘ladi', 'statik', 'Bugun — 10% chegirma'],
    ],
  },
  {
    title: 'Barbershop: soch oldin / keyin', cat: 'barber', style: '1', dur: 25, diff: 'O‘rta',
    format: 'Oldin / keyin, tezkor kesish', goal: 'Natijani ko‘rsatib, bron qilish istagini kuchaytirish.',
    audience: 'erkaklar, 18–40 yosh', location: 'barbershop — kontrast yoritish, qora devor',
    cast: 'barber, mijoz', props: ['soch qaychisi', 'mashinka', 'ko‘zgu', 'tarash cho‘tkasi'],
    equipment: ['Telefon (4K, 30 kadr/s)', 'Ring-chiroq', 'Shtativ'], light: 'kontrastli, yon yoritish',
    music: 'trap / drill beat', variant: 'Oldin · keyin · 25 s',
    shots: [
      [4, 'Mijoz kreslo’da, soch oldingi holatda, yaqin plan', 'statik', '“Oldin”'],
      [6, 'Mashinka va qaychi ritmi, tezkor kesish', 'dinamik, ikki kamera', ''],
      [5, 'Soqol tuzatiladi, chiziqlar aniq', 'makro', ''],
      [6, 'Mijoz ko‘zguga qaraydi, yuzida tabassum', 'o‘rta plan', '“Keyin”'],
      [4, 'Bron tugmasi va manzil', 'statik', 'Bron: @username'],
    ],
  },
  {
    title: 'Kiyim do‘koni: yangi kolleksiya e’loni', cat: 'kiyim', style: '2', dur: 20, diff: 'Oson',
    format: 'Mahsulot e’loni', goal: 'Yangi kolleksiyani bir kadrda ko‘rsatib, do‘konga tashrif buyurishga undash.',
    audience: 'yosh ayollar va erkaklar, 18–35 yosh', location: 'do‘kon ichki qismi, oq devor',
    cast: 'model (1 kishi)', props: ['palto', 'oq ko‘ylak', 'sumka'],
    equipment: ['Telefon (4K, 30 kadr/s)', 'Shtativ'], light: 'yumshoq oq yoritish',
    music: 'minimal pianino', variant: 'Minimalistik · 20 s',
    shots: [
      [4, 'Bo‘sh oq fon, kiyim asta paydo bo‘ladi', 'statik', ''],
      [4, 'Model yuradi, mato harakati ko‘rinadi', 'sekin panorama', ''],
      [4, 'Kiyim detali: tugma, tikuv, mato', 'makro', '“Yangi kolleksiya”'],
      [4, 'Model kadrdan chiqadi, do‘kon nomi paydo bo‘ladi', 'statik', ''],
      [4, 'Manzil va ish vaqti', 'statik', 'Bugun do‘konimizda'],
    ],
  },
  {
    title: 'Fitnes klub: birinchi mashg‘ulot', cat: 'fitnes', style: '1', dur: 25, diff: 'O‘rta',
    format: 'Motivatsiya, tezkor kesmalar', goal: 'Klubga birinchi tashrifni oson va qiziqarli ko‘rsatish.',
    audience: 'boshlovchilar, 18–35 yosh', location: 'fitnes zali — kuchli yoritish',
    cast: 'trener, 2 mijoz', props: ['shtanga', 'gantel', 'sekundomer'],
    equipment: ['Telefon (4K, 60 kadr/s)', 'Gimbal', 'Ring-chiroq'], light: 'kuchli oq yoritish',
    music: 'energetik elektron beat', variant: 'Dinamik · tez kesma · 25 s',
    shots: [
      [4, 'Kirish eshigi, zalga qadam', 'dolly oldinga', '“Birinchi qadam”'],
      [5, 'Trener ko‘rsatma beradi, mashq boshlanadi', 'o‘rta plan', ''],
      [6, 'Shtanga, gantel, ter — tezkor kesmalar', 'ritmga montaj', ''],
      [5, 'Mijoz natija bilan tabassum qiladi', 'yaqin plan', '“Siz ham shu yerdasiz”'],
      [5, 'Sinov mashg‘uloti va manzil', 'statik', 'Bepul sinov: @klub'],
    ],
  },
  {
    title: 'Avto detailing: studiya natijasi', cat: 'avto', style: '0', dur: 30, diff: 'Murakkab',
    format: 'Natija oldin, keyin, sinematik', goal: 'Mashinaning sifatli tozalanishini sinematik tarzda ko‘rsatish.',
    audience: 'avtomobil egalari, 25–50 yosh', location: 'yopiq studiya — soyali, yumshoq yoritish',
    cast: 'detailer (qo‘llar kadrda)', props: ['ko‘pik purkagich', 'mikrofibra latta', 'polirovka mashinasi'],
    equipment: ['Telefon (4K, 60 kadr/s)', 'Slider', 'Shtativ'], light: 'soyali, yumshoq yoritish',
    music: 'orkestr, sekin crescendo', variant: 'Sinematik · natija · 30 s',
    shots: [
      [5, 'Iflos mashina, yaqin plan', 'statik', '“Oldin”'],
      [6, 'Ko‘pik qatlami, sekin yuvish', 'slider, yon tomondan', ''],
      [7, 'Polirovka, sirt yorishadi', 'makro, 60 kadr/s', ''],
      [6, 'Mashina to‘liq ko‘rinadi, tomchi yerga tushadi', 'orqadan panorama', '“Keyin”'],
      [6, 'Logotip va xizmatlar ro‘yxati', 'statik', 'Yozilish: +998 __'],
    ],
  },
  {
    title: 'Ko‘chmas mulk: xonadon taqdimoti', cat: 'uy', style: '2', dur: 30, diff: 'O‘rta',
    format: 'Taqdimot, tur', goal: 'Xonadonning qulayligini ko‘rsatib, ko‘rishga yozilishga undash.',
    audience: 'oila va yosh juftliklar, 25–45 yosh', location: 'bo‘sh xonadon — kunduzgi tabiiy yorug‘lik',
    cast: 'agent (ovozsiz, qo‘llar kadrda)', props: ['kalit', 'bo‘sh stol', 'gul'],
    equipment: ['Telefon (4K, 30 kadr/s)', 'Gimbal', 'Ko‘rgazma uchun kichik chiroq'], light: 'tabiiy kunduzgi yorug‘lik',
    music: 'minimal pianino', variant: 'Minimalistik · tur · 30 s',
    shots: [
      [5, 'Kirish eshigi, kalit buriladi', 'statik', '“Uyga xush kelibsiz”'],
      [7, 'Mehmonxona bo‘ylab sekin yurish', 'gimbal, oldinga', ''],
      [6, 'Oshxona va derazadan ko‘rinish', 'panorama', '“Kvadrat: 85 m²”'],
      [6, 'Yotoqxona va yorug‘lik detali', 'makro, sekin', ''],
      [6, 'Narx, manzil, ko‘rish uchun qo‘ng‘iroq', 'statik', 'Ko‘rish: +998 __'],
    ],
  },
  {
    title: 'Yangilik: yangi xizmat e’loni', cat: 'yangilik', style: '1', dur: 20, diff: 'Oson',
    format: 'Yangilik e’loni, tezkor', goal: 'Yangi xizmatni qisqa va aniq e’lon qilish.',
    audience: 'mijozlar va obunachilar, 18–45 yosh', location: 'ofis yoki studiya — toza fon',
    cast: 'ma’ruzachi (1 kishi)', props: ['ekran', 'logotip kartasi'],
    equipment: ['Telefon (4K, 30 kadr/s)', 'Shtativ', 'Petlichka mikrofon'], light: 'toza, teng yoritish',
    music: 'tezkor yangilik ritmi', variant: 'Yangilik · tezkor · 20 s',
    shots: [
      [3, 'Ekranda “YANGILIK” yozuvi paydo bo‘ladi', 'statik', 'YANGILIK'],
      [5, 'Ma’ruzachi xizmat nomini aytadi', 'o‘rta plan', 'Yangi xizmat'],
      [5, 'Xizmatning asosiy 3 ta afzalligi ketma-ket chiqadi', 'statik, grafik', '1) … 2) … 3) …'],
      [4, 'Ma’ruzachi tabassum bilan murojaat qiladi', 'yaqin plan', ''],
      [3, 'Logotip va havola', 'statik', 'Batafsil: havola'],
    ],
  },
];

const LIST = BASE.map((s, i) => ({ ...s, id: i + 1, shots: timeline(s.shots) }));
const TOTAL = LIST.length;

function list({ cat = '', style = '', q = '', page = 0, size = 40 } = {}) {
  q = String(q || '').toLowerCase().trim();
  const items = LIST.filter(s =>
    (!cat || s.cat === cat) &&
    (style === '' || s.style === String(style)) &&
    (!q || (s.title + ' ' + s.variant + ' ' + s.format).toLowerCase().includes(q)))
    .map(s => ({ id: s.id, title: s.title, variant: s.variant, dur: s.dur, diff: s.diff, catId: s.cat }));
  const pageItems = items.slice(page * size, page * size + size);
  return { total: items.length, page, items: pageItems };
}

const CAT_TAGS = {
  restoran: ['#restoran', '#taom', '#kafe', '#toshkent'], kofe: ['#kofe', '#coffee', '#barista', '#kofeshop'],
  barber: ['#barbershop', '#soch', '#erkaklar', '#stil'], kiyim: ['#moda', '#kiyim', '#kolleksiya', '#yangikolleksiya'],
  fitnes: ['#fitnes', '#sport', '#mashqulot', '#zal'], avto: ['#detailing', '#avto', '#tozalash', '#studiya'],
  uy: ['#uy', '#kochmasmulk', '#xonadon', '#taqdimot'], yangilik: ['#yangilik', '#xizmat', '#elon', '#news'],
};
const CAT_CTA = {
  restoran: 'Stol bron qilish: SYNAPSE botida', kofe: 'Bugungi maxsus taklif: botda', barber: 'Bron qilish: botda',
  kiyim: 'Kolleksiyani ko‘rish: botda', fitnes: 'Bepul sinov mashg‘uloti: botda', avto: 'Yozilish: botda',
  uy: 'Ko‘rishga yozilish: botda', yangilik: 'Batafsil ma’lumot: botda',
};
const BUDGET = {
  restoran: '300 000 – 800 000 so‘m', kofe: '200 000 – 500 000 so‘m', barber: '200 000 – 500 000 so‘m',
  kiyim: '400 000 – 1 000 000 so‘m', fitnes: '300 000 – 700 000 so‘m', avto: '400 000 – 900 000 so‘m',
  uy: '500 000 – 1 200 000 so‘m', yangilik: '150 000 – 400 000 so‘m',
};
const STYLE_EDIT = {
  '0': ['Rang: kino LUT, kontrast yuqori', 'Tempo: sekin kesmalar (2–3 s)', 'Musiqa: ritmga moslash', 'Matn: oq, yumshoq soya'],
  '1': ['Tez kesmalar (0,5–1 s)', 'Zoom va sakrash effektlari', 'Trend musiqa ritmiga montaj', 'Matn: katta, rangli'],
  '2': ['Och ranglar, bo‘sh joy ko‘p', 'Sekin harakat, pauzalar', 'Yumshoq pianino', 'Matn: kichik, toza shrift'],
};

function get(id) {
  id = Math.floor(Number(id));
  const s = LIST.find(x => x.id === id);
  if (!s) return null;
  const { style, cat, ...rest } = s;
  return {
    ...rest,
    catId: cat,
    cat: (CATS.find(c => c.id === cat) || {}).name,
    style: (STYLES.find(x => x.id === style) || {}).name,
    setting: s.location.split(' — ')[0],
    hook: s.shots[0].text || 'Birinchi kadr diqqatni tortadi',
    edit: STYLE_EDIT[style] || STYLE_EDIT['1'],
    caption: s.title + '. ' + s.goal,
    cta: CAT_CTA[cat] || 'Batafsil: botda',
    tags: CAT_TAGS[cat] || ['#synapse'],
    budget: BUDGET[cat] || '—',
    time: Math.ceil(s.shots.length * 0.5 + 2) + ' soat (syomka + montaj)',
    checklist: ['Joy va yoritish oldindan sinab ko‘rilgan', 'Aktyor va rekvizit tayyor', 'Har bir kadr uchun kamera rejimi belgilangan', 'Matn va logotip tayyor', 'Ovoz sifati tekshirilgan'],
  };
}

module.exports = { TOTAL, CATS, STYLES, list, get };
