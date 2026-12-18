// SYNAPSE — 10 ta kinematik senariy. Hammasi BEPUL: maqsad — odamlarda kino olish istagini uyg'otish
// va ularni bozorga (mobilograf, model, montajchi) olib kelish.
// Har senariy: kino g'oyasi, kayfiyat ranglari, kadrlar (soniya, nima, kamera, ekrandagi matn),
// rejissyor sirlari va challenge.

const STYLES = [
  { id: '0', name: 'Sinematik' },
  { id: '1', name: 'Dinamik' },
  { id: '2', name: 'Minimalistik' },
];

const CATS = [
  { id: 'kofe', name: 'Kofe-shop' },
  { id: 'restoran', name: 'Restoran' },
  { id: 'barber', name: 'Barbershop' },
  { id: 'kiyim', name: 'Moda' },
  { id: 'fitnes', name: 'Sport' },
  { id: 'avto', name: 'Avto' },
  { id: 'uy', name: 'Uy-joy' },
  { id: 'toy', name: 'To‘y' },
  { id: 'sayohat', name: 'Shahar' },
  { id: 'brend', name: 'Shaxsiy brend' },
];

// shots: [soniya, nima bo‘ladi, kamera, ekrandagi matn]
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
    title: 'Tongning birinchi chashkasi', cat: 'kofe', style: '0', dur: 24, diff: 'Oson', scene: 'golden',
    format: 'Tonggi ASMR-kino', idea: 'Shahar hali uxlayapti, faqat bitta deraza yonib turibdi. Barista kun uchun birinchi chashkani tayyorlaydi — biz buni oddiy jarayon emas, kichik marosim sifatida ko‘rsatamiz.',
    goal: 'Tomoshabin ertaga ertalab aynan shu kofe-shopga kelib, “o‘sha chashka”ni ichishni xohlasin.',
    audience: 'talabalar va ofis xodimlari, 18–35', location: 'kofe-shop deraza yoni — tong, quyosh endi chiqqan',
    cast: 'barista (faqat qo‘llari va yuzi bir kadrda)', props: ['qahva donalari', 'oq chashka', 'ko‘pik idishi', 'tong yorug‘ligi'],
    equipment: ['Telefon (4K, 60 kadr/s)', 'Shtativ', 'Telefon uchun makro linza'], light: 'derazadan tushgan oltin tong nuri, xona chiroqlari o‘chiq',
    music: 'sekin lo-fi pianino, 70 BPM', variant: 'Sinematik · 24 s', mood: ['#f4c27a', '#7a4520', '#1a0f08'],
    quote: 'Eng chiroyli kadrlar oddiy narsalarda yashiringan — ularni sekinlashtirish kifoya.',
    tips: ['Deraza nuri kadrga yon tomondan tushsin — bug‘ shunda ko‘rinadi', 'Tovushni alohida yozing: maydalagich, oqim, chashka tovushi — ASMRning yarmi', 'Oxirgi kadrda 1 soniya jimlik qoldiring'],
    challenge: 'Ertaga tongda o‘z oshxonangizda shu senariy bilan 15 soniyalik video oling.',
    shots: [
      [3, 'Qorong‘i kofe-shop, faqat deraza nuri. Barista chiroqni yoqadi', 'statik, keng plan', '6:47'],
      [4, 'Qahva donalari kaftdan tegirmonga to‘kiladi', 'makro, 60 kadr/s slow-mo', ''],
      [5, 'Espresso oqimi chashkaga “oltin ip” bo‘lib tushadi', 'makro, yon tomondan', '“18 soniya”'],
      [5, 'Sut quyiladi, latte-art yurak paydo bo‘ladi', 'yuqoridan, sekin', ''],
      [4, 'Barista chashkani deraza yoniga qo‘yadi, bug‘ nurda ko‘tariladi', 'sekin dolly oldinga', 'Kun shu yerdan boshlanadi'],
      [3, 'Logotip va manzil, fon — bug‘', 'statik', 'Ochiqmiz: 7:00'],
    ],
  },
  {
    title: 'Oshpazning qo‘llari', cat: 'restoran', style: '0', dur: 26, diff: 'O‘rta', scene: 'night',
    format: 'Olov va bug‘ — kinematik taom', idea: 'Taomni emas, uni tayyorlayotgan qo‘llarni qahramon qilamiz. Olov, bug‘, pichoq ovozi — tomoshabin hidni sezgandek bo‘lsin.',
    goal: 'Restoranni “shunchaki ovqat” emas, mahorat joyi sifatida ko‘rsatish.',
    audience: 'oilalar va do‘stlar, 22–45', location: 'restoran oshxonasi, qorong‘i fon, olov yorug‘i',
    cast: 'oshpaz (qo‘llar, oxirida yuz)', props: ['qozon yoki tova', 'olov', 'pichoq va taxta', 'ko‘katlar'],
    equipment: ['Telefon (4K, 60 kadr/s)', 'Kichik LED chiroq (iliq)', 'Shtativ'], light: 'olov va bitta iliq chiroq, fon qorong‘i',
    music: 'chuqur baraban + bas, sekin kuchayadi', variant: 'Sinematik · 26 s', mood: ['#ff7a2f', '#3b1408', '#0b0604'],
    quote: 'Tomoshabin ta’mni ko‘ra olmaydi — lekin tovushni eshitadi va bug‘ni ko‘radi.',
    tips: ['Fonni qorong‘i qiling — olov va bug‘ shunda yorqin chiqadi', 'Pichoq ritmini musiqa zarbiga moslab kesing', 'Yakunda oshpaz kameraga qarasin — bu “imzo” kadri'],
    challenge: 'Uyda ovqat tayyorlayotgan onangiz yoki o‘zingizning qo‘llaringizni shu uslubda suratga oling.',
    shots: [
      [3, 'Qorong‘ilikda gugurt yonadi, olov ko‘tariladi', 'makro, statik', ''],
      [5, 'Pichoq ko‘katni ritm bilan to‘g‘raydi', 'yon tomondan, yaqin', ''],
      [5, 'Go‘sht tovaga tushadi, yog‘ chirsillaydi, bug‘ ko‘tariladi', 'slow-mo 60 kadr/s', ''],
      [5, 'Oshpaz taomni likopga chiroyli joylaydi', 'yuqoridan (top-down)', '“12 yillik tajriba”'],
      [4, 'Oshpaz boshini ko‘taradi va kameraga qaraydi', 'sekin dolly oldinga', ''],
      [4, 'Tayyor taom stolda, logotip', 'statik', 'Stol bron: botda'],
    ],
  },
  {
    title: 'Transformatsiya', cat: 'barber', style: '1', dur: 22, diff: 'O‘rta', scene: 'studio',
    format: 'Match-cut: oldin / keyin', idea: 'Bitta harakatda odam o‘zgaradi: mijoz qo‘lini yuzidan o‘tkazadi — qo‘l o‘tgach, u allaqachon yangi qiyofada. Sehr montajda yashiringan.',
    goal: 'Natijani “vau” effekti bilan ko‘rsatib, bron qilishga undash.',
    audience: 'yigitlar, 16–35', location: 'barbershop, qora devor, kontrast yorug‘lik',
    cast: 'barber, mijoz', props: ['qaychi', 'mashinka', 'ko‘zgu', 'sochiq'],
    equipment: ['Telefon (4K)', 'Shtativ (shart!)', 'Ring-chiroq'], light: 'yon tomondan qattiq yorug‘lik, kontrast',
    music: 'trend phonk/drill, zarbada keskin kesish', variant: 'Dinamik · 22 s', mood: ['#d9d9d9', '#2b2b2b', '#c9a050'],
    quote: 'Montajda eng kuchli kesim — tomoshabin sezmay qolgan kesim.',
    tips: ['Ikkala kadr bir xil joydan olinsin — shtativni qimirlatmang', 'Qo‘l harakati kadrni to‘liq yopsin — kesim shu joyda', 'Natija kadrini 2 soniyadan ko‘p ushlang'],
    challenge: 'Do‘stingiz bilan “bir harakatda o‘zgarish” videosini oling — kiyim, soch yoki uslub.',
    shots: [
      [3, 'Mijoz kamera tomon qaraydi, soch o‘sgan, charchagan ko‘rinish', 'statik, o‘rta plan', 'Oldin'],
      [2, 'Mijoz qo‘lini yuzi oldidan o‘tkazadi', 'statik — shu joyda kesim', ''],
      [3, 'Qo‘l o‘tdi — yangi soch, yangi qiyofa, tabassum', 'statik, xuddi shu ramka', 'Keyin'],
      [6, 'Jarayon: mashinka, qaychi, soqol chizig‘i — tez kesmalar', 'makro, qo‘lda harakatda', ''],
      [4, 'Mijoz ko‘zguda o‘zini ko‘radi, soch tarab qo‘yadi', 'ko‘zgu orqali', ''],
      [4, 'Barbershop nomi, bron', 'statik', 'Bron: botda'],
    ],
  },
  {
    title: 'Shahar — mening podiumim', cat: 'kiyim', style: '0', dur: 20, diff: 'Oson', scene: 'golden',
    format: 'Ko‘cha modasi, oltin soat', idea: 'Model shahar ko‘chasida yuradi, xuddi podiumdagidek. Har qadamda kiyim almashadi — shahar esa sahna.',
    goal: 'Kolleksiyani hayotda qanday ko‘rinishini ko‘rsatish va “men ham shunday kiyinaman” istagini uyg‘otish.',
    audience: 'qizlar va yigitlar, 17–30', location: 'eski shahar ko‘chasi yoki yangi shahar devori — quyosh botishidan 1 soat oldin',
    cast: 'model (1 kishi)', props: ['3 xil obraz', 'quyosh ko‘zoynagi', 'sumka'],
    equipment: ['Telefon (4K, 60 kadr/s)', 'Gimbal yoki qo‘lda barqaror yurish'], light: 'oltin soat — quyosh model orqasida',
    music: 'zamonaviy afro-house, 110 BPM', variant: 'Sinematik · 20 s', mood: ['#ffb85c', '#c75b39', '#2a1610'],
    quote: 'Kiyimni sotmang — kayfiyatni soting. Kiyim o‘zi keyin sotiladi.',
    tips: ['Har qadamda kesim: chap oyoq — 1-obraz, o‘ng oyoq — 2-obraz', 'Quyosh model orqasida bo‘lsin — soch chetida oltin chiziq chiqadi', 'Kamerani pastroqqa qo‘ying — model balandroq ko‘rinadi'],
    challenge: 'Garderobingizdagi 3 ta obraz bilan “har qadamda yangi kiyim” videosini oling.',
    shots: [
      [3, 'Oyoq kiyimi yaqin planda, model yura boshlaydi', 'pastdan, sekin', 'Yangi kolleksiya'],
      [5, 'Har qadamda obraz almashadi (3 marta)', 'orqaga yurib, gimbal', ''],
      [4, 'Model to‘xtab, kameraga qaraydi, ko‘zoynagini oladi', 'yaqin plan, slow-mo', ''],
      [4, 'Mato va detallar: tugma, chok, rang', 'makro', '“Toshkentda tikilgan”'],
      [4, 'Model kadrdan chiqadi, quyosh nuri', 'statik', 'Kolleksiya: botda'],
    ],
  },
  {
    title: 'Soat 5:30 dagilar', cat: 'fitnes', style: '1', dur: 25, diff: 'O‘rta', scene: 'night',
    format: 'Motivatsion mini-film', idea: 'Hamma uxlayapti. Faqat ular uyg‘ongan. Budilnik, sovuq suv, bo‘sh ko‘cha, temir tovushi — intizom haqida 25 soniyalik kino.',
    goal: 'Tomoshabin “men ham ertadan boshlayman” deb zalga yozilsin.',
    audience: 'yoshlar, 16–35, sportni boshlamoqchi bo‘lganlar', location: 'uy (tong), ko‘cha, sport zali',
    cast: 'sportchi (1 kishi), murabbiy ixtiyoriy', props: ['budilnik telefon', 'krossovka', 'shtanga', 'suv shishasi'],
    equipment: ['Telefon (4K, 60 kadr/s)', 'Shtativ', 'Petlichka (nafas tovushi)'], light: 'tong qorong‘isi, zalda qattiq yuqori chiroq',
    music: 'epik orkestr + trap, sekin boshlanib kuchayadi', variant: 'Dinamik · 25 s', mood: ['#5ad1ff', '#13202b', '#05080b'],
    quote: 'Motivatsiya o‘tib ketadi. Odat qoladi.',
    tips: ['Nafas tovushini baland qiling — bu eng kuchli effekt', 'Har kesim musiqa zarbasida', 'Yuzni oxirgacha to‘liq ko‘rsatmang — tomoshabin o‘zini o‘rnida his qilsin'],
    challenge: '7 kun ketma-ket ertalab 1 soniyalik kadr oling va oxirida birlashtiring.',
    shots: [
      [3, 'Qorong‘i xona, telefonda 5:30, budilnik', 'yaqin, statik', '5:30'],
      [4, 'Yuzga sovuq suv, oynada o‘ziga qaraydi', 'ko‘zgu orqali', ''],
      [4, 'Bo‘sh tong ko‘chasida yugurish, bug‘ chiqayotgan nafas', 'pastdan, yon tomondan', 'Hamma uxlayapti'],
      [6, 'Zal: shtanga ko‘tarish, tomir, ter — tez kesmalar', 'makro, qo‘lda harakatda', ''],
      [4, 'Oxirgi takrorlash, sekinlashadi, g‘alaba', 'slow-mo 60 kadr/s', 'Sen-chi?'],
      [4, 'Zal nomi, birinchi mashg‘ulot bepul', 'statik', 'Sinov darsi: botda'],
    ],
  },
  {
    title: 'Ko‘zgudek', cat: 'avto', style: '0', dur: 24, diff: 'Murakkab', scene: 'studio',
    format: 'Detailing “reveal”', idea: 'Mashina qorong‘ilikda. Chiroqlar birma-bir yonadi va kuzov sirtida butun studiya aks etadi. Kir mashina — ko‘zguga aylanadi.',
    goal: 'Sifatni his qildirib, “mening mashinam ham shunday bo‘lsin” istagini uyg‘otish.',
    audience: 'mashina egalari, 20–45', location: 'detailing studiya, qorong‘i, LED chiziqlar',
    cast: 'usta, mashina', props: ['ko‘pik', 'polirovka mashinasi', 'mikrofibra', 'LED chiroqlar'],
    equipment: ['Telefon (4K, 60 kadr/s)', 'Shtativ', 'Gimbal'], light: 'qorong‘i studiya + uzun LED chiziqlar (aks uchun)',
    music: 'dark synthwave, sekin kuchayadi', variant: 'Sinematik · 24 s', mood: ['#9ad7ff', '#1b2733', '#050709'],
    quote: 'Mukammal sirt — bu atrofni aks ettiradigan sirt.',
    tips: ['Kamerani kuzovga yaqin, past olib boring — aks “oqadi”', 'Oldin/keyin uchun bir xil burchakdan oling', 'Ko‘pikni slow-mo’da oling — juda kinematik'],
    challenge: 'O‘z mashinangizni yuvayotganda “aks” kadrini oling — kuzovda osmon yoki chiroqlar ko‘rinsin.',
    shots: [
      [3, 'Qorong‘i studiya, mashina silueti', 'statik, keng', ''],
      [4, 'Kir eshik, barmoq bilan chiziladi', 'makro', 'Oldin'],
      [5, 'Qalin ko‘pik kuzovdan oqib tushadi', 'slow-mo 60 kadr/s', ''],
      [4, 'Polirovka: aylanayotgan disk, sirt yaltiraydi', 'yaqin, yon tomondan', ''],
      [5, 'LED chiroqlar birma-bir yonadi, kuzovda aks', 'sekin dolly yon tomonga', 'Keyin'],
      [3, 'Studiya logotipi kuzovda aks etadi', 'statik', 'Yozilish: botda'],
    ],
  },
  {
    title: 'Bir kun shu uyda', cat: 'uy', style: '2', dur: 30, diff: 'O‘rta', scene: 'day',
    format: 'POV — kelajakdagi hayot', idea: 'Biz kvartirani ko‘rsatmaymiz — unda yashashni ko‘rsatamiz. Tong kofesi balkonda, kunduzgi ish, kechki chiroqlar. Tomoshabin o‘zini shu uyda tasavvur qiladi.',
    goal: 'Xaridorni “ko‘rishga borish” qadamiga olib kelish.',
    audience: 'yosh oilalar, 25–40', location: 'kvartira — tong, kun, kech (bir kunda 3 marta)',
    cast: '1–2 kishi (yuz ko‘rinmasa ham bo‘ladi)', props: ['kofe chashkasi', 'kitob', 'gul', 'kechki chiroq'],
    equipment: ['Telefon (keng burchak)', 'Gimbal', 'Shtativ'], light: 'tabiiy yorug‘lik, kechqurun — iliq chiroqlar',
    music: 'yumshoq indie-pop yoki pianino', variant: 'Minimalistik · 30 s', mood: ['#f3efe6', '#b9a58a', '#4b4238'],
    quote: 'Odamlar kvadrat metr sotib olmaydi — ular kelajakdagi kunini sotib oladi.',
    tips: ['Eshikdan kirish kadri bilan boshlang — tomoshabin “ichkariga” kiradi', 'Har xonada 1 ta hayotiy harakat: kofe quyish, kitob ochish', 'Kechki kadrda derazadan shahar chiroqlari ko‘rinsin'],
    challenge: 'O‘z xonangizni “POV: bu yerda bir kun” uslubida 15 soniyada ko‘rsating.',
    shots: [
      [4, 'Kalit eshikka tegadi, eshik ochiladi', 'POV, qo‘lda', 'Bu sizning uyingiz bo‘lishi mumkin'],
      [6, 'Tong: balkonda kofe, quyosh xonaga tushadi', 'gimbal, sekin oldinga', '07:30'],
      [6, 'Kun: keng mehmonxona, kitob, gul', 'panorama chapdan o‘ngga', '14:00'],
      [6, 'Kech: iliq chiroqlar, derazada shahar', 'sekin dolly orqaga', '21:00'],
      [4, 'Plan va narx tasvir ustida', 'statik', '3 xona · 78 m²'],
      [4, 'Ko‘rishga yozilish', 'statik', 'Ko‘rish: botda'],
    ],
  },
  {
    title: 'To‘ydan oldingi oxirgi daqiqa', cat: 'toy', style: '0', dur: 28, diff: 'Murakkab', scene: 'golden',
    format: 'Hissiy mini-film', idea: 'Kelin ko‘zgu oldida. Ona oxirgi marta ro‘molini to‘g‘rilaydi. Kuyov eshik ortida nafasini rostlaydi. Gapsiz, faqat qarashlar va qo‘llar — tomoshabin ko‘z yoshini to‘xtata olmaydi.',
    goal: 'Videografning hissiyotni ushlay olishini ko‘rsatib, to‘y buyurtmasini olish.',
    audience: 'to‘y rejalashtirayotgan juftliklar, 20–32', location: 'kelin xonasi — deraza yorug‘i, keyin hovli',
    cast: 'kelin, ona, kuyov', props: ['ro‘mol yoki fata', 'uzuk', 'gul guldastasi', 'oq ko‘ylak'],
    equipment: ['Telefon (4K, 60 kadr/s) yoki kamera', 'Gimbal', 'Petlichka (pichirlash uchun)'], light: 'derazadan yumshoq yorug‘lik, oltin soat',
    music: 'sekin pianino + torli cholg‘u', variant: 'Sinematik · 28 s', mood: ['#ffe2c2', '#c99a6b', '#3a2618'],
    quote: 'Eng kuchli kadrda hech kim gapirmaydi.',
    tips: ['Yuzdan oldin qo‘llarni oling — hissiyot qo‘llarda boshlanadi', 'Fonni yumshoq xira qiling (portrait rejim)', 'Ovoz sifatida faqat nafas va ehtiyotkor pichirlash'],
    challenge: 'Oilaviy tadbirda gapsiz, faqat qarashlardan iborat 10 soniya oling.',
    shots: [
      [4, 'Kelin ko‘zguda, faqat ko‘zlari va deraza nuri', 'yaqin, slow-mo', ''],
      [5, 'Onaning qo‘llari ro‘molni to‘g‘rilaydi, titraydi', 'makro', ''],
      [4, 'Uzuk qutisi ochiladi', 'makro, sekin', ''],
      [5, 'Kuyov eshik ortida, nafas oladi, galstugini to‘g‘rilaydi', 'yon tomondan, o‘rta plan', ''],
      [5, 'Eshik ochiladi — ular bir-biriga birinchi marta qaraydi', 'kuyov yelkasi orqasidan, sekin', ''],
      [5, 'Videograf logotipi, sana', 'statik', 'Sizning kuningizni ham'],
    ],
  },
  {
    title: 'Toshkent: 24 soat — 24 soniyada', cat: 'sayohat', style: '1', dur: 24, diff: 'Murakkab', scene: 'street',
    format: 'Hyperlapse / har soatga 1 soniya', idea: 'Shaharning bir kunini 24 soniyaga sig‘diramiz: tongdagi non do‘koni, tushdagi bozor, kechki favvoralar, tungi yo‘l chiroqlari. Har soniya — bir soat.',
    goal: 'Mobilograf mahoratini ko‘rsatish va shahar brendlari e’tiborini tortish.',
    audience: 'yoshlar, turistlar, shahar brendlari', location: 'shaharning 6–8 ta mashhur joyi',
    cast: 'shahar odamlari, ixtiyoriy — bitta qahramon', props: ['soat (ekrandagi matn)', 'bitta qahramon kiyimi'],
    equipment: ['Telefon (hyperlapse rejimi)', 'Shtativ', 'Gimbal'], light: 'tabiiy — tongdan tungacha',
    music: 'ritmik elektron, 120 BPM — har zarbada kesim', variant: 'Dinamik · 24 s', mood: ['#ffcf6b', '#3a7bd5', '#0c1424'],
    quote: 'Shahar har kuni film suratga oladi — biz faqat kamerani yoqamiz.',
    tips: ['Har joyda kamera bir xil yo‘nalishda harakatlansin — o‘tishlar silliq', 'Ekranga soatni katta yozing: 06:00, 07:00…', 'Oxirgi kadrda shahar tun chiroqlari — eng chiroyli yakun'],
    challenge: 'O‘z shahringizning bir kunini 10 ta 1 soniyalik kadrda ko‘rsating.',
    shots: [
      [4, 'Tong: tandirdan non chiqadi, bug‘', 'yaqin, statik', '06:00'],
      [4, 'Metro, odamlar oqimi', 'timelapse', '08:00'],
      [4, 'Bozor: ranglar, mevalar, qo‘llar', 'qo‘lda, harakatda', '12:00'],
      [4, 'Oltin soat: minora va quyosh', 'hyperlapse', '18:00'],
      [4, 'Tungi yo‘l chiroqlari, mashina izlari', 'timelapse, uzun ekspozitsiya', '23:00'],
      [4, 'Shahar panoramasi, muallif nomi', 'statik', 'Toshkent. Bir kun.'],
    ],
  },
  {
    title: 'Men kimman — 15 soniyada', cat: 'brend', style: '2', dur: 15, diff: 'Oson', scene: 'white',
    format: 'Shaxsiy brend intro', idea: 'Uzun tanishtirish o‘rniga 3 ta faktni 3 ta kadrda aytamiz. Kim — nima qilaman — nega menga yozish kerak. Profilingizdagi eng birinchi video shu bo‘lsin.',
    goal: 'SYNAPSE profilingiz yoki Instagram uchun brendlar 15 soniyada tushunadigan intro.',
    audience: 'brendlar va mijozlar', location: 'oddiy devor yoki ish joyingiz',
    cast: 'siz', props: ['ish asbobingiz (kamera, noutbuk, mikrofon)', '1 ta bajarilgan ish namunasi'],
    equipment: ['Telefon (old kamera ham bo‘ladi)', 'Halqa chiroq yoki deraza', 'Petlichka'], light: 'deraza oldida, yuzga yumshoq yorug‘lik',
    music: 'yengil, ijobiy pop beat', variant: 'Minimalistik · 15 s', mood: ['#ffffff', '#e8c987', '#1b1b1b'],
    quote: 'Agar o‘zingizni 15 soniyada tushuntira olmasangiz — mijoz ham tushunmaydi.',
    tips: ['Birinchi soniyada ismingiz va kasbingiz — boshqa hech narsa', 'Har kadrda 1 ta fikr, ortiqcha so‘z yo‘q', 'Oxirida aniq harakatga chaqiring: “SYNAPSE’da yozing”'],
    challenge: 'Bugun shu introni oling va SYNAPSE profilingizga video portfolio sifatida qo‘shing.',
    shots: [
      [3, 'Kameraga qarab: ism va kasb', 'yaqin plan, statik', 'Salom, men Ali — mobilograf'],
      [4, 'Ish jarayoni: siz syomkada / montajda', 'qo‘lda, tez kesmalar', '120+ loyiha'],
      [4, 'Eng yaxshi natija: oldin/keyin yoki raqam', 'ekran yozuvi yoki statik', '1 mln ko‘rish'],
      [4, 'Kameraga qarab taklif', 'yaqin plan', 'SYNAPSE’da yozing'],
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
    (!q || (s.title + ' ' + s.variant + ' ' + s.format + ' ' + s.idea).toLowerCase().includes(q)))
    .map(s => ({ id: s.id, title: s.title, variant: s.variant, dur: s.dur, diff: s.diff, catId: s.cat, format: s.format, idea: s.idea, mood: s.mood, quote: s.quote, shots: s.shots.length }));
  const pageItems = items.slice(page * size, page * size + size);
  return { total: items.length, page, items: pageItems };
}

const CAT_TAGS = {
  restoran: ['#restoran', '#taom', '#oshpaz', '#toshkent'], kofe: ['#kofe', '#coffee', '#barista', '#tong'],
  barber: ['#barbershop', '#transformatsiya', '#stil', '#erkaklar'], kiyim: ['#moda', '#streetstyle', '#kolleksiya', '#toshkent'],
  fitnes: ['#fitnes', '#motivatsiya', '#sport', '#intizom'], avto: ['#detailing', '#avto', '#polirovka', '#studiya'],
  uy: ['#uy', '#kvartira', '#interyer', '#yangiuy'], toy: ['#toy', '#kelin', '#wedding', '#videograf'],
  sayohat: ['#toshkent', '#hyperlapse', '#shahar', '#uzbekistan'], brend: ['#shaxsiybrend', '#kreator', '#mobilograf', '#synapse'],
};
const CAT_CTA = {
  restoran: 'Stol bron qilish: botda', kofe: 'Bugungi maxsus taklif: botda', barber: 'Bron qilish: botda',
  kiyim: 'Kolleksiyani ko‘rish: botda', fitnes: 'Bepul sinov mashg‘uloti: botda', avto: 'Yozilish: botda',
  uy: 'Ko‘rishga yozilish: botda', toy: 'Sanangizni band qiling: botda', sayohat: 'To‘liq video: profilda', brend: 'Hamkorlik uchun: SYNAPSE’da yozing',
};
const BUDGET = {
  restoran: '400 000 – 1 000 000 so‘m', kofe: '200 000 – 500 000 so‘m', barber: '200 000 – 500 000 so‘m',
  kiyim: '400 000 – 1 200 000 so‘m', fitnes: '300 000 – 800 000 so‘m', avto: '500 000 – 1 200 000 so‘m',
  uy: '500 000 – 1 500 000 so‘m', toy: '1 500 000 – 5 000 000 so‘m', sayohat: '300 000 – 900 000 so‘m', brend: 'o‘zingiz — 0 so‘m',
};
// Senariyni bajarish uchun qaysi ijrochi kerak (bozorga ko'prik)
const NEED = {
  restoran: 'Mobilograf', kofe: 'Mobilograf', barber: 'Reels-maker', kiyim: 'Model', fitnes: 'Videograf', avto: 'Videograf',
  uy: 'Mobilograf', toy: 'Videograf', sayohat: 'Mobilograf', brend: 'Montajchi',
};
const STYLE_EDIT = {
  '0': ['Rang: iliq kino LUT, qora nuqtalar chuqur', 'Tempo: 2–3 soniyalik sekin kesmalar', 'Musiqa zarbasiga moslash', 'Matn: oq, nozik shrift, yumshoq soya'],
  '1': ['Tez kesmalar (0,5–1 s), zarbada', 'Speed-ramp: tez → sekin → tez', 'Trend musiqa ritmiga montaj', 'Matn: katta, qalin, qisqa'],
  '2': ['Och ranglar, bo‘sh joy ko‘p', 'Sekin harakat, pauzalar', 'Yumshoq musiqa, ovoz toza', 'Matn: kichik, toza shrift'],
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
    tags: (CAT_TAGS[cat] || []).concat('#synapsechallenge'),
    budget: BUDGET[cat] || '—',
    need: NEED[cat] || 'Mobilograf',
    time: Math.ceil(s.shots.length * 0.5 + 2) + ' soat (syomka + montaj)',
    checklist: ['Joy va yorug‘lik oldindan sinab ko‘rildi', 'Aktyor va rekvizit tayyor', 'Har kadr uchun kamera rejimi belgilandi', 'Matn va logotip tayyor', 'Ovoz sifati tekshirildi'],
  };
}

module.exports = { TOTAL, CATS, STYLES, list, get };
