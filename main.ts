// Wake the Cat: a 1024x1024 PNG of the world's worst alarm clock --
// a small red clock that has rung one bell clean off, sprung its coil,
// spilled its coffee and is now shouting through a megaphone -- failing
// completely against a huge orange cat asleep with one paw over its ear.
// No text anywhere: the clock face carries tick dots and hands only.
// Pure Node stdlib: a small supersampling rasterizer (ellipses,
// polygons, capsules, rounded rects, arcs) plus a PNG encoder over zlib.
import { mkdirSync, writeFileSync } from "node:fs";
import { deflateSync } from "node:zlib";

const SS = 2; // supersample factor
const W = 1024 * SS;
const buf = new Uint8Array(W * W * 3);

type RGB = [number, number, number];
const C = {
  wallTop: [46, 52, 98] as RGB,
  wallBot: [99, 70, 112] as RGB,
  star: [255, 238, 190] as RGB,
  dawn: [255, 205, 150] as RGB,
  dawnDeep: [248, 160, 110] as RGB,
  sun: [255, 226, 140] as RGB,
  cloud: [255, 240, 220] as RGB,
  frame: [52, 38, 58] as RGB,
  floor: [122, 78, 58] as RGB,
  floorDark: [96, 58, 42] as RGB,
  rug: [250, 232, 200] as RGB,
  rugRing: [214, 120, 92] as RGB,
  cushion: [38, 128, 132] as RGB,
  cushionDark: [26, 96, 102] as RGB,
  cushionLight: [74, 164, 164] as RGB,
  ink: [56, 36, 44] as RGB,
  cat: [245, 150, 56] as RGB,
  catDark: [214, 110, 34] as RGB,
  catStripe: [196, 92, 28] as RGB,
  catLight: [252, 186, 104] as RGB,
  cream: [255, 240, 214] as RGB,
  pink: [248, 150, 150] as RGB,
  nose: [232, 106, 124] as RGB,
  bubble: [196, 228, 250] as RGB,
  white: [255, 255, 255] as RGB,
  red: [224, 62, 62] as RGB,
  redDark: [168, 38, 46] as RGB,
  redLight: [246, 116, 104] as RGB,
  face: [255, 246, 226] as RGB,
  gold: [246, 190, 72] as RGB,
  goldDark: [204, 144, 40] as RGB,
  goldLight: [255, 222, 138] as RGB,
  metal: [92, 96, 116] as RGB,
  teal: [44, 158, 158] as RGB,
  tealDark: [30, 116, 120] as RGB,
  mustard: [248, 196, 64] as RGB,
  coffee: [92, 54, 34] as RGB,
  shout: [255, 170, 72] as RGB,
};

function px(x: number, y: number, c: RGB) {
  if (x < 0 || y < 0 || x >= W || y >= W) return;
  const i = (y * W + x) * 3;
  buf[i] = c[0]; buf[i + 1] = c[1]; buf[i + 2] = c[2];
}

function rect(x0: number, y0: number, x1: number, y1: number, c: RGB) {
  for (let y = Math.floor(y0 * SS); y < y1 * SS; y++)
    for (let x = Math.floor(x0 * SS); x < x1 * SS; x++) px(x, y, c);
}

function ellipse(cx: number, cy: number, rx: number, ry: number, c: RGB, rot = 0) {
  const cos = Math.cos(rot), sin = Math.sin(rot);
  const R = Math.max(rx, ry) + 2;
  for (let y = Math.floor((cy - R) * SS); y < (cy + R) * SS; y++)
    for (let x = Math.floor((cx - R) * SS); x < (cx + R) * SS; x++) {
      const dx = x / SS - cx, dy = y / SS - cy;
      const u = (dx * cos + dy * sin) / rx, v = (-dx * sin + dy * cos) / ry;
      if (u * u + v * v <= 1) px(x, y, c);
    }
}

function rrect(x0: number, y0: number, x1: number, y1: number, r: number, c: RGB) {
  for (let y = Math.floor(y0 * SS); y < y1 * SS; y++)
    for (let x = Math.floor(x0 * SS); x < x1 * SS; x++) {
      const xx = x / SS, yy = y / SS;
      const qx = Math.max(x0 + r - xx, xx - (x1 - r), 0);
      const qy = Math.max(y0 + r - yy, yy - (y1 - r), 0);
      if (qx * qx + qy * qy <= r * r) px(x, y, c);
    }
}

function poly(pts: [number, number][], c: RGB) {
  const ys = pts.map((p) => p[1]);
  const y0 = Math.floor(Math.min(...ys)), y1 = Math.ceil(Math.max(...ys));
  for (let y = y0 * SS; y < y1 * SS; y++) {
    const yy = y / SS;
    const xs: number[] = [];
    for (let i = 0; i < pts.length; i++) {
      const [ax, ay] = pts[i], [bx, by] = pts[(i + 1) % pts.length];
      if ((ay <= yy && by > yy) || (by <= yy && ay > yy))
        xs.push(ax + ((yy - ay) / (by - ay)) * (bx - ax));
    }
    xs.sort((a, b) => a - b);
    for (let i = 0; i + 1 < xs.length; i += 2)
      for (let x = Math.floor(xs[i] * SS); x < xs[i + 1] * SS; x++) px(x, y, c);
  }
}

function capsule(x0: number, y0: number, x1: number, y1: number, r: number, c: RGB) {
  const steps = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) * SS));
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    ellipse(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, r, r, c);
  }
}

// outlined capsule: dark pass first, colour pass on top
function limb(x0: number, y0: number, x1: number, y1: number, r: number, c: RGB) {
  capsule(x0, y0, x1, y1, r + 7, C.ink);
  capsule(x0, y0, x1, y1, r, c);
}

// thick arc: centre, radii, angle range in radians, stroke radius
function arc(cx: number, cy: number, rx: number, ry: number,
             a0: number, a1: number, r: number, c: RGB) {
  const steps = Math.max(8, Math.ceil(Math.abs(a1 - a0) * Math.max(rx, ry) * SS));
  for (let i = 0; i <= steps; i++) {
    const a = a0 + ((a1 - a0) * i) / steps;
    ellipse(cx + rx * Math.cos(a), cy + ry * Math.sin(a), r, r, c);
  }
}

// four-point sparkle
function sparkle(cx: number, cy: number, s: number, c: RGB) {
  poly([[cx, cy - s], [cx + s * 0.22, cy - s * 0.22], [cx + s, cy],
        [cx + s * 0.22, cy + s * 0.22], [cx, cy + s],
        [cx - s * 0.22, cy + s * 0.22], [cx - s, cy],
        [cx - s * 0.22, cy - s * 0.22]], c);
}

// sweat / splash teardrop, tip pointing up, tilted by rot
function drop(cx: number, cy: number, s: number, c: RGB, rot = 0) {
  const cos = Math.cos(rot), sin = Math.sin(rot);
  const tip: [number, number] = [cx + 26 * s * sin, cy - 26 * s * cos];
  poly([tip,
        [cx - 13 * s * cos, cy + 4 * s * sin],
        [cx + 13 * s * cos, cy - 4 * s * sin]], c);
  ellipse(cx, cy + 6 * s, 14 * s, 15 * s, c);
  ellipse(cx - 5 * s, cy + 2 * s, 4.5 * s, 6 * s, C.white);
}

// sprung coil spring from (x0,y0) to (x1,y1), wobbling sideways
function coil(x0: number, y0: number, x1: number, y1: number, amp: number, c: RGB) {
  const dx = x1 - x0, dy = y1 - y0;
  const len = Math.hypot(dx, dy);
  const nx = -dy / len, ny = dx / len;
  let px0 = x0, py0 = y0;
  const steps = 48;
  for (let i = 1; i <= steps; i++) {
    const t = i / steps;
    const w = Math.sin(t * Math.PI * 7) * amp * Math.sin(t * Math.PI);
    const x = x0 + dx * t + nx * w, y = y0 + dy * t + ny * w;
    capsule(px0, py0, x, y, 5, c);
    px0 = x; py0 = y;
  }
}

// ---- scene (1024x1024 coordinates) ----
// dusky bedroom wall, dawn already breaking outside the round window
for (let y = 0; y < 792; y += 12) {
  const t = y / 792;
  const c: RGB = [
    Math.round(C.wallTop[0] + (C.wallBot[0] - C.wallTop[0]) * t),
    Math.round(C.wallTop[1] + (C.wallBot[1] - C.wallTop[1]) * t),
    Math.round(C.wallTop[2] + (C.wallBot[2] - C.wallTop[2]) * t),
  ];
  rect(0, y, 1024, y + 12, c);
}
// fading stars, top right where the cat's sleep bubbles will rise
for (const [sx, sy, sr] of [[560, 84, 5], [664, 150, 4], [980, 96, 5],
                            [880, 64, 4], [612, 236, 4], [1000, 210, 4]] as const)
  ellipse(sx, sy, sr, sr, C.star);
sparkle(724, 92, 15, C.star);
sparkle(540, 176, 12, C.star);

// round dawn window, upper left: the sun is up, the cat is not
ellipse(252, 222, 158, 158, C.frame);
ellipse(252, 222, 142, 142, C.dawn);
// low dawn band: a circular segment so it never spills past the frame
const band: [number, number][] = [];
for (let i = 0; i <= 24; i++) {
  const a = 0.58 + ((Math.PI - 1.16) * i) / 24;
  band.push([252 + 142 * Math.cos(a), 222 + 142 * Math.sin(a)]);
}
poly(band, C.dawnDeep);
ellipse(252, 296, 54, 54, C.sun); // rising sun
ellipse(176, 196, 52, 20, C.cloud);
ellipse(214, 182, 38, 18, C.cloud);
ellipse(330, 160, 46, 18, C.cloud);
arc(252, 222, 150, 150, 0, Math.PI * 2, 9, C.frame); // frame ring
capsule(252, 80, 252, 364, 7, C.frame); // window cross
capsule(110, 222, 394, 222, 7, C.frame);

// wooden floor and a big cream rug
rect(0, 792, 1024, 1024, C.floor);
rect(0, 792, 1024, 806, C.floorDark);
for (const gx of [170, 420, 670, 920]) rect(gx, 806, gx + 5, 1024, C.floorDark);
ellipse(600, 896, 452, 112, C.rugRing);
ellipse(600, 892, 432, 102, C.rug);
ellipse(600, 892, 348, 76, C.rugRing);
ellipse(600, 892, 330, 68, C.rug);

// the cat's teal cushion bed, centre-right
ellipse(664, 806, 368, 122, C.ink);
ellipse(664, 798, 358, 114, C.cushionDark);
ellipse(664, 788, 330, 98, C.cushion);
ellipse(664, 782, 268, 74, C.cushionLight);

// ---- the cat: enormous, orange, utterly unbothered ----
// tail curled around the front of the cushion, tip flicking near the clock
arc(590, 752, 300, 132, Math.PI * 0.62, Math.PI * 1.28, 40, C.ink);
arc(590, 752, 300, 132, Math.PI * 0.62, Math.PI * 1.28, 32, C.cat);
for (const a of [0.78, 0.94, 1.1]) // tail stripes
  capsule(590 + 268 * Math.cos(a * Math.PI), 752 + 112 * Math.sin(a * Math.PI),
          590 + 332 * Math.cos(a * Math.PI), 752 + 152 * Math.sin(a * Math.PI),
          11, C.catStripe);
ellipse(462, 864, 44, 30, C.ink, -0.4); // cream tail tip capping the tail
ellipse(462, 862, 36, 23, C.cream, -0.4);
capsule(446, 848, 458, 868, 6, C.catStripe); // stripe where tip meets tail

// sprawled body with a rising cream belly
ellipse(632, 644, 318, 208, C.ink, -0.06);
ellipse(632, 640, 306, 196, C.cat, -0.06);
ellipse(560, 552, 190, 82, C.catLight, -0.14); // back sheen
ellipse(618, 692, 214, 132, C.cream, -0.06); // belly
arc(618, 692, 150, 92, Math.PI * 0.15, Math.PI * 0.85, 7, C.catLight); // belly curve
// back stripes
for (const [sx, sy, ex, ey] of [[452, 512, 470, 572], [540, 478, 552, 540],
                                [634, 466, 640, 526]] as const)
  capsule(sx, sy, ex, ey, 12, C.catStripe);

// hind leg kicked out, big cream paw in the air-side
ellipse(846, 772, 138, 80, C.ink, -0.32);
ellipse(846, 768, 128, 71, C.cat, -0.32);
ellipse(938, 812, 72, 50, C.ink, -0.25);
ellipse(938, 810, 64, 43, C.cream, -0.25);
for (const tx of [912, 940, 966]) capsule(tx, 782, tx - 4, 806, 5, C.catStripe); // toes

// one front paw flopped bonelessly over the belly's edge
limb(652, 700, 566, 806, 34, C.cat);
ellipse(552, 826, 52, 40, C.ink, 0.4);
ellipse(552, 824, 44, 33, C.cream, 0.4);
for (const tx of [528, 552, 576]) capsule(tx, 802, tx - 3, 824, 5, C.catStripe);

// head: huge, serene, ears up, eyes shut in bliss
poly([[688, 372], [648, 206], [786, 300]], C.ink); // left ear
poly([[696, 356], [668, 238], [772, 306]], C.cat);
poly([[706, 338], [688, 266], [750, 308]], C.pink);
poly([[856, 292], [952, 196], [962, 368]], C.ink); // right ear
poly([[858, 302], [938, 228], [946, 352]], C.cat);
poly([[868, 308], [922, 256], [928, 336]], C.pink);
ellipse(800, 452, 172, 166, C.ink);
ellipse(800, 448, 161, 155, C.cat);
ellipse(742, 368, 92, 44, C.catLight, -0.2); // forehead sheen
for (const fx of [756, 800, 844]) capsule(fx, 318, fx, 356, 9, C.catStripe); // forehead stripes
ellipse(800, 526, 98, 64, C.cream); // muzzle
ellipse(800, 500, 22, 15, C.nose); // nose
capsule(800, 514, 800, 530, 5, C.ink);
arc(778, 528, 22, 16, Math.PI * 0.1, Math.PI * 0.9, 6, C.ink); // contented mouth
ellipse(838, 552, 19, 25, C.ink); // one corner open, snoring
ellipse(838, 562, 12, 14, C.nose); // tongue peeking
// closed happy eyes (blissful arcs) and sleepy brows
arc(724, 458, 40, 28, Math.PI * 1.12, Math.PI * 1.88, 9, C.ink);
arc(880, 458, 40, 28, Math.PI * 1.12, Math.PI * 1.88, 9, C.ink);
ellipse(684, 512, 30, 18, C.pink); // cheeks
ellipse(918, 512, 30, 18, C.pink);
// whiskers, drooping with sleep
for (const s of [-1, 1]) {
  capsule(800 + s * 66, 512, 800 + s * 168, 496, 4, C.cream);
  capsule(800 + s * 68, 532, 800 + s * 164, 540, 4, C.cream);
  capsule(800 + s * 62, 550, 800 + s * 146, 578, 4, C.cream);
}
// drool bubble swelling at the mouth corner, sleep bubbles rising
arc(878, 578, 24, 24, 0, Math.PI * 2, 5, C.bubble);
ellipse(868, 566, 7, 9, C.white);
arc(936, 316, 20, 20, 0, Math.PI * 2, 5, C.bubble);
ellipse(928, 307, 6, 7, C.white);
arc(972, 238, 30, 30, 0, Math.PI * 2, 6, C.bubble);
ellipse(960, 224, 9, 10, C.white);
arc(944, 142, 42, 42, 0, Math.PI * 2, 7, C.bubble);
ellipse(928, 124, 12, 13, C.white);

// the other front leg, bent up so the paw clamps over the near ear:
// every decibel the clock owns dies on this paw
limb(716, 616, 648, 522, 33, C.cat); // upper leg
limb(648, 522, 680, 372, 30, C.cat); // forearm rising to the ear
capsule(664, 462, 672, 420, 10, C.catStripe); // leg stripe
ellipse(686, 336, 62, 72, C.ink, 0.3); // paw clamped over the ear
ellipse(686, 334, 53, 63, C.cat, 0.3);
ellipse(672, 306, 30, 36, C.catLight, 0.3); // paw top sheen
for (const [tx, ty] of [[652, 292], [684, 282], [714, 294]] as const)
  capsule(tx, ty, tx + 3, ty + 20, 5, C.catStripe); // short toe lines

// ---- the clock: small, red, at the end of its rope ----
// contact shadow, splayed legs, one shoe already leaving the floor
ellipse(232, 918, 168, 26, C.floorDark);
limb(176, 748, 132, 862, 17, C.metal);
limb(288, 748, 350, 848, 17, C.metal);
ellipse(122, 884, 52, 24, C.ink, -0.12);
ellipse(122, 880, 45, 19, C.redDark, -0.12);
ellipse(366, 866, 52, 24, C.ink, 0.3); // toe-off shoe
ellipse(366, 862, 45, 19, C.redDark, 0.3);

// flailing left arm thrown high above the bell, fingers spread in despair
limb(100, 600, 58, 372, 19, C.red);
ellipse(54, 350, 30, 30, C.ink);
ellipse(54, 350, 23, 23, C.face);
for (const [fx, fy] of [[26, 308], [52, 298], [78, 310]] as const)
  capsule(54, 336, fx, fy, 7, C.face);

// right arm thrusting the megaphone at the cat's covered ear
limb(348, 600, 438, 528, 20, C.red);

// body: red rim, cream face (tick dots and hands only, no numerals)
ellipse(228, 618, 166, 166, C.ink);
ellipse(228, 618, 155, 155, C.red);
arc(228, 618, 140, 140, Math.PI * 1.05, Math.PI * 1.55, 10, C.redLight); // rim shine
ellipse(228, 618, 128, 128, C.face);
for (let i = 0; i < 12; i++) { // tick dots
  const a = (i / 12) * Math.PI * 2;
  const big = i % 3 === 0;
  ellipse(228 + 108 * Math.cos(a), 618 + 108 * Math.sin(a),
          big ? 8 : 5, big ? 8 : 5, C.ink);
}
// hands behind the face: minute hand straining up, hour hand sagging
capsule(228, 618, 252, 528, 8, C.redDark);
capsule(228, 618, 162, 664, 10, C.ink);

// desperate face: huge eyes locked on the cat, shouting mouth
ellipse(182, 566, 33, 40, C.ink);
ellipse(276, 566, 33, 40, C.ink);
ellipse(182, 566, 27, 34, C.white);
ellipse(276, 566, 27, 34, C.white);
ellipse(196, 572, 13, 17, C.ink); // pupils dragged toward the cat
ellipse(290, 572, 13, 17, C.ink);
ellipse(191, 564, 4, 6, C.white);
ellipse(285, 564, 4, 6, C.white);
capsule(148, 532, 206, 510, 9, C.ink); // brows: pleading, inner ends up
capsule(310, 532, 252, 510, 9, C.ink);
ellipse(228, 618, 13, 13, C.redDark); // centre pin between eyes and mouth
ellipse(228, 618, 6, 6, C.gold);
ellipse(138, 640, 24, 15, C.pink); // flushed cheeks
ellipse(320, 640, 24, 15, C.pink);
ellipse(246, 702, 44, 50, C.ink); // wide-open shouting mouth
ellipse(246, 706, 36, 42, [128, 34, 44] as RGB);
ellipse(246, 728, 24, 18, C.nose); // tongue
rrect(218, 662, 274, 682, 8, C.white); // top teeth

// bells: the left one dented and cracked, the right one simply gone
capsule(150, 492, 118, 452, 11, C.metal); // left bell stem
ellipse(116, 438, 82, 58, C.ink, -0.5);
ellipse(116, 436, 73, 50, C.gold, -0.5);
ellipse(92, 414, 38, 20, C.goldLight, -0.5);
ellipse(150, 410, 26, 18, C.goldDark, -0.5); // the dent
capsule(138, 402, 158, 430, 4, C.ink); // crack
capsule(158, 430, 146, 452, 4, C.ink);
capsule(306, 492, 340, 446, 11, C.metal); // right stem, bell-less
coil(340, 446, 408, 322, 26, C.metal); // sprung coil where the bell was
ellipse(412, 314, 17, 17, C.ink); // hammer ball at the coil's end
ellipse(412, 314, 12, 12, C.gold);
arc(228, 486, 96, 72, Math.PI * 1.02, Math.PI * 1.62, 9, C.metal); // broken handle
capsule(196, 430, 168, 408, 8, C.metal); // alarm hammer mid-swing
ellipse(162, 404, 15, 15, C.ink);
ellipse(162, 404, 10, 10, C.red);
// rattle arcs around the surviving bell and body
arc(116, 436, 104, 78, Math.PI * 0.95, Math.PI * 1.5, 6, C.shout);
arc(116, 436, 128, 100, Math.PI * 1.0, Math.PI * 1.45, 6, C.shout);
arc(228, 618, 184, 184, Math.PI * 0.72, Math.PI * 1.05, 6, C.shout);
arc(228, 618, 184, 184, Math.PI * 1.28, Math.PI * 1.5, 6, C.shout);
// sweat flying off in every direction
drop(52, 560, 1.0, C.bubble, -0.7);
drop(404, 596, 0.9, C.bubble, 0.8);
drop(318, 386, 0.85, C.bubble, 0.5);
drop(84, 706, 0.8, C.bubble, -0.9);

// megaphone: mustard cone aimed up at the paw-covered ear
poly([[424, 540], [438, 500], [514, 362], [604, 492]], C.ink);
poly([[430, 532], [442, 502], [518, 376], [592, 486]], C.mustard);
ellipse(556, 431, 34, 86, C.ink, -0.62); // flared rim
ellipse(556, 431, 26, 76, C.teal, -0.62);
ellipse(556, 431, 17, 60, C.tealDark, -0.62);
capsule(452, 532, 462, 586, 11, C.tealDark); // handle
ellipse(442, 524, 27, 27, C.ink); // gripping hand
ellipse(442, 524, 20, 20, C.face);
for (const fy of [508, 524, 540]) capsule(428, fy, 456, fy - 4, 6, C.face);
// shout arcs travelling to the paw -- and dying on it (pale gold so
// they stay visible against the orange cat)
for (const [r, wdt] of [[66, 9], [102, 9], [138, 8]] as const)
  arc(556, 431, r, r, -1.16, -0.14, wdt, C.goldLight);
sparkle(634, 330, 22, C.goldLight); // impact sparkle on the paw

// ---- evidence of everything already tried, littered on the rug ----
// the missing bell, face-down where it landed
ellipse(398, 938, 64, 38, C.ink, 0.28);
ellipse(398, 934, 56, 31, C.gold, 0.28);
ellipse(375, 921, 25, 12, C.goldLight, 0.28);
capsule(416, 913, 431, 936, 4, C.ink); // its crack
ellipse(462, 912, 11, 11, C.metal); // its bolt, rolled away
// spilled coffee: tipped cup, brown puddle, stray splashes
ellipse(112, 956, 58, 17, C.coffee);
ellipse(88, 946, 28, 10, C.coffee);
poly([[156, 906], [216, 922], [205, 962], [152, 948]], C.ink);
poly([[163, 913], [208, 927], [199, 954], [159, 942]], C.teal);
ellipse(212, 942, 13, 21, C.cream, 0.2); // cup mouth
arc(154, 924, 20, 16, Math.PI * 0.4, Math.PI * 1.5, 6, C.tealDark); // handle
drop(248, 940, 0.55, C.coffee, 0.9);
drop(64, 922, 0.5, C.coffee, -0.8);
// the tickle feather, equally useless, plus two downy escapees
ellipse(548, 948, 58, 20, C.ink, -0.35);
ellipse(548, 946, 51, 15, C.white, -0.35);
capsule(500, 962, 596, 928, 4, C.pink);
for (const t of [0.25, 0.5, 0.75])
  capsule(500 + 96 * t, 962 - 34 * t, 492 + 96 * t, 940 - 34 * t, 3, C.pink);
ellipse(612, 884, 20, 10, C.white, 0.5);
ellipse(660, 920, 16, 8, C.white, -0.4);

// ---- downsample + PNG encode ----
const raw = Buffer.alloc(1024 * (1 + 1024 * 3));
for (let y = 0; y < 1024; y++) {
  raw[y * (1 + 3072)] = 0;
  for (let x = 0; x < 1024; x++) {
    for (let ch = 0; ch < 3; ch++) {
      let s = 0;
      for (let dy = 0; dy < SS; dy++)
        for (let dx = 0; dx < SS; dx++)
          s += buf[((y * SS + dy) * W + x * SS + dx) * 3 + ch];
      raw[y * (1 + 3072) + 1 + x * 3 + ch] = Math.round(s / (SS * SS));
    }
  }
}

const crcTable = new Int32Array(256).map((_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c;
});
function crc32(b: Buffer): number {
  let c = -1;
  for (const byte of b) c = crcTable[(c ^ byte) & 0xff] ^ (c >>> 8);
  return (c ^ -1) >>> 0;
}
function chunk(type: string, data: Buffer): Buffer {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type, "ascii"), data]);
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(body));
  return Buffer.concat([len, body, crc]);
}
const ihdr = Buffer.alloc(13);
ihdr.writeUInt32BE(1024, 0); ihdr.writeUInt32BE(1024, 4);
ihdr[8] = 8; ihdr[9] = 2; // 8-bit RGB
const png = Buffer.concat([
  Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
  chunk("IHDR", ihdr),
  chunk("IDAT", deflateSync(raw, { level: 9 })),
  chunk("IEND", Buffer.alloc(0)),
]);

mkdirSync("/output", { recursive: true });
writeFileSync("/output/entry.png", png);
console.log(`wrote /output/entry.png ${png.length} bytes`);
