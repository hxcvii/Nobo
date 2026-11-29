// تست دود در مرورگر:  node tests/smoke.js   (نیازمند Playwright)
const path = require('path');
const assert = require('assert');
let chromium;
try { ({ chromium } = require('playwright')); } catch (e) { ({ chromium } = require(process.env.PLAYWRIGHT_PATH)); }
(async () => {
  const browser = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {});
  const page = await browser.newPage({ viewport: { width: 1440, height: 950 }, acceptDownloads: true });
  const errors = []; page.on('pageerror', (e) => errors.push(e.message));
  page.on('dialog', (d) => d.accept());
  const url = 'file://' + path.join(__dirname, '../dist/noobatyar.html');
  await page.goto(url);
  const data = () => page.evaluate(() => JSON.parse(localStorage.getItem('noobatyar.v1')));
  const fill = (n, v) => page.fill(`dialog [name=${n}]`, v);
  const submit = () => page.click('dialog [type=submit]');
  const open = () => page.evaluate(() => document.querySelector('dialog').open);

  // تاریخ شمسی
  assert.deepStrictEqual(await page.evaluate(() => [jFull('2026-11-25'), parseJalali('۱۴۰۵/۰۹/۰۴'), weekday('2026-11-25'), parseJalali('1405/12/30'), parseJalali('1403/12/30')]),
    ['۴ آذر ۱۴۰۵', '2026-11-25', 4, null, '2025-03-20']);
  // شروع خالی و تعریف خدمت و عضو
  await page.click('#nav2 a'); await page.click('[data-action=reset-empty]');
  assert.strictEqual((await data()).appointments.length, 0);
  await page.click('#nav a[href="#services"]');
  await page.click('[data-action=new-provider]'); await fill('name', 'دکتر تست'); await submit();
  await page.click('[data-action=new-service]'); await fill('name', 'ویزیت'); await fill('duration', '۳۰'); await fill('price', '۵۰۰۰۰۰'); await submit();
  // امروز، یا اگر جمعه است روز قبل (تا در همین هفته بماند)
  const day = await page.evaluate(() => jNum(weekday(todayIso()) === 6 ? addDays(todayIso(), -1) : todayIso()));
  // ثبت نوبت، جلوگیری از تداخل و تکرار مراجع
  const book = async (name, phone, time) => { await page.click('#add-top'); await fill('name', name); await fill('phone', phone); await fill('date', day); await page.selectOption('dialog [name=time]', time); await submit(); };
  await book('علی <b>رضایی</b>', '۰۹۱۲۰۰۰۰۰۰۰', '10:00'); assert.strictEqual(await open(), false);
  await book('مریم', '09130000000', '10:15'); assert.strictEqual(await open(), true, 'تداخل باید رد شود');
  await page.selectOption('dialog [name=time]', '10:30'); await submit(); assert.strictEqual(await open(), false);
  await book('مریم', '09130000000', '17:45'); assert.strictEqual(await open(), true, 'خارج از ساعت کاری');
  await page.click('dialog footer [data-close]');
  let d = await data(); assert.strictEqual(d.appointments.length, 2); assert.strictEqual(d.clients.length, 2);
  // ماندگاری، امن‌سازی و ویرایش
  await page.reload(); await page.click('#nav a[href="#calendar"]');
  assert.ok((await page.textContent('#results')).includes('علی <b>رضایی</b>'));
  await page.fill('[data-input=query]', 'مریم'); await page.waitForTimeout(250); assert.strictEqual(await page.locator('#results [data-action=edit-appt]').count(), 1);
  await page.click('#results [data-action=edit-appt]'); await page.selectOption('dialog [name=status]', 'done'); await submit();
  assert.strictEqual((await data()).appointments.filter((a) => a.status === 'done').length, 1);
  // حذف مراجع دارای نوبت مجاز نیست
  await page.click('#nav a[href="#clients"]'); await page.locator('[data-action=edit-client]').first().click(); await page.click('[data-delete]');
  assert.strictEqual((await data()).clients.length, 2); await page.click('dialog footer [data-close]');
  // خروجی و پشتیبان
  await page.click('#nav2 a');
  for (const a of ['backup', 'csv']) { const [dl] = await Promise.all([page.waitForEvent('download'), page.click(`[data-action=${a}]`)]); assert.ok(await dl.path()); }
  const backup = await data();
  await page.click('[data-action=reset-sample]');
  await page.setInputFiles('#file', { name: 'b.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(backup)) });
  await page.waitForFunction(() => store.data.appointments.length === 2);
  await page.setInputFiles('#file', { name: 'x.json', mimeType: 'application/json', buffer: Buffer.from('{"version":1}') });
  await page.waitForTimeout(200); assert.strictEqual((await data()).appointments.length, 2);

  // تصاویر و سرریز افقی در موبایل
  await page.click('[data-action=reset-sample]');
  for (const [w, h, tag] of [[1440, 950, 'desktop'], [390, 844, 'mobile']]) {
    await page.setViewportSize({ width: w, height: h });
    for (const v of ['dashboard', 'calendar', 'clients', 'services', 'reports', 'settings']) {
      await page.goto(url + '#' + v); await page.waitForTimeout(150);
      const over = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
      assert.ok(over <= 0, `${tag} ${v} سرریز ${over}px`);
      if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/${tag}-${v}.png` });
    }
    await page.click('#add-top'); if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/${tag}-form.png` }); await page.click('dialog [data-close]');
  }
  assert.deepStrictEqual(errors, []);
  console.log('همه‌ی تست‌ها موفق بودند');
  await browser.close();
})().catch((e) => { console.error(e); process.exit(1); });
