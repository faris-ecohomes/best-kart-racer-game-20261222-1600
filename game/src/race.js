// race.js — the simulation: player kart physics, 11 rival AIs, items,
// laps/positions, and Vexa Mirror, the rival who reads your habits.
// Her READ meter is the one physical variable that attacks your plan:
// every repeated habit raises it, she blocks the line you favour, drops
// peels where you drive, and at 70% she forces a 1-vs-2 decision.

import { TRACKS, RACERS, ITEMS, VEXA_LINES, mulberry } from './data.js';
import { buildTrack, segAt, wrapZ, SEG_LEN, MAX_SPEED } from './track.js';

export const FIELD = 12; // karts on the grid: you + 11 of the 24 racers

export function createRace(trackIndex = 0, seed = 1) {
  const track = TRACKS[trackIndex % TRACKS.length];
  const circuit = buildTrack(track);
  const rnd = mulberry(seed * 991 + trackIndex * 17);
  // Pick 11 rivals: Vexa always races; the rest rotate by seed.
  const pool = RACERS.slice(2).sort(() => rnd() - 0.5).slice(0, FIELD - 2);
  const grid = [RACERS[1], ...pool];
  const rivals = grid.map((racer, i) => ({
    racer,
    prog: -SEG_LEN * 36 + (FIELD - 2 - i) * SEG_LEN * 3, // grid slots ahead of you
    x: (i % 2 ? 0.45 : -0.45),
    speed: 0, spinT: 0, finished: 0, wobble: rnd() * 9,
    itemT: 6 + rnd() * 14, shield: false,
  }));
  return {
    screen: 'menu', track, circuit, seed,
    time: 0, countT: 3.2, raceT: 0, lapT: 0, bestLap: 0, lastLap: 0,
    player: {
      racer: RACERS[0], prog: -SEG_LEN * 48, x: 0, speed: 0,
      steerVis: 0, drift: 0, driftCharge: 0, boostT: 0, boostMeter: 35,
      item: null, itemCount: 0, shield: false, starT: 0, veilT: 0,
      spinT: 0, coins: 0, offroad: false, finished: 0, shortcutLap: -1,
    },
    rivals, rockets: [], particles: [], floaters: [],
    habits: { drift: 0, inside: 0, outside: 0, item: 0, boost: 0, brake: 0, peel: 0 },
    habitT: 0, read: 12, readPeak: 12, topHabit: 'inside',
    vexaLine: 'I have watched every lap you have ever driven. Shall we?',
    decision: null, counter: null, decisionCount: 0, feints: 0,
    message: '', messageT: 0, position: FIELD, lap: 1,
    results: null, pausedFrom: null, inkT: 0, shake: 0,
  };
}

export function startRace(state) {
  const fresh = createRace(state.track.id, state.seed + 1);
  Object.assign(state, fresh, { screen: 'count' });
}

function say(state, text, secs = 3.2) { state.message = text; state.messageT = secs; }

function burst(state, kind, n, x = 0) {
  for (let i = 0; i < n; i++) {
    state.particles.push({
      kind, x: x + (Math.random() - 0.5) * 0.5, y: Math.random() * 0.4,
      vx: (Math.random() - 0.5) * 1.6, vy: 0.6 + Math.random() * 1.6,
      life: 0.5 + Math.random() * 0.8, hue: Math.random() * 360,
    });
  }
  if (state.particles.length > 260) state.particles.splice(0, state.particles.length - 260);
}

// Item roulette weighted by position: comebacks are real, leaders get defence.
function rollItem(state) {
  const pos = state.position;
  const table = pos <= 2
    ? ['peel', 'shield', 'boost', 'peel3', 'horn', 'veil']
    : pos <= 5
      ? ['rocket', 'boost', 'shield', 'peel3', 'magnet', 'boost3', 'veil']
      : pos <= 8
        ? ['rocket3', 'boost3', 'star', 'bolt', 'swap', 'hop', 'coins']
        : ['bolt', 'star', 'anchor', 'rocket3', 'wind', 'ink', 'boost3'];
  const kind = table[(Math.random() * table.length) | 0];
  return ITEMS.find((it) => it.kind === kind);
}

export function useItem(state) {
  const p = state.player;
  if (!p.item || state.screen !== 'race' || p.spinT > 0) return;
  const item = p.item;
  const ahead = [...state.rivals].filter((r) => r.prog > p.prog).sort((a, b) => a.prog - b.prog)[0];
  const leader = [...state.rivals].sort((a, b) => b.prog - a.prog)[0];
  switch (item.kind) {
    case 'boost': p.boostT = Math.max(p.boostT, 2.2); burst(state, 'flame', 14); break;
    case 'boost3': p.boostT = Math.max(p.boostT, 2.0); p.boostMeter = Math.min(100, p.boostMeter + 34); break;
    case 'rocket': case 'rocket3':
      if (ahead) state.rockets.push({ prog: p.prog + SEG_LEN, x: p.x, target: ahead, speed: MAX_SPEED * 1.45, fromPlayer: true });
      say(state, ahead ? `Homing Papaya away — hunting ${ahead.racer.name}!` : 'Papaya away, nobody ahead!');
      break;
    case 'peel': case 'peel3': {
      const seg = segAt(state.circuit, wrapZ(state.circuit, p.prog - SEG_LEN * 2));
      seg.peels.push({ x: p.x });
      if (item.kind === 'peel3') { seg.peels.push({ x: p.x - 0.5 }, { x: p.x + 0.5 }); }
      state.habits.peel += 2;
      say(state, 'Peel dropped on your line. Vexa is taking notes…');
      break;
    }
    case 'shield': p.shield = true; say(state, 'Bubble Shield up — one hit, free.'); break;
    case 'veil': p.veilT = 12; state.read = Math.max(0, state.read - 30);
      state.vexaLine = 'Hey — where did you go? I cannot read a mirror in fog.'; say(state, 'Mirror Veil: Vexa is blind for 12 s.'); break;
    case 'magnet': case 'coins': p.coins += 6; p.boostMeter = Math.min(100, p.boostMeter + 24);
      say(state, `Magnet Charm: +6 coins (${p.coins} total, +top speed).`); burst(state, 'coin', 12); break;
    case 'bolt': {
      let hit = 0;
      for (const r of state.rivals) if (r.prog > p.prog && !r.shield) { r.spinT = 1.6; hit++; }
      say(state, `Thunder Kettle! ${hit} karts ahead spin once.`); state.shake = 0.35; break;
    }
    case 'ink': for (const r of state.rivals) if (r.prog > p.prog) r.spinT = Math.max(r.spinT, 0.9);
      say(state, 'Ink Squid: rivals ahead are driving blind.'); break;
    case 'hop': p.prog += SEG_LEN * 16; p.boostT = Math.max(p.boostT, 1.2);
      say(state, `Feather Hop over the ${state.track.shortcut}!`); burst(state, 'feather', 16); break;
    case 'anchor': if (leader) { leader.spinT = Math.max(leader.spinT, 2.4); say(state, `Anchor dropped on leader ${leader.racer.name}!`); } break;
    case 'swap': if (ahead) { const t = p.prog; p.prog = ahead.prog - SEG_LEN; ahead.prog = t; say(state, `Swap Lantern: places traded with ${ahead.racer.name}!`); } break;
    case 'star': p.starT = 6; p.boostT = Math.max(p.boostT, 3); say(state, 'STARFRUIT! Invincible and briefly famous.'); burst(state, 'star', 20); break;
    case 'horn': for (const r of state.rivals) if (Math.abs(r.prog - p.prog) < SEG_LEN * 6) r.x += (r.x >= p.x ? 0.9 : -0.9);
      say(state, 'Fog Horn! Nearby karts shoved sideways.'); break;
    case 'wind': p.spinT = 0; p.boostT = Math.max(p.boostT, 1.8); say(state, 'Second Wind: recovered, boosting.'); break;
    default: break;
  }
  p.itemCount -= 1;
  if (p.itemCount <= 0) p.item = null;
}

// Vexa's decision moment: a numbered 1-vs-2 with exact consequences.
function openDecision(state) {
  const habit = state.topHabit;
  const predictions = {
    drift: 'wide drift, next bend.',
    inside: 'inside line, next bend.',
    outside: 'wide swing, like always.',
    item: 'you hold that item to the straight.',
    boost: 'boost the moment it straightens.',
    brake: 'early brake for the hairpin.',
    peel: 'Your next peel lands centre-track.',
  };
  state.decision = {
    t: 6, habit,
    prediction: predictions[habit] || predictions.inside,
    feintCost: 0.8, holdBoost: 40, counterIn: 3,
  };
  state.decisionCount += 1;
  state.vexaLine = VEXA_LINES[habit] || VEXA_LINES.inside;
}

export function answerDecision(state, choice) {
  const d = state.decision;
  if (!d) return;
  const p = state.player;
  if (choice === 1) { // feint: break the pattern, pay time
    state.read = Math.max(4, state.read - 38);
    p.speed *= 0.82; p.x = p.x > 0 ? -0.55 : 0.55; state.feints += 1;
    state.vexaLine = 'A feint?! …Fine. Re-reading you from scratch.';
    say(state, `FEINT: −0.8 s, Vexa's read drops to ${Math.round(state.read)}%.`);
    burst(state, 'feather', 10, p.x);
  } else { // hold the line: take the boost, eat the counter
    p.boostMeter = Math.min(100, p.boostMeter + d.holdBoost);
    state.counter = { t: d.counterIn, kind: state.read > 82 ? 'rocket' : 'block' };
    state.vexaLine = 'Bold. Then you will not mind my answer in 3… 2…';
    say(state, `HOLD: +${d.holdBoost} boost meter. Her counter lands in ${d.counterIn} s.`);
  }
  state.decision = null;
}

function fireCounter(state) {
  const p = state.player;
  const vexa = state.rivals.find((r) => r.racer.id === 1);
  if (p.veilT > 0) { state.vexaLine = 'I fired at a ghost. The veil works.'; return; }
  if (state.counter.kind === 'rocket') {
    state.rockets.push({ prog: p.prog - SEG_LEN * 7, x: p.x, target: 'player', speed: MAX_SPEED * 1.35, fromPlayer: false });
    say(state, 'Vexa fires a counter-papaya at YOU — shield or swerve!');
  } else if (vexa) {
    vexa.prog = Math.max(vexa.prog, p.prog + SEG_LEN * 3);
    vexa.x = p.x; // she parks on your favourite line
    const seg = segAt(state.circuit, wrapZ(state.circuit, p.prog + SEG_LEN * 9));
    seg.peels.push({ x: p.x });
    say(state, 'Vexa blocks your line and peels it. Brake, feint, or hop!');
    state.vexaLine = 'That line? Mine now. Pick another.';
  }
  state.counter = null;
}

function sampleHabits(state, input, seg) {
  const p = state.player;
  const h = state.habits;
  if (p.drift) h.drift += 1;
  if (Math.abs(seg.curve) > 1.2) {
    const inside = Math.sign(p.x) === Math.sign(seg.curve) || Math.abs(p.x) < 0.25;
    if (inside) h.inside += 1; else h.outside += 1;
  }
  if (p.item) h.item += 1;
  if (p.boostT > 0 && Math.abs(seg.curve) < 0.6) h.boost += 1;
  if (input.brake && p.speed > MAX_SPEED * 0.4) h.brake += 1;
  const top = Object.entries(h).sort((a, b) => b[1] - a[1])[0];
  state.topHabit = top[0];
  if (p.veilT <= 0) {
    // Read grows with repetition, decays when you vary your driving.
    const spread = Object.values(h).filter((v) => v > top[1] * 0.55).length;
    state.read = Math.max(0, Math.min(100, state.read + (spread >= 3 ? -0.25 : 1.7)));
  }
  if (state.read >= 45 && state.readPeak < 45) {
    state.vexaLine = 'There it is. Your pattern has a shape now.';
  }
  state.readPeak = Math.max(state.readPeak, state.read);
  if (state.read >= 70 && !state.decision && !state.counter && state.lap >= 1 && p.finished === 0) {
    openDecision(state);
  }
}

export function updateRace(state, dt, input) {
  state.time += dt;
  if (state.messageT > 0) state.messageT -= dt;
  state.shake = Math.max(0, state.shake - dt);
  for (const pt of state.particles) { pt.life -= dt; pt.x += pt.vx * dt; pt.y += pt.vy * dt; pt.vy -= 2.2 * dt; }
  state.particles = state.particles.filter((pt) => pt.life > 0);
  if (state.screen === 'count') {
    state.countT -= dt;
    if (state.countT <= 0) { state.screen = 'race'; say(state, 'GO! Beat Vexa — but vary your line, she is learning it.', 4); }
    return;
  }
  if (state.screen !== 'race') return;
  state.raceT += dt; state.lapT += dt;
  const p = state.player;
  const circuit = state.circuit;
  const seg = segAt(circuit, wrapZ(circuit, p.prog));
  const speedRatio = p.speed / MAX_SPEED;

  // --- player physics: steer, drift, boost, offroad ---
  const steer = (input.right ? 1 : 0) - (input.left ? 1 : 0);
  p.steerVis += (steer - p.steerVis) * Math.min(1, dt * 9);
  const drifting = input.drift && steer !== 0 && speedRatio > 0.42 && p.spinT <= 0;
  if (drifting && !p.drift) p.drift = steer;
  if (!input.drift || speedRatio < 0.3) {
    if (p.drift && p.driftCharge > 0.55) {
      p.boostT = Math.max(p.boostT, 0.7 + p.driftCharge * 0.55);
      say(state, `Drift boost! +${Math.round(18 + p.driftCharge * 14)} km/h.`, 1.6);
      burst(state, 'flame', 10, p.x);
    }
    p.drift = 0; p.driftCharge = 0;
  }
  if (p.drift) {
    p.driftCharge = Math.min(2.2, p.driftCharge + dt);
    if (Math.random() < 0.75) burst(state, 'smoke', 2, p.x - p.drift * 0.3);
  }
  const steerPower = (p.drift ? 2.9 : 2.05) * (0.35 + speedRatio * 0.85);
  if (p.spinT > 0) {
    p.spinT -= dt; p.speed = Math.max(0, p.speed - MAX_SPEED * dt * 1.5);
  } else {
    p.x += steer * steerPower * dt;
    p.x -= seg.curve * speedRatio * dt * 0.34; // centrifugal push
  }
  p.offroad = Math.abs(p.x) > 1.02;
  p.x = Math.max(-2.3, Math.min(2.3, p.x));
  const coinBonus = 1 + Math.min(10, p.coins) * 0.006;
  const topSpeed = MAX_SPEED * coinBonus * (p.boostT > 0 ? 1.34 : 1) * (p.offroad ? 0.52 : 1);
  if (input.up && p.spinT <= 0) p.speed += MAX_SPEED * dt * (p.boostT > 0 ? 0.85 : 0.46);
  else p.speed -= MAX_SPEED * dt * 0.30;
  if (input.brake) p.speed -= MAX_SPEED * dt * 1.15;
  if (input.boostKey && p.boostMeter >= 25 && p.boostT <= 0 && p.spinT <= 0) {
    p.boostMeter -= 25; p.boostT = 1.5; burst(state, 'flame', 12, p.x);
    say(state, 'Boost meter burned: +34 km/h for 1.5 s.', 1.8);
  }
  p.speed = Math.max(0, Math.min(topSpeed, p.speed));
  p.boostT = Math.max(0, p.boostT - dt);
  p.starT = Math.max(0, p.starT - dt);
  p.veilT = Math.max(0, p.veilT - dt);
  p.prog += p.speed * dt;
  if (p.offroad && speedRatio > 0.3 && Math.random() < 0.5) burst(state, 'dirt', 2, p.x);

  // --- pickups on the segment under the kart ---
  const here = segAt(circuit, wrapZ(circuit, p.prog));
  const pickSegs = [here, segAt(circuit, wrapZ(circuit, p.prog + SEG_LEN)), segAt(circuit, wrapZ(circuit, p.prog - SEG_LEN))];
  for (const pickSeg of pickSegs) for (const box of pickSeg.boxes) {
    if (!box.taken && Math.abs(box.x - p.x) < 0.34 && !p.item) {
      box.taken = 6;
      p.item = rollItem(state);
      p.itemCount = p.item.kind.endsWith('3') ? 3 : 1;
      say(state, `Item: ${p.item.icon} ${p.item.name} — ${p.item.blurb}. [E]`, 3);
      burst(state, 'coin', 8, p.x);
    }
  }
  for (const pickSeg of pickSegs) for (const pad of pickSeg.pads) {
    if (Math.abs(pad.x - p.x) < 0.4 && p.boostT < 0.4) {
      p.boostT = 1.1; p.boostMeter = Math.min(100, p.boostMeter + 10);
      p.coins += 1; // pads pay a coin: clean lines literally raise top speed
      say(state, `Boost pad! +1 coin (${p.coins}) — the racing line pays.`, 1.5);
    }
  }
  for (const pickSeg of pickSegs) for (const peel of pickSeg.peels) {
    if (!peel.hit && Math.abs(peel.x - p.x) < 0.30 && p.speed > MAX_SPEED * 0.25) {
      peel.hit = true;
      if (p.starT > 0) say(state, 'Peel? Starfruit does not slip.', 1.6);
      else if (p.shield) { p.shield = false; say(state, 'Shield popped on a peel — exactly once, as promised.', 2.4); }
      else { p.spinT = 1.25; state.shake = 0.4; say(state, 'PEEL! You spin exactly once. [Second Wind fixes this]', 2.4); burst(state, 'star', 12, p.x); }
    }
  }
  for (const pickSeg of pickSegs) pickSeg.peels = pickSeg.peels.filter((pl) => !pl.hit);
  // Shortcut gate: outside line at the sharpest bend, once per lap.
  if (here.shortcut && Math.abs(p.x) > 1.12 && p.shortcutLap !== state.lap && p.speed > MAX_SPEED * 0.4) {
    p.shortcutLap = state.lap;
    p.prog += SEG_LEN * 15;
    p.boostT = Math.max(p.boostT, 1.0);
    say(state, `SHORTCUT through the ${state.track.shortcut}! −15 segments, +boost.`, 3);
    burst(state, 'confetti', 18, p.x);
  }

  // --- rivals ---
  for (const r of state.rivals) {
    if (r.finished) continue;
    const rseg = segAt(circuit, wrapZ(circuit, r.prog));
    let target = MAX_SPEED * (0.70 + r.racer.skill * 0.30);
    const gap = r.prog - p.prog;
    if (gap > SEG_LEN * 55) target *= 0.94;        // rubber-band: leaders ease
    if (gap < -SEG_LEN * 55) target *= 1.05;       // trailers hunt
    if (Math.abs(rseg.curve) > 3.4) target *= 0.86;
    if (r.spinT > 0) { r.spinT -= dt; target = MAX_SPEED * 0.12; }
    r.speed += Math.sign(target - r.speed) * Math.min(Math.abs(target - r.speed), MAX_SPEED * dt * 0.55);
    r.prog += r.speed * dt;
    // Racing line: apex-seeking sine; Vexa instead mirrors YOUR line.
    if (r.racer.id === 1 && Math.abs(gap) < SEG_LEN * 26 && p.veilT <= 0) {
      const want = state.read > 45 ? p.x : Math.sin(state.time * 0.7 + r.wobble) * 0.55;
      r.x += Math.sign(want - r.x) * Math.min(Math.abs(want - r.x), dt * (0.7 + state.read / 55));
    } else {
      const want = Math.sin(r.prog / (SEG_LEN * 9) + r.wobble) * 0.62 - Math.sign(rseg.curve) * 0.18;
      r.x += Math.sign(want - r.x) * Math.min(Math.abs(want - r.x), dt * 0.85);
    }
    // Rival item use: peels behind, rockets at whoever is ahead of them.
    r.itemT -= dt;
    if (r.itemT <= 0) {
      r.itemT = 9 + Math.random() * 13;
      if (r.racer.id === 1 && state.read > 55 && gap > 0 && gap < SEG_LEN * 20 && p.veilT <= 0) {
        const s2 = segAt(circuit, wrapZ(circuit, r.prog - SEG_LEN * 2));
        s2.peels.push({ x: p.x }); // dropped precisely on your favourite line
        state.vexaLine = 'I left that peel where you always drive.';
      } else if (Math.random() < 0.45) {
        const s2 = segAt(circuit, wrapZ(circuit, r.prog - SEG_LEN * 2));
        s2.peels.push({ x: r.x });
      } else if (gap < 0 && gap > -SEG_LEN * 40) {
        state.rockets.push({ prog: r.prog + SEG_LEN, x: r.x, target: 'player', speed: MAX_SPEED * 1.3, fromPlayer: false });
        say(state, `${r.racer.name} fires a papaya at you!`, 2.2);
      }
    }
    if (r.prog >= circuit.length * state.track.laps && !r.finished) r.finished = state.raceT;
  }

  // --- rockets ---
  for (const rk of state.rockets) {
    rk.prog += rk.speed * dt;
    if (rk.target === 'player') {
      rk.x += Math.sign(p.x - rk.x) * Math.min(Math.abs(p.x - rk.x), dt * 1.5);
      if (rk.prog >= p.prog - SEG_LEN * 0.4) {
        rk.done = true;
        if (p.starT > 0) say(state, 'Papaya bounces off the Starfruit!', 2);
        else if (p.shield) { p.shield = false; say(state, 'Shield ate the papaya. Exactly once.', 2.2); }
        else if (Math.abs(rk.x - p.x) > 0.55) say(state, 'You swerved the papaya! Vexa recalculates…', 2.2);
        else { p.spinT = 1.3; state.shake = 0.45; say(state, 'PAPAYA HIT! Spin once, then chase.', 2.4); burst(state, 'star', 14, p.x); }
      }
    } else if (rk.target && rk.prog >= rk.target.prog - SEG_LEN * 0.4) {
      rk.done = true;
      if (!rk.target.shield) { rk.target.spinT = 1.5; say(state, `Papaya connects — ${rk.target.racer.name} spins!`, 2.2); }
    }
    if (rk.prog > p.prog + SEG_LEN * 90) rk.done = true;
  }
  state.rockets = state.rockets.filter((rk) => !rk.done);

  // --- Vexa bookkeeping ---
  state.habitT += dt;
  if (state.habitT >= 1) { state.habitT = 0; sampleHabits(state, input, seg); }
  if (state.decision) {
    state.decision.t -= dt;
    if (state.decision.t <= 0) answerDecision(state, 2); // silence = hold
  }
  if (state.counter) {
    state.counter.t -= dt;
    if (state.counter.t <= 0) fireCounter(state);
  }

  // --- lap / position / finish ---
  const newLap = Math.floor(p.prog / circuit.length) + 1;
  if (newLap > state.lap && p.prog > 0) {
    state.lastLap = state.lapT;
    if (!state.bestLap || state.lapT < state.bestLap) state.bestLap = state.lapT;
    state.lapT = 0;
    for (const s of circuit.segs) for (const b of s.boxes) b.taken = 0;
    if (newLap <= state.track.laps) say(state, `LAP ${newLap}/${state.track.laps} — last ${fmtTime(state.lastLap)}. Vexa read: ${Math.round(state.read)}%.`, 3.4);
  }
  state.lap = Math.max(1, Math.min(newLap, state.track.laps));
  state.position = 1 + state.rivals.filter((r) => r.prog > p.prog).length;
  if (p.prog >= circuit.length * state.track.laps && !p.finished) {
    p.finished = state.raceT;
    state.screen = 'finish';
    const all = [{ racer: p.racer, t: p.finished, you: true },
      ...state.rivals.map((r) => ({ racer: r.racer, t: r.finished || state.raceT + (circuit.length * state.track.laps - r.prog) / MAX_SPEED, you: false }))];
    state.results = all.sort((a, b) => a.t - b.t);
    burst(state, 'confetti', 60);
  }
}

export function fmtTime(sec) {
  if (!sec && sec !== 0) return '--:--.-';
  const m = Math.floor(sec / 60), s = sec - m * 60;
  return `${m}:${s.toFixed(1).padStart(4, '0')}`;
}

export function ordinal(n) {
  return n + (['th', 'st', 'nd', 'rd'][(n % 100 > 10 && n % 100 < 14) ? 0 : Math.min(n % 10, 4)] || 'th');
}
