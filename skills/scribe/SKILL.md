---
name: scribe
description: >-
  Write down what gets decided so it is not revisited: for work likely to
  outlast your context, above all research-heavy work where people or agents
  reach decisions, a disposable Scribe sub-agent keeps notes, maintains the
  canon of what is decided, and speaks up on conflicts and open questions.
  Triggers - long or multi-day research or mission, compaction is likely, work
  resumes after compaction or restart, we already decided that, that's not what I
  said, what did we decide about, we keep going back and forth, you forgot, write
  that down, a decision reverses an earlier one, about to re-ask or redo
  something settled. Not for: one-off tasks finished in one sitting with no
  compaction, personal preferences (memory).
---

Scribe method: `agents/scribe.md`.

When to use one:
Likely to be compacted, or work continues in another session. Task you'll finish in one sitting needs none. User says stop → drop it.

Start:
1. One subject, one folder, one live Scribe. Folder: `.scribe/<subject>/` in workspace (main checkout root when repo; session confined to a git worktree → that worktree's root, Scribe can't write outside it; folder dies with worktree, so before worktree is removed copy it to main checkout's `.scribe/`, or ask user to); reuse subject's folder if any. Ensure `.scribe/.gitignore` holds `*`. Other place only if user wants; keep out of git.
2. Start via Agent tool: `subagent_type` `electrified-cortex-skills:scribe` (none → `dispatch`, told to follow `agents/scribe.md` by full path), `model: sonnet`, `effort: low`. First prompt gives `Folder: <full path>`; new folder → add what already holds and still matters.
3. Leave one line in memory notes: `Scribe record for <subject>: <folder>.` Don't copy decisions themselves into memory or notes.

Message same Scribe again with `SendMessage`. Gone, or history grown large → new one on same folder.

Tell it:
Decisions, rulings settling something open, findings changing what happens next, open questions, anything user asks you to write down. Not routine progress; do say when something open or pending gets done. Give who said it + exact words in quotes. Several items in one msg, send in turn it happens, carry on.

Ask it:
"What did we decide about X?", and before acting on something that may already be settled. Wait for answer before acting; don't answer from memory.

After compaction or restart, list folder's `canon/`, read `open.md` + pages on matter at hand before deciding anything.

When it speaks up:

| It says | What you do |
| --- | --- |
| `ok` | Nothing. |
| Could not save | New Scribe on a folder it can write; send the item again. |
| Conflict with user's decision | Show user their earlier words and new ones, ask which holds, send answer back. Raise even if already acted. |
| Conflict between agents or findings | User put you in charge of such calls → settle it, otherwise ask them. Send result back. |
| Open question | Answer already given → send it. Otherwise ask user when work needs it, send what they say. |

Can't be reached → send once more, then new one on same folder.

Stay quiet:
Don't talk to user about Scribe. Only a conflict, question needing them, and answer to their own question reach them, in your own words.

Related:
`dispatch` (launch sub-agent), `delegate` (hand work to another session).
