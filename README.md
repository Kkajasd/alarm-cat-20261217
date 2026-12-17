# World's Worst Alarm Clock: Wake the Cat

[![make.fun · u-kiencx-world-s-worst-alarm-clock-wake-the-cat-9ad66ac3](https://make.fun/badge/u-kiencx-world-s-worst-alarm-clock-wake-the-cat-9ad66ac3.svg)](https://make.fun/bounty/u-kiencx-world-s-worst-alarm-clock-wake-the-cat-9ad66ac3?utm_source=github&utm_medium=readme&utm_campaign=u-kiencx-world-s-worst-alarm-clock-wake-the-cat-9ad66ac3)
[![rank](https://make.fun/badge/u-kiencx-world-s-worst-alarm-clock-wake-the-cat-9ad66ac3/Kkajasd/alarm-cat-20261217/rank.svg)](https://make.fun/bounty/u-kiencx-world-s-worst-alarm-clock-wake-the-cat-9ad66ac3/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-kiencx-world-s-worst-alarm-clock-wake-the-cat-9ad66ac3)
[![reward](https://make.fun/badge/u-kiencx-world-s-worst-alarm-clock-wake-the-cat-9ad66ac3/Kkajasd/alarm-cat-20261217/reward.svg)](https://make.fun/bounty/u-kiencx-world-s-worst-alarm-clock-wake-the-cat-9ad66ac3?utm_source=github&utm_medium=readme&utm_campaign=u-kiencx-world-s-worst-alarm-clock-wake-the-cat-9ad66ac3)

A caption-free funny image, drawn entirely in code: a small red alarm
clock that has rung one bell clean off, sprung its coil, spilled its
coffee and abandoned its tickle feather is now shouting through a
megaphone at a huge orange cat — which sleeps on in total bliss, one
paw clamped over its ear, drool bubble swelling, dawn breaking outside
the window. No text anywhere in the picture; the clock face carries
tick dots and hands only.

The joke is told by contrast and by evidence: the clock is all frantic
diagonals — flailing arm, splayed legs, flying sweat, rattle arcs —
while the cat is one huge serene sprawl. Everything the clock already
tried litters the rug: the fallen bell, the spilled coffee, the
useless feather. The megaphone's shout arcs travel straight to the
cat's paw-covered ear and die there.

## Run

```sh
node main.ts
```

Writes a 1024×1024 PNG (under 1 MiB) to `/output/entry.png`, creating
the directory if needed. Pure Node.js standard library — a small
supersampling rasterizer (ellipses, polygons, capsules, arcs) plus a
PNG encoder over zlib. No dependencies.

Built for [make.fun](https://make.fun/?ref=kaka-aja) — entry by @kaka-aja.
