#!/bin/sh
# Builds the proposal boards: for each of the five moments, one board per mode (newcomer =
# advice on, expert = advice off) and device, with the same fixture in every column:
# today's UI ("Oggi"), then A, B and C. Usage: moment-boards.sh <shots-dir> <out-dir>.
# Needs ImageMagick 7 (`magick`). Shots are named <dir>/m-<moment>-<new|exp>-<phone|desktop>.png;
# today's UI has no advice switch, so "Oggi" is oggi/<moment>-<phone|desktop>.png in both modes.
set -eu
S="$1"; O="$2"; mkdir -p "$O"
FONT=/System/Library/Fonts/Supplemental/Arial\ Bold.ttf
T=$(mktemp -d)
label() {
  magick "$1" -resize "$2"x -background '#111' -fill '#eee' -font "$FONT" -pointsize 26 \
    -gravity north -splice 0x56 -annotate +0+14 "$3" "$4"
}
for m in turn:"Il mio turno" save:"Il DM chiede un TS Destrezza" spell:"Leggere un incantesimo" damage:"«8 fuoco»" explore:"Fuori combattimento: cosa tiro?"; do
  k="${m%%:*}"; title="${m#*:}"
  for mode in new:"principiante (consigli accesi)" exp:"esperto (consigli spenti)"; do
    md="${mode%%:*}"; mt="${mode#*:}"
    for dv in phone desktop; do
      W=390; dvl=telefono; [ "$dv" = desktop ] && W=960 && dvl=computer
      ol="Oggi"; [ "$md" = exp ] && ol="Oggi (non si spegne)"
      label "$S/oggi/$k-$dv.png" $W "$ol" "$T/0.png"
      label "$S/a-diretta/m-$k-$md-$dv.png" $W "A · Diretta" "$T/1.png"
      label "$S/b-mano/m-$k-$md-$dv.png" $W "B · Mano" "$T/2.png"
      label "$S/c-guida/m-$k-$md-$dv.png" $W "C · Guida" "$T/3.png"
      if [ "$dv" = phone ]; then
        magick "$T/0.png" "$T/1.png" "$T/2.png" "$T/3.png" -background '#111' -splice 24x0 +append -splice 0x24 "$T/body.png"
      else
        magick "$T/0.png" "$T/1.png" -background '#111' -splice 24x0 +append -splice 0x24 "$T/r1.png"
        magick "$T/2.png" "$T/3.png" -background '#111' -splice 24x0 +append -splice 0x24 "$T/r2.png"
        magick "$T/r1.png" "$T/r2.png" -append "$T/body.png"
      fi
      magick "$T/body.png" -background '#111' -fill '#fff' -font "$FONT" -pointsize 34 -gravity northwest \
        -splice 0x76 -annotate +24+22 "$title · $mt · $dvl" "$O/m-$k-$md-$dv.png"
    done
  done
done
rm -rf "$T"; ls "$O"
