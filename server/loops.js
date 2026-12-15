// Sends TIARAE's emails through Loops.
// Automatic and customer emails are Loops transactional emails that this file creates and keeps in step with the
// drafts in the admin panel. Mailing list emails are sent as Loops campaigns.
const L = require('./lib');
const {DRAFTS, fields, camel} = require('./drafts');

// wording updated since a draft was saved; applied to saved drafts that still use the old line
const REWORD = [['{delivery time} It won’t be long now!', 'Your order will be with you in {delivery time}!'], ['ready and waiting for your appointment. {delivery time}', 'ready and waiting for your appointment. It will be with them in {delivery time}.'], ['{delivery time} We’ll let you know as soon as it’s on its way.', 'Your replacement will be with you in {delivery time}.']];
const getDrafts = async () => { const s = await L.getSettings(); if (!(Array.isArray(s.drafts) && s.drafts.length)) return DRAFTS;
  return s.drafts.map(d => REWORD.reduce((x, [a, b]) => x.body.includes(a) ? {...x, body: x.body.replace(a, b)} : x, d)); };
const state = async () => Object.assign({ids: {}, synced: {}, syntax: ''}, (await L.getSettings()).loopsState);
const saveState = st => L.setSetting('loopsState', st);
const sender = async () => ({fromName: 'TIARAEHAIR', fromEmail: 'tiaraehairco'});

// ---------- LMX: the format Loops stores email content in ----------
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
// Two ways Loops may write a data variable. The first that Loops recognises is remembered.
const SYNTAX = {data: n => `{data.${n}}`, dv: n => `{DATA_VARIABLE:${n}}`, plain: n => `{${n}}`};
// stray brackets are dropped first, so Loops only ever sees the details it is given
const tidy = t => String(t).replace(/\{(?![a-z][a-z ]*\})/gi, '').replace(/(?<!\{[a-z][a-z ]*)\}/gi, '');
const fill = (text, fn) => tidy(text).replace(/\{([a-z][a-z ]*)\}/gi, (m, f) => fn(f.toLowerCase().replace(/\s+/g, ' ').trim()));
// layout: the TIARAE banner across the top, then paragraphs split on blank lines, as in the admin panel preview.
// Single line breaks stay line breaks inside a paragraph (for example the sign-off).
const LAYOUT = 3; // raise when the layout changes, so every Loops email is republished
const lmx = (body, fn, basic, banner) => { const ps = String(body).replace(/\r/g, '').split(/\n\s*\n/).map(p => p.split('\n').map(t => t.trim()).filter(Boolean)).filter(p => p.length);
  if (basic) return ps.map(p => `<Paragraph>${p.map(t => fill(esc(t), fn)).join('<Br />')}</Paragraph>`).join('\n<Paragraph><Br /></Paragraph>\n');
  return `<Style bodyColor="#ffffff" backgroundColor="#F4F1EC" bodyXPadding="0" bodyYPadding="0" textBaseColor="#3A2E26" textBaseFontSize="15" textBaseLineHeight="165" textLinkColor="#584738" />
${banner ? `<Image src="${banner}" alt="TIARAE" width="600" align="center" />\n` : ''}` + ps.map((p, i) => `<Paragraph paddingLeft="32" paddingRight="32" paddingTop="${i ? 0 : 28}" paddingBottom="${i === ps.length - 1 ? 36 : 14}">${p.map(t => fill(esc(t), fn)).join('<Br />')}</Paragraph>`).join('\n'); };
const hash = d => L.crypto.createHash('sha256').update(JSON.stringify([LAYOUT, d.subject, d.preview, d.body])).digest('hex').slice(0, 16);

// Loops only shows images stored on its own CDN, so the banner is uploaded there once and its address remembered.
// If the upload fails, emails go out without the banner rather than not at all.
const BANNER_V = 1; // raise when assets/email/banner.png changes
const banner = async () => { const st = await state(); if (st.banner && st.banner.v === BANNER_V) return st.banner.url;
  try { const r = await fetch(`${L.site()}/assets/email/banner.png`); if (!r.ok) throw new Error('banner ' + r.status);
    const file = Buffer.from(await r.arrayBuffer());
    const up = await L.loopsApi('/uploads', 'POST', {contentType: 'image/png', contentLength: file.length});
    const put = await fetch(up.presignedUrl, {method: 'PUT', headers: {'Content-Type': 'image/png'}, body: file}); // the length is sent automatically
    if (!put.ok) throw new Error('upload ' + put.status);
    const done = await L.loopsApi(`/uploads/${up.emailAssetId}/complete`, 'POST');
    const st2 = await state(); st2.banner = {v: BANNER_V, url: done.finalUrl}; await saveState(st2); return done.finalUrl;
  } catch (e) { console.error('Banner upload', e.message); return ''; } };

// ---------- transactional emails (automatic and to one customer) ----------
const writeTx = async (txId, d, syntax) => {
  const dr = await L.loopsApi(`/transactional-emails/${txId}/draft`, 'POST');
  const v = SYNTAX[syntax];
  // if Loops ever refuses the banner layout, the email is saved with plain paragraphs so it still sends
  const from = await sender(), img = await banner(), put = basic => L.loopsApi(`/email-messages/${dr.draftEmailMessageId}`, 'POST', {expectedRevisionId: dr.draftEmailMessageContentRevisionId, ...from,
    subject: fill(d.subject, f => v(camel(f))), previewText: d.preview || '', emailFormat: 'styled', lmx: lmx(d.body, f => v(camel(f)), basic, img),
    dataVariablesFallbacks: fields(d.subject + d.body).includes('first name') ? {firstName: 'there'} : {}});
  await put(false).catch(() => put(true));
  await L.loopsApi(`/transactional-emails/${txId}/publish`, 'POST');
  return (await L.loopsApi(`/transactional-emails/${txId}`)).dataVariables || [];
};
// creates the Loops email the first time, and republishes it whenever the draft has changed
const syncTx = async d => {
  await banner(); // before reading the state, so saving it below keeps the banner address
  const st = await state(); if (st.synced[d.id] === hash(d) && st.ids[d.id]) return st.ids[d.id];
  let id = st.ids[d.id];
  if (!id) { id = (await L.loopsApi('/transactional-emails', 'POST', {name: `TIARAE: ${d.name}`})).id; st.ids[d.id] = id; await saveState(st); }
  const want = fields(d.subject + d.body).map(camel);
  let err;
  for (const syntax of [...new Set([st.syntax, 'data', 'dv', 'plain'].filter(x => SYNTAX[x]))]) {
    const got = await writeTx(id, d, syntax).catch(e => { err = e; return null; });
    if (got && want.every(n => got.includes(n))) { if (want.length) st.syntax = syntax; st.synced[d.id] = hash(d); await saveState(st); return id; }
  }
  if (err) throw err;
  throw L.fail(502, 'Loops did not recognise the details in brackets. Please contact the website manager.');
};
const log = async entry => { const s = await L.getSettings(); const list = [{at: new Date().toISOString(), ...entry}, ...(s.emailLog || [])].slice(0, 300); await L.setSetting('emailLog', list); };

// sends one email to one person. vars are keyed by the words in brackets, such as {'first name': 'Ada'}.
const sendTx = async (draftId, email, vars, by = 'website') => {
  const d = (await getDrafts()).find(x => x.id === draftId); if (!d) throw L.fail(404, 'That email draft no longer exists.');
  vars = {'shop link': L.site(), ...vars};
  const need = fields(d.subject + d.body), dataVariables = {};
  for (const f of need) { const v = String(vars[f] == null ? '' : vars[f]).trim();
    if (v) dataVariables[camel(f)] = v; else if (f !== 'first name') throw L.fail(400, `Please fill in {${f}} before sending.`); }
  const transactionalId = await syncTx(d);
  await L.loopsApi('/transactional', 'POST', {transactionalId, email, dataVariables});
  await log({draft: d.id, name: d.name, to: email, subject: fill(d.subject, f => vars[f] || ''), by});
  return true;
};
// the website's own emails never stop an order or sign-up from going through
const mail = async (draftId, email, vars) => {
  if (!(await L.keys()).loopsKey) { console.warn(`Email not sent: Loops is not connected (${draftId}).`); return false; }
  try { return await sendTx(draftId, email, vars); } catch (e) { console.error('Email not sent', draftId, e.message);
    // kept in the Sent list with the reason, so a failure can be seen and fixed
    const d = (await getDrafts().catch(() => [])).find(x => x.id === draftId) || {};
    await log({draft: draftId, name: d.name || draftId, to: email, subject: d.subject ? fill(d.subject, f => vars[f] || '') : '', by: 'website', status: 'Not sent', error: String(e.message).slice(0, 500)}).catch(() => {});
    return false; }
};

// ---------- campaigns (to the mailing list) ----------
const campaign = async (draft, vars, {test, list, when}) => {
  const need = fields(draft.subject + draft.body).filter(f => f !== 'first name');
  for (const f of need) if (!String(vars[f] || '').trim()) throw L.fail(400, `Please fill in {${f}} before sending.`);
  const put = f => f === 'first name' ? '{contact.firstName}' : esc(vars[f]);
  const c = await L.loopsApi('/campaigns', 'POST', {name: `${fill(draft.subject, f => f === 'first name' ? '' : vars[f])} (${new Date().toISOString().slice(0, 10)})`, ...(list ? {mailingListId: list} : {})});
  await L.loopsApi(`/email-messages/${c.emailMessageId}`, 'POST', {expectedRevisionId: c.emailMessageContentRevisionId, ...await sender(),
    subject: fill(draft.subject, f => f === 'first name' ? '{contact.firstName}' : vars[f]), previewText: fill(draft.preview || '', f => vars[f] || ''),
    emailFormat: 'styled', lmx: lmx(draft.body, put, false, await banner()), contactPropertiesFallbacks: {firstName: 'there'}});
  if (test) { await L.loopsApi(`/email-messages/${c.emailMessageId}/preview`, 'POST', {emails: [test], contactProperties: {firstName: 'there'}});
    return {test: true, url: c.url}; }
  const u = await L.loopsApi(`/campaigns/${c.id}`, 'POST', {scheduling: when ? {method: 'schedule', timestamp: when} : {method: 'now'}});
  await log({draft: draft.id, name: draft.name, to: 'Mailing list', subject: fill(draft.subject, f => vars[f] || ''), by: 'admin', status: u.status, url: c.url});
  return {status: u.status, url: c.url};
};

module.exports = {getDrafts, hash, lmx, syncTx, sendTx, mail, campaign, state, DRAFTS};
