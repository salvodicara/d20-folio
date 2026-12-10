#!/bin/sh
# Builds the labelled comparison boards (today · A · B · C) from the prototype shots.
# Usage: boards.sh <shots-dir> <baseline-dir> <out-dir>. Needs ImageMagick 7 (`magick`).
set -eu
S="$1"; B="$2"; O="$3"; mkdir -p "$O"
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
row "$O/board-play-phone.png" "$B/combat-phone.png" "Oggi" "$S/a-diretta/play-phone.png" "A · Diretta" "$S/b-mano/play-phone.png" "B · Mano" "$S/c-guida/play-phone.png" "C · Guida"
row "$O/board-explain-phone.png" "$S/a-diretta/play-phone-explain.png" "A · spiegazione" "$S/b-mano/play-phone-explain.png" "B · carta girata" "$S/c-guida/play-phone-explain.png" "C · nota"
row "$O/board-mynumber-phone.png" "$S/a-diretta/mynumber-phone.png" "A · il mio numero" "$S/b-mano/mynumber-phone.png" "B · il mio numero" "$S/c-guida/mynumber-phone.png" "C · il mio numero"
row "$O/board-check-phone.png" "$S/a-diretta/check-phone.png" "A · Cosa tiro?" "$S/b-mano/check-phone.png" "B · Cosa tiro?" "$S/c-guida/check-phone.png" "C · Cosa tiro?"
row "$O/board-roster-phone.png" "$B/roster-phone.png" "Oggi" "$S/a-diretta/roster-phone.png" "A · Diretta" "$S/b-mano/roster-phone.png" "B · Mano" "$S/c-guida/roster-phone.png" "C · Guida"
W=960
row "$T/d1.png" "$B/combat-desktop.png" "Oggi" "$S/a-diretta/play-desktop.png" "A · Diretta"
row "$T/d2.png" "$S/b-mano/play-desktop.png" "B · Mano" "$S/c-guida/play-desktop.png" "C · Guida"
magick "$T/d1.png" "$T/d2.png" -append "$O/board-play-desktop.png"
row "$T/r1.png" "$B/roster-full-desktop.png" "Oggi" "$S/a-diretta/roster-desktop.png" "A · Diretta"
row "$T/r2.png" "$S/b-mano/roster-desktop.png" "B · Mano" "$S/c-guida/roster-desktop.png" "C · Guida"
magick "$T/r1.png" "$T/r2.png" -append "$O/board-roster-desktop.png"
W=800
for t in mynumber check explain; do
  f="$t-desktop"; [ "$t" = explain ] && f="play-desktop-explain"
  row "$O/board-$t-desktop.png" "$S/a-diretta/$f.png" "A · $t" "$S/b-mano/$f.png" "B · $t" "$S/c-guida/$f.png" "C · $t"
done
W=390 # the second phone frame per direction: what makes its interaction model different
row "$O/board-model-phone.png" "$S/a-diretta/diary-phone.png" "A · il diario della sessione" "$S/b-mano/list-phone.png" "B · la mano come elenco" "$S/c-guida/play-phone-explore.png" "C · fuori combattimento"
rm -rf "$T"; ls "$O"
