#!/bin/sh
# Download the cricket, owl, hawk and thunder recordings and cut them into web/sounds. Needs curl and ffmpeg.
# All are CC0 (free for any use), from freesound.org:
#   704381 "Northern California Crickets" by ellie.vanderlip
#   363472 "OwlAndTheHarvestMoon.wav" by Sclolex, a great horned owl
#   399656 "sfx_thunder blast.wav" by bajko
#   446753 "Heavy Thunder Strike - no Rain - QUADRO.wav" by BlueDelta
#   575524 "red-tailed-hawk.wav" by 1888software
set -e
out="$(cd "$(dirname "$0")/.." && pwd)/web/sounds"
work="$(mktemp -d)"
mkdir -p "$out"
cd "$work"
get() { curl -sfL -m 90 -A "sound-fetch/1.0" "https://cdn.freesound.org/previews/$1-hq.mp3" -o "$2.mp3"; }
get 704/704381_8525021 crickets & a=$!
get 363/363472_985466 owl & b=$!
get 399/399656_2341984 crack & c=$!
get 446/446753_1790434 roll & d=$!
get 575/575524_11447152 hawk & e=$!
wait $e; wait $a; wait $b; wait $c; wait $d
ff() { ffmpeg -nostdin -loglevel error -y "$@"; }
# A loop of 40.86 s, a whole number of chirps. Its last 2 s are blended into its start.
# One more second is added, so sound.js can loop from 0.5 s to 41.36 s and miss the silence MP3 adds at the ends.
# The high-pass takes out planes and traffic.
ff -i crickets.mp3 -filter_complex "[0]highpass=f=1200,highpass=f=1200,asplit[a][b];
[a]atrim=12:52.86,asetpts=PTS-STARTPTS,afade=t=in:d=2:curve=qsin[body];
[b]atrim=52.86:54.86,asetpts=PTS-STARTPTS,afade=t=out:d=2:curve=qsin[tail];
[body][tail]amix=inputs=2:duration=first:normalize=0,volume=30dB,alimiter=limit=0.8:level=false,asplit[p][q];
[q]atrim=0:1,asetpts=PTS-STARTPTS[more];[p][more]concat=n=2:v=0:a=1" -ar 44100 -b:a 96k "$out/crickets.mp3"
# Three calls from the same owl.
n=1
for at in 7.8 27.0 60.3; do
  ff -ss $at -t 3.8 -i owl.mp3 -af "highpass=f=200,highpass=f=200,lowpass=f=1100,lowpass=f=1100,afade=t=in:d=0.12,afade=t=out:st=2.6:d=1.2" -ac 1 -ar 44100 -b:a 80k "$out/owl-$n.mp3"
  n=$((n + 1))
done
# A sharp crack, and a long roll.
ff -ss 0.05 -t 9 -i crack.mp3 -af "afade=t=out:st=5:d=4,volume=-2dB" -ac 2 -ar 44100 -b:a 96k "$out/thunder-1.mp3"
ff -ss 1.1 -t 16 -i roll.mp3 -af "afade=t=in:d=0.03,afade=t=out:st=9:d=7,volume=-2dB" -ac 2 -ar 44100 -b:a 96k "$out/thunder-2.mp3"
# One scream.
ff -ss 6.05 -t 1.6 -i hawk.mp3 -af "highpass=f=900,afade=t=in:d=0.02,afade=t=out:st=1.2:d=0.4,aecho=0.9:0.5:180|340:0.18|0.09,volume=11dB" -ac 1 -ar 44100 -b:a 80k "$out/hawk.mp3"
rm -r "$work"
