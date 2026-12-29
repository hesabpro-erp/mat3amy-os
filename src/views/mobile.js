import { doc, esc, icon, brand, langSwitch } from './layout.js';
import { money, num, arTime, minutesAgo, time } from '../format.js';
import { toCode, toPayment } from '../status.js';
import { pick } from '../i18n.js';
import { setting } from '../db.js';
function shell({ subtitle, body, tabs, footer = '', home }) {
  return doc({
    title: `${subtitle} · Mat3amy OS`,
    description: subtitle,
    body: `<div class="mobile-stage">
  <div class="device">
    <div class="device-screen">
      <header class="m-head">
        <div class="m-brand">${brand()}</div>
        <div class="m-sub">${esc(subtitle)}</div>
      </header>
      <div class="m-body">${body}</div>
      <nav class="m-tabs">
        ${tabs
          .map((tab) => `<a href="${tab.href}" class="${tab.on ? 'on' : ''}" title="${esc(tab.label)}">${icon(tab.icon, 22)}</a>`)
          .join('')}
      </nav>
    </div>
  </div>
  ${footer}
</div>`,
  });
}

function tabsFor(home, active) {
  return [
    { href: home, icon: 'home', label: t('mob.overview'), on: active === 'home' },
    { href: home, icon: 'receipt', label: t('mob.my.orders'), on: active === 'list' },
    { href: home, icon: 'bell', label: t('mob.alerts'), on: false },
    { href: home, icon: 'user', label: t('mob.account'), on: active === 'account' },
  ];
}

function logoutFooter(user) {
  return `<p class="m-note">${esc(pick(t.lang, user, 'name'))} · ${esc(pick(t.lang, user, 'job_title'))} · <a href="/logout">${t('mob.sign.out')}</a></p>`;
}

// ------------------------------------------------------------- courier app
export function courierAppPage({ t, path, user, portal, act = '', flash = '', error = '' }) {
  const { courier, current, items, done, stats } = portal;
  const note = flash
    ? `<div class="alert alert-ok">${esc(flash)}</div>`
    : error
      ? `<div class="alert alert-error">${esc(error)}</div>`
      : '';

  let body = '';
  if (act === 'map') {
    body = `${note}
      <div class="m-map">
        <div class="map-grid" aria-hidden="true">
          <span class="map-road r1"></span><span class="map-road r2"></span><span class="map-road r3"></span>
          <span class="map-pin">${icon('pin', 26)}</span>
          <span class="map-you">${icon('bike', 20)}</span>
        </div>
        <div class="map-caption">${esc(current ? pick(t.lang, current, 'address') : t('mob.no.current.order'))}</div>
      </div>
      <div class="m-row"><span>${t('mob.distance')}</span><b>3.4 ${t('mob.km')}</b></div>
      <div class="m-row"><span>${t('mob.eta')}</span><b>12 ${t('mob.min')}</b></div>
      <a class="m-btn" href="/m/courier">${t('mob.back.to.the.order')}</a>`;
  } else if (act === 'done') {
    body = `${note}
      <div class="m-list-title">${t('mob.today.s.deliveries')} · ${num(stats.runs)} ${t('mob.orders')} · ${money(stats.collected, t.lang)}</div>
      ${done
        .map(
          (o) => `<div class="m-row"><span>#${esc(o.code)} · ${esc(time(o.delivered_at || o.created_at, t.lang))}</span><b>${money(o.total, t.lang)}</b></div>`
        )
        .join('')}
      ${done.length ? '' : `<div class="m-row plain">${esc(t('mob.no.deliveries.yet'))}</div>`}
      <a class="m-btn m-btn-ghost" href="/m/courier">${t('mob.back')}</a>`;
  } else {
    body = `${note}
      <div class="m-kpi-row">
        <div class="m-kpi"><span>${t('mob.today.s.deliveries')}</span><b>${num(stats.runs)}</b></div>
        <div class="m-kpi"><span>${t('mob.collected')}</span><b>${money(stats.collected, t.lang)}</b></div>
      </div>
      ${
        current
          ? `<div class="m-row"><span>${t('mob.orders')}</span><b>${esc(current.code)}</b></div>
      <div class="m-row"><span>${esc(pick(t.lang, current, 'address'))}</span><span>${icon('pin', 16)}</span></div>
      <div class="m-row"><span>${t('mob.collected')}</span><b>${money(current.total, t.lang)}</b></div>
      <div class="m-row"><span>${esc(t('ch.' + toChannel(current.channel)))} · ${esc(t('pay.' + toPayment(current.payment)))}</span><span class="badge-soft">${esc(t('st.' + toCode(current.status)))}</span></div>
      <a class="m-row m-row-link" href="/m/courier/map"><span>${t('mob.open.the.map')}</span>${icon('arrow', 16)}</a>
      <div class="m-items">
        ${items.map((i) => `<div class="m-item"><span>${esc(pick(t.lang, i, 'name'))}</span><b>×${i.qty}</b></div>`).join('')}
      </div>
      <form method="post" action="/m/courier/deliver">
        <input type="hidden" name="id" value="${current.id}" />
        <button class="m-btn" type="submit">${t('mob.delivered')}</button>
      </form>`
          : `<div class="m-row plain"><b>${t('mob.you.have.no.order.right.now')}</b><small>${t('mob.as.soon.as.the.restaurant.assigns.you.one.it.shows.h')}.</small></div>
      <a class="m-btn m-btn-ghost" href="/m/courier/done">${t('mob.my.deliveries')}</a>`
      }
      <div class="m-note-line">${esc(pick(t.lang, courier, 'zone'))} · ${esc(pick(t.lang, courier, 'vehicle'))} · ★ ${courier.rating}</div>`;
  }

  return shell({
    subtitle: t('mob.courier'),
    body,
    tabs: tabsFor('/m/courier', act === 'done' ? 'list' : act === 'map' ? 'home' : 'home'),
    footer: logoutFooter(user),
  });
}

// ------------------------------------------------------------ customer app
export function customerAppPage({ t, path, user, portal, act = '', flash = '', error = '', categories = [] }) {
  const { customer, active, activeItems, last, lastItems, cart, cartTotal } = portal;
  const note = flash
    ? `<div class="alert alert-ok">${esc(flash)}</div>`
    : error
      ? `<div class="alert alert-error">${esc(error)}</div>`
      : '';

  let body = '';
  if (act === 'cart') {
    body = `${note}
      <div class="m-list-title">${t('mob.your.cart')}</div>
      ${cart
        .map(
          (c) => `<div class="m-row"><span>${esc(pick(t.lang, c, 'name'))} ×${c.qty}</span><b>${money(c.price * c.qty, t.lang)}</b></div>`
        )
        .join('')}
      ${cart.length ? '' : `<div class="m-row plain">${esc(t('mob.cart.empty'))}</div>`}
      <div class="m-total"><span>${t('mob.total')}</span><b>${money(cartTotal + (cart.length ? 15 : 0), t.lang)}</b></div>
      <form method="post" action="/m/customer/checkout">
        <button class="m-btn" type="submit">${esc(cart.length ? t('mob.place.order') : t('mob.pick.from.the.menu'))}</button>
      </form>
      <a class="m-btn m-btn-ghost" href="/m/customer/menu">${t('mob.add.more.items')}</a>`;
  } else if (act === 'menu') {
    body = `${note}
      <div class="m-list-title">${t('mob.menu')}</div>
      ${categories
        .map(
          (c) => `<div class="m-cat-title">${icon('menu', 14)} ${esc(pick(t.lang, c, 'name'))}</div>
        ${c.items
          .slice(0, 3)
          .map(
            (i) => `<form method="post" action="/m/customer/cart/add" class="m-row m-row-form">
          <input type="hidden" name="item_id" value="${i.id}" />
          <span>${esc(pick(t.lang, i, 'name'))} <b>${money(i.price, t.lang)}</b></span>
          <button class="m-plus" type="submit" title="${t('mob.add')}">+</button>
        </form>`
          )
          .join('')}`
        )
        .join('')}
      <a class="m-btn" href="/m/customer/cart">${t('mob.cart')}${cart.reduce((a, c) => a + c.qty, 0)})</a>`;
  } else if (act === 'track') {
    body = `${note}
      <div class="m-list-title">${t('mob.track.the.order')}</div>
      ${
        active
          ? `<div class="m-track">
        <div class="m-track-step done"><span>${icon('check', 16)}</span> ${t('mob.order.received')}</div>
        <div class="m-track-step done"><span>${icon('check', 16)}</span> ${t('mob.in.the.kitchen')}</div>
        <div class="m-track-step ${toCode(active.status) === 'ready' ? 'done' : ''}"><span>${icon('bike', 16)}</span> ${t('mob.with.the.courier')}</div>
        <div class="m-track-step"><span>${icon('home', 16)}</span> ${t('mob.delivered.2')}</div>
      </div>
      <div class="m-row"><span>${t('mob.orders')} #${esc(active.code)}</span><b>${money(active.total, t.lang)}</b></div>
      <div class="m-row"><span>${t('mob.status')}</span><span class="badge-soft">${esc(active.status)}</span></div>`
          : `<div class="m-row plain">${esc(t('mob.no.order.in.progress'))}</div>`
      }
      <a class="m-btn m-btn-ghost" href="/m/customer">${t('mob.back')}</a>`;
  } else {
    body = `${note}
      ${
        active && activeItems.length
          ? `<form method="post" action="/m/customer/cart/add" class="m-row m-row-form">
        <input type="hidden" name="item_id" value="${activeItems[0].menu_item_id}" />
        <span>${esc(activeItems[0].name)} <b>${money(activeItems[0].price, t.lang)}</b></span>
        <button class="m-plus" type="submit" title="${t('mob.add')}">+</button>
      </form>`
          : `<div class="m-row"><span>${esc(t('mob.order.from.the.menu'))}</span><b>—</b></div>`
      }
      ${
        last && lastItems.length
          ? `<div class="m-row"><span>${esc(lastItems[0].name)}</span><b>${money(lastItems[0].price, t.lang)}</b></div>`
          : ''
      }
      <a class="m-row m-row-link" href="/m/customer/track"><span>${t('mob.track.the.order')}</span>${icon('arrow', 16)}</a>
      <div class="m-row"><span>${t('mob.loyalty.points')}</span><b>${num(customer.loyalty_points)}</b></div>
      <div class="m-points"><div class="m-points-bar"><i style="width:${Math.min(100, Math.round((customer.loyalty_points / 500) * 100))}%"></i></div><small>${num(Math.max(0, 500 - customer.loyalty_points))} ${t('mob.points.to.a.free.order')}</small></div>
      <a class="m-btn" href="/m/customer/cart">${t('mob.add.to.cart')}</a>
      <div class="m-note-line">${esc(pick(t.lang, customer, 'address'))} · ${num(customer.orders_count)} ${t('mob.orders')}</div>`;
  }

  return shell({
    subtitle: t('mob.customer'),
    body,
    tabs: tabsFor('/m/customer', act === 'cart' ? 'list' : 'home'),
    footer: logoutFooter(user),
  });
}

// ------------------------------------------------------- public digital menu
export function publicMenuPage({ t, path, table, categories, loggedIn }) {
  const items = categories.flatMap((c) => c.items);
  const body = `<div class="pub-menu">
  <header class="pub-head">
    <div class="pub-brand">${brand()}</div>
    <div class="pub-meta">
      ${table ? `<span class="chip orange">${t('mob.table')} ${esc(table)}</span>` : `<span class="chip grey">${esc(t('mob.digital.menu'))}</span>`}
      ${langSwitch(t, path || '/m/menu')}
      <a class="btn btn-sm ${loggedIn ? 'btn-outline' : 'btn-primary'}" href="${loggedIn ? '/app' : '/login'}">${esc(loggedIn ? t('mob.console') : t('mob.order.now'))}</a>
    </div>
  </header>
  <div class="pub-hero">
    <h1>${t('mob.the.mat3amy.restaurant.menu')}</h1>
    <p>${items.length} ${t('mob.items.in')} ${categories.length} ${t('mob.categories')} · ${t('mob.prices.in.egyptian.pounds')} · ${t('mob.delivery.15.egp')}</p>
  </div>
  <main class="pub-body">
    ${categories
      .map(
        (c) => `<section class="pub-cat">
      <h2>${icon('menu', 16)} ${esc(pick(t.lang, c, 'name'))}</h2>
      ${c.items
        .map(
          (i) => `<article class="pub-item">
        <span class="pub-thumb">${i.photo ? `<img src="${esc(i.photo)}" alt="${esc(pick(t.lang, i, 'name'))}" loading="lazy" />` : icon('fire', 22)}</span>
        <span class="pub-text"><b>${esc(pick(t.lang, i, 'name'))}</b><small>${esc(pick(t.lang, i, 'description'))}</small></span>
        <span class="pub-price">${money(i.price, t.lang)}</span>
      </article>`
        )
        .join('')}
    </section>`
      )
      .join('')}
  </main>
  <footer class="pub-foot">${esc(setting(t.lang, 'restaurant_name'))} · ${esc(setting(t.lang, 'address'))} · ${esc(setting(t.lang, 'phone'))}</footer>
</div>`;
  return doc({ lang: t.lang, dir: t.dir, title: `${t('brand.name')} · Mat3amy OS`, description: t('mob.the.mat3amy.digital.menu'), body });
}
