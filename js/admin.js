(() => {
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'}[c]));
const naira = n => '₦' + Math.round(+n || 0).toLocaleString('en-GB');
const day = d => d ? new Date(d).toLocaleDateString('en-GB', {day: 'numeric', month: 'short'}) : '';
const when = d => d ? new Date(d).toLocaleString('en-GB', {day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit'}) : '';
const inches = l => String(l).replace('″', ' in');
const city = c => c === 'lagos' ? 'Lagos' : 'Ibadan';
let nav = 0;
const api = async (path, body) => { const n = nav;
  const raw = body instanceof Blob, r = await fetch('/api/admin/' + path, body ? {method: 'POST', headers: {'Content-Type': raw ? body.type : 'application/json'}, body: raw ? body : JSON.stringify(body)} : {});
  const d = await r.json().catch(() => ({}));
  if (!body && n !== nav) throw Object.assign(new Error(''), {stale: true});
  if (r.status === 401 && path !== 'login') { signedOut(); throw new Error(d.error || 'Please sign in'); }
  if (!r.ok) throw new Error(d.error || 'Something went wrong'); return d; };
const csv = (name, rows, cols) => { const q = v => `"${String(v == null ? '' : v).replace(/"/g, '""')}"`;
  const blob = new Blob([[cols.join(','), ...rows.map(r => cols.map(c => q(r[c])).join(','))].join('\n')], {type: 'text/csv'});
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; a.click(); };
const grow = ta => { ta.style.height = 'auto'; ta.style.height = ta.scrollHeight + 2 + 'px'; };
let view = $('#view');

// ---------- toast ----------
let tt; const toast = (msg, bad) => { if (!msg) return; const t = $('#toast'); t.textContent = msg; t.className = 'toast on' + (bad ? ' bad' : ''); clearTimeout(tt); tt = setTimeout(() => t.className = 'toast' + (bad ? ' bad' : ''), 2400); };
const run = async (btn, fn, ok) => { if (btn) btn.disabled = true; try { await fn(); if (ok) toast(ok); return true; } catch (e) { toast(e.message, true); return false; } finally { if (btn) btn.disabled = false; } };

// ---------- "Are you sure?": shown before anything is published to the live website ----------
// resolves 'yes', 'preview' or '' (cancelled)
const sure = ({title = 'Are you sure?', body, yes = 'Publish', preview = false}) => new Promise(done => { const d = $('#sure');
  $('#sureT').textContent = title; $('#sureB').innerHTML = body; $('#sureY').textContent = yes; $('#sureP').hidden = !preview;
  const end = v => { d.close(); d.onclose = null; done(v); };
  $('#sureY').onclick = () => end('yes'); $('#sureN').onclick = () => end(''); $('#sureP').onclick = () => end('preview'); d.onclose = () => done('');
  d.showModal(); $('#sureN').focus(); });
const LIVE = 'This is a permanent action. Your changes will go live on the website straight away, for every visitor.';

// ---------- drawer ----------
// one side panel, docked beside the page on wide screens so the page stays in view
let panel = '';
const drawer = (title, body, foot, o = {}) => { const d = $('#drawer'); panel = o.kind || 'edit';
  $('#dTitle').textContent = title; $('#dTools').innerHTML = o.tools || ''; $('#dBody').innerHTML = body; $('#dBody').classList.toggle('flush', !!o.flush); $('#dBody').scrollTop = 0;
  $('#dFoot').innerHTML = foot || ''; $('#dFoot').hidden = !foot;
  d.classList.toggle('wide', !!o.wide); document.body.classList.toggle('wide', !!o.wide);
  d.classList.add('on'); $('#scrim').classList.add('on'); document.body.classList.add('docked'); d.setAttribute('aria-hidden', 'false'); $$('#dBody textarea').forEach(grow); };
const closeDrawer = () => { panel = ''; $('#drawer').classList.remove('on'); $('#scrim').classList.remove('on'); document.body.classList.remove('docked', 'wide'); $('#drawer').setAttribute('aria-hidden', 'true'); };
$('#dClose').addEventListener('click', closeDrawer); $('#scrim').addEventListener('click', closeDrawer);
addEventListener('keydown', e => { if (e.key === 'Escape') closeDrawer(); });
document.addEventListener('input', e => { if (e.target.matches('textarea.input')) grow(e.target); });

// ---------- save bar: shown while a page has unsaved changes ----------
let dirty = null;
const setDirty = (on, save, discard) => { dirty = on ? {save, discard} : null; $('#savebar').classList.toggle('on', !!on); };
$('#sbSave').addEventListener('click', async e => { if (dirty) await run(e.currentTarget, dirty.save); });
$('#sbDiscard').addEventListener('click', () => { const d = dirty; setDirty(false); d && d.discard(); });
addEventListener('beforeunload', e => { if (dirty) { e.preventDefault(); e.returnValue = ''; } });

// ---------- sign in and pages ----------
const SHOP = location.hostname.startsWith('admin.') ? `${location.protocol}//${location.host.replace(/^admin\./, '')}` : location.origin;
$('#toShop').addEventListener('click', () => { closeMenu(); preview('/'); });
$('#helpBtn').addEventListener('click', () => { closeMenu(); help(); });
const theme = t => { document.documentElement.dataset.theme = t; $('#themeBtn').setAttribute('aria-checked', t === 'dark'); $('#themeBtn .sw').setAttribute('aria-checked', t === 'dark'); try { localStorage.setItem('tiTheme', t); } catch (e) {} };
theme(document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light');
$('#themeBtn').addEventListener('click', () => theme(document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark'));
const closeMenu = () => $('aside').classList.remove('open');
$('#menuBtn').addEventListener('click', () => $('aside').classList.toggle('open'));
$$('aside nav a').forEach(a => a.addEventListener('click', closeMenu));
const signedOut = () => { $('#app').hidden = true; $('#login').hidden = false; setTimeout(() => $('#loginF input').focus(), 50); };
const signedIn = () => { $('#login').hidden = true; $('#app').hidden = false; route(); };
$('#loginF').addEventListener('submit', async e => { e.preventDefault(); const m = $('#loginMsg'), b = $('button', e.target); m.textContent = ''; b.disabled = true;
  try { await api('login', {password: e.target.password.value}); e.target.reset(); signedIn(); } catch (err) { m.textContent = err.message; } finally { b.disabled = false; } });
$('#out').addEventListener('click', async () => { await api('logout', {}).catch(() => {}); signedOut(); });
let current = 'overview', leave = null; // leave: a page's clean-up, run when moving to another page
const route = async () => {
  if (dirty && !confirm('Leave without saving your changes?')) { history.replaceState(null, '', '#' + current); return; }
  setDirty(false); nav++; if (panel) closeDrawer(); if (leave) { leave(); leave = null; } view.classList.remove('full');
  const v = VIEWS[location.hash.slice(1)] ? location.hash.slice(1) : 'overview'; current = v;
  $$('aside nav a').forEach(a => a.getAttribute('href') === '#' + v || (a.hasAttribute('data-web') && WEB.some(([k]) => k === v)) ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'));
  const fresh = view.cloneNode(false); view.replaceWith(fresh); view = fresh; // drops the last page's listeners
  view.innerHTML = '<div class="skel" style="width:30%;height:26px"></div><div class="skel"></div><div class="skel"></div><div class="skel" style="width:70%"></div>';
  try { await VIEWS[v](); } catch (err) { if (err.stale) return; view.innerHTML = `<div class="head"><div><h1>Something went wrong</h1><p>${esc(err.message)}</p></div></div>`; }
  view.classList.add('in'); };
addEventListener('hashchange', route);
const WEB = [['site', 'Editor'], ['copy', 'Copy'], ['prices', 'Prices'], ['reviews', 'Reviews'], ['media', 'Media']];
const head = (title, sub, actions, info) => { const web = WEB.some(([k]) => k === current);
  return `<div class="head"><div><h1>${web ? 'Website' : title}${info ? tip(info) : ''}</h1>${sub ? `<p>${sub}</p>` : ''}</div>${actions ? `<div class="act">${actions}</div>` : ''}</div>` +
    (web ? `<nav class="tabs">${WEB.map(([k, n]) => `<a href="#${k}"${k === current ? ' aria-current="page"' : ''}>${n}</a>`).join('')}</nav>` : ''); };
const tip = t => `<span class="tipi" tabindex="0" role="note" aria-label="${esc(t)}" data-tip="${esc(t)}"><svg class="i" viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/></svg></span>`;
const compact = n => n >= 1e6 ? '₦' + (n / 1e6).toFixed(n >= 1e7 ? 0 : 1).replace(/\.0$/, '') + 'm' : n >= 1e3 ? '₦' + Math.round(n / 1e3) + 'k' : '₦' + n;
const pill = s => `<span class="pill ${esc(s.split(' ')[0])}">${esc(s)}</span>`;

// ---------- overview: figures and charts ----------
const ov = {days: 30, metric: 'sales'};
const PERIODS = [[1, '24 hours'], [3, '3 days'], [7, '7 days'], [14, '14 days'], [30, '30 days'], [0, 'All time']];
const caret = '<svg class="i" viewBox="0 0 24 24"><path d="m6 9 6 6 6-6"/></svg>';
const METRICS = {sales: ['Sales', naira], orders: ['Orders', v => String(v)], bundles: ['Bundles', v => String(v)]};
const label = (d, step) => { if (step === 'hour') return d.slice(11, 13) + ':00'; const x = new Date(d + (d.length === 7 ? '-01' : '') + 'T00:00:00Z');
  return step === 'month' ? x.toLocaleDateString('en-GB', {month: 'short', year: '2-digit', timeZone: 'UTC'}) : (step === 'week' ? 'w/c ' : '') + x.toLocaleDateString('en-GB', {day: 'numeric', month: 'short', timeZone: 'UTC'}); };
const overview = async () => {
  const [s, st, d] = await Promise.all([api('summary'), api('stats?days=' + ov.days), api('orders?status=Paid&q='), api('orders?status=Processing&q=')]).then(([a, b, p, q]) => [a, b, {orders: [...p.orders, ...q.orders]}]);
  $('#nOrders').textContent = s.to_send || '';
  view.innerHTML = head('Overview') + `
  <div class="stats"><div><b>${s.to_send}</b><span>Pending orders</span></div><div><b>${s.on_the_way}</b><span>Out for delivery</span></div><div><b id="kS">${naira(st.totals.sales)}</b><span>Sales</span></div><div><b id="kO">${st.totals.orders}</b><span>Orders</span></div></div>
  <div class="filters"><label class="pick"><select id="fDays" aria-label="Period">${PERIODS.map(([v, n]) => `<option value="${v}"${v === ov.days ? ' selected' : ''}>${n}</option>`).join('')}</select>${caret}</label>
    <div class="seg" id="fMet">${Object.entries(METRICS).map(([k, [n]]) => `<button data-v="${k}" aria-pressed="${k === ov.metric}">${n}</button>`).join('')}</div></div>
  <div class="ccard" id="cMain"></div>
  <div class="cgrid"><div class="ccard" id="cTex"></div><div class="ccard" id="cShade"></div></div>
  <div class="sub2"><h2>Pending orders</h2><a class="link" href="#orders" style="margin-left:auto">All orders</a></div>
  <div class="tbl"><table class="cards"><tbody>${d.orders.slice(0, 6).map(orderRow).join('')}</tbody></table>${d.orders.length ? '' : '<div class="empty">None</div>'}</div>`;
  let data = st;
  const draw = () => { const [mName, fmt] = METRICS[ov.metric];
    $('#kS').textContent = naira(data.totals.sales); $('#kO').textContent = data.totals.orders;
    $('#cMain').innerHTML = `<h3>${mName}</h3><div class="big">${fmt(data.totals[ov.metric])}</div><div class="chart" id="bars"></div>`;
    barChart($('#bars'), data.series.map(x => ({label: label(x.d, data.step), v: x[ov.metric]})), fmt);
    const hb = (title, rows, note) => { const max = Math.max(1, ...rows.map(r => r[ov.metric]));
      return `<h3>${title}${note ? tip(note) : ''}</h3>${rows.length && rows.some(r => r[ov.metric]) ? `<div class="hbars">${rows.map(r => `<div class="hb"><span class="nm" title="${esc(r.name)}">${esc(r.name)}</span><span class="t"><i style="width:${r[ov.metric] / max * 100}%"></i></span><b>${fmt(r[ov.metric])}</b></div>`).join('')}</div>` : '<div class="empty" style="padding:28px 0">None</div>'}`; };
    $('#cTex').innerHTML = hb('By texture', [...data.textures].sort((a, b) => b[ov.metric] - a[ov.metric]), ov.metric === 'sales' ? 'Sales before discounts and delivery' : '');
    $('#cShade').innerHTML = hb('Top shades', [...data.shades].sort((a, b) => b[ov.metric] - a[ov.metric]).slice(0, 6), ov.metric === 'sales' ? 'Sales before discounts and delivery' : ''); };
  draw();
  const refetch = async () => { $$('.ccard', view).forEach(c => c.classList.add('busy')); try { data = await api('stats?days=' + ov.days); draw(); } catch (e) { toast(e.message, true); } $$('.ccard', view).forEach(c => c.classList.remove('busy')); };
  $('#fDays').addEventListener('change', e => { ov.days = +e.target.value; refetch(); });
  $('#fMet').addEventListener('click', e => { const b = e.target.closest('[data-v]'); if (!b) return; ov.metric = b.dataset.v; $$('#fMet button').forEach(x => x.setAttribute('aria-pressed', x === b)); draw(); });
  bindOrderRows(d.orders, d.statuses);
  const ro = new ResizeObserver(() => { const el = $('#bars'); if (el && el.offsetWidth !== +el.dataset.w) draw(); }); ro.observe($('#cMain'));
};
// a bar per day, week or month; the bar column is the hover target and the tooltip shows the value
const barChart = (el, pts, fmt) => { const W = el.offsetWidth || 600, H = 200, padL = 44, padB = 22, padT = 8, n = pts.length;
  el.dataset.w = W; const max = Math.max(...pts.map(p => p.v)), top = max ? niceMax(max) : 1, ticks = [0, top / 2, top];
  const cw = (W - padL) / n, bw = Math.max(2, Math.min(28, cw - 2)), y = v => padT + (H - padT - padB) * (1 - v / top);
  const every = Math.ceil(n / Math.max(2, Math.floor((W - padL) / 70)));
  const axis = v => fmt === naira ? compact(v) : String(Math.round(v));
  el.innerHTML = `<svg viewBox="0 0 ${W} ${H}" height="${H}" role="img" aria-label="Bar chart">
    ${ticks.map(t => `<line class="gl" x1="${padL}" x2="${W}" y1="${y(t)}" y2="${y(t)}"/><text class="ax" x="${padL - 8}" y="${y(t) + 4}" text-anchor="end">${axis(t)}</text>`).join('')}
    ${pts.map((p, i) => { const x = padL + i * cw + (cw - bw) / 2, h = Math.max(0, H - padB - y(p.v)), r = Math.min(4, bw / 2, h);
      const path = h ? `M${x},${H - padB} V${H - padB - h + r} Q${x},${H - padB - h} ${x + r},${H - padB - h} H${x + bw - r} Q${x + bw},${H - padB - h} ${x + bw},${H - padB - h + r} V${H - padB} Z` : '';
      return `<rect class="hit" data-i="${i}" tabindex="0" x="${padL + i * cw}" y="${padT}" width="${cw}" height="${H - padT - padB}" aria-label="${esc(p.label)}: ${esc(fmt(p.v))}"/><path class="bar" d="${path}"/>${i % every === 0 ? `<text class="ax" x="${x + bw / 2}" y="${H - 6}" text-anchor="middle">${esc(p.label)}</text>` : ''}`; }).join('')}
  </svg><div class="tip"><b></b><span></span></div>`;
  const tip = $('.tip', el), show = r => { const i = +r.dataset.i, p = pts[i], bx = padL + i * cw + cw / 2;
    $('b', tip).textContent = fmt(p.v); $('span', tip).textContent = p.label; tip.style.left = Math.min(W - 60, Math.max(60, bx)) + 'px'; tip.style.top = y(p.v) + 'px'; tip.classList.add('on'); };
  $$('.hit', el).forEach(r => { r.addEventListener('pointerenter', () => show(r)); r.addEventListener('focus', () => show(r)); r.addEventListener('pointerleave', () => tip.classList.remove('on')); r.addEventListener('blur', () => tip.classList.remove('on')); });
};
const niceMax = v => { const p = Math.pow(10, Math.floor(Math.log10(v))), m = v / p; return (m <= 1 ? 1 : m <= 2 ? 2 : m <= 2.5 ? 2.5 : m <= 5 ? 5 : 10) * p; };

// ---------- orders ----------
const ord = {status: '', city: '', product: '', month: '', total: '', sort: 'new', q: ''};
const bundles = o => o.items.reduce((n, x) => n + x.q, 0);
const orderRow = o => `<tr class="click" data-n="${esc(o.number)}"><td class="c-a"><b>${esc(o.number)}</b><small>${bundles(o)} ${bundles(o) === 1 ? 'bundle' : 'bundles'}</small></td><td class="c-c">${esc(o.name)}<small>${esc(o.email)}</small></td>
  <td class="c-x">${city(o.city)}<small>${o.deliver_to === 'braider' ? 'To braider' : 'To customer'}</small></td><td class="num c-d">${naira(o.total)}</td><td class="c-b">${pill(o.status)}</td><td class="num c-x">${day(o.created_at)}</td></tr>`;
const bindOrderRows = (list, statuses) => $$('tr[data-n]', view).forEach(tr => tr.addEventListener('click', () => openOrder(list.find(o => o.number === tr.dataset.n), statuses)));
// one table of orders: filters and sorting work on the loaded list, so results change as you choose
const TOTALS = [['', 'Total'], ['0-25000', 'Under ₦25,000'], ['25000-50000', '₦25,000 to ₦50,000'], ['50000-100000', '₦50,000 to ₦100,000'], ['100000-', 'Over ₦100,000']];
const SORTS = [['new', 'Newest first'], ['old', 'Oldest first'], ['high', 'Total, high to low'], ['low', 'Total, low to high']];
const STATUS_NAME = {'Awaiting payment': 'Unpaid', 'Out for delivery': 'Delivering'};
const monthOf = d => new Date(d).toLocaleDateString('en-GB', {month: 'long', year: 'numeric'});
const orders = async () => {
  const [s, d] = await Promise.all([api('summary'), api('orders?status=&q=')]);
  $('#nOrders').textContent = s.to_send || '';
  const all = d.orders, products = [...new Set(all.flatMap(o => o.items.map(x => x.name)))].sort(), months = [...new Set(all.map(o => monthOf(o.created_at)))];
  const sel = (id, label, opts, cur) => `<label class="pick"><select id="${id}" aria-label="${label}">${opts.map(([v, n]) => `<option value="${esc(v)}"${v === cur ? ' selected' : ''}>${esc(n)}</option>`).join('')}</select>${caret}</label>`;
  view.innerHTML = head('Orders', '', '<button class="btn g" id="oCsv">Export</button>') + `
  <input class="input" id="oQ" placeholder="Search" value="${esc(ord.q)}" style="margin-bottom:10px">
  <div class="filters">
    ${sel('fSt', 'Status', [['', 'Status'], ...d.statuses.map(x => [x, STATUS_NAME[x] || x])], ord.status)}
    ${sel('fCity', 'City', [['', 'City'], ['lagos', 'Lagos'], ['ibadan', 'Ibadan']], ord.city)}
    ${sel('fProd', 'Product', [['', 'Product'], ...products.map(x => [x, x])], ord.product)}
    ${sel('fMonth', 'Month', [['', 'Month'], ...months.map(x => [x, x])], ord.month)}
    ${sel('fTotal', 'Total', TOTALS, ord.total)}
    ${sel('fSort', 'Sort', SORTS, ord.sort)}
</div>
  <div class="tbl"><table class="cards"><thead><tr><th>Order</th><th>Customer</th><th>Delivery</th><th class="num">Total</th><th>Status</th><th class="num">Placed</th></tr></thead><tbody id="oRows"></tbody></table><div class="empty" id="oNone" hidden>None</div></div>`;
  let shown = [];
  const draw = () => { const q = ord.q.trim().toLowerCase(), [lo, hi] = (ord.total || '-').split('-').map(x => x === '' ? null : +x);
    shown = all.filter(o => (!ord.status || o.status === ord.status) && (!ord.city || o.city === ord.city) && (!ord.product || o.items.some(x => x.name === ord.product))
      && (!ord.month || monthOf(o.created_at) === ord.month) && (lo == null || o.total >= lo) && (hi == null || o.total < hi)
      && (!q || [o.number, o.name, o.email, o.phone].some(v => String(v || '').toLowerCase().includes(q))));
    const by = {new: (a, b) => b.created_at.localeCompare(a.created_at), old: (a, b) => a.created_at.localeCompare(b.created_at), high: (a, b) => b.total - a.total, low: (a, b) => a.total - b.total}[ord.sort] || (() => 0);
    shown.sort(by); $('#oRows').innerHTML = shown.map(orderRow).join(''); $('#oNone').hidden = !!shown.length; bindOrderRows(shown, d.statuses); };
  [['fSt', 'status'], ['fCity', 'city'], ['fProd', 'product'], ['fMonth', 'month'], ['fTotal', 'total'], ['fSort', 'sort']].forEach(([id, k]) => $('#' + id).addEventListener('change', e => { ord[k] = e.target.value; draw(); }));
  $('#oQ').addEventListener('input', e => { ord.q = e.target.value; draw(); });
  $('#oCsv').addEventListener('click', () => csv('tiarae-orders.csv', shown.map(o => ({...o, items: o.items.map(x => `${x.q} x ${x.name} ${x.s} ${x.l}`).join('; ')})), ['number', 'created_at', 'status', 'name', 'email', 'phone', 'address', 'area', 'city', 'deliver_to', 'items', 'subtotal', 'discount', 'code', 'delivery', 'total', 'reference', 'notes']));
  draw();
};
const openOrder = (o, statuses = ['Awaiting payment', 'Paid', 'Processing', 'Out for delivery', 'Delivered', 'Cancelled']) => {
  drawer(o.number, `
    <dl class="dl"><dt>Status</dt><dd>${pill(o.status)}</dd><dt>Placed</dt><dd>${when(o.created_at)}</dd>
      <dt>Deliver to</dt><dd>${esc(o.name)}${o.deliver_to === 'braider' ? ' (braider)' : ''}<br>${esc(o.address)}<br>${esc(o.area)} ${city(o.city)}</dd>
      <dt>Phone</dt><dd><a href="tel:${esc(o.phone)}">${esc(o.phone)}</a></dd><dt>Email</dt><dd><a href="mailto:${esc(o.email)}">${esc(o.email)}</a></dd>
      <dt>Paystack</dt><dd>${esc(o.reference)}${o.paid_at ? `<br><span class="hint">Paid ${when(o.paid_at)}</span>` : ''}</dd></dl>
    <div class="items">${o.items.map(x => `<div><span>${x.q} × ${esc(x.name)} ${esc(x.s)} ${inches(x.l)}</span><span>${naira(x.price * x.q)}</span></div>`).join('')}
      ${o.discount ? `<div><span>Discount ${esc(o.code)}</span><span>–${naira(o.discount)}</span></div>` : ''}<div><span>Delivery</span><span>${o.delivery ? naira(o.delivery) : 'Free'}</span></div><div class="tot"><span>Total</span><span>${naira(o.total)}</span></div></div>
    <label class="f">Status<select class="input" id="dSt">${statuses.map(x => `<option${x === o.status ? ' selected' : ''}>${x}</option>`).join('')}</select></label>
    <div id="dAuto"></div>
    <label class="f">Note<textarea class="input" id="dNt" rows="3" placeholder="Optional">${esc(o.notes || '')}</textarea></label>`,
    '<button class="btn g" id="dMail">Email</button><button class="btn g" data-close>Cancel</button><button class="btn" id="dSave">Save</button>');
  $('[data-close]').addEventListener('click', closeDrawer); $('#dMail').addEventListener('click', () => emailCustomer(o));
  const MAILS = {'Out for delivery': o.deliver_to === 'braider' ? 'To braider' : 'On its way', Delivered: 'Delivered', Cancelled: 'Cancelled'};
  const auto = () => { const st = $('#dSt').value, m = st !== o.status && MAILS[st];
    $('#dAuto').innerHTML = m ? `<label class="check" style="margin-top:16px"><input type="checkbox" id="dEm" checked> Email “${m}”${tip('Sent to the customer when you save')}</label>
      ${st === 'Out for delivery' ? `<label class="f">Delivery time<span class="pick wide"><select id="dEta"><option value="">Choose</option>${ETAS.map(t => `<option>${t}</option>`).join('')}</select>${caret}</span></label>` : ''}
      ${st === 'Cancelled' ? '<label class="f">Reason<input class="input" id="dRs" ></label>' : ''}` : ''; };
  $('#dSt').addEventListener('change', auto); auto();
  $('#dSave').addEventListener('click', e => run(e.currentTarget, async () => { const em = $('#dEm'), v = id => ($(id) || {}).value || '';
    const r = await api('order-status', {number: o.number, status: $('#dSt').value, notes: $('#dNt').value, email: !!(em && em.checked), eta: v('#dEta'), reason: v('#dRs')});
    closeDrawer(); VIEWS[current](); }, 'Order updated'));
};

// ---------- customers and subscribers ----------
const search = () => $('#q', view).addEventListener('input', e => { const q = e.target.value.toLowerCase(); $$('tr[data-s]', view).forEach(r => r.hidden = !r.dataset.s.includes(q)); });
const customers = async () => { const d = await api('customers');
  view.innerHTML = head('Customers', '', '<button class="btn g" id="cCsv">Export</button>') + `
  <div class="tools"><input class="input" id="q" placeholder="Search"></div>
  <div class="tbl"><table class="cards"><thead><tr><th>Name</th><th>Date joined</th><th class="num">Orders</th><th class="num">₦</th><th>Subscribed</th></tr></thead><tbody>
  ${d.customers.map((c, i) => `<tr class="click" data-c="${i}" data-s="${esc(`${c.first} ${c.last} ${c.email}`.toLowerCase())}"><td class="c-a">${esc(c.first)} ${esc(c.last)}<small>${esc(c.email)}</small></td><td class="c-x">${day(c.created_at)}</td><td class="num c-d">${c.orders}</td><td class="num c-b">${naira(c.spent)}</td><td class="c-x">${c.newsletter ? 'Yes' : 'No'}</td></tr>`).join('')}
  </tbody></table>${d.customers.length ? '' : '<div class="empty">None</div>'}</div>`;
  $$('tr[data-c]', view).forEach(tr => tr.addEventListener('click', () => openCustomer(d.customers[+tr.dataset.c])));
  search(); $('#cCsv').addEventListener('click', () => csv('tiarae-customers.csv', d.customers, ['first', 'last', 'email', 'created_at', 'orders', 'spent', 'newsletter'])); };
const openCustomer = async c => {
  drawer(`${c.first} ${c.last}`, '<div class="skel"></div><div class="skel"></div>');
  const d = await api('orders?status=&q=' + encodeURIComponent(c.email)), mine = d.orders.filter(o => o.email.toLowerCase() === c.email.toLowerCase());
  $('#dBody').innerHTML = `<dl class="dl"><dt>Email</dt><dd><a href="mailto:${esc(c.email)}">${esc(c.email)}</a></dd><dt>Date joined</dt><dd>${when(c.created_at)}</dd><dt>₦</dt><dd>${naira(c.spent)}</dd><dt>Subscribed</dt><dd>${c.newsletter ? 'Yes' : 'No'}</dd></dl>
    <h3 style="font-size:13px;font-weight:600;margin-bottom:6px">Orders</h3>${mine.length ? `<table class="cards"><tbody>${mine.map(orderRow).join('')}</tbody></table>` : '<p class="hint">None</p>'}`;
  $$('#dBody tr[data-n]').forEach(tr => tr.addEventListener('click', () => openOrder(mine.find(o => o.number === tr.dataset.n), d.statuses)));
};
const WHERE = {pop: 'Pop-up', news: 'Home page', list: 'Bundle finder', register: 'Account sign-up'};
const subscribers = async () => { const d = await api('subscribers'), live = d.subscribers.filter(s => !s.unsubscribed_at);
  view.innerHTML = head('Subscribers', '', '<button class="btn g" id="sCsv">Export</button>') + `
  <div class="tools"><input class="input" id="q" placeholder="Search"></div>
  <div class="tbl"><table class="cards"><thead><tr><th>Email</th><th>Date joined</th><th>Source</th><th>Subscribed</th></tr></thead><tbody>
  ${d.subscribers.map(s => `<tr data-s="${esc(s.email)}"><td class="c-a">${esc(s.email)}</td><td class="c-c">${day(s.created_at)}</td><td class="c-d">${esc(WHERE[s.source] || s.source)}</td><td class="c-b">${s.unsubscribed_at ? 'No' : 'Yes'}</td></tr>`).join('')}
  </tbody></table>${d.subscribers.length ? '' : '<div class="empty">None</div>'}</div>`;
  search(); $('#sCsv').addEventListener('click', () => csv('tiarae-subscribers.csv', live, ['email', 'created_at', 'source'])); };

// ---------- reviews ----------
const starRow = n => `<span class="stars">${'★'.repeat(n)}<i>${'★'.repeat(5 - n)}</i></span>`;
const reviews = async () => { const [d, s] = await Promise.all([api('reviews'), api('settings')]), sum = s.settings.reviewSummary;
  view.innerHTML = head('Reviews', '', '<button class="btn" id="rAdd">Add review</button>', 'Shown at the bottom of the home page') + `
  <div class="sec"><div><h2>Headline${tip('Shown beside the stars')}</h2></div><div class="grid hl">
    <label class="f">Rating<input class="input" id="rsR" value="${esc(sum.rating)}"></label><label class="f">Reviews<input class="input" id="rsN" type="number" value="${esc(sum.count)}"></label>
    <div><button class="btn g" id="rsSave">Save</button></div></div></div>
  <div class="tbl"><table class="cards"><thead><tr><th>Stars</th><th>Review</th><th>Shown</th></tr></thead><tbody>
  ${d.reviews.map(r => `<tr class="click" data-id="${r.id}"><td class="c-a">${starRow(r.stars)}</td><td class="c-c"><div class="clip">${esc(r.body)}</div><small>${esc(r.name)}${r.place ? ', ' + esc(r.place) : ''}</small></td><td class="c-b"><button class="sw" role="switch" aria-checked="${r.visible}" aria-label="Shown on the home page" data-vis="${r.id}"></button></td></tr>`).join('')}
  </tbody></table>${d.reviews.length ? '' : '<div class="empty">None</div>'}</div>`;
  $('#rsSave').addEventListener('click', e => run(e.currentTarget, () => api('settings', {reviewSummary: {rating: $('#rsR').value.trim(), count: +$('#rsN').value}}), 'Headline saved'));
  $$('[data-vis]', view).forEach(b => b.addEventListener('click', e => { e.stopPropagation(); const r = d.reviews.find(x => x.id === +b.dataset.vis); r.visible = !r.visible; b.setAttribute('aria-checked', r.visible);
    run(null, () => api('review', r), r.visible ? 'Review shown' : 'Review hidden'); }));
  $$('tr[data-id]', view).forEach(tr => tr.addEventListener('click', () => editReview(d.reviews.find(x => x.id === +tr.dataset.id))));
  $('#rAdd').addEventListener('click', () => editReview({stars: 5, visible: true, sort: d.reviews.length + 1}));
};
const editReview = r => {
  drawer(r.id ? 'Edit review' : 'New review', `
    <label class="f">Review<textarea class="input" id="eB" rows="5">${esc(r.body)}</textarea></label>
    <label class="f">First name<input class="input" id="eN" value="${esc(r.name)}"></label>
    <label class="f">Place<input class="input" id="eP" value="${esc(r.place)}" placeholder="Lekki"></label>
    <label class="f">Stars<select class="input" id="eS">${[5, 4, 3, 2, 1].map(n => `<option value="${n}"${n === r.stars ? ' selected' : ''}>${'★'.repeat(n)}</option>`).join('')}</select></label>
    <label class="f">Position<input class="input" id="eO" type="number" value="${r.sort || 0}"></label>`,
    `${r.id ? '<button class="btn danger" id="eDel">Delete</button>' : '<span></span>'}<button class="btn g" data-close>Cancel</button><button class="btn" id="eSave">Save</button>`);
  $('[data-close]').addEventListener('click', closeDrawer);
  $('#eSave').addEventListener('click', e => run(e.currentTarget, async () => { await api('review', {id: r.id, body: $('#eB').value, name: $('#eN').value, place: $('#eP').value, stars: +$('#eS').value, sort: +$('#eO').value, visible: r.visible !== false}); closeDrawer(); reviews(); }, 'Review saved'));
  const del = $('#eDel'); del && del.addEventListener('click', e => { if (confirm('Delete this review?')) run(e.currentTarget, async () => { await api('review-delete', {id: r.id}); closeDrawer(); reviews(); }, 'Review deleted'); });
};

// ---------- prices, delivery, stock and codes ----------
const codeRow = (k, v) => `<div class="row"><input class="input" data-code value="${esc(k)}" placeholder="WELCOME10"><input class="input" data-pct type="number" min="1" max="90" value="${esc(v)}" placeholder="% off"><button class="x" data-rm aria-label="Remove"><svg class="i" viewBox="0 0 24 24"><path d="M18 6 6 18M6 6l12 12"/></svg></button></div>`;
const zoneRow = (n, fee) => `<div class="row"><input class="input" data-zn value="${esc(n)}" placeholder="Area"><span class="money"><input class="input" data-zf type="number" min="0" value="${esc(fee)}"></span><button class="x" data-rm aria-label="Remove"><svg class="i" viewBox="0 0 24 24"><path d="M18 6 6 18M6 6l12 12"/></svg></button></div>`;
const prices = async () => { const {settings: s0, catalogue: c} = await api('settings'); let saved = s0;
  const draw = s => { const codes = Object.entries(s.discounts);
    view.innerHTML = head('Prices', '', '', 'Changes appear on the shop once saved') + `
    <div class="sec"><div><h2>Bundles${tip('Price per bundle')}</h2></div><div class="grid">${Object.entries(c).flatMap(([k, p]) => p.lens.map(l => `<label class="f">${esc(p.name)} ${inches(l)}<span class="money"><input class="input" type="number" min="0" data-price="${k}|${l}" value="${(s.prices[k] || {})[l] || ''}"></span></label>`)).join('')}</div></div>
    <div class="sec"><div><h2>Delivery${tip('Lagos areas and their fees at checkout. Anywhere else is asked to message for a quote')}</h2></div><div class="codes">
      <div id="zoneRows">${(s.zones || []).map(z => zoneRow(z.n, z.fee)).join('')}</div><button class="btn g sm" data-addz>Add area</button>
      <label class="f" style="margin-top:24px;max-width:320px">Free in Lagos over<span class="money"><input class="input" type="number" min="0" id="free" value="${s.free}"></span></label></div></div>
    <div class="sec"><div><h2>Sold out${tip('Tap a shade to mark it sold out in that length')}</h2></div><div>${Object.entries(c).flatMap(([k, p]) => p.lens.map(l => `<p class="hint">${esc(p.name)} ${inches(l)}</p><div class="toggles">${p.shades.map(sh => `<button class="toggle" data-so="${k}|${sh}|${l}" aria-pressed="${s.soldOut.includes(`${k}|${sh}`) || s.soldOut.includes(`${k}|${sh}|${l}`)}">${esc(sh)}</button>`).join('')}</div>`)).join('')}</div></div>
    <div class="sec"><div><h2>Discount codes${tip('Entered at checkout')}</h2></div><div class="codes">
      <div id="codeRows">${codes.map(([k, v]) => codeRow(k, v)).join('')}</div><button class="btn g sm" data-add>Add code</button>
      <label class="f" style="margin-top:24px;max-width:320px"><span>Sign-up code${tip('Shown to new newsletter subscribers')}</span><select class="input" id="wcode"><option value="">None</option>${codes.map(([k]) => `<option${k === s.welcomeCode ? ' selected' : ''}>${esc(k)}</option>`).join('')}</select></label></div></div>`; };
  const read = () => { const p = {}; $$('[data-price]', view).forEach(i => { const [k, l] = i.dataset.price.split('|'); (p[k] = p[k] || {})[l] = Math.max(0, Math.round(+i.value)); });
    const discounts = {}; $$('#codeRows .row', view).forEach(r => { const code = $('[data-code]', r).value.trim().toUpperCase(); if (code) discounts[code] = Math.round(+$('[data-pct]', r).value); });
    return {prices: p, discounts, welcomeCode: $('#wcode').value, zones: $$('#zoneRows .row', view).map(r => ({n: $('[data-zn]', r).value.trim(), fee: Math.round(+$('[data-zf]', r).value)})).filter(z => z.n), free: Math.round(+$('#free').value), soldOut: $$('[data-so][aria-pressed=true]', view).map(b => b.dataset.so)}; };
  const save = async () => { const v = read();
    if (Object.values(v.prices).some(p => Object.values(p).some(x => !x))) throw new Error('Every bundle needs a price');
    if (!v.zones.length) throw new Error('Add at least one delivery area');
    for (const [k, n] of Object.entries(v.discounts)) if (!(n > 0 && n <= 90)) throw new Error(`Check the percentage for ${k}`);
    if (v.welcomeCode && !v.discounts[v.welcomeCode]) v.welcomeCode = '';
    await api('settings', v); saved = {...saved, ...v}; setDirty(false); draw(saved); toast('Prices saved'); };
  const changed = () => setDirty(true, save, () => draw(saved));
  view.addEventListener('input', changed);
  view.addEventListener('click', e => { const t = e.target;
    const so = t.closest('[data-so]'); if (so) { so.setAttribute('aria-pressed', so.getAttribute('aria-pressed') !== 'true'); changed(); }
    if (t.closest('[data-rm]')) { t.closest('.row').remove(); changed(); }
    if (t.closest('[data-addz]')) { $('#zoneRows').insertAdjacentHTML('beforeend', zoneRow('', '')); $('#zoneRows .row:last-child input').focus(); changed(); }
    if (t.closest('[data-add]')) { $('#codeRows').insertAdjacentHTML('beforeend', codeRow('', '')); $('#codeRows .row:last-child input').focus(); changed(); } });
  draw(s0);
};

// ---------- the website's wording, looks and sections: published, and a draft that stays private until Publish ----------
const clone = o => JSON.parse(JSON.stringify(o || {}));
// the same content whatever order its keys were written in, with empty groups left out
const canon = o => JSON.stringify(o, (k, v) => v && typeof v === 'object' && !Array.isArray(v) ? Object.fromEntries(Object.keys(v).sort().filter(x => !(v[x] && typeof v[x] === 'object' && !Array.isArray(v[x]) && !Object.keys(v[x]).length)).map(x => [x, v[x]])) : v);
const same = (a, b) => canon({copy: a.copy || {}, layout: a.layout || {}}) === canon({copy: b.copy || {}, layout: b.layout || {}});
const siteState = s => { const pub = {copy: s.copy || {}, layout: s.layout || {}}; return {pub, saved: s.draft ? {copy: s.draft.copy || {}, layout: s.draft.layout || {}} : clone(pub)}; };
const tidy = w => { w.copy = prune(w.copy || {}); w.layout = prune(w.layout || {}); return w; };
const prune = o => { for (const k of Object.keys(o)) { const v = o[k]; if (v && typeof v === 'object' && !Array.isArray(v)) { prune(v); if (!Object.keys(v).length) delete o[k]; } else if (Array.isArray(v) && !v.length) delete o[k]; } return o; };

// ---------- website editor: the shop itself in the panel, changed by selecting things on the page ----------
// js/editor.js runs inside the page and sends each change here; this keeps the draft and sends it back to the page.
const ED_PAGES = [['/', 'Home'], ['/shop', 'Shop'], ['/product?k=amara', 'Amara Curls'], ['/product?k=noa', 'Noa Straight'], ['/product?k=moriah', 'Moriah Wave'], ['/about', 'About'], ['/guide', 'Hair guide'], ['/care', 'Customer care'], ['/checkout', 'Checkout']];
let edPath = '/', edDevice = 'desktop', edMode = 'edit';
const site = async () => {
  const [{settings: s}, imgs] = await Promise.all([api('settings'), api('images').catch(() => null)]);
  let st = siteState(s), work = clone(st.saved), history = Array.isArray(s.history) ? s.history : [], page = null, showing = null;
  view.classList.add('full');
  view.innerHTML = head('Editor', '', '', 'Select wording to change it or its look, a photo to replace it, or a section to move, hide or space it. Save keeps a draft; Publish puts it on the website') + `
    <div class="ed-bar"><span class="pick"><select id="edPage" aria-label="Page">${ED_PAGES.map(([u, n]) => `<option value="${u}"${u === edPath ? ' selected' : ''}>${n}</option>`).join('')}</select>${caret}</span>
      <div class="seg" id="edDev">${[['desktop', 'Desktop'], ['phone', 'Phone']].map(([v, n]) => `<button data-v="${v}" aria-pressed="${v === edDevice}">${n}</button>`).join('')}</div>
      <div class="seg" id="edMode">${[['edit', 'Edit'], ['browse', 'Browse']].map(([v, n]) => `<button data-v="${v}" aria-pressed="${v === edMode}">${n}</button>`).join('')}</div>
      <span class="hint" id="edState"></span><button class="btn pv sm" id="edPrev" aria-pressed="false">Preview</button><button class="btn g sm" id="edHist">History</button><button class="btn go sm" id="edPub">Publish</button></div>
    <div class="ed-note" id="edNote" hidden></div>
    <div class="ed-stage${edDevice === 'phone' ? ' phone' : ''}" id="edStage"><div class="ed-fit" id="edFit"><iframe id="edFrame" src="${SHOP + edPath}" title="Website editor"></iframe></div></div>`;
  const frame = $('#edFrame'), stage = $('#edStage'), fit = $('#edFit');
  const post = m => { if (frame.contentWindow) frame.contentWindow.postMessage(m, SHOP); };
  let sT; const sendState = (v = work) => { clearTimeout(sT); sT = setTimeout(() => { post({tiCopy: v.copy}); post({tiLayout: v.layout}); }, 120); };
  const state = () => { const live = same(work, st.pub), kept = same(work, st.saved);
    $('#edState').textContent = live ? 'Published' : kept ? 'Draft not published' : 'Unsaved changes'; $('#edPub').disabled = live; };
  const save = async () => { tidy(work); await api('settings', {draft: same(work, st.pub) ? null : work}); st.saved = clone(work); setDirty(false); state(); toast('Draft saved'); };
  const changed = () => { tidy(work); sendState(); state(); if (same(work, st.saved)) setDirty(false); else setDirty(true, save, () => { const pv = showing === work; work = clone(st.saved); if (pv) showing = work; sendState(showing || work); state(); }); };
  // the page at desktop width, scaled down to fit when the panel is narrower; on Phone, a phone's width
  const size = () => { const w = stage.clientWidth, h = stage.clientHeight; if (edDevice === 'phone') { fit.style.cssText = ''; return; }
    const W = Math.max(w, 1180), k = w / W; fit.style.width = W + 'px'; fit.style.height = h / k + 'px'; fit.style.transform = k < 1 ? `scale(${k})` : ''; };
  const ro = new ResizeObserver(size); ro.observe(stage); size();
  const kit = imgs ? mediaKit(imgs, () => { frame.src = SHOP + (page ? page.path : edPath); }) : null;
  const onMsg = e => { if (e.source !== frame.contentWindow || !e.data || typeof e.data !== 'object') return; const d = e.data;
    if (d.tiReady) { page = d.tiReady; const opt = ED_PAGES.find(([u]) => u === page.path); if (opt) { edPath = opt[0]; $('#edPage').value = opt[0]; }
      post({tiMode: showing ? 'browse' : edMode}); post({tiDevice: edDevice}); sendState(showing || work); }
    if (showing) return;
    if (d.tiText) { const {sc, o, v} = d.tiText, m = work.copy[sc] = work.copy[sc] || {}; if (v === o) delete m[o]; else m[o] = v; changed(); }
    if (d.tiStyle) { const {sc, o, st: x} = d.tiStyle, all = work.copy._style = work.copy._style || {}, m = all[sc] = all[sc] || {}; if (x) m[o] = x; else delete m[o]; changed(); }
    if (d.tiReset) { for (const {sc, o} of d.tiReset) { if (work.copy[sc]) delete work.copy[sc][o]; if (work.copy._style && work.copy._style[sc]) delete work.copy._style[sc][o]; } changed(); }
    if (d.tiSec && page) { const {id, op, v} = d.tiSec, ids = page.sections.map(x => x.id), L = work.layout[page.page] = work.layout[page.page] || {};
      const order = [...(L.order || []).filter(x => ids.includes(x)), ...ids.filter(x => !(L.order || []).includes(x))], i = order.indexOf(id);
      if (op === 'up' && i > 0) [order[i - 1], order[i]] = [order[i], order[i - 1]];
      if (op === 'down' && i > -1 && i < order.length - 1) [order[i + 1], order[i]] = [order[i], order[i + 1]];
      L.order = order.join() === ids.join() ? [] : order;
      if (op === 'hide') L.hidden = [...new Set([...(L.hidden || []), id])]; if (op === 'show') L.hidden = (L.hidden || []).filter(x => x !== id);
      if (op === 'space') { L.space = L.space || {}; if (v) L.space[id] = v; else delete L.space[id]; }
      changed(); }
    if (d.tiImg) { if (!kit) return toast('Photos could not be loaded. Use the Media tab', true);
      if (d.tiImg.hero != null) return kit.heroSlot(d.tiImg.hero); if (d.tiImg.comm != null) return kit.commItem(d.tiImg.comm);
      const x = imgs.images.find(i => i.path === d.tiImg.path); if (x) return kit.open(x);
      toast('This picture is part of the design and cannot be changed here', true); } };
  addEventListener('message', onMsg);
  leave = () => { removeEventListener('message', onMsg); ro.disconnect(); clearTimeout(sT); };
  frame.addEventListener('load', () => { page = null; post({tiEdit: 1}); sendState(showing || work); });
  $('#edPage').addEventListener('change', e => { edPath = e.target.value; frame.src = SHOP + edPath; });
  $('#edDev').addEventListener('click', e => { const b = e.target.closest('[data-v]'); if (!b) return; edDevice = b.dataset.v; $$('#edDev button').forEach(x => x.setAttribute('aria-pressed', x === b));
    stage.classList.toggle('phone', edDevice === 'phone'); size(); post({tiDevice: edDevice}); });
  $('#edMode').addEventListener('click', e => { const b = e.target.closest('[data-v]'); if (!b || showing) return; edMode = b.dataset.v; $$('#edMode button').forEach(x => x.setAttribute('aria-pressed', x === b)); post({tiMode: edMode}); });
  // looking at an earlier version: the page shows it, without editing, until Back to your draft
  const show = (v, label) => { showing = v; $('#edPrev').setAttribute('aria-pressed', 'false'); post({tiMode: 'browse'}); sendState(v); const n = $('#edNote'); n.hidden = false;
    n.innerHTML = `<span>Showing ${esc(label)}</span><button class="btn g sm" id="edBack">Back to your draft</button>`;
    $('#edBack').addEventListener('click', endPreview); };
  const publish = async (v, btn) => { const r = await api('publish', v); history = r.history; st = {pub: {copy: r.copy, layout: r.layout}, saved: {copy: clone(r.copy), layout: clone(r.layout)}};
    work = clone(st.saved); setDirty(false); endPreview(); state(); };
  // Preview: the draft exactly as visitors will see it, with nothing to edit, inside the panel
  const preview = () => { if (showing && showing !== work) return; showing = work; post({tiMode: 'browse'}); sendState(); const n = $('#edNote'); n.hidden = false; $('#edPrev').setAttribute('aria-pressed', 'true');
    n.innerHTML = `<span>Preview of your changes. Nothing is live yet</span><span class="act"><button class="btn g sm" id="edBack">Back to editing</button><button class="btn go sm" id="edPub2">Publish</button></span>`;
    $('#edBack').addEventListener('click', endPreview); $('#edPub2').addEventListener('click', e => askPublish(e.currentTarget)); };
  const endPreview = () => { showing = null; $('#edNote').hidden = true; $('#edPrev').setAttribute('aria-pressed', 'false'); post({tiMode: edMode}); sendState(); };
  const askPublish = async btn => { const a = await sure({body: `<p>${LIVE}</p><p class="hint">Select Preview to see them first.</p>`, preview: true});
    if (a === 'preview') return preview(); if (a === 'yes') run(btn, () => publish(work), 'Published'); };
  $('#edPrev').addEventListener('click', () => showing === work ? endPreview() : preview());
  $('#edPub').addEventListener('click', e => askPublish(e.currentTarget));
  $('#edHist').addEventListener('click', () => { const rows = [...history.map((h, i) => [h, i === 0 && same(h, st.pub) ? 'Live' : '', when(h.at)]), [{copy: {}, layout: {}}, same({}, st.pub) ? 'Live' : '', 'Original website']];
    drawer('History', `<p class="hint" style="margin-bottom:14px">Each time you publish, that version is kept here (the last 20). Photos and videos are not included: they change as soon as you save them.</p>
      <div class="picks">${rows.map(([h, tag, name], i) => `<div class="hrow"><b>${esc(name)}${tag ? ` <span class="pill Paid">${tag}</span>` : ''}</b><span class="act"><button class="btn g sm" data-show="${i}">View</button>${tag ? '' : `<button class="btn g sm" data-restore="${i}">Restore</button>`}</span></div>`).join('')}</div>`,
      same(st.saved, st.pub) && same(work, st.pub) ? '' : '<button class="btn danger" id="edDrop">Discard draft</button>', {kind: 'history'});
    $$('[data-show]').forEach(b => b.addEventListener('click', () => { const [h, , name] = rows[+b.dataset.show]; show(h, name === 'Original website' ? 'the original website' : `the version published ${name}`); }));
    $$('[data-restore]').forEach(b => b.addEventListener('click', e => { const [h, , name] = rows[+b.dataset.restore]; const btn = e.currentTarget; sure({body: `<p>${LIVE}</p><p>${name === 'Original website' ? 'The original website' : `The version from ${esc(name)}`} will replace what is live now, and any unpublished changes will be cleared.</p>`, yes: 'Restore'}).then(a => { if (a !== 'yes') return;
      run(btn, async () => { await publish({copy: h.copy, layout: h.layout}); closeDrawer(); }, 'Restored'); }); }));
    const dr = $('#edDrop'); dr && dr.addEventListener('click', e => { if (!confirm('Discard every change that has not been published?')) return;
      run(e.currentTarget, async () => { await api('settings', {draft: null}); st.saved = clone(st.pub); work = clone(st.pub); setDirty(false); sendState(); state(); closeDrawer(); }, 'Draft discarded'); }); });
  state(); };

// ---------- website copy ----------
// /copy.json lists every piece of wording on the site, page by page. Changes are saved as {page: {original: new wording}}.
let copyPg = 'index';
const copyTab = async () => { const [{settings: s}, man] = await Promise.all([api('settings'), fetch('/copy.json', {cache: 'no-store'}).then(r => r.json())]);
  let st = siteState(s), copy = clone(st.saved.copy);
  const pages = man.pages, stOf = id => (copy._style || {})[id] || {}, count = id => new Set([...Object.keys(copy[id] || {}), ...Object.keys(stOf(id))]).size;
  const SIZES = [12, 13, 14, 15, 16, 17, 18, 20, 22, 24, 28, 32, 36, 42, 48, 56, 64], ALIGN = [['left', 'Left'], ['center', 'Centre'], ['right', 'Right']];
  const opts = (list, cur) => list.map(([v, n]) => `<option value="${v}"${String(cur) === String(v) ? ' selected' : ''}>${n}</option>`).join('');
  const styleRow = st => `<div class="sty"><label>Font size <select class="input" data-st="size"><option value="">Default</option>${opts(SIZES.map(n => [n, n + 'px']), st.size)}</select></label>
    <label>Alignment <select class="input" data-st="align"><option value="">Default</option>${opts(ALIGN, st.align)}</select></label></div>`;
  view.innerHTML = head('Copy', '', '<span class="hint" id="cState"></span><button class="btn pv" id="cPrev">Preview</button><button class="btn go" id="cPub">Publish</button>', 'Every piece of wording as a list. Save keeps a draft; Publish puts it on the website') + '<div class="copy"><div class="pages" id="cPages"></div><div class="fields" id="cList"></div></div>';
  const state = () => { const v = {copy, layout: st.saved.layout}, live = same(v, st.pub);
    $('#cState', view).textContent = live ? 'Published' : dirty ? 'Unsaved changes' : 'Draft not published'; $('#cPub', view).disabled = live; };
  const list = $('#cList', view);
  const nav = () => { $('#cPages', view).innerHTML = pages.map(g => [g.id, g.id === 'all' ? 'All pages' : g.name]).map(([id, n]) => `<button data-pg="${id}" aria-current="${id === copyPg}">${esc(n)}${count(id) ? `<span class="n">${count(id)}</span>` : ''}</button>`).join(''); };
  const draw = () => { nav();
    { const g = pages.find(x => x.id === copyPg), mine = copy[copyPg] || {};
      const sts = stOf(copyPg);
      list.innerHTML = `<input class="input q" id="cQ" placeholder="Search ${esc(g.id === 'all' ? 'every page' : g.name)}">` + g.items.map(t => { const ch = t in mine, st = sts[t] || {};
        return `<div class="fld${ch || sts[t] ? ' ch' : ''}" data-s="${esc(t.toLowerCase())}" data-o="${esc(t)}"><textarea class="input" rows="1" data-o="${esc(t)}">${esc(ch ? mine[t] : t)}</textarea>
          ${styleRow(st)}<div class="was"${ch ? '' : ' hidden'}>Was: ${esc(t)} <button class="link" data-r>Restore</button></div></div>`; }).join('');
      $('#cQ', list).addEventListener('input', e => { const q = e.target.value.toLowerCase(); $$('.fld', list).forEach(f => f.hidden = !(f.dataset.s.includes(q) || $('textarea', f).value.toLowerCase().includes(q))); }); }
    $$('textarea', list).forEach(grow); };
  const save = async () => { const v = {copy, layout: st.saved.layout}; await api('settings', {draft: same(v, st.pub) ? null : v}); st.saved = clone(v); setDirty(false); state(); toast('Draft saved'); };
  const changed = () => { setDirty(true, save, () => { copy = clone(st.saved.copy); draw(); sendDraft(copy); state(); }); sendDraft(copy); state(); };
  draw(); draft = () => copy; state();
  $('#cPub', view).addEventListener('click', async e => { const btn = e.currentTarget, a = await sure({body: `<p>${LIVE}</p><p class="hint">Select Preview to see them first.</p>`, preview: true});
    if (a === 'preview') return preview(PREVIEW_PATH[copyPg] || '/'); if (a !== 'yes') return;
    run(btn, async () => { const r = await api('publish', {copy, layout: st.saved.layout}); st = {pub: {copy: r.copy, layout: r.layout}, saved: {copy: clone(r.copy), layout: clone(r.layout)}}; copy = clone(r.copy); setDirty(false); draw(); state(); }, 'Published'); });
  $('#cPrev', view).addEventListener('click', () => preview(PREVIEW_PATH[copyPg] || '/'));
  $('#cPages', view).addEventListener('click', e => { const b = e.target.closest('[data-pg]'); if (!b) return; copyPg = b.dataset.pg; draw(); scrollTo({top: 0, behavior: 'smooth'}); if (panel === 'preview' && PREVIEW_PATH[copyPg]) preview(PREVIEW_PATH[copyPg]); });
  list.addEventListener('input', e => { const ta = e.target;
    if (ta.dataset.o != null) { const o = ta.dataset.o, v = ta.value.replace(/\s*\n\s*/g, ' '), m = copy[copyPg] = copy[copyPg] || {};
      if (v === o) delete m[o]; else m[o] = v; const f = ta.closest('.fld'); f.classList.toggle('ch', v !== o || o in stOf(copyPg)); $('.was', f).hidden = v === o; nav(); changed(); } });
  list.addEventListener('change', e => { const sel = e.target; if (!sel.dataset.st) return; const f = sel.closest('.fld'), o = f.dataset.o;
    const all = copy._style = copy._style || {}, m = all[copyPg] = all[copyPg] || {}, st = {...(m[o] || {})};
    if (sel.value) st[sel.dataset.st] = sel.dataset.st === 'size' ? +sel.value : sel.value; else delete st[sel.dataset.st];
    if (Object.keys(st).length) m[o] = st; else delete m[o];
    if (!Object.keys(m).length) delete all[copyPg]; if (!Object.keys(all).length) delete copy._style;
    f.classList.toggle('ch', o in (copy[copyPg] || {}) || o in stOf(copyPg)); nav(); changed(); });
  list.addEventListener('click', e => {
    if (e.target.closest('[data-r]')) { const ta = $('textarea', e.target.closest('.fld')); ta.value = ta.dataset.o; ta.dispatchEvent(new Event('input', {bubbles: true})); grow(ta); } });
};

// ---------- emails: drafts in TIARAE's voice, sent through Loops ----------
const FIELD = /\{([a-z][a-z ]*)\}/gi;
const fieldsOf = t => [...new Set([...String(t).matchAll(FIELD)].map(m => m[1].toLowerCase()))];
const ORDER_FIELDS = o => ({'first name': String(o.name || '').split(' ')[0], 'order number': o.number,
  items: o.items.map(x => `${x.name} ${x.s} ${String(x.l).replace('″', ' inches')} × ${x.q}`).join(', '),
  discount: o.discount ? '–' + naira(o.discount) : 'None', delivery: o.delivery ? naira(o.delivery) : 'Free', total: naira(o.total),
  address: `${o.name}, ${o.address}, ${o.area}, ${city(o.city)}`,
  'delivery time': o.city === 'lagos' ? 'Orders in Lagos are delivered within 24 to 48 hours.' : 'Orders to Ibadan take 2 to 5 working days.'});
const ORDER_KEYS = ['first name', 'order number', 'items', 'discount', 'delivery', 'total', 'address'];
const ETAS = ['15 minutes', '30 minutes', '45 minutes', '1 hour', '1.5 hours', '2 hours', '3 hours', '4 hours', '5 hours', '6 hours'];
const etaLine = t => t;
// what each draft may contain in brackets, so every saved draft is one Loops can send
const SITE_FIELDS = {order: ['first name', 'order number', 'items', 'discount', 'delivery', 'total', 'address', 'delivery time', 'shop link'],
  welcome: ['first name', 'shop link'], signup: ['first name', 'shop link', 'unsubscribe link'], reset: ['first name', 'reset link', 'shop link']};
const insertable = (d, def) => { const own = def ? fieldsOf(def.subject + def.body) : [];
  if (d.type === 'auto') return SITE_FIELDS[d.id] || own;
  if (d.type === 'list') return [...new Set(['first name', 'shop link', ...own])];
  return [...new Set([...ORDER_KEYS, 'delivery time', 'shop link', ...own])]; };
const neat = t => t.replace(/\{\s*([a-z][a-z ]*?)\s*\}/gi, (m, f) => `{${f.toLowerCase().replace(/\s+/g, ' ')}}`);
const problem = (d, def, subject, preview, body) => {
  if (/[{}]/.test(preview)) return 'Preview cannot contain curly brackets';
  for (const t of [subject, body]) { const bad = t.match(/\{[^{}]*\}|[{}]/g) || [];
    for (const x of bad) { if (!/^\{\s*[a-z][a-z ]*\s*\}$/i.test(x)) return x.length < 2 ? 'Curly brackets must come in pairs, such as {first name}' : `${x} can only contain letters and spaces`;
      const f = neat(x).slice(1, -1); if (d.type === 'auto' && !insertable(d, def).includes(f)) return `{${f}} is not filled in by the website`; } }
  return ''; };
const SAMPLE = {'first name': 'Ada', 'order number': 'TH-10001', items: 'Amara Curls Black 24 inches × 6', discount: 'None', delivery: 'Free', total: '₦54,000',
  address: 'Ada Obi, 12 Admiralty Way, Lekki, Lagos', 'delivery time': 'Orders in Lagos are delivered within 24 to 48 hours.', 'reset link': 'https://tiaraehair.com/reset', 'unsubscribe link': 'https://tiaraehair.com/unsubscribe'};
let mail = null, mailTab = '', ordersCache = null;
const loadMail = async () => { mail = await api('emails'); return mail; };
const saveMail = async () => { const r = await api('emails', {drafts: mail.drafts}); if (r.warning) toast(r.warning, true); return r; };
// the email as it will read, with anything still to fill in marked
const render = (t, vals) => esc(t).replace(FIELD, (m, f) => { const v = vals[f.toLowerCase()]; return v ? esc(v) : `<mark>${esc(m)}</mark>`; });
const pv = (d, vals) => `<div class="mailpv"><div class="mp-h"><b>${render(d.subject, vals)}</b><span>${esc(d.preview || '')}</span></div>
  <div class="mp-w"><div class="mp-c"><img src="/assets/email/banner.png" alt="TIARAE"><div class="mp-b">${String(d.body).split(/\n\s*\n/).filter(p => p.trim()).map(p => `<p>${render(p.trim(), vals).replace(/\n/g, '<br>')}</p>`).join('')}</div></div></div></div>`;

const TYPE_NAME = {auto: 'Automatic', customer: 'Customer', list: 'Mailing list'};
const sentLog = () => drawer('Sent', `<div class="tbl"><table class="cards"><thead><tr><th>Email</th><th>To</th><th class="num">Sent</th></tr></thead><tbody>${mail.log.map(l => `<tr><td class="c-a">${esc(l.subject)}<small>${esc(l.name)}</small></td><td class="c-c">${esc(l.to)}${l.status && l.status !== 'Sent' ? ` <span class="hint">${esc(l.status)}</span>${l.error ? tip(l.error) : ''}` : ''}</td><td class="num c-d">${when(l.at)}</td></tr>`).join('')}</tbody></table>${mail.log.length ? '' : '<div class="empty">None</div>'}</div>`, '', {wide: true});
const emails = async () => { await loadMail();
  view.innerHTML = head('Emails', '', '<button class="btn g" id="eSent">Sent</button><button class="btn" id="eNew">New draft</button>', 'Emails in TIARAE’s voice, ready to edit and send') +
    (mail.connected ? '' : '<div class="card notice">Loops is not connected</div>') + `
    <input class="input" id="q" placeholder="Search" style="margin-bottom:10px">
    <div class="filters"><label class="pick"><select id="eType" aria-label="Type"><option value="">Type</option>${Object.entries(TYPE_NAME).map(([k, n]) => `<option value="${k}"${k === mailTab ? ' selected' : ''}>${n}</option>`).join('')}</select>${caret}</label></div>
    <div class="tbl"><table class="cards"><thead><tr><th>Draft</th><th>Subject</th><th>Type</th><th class="num">Last sent</th></tr></thead><tbody id="eRows"></tbody></table><div class="empty" id="eNone" hidden>None</div></div>`;
  const last = id => mail.log.find(l => l.draft === id);
  const draw = () => { const q = $('#q', view).value.toLowerCase(), list = mail.drafts.filter(d => (!mailTab || d.type === mailTab) && `${d.name} ${d.subject} ${d.when}`.toLowerCase().includes(q));
    $('#eRows').innerHTML = list.map(d => { const l = last(d.id);
      return `<tr class="click" data-id="${esc(d.id)}"><td class="c-a">${esc(d.name)}${d.when ? tip(d.when) : ''}</td><td class="c-c">${esc(d.subject)}</td><td class="c-x">${TYPE_NAME[d.type]}</td><td class="num c-d">${l ? day(l.at) : '<span class="hint">N/A</span>'}</td></tr>`; }).join('');
    $('#eNone').hidden = !!list.length;
    $$('tr[data-id]', view).forEach(tr => tr.addEventListener('click', () => openDraft(mail.drafts.find(d => d.id === tr.dataset.id)))); };
  $('#eType', view).addEventListener('change', e => { mailTab = e.target.value; draw(); });
  $('#q', view).addEventListener('input', draw);
  $('#eSent', view).addEventListener('click', sentLog);
  $('#eNew', view).addEventListener('click', () => { const type = mailTab === 'list' ? 'list' : 'customer';
    openDraft({id: 'd' + Date.now().toString(36), type, name: '', when: '', subject: '', preview: '', body: 'Hello {first name},\n\n\n\n' + (type === 'list' ? 'With love,\nTIARAEHAIR.' : 'Warm regards,\nTIARAEHAIR.'), fresh: true}, {tab: 'edit'}); });
  draw(); };

// one draft in the side panel: Write to change it, Send to fill in the details and send it
const openDraft = async (d, ctx = {}) => { if (!mail) await loadMail();
  let tab = ctx.tab || (d.type === 'auto' ? 'edit' : 'send'), vals = {};
  const auto = d.type === 'auto', list = d.type === 'list', def = mail.defaults.find(x => x.id === d.id);
  const base = list ? {} : auto ? {...SAMPLE} : {}; if (ctx.order) { Object.assign(base, ORDER_FIELDS(ctx.order)); if (!auto) delete base['delivery time']; }
  const shop = mail.site; vals = {...base, 'shop link': shop};
  const tools = auto ? '' : `<div class="seg" id="dTab"><button data-t="send">Send</button><button data-t="edit">Write</button></div>`;
  const draw = () => {
    $$('#dTab button').forEach(b => b.setAttribute('aria-pressed', b.dataset.t === tab));
    if (tab === 'edit') {
      $('#dBody').innerHTML = `        ${auto ? '' : `<label class="f">Name<input class="input" data-e="name" value="${esc(d.name)}" ></label>
        <label class="f">Use case<input class="input" data-e="when" value="${esc(d.when)}" ></label>`}
        <label class="f">Subject<input class="input" data-e="subject" value="${esc(d.subject)}"></label>
        <label class="f">Preview<input class="input" data-e="preview" value="${esc(d.preview)}" ></label>
        <label class="f"><span>Message${tip('Details in {curly brackets} are filled in when sending')}</span><textarea class="input" data-e="body" rows="14">${esc(d.body)}</textarea></label>
        <p class="hint" id="eChk" hidden></p>
        ${def && (def.subject !== d.subject || def.body !== d.body || def.preview !== d.preview) ? '<button class="link" id="eRestore" style="margin-top:10px">Restore</button>' : ''}`;
      const check = () => { const msg = problem(d, def, $('[data-e=subject]').value, $('[data-e=preview]').value, $('[data-e=body]').value), c = $('#eChk');
        c.hidden = !msg; c.textContent = msg || ''; const sv = $('#eSave'); if (sv) sv.disabled = !!msg; };
      $('#dBody').oninput = check;
      $('#dFoot').innerHTML = `${auto || d.fresh ? '<span></span>' : '<button class="btn g" id="eDup">Duplicate</button>'}${!auto && !def && !d.fresh ? '<button class="btn g" id="eDel">Delete</button>' : ''}<button class="btn" id="eSave">Save</button>`;
      $$('#dBody textarea').forEach(grow); check();
      $('#eSave').addEventListener('click', e => run(e.currentTarget, async () => { const f = {}; $$('[data-e]').forEach(i => f[i.dataset.e] = i.dataset.e === 'subject' || i.dataset.e === 'body' ? neat(i.value.trim()) : i.value.trim());
        if (!auto && !f.name) throw new Error('Give the draft a name'); if (!f.subject || !f.body) throw new Error('Add a subject and a message');
        Object.assign(d, f); if (d.fresh) { delete d.fresh; mail.drafts.push(d); } await saveMail(); if (current === 'emails') emails(); if (!auto) { tab = 'send'; draw(); } }, 'Draft saved'));
      const rs = $('#eRestore'); rs && rs.addEventListener('click', () => { Object.assign(d, {subject: def.subject, preview: def.preview, body: def.body}); draw(); toast('Original wording restored. Select Save to keep it'); });
      const du = $('#eDup'); du && du.addEventListener('click', () => openDraft({...d, id: 'd' + Date.now().toString(36), name: d.name + ' copy', fresh: true}, {tab: 'edit'}));
      const de = $('#eDel'); de && de.addEventListener('click', e => { if (confirm(`Delete “${d.name}”?`)) run(e.currentTarget, async () => { mail.drafts = mail.drafts.filter(x => x !== d); await saveMail(); closeDrawer(); if (current === 'emails') emails(); }, 'Draft deleted'); });
      return; }
    // send
    const all = fieldsOf(d.subject + d.body).filter(f => f !== 'shop link' && !(list && f === 'first name'));
    const fromOrder = list ? [] : all.filter(f => ORDER_KEYS.includes(f)), ask = all.filter(f => !fromOrder.includes(f) && f !== 'delivery time'), eta = !list && all.includes('delivery time');
    $('#dBody').innerHTML = `${list ? '' : `<label class="f"><span>Order${tip('Choose an order to fill in the details')}</span><span class="pick wide"><select id="eOrd" aria-label="Order"><option value="">None</option></select>${caret}</span></label><label class="f">To<input class="input" id="eTo" type="email" value="${esc(ctx.order ? ctx.order.email : '')}" placeholder="customer@example.com"></label>`}
      ${eta ? `<label class="f">Delivery time<span class="pick wide"><select id="eEta" aria-label="Delivery time"><option value="">Choose</option>${ETAS.map(t => `<option${vals['delivery time'] === etaLine(t) ? ' selected' : ''}>${t}</option>`).join('')}</select>${caret}</span></label>` : ''}
      ${ask.length ? `<div class="fills">${ask.map(f => `<label class="f">${esc(f[0].toUpperCase() + f.slice(1))}<input class="input" data-v="${esc(f)}" value="${esc(vals[f] || '')}"></label>`).join('')}</div>` : ''}
      ${list ? `<label class="f">Send to<select class="input" id="eList"><option value="">Everyone subscribed</option></select></label>
        <label class="f">When<select class="input" id="eWhen"><option value="">Now</option><option value="later">Later</option></select></label>
        <input class="input" type="datetime-local" id="eAt" hidden style="margin-top:8px">
        <div class="copyrow" style="margin-top:16px"><input class="input" id="eTest" type="email" placeholder="Send a test to"><button class="btn g" id="eTestB">Send test</button></div>` : ''}
      <p class="hint" style="margin:18px 0 8px">Preview</p><div id="ePv"></div>`;
    $('#dFoot').innerHTML = `<span></span><button class="btn" id="eSend">${list ? 'Send all' : 'Send'}</button>`;
    const refresh = () => { $$('[data-v]').forEach(i => vals[i.dataset.v] = i.value.trim()); const shown = list ? {...vals, 'first name': 'Ada'} : vals;
      const e = $('#eEta'); if (e) { if (e.value) vals['delivery time'] = etaLine(e.value); else delete vals['delivery time']; }
      $('#ePv').innerHTML = pv(d, shown);
      // Send stays off until everything is in place, so a send cannot fail for missing details
      const to = $('#eTo'), ready = list || ((!fromOrder.length || ctx.order) && (!eta || vals['delivery time']) && ask.every(f => vals[f] || f === 'first name') && /^\S+@\S+\.\S+$/.test(to ? to.value.trim() : ''));
      const b = $('#eSend'); if (b) b.disabled = !ready; };
    $('#dBody').oninput = refresh; refresh();
    if (!list) { const sel = $('#eOrd'), cur = ctx.order;
      const fillOpts = os => { if (!$('#eOrd')) return; const all = cur && !os.some(o => o.id === cur.id) ? [cur, ...os] : os;
        sel.insertAdjacentHTML('beforeend', all.map(o => `<option value="${esc(o.id)}"${cur && o.id === cur.id ? ' selected' : ''}>${esc(`${o.number || 'Unpaid'}, ${o.name}, ${naira(o.total)}`)}</option>`).join(''));
        sel.onchange = () => { const o = all.find(x => String(x.id) === sel.value); ctx.order = o || null;
          if (o) { const keep = vals['delivery time']; Object.assign(vals, ORDER_FIELDS(o)); if (eta) { if (ETAS.some(t => etaLine(t) === keep)) vals['delivery time'] = keep; else delete vals['delivery time']; } } else for (const k of ORDER_KEYS) delete vals[k];
          const to = $('#eTo').value; draw(); $('#eTo').value = o ? o.email : (cur ? '' : to); }; };
      (ordersCache ? Promise.resolve(ordersCache) : api('orders?status=&q=').then(r => (ordersCache = r.orders))).then(fillOpts).catch(() => {}); }
    if (list) { api('email-lists').then(r => { const s = $('#eList'); if (s) s.insertAdjacentHTML('beforeend', r.lists.map(l => `<option value="${esc(l.id)}">${esc(l.name)}</option>`).join('')); }).catch(() => {});
      $('#eWhen').addEventListener('change', e => { $('#eAt').hidden = e.target.value !== 'later'; });
      $('#eTestB').addEventListener('click', e => run(e.currentTarget, async () => { refresh(); await api('email-campaign', {id: d.id, vars: vals, test: $('#eTest').value.trim(), list: $('#eList').value}); }, 'Test sent')); }
    $('#eSend').addEventListener('click', e => { refresh();
      if (list) { const at = $('#eWhen').value === 'later' ? $('#eAt').value : ''; if ($('#eWhen').value === 'later' && !at) return toast('Choose a date and time', true);
        if (!confirm(at ? `Schedule “${d.name}” for ${when(at)}?` : `Send “${d.name}” to the mailing list now?`)) return;
        return run(e.currentTarget, async () => { const r = await api('email-campaign', {id: d.id, vars: vals, list: $('#eList').value, when: at ? new Date(at).toISOString() : ''});
          if (r.status === 'Draft') { toast('Saved in Loops. Open it there to send'); window.open(r.url, '_blank', 'noopener'); } else toast(at ? 'Scheduled' : 'Sending to the mailing list');
          await loadMail(); if (current === 'emails') emails(); }); }
      if (fromOrder.length && !ctx.order) return toast('Choose an order', true); const miss = ask.find(f => !vals[f] && f !== 'first name'); if (miss) return toast(`Fill in ${miss}`, true); if (eta && !vals['delivery time']) return toast('Choose a delivery time', true);
      const to = $('#eTo').value.trim(); if (!to) return toast('Enter who it is to', true);
      run(e.currentTarget, async () => { await api('email-send', {id: d.id, to, vars: vals}); await loadMail(); if (current === 'emails') emails(); closeDrawer(); }, 'Email sent'); });
  };
  drawer(d.fresh ? 'New draft' : d.name, '', ' ', {wide: true, tools});
  $$('#dTab button').forEach(b => b.addEventListener('click', () => { tab = b.dataset.t; draw(); }));
  draw(); };

// from an order: choose which email to send
const emailCustomer = async o => { if (!mail) await loadMail();
  drawer(`Email ${o.name.split(' ')[0]}`, `<div class="picks">${mail.drafts.filter(d => d.type === 'customer').map(d => `<button data-id="${esc(d.id)}"><b>${esc(d.name)}${d.when ? tip(d.when) : ''}</b></button>`).join('')}</div>`, '', {wide: true});
  $$('.picks button').forEach(b => b.addEventListener('click', () => openDraft(mail.drafts.find(d => d.id === b.dataset.id), {order: o, tab: 'send'}))); };

// ---------- media helpers: photos fitted to a size, and video cover photos ----------
const imgSrc = (p, ver) => ver[p] ? `/api/img?p=${encodeURIComponent(p)}&v=${ver[p]}` : '/' + p;
const loadImg = src => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error('That file could not be opened. Please choose a JPG or PNG photo')); i.src = src; });
const blobOf = c => new Promise(ok => c.toBlob(ok, 'image/jpeg', 0.86));
// draws a photo or video frame into the original's size, cropped from the centre
const cover = (src, sw0, sh0, w, h, png) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d');
  if (!png) { g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); } const r = Math.max(w / sw0, h / sh0), sw = w / r, sh = h / r;
  g.drawImage(src, (sw0 - sw) / 2, (sh0 - sh) / 2, sw, sh, 0, 0, w, h); return c; };
const fitPhoto = async (file, w, h, png) => { const url = URL.createObjectURL(file);
  try { const i = await loadImg(url), c = cover(i, i.naturalWidth, i.naturalHeight, w, h, png);
    if (png) return new Promise(ok => c.toBlob(ok, 'image/png'));
    for (const q of [0.86, 0.78, 0.7, 0.6]) { const b = await new Promise(ok => c.toBlob(ok, 'image/jpeg', q)); if (b.size < 2.8e6) return b; }
    return new Promise(ok => c.toBlob(ok, 'image/jpeg', 0.5)); } finally { URL.revokeObjectURL(url); } };
// ---------- home page uploads: any photo or video, stored as a new file, in parts so long videos fit ----------
const mediaSrc = (p, ver) => /^media\//.test(p) ? `/api/img?p=${encodeURIComponent(p)}` : imgSrc(p, ver);
const newId = () => Array.from(crypto.getRandomValues(new Uint8Array(10)), b => (b % 36).toString(36)).join('') + Date.now().toString(36);
// a photo scaled so its longest side is at most `max`, as a JPEG
const shrink = async (file, max) => { const url = URL.createObjectURL(file);
  try { const i = await loadImg(url), r = Math.min(1, max / Math.max(i.naturalWidth, i.naturalHeight)), w = Math.round(i.naturalWidth * r), h = Math.round(i.naturalHeight * r);
    const c = cover(i, i.naturalWidth, i.naturalHeight, w, h); return new Promise(ok => c.toBlob(ok, 'image/jpeg', 0.86)); } finally { URL.revokeObjectURL(url); } };
// the cover photo for a video, taken from its first second at the video's own shape
const videoStill = file => new Promise((ok, no) => { const v = document.createElement('video'), url = URL.createObjectURL(file); v.muted = true; v.playsInline = true; v.preload = 'auto';
  const bad = () => { URL.revokeObjectURL(url); no(new Error('That video could not be opened. Please choose an MP4 or MOV video')); };
  v.onloadeddata = () => { if (!v.videoWidth) return bad(); v.currentTime = Math.min(0.5, (v.duration || 1) / 2); };
  v.onseeked = async () => { const r = Math.min(1, 1080 / Math.max(v.videoWidth, v.videoHeight)), w = Math.round(v.videoWidth * r), h = Math.round(v.videoHeight * r);
    const b = await blobOf(cover(v, v.videoWidth, v.videoHeight, w, h)); URL.revokeObjectURL(url); ok(b); };
  v.onerror = bad; v.src = url; });
// H.264 plays on every phone and browser; HEVC, the iPhone's default, does not play in most Android browsers
const plays = async file => { const b = new Uint8Array(await file.arrayBuffer()), has = t => { const c = [...t].map(x => x.charCodeAt(0));
    for (let i = 0, n = b.length - 3; i < n; i++) if (b[i] === c[0] && b[i + 1] === c[1] && b[i + 2] === c[2] && b[i + 3] === c[3]) return true; return false; };
  return has('avc1') || has('avc3'); };
const PART = 3.5e6;
const upload = async (path, blob, step) => { const type = path.endsWith('.mp4') ? 'video/mp4' : 'image/jpeg';
  for (let at = 0; at < blob.size; at += PART) { const piece = blob.slice(at, at + PART, type), q = `media-part?path=${encodeURIComponent(path)}&at=${at}&total=${blob.size}`;
    await api(q, piece).catch(() => api(q, piece)); if (step) step(Math.min(1, (at + PART) / blob.size)); } };

// ---------- media: the home page's banner and community section, and the shade photos ----------
const HERO_N = [[3, 'Three photos'], [2, 'Two photos'], [1, 'One photo']], HERO_R = {3: '3/4', 2: '4/3', 1: '21/9'};
const FOCUS = [[20, 'Top'], [45, 'Centre'], [80, 'Bottom']];
const near = y => FOCUS.reduce((a, f) => Math.abs(f[0] - y) < Math.abs(a[0] - y) ? f : a)[0];
const opts = (list, v) => list.map(([k, n]) => `<option value="${esc(k)}"${String(k) === String(v) ? ' selected' : ''}>${esc(n)}</option>`).join('');
// the banner, community and shade photo panels, opened from the Media tab or by selecting a photo in the editor; redraw runs after a change
const mediaKit = (d, redraw) => { const k = {ver: d.versions, home: d.home}, cat = d.catalogue;
  k.saveHome = async next => { const r = await api('home', next); k.home = r.home; redraw(); };
  // a banner photo: any photo, with the part to keep in view
  k.heroSlot = i => { const s = k.home.hero.slots[i], orig = d.original.hero.slots[i], r = HERO_R[k.home.hero.n]; let file = null;
    drawer(`Banner, photo ${i + 1}`, `<div class="imgv"><img id="hNow" src="${mediaSrc(s.src, k.ver)}" alt="" style="aspect-ratio:${r};object-position:50% ${+s.y}%"></div>
      <label class="btn g" style="margin-top:16px;width:100%">Choose photo<input type="file" id="hFile" accept="image/jpeg,image/png,image/webp,image/heic" hidden></label>
      <label class="f"><span>Focus${tip('The part of the photo kept in view')}</span><select class="input" id="hY">${opts(FOCUS, near(s.y))}</select></label>`,
      `${s.src !== orig.src ? '<button class="btn g" id="hRestore">Restore original</button>' : '<span></span>'}<button class="btn" id="hSave" disabled>Save</button>`);
    const ready = () => { $('#hSave').disabled = !file && +$('#hY').value === near(s.y); };
    $('#hY').addEventListener('change', () => { $('#hNow').style.objectPosition = `50% ${$('#hY').value}%`; ready(); });
    $('#hFile').addEventListener('change', async e => { const f = e.target.files[0]; if (!f) return;
      try { file = await shrink(f, 2400); $('#hNow').src = URL.createObjectURL(file); ready(); } catch (err) { e.target.value = ''; toast(err.message, true); } });
    const put = slot => { const slots = k.home.hero.slots.slice(); slots[i] = slot; return k.saveHome({...k.home, hero: {...k.home.hero, slots}}); };
    $('#hSave').addEventListener('click', e => { const b = e.currentTarget; run(b, async () => { let src = s.src;
      if (file) { src = `media/${newId()}.jpg`; b.textContent = 'Uploading'; await upload(src, file); }
      await put({src, y: file || +$('#hY').value !== near(s.y) ? +$('#hY').value : s.y}); closeDrawer(); }, 'Banner saved').then(() => { if (b.isConnected) b.textContent = 'Save'; }); });
    const rs = $('#hRestore'); rs && rs.addEventListener('click', e => { if (confirm('Restore the original photo?')) run(e.currentTarget, async () => { await put({...orig}); closeDrawer(); }, 'Original restored'); }); };

  // a community photo or video: new, replaced, captioned, linked to a product, moved or removed
  k.commItem = i => { const t = i >= 0 ? k.home.community[i] : null, n = k.home.community.length + (t ? 0 : 1); let pick = null;
    const prev = (kind, src, poster) => kind === 'video' ? `<video src="${src}" poster="${poster}" controls playsinline muted></video>` : kind ? `<img src="${src}" alt="">` : '<div class="none">No photo or video yet</div>';
    const shades = p => cat[p] ? cat[p].shades : [], lens = p => cat[p] ? cat[p].lens : [];
    drawer(t ? 'Community' : 'Add to community', `<div class="imgv tall" id="cNow">${t ? prev(t.kind, mediaSrc(t.src, k.ver), t.kind === 'video' ? mediaSrc(t.poster, k.ver) : '') : prev()}</div>
      <label class="btn g" style="margin-top:16px;width:100%"><span id="cPickT">${t ? 'Replace' : 'Choose photo or video'}</span><input type="file" id="cFile" accept="image/jpeg,image/png,image/webp,image/heic,video/mp4,video/quicktime" hidden></label>
      <label class="f"><span>Caption${tip('The style, for example Boho knotless')}</span><input class="input" id="cCap" maxlength="60" value="${esc(t ? t.caption : '')}"></label>
      <div class="fills"><label class="f"><span>Product${tip('Shows an Add to cart button for this hair')}</span><select class="input" id="cPro"><option value="">None</option>${opts(Object.entries(cat).map(([k, c]) => [k, c.name]), t ? t.product : '')}</select></label>
        <label class="f">Shade<select class="input" id="cSh"></select></label>
        <label class="f">Length<select class="input" id="cLen"></select></label>
        <label class="f">Position<select class="input" id="cPos">${opts(Array.from({length: n}, (_, k) => [k, String(k + 1)]), t ? i : n - 1)}</select></label></div>`,
      `${t ? '<button class="btn danger" id="cDel">Remove</button>' : '<span></span>'}<button class="btn g" data-close>Cancel</button><button class="btn" id="cSave">Save</button>`);
    $('[data-close]').addEventListener('click', closeDrawer);
    const fillPro = (sh, ln) => { const p = $('#cPro').value;
      $('#cSh').innerHTML = opts(shades(p).map(x => [x, x]), sh); $('#cLen').innerHTML = opts(lens(p).map(x => [x, inches(x)]), ln);
      $('#cSh').disabled = $('#cLen').disabled = !p; };
    fillPro(t && t.shade, t && t.length); $('#cPro').addEventListener('change', () => fillPro());
    const ready = () => { $('#cSave').disabled = !$('#cCap').value.trim() || !(t || pick); };
    $('#cCap').addEventListener('input', ready); ready();
    $('#cFile').addEventListener('change', async e => { const f = e.target.files[0]; if (!f) return; const label = $('#cPickT'), was = label.textContent; label.textContent = 'Opening';
      try { if (/^video\//.test(f.type) || /\.(mp4|mov|m4v)$/i.test(f.name)) {
          if (f.size > 40e6) throw new Error('That video is too large. Please keep it under 40 MB');
          if (!(await plays(f))) throw new Error('That video won’t play on every phone. On iPhone, set Settings, Camera, Formats to Most Compatible, then record again');
          const poster = await videoStill(f); pick = {kind: 'video', file: f, poster}; $('#cNow').innerHTML = prev('video', URL.createObjectURL(f), URL.createObjectURL(poster)); }
        else { const file = await shrink(f, 1600); pick = {kind: 'photo', file}; $('#cNow').innerHTML = prev('photo', URL.createObjectURL(file)); }
        label.textContent = 'Replace'; ready(); } catch (err) { e.target.value = ''; label.textContent = was; toast(err.message, true); } });
    $('#cSave').addEventListener('click', e => { const b = e.currentTarget; run(b, async () => { let item = t ? {...t} : {};
      if (pick) { const id = newId(); item = {kind: pick.kind};
        if (pick.kind === 'video') { b.textContent = 'Uploading'; item.poster = `media/${id}-poster.jpg`; await upload(item.poster, pick.poster); item.src = `media/${id}.mp4`;
          await upload(item.src, pick.file, f => { b.textContent = `Uploading ${Math.round(f * 100)}%`; }); }
        else { item.src = `media/${id}.jpg`; await upload(item.src, pick.file); } }
      const p = $('#cPro').value; item.caption = $('#cCap').value.trim(); item.product = p;
      if (p) { item.shade = $('#cSh').value; item.length = $('#cLen').value; } else { delete item.shade; delete item.length; }
      const list = k.home.community.slice(); if (t) list.splice(i, 1); list.splice(+$('#cPos').value, 0, item);
      await k.saveHome({...k.home, community: list}); closeDrawer(); }, t ? 'Saved' : 'Added').then(() => { if (b.isConnected) b.textContent = 'Save'; }); });
    const del = $('#cDel'); del && del.addEventListener('click', e => { if (confirm('Remove this from the home page?')) run(e.currentTarget, async () => {
      const list = k.home.community.slice(); list.splice(i, 1); await k.saveHome({...k.home, community: list}); closeDrawer(); }, 'Removed'); }); };

  // a shade photo: replaced at the original's size and file type
  k.open = async x => { const orig = await loadImg('/' + x.path), w = orig.naturalWidth, h = orig.naturalHeight, png = x.path.endsWith('.png'); let file = null;
    drawer(`${x.group}, ${x.name}`, `<div class="imgv"><img id="iNow" src="${imgSrc(x.path, k.ver)}" alt="" style="aspect-ratio:${w}/${h}"></div>
      <label class="btn g" style="margin-top:16px;width:100%">Choose photo<input type="file" id="iFile" accept="image/jpeg,image/png,image/webp,image/heic" hidden></label>`,
      `${k.ver[x.path] ? '<button class="btn g" id="iRestore">Restore original</button>' : '<span></span>'}<button class="btn" id="iSave" disabled>Save</button>`);
    $('#iFile').addEventListener('change', async e => { const f = e.target.files[0]; if (!f) return;
      try { file = await fitPhoto(f, w, h, png); $('#iNow').src = URL.createObjectURL(file); $('#iSave').disabled = false; } catch (err) { e.target.value = ''; toast(err.message, true); } });
    $('#iSave').addEventListener('click', e => run(e.currentTarget, async () => { const r = await api('image?path=' + encodeURIComponent(x.path), file); k.ver = r.versions; closeDrawer(); redraw(); }, 'Photo replaced'));
    const rs = $('#iRestore'); rs && rs.addEventListener('click', e => { if (confirm('Restore the original?')) run(e.currentTarget, async () => { const r = await api('image-restore', {paths: [x.path]}); k.ver = r.versions; closeDrawer(); redraw(); }, 'Original restored'); }); };
  return k; };
const media = async () => { const d = await api('images'), k = mediaKit(d, () => draw());
  const groups = [...new Set(d.images.map(x => x.group))], shut = media.shut || (media.shut = new Set(groups));
  const group = (g, n, inner, extra = '', info = '') => `<details class="mg"${shut.has(g) ? '' : ' open'} data-g="${esc(g)}"><summary><svg class="i" viewBox="0 0 24 24"><path d="m9 6 6 6-6 6"/></svg>${esc(g)}${info ? tip(info) : ''}<span class="n">${n}</span></summary>${extra}${inner}</details>`;
  const tile = x => `<button class="imgt" data-p="${esc(x.path)}"><span class="ph"><img src="${imgSrc(x.path, k.ver)}" alt="" loading="lazy"></span><span class="nm">${esc(x.name)}${k.ver[x.path] ? '<i class="dot" title="Replaced"></i>' : ''}</span></button>`;
  const heroTile = (s, i) => `<button class="imgt" data-hero="${i}"><span class="ph" style="aspect-ratio:${HERO_R[k.home.hero.n]}"><img src="${mediaSrc(s.src, k.ver)}" alt="" style="object-position:50% ${+s.y}%"></span><span class="nm">Photo ${i + 1}</span></button>`;
  const commTile = (t, i) => `<button class="imgt" data-c="${i}" draggable="true"><span class="ph tall"><img src="${mediaSrc(t.kind === 'video' ? t.poster : t.src, k.ver)}" alt="" loading="lazy">${t.kind === 'video' ? '<i class="play"></i>' : ''}</span><span class="nm">${esc(t.caption)}</span></button>`;
  const draw = () => { const h = k.home.hero;
    view.innerHTML = head('Media', '', '', 'Click a photo or video to change it. Changes go live at once') +
      group('Banner', h.n, `<div class="imgs hero n${h.n}">${h.slots.slice(0, h.n).map(heroTile).join('')}</div>`,
        `<div class="mrow"><span class="pick"><select id="hN" aria-label="Layout">${opts(HERO_N, h.n)}</select>${caret}</span></div>`, 'The photos across the top of the home page') +
      group('Community', k.home.community.length, `<div class="imgs comm">${k.home.community.map(commTile).join('')}<button class="imgt add" id="cAdd"><span class="ph tall"><svg class="i" viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg></span><span class="nm">Add</span></button></div>`,
        '', '“You’re in good company” on the home page. Drag to reorder') +
      groups.map(g => { const xs = d.images.filter(x => x.group === g); return group(g, xs.length, `<div class="imgs">${xs.map(tile).join('')}</div>`); }).join('');
    $$('details.mg', view).forEach(el => el.addEventListener('toggle', () => el.open ? shut.delete(el.dataset.g) : shut.add(el.dataset.g)));
    $$('summary .tipi', view).forEach(el => el.addEventListener('click', e => e.preventDefault()));
    $$('[data-p]', view).forEach(b => b.addEventListener('click', () => k.open(d.images.find(x => x.path === b.dataset.p))));
    $$('[data-hero]', view).forEach(b => b.addEventListener('click', () => k.heroSlot(+b.dataset.hero)));
    $$('[data-c]', view).forEach(b => b.addEventListener('click', () => k.commItem(+b.dataset.c)));
    $('#cAdd').addEventListener('click', () => k.commItem(-1));
    $('#hN').addEventListener('change', e => run(null, () => k.saveHome({...k.home, hero: {...k.home.hero, n: +e.target.value}}), 'Layout saved'));
    // drag a community tile onto another to move it there
    let from = -1; const tiles = $$('[data-c]', view);
    tiles.forEach(b => { b.addEventListener('dragstart', e => { from = +b.dataset.c; e.dataTransfer.effectAllowed = 'move'; b.classList.add('drag'); });
      b.addEventListener('dragend', () => { b.classList.remove('drag'); tiles.forEach(x => x.classList.remove('over')); });
      b.addEventListener('dragover', e => { if (from < 0) return; e.preventDefault(); tiles.forEach(x => x.classList.toggle('over', x === b)); });
      b.addEventListener('drop', e => { e.preventDefault(); const to = +b.dataset.c, f = from; from = -1; if (f < 0 || f === to) return;
        const list = k.home.community.slice(); list.splice(to, 0, list.splice(f, 1)[0]); run(null, () => k.saveHome({...k.home, community: list}), 'Order saved'); }); }); };

  draw(); };

// ---------- status: which accounts are connected ----------
const SERVICES = {paystack: ['Paystack', 'Payments', 'https://dashboard.paystack.com'], loops: ['Loops', 'Emails and mailing list', 'https://app.loops.so']};
const setup = async () => { const d = await api('setup');
  const state = (ok, txt) => ok === null || ok === undefined ? '<span class="state">Not connected</span>' : ok ? `<span class="state on">${txt}</span>` : '<span class="state bad">Not working</span>';
  const card = (name, what, ok, note, extra, link, site, btn = '') => `<div class="card"><div class="top"><div><h3>${name}${tip(what)}</h3></div>${state(ok, `Connected${note ? ` <span class="hint">${note}</span>` : ''}`)}</div>${extra}
    <div class="foot">${btn}<a class="link" href="${link}" target="_blank" rel="noopener" style="margin-left:auto">Open ${site}</a></div></div>`;
  const ps = d.services.paystack, lp = d.services.loops;
  view.innerHTML = head('Status') +
    card('Database', 'Orders and accounts', d.database, '', '', 'https://supabase.com/dashboard', 'Supabase') +
    card(...SERVICES.paystack.slice(0, 2), ps.ok, ps.mode === 'live' ? 'Live' : ps.mode ? 'Test mode' : '', '', SERVICES.paystack[2], 'Paystack') +
    card(...SERVICES.loops.slice(0, 2), lp.ok, esc(lp.team),
      lp.ok && lp.sending === false ? '<p class="hint" style="margin-top:12px">Email sending is not enabled for this key. Contact Loops support.</p>' : '',
      SERVICES.loops[2], 'Loops', lp.ok ? '<button class="btn g" data-sync>Sync list</button>' : '');
  const sy = $('[data-sync]', view); sy && sy.addEventListener('click', e => run(e.currentTarget, async () => { let from = 0, total = 1;
    while (from < total) { const r = await api('loops-sync', {from}); total = r.total; if (r.done === from) break; from = r.done; sy.textContent = `${from} of ${total}`; }
    sy.textContent = 'Sync list'; }, 'Subscribers sent to Loops'));
};

// ---------- preview: the shop in the side panel, showing unsaved wording while it is edited ----------
const PREVIEW_PATH = {index: '/', shop: '/shop', product: '/product?k=amara', about: '/about', guide: '/guide', care: '/care', checkout: '/checkout', reset: '/reset', all: '/'};
const PAGES = [['/', 'Home'], ['/shop', 'Shop'], ['/product?k=amara', 'Amara Curls'], ['/product?k=noa', 'Noa Straight'], ['/product?k=moriah', 'Moriah Wave'], ['/about', 'About'], ['/guide', 'Hair guide'], ['/care', 'Customer care'], ['/checkout', 'Checkout']];
let draft = null, dt;
const sendDraft = c => { clearTimeout(dt); dt = setTimeout(() => { const f = $('#pvFrame'); if (f && f.contentWindow) f.contentWindow.postMessage({tiCopy: c}, SHOP); }, 150); };
const preview = path => {
  drawer('Preview', `<div class="pv-bar"><select class="input" id="pvPage">${PAGES.map(([u, n]) => `<option value="${u}"${u === path ? ' selected' : ''}>${n}</option>`).join('')}</select><span class="hint">${draft ? 'Shows unsaved wording' : ''}</span></div>
    <iframe id="pvFrame" src="${SHOP + path}" title="Shop preview"></iframe>`, '',
    {kind: 'preview', wide: true, flush: true, tools: `<button class="x" id="pvReload" aria-label="Reload"><svg class="i" viewBox="0 0 24 24"><path d="M21 12a9 9 0 1 1-3-6.7L21 8M21 3v5h-5"/></svg></button><a class="x" href="${SHOP + path}" target="_blank" rel="noopener" id="pvOpen" aria-label="Open in a new tab"><svg class="i" viewBox="0 0 24 24"><path d="M7 17 17 7M7 7h10v10"/></svg></a>`});
  const f = $('#pvFrame'); f.addEventListener('load', () => { if (draft) sendDraft(draft()); });
  $('#pvPage').addEventListener('change', e => { f.src = SHOP + e.target.value; $('#pvOpen').href = SHOP + e.target.value; });
  $('#pvReload').addEventListener('click', () => { f.src = f.src; });
};

// ---------- to-do: a board of tasks in three columns ----------
const COLS = ['Planning', 'In progress', 'Completed'];
let todos = [];
const saveTodos = () => api('settings', {todos});
const todo = async () => { const {settings} = await api('settings'); todos = settings.todos || [];
  const draw = () => { view.innerHTML = head('To-do', '', '<button class="btn" id="tAdd">New task</button>') + `<div class="board">${COLS.map(c => { const list = todos.filter(t => t.status === c);
    return `<div class="col" data-s="${c}"><h3><span class="dot"></span>${c} <span class="cn">${list.length}</span><button class="x" data-new="${c}" aria-label="Add to ${c}"><svg class="i" viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg></button></h3>
      ${list.map(t => `<button class="task" draggable="true" data-id="${esc(t.id)}"><b>${esc(t.title)}</b>${t.due || t.note ? `<small>${t.due ? day(t.due) : ''}${t.due && t.note ? ', ' : ''}${t.note ? esc(t.note.split('\n')[0].slice(0, 60)) : ''}</small>` : ''}</button>`).join('') || '<div class="empty">None</div>'}</div>`; }).join('')}</div>`;
    $('#tAdd').addEventListener('click', () => editTask({status: 'Planning'}, draw));
    $$('[data-new]', view).forEach(b => b.addEventListener('click', () => editTask({status: b.dataset.new}, draw)));
    $$('.task', view).forEach(el => { const t = todos.find(x => x.id === el.dataset.id);
      el.addEventListener('click', () => editTask(t, draw));
      el.addEventListener('dragstart', e => { e.dataTransfer.setData('text/plain', t.id); e.dataTransfer.effectAllowed = 'move'; el.classList.add('drag'); });
      el.addEventListener('dragend', () => el.classList.remove('drag')); });
    $$('.col', view).forEach(col => {
      col.addEventListener('dragover', e => { e.preventDefault(); col.classList.add('over'); });
      col.addEventListener('dragleave', e => { if (!col.contains(e.relatedTarget)) col.classList.remove('over'); });
      col.addEventListener('drop', e => { e.preventDefault(); col.classList.remove('over'); const t = todos.find(x => x.id === e.dataTransfer.getData('text/plain'));
        if (!t || t.status === col.dataset.s) return; t.status = col.dataset.s; todos = [...todos.filter(x => x !== t), t]; draw(); run(null, saveTodos); }); }); };
  draw(); };
const editTask = (t, draw) => { const isNew = !t.id;
  drawer(isNew ? 'New task' : 'Task', `
    <label class="f">Title<input class="input" id="tT" value="${esc(t.title)}"></label>
    <label class="f">Status<select class="input" id="tS">${COLS.map(c => `<option${c === t.status ? ' selected' : ''}>${c}</option>`).join('')}</select></label>
    <label class="f">Due<input class="input" id="tD" type="date" value="${esc(t.due)}"></label>
    <label class="f">Note<textarea class="input" id="tN" rows="4">${esc(t.note)}</textarea></label>`,
    `${isNew ? '<span></span>' : '<button class="btn danger" id="tDel">Delete</button>'}<button class="btn g" data-close>Cancel</button><button class="btn" id="tSave">Save</button>`);
  $('[data-close]').addEventListener('click', closeDrawer); setTimeout(() => $('#tT').focus(), 50);
  $('#tSave').addEventListener('click', e => run(e.currentTarget, async () => { const title = $('#tT').value.trim(); if (!title) throw new Error('Add a title');
    const v = {id: t.id || Date.now().toString(36) + Math.random().toString(36).slice(2, 6), title, status: $('#tS').value, due: $('#tD').value, note: $('#tN').value.trim()};
    todos = isNew ? [...todos, v] : todos.map(x => x.id === t.id ? v : x); await saveTodos(); closeDrawer(); draw(); }, 'Task saved'));
  const del = $('#tDel'); del && del.addEventListener('click', e => { if (confirm('Delete this task?')) run(e.currentTarget, async () => { todos = todos.filter(x => x.id !== t.id); await saveTodos(); closeDrawer(); draw(); }, 'Task deleted'); });
};

// ---------- help: the handoff guide, page by page ----------
const HELP = {
  overview: ['Overview', ['Pending orders are paid and waiting to be sent', 'Pick a period and choose Sales, Orders or Bundles to change the charts', 'Hover over a bar to see its figure', 'Select a pending order to open it']],
  orders: ['Orders', ['Select <b>Paid</b> to see orders waiting to be sent', 'Select an order to open it beside the list', 'Set the status to <b>Processing</b> when packing and select Save', 'Set <b>Out for delivery</b> when the rider collects it and add the rider\'s name as a note', 'Set <b>Delivered</b> once the customer has it', '<b>Awaiting payment</b> means checkout was not finished. Do not send these'], 'Status changes do not email the customer. Export downloads the list as a spreadsheet.'],
  customers: ['Customers', ['Search by name or email', 'Select a customer to see their details and orders', 'Select an order there to open it']],
  emails: ['Emails', ['<b>Automatic</b> emails are sent by the website. Edit their wording here and select Save', '<b>Customer</b> emails are sent to one person. Open an order and select <b>Email</b> to fill in the order details for you', '<b>Mailing list</b> emails go to every subscriber', 'Fill in any words still in {curly brackets} and check the preview', 'Send a test to yourself before sending to the mailing list', '<b>Sent</b> lists every email sent from here'], 'Write opens the wording. New draft starts a fresh one in the same voice.'],
  subscribers: ['Subscribers', ['Everyone on the mailing list with where they signed up', 'Export downloads everyone still subscribed', 'Send newsletters from <b>Emails</b>']],
  reviews: ['Reviews', ['Select <b>Add review</b> and fill in the review, name, place and stars', 'Select a review to edit or delete it', 'Use the switch to hide a review without deleting it', 'Headline sets the rating and count beside the stars'], 'Only add reviews customers have genuinely given.'],
  prices: ['Prices', ['Change a price or fee and select <b>Save</b> in the bar at the bottom', 'Tap a shade under Sold out to stop it being bought. Tap again to restock', 'Select <b>Add code</b> for a discount code and enter the percentage off', 'Choose a sign-up code to show new subscribers'], 'If the free delivery amount changes also update the banner and FAQs in Website then Copy.'],
  site: ['Editor', ['Choose a page at the top. The website opens below it', 'Select any wording and type to change it. The toolbar above it sets the size, alignment, bold, italic and colour', 'Select <b>Phone</b> to see the page at a phone’s width. Size and alignment chosen there apply to phones only', 'Select a photo or video to replace it. Photos and videos change on the website as soon as you save them', 'Point at a section to move it up or down, hide it, or give it more or less space above', 'Select <b>Browse</b> to click links and open pop-ups, then <b>Edit</b> to change what they show', 'Select <b>Save</b> in the bar at the bottom to keep a draft. Only you can see it', 'Select <b>Publish</b> to put your changes on the website', '<b>History</b> shows each published version. View one, or Restore it to put it back'], 'The reset button on the toolbar puts the wording and its look back to the original.'],
  copy: ['Copy', ['Every piece of wording as a list, for searching. The Editor tab changes the same wording on the page', 'Choose a page on the left. Menu, footer and pop-ups are under All pages', 'Edit any box. A dot marks each change', 'Select <b>Preview</b> to see the page beside your edits', 'Select <b>Save</b> in the bar at the bottom to keep a draft, then <b>Publish</b> to put it on the website'], 'Wording that appears in more than one place changes everywhere it appears.'],
  todo: ['To-do', ['Select <b>New task</b> or + on a column to add one', 'Drag a card to another column to move it', 'Select a card to edit, move or delete it'], 'On a phone, open a card and change its status.'],
  media: ['Media', ['<b>Banner</b>: pick three, two or one photo, then select a photo to replace it or change its focus', '<b>Community</b>: select <b>+</b> to add a photo or video, with a caption and the hair used', 'To turn a photo into a video, open it, select <b>Replace</b> and choose the video', 'Drag tiles to reorder them, or set <b>Position</b> when one is open', 'Shade photos sit under each product and are cropped to match the original'], 'Videos can be MP4 or MOV, up to 40 MB. On iPhone, set Settings, Camera, Formats to Most Compatible so they play on every phone.'],
  setup: ['Status', ['Each card shows whether an account is connected', 'Select <b>Sync list</b> once to copy existing subscribers to Loops', 'If a card shows Not working, contact the website manager'], 'Keys are held in Vercel by the website manager.'],
};
const ACCOUNTS = [
  ['Supabase', 'Database', 'https://supabase.com/dashboard', ['Holds orders, customers, reviews and settings', 'Sign in to Supabase to see usage or restore a backup under <b>Database</b> then <b>Backups</b>', 'The connection string lives in Vercel as DATABASE_URL. Change it only with the website manager']],
  ['Paystack', 'Payments', 'https://dashboard.paystack.com', ['Payments and refunds are under <b>Transactions</b>', 'Keys are under <b>Settings</b> then <b>API Keys & Webhooks</b>', 'Keys are held in Vercel by the website manager']],
  ['Vercel', 'Hosting', 'https://vercel.com/dashboard', ['Hosts the shop and this admin panel', '<b>Deployments</b> shows each update to the site', '<b>Settings</b> then <b>Domains</b> holds the shop and admin addresses', '<b>Settings</b> then <b>Environment Variables</b> holds the admin password and account keys', 'Redeploy after changing a variable']],
  ['Loops', 'Emails and newsletters', 'https://app.loops.so', ['Sends the order, welcome, mailing list and password emails', 'Their wording is edited on the Emails page here', 'Sent newsletters appear under <b>Campaigns</b>', 'New subscribers arrive automatically and unsubscribes are respected']],
];
const help = () => { const cur = HELP[current] ? current : 'overview';
  const topic = (k, [t, steps, note]) => `<details${k === cur ? ' open' : ''}><summary>${t}</summary><ol>${steps.map(x => `<li>${x}</li>`).join('')}</ol>${note ? `<p>${note}</p>` : ''}</details>`;
  drawer('Help', `<div class="help"><p class="grp">This page</p>${topic(cur, HELP[cur])}
    <p class="grp">Other pages</p>${Object.entries(HELP).filter(([k]) => k !== cur).map(([k, v]) => topic(k, v)).join('')}
    <p class="grp">Accounts</p>${ACCOUNTS.map(([n, what, link, steps]) => `<details><summary>${n} <span class="hint">${what}</span></summary><ul>${steps.map(x => `<li>${x}</li>`).join('')}</ul><p><a class="link" href="${link}" target="_blank" rel="noopener">Open ${n}</a></p></details>`).join('')}
    <p class="grp">Need more help</p><p style="margin-top:4px">Contact the website manager for new products, pages or delivery cities.</p></div>`, '', {kind: 'help'});
};

const VIEWS = {overview, orders, customers, subscribers, emails, todo, reviews, prices, media, site, copy: copyTab, setup};
fetch('/api/admin/summary').then(r => r.ok ? signedIn() : signedOut()).catch(signedOut);
})();
