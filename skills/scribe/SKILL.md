---
name: scribe
description: >-
  Write down what gets decided so it is not revisited: for work likely to
  outlast your context, above all research-heavy work where people or agents
  reach decisions, a disposable Scribe sub-agent records decisions, facts,
  reasons and notes, and keeps a current summary. Triggers - long or multi-day
  research or mission, compaction is likely, work resumes after compaction or
  restart, we already decided that, that's not what I said, what did we decide
  about, we keep going back and forth, you forgot, write that down, keep a
  running summary, a decision reverses an earlier one, about to re-ask or redo
  something settled. Not for: one-off tasks finished in one sitting with no
  compaction, personal preferences (memory).
---

The minimum bar: use a Scribe if likely to be compacted, or work continues in another session. Task finished in one sitting without compaction needs none.

Best on research-heavy work needing decisions, above all where person and agents, or agents among themselves, settle them. Record each so not revisited.

Hand record to a Scribe. Tell user once: "I could lose track of our decisions, so a Scribe is keeping the Canon." User declines → drop it.

By default Canon = `.scribe/<mission>/` at project root (main checkout); stays out of git unless user asks otherwise. May pick another folder (outside repo, or when no repo); keep that one out of git too. `TOOL` = full path of `canon.sh`, beside this file.

Start:

1. Find existing records: the folder your pointer note names, else `.scribe/*/canon.md`. Mission has one → reuse. Else pick short mission name.
2. Start Scribe: Agent tool, `subagent_type` `electrified-cortex-skills:scribe` (if none, `dispatch`, told to follow `agents/scribe.md` by full path), `model: sonnet`, `effort: low`. First prompt gives `CANON: <full path>` and `TOOL: <full path>`, then first request. Send each decision already made as `record:`, with user's exact words, its date and where seen. Not sure it still holds → record as `status: open`.
3. Keep name or id; message again with `SendMessage`. Gone, after restart, or history grown large → start new one on same folder. Nothing to hand over.
4. Leave pointer: one line in memory notes, `Canon for <mission>: <folder>. Decisions live there; ask the Scribe.`

What to give it:

Scribe knows only what you tell it; cannot see your conversation. Each time give:

What was decided, found or said, one item each.
Who from: user, you, or another agent, with user's exact words in quotes.
Evidence or reason: what was checked, file and line, commit.
Date, if not today.
What it replaces, if known.

When to send:

Scribe writes down anything you tell it. Canon folder holds `summary.md` (short overview, rewritten as things change), `canon.md` (everything that holds now, no noise), `record.md` (everything ever told, replaced items marked). Read any anytime.

`record:` in same turn a decision lands, changes or is dropped, or finding changes a fact. Say who decided, exact words, why. Send context and reasons too.
`check:` before acting or ruling on anything that may already be settled.
`ask:` for "what did we decide about X". Never answer that from memory.
`brief` after compaction or restart, before deciding anything.
Anything else worth keeping: `record:` it.

Canon is the one home for mission decisions: don't copy into memory or notes; point to it.

User's words override yours and other agents'; disagreement with no later user word settling it → matter stays open. Summary and entries differ → entries hold.

Wait for reply to `check:`, `ask:` or `brief` before acting on the matter.

On `CONFLICT` or `CONFLICTS`: user's decision on either side → show user both sides, let them decide. Between agents' decisions or findings, may settle it only if user has put you in charge of such calls; otherwise ask them. Then `record:` result.

Cannot start a Scribe → read `summary.md` and `canon.md`, or run `bash "TOOL" "<folder>" find <words>`. Record with `bash "TOOL" "<folder>" add`, one `name: value` per line on stdin: `topic`, `kind` (`user-decision`, `agent-decision`, `finding`, `advice` or `note`), `statement`, `source`; when needed `status`, `supersedes`, `alongside`, `date`, `evidence`, `keywords`, `verified`.

Related: `dispatch` (launch sub-agent), `delegate` (hand work to another session).
