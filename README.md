# Mat3amy OS · مطعمي أو إس

نظام تشغيل مطاعم عربي (RTL) من المنيو لحد تسليم الطلب: صفحة تعريفية، لوحة تحكم للمطعم، وتطبيقين للموبايل — تطبيق المندوب وتطبيق العميل — على قاعدة بيانات SQLite ببيانات تجريبية جاهزة.

An Arabic-first (RTL) restaurant management system: landing page, restaurant dashboard, courier app and customer app, backed by a real SQLite database seeded with demo data.

![Landing page](docs/screenshots/01-landing.png)

## الشاشات · Screens

| Route | Screen |
| --- | --- |
| `/` | صفحة تعريفية: هيرو، كروت KPI، رسم بياني، كروت المنيو، مميزات، خطوات، أسعار |
| `/login` | تسجيل الدخول + ثلاثة حسابات تجريبية بضغطة واحدة |
| `/app` | لوحة التحكم: طلب مفتوح، المبيعات، متوسط الطلب، أداء ١٤ يوم، آخر النشاط |
| `/app/menu` | المنيو: ٧ أقسام و٢٩ صنف بالسعر والتكلفة والهامش + إضافة صنف |
| `/app/qr` | QR Menu: معاينة المنيو على الموبايل وروابط كل طاولة |
| `/app/pos` | الكاشير: اختيار الأصناف، سلة، تأكيد الطلب |
| `/app/kitchen` | المطبخ: تذاكر جديدة / في التحضير / جاهزة وتحديث الحالة |
| `/app/orders` | الطلبات: فلترة بالحالة، بحث، تغيير حالة الطلب |
| `/app/tables` | الطاولات: ٢٠ طاولة في ٣ مناطق وحالة كل طاولة |
| `/app/inventory` | المخزون: ١٨ صنف، الحد الأدنى، توريد بضغطة |
| `/app/delivery` | التوصيل: طلبات مستنية مندوب، تعيين مندوب، تحصيل |
| `/app/customers` | العملاء: ٤٠ عميل، الطلبات ونقاط الولاء |
| `/app/reports` | تقارير: مبيعات ١٤ يوم، الأقسام، الساعات، طرق الدفع، أفضل الأصناف |
| `/app/settings` | الإعدادات: بيانات المطعم، المستخدمين، الصلاحيات |
| `/m/courier` | تطبيق المندوب: الطلب الحالي، الخريطة، التحصيل، تم التسليم |
| `/m/customer` | تطبيق العميل: اطلب، السلة، تتبع الطلب، نقاط الولاء |
| `/m/menu?table=T7` | المنيو الرقمي العام (رابط الطاولة) |

## حسابات التجربة · Demo accounts

| الدور | البريد | كلمة المرور | يفتح |
| --- | --- | --- | --- |
| مدير | `admin@mat3amy.app` | `admin1234` | لوحة التحكم الكاملة `/app` |
| مندوب | `staff@mat3amy.app` | `staff1234` | تطبيق المندوب `/m/courier` |
| عميل | `customer@mat3amy.app` | `customer1234` | تطبيق العميل `/m/customer` |

من صفحة الدخول اضغط أي حساب لتعبئته، أو استخدم الدخول السريع `/login/demo/admin` و `/login/demo/staff` و `/login/demo/customer`.

## التشغيل · Run

يتطلب Node.js 22.5 أو أحدث (يستخدم `node:sqlite` المدمج). لا توجد أي حزم خارجية — لا `npm install`.

```bash
cd mat3amy-os
npm start                 # http://localhost:3000
```

قاعدة البيانات تُنشأ وتُزرع تلقائيًا في `data/mat3amy.db` عند أول تشغيل.

```bash
npm run seed              # زرع البيانات يدويًا
npm run reset             # حذف القاعدة وإعادة الزرع من جديد
PORT=4000 npm start       # منفذ مختلف
```

## المكدس · Stack

- **Node.js 22** built-in HTTP server (no Express, no framework) — server-side rendered HTML on every request.
- **SQLite** via `node:sqlite` (`DatabaseSync`), file at `data/mat3amy.db`.
- **Zero runtime dependencies** — nothing to install, nothing to build.
- Sessions: HMAC-signed cookie, passwords hashed with `scrypt`.
- Styling: one hand-written CSS file (`public/styles.css`) with one spacing scale, an orange scale (`--o-50` … `--o-900`) and an ink scale (`--n-900` … `--n-600`), RTL-first, grid/flex layouts.
- Fonts: Tajawal (Arabic + Latin) and Noto Color Emoji, self-hosted in `public/fonts`.
- Roles enforced server-side: `admin` → `/app`, `staff` → `/m/courier`, `customer` → `/m/customer`. A courier opening `/app` is redirected to the courier app, and a customer cannot open the dashboard.

## البنية · Project structure

```
server.js              routing, sessions, form handlers, static files
src/db.js              SQLite connection + schema
src/seed.js            demo data (menu, orders, customers, couriers, tables, inventory)
src/queries.js         dashboard/report/portal SQL
src/auth.js            scrypt hashing + signed session cookies
src/format.js          Arabic money/date/time formatting
src/views/layout.js    HTML document, public nav, dashboard shell, inline SVG icons
src/views/landing.js   landing page
src/views/login.js     sign-in page
src/views/admin.js     dashboard, menu, QR menu, POS, kitchen
src/views/ops.js       orders, tables, inventory, delivery, customers, reports, settings
src/views/mobile.js    courier app, customer app, public digital menu
public/styles.css      design system (orange #f97316 / ink #101828)
scripts/screenshot.sh  captures docs screenshots with headless Chrome
```

## البيانات · Data

الجداول: `users`, `categories`, `menu_items`, `orders`, `order_items`, `customers`, `couriers`, `tables`, `inventory`, `cart_items`, `pos_cart`, `settings`.

البيانات التجريبية: ٧ أقسام، ٢٩ صنف، ٤٠ عميل، ٨ مندوبين، ٢٠ طاولة، ١٨ صنف مخزون، و١٣٦ طلب النهاردة + ١٤ يوم تاريخ (حوالي ١٩٠٠ طلب).

كل الأرقام على الشاشات محسوبة من القاعدة نفسها:

- **18 طلب مفتوح** — طلبات النهاردة بحالة «مفتوح / قيد التحضير / جاهز».
- **22,400 ج.م المبيعات** — مجموع `subtotal` لطلبات النهاردة غير الملغية.
- **165 ج.م متوسط الطلب** — 22,400 ÷ 136 طلب.

Mutations are real: تسجيل طلب من الكاشير بيكتب في `orders` و`order_items`، وتغيير حالة الطلب من المطبخ أو شاشة الطلبات بيتحفظ، وتعيين مندوب وتسليم الطلب بيزود تحصيل المندوب، والتوريد بيزود رصيد المخزون، وإضافة صنف من المنيو بتظهر فورًا في الكاشير والمنيو الرقمي، وطلب العميل من تطبيقه بينزل في نفس جدول الطلبات.

## الصور · Photography

كل الصور محفوظة جوه الريبو في `public/img` (إجمالي ~600 كيلوبايت) بصيغة JPEG مضغوطة، ومفيش أي hotlink لموقع خارجي.

مصدر الصور: [Pexels](https://www.pexels.com) بترخيص الاستخدام المجاني (بدون إسناد إلزامي). أرقام الصور:
`15626998` (صالة المطعم)، `27373214` (برجر)، `37658757` (بيتزا مارجريتا)، `12557608` (سلطة سيزر)، `2013798` (لاتيه)، `10445962` (كشري)، `36430089` (شيف في المطبخ)، `9461770` (مندوب توصيل)، `35540044` (مشويات)، `30617168` (طاولة كافيه)، `291528` (تشيز كيك شوكولاتة للحلويات).

صور بقية الأصناف (صورة مستقلة لكل صنف، مفيش صورة متكررة): `28496643`، `7962694`، `31992843`، `4109073`، `9394680`، `38902123`، `28559497`، `36890245`، `8408989`، `33691791`، `6896393`، `31610388`، `34159112`، `2159123`، `6241589`، `844875`، `35020123`، `36228288`، `33755320`، `33213152`، `16824042`، `11710525`، `8880734`.

الصور مستخدمة كأصناف وأماكن في عرض تجريبي، والأسماء والأرقام كلها خيالية.

## الاستجابة · Responsive

اتفحصت الشاشات على 360 و390 و768 و1024 و1440 و1920 بكسل (ملفات `docs/screenshots/r-*.png`): القائمة الجانبية بتتحول لشريط أفقي تحت 900، كروت الـ KPI بتستدير لعمود واحد تحت 760، والجداول الواسعة بتعمل scroll أفقي جوه الكارت.

## ملاحظات · Notes

- بيانات العرض تجريبية، وصفحة الهبوط بتنتهي بعبارة «بيانات تجريبية للعرض.»
- الدخول السريع `/login/demo/<role>` مخصص للعرض فقط؛ عطّله بـ `DISABLE_QUICK_LOGIN=1`.
- غيّر `SESSION_SECRET` في بيئة الإنتاج.
