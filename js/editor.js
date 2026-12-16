// The website editor, loaded into a page by site.js only when the admin panel's Website editor asks for it.
// Wording is typed in place and a toolbar sets its look; selecting a photo opens its settings in the panel;
// each section can be moved, hidden, or given more or less space above it. Every change is sent to the panel,
// which keeps it as a draft and sends it back, so the page always shows the draft.
(() => {
const E = TI.edit, $$ = TI.$$;
const send = m => parent.postMessage(m, E.admin);
const SIZES = [12, 13, 14, 15, 16, 17, 18, 20, 22, 24, 28, 32, 36, 42, 48, 56, 64];
const COLOURS = [['ink', '#3A2E26', 'Dark brown'], ['cocoa', '#584738', 'Cocoa'], ['mocha', '#716052', 'Mocha'], ['taupe', '#A9A59D', 'Taupe'], ['champ', '#D8C8AF', 'Champagne'], ['white', '#ffffff', 'White']];
const esc = v => String(v == null ? '' : v).replace(/[&<>"]/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'}[c]));
let mode = 'edit', device = 'desktop', allowed = null, sel = null, hov = null, hovSec = null;
try { sessionStorage.setItem('tiaraeNews', 1); } catch (e) {} // no newsletter pop-up while editing

// ---------- wording that can be edited: what copy.json lists for this page and for every page ----------
const scopeOf = n => n.parentElement && n.parentElement.closest('main') ? E.PAGE : 'all';
const ok = n => { if (!allowed || n.nodeType !== 3 || !E.norm(n.nodeValue)) return null; const el = n.parentElement;
  if (!el || el.closest('script,style,svg,textarea,#ticker,#ti-ed')) return null;
  const o = E.origOf(n), sc = scopeOf(n); return (allowed[sc] && allowed[sc].has(o)) || (allowed.all && allowed.all.has(o)) ? {n, o, sc: allowed[sc] && allowed[sc].has(o) ? sc : 'all'} : null; };
const direct = el => [...el.childNodes].map(ok).filter(Boolean);
const deep = el => { const out = [], w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT); for (let n; (n = w.nextNode());) { const t = ok(n); if (t) out.push(t); } return out; };
const textEl = t => { for (let e = t, i = 0; e && e !== document.body && i < 4; e = e.parentElement, i++) if (e.nodeType === 1 && direct(e).length) return e; return null; };
const imgOf = t => { if (!t || !t.closest) return null; if (t.matches('img,video')) return t;
  const box = t.closest('.ph, .hp, .g-main, .film, .still, .imgw'); return box ? box.querySelector('img, video') : null; };
const secOf = t => t && t.closest ? t.closest('#main > [data-sec]') : null;

// ---------- the editor's own controls, kept apart from the shop's styles ----------
const css = document.createElement('style');
css.textContent = `body.ti-editing [data-ti-h]{outline:1.5px dashed rgba(37,99,235,.75);outline-offset:3px;cursor:text}
body.ti-editing [data-ti-s]{outline:2px solid #2563eb!important;outline-offset:3px;cursor:text}
body.ti-editing [data-ti-i]{outline:2px dashed #2563eb;outline-offset:-2px;cursor:pointer}
body.ti-editing [data-ti-sec]{box-shadow:inset 0 0 0 2px rgba(37,99,235,.28)}
.ti-editing .ti-off{opacity:.35;filter:grayscale(.6)}body:not(.ti-editing) .ti-off{display:none!important}
body.ti-editing [contenteditable]{caret-color:#2563eb}
body.ti-editing a,body.ti-editing button{cursor:default}`;
document.head.appendChild(css);
const host = document.createElement('div'); host.id = 'ti-ed'; host.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:2147483000';
const root = host.attachShadow({mode: 'open'}); document.body.appendChild(host);
root.innerHTML = `<style>
*{box-sizing:border-box;margin:0;font:13px/1.3 Inter,-apple-system,BlinkMacSystemFont,"Segoe UI",Helvetica,Arial,sans-serif;color:#0f0f0f}
.bar,.sec,.pop{position:fixed;pointer-events:auto;background:#fff;border:1px solid #e3e3e3;border-radius:10px;box-shadow:0 8px 28px rgba(0,0,0,.14)}
.bar{display:flex;align-items:center;gap:2px;padding:4px;flex-wrap:wrap;max-width:calc(100vw - 16px)}
.bar[hidden],.sec[hidden],.pop[hidden]{display:none}
button{height:30px;min-width:30px;padding:0 8px;border:0;border-radius:6px;background:none;cursor:pointer;display:inline-flex;align-items:center;justify-content:center;gap:4px;white-space:nowrap}
button:hover{background:#f2f2f2}button[aria-pressed=true]{background:#0f0f0f;color:#fff}button[aria-pressed=true] svg{stroke:#fff}button:disabled{opacity:.35;cursor:default;background:none}
svg{width:16px;height:16px;fill:none;stroke:#0f0f0f;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}
select{height:30px;border:1px solid #e3e3e3;border-radius:6px;padding:0 6px;background:#fff;cursor:pointer}
.sep{width:1px;height:20px;background:#ebebeb;margin:0 4px}
.tag{font-size:11px;font-weight:600;padding:0 6px;color:#737373;text-transform:uppercase;letter-spacing:.04em}
.dot{width:18px;height:18px;min-width:18px;padding:0;border-radius:50%;box-shadow:inset 0 0 0 1px rgba(0,0,0,.18)}
.dot[aria-pressed=true]{box-shadow:0 0 0 2px #fff,0 0 0 4px #2563eb}
.none{background:linear-gradient(135deg,#fff 45%,#d92c20 45%,#d92c20 55%,#fff 55%)}
.sec{display:flex;align-items:center;gap:2px;padding:3px;flex-wrap:wrap;max-width:calc(100vw - 16px)}
@media (max-width:520px){.sec b{max-width:120px!important}}
.sec b{font-weight:600;padding:0 8px;max-width:220px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.pop{width:min(420px,calc(100vw - 16px));padding:10px;display:flex;flex-direction:column;gap:8px}
.pop p{color:#737373;font-size:12px}
textarea{width:100%;border:1px solid #e3e3e3;border-radius:8px;padding:8px 10px;resize:vertical;min-height:38px;outline:none}textarea:focus{border-color:#0f0f0f}
</style>
<div class="bar" id="bar" hidden></div><div class="pop" id="pop" hidden></div><div class="sec" id="sec" hidden></div>`;
const bar = root.getElementById('bar'), pop = root.getElementById('pop'), secBar = root.getElementById('sec');
const I = {left: '<path d="M4 6h16M4 10h10M4 14h16M4 18h10"/>', center: '<path d="M4 6h16M7 10h10M4 14h16M7 18h10"/>', right: '<path d="M4 6h16M10 10h10M4 14h16M10 18h10"/>',
  up: '<path d="m6 15 6-6 6 6"/>', down: '<path d="m6 9 6 6 6-6"/>', eye: '<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
  off: '<path d="M3 3l18 18M10.6 5.1A10 10 0 0 1 12 5c6.5 0 10 7 10 7a17 17 0 0 1-3.2 4.1M6.6 6.6C3.8 8.4 2 12 2 12s3.5 7 10 7a9.7 9.7 0 0 0 5.4-1.6"/>',
  reset: '<path d="M3 12a9 9 0 1 0 3-6.7L3 8M3 3v5h5"/>', text: '<path d="M4 7V5h16v2M9 19h6M12 5v14"/>'};
const ic = k => `<svg viewBox="0 0 24 24">${I[k]}</svg>`;

// ---------- selected wording: typed in place when it is a single piece of text, otherwise (and in links and buttons) in a small panel ----------
const clearMarks = a => $$(`[${a}]`).forEach(el => el.removeAttribute(a));
const deselect = () => { if (!sel) return; const el = sel.el; el.removeAttribute('data-ti-s');
  E.live(null); if (sel.inline) { el.removeAttribute('contenteditable'); const v = E.norm(el.textContent); if (!v && sel.last) setText(sel.ns[0], sel.last); }
  sel = null; bar.hidden = pop.hidden = true; };
const caretAt = (x, y) => { const r = document.caretRangeFromPoint ? document.caretRangeFromPoint(x, y) : null; if (!r) return; const s = getSelection(); s.removeAllRanges(); s.addRange(r); };
const setText = (t, v) => { const n = t.n; n.nodeValue = n.nodeValue.replace(/\S(?:[\s\S]*\S)?/, v.replace(/\$/g, '$$$$')); E.track(n, t.o); };
const select = (el, x, y) => { if (sel && sel.el === el) return; deselect(); const ns = deep(el); if (!ns.length) return;
  const own = direct(el), only = ns.length === 1 && own.length === 1 && [...el.childNodes].every(c => c === own[0].n || (c.nodeType === 3 && !c.nodeValue.trim())) && !el.closest('a, button, label, summary');
  sel = {el, ns, key: own[0] || ns[0], inline: only, st: JSON.parse(JSON.stringify(E.styleOf((own[0] || ns[0]).o) || {})), last: E.norm(ns[0].n.nodeValue)};
  el.setAttribute('data-ti-s', '');
  if (only) { el.setAttribute('contenteditable', 'plaintext-only'); if (el.contentEditable !== 'plaintext-only') el.setAttribute('contenteditable', 'true'); E.live(own[0].n); el.focus({preventScroll: true}); if (x != null) caretAt(x, y); }
  drawBar(); drawPop(); place(); };
const textInput = () => { if (!sel || !sel.inline) return; const el = sel.el, t = sel.ns[0], v = E.norm(el.textContent);
  const n = [...el.childNodes].find(c => c.nodeType === 3 && c.nodeValue.trim()); if (n && n !== t.n) { t.n = n; E.live(n); } if (n) E.track(n, t.o);
  if (!v) return; sel.last = v; send({tiText: {sc: t.sc, o: t.o, v}}); };
const drawPop = () => { if (!sel || sel.inline) { pop.hidden = true; return; }
  pop.innerHTML = `<p>Edit each part of this text</p>${sel.ns.slice(0, 8).map((t, i) => `<textarea rows="1" data-i="${i}">${esc(E.norm(t.n.nodeValue))}</textarea>`).join('')}`; pop.hidden = false;
  pop.querySelectorAll('textarea').forEach(ta => ta.addEventListener('input', () => { const t = sel.ns[+ta.dataset.i], v = ta.value.replace(/\s*\n\s*/g, ' ').trim(); if (!v) return;
    setText(t, v); send({tiText: {sc: t.sc, o: t.o, v}}); place(); })); };

// ---------- the toolbar: size, alignment, bold, italic, colour, reset; on Phone, size and alignment apply to phones only ----------
const phone = () => device === 'phone';
const cur = k => phone() ? (sel.st.m || {})[k] : sel.st[k];
const drawBar = () => { if (!sel) { bar.hidden = true; return; } const st = sel.st, size = cur('size'), align = cur('align');
  bar.innerHTML = `${phone() ? '<span class="tag">Phone</span>' : ''}<select id="sz" title="Font size"><option value="">Size</option>${SIZES.map(n => `<option value="${n}"${+size === n ? ' selected' : ''}>${n}px</option>`).join('')}</select>
    <span class="sep"></span>${['left', 'center', 'right'].map(a => `<button data-al="${a}" aria-pressed="${align === a}" title="Align ${a === 'center' ? 'centre' : a}">${ic(a)}</button>`).join('')}
    <span class="sep"></span><button data-b aria-pressed="${!!st.bold}" title="Bold"><b style="font-weight:700">B</b></button><button data-it aria-pressed="${!!st.italic}" title="Italic"><i style="font-style:italic;font-family:Georgia,serif">I</i></button>
    <span class="sep"></span>${COLOURS.map(([k, hex, n]) => `<button class="dot" data-c="${k}" aria-pressed="${st.colour === k}" title="${n}" style="background:${hex}"></button>`).join('')}<button class="dot none" data-c="" title="Default colour"></button>
    <span class="sep"></span>${sel.inline ? '' : `<button data-txt title="Edit text">${ic('text')}</button>`}<button data-rs title="Reset to original">${ic('reset')}</button>`;
  bar.hidden = false; };
const setSt = (k, v) => { const st = sel.st; if (phone() && (k === 'size' || k === 'align')) { const m = st.m = st.m || {}; if (v) m[k] = v; else delete m[k]; if (!Object.keys(m).length) delete st.m; }
  else if (v) st[k] = v; else delete st[k];
  send({tiStyle: {sc: sel.key.sc, o: sel.key.o, st: Object.keys(st).length ? st : null}}); drawBar(); place(); };
bar.addEventListener('change', e => { if (e.target.id === 'sz') setSt('size', +e.target.value || null); });
bar.addEventListener('mousedown', e => { if (e.target.tagName !== 'SELECT') e.preventDefault(); }); // keeps the caret in the text
bar.addEventListener('click', e => { const b = e.target.closest('button'); if (!b || !sel) return;
  if (b.dataset.al) setSt('align', cur('align') === b.dataset.al ? null : b.dataset.al);
  else if (b.hasAttribute('data-b')) setSt('bold', sel.st.bold ? null : true);
  else if (b.hasAttribute('data-it')) setSt('italic', sel.st.italic ? null : true);
  else if (b.dataset.c != null) setSt('colour', b.dataset.c || null);
  else if (b.hasAttribute('data-txt')) { pop.hidden = !pop.hidden; place(); }
  else if (b.hasAttribute('data-rs')) { send({tiReset: sel.ns.map(t => ({sc: t.sc, o: t.o}))}); sel.ns.forEach(t => setText(t, t.o)); sel.st = {}; sel.last = sel.ns[0].o; drawBar(); drawPop(); place(); } });

// ---------- sections: move up or down, hide or show, and space above ----------
const label = el => { const h = el.querySelector('h1, h2, h3'); const t = h ? E.norm(h.textContent) : el.dataset.sec; return t.length > 34 ? t.slice(0, 32) + '…' : t; };
const order = () => [...document.getElementById('main').children].filter(el => el.dataset.sec);
const drawSec = el => { const ids = order(), i = ids.indexOf(el), p = (E.layout[E.PAGE] || {}), hid = (p.hidden || []).includes(el.dataset.sec), sp = (p.space || {})[el.dataset.sec] || '';
  secBar.innerHTML = `<b title="Section">${esc(label(el))}</b><button data-op="up" title="Move up"${i <= 0 ? ' disabled' : ''}>${ic('up')}</button><button data-op="down" title="Move down"${i >= ids.length - 1 ? ' disabled' : ''}>${ic('down')}</button>
    <select data-op="space" title="Space above"><option value=""${sp ? '' : ' selected'}>Space above</option><option value="less"${sp === 'less' ? ' selected' : ''}>Less space</option><option value="more"${sp === 'more' ? ' selected' : ''}>More space</option></select>
    <button data-op="${hid ? 'show' : 'hide'}" title="${hid ? 'Show this section' : 'Hide this section'}">${ic(hid ? 'off' : 'eye')}${hid ? 'Hidden' : ''}</button>`;
  secBar.dataset.id = el.dataset.sec; secBar.hidden = false; };
secBar.addEventListener('click', e => { const b = e.target.closest('button[data-op]'); if (!b || b.disabled) return; send({tiSec: {id: secBar.dataset.id, op: b.dataset.op}}); });
secBar.addEventListener('change', e => { if (e.target.dataset.op === 'space') send({tiSec: {id: secBar.dataset.id, op: 'space', v: e.target.value}}); });

// ---------- positions: the toolbar sits above the selection, the section bar at the top of its section ----------
const hdrH = () => { const h = document.getElementById('hdr'); const r = h && h.getBoundingClientRect(); return r && r.bottom > 0 ? r.bottom : 0; };
const place = () => { const vw = innerWidth;
  if (sel && !bar.hidden) { const r = sel.el.getBoundingClientRect(), bh = bar.offsetHeight, bw = bar.offsetWidth, away = r.bottom < (sel.el.closest('#hdr') ? 0 : hdrH()) || r.top > innerHeight;
    bar.style.visibility = pop.style.visibility = away ? 'hidden' : ''; // out of view: the toolbar waits until its text is back on screen
    let top = r.top - bh - 10; if (top < hdrH() + 6) top = r.bottom + 10; bar.style.top = Math.max(6, Math.min(innerHeight - bh - 6, top)) + 'px';
    bar.style.left = Math.max(8, Math.min(vw - bw - 8, r.left)) + 'px';
    if (!pop.hidden) { const bt = bar.getBoundingClientRect(); pop.style.left = bar.style.left; pop.style.top = (bt.top > r.top ? bt.bottom + 6 : Math.min(innerHeight - pop.offsetHeight - 6, r.bottom + 10)) + 'px'; } }
  if (hovSec && !secBar.hidden) { const r = hovSec.getBoundingClientRect(); secBar.style.left = Math.max(8, Math.min(innerWidth - secBar.offsetWidth - 8, r.left + 8)) + 'px'; secBar.style.top = Math.max(hdrH() + 8, Math.min(r.bottom - secBar.offsetHeight - 8, r.top + 8)) + 'px'; } };
addEventListener('scroll', () => requestAnimationFrame(place), {passive: true}); addEventListener('resize', place);

// ---------- pointer: hover marks what a click would select; clicks select instead of following links ----------
const on = () => mode === 'edit' && allowed;
const inUi = e => e.composedPath().includes(host);
document.addEventListener('pointermove', e => { if (!on() || inUi(e)) return; const t = e.target;
  const tx = textEl(t), im = tx ? null : imgOf(t), h = tx || im;
  if (h !== hov) { clearMarks('data-ti-h'); clearMarks('data-ti-i'); hov = h; if (tx && tx !== (sel && sel.el)) tx.setAttribute('data-ti-h', ''); if (im) (im.closest('.ph, .hp, .film, .still') || im).setAttribute('data-ti-i', ''); }
  const s = secOf(t); if (s !== hovSec) { clearMarks('data-ti-sec'); hovSec = s; if (s) { s.setAttribute('data-ti-sec', ''); drawSec(s); } else secBar.hidden = true; place(); } }, {passive: true});
const block = e => { if (!on() || inUi(e)) return; e.preventDefault(); e.stopPropagation(); e.stopImmediatePropagation();
  if (sel && sel.inline && sel.el.contains(e.target)) return;
  if (e.type !== 'click') return; const t = e.target, tx = textEl(t);
  if (tx) return select(tx, e.clientX, e.clientY);
  const im = imgOf(t); deselect();
  if (im) { const hp = t.closest('.hero-ph .hp'), fm = t.closest('#films > .film, #films > .still');
    const src = im.tagName === 'VIDEO' ? (im.getAttribute('poster') || im.getAttribute('src')) : im.getAttribute('src');
    const m = String(src || '').match(/[?&]p=([^&]+)/), path = m ? decodeURIComponent(m[1]) : String(src || '').replace(/^\//, '').replace(/[?#].*$/, '');
    send({tiImg: hp ? {hero: [...hp.parentElement.children].indexOf(hp)} : fm ? {comm: [...fm.parentElement.children].indexOf(fm)} : {path}}); } };
['click', 'submit', 'dblclick', 'auxclick'].forEach(t => document.addEventListener(t, block, true));
document.addEventListener('mousedown', e => { if (!on() || inUi(e)) return; if (!(sel && sel.inline && sel.el.contains(e.target)) && textEl(e.target)) e.preventDefault(); }, true);
document.addEventListener('input', e => { if (sel && sel.inline && sel.el.contains(e.target)) textInput(); }, true);
document.addEventListener('keydown', e => { if (!on()) return; if (e.key === 'Escape') { deselect(); return; }
  if (e.key === 'Enter' && sel && sel.inline && !inUi(e)) { e.preventDefault(); sel.el.blur(); deselect(); } }, true);

// ---------- messages from the panel ----------
const setMode = m => { mode = m; document.body.classList.toggle('ti-editing', m === 'edit'); if (m !== 'edit') { deselect(); clearMarks('data-ti-h'); clearMarks('data-ti-i'); clearMarks('data-ti-sec'); secBar.hidden = true; hov = hovSec = null; } };
addEventListener('message', e => { if (e.origin !== E.admin || !e.data || typeof e.data !== 'object') return; const d = e.data;
  if (d.tiMode) setMode(d.tiMode);
  if (d.tiDevice) { device = d.tiDevice; if (sel) drawBar(); place(); }
  if (d.tiDeselect) deselect();
  if (d.tiLayout && hovSec) { drawSec(hovSec); requestAnimationFrame(place); }
  if (d.tiCopy && sel) requestAnimationFrame(place); });
setMode('edit');
fetch('/copy.json', {cache: 'no-store'}).then(r => r.json()).then(m => { allowed = {};
  for (const g of m.pages) if (g.id === E.PAGE || g.id === 'all') allowed[g.id] = new Set(g.items);
  send({tiReady: {page: E.PAGE, path: location.pathname + location.search, sections: E.sections().map(el => ({id: el.dataset.sec, label: label(el)}))}}); })
  .catch(() => send({tiReady: {page: E.PAGE, path: location.pathname + location.search, sections: [], error: true}}));
})();
