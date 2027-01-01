#!/bin/bash
# Rebuilds dist/js/interiors.js (rooms seen through windows) and the scans this lane added to dist/js/wall-maps.js.
# Every source is a Poly Haven asset (CC0), listed in CREDITS.md. Needs curl, ffmpeg and python3.
set -euo pipefail
cd "$(dirname "$0")/.."
work=${1:?usage: make-facade-photos.sh empty-download-dir}
mkdir -p "$work"
# Each panorama is turned by this many of its own 1024 columns so its best wall faces the street.
shops="colorful_studio:560 decor_shop:330 witsand_woolshop:500 cowboy_town_saloon:780 comfy_cafe:600 warm_bar:700 entrance_hall:380 gear_store:640"
homes="anniversary_lounge:900 cabin:520 combination_room:180 entrance_hall:380 fireplace:760 hotel_room:330 kiara_interior:100 lythwood_lounge:180 lythwood_room:880 reading_room:760 relax_inn_seaview_suite:300 wooden_lounge:430 art_studio:200 colorful_studio:560 autoshop_01:500 newman_cafeteria:250"
get() { [ -s "$work/$1.jpg" ] || curl -fsSL -A asset-fetch -o "$work/$1.jpg" "https://dl.polyhaven.org/file/ph-assets/HDRIs/extra/Tonemapped%20JPG/$1.jpg"; }
atlas() { # name cols cellWidth quality list...
  local name=$1 cols=$2 w=$3 q=$4; shift 4
  local args=() f="" refs="" i=0
  for e in "$@"; do
    get "${e%:*}"; args+=(-i "$work/${e%:*}.jpg")
    f+="[$i]scale=1024:512:flags=area,split[a$i][b$i];[a$i]crop=iw-${e#*:}:ih:${e#*:}:0[l$i];[b$i]crop=${e#*:}:ih:0:0[r$i];[l$i][r$i]hstack,scale=$w:$((w / 2)):flags=area,setsar=1[c$i];"
    refs+="[c$i]"; i=$((i + 1))
  done
  ffmpeg -nostdin -loglevel error -y "${args[@]}" -filter_complex "${f}${refs}concat=n=$i:v=1,tile=${cols}x$((i / cols))[o]" -map '[o]' -frames:v 1 -q:v "$q" "$work/$name.jpg"
}
# shellcheck disable=SC2086
atlas shops 2 1024 5 $shops
# shellcheck disable=SC2086
atlas homes 4 512 4 $homes
uri() { printf "'data:image/jpeg;base64,"; base64 < "$1" | tr -d '\n'; printf "'"; }
{ echo "'use strict';"; echo "// Rooms behind the windows: Poly Haven interior panoramas (CC0), packed by tools/make-facade-photos.sh. See CREDITS.md."
  echo "const ROOM_PHOTOS = {"; echo "  shops: $(uri "$work/shops.jpg"),"; echo "  homes: $(uri "$work/homes.jpg"),"; echo "};"; } > dist/js/interiors.js

scan() { # key asset colour-filter
  for k in Diffuse nor_gl Rough; do
    [ -s "$work/$2-$k.jpg" ] || { url=$(curl -fsSL -A asset-fetch "https://api.polyhaven.com/files/$2" | python3 -I -c "import json,sys; print(json.load(sys.stdin)['$k']['1k']['jpg']['url'])"); curl -fsSL -A asset-fetch -o "$work/$2-$k.jpg" "$url"; }
  done
  ffmpeg -nostdin -loglevel error -y -i "$work/$2-Diffuse.jpg" -vf "$3" -q:v 5 "$work/$1-c.jpg"
  ffmpeg -nostdin -loglevel error -y -i "$work/$2-nor_gl.jpg" -q:v 5 "$work/$1-n.jpg"
  ffmpeg -nostdin -loglevel error -y -i "$work/$2-Rough.jpg" -vf scale=512:512 -q:v 5 "$work/$1-r.jpg"
  local mean; mean=$(ffmpeg -nostdin -loglevel error -i "$work/$1-c.jpg" -vf scale=128:128:flags=area -f rawvideo -pix_fmt rgb24 - | python3 -I -c "
import sys; d=sys.stdin.buffer.read(); print([round(sum((v/255)**2.2 for v in d[c::3])/(len(d)//3),4) for c in range(3)])")
  # one line per scan, replaced in place
  python3 -I - "$1" "$work" "$mean" <<'P'
import base64, sys
key, work, mean = sys.argv[1:]; path = 'dist/js/wall-maps.js'
b = lambda s: 'data:image/jpeg;base64,' + base64.b64encode(open(f'{work}/{key}-{s}.jpg', 'rb').read()).decode()
line = f'PHOTO.{key} = {{"map": "{b("c")}", "nor": "{b("n")}", "rough": "{b("r")}", "mean": {mean}}};'
lines = [l for l in open(path).read().split('\n') if l and not l.startswith(f'PHOTO.{key} =')]
open(path, 'w').write('\n'.join(lines + [line]) + '\n')
P
}
scan w_stone stone_tile_wall "eq=contrast=0.92"
scan w_brick2 red_bricks_04 "eq=saturation=0.72:brightness=0.02"
ls -lh dist/js/interiors.js dist/js/wall-maps.js
