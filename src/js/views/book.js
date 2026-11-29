// صفحه‌ی رزرو آنلاین (عمومی). نوبت‌ها با وضعیت «در انتظار» ثبت می‌شوند تا مجموعه تأیید کند.
const bookState = { branchId: '', serviceId: '', providerId: '', date: '', time: '', name: '', phone: '', done: null, err: '' };
VIEWS.book = {
  public: true, nav: 'رزرو آنلاین', short: 'رزرو', icon: 'globe', title: 'رزرو نوبت', sub: () => '',
  render() {
    const b = bookState; const s = store.data.settings; const branches = store.data.branches;
    if (b.done) {
      const a = b.done; const svc = store.get('services', a.serviceId);
      return `<div class="book"><div class="card center"><h2>درخواست شما ثبت شد</h2><p>کد پیگیری: <b>${esc(a.id.slice(-5).toUpperCase())}</b></p>
        <p>${esc(svc ? svc.name : '')} · ${WEEKDAYS[weekday(a.date)]} ${jFull(a.date)} ساعت ${fa(a.time)}</p>
        <p>${svc && svc.deposit ? `برای قطعی شدن نوبت، پرداخت بیعانه‌ی ${money(svc.deposit)} تومان لازم است. همکاران ما با شما تماس می‌گیرند.` : 'همکاران ما برای تأیید نهایی با شما تماس می‌گیرند.'}</p>
        ${btn('رزرو جدید', 'book-reset', 'primary')}</div></div>`;
    }
    const svcs = store.data.services;
    const provs = store.data.providers.filter((p) => (!b.branchId || p.branchId === b.branchId) && (!b.serviceId || !p.serviceIds.length || p.serviceIds.includes(b.serviceId)));
    let days = [];
    if (b.serviceId) for (let i = 0; i < 21 && days.length < 10; i++) { const d = addDays(todayIso(), i); const sl = store.slotsOn(d, b.serviceId, b.providerId, b.branchId); if (sl.length) days.push([d, sl]); }
    const slots = (days.find(([d]) => d === b.date) || [, []])[1];
    return `<div class="book"><header class="book-head"><h1>${esc(s.clinic)}</h1><p>رزرو نوبت آنلاین · چند مرحله‌ی ساده</p></header>
      <section class="card"><h2>۱. خدمت</h2>${branches.length > 1 ? select('شعبه', 'bbranch', [['', 'همه‌ی شعبه‌ها'], ...branches.map((x) => [x.id, x.name])], b.branchId, 'data-bind="branchId"') : ''}
        <div class="choices">${svcs.map((x) => `<button type="button" class="choice ${x.id === b.serviceId ? 'on' : ''}" data-action="book-pick" data-k="serviceId" data-v="${x.id}"><b>${esc(x.name)}</b><small>${fa(x.duration)} دقیقه${x.price ? ' · ' + money(x.price) + ' تومان' : ''}</small></button>`).join('') || '<p>خدمتی تعریف نشده است.</p>'}</div></section>
      ${b.serviceId ? `<section class="card"><h2>۲. ${esc(T().provider)} (اختیاری)</h2>${select('', 'bprov', [['', 'هر کدام (زودترین وقت)'], ...provs.map((p) => [p.id, p.name])], b.providerId, 'data-bind="providerId"')}</section>
      <section class="card"><h2>۳. روز و ساعت</h2>${days.length ? `<div class="choices">${days.map(([d, sl]) => `<button type="button" class="choice ${d === b.date ? 'on' : ''}" data-action="book-pick" data-k="date" data-v="${d}"><b>${WEEKDAYS[weekday(d)]} ${fa(jparts(d)[2])}</b><small>${fa(sl.length)} ساعت خالی</small></button>`).join('')}</div>` : '<p>در ۳ هفته‌ی آینده وقت خالی نیست. لطفاً تماس بگیرید.</p>'}
        ${b.date ? `<div class="choices times">${slots.map((x) => `<button type="button" class="choice ${x.time === b.time ? 'on' : ''}" data-action="book-pick" data-k="time" data-v="${x.time}"><b>${fa(x.time)}</b></button>`).join('')}</div>` : ''}</section>` : ''}
      ${b.time ? `<section class="card"><h2>۴. مشخصات شما</h2><div class="form">${field('نام و نام خانوادگی', 'bname', b.name, 'data-bind="name" autocomplete="name"')}${field('شماره موبایل', 'bphone', b.phone, 'data-bind="phone" inputmode="tel" dir="ltr" autocomplete="tel"')}</div>
        ${b.err ? `<p class="error">${esc(b.err)}</p>` : ''}${btn('ثبت درخواست نوبت', 'book-submit', 'primary')}</section>` : ''}
      <p class="center"><a href="#dashboard">ورود کارکنان</a></p></div>`;
  },
  submit() {
    const b = bookState; const name = b.name.trim(); const phone = normPhone(b.phone);
    if (!name || !phone || !/^09\d{9}$/.test(phone)) { b.err = 'نام و شماره‌ی موبایل معتبر (۰۹…) را وارد کنید.'; return false; }
    const svc = store.get('services', b.serviceId);
    const slot = store.slotsOn(b.date, b.serviceId, b.providerId, b.branchId).find((x) => x.time === b.time);
    if (!svc || !slot) { b.err = 'این ساعت دیگر خالی نیست؛ ساعت دیگری انتخاب کنید.'; b.time = ''; return false; }
    // جلوگیری از سوءاستفاده: حداکثر ۳ درخواست در انتظار برای یک شماره
    if (store.data.appointments.filter((a) => a.source === 'online' && a.status === 'pending' && (store.get('clients', a.clientId) || {}).phone === phone).length >= 3) { b.err = 'برای این شماره چند درخواست در انتظار هست؛ لطفاً منتظر تأیید بمانید یا تماس بگیرید.'; return false; }
    let c = store.data.clients.find((x) => x.phone === phone);
    if (!c) c = store.upsert('clients', { id: null, name, phone, note: 'ثبت از رزرو آنلاین', vip: false, createdAt: todayIso() });
    const a = { id: null, clientId: c.id, serviceId: svc.id, providerId: slot.providerId, date: b.date, time: b.time, duration: svc.duration, price: svc.price, deposit: 0, status: 'pending', note: 'درخواست رزرو آنلاین', reminded: false, source: 'online', packageId: '' };
    if (store.checkBooking(a)) { b.err = 'شما در این ساعت نوبت دیگری دارید.'; return false; }
    b.done = store.upsert('appointments', a); b.err = ''; return true;
  },
};
