// SYNAPSE 1.0 — RASSOMLAR GALEREYASI
// Zal (yoritilgan devor) → asar → «Devorimda ko'rish» → rassomga yozish yoki buyurtma. Asar qo'yish — bitta oynada.
(() => {
  const U = (uz, ru) => L3(uz, ru, uz), G = S.art, N = v => Number(v) || 0;
  G.artists = [];
  // Namunalar: SYNAPSE uchun kod bilan chizilgan. Haqiqiy asarlar 4 taga yetsa, o'zi yo'qoladi.
  const SAMPLES = [
    { key: 'registon', title: ['Registon shomi', 'Вечер на Регистане'], style: 'Moybo‘yoq', w: 100, h: 76 }, { key: 'anor', title: ['Anor', 'Гранат'], style: 'Moybo‘yoq', w: 50, h: 60 },
    { key: 'tog', title: ['Chimyon tongi', 'Утро в Чимгане'], style: 'Akril', w: 100, h: 76 }, { key: 'atlas', title: ['Atlas', 'Атлас'], style: 'Grafika', w: 60, h: 71 },
    { key: 'lola', title: ['Lolaqizg‘aldoq', 'Маковое поле'], style: 'Akvarel', w: 60, h: 71 }, { key: 'oltin', title: ['Oltin girdob', 'Золотой вихрь'], style: 'Raqamli san‘at', w: 60, h: 71 }
  ].map((x, i) => ({ id: -1 - i, sample: true, title: x.title[LI ? 1 : 0], style: x.style, src: 'img/art/' + x.key + '.jpg', w: x.w, h: x.h, description: '', price: '', status: 'active', artist: { name: U('Namuna', 'Образец') } }));
  const src = (w, small) => w.sample ? w.src : img(w.image_id, small ? 't' : '');
  /** «50×70 sm» — tavsifdan o'lcham */
  function size(w) { if (w.w) return [w.w, w.h]; const m = /(\d{1,3})\s*[x×х*]\s*(\d{1,3})/i.exec(w.description || ''); if (!m) return null; const a = N(m[1]), b = N(m[2]); return a >= 5 && b >= 5 && a <= 400 && b <= 400 ? [a, b] : null; }
  const text = w => String(w.description || '').replace(/^\s*\d{1,3}\s*[x×х*]\s*\d{1,3}\s*(sm|см|cm)?\.?\s*/i, '').trim();
  const price = w => w.sample ? U('Namuna', 'Образец') : w.price ? (/^[\d\s]+$/.test(w.price) ? somX(w.price.replace(/\s/g, '')) : w.price) : U('Narxi kelishiladi', 'Цена договорная');
  const all = () => { const f = !!(G.style || G.q), real = G.items; return f || real.length ? real : SAMPLES; }; // bitta haqiqiy asar bo'lsa, namunalar butunlay yo'qoladi
  const find = id => G.items.find(x => x.id === id) || SAMPLES.find(x => x.id === id);

  loadArt = async function () {
    const seq = ++G.seq, qs = new URLSearchParams({ art: '1' });
    if (G.style) qs.set('style', G.style); if (G.q) qs.set('q', G.q); if (fr()) qs.set('fresh', '1');
    try {
      const d = await api(P + '&' + qs); if (seq !== G.seq) return;
      G.items = d.items || []; G.error = ''; if (!G.style && !G.q) { G.artists = d.artists || []; cset('art', { items: G.items.slice(0, 30), artists: G.artists }); }
    } catch (e) { if (seq !== G.seq) return; G.error = errMsg(e.message); }
    G.loaded = true; if (S.tab === 'art') renderArt();
  };
  const frame = (w, small) => '<span class="fr">' + IMG(src(w, small), '', w.title) + '</span>';
  const tile = w => '<button type="button" class="gw rv in" data-act="open-art" data-id="' + w.id + '">' + frame(w, true) + (w.status === 'sold' ? '<em class="gs">' + esc(U('Sotilgan', 'Продано')) + '</em>' : '') + '<span class="gp"><b>' + esc(w.title) + '</b><small>' + (w.sample ? esc(cat(w.style)) : esc(w.artist.name) + (w.artist.verified ? ' <i>✔</i>' : '')) + '</small><u>' + esc(price(w)) + '</u></span></button>';
  renderArtFilters = function () {
    const b = $('artStyles'); if (!b) return;
    b.innerHTML = [''].concat(S.meta.groups.art.items).map(v => '<button type="button" class="key ' + (G.style === v ? 'on' : '') + '" data-act="art-style" data-v="' + esc(v) + '">' + esc(v ? cat(v) : U('Hammasi', 'Все')) + '</button>').join('');
  };
  renderArt = function () {
    const box = $('artBox'); if (!box) return;
    if (!G.loaded && !G.items.length && !G.q && !G.style) { const c = cget('art'); if (c && c.items) { G.items = c.items; G.artists = c.artists || []; G.loaded = true; } }
    if (!$('artHall')) {
      box.innerHTML = '<div class="gh"><h1>' + esc(U('Devoringiz bo‘sh turmasin.', 'Стена не должна пустовать.')) + '</h1><p>' + esc(U('O‘zbek rassomlarining asarlari. Tanlang, devoringizda ko‘ring, rassomning o‘ziga yozing.', 'Работы узбекских художников. Выберите, примерьте на стену, напишите автору.')) + '</p></div>' +
        '<div class="hall" id="artHall"></div><div class="hall-d" id="artDots"></div>' +
        '<div class="g2"><button type="button" class="key gold" data-act="art-order">' + esc(U('Rasm buyurtma qilish', 'Заказать картину')) + '</button><button type="button" class="key" data-act="art-add">' + esc(U('Asarimni qo‘yish', 'Добавить работу')) + '</button></div>' +
        '<div class="hw"><span><i>1</i>' + esc(U('Rasmni bosing', 'Нажмите картину')) + '</span><span><i>2</i>' + esc(U('Devoringizda ko‘ring', 'Примерьте на стену')) + '</span><span><i>3</i>' + esc(U('Rassomga yozing', 'Напишите автору')) + '</span></div><div id="artMine"></div><div id="artPeople"></div><div class="sec-title">' + esc(U('Galereya', 'Галерея')) + '</div><input id="artSearch" type="search" placeholder="' + esc(U('Asar, rassom yoki mavzu', 'Работа, автор или тема')) + '" value="' + esc(G.q) + '"><div class="chips" id="artStyles"></div><div id="artList"></div>';
      renderArtFilters();
      let tm; $('artSearch').addEventListener('input', e => { clearTimeout(tm); tm = setTimeout(() => { G.q = e.target.value.trim(); loadArt(); }, 320); });
      $('artHall').addEventListener('scroll', lean, { passive: true });
    }
    const list = all(), hall = list.filter(w => w.status !== 'sold').slice(0, 7), hk = hall.map(w => w.id).join();
    if (!G.style && !G.q && $('artHall').dataset.k !== hk) {
      $('artHall').dataset.k = hk;
      $('artHall').innerHTML = hall.map(w => '<button type="button" class="hs1" data-act="open-art" data-id="' + w.id + '"><i class="beam"></i>' + frame(w) + '<span class="plq"><b>' + esc(w.title) + '</b><small>' + esc(w.sample ? cat(w.style) : w.artist.name) + ' · ' + esc(price(w)) + '</small></span></button>').join('');
      $('artDots').innerHTML = hall.map((_, i) => '<i class="' + (i ? '' : 'on') + '"></i>').join(''); lean();
    }
    mine(); const few = G.loaded && !G.style && !G.q && G.items.length < 4; $('artStyles').hidden = $('artSearch').hidden = few;
    $('artPeople').innerHTML = !G.artists.length ? '' : '<div class="sec-title">' + esc(U('Rassomlar', 'Художники')) + (G.artists.length ? ' <span>' + G.artists.length + '</span>' : '') + '</div><div class="ap-row">' + G.artists.map(a => '<button type="button" class="ap" data-act="open-profile" data-id="' + N(a.id) + '">' + avatar(a) + '<b>' + esc(String(a.name).split(' ')[0]) + '</b><small>' + (a.works ? a.works + ' ' + esc(U('ta asar', 'работ')) : esc(cat(a.styles[0] || ''))) + '</small></button>').join('') +
      '<button type="button" class="ap you" data-act="art-add"><span class="ap-p">+</span><b>' + esc(U('Siz?', 'Вы?')) + '</b><small>' + esc(U('joyingiz bor', 'место есть')) + '</small></button></div>';
    const L = $('artList');
    if (G.error && !G.items.length) { L.innerHTML = '<div class="card"><div class="title">' + esc(G.error) + '</div><button type="button" class="key btn block" data-act="retry-art">' + esc(t('retry')) + '</button></div>'; return; }
    if (!G.loaded) { L.innerHTML = skeleton(2); return; }
    const c = [[], []]; list.forEach((w, i) => c[i % 2].push(tile(w)));
    L.innerHTML = list.length ? '<div class="gm"><div>' + c[0].join('') + '</div><div>' + c[1].join('') + '</div></div>' + (list.some(w => w.sample) ? '<div class="g-inv"><b>' + esc(U('«Namuna» o‘rnida sizning asaringiz turishi mumkin.', 'Вместо «образца» может висеть ваша работа.')) + '</b><p>' + esc(U('Rassommisiz? Telefonda suratga oling, 1 daqiqada galereyada bo‘ladi. Bepul, komissiyasiz. Birinchi 100 profil «Asoschi» nishonini oladi.', 'Вы художник? Сфотографируйте работу — через минуту она в галерее. Бесплатно и без комиссии.')) + '</p><button type="button" class="key gold btn block" data-act="art-add">' + esc(U('Asarimni qo‘yish', 'Добавить работу')) + '</button></div>' : '')
      : '<div class="g-inv"><b>' + esc(U('Bunday asar hali yo‘q.', 'Таких работ пока нет.')) + '</b><p>' + esc(U('Buyurtma qoldiring — rassomlarga xabar boradi va ular o‘zi yozadi.', 'Оставьте заказ — художники получат уведомление и напишут сами.')) + '</p><button type="button" class="key gold btn block" data-act="art-order">' + esc(U('Buyurtma qoldirish', 'Оставить заказ')) + '</button></div>';
  };
  // Asari bor, lekin galereyada yo'q bo'lsa — sababi va bitta tugma
  const MY = { at: 0, n: 0, why: '' };
  async function mine() {
    const b = $('artMine'); if (!b || !S.initData) return;
    if (Date.now() - MY.at > 30000) { MY.at = Date.now(); try { const m = await api(P + '&me=1'), p = m.profile; MY.n = p && (p.hidden || p.approved === false) ? m.works.filter(w => w.section === 'art').length : 0; MY.why = p && p.hidden ? U('Profilingiz yashirin turibdi.', 'Ваш профиль скрыт.') : U('Profilingiz tekshiruvda turibdi.', 'Ваш профиль на проверке.'); } catch (e) { MY.at = 0; } }
    b.innerHTML = MY.n ? '<div class="g-inv"><b>' + esc(U(MY.n + ' ta asaringizni hozir hech kim ko‘rmayapti', 'Ваши работы (' + MY.n + ') сейчас никто не видит')) + '</b><p>' + esc(MY.why) + '</p><button type="button" class="key gold btn block" data-act="art-show">' + esc(U('Hammaga ko‘rsatish', 'Показать всем')) + '</button></div>' : '';
  }
  function lean() { // markazdagi asarga chiroq tushadi
    const h = $('artHall'); if (!h) return; const m = h.scrollLeft + h.clientWidth / 2; let best = 0, bd = 1e9;
    [...h.children].forEach((c, i) => { const d = (c.offsetLeft + c.offsetWidth / 2 - m) / h.clientWidth; c.style.setProperty('--d', Math.max(-1, Math.min(1, d)).toFixed(3)); if (Math.abs(d) < bd) { bd = Math.abs(d); best = i; } });
    [...h.children].forEach((c, i) => c.classList.toggle('lit', i === best)); [...$('artDots').children].forEach((x, i) => x.classList.toggle('on', i === best));
  }

  // ---------- ASAR ----------
  openArt = function (id) {
    const w = find(N(id)); if (!w) return;
    const z = size(w), a = w.artist, more = w.sample ? [] : G.items.filter(x => N(x.artist.id) === N(a.id) && x.id !== w.id).slice(0, 6), mine = S.user && N(S.user.id) === N(a.id);
    openSheet('<div class="aw"><button type="button" class="aw-w" ' + (w.sample ? '' : 'data-act="view" data-img="' + N(w.image_id) + '" data-cap="' + esc(w.title) + '"') + '><i class="beam"></i>' + frame(w) + '</button>' +
      '<div class="aw-t"><h2>' + esc(w.title) + '</h2><div class="aw-p">' + esc(price(w)) + (w.status === 'sold' ? ' · ' + esc(U('sotilgan', 'продано')) : '') + '</div></div>' +
      '<div class="aw-f"><div><small>' + esc(U('Texnika', 'Техника')) + '</small><b>' + esc(cat(w.style || '—')) + '</b></div><div><small>' + esc(U('O‘lcham', 'Размер')) + '</small><b>' + (z ? z[0] + '×' + z[1] + ' ' + U('sm', 'см') : esc(U('so‘rang', 'уточните'))) + '</b></div>' + (a.city ? '<div><small>' + esc(U('Shahar', 'Город')) + '</small><b>' + esc(a.city) + '</b></div>' : '') + '</div>' +
      '<button type="button" class="key ' + (w.sample || mine ? 'gold ' : '') + 'btn block" data-act="art-room" data-id="' + w.id + '">' + esc(U('Devorimda ko‘rish', 'Примерить на стену')) + '</button>' +
      (w.sample ? '<div class="g-inv"><b>' + esc(U('Bu — namuna.', 'Это образец.')) + '</b><p>' + esc(U('Galereya qanday ko‘rinishini ko‘rsatish uchun SYNAPSE chizgan. Sotilmaydi. Shunga o‘xshash rasm kerakmi — buyurtma bering.', 'Нарисовано SYNAPSE для демонстрации. Не продаётся. Нужна похожая картина — оставьте заказ.')) + '</p><button type="button" class="key btn block" data-act="art-order" data-st="' + esc(w.style) + '">' + esc(U('Shunday rasm buyurtma qilish', 'Заказать похожую')) + '</button></div>'
        : (mine ? '' : w.status === 'sold' ? '<button type="button" class="key gold btn block" data-act="art-order" data-ref="' + w.id + '" data-to="' + N(a.id) + '" data-n="' + esc(a.name) + '" data-st="' + esc(w.style) + '">' + esc(U('Shunday rasm buyurtma qilish', 'Заказать похожую')) + '</button>'
          : '<button type="button" class="key gold btn block" data-act="art-ask" data-id="' + w.id + '">' + esc(U('Rassomga yozish', 'Написать художнику')) + '</button><button type="button" class="key btn block" data-act="art-order" data-ref="' + w.id + '" data-to="' + N(a.id) + '" data-n="' + esc(a.name) + '" data-st="' + esc(w.style) + '">' + esc(U('O‘zimga moslab buyurtma qilish', 'Заказать под себя')) + '</button>') +
        (text(w) ? '<p class="aw-d">' + esc(text(w)) + '</p>' : '') +
        '<button type="button" class="aw-a" data-act="open-profile" data-id="' + N(a.id) + '">' + avatar(a) + '<span><b>' + esc(a.name) + (a.verified ? ' <i>✔</i>' : '') + '</b><small>' + esc(U('Rassomning hamma ishlari', 'Все работы художника')) + '</small></span><em>›</em></button>' +
        (more.length ? '<div class="aw-m">' + more.map(x => '<button type="button" data-act="open-art" data-id="' + x.id + '">' + IMG(src(x, true), '', x.title) + '</button>').join('') + '</div>' : '') +
        '<p class="aw-s">' + esc(U('To‘lov va yetkazishni rassom bilan o‘zaro kelishasiz. Asarni ko‘rmay turib to‘liq summani o‘tkazmang.', 'Оплата и доставка — по договорённости с художником. Не переводите всю сумму, не увидев работу.')) + '</p>' + (mine ? '' : '<button type="button" class="lnk" data-act="report" data-type="work" data-id="' + w.id + '">' + esc(U('Shikoyat qilish', 'Пожаловаться')) + '</button>')) + '</div>');
  };
  /** Chatni ochib, tayyor matnni qo'yadi — odam o'zi ko'rib yuboradi */
  window.chatDraft = async function (user, txt) { await chatWith({ user: N(user) }); const ta = $('cvTxt'); if (ta && CH.cur) { ta.value = txt; ta.dispatchEvent(new Event('input')); ta.focus(); } };

  // ---------- DEVORIMDA KO'RISH ----------
  const R = { w: null, cm: 60, wall: 0, fr: 'gold', x: .5, y: .36, own: '' }, WALL = ['#d9d2c5', '#4a5a50', '#2b3345', '#8c4a35', '#eceae6'], ROOM = 300; // ekran eni = 300 sm devor
  function room(id) {
    const w = find(id); if (!w) return; const z = size(w);
    Object.assign(R, { w, known: !!z, cm: z ? z[0] : 60, x: .5, y: .33, own: '' });
    const o = document.createElement('div'); o.id = 'room';
    o.innerHTML = '<div class="rm-s" id="rmS"><img id="rmB" alt="" hidden><i class="rm-l"></i><svg class="rm-f" viewBox="0 0 300 150" preserveAspectRatio="xMidYMax slice" aria-hidden="true"><rect y="96" width="300" height="60" fill="#6d4b34"/><path d="M0 108h300M0 122h300M0 138h300" stroke="#54371f" stroke-width=".8"/><rect y="92" width="300" height="5" fill="#f3efe7"/><ellipse cx="146" cy="121" rx="112" ry="7" fill="#000" opacity=".28"/><rect x="50" y="42" width="190" height="50" rx="11" fill="#2f3b3a"/><rect x="58" y="47" width="84" height="42" rx="8" fill="#3b4a48"/><rect x="148" y="47" width="84" height="42" rx="8" fill="#3b4a48"/><rect x="40" y="62" width="22" height="50" rx="9" fill="#273130"/><rect x="228" y="62" width="22" height="50" rx="9" fill="#273130"/><rect x="56" y="82" width="178" height="26" rx="7" fill="#445654"/><path d="M145 83v24" stroke="#33413f" stroke-width="1.4"/><rect x="66" y="56" width="32" height="29" rx="6" fill="#c9974a" transform="rotate(-9 82 70)"/><rect x="190" y="57" width="30" height="28" rx="6" fill="#efe6d4" transform="rotate(8 205 70)"/><path d="M60 110v9M230 110v9" stroke="#1c1410" stroke-width="4"/><path d="M276 118V30" stroke="#b98c3e" stroke-width="2.4"/><ellipse cx="276" cy="119" rx="13" ry="3" fill="#8b6526"/><path d="M262 32l6-26h16l6 26z" fill="#fbe9bd"/><path d="M13 118l3-26h16l3 26z" fill="#b5653c"/><g fill="none" stroke="#4d7a4d" stroke-width="5" stroke-linecap="round"><path d="M24 92C22 70 10 62 6 48M24 92c0-28 6-36 2-58M24 92c4-20 14-26 18-40"/></g></svg><div class="rm-a" id="rmA"><img src="' + src(w) + '" alt="' + esc(w.title) + '" draggable="false"></div><span class="rm-z" id="rmZ"></span></div>' +
      '<div class="rm-c"><div class="rm-r"><small>' + esc(U('Eni', 'Ширина')) + '</small><input type="range" id="rmR" min="20" max="180" value="' + R.cm + '"><b id="rmN"></b></div><div class="rm-r">' + WALL.map((c, i) => '<button type="button" class="wc" style="background:' + c + '" data-rm="wall" data-v="' + i + '" aria-label="' + i + '"></button>').join('') + '<label class="key btn sm rm-o">' + esc(U('O‘z devorim', 'Моя стена')) + '<input type="file" accept="image/*" id="rmF" hidden></label></div>' +
      '<div class="rm-r fr3">' + [['gold', U('Oltin', 'Золото')], ['wood', U('Yog‘och', 'Дерево')], ['black', U('Qora', 'Чёрная')], ['none', U('Ramkasiz', 'Без рамы')]].map(x => '<button type="button" class="key" data-rm="fr" data-v="' + x[0] + '">' + esc(x[1]) + '</button>').join('') + '</div></div><button type="button" class="rm-x" data-rm="x" aria-label="close">✕</button>';
    document.body.appendChild(o); requestAnimationFrame(() => o.classList.add('on'));
    const im = $('rmA').querySelector('img'); im.onload = place; place();
    $('rmR').oninput = e => { R.cm = N(e.target.value); place(); };
    $('rmF').onchange = e => { const f = e.target.files[0]; if (!f) return; if (R.own) URL.revokeObjectURL(R.own); R.own = URL.createObjectURL(f); $('rmB').src = R.own; $('rmB').hidden = false; o.classList.add('own'); toast(U('Surat faqat telefoningizda qoladi', 'Фото остаётся только на вашем телефоне')); place(); };
    o.addEventListener('click', e => { const b = e.target.closest('[data-rm]'); if (!b) return; haptic(); if (b.dataset.rm === 'x') return closeRoom(); if (b.dataset.rm === 'wall') { R.wall = N(b.dataset.v); R.own = ''; $('rmB').hidden = true; o.classList.remove('own'); } else R.fr = b.dataset.v; place(); });
    // surish (1 barmoq) va kattalashtirish (2 barmoq)
    const pts = new Map(); let base = 0, cm0 = 0; const A1 = $('rmA'), gap = () => { const p = [...pts.values()]; return Math.hypot(p[0].x - p[1].x, p[0].y - p[1].y); };
    const S1 = $('rmS'); S1.addEventListener('pointerdown', e => { if (!pts.size && !e.target.closest('#rmA')) return; pts.set(e.pointerId, { x: e.clientX, y: e.clientY }); try { S1.setPointerCapture(e.pointerId); } catch (x) {} if (pts.size === 2) { base = gap(); cm0 = R.cm; } A1.classList.add('drag'); });
    S1.addEventListener('pointermove', e => { const p = pts.get(e.pointerId); if (!p) return; const b = S1.getBoundingClientRect(); if (pts.size === 1) { R.x = Math.max(.05, Math.min(.95, R.x + (e.clientX - p.x) / b.width)); R.y = Math.max(.05, Math.min(.9, R.y + (e.clientY - p.y) / b.height)); } pts.set(e.pointerId, { x: e.clientX, y: e.clientY }); if (pts.size === 2 && base) { R.cm = Math.round(Math.max(20, Math.min(180, cm0 * gap() / base))); $('rmR').value = R.cm; } place(); });
    ['pointerup', 'pointercancel'].forEach(k => S1.addEventListener(k, e => { pts.delete(e.pointerId); if (!pts.size) A1.classList.remove('drag'); }));
    try { tgApp && tgApp.BackButton && tgApp.BackButton.show(); } catch (e) {}
  }
  function place() {
    const o = $('room'); if (!o) return; const s = $('rmS').getBoundingClientRect(), a = $('rmA'), im = a.querySelector('img'), k = im.naturalWidth ? im.naturalHeight / im.naturalWidth : 1.2, w = s.width * R.cm / ROOM * (o.classList.contains('own') ? 1.3 : 1);
    a.style.width = w + 'px'; a.style.left = R.x * 100 + '%'; a.style.top = R.y * 100 + '%'; a.className = 'rm-a f-' + R.fr + (a.classList.contains('drag') ? ' drag' : ''); a.style.setProperty('--b', Math.max(3, w * .055) + 'px');
    $('rmS').style.background = WALL[R.wall]; $('rmN').textContent = R.cm + '×' + Math.round(R.cm * k) + ' ' + U('sm', 'см');
    $('rmZ').textContent = o.classList.contains('own') ? U('Suratda o‘lcham taxminiy', 'На фото размер примерный') : R.known ? U('Haqiqiy nisbatda: divan 2 metr', 'В реальном масштабе: диван 2 м') : U('Rassom o‘lchamni yozmagan — taxminiy', 'Размер не указан — примерно');
    o.querySelectorAll('[data-rm=wall]').forEach(b => b.classList.toggle('on', !R.own && N(b.dataset.v) === R.wall)); o.querySelectorAll('[data-rm=fr]').forEach(b => b.classList.toggle('on', b.dataset.v === R.fr));
  }
  function closeRoom() { const o = $('room'); if (!o) return false; if (R.own) URL.revokeObjectURL(R.own); R.own = ''; o.classList.remove('on'); setTimeout(() => o.remove(), 260); return true; }
  window.closeRoom = closeRoom; addEventListener('resize', place);

  // ---------- BUYURTMA ----------
  const O = { ref: 0, more: false, to: 0, name: '', kind: '', style: '', size: '', when: '', budget: '', note: '', city: '' };
  const KIND = () => [U('Portret', 'Портрет'), U('Oilaviy portret', 'Семейный портрет'), U('Manzara', 'Пейзаж'), U('Interyer uchun', 'В интерьер'), U('Sovg‘a', 'Подарок'), U('Kalligrafiya', 'Каллиграфия'), U('Devor rasmi', 'Роспись стены')];
  const pick = (k, list) => '<div class="wrap">' + list.map(v => '<button type="button" class="key ' + (O[k] === v ? 'on' : '') + '" data-act="ao-set" data-k="' + k + '" data-v="' + esc(v) + '">' + esc(k === 'style' ? cat(v) : v) + '</button>').join('') + '</div>';
  // Avval rasm tanlanadi (ko'z bilan), keyin 2 ta savol. Qolgani ixtiyoriy va yig'ilgan
  const refs = () => G.items.filter(w => w.status !== 'sold' && (!O.to || N(w.artist.id) === O.to)).slice(0, 30); // faqat odamlar qo'ygan rasmlar
  const orderHtml = () => {
    const L = refs(), r = O.ref && find(O.ref), real = r && !r.sample && r.artist, n = (k, s) => '<div class="qdm"><i>' + k + '</i><b>' + esc(s) + '</b></div>';
    return '<div class="sh-h"><h2>' + esc(O.to ? U('Buyurtma: ', 'Заказ: ') + O.name : U('Rasm buyurtma qilish', 'Заказать картину')) + '</h2><p>' + esc(L.length ? U('Yoqqan rasmni tanlang va nima xohlayotganingizni yozing.', 'Выберите картину и напишите, что хотите.') : U('Nima xohlayotganingizni yozing, rassomlar javob beradi.', 'Напишите, что хотите, художники ответят.')) + '</p></div>' +
    (L.length ? n(1, U('Qaysi biriga o‘xshasin?', 'Какая ближе?')) + '<div class="rf">' + L.map(w => '<button type="button" class="' + (O.ref === w.id ? 'on' : '') + '" data-act="ao-ref" data-id="' + w.id + '">' + IMG(src(w, true), '', w.title) + '<b>' + esc(w.title) + '</b><small>' + esc(w.artist.name) + '</small></button>').join('') + '</div>' : '') +
    (L.length ? n(2, U('Nima xohlaysiz?', 'Что вы хотите?')) : '') + '<div class="card"><textarea id="aoN" maxlength="600" placeholder="' + esc(U('Masalan: onamning 60 yoshiga portret, eski fotodan', 'Например: портрет маме на 60 лет, со старого фото')) + '">' + esc(O.note) + '</textarea>' +
    '<details class="ez" id="aoM" ' + (O.more ? 'open' : '') + '><summary>' + esc(U('Narx, o‘lcham, muddat (ixtiyoriy)', 'Цена, размер, срок (необязательно)')) + '</summary><label class="f">' + esc(U('Byudjet, so‘m', 'Бюджет, сум')) + '</label><input id="aoB" inputmode="numeric" maxlength="13" placeholder="500 000" value="' + esc(O.budget) + '"><label class="f">' + esc(U('Turi', 'Тип')) + '</label>' + pick('kind', KIND()) + '<label class="f">' + esc(U('O‘lcham, sm', 'Размер, см')) + '</label>' + pick('size', ['30×40', '50×70', '70×100', U('Maslahat kerak', 'Посоветуйте')]) + '<label class="f">' + esc(U('Qachongacha?', 'К какому сроку?')) + '</label>' + pick('when', [U('1 hafta', '1 неделя'), U('2 hafta', '2 недели'), U('1 oy', '1 месяц'), U('Shoshilmayman', 'Не спешу')]) +
    '<label class="f">' + esc(U('Nima bilan chizilsin?', 'Чем рисовать?')) + '</label>' + pick('style', ['Moybo‘yoq', 'Akril', 'Akvarel', 'Grafika', 'Raqamli san‘at']) + '<label class="f">' + esc(U('Shahar', 'Город')) + '</label><input id="aoC" maxlength="40" placeholder="Toshkent" value="' + esc(O.city) + '"></details></div>' +
    (O.to ? '<button type="button" class="key gold btn block" data-act="ao-send">' + esc(U('Rassomga yozish', 'Написать художнику')) + '</button>' :
      (real ? '<button type="button" class="key gold btn block" data-act="ao-send" data-to="' + N(r.artist.id) + '">' + esc(U('Shu rassomga yozish: ', 'Написать автору: ') + r.artist.name) + '</button>' : '') + '<button type="button" class="key ' + (real ? '' : 'gold ') + 'btn block" data-act="ao-send">' + esc(U('Hamma rassomlarga yuborish', 'Отправить всем художникам')) + '</button>') +
    '<div class="hint" style="text-align:center">' + esc(O.to ? U('Tayyor xabar chatda ochiladi, o‘qib yuborasiz.', 'Готовое сообщение откроется в чате.') : U('E’lon chiqadi, rassomlar sizga o‘zi yozadi.', 'Объявление увидят художники и напишут вам.')) + '</div>';
  };
  const oRead = () => { if ($('aoB')) { O.budget = $('aoB').value; O.note = $('aoN').value; O.city = $('aoC').value; O.more = $('aoM').open; } };
  const money = v => { const n = N(String(v).replace(/\D/g, '')); return n ? somX(n) : ''; };

  // ---------- ASAR QO'YISH ----------
  const D = { move: 0, image: null, prev: '', title: '', style: '', w: '', h: '', price: '', desc: '', name: '', city: '', bio: '', agree: false }; let saving = false;
  function addHtml() {
    const p = S.me && S.me.profile, need = !p, inp = (k, l, ph, x) => '<label class="f">' + esc(l) + '</label><input data-ad="' + k + '" maxlength="80" placeholder="' + esc(ph) + '" value="' + esc(D[k]) + '" ' + (x || '') + '>';
    const old = ((S.me && S.me.works) || []).filter(w => w.section !== 'art' && w.image_id);
    const pickOld = old.length ? '<div class="card"><label class="f">' + esc(U('Portfoliongizdagi rasm shu asarmi? Bosing — galereyaga o‘tadi', 'Работа уже в портфолио? Нажмите — перенесём в галерею')) + '</label><div class="ad-old">' + old.map(w => '<button type="button" class="' + (D.move === N(w.id) ? 'on' : '') + '" data-act="ad-old" data-id="' + N(w.id) + '">' + IMG(img(w.image_id, 't'), '', w.title) + '</button>').join('') + '</div></div>' : '';
    return '<div class="sh-h"><h2>' + esc(U('Asaringizni devorga ilamiz', 'Вешаем вашу работу')) + '</h2><p>' + esc(U('Suratga oling, nomini yozing — tamom. Bepul.', 'Сфотографируйте, назовите — готово. Бесплатно.')) + '</p></div>' + pickOld + '<label class="ad-w ' + (D.prev ? 'has' : '') + '"><i class="beam"></i>' + (D.prev ? '<span class="fr"><img src="' + esc(D.prev) + '" alt=""></span><em>' + esc(U('Almashtirish', 'Заменить')) + '</em>' : '<span class="ad-e"><b>+</b>' + esc(U('Asar suratini tanlang', 'Выберите фото работы')) + '<small>' + esc(U('Kunduzgi yorug‘likda, to‘g‘ridan, soyasiz', 'При дневном свете, прямо, без теней')) + '</small></span>') + '<input type="file" accept="image/*" id="adF" hidden></label><div class="card">' +
      (D.image && window.askXai ? '<button type="button" class="key btn block" data-act="ad-ai">' + esc(U('Xalilboy nom va tavsif yozib bersin', 'Пусть Халилбой придумает название')) + '</button>' : '') +
      inp('title', U('Asar nomi', 'Название') + ' *', U('Masalan: Eski shahar', 'Например: Старый город')) + '<label class="f">' + esc(U('Texnika', 'Техника')) + ' *</label><div class="wrap">' + S.meta.groups.art.items.map(v => '<button type="button" class="key ' + (D.style === v ? 'on' : '') + '" data-act="ad-st" data-v="' + esc(v) + '">' + esc(cat(v)) + '</button>').join('') + '</div>' +
      '<div class="row3"><div>' + inp('w', U('Eni, sm', 'Ширина, см'), '50', 'inputmode="numeric"') + '</div><div>' + inp('h', U('Bo‘yi, sm', 'Высота, см'), '70', 'inputmode="numeric"') + '</div><div>' + inp('price', U('Narxi, so‘m', 'Цена, сум'), '900 000', 'inputmode="numeric"') + '</div></div><div class="hint">' + esc(U('O‘lchamni yozsangiz, xaridor asarni o‘z devorida haqiqiy kattalikda ko‘radi.', 'Укажите размер — покупатель увидит работу на своей стене в масштабе.')) + '</div>' +
      '<label class="f">' + esc(U('Hikoyasi', 'История')) + '</label><textarea data-ad="desc" maxlength="440" placeholder="' + esc(U('Nima tasvirlangan, qanday paydo bo‘lgan?', 'Что изображено, как появилась?')) + '">' + esc(D.desc) + '</textarea>' +
      (need ? '<div class="reg-sec"><span>★</span>' + esc(U('Siz haqingizda (bir marta)', 'О вас (один раз)')) + '</div>' + inp('name', U('Ismingiz', 'Имя') + ' *', '') + inp('city', U('Shahar', 'Город'), 'Toshkent') + '<label class="f">' + esc(U('Bir gapda o‘zingiz', 'Одно предложение о себе')) + ' *</label><textarea data-ad="bio" maxlength="400" placeholder="' + esc(U('Masalan: 7 yildan beri moybo‘yoqda manzara chizaman, buyurtma olaman', 'Например: 7 лет пишу пейзажи маслом, беру заказы')) + '">' + esc(D.bio) + '</textarea><label class="chk"><input type="checkbox" data-ad="agree" ' + (D.agree ? 'checked' : '') + '><span>' + esc(t('agree')) + '</span></label>' : '') +
      '<button type="button" class="key gold btn block" data-act="ad-save" ' + (saving ? 'disabled' : '') + '>' + esc(saving ? U('Ilinyapti…', 'Вешаем…') : U('Galereyaga ilish', 'Повесить в галерею')) + '</button></div>';
  }
  async function addOpen() {
    if (!S.initData) return toast(U('Ilovani Telegram bot ichidan oching', 'Откройте приложение в Telegram'));
    openSheet('<div class="empty">' + esc(t('loading')) + '</div>');
    try { S.me = await api(P + '&me=1'); } catch (e) { return setSheet('<div class="card"><div class="title">' + esc(errMsg(e.message)) + '</div></div>'); }
    const p = S.me.profile;
    if (!S.me.username) return setSheet('<div class="g-inv"><b>' + esc(U('Avval Telegram’da @username qo‘ying.', 'Сначала задайте @username в Telegram.')) + '</b><p>' + esc(U('Telegram → Sozlamalar → Foydalanuvchi nomi. Keyin shu yerga qayting.', 'Telegram → Настройки → Имя пользователя. Затем вернитесь сюда.')) + '</p></div>');
    if (!D.name && S.user) D.name = [S.user.first_name, S.user.last_name].filter(Boolean).join(' ');
    setSheet(addHtml());
  }
  async function addSave() {
    const p = S.me.profile, no = m => toast(m); if (saving) return;
    if (!D.image && !D.move) return no(U('Asar suratini tanlang', 'Выберите фото')); if (D.title.trim().length < 2) return no(U('Asar nomini yozing', 'Напишите название')); if (!D.style) return no(U('Texnikani tanlang', 'Выберите технику'));
    if (!p) { if (D.name.trim().length < 2) return no(U('Ismingizni yozing', 'Напишите имя')); if (D.bio.trim().length < 10) return no(U('O‘zingiz haqingizda bir gap yozing', 'Напишите о себе одно предложение')); if (!D.agree) return no(U('Qoidalarga rozilik bering', 'Подтвердите согласие')); }
    saving = true; setSheet(addHtml());
    try {
      if (!p) { await api(P + '&act=profile', 'POST', { kind: 'artist', name: D.name.trim(), bio: D.bio.trim(), city: D.city.trim(), specialties: [D.style], agree: true }); S.me.profile = { kind: 'artist', name: D.name, bio: D.bio, city: D.city, specialties: [D.style] }; S.draft = null; }
      const z = N(D.w) >= 5 && N(D.h) >= 5 ? N(D.w) + '×' + N(D.h) + ' sm. ' : '';
      await api(P + (D.move ? '&act=toart' : '&act=work'), 'POST', { id: D.move || undefined, art: true, title: D.title.trim(), style: D.style, price: money(D.price), description: (z + D.desc.trim()).trim(), image: D.image });
      window._fresh = Date.now() + 60000; Object.assign(D, { move: 0, image: null, prev: '', title: '', style: '', w: '', h: '', price: '', desc: '' }); saving = false; S.home = S.me = S.draft = null; G.style = G.q = '';
      closeSheet(); if ($('artBox')) $('artBox').innerHTML = ''; showTab('art'); scrollTo({ top: 0 }); confetti(); toast(U('Asaringiz galereyada!', 'Работа в галерее!'));
    } catch (e) { saving = false; setSheet(addHtml()); toast(errMsg(e.message)); }
  }
  /** Xalilboy tayyorlagan kartochka */
  window.useArt = d => { Object.assign(D, { title: d.title || D.title, style: d.style || D.style, desc: d.description || D.desc, price: d.price || D.price }); if (d.prev && d.image) { D.move = 0; D.prev = d.prev; D.image = d.image; } addOpen(); };
  document.addEventListener('input', e => { const k = e.target.dataset && e.target.dataset.ad; if (k) D[k] = e.target.type === 'checkbox' ? e.target.checked : e.target.value; });
  document.addEventListener('change', async e => { if (e.target.id !== 'adF' || !e.target.files[0]) return; const f = e.target.files[0]; try { const o = await prep(f, false); D.move = 0; D.image = o; D.prev = 'data:image/jpeg;base64,' + o.thumb; setSheet(addHtml()); } catch (x) { toast(errMsg(x.message)); } });

  Object.assign(A, {
    'art-room': el => room(N(el.dataset.id)),
    'art-style': el => { G.style = el.dataset.v; renderArtFilters(); loadArt(); },
    'art-ask': el => { const w = find(N(el.dataset.id)); if (w) chatDraft(w.artist.id, U('Assalomu alaykum! «', 'Здравствуйте! Меня интересует работа «') + w.title + U('» asari menga yoqdi. Hali sotuvdami? Yetkazib bera olasizmi?', '». Она ещё продаётся? Есть ли доставка?')); },
    'ao-ref': el => { oRead(); const id = N(el.dataset.id); O.ref = O.ref === id ? 0 : id; const y = $('sheet').scrollTop, r = document.querySelector('.rf'), x = r ? r.scrollLeft : 0; setSheet(orderHtml()); $('sheet').scrollTop = y; if (document.querySelector('.rf')) document.querySelector('.rf').scrollLeft = x; },
    'art-show': async el => { el.disabled = true; try { const r = await api(P + '&act=show', 'POST', {}); MY.at = 0; window._fresh = Date.now() + 60000; toast(r.open ? U('Asarlaringiz endi hammaga ko‘rinadi', 'Ваши работы теперь видны всем') : U('Admin tekshiruviga yuborildi: ', 'На проверке у админа: ') + r.why.join(', ')); await loadArt(); mine(); } catch (e) { toast(errMsg(e.message)); } el.disabled = false; },
    'art-order': el => { if (!G.loaded) loadArt().then(() => { if ($('aoN')) { oRead(); setSheet(orderHtml()); } }); Object.assign(O, { ref: N(el.dataset.ref), to: N(el.dataset.to), name: el.dataset.n || '', style: el.dataset.st || O.style }); openSheet(orderHtml()); },
    'ao-set': el => { oRead(); O[el.dataset.k] = O[el.dataset.k] === el.dataset.v ? '' : el.dataset.v; const y = $('sheet').scrollTop; setSheet(orderHtml()); $('sheet').scrollTop = y; },
    'ao-send': async el => {
      oRead(); const rf = O.ref && find(O.ref), to = O.to || N(el.dataset.to); if (!O.kind && !rf && O.note.trim().length < 5) return toast(U('Rasm tanlang yoki nima kerakligini yozing', 'Выберите картину или напишите, что нужно')); const b = money(O.budget), what = O.kind || (rf ? U('Shunga o‘xshash rasm', 'Похожая картина') : U('Rasm', 'Картина'));
      const L = [rf && U('Yoqqan asar: «', 'Понравилась работа: «') + rf.title + '»' + (rf.sample ? '' : ' — ' + rf.artist.name), O.style && U('Texnika: ', 'Техника: ') + cat(O.style), O.size && U('O‘lcham: ', 'Размер: ') + O.size, O.when && U('Muddat: ', 'Срок: ') + O.when, b && U('Byudjet: ', 'Бюджет: ') + b, O.note.trim()].filter(Boolean).join('\n');
      if (to) return chatDraft(to, U('Assalomu alaykum! Buyurtma bermoqchiman: ', 'Здравствуйте! Хочу заказать: ') + what + '\n' + L);
      if (!S.initData) return toast(U('Ilovani Telegram bot ichidan oching', 'Откройте приложение в Telegram'));
      el.disabled = true;
      try { await api('/api/posts', 'POST', { cat: 'Rassom (buyurtma)', role: 'Brend', title: what + (O.size ? ' · ' + O.size : ''), desc: L || what, price: b || U('Kelishiladi', 'Договорная'), city: O.city.trim(), deadline: O.when }); Object.assign(O, { ref: 0, kind: '', size: '', when: '', budget: '', note: '' }); window._fresh = Date.now() + 60000; closeSheet(); confetti(); toast(U('Buyurtma chiqdi. Rassomlarga xabar ketdi', 'Заказ опубликован, художники уведомлены')); loadFeed(); }
      catch (e) { toast(errMsg(e.message)); el.disabled = false; }
    },
    'art-add': () => addOpen(),
    'to-art': async el => { await addOpen(); A['ad-old'](el); },
    'ad-old': el => { const w = S.me.works.find(x => N(x.id) === N(el.dataset.id)); if (!w) return; Object.assign(D, { move: N(w.id), image: null, prev: img(w.image_id, 't'), title: w.title || '', desc: w.description || '', price: D.price }); setSheet(addHtml()); }, 'ad-st': el => { D.style = el.dataset.v; const y = $('sheet').scrollTop; setSheet(addHtml()); $('sheet').scrollTop = y; }, 'ad-save': () => addSave(),
    'ad-ai': () => { const im = D.image, pv = D.prev; closeSheet(); askXai(U('Bu mening asarim. Rasmga qarab nom, texnika va jonli tavsif yozib, kartochkasini tayyorla.', 'Это моя работа. Придумай название, технику и описание и заполни карточку.'), im, pv); }
  });
})();
