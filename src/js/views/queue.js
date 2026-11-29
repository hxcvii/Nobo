// صف حضوری (بدون وقت قبلی) و نمایشگر سالن انتظار
const QSTATUS = { waiting: 'منتظر', called: 'فراخوانی‌شده', done: 'انجام شد', skipped: 'ردشده' };
VIEWS.queue = {
  perm: 'queue',
  nav: 'صف حضوری', short: 'صف', icon: 'ticket', title: 'صف حضوری',
  sub: () => 'شماره‌ی نوبت برای مراجعه‌ی بدون وقت قبلی',
  render() {
    const l = store.todayQueue().sort((a, b) => a.no - b.no); const cur = l.filter((q) => q.status === 'called').pop(); const waiting = l.filter((q) => q.status === 'waiting');
    return `<div class="columns"><section class="card">${head('صدور شماره', `${fa(waiting.length)} نفر در انتظار`)}
      <div class="form"><label class="field">نام (اختیاری)<input id="q-name" autocomplete="off"></label>
      <label class="field">خدمت (اختیاری)<select id="q-svc"><option value="">—</option>${store.data.services.map((s) => `<option value="${esc(s.id)}">${esc(s.name)}</option>`).join('')}</select></label></div>
      <div class="group">${btn('صدور شماره', 'q-ticket', 'primary', 'ticket')}${btn('صدور و چاپ برگه', 'q-ticket-print', '', 'print')}</div>
      ${l.length ? `<div class="scroll"><table><thead><tr><th>شماره</th><th>نام</th><th>خدمت</th><th>وضعیت</th><th></th></tr></thead><tbody>${l.map((q) => `<tr><td><b>${fa(q.no)}</b></td><td>${esc(q.name || '—')}</td><td>${esc(q.serviceId ? nameOf('services', q.serviceId) : '—')}</td><td>${QSTATUS[q.status] || ''}</td><td>${q.status === 'waiting' ? `<button class="link" data-action="q-skip" data-id="${q.id}">رد کردن</button>` : ''}</td></tr>`).join('')}</tbody></table></div>` : empty('امروز شماره‌ای صادر نشده است.')}</section>
    <div class="side"><section class="card center"><p>شماره‌ی فعلی</p><div class="big-no">${cur ? fa(cur.no) : '—'}</div>${cur && cur.name ? `<p>${esc(cur.name)}</p>` : ''}
      ${btn('فراخوانی نفر بعدی', 'q-next', 'primary', 'left')}<a class="btn" href="#display" target="_blank" rel="noopener">${icon('globe', 16)}<span>باز کردن نمایشگر سالن انتظار</span></a>
      <p class="tip">نمایشگر را روی یک تلویزیون یا تبلت در همین مرورگر (زبانه‌ی دیگر) باز کنید؛ با هر فراخوانی خودکار به‌روز می‌شود.</p></section></div></div>`;
  },
};
// صفحه‌ی نمایشگر؛ بدون منو و بدون اطلاعات شخصی
VIEWS.display = {
  public: true, nav: 'نمایشگر', short: 'نمایشگر', icon: 'ticket', title: 'نمایشگر صف', sub: () => '',
  render() {
    const l = store.todayQueue().sort((a, b) => a.no - b.no); const cur = l.filter((q) => q.status === 'called').pop(); const next = l.filter((q) => q.status === 'waiting').slice(0, 6);
    return `<div class="display"><h1>${esc(store.data.settings.clinic)}</h1><p>شماره‌ی فراخوانی‌شده</p><div class="giant" id="giant">${cur ? fa(cur.no) : '—'}</div>
      <p>نفرات بعدی</p><div class="nexts">${next.map((q) => `<span>${fa(q.no)}</span>`).join('') || '<small>—</small>'}</div></div>`;
  },
};
