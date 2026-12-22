---
name: repo
description: >-
  Sub-skill of delegate for a repository's work, or a folder's within it: find its
  Foreman or have the user open one, brief it and take its branches. Triggers - delegate repo work, find the foreman, start
  a foreman, spin up a foreman, run this repo's tasks.
---

# Repo

Read `../SKILL.md` first if not read: all of it applies.

Find or start Foreman:

One Foreman per scope: whole repo, or folder of it (monorepo: several Foremen may work at once). Scopes mustn't overlap: whole-repo Foreman rules out others; folder's Foreman rules out one for folder above or below. Look for other `.foreman/` folders before offering one, in submodule those of enclosing repos too; `.foreman/` counts even when its Foreman isn't running, until user removes it. Brief Foreman whose scope holds files; brief spanning scopes split by owner, `After:` links between parts. Foreman = ordinary session user opens; it may itself give briefs to another. Keeps record in `.foreman/` in its scope's folder of repo main checkout. Read `.foreman/status.md` there first:

No file, or first line `none`: Foreman in worktree may be unable to write it. Look for running Foreman by name (below), send briefs. None: ask user (below).
Names session you can see and reach: send briefs.
Names one you can't see or reach: look by name too. None: tell user. Only if user says so, have them open another, first prompt saying it replaces that one.
Turns you away: if because it stood down, ask user (below) about new one; else tell user.

Replacing Foreman, only when user wants it: read `handover.md` in this folder first.

Foreman session named `Foreman: <repository>` (main checkout folder name) for whole repo; `Foreman: <repository>/<path>` for folder, path from repo root; number after for replacement. Session of that name already serves other repo: put parent folder first, `Foreman: <parent>/<repository>`. `ListAgents` shows running sessions. Can't list: ask user whether Foreman running before offering one.

Only user starts Foreman:

Foreman must run in `.foreman/` in main checkout, never in worktree of own: there it can't keep record where others look, and pins worktree that can't be removed while it lives. Session an agent starts can land in one. So never start Foreman yourself: not with `start_session`, `spawn_task` or any other card, `claude --bg`, `--worktree` or sub-agent. You prepare folder; user opens session.

Do steps 1 and 2 of `pod/setup.md` (only read). Then ask one question, with name, folder, and what step 5 says to tell them: "Would you like a Foreman for this repository?"

Yes, in Desktop app: they open it in folder you prepare.
Yes, in terminal: they run it there. With Remote Control on, also usable from Desktop app or phone.
No: do work with sub-agents, or session of its own (`../SKILL.md`). Don't ask again for this repo unless they bring it up.

Already asked for Foreman: ask only which of the two, still with what step 5 says to tell them. No answer, or no user to ask: go on as for No, start nothing, say so.

On yes, do steps 3 to 6 of `pod/setup.md`, then wait for Foreman's first reply. Suggest Sonnet, medium effort (high for large or tangled work); user picks it.

Foreman must keep instructions whole life, after compaction too; workers mustn't take them as theirs. `CLAUDE.md` does neither: every sub-agent reads it. So never put instructions in one. Run Foreman as own agent; instructions = its system prompt: `.foreman/.claude/settings.json` with key `"agent": "electrified-cortex-skills:foreman"`. Key is neither trust nor permission setting, so you may add it. `setup.md` says stop: tell user, stop. Folder must be trusted: if not, tell user.

Session there doesn't get repo's own `.claude/settings.json`, so its deny rules, hooks, settings don't apply to Foreman or workers. Without `pod/settings.local.json` copied to `.foreman/.claude/` Foreman can't reach repo. Copy only on user's own yes to that file access, which question above covers. Any tighter rules than `auto`, and whatever of repo's own settings they want kept, are theirs to write: propose them, don't write them.

Before deleting `.foreman/`, stand its Foreman down. Deleting costs Foreman's notes, incl. text of briefs it held, its settings, uncommitted work in its worktrees; Managers resend open briefs; committed branches stay. Have new Foreman opened after `git worktree prune`, which only drops entries whose folders are gone.

Foreman already running in worktree of own: keep sending it briefs. Tell user once, offer to replace it with one in `.foreman/` (`handover.md`) when its work is merged.

First prompt (fill in `pod/first-prompt.txt`, with your own session id and title, from `get_session` with `"self"` (deferred tool: load first); can't get id: give title only, say so) gives own session name, says it is Foreman and who it answers to (only you; you first while others may add work, default; or every session equally), asks it to open first reply with its working folder, then first sentence under `Rules`, word for word, from its system prompt, and send to you. It can't find own name elsewhere. Wrong agent name fails without error, leaves session with no role. Working folder not that `.foreman/`: wrong place, whatever it quotes. Send it no work; have user close it and open `.foreman/` itself, worktree off. First prompt not pasted as written, so no folder in reply: `get_session` with its id shows folder; ask it for quote. Compare quote with same sentence in `agents/foreman.md`. Mismatch or none: agent didn't load (wrong name, plugin missing or off): tell user, and tell same session to read and follow `<full path of delegate folder, one up from this one>/agents/foreman.md`, again whenever context compacted.

Running Foreman keeps role text its session was created with: plugin update, restart, compaction don't change it. Role changed in way that matters → tell user. They want new one: let it finish its work, then replace it (`handover.md`: writes record, user opens new one in `.foreman/`, old stands down); only user opens it. Can't be replaced yet: send it read-and-follow message above, to follow over its older text, user's direction + repo rules above it. Name installed version's file, `<installPath>/agents/foreman.md` (`installPath` of this plugin in `installed_plugins.json`, `user` entry if several); your own folder may be older. Stopgap: resend after each compaction.

Give it work:

Send one brief per piece of formal work to be done and checked. Write briefs and messages to Foreman ultra-compressed: fragments, not sentences; no articles, filler, pleasantries or hedging; `X → Y` for cause or sequence; every modal, negation, condition, path, command, number and name kept. Terse not thin: goal, scope, done-when and what is ruled out stay. Foreman passes same style to its workers. Every brief opens with:

```text
Brief: <short unique name>
Priority: P1, P2 or P3
After: <briefs that must be done first, or none>
Before: <briefs that must wait for this one, or none>
```

Priority orders briefs sharing files: P1 first, P2 normal, P3 last. Briefs sharing no files, output folder or time measurement run at same time. `After:` and shared files hold back building and whatever needs earlier result; reading, planning, plan audit may start at once. Then rest of brief: what done means and how strongly it must be shown (e.g. seen running, or passing tests enough), steps you want by name when it needs more than quick check (plan audit, swarm, separate tester, final evaluator; step you name is minimum), base branch, whether new deps allowed, exact build and test commands known, with any setting they need. Name repo files work changes by path from repo root, so Foreman can tell which briefs overlap; brief for prose says what good enough. Briefs building on each other link with `After:`, so Foreman stacks them, not meet conflict. Name folders outside repo that build reads or writes, and any that mustn't be written to. User wants worktrees in particular place: say where; else Foreman picks. Asking to set something up or push branch needs no brief.

Keep edits to `CLAUDE.md` and `.claude/` settings out of briefs: brief can't approve them, so Foreman holds them until user agrees in its own session. Have it draft text as file instead, for user to approve.

Don't ask for progress narration; don't read workers' output: ask for verdict and where evidence is. Expect nothing until work ready to review or merge, or needs ruling or blocked; ask when you or user want to know how it stands. To check without disturbing it, brief's arrival included, read `.foreman/status.md` in its scope; Foreman in own worktree (older one) keeps it under working folder its first reply named. Foreman goes idle while workers run; normal; it messages you when needs you. Before you or user call it stuck, look for recent commits or changed files in its worktrees. `ruling needed` is question like any other; before sending ruling, check against code on branches it touches, any spec for that work, earlier rulings. Say when ruling stands for later briefs too; else it covers only brief it answers. `friction`, which comes with another report, is Foreman's note on what slowed it or could be better: pass to user, act only on their word.

Take branch:

On `branch ready`, check it and, if user allows, merge as `../SKILL.md` says. After merging, run commands `branch ready` listed, then send `merged <brief> as <sha>`. Send too when user merged branch. Branch may sit on other unmerged work: merge in order it states.

Finish:

End Foreman only with `stand down`; send that only to one that answers to you and holds no one else's work.

Related: `delegate`
