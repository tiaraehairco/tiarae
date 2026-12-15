// Website photos and videos the admin panel can change.
// - Shade photos follow the product catalogue and can only be replaced, at the same size and file type as
//   the original, so a new product or shade appears here once it is in the catalogue.
// - The home page's banner and community section take new uploads, stored under media/ (see server/home.js).
// A video is uploaded in parts, so it is not held back by the size limit on one request.
const L = require('./lib');
const H = require('./home');

const slug = s => String(s).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const LIST = Object.entries(L.CATALOGUE).flatMap(([k, c]) => c.shades.map(s => ({path: `assets/p/${k}-${slug(s)}.jpg`, group: c.name, name: s, kind: 'photo'})));
const FIXED = new Set(LIST.map(x => x.path));
// the files the home page was built with, which earlier versions of the panel could also replace
const ORIGINAL = new Set([...H.DEFAULT.hero.slots.map(s => s.src), ...H.DEFAULT.community.flatMap(t => [t.src, t.poster].filter(Boolean))]);
const known = p => FIXED.has(p) || ORIGINAL.has(p) || H.MEDIA.test(p);
const MIME = p => p.endsWith('.png') ? 'image/png' : p.endsWith('.mp4') ? 'video/mp4' : 'image/jpeg';
const PHOTO_MAX = 3e6, VIDEO_MAX = 40e6, PART_MAX = 4e6;
const looksRight = (mime, b) => mime === 'image/png' ? b.slice(0, 4).toString('hex') === '89504e47'
  : mime === 'video/mp4' ? b.slice(4, 8).toString() === 'ftyp' : b.slice(0, 3).toString('hex') === 'ffd8ff';

// path -> version, for the shop to swap in replaced files (the images table is created by db/schema.sql)
const versions = async () => { const rows = await L.sql()`select path, (extract(epoch from updated_at) * 1000)::bigint as v from images where path not like 'media/%'`;
  return Object.fromEntries(rows.map(r => [r.path, String(r.v)])); };

// replaces a shade photo
const save = async (path, data) => {
  if (!FIXED.has(path)) throw L.fail(400, 'That file cannot be replaced.');
  const mime = MIME(path);
  if (!looksRight(mime, data)) throw L.fail(400, 'Please choose a photo.');
  if (data.length > PHOTO_MAX) throw L.fail(400, 'That photo is too large.');
  await L.sql()`insert into images (path, mime, data) values (${path}, ${mime}, ${data}) on conflict (path) do update set data = excluded.data, mime = excluded.mime, updated_at = now()`;
  return versions(); };
const restore = async paths => { await L.sql()`delete from images where path = any(${paths.filter(p => FIXED.has(p))})`; return versions(); };

// one part of a new home page photo or video: `at` is where the part starts and `total` the whole file's size
const part = async (path, at, total, data) => {
  if (!H.MEDIA.test(path)) throw L.fail(400, 'That file cannot be saved.');
  const mime = MIME(path), max = mime === 'video/mp4' ? VIDEO_MAX : PHOTO_MAX;
  if (!(total > 0) || total > max) throw L.fail(400, mime === 'video/mp4' ? 'That video is too large. Please keep it under 40 MB.' : 'That photo is too large.');
  if (!data.length || data.length > PART_MAX || at + data.length > total) throw L.fail(400, 'That upload did not arrive in full. Please try again.');
  if (at === 0) {
    if (!looksRight(mime, data)) throw L.fail(400, mime === 'video/mp4' ? 'Please choose an MP4 or MOV video.' : 'Please choose a photo.');
    await L.sql()`insert into images (path, mime, data) values (${path}, ${mime}, ${data}) on conflict (path) do update set data = excluded.data, mime = excluded.mime, updated_at = now()`;
  } else {
    const [r] = await L.sql()`update images set data = data || ${data}, updated_at = now() where path = ${path} and length(data) = ${at} returning path`;
    // a part sent twice, because the first reply was lost, is already in place
    if (!r) { const [h] = await L.sql()`select length(data)::int as n from images where path = ${path}`;
      if (!h || h.n !== at + data.length) throw L.fail(409, 'That upload did not arrive in full. Please try again.'); }
  }
  return {path, done: at + data.length === total}; };

// files are served in parts when the browser asks, which Safari needs for video; each reply stays under the hosting limit
const CHUNK = 3 * 1024 * 1024;
const serve = async (req, res) => { const p = L.clean(req.query.p, 120);
  if (!known(p)) throw L.fail(404, 'Not found.');
  const [r] = await L.sql()`select mime, length(data)::int as n from images where path = ${p}`;
  if (!r) { if (H.MEDIA.test(p)) throw L.fail(404, 'Not found.'); res.statusCode = 302; res.setHeader('Location', '/' + p); res.end(); return null; }
  const n = r.n, m = /bytes=(\d*)-(\d*)/.exec(req.headers.range || '');
  res.setHeader('Content-Type', r.mime); res.setHeader('Cache-Control', 'public, max-age=31536000, s-maxage=31536000, immutable'); res.setHeader('Accept-Ranges', 'bytes');
  if (!m && n <= CHUNK) { const [d] = await L.sql()`select data from images where path = ${p}`; res.statusCode = 200; res.end(d.data); return null; }
  let a = m && m[1] ? +m[1] : m && m[2] ? Math.max(0, n - +m[2]) : 0, b = m && m[1] && m[2] ? Math.min(+m[2], n - 1) : n - 1;
  if (a >= n || b < a) { res.statusCode = 416; res.setHeader('Content-Range', `bytes */${n}`); res.end(); return null; }
  b = Math.min(b, a + CHUNK - 1);
  const [d] = await L.sql()`select substring(data from ${a + 1} for ${b - a + 1}) as data from images where path = ${p}`;
  res.statusCode = 206; res.setHeader('Content-Range', `bytes ${a}-${b}/${n}`); res.end(d.data); return null; };

module.exports = {LIST, versions, save, restore, part, serve};
