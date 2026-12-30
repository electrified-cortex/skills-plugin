#!/usr/bin/env node
'use strict';
// badge-png.js : the badge as a picture, PNG or SVG, in plain Node. No browser, no packages, no network.
//   png(b) -> Buffer, 960 x 1200; b = what score.js returns.   Every shape is a polygon, filled four times finer than the picture and then averaged.
//   png(b, { landscape: true }) -> 1740 x 900.   png(b, { dark: true }) -> the dark option; light is the normal one.
//   svg(b, { landscape: true }) -> text of an SVG that follows the reader's light or dark theme (prefers-color-scheme); outlines, no font needed.
//   The SVG carries its numbers in <metadata>, so every other form can be drawn from it:   badge-png.js <badge.svg> <out.png> [--portrait] [--dark]
//   save(base, b) lays the one picture beside a report: <base>.badge.svg (landscape, both themes).   clear(base) takes it away, and the five further forms an older version laid there.
const zlib = require('zlib'), path = require('path'), fs = require('fs'), { LETTERS, COLOURS } = require('./score.js'), OUT = 3, FINE = 4, K = OUT * FINE, INK = '#15201D';
// Light and dark: ground, ink, the dial's track, the small dial's track. In dark an agreement colour that comes in light is swapped for its dark one; any other colour is used as it comes.
const LIGHT = { ground: '#FFFFFF', ink: INK, track: '#E4E7E1', small: '#D5D9D2' }, DARK = { ground: '#000000', ink: '#ECEFE9', track: '#333F3B', small: '#3F4B47', swap: { '#B4381C': '#E8554E', '#E09A1A': '#F6C24E', '#0F6E5A': '#45CFAB', '#5B635F': '#84909A' } };
const opts = o => o === true ? { landscape: true } : o || {};
let G = null; const font = () => G || (G = JSON.parse(fs.readFileSync(path.join(__dirname, 'glyphs.json'), 'utf8')));
const arc = (cx, cy, r, w, from, to) => { const n = Math.max(2, Math.ceil(Math.abs(to - from) / 1.5)), P = (R, a) => [cx + R * Math.cos(a * Math.PI / 180), cy + R * Math.sin(a * Math.PI / 180)], A = Array.from({ length: n + 1 }, (_, i) => from + (to - from) * i / n); return [[...A.map(a => P(r + w / 2, a)), ...A.reverse().map(a => P(r - w / 2, a))]]; };
// A contour of a TrueType letter: points on the line and control points between them.
function flat(c, fx, fy) { const n = c.length, mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, 1], pts = []; for (let i = 0; i < n; i++) { const p = c[i], q = c[(i + 1) % n]; pts.push(p); if (!p[2] && !q[2]) pts.push(mid(p, q)); } while (!pts[0][2]) pts.push(pts.shift()); const out = []; for (let i = 0; i < pts.length; i++) { const p = pts[i]; if (p[2]) { out.push(p); continue; } const a = pts[i - 1], b = pts[(i + 1) % pts.length]; for (let k = 1; k < 8; k++) { const t = k / 8, u = 1 - t; out.push([u * u * a[0] + 2 * u * t * p[0] + t * t * b[0], u * u * a[1] + 2 * u * t * p[1] + t * t * b[1]]); } } return out.map(p => [fx(p[0]), fy(p[1])]); }
function text(s, x, y, size, middle) { const f = font(), z = size / f.em, wide = [...s].reduce((a, ch) => { if (!f.glyphs[ch]) throw new Error('no outline for "' + ch + '"'); return a + f.glyphs[ch].w * z; }, 0); let at = middle ? x - wide / 2 : x; const base = y + 0.35 * size, out = []; for (const ch of s) { const g = f.glyphs[ch], X = at; out.push(...g.c.map(c => flat(c, v => X + v * z, v => base - v * z))); at += g.w * z; } out.right = middle ? x + wide / 2 : x + wide; return out; }
// The big letter is placed by eye, not by its type box: a sideways shift per letter, in badge units. Both templates carry the same number (.big-C).
const BIG = { C: -8 };
function shapes(b, o) {
  const { landscape: wide, dark } = opts(o), C = dark ? DARK : LIGHT, hex = dark && DARK.swap[String(b.hex).toUpperCase()] || b.hex;
  const X = wide ? 260 : 0, Y = wide ? -184 : 0;
  const end = 135 + 270 * b.fill / 100, small = 372 + Y, dial = b.width || 0, t = [text(b.letter, 160 + (BIG[b.letter] || 0), 150, 150, true), text(b.letter, 76 + X, 296 + Y, 28, true), text(b.quality, 104 + X, 296 + Y, 22), text(b.agreement, 104 + X, 334 + Y, 22), text(b.fill + '% complete', 104 + X, small, 22)];
  return [[C.track, arc(160, 150, 110, 40, 135, 405)], ...(b.fill && dial ? [[hex, arc(160, 150, 110, dial, 135, end)]] : []), ...t.map(p => [C.ink, p]), [hex, arc(76 + X, 334 + Y, 5.5, 11, 0, 360)], [C.small, arc(76 + X, small, 11, 6, 135, 405)], ...(b.fill ? [[C.ink, arc(76 + X, small, 11, 6, 135, end)]] : [])];
}
function png(b, o) {
  const { landscape: wide, dark } = opts(o), W = wide ? 580 : 320, H = wide ? 300 : 400;
  const w = W * K, h = H * K, px = new Uint8Array(w * h), colours = [(dark ? DARK : LIGHT).ground];
  for (const [colour, polys] of shapes(b, o)) {
    const ci = colours.includes(colour) ? colours.indexOf(colour) : colours.push(colour) - 1, rows = new Map();
    for (const p of polys) for (let i = 0; i < p.length; i++) { let [x0, y0] = p[i], [x1, y1] = p[(i + 1) % p.length], d = 1; x0 *= K; x1 *= K; y0 *= K; y1 *= K; if (y0 === y1) continue; if (y0 > y1) { [x0, y0, x1, y1] = [x1, y1, x0, y0]; d = -1; } for (let y = Math.max(0, Math.ceil(y0 - 0.5)); y + 0.5 < y1 && y < h; y++) { if (!rows.has(y)) rows.set(y, []); rows.get(y).push([x0 + (y + 0.5 - y0) * (x1 - x0) / (y1 - y0), d]); } }
    for (const [y, hits] of rows) { hits.sort((a, b2) => a[0] - b2[0]); let wind = 0; for (let i = 0; i < hits.length - 1; i++) { wind += hits[i][1]; if (wind) px.fill(ci, y * w + Math.max(0, Math.ceil(hits[i][0] - 0.5)), y * w + Math.min(w, Math.max(0, Math.ceil(hits[i + 1][0] - 0.5)))); } }
  }
  const rgb = colours.map(c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16))), ow = W * OUT, oh = H * OUT, raw = Buffer.alloc(oh * (1 + 3 * ow)), F2 = FINE * FINE;
  for (let y = 0; y < oh; y++) for (let x = 0; x < ow; x++) {
    const o = y * (1 + 3 * ow) + 1 + 3 * x, at = y * FINE * w + x * FINE, one = px[at]; let same = true;      // most points lie in one colour: no mean needed
    for (let j = 0; same && j < FINE; j++) for (let i = 0; i < FINE; i++) if (px[at + j * w + i] !== one) { same = false; break; }
    if (same) { const c = rgb[one]; raw[o] = c[0]; raw[o + 1] = c[1]; raw[o + 2] = c[2]; continue; }
    let r = 0, g = 0, bl = 0; for (let j = 0; j < FINE; j++) for (let i = 0; i < FINE; i++) { const c = rgb[px[at + j * w + i]]; r += c[0]; g += c[1]; bl += c[2]; } raw[o] = Math.round(r / F2); raw[o + 1] = Math.round(g / F2); raw[o + 2] = Math.round(bl / F2); }
  const chunk = (type, data) => { const d = Buffer.concat([Buffer.from(type, 'latin1'), data]), out = Buffer.alloc(8 + data.length + 4); out.writeUInt32BE(data.length, 0); d.copy(out, 4); out.writeUInt32BE(zlib.crc32 ? zlib.crc32(d) : crc(d), 8 + data.length); return out; }, head = Buffer.alloc(13); head.writeUInt32BE(ow, 0); head.writeUInt32BE(oh, 4); head[8] = 8; head[9] = 2;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', head), chunk('IDAT', zlib.deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))]);
}
function crc(d) { let c = ~0; for (const x of d) { c ^= x; for (let k = 0; k < 8; k++) c = c & 1 ? c >>> 1 ^ 0xEDB88320 : c >>> 1; } return ~c >>> 0; }
// The numbers a picture is drawn from, as they lie in the SVG. Read back, everything is checked: a letter, a colour and words this badge knows, numbers within their limits.
const NUMBERS = ['letter', 'quality', 'colour', 'agreement', 'fill', 'width', 'reports', 'checked', 'date'];
const numbers = b => JSON.stringify(Object.fromEntries(NUMBERS.filter(k => b[k] !== undefined).map(k => [k, b[k]]))).replace(/[<>&]/g, c => '\\u00' + c.charCodeAt(0).toString(16));
function read(text) {
  const m = /<metadata>([^<]*)<\/metadata>/.exec(text); let b; try { b = JSON.parse(m[1]); } catch (e) { throw new Error('this picture carries no numbers of a research badge'); }
  const known = LETTERS.find(x => x[1] === b.letter), colour = Object.prototype.hasOwnProperty.call(COLOURS, b.colour) && COLOURS[b.colour], within = (v, max) => typeof v === 'number' && v >= 0 && v <= max;
  if (!known || known[2] !== b.quality || !colour || !(b.agreement === colour[1] || b.colour === 'gray' && b.agreement === 'Not confirmed') || !Number.isInteger(b.fill) || !within(b.fill, 99) || !within(b.width, 40)) throw new Error('the numbers in this picture are not those of a research badge');
  return { ...b, hex: colour[0] };
}
// The same shapes as png(). The light colour stands on each shape, the dark one in the style sheet: a viewer without style sheets shows the light picture.
function svg(b, o) {
  const { landscape: wide } = opts(o), W = wide ? 580 : 320, H = wide ? 300 : 400, light = shapes(b, { landscape: wide }), dark = shapes(b, { landscape: wide, dark: true });
  const pairs = new Map(), look = (l, d) => { const k = l + d; if (!pairs.has(k)) pairs.set(k, ['c' + pairs.size, d]); return `class="${pairs.get(k)[0]}" fill="${l}"`; }, ground = look(LIGHT.ground, DARK.ground);
  const d = polys => polys.map(p => 'M' + p.map(q => q.slice(0, 2).map(v => +v.toFixed(2)).join(' ')).join('L') + 'Z').join(''), body = light.map(([colour, polys], i) => `<path ${look(colour, dark[i][0])} d="${d(polys)}"/>`);
  const id = 'badge-' + crc(Buffer.from(JSON.stringify([b, W]))).toString(16);      // its own name: several badges set into one page keep their own colours
  const night = [...pairs.values()].map(([c, d]) => `#${id} .${c}{fill:${d}}`).join(''), said = `Research badge: ${b.letter}, ${b.quality}, ${b.agreement}, ${b.fill}% complete`.replace(/[&<>"]/g, c => '&#' + c.charCodeAt(0) + ';');
  return `<svg id="${id}" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="${said}">\n<metadata>${numbers(b)}</metadata>\n<style>@media (prefers-color-scheme:dark){${night}}</style>\n<rect width="${W}" height="${H}" ${ground}/>\n${body.join('\n')}\n</svg>\n`;
}
// Every form an older version laid beside a report.
const FORMS = ['.badge.svg', '.badge-portrait.svg', '.badge.png', '.badge-portrait.png', '.badge-dark.png', '.badge-portrait-dark.png'];
const clear = base => { for (const end of FORMS) fs.rmSync(base + end, { force: true }); };
// Drawn first, then written; an old picture never stays beside a new one.
const save = (base, b) => { const drawn = svg(b, { landscape: true }); clear(base); fs.writeFileSync(base + '.badge.svg', drawn); };
module.exports = { png, svg, shapes, crc, save, clear, read, numbers, FORMS };
if (require.main === module) {
  const [from, to, ...more] = process.argv.slice(2);
  try {
    if (!from || !to || more.some(x => x !== '--portrait' && x !== '--dark')) throw new Error('badge-png.js <badge.svg> <out.png> [--portrait] [--dark]');
    fs.writeFileSync(to, png(read(fs.readFileSync(from, 'utf8')), { landscape: !more.includes('--portrait'), dark: more.includes('--dark') }));
  } catch (e) { process.stderr.write(e.message + '\n'); process.exit(1); }
}
