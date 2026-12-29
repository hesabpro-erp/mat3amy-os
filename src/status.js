// Status codes, not display text, are what the database stores. A product that
// keeps its own UI language in a column cannot be switched to English: the
// English view would show Arabic values pulled out of the rows.
export const ORDER_STATUS = ['open', 'preparing', 'ready', 'delivered', 'cancelled'];
export const TABLE_STATUS = ['free', 'busy', 'reserved'];

// The old rows hold Arabic labels; the migration maps them once, and toCode()
// keeps any straggler readable instead of turning it into a blank badge.
const AR_TO_CODE = {
  'مفتوح': 'open',
  'قيد التحضير': 'preparing',
  'جاهز': 'ready',
  'تم التسليم': 'delivered',
  'ملغي': 'cancelled',
  'مشغولة': 'busy',
  'متاحة': 'free',
  'محجوزة': 'reserved',
};

export function toCode(value) {
  const raw = String(value == null ? '' : value).trim();
  return AR_TO_CODE[raw] || raw;
}

export const isOrderStatus = (v) => ORDER_STATUS.includes(toCode(v));
export const isTableStatus = (v) => TABLE_STATUS.includes(toCode(v));

export const STATUS_TONE = {
  open: 'amber',
  preparing: 'orange',
  ready: 'navy',
  delivered: 'green',
  cancelled: 'red',
  busy: 'orange',
  free: 'green',
  reserved: 'navy',
  available: 'green',
  on_run: 'orange',
};

// Channels are data too: the same argument as statuses.
export const CHANNELS = ['delivery', 'dinein', 'pickup'];
const AR_TO_CHANNEL = { 'توصيل': 'delivery', 'تناول': 'dinein', 'استلام': 'pickup' };
export function toChannel(value) {
  const raw = String(value == null ? '' : value).trim();
  return AR_TO_CHANNEL[raw] || raw;
}
export const isChannel = (v) => CHANNELS.includes(toChannel(v));

// Payment methods are data too.
export const PAYMENTS = ['cash', 'card', 'wallet'];
const AR_TO_PAYMENT = { 'كاش': 'cash', 'فيزا': 'card', 'محفظة': 'wallet' };
export function toPayment(value) {
  const raw = String(value == null ? '' : value).trim();
  const code = AR_TO_PAYMENT[raw] || raw;
  return PAYMENTS.includes(code) ? code : 'cash';
}

// Courier status is data too: the same argument as orders and tables. The old
// rows hold Arabic labels, so the migration maps them once and this keeps any
// straggler readable instead of turning it into a blank chip.
export const COURIER_STATUS = ['available', 'on_run'];
const AR_TO_COURIER = { 'متاح': 'available', 'في طلب': 'on_run' };
export function toCourierStatus(value) {
  const raw = String(value == null ? '' : value).trim();
  return AR_TO_COURIER[raw] || raw;
}
export const isCourierStatus = (v) => COURIER_STATUS.includes(toCourierStatus(v));
