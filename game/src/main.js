// main.js — boot, keyboard/mouse input, the frame loop, tiny WebAudio
// engine/item sounds, and ?shot= modes that stage real game states for
// screenshots (cover = late-race decision moment, codex, grid, finish).

import { TRACKS, ITEMS } from './data.js';
import { SEG_LEN, MAX_SPEED, segAt, wrapZ } from './track.js';
import { createRace, startRace, updateRace, useItem, answerDecision } from './race.js';
import { drawRace, drawMenu, drawFinish, START_BTN, W, H } from './render.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(location.search);
const shot = params.get('shot');
const seed = Number(params.get('seed') || 7);

let state = createRace(11, seed); // open on Vexa's home track, Grand Mirror Mile
state.skyOff = 0;
const input = { left: false, right: false, up: false, brake: false, drift: false, boostKey: false };
let frozen = false;

// ---- staged screenshot states: real simulation state, posed, then frozen ----
function stageShot(kind) {
  frozen = true;
  if (kind === 'codex') { state.screen = 'menu'; return; }
  startRace(state);
  const L = state.circuit.length;
  if (kind === 'grid') {
    state.screen = 'count'; state.countT = 2.4; state.time = 1.2;
    state.message = ''; state.vexaLine = 'Grid slot eight. I know your first corner already.';
    return;
  }
  if (kind === 'finish') {
    state.screen = 'finish'; state.time = 4; state.position = 1; state.lap = 3;
    state.read = 34; state.habits.inside = 16;
    state.player.prog = L * 3; state.player.finished = 187.4; state.raceT = 187.4;
    state.player.speed = MAX_SPEED * 0.7;
    state.bestLap = 59.8; state.player.coins = 9; state.feints = 3;
    state.decisionCount = 4; state.readPeak = 84; state.topHabit = 'inside';
    const order = [state.player, ...state.rivals];
    state.results = order.map((e, i) => ({
      racer: e.racer, you: i === 0, t: 187.4 + i * 2.7,
    }));
    return;
  }
  // cover: lap 3, second place, Vexa ahead on your line, decision open
  state.screen = 'race'; state.time = 152.6; state.raceT = 152.6; state.lapT = 41.2;
  state.bestLap = 58.9; state.lap = 3; state.position = 10;
  const p = state.player;
  p.prog = L * 2 + L * 0.80; p.x = 0.28; p.speed = MAX_SPEED * 0.96;
  p.boostT = 1.4; p.boostMeter = 72; p.coins = 7; p.shield = true;
  p.item = ITEMS.find((i) => i.kind === 'rocket3'); p.itemCount = 3;
  p.steerVis = 0.55; p.drift = 1; p.driftCharge = 1.4;
  const gaps = [13, 19, 25, 32, 40, -1.8, 48, 56, 64, 72, -2.6];
  state.rivals.forEach((r, i) => {
    r.prog = p.prog + gaps[i] * SEG_LEN;
    r.x = [-0.1, -0.55, 0.5, -0.3, 0.65, 0.8, -0.7, -0.85, 0.2, -0.45, 0.9][i];
    r.speed = MAX_SPEED * 0.9;
  });
  const vexa = state.rivals.find((r) => r.racer.id === 1);
  vexa.prog = p.prog + SEG_LEN * 13; vexa.x = 0.28;
  state.habits = { drift: 9, inside: 16, outside: 4, item: 7, boost: 8, brake: 3, peel: 5 };
  state.topHabit = 'inside'; state.read = 78; state.readPeak = 78;
  state.vexaLine = 'Inside line again? I will be waiting there.';
  state.decision = {
    t: 4.6, habit: 'inside',
    prediction: 'inside line, next bend.',
    feintCost: 0.8, holdBoost: 40, counterIn: 3,
  };
  state.decisionCount = 3;
  state.message = 'LAP 3/3 · 10th — comeback items armed, Vexa on your line!';
  state.messageT = 3;
  // item boxes + a peel visible ahead on the road
  const aheadSeg = segAt(state.circuit, wrapZ(state.circuit, p.prog + SEG_LEN * 16));
  aheadSeg.peels.push({ x: 0.28 });
  for (let i = 0; i < 26; i++) {
    state.particles.push({
      kind: i % 3 ? 'smoke' : 'star', x: 0.28 + (i % 5 - 2) * 0.16, y: (i % 7) * 0.07,
      vx: 0, vy: 0, life: 1, hue: i * 37,
    });
  }
}
if (shot) stageShot(shot);

// ---- audio: engine hum + blips, only after a user gesture ----
let audio = null, engineOsc = null, engineGain = null;
function ensureAudio() {
  if (audio) { if (audio.state === 'suspended') audio.resume(); return; }
  try {
    audio = new (window.AudioContext || window.webkitAudioContext)();
    engineOsc = audio.createOscillator(); engineOsc.type = 'sawtooth';
    engineGain = audio.createGain(); engineGain.gain.value = 0;
    const filter = audio.createBiquadFilter(); filter.type = 'lowpass'; filter.frequency.value = 700;
    engineOsc.connect(filter).connect(engineGain).connect(audio.destination);
    engineOsc.start();
  } catch { audio = null; }
}
function blip(freq, dur = 0.12, type = 'square', vol = 0.05) {
  if (!audio) return;
  const o = audio.createOscillator(), g = audio.createGain();
  o.type = type; o.frequency.value = freq;
  g.gain.setValueAtTime(vol, audio.currentTime);
  g.gain.exponentialRampToValueAtTime(0.0001, audio.currentTime + dur);
  o.connect(g).connect(audio.destination); o.start(); o.stop(audio.currentTime + dur);
}

// ---- input ----
const KEYMAP = {
  ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right',
  ArrowUp: 'up', KeyW: 'up', ArrowDown: 'brake', KeyS: 'brake',
  ShiftLeft: 'drift', ShiftRight: 'drift', KeyB: 'boostKey',
};
function changeTrack(delta) {
  const idx = (state.track.id + delta + TRACKS.length) % TRACKS.length;
  const keepScreen = state.screen;
  state = createRace(idx, seed + idx);
  state.skyOff = 0; state.screen = keepScreen === 'finish' ? 'menu' : keepScreen;
  if (state.screen === 'race' || state.screen === 'count') startRace(state);
}
addEventListener('keydown', (e) => {
  ensureAudio();
  if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space'].includes(e.code)) e.preventDefault();
  if (KEYMAP[e.code]) input[KEYMAP[e.code]] = true;
  if (e.repeat) return;
  if (e.code === 'Space' || e.code === 'KeyE') { useItem(state); blip(880, 0.1); }
  if (e.code === 'Digit1') { answerDecision(state, 1); blip(520, 0.14, 'triangle', 0.07); }
  if (e.code === 'Digit2') { answerDecision(state, 2); blip(330, 0.14, 'triangle', 0.07); }
  if (e.code === 'Enter') {
    if (state.screen === 'menu' || state.screen === 'finish') { startRace(state); blip(660, 0.16); }
  }
  if (e.code === 'KeyP') {
    if (state.screen === 'race') state.screen = 'pause';
    else if (state.screen === 'pause') state.screen = 'race';
  }
  if (e.code === 'KeyR' && state.screen !== 'menu') startRace(state);
  if (e.code === 'KeyM') { state.screen = 'menu'; }
  if (state.screen === 'menu' || state.screen === 'finish') {
    if (e.code === 'ArrowLeft' || e.code === 'KeyA') changeTrack(-1);
    if (e.code === 'ArrowRight' || e.code === 'KeyD') changeTrack(1);
  }
});
addEventListener('keyup', (e) => { if (KEYMAP[e.code]) input[KEYMAP[e.code]] = false; });

function canvasPos(e) {
  const r = canvas.getBoundingClientRect();
  return { x: (e.clientX - r.left) * W / r.width, y: (e.clientY - r.top) * H / r.height };
}
canvas.addEventListener('pointerdown', (e) => {
  ensureAudio();
  const { x, y } = canvasPos(e);
  if (state.screen === 'menu') {
    if (x >= START_BTN.x && x <= START_BTN.x + START_BTN.w && y >= START_BTN.y && y <= START_BTN.y + START_BTN.h) {
      startRace(state); blip(660, 0.16); return;
    }
    TRACKS.forEach((tr, i) => {
      const cx = 36 + (i % 6) * 204, cy = 152 + Math.floor(i / 6) * 76;
      if (x >= cx && x <= cx + 192 && y >= cy && y <= cy + 66) {
        state = createRace(tr.id, seed + tr.id); state.skyOff = 0; blip(740, 0.08);
      }
    });
    return;
  }
  if (state.screen === 'finish') { startRace(state); return; }
  if (state.decision && y > 350) { answerDecision(state, x < W / 2 + 60 ? 1 : 2); return; }
  if (x > 470 && x < 635 && y > 390) { useItem(state); blip(880, 0.1); return; }
  input.up = true;
  input.left = x < W * 0.38; input.right = x > W * 0.62;
  input.drift = y > H * 0.72 && (input.left || input.right);
});
document.addEventListener('visibilitychange', () => {
  if (document.hidden && state.screen === 'race') state.screen = 'pause';
});
addEventListener('pointerup', () => {
  if (!shot) { input.left = input.right = input.drift = false; }
});

// ---- frame loop ----
let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (!frozen) {
    state.inputBrake = input.brake;
    if (state.screen !== 'pause') updateRace(state, dt, input);
    const seg = segAt(state.circuit, wrapZ(state.circuit, state.player.prog));
    state.skyOff = (state.skyOff || 0) + seg.curve * (state.player.speed / MAX_SPEED) * dt * 26;
    if (engineOsc) {
      const ratio = state.player.speed / MAX_SPEED;
      engineOsc.frequency.value = 55 + ratio * 165 + (state.player.boostT > 0 ? 40 : 0);
      engineGain.gain.value = state.screen === 'race' ? 0.016 + ratio * 0.02 : 0;
    }
  }
  if (state.screen === 'menu') drawMenu(ctx, state);
  else if (state.screen === 'finish') drawFinish(ctx, state);
  else drawRace(ctx, state);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
