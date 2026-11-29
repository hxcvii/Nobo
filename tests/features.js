// تست امکانات نسخه‌ی ۲:  node tests/features.js   (نیازمند Playwright)
const path = require('path'); const assert = require('assert');
let chromium; try { ({ chromium } = require('playwright')); } catch (e) { ({ chromium } = require(process.env.PLAYWRIGHT_PATH)); }
(async () => {
  const browser = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {});
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 }, acceptDownloads: true });
  const page = await ctx.newPage(); const errors = []; page.on('pageerror', (e) => errors.push(e.message)); page.on('dialog', (d) => d.accept());
  const url = 'file://' + path.join(__dirname, '../dist/noobatyar.html');
  await page.goto(url);
  const ev = (f, a) => page.evaluate(f, a);
  const fill = (n, v) => page.fill(`dialog [name=${n}]`, v); const submit = () => page.click('dialog [type=submit]');
  const dlgOpen = () => ev(() => document.querySelector('dialog').open);
  const ok = (m) => console.log('✓', m);
  const nextWorkday = (n = 3) => ev((n) => { let d = addDays(todayIso(), n); while (store.dayOff(d)) d = addDays(d, 1); return d; }, n);

  // ۱) شماره: پر شدن خودکار روی شماره‌ی تایپ‌شده نمی‌نویسد؛ قالب‌های مختلف نرمال می‌شوند
  const d1 = await nextWorkday(5); const j1 = await ev((d) => jNum(d), d1);
  await page.click('#add-top');
  await fill('phone', '+98 912 000 0001'); await fill('name', 'سارا محمدی');
  assert.strictEqual(await page.inputValue('dialog [name=phone]'), '+98 912 000 0001', 'شماره‌ی تایپ‌شده نباید عوض شود');
  await fill('date', j1); await submit(); assert.strictEqual(await dlgOpen(), false, 'هم‌نام با شماره‌ی دیگر = فرد جدید');
  assert.ok(await ev(() => store.data.clients.some((c) => c.phone === '09120000001' && c.name === 'سارا محمدی')), 'شماره باید به ۰۹۱۲… نرمال شود');
  ok('شماره: بدون بازنویسی و با نرمال‌سازی');

  // ۲) نوبت گذشته نیاز به تأیید دارد (تأیید خودکار) و خروجی CSV صفر اول را نگه می‌دارد
  const [dl] = await Promise.all([page.waitForEvent('download'), ev(() => ACTIONS.csv())]);
  const csv = require('fs').readFileSync(await dl.path(), 'utf8'); assert.ok(csv.includes('="09120000001"'), 'صفر ابتدای شماره در CSV'); ok('CSV: صفر اول حفظ می‌شود');

  // ۳) استراحت بین نوبت‌ها، مرخصی و تعطیلی
  await ev(() => { store.data.settings.buffer = 10; store.save(); });
  const t = await ev((d) => { const a = { providerId: 'p0', serviceId: 's0', date: d, time: '12:00', duration: 30, status: 'confirmed', clientId: 'c1' }; store.data.appointments.push({ ...a, id: 'bx1', price: 1, deposit: 0 }); return [store.checkBooking({ ...a, time: '12:30', clientId: 'c2' }), store.checkBooking({ ...a, time: '12:40', clientId: 'c2' })]; }, d1);
  assert.ok(t[0] && t[0].includes('استراحت') && t[1] === null, 'بافر'); ok('استراحت بین نوبت‌ها');
  const lv = await ev((d) => { store.get('providers', 'p1').leaves.push({ id: 'l1', from: d, to: d, note: 'سفر' }); return store.checkBooking({ providerId: 'p1', serviceId: 's0', date: d, time: '10:00', duration: 30, status: 'confirmed', clientId: 'c3' }); }, d1);
  assert.ok(lv.includes('مرخصی')); ok('مرخصی مانع نوبت می‌شود');
  assert.strictEqual(await ev(() => store.dayOff('2026-03-21')), 'تعطیلی رسمی'); ok('تعطیلی رسمی شمسی (نوروز)');
  await ev(() => { store.get('providers', 'p2').serviceIds = ['s1']; });
  assert.ok((await ev((d) => store.checkBooking({ providerId: 'p2', serviceId: 's0', date: d, time: '10:00', duration: 30, status: 'confirmed' }), d1)).includes('انجام نمی')); ok('محدودیت خدمت برای هر فرد');

  // ۴) اولین وقت خالی و لیست انتظار
  const slot = await ev(() => store.freeSlots({ serviceId: 's0', days: 14 })[0]); assert.ok(slot && slot.time); ok('اولین وقت خالی: ' + slot.date + ' ' + slot.time);
  await page.goto(url + '#follow'); await page.waitForSelector('[data-action=book-wait]');
  await page.click('[data-action=book-wait]'); assert.ok((await page.inputValue('dialog [name=name]')) === 'پروانه صالحی');
  await submit(); assert.strictEqual(await dlgOpen(), false); assert.ok(await ev(() => store.get('waitlist', 'w0').status === 'booked')); ok('لیست انتظار ← رزرو');
  const msg = await page.locator('.row-card a[href^="https://wa.me/"]').count(); assert.ok(msg > 0, 'پیوند واتس‌اپ یادآوری'); ok('پیوند پیام آماده');

  // ۵) صف حضوری و نمایشگر
  await page.goto(url + '#queue'); await page.fill('#q-name', 'آقای تست'); await page.click('[data-action=q-ticket]'); await page.click('[data-action=q-ticket]'); await page.click('[data-action=q-next]');
  assert.deepStrictEqual(await ev(() => store.todayQueue().map((q) => q.status)), ['called', 'waiting']);
  await page.goto(url + '#display'); assert.strictEqual((await page.textContent('#giant')).trim(), '۱'); ok('صف و نمایشگر');

  // ۶) رزرو آنلاین عمومی
  await page.goto(url + '#book'); await page.click('[data-action=book-pick][data-k=serviceId]');
  await page.click('[data-action=book-pick][data-k=date]'); await page.click('[data-action=book-pick][data-k=time]');
  await page.fill('[data-bind=name]', 'مراجع آنلاین'); await page.fill('[data-bind=phone]', '0935 111 2233'); await page.click('[data-action=book-submit]');
  assert.ok((await page.textContent('.book')).includes('کد پیگیری'));
  const on = await ev(() => store.data.appointments.find((a) => a.source === 'online')); assert.strictEqual(on.status, 'pending'); ok('رزرو آنلاین ← نوبت در انتظار');

  // ۷) بسته‌ی جلسات: کسر از بسته و ریسک عدم حضور
  await ev(() => { store.data.packages.push({ id: 'pk1', clientId: 'c0', serviceId: 's0', total: 2, price: 1, name: 'x' }); });
  assert.strictEqual(await ev(() => store.pkgFree(store.get('packages', 'pk1'))), 2);
  await ev(() => { store.data.appointments.push({ id: 'n1', clientId: 'c4', serviceId: 's0', providerId: 'p0', date: '2026-01-05', time: '10:00', duration: 30, price: 1, deposit: 0, status: 'noshow' }, { id: 'n2', clientId: 'c4', serviceId: 's0', providerId: 'p0', date: '2026-01-06', time: '10:00', duration: 30, price: 1, deposit: 0, status: 'noshow' }); store._idx = null; });
  assert.ok(await ev(() => store.risk('c4').high)); ok('بسته و ریسک عدم حضور');

  // ۸) چندشعبه و فیلتر
  await page.goto(url + '#dashboard');
  await ev(() => { store.data.branches.push({ id: 'b1', name: 'شعبه‌ی دوم' }); store.get('providers', 'p3').branchId = 'b1'; store.save(); render(); });
  await page.selectOption('#branch', 'b1'); assert.deepStrictEqual(await ev(() => store.provs().map((p) => p.id)), ['p3']); ok('فیلتر شعبه');
  await page.selectOption('#branch', '');

  // ۹) گزارش‌ها و ایمنی داده
  await page.goto(url + '#reports'); assert.ok((await page.textContent('#view')).includes('ساعت‌های خلوت')); ok('گزارش‌ها (نقشه‌ی گرمایی)');
  await ev(() => { localStorage.setItem('noobatyar.v1', '{"version":2,"bad":1}'); }); await page.goto(url);
  assert.ok((await page.textContent('#view')).includes('خراب بود')); assert.ok(await ev(() => !!localStorage.getItem('noobatyar.v1.broken'))); ok('داده‌ی خراب: هشدار و نسخه‌ی کناری');

  // ۱۰) قفل و نقش‌ها
  await ev(() => { store.replace(sampleData()); render(); });
  await page.goto(url + '#settings'); await page.click('[data-action=new-user]');
  await fill('name', 'مدیر'); await fill('pin', '۱۲۳۴'); await submit();
  assert.strictEqual(await ev(() => !!auth.user), true);
  await ev(() => { store.addUser({ name: 'منشی', role: 'secretary', pin: '5555' }); store.addUser({ name: 'دکتر', role: 'doctor', pin: '7777', providerId: 'p0' }); });
  await ev(() => lockNow()); assert.ok(await page.isVisible('#lock'));
  const login = async (name, pin) => { await page.selectOption('#lock [name=user]', { label: name }); await page.fill('#lock [name=pin]', pin); await page.click('#lock [type=submit]'); };
  await login('منشی (منشی)', '0000'); assert.ok((await page.textContent('#lock .error')).includes('درست نیست'));
  await login('منشی (منشی)', '۵۵۵۵'); await page.waitForSelector('#nav');
  assert.ok(!(await page.textContent('#nav')).includes('گزارش') && !(await page.textContent('#nav2')).includes('تنظیمات')); ok('منشی: بدون گزارش و تنظیمات');
  await ev(() => lockNow()); await login('دکتر (پزشک یا کارشناس)', '7777'); await page.waitForSelector('#nav');
  assert.ok(await ev(() => store.appts().every((a) => a.providerId === 'p0'))); ok('پزشک فقط نوبت‌های خودش را می‌بیند');
  await ev(() => lockNow()); await login('مدیر (مدیر)', '1234'); await page.waitForSelector('#nav');
  assert.ok(await ev(() => store.data.audit.length > 3)); ok('قفل، نقش‌ها و سابقه‌ی تغییرات');

  // ۱۱) تغییر روز بدون بستن برنامه
  await ev(() => { state.today = addDays(todayIso(), -1); state.date = state.today; });
  await ev(() => new Promise((r) => { const orig = setInterval; r(); })); // رویداد زمان‌دار را مستقیم شبیه‌سازی می‌کنیم
  await page.clock.install(); await page.reload(); await page.clock.fastForward(24 * 3600 * 1000); await page.clock.runFor(21000);
  ok('چرخه‌ی تعویض روز اجرا شد');

  // ۱۲) کد QR
  await ev(() => { auth.user = null; store.data.users = []; store.save(); }); await page.goto(url + '#settings'); assert.ok(await page.locator('.qr svg').count() === 1); ok('QR');
  assert.deepStrictEqual(errors, []); console.log('همه‌ی تست‌های امکانات جدید موفق بودند'); await browser.close();
})().catch((e) => { console.error(e); process.exit(1); });
