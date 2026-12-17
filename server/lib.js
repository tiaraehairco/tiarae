// Shared helpers for the /api functions: database, sessions, passwords, email and settings.
const crypto = require('crypto');
const postgres = require('postgres');

let _sql;
const sql = () => {
  if (!process.env.DATABASE_URL) throw Object.assign(new Error('The database is not connected yet.'), {status: 503});
  return _sql || (_sql = postgres(process.env.DATABASE_URL, {ssl: process.env.DATABASE_SSL === 'off' ? false : 'require', max: 3, max_pipeline: 1, idle_timeout: 20, max_lifetime: 300, connect_timeout: 10, prepare: false}));
};
// drops a stuck connection so the next request opens a fresh one
const resetSql = () => { const s = _sql; _sql = null; if (s) s.end({timeout: 0}).catch(() => {}); };

// ---------- catalogue: what can be bought, used to check every order on the server ----------
const CATALOGUE = {
  amara: {name: 'Amara Curls', shades: ['Black', '30/33', '33', '27/613', '30', '27/30', '4'], lens: ['12″', '24″']},
  noa: {name: 'Noa Straight', shades: ['Black', '27', '30', '4', '33', 'Burgundy'], lens: ['28″']},
  moriah: {name: 'Moriah Wave', shades: ['1B', '33', '613', '30', '30/350'], lens: ['26″']},
};
const DEFAULTS = {
  prices: {amara: {'12″': 7500, '24″': 9000}, noa: {'28″': 14500}, moriah: {'26″': 16500}},
  free: 100000,
  fees: {lagos: 2500, ibadan: 4500},
  // Lagos delivery zones and their fees; anywhere else (Ibadan included) is quoted by message
  zones: [['Lekki Phase 2', 2000], ['Lekki Phase 1', 2500], ['Chevron / Ikate', 2500], ['Ajah / VGC / Ikota', 3000], ['Sangotedo', 3500], ['Awoyaya', 4500],
    ['Oniru', 3000], ['Victoria Island', 3500], ['Ikoyi', 3500], ['Obalende / Falomo', 3500], ['Lagos Island / Marina', 4000], ['Apapa', 5500],
    ['Gbagada / Anthony', 4000], ['Maryland / Ikeja', 4500], ['Yaba / Surulere', 4500], ['Ojota / Magodo', 4500], ['Oshodi / Ilupeju', 5000], ['Berger / Ogba', 5500],
    ['Agege / Ojodu', 6000], ['Festac Town', 6000], ['Ikorodu', 6500], ['Egbeda / Idimu', 7000], ['Iyana Ipaja / Ojo', 7000], ['Badagry', 9000]].map(([n, fee]) => ({n, fee})),
  soldOut: [],
  discounts: {},
  welcomeCode: '',
  reviewSummary: {rating: '4.8', count: 104},
  todos: [],  // to-do board: [{id, title, note, status, due}]
  copy: {},   // website wording changed in the admin panel: {page: {original: replacement}}
  layout: {}, // page sections moved, hidden or spaced in the editor: {page: {order, hidden, space}}
  draft: null, // the editor's unpublished changes: {copy, layout, at}
  history: [], // published versions, newest first: [{at, copy, layout}]
};
const getSettings = async () => {
  const rows = await sql()`select key, value from settings`;
  const out = JSON.parse(JSON.stringify(DEFAULTS));
  for (const r of rows) if (r.key !== 'keys') out[r.key] = r.value;
  return out;
};
const setSetting = (key, value) => sql()`insert into settings (key, value) values (${key}, ${sql().json(value)}) on conflict (key) do update set value = excluded.value`;

// ---------- request and response ----------
const send = (res, status, body) => { res.statusCode = status; res.setHeader('Content-Type', 'application/json'); res.setHeader('Cache-Control', 'no-store'); res.end(JSON.stringify(body)); };
const fail = (status, message) => Object.assign(new Error(message), {status});
const rawBody = req => new Promise((ok, no) => { const c = []; req.on('data', d => c.push(d)); req.on('end', () => ok(Buffer.concat(c))); req.on('error', no); });
const clean = (v, max = 200) => String(v == null ? '' : v).trim().slice(0, max);
const isEmail = v => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v);
// The shop's address: Vercel's production domain (the custom domain once added), or SITE_URL to override
const site = () => (process.env.SITE_URL || (process.env.VERCEL_PROJECT_PRODUCTION_URL ? 'https://' + process.env.VERCEL_PROJECT_PRODUCTION_URL : 'https://tiarae.vercel.app')).replace(/\/$/, '');

// ---------- signed cookies for customers (ti_s) and the admin panel (ti_a) ----------
const secret = () => { if (!process.env.SESSION_SECRET) throw fail(503, 'SESSION_SECRET is not set.'); return process.env.SESSION_SECRET; };
const sign = v => crypto.createHmac('sha256', secret()).update(v).digest('base64url');
const token = (data, days) => { const v = Buffer.from(JSON.stringify({...data, exp: Date.now() + days * 864e5})).toString('base64url'); return `${v}.${sign(v)}`; };
const readToken = t => { if (!t || !t.includes('.')) return null; const [v, s] = t.split('.');
  const a = Buffer.from(s), b = Buffer.from(sign(v)); if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  const d = JSON.parse(Buffer.from(v, 'base64url').toString()); return d.exp > Date.now() ? d : null; };
const cookies = req => Object.fromEntries((req.headers.cookie || '').split(';').map(c => c.trim().split('=')).filter(c => c[0]).map(([k, ...v]) => [k, decodeURIComponent(v.join('='))]));
const setCookie = (res, name, value, days) => res.setHeader('Set-Cookie', `${name}=${value}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${Math.round(days * 86400)}`);
const customer = req => readToken(cookies(req).ti_s);
const isAdmin = req => { const t = readToken(cookies(req).ti_a); return !!(t && t.admin); };

// ---------- passwords ----------
const hash = pw => new Promise((ok, no) => { const salt = crypto.randomBytes(16); crypto.scrypt(pw, salt, 64, (e, k) => e ? no(e) : ok(`${salt.toString('hex')}:${k.toString('hex')}`)); });
const check = (pw, stored) => new Promise(ok => { const [s, h] = String(stored).split(':'); if (!s || !h) return ok(false);
  crypto.scrypt(pw, Buffer.from(s, 'hex'), 64, (e, k) => ok(!e && crypto.timingSafeEqual(k, Buffer.from(h, 'hex')))); });

// ---------- account keys: Vercel environment variables ----------
const KEYS = {paystackSecret: 'PAYSTACK_SECRET_KEY', loopsKey: 'LOOPS_API_KEY'};
const keys = async () => { const out = {}; for (const [k, env] of Object.entries(KEYS)) out[k] = process.env[env] || ''; return out; };

// ---------- Paystack ----------
const paystack = async (path, body) => {
  const {paystackSecret} = await keys();
  if (!paystackSecret) throw fail(503, 'Payments are not connected yet.');
  const r = await fetch('https://api.paystack.co' + path, {method: body ? 'POST' : 'GET', headers: {Authorization: `Bearer ${paystackSecret}`, 'Content-Type': 'application/json'}, body: body ? JSON.stringify(body) : undefined});
  const d = await r.json().catch(() => ({}));
  if (!r.ok || !d.status) throw fail(502, d.message || 'Paystack could not be reached.');
  return d.data;
};

// ---------- Loops: the mailing list and every email the site sends ----------
// loopsApi throws with Loops' own message; loops() is the quiet version used for the mailing list
const loopsApi = async (path, method = 'GET', body) => {
  const {loopsKey} = await keys(); if (!loopsKey) throw fail(503, 'Loops is not connected yet.');
  // brief network faults, rate limits and Loops outages are retried twice before giving up
  let r;
  for (const wait of [0, 600, 1800]) { if (wait) await new Promise(f => setTimeout(f, wait));
    r = await fetch('https://app.loops.so/api/v1' + path, {method, headers: {Authorization: `Bearer ${loopsKey}`, 'Content-Type': 'application/json'}, body: body ? JSON.stringify(body) : undefined}).catch(() => null);
    if (r && r.status !== 429 && r.status < 500) break; }
  if (!r) throw fail(502, 'Loops could not be reached.');
  const d = await r.json().catch(() => ({}));
  if (r.status === 401) throw fail(502, 'Loops refused the key, or sending from the admin panel is not turned on for this Loops account.');
  if (!r.ok || d.success === false) throw fail(502, 'Loops: ' + (d.message || (d.error && d.error.message) || r.status));
  return d;
};
const loops = async (path, method = 'GET', body) => {
  const {loopsKey} = await keys(); if (!loopsKey) return null;
  try {
    const r = await fetch('https://app.loops.so/api/v1' + path, {method, headers: {Authorization: `Bearer ${loopsKey}`, 'Content-Type': 'application/json'}, body: body ? JSON.stringify(body) : undefined});
    const d = await r.json().catch(() => ({})); if (!r.ok) console.error('Loops error', r.status, d); return r.ok ? d : null;
  } catch (e) { console.error('Loops error', e.message); return null; }
};

module.exports = {KEYS, keys, loops, loopsApi, crypto, sql, resetSql, CATALOGUE, DEFAULTS, getSettings, setSetting, send, fail, rawBody, clean, isEmail, site, sign, token, readToken, cookies, setCookie, customer, isAdmin, hash, check, paystack};
