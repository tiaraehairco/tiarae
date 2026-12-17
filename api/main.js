// One function serves every /api route (vercel.json rewrites /api/<route> here), which keeps the site
// inside Vercel's function limit on the Hobby plan.
const L = require('../server/lib');
const E = require('../server/emails');
const LP = require('../server/loops');
const IM = require('../server/images');
const H = require('../server/home');
const {sql, send, fail, clean, isEmail} = L;

// emails sent when an order moves to a status (the admin can untick this)
const AUTO_STATUS = {'Out for delivery': o => o.deliver_to === 'braider' ? 'to-braider' : 'on-its-way', Delivered: () => 'delivered', Cancelled: () => 'cancelled'};
// when each order reached each status, and which automatic emails it has had
const track = async (number, key) => { const log = (await L.getSettings()).orderLog || {}; log[number] = {...log[number], [key]: new Date().toISOString()};
  const keep = Object.entries(log).sort((a, b) => Object.values(b[1]).sort().pop().localeCompare(Object.values(a[1]).sort().pop())).slice(0, 2000);
  await L.setSetting('orderLog', Object.fromEntries(keep)); };
const queue = async (number, draft, email, vars) => { const q = (await L.getSettings()).emailQueue || [];
  await L.setSetting('emailQueue', [...q, {number, draft, email, vars, at: new Date().toISOString()}].slice(-200)); };
const sameEmail = e => { let [u, d] = String(e || '').toLowerCase().trim().split('@'); u = (u || '').split('+')[0]; if (d === 'gmail.com' || d === 'googlemail.com') { u = u.replace(/\./g, ''); d = 'gmail.com'; } return `${u}@${d}`; };
const samePhone = p => String(p || '').replace(/\D/g, '').slice(-10);
const STATUSES = ['Awaiting payment', 'Paid', 'Processing', 'Out for delivery', 'Delivered', 'Cancelled'];
const orderNumber = id => 'TH-' + (10000 + id);
const publicOrder = o => ({number: o.number, reference: o.reference, email: o.email, name: o.name, address: o.address, area: o.area, city: o.city, to: o.deliver_to,
  items: o.items, subtotal: o.subtotal, discount: o.discount, delivery: o.delivery, total: o.total, status: o.status, paid_at: o.paid_at, created_at: o.created_at});
const unsubscribeUrl = email => `${L.site()}/api/unsubscribe?e=${encodeURIComponent(email)}&t=${L.sign('unsub:' + email.toLowerCase())}`;

// add to the newsletter list; send the confirmation only to new subscribers
const subscribe = async (email, source, first) => {
  const [row] = await sql()`insert into subscribers (email, source) values (${email}, ${source}) on conflict (email) do update set unsubscribed_at = null where subscribers.unsubscribed_at is not null returning (xmax = 0) as fresh, email`;
  await L.loops('/contacts/update', 'PUT', {email, ...(first ? {firstName: first} : {}), source: 'Website', userGroup: source, subscribed: true});
  if (row) await LP.mail('signup', email, E.signup(first, unsubscribeUrl(email)));
  return !!row;
};

// marks an order paid once Paystack confirms the exact amount; sends the confirmation email once
const settle = async reference => {
  const [o] = await sql()`select * from orders where reference = ${reference}`;
  if (!o) throw fail(404, 'Order not found.');
  if (o.status === 'Awaiting payment') {
    const t = await L.paystack('/transaction/verify/' + encodeURIComponent(reference));
    if (t.status !== 'success' || t.amount !== o.total * 100 || t.currency !== 'NGN') throw fail(402, 'Payment has not been confirmed.');
    const [u] = await sql()`update orders set status = 'Paid', paid_at = now() where id = ${o.id} and status = 'Awaiting payment' returning *`;
    if (u) { await LP.mail('order', u.email, E.orderFields(u)); return u; }
    return (await sql()`select * from orders where id = ${o.id}`)[0];
  }
  return o;
};

// website wording from the admin panel: plain text only, {page: {original: replacement}}
const COPY_SIZES = [12, 13, 14, 15, 16, 17, 18, 20, 22, 24, 28, 32, 36, 42, 48, 56, 64], COPY_ALIGN = ['left', 'center', 'right'];
const COPY_COLOURS = ['ink', 'cocoa', 'mocha', 'taupe', 'champ', 'white'];
const PAGE_ID = /^[a-z]{2,12}$/, SEC_ID = /^[a-z0-9-]{1,40}$/;
// one piece of wording's look: size and alignment (with a phone-only size and alignment under m), bold, italic and colour
const cleanStyle = v => { const x = {}; if (!v || typeof v !== 'object') return x;
  if (COPY_SIZES.includes(+v.size)) x.size = +v.size; if (COPY_ALIGN.includes(v.align)) x.align = v.align;
  if (v.bold === true) x.bold = true; if (v.italic === true) x.italic = true; if (COPY_COLOURS.includes(v.colour)) x.colour = v.colour;
  if (v.m && typeof v.m === 'object') { const m = {}; if (COPY_SIZES.includes(+v.m.size)) m.size = +v.m.size; if (COPY_ALIGN.includes(v.m.align)) m.align = v.m.align; if (Object.keys(m).length) x.m = m; }
  return x; };
const cleanCopy = c => { const out = {}; for (const [pg, m] of Object.entries(c && typeof c === 'object' ? c : {})) { if (!PAGE_ID.test(pg) || !m || typeof m !== 'object') continue;
  for (const [o, v] of Object.entries(m)) { if (typeof v !== 'string' || o.length > 2000 || v.length > 2000 || v === o) continue; (out[pg] = out[pg] || {})[o] = v.replace(/\s+/g, ' ').trim(); } }
  // _style: {page: {original: style}}, the look chosen for a piece of wording
  const st = c && c._style && typeof c._style === 'object' ? c._style : {};
  for (const [pg, m] of Object.entries(st)) { if (!PAGE_ID.test(pg) || !m || typeof m !== 'object') continue;
    for (const [o, v] of Object.entries(m)) { if (o.length > 2000) continue; const x = cleanStyle(v);
      if (Object.keys(x).length) ((out._style = out._style || {})[pg] = out._style[pg] || {})[o] = x; } }
  return out; };
// page sections from the editor: {page: {order: [section], hidden: [section], space: {section: 'less' | 'more'}}}
const cleanLayout = l => { const out = {}; for (const [pg, v] of Object.entries(l && typeof l === 'object' ? l : {})) { if (!PAGE_ID.test(pg) || !v || typeof v !== 'object') continue;
  const ids = a => [...new Set((Array.isArray(a) ? a : []).filter(x => typeof x === 'string' && SEC_ID.test(x)))].slice(0, 40), x = {};
  const order = ids(v.order), hidden = ids(v.hidden), space = {};
  for (const [k, s] of Object.entries(v.space && typeof v.space === 'object' ? v.space : {})) if (SEC_ID.test(k) && ['less', 'more'].includes(s)) space[k] = s;
  if (order.length) x.order = order; if (hidden.length) x.hidden = hidden; if (Object.keys(space).length) x.space = space;
  if (Object.keys(x).length) out[pg] = x; } return out; };
// the editor's unpublished work, kept so it survives closing the panel
const cleanDraft = d => d && typeof d === 'object' ? {copy: cleanCopy(d.copy), layout: cleanLayout(d.layout), at: new Date().toISOString()} : null;

const routes = {
  // ---------- storefront ----------
  'GET health': async () => ({commit: (process.env.VERCEL_GIT_COMMIT_SHA || 'local').slice(0, 7), env: Object.fromEntries(['DATABASE_URL', 'ADMIN_PASSWORD', 'SESSION_SECRET', 'PAYSTACK_SECRET_KEY', 'LOOPS_API_KEY'].map(k => [k, !!process.env[k]]))}),
  'GET config': async () => { const s = await L.getSettings(); return {prices: s.prices, free: s.free, fees: s.fees, zones: s.zones, soldOut: s.soldOut, copy: s.copy, layout: s.layout || {}, images: await IM.versions().catch(() => ({})), home: H.read(s)}; },
  'GET img': (req, res) => IM.serve(req, res),
  'GET admin/images': async () => ({images: IM.LIST, versions: await IM.versions(), home: await H.get(), original: H.DEFAULT, catalogue: L.CATALOGUE}),
  'POST admin/media-part': async (req, res, body, raw) => IM.part(clean(req.query.path, 80), Math.round(+req.query.at || 0), Math.round(+req.query.total || 0), raw),
  'POST admin/home': async (req, res, body) => ({home: await H.save(body)}),
  'POST admin/image': async (req, res, body, raw) => ({versions: await IM.save(clean(req.query.path, 120), raw)}),
  'POST admin/image-restore': async (req, res, body) => ({versions: await IM.restore((Array.isArray(body.paths) ? body.paths : [body.path]).map(x => clean(x, 120)))}),

  'GET reviews': async () => { const s = await L.getSettings();
    const reviews = await sql()`select body, name, place, stars from reviews where visible order by sort, id`;
    return {reviews, summary: s.reviewSummary}; },

  'GET discount': async req => { const s = await L.getSettings(); const pct = s.discounts[clean(req.query.code, 40).toUpperCase()];
    if (!pct) throw fail(404, 'That code is not valid.'); return {percent: pct}; },

  'POST subscribe': async (req, res, body) => { const email = clean(body.email, 200).toLowerCase(); if (!isEmail(email)) throw fail(400, 'Please enter a valid email address.');
    await subscribe(email, clean(body.source, 30) || 'site'); const s = await L.getSettings(); return {ok: true, code: s.welcomeCode || undefined}; },

  'GET unsubscribe': async (req, res) => { const email = clean(req.query.e, 200).toLowerCase();
    if (req.query.t !== L.sign('unsub:' + email)) throw fail(400, 'This link is not valid.');
    await sql()`update subscribers set unsubscribed_at = now() where email = ${email}`; await sql()`update customers set newsletter = false where email = ${email}`;
    await L.loops('/contacts/update', 'PUT', {email, subscribed: false});
    res.statusCode = 200; res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.end('<!DOCTYPE html><meta name="viewport" content="width=device-width"><title>Unsubscribed</title><body style="font-family:Helvetica,Arial,sans-serif;text-align:center;padding:80px 24px;color:#2b211c"><h1 style="font-family:Georgia,serif;font-weight:400">You have been unsubscribed</h1><p>You will no longer receive restock alerts and offers from TIARAEHAIR.</p><p><a href="/" style="color:#5a3e2e">Back to the shop</a></p>');
    return null; },

  // ---------- customer accounts ----------
  'POST register': async (req, res, body) => {
    const email = clean(body.email, 200).toLowerCase(), first = clean(body.first, 60), last = clean(body.last, 60), pw = String(body.password || '');
    if (!isEmail(email)) throw fail(400, 'Please enter a valid email address.');
    if (pw.length < 8) throw fail(400, 'Please use at least 8 characters for your password.');
    const [u] = await sql()`insert into customers (email, first, last, pass_hash, newsletter) values (${email}, ${first}, ${last}, ${await L.hash(pw)}, ${!!body.news}) on conflict (email) do nothing returning id, email, first`;
    if (!u) throw fail(409, 'An account with this email already exists. Please sign in.');
    await LP.mail('welcome', email, E.welcome(first));
    if (body.news) await subscribe(email, 'register', first);
    L.setCookie(res, 'ti_s', L.token({uid: u.id}, 30), 30);
    return {user: {first: u.first, email: u.email}}; },

  'POST login': async (req, res, body) => { const email = clean(body.email, 200).toLowerCase();
    const [u] = await sql()`select id, email, first, pass_hash from customers where email = ${email}`;
    if (!u || !(await L.check(String(body.password || ''), u.pass_hash))) throw fail(401, 'The email or password is not right.');
    L.setCookie(res, 'ti_s', L.token({uid: u.id}, 30), 30); return {user: {first: u.first, email: u.email}}; },

  'POST logout': async (req, res) => { L.setCookie(res, 'ti_s', '', 0); return {ok: true}; },

  'GET me': async req => { const s = L.customer(req); if (!s) return {user: null};
    const [u] = await sql()`select id, email, first from customers where id = ${s.uid}`; if (!u) return {user: null};
    const orders = req.query.orders ? await sql()`select number, total, status, created_at from orders where (customer_id = ${u.id} or lower(email) = ${u.email}) and status <> 'Awaiting payment' order by created_at desc limit 20` : undefined;
    return {user: {first: u.first, email: u.email}, orders}; },

  'POST forgot': async (req, res, body) => { const email = clean(body.email, 200).toLowerCase();
    const [u] = await sql()`select id, first from customers where email = ${email}`;
    if (u) { const raw = L.crypto.randomBytes(24).toString('base64url'), h = L.crypto.createHash('sha256').update(raw).digest('hex');
      await sql()`insert into resets (token_hash, customer_id, expires_at) values (${h}, ${u.id}, now() + interval '1 hour')`;
      await LP.mail('reset', email, E.reset(u.first, `${L.site()}/reset?t=${raw}`)); }
    return {ok: true}; },

  'POST reset': async (req, res, body) => { const pw = String(body.password || ''); if (pw.length < 8) throw fail(400, 'Please use at least 8 characters for your password.');
    const h = L.crypto.createHash('sha256').update(String(body.token || '')).digest('hex');
    const [r] = await sql()`update resets set used = true where token_hash = ${h} and not used and expires_at > now() returning customer_id`;
    if (!r) throw fail(400, 'This reset link has expired. Please request a new one.');
    await sql()`update customers set pass_hash = ${await L.hash(pw)} where id = ${r.customer_id}`; return {ok: true}; },

  // ---------- checkout with Paystack ----------
  'POST checkout': async (req, res, body) => {
    const s = await L.getSettings();
    // online orders are for the listed Lagos zones; anywhere else gets a quote by message first
    const zone = body.city === 'lagos' && (s.zones || []).find(z => z.n === clean(body.area, 120)), city = 'lagos';
    if (!zone) throw fail(400, 'Is your location not listed? Kindly send us an email or Instagram DM with your full delivery address, and we’ll send you a delivery quote before you place your order.');
    const email = clean(body.email, 200).toLowerCase(); if (!isEmail(email)) throw fail(400, 'Please enter a valid email address.');
    const f = {phone: clean(body.phone, 30), name: clean(body.name, 120), address: clean(body.address, 300), area: clean(body.area, 120)};
    if (Object.values(f).some(v => !v)) throw fail(400, 'Please complete the delivery details.');
    const items = (Array.isArray(body.items) ? body.items : []).slice(0, 30).map(x => {
      const c = L.CATALOGUE[x.k], q = Math.floor(+x.q), price = c && (s.prices[x.k] || {})[x.l];
      if (!c || !c.shades.includes(x.s) || !c.lens.includes(x.l) || !(q >= 1 && q <= 50) || !price) throw fail(400, 'Something in your cart is no longer available. Please check your cart.');
      if (s.soldOut.includes(`${x.k}|${x.s}`) || s.soldOut.includes(`${x.k}|${x.s}|${x.l}`)) throw fail(409, `${c.name} in ${x.s}, ${x.l}, has just sold out. Please remove it from your cart.`);
      return {k: x.k, name: c.name, s: x.s, l: x.l, q, price}; });
    if (!items.length) throw fail(400, 'Your cart is empty.');
    const subtotal = items.reduce((n, x) => n + x.price * x.q, 0);
    const code = clean(body.code, 40).toUpperCase(), pct = code && s.discounts[code] || 0, discount = Math.round(subtotal * pct / 100);
    // the welcome code works once per person: the same email (ignoring dots and +tags) or phone number cannot use it again
    if (pct && s.welcomeCode && code === String(s.welcomeCode).toUpperCase()) { const me = sameEmail(email), tel = samePhone(f.phone);
      const used = await sql()`select email, phone from orders where upper(code) = ${code} and status not in ('Awaiting payment', 'Cancelled')`;
      if (used.some(o => sameEmail(o.email) === me || (tel && samePhone(o.phone) === tel))) throw fail(409, 'This welcome code has already been used. Please remove it to continue.'); }
    const delivery = subtotal >= s.free ? 0 : zone.fee;
    const total = subtotal - discount + delivery, reference = 'TH' + Date.now().toString(36) + L.crypto.randomBytes(3).toString('hex');
    const who = L.customer(req);
    const [o] = await sql()`insert into orders (reference, email, phone, name, address, area, city, deliver_to, items, subtotal, discount, code, delivery, total, customer_id)
      values (${reference}, ${email}, ${f.phone}, ${f.name}, ${f.address}, ${f.area}, ${city}, ${body.to === 'braider' ? 'braider' : 'me'}, ${sql().json(items)}, ${subtotal}, ${discount}, ${pct ? code : null}, ${delivery}, ${total}, ${who ? who.uid : null}) returning id`;
    const number = orderNumber(o.id); await sql()`update orders set number = ${number} where id = ${o.id}`;
    const t = await L.paystack('/transaction/initialize', {email, amount: total * 100, currency: 'NGN', reference, callback_url: `${L.site()}/checkout`,
      metadata: {order: number, custom_fields: [{display_name: 'Order', variable_name: 'order', value: number}, {display_name: 'Phone', variable_name: 'phone', value: f.phone}]}});
    return {access_code: t.access_code, reference, number}; },

  'GET verify': async req => publicOrder(await settle(clean(req.query.reference, 80))),

  'POST paystack-webhook': async (req, res, body, raw) => {
    const {paystackSecret} = await L.keys(), sig = L.crypto.createHmac('sha512', paystackSecret || '').update(raw).digest('hex');
    if (!paystackSecret || sig !== req.headers['x-paystack-signature']) throw fail(401, 'Bad signature.');
    if (body.event === 'charge.success' && body.data && body.data.reference) await settle(body.data.reference).catch(e => console.error('webhook settle', e.message));
    // a declined attempt: the order stays Awaiting payment and the reason is noted for the team, who can send the Payment pending email
    if (body.event === 'charge.failed' && body.data && body.data.reference) { const why = clean(body.data.gateway_response || 'declined', 120);
      await sql()`update orders set notes = concat_ws(E'\n', nullif(notes, ''), ${'Payment failed: ' + why}::text) where reference = ${clean(body.data.reference, 80)} and status = 'Awaiting payment'`.catch(e => console.error('webhook failed', e.message)); }
    return {ok: true}; },

  // ---------- admin panel ----------
  'POST admin/login': async (req, res, body) => {
    const want = process.env.ADMIN_PASSWORD; if (!want) throw fail(503, 'ADMIN_PASSWORD is not set.');
    const a = Buffer.from(String(body.password || '')), b = Buffer.from(want);
    if (a.length !== b.length || !L.crypto.timingSafeEqual(a, b)) { await new Promise(r => setTimeout(r, 800)); throw fail(401, 'Incorrect password'); }
    L.setCookie(res, 'ti_a', L.token({admin: true}, 0.5), 0.5); return {ok: true}; },
  'POST admin/logout': async (req, res) => { L.setCookie(res, 'ti_a', '', 0); return {ok: true}; },

  'GET admin/summary': async () => { const [t] = await sql()`select
      count(*) filter (where status not in ('Awaiting payment','Cancelled')) as orders,
      coalesce(sum(total) filter (where status not in ('Awaiting payment','Cancelled')), 0) as revenue,
      count(*) filter (where status in ('Paid','Processing')) as to_send,
      count(*) filter (where status = 'Out for delivery') as on_the_way from orders where created_at > now() - interval '30 days'`;
    const [c] = await sql()`select (select count(*) from customers) as customers, (select count(*) from subscribers where unsubscribed_at is null) as subscribers`;
    const [live] = await sql()`select count(*) filter (where status in ('Paid','Processing')) as to_send, count(*) filter (where status = 'Out for delivery') as on_the_way from orders`;
    return {...t, ...c, ...live}; },

  // sales over time and by texture and shade for the Overview charts; days are counted in Lagos time
  'GET admin/stats': async req => { const days = [1, 3, 7, 14, 30, 0].includes(+req.query.days) ? +req.query.days : 30; // 0 = all time
    const rows = days ? await sql()`select total, items, created_at from orders where status not in ('Awaiting payment','Cancelled') and created_at > now() - make_interval(days => ${days}::int)`
      : await sql()`select total, items, created_at from orders where status not in ('Awaiting payment','Cancelled')`;
    const lagos = d => new Date(new Date(d).getTime() + 36e5); // UTC+1 all year
    const now = new Date(), first = rows.reduce((m, r) => Math.min(m, new Date(r.created_at).getTime()), now.getTime());
    const span = days || Math.max(7, Math.ceil((now - first) / 864e5) + 1);
    const step = span <= 1 ? 'hour' : span <= 31 ? 'day' : span <= 120 ? 'week' : 'month';
    const key = d => { const x = lagos(d); if (step === 'hour') return x.toISOString().slice(0, 13); if (step === 'month') return x.toISOString().slice(0, 7);
      if (step === 'week') { const m = new Date(Date.UTC(x.getUTCFullYear(), x.getUTCMonth(), x.getUTCDate() - (x.getUTCDay() + 6) % 7)); return m.toISOString().slice(0, 10); }
      return x.toISOString().slice(0, 10); };
    const buckets = new Map(), unit = step === 'hour' ? 36e5 : 864e5, n = step === 'hour' ? 24 : span;
    for (let i = n - 1; i >= 0; i--) { const k = key(new Date(now.getTime() - i * unit)); if (!buckets.has(k)) buckets.set(k, {d: k, sales: 0, orders: 0, bundles: 0}); }
    const tex = {}, shade = {};
    for (const r of rows) { const b = buckets.get(key(r.created_at)); const n = r.items.reduce((a, x) => a + x.q, 0);
      if (b) { b.sales += r.total; b.orders += 1; b.bundles += n; }
      const seen = new Set();
      for (const x of r.items) { const t = tex[x.k] = tex[x.k] || {k: x.k, name: L.CATALOGUE[x.k] ? L.CATALOGUE[x.k].name : x.k, sales: 0, orders: 0, bundles: 0};
        t.sales += x.price * x.q; t.bundles += x.q; if (!seen.has(x.k)) { t.orders += 1; seen.add(x.k); }
        const sk = `${x.k}|${x.s}`, s = shade[sk] = shade[sk] || {name: `${t.name} ${x.s}`, sales: 0, orders: 0, bundles: 0}; s.sales += x.price * x.q; s.bundles += x.q; s.orders += 1; } }
    const series = [...buckets.values()];
    const totals = series.reduce((a, b) => ({sales: a.sales + b.sales, orders: a.orders + b.orders, bundles: a.bundles + b.bundles}), {sales: 0, orders: 0, bundles: 0});
    return {days, step, series, totals, textures: Object.keys(L.CATALOGUE).map(k => tex[k] || {k, name: L.CATALOGUE[k].name, sales: 0, orders: 0, bundles: 0}), shades: Object.values(shade)}; },

  'GET admin/orders': async req => { const st = clean(req.query.status, 30), q = '%' + clean(req.query.q, 80).toLowerCase() + '%';
    return {orders: await sql()`select * from orders where (${st} = '' or status = ${st}) and (lower(email) like ${q} or lower(name) like ${q} or lower(coalesce(number,'')) like ${q} or phone like ${q}) order by created_at desc limit 3000`, statuses: STATUSES}; },
  'POST admin/order-status': async (req, res, body) => { if (!STATUSES.includes(body.status)) throw fail(400, 'Unknown status.');
    const num = clean(body.number, 20), [was] = await sql()`select status, deliver_to from orders where number = ${num}`;
    if (!was) throw fail(404, 'Order not found.');
    const auto = body.email && was.status !== body.status && AUTO_STATUS[body.status], extra = {'delivery time': clean(body.eta, 40), reason: clean(body.reason, 300)};
    if (auto && body.status === 'Out for delivery' && !extra['delivery time']) throw fail(400, 'Choose a delivery time.');
    if (auto && body.status === 'Cancelled' && !extra.reason) throw fail(400, 'Add a reason.');
    const [o] = await sql()`update orders set status = ${body.status}, notes = coalesce(${body.notes == null ? null : clean(body.notes, 1000)}, notes) where number = ${num} returning *`;
    if (was.status !== o.status) await track(o.number, o.status);
    let emailed = false;
    if (auto) { const vars = {...E.orderFields(o), ...extra}; emailed = await LP.mail(auto(o), o.email, vars);
      // a failed send is queued and retried by the hourly check instead of interrupting the admin
      if (emailed) await track(o.number, 'sent:' + auto(o)); else { await queue(o.number, auto(o), o.email, vars); emailed = 'queued'; } }
    return {number: o.number, status: o.status, emailed}; },
  // hourly: retries queued emails, keeps Loops copies of the drafts up to date, sends payment and review reminders
  'GET cron': async () => { const [lock] = await sql()`insert into settings (key, value) values ('cronAt', ${sql().json(Date.now())})
      on conflict (key) do update set value = excluded.value where (settings.value)::text::bigint < ${Date.now() - 10 * 60e3} returning key`;
    if (!lock) return {skipped: true}; // another check ran in the last ten minutes
    const st = await L.getSettings(), log = st.orderLog || {}, sent = [];
    const q = st.emailQueue || [], left = [];
    for (const m of q) if (await LP.mail(m.draft, m.email, m.vars)) { await track(m.number, 'sent:' + m.draft); sent.push(m.number); } else if (Date.now() - Date.parse(m.at) < 2 * 864e5) left.push(m);
    if (q.length) await L.setSetting('emailQueue', left);
    if ((await L.keys()).loopsKey) { const ls = await LP.state(); // a few per run keeps the check quick
      for (const d of (await LP.getDrafts()).filter(x => x.type !== 'list' && !(ls.ids[x.id] && ls.synced[x.id] === LP.hash(x))).slice(0, 4)) await LP.syncTx(d).catch(async e => { console.error('Loops sync', d.id, e.message); const st = await LP.state(); st.lastError = {at: new Date().toISOString(), draft: d.id, message: String(e.message).slice(0, 500)}; await L.setSetting('loopsState', st); }); }
    const pending = await sql()`select * from orders where status = 'Awaiting payment' and created_at < now() - interval '1 hour' and created_at > now() - interval '3 days'`;
    for (const o of pending) if (!(log[o.number] || {})['sent:awaiting-payment'] && await LP.mail('awaiting-payment', o.email, E.orderFields(o))) { await track(o.number, 'sent:awaiting-payment'); sent.push(o.number); }
    const due = Object.entries(log).filter(([, v]) => v.Delivered && !v['sent:review'] && Date.now() - Date.parse(v.Delivered) > 14 * 864e5).map(([n]) => n);
    for (const o of due.length ? await sql()`select * from orders where number = any(${due}) and status = 'Delivered'` : [])
      if (await LP.mail('review', o.email, E.orderFields(o))) { await track(o.number, 'sent:review'); sent.push(o.number); }
    return {sent}; },

  'GET admin/customers': async () => ({customers: await sql()`select c.email, c.first, c.last, c.newsletter, c.created_at, count(o.id) filter (where o.status not in ('Awaiting payment','Cancelled')) as orders,
      coalesce(sum(o.total) filter (where o.status not in ('Awaiting payment','Cancelled')), 0) as spent from customers c left join orders o on o.customer_id = c.id group by c.id order by c.created_at desc limit 1000`}),
  'GET admin/subscribers': async () => ({subscribers: await sql()`select email, source, created_at, unsubscribed_at from subscribers order by created_at desc limit 5000`}),

  'GET admin/reviews': async () => ({reviews: await sql()`select * from reviews order by sort, id`}),
  'POST admin/review': async (req, res, body) => { const r = {body: clean(body.body, 1000), name: clean(body.name, 60), place: clean(body.place, 60), stars: Math.min(5, Math.max(1, Math.round(+body.stars || 5))), visible: body.visible !== false, sort: Math.round(+body.sort || 0)};
    if (!r.body || !r.name) throw fail(400, 'A review needs its words and a first name.');
    if (body.id) await sql()`update reviews set ${sql()(r)} where id = ${+body.id}`; else await sql()`insert into reviews ${sql()(r)}`; return {ok: true}; },
  'POST admin/review-delete': async (req, res, body) => { await sql()`delete from reviews where id = ${+body.id}`; return {ok: true}; },

  // ---------- emails: drafts in TIARAE's voice, sent through Loops ----------
  'GET admin/emails': async () => { const s = await L.getSettings();
    return {drafts: await LP.getDrafts(), defaults: LP.DRAFTS, log: (s.emailLog || []).slice(0, 100), site: L.site(), connected: !!(await L.keys()).loopsKey}; },
  'POST admin/emails': async (req, res, body) => { const T = ['auto', 'customer', 'list'], seen = new Set();
    const drafts = (Array.isArray(body.drafts) ? body.drafts : []).slice(0, 200).map(d => ({id: clean(d.id, 60).replace(/[^\w-]/g, ''), type: T.includes(d.type) ? d.type : 'customer',
      name: clean(d.name, 80), when: clean(d.when, 160), subject: clean(d.subject, 200), preview: clean(d.preview, 200), body: String(d.body || '').replace(/\r/g, '').slice(0, 8000).trim()}))
      .filter(d => d.id && d.name && d.subject && d.body && !seen.has(d.id) && seen.add(d.id));
    for (const a of LP.DRAFTS.filter(x => x.type === 'auto')) { const i = drafts.findIndex(x => x.id === a.id); if (i < 0) drafts.unshift(a); else drafts[i].type = 'auto'; }
    await L.setSetting('drafts', drafts);
    let warning = ''; if ((await L.keys()).loopsKey) for (const d of drafts.filter(x => x.type === 'auto')) await LP.syncTx(d).catch(e => { warning = e.message; });
    return {ok: true, warning}; },
  'POST admin/email-send': async (req, res, body) => { const to = clean(body.to, 200).toLowerCase(); if (!isEmail(to)) throw fail(400, 'Please enter a valid email address.');
    await LP.sendTx(clean(body.id, 60), to, Object(body.vars), 'admin'); return {ok: true}; },
  'POST admin/email-campaign': async (req, res, body) => { const d = (await LP.getDrafts()).find(x => x.id === clean(body.id, 60) && x.type === 'list'); if (!d) throw fail(404, 'That email draft no longer exists.');
    const test = clean(body.test, 200).toLowerCase(); if (body.test && !isEmail(test)) throw fail(400, 'Please enter a valid email address for the test.');
    const when = body.when ? new Date(body.when) : null; if (when && !(when > new Date())) throw fail(400, 'Choose a time in the future.');
    return LP.campaign(d, {'shop link': L.site(), ...Object(body.vars)}, {test, list: clean(body.list, 60), when: when && when.toISOString()}); },
  'GET admin/email-lists': async () => ({lists: ((await L.loopsApi('/lists').catch(() => [])) || []).map(l => ({id: l.id, name: l.name}))}),

  // ---------- status: which accounts are connected (keys live in Vercel) ----------
  'GET admin/setup': async () => {
    const k = await L.keys(); let database = false; try { await sql()`select 1`; database = true; } catch (e) {}
    const get = (url, key) => fetch(url, {headers: {Authorization: `Bearer ${key}`}}).then(async r => ({ok: r.ok, d: await r.json().catch(() => ({}))})).catch(() => ({ok: false, d: {}}));
    const [ps, lp, lc] = await Promise.all([
      k.paystackSecret ? get('https://api.paystack.co/transaction?perPage=1', k.paystackSecret) : null,
      k.loopsKey ? get('https://app.loops.so/api/v1/api-key', k.loopsKey) : null,
      k.loopsKey ? get('https://app.loops.so/api/v1/transactional-emails?perPage=1', k.loopsKey) : null]);
    return {database, services: {
      paystack: {ok: ps ? ps.ok : null, mode: /_live_/.test(k.paystackSecret) ? 'live' : k.paystackSecret ? 'test' : ''},
      loops: {ok: lp ? lp.ok : null, team: lp && lp.ok ? lp.d.teamName : '', sending: lc ? lc.ok : null}}};
  },
  'POST admin/loops-sync': async (req, res, body) => { const from = Math.max(0, Math.round(+body.from || 0));
    const rows = await sql()`select email, source from subscribers where unsubscribed_at is null order by created_at, email limit 25 offset ${from}`;
    const [{n}] = await sql()`select count(*)::int as n from subscribers where unsubscribed_at is null`;
    for (const r of rows) await L.loops('/contacts/update', 'PUT', {email: r.email, source: 'Website', userGroup: r.source});
    return {done: from + rows.length, total: n}; },

  'GET admin/settings': async () => ({settings: await L.getSettings(), catalogue: L.CATALOGUE}),
  'POST admin/settings': async (req, res, body) => { const allowed = ['prices', 'free', 'fees', 'zones', 'soldOut', 'discounts', 'welcomeCode', 'reviewSummary', 'copy', 'layout', 'draft', 'todos'];
    if ('zones' in body) body.zones = (Array.isArray(body.zones) ? body.zones : []).slice(0, 100).map(z => ({n: clean(z && z.n, 60), fee: Math.max(0, Math.round(+(z && z.fee) || 0))})).filter(z => z.n);
    if ('copy' in body) body.copy = cleanCopy(body.copy);
    if ('layout' in body) body.layout = cleanLayout(body.layout);
    if ('draft' in body) body.draft = cleanDraft(body.draft);
    if ('todos' in body) body.todos = (Array.isArray(body.todos) ? body.todos : []).slice(0, 500).map(t => ({id: String(t.id || '').slice(0, 40), title: String(t.title || '').slice(0, 200), note: String(t.note || '').slice(0, 4000), status: ['Planning', 'In progress', 'Completed'].includes(t.status) ? t.status : 'Planning', due: /^\d{4}-\d{2}-\d{2}$/.test(t.due || '') ? t.due : ''})).filter(t => t.id && t.title);
    for (const k of allowed) if (k in body) await L.setSetting(k, body[k]); return {ok: true}; },
  // the editor's Publish: the wording, looks and sections go live, and the version is kept in the history (the last 20)
  'POST admin/publish': async (req, res, body) => { const copy = cleanCopy(body.copy), layout = cleanLayout(body.layout), s = await L.getSettings();
    const history = [{at: new Date().toISOString(), copy, layout}, ...(Array.isArray(s.history) ? s.history : [])].slice(0, 20);
    await L.setSetting('copy', copy); await L.setSetting('layout', layout); await L.setSetting('history', history); await L.setSetting('draft', null);
    return {copy, layout, history}; },
};

module.exports = async (req, res) => {
  try {
    const url = new URL(req.url, 'http://x');
    const route = (req.query && req.query.route) || url.pathname.replace(/^\/api\//, '');
    req.query = Object.fromEntries(url.searchParams);
    const key = `${req.method} ${String(route).replace(/\/$/, '')}`, fn = routes[key];
    if (!fn) return send(res, 404, {error: 'Not found.'});
    if (key.includes(' admin/') && key !== 'POST admin/login' && !L.isAdmin(req)) return send(res, 401, {error: 'Please sign in to the admin panel.'});
    const raw = req.method === 'POST' ? await L.rawBody(req) : Buffer.alloc(0);
    let body = {}; if (raw.length && !/^(image|video)\//.test(req.headers['content-type'] || '')) { try { body = JSON.parse(raw.toString()); } catch (e) { return send(res, 400, {error: 'Bad request.'}); } }
    // a request that waits on the database for over 20 seconds is cut off and the connection replaced
    let timer; const out = await Promise.race([fn(req, res, body, raw), new Promise((_, no) => { timer = setTimeout(() => { L.resetSql(); no(fail(503, 'The shop is busy. Please try again.')); }, /cron|email|setup/.test(key) ? 55000 : 20000); })]).finally(() => clearTimeout(timer));
    if (out !== null) send(res, 200, out);
  } catch (e) {
    if (!e.status) console.error(e);
    send(res, e.status || 500, {error: e.status ? e.message : 'Something went wrong. Please try again.'});
  }
};
module.exports.config = {api: {bodyParser: false}};
