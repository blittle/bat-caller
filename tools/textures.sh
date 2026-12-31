#!/bin/sh
# Download the photo textures and shrink them into web/photos. Needs curl, unzip, ffmpeg and cwebp.
# All are CC0 (free for any use): surfaces from polyhaven.com, leaves and grass from ambientcg.com.
set -e
out="$(cd "$(dirname "$0")/.." && pwd)/web/photos"
work="$(mktemp -d)"
mkdir -p "$out"
cd "$work"
surface() {
  curl -sfL -A "texture-fetch/1.0" "https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/$1/$1_diff_1k.jpg" -o "$1.jpg"
  cwebp -quiet -q 78 -resize "$3" "$3" "$1.jpg" -o "$out/$2.webp"
}
# Cut-outs: the photo's color, with its opacity map as transparency.
cutout() {
  curl -sfL -A "texture-fetch/1.0" "https://ambientcg.com/get?file=$1_1K-JPG.zip" -o "$1.zip"
  mkdir "$1" && unzip -qo "$1.zip" -d "$1"
  ffmpeg -loglevel error -y -i "$1/$1_1K-JPG_Color.jpg" -i "$1/$1_1K-JPG_Opacity.jpg" -filter_complex "[1]format=gray[a];[0][a]alphamerge" -frames:v 1 "$1.png"
  cwebp -quiet -q 80 "$1.png" -o "$out/$2.webp"
}
surface leafy_grass meadow 1024
surface forest_leaves_03 litter 1024
surface bark_brown_02 bark 1024
surface weathered_planks planks 1024
surface rusty_corrugated_iron roof 512
cutout LeafSet010 maple
cutout LeafSet009 hazel
cutout Foliage001 blades
cutout Foliage002 heads
rm -r "$work"
