// SYNAPSE 1.0 — BOSH SAHIFA. Bitta savol: «Nima kerak?» Qolgani shundan boshlanadi.
(() => {
  const U = (uz, ru) => L3(uz, ru, uz), N = v => Number(v) || 0;
  const SVG = k => '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + ICON[k] + '</svg>';
  const GO = () => [['brand', 'people', U('Odam topmoqchiman', 'Ищу специалиста'), U('Videochi, SMM, dizayner, model', 'Видео, SMM, дизайн, модель')], ['creator', 'post', U('Ish topmoqchiman', 'Ищу заказы'), U('Kimga odam kerakligini ko‘raman', 'Посмотреть, кому нужны люди')]];
  const MORE = () => [['tab', 'art', U('Rassomlar va rasmlar', 'Художники и картины')], ['tab', 'scen', U('Tayyor video senariylar', 'Готовые сценарии видео')], ['ads', '', U('Bloger reklamasi', 'Реклама у блогеров')], ['xai', '', U('Xalilboy — AI yordamchi', 'Халилбой — AI-помощник')]];
  window.homeHtml = () => '<div class="hm"><h1>' + esc(U('Video, reklama yoki dizayn uchun odam toping', 'Найдите человека для видео, рекламы или дизайна')) + '</h1><p class="hm-p">' + esc(U('Biznes odam topadi, mutaxassis ish topadi. Bepul.', 'Бизнес находит людей, специалисты — заказы. Бесплатно.')) + '</p></div><div class="hm-g">' +
    GO().map(([r, ic, n, d]) => '<button type="button" class="hm-b ' + r + '" data-act="hm-go" data-v="' + r + '">' + SVG(ic) + '<span><b>' + esc(n) + '</b><small>' + esc(d) + '</small></span><i>→</i></button>').join('') + '</div>' +
    '<ol class="hm-s">' + [U('Odamni tanlang', 'Выберите'), U('Chatda yozing', 'Напишите'), U('Narxni kelishing', 'Договоритесь')].map(x => '<li>' + esc(x) + '</li>').join('') + '</ol><div id="homeRows"></div><details class="ez hm-m"><summary>' + esc(U('Yana nimalar bor?', 'Что ещё есть?')) + '</summary>' + MORE().map(([a, v, n]) => '<button type="button" data-act="' + a + '" data-v="' + v + '">' + esc(n) + '<i>→</i></button>').join('') + '</details>';
  // Rol shu yerda tanlanadi: alohida «Siz kimsiz?» oynasi kerak emas
  A['hm-go'] = el => { const v = el.dataset.v; A['onb-set']({ dataset: { v } }); if (v === 'brand') return openTab('people'); S.feed.cat = ''; A['feed-jobs'](el); };
  renderHome = function () {
    const box = $('homeRows'), d = S.home; if (!box) return; let h = S.mystats && S.mystats.has ? creatorBlock() : '';
    if (d && d.profiles.length) h += '<div class="sec-title">' + esc(U('Yangi kelganlar', 'Новые лица')) + '</div><div class="hs">' + d.profiles.map(p => '<button type="button" class="mp" data-act="open-profile" data-id="' + N(p.id) + '">' + avatar(p) + '<div class="n">' + esc(p.name) + (p.verified ? ' <span class="ver">✔</span>' : '') + '</div><div class="s">' + esc(cat(p.spec)) + '</div></button>').join('') + '</div>';
    else if (d) h += '<div class="g-inv"><b>' + esc(U('Birinchi bo‘ling.', 'Будьте первым.')) + '</b><p>' + esc(U('Birinchi 100 profil «Asoschi» nishonini abadiy oladi.', 'Первые 100 профилей получают знак «Основатель».')) + '</p><button type="button" class="key gold btn block" data-act="tab" data-v="me">' + esc(U('Profil ochish', 'Создать профиль')) + '</button></div>';
    box.innerHTML = h; if ($('homeNews')) $('homeNews').innerHTML = topBlock() + newsBlock();
  };
})();
