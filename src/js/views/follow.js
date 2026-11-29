// یادآوری نوبت، لیست انتظار و بازگرداندن مراجعان
const remindText = (a) => {
  const c = store.get('clients', a.clientId) || { name: '' }; const s = store.data.settings;
  return fill(s.remind, { name: c.name, clinic: s.clinic, service: nameOf('services', a.serviceId), provider: nameOf('providers', a.providerId), date: `${WEEKDAYS[weekday(a.date)]} ${jFull(a.date)}`, time: fa(a.time),
    deposit: a.deposit ? `\nبیعانه‌ی دریافتی: ${money(a.deposit)} تومان` : '', link: bookingUrl() });
};
VIEWS.follow = {
  perm: 'follow',
  nav: 'یادآوری و انتظار', short: 'پیگیری', icon: 'bell', title: 'یادآوری و پیگیری',
  sub: () => 'پیام یادآوری، لیست انتظار و مراجعان دور‌شده',
  render() {
    const d = state.followDate;
    const list = store.appts().filter((a) => a.date === d && isActive(a) && a.status !== 'done').sort((a, b) => a.time.localeCompare(b.time));
    const waiting = store.data.waitlist.filter((w) => w.status === 'waiting');
    const churn = store.churn(60).slice(0, 15);
    const winText = (c) => fill(store.data.settings.winback, { name: c.name, clinic: store.data.settings.clinic, link: bookingUrl() });
    return `<section class="card">${head('یادآوری نوبت‌ها', `${WEEKDAYS[weekday(d)]} ${jFull(d)} · هر پیام با یک کلیک آماده‌ی ارسال می‌شود`,
      `<div class="group">${btn('روز قبل', 'fshift', '', 'right', 'data-d="-1"')}${btn('فردا', 'fshift', '', '', 'data-d="0"')}${btn('روز بعد', 'fshift', '', 'left', 'data-d="1"')}</div>`)}
      ${list.length ? list.map((a) => { const c = store.get('clients', a.clientId) || {};
        return `<div class="row-card"><div class="who"><b>${esc(c.name || 'حذف‌شده')}</b><small>${fa(a.time)} · ${esc(nameOf('services', a.serviceId))} · ${esc(nameOf('providers', a.providerId))}</small></div>
          <div class="acts">${a.reminded ? tag('یادآوری شد', 'green') : ''}${pill(a.status)}${msgButtons(c.phone, remindText(a))}
          <button type="button" class="btn" data-action="mark-reminded" data-id="${a.id}"><span>${a.reminded ? 'علامت برداشته شود' : 'علامت: ارسال شد'}</span></button>
          ${a.status !== 'confirmed' ? `<button type="button" class="btn" data-action="set-status" data-id="${a.id}" data-status="confirmed"><span>تأیید شد</span></button>` : ''}
          <button type="button" class="btn danger" data-action="set-status" data-id="${a.id}" data-status="canceled"><span>لغو شد</span></button></div></div>`; }).join('') : empty('نوبت فعالی برای این روز نیست.')}
      <p class="tip">متن پیام را در تنظیمات می‌توانید تغییر دهید. ارسال خودکار نیازمند سرور و سرویس پیامک است (راهنما در مستندات).</p></section>
    <section class="card">${head('لیست انتظار', 'وقتی نوبتی لغو شود یا وقتی خالی شود، اینجا پیشنهاد می‌گیرید', btn('افزودن نفر', 'new-wait', 'primary', 'plus'))}
      ${waiting.length ? waiting.map((w) => { const slot = store.freeSlots({ serviceId: w.serviceId, providerId: w.providerId, days: 21 })[0];
        const text = slot ? `سلام ${w.name} عزیز، برای ${nameOf('services', w.serviceId)} در ${store.data.settings.clinic} وقت خالی شد: ${WEEKDAYS[weekday(slot.date)]} ${jFull(slot.date)} ساعت ${fa(slot.time)}. اگر مایل هستید همین حالا اعلام کنید تا رزرو شود.` : '';
        return `<div class="row-card"><div class="who"><b>${esc(w.name)}</b><small>${esc(nameOf('services', w.serviceId))}${w.providerId ? ' · ' + esc(nameOf('providers', w.providerId)) : ''}${w.note ? ' · ' + esc(w.note) : ''} · از ${jShort(w.createdAt)}</small>
          <small class="${slot ? 'ok' : ''}">${slot ? `اولین وقت خالی: ${jShort(slot.date)} ساعت ${fa(slot.time)} (${esc(nameOf('providers', slot.providerId))})` : 'فعلاً وقت خالی نیست'}</small></div>
          <div class="acts">${slot ? msgButtons(w.phone, text) + `<button type="button" class="btn primary" data-action="book-wait" data-id="${w.id}"><span>رزرو برای او</span></button>` : ''}
          <button type="button" class="btn danger" data-action="del-wait" data-id="${w.id}"><span>حذف</span></button></div></div>`; }).join('') : empty('کسی در لیست انتظار نیست.')}</section>
    <section class="card">${head(`${T().clients} دورشده`, 'بیش از ۶۰ روز از آخرین مراجعه گذشته و نوبت بعدی ندارند')}
      ${churn.length ? churn.map(({ c, last }) => `<div class="row-card"><div class="who"><b>${esc(c.name)}</b><small>آخرین مراجعه: ${jFull(last)}</small></div><div class="acts">${msgButtons(c.phone, winText(c))}</div></div>`).join('') : empty('همه‌ی مراجعان اخیراً مراجعه داشته‌اند.')}</section>`;
  },
};
