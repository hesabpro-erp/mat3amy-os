import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { one, all, run, getSetting, isSeeded } from './src/db.js';import { setting } from './src/db.js';
import { seed } from './src/seed.js';
import { esc, pager } from './src/views/layout.js';
import { verifyPassword, signSession, readSession, hashPassword } from './src/auth.js';
import * as q from './src/queries.js';
import { landingPage } from './src/views/landing.js';
import { loginPage } from './src/views/login.js';
import { resolveLang, translator, pick } from './src/i18n.js';
import { money, num } from './src/format.js';
import { doc } from './src/views/layout.js';
import * as admin from './src/views/admin.js';
import { confirmDeletePage } from './src/views/confirm.js';
import * as ops from './src/views/ops.js';
import { courierAppPage, customerAppPage, publicMenuPage } from './src/views/mobile.js';
import { ORDER_STATUS, TABLE_STATUS, toCode, toChannel, isChannel, toPayment } from './src/status.js';
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PUBLIC_DIR = path.join(__dirname, 'public');
const PORT = Number(process.env.PORT || 3000);

if (!isSeeded()) {
  seed();
  console.log('seeded demo database');
}

const MIME = {
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.ico': 'image/x-icon',
  '.json': 'application/json; charset=utf-8',
};

function parseCookies(header = '') {
  const out = {};
  for (const part of header.split(';')) {
    const idx = part.indexOf('=');
    if (idx > -1) out[part.slice(0, idx).trim()] = decodeURIComponent(part.slice(idx + 1).trim());
  }
  return out;
}

function currentUser(req) {
  const token = parseCookies(req.headers.cookie || '').co_session;
  const session = readSession(token);
  if (!session) return null;
  return one('SELECT * FROM users WHERE id = ?', session.uid) || null;
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let raw = '';
    req.on('data', (chunk) => {
      raw += chunk;
      if (raw.length > 1e6) req.destroy();
    });
    req.on('end', () => resolve(new URLSearchParams(raw)));
    req.on('error', reject);
  });
}

function redirect(res, location, headers = {}) {
  res.writeHead(302, { Location: location, ...headers });
  res.end();
}

function sendHtml(res, html, status = 200) {
  res.writeHead(status, { 'Content-Type': 'text/html; charset=utf-8' });
  res.end(html);
}

function serveStatic(req, res, pathname) {
  const rel = pathname.replace(/^\/+/, '');
  const file = path.join(PUBLIC_DIR, rel);
  if (!file.startsWith(PUBLIC_DIR) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) return false;
  const ext = path.extname(file);
  const body = fs.readFileSync(file);
  res.writeHead(200, {
    'Content-Type': MIME[ext] || 'application/octet-stream',
    'Cache-Control': ext === '.woff2' ? 'public, max-age=31536000, immutable' : 'public, max-age=120',
    'Content-Length': body.length,
  });
  res.end(body);
  return true;
}

function homeFor(user) {
  if (!user) return '/login';
  if (user.role === 'staff') return '/m/courier';
  if (user.role === 'customer') return '/m/customer';
  return '/app';
}

function setSession(user) {
  const token = signSession({ uid: user.id, exp: Date.now() + 1000 * 60 * 60 * 24 * 7 });
  return `co_session=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${60 * 60 * 24 * 7}`;
}

function nextOrderCode() {
  const row = one("SELECT max(cast(code AS integer)) AS m FROM orders WHERE length(code) <= 4 AND code GLOB '[0-9]*'");
  return String((row?.m || 2230) + 1);
}

function posCart(userId) {
  return all(
    `SELECT pc.*, mi.name, mi.price, mi.emoji, mi.photo FROM pos_cart pc
     JOIN menu_items mi ON mi.id = pc.menu_item_id WHERE pc.user_id = ? ORDER BY pc.id`,
    userId
  );
}

function createOrder({ userId, channel, tableId, payment, cart, status = 'open' }) {
  if (!cart.length) return null;
  const subtotal = cart.reduce((a, c) => a + c.price * c.qty, 0);
  const fee = toChannel(channel) === 'delivery' ? 15 : 0;
  const code = nextOrderCode();
  const now = new Date().toISOString();
  const res = run(
    'INSERT INTO orders (code, channel, customer_id, table_id, courier_id, status, items_count, subtotal, fee, total, address, note, payment, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
    code, channel, null, tableId || null, null, status, cart.length, subtotal, fee, subtotal + fee, '', '', payment, now
  );
  const orderId = Number(res.lastInsertRowid);
  for (const c of cart) {
    run('INSERT INTO order_items (order_id, menu_item_id, name, qty, price) VALUES (?, ?, ?, ?, ?)', orderId, c.menu_item_id, c.name, c.qty, c.price);
    run('UPDATE menu_items SET sold_today = sold_today + ? WHERE id = ?', c.qty, c.menu_item_id);
  }
  if (tableId) run("UPDATE tables SET status = 'busy' WHERE id = ?", tableId);
  return { orderId, code };
}

function withItems(rows) {
  return rows.map((r) => ({ ...r, items: q.orderItems(r.id) }));
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
  const pathname = decodeURIComponent(url.pathname);
  const lang = resolveLang(url, req.headers.cookie || '');
  const t = translator(lang);
  const dir = t.dir;
  const msg = url.searchParams.get('msg') || '';
  const err = url.searchParams.get('err') || '';

  if (pathname === '/api/health') {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ ok: true, orders: one('SELECT count(*) AS n FROM orders').n }));
    return;
  }

  if (serveStatic(req, res, pathname)) return;

  // ?lang= sets the language cookie and sends the visitor back to the clean URL
  if (url.searchParams.has('lang')) {
    const clean = new URL(url.href);
    const chosen = clean.searchParams.get('lang');
    clean.searchParams.delete('lang');
    return redirect(res, clean.pathname + (clean.search || ''), {
      'Set-Cookie': `lang=${chosen === 'en' ? 'en' : 'ar'}; Path=/; SameSite=Lax; Max-Age=31536000`,
    });
  }

  const user = currentUser(req);

  try {
    // ---------------------------------------------------------------- public
    if (pathname === '/' && req.method === 'GET') {
      const featured = all(
        `SELECT * FROM menu_items WHERE photo != '' ORDER BY
         CASE name WHEN 'برجر كلاسيك' THEN 1 WHEN 'بيتزا مارجريتا' THEN 2 WHEN 'سلطة سيزر' THEN 3 WHEN 'لاتيه' THEN 4 ELSE 5 END
         LIMIT 4`
      );
      sendHtml(
        res,
        landingPage({ t, lang, dir, kpis: q.todayKpis(), series: q.dailySeries(14), featured, tables: q.tablesList() })
      );
      return;
    }

    if (pathname === '/menu' || pathname === '/m/menu') {
      sendHtml(
        res,
        publicMenuPage({
          t,
          path: pathname + url.search,
          table: url.searchParams.get('table') || '',
          categories: q.menuByCategory(),
          loggedIn: Boolean(user),
        })
      );
      return;
    }

    if (pathname === '/login' && req.method === 'GET') {
      if (user) return redirect(res, homeFor(user));
      sendHtml(res, loginPage({ t, lang, dir, kpis: q.todayKpis(), path: pathname }));
      return;
    }

    if (pathname === '/login' && req.method === 'POST') {
      const body = await readBody(req);
      const email = String(body.get('email') || '').trim().toLowerCase();
      const password = String(body.get('password') || '');
      const found = one('SELECT * FROM users WHERE lower(email) = ?', email);
      if (!found || !verifyPassword(password, found.password_hash)) {
        sendHtml(res, loginPage({ t, lang, dir, kpis: q.todayKpis(), email, path: pathname, error: t('login.bad') }), 401);
        return;
      }
      redirect(res, homeFor(found), { 'Set-Cookie': setSession(found) });
      return;
    }

    if (pathname.startsWith('/login/demo/') && req.method === 'GET') {
      if (process.env.DISABLE_QUICK_LOGIN === '1') return redirect(res, '/login');
      const role = pathname.split('/').pop();
      const target = one('SELECT * FROM users WHERE role = ?', role);
      if (!target) return redirect(res, '/login');
      redirect(res, homeFor(target), { 'Set-Cookie': setSession(target) });
      return;
    }

    if (pathname === '/logout') {
      redirect(res, '/', { 'Set-Cookie': 'co_session=; Path=/; HttpOnly; Max-Age=0' });
      return;
    }

    // ------------------------------------------------------------- dashboard
    if (pathname.startsWith('/app')) {
      if (!user) return redirect(res, `/login?next=${encodeURIComponent(pathname)}`);
      if (user.role !== 'admin') return redirect(res, homeFor(user));

      if (pathname === '/app') {
        sendHtml(
          res,
          admin.dashboardPage({ t, path: pathname + url.search,
            user,
            kpis: q.todayKpis(),
            series: q.dailySeries(14),
            recent: q.recentActivity(4),
            statuses: q.statusBreakdown(),
            channels: q.channelSplit(),
            top: q.topItems(5),
            flash: msg,
          })
        );
        return;
      }

      if (pathname === '/app/menu') {
        sendHtml(res, admin.menuPage({ t, path: pathname + url.search, user, categories: q.menuByCategory(), flash: msg, error: err }));
        return;
      }


      // ---- delete a dish ---------------------------------------------------
      // The confirm page comes first and names the dish. The POST re-checks
      // everything the page showed: a record that order lines point at is
      // refused with a count, a record that is already gone says so instead of
      // reporting a success it did not have.
      const dishDelete = pathname.match(/^\/app\/menu\/(\d+)\/delete$/);
      if (dishDelete) {
        const id = Number(dishDelete[1]);
        const item = q.menuItemById(id);
        if (!item) {
          redirect(res, `/app/menu?err=${encodeURIComponent(t('del.notfound'))}`);
          return;
        }
        const refs = q.menuItemRefs(id);
        const record = {
          label: pick(t.lang, item, 'name'),
          detail: `${t('del.record.dish')} · ${num(item.price)} ${t('adm.egp')} · ${pick(t.lang, item, 'category')}`,
        };
        if (req.method === 'GET') {
          sendHtml(res, confirmDeletePage({
            t,
            path: pathname + url.search,
            user,
            record,
            refs: refs.map((r) => ({ label: `#${r.label}`, detail: `${r.qty} ×` })),
            listHref: '/app/menu',
            action: `/app/menu/${id}/delete`,
          }));
          return;
        }
        if (req.method === 'POST') {
          const count = q.countMenuItemRefs(id);
          if (count > 0) {
            redirect(res, `/app/menu?err=${encodeURIComponent(t('del.blocked.body', { count }))}`);
            return;
          }
          const name = pick(t.lang, item, 'name');
          run('DELETE FROM menu_items WHERE id = ?', id);
          redirect(res, `/app/menu?msg=${encodeURIComponent(t('del.done', { name }))}`);
          return;
        }
      }

      if (pathname === '/app/menu/add' && req.method === 'POST') {
        const body = await readBody(req);
        const name = String(body.get('name') || '').trim();
        const price = Number(body.get('price') || 0);
        if (!name || !price) {
          redirect(res, `/app/menu?err=${encodeURIComponent(t('msg.name.price.required'))}`);
          return;
        }
        run(
          'INSERT INTO menu_items (category_id, name, description, price, cost, photo, emoji, prep_minutes, active) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1)',
          Number(body.get('category_id') || 1),
          name,
          String(body.get('description') || ''),
          price,
          Number(body.get('cost') || Math.round(price * 0.4)),
          '',
          '🍽️',
          Number(body.get('prep') || 10)
        );
        redirect(res, `/app/menu?msg=${encodeURIComponent(t('msg.item.added', { name }))}`);
        return;
      }

      if (pathname === '/app/qr') {
        sendHtml(res, admin.qrPage({ t, path: pathname + url.search, user, categories: q.menuByCategory(), tables: q.tablesList(), flash: msg }));
        return;
      }

      if (pathname === '/app/pos') {
        const cart = posCart(user.id);
        sendHtml(
          res,
          admin.posPage({ t, path: pathname + url.search,
            user,
            categories: q.menuByCategory(),
            cart,
            cartTotal: cart.reduce((a, c) => a + c.price * c.qty, 0),
            tables: q.tablesList(),
            flash: msg,
            error: err,
          })
        );
        return;
      }

      if (pathname === '/app/pos/add' && req.method === 'POST') {
        const body = await readBody(req);
        const itemId = Number(body.get('item_id'));
        const existing = one('SELECT * FROM pos_cart WHERE user_id = ? AND menu_item_id = ?', user.id, itemId);
        if (existing) run('UPDATE pos_cart SET qty = qty + 1 WHERE id = ?', existing.id);
        else run('INSERT INTO pos_cart (user_id, menu_item_id, qty) VALUES (?, ?, 1)', user.id, itemId);
        redirect(res, '/app/pos');
        return;
      }

      if (pathname === '/app/pos/remove' && req.method === 'POST') {
        const body = await readBody(req);
        run('DELETE FROM pos_cart WHERE user_id = ? AND menu_item_id = ?', user.id, Number(body.get('item_id')));
        redirect(res, '/app/pos');
        return;
      }

      if (pathname === '/app/pos/confirm' && req.method === 'POST') {
        const body = await readBody(req);
        const cart = posCart(user.id);
        if (!cart.length) {
          redirect(res, `/app/pos?err=${encodeURIComponent(t('msg.no.items'))}`);
          return;
        }
        const channel = isChannel(body.get('channel')) ? toChannel(body.get('channel')) : 'delivery';
        const order = createOrder({
          userId: user.id,
          channel,
          tableId: Number(body.get('table_id')) || null,
          payment: toPayment(body.get('payment')),
          cart,
          status: 'open',
        });
        run('DELETE FROM pos_cart WHERE user_id = ?', user.id);
        redirect(res, `/app/pos?msg=${encodeURIComponent(t('msg.order.saved', { code: order.code }))}`);
        return;
      }

      if (pathname === '/app/kitchen') {
        sendHtml(res, admin.kitchenPage({ t, path: pathname + url.search, user, tickets: withItems(q.kitchenTickets()), flash: msg }));
        return;
      }

      if (pathname === '/app/kitchen/status' && req.method === 'POST') {
        const body = await readBody(req);
        const status = String(body.get('status'));
        if (['preparing', 'ready', 'delivered'].includes(status)) {
          run('UPDATE orders SET status = ? WHERE id = ?', status, Number(body.get('id')));
        }
        redirect(res, `/app/kitchen?msg=${encodeURIComponent(t('msg.ticket.updated'))}`);
        return;
      }

      if (pathname === '/app/orders') {
        const filters = { status: url.searchParams.get('status') || '', q: url.searchParams.get('q') || '' };
        const pageSize = 60;
        const totalOrders = q.ordersCount(filters);
        const pages = Math.max(1, Math.ceil(totalOrders / pageSize));
        const page = Math.min(Math.max(1, Number(url.searchParams.get('page') || 1) || 1), pages);
        const rows = q.ordersList({ ...filters, limit: pageSize, offset: (page - 1) * pageSize });
        // A status this app does not have is a stale bookmark, not an empty kitchen:
        // it says so instead of reading as "you have no orders".
        const notice = filters.status && !ORDER_STATUS.includes(filters.status) ? t('filter.unknown', { value: filters.status }) : '';
        const kpis = q.todayKpis();
        sendHtml(
          res,
          ops.ordersPage({ t, path: pathname + url.search,
            user,
            rows,
            total: totalOrders,
            notice,
            pagerHtml: pager({ t, path: pathname + url.search, page, pageSize, total: totalOrders }),
            filters,
            stats: {
              orders: kpis.orders,
              open: kpis.open,
              delivered: kpis.delivered,
              deliveredShare: kpis.orders ? Math.round((kpis.delivered / kpis.orders) * 100) : 0,
              prep: 26,
            },
            flash: msg,
          })
        );
        return;
      }

      if (pathname === '/app/orders/status' && req.method === 'POST') {
        const body = await readBody(req);
        const status = String(body.get('status'));
        if (ORDER_STATUS.includes(status)) {
          run('UPDATE orders SET status = ?, delivered_at = ? WHERE id = ?', status, status === 'delivered' ? new Date().toISOString() : null, Number(body.get('id')));
        }
        redirect(res, `/app/orders?msg=${encodeURIComponent(t('msg.order.status', { status: t('st.' + status) }))}`);
        return;
      }

      if (pathname === '/app/tables') {
        sendHtml(res, ops.tablesPage({ t, path: pathname + url.search, user, tables: q.tablesList(), flash: msg }));
        return;
      }

      if (pathname === '/app/tables/status' && req.method === 'POST') {
        const body = await readBody(req);
        const status = String(body.get('status'));
        if (TABLE_STATUS.includes(status)) {
          run('UPDATE tables SET status = ? WHERE id = ?', status, Number(body.get('id')));
        }
        redirect(res, `/app/tables?msg=${encodeURIComponent(t('msg.table.updated'))}`);
        return;
      }

      if (pathname === '/app/inventory') {
        sendHtml(res, ops.inventoryPage({ t, path: pathname + url.search, user, items: q.inventoryList(), flash: msg }));
        return;
      }

      if (pathname === '/app/inventory/restock' && req.method === 'POST') {
        const body = await readBody(req);
        const item = one('SELECT * FROM inventory WHERE id = ?', Number(body.get('id')));
        if (item) {
          run('UPDATE inventory SET stock = stock + ?, updated_at = ? WHERE id = ?', Math.max(5, item.min_stock), new Date().toISOString(), item.id);
          redirect(res, `/app/inventory?msg=${encodeURIComponent(t('msg.stock.added', { name: item.name }))}`);
          return;
        }
        redirect(res, '/app/inventory');
        return;
      }

      if (pathname === '/app/delivery') {
        sendHtml(res, ops.deliveryPage({ t, path: pathname + url.search, user, board: q.deliveryBoard(), couriers: q.couriersList(), flash: msg }));
        return;
      }

      if (pathname === '/app/delivery/assign' && req.method === 'POST') {
        const body = await readBody(req);
        run('UPDATE orders SET courier_id = ? WHERE id = ?', Number(body.get('courier_id')), Number(body.get('id')));
        redirect(res, `/app/delivery?msg=${encodeURIComponent(t('msg.courier.assigned'))}`);
        return;
      }

      if (pathname === '/app/customers') {
        sendHtml(
          res,
          ops.customersPage({ t, path: pathname + url.search,
            user,
            customers: q.customersList(url.searchParams.get('q') || '', { limit: 60, offset: (Math.min(Math.max(1, Number(url.searchParams.get('page') || 1) || 1), Math.max(1, Math.ceil(q.customersCount(url.searchParams.get('q') || '') / 60))) - 1) * 60 }),
            total: q.customersCount(url.searchParams.get('q') || ''),
            pagerHtml: pager({ t, path: pathname + url.search, page: Math.min(Math.max(1, Number(url.searchParams.get('page') || 1) || 1), Math.max(1, Math.ceil(q.customersCount(url.searchParams.get('q') || '') / 60))), pageSize: 60, total: q.customersCount(url.searchParams.get('q') || '') }),
            stats: q.customerStats(),
            query: url.searchParams.get('q') || '',
            flash: msg,
          })
        );
        return;
      }

      if (pathname === '/app/reports') {
        sendHtml(res, ops.reportsPage({ t, path: pathname + url.search, user, data: q.reportsData(), flash: msg }));
        return;
      }

      if (pathname === '/app/settings') {
        const keys = ['restaurant_name', 'branch', 'phone', 'address', 'hours', 'delivery_fee'];
        const settings = Object.fromEntries(keys.map((k) => [k, setting(t.lang, k)]));
        sendHtml(res, ops.settingsPage({ t, path: pathname + url.search, user, settings, staff: q.staffList(), flash: msg }));
        return;
      }


      // ---- team and access -------------------------------------------------
      // Adding a person takes an email, a password and a role. Deleting one has
      // the two guards that keep an administrator from locking the restaurant
      // out of its own console: you cannot delete yourself, and you cannot
      // delete the last administrator.
      if (pathname === '/app/settings/team/add' && req.method === 'POST') {
        const body = await readBody(req);
        const email = String(body.get('email') || '').trim();
        const password = String(body.get('password') || '');
        const role = String(body.get('role') || 'staff');
        const name = String(body.get('name') || '').trim() || email.split('@')[0];
        if (!email || !password || !['admin', 'staff', 'customer'].includes(role)) {
          redirect(res, `/app/settings?err=${encodeURIComponent(t('team.err.fields'))}`);
          return;
        }
        if (q.userByEmail(email)) {
          redirect(res, `/app/settings?err=${encodeURIComponent(t('team.err.exists'))}`);
          return;
        }
        q.insertUser({ name, email, passwordHash: hashPassword(password), role, jobTitle: t('role.' + role) });
        redirect(res, `/app/settings?msg=${encodeURIComponent(t('team.added', { name }))}`);
        return;
      }

      const teamDelete = pathname.match(/^\/app\/settings\/team\/(\d+)\/delete$/);
      if (teamDelete) {
        const id = Number(teamDelete[1]);
        const target = q.userById(id);
        if (!target) {
          redirect(res, `/app/settings?err=${encodeURIComponent(t('del.notfound'))}`);
          return;
        }
        const blocked = target.role === 'admin' && q.countAdmins() <= 1
          ? t('team.err.last.admin')
          : target.id === user.id
            ? t('team.err.self')
            : '';
        if (req.method === 'GET') {
          sendHtml(res, confirmDeletePage({
            t,
            path: pathname + url.search,
            user,
            record: { label: pick(t.lang, target, 'name') || target.email, detail: `${t('role.' + target.role)} · ${target.email}` },
            refs: [],
            blockedReason: blocked,
            listHref: '/app/settings',
            action: `/app/settings/team/${id}/delete`,
          }));
          return;
        }
        if (req.method === 'POST') {
          if (blocked) {
            redirect(res, `/app/settings?err=${encodeURIComponent(blocked)}`);
            return;
          }
          run('DELETE FROM users WHERE id = ?', id);
          redirect(res, `/app/settings?msg=${encodeURIComponent(t('team.deleted', { name: pick(t.lang, target, 'name') || target.email }))}`);
          return;
        }
      }

      if (pathname === '/app/settings/save' && req.method === 'POST') {
        const body = await readBody(req);
        for (const key of ['restaurant_name', 'branch', 'phone', 'address', 'hours', 'delivery_fee']) {
          const value = String(body.get(key) || '').trim();
          if (!value) continue;
          const exists = one('SELECT key FROM settings WHERE key = ?', key);
          if (exists) run('UPDATE settings SET value = ? WHERE key = ?', value, key);
          else run('INSERT INTO settings (key, value) VALUES (?, ?)', key, value);
        }
        redirect(res, `/app/settings?msg=${encodeURIComponent(t('msg.settings.saved'))}`);
        return;
      }

      redirect(res, '/app');
      return;
    }

    // ----------------------------------------------------------- courier app
    if (pathname.startsWith('/m/courier')) {
      if (!user) return redirect(res, `/login?next=${encodeURIComponent(pathname)}`);
      if (user.role !== 'staff') return redirect(res, homeFor(user));

      if (pathname === '/m/courier/deliver' && req.method === 'POST') {
        const body = await readBody(req);
        const orderId = Number(body.get('id'));
        const order = one('SELECT * FROM orders WHERE id = ?', orderId);
        if (order) {
          run("UPDATE orders SET status = 'delivered', delivered_at = ? WHERE id = ?", new Date().toISOString(), orderId);
          run('UPDATE couriers SET delivered_today = delivered_today + 1, collected_today = collected_today + ? WHERE id = ?', order.total, order.courier_id || 1);
          redirect(res, `/m/courier?msg=${encodeURIComponent(t('msg.delivered', { code: order.code, total: String(order.total) }))}`);
          return;
        }
        redirect(res, '/m/courier');
        return;
      }

      const act = pathname === '/m/courier/map' ? 'map' : pathname === '/m/courier/done' ? 'done' : '';
      sendHtml(res, courierAppPage({ user, portal: q.courierPortal(user.courier_id || 1), act, flash: msg, error: err }));
      return;
    }

    // ---------------------------------------------------------- customer app
    if (pathname.startsWith('/m/customer')) {
      if (!user) return redirect(res, `/login?next=${encodeURIComponent(pathname)}`);
      if (user.role !== 'customer') return redirect(res, homeFor(user));
      const customerId = user.customer_id || 1;

      if (pathname === '/m/customer/cart/add' && req.method === 'POST') {
        const body = await readBody(req);
        const itemId = Number(body.get('item_id'));
        const existing = one('SELECT * FROM cart_items WHERE customer_id = ? AND menu_item_id = ?', customerId, itemId);
        if (existing) run('UPDATE cart_items SET qty = qty + 1 WHERE id = ?', existing.id);
        else run('INSERT INTO cart_items (customer_id, menu_item_id, qty) VALUES (?, ?, 1)', customerId, itemId);
        redirect(res, `/m/customer?msg=${encodeURIComponent(t('msg.cart.added'))}`);
        return;
      }

      if (pathname === '/m/customer/checkout' && req.method === 'POST') {
        const portal = q.customerPortal(customerId);
        if (!portal.cart.length) {
          redirect(res, `/m/customer?err=${encodeURIComponent(t('msg.cart.empty'))}`);
          return;
        }
        const subtotal = portal.cart.reduce((a, c) => a + c.price * c.qty, 0);
        const code = nextOrderCode();
        const now = new Date().toISOString();
        const res2 = run(
          'INSERT INTO orders (code, channel, customer_id, table_id, courier_id, status, items_count, subtotal, fee, total, address, note, payment, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
          code, 'delivery', customerId, null, null, 'open', portal.cart.length, subtotal, 15, subtotal + 15, portal.customer.address, '', 'cash', now
        );
        const orderId = Number(res2.lastInsertRowid);
        for (const c of portal.cart) {
          run('INSERT INTO order_items (order_id, menu_item_id, name, qty, price) VALUES (?, ?, ?, ?, ?)', orderId, c.menu_item_id, c.name, c.qty, c.price);
        }
        run('DELETE FROM cart_items WHERE customer_id = ?', customerId);
        run('UPDATE customers SET orders_count = orders_count + 1, loyalty_points = loyalty_points + 10 WHERE id = ?', customerId);
        redirect(res, `/m/customer/track?msg=${encodeURIComponent(t('msg.order.received', { code }))}`);
        return;
      }

      const act = pathname.endsWith('/cart') ? 'cart' : pathname.endsWith('/menu') ? 'menu' : pathname.endsWith('/track') ? 'track' : '';
      sendHtml(
        res,
        customerAppPage({
          user,
          portal: q.customerPortal(customerId),
          act,
          categories: q.menuByCategory(),
          flash: msg,
          error: err,
        })
      );
      return;
    }

    res.writeHead(404, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(
      doc({
        title: `${t('nf.title')} · Mat3amy OS`,
        body: `<div class="notfound"><h1>404</h1><p>${esc(t('nf.sub'))}</p><a class="btn btn-primary" href="/">${esc(t('nf.back'))}</a></div>`,
      })
    );
  } catch (error) {
    console.error(error);
    res.writeHead(500, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(doc({ lang: t.lang, dir: t.dir, title: `${t('err.title')} · Mat3amy OS`, body: `<div class="notfound"><h1>500</h1><p>${esc(t('err.sub'))}</p></div>` }));
  }
});

server.listen(PORT, () => {
  console.log(`Mat3amy OS on http://localhost:${PORT}`);
});
