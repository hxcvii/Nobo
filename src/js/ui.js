// اجزای مشترک رابط: برچسب وضعیت، کارت آمار، پنجره، فرم و اعلان
const $ = (s, root = document) => root.querySelector(s);
const state = { date: todayIso(), today: todayIso(), calMode: innerWidth < 760 ? 'list' : 'week', query: '', provider: '', clientQuery: '', branch: '', reportOffset: 0, followDate: addDays(todayIso(), 1) };

const pill = (status) => `<span class="pill ${STATUS[status].tone}">${STATUS[status].label}</span>`;
const avatar = (name) => `<span class="avatar t${(name.charCodeAt(0) || 0) % 4}">${esc([...name][0] || '')}</span>`;
const btn = (label, action, kind = '', ic = '', attrs = '') => `<button type="button" class="btn ${kind}" data-action="${action}" ${attrs}>${ic ? icon(ic, 17) : ''}<span>${label}</span></button>`;
const stat = (label, value, ic, tone, foot) => `<div class="card stat"><div class="stat-top"><span>${label}</span><i class="${tone}">${icon(ic)}</i></div><b>${value}</b><small>${foot}</small></div>`;
const head = (title, sub = '', action = '') => `<div class="head"><div><h2>${title}</h2>${sub ? `<p>${sub}</p>` : ''}</div>${action}</div>`;
const empty = (text, action = '') => `<div class="empty"><p>${text}</p>${action}</div>`;
const bar = (label, text, pct, i = 0) => `<div class="meter"><div><span>${esc(label)}</span><b>${text}</b></div><div class="track"><i class="c${i % 4}" style="width:${Math.min(100, pct)}%"></i></div></div>`;
const nameOf = (coll, id) => (store.get(coll, id) || {}).name || 'حذف‌شده';
const tag = (text, tone = '') => `<em class="tag ${tone}">${text}</em>`;

function apptRow(a) {
  const c = store.get('clients', a.clientId);
  return `<button class="appt" data-action="edit-appt" data-id="${a.id}">
    <span class="time"><b>${fa(a.time)}</b><small>${fa(a.duration)} دقیقه</small></span>${avatar(nameOf('clients', a.clientId))}
    <span class="who"><b>${esc(nameOf('clients', a.clientId))}${c && c.vip ? tag('ویژه', 'gold') : ''}${a.source === 'online' ? tag('آنلاین', 'blue') : ''}${a.deposit ? tag('بیعانه', 'green') : ''}</b><small>${esc(nameOf('services', a.serviceId))} · ${esc(nameOf('providers', a.providerId))}</small></span>${pill(a.status)}</button>`;
}
function weekStrip() {
  const start = weekStart(state.date);
  return `<div class="week">${WEEKDAYS.map((w, i) => {
    const d = addDays(start, i); const n = store.byDate(d).filter(isActive).length;
    const off = store.dayOff(d);
    return `<button class="day ${d === state.date ? 'on' : ''}" data-action="pick-date" data-date="${d}" aria-label="${w} ${jShort(d)}"><small>${w.charAt(0)}</small><b>${fa(jparts(d)[2])}</b><em>${n ? fa(n) + ' نوبت' : off ? 'تعطیل' : '—'}</em></button>`;
  }).join('')}</div>`;
}

let toastTimer;
function toast(text) {
  const t = $('#toast'); t.textContent = text; t.classList.add('show');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('show'), 2800);
}
// پنجره‌ی فرم. onSubmit(values, formData) اگر متنی برگرداند، به عنوان خطا نمایش داده می‌شود.
function openForm({ title, body, submit = 'ذخیره', onSubmit, onDelete }) {
  const dlg = $('#dialog');
  dlg.innerHTML = `<form novalidate><header><h2>${title}</h2><button type="button" class="icon-btn" data-close aria-label="بستن">${icon('x')}</button></header>
    <div class="form">${body}</div><p class="error" role="alert"></p>
    <footer><button class="btn primary grow" type="submit">${submit}</button><button type="button" class="btn" data-close>انصراف</button>${onDelete ? '<button type="button" class="btn danger" data-delete>حذف</button>' : ''}</footer></form>`;
  const form = $('form', dlg);
  const fail = (m) => { $('.error', dlg).textContent = m; };
  dlg.querySelectorAll('[data-close]').forEach((b) => { b.onclick = () => dlg.close(); });
  if (onDelete) $('[data-delete]', dlg).onclick = () => {
    if (!confirm('از حذف این مورد مطمئن هستید؟')) return;
    const err = onDelete(); if (err) return fail(err);
    dlg.close(); render(); toast('حذف شد.');
  };
  form.onsubmit = (e) => {
    e.preventDefault();
    const fd = new FormData(form); const values = Object.fromEntries(fd);
    const missing = [...form.querySelectorAll('[required]')].find((el) => !el.value.trim());
    if (missing) { missing.focus(); return fail('لطفاً همه‌ی فیلدهای ضروری را پر کنید.'); }
    const err = onSubmit(values, fd); if (err) return fail(err);
    dlg.close(); render(); toast(store.persistent ? 'ذخیره شد.' : 'ذخیره‌ی دائمی ممکن نشد؛ پشتیبان بگیرید.');
  };
  dlg.showModal();
  return form;
}
const field = (label, name, value = '', attrs = '') => `<label class="field">${label}<input name="${name}" value="${esc(value)}" ${attrs}></label>`;
const area = (label, name, value = '', attrs = '') => `<label class="field wide">${label}<textarea name="${name}" rows="4" ${attrs}>${esc(value)}</textarea></label>`;
const select = (label, name, options, value, attrs = '') => `<label class="field">${label}<select name="${name}" ${attrs}>${options.map(([v, t]) => `<option value="${esc(v)}" ${String(v) === String(value) ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select></label>`;
const checks = (legend, name, options, selected) => `<fieldset><legend>${legend}</legend>${options.map(([v, t]) => `<label><input type="checkbox" name="${name}" value="${esc(v)}" ${selected.includes(v) ? 'checked' : ''}> ${esc(t)}</label>`).join('')}</fieldset>`;
// فهرست ساعت‌ها با ارقام فارسی و گام تنظیم‌شده (جایگزین ورودی ساعت ۱۲ساعته‌ی مرورگر)
function timeOptions(lo, hi, step, current) {
  const list = []; for (let t = lo; t <= hi; t += step) list.push(fromMin(t));
  if (current && !list.includes(current)) { list.push(current); list.sort(); }
  return list.map((t) => [t, fa(t)]);
}
const timeSelect = (label, name, value, lo, hi, step) => select(label, name, timeOptions(lo, hi, step, value), value);
function download(name, text, type) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([text], { type })); a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
const waLink = (phone, text) => `https://wa.me/${waPhone(phone)}?text=${encodeURIComponent(text)}`;
const smsLink = (phone, text) => `sms:${phone}?&body=${encodeURIComponent(text)}`;
function msgButtons(phone, text) {
  if (!phone) return '<small>بدون شماره</small>';
  return `<a class="btn" href="${esc(waLink(phone, text))}" target="_blank" rel="noopener">${icon('send', 15)}<span>واتس‌اپ</span></a><a class="btn" href="${esc(smsLink(phone, text))}">${icon('phone', 15)}<span>پیامک</span></a><button type="button" class="btn" data-action="copy" data-text="${esc(text)}"><span>کپی متن</span></button>`;
}
