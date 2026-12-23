// track.js — builds a closed pseudo-3D circuit from a track seed: segments
// with curve + hill, roadside props, item-box rows, boost pads and a shortcut
// gate. The renderer projects these segments; the race logic reads them.

import { mulberry } from './data.js';

export const SEG_LEN = 200;          // world units per segment
export const ROAD_W = 2100;          // half-width of the road in world units
export const CAM_H = 1150;           // chase camera height
export const CAM_DEPTH = 0.84;       // projection depth (field of view)
export const DRAW = 90;              // segments drawn ahead
export const MAX_SPEED = SEG_LEN * 40;

const PROP_KINDS = {
  harbor: ['crane', 'lantern', 'crate', 'mast', 'stand'],
  desert: ['cactus', 'mesa', 'sign', 'rock', 'stand'],
  city: ['tower', 'neon', 'lantern', 'sign', 'stand'],
  forest: ['pine', 'pine', 'log', 'sign', 'stand'],
  volcano: ['rock', 'vent', 'sign', 'pine', 'stand'],
  snow: ['pine', 'snowman', 'sign', 'rock', 'stand'],
  market: ['stall', 'lantern', 'crate', 'sign', 'stand'],
  reef: ['coral', 'shell', 'sign', 'lantern', 'stand'],
  factory: ['gear', 'tower', 'crate', 'sign', 'stand'],
  hills: ['vine', 'barrel', 'pine', 'sign', 'stand'],
  sky: ['beacon', 'tower', 'sign', 'lantern', 'stand'],
  mirror: ['mirror', 'lantern', 'sign', 'tower', 'stand'],
};

export function buildTrack(track) {
  const rnd = mulberry(track.seed);
  const segs = [];
  const addSeg = (curve, y) => {
    const n = segs.length;
    segs.push({
      index: n, curve, y,
      z: n * SEG_LEN,
      props: [], boxes: [], pads: [], peels: [],
      colourBand: Math.floor(n / 3) % 2,
    });
  };
  const addRoad = (enter, hold, leave, curve, hill) => {
    const startY = segs.length ? segs[segs.length - 1].y : 0;
    const endY = startY + hill * SEG_LEN;
    const total = enter + hold + leave;
    for (let n = 0; n < enter; n++) addSeg(curve * (n / enter), easeY(startY, endY, n / total));
    for (let n = 0; n < hold; n++) addSeg(curve, easeY(startY, endY, (enter + n) / total));
    for (let n = 0; n < leave; n++) addSeg(curve * (1 - n / leave), easeY(startY, endY, (enter + hold + n) / total));
  };
  const easeY = (a, b, t) => a + (b - a) * (t * t * (3 - 2 * t));

  // Start straight, then a seeded rhythm of bends that returns to y=0.
  addRoad(14, 14, 14, 0, 0);
  let hillBudget = 0;
  const bends = 10 + Math.floor(rnd() * 4);
  for (let i = 0; i < bends; i++) {
    const curve = (rnd() * 2 - 1) * (2.2 + rnd() * 3.4);
    const hill = Math.round((rnd() * 2 - 1) * 14);
    hillBudget += hill;
    addRoad(12 + rnd() * 14 | 0, 14 + rnd() * 18 | 0, 12 + rnd() * 14 | 0, curve, hill);
    if (i % 3 === 1) addRoad(8, 16, 8, 0, Math.round((rnd() * 2 - 1) * 6));
  }
  addRoad(16, 18, 16, 0, -hillBudget); // home straight, level with the start

  const kinds = PROP_KINDS[track.biome] || PROP_KINDS.harbor;
  for (let n = 0; n < segs.length; n++) {
    const seg = segs[n];
    if (n % 2 === 0) seg.props.push({ kind: kinds[(rnd() * kinds.length) | 0], side: -1, off: 1.7 + rnd() * 1.6, s: 0.8 + rnd() * 0.9 });
    if (n % 2 === 1) seg.props.push({ kind: kinds[(rnd() * kinds.length) | 0], side: 1, off: 1.7 + rnd() * 1.6, s: 0.8 + rnd() * 0.9 });
    if (n % 23 === 11) seg.props.push({ kind: 'banner', side: 0, off: 0, s: 1 });
    if (n % 31 === 17) { // item-box row across the road
      for (const x of [-0.62, -0.21, 0.21, 0.62]) seg.boxes.push({ x, taken: 0 });
    }
    if (n % 41 === 29) seg.pads.push({ x: (rnd() * 2 - 1) * 0.55 });
    seg.fog = 0;
  }
  // The shortcut gate sits on the outside of the sharpest bend.
  let sharp = 40;
  for (const s of segs) if (Math.abs(s.curve) > Math.abs(segs[sharp].curve)) sharp = s.index;
  segs[sharp].shortcut = true;
  segs[sharp].props.push({ kind: 'gate', side: Math.sign(segs[sharp].curve) || 1, off: 1.25, s: 1.2 });

  return {
    track, segs,
    length: segs.length * SEG_LEN,
    count: segs.length,
    shortcutSeg: sharp,
  };
}

export function segAt(circuit, z) {
  const n = circuit.count;
  const i = Math.floor(z / SEG_LEN) % n;
  return circuit.segs[(i + n) % n];
}

export function wrapZ(circuit, z) {
  const L = circuit.length;
  return ((z % L) + L) % L;
}

// Signed distance from a to b along the loop, in world units.
export function loopDelta(circuit, a, b) {
  const L = circuit.length;
  let d = (b - a) % L;
  if (d > L / 2) d -= L;
  if (d < -L / 2) d += L;
  return d;
}
