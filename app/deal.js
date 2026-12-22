// SYNAPSE 1.0 — KELISHUV OYNASI. Ilova pul olmaydi: ish, narx, muddat va holat yoziladi.
// Qaysi tugma chiqishini server aytadi (x.can) — qoidalar api/_rules.js da.
(() => {
  const U = (uz, ru) => L3(uz, ru, uz), N = v => Number(v) || 0;
  const ST = () => ({ offer: U('Taklif', 'Предложение'), accepted: U('Ish ketyapti', 'В работе'), delivered: U('Tekshiruvda', 'На проверке'), done: U('Bajarildi', 'Завершено'), dispute: U('Nizo — admin ko‘ryapti', 'Спор — смотрит админ'), cancelled: U('Bekor qilingan', 'Отменено'), declined: U('Rad etilgan', 'Отклонено'), refunded: U('Nizo yopilgan', 'Спор закрыт'), paying: U('Eski to‘lov tekshiruvi', 'Проверка оплаты') });
  const STEP = { offer: 0, accepted: 1, delivered: 2, done: 3 };
  const sum = n => N(n) ? somX(n) : U('Narx kelishiladi', 'Цена договорная');
  const next = x => { // hozir kimning navbati
    const cl = x.role === 'client';
    return { offer: x.by === 'me' ? U('Javobini kutyapmiz.', 'Ждём ответа.') : U('Shartlar to‘g‘rimi? Javob sizdan.', 'Условия верны? Ответ за вами.'), accepted: cl ? U('Ijrochi ishlayapti. Tayyor bo‘lsa, shu yerda topshiradi.', 'Исполнитель работает и сдаст работу здесь.') : U('Navbat sizda: ishni qiling va shu yerda topshiring.', 'Ваш ход: сделайте и сдайте здесь.'), delivered: cl ? U('Ko‘rib chiqing. 72 soat jim tursangiz, o‘zi qabul bo‘ladi.', 'Проверьте. Через 72 часа примется автоматически.') : U('Mijoz tekshiryapti (72 soatgacha).', 'Клиент проверяет (до 72 часов).'), dispute: U('Dalillarni (rasm, yozishma) shu chatga tashlang.', 'Пришлите доказательства в этот чат.'), cancelled: x.reason ? U('Sabab: ', 'Причина: ') + x.reason : '' }[x.status] || '';
  };
  const LAB = () => ({ accept: U('Roziman, boshladik', 'Согласен, начинаем'), decline: U('Yo‘q', 'Нет'), deliver: U('Ishni topshirish', 'Сдать работу'), done: U('Qabul qildim', 'Принимаю'), revise: U('Tuzatish kerak', 'Нужны правки'), cancel: U('Bekor qilish', 'Отменить'), dispute: U('Nizo', 'Спор') });
  function acts(x, rated) {
    const B = (a, cls) => '<button type="button" class="key btn sm ' + (cls || '') + '" data-act="deal-do" data-id="' + N(x.id) + '" data-a="' + a + '">' + esc(LAB()[a]) + '</button>';
    let h = (x.can || []).map(a => B(a, { accept: 'gold', deliver: 'gold', done: 'gold', dispute: 'danger', cancel: 'ghost', decline: 'ghost' }[a])).join('');
    if (x.status === 'done') h += (rated ? '' : '<button type="button" class="key btn sm gold" data-act="deal-do" data-id="' + N(x.id) + '" data-a="rate">' + esc(U('Baho qo‘yish', 'Оценить')) + '</button>') + '<button type="button" class="key btn sm ghost" data-act="deal-akt" data-id="' + N(x.id) + '">' + esc(U('Akt', 'Акт')) + '</button>';
    return h;
  }
  function card(x, rated) {
    const s = STEP[x.status], late = x.deadline && x.status === 'accepted' && x.deadline < new Date().toISOString().slice(0, 10);
    return '<div class="dv ' + esc(x.status) + '"><div class="dv-h"><b>' + esc(x.title) + '</b><span>' + esc(ST()[x.status] || x.status) + '</span></div><div class="dv-p">' + esc(sum(x.price)) + '<small>' + (x.deadline ? esc(U('muddat ', 'срок ') + x.deadline.split('-').reverse().slice(0, 2).join('.')) + ' · ' : '') + N(x.rev_used) + '/' + N(x.revisions) + ' ' + esc(U('tuzatish', 'правок')) + '</small></div>' +
      (s != null ? '<div class="dv-s">' + [0, 1, 2, 3].map(i => '<i class="' + (i <= s ? 'on' : '') + '"></i>').join('') + '</div>' : '') + (late ? '<div class="dv-l">' + esc(U('Muddat o‘tdi — chatda aniqlashtiring', 'Срок прошёл — уточните в чате')) + '</div>' : '') +
      (x.details ? '<details class="dv-d"><summary>' + esc(U('Shartlar', 'Условия')) + '</summary>' + esc(x.details) + '</details>' : '') + '<p>' + esc(next(x)) + '</p><div class="dl-a">' + acts(x, rated) + '</div></div>';
  }
  renderDeals = function () {
    const box = $('cvDeals'), d = CH.d; if (!box || !d) return; const rated = d.rated || [];
    const show = d.deals.filter(x => !['declined', 'refunded'].includes(x.status) && !(x.status === 'cancelled' && !(x.can || []).includes('dispute')) && !(x.status === 'done' && rated.includes(x.id)));
    const k = JSON.stringify([show, rated, LI]); if (box.dataset.k === k) return; box.dataset.k = k;
    const h = show.map(x => card(x, rated.includes(x.id))); box.innerHTML = h.length > 1 ? '<div class="dl-row">' + h.join('') + '</div>' : h.join('');
  };
  dealForm = function () {
    const f = CH.form, seg = (act, list, cur) => '<div class="seg">' + list.map(([k, n]) => '<button type="button" class="key ' + (cur === k ? 'on' : '') + '" data-act="' + act + '" data-v="' + k + '">' + esc(n) + '</button>').join('') + '</div>';
    return '<div class="sh-h"><h2>' + esc(U('Qo‘l tashlaymiz', 'По рукам')) + '</h2><p>' + esc(U('Gap havoda qolmasin: ish, narx, muddat yozilsin. Ikkinchi tomon rozi bo‘lsa, ish boshlanadi.', 'Чтобы слова не повисли в воздухе: работа, цена и срок записаны. Второй согласен — начинаем.')) + '</p></div><div class="card">' +
      '<label class="f">' + esc(U('Siz kimsiz?', 'Кто вы?')) + '</label>' + seg('df-role', [['client', U('Buyurtmachi', 'Заказчик')], ['worker', U('Ijrochi', 'Исполнитель')]], f.role) +
      '<label class="f">' + esc(U('Ish', 'Работа')) + ' *</label><input id="dfT" maxlength="90" placeholder="' + esc(U('3 ta Reels kofe shop uchun', '3 Reels для кофейни')) + '" value="' + esc(f.title) + '">' +
      '<label class="f">' + esc(U('Aniq shartlar', 'Точные условия')) + '</label><textarea id="dfD" maxlength="800" placeholder="' + esc(U('Nima tayyor bo‘ladi, qaysi shaklda, to‘lovni qachon va qanday kelishdingiz', 'Что будет готово, в каком виде, когда и как договорились об оплате')) + '">' + esc(f.details) + '</textarea>' +
      '<div class="row2"><div><label class="f">' + esc(U('Narx (so‘m)', 'Цена (сум)')) + '</label><input id="dfP" inputmode="numeric" maxlength="13" placeholder="500 000" value="' + esc(f.price) + '"></div><div><label class="f">' + esc(U('Muddat', 'Срок')) + '</label><input id="dfDl" type="date" value="' + esc(f.deadline) + '"></div></div>' +
      '<label class="f">' + esc(U('Bepul tuzatishlar', 'Бесплатные правки')) + '</label><div class="seg four">' + [0, 1, 2, 3].map(n => '<button type="button" class="key ' + (f.revisions === n ? 'on' : '') + '" data-act="df-rev" data-v="' + n + '">' + n + '</button>').join('') + '</div>' +
      '<div class="hint">' + esc(U('SYNAPSE pul olmaydi va saqlamaydi. To‘lov — o‘zaro kelishuv. Maslahat: yarmi boshida, yarmi topshirganda.', 'SYNAPSE не принимает и не хранит деньги. Совет: половина вначале, половина при сдаче.')) + '</div><button type="button" class="key gold btn block" data-act="df-send">' + esc(U('Taklifni yuborish', 'Отправить предложение')) + '</button></div>';
  };
  noteSheet = function (id, act) {
    const x = CH.d && CH.d.deals.find(d => d.id === id); if (!x) return;
    const T = { deliver: [U('Ishni topshirish', 'Сдать работу'), U('Havola (Drive, Telegram…) va izoh', 'Ссылка (Drive, Telegram…) и комментарий'), U('Topshirdim', 'Сдаю')], revise: [U('Nimani tuzatamiz?', 'Что исправить?'), U('Aniq yozing: nima, qayerda, qanday bo‘lsin', 'Точно: что, где и как должно быть'), U('Yuborish', 'Отправить')],
      cancel: [U('Nega bekor qilyapsiz?', 'Почему отменяете?'), U('Rostini yozing — ikkinchi tomon ko‘radi va 7 kun ichida nizo ocha oladi', 'Напишите честно — вторая сторона увидит и сможет открыть спор 7 дней'), U('Bekor qilish', 'Отменить')], dispute: [U('Nima bo‘ldi?', 'Что случилось?'), U('Faktlar: nima kelishildi, nima bo‘lmadi', 'Факты: о чём договорились и что не так'), U('Nizo ochish', 'Открыть спор')] }[act]; if (!T) return;
    openSheet('<div class="sh-h"><h2>' + esc(T[0]) + '</h2><p>' + esc(x.title) + ' · ' + esc(sum(x.price)) + '</p></div><div class="card"><label class="f">' + esc(T[1]) + '</label><textarea id="dnT" maxlength="500"></textarea><button type="button" class="key gold btn block" data-act="deal-go" data-a="' + act + '" data-id="' + id + '">' + esc(T[2]) + '</button></div>');
  };
  const MIN = { cancel: 10, dispute: 10, revise: 5 };
  Object.assign(A, {
    'deal-new': () => { CH.form = CH.form || { role: S.role === 'creator' ? 'worker' : 'client', title: '', details: '', price: '', deadline: '', revisions: 1 }; openSheet(dealForm()); },
    'df-send': async el => {
      dfRead(); const f = CH.form, price = N(String(f.price).replace(/\D/g, ''));
      if (f.title.trim().length < 3) return toast(U('Ish nomini yozing', 'Укажите название')); if (price && price < 10000) return toast(U('Narx kamida 10 000 so‘m (yoki bo‘sh)', 'Цена от 10 000 сум (или пусто)'));
      el.disabled = true;
      try { await api('/api/posts?deal=1', 'POST', { chat: CH.cur, role: f.role, title: f.title, details: f.details, price, deadline: f.deadline, revisions: f.revisions }); CH.form = null; closeSheet(); haptic(); await pollChat(); } catch (e) { toast(errMsg(e.message)); el.disabled = false; }
    },
    'deal-do': async el => {
      const id = N(el.dataset.id), a = el.dataset.a, x = CH.d && CH.d.deals.find(d => d.id === id);
      if (a === 'rate') return rateSheet(id); if (['deliver', 'revise', 'dispute'].includes(a) || (a === 'cancel' && x && x.status !== 'offer')) return noteSheet(id, a);
      if (['decline', 'done', 'cancel'].includes(a) && !confirm(a === 'done' ? U('Ishni qabul qilasizmi? Keyin qaytarib bo‘lmaydi.', 'Принять работу? Отменить нельзя.') : U('Ishonchingiz komilmi?', 'Вы уверены?'))) return;
      el.disabled = true; try { await api('/api/posts?dealact=' + id, 'POST', { act: a }); haptic(); if (a === 'done' || a === 'accept') confetti(); } catch (e) { toast(errMsg(e.message)); } await pollChat(); el.disabled = false;
    },
    'deal-go': async el => {
      const id = N(el.dataset.id), a = el.dataset.a, note = ($('dnT') || {}).value || ''; if (note.trim().length < (MIN[a] || 0)) return toast(U('Batafsilroq yozing', 'Напишите подробнее'));
      el.disabled = true; try { await api('/api/posts?dealact=' + id, 'POST', { act: a, note }); closeSheet(); haptic(); toast(U('Yuborildi', 'Отправлено')); await pollChat(); } catch (e) { toast(errMsg(e.message)); el.disabled = false; }
    },
    'rate-send': async el => {
      if (!CH.rate.stars) return toast(U('Yulduzni tanlang', 'Выберите звёзды')); el.disabled = true;
      try { const r = await api('/api/posts?review=1', 'POST', { deal: CH.rate.id, stars: CH.rate.stars, text: ($('rateT') || {}).value || '' }); closeSheet(); if (r.counted) confetti(); toast(r.counted ? U('Rahmat! Baho reytingga qo‘shildi', 'Спасибо! Оценка учтена') : U('Sharh chiqdi, lekin yulduz reytingga qo‘shilmadi: ', 'Отзыв опубликован, но не учтён в рейтинге: ') + r.why); CH.d && CH.d.rated && CH.d.rated.push(CH.rate.id); renderDeals(); } catch (e) { toast(errMsg(e.message)); el.disabled = false; }
    }
  });
})();
