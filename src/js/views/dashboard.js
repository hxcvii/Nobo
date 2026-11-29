const VIEWS = {};
VIEWS.dashboard = {
  nav: 'نمای کلی', short: 'خانه', icon: 'grid', title: 'نمای کلی',
  sub: () => `برنامه‌ی ${WEEKDAYS[weekday(state.date)]} ${jShort(state.date)}`,
  render() {
    const all = store.appts(); const list = store.byDate(state.date); const act = list.filter(isActive);
    const pending = all.filter((a) => a.status === 'pending' && a.date >= todayIso()).length;
    const online = all.filter((a) => a.status === 'pending' && a.source === 'online').length;
    const since = addDays(todayIso(), -6);
    const fresh = store.data.clients.filter((c) => c.createdAt >= since).length;
    const income = list.filter((a) => a.status === 'done').reduce((s, a) => s + a.price, 0);
    const now = todayIso() + fromMin(new Date().getHours() * 60 + new Date().getMinutes());
    const upcoming = all.filter((a) => (a.status === 'pending' || a.status === 'confirmed') && a.date + a.time >= now)
      .sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time)).slice(0, 5);
    const provs = store.provs();
    const off = store.dayOff(state.date);
    const showMoney = can('report');
    // کارهای نیازمند اقدام
    const tomorrow = all.filter((a) => a.date === addDays(todayIso(), 1) && isActive(a) && a.status !== 'done' && !a.reminded).length;
    const waiting = store.data.waitlist.filter((w) => w.status === 'waiting');
    const matched = waiting.filter((w) => store.freeSlots({ serviceId: w.serviceId, providerId: w.providerId, days: 14 }).length).length;
    const todos = [
      online ? [`${fa(online)} درخواست رزرو آنلاین منتظر تأیید است`, '#calendar'] : null,
      tomorrow ? [`${fa(tomorrow)} نوبت فردا هنوز یادآوری نشده`, '#follow'] : null,
      matched ? [`برای ${fa(matched)} نفر از لیست انتظار وقت خالی هست`, '#follow'] : null,
      store.todayQueue().some((q) => q.status === 'waiting') ? ['در صف حضوری امروز نفر منتظر هست', '#queue'] : null,
    ].filter((x) => x && can(x[1] === '#queue' ? 'queue' : x[1] === '#follow' ? 'follow' : 'appt'));
    const cap = (p) => { const h = store.hoursFor(p.id, state.date); if (h.off) return 0; const day = toMin(h.close) - toMin(h.open); const m = act.filter((a) => a.providerId === p.id).reduce((s, a) => s + a.duration, 0); return day > 0 ? Math.round(m / day * 100) : 0; };
    return `<div class="stats">
      ${stat('نوبت‌های روز', fa(act.length), 'cal', 'blue', `${fa(act.filter((a) => a.status === 'done').length)} انجام شده`)}
      ${stat('در انتظار تأیید', fa(pending), 'clock', 'orange', online ? `${fa(online)} مورد آنلاین` : 'از امروز به بعد')}
      ${stat(`${T().clients} جدید`, fa(fresh), 'userplus', 'green', 'در ۷ روز گذشته')}
      ${showMoney ? stat('درآمد روز', money(income), 'wallet', 'purple', 'تومان · نوبت‌های انجام‌شده') : stat('نوبت‌های پیش‌رو', fa(upcoming.length), 'bell', 'purple', 'تا چند روز آینده')}</div>
    <div class="columns"><section class="card">
      ${head('برنامه‌ی نوبت‌ها', jFull(state.date), `<div class="group">${btn('چاپ برنامه', 'print', '', 'print')}${btn('امروز', 'today')}</div>`)}${weekStrip()}
      ${list.length ? list.map(apptRow).join('') : empty(off ? `این روز تعطیل است (${off}).` : 'برای این روز نوبتی ثبت نشده است.')}
      ${off ? '' : `<button class="slot" data-action="new-appt">${icon('plus', 16)} ثبت نوبت در این روز</button>`}
    </section><div class="side">
      ${todos.length ? `<section class="card">${head('نیازمند اقدام')}${todos.map(([t, h]) => `<a class="todo" href="${h}">${esc(t)}${icon('left', 16)}</a>`).join('')}</section>` : ''}
      <section class="card">${head('نوبت‌های پیش‌رو', '', '<a href="#calendar">تقویم</a>')}
        ${upcoming.length ? upcoming.map((a) => `<button class="mini" data-action="edit-appt" data-id="${a.id}">${avatar(nameOf('clients', a.clientId))}<span class="who"><b>${esc(nameOf('clients', a.clientId))}</b><small>${jShort(a.date)} · ${esc(nameOf('services', a.serviceId))}</small></span><time>${fa(a.time)}</time></button>`).join('') : empty('نوبت پیش‌رویی نیست.')}</section>
      <section class="card">${head('ظرفیت تیم', 'سهم ساعت‌های رزروشده در این روز')}
        ${provs.map((p, i) => { const pct = cap(p); return bar(p.name, fa(pct) + '٪', pct, i); }).join('') || empty('ارائه‌دهنده‌ای تعریف نشده است.')}</section>
    </div></div>`;
  },
};
