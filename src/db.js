import { CUSTOMER_EN, COURIER_EN, CITY_EN, ADDRESS_EN, ZONE_EN, VEHICLE_EN, UNIT_EN, INVENTORY_EN, SUPPLIER_EN } from './seed-en.js';
import { DatabaseSync } from 'node:sqlite';
import { toCode, toChannel, CHANNELS, ORDER_STATUS, TABLE_STATUS } from './status.js';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const ROOT = path.resolve(__dirname, '..');
const DB_DIR = path.join(ROOT, 'data');
export const DB_PATH = process.env.MAT3AMY_DB || path.join(DB_DIR, 'mat3amy.db');

fs.mkdirSync(DB_DIR, { recursive: true });

export const db = new DatabaseSync(DB_PATH);

db.exec('PRAGMA journal_mode = WAL;');
db.exec('PRAGMA foreign_keys = ON;');

export const SCHEMA = `
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL,
  name_en TEXT NOT NULL DEFAULT '',
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('admin','staff','customer')),
  job_title TEXT NOT NULL,
  job_title_en TEXT NOT NULL DEFAULT '',
  phone TEXT NOT NULL DEFAULT '',
  courier_id INTEGER,
  customer_id INTEGER
);

CREATE TABLE IF NOT EXISTS categories (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL,
  name_en TEXT NOT NULL DEFAULT '',
  emoji TEXT NOT NULL,
  sort INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS menu_items (
  id INTEGER PRIMARY KEY,
  category_id INTEGER NOT NULL REFERENCES categories(id),
  name TEXT NOT NULL,
  name_en TEXT NOT NULL DEFAULT '',
  description TEXT NOT NULL DEFAULT '',
  description_en TEXT NOT NULL DEFAULT '',
  price REAL NOT NULL,
  cost REAL NOT NULL DEFAULT 0,
  photo TEXT NOT NULL DEFAULT '',
  emoji TEXT NOT NULL DEFAULT '',
  prep_minutes INTEGER NOT NULL DEFAULT 12,
  active INTEGER NOT NULL DEFAULT 1,
  sold_today INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS customers (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL,
  name_en TEXT NOT NULL DEFAULT '',
  phone TEXT NOT NULL,
  city TEXT NOT NULL,
  city_en TEXT NOT NULL DEFAULT '',
  address TEXT NOT NULL,
  address_en TEXT NOT NULL DEFAULT '',
  orders_count INTEGER NOT NULL DEFAULT 0,
  loyalty_points INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS couriers (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL,
  name_en TEXT NOT NULL DEFAULT '',
  phone TEXT NOT NULL,
  zone TEXT NOT NULL,
  zone_en TEXT NOT NULL DEFAULT '',
  vehicle TEXT NOT NULL,
  vehicle_en TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL CHECK (status IN ('available','on_run')),
  rating REAL NOT NULL DEFAULT 4.7,
  delivered_today INTEGER NOT NULL DEFAULT 0,
  collected_today REAL NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS tables (
  id INTEGER PRIMARY KEY,
  code TEXT NOT NULL,
  seats INTEGER NOT NULL,
  zone TEXT NOT NULL,
  zone_en TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS orders (
  id INTEGER PRIMARY KEY,
  code TEXT NOT NULL UNIQUE,
  channel TEXT NOT NULL,
  customer_id INTEGER REFERENCES customers(id),
  table_id INTEGER REFERENCES tables(id),
  courier_id INTEGER REFERENCES couriers(id),
  status TEXT NOT NULL,
  items_count INTEGER NOT NULL,
  subtotal REAL NOT NULL,
  fee REAL NOT NULL DEFAULT 0,
  total REAL NOT NULL,
  address TEXT NOT NULL DEFAULT '',
  address_en TEXT NOT NULL DEFAULT '',
  note TEXT NOT NULL DEFAULT '',
  payment TEXT NOT NULL DEFAULT 'cash',
  created_at TEXT NOT NULL,
  delivered_at TEXT
);

CREATE TABLE IF NOT EXISTS order_items (
  id INTEGER PRIMARY KEY,
  order_id INTEGER NOT NULL REFERENCES orders(id),
  menu_item_id INTEGER NOT NULL REFERENCES menu_items(id),
  name TEXT NOT NULL,
  name_en TEXT NOT NULL DEFAULT '',
  qty INTEGER NOT NULL,
  price REAL NOT NULL
);

CREATE TABLE IF NOT EXISTS inventory (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL,
  name_en TEXT NOT NULL DEFAULT '',
  unit TEXT NOT NULL,
  unit_en TEXT NOT NULL DEFAULT '',
  stock REAL NOT NULL,
  min_stock REAL NOT NULL,
  cost REAL NOT NULL,
  supplier TEXT NOT NULL,
  supplier_en TEXT NOT NULL DEFAULT '',
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS pos_cart (
  id INTEGER PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id),
  menu_item_id INTEGER NOT NULL REFERENCES menu_items(id),
  qty INTEGER NOT NULL DEFAULT 1,
  UNIQUE (user_id, menu_item_id)
);

CREATE TABLE IF NOT EXISTS cart_items (
  id INTEGER PRIMARY KEY,
  customer_id INTEGER NOT NULL REFERENCES customers(id),
  menu_item_id INTEGER NOT NULL REFERENCES menu_items(id),
  qty INTEGER NOT NULL DEFAULT 1,
  UNIQUE (customer_id, menu_item_id)
);

CREATE TABLE IF NOT EXISTS settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL,
  value_en TEXT NOT NULL DEFAULT ''
);

CREATE INDEX IF NOT EXISTS idx_orders_created ON orders(created_at);
CREATE INDEX IF NOT EXISTS idx_orders_status ON orders(status);
CREATE INDEX IF NOT EXISTS idx_order_items_order ON order_items(order_id);
CREATE INDEX IF NOT EXISTS idx_menu_cat ON menu_items(category_id);
`;

db.exec(SCHEMA);

export function one(sql, ...params) {
  return db.prepare(sql).get(...params);
}

export function all(sql, ...params) {
  return db.prepare(sql).all(...params);
}

export function run(sql, ...params) {
  return db.prepare(sql).run(...params);
}

export function getSetting(key, fallback = '') {
  const row = one('SELECT value FROM settings WHERE key = ?', key);
  return row ? row.value : fallback;
}

// Settings are seeded content, so they carry their own English rather than
// being translated word by word at render time.
export function setting(lang, key, fallback = '') {
  const row = one('SELECT value, value_en FROM settings WHERE key = ?', key);
  if (!row) return fallback;
  return (lang === 'en' && row.value_en) || row.value;
}

export function isSeeded() {
  const table = one("SELECT count(*) AS n FROM sqlite_master WHERE type='table' AND name='orders'");
  if (!table || table.n === 0) return false;
  return one('SELECT count(*) AS n FROM orders').n > 0;
}

// ---- status codes ---------------------------------------------------------
// Rows written before this change hold Arabic labels. Map the ones we know and
// leave anything else untouched and logged: coercing an unknown status would
// turn a delivered order into an open one without anyone noticing.
export function migrateStatusCodes({ log = true } = {}) {
  let moved = 0;
  const unknown = [];
  for (const [table, allowed] of [['orders', ORDER_STATUS], ['tables', TABLE_STATUS]]) {
    const rows = db.prepare(`SELECT id, status FROM ${table} WHERE status IS NOT NULL`).all();
    for (const row of rows) {
      const code = toCode(row.status);
      if (code === row.status) {
        if (!allowed.includes(code)) unknown.push(`${table}#${row.id}=${row.status}`);
        continue;
      }
      if (!allowed.includes(code)) { unknown.push(`${table}#${row.id}=${row.status}`); continue; }
      db.prepare(`UPDATE ${table} SET status = ? WHERE id = ?`).run(code, row.id);
      moved += 1;
    }
  }
  if (log) {
    console.log(`[status] rewrote ${moved} rows to codes` + (unknown.length ? `; left ${unknown.length} unrecognised: ${unknown.slice(0, 5).join(', ')}` : ''));
  }
  return { moved, unknown };
}

migrateStatusCodes();

export function migrateChannels({ log = true } = {}) {
  let moved = 0;
  const unknown = [];
  const rows = db.prepare('SELECT id, channel FROM orders WHERE channel IS NOT NULL').all();
  for (const row of rows) {
    const code = toChannel(row.channel);
    if (code === row.channel) {
      if (!CHANNELS.includes(code)) unknown.push(`orders#${row.id}=${row.channel}`);
      continue;
    }
    if (!CHANNELS.includes(code)) { unknown.push(`orders#${row.id}=${row.channel}`); continue; }
    db.prepare('UPDATE orders SET channel = ? WHERE id = ?').run(code, row.id);
    moved += 1;
  }
  if (log) {
    console.log(`[channel] rewrote ${moved} rows to codes` + (unknown.length ? `; left ${unknown.length} unrecognised` : ''));
  }
  return { moved, unknown };
}

migrateChannels();

// Seeded people carry their own English name and role rather than being
// translated word by word at render time. Older databases get the columns here.
export function migrateUserEn({ log = true } = {}) {
  const cols = db.prepare('PRAGMA table_info(users)').all().map((c) => c.name);
  let added = 0;
  if (!cols.includes('name_en')) {
    db.exec("ALTER TABLE users ADD COLUMN name_en TEXT NOT NULL DEFAULT ''");
    added++;
  }
  if (!cols.includes('job_title_en')) {
    db.exec("ALTER TABLE users ADD COLUMN job_title_en TEXT NOT NULL DEFAULT ''");
    added++;
  }
  const seeded = [
    ['admin@mat3amy.app', 'Hany El Sherif', 'Restaurant manager'],
    ['staff@mat3amy.app', 'Ahmed Fathy', 'Delivery courier'],
    ['customer@mat3amy.app', 'Mona Khaled', 'Customer'],
  ];
  for (const [email, nameEn, jobEn] of seeded) {
    db.prepare("UPDATE users SET name_en = ?, job_title_en = ? WHERE email = ? AND (name_en = '' OR job_title_en = '')").run(nameEn, jobEn, email);
  }
  if (log && added) console.log(`[migrate] users: added ${added} English column(s)`);
  return added;
}

migrateUserEn();

// An order line keeps the name the dish was sold under, in both languages, so
// an English console never has to translate a row at render time.
export function migrateOrderItemEn({ log = true } = {}) {
  const cols = db.prepare('PRAGMA table_info(order_items)').all().map((c) => c.name);
  if (!cols.includes('name_en')) {
    db.exec("ALTER TABLE order_items ADD COLUMN name_en TEXT NOT NULL DEFAULT ''");
  }
  const filled = db.prepare(`UPDATE order_items SET name_en = coalesce((SELECT m.name_en FROM menu_items m WHERE m.id = order_items.menu_item_id), '') WHERE name_en = ''`).run();
  if (log && filled.changes) console.log(`[migrate] order_items: filled ${filled.changes} English name(s)`);
  return filled.changes;
}

migrateOrderItemEn();

// A database created before these columns existed still holds the seed content
// in Arabic. Fill the English form only where the Arabic value is one we
// shipped, and only where the column is still empty: a real customer, courier,
// table or stock item typed by the restaurant is never in these maps, so it is
// never rewritten. Running it twice changes nothing the second time.
export function migrateSeedEn({ log = true } = {}) {
  const cols = (table) => db.prepare(`PRAGMA table_info(${table})`).all().map((c) => c.name);
  const add = (table, col) => {
    if (!cols(table).includes(col)) db.exec(`ALTER TABLE ${table} ADD COLUMN ${col} TEXT NOT NULL DEFAULT ''`);
  };
  for (const [t, c] of [
    ['customers', 'name_en'], ['customers', 'city_en'], ['customers', 'address_en'],
    ['couriers', 'name_en'], ['couriers', 'zone_en'], ['couriers', 'vehicle_en'],
    ['inventory', 'name_en'], ['inventory', 'unit_en'], ['inventory', 'supplier_en'],
    ['tables', 'zone_en'],
  ]) add(t, c);

  let filled = 0;
  const fill = (table, matchCol, enCol, map) => {
    const stmt = db.prepare(`UPDATE ${table} SET ${enCol} = ? WHERE ${matchCol} = ? AND (${enCol} IS NULL OR ${enCol} = '')`);
    for (const [ar, en] of Object.entries(map)) filled += stmt.run(en, ar).changes;
  };
  fill('customers', 'name', 'name_en', CUSTOMER_EN);
  fill('customers', 'city', 'city_en', CITY_EN);
  fill('customers', 'address', 'address_en', ADDRESS_EN);
  fill('couriers', 'name', 'name_en', COURIER_EN);
  fill('couriers', 'zone', 'zone_en', ZONE_EN);
  fill('couriers', 'vehicle', 'vehicle_en', VEHICLE_EN);
  fill('inventory', 'name', 'name_en', INVENTORY_EN);
  fill('inventory', 'unit', 'unit_en', UNIT_EN);
  fill('inventory', 'supplier', 'supplier_en', SUPPLIER_EN);
  fill('tables', 'zone', 'zone_en', ZONE_EN);
  if (!cols('orders').includes('address_en')) db.exec("ALTER TABLE orders ADD COLUMN address_en TEXT NOT NULL DEFAULT ''");
  fill('orders', 'address', 'address_en', ADDRESS_EN);
  if (log && filled) console.log(`[migrate] seeded content: filled ${filled} English value(s)`);
  return filled;
}

migrateSeedEn();

// Courier status used to be stored as its own Arabic label. Map it once, log
// anything unrecognised instead of guessing, and leave it alone after that.
export function migrateCourierStatus({ log = true } = {}) {
  const map = { 'متاح': 'available', 'في طلب': 'on_run' };
  let changed = 0;
  for (const [ar, code] of Object.entries(map)) {
    changed += db.prepare('UPDATE couriers SET status = ? WHERE status = ?').run(code, ar).changes;
  }
  const known = db.prepare("SELECT DISTINCT status FROM couriers").all().map((r) => r.status);
  const unknown = known.filter((v) => !['available', 'on_run'].includes(v));
  if (log && unknown.length) console.log('[migrate] couriers: unrecognised status left untouched:', unknown.join(', '));
  if (log && changed) console.log(`[migrate] couriers: ${changed} status label(s) mapped to codes`);
  return changed;
}

migrateCourierStatus();

// Payment method is a code too. Old rows hold the Arabic label; map them once
// and leave anything unrecognised alone so a real value is never overwritten.
export function migratePayments({ log = true } = {}) {
  const map = { 'كاش': 'cash', 'فيزا': 'card', 'محفظة': 'wallet' };
  let changed = 0;
  for (const [ar, code] of Object.entries(map)) {
    changed += db.prepare('UPDATE orders SET payment = ? WHERE payment = ?').run(code, ar).changes;
  }
  const known = db.prepare('SELECT DISTINCT payment FROM orders').all().map((r) => r.payment);
  const unknown = known.filter((v) => !['cash', 'card', 'wallet'].includes(v));
  if (log && unknown.length) console.log('[migrate] orders: unrecognised payment left untouched:', unknown.join(', '));
  if (log && changed) console.log(`[migrate] orders: ${changed} payment label(s) mapped to codes`);
  return changed;
}

migratePayments();

// The demo-data line is gone from the product, so a database that already
// carries it loses it on the next boot. Idempotent and narrow: only the exact
// strings we used to ship are cleared.
export function migrateDemoNote({ log = true } = {}) {
  const rows = db.prepare("SELECT key, value FROM settings WHERE key = 'footer_note'").all();
  let cleared = 0;
  for (const r of rows) {
    if (/بيانات تجريبية|Demo data/i.test(String(r.value || ''))) {
      db.prepare("UPDATE settings SET value = '', value_en = '' WHERE key = 'footer_note'").run();
      cleared += 1;
    }
  }
  if (log && cleared) console.log('[migrate] settings: cleared the demo-data line');
  return cleared;
}

migrateDemoNote();
