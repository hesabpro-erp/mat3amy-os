import { getSetting, setting } from '../db.js';
import { pick } from '../i18n.js';

export function esc(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function doc({ lang = 'ar', dir = 'rtl', title, description = '', body, bodyClass = '', head = '' }) {
  return `<!doctype html>
<html lang="${lang}" dir="${dir}">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}" />
<link rel="preload" href="/fonts/Tajawal-700.woff2" as="font" type="font/woff2" crossorigin />
<link rel="stylesheet" href="/styles.css" />
<link rel="icon" href="/favicon.svg" type="image/svg+xml" />
${head}
</head>
<body class="${esc(bodyClass)}">
${body}

<script>
  // Below 900 the sidebar is a drawer: the hamburger opens it, the backdrop or a
  // nav link closes it, and Escape closes it. No horizontal strip of tabs.
  (function () {
    var toggle = document.querySelector('[data-drawer-toggle]');
    var backdrop = document.querySelector('[data-drawer-close]');
    var shell = document.querySelector('.shell');
    if (!toggle || !shell) return;
    function setOpen(open) {
      shell.classList.toggle('drawer-open', open);
      toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
      if (backdrop) backdrop.hidden = !open;
    }
    toggle.addEventListener('click', function () { setOpen(!shell.classList.contains('drawer-open')); });
    if (backdrop) backdrop.addEventListener('click', function () { setOpen(false); });
    shell.querySelectorAll('.side-nav a').forEach(function (a) { a.addEventListener('click', function () { setOpen(false); }); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') setOpen(false); });
  })();

  // Every stacked table cell needs the name of the column it came from. The
  // header row already carries it, so label the cells from the header once,
  // instead of repeating a data-label on hundreds of <td>s in the views.
  (function () {
    var tables = document.querySelectorAll('table.data');
    for (var i = 0; i < tables.length; i++) {
      var heads = tables[i].querySelectorAll('thead th');
      if (!heads.length) continue;
      var rows = tables[i].querySelectorAll('tbody tr');
      for (var r = 0; r < rows.length; r++) {
        var cells = rows[r].children;
        for (var c = 0; c < cells.length && c < heads.length; c++) {
          if (!cells[c].getAttribute('data-label')) {
            cells[c].setAttribute('data-label', (heads[c].textContent || '').trim());
          }
        }
      }
    }
  })();
</script>
</body>
</html>`;
}

const ICONS = {
  burger: '<path d="M4 10a8 8 0 0 1 16 0z"/><path d="M3 13h18"/><path d="M4 16h16v3H4z"/>',
  pizza: '<path d="M12 3l9 17-9-4-9 4z"/><circle cx="10.5" cy="11" r="1"/><circle cx="14" cy="15" r="1"/>',
  dessert: '<path d="M7 20h10l-1-8H8z"/><path d="M12 12V8"/><circle cx="12" cy="6" r="1.8"/>',
  salad: '<path d="M4 12h16a8 8 0 0 1-16 0z"/><path d="M9 8c0-2 2-3 3-1 1-2 3-1 3 1"/>',
  bowl: '<path d="M4 11h16a8 8 0 0 1-16 0z"/><path d="M2.5 11h19"/>',
  cup: '<path d="M6 7h12l-1.5 13h-9z"/><path d="M9 4h6"/>',
  grill: '<path d="M4 5h16"/><path d="M7 5v6a5 5 0 0 0 10 0V5"/><path d="M12 16v5"/>',
  home: '<path d="M4 11l8-7 8 7v9a1 1 0 0 1-1 1h-5v-6H10v6H5a1 1 0 0 1-1-1z"/>',
  menu: '<path d="M4 5h16M4 12h16M4 19h10"/>',
  qr: '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><path d="M14 14h3v3h-3zM20 14v3M17 20h4"/>',
  pos: '<rect x="3" y="4" width="18" height="12" rx="2"/><path d="M7 20h10M12 16v4"/>',
  fire: '<path d="M12 3c3 4 5 6 5 9a5 5 0 0 1-10 0c0-1.6.7-3 2-4.5C10 6.2 11 4.6 12 3z"/>',
  receipt: '<path d="M6 3h12v18l-3-2-3 2-3-2-3 2z"/><path d="M9 8h6M9 12h6"/>',
  table: '<rect x="3" y="6" width="18" height="4" rx="1"/><path d="M6 10v10M18 10v10"/>',
  box: '<path d="M12 3l8 4v10l-8 4-8-4V7z"/><path d="M4 7l8 4 8-4M12 11v10"/>',
  bike: '<circle cx="6" cy="17" r="3"/><circle cx="18" cy="17" r="3"/><path d="M9 17h6l-2-6H8l1-4h3"/>',
  users: '<circle cx="9" cy="8" r="3.4"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0"/><path d="M16 5.2a3.4 3.4 0 0 1 0 6.6M17.5 20a6.6 6.6 0 0 0-2-4.7"/>',
  chart: '<path d="M4 20V4"/><path d="M4 20h16"/><rect x="7" y="12" width="3" height="5"/><rect x="12" y="8" width="3" height="9"/><rect x="17" y="5" width="3" height="12"/>',
  settings: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.9l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-2.9 1.2 2 2 0 1 1-4 0 1.7 1.7 0 0 0-2.9-1.2l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1A1.7 1.7 0 0 0 3 15a2 2 0 1 1 0-4 1.7 1.7 0 0 0 1.4-2.9l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1A1.7 1.7 0 0 0 10 4.6a2 2 0 1 1 4 0 1.7 1.7 0 0 0 2.9 1.2l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1A1.7 1.7 0 0 0 21 11a2 2 0 1 1 0 4z"/>',
  bell: '<path d="M18 8a6 6 0 1 0-12 0c0 6-2 7-2 7h16s-2-1-2-7"/><path d="M10.5 20a2 2 0 0 0 3 0"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
  pin: '<path d="M12 21s7-5.6 7-11a7 7 0 1 0-14 0c0 5.4 7 11 7 11z"/><circle cx="12" cy="10" r="2.5"/>',
  check: '<path d="M4 12l5 5L20 6"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/>',
  cart: '<circle cx="9" cy="20" r="1.6"/><circle cx="18" cy="20" r="1.6"/><path d="M3 4h2l2.5 11h11L21 7H6"/>',
  phone: '<path d="M5 3h3l2 5-2.5 1.5a12 12 0 0 0 6 6L15 13l5 2v3a2 2 0 0 1-2.2 2A17 17 0 0 1 3 5.2A2 2 0 0 1 5 3z"/>',
  arrow: '<path d="M14 6l-6 6 6 6"/>',
  star: '<path d="M12 3l2.7 5.7 6.3.8-4.6 4.3 1.2 6.2L12 17l-5.6 3 1.2-6.2L3 9.5l6.3-.8z"/>',
  truck: '<rect x="2" y="7" width="12" height="9" rx="1"/><path d="M14 10h4l3 3v3h-7"/><circle cx="6" cy="18" r="1.8"/><circle cx="17" cy="18" r="1.8"/>',
  spark: '<path d="M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.5 2.5M15.5 15.5L18 18M18 6l-2.5 2.5M8.5 15.5L6 18"/>',
  bag: '<path d="M6 8h12l1 12H5z"/><path d="M9 8V6a3 3 0 0 1 6 0v2"/>',
  trash: '<path d="M4 7h16"/><path d="M9 7V5h6v2"/><path d="M6 7l1 13h10l1-13"/><path d="M10 11v6M14 11v6"/>',
};

export function icon(name, size = 20) {
  return `<svg class="ico-svg" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name] || ''}</svg>`;
}

export function globeIcon() {
  return `<svg class="globe" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.5 2.6 2.5 15.4 0 18M12 3c-2.5 2.6-2.5 15.4 0 18"/></svg>`;
}

export function brand({ small = false } = {}) {
  return `<span class="brand-mark" aria-hidden="true">${icon('bowl', small ? 15 : 18)}</span><span class="brand-word">Mat3amy<span class="brand-dot">OS</span></span>`;
}

export function langSwitch(t, path) {
  // keep the route and every query parameter, only swap lang
  const raw = String(path || '/');
  const [clean, search = ''] = raw.split('?');
  const params = new URLSearchParams(search);
  params.set('lang', t.other);
  const href = `${clean || '/'}?${params.toString()}`;
  return `<a class="lang-pill" href="${esc(href)}" aria-label="${esc(t('lang.switch'))}">${globeIcon()}<span>${esc(t('lang.switch'))}</span></a>`;
}

export function publicNav({ active = '', t }) {
  const links = [
    ['/', 'nav.home'],
    ['/#menu', 'nav.menu'],
    ['/#orders', 'nav.orders'],
    ['/#tables', 'nav.tables'],
  ];
  return `<header class="nav">
  <div class="nav-inner">
    <a class="brand" href="/" aria-label="Mat3amy OS">${brand()}</a>
    <nav class="nav-links">
      ${links
        .map(([href, key]) => `<a href="${href}"${active === key ? ' class="on"' : ''}>${esc(t(key))}</a>`)
        .join('\n      ')}
    </nav>
    <div class="nav-actions">
      ${langSwitch(t, '/')}
      <a class="btn btn-ghost btn-sm" href="/login">${esc(t('nav.signin'))}</a>
      <a class="btn btn-primary btn-sm" href="/login">${esc(t('nav.demo'))}</a>
    </div>
  </div>
</header>`;
}

export function publicFooter(t) {
  const lang = t.lang;
  const name = setting(lang, 'restaurant_name', 'مطعم المذاق');
  const address = setting(lang, 'address', 'المعادي - شارع 9، القاهرة');
  const phone = setting(lang, 'phone', '0100 445 2211');
  return `<footer class="footer">
  <div class="footer-inner">
    <div class="footer-brand">
      <a class="brand" href="/">${brand()}</a>
      <p>${esc(t('brand.footer.line'))}</p>
      <div class="footer-badges">
        <span>${icon('check', 15)} ${esc(t('foot.badge1'))}</span>
        <span>${icon('check', 15)} ${esc(t('foot.badge2'))}</span>
      </div>
    </div>
    <div>
      <h4>${esc(t('foot.system'))}</h4>
      <ul>
        <li><a href="/#menu">${esc(t('foot.link.menu'))}</a></li>
        <li><a href="/#orders">${esc(t('foot.link.orders'))}</a></li>
        <li><a href="/login">${esc(t('foot.link.login'))}</a></li>
      </ul>
    </div>
    <div>
      <h4>${esc(t('foot.restaurant'))}</h4>
      <ul>
        <li>${esc(name)}</li>
        <li>${esc(address)}</li>
        <li dir="ltr" style="text-align:start">${esc(phone)}</li>
        <li>${esc(t('foot.hours'))}</li>
      </ul>
    </div>
    <div>
      <h4>${esc(t('foot.support'))}</h4>
      <ul>
        <li>${esc(t('foot.link.guide'))}</li>
        <li>${esc(t('foot.link.faq'))}</li>
        <li>${esc(t('foot.link.privacy'))}</li>
        <li>${esc(t('foot.link.contact'))}</li>
      </ul>
    </div>
  </div>
  <div class="note">© 2026 Mat3amy OS</div>
</footer>`;
}

const NAV = [
  ['/app', 'side.home'],
  ['/app/menu', 'side.menu'],
  ['/app/qr', 'side.qr'],
  ['/app/pos', 'side.pos'],
  ['/app/kitchen', 'side.kitchen'],
  ['/app/orders', 'side.orders'],
  ['/app/tables', 'side.tables'],
  ['/app/inventory', 'side.stock'],
  ['/app/delivery', 'side.delivery'],
  ['/app/customers', 'side.customers'],
  ['/app/reports', 'side.reports'],
  ['/app/settings', 'side.settings'],
];

// Every list that can run past its page size gets a pager under it: previous and
// next, the page you are on and how many there are, with every current filter and
// the language carried through the links.
export function pager({ t, path, page, pageSize, total }) {
  const pages = Math.max(1, Math.ceil(Number(total) / Math.max(1, Number(pageSize))));
  if (pages <= 1) return '';
  const cur = Math.min(Math.max(1, Number(page) || 1), pages);
  const href = (n) => {
    const [base, qs = ''] = String(path || '/').split('?');
    const params = new URLSearchParams(qs);
    params.set('page', String(n));
    // the language travels in the link too, not only in the cookie, so a reader
    // paging through a list stays in the language they were reading
    if (t.lang) params.set('lang', t.lang);
    return `${base}?${params.toString()}`;
  };
  // this app's icons carry class="ico-svg", not class="i", so the direction
  // classes have to be added to that name
  const back = icon('arrow', 15).replace('class="ico-svg"', 'class="ico-svg i-back"');
  const off = 'btn btn-outline btn-sm is-disabled';
  const prev = cur > 1
    ? `<a class="btn btn-outline btn-sm" href="${esc(href(cur - 1))}" rel="prev">${back} ${esc(t('pg.prev'))}</a>`
    : `<span class="${off}" aria-disabled="true">${back} ${esc(t('pg.prev'))}</span>`;
  const fwd = icon('arrow', 15).replace('class="ico-svg"', 'class="ico-svg i-fwd"');
  const next = cur < pages
    ? `<a class="btn btn-outline btn-sm" href="${esc(href(cur + 1))}" rel="next">${esc(t('pg.next'))} ${fwd}</a>`
    : `<span class="${off}" aria-disabled="true">${esc(t('pg.next'))} ${fwd}</span>`;
  return `<nav class="pager" aria-label="${esc(t('pg.label'))}">${prev}<span class="pager-count">${esc(t('pg.page', { page: String(cur), pages: String(pages) }))}</span>${next}</nav>`;
}

export function appShell({ t, path = '', user, title, active, content, flash = '', error = '', subtitle = '' }) {
  const shell = `<div class="shell">
  <aside class="sidebar">
    <a class="side-brand" href="/app">${brand()}</a>
    <nav class="side-nav">
      ${NAV.map(
        ([href, key]) => `<a href="${href}" class="${href === active ? 'active' : ''}">${esc(t(key))}</a>`
      ).join('\n      ')}
    </nav>
    <div class="side-foot">
      <div class="who">${esc(pick(t.lang, user, 'name'))}</div>
      <div>${esc(pick(t.lang, user, 'job_title'))}</div>
      <form method="post" action="/logout" style="margin-top:10px">
        <button class="btn btn-sm btn-outline btn-block" type="submit">${esc(t('side.logout'))}</button>
      </form>
    </div>
  </aside>
  <div class="drawer-backdrop" data-drawer-close hidden></div>
  <div class="main">
    <header class="topbar">
      <button class="icon-btn menu-toggle" type="button" aria-label="${esc(t('side.menu'))}" aria-expanded="false" data-drawer-toggle>${icon('menu', 20)}</button>
      <div class="topbar-title">
        <h1>${esc(title)}</h1>
        ${subtitle ? `<span class="topbar-sub">${esc(subtitle)}</span>` : ''}
      </div>
      ${langSwitch(t, path || active)}
      <button class="icon-btn" type="button" title="${esc(t('top.alerts'))}">${icon('bell', 18)}<span class="dot">3</span></button>
      <span class="user-chip"><span class="avatar">${esc(String(pick(t.lang, user, 'name') || '').trim().charAt(0))}</span>${esc(pick(t.lang, user, 'name'))}</span>
    </header>
    <div class="content">
      ${flash ? `<div class="alert alert-ok">${esc(flash)}</div>` : ''}
      ${error ? `<div class="alert alert-error">${esc(error)}</div>` : ''}
      ${content}
    </div>
  </div>
</div>`;
  return doc({ lang: t.lang, dir: t.dir, title: `${title} · Mat3amy OS`, description: title, body: shell });
}


// category icon by category id: the UI uses SVG icons, never emoji
const CAT_ICON = { 1: 'burger', 2: 'pizza', 3: 'dessert', 4: 'salad', 5: 'bowl', 6: 'cup', 7: 'grill' };
export function catIcon(id, size = 16) {
  // A category we have no icon for gets none: thirty identical glyphs read as
  // noise and tell the eye nothing.
  const name = CAT_ICON[id];
  return name ? icon(name, size) : '';
}
