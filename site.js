(() => {
// photos replaced in the admin panel are served from /api/img; the last known list is kept so pages open with the new photo
let IMGS = {}; try { IMGS = JSON.parse(localStorage.getItem('tiImg') || '{}'); } catch (e) {}
const A = n => { const p = `assets/${n}`, v = IMGS[p]; return v ? `/api/img?p=${encodeURIComponent(p)}&v=${v}` : p; };
// a full path: a site file under assets/, or a home page upload under media/, which is only ever served from the database
const SRC = p => /^media\//.test(p) ? `/api/img?p=${encodeURIComponent(p)}` : A(String(p).replace(/^assets\//, ''));
const swapOne = (el, at) => { const m = (el.getAttribute(at) || '').match(/^\/?assets\/(.+)$|[?&]p=assets%2F([^&]+)/); if (!m) return;
  const want = A(m[1] || decodeURIComponent(m[2])); if (el.getAttribute(at) !== want) el.setAttribute(at, want); };
const swapImgs = () => { document.querySelectorAll('img').forEach(i => swapOne(i, 'src')); document.querySelectorAll('video').forEach(v => { swapOne(v, 'src'); swapOne(v, 'poster'); }); };
swapImgs();
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

// ---------- website copy: wording changed in the admin panel replaces the original text wherever it appears ----------
// The admin panel stores {page: {original: replacement}}; "all" holds the header, footer and pop-ups.
const PAGE = document.body.dataset.page;
let COPY = (() => { try { return JSON.parse(localStorage.getItem('tiCopy')) || {}; } catch (e) { return {}; } })();
const norm = t => t.replace(/\s+/g, ' ').trim();
const SEEN = new WeakMap(); // node -> {o: original wording, v: what was written}
const pick = t => { const a = (COPY[PAGE] || {})[t], b = (COPY.all || {})[t]; return a != null ? a : b != null ? b : t; };
const skip = el => !el || el.closest('script,style,svg,textarea,#ticker');
let LIVE = null; // the text being typed in the editor, left as typed
const swapNode = n => { if (n === LIVE) { const s = SEEN.get(n); if (s) styleNode(n, s.o); return; } const cur = n.nodeValue, s = SEEN.get(n), o = s && s.v === cur ? s.o : norm(cur); if (!o) return;
  const v = pick(o); const next = v === o && !s ? cur : cur.replace(/\S(?:[\s\S]*\S)?/, v.replace(/\$/g, '$$$$')); if (next !== cur) n.nodeValue = next; SEEN.set(n, {o, v: n.nodeValue}); styleNode(n, o); };
// the look chosen in the admin panel: COPY._style = {page: {original: {size, align, bold, italic, colour, m: {size, align}}}}; m applies on phones
const PHONE = matchMedia('(max-width:760px)');
const COLOUR = {ink: 'var(--ink)', cocoa: 'var(--cocoa)', mocha: 'var(--mocha)', taupe: 'var(--taupe)', champ: 'var(--champ)', white: '#fff'};
const PROPS = ['fontSize', 'textAlign', 'fontWeight', 'fontStyle', 'color'];
const STYLED = new Map(); // element -> its own inline styles before any change
const pickSt = o => { const st = COPY._style || {}; return (st[PAGE] || {})[o] || (st.all || {})[o] || null; };
const blockOf = el => { for (let e = el; e && e !== document.body; e = e.parentElement) if (!/^inline/.test(getComputedStyle(e).display)) return e; return el; };
const setSt = (el, prop, val) => { if (!STYLED.has(el)) STYLED.set(el, Object.fromEntries(PROPS.map(k => [k, el.style[k]]))); el.style[prop] = val; };
const styleNode = (n, o) => { const st = pickSt(o), el = n.parentElement; if (!st || !el) return;
  const m = (PHONE.matches && st.m) || {}, size = m.size || st.size, align = m.align || st.align;
  if (size) setSt(el, 'fontSize', size >= 24 ? `min(${size}px, ${size / 4}vw)` : size + 'px');
  if (align) setSt(blockOf(el), 'textAlign', align);
  if (st.bold) setSt(el, 'fontWeight', '600'); if (st.italic) setSt(el, 'fontStyle', 'italic'); if (COLOUR[st.colour]) setSt(el, 'color', COLOUR[st.colour]); };
const clearSt = () => { STYLED.forEach((was, el) => PROPS.forEach(k => { el.style[k] = was[k]; })); STYLED.clear(); };
const swapAttr = el => { const s = SEEN.get(el), cur = el.getAttribute('placeholder'), o = s && s.v === cur ? s.o : norm(cur || ''); if (!o) return;
  const v = pick(o); if (v !== cur) el.setAttribute('placeholder', v); SEEN.set(el, {o, v}); };
const swapIn = root => { if (root.nodeType === 3) { if (!skip(root.parentElement)) swapNode(root); return; } if (root.nodeType !== 1 || skip(root)) return;
  const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {acceptNode: n => skip(n.parentElement) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT});
  for (let n; (n = w.nextNode());) swapNode(n);
  (root.matches('[placeholder]') ? [root] : []).concat([...root.querySelectorAll('[placeholder]')]).forEach(swapAttr); };
let TT = {o: '', v: null};
const swapAll = () => { clearSt(); swapIn(document.body); const o = document.title === TT.v ? TT.o : norm(document.title), t = pick(o); if (document.title !== t) document.title = t; TT = {o, v: document.title}; };
const hasCopy = () => Object.keys(COPY).some(k => Object.keys(COPY[k] || {}).length);
let watching = false;
const watchCopy = () => { if (watching) return; watching = true; new MutationObserver(ms => { for (const m of ms) { if (m.type === 'characterData') swapIn(m.target); else m.addedNodes.forEach(swapIn); } })
  .observe(document.body, {childList: true, subtree: true, characterData: true}); };
if (hasCopy()) { swapAll(); watchCopy(); }
PHONE.addEventListener('change', () => { if (hasCopy()) swapAll(); });
const applyCopy = (c, draft) => { if (!c || typeof c !== 'object') return; const was = JSON.stringify(COPY); COPY = c;
  if (!draft) try { localStorage.setItem('tiCopy', JSON.stringify(c)); } catch (e) {}
  if (JSON.stringify(c) !== was) { swapAll(); } if (hasCopy()) watchCopy(); };

// ---------- page sections: moved, hidden or given more or less space in the admin panel's editor ----------
// LAYOUT = {page: {order: [section], hidden: [section], space: {section: 'less' | 'more'}}}; sections are main's children with data-sec
let LAYOUT = (() => { try { return JSON.parse(localStorage.getItem('tiLayout')) || {}; } catch (e) { return {}; } })();
const main = document.getElementById('main');
let editing = null; // the admin panel's address while its editor is open on this page
const SEC0 = main ? [...main.children].filter(el => el.dataset.sec) : [];
const spaceSecs = () => { const sp = (LAYOUT[PAGE] || {}).space || {};
  SEC0.forEach(el => { el.style.marginTop = ''; el.style.paddingTop = ''; const v = sp[el.dataset.sec]; if (!v) return;
    const cs = getComputedStyle(el), mt = parseFloat(cs.marginTop) || 0, pt = parseFloat(cs.paddingTop) || 0;
    if (v === 'less') { if (mt > 0) el.style.marginTop = mt / 2 + 'px'; else if (pt > 0) el.style.paddingTop = pt / 2 + 'px'; }
    else el.style.marginTop = mt + Math.max(48, (mt || pt) / 2) + 'px'; }); };
const applyLayout = (l, draft) => { if (!l || typeof l !== 'object') return; LAYOUT = l;
  if (!draft) try { localStorage.setItem('tiLayout', JSON.stringify(l)); } catch (e) {}
  if (!SEC0.length) return; const p = LAYOUT[PAGE] || {}, want = p.order || [], hid = p.hidden || [];
  const order = [...want.map(id => SEC0.find(el => el.dataset.sec === id)).filter(Boolean), ...SEC0.filter(el => !want.includes(el.dataset.sec))];
  const now = [...main.children].filter(el => el.dataset.sec);
  if (order.some((el, i) => now[i] !== el)) order.forEach(el => main.appendChild(el));
  // in the editor a hidden section stays on the page, faded, so it can be shown again
  SEC0.forEach(el => { const h = hid.includes(el.dataset.sec); el.classList.toggle('ti-hide', h && !editing); el.classList.toggle('ti-off', h && !!editing); }); spaceSecs(); };
applyLayout(LAYOUT, true);
let spT; addEventListener('resize', () => { clearTimeout(spT); spT = setTimeout(spaceSecs, 150); });

// ---------- data (prices and counts are placeholders for TIARAE to confirm) ----------
const SWC = {Black:'#17120f','1B':'#1d1714','4':'#3b2519','27':'#b47b45','30':'#8b5029','33':'#5b2a1c','613':'#e5d1a0','350':'#a6432a',Burgundy:'#56152a'};
const swBg = c => { const [a, b] = c.split('/'); return {a:SWC[a], b:b ? SWC[b] : null}; };
const shadeName = s => /^\d/.test(s) && s !== '1B' ? `Colour ${s}` : s;
const dot = c => { const {a, b} = swBg(c); return `<span class="dot" style="background:${a}">${b ? `<b style="background:${b}"></b>` : ''}</span>`; };
const swBtn = (s, i, on) => { const {a, b} = swBg(s); return `<button class="sw" role="radio" aria-checked="${on}" aria-label="${shadeName(s)}" data-i="${i}" style="background:${a}">${b ? `<b style="background:${b}"></b>` : ''}</button>`; };
const WORDS = {Black:'black jet','1B':'black off-black natural','4':'brown dark brown chocolate','27':'blonde honey light brown caramel','30':'brown auburn copper','33':'auburn red dark brown','613':'blonde light platinum','30/33':'brown auburn red','27/613':'blonde honey','27/30':'brown blonde caramel','30/350':'red copper ginger','Burgundy':'burgundy red wine'};
const TONE = {Black:'dark','1B':'dark','4':'dark','33':'dark','27':'light','613':'light','27/613':'light','30':'warm','30/33':'warm','27/30':'warm','30/350':'warm',Burgundy:'warm'};

const P = {
  amara:{name:'Amara Curls',first:'Amara',last:'Curls',price:'From ₦7,500',from:7500,len:'12″ and 24″',lens:['12″','24″'],line:'Soft, bouncy curls',best:'Boho and French curls',img:'p/amara-black.jpg',
    shades:['Black','30/33','33','27/613','30','27/30','4'],imgs:['p/amara-black.jpg','p/amara-30-33.jpg','p/amara-33.jpg','p/amara-27-613.jpg','p/amara-30.jpg','p/amara-27-30.jpg','p/amara-4.jpg'],rate:'4.8',rev:44,
    desc:'Full, defined curls with plenty of volume. Choose 12 inches for a neater curl or 24 inches for a longer, fuller look.'},
  noa:{name:'Noa Straight',first:'Noa',last:'Straight',price:'₦14,500',from:14500,len:'28″',lens:['28″'],line:'Sleek and polished',best:'Knotless and straight-backs',img:'p/noa-black.jpg',
    shades:['Black','27','30','4','33','Burgundy'],imgs:['p/noa-black.jpg','p/noa-27.jpg','p/noa-30.jpg','p/noa-4.jpg','p/noa-33.jpg','p/noa-burgundy.jpg'],rate:'4.8',rev:35,
    desc:'Smooth, straight hair for clean and neat braids. At 28 inches it is the longest bundle, so there is plenty to work with.'},
  moriah:{name:'Moriah Wave',first:'Moriah',last:'Wave',price:'₦16,500',from:16500,len:'26″',lens:['26″'],line:'Full, easy movement',best:'Goddess and boho waves',img:'p/moriah-1b.jpg',
    shades:['1B','33','613','30','30/350'],imgs:['p/moriah-1b.jpg','p/moriah-33.jpg','p/moriah-613.jpg','p/moriah-30.jpg','p/moriah-30-350.jpg'],rate:'4.7',rev:25,
    desc:'A soft body wave with a full look and a loose finish. At 26 inches it gives braids movement without looking messy.'}
};
const KEYS = ['amara','noa','moriah'];
const SH = []; for (const k of KEYS) P[k].shades.forEach((s, i) => SH.push({k, s, i, img:P[k].imgs[i]}));
// prices, delivery fees and sold-out shades; /api/config replaces these with the values set in the admin panel
const CFG = {prices:{amara:{'12″':7500, '24″':9000}, noa:{'28″':14500}, moriah:{'26″':16500}}, free:100000, fees:{lagos:2500, ibadan:4500}, zones:[], soldOut:[]};
const PRICE = (k, l) => (CFG.prices[k] || {})[l] || 0;
const naira = n => '₦' + Math.round(n).toLocaleString('en-GB');
const url = (k, i = 0) => `/product?k=${k}${i ? '&s=' + i : ''}`;
const imgOf = (k, s) => P[k].imgs[Math.max(0, P[k].shades.indexOf(s))];
const heartSvg = '<svg viewBox="0 0 24 24"><path d="M12 19.5s-7-4.4-7-9.6A4 4 0 0 1 12 7.7a4 4 0 0 1 7 2.2c0 5.2-7 9.6-7 9.6z"/></svg>';
const STAR = '<svg viewBox="0 0 12 12"><path d="M6 .8l1.55 3.3 3.6.45-2.65 2.5.68 3.57L6 8.85 2.82 10.62l.68-3.57L.85 4.55l3.6-.45z"/></svg>';
const stars = (label = '5 out of 5', n = 5) => `<span class="stars" role="img" aria-label="${label}">${STAR.repeat(n)}${n < 5 ? `<span class="off">${STAR.repeat(5 - n)}</span>` : ''}</span>`;

// one card per shade, used by the shop, search and the product page
const shadeCard = (x, cls = '') => { const p = P[x.k]; return `<article class="sc ${cls}">
  <div class="ph"><a href="${url(x.k, x.i)}" tabindex="-1" aria-hidden="true"><img class="prod" src="${A(x.img)}" alt="" loading="lazy"></a>
    <button class="heart" aria-pressed="${isWished(x.k, x.s)}" aria-label="Save ${p.name} in ${shadeName(x.s)} to wishlist" data-wish="${x.k}|${x.s}">${heartSvg}</button>
    ${soldOut(x.k, x.s) ? '<span class="so-tag">Sold out</span>' : ''}
    <div class="quick"><span>${soldOut(x.k, x.s) ? 'Sold out' : 'Add to cart'}</span>${p.lens.map(l => soldOut(x.k, x.s, l) ? `<button class="so" disabled aria-label="${l} sold out">${l}</button>` : `<button data-add="${x.k}|${x.s}|${l}">${l}</button>`).join('')}</div></div>
  <a class="sc-n" href="${url(x.k, x.i)}"><span class="serif">${p.name}</span> <span class="serif sc-s">in ${shadeName(x.s)}</span></a>
  <div class="sc-m"><span>${p.price}</span><small>${dot(x.s)}${p.len}</small></div></article>`; };

// ---------- cart and wishlist, kept in this browser ----------
const store = {get(k) { try { return JSON.parse(localStorage.getItem(k)) || []; } catch (e) { return []; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }};
let cart = store.get('tiCart'), wish = store.get('tiWish');
const isWished = (k, s) => wish.some(w => w.k === k && w.s === s);
const cartCount = () => cart.reduce((n, x) => n + x.q, 0);
const subtotal = () => cart.reduce((n, x) => n + PRICE(x.k, x.l) * x.q, 0);
const free = () => CFG.free;

// ---------- header ----------
let lastY = 0; const hdr = $('#hdr');
const onScroll = y => { if (Math.abs(y - lastY) < 6) return; hdr.classList.toggle('up', y > lastY && y > 400 && !document.body.classList.contains('lock')); hdr.classList.toggle('sc', y > 8); lastY = y; };
const scrollHooks = [];
let lenis = null;
if (false) { lenis = new Lenis({duration:1.1, smoothWheel:true}); const raf = t => { lenis.raf(t); requestAnimationFrame(raf); }; requestAnimationFrame(raf); lenis.on('scroll', e => { onScroll(e.scroll); scrollHooks.forEach(f => f(e.scroll)); }); }
else addEventListener('scroll', () => { onScroll(scrollY); scrollHooks.forEach(f => f(scrollY)); }, {passive:true});
const goTo = t => lenis ? lenis.scrollTo(t, {offset:-140}) : t.scrollIntoView({behavior:'smooth'});
document.addEventListener('click', e => { const a = e.target.closest('a[href^="#"]'); if (!a) return; const t = a.getAttribute('href').length > 1 && $(a.getAttribute('href')); if (!t) return; e.preventDefault(); goTo(t); });
if (location.hash) setTimeout(() => { const t = $(location.hash); t && goTo(t); }, 400);

// ---------- no entrance transitions: content is visible at first paint; .in is kept for elements that style their finished state ----------
const reveal = (root = document) => { $$('.rv', root).forEach(el => el.classList.add('in')); };

// ---------- toast (wishlist) ----------
let tt;
const toast = (img, t, s) => { const el = $('#toast'); $('#toastImg').src = A(img); $('#toastT').textContent = t; $('#toastS').textContent = s; $('#toastL').textContent = `View wishlist (${wish.length})`;
  hdr.classList.remove('up'); el.hidden = false; requestAnimationFrame(() => el.classList.add('in')); clearTimeout(tt); tt = setTimeout(() => { el.classList.remove('in'); setTimeout(() => el.hidden = true, 400); }, 3200); };

// ---------- modals and the drawer ----------
let open = null, opener = null;
const show = (id, tab) => { if (open) hide(true); opener = document.activeElement; const m = $('#m-' + id); if (!m) return; open = m; document.body.classList.add('lock'); lenis && lenis.stop();
  if (id === 'cart') setTab(tab || 'cart');
  if (id !== 'search') { const s = $('#scrim'); s.hidden = false; requestAnimationFrame(() => s.classList.add('in')); }
  m.hidden = false; requestAnimationFrame(() => requestAnimationFrame(() => m.classList.add('in'))); setTimeout(() => { const f = $('input:not([type=checkbox]):not([tabindex="-1"]), button:not(.x)', m); f && f.focus({preventScroll:true}); }, 80); };
const hide = quick => { if (!open) return; const m = open; open = null; m.classList.remove('in'); $('#scrim').classList.remove('in'); document.body.classList.remove('lock'); lenis && lenis.start();
  setTimeout(() => { m.hidden = true; if (!open) $('#scrim').hidden = true; }, quick ? 0 : 450); opener && opener.focus && opener.focus({preventScroll:true}); };
document.addEventListener('click', e => { const o = e.target.closest('[data-open]'); if (o) { e.preventDefault(); show(o.dataset.open, o.dataset.tab); return; } if (e.target.closest('[data-close]')) hide(); });
if (location.hash === '#bundles') setTimeout(() => show('finder'), 400); // email links to {shop link}/#bundles open the bundle finder
$('#scrim').addEventListener('click', () => hide());
addEventListener('keydown', e => { if (e.key === 'Escape') hide(); if (e.key === 'Tab' && open) { const f = $$('button, input:not([tabindex="-1"]), select, a[href]', open).filter(x => !x.closest('[hidden]')); if (!f.length) return; const [a, z] = [f[0], f[f.length - 1]]; if (e.shiftKey && document.activeElement === a) { e.preventDefault(); z.focus(); } else if (!e.shiftKey && document.activeElement === z) { e.preventDefault(); a.focus(); } } });

// cart drawer
const setTab = t => { $$('.dr-tabs [data-tab]').forEach(b => b.setAttribute('aria-selected', b.dataset.tab === t)); $('#drCart').hidden = t !== 'cart'; $('#drWish').hidden = t !== 'wish'; $('#drFoot').hidden = t !== 'cart' || !cart.length; };
$$('.dr-tabs [data-tab]').forEach(b => b.addEventListener('click', () => setTab(b.dataset.tab)));
const line = (x, i) => { const p = P[x.k]; return `<div class="cl" data-i="${i}"><a class="cl-img" href="${url(x.k, P[x.k].shades.indexOf(x.s))}"><img src="${A(imgOf(x.k, x.s))}" alt=""></a>
  <div class="cl-b"><div class="row jb"><a class="serif cl-n" href="${url(x.k, P[x.k].shades.indexOf(x.s))}">${p.name}</a><span>${naira(PRICE(x.k, x.l) * x.q)}</span></div><div class="cl-m">${dot(x.s)}${shadeName(x.s)}, ${x.l.replace('″', ' inches')}</div>
  <div class="row jb ac"><div class="qty" role="group" aria-label="Quantity"><button data-q="-1" aria-label="One fewer">–</button><span>${x.q}</span><button data-q="1" aria-label="One more">+</button></div><button class="lk muted sm" data-rm>Remove</button></div></div></div>`; };
const renderCart = () => { const n = cartCount(), sub = subtotal();
  $$('#cartCount').forEach(c => { c.textContent = n; c.hidden = !n; }); $('#wishCount').textContent = wish.length; $('#wishCount').hidden = !wish.length;
  $('#dcN').textContent = n; $('#dwN').textContent = wish.length;
  $('#drCart').innerHTML = cart.length ? cart.map(line).join('') : `<div class="dr-empty"><p class="serif d3">Your cart is empty</p><p class="muted">Most full looks use four to six bundles.</p><a class="btn" href="/shop">Shop the collection</a></div>`;
  $('#drWish').innerHTML = wish.length ? wish.map((w, i) => `<div class="cl"><a class="cl-img" href="${url(w.k, P[w.k].shades.indexOf(w.s))}"><img src="${A(imgOf(w.k, w.s))}" alt=""></a><div class="cl-b"><div class="row jb"><a class="serif cl-n" href="${url(w.k, P[w.k].shades.indexOf(w.s))}">${P[w.k].name}</a><span>${P[w.k].price}</span></div><div class="cl-m">${dot(w.s)}${shadeName(w.s)}</div><div class="row jb ac"><button class="add" data-add="${w.k}|${w.s}|${P[w.k].lens[P[w.k].lens.length - 1]}">Add to cart<svg viewBox="0 0 24 24"><path d="M12 6v12M6 12h12"/></svg></button><button class="lk muted sm" data-unwish="${i}">Remove</button></div></div></div>`).join('') : `<div class="dr-empty"><p class="serif d3">Nothing saved yet</p><p class="muted">Tap the heart on any shade to keep it here.</p><a class="btn o" href="/shop">Browse shades</a></div>`;
  const left = Math.max(0, free() - sub);
  $('#drFoot').innerHTML = `<div class="free"><span>${left ? `${naira(left)} away from free delivery in Lagos` : 'You have free delivery in Lagos'}</span><i><b style="width:${Math.min(100, sub / free() * 100)}%"></b></i></div>
    <div class="row jb tot"><span>Subtotal</span><span>${naira(sub)}</span></div><p class="fine">Delivery is worked out at checkout.</p><a class="btn w" href="/checkout">Checkout</a>`;
  if (open && open.id === 'm-cart') $('#drFoot').hidden = $('#drCart').hidden || !cart.length;
  $$('[data-wish]').forEach(h => { const [k, s] = h.dataset.wish.split('|'); h.setAttribute('aria-pressed', isWished(k, s)); });
  document.dispatchEvent(new CustomEvent('ti:cart')); };
$('#drCart').addEventListener('click', e => { const r = e.target.closest('.cl'); if (!r) return; const i = +r.dataset.i;
  if (e.target.closest('[data-q]')) { cart[i].q = Math.max(0, cart[i].q + +e.target.closest('[data-q]').dataset.q); if (!cart[i].q) cart.splice(i, 1); }
  else if (e.target.closest('[data-rm]')) cart.splice(i, 1); else return;
  store.set('tiCart', cart); renderCart(); });
$('#drWish').addEventListener('click', e => { const b = e.target.closest('[data-unwish]'); if (!b) return; wish.splice(+b.dataset.unwish, 1); store.set('tiWish', wish); renderCart(); });
// the product photograph flies into the cart icon, the icon bumps, then the cart opens
let lastTap = null; document.addEventListener('pointerdown', e => { lastTap = e.target; }, true);
const fly = () => { const host = lastTap && lastTap.closest('.pc, .sc, .pdp, .film, .still'); const cartBtn = $('.hdr [data-open="cart"][data-tab="cart"], [data-open="cart"][data-tab="cart"]');
  const m = host && $('.g-main img, img.prod, img, video', host); if (reduce || !m || !cartBtn) return 0;
  const a = m.getBoundingClientRect(), b = cartBtn.getBoundingClientRect(); if (!a.width) return 0;
  const g = document.createElement('img'); g.className = 'fly'; g.src = m.poster || m.currentSrc || m.src; g.alt = '';
  const w = Math.min(a.width, 220), h = w * a.height / a.width; Object.assign(g.style, {left: a.left + (a.width - w) / 2 + 'px', top: a.top + (a.height - h) / 2 + 'px', width: w + 'px', height: h + 'px'}); document.body.appendChild(g);
  const dx = b.left + b.width / 2 - (a.left + a.width / 2), dy = b.top + b.height / 2 - (a.top + a.height / 2);
  g.animate([{transform: 'translate(0,0) scale(1) rotate(0)', opacity: 1, borderRadius: '12px'}, {transform: `translate(${dx * .55}px,${dy * .55 - 90}px) scale(.45) rotate(-8deg)`, opacity: 1, offset: .55}, {transform: `translate(${dx}px,${dy}px) scale(.08) rotate(-14deg)`, opacity: .2, borderRadius: '50%'}], {duration: 760, easing: 'cubic-bezier(.45,0,.2,1)'}).onfinish = () => { g.remove(); cartBtn.classList.remove('bump'); void cartBtn.offsetWidth; cartBtn.classList.add('bump'); };
  return 900; };
let pendingMoriah = null;
// sold out per shade and length ('k|s|l'); 'k|s' means every length. Without a length: true only when every length is sold out
const soldOut = (k, s, l) => { const so = CFG.soldOut || []; if (so.includes(`${k}|${s}`)) return true;
  return l ? so.includes(`${k}|${s}|${l}`) : P[k].lens.every(x => so.includes(`${k}|${s}|${x}`)); };
const addToCart = (k, s, l, q = 1, ok) => { if (soldOut(k, s, l)) { toast(imgOf(k, s), 'Sold out', `${P[k].name} in ${shadeName(s)}, ${l}, is sold out for now`); return; } if (k === 'moriah' && !ok) { pendingMoriah = [k, s, l, q]; show('moriah'); return; } const x = cart.find(c => c.k === k && c.s === s && c.l === l); x ? x.q += q : cart.push({k, s, l, q}); store.set('tiCart', cart); renderCart(); const wait = fly(); setTimeout(() => { show('cart', 'cart');
  const row = $(`#drCart .cl[data-i="${cart.findIndex(c => c.k === k && c.s === s && c.l === l)}"]`); row && row.classList.add('new'); }, wait); };
document.addEventListener('click', e => {
  const h = e.target.closest('[data-wish]'); if (h) { e.preventDefault(); const [k, s] = h.dataset.wish.split('|'); const i = wish.findIndex(w => w.k === k && w.s === s);
    if (i > -1) wish.splice(i, 1); else { wish.push({k, s}); h.classList.add('pop'); setTimeout(() => h.classList.remove('pop'), 600); }
    store.set('tiWish', wish); renderCart(); if (i === -1) toast(imgOf(k, s), 'Saved to your wishlist', `${P[k].name} in ${shadeName(s)}`); return; }
  const a = e.target.closest('[data-add]'); if (a) { e.preventDefault(); const [k, s, l, q] = a.dataset.add.split('|'); addToCart(k, s, l, +(q || 1)); } });

$('#moriahOk').addEventListener('click', () => { const a = pendingMoriah; pendingMoriah = null; hide(true); if (a) addToCart(a[0], a[1], a[2], a[3], true); });

// account: sign in and register
$$('[data-acct]').forEach(b => b.addEventListener('click', () => { const up = b.dataset.acct === 'up'; $$('[data-acct]').forEach(x => x.setAttribute('aria-selected', x === b));
  $('[data-form=signin]').hidden = up; $('[data-form=register]').hidden = !up; $('#acctT').innerHTML = $('#acctT').dataset[up ? 'tUp' : 'tIn']; $('#acctS').textContent = up ? 'Save your wishlist and check out faster.' : 'Sign in to see your orders and wishlist.'; $('[data-form=forgot]').hidden = true; $('#m-account [data-msg]').textContent = ''; }));
$$('.eye').forEach(b => b.addEventListener('click', () => { const i = b.previousElementSibling; i.type = i.type === 'password' ? 'text' : 'password'; b.setAttribute('aria-label', i.type === 'password' ? 'Show password' : 'Hide password'); }));

// account: signed-in view with recent orders
let me = null;
const acctForms = () => $$('#m-account form[data-form]');
const resetAcct = () => { acctForms().forEach(f => { f.reset && f.reset(); }); $('[data-form=signin]').hidden = false; $('[data-form=register]').hidden = true; $('[data-form=forgot]').hidden = true; $('#m-account [data-msg]').textContent = ''; $('#m-account [data-msg]').className = 'fine c'; };
fetch('/api/me').then(r => r.ok ? r.json() : null).then(d => { if (d && d.user) me = d.user; }).catch(() => {});
document.addEventListener('click', async e => { if (!e.target.closest('[data-open="account"]') || !me) return;
  const box = $('#acctMe'); $$('#m-account > :not(.x):not(#acctMe)').forEach(x => x.hidden = true); box.hidden = false;
  box.innerHTML = `<h2 class="serif d3">Hello, ${me.first || 'there'}</h2><p class="sub">${me.email}</p><h3 class="lab">Your orders</h3><div id="acctOrders"><p class="muted">Loading</p></div><button class="btn o w" id="acctOut">Sign out</button>`;
  try { const d = await (await fetch('/api/me?orders=1')).json(); $('#acctOrders').innerHTML = d.orders && d.orders.length ? d.orders.map(o => `<div class="row jb ord"><span><b>${o.number}</b><small>${new Date(o.created_at).toLocaleDateString('en-GB', {day:'numeric', month:'short', year:'numeric'})}</small></span><span>${naira(o.total)}<small>${o.status}</small></span></div>`).join('') : '<p class="muted">No orders yet.</p>'; } catch (err) {} });
document.addEventListener('click', async e => { if (!e.target.closest('#acctOut')) return; await fetch('/api/logout', {method:'POST'}).catch(() => {}); me = null; $('#acctMe').hidden = true; $$('#m-account > :not(#acctMe)').forEach(x => x.hidden = false); resetAcct(); hide(); });
$('#acctForgot').addEventListener('click', e => { e.preventDefault(); $('[data-form=signin]').hidden = true; $('[data-form=forgot]').hidden = false; $('#acctT').textContent = 'Reset your password'; $('#acctS').textContent = 'Enter your email and we will send you a reset link.'; });

// newsletter pop-up: 8 s into the first visit, or on exit intent; once per session here (30 days on the live site)
if ($('#m-news') && !['checkout'].includes(document.body.dataset.page)) {
  const popNews = () => { if (sessionStorage.getItem('tiaraeNews') || open) return; sessionStorage.setItem('tiaraeNews', 1); show('news'); };
  setTimeout(popNews, 8000); document.addEventListener('mouseout', e => { if (!e.relatedTarget && e.clientY < 8) popNews(); }); }

// forms: inline validation and a confirmation in place (sending is wired up by the TIARAE team)
const DONE = {news:'Thank you. You are on the list.', pop:'Thank you. You are on the list.', list:'Thank you. You are on the list.', signin:'Welcome back. You are signed in.', register:'Welcome to TIARAE. Your account is ready.', forgot:'If that email has an account, a reset link is on its way.'};
const ROUTE = {news:'subscribe', pop:'subscribe', list:'subscribe', signin:'login', register:'register', forgot:'forgot'};
const bindForm = f => { const em = $('input[type=email]', f), msg = f.parentElement.querySelector('[data-msg]'), base = msg ? msg.textContent : '';
  $$('input', f).forEach(i => i.addEventListener('input', () => { f.classList.remove('err'); i.removeAttribute('aria-invalid'); if (msg) { msg.textContent = base; msg.classList.remove('bad'); } }));
  f.addEventListener('submit', async e => { e.preventDefault();
    const bad = $$('input[required], textarea[required]', f).find(i => !i.value.trim() || !i.checkValidity());
    if (bad) { f.classList.add('err'); bad.setAttribute('aria-invalid', 'true'); if (msg) { msg.textContent = bad.type === 'email' ? 'Please enter a valid email address.' : bad.minLength > 0 && bad.value.length < bad.minLength ? `Please use at least ${bad.minLength} characters.` : 'Please fill in this field.'; msg.classList.add('bad'); } bad.focus(); return; }
    const kind = f.dataset.form, body = {source:kind}; $$('input', f).forEach(i => { if (i.name) body[i.name] = i.type === 'checkbox' ? i.checked : i.value.trim(); });
    const btn = $('button[type=submit]', f); btn.classList.add('busy');
    try {
      const r = await fetch('/api/' + ROUTE[kind], {method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify(body)});
      const d = await r.json().catch(() => ({})); if (!r.ok) throw new Error(d.error || 'Something went wrong. Please try again.');
      btn.classList.remove('busy'); f.hidden = true;
      if (msg) { msg.textContent = DONE[kind] + (d.code ? ` Your 10% code is ${d.code}.` : ''); msg.classList.remove('bad'); msg.classList.add('good'); }
      if (kind === 'signin' || kind === 'register') { me = d.user; setTimeout(() => { hide(); resetAcct(); }, 1600); }
    } catch (err) { btn.classList.remove('busy'); if (msg) { msg.textContent = err.message === 'Failed to fetch' ? 'We could not reach the server. Please try again.' : err.message; msg.classList.add('bad'); } } }); };
$$('form[data-form]').forEach(bindForm);

// bundle finder (counts are placeholders for TIARAE to confirm)
const STY = ['Boho french curls','Layered french curls','Boho body wave','Buss down bone straight braids'], LEN = ['Shoulder','Mid-back','Waist','Bum'];
const BASE = {Shoulder:3, 'Mid-back':4, Waist:5, Bum:6}, ADJ = {'Boho french curls':0, 'Layered french curls':0, 'Boho body wave':0, 'Buss down bone straight braids':1};
const F = {style:'Boho french curls', len:'Waist', tex:'amara'};
$('[data-g=style]').innerHTML = STY.map(x => `<button class="chip" aria-pressed="${x === F.style}" data-v="${x}">${x}</button>`).join('');
$('[data-g=len]').innerHTML = LEN.map(x => `<button class="chip" aria-pressed="${x === F.len}" data-v="${x}">${x}</button>`).join('');
$('[data-g=tex]').innerHTML = KEYS.map(k => `<button class="tex" aria-pressed="${k === F.tex}" data-v="${k}"><span><img src="${A(P[k].img)}" alt=""></span>${P[k].name}</button>`).join('');
$$('[data-g]').forEach(g => g.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; $$('button', g).forEach(x => x.setAttribute('aria-pressed', x === b)); F[g.dataset.g] = b.dataset.v; }));
let fsh = 1, fres = null;
const result = () => { const p = P[F.tex]; const n = Math.max(3, BASE[F.len] + ADJ[F.style]);
  const l = F.tex === 'amara' ? (F.len === 'Shoulder' || F.len === 'Mid-back' ? '12″' : '24″') : p.lens[0];
  fsh = Math.min(fsh, p.shades.length - 1); fres = {k:F.tex, s:p.shades[fsh], l, n};
  $('#rImg').src = A(p.imgs[fsh]); $('#rImg').alt = `${p.name} bundle`;
  $('#rFor').textContent = `For ${F.len.toLowerCase()}-length ${F.style.toLowerCase()}`;
  $('#rN').innerHTML = `${n} bundles`;
  $('#rLine').textContent = `${p.name} in ${shadeName(p.shades[fsh])} at ${parseInt(l)} inches, ${naira(n * PRICE(F.tex, l))} in total`;
  $('#rSw').innerHTML = p.shades.map((s, i) => swBtn(s, i, i === fsh)).join(''); };
$('#rSw').addEventListener('click', e => { const b = e.target.closest('.sw'); if (!b) return; fsh = +b.dataset.i; result(); });
$('#fGo').addEventListener('click', () => { result(); $('#fs1').hidden = true; $('#fs2').hidden = false; $('#fBack').focus(); });
$('#fBack').addEventListener('click', () => { $('#fs2').hidden = true; $('#fs1').hidden = false; });
$('#rAdd').addEventListener('click', () => { const r = fres; hide(true); addToCart(r.k, r.s, r.l, r.n); setTimeout(() => { $('#fs2').hidden = true; $('#fs1').hidden = false; }, 500); });

// search: names and plain colour words
const q = $('#q');
const POP = ['30','4','613','Burgundy'];
const renderSearch = () => { const v = q.value.trim().toLowerCase();
  if (!v) { $('#sHead').textContent = 'Popular shades'; $('#sList').innerHTML = POP.map(s => `<button data-q="${s === 'Burgundy' ? 'burgundy' : WORDS[s].split(' ')[0]}">${dot(s)}${shadeName(s)}</button>`).join(''); $('#sRes').innerHTML = [4, 10, 15].map(i => shadeCard(SH[i])).join(''); return; }
  const hits = SH.filter(x => (`${P[x.k].name} ${shadeName(x.s)} ${x.s} ${WORDS[x.s] || ''}`).toLowerCase().includes(v));
  const shades = [...new Set(hits.map(x => x.s))];
  $('#sHead').textContent = shades.length ? 'Shades' : 'No matches';
  $('#sList').innerHTML = shades.slice(0, 6).map(s => `<button data-q="${s.toLowerCase()}">${dot(s)}${shadeName(s)}</button>`).join('');
  $('#sRes').innerHTML = hits.length ? hits.slice(0, 3).map(x => shadeCard(x)).join('') : `<p class="s-empty">Try a texture such as Amara, or a colour such as brown, blonde or red.</p>`; };
q.addEventListener('input', renderSearch);
$('#sList').addEventListener('click', e => { const b = e.target.closest('[data-q]'); if (!b) return; q.value = b.dataset.q; renderSearch(); q.focus(); });
renderSearch();

// accordions
document.addEventListener('click', e => { const b = e.target.closest('.acc-b'); if (!b) return; const on = b.getAttribute('aria-expanded') !== 'true'; b.setAttribute('aria-expanded', on); b.parentElement.classList.toggle('open', on); });

// a soft light follows the pointer over cards
document.addEventListener('pointermove', e => { const el = e.target.closest && e.target.closest('.glow'); if (!el) return; const r = el.getBoundingClientRect(); el.style.setProperty('--mx', (e.clientX - r.left) + 'px'); el.style.setProperty('--my', (e.clientY - r.top) + 'px'); }, {passive:true});

window.TI = {A, SRC, $, $$, P, KEYS, SH, TONE, PRICE, CFG, soldOut, naira, url, imgOf, shadeName, dot, swBtn, stars, STAR, heartSvg, shadeCard, isWished, addToCart, reveal, scrollHooks, show, hide, reduce, store, bindForm,
  get cart() { return cart; }, clearCart() { cart = []; store.set('tiCart', cart); renderCart(); }, get lenis() { return lenis; }};
renderCart();
const naira0 = n => '₦' + n.toLocaleString('en-GB');
// the admin panel's preview shows unsaved wording: it posts the draft from admin.<domain> (or <name>-admin.vercel.app)
let previewing = false;
const fromAdmin = o => { try { const h = new URL(o).hostname, me = location.hostname.replace(/^www\./, '');
  return o === location.origin || h === 'admin.' + me; } catch (e) { return false; } };
// the editor: the panel asks the page to load js/editor.js, which lets wording, looks, photos and sections be changed on the page
addEventListener('message', e => { const d = e.data; if (!fromAdmin(e.origin) || !d || typeof d !== 'object') return;
  if (d.tiCopy) { previewing = true; applyCopy(d.tiCopy, true); }
  if (d.tiLayout) { previewing = true; applyLayout(d.tiLayout, true); }
  if (d.tiEdit && !editing) { editing = e.origin; TI.edit = {admin: editing, PAGE, norm, origOf: n => { const s = SEEN.get(n); return s && s.v === n.nodeValue ? s.o : norm(n.nodeValue); },
      track: (n, o) => SEEN.set(n, {o, v: n.nodeValue}), live: n => { LIVE = n; }, styleOf: o => pickSt(o), get copy() { return COPY; }, get layout() { return LAYOUT; }, sections: () => SEC0, swapAll, spaceSecs};
    applyLayout(LAYOUT, true); swapAll(); watchCopy(); const sc = document.createElement('script'); sc.src = '/js/editor.js'; document.body.appendChild(sc); } });
const applyCfg = c => { if (!c) return; if (!previewing) { applyCopy(c.copy || {}); applyLayout(c.layout || {}); } delete c.copy; delete c.layout; if (c.images) { IMGS = c.images; try { localStorage.setItem('tiImg', JSON.stringify(IMGS)); } catch (e) {} delete c.images; swapImgs(); } Object.assign(CFG, c);
  for (const k of KEYS) { const v = Object.values(CFG.prices[k] || {}); if (!v.length) continue; const lo = Math.min(...v); P[k].from = lo; P[k].price = (v.length > 1 ? 'From ' : '') + naira0(lo); }
  renderCart(); document.dispatchEvent(new CustomEvent('ti:config')); };
fetch('/api/config').then(r => r.ok ? r.json() : null).then(applyCfg).catch(() => {});
document.addEventListener('DOMContentLoaded', () => reveal());
if (document.readyState !== 'loading') setTimeout(() => reveal(), 0);
requestAnimationFrame(() => document.body.classList.add('ready'));
})();
