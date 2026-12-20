/* Shared by the browser and by tools/prepare-images.mjs: query variants, candidate normalising, relevance scoring. */
const STOP = new Set('the and for with from near into over under about this that are was were india indian'.split(' '));
export const toks = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9\s]/g, ' ').split(/\s+/).filter((w) => w.length > 2 && !STOP.has(w));
const NOUN = { rain: 'monsoon rain street', office: 'office desk', campus: 'college campus', home: 'living room home', street: 'city street', market: 'market stall', travel: 'railway platform', night: 'city at night', garden: 'garden path', library: 'library shelves' };
export function variants(c) {
  const q = String(c.imageQuery || c.title || '').trim(), t = toks(q), out = [q];
  if (t.length > 3) out.push(t.slice(0, 3).join(' '));
  if (t.length > 2) out.push(t.slice(-2).join(' '));
  if (c.scene && NOUN[c.scene]) out.push(NOUN[c.scene]);
  return [...new Set(out.filter(Boolean))];
}
const BAD = /\b(logo|icon|diagram|map|chart|poster|screenshot|selfie|cartoon|clipart|vector|drawing|illustration|svg|stamp|coin|flag|crest|cover|album|painting|sketch)\b/i;
const FACE = /\b(portrait|close-?up|face|bride|groom|model|nude|baby|child|boy|girl|man|woman)\b/i;
const LIC = { cc0: 6, pdm: 6, by: 4, 'by-sa': 3 };
export function score(query, c) {
  const qt = toks(query), words = toks([c.title, ...(c.tags || [])].join(' ')), has = (w) => words.some((x) => x === w || (w.length > 4 && x.startsWith(w.slice(0, 5))));
  let s = (qt.filter(has).length / Math.max(1, qt.length)) * 60;
  const ar = c.w && c.h ? c.w / c.h : 0;
  if (ar >= 1.3 && ar <= 2.3) s += 20; else if (ar >= 1.1) s += 6; else if (ar) s -= 15;
  if (c.w >= 1000) s += 8; else if (c.w && c.w < 640) s -= 20;
  const text = c.title + ' ' + (c.tags || []).join(' ');
  if (BAD.test(text)) s -= 40;
  if (FACE.test(c.title)) s -= 14;
  return s + (LIC[c.lic] || 0);
}
export const MIN_SCORE = 38;
export const OV = (q) => 'https://api.openverse.org/v1/images/?page_size=20&mature=false&license_type=commercial&category=photograph&aspect_ratio=wide&q=' + encodeURIComponent(q);
export const CM = (q) => 'https://commons.wikimedia.org/w/api.php?action=query&format=json&origin=*&generator=search&gsrnamespace=6&gsrlimit=24&prop=imageinfo&iiprop=url|size|mime|extmetadata&iiurlwidth=960&gsrsearch=' + encodeURIComponent(q + ' filetype:bitmap');
const plain = (h) => String(h || '').replace(/<[^>]*>/g, ' ').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#039;|&#39;/g, "'").replace(/\s+/g, ' ').trim();
/* NB: never use Openverse's /thumb/ links: they are served with Cross-Origin-Resource-Policy: same-origin and the browser blocks them.
   The original file URL (hosted by the source site) is hotlinkable in most cases; the app checks that each one really loads. */
export function fromOpenverse(d) {
  return (d.results || []).filter((r) => r.url && /^https:/.test(r.url) && /jpe?g|png|webp/i.test(r.filetype || r.url)).map((r) => ({
    src: r.url, tw: r.width, th: r.height, title: r.title || '', tags: (r.tags || []).map((t) => t.name), w: r.width, h: r.height, lic: String(r.license || '').toLowerCase(),
    credit: `${r.title || 'Photo'}${r.creator ? ' by ' + r.creator : ''} · ${String(r.license || 'cc').toUpperCase()} ${r.license_version || ''}`.replace(/\s+·/, ' ·').trim() + ' · Openverse', link: r.foreign_landing_url || '',
  }));
}
export function fromCommons(d) {
  return Object.values(d.query?.pages || {}).map((p) => {
    const i = p.imageinfo?.[0]; if (!i?.thumburl || !/jpe?g/i.test(i.mime || '')) return null;
    const m = i.extmetadata || {}, ln = plain(m.LicenseShortName?.value).toLowerCase();
    const lic = /cc0/.test(ln) ? 'cc0' : /public domain|pd/.test(ln) ? 'pdm' : /cc by-sa/.test(ln) ? 'by-sa' : /cc by/.test(ln) ? 'by' : '';
    if (!lic || /nc|nd/.test(ln.replace('cc by-sa', ''))) return null;
    return { src: i.thumburl, tw: i.thumbwidth, th: i.thumbheight, title: plain(m.ObjectName?.value) || p.title.replace(/^File:|\.\w+$/g, ''), tags: [plain(m.ImageDescription?.value), plain(m.Categories?.value).replace(/\|/g, ' ')], w: i.width, h: i.height, lic,
      credit: `${plain(m.ObjectName?.value) || 'Photo'}${m.Artist ? ' by ' + plain(m.Artist.value).slice(0, 40) : ''} · ${plain(m.LicenseShortName?.value)} · Wikimedia Commons`, link: i.descriptionurl || '' };
  }).filter(Boolean);
}
export function best(query, cands, used = new Set()) {
  return ranked(query, cands, used)[0] || null;
}
export function ranked(query, cands, used = new Set()) {
  return cands.filter((c) => !used.has(c.src)).map((c) => ({ c, s: score(query, c) })).sort((a, b) => b.s - a.s);
}
/* merge several [query, candidates] lists: one entry per image, scored against the query that likes it best, best first */
export function merged(lists, floor = -Infinity, used = new Set()) {
  const by = new Map();
  for (const [q, cands] of lists) for (const x of ranked(q, cands, used)) { const o = by.get(x.c.src); if (!o || x.s > o.s) by.set(x.c.src, { ...x, q }); }
  return [...by.values()].filter((x) => x.s >= floor).sort((a, b) => b.s - a.s);
}
