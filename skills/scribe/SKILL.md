---
name: scribe
description: >-
  Write down what gets decided so it is not revisited: for work likely to
  outlast your context, above all research-heavy work where people or agents
  reach decisions, a disposable Scribe sub-agent records decisions, facts,
  reasons and notes, double-checks changes, and keeps a current summary.
  Triggers - long or multi-day research or mission, compaction is likely, work
  resumes after compaction or restart, we already decided that, that's not what I
  said, what did we decide about, we keep going back and forth, you forgot, write
  that down, keep a running summary, a decision reverses an earlier one, about to
  re-ask or redo something settled. Not for: one-off tasks finished in one
  sitting with no compaction, personal preferences (memory).
---

You = host: you tell Scribe things and act on its replies. Its own rules are in `agents/scribe.md`.

When to use one:

Minimum bar: you're likely to be compacted, or work continues in another session. Task you'll finish in one sitting without compaction needs none.

Do not announce it: this is your own bookkeeping. User tells you to stop → drop it.

One Scribe per subject:

Scribe looks after one subject: one story, project or investigation. Working on two → start two Scribes, each own folder. Never give one Scribe another subject's decisions.

Record lives in folder, never in Scribe. You choose folder; only one live Scribe writes to it: message the one you have, never run two.

Start:

1. Records live in `.scribe/` in your workspace (root of main checkout when there is repository). One folder per subject, named for it: directory listing is index. Subject has folder → reuse; `summary.md` in each says what it covers.
2. Otherwise give Scribe `.scribe/<subject>/`, let it write there. Tool keeps `.scribe/` out of git by itself. Other place only if user wants it; then note its path in your memory and keep it out of git (inside repository, add it to `.git/info/exclude`).
3. Start Scribe with Agent tool: `subagent_type` `electrified-cortex-skills:scribe` (if none, `dispatch`, told to follow `agents/scribe.md` by full path), `model: sonnet`, `effort: low`. First prompt gives `CANON: <full path>` and `TOOL: <full path>` (`canon.sh`, beside this file), then first request.
4. Send what already holds and still matters: standing decisions, findings that still bear on the work and questions that block it, as one short `record:`, not your notes. User's exact words where you have them; say where not sure it still holds. Leave settled history and stale items out.
5. Leave pointer, one line in your memory notes: `Scribe record for <subject>: <folder>. Ask the Scribe.`

Keep Scribe's name or id; message again with `SendMessage`. If gone, after restart or plugin update, or once its history grown large → start new one on same folder, send old one nothing more. Nothing to hand over.

What to send:

Scribe = court recorder, not partner. Tell it what was decided; it writes that down and challenges it on its own. Do not discuss the record with it.

Send:

- a decision, in words of whoever made it;
- a ruling that settles something open;
- a finding that changes what happens next;
- unanswered question that blocks work, saying it is unanswered;
- anything user asks you to write down.

Do not `record:` routine progress (commits, merges, builds) that changes no decision, your own hesitations or unsettled plans (test a plan with `check:`), or what is already implied. Decision or blocking question always goes. In doubt about anything else → leave it out.

Scribe cannot see your conversation. Per item: who from, user's exact words in quotes (incl. words like "instead" or "move it to"), reason or evidence in a line, date if not today. Several items in one message.

When to talk to it:

`record:`: in turn decision lands, changes or is dropped, or finding changes what happens next.
`check:`: before you act or rule on anything that may already be settled.
`ask:`: "What did we decide about X?" Never answer that from memory.
`brief`: after compaction or restart, before you decide anything.

Send a `record:` and carry on; handle its reply when it arrives, raise a `CONFLICT` even if already acted. Wait for reply to the others before you act on matter. Send fails, reply unreadable, or a `record:` answered `NOT RECORDED` → send once more. Still none: `record:` → start new Scribe on same folder or write it yourself (see Without Scribe); anything else → read the files.

Never narrate it:

Do not tell user you started a Scribe, sent it something, got a reply or had something recorded. Reply needing nothing from them gets no mention: carry on. Only these reach user, each in your own words, without talking about Scribe:

- conflict involving their decision;
- question only they can answer, when work needs it;
- something cannot be recorded at all;
- answer to their own question about what was decided.

Writing request:

Start with request word, then say it plainly, quoting whoever said it:

```text
record: the user said "move the release from Friday to Monday the 21st".
record: finding, checked: the release job skips tags without a "v" (release.yml:12).
record: the reviewer agent and I settled on squash merges, so a release is one commit.
check: we will announce the release on Tuesday the 22nd.
ask: what did we decide about the release date?
brief
```

These show what works well. Not fixed form: ask in your own words when that says it better; several requests in one message OK.

When it answers (reply: what you do):

`RECORDED`, `ALREADY`, `CONSISTENT`: nothing. Say nothing about it.
`REPLACED <id>: was "..."`: that is what was meant → nothing. Not → send correction.
`UNCLEAR <id>: <question>`: conversation already states answer → send that with quote. Otherwise ask whoever said it, once; ask user only when work needs the answer. Unanswered → stays open; don't chase. `record:` an answer, naming every entry it settles. Never guess.
`CONFLICT`, `CONFLICTS` with user's decision: show user their earlier words and new ones, ask: are you changing it? Then `record:` their answer, yes or no, in their words, naming entries it settles.
`CONFLICT`, `CONFLICTS` between agents' decisions, findings or advice: settle it only if user has put you in charge of such calls; otherwise ask them. Then `record:` result, naming entries it settles.
`NOT RECORDED`: user asked → say it isn't recorded. Don't fill it in.

Reading record:

Read any of these any time (file: holds):

`summary.md`: short overview in plain words, rewritten as things change.
`canon.md`: everything that holds now, and what is open.
`record.md`: everything ever told, replaced items marked.

Record is one home for subject's decisions: don't copy them into memory or notes; point to it.
User's words override yours and other agents'. Where they disagree and no later word from user settles it, matter stays open.
Summary and entries differ → entries hold.

Without Scribe:

Cannot start one → read `summary.md` and `canon.md`, or run `bash "TOOL" "<folder>" find <words>`. Record with `bash "TOOL" "<folder>" add`, one `name: value` per line on standard input: `topic`, `kind` (`user-decision`, `agent-decision`, `finding`, `advice` or `note`), `statement` and `source`, and when needed `status`, `supersedes`, `alongside`, `date`, `evidence`, `keywords` and `verified`. Do what `agents/scribe.md` asks of Scribe, above all: keep unclear item open, confirm change to user's decision before replacing it. Ask user only what work needs. Record unclear item as `status: open` before you ask, and rewrite summary with `summary` after recording.

Related: `dispatch` (how to launch sub-agent), `delegate` (handing work to another session).
