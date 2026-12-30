# PreToolUse guard on WebFetch for two agents: electrified-cortex-skills:researcher and
# electrified-cortex-skills:research-source-checker.
# Silent for every other agent, the main session and every other tool. Plain sh, no jq. Run as a
# script it reads stdin. Sourced by the hook entry, which sets f to this file, it takes the input as
# $1, which no environment variable can set. Companion spec beside it.
# Usage: printf '%s' "$input" | sh researcher-url-guard.sh   or
#   (in the hook entry) f=<this file>; (set -- "$input"; . "$f")
# No set -e: the node part may end itself with a kill, and its status must not end this script.

# A refusal is exit 2 and one line. The address is never printed.
refuse() {
  printf 'researcher-url-guard: refused (%s). Do not retry. Report this address as not opened.\n' "$1" >&2
  exit 2
}

case $0 in
  *researcher-url-guard.sh) input=$(cat) ;;
  *)
    input=${1-}
    [ -n "$input" ] || refuse 'no input was handed to the guard' ;;
esac
LC_ALL=C
case $input in
  *'"agent_type":"electrified-cortex-skills:researcher"'* | *'"agent_type": "electrified-cortex-skills:researcher"'* | \
  *'"agent_type":"electrified-cortex-skills:research-source-checker"'* | \
  *'"agent_type": "electrified-cortex-skills:research-source-checker"'*) ;;
  *) exit 0 ;;
esac
case $input in
  *'"tool_name":"WebFetch"'* | *'"tool_name": "WebFetch"'*) ;;
  *) exit 0 ;;
esac

# From here on: allow only by reaching an exit 0.

# A hook that runs out of time may not block the fetch, so the work is bounded first.
[ "${#input}" -le 10000 ] || refuse 'hook input too long'

# The one url, read without doubt.
case $input in
  *'\u0075'* | *'\u0072'* | *'\u006c'* | *'\u006C'*) refuse 'escaped letters that could hide a url key' ;;
esac
case $input in
  *'"url"'*'"url"'*) refuse 'more than one url' ;;
  *'"url":"'*) ;;
  *) refuse 'no readable url' ;;
esac
rest=${input#*'"url":"'}
case $rest in
  *'"'*) ;;
  *) refuse 'no readable url' ;;
esac
url=${rest%%'"'*}
case ${rest#*'"'} in
  ','* | '}'*) ;;
  *) refuse 'no readable url' ;;
esac

[ -n "$url" ] || refuse 'empty url'
[ "${#url}" -le 500 ] || refuse 'address longer than 500 bytes'
# Bytes 1 to 32 and 127, spelled out: not every shell's character classes leave bytes above 127 alone.
low=$(printf '\001') del=$(printf '\177')
case $url in
  *\\*) refuse 'backslash or escape in the address' ;;
  *["$low"-' ']* | *"$del"*) refuse 'space or control character in the address' ;;
  *\"*) refuse 'double quote in the address' ;;
esac
# The one port that may be written out is the scheme's own.
case $url in
  [Hh][Tt][Tt][Pp]://*) port=:80 ;;
  [Hh][Tt][Tt][Pp][Ss]://*) port=:443 ;;
  *) refuse 'scheme is not http or https' ;;
esac
rest=${url#*://}
host=${rest%%[/?#]*}
host=${host%"$port"}
case $host in
  '') refuse 'no host' ;;
  *[!A-Za-z0-9.-]*) refuse 'user part, port or other character in the host' ;;
  .* | *..* | *.) refuse 'empty label or trailing dot in the host' ;;
  *.*) ;;
  *) refuse 'host without a dot' ;;
esac
case ${host##*.} in
  [A-Za-z]*) ;;
  *) refuse 'numeric host' ;;
esac
case ${host##*.} in
  [Ll][Aa][Nn] | [Ll][Oo][Cc][Aa][Ll] | [Ii][Nn][Tt][Ee][Rr][Nn][Aa][Ll] | [Hh][Oo][Mm][Ee] | \
  [Cc][Oo][Rr][Pp] | [Ii][Nn][Tt][Rr][Aa][Nn][Ee][Tt] | [Ll][Oo][Cc][Aa][Ll][Dd][Oo][Mm][Aa][Ii][Nn] | \
  [Ll][Oo][Cc][Aa][Ll][Hh][Oo][Ss][Tt] | [Tt][Ee][Ss][Tt] | [Ee][Xx][Aa][Mm][Pp][Ll][Ee] | \
  [Ii][Nn][Vv][Aa][Ll][Ii][Dd] | [Oo][Nn][Ii][Oo][Nn] | [Aa][Rr][Pp][Aa])
    refuse 'local or special-use name' ;;
esac
case .$host in
  *.[Nn][Ii][Pp].[Ii][Oo] | *.[Ss][Ss][Ll][Ii][Pp].[Ii][Oo] | *.[Xx][Ii][Pp].[Ii][Oo] | \
  *.[Ll][Oo][Cc][Aa][Ll][Tt][Ee][Ss][Tt].[Mm][Ee] | *.[Ll][Vv][Hh].[Mm][Ee])
    refuse 'name that carries an address' ;;
esac
# The fragment is never sent, so only the query counts against the 200.
sent=${url%%'#'*}
query=${sent#"${sent%%'?'*}"}
[ "${#query}" -le 200 ] || refuse 'query longer than 200 bytes'

# With node, the addresses behind the name are checked too.
command -v node >/dev/null 2>&1 || exit 0
case $0 in
  *researcher-url-guard.sh) me=$0 ;;
  *) me=${f:-} ;;
esac
js=${me%.sh}.js
{ [ -n "$me" ] && [ -r "$js" ]; } || refuse 'the address check is missing'
verdict=$({ printf '%s' "$input" | node "$js"; } 2>/dev/null)
case $verdict in
  ok) exit 0 ;;
  private) refuse 'the host resolves to a non-public address' ;;
  *) refuse 'the address check failed' ;;
esac
