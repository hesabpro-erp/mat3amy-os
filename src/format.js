const MONTHS = [
  'يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو',
  'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر',
];

const DAYS = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];

const nf = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 });

export function num(value) {
  return nf.format(Number(value || 0));
}

// The currency sits in its own span: in Arabic the ج and م of «ج.م» collide at
// normal spacing, so .cur carries letter-spacing. Values are formatted from the
// number with an explicit locale; they never pass through the dictionary.
export function money(value, lang = 'ar') {
  const v = nf.format(Math.round(Number(value || 0)));
  return lang === 'en' ? `<span class="cur">EGP</span> ${v}` : `${v} <span class="cur">ج.م</span>`;
}

export function pct(value) {
  return `${nf.format(Math.round(Number(value || 0)))}%`;
}

export function isoDay(offset = 0) {
  const d = new Date();
  d.setHours(9, 0, 0, 0);
  d.setDate(d.getDate() + offset);
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${m}-${day}`;
}

const EN_MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export function dayMonth(iso, lang = 'ar') {
  const [y, m, d] = String(iso).slice(0, 10).split('-').map(Number);
  return lang === 'en' ? `${EN_MONTHS[m - 1]} ${d}` : `${d} ${MONTHS[m - 1]}`;
}

export function arDayMonth(iso) {
  return dayMonth(iso, 'ar');
}

export function arWeekday(iso) {
  const [y, m, d] = String(iso).slice(0, 10).split('-').map(Number);
  return DAYS[new Date(y, m - 1, d).getDay()];
}

export function arDate(input) {
  const d = new Date(input);
  if (Number.isNaN(d.getTime())) return '';
  const [day, month, year] = dateFmt.format(d).split('/');
  return `${Number(day)} ${MONTHS[Number(month) - 1]} ${year}`;
}

// Timestamps are stored as UTC instants. Format them in the restaurant's own
// timezone, never the host's: on a UTC server getHours() would print the UTC
// clock and the same row would read differently on two deployments.
const TZ = 'Africa/Cairo';
const clock = new Intl.DateTimeFormat('en-GB', { timeZone: TZ, hour: '2-digit', minute: '2-digit', hour12: false });
const dateFmt = new Intl.DateTimeFormat('en-GB', { timeZone: TZ, day: 'numeric', month: 'numeric', year: 'numeric' });

export function time(input, lang = 'ar') {
  const d = new Date(input);
  if (Number.isNaN(d.getTime())) return '';
  const [hh, mm] = clock.format(d).split(':');
  const h = Number(hh);
  const suffix = lang === 'en' ? (h < 12 ? 'AM' : 'PM') : (h < 12 ? 'ص' : 'م');
  const hour = h % 12 === 0 ? 12 : h % 12;
  return `${hour}:${mm} ${suffix}`;
}

export function arTime(input) {
  return time(input, 'ar');
}

export function arDateTime(input) {
  const d = new Date(input);
  return `${arDayMonth(d.toISOString())} · ${arTime(d)}`;
}

export function minutesAgo(input, lang = 'ar') {
  const diff = Math.max(1, Math.round((Date.now() - new Date(input).getTime()) / 60000));
  const h = Math.round(diff / 60);
  if (lang === 'en') {
    if (diff < 60) return `${diff} min ago`;
    if (h < 24) return `${h} h ago`;
    return `${Math.round(h / 24)} d ago`;
  }
  if (diff < 60) return `قبل ${diff} دقيقة`;
  if (h < 24) return `قبل ${h} ساعة`;
  return `قبل ${Math.round(h / 24)} يوم`;
}

export { MONTHS, DAYS };
