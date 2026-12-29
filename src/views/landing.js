import { doc, publicNav, publicFooter, esc, icon } from './layout.js';
import { money, num, dayMonth } from '../format.js';
import { toCode } from '../status.js';

function heroBars(series, lang) {
  const max = Math.max(...series.map((s) => s.sales), 1);
  return `<div class="mini-bars">
    ${series
      .map((s) => {
        const h = Math.max(12, Math.round((s.sales / max) * 100));
        return `<span style="height:${h}%" title="${esc(dayMonth(s.day, lang))} · ${esc(num(s.sales))} ${lang === 'en' ? 'EGP' : 'ج.م'}"></span>`;
      })
      .join('\n    ')}
  </div>`;
}

function chart(series, t, lang, { height = 190 } = {}) {
  const max = Math.max(...series.map((s) => s.orders), 1);
  return `<div class="chart" style="height:${height}px">
    ${series
      .map((s) => {
        const h = Math.max(6, Math.round((s.orders / max) * 100));
        return `<div class="col">
          <div class="val">${esc(num(s.orders))}</div>
          <div class="bar bar-orange" style="height:${h}%" title="${esc(dayMonth(s.day, lang))} · ${esc(num(s.orders))}"></div>
          <div class="cap">${esc(dayMonth(s.day, lang).split(' ')[lang === 'en' ? 1 : 0])}</div>
        </div>`;
      })
      .join('\n    ')}
  </div>`;
}

const FEATURES = [
  ['menu', 'home.f1.title', 'home.f1.body'],
  ['pos', 'home.f2.title', 'home.f2.body'],
  ['fire', 'home.f3.title', 'home.f3.body'],
  ['bike', 'home.f4.title', 'home.f4.body'],
];

const STEPS = [
  ['home.s1.title', 'home.s1.body'],
  ['home.s2.title', 'home.s2.body'],
  ['home.s3.title', 'home.s3.body'],
];

export function landingPage({ t, lang, dir, kpis, series, featured, tables }) {
  const body = `${publicNav({ t, active: 'nav.home' })}
<main id="top">
  <section class="hero">
    <div class="hero-glow" aria-hidden="true"></div>
    <div class="hero-inner">
      <div class="hero-copy">
        <h1>${esc(t('home.h1')).replace(/\n/g, '<br />')}</h1>
        <p>${esc(t('home.sub'))}</p>
        <div class="hero-actions">
          <a class="btn btn-primary btn-lg" href="/login">${esc(t('home.cta.primary'))}</a>
          <a class="btn btn-ghost btn-lg" href="#orders">${esc(t('home.cta.secondary'))}</a>
        </div>
        <div class="hero-proof">
          <span>${icon('check', 15)} ${esc(t('home.proof1'))}</span>
          <span>${icon('check', 15)} ${esc(t('home.proof2'))}</span>
          <span>${icon('check', 15)} ${esc(t('home.proof3'))}</span>
        </div>
      </div>
      <div class="hero-panel">
        <div class="hero-card">
          <div class="mini-grid">
            <div class="mini-kpi"><div class="v">${num(kpis.open)}</div><div class="l">${esc(t('home.kpi.open'))}</div></div>
            <div class="mini-kpi"><div class="v">${money(kpis.sales, lang, t.lang)}</div><div class="l">${esc(t('home.kpi.sales'))}</div></div>
            <div class="mini-kpi"><div class="v">${money(kpis.avg, lang, t.lang)}</div><div class="l">${esc(t('home.kpi.avg'))}</div></div>
          </div>
          ${heroBars(series.slice(-12), lang)}
        </div>
      </div>
    </div>
    <div class="hero-phone">
      <div class="phone-mock">
        <div class="phone-screen">
          <div class="phone-head"><span>Live orders</span><span class="phone-live">${icon('fire', 14)}</span></div>
          <div class="phone-rows">
            ${featured
              .map(
                (f) => `<div class="phone-row"><span>${esc(f.name_en && lang === 'en' ? f.name_en : f.name)}</span>${f.photo ? `<img class="phone-thumb" src="${esc(f.photo)}" alt="" loading="lazy" />` : `<span class="phone-emoji">${icon('fire', 16)}</span>`}</div>`
              )
              .join('\n            ')}
          </div>
        </div>
      </div>
    </div>
  </section>

  <section class="products-strip" id="menu">
    <div class="strip-inner">
      <div class="strip-cards">
        ${featured
          .map(
            (f) => `<article class="product-card">
          <div class="product-thumb">${
            f.photo ? `<img src="${esc(f.photo)}" alt="${esc(lang === 'en' && f.name_en ? f.name_en : f.name)}" loading="lazy" />` : `<span>${icon('fire', 24)}</span>`
          }</div>
          <h4>${esc(lang === 'en' && f.name_en ? f.name_en : f.name)}</h4>
          <div class="price">${money(f.price, lang, t.lang)}</div>
        </article>`
          )
          .join('\n        ')}
      </div>
    </div>
  </section>

  <section class="section" id="orders">
    <div class="section-head">
      <h2>${esc(t('home.flow.title'))}</h2>
      <p>${esc(t('home.flow.sub'))}</p>
    </div>
    <div class="feature-grid">
      ${FEATURES.map(
        ([ic, titleKey, bodyKey]) => `<div class="feature">
        <div class="ico">${icon(ic, 22)}</div>
        <h3>${esc(t(titleKey))}</h3>
        <p>${esc(t(bodyKey))}</p>
      </div>`
      ).join('\n      ')}
    </div>
  </section>

  <section class="photo-strip">
    <div class="photo-strip-inner">
      <figure class="photo-tile">
        <img src="/img/kitchen.jpg" alt="${esc(t('home.photo1'))}" loading="lazy" />
        <figcaption>${esc(t('home.photo1'))}</figcaption>
      </figure>
      <figure class="photo-tile">
        <img src="/img/hero-dining.jpg" alt="${esc(t('home.photo2'))}" loading="lazy" />
        <figcaption>${esc(t('home.photo2'))}</figcaption>
      </figure>
      <figure class="photo-tile">
        <img src="/img/courier.jpg" alt="${esc(t('home.photo3'))}" loading="lazy" />
        <figcaption>${esc(t('home.photo3'))}</figcaption>
      </figure>
    </div>
  </section>

  <section class="section" id="tables">
    <div class="section-head">
      <h2>${esc(t('home.tables.title'))}</h2>
      <p>${esc(t('home.tables.sub'))}</p>
    </div>
    <div class="split-2-1">
      <div class="card">
        <div class="card-head">
          <h3>${esc(t('home.chart.title'))}</h3>
          <span class="muted">${esc(t('home.chart.total', { n: num(series.reduce((a, s) => a + s.orders, 0)) }))}</span>
        </div>
        ${chart(series, t, lang, { height: 200 })}
      </div>
      <div class="card">
        <div class="card-head"><h3>${esc(t('home.floor.title'))}</h3><a class="link-more" href="/login">${esc(t('home.floor.open'))} ${icon('arrow', 14)}</a></div>
        <div class="floor-mini">
          ${tables
            .slice(0, 12)
            .map(
              (tb) =>
                `<span class="floor-cell ${toCode(tb.status) === 'busy' ? 'busy' : toCode(tb.status) === 'reserved' ? 'held' : 'free'}">${esc(tb.code)}</span>`
            )
            .join('')}
        </div>
        <div class="floor-legend">
          <span><i class="dot-free"></i> ${esc(t('home.floor.free'))}</span>
          <span><i class="dot-busy"></i> ${esc(t('home.floor.busy'))}</span>
          <span><i class="dot-held"></i> ${esc(t('home.floor.held'))}</span>
        </div>
      </div>
    </div>
  </section>

  <section class="section" style="padding-top:0">
    <div class="section-head">
      <h2>${esc(t('home.steps.title'))}</h2>
      <p>${esc(t('home.steps.sub'))}</p>
    </div>
    <div class="steps">
      ${STEPS.map(
        ([titleKey, bodyKey], i) => `<div class="step"><div class="n">${i + 1}</div><h3>${esc(t(titleKey))}</h3><p>${esc(t(bodyKey))}</p></div>`
      ).join('\n      ')}
    </div>
  </section>

  <section class="section" style="padding-top:0">
    <div class="cta-band">
      <div>
        <h2>${esc(t('home.cta.title'))}</h2>
        <p>${esc(t('home.cta.body'))}</p>
      </div>
      <a class="btn btn-light btn-lg" href="/login">${esc(t('home.cta.button'))}</a>
    </div>
  </section>
</main>
${publicFooter(t)}`;
  return doc({
    lang,
    dir,
    title: t('home.meta.title'),
    description: t('home.meta.desc'),
    body,
  });
}
