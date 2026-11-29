VIEWS.settings = {
  perm: 'setup',
  nav: 'تنظیمات', short: 'تنظیمات', icon: 'gear', title: 'تنظیمات مجموعه',
  sub: () => 'ساعت کاری، پیام‌ها، رزرو آنلاین، کاربران و داده‌ها',
  render() {
    const s = store.data.settings; const u = store.usage(); const url = bookingUrl(); const qr = QR.svg(url, 180);
    const step = (a, v) => a.map((x) => [x, `${fa(x)} دقیقه`]);
    return `<section class="card narrow">${head('اطلاعات مجموعه')}<form id="settings-form" class="form">
      ${field('نام مجموعه', 'clinic', s.clinic, 'required')}${select('نوع مجموعه (واژه‌ها را تغییر می‌دهد)', 'template', Object.entries(TEMPLATES).map(([k, v]) => [k, v.label]), s.template)}
      <label class="wide check"><input type="checkbox" name="seed"> خدمات نمونه‌ی این نوع مجموعه هم اضافه شود</label>
      ${timeSelect('شروع کار', 'open', s.open, 5 * 60, 23 * 60, 30)}${timeSelect('پایان کار', 'close', s.close, 5 * 60 + 30, 24 * 60 - 30, 30)}
      ${select('گام ساعت‌ها', 'step', step([5, 10, 15, 20, 30, 60]), s.step)}${select('استراحت بین نوبت‌های یک نفر', 'buffer', [[0, 'بدون استراحت'], ...step([5, 10, 15, 20, 30])], s.buffer)}
      ${checks('روزهای تعطیل هفته', 'off', WEEKDAYS.map((w, i) => [String(i), w]), s.offDays.map(String))}
      <label class="wide check"><input type="checkbox" name="fixedHolidays" ${s.fixedHolidays ? 'checked' : ''}> تعطیلات رسمی با تاریخ ثابت شمسی (نوروز، ۱۴ و ۱۵ خرداد، ۲۲ بهمن، ۲۹ اسفند و …)</label>
      ${area('تعطیلی‌های دیگر (هر خط یک تاریخ شمسی؛ مثلاً مناسبت‌های قمری)', 'holidays', s.holidays.map(jNum).join('\n'), 'dir="ltr" placeholder="۱۴۰۵/۰۹/۲۰"')}
      ${select('قفل خودکار پس از بی‌کاری', 'idleMin', [[0, 'غیرفعال'], ...[5, 10, 15, 30].map((x) => [x, `${fa(x)} دقیقه`])], s.idleMin)}
      <button class="btn primary" type="submit">ذخیره‌ی تنظیمات</button></form></section>
    <section class="card narrow">${head('متن پیام‌ها', 'متغیرها: {name} {clinic} {service} {provider} {date} {time} {deposit} {link}')}<form id="msg-form" class="form">
      ${area('پیام یادآوری نوبت', 'remind', s.remind)}${area('پیام بازگرداندن مراجع دورشده', 'winback', s.winback)}<button class="btn primary" type="submit">ذخیره‌ی پیام‌ها</button></form></section>
    <section class="card narrow">${head('رزرو آنلاین', 'مراجع این لینک را باز می‌کند، خدمت و ساعت خالی را انتخاب می‌کند و درخواستش با وضعیت «در انتظار» ثبت می‌شود.')}
      <div class="qr-row"><div class="qr">${qr || '<small>لینک برای کد QR خیلی بلند است</small>'}</div><div class="grow"><label class="field">لینک صفحه‌ی رزرو<input readonly dir="ltr" value="${esc(url)}" id="book-url"></label>
      <div class="group">${btn('کپی لینک', 'copy', '', '', `data-text="${esc(url)}"`)}${btn('باز کردن صفحه', 'open-book', '', 'globe')}${btn('چاپ پوستر', 'print-poster', '', 'print')}</div></div></div>
      <p class="warn">توجه: داده‌ها در مرورگر ذخیره می‌شوند؛ پس این صفحه فقط روی همین دستگاه (مثلاً تبلت خودخدمت در پذیرش) کار می‌کند. برای رزرو از گوشی مراجعان باید داده روی سرور باشد؛ طرح آماده در پوشه‌ی docs است.</p></section>
    <section class="card narrow">${head('کاربران و قفل', 'با ساخت اولین کاربر، ورود با رمز فعال می‌شود. نقش‌ها: مدیر (همه‌چیز)، منشی (نوبت، مراجعان، پیگیری و صف)، پزشک (فقط نوبت‌های خودش).', btn('افزودن کاربر', 'new-user', 'primary', 'userplus'))}
      ${store.data.users.map((x) => `<div class="row-card"><div class="who"><b>${esc(x.name)}</b><small>${ROLES[x.role].label}${x.providerId ? ' · ' + esc(nameOf('providers', x.providerId)) : ''}</small></div><div class="acts"><button class="btn danger" data-action="del-user" data-id="${x.id}"><span>حذف</span></button></div></div>`).join('') || '<p>قفلی فعال نیست.</p>'}
      ${store.data.users.length ? `<div class="group">${btn('قفل کردن همین حالا', 'lock-now', 'dark', 'lock')}</div>` : ''}
      <p class="tip">قفل برای جلوگیری از دید اتفاقی در پذیرش است، نه رمزنگاری. حفاظت واقعی از اطلاعات به سرور و حساب‌های کاربری نیاز دارد.</p></section>
    <section class="card narrow">${head('پشتیبان و خروجی', 'داده‌ها فقط در همین مرورگر ذخیره می‌شوند؛ مرتب پشتیبان بگیرید.')}
      ${bar('فضای ذخیره‌ی استفاده‌شده', `${fa(u.pct)}٪`, u.pct, u.pct >= 85 ? 1 : 0)}${u.pct >= 70 ? '<p class="warn">فضا رو به پایان است؛ نوبت‌های قدیمی را بایگانی کنید.</p>' : ''}
      <div class="group">${btn('دانلود پشتیبان', 'backup', 'dark')}${btn('بازیابی از فایل', 'restore')}${btn('خروجی CSV نوبت‌ها', 'csv')}${btn('بایگانی نوبت‌های قدیمی', 'archive')}</div><input type="file" id="file" accept=".json,application/json" hidden></section>
    <section class="card narrow">${head('سابقه‌ی تغییرات', 'چه کسی چه کاری کرد (۴۰ مورد آخر)')}
      ${store.data.audit.length ? `<div class="audit">${[...store.data.audit].reverse().slice(0, 40).map((l) => `<div><small>${fa(new Date(l.ts).toLocaleString('en-GB', { hour12: false }).replace(',', ''))}</small><span>${esc(l.user)}</span><span>${esc(l.text)}</span></div>`).join('')}</div>` : '<p>هنوز تغییری ثبت نشده است.</p>'}</section>
    <section class="card narrow">${head('شروع دوباره', 'پیش از هر پاک‌سازی، یک فایل پشتیبان خودکار دانلود و یک نسخه در مرورگر نگه‌داری می‌شود.')}
      ${select('نوع مجموعه‌ی جدید', 'tpl-empty', Object.entries(TEMPLATES).map(([k, v]) => [k, v.label]), s.template, 'id="tpl-empty"')}
      <div class="group">${btn('شروع با داده‌ی خالی', 'reset-empty', 'danger')}${btn('بازگشت داده‌ی نمونه', 'reset-sample')}${store.prevData() ? btn('بازگرداندن نسخه‌ی پیش از آخرین پاک‌سازی', 'restore-prev') : ''}</div></section>`;
  },
  bind() {
    $('#settings-form').onsubmit = (e) => {
      e.preventDefault();
      const f = new FormData(e.target); const s = store.data.settings;
      if (!f.get('clinic').trim()) return toast('نام مجموعه خالی است.');
      if (toMin(f.get('open')) >= toMin(f.get('close'))) return toast('ساعت پایان باید بعد از ساعت شروع باشد.');
      const lines = f.get('holidays').split(/[\n,،;]+/).map((x) => x.trim()).filter(Boolean); const hol = [];
      for (const ln of lines) { const d = parseJalali(ln); if (!d) return toast(`تاریخ «${ln}» معتبر نیست.`); hol.push(d); }
      const tpl = f.get('template');
      Object.assign(s, { clinic: f.get('clinic').trim(), template: tpl, open: f.get('open'), close: f.get('close'), step: Number(f.get('step')), buffer: Number(f.get('buffer')), offDays: f.getAll('off').map(Number),
        fixedHolidays: !!f.get('fixedHolidays'), holidays: [...new Set(hol)].sort(), idleMin: Number(f.get('idleMin')) });
      if (f.get('seed')) TEMPLATES[tpl].services.forEach(([name, duration, price, deposit]) => { if (!store.data.services.some((x) => x.name === name)) store.data.services.push({ id: uid(), name, duration, price, deposit }); });
      store.log('ویرایش تنظیمات مجموعه'); store.save(); render(); toast('تنظیمات ذخیره شد.');
    };
    $('#msg-form').onsubmit = (e) => { e.preventDefault(); const f = new FormData(e.target); store.data.settings.remind = f.get('remind'); store.data.settings.winback = f.get('winback'); store.save(); toast('پیام‌ها ذخیره شد.'); };
    $('#file').onchange = async (e) => {
      const file = e.target.files[0]; if (!file) return;
      try {
        const d = migrate(JSON.parse(await file.text()));
        if (!validData(d)) throw new Error('invalid');
        if (confirm('داده‌ی فعلی با فایل پشتیبان جایگزین شود؟ (یک نسخه از داده‌ی فعلی نگه داشته می‌شود)')) { store.replace(d); auth.user = null; render(); toast('بازیابی انجام شد.'); }
      } catch (err) { toast('این فایل پشتیبان معتبر نیست.'); }
      e.target.value = '';
    };
  },
};
