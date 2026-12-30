#!/usr/bin/env node
'use strict';
// finish-check.js: reads one finished answer and lists what is formally wrong with it. No model, no network, writes nothing.
// Usage: node finish-check.js <answer.md> [--notes <notes.md>] [--notice <path it must have>] [--json]      exit 0 = clean, 1 = faults, 2 = cannot run
//        node finish-check.js <answer.md> --facts <facts.json> --line     prints the "Could not extract:" line, built from the run's facts, for the caller to put in the answer
// facts.json (what really happened in the run, not the researcher's word): { "failed": [{ "url", "reason" }], "leftOut": [{ "source", "what" }] }
// It proves form, not truth: a clean answer can still be wrong.
const fs = require('fs');

const FIELDS = ['Research badge', 'Wanted', 'Also missing', 'Supplied', 'No original source found', 'Badge', 'Asks', 'STATUS', 'Refused', 'RESEARCH ANSWER', 'Answer', 'Assumed', 'Read as', 'As of', 'Confidence', 'Claims', 'Conflicts', 'Could not extract', 'Not checked against the page', 'Not checked', 'Covered', 'Stopped because', 'Next', 'Source notes', 'Fetched', 'Calls', 'Suspicious content'];
// "Grade basis:" is the gate's label for what stood beside a grade it took out. It ends a field only as written here, at the start of its line: dressed or in other case it is text like any other.
const LABEL = new RegExp('^(?:[*_]{0,3}(' + FIELDS.join('|') + ')\\b(?: ?\\([^)]*\\))?[*_]{0,3}(?::[*_]{0,3}|$)|(Grade basis):)');
const WORDS = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12 };
// Addresses in running text, one rule for every reader: closing punctuation is not part of one, a closing bracket only if it has its opening one. One over 2,000 characters is not read.
const ADDRESS = /(?:https?:\/\/|www\.|\b(?:[a-z0-9-]+\.)+[a-z]{2,}(?::\d+)?\/)(?:\([^\s<>"'`|()]*\)|\[[^\s<>"'`|\[\]]*\]|[^\s<>"'`|()\[\]])*/gi;
function trimUrl(u) {
  if (u.length > 2000) return '';
  const over = (open, shut) => u.split(shut).length - u.split(open).length; let n = u.length, round = over('(', ')'), square = over('[', ']');
  for (; n; n--) { const c = u[n - 1]; if (c === ')' && round > 0) round--; else if (c === ']' && square > 0) square--; else if (!'.,;:!?}*>"\'`'.includes(c)) break; }
  return u.slice(0, n);
}
const UNIT = /^\s?-?(%|percent|per cent|s\b|ms\b|sec|min|hours?\b|h\b|days?\b|weeks?\b|months?\b|years?\b|[kMGT]?(?:J|W|Wh|eV|Pa|Hz)\b|°|K\b|sigma|σ|patients?\b|people\b|adults?\b|children\b|participants?\b|m?g\b|kg\b|[cmk]?m\b|million|billion|trillion|times\b|x\b|fold\b)/i;
const ABSENCE = [
  /\b(?:page|paper|article|abstract|source|site|record|label|report|document)s?\b[^.;|\n]{0,50}\b(?:does not|doesn't|do not|don't|did not|didn't|never|nowhere)\s+(?:\w+\s+)?(?:mention|say|state|give|contain|show|include|report|list|name)/i,
  /\b(?:not|nothing|none|no\s[^.;|\n]{1,60})\s(?:is\s|are\s|was\s|were\s)?(?:on|in) the (?:page|paper|article|abstract|record|label)\b/i,
  /\bis(?:n't| not) on the page\b/i];
const FINE = /\babstracts?\b|\bpages? (?:that )?(?:I|we) (?:could|did|was able to) (?:open|read)|\b(?:pages|sources) (?:that )?(?:I|we) (?:read|opened)\b|\bany (?:page|source|paper) (?:that )?(?:I|we) (?:read|opened)\b|\b(?:I|we) (?:did not|didn['\u2019]t) (?:read|open|find) (?:a|any) (?:page|source|paper)\b|\b(?:I|we) read (?:that|this|it) only in\b|\bwhich (?:side |one |of them )?is right\b/i;      // an abstract is read whole; a limit the writer states himself
const READ = /\[via (?:fetch|pdf_text|lit_|fda_|ct_)/i;
// Words that say more than one row can: [in the answer, what a cited row must have]. Set 8 (2026-12-28): 4 of its 8 judged errors, and 4 false alarms in 16 answers; so a hint, never a fault.
const SWEEP = [[/\b(?:the only|only one|the one)\b(?! hand\b)/i, /\b(?:only|sole|the one)\b/i], [/\bboth\b/i, /\bboth\b/i], [/\bmost\b(?= (?:\w+ )?(?:\w+s|people|of)\b)|\bmajority\b/i, /\b(?:most|majority)\b/i], [/\bthe first\b|\bfirst (?:linked|named|used)\b/i, /\bfirst\b/i]];
const OWN_SUM = /\b(?:calculated|computed|worked out|my arithmetic|own arithmetic)\b/i;
const FETCH_SAID = /\b(?:the )?(?:fetch(?:ed (?:text|excerpt|part|page))?|excerpt|summary|extracted text|text (?:I|we) read|search result)s?\b[^.;|\n]{0,60}\b(?:did not|didn't|does not|doesn't)\s(?:show|return|carry|include)/i;
const SEARCH_ONLY = /(?:^\W*|summary\b[^:|]*:\s*(?:(?:from|reported in|per)\s+)?(?:(?:a|the)\s+)?)search (?:result|snippet|summar)|as summari[sz]ed in search|\(search (?:result|snippet|summar\w*)(?: only)?\)|confidence:[^|]*(?:search only|\((?:value from a )?search (?:result|snippet|summar))/i;

function sections(text) {
  const out = {}; let now = null;
  for (const line of text.replace(/\r/g, '').split('\n')) {
    const m = LABEL.exec(line);
    if (m) { now = m[1] || m[2]; out[now] = (out[now] ? out[now] + '\n' : '') + line.slice(m[0].length); }
    else if (now) out[now] += '\n' + line;
  }
  return out;
}

// Things with digits that are not figures: links, DOIs, arXiv numbers, names such as K2-18b or 7-X, dates, HTTP codes.
const MONTH = '(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\\.?';
const NOISE = [/https?:\/\/\S+/g, /\b\d{2}(?:\.\d+)?\s?%\s?(?:CIs?|CrI|confidence (?:interval|limit|level)s?|credible intervals?|uncertainty intervals?|prediction intervals?)\b/gi, /\b10\.\d{4,}\/\S+/g, /\b(?:arxiv:?\s?)?\d{4}\.\d{4,5}(?:v\d+)?\b/gi, /\[[\d,\s-]+\]/g, /\b(?:rows?|claims?)\s\d+(?:\s?(?:,|and|to|-)\s?\d+)*/gi,
  new RegExp('\\b\\d{1,2}(?:st|nd|rd|th)?(?:\\s?-\\s?\\d{1,2})?\\s' + MONTH + '\\b(?:\\s\\d{4})?', 'gi'), new RegExp('\\b' + MONTH + '\\s\\d{1,2}(?:st|nd|rd|th)?\\b(?:,?\\s\\d{4})?', 'gi'), /\b\d{4}-\d{2}(?:-\d{2})?\b/g, /\b\d{1,2}[-/]\d{1,2}[-/]\d{2,4}\b/g,
  /\b(?:HTTP|error|status|code)\s?[1-5]\d\d\b/gi, /\b(?:40[0-9]|429|50[0-4])\b(?=\s?(?:\)|error|forbidden|not found|,|;|$))/gi];
const NAMES = /(?<![\w.])(?:[A-Za-z]+-?\d[\w-]*|\d+-(?!(?:s|h|d|m)\b)[A-Za-z]{1,2}\b(?!\w))/g;      // letters first (K2-18b, CO2, D3), or a number tied to one or two letters (7-X)

// all = true keeps every number (rows); false keeps those worth checking (Answer): decimals, numbers above 12, small ones with a unit.
function figures(text, all) {
  let t = text; for (const re of NOISE) t = t.replace(re, ' ');
  t = t.replace(NAMES, ' ').replace(/(?<![\d.])\d{1,3}(?:[,\u00a0\u202f\u2009 ]\d{3})+(?:[\u00a0\u202f\u2009 ]?\d{1,4}(?![\d]))?/g, m => m.replace(/[^\d]/g, ''))
    .replace(/\b(one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve)\b/gi, w => WORDS[w.toLowerCase()]);
  const found = new Set();
  for (const m of t.matchAll(/(?<![\w.])\d+(?:\.\d+)?/g)) {
    const n = Number(m[0]), after = t.slice(m.index + m[0].length), whole = !m[0].includes('.');
    if (!all && whole && n >= 1900 && n <= 2100 && !UNIT.test(after)) continue;
    if (!all && whole && n <= 12 && !UNIT.test(after)) continue;
    found.add(m[0].replace(/^0+(?=\d)/, '').replace(/(\.\d*?)0+$/, '$1').replace(/\.$/, ''));
  }
  return found;
}
// The same digits at another power of ten are the same figure, from 4 digits up.
const digits = f => f.replace('.', '').replace(/^0+/, '').replace(/0+$/, '');
const holds = (set, f) => set.has(f) || (digits(f).length >= 4 && [...set].some(x => digits(x) === digits(f)));

function rowsOf(claims) {
  const rows = new Map(); let now = null;
  for (const line of (claims || '').split('\n')) {
    const m = /^\s*(\d{1,3})\.\s+(.*)$/.exec(line);
    if (m) { now = Number(m[1]); rows.set(now, m[2]); } else if (now !== null && line.trim()) rows.set(now, rows.get(now) + ' ' + line.trim());
  }
  return rows;
}

// The numbers that stand twice before a row: the second row would hide the first.
const twice = claims => { const seen = new Set(), out = new Set(); for (const line of (claims || '').split('\n')) { const m = /^\s*(\d{1,3})\.\s+/.exec(line); if (m) (seen.has(+m[1]) ? out : seen).add(+m[1]); } return [...out]; };
const place = url => String(url).replace(/^https?:\/\//i, '').replace(/^www\./i, '').replace(/[?#].*$/, '').replace(/\/+$/, '').toLowerCase().replace(/^([^\/:]*[^\/:.])\.(?=[\/:]|$)/, '$1');
const short = s => { const t = s.replace(/\s+/g, ' ').trim(); return t.length > 90 ? t.slice(0, 87) + '...' : t; };

// One line for the reader, from the run's facts, so that nothing depends on the researcher remembering it.
function extractLine(facts) {
  const by = new Map(), put = (k, v) => by.set(k, [...new Set([...(by.get(k) || []), String(v).replace(/[\r\n|]+/g, ' ').slice(0, 160)])]);
  const shown = u => String(u).replace(/^https?:\/\//i, '').replace(/#.*$/, '').replace(/[\s|;]+/g, ' ').slice(0, 200);          // the query stays: without it, it is another page
  for (const f of (facts && facts.failed) || []) put(shown(f.url), 'not opened (' + (f.reason || 'no reason given') + ')');
  for (const l of (facts && facts.leftOut) || []) put(shown(l.source), l.what);
  return 'Could not extract: ' + ([...by].map(([k, v]) => k + ': ' + v.join(', ')).join('; ') || 'no failed page or PDF in the record of this run (journal databases and cut-off pages are not checked; pictures are not read)');
}

// notesName = the file the notes were read from, for the message.
function check(answer, notes, notesName = 'notes.md') {
  const faults = [], add = (code, text) => faults.push({ code, text });
  const s = sections(answer);
  if (/^\s*(BLOCKED|ERROR)/.test(s.STATUS || '')) return faults;
  for (const f of ['STATUS', 'Answer', 'Claims', 'Not checked', 'Fetched']) if (s[f] === undefined) add('FIELD', `The line "${f}:" is missing.`);
  // Without the label "Claims:", numbered lines that carry a link are the rows.
  const claims = s.Claims !== undefined ? s.Claims : answer.replace(/\r/g, '').split('\n').filter(l => /^\s*\d{1,3}\.\s.*\burl:/i.test(l)).join('\n');
  const rows = rowsOf(claims), figs = new Map([...rows].map(([n, r]) => [n, figures(r, true)]));
  const link = (n, seen = []) => { const r = rows.get(n) || '', to = /url:\s*(?:same\s)?(?:as|see|=)?\s*(?:row|claim)?\s*#?(\d{1,3})\b/i.exec(r); if (to && !seen.includes(n)) return link(Number(to[1]), [...seen, n]); const u = (/url:\s*(https?:\S+)/i.exec(r) || [])[1]; return u && trimUrl(u.replace(/\|+$/, '')); };

  for (const n of twice(claims)) add('TWICE', `Row number ${n} stands twice under "Claims:". Give each row its own number.`);

  // Answer: numbers in brackets, figures beside them. A sentence ends at its last bracket.
  for (const sentence of (s.Answer || '').split(/(?<=[.!?](?:\s?\[[\d,\s-]+\])*)\s+(?=[A-Z(\d"])|\n+/)) {
    const refs = [...sentence.matchAll(/\[([\d,\s-]+)\]/g)].flatMap(m => m[1].split(',').flatMap(p => { const [a, b] = p.split('-').map(Number); return b ? Array.from({ length: Math.min(b - a + 1, 30) }, (_, i) => a + i) : [a]; })).filter(Boolean);
    for (const r of new Set(refs)) if (!rows.has(r)) add('ROW', `[${r}] in "Answer:" has no row ${r}.`);
    const known = refs.filter(r => rows.has(r));
    const own = sentence.replace(/"[^"\n]*"/g, '""'), sweep = known.length && SWEEP.map(([word, row]) => [word.exec(own), row]).find(([m, row]) => m && !known.some(n => row.test(rows.get(n))));
    if (sweep) add('SWEEP', `"${sweep[0][0]}" cites [${[...new Set(known)].join('][')}], and ${new Set(known).size > 1 ? 'none of these rows says' : 'row ' + known[0] + ' does not say'} it: "${short(sentence)}"`);
    if (!OWN_SUM.test(sentence)) for (const f of figures(sentence)) {
      const holders = [...figs].filter(([, set]) => holds(set, f)).map(([n]) => n);
      if (!holders.length) add('FIGURE', `The figure ${f} in "Answer:" is in no row: "${short(sentence)}"`);
      else if (known.length && !holders.some(h => known.includes(h))) add('NUMBER', `The figure ${f} cites [${[...new Set(known)].join('][')}] but stands in row ${holders.join(', ')}: "${short(sentence)}"`);
    }
  }

  for (const field of ['Covered']) for (const f of figures((s[field] || '').replace(/search (?:result|snippet|summary)[^.;\n]*/gi, ' '))) if (![...figs.values()].some(set => holds(set, f))) add('FIGURE', `The figure ${f} in "${field}:" is in no row.`);

  // Rows: a source, a quote or summary, a page that was opened.
  const opened = (s.Fetched || '').toLowerCase().replace(/www\./g, '');
  const paper = u => (/arxiv\.org\/(?:abs|pdf|html)\/([\w.\/-]+?)(?:v\d+)?(?:\.pdf)?$/i.exec(u) || [])[1];
  for (const [n, r] of rows) {
    const url = link(n);
    if (!url) add('SOURCE', `Row ${n} has no link.`);
    else if (s.Fetched !== undefined && !/\b(?:lit|fda|ct)_/i.test(r) && !opened.includes(place(url)) && !(paper(place(url)) && opened.includes(paper(place(url))))) add('OPENED', `Row ${n} cites ${place(url)}, which is not under "Fetched:".`);
    if (!/quote[^:|]*:|summary(?::| \()/i.test(r)) add('QUOTE', `Row ${n} has neither a quote nor a summary.`);
    if (/summary:\s*search (?:result|snippet|summar\w*)[^|]*\(not (?:read|fetched)/i.test(r) || (SEARCH_ONLY.test(r) && !/quote[^:|]*:\s*["\u201c]/i.test(r))) add('SEARCH', `Row ${n} rests on a search result only: read a page for it, or move it to "Not checked".`);
  }

  // Wording: nobody saw the whole page.
  for (const f of ['Answer', 'Claims', 'Conflicts', 'Not checked', 'Could not extract', 'Covered']) for (const part of (s[f] || '').replace(/"[^"\n]*"/g, '""').split(/(?<=[.;|])\s|\n/))
    if (ABSENCE.some(re => re.test(part)) && !FETCH_SAID.test(part) && !FINE.test(part)) add('ABSENT', `"${f}:" says a page lacks something: "${short(part)}". Say the fetch did not show it, or ask the page once more.`);

  // Asks in the notes: each ends as answered or gap; a gap is told to the reader.
  if (notes) {
    const state = new Map();
    for (const m of notes.replace(/\r/g, '').matchAll(/^\W*(A\d+)\s+(open|added|answered|gap)\b(.*)$/gim)) state.set(m[1].toUpperCase(), m[2].toLowerCase());
    const open = [...state].filter(([, v]) => v === 'open' || v === 'added').map(([k]) => k), gaps = [...state].filter(([, v]) => v === 'gap').map(([k]) => k);
    if (open.length) add('ASK', `${notesName} has no closing line for ${open.join(', ')}. Add there ${open.length > 1 ? 'one line for each, like ' : ''}"${open[0]} answered: facts F1,F2 | new: yes" or "${open[0]} gap: <what you tried>"`);
    if (gaps.length && !/PARTIAL/.test(s.STATUS)) add('ASK', `The notes have a gap (${gaps.join(', ')}) but STATUS is not PARTIAL.`);
  }

  return faults;
}

// What stayed open after the last round, in words, for the reader of the answer. Nothing open = no line.
const KINDS = { TWICE: 'a row number stands twice', FIELD: 'a line of the format is missing', ROW: 'source number without a row', NUMBER: 'figure cites another row', FIGURE: 'figure in no row', SOURCE: 'row without a link', OPENED: 'row cites a page not listed as opened', QUOTE: 'row without a quote', SEARCH: 'row rests on a search result only', ABSENT: 'says a page lacks something', ASK: 'part of the question left open' };
function openLine(faults) {
  const n = new Map(); for (const f of faults) n.set(f.code, (n.get(f.code) || 0) + 1);
  return faults.length ? 'Formal checks still open: ' + faults.length + ' (' + [...n].map(([k, c]) => (KINDS[k] || k) + (c > 1 ? ' x' + c : '')).join('; ') + ')' : null;
}

module.exports = { openLine, check, extractLine, figures, sections, rowsOf, twice, trimUrl, ADDRESS };

if (require.main === module) {
  const a = process.argv.slice(2), opt = k => { const i = a.indexOf(k); return i < 0 ? null : a.splice(i, 2)[1]; };
  const json = a.includes('--json') && a.splice(a.indexOf('--json'), 1).length > 0;
  const notes = opt('--notes'), facts = opt('--facts'), notice = opt('--notice'), line = a.includes('--line') && a.splice(a.indexOf('--line'), 1).length > 0;
  let faults;
  try {
    if (a.length !== 1) throw new Error('usage: finish-check.js <answer.md> [--notes <file>] [--notice <path>] [--json] | --facts <file> --line');
    if (line) { process.stdout.write(extractLine(JSON.parse(fs.readFileSync(facts, 'utf8'))) + '\n'); process.exit(0); }
    faults = check(fs.readFileSync(a[0], 'utf8'), notes && fs.readFileSync(notes, 'utf8'), notes ? require('path').basename(notes) : undefined);
    if (notice && !fs.existsSync(notice)) faults.push({ code: 'NOTICE', text: `The notice is missing: write ${notice}` });
  } catch (e) { process.stderr.write('finish-check: ' + e.message + '\n'); process.exit(2); }
  process.stdout.write(json ? JSON.stringify(faults) + '\n' : faults.map(f => f.code + ': ' + f.text).join('\n') + (faults.length ? '\n' : 'clean\n'));
  process.exit(faults.length ? 1 : 0);
}
