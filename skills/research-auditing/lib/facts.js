#!/usr/bin/env node
'use strict';
// facts.js <transcript.jsonl> : what a run really failed to read, from its own transcript. No model, no network, writes nothing.
// <transcript.jsonl> is the Stop hook's transcript_path; helper transcripts are read from the folder of the same name (subagents/).
// Prints { "failed": [{ "url", "reason" }], "leftOut": [{ "source", "what" }] }   exit 0 = printed, 2 = cannot run
// facts.js --selftest
const fs = require('fs'), path = require('path');
// A pdf_text reply that returned document text: READ, PARTIAL, PART k OF n, or a find with at least one hit.
const gotText = t => /^status: (READ\b|PARTIAL\b|PART \d+ OF \d+)/.test(t) || (/^status: SEARCH ONLY/.test(t) && /\[page \d+\] \(part \d+\)/.test(t));
// Messages of the fetch tool count only where the tool writes them: at the start of the reply, the note on a saved file also as the line that closes it. A page's words elsewhere are not believed.
const REDIRECTED = /^\s*(?:REDIRECT DETECTED|The URL redirects to a different host)/i;
const fileNote = t => (/^\s*(?:\[?Binary content |saved )[^\n]*|\n\[Binary content [^\n]*\](?:\s*\[WebFetch note: [^\n]*)?\s*$/.exec(t) || [''])[0];
const savedPdf = t => (/webfetch-\d+-[A-Za-z0-9_-]+\.pdf/.exec(fileNote(t)) || [])[0];
const textOf = c => Array.isArray(c) ? c.map(p => (p && p.text) || '').join(' ') : String(c);
const base = f => path.basename(String(f));
const clean = s => String(s).replace(/[\r\n|]+/g, ' ').replace(/\s+/g, ' ').trim();

function facts(events, supplied) {                                   // events: [{ name, input, text, err }] in call order
  const pdfRead = new Set(), pages = new Map(), pdfs = new Map(), papers = new Map(), cuts = new Map(), fileUrl = new Map(supplied || []);                          // supplied: files a person supplied -> their address, from the brief
  for (const e of events) if (/pdf_text/.test(e.name) && gotText(e.text)) pdfRead.add(base(e.input.file));
  for (const e of events) {
    if (e.name === 'WebFetch' && e.input.url) {
      if (/No such tool available/.test(e.text)) continue;                                   // not a page read
      const u = String(e.input.url).split('#')[0], saved = savedPdf(e.text);
      if (saved) fileUrl.set(saved, u);
      const pdf = /Binary content \(application\/pdf/.test(fileNote(e.text)) && !(saved && pdfRead.has(saved));
      const red = REDIRECTED.test(e.text);
      const http = (e.text.match(/^\s*The server returned (HTTP [345]\d\d[^.\n]{0,30})/) || [])[1];    // a 403 arrives as a normal result
      const to = red ? (e.text.match(/Redirect URL[^\n]*?(https?:\/\/\S+)/i) || [])[1] : null;
      const reason = http || (pdf ? 'PDF, no text obtained' : red ? 'redirected, new address not read' : e.err ? clean(e.text).slice(0, 80) : null);
      for (const n of e.text.matchAll(/\[WebFetch note: this page's text is (\d+) characters long and the answer above covers only characters (\d+) to (\d+)/g)) { const c = cuts.get(u) || { size: +n[1], seen: [] }; c.seen.push([+n[2], +n[3]]); cuts.set(u, c); }
      const old = pages.get(u) || { bad: true };
      pages.set(u, { bad: old.bad && reason !== null, reason: reason || old.reason, to: to ? to.split('#')[0] : old.to });
    }
    if (/lit_fulltext/.test(e.name) && e.input.pmcid && /^status: /m.test(e.text)) {   // open full text: same header lines, the source stands in the reply
      const head = e.text.split(/^-{5} PAPER TEXT /m)[0], k = 'https://europepmc.org/article/PMC/' + e.input.pmcid;
      const p = papers.get(k) || { read: new Set(), of: 0, left: new Set() }, part = head.match(/^part (\d+) of (\d+)$/m);
      if (part) { p.read.add(+part[1]); p.of = +part[2]; }
      for (const l of head.matchAll(/^left out:\s*(.*)$/gm)) p.left.add(clean(l[1]).slice(0, 120));
      papers.set(k, p);
    }
    if (/pdf_text/.test(e.name) && e.input.file) {
      const p = pdfs.get(base(e.input.file)) || { read: new Set(), of: 0, left: new Set(), whole: false, asked: false };
      const st = (e.text.match(/^status:\s*(.*)$/m) || [])[1] || '', part = e.text.match(/part (\d+) of (\d+)/i), left = e.text.split(/^-{5} PAGE TEXT /m)[0].matchAll(/^left out:\s*(.*)$/gm);      // the reader may print several; only its own header counts, not the page's text
      if (st) p.asked = true;
      if (/^(READ\b|PARTIAL\b|PART \d+ OF)/.test(st)) { p.whole = true; if (part) { p.read.add(+part[1]); p.of = +part[2]; } }
      if (/^UNREADABLE/.test(st)) p.left.add('unreadable: ' + clean((e.text.match(/^reason:\s*(.*)$/m) || [])[1] || 'no reason given'));
      for (const l of left) p.left.add(clean(l[1]).slice(0, 120));
      pdfs.set(base(e.input.file), p);
    }
  }
  const find = a => [a, a.replace(/\/$/, ''), a + '/'].filter(k => pages.has(k)).sort((x, y) => pages.get(x).bad - pages.get(y).bad)[0];
  // A supplied file that was read is the paper at its address: not opening that address (or where it redirects) is then no failure.
  for (const [file, url] of supplied || []) if (pdfRead.has(file)) { const seen = new Set(); for (let k = find(url.split('#')[0]); k && !seen.has(k); k = pages.get(k).to && find(pages.get(k).to)) { seen.add(k); pages.get(k).bad = false; } }
  for (const [u, v] of pages) {                            // a redirect is read if the end of its chain was read
    let t = v.to && find(v.to); const seen = new Set([u]);
    while (v.bad && t && !seen.has(t)) { seen.add(t); if (!pages.get(t).bad) v.bad = false; else t = pages.get(t).to && find(pages.get(t).to); }
  }
  const failed = [...pages].filter(([, v]) => v.bad).map(([url, v]) => ({ url, reason: clean(v.reason || 'no reason given') }));
  const leftOut = [];
  for (const [file, p] of pdfs) {
    if (!p.asked || !fileUrl.has(file)) continue;
    const what = [...p.left];
    if (!p.whole && !what.some(w => w.startsWith('unreadable'))) what.push('only searched by keyword, not read through');
    else if (p.of && p.read.size < p.of) what.push(`only ${p.read.size} of ${p.of} parts read`);
    if (what.length) leftOut.push({ source: fileUrl.get(file), what: what.join('; ') });
  }
  for (const [source, c] of cuts) {                         // the fetch tool says itself how much of a long page it did not read
    let end = 0; for (const [a, b] of c.seen.sort((x, y) => x[0] - y[0])) if (a <= end) end = Math.max(end, b);
    if (end < c.size) leftOut.push({ source, what: `only the first ${end} of ${c.size} characters read` });
  }
  for (const [source, p] of papers) {
    const what = [...p.left]; if (!p.of) what.push('only searched by keyword, not read through'); else if (p.read.size < p.of) what.push(`only ${p.read.size} of ${p.of} parts read`);
    if (what.length) leftOut.push({ source, what: what.join('; ') });
  }
  return { failed, leftOut };
}

function eventsOf(transcript, since) {                      // since: ISO time; earlier events belong to an earlier brief of the same session
  const extra = path.join(transcript.replace(/\.jsonl$/, ''), 'subagents');
  const files = [transcript, ...(fs.existsSync(extra) ? fs.readdirSync(extra).filter(f => f.endsWith('.jsonl')).map(f => path.join(extra, f)) : [])];
  const use = new Map(), out = [];
  for (const f of files) for (const line of fs.readFileSync(f, 'utf8').split('\n')) {
    let j; try { j = JSON.parse(line); } catch (e) { continue; }
    if (since && j.timestamp && j.timestamp <= since) continue;
    const c = j.message && j.message.content; if (!Array.isArray(c)) continue;
    for (const x of c) {
      if (x.type === 'tool_use') use.set(x.id, x);
      if (x.type === 'tool_result' && use.has(x.tool_use_id)) { const u = use.get(x.tool_use_id); out.push({ name: u.name, input: u.input || {}, text: textOf(x.content), err: !!x.is_error }); }
    }
  }
  return out;
}

function selftest() {
  const web = (url, text, err) => ({ name: 'WebFetch', input: { url }, text, err: !!err }), pdf = (file, text) => ({ name: 'mcp__pdf-text__pdf_text', input: { file }, text });
  const bin = f => `Binary content (application/pdf) saved to /x/${f}`;
  const f = facts([
    web('https://a.org/1', 'The server returned HTTP 403 Forbidden.'), web('https://a.org/2', 'ok text'),
    web('https://a.org/3', 'REDIRECT DETECTED ... Redirect URL (from x): https://a.org/2'),
    web('https://a.org/4', 'REDIRECT DETECTED ... Redirect URL: https://a.org/9'),
    web('https://a.org/p', bin('webfetch-1-aa.pdf')), web('https://a.org/q', bin('webfetch-2-bb.pdf')), web('https://a.org/r', bin('webfetch-3-cc.pdf')),
    pdf('webfetch-1-aa.pdf', 'status: PART 1 OF 3\npart 1 of 3\n'), pdf('webfetch-3-cc.pdf', 'status: SEARCH ONLY\n"x" not found in the extracted text\nleft out: pages with little text: 4'),
  ]);
  const got = JSON.stringify([f.failed.map(x => x.url), f.leftOut.map(x => x.source + ' | ' + x.what)]);
  const want = JSON.stringify([['https://a.org/1', 'https://a.org/4', 'https://a.org/q', 'https://a.org/r'],
    ['https://a.org/p | only 1 of 3 parts read', 'https://a.org/r | pages with little text: 4; only searched by keyword, not read through']]);
  console.log(got === want ? 'selftest ok' : 'SELFTEST FAIL\n' + got + '\n' + want);
  return got === want ? 0 : 1;
}

module.exports = { facts, eventsOf, gotText, savedPdf, REDIRECTED };
if (require.main === module) {
  if (process.argv[2] === '--selftest') process.exit(selftest());
  try {
    if (process.argv.length !== 3) throw new Error('usage: facts.js <transcript.jsonl>');
    process.stdout.write(JSON.stringify(facts(eventsOf(process.argv[2]))) + '\n');
  } catch (e) { process.stderr.write('facts: ' + e.message + '\n'); process.exit(2); }
}
