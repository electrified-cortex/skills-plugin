# Set up a researcher pod

Pod = folder user opens session in. They ask questions there; reports stay, each with research badge.

First tell user: single question needs no pod; `researcher` agent ships with plugin, needs no setup: "Have the researcher find out ..." works any session. Offer pod only to user wanting session that stays open and folder keeping reports. User who asked for pod gets one.

1. Folder. Use one user named. None named: ask where, suggest new folder `researcher`. Must be place they keep, not temp folder. Inside repo: ask whether reports committed; if not, add folder to repo's local exclude file.
2. Check. Folder holds `CLAUDE.md` whose first line exactly `# Researcher`: pod exists, change nothing, go to step 4. Any other `CLAUDE.md`: stop, tell user. Never overwrite or add to it.
3. Copy `pod.md` (beside this file) to `CLAUDE.md` in folder, unchanged. Make `reports/index.md` unless exists, content:

   ```markdown
   # Reports

   | Date | Question | Report | Badge or confidence |
   | --- | --- | --- | --- |
   ```

4. Hand over. User opens session. Tell them:
   - Desktop app: new session, choose folder, worktree option off, Sonnet.
   - Terminal: `cd "<folder>"`, then `claude --model sonnet`.
   - Then ask question. May be asked to trust folder, allow web fetches, writing files, running `node`. Their decisions.

Needs: plugin installed for user; project install not seen in other folder. Not sure: have them run `claude plugin install electrified-cortex-skills@electrified-cortex --scope user`. Node for badge; without it report keeps confidence level instead.

Works when first answer ends with path of report that is there.

Blocked any step: say what blocked, what user can do. Don't work round it. Change no settings yourself.
