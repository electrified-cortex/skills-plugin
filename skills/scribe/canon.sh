#!/usr/bin/env bash
# canon.sh <canon-dir> add|find|show|topics|summary|build   (see canon.spec.md)
# Entries are files. canon.md (what holds now) and record.md (everything, ever)
# are generated from them and never edited by hand.
set -u
export LC_ALL=C

die() { echo "ERROR: $*" >&2; exit 1; }

[ $# -ge 2 ] || die "usage: canon.sh <canon-dir> add|find|show|topics|summary|build"
DIR=${1//\\//}; DIR=${DIR%/}; CMD=$2; shift 2
ENTRIES=$DIR/entries

# one line per entry: id status kind date topic statement source verified keywords evidence supersedes superseded-by
rows() {
  ls "$ENTRIES"/*.md >/dev/null 2>&1 || return 0
  awk '
    function emit() {
      if (seen) printf "%s\t%s\t%s\t%s\t%s\t%s\t%s\t%s\t%s\t%s\t%s\t%s\n", f["id"], f["status"], f["kind"], f["date"], f["topic"], f["statement"], f["source"], f["verified"], f["keywords"], ev, f["supersedes"], f["superseded-by"]
    }
    FNR == 1 { emit(); seen = 1; fence = 0; ev = ""; split("", f) }
    { sub(/\r$/, "") }
    $0 == "---" { fence++; next }
    fence == 1 { p = index($0, ":"); if (p) { v = substr($0, p + 1); sub(/^ /, "", v); f[substr($0, 1, p - 1)] = v }; next }
    fence > 1 && NF { ev = ev (ev == "" ? "" : " | ") $0 }
    END { emit() }
  ' "$ENTRIES"/*.md
}

line() { # rows on stdin -> short display lines
  awk -F '\t' '{ printf "%s %-10s %s %s [%s] %s%s\n", $1, $2, $4, $3, $5, $6, ($8 == "no" && $3 == "finding" ? " (unverified)" : "") }'
}

build() {
  mkdir -p "$DIR"
  {
    echo "# Canon"
    echo
    echo "Generated from entries/ by canon.sh. Do not edit. Only what holds now."
    for st in current open; do
      [ "$st" = open ] && rows | cut -f2 | grep -qx open && { echo; echo "# Open"; }
      rows | awk -F '\t' -v st="$st" '$2 == st && ($3 != "note" || st == "open")' | sort -t "$(printf '\t')" -k5,5 -k1,1 | awk -F '\t' '
        $5 != t { t = $5; printf "\n## %s\n\n", t }
        { printf "- [%s] %s (%s, %s%s; source: %s)\n", $1, $6, $3, $4, ($8 == "no" && $3 == "finding" ? ", unverified" : ""), $7 }'
    done
  } > "$DIR/canon.md"
  {
    echo "# Record"
    echo
    echo "Everything ever recorded, oldest first. Generated from entries/; do not edit."
    rows | awk -F '\t' '
      { printf "\n## %s [%s] %s (%s)\n\n%s\n\nSource: %s\n", $1, $5, $3, $4, $6, $7
        if ($10 != "") printf "Evidence: %s\n", $10
        if ($3 == "finding" && $8 == "no") print "Not checked."
        if ($11 != "") printf "Supersedes %s.\n", $11
        if ($2 == "superseded") printf "**SUPERSEDED by %s. No longer holds.**\n", $12
        if ($2 == "open") print "**Open: not settled.**" }'
  } > "$DIR/record.md"
}

set_field() { # file key value
  awk -v k="$2: " -v v="$3" '
    { sub(/\r$/, "") }
    $0 == "---" { fence++ }
    fence == 1 && index($0, k) == 1 { print k v; next }
    { print }
  ' "$1" > "$1.tmp" && mv "$1.tmp" "$1"
}

add() {
  topic= kind= statement= source= status=current verified=no keywords= supersedes= alongside= day= evidence=
  while IFS= read -r l || [ -n "$l" ]; do
    l=${l%$'\r'}; l=${l//$'\t'/ }
    [ -n "$l" ] || continue
    k=${l%%:*}; v=${l#*:}; v=${v# }
    case $k in
      topic) topic=$(printf '%s' "$v" | tr 'A-Z' 'a-z' | tr -cs 'a-z0-9' '-' | sed 's/^-//; s/-$//') ;;
      kind) kind=$v ;;
      statement) statement=$v ;;
      source) source=$v ;;
      status) status=$v ;;
      verified) case $v in yes|no) verified=$v ;; *) die "verified must be yes or no" ;; esac ;;
      keywords) keywords=$v ;;
      supersedes) supersedes=$(printf '%s' "$v" | tr ',' ' ') ;;
      alongside) alongside=$v ;;
      date) day=$v ;;
      evidence) evidence="$evidence$v"$'\n' ;;
      *) die "unknown field '$k'. Fields: topic kind statement source status verified keywords supersedes alongside date evidence" ;;
    esac
  done
  [ -n "$topic" ] || die "topic is required"
  [ -n "$statement" ] || die "statement is required (one line)"
  [ -n "$source" ] || die "source is required"
  case $kind in user-decision|agent-decision|finding|advice|note) ;; *) die "kind must be user-decision, agent-decision, finding, advice or note" ;; esac
  case $status in current|open) ;; *) die "status must be current or open" ;; esac
  if [ "$kind" = user-decision ]; then
    case $source in *'"'*|no-quote*) ;; *) die "a user-decision source needs the user's exact words in double quotes, or starts with 'no-quote'" ;; esac
  fi
  [ -n "$day" ] || day=$(date +%F)

  old=
  for id in $supersedes; do
    id=${id//[\[\]#]/}
    case $id in ''|*[!0-9]*) die "bad id '$id': supersedes takes entry numbers" ;; esac
    n=$((10#$id))
    f=$ENTRIES/$(printf '%04d' "$n").md
    [ -f "$f" ] || die "no entry $id"
    grep -q -E '^status: (current|open)' "$f" || die "entry $id is already superseded"
    if [ "$kind" = note ] && ! { grep -q '^kind: note' "$f" && grep -q '^status: open' "$f"; }; then die "a note can only supersede an open note"; fi
    if [ "$kind" != user-decision ] && grep -q '^kind: user-decision' "$f"; then die "only a user-decision can supersede the user's decision $id"; fi
    old="$old $(printf '%04d' "$n")"
  done

  if [ "$alongside" != yes ] && [ "$kind" != note ]; then
    clash=$(rows | awk -F '\t' -v t="$topic" -v old="$old " '$5 == t && $2 != "superseded" && $3 != "note" && index(old, " " $1 " ") == 0' | line)
    if [ -n "$clash" ]; then
      echo "CONFLICT: nothing recorded. Topic '$topic' holds entries this one does not replace:"
      echo "$clash"
      echo "Replaces them: name every one in 'supersedes:'. They still hold: add 'alongside: yes'. Unsure: add 'alongside: yes' and 'status: open', then tell the host."
      exit 3
    fi
  fi

  mkdir -p "$ENTRIES"
  base=${DIR%/*}
  case $base in .scribe|*/.scribe) [ -f "$base/.gitignore" ] || echo '*' > "$base/.gitignore" ;; esac
  last=$(ls "$ENTRIES" 2>/dev/null | sed -n 's/^\([0-9]*\)\.md$/\1/p' | sort | tail -1)
  id=$(printf '%04d' $((10#${last:-0} + 1)))
  file=$ENTRIES/$id.md
  ( set -C
    { printf -- '---\nid: %s\ntopic: %s\nkind: %s\nstatus: %s\ndate: %s\nstatement: %s\nsource: %s\nverified: %s\nkeywords: %s\nsupersedes: %s\nsuperseded-by: \n---\n' \
        "$id" "$topic" "$kind" "$status" "$day" "$statement" "$source" "$verified" "$keywords" "${old# }"
      printf '%s' "$evidence"; } > "$file" ) || die "could not create $file; run add again"
  for o in $old; do
    set_field "$ENTRIES/$o.md" status superseded
    set_field "$ENTRIES/$o.md" superseded-by "$id"
  done
  build
  echo "added $id [$topic]${old:+; superseded$old}"
  for o in $old; do
    grep -q "\[$o\]" "$DIR/summary.md" 2>/dev/null && echo "summary.md still cites superseded $o: rewrite it"
  done
  return 0
}

summary() { # stdin -> summary.md; every statement cites live entries
  mkdir -p "$DIR"
  tmp=$DIR/summary.tmp
  tr -d '\r' > "$tmp"
  grep -q '[^[:space:]]' "$tmp" || { rm -f "$tmp"; die "empty summary; summary.md unchanged"; }
  bad=$(awk -F '\t' '
    FILENAME == ARGV[1] { if ($2 != "superseded") live[$1] = 1; next }
    /^[[:space:]]*$/ || /^#/ { next }
    { s = $0; n = 0
      while (match(s, /\[[0-9][0-9][0-9][0-9]\]/)) {
        id = substr(s, RSTART + 1, 4); s = substr(s, RSTART + RLENGTH); n++
        if (!(id in live)) print "cites " id " (superseded or unknown): " $0 }
      if (!n) print "cites no entry: " $0 }
  ' <(rows) "$tmp")
  if [ -n "$bad" ]; then rm -f "$tmp"; echo "REFUSED: summary.md unchanged."; echo "$bad"; exit 3; fi
  mv "$tmp" "$DIR/summary.md"
  echo "wrote summary.md"
}

find_() {
  [ $# -ge 1 ] || die "find needs words"
  words=$(printf '%s ' "$@" | tr 'A-Z' 'a-z')
  out=$(rows | awk -F '\t' -v words="$words" '
    BEGIN { n = split(words, w, " ") }
    { hay = tolower($5 " " $6 " " $7 " " $9 " " $10); hits = 0
      for (i = 1; i <= n; i++) if (index(hay, w[i])) hits++
      if (hits) printf "%d\t%d\t%s\n", ($2 == "superseded" ? 0 : 1), hits, $0 }
  ' | sort -t "$(printf '\t')" -k1,1nr -k2,2nr | head -12 | cut -f3- | line)
  [ -n "$out" ] && echo "$out" || echo "NOT RECORDED: no entry matches"
}

case $CMD in
  add) add ;;
  find) find_ "$@" ;;
  show)
    [ $# -ge 1 ] || die "show needs ids"
    for id in "$@"; do
      case $id in ''|*[!0-9]*) die "show takes entry ids (numbers); use find for words" ;; esac
      f=$ENTRIES/$(printf '%04d' $((10#${id//[!0-9]/}))).md
      [ -f "$f" ] && cat "$f" || echo "no entry $id"
    done ;;
  topics) rows | awk -F '\t' '$2 != "superseded" { c[$5]++ } END { for (t in c) print t, c[t] }' | sort ;;
  summary) summary ;;
  build) build; echo "built $DIR/canon.md" ;;
  *) die "unknown command '$CMD'" ;;
esac
