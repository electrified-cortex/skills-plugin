#!/usr/bin/env node
'use strict';
// score.js : the research badge guide, counted by a script. No model, no network, no packages.
//   score.js <ledger.json> [<out.svg>]     prints the one-line badge and the reasons
// Ledger: { subs: [{ id, essential, open (optional): the report itself says that it does not answer it }], sources: [{ id, tier 1-3, origin, search, for: [sub ids] }] in the order they were consulted,
//           claims: [{ id, sub, key, by: [source ids], against: [source ids], resolved, best: tier 1-3 (optional) }] }
const fs = require('fs'), path = require('path');
const THIN = 12, POINTS = { 1: 4, 2: 3, 3: 2 }, LETTERS = [[3.5, 'A', 'High quality'], [2.75, 'B', 'Good quality'], [2, 'C', 'Fair quality'], [1, 'D', 'Low quality'], [-1, 'F', 'Poor quality']];
const COLOURS = { red: ['#B4381C', 'Low agreement'], amber: ['#E09A1A', 'Mixed agreement'], green: ['#0F6E5A', 'High agreement'], gray: ['#5B635F', 'One source'] };
function score(l) {
  if (!l || !Array.isArray(l.subs) || !l.subs.length || !Array.isArray(l.sources) || !Array.isArray(l.claims)) throw new Error('no ledger, no badge');
  const S = new Map(l.sources.map((s, i) => [s.id, { ...s, at: i }])), src = ids => (ids || []).map(i => { if (!S.has(i)) throw new Error('the ledger names an unknown source: ' + i); return S.get(i); });
  for (const s of l.sources) if (!POINTS[s.tier] || !s.origin) throw new Error('source without tier or origin: ' + s.id);
  for (const c of l.claims) if (!l.subs.some(q => q.id === c.sub)) throw new Error('claim without a sub-question: ' + c.id);
  const origins = c => new Set(src(c.by).map(s => s.origin)).size, w = c => c.key ? 2 : 1, points = c => c.best ? POINTS[c.best] : Math.max(0, ...src(c.by).map(s => POINTS[s.tier]));      // best: the tier of a row that is better than those that confirm
  // Letter
  const total = l.claims.reduce((a, c) => a + w(c), 0), average = total ? l.claims.reduce((a, c) => a + w(c) * points(c), 0) / total : 0, [, letter, quality] = LETTERS.find(x => average >= x[0]);
  // Colour
  const open = l.claims.filter(c => src(c.against).length && !c.resolved), keys = l.claims.filter(c => c.key), sure = keys.filter(c => origins(c) >= 2);
  const colour = open.some(c => c.key) || open.length > l.claims.length / 4 ? 'red' : open.length ? 'amber' : keys.length && sure.length >= 0.8 * keys.length ? 'green' : 'gray';
  // Fill
  const subs = l.subs.map(q => {
    const mine = l.claims.filter(c => c.sub === q.id), order = l.sources.map((s, i) => ({ ...s, at: i })).filter(s => (s.for || []).includes(q.id) || mine.some(c => [...(c.by || []), ...(c.against || [])].includes(s.id)));
    // Found by a different search than the sources before it: each source needs a search of its own among those that listed it (n sources, n searches), however they are dealt out. A page no search listed counts as before.
    const looks = s => [s.search || []].flat(), holder = new Map(), take = (s, tried) => looks(s).some(x => !tried.has(x) && (tried.add(x), !holder.has(x) || take(holder.get(x), tried)) && (holder.set(x, s), true)), own = s => !looks(s).length || take(s, new Set());
    let dry = null; const known = new Set(), seenOrigin = new Set();
    for (const s of order) {
      const adds = mine.filter(c => (c.by || []).includes(s.id) && !known.has(c.id)), contra = mine.some(c => (c.against || []).includes(s.id));
      const first = !seenOrigin.has(s.origin), found = first && own(s);
      if (adds.length || contra) { if (adds.length || dry !== null) dry = 0; adds.forEach(c => known.add(c.id)); }
      else if (dry !== null && found) dry++;
      seenOrigin.add(s.origin);
    }
    // A question the report itself leaves open is not complete, whatever stands under it: facts beside the question are no answer. Letter and colour take them as they are.
    return { id: q.id, weight: q.essential ? 2 : 1, dry, complete: q.open || dry === null ? 0 : 1 - 0.5 ** (dry + 1), ...(q.open && { open: true }) };
  });
  // Thickness: how many independent sources stand behind the report. Copies of one source are one. Each further one closes half of the way to the full 40, as with the fill.
  const voices = new Set(l.claims.flatMap(c => src([...(c.by || []), ...(c.against || [])]).map(s => s.origin))).size, width = voices ? Math.round(10 * (40 - (40 - THIN) * 0.5 ** (voices - 1))) / 10 : 0;
  const fill = Math.min(99, Math.floor(100 * subs.reduce((a, q) => a + q.weight * q.complete, 0) / subs.reduce((a, q) => a + q.weight, 0) + 1e-9));
  return { letter, quality, average, colour, hex: COLOURS[colour][0], agreement: colour === 'gray' && voices !== 1 ? 'Not confirmed' : COLOURS[colour][1],   // "One source" only when it is one
     fill, voices, width, corroborated: [sure.length, keys.length], conflicts: open.length, subs };
}
const line = b => `Research badge: ${b.letter} (${b.quality.toLowerCase()}) \u00b7 ${b.colour} (${b.agreement.toLowerCase()}) \u00b7 ${b.fill}% complete`;
const svg = b => { const v = { LETTER: b.letter, QUALITY_TEXT: b.quality, COLOR: b.hex, AGREEMENT_TEXT: b.agreement, FILL: b.fill, DASH: b.fill * 0.75, WIDTH: b.width }; return fs.readFileSync(path.join(__dirname, 'badge-template.svg'), 'utf8').replace(/\{\{(\w+)\}\}/g, (m, k) => { if (!(k in v)) throw new Error('unknown placeholder ' + k); return v[k]; }); };
module.exports = { score, line, svg, LETTERS, COLOURS, THIN };
if (require.main === module) { const b = score(JSON.parse(fs.readFileSync(process.argv[2], 'utf8'))); if (process.argv[3]) fs.writeFileSync(process.argv[3], svg(b)); console.log(line(b)); console.log(`average ${b.average.toFixed(2)}; ${b.corroborated[0]} of ${b.corroborated[1]} key claims confirmed by a second origin; ${b.conflicts} open conflicts; ` + b.subs.map(q => `${q.id}: ${q.dry === null ? 'no claim' : q.dry + ' dry'}`).join(', ')); }
