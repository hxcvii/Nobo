VIEWS.services = {
  perm: 'setup',
  get nav() { return T().team; }, short: 'خدمات', icon: 'team', get title() { return T().team; },
  sub: () => 'خدمات فعال، اعضای تیم و شعبه‌ها',
  render() {
    const { providers, services, branches } = store.data;
    const hrs = (p) => (p.hours ? `${fa(p.hours.open)} تا ${fa(p.hours.close)}` : 'ساعت عمومی');
    const onLeave = (p) => p.leaves.some((l) => l.from <= todayIso() && todayIso() <= l.to);
    return `<section class="card">${head('اعضای تیم', 'روی هر نفر بزنید تا شعبه، خدمات، ساعت ویژه و مرخصی را تنظیم کنید', btn('افزودن عضو', 'new-provider', '', 'plus'))}
      <div class="people">${providers.map((p) => `<button class="person" data-action="edit-provider" data-id="${p.id}">${avatar(p.name.replace(/^(دکتر|کارشناس)\s+/, ''))}<b>${esc(p.name)}</b><small>${fa(store.data.appointments.filter((a) => a.providerId === p.id).length)} نوبت · ${hrs(p)}</small>${branches.length > 1 ? `<small>${esc(nameOf('branches', p.branchId))}</small>` : ''}${onLeave(p) ? tag('در مرخصی', 'orange') : ''}</button>`).join('') || empty('عضوی ثبت نشده است.')}</div></section>
    <section class="card">${head('خدمات', 'برای ویرایش روی نام خدمت بزنید', btn('افزودن خدمت', 'new-service', 'primary', 'plus'))}
      ${services.length ? `<div class="scroll"><table><thead><tr><th>نام خدمت</th><th>مدت</th><th>هزینه</th><th>بیعانه</th></tr></thead><tbody>${services.map((s) => `<tr><td><button class="link" data-action="edit-service" data-id="${s.id}"><b>${esc(s.name)}</b></button></td><td>${fa(s.duration)} دقیقه</td><td>${s.price ? money(s.price) + ' تومان' : 'رایگان'}</td><td>${s.deposit ? money(s.deposit) + ' تومان' : '—'}</td></tr>`).join('')}</tbody></table></div>` : empty('خدمتی ثبت نشده است.')}</section>
    <section class="card">${head('شعبه‌ها', 'برای چندشعبه‌ای؛ با انتخاب شعبه در بالای صفحه، همه‌چیز فقط همان شعبه را نشان می‌دهد', btn('افزودن شعبه', 'new-branch', '', 'plus'))}
      <div class="people">${branches.map((b) => `<button class="person" data-action="edit-branch" data-id="${b.id}"><b>${esc(b.name)}</b><small>${fa(providers.filter((p) => p.branchId === b.id).length)} عضو</small></button>`).join('')}</div></section>`;
  },
};
