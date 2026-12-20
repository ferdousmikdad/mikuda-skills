#!/bin/sh
# The real try on a Mac: makes the script, opens it in Photoshop and waits
# for the answer. Usage: tools/try.sh ["Adobe Photoshop 2027"] [plan.json]
cd "$(dirname "$0")/.." || exit 1
app="${1:-Adobe Photoshop 2027}"
node tools/live.js out ${2:+"$2"} || exit 1
rm -f out/result.json out/picture.txt out/picture.jpg
open -a "/Applications/$app/$app.app" out/live.psjs || exit 1
tries=0
until [ -s out/result.json ]; do
  tries=$((tries + 1))
  [ "$tries" -gt 240 ] && { echo "No answer. Is a box open in Photoshop?"; exit 1; }
  sleep 1
done
[ -s out/picture.txt ] && base64 -D -i out/picture.txt -o out/picture.jpg
node -e 'const r=JSON.parse(require("fs").readFileSync("out/result.json","utf8"));console.log(r.good?"GOOD":"NOT GOOD",r.why||"","\nnot tried:",r.untried.join(", ")||"none");for(const x of r.results)for(const d of x.done){const{layers,fonts,...rest}=d;console.log(JSON.stringify(rest))}'
