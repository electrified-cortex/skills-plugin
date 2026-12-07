---
name: repo
description: >-
  Sub-skill of delegate for a repository's work: find or start its Foreman, brief
  it and take its branches. Triggers - delegate repo work, find the foreman, start
  a foreman, spin up a foreman, run this repo's tasks.
---

Read `../SKILL.md` first if not yet: all of it applies. Adds what Foreman needs.

Find or start Foreman:
One Foreman per repo. Ordinary session: sub-session of yours or own session. Keeps record in `.foreman/` at root of repo main checkout. Check `.foreman/status.md` first:

No file or first line `none`: Foreman in worktree may be unable to write it. Look for running Foreman by name (below), send briefs. None: start one.
Names session you can see and reach: send briefs.
Names one you cannot see or reach: look by name too. None: tell user. Start another only if user says so, and say in its first prompt it replaces that one.
Turns you away: if because it stood down, start one. Else tell user.

Foreman's session named `Foreman: <repository>` (main checkout folder name, number after for replacement). `ListAgents` shows running sessions. Cannot list: ask user whether Foreman running before starting one.

Name session that way so others find it. Sonnet, medium effort (high for large or tangled work). First prompt: says it is Foreman, who it answers to (only you, you first while others may add work, default; or every session equally), and to read and follow `<full path of delegate folder, one up from this one>/agents/foreman.md`. Where you can pick `foreman` agent as session's own agent, pick it, leave out path. Never run as sub-agent.

Foreman for you alone can sit wherever in repo you start it. Shared, standing one does better with `.foreman/` as working folder: it can hold own `CLAUDE.md` (setup, worktree location, other standing rules) and `.claude/` settings with access one folder up, tighter than `auto` if wanted. Session there doesn't get repo's `.claude/settings.json`, so needed rules go in its own. Those rules are user's to write: propose, don't write.

Give work:
Send one brief per piece of formal work to be done and checked. Every brief opens with:

```text
Brief: <short unique name>
Priority: P1, P2 or P3
After: <briefs that must be done first, or none>
Before: <briefs that must wait for this one, or none>
```

P1 goes ahead of all not yet started. P2 normal. P3 waits until nothing else does. Then rest of brief, plus base branch, whether new deps allowed, exact build and test commands known, with any setting they need. Name folders outside repo that build reads or writes, and any that mustn't be written to. User wants worktrees in particular place: say where. Else Foreman picks. Asking it to set something up or push branch needs no brief.

Expect short reply with plan. Foreman goes idle while workers run: normal. It messages you when something needs you. Before calling it stuck (you or user), look for recent commits or changed files in its worktrees. `ruling needed` is question like any other. Before sending ruling, check it against code on branches it touches, any spec for that work, and your earlier rulings.

Take branch:
On `branch ready`, check it and, if user allows, merge as `../SKILL.md` says. After merging, run commands `branch ready` listed, then send `merged <brief> as <sha>`. Send it too when user merged branch. Branch may sit on other unmerged work: merge in order it states.

Finish:
End Foreman only with `stand down`. Send that only to one that answers to you and holds no one else's work.

Related: `delegate`
