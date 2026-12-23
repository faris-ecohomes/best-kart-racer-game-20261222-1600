// render.js — chase-camera pseudo-3D renderer + every screen: menu/codex,
// race HUD (position, lap, item, boost, Vexa's read panel, decision card),
// countdown, pause and the finish podium. Canvas 1280x480.

import { TRACKS, RACERS, ITEMS, CUPS, STRIP, GAME_TITLE } from './data.js';
import { SEG_LEN, ROAD_W, CAM_H, CAM_DEPTH, DRAW, MAX_SPEED, segAt, wrapZ } from './track.js';
import { drawKart, drawProp, drawItemBox, drawPeel } from './kartArt.js';
import { fmtTime, ordinal } from './race.js';

export const W = 1280, H = 480;
export const START_BTN = { x: 490, y: 410, w: 300, h: 44 };

const PALETTES = {
  harbor: ['#2b3a8f', '#ff9d5c', '#2e7d6b', '#4a4e69', '#e53888'],
  desert: ['#3a86ff', '#ffd166', '#e0aa6e', '#6c5849', '#ff6b4a'],
  city: ['#141433', '#3a2a7a', '#1d3557', '#2b2d42', '#37e0c8'],
  forest: ['#74c7e3', '#dff3c9', '#3e7d44', '#555b6e', '#ffd23f'],
  volcano: ['#3a1c2e', '#ff6b4a', '#4a2c2a', '#3d348b', '#ffd23f'],
  snow: ['#7fb6e8', '#eaf6ff', '#dbeafe', '#5b6b8c', '#ff5d8f'],
  market: ['#5e2b97', '#ffb703', '#9a6b3f', '#5c4a72', '#37e0c8'],
  reef: ['#0b3d66', '#37b6c8', '#c2e8c9', '#486581', '#ff8fab'],
  factory: ['#4a5568', '#c9ced6', '#6b705c', '#3d405b', '#ffb703'],
  hills: ['#6a4cbf', '#f2c6de', '#5a7d3c', '#574b66', '#ffd23f'],
  sky: ['#101a4a', '#2a6f97', '#274156', '#3d405b', '#8affd1'],
  mirror: ['#2b0a4a', '#e53888', '#3c2a5e', '#33272a', '#f4f1de'],
};

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}
function panel(ctx, x, y, w, h, fill = 'rgba(13,16,40,0.82)') {
  ctx.fillStyle = fill; rr(ctx, x, y, w, h, 12); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.28)'; ctx.lineWidth = 1.5; rr(ctx, x, y, w, h, 12); ctx.stroke();
}
function text(ctx, s, x, y, size, colour = '#fff', align = 'left', weight = 'bold') {
  ctx.font = `${weight} ${size}px Verdana, "DejaVu Sans", sans-serif`; ctx.fillStyle = colour;
  ctx.textAlign = align; ctx.textBaseline = 'middle'; ctx.fillText(s, x, y);
}
function poly(ctx, x1, y1, x2, y2, x3, y3, x4, y4, fill) {
  ctx.fillStyle = fill; ctx.beginPath();
  ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.lineTo(x3, y3); ctx.lineTo(x4, y4);
  ctx.closePath(); ctx.fill();
}

function drawSky(ctx, state) {
  const pal = PALETTES[state.track.biome] || PALETTES.harbor;
  const g = ctx.createLinearGradient(0, 0, 0, H * 0.62);
  g.addColorStop(0, pal[0]); g.addColorStop(1, pal[1]);
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  // sun with halo
  const sunX = W * 0.72 - (state.skyOff || 0) * 0.12;
  const halo = ctx.createRadialGradient(sunX, 92, 8, sunX, 92, 130);
  halo.addColorStop(0, 'rgba(255,246,200,0.95)'); halo.addColorStop(0.25, 'rgba(255,210,120,0.55)');
  halo.addColorStop(1, 'rgba(255,210,120,0)');
  ctx.fillStyle = halo; ctx.fillRect(sunX - 140, -40, 280, 280);
  ctx.fillStyle = '#fff3c4'; ctx.beginPath(); ctx.arc(sunX, 92, 34, 0, 7); ctx.fill();
  // clouds drifting with parallax
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  for (let i = 0; i < 9; i++) {
    const cx = ((i * 173 - (state.skyOff || 0) * (0.25 + i * 0.03) - state.time * 4) % (W + 240) + W + 240) % (W + 240) - 120;
    const cy = 34 + (i % 4) * 30, s = 0.7 + (i % 3) * 0.35;
    ctx.beginPath();
    ctx.ellipse(cx, cy, 52 * s, 15 * s, 0, 0, 7);
    ctx.ellipse(cx + 34 * s, cy + 5 * s, 38 * s, 12 * s, 0, 0, 7);
    ctx.ellipse(cx - 36 * s, cy + 6 * s, 34 * s, 11 * s, 0, 0, 7);
    ctx.fill();
  }
  // two mountain / skyline layers
  for (const [base, amp, col, par] of [[252, 96, 'rgba(30,32,72,0.55)', 0.35], [268, 64, 'rgba(20,22,52,0.8)', 0.6]]) {
    ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(0, base);
    for (let x = 0; x <= W; x += 32) {
      const hgt = Math.abs(Math.sin((x + (state.skyOff || 0) * par) * 0.011)) * amp
        + Math.abs(Math.sin((x + (state.skyOff || 0) * par) * 0.031)) * amp * 0.4;
      ctx.lineTo(x, base - hgt);
    }
    ctx.lineTo(W, base); ctx.closePath(); ctx.fill();
  }
  // hot-air balloons with racer colours
  for (let i = 0; i < 4; i++) {
    const bx = ((i * 337 + 120 - (state.skyOff || 0) * 0.2) % (W + 200) + W + 200) % (W + 200) - 100;
    const by = 66 + (i % 2) * 44 + Math.sin(state.time * 0.8 + i * 2) * 5;
    ctx.fillStyle = RACERS[i * 5 + 1].colour;
    ctx.beginPath(); ctx.ellipse(bx, by, 17, 21, 0, 0, 7); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.8)'; ctx.fillRect(bx - 4, by - 21, 8, 42);
    ctx.fillStyle = '#5e3a1c'; ctx.fillRect(bx - 6, by + 26, 12, 9);
  }
  ctx.fillStyle = pal[2]; ctx.fillRect(0, H * 0.52, W, H * 0.48);
}

export function drawRace(ctx, state) {
  const p = state.player, circuit = state.circuit;
  const pal = PALETTES[state.track.biome] || PALETTES.harbor;
  ctx.save();
  if (state.shake > 0) ctx.translate((Math.random() - 0.5) * state.shake * 22, (Math.random() - 0.5) * state.shake * 14);
  drawSky(ctx, state);

  const camZ = p.prog - SEG_LEN * 5.2;
  const baseIdx = Math.floor(camZ / SEG_LEN);
  const playerSeg = segAt(circuit, wrapZ(circuit, p.prog));
  const camY = CAM_H + playerSeg.y;
  const proj = [];
  let xAcc = 0, dxAcc = 0, maxY = H;
  for (let n = 0; n < DRAW; n++) {
    const idx = ((baseIdx + n) % circuit.count + circuit.count) % circuit.count;
    const seg = circuit.segs[idx];
    const z1 = (baseIdx + n) * SEG_LEN, z2 = z1 + SEG_LEN;
    const dz1 = Math.max(1, z1 - camZ), dz2 = Math.max(1, z2 - camZ);
    const s1 = CAM_DEPTH / dz1, s2 = CAM_DEPTH / dz2;
    const camX1 = p.x * ROAD_W - xAcc;
    xAcc += dxAcc; dxAcc += seg.curve;
    const camX2 = p.x * ROAD_W - xAcc;
    const pt = {
      seg, n,
      x1: W / 2 + s1 * (0 - camX1) * W / 2, y1: H / 2 - s1 * (seg.y - camY) * H / 2, w1: s1 * ROAD_W * W / 2, s1,
      x2: W / 2 + s2 * (0 - camX2) * W / 2, y2: H / 2 - s2 * (seg.y + (circuit.segs[(idx + 1) % circuit.count].y - seg.y) - camY) * H / 2, w2: s2 * ROAD_W * W / 2, s2,
    };
    proj.push(pt);
    if (pt.y2 >= maxY || pt.y1 <= pt.y2) { pt.clipped = true; continue; }
    // ground band + rumble + road + lanes
    const band = seg.colourBand;
    ctx.fillStyle = band ? pal[2] : shadeGround(pal[2]);
    ctx.fillRect(0, pt.y2, W, pt.y1 - pt.y2);
    const rum = band ? pal[4] : '#f4f1de';
    poly(ctx, pt.x1 - pt.w1 * 1.14, pt.y1, pt.x1 + pt.w1 * 1.14, pt.y1, pt.x2 + pt.w2 * 1.14, pt.y2, pt.x2 - pt.w2 * 1.14, pt.y2, rum);
    const roadCol = idx < 3 ? checkerRoad(band) : (band ? pal[3] : shadeGround(pal[3]));
    poly(ctx, pt.x1 - pt.w1, pt.y1, pt.x1 + pt.w1, pt.y1, pt.x2 + pt.w2, pt.y2, pt.x2 - pt.w2, pt.y2, roadCol);
    if (band && idx >= 3) {
      for (const lane of [-0.34, 0.34]) {
        const lw1 = pt.w1 * 0.022, lw2 = pt.w2 * 0.022;
        poly(ctx, pt.x1 + lane * pt.w1 - lw1, pt.y1, pt.x1 + lane * pt.w1 + lw1, pt.y1,
          pt.x2 + lane * pt.w2 + lw2, pt.y2, pt.x2 + lane * pt.w2 - lw2, pt.y2, 'rgba(255,255,255,0.75)');
      }
    }
    for (const pad of seg.pads) {
      const px1 = pt.x1 + pad.x * pt.w1, px2 = pt.x2 + pad.x * pt.w2;
      poly(ctx, px1 - pt.w1 * 0.20, pt.y1, px1 + pt.w1 * 0.20, pt.y1, px2 + pt.w2 * 0.20, pt.y2, px2 - pt.w2 * 0.20, pt.y2, '#37e0c8');
      poly(ctx, px1 - pt.w1 * 0.11, pt.y1, px1 + pt.w1 * 0.11, pt.y1, px2 + pt.w2 * 0.11, pt.y2, px2 - pt.w2 * 0.11, pt.y2, '#d8fff6');
    }
    maxY = pt.y1;
  }

  // Sprites far → near so nearer karts paint over farther ones.
  const kartAt = (prog, xOff) => {
    const nf = (prog - camZ) / SEG_LEN;
    const i = Math.floor(nf);
    if (i < 0 || i >= DRAW - 1) return null;
    const a = proj[i], b = proj[i + 1], t = nf - i;
    const cx = a.x1 + (b.x1 - a.x1) * t, cy = a.y1 + (b.y1 - a.y1) * t;
    const wdt = a.w1 + (b.w1 - a.w1) * t;
    return { x: cx + xOff * wdt, y: cy, w: wdt };
  };
  for (let n = DRAW - 1; n >= 0; n--) {
    const pt = proj[n];
    if (!pt || pt.clipped) continue;
    for (const prop of pt.seg.props) {
      const px = pt.x1 + prop.side * prop.off * pt.w1;
      const ph = pt.w1 * 0.74 * prop.s;
      if (prop.kind === 'banner') { if (n >= 16 && n <= 72) drawProp(ctx, 'banner', pt.x1, pt.y1 - pt.w1 * 0.1, pt.w1 * 0.62, state.track.accent, state.time, false); }
      else if (n >= 7) drawProp(ctx, prop.kind, px, pt.y1, ph, state.track.accent, state.time, prop.side < 0);
    }
    for (const box of pt.seg.boxes) {
      if (!box.taken) drawItemBox(ctx, pt.x1 + box.x * pt.w1, pt.y1 - pt.w1 * 0.30, Math.max(3, pt.w1 * 0.34), state.time, false);
    }
    for (const peel of pt.seg.peels) drawPeel(ctx, pt.x1 + peel.x * pt.w1, pt.y1, Math.max(3, pt.w1 * 0.30));
  }
  const sortedRivals = [...state.rivals].sort((a, b) => b.prog - a.prog);
  for (const r of sortedRivals) {
    const rel = r.prog - p.prog;
    if (rel < -SEG_LEN * 3 || rel > SEG_LEN * (DRAW - 8)) continue;
    const at = kartAt(r.prog, r.x);
    if (!at) continue;
    const kw = Math.max(6, at.w * 0.50);
    drawKart(ctx, at.x, at.y, kw, r.racer, {
      lean: Math.sin(state.time * 2 + r.wobble) * 0.3, t: state.time,
      spin: r.spinT > 0 ? (1.5 - r.spinT) * 6.28 : 0,
      flame: r.speed > MAX_SPEED * 0.92 ? 0.7 : 0,
      label: kw > 52 ? `${r.racer.name}` : null,
      labelColour: r.racer.id === 1 ? '#ff8fc0' : '#fff',
      shield: r.shield,
    });
    if (r.racer.id === 1 && kw > 40) {
      // Vexa's targeting reticle on you, drawn from her kart toward screen centre
      ctx.strokeStyle = 'rgba(229,56,136,0.75)'; ctx.lineWidth = 2; ctx.setLineDash([6, 6]);
      ctx.beginPath(); ctx.moveTo(at.x, at.y - kw * 0.7); ctx.lineTo(W / 2, H - 118); ctx.stroke();
      ctx.setLineDash([]);
      text(ctx, `READ ${Math.round(state.read)}%`, at.x, at.y - kw * 1.28, 13, '#ff8fc0', 'center');
    }
  }
  for (const rk of state.rockets) {
    const at = kartAt(rk.prog, rk.x);
    if (!at) continue;
    const s = Math.max(5, at.w * 0.16);
    ctx.save(); ctx.translate(at.x, at.y - s * 1.6); ctx.rotate(Math.sin(state.time * 9) * 0.15);
    ctx.fillStyle = '#ff9d5c'; ctx.beginPath(); ctx.ellipse(0, 0, s * 0.55, s, 0, 0, 7); ctx.fill();
    ctx.fillStyle = '#37e0c8';
    ctx.beginPath(); ctx.moveTo(-s * 0.55, s * 0.5); ctx.lineTo(-s * 1.1, s * 1.3); ctx.lineTo(-s * 0.1, s * 0.9); ctx.fill();
    ctx.beginPath(); ctx.moveTo(s * 0.55, s * 0.5); ctx.lineTo(s * 1.1, s * 1.3); ctx.lineTo(s * 0.1, s * 0.9); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(0, -s * 0.35, s * 0.22, 0, 7); ctx.fill();
    ctx.restore();
  }

  // Player kart, big in the chase frame
  const bounce = Math.sin(state.time * 22) * (p.offroad ? 3.2 : 0.8) * (p.speed / MAX_SPEED);
  for (const pt of state.particles) {
    const px = W / 2 + pt.x * 300, py = H - 52 - pt.y * 130;
    if (pt.kind === 'smoke') { ctx.fillStyle = 'rgba(240,240,250,0.5)'; ctx.beginPath(); ctx.arc(px, py, 13 + (1 - pt.life) * 22, 0, 7); ctx.fill(); }
    else if (pt.kind === 'dirt') { ctx.fillStyle = 'rgba(140,100,60,0.8)'; ctx.beginPath(); ctx.arc(px, py, 5, 0, 7); ctx.fill(); }
    else if (pt.kind === 'confetti') { ctx.fillStyle = `hsl(${pt.hue},90%,65%)`; ctx.fillRect(px * 1.6 - 380, py - 160, 7, 11); }
    else if (pt.kind === 'coin') { ctx.fillStyle = '#ffd23f'; ctx.beginPath(); ctx.arc(px, py - 60, 7, 0, 7); ctx.fill(); }
    else if (pt.kind === 'star') { ctx.fillStyle = '#ffe66d'; ctx.beginPath(); ctx.arc(px, py - 90, 6, 0, 7); ctx.fill(); }
    else if (pt.kind === 'feather') { ctx.fillStyle = 'rgba(255,255,255,0.9)'; ctx.beginPath(); ctx.ellipse(px, py - 70, 6, 12, 0.6, 0, 7); ctx.fill(); }
  }
  if (p.boostT > 0) { // speed lines
    ctx.strokeStyle = 'rgba(255,255,255,0.55)'; ctx.lineWidth = 3;
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2 + state.time * 2;
      const r1 = 300 + (i % 3) * 60;
      ctx.beginPath();
      ctx.moveTo(W / 2 + Math.cos(a) * r1, H / 2 + Math.sin(a) * r1 * 0.45);
      ctx.lineTo(W / 2 + Math.cos(a) * (r1 + 90), H / 2 + Math.sin(a) * (r1 + 90) * 0.45);
      ctx.stroke();
    }
  }
  drawKart(ctx, W / 2 + p.steerVis * 16, H - 14 + bounce, 318, p.racer, {
    lean: p.steerVis + (p.drift ? p.drift * 0.7 : 0), t: state.time,
    flame: p.boostT > 0 ? 1 : p.speed > MAX_SPEED * 0.9 ? 0.35 : 0,
    brake: state.inputBrake, shield: p.shield, star: p.starT > 0,
    spin: p.spinT > 0 ? (1.3 - p.spinT) * 6.28 : 0,
  });
  ctx.restore();
  drawHUD(ctx, state);
}

function shadeGround(hex) {
  const n = parseInt(hex.slice(1), 16);
  const f = 0.88;
  return `rgb(${((n >> 16) & 255) * f | 0},${((n >> 8) & 255) * f | 0},${(n & 255) * f | 0})`;
}
function checkerRoad(band) { return band ? '#20243d' : '#f4f1de'; }

function drawHUD(ctx, state) {
  const p = state.player;
  // top strip: title + catalogue counts + track
  panel(ctx, 10, 8, 640, 34);
  text(ctx, `★ ${GAME_TITLE}`, 22, 26, 17, '#ffd23f');
  text(ctx, `${state.track.name} · 12 tracks · 24 racers · 18 items · 9 cups`, 192, 26, 12.5, '#dfe6ff');
  // progress ribbon with every kart as a dot
  panel(ctx, 660, 8, 300, 34);
  text(ctx, 'RACE', 672, 26, 11, '#9fb4e8');
  const total = state.circuit.length * state.track.laps;
  ctx.fillStyle = 'rgba(255,255,255,0.22)'; rr(ctx, 716, 21, 228, 9, 4); ctx.fill();
  for (const r of state.rivals) {
    ctx.fillStyle = r.racer.colour;
    ctx.beginPath(); ctx.arc(716 + Math.min(1, Math.max(0, r.prog / total)) * 228, 25.5, r.racer.id === 1 ? 6 : 4, 0, 7); ctx.fill();
  }
  ctx.fillStyle = '#ffd23f'; ctx.strokeStyle = '#14161f'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(716 + Math.min(1, Math.max(0, p.prog / total)) * 228, 25.5, 7, 0, 7); ctx.fill(); ctx.stroke();
  text(ctx, fmtTime(state.raceT), 1258, 26, 17, '#fff', 'right');

  // leaderboard, left
  const order = [{ racer: p.racer, prog: p.prog, you: true },
    ...state.rivals.map((r) => ({ racer: r.racer, prog: r.prog, you: false }))]
    .sort((a, b) => b.prog - a.prog);
  panel(ctx, 10, 50, 196, 132);
  text(ctx, 'POSITIONS', 22, 66, 11, '#9fb4e8');
  order.slice(0, 5).forEach((e, i) => {
    const y = 88 + i * 16;
    ctx.fillStyle = e.racer.colour; ctx.beginPath(); ctx.arc(28, y, 6, 0, 7); ctx.fill();
    text(ctx, `${i + 1}. ${e.racer.name}${e.you ? ' (you)' : ''}`, 40, y, 12.5, e.you ? '#ffd23f' : '#e8ecff');
  });
  const youIdx = order.findIndex((e) => e.you);
  if (youIdx >= 5) text(ctx, `${youIdx + 1}. You — chase!`, 22, 88 + 5 * 16, 12.5, '#ffd23f');

  // Vexa panel, top right — the rival who reads you, always visible
  panel(ctx, 968, 50, 302, 118, 'rgba(43,10,46,0.88)');
  ctx.strokeStyle = '#e53888'; ctx.lineWidth = 2; rr(ctx, 968, 50, 302, 118, 12); ctx.stroke();
  drawKart(ctx, 1006, 116, 62, RACERS[1], { t: state.time, lean: 0.3 });
  text(ctx, 'VEXA READS YOU', 1046, 68, 16, '#ff8fc0');
  text(ctx, p.veilT > 0 ? `VEILED ${p.veilT.toFixed(0)}s — she is blind` : `habit spotted: ${state.topHabit.toUpperCase()} ×${state.habits[state.topHabit]}`,
    1046, 88, 12, '#ffd6e8');
  ctx.fillStyle = 'rgba(255,255,255,0.18)'; rr(ctx, 1046, 100, 208, 15, 7); ctx.fill();
  const readW = 208 * Math.min(1, state.read / 100);
  const rg = ctx.createLinearGradient(1046, 0, 1254, 0);
  rg.addColorStop(0, '#37e0c8'); rg.addColorStop(0.7, '#ffb703'); rg.addColorStop(1, '#ff3355');
  ctx.fillStyle = rg; if (readW > 4) { rr(ctx, 1046, 100, readW, 15, 7); ctx.fill(); }
  text(ctx, `${Math.round(state.read)}%`, 1150, 108, 12, '#14161f', 'center');
  text(ctx, state.read >= 70 ? '⚠ SHE WILL ACT — answer 1 or 2' : state.read >= 45 ? 'she is blocking your favourite line' : 'vary your line to stay unreadable',
    1046, 130, 11.5, '#ffb3d1');
  text(ctx, `“${state.vexaLine}”`, 982, 152, 11.5, '#f4d7e8', 'left', 'italic');

  // bottom-left: position / lap / speed, huge
  panel(ctx, 10, 356, 250, 114);
  text(ctx, ordinal(state.position), 24, 398, 52, '#ffd23f');
  text(ctx, `/ ${order.length}`, 118, 412, 20, '#9fb4e8');
  text(ctx, `LAP ${state.lap}/${state.track.laps}`, 24, 444, 19, '#fff');
  text(ctx, state.bestLap ? `best ${fmtTime(state.bestLap)}` : 'best --:--.-', 128, 444, 13, '#9fb4e8');
  const kmh = Math.round(p.speed / MAX_SPEED * 168);
  text(ctx, `${kmh}`, 24, 386 - 52 + 52, 1, 'rgba(0,0,0,0)'); // spacer keeps layout honest
  panel(ctx, 270, 396, 196, 74);
  text(ctx, `${kmh}`, 282, 432, 36, p.boostT > 0 ? '#37e0c8' : '#fff');
  text(ctx, 'km/h', 372, 436, 15, '#9fb4e8');
  text(ctx, `🪙 ${p.coins}`, 454, 408, 15, '#ffd23f', 'right');
  // boost meter
  ctx.fillStyle = 'rgba(255,255,255,0.18)'; rr(ctx, 282, 450, 172, 11, 5); ctx.fill();
  ctx.fillStyle = p.boostMeter >= 25 ? '#37e0c8' : '#5b6b8c';
  if (p.boostMeter > 2) { rr(ctx, 282, 450, 172 * p.boostMeter / 100, 11, 5); ctx.fill(); }
  text(ctx, 'BOOST [B]', 282, 408, 10, '#9fb4e8');

  // item slot
  panel(ctx, 476, 396, 150, 74, p.item ? 'rgba(90,60,0,0.88)' : undefined);
  if (p.item) {
    text(ctx, p.item.icon, 500, 424, 34, '#fff', 'center');
    text(ctx, p.item.name, 526, 416, 13, '#ffd23f');
    text(ctx, `×${p.itemCount}  [E] use`, 526, 438, 12, '#ffe9b0');
    if (p.shield) text(ctx, '🫧 shield up', 526, 456, 11, '#bfe9ff');
  } else {
    text(ctx, '?', 500, 424, 34, '#5b6b8c', 'center');
    text(ctx, 'no item', 526, 416, 13, '#9fb4e8');
    text(ctx, 'hit a ? box', 526, 438, 12, '#9fb4e8');
    if (p.shield) text(ctx, '🫧 shield up', 526, 456, 11, '#bfe9ff');
  }
  if (p.drift) {
    panel(ctx, 500, 352, 280, 30, 'rgba(13,16,40,0.85)');
    text(ctx, `DRIFT ${'▮'.repeat(Math.min(6, 1 + p.driftCharge * 3 | 0))} release = boost`, 640, 368, 14, '#ffb703', 'center');
  }

  // decision card / counter warning, bottom right
  if (state.decision) {
    const d = state.decision;
    panel(ctx, 806, 300, 464, 170, 'rgba(43,10,46,0.94)');
    ctx.strokeStyle = '#ff3355'; ctx.lineWidth = 2.5; rr(ctx, 806, 300, 464, 170, 12); ctx.stroke();
    text(ctx, `⚠ VEXA PREDICTS: ${d.prediction}`, 822, 322, 13.5, '#ff8fc0');
    text(ctx, `answer in ${d.t.toFixed(1)}s — silence means HOLD`, 822, 344, 12, '#ffd6e8');
    panel(ctx, 822, 358, 212, 96, 'rgba(20,80,60,0.92)');
    text(ctx, '[1] FEINT', 834, 378, 19, '#8affd1');
    text(ctx, `break the pattern`, 834, 402, 12.5, '#dff3c9');
    text(ctx, `−0.8 s · read → ${Math.max(4, Math.round(state.read - 38))}%`, 834, 424, 13, '#fff');
    panel(ctx, 1046, 358, 208, 96, 'rgba(110,40,10,0.92)');
    text(ctx, '[2] HOLD LINE', 1058, 378, 19, '#ffd23f');
    text(ctx, `take the boost`, 1058, 402, 12.5, '#ffe9b0');
    text(ctx, `+40 boost · counter in 3 s`, 1058, 424, 13, '#fff');
  } else if (state.counter) {
    panel(ctx, 900, 396, 370, 74, 'rgba(110,10,30,0.92)');
    text(ctx, `⚠ VEXA'S COUNTER IN ${state.counter.t.toFixed(1)}s`, 916, 420, 17, '#ffb3d1');
    text(ctx, 'shield, veil, or change your line NOW', 916, 446, 13, '#ffd6e8');
  } else {
    panel(ctx, 1006, 396, 264, 74);
    text(ctx, 'next bend: vary it', 1020, 418, 14, '#dfe6ff');
    text(ctx, `shortcut: ${state.track.shortcut}`, 1020, 442, 12.5, '#9fb4e8');
    text(ctx, 'outside line at the sharp bend', 1020, 460, 11, '#7d90c4');
  }

  if (p.offroad && state.screen === 'race') {
    panel(ctx, 540, 96, 200, 30, 'rgba(110,60,10,0.88)');
    text(ctx, '⚠ OFFROAD — grip gone', W / 2, 112, 14, '#ffd23f', 'center');
  }
  if (state.messageT > 0 && state.message) {
    ctx.font = 'bold 17px Verdana, "DejaVu Sans", sans-serif';
    const tw = ctx.measureText(state.message).width + 36;
    panel(ctx, W / 2 - tw / 2, 52, tw, 36, 'rgba(13,16,40,0.88)');
    text(ctx, state.message, W / 2, 71, 17, '#ffe9b0', 'center');
  }
  if (state.screen === 'count') {
    panel(ctx, 240, 118, 800, 186, 'rgba(13,16,40,0.55)');
    const n = Math.ceil(state.countT);
    text(ctx, state.countT > 0.4 ? String(Math.min(3, n)) : 'GO!', W / 2, 190, 110, '#ffd23f', 'center');
    text(ctx, `${state.track.name} — ${state.track.laps} laps · ${state.track.blurb}`, W / 2, 258, 17, '#fff', 'center');
    text(ctx, 'Vexa starts ahead of you. She has already read your first corner.', W / 2, 284, 15, '#ff8fc0', 'center');
  }
  if (state.screen === 'pause') {
    ctx.fillStyle = 'rgba(8,10,28,0.66)'; ctx.fillRect(0, 0, W, H);
    text(ctx, 'PAUSED', W / 2, 200, 54, '#ffd23f', 'center');
    text(ctx, 'P resume · R restart · M menu', W / 2, 248, 18, '#dfe6ff', 'center');
  }
}

export function drawMenu(ctx, state) {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#1b1f4b'); g.addColorStop(0.55, '#5e2b97'); g.addColorStop(1, '#e53888');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  // confetti dots + checkered floor strip
  for (let i = 0; i < 90; i++) {
    ctx.fillStyle = `hsla(${(i * 47) % 360},90%,72%,0.5)`;
    ctx.beginPath(); ctx.arc((i * 149) % W, (i * 83) % 300, 3 + (i % 3), 0, 7); ctx.fill();
  }
  for (let x = 0; x < W / 32; x++) {
    ctx.fillStyle = x % 2 ? '#14161f' : '#f4f1de';
    ctx.fillRect(x * 32, H - 14, 32, 14);
  }
  text(ctx, '★ RIVALREAD GP ★', W / 2, 44, 54, '#ffd23f', 'center');
  text(ctx, 'the kart racer whose rival reads you — then punishes the pattern', W / 2, 82, 18, '#ffe9f4', 'center');
  text(ctx, STRIP.toUpperCase(), W / 2, 108, 15, '#bfe9ff', 'center');

  // track cards, 12
  text(ctx, 'CHOOSE YOUR TRACK  (← → or click)', 36, 138, 14, '#ffd6e8');
  TRACKS.forEach((tr, i) => {
    const x = 36 + (i % 6) * 204, y = 152 + Math.floor(i / 6) * 76;
    const sel = tr.id === state.track.id;
    panel(ctx, x, y, 192, 66, sel ? 'rgba(255,210,63,0.94)' : 'rgba(13,16,40,0.78)');
    ctx.fillStyle = tr.accent; rr(ctx, x + 8, y + 8, 176, 16, 6); ctx.fill();
    text(ctx, tr.name, x + 96, y + 17, 13.5, '#14161f', 'center');
    text(ctx, `${tr.turns} turns · ${tr.lengthKm} km · 3 laps`, x + 96, y + 38, 11.5, sel ? '#3a2a00' : '#dfe6ff', 'center');
    text(ctx, `shortcut: ${tr.shortcut}`, x + 96, y + 54, 10.5, sel ? '#5e4a00' : '#9fb4e8', 'center');
  });

  // racers row (24) + items row (18) + cups
  text(ctx, '24 RACERS', 36, 322, 13, '#ffd6e8');
  RACERS.forEach((r, i) => {
    const x = 52 + i * 33;
    ctx.fillStyle = r.colour; ctx.beginPath(); ctx.arc(x, 348, 14, 0, 7); ctx.fill();
    ctx.strokeStyle = r.id === 1 ? '#ff3355' : 'rgba(255,255,255,0.6)'; ctx.lineWidth = r.id === 1 ? 3 : 1.5; ctx.stroke();
    text(ctx, r.name.split(' ').map((s) => s[0]).join('').slice(0, 2), x, 349, 10, '#14161f', 'center');
  });
  text(ctx, 'Vexa Mirror (pink ring) races every cup — she learns drift · line · item-holding · boost · braking · peels.', 250, 378, 13, '#ffe9f4');
  text(ctx, '18 ITEMS:', 300, 398, 13, '#ffd6e8');
  ITEMS.forEach((it, i) => text(ctx, it.icon, 392 + i * 30, 398, 18, '#fff', 'center'));
  text(ctx, `9 CUPS: ${CUPS.map((c) => c.trophy).join(' ')}`, 930, 378, 14, '#bfe9ff');

  // hero karts flanking the start button, clear of the catalogue rows
  drawKart(ctx, 140, 476, 150, RACERS[0], { t: state.time, lean: -0.4, flame: 0.6 });
  drawKart(ctx, 1140, 476, 150, RACERS[1], { t: state.time, lean: 0.4, flame: 0.6 });
  const b = START_BTN;
  const bg = ctx.createLinearGradient(b.x, b.y, b.x, b.y + b.h);
  bg.addColorStop(0, '#ffe66d'); bg.addColorStop(1, '#ff9d2e');
  ctx.fillStyle = bg; rr(ctx, b.x, b.y, b.w, b.h, 14); ctx.fill();
  ctx.strokeStyle = '#14161f'; ctx.lineWidth = 3; rr(ctx, b.x, b.y, b.w, b.h, 14); ctx.stroke();
  text(ctx, `▶ RACE ${state.track.name.toUpperCase()}`, b.x + b.w / 2, b.y + b.h / 2 + 1, 19, '#14161f', 'center');
  text(ctx, 'ENTER start · arrows/WASD drive · SHIFT drift · E item · B boost · 1/2 answer Vexa', W / 2, 460, 12.5, '#ffe9f4', 'center');
}

export function drawFinish(ctx, state) {
  drawRace(ctx, { ...state, screen: 'race' });
  ctx.fillStyle = 'rgba(8,10,28,0.55)'; ctx.fillRect(0, 0, W, H);
  const results = state.results || [];
  const youIdx = results.findIndex((r) => r.you);
  panel(ctx, 300, 36, 680, 408, 'rgba(13,16,40,0.94)');
  text(ctx, youIdx === 0 ? '🏆 YOU WIN — UNREADABLE!' : `🏁 FINISHED ${ordinal(youIdx + 1)}`, W / 2, 74, 38, '#ffd23f', 'center');
  text(ctx, `${state.track.name} · your time ${fmtTime(state.player.finished)} · best lap ${fmtTime(state.bestLap)} · 🪙 ${state.player.coins}`, W / 2, 106, 15, '#dfe6ff', 'center');
  results.slice(0, 8).forEach((r, i) => {
    const y = 138 + i * 30;
    if (r.you) { ctx.fillStyle = 'rgba(255,210,63,0.22)'; rr(ctx, 336, y - 13, 608, 26, 8); ctx.fill(); }
    ctx.fillStyle = ['#ffd23f', '#e8ecff', '#f4a261'][i] || '#9fb4e8';
    text(ctx, `${i + 1}`, 360, y, 19, ctx.fillStyle, 'center');
    drawKart(ctx, 404, y + 12, 44, r.racer, { t: state.time });
    text(ctx, r.racer.name + (r.you ? ' (you)' : ''), 436, y, 16, r.you ? '#ffd23f' : '#e8ecff');
    text(ctx, fmtTime(r.t), 930, y, 16, '#bfe9ff', 'right');
  });
  const verdict = youIdx === 0
    ? 'Vexa: “Impossible. You changed every lap. …Teach me.”'
    : state.feints >= 2
      ? `Vexa: “${state.feints} feints. You are learning to lie with a kart.”`
      : `Vexa: “Read peaked at ${Math.round(state.readPeak)}%. Your ${state.topHabit} habit cost you the cup.”`;
  text(ctx, verdict, W / 2, 392, 15, '#ff8fc0', 'center', 'italic');
  text(ctx, `decisions faced ${state.decisionCount} · feints ${state.feints} · read peak ${Math.round(state.readPeak)}% — ENTER race again · M menu · ←/→ change track`, W / 2, 420, 13.5, '#9fb4e8', 'center');
}
