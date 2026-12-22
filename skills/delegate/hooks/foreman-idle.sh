# Stop hook for a Foreman session; silent in every other session. Plain sh, sourced by the hook's
# own shell: on Windows, looking up "bash" can find WSL instead.
# Helpers running and no wake-up set: sends it back to set one, so a hung helper is noticed.
# Last helper finished: sends it back once to close out before it goes idle. A marker is made while
# helpers run and removed before that reminder, so there is no second one until a helper runs again.
input=$(cat)
case $input in
  *'"agent_type":"foreman"'* | *'"agent_type":"electrified-cortex-skills:foreman"'*) ;;
  *) exit 0 ;;
esac
pod=${CLAUDE_PROJECT_DIR:-.}
case $pod in *.foreman | *.foreman/) ;; *) pod=$pod/.foreman ;; esac
[ -d "$pod" ] || exit 0
marker=$pod/.helpers-ran
case $input in *'"type":"subagent"'*)
  : > "$marker"
  # Already sent back in this turn, or a wake-up is set: let it rest.
  case $input in *'"stop_hook_active":true'*) exit 0 ;; esac
  case $input in *'"session_crons":[]'*) ;; *) exit 0 ;; esac
  cat <<'JSON'
{"decision":"block","reason":"Automatic check, not a person: helpers are running and no wake-up is set, so a hung one would go unnoticed. Set one wake-up, one-shot, with CronCreate, for the latest time limit among them (read the clock first). When it fires, deal with any helper past its limit. No such tool: skip it. Then end with one line."}
JSON
  exit 0 ;;
esac
[ -e "$marker" ] || exit 0
rm "$marker" || exit 0
cat <<'JSON'
{"decision":"block","reason":"Automatic check, not a person: no helper is running. Before you go idle: 1. Anything you can start now: start it. 2. Finished work not yet reported: report it. 3. `free` not sent since the last helper ran: send it. 4. A message still due, not yet asked for, and no wake-up set for it: set one, one-shot, with CronCreate (read the clock first). 5. Wake-ups no longer needed: delete them. All of this already done: change nothing, end with one line."}
JSON
