import { appShell, esc, icon, catIcon } from './layout.js';
import { money, num, arDayMonth, arTime, minutesAgo, dayMonth, time } from '../format.js';
import { STATUS_TONE, CHANNELS, toCode, toChannel } from '../status.js';
import { pick } from '../i18n.js';
export function chip(t, status) {
  const code = toCode(status);
  return `<span class="chip ${STATUS_TONE[code] || 'grey'}">${esc(t('st.' + code))}</span>`;
}

function kpiTile({ t, label, value, unit = '', hint = '', trend = null }) {
  const trendHtml =
    trend === null || trend === undefined
      ? ''
      : `<div class="hint ${trend >= 0 ? 'up' : 'down'}">${trend >= 0 ? '▲' : '▼'} ${num(Math.abs(trend))}% ${t('adm.vs.yesterday')}</div>`;
  return `<div class="kpi">
    <div class="l">${esc(label)}</div>
    <div class="v">${value}${unit ? ` <small>${esc(unit)}</small>` : ''}</div>
    ${trendHtml || (hint ? `<div class="hint">${esc(hint)}</div>` : '')}
  </div>`;
}

export function barChart(t, series, { height = 260, alt = true } = {}) {
  if (!series || !series.length) return '';
  const values = series.map((s) => Number(s.orders || 0));
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = Math.max(1, max - min);
  const first = series[0];
  const mid = series[Math.floor((series.length - 1) / 2)];
  const last = series[series.length - 1];
  const tip = (s) => `${dayMonth(s.day, t.lang)} · ${num(s.orders)} ${t('adm.orders')} · ${money(s.sales, t.lang)}`;
  return `<div class="chart-wrap">
    <div class="chart-legend"><span class="chart-swatch" aria-hidden="true"></span><span>${esc(t('ov.chart.legend'))}</span></div>
    <div class="chart" style="height:${height}px">
      ${series
        .map((s, i) => {
          const h = Math.max(18, Math.round(32 + ((s.orders - min) / span) * 68));
          return `<div class="col">
            <div class="bar ${alt && i % 2 === 1 ? 'bar-navy' : 'bar-orange'}" style="height:${h}%" title="${esc(tip(s))}"></div>
          </div>`;
        })
        .join('\n    ')}
    </div>
    <div class="mini-axis"><span>${esc(dayMonth(first.day, t.lang))}</span><span>${esc(dayMonth(mid.day, t.lang))}</span><span>${esc(dayMonth(last.day, t.lang))}</span></div>
  </div>`;
}

// ---------------------------------------------------------------- dashboard
export function dashboardPage({ t, path, user, kpis, series, recent, statuses, channels, top, flash }) {
  const tr = t;
  const content = `
  <div class="kpi-grid">
    ${kpiTile({ t, label: t('adm.open.orders'), value: num(kpis.open), hint: `${kpis.openShare}% ${t('adm.of.today.s.orders')}`, trend: kpis.ordersDelta })}
    ${kpiTile({ t, label: t('adm.sales'), value: num(kpis.sales), unit: t('adm.egp'), trend: kpis.salesDelta })}
    ${kpiTile({ t, label: t('adm.average.order'), value: num(kpis.avg), unit: t('adm.egp'), trend: kpis.avgDelta })}
  </div>

  <section class="card">
    <div class="card-head">
      <h3>${t('adm.performance.over.14.days')}</h3>
      <span class="muted">${t('adm.total')} ${esc(num(series.reduce((a, s) => a + s.orders, 0)))} ${t('adm.orders')} · ${money(series.reduce((a, s) => a + s.sales, 0), t.lang)}</span>
    </div>
    ${barChart(t, series)}
  </section>

  <div class="split-2-1">
    <section class="card">
      <div class="card-head">
        <h3>${t('adm.latest.activity')}</h3>
        <a class="link-more" href="/app/orders">${t('adm.all.orders')} ${icon('arrow', 14)}</a>
      </div>
      <div class="activity-list">
        ${recent
          .map(
            (r) => `<div class="activity-row">
          <div class="name">
            <span class="act-emoji">${r.photo ? `<img src="${esc(r.photo)}" alt="" loading="lazy" />` : icon('receipt', 18)}</span>
            <span><b>${esc(pick(t.lang, r, 'name'))}</b><small>${t('adm.orders')} #${esc(r.code)} · ${esc(minutesAgo(r.created_at, t.lang))}</small></span>
          </div>
          <div class="qty">${money(r.price, t.lang)}</div>
          <a class="chip orange" href="/app/orders?q=${esc(r.code)}">${t('adm.view')}</a>
        </div>`
          )
          .join('\n        ')}
      </div>
    </section>

    <section class="card">
      <div class="card-head"><h3>${t('adm.order.status')}</h3><span class="muted">${num(kpis.orders)} ${t('adm.orders')}</span></div>
      ${statuses
        .map(
          (s) => `<div class="stat-line"><span>${chip(tr, s.status)}</span><b>${num(s.n)}</b></div>`
        )
        .join('\n      ')}
      <div class="card-head" style="margin:18px 0 10px"><h3 style="font-size:15px">${t('adm.sales.channels')}</h3></div>
      ${channels
        .map((c) => {
          const share = Math.round((c.n / Math.max(1, kpis.orders)) * 100);
          return `<div class="stat-line"><span>${esc(t('ch.' + toChannel(c.channel)))}</span><b>${num(c.n)} · ${share}%</b></div>
          <div class="progress"><i style="width:${share}%"></i></div>`;
        })
        .join('\n      ')}
    </section>
  </div>

  <section class="card">
    <div class="card-head"><h3>${t('adm.best.sellers.today')}</h3><a class="link-more" href="/app/reports">${t('adm.reports')} ${icon('arrow', 14)}</a></div>
    <div class="table-wrap">
      <table class="data">
        <thead><tr><th>${t('adm.item')}</th><th>${t('adm.qty')}</th><th>${t('adm.revenue')}</th><th>${t('adm.average.price')}</th></tr></thead>
        <tbody>
          ${top
            .map(
              (row) => `<tr><td class="cell-icon"><span class="emoji">${icon('fire', 16)}</span>${esc(pick(t.lang, row, 'name'))}</td>
              <td>${num(row.qty)}</td><td class="cell-strong">${money(row.revenue, t.lang)}</td><td class="cell-muted">${money(row.price, t.lang)}</td></tr>`
            )
            .join('')}
        </tbody>
      </table>
    </div>
  </section>`;

  return appShell({ t, path, user, title: t('adm.dashboard'), subtitle: t('adm.today'), active: '/app', content, flash });
}

// --------------------------------------------------------------------- menu
export function menuPage({ t, path, user, categories, flash, error }) {
  const total = categories.reduce((a, c) => a + c.items.length, 0);
  const content = `
  <div class="kpi-grid">
    ${kpiTile({ t, label: t('adm.menu.items'), value: num(total), hint: `${categories.length} ${t('adm.categories')}` })}
    ${kpiTile({ t, label: t('adm.average.item.price'), value: num(Math.round(categories.flatMap((c) => c.items).reduce((a, i) => a + i.price, 0) / total)), unit: t('adm.egp') })}
    ${kpiTile({ t, label: t('adm.items.sold.today'), value: num(categories.flatMap((c) => c.items).reduce((a, i) => a + i.sold_today, 0)), hint: t('adm.from.today.s.orders') })}
  </div>

  <div class="filters">
    <a href="/app/menu" class="on">${t('adm.all')}</a>
    ${categories.map((c) => `<a href="#cat-${c.id}">${catIcon(c.id, 15)} ${esc(pick(t.lang, c, 'name'))}</a>`).join('\n    ')}
  </div>

  ${categories
    .map(
      (c) => `<section class="card" id="cat-${c.id}">
    <div class="card-head"><h3>${catIcon(c.id, 17)} ${esc(pick(t.lang, c, 'name'))}</h3><span class="muted">${c.items.length} ${t.count(c.items.length, 'n.items')}</span></div>
    <div class="menu-grid">
      ${c.items
        .map(
          (i) => `<article class="menu-card">
        <div class="menu-thumb">${i.photo ? `<img src="${esc(i.photo)}" alt="${esc(pick(t.lang, i, 'name'))}" loading="lazy" />` : `<span>${icon('fire', 22)}</span>`}</div>
        <div class="menu-body">
          <h4>${esc(pick(t.lang, i, 'name'))}</h4>
          <p>${esc(pick(t.lang, i, 'description'))}</p>
          <div class="menu-meta">
            <span class="price">${money(i.price, t.lang)}</span>
            <span class="cell-muted">${t('adm.cost')} ${money(i.cost, t.lang)} · ${t('adm.margin')} ${Math.round(((i.price - i.cost) / i.price) * 100)}%</span>
          </div>
          <div class="menu-foot">
            <span class="badge-soft">${icon('clock', 13)} ${num(i.prep_minutes)} ${t('adm.min')}</span>
            <span class="badge-soft">${num(i.sold_today)} ${t('adm.sold.today')}</span>
          </div>
        </div>
      </article>`
        )
        .join('\n      ')}
    </div>
  </section>`
    )
    .join('\n  ')}

  <section class="card">
    <div class="card-head"><h3>${t('adm.add.a.new.item')}</h3><span class="muted">${t('adm.saved.immediately')}</span></div>
    <form method="post" action="/app/menu/add" class="form-row">
      <div class="field"><label>${t('adm.item.name')}</label><input name="name" required placeholder="${t('adm.e.g.halloumi.burger')}" /></div>
      <div class="field"><label>${t('adm.category')}</label><select name="category_id">${categories.map((c) => `<option value="${c.id}">${esc(pick(t.lang, c, 'name'))}</option>`).join('')}</select></div>
      <div class="field"><label>${t('adm.price.egp')}</label><input name="price" type="number" min="5" step="5" value="95" required /></div>
      <div class="field full"><label>${t('adm.description')}</label><input name="description" placeholder="${t('adm.ingredients.one.line')}" /></div>
      <div class="field"><label>${t('adm.cost.egp')}</label><input name="cost" type="number" min="0" step="1" value="35" /></div>
      <div class="field"><label>${t('adm.prep.time.minutes')}</label><input name="prep" type="number" min="1" max="60" value="10" /></div>
      <div class="field"><label>&nbsp;</label><button class="btn btn-primary btn-block" type="submit">${t('adm.add.to.menu')}</button></div>
    </form>
  </section>`;

  return appShell({ t, path, user, title: t('adm.menu'), subtitle: `${total} ${t('adm.items')}`, active: '/app/menu', content, flash, error });
}

// ----------------------------------------------------------------- QR menu
export function qrPage({ t, path, user, categories, tables, flash }) {
  const tr = t;
  const featured = categories.flatMap((c) => c.items).filter((i) => i.photo).slice(0, 4);
  const content = `
  <div class="kpi-grid">
    ${kpiTile({ t, label: t('adm.tables.with.a.digital.menu'), value: num(tables.length), hint: t('adm.every.table.has.its.own.link') })}
    ${kpiTile({ t, label: t('adm.menu.sections'), value: num(categories.length), hint: t('adm.shown.in.arabic.and.english') })}
    ${(() => {
      const all = categories.flatMap((c) => c.items);
      const withPhoto = all.filter((i) => i.photo).length;
      return kpiTile({
        t,
        label: t('adm.items.with.photos'),
        value: num(withPhoto),
        hint: withPhoto === all.length ? t('adm.every.item.has.a.photo') : t('adm.the.rest.use.icons'),
      });
    })()}
  </div>

  <div class="split-2-1">
    <section class="card">
      <div class="card-head"><h3>${t('adm.menu.preview.on.a.phone')}</h3><span class="muted">${t('adm.exactly.what.the.customer.sees')}</span></div>
      <div class="menu-preview">
        <div class="phone-mock phone-inline">
          <div class="phone-screen">
            <div class="phone-head"><span>${t('adm.mat3amy.menu')}</span><span class="phone-live">${icon('menu', 14)}</span></div>
            <div class="phone-rows">
              ${featured
                .map(
                  (f) => `<div class="phone-row phone-row-img">
                <span class="pr-thumb"><img src="${esc(f.photo)}" alt="" loading="lazy" /></span>
                <span class="pr-name">${esc(pick(t.lang, f, 'name'))}<small>${money(f.price, t.lang)}</small></span>
              </div>`
                )
                .join('\n              ')}
            </div>
            <div class="phone-cta">${t('adm.add.to.cart')}</div>
          </div>
        </div>
        <div class="qr-notes">
          <h4>${t('adm.how.it.works')}</h4>
          <p>${t('adm.each.table.has.its.own.link.like')} <code dir="ltr">/m/menu?table=T7</code> — ${t('adm.the.customer.opens.it.on.their.phone.and.orders.and.')} ${t('adm.table')}.</p>
          <ul class="tick-list">
            <li>${icon('check', 15)} ${t('adm.the.menu.updates.from.the.console')}</li>
            <li>${icon('check', 15)} ${t('adm.prices.in.egyptian.pounds')}</li>
            <li>${icon('check', 15)} ${t('adm.no.app.to.install')}</li>
          </ul>
          <div class="qr-card">
            <div class="qr-card-top">
              <span class="qr-brand">Mat3amy OS</span>
              <span class="qr-table">T7</span>
            </div>
            <div class="qr-lines"><span></span><span></span><span></span><span></span><span></span><span></span></div>
            <div class="qr-url" dir="ltr">/m/menu?table=T7</div>
            <div class="qr-foot">${t('adm.scan.the.code.or.type.the.link')}</div>
          </div>
        </div>
      </div>
    </section>

    <section class="card">
      <div class="card-head"><h3>${t('adm.table.links')}</h3><span class="muted">${tables.length} ${t('adm.table.2')}</span></div>
      <div class="table-wrap">
        <table class="data">
          <thead><tr><th>${t('adm.table')}</th><th>${t('adm.area')}</th><th>${t('adm.status')}</th><th>${t('adm.link')}</th></tr></thead>
          <tbody>
            ${tables
              .map(
                (t) => `<tr><td class="cell-strong">${esc(t.code)}</td><td class="cell-muted">${esc(pick(tr.lang, t, 'zone'))}</td>
                <td>${chip(tr, t.status)}</td><td class="cell-muted" dir="ltr">/m/menu?table=${esc(t.code)}</td></tr>`
              )
              .join('')}
          </tbody>
        </table>
      </div>
    </section>
  </div>`;

  return appShell({ t, path, user, title: 'QR Menu', subtitle: t('adm.digital.menu'), active: '/app/qr', content, flash });
}

// ---------------------------------------------------------------------- POS
export function posPage({ t, path, user, categories, cart, cartTotal, tables, flash, error }) {
  const content = `
  <div class="pos-layout">
    <section class="card pos-menu">
      <div class="card-head"><h3>${t('adm.pick.the.items')}</h3><span class="muted">${t('adm.tap.an.item.to.add.it')}</span></div>
      ${categories
        .map(
          (c) => `<div class="pos-cat">
        <div class="pos-cat-title">${catIcon(c.id, 15)} ${esc(pick(t.lang, c, 'name'))}</div>
        <div class="pos-grid">
          ${c.items
            .filter((i) => i.active)
            .map(
              (i) => `<form method="post" action="/app/pos/add" class="pos-tile">
            <input type="hidden" name="item_id" value="${i.id}" />
            <button type="submit">
              <span class="pos-emoji">${i.photo ? `<img src="${esc(i.photo)}" alt="" loading="lazy" />` : icon('fire', 18)}</span>
              <span class="pos-name">${esc(pick(t.lang, i, 'name'))}</span>
              <span class="pos-price">${money(i.price, t.lang)}</span>
            </button>
          </form>`
            )
            .join('\n          ')}
        </div>
      </div>`
        )
        .join('\n      ')}
    </section>

    <aside class="card pos-cart">
      <div class="card-head"><h3>${t('adm.current.order')}</h3><span class="muted">${cart.length} ${t('adm.items')}</span></div>
      ${
        cart.length
          ? `<div class="cart-lines">
        ${cart
          .map(
            (c) => `<div class="cart-line">
          <span class="cart-name">${icon('cart', 14)} ${esc(pick(t.lang, c, 'name'))}</span>
          <span class="cart-qty">×${c.qty}</span>
          <span class="cart-price">${money(c.price * c.qty, t.lang)}</span>
          <form method="post" action="/app/pos/remove"><input type="hidden" name="item_id" value="${c.menu_item_id}" /><button class="icon-btn xs" type="submit" title="${t('adm.remove')}">×</button></form>
        </div>`
          )
          .join('')}
      </div>
      <div class="cart-total"><span>${t('adm.total.2')}</span><b>${money(cartTotal, t.lang)}</b></div>
      <form method="post" action="/app/pos/confirm" class="pos-form">
        <div class="field"><label>${t('adm.order.type')}</label>
          <select name="channel">${CHANNELS.map((c) => `<option value="${c}">${esc(t('ch.' + c))}</option>`).join('')}</select>
        </div>
        <div class="field"><label>${t('adm.table.dine.in')}</label>
          <select name="table_id"><option value="">—</option>${tables.map((row) => `<option value="${row.id}">${esc(row.code)} · ${esc(pick(tr.lang, row, 'zone'))}</option>`).join('')}</select>
        </div>
        <div class="field"><label>${t('adm.payment.method')}</label>
          <select name="payment"><option>${t('adm.cash')}</option><option>${t('adm.card')}</option><option>${t('adm.wallet')}</option></select>
        </div>
        <button class="btn btn-primary btn-block btn-lg" type="submit">${t('adm.confirm.order')}</button>
      </form>`
          : `<div class="empty-state">
        <div class="empty-ico">${icon('cart', 26)}</div>
        <p>${t('adm.no.items.yet.pick.from.the.menu.on.the.left')}</p>
      </div>`
      }
    </aside>
  </div>`;

  return appShell({ t, path, user, title: 'POS', subtitle: t('adm.restaurant.till'), active: '/app/pos', content, flash, error });
}

// ------------------------------------------------------------------ kitchen
export function kitchenPage({ t, path, user, tickets, flash }) {
  const tr = t;                       // the row variable is called t below
  const byStatus = (s) => tickets.filter((row) => toCode(row.status) === s);
  const col = (title, status, tone) => `
    <div class="kitchen-col ${tone}">
      <div class="kitchen-col-head"><h3>${esc(title)}</h3><span>${byStatus(status).length}</span></div>
      ${byStatus(status)
        .map(
          (row) => `<article class="ticket">
        <div class="ticket-top"><b>#${esc(row.code)}</b><span>${esc(time(row.created_at, t.lang))}</span></div>
        <div class="ticket-meta">${esc(t('ch.' + toChannel(row.channel)))}${row.table_code ? ` · ${esc(row.table_code)}` : ''} · ${esc(pick(t.lang, row, 'customer') || t('adm.customer'))}</div>
        <div class="ticket-items">
          ${row.items.map((i) => `<div><span>${esc(pick(t.lang, i, 'name'))}</span><b>×${i.qty}</b></div>`).join('')}
        </div>
        <div class="ticket-foot">
          <span class="badge-soft">${icon('clock', 13)} ${esc(minutesAgo(row.created_at, t.lang))}</span>
          <form method="post" action="/app/kitchen/status">
            <input type="hidden" name="id" value="${row.id}" />
            <input type="hidden" name="status" value="${toCode(status) === 'open' ? 'preparing' : 'ready'}" />
            <button class="btn btn-sm ${toCode(status) === 'open' ? 'btn-outline' : 'btn-primary'}" type="submit">${esc(tr(toCode(status) === 'open' ? 'kit.start' : 'kit.ready'))}</button>
          </form>
        </div>
      </article>`
        )
        .join('')}
      ${byStatus(status).length ? '' : `<p class="kitchen-empty">${esc(t('kit.empty'))}</p>`}
    </div>`;

  const content = `
  <div class="kitchen-board">
    ${col(tr('kit.col.new'), 'open', 'tone-amber')}
    ${col(tr('kit.col.preparing'), 'preparing', 'tone-orange')}
    ${col(t('adm.ready'), t('adm.ready.2'), 'tone-navy')}
  </div>`;

  return appShell({ t, path, user, title: t('adm.kitchen'), subtitle: `${tickets.length} ${t('adm.open.tickets')}`, active: '/app/kitchen', content, flash });
}
