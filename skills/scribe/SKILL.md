---
name: scribe
description: >-
  Keep a lasting log of what's decided and learned in a piece of work, and turn
  it into a clear picture of where things stand whenever someone needs it. Log
  decisions and findings to files (not memory notes) as they happen, so they
  survive compaction. One log per topic, project, effort or mission, across
  sessions. Triggers - let's go with that, scrap that, do this instead, this changes the plan, starting
  long or multi-day work, about to compact, resuming after compaction/restart,
  write that down, what did we decide, we already decided that, that's not what
  I said, you forgot, we keep going back and forth, where do things stand,
  rebuild/clean the canon. Not for: one-sitting tasks, personal
  preferences (memory), routine progress, unrelated minutes or notes.
---

Keep a lasting log of what's decided and learned in a piece of work, and turn it into a clear picture of where things stand whenever someone needs it.

Log in files, word for word, the turn it happens: decisions, findings that change next step, open questions, settling answers. Not routine progress. Memory is lasting notes on user and project, not this.

Record:

One log per topic, project, effort or mission, across sessions; never per session, user or global. It's `.scribe/<subject>/` in main checkout (else workspace root). First list `.scribe/` there; reuse same subject under any name. Confined to worktree: copy it in, new files back before worktree goes. Memory: only its path.

One file each, written by shell so time is clock's, words exact (never type date or time):

```bash
s="<full path of .scribe>"; f="$s/<subject>/record/$(date +%F/%H%M%S.%3N)-topic-subject.md"
mkdir -p "${f%/*}" && echo '*' > "$s/.gitignore" && (set -C; cat > "$f") <<'SCRIBE_END'
user: exact words
SCRIBE_END
```

One command per record, in order said. Speaker: `user:`, `host:` or `<agent>:`; words stay unaltered, quotes, `$` and backticks included. Each must make sense alone: if not ("yes, do that one"), add last line `[note: <what it refers to>]`. Never overwrite one (write fails, name taken → run again), edit, rename or delete.

Read:

On resume, before big action, or asked what was decided: take newest `builds/` folder with two-line `stamp.md`. In the folder, list unread records: `find record -type f -path 'record/????-??-??/*' | grep -vxFf <build>/records.txt`. No output → read its `canon.md`, `conflicts.md`, `open.md`. Output, or no `records.txt` → build first. Not from memory, raw log or old `canon/`.

Canon is summary, can be wrong or miss something; records are truth. Before big action, read cited record.

Show user conflicts in their words; record answers. Never hand-edit `builds/`.

Build, rebuild, clean:

`dispatch`, `model: sonnet`, `effort: medium`, full paths:

`Read and follow <this skill's build.md>. Folder: <folder>. Previous: <build | none>. Max 60 tool calls, 20 min.`

Build (default): Previous = newest complete or `none`.
Rebuild (asked, or build looks wrong): Previous `none`. Delete older `YYYY-MM-DD-hhmmss` folders under `<folder>/builds/` only once new one has `canon.md`, `conflicts.md`, `open.md`, `records.txt`, two-line `stamp.md`.
Clean (no agent): delete `<folder>/builds` only.

No `stamp.md` → read last complete build, say it's behind; no loop. No complete build and build fails → read records themselves.

Builds write only in `builds/`, plus one old-canon copy in `record/0000-00-00/`.
