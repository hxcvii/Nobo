// لایه‌ی داده (نسخه‌ی ۲). تنها جایی که با localStorage کار می‌کند.
// برای اتصال به سرور (مثلاً Supabase) فقط load/save و عملیات همین فایل را عوض کنید.
const STORE_KEY = 'noobatyar.v1';
const STORE_LIMIT = 5000000; // سقف تقریبی نویسه‌ها در ذخیره‌سازی مرورگر
const STATUS = {
  pending: { label: 'در انتظار', tone: 'orange' },
  confirmed: { label: 'تأیید شده', tone: 'green' },
  done: { label: 'انجام شده', tone: 'blue' },
  canceled: { label: 'لغو شده', tone: 'gray' },
  noshow: { label: 'عدم حضور', tone: 'red' },
};
const isActive = (a) => a.status !== 'canceled' && a.status !== 'noshow';
const auth = { user: null };
const ROLES = { admin: { label: 'مدیر' }, secretary: { label: 'منشی' }, doctor: { label: 'پزشک یا کارشناس' } };
// دسترسی هر نقش؛ * یعنی همه
const PERMS = { admin: ['*'], secretary: ['appt', 'client', 'follow', 'queue'], doctor: ['appt'] };
const can = (perm) => { if (!auth.user) return true; const p = PERMS[auth.user.role] || []; return p.includes('*') || p.includes(perm); };

// قالب‌های صنفی: واژه‌ها و خدمات پیش‌فرض (نام، مدت، هزینه، بیعانه)
const TEMPLATES = {
  clinic: { label: 'کلینیک و مطب', client: 'مراجع', clients: 'مراجعان', provider: 'پزشک یا کارشناس', team: 'خدمات و پزشکان', name: 'کلینیک من',
    services: [['ویزیت', 30, 450000, 0], ['مشاوره‌ی تخصصی', 45, 600000, 100000], ['پیگیری درمان', 20, 250000, 0]] },
  salon: { label: 'سالن زیبایی', client: 'مشتری', clients: 'مشتریان', provider: 'آرایشگر یا مربی', team: 'خدمات و پرسنل', name: 'سالن من',
    services: [['کوتاهی مو', 45, 350000, 0], ['رنگ و مش', 120, 2200000, 500000], ['مانیکور', 40, 300000, 0]] },
  law: { label: 'دفتر وکالت و مشاوره', client: 'موکل', clients: 'موکلان', provider: 'وکیل یا مشاور', team: 'خدمات و وکلا', name: 'دفتر من',
    services: [['جلسه‌ی مشاوره', 45, 800000, 200000], ['بررسی پرونده', 60, 1500000, 500000]] },
  office: { label: 'اداره و سازمان (شهروندی)', client: 'شهروند', clients: 'شهروندان', provider: 'کارمند یا باجه', team: 'خدمات و باجه‌ها', name: 'اداره‌ی من',
    services: [['ثبت درخواست', 15, 0, 0], ['پیگیری پرونده', 10, 0, 0], ['تحویل مدارک', 10, 0, 0]] },
};
const T = () => TEMPLATES[store.data.settings.template] || TEMPLATES.clinic;
const DEFAULT_REMIND = 'سلام {name} عزیز\nیادآوری نوبت شما در {clinic}:\n{service} با {provider}\n{date} ساعت {time}{deposit}\nلطفاً با یک پیام، حضور یا لغو را اطلاع دهید.';
const DEFAULT_WINBACK = 'سلام {name} عزیز، مدتی است از شما خبری نداریم. برای رزرو نوبت بعدی در {clinic} می‌توانید از این لینک استفاده کنید:\n{link}';

function emptyData(template = 'clinic') {
  const t = TEMPLATES[template];
  return {
    version: 2,
    settings: { clinic: t.name, open: '09:00', close: '18:00', offDays: [6], step: 15, buffer: 0, template, fixedHolidays: true, holidays: [], remind: DEFAULT_REMIND, winback: DEFAULT_WINBACK, idleMin: 0 },
    branches: [{ id: 'b0', name: 'شعبه‌ی اصلی' }], providers: [], services: [], clients: [], appointments: [], waitlist: [], packages: [], queue: [], users: [], audit: [],
  };
}
const newProvider = (id, name) => ({ id, name, branchId: 'b0', hours: null, leaves: [], serviceIds: [] });
function sampleData() {
  const d = emptyData('clinic'); d.sample = true;
  d.settings.clinic = 'کلینیک سپیدار';
  d.providers = ['دکتر نادری', 'دکتر فرهمند', 'دکتر شریفی', 'کارشناس مریم'].map((name, i) => newProvider('p' + i, name));
  d.services = [['ویزیت پوست', 30, 450000, 0], ['مشاوره تخصصی', 45, 600000, 100000], ['پیگیری درمان', 20, 250000, 0], ['پاکسازی پوست', 60, 850000, 150000]]
    .map(([name, duration, price, deposit], i) => ({ id: 's' + i, name, duration, price, deposit }));
  d.clients = [['سارا محمدی', '09121234567'], ['الهام کریمی', '09351234567'], ['نازنین موسوی', '09191234567'], ['مینا رضایی', '09101234567'], ['آرزو احمدی', '09361234567']]
    .map(([name, phone], i) => ({ id: 'c' + i, name, phone, note: '', vip: i === 0, createdAt: addDays(todayIso(), -i * 4) }));
  const plan = [[0, '09:00', 0, 'confirmed'], [0, '10:30', 1, 'confirmed'], [0, '11:30', 2, 'pending'], [0, '14:30', 0, 'confirmed'], [0, '16:00', 1, 'pending'],
    [1, '10:00', 3, 'confirmed'], [2, '12:00', 0, 'pending'], [-1, '09:30', 1, 'done'], [-1, '11:00', 3, 'done'], [-2, '15:00', 2, 'noshow'], [-3, '13:00', 0, 'done'], [-9, '10:00', 1, 'canceled']];
  // فاصله‌ها بر حسب «روز کاری» است تا نوبت نمونه روی جمعه نیفتد
  const workday = (n) => {
    let day = todayIso(); const step = n < 0 ? -1 : 1;
    if (weekday(day) === 6) day = addDays(day, -1);
    for (let k = 0; k < Math.abs(n); k++) { do day = addDays(day, step); while (weekday(day) === 6); }
    return day;
  };
  d.appointments = plan.map(([off, time, p, status], i) => {
    const s = d.services[p];
    return { id: 'a' + i, clientId: 'c' + (i % 5), serviceId: s.id, providerId: 'p' + p, date: workday(off), time, duration: s.duration, price: s.price, deposit: 0, status, note: '', reminded: false };
  });
  d.waitlist = [{ id: 'w0', name: 'پروانه صالحی', phone: '09121112233', serviceId: 's0', providerId: '', note: 'ترجیحاً صبح', createdAt: todayIso(), status: 'waiting' }];
  return d;
}

// نسخه‌ی ۱ را به ۲ ارتقا می‌دهد و کمبودها را پر می‌کند
function migrate(d) {
  if (!d || typeof d !== 'object') return d;
  if (d.version === 1) d.version = 2;
  if (d.version !== 2 || !d.settings) return d;
  const base = emptyData();
  d.settings = { ...base.settings, ...d.settings };
  d.branches = d.branches || base.branches;
  ['waitlist', 'packages', 'queue', 'users', 'audit'].forEach((k) => { d[k] = d[k] || []; });
  (d.providers || []).forEach((p) => { p.branchId = p.branchId || d.branches[0].id; p.hours = p.hours || null; p.leaves = p.leaves || []; p.serviceIds = p.serviceIds || []; });
  (d.services || []).forEach((s) => { s.deposit = s.deposit || 0; });
  (d.appointments || []).forEach((a) => { a.deposit = a.deposit || 0; a.reminded = !!a.reminded; });
  (d.clients || []).forEach((c) => { c.vip = !!c.vip; });
  return d;
}
// ساختار فایل پشتیبان را پیش از جایگزینی داده بررسی می‌کند
function validData(d) {
  const text = (v) => typeof v === 'string';
  const safeId = (v) => text(v) && /^[\w-]+$/.test(v);
  const num = (v) => Number.isFinite(v);
  const time = (v) => text(v) && /^\d{2}:\d{2}$/.test(v);
  const day = (v) => text(v) && /^\d{4}-\d{2}-\d{2}$/.test(v);
  const arr = (k) => Array.isArray(d[k]) && d[k].every((x) => x && safeId(x.id));
  if (!d || d.version !== 2 || !d.settings || !['providers', 'services', 'clients', 'appointments', 'branches', 'waitlist', 'packages', 'queue', 'users', 'audit'].every(arr)) return false;
  const s = d.settings;
  return text(s.clinic) && time(s.open) && time(s.close) && Array.isArray(s.offDays) && s.offDays.every(Number.isInteger) && num(s.step) && s.step >= 5 && s.step <= 120 && num(s.buffer) && s.buffer >= 0
    && TEMPLATES[s.template] && Array.isArray(s.holidays) && s.holidays.every(day) && text(s.remind) && text(s.winback) && num(s.idleMin)
    && d.branches.every((x) => text(x.name))
    && d.providers.every((x) => text(x.name) && text(x.branchId) && Array.isArray(x.serviceIds) && x.serviceIds.every(safeId) && Array.isArray(x.leaves) && x.leaves.every((l) => day(l.from) && day(l.to))
      && (x.hours === null || (time(x.hours.open) && time(x.hours.close) && Array.isArray(x.hours.off) && x.hours.off.every(Number.isInteger))))
    && d.services.every((x) => text(x.name) && num(x.duration) && x.duration > 0 && num(x.price) && x.price >= 0 && num(x.deposit) && x.deposit >= 0)
    && d.clients.every((x) => text(x.name) && text(x.phone))
    && d.appointments.every((a) => day(a.date) && time(a.time) && num(a.duration) && a.duration > 0 && num(a.price) && a.price >= 0 && num(a.deposit) && a.deposit >= 0 && Object.prototype.hasOwnProperty.call(STATUS, a.status))
    && d.waitlist.every((w) => text(w.name) && text(w.phone) && text(w.status))
    && d.packages.every((p) => safeId(p.clientId) && safeId(p.serviceId) && num(p.total) && p.total > 0)
    && d.queue.every((q) => day(q.date) && num(q.no) && text(q.status))
    && d.users.every((u) => text(u.name) && ROLES[u.role] && text(u.hash) && text(u.salt))
    && d.audit.every((l) => num(l.ts) && text(l.text));
}

const NOUN = { appointments: 'نوبت', clients: 'مراجع', services: 'خدمت', providers: 'عضو تیم', branches: 'شعبه', packages: 'بسته', users: 'کاربر' };
const store = {
  data: null,
  persistent: true,
  recovered: false,
  _idx: null,
  // بارگذاری. اگر داده خراب باشد، نسخه‌ی خراب نگه داشته می‌شود و کاربر باخبر می‌شود.
  load() {
    let raw = null;
    try { raw = localStorage.getItem(STORE_KEY); } catch (e) { this.persistent = false; }
    if (raw) {
      try { const d = migrate(JSON.parse(raw)); if (validData(d)) { this.data = d; this.prune(); return; } } catch (e) { /* داده‌ی خراب */ }
      this.recovered = true;
      try { localStorage.setItem(STORE_KEY + '.broken', raw); } catch (e) { /* فضای ذخیره پر است */ }
    }
    this.data = sampleData();
    this.save();
  },
  // بازخوانی بی‌خطر پس از تغییر در زبانه‌ی دیگر؛ داده‌ی نامعتبر یا خالی جایگزین نمی‌شود
  reload(raw) {
    try { const d = migrate(JSON.parse(raw)); if (validData(d)) { this.data = d; this._idx = null; return true; } } catch (e) { /* نادیده */ }
    return false;
  },
  prune() { const cut = addDays(todayIso(), -7); this.data.queue = this.data.queue.filter((q) => q.date >= cut); },
  save() {
    this._idx = null;
    try { localStorage.setItem(STORE_KEY, JSON.stringify(this.data)); this.persistent = true; }
    catch (e) { this.persistent = false; }
  },
  // نسخه‌ی پشتیبان خودکار پیش از کارهای مخرب
  snapshot() { try { localStorage.setItem(STORE_KEY + '.prev', JSON.stringify(this.data)); } catch (e) { /* جا نیست */ } },
  prevData() { try { const d = migrate(JSON.parse(localStorage.getItem(STORE_KEY + '.prev'))); return validData(d) ? d : null; } catch (e) { return null; } },
  usage() { let n = 0; try { n = (localStorage.getItem(STORE_KEY) || '').length; } catch (e) { /* */ } return { chars: n, pct: Math.round(n / STORE_LIMIT * 100) }; },
  replace(d) { this.snapshot(); this.data = d; this.save(); },
  log(text) {
    const l = this.data.audit; l.push({ id: uid(), ts: Date.now(), user: auth.user ? auth.user.name : '—', text });
    if (l.length > 300) l.splice(0, l.length - 300);
  },
  label(coll, x) { return coll === 'appointments' ? `${nameOf('clients', x.clientId)} ${jNum(x.date)} ${fa(x.time)}` : (x.name || ''); },
  get(coll, id) { return this.data[coll].find((x) => x.id === id); },
  upsert(coll, item) {
    const old = item.id && this.get(coll, item.id); const wasStatus = old && old.status;
    if (!item.id) { item.id = uid(); this.data[coll].push(item); } else Object.assign(old, item);
    if (NOUN[coll]) this.log(`${old ? 'ویرایش' : 'ثبت'} ${NOUN[coll]} «${this.label(coll, item)}»${coll === 'appointments' && wasStatus && wasStatus !== item.status ? ` (وضعیت: ${STATUS[item.status].label})` : ''}`);
    this.save();
    return item;
  },
  remove(coll, id) {
    const old = this.get(coll, id);
    if (old && NOUN[coll]) this.log(`حذف ${NOUN[coll]} «${this.label(coll, old)}»`);
    this.data[coll] = this.data[coll].filter((x) => x.id !== id); this.save();
  },
  inUse(field, id) { return this.data.appointments.some((a) => a[field] === id); },

  // ---- دید کاربر: شعبه‌ی انتخابی و نقش پزشک ----
  visible(a) {
    const u = auth.user;
    if (u && u.role === 'doctor' && u.providerId && a.providerId !== u.providerId) return false;
    if (state.branch) { const p = this.get('providers', a.providerId); if (!p || p.branchId !== state.branch) return false; }
    return true;
  },
  appts() { return this.data.appointments.filter((a) => this.visible(a)); },
  provs() {
    let l = this.data.providers; const u = auth.user;
    if (state.branch) l = l.filter((p) => p.branchId === state.branch);
    if (u && u.role === 'doctor' && u.providerId) l = l.filter((p) => p.id === u.providerId);
    return l;
  },
  byDate(date) { return this.data.appointments.filter((a) => a.date === date && this.visible(a)).sort((a, b) => a.time.localeCompare(b.time)); },
  byClient(id) {
    if (!this._idx) { this._idx = new Map(); for (const a of this.data.appointments) { if (!this._idx.has(a.clientId)) this._idx.set(a.clientId, []); this._idx.get(a.clientId).push(a); } }
    return this._idx.get(id) || [];
  },

  // ---- ساعت کاری، تعطیلی و مرخصی ----
  dayOff(date) {
    const s = this.data.settings;
    if (s.holidays.includes(date)) return 'تعطیلی ثبت‌شده';
    if (s.fixedHolidays && isFixedHoliday(date)) return 'تعطیلی رسمی';
    if (s.offDays.includes(weekday(date))) return 'تعطیل';
    return '';
  },
  hoursFor(pid, date) {
    const s = this.data.settings; const wd = weekday(date);
    if (s.holidays.includes(date)) return { off: 'تعطیلی ثبت‌شده' };
    if (s.fixedHolidays && isFixedHoliday(date)) return { off: 'تعطیلی رسمی' };
    const p = this.get('providers', pid);
    const lv = p && p.leaves.find((l) => l.from <= date && date <= l.to);
    if (lv) return { off: 'مرخصی' + (lv.note ? ` (${lv.note})` : '') };
    const h = p && p.hours ? p.hours : { open: s.open, close: s.close, off: s.offDays };
    if (h.off.includes(wd)) return { off: p && p.hours ? 'روز غیرکاری این فرد' : 'روز تعطیل' };
    return { open: h.open, close: h.close };
  },
  // قوانین رزرو: روز و ساعت کاری، مرخصی، توانایی خدمت، فاصله‌ی استراحت و تداخل ارائه‌دهنده و مراجع
  checkBooking(a, list) {
    if (!isActive(a) || a.status === 'done') return null;
    // تغییر وضعیت یا یادداشت نوبتی که زمانش عوض نشده، دوباره بررسی نمی‌شود
    const old = a.id && this.get('appointments', a.id);
    if (old && isActive(old) && ['date', 'time', 'providerId', 'clientId', 'duration', 'serviceId'].every((k) => old[k] === a[k])) return null;
    const h = this.hoursFor(a.providerId, a.date);
    if (h.off) return `نوبت‌گیری در این روز ممکن نیست: ${h.off}.`;
    const p = this.get('providers', a.providerId);
    if (p && p.serviceIds.length && a.serviceId && !p.serviceIds.includes(a.serviceId)) return 'این فرد این خدمت را انجام نمی‌دهد.';
    const start = toMin(a.time); const end = start + a.duration; const buf = this.data.settings.buffer || 0;
    if (start < toMin(h.open) || end > toMin(h.close)) return `زمان نوبت باید بین ${fa(h.open)} و ${fa(h.close)} باشد.`;
    const clash = (list || this.data.appointments).find((x) => x.id !== a.id && x.date === a.date && isActive(x)
      && ((x.providerId === a.providerId && start < toMin(x.time) + x.duration + buf && toMin(x.time) < end + buf)
        || (a.clientId && x.clientId === a.clientId && start < toMin(x.time) + x.duration && toMin(x.time) < end)));
    if (!clash) return null;
    const who = clash.providerId === a.providerId ? 'این ارائه‌دهنده' : `این ${T().client}`;
    return `${who} از ${fa(clash.time)} تا ${fa(fromMin(toMin(clash.time) + clash.duration))} نوبت دارد${buf && clash.providerId === a.providerId ? ` (با ${fa(buf)} دقیقه استراحت)` : ''}.`;
  },
  // ساعت‌های خالی یک روز. هر ساعت یک بار می‌آید و کم‌کارترین ارائه‌دهنده برایش انتخاب می‌شود.
  slotsOn(date, serviceId, providerId, branch) {
    const svc = this.get('services', serviceId); if (!svc) return [];
    const s = this.data.settings; const list = this.data.appointments.filter((x) => x.date === date && isActive(x));
    const now = new Date(); const nowMin = now.getHours() * 60 + now.getMinutes(); const isToday = date === todayIso();
    const load = (p) => list.filter((x) => x.providerId === p.id).length;
    const provs = this.data.providers.filter((p) => (!providerId || p.id === providerId) && (!p.serviceIds.length || p.serviceIds.includes(serviceId)) && (!branch || p.branchId === branch)).sort((a, b) => load(a) - load(b));
    const byTime = new Map();
    for (const p of provs) {
      const h = this.hoursFor(p.id, date); if (h.off) continue;
      for (let t = toMin(h.open); t + svc.duration <= toMin(h.close); t += s.step) {
        const time = fromMin(t); if ((isToday && t <= nowMin) || byTime.has(time)) continue;
        if (!this.checkBooking({ providerId: p.id, serviceId, date, time, duration: svc.duration, status: 'confirmed' }, list)) byTime.set(time, { date, time, providerId: p.id });
      }
    }
    return [...byTime.values()].sort((a, b) => a.time.localeCompare(b.time));
  },
  freeSlots({ serviceId, providerId, from, days = 21, limit = 1, branch }) {
    const out = [];
    for (let i = 0; i < days && out.length < limit; i++) out.push(...this.slotsOn(addDays(from || todayIso(), i), serviceId, providerId, branch).slice(0, limit - out.length));
    return out;
  },

  // ---- مراجع: ریسک، ریزش، بسته ----
  risk(cid) {
    const l = this.byClient(cid); const ns = l.filter((a) => a.status === 'noshow').length; const tot = l.filter((a) => a.status === 'done' || a.status === 'noshow').length;
    return { ns, tot, pct: tot ? Math.round(ns / tot * 100) : 0, high: ns >= 2 && ns / tot >= 0.3 };
  },
  churn(days = 60) {
    const today = todayIso(); const cut = addDays(today, -days);
    return this.data.clients.map((c) => {
      const l = this.byClient(c.id); const last = l.filter((a) => a.status === 'done').map((a) => a.date).sort().pop();
      return { c, last, future: l.some((a) => isActive(a) && a.status !== 'done' && a.date >= today) };
    }).filter((x) => x.last && x.last < cut && !x.future).sort((a, b) => a.last.localeCompare(b.last));
  },
  pkgDone(p) { return this.data.appointments.filter((a) => a.packageId === p.id && a.status === 'done').length; },
  pkgFree(p, exceptId) { return p.total - this.data.appointments.filter((a) => a.packageId === p.id && isActive(a) && a.id !== exceptId).length; },

  // ---- صف حضوری ----
  todayQueue() { return this.data.queue.filter((q) => q.date === todayIso()); },
  ticket(name, serviceId) {
    const no = this.todayQueue().reduce((m, q) => Math.max(m, q.no), 0) + 1;
    const q = { id: uid(), date: todayIso(), no, name: name || '', serviceId: serviceId || '', status: 'waiting', at: Date.now() };
    this.data.queue.push(q); this.save(); return q;
  },
  callNext() {
    const l = this.todayQueue(); l.filter((q) => q.status === 'called').forEach((q) => { q.status = 'done'; });
    const n = l.filter((q) => q.status === 'waiting').sort((a, b) => a.no - b.no)[0];
    if (n) { n.status = 'called'; n.calledAt = Date.now(); }
    this.save(); return n;
  },
  // ---- کاربران و قفل ----
  addUser({ name, role, pin, providerId }) {
    const salt = uid(); return this.upsert('users', { id: null, name, role, providerId: providerId || '', salt, hash: hashPin(salt + pin, 1) + hashPin(pin + salt, 2) });
  },
  verify(u, pin) { return u.hash === hashPin(u.salt + pin, 1) + hashPin(pin + u.salt, 2); },
};
