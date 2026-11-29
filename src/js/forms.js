// فرم‌های ثبت و ویرایش
const phoneOk = (p) => !p || /^0\d{10}$/.test(p);
const PHONE_ERR = 'شماره تماس معتبر نیست؛ مثلاً ۰۹۱۲۱۲۳۴۵۶۷ (فاصله و +۹۸ مجاز است).';
const money_in = (v) => Number(en(v || '0').replace(/[,٬\s]/g, ''));
// بازه‌ی ساعت قابل انتخاب: ساعت کاری مجموعه و ساعت‌های ویژه‌ی افراد
function timeRange() {
  const s = store.data.settings; let lo = toMin(s.open); let hi = toMin(s.close);
  store.data.providers.forEach((p) => { if (p.hours) { lo = Math.min(lo, toMin(p.hours.open)); hi = Math.max(hi, toMin(p.hours.close)); } });
  return [lo, hi - s.step];
}
const providersFor = (serviceId) => store.provs().filter((p) => !p.serviceIds.length || p.serviceIds.includes(serviceId));

function appointmentForm(id, preset = {}) {
  const { services, clients } = store.data; const s = store.data.settings;
  const provs = store.provs();
  if (!services.length || !provs.length) { toast('اول حداقل یک خدمت و یک ارائه‌دهنده تعریف کنید.'); location.hash = 'services'; return; }
  const base = { date: state.date, time: s.open, serviceId: services[0].id, status: 'confirmed', note: '', deposit: services[0].deposit || 0, ...preset };
  if (!base.providerId) base.providerId = (providersFor(base.serviceId)[0] || provs[0]).id;
  const a = id ? store.get('appointments', id) : base;
  const c = store.get('clients', a.clientId) || { name: preset.name || '', phone: preset.phone || '' };
  const [lo, hi] = timeRange();
  const provOptions = (sid, cur) => { const l = providersFor(sid).map((p) => [p.id, p.name]); if (cur && !l.some(([v]) => v === cur)) l.push([cur, store.get('providers', cur) ? nameOf('providers', cur) : 'حذف‌شده']); return l; };
  const svcOptions = [...services.map((x) => [x.id, `${x.name} (${fa(x.duration)} دقیقه)`]), ...(a.serviceId && !store.get('services', a.serviceId) ? [[a.serviceId, 'حذف‌شده']] : [])];
  const form = openForm({
    title: id ? 'ویرایش نوبت' : 'ثبت نوبت جدید',
    submit: id ? 'ذخیره‌ی تغییرات' : 'ثبت نوبت',
    body: field(`نام ${T().client}`, 'name', c.name, 'required list="client-list" autocomplete="off" placeholder="مثلاً سارا محمدی"')
      + field('شماره تماس', 'phone', c.phone, 'inputmode="tel" placeholder="۰۹۱۲…" dir="ltr"')
      + `<datalist id="client-list">${clients.map((x) => `<option value="${esc(x.name)}">${esc(x.phone)}</option>`).join('')}</datalist><div class="wide note-box" id="risk" hidden></div>`
      + select('خدمت', 'serviceId', svcOptions, a.serviceId)
      + select('ارائه‌دهنده', 'providerId', provOptions(a.serviceId, a.providerId), a.providerId)
      + field('تاریخ (شمسی)', 'date', jNum(a.date), 'required inputmode="numeric" dir="ltr"')
      + timeSelect('ساعت', 'time', a.time, lo, hi, s.step)
      + `<div class="wide"><button type="button" class="btn" data-free>${icon('clock', 16)}<span>اولین وقت خالی برای این خدمت و فرد</span></button></div>`
      + select('وضعیت', 'status', Object.entries(STATUS).map(([k, v]) => [k, v.label]), a.status)
      + field('بیعانه‌ی دریافتی (تومان)', 'deposit', a.deposit || 0, 'inputmode="numeric"')
      + `<div class="wide" id="pkg-box" hidden></div>`
      + `<div class="wide">${field('یادداشت', 'note', a.note)}</div>`,
    onSubmit(v) {
      const name = v.name.trim(); const phone = normPhone(v.phone);
      const date = parseJalali(v.date);
      if (!date) return 'تاریخ را به شکل ۱۴۰۵/۰۹/۰۴ وارد کنید.';
      if (!phoneOk(phone)) return PHONE_ERR;
      const deposit = money_in(v.deposit);
      if (!Number.isFinite(deposit) || deposit < 0) return 'مبلغ بیعانه معتبر نیست.';
      // شناسایی مراجع: شماره‌ی یکسان، یا (بدون شماره) نام یکسان با تأیید کاربر
      const owner = phone && clients.find((x) => x.phone === phone);
      let found = owner && norm(owner.name) === norm(name) ? owner : null;
      const cur = store.get('clients', a.clientId);
      if (!found && !owner && cur && norm(cur.name) === norm(name) && (!phone || !cur.phone || cur.phone === phone)) found = cur;
      if (!found && !owner && phone) found = clients.find((x) => norm(x.name) === norm(name) && !x.phone) || null;
      if (!found && !phone) {
        const same = clients.find((x) => norm(x.name) === norm(name));
        if (same && confirm(`«${same.name}»${same.phone ? ` با شماره‌ی ${fa(same.phone)}` : ''} قبلاً ثبت شده است. همان فرد است؟\nتأیید = همان فرد، انصراف = ${T().client} جدید`)) found = same;
      }
      if (owner && !found) return `این شماره برای «${owner.name}» ثبت شده است.`;
      const service = store.get('services', v.serviceId);
      // نوبت قبلی مدت و قیمت زمان ثبت را نگه می‌دارد، مگر خدمت عوض شود
      const keep = id && v.serviceId === a.serviceId;
      const moved = !id || date !== a.date || v.time !== a.time;
      const next = { id, clientId: found && found.id, serviceId: v.serviceId, providerId: v.providerId, date, time: v.time, status: v.status, note: v.note.trim(), deposit,
        duration: keep ? a.duration : service.duration, price: keep ? a.price : service.price, packageId: v.packageId || '', reminded: moved ? false : !!a.reminded, source: id ? a.source : undefined };
      if (next.packageId) { const pk = store.get('packages', next.packageId); if (!pk || store.pkgFree(pk, id) < 1) return 'جلسه‌ی باقی‌مانده‌ای در این بسته نیست.'; }
      const err = store.checkBooking(next);
      if (err) return err;
      if (moved && date < todayIso() && (v.status === 'pending' || v.status === 'confirmed') && !confirm('این تاریخ گذشته است. نوبت با همین تاریخ ثبت شود؟')) return 'ثبت متوقف شد؛ تاریخ را اصلاح کنید.';
      if (v.status === 'done' && date > todayIso() && (!id || a.status !== 'done') && !confirm('این نوبت هنوز نرسیده و «انجام شده» ثبت می‌شود. ادامه می‌دهید؟')) return 'ثبت متوقف شد.';
      next.clientId = store.upsert('clients', found ? { id: found.id, phone: phone || found.phone } : { name, phone, note: '', vip: false, createdAt: todayIso() }).id;
      store.upsert('appointments', next);
      if (preset.waitId && !id) { const w = store.get('waitlist', preset.waitId); if (w) { w.status = 'booked'; store.save(); } }
      state.date = date;
    },
    onDelete: id && can('delete') ? () => store.remove('appointments', id) : null,
  });

  const el = form.elements;
  const findClient = () => { const ph = normPhone(el.phone.value); const nm = norm(el.name.value); return (ph && clients.find((x) => x.phone === ph)) || (nm && clients.find((x) => norm(x.name) === nm && (!ph || !x.phone || x.phone === ph))) || null; };
  const refresh = () => {
    // ارائه‌دهنده‌ها بر اساس خدمت
    const sel = el.providerId.value; const opts = provOptions(el.serviceId.value, sel);
    el.providerId.innerHTML = opts.map(([v, t]) => `<option value="${esc(v)}" ${v === sel ? 'selected' : ''}>${esc(t)}</option>`).join('');
    // ریسک عدم حضور
    const cl = findClient(); const risk = $('#risk', form);
    if (cl) { const r = store.risk(cl.id); risk.hidden = !(r.ns || cl.vip); risk.className = 'wide note-box' + (r.high ? ' bad' : ''); risk.textContent = (cl.vip ? 'مراجع ویژه. ' : '') + (r.ns ? `سابقه‌ی عدم حضور: ${fa(r.ns)} از ${fa(r.tot)} نوبت${r.high ? ' — بهتر است بیعانه بگیرید یا نوبت را تلفنی تأیید کنید.' : '.'}` : ''); }
    else risk.hidden = true;
    // بسته‌ی جلسات
    const box = $('#pkg-box', form);
    const pk = cl ? store.data.packages.filter((p) => p.clientId === cl.id && p.serviceId === el.serviceId.value && store.pkgFree(p, id) > 0) : [];
    const keepPkg = id && a.packageId && pk.some((p) => p.id === a.packageId) ? a.packageId : (el.packageId ? el.packageId.value : '');
    box.hidden = !pk.length;
    box.innerHTML = pk.length ? select('کسر از بسته‌ی جلسات', 'packageId', [['', 'بدون بسته'], ...pk.map((p) => [p.id, `${nameOf('services', p.serviceId)} — ${fa(store.pkgFree(p, id))} جلسه باقی‌مانده`])], keepPkg) : '';
  };
  el.serviceId.addEventListener('change', () => { refresh(); const sv = store.get('services', el.serviceId.value); if (!id && sv && !money_in(el.deposit.value)) el.deposit.value = sv.deposit || 0; });
  el.name.addEventListener('input', refresh); el.phone.addEventListener('input', refresh);
  // پر شدن خودکار شماره فقط وقتی فیلد شماره خالی است
  el.name.addEventListener('change', () => { const m = clients.find((x) => x.name === el.name.value); if (m && !el.phone.value.trim()) el.phone.value = m.phone; refresh(); });
  $('[data-free]', form).onclick = () => {
    const from = parseJalali(el.date.value) || todayIso();
    const [slot] = store.freeSlots({ serviceId: el.serviceId.value, providerId: el.providerId.value, from: from < todayIso() ? todayIso() : from, days: 45 });
    if (!slot) return toast('در ۴۵ روز آینده وقت خالی پیدا نشد.');
    el.date.value = jNum(slot.date); el.time.value = slot.time; refresh(); toast(`اولین وقت خالی: ${jShort(slot.date)} ساعت ${fa(slot.time)}`);
  };
  refresh();
}

function clientForm(id) {
  const c = id ? store.get('clients', id) : { name: '', phone: '', note: '', vip: false };
  const history = id ? [...store.byClient(id)].sort((a, b) => (b.date + b.time).localeCompare(a.date + a.time)) : [];
  const pkgs = id ? store.data.packages.filter((p) => p.clientId === id) : [];
  const r = id ? store.risk(id) : null;
  openForm({
    title: id ? `پرونده‌ی ${T().client}` : `${T().client} جدید`,
    body: field('نام و نام خانوادگی', 'name', c.name, 'required') + field('شماره تماس', 'phone', c.phone, 'inputmode="tel" dir="ltr"')
      + select('برچسب', 'vip', [['', 'عادی'], ['1', 'ویژه (VIP)']], c.vip ? '1' : '') + field('یادداشت', 'note', c.note)
      + (r && r.ns ? `<div class="wide note-box ${r.high ? 'bad' : ''}">عدم حضور: ${fa(r.ns)} از ${fa(r.tot)} نوبت (${fa(r.pct)}٪)</div>` : '')
      + (pkgs.length ? `<div class="history"><b>بسته‌های جلسات</b>${pkgs.map((p) => `<div><span>${esc(nameOf('services', p.serviceId))} · ${fa(store.pkgDone(p))} از ${fa(p.total)} جلسه انجام شده</span>${tag(store.pkgFree(p) > 0 ? 'فعال' : 'تمام‌شده', store.pkgFree(p) > 0 ? 'green' : '')}</div>`).join('')}</div>` : '')
      + (id && can('client') ? `<fieldset><legend>افزودن بسته‌ی جلسات (اختیاری)</legend>${select('خدمت', 'pkgService', store.data.services.map((s) => [s.id, s.name]), '')}${field('تعداد جلسه', 'pkgTotal', '', 'inputmode="numeric" placeholder="مثلاً ۶"')}${field('قیمت بسته (تومان)', 'pkgPrice', '', 'inputmode="numeric"')}</fieldset>` : '')
      + (history.length ? `<div class="history"><b>سابقه‌ی نوبت‌ها</b>${history.slice(0, 8).map((a) => `<div><span>${jFull(a.date)} · ${fa(a.time)} · ${esc(nameOf('services', a.serviceId))}</span>${pill(a.status)}</div>`).join('')}</div>` : ''),
    onSubmit(v) {
      const phone = normPhone(v.phone);
      if (!phoneOk(phone)) return PHONE_ERR;
      const dup = phone && store.data.clients.find((x) => x.id !== id && x.phone === phone);
      if (dup) return `این شماره برای «${dup.name}» ثبت شده است.`;
      const saved = store.upsert('clients', { id, name: v.name.trim(), phone, note: v.note.trim(), vip: v.vip === '1', createdAt: c.createdAt || todayIso() });
      const total = Number(en(v.pkgTotal || ''));
      if (id && v.pkgTotal) {
        if (!Number.isInteger(total) || total < 1 || total > 100) return 'تعداد جلسه‌ی بسته باید بین ۱ و ۱۰۰ باشد.';
        store.upsert('packages', { id: null, clientId: saved.id, serviceId: v.pkgService, total, price: money_in(v.pkgPrice) || 0, name: `${nameOf('services', v.pkgService)} × ${total}`, createdAt: todayIso() });
      }
    },
    onDelete: id && can('delete') ? () => (store.byClient(id).length ? `این ${T().client} نوبت ثبت‌شده دارد و حذف نمی‌شود.` : (store.data.packages.filter((p) => p.clientId === id).forEach((p) => store.remove('packages', p.id)), store.remove('clients', id))) : null,
  });
}

function serviceForm(id) {
  const s = id ? store.get('services', id) : { name: '', duration: 30, price: 0, deposit: 0 };
  openForm({
    title: id ? 'ویرایش خدمت' : 'خدمت جدید',
    body: field('نام خدمت', 'name', s.name, 'required') + field('مدت (دقیقه)', 'duration', s.duration, 'required inputmode="numeric"') + field('هزینه (تومان)', 'price', s.price, 'required inputmode="numeric"') + field('بیعانه‌ی پیشنهادی (تومان)', 'deposit', s.deposit || 0, 'inputmode="numeric"'),
    onSubmit(v) {
      const duration = Number(en(v.duration)); const price = money_in(v.price); const deposit = money_in(v.deposit);
      if (!Number.isInteger(duration) || duration < 5 || duration > 480) return 'مدت باید عددی بین ۵ و ۴۸۰ دقیقه باشد.';
      if (!Number.isFinite(price) || price < 0 || !Number.isFinite(deposit) || deposit < 0) return 'هزینه یا بیعانه معتبر نیست.';
      store.upsert('services', { id, name: v.name.trim(), duration, price, deposit });
    },
    onDelete: id ? () => (store.inUse('serviceId', id) ? 'برای این خدمت نوبت ثبت شده و حذف نمی‌شود.' : store.remove('services', id)) : null,
  });
}

function providerForm(id) {
  const s = store.data.settings;
  const p = id ? store.get('providers', id) : newProvider(null, '');
  const h = p.hours || { open: s.open, close: s.close, off: s.offDays };
  const leaves = p.leaves.filter((l) => l.to >= addDays(todayIso(), -30));
  openForm({
    title: id ? 'ویرایش عضو تیم' : 'عضو جدید تیم',
    body: field(`نام ${T().provider}`, 'name', p.name, 'required')
      + select('شعبه', 'branchId', store.data.branches.map((b) => [b.id, b.name]), p.branchId)
      + checks('خدماتی که انجام می‌دهد (اگر هیچ‌کدام انتخاب نشود، همه)', 'svc', store.data.services.map((x) => [x.id, x.name]), p.serviceIds)
      + `<label class="wide check"><input type="checkbox" name="custom" ${p.hours ? 'checked' : ''}> ساعت و روزهای کاری ویژه برای این فرد</label>`
      + timeSelect('شروع کار', 'hopen', h.open, 5 * 60, 23 * 60, 30) + timeSelect('پایان کار', 'hclose', h.close, 5 * 60, 23 * 60 + 30, 30)
      + checks('روزهای غیرکاری این فرد', 'hoff', WEEKDAYS.map((w, i) => [String(i), w]), h.off.map(String))
      + (leaves.length ? checks('مرخصی‌های ثبت‌شده (برای حذف، علامت بزنید)', 'delLeave', leaves.map((l) => [l.id, `${jNum(l.from)} تا ${jNum(l.to)}${l.note ? ' · ' + l.note : ''}`]), []) : '')
      + `<fieldset><legend>افزودن مرخصی (اختیاری)</legend>${field('از (شمسی)', 'lfrom', '', 'inputmode="numeric" dir="ltr" placeholder="۱۴۰۵/۰۹/۱۰"')}${field('تا (شمسی)', 'lto', '', 'inputmode="numeric" dir="ltr" placeholder="۱۴۰۵/۰۹/۱۲"')}${field('توضیح', 'lnote', '')}</fieldset>`,
    onSubmit(v, fd) {
      let hours = null;
      if (v.custom) {
        if (toMin(v.hopen) >= toMin(v.hclose)) return 'پایان کار باید بعد از شروع کار باشد.';
        hours = { open: v.hopen, close: v.hclose, off: fd.getAll('hoff').map(Number) };
      }
      let list = p.leaves.filter((l) => !fd.getAll('delLeave').includes(l.id));
      if (v.lfrom || v.lto) {
        const from = parseJalali(v.lfrom); const to = parseJalali(v.lto || v.lfrom);
        if (!from || !to || to < from) return 'تاریخ مرخصی را درست وارد کنید (از ≤ تا).';
        list = [...list, { id: uid(), from, to, note: v.lnote.trim() }];
      }
      store.upsert('providers', { id, name: v.name.trim(), branchId: v.branchId, serviceIds: fd.getAll('svc'), hours, leaves: list });
    },
    onDelete: id ? () => (store.inUse('providerId', id) ? 'برای این فرد نوبت ثبت شده و حذف نمی‌شود.' : store.remove('providers', id)) : null,
  });
}

function branchForm(id) {
  const b = id ? store.get('branches', id) : { name: '' };
  openForm({
    title: id ? 'ویرایش شعبه' : 'شعبه‌ی جدید', body: field('نام شعبه', 'name', b.name, 'required'),
    onSubmit(v) { store.upsert('branches', { id, name: v.name.trim() }); },
    onDelete: id ? () => (store.data.providers.some((p) => p.branchId === id) ? 'این شعبه عضو تیم دارد و حذف نمی‌شود.' : store.data.branches.length < 2 ? 'حداقل یک شعبه لازم است.' : store.remove('branches', id)) : null,
  });
}

function waitForm() {
  openForm({
    title: 'افزودن به لیست انتظار',
    body: field('نام', 'name', '', 'required') + field('شماره تماس', 'phone', '', 'inputmode="tel" dir="ltr" required')
      + select('خدمت', 'serviceId', store.data.services.map((s) => [s.id, s.name]), '') + select('ارائه‌دهنده (اختیاری)', 'providerId', [['', 'هر کدام'], ...store.provs().map((p) => [p.id, p.name])], '') + `<div class="wide">${field('توضیح', 'note', '', 'placeholder="مثلاً ترجیحاً صبح"')}</div>`,
    onSubmit(v) {
      const phone = normPhone(v.phone); if (!phone || !phoneOk(phone)) return PHONE_ERR;
      if (!v.serviceId) return 'اول یک خدمت تعریف کنید.';
      store.data.waitlist.push({ id: uid(), name: v.name.trim(), phone, serviceId: v.serviceId, providerId: v.providerId, note: v.note.trim(), createdAt: todayIso(), status: 'waiting' }); store.save();
    },
  });
}

function userForm() {
  const first = !store.data.users.length;
  openForm({
    title: first ? 'ساخت اولین کاربر (مدیر) و فعال‌سازی قفل' : 'کاربر جدید',
    body: field('نام', 'name', '', 'required') + select('نقش', 'role', first ? [['admin', ROLES.admin.label]] : Object.entries(ROLES).map(([k, v]) => [k, v.label]), 'admin')
      + field('رمز (۴ تا ۸ رقم)', 'pin', '', 'required inputmode="numeric" maxlength="8" autocomplete="new-password"')
      + select('مربوط به عضو تیم (برای نقش پزشک)', 'providerId', [['', '—'], ...store.data.providers.map((p) => [p.id, p.name])], ''),
    onSubmit(v) {
      const pin = en(v.pin).trim();
      if (!/^\d{4,8}$/.test(pin)) return 'رمز باید ۴ تا ۸ رقم باشد.';
      if (v.role === 'doctor' && !v.providerId) return 'برای نقش پزشک، عضو تیم را انتخاب کنید.';
      const u = store.addUser({ name: v.name.trim(), role: v.role, pin, providerId: v.providerId });
      if (first) { auth.user = u; try { sessionStorage.setItem('noobatyar.session', u.id); } catch (e) { /* */ } }
    },
  });
}
