import { doc, esc, icon, brand, globeIcon } from './layout.js';
import { num } from '../format.js';

const DEMOS = [
  ['demo.admin', 'admin@mat3amy.app', 'admin1234', 'demo.admin.what'],
  ['demo.staff', 'staff@mat3amy.app', 'staff1234', 'demo.staff.what'],
  ['demo.customer', 'customer@mat3amy.app', 'customer1234', 'demo.customer.what'],
];

export function loginPage({ t, lang, dir, kpis, error = '', email = '', path = '/login' }) {
  const langHref = `${path}?lang=${t.other}`;
  const body = `<div class="auth-wrap">
  <aside class="auth-side">
    <a class="brand brand-light" href="/">${brand()}</a>
    <h2>${esc(t('login.side.h1')).replace(/\n/g, '<br />')}</h2>
    <p>${esc(t('login.side.p'))}</p>
    <div class="stats">
      <div><b>${num(kpis.orders)}</b><span>${esc(t('login.side.stat.orders'))}</span></div>
      <div><b>${num(kpis.sales)}</b><span>${esc(t('login.side.stat.sales'))}</span></div>
      <div><b>${num(kpis.avg)}</b><span>${esc(t('login.side.stat.avg'))}</span></div>
    </div>
    <ul class="auth-list">
      <li>${icon('check', 16)} ${esc(t('login.side.list1'))}</li>
      <li>${icon('check', 16)} ${esc(t('login.side.list2'))}</li>
      <li>${icon('check', 16)} ${esc(t('login.side.list3'))}</li>
    </ul>
  </aside>
  <main class="auth-main">
    <div class="auth-card">
      <div class="auth-lang"><a class="lang-pill" href="${esc(langHref)}">${globeIcon()}<span>${esc(t('lang.switch'))}</span></a></div>
      <h1>${esc(t('login.title'))}</h1>
      <p class="sub">${esc(t('login.sub'))}</p>
      ${error ? `<div class="alert alert-error">${esc(error)}</div>` : ''}
      <form method="post" action="/login">
        <div class="field">
          <label for="email">${esc(t('login.email'))}</label>
          <input id="email" name="email" type="email" dir="ltr" value="${esc(email)}" placeholder="admin@mat3amy.app" required />
        </div>
        <div class="field">
          <label for="password">${esc(t('login.password'))}</label>
          <input id="password" name="password" type="password" dir="ltr" placeholder="••••••••" required />
        </div>
        <button class="btn btn-primary btn-block" type="submit">${esc(t('login.enter'))}</button>
      </form>
      <div class="demo-accounts">
        <h4>${esc(t('login.demo.title'))}</h4>
        ${DEMOS.map(
          ([roleKey, mail, pass, whatKey], i) => `<a class="demo-btn" href="/login/demo/${['admin', 'staff', 'customer'][i]}">
          <span><b>${esc(t(roleKey))}</b> <small>${esc(mail)} · ${esc(pass)}</small></span>
          <span class="demo-what">${esc(t(whatKey))}</span>
        </a>`
        ).join('\n        ')}
      </div>
      <p class="auth-note">${esc(t('login.note'))}</p>
    </div>
  </main>
</div>`;
  return doc({
    lang,
    dir,
    title: `${t('meta.login.title')} · Mat3amy OS`,
    description: t('meta.login.desc'),
    body,
  });
}
