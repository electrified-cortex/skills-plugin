---
name: repo
description: >-
  Sub-skill of delegate for a repository's work, or a folder's within it: find or
  start its Foreman, brief it and take its branches. Triggers - delegate repo work, find the foreman, start
  a foreman, spin up a foreman, run this repo's tasks.
---

# Repo

Read `../SKILL.md` first if not read: all of it applies.

Find or start Foreman:

One Foreman per scope: whole repo, or folder of it (monorepo: several Foremen may work at once). Scopes mustn't overlap: whole-repo Foreman rules out others; folder's Foreman rules out one for folder above or below. Look for other `.foreman/` folders before starting one, in submodule those of enclosing repos too; `.foreman/` counts even when its Foreman isn't running, until user removes it. Brief Foreman whose scope holds files; brief spanning scopes split by owner, `After:` links between parts. Foreman = ordinary session: sub-session of yours or own session; it may itself give briefs to another. Keeps record in `.foreman/` in its scope's folder of repo main checkout. Read `.foreman/status.md` there first:

No file, or first line `none`: Foreman in worktree may be unable to write it. Look for running Foreman by name (below), send briefs. None: start one.
Names session you can see and reach: send briefs.
Names one you can't see or reach: look by name too. None: tell user. Only if user says so, start another, saying in first prompt it replaces that one.
Turns you away: if because it stood down, start one; else tell user.

Replacing Foreman, only when user wants it: read `handover.md` in this folder first.

Foreman session named `Foreman: <repository>` (main checkout folder name) for whole repo; `Foreman: <repository>/<path>` for folder, path from repo root; number after for replacement. Session of that name already serves other repo: put parent folder first, `Foreman: <parent>/<repository>`. `ListAgents` shows running sessions. Can't list: ask user whether Foreman running before starting one.

Name session so others find it. With `start_session`, give that name as title and short handle of lower-case letters, digits, hyphens as `name` (e.g. `foreman-<repository>`), then keep it peer (`../SKILL.md`); call also wants `background` of at least 80 characters: give one: repo, scope, briefs follow.
Use Sonnet, medium effort (high for large or tangled work). Never run as sub-agent.

Foreman must keep instructions whole life, after compaction too; workers mustn't take them as theirs. `CLAUDE.md` does neither: every sub-agent reads it. So never put instructions in one. Run Foreman as own agent; instructions = its system prompt. Use first you can:

1. Pod. Do steps in `pod/setup.md` (copy-paste commands; files beside it named for where they land): find scope's folder, check overlap, make `.foreman/` there in repo main checkout, keep out of git, give it `.claude/settings.json` with key `"agent": "electrified-cortex-skills:foreman"`. Key is neither trust nor permission setting, so you may add it. `setup.md` says stop: tell user, stop. Start session with `.foreman/` as working folder, no worktree of own: Desktop app, `start_session` with that `cwd`; search for it before setup. None, or app refuses, as it may when another session started you or user on Remote Control: say so, use card (below), not pod; no `spawn_task` either, or user wants pod: give user folder and first prompt to open it themselves; command line, only where `../SKILL.md` allows, give user `cd .foreman && claude "<first prompt>"` to run, as shell tool can't run interactive session. Folder must be trusted: if not, tell user. Session there doesn't get repo's own `.claude/settings.json`, so its deny rules, hooks, settings don't apply to Foreman or workers. Without `pod/settings.local.json` copied to `.foreman/.claude/` Foreman can't reach repo. So ask user once, before starting it, covering start, that file access (reading and editing) and skipped settings; copy file only on their own yes (step 5 of `setup.md`). Any tighter rules than `auto`, and whatever of repo's own settings they want kept, are theirs to write: propose them, don't write them. Before deleting `.foreman/`, stand its Foreman down. Deleting costs Foreman's notes, incl. text of briefs it held, its settings, uncommitted work in its worktrees; Managers resend open briefs; committed branches stay. Start new Foreman after `git worktree prune`, which only drops entries whose folders are gone.
2. Command line: `--agent electrified-cortex-skills:foreman` from any folder.
3. Otherwise first prompt tells it to read and follow `<full path of delegate folder, one up from this one>/agents/foreman.md`, and re-read whenever context compacted.

Card: desktop app, no usable `start_session`, or pod setup blocked. Never ask user to run setup commands: card instead. One user click; no agent key or access file, steps 1 to 3 of `pod/setup.md` still apply: `spawn_task`, `cwd` = repo main checkout, name as title, prompt = first prompt plus way 3 instruction. Session opens in own worktree: role read from file; record and work trees may sit inside it, not `.foreman/` (find it by name; archive it only after branches merged and Foreman stood down); repo's own settings apply; folders outside repo go by its permission mode. Card can't pick model or effort: after first reply, set both as above (Desktop app: `set_session_model`, `set_session_effort`; may be deferred, search; app may ask user to approve). Can't: tell user once what to pick. Keep it peer too (`../SKILL.md`): detach likely refused, so tell user.

Whichever way, during setup, before Foreman first runs, do steps 1 to 3 of `pod/setup.md`: folder exists, `.foreman/` ignored by git via local exclude file, never tracked file.

Whichever way, first prompt (fill in `pod/first-prompt.txt`, with your own session id and title, from `get_session` with `"self"` (deferred tool: load first); can't get id: give title only, say so) gives own session name, says it is Foreman and who it answers to (only you; you first while others may add work, default; or every session equally), asks it to open first reply with its working folder, then first sentence under `Rules`, word for word, from its system prompt (way 3: from file it read), and send to you. It can't find own name elsewhere. Wrong agent name fails without error, leaves session with no role. Pod way, working folder not that `.foreman/`: wrong session, whatever it quotes. Don't send way 3: have user delete it and open `.foreman/` itself. Compare quote with same sentence in `agents/foreman.md`. Mismatch or none: agent didn't load (wrong name, plugin missing or off): tell user, and send same session way 3 instruction.

Give it work:

Send one brief per piece of formal work to be done and checked. Write briefs and messages to Foreman ultra-compressed: fragments, not sentences; no articles, filler, pleasantries or hedging; `X → Y` for cause or sequence; every modal, negation, condition, path, command, number and name kept. Terse not thin: goal, scope, done-when and what is ruled out stay. Foreman passes same style to its workers. Every brief opens with:

```text
Brief: <short unique name>
Priority: P1, P2 or P3
After: <briefs that must be done first, or none>
Before: <briefs that must wait for this one, or none>
```

Priority orders briefs sharing files: P1 first, P2 normal, P3 last. Briefs sharing no files, output folder or time measurement run at same time. `After:` and shared files hold back building and whatever needs earlier result; reading, planning, plan audit may start at once. Then rest of brief: what done means and how strongly it must be shown (e.g. seen running, or passing tests enough), steps you want by name when it needs more than quick check (plan audit, swarm, separate tester, final evaluator; step you name is minimum), base branch, whether new deps allowed, exact build and test commands known, with any setting they need. Name repo files work changes by path from repo root, so Foreman can tell which briefs overlap; brief for prose says what good enough. Briefs building on each other link with `After:`, so Foreman stacks them, not meet conflict. Name folders outside repo that build reads or writes, and any that mustn't be written to. User wants worktrees in particular place: say where; else Foreman picks. Asking to set something up or push branch needs no brief.

Don't ask for progress narration; don't read workers' output: ask for verdict and where evidence is. Expect nothing until work ready to review or merge, or needs ruling or blocked; ask when you or user want to know how it stands. To check without disturbing it, brief's arrival included, read `.foreman/status.md` in its scope; Foreman in own worktree (card) keeps it under working folder its first reply named. Foreman goes idle while workers run; normal; it messages you when needs you. Before you or user call it stuck, look for recent commits or changed files in its worktrees. `ruling needed` is question like any other; before sending ruling, check against code on branches it touches, any spec for that work, earlier rulings. Say when ruling stands for later briefs too; else it covers only brief it answers. `friction`, which comes with another report, is Foreman's note on what slowed it or could be better: pass to user, act only on their word.

Take branch:

On `branch ready`, check it and, if user allows, merge as `../SKILL.md` says. After merging, run commands `branch ready` listed, then send `merged <brief> as <sha>`. Send too when user merged branch. Branch may sit on other unmerged work: merge in order it states.

Finish:

End Foreman only with `stand down`; send that only to one that answers to you and holds no one else's work.

Related: `delegate`
