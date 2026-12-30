#!/usr/bin/env node
'use strict';
// bridge.js : from finished research to the research badge. No model, no network, no packages.
// The researcher keeps ledger.md beside its answers and only ever ADDS to it; every pass has its own part:
//   ## answer.md 2026-12-27
//   A1 essential: Which lines have long-term support today?
//   S1 tier 1, origin Node.js project: https://nodejs.org/en/about/releases/
//   C1 A1 key: rows 1 3
//   C5 A2 minor: a fact the answer states without a row: rows none   <- it counts with 0 points, and is no fault
//   ## answer-2.md 2026-12-29                      <- going deeper: same questions, same claims, more sources
//   S2 tier 2, origin endoflife.date: https://endoflife.date/nodejs
//   C1: rows 2, against 4, settled: row 4 is a page from 2024
//   C1: S2 from S1                               <- this page has the fact from that page; the script follows the trail
//   W1 for A2: Bridge survey 2025 | https://doi.org/10.1000/x | paywall       <- a paper we may not open; the person who asked may be able to
//   P1 https://...: by the City Works Office; own measurement                  <- P and L lines are notes for the research auditor: the script does not read them
// Where an audit.md stands beside an answer, its S, C and X lines count instead of those of ledger.md (audit.js).
// "rows" are the numbered claims of that part's own answer; each has one page and one quote. The script takes from the run record what no one has to be believed about:
// was the page opened, was the quote found on it, in which order, by which search. The saved record of a pass keeps that for later passes, when the old record is gone:
// the caller keeps it in a place of its own; a ledger.json in the topic folder serves only tests and the command line.
const fs = require('fs'), path = require('path');
const near = f => require([__dirname, path.join(__dirname, '..')].map(d => path.join(d, f)).find(fs.existsSync)), { count, sources, sections, claimsOf, papersOf, claimRows, twice, place, hash, trimUrl, ADDRESS } = near('badge-data.js'), { score, line, svg } = require('./score.js'), { merge, side, where, holds, GATE } = require('./audit.js');
// On these sites many authors publish, so the same site is not the same origin. The second line: the big publishers.
const HOSTS = /^(?:arxiv|biorxiv|medrxiv|doi|github|gitlab|medium|reddit|stackoverflow|stackexchange|youtube|substack|wordpress|blogspot|europepmc|researchgate|ssrn|zenodo|archive|nature|science|sciencedirect|springer|springeropen|biomedcentral|wiley|tandfonline|sagepub|oup|cambridge|plos|frontiersin|mdpi|pnas|bmj|nejm|thelancet|jamanetwork|cell|ieee|acm|acs|rsc|iop|aps|aip|cochranelibrary|jstor|semanticscholar|osf)\.|^nih\.gov$/;
// The owner of a site is named by its last two labels, by three under these real two-part endings.
const TWO = /\.(?:(?:co|com|net|org|gov|edu|ac)\.(?:uk|au|jp|nz|br|in|kr|cn|mx|za|sg|tr|il|ar|hk|tw|id|th|my|ph|vn|ua|pk|eg|sa|ng|ke|pl)|(?:go|or|ne)\.(?:jp|kr|id|th|ke)|gob\.(?:mx|ar|pe|es)|govt\.nz|gc\.ca|gouv\.fr|(?:me|ltd|nhs)\.uk|(?:co|or)\.at|(?:ac|edu|gov)\.[a-z]{2})$/;
const site = p => { const h = p.split(/[\/?]/)[0].split(':')[0]; return h.split('.').slice(TWO.test(h) ? -3 : -2).join('.'); };
// One document under several addresses has the same arXiv number, DOI or PMC number in them.
const documents = p => [[/(?:arxiv\.org\/(?:abs|pdf|html|format)\/|10\.48550\/arxiv\.)(\d{4}\.\d{4,5}|[a-z-]+(?:\.[a-z]{2})?\/\d{7})/, 'arxiv '], [/\b(10\.(?!48550\/)\d{4,9}\/[^?&#]+?)(?:\.pdf|\/(?:full|pdf|abstract|epdf|html|meta))*(?=$|[?&#])/, 'doi '], [/(?:\bpmc|article\/pmc\/)(\d{3,})/, 'pmc ']].flatMap(([re, kind]) => { const m = re.exec(p); return m ? [kind + (m[1].startsWith('10.1101/') ? m[1].replace(/(?:v\d+)?(?:\.full|\.abstract)?$/, '') : m[1])] : []; });      // 10.1101: preprints, with a version
const INCOMPLETE = 'its list of sources is not complete';
// Search results of the evidence tools count as searches like WebSearch. A paper they name by its PMC id has that address.
const SEARCH = /^WebSearch$|(?:^|__)(?:lit|ct)_search$/, TOOL = /^WebSearch$|(?:^|__)(?:lit|fda|ct)_\w+$/;
// Title and reason of a wanted paper are free text: an address in them was never checked, so it goes.
const free = s => s.replace(ADDRESS, '').replace(/\s+/g, ' ').trim();
const told = e => e.text.replace(/full text: (PMC\d+)/g, '$& https://europepmc.org/article/PMC/$1');
// Addresses this run tried to open, or that a search or an evidence tool returned (a DOI also bare). The text of a web page counts for nothing: a page could name any address. Nor does a tool's echo of the question.
function addresses(events) {
  const urls = new Set(), dois = new Set();
  for (const e of events) {
    if (e.name === 'WebFetch' && e.input.url) urls.add(place(e.input.url));
    if (/lit_fulltext(_find)?$/.test(e.name) && e.input.pmcid) urls.add(place('https://europepmc.org/article/PMC/' + e.input.pmcid));
    if (!TOOL.test(e.name) || e.err) continue;
    let t = told(e).replace(/^Web search results for query:.*$/m, ' '); if (e.input.text) t = t.split(String(e.input.text)).join(' ');
    for (const u of t.match(/https?:\/\/[^\s<>"'`|\\]+/g) || []) urls.add(place(trimUrl(u)));
    for (const d of t.match(/\b10\.\d{4,9}\/[^\s<>"'`|\\]+/g) || []) dois.add(trimUrl(d).toLowerCase());
  }
  return url => { const d = /^https:\/\/(?:dx\.)?doi\.org\/(10\..+)$/i.exec(url); return urls.has(place(url)) || !!d && dois.has(trimUrl(d[1]).toLowerCase()); };
}

// The reason after "settled:" and "wrong:" begins with the row that shows it; marks before it do not matter. Nothing else settles anything.
// A reason that says the matter is open settles nothing.
const OPEN = /\b(?:is|are|still|stays?|remains?)\s+(?:not\s+)?(?:still\s+)?(?:open|unresolved|undecided|unclear|unknown|uncertain|unsettled|disputed|debated|clear|known|resolved|settled)\b|\b(?:unresolved|undecided)\b|(?<!\b(?:was|were)\s)\bnot\s+(?:clear|known|resolved|settled)\b|\buncertain which\b|\bstill\s+(?:disagree|differ|debate)\w*|\b(?:has|have)\s+not\s+been\s+(?:resolved|settled|decided|explained)|\bno\s+(?:page|source|row)\s+(?:shows?|says?|explains?)|\b(?:does|do)\s+not\s+(?:explain|show|say)\b|\bcannot\s+be\s+(?:determined|decided|settled|resolved)|\b(?:unclear|unknown|unexplained)\s*(?:$|[.;,)])|\b(?:reason|cause|why|which)\b[^.;]{0,40}\b(?:unclear|unknown|unexplained)\b|\b(?:do|does)n['\u2019]t\s+(?:explain|show|say)\b|\bneither\b(?![^.;]*\b(?:is|are)\s+(?:wrong|false)\b)/i, SURE = /\b(?:is|are)\s+(?:clear|known|resolved|settled|not\s+(?:open|unresolved|unclear|unknown|uncertain|disputed|debated))\b/gi;
// Does this "X none" answer the remark of that earlier report? It begins with the report's name and one of four grounds, the ones the auditor's rules know: "answer-2.md: different things: ...". Other words close nothing: a list of reasons that do not count would never be complete.
const GROUNDS = ['different things', 'small gap', 'older figure', 'less exact'];
const closes = (said, a) => { const m = /^[^\p{L}\p{N}]*(answer(?:-\d+)?\.md)[^\p{L}\p{N}:]*:[^\p{L}\p{N}]*(.+)$/iu.exec(said); return !!m && m[1].toLowerCase() === a && new RegExp('^(?:' + GROUNDS.join('|') + ')[^\\p{L}\\p{N}:]*:.*\\p{L}', 'iu').test(m[2].replace(/\s+/g, ' ')); };
const shown = (s, wrong) => /(?:^|[,;]\s*)(?:settled|wrong)\s*:/i.test(s) || !wrong && OPEN.test(s.replace(SURE, ' ')) ? null : (/^[^\p{L}\p{N}]*rows?[^\p{L}\p{N}]*(\d+)/iu.exec(s) || [])[1];
// Not through bad(): the line was read, and what it says against the claim must stay. own = a line that was read: once its pass has ended it stays.
const stays = (c, at) => { const ids = c.against.filter(x => x.startsWith(at.part + '#')), n = (ids.length ? ids : c.against).map(x => x.split('#')[1]); return { own: true, sc: true, stays: c.id, part: at.part, text: `Ledger line ${at.line}: Leave "${at.word}:" out if no page shows which side is right. ${c.id} stays ${at.word === 'wrong' ? 'as it was' : 'open'}: "${at.word}:" counts only when it begins with a row of this answer${at.word === 'wrong' ? '' : ', its quote found on its page,'} that shows it, like "${c.id}: against ${n.join(' ')}, ${at.word}: row <number> <what that row shows>".` }; };

// Claim words that name a disagreement. And: can a line shown in a message be read there? Only then is it shown.
// "risk differs by age" is a finding, "sources disagree" is not.
const DISPUTE = /\b(?:sources?|pages?|rows?|sites?|papers?|studies|reports?|authors?)\b[^.;:,]{0,30}\b(?:disagree\w*|differ|contradict\w*|conflict(?!\s+of\s+interest))\b|\b(?:disagrees?|disputes|refutes|contradicts|inconsistent)\b|\b(?:estimates|figures|counts|numbers|values|dates|results)\s+(?:differ|conflict)\b(?!\s+(?:by|with|between|across))|\b(?:disagreement|contradiction|conflict)\s+(?:between|among|of)\s+(?:the\s+)?(?:\w+\s+)?(?:sources?|pages?|rows?|sites?|papers?|studies|reports?)\b/i;
const reads = (s, before = '') => !parse('## answer.md\n' + before + s).faults.some(f => /^Ledger line \d+: (?!S\d+ has no S line)/.test(f.text));

const COMMON = /^(?:.{1,2}|the|and|for|universit\w+|institut\w*|national|international|federal|state|city|world|global|american|british|european|royal|offices?|bureau|agency|department|ministry|cent(?:er|re)|school|college|hospital|museum|society|association|foundation|council|committee|commission|organi[sz]ation|journal|press|health|medicine|science|sciences|nature|data|news|times|post|today|guardian|research|stat\w*|laborator\w+|lab|library|page|services?)$/i;
// Who a fact comes from, as names are compared: without years, "et al." and words for the kind of work; of two surnames the first. Initials stay (Lee IM and Lee DC are two people); build() joins them with the bare surname. null = it names nobody.
function who(said) {
  if (/^unknown\b/i.test(said)) return 'unknown';
  // A remark in brackets goes. "Riess and Yuan" and "Riess, Yuan" are Riess, "Food and Drug Administration" stays; initials after a surname go. A web address is a name in small letters.
  const n = (/\p{L}/u.test(said.replace(/\([^()]*\)/g, '')) ? said.replace(/\([^()]*\)/g, ' ') : said).replace(/\s*[,;|]\s*url\b[\s:]*$/i, '').replace(/\bet al\b\.?|\b(?:19|20)\d\d[a-z]?\b|\b(?:study|studies|review|paper|article|cohort|trial|authors?|team|group|collaboration|meta[- ]?analys[ie]s|systematic|researchers?|the|original|first|web ?site|web ?page|home ?page)\b/gi, ' ').replace(/\s+/g, ' ').replace(/^ |[\s.,;:!?]+$/g, '')
    .replace(/^(\p{Lu}[\p{Ll}'\u2019-][\p{L}'\u2019-]*(?: \p{Lu}(?:\.?-?\p{Lu}){0,2}\.?){0,3})(?:,.*| (?:and|&) \p{Lu}[\p{L}'\u2019.-]*(?: \p{Lu}(?:\.?-?\p{Lu}){0,2}\.?)?)$/u, '$1').replace(/^([^\s,&]+),.*$/, '$1')
    .replace(/^(\p{Lu}[\p{Ll}'\u2019-][\p{L}'\u2019-]*)((?: \p{Lu}(?:\.?-?\p{Lu}){0,2}\.?){1,3})$/u, (x, a, b) => a + ' ' + b.replace(/[^\p{L}]/gu, ''));
  return /\p{L}/u.test(n.replace(/\b(?:PMID|PMCID|DOI)\b[\s:]*\S*/gi, '')) && (!/\p{sc=Latin}/u.test(n) || /\p{Lu}|[a-z0-9-]+\.[a-z]{2,}$/u.test(n)) ? n.toLowerCase() : null;
}

// The numbers of a list like "3, 5 and 7-9"; and the rows a text names: "row 3", "rows 2, 3", "claims 3-5" (the claim rows of the answer), "[4]".
const spread = list => [...list.matchAll(/(\d+)(?:\s*[-\u2013]\s*(\d+))?/g)].flatMap(([, a, b = a]) => b - a > 0 && b - a < 40 ? Array.from({ length: b - a + 1 }, (_, i) => +a + i) : [+a]).map(String);
const named = s => [...new Set([...s.matchAll(/(?:\b(?:rows?|claims?)\s+|\[)(\d{1,3}(?:(?:\s*[,&\u2013-]\s*|\s+(?:and|against|vs\.?|versus)\s+)(?:rows?\s+)?\d{1,3}(?!\d|\.\d|,\d{3}))*)/gi)].flatMap(m => spread(m[1].replace(/\s+(?:against|vs\.?|versus)\s+/gi, ', '))))];
// Disagreements "Conflicts:" names with their rows and no claim has: its numbered items, else its sentences, each with a word of disagreement and two rows or more. A claim has it with one of them under rows, another under against.
const CLASH = /\b(?:against|disagree\w*|differ(?:s|ed)?|versus|vs|contradict\w*|conflict\w*)\b/i, SENTENCE = /(?<=[.!?])(?<!\b(?:vs|al|cf)\.)\s+(?=[\p{Lu}(\[])|\n+/u;
// These words name a disagreement only where the clause does not also say that both fit.
const UNLIKE = /\b(?:inconsisten\w*|different\s+(?:figures|values|numbers|results|dates|amounts))\b/i, CALM = /\b(?:agrees?|fits?|consistent|(?:for|of|in|from) (?:two )?different)\b/i, clashes = s => CLASH.test(s) || UNLIKE.test(s) && !CALM.test(s);
const ITEM = /(?<!\S)(?=\((?:\d{1,2}|[a-h])\)\s)|(?<=\n)(?=[ \t]*(?:[-*]|\d{1,2}[.)])\s)/;
// "do not conflict", "not a contradiction" say the opposite and are taken out first.
const CLEAR = /(?:\b(?:not|never|without|nor|no)|n[\'\u2019]t)\s+(?:\w+\s+)?(?:disagree\w*|differ(?:s|ed)?|contradict\w*|conflict\w*|inconsisten\w*|different\s+(?:figures|values|numbers|results|dates|amounts))|\bconflicts? of interests?\b/gi;
// One single row with one of these verbs, unless the sentence says no; and where a clause ends.
const ONE = /\b(?:disagrees|contradicts|conflicts)\b/i, NO = /\b(?:no|none|nothing|nobody|neither|not|never)\b[^,;:]{0,40}?\b(?:disagrees|contradicts|conflicts)\b|\b(?:disagrees|contradicts|conflicts)\s+(?:with\s+)?(?:no|none|nothing)\b/i, CLAUSE = new RegExp(SENTENCE.source + '|;', 'u');
// covered: a claim has these rows as a disagreement. held: the row stands in a claim that has an "against".
function seenBy(answer, claims) {
  const at = n => answer + '#' + n;
  return { covered: rows => claims.some(c => rows.some(a => c.rows.includes(at(a)) && rows.some(b => b !== a && c.against.includes(at(b))))), held: n => claims.some(c => c.against.length && [...c.rows, ...c.against, ...c.named].includes(at(n))) };
}
// What "Conflicts:" names and the auditor has to answer, by its rows: what apart() finds, and every item or sentence with two rows or more, also where the researcher calls it no conflict.
// No claim has a disagreement and neither gives anything: all rows of the line, [] = none is numbered.
function toAnswer(text, answer, has, claims) {
  if (NONE.test(text)) return [];
  const { covered, held } = seenBy(answer, claims), items = text.split(ITEM);
  const list = [...apart(text, answer, has, claims), ...(items.length > 1 ? items : text.split(SENTENCE)).map(u => named(u).filter(has)).filter(r => r.length > 1 && !covered(r) && !r.every(held))];
  if (!list.length && !claims.some(c => c.against.length)) list.push(named(text).filter(has));
  return list.filter((r, i) => !list.some((o, j) => j !== i && r.every(n => o.includes(n)) && (o.length > r.length || j < i))).sort((a, b) => a[0] - b[0]);
}
function apart(text, answer, has, claims) {
  text = text.replace(CLEAR, ' ');
  const items = text.split(ITEM), { covered, held } = seenBy(answer, claims);
  return (items.length > 1 ? items : text.split(SENTENCE)).flatMap(unit => {
    const rows = named(unit).filter(has), clauses = unit.split(CLAUSE); if (!clauses.some(clashes)) return [];
    // A clause with two rows of its own is covered by itself (one that also says they agree goes with its unit); else the unit with its rows. A single row must stand in a claim that has an "against".
    const two = clauses.filter(s => clashes(s) && !/\bagrees?\b/i.test(s)).map(s => named(s).filter(has)).filter(r => r.length > 1), open = two.length ? two.filter(r => !covered(r)) : rows.length > 1 && !covered(rows) ? [rows] : [];
    if (open.length) return open;
    const says = s => ONE.test(s) && !NO.test(s);
    return (rows.length === 1 ? (says(unit) ? [rows] : []) : clauses.filter(says).map(s => named(s).filter(has)).filter(r => r.length === 1)).filter(r => !held(r[0]));
  });
}

// A ledger line made plain before it is read: emphasis and bullets away, [1] and #1 are 1, <address> is the address, a remark in brackets after an address goes. Addresses themselves stay.
// Then the other usual shapes of a claim line, written as the one shape.
function plain(line) {
  const words = (t, f) => t.split(/(https?:\/\/[^\s<>|]+)/).map((s, i) => i % 2 ? s : f(s)).join('');
  let l = words(line.replace(/<(https?:\/\/[^\s<>]*)>/g, '$1'), s => s.replace(/\*+|`+|(?<![\p{L}\p{N}])_+|_+(?![\p{L}\p{N}])/gu, '')).replace(/(?:\*|__|`)+$/, '').trim().replace(/^(?:[-+\u2022]|\d{1,2}[.)])\s+/, '');
  if (/^[SW]\d/i.test(l)) l = l.replace(/(https?:\/\/\S+)\s+(?:\((?:[^()]|\([^()]*\))*\)|\[[^\[\]]*\])/g, '$1');
  l = words(l, s => s.replace(/\](?=\[\d)/g, '] ').replace(/\[(\d+(?:\s*[,&-]\s*\d+)*)\]/g, '$1').replace(/#(?=\d)/g, ''));
  return /^C\d/i.test(l) ? l.replace(/^(C\d+)\s*:\s*(?=A\d+\b)/i, '$1 ').replace(/^(C\d+)\s*\(\s*(A\d+)\s*[,;]?\s*([a-z]+)\s*\)\s*:?/i, '$1 $2 $3:').replace(/^(C\d+\s+A\d+)\s*,/i, '$1')
    .replace(/^(C\d+\s+A\d+\s+(?:key|minor|essential|supporting))(?:\s*[-\u2013\u2014]|(?=\s+(?:rows?|against)\b))/i, '$1:').replace(/^(C\d+)(?=\s+(?:rows?|against)\b)/i, '$1:')
    .replace(/\b(rows?|against)\s*:\s*(?=\d)/gi, '$1 ').replace(/\b((?:rows?|against)\s+(?:\d+\s*[,&+]\s*(?:and\s+)?)*\d+)\s+to\s+(?=\d)/gi, '$1-') : l;
}

// "against: none" says nothing. A remark in brackets after a row number or at the end goes only when it is one of these: the row confirms, or whose fact it is. Any other may say the opposite.
const NIL = /\bagainst\s*:?\s*none\b/gi, REMARK = /(?<=\d)\s*\([^()]*\)|\([^()]*\)(?=[\s.,;]*$)/g, KEPT = x => !/^\s*\(\s*(?:both\s+|all\s+)?(?:confirms?|confirmed|confirming|supports?|quote found|verbatim|calculated|primary|official)\s*\)$/i.test(x) && !/^\s*\((?!(?:NO|NOT|NONE|FALSE|WRONG|AGAINST|DEN\w+|DIFF\w+|OPPO\w+|REFUT\w+|CONTRA\w*|DISPUT\w+|REJECT\w*|UNSUPP\w*)\b)\p{Lu}{2,8}\)$/u.test(x) && !(/^[^\d]*$/.test(x) && /\b(?:one|same|single)\s+(?:origin|source|page|paper|author|site|data)\b/i.test(x) && !/\b(?:not|no|never|nor|but|except|however|although|than|instead|other|another|opposite|against|contra\w*|disagree\w*|differ\w*|den(?:y|ies)|wrong|false|reject\w*)\b|n['\u2019]t\b/i.test(x));

// A heading that opens a part, and a source line. audit.js reads both the same way.
const heading = l => /^#{2,}\s*(answer(?:-\d+)?\.md)\b\s*(\d{4}-\d\d-\d\d)?/i.exec(l), S_LINE = /^S(\d+)\s*[:.,]?\s*tier[\s-]*([1-3](?:\s?[,(]?\s?(?:[-\u2013\/&+,]|or|to|and)\s?[1-3]\b)*)(?!\d)(?:(?:(?!https?:).)*?,)?\s*origin\b\s*:?\s*(.+?)\s*[:,]\s*(https?:\/\/\S+)$/i;
// A line about sources or claims: with an audit file it is the auditor's business.
const ABOUT = /^[\W_]*(?:claim\s*\d|[sc]\d|against\b|rows?\s*\d|(?:(?:not\s+|un)?settled|wrong)\s*:)/i;

// off = lines that stay where they are and count for nothing: the S and C lines of a part without an audit, where another part has one. as = lines read under another claim number than they were written with (audit.js).
function parse(text, off, as) {
  const parts = [], wanted = new Map(), asks = new Map(), pages = new Map(), ids = new Map(), claims = new Map(), faults = [], trails = [], misplaced = [], defined = new Map(); let part = null;
  const free_ = () => 'C' + (Math.max(0, ...[...claims.keys()].map(k => +k.slice(1))) + 1);      // the next unused claim number
  text.replace(/\r/g, '').split('\n').forEach((raw, i) => {
    // A claim line that cannot be read may hide a contradiction, a question line a gap: then there is no badge.
    const kept = raw.replace(/^\s*[-*]\s+/, '').trim(), l = plain(as && as.get(i) || kept), bad = (m, hard = /^[\W_]*(?:(?:claim|question)\s*|c|q|a\s?)\d/i.test(l)) => { if (part) part.off.add(part.lines.length - 1); if (part && /^[\W_]*(?:claim\s*|c)\d/i.test(l)) part.lost.push(i + 1); faults.push({ ...(hard && { hard: INCOMPLETE }), ...(ABOUT.test(l) && { sc: true }), ...(/^[AQ]\s?\d/i.test(l) && { early: true }), part: part && part.answer, text: `Ledger line ${i + 1}: ${m}` }); }; let m;
    if (!l || /^#(?!#)/.test(l) || /^[PL]\d+(?![\p{L}\d])/iu.test(l)) return;      // P and L: notes for the research auditor, never counted and never a fault
    if ((m = heading(l))) { m[1] = m[1].toLowerCase(); part = parts.find(p => p.answer === m[1]); if (!part) parts.push(part = { answer: m[1], date: m[2] || null, lines: [], off: new Set(), lost: [], nameless: [] }); return; }   // two headings of one name are one part; off = its lines that could not be read
    // Lines of dashes and headings that are no answer files say nothing. A heading with a number may be a claim: it is read.
    const note = /^(?:N\d+|Notes?|Remarks?)\b/i.test(l) && !/\b(?:rows?|claims?|C)\s*#?\d|\[\d/i.test(l) && !/\b[SC]\d|#\d|\b(?:says?|den(?:y|ies|ied)|oppos\w*|otherwise|wrong|false|differ\w*|disput\w*|refut\w*|instead)\b/i.test(l) && !CLASH.test(l) && !UNLIKE.test(l);
    const nothing = note || /^[-\u2013\u2014\s]+$/.test(raw) || /^#{2,}(?![^\n]*(?:\d|answer|\b(?:against|contradicts|disagrees|conflicts with)\b))/i.test(l);
    if (!part) return void (nothing || bad('it stands before the first "## answer.md" heading.')); part.lines.push(kept); if (nothing || off instanceof Set && off.has(i)) return;
    if (/^A\d+\s+(?:answered|gap)\s*:/i.test(l)) return;                                          // the closing lines of notes.md: a note here
    if (/^S\d+\s+from\s+S\d+(?:\s*[,;]\s*S\d+\s+from\s+S\d+)*[\s.]*$/i.test(l)) return void trails.push(...[...l.matchAll(/S(\d+)\s+from\s+S(\d+)/gi)].map(x => ['S' + x[1], 'S' + x[2], i + 1]));      // for every claim
    if ((m = /^Conflicts\s*:\s*(.*)$/i.exec(l))) return void (NONE.test(m[1]) || misplaced.push({ text: m[1], line: i + 1, part, at: part.lines.length - 1 }));
    if ((m = /^[AQ](\d+)\s*\.?\s*:?\s*\(?\s*(essential|supporting)\b\s*\)?\s*(?::|,|[-\u2013\u2014](?=\s))\s*(\S.*)$/i.exec(l))) {
      const id = 'A' + m[1], old = asks.get(id), q = { id, essential: /^e/i.test(m[2]), text: free(m[3]) || 'a question', said: m[3].trim(), part: part.answer }, next = 'A' + (Math.max(0, ...[...asks.keys()].map(k => +k.slice(1))) + 1);
      const same = !!old && old.said.replace(/\s*\?+$/, '') === q.said.replace(/\s*\?+$/, '');
      if (!old) asks.set(id, q); else if (!same || old.essential !== q.essential) bad(`${id} is already the question "${old.text}" (${old.essential ? 'essential' : 'supporting'}). A new question needs a new number, like "${next} essential: the question?"; to repeat this one write it word for word, or leave the line out.`, !same); }
    else if ((m = S_LINE.exec(l))) { const u = trimUrl(m[4]), k = place(u), twin = ids.has('S' + m[1]) && ids.get('S' + m[1]) !== k && { id: 'S' + m[1] }; if (!u) bad('the address is over 2,000 characters; write the address of the page itself, like "S1 tier 1, origin name: https://..."'); else if (twin) bad(`${twin.id} is already another page; give this one a new number, like "S${Math.max(0, ...[...ids.keys()].map(x => +x.slice(1))) + 1} tier ${m[2]}, origin name: https://...".`); else if (pages.has(k)) { ids.set('S' + m[1], k); pages.get(k).tier = Math.max(pages.get(k).tier, ...m[2].match(/\d/g)); }      // a second number for a listed page is a second name for it
      else { const name = who(m[3].trim()); ids.set('S' + m[1], k); pages.set(k, { id: 'S' + m[1], tier: Math.max(...m[2].match(/\d/g)), origin: name === null ? 'unknown' : name, place: k });
      if (name === null) part.nameless.push(`S${m[1]} "${m[3].trim()}"`); } }
    else if ((m = /^C(\d+)\s+(A\d+)\s+(?!(?:key|minor|essential|supporting)\b)(\p{L}[\p{L}-]*)\s*:/iu.exec(l))) { const head = `C${m[1]} ${m[2].toUpperCase()} minor: `, as = head + l.slice(m[0].length).trim(); bad(`C${m[1]}: "${m[3]}" is not a weight; write key or minor, like "${reads(as) ? as : head + 'rows <number>'}"`, true); }
    else if ((m = /^C(\d+)(?:\s+(A\d+)\s+(key|minor|essential|supporting))?\s*:\s*(.*)$/i.exec(l))) {
      const key = !!m[3] && /^[ke]/i.test(m[3]), weight = key ? 'key' : 'minor';
      // "settled: <reason>" ends a disagreement, "wrong: <reason>" says the claim lost it; "not settled:", "unsettled:" or a reason that says no is neither
      const v = /((?:\b(?:not|never|isn['’]?t)\b[\s\w]{0,12}?|\bun-?)?)(settled|wrong)\s*:\s*(.*)$/i.exec(m[4]), id = 'C' + m[1], head = v ? m[4].slice(0, v.index) : m[4], again = claims.has(id), said = head.replace(NIL, x => ' '.repeat(x.length)), rows = [], against = [], wrong = !!v && /^w/i.test(v[2]);
      if (!claims.has(id)) { if (!m[2]) return bad(id + ' is new, so it needs its question and key or minor, like "' + id + ' A1 key: rows 1".'); claims.set(id, { id, sub: m[2].toUpperCase(), key, rows: [], against: [], named: [], from: [], settled: null }); defined.set(id, part.answer); }
      else if (m[2] && (m[2].toUpperCase() !== claims.get(id).sub || key !== claims.get(id).key)) { const c = claims.get(id); return bad(`${id} is already the claim of ${c.sub} (${c.key ? 'key' : 'minor'}). A new claim needs a new number, like "${free_()} ${m[2].toUpperCase()} ${weight}: rows 2"; to add rows to ${id} write only "${id}: rows 2".`, true); }
      const c = claims.get(id), itself = /\bS\d+\s+original\b/i.test(said), trail = [...said.matchAll(/\bS(\d+)\s+from\s+S(\d+)\b/gi)].map(x => ['S' + x[1], 'S' + x[2], i + 1]);
      // "against", with or without "row(s)", is read first, then "rows". Any word or number left over: the line is not understood, and nothing in it is support.
      // The claim in words, after the weight and closed by ":" or a dash before the first "rows" or "against": kept as its text, and proves nothing.
      const from = m[2] ? said.search(/\b(?:rows?(?=\s*\d|\s*:?\s*none\b)|against(?=\s+(?:rows?\s*)?\d))/i) : -1, words = (/^(.*[\p{L}\p{N}].*?)\s*(?::|(?<=\s)-|[\u2013\u2014])\s*$/u.exec(said.slice(0, Math.max(from, 0))) || [])[1];
      const told = !!words && !/\b(?:against|wrong|settled|contradict\w*)\b|\brows?\s*\d/i.test(words) && !DISPUTE.test(words); if (told) c.text = words;
      let none = false;      // "rows none": a fact the answer states without a row
      const rest = said.slice(told ? from : 0).replace(/\brows?\s*:?\s*none\b/gi, () => { none = true; return ' '; }).replace(REMARK, x => KEPT(x) ? x : ' ').replace(/\bS\d+\s+from\s+S\d+\b|\bS\d+\s+original\b/gi, ' ').replace(/\b(against(?:\s+rows?)?|rows?)\s+(\d+(?:(?:\s*[,;&+]\s*|\s*[-\u2013]\s*(?=\d)|\s+)(?:(?:and|also)\s+)?(?:row\s+)?\d+)*)/gi, (x, word, list) => {
        const got = [...list.matchAll(/(\d+)(?:\s*[-\u2013]\s*(\d+))?/g)].map(([, a, b = a]) => [+a, +b]);
        if (got.some(([a, b]) => b < a || b - a >= 40) || /\d\s*[-\u2013]\s*\d+\s*[-\u2013]/.test(list)) return x;      // not a range of rows: left over, so not understood
        for (const [a, b] of got) for (let n = a; n <= b; n++) (/^a/i.test(word) ? against : rows).push(String(n)); return '#'; });
      if (words && DISPUTE.test(words)) { const head = `${id} ${c.sub} ${c.key ? 'key' : 'minor'}: `, as = head + m[4].slice(from).trim(); return bad(`${id} is not understood: a disagreement belongs into "against", not into the words of the claim. Write the line without those words, like "${reads(as) ? as : head + 'rows 1 2'}"; only a row that contradicts ${id} goes after "against".`); }
      const mark = words && /\b(?:against|wrong|settled|contradict\w*)\b/i.exec(words); if (mark) return bad(`${id} is not understood: the word "${mark[0]}" stands in the words of the claim. Use another word there, like "${id} ${c.sub} ${c.key ? 'key' : 'minor'}: rows 1" without any words; only a row that contradicts ${id} goes after "against".`);
      if (/[\p{L}\p{N}]/u.test(rest.replace(/\b(?:and|also|rows?)\b/gi, ' '))) return bad(id + ' is not understood: write only "rows 1 2", "against 3" and "S2 from S1", then "settled: <reason>" or "wrong: <reason>" if that is so.');
      if (c.wrong && c.against.length && (rows.length || v && !wrong)) return bad(`${id} was marked wrong; it takes no more rows and cannot be settled. The right fact is a new claim with a new number, like "${free_()} ${c.sub} ${c.key ? 'key' : 'minor'}: rows 2".`, true);
      c.from.push(...trail); if (none) c.none = true;
      if (!none && !trail.length && !itself && !rows.length && !against.length && !v && !(again && said !== head)) bad(`${id} names no row; write it like "${id}: rows 1" or "${id}: against 3".`, !!said.trim());
      c.rows.push(...rows.map(n => part.answer + '#' + n)); if (against.length) { c.against.push(...against.map(n => part.answer + '#' + n)); c.settled = null; }   // a new contradiction opens the matter again
      if (v) { c.word = v[2].toLowerCase(); c.named.push(...named(v[3]).map(n => part.answer + '#' + n)); }      // a row the reason names belongs to a claim with an "against"; it confirms nothing
      if (v) { const row = !v[1] && shown(v[3], wrong), at = { line: i + 1, part: part.answer, word: v[2].toLowerCase(), row: part.answer + '#' + row }; if (wrong) c.wrong = row ? at : c.wrong; else c.settled = row ? at : null; c.unsure = row ? null : at; }
    } else if ((m = /^W(\d+)\s+for\s+(A\d+)\s*:\s*(.+?)\s*[|:]\s*(https:\/\/\S+)(?:\s*\|\s*(.+))?$/i.exec(l))) { const u = trimUrl(m[4]), k = place(u), old = wanted.get(k); if (u && (!old || old.part !== part.answer)) wanted.set(k, { id: 'W' + m[1], sub: m[2].toUpperCase(), title: (free(m[3]) || 'a paper').slice(0, 160), url: u.slice(0, 300), why: (free(m[5] || '') || 'could not be opened').slice(0, 80), part: part.answer, at: parts.indexOf(part), line: i }); }
    else { const lead = /^(?:against|rows?)\b\s*\d/i.test(l) ? '' : /^(?:(?:not\s+|un)?settled|wrong)\s*:/i.test(l) ? 'against 3, ' : null;      // a piece of a claim line, on its own
      // The line is shown again only when it can be read there. "not settled:" never becomes "settled:".
      const as = `C1: ${lead}${l}`, general = !lead && !/^(?:(?:not\s+|un)?settled|wrong)/i.test(l) ? `C1: ${/^against/i.test(l) ? 'against 3' : 'rows 1 2'}".` : `C1: against 3${/^(?:settled|wrong)/i.test(l) ? `, ${l.split(/\s*:/)[0].toLowerCase()}: row <number> <what that row shows>` : ''}". If nothing disagrees, delete this line.`;
      bad(lead !== null ? `put it on the line of its claim, like "${!/^(?:settled|wrong)/i.test(l) && reads(as, 'C1 A1 key: rows 1\n') ? as + '".' : general}` : 'not understood. Write it as one of: "A1 essential: the question?", "S1 tier 1, origin name: https://...", "C1 A1 key: rows 1 2", "W1 for A1: title | https://... | reason".', /^[\W_]*(?:(?:claim|question)\s*|c|q|a\s?)\d/i.test(l) || /\b(?:against|contradict|disagree|conflict)/i.test(l)); }
  });
  // A "Conflicts:" line in the ledger says nothing new when a claim already has that disagreement; else it may hide one.
  for (const x of misplaced) {
    const rows = named(x.text), at = n => x.part.answer + '#' + n, all = [...claims.values()]; if (all.some(c => rows.some(a => c.rows.includes(at(a)) && rows.some(b => c.against.includes(at(b)))))) continue;
    const c = all.find(c => rows.some(n => c.rows.includes(at(n)))), other = c ? rows.filter(n => !c.rows.includes(at(n))) : rows.slice(1), clash = /\b(?:against|contradict|disagree|conflict)/i.test(x.text.replace(CLEAR, ' '));
    if (clash) x.part.off.add(x.at);
    faults.push({ ...(clash && { hard: INCOMPLETE }), sc: true, part: x.part.answer, text: `Ledger line ${x.line}: If nothing disagrees, delete this line. Else write the disagreement on its claim, like "${c ? c.id : 'C1'}: against ${other.join(' ') || '3'}" ("Conflicts:" belongs in the answer).` });
  }
  const canon = x => ids.has(x) ? pages.get(ids.get(x)).id : x;
  for (const c of claims.values()) c.from = [...c.from, ...trails].map(([a, b, n]) => [canon(a), canon(b), n]);
  for (const c of claims.values()) for (const [a, b, n] of c.from) for (const x of [a, b]) if (![...pages.values()].some(p => p.id === x)) faults.push({ sc: true, part: null, text: `Ledger line ${n}: ${x} has no S line. Add one like "${x} tier 2, origin name: https://...".` });
  // Without an "against" there is nothing to keep open: no message may show an "against" the ledger does not have.
  for (const c of claims.values()) if (c.unsure && c.against.length) faults.push(stays(c, c.unsure));
  // Soft: at release such a page counts as of unknown origin.
  for (const p of parts) if (p.nameless.length) faults.push({ own: true, sc: true, part: p.answer, text: `${p.nameless.join(', ')} name${p.nameless.length > 1 ? '' : 's'} nobody. Write the last name of the first author, as its record shows it, like "origin Murata", or the organisation, like "origin NOAA"; not shown anywhere: "origin unknown".` });
  for (const c of claims.values()) if (!asks.has(c.sub)) faults.push({ hard: INCOMPLETE, sc: asks.size > 0, claim: c.id, sub: c.sub, part: defined.get(c.id), text: `${c.id} belongs to ${c.sub}, which is not in the ledger. Add the line "${c.sub} essential: the question?".` });
  return { parts, asks, pages, claims, wanted, faults };
}

// What the record says about the rows of one answer.
function rowsOf({ answer, answerPath, brief, run }) {
  const d = count({ answer, answerPath, brief, run }), find = sources(run.events, papersOf(brief)), same = new Map(), rows = {};
  // Every search that listed the page before it was opened. The same words, in any order, are the same search.
  const asked = (e, i) => { const w = [...new Set(Object.values(e.input || {}).filter(v => typeof v === 'string').join(' ').toLowerCase().match(/[\p{L}\p{N}]+/gu))].sort().join(' '); if (!same.has(w)) same.set(w, i); return same.get(w); };
  const found = run.events.map((e, i) => SEARCH.test(e.name) && !e.err ? { i: asked(e, i), no: e.seqNo, t: told(e).toLowerCase() } : { t: '' }).filter(e => e.t);
  // The address itself, not the beginning of a longer one.
  const lists = at => { const re = new RegExp(at.split('?')[0].replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '(?![\\p{L}\\p{N}_%-]|[/.][\\p{L}\\p{N}])', 'u'); return e => re.test(e.t); };
  for (const c of d.quality.list) { const s = c.url && find(c.url), order = s ? s.order : null, hit = c.place && lists(c.place.toLowerCase()), by = c.place ? [...new Set(found.filter(e => (order === null || e.no === undefined || e.no < order) && hit(e)).map(e => e.i))] : []; rows[c.n] = { place: c.place, verdict: c.verdict, level: c.level, order, search: by.length ? by : null }; }
  return { rows, checkerRan: d.quality.checkerRan };
}

// A row without an address that says "calculated from" other rows of its answer speaks with one voice: that of the weakest page it rests on. Two pages that both went into a sum do not confirm it.
function calculated(n, x, r, text, pages) {
  if (x.place) return x;
  const said = (/\bcalculated from\s+(?=rows?\b|\[\d)((?:(?!,(?!\s*(?:and\b|rows?\b|\[|\d)))[^|(=:;.])*)/i.exec((text.get(n) || {}).text || '') || [])[1];
  if (!said || /[\p{L}\d]/u.test(said.replace(/\brows?\b|\b(?:and|to|minus|plus|times|over|by|divided)\b|\[?\b\d{1,3}\b\]?/gi, ' '))) return x;      // every word of it understood, or the row needs its address
  const of = [...new Set(spread(said.replace(/[\[\]]|\brows?\b/gi, ' ').replace(/(\d)\s+to\s+(?=\d)/gi, '$1-')))].sort((a, b) => a - b).map(k => k === n ? null : r[k]);
  if (!of.length || of.some(y => !y || !y.place)) return x;
  const bad = y => !y.level || y.verdict === 'MISSING' || y.verdict === 'NOT FETCHED BY POD' ? 9 : (pages.get(y.place) || { tier: 8 }).tier, worst = of.reduce((a, b) => bad(b) > bad(a) ? b : a);
  return { ...worst, verdict: worst.verdict === 'FOUND' ? 'NO QUOTE' : worst.verdict };
}

// The saved record, before it is believed: has it the form that build() writes?
const obj = x => !!x && typeof x === 'object' && !Array.isArray(x), list = x => x === undefined || Array.isArray(x) && x.every(v => typeof v === 'string'), num = x => x === null || typeof x === 'number';
const readable = s => obj(s) && obj(s.parts) && list(s.read) && list(s.wanted) && Object.values(s.parts).every(p => obj(p) && typeof p.sum === 'string' && obj(p.rows) && Object.values(p.rows).every(r => obj(r) && typeof r.verdict === 'string' && (r.place === null || typeof r.place === 'string') && num(r.level) && num(r.order) && (num(r.search) || Array.isArray(r.search) && r.search.every(x => typeof x === 'number'))));
// The lines of a part that could be read; and the lines of a that do not stand in b, each counted.
const sound = p => p.lines.filter((l, i) => !p.off.has(i));
const minus = (a, b) => { const left = b.slice(); return a.filter(x => { const i = left.indexOf(x); return i < 0 || !left.splice(i, 1); }); };
// The text under "Conflicts:". The lines of a release check, and a label however it is dressed ("**Not checked:**"), are not part of it.
const conflictsOf = body => (sections(body.replace(/\r/g, '').replace(/^[ \t*>\-#_]*(?:Research badge|Not checked against the page|Audited by|Formal checks still open)[ \t*_]*:.*$/gim, '')).Conflicts || '')
  .split(/\n[ \t]*(?:- )?[*_#>][ \t*_#>]*(?:Could not extract|Wanted|Also missing|Supplied|No original source found|Badge|Not checked|Covered|Stopped because|Asks|Confidence|Next|Source notes|Fetched|Calls)\b/i)[0].replace(/^[\s*_>\-\u2013\u2014]+/, '');
// "Conflicts:" says there is none, and nothing else but, at most, that the sources say the same.
const NOTHING = '(?:there (?:is|are|was|were) )?(?:none|nothing|nil|n\\/a|not applicable|no (?:conflicts?|disagreements?|contradictions?|conflicting (?:information|evidence)))(?: (?:(?:was|were) )?(?:found|noted|seen|identified|reported))?';
const SAME = '(?:(?:all|both|the|these|all the|all of the) )?(?:sources?|pages?|rows?) (?:(?:all|both) )?(?:agree(?: on (?:this|that|it))?|are consistent|gives? the same (?:figures?|values?|answers?))';
const WHERE = '(?:\\s+(?:among|between|in)\\s+(?:(?:the|these) )?(?:rows?|claims?|sources?|pages?)(?:\\s+(?:above|I read|I found))?)?';
const NONE = new RegExp(`^(?:${NOTHING}${WHERE})?(?:[\\s.,;:(\\u2013\\u2014-]*${SAME}${WHERE})?[\\s.!*_\`)]*$`, 'i');
// The claim rows of a report, without the lines of a release check: an audit holds for these, and an earlier report may not change them.
const claimed = body => hash(claimsOf(body.replace(/^[ \t*>\-#_]*(?:Research badge|Not checked against the page|Audited by)[ \t*_]*:.*$/gim, '')));
// What the report says beside its rows, "Answer:" and "Conflicts:": an audit was made for these words too.
const wording = body => hash([sections(body).Answer || '', conflictsOf(body)].join('\n').replace(/\s+/g, ' ').trim());
// The rows of a report that comes back in another run: saved = as they were counted, now = by the record of this run alone. What was saved of a row stands, except where this run says something of it:
// its page is gone (then nobody can confirm it today), its quote was checked again, or a page never opened before was opened. What was first read then stays before what this run read.
function returned(saved, now, failed) {
  const next = Math.max(-1, ...Object.values(saved).map(s => s.order ?? -1)) + 1;
  return Object.fromEntries(Object.entries(now).map(([n, y]) => {
    const s = saved[n]; if (!s) return [n, y];
    if (!y.level && failed(n)) return [n, { ...s, verdict: 'NOT FETCHED BY POD', level: 0 }];
    if (/^(?:FOUND|PARTIAL|MISSING)$/.test(y.verdict) || !s.level && y.level) return [n, { place: s.level ? s.place : y.place, verdict: y.verdict, level: Math.max(s.level || 0, y.level || 0), order: s.order ?? (y.order === null ? null : next + y.order), search: s.search ?? y.search }];
    return [n, s];
  }));
}
// The numbers under "Asks:", each with what stands behind it up to the next one.
const ASK = /(?:^|[;\n]|[,.](?=\s+\(?Q?\d{1,2}\)?\s*(?:\[|open\b)))\s*(?:[-*]\s*)?[(Q]?(\d{1,2})\b/gi, asksIn = body => { const text = sections(body).Asks || '', all = [...text.matchAll(ASK)]; return all.map((m, i) => ({ n: +m[1], said: text.slice(m.index + m[0].length, (all[i + 1] || {}).index) })); };
// "1 open", the word right behind the number: the report says that it does not answer its first question. "partly", or something open further on, is none; "1, 2 open" is both. ids = the questions of that part. Only where numbers and questions match one to one; else null.
const LEFT = /^\)?\s*[:.,-]?\s*(?:is\s+|left\s+|still\s+)?open\b(?!-\w|\s+(?:in part|partly|questions?|asks?|points?|access|sources?)\b)/i;
function leftOpen(body, ids) {
  const list = asksIn(body), out = {}; if (!list.length || list.length !== ids.length || list.some((a, i) => a.n !== i + 1)) return null;
  const same = ids.every((id, i) => ids.includes('A' + (i + 1))); let open = false;      // A2 written before A1: the number says which
  for (const a of list.slice().reverse()) { open = LEFT.test(a.said) || open && /^[\s),]*$/.test(a.said); out[same ? 'A' + a.n : ids[a.n - 1]] = open; }
  return out;
}
// dir = the topic folder. pending = an audit file not yet written, as merge() of audit.js takes it. now = { answer: 'answer-2.md', brief, run, named } for the pass that just ended (named: the rows of disagreements an earlier hand-in of it named, as saved here under named); without it only what is known already is counted.
// state = the saved record of earlier passes, null = none yet. Not given = ledger.json in the folder, for tests and the command line; count.js always gives it.
function build(dir, now, state, pending) {
  const read = f => { try { return fs.readFileSync(path.join(dir, f), 'utf8'); } catch (e) { return null; } }, beside = f => { try { return fs.readFileSync(side(dir, f), 'utf8'); } catch (e) { return null; } }, J = merge(dir, pending); if (J.text === null) throw new Error('no ledger, no badge');
  const L = parse(J.text, J.skip, J.as), faults = [...J.faults, ...L.faults], notes = [], cites = new Map(); let saved = state;
  if (saved === undefined) try { saved = JSON.parse(read('ledger.json')); } catch (e) { saved = false; }
  if (saved !== null && !readable(saved)) { notes.push('the saved record of earlier passes cannot be used; it counts as missing'); saved = null; }
  const before = saved || { parts: {} }, rows = new Map(), known = { ...before.parts };
  // Addresses whose text was read, and wanted addresses that were once accepted: both stay so for later passes.
  const had = new Set(before.read), ok = new Set(before.wanted); let looked = () => false; const log = new Set();
  if (now && now.run) { const find = sources(now.run.events, papersOf(now.brief)), seen = addresses(now.run.events); looked = k => !!(find(k) || {}).level; find.full.forEach(k => had.add(k)); for (const [k, w] of L.wanted) { if (seen(w.url)) ok.add(k); const s = find(w.url); if (s && s.full) had.add(k); } }
  for (const [k, w] of L.wanted) if (!ok.has(k) && !had.has(k) && (!now || w.part === now.answer)) faults.push({ part: w.part, text: `${w.id} (${w.url}) was neither opened nor returned by a search or an evidence tool, so it is not listed under Wanted. Try to open it, or give the address a search returned.` });
  // An audit the gate stands for: that of the report now released (it is sealed before a badge is given), or one unchanged since the release it was sealed for. Any other could be written on somebody's order.
  const vouched = a => !!now && a === now.answer || !!(before.parts[a] || {}).audit && hash(beside(a.replace(/^answer/, 'audit')) || '') === before.parts[a].audit;
  let stood = false; const left = new Map();      // the questions a report leaves open by its own word: the last report that lists the question decides
  L.parts.forEach((p, at) => {
    const body = read(p.answer), here = now && now.answer === p.answer, sum = hash(p.lines.join('\n')), old = before.parts[p.answer]; if (body === null) { faults.push({ hard: 'its list of sources names a report that does not exist', part: p.answer, text: p.answer + ' does not exist. Take its part "## ' + p.answer + '" out of ledger.md, or write the report.' }); return; }
    const rowsNow = claimed(body);      // the claim rows only: the lines of a release check may change
    // Told to the researcher by finish-check.js; here it only takes the badge away.
    const same = twice(body); if (same.length) faults.push({ hard: 'a row number stands twice under its claims', final: true, part: p.answer, text: `Row number ${same.join(', ')} stands twice under "Claims:" of ${p.answer}.` });
    let r = old && old.rows, ran = true;
    const fresh = !!(here && now.run);
    // The questions this report was counted with: one of them gone or made lighter would raise the badge. Then nothing saved stands, and the writer is told.
    const asks = [...L.asks.values()].filter(a => a.part === p.answer).map(a => `${a.id} ${a.essential ? 'essential' : 'supporting'}: ${a.text}`), gone = here && old && old.badge && Array.isArray(old.asks) ? old.asks.filter(q => !asks.includes(q)) : [];
    if (gone.length) faults.push({ early: true, hard: 'a question it was released with is gone', changed: true, part: p.answer, text: `ledger.md no longer has ${gone.length > 1 ? 'questions' : 'a question'} this report was released with. Put back word for word, also an open one: ${gone.map(q => '"' + q + '"').join(', ')}.` });
    // A brief that comes back to a report with its badge, its claim rows and its questions as they were counted: its pages were opened in an earlier run, and a new count would read them as never opened.
    const back = fresh && !gone.length && !!(old && old.badge && old.claims === rowsNow && Object.values(old.rows || {}).some(r => r.level > 0));
    if (back) {
      const file = path.join(dir, p.answer), url = new Map(claimRows(body).map(c => [String(c.n), c.url && place(c.url)])), run = { ...now.run, events: [{ name: 'Write', input: { file_path: file, content: body }, text: 'ok', err: false }, ...now.run.events] };      // the file as it stood when this run began: a check in this run counts also when it did not write it
      const tried = new Set(now.run.events.filter(e => e.name === 'WebFetch' && e.input.url && !/^[^\n]{0,60}(?:No such tool available|\bhook\b)/i.test(e.text)).map(e => place(String(e.input.url))));      // a fetch refused by a hook asked no page
      // Only a page that is gone takes away what an earlier run read there. A block, a timeout, a redirect or a saved PDF says nothing against it.
      const dead = new Set(now.run.events.filter(e => e.name === 'WebFetch' && e.input.url && /^\s*(?:Error:\s*)?(?:The server returned HTTP|Request failed with status code) 4(?:04|10)\b/i.test(e.text)).map(e => place(String(e.input.url))));
      r = returned(old.rows, rowsOf({ answer: body, answerPath: file, brief: now.brief, run }).rows, n => dead.has(url.get(n)));
      if (![...url.values()].some(k => k && (tried.has(k) || looked(k))) && Object.keys(r).every(n => r[n] === old.rows[n])) { stood = true; log.add(p.answer + ': its rows are as counted before and none of their pages opened in this run; the saved verdicts stand'); }
    }
    // old.open = released with a hard fault: the lines that could be read then must still stand word for word; only the others may be repaired
    // With an audit the S and C lines are the auditor's, and a new audit may word them anew: only the researcher's own lines must still stand.
    const was = (old && Array.isArray(old.open) ? old.open : []).filter(l => !J.audited.has(p.answer) || /^[\W_]*(?:question\s*|[AQW]\s?)\d/i.test(plain(l)));
    if (fresh && !back) { const x = rowsOf({ answer: body, answerPath: path.join(dir, p.answer), brief: now.brief, run: now.run }); r = x.rows; ran = x.checkerRan; }
    if (minus(was, p.lines).length || !fresh && old && old.sum !== sum && !Array.isArray(old.open)) faults.push({ hard: 'an earlier part of its list of sources was changed afterwards', changed: true, part: p.answer, text: `The part "## ${p.answer}" was changed after its pass had ended. Earlier lines stay as they are; add what is new to the last part.` });
    // Also when there is an audit file that gives it no line: nobody vouches for that file, and it would drop the part in silence.
    if (!here && old && (old.unaudited || J.bare.has(p.answer) && !old.audit) && (J.audited.has(p.answer) || p.lines.some(l => /^[SC]\d/i.test(plain(l))))) faults.push({ unseen: true, hard: 'an earlier report of this topic was not looked at by an independent auditor', final: true, part: p.answer, text: `The part "## ${p.answer}" was released without an independent auditor, so its sources and claims do not count.` });
    if (!here && old && old.claims && old.claims !== rowsNow) faults.push({ hard: 'an earlier report was changed afterwards', changed: true, part: p.answer, text: `The claim rows of ${p.answer} were changed after its pass had ended. An earlier report stays as it is.` });
    if (!r) { notes.push(p.answer + ': no record of the run that wrote it, so its rows count for nothing, as pages never opened'); r = Object.fromEntries(claimRows(body).map(c => [c.n, { place: c.url && place(c.url), verdict: 'NOT CHECKED', level: null, order: null, search: null }])); }
    const unchecked = fresh ? Object.keys(r).filter(n => r[n].verdict === 'NOT CHECKED' && !(back && r[n] === old.rows[n])) : [];
    if (unchecked.length) { const which = `${unchecked.length > 1 ? 'rows' : 'row'} ${unchecked.join(', ')} of ${p.answer}`, lead = ran ? `Not checked as they stand now: ${which}.` : `The quotes were never checked: ${which}.`; faults.push({ quotes: lead, part: p.answer, text: lead + ' Call quote_check.' }); }
    const text = new Map(claimRows(body).map(c => [String(c.n), c])); for (const [n, x] of Object.entries(r)) rows.set(p.answer + '#' + n, { ...calculated(n, x, r, text, L.pages), at, n: +n, quote: (text.get(n) || {}).quote || '' });
    // Its "Asks:" speaks of the questions of its own part; a part that names none goes deeper into those there are. As it was released it stands (lists). The auditor's "A1 open:" counts when its words stand in the report, the lines of the gate aside.
    const theirs = [...new Set(p.lines.map(l => /^[AQ](\d+)\s*\.?\s*:?\s*\(?\s*(?:essential|supporting)\b/i.exec(plain(l))).filter(Boolean).map(m => 'A' + m[1]))].filter(id => L.asks.has(id)), so = [...L.asks.values()].filter(a => L.parts.findIndex(q => q.answer === a.part) <= at).map(a => a.id);
    const lists = { ...(!here && old && obj(old.lists) ? old.lists : leftOpen(body, theirs.length ? theirs : so)) }, plainBody = body.split('\n').filter(l => !GATE.test(l)).join('\n');
    for (const o of J.opens) if (o.part === p.answer) { const why = !L.asks.has(o.sub) ? 'there is no such question' : o.words.replace(/^["\u201c]|["\u201d][\s.]*$|\.\.\.|\u2026/g, '').trim().length < 12 ? 'it needs 12 characters or more of the report' : !holds(plainBody, o.words) ? 'its words do not stand in ' + p.answer : null; if (!why) lists[o.sub] = true; else if (!now || here) log.add(`${o.file} line ${o.line}: "${o.sub} open" ignored: ${why}`); }
    for (const [id, open] of Object.entries(lists)) left.set(id, open === true);
    known[p.answer] = { ...(old || {}), date: p.date, sum, claims: rowsNow, rows: r, ...(here && { asks, lists: Object.keys(lists).length ? lists : undefined }), ...(old && old.open && { open: [...was, ...minus(sound(p), was)] }) };
    cites.set(p.answer, new Set([...(sections(body).Answer || '').matchAll(/\[(\d[\d\s,\u2013-]*)\]/g)].flatMap(m => spread(m[1])).map(n => p.answer + '#' + n)));
    if (here) {
      const n = new Set(asksIn(body).map(a => a.n)).size;
      if (n > L.asks.size) faults.push({ early: true, part: p.answer, text: `The answer has ${n} questions under "Asks:", ledger.md ${L.asks.size}. ${L.parts.length > 1 ? `Add the missing ones, also open ones, like "A${Math.max(0, ...[...L.asks.keys()].map(k => +k.slice(1))) + 1} essential: the question?".` : 'Write one A line for each of them, also for an open one, with the same number: "A1 essential: question 1?", "A2 essential: question 2?". No line for the question as a whole beside its parts: rewrite that one.'}` });
      const used = new Set([...L.claims.values()].flatMap(c => [...c.rows, ...c.against, ...(c.against.length ? c.named : [])])), asked = new Set();
      // The rows of the auditor's X lines were looked at, also of one that is settled or does not count: none of them is a row in no claim, and none is support by that.
      for (const x of J.xs) if (x.kind) for (const n of x.seen) used.add(x.part + '#' + n);
      for (const c of L.claims.values()) if (!c.against.length) for (const n of Object.keys(r)) if (!used.has(p.answer + '#' + n) && c.named.includes(p.answer + '#' + n)) { asked.add(n); faults.push({ hard: INCOMPLETE, sc: true, part: p.answer, text: `${c.id}: row ${n} is named after "${c.word}:" but not as "against". If it contradicts ${c.id} write "${c.id}: against ${n}", if it states the same write "${c.id}: rows ${n}".` }); }
      const free = Object.keys(r).filter(n => !used.has(p.answer + '#' + n) && !asked.has(n)), some = free.length > 1;
      if (free.length) faults.push({ hard: INCOMPLETE, sc: true, part: p.answer, text: `${some ? 'Rows' : 'Row'} ${free.join(', ')} of ${p.answer} ${some ? 'belong' : 'belongs'} to no claim in the ledger.${p.lost.length ? ` Ledger line ${p.lost.join(', ')} could not be read; correcting it may be enough. Else add` : ' Add'} ${some ? 'each' : 'it'} under "## ${p.answer}" to the claim it states, like "C1: rows ${free[0]}", or as a new claim.` });
    }
    // "Conflicts:" is checked only on the report now released. Released with the fault: the saved record keeps that, until a later part has an "against".
    const hard = 'it names a disagreement that was not counted', all = [...L.claims.values()];
    // With an audit file the conflicts are the auditor's: the researcher is not asked for a ledger line, and is told what the auditor found.
    const audit = J.audited.has(p.answer), mine = J.xs.filter(x => x.counts && x.part === p.answer);
    if (here) {
      const conflicts = conflictsOf(body), pairs = mine.map(x => ({ rows: [p.answer + '#' + x.other], against: [p.answer + '#' + x.against], named: [] })), split = audit ? [] : apart(conflicts, p.answer, n => !!r[n], [...all, ...pairs]), found = split.map(n => {
        // One row: the claim is one that does not have it among its own rows.
        const one = n.length === 1, c = [...all].sort((a, b) => b.key - a.key).find(c => one !== n.some(x => c.rows.includes(p.answer + '#' + x))), other = n.filter(x => c ? !c.rows.includes(p.answer + '#' + x) : one || x !== n[0]);
        return `Conflicts names a disagreement ${one ? 'about row' : 'between rows'} ${n.join(', ')} that no claim in the ledger has. Add it to the claim it concerns, like "${c ? c.id : 'C1'}: against ${(other.length ? other : n.slice(1)).join(' ')}", under "## ${p.answer}".${one ? ` If no source says otherwise, it is no conflict: take that sentence out (nothing left: "Conflicts: none").` : ` If your rules say they do not contradict each other (different things, or too small a gap), take it out of "Conflicts:" (nothing left: "Conflicts: none") and name both figures with the reason in "Answer:".`}`;
      });
      if (sections(body).Conflicts === undefined) found.push(`${p.answer} has no "Conflicts:" line. Add one after the rows: "Conflicts: none", or what disagrees with the numbers of the rows.`);
      // With an audit, the auditor answers each one first, with an X line or "X none": else a real one that it overlooked would be deleted unseen. The researcher then gets all of them in one message.
      const open = audit ? toAnswer(conflicts, p.answer, n => !!r[n], [...all, ...pairs]) : [];
      if (open.length) {
        const answers = J.xs.filter(x => x.part === p.answer && (x.kind || x.none)), by = n => answers.filter(x => x.rows.filter(y => n.includes(String(y))).length >= Math.min(2, n.length));
        const about = n => n.length ? (n.length === 1 ? 'about row ' : 'between rows ') + n.join(', ') : '';
        for (const n of open) if (!by(n).length) faults.push({ audit: true, own: true, hard: 'the research auditor did not answer a disagreement the report names', part: p.answer, text: `the report names a disagreement ${n.length ? about(n) : 'without row numbers'} under "Conflicts:"; answer it: an X line if the rule says it is one, else "X none, rows ${n.join(' ') || '<the rows it is about>'}: <why it is none>"` });
        const why = n => [...new Set(by(n).map(x => x.none || x.why).filter(Boolean))].join('; ') || 'not one by the rule (different things, or too small a gap)', rows = open.filter(n => n.length), one = open.length === 1;
        const said = one ? why(open[0]) : open.map(n => `${about(n) || 'the rest'}: ${why(n)}`).join('; ');
        found.push(`"Conflicts:" ${rows.length ? '' : 'of ' + p.answer + ' '}names ${one ? 'a disagreement' + (rows.length ? ' ' + about(open[0]) : '') : 'disagreements'} that the research auditor did not count: ${said}. ${rows.length ? `Take ${one ? 'it' : 'them'} out there (nothing left: "Conflicts: none") and name ${one && rows[0].length === 1 ? 'it' : one && rows[0].length === 2 ? 'both' : 'them'} in "Answer:"` : 'Write exactly "Conflicts: none" and say in "Answer:"'} with ${one ? 'this reason' : 'these reasons'}. Leave every other line of the answer as it is.`);
      }
      const bare = !audit && !found.length && !NONE.test(conflicts) && !all.some(c => c.against.length);
      if (bare) found.push(`${p.answer} names a disagreement under "Conflicts:" (anything but "none" does), but ledger.md has no "against". If nothing disagrees, write exactly "Conflicts: none" and put remarks under "Not checked:"; if sources do disagree, add "C1: against 3" to the ledger, under "## ${p.answer}" (C1 = the claim, 3 = the number of the row that disagrees with it).`);
      // What an earlier hand-in of this report named (by its rows; [] = no row numbered) stands until an X line of the audit or an "against" answers it: an emptied line does not.
      const { covered, held } = seenBy(p.answer, [...all, ...pairs]), answered = n => J.xs.some(x => x.part === p.answer && (x.kind || x.none) && x.rows.filter(y => n.includes(String(y))).length >= Math.min(2, n.length)) || (n.length ? covered(n) || n.every(held) : all.some(c => c.against.some(x => x.startsWith(p.answer + '#'))));
      const key = n => n.join(' '), still = [...(old && old.quarrel ? old.named || [[]] : []), ...(now.named || [])].filter((n, i, all) => !answered(n) && all.findIndex(m => key(m) === key(n)) === i && ![...split, ...open].some(m => key(m) === key(n)));
      // The auditor answers it, at once when he writes; without one the writer names it again.
      if (audit) for (const n of still) faults.push({ audit: true, own: true, hard, part: p.answer, text: `an earlier hand-in of the report named a disagreement ${n.length ? (n.length === 1 ? 'about row ' : 'between rows ') + n.join(', ') : 'without row numbers'} under "Conflicts:", and nothing has answered it. An emptied line does not settle it. Answer it: an X line if the rule says it is one, else "X none, rows ${n.join(' ') || '<the rows it is about>'}: <why it is none>"` });
      else if (still.length && !found.length) found.push(`An earlier hand-in of ${p.answer} named a disagreement under "Conflicts:". An emptied line does not settle it: name it there again with the numbers of its rows.`);

      faults.push(...found.map(text => ({ hard, sc: !audit && !/ has no "Conflicts:" line/.test(text), part: p.answer, text })));
      // The other way round: counted, but not told to the reader. The badge is right, so no hard fault.
      const row = x => x.startsWith(p.answer + '#') && x.slice(p.answer.length + 1);
      const told = sections(body).Conflicts !== undefined, none = NONE.test(conflicts), against = c => c.against.map(row).filter(Boolean), sides = (c, no) => `row ${no.join(', ')} against ${c.rows.map(row).filter(Boolean).length ? 'row ' + c.rows.map(row).filter(Boolean).join(', ') : 'the earlier report'}`;
      if (told && !audit && none) for (const c of all) { const no = against(c); if (no.length) faults.push({ part: p.answer, text: `${c.id} has "against" in ledger.md, but "Conflicts:" of ${p.answer} says none. Tell it there, both sides with the numbers of their rows (${sides(c, no)}), also when it is settled.` }); }
      if (told && audit) {
        const said = none ? [] : named(conflicts), says = n => said.includes(String(n)), tell = what => faults.push({ part: p.answer, text: `The research auditor found that your sources disagree: ${what}. Tell it under "Conflicts:", both sides with the numbers of their rows. Do not change the rows; the badge stays as counted.` });
        // Named: the opposing row and a row of the other side.
        for (const x of mine) { const others = [String(x.other), ...((L.claims.get(x.claim) || {}).rows || []).map(row).filter(Boolean)]; if (!says(x.against) || x.other !== x.against && !others.some(n => n !== String(x.against) && says(n))) tell(x.text); }
        // An "against" the auditor wrote on a claim line itself, without an X line.
        if (none) for (const c of all) { const no = against(c).filter(n => !mine.some(x => x.claim === c.id && String(x.against) === n)); if (no.length) tell(sides(c, no)); }
      }
      known[p.answer].quarrel = found.length > 0 || still.length > 0 || undefined;
      known[p.answer].named = [...still, ...split, ...open, ...(bare ? [[]] : [])];
    } else if (old && old.quarrel && !L.parts.slice(at + 1).some(q => all.some(c => c.against.some(x => x.startsWith(q.answer + '#')))) && !L.parts.some(q => q !== p && vouched(q.answer) && J.xs.some(x => x.none && x.part === q.answer && closes(x.none, p.answer)))) {
      const present = now ? now.answer : L.parts[L.parts.length - 1].answer;
      faults.push({ hard, sc: true, of: p.answer, part: present, text: `An earlier report of this topic named a disagreement that no line of the ledger had.${J.audited.has(present) ? ` Read "Conflicts:" of ${p.answer}.` : ''} Add it under "## ${present}" as a claim line with "against", like "C1: against 3" (3 = the number of the row of ${present} that disagrees).${J.audited.has(present) ? ` If the rule says it is none, write "X none, rows 1 4: ${p.answer}: different things: <why>" instead (1 4 = the rows of ${present} about the same matter; after the name of that report stands one of these grounds, word for word: ${GROUNDS.map(g => '"' + g + '"').join(', ')}).` : ''} Earlier lines and reports stay as they are.` });
    }
  });
  // A part the saved record knows and the ledger lacks: what it said against a claim would be gone with it.
  for (const a of Object.keys(before.parts)) if (!(now && now.answer === a) && !L.parts.some(p => p.answer === a)) faults.push({ hard: 'an earlier part of its list of sources was changed afterwards', changed: true, part: a, text: `The part "## ${a}" is gone from ledger.md. Earlier lines stay as they are.` });
  if (now && !L.parts.some(p => p.answer === now.answer)) faults.push({ hard: INCOMPLETE, part: now.answer, text: `ledger.md has no part "## ${now.answer}" yet.` });
  if (!L.asks.size) faults.push({ hard: 'its list of sources names no question', part: null, text: 'The ledger names no question (A1 essential: ...).' });
  // One origin: the same name, the same document, or the same site (except where many authors publish).
  const boss = new Map(), top = k => { while (boss.has(k) && boss.get(k) !== k) k = boss.get(k); return k; }, join = (a, b) => { a = top(a); b = top(b); if (a !== b) boss.set(a, b); };
  for (const p of L.pages.values()) { const h = site(p.place); join('p ' + p.place, 'o ' + p.origin); if (!HOSTS.test(h)) join('p ' + p.place, 's ' + h); for (const d of documents(p.place)) join('p ' + p.place, 'd ' + d); }
  // Also one origin: a name and the same name with more behind it ("NOAA", "NOAA Global Monitoring Laboratory"; "Lee", "Lee IM"; "Lee I", "Lee IM"), and a surname and the same with a first name before it ("I-Min Lee"). Never through a word that many names share.
  const initial = (a, b) => { const m = /^(\S{3,}) (\p{L})\p{L}{0,2}$/u.exec(a); return !!m && b.startsWith(m[2]) && b.endsWith(' ' + m[1]) && b.split(' ').length < 5; };
  const names = [...new Set([...L.pages.values()].map(p => p.origin))].filter(o => o !== 'unknown').sort(), common = o => o.split(' ').every(w => COMMON.test(w));
  for (const a of names) if (!common(a)) for (const b of names) if (a !== b && (b.startsWith(a) && (!/[\p{L}\p{N}]/u.test(b[a.length]) || / \p{L}{1,2}$/u.test(a)) || b.endsWith(' of ' + a) || initial(a, b) || !a.includes(' ') && b.endsWith(' ' + a) && b.split(' ').length < 4)) join('o ' + a, 'o ' + b);
  const S = new Map(), bare = new Map(), usable = (id, contradicts) => {
    const r = rows.get(id); if (!r) { faults.push({ hard: INCOMPLETE, sc: true, part: id.split('#')[0], text: `Row ${id.split('#')[1]} of ${id.split('#')[0]} is named in the ledger but does not exist. Name only the numbers of the rows under "Claims:" of ${id.split('#')[0]}.` }); return null; }
    const p = r.place && L.pages.get(r.place); if (!p) { const of = id.split('#')[0], m = bare.get(of) || bare.set(of, new Map()).get(of); (m.get(r.place) || m.set(r.place, new Set()).get(r.place)).add(r.n); return null; }
    if (!r.level || r.verdict === 'MISSING' || r.verdict === 'NOT FETCHED BY POD') { notes.push(`${id} does not count: ${r.verdict === 'MISSING' ? 'its quote is not on the page' : 'its page was never opened'}`);
      // A row against a claim is not dropped in silence.
      if (contradicts) { const a = id.split('#')[0]; faults.push({ hard: 'a source that contradicts the report could not be confirmed', sc: !J.audited.has(a), part: a, text: `Row ${r.n} of ${a} contradicts ${contradicts}, but ${r.verdict === 'MISSING' ? 'its quote is not on its page' : 'its page was never opened'}. ${now && now.answer !== a ? 'It belongs to an earlier report, which stays as it is; there is no badge for this topic.' : r.verdict === 'MISSING' ? 'Give the exact words of the page. Leave the row in.' : `A page that did not open is no row: take it out of the rows${J.audited.has(a) ? '' : ' and of against'}, and say under "Not checked:" that it may contradict ${contradicts}; do not ask that page again.`}` }); }
      return null; }      // no level = no record, the same as never opened
    // All pages of one pass that no search returned share one way of being found.
    const when = [r.at, r.order === null ? r.n : r.order], o = S.get(r.place); if (!o || when[0] < o.when[0] || when[0] === o.when[0] && when[1] < o.when[1]) S.set(r.place, { id: r.place, tier: p.tier, origin: top('p ' + r.place), search: [r.search === null ? 'none' : r.search].flat().map(x => r.at + ':' + x), when });
    return { place: r.place, sure: r.verdict === 'FOUND', id, quote: r.quote };
  };
  // Where does a page have the fact from? Follow the trail, each step and each page once, to the pages that name no other. A trail that never leaves a circle has no beginning: nobody in it shows how he knows, so nobody counts.
  // A page named on the way that has no S line leads out of no circle, but those who name it share it (loose).
  const byId = new Map([...L.pages.values()].map(p => [p.id, p])), trail = (c, at) => { const seen = new Set(), ends = [], loose = []; const walk = id => { if (seen.has(id)) return; seen.add(id); const on = c.from.filter(x => x[0] === id && x[1] !== id); loose.push(...on.filter(x => !byId.has(x[1])).map(x => x[1])); const listed = on.filter(x => byId.has(x[1])); if (listed.length) listed.forEach(x => walk(x[1])); else ends.push(byId.get(id).place); }; walk(L.pages.get(at).id); return { ends, loose, on: [...seen].map(id => byId.get(id).place) }; };
  // A circle takes a row against a claim away only when every page on its trail was opened: what nobody opened may show where the fact comes from.
  const opening = k => looked(k) || [...rows.values()].some(r => r.place === k && r.level > 0), circle = (c, x) => { const t = trail(c, x.place); return !t.loose.length && t.on.every(opening); };
  const ends = (c, at) => trail(c, at).ends, roots = (c, at) => { const t = trail(c, at); return [...t.ends.filter(e => e !== at).map(e => ({ at: e, key: own(e) })), ...t.loose.map(id => ({ key: 'no S line ' + id }))]; };
  // Scripts written without spaces between words: there 16 characters in a row count, not 8 words.
  const DENSE = /[\p{scx=Han}\p{scx=Hira}\p{scx=Kana}\p{scx=Thai}\p{scx=Laoo}\p{scx=Khmr}\p{scx=Mymr}]/gu;
  const slices = (a, n) => a.map((x, i) => a.slice(i, i + n)).filter(x => x.length === n), words = q => (q || '').toLowerCase().replace(DENSE, ' ').match(/[\p{L}\p{N}]+/gu) || [];
  const runs = q => [...slices(words(q), 8).map(x => x.join(' ')), ...slices([...(q || '').toLowerCase().replace(/[^\p{L}\p{M}\p{N}]+/gu, '')], 16).map(x => x.join('')).filter(x => (x.match(DENSE) || []).length >= 8)];
  for (const c of L.claims.values()) for (const k of ['settled', 'wrong']) { const r = c[k] && rows.get(c[k].row); if (c[k] && (!r || k === 'settled' && r.verdict !== 'FOUND')) { if (c.against.length && !(r && r.verdict === 'NOT CHECKED')) faults.push(stays(c, c[k])); c[k] = null; } }      // no such row, or its quote not found: nothing shows it
  // The auditor may settle with several rows: each of them must stand, not only the one written on the claim.
  for (const x of J.xs) if (x.counts && x.settled) { const c = L.claims.get(x.claim), r = rows.get(x.part + '#' + x.settled.row); if (c && c.settled && !(r && r.verdict === 'FOUND')) { if (!(r && r.verdict === 'NOT CHECKED')) faults.push(stays(c, c.settled)); c.settled = null; } }
  const all = [...L.claims.values()].map(c => ({ c, rows: c.rows.map(id => usable(id)).filter(Boolean), against: c.against.map(id => usable(id, c.id)).filter(Boolean) }));
  for (const [part, m] of bare) {
    // A row without an address: an S line cannot help it.
    const blank = [...m.keys()].filter(k => !k).flatMap(k => { const x = [...m.get(k)]; m.delete(k); return x; }).sort((a, b) => a - b), many = blank.length > 1;
    if (blank.length) faults.push({ hard: INCOMPLETE, part, text: `${many ? 'Rows' : 'Row'} ${blank.join(', ')} of ${part} ${many ? 'have' : 'has'} no address. Give the "url:" of the page. Worked out from other rows: write "calculated from rows 1 and 2" with their numbers, and nothing else before the next "|".` });
    if (!m.size) continue;
    let n = Math.max(0, ...[...L.pages.values()].map(p => +p.id.slice(1)));
    const rows = [...m.values()].flatMap(x => [...x]).sort((a, b) => a - b), add = [...m.keys()].map(at => `S${++n} tier 2, origin name: https://${at}`);
    faults.push({ hard: INCOMPLETE, sc: true, part, text: m.size > 1 ? `The pages of rows ${rows.join(', ')} have no S line with tier and origin. Add one line for each:\n${add.join('\n')}` : `The page of row ${rows.join(', ')} (${[...m.keys()][0]}) has no S line with tier and origin. Add one like "${add[0]}".` });
  }
  // Nothing from here on may depend on the order of rows, S lines or claims: pages are ordered by when they were first read, then by address.
  const early = (a, b) => S.get(a).when[0] - S.get(b).when[0] || S.get(a).when[1] - S.get(b).when[1] || (a < b ? -1 : a > b ? 1 : 0), keep = (map, k, v) => { if (!map.has(k) || early(v, map.get(k)) < 0) map.set(k, v); };
  const own = at => top('p ' + at), opened = new Map(); for (const at of [...S.keys()]) keep(opened, own(at), at);
  // The same wording (8 words or 16 such characters in a row) anywhere in the ledger: those rows are one group, and each of them counts with the origin of the group's earliest page.
  const every = all.flatMap(x => [...x.rows, ...x.against]), first = new Map(); for (const x of every) for (const w of runs(x.quote)) join('r ' + x.id, 'w ' + w);
  for (const x of every) keep(first, top('r ' + x.id), x.place); const said = x => first.get(top('r ' + x.id));
  // A trail to a page nobody opened is named by the earliest page that follows it.
  const behind = new Map(); for (const a of all) for (const x of [...a.rows, ...a.against]) for (const e of roots(a.c, x.place)) keep(behind, e.key, said(x));
  // One voice for the pages of a claim that share an origin: their own, that of a row with the same wording, or that at the end of their trail. It is named by the trail's end if that page was opened,
  // else by the earliest opened page: a trail or the same wording only joins, it never makes a new origin.
  function voices(c, list, contra) {
    const node = k => c.id + ' ' + k, mine = list.filter(x => ends(c, x.place).length || contra.includes(x) && !circle(c, x)).map(x => ({ ...x, ends: ends(c, x.place) })), group = new Map();
    for (const x of contra) if (!mine.some(m => m.id === x.id)) log.add(`${c.id}: "against" row ${x.id.split('#')[1]} of ${x.id.split('#')[0]} is not counted: it stands in a circle of pages that cite each other, and every one of them was opened`);
    for (const x of list) if (!mine.some(m => m.id === x.id)) notes.push(`${c.id}: ${L.pages.get(x.place).id} stands in a circle of pages that cite each other; nobody shows where the fact comes from, so it counts as no source`);
    for (const x of mine) { x.roots = roots(c, x.place); for (const k of [own(said(x)), ...x.roots.map(e => e.key)]) join(node(own(x.place)), node(k)); }
    for (const x of mine) { const g = top(node(own(x.place))), o = group.get(g) || { to: new Map(), by: new Map() }; group.set(g, o); keep(o.by, 0, said(x)); for (const e of x.roots) { if (opened.has(e.key)) keep(o.to, 0, opened.get(e.key)); else keep(o.by, 0, behind.get(e.key)); } }
    return new Map(mine.map(x => {
      const o = group.get(top(node(own(x.place)))), origin = own(o.to.get(0) || o.by.get(0)), s = S.get(x.place);
      if (said(x) !== x.place && own(said(x)) !== s.origin) notes.push(`${c.id}: ${L.pages.get(x.place).id} has the same wording as ${L.pages.get(said(x)).id}; counted as one source`);
      if (origin === s.origin) return [x.id, x.place]; const id = c.id + ' ' + x.place; S.set(id, { ...s, id, origin }); return [x.id, id];
    }));
  }
  const circles = new Set(), shownWrong = new Set(), stand = new Map(), tier = x => L.pages.get(x.place).tier, standing = new Set([...L.claims.values()].filter(c => !c.wrong).flatMap(c => c.rows)), num = x => x.split('#')[1];
  const claims = all.map(({ c, rows: usableRows, against }) => {
    const sure = usableRows.filter(x => x.sure);
    // A row whose quote could not be confirmed may carry a claim, but it is no second voice. Of several such, the one of the weakest tier.
    const by = sure.length ? sure : [...usableRows].sort((a, b) => tier(b) - tier(a) || early(a.place, b.place)).slice(0, 1); if (usableRows.length > by.length) notes.push(`${c.id}: ${usableRows.length - by.length} row(s) not counted as confirmation, quote not confirmed`);
    const name = voices(c, [...by, ...against], against), ids = l => [...new Set(l.map(x => name.get(x.id)).filter(Boolean))].sort();
    // A claim shown wrong is not part of the answer: it counts for nothing. Only with an "against" row of its own that counts and has its quote, and when the answer no longer states it.
    if (c.wrong && !c.against.length) {      // a row in no claim has its own message (p4)
      if (all.some(o => o.c.rows.includes(c.wrong.row))) faults.push({ own: true, sc: true, part: c.wrong.part, text: `Ledger line ${c.wrong.line}: ${c.id} cannot be marked wrong: no row of it is "against". If a row contradicts ${c.id}, name it after "against" on that line; if none does, take "wrong:" out. It counts as before.` });
    } else if (c.wrong) {
      const both = c.against.find(x => c.rows.includes(x)), said = c.rows.find(x => cites.get(c.wrong.part).has(x) && !standing.has(x)), x = num(c.against.find(y => !c.rows.includes(y)) || '#3'), form = `like "${c.id}: against ${x}, wrong: row ${x} <what that row shows>", or take "wrong:" out`;
      const why = both ? `its "against" row ${num(both)} is also one of its own rows. A row states the claim or contradicts it, ${form}` : !against.some(x => x.sure && name.get(x.id)) ? `no "against" row of it has a quote found on its page. Write the row that shows it, ${form}` : null;
      // "Answer:" says what shows the claim wrong, and states the claim no more, with its row number or without.
      const here = y => y.startsWith(c.wrong.part + '#'), shows = against.filter(x => here(x.id) && name.get(x.id)).map(x => x.id), states = said || c.rows.find(here);
      if (why) faults.push({ own: true, sc: true, part: c.wrong.part, text: `Ledger line ${c.wrong.line}: ${c.id} cannot be marked wrong: ${why}. It counts as before.` });
      else if (said || !shows.some(y => cites.get(c.wrong.part).has(y))) { const n = num(shows[0] || c.wrong.row); faults.push({ own: true, sc: true, part: c.wrong.part, text: `${c.id} is marked wrong, so "Answer:" may not state it any more${states ? `, with or without [${num(states)}]` : ''}. Say there what row ${n} shows, with [${n}].${shows.length ? '' : ` Add "${c.id}: against ${n}" under "## ${c.wrong.part}".`}` }); }
      else shownWrong.add(c.id);
    }
    if (!shownWrong.has(c.id) && usableRows.length && usableRows.every(x => !ends(c, x.place).length)) circles.add(c.sub);
    // The letter takes the best tier of every usable row whose origin is shown, with or without a confirmed quote; voices, colour and fill take only the rows above.
    const best = Math.min(...usableRows.filter(x => ends(c, x.place).length).map(tier)), carried = Math.min(...by.filter(x => name.get(x.id)).map(tier));
    // Rows that set the claim's points though no quote of theirs was confirmed: the letter takes the researcher's word for them.
    const points = Math.min(best, carried), confirmed = sure.filter(x => ends(c, x.place).length);
    stand.set(c.id, { confirmed: !!confirmed.length, rows: points < Math.min(...confirmed.map(tier)) ? usableRows.filter(x => !x.sure && ends(c, x.place).length && tier(x) === points) : [] });
    return { id: c.id, sub: c.sub, key: c.key, by: ids(by), against: ids(against), resolved: !!c.settled, ...(best < carried && { best }) };
  });
  // A page of unknown origin may be a copy of a named one: beside a named origin it speaks with that one's voice, not its own (colour and thickness). Its tier stays.
  const counted = claims.filter(c => L.asks.has(c.sub) && !shownWrong.has(c.id)), real = new Set([...L.pages.values()].filter(p => p.origin !== 'unknown').map(p => own(p.place))), namedIn = ids => ids.filter(i => real.has(S.get(i).origin)).sort(early).map(i => S.get(i).origin)[0], anyNamed = namedIn(counted.flatMap(c => [...c.by, ...c.against]));
  if (anyNamed) for (const c of counted) { const to = namedIn(c.by.slice()) || namedIn(c.against.slice()) || anyNamed; for (const k of ['by', 'against']) c[k] = c[k].map(i => { const s = S.get(i); if (real.has(s.origin)) return i; const as = c.id + ' ~ ' + i; S.set(as, { ...s, id: as, origin: to }); return as; }); }
  const ledger = { subs: [...L.asks.values()].map(a => ({ id: a.id, essential: a.essential, ...(left.get(a.id) && { open: true }) })), sources: [...S.values()].sort((a, b) => a.when[0] - b.when[0] || a.when[1] - b.when[1] || (a.id < b.id ? -1 : 1)), claims: counted }, badge = L.asks.size ? score(ledger) : null;
  // Where more work would pay: the least complete questions first, essential ones before the others.
  const next = (badge ? badge.subs : []).map(q => ({ ...q, text: L.asks.get(q.id).text })).filter(q => q.open || (q.dry === null ? -1 : q.dry) < 2).sort((a, b) => b.weight * (1 - b.complete) - a.weight * (1 - a.complete)).map(q => `${q.id} ${Math.floor(100 * q.complete)}%: ${q.text} ${q.open ? '(the report leaves it open)' : q.dry === null ? '(nothing yet)' : '(needs ' + (2 - q.dry) + ' more independent source' + (q.dry === 1 ? '' : 's') + ' that add nothing new)'}`);
  const last = L.parts[L.parts.length - 1], mine = now ? now.answer : last && last.answer, broken = faults.some(f => f.hard);
  // For each counted claim: whether a row of it has a confirmed quote, and the unconfirmed rows that set its points. unproved: those of key claims, as the report says them.
  const backing = counted.map(c => ({ id: c.id, key: c.key, confirmed: stand.get(c.id).confirmed, rows: stand.get(c.id).rows.map(x => ({ id: x.id, at: x.place })) }));
  const rank = p => p === mine ? -1 : L.parts.findIndex(x => x.answer === p);
  const unproved = [...new Set(backing.filter(c => c.key).flatMap(c => c.rows.map(x => x.id)))].map(x => x.split('#')).sort((a, b) => rank(a[0]) - rank(b[0]) || a[1] - b[1]).map(([p, n]) => p === mine ? n : p + ' row ' + n);
  if (badge && known[mine] && !broken) known[mine].badge = { letter: badge.letter, colour: badge.colour, fill: badge.fill, average: badge.average, width: badge.width, agreement: badge.agreement };      // history holds only badges that were shown
  // A part released with a hard fault stays open for repair, until a pass ends without one. Its claim rows stay fixed all the same.
  if (now && known[now.answer]) known[now.answer].released = true;                  // what a release check wrote into it is not the writer's
  const cur = now && L.parts.find(p => p.answer === now.answer);
  if (cur && broken && known[now.answer]) known[now.answer].open = known[now.answer].open || sound(cur);
  if (now && !broken) for (const [a, k] of Object.entries(known)) if (k.open) known[a] = { ...k, open: undefined };
  // E lines: sentences the auditor found to say more than their source. No points and no badge: of each audit the first three that can be read, and of those the ones whose words stand in the report.
  const over = [], read3 = new Map();
  for (const e of J.es) {
    const at = `${e.file} line ${e.line}`, mine = !now || e.part === now.answer, n = read3.get(e.part) || 0;
    if (e.unread) { if (mine) log.add(at + ': E line not understood'); continue; }
    read3.set(e.part, n + 1); if (n >= 3) continue;
    const body = read(e.part); if (body !== null && holds(body, e.words)) over.push(e); else if (mine) log.add(`${at}: E ignored: its words do not stand in ${e.part}`);
  }
  for (const x of J.twins) if (!now || x.part !== now.answer) log.add(x.text);      // that of the report now released is a soft fault of its audit, which the gate logs
  for (const x of J.xs) if (!x.counts && (!now || x.part === now.answer)) log.add(`${x.file} line ${x.line}: X not counted: ${x.why}`);
  // audit: the fault stands in a line of an audit file, or asks for a source or claim line where the auditor writes those. A line number is said as the file and line where it stands.
  for (const f of faults) {
    const n = /Ledger line (\d+)/.exec(f.text), at = n && J.lines[n[1] - 1];
    if (at && at.file !== 'ledger.md') { f.audit = true; f.part = at.file.replace(/^audit/, 'answer'); if (f.stays) f.text = `Ledger line ${n[1]}: ${f.stays} stays open: "settled by row" counts only when that row is in the report, its quote found on its page, and the reason does not say that the matter is open.`; }
    else if (f.sc && J.audited.has(f.part)) { f.audit = true; if (f.claim) f.text = `${f.claim} belongs to ${f.sub}, and the list of questions has no ${f.sub}. Write it with ${[...L.asks.keys()].join(' or ')}.`; }
    f.text = where(f.text, J.lines);
  }
  // Nothing is sent back that may not be repaired: a soft fault of an earlier part only where that part stayed open, and then not about a line that was read.
  const uniq = new Map(faults.filter(f => f.hard || !now || !f.part || f.part === now.answer || !f.own && !!(before.parts[f.part] || {}).open).map(f => [f.text, f]));
  // Wanted: accepted addresses whose text was not read, the newest part first, in each part the order of the ledger.
  const wanted = [...L.wanted].filter(([k]) => ok.has(k) && !had.has(k)).map(([, w]) => w).sort((a, b) => b.at - a.at || a.line - b.line).map(w => ({ ...w, question: (L.asks.get(w.sub) || {}).text || '' }));
  return { stood, badge, ledger, over, unproved, backing, faults: [...uniq.values()], notes: [...new Set(notes)], log: [...log], next, wanted, circles: [...L.asks.values()].filter(a => circles.has(a.id)).map(a => a.text), state: { version: 1, parts: known, read: [...had], wanted: [...ok] }, history: L.parts.filter(p => known[p.answer] && known[p.answer].badge).map(p => ({ answer: p.answer, date: p.date, ...known[p.answer].badge })) };
}
module.exports = { parse, build, line, svg, place, apart, plain, heading, claimed, wording, S_LINE, INCOMPLETE, DISPUTE, shown };
if (require.main === module) { const b = build(path.resolve(process.argv[2])); if (b.notes.some(n => /no record of the run that wrote it/.test(n))) { console.log('Research badge: none (no record of this run)'); process.exit(0); } console.log(line(b.badge)); console.log('Passes: ' + b.history.map(h => `${h.answer} ${h.letter} ${h.colour} ${h.fill}%`).join(' -> ')); [['Wanted', b.wanted.map(w => `${w.title}, ${w.url} (${w.why}), for: ${w.question}`)], ['To go deeper', b.next], ['Faults', b.faults.map(f => f.text)], ['Notes', b.notes]].forEach(([t, l]) => l.length && console.log(t + ':\n' + l.map(x => '- ' + x).join('\n'))); }
