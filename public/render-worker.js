// Frame renderer for AI-written canvas acts.
// Runs in a Web Worker with OffscreenCanvas. One message in -> one frame bitmap out.
// Drawing runtime adapted from doorlessai/explainer-video (MIT), see /explainer/LICENSE.

import {
  TAU,
  clamp,
  lerp,
  smoothstep as ease,
  createRng,
  noise2D,
  spring,
} from '/explainer/motion.js';

const PI = Math.PI;
// Frame format: vertical 9:16 (1080 x 1920 stage, 720 x 1280 video) or horizontal 16:9
// (1920 x 1080 stage, 1280 x 720 video). Unit space stays 1.6 stage pixels per unit.
const SCALE = 1.6;
let STAGE_W = 1080;
let STAGE_H = 1920;
let UNIT_W = 675;
let UNIT_H = 1200;
let CAP_W = 720;
let CAP_H = 1280;
let LANDSCAPE = false;

const SAFE = { left: 0, top: 0, right: 0, bottom: 0, x: 0, y: 0, w: 0, h: 0 };

let stageCanvas = null;
let ctx = null;
let capCanvas = null;
let capCtx = null;

function configure(aspect) {
  LANDSCAPE = aspect === '16:9';
  STAGE_W = LANDSCAPE ? 1920 : 1080;
  STAGE_H = LANDSCAPE ? 1080 : 1920;
  UNIT_W = STAGE_W / SCALE; // 675 portrait, 1200 landscape
  UNIT_H = STAGE_H / SCALE; // 1200 portrait, 675 landscape
  CAP_W = LANDSCAPE ? 1280 : 720;
  CAP_H = LANDSCAPE ? 720 : 1280;
  const side = LANDSCAPE ? 96 : 72;
  const top = LANDSCAPE ? 72 : 140;
  const bottom = LANDSCAPE ? 150 : 220;
  SAFE.left = side / SCALE;
  SAFE.top = top / SCALE;
  SAFE.right = (STAGE_W - side) / SCALE;
  SAFE.bottom = (STAGE_H - bottom) / SCALE;
  SAFE.x = SAFE.left;
  SAFE.y = SAFE.top;
  SAFE.w = SAFE.right - SAFE.left;
  SAFE.h = SAFE.bottom - SAFE.top;
  stageCanvas = new OffscreenCanvas(STAGE_W, STAGE_H);
  ctx = stageCanvas.getContext('2d', { alpha: false });
  capCanvas = new OffscreenCanvas(CAP_W, CAP_H);
  capCtx = capCanvas.getContext('2d', { alpha: false });
}

configure('9:16');

let acts = [];
let cues = [];
let overlays = [];
let PAL = { colors: ['#A5AF9D', '#5C6D45', '#F4AC9C', '#D76343', '#DACD7E'], ink: '#38282B', paper: '#FFF5D8', bg: '#A5AF9D' };
let stock = null;
let stockTexture = null;
let TEXTURE = 'paper';
let forcedAct = null;

function makeStock(texture) {
  const n = 1024;
  const rng = createRng(912);
  const paper = texture === 'paper';
  function layer(size, sample) {
    const sheet = new OffscreenCanvas(size, size);
    const g = sheet.getContext('2d');
    const img = g.createImageData(size, size);
    for (let y = 0, i = 0; y < size; y++) {
      for (let x = 0; x < size; x++, i += 4) {
        const v = sample(x, y);
        const light = v > 0;
        img.data[i] = light ? 255 : paper ? 58 : 0;
        img.data[i + 1] = light ? (paper ? 251 : 255) : paper ? 45 : 0;
        img.data[i + 2] = light ? (paper ? 217 : 255) : paper ? 51 : 0;
        img.data[i + 3] = Math.min(255, Math.abs(v));
      }
    }
    g.putImageData(img, 0, 0);
    return sheet;
  }
  const pools =
    texture === 'clean'
      ? null
      : layer(480, (x, y) => {
          const a = noise2D(x / 26, y / 21, 7);
          const b = noise2D(x / 8, y / 9, 61);
          const stain = noise2D((x + a * 9 + b * 2) / 47, (y + b * 4) / 41, 2);
          return 23 * stain + 12 * a + 7 * b + 6 * noise2D(x / 3, y / 3, 88) - 9 * Math.exp(-Math.abs(stain - 0.3) * 24);
        });
  const grain = layer(n, () => 12 * (rng() + rng() - 1));
  const g = grain.getContext('2d');
  for (let j = 0; j < 2600; j++) {
    g.fillStyle = paper ? (rng() < 0.5 ? '#FFFBE013' : '#4D282510') : rng() < 0.5 ? '#FFFFFF0D' : '#0000000A';
    g.beginPath();
    g.ellipse(rng() * n, rng() * n, 0.4 + 2 * rng(), 0.22 + 0.33 * rng(), rng() * PI, 0, TAU);
    g.fill();
  }
  return {
    pools,
    grain,
    grainAlpha: paper ? 0.9 : texture === 'film' ? 0.42 : 0.16,
    poolAlpha: paper ? 0.4 : 0.2,
  };
}

function cubicAt(points, u) {
  const p = points.map((q) => [q[0], q[1]]);
  if (p.length === 2) {
    return { x: lerp(p[0][0], p[1][0], u), y: lerp(p[0][1], p[1][1], u) };
  }
  if (p.length === 3) {
    const m = 1 - u;
    return {
      x: m * m * p[0][0] + 2 * m * u * p[1][0] + u * u * p[2][0],
      y: m * m * p[0][1] + 2 * m * u * p[1][1] + u * u * p[2][1],
    };
  }
  let pts = p;
  while (pts.length > 1) {
    const next = [];
    for (let i = 0; i < pts.length - 1; i++) {
      next.push([lerp(pts[i][0], pts[i + 1][0], u), lerp(pts[i][1], pts[i + 1][1], u)]);
    }
    pts = next;
  }
  return { x: pts[0][0], y: pts[0][1] };
}

function makeHelper(act) {
  const D = act.duration;
  let camApplied = false;
  let t = 0;

  const ensure = () => {
    if (camApplied) return;
    camApplied = true;
    ctx.save();
    const sx = h.shake > 0 ? noise2D(t * 19.3, 1.7, 77) * h.shake : 0;
    const sy = h.shake > 0 ? noise2D(3.1, t * 21.7, 82) * h.shake : 0;
    ctx.translate(STAGE_W / 2 + sx, STAGE_H / 2 + sy);
    ctx.scale(h.zoom, h.zoom);
    if (h.rotate) ctx.rotate(h.rotate);
    ctx.translate(-STAGE_W / 2 - h.panX * SCALE, -STAGE_H / 2 - h.panY * SCALE);
    ctx.scale(SCALE, SCALE);
  };

  const paint = (p, f, l, w) => {
    if (f) {
      ctx.fillStyle = f;
      ctx.fill(p);
    }
    if (l) {
      ctx.strokeStyle = l;
      ctx.lineWidth = (w ?? 1.5) * 0.91;
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';
      ctx.stroke(p);
    }
  };

  const h = {
    W: UNIT_W,
    H: UNIT_H,
    S: SCALE,
    C: { x: UNIT_W / 2, y: UNIT_H / 2 },
    safe: SAFE,
    D,
    palette: PAL,
    colors: PAL.colors,
    ink: PAL.ink,
    paper: PAL.paper,
    zoom: 1,
    panX: 0,
    panY: 0,
    rotate: 0,
    shake: 0,
    t: 0,
    // math / motion
    PI,
    TAU,
    sin: Math.sin,
    cos: Math.cos,
    abs: Math.abs,
    min: Math.min,
    max: Math.max,
    floor: Math.floor,
    round: Math.round,
    lerp,
    clamp,
    ease,
    spring,
    noise2D,
    createRng,
    arc: (points, u) => cubicAt(points, clamp(u, 0, 1)),
    blink: (time, when) => 1 - 0.95 * ease(0.11, 0.015, Math.abs(time - when)),

    _begin(time) {
      t = time;
      h.t = time;
      camApplied = false;
      h.zoom = 1;
      h.panX = 0;
      h.panY = 0;
      h.rotate = 0;
      h.shake = 0;
    },
    _end() {
      if (camApplied) ctx.restore();
      camApplied = false;
    },

    // full-canvas fills (pixel space, stay put when the camera moves)
    fill(color) {
      if (!camApplied) {
        ctx.fillStyle = color;
        ctx.fillRect(0, 0, STAGE_W, STAGE_H);
      } else {
        ctx.fillStyle = color;
        ctx.fillRect(-2400, -2400, 7000, 7000);
      }
    },
    wash(top, bottom) {
      if (!camApplied) {
        const g = ctx.createLinearGradient(0, 0, 0, STAGE_H);
        g.addColorStop(0, top);
        g.addColorStop(1, bottom);
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, STAGE_W, STAGE_H);
      } else {
        const g = ctx.createLinearGradient(0, -200, 0, UNIT_H + 200);
        g.addColorStop(0, top);
        g.addColorStop(1, bottom);
        ctx.fillStyle = g;
        ctx.fillRect(-2400, -2400, 7000, 7000);
      }
    },
    pools(alpha = 0.5) {
      ensure();
      if (!stock || !stock.pools) return;
      ctx.save();
      ctx.globalAlpha *= clamp(alpha, 0, 1);
      ctx.drawImage(stock.pools, 0, 0, 1000, 1000);
      ctx.restore();
    },
    sky(top, bottom, density = 0.55) {
      h.wash(top, bottom);
      h.pools(density);
    },

    // drawing in unit space (675 x 1200)
    at(x, y, s, r, draw, sy = s) {
      ensure();
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(r);
      ctx.scale(s, sy);
      draw();
      ctx.restore();
    },
    fade(a, draw) {
      ensure();
      ctx.save();
      ctx.globalAlpha *= clamp(a, 0, 1);
      draw();
      ctx.restore();
    },
    paint(p, f, l, w) {
      ensure();
      paint(p, f, l, w);
    },
    path(d, f, l, w) {
      ensure();
      paint(new Path2D(d), f, l === undefined ? h.ink : l, w);
    },
    poly(points, f, l, w) {
      ensure();
      const p = new Path2D();
      points.forEach((pt, i) => {
        if (i === 0) p.moveTo(pt[0], pt[1]);
        else p.lineTo(pt[0], pt[1]);
      });
      p.closePath();
      paint(p, f, l === undefined ? h.ink : l, w);
    },
    line(d, l = PAL.ink, w = 1.5) {
      ensure();
      paint(typeof d === 'string' ? new Path2D(d) : d, null, l, w);
    },
    oval(x, y, a, b, f, l = null, w = 1.5, r = 0) {
      ensure();
      const p = new Path2D();
      p.ellipse(x, y, Math.max(0.01, a), Math.max(0.01, b), r, 0, TAU);
      paint(p, f, l, w);
    },
    circle(x, y, r, f, l = null, w = 1.5) {
      h.oval(x, y, r, r, f, l, w);
    },
    rect(x, y, w, h, f, rx = 0) {
      ensure();
      if (rx > 0) {
        const p = new Path2D();
        p.roundRect(x, y, w, h, rx);
        paint(p, f, null, 0);
      } else {
        ctx.fillStyle = f;
        ctx.fillRect(x, y, w, h);
      }
    },
    label(text, x, y, opts = {}) {
      ensure();
      const {
        size = 30,
        weight = 800,
        color = PAL.ink,
        align = 'center',
        outline = null,
        outlineWidth = 7,
        alpha = 1,
        maxWidth = SAFE.w - 20,
      } = opts;
      const str = String(text ?? '');
      if (!str.trim()) return;
      ctx.save();
      ctx.globalAlpha *= clamp(alpha, 0, 1);
      let fs = size;
      ctx.font = `${weight} ${fs}px "Arial", "Helvetica Neue", sans-serif`;
      ctx.textAlign = align;
      ctx.textBaseline = 'middle';
      const mw = ctx.measureText(str).width;
      if (mw > maxWidth) {
        fs = Math.max(12, (fs * maxWidth) / mw);
        ctx.font = `${weight} ${fs}px "Arial", "Helvetica Neue", sans-serif`;
      }
      if (outline) {
        ctx.strokeStyle = outline;
        ctx.lineWidth = outlineWidth;
        ctx.lineJoin = 'round';
        ctx.strokeText(str, x, y);
      }
      ctx.fillStyle = color;
      ctx.fillText(str, x, y);
      ctx.restore();
    },

    // reusable storybook shapes
    cloud(x, y, s, col = '#FFFBE8') {
      h.at(x, y, s, 0, () => {
        h.path(
          'M-122 5Q-121-2-89-2Q-85-19-58-16C-60-41-27-54-10-42C9-80 66-59 63-24Q96-29 94-9Q119-8 125 3Q91 10-122 5',
          col,
          null,
        );
        h.line('M-98 8L-14 9M45 8L89 8', col, 1.2);
      });
    },
    breeze(x, y, s) {
      h.at(x, y, s, 0, () => {
        h.line('M-127 26 C-61 37 67 21 53-12C41-35 14-9 40 6Q68 21 144 2M-97 37Q-30 39 5 31', '#FFF8DEBA', 1.6);
      });
    },
  };

  return h;
}

function findAct(t) {
  if (forcedAct) return forcedAct;
  for (let i = 0; i < acts.length; i++) {
    if (t < acts[i].end) return acts[i];
  }
  return acts[acts.length - 1];
}

function drawAct(act, local) {
  const h = act.helper;
  const c = ctx;
  c.save();
  c.globalAlpha = 1;
  c.globalCompositeOperation = 'source-over';
  c.setTransform(1, 0, 0, 1, 0, 0);
  h.fill(act.bg || PAL.bg);
  h.pools(TEXTURE === 'paper' ? 0.35 : 0.22);
  h._begin(local);
  try {
    act.draw(local, h);
  } finally {
    h._end();
    c.restore();
  }
  // soft cut between acts
  const edge = 0.28;
  if (local < edge || act.duration - local < edge) {
    const k = clamp(Math.min(local / edge, (act.duration - local) / edge), 0, 1);
    c.save();
    c.globalAlpha = 1 - k;
    c.fillStyle = act.bg || PAL.bg;
    c.fillRect(0, 0, STAGE_W, STAGE_H);
    c.restore();
  }
}

function wrapText(text, maxWidth, size) {
  ctx.save();
  ctx.font = `700 ${size}px "Arial", "Helvetica Neue", sans-serif`;
  const words = String(text).split(/\s+/).filter(Boolean);
  const lines = [];
  let line = '';
  for (const w of words) {
    const test = line ? `${line} ${w}` : w;
    if (ctx.measureText(test).width > maxWidth && line) {
      lines.push(line);
      line = w;
    } else {
      line = test;
    }
  }
  if (line) lines.push(line);
  ctx.restore();
  return lines;
}

function drawCaptions(t) {
  const cue = cues.find((c) => t >= c.start && t < c.end);
  if (!cue || !cue.text) return;
  const alpha = clamp(Math.min((t - cue.start) / 0.22, (cue.end - t) / 0.22), 0, 1);
  if (alpha <= 0) return;
  const maxW = STAGE_W - 140;
  let size = 46;
  let lines = wrapText(cue.text, maxW, size);
  while (lines.length > 3 && size > 32) {
    size -= 4;
    lines = wrapText(cue.text, maxW, size);
  }
  if (lines.length > 3) {
    lines = lines.slice(0, 3);
    lines[2] = `${lines[2].slice(0, -1)}…`;
  }
  const lineH = size * 1.28;
  // Portrait: the captions sit at about two thirds of the frame, so the full-screen player's
  // dark bottom fade and its cards never cover them. Landscape keeps them near the bottom.
  const bottom = LANDSCAPE ? STAGE_H - Math.round(STAGE_H * 0.13) : Math.round(STAGE_H * 0.665);
  const startY = bottom - (lines.length - 1) * lineH;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.font = `700 ${size}px "Arial", "Helvetica Neue", sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  lines.forEach((line, i) => {
    const y = startY + i * lineH;
    ctx.strokeStyle = 'rgba(34, 24, 22, 0.92)';
    ctx.lineWidth = 12;
    ctx.strokeText(line, STAGE_W / 2, y);
    ctx.fillStyle = '#FFF7E4';
    ctx.fillText(line, STAGE_W / 2, y);
  });
  ctx.restore();
}

// Text added with the editor's Text tool: big bold words near the top of the frame.
function drawOverlays(t) {
  if (!overlays.length) return;
  for (const o of overlays) {
    if (!o || !o.text || t < o.start || t >= o.end) continue;
    const alpha = clamp(Math.min((t - o.start) / 0.2, (o.end - t) / 0.2), 0, 1);
    if (alpha <= 0) continue;
    const maxW = STAGE_W - 150;
    let size = LANDSCAPE ? 76 : 92;
    let lines = wrapText(o.text, maxW, size);
    while (lines.length > 3 && size > 48) {
      size -= 6;
      lines = wrapText(o.text, maxW, size);
    }
    if (lines.length > 3) {
      lines = lines.slice(0, 3);
      lines[2] = `${lines[2].slice(0, -1)}…`;
    }
    const lineH = size * 1.14;
    const top = LANDSCAPE ? 84 : 300;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.font = `800 ${size}px "Arial", "Helvetica Neue", sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    lines.forEach((line, i) => {
      const y = top + i * lineH;
      ctx.strokeStyle = 'rgba(12, 12, 12, 0.92)';
      ctx.lineWidth = LANDSCAPE ? 13 : 16;
      ctx.strokeText(line, STAGE_W / 2, y);
      ctx.fillStyle = '#FFF7E4';
      ctx.fillText(line, STAGE_W / 2, y);
    });
    // Small lime bar under the text, like a title card.
    const barW = Math.min(260, STAGE_W * 0.24);
    const barY = top + lines.length * lineH - lineH * 0.35;
    ctx.fillStyle = '#CCF23E';
    ctx.fillRect(STAGE_W / 2 - barW / 2, barY, barW, LANDSCAPE ? 11 : 14);
    ctx.restore();
  }
}

function renderFrame(t) {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'source-over';
  ctx.fillStyle = PAL.bg || '#111111';
  ctx.fillRect(0, 0, STAGE_W, STAGE_H);

  const act = findAct(t);
  const local = clamp(t - act.start, 0, act.duration);
  drawAct(act, local);

  // film grain or paper grain over everything, fixed in screen space
  ctx.save();
  ctx.globalAlpha = stock.grainAlpha;
  ctx.drawImage(stock.grain, 0, 0, STAGE_W, STAGE_H);
  ctx.restore();

  drawCaptions(t);
  drawOverlays(t);
}

function compileActs(list) {
  const errors = [];
  const compiled = [];
  for (let i = 0; i < list.length; i++) {
    const src = String(list[i].code ?? '');
    let drawFn = null;
    try {
      if (!src.trim()) throw new Error('Empty code');
      drawFn = new Function('t', 'h', `"use strict";\n${src}`);
    } catch (err) {
      errors.push({ act: i, error: `Syntax error: ${err && err.message ? err.message : String(err)}` });
    }
    const act = {
      index: i,
      start: Number(list[i].start) || 0,
      end: Number(list[i].end) || 0,
      duration: Math.max(0.1, Number(list[i].duration) || Number(list[i].end) - Number(list[i].start) || 1),
      bg: list[i].bg || null,
      draw: drawFn,
    };
    act.helper = makeHelper(act);
    compiled.push(act);
  }
  return { compiled, errors };
}

function emptyShare() {
  // How empty the picture is: the larger of
  //  - share of 32px cells that are one flat colour (an empty sky or empty backdrop), and
  //  - share of the frame that is one single colour (the backdrop).
  // Calibrated on finished style frames: about 0.45-0.6. A tiny subject in a corner: about 0.9-1.0.
  const img = ctx.getImageData(0, 0, STAGE_W, STAGE_H).data;
  let flat = 0;
  let cells = 0;
  for (let cy = 0; cy < STAGE_H; cy += 32) {
    for (let cx = 0; cx < STAGE_W; cx += 32) {
      let mn = 255;
      let mx = 0;
      for (let dy = 0; dy < 32; dy += 8) {
        for (let dx = 0; dx < 32; dx += 8) {
          const i = ((cy + dy) * STAGE_W + (cx + dx)) * 4;
          const l = 0.3 * img[i] + 0.59 * img[i + 1] + 0.11 * img[i + 2];
          if (l < mn) mn = l;
          if (l > mx) mx = l;
        }
      }
      if (mx - mn <= 14) flat++;
      cells++;
    }
  }
  const counts = new Map();
  let n = 0;
  for (let y = 0; y < STAGE_H; y += 10) {
    for (let x = 0; x < STAGE_W; x += 10) {
      const i = (y * STAGE_W + x) * 4;
      const key = ((img[i] >> 4) << 8) | ((img[i + 1] >> 4) << 4) | (img[i + 2] >> 4);
      counts.set(key, (counts.get(key) || 0) + 1);
      n++;
    }
  }
  let best = 0;
  for (const v of counts.values()) if (v > best) best = v;
  return Math.max(flat / Math.max(1, cells), best / Math.max(1, n));
}


function sampleStill() {
  const img = ctx.getImageData(0, 0, STAGE_W, STAGE_H).data;
  const cols = 36;
  const rows = 64;
  const out = new Uint8Array(cols * rows * 3);
  for (let r = 0; r < rows; r++) {
    const y = Math.floor(((r + 0.5) * STAGE_H) / rows);
    for (let c = 0; c < cols; c++) {
      const x = Math.floor(((c + 0.5) * STAGE_W) / cols);
      const i = (y * STAGE_W + x) * 4;
      const o = (r * cols + c) * 3;
      out[o] = img[i];
      out[o + 1] = img[i + 1];
      out[o + 2] = img[i + 2];
    }
  }
  return out;
}

function stillDiff(a, b) {
  let changed = 0;
  for (let i = 0; i < a.length; i += 3) {
    const d = Math.max(Math.abs(a[i] - b[i]), Math.abs(a[i + 1] - b[i + 1]), Math.abs(a[i + 2] - b[i + 2]));
    if (d > 18) changed++;
  }
  return changed / (a.length / 3);
}

function drawStill(act, local) {
  forcedAct = act;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalAlpha = 1;
  ctx.fillStyle = act.bg || PAL.bg;
  ctx.fillRect(0, 0, STAGE_W, STAGE_H);
  drawAct(act, clamp(local, 0, act.duration));
  forcedAct = null;
  return sampleStill();
}

function validateActs(list) {
  const errors = [];
  for (const act of list) {
    if (!act.draw) continue;
    const D = act.duration;
    const safe = Math.min(0.5, D * 0.12);
    const samples = [0, safe, D * 0.25, D * 0.5, D * 0.75, Math.max(0, D - safe), Math.max(0, D - 0.03)];
    let failed = null;
    let worst = { share: 0, t: 0 };
    for (const s of samples) {
      forcedAct = act;
      try {
        // draw the act alone (no grain or captions) so flatness measures the artwork itself
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.globalAlpha = 1;
        ctx.fillStyle = act.bg || PAL.bg;
        ctx.fillRect(0, 0, STAGE_W, STAGE_H);
        drawAct(act, clamp(act.start + s - act.start, 0, act.duration));
        // skip the start and the last 10%: boundary fades and intentional outro fades live there
        if (s > 0.05 && s <= D * 0.9) {
          const share = emptyShare();
          if (share > worst.share) worst = { share, t: s };
        }
      } catch (err) {
        failed = `Runtime error at t=${s.toFixed(2)}s: ${err && err.message ? err.message : String(err)}`;
        break;
      }
      forcedAct = null;
    }
    forcedAct = null;
    const softErrors = [];
    if (!failed) {
      try {
        const a = drawStill(act, D * 0.12);
        const b = drawStill(act, D * 0.4);
        const c = drawStill(act, D * 0.8);
        const d1 = stillDiff(a, b);
        const d2 = stillDiff(b, c);
        const moved = Math.max(d1, d2);
        if (moved < 0.035) {
          softErrors.push({
            act: act.index,
            soft: true,
            error: `The picture barely moves: between t=${(D * 0.12).toFixed(1)}s and t=${(D * 0.8).toFixed(1)}s only ${Math.round(moved * 100)}% of the frame changes. Make the scene clearly animate from t=0 to t=h.D: a moving subject with moving parts, moving background layers, particles and colours that change at each caption beat (at least 6 animated things). Keep the same story and style.`,
          });
        }
      } catch (err) {
        failed = `Runtime error while checking motion: ${err && err.message ? err.message : String(err)}`;
      }
    }
    if (!failed && worst.share > (TEXTURE === 'paper' ? 0.72 : 0.78)) {
      softErrors.push({
        act: act.index,
        soft: true,
        error: `The picture at t=${worst.t.toFixed(1)}s is too empty: ${Math.round(worst.share * 100)}% of the frame is flat backdrop or one single colour. Keep the same idea, style and timing, but fill the whole frame with a finished composition in the selected style: background treatment, depth layers or panels, the main subject, and supporting details and accents. No flat area may cover most of the picture.`,
      });
    }
    if (failed) {
      errors.push({ act: act.index, error: failed, soft: false });
    } else {
      errors.push(...softErrors);
    }
  }
  return errors;
}

self.onmessage = async (event) => {
  const msg = event.data;
  if (!msg || typeof msg !== 'object') return;

  if (msg.type === 'reset') {
    try {
      cues = Array.isArray(msg.cues) ? msg.cues : [];
      if (msg.aspect === '16:9' || msg.aspect === '9:16') configure(msg.aspect);
      TEXTURE = msg.texture === 'film' || msg.texture === 'clean' ? msg.texture : 'paper';
      if (msg.palette && Array.isArray(msg.palette.colors) && msg.palette.colors.length) {
        PAL = {
          colors: msg.palette.colors,
          ink: msg.palette.ink || '#2A1F1D',
          paper: msg.palette.paper || '#FFF5D8',
          bg: msg.palette.bg || msg.palette.colors[0],
        };
      }
      if (!stock || stockTexture !== TEXTURE) {
        stock = makeStock(TEXTURE);
        stockTexture = TEXTURE;
      }
      acts = [];
      self.postMessage({ type: 'reset-result', id: msg.id, ok: true });
    } catch (err) {
      self.postMessage({ type: 'reset-result', id: msg.id, ok: false, error: String(err && err.message ? err.message : err) });
    }
    return;
  }

  if (msg.type === 'set-cues') {
    cues = Array.isArray(msg.cues) ? msg.cues : cues;
    self.postMessage({ type: 'set-cues-result', id: msg.id, ok: true });
    return;
  }

  if (msg.type === 'set-overlays') {
    overlays = Array.isArray(msg.overlays) ? msg.overlays : [];
    self.postMessage({ type: 'set-overlays-result', id: msg.id, ok: true });
    return;
  }

  if (msg.type === 'add-act') {
    try {
      const item = msg.act || {};
      const index = Number(item.index) || 0;
      const { compiled, errors } = compileActs([item]);
      const act = compiled[0];
      act.index = index;
      const runtimeErrors = errors.length ? [] : validateActs([act]);
      const allErrors = [...errors.map((e) => ({ ...e, soft: false })), ...runtimeErrors];
      const hard = allErrors.some((e) => !e.soft);
      // replace any earlier version of this act; keep acts ordered by start time
      acts = acts.filter((a) => a.index !== index);
      if (!hard) {
        acts = [...acts, act].sort((a, b) => a.start - b.start);
      }
      self.postMessage({
        type: 'add-act-result',
        id: msg.id,
        ok: allErrors.length === 0,
        softOnly: allErrors.length > 0 && !hard,
        errors: allErrors,
      });
    } catch (err) {
      self.postMessage({
        type: 'add-act-result',
        id: msg.id,
        ok: false,
        errors: [{ act: 0, error: String(err && err.message ? err.message : err) }],
      });
    }
    return;
  }

  if (msg.type === 'frame') {
    try {
      renderFrame(msg.t);
      capCtx.drawImage(stageCanvas, 0, 0, CAP_W, CAP_H);
      const bmp = capCanvas.transferToImageBitmap();
      self.postMessage({ type: 'frame', id: msg.id, index: msg.index, bmp }, [bmp]);
    } catch (err) {
      self.postMessage({ type: 'frame', id: msg.id, index: msg.index, error: String(err && err.message ? err.message : err) });
    }
  }
};
