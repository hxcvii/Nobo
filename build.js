// ساخت خروجی بدون هیچ وابستگی:  node build.js
const fs = require('fs');
const path = require('path');
const at = (...p) => path.join(__dirname, ...p);
const read = (p) => fs.readFileSync(at(p), 'utf8');
// ترتیب فایل‌ها مهم است
const JS = ['utils', 'icons', 'qr', 'store', 'ui', 'forms', 'views/dashboard', 'views/calendar', 'views/clients', 'views/services', 'views/reports', 'views/follow', 'views/queue', 'views/book', 'views/settings', 'app'];
const weights = { Regular: 400, Medium: 500, SemiBold: 600, Bold: 700, Black: 900 };
const fonts = Object.entries(weights).map(([n, w]) => `@font-face{font-family:Ravi;font-weight:${w};font-display:swap;src:url(data:font/ttf;base64,${fs.readFileSync(at('assets/fonts', `Ravi-${n}.ttf`)).toString('base64')}) format('truetype')}`).join('\n');
const css = fonts + '\n' + read('src/styles.css');
const js = "'use strict';\n" + JS.map((n) => read(`src/js/${n}.js`)).join('\n');
const html = read('src/index.html').replace('/*CSS*/', () => css).replace('/*JS*/', () => js);

fs.mkdirSync(at('dist/web'), { recursive: true });
// ۱) تک‌فایل برای باز کردن مستقیم در مرورگر
fs.writeFileSync(at('dist/noobatyar.html'), html.replace('<!--PWA-->', ''));
// ۲) نسخه‌ی قابل میزبانی و نصب (PWA)
const pwa = '<link rel="manifest" href="manifest.webmanifest"><link rel="apple-touch-icon" href="icon-192.png">';
const page = html.replace('<!--PWA-->', pwa);
fs.writeFileSync(at('dist/web/index.html'), page);
for (const f of fs.readdirSync(at('public'))) fs.copyFileSync(at('public', f), at('dist/web', f));
const hash = require('crypto').createHash('sha1').update(page).digest('hex').slice(0, 10);
fs.writeFileSync(at('dist/web/sw.js'), read('public/sw.js').replace('__VERSION__', hash));
console.log('ساخته شد: dist/noobatyar.html و dist/web/');
