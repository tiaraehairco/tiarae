// The home page's banner photos and community section, both set in the admin panel's Media tab.
// New uploads are stored in the images table under media/, one new file per upload, and a file that
// no longer appears on the page is deleted the next time either section is saved.
const L = require('./lib');

const HERO = {n: 3, slots: [1, 2, 3].map((n, i) => ({src: `assets/g/hero-${n}.jpg`, y: [40, 45, 50][i]}))};
const film = (f, caption, product, shade, length) => ({kind: 'video', src: `assets/film/${f}.mp4`, poster: `assets/film/${f}.jpg`, caption, product, shade, length});
const COMMUNITY = [film('amara', 'Boho knotless', 'amara', '30/33', '24″'),
  {kind: 'photo', src: 'assets/g/amara-cam.jpg', caption: 'Half-up with curly ends', product: 'amara', shade: 'Black', length: '24″'},
  film('moriah', 'Cornrow updo with curls', 'moriah', '1B', '26″'), film('floor', 'Floor-length knotless', 'noa', '4', '28″'), film('noa', 'Waist-length knotless', 'noa', '4', '28″')];
const DEFAULT = {hero: HERO, community: COMMUNITY};

const MEDIA = /^media\/[a-z0-9]{8,24}(-poster)?\.(jpg|mp4)$/;
// the files the site was built with, which stay usable as they are
const ORIGINAL = new Set([...HERO.slots.map(s => s.src), ...COMMUNITY.flatMap(t => [t.src, t.poster].filter(Boolean))]);
const photo = p => (MEDIA.test(p) || ORIGINAL.has(p)) && p.endsWith('.jpg');
const video = p => (MEDIA.test(p) || ORIGINAL.has(p)) && p.endsWith('.mp4');
const MAX_TILES = 24;

const tidy = v => {
  const h = v && v.hero || {}, n = [1, 2, 3].includes(+h.n) ? +h.n : 3;
  const slots = [0, 1, 2].map(i => { const s = (h.slots || [])[i] || {}, d = HERO.slots[i];
    return {src: photo(s.src) ? s.src : d.src, y: Number.isFinite(+s.y) ? Math.min(100, Math.max(0, Math.round(+s.y))) : d.y}; });
  const list = Array.isArray(v && v.community) ? v.community : [];
  if (list.length > MAX_TILES) throw L.fail(400, `Please keep the community section to ${MAX_TILES} photos and videos.`);
  const community = list.map(t => { const kind = t.kind === 'video' ? 'video' : 'photo', c = L.CATALOGUE[t.product];
    if (kind === 'video' ? !(video(t.src) && photo(t.poster)) : !photo(t.src)) throw L.fail(400, 'One of the files is missing. Please choose it again.');
    const caption = L.clean(t.caption, 60); if (!caption) throw L.fail(400, 'Please add a caption to each photo and video.');
    const o = {kind, src: t.src, ...(kind === 'video' ? {poster: t.poster} : {}), caption, product: c ? t.product : ''};
    if (c) { o.shade = c.shades.includes(t.shade) ? t.shade : c.shades[0]; o.length = c.lens.includes(t.length) ? t.length : c.lens[0]; }
    return o; });
  return {hero: {n, slots}, community}; };

const read = s => { try { return s.home ? tidy(s.home) : DEFAULT; } catch (e) { return DEFAULT; } };
const get = async () => read(await L.getSettings());
const save = async v => { const home = tidy(v);
  const used = [...home.hero.slots.map(s => s.src), ...home.community.flatMap(t => [t.src, t.poster].filter(Boolean))].filter(p => MEDIA.test(p));
  const have = new Set((await L.sql()`select path from images where path = any(${used})`).map(r => r.path));
  if (used.some(p => !have.has(p))) throw L.fail(400, 'One of the files did not finish uploading. Please choose it again.');
  await L.setSetting('home', home);
  // files from earlier uploads that are no longer used; an hour's grace keeps an upload that is still in progress
  await L.sql()`delete from images where path like 'media/%' and not (path = any(${used})) and updated_at < now() - interval '1 hour'`;
  return home; };

module.exports = {DEFAULT, MEDIA, read, get, save};
