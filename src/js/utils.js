// ابزارهای عمومی: ارقام فارسی، تاریخ شمسی، زمان و امن‌سازی HTML
const fa = (v) => String(v).replace(/[0-9]/g, (d) => '۰۱۲۳۴۵۶۷۸۹'[d]);
const en = (v) => String(v).replace(/[۰-۹]/g, (d) => '۰۱۲۳۴۵۶۷۸۹'.indexOf(d)).replace(/[٠-٩]/g, (d) => '٠١٢٣٤٥٦٧٨٩'.indexOf(d));
// جست‌وجو: یکسان‌سازی «ی/ک» عربی، نیم‌فاصله و ارقام
const norm = (v) => en(v || '').replace(/ي/g, 'ی').replace(/ك/g, 'ک').replace(/[‌\s]+/g, '').toLowerCase();
const esc = (v) => String(v == null ? '' : v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const money = (n) => fa(Number(n || 0).toLocaleString('en-US').replace(/,/g, '٬'));
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const icon = (n, size = 18) => ICONS[n].replace('height="24" width="24"', `height="${size}" width="${size}"`);

const MONTHS = ['فروردین', 'اردیبهشت', 'خرداد', 'تیر', 'مرداد', 'شهریور', 'مهر', 'آبان', 'آذر', 'دی', 'بهمن', 'اسفند'];
// ترتیب هفته‌ی ایرانی: شنبه = 0
const WEEKDAYS = ['شنبه', 'یکشنبه', 'دوشنبه', 'سه‌شنبه', 'چهارشنبه', 'پنجشنبه', 'جمعه'];

function toJalali(gy, gm, gd) {
  const g = [0, 31, 59, 90, 120, 151, 181, 212, 243, 273, 304, 334];
  const gy2 = gm > 2 ? gy + 1 : gy;
  let days = 355666 + 365 * gy + Math.floor((gy2 + 3) / 4) - Math.floor((gy2 + 99) / 100) + Math.floor((gy2 + 399) / 400) + gd + g[gm - 1];
  let jy = -1595 + 33 * Math.floor(days / 12053); days %= 12053;
  jy += 4 * Math.floor(days / 1461); days %= 1461;
  if (days > 365) { jy += Math.floor((days - 1) / 365); days = (days - 1) % 365; }
  const jm = days < 186 ? 1 + Math.floor(days / 31) : 7 + Math.floor((days - 186) / 30);
  const jd = 1 + (days < 186 ? days % 31 : (days - 186) % 30);
  return [jy, jm, jd];
}
// تاریخ‌ها به صورت میلادی "YYYY-MM-DD" ذخیره و شمسی نمایش داده می‌شوند
const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const fromIso = (s) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d, 12); };
const addDays = (s, n) => { const d = fromIso(s); d.setDate(d.getDate() + n); return iso(d); };
const todayIso = () => iso(new Date());
const jparts = (s) => { const d = fromIso(s); return toJalali(d.getFullYear(), d.getMonth() + 1, d.getDate()); };
const weekday = (s) => (fromIso(s).getDay() + 1) % 7;
const weekStart = (s) => addDays(s, -weekday(s));
const jShort = (s) => { const [, m, d] = jparts(s); return `${fa(d)} ${MONTHS[m - 1]}`; };
const jFull = (s) => `${jShort(s)} ${fa(jparts(s)[0])}`;
const jNum = (s) => { const [y, m, d] = jparts(s); return fa(`${y}/${String(m).padStart(2, '0')}/${String(d).padStart(2, '0')}`); };
// تبدیل "۱۴۰۵/۰۹/۰۴" به تاریخ میلادی؛ تاریخ نامعتبر => null
function parseJalali(text) {
  const m = en(text).trim().match(/^(\d{4})[\/-](\d{1,2})[\/-](\d{1,2})$/);
  if (!m) return null;
  const [jy, jm, jd] = m.slice(1).map(Number);
  let s = iso(new Date(jy + 621, 2, 15, 12));
  for (let i = 0; i < 400; i++, s = addDays(s, 1)) {
    const [y, mm, d] = jparts(s);
    if (y === jy && mm === jm && d === jd) return s;
  }
  return null;
}
const toMin = (t) => { const [h, m] = en(t).split(':').map(Number); return h * 60 + m; };
const fromMin = (n) => `${String(Math.floor(n / 60)).padStart(2, '0')}:${String(n % 60).padStart(2, '0')}`;

// شماره‌ی تماس: فاصله، خط تیره، +۹۸ و ۰۰۹۸ را به شکل ۰۹۱۲… تبدیل می‌کند
const normPhone = (p) => {
  let s = en(p || '').replace(/[\s\-().‌]/g, '');
  if (/^(\+|00)98/.test(s)) s = '0' + s.replace(/^(\+|00)98/, '');
  else if (/^9\d{9}$/.test(s)) s = '0' + s;
  return s;
};
const waPhone = (p) => '98' + String(p).replace(/^0/, '');
// تعطیلات رسمی با تاریخ ثابت شمسی (ماه-روز). مناسبت‌های قمری را باید دستی افزود.
const FIXED_HOLIDAYS = ['1-1', '1-2', '1-3', '1-4', '1-12', '1-13', '3-14', '3-15', '11-22', '12-29'];
const isFixedHoliday = (s) => { const [, m, d] = jparts(s); return FIXED_HOLIDAYS.includes(m + '-' + d); };
// هش ساده برای قفل صفحه (جلوگیری از دید اتفاقی؛ امنیت واقعی نیازمند سرور است)
const hashPin = (str, seed = 7) => {
  let h1 = 0xdeadbeef ^ seed, h2 = 0x41c6ce57 ^ seed;
  for (let i = 0; i < str.length; i++) { const ch = str.charCodeAt(i); h1 = Math.imul(h1 ^ ch, 2654435761); h2 = Math.imul(h2 ^ ch, 1597334677); }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(36);
};
const bookingUrl = () => location.href.split('#')[0] + '#book';
const fill = (tpl, vars) => tpl.replace(/\{(\w+)\}/g, (m, k) => (k in vars ? vars[k] : m));
