import type { Palette } from './api';
import type { Aspect } from './aspect';
import type { StyleKind, StyleTexture } from './styleCatalog';

export type StyleSpec = {
  title: string;
  mood: string;
  palette: Palette;
  guide: string;
  texture: StyleTexture;
  kind: StyleKind;
};

// Drawing space of one frame, in units. Same numbers as public/render-worker.js.
// Portrait 9:16 = 675 x 1200 units; landscape 16:9 = 1200 x 675 units.
export function unitBox(aspect: Aspect) {
  const land = aspect === '16:9';
  const stageW = land ? 1920 : 1080;
  const stageH = land ? 1080 : 1920;
  const scale = 1.6;
  const W = stageW / scale;
  const H = stageH / scale;
  const side = land ? 96 : 72;
  const top = land ? 72 : 140;
  const bottom = land ? 150 : 220;
  return {
    W,
    H,
    cx: Math.floor(W / 2),
    cy: Math.floor(H / 2),
    safe: {
      x1: Math.round(side / scale),
      x2: Math.round((stageW - side) / scale),
      y1: Math.round(top / scale),
      y2: Math.round((stageH - bottom) / scale),
    },
  };
}

export function helperDoc(aspect: Aspect = '9:16'): string {
  const { W, H, cx, cy, safe } = unitBox(aspect);
  return `HELPERS (the object h passed to your code):
Space: unit coordinates, ${W} wide (x: 0..${W}, right) and ${H} high (y: 0..${H}, down). Center C = {x:${cx}, y:${cy}}. Safe area x ${safe.x1}..${safe.x2}, y ${safe.y1}..${safe.y2}.
Camera (set these properties BEFORE the first draw call): h.zoom (1 = full frame, >1 pushes in), h.panX, h.panY (camera offset in units; positive panX moves the view to the right), h.rotate (radians), h.shake (pixels, 0 = off).
Colours: h.colors (palette hex strings array, index 0..n), h.ink (dark outline / type colour), h.paper (lightest colour), h.palette.bg (main background colour), h.palette. Fill colours accept 8-digit hex for alpha, e.g. '#2563EB33'.
Background (full canvas, ignores camera; call FIRST):
  h.fill(color) | h.wash(topColor, bottomColor) (vertical gradient) | h.sky(top, bottom, density) (gradient + texture) | h.pools(alpha) (surface stain texture; no-op on clean styles)
Shapes (unit space; f = fill colour or null; l = outline colour; w = outline width, default 1.5):
  h.path(svgPathString, f, l, w)   // l OMITTED = ink outline; l = null = no outline. e.g. h.path('M0 0 L100 40 Q160 90 220 30 Z', '#D76343')
  h.poly([[x,y],[x,y],...], f, l, w)  // closed polygon, same outline default as path
  h.line(svgPathString, color, w)  // open stroked path, e.g. h.line('M0 0 Q40 -30 80 0', h.ink, 3)
  h.oval(cx, cy, rx, ry, f, l, w, rotation)   // l defaults to null (no outline)
  h.circle(cx, cy, r, f, l, w)
  h.rect(x, y, width, height, fillColor, cornerRadius)   // no outline
Groups:
  h.at(x, y, scale, rotation, () => { ...shapes relative to 0,0... }, scaleY)   // move / rotate / scale a group (scaleY optional)
  h.fade(alpha01, () => { ... })   // draw a group with multiplied opacity
Text: h.label(text, x, y, { size: 30, weight: 800, color: h.ink, align: 'center', outline: null, outlineWidth: 7, alpha: 1, maxWidth })  // short phrase; size up to 130 for display words, keep them inside the safe area x ${safe.x1}..${safe.x2}; long text auto-shrinks to maxWidth
Optional shapes: h.cloud(x, y, scale, color), h.breeze(x, y, scale), h.arc(points, u) -> {x, y} (bezier point; points = [[x,y],...] 2 to 4 points), h.blink(t, when) -> eye openness 0..1
Motion / math: Math.*, h.PI, h.TAU, h.sin, h.cos, h.lerp(a, b, u), h.clamp(v, min, max), h.ease(edge0, edge1, x) (smoothstep 0..1), h.spring(dt, { stiffness: 180, damping: 18 }) -> 0..1, h.noise2D(x, y, seed), h.createRng(seed) -> function () => 0..1, h.abs, h.min, h.max, h.floor, h.round
Timing values: t = current time in seconds inside this act (0..h.D), h.D = act duration in seconds.`;
}

export const HELPER_DOC = helperDoc('9:16');

export const EXAMPLE_PAPER = `// example act: 8 seconds, calm layered illustration at dawn
h.zoom = 1 + 0.05 * h.ease(0, 8, t);
h.panX = h.lerp(-10, 14, h.ease(0, h.D, t));
h.wash(h.colors[6] || h.palette.bg, h.colors[7] || h.paper);
h.pools(0.4);
// sun
h.circle(500, 230, 72, h.colors[8] || h.colors[4], h.ink, 1.4);
// far hills (slow layer)
h.path('M-60 760 Q120 620 260 700 Q420 600 560 690 Q660 640 740 700 L740 1280 L-60 1280 Z', h.colors[2], null);
// mid hills
h.path('M-60 900 Q100 780 300 850 Q480 760 740 880 L740 1280 L-60 1280 Z', h.colors[3], null);
// drifting cloud
h.cloud(120 + t * 9, 300, 0.9, h.paper);
// foreground tree swaying
h.at(190, 980, 1.1, 0.035 * h.sin(t * 1.3), () => {
  h.path('M-9 0 L-5 -150 L5 -150 L9 0 Z', h.ink, h.ink, 1.4);
  h.oval(0, -210, 95, 78, h.colors[3], h.ink, 1.6);
  h.oval(-52, -170, 62, 52, h.colors[2], h.ink, 1.4);
  h.oval(56, -168, 58, 50, h.colors[3], h.ink, 1.4);
});
// bird crossing the sky with flapping wings
const bx = h.lerp(-60, 740, t / h.D);
const by = 430 + 25 * h.sin(t * 1.7);
const flap = 16 * h.sin(t * 9);
h.at(bx, by, 1, -0.1, () => {
  h.line('M-24 0 Q-10 ' + -flap + ' 0 0 Q10 ' + -flap + ' 24 0', h.ink, 3);
});`;

export const EXAMPLE_BOLD = `// example act: 8 seconds, bold flat graphic style (shapes, cards and kinetic type)
h.zoom = 1 + 0.04 * h.ease(0, h.D, t);
h.panX = h.lerp(-12, 12, h.ease(0, h.D, t));
h.fill(h.palette.bg);
// backdrop geometry in palette colours
h.circle(520, 250, 230, h.colors[1] + '33', null);
h.rect(-40, 780, 760, 520, h.colors[3] || h.colors[1], 0);
h.poly([[40, 900], [250, 560], [470, 900]], h.colors[1], null);
// diagonal band sliding in
const band = h.ease(0, 1.4, t);
h.at(h.lerp(-200, 420, band), 640, 1, -0.18, () => {
  h.rect(-400, -34, 800, 68, h.colors[2] || h.colors[0], 12);
});
// headline snaps in
const pop = h.ease(0, 0.8, t);
h.fade(pop, () => h.label('IDEA', 337, 300, { size: 150 * (1.15 - 0.15 * pop), weight: 900, color: h.ink }));
// card stack popping one by one
for (let i = 0; i < 4; i++) {
  const u = h.ease(0.6 + i * 0.3, 1.3 + i * 0.3, t);
  h.at(110 + i * 140, 1000, 0.55 + 0.45 * u, 0, () => {
    h.rect(-52, -68, 104, 136, i % 2 ? h.colors[2] || h.colors[0] : h.colors[0], 16);
    h.circle(0, -22, 20, h.ink);
    h.rect(-28, 22, 56, 10, h.ink, 5);
    h.rect(-28, 42, 36, 8, h.ink, 4);
  });
}
// small detail particles drifting
const rng = h.createRng(5);
for (let i = 0; i < 16; i++) {
  const x = rng() * 675;
  const y = (rng() * 1200 + t * (20 + 40 * rng())) % 1200;
  const s = 4 + 6 * rng();
  h.rect(x, y, s, s, i % 2 ? h.colors[0] : h.colors[1], 2);
}`;

export const EXAMPLE_BEATS = `// example act: 8 seconds, dense beat-driven scene that matches the narration timing
// BEAT 1 (0s): big title + paper sun rise in
// BEAT 2 (2.6s): a hand reaches in and turns the leaf over
// BEAT 3 (5.2s): colour flips to red, small particles lift off, camera pushes in
const D = h.D;
h.zoom = 1.02 + 0.06 * h.ease(0.55 * D, D, t);
h.panY = h.lerp(18, -16, h.ease(0, D, t));
h.wash(h.palette.bg, h.paper);
h.pools(0.5);
// back layer: big soft circles that slowly spin all the time
h.at(337, 640, 1, t * 0.05, () => {
  h.circle(0, 0, 300, h.colors[2] + '22', null);
  h.circle(0, 0, 220, h.colors[1] + '22', null);
});
// sun rises behind the hills
const sun = h.ease(0, 2.2, t);
h.circle(500, 520 - 190 * sun, 96 + 12 * h.sin(t * 1.4), h.colors[4] || h.colors[1], h.ink, 2);
// far and mid hills (parallax)
h.path('M-80 860 Q120 720 300 800 Q480 700 760 800 L760 1300 L-80 1300 Z', h.colors[2], h.ink, 2);
h.path('M-80 1010 Q150 880 340 960 Q520 880 760 980 L760 1300 L-80 1300 Z', h.colors[3], h.ink, 2.2);
// flock of birds crossing the sky, wings flapping
for (let i = 0; i < 4; i++) {
  const bx = ((t * 95 + i * 150) % 860) - 90;
  const by = 360 + i * 34 + 18 * h.sin(t * 2 + i);
  const flap = 15 * h.sin(t * 10 + i * 1.3);
  h.line('M' + (bx - 22) + ' ' + by + ' Q' + (bx - 9) + ' ' + (by - flap) + ' ' + bx + ' ' + by + ' Q' + (bx + 9) + ' ' + (by - flap) + ' ' + (bx + 22) + ' ' + by, h.ink, 3);
}
// main subject: leaf shown on a card, flips at beat 2, turns red at beat 3
const show = h.ease(0.1, 1.1, t);
const flip = h.ease(0.33 * D, 0.45 * D, t);
const red = h.ease(0.62 * D, 0.72 * D, t);
const leafColor = red > 0.5 ? h.colors[1] : h.colors[5] || h.colors[2];
h.fade(show, () => {
  h.at(337, 640, 1, -0.06 + 0.12 * flip, () => {
    h.rect(-150, -185, 300, 370, h.paper, 24);
    h.rect(-150, -185, 300, 14, h.ink, 0);
    h.at(0, -10, 1, 0.25 + flip * 2.4, () => {
      h.path('M0 -120 C70 -70 70 60 0 125 C-70 60 -70 -70 0 -120 Z', leafColor, h.ink, 4);
      h.line('M0 -110 L0 120 M0 -40 L42 -72 M0 10 L48 -24 M0 60 L36 30 M0 -40 L-42 -72 M0 10 L-48 -24 M0 60 L-36 30', h.ink, 3);
    }, 1);
  });
});
// particles lift off after the colour flips
const rng = h.createRng(11);
for (let i = 0; i < 18; i++) {
  const px = 120 + rng() * 440;
  const py = 760 - ((t * (40 + 60 * rng()) + rng() * 400) % 520);
  const a = h.ease(0.62 * D, 0.8 * D, t);
  h.fade(a * (0.35 + 0.65 * rng()), () => h.circle(px + 20 * h.sin(t * 2 + i), py, 6 + 10 * rng(), i % 2 ? h.colors[1] : h.colors[4] || h.colors[3]));
}
// headline pops at beat 1, moves up when the leaf flips
h.label('WHY?', 337, 250 - 18 * flip, { size: 84, weight: 900, color: h.ink, alpha: h.ease(0, 0.6, t) });`;


export const EXAMPLE_PAPER_WIDE = `// example act: 8 seconds, calm layered illustration at dawn (16:9 landscape, 1200 x 675 units)
h.zoom = 1 + 0.05 * h.ease(0, 8, t);
h.panX = h.lerp(-10, 14, h.ease(0, h.D, t));
h.wash(h.colors[6] || h.palette.bg, h.colors[7] || h.paper);
h.pools(0.4);
// sun
h.circle(980, 150, 58, h.colors[8] || h.colors[4], h.ink, 1.4);
// far hills (slow layer)
h.path('M-120 500 Q140 400 380 460 Q640 380 900 450 Q1080 410 1320 470 L1320 790 L-120 790 Z', h.colors[2], null);
// mid hills
h.path('M-120 570 Q180 500 500 545 Q820 490 1320 555 L1320 790 L-120 790 Z', h.colors[3], null);
// drifting cloud
h.cloud(200 + t * 16, 170, 0.9, h.paper);
// foreground tree swaying
h.at(230, 650, 1, 0.035 * h.sin(t * 1.3), () => {
  h.path('M-9 0 L-5 -150 L5 -150 L9 0 Z', h.ink, h.ink, 1.4);
  h.oval(0, -210, 95, 78, h.colors[3], h.ink, 1.6);
  h.oval(-52, -170, 62, 52, h.colors[2], h.ink, 1.4);
  h.oval(56, -168, 58, 50, h.colors[3], h.ink, 1.4);
});
// bird crossing the sky with flapping wings
const bx = h.lerp(-80, 1280, t / h.D);
const by = 250 + 25 * h.sin(t * 1.7);
const flap = 16 * h.sin(t * 9);
h.at(bx, by, 1, -0.1, () => {
  h.line('M-24 0 Q-10 ' + -flap + ' 0 0 Q10 ' + -flap + ' 24 0', h.ink, 3);
});`;

export const EXAMPLE_BOLD_WIDE = `// example act: 8 seconds, bold flat graphic style (16:9 landscape, 1200 x 675 units)
h.zoom = 1 + 0.04 * h.ease(0, h.D, t);
h.panX = h.lerp(-12, 12, h.ease(0, h.D, t));
h.fill(h.palette.bg);
// backdrop geometry in palette colours
h.circle(980, 140, 170, h.colors[1] + '33', null);
h.rect(-40, 470, 1300, 300, h.colors[3] || h.colors[1], 0);
h.poly([[110, 520], [330, 300], [550, 520]], h.colors[1], null);
// diagonal band sliding in
const band = h.ease(0, 1.4, t);
h.at(h.lerp(-300, 900, band), 370, 1, -0.12, () => {
  h.rect(-560, -30, 1120, 60, h.colors[2] || h.colors[0], 12);
});
// headline snaps in
const pop = h.ease(0, 0.8, t);
h.fade(pop, () => h.label('IDEA', 600, 180, { size: 128 * (1.15 - 0.15 * pop), weight: 900, color: h.ink }));
// card stack popping one by one
for (let i = 0; i < 4; i++) {
  const u = h.ease(0.6 + i * 0.3, 1.3 + i * 0.3, t);
  h.at(760 + i * 100, 560, 0.5 + 0.4 * u, 0, () => {
    h.rect(-52, -68, 104, 136, i % 2 ? h.colors[2] || h.colors[0] : h.colors[0], 16);
    h.circle(0, -22, 20, h.ink);
    h.rect(-28, 22, 56, 10, h.ink, 5);
    h.rect(-28, 42, 36, 8, h.ink, 4);
  });
}
// small detail particles drifting
const rng = h.createRng(5);
for (let i = 0; i < 18; i++) {
  const x = rng() * 1200;
  const y = (rng() * 675 + t * (20 + 40 * rng())) % 675;
  const s = 4 + 6 * rng();
  h.rect(x, y, s, s, i % 2 ? h.colors[0] : h.colors[1], 2);
}`;

export const EXAMPLE_BEATS_WIDE = `// example act: 8 seconds, dense beat-driven scene that matches the narration timing (16:9 landscape, 1200 x 675 units)
// BEAT 1 (0s): big title + paper sun rise in
// BEAT 2 (2.6s): a hand reaches in and turns the leaf over
// BEAT 3 (5.2s): colour flips to red, small particles lift off, camera pushes in
const D = h.D;
h.zoom = 1.02 + 0.06 * h.ease(0.55 * D, D, t);
h.panY = h.lerp(14, -12, h.ease(0, D, t));
h.wash(h.palette.bg, h.paper);
h.pools(0.5);
// back layer: big soft circles that slowly spin all the time
h.at(600, 360, 1, t * 0.05, () => {
  h.circle(0, 0, 170, h.colors[2] + '22', null);
  h.circle(0, 0, 125, h.colors[1] + '22', null);
});
// sun rises behind the hills
const sun = h.ease(0, 2.2, t);
h.circle(980, 470 - 190 * sun, 78 + 10 * h.sin(t * 1.4), h.colors[4] || h.colors[1], h.ink, 2);
// far and mid hills (parallax)
h.path('M-120 520 Q140 410 380 470 Q640 390 900 460 Q1080 420 1320 480 L1320 790 L-120 790 Z', h.colors[2], h.ink, 2);
h.path('M-120 600 Q180 520 520 565 Q840 505 1320 575 L1320 790 L-120 790 Z', h.colors[3], h.ink, 2.2);
// flock of birds crossing the sky, wings flapping
for (let i = 0; i < 4; i++) {
  const bx = ((t * 120 + i * 220) % 1360) - 80;
  const by = 180 + i * 30 + 16 * h.sin(t * 2 + i);
  const flap = 15 * h.sin(t * 10 + i * 1.3);
  h.line('M' + (bx - 22) + ' ' + by + ' Q' + (bx - 9) + ' ' + (by - flap) + ' ' + bx + ' ' + by + ' Q' + (bx + 9) + ' ' + (by - flap) + ' ' + (bx + 22) + ' ' + by, h.ink, 3);
}
// main subject: leaf shown on a card, flips at beat 2, turns red at beat 3
const show = h.ease(0.1, 1.1, t);
const flip = h.ease(0.33 * D, 0.45 * D, t);
const red = h.ease(0.62 * D, 0.72 * D, t);
const leafColor = red > 0.5 ? h.colors[1] : h.colors[5] || h.colors[2];
h.fade(show, () => {
  h.at(600, 360, 1, -0.06 + 0.12 * flip, () => {
    h.rect(-150, -185, 300, 370, h.paper, 24);
    h.rect(-150, -185, 300, 14, h.ink, 0);
    h.at(0, -10, 1, 0.25 + flip * 2.4, () => {
      h.path('M0 -120 C70 -70 70 60 0 125 C-70 60 -70 -70 0 -120 Z', leafColor, h.ink, 4);
      h.line('M0 -110 L0 120 M0 -40 L42 -72 M0 10 L48 -24 M0 60 L36 30 M0 -40 L-42 -72 M0 10 L-48 -24 M0 60 L-36 30', h.ink, 3);
    }, 1);
  });
});
// particles lift off after the colour flips
const rng = h.createRng(11);
for (let i = 0; i < 18; i++) {
  const px = 180 + rng() * 840;
  const py = 500 - ((t * (40 + 60 * rng()) + rng() * 360) % 420);
  const a = h.ease(0.62 * D, 0.8 * D, t);
  h.fade(a * (0.35 + 0.65 * rng()), () => h.circle(px + 20 * h.sin(t * 2 + i), py, 6 + 10 * rng(), i % 2 ? h.colors[1] : h.colors[4] || h.colors[3]));
}
// headline pops at beat 1, moves up when the leaf flips
h.label('WHY?', 600, 130 - 14 * flip, { size: 72, weight: 900, color: h.ink, alpha: h.ease(0, 0.6, t) });`;

export const paletteText = (palette: Palette) =>
  `colors: ${palette.colors.join(', ')}; ink: ${palette.ink}; paper: ${palette.paper}; background: ${palette.bg}`;

export function styleBlock(style: StyleSpec, budget: number): string {
  let guide = (style.guide || '').trim();
  if (guide.length > budget) {
    const cut = guide.slice(0, budget);
    const stop = Math.max(cut.lastIndexOf('\n'), cut.lastIndexOf('. '));
    guide = (stop > budget * 0.55 ? cut.slice(0, stop) : cut).trim();
  }
  const kindLine =
    style.kind === 'type'
      ? '\nTHIS STYLE IS TYPOGRAPHY-LED: use h.label for big display words (1 to 3 words per beat, size 56 to 130, weight 900, centered inside x 45..630 so nothing clips at the edges) and support them with the geometry, colour fields and motion the style asks for.'
      : '';
  return `STYLE PRESET: ${style.title} — ${style.mood}
ART DIRECTION FROM THE STYLE REFERENCE. Follow it closely: colour roles, shape language, composition, line quality, type, texture and motion. The notes describe one demo film; ignore its topic, names, numbers; apply the LOOK to the user's topic only.
${guide}${kindLine}

RENDER TARGET: flat 2D canvas vector drawing through the helpers below (no WebGL, no Three.js, no photos, no bitmaps). If the notes describe 3D, glass, lighting or film tricks, translate them into 2D shapes: layered depth planes, offset highlights and shadows, gradients, glows, grids and parallax.`;
}

export const PLAN_SCHEMA = {
  type: 'OBJECT',
  properties: {
    title: { type: 'STRING' },
    log: {
      type: 'OBJECT',
      properties: {
        outline: { type: 'STRING' },
        code: { type: 'ARRAY', items: { type: 'STRING' } },
        voice: { type: 'STRING' },
        sound: { type: 'STRING' },
        render: { type: 'STRING' },
        done: { type: 'STRING' },
      },
      required: ['outline', 'code', 'voice', 'sound', 'render', 'done'],
    },
    cues: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        properties: {
          start: { type: 'NUMBER' },
          end: { type: 'NUMBER' },
          text: { type: 'STRING' },
        },
        required: ['start', 'end', 'text'],
      },
    },
    acts: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        properties: {
          start: { type: 'NUMBER' },
          end: { type: 'NUMBER' },
          title: { type: 'STRING' },
          brief: { type: 'STRING' },
        },
        required: ['start', 'end', 'title', 'brief'],
      },
    },
  },
  required: ['title', 'log', 'cues', 'acts'],
};

export function planSystem(total: number, episodeIndex: number, episodeCount: number, lengthSec: number, actCount: number, maxCueChars: number, style: StyleSpec, aspect: Aspect = '9:16'): string {
  const land = aspect === '16:9';
  const frameName = land ? 'horizontal 16:9 (landscape)' : 'vertical 9:16';
  const frameLine = land
    ? '\nFRAME FORMAT: horizontal 16:9 (wide). Compose every scene left to right with the main subject near the centre; use the wide frame for layered backgrounds, panels, maps, diagrams and side-by-side elements. Do not compose for a tall phone frame.'
    : '\nFRAME FORMAT: vertical 9:16 (tall). Compose every scene top to bottom with the main subject near the centre; use the tall frame for stacked layers and a strong foreground.';
  const seriesLine =
    episodeCount > 1
      ? `\nSERIES: this is episode ${episodeIndex + 1} of ${episodeCount} SEPARATE short videos about the same user topic (each episode is its own standalone ${frameName} video of ${lengthSec} seconds). Write the plan for THIS episode only: it must have its own hook, one idea and its own ending, and it must not repeat the other episodes. ${episodeIndex === 0 ? 'This opening episode introduces the topic with the strongest hook.' : `Episode ${episodeIndex + 1} moves to a NEW angle or next step of the topic, as a sequel to the earlier episode.`}`
      : '';
  return `You are the director of a ${frameName} short explainer video inside a mobile app. An AI artist will draw every frame in code from your plan, in ONE chosen visual style, and a narrator will read your captions.

${styleBlock(style, 2000)}

Write for a general audience. Answer the user's topic with a hook, one surprising idea and a clear takeaway. Be accurate and simple.

TIMELINE: total duration is ${total} seconds.${frameLine}${seriesLine}
Return EXACTLY ${actCount} acts that tile 0..${total} with no gaps and no overlaps: act 1 starts at 0, each act ends where the next starts, the last ends at ${total}. Split evenly: about ${(total / actCount).toFixed(1)} seconds per act.
- title: short name (max 5 words).
- brief: 4 to 6 sentences of concrete visual direction for the code artist, written IN THIS STYLE: the size and position of the main subject, the background and depth layers that fill the whole frame, and at least THREE timed beats in seconds inside the act (for example: "0-2s: ...; 2-4s: ...; 4s-end: ...") that say what moves or changes at each beat, matched to the caption lines. Name the palette colours that dominate and how the act ends. Only ask for shapes that 2D canvas code can draw: panels, cards, geometric shapes, simple characters and objects, icons, charts, maps, grids, diagrams and short display words. Never ask for real photos, live footage or true 3D models; if the style notes mention 3D or glass, ask for a flat 2D layered translation. No paragraphs of on-screen text.

CAPTIONS = narration: cues must tile 0..${total} with no gaps and no overlaps (first starts at 0, each cue starts where the previous ends, last ends at ${total}). Each cue lasts 3.2 to 5 seconds and its text is ONE short spoken sentence of at most ${maxCueChars} characters that a narrator can read in that time. cue.text is both the exact narration and the subtitle. 2 to 4 cues per act. Same language as the user's topic prompt (if the topic is in Portuguese, write in Portuguese). Start with a hook in the first cue. Do not use emojis, hashtags, stage directions or quotation marks.

LOG: short present-participle status lines (max 60 characters) that the app shows as progress while it really works. Make them specific to this video:
- outline: finishing the plan (example: "Sketching the story: a leaf letting go")
- code: EXACTLY ${actCount} lines, one per act, saying what is being drawn in that act (example: "Drawing scene 1: the headline snaps in")
- voice: recording the narration (example: "Recording the narrator's voice")
- sound: building the music bed (example: "Making sound: a warm pad")
- render: rendering the frames into video (example: "Rendering 450 frames into video")
- done: finishing (example: "Sending your video")

Return JSON only, matching the schema. Never return the schema itself and never copy the example values.

SHAPE EXAMPLE (one act and one cue are shown; write exactly ${actCount} acts and the full cue list for the user's topic):
{"title":"Why leaves change colour","log":{"outline":"Sketching the story: a leaf letting go","code":["Drawing scene 1: the green leaf on the branch"],"voice":"Recording the narrator's voice","sound":"Making sound: a warm pad","render":"Rendering the frames into video","done":"Sending your video"},"cues":[{"start":0,"end":4,"text":"In autumn, green leaves turn gold and red."}],"acts":[{"start":0,"end":8,"title":"The green leaf","brief":"0-2s: a big green leaf on a branch; 2-4s: the sun slides behind a cloud; 4-8s: the leaf turns gold and falls. Two hills fill the lower half in palette colour 2 and 3."}]}`;
}

export function planUser(topic: string, style: StyleSpec, episodeIndex: number, episodeCount: number, lengthSec: number, uploadsNote?: string): string {
  const episodeLine =
    episodeCount > 1
      ? `This is episode ${episodeIndex + 1} of ${episodeCount} separate videos in a series about the topic, and this video is ${lengthSec}s long. Write only this episode.`
      : `This is one video, ${lengthSec}s long.`;
  const refs = uploadsNote
    ? `\nREFERENCE UPLOADS (the user attached these files to the prompt; a vision model looked at them and wrote these notes):\n${uploadsNote}\nUse the uploads for real: keep the real people, characters, objects, places, colours and any visible text from these notes, and build the story, captions and scene briefs around them whenever they fit the topic. In each scene brief, name which reference subject or object appears on screen. Where the topic text has a tag like [photo: NAME] or [video: NAME], it points to the attached reference file called NAME: show whatever that file shows exactly where the user asks for it.\n`
    : '';
  return `Topic / prompt from the user: "${topic}"
Selected style preset: ${style.title} — ${style.mood}
Palette to art-direct around: ${paletteText(style.palette)}
${episodeLine}
${refs}Write the plan (JSON) for this video in this style.`;
}

export function codeSystem(style: StyleSpec, aspect: Aspect = '9:16'): string {
  const land = aspect === '16:9';
  const { W, H, cx, cy } = unitBox(aspect);
  const example = land
    ? style.kind === 'paper'
      ? EXAMPLE_PAPER_WIDE
      : EXAMPLE_BOLD_WIDE
    : style.kind === 'paper'
      ? EXAMPLE_PAPER
      : EXAMPLE_BOLD;
  const beatsExample = land ? EXAMPLE_BEATS_WIDE : EXAMPLE_BEATS;
  return `You are a master creative coder who draws frames for short ${land ? 'horizontal 16:9 (landscape)' : 'vertical 9:16'} explainer videos. You write ONE deterministic JavaScript program that draws ONE act of the video. The engine calls it once per frame as function draw(t, h) { ...your code... }, where t is the local time in seconds (0 to h.D).

${styleBlock(style, 4200)}

FRAME: ${land ? 'landscape 16:9' : 'portrait 9:16'}, ${W} x ${H} units (h.W = ${W} wide, h.H = ${H} high, h.C = {x:${cx}, y:${cy}}). All coordinates below use THIS space.

RULES (strict):
- Output ONLY the statements of the function body (t and h are already defined). NO markdown fences, NO import/export, NO HTML, NO explanation text.
- First set the camera if you want one: h.zoom = ...; h.panX = ...; h.panY = ...; h.rotate = ...; h.shake = ...;
- Then draw the background FIRST with h.fill(color), h.wash(top, bottom) or h.sky(top, bottom, 0.5).
- Draw everything else with the helpers below. NEVER use document, window, ctx, canvas, fetch, localStorage, eval, alert, prompt, Math.random, Date, setTimeout, setInterval, requestAnimationFrame. Math is allowed. Do not redefine the helper names.
- PURE function of t: the same t must always give the same frame. Use h.createRng(seed) for randomness.
- The act runs continuously from t = 0 to t = h.D. No empty frames, no dead air, no hard pops: fade or slide things in with h.ease and h.fade.
- Keep the code under 200 lines. Build shapes slightly beyond the canvas edges where needed (x from -100 to ${W + 100}, y from -100 to ${H + 100}) so camera moves never show empty borders.
- Use the palette colours (and mixes with h.paper / h.ink) so the act looks like the same film as the other acts. The palette roles are intentional: background colour = h.palette.bg, strongest accent = h.colors[1] or h.colors[2], ink = h.ink, light = h.paper. Use h.ink for outlines, rules and type where the style asks for it.
- Make it rich: a clear focal subject, secondary motion (drift, sway, bob, pulse, snap, parallax), depth layers, and one or two smooth camera moves or cut accents that fit the style.
- QUALITY BAR (a viewer must never call this "a still image with a tiny wiggle"):
  * Written like a real motion designer: plan 3 beats in time inside the act (beat 1 at t=0, beat 2 near the middle caption, beat 3 near the last caption) and change the picture ON each beat (new object enters, colour flips, camera pushes or cuts, elements swap).
  * At least 6 separate things must move or change over the act (e.g. subject, limbs/parts, background layer, particles, accent shapes, camera). Every one of them is a pure function of t, so motion is continuous for the whole act.
  * Motion must be clearly visible: bobbing, swinging, growing, sliding, flapping, falling, drawing on (stroke progress), pulsing. A tiny 2-4 unit drift on a large static picture is NOT motion.
  * Use the caption timings given below as your beat sheet: at the second each sentence starts, something new must happen on screen.
- COMPOSITION RULES (important):
  * Build every frame as a complete, finished picture IN THE STYLE: the style's signature background treatment, 3 to 5 overlapping depth layers or panels, a strong focal subject, and supporting details (icons, labels, rules, chips, particles, mini-charts, texture marks) that move.
  * Fill the whole frame, top to bottom and left to right: add background treatment (pattern, bands, shapes, horizon, skyline, grid, texture) everywhere; never leave a plain gradient or one flat colour covering more than 25% of the canvas. Check the top quarter (y 0..${Math.round(H / 4)}) and the bottom quarter (y ${Math.round(H * 0.75)}..${Math.round(H)}) too: both need visible layered detail, not empty background.
  * Size the focal subject boldly: about 40% to 65% of the canvas height (roughly ${Math.round(H * 0.4)} to ${Math.round(H * 0.65)} units tall), centred near x ${cx}, y ${cy}. Secondary props and labels sit around it filling the remaining space. No tiny figure in a huge empty field.
  * Keep camera moves gentle unless the style asks for snap: h.zoom between 1.0 and 1.14, h.panX and h.panY within +-70 units. Draw layers wider than the canvas (-100..${W + 100}) so pans never show empty borders.
  * The picture must stay rich from t = 0 to t = h.D: subjects that leave are replaced by new ones.
- Text: use h.label rarely and only for short display words, numbers or labels that the style asks for (never for full sentences; captions are drawn by the engine). Do not write more than 3 words per label.

${helperDoc(aspect)}

PALETTE for this video: ${paletteText(style.palette)}

EXAMPLE 1 of the expected level and syntax (one complete act; it is only a syntax and density reference — the look must come from the STYLE PRESET above):
${example}

EXAMPLE 2 — the density, motion and narration-synced beats expected from you:
${beatsExample}`;
}

export function codeUser(opts: {
  topic: string;
  videoTitle: string;
  actIndex: number;
  actCount: number;
  actTitle: string;
  actDuration: number;
  actStart: number;
  brief: string;
  previous: string;
  next: string;
  captions: string[];
  captionTimes?: { start: number; end: number }[];
  references?: string;
}): string {
  const { topic, videoTitle, actIndex, actCount, actTitle, actDuration, actStart, brief, previous, next, captions, captionTimes, references } = opts;
  const timed = captions
    .map((c, i) => {
      const tm = captionTimes?.[i];
      const a = tm ? Math.max(0, tm.start - actStart) : 0;
      const b = tm ? Math.min(actDuration, tm.end - actStart) : actDuration;
      return `${i + 1}. [t=${a.toFixed(1)}s to ${b.toFixed(1)}s] ${c}`;
    })
    .join('\n');
  const refBlock = references
    ? `\nReference uploads the user attached (notes from a vision model; show their real subjects, objects and colours in this scene when they fit the act brief and the caption):\n${references}\n`
    : '';
  return `Video topic: "${topic}"
Video title: "${videoTitle}"
${refBlock}You are writing act ${actIndex + 1} of ${actCount}: "${actTitle}" — duration h.D = ${actDuration.toFixed(1)} seconds.
${previous ? `Previous act ended on: ${previous}` : 'This is the FIRST act: open with a strong, attractive establishing image.'}
${next ? `Next act will start with: ${next}` : 'This is the LAST act: land on a satisfying closing image.'}

Visual brief for this act:
${brief}

Caption lines spoken during this act, with the local time (t) when each one is spoken. Do not draw these as text; the engine shows them. Use these times as your beat sheet: start a new visual change at each caption start:
${timed || '(none)'}

Write the JavaScript drawing code for this act now. Make it dense, in motion from t=0 to t=h.D, and in the selected style. Output code only.`;
}

export function repairUser(code: string, error: string): string {
  return `Your previous code was rejected by the renderer with this problem:
${error}

Fix the problem, keep the same story, style and timing, and return the complete corrected code for the same act. Output code only, no markdown fences.

Previous code:
${code}`;
}
