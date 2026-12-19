# Pod setup

Copy-paste steps for the repo sub-skill. Bash. `PODSRC` = full path of this folder. Files here are named for where they land.

1. Locate. `SCOPE` empty = whole repo, else folder path from repo root.

```bash
SCOPE=""
PODSRC="<full path of this pod folder>"
GITDIR=$(git rev-parse --path-format=absolute --git-common-dir)
WT=$(git --git-dir="$GITDIR" config core.worktree)
if [ -n "$WT" ]; then MAIN=$(git -C "$GITDIR" -C "$WT" rev-parse --show-toplevel); else MAIN=$(dirname "$GITDIR"); fi
POD="$MAIN${SCOPE:+/$SCOPE}/.foreman"
echo "MAIN=$MAIN POD=$POD"
```

2. Check. Stop and tell user if: another `.foreman/` sits in a scope above or below, even an empty one with no running Foreman (they must remove it); `$POD/CLAUDE.md` exists; `$POD/.claude/settings.json` has an `agent` other than `electrified-cortex-skills:foreman`. Needs git 2.31 or later.

```bash
find "$MAIN" -maxdepth 6 -name .foreman -type d -not -path '*/.git/*' -not -path '*/node_modules/*' -prune
cat "$POD/.claude/settings.json" "$POD/status.md" 2>/dev/null
ls "$POD/CLAUDE.md" 2>/dev/null
TOP="$MAIN"; while UP=$(git -C "$TOP" rev-parse --show-superproject-working-tree) && [ -n "$UP" ]; do TOP="$UP"; done
D="$MAIN"; while [ "$D" != "$TOP" ] && [ "$D" != "$(dirname "$D")" ]; do D=$(dirname "$D"); ls -d "$D/.foreman" 2>/dev/null; done
```

Last line prints one in an enclosing repo: ask user whether it covers this submodule.

3. Make the folder and keep it out of git (every scope):

```bash
mkdir -p "$POD/.claude"
git -C "$MAIN" check-ignore -q "$POD" || printf '.foreman/\n' >> "$(git -C "$MAIN" rev-parse --path-format=absolute --git-path info/exclude)"
git -C "$MAIN" check-ignore -v "$POD"
```

Last line must print the `.foreman/` rule. Never add it to a tracked file.

4. Agent key. No `settings.json`: copy. Exists: add only the `agent` key from `settings.json` by editing.

```bash
[ -e "$POD/.claude/settings.json" ] || cp "$PODSRC/settings.json" "$POD/.claude/settings.json"
```

5. Access, part of the one question the repo sub-skill asks before step 3. The access is the user's call; never set folder trust yourself. Tell them that `<name>` would run in `<POD>` with file access to the folder above `.foreman/` (reading, and editing as its permission mode allows), and that a session there skips the repo's `.claude/settings.json` (deny rules, hooks, settings don't apply). Only their own words to you count. On yes, run:

```bash
[ -e "$POD/.claude/settings.local.json" ] || cp "$PODSRC/settings.local.json" "$POD/.claude/settings.local.json"
```

No yes: copy nothing, go on without a Foreman. Blocked, here or in step 3 or 4: do not work round it. Tell the user what was blocked and offer to go on without a Foreman. A `settings.local.json` already there, tighter rules than `auto`, repo settings to keep: theirs to write.

More repos for this Foreman, only when the user wants it and the repo has no `.foreman/` of its own: name each folder, absolute path, in the same question. On yes add it to `permissions.additionalDirectories` in the file you copied (blocked, or file already theirs: leave it; that folder goes by the permission mode), and add to the first prompt: `Also in scope: <paths>.`

6. Hand over. The user opens it, never you. Fill in the paths and give them the first prompt in its own block to copy.

Desktop: new session, choose the folder `<POD>`, turn the worktree option off, pick model and effort, paste the first prompt.

Terminal: run these, then paste the first prompt (`--remote-control` is optional: it lets them use the session from the Desktop app or a phone):

```bash
cd "<POD>"
claude --remote-control "<name>"
```

First prompt: fill `first-prompt.txt` and send all of it. Other choices for "You answer to": "only me", or "every session equally". A replacement adds: "You replace <old name>." Folder not trusted: tell user.
