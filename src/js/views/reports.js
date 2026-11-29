const monthKey = (date) => jparts(date).slice(0, 2).join('-');
const monthAt = (offset) => { let [y, m] = jparts(todayIso()); m -= -offset; while (m < 1) { m += 12; y--; } while (m > 12) { m -= 12; y++; } return [y, m]; };
VIEWS.reports = {
  perm: 'report',
  nav: 'گزارش‌ها', short: 'گزارش', icon: 'chart', title: 'گزارش عملکرد',
  sub: () => { const [y, m] = monthAt(state.reportOffset); return `${MONTHS[m - 1]} ${fa(y)} · محاسبه از داده‌های ثبت‌شده`; },
  // ساعت‌های خلوت: سهم زمان رزروشده از زمان در دسترس در ۱۲ هفته‌ی اخیر
  heat() {
    const from = addDays(todayIso(), -84); const byDay = new Map();
    for (const a of store.appts()) if (a.date >= from && a.date <= todayIso() && isActive(a)) { if (!byDay.has(a.date)) byDay.set(a.date, []); byDay.get(a.date).push(a); }
    const avail = {}; const booked = {};
    const ov = (s1, e1, s2, e2) => Math.max(0, Math.min(e1, e2) - Math.max(s1, s2));
    for (let i = 0; i < 84; i++) {
      const d = addDays(from, i); const wd = weekday(d);
      for (const p of store.provs()) {
        const h = store.hoursFor(p.id, d); if (h.off) continue;
        for (let hr = Math.floor(toMin(h.open) / 60); hr < Math.ceil(toMin(h.close) / 60); hr++) { const k = wd * 24 + hr; avail[k] = (avail[k] || 0) + ov(hr * 60, hr * 60 + 60, toMin(h.open), toMin(h.close)); }
      }
      for (const a of byDay.get(d) || []) for (let hr = Math.floor(toMin(a.time) / 60); hr <= Math.floor((toMin(a.time) + a.duration - 1) / 60); hr++) { const k = wd * 24 + hr; booked[k] = (booked[k] || 0) + ov(hr * 60, hr * 60 + 60, toMin(a.time), toMin(a.time) + a.duration); }
    }
    return Object.keys(avail).map((k) => ({ wd: Math.floor(k / 24), hr: k % 24, pct: Math.min(100, Math.round((booked[k] || 0) / avail[k] * 100)) }));
  },
  render() {
    const all = store.appts(); const [cy, cm] = monthAt(state.reportOffset);
    const months = []; { let y = cy, m = cm; for (let i = 0; i < 6; i++) { months.unshift([y, m]); if (--m === 0) { m = 12; y--; } } }
    const mk = `${cy}-${cm}`;
    const month = all.filter((a) => monthKey(a.date) === mk);
    const count = (s) => month.filter((a) => a.status === s).length;
    const done = count('done'); const noshow = count('noshow'); const canceled = count('canceled');
    const rate = done + noshow ? fa(Math.round(done / (done + noshow) * 100)) + '٪' : '—';
    const income = month.filter((a) => a.status === 'done').reduce((s, a) => s + a.price, 0);
    const lost = month.filter((a) => a.status === 'noshow').reduce((s, a) => s + a.price, 0);
    const deposits = month.filter(isActive).reduce((s, a) => s + (a.deposit || 0), 0);
    const series = months.map(([yy, mm]) => ({ label: MONTHS[mm - 1], n: all.filter((a) => monthKey(a.date) === `${yy}-${mm}` && a.status !== 'canceled').length }));
    const max = Math.max(1, ...series.map((s) => s.n));
    const live = month.filter(isActive);
    const rows = store.data.providers.map((p) => { const l = month.filter((a) => a.providerId === p.id); const d = l.filter((a) => a.status === 'done'); const ns = l.filter((a) => a.status === 'noshow').length;
      return { p, n: l.filter(isActive).length, income: d.reduce((s, a) => s + a.price, 0), ns, rate: d.length + ns ? Math.round(d.length / (d.length + ns) * 100) : null }; }).filter((r) => r.n || r.ns);
    const branchRows = store.data.branches.length > 1 ? store.data.branches.map((b) => { const l = store.data.appointments.filter((a) => monthKey(a.date) === mk && (store.get('providers', a.providerId) || {}).branchId === b.id);
      return { b, n: l.filter(isActive).length, income: l.filter((a) => a.status === 'done').reduce((s, a) => s + a.price, 0) }; }) : [];
    const heat = this.heat(); const quiet = [...heat].filter((h) => !store.data.settings.offDays.includes(h.wd)).sort((a, b) => a.pct - b.pct).slice(0, 4);
    const hrs = [...new Set(heat.map((h) => h.hr))].sort((a, b) => a - b);
    const cell = (wd, hr) => { const h = heat.find((x) => x.wd === wd && x.hr === hr); return h ? `<i style="--v:${h.pct / 100}" title="${fa(h.pct)}٪">${fa(h.pct)}</i>` : '<i class="na"></i>'; };
    return `<div class="toolbar"><div class="group">${btn('ماه قبل', 'rmonth', '', 'right', 'data-d="-1"')}${btn('این ماه', 'rmonth', '', '', 'data-d="0"')}${state.reportOffset < 0 ? btn('ماه بعد', 'rmonth', '', 'left', 'data-d="1"') : ''}</div>${btn('چاپ گزارش', 'print', '', 'print')}</div>
    <div class="stats">
      ${stat('نوبت‌های ماه', fa(month.length), 'cal', 'blue', `${fa(canceled)} لغو شده`)}
      ${stat('نرخ حضور', rate, 'check', 'green', lost ? `زیان عدم حضور: ${money(lost)} تومان` : 'انجام‌شده از انجام‌شده و عدم حضور')}
      ${stat('درآمد ماه', money(income), 'wallet', 'purple', 'تومان · نوبت‌های انجام‌شده')}
      ${stat('بیعانه‌ی دریافتی', money(deposits), 'wallet', 'orange', 'تومان · نوبت‌های فعال این ماه')}</div>
    <div class="columns"><section class="card">${head('روند نوبت‌ها', 'شش ماه تا ماه انتخابی، بدون لغوشده‌ها')}
      <div class="chart">${series.map((s, i) => `<div><b>${fa(s.n)}</b><i style="height:${Math.round(s.n / max * 200)}px" class="${i === 5 ? 'now' : ''}"></i><small>${s.label}</small></div>`).join('')}</div></section>
    <div class="side"><section class="card">${head('سهم خدمات', 'در ماه انتخابی')}
      ${store.data.services.map((s, i) => { const n = live.filter((a) => a.serviceId === s.id).length; const pct = live.length ? Math.round(n / live.length * 100) : 0; return bar(s.name, fa(pct) + '٪', pct, i); }).join('') || empty('داده‌ای نیست.')}</section></div></div>
    <section class="card">${head('عملکرد هر نفر', 'نوبت فعال، درآمد و نرخ حضور در ماه انتخابی')}
      ${rows.length ? `<div class="scroll"><table><thead><tr><th>نام</th><th>نوبت</th><th>درآمد (تومان)</th><th>عدم حضور</th><th>نرخ حضور</th></tr></thead><tbody>${rows.map((r) => `<tr><td><b>${esc(r.p.name)}</b></td><td>${fa(r.n)}</td><td>${money(r.income)}</td><td>${fa(r.ns)}</td><td>${r.rate === null ? '—' : fa(r.rate) + '٪'}</td></tr>`).join('')}</tbody></table></div>` : empty('در این ماه نوبتی نیست.')}</section>
    ${branchRows.length ? `<section class="card">${head('مقایسه‌ی شعبه‌ها')}<div class="scroll"><table><thead><tr><th>شعبه</th><th>نوبت</th><th>درآمد (تومان)</th></tr></thead><tbody>${branchRows.map((r) => `<tr><td><b>${esc(r.b.name)}</b></td><td>${fa(r.n)}</td><td>${money(r.income)}</td></tr>`).join('')}</tbody></table></div></section>` : ''}
    <section class="card">${head('ساعت‌های خلوت و شلوغ', 'درصد پر بودن در ۱۲ هفته‌ی اخیر؛ پررنگ‌تر یعنی شلوغ‌تر')}
      ${heat.length ? `<div class="scroll"><div class="heat" style="--cols:${hrs.length}"><span></span>${hrs.map((h) => `<small>${fa(h)}</small>`).join('')}${WEEKDAYS.map((w, wd) => (store.data.settings.offDays.includes(wd) ? '' : `<small>${w}</small>${hrs.map((h) => cell(wd, h)).join('')}`)).join('')}</div></div>
      <p class="tip">${quiet.length ? 'خلوت‌ترین زمان‌ها: ' + quiet.map((q) => `${WEEKDAYS[q.wd]} ساعت ${fa(q.hr)} (${fa(q.pct)}٪)`).join('، ') + '. برای پر کردن آن‌ها تخفیف یا پیام ویژه بفرستید.' : ''}</p>` : empty('داده‌ی کافی نیست.')}</section>`;
  },
};
