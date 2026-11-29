// مسیریابی، رویدادها و رندر اصلی
const MAIN_NAV = ['dashboard', 'calendar', 'follow', 'queue', 'clients', 'services', 'reports'];
const route = () => (VIEWS[location.hash.slice(1)] ? location.hash.slice(1) : 'dashboard');
const allowed = (k) => !VIEWS[k].perm || can(VIEWS[k].perm);
const needLogin = () => store.data.users.length > 0 && !auth.user;
const SESSION_KEY = 'noobatyar.session';

function banners() {
  let h = '';
  if (!store.persistent) h += '<p class="warn">مرورگر اجازه‌ی ذخیره نمی‌دهد؛ با بستن صفحه داده‌ها پاک می‌شوند.</p>';
  if (store.recovered) h += `<div class="warn"><p>داده‌ی ذخیره‌شده خراب بود و به‌جای آن داده‌ی نمونه بارگذاری شد. نسخه‌ی خراب نگه داشته شده است.</p><div class="group">${btn('دانلود نسخه‌ی خراب', 'dl-broken')}${store.prevData() ? btn('بازگرداندن آخرین نسخه‌ی خودکار', 'restore-prev') : ''}${btn('متوجه شدم', 'dismiss-recovered')}</div></div>`;
  if (store.data.sample && can('setup')) h += `<div class="warn"><p>در حال دیدن داده‌ی نمونه هستید. برای شروع واقعی از «تنظیمات ← شروع با داده‌ی خالی» استفاده کنید.</p><div class="group"><a class="btn" href="#settings">رفتن به تنظیمات</a>${btn('بستن این پیام', 'dismiss-sample')}</div></div>`;
  if (store.usage().pct >= 85) h += '<p class="warn">فضای ذخیره‌ی مرورگر رو به پایان است. از «تنظیمات ← بایگانی نوبت‌های قدیمی» استفاده کنید.</p>';
  return h;
}

function render() {
  const key = route(); const v = VIEWS[key];
  document.body.classList.toggle('public', !!v.public);
  if (v.public) {
    $('#lock').hidden = true; document.body.classList.remove('locked');
    $('#view').innerHTML = v.render(); document.title = `${v.title} | ${store.data.settings.clinic}`; return;
  }
  if (needLogin()) return showLock();
  $('#lock').hidden = true; document.body.classList.remove('locked');
  if (!allowed(key)) { location.hash = 'dashboard'; return; }
  const link = (k, short) => `<a href="#${k}" class="${k === key ? 'on' : ''}" ${k === key ? 'aria-current="page"' : ''}>${icon(VIEWS[k].icon, 20)}<span>${short ? VIEWS[k].short : VIEWS[k].nav}</span></a>`;
  const nav = MAIN_NAV.filter(allowed); const nav2 = ['settings'].filter(allowed);
  $('#clinic').textContent = store.data.settings.clinic;
  $('#nav').innerHTML = nav.map((k) => link(k)).join('');
  $('#nav2').innerHTML = nav2.map((k) => link(k)).join('');
  $('#tabs').innerHTML = [...nav, ...nav2].map((k) => link(k, true)).join('');
  $('#today-label').textContent = `${WEEKDAYS[weekday(todayIso())]}، ${jFull(todayIso())}${auth.user ? ' · ' + auth.user.name : ''}`;
  const bs = $('#branch'); const brs = store.data.branches;
  bs.hidden = brs.length < 2 || !!(auth.user && auth.user.role === 'doctor');
  bs.innerHTML = [['', 'همه‌ی شعبه‌ها'], ...brs.map((b) => [b.id, b.name])].map(([id, n]) => `<option value="${esc(id)}" ${id === state.branch ? 'selected' : ''}>${esc(n)}</option>`).join('');
  $('#add-top').hidden = !can('appt');
  $('#title').textContent = v.title;
  $('#subtitle').textContent = v.sub();
  $('#view').innerHTML = banners() + v.render();
  if (v.bind) v.bind();
  document.title = `${v.title} | نوبت‌یار`;
  resetIdle();
}

// ---- قفل ورود ----
let lockUntil = 0; let fails = 0; let idleTimer;
function showLock() {
  document.body.classList.add('locked');
  const box = $('#lock'); box.hidden = false;
  box.innerHTML = `<form class="card lock-card" novalidate><div class="brand"><span>ن</span><div><strong>نوبت‌یار</strong><small>${esc(store.data.settings.clinic)}</small></div></div>
    ${select('کاربر', 'user', store.data.users.map((u) => [u.id, `${u.name} (${ROLES[u.role].label})`]), store.data.users[0].id)}
    <label class="field">رمز<input name="pin" type="password" inputmode="numeric" autocomplete="current-password" maxlength="8" autofocus></label>
    <p class="error" role="alert"></p><button class="btn primary" type="submit">ورود</button>
    <a class="center" href="#book">صفحه‌ی رزرو آنلاین مراجعان</a></form>`;
  $('form', box).onsubmit = (e) => {
    e.preventDefault(); const f = new FormData(e.target); const err = $('.error', box);
    if (Date.now() < lockUntil) { err.textContent = `چند بار رمز اشتباه وارد شد؛ ${fa(Math.ceil((lockUntil - Date.now()) / 1000))} ثانیه صبر کنید.`; return; }
    const u = store.get('users', f.get('user'));
    if (u && store.verify(u, en(f.get('pin')).trim())) { fails = 0; auth.user = u; try { sessionStorage.setItem(SESSION_KEY, u.id); } catch (x) { /* */ } store.log('ورود به سامانه'); store.save(); render(); return; }
    if (++fails >= 5) { lockUntil = Date.now() + 30000; fails = 0; }
    err.textContent = 'رمز درست نیست.';
  };
}
function lockNow() { auth.user = null; try { sessionStorage.removeItem(SESSION_KEY); } catch (e) { /* */ } render(); }
function resetIdle() {
  clearTimeout(idleTimer); const m = store.data.settings.idleMin;
  if (m > 0 && auth.user) idleTimer = setTimeout(lockNow, m * 60000);
}

// ---- چاپ ----
function printPoster(html) {
  $('#poster').innerHTML = html; document.body.classList.add('printing-poster'); print();
}
addEventListener('afterprint', () => document.body.classList.remove('printing-poster'));
function copyText(text) {
  const done = () => toast('کپی شد.');
  if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(text).then(done, () => toast('کپی ممکن نشد.'));
  else { const t = document.createElement('textarea'); t.value = text; document.body.appendChild(t); t.select(); try { document.execCommand('copy'); done(); } catch (e) { toast('کپی ممکن نشد.'); } t.remove(); }
}
const autoBackup = () => download(`noobatyar-auto-backup-${todayIso()}.json`, JSON.stringify(store.data, null, 2), 'application/json');
const seeded = (tpl) => { const d = emptyData(tpl); d.services = TEMPLATES[tpl].services.map(([name, duration, price, deposit]) => ({ id: uid(), name, duration, price, deposit })); return d; };

const ACTIONS = {
  'new-appt': (d) => appointmentForm(null, { ...(d.date && { date: d.date }), ...(d.time && { time: d.time }), ...(state.provider && route() === 'calendar' && { providerId: state.provider }) }),
  'edit-appt': (d) => appointmentForm(d.id),
  'new-client': () => clientForm(), 'edit-client': (d) => clientForm(d.id),
  'new-service': () => serviceForm(), 'edit-service': (d) => serviceForm(d.id),
  'new-provider': () => providerForm(), 'edit-provider': (d) => providerForm(d.id),
  'new-branch': () => branchForm(), 'edit-branch': (d) => branchForm(d.id),
  'new-wait': () => waitForm(), 'new-user': () => userForm(),
  'pick-date': (d) => { state.date = d.date; render(); },
  'open-day': (d) => { state.date = d.date; location.hash = 'dashboard'; },
  today: () => { state.date = todayIso(); render(); },
  shift: (d) => { state.date = addDays(state.date, Number(d.days)); render(); },
  mode: (d) => { state.calMode = d.mode; render(); },
  rmonth: (d) => { state.reportOffset = d.d === '0' ? 0 : Math.min(0, state.reportOffset + Number(d.d)); render(); },
  fshift: (d) => { state.followDate = d.d === '0' ? addDays(todayIso(), 1) : addDays(state.followDate, Number(d.d)); render(); },
  'mark-reminded': (d) => { const a = store.get('appointments', d.id); a.reminded = !a.reminded; store.save(); render(); },
  'set-status': (d) => {
    const a = store.get('appointments', d.id); store.upsert('appointments', { ...a, status: d.status }); render();
    if (d.status === 'canceled' && store.data.waitlist.some((w) => w.status === 'waiting')) toast('وقت آزاد شد؛ لیست انتظار را بررسی کنید.');
  },
  'del-wait': (d) => { store.data.waitlist = store.data.waitlist.filter((w) => w.id !== d.id); store.save(); render(); },
  'book-wait': (d) => {
    const w = store.get('waitlist', d.id); const [slot] = store.freeSlots({ serviceId: w.serviceId, providerId: w.providerId, days: 21 });
    if (!slot) return toast('دیگر وقت خالی نیست.');
    appointmentForm(null, { name: w.name, phone: w.phone, serviceId: w.serviceId, providerId: slot.providerId, date: slot.date, time: slot.time, waitId: w.id, deposit: (store.get('services', w.serviceId) || {}).deposit || 0 });
  },
  'q-ticket': () => { const q = store.ticket($('#q-name').value.trim(), $('#q-svc').value); render(); toast(`شماره‌ی ${fa(q.no)} صادر شد.`); return q; },
  'q-ticket-print': () => {
    const q = store.ticket($('#q-name').value.trim(), $('#q-svc').value); const ahead = store.todayQueue().filter((x) => x.status === 'waiting' && x.no < q.no).length; render();
    printPoster(`<div class="ticket"><h2>${esc(store.data.settings.clinic)}</h2><p>شماره‌ی شما</p><div class="giant">${fa(q.no)}</div><p>${esc(q.name)}</p><p>${fa(ahead)} نفر قبل از شما</p><small>${jFull(todayIso())}</small></div>`);
  },
  'q-next': () => { const n = store.callNext(); render(); toast(n ? `شماره‌ی ${fa(n.no)} فراخوانی شد.` : 'کسی در انتظار نیست.'); },
  'q-skip': (d) => { store.get('queue', d.id).status = 'skipped'; store.save(); render(); },
  'book-pick': (d) => { bookState[d.k] = d.v; if (d.k === 'serviceId') Object.assign(bookState, { providerId: '', date: '', time: '' }); if (d.k === 'date') bookState.time = ''; bookState.err = ''; render(); },
  'book-submit': () => { VIEWS.book.submit(); render(); },
  'book-reset': () => { Object.assign(bookState, { serviceId: '', providerId: '', date: '', time: '', done: null, err: '' }); render(); },
  print: () => print(),
  'open-book': () => open(bookingUrl(), '_blank'),
  'print-poster': () => { const url = bookingUrl(); printPoster(`<div class="poster"><h1>${esc(store.data.settings.clinic)}</h1><p>برای رزرو نوبت، کد را با دوربین گوشی اسکن کنید</p>${QR.svg(url, 340) || ''}<small dir="ltr">${esc(url)}</small></div>`); },
  copy: (d) => copyText(d.text),
  backup: () => download(`noobatyar-backup-${todayIso()}.json`, JSON.stringify(store.data, null, 2), 'application/json'),
  restore: () => $('#file').click(),
  csv: () => {
    // پیشوند ' جلوی اجرای فرمول در اکسل را می‌گیرد؛ شماره‌ها به شکل متن می‌آیند تا صفر اول حذف نشود
    const cell = (v) => { let s = String(v); if (/^[=+\-@\t\r]/.test(s)) s = "'" + s; return `"${s.replace(/"/g, '""')}"`; };
    const phone = (p) => (/^\d{6,15}$/.test(p) ? `="${p}"` : cell(p));
    const rows = store.data.appointments.map((a) => { const c = store.get('clients', a.clientId) || {}; return [cell(jNum(a.date)), cell(a.time), cell(c.name || 'حذف‌شده'), phone(c.phone || ''), cell(nameOf('services', a.serviceId)), cell(nameOf('providers', a.providerId)), cell(nameOf('branches', (store.get('providers', a.providerId) || {}).branchId)), cell(STATUS[a.status].label), a.price, a.deposit || 0]; });
    const head = ['تاریخ', 'ساعت', 'نام', 'شماره', 'خدمت', 'ارائه‌دهنده', 'شعبه', 'وضعیت', 'هزینه', 'بیعانه'].map(cell);
    download(`noobatyar-${todayIso()}.csv`, '﻿' + [head, ...rows].map((r) => r.join(',')).join('\r\n'), 'text/csv');
  },
  archive: () => {
    const m = Number(en(prompt('نوبت‌های پایان‌یافته (انجام‌شده، لغو، عدم حضور) قدیمی‌تر از چند ماه بایگانی شوند؟ (حداقل ۳)', '12') || ''));
    if (!Number.isInteger(m) || m < 3) return toast('عدد معتبر (حداقل ۳) وارد کنید.');
    const cut = addDays(todayIso(), -30 * m);
    const old = store.data.appointments.filter((a) => a.date < cut && !isActive(a) || (a.date < cut && a.status === 'done' && !a.packageId));
    if (!old.length) return toast('نوبتی برای بایگانی نیست.');
    if (!confirm(`${fa(old.length)} نوبت قدیمی در یک فایل ذخیره و از اپ حذف می‌شود. گزارش آن ماه‌ها دیگر محاسبه نمی‌شود. ادامه می‌دهید؟`)) return;
    download(`noobatyar-archive-${todayIso()}.json`, JSON.stringify({ archive: true, exportedAt: todayIso(), appointments: old }, null, 2), 'application/json');
    store.snapshot(); const ids = new Set(old.map((a) => a.id)); store.data.appointments = store.data.appointments.filter((a) => !ids.has(a.id)); store.log(`بایگانی ${old.length} نوبت قدیمی`); store.save(); render(); toast('بایگانی انجام شد.');
  },
  'reset-empty': () => {
    if (!confirm('همه‌ی داده‌ها پاک شود؟ پیش از آن یک فایل پشتیبان خودکار دانلود و یک نسخه در مرورگر نگه‌داری می‌شود.')) return;
    autoBackup(); store.replace(seeded($('#tpl-empty').value)); auth.user = null; render(); toast('آماده‌ی ورود اطلاعات خودتان است.');
  },
  'reset-sample': () => { if (confirm('داده‌ی فعلی با داده‌ی نمونه جایگزین شود؟ (یک فایل پشتیبان خودکار دانلود می‌شود)')) { autoBackup(); store.replace(sampleData()); auth.user = null; render(); } },
  'restore-prev': () => { const d = store.prevData(); if (d && confirm('نسخه‌ی خودکار پیش از آخرین پاک‌سازی بازگردانده شود؟')) { store.replace(d); store.recovered = false; auth.user = null; render(); toast('بازگردانی شد.'); } },
  'dl-broken': () => { let raw = ''; try { raw = localStorage.getItem(STORE_KEY + '.broken') || ''; } catch (e) { /* */ } download('noobatyar-broken.json', raw, 'application/json'); },
  'dismiss-recovered': () => { store.recovered = false; render(); },
  'dismiss-sample': () => { store.data.sample = false; store.save(); render(); },
  'lock-now': () => lockNow(),
  'del-user': (d) => {
    const u = store.get('users', d.id); const users = store.data.users;
    if (u.role === 'admin' && users.filter((x) => x.role === 'admin').length === 1 && users.length > 1) return toast('ابتدا باید یک مدیر دیگر داشته باشید.');
    if (!confirm(users.length === 1 ? 'با حذف آخرین کاربر، قفل غیرفعال می‌شود. ادامه می‌دهید؟' : 'این کاربر حذف شود؟')) return;
    store.remove('users', d.id); if (auth.user && auth.user.id === d.id) auth.user = null; render();
  },
};

document.addEventListener('click', (e) => {
  const t = e.target.closest('[data-action]');
  if (t && ACTIONS[t.dataset.action]) ACTIONS[t.dataset.action](t.dataset);
});
let inputTimer;
document.addEventListener('input', (e) => {
  const t = e.target;
  if (t.dataset.bind) {
    bookState[t.dataset.bind] = t.value;
    if (t.tagName === 'SELECT') { if (t.dataset.bind !== 'name' && t.dataset.bind !== 'phone') Object.assign(bookState, { date: '', time: '' }); render(); }
    return;
  }
  const key = t.dataset.input;
  if (!key) return;
  state[key] = t.value;
  clearTimeout(inputTimer);
  inputTimer = setTimeout(() => { const r = $('#results'); if (r) r.innerHTML = VIEWS[route()].results(); }, t.tagName === 'SELECT' ? 0 : 120);
});
document.addEventListener('change', (e) => { if (e.target.id === 'branch') { state.branch = e.target.value; render(); } });
['pointerdown', 'keydown'].forEach((ev) => addEventListener(ev, () => { if (store.data.settings.idleMin > 0 && auth.user) resetIdle(); }, { passive: true }));
addEventListener('hashchange', () => { render(); scrollTo(0, 0); });
// همگام‌سازی بین چند زبانه‌ی باز؛ داده‌ی خالی یا نامعتبر هیچ‌وقت جایگزین نمی‌شود
addEventListener('storage', (e) => {
  if (e.key !== STORE_KEY || !e.newValue || !store.reload(e.newValue)) return;
  if (auth.user) auth.user = store.get('users', auth.user.id) || null;
  const typing = route() === 'book' && document.activeElement && /INPUT|SELECT/.test(document.activeElement.tagName);
  if (!typing && !$('#dialog').open) render();
});
// عوض شدن روز بدون بستن برنامه (مثلاً کامپیوتر پذیرش که شب روشن می‌ماند)
setInterval(() => {
  const t = todayIso();
  if (t !== state.today) { if (state.date === state.today) state.date = t; if (state.followDate === addDays(state.today, 1)) state.followDate = addDays(t, 1); state.today = t; if (!$('#dialog').open) render(); }
  else if (route() === 'display') { const raw = localStorage.getItem(STORE_KEY); if (raw && store.reload(raw)) render(); }
}, 20000);

$('#add-top').innerHTML = `${icon('plus', 17)}<span>ثبت نوبت جدید</span>`;
store.load();
try { const sid = sessionStorage.getItem(SESSION_KEY); if (sid) auth.user = store.get('users', sid) || null; } catch (e) { /* */ }
render();
if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) navigator.serviceWorker.register('sw.js').catch(() => {});
