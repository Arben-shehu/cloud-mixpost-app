// Input checks. Each returns the cleaned value or throws a 400 with a message a person can act on.
import { bad } from './http.mjs';

export const V = {
  str(v, name, { max = 200, required = false } = {}) {
    if (v == null) v = '';
    if (typeof v !== 'string') throw bad(`${name} must be text.`);
    v = v.trim();
    if (required && !v) throw bad(`${name} is required.`);
    if (v.length > max) throw bad(`${name} is too long (at most ${max} characters).`);
    return v;
  },
  oneOf(v, name, list, fallback) {
    if (v == null || v === '') {
      if (fallback === undefined) throw bad(`${name} is required.`);
      return fallback;
    }
    if (!list.includes(v)) throw bad(`${name} is not a valid choice.`);
    return v;
  },
  date(v, name, { required = false } = {}) {
    if (v == null || v === '') {
      if (required) throw bad(`${name} is required.`);
      return null;
    }
    if (typeof v !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(v) || Number.isNaN(Date.parse(`${v}T00:00:00Z`))) throw bad(`${name} must be a date.`);
    return v;
  },
  datetime(v, name) {
    if (v == null || v === '') return null;
    const d = new Date(v);
    if (typeof v !== 'string' || Number.isNaN(d.getTime())) throw bad(`${name} must be a date and time.`);
    return d.toISOString();
  },
  int(v, name, { min = 0, max = 1e13 } = {}) {
    if (v == null || v === '') return null;
    const n = typeof v === 'string' ? Number(v.replace(/[\s,]/g, '')) : v;
    if (!Number.isInteger(n) || n < min || n > max) throw bad(`${name} must be a whole number${min === 0 ? ' (0 or more)' : ''}.`);
    return n;
  },
  id(v, name, { required = false } = {}) {
    if (v == null || v === '') {
      if (required) throw bad(`${name} is required.`);
      return null;
    }
    const n = Number(v);
    if (!Number.isInteger(n) || n < 1) throw bad(`${name} is not valid.`);
    return n;
  },
  url(v, name, { required = false } = {}) {
    v = V.str(v, name, { max: 2000, required });
    if (!v) return '';
    if (!/^[a-z][a-z0-9+.-]*:/i.test(v)) v = `https://${v}`;
    let u;
    try { u = new URL(v); } catch { throw bad(`${name} must be a web address, like https://example.com/page.`); }
    if (u.protocol !== 'https:' && u.protocol !== 'http:') throw bad(`${name} must start with https:// or http://.`);
    return u.href;
  },
  email(v) {
    v = V.str(v, 'Email', { max: 200, required: true }).toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) throw bad('Enter a valid email address.');
    return v;
  },
  password(v, name = 'Password') {
    if (typeof v !== 'string' || v.length < 8) throw bad(`${name} must be at least 8 characters.`);
    if (v.length > 200) throw bad(`${name} is too long.`);
    return v;
  },
  color(v) {
    if (v == null || v === '') return '#111114';
    if (typeof v !== 'string' || !/^#[0-9a-f]{6}$/i.test(v)) throw bad('Colour must look like #1a2b3c.');
    return v.toLowerCase();
  },
};
