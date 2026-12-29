import { appShell, esc, icon, catIcon, pager } from './layout.js';
import { money, num, arTime, arDayMonth, arDateTime, time } from '../format.js';
import { chip, barChart } from './admin.js';
import { ORDER_STATUS, TABLE_STATUS, toCode, toChannel, toCourierStatus } from '../status.js';
import { pick } from '../i18n.js';
const STATUSES = ORDER_STATUS;

// ------------------------------------------------------------------- orders
export function ordersPage({ t, path, user, rows, total, stats, filters, flash, notice = '', pagerHtml = '' }) {
  const tr = t;
  const content = `
  <div class="kpi-grid four">
    <div class="kpi"><div class="l">${t('ops.orders.today')}</div><div class="v">${num(stats.orders)}</div><div class="hint">${t('ops.all.channels')}</div></div>
    <div class="kpi"><div class="l">${t('ops.open')}</div><div class="v">${num(stats.open)}</div><div class="hint">${t('ops.waiting.to.be.prepared.or.delivered')}</div></div>
    <div class="kpi"><div class="l">${t('ops.delivered')}</div><div class="v">${num(stats.delivered)}</div><div class="hint">${stats.deliveredShare}% ${t('ops.of.orders')}</div></div>
    <div class="kpi"><div class="l">${t('ops.average.prep')}</div><div class="v">${num(stats.prep)} <small>${t('ops.min')}</small></div><div class="hint">${t('ops.from.order.to.delivery')}</div></div>
  </div>

  <section class="card">
    <div class="card-head">
      <h3>${t('ops.orders')}</h3>
      <form class="inline-form" method="get" action="/app/orders">
        <div class="field"><input name="q" value="${esc(filters.q || '')}" placeholder="${t('ops.search.by.order.number.or.address')}" /></div>
        <button class="btn btn-sm btn-outline" type="submit">${icon('search', 15)} ${t('ops.search')}</button>
      </form>
    </div>
    <div class="filters">
      <a href="/app/orders" class="${filters.status ? '' : 'on'}">${t('ops.all')}</a>
      ${STATUSES.map((s) => `<a href="/app/orders?status=${encodeURIComponent(s)}" class="${filters.status === s ? 'on' : ''}">${esc(t('st.' + s))}</a>`).join('\n      ')}
    </div>
    <div class="table-wrap">
      <table class="data">
        <thead><tr><th>${t('ops.order')}</th><th>${t('ops.time')}</th><th>${t('ops.type')}</th><th>${t('ops.customer')} / ${t('ops.table')}</th><th>${t('ops.courier')}</th><th>${t('ops.items')}</th><th>${t('ops.total')}</th><th>${t('ops.status')}</th><th></th></tr></thead>
        <tbody>
          ${rows
            .map(
              (o) => `<tr>
            <td class="cell-strong">#${esc(o.code)}</td>
            <td class="cell-muted">${esc(time(o.created_at, t.lang))}</td>
            <td>${esc(t('ch.' + toChannel(o.channel)))}</td>
            <td>${esc(o.table_code || pick(t.lang, o, 'customer') || t('ops.cash.customer'))}</td>
            <td class="cell-muted">${esc(pick(t.lang, o, 'courier_name') || '—')}</td>
            <td>${num(o.items_count)}</td>
            <td class="cell-strong">${money(o.total, t.lang)}</td>
            <td>${chip(tr, o.status)}</td>
            <td>
              ${
                toCode(o.status) === 'delivered' || toCode(o.status) === 'cancelled'
                  ? ''
                  : `<form method="post" action="/app/orders/status" class="row-actions">
                <input type="hidden" name="id" value="${o.id}" />
                <select name="status" onchange="this.form.submit()">
                  ${STATUSES.map((s) => `<option value="${s}"${s === toCode(o.status) ? ' selected' : ''}>${esc(t('st.' + s))}</option>`).join('')}
                </select>
              </form>`
              }
            </td>
          </tr>`
            )
            .join('')}
        </tbody>
      </table>
    </div>
  </section>`;

  return appShell({ t, path, user, title: t('ops.orders'), subtitle: rows.length === total ? `${total} ${t.count(total, 'n.orders')}` : `${rows.length} ${t('ops.of')} ${total} ${t.count(total, 'n.orders')}`, active: '/app/orders', content: (notice ? `<div class="notice">${esc(notice)}</div>` : '') + content + (pagerHtml || ''), flash });
}

// ------------------------------------------------------------------- tables
export function tablesPage({ t, path, user, tables, flash }) {
  const tr = t;
  const zones = [...new Set(tables.map((row) => row.zone))];
  const busy = tables.filter((row) => toCode(row.status) === 'busy').length;
  const content = `
  <div class="kpi-grid four">
    <div class="kpi"><div class="l">${t('ops.total.tables')}</div><div class="v">${num(tables.length)}</div><div class="hint">${zones.length} ${t.count(zones.length, 'n.areas')}</div></div>
    <div class="kpi"><div class="l">${t('ops.busy')}</div><div class="v">${num(busy)}</div><div class="hint">${Math.round((busy / tables.length) * 100)}% ${t('ops.occupancy')}</div></div>
    <div class="kpi"><div class="l">${t('ops.free')}</div><div class="v">${num(tables.filter((row) => toCode(row.status) === 'free').length)}</div><div class="hint">${t('ops.ready.for.guests')}</div></div>
    <div class="kpi"><div class="l">${t('ops.reserved')}</div><div class="v">${num(tables.filter((row) => toCode(row.status) === 'reserved').length)}</div><div class="hint">${t('ops.bookings.tonight')}</div></div>
  </div>

  <section class="card">
    <div class="card-head"><h3>${t('ops.floor.map')}</h3><span class="muted">${tables.length} ${t.count(tables.length, 'n.tables')} · ${zones.length} ${t.count(zones.length, 'n.areas')}</span></div>
    <div class="floor">
      ${tables
        .map(
          (row) => `<div class="floor-table ${toCode(row.status) === 'busy' ? 'busy' : toCode(row.status) === 'reserved' ? 'held' : 'free'}">
        <div class="ft-code">${esc(row.code)}</div>
        <div class="ft-zone">${esc(pick(t.lang, row, 'zone'))}</div>
        <div class="ft-seats">${num(row.seats)} ${t.count(row.seats, 'n.seats')}</div>
        <div class="ft-status">${chip(tr, row.status)}</div>
        ${row.order_code ? `<div class="ft-order">#${esc(row.order_code)} · ${money(row.order_total, t.lang)}</div>` : `<div class="ft-order muted">${esc(t('tbl.noopen'))}</div>`}
        <form method="post" action="/app/tables/status">
          <input type="hidden" name="id" value="${row.id}" />
          <select name="status" onchange="this.form.submit()">
            ${TABLE_STATUS.map((x) => `<option value="${x}"${x === toCode(row.status) ? ' selected' : ''}>${esc(tr('st.' + x))}</option>`).join('')}
          </select>
        </form>
      </div>`
        )
        .join('\n      ')}
    </div>
  </section>
`;

  return appShell({ t, path, user, title: t('ops.tables'), subtitle: `${busy} ${t.count(busy, 'n.tables')}`, active: '/app/tables', content, flash });
}

// ---------------------------------------------------------------- inventory
export function inventoryPage({ t, path, user, items, flash }) {
  const low = items.filter((i) => i.stock < i.min_stock);
  const value = items.reduce((a, i) => a + i.stock * i.cost, 0);
  const content = `
  <div class="kpi-grid four">
    <div class="kpi"><div class="l">${t('ops.stock.items')}</div><div class="v">${num(items.length)}</div><div class="hint">${t('ops.ingredients.and.drinks')}</div></div>
    <div class="kpi"><div class="l">${t('ops.below.minimum')}</div><div class="v">${num(low.length)}</div><div class="hint down">${t('ops.need.a.supply.order')}</div></div>
    <div class="kpi"><div class="l">${t('ops.stock.value')}</div><div class="v">${num(Math.round(value))} <small>${t('ops.egp')}</small></div><div class="hint">${t('ops.at.cost')}</div></div>
    <div class="kpi"><div class="l">${t('ops.suppliers')}</div><div class="v">${num(new Set(items.map((i) => i.supplier)).size)}</div><div class="hint">${t('ops.active.suppliers')}</div></div>
  </div>

  <section class="card">
    <div class="card-head"><h3>${t('ops.stock')}</h3><span class="muted">${t('ops.updated.on.every.delivery')}</span></div>
    <div class="table-wrap">
      <table class="data">
        <thead><tr><th>${t('ops.item')}</th><th>${t('ops.supplier')}</th><th>${t('ops.on.hand')}</th><th>${t('ops.minimum')}</th><th>${t('ops.level')}</th><th>${t('ops.cost')}</th><th></th></tr></thead>
        <tbody>
          ${items
            .map((i) => {
              const ratio = Math.min(100, Math.round((i.stock / (i.min_stock * 2)) * 100));
              const tone = i.stock < i.min_stock ? 'red' : ratio < 60 ? 'amber' : 'green';
              return `<tr>
              <td class="cell-strong">${esc(pick(t.lang, i, 'name'))}</td>
              <td class="cell-muted">${esc(pick(t.lang, i, 'supplier'))}</td>
              <td>${num(i.stock)} ${esc(pick(t.lang, i, 'unit'))}</td>
              <td class="cell-muted">${num(i.min_stock)}</td>
              <td><div class="progress ${tone}"><i style="width:${ratio}%"></i></div></td>
              <td class="cell-muted">${money(i.cost, t.lang)}</td>
              <td><form method="post" action="/app/inventory/restock"><input type="hidden" name="id" value="${i.id}" /><button class="btn btn-sm btn-outline" type="submit">+ ${t('ops.restock')}</button></form></td>
            </tr>`;
            })
            .join('')}
        </tbody>
      </table>
    </div>
  </section>`;

  return appShell({ t, path, user, title: t('ops.stock'), subtitle: `${low.length} ${t.count(low.length, 'n.items')}`, active: '/app/inventory', content, flash });
}

// ----------------------------------------------------------------- delivery
export function deliveryPage({ t, path, user, board, couriers, flash }) {
  const tr = t;
  const collected = couriers.reduce((a, c) => a + c.collected_today, 0);
  const content = `
  <div class="kpi-grid four">
    <div class="kpi"><div class="l">${t('ops.open.deliveries')}</div><div class="v">${num(board.length)}</div><div class="hint">${t('ops.waiting.for.a.courier')}</div></div>
    <div class="kpi"><div class="l">${t('ops.couriers.on.shift')}</div><div class="v">${num(couriers.filter((c) => toCourierStatus(c.status) === 'on_run').length)}</div><div class="hint">${t('ops.of')} ${num(couriers.length)} ${t.count(couriers.length, 'n.couriers')}</div></div>
    <div class="kpi"><div class="l">${t('ops.collected.today')}</div><div class="v">${num(Math.round(collected))} <small>${t('ops.egp')}</small></div><div class="hint">${t('ops.cash.with.couriers')}</div></div>
    <div class="kpi"><div class="l">${t('ops.average.delivery')}</div><div class="v">28 <small>${t('ops.min')}</small></div><div class="hint">${t('ops.kitchen.to.customer')}</div></div>
  </div>

  <section class="card">
    <div class="card-head"><h3>${t('ops.orders.waiting.for.a.courier')}</h3><span class="muted">${board.length} ${t.count(board.length, 'n.orders')}</span></div>
    ${
      board.length
        ? `<div class="table-wrap"><table class="data">
      <thead><tr><th>${t('ops.order')}</th><th>${t('ops.address')}</th><th>${t('ops.customer')}</th><th>${t('ops.total')}</th><th>${t('ops.status')}</th><th>${t('ops.courier')}</th><th></th></tr></thead>
      <tbody>
        ${board
          .map(
            (o) => `<tr>
          <td class="cell-strong">#${esc(o.code)}</td>
          <td>${esc(pick(t.lang, o, 'address'))}</td>
          <td class="cell-muted">${esc(pick(t.lang, o, 'customer') || '—')}</td>
          <td>${money(o.total, t.lang)}</td>
          <td>${chip(tr, o.status)}</td>
          <td class="cell-muted">
            <form method="post" action="/app/delivery/assign">
              <input type="hidden" name="id" value="${o.id}" />
              <select name="courier_id">${couriers.map((c) => `<option value="${c.id}"${c.id === o.courier_id ? ' selected' : ''}>${esc(pick(t.lang, c, 'name'))}</option>`).join('')}</select>
              <button class="btn btn-sm btn-outline" type="submit">${t('ops.assign')}</button>
            </form>
          </td>
          <td class="inline-actions">
            ${toCode(o.status) === 'ready'
              ? `<form method="post" action="/app/orders/status">
              <input type="hidden" name="id" value="${o.id}" /><input type="hidden" name="status" value="delivered" />
              <button class="btn btn-sm btn-primary" type="submit">${t('ops.delivered')}</button>
            </form>`
              : `<span class="cell-muted">${esc(t('ops.orders.ready.to.hand.over'))}</span>`}
          </td>
        </tr>`
          )
          .join('')}
      </tbody></table></div>`
        : `<p class="kitchen-empty">${esc(t('del.alldone'))}</p>`
    }
  </section>

  <section class="card">
    <div class="card-head"><h3>${t('ops.couriers')}</h3><span class="muted">${t('ops.today')}</span></div>
    <div class="courier-grid">
      ${couriers
        .map(
          (c) => `<div class="courier-card">
        <div class="courier-av">${esc(String(pick(t.lang, c, 'name')).slice(0, 1))}</div>
        <div class="courier-body">
          <b>${esc(pick(t.lang, c, 'name'))}</b>
          <small>${esc(pick(t.lang, c, 'zone'))} · ${esc(pick(t.lang, c, 'vehicle'))}</small>
          <div class="courier-stats"><span>${num(c.runs)} ${t.count(c.runs, 'n.orders')}</span><span>${money(c.collected_today, t.lang)}</span><span>★ ${c.rating}</span></div>
        </div>
        ${chip(tr, c.status)}
      </div>`
        )
        .join('')}
    </div>
  </section>`;

  return appShell({ t, path, user, title: t('ops.delivery'), subtitle: `${board.length} ${t.count(board.length, 'n.orders')}`, active: '/app/delivery', content, flash });
}

// ---------------------------------------------------------------- customers
export function customersPage({ t, path, user, customers, stats, query, flash, total = 0, pagerHtml = '' }) {
  const content = `
  <div class="kpi-grid four">
    <div class="kpi"><div class="l">${t('ops.registered.customers')}</div><div class="v">${num(stats.total)}</div><div class="hint">${t('ops.signed.up')}</div></div>
    <div class="kpi"><div class="l">${t('ops.their.orders')}</div><div class="v">${num(stats.orders)}</div><div class="hint">${t('ops.since.opening')}</div></div>
    <div class="kpi"><div class="l">${t('ops.repeat.customers')}</div><div class="v">${num(stats.repeat)}</div><div class="hint">${stats.repeatShare}% ${t('ops.of.customers')}</div></div>
    <div class="kpi"><div class="l">${t('ops.loyalty.points')}</div><div class="v">${num(stats.points)}</div><div class="hint">${t('ops.ready.to.redeem')}</div></div>
  </div>

  <section class="card">
    <div class="card-head">
      <h3>${t('ops.customers')}</h3>
      <form class="inline-form" method="get" action="/app/customers">
        <div class="field"><input name="q" value="${esc(query || '')}" placeholder="${t('ops.customer.name.or.phone')}" /></div>
        <button class="btn btn-sm btn-outline" type="submit">${icon('search', 15)} ${t('ops.search')}</button>
      </form>
    </div>
    <div class="table-wrap">
      <table class="data">
        <thead><tr><th>${t('ops.customer')}</th><th>${t('ops.mobile')}</th><th>${t('ops.city')}</th><th>${t('ops.address')}</th><th>${t('ops.orders')}</th><th>${t('ops.loyalty.points')}</th></tr></thead>
        <tbody>
          ${customers
            .map(
              (c) => `<tr>
            <td class="cell-icon"><span class="avatar">${esc(String(pick(t.lang, c, 'name')).slice(0, 1))}</span>${esc(pick(t.lang, c, 'name'))}</td>
            <td class="cell-muted" dir="ltr">${esc(c.phone)}</td>
            <td>${esc(pick(t.lang, c, 'city'))}</td>
            <td class="cell-muted">${esc(pick(t.lang, c, 'address'))}</td>
            <td>${num(c.orders_count)}</td>
            <td><span class="chip amber">${num(c.loyalty_points)} ${t('ops.points')}</span></td>
          </tr>`
            )
            .join('')}
        </tbody>
      </table>
    </div>
  </section>`;

  return appShell({ t, path, user, title: t('ops.customers'), subtitle: customers.length === total ? `${total} ${t.count(total, 'n.customers')}` : `${customers.length} ${t('ops.of')} ${total} ${t.count(total, 'n.customers')}`, active: '/app/customers', content: content + (pagerHtml || ''), flash });
}

// ------------------------------------------------------------------ reports
export function reportsPage({ t, path, user, data, flash }) {
  const maxCat = Math.max(...data.categories.map((c) => c.revenue), 1);
  const maxHour = Math.max(...data.hourly.map((h) => h.orders), 1);
  const content = `
  <div class="kpi-grid four">
    <div class="kpi"><div class="l">${t('ops.sales.this.month')}</div><div class="v">${num(data.month.sales)} <small>${t('ops.egp')}</small></div><div class="hint">${num(data.month.orders)} ${t('ops.orders.2')}</div></div>
    <div class="kpi"><div class="l">${t('ops.sales.today')}</div><div class="v">${num(data.series.at(-1).sales)} <small>${t('ops.egp')}</small></div><div class="hint">${num(data.series.at(-1).orders)} ${t('ops.orders.2')}</div></div>
    <div class="kpi"><div class="l">${t('ops.best.category')}</div><div class="v" style="font-size:22px">${esc(pick(t.lang, data.categories[0], 'name'))}</div><div class="hint">${money(data.categories[0].revenue, t.lang)}</div></div>
    <div class="kpi"><div class="l">${t('ops.busiest.hour')}</div><div class="v">${num(data.hourly.reduce((a, b) => (b.orders > a.orders ? b : a)).hour)}:00</div><div class="hint">${t('ops.peak.time')}</div></div>
  </div>

  <section class="card">
    <div class="card-head"><h3>${t('ops.orders.over.14.days')}</h3><span class="muted">${t('ops.total.2')} ${num(data.series.reduce((a, s) => a + s.orders, 0))} ${t('ops.orders.2')}</span></div>
    ${barChart(t, data.series, { height: 220 })}
  </section>

  <div class="grid-2">
    <section class="card">
      <div class="card-head"><h3>${t('ops.sales.by.category')}</h3></div>
      ${data.categories
        .map(
          (c) => `<div class="bar-line">
        <span class="bl-name">${catIcon(c.id, 15)} ${esc(pick(t.lang, c, 'name'))}</span>
        <span class="bl-track"><i style="width:${Math.round((c.revenue / maxCat) * 100)}%"></i></span>
        <span class="bl-val">${money(c.revenue, t.lang)}</span>
      </div>`
        )
        .join('')}
    </section>

    <section class="card">
      <div class="card-head"><h3>${t('ops.orders.by.hour')}</h3></div>
      <div class="hour-chart">
        ${data.hourly
          .map(
            (h) => `<div class="hc-col"><div class="hc-bar" style="height:${Math.max(4, Math.round((h.orders / maxHour) * 100))}%" title="${num(h.orders)} ${t('ops.orders.2')}"></div><span>${h.hour}</span></div>`
          )
          .join('')}
      </div>
    </section>
  </div>

  <div class="grid-2">
    <section class="card">
      <div class="card-head"><h3>${t('ops.payment.methods')}</h3></div>
      <div class="table-wrap"><table class="data">
        <thead><tr><th>${t('ops.method')}</th><th>${t('ops.orders.3')}</th><th>${t('ops.total')}</th></tr></thead>
        <tbody>${data.payments.map((p) => `<tr><td>${esc(p.payment)}</td><td>${num(p.n)}</td><td class="cell-strong">${money(p.sales, t.lang)}</td></tr>`).join('')}</tbody>
      </table></div>
    </section>
    <section class="card">
      <div class="card-head"><h3>${t('ops.sales.channels')}</h3></div>
      <div class="table-wrap"><table class="data">
        <thead><tr><th>${t('ops.channel')}</th><th>${t('ops.orders.3')}</th><th>${t('ops.total')}</th></tr></thead>
        <tbody>${data.channels.map((c) => `<tr><td>${esc(t('ch.' + toChannel(c.channel)))}</td><td>${num(c.n)}</td><td class="cell-strong">${money(c.sales, t.lang)}</td></tr>`).join('')}</tbody>
      </table></div>
    </section>
  </div>

  <section class="card">
    <div class="card-head"><h3>${t('ops.top.6.items')}</h3><span class="muted">${t('ops.today')}</span></div>
    <div class="table-wrap"><table class="data">
      <thead><tr><th>${t('ops.item')}</th><th>${t('ops.qty')}</th><th>${t('ops.revenue')}</th></tr></thead>
      <tbody>${data.top.map((row) => `<tr><td class="cell-icon"><span class="emoji">${icon('fire', 16)}</span>${esc(pick(t.lang, row, 'name'))}</td><td>${num(row.qty)}</td><td class="cell-strong">${money(row.revenue, t.lang)}</td></tr>`).join('')}</tbody>
    </table></div>
  </section>`;

  return appShell({ t, path, user, title: t('ops.reports'), subtitle: t('ops.performance.at.a.glance'), active: '/app/reports', content, flash });
}

// ----------------------------------------------------------------- settings
export function settingsPage({ t, path, user, settings, staff, flash }) {
  const field = (key, label, value, type = 'text') => `<div class="field"><label>${esc(label)}</label><input name="${key}" type="${type}" value="${esc(value)}" /></div>`;
  const content = `
  <div class="split-2-1">
    <section class="card">
      <div class="card-head"><h3>${t('ops.restaurant.details')}</h3><span class="muted">${t('ops.shown.on.receipts.and.the.menu')}</span></div>
      <form method="post" action="/app/settings/save" class="form-grid">
        ${field('restaurant_name', t('ops.restaurant.name'), settings.restaurant_name)}
        ${field('branch', t('ops.branch'), settings.branch)}
        ${field('phone', t('ops.phone'), settings.phone)}
        ${field('address', t('ops.address'), settings.address)}
        ${field('hours', t('ops.opening.hours'), settings.hours)}
        ${field('delivery_fee', t('ops.delivery.fee.egp'), settings.delivery_fee, 'number')}
        <div class="full"><button class="btn btn-primary" type="submit">${t('ops.save')}</button></div>
      </form>
    </section>

    <section class="card">
      <div class="card-head"><h3>${t('ops.users.and.access')}</h3><span class="muted">${staff.length} ${t.count(staff.length, 'n.accounts')}</span></div>
      <div class="staff-list">
        ${staff
          .map(
            (s) => `<div class="staff-row">
          <span class="avatar">${esc(String(pick(t.lang, s, 'name')).slice(0, 1))}</span>
          <span class="staff-name"><b>${esc(pick(t.lang, s, 'name'))}</b><small>${esc(s.email)}</small></span>
          <span class="chip ${s.role === 'admin' ? 'navy' : s.role === 'staff' ? 'orange' : 'grey'}">${esc(t('team.role.' + s.role))}</span>
          <a class="menu-del" href="/app/settings/team/${s.id}/delete" title="${esc(t('team.delete'))}" aria-label="${esc(t('team.delete'))}">${icon('trash', 15)}</a>
        </div>`
          )
          .join('')}
      </div>
      <form method="post" action="/app/settings/team/add" class="form-grid team-add">
        <div class="field"><label>${t('team.name')}</label><input name="name" required /></div>
        <div class="field"><label>${t('team.email')}</label><input name="email" type="email" dir="ltr" required /></div>
        <div class="field"><label>${t('team.password')}</label><input name="password" type="password" dir="ltr" minlength="6" required /></div>
        <div class="field"><label>${t('team.role')}</label><select name="role">
          <option value="staff">${t('team.role.staff')}</option>
          <option value="admin">${t('team.role.admin')}</option>
          <option value="customer">${t('team.role.customer')}</option>
        </select></div>
        <div class="full"><button class="btn btn-primary" type="submit">${t('team.add')}</button></div>
      </form>
      <div class="role-table">
        <div><b>${t('team.role.admin')}</b><span>${t('ops.every.screen.report.and.setting')}</span></div>
        <div><b>${t('team.role.staff')}</b><span>${t('ops.courier.app.and.deliveries.only')}</span></div>
        <div><b>${t('team.role.customer')}</b><span>${t('ops.customer.app.ordering.and.loyalty.points')}</span></div>
      </div>
    </section>
  </div>`;

  return appShell({ t, path, user, title: t('ops.settings'), subtitle: t('ops.restaurant.and.team'), active: '/app/settings', content, flash });
}
