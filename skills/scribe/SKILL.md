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

Tell user once: "I could lose track of our decisions, so a Scribe is keeping the record." User declines → drop it.

One Scribe per subject:

Scribe looks after one subject: one story, project or investigation. Working on two → start two Scribes, each own folder. Never give one Scribe another subject's decisions.

Record lives in folder, never in Scribe. You choose folder; only one live Scribe writes to it: message the one you have, never run two.

Start:

1. Records live in `.scribe/` in your workspace (root of main checkout when there is repository). One folder per subject, named for it: directory listing is index. Subject has folder → reuse; `summary.md` in each says what it covers.
2. Otherwise give Scribe `.scribe/<subject>/`, let it write there. Tool keeps `.scribe/` out of git by itself. Other place only if user wants it; then note its path in your memory and keep it out of git (inside repository, add it to `.git/info/exclude`).
3. Start Scribe with Agent tool: `subagent_type` `electrified-cortex-skills:scribe` (if none, `dispatch`, told to follow `agents/scribe.md` by full path), `model: sonnet`, `effort: low`. First prompt gives `CANON: <full path>` and `TOOL: <full path>` (`canon.sh`, beside this file), then first request.
4. Send each decision already made as `record:`, with user's exact words, its date, where you saw it. Not sure it still holds → say so. Unanswered question → `record:` too, saying it is unanswered.
5. Leave pointer, one line in your memory notes: `Scribe record for <subject>: <folder>. Ask the Scribe.`

Keep Scribe's name or id; message again with `SendMessage`. If gone, after restart or plugin update, or once its history grown large → start new one on same folder, send old one nothing more. Nothing to hand over.

What to give it:

Scribe knows only what you tell it; cannot see your conversation. Give:

1. What was decided, found or said, one item each.
2. Who from: user, you, or another agent.
3. User's exact words, in quotes, including words like "instead" or "move it to".
4. Evidence or reason: what was checked, file and line, commit.
5. Date, if not today.

When to talk to it:

`record:`: in same turn decision lands, changes or is dropped, or finding changes fact. Also reasons, context, unanswered questions (say they are), anything else worth keeping.
`check:`: before you act or rule on anything that may already be settled.
`ask:`: "What did we decide about X?" Never answer that from memory.
`brief`: after compaction or restart, before you decide anything.

Wait for reply before you act on matter. No reply or unreadable → resend once. Still none → tell user a `record:` is not recorded, or that Scribe gave no answer to anything else.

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

`RECORDED`, `ALREADY`, `CONSISTENT`: nothing more.
`REPLACED <id>: was "..."`: mention to user what this replaced.
`UNCLEAR <id>: <question>`: ask whoever said it, user or agent, and wait. Conversation already states answer → send that with quote instead. Never guess. Then `record:` answer and name every entry it settles.
`CONFLICT`, `CONFLICTS` with user's decision: show user their earlier words and new ones, ask: are you changing it? Then `record:` their answer, yes or no, in their words, naming entries it settles.
`CONFLICT`, `CONFLICTS` between agents' decisions, findings or advice: settle it only if user has put you in charge of such calls; otherwise ask them. Then `record:` result, naming entries it settles.
`NOT RECORDED`: say it isn't recorded. Don't fill it in.

Reading record:

Read any of these any time (file: holds):

`summary.md`: short overview in plain words, rewritten as things change.
`canon.md`: everything that holds now, and what is open.
`record.md`: everything ever told, replaced items marked.

Record is one home for subject's decisions: don't copy them into memory or notes; point to it.
User's words override yours and other agents'. Where they disagree and no later word from user settles it, matter stays open.
Summary and entries differ → entries hold.

Without Scribe:

Cannot start one → read `summary.md` and `canon.md`, or run `bash "TOOL" "<folder>" find <words>`. Record with `bash "TOOL" "<folder>" add`, one `name: value` per line on standard input: `topic`, `kind` (`user-decision`, `agent-decision`, `finding`, `advice` or `note`), `statement` and `source`, and when needed `status`, `supersedes`, `alongside`, `date`, `evidence`, `keywords` and `verified`. Do what `agents/scribe.md` asks of Scribe, above all: ask about what is unclear, confirm change to user's decision before replacing it. Record unclear item as `status: open` before you ask, and rewrite summary with `summary` after recording.

Related: `dispatch` (how to launch sub-agent), `delegate` (handing work to another session).
