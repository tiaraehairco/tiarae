(() => {
const {A, $, $$, P, PRICE, CFG, naira, shadeName, dot, imgOf, reveal} = TI;

// delivery: the Lagos zones set in the admin panel, each with its own fee; Ibadan and anywhere else is quoted by message
const CITIES = [['lagos', 'Lagos'], ['ibadan', 'Ibadan'], ['other', 'Other city']];
const QUOTE = 'Is your location not listed? Kindly send us an email or <a href="https://www.instagram.com/tiaraehairco/" target="_blank" rel="noopener">Instagram DM</a> with your full delivery address. Our team will be happy to provide a personalised delivery quote before you place your order. Thank you for shopping with us!';
$('#coState').innerHTML = CITIES.map(([v, n]) => `<option value="${v}">${n}</option>`).join('');
const st = {to:'me', ship:'lagos', zone:'', code:'', pct:0};
const sub = () => TI.cart.reduce((n, x) => n + PRICE(x.k, x.l) * x.q, 0);
const off = () => Math.round(sub() * st.pct / 100);
const zone = () => st.ship === 'lagos' && (CFG.zones || []).find(z => z.n === st.zone);
const quote = () => st.ship !== 'lagos' || st.zone === 'other'; // not listed: no online order until we've quoted
const fee = () => { const z = zone(); return !z || sub() >= CFG.free ? 0 : z.fee; };
const feeText = () => zone() ? (fee() ? naira(fee()) : 'Free') : quote() ? 'By quote' : 'Choose your area';
const ships = () => { if (!$('#coState')) return; // gone once the empty-cart message replaces the form
  st.ship = $('#coState').value; const sel = $('#coZone'), zs = CFG.zones || [];
  const opts = `<option value="">Choose your area</option>${zs.map(z => `<option>${z.n}</option>`).join('')}<option value="other">Other location</option>`;
  if (sel.dataset.v !== opts) { sel.innerHTML = opts; sel.dataset.v = opts; sel.value = st.zone; } st.zone = sel.value;
  $('#coZoneF').hidden = st.ship !== 'lagos'; sel.required = st.ship === 'lagos';
  const z = zone();
  $('#coShip').innerHTML = quote() ? `<div class="opt on quote"><div><b>Delivery quote</b><small>${QUOTE}</small></div></div>`
    : z ? `<label class="opt on"><span class="rd"></span><div><b>${z.n} delivery</b><small>Within 24 to 48 hours</small></div><span>${fee() ? naira(fee()) : 'Free'}</span></label>` : ''; };
const summary = () => { const c = TI.cart;
  if (!c.length) { $('#co').classList.add('empty-co'); $('#coSum').innerHTML = ''; $('.co-f').innerHTML = `<div class="dr-empty"><h1 class="serif d2">Your cart is empty</h1><p class="muted">Add a few bundles and come back here to check out.</p><a class="btn" href="/shop">Shop the collection</a></div>`; return; }
  $('#coSum').innerHTML = `<h2 class="lab">Order summary</h2>${c.map(x => `<div class="sl"><span class="sl-img"><img src="${A(imgOf(x.k, x.s))}" alt=""><i>${x.q}</i></span><div><b>${P[x.k].name}</b><small>${dot(x.s)}${shadeName(x.s)}, ${x.l.replace('″', ' inches')}</small></div><span>${naira(PRICE(x.k, x.l) * x.q)}</span></div>`).join('')}
    <div class="code"><input class="input" id="coCode" placeholder="Discount code" aria-label="Discount code" value="${st.code}"><button class="btn o" type="button" id="coApply">Apply</button></div><p class="fine" id="codeMsg">${st.pct ? `${st.code} applied: ${st.pct}% off` : ''}</p>
    <div class="row jb"><span>Subtotal</span><span>${naira(sub())}</span></div>${st.pct ? `<div class="row jb"><span>Discount</span><span>–${naira(off())}</span></div>` : ''}<div class="row jb"><span>Delivery</span><span>${feeText()}</span></div><div class="row jb tot"><span>Total</span><span>${naira(sub() - off() + fee())}</span></div>`;
  $('#coPay').textContent = `Pay ${naira(sub() - off() + fee())}`; $('#coPay').disabled = quote(); };
const refresh = () => { ships(); summary(); };
$('#coSum').addEventListener('click', async e => { if (!e.target.closest('#coApply')) return; const code = $('#coCode').value.trim().toUpperCase(); if (!code) return;
  try { const r = await fetch('/api/discount?code=' + encodeURIComponent(code)); const d = await r.json(); if (!r.ok || !d.percent) throw 0; st.code = code; st.pct = d.percent; summary(); }
  catch (err) { $('#codeMsg').textContent = 'That code is not valid.'; } });
$('#coState').addEventListener('change', refresh); $('#coZone').addEventListener('change', refresh);
$$('[data-to]').forEach(b => b.addEventListener('click', () => { st.to = b.dataset.to; $$('[data-to]').forEach(x => x.setAttribute('aria-checked', x === b)); $('#nmL').textContent = st.to === 'me' ? 'Full name' : "Braider's full name"; }));
document.addEventListener('ti:cart', refresh); document.addEventListener('ti:config', refresh);
refresh();

// Paystack's pop-up, loaded only when a customer pays
let popLoad;
const loadPop = () => popLoad = popLoad || new Promise((ok, no) => { const s = document.createElement('script'); s.src = 'https://js.paystack.co/v2/inline.js'; s.onload = ok; s.onerror = no; document.head.appendChild(s); });
const say = (t, cls = 'fine bad') => { $('#coMsg').textContent = t; $('#coMsg').className = cls; };
const api = (u, body) => fetch(u, body ? {method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify(body)} : {}).then(async r => { const d = await r.json().catch(() => ({})); if (!r.ok) throw new Error(d.error || 'Something went wrong. Please try again.'); return d; });

const f = $('#coForm');
const btn = $('#coPay');
const idle = () => { btn.classList.remove('busy'); summary(); };
f && f.addEventListener('input', e => { e.target.removeAttribute('aria-invalid'); if (!$$('[aria-invalid=true]', f).length) $('#coMsg').textContent = ''; });
f && f.addEventListener('submit', async e => { e.preventDefault(); if (!TI.cart.length) return;
  const bads = $$('input[required], select[required]', f).filter(i => !i.value.trim() || !i.checkValidity()), bad = bads[0];
  if (bad) { bads.forEach(i => i.setAttribute('aria-invalid', 'true')); const n = bads.length; say(n > 1 ? `Please complete the ${n} highlighted fields.` : bad.type === 'email' && bad.value ? 'Please enter a valid email address.' : 'Please complete the highlighted field.'); bad.focus(); return; }
  const v = n => f.elements[n].value.trim();
  btn.classList.add('busy'); btn.textContent = 'Processing'; say('', 'fine');
  try {
    const order = await api('/api/checkout', {email:v('email'), phone:v('phone'), name:v('name'), address:v('address'), area:st.zone, city:st.ship, to:st.to, code:st.code,
      items:TI.cart.map(x => ({k:x.k, s:x.s, l:x.l, q:x.q}))});
    await loadPop();
    new window.PaystackPop().resumeTransaction(order.access_code, {
      onSuccess: async t => { btn.textContent = 'Confirming payment';
        try { done(await api('/api/verify?reference=' + encodeURIComponent(t.reference || order.reference))); }
        catch (err) { idle(); say(`Your payment went through, but we could not confirm it here. Please keep your reference, ${order.reference}, and message us on Instagram.`); } },
      onCancel: () => { idle(); say('Payment was cancelled. Your cart is still here.'); },
      onError: () => { idle(); say('Paystack could not start the payment. Please try again.'); } });
  } catch (err) { idle(); say(err.message); } });

// confirmation, from the order the server saved
const done = o => { const lagos = o.city === 'lagos', first = o.name.split(' ')[0];
  $('#dNo').textContent = `Order ${o.number}`;
  $('#dT').innerHTML = `Thank you, ${o.to === 'me' ? first : 'for your order'}`;
  $('#dS').textContent = `Your order is confirmed. A confirmation email is on its way to ${o.email}.`;
  $('#dEta').textContent = lagos ? 'Arrives within 24 to 48 hours' : 'Arrives in 2 to 5 working days';
  $('#dAt').textContent = new Date(o.paid_at || Date.now()).toLocaleString('en-GB', {day:'numeric', month:'short', hour:'2-digit', minute:'2-digit'});
  $('#dOut').textContent = lagos ? 'Within 24 to 48 hours' : 'Within 2 to 5 working days'; $('#dDel').textContent = '';
  $('#dItems').innerHTML = o.items.map(x => `<div class="sl"><span class="sl-img"><img src="${A(imgOf(x.k, x.s))}" alt=""><i>${x.q}</i></span><div><b>${P[x.k].name}</b><small>${shadeName(x.s)}, ${x.l.replace('″', ' inches')}</small></div><span>${naira(x.price * x.q)}</span></div>`).join('') + (o.discount ? `<div class="row jb"><span>Discount</span><span>–${naira(o.discount)}</span></div>` : '') + `<div class="row jb tot"><span>Total paid</span><span>${naira(o.total)}</span></div>`;
  $('#dAddr').innerHTML = `<b>${o.name}</b><small>${o.address}, ${o.area}, ${lagos ? 'Lagos' : 'Ibadan'}</small>`;
  $('#dShip').innerHTML = `<b>${lagos ? 'Lagos' : 'Ibadan'} delivery</b><small>Paid with Paystack</small>`;
  TI.clearCart(); $('#co').hidden = true; $('#done').hidden = false; scrollTo(0, 0); reveal($('#done'));
  requestAnimationFrame(() => $('#done').classList.add('in')); };
})();
