// Albanian / English. The English text is the key; SQ holds the Albanian. Missing keys fall back to English.
// The language is fixed for a page load: switching saves it and reloads the page.
import SQ from './i18n-sq.js';

export const LANGS = { sq: 'Shqip', en: 'English' };
const stored = (() => { try { return localStorage.getItem('sm.lang'); } catch { return null; } })();
export const lang = stored === 'en' || stored === 'sq' ? stored : 'sq';
export const locale = lang === 'sq' ? 'sq-AL' : 'en-GB';
export const setLang = (l) => { try { localStorage.setItem('sm.lang', l); } catch { /* private mode */ } };
document.documentElement.lang = lang;

export function t(key, vars) {
  let s = lang === 'sq' ? (SQ[key] ?? key) : key;
  if (vars) s = s.replace(/\{(\w+)\}/g, (m, k) => (vars[k] ?? m));
  return s;
}

// Server messages arrive in English; translate the known ones (exact sentences first, then patterns with a field name).
const PATTERNS = [
  [/^(.+) is required\.$/, '{0} is required.'],
  [/^(.+) is too long \(at most (\d+) characters\)\.$/, '{0} is too long (at most {1} characters).'],
  [/^(.+) is too long\.$/, '{0} is too long.'],
  [/^(.+) must be text\.$/, '{0} must be text.'],
  [/^(.+) is not a valid choice\.$/, '{0} is not a valid choice.'],
  [/^(.+) must be a date and time\.$/, '{0} must be a date and time.'],
  [/^(.+) must be a date\.$/, '{0} must be a date.'],
  [/^(.+) must be a whole number \(0 or more\)\.$/, '{0} must be a whole number (0 or more).'],
  [/^(.+) must be a whole number\.$/, '{0} must be a whole number.'],
  [/^(.+) is not valid\.$/, '{0} is not valid.'],
  [/^(.+) must be a web address, like https:\/\/example\.com\/page\.$/, '{0} must be a web address, like https://example.com/page.'],
  [/^(.+) must start with https:\/\/ or http:\/\/\.$/, '{0} must start with https:// or http://.'],
  [/^(.+) must be at least 8 characters\.$/, '{0} must be at least 8 characters.'],
  [/^Files can be at most (\d+) MB\.$/, 'Files can be at most {0} MB.', true],
  [/^Request failed \((\d+)\)\.$/, 'Request failed ({0}).', true],
];
export function translateError(msg) {
  if (lang !== 'sq' || !msg) return msg;
  if (SQ[msg]) return SQ[msg];
  for (const [re, key, literal] of PATTERNS) {
    const m = msg.match(re);
    if (m) return t(key).replace(/\{(\d)\}/g, (_, i) => (i === '0' && !literal ? t(m[1]) : m[Number(i) + 1]));
  }
  return msg;
}
