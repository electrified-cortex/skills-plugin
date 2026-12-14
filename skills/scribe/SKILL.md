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


Court recorder. You and user decide; Scribe writes it down, keeps canon, answers from it. Its method: `agents/scribe.md`.

## When to use one

You are likely to be compacted, or work continues in another session. Task you will finish in one sitting needs none. User tells you to stop → drop it.

## Start

1. One subject, one folder, one live Scribe. Folder is `.scribe/<subject>/` in your workspace (root of main checkout when there is a repository); reuse your subject's folder if it has one. Make sure `.scribe/.gitignore` holds `*`. Use another place only if user wants it, and keep it out of git.
2. Start with Agent tool: `subagent_type` `electrified-cortex-skills:scribe` (if there is none, `dispatch`, told to follow `agents/scribe.md` by full path), `model: sonnet`, `effort: low`. First prompt gives `Folder: <full path>`; for a new folder, add what already holds and still matters.
3. Leave one line in your memory notes: `Scribe record for <subject>: <folder>.` Do not copy the decisions themselves into memory or notes.

Message same Scribe again with `SendMessage`. If it is gone, or its history has grown large, start new one on same folder.

## Tell it

Decisions, rulings that settle something open, findings that change what happens next, open questions, and anything user asks you to write down. Not routine progress. Give who said it and their exact words in quotes. Put several items in one message, send it in the turn it happens, and carry on.

## Ask it

"What did we decide about X?", and before acting on something that may already be settled. Wait for answer before you act, and do not answer from memory.

After a compaction or restart, read `canon.md` before you decide anything.

## When it speaks up

| It says | What you do |
| --- | --- |
| `ok` | Nothing. |
| A conflict with a user's decision | Show user their earlier words and the new ones, ask which holds, and send back answer. Raise it even if you have already acted. |
| A conflict between agents or findings | Settle it if user has put you in charge of such calls, otherwise ask them. Send back result. |
| An open question | Send answer if it has been given. Otherwise ask user when work needs it, and send what they say. |

If it cannot be reached, send once more, then start new one on same folder.

## Stay quiet

Do not talk to user about the Scribe. Only a conflict, a question that needs them and the answer to their own question reach them, in your own words.

## Related

`dispatch` (how to launch a sub-agent), `delegate` (handing work to another session).
