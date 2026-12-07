---
name: repo
description: >-
  Sub-skill of delegate for a repository's work: find or start its Foreman, brief
  it and take its branches. Triggers - delegate repo work, find the foreman, start
  a foreman, spin up a foreman, run this repo's tasks.
---

Read `../SKILL.md` first if not yet: all applies. This adds what Foreman needs.

Find or start Foreman:
One Foreman per repo. Ordinary session: sub-session or own session. Keeps record in `.foreman/` at root of repo main checkout. Check `.foreman/status.md` first:
No file, or first line `none`: Foreman in worktree may not write it, so look for running Foreman by name (below), send briefs. None: start one.
Names session you can see and reach: send briefs.
Names one you can't see or reach: look by name too. None: tell user. Only if user says so, start another; its first prompt says it replaces that one.
Turns you away: stood down → start one; else tell user.

Session named `Foreman: <repository>`: main checkout folder name, number suffix for replacement. `ListAgents` shows running sessions. Can't list → ask user if Foreman running before starting one.

Name session that way so others find it. Use Sonnet, medium effort (high for large or tangled work). First prompt: says it is Foreman; who it answers to (only you, you first while others may add work (default), or every session equally); read and follow `<full path of delegate folder, one up from this one>/agents/foreman.md`. Where you can pick `foreman` agent as session's own agent, pick it, omit path. NEVER run as sub-agent.

Foreman for you alone: start anywhere in repo. Shared, standing one does better with `.foreman/` as working folder. It can hold own `CLAUDE.md` (setup, worktree location, standing rules) and `.claude/` settings with access one folder up, tighter than `auto` if wanted. Session there doesn't get repo `.claude/settings.json`, so needed rules go in its own. Rules are user's to write: propose, don't write.

Give it work:

One brief per piece of formal work to do and check. Every brief opens:

```text
Brief: <short unique name>
Priority: P1, P2 or P3
After: <briefs that must be done first, or none>
Before: <briefs that must wait for this one, or none>
```

P1 goes ahead of all not started; P2 normal; P3 waits until nothing else does. Then rest of brief, base branch, whether new deps allowed, exact build and test commands you know, with any needed setting. User wants worktrees in particular place → say where; else Foreman picks. Asking it to set up something or push branch needs no brief.

Expect short reply with its plan. Foreman goes idle while workers run; normal; it messages when something needs you. Before you or user call it stuck, check recent commits or changed files in its worktrees. `ruling needed` is question like any other.

Take branch:

On `branch ready`: check it; if user allows, merge per `../SKILL.md`. After merge, run commands `branch ready` listed, then send `merged <brief> as <sha>`. Send too when user merged branch. Branch may sit on other unmerged work: merge in order it states.

Finish:

End Foreman only with `stand down`; send only to one that answers to you and holds no one else's work.

Related: `delegate`
