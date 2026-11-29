VIEWS.calendar = {
  nav: 'تقویم نوبت‌ها', short: 'تقویم', icon: 'cal', title: 'تقویم نوبت‌ها',
  sub: () => `هفته‌ی ${jShort(weekStart(state.date))} تا ${jShort(addDays(weekStart(state.date), 6))}`,
  render() {
    const providers = [['', 'همه‌ی ارائه‌دهندگان'], ...store.provs().map((p) => [p.id, p.name])];
    return `<section class="card">
      <div class="toolbar"><input class="search" data-input="query" value="${esc(state.query)}" placeholder="جست‌وجوی نام، خدمت یا پزشک…" aria-label="جست‌وجو">
        ${select('', 'provider', providers, state.provider).replace('<select', '<select data-input="provider" aria-label="ارائه‌دهنده"')}</div>
      <div class="toolbar"><div class="group">${btn('هفته‌ی قبل', 'shift', '', 'right', 'data-days="-7"')}${btn('امروز', 'today')}${btn('هفته‌ی بعد', 'shift', '', 'left', 'data-days="7"')}</div>
        <div class="group">${btn('هفته', 'mode', state.calMode === 'week' ? 'dark' : '', '', 'data-mode="week"')}${btn('فهرست', 'mode', state.calMode === 'list' ? 'dark' : '', '', 'data-mode="list"')}${btn('چاپ', 'print', '', 'print')}</div></div>
      <div id="results">${this.results()}</div></section>`;
  },
  results() {
    const start = weekStart(state.date); const q = norm(state.query);
    const days = WEEKDAYS.map((_, i) => addDays(start, i));
    const match = (a) => (!state.provider || a.providerId === state.provider)
      && (!q || norm(nameOf('clients', a.clientId) + nameOf('services', a.serviceId) + nameOf('providers', a.providerId)).includes(q));
    const per = days.map((d) => store.byDate(d).filter(match));
    if (state.calMode === 'list') {
      return per.map((l, i) => (l.length ? `<h3 class="date-title">${WEEKDAYS[i]} ${jShort(days[i])}</h3>${l.map(apptRow).join('')}` : '')).join('') || empty('نوبتی در این هفته پیدا نشد.', btn('ثبت نوبت', 'new-appt', 'primary', 'plus'));
    }
    const { open, close } = store.data.settings;
    const hours = [];
    let from = Math.floor(toMin(open) / 60); let to = Math.ceil(toMin(close) / 60) - 1;
    // نوبت‌های خارج از ساعت کاری و ساعت‌های ویژه‌ی افراد هم پنهان نمی‌مانند
    store.data.providers.forEach((p) => { if (p.hours) { from = Math.min(from, Math.floor(toMin(p.hours.open) / 60)); to = Math.max(to, Math.ceil(toMin(p.hours.close) / 60) - 1); } });
    per.flat().forEach((a) => { const h = Math.floor(toMin(a.time) / 60); from = Math.min(from, h); to = Math.max(to, h); });
    for (let h = from; h <= to; h++) hours.push(h);
    const end = (a) => fa(fromMin(toMin(a.time) + a.duration));
    return `<div class="scroll"><div class="grid"><span></span>${days.map((d, i) => `<button class="gh ${d === todayIso() ? 'on' : ''}" data-action="open-day" data-date="${d}">${WEEKDAYS[i]} ${fa(jparts(d)[2])}</button>`).join('')}
      ${hours.map((h) => `<span class="hour">${fa(fromMin(h * 60))}</span>${days.map((d, i) => {
        const items = per[i].filter((a) => Math.floor(toMin(a.time) / 60) === h);
        const off = store.dayOff(d);
        return `<div class="cell ${off ? 'off' : ''}" ${off ? `title="${off}"` : ''}>${items.map((a) => `<button class="event ${STATUS[a.status].tone}" data-action="edit-appt" data-id="${a.id}"><b>${esc(nameOf('clients', a.clientId))}</b><small>${fa(a.time)} تا ${end(a)} · ${STATUS[a.status].label}</small></button>`).join('')}
          ${off ? '' : `<button class="add" data-action="new-appt" data-date="${d}" data-time="${fromMin(Math.max(h * 60, toMin(open)))}" aria-label="ثبت نوبت ${WEEKDAYS[i]} ساعت ${fa(h)}">+</button>`}</div>`;
      }).join('')}`).join('')}</div></div>`;
  },
};
