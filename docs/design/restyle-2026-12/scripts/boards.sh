#!/bin/sh
# Builds the two boards outside the five moments: the character list (today · A · B · C) and C
# before -> after the principles pass. The moment boards come from moment-boards.sh.
# Usage: boards.sh <shots-dir> <baseline-dir> <before-shots-dir> <out-dir>. Needs ImageMagick 7.
set -eu
S="$1"; B="$2"; BF="$3"; O="$4"; mkdir -p "$O"
FONT=/System/Library/Fonts/Supplemental/Arial\ Bold.ttf
T=$(mktemp -d)

# label <in> <width> <text> <out>: scale to width, add a caption bar on top
label() {
  magick "$1" -resize "$2"x -background '#111' -fill '#eee' -font "$FONT" -pointsize 26 \
    -gravity north -splice 0x56 -annotate +0+14 "$3" "$4"
}
row() { # out, then pairs of (file label)
  out="$1"; shift; i=0; files=""
  while [ $# -gt 0 ]; do i=$((i+1)); label "$1" "$W" "$2" "$T/c$i.png"; files="$files $T/c$i.png"; shift 2; done
  magick $files -background '#111' -splice 24x0 +append -splice 0x24 "$out"
}
W=390
row "$O/board-roster-phone.png" "$B/roster-phone.png" "Oggi" "$S/a-diretta/roster-phone.png" "A · Diretta" "$S/b-mano/roster-phone.png" "B · Mano" "$S/c-guida/roster-phone.png" "C · Guida"
row "$O/board-before-after-phone.png" "$BF/c-guida/play-phone.png" "C · prima" "$S/c-guida/m-turn-new-phone.png" "C · dopo"
W=960
row "$T/r1.png" "$B/roster-full-desktop.png" "Oggi" "$S/a-diretta/roster-desktop.png" "A · Diretta"
row "$T/r2.png" "$S/b-mano/roster-desktop.png" "B · Mano" "$S/c-guida/roster-desktop.png" "C · Guida"
magick "$T/r1.png" "$T/r2.png" -append "$O/board-roster-desktop.png"
row "$O/board-before-after-desktop.png" "$BF/c-guida/play-desktop.png" "C · prima" "$S/c-guida/m-turn-new-desktop.png" "C · dopo"
rm -rf "$T"; ls "$O"
