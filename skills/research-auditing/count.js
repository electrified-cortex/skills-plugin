#!/usr/bin/env node
'use strict';
// count.js <rows report> <audit file> [--report <file>] [--notes <file>] [--record <file>] [--earlier <audit file, oldest first>]...
// Counts the research badge of one audited report. An adapter with no counting of its own: it lays the inputs out as a topic folder in the system's temp folder, lets build() of lib/bridge.js count it, draws with lib/badge-png.js and says the result in the words of this skill.
// --report = the original report, when a source checker wrote the rows report: its addresses that stand in no row are named, and a row with an address it does not name has no result.
// lib/ holds copies of the counting files, kept elsewhere and copied in unchanged; they are not edited here.
// Writes the counted rows and the badge line at the end of <audit file>, and for a badge its picture, <report>.badge.svg. With points to correct it writes nothing. Exit: 0 = a result (badge or none), 3 = points to correct, 2 = could not run.
//
// --record is JSON: {"events": [event, ...]}, written by the tools of the run, one event each (more in record-format.md):
//   {"order": 1, "kind": "search", "words": "bridge length", "address": ["https://a.example.org/x"]}       words searched, addresses returned
//   {"order": 2, "kind": "fetch", "address": "https://a.example.org/x", "ok": true}
//   {"order": 3, "kind": "fetch", "address": "https://b.example.org/y", "ok": false, "reason": "HTTP 403"}
//   {"order": 4, "kind": "quote check", "address": "https://a.example.org/x", "quote": "the words", "found": true}
// "order" is a number, rising with time. A page was opened only if a fetch of it says "ok": true. A row is found only if its page was opened and the last quote check of its address and quote says "found": true.
const fs = require('fs'), path = require('path'), os = require('os');

const MARK = 'Counted rows (written by count.js, not to be edited):';
const CONTRADICTS = 'a source that contradicts the report could not be confirmed';
const BLANK = /^Rows? ([\d, ]+) of (\S+) (?:have|has) no address\./;      // the fault of bridge.js that this skill does not have: a row without an address is no source
const ROW = /^row (\d{1,3}) \| (found|not found|not opened|no result|no address|no quote) \| order (\d+|-) \| search (\d+(?: \d+)*|-) \| (.*)$/;
const VERDICT = { found: 'FOUND', 'not found': 'MISSING', 'not opened': 'NOT FETCHED BY POD', 'no result': 'NOT FETCHED BY POD', 'no quote': 'NO QUOTE' };      // no quote = its page was opened and it gives no words of the page
// A host gets a helper's reply with every line moved in by the same number of spaces, and may save it so (the first line perhaps cut free): the move is taken back.
const straight = text => { const lines = text.split('\n'), n = Math.min(...lines.slice(1).filter(l => l.trim()).map(l => /^ */.exec(l)[0].length)); return n > 0 && n < Infinity ? lines.map(l => l.replace(new RegExp(`^ {1,${n}}`), '')).join('\n') : text; };
const read = f => { try { return straight(fs.readFileSync(f, 'utf8')); } catch (e) { return null; } };
const base = f => String(f).split(/[\\/]/).pop();
const part = k => k === 1 ? 'answer.md' : `answer-${k}.md`;
const same = s => String(s).toLowerCase().replace(/[\u2018\u2019\u201c\u201d"]/g, "'").replace(/\s+/g, ' ').trim();
const quoted = text => (/quote[^:|]*:\s*["\u201c](.*?)["\u201d]\s*(?:\||$)/.exec(text) || [])[1];
const opened = result => result === 'found' || result === 'not found' || result === 'no quote';
// A row that counts for nothing needs a quote in the copy, or count() of badge-data.js takes no verdict for it.
const copyOf = (r, result) => ` ${r.n}. ${r.text}${r.url && !r.quote && result !== 'found' ? ' | quote: "--------"' : ''}`;
// The copy of a report: its "Asks:" (which questions it leaves open), its rows, its "Conflicts:" in one line (the auditor has to answer each disagreement named there; an earlier report's were answered then), and behind a dash every other line, where a name may stand.
const reportCopy = (rows, more, conflicts, asks) => [...(asks && asks.trim() ? ['Asks: ' + asks.trim().replace(/\s*\n\s*/g, '; ')] : []), 'Claims:', ...rows, 'Conflicts: ' + ((conflicts || '').replace(/\s+/g, ' ').trim() || 'none'), 'Not checked:', ...more.map(l => '- ' + l), ''].join('\n');

// The addresses a report names, and whether it names one: a backslash of Markdown, "&amp;", percent signs and dx.doi.org do not make another page. Without "https://" an address is looked for as text, ended by something that is no part of one.
const bare = s => s.replace(/\\(?=[_*()\[\]~&#-])/g, '').replace(/&amp;/gi, '&'), loose = s => bare(s).replace(/(?:%[0-9a-f]{2})+/gi, m => { try { return decodeURIComponent(m); } catch (e) { return m; } }).replace(/\bdx\.doi\.org\//gi, 'doi.org/');
function addresses(text, { place, trimUrl, ADDRESS }) {
  const all = new Map(), also = new Set(), key = u => place(loose(u)), flat = loose(text).toLowerCase();
  for (const l of bare(text).split('\n')) {
    const urls = (l.match(ADDRESS) || []).filter(u => /^https?:/i.test(u)).map(trimUrl).filter(Boolean); for (const u of urls) if (!all.has(key(u))) all.set(key(u), u);
    for (const m of l.matchAll(/(?<![\w\/.])10\.\d{4,9}\/[^\s<>"'`|\]]+/g)) { const u = 'https://doi.org/' + trimUrl(m[0]); if (urls.length) also.add(key(u)); else if (!all.has(key(u))) all.set(key(u), u); }      // beside a link on its line it is the same page in other words
  }
  const names = url => { const p = key(url); if (all.has(p) || also.has(p)) return true; for (let i = flat.indexOf(p); i >= 0; i = flat.indexOf(p, i + 1)) if (!/[\w.-]/.test(flat.slice(Math.max(0, i - 5), i).replace(/www\.$/, '').slice(-1)) && !/^(?:\/?[\w?=&%-]|\.\w)/.test(flat.slice(i + p.length, i + p.length + 2))) return true; return false; };
  return { all, names, key };
}

// An audit file: what the auditor wrote, and what count.js appended before. bad = lines after the mark that count.js does not write.
function open(text) {
  const lines = text.split('\n'), at = lines.findIndex(l => l.trim() === MARK), o = { own: at < 0 ? text : lines.slice(0, at).join('\n') + '\n', counted: at >= 0, report: null, record: false, searches: false, questions: [], lists: null, origins: [], rows: [], bad: [] };
  if (at >= 0) lines.slice(at + 1).forEach((raw, i) => {
    const l = raw.trim(); let m;
    if (!l || /^Research badge: /.test(l)) return;
    if ((m = /^report: (.+) \| record: (yes|no) \| searches: (yes|no)$/.exec(l))) Object.assign(o, { report: m[1], record: m[2] === 'yes', searches: m[3] === 'yes' });
    else if ((m = /^question (A\d+ (?:essential|supporting): .+)$/.exec(l))) o.questions.push(m[1]);
    else if ((m = /^asks (A\d+(?: open)?(?:, A\d+(?: open)?)*)$/.exec(l))) o.lists = Object.fromEntries(m[1].split(', ').map(x => [x.split(' ')[0], x.endsWith(' open')]));      // which questions that report leaves open by its own word
    else if ((m = /^origin (.+)$/.exec(l))) o.origins.push(m[1]);
    else if ((m = ROW.exec(l))) o.rows.push({ n: +m[1], result: m[2], order: m[3] === '-' ? null : +m[3], search: m[4] === '-' ? null : m[4].split(' ').map(Number), text: m[5] });
    else o.bad.push(at + i + 2);
  });
  return o;
}

function arguments_(argv) {
  const o = { files: [], earlier: [] };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i], value = () => { if (argv[i + 1] === undefined) throw new Error(a + ' needs a file'); return argv[++i]; };
    if (a === '--earlier') o.earlier.push(value()); else if (['--report', '--notes', '--record'].includes(a)) o[a.slice(2)] = value(); else if (a.startsWith('--')) throw new Error('unknown option ' + a); else o.files.push(a);
  }
  if (o.files.length !== 2) throw new Error('usage: count.js <rows report> <audit file> [--report <file>] [--notes <file>] [--record <file>] [--earlier <audit file>]...');
  return o;
}

function count(o, tmp) {
  const lib = f => require(path.join(__dirname, 'lib', f));
  const { claimRows, twice, place } = lib('badge-data.js'), { sections, trimUrl, ADDRESS } = lib('finish-check.js'), { merge } = lib('audit.js'), { build, parse, plain, S_LINE, line, shown } = lib('bridge.js'), { score } = lib('score.js'), { save } = lib('badge-png.js');
  const [reportFile, auditFile] = o.files, name = base(reportFile), rowsFile = /\.rows\.md$/i.test(name), auditText = read(auditFile), audit = open(auditText || '');
  let rows = [], results = new Map(), written = null;      // written = the counted rows as they go into the audit file
  const info = (title, list) => list.length ? [title + ':', ...list.map(x => '- ' + x)] : [];
  // Without the page's own words = what the count takes as NO QUOTE: no quote of 8 characters or more, whatever the check said.
  const strange = new Set(); let missed_ = [];      // rows with an address the original report does not name; its addresses that stand in no row
  const lists = () => [...info('Rows that count for nothing', rows.filter(r => r.url && results.has(r.n) && !['found', 'no quote'].includes(results.get(r.n))).map(r => `row ${r.n}: ${strange.has(r.n) ? 'the report does not name its address' : results.get(r.n) === 'not found' ? 'not found on its page' : results.get(r.n)}`)), ...info('Addresses of the report in no row', missed_.length > 20 ? [...missed_.slice(0, 20), `and ${missed_.length - 20} more`] : missed_), ...info("Rows without the page's own words", rows.filter(r => r.url && !r.quote && ['found', 'no quote'].includes(results.get(r.n))).map(r => 'row ' + r.n)), ...info('Rows without a web address', rows.filter(r => !r.url).map(r => 'row ' + r.n))];
  // A result: the counted rows and the line go to the end of the audit file. A second run puts them in the same place.
  const finish = (verdict, more = [], badge = null) => {
    if (auditText !== null) {
      const block = [MARK, ...(written || [`report: ${name} | record: ${o.record ? 'yes' : 'no'} | searches: no`, ...rows.map(r => `row ${r.n} | ${results.get(r.n) || 'no result'} | order - | search - | ${r.text}`)]), verdict].join('\n') + '\n';
      const text = audit.own.replace(/\n?$/, '\n') + block;
      if (!audit.counted) fs.appendFileSync(auditFile, text.slice(auditText.length)); else if (text !== auditText) fs.writeFileSync(auditFile, text);
    }
    if (badge) save(path.join(path.dirname(path.resolve(reportFile)), base(auditFile).replace(/(?:\.audit)?\.[^.]*$/i, '')), badge);      // <report>.audit.md -> <report>.badge.svg, also for a report itself named *.rows.md
    console.log([...lists(), ...more, verdict].join('\n'));
    return 0;
  };
  const none = (why, more) => finish(`Research badge: none (${why})`, more);

  // The report and its rows.
  const report = read(reportFile), unfinished = 'the check of the pages did not finish';
  if (report === null || !report.trim()) return none(rowsFile ? unfinished : 'the report could not be read');
  if (rowsFile && ['Answer', 'Claims', 'Conflicts', 'Not checked'].some(s => sections(report)[s] === undefined)) return none(unfinished);      // cut off: rows may be missing
  if (twice(report).length) return none('a row number stands twice in the report');      // claimRows() keeps one row of each number
  rows = claimRows(report);
  if (!rows.length) return none('the report states no fact to check');
  const earlier = o.earlier.map(f => { const text = read(f); return text === null ? null : { ...open(text), file: base(f) }; });
  if (earlier.some(e => !e || !e.counted || !e.report || e.bad.length)) return none('an earlier report has no audit');

  // Notes: only the lines of the format. Record: events in time order. Both were named, so both must be readable.
  const given = f => { const text = read(f); if (text === null) throw new Error('cannot read ' + base(f)); return text; };
  const notes = (o.notes ? given(o.notes) : '').replace(/\r/g, '').split('\n').map(l => l.trim()), noted = re => notes.filter(l => re.test(plain(l.replace(/^[-*]\s+/, ''))));
  const questions = noted(/^[AQ]\d+\s*\.?\s*:?\s*\(?\s*(?:essential|supporting)\b/i), origins = noted(/^P\d+(?![\p{L}\d])/iu);
  let events = null;
  if (o.record) { const j = JSON.parse(given(o.record)); if (!j || !Array.isArray(j.events)) throw new Error('the record has no list "events"'); events = j.events.filter(e => e && typeof e === 'object').sort((a, b) => a.order - b.order); }
  const searches = events ? [] : noted(/^Search\s+\d+\s*:/i).map(l => /^.*?Search\s+\d+\s*:\s*(.*?)\s*(?:\|\s*(.*))?$/i.exec(l)).map(m => ({ kind: 'search', words: m[1], address: (m[2] || '').split(/\s+/).filter(u => /^https?:\/\//i.test(u)) }));

  // The original report beside the rows of the source checker, whose word alone they are.
  if (o.report && rowsFile) {
    const { all, names, key } = addresses(given(o.report), { place, trimUrl, ADDRESS }), used = new Set(rows.filter(r => r.url).map(r => key(r.url)));
    for (const r of rows) if (r.url && !names(r.url)) strange.add(r.n);
    missed_ = [...all].filter(([p]) => !used.has(p)).map(([, u]) => u);
  }

  // Row results: from the record, else from the "check:" fields of a *.rows.md file, else there are none.
  const open_ = new Set();      // pages that were opened
  const at = (e, p) => typeof e.address === 'string' && place(e.address) === p;
  for (const r of rows) {
    if (!r.url) { results.set(r.n, 'no address'); continue; }
    const p = place(r.url); let result = 'no result';
    if (strange.has(r.n)) { results.set(r.n, result); continue; }
    if (events) {
      const fetched = events.filter(e => e.kind === 'fetch' && at(e, p)), q = quoted(r.text);
      const check = q === undefined ? null : events.filter(e => e.kind === 'quote check' && at(e, p) && typeof e.found === 'boolean' && same(e.quote) === same(q)).pop();
      if (fetched.some(e => e.ok === true)) { open_.add(p); if (check) result = check.found ? 'found' : 'not found'; else if (!r.quote) result = 'no quote'; } else if (fetched.length) result = 'not opened';
    } else if (rowsFile) {
      const m = /\|\s*check:\s*(FOUND|NOT FOUND|NOT OPENED(?:\s*\([^|]*\))?)[\s.]*$/.exec(r.text);
      if (m) result = m[1] === 'FOUND' ? 'found' : m[1] === 'NOT FOUND' ? 'not found' : 'not opened';
      if (opened(result)) open_.add(p);
    }
    results.set(r.n, result);
  }
  const addressed = rows.filter(r => r.url);
  if (addressed.length && addressed.every(r => results.get(r.n) === 'no result')) return none('nobody has checked its sources');
  if (addressed.length && !addressed.some(r => open_.has(place(r.url)))) return none('no cited page could be opened');
  if (!audit.own.trim()) return none('no independent auditor has looked at its sources');

  // The run record as badge-data.js reads one. Without a record: the searches of the notes, then each cited page in the order they list it, else in row order.
  if (!events) {
    const url = new Map(addressed.map(r => [place(r.url), r.url]));
    const order = [...new Set([...searches.flatMap(s => s.address), ...addressed.map(r => r.url)].map(place))].filter(p => url.has(p));
    events = [...searches, ...order.map(p => ({ kind: 'fetch', address: url.get(p), ok: open_.has(p) }))];
  }

  // The topic folder: the earlier parts as answer.md, answer-2.md ..., the new report last.
  const k = earlier.length + 1, mine = part(k), dir = path.join(tmp, 'research', 't'), names = { answer: {}, audit: {} };
  fs.mkdirSync(dir, { recursive: true });
  const put = (f, text) => fs.writeFileSync(path.join(dir, f), text);
  // The audit names the report it belongs to; its copy names the file in the folder. Another name stays another name.
  const headed = (text, of, n) => text.split('\n').map(l => { const m = /^[\s*_-]*#{2,}\s*[`*_]*([^`*\n]+?\.md)(?![\w.])/i.exec(l); if (!m) return l; const said = base(m[1].trim()); if (said.toLowerCase() === of.toLowerCase()) return '## ' + part(n); names.answer[99] = said; return '## ' + part(99); }).join('\n');
  const lay = (n, of, file, own, copy) => { names.answer[n] = of; names.audit[n] = file; put(part(n), copy); put(part(n).replace(/^answer/, 'audit'), headed(own, of, n)); };
  const ledger = [], state = { version: 1, parts: {}, read: [], wanted: [] };
  earlier.forEach((e, i) => {
    const n = i + 1, was = claimRows(['Claims:', ...e.rows.map(r => ` ${r.n}. ${r.text}`)].join('\n')), by = new Map(e.rows.map(r => [r.n, r]));
    lay(n, e.report, e.file, e.own, reportCopy(was.map(r => copyOf(r, by.get(r.n).result)), e.origins));
    ledger.push('## ' + part(n), ...e.questions);
    // The saved record of an earlier pass, as bridge.js keeps one. open: [] = its lines were not kept word for word, earlier audit files are not protected.
    state.parts[part(n)] = { sum: '', open: [], lists: e.lists || {}, rows: Object.fromEntries(was.map(r => { const x = by.get(r.n); return [r.n, { place: r.url ? place(r.url) : null, verdict: !r.url ? (r.quote ? 'NOT CHECKED' : 'NO QUOTE') : x.result === 'found' && !r.quote ? 'NO QUOTE' : VERDICT[x.result], level: opened(x.result) ? 4 : 0, order: x.order, search: x.search }]; })) };
  });
  ledger.push('## ' + mine, ...questions);
  const list = p => [...ledger.slice(0, 1), ...p, ...ledger.slice(1), ''].join('\n');
  const copy = reportCopy(rows.map(r => copyOf(r, results.get(r.n))), report.replace(/\r/g, '').split('\n'), sections(report).Conflicts, sections(report).Asks);
  lay(k, name, base(auditFile), audit.own, copy);
  put('ledger.md', list(origins));
  let seq = 0;
  const event = (nm, input, text, err) => ({ name: nm, input, text, err: !!err, seq: seq++ });
  const run = { models: [], turns: 0, tokens: 0, seconds: 0, date: null, events: [
    ...events.filter(e => e.kind === 'search' || e.kind === 'fetch' && typeof e.address === 'string').map(e => e.kind === 'search' ? event('WebSearch', { query: String(e.words || '') }, [].concat(e.address || []).join(' ')) : event('WebFetch', { url: e.address }, 'opened', e.ok !== true)),
    event('Write', { file_path: '/research/t/' + mine, content: copy }, 'ok'),
    event('quote_check', { answer_path: 'research/t/' + mine }, ['QUOTE CHECK', ...rows.filter(r => r.url).map(r => `claim ${r.n}: ${VERDICT[results.get(r.n)].replace(/ /g, '_')}`)].join('\n')),
  ] };
  const J = merge(dir), L = parse(J.text, J.skip, J.as), b = build(dir, { answer: mine, brief: null, run }, earlier.length ? state : null);

  // What build() found wrong, in the names the caller knows.
  const say = s => s.replace(/\b(answer|audit)(?:-(\d+))?\.md\b/g, (m, kind, n) => names[kind][n || 1] || m).replace(/\bledger\.md\b|\b[Tt]he ledger\b/g, 'the audit file').replace(/\bLedger line\b/g, 'notes line');
  const against = new Set([...L.claims.values()].flatMap(c => c.against)), points = audit.bad.map(n => `${base(auditFile)} line ${n}: not understood. The lines after "${MARK}" are written by count.js only.`);
  let contradicted = false; const uncounted = [];
  for (const f of b.faults) {
    const blank = BLANK.exec(f.text);
    const named = /^"Conflicts:" .*?that the research auditor did not count: (.*?)\. (?:Take (?:it|them) out there|Write exactly)/s.exec(f.text);
    if (named) uncounted.push(say(named[1]));
    else if (blank) contradicted = contradicted || blank[1].split(', ').some(n => against.has(blank[2] + '#' + n));
    else if (f.hard === CONTRADICTS) contradicted = true;
    else if (f.hard || /not understood|stand in no numbered row/.test(f.text)) points.push(say(f.text));
  }
  if (b.badge && !b.ledger.claims.some(c => c.key)) points.push('No claim is marked key. Mark each claim that would change the K sentence if it were wrong, like "C1 A1 key: <the fact>: rows 1".');

  // A claim number used for two facts: counted as two claims, so it stops no badge; the auditor hears of it only together with other points.
  const twins = J.twins.map(t => say(t.text)); if (points.length) points.push(...twins);

  // The rows with what bridge.js kept of them, and the names that stood, for a later, deeper audit.
  const missed = m => new Set(m.faults.map(f => (new RegExp('^audit' + (k > 1 ? '-' + k : '') + '\\.md line \\d+: the name "(.*)" stands nowhere').exec(f.text) || [])[1]));
  const said = [...new Set(audit.own.split('\n').map(l => S_LINE.exec(plain(l.replace(/^\s*[-*]\s+/, '').trim()))).filter(Boolean).map(m => m[3].trim()).filter(n => !/^unknown\b/i.test(n)))];
  const stood = said.filter(n => !missed(J).has(n)), bare = missed(merge(dir, { name: 'ledger.md', content: list([]) })), kept = ((b.state.parts[mine] || {}).rows) || {}, leaves = Object.entries((b.state.parts[mine] || {}).lists || {});
  written = [`report: ${name} | record: ${o.record ? 'yes' : 'no'} | searches: ${searches.length ? 'yes' : 'no'}`,
    ...[...L.asks.values()].filter(a => a.part === mine).map(a => `question ${a.id} ${a.essential ? 'essential' : 'supporting'}: ${a.said}`),
    ...(leaves.length ? ['asks ' + leaves.map(([id, open]) => id + (open ? ' open' : '')).join(', ')] : []),
    ...stood.map(n => 'origin ' + n),
    ...rows.map(r => { const x = kept[r.n] || {}; return `row ${r.n} | ${results.get(r.n)} | order ${x.order == null ? '-' : x.order} | search ${x.search ? x.search.join(' ') : '-'} | ${r.text}`; })];

  // The auditor's E lines whose words stand in this report: for its writer, not points to correct and no part of the count.
  const over = b.over.filter(e => e.part === mine).map(e => `"${e.words}": row${e.rows.length > 1 ? 's' : ''} ${e.rows.join(', ')} ${say(e.says)}`);
  // A counted conflict as the reader is told it: the claim it hits where the line names another, and never "settled" for a settlement that did not take effect.
  const told = x => {
    const n = x.seen[2], claim = b.ledger.claims.find(c => c.id === x.claim); let why = x.refused;
    if (!why && x.settled && claim && !claim.resolved) {
      const e = earlier.find((e, i) => part(i + 1) === x.part), list = e ? claimRows(['Claims:', ...e.rows.map(r => ` ${r.n}. ${r.text}`)].join('\n')) : rows, result = e ? (e.rows.find(r => r.n === n) || {}).result : results.get(n);
      why = result === 'not found' ? `row ${n} was not found on its page` : result === 'not opened' ? `row ${n} was not opened` : result === 'no result' ? `row ${n} has no result` : result === 'no quote' || !(list.find(r => r.n === n) || {}).quote ? `row ${n} gives no words of its page` : !shown(`row ${n} ${x.settled.reason}`) ? 'its reason says the matter is open' : `another disagreement about ${x.claim} is open`;
    }
    return say(`${x.claim}, ${why ? x.text.replace(/\s*[,;]\s*settled\s+by\s+rows?\s*\d+\s*:.*$/i, '') : x.text}${x.named && x.named !== x.claim ? `; counted against ${x.claim} (the line names ${x.named})` : ''}${why ? `; stays open: ${why}` : ''}`);
  };
  const fought = J.xs.filter(x => x.counts).map(told);
  // An X line of this report that does not count is told with its reason, also when the report names no such disagreement. An "X none" line is no X line of a claim.
  const dropped = J.xs.filter(x => x.kind && !x.counts && x.part === mine).map(x => say(`${x.claim}, ${x.text} (${x.why})`)), more = [...info('The letter takes the report\'s word for', b.unproved.map(x => say(x.includes(' ') ? x : 'row ' + x))), ...info('Sentences that say more than their source', over), ...(fought.length ? info('Counted conflicts', fought) : ['Counted conflicts: none']), ...info('Disagreements the report names that do not count', uncounted), ...info('Disagreements the auditor found that do not count', dropped), ...info('Sources counted as fewer', b.notes.filter(n => /circle|same wording/.test(n)).map(say)), ...info('Claim numbers that stand for two facts, counted apart', twins), ...info('Origins taken from the notes', stood.filter(n => bare.has(n)))];
  if (contradicted) return none(CONTRADICTS, more);
  if (points.length) { console.log(['Points to correct:', ...points.map((p, i) => `${i + 1}. ${p.replace(/\s+/g, ' ')}`)].join('\n')); return 3; }
  if (!b.badge) throw new Error('nothing was counted');
  // With neither a record nor "Search" lines, for this pass or an earlier one, all sources count as found by one search: no question above 50 %.
  const passes = [{ record: !!o.record, searches: searches.length > 0 }, ...earlier];
  const badge = passes.some(p => !p.record && !p.searches) ? score({ ...b.ledger, sources: b.ledger.sources.map(s => ({ ...s, search: ['one'] })) }) : b.badge;
  return finish(line(badge) + (passes.some(p => !p.record) ? ' \u00b7 completeness estimated' : ''), more, badge);
}

let tmp = null;
try {
  const o = arguments_(process.argv.slice(2));
  tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'count-'));
  process.exitCode = count(o, tmp);
} catch (e) {
  process.stderr.write('count: ' + e.message + '\n');
  console.log('Research badge: none (the counting script could not run)');
  process.exitCode = 2;
} finally {
  if (tmp) fs.rmSync(tmp, { recursive: true, force: true });
}
