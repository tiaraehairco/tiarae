(() => {
const {A, SRC, $, $$, P, KEYS, url, shadeName, swBtn, stars, heartSvg, scrollHooks, reduce} = TI;

// hero: the statement settles, then the photographs open in turn and drift inside their frames
// The banner photos and the community section are set in the admin panel. The last version seen is kept in the
// browser, so a returning visitor sees it at once; the page is redrawn only if the admin panel has changed it.
const esc = v => String(v == null ? '' : v).replace(/[&<>"]/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'}[c]));
const HOME0 = {hero: {n: 3, slots: [{src: 'assets/g/hero-1.jpg', y: 40}, {src: 'assets/g/hero-2.jpg', y: 45}, {src: 'assets/g/hero-3.jpg', y: 50}]},
  community: [['video', 'amara', 'Boho knotless', 'amara', '30/33', '24″'], ['photo', 'g/amara-cam.jpg', 'Half-up with curly ends', 'amara', 'Black', '24″'],
    ['video', 'moriah', 'Cornrow updo with curls', 'moriah', '1B', '26″'], ['video', 'floor', 'Floor-length knotless', 'noa', '4', '28″'], ['video', 'noa', 'Waist-length knotless', 'noa', '4', '28″']]
    .map(([kind, f, caption, product, shade, length]) => kind === 'video' ? {kind, src: `assets/film/${f}.mp4`, poster: `assets/film/${f}.jpg`, caption, product, shade, length} : {kind, src: 'assets/' + f, caption, product, shade, length})};
let home = HOME0; try { const c = JSON.parse(localStorage.getItem('tiHome') || 'null'); if (c && c.hero && Array.isArray(c.community)) home = c; } catch (e) {}
const heroEl = $('.hero-ph');
const drawHero = () => { const h = home.hero; heroEl.dataset.n = h.n;
  heroEl.innerHTML = h.slots.slice(0, h.n).map(s => `<div class="hp"><img src="${SRC(s.src)}" alt="" style="object-position:50% ${+s.y}%"></div>`).join(''); };
drawHero();
const startHero = () => requestAnimationFrame(() => document.body.classList.add('loaded'));
startHero();
scrollHooks.push(y => { if (reduce || innerWidth < 1000 || y > innerHeight * 1.4) return; $$('.hp', heroEl).forEach((h, i) => { h.firstElementChild.style.translate = `0 ${Math.min(y * [0.07, 0.04, 0.07][i], 60)}px`; }); });

// collection: one card per texture; a shade swaps the photograph
const drawCol = () => { $('#collection').innerHTML = KEYS.map(k => { const p = P[k]; return `<article class="pc glow" data-k="${k}">
  <div class="ph"><a href="${url(k)}" tabindex="-1" aria-hidden="true"><img class="prod" src="${A(p.imgs[0])}" alt="" loading="lazy"></a>
    <button class="heart" aria-pressed="${TI.isWished(k, p.shades[0])}" aria-label="Save ${p.name} to wishlist" data-wish="${k}|${p.shades[0]}">${heartSvg}</button>
    <div class="quick"><span>Add to cart</span>${p.lens.map(l => `<button data-add="${k}|${p.shades[0]}|${l}">${l}</button>`).join('')}</div></div>
  <div class="pc-h"><h3 class="serif"><a href="${url(k)}">${p.name}</a></h3><span>${p.price}</span></div>
  <p class="pc-l">${p.line}, ${p.len}</p>
  <div class="pc-sw"><div role="radiogroup" aria-label="${p.name} shade">${p.shades.map((s, i) => swBtn(s, i, i === 0)).join('')}</div><span class="pc-n" aria-live="polite">${shadeName(p.shades[0])}</span></div></article>`; }).join(''); };
drawCol(); document.addEventListener('ti:config', drawCol);
$('#collection').addEventListener('click', e => { const b = e.target.closest('.sw'); if (!b) return; const c = b.closest('.pc'), k = c.dataset.k, p = P[k], i = +b.dataset.i, s = p.shades[i];
  $$('.sw', c).forEach(x => x.setAttribute('aria-checked', x === b)); $('.pc-n', c).textContent = shadeName(s);
  const img = $('img.prod', c); img.style.opacity = 0; img.style.scale = '.96'; setTimeout(() => { img.onload = () => { img.style.opacity = 1; img.style.scale = '1'; }; img.src = A(p.imgs[i]); }, 180);
  $$('a[href^="/product"]', c).forEach(a => a.href = url(k, i));
  const h = $('[data-wish]', c); h.dataset.wish = `${k}|${s}`; h.setAttribute('aria-pressed', TI.isWished(k, s)); $$('[data-add]', c).forEach(x => { const l = x.dataset.add.split('|')[2]; x.dataset.add = `${k}|${s}|${l}`; }); });

// community: films and stills from different installs, captioned by style, each with the hair used
const cap = t => { const p = P[t.product]; if (!p) return `<div class="film-cap"><b>${esc(t.caption)}</b></div>`;
  const sh = p.shades.includes(t.shade) ? t.shade : p.shades[0], l = p.lens.includes(t.length) ? t.length : p.lens[0];
  return `<div class="film-cap"><b>${esc(t.caption)}</b><button class="add" data-add="${esc(t.product)}|${esc(sh)}|${esc(l)}">Add to cart<svg viewBox="0 0 24 24"><path d="M12 6v12M6 12h12"/></svg></button></div>`; };
const films = $('#films');
const fine = matchMedia('(hover: hover)').matches;
const play = f => { $$('.film', films).forEach(o => { if (o !== f) { o.classList.remove('on'); $('video', o).pause(); } }); f.classList.add('on'); $('video', f).play().catch(() => {}); };
const stop = f => { f.classList.remove('on'); $('video', f).pause(); };
const drawFilms = () => {
  films.innerHTML = home.community.map(t => t.kind === 'video' ? `<div class="film"><div class="ph" tabindex="0" role="button" aria-label="Play film: ${esc(t.caption)}">
  <video src="${SRC(t.src)}" poster="${SRC(t.poster)}" muted loop playsinline preload="none"></video><span class="play" aria-hidden="true"></span><div class="prog"><i></i></div></div>${cap(t)}</div>`
    : `<div class="still"><div class="ph"><img src="${SRC(t.src)}" alt="${esc(t.caption)}" loading="lazy"></div>${cap(t)}</div>`).join('');
  $$('.film', films).forEach(f => { const v = $('video', f), ph = $('.ph', f);
    if (fine) { ph.addEventListener('mouseenter', () => play(f)); ph.addEventListener('mouseleave', () => stop(f)); }
    ph.addEventListener('click', () => { f.classList.contains('on') ? stop(f) : play(f); });
    ph.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); f.classList.contains('on') ? stop(f) : play(f); } });
    v.addEventListener('timeupdate', () => { $('.prog i', f).style.width = (v.currentTime / v.duration * 100 || 0) + '%'; }); }); };
drawFilms();
const fBar = $('#filmsBar'); const fSync = () => { const m = films.scrollWidth - films.clientWidth; const w = films.clientWidth / films.scrollWidth; fBar.style.width = w * 100 + '%'; fBar.style.marginLeft = (m ? films.scrollLeft / m : 0) * (1 - w) * 100 + '%'; };
films.addEventListener('scroll', fSync, {passive:true}); addEventListener('resize', fSync); fSync();
$$('.films-nav .arr').forEach(b => b.addEventListener('click', () => { const t = $('.film, .still', films); if (t) films.scrollBy({left:+b.dataset.dir * (t.offsetWidth + 20), behavior:'smooth'}); }));
document.addEventListener('ti:config', () => { const h = TI.CFG.home; if (!h || !h.hero || !Array.isArray(h.community)) return;
  const was = JSON.stringify(home); home = h; try { localStorage.setItem('tiHome', JSON.stringify(h)); } catch (e) {}
  if (JSON.stringify(h.hero) !== JSON.stringify(JSON.parse(was).hero)) drawHero();
  if (JSON.stringify(h.community) !== JSON.stringify(JSON.parse(was).community)) { drawFilms(); films.scrollLeft = 0; fSync(); } });

// reviews: the words, a first name, a place and the stars; the admin panel replaces this list when the site is connected
const REV = [['Yes, I have received the order! Everything arrived safely, and the attachment looks good. Thank you so much for the excellent service and smooth delivery. I really appreciate your help! 😊','Loveth','Ajah',5],
  ['My braider asked where I got it. No tangling at all, and the curls held for six weeks.','Ada','Lekki',4],
  ['Heyy! Just wanted to let you know that I’ve received my order; I’m soo happy with the hair!','Emily','United Kingdom',5],
  ['Exactly the shade in the photos, which is the first time that has happened to me online.','Tolu','Yaba',5],
  ['Thank you so much, love the quality and the color combination ❤️❤️❤️','Mosope','Ajah',5],
  ['I have reordered three times and the quality is the same every time.','Funmi','Gbagada',4],
  ['Such beautiful bundles, gorgeous colour and great quality! My hairstylist mentioned these were the best french curl bundles she’d worked with and even had to place an order for herself; I’ll definitely be repurchasing! ❤️','Moyin','United Kingdom',5]];
const rc = (r, hide) => `<figure class="rc glow"${hide ? ' aria-hidden="true"' : ''}>${stars(`${r[3] || 5} out of 5`, r[3] || 5)}<blockquote>${r[0]}</blockquote><figcaption><b class="serif">${r[1]}</b><span>${r[2]}</span></figcaption></figure>`;
const drawReviews = list => { $('#ticker').innerHTML = list.map(r => rc(r)).join('') + list.map(r => rc(r, 1)).join(''); };
drawReviews(REV);
// live reviews and the headline figure from the admin panel, when the site is connected
fetch('/api/reviews').then(r => r.ok ? r.json() : null).then(d => { if (!d || !d.reviews || !d.reviews.length) return;
  drawReviews(d.reviews.map(x => [x.body, x.name, x.place, x.stars]));
  if (d.summary) $('#revSum').textContent = `${d.summary.rating} out of 5 from ${d.summary.count} reviews`; }).catch(() => {});
})();
