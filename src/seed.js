import { db, run, one, all } from './db.js';
import { hashPassword } from './auth.js';
import { isoDay } from './format.js';
import { CATEGORY_EN, MENU_EN } from './menu-en.js';
import { CUSTOMER_EN, COURIER_EN, CITY_EN, ADDRESS_EN, ZONE_EN, VEHICLE_EN, UNIT_EN, INVENTORY_EN, SUPPLIER_EN } from './seed-en.js';

// Deterministic PRNG so the demo numbers are identical on every machine.
function rng(seed) {
  let a = seed >>> 0;
  return function next() {
    a += 0x6d2b79f5;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const CATEGORIES = [
  ['برجر', '🍔', 1],
  ['بيتزا', '🍕', 2],
  ['مشويات', '🍖', 3],
  ['سلطات', '🥗', 4],
  ['شرقي', '🍲', 5],
  ['مشروبات', '☕', 6],
  ['حلويات', '🍰', 7],
];

// category, name, description, price, cost, photo, emoji, prep minutes
// every dish has its own photo; no image is shared between two dishes

const MENU = [
  [1, 'برجر كلاسيك', 'لحم بلدي ١٥٠ جم، جبنة شيدر، خس وطماطم وصوص المطعم', 145, 58, '/img/dish-burger.jpg', '🍔', 10],
  [1, 'دبل تشيز برجر', 'قطعتين لحم، شيدر مزدوج، بصل مكرمل', 195, 82, '/img/menu/dbl-cheese.jpg', '🍔', 12],
  [1, 'برجر دجاج كرسبي', 'صدور دجاج مقرمشة وصوص حار خفيف', 165, 62, '/img/menu/chicken-burger.jpg', '🍗', 11],
  [1, 'برجر مشروم', 'لحم مع مشروم سوتيه وجبنة سويسري', 175, 70, '/img/menu/mushroom-burger.jpg', '🍄', 12],
  [2, 'بيتزا مارجريتا', 'عجينة إيطالية، صوص طماطم، موتزاريلا وريحان', 180, 61, '/img/dish-pizza.jpg', '🍕', 14],
  [2, 'بيتزا بيبروني', 'موتزاريلا وبيبروني بقري مدخن', 210, 78, '/img/menu/pepperoni.jpg', '🍕', 14],
  [2, 'بيتزا خضار', 'فلفل ألوان، زيتون، مشروم وذرة', 165, 52, '/img/menu/veg-pizza.jpg', '🍕', 13],
  [2, 'بيتزا فرنكفورت', 'سجق فرنكفورت وجبنة موتزاريلا', 195, 72, '/img/menu/sausage-pizza.jpg', '🌭', 13],
  [3, 'كفتة مشوية', 'كفتة لحم على الفحم مع طحينة وسلطة', 240, 96, '/img/grill.jpg', '🍖', 18],
  [3, 'ريش ضاني', 'ريش ضاني متبلة على الفحم', 320, 148, '/img/menu/lamb-chops.jpg', '🥩', 22],
  [3, 'شيش طاووق', 'صدور دجاج متبلة مع صوص ثوم', 210, 84, '/img/menu/shish.jpg', '🍢', 17],
  [3, 'نصف فرخة مشوية', 'فرخة بلدي على الفحم مع أرز', 260, 110, '/img/menu/half-chicken.jpg', '🍗', 20],
  [4, 'سلطة سيزر', 'خس روماني، بارميزان، كروتون وصوص سيزر', 95, 32, '/img/dish-salad.jpg', '🥗', 7],
  [4, 'سلطة يوناني', 'خيار وطماطم وجبنة فيتا وزيتون', 105, 38, '/img/menu/greek-salad.jpg', '🥙', 7],
  [4, 'سلطة تونة', 'تونة وخضار طازة وصوص ليمون', 110, 42, '/img/menu/tuna-salad.jpg', '🐟', 7],
  [5, 'طبق كشري', 'أرز ومكرونة وعدس وصلصة ودقة', 60, 18, '/img/dish-koshari.jpg', '🍲', 8],
  [5, 'فول وطعمية', 'طبق فول مدمس مع ٤ قطع طعمية', 45, 14, '/img/menu/falafel.jpg', '🥣', 6],
  [5, 'ملوخية بالفراخ', 'ملوخية بلدية مع فرخة وأرز', 95, 38, '/img/menu/molokhia.jpg', '🥬', 12],
  [6, 'لاتيه', 'إسبريسو مزدوج مع حليب مبخر', 70, 16, '/img/dish-latte.jpg', '☕', 4],
  [6, 'كابتشينو', 'إسبريسو مع رغوة حليب كثيفة', 65, 15, '/img/menu/cappuccino.jpg', '☕', 4],
  [6, 'عصير برتقال', 'برتقال طازة معصور في المحل', 45, 14, '/img/menu/orange-juice.jpg', '🍊', 3],
  [6, 'بيبسي', 'زجاجة ٣٣٠ مل مثلجة', 25, 9, '/img/menu/cola.jpg', '🥤', 1],
  [6, 'مياه معدنية', '٦٠٠ مل', 15, 4, '/img/menu/water.jpg', '💧', 1],
  [6, 'شاي', 'شاي مصري بالنعناع', 20, 3, '/img/menu/tea.jpg', '🫖', 3],
  [7, 'أم علي', 'طبق أم علي بالمكسرات', 85, 26, '/img/menu/omali.jpg', '🍮', 8],
  [7, 'تشيز كيك', 'تشيز كيك بصوص التوت', 75, 24, '/img/menu/cheesecake.jpg', '🍰', 5],
  [7, 'براوني', 'براوني شوكولاتة مع آيس كريم', 80, 28, '/img/menu/brownie.jpg', '🍫', 5],
  [4, 'بطاطس مقلية', 'بطاطس مقرمشة مع صوص', 40, 11, '/img/menu/fries.jpg', '🍟', 6],
  [4, 'حلقات بصل', 'حلقات بصل مقرمشة', 45, 13, '/img/menu/onion-rings.jpg', '🧅', 6],
];

const CUSTOMERS = [
  ['منى خالد', '0100 441 2299', 'القاهرة', 'المعادي - شارع 9'],
  ['يوسف علي', '0111 220 8844', 'القاهرة', 'مدينة نصر - عباس العقاد'],
  ['سلمى عبد الرحمن', '0122 771 9900', 'الجيزة', 'الدقي - شارع التحرير'],
  ['محمود فتحي', '0100 665 1122', 'القاهرة', 'مصر الجديدة - الحجاز'],
  ['نور الهدى سمير', '0128 334 5566', 'القاهرة', 'التجمع الخامس - النرجس'],
  ['كريم مصطفى', '0111 889 2200', 'الجيزة', 'المهندسين - جامعة الدول'],
  ['هند إبراهيم', '0106 552 7788', 'القاهرة', 'المعادي - دجلة'],
  ['أحمد جمال', '0127 443 1188', 'القاهرة', 'شبرا - شارع الترعة'],
  ['ملك حسن', '0101 773 4499', 'الإسكندرية', 'سموحة - شارع فوزي معاذ'],
  ['عمر شريف', '0115 220 6633', 'القاهرة', 'وسط البلد - طلعت حرب'],
  ['دعاء ماهر', '0122 998 3311', 'المنصورة', 'شارع الجيش'],
  ['زياد ناصر', '0100 331 7722', 'أسيوط', 'شارع الجمهورية'],
  ['فاطمة السيد', '0128 667 2244', 'طنطا', 'شارع البحر'],
  ['طارق منصور', '0114 552 9900', 'القاهرة', 'حلوان - شارع منصور'],
  ['ريم عبد الله', '0100 909 1144', 'الجيزة', 'الهرم - فيصل'],
  ['حسام الدين', '0122 331 8899', 'القاهرة', 'المقطم - الهضبة الوسطى'],
  ['سارة ياسر', '0111 667 3322', 'القاهرة', 'الزمالك - شارع البرازيل'],
  ['بلال أشرف', '0106 442 7711', 'الإسكندرية', 'العجمي - البيطاش'],
  ['إيمان صابر', '0127 883 4455', 'القاهرة', 'العبور - الحي الأول'],
  ['محمد عاطف', '0100 774 2211', 'القاهرة', 'عين شمس - أحمد عصمت'],
  ['أسماء رفعت', '0115 998 6644', 'الجيزة', 'إمبابة - شارع الوحدة'],
  ['خالد سمير', '0101 220 9933', 'القاهرة', 'مدينتي - البنفسج'],
  ['مي عبد العزيز', '0128 550 1177', 'القاهرة', 'الشيخ زايد - الحي الأول'],
  ['عمرو حسن', '0114 330 8822', 'أسيوط', 'الوليدية - شارع النيل'],
  ['نهى فؤاد', '0100 118 7744', 'القاهرة', 'المعادي - زهراء المعادي'],
  ['أيمن رشاد', '0122 660 3311', 'القاهرة', 'المرج - شارع الترعة'],
  ['سهام كمال', '0111 442 8899', 'الجيزة', 'العجوزة - شارع النيل'],
  ['وليد نبيل', '0106 771 2200', 'القاهرة', 'الرحاب - المرحلة الأولى'],
  ['هالة ممدوح', '0127 220 5544', 'الإسكندرية', 'سيدي جابر - شارع مصطفى كامل'],
  ['شريف عادل', '0100 552 6633', 'القاهرة', 'التحرير - عبد المنعم رياض'],
  ['دينا ماهر', '0115 880 2211', 'القاهرة', 'المعادي - كورنيش النيل'],
  ['ياسر عبد الله', '0101 990 4433', 'الجيزة', 'فيصل - شارع الملك'],
  ['أمنية سامي', '0128 330 6677', 'القاهرة', 'القاهرة الجديدة - الرحاب'],
  ['باسم حنا', '0114 220 5511', 'أسيوط', 'شارع يسري راغب'],
  ['رنا طارق', '0100 660 8899', 'القاهرة', 'مدينة نصر - مكرم عبيد'],
  ['سيد إبراهيم', '0122 550 7722', 'المنصورة', 'المشاية السفلية'],
  ['لمياء حسن', '0111 330 9944', 'القاهرة', 'شبرا الخيمة - شارع ١٥ مايو'],
  ['مصطفى كامل', '0106 990 3311', 'القاهرة', 'السلام - شارع العروبة'],
  ['هاجر مجدي', '0127 660 4422', 'الجيزة', 'حدائق الأهرام - البوابة الأولى'],
  ['إسلام عاطف', '0100 220 7788', 'القاهرة', 'المعادي - شارع ٢١٦'],
];

const COURIERS = [
  ['أحمد فتحي', '0100 552 8899', 'المعادي', 'موتوسيكل'],
  ['مصطفى سعيد', '0111 990 3344', 'مدينة نصر', 'موتوسيكل'],
  ['كريم عبد الله', '0122 330 7766', 'الدقي', 'سكوتر كهربائي'],
  ['حسن علي', '0100 880 2211', 'مصر الجديدة', 'موتوسيكل'],
  ['طارق سمير', '0128 550 9944', 'التجمع الخامس', 'عربية'],
  ['عمرو إبراهيم', '0114 220 6688', 'المعادي', 'موتوسيكل'],
  ['شادي نبيل', '0106 330 5577', 'الزمالك', 'سكوتر كهربائي'],
  ['رضا محمود', '0127 990 4433', 'حلوان', 'موتوسيكل'],
];

const INVENTORY = [
  ['لحم بلدي مفروم', 'كجم', 42, 20, 380, 'جزارة الأمانة'],
  ['صدور دجاج', 'كجم', 28, 15, 210, 'دواجن النيل'],
  ['جبنة شيدر', 'كجم', 9.5, 12, 260, 'ألبان الصفا'],
  ['موتزاريلا', 'كجم', 14, 10, 240, 'ألبان الصفا'],
  ['عيش برجر', 'كرتونة', 22, 12, 180, 'مخبز الرحمة'],
  ['بطاطس', 'كجم', 65, 30, 32, 'سوق العبور'],
  ['طماطم', 'كجم', 18, 20, 18, 'سوق العبور'],
  ['خس', 'كجم', 6, 8, 22, 'سوق العبور'],
  ['أرز', 'كجم', 80, 40, 28, 'مضارب الشرق'],
  ['مكرونة', 'كجم', 55, 30, 22, 'مضارب الشرق'],
  ['زيت ذرة', 'لتر', 34, 20, 68, 'زيوت النخيل'],
  ['قهوة بن', 'كجم', 7.5, 6, 520, 'بن الأصيل'],
  ['لبن كامل', 'لتر', 46, 30, 34, 'ألبان الصفا'],
  ['بيبسي', 'كرتونة', 18, 10, 145, 'بيبسي مصر'],
  ['مياه معدنية', 'كرتونة', 26, 12, 60, 'نستله'],
  ['كاتشب', 'كرتونة', 5, 6, 220, 'هاينز'],
  ['مايونيز', 'كرتونة', 4, 5, 240, 'هاينز'],
  ['فحم طبيعي', 'شيكارة', 9, 6, 190, 'فحم سيناء'],
];

const CHANNELS = ['delivery', 'delivery', 'delivery', 'dinein', 'pickup'];
const PAYMENTS = ['cash', 'cash', 'card', 'wallet'];

const round2 = (n) => Math.round(n * 100) / 100;

export function seed() {
  db.exec('BEGIN');
  try {
    for (const t of ['cart_items', 'order_items', 'orders', 'menu_items', 'categories', 'inventory', 'tables', 'couriers', 'customers', 'users', 'settings']) {
      db.exec(`DELETE FROM ${t}`);
    }

    const stamp = new Date().toISOString();

    // ---- accounts --------------------------------------------------------
    const users = [
      ['هاني الشريف', 'Hany El Sherif', 'admin@mat3amy.app', 'admin1234', 'admin', 'مدير المطعم', 'Restaurant manager', '0100 445 2211', null, null],
      ['أحمد فتحي', 'Ahmed Fathy', 'staff@mat3amy.app', 'staff1234', 'staff', 'مندوب توصيل', 'Delivery courier', '0100 552 8899', 1, null],
      ['منى خالد', 'Mona Khaled', 'customer@mat3amy.app', 'customer1234', 'customer', 'عميل', 'Customer', '0100 441 2299', null, 1],
    ];
    for (const [name, nameEn, email, password, role, job, jobEn, phone, courierId, customerId] of users) {
      run(
        'INSERT INTO users (name, name_en, email, password_hash, role, job_title, job_title_en, phone, courier_id, customer_id) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
        name, nameEn, email, hashPassword(password), role, job, jobEn, phone, courierId, customerId
      );
    }

    // ---- categories + menu ----------------------------------------------
    for (const [name, emoji, sort] of CATEGORIES) {
      run('INSERT INTO categories (name, name_en, emoji, sort) VALUES (?, ?, ?, ?)', name, CATEGORY_EN[name] || '', emoji, sort);
    }
    for (const [cat, name, desc, price, cost, photo, emoji, prep] of MENU) {
      run(
        'INSERT INTO menu_items (category_id, name, name_en, description, description_en, price, cost, photo, emoji, prep_minutes, active) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)',
        cat, name, (MENU_EN[name] || ['', ''])[0], desc, (MENU_EN[name] || ['', ''])[1], price, cost, photo || '', emoji, prep
      );
    }
    const items = all('SELECT id, name, price, category_id FROM menu_items');
    const byName = (n) => items.find((i) => i.name === n);

    // ---- customers -------------------------------------------------------
    for (let i = 0; i < CUSTOMERS.length; i++) {
      const [name, phone, city, address] = CUSTOMERS[i];
      const r = rng(1000 + i);
      run(
        'INSERT INTO customers (name, name_en, phone, city, city_en, address, address_en, orders_count, loyalty_points, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
        name, CUSTOMER_EN[name] || '', phone, city, CITY_EN[city] || '', address, ADDRESS_EN[address] || '', 3 + Math.floor(r() * 40), i === 0 ? 320 : 40 + Math.floor(r() * 480), stamp
      );
    }

    // ---- couriers --------------------------------------------------------
    for (let i = 0; i < COURIERS.length; i++) {
      const [name, phone, zone, vehicle] = COURIERS[i];
      const r = rng(2000 + i);
      run(
        'INSERT INTO couriers (name, name_en, phone, zone, zone_en, vehicle, vehicle_en, status, rating, delivered_today, collected_today) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
        name, COURIER_EN[name] || '', phone, zone, ZONE_EN[zone] || '', vehicle, VEHICLE_EN[vehicle] || '', i < 5 ? 'available' : 'on_run', round2(4.4 + r() * 0.5), 4 + Math.floor(r() * 12), 600 + Math.floor(r() * 1800)
      );
    }

    // ---- tables ----------------------------------------------------------
    const zones = ['الصالة', 'التراس', 'الحديقة'];
    for (let i = 1; i <= 20; i++) {
      const r = rng(3000 + i);
      const status = r() > 0.55 ? 'busy' : r() > 0.2 ? 'free' : 'reserved';
      run('INSERT INTO tables (code, seats, zone, zone_en, status) VALUES (?, ?, ?, ?, ?)', `T${i}`, i % 4 === 0 ? 6 : i % 2 === 0 ? 4 : 2, zones[i % 3], ZONE_EN[zones[i % 3]] || '', status);
    }

    // ---- inventory -------------------------------------------------------
    for (const [name, unit, stock, minStock, cost, supplier] of INVENTORY) {
      run(
        'INSERT INTO inventory (name, name_en, unit, unit_en, stock, min_stock, cost, supplier, supplier_en, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
        name, INVENTORY_EN[name] || '', unit, UNIT_EN[unit] || '', stock, minStock, cost, supplier, SUPPLIER_EN[supplier] || '', stamp
      );
    }

    // ---- orders ----------------------------------------------------------
    const r = rng(424242);
    const pick = (arr) => arr[Math.floor(r() * arr.length)];
    const weighted = items.flatMap((it) => {
      const weight = it.price <= 60 ? 4 : it.price <= 120 ? 3 : it.price <= 200 ? 2 : 1;
      return Array.from({ length: weight }, () => it);
    });

    const TODAY_ORDERS = 136;
    const OPEN_ORDERS = 18;
    const TARGET_SALES = 22400;

    const baskets = [];
    for (let i = 0; i < TODAY_ORDERS; i++) {
      const roll = r();
      const size = roll < 0.5 ? 1 : roll < 0.85 ? 2 : 3;
      const basket = [];
      for (let k = 0; k < size; k++) basket.push(pick(weighted));
      baskets.push(basket);
    }

    // Two orders are fixed so the phone apps show the exact figures in the mockup.
    // Both sit inside the still-open block at the end of the day:
    // index 125 = the customer's live burger order (145), index 128 = courier order 2214 (145 + 180 = 325).
    const CUSTOMER_IDX = 125;
    const COURIER_IDX = 128;
    baskets[CUSTOMER_IDX] = [byName('برجر كلاسيك')];
    baskets[COURIER_IDX] = [byName('برجر كلاسيك'), byName('بيتزا مارجريتا')];
    const fixed = new Set([CUSTOMER_IDX, COURIER_IDX]);

    const sumOf = (basket) => basket.reduce((acc, it) => acc + it.price, 0);
    // the two fixed baskets are added on top of the calibrated figure
    const FIXED_SUM = sumOf(baskets[CUSTOMER_IDX]) + sumOf(baskets[COURIER_IDX]);
    const TARGET_REST = TARGET_SALES - FIXED_SUM;
    const sumAll = () => baskets.reduce((acc, b, i) => (fixed.has(i) ? acc : acc + sumOf(b)), 0);

    let guard = 0;
    while (sumAll() !== TARGET_REST && guard < 60000) {
      guard += 1;
      const idx = Math.floor(r() * baskets.length);
      if (fixed.has(idx)) continue;
      const basket = baskets[idx];
      const slot = Math.floor(r() * basket.length);
      const old = basket[slot];
      const candidate = pick(weighted);
      if (candidate.id === old.id) continue;
      const before = sumAll();
      basket[slot] = candidate;
      const after = sumAll();
      if (Math.abs(TARGET_REST - after) < Math.abs(TARGET_REST - before)) {
        // keep
      } else {
        basket[slot] = old;
      }
    }
    if (sumAll() !== TARGET_REST) throw new Error(`calibration failed at ${sumAll()}`);

    // order times today, spread from 11:00 to now-ish
    const today = isoDay(0);
    const openStatuses = ['open', 'preparing', 'ready'];
    const openPlan = [];
    for (let i = 0; i < OPEN_ORDERS; i++) openPlan.push(openStatuses[i % 3]);

    const insertOrder = ({ code, channel, customerId, tableId, courierId, status, basket, createdAt, deliveredAt, address, payment, freeFee = false }) => {
      const subtotal = sumOf(basket);
      const fee = channel === 'delivery' && !freeFee ? 15 : 0;
      const res = run(
        'INSERT INTO orders (code, channel, customer_id, table_id, courier_id, status, items_count, subtotal, fee, total, address, address_en, note, payment, created_at, delivered_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
        code, channel, customerId, tableId, courierId, status, basket.length, subtotal, fee, subtotal + fee, address, ADDRESS_EN[address] || '', '', payment, createdAt, deliveredAt || null
      );
      const orderId = Number(res.lastInsertRowid);
      for (const it of basket) {
        run('INSERT INTO order_items (order_id, menu_item_id, name, name_en, qty, price) VALUES (?, ?, ?, (SELECT name_en FROM menu_items WHERE id = ?), 1, ?)', orderId, it.id, it.name, it.id, it.price);
      }
      return orderId;
    };

    // Spread today's orders between opening time and now, never into the future.
    const nowLocal = new Date();
    const endMinutes = Math.min(22 * 60 + 30, Math.max(13 * 60, nowLocal.getHours() * 60 + nowLocal.getMinutes()));
    const startMinutes = Math.max(11 * 60, endMinutes - 690);

    // order numbers 2100..2235, with 2214 reserved for the courier's live delivery
    const codes = [];
    let nextCode = 2100;
    for (let i = 0; i < baskets.length; i++) {
      if (nextCode === 2214) nextCode += 1;
      codes.push(String(nextCode));
      nextCode += 1;
    }
    codes[COURIER_IDX] = '2214';

    for (let i = 0; i < baskets.length; i++) {
      const isOpen = i >= baskets.length - OPEN_ORDERS;
      const openIdx = i - (baskets.length - OPEN_ORDERS);
      const status = i === CUSTOMER_IDX ? 'preparing' : i === COURIER_IDX ? 'ready' : isOpen ? openPlan[openIdx] : 'delivered';
      const channel = i === CUSTOMER_IDX || i === COURIER_IDX ? 'delivery' : CHANNELS[Math.floor(r() * CHANNELS.length)];
      // keep customer 1's timeline clean: only the fixed live order belongs to them today
      const customerId = i === CUSTOMER_IDX ? 1 : 2 + Math.floor(r() * (CUSTOMERS.length - 1));
      const customer = one('SELECT * FROM customers WHERE id = ?', customerId);
      const minutes = startMinutes + Math.floor((i / baskets.length) * (endMinutes - startMinutes));
      const created = new Date(`${today}T00:00:00`);
      created.setMinutes(minutes);
      const deliveredAt = status === 'delivered' ? new Date(created.getTime() + (18 + Math.floor(r() * 25)) * 60000).toISOString() : null;
      insertOrder({
        code: codes[i],
        channel,
        customerId,
        tableId: channel === 'dinein' ? 1 + Math.floor(r() * 20) : null,
        courierId: channel === 'delivery' ? (i === COURIER_IDX ? 1 : 1 + Math.floor(r() * 8)) : null,
        status,
        basket: baskets[i],
        createdAt: created.toISOString(),
        deliveredAt,
        address: i === COURIER_IDX ? 'المعادي - شارع 9' : channel === 'delivery' ? customer.address : '',
        payment: PAYMENTS[Math.floor(r() * PAYMENTS.length)],
        freeFee: i === COURIER_IDX,
      });
    }

    // ---- the last 13 days, for the 14-day performance chart --------------
    const historyBaskets = (count) => {
      const out = [];
      for (let i = 0; i < count; i++) {
        const roll = r();
        const size = roll < 0.5 ? 1 : roll < 0.85 ? 2 : 3;
        const basket = [];
        for (let k = 0; k < size; k++) basket.push(pick(weighted));
        out.push(basket);
      }
      return out;
    };

    for (let d = 13; d >= 1; d--) {
      const day = isoDay(-d);
      const weekday = new Date(`${day}T12:00:00`).getDay();
      const base = weekday === 4 || weekday === 5 ? 148 : 118;
      const count = base + Math.floor(r() * 22);
      for (let i = 0; i < count; i++) {
        const basket = historyBaskets(1)[0];
        const channel = CHANNELS[Math.floor(r() * CHANNELS.length)];
        const customerId = 1 + Math.floor(r() * CUSTOMERS.length);
        const customer = one('SELECT * FROM customers WHERE id = ?', customerId);
        const minutes = 11 * 60 + Math.floor((i / count) * 690);
        const created = new Date(`${day}T00:00:00`);
        created.setMinutes(minutes);
        const cancelled = r() < 0.02;
        insertOrder({
          code: `${day.replaceAll('-', '')}${String(i).padStart(3, '0')}`,
          channel,
          customerId,
          tableId: channel === 'dinein' ? 1 + Math.floor(r() * 20) : null,
          courierId: channel === 'delivery' ? 1 + Math.floor(r() * 8) : null,
          status: cancelled ? 'cancelled' : 'delivered',
          basket,
          createdAt: created.toISOString(),
          deliveredAt: cancelled ? null : new Date(created.getTime() + 25 * 60000).toISOString(),
          address: channel === 'delivery' ? customer.address : '',
          payment: PAYMENTS[Math.floor(r() * PAYMENTS.length)],
        });
      }
    }

    // The customer's previous delivered order (بيتزا مارجريتا 180).
    const yesterday = isoDay(-1);
    const prev = new Date(`${yesterday}T20:15:00`);
    insertOrder({
      code: '1988',
      channel: 'delivery',
      customerId: 1,
      tableId: null,
      courierId: 1,
      status: 'delivered',
      basket: [byName('بيتزا مارجريتا')],
      createdAt: prev.toISOString(),
      deliveredAt: new Date(prev.getTime() + 32 * 60000).toISOString(),
      address: 'المعادي - شارع 9',
      payment: 'كاش',
      freeFee: true,
    });

    // ---- sold today per menu item ---------------------------------------
    const todayStart = new Date(`${today}T00:00:00`).toISOString();
    const todayEnd = new Date(new Date(`${today}T00:00:00`).getTime() + 86400000).toISOString();
    db.exec(`
      UPDATE menu_items SET sold_today = coalesce((
        SELECT sum(oi.qty) FROM order_items oi
        JOIN orders o ON o.id = oi.order_id
        WHERE oi.menu_item_id = menu_items.id
          AND o.created_at >= '${todayStart}' AND o.created_at < '${todayEnd}'
          AND o.status != 'cancelled'
      ), 0)
    `);

    // ---- settings --------------------------------------------------------
    const settings = [
      ['restaurant_name', 'مطعم المذاق', 'Mat3amy Restaurant'],
      ['branch', 'فرع المعادي', 'Maadi branch'],
      ['address', 'المعادي - شارع 9، القاهرة', '9 Street, Maadi, Cairo'],
      ['phone', '0100 445 2211', '0100 445 2211'],
      ['hours', 'يوميًا من ١١ ص إلى ١٢ م', 'Daily, 11am to midnight'],
      ['delivery_fee', '15', '15'],
      ['tax_rate', '14', '14'],
    ];
    for (const [k, v, ve] of settings) run('INSERT INTO settings (key, value, value_en) VALUES (?, ?, ?)', k, v, ve || '');

    db.exec('COMMIT');
    const stats = one(
      "SELECT count(*) AS n, coalesce(sum(subtotal),0) AS s FROM orders WHERE created_at >= ? AND created_at < ? AND status != 'cancelled'",
      todayStart, todayEnd
    );
    return { orders: stats.n, sales: stats.s };
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const out = seed();
  console.log(`seeded: ${out.orders} orders today, ${out.sales} EGP`);
}
