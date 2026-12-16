// SYNAPSE (api/_scenarios.js) — 1000 ta syomka senariysi generatori (server tomonida, mijozga ochiq yuborilmaydi)
// 25 ta soha x 40 ta format = 1000 ta senariy. Har biri: g'oya, kadrlar ro'yxati (soniyagacha),
// joy, aktyorlar, rekvizit, texnika, yorug'lik, ovoz, montaj, matn, CTA, xeshteg, byudjet, vaqt.

const NICHES = [
  { id: 'restoran', name: 'Restoran va kafe', hero: 'signatur taom', place: 'restoran zali va oshxona', props: ['chiroyli likop', 'yog\'och taxta', 'zira va ko\'katlar', 'bug\' chiqib turgan qozon'], cast: 'oshpaz, ofitsiant, 2 mehmon', aud: 'oilalar va do\'stlar guruhi, 20–40 yosh', light: 'iliq 3200K, stol ustidan yumshoq yorug\'lik', music: 'jazz-lounge yoki zamonaviy milliy ritm', tag: 'restoran' },
  { id: 'kofe', name: 'Kofe-shop', hero: 'latte-art kofe', place: 'kofe-shop peshtaxtasi', props: ['keramik chashka', 'kofe donlari', 'kruassan', 'sut ko\'pirtirgich'], cast: 'barista, 1 mijoz', aud: 'talabalar va ofis xodimlari, 18–35', light: 'deraza yorug\'ligi + iliq lampa', music: 'lo-fi beat', tag: 'kofe' },
  { id: 'kiyim', name: 'Kiyim brendi', hero: 'yangi kolleksiya kiyimi', place: 'shou-rum yoki shahar ko\'chasi', props: ['veshalka', 'brend yorlig\'i', 'oyna', 'qadoq qutisi'], cast: 'model, stilist', aud: 'moda kuzatuvchilari, 16–30', light: 'oltin soat (quyosh botishi) yoki softboks', music: 'fashion house / phonk', tag: 'fashion' },
  { id: 'gozallik', name: 'Go\'zallik saloni', hero: 'manikyur yoki pardoz natijasi', place: 'salon ish joyi', props: ['lak to\'plami', 'halqa chiroq', 'cho\'tkalar', 'gul'], cast: 'usta, mijoz', aud: 'ayollar, 18–40', light: 'halqa chiroq 5600K, oq fon', music: 'yengil pop', tag: 'beauty' },
  { id: 'barber', name: 'Barbershop', hero: 'erkaklar soch turmagi', place: 'barber kreslosi', props: ['qaychi', 'trimmer', 'taroq', 'sochiq'], cast: 'barber, mijoz', aud: 'erkaklar, 16–40', light: 'kontrast, yon tomondan qattiq yorug\'lik', music: 'hip-hop instrumental', tag: 'barber' },
  { id: 'fitnes', name: 'Fitnes zal', hero: 'mashg\'ulot natijasi', place: 'trenajyor zali', props: ['gantel', 'sochiq', 'shaker', 'sekundomer'], cast: 'trener, mijoz', aud: 'sport bilan shug\'ullanuvchilar, 18–40', light: 'sovuq 5600K + neon aksent', music: 'energetik EDM', tag: 'fitness' },
  { id: 'avto', name: 'Avto detailing', hero: 'yaltiroq tozalangan mashina', place: 'detailing boks', props: ['ko\'pik purkagich', 'mikrofibra', 'polirovka mashinasi', 'suv'], cast: 'usta, mashina egasi', aud: 'avtomobil egalari, 20–45', light: 'uzun LED panellar, qorong\'i fon', music: 'deep bass', tag: 'avto' },
  { id: 'uy', name: 'Ko\'chmas mulk', hero: 'sotuvdagi xonadon', place: 'yangi kvartira', props: ['kalit', 'shartnoma papkasi', 'gul', 'kofe stoli'], cast: 'rieltor, oila', aud: 'uy qidirayotgan oilalar, 25–45', light: 'tabiiy kunduzgi yorug\'lik, barcha chiroqlar yoniq', music: 'ilhomli pianino', tag: 'uy' },
  { id: 'talim', name: 'O\'quv markazi', hero: 'dars va natija', place: 'sinf xonasi', props: ['doska', 'daftar', 'sertifikat', 'noutbuk'], cast: 'ustoz, 2–3 o\'quvchi', aud: 'o\'quvchilar va ota-onalar, 14–30', light: 'yorug\', tekis softboks', music: 'motivatsion beat', tag: 'talim' },
  { id: 'mebel', name: 'Mebel do\'koni', hero: 'divan yoki oshxona garnituri', place: 'mebel shou-rumi', props: ['yostiqlar', 'pled', 'stol lampasi', 'o\'lchov lentasi'], cast: 'sotuvchi, juftlik', aud: 'yangi uy egalari, 25–50', light: 'iliq interyer yorug\'ligi', music: 'chill house', tag: 'mebel' },
  { id: 'gul', name: 'Gul do\'koni', hero: 'buket', place: 'gul do\'koni stoli', props: ['qaychi', 'lenta', 'qog\'oz o\'ram', 'otkritka'], cast: 'florist, xaridor yigit', aud: 'sovg\'a qidiruvchilar, 18–45', light: 'yumshoq tabiiy yorug\'lik', music: 'romantik akustika', tag: 'gullar' },
  { id: 'tort', name: 'Shirinlik va tortlar', hero: 'buyurtma tort', place: 'qandolat sexi', props: ['krem qopi', 'aylanuvchi stend', 'mevalar', 'quti'], cast: 'qandolatchi, buyurtmachi', aud: 'bayram tayyorlayotganlar, 20–45', light: 'yumshoq pastel, oq fon', music: 'yengil pop', tag: 'tort' },
  { id: 'texno', name: 'Elektronika do\'koni', hero: 'smartfon yoki gadjet', place: 'do\'kon vitrinasi', props: ['quti', 'zaryadlovchi', 'stend', 'qora mato'], cast: 'sotuvchi-konsultant, xaridor', aud: 'texnika ishqibozlari, 16–35', light: 'qora fon, kontur RGB yorug\'lik', music: 'futuristik synth', tag: 'gadjet' },
  { id: 'sayohat', name: 'Sayohat agentligi', hero: 'tur paket', place: 'ofis va aeroport/manzil kadrlari', props: ['pasport muqovasi', 'chamadon', 'xarita', 'ko\'zoynak'], cast: 'menejer, sayohatchi juftlik', aud: 'ta\'tilni rejalashtiruvchilar, 22–45', light: 'yorqin kunduzgi', music: 'upbeat tropical', tag: 'sayohat' },
  { id: 'toy', name: 'To\'yxona va event', hero: 'bezatilgan zal', place: 'banket zali', props: ['sham', 'gul kompozitsiyasi', 'dasturxon', 'chiroq girlyandasi'], cast: 'event-menejer, dekorator', aud: 'kelin-kuyovlar va oilalar, 20–40', light: 'iliq ambient + sahna chiroqlari', music: 'sinematik orkestr', tag: 'toy' },
  { id: 'foto', name: 'Fotostudiya', hero: 'professional suratga olish', place: 'studiya fon qog\'ozi oldida', props: ['kamera', 'softboks', 'reflektor', 'stul'], cast: 'fotograf, model', aud: 'portret va kontent kerak bo\'lganlar, 18–40', light: 'studiya impuls + modelling light', music: 'stylish beat', tag: 'fotostudiya' },
  { id: 'atir', name: 'Parfyumeriya', hero: 'atir flakoni', place: 'vitrina yoki marmar stol', props: ['flakon', 'gul barglari', 'oyna', 'suv tomchilari'], cast: 'konsultant, mijoz', aud: 'sovg\'a va o\'zi uchun xaridorlar, 18–45', light: 'orqadan kontur yorug\'lik, qora fon', music: 'nafis ambient', tag: 'atir' },
  { id: 'qurilish', name: 'Qurilish mollari', hero: 'material yoki asbob', place: 'ombor/do\'kon', props: ['dril', 'kafel', 'o\'lchov lentasi', 'kaska'], cast: 'usta, xaridor', aud: 'ta\'mir qilayotganlar, 25–55', light: 'kuchli tekis LED', music: 'ritmik industrial', tag: 'qurilish' },
  { id: 'fastfood', name: 'Fast-food va yetkazib berish', hero: 'burger yoki lavash', place: 'oshxona va kuryer mashinasi', props: ['qadoq', 'sous', 'kartoshka fri', 'termo-sumka'], cast: 'oshpaz, kuryer, mijoz', aud: 'yoshlar, 14–30', light: 'yorqin, to\'yingan ranglar', music: 'tez hip-hop', tag: 'fastfood' },
  { id: 'it', name: 'IT va startap', hero: 'ilova yoki servis', place: 'ofis/kovorking', props: ['noutbuk', 'telefon ekrani', 'stiker', 'kofe'], cast: 'asoschi, dasturchi', aud: 'tadbirkorlar va yoshlar, 18–35', light: 'ekran yorug\'ligi + sovuq LED', music: 'tech house', tag: 'startap' },
  { id: 'kitob', name: 'Kitob do\'koni', hero: 'tavsiya etilgan kitob', place: 'kitob javonlari orasi', props: ['kitob', 'xatcho\'p', 'choy', 'pled'], cast: 'sotuvchi, kitobxon', aud: 'kitobxonlar, 16–40', light: 'iliq, kitob javoniga yon yorug\'lik', music: 'pianino lo-fi', tag: 'kitob' },
  { id: 'bolalar', name: 'Bolalar o\'yinchoqlari', hero: 'o\'yinchoq', place: 'o\'yin xonasi', props: ['konstruktor', 'gilam', 'quti', 'shar'], cast: 'ota-ona, bola (ota-ona roziligi bilan)', aud: 'yosh ota-onalar, 25–40', light: 'yorqin, yumshoq', music: 'quvnoq ukulele', tag: 'bolalar' },
  { id: 'osh', name: 'Milliy taomlar (osh markazi)', hero: 'to\'y oshi', place: 'qozon yonida', props: ['katta qozon', 'kafgir', 'sabzi', 'lagan'], cast: 'oshpaz, mehmonlar', aud: 'oilalar va ish odamlari, 20–60', light: 'tabiiy kunduzgi + olov', music: 'milliy cholg\'u remiks', tag: 'osh' },
  { id: 'hunar', name: 'Hunarmandchilik', hero: 'qo\'lda yasalgan buyum', place: 'ustaxona', props: ['kulolchilik charxi', 'bo\'yoq', 'cho\'tka', 'tayyor buyum'], cast: 'usta, sayyoh-xaridor', aud: 'sayyohlar va san\'at ishqibozlari, 20–60', light: 'deraza yorug\'ligi, chang zarralari', music: 'etno ambient', tag: 'hunarmand' },
  { id: 'brend', name: 'Shaxsiy brend (ekspert/bloger)', hero: 'ekspert maslahati', place: 'uy studiyasi yoki ofis', props: ['mikrofon', 'daftar', 'kofe', 'noutbuk'], cast: 'ekspertning o\'zi', aud: 'shu soha bilan qiziquvchilar, 18–40', light: 'key light 45°, fon orqasida aksent', music: 'minimal beat', tag: 'shaxsiybrend' }
];

// Har bir format: nom, davomiylik (s), qiyinlik (1–3), g'oya, kadrlar [boshlanish, tugash, kadr, kamera, ekrandagi matn]
const F = [
  ['Oldin / Keyin', 20, 1, 'Muammo holatini ko\'rsatib, bitta o\'tish bilan natijani ochish.', [
    [0, 2, 'Muammo holati yaqin planda ({p0} bilan)', 'statik, ko\'z darajasida', '"Oldin…"'],
    [2, 3, 'Qo\'l bilan kamerani yopish — o\'tish', 'kameraga tomon harakat', ''],
    [3, 12, '{hero} — natija, sekin aylanib ko\'rsatish', 'gimbal orbit 180°', '"Keyin ✨"'],
    [12, 17, 'Detallar: {p1}, {p2}', 'makro, 0.5x sekin', 'narx / muddat'],
    [17, 20, 'Logo + manzil', 'statik', 'CTA']]],
  ['Jarayon ASMR', 25, 2, 'Faqat tabiiy ovozlar bilan {hero} tayyorlanish jarayoni.', [
    [0, 2, 'Eng "ovozli" lahza: {p0} bilan ish', 'makro, mikrofon yaqin', ''],
    [2, 10, '3 ta qisqa bosqich, har biri 2–3 s', 'yuqoridan (top-down)', ''],
    [10, 18, 'Yakuniy tegish, {p1}', 'sekin zoom-in', ''],
    [18, 25, 'Tayyor {hero} — to\'liq kadr', 'statik, kontur yorug\'lik', 'nomi + narx']]],
  ['POV: siz mijozsiz', 18, 1, 'Mijoz ko\'zi bilan {place}ga kirish va xizmatni olish.', [
    [0, 2, 'Eshik ochiladi (birinchi shaxs)', 'telefon ko\'krak darajasida', '"POV: siz bizga keldingiz"'],
    [2, 7, 'Xodim salomlashadi, kameraga qaraydi', 'qo\'lda, yengil yurish', ''],
    [7, 14, '{hero} sizga uzatiladi', 'birinchi shaxs, qo\'l kadrda', ''],
    [14, 18, 'Mamnun reaksiya', 'statik', 'manzil + CTA']]],
  ['Kulisa ortida', 30, 1, 'Mijoz ko\'rmaydigan tayyorgarlik jarayoni.', [
    [0, 3, 'Ish boshlanishi: chiroqlar yoqiladi', 'keng plan', '"Hech kim ko\'rmaydigan qism"'],
    [3, 15, 'Jamoa ishi montaj nariyida (5 ta 2 s kadr)', 'qo\'lda, harakatda', ''],
    [15, 25, '{p0} va {p1} bilan detal ish', 'makro', ''],
    [25, 30, 'Tayyor natija va jamoa', 'keng plan', 'CTA']]],
  ['Bir kun ichida', 35, 2, '{cast} hayotidan bir kun — ertalabdan kechgacha.', [
    [0, 3, 'Soat ko\'rsatkichi + ish joyi ochilishi', 'statik', '"07:30"'],
    [3, 12, 'Tayyorgarlik, {p0}', 'timelapse', 'vaqt belgilari'],
    [12, 25, 'Eng qizg\'in payt: mijozlar bilan', 'qo\'lda, jump-cut', ''],
    [25, 32, 'Kun yakuni, {hero}', 'sekin plan', ''],
    [32, 35, 'Logo', 'statik', 'CTA']]],
  ['Top-3 sir', 30, 1, 'Soha bo\'yicha 3 ta foydali sir — ishonch qozonish.', [
    [0, 2, 'Ekspert kameraga qaraydi', 'o\'rta plan', '"Buni 99% bilmaydi"'],
    [2, 10, 'Sir №1 + vizual misol ({p0})', 'kesma kadr', '1️⃣'],
    [10, 18, 'Sir №2 + vizual misol ({p1})', 'kesma kadr', '2️⃣'],
    [18, 27, 'Sir №3 — eng kuchlisi', 'yaqin plan', '3️⃣'],
    [27, 30, 'Saqlab qo\'yishga chaqiriq', 'o\'rta plan', '"Saqlab qo\'ying"']]],
  ['Xato vs To\'g\'ri', 22, 1, 'Ko\'p uchraydigan xatoni ko\'rsatib, to\'g\'ri yo\'lni berish.', [
    [0, 2, 'Qizil ❌ ramka, xato harakat', 'statik', '"Xato"'],
    [2, 9, 'Xato oqibati', 'yaqin plan', ''],
    [9, 11, 'Yashil ✅ ga o\'tish (swipe)', '', '"To\'g\'ri"'],
    [11, 19, 'To\'g\'ri usul, {hero}', 'gimbal', ''],
    [19, 22, 'Xulosa', 'o\'rta plan', 'CTA']]],
  ['Nega bu narx?', 30, 1, 'Narx tarkibini ochiq tushuntirib, e\'tirozni yo\'qotish.', [
    [0, 2, '{hero} va narx yorlig\'i', 'yaqin', '"Nega shuncha turadi?"'],
    [2, 20, '4 ta tarkibiy qism: material, ish, vaqt, kafolat', 'har biri 4 s kesma', 'har biriga raqam'],
    [20, 27, 'Arzon muqobil bilan farq', 'split-screen', ''],
    [27, 30, 'Narx + bonus', 'statik', 'CTA']]],
  ['Mijoz reaksiyasi', 15, 1, 'Natijani ko\'rgan mijozning haqiqiy hayajoni.', [
    [0, 3, 'Mijozning ko\'zi yopiq / orqasi o\'girilgan', 'yaqin plan yuz', '"Natijani ko\'rmagan"'],
    [3, 9, 'Ochilish lahzasi — reaksiya', 'yuzga yaqin, 2 kamera bo\'lsa yaxshi', ''],
    [9, 13, '{hero} kadrda', 'orbit', ''],
    [13, 15, 'Rahmat aytishi', 'o\'rta', 'CTA']]],
  ['Snap-o\'tish', 12, 2, 'Barmoq chertishi bilan bir zumda o\'zgarish (trend).', [
    [0, 4, 'Oddiy holat, kameraga qarab chertish', 'tripod, kadr qimirlamaydi!', ''],
    [4, 4, 'Kesma aynan chertish kadrida', '', ''],
    [4, 10, 'Xuddi shu poza, {hero} bilan', 'tripod, bir xil kadr', ''],
    [10, 12, 'Logo', '', 'CTA']]],
  ['Ko\'cha so\'rovi', 40, 2, 'Odamlardan soha haqida savol — tabiiy kontent.', [
    [0, 2, 'Mikrofon bilan yaqinlashish', 'qo\'lda', 'Savol matni'],
    [2, 28, '4–5 ta qiziq javob', 'o\'rta plan, 2 s pauzalar kesiladi', 'javob subtitrlari'],
    [28, 36, 'To\'g\'ri javob + {hero}', 'kesma', ''],
    [36, 40, 'Sovg\'a topshirish', 'o\'rta', 'CTA']]],
  ['Mini-serial: 1-qism', 45, 3, 'Davomli hikoya — obunachini keyingi qismga ushlab qolish.', [
    [0, 3, 'Intriga: noodatiy vaziyat {place}da', 'kinematik keng', '"1-qism"'],
    [3, 20, 'Qahramonlar tanishuvi ({cast})', 'dialog, ikki plan', 'subtitr'],
    [20, 38, 'Muammo kuchayadi, {p0} muhim rol', 'yaqin planlar', ''],
    [38, 45, 'Cliffhanger — hal bo\'lmagan joyda kesish', 'tez zoom', '"Davomi ertaga"']]],
  ['Asoschi hikoyasi', 45, 2, 'Biznes qanday boshlangani — his-tuyg\'u va ishonch.', [
    [0, 3, 'Asoschi eski rasm/joyga qaraydi', 'yelka ortidan', '"Hammasi 1 stoldan boshlangan"'],
    [3, 25, 'Qiyinchiliklar haqida 3 gap', 'intervyu, 45° yorug\'lik', 'subtitr'],
    [25, 40, 'Hozirgi holat: jamoa, {place}', 'b-roll', ''],
    [40, 45, 'Mijozlarga rahmat', 'yaqin', 'CTA']]],
  ['Stress-test', 25, 2, '{hero} sifatini ekstremal sinov bilan isbotlash.', [
    [0, 2, 'Sinov e\'loni', 'o\'rta', '"Chidaydimi?"'],
    [2, 15, 'Sinov jarayoni ({p0})', 'sekin harakat 60fps', 'taymer'],
    [15, 22, 'Natija yaqin planda', 'makro', '✅'],
    [22, 25, 'Kafolat haqida', 'statik', 'CTA']]],
  ['Timelapse', 15, 1, 'Uzoq jarayonni 15 soniyada.', [
    [0, 12, '{place}da to\'liq jarayon', 'tripod, 1 kadr/2 s', 'soat ko\'rsatkichi'],
    [12, 15, 'Yakuniy {hero} real tezlikda', 'statik', 'CTA']]],
  ['Unboxing', 25, 1, 'Qadoqni ochish — premium his.', [
    [0, 3, 'Quti stolda, qo\'llar kiradi', 'top-down', ''],
    [3, 15, 'Qatlam-qatlam ochish, ovozlar', 'top-down + makro', ''],
    [15, 22, '{hero} birinchi bor ko\'rinadi', 'sekin ko\'tarish', ''],
    [22, 25, 'Narx/buyurtma', 'statik', 'CTA']]],
  ['Trend ovoz', 15, 1, 'Hozirgi trend audio ostida soha hazili.', [
    [0, 5, 'Trend audio 1-qismi: vaziyat', 'statik', 'hazil matni'],
    [5, 12, 'Punchline: {hero} bilan', 'jump-cut', ''],
    [12, 15, 'Logo', '', '']]],
  ['Izohga javob', 30, 1, 'Obunachining savoliga video javob — faollik oshadi.', [
    [0, 2, 'Izoh skrinshoti ekranda', 'ekran ustida yuz', 'izoh matni'],
    [2, 22, 'Javob + amaliy ko\'rsatish ({p0})', 'o\'rta + kesmalar', ''],
    [22, 30, 'Yangi savol so\'rash', 'yaqin', '"Izohda yozing"']]],
  ['Arzon vs Qimmat', 30, 2, 'Ikki variantni yonma-yon taqqoslash.', [
    [0, 2, 'Ikkita {hero} yonma-yon', 'statik', '"Farqi bormi?"'],
    [2, 22, '4 mezon bo\'yicha taqqoslash', 'split-screen', 'ball'],
    [22, 30, 'Xulosa va tavsiya', 'o\'rta', 'CTA']]],
  ['Jamoa challenji', 25, 1, 'Xodimlar o\'rtasida qiziqarli musobaqa.', [
    [0, 3, 'Shartlar e\'loni', 'keng', '"Kim tezroq?"'],
    [3, 18, 'Musobaqa ({p0} bilan)', 'qo\'lda, tez kesmalar', 'taymer'],
    [18, 25, 'G\'olib + sovrin', 'o\'rta', 'CTA']]],
  ['Mahsulot gapiradi', 20, 2, '{hero} birinchi shaxsda o\'zini tanishtiradi (ovoz orqali).', [
    [0, 3, '{hero} yaqin planda', 'sekin dolly-in', '"Salom, men…"'],
    [3, 15, 'U "eslaydi": qanday yaratilgan', 'jarayon b-roll', 'ovoz subtitri'],
    [15, 20, '"Meni olib keting"', 'statik', 'CTA']]],
  ['Bitta uzun kadr', 30, 3, 'Kesmasiz bitta plan — kinematik tasir.', [
    [0, 30, 'Eshikdan kirib {place} bo\'ylab {hero}gacha yurish, yo\'lda xodimlar harakatda', 'gimbal, oldindan 3 marta mashq', 'faqat oxirida logo']]],
  ['Makro dunyo', 15, 2, 'Ko\'z ilg\'amas detallar — sifat isboti.', [
    [0, 12, '5 ta makro kadr: tekstura, {p0}, {p1}', 'makro linza/klips, 60fps', ''],
    [12, 15, 'To\'liq {hero}', 'statik', 'CTA']]],
  ['Raqamlarda', 20, 1, 'Biznes raqamlari orqali ishonch.', [
    [0, 4, 'Raqam №1 (masalan, mijozlar soni)', 'kinetik matn', 'katta raqam'],
    [4, 12, 'Raqam №2 va №3', 'b-roll ustida', ''],
    [12, 20, '{hero} + CTA', 'statik', 'CTA']]],
  ['Plot-twist', 20, 2, 'Kutilmagan final — qayta ko\'rish ko\'payadi.', [
    [0, 10, 'Oddiy vaziyat, tomoshabin xulosa qiladi', 'o\'rta', ''],
    [10, 16, 'Kutilmagan burilish: {hero}', 'tez zoom', ''],
    [16, 20, 'Reaksiya', 'yaqin', 'CTA']]],
  ['Mijoz tarixi', 40, 2, 'Haqiqiy mijoz o\'z tajribasini aytadi.', [
    [0, 3, 'Mijoz ismi va muammosi', 'intervyu', 'ism'],
    [3, 25, 'Bizni qanday topdi, nima o\'zgardi', 'intervyu + b-roll', 'subtitr'],
    [25, 37, 'Natija ({hero})', 'b-roll', ''],
    [37, 40, 'Tavsiya', 'yaqin', 'CTA']]],
  ['30 soniyalik qo\'llanma', 30, 1, 'Foydali ko\'rsatma — saqlanadigan kontent.', [
    [0, 2, 'Natija oldindan', 'statik', '"30 soniyada o\'rganing"'],
    [2, 26, '4 qadam, har biri 6 s ({p0}, {p1})', 'top-down', 'qadam raqami'],
    [26, 30, 'Saqlashga chaqiriq', '', 'CTA']]],
  ['Afsonani buzamiz', 25, 1, 'Soha haqidagi noto\'g\'ri tushunchani rad etish.', [
    [0, 3, 'Afsona matni ekranda', 'yuz + matn', '"Afsona: …"'],
    [3, 18, 'Isbot va tajriba', 'kesmalar', ''],
    [18, 25, 'Haqiqat', 'o\'rta', 'CTA']]],
  ['Hafta aksiyasi', 15, 1, 'Chegirmani tez va aniq e\'lon qilish.', [
    [0, 3, 'Katta foiz raqami', 'kinetik matn', '"-20%"'],
    [3, 11, '{hero} 3 burchakdan', 'orbit', 'muddat'],
    [11, 15, 'Qanday olish kerak', 'statik', 'CTA']]],
  ['Teaser: yangi mahsulot', 15, 2, 'Sir saqlab qiziqish uyg\'otish.', [
    [0, 10, 'Faqat siluet va detallar, qorong\'i', 'kontur yorug\'lik', '"Tez kunda"'],
    [10, 15, 'Sana', 'qora fon', 'sana']]],
  ['Interaktiv so\'rov', 15, 1, 'Tomoshabin tanlaydi — izohlar ko\'payadi.', [
    [0, 10, 'Ikki variant A va B ({hero})', 'split-screen', '"A yoki B?"'],
    [10, 15, 'Izohda yozishga chaqiriq', '', 'CTA']]],
  ['Jamoa bilan tanishuv', 30, 1, 'Har bir xodim 3 soniyada.', [
    [0, 26, 'Har xodim: ism + vazifa + qiziq fakt', 'bir xil kadr kompozitsiyasi', 'ism yorlig\'i'],
    [26, 30, 'Jamoa birga', 'keng', 'CTA']]],
  ['Sinematik reklama', 30, 3, 'Kino uslubidagi b-roll — premium imidj.', [
    [0, 5, 'Atmosfera: {place} umumiy', 'dolly, 24fps, 180° shutter', ''],
    [5, 20, 'Detal kadrlar ritm bilan', 'sekin harakat', ''],
    [20, 27, '{hero} — "qahramon" kadri', 'kontur yorug\'lik', ''],
    [27, 30, 'Logo animatsiyasi', '', 'CTA']]],
  ['Stop-motion', 15, 3, 'Predmetlar o\'zi harakatlanadi.', [
    [0, 13, '{p0}, {p1} va {hero} kadrma-kadr (10–12 kadr/s)', 'tripod, qo\'lda fokus, bir xil yorug\'lik', ''],
    [13, 15, 'Logo', '', 'CTA']]],
  ['Kutilgan vs Real', 15, 1, 'Hazil orqali sifatni ta\'kidlash.', [
    [0, 7, 'Chap: boshqalarda kutilgan', 'split-screen', '"Kutilgan"'],
    [7, 15, 'O\'ng: bizda real {hero}', 'split-screen', '"Real"']]],
  ['Ovozsiz hikoya', 20, 1, 'Faqat matn va musiqa — ovozsiz ko\'ruvchilar uchun.', [
    [0, 18, '5 ta kadr, har biriga 1 qisqa gap', 'statik/sekin', 'katta matn'],
    [18, 20, 'Logo', '', 'CTA']]],
  ['Bloger kollaboratsiyasi', 35, 2, 'Mehmon bloger xizmatni sinab ko\'radi.', [
    [0, 3, 'Bloger kirib keladi', 'qo\'lda', 'bloger nik'],
    [3, 28, 'Sinov, {hero}, halol fikr', 'ikki kamera', 'subtitr'],
    [28, 35, 'Promo-kod', 'yaqin', 'CTA']]],
  ['Giveaway', 20, 1, 'Sovg\'a o\'yini — obunachi oqimi.', [
    [0, 3, 'Sovg\'a ({hero}) ko\'rsatiladi', 'orbit', '"Yutib oling"'],
    [3, 15, '3 shart', 'kinetik matn', '1, 2, 3'],
    [15, 20, 'Sana', '', 'CTA']]],
  ['Ish joyi turi', 25, 1, '{place} bo\'ylab qisqa ekskursiya.', [
    [0, 22, '5 zona, har biri 4 s', 'gimbal, oldinga harakat', 'zona nomi'],
    [22, 25, 'Manzil', '', 'CTA']]],
  ['Kechki atmosfera', 20, 2, 'Ambient kontent — brend kayfiyati.', [
    [0, 17, 'Kechki {place}: chiroqlar, odamlar, {p0}', 'sekin pan, past ISO', ''],
    [17, 20, 'Ish vaqti', '', 'CTA']]]
];

const EQUIP = {
  1: ['Telefon (4K 30fps)', 'Tripod yoki shtativ', 'Petlichka mikrofon'],
  2: ['Telefon (4K 60fps)', 'Gimbal', 'Petlichka mikrofon', '1 ta LED panel'],
  3: ['Telefon yoki kamera (4K 24/60fps)', 'Gimbal', 'Simsiz mikrofon x2', '2 ta LED panel + reflektor', 'ND-filtr (kunduzi)']
};
const BUDGET = { 1: '0 – 300 000 so\'m', 2: '300 000 – 1 000 000 so\'m', 3: '1 000 000 – 3 000 000 so\'m' };
const TIME = { 1: '1–2 soat syomka, 1 soat montaj', 2: '2–4 soat syomka, 2–3 soat montaj', 3: '1 kun syomka, 4–6 soat montaj' };
const DIFF = { 1: 'Oson', 2: 'O\'rta', 3: 'Murakkab' };

function fill(s, n) {
  return s.replace(/\{hero\}/g, n.hero).replace(/\{place\}/g, n.place).replace(/\{cast\}/g, n.cast)
    .replace(/\{p(\d)\}/g, (_, i) => n.props[+i] || n.props[0]);
}
const fmt = t => `0:${String(t).padStart(2, '0')}`;

function build(i) {
  const n = NICHES[Math.floor(i / F.length)], f = F[i % F.length];
  const [fname, dur, d, idea, shots] = f;
  return {
    id: i + 1,
    title: `${n.name}: ${fname}`,
    cat: n.name, catId: n.id, format: fname, dur, diff: DIFF[d],
    goal: fill(idea, n),
    audience: n.aud,
    location: n.place,
    cast: n.cast,
    props: n.props,
    equipment: EQUIP[d],
    light: n.light,
    music: n.music,
    shots: shots.map(([a, b, what, cam, txt]) => ({ t: `${fmt(a)}–${fmt(b)}`, what: fill(what, n), cam: fill(cam, n), text: fill(txt, n) })),
    edit: [
      'Format 9:16, 1080×1920, eksport 30fps (ritm uchun kesmalar musiqa urg\'usiga)',
      'Birinchi 2 soniyada harakat yoki savol bo\'lsin — hook',
      'Subtitrlar markazdan biroz yuqorida, qalin shrift, 2 qatordan oshmasin',
      'Rang: ' + (d === 3 ? 'kinematik LUT, soyalarni biroz ko\'tarish' : 'kontrast +10, to\'yinganlik +5, oq balans iliq'),
      'Musiqa ovozi gapdan −12 dB past'
    ],
    caption: `${fill(idea, n)} Batafsil — profilda 👆`,
    cta: 'Direktga "SYNAPSE" deb yozing yoki havola orqali buyurtma bering',
    tags: ['#' + n.tag, '#reels', '#uzbekistan', '#toshkent', '#synapse'],
    budget: BUDGET[d], time: TIME[d],
    checklist: ['Joy egasidan ruxsat olingan', 'Telefon xotirasi va batareyasi to\'liq', 'Linza tozalangan', 'Ovoz sinov yozuvi qilingan', 'Har kadr 2–3 dubl', 'Kadrdagi odamlardan rozilik olingan']
  };
}

const BASE = Array.from({ length: NICHES.length * F.length }, (_, i) => build(i)); // 1000 ta asosiy

// ============ 1 500 000 ta senariy ============
// Har bir asosiy senariy 1500 ta variantga ega: 10 xil hook × 6 xil muhit × 5 xil uslub × 5 xil davomiylik.
// Hammasi xotirada saqlanmaydi — ID bo'yicha kerak bo'lganda hisoblanadi.
const HOOKS = [
  ['Savol bilan', 'Birinchi soniyada tomoshabinga savol bering: "Siz ham shunday qilasizmi?"'],
  ['Natija oldin', 'Eng chiroyli natijani birinchi 1 soniyada ko\'rsating, keyin jarayonga qayting'],
  ['Tovush zarbasi', 'Kutilmagan baland tovush (chertish, shitirlash) bilan boshlang'],
  ['Raqam bilan', 'Katta raqam bilan oching: "3 soniyada…", "500 ta mijoz…"'],
  ['POV yozuvi', 'Ekranga "POV:" bilan boshlanadigan bir qator yozuv qo\'ying'],
  ['Kameraga yaqinlashish', 'Qahramon kameraga juda yaqin kelib gap boshlaydi'],
  ['Tezkor 5 kadr', 'Birinchi soniyada 5 ta juda qisqa kadr ketma-ket'],
  ['Mijoz iqtibosi', 'Mijozning bir jumlali fikri bilan boshlang'],
  ['Ziddiyat', '"Hamma shunday o\'ylaydi… aslida esa" qolipida boshlang'],
  ['Sekin detal', 'Bitta detalni juda sekin (slow-motion) ko\'rsatib oching']
];
const SETTINGS = [
  ['Kunduzi', 'tabiiy kunduzgi yorug\'lik, deraza yonida', 'day'],
  ['Kechki', 'kechki iliq chiroqlar, 3000K', 'night'],
  ['Oltin soat', 'quyosh botishi, orqadan oltin yorug\'lik', 'golden'],
  ['Studiya', 'studiya fon, 2 ta softboks', 'studio'],
  ['Ko\'cha', 'ochiq havoda, shahar foni', 'street'],
  ['Minimal', 'oq/och fon, kam predmet', 'white']
];
const STYLES = [
  ['Sinematik', 'kino uslubi, 24fps, sekin harakatlar', 'orkestr yoki deep ambient', 'kinematik LUT, soyalar chuqur'],
  ['Dinamik', 'tez kesmalar, ritmga montaj', 'trend phonk / tez beat', 'kontrast yuqori, to\'yingan ranglar'],
  ['Minimalistik', 'kam kadr, ko\'p bo\'sh joy', 'yumshoq pianino', 'och, past kontrast'],
  ['Hujjatli', 'jonli intervyu, tabiiy ovoz', 'fon musiqasi juda past', 'tabiiy ranglar'],
  ['Hazil', 'kulgili vaziyat, mimika', 'trend kulgili audio', 'yorqin, quvnoq']
];
const DURS = [0.75, 1, 1.25, 1.5, 2];
const PER = HOOKS.length * SETTINGS.length * STYLES.length * DURS.length; // 1500
const TOTAL = BASE.length * PER; // 1 500 000

const parseT = t => { const [a, b] = t.split('–').map(x => { const [m, s] = x.split(':'); return +m * 60 + +s; }); return [a, b]; };
const fmtT = x => Math.floor(x / 60) + ':' + String(Math.round(x % 60)).padStart(2, '0');

function decode(id) {
  const k = id - 1, b = k % BASE.length, v = Math.floor(k / BASE.length);
  return { b, dur: v % 5, style: Math.floor(v / 5) % 5, set: Math.floor(v / 25) % 6, hook: Math.floor(v / 150) };
}
function meta(id) {
  const d = decode(id), base = BASE[d.b], st = STYLES[d.style], dm = DURS[d.dur];
  const dur = Math.min(90, Math.max(8, Math.round(base.dur * dm)));
  return { id, base, d, st, dur, title: base.title + ' · ' + st[0], variant: HOOKS[d.hook][0] + ' · ' + SETTINGS[d.set][0] + ' · ' + dur + ' s' };
}
function get(id) {
  id = Math.floor(Number(id)); if (!(id >= 1 && id <= TOTAL)) return null;
  const m = meta(id), b = m.base, k = m.dur / b.dur, hk = HOOKS[m.d.hook], se = SETTINGS[m.d.set], st = m.st;
  const shots = b.shots.map((x, i) => { const [a, c] = parseT(x.t); return { ...x, t: fmtT(a * k) + '–' + fmtT(c * k) }; });
  shots[0] = { ...shots[0], what: hk[1] + '. ' + shots[0].what };
  return {
    ...b, id, title: m.title, variant: m.variant, style: st[0], hook: hk[0], setting: se[0], scene: se[2], dur: m.dur,
    goal: b.goal + ' Uslub: ' + st[1] + '.', location: b.location + ' — ' + se[1], light: se[1], music: st[2], shots,
    edit: b.edit.map(e => e.startsWith('Rang:') ? 'Rang: ' + st[3] : e),
    time: b.time
  };
}
// Filtrlar bo'yicha sahifalab ro'yxat (1,5 mln ni bir marta yubormaymiz)
function list({ cat = '', style = '', q = '', page = 0, size = 40 } = {}) {
  q = String(q || '').toLowerCase().trim();
  let bs = BASE.map((x, i) => i).filter(i => !cat || BASE[i].catId === cat);
  let styles = [0, 1, 2, 3, 4].filter(i => style === '' || String(i) === String(style));
  if (q) {
    const sm = styles.filter(i => STYLES[i][0].toLowerCase().includes(q));
    const bm = bs.filter(i => (BASE[i].cat + ' ' + BASE[i].format).toLowerCase().includes(q));
    if (bm.length) bs = bm; else if (sm.length) styles = sm; else bs = [];
  }
  const vs = []; for (let v = 0; v < PER; v++) if (styles.includes(Math.floor(v / 5) % 5)) vs.push(v);
  const total = bs.length * vs.length, out = [];
  for (let n = page * size; n < Math.min(total, (page + 1) * size); n++) {
    const id = vs[Math.floor(n / bs.length)] * BASE.length + bs[n % bs.length] + 1, m = meta(id);
    out.push({ id, title: m.title, variant: m.variant, dur: m.dur, diff: m.base.diff, catId: m.base.catId });
  }
  return { total, page, items: out };
}
const CATS = NICHES.map(n => ({ id: n.id, name: n.name }));
const STYLE_LIST = STYLES.map((s, i) => ({ id: String(i), name: s[0] }));

module.exports = { TOTAL, CATS, STYLES: STYLE_LIST, list, get };
