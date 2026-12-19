# Replacing Foreman

Only when user wants one replaced, older one with no `.foreman/` included. Hand open work over before standing it down. Not its manager: ask user to pass these messages to it.

1. Do steps 1 to 3 of `pod/setup.md`.
2. Ask old one: take no new work, stop its workers, write what is open to `handover.md` in `.foreman/` folder step 1 made, by full path (old one with no folder of its own writes there too): each brief's text, sender, state, branch, worktree, what is unmerged, rulings still holding. Can't write there (own worktree, or write refused) → writes `handover.md` in own `.foreman/`, says so. It replies with full path once file is written.
3. Only after that reply, have user open new one as `SKILL.md` says; first prompt says whom it replaces. Give it that path; path not in its own `.foreman/` → it copies file there first. Tell it user wants it to take over open briefs there, ask it to confirm.
4. Once it confirms, send old one `stand down`, saying user wants it replaced, other senders' work included.

Old one unreachable: skip steps 2 and 4; give new one whatever record it left (`status.md`, notes).
