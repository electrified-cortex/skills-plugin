#!/usr/bin/env node
'use strict';
// audit.js : the research auditor, not the researcher, says where the facts come from and whether the sources agree: audit.md beside answer.md, audit-2.md beside answer-2.md.
// merge() lays those lines into the ledger in the grammar bridge.js counts. No model, no network, no packages; it writes nothing.
const fs = require('fs'), path = require('path');
const near = f => require([__dirname, path.join(__dirname, '..')].map(d => path.join(d, f)).find(fs.existsSync)), { claimRows, place } = near('badge-data.js');
const auditOf = answer => answer.replace(/^answer/, 'audit');
// Where ledger.md, audit.md and notes.md of a topic lie: in its .report/. A topic from before that has them beside its answers and goes on there. Nothing is moved.
const side = (dir, name) => { const inner = path.join(dir, '.report', name), beside = path.join(dir, name); return fs.existsSync(inner) ? inner : fs.existsSync(beside) || fs.existsSync(path.join(dir, 'ledger.md')) && !fs.existsSync(path.join(dir, '.report', 'ledger.md')) ? beside : inner; };
// Letters and digits only, any case, accents off: how a name or a quote is looked for in a report.
const flat = s => String(s).normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '');
// The lines a release check writes into a report come and go: a name found only there would change the count at a later look.
const GATE = /^[ \t*>\-#_]*(?:Research badge|Wanted|Also missing|Supplied|No original source found|Could not extract|Formal checks still open|Not checked against the page|Audited by)[ \t*_]*:/i;
const DISPUTED = /debat|disput|disagree|controvers|contest|contradict|conflict|unresolved|unsettled|no consensus|critic|doubt|question|argue|sceptic|skeptic|tension|divided/i;
// Words of a claim that say the sources are not of one mind: then there must be an X line.
const SAYS = /\b(?:disagree\w*|contradict\w*|conflict\w*|disput\w*|inconsisten\w*)\b/i;
// A line that was not understood and may hide a claim or a conflict: then there is no badge.
const MAYHIDE = /^[\W_]*(?:claim\s*\d|[cx]\s?\d|x\b)|\b(?:against|contradict|disagree|conflict|disput)/i;
const XFORM = 'like "X C1, row 1 and row 5: figures 1280 +-10 / 1500", or with "not both true: <first> / <second>" or open dispute: "<the words of a row>" after the colon; at the end ", settled by row <number>: <what that row shows>" when a row settles it';

// One side of "figures a / b": a number with, at most, thousands commas, an uncertainty, a range, a bound or "about". Anything else, a unit or a word, is not read.
const NUM = '(-?(?:\\d+(?:\\.\\d+)?|\\.\\d+))\\s*%?', FIGURE = new RegExp(`^(?:between\\s+${NUM}\\s+and\\s+${NUM}|${NUM}(?:\\s*(?:-|to)\\s*${NUM})?)$`);
function figure(side) {
  let t = side.trim().toLowerCase().replace(/[\u2212\u2012-\u2015]/g, '-').replace(/(\d),(?=\d{3}(?!\d))/g, '$1'), u = null, pct = false, about = false, low = false, high = false;
  t = t.replace(/\s*(?:\+\s*\/?\s*-|\u00b1)\s*(\d+(?:\.\d+)?|\.\d+)\s*(%?)/, (m, x, p) => { u = +x; pct = !!p; return ''; });
  for (let m; (m = /^(?:(about|approximately|approx\.?|around|roughly|circa|nearly|almost|~|\u2248)|(over|more than|at least|above|>=|\u2265|>)|(under|less than|fewer than|below|at most|up to|<=|\u2264|<))\s*/.exec(t));) { t = t.slice(m[0].length); about = about || !!m[1]; low = low || !!m[2]; high = high || !!m[3]; }
  const m = FIGURE.exec(t.trim()); if (!m || low && high) return null;
  const a = +(m[1] || m[3]), second = m[2] || m[4], b = second === undefined ? a : +second; if ((low || high) && second !== undefined) return null;
  if (!m[1] && second !== undefined && b < a) return 'date';      // "2019-03", "1990-95": a date or years, not a range
  if (pct && !/%/.test(t)) u = u * Math.abs(a) / 100;    // "1.2 +-10%": a share of the figure; of a figure in percent: points
  return { lo: high ? -Infinity : Math.min(a, b), hi: low ? Infinity : Math.max(a, b), u, loose: about || low || high || second !== undefined };
}
// A range, a bound or "about": only when the other cannot fit, and then by more than a tenth of the nearest smaller figure. Both uncertainties stated: more than their sum. Else more than a tenth.
function clash(a, b) {
  const gap = Math.max(a.lo - b.hi, b.lo - a.hi, 0); if (!gap) return false;
  const ends = (a.lo > b.hi ? [b.hi, a.lo] : [a.hi, b.lo]).map(Math.abs), eps = 1e-9 * Math.max(1, ...ends);
  return !a.loose && !b.loose && a.u !== null && b.u !== null ? gap > a.u + b.u + eps : gap * 10 > Math.min(...ends) + eps;
}
// Each name must come from the report or from a P line of the notes: at least half of its words of 4 letters or more, without such a word the whole name, stand there.
// Whole words only ("Ito" is not in "editors"). hay = those texts as wordsOf() makes them, set apart by "|", so that no name is found across two of them.
const UNSPACED = /[\p{scx=Han}\p{scx=Hira}\p{scx=Kana}\p{scx=Thai}\p{scx=Laoo}\p{scx=Khmr}\p{scx=Mymr}]/u;
const split = s => s.split(/[^\p{L}\p{M}\p{N}]+/u).filter(Boolean), wordsOf = s => ' ' + split(s).map(flat).filter(Boolean).join(' ') + ' ';
function stands(name, hay) {
  const long = split(name).filter(w => (w.match(/\p{L}/gu) || []).length >= 4).map(flat).filter(Boolean), whole = split(name).map(flat).filter(Boolean).join(' '), has = w => hay.includes(UNSPACED.test(w) ? w : ' ' + w + ' ');      // where words are written without spaces, a name stands inside a longer run
  return long.length ? long.filter(has).length * 2 >= long.length : !!whole && has(whole);
}
// E "<words of the report>": row 6 <what it says instead>. And: do these words stand in that text? Letters and digits only; "..." is a gap.
const E_LINE = /^[\s*_\u0060>]*E\d*\s*[:.)]?\s*["\u201c](.+)["\u201d][\s*_\u0060]*[:,\u2013\u2014-]?\s*(?:rows\s*(\d{1,3}(?:(?:\s*(?:,|&|and)\s*|\s+)(?:rows?\s*)?\d{1,3}(?![.,]?\d))*)|row\s*(\d{1,3}(?:\s*(?:,|&|and)\s*(?:rows?\s*)?\d{1,3}(?![.,]?\d))*))(?!\d)\s*:?\s*(\S.*)$/i;
const bare = s => String(s).normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '');
function holds(text, words) {
  const hay = bare(text), bits = words.split(/\.\.\.|\u2026/).map(bare).filter(Boolean); let at = 0;
  return bits.length > 0 && bits.every(x => { const i = hay.indexOf(x, at); at = i + x.length; return i >= 0; });
}
// The P lines of the parts up to this one, in the order of the ledger: what the name check reads beside the reports, so an audit holds for them too. kind = 'AQ': the questions, the same way.
function notesOf(ledger, part, kind = 'P') {
  const { plain, heading } = require('./bridge.js'), order = [], of = new Map(); let now = null;
  for (const raw of ledger.replace(/\r/g, '').split('\n')) { const l = plain(raw.replace(/^\s*[-*]\s+/, '').trim()), h = heading(l); if (h) { now = h[1].toLowerCase(); if (!of.has(now)) { of.set(now, []); order.push(now); } } else if (now && kind.includes(l[0] ? l[0].toUpperCase() : ' ') && /^\p{L}\d+(?![\p{L}\d])/iu.test(l)) of.get(now).push(l); }
  return order.slice(0, order.indexOf(part) + 1).flatMap(p => of.get(p));
}

// The ledger as it is counted. A part with an audit file keeps only its heading, A and W lines from ledger.md, and takes the rest from the audit; a part without one is passed on word for word.
// The audit's own A lines count only for a part of ledger.md that has none. P and L lines of ledger.md are notes for the auditor: never counted.
// pending = { name, content } stands for an audit file that is not written yet.
// as: lines of the text that parse() reads under another claim number (index -> the line as it is read). The text keeps them as they were written, so that the sum of a part does not change with a later one.
function merge(dir, pending) {
  const { parse, plain, heading, S_LINE, INCOMPLETE, DISPUTE } = require('./bridge.js');      // here and not above: bridge.js needs this file while it loads
  const read = f => { if (pending && pending.name === f) return pending.content; try { return fs.readFileSync(side(dir, f), 'utf8'); } catch (e) { return null; } };
  const ledger = read('ledger.md'), faults = [], xs = [], es = [], opens = [], twins = [], names = new Map(), origin = ({ file, line }) => ({ file, line });
  if (ledger === null) return { text: null, lines: [], faults, xs, es, opens, twins, names, audited: new Set(), skip: new Set(), as: new Map(), bare: new Set() };
  // Read as parse() reads a line, so that a heading here is a heading there.
  const made = raw => plain(raw.replace(/^\s*[-*]\s+/, '').trim()), blocks = [{ part: null, lines: [] }];
  ledger.replace(/\r/g, '').split('\n').forEach((raw, i) => { const h = heading(made(raw)); if (h) blocks.push({ part: h[1].toLowerCase(), lines: [] }); blocks[blocks.length - 1].lines.push({ raw, file: 'ledger.md', line: i + 1 }); });
  const parts = [...new Set(blocks.map(b => b.part).filter(Boolean))], files = new Map(parts.map(p => [p, read(auditOf(p))]).filter(x => x[1] !== null));
  if (!files.size) return { text: ledger, lines: blocks.flatMap(b => b.lines).map(origin), faults, xs, es, opens, twins, names, audited: new Set(), skip: new Set(), as: new Map(), bare: new Set() };
  const fault = (part, line, said, hard) => faults.push({ audit: true, own: true, part, ...(hard && { hard: typeof hard === 'string' ? hard : INCOMPLETE }), text: `${auditOf(part)} line ${line}: ${said}` });

  // The S and C lines of each audit, and its X lines.
  const items = new Map(), crosses = new Map(), saying = new Map(), reports = new Map(parts.map(p => [p, read(p) || '']));
  const asked = new Set(blocks.filter(b => b.lines.some(x => { const l = made(x.raw); return /^(?:question\s*|[AQ]\s?)\d/i.test(l) && !/^A\d+\s+(?:answered|gap)\s*:/i.test(l); })).map(b => b.part));
  for (const [part, content] of files) {
    const file = auditOf(part), out = [], xl = [];
    // A name is looked for in this report and those before it, and in their P lines: what a later pass adds changes no earlier one.
    const words = [...parts.slice(0, parts.indexOf(part) + 1).map(p => reports.get(p).split('\n').filter(l => !GATE.test(l)).join('\n')), ...notesOf(ledger, part)].map(wordsOf).join('|');
    content.replace(/\r/g, '').split('\n').forEach((raw, i) => {
      const at = i + 1, kept = raw.replace(/^\s*[-*]\s+/, '').trim(), l = plain(kept), h = heading(l); let line = kept, fact, open;
      if (!l || /^```/.test(kept)) return;
      if (h) return void (h[1].toLowerCase() === part || fault(part, at, `this heading names ${h[1]}, but ${file} belongs to ${part}. Write "## ${part}" and what that report says.`, true));
      if (/^K\s*:/i.test(l)) return;
      // What says more than its source is for the researcher: it is no fault of the audit, also when it cannot be read.
      if (/^E\d*(?!\p{L})/u.test(l)) { const m = E_LINE.exec(kept); return void es.push({ part, file, line: at, ...(m ? { words: m[1], rows: (m[2] || m[3]).match(/\d+/g).map(Number), says: m[4].replace(/[\s.;,]+$/, '') } : { unread: true }) }); }
      // A1 open: "<words of the report>": the report says itself that it does not answer that question. Never a fault: build() looks whether the words stand there, and the writer hears nothing of it.
      if ((open = /^[AQ](\d+)\s*[:.,]?\s*open\b\s*[:,\u2013\u2014-]?\s*(.*)$/i.exec(l))) return void opens.push({ part, file, line: at, sub: 'A' + open[1], words: open[2] });
      // Questions are the researcher's: the auditor's count only when the notes hold none for this part.
      if (/^[AQ]\d+(?!\d)/i.test(l)) return void (asked.has(part) ? fault(part, at, 'take the A line out, the questions stand in the notes.') : out.push({ raw: kept, file, line: at }));
      if (/^X(?:\d*\b|\s*(?=C\d))/i.test(l)) return void xl.push({ l, line: at });
      if (/^S\d/i.test(l)) {
        const m = S_LINE.exec(l), name = m && m[3].trim();
        if (m && !/^unknown\b/i.test(name)) {
          // "origin paper <number or title>": one word, so that who() of bridge.js takes it as one name for that paper.
          const by = /^(?:the\s+)?paper\b[\s:#]*by\s+(.+)$/i.exec(name), paper = !by && /^(?:the\s+)?paper\b[\s:#]*(.*)$/i.exec(name);
          const what = by ? by[1] : paper ? paper[1].replace(/^(?:(?:PMID|PMCID|DOI|number|no)(?!\p{L})\.?[\s:#]*)+/iu, '').replace(/^["'\u201c]+|["'\u201d.]+$/g, '') : name;
          let as = paper ? 'Paper' + flat(what) : what;
          if (!stands(what, words)) { fault(part, at, `the name "${name}" stands nowhere in the report, its addresses or a P line of the notes; without a name write "origin paper 35247352" (the number or title the report shows) or "origin unknown". It counts as unknown.`); as = 'unknown'; }
          else if (paper) names.set(as, 'paper ' + what);
          if (as !== name) line = `S${m[1]} tier ${m[2]}, origin ${as}: ${m[4]}`;
        }
      } else if (/^C\d/i.test(l)) {
        // The claim in words is not counted: words there that parse() would take for a disagreement are replaced. What follows "rows" or "against" stays as strict as ever.
        const g = /^(C\d+(?!\d)(?:\s+A\d+\s+(?:key|minor|essential|supporting))?\s*:\s*)(?!\s|(?:rows?|against)\s*(?:rows?\s*)?(?:\d|none\b))([\s\S]*?(?::|\s-|[\u2013\u2014])\s*)(?=(?:rows?|against)\s*(?:rows?\s*)?(?:\d|none\b))/i.exec(l);
        if (g && SAYS.test(g[2])) saying.set(part, [...(saying.get(part) || []), { id: /^C\d+/i.exec(l)[0].toUpperCase(), line: at }]);
        if (g && /^C\d+\s+A/i.test(g[1])) fact = g[2].replace(/[\s:\u2013\u2014-]+$/, '');
        let said = l; if (g && !/\brows?\s*#?\d|[,;]\s*against\s*(?:rows?\s*)?\d/i.test(g[2]) && (/\b(?:against|wrong|settled|contradict\w*)\b/i.test(g[2]) || DISPUTE.test(g[2]))) line = said = g[1] + 'as stated: ' + l.slice(g[0].length);
        const off = /[\s,;.]*(?:(?:\b(?:not|never|isn['\u2019]?t)\b[\s\w]{0,12}?|\bun-?))?(?:settled|wrong)\s*:.*$/iu.exec(said);
        if (off) { fault(part, at, 'a C line takes no "settled:" and no "wrong:". Write a conflict as an X line, with ", settled by row <number>: ..." at its end.'); line = said.slice(0, off.index); }
      } else if (/^#/.test(l) && !/\d/.test(l) && !MAYHIDE.test(l)) return;
      else return void fault(part, at, 'not understood. Write only "K:", S, C and X lines, like "C1 A1 key: <the fact>: rows 1 2".', MAYHIDE.test(l.replace(/\bconflicts?\s*:\s*none\b.*$/i, '')));
      out.push({ raw: line, file, line: at, words: fact });
    });
    items.set(part, out); crosses.set(part, xl);
  }
  // One number, two facts: auditors who did not know of each other all begin with C1, and parse() would make one claim with two origins of it. A number of another part is the same claim only with the same words (case, marks and spaces aside) or on a line without words.
  // Else the line is read as a claim of its own under the next free number, so that two facts never confirm each other. So are rows added without words to a number that stands for two facts by then: nobody can say which is meant.
  const facts = new Map(), numberOf = x => /^C(\d+)(?!\d)(\s+A\d+\s+[a-z]+)?/i.exec(made(x.as || x.raw)); let top = Math.max(0, ...[...items.values()].flat().map(x => +(numberOf(x) || [])[1] || 0));
  const twin = (at, others, id, as, say) => { const to = at.words && pending && others.find(f => f.file === pending.name) || at, from = to === at ? others : [at]; fault(to.part, to.line, say(from.map(f => f.file + ': ' + (f.said ? '"' + f.said + '"' : 'without words')).join('; '), as)); twins.push({ part: to.part, id, as, text: faults[faults.length - 1].text }); };      // said to the file that is being written, else to the later one
  for (const part of parts) if (files.has(part)) {
    const list = items.get(part), now = new Map();      // now = the numbers of this file that are read as another one
    list.forEach((x, i) => {
      const m = numberOf(x); if (!m) return;
      const id = 'C' + m[1], all = facts.get(id) || facts.set(id, []).get(id), others = [...new Map(all.filter(f => f.part !== part).map(f => [f.as, f])).values()], me = { part, file: x.file, line: x.line, words: flat(x.words || ''), said: x.words || '', head: m[2] }; let as = now.get(id) || id, head = '';
      if (me.words || m[2] && !all.length) {
        const same = all.find(f => f.words === me.words); as = same ? same.as : others.length ? 'C' + ++top : all.length ? all[0].as : id; now.set(id, as);
        if (!same) { if (others.length) twin(me, others, id, as, (where, free) => `${id} already stands for another fact, ${where}. The same fact: copy those words. Another fact: give it a new number, ${free}.`); all.push({ ...me, as }); }
      } else if (!now.has(id) && others.length > 1 && list.slice(i).some(y => (numberOf(y) || [])[1] === m[1] && /(?<!\bagainst\s+)\brows?\s*:?\s*\d/i.test(made(y.raw)))) {
        as = 'C' + ++top; head = m[2] ? '' : others[0].head; now.set(id, as); twin(me, others, id, as, (where, free) => `${id} stands for more than one fact, ${where}. Write the line with the words of the one you mean, like "${id}${others[0].head}: <its words>: rows 1", or as a new claim, ${free}.`);
      }
      if (as !== id) list[i] = { ...x, as: made(x.raw).replace(/^C\d+/i, as + head) };
    });
    const read = id => now.get(id.toUpperCase()) || id; crosses.set(part, crosses.get(part).map(x => ({ ...x, l: x.l.replace(/^(X\d*\s*[:.)]?\s*)(C\d+)(?!\d)/i, (s, a, id) => a + read(id)) }))); if (saying.has(part)) saying.set(part, saying.get(part).map(x => ({ ...x, as: read(x.id) })));
  }
  const keep = raw => { const l = made(raw); return !!heading(l) || /^[\W_]*(?:question\s*|[AQW]\s?)\d/i.test(l); };
  const merged = upTo => { const seen = new Set(); return blocks.filter(b => b.part === null || upTo.includes(b.part)).flatMap(b => { if (!files.has(b.part)) return b.part === null ? b.lines : b.lines.map(x => /^[SC]\d/i.test(made(x.raw)) ? { ...x, drop: true } : x); const first = !seen.has(b.part); seen.add(b.part); return [...b.lines.filter(x => keep(x.raw)), ...(first ? items.get(b.part) : [])]; }); };
  const joined = list => list.map(x => x.raw).join('\n') + '\n', dropped = list => new Set(list.flatMap((x, i) => x.drop ? [i] : [])), renamed = list => new Map(list.flatMap((x, i) => x.as ? [[i, x.as]] : []));

  // One X line: is it understood, and does it count?
  function cross({ l, line }, part, L, rows) {
    const e = { claim: null, rows: [], kind: null, counts: false, why: 'not understood', text: l.replace(/^X\d*\s*[:.)]?\s*(?:C\d+)?\s*[,;:]?\s*/i, ''), settled: null, part, file: auditOf(part), line };
    const no = (why, say, hard) => { fault(part, line, say, hard); return { ...e, why }; };
    // "X none": the auditor looked at these rows and says why they are no disagreement. It counts for nothing, and no row is used by it.
    if (/^X\d*\s*[:.)]?\s*(?:C\d+\s*[,;:]?\s*)?none\b/i.test(l)) {
      const z = /\bnone\s*[,;:]?\s*rows?\s*(\d+(?:[\s,&]+(?:and\s+)?(?:rows?\s*)?\d+)*)\s*:\s*(\S.*?)[\s.;,]*$/i.exec(l);
      if (!z) return no('not understood', 'not understood. Write it like "X none, rows 1 4: why it is no disagreement".', true);
      const nums = z[1].match(/\d+/g).map(Number), lost = nums.filter(n => !rows.has(n));
      if (lost.length) return no('unknown row', `${part} has no row ${lost.join(', ')}. Use the numbers of its rows under "Claims:".`, true);
      return Object.assign(e, { rows: nums, none: z[2], why: 'none: ' + z[2] });
    }
    const m = /^X\d*\s*[:.)]?\s*(C\d+)(?!\d)\s*[,;:]?\s*rows?\s*(\d+)\s*(?:and|&|,|\/|vs\.?|versus)\s*(?:rows?\s*)?(\d+)\s*[:,]\s*(.*)$/i.exec(l);
    if (!m) return no('not understood', `not understood. Write an X line ${XFORM}.`, true);
    const [, body, by, reason] = /^(.*?)(?:\s*[,;]\s*settled\s+by\s+rows?\s*(\d+)\s*:\s*(.*\S))?\s*$/i.exec(m[4]), a = +m[2], b = +m[3], c = L.claims.get(m[1].toUpperCase()), what = body.replace(/[\s.;,]+$/, '');
    Object.assign(e, { claim: m[1].toUpperCase(), rows: [a, b], seen: by ? [a, b, +by] : [a, b], settled: by ? { row: +by, reason } : null });
    if (!c) return no('unknown claim', `${e.claim} is no claim of your C lines. Name the claim the conflict is about, or write its C line.`, true);
    const gone = [a, b, ...(by ? [+by] : [])].filter(n => !rows.has(n));
    if (gone.length) return no('unknown row', `${part} has no row ${gone.join(', ')}. Use the numbers of its rows under "Claims:", like "X ${e.claim}, row 1 and row 2: ...".`, true);
    let f;
    if ((f = /^figures\b\s*:?\s*(.*)$/i.exec(what))) {
      let sides = f[1].split(/\s+\/\s+/); if (sides.length !== 2) sides = f[1].split(/(?<!\+)\//);
      if (sides.length === 2 && sides.every(x => /^\s*(?:1[5-9]\d\d|20\d\d|2100)\s*$/.test(x))) return no('not understood', `if these are years write "not both true: ${sides[0].trim()} / ${sides[1].trim()}"; if they are amounts write them with a comma, ${sides[0].trim().replace(/^\d/, '$&,')}.`, true);
      const two = sides.length === 2 && sides.map(figure);
      if (two && two.includes('date')) return no('not understood', 'a date or year: write not both true: <first> / <second>.', true);
      if (!two || !two[0] || !two[1]) return no('not understood', 'not understood. Write only the numbers, both in the same unit, without the unit, like "figures 1280 +-10 / 1500".', true);
      Object.assign(e, { kind: 'figures', counts: clash(...two), why: 'the two figures fit, or the gap is too small' });
    } else if (/^not both true\s*:.*\S\s*\/\s*\S/i.test(what)) Object.assign(e, { kind: 'not both true', counts: true });
    else if ((f = /^open dispute\s*:\s*["\u201c](.+)["\u201d]$/i.exec(what))) {
      const bits = f[1].split(/\.\.\.|\u2026/).map(flat).filter(Boolean), hold = bits.length ? [...rows.values()].filter(r => bits.every(x => flat(r.text).includes(x))) : [];
      e.kind = 'open dispute';
      if (!hold.length) return no('the quoted words stand in no numbered row', `the words "${f[1]}" stand in no numbered row of ${part}. Copy the words of one row exactly, or take the line out.`, 'a disagreement the research auditor reports could not be found in any row of the report');
      Object.assign(e, { counts: DISPUTED.test(f[1]) || hold.some(r => DISPUTED.test(r.quote || '')), why: 'neither the words nor the quote of that row speak of a dispute' });
      if (!e.counts) { fault(part, line, 'these words do not say that anything is disputed; copy the words that do, or take the line out.'); faults[faults.length - 1].once = true; }
    } else return no('not understood', `not understood. Write an X line ${XFORM}.`, true);
    // The opposing row is the one that is not among the rows of the claim; both or neither: the second.
    const has = n => c.rows.includes(part + '#' + n);
    e.against = has(a) && !has(b) ? b : has(b) && !has(a) ? a : b; e.other = e.against === a ? b : a;
    const tier = n => rows.get(n).url ? (L.pages.get(place(rows.get(n).url)) || {}).tier : undefined;
    if (e.counts && e.kind !== 'open dispute') {
      const A = rows.get(a), B = rows.get(b), ta = tier(a), tb = tier(b);
      // A tier 3 page alone does not contradict a tier 1 or 2 source. The other way round it does: it hits a claim that rests on the tier 3 row and not on the better one, whichever claim the line names.
      const good = t => t === 1 || t === 2, weak = ta === 3 && good(tb) ? a : tb === 3 && good(ta) ? b : null, best = weak === a ? b : a, on = x => x.rows.includes(part + '#' + weak) && !x.rows.includes(part + '#' + best);
      const hit = weak === null ? null : on(c) ? c : [...L.claims.values()].filter(on).sort((x, y) => y.key - x.key || +x.id.slice(1) - +y.id.slice(1))[0];
      if (ta && tb && (ta === 3) !== (tb === 3) && !hit) Object.assign(e, { counts: false, why: 'a tier 3 page alone does not contradict a better one' });
      else if (A.url && B.url && place(A.url) === place(B.url)) Object.assign(e, { counts: false, why: 'both rows cite the same page' });
      else if (hit) Object.assign(e, { named: e.claim, claim: hit.id, against: best, other: weak });
    }
    if (e.counts) e.why = null;
    // A settling row needs a page of tier 1 or 2; tier 3 only where both sides are tier 3 themselves.
    const by3 = e.settled && tier(e.settled.row);
    if (e.counts && e.settled && !(by3 === 1 || by3 === 2 || by3 === 3 && tier(a) === 3 && tier(b) === 3)) { fault(part, line, by3 === 3 ? `row ${e.settled.row} is a tier 3 page: it cannot settle a disagreement in which a better page stands. It stays open.` : `row ${e.settled.row} has no S line with a tier: it cannot settle a disagreement. It stays open.`); e.refused = by3 === 3 ? `row ${e.settled.row} is a tier 3 page` : `row ${e.settled.row} has no S line with a tier`; e.settled = null; }
    return e;
  }

  // Part by part: what still stands against a claim from before is settled only by a line that names its page again.
  const carried = new Map(), carry = (id, pages) => carried.set(id, [...(carried.get(id) || []), ...pages]);
  parts.forEach((part, k) => {
    const upTo = merged(parts.slice(0, k + 1)), L = parse(joined(upTo), dropped(upTo), renamed(upTo)), here = x => x.startsWith(part + '#');
    if (!files.has(part)) { for (const c of L.claims.values()) if (c.settled && c.settled.part === part) carried.delete(c.id); else if (c.against.some(here)) carry(c.id, ['?']); return; }
    const rows = new Map(claimRows(reports.get(part)).map(r => [r.n, r])), pageOf = n => rows.get(n).url ? place(rows.get(n).url) : '?';
    const mine = crosses.get(part).map(x => cross(x, part, L, rows)), list = items.get(part); xs.push(...mine);
    for (const { id, as, line } of saying.get(part) || []) { const has = n => ((L.claims.get(as) || {}).rows || []).includes(part + '#' + n); if (!mine.some(x => x.kind && (x.claim === as || x.rows.some(has)))) fault(part, line, `${id} says that sources disagree: write the X line for it, or state the fact itself.`, 'a disagreement the research auditor names has no X line'); }
    const direct = new Set([...L.claims.values()].filter(c => c.against.some(here)).map(c => c.id));      // "against" written on a C line itself
    for (const id of new Set([...mine.filter(x => x.counts).map(x => x.claim), ...direct])) {
      const all = mine.filter(x => x.counts && x.claim === id), open = all.filter(x => !x.settled);
      const left = (carried.get(id) || []).filter(p => p === '?' || !all.some(x => x.rows.map(pageOf).includes(p)));
      const settle = all.length && !open.length && !direct.has(id) && !left.length ? all[0].settled : null, use = open.length ? open : settle ? all : [];
      if (settle) carried.delete(id); else carry(id, [...open.map(x => pageOf(x.against)), ...(direct.has(id) ? ['?'] : [])]);
      if (!use.length) continue;
      const tail = `against ${[...new Set(use.map(x => x.against))].join(' ')}` + (settle ? `, settled: row ${settle.row} ${settle.reason}` : '');
      const of = re => list.findIndex(t => re.test(made(t.as || t.raw))), own = of(new RegExp(`^${id}\\s+A\\d`, 'i')), i = own >= 0 ? own : of(new RegExp(`^${id}(?!\\d)`, 'i'));
      const add = s => s.replace(/[\s.;,]+$/, '') + ', ' + tail; if (i >= 0) list[i] = { ...list[i], raw: add(list[i].raw), ...(list[i].as && { as: add(list[i].as) }) };
      else list.push({ raw: `${id}: ${tail}`, file: auditOf(part), line: use[0].line });
    }
  });
  const all = merged(parts);
  return { text: joined(all), lines: all.map(origin), faults, xs, es, opens, twins, names, audited: new Set(files.keys()), skip: dropped(all), as: renamed(all), bare: new Set(blocks.filter(b => b.part && !files.has(b.part) && b.lines.some(x => /^[SC]\d/i.test(made(x.raw)))).map(b => b.part)) };
}

// "Ledger line 12" of the merged text, said as the file and the line where it stands.
function where(said, lines) {
  return said.replace(/Ledger line (\d+(?:, \d+)*)/g, (m, list) => {
    const by = new Map(); for (const n of list.split(', ')) { const at = lines[n - 1] || { file: 'ledger.md', line: +n }; (by.get(at.file) || by.set(at.file, []).get(at.file)).push(at.line); }
    return [...by].map(([f, n]) => (f === 'ledger.md' ? 'Ledger' : f) + ' line ' + n.join(', ')).join(', ');
  });
}
module.exports = { merge, where, notesOf, holds, side, GATE };
