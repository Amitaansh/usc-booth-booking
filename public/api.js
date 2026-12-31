// Talks to the portal's server. On the test site (/demo) demo.js stands in for the server, so nothing there is real.
export const demo = document.querySelector('meta[name=portal]')?.content === 'demo' || /^\/demo\/?$/.test(location.pathname);
const fake = demo ? await import('./demo.js') : null;
export class Refused extends Error { constructor(m, status) { super(m); this.status = status; } }
export async function call(action, body) {
  if (fake) { try { return structuredClone(await fake.call(action, body)); } catch (e) { throw new Refused(e.message, e.status || 500); } }
  let r, j; try { r = await fetch(`api/${action}`, body ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) } : { cache: action === 'live' ? 'default' : 'no-store' }); j = await r.json(); } catch { throw new Refused('No connection to the portal. Check your internet and try again', 0); }
  if (!r.ok) throw new Refused(j.error || 'Something went wrong. Please try again', r.status); return j;
}
const TZ = 'Asia/Singapore', part = (t, o) => new Intl.DateTimeFormat('en-GB', { timeZone: TZ, ...o }).format(t);
export const clock = t => { const h = +part(t, { hour: 'numeric', hourCycle: 'h23' }), m = part(t, { minute: '2-digit' }).padStart(2, '0'); return `${h % 12 || 12}${m === '00' ? '' : ':' + m}${h < 12 ? 'AM' : 'PM'}`; };
export const day = (t, long = true) => part(t, { weekday: long ? 'long' : 'short', day: 'numeric', month: long ? 'long' : 'short' }).replace(',', '');
export const when = (t, long = true) => `${day(t, long)}, ${clock(t)}`;
export const away = ms => { const m = Math.max(0, Math.ceil(ms / 60000)), d = m / 1440 | 0, h = (m % 1440) / 60 | 0, p = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`; return d ? `${p(d, 'day')} ${p(h, 'hour')}` : h ? `${p(h, 'hour')} ${p(m % 60, 'minute')}` : p(m, 'minute'); };
