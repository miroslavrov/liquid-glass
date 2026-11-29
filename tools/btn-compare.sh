#!/bin/bash
# usage: tools/btn-compare.sh <query> <tag> [ref]   -> out/btn-<tag>.png (native | web | diff x4 | 50% blend), prints MAE per button
REF=${3:-reference/shots/buttons-pattern-d0.png}; T=$2
rm -f out/btn-web-$2.png; tools/shot.sh "demo/buttons.html?$1" out/btn-web-$2.png
C="crop=480:840:0:460"
ffmpeg -loglevel error -y -i $REF -i out/btn-web-$2.png -filter_complex "[0]format=rgb24,$C,split=3[a][a2][a3];[1]format=rgb24,$C,split=3[b][b2][b3];[a][b]blend=all_mode=difference,curves=all='0/0 0.25/1 1/1'[d];[a3][b3]blend=all_mode=average[m];[a2][b2][d][m]hstack=inputs=4" out/btn-$2.png
for r in "glass 60 470 300 190" "prom 60 695 380 190" "plus 60 920 200 200" "pair 60 1165 390 200"; do read n x y w h <<<"$r"; printf "%s %s/%s  " $n $(python3 tools/mae.py $REF out/btn-web-$T.png $x $y $w $h) $(python3 tools/mae-blur.py $REF out/btn-web-$T.png $x $y $w $h); done; echo
