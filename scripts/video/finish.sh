#!/usr/bin/env bash
# Final pass over the vp output: loudness to -16.5 LUFS integrated, true peak <= -2 dBTP, video stream copied, then prints the
# stream lengths and ebur128 figures recorded in evidence/video-v1.md.
# Usage: bash scripts/video/finish.sh <in-dir> <out-dir>    (in-dir holds the vp MP4s, by default the owner file drop)
# PRE and NAME may be given in the environment (a runner without python3, such as the ffmpeg image used by `berat`).
set -euo pipefail
IN=$1 OUT=$2
G="$(dirname "$0")/garis.json"
PRE=${PRE:-$(python3 -c "import json,sys;print(json.load(open(sys.argv[1]))['video']['awalan_filedrop'])" "$G")}
NAME=${NAME:-$(python3 -c "import json,sys;print(json.load(open(sys.argv[1]))['video']['nama'])" "$G")}
LN="loudnorm=I=-16.5:TP=-2:LRA=11,aresample=48000"
measure() { ffmpeg -hide_banner -nostats -i "$1" -af ebur128=peak=true -f null - 2>&1 | grep -E "^\s+(I|Peak):" | tr -s ' ' | tr '\n' ' '; }
for mix in muzik tanpa-muzik; do
  src="$IN/$PRE$NAME-desktop-16x9-$mix.mp4"
  if [ "$mix" = muzik ]; then dst="$OUT/$PRE$NAME-final.mp4"; else dst="$OUT/$PRE$NAME-final-tanpa-muzik.mp4"; fi
  ffmpeg -v error -y -i "$src" -c:v copy -af "$LN" -c:a aac -b:a 192k -shortest -movflags +faststart "$dst"
  printf '%s | ' "$(basename "$dst")"
  ffprobe -v error -show_entries stream=codec_type,width,height,duration -of csv=p=0 "$dst" | tr '\n' ' '
  printf '| '; measure "$dst"; printf '| sha256 %s\n' "$(sha256sum "$dst" | cut -c1-12)"
done
