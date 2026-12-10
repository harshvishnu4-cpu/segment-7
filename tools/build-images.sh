#!/bin/bash
# Derives runtime images (assets/img) from the untouched Drive originals (assets/source).
# Only resizing, format conversion and rectangular crops are applied; no artwork is redrawn.
set -e
cd "$(dirname "$0")/.."
S=assets/source; O=assets/img; mkdir -p "$O"
ff() { ffmpeg -hide_banner -loglevel error -y "$@"; }
jpg() { ff -i "$S/$1" -q:v 3 "$O/$2.jpg"; }
png() { ff -i "$S/$1" -vf "scale=$3:-1:flags=lanczos" "$O/$2.png"; }
crop() { ff -i "$S/$1" -vf "crop=$3" "$O/$2.png"; }

jpg "image.png" scene-bus-conductor
jpg "image (1).png" scene-bank-clerk
jpg "image (2).png" scene-chemist
jpg "image (4).png" scene-neighbour
jpg "image (5).png" scene-clinic-receptionist
jpg "image (6).png" scene-shop-supervisor
jpg "image (7).png" scene-bank-queue
jpg "Railway enquiry window with train times.png" scene-railway-enquiry
jpg "image (13).png" scene-room12-end
# 7.1 stills. The door plate marked "12", next to Room 2, contradicts the story (Ananya does not know
# where Room 12 is; it is just past the Reception). Review of 10 December 2026: its digits are painted
# over with the plate's own colour, leaving a blank plate. Nothing else in the pictures is changed.
# Arguments: source, name, then the digits' box (x, y, w, h) and the plate colour, measured on the source.
blank12() { ff -i "$S/$1" -vf "drawbox=x=${3}:y=${4}:w=${5}:h=${6}:color=0x${7}:t=fill" -q:v 3 "$O/$2.jpg"; }
blank12 "image (14).png" story-ananya-leaves-room2-a 1137 277 34 32 035566
blank12 "image (15).png" story-ananya-leaves-room2-b 1137 277 34 33 02576b
blank12 "image (16).png" story-meera-walks-up 933 143 36 40 025f6d
blank12 "image (17).png" story-ananya-waves 933 143 36 40 026576
blank12 "image (18).png" story-walk-together 1254 127 30 36 02667b
# The narrator, supplied separately by the project owner (not in the Drive folder). Whole picture, no crop:
# only the flat lilac background is made transparent, so she is not shown in a card.
node tools/cut-narrator.mjs

png "image (8).png" bubble-slowly 900
png "image (9).png" bubble-one-detail 900
png "image (10).png" bubble-again 900
png "image (12).png" joining-words 1200
png "image (20).png" checklist-card 1200
png "image (11).png" ref-sana-chat 1200
png "image (19).png" ref-vocabulary-sheet 1200
png "image (21).png" face-delivery-stern 512
png "image (22).png" face-delivery-confused 512
png "image (26).png" face-delivery-happy 512
png "image (23).png" face-woman-happy 512
png "image (24).png" face-woman-confused 512
png "image (25).png" face-woman-stern 512

# Sana's profile picture, cropped from the supplied chat-screen reference.
crop "image (11).png" sana-avatar "178:178:118:230"
# Corridor passage (for 7.4 teaching pop-up), cropped from the corridor scene without Ananya.
ff -i "$S/image (14).png" -vf "crop=1020:938:0:0" -q:v 3 "$O/corridor-passage.jpg"

# Vocabulary pictures, cropped from the supplied vocabulary sheet (2 rows x 5).
V="image (19).png"
xs=(22 357 682 1007 1335); w=312
names1=(excuse-me repeat slowly corridor queue)
names2=(landmark just-past behind in-front-of across-from)
for i in 0 1 2 3 4; do
  crop "$V" "word-${names1[$i]}" "$w:290:${xs[$i]}:146"
  crop "$V" "word-${names2[$i]}" "$w:290:${xs[$i]}:552"
done

# Checklist icons, cropped from the supplied checklist card.
C="image (20).png"
ys=(222 366 505 636 776); n=(speech key pin point question)
for i in 0 1 2 3 4; do crop "$C" "icon-check-${n[$i]}" "190:118:70:${ys[$i]}"; done
echo "images built: $(ls $O | wc -l)"
