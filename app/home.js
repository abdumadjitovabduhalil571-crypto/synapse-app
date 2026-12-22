// SYNAPSE 1.0 — BOSH SAHIFA. Bitta savol: «Nima kerak?» Qolgani shundan boshlanadi.
(() => {
  const U = (uz, ru) => L3(uz, ru, uz), N = v => Number(v) || 0;
  const ASK = () => [[U('Mobilograf topib ber', 'Найди мобилографа'), 'x'], [U('Reels rejasi tuz', 'План съёмки Reels'), 'x'], [U('Portret buyurtma', 'Заказать портрет'), 'art-order'], [U('E’lon yozib ber', 'Напиши объявление'), 'x'], [U('Narxim qancha?', 'Сколько брать?'), 'x']];
  const DOOR = () => [['people', U('Ijrochilar', 'Исполнители'), U('mobilograf, SMM, model', 'мобилограф, SMM, модель')], ['art', U('Rassomlar', 'Художники'), U('galereya va buyurtma', 'галерея и заказ')], ['scen', U('Senariylar', 'Сценарии'), U('tayyor g‘oyalar', 'готовые идеи')], ['post', U('E’lon berish', 'Дать объявление'), U('1 daqiqa, bepul', '1 минута, бесплатно')]];
  window.homeHtml = () => '<div class="hm"><div class="hm-k">SYNAPSE 1.0 · ' + esc(U('hammasi bepul', 'всё бесплатно')) + '</div><h1>' + U('Talantingni yashirma. <em>Maydonga chiq.</em>', 'Не прячь талант. <em>Выходи на поле.</em>') + '</h1>' +
    '<button type="button" class="hm-q" data-act="xai"><span class="hm-o"></span><span>' + esc(U('Nima kerak? Xalilboyga ayting', 'Что нужно? Скажите Халилбою')) + '</span><i>→</i></button><div class="hm-c">' + ASK().map(([n, a]) => a === 'x' ? '<button type="button" data-xa="' + esc(n) + '">' + esc(n) + '</button>' : '<button type="button" data-act="' + a + '">' + esc(n) + '</button>').join('') + '</div></div>' +
    '<div class="hm-d">' + DOOR().map(([k, n, d]) => '<button type="button" data-act="tab" data-v="' + k + '"><b>' + esc(n) + '</b><small>' + esc(d) + '</small></button>').join('') + '</div><div id="homeRows"></div>';
  renderHome = function () {
    const box = $('homeRows'), d = S.home; if (!box) return; let h = creatorBlock();
    const art = d && (d.art || []).length ? d.art : null;
    h += '<button type="button" class="hm-a" data-act="tab" data-v="art"><span class="hm-ap">' + (art ? art.slice(0, 3).map(w => IMG(img(w.image_id, 't'), '', w.title)) : ['registon', 'anor', 'atlas'].map(k => IMG('img/art/' + k + '.jpg', '', ''))).join('') + '</span><span class="hm-at"><b>' + esc(U('Galereya ochildi', 'Галерея открыта')) + '</b><small>' + esc(U('Asarni o‘z devoringizda ko‘ring', 'Примерьте картину на свою стену')) + '</small></span><i>→</i></button>';
    if (d && d.profiles.length) h += '<div class="sec-title">' + esc(U('Yangi kelganlar', 'Новые лица')) + '</div><div class="hs">' + d.profiles.map(p => '<button type="button" class="mp" data-act="open-profile" data-id="' + N(p.id) + '">' + avatar(p) + '<div class="n">' + esc(p.name) + (p.verified ? ' <span class="ver">✔</span>' : '') + '</div><div class="s">' + esc(cat(p.spec)) + '</div></button>').join('') + '</div>';
    else if (d) h += '<div class="g-inv"><b>' + esc(U('Birinchi bo‘ling.', 'Будьте первым.')) + '</b><p>' + esc(U('Birinchi 100 profil «Asoschi» nishonini abadiy oladi.', 'Первые 100 профилей получают знак «Основатель».')) + '</p><button type="button" class="key gold btn block" data-act="tab" data-v="me">' + esc(U('Profil ochish', 'Создать профиль')) + '</button></div>';
    box.innerHTML = h; if ($('homeNews')) $('homeNews').innerHTML = topBlock() + newsBlock();
  };
})();
