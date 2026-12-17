(() => {
const {A, $, $$, P, KEYS, PRICE, soldOut, naira, shadeName, stars, heartSvg, isWished, addToCart, reveal} = TI;
const qs = new URLSearchParams(location.search);
const k = KEYS.includes(qs.get('k')) ? qs.get('k') : 'amara', p = P[k];
let si = Math.min(+qs.get('s') || 0, p.shades.length - 1), li = p.lens.length - 1, qty = 4;
document.title = `${p.name} | TIARAE Hair`;

const ICON = {truck:'<path d="M3 7h11v9H3zM14 10h4l3 3v3h-7"/><circle cx="7" cy="17.5" r="1.5"/><circle cx="17" cy="17.5" r="1.5"/>', lock:'<rect x="5.5" y="11" width="13" height="9" rx="1"/><path d="M8.5 11V8.5a3.5 3.5 0 0 1 7 0V11"/>', ret:'<path d="M4 9h11a5 5 0 0 1 0 10H9"/><path d="M8 5L4 9l4 4"/>'};
const ic = n => `<svg viewBox="0 0 24 24">${ICON[n]}</svg>`;
const others = () => p.shades.map((s, i) => i).filter(i => i !== si).slice(0, 2);

const gallery = () => { $('#pdpG').innerHTML = `<div class="g-main"><img class="prod" src="${A(p.imgs[si])}" alt="${p.name} bundle in ${shadeName(p.shades[si])}"><span class="g-cap">${shadeName(p.shades[si])}, natural light, unedited</span></div>
  ${others().map(i => `<button class="g-alt" data-i="${i}" aria-label="Show ${shadeName(p.shades[i])}"><img class="prod" src="${A(p.imgs[i])}" alt=""><span class="g-cap">Also in ${shadeName(p.shades[i])}</span></button>`).join('')}`; };

const info = () => { const price = PRICE(k, p.lens[li]); $('#pdpI').innerHTML = `
  <nav class="crumb" aria-label="Breadcrumb"><a href="/shop">Shop</a><span>/</span><a href="/shop?t=${k}">${p.name}</a></nav>
  <h1 class="serif d1">${p.first} ${p.last}</h1>
  <a class="row ac g12 rate" href="#prT">${stars(p.rate + ' out of 5')}<span>${p.rate} from ${p.rev} reviews</span></a>
  <div class="pdp-price serif">${naira(price)}</div>
  <p class="pdp-d">${p.desc}</p>
  <div class="opt-h"><span>Colour <b>${shadeName(p.shades[si])}</b></span></div>
  <div class="tiles" role="radiogroup" aria-label="Colour">${p.shades.map((s, i) => `<button class="tile${soldOut(k, s) ? ' so' : ''}" role="radio" aria-checked="${i === si}" data-i="${i}"><span><img class="prod" src="${A(p.imgs[i])}" alt=""></span><small>${s}${soldOut(k, s) ? ' <em>Sold out</em>' : ''}</small></button>`).join('')}</div>
  <div class="opt-h"><span>Length</span></div>
  <div class="lens" role="radiogroup" aria-label="Length">${p.lens.map((l, i) => `<button class="len${soldOut(k, p.shades[si], l) ? ' so' : ''}" role="radio" aria-checked="${i === li}" data-l="${i}"><b>${l}</b><span>${soldOut(k, p.shades[si], l) ? 'Sold out' : naira(PRICE(k, l))}</span></button>`).join('')}</div>
  <div class="opt-h"><span>Quantity</span><small>Most full looks use four to six bundles. <button class="lk sm" data-open="finder">Work it out</button></small></div>
  <div class="buy"><div class="qty big" role="group" aria-label="Quantity"><button data-dq="-1" aria-label="One fewer">–</button><span id="pq">${qty}</span><button data-dq="1" aria-label="One more">+</button></div>
    ${soldOut(k, p.shades[si], p.lens[li]) ? `<button class="btn" id="pAdd" disabled>${soldOut(k, p.shades[si]) || p.lens.length === 1 ? 'Sold out' : 'Sold out in ' + p.lens[li]}</button>` : `<button class="btn" id="pAdd">Add to cart<span class="sep"></span>${naira(price * qty)}</button>`}
    <button class="heart sq" aria-pressed="${isWished(k, p.shades[si])}" aria-label="Save to wishlist" data-wish="${k}|${p.shades[si]}">${heartSvg}</button></div>
  <div class="perks"><span>${ic('truck')}24 to 48 hours in Lagos</span><span>${ic('lock')}Secure payment</span></div>
  <div class="accs">
    <div class="acc"><button class="acc-b" aria-expanded="false">Details</button><div class="acc-p"><div><ul><li>Texture: ${p.line.toLowerCase()}</li><li>Best for: ${p.best.toLowerCase()}</li><li>Length: ${p.len.replace(/″/g, ' inches')}</li></ul></div></div></div>
    <div class="acc"><button class="acc-b" aria-expanded="false">Hair care</button><div class="acc-p"><div><p>Mist lightly with water and apply oil sheen before braiding. Wrap your braids in satin at night. The full routine is in the <a class="lk" href="/guide">hair guide</a>.</p></div></div></div>
    <div class="acc"><button class="acc-b" aria-expanded="false">Delivery and returns</button><div class="acc-p"><div><p>Lagos orders arrive within 24 to 48 hours, and the delivery fee depends on your area. For Ibadan and other locations, message us for a quote. Because hair is a hygiene-sensitive product, all sales are final. <a class="lk" href="/care#returns">Read more</a></p></div></div></div>
  </div>`; };

// keep the chosen length in stock for the chosen shade where possible
const fit = () => { const s = p.shades[si]; if (soldOut(k, s, p.lens[li])) { const j = p.lens.findIndex(l => !soldOut(k, s, l)); if (j >= 0) li = j; } };
const render = () => { fit(); gallery(); info(); history.replaceState(null, '', `/product?k=${k}${si ? '&s=' + si : ''}`); };
const swap = i => { si = i; const g = $('#pdpG'); g.classList.add('swap'); setTimeout(() => { render(); g.classList.remove('swap'); }, 260); };
document.addEventListener('click', e => {
  const t = e.target.closest('.tile, .g-alt'); if (t) { swap(+t.dataset.i); return; }
  const l = e.target.closest('[data-l]'); if (l) { li = +l.dataset.l; info(); return; }
  const d = e.target.closest('[data-dq]'); if (d) { qty = Math.max(1, Math.min(12, qty + +d.dataset.dq)); $('#pq').textContent = qty; $('#pAdd').innerHTML = `Add to cart<span class="sep"></span>${naira(PRICE(k, p.lens[li]) * qty)}`; return; }
  if (e.target.closest('#pAdd')) addToCart(k, p.shades[si], p.lens[li], qty); });
render(); document.addEventListener('ti:config', info);

// reviews for this texture (placeholders for TIARAE to replace)
const R = {amara:[['The curls held for six weeks with no tangling at all.','Ada','Lekki'],['Exactly the shade in the photos, which never happens to me.','Tolu','Yaba'],['Light, soft and so easy for my braider to work with.','Ngozi','Ajah']],
  noa:[['Silky, straight and long enough for waist-length knotless.','Bisi','Surulere'],['It still looked neat at week five, no frizz at all.','Chioma','Ikeja'],['The colour matched my last order exactly.','Funmi','Gbagada']],
  moriah:[['The wave stayed soft and full for the whole install.','Kemi','Victoria Island'],['My goddess braids have never looked this good.','Amaka','Magodo'],['Arrived the next morning, right before my appointment.','Zainab','Ikoyi']]};
$('#prRate').innerHTML = `${stars(p.rate + ' out of 5')}<span>${p.rate} out of 5 from ${p.rev} reviews</span>`;
$('#prList').innerHTML = R[k].map(r => `<figure class="rc glow">${stars()}<blockquote>${r[0]}</blockquote><figcaption><b class="serif">${r[1]}</b><span>${r[2]}</span></figcaption></figure>`).join('');
})();
