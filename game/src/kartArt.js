// kartArt.js — all procedural vector art: karts seen from the chase camera,
// roadside props per biome, item boxes, boost pads and peels. No image files.

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function shade(hex, f) {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.min(255, ((n >> 16) & 255) * f) | 0;
  const g = Math.min(255, ((n >> 8) & 255) * f) | 0;
  const b = Math.min(255, (n & 255) * f) | 0;
  return `rgb(${r},${g},${b})`;
}

// Draw a kart from behind-above. (x, y) is the ground contact centre, w the
// kart width in pixels. opts: lean -1..1, flame 0..1, shield, spin angle,
// name label, brake lights, drift smoke handled by the caller.
export function drawKart(ctx, x, y, w, racer, opts = {}) {
  const h = w * 0.78;
  const lean = (opts.lean || 0) * w * 0.06;
  ctx.save();
  ctx.translate(x, y);
  if (opts.spin) ctx.rotate(opts.spin);
  // ground shadow
  ctx.fillStyle = 'rgba(10,10,30,0.35)';
  ctx.beginPath(); ctx.ellipse(0, -h * 0.02, w * 0.52, h * 0.10, 0, 0, 7); ctx.fill();
  // exhaust flames
  if (opts.flame > 0.05) {
    for (const s of [-1, 1]) {
      const fx = s * w * 0.20 + lean * 0.4;
      const len = h * (0.35 + opts.flame * 0.75);
      const grad = ctx.createLinearGradient(0, -h * 0.16, 0, -h * 0.16 + len);
      grad.addColorStop(0, 'rgba(255,240,180,0.95)');
      grad.addColorStop(0.4, 'rgba(255,150,40,0.9)');
      grad.addColorStop(1, 'rgba(230,50,80,0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(fx - w * 0.07, -h * 0.18);
      ctx.lineTo(fx + w * 0.07, -h * 0.18);
      ctx.lineTo(fx + (Math.sin(opts.t * 40 + s) * w * 0.03), -h * 0.18 + len);
      ctx.closePath(); ctx.fill();
    }
  }
  // rear wheels (big) and front wheels
  for (const [sx, sy, ww, hh] of [[-0.44, -0.30, 0.20, 0.34], [0.44, -0.30, 0.20, 0.34],
                                  [-0.40, -0.62, 0.15, 0.24], [0.40, -0.62, 0.15, 0.24]]) {
    ctx.fillStyle = '#191b26';
    rr(ctx, sx * w - ww * w / 2 + lean * 0.3, sy * h, ww * w, hh * h, w * 0.05); ctx.fill();
    ctx.fillStyle = '#3d4257';
    rr(ctx, sx * w - ww * w / 4 + lean * 0.3, sy * h + hh * h * 0.22, ww * w / 2, hh * h * 0.5, w * 0.03); ctx.fill();
    ctx.fillStyle = racer.colour;
    ctx.beginPath(); ctx.arc(sx * w + lean * 0.3, sy * h + hh * h * 0.47, w * 0.028, 0, 7); ctx.fill();
  }
  // chassis body, painterly two-tone
  const body = ctx.createLinearGradient(0, -h, 0, 0);
  body.addColorStop(0, shade(racer.colour, 1.25));
  body.addColorStop(0.55, racer.colour);
  body.addColorStop(1, shade(racer.colour, 0.62));
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.moveTo(-w * 0.40 + lean, -h * 0.18);
  ctx.quadraticCurveTo(-w * 0.46 + lean, -h * 0.52, -w * 0.30 + lean, -h * 0.66);
  ctx.lineTo(-w * 0.16 + lean, -h * 0.86);
  ctx.lineTo(w * 0.16 + lean, -h * 0.86);
  ctx.lineTo(w * 0.30 + lean, -h * 0.66);
  ctx.quadraticCurveTo(w * 0.46 + lean, -h * 0.52, w * 0.40 + lean, -h * 0.18);
  ctx.quadraticCurveTo(0, -h * 0.06, -w * 0.40 + lean, -h * 0.18);
  ctx.fill();
  // nose stripe + number roundel
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.beginPath();
  ctx.moveTo(-w * 0.07 + lean, -h * 0.86); ctx.lineTo(w * 0.07 + lean, -h * 0.86);
  ctx.lineTo(w * 0.11 + lean, -h * 0.30); ctx.lineTo(-w * 0.11 + lean, -h * 0.30);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = racer.dark;
  ctx.beginPath(); ctx.arc(lean, -h * 0.42, w * 0.105, 0, 7); ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.font = `bold ${Math.max(7, w * 0.13)}px Verdana, "DejaVu Sans", sans-serif`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  if (w > 34) ctx.fillText(String((racer.id % 24) + 1), lean, -h * 0.415);
  // seat + driver torso
  ctx.fillStyle = racer.dark;
  rr(ctx, -w * 0.20 + lean, -h * 0.78, w * 0.40, h * 0.34, w * 0.08); ctx.fill();
  ctx.fillStyle = shade(racer.colour, 0.8);
  rr(ctx, -w * 0.155 + lean, -h * 0.92, w * 0.31, h * 0.30, w * 0.09); ctx.fill();
  // arms to the wheel
  ctx.strokeStyle = shade(racer.colour, 0.75);
  ctx.lineWidth = Math.max(2, w * 0.075); ctx.lineCap = 'round';
  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(s * w * 0.14 + lean, -h * 0.84);
    ctx.quadraticCurveTo(s * w * 0.30 + lean, -h * 0.80, s * w * 0.17 + lean * 1.4, -h * 0.68);
    ctx.stroke();
  }
  // steering wheel
  ctx.strokeStyle = '#14161f'; ctx.lineWidth = Math.max(2, w * 0.045);
  ctx.beginPath(); ctx.ellipse(lean * 1.4, -h * 0.68, w * 0.17, h * 0.075, 0, 0, 7); ctx.stroke();
  // helmet with visor stripe and crest
  const helm = ctx.createRadialGradient(-w * 0.05 + lean, -h * 1.08, w * 0.03, lean, -h * 1.0, w * 0.24);
  helm.addColorStop(0, '#ffffff'); helm.addColorStop(0.35, racer.colour); helm.addColorStop(1, shade(racer.colour, 0.55));
  ctx.fillStyle = helm;
  ctx.beginPath(); ctx.arc(lean, -h * 1.0, w * 0.185, 0, 7); ctx.fill();
  ctx.fillStyle = racer.dark;
  ctx.beginPath(); ctx.arc(lean, -h * 1.0, w * 0.185, Math.PI * 1.12, Math.PI * 1.88); ctx.lineTo(lean, -h * 1.0); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  rr(ctx, -w * 0.035 + lean, -h * 1.20, w * 0.07, h * 0.16, w * 0.03); ctx.fill();
  // rear wing on struts
  ctx.fillStyle = '#14161f';
  ctx.fillRect(-w * 0.30 + lean * 0.5, -h * 0.52, w * 0.05, h * 0.20);
  ctx.fillRect(w * 0.25 + lean * 0.5, -h * 0.52, w * 0.05, h * 0.20);
  ctx.fillStyle = shade(racer.colour, 0.7);
  rr(ctx, -w * 0.47 + lean * 0.5, -h * 0.60, w * 0.94, h * 0.11, w * 0.04); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  if (w > 60) {
    ctx.font = `bold ${w * 0.062}px Verdana, "DejaVu Sans", sans-serif`;
    ctx.fillText(racer.name.split(' ')[0].toUpperCase(), lean * 0.5, -h * 0.54);
  }
  // brake lights + exhausts
  for (const s of [-1, 1]) {
    ctx.fillStyle = opts.brake ? '#ff2233' : '#8c1d2f';
    rr(ctx, s * w * 0.30 - w * 0.055 + lean * 0.4, -h * 0.30, w * 0.11, h * 0.07, 3); ctx.fill();
    ctx.fillStyle = '#565d75';
    ctx.beginPath(); ctx.arc(s * w * 0.20 + lean * 0.4, -h * 0.17, w * 0.045, 0, 7); ctx.fill();
    ctx.fillStyle = '#10121c';
    ctx.beginPath(); ctx.arc(s * w * 0.20 + lean * 0.4, -h * 0.17, w * 0.028, 0, 7); ctx.fill();
  }
  if (opts.shield) {
    ctx.strokeStyle = 'rgba(140,230,255,0.85)'; ctx.lineWidth = Math.max(2, w * 0.02);
    ctx.fillStyle = 'rgba(140,230,255,0.13)';
    ctx.beginPath(); ctx.ellipse(0, -h * 0.55, w * 0.53, h * 0.64, 0, 0, 7); ctx.fill(); ctx.stroke();
  }
  if (opts.star) {
    ctx.fillStyle = 'rgba(255,230,120,0.9)';
    for (let i = 0; i < 5; i++) {
      const a = (opts.t || 0) * 3 + i * 1.257;
      const sx = Math.cos(a) * w * 0.5, sy = -h * 0.55 + Math.sin(a) * h * 0.5;
      ctx.beginPath(); ctx.arc(sx, sy, w * 0.035, 0, 7); ctx.fill();
    }
  }
  ctx.restore();
  if (opts.label && w > 40) {
    ctx.font = `bold ${Math.min(15, Math.max(9, w * 0.11))}px Verdana, "DejaVu Sans", sans-serif`;
    ctx.textAlign = 'center';
    const tw = ctx.measureText(opts.label).width + 12;
    ctx.fillStyle = 'rgba(12,14,34,0.72)';
    rr(ctx, x - tw / 2, y - h * 1.42 - 12, tw, 17, 8); ctx.fill();
    ctx.fillStyle = opts.labelColour || '#fff';
    ctx.fillText(opts.label, x, y - h * 1.42 - 3);
  }
}

export function drawItemBox(ctx, x, y, w, t, taken) {
  if (taken) return;
  const bob = Math.sin(t * 3.2 + x * 0.01) * w * 0.08;
  ctx.save(); ctx.translate(x, y + bob);
  ctx.fillStyle = 'rgba(10,10,30,0.30)';
  ctx.beginPath(); ctx.ellipse(0, w * 0.62 - bob, w * 0.42, w * 0.10, 0, 0, 7); ctx.fill();
  const hues = ['#ff5d8f', '#ffb703', '#37e0c8', '#7b8cff'];
  const c = hues[Math.floor(t * 2.4 + x) % 4 < 0 ? 0 : Math.floor(t * 2.4 + x) % 4];
  const g = ctx.createLinearGradient(-w / 2, -w / 2, w / 2, w / 2);
  g.addColorStop(0, 'rgba(255,255,255,0.95)'); g.addColorStop(0.35, c); g.addColorStop(1, shade(c, 0.55));
  ctx.fillStyle = g;
  rr(ctx, -w / 2, -w / 2, w, w, w * 0.18); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.9)'; ctx.lineWidth = Math.max(1.5, w * 0.05);
  rr(ctx, -w / 2, -w / 2, w, w, w * 0.18); ctx.stroke();
  ctx.fillStyle = '#fff';
  ctx.font = `bold ${w * 0.62}px Verdana, "DejaVu Sans", sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('?', 0, w * 0.03);
  ctx.restore();
}

export function drawPeel(ctx, x, y, w) {
  ctx.save(); ctx.translate(x, y);
  ctx.fillStyle = 'rgba(10,10,30,0.3)';
  ctx.beginPath(); ctx.ellipse(0, 0, w * 0.5, w * 0.14, 0, 0, 7); ctx.fill();
  ctx.fillStyle = '#ffd23f';
  for (const a of [-0.9, -0.3, 0.3, 0.9]) {
    ctx.save(); ctx.rotate(a);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(w * 0.16, -w * 0.55, w * 0.42, -w * 0.62);
    ctx.quadraticCurveTo(w * 0.18, -w * 0.28, w * 0.10, 0);
    ctx.fill(); ctx.restore();
  }
  ctx.fillStyle = '#8a6d1f';
  ctx.fillRect(-w * 0.05, -w * 0.16, w * 0.1, w * 0.16);
  ctx.restore();
}

// Roadside props. (x, y) ground point, h pixel height, accent = track colour.
export function drawProp(ctx, kind, x, y, h, accent, t, flip) {
  if (h < 4) return;
  ctx.save(); ctx.translate(x, y); if (flip) ctx.scale(-1, 1);
  ctx.fillStyle = 'rgba(10,10,30,0.25)';
  ctx.beginPath(); ctx.ellipse(0, 0, h * 0.30, h * 0.05, 0, 0, 7); ctx.fill();
  const u = h / 100;
  switch (kind) {
    case 'pine': {
      ctx.fillStyle = '#5e3a1c'; ctx.fillRect(-3 * u, -22 * u, 6 * u, 22 * u);
      for (let i = 0; i < 3; i++) {
        ctx.fillStyle = ['#14532d', '#1d6b3a', '#2a8a4a'][i];
        const wdt = (46 - i * 11) * u, top = -(38 + i * 26) * u;
        ctx.beginPath(); ctx.moveTo(-wdt / 2, top + 34 * u); ctx.lineTo(0, top); ctx.lineTo(wdt / 2, top + 34 * u); ctx.fill();
      }
      break;
    }
    case 'cactus': {
      ctx.fillStyle = '#2a8a4a';
      rr(ctx, -7 * u, -78 * u, 14 * u, 78 * u, 7 * u); ctx.fill();
      rr(ctx, -26 * u, -58 * u, 10 * u, 30 * u, 5 * u); ctx.fill();
      rr(ctx, 16 * u, -66 * u, 10 * u, 36 * u, 5 * u); ctx.fill();
      ctx.fillStyle = '#ff8fab'; ctx.beginPath(); ctx.arc(0, -80 * u, 6 * u, 0, 7); ctx.fill();
      break;
    }
    case 'lantern': {
      ctx.fillStyle = '#2b2f45'; ctx.fillRect(-2.5 * u, -72 * u, 5 * u, 72 * u);
      ctx.fillStyle = accent;
      ctx.beginPath(); ctx.ellipse(0, -82 * u, 13 * u, 17 * u, 0, 0, 7); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,220,0.9)';
      ctx.beginPath(); ctx.ellipse(0, -82 * u, 6 * u, 9 * u, 0, 0, 7); ctx.fill();
      break;
    }
    case 'crane': case 'tower': case 'gear': {
      ctx.fillStyle = '#39415e';
      ctx.fillRect(-16 * u, -96 * u, 32 * u, 96 * u);
      ctx.fillStyle = accent;
      for (let r = 0; r < 5; r++) for (let c = 0; c < 3; c++)
        if ((r * 3 + c + ((t * 0.7) | 0)) % 3) ctx.fillRect((-12 + c * 9) * u, (-88 + r * 17) * u, 6 * u, 9 * u);
      if (kind === 'crane') { ctx.fillStyle = '#39415e'; ctx.fillRect(-16 * u, -104 * u, 74 * u, 7 * u); ctx.fillRect(52 * u, -104 * u, 3 * u, 34 * u); }
      if (kind === 'gear') {
        ctx.save(); ctx.translate(0, -112 * u); ctx.rotate(t * 0.5);
        ctx.fillStyle = '#c9ced6';
        for (let i = 0; i < 8; i++) { ctx.rotate(Math.PI / 4); ctx.fillRect(-5 * u, -24 * u, 10 * u, 14 * u); }
        ctx.beginPath(); ctx.arc(0, 0, 16 * u, 0, 7); ctx.fill(); ctx.restore();
      }
      break;
    }
    case 'stand': { // grandstand with a crowd of dots
      ctx.fillStyle = '#232946'; ctx.fillRect(-52 * u, -58 * u, 104 * u, 58 * u);
      ctx.fillStyle = accent; ctx.fillRect(-58 * u, -70 * u, 116 * u, 12 * u);
      const cols = ['#ffd23f', '#ff8fab', '#8affd1', '#f4f1de', '#7b8cff'];
      for (let r = 0; r < 4; r++) for (let c = 0; c < 14; c++) {
        ctx.fillStyle = cols[(r * 14 + c) % 5];
        const bounce = Math.sin(t * 6 + c * 1.7 + r) * 1.6 * u;
        ctx.beginPath(); ctx.arc((-46 + c * 7) * u, (-48 + r * 12) * u + bounce, 2.6 * u, 0, 7); ctx.fill();
      }
      break;
    }
    case 'stall': case 'crate': case 'barrel': {
      ctx.fillStyle = '#7f4f24'; ctx.fillRect(-30 * u, -34 * u, 60 * u, 34 * u);
      ctx.fillStyle = accent;
      ctx.beginPath(); ctx.moveTo(-38 * u, -34 * u); ctx.lineTo(0, -62 * u); ctx.lineTo(38 * u, -34 * u); ctx.fill();
      ctx.fillStyle = '#ffd23f';
      for (let i = 0; i < 5; i++) { ctx.beginPath(); ctx.arc((-22 + i * 11) * u, -26 * u, 5 * u, 0, 7); ctx.fill(); }
      break;
    }
    case 'sign': {
      ctx.fillStyle = '#2b2f45'; ctx.fillRect(-2.5 * u, -52 * u, 5 * u, 52 * u);
      ctx.fillStyle = accent; rr(ctx, -26 * u, -84 * u, 52 * u, 34 * u, 6 * u); ctx.fill();
      ctx.fillStyle = '#14161f';
      ctx.beginPath(); ctx.moveTo(-12 * u, -67 * u); ctx.lineTo(10 * u, -67 * u); ctx.lineTo(2 * u, -76 * u);
      ctx.lineTo(18 * u, -67 * u); ctx.lineTo(2 * u, -58 * u); ctx.lineTo(10 * u, -67 * u); ctx.fill();
      break;
    }
    case 'mirror': {
      ctx.fillStyle = '#5e2b97'; ctx.fillRect(-3 * u, -46 * u, 6 * u, 46 * u);
      const g = ctx.createLinearGradient(-24 * u, -100 * u, 24 * u, -46 * u);
      g.addColorStop(0, '#ffffff'); g.addColorStop(0.5, '#b8c6ff'); g.addColorStop(1, '#e53888');
      ctx.fillStyle = g; rr(ctx, -24 * u, -100 * u, 48 * u, 56 * u, 8 * u); ctx.fill();
      ctx.strokeStyle = '#ffd23f'; ctx.lineWidth = 3 * u; rr(ctx, -24 * u, -100 * u, 48 * u, 56 * u, 8 * u); ctx.stroke();
      break;
    }
    case 'gate': { // shortcut gate
      ctx.fillStyle = '#ffd23f';
      ctx.fillRect(-34 * u, -92 * u, 9 * u, 92 * u); ctx.fillRect(25 * u, -92 * u, 9 * u, 92 * u);
      ctx.fillRect(-38 * u, -104 * u, 76 * u, 14 * u);
      ctx.fillStyle = '#14161f'; ctx.font = `bold ${13 * u}px Verdana, "DejaVu Sans", sans-serif`; ctx.textAlign = 'center';
      ctx.fillText('SHORTCUT', 0, -93 * u);
      break;
    }
    case 'banner': { // overhead banner spanning the road (drawn wide by caller scale)
      ctx.fillStyle = 'rgba(20,22,45,0.92)';
      rr(ctx, -150 * u, -118 * u, 300 * u, 30 * u, 8 * u); ctx.fill();
      ctx.fillStyle = accent; ctx.font = `bold ${17 * u}px Verdana, "DejaVu Sans", sans-serif`; ctx.textAlign = 'center';
      ctx.fillText('★ RIVALREAD GP ★', 0, -97 * u);
      break;
    }
    case 'snowman': {
      ctx.fillStyle = '#f4fbff';
      ctx.beginPath(); ctx.arc(0, -18 * u, 20 * u, 0, 7); ctx.fill();
      ctx.beginPath(); ctx.arc(0, -52 * u, 13 * u, 0, 7); ctx.fill();
      ctx.fillStyle = '#ff8500'; ctx.beginPath(); ctx.moveTo(0, -52 * u); ctx.lineTo(16 * u, -49 * u); ctx.lineTo(0, -46 * u); ctx.fill();
      ctx.fillStyle = '#e53888'; ctx.fillRect(-12 * u, -42 * u, 24 * u, 6 * u);
      break;
    }
    case 'coral': case 'shell': case 'vent': case 'vine': case 'beacon': case 'neon': case 'mast': case 'log': case 'mesa': case 'rock': default: {
      ctx.fillStyle = accent;
      ctx.beginPath();
      ctx.moveTo(-34 * u, 0); ctx.lineTo(-18 * u, -52 * u); ctx.lineTo(4 * u, -78 * u);
      ctx.lineTo(26 * u, -40 * u); ctx.lineTo(36 * u, 0); ctx.closePath(); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.35)';
      ctx.beginPath(); ctx.moveTo(4 * u, -78 * u); ctx.lineTo(26 * u, -40 * u); ctx.lineTo(12 * u, -34 * u); ctx.fill();
      break;
    }
  }
  ctx.restore();
}
