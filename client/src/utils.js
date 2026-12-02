export function formatMinutes(minutes) {
  if (!minutes) return '0 min';
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (!h) return `${m} min`;
  return m ? `${h} h ${m} min` : `${h} h`;
}

export function timeAgo(date) {
  const seconds = Math.round((Date.now() - new Date(date)) / 1000);
  const units = [['year', 31536000], ['month', 2592000], ['week', 604800], ['day', 86400], ['hour', 3600], ['minute', 60]];
  const rtf = new Intl.RelativeTimeFormat('en', { numeric: 'auto' });
  for (const [unit, size] of units) {
    if (seconds >= size) return rtf.format(-Math.floor(seconds / size), unit);
  }
  return 'just now';
}

export const formatDate = (date) => new Date(date).toLocaleDateString('en', { day: 'numeric', month: 'short', year: 'numeric' });

export const labelize = (text = '') => text.charAt(0).toUpperCase() + text.slice(1).replace(/_/g, ' ');

export const displayName = (user) => user?.fullName || user?.username || 'Unknown cook';

export function scaleQuantity(quantity, factor) {
  if (!quantity || factor === 1) return quantity;
  const match = String(quantity).trim().match(/^(\d+)?\s*(?:(\d+)\/(\d+))?$|^(\d*\.\d+)$/);
  if (!match) return quantity;
  const [, whole, num, den, decimal] = match;
  const value = decimal ? Number(decimal) : Number(whole || 0) + (num ? Number(num) / Number(den) : 0);
  if (!value) return quantity;
  const scaled = value * factor;
  return String(Math.round(scaled * 100) / 100);
}

export function fieldErrors(error) {
  return Object.fromEntries((error?.details || []).map((d) => [d.field, d.message]));
}
