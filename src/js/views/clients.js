VIEWS.clients = {
  perm: 'client',
  get nav() { return T().clients; }, get short() { return T().clients; }, icon: 'users', get title() { return T().clients; },
  sub: () => `${fa(store.data.clients.length)} ${T().client} ثبت‌شده`,
  render() {
    const risky = store.data.clients.filter((c) => store.risk(c.id).high).length;
    return `<section class="card"><div class="toolbar"><input class="search" data-input="clientQuery" value="${esc(state.clientQuery)}" placeholder="جست‌وجوی نام یا شماره تماس…" aria-label="جست‌وجو">${btn(`افزودن ${T().client}`, 'new-client', 'primary', 'userplus')}</div>
      ${risky ? `<p class="note-box bad">${fa(risky)} ${T().client} سابقه‌ی عدم حضور بالا دارند (نشان قرمز). برای آن‌ها بیعانه یا تأیید تلفنی پیشنهاد می‌شود.</p>` : ''}<div id="results">${this.results()}</div></section>`;
  },
  results() {
    const q = norm(state.clientQuery); const LIMIT = 200;
    const list = store.data.clients.filter((c) => norm(c.name + ' ' + c.phone).includes(q));
    if (!list.length) return empty(`${T().client}ی پیدا نشد.`);
    const rows = list.slice(0, LIMIT).map((c) => {
      const mine = store.byClient(c.id); const r = store.risk(c.id);
      const last = mine.filter((a) => a.status === 'done').map((a) => a.date).sort().pop();
      return `<tr><td><button class="link" data-action="edit-client" data-id="${c.id}">${avatar(c.name)}<b>${esc(c.name)}</b>${c.vip ? tag('ویژه', 'gold') : ''}${r.high ? tag('ریسک عدم حضور', 'red') : ''}</button></td><td>${c.phone ? `<a href="tel:${esc(c.phone)}">${esc(fa(c.phone))}</a>` : '—'}</td><td>${last ? jFull(last) : '—'}</td><td>${fa(mine.length)}</td></tr>`;
    }).join('');
    return `<div class="scroll"><table><thead><tr><th>نام و نام خانوادگی</th><th>شماره تماس</th><th>آخرین مراجعه</th><th>تعداد نوبت</th></tr></thead><tbody>${rows}</tbody></table></div>${list.length > LIMIT ? `<p class="center">${fa(list.length - LIMIT)} مورد دیگر هم هست؛ برای یافتن، جست‌وجو کنید.</p>` : ''}`;
  },
};
