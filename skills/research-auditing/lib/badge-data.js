#!/usr/bin/env node
'use strict';
// badge-data.js : counts what the research run badge shows, from the run's own record. No model, no network, writes nothing.
//   badge-data.js <answer.md> <transcript.jsonl> [<brief file>] [--since <ISO time>]   prints the numbers as JSON; exit 0 = printed, 2 = cannot run
// Two kinds of value and nothing between them: counted here, or `own` = the researcher's own word. What is not known is null or "not checked", never a guess.
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const near = f => { for (const d of [__dirname, path.join(__dirname, '..', 'finish-check')]) if (fs.existsSync(path.join(d, f))) return require(path.join(d, f)); throw new Error('missing ' + f); };
const { facts, savedPdf, REDIRECTED } = near('facts.js'), { sections, rowsOf, twice, trimUrl, ADDRESS } = near('finish-check.js');
const textOf = c => Array.isArray(c) ? c.map(p => (p && p.text) || '').join(' ') : String(c || '');
// One address, one page. The query stays (view?id=1 and view?id=2 are two pages); only the usual tracking words go.
const place = u => { const [p, ...q] = String(u).replace(/#.*$/, '').split('?'), keep = q.join('?').split('&').filter(x => x && !/^(utm_\w+|gclid|fbclid)(=|$)/i.test(x)).join('&'); return p.replace(/^https?:\/\//i, '').replace(/^www\./i, '').replace(/\/+$/, '').toLowerCase().replace(/^([^\/:]*[^\/:.])\.(?=[\/:]|$)/, '$1') + (keep ? '?' + keep : ''); };
// The address of a row in the forms reports use: bare, in <>, in quotation marks, as a Markdown link; a DOI is its doi.org address. A ";" ends it only before a space, a further address or a further field ("confidence:").
const urlOf = row => { const lead = 'url:\\s*(?:\\[[^\\]|]*\\]\\(\\s*)?[<"\'`]*', of = re => (new RegExp(lead + re, 'i').exec(row) || [])[1], u = of('(https?:\\/\\/(?:[^\\s;|]|;(?![\\s;|]|[a-z]+\\s*:|$))+)'), d = u ? null : of('(?:doi:?\\s*)?(10\\.\\d{4,9}\\/(?:[^\\s;|]|;(?![\\s;|]|[a-z]+\\s*:|$))+)'); return trimUrl(u || (d ? 'https://doi.org/' + d : '')) || null; };
const base = f => path.basename(String(f));

// The run in time order, helpers included. One message stands on several lines with the same id: it counts once.
function record(transcript, since) {
  const extra = path.join(transcript.replace(/\.jsonl$/, ''), 'subagents');
  const files = [transcript, ...(fs.existsSync(extra) ? fs.readdirSync(extra).filter(f => f.endsWith('.jsonl')).sort().map(f => path.join(extra, f)) : [])];
  const events = [], messages = new Map(), use = new Map(), done = new Set(); let first = null, last = null, seq = 0;
  files.forEach((f, helper) => { for (const line of fs.readFileSync(f, 'utf8').split('\n')) {
    let j; try { j = JSON.parse(line); } catch (e) { continue; }
    const time = j.timestamp || ''; if (since && time && time <= since) continue;
    if (time) { if (!first || time < first) first = time; if (!last || time > last) last = time; }
    const m = j.message; if (!m) continue;
    if (j.type === 'assistant' && m.id && m.usage) { const old = messages.get(m.id) || { out: 0 }; messages.set(m.id, { model: m.model, helper: helper > 0, out: Math.max(old.out, m.usage.output_tokens || 0) }); }
    if (!Array.isArray(m.content)) continue;
    for (const x of m.content) {
      if (x.type === 'tool_use') use.set(x.id, x);
      if (x.type === 'tool_result' && use.has(x.tool_use_id) && !done.has(x.tool_use_id)) { done.add(x.tool_use_id); const u = use.get(x.tool_use_id); events.push({ name: u.name, input: u.input || {}, text: textOf(x.content), err: !!x.is_error, time, seq: seq++, ...(helper > 0 && { sub: true }) }); }
    }
  } });
  events.sort((a, b) => a.time < b.time ? -1 : a.time > b.time ? 1 : a.seq - b.seq);
  const all = [...messages.values()];
  return { events, models: [...new Set(all.map(m => m.model).filter(m => m && m !== '<synthetic>'))], turns: all.filter(m => !m.helper).length, tokens: all.reduce((a, m) => a + m.out, 0), date: last ? last.slice(0, 10) : null, seconds: first && last ? Math.round((Date.parse(last) - Date.parse(first)) / 1000) : null };
}

// How far each source was read. First how much, then how: 5 whole text, 4 whole page through a summary | 3 part of the text, 2 part of a page through a summary, 1 abstract, record or keyword search, 0 not opened.
// WHOLE and above = read to the end. The order only picks the best of several readings of one source; levels are never added up or averaged.
const WHOLE = 4, VERSION = 2;
const LEVEL = ['not opened', 'abstract, record or keyword search', 'part of the page, through a summary', 'part of the text', 'page, through a summary', 'whole text'];
const inner = (t, mark) => { const m = new RegExp('^-{5} ' + mark + ' ([0-9a-f]+) .*$', 'm').exec(t); if (!m) return ''; const a = m.index + m[0].length, b = t.indexOf('----- END ' + mark + ' ' + m[1], a); return t.slice(a, b < 0 ? undefined : b); };
// Nothing to read came back: no reply, raw PDF bytes, or no more than the tool's note on a saved binary file.
const nothing = t => /^\s*%PDF-/.test(t) || !t.replace(/(?:^\s*\[?Binary content |\n\[Binary content )[^\n]*(?:\s*\[WebFetch note: [^\n]*)?/g, '').trim();
// A short reply that only says the page cannot be read: it needs JavaScript, access is denied or blocked, a human check, a login or subscription in place of the article, or no content. Such a page was not opened.
const WALL = [
  /\b(?:please|needs? to|must|have to|has to|asks?(?: \w+){0,2} to|asking(?: \w+){0,2} to|message to|notice to|prompt to) (?:enable|turn on|activate) javascript\b/,
  /\b(?:page|site|website|app|application) (?:requires|needs) javascript\b|\bjavascript (?:is )?(?:disabled|not enabled|required) (?:in|on) (?:your|this|the) browser\b|^\W*javascript (?:is )?(?:disabled|required|not enabled)\b/,
  /^\W*(?:(?:error )?40[13]\W*)?(?:access (?:is )?(?:denied|forbidden|blocked)|forbidden|request blocked)\b(?!\s*(?:errors?|messages?|means?|occurs?|happens?|is\b|are\b))/,
  /\byou (?:do not|don't) have permission to (?:access|view|read) (?:this|the requested|")|\b(?:you have been|you've been|your (?:request|ip(?: address)?) (?:has been|was|is)) blocked\b/,
  /\baccess to (?:this|the requested) (?:page|site|website|content|article) (?:is|was|has been) (?:denied|forbidden|blocked|restricted)\b/,
  /\b(?:the|this) (?:page|site|website|url|response|content)(?: content)? (?:only )?(?:returned|returns|shows|displays|contains|is|says|indicates|consists of|is showing|gave)(?: only)?[^.]{0,60}\b(?:access (?:is |was )?(?:denied|forbidden|blocked)|403 forbidden|forbidden error|captcha|human verification|security check|verification challenge|(?:log|sign)[- ]?in (?:page|form|screen|prompt)|paywall)\b/,
  /\bverify(?:ing)? (?:that )?(?:you are|you're) (?:a )?(?:human|not a (?:ro)?bot)\b|\bare you (?:a )?(?:human|robot)\b|\b(?:complete|solve|pass) (?:the|a|this) captcha\b|\bchecking (?:your browser|if the site connection is secure)\b|^\W*just a moment(?:\.\.\.|\u2026|\W*$)/,
  /\bplease (?:log ?in|sign ?in|register) (?:in order )?to (?:continue|view|read|access|see)\b|^\W*(?:log ?in|sign ?in) (?:required )?to (?:continue|view|read|access)\b|\bsubscribe (?:now )?to (?:continue reading|(?:continue to )?read (?:the |this )?(?:full |whole |entire |rest of (?:the |this )?)?(?:article|story))\b/,
  /\b(?:the (?:provided|page|web ?page|returned|fetched) content|(?:the )?provided content|the content of (?:the|this) (?:page|url)|the (?:page|web ?page)) (?:is|appears(?: to be)?|seems(?: to be)?|was) (?:empty|blank|not (?:provided|available|included))\b|\bno (?:page |web ?page |readable |actual |article )?content (?:was |has been |is )?(?:provided|returned|available|found|included|retrieved)\b/,
];
const walled = t => { const s = t.toLowerCase().replace(/\u2019/g, "'").replace(/\s+/g, ' ').trim(); return s.length < 600 && !s.includes("[webfetch note: this page's text is") && WALL.some(r => r.test(s)); };
// A brief may name a paper a person supplied:  paper: paper-bridge-2025.pdf = https://doi.org/10.1000/x
const papersOf = brief => new Map([...String(brief || '').matchAll(/^paper:\s*(paper-[a-z0-9-]{1,60}\.pdf)\s*=\s*(https:\/\/\S+)\s*$/gim)].map(m => [m[1], m[2]]));
function sources(events, papers) {
  const S = new Map(), pdf = new Map(papers || []), hop = new Map();
  const at = u => { const k = place(u); if (!S.has(k)) S.set(k, { url: u, level: 0, text: '', ranges: [], size: 0, parts: new Set(), of: 0, order: null }); return S.get(k); };
  const up = (s, l, e) => { s.level = Math.max(s.level, l); if (s.order === null) s.order = e.seqNo; };
  events.forEach((e, i) => {
    e.seqNo = i; if (e.err) return;
    if (e.name === 'WebFetch' && e.input.url) {
      const u = String(e.input.url), saved = savedPdf(e.text);
      if (saved) { pdf.set(saved, u); at(u); return; }
      if (/No such tool available/.test(e.text)) return;
      if (/^\s*The server returned HTTP [345]\d\d/.test(e.text)) { at(u); return; }
      if (REDIRECTED.test(e.text)) { const to = (/Redirect URL[^\n]*?(https?:\/\/\S+)/i.exec(e.text) || [])[1]; at(u); if (to) hop.set(place(u), place(to)); return; }
      if (nothing(e.text) || walled(e.text)) { at(u); return; }
      const s = at(u), cut = [...e.text.matchAll(/\[WebFetch note: this page's text is (\d+) characters long and the answer above covers only characters (\d+) to (\d+)/g)].pop();
      s.words = true;
      if (cut) { s.size = +cut[1]; s.ranges.push([+cut[2], +cut[3]]); up(s, 2, e); let end = 0; for (const [a, b] of s.ranges.sort((x, y) => x[0] - y[0])) if (a <= end) end = Math.max(end, b); s.seen = end; if (end >= s.size) up(s, 4, e); } else up(s, 4, e);
    } else if (/pdf_text$/.test(e.name) && e.input.file && pdf.has(base(e.input.file)) || /lit_fulltext(_find)?$/.test(e.name) && e.input.pmcid) {
      const own = /pdf_text$/.test(e.name), head = e.text.split(/^-{5} (?:PAGE|PAPER) TEXT /m)[0], st = (/^status:\s*(.*)$/m.exec(head) || [])[1] || '', part = /\bpart (\d+) of (\d+)/.exec(head);
      const s = at(own ? pdf.get(base(e.input.file)) : 'https://europepmc.org/article/PMC/' + e.input.pmcid), body = inner(e.text, own ? 'PAGE TEXT' : 'PAPER TEXT');
      if (/^(READ\b|PARTIAL\b|PART \d+ OF)/.test(st)) { if (!body.trim() && /^-{5} (?:PAGE|PAPER) TEXT /m.test(e.text)) return;      // "read", and the frame holds nothing
        s.full = s.words = true; s.text += '\n' + body; if (part) { s.parts.add(+part[1]); s.of = +part[2]; } else { s.parts.add(1); s.of = 1; } if (/^PARTIAL/.test(st)) s.holes = true; up(s, s.parts.size >= s.of && !s.holes ? 5 : 3, e); }
      else if (/^SEARCH ONLY/.test(st)) { if (/^\s*\[(?:page \d+\]|part \d+)/m.test(body)) s.words = true; s.text += '\n' + body; up(s, 1, e); }
    } else if (/(lit_abstract|fda_label|ct_study)$/.test(e.name)) {
      const src = (/^source:\s*(https?:\/\/\S+)/m.exec(e.text) || [])[1]; if (src) { const s = at(src); s.words = true; s.text += '\n' + e.text; up(s, 1, e); }
    }
  });
  const end = k => { const seen = new Set(); while (hop.has(k) && !seen.has(k)) { seen.add(k); k = hop.get(k); } return k; };
  const only = k => { const v = k.includes('?') ? [] : [...S.keys()].filter(x => x.startsWith(k + '?')); return v.length === 1 ? v[0] : k; };   // cited without its query, and only one such page was opened
  const find = u => { const p = place(u), k = S.has(p) || hop.has(p) ? p : only(p), own = S.get(k), far = S.get(end(k)); return far && (!own || far.level > own.level) ? far : own || null; };
  find.full = [...S].filter(([, s]) => s.full).map(([k]) => k);      // the pages whose text itself was read, whole or in part
  return find;
}

// The answer file as it stood after each step, rebuilt from the run's own Write and Edit calls. null = cannot be rebuilt.
const claimsOf = t => JSON.stringify([...rowsOf(sections(t).Claims)].map(([n, r]) => [n, r.replace(/\s+/g, ' ').trim()]));
// Which file of this run is this answer? The one at the same path; for a copy kept elsewhere, the one that ended with the same claim rows. null = this run did not write it.
function ownPath(events, path, text) {
  const names = [...new Set(events.filter(e => e.name === 'Write' && !e.err).map(e => String(e.input.file_path || '').replace(/\\/g, '/').replace(/^.*?(?=research\/)/, '')).filter(p => /\/answer(-\d+)?\.md$/.test(p)))];
  if (names.includes(path)) return path;
  return names.find(p => { const v = versions([...events, { name: 'quote_check', input: { answer_path: p }, text: 'QUOTE CHECK' }], p).pop(); return v && v.text !== null && claimsOf(v.text) === claimsOf(text); }) || null;
}
function versions(events, answer) {
  let now = null; const out = [];
  for (const e of events) {
    if (/^(Write|Edit|MultiEdit)$/.test(e.name) && !e.err && String(e.input.file_path || '').replace(/\\/g, '/').endsWith(answer)) {
      if (e.name === 'Write') now = String(e.input.content);
      else for (const x of e.input.edits || [e.input]) { if (now === null) break; if (!x.old_string || !now.includes(x.old_string)) { now = null; break; } now = x.replace_all ? now.split(x.old_string).join(x.new_string) : now.replace(x.old_string, () => x.new_string); }
    }
    if (/quote_check$/.test(e.name) && !e.err && String(e.input.answer_path || '').endsWith(answer) && /^QUOTE CHECK/.test(e.text)) out.push({ text: now, reply: e.text });
  }
  return out;
}
const norm = s => s.toLowerCase().replace(/\[\s*(\d{1,3}|ref [^\]]{1,20}|page \d+)\s*\]/g, ' ').replace(/[\u2018\u2019\u201c\u201d]/g, "'").replace(/[\u2010-\u2015\u2212]/g, '-').replace(/[^a-z0-9.%-]+/g, '');
function inText(quote, text) { const p = quote.split(/\.\.\.|\u2026/).map(norm).filter(s => s.length >= 12), t = norm(text); if (!p.length) return null; const n = p.filter(s => t.includes(s)).length; return n === p.length ? 'FOUND' : n ? 'PARTIAL' : null; }
// Pieces of a cut quote ("...") with under 12 signs are left out without a word, by the station's quote_check and by inText(), each counting signs in its own way: nobody looked for them, so such a quote is found in part only.
// Small letters first, as the station's quote_check does it: then a Kelvin sign in brackets is a [k] in both.
const cutShort = (quote, by) => { const p = quote.toLowerCase().replace(/\[\s*(\d{1,3}|citation needed|note \d+|[a-z])\s*\]|&nbsp;/g, ' ').split(/\.\.\.|\u2026/); return p.length > 1 && p.some(s => /[\p{L}\p{N}]/u.test(s) && (by === 'quote_check' ? s.replace(/\s+/g, ' ').trim() : norm(s)).length < 12); };

// What a claim row says by itself, record or not.
function rowFacts(row) { const url = urlOf(row), quote = (/quote[^"\u201c]*["\u201c]([^"\u201d]{8,})["\u201d]/.exec(row) || [])[1] || null; return { url, quote, pageDate: (/page date:\s*(\d{4}(?:-\d{2}(?:-\d{2})?)?)/i.exec(row) || [])[1] || null, key: quote && url ? hash(place(url) + ' ' + norm(quote)).slice(0, 12) : null }; }
function count({ answer, answerPath, brief, run }) {
  const sec = sections(answer), rows = rowsOf(sec.Claims), supplied = papersOf(brief), find = sources(run.events, supplied), f = facts(run.events, supplied), line = k => { const m = new RegExp('^' + k + ':\\s*(.+)$', 'm').exec(answer); return m ? m[1].trim() : null; };
  const rel = ownPath(run.events, String(answerPath).replace(/\\/g, '/').replace(/^.*?(?=research\/)/, ''), answer), checks = rel ? versions(run.events, rel) : [], last = checks[checks.length - 1], then = last && last.text !== null ? rowsOf(sections(last.text).Claims) : null;
  const same = (a, b) => a !== undefined && b !== undefined && a.replace(/\s+/g, ' ').trim() === b.replace(/\s+/g, ' ').trim();
  const claims = [...rows].map(([n, row]) => {
    const { url, quote, pageDate, key } = rowFacts(row), s = url && find(url);
    let verdict = !quote ? 'NO QUOTE' : 'NOT CHECKED', by = null;
    if (quote && last && then && same(then.get(n), row)) { const m = new RegExp('claim ' + n + ': ([A-Z_]+)').exec(last.reply); if (m) { verdict = m[1] === 'NOQUOTE' ? 'NO QUOTE' : m[1].replace(/_/g, ' '); by = 'quote_check'; } }
    if (quote && /^(NOT CHECKED|UNREADABLE|NOT FETCHED BY POD)$/.test(verdict) && s && s.text) { const v = inText(quote, s.text); if (v) { verdict = v; by = 'text in the run record'; } }
    // quote_check reads straight marks only, rowFacts also ends at a curly one: either string cut short makes the quote found in part.
    if (verdict === 'FOUND' && [quote, (/quote[^"]*"([^"]{8,})"/.exec(row) || [])[1]].some(q => q && cutShort(q, by))) verdict = 'PARTIAL';
    return { n, url, place: s ? place(s.url) : url ? place(url) : null, pageDate, key, level: s ? s.level : 0, verdict, by, confidence: ((/confidence:\s*(high|medium|low)/i.exec(row) || [])[1] || '').toLowerCase() || null };
  });
  const cited = new Map(); for (const c of claims) if (c.url) { const s = find(c.url), k = s ? place(s.url) : place(c.url); const o = cited.get(k) || { place: k, level: c.level, rows: 0, order: s ? s.order : null, part: s && s.level === 3 && s.of ? [s.parts.size, s.of] : s && s.level === 2 ? [s.seen, s.size] : null }; o.rows++; cited.set(k, o); }
  const tally = (list, key) => list.reduce((o, x) => { o[x[key]] = (o[x[key]] || 0) + 1; return o; }, {});
  // Every source that opened, cited or not, in the order it was first read: what did the last three add?
  const opened = new Map(); for (const e of run.events) { const u = e.name === 'WebFetch' ? e.input.url : /lit_fulltext$/.test(e.name) ? 'https://europepmc.org/article/PMC/' + e.input.pmcid : null; const s = u && find(u); if (s && s.level) opened.set(place(s.url), s.order); }
  for (const c of cited.values()) if (c.level) opened.set(c.place, c.order);
  const inOrder = [...opened].sort((a, b) => a[1] - b[1]).map(x => x[0]), tail = inOrder.slice(-3);
  const asksLine = line('Asks'), asks = asksLine ? asksLine.split(';').map(x => ({ open: /\bopen\b/i.test(x), rows: [...x.matchAll(/\[(\d+)\]/g)].map(m => +m[1]) })) : null;
  const used = new Set([...(sec.Answer || '').matchAll(/\[(\d+(?:\s*[,\u2013-]\s*\d+)*)\]/g)].flatMap(m => m[1].split(',').flatMap(p => { const [a, b] = p.split(/[\u2013-]/).map(Number); return b > a && b - a < 40 ? Array.from({ length: b - a + 1 }, (_, i) => a + i) : [a]; }))), rank = { low: 0, medium: 1, high: 2 };
  const weakest = claims.filter(c => used.has(c.n) && c.confidence).sort((a, b) => rank[a.confidence] - rank[b.confidence])[0];
  const open = line('Formal checks still open');
  const d = {
    version: VERSION, inRecord: rel !== null, question: brief ? (brief.split('\n').map(x => x.trim()).find(x => x && !/^(budget|model|project|depth):/i.test(x)) || '').replace(/^#+\s*/, '').slice(0, 200) : null, date: run.date || null,
    own: { status: line('STATUS'), confidence: line('Confidence'), badged: /^Research badge: (?!none\b)/m.test(answer), stopped: line('Stopped because'), asks: asks && { said: asks.length, open: asks.filter(a => a.open).length, withRow: asks.filter(a => !a.open && a.rows.length && a.rows.every(n => rows.has(n))).length }, weakest: weakest ? { claim: weakest.n, confidence: weakest.confidence } : null },
    depth: { sources: cited.size, levels: tally([...cited.values()], 'level'), list: [...cited.values()].map(({ order, ...x }) => x) },
    quality: { claims: claims.length, verdicts: tally(claims, 'verdict'), list: claims, checkerRan: run.events.some(e => /quote_check$/.test(e.name) && !e.err && /^QUOTE CHECK/.test(e.text) && (rel === null || String(e.input.answer_path || '').endsWith(rel))) },
    gaps: { failed: f.failed.length, leftOut: f.leftOut.length, leftOutMore: f.leftOut.filter(x => { const id = /^https?:/i.test(x.source) ? x.source : 'https://europepmc.org/article/PMC/' + ((/PMC\d+/i.exec(x.source) || [])[0] || x.source), s = find(id), c = cited.get(s ? place(s.url) : place(id)); return !(c && c.level < WHOLE); }).length, formalOpen: open ? open.split(';').length : 0 },
    effort: inOrder.length >= 4 ? { opened: inOrder.length, lastThreeRows: [...cited.values()].filter(c => tail.includes(c.place)).reduce((a, c) => a + c.rows, 0), rows: claims.length, gain: inOrder.map(p => (cited.get(p) || { rows: 0 }).rows) } : { opened: inOrder.length, lastThreeRows: null, rows: claims.length, gain: inOrder.map(p => (cited.get(p) || { rows: 0 }).rows) },
    run: { models: run.models, seconds: run.seconds, turns: run.turns, tokens: run.tokens },
  };
  return { ...d, frame: frame(d), answerHash: hash(answer) };
}
// Rows with an address and no words, on a page whose text a tool returned: the words can still be copied from it.
const unworded = o => { const find = sources(o.run.events, papersOf(o.brief)); return count(o).quality.list.filter(c => c.url && c.verdict === 'NO QUOTE' && c.level && (find(c.url) || {}).words).map(c => c.n); };
// Green has to be earned; what is not known is amber at best.
// One fact, one reason: the number of reasons stands large on the badge, so a source read in part is not counted again as "parts left out".
const many = (n, one, more) => n + ' ' + (n === 1 ? one : more || one + 's');
function frame(d) {
  const red = [], amber = [], v = d.quality.verdicts, st = (d.own.status || '').split(/\s/)[0];
  if (st !== 'DONE') red.push(st ? 'status ' + st : 'no status'); if (!d.quality.claims) red.push('no claims'); if (v.MISSING) red.push(many(v.MISSING, 'quote') + ' not on the page'); if (d.depth.levels[0]) red.push(many(d.depth.levels[0], 'cited source') + ' never opened');
  if (!d.inRecord) amber.push('this answer is not in the run record'); const rest = d.quality.claims - (v.FOUND || 0) - (v.MISSING || 0); if (rest) amber.push(rest + ' of ' + d.quality.claims + ' claims without a confirmed quote');
  const part = [1, 2, 3].reduce((a, l) => a + (d.depth.levels[l] || 0), 0); if (part) amber.push(part + ' of ' + d.depth.sources + ' sources read in part');
  if (d.gaps.failed) amber.push(many(d.gaps.failed, 'page') + ' failed'); if (d.gaps.leftOutMore) amber.push(many(d.gaps.leftOutMore, 'more source') + ' with parts left out'); if (d.gaps.formalOpen) amber.push(many(d.gaps.formalOpen, 'formal check') + ' open');
  if (!d.own.asks) amber.push('asks not listed'); else { if (d.own.asks.open) amber.push(many(d.own.asks.open, 'ask') + ' open'); const no = d.own.asks.said - d.own.asks.open - d.own.asks.withRow; if (no) amber.push(many(no, 'ask') + ' without a claim'); }
  if (/^low/i.test(d.own.confidence || '') || !d.own.confidence && !d.own.badged) amber.push(d.own.confidence ? 'confidence Low' : 'no confidence given');
  return { colour: red.length ? 'red' : amber.length ? 'amber' : 'green', why: [...red, ...amber] };
}
// The badge's own line in the answer is left out, so that it can be added after the count.
const hash = t => crypto.createHash('sha256').update(t.replace(/\r/g, '').replace(/^Badge:.*\n?/gm, '')).digest('hex');
module.exports = { unworded, record, twice: t => twice(sections(t).Claims), count, papersOf, frame, hash, sources, sections, claimsOf, LEVEL, WHOLE, VERSION, claimRows: t => [...rowsOf(sections(t).Claims)].map(([n, row]) => ({ n, text: row, ...rowFacts(row) })), place, trimUrl, ADDRESS };
if (require.main === module) {
  const a = process.argv.slice(2), i = a.indexOf('--since'), since = i >= 0 ? a.splice(i, 2)[1] : null;
  try { const read = f => fs.readFileSync(f, 'utf8'); console.log(JSON.stringify(count({ answer: read(a[0]), answerPath: path.resolve(a[0]), brief: a[2] ? read(a[2]) : null, run: record(a[1], since) }), null, 1)); } catch (e) { process.stderr.write('badge-data: ' + e.message + '\n'); process.exit(2); }
}
