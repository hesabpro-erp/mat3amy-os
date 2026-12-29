import { all, one, run } from './db.js';

// Arabic is often written with diacritics and read without them. A reader who
// types what they see must find a row stored the other way round, so both the
// column and the term are compared with the marks stripped.
const MARKS = ['\u064B', '\u064C', '\u064D', '\u064E', '\u064F', '\u0650', '\u0651', '\u0652', '\u0653', '\u0654', '\u0655', '\u0670', '\u0640'];
export const normText = (value) => String(value == null ? '' : value).replace(/[\u064B-\u0655\u0670\u0640]/g, '').toLowerCase();
export const normSql = (col) => MARKS.reduce((acc, ch) => `REPLACE(${acc}, '${ch}', '')`, col);

import { isoDay } from './format.js';

export function dayBounds(offset = 0) {
  const iso = isoDay(offset);
  const start = new Date(`${iso}T00:00:00`);
  return { start: start.toISOString(), end: new Date(start.getTime() + 86400000).toISOString() };
}

const NOT_CANCELLED = "status != 'cancelled'";

export function todayKpis() {
  const t = dayBounds(0);
  const y = dayBounds(-1);
  const today = one(
    `SELECT count(*) AS orders, coalesce(sum(subtotal),0) AS sales,
            sum(CASE WHEN status IN ('open','preparing','ready') THEN 1 ELSE 0 END) AS open,
            sum(CASE WHEN status = 'delivered' THEN 1 ELSE 0 END) AS delivered
     FROM orders WHERE created_at >= ? AND created_at < ? AND ${NOT_CANCELLED}`,
    t.start, t.end
  );
  const yesterday = one(
    `SELECT count(*) AS orders, coalesce(sum(subtotal),0) AS sales
     FROM orders WHERE created_at >= ? AND created_at < ? AND ${NOT_CANCELLED}`,
    y.start, y.end
  );
  const avg = today.orders ? today.sales / today.orders : 0;
  const prevAvg = yesterday.orders ? yesterday.sales / yesterday.orders : 0;
  const delta = (now, before) => (before ? Math.round(((now - before) / before) * 1000) / 10 : 0);
  return {
    orders: today.orders,
    open: today.open || 0,
    delivered: today.delivered || 0,
    sales: Math.round(today.sales),
    avg: Math.round(avg),
    ordersDelta: delta(today.orders, yesterday.orders),
    salesDelta: delta(today.sales, yesterday.sales),
    avgDelta: delta(avg, prevAvg),
    openShare: today.orders ? Math.round(((today.open || 0) / today.orders) * 100) : 0,
  };
}

export function dailySeries(days = 14) {
  const out = [];
  for (let i = days - 1; i >= 0; i--) {
    const b = dayBounds(-i);
    const row = one(
      `SELECT count(*) AS orders, coalesce(sum(subtotal),0) AS sales
       FROM orders WHERE created_at >= ? AND created_at < ? AND ${NOT_CANCELLED}`,
      b.start, b.end
    );
    out.push({ day: isoDay(-i), orders: row.orders, sales: Math.round(row.sales) });
  }
  return out;
}

export function recentActivity(limit = 4) {
  return all(
    `SELECT oi.name, oi.name_en, oi.price, o.code, o.status, o.created_at, o.id AS order_id, mi.emoji, mi.photo
     FROM order_items oi
     JOIN orders o ON o.id = oi.order_id
     LEFT JOIN menu_items mi ON mi.id = oi.menu_item_id
     WHERE oi.id = (
       SELECT oi2.id FROM order_items oi2 WHERE oi2.order_id = o.id ORDER BY oi2.price DESC, oi2.id DESC LIMIT 1
     )
     ORDER BY o.created_at DESC
     LIMIT ?`,
    limit
  );
}

export function statusBreakdown() {
  return all(
    `SELECT status, count(*) AS n FROM orders
     WHERE created_at >= ? AND created_at < ? AND ${NOT_CANCELLED}
     GROUP BY status ORDER BY n DESC`,
    dayBounds(0).start, dayBounds(0).end
  );
}

export function channelSplit() {
  return all(
    `SELECT channel, count(*) AS n, coalesce(sum(subtotal),0) AS sales
     FROM orders WHERE created_at >= ? AND created_at < ? AND ${NOT_CANCELLED}
     GROUP BY channel ORDER BY sales DESC`,
    dayBounds(0).start, dayBounds(0).end
  );
}

export function paymentSplit() {
  return all(
    `SELECT payment, count(*) AS n, coalesce(sum(subtotal),0) AS sales
     FROM orders WHERE created_at >= ? AND created_at < ? AND ${NOT_CANCELLED}
     GROUP BY payment ORDER BY sales DESC`,
    dayBounds(0).start, dayBounds(0).end
  );
}

export function hourlySeries() {
  const rows = all(
    `SELECT cast(strftime('%H', created_at, '+2 hours') AS integer) AS h,
            count(*) AS orders, coalesce(sum(subtotal),0) AS sales
     FROM orders WHERE created_at >= ? AND created_at < ? AND ${NOT_CANCELLED}
     GROUP BY h ORDER BY h`,
    dayBounds(0).start, dayBounds(0).end
  );
  const map = new Map(rows.map((r) => [r.h, r]));
  const out = [];
  for (let h = 11; h <= 23; h++) {
    const r = map.get(h) || { orders: 0, sales: 0 };
    out.push({ hour: h, orders: r.orders, sales: Math.round(r.sales) });
  }
  return out;
}

export function topItems(limit = 6) {
  return all(
    `SELECT mi.name, mi.name_en, mi.emoji, mi.price, coalesce(sum(oi.qty),0) AS qty,
            coalesce(sum(oi.qty * oi.price),0) AS revenue
     FROM order_items oi
     JOIN orders o ON o.id = oi.order_id
     JOIN menu_items mi ON mi.id = oi.menu_item_id
     WHERE o.created_at >= ? AND o.created_at < ? AND o.status != 'cancelled'
     GROUP BY mi.id ORDER BY qty DESC LIMIT ?`,
    dayBounds(0).start, dayBounds(0).end, limit
  );
}

export function salesByCategory() {
  return all(
    `SELECT c.name, c.name_en, c.emoji, coalesce(sum(oi.qty),0) AS qty, coalesce(sum(oi.qty * oi.price),0) AS revenue
     FROM order_items oi
     JOIN orders o ON o.id = oi.order_id
     JOIN menu_items mi ON mi.id = oi.menu_item_id
     JOIN categories c ON c.id = mi.category_id
     WHERE o.created_at >= ? AND o.created_at < ? AND o.status != 'cancelled'
     GROUP BY c.id ORDER BY revenue DESC`,
    dayBounds(0).start, dayBounds(0).end
  );
}

export function menuByCategory() {
  const cats = all('SELECT * FROM categories ORDER BY sort');
  const items = all('SELECT * FROM menu_items ORDER BY category_id, id');
  return cats.map((c) => ({ ...c, items: items.filter((i) => i.category_id === c.id) }));
}

export function menuItems() {
  return all(
    `SELECT mi.*, c.name AS category FROM menu_items mi JOIN categories c ON c.id = mi.category_id
     ORDER BY c.sort, mi.id`
  );
}

export function ordersList({ status = '', channel = '', q = '', limit = 60, offset = 0 } = {}) {
  const where = [];
  const params = [];
  if (status) {
    where.push('o.status = ?');
    params.push(status);
  }
  if (channel) {
    where.push('o.channel = ?');
    params.push(channel);
  }
  // Whatever a row prints, the search must find it: the code as it is shown
  // (with the # the page puts in front of it), the address in either language,
  // the customer, the courier and the table, and the type word the row shows.
  const term = String(q || '').trim().replace(/^#+/, '');
  if (term) {
    const like = `%${normText(term)}%`;
    const typeWords = { delivery: ['توصيل', 'Delivery'], dinein: ['تناول', 'Dine in'], pickup: ['استلام', 'Pickup'] };
    const matchedChannels = Object.entries(typeWords)
      .filter(([, words]) => words.some((w) => w.toLowerCase().includes(term.toLowerCase())))
      .map(([code]) => code);
    const clauses = [
      'o.code LIKE ?', `${normSql('o.address')} LIKE ?`, `${normSql('o.address_en')} LIKE ?`,
      `${normSql('c.name')} LIKE ?`, `${normSql('c.name_en')} LIKE ?`,
      `${normSql('cu.name')} LIKE ?`, `${normSql('cu.name_en')} LIKE ?`, 't.code LIKE ?',
    ];
    params.push(like, like, like, like, like, like, like, like);
    if (matchedChannels.length) {
      clauses.push(`o.channel IN (${matchedChannels.map(() => '?').join(',')})`);
      params.push(...matchedChannels);
    }
    where.push(`(${clauses.join(' OR ')})`);
  }
  const sql = `SELECT o.*, c.name AS customer, c.name_en AS customer_en, cu.name AS courier_name, cu.name_en AS courier_name_en, t.code AS table_code
    FROM orders o
    LEFT JOIN customers c ON c.id = o.customer_id
    LEFT JOIN couriers cu ON cu.id = o.courier_id
    LEFT JOIN tables t ON t.id = o.table_id
    ${where.length ? 'WHERE ' + where.join(' AND ') : ''}
    ORDER BY o.created_at DESC LIMIT ${Number(limit)} OFFSET ${Number(offset)}`;
  return all(sql, ...params);
}

// The count comes from the same where clause as the list, so the header can
// never count one set of rows and print another.
function ordersWhere({ status = '', channel = '', q = '' } = {}) {
  const where = [];
  const params = [];
  if (status) { where.push('o.status = ?'); params.push(status); }
  if (channel) { where.push('o.channel = ?'); params.push(channel); }
  const term = String(q || '').trim().replace(/^#+/, '');
  if (term) {
    const like = `%${normText(term)}%`;
    const typeWords = { delivery: ['توصيل', 'Delivery'], dinein: ['تناول', 'Dine in'], pickup: ['استلام', 'Pickup'] };
    const matchedChannels = Object.entries(typeWords)
      .filter(([, words]) => words.some((w) => w.toLowerCase().includes(term.toLowerCase())))
      .map(([code]) => code);
    const clauses = [
      'o.code LIKE ?', `${normSql('o.address')} LIKE ?`, `${normSql('o.address_en')} LIKE ?`,
      `${normSql('c.name')} LIKE ?`, `${normSql('c.name_en')} LIKE ?`,
      `${normSql('cu.name')} LIKE ?`, `${normSql('cu.name_en')} LIKE ?`, 't.code LIKE ?',
    ];
    params.push(like, like, like, like, like, like, like, like);
    if (matchedChannels.length) {
      clauses.push(`o.channel IN (${matchedChannels.map(() => '?').join(',')})`);
      params.push(...matchedChannels);
    }
    where.push(`(${clauses.join(' OR ')})`);
  }
  return { sql: where.length ? 'WHERE ' + where.join(' AND ') : '', params };
}

export function ordersCount({ status = '', channel = '', q = '' } = {}) {
  const w = ordersWhere({ status, channel, q });
  return one(`SELECT count(*) AS n FROM orders o
    LEFT JOIN customers c ON c.id = o.customer_id
    LEFT JOIN couriers cu ON cu.id = o.courier_id
    LEFT JOIN tables t ON t.id = o.table_id ${w.sql}`, ...w.params).n;
}

export function orderItems(orderId) {
  return all('SELECT * FROM order_items WHERE order_id = ?', orderId);
}

function customerWhere(q = '') {
  if (!q) return { sql: '', params: [] };
  return {
    sql: 'WHERE ' + normSql('name') + ' LIKE ? OR ' + normSql('name_en') + ' LIKE ? OR phone LIKE ?',
    params: [`%${normText(q)}%`, `%${normText(q)}%`, `%${q}%`],
  };
}

export function customersList(q = '', { limit = 60, offset = 0 } = {}) {
  const w = customerWhere(q);
  return all(`SELECT * FROM customers ${w.sql} ORDER BY loyalty_points DESC LIMIT ? OFFSET ?`, ...w.params, limit, offset);
}

export function customersCount(q = '') {
  const w = customerWhere(q);
  return one(`SELECT count(*) AS n FROM customers ${w.sql}`, ...w.params).n;
}

export function customerStats() {
  const row = one('SELECT count(*) AS total, coalesce(sum(orders_count),0) AS orders, coalesce(sum(loyalty_points),0) AS points FROM customers');
  const repeat = one('SELECT count(*) AS n FROM customers WHERE orders_count > 5');
  return { ...row, repeat: repeat.n, repeatShare: row.total ? Math.round((repeat.n / row.total) * 100) : 0 };
}

export function couriersList() {
  return all(
    `SELECT cu.*, (SELECT count(*) FROM orders o WHERE o.courier_id = cu.id AND o.created_at >= ? AND o.created_at < ?) AS runs
     FROM couriers cu ORDER BY runs DESC`,
    dayBounds(0).start, dayBounds(0).end
  );
}

export function deliveryBoard() {
  return all(
    `SELECT o.*, c.name AS customer, c.name_en AS customer_en, cu.name AS courier_name, cu.name_en AS courier_name_en, cu.phone AS courier_phone, cu.vehicle
     FROM orders o
     LEFT JOIN customers c ON c.id = o.customer_id
     LEFT JOIN couriers cu ON cu.id = o.courier_id
     WHERE o.channel = 'delivery' AND o.created_at >= ? AND o.created_at < ?
       AND o.status IN ('open','preparing','ready')
     ORDER BY o.created_at ASC`,
    dayBounds(0).start, dayBounds(0).end
  );
}

export function inventoryList() {
  return all('SELECT * FROM inventory ORDER BY (stock * 1.0 / nullif(min_stock,0)) ASC');
}

export function tablesList() {
  return all(
    `SELECT t.*, o.code AS order_code, o.total AS order_total
     FROM tables t LEFT JOIN orders o ON o.table_id = t.id AND o.status IN ('open','preparing','ready')
     ORDER BY t.id`
  );
}

export function kitchenTickets() {
  return all(
    `SELECT o.*, c.name AS customer, c.name_en AS customer_en, t.code AS table_code
     FROM orders o
     LEFT JOIN customers c ON c.id = o.customer_id
     LEFT JOIN tables t ON t.id = o.table_id
     WHERE o.status IN ('open','preparing') AND o.created_at >= ? AND o.created_at < ?
     ORDER BY o.created_at ASC`,
    dayBounds(0).start, dayBounds(0).end
  );
}

export function customerPortal(customerId) {
  const customer = one('SELECT * FROM customers WHERE id = ?', customerId);
  const active = one(
    `SELECT * FROM orders WHERE customer_id = ? AND status IN ('open','preparing','ready') ORDER BY created_at DESC LIMIT 1`,
    customerId
  );
  const last = one(
    `SELECT * FROM orders WHERE customer_id = ? AND status = 'delivered' ORDER BY created_at DESC LIMIT 1`,
    customerId
  );
  const activeItems = active ? orderItems(active.id) : [];
  const lastItems = last ? orderItems(last.id) : [];
  const cart = all(
    `SELECT ci.*, mi.name, mi.price, mi.emoji, mi.photo FROM cart_items ci
     JOIN menu_items mi ON mi.id = ci.menu_item_id WHERE ci.customer_id = ? ORDER BY ci.id`,
    customerId
  );
  const cartTotal = cart.reduce((acc, c) => acc + c.price * c.qty, 0);
  return { customer, active, activeItems, last, lastItems, cart, cartTotal };
}

export function courierPortal(courierId) {
  const courier = one('SELECT * FROM couriers WHERE id = ?', courierId);
  const current = one(
    `SELECT o.*, c.name AS customer, c.name_en AS customer_en, c.phone AS customer_phone
     FROM orders o LEFT JOIN customers c ON c.id = o.customer_id
     WHERE o.courier_id = ? AND o.status IN ('open','preparing','ready') AND o.channel = 'delivery'
     ORDER BY o.created_at ASC LIMIT 1`,
    courierId
  );
  const done = all(
    `SELECT * FROM orders WHERE courier_id = ? AND status = 'delivered' AND created_at >= ? AND created_at < ?
     ORDER BY created_at DESC LIMIT 6`,
    courierId, dayBounds(0).start, dayBounds(0).end
  );
  const stats = one(
    `SELECT count(*) AS runs, coalesce(sum(total),0) AS collected FROM orders
     WHERE courier_id = ? AND status = 'delivered' AND created_at >= ? AND created_at < ?`,
    courierId, dayBounds(0).start, dayBounds(0).end
  );
  return { courier, current, items: current ? orderItems(current.id) : [], done, stats };
}

export function reportsData() {
  return {
    series: dailySeries(14),
    categories: salesByCategory(),
    hourly: hourlySeries(),
    payments: paymentSplit(),
    channels: channelSplit(),
    top: topItems(6),
    statuses: statusBreakdown(),
    month: one(
      `SELECT count(*) AS orders, coalesce(sum(subtotal),0) AS sales FROM orders
       WHERE created_at >= ? AND status != 'cancelled'`,
      new Date(new Date().getFullYear(), new Date().getMonth(), 1).toISOString()
    ),
  };
}

export function staffList() {
  return all('SELECT * FROM users ORDER BY id');
}


export function menuItemById(id) {
  return one(
    `SELECT mi.*, c.name AS category, c.name_en AS category_en
     FROM menu_items mi LEFT JOIN categories c ON c.id = mi.category_id
     WHERE mi.id = ?`,
    id
  );
}

// What points at this dish. Order lines are the reason a dish cannot simply be
// removed: an order line pointing at a dish that no longer exists is worse than
// the dish staying, so the delete refuses and names them instead.
export function menuItemRefs(id) {
  return all(
    `SELECT o.code AS label, o.created_at AS created_at, oi.qty AS qty
     FROM order_items oi JOIN orders o ON o.id = oi.order_id
     WHERE oi.menu_item_id = ?
     ORDER BY o.created_at DESC LIMIT 8`,
    id
  );
}

export function countMenuItemRefs(id) {
  return one('SELECT count(*) AS n FROM order_items WHERE menu_item_id = ?', id).n;
}


export function userById(id) {
  return one('SELECT * FROM users WHERE id = ?', id);
}

export function userByEmail(email) {
  return one('SELECT * FROM users WHERE lower(email) = lower(?)', String(email || '').trim());
}

export function countAdmins() {
  return one("SELECT count(*) AS n FROM users WHERE role = 'admin'").n;
}

export function insertUser({ name, email, passwordHash, role, jobTitle }) {
  const info = run(
    'INSERT INTO users (name, name_en, email, password_hash, role, job_title, job_title_en, phone, courier_id, customer_id) VALUES (?, ?, ?, ?, ?, ?, ?, ?, NULL, NULL)',
    name, '', email, passwordHash, role, jobTitle, '', ''
  );
  return Number(info.lastInsertRowid);
}
