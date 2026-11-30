/* ── Gradient Lab · app ─────────────────────────────────────────────────── */
const GLAPP = (() => {
  const M = GL_MATH; const { clamp, TAU } = M;
  const $ = s => document.querySelector(s);

  function h(tag, attrs, ...kids) {
    const el = document.createElement(tag);
    if (attrs) for (const k in attrs) {
      const v = attrs[k];
      if (v == null || v === false) continue;
      if (k === 'class') el.className = v;
      else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2), v);
      else if (k === 'style') el.style.cssText = v;
      else if (k === 'html') el.innerHTML = v;
      else el.setAttribute(k, v === true ? '' : v);
    }
    for (const c of kids.flat()) { if (c == null || c === false) continue; if (c.__tip) { el.append(qtip(c.__tip)); continue; } el.append(c.nodeType ? c : document.createTextNode(c)); }
    return el;
  }
  // Info text as a "?" with a hover / focus tooltip
  const TIP = (...parts) => ({ __tip: parts.join('') });
  function qtip(text) { return h('span', { class: 'qtip', tabindex: 0, role: 'img', 'aria-label': text, 'data-tip': text }, '?'); }
  const uid = () => Math.random().toString(36).slice(2, 9);
  const store = {
    get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch { return false; } }
  };

  /* ── Constants ── */
  const BLENDS = ['Mesh', 'Add', 'Screen', 'Multiply', 'Overlay', 'Darken', 'Lighten', 'Soft light', 'Hard light', 'Difference', 'Exclusion'];
  const SHAPES = ['Ellipse', 'Box', 'Band', 'Polygon', 'Custom', 'Ring'];
  const SIZES = [['16:9', 1920, 1080], ['9:16', 1080, 1920], ['1:1', 1500, 1500], ['4:5', 1080, 1350], ['3:2', 1800, 1200], ['2:3', 1200, 1800], ['21:9', 2560, 1080]];
  const LED_SIZES = [['HD 16:9', 1920, 1080], ['4K UHD', 3840, 2160], ['Portrait', 1080, 1920], ['Wide wall', 3840, 1080]];
  const GRAIN_PRESETS = {
    none: { name: 'None', amount: 0, size: 1.0, rough: .35, color: 0, resp: .50, bite: .30 },
    fine: { name: 'Fine 35mm', amount: .07, size: 1.1, rough: .35, color: .12, resp: .60, bite: .55 },
    silver: { name: 'Silver halide', amount: .14, size: 2.6, rough: .55, color: .05, resp: .50, bite: .45 },
    digital: { name: 'Digital sensor', amount: .06, size: .55, rough: .08, color: .40, resp: .20, bite: .85 },
    paper: { name: 'Paper tooth', amount: .10, size: 2.0, rough: .85, color: 0, resp: .80, bite: .25 },
    cloud: { name: 'Soft cloud', amount: .13, size: 13.0, rough: .75, color: 0, resp: .30, bite: 0 },
    heavy: { name: 'Heavy print', amount: .20, size: 4.5, rough: .45, color: 0, resp: .95, bite: .60 }
  };
  // Colour-wheel rules, in Adobe Color's order. Offsets are hue turns per slot; s = spread.
  const HARM = {
    analogous: { name: 'Analogous', off: s => [0, s, -s, 2 * s, -2 * s, 3 * s, -3 * s, 4 * s] },
    mono: { name: 'Monochromatic', off: () => [0] },
    triad: { name: 'Triad', off: s => [0, 1 / 3, 2 / 3, s, 1 / 3 + s, 2 / 3 + s, -s, 1 / 3 - s] },
    complementary: { name: 'Complementary', off: s => [0, .5, s, .5 + s, -s, .5 - s, 2 * s, .5 + 2 * s] },
    split: { name: 'Split complementary', off: s => [0, .5 + s, .5 - s, s, -s, .5, 2 * s, -2 * s] },
    square: { name: 'Square', off: s => [0, .25, .5, .75, s, .25 + s, .5 + s, .75 + s] },
    compound: { name: 'Compound', off: s => [0, s, .5 + s, .5 + 2 * s, -s, .5, 2 * s, .5 - s] },
    shades: { name: 'Shades', off: () => [0] },
    custom: { name: 'Custom', off: null }
  };
  // Moods set lightness + chroma per slot (like Adobe Color's Colorful / Bright / Muted / Deep / Dark)
  const MOODS = {
    colorful: ['Colourful', [[.72, .19], [.55, .18], [.8, .16], [.48, .19], [.66, .2]]],
    bright: ['Bright', [[.8, .19], [.74, .2], [.85, .17], [.7, .2], [.78, .19]]],
    muted: ['Muted', [[.62, .06], [.52, .07], [.7, .05], [.46, .06], [.58, .07]]],
    deep: ['Deep', [[.42, .17], [.35, .16], [.5, .17], [.3, .14], [.46, .16]]],
    dark: ['Dark', [[.27, .09], [.2, .08], [.33, .1], [.16, .06], [.3, .09]]],
    pastel: ['Pastel', [[.88, .07], [.84, .08], [.92, .06], [.8, .09], [.86, .07]]]
  };
  const DEFAULT_ANCHORS = [{ l: .22, c: .09, h: 300 }, { l: .45, c: .19, h: 340 }, { l: .68, c: .17, h: 390 }, { l: .86, c: .11, h: 440 }];
  // Built-in mesh presets, each made from a bundled palette: palette + layout + seed + effects.
  // src: webgradients | uigradients | grabient. fx: blur 0–5, grain preset, glow intensity, bands steps, vig.
  const BUILTINS = [
    // classic gradient styles first (style: true); a palette recolours any of them
    { name: 'Circle', style: true, menu: true, blend: 1, src: 'webgradients', pal: 'Fabled Sunset', layout: 'circle', seed: 101, blur: .5, grain: 'fine', vig: .15 },
    { name: 'Linear', style: true, menu: true, blend: 1, src: 'webgradients', pal: 'Magic Ray', layout: 'linear', seed: 102, blur: .4, grain: 'fine', vig: .1 },
    { name: 'Diagonal', style: true, menu: true, blend: 1, src: 'webgradients', pal: 'Frozen Heat', layout: 'diagonal', seed: 103, blur: .4, grain: 'fine', vig: .1 },
    { name: 'Horizontal', style: true, menu: true, blend: 1, src: 'grabient', pal: 'Sunset orange to pink', layout: 'horizon', seed: 104, blur: .4, grain: 'fine', vig: .1 },
    { name: 'Four corners', style: true, src: 'uigradients', pal: 'JShine', layout: 'corners', seed: 105, blur: .6, grain: 'fine', vig: .15 },
    { name: 'Spotlight', style: true, src: 'grabient', pal: 'Navy to teal glow', layout: 'spotlight', seed: 106, blur: .6, grain: 'fine', vig: .3 },
    { name: 'Aurora', style: true, src: 'uigradients', pal: 'Under Blue Green', layout: 'aurora', seed: 107, blur: .8, glow: .3, grain: 'fine', vig: .25 },
    { name: 'Conic', style: true, src: 'webgradients', pal: 'Teen Party', layout: 'conic', seed: 108, blur: .7, grain: 'fine', vig: .15 },
    { name: 'Ember Wash', src: 'webgradients', pal: 'Fabled Sunset', layout: 'flow', seed: 14417, blur: .5, grain: 'fine', vig: .3 },
    { name: 'Night Signal', src: 'webgradients', pal: 'Teen Party', layout: 'scatter', seed: 773, blur: .4, glow: .45, grain: 'fine' },
    { name: 'Cold Vapour', src: 'grabient', pal: 'Navy to teal glow', layout: 'bloom', seed: 2210, blur: 1.4, grain: 'silver' },
    { name: 'Dusk Field', src: 'grabient', pal: 'Plum to dusty blue twilight', layout: 'flow', seed: 8321, blur: .6, grain: 'silver', vig: .35 },
    { name: 'Sun Bleed', src: 'grabient', pal: 'Sunset orange to pink', layout: 'bloom', seed: 31905, blur: 2.2, grain: 'fine' },
    { name: 'Contour Map', src: 'webgradients', pal: 'Mind Crawl', layout: 'scatter', seed: 60419, bands: 7, grain: 'fine' },
    { name: 'Magic Hour', src: 'webgradients', pal: 'Magic Ray', layout: 'flow', seed: 5150, blur: .8, grain: 'fine' },
    { name: 'Aurora', src: 'uigradients', pal: 'Under Blue Green', layout: 'flow', seed: 9001, blur: 1.2, glow: .35, grain: 'fine' },
    { name: 'Velvet Room', src: 'uigradients', pal: 'Witching Hour', layout: 'scatter', seed: 4242, blur: .5, grain: 'heavy', vig: .45 },
    { name: 'Neon Halo', src: 'grabient', pal: 'Electric lime violet aura', layout: 'bloom', seed: 1337, blur: .7, glow: .6, grain: 'digital' },
    { name: 'Deep Current', src: 'grabient', pal: 'Teal nebula starlight', layout: 'flow', seed: 2718, blur: 1, grain: 'fine' },
    { name: 'Rose Ember', src: 'grabient', pal: 'Rose ember aura', layout: 'bloom', seed: 6060, blur: 1.6, grain: 'silver' },
    { name: 'Crystal Rain', src: 'webgradients', pal: 'Crystal River', layout: 'scatter', seed: 3141, blur: .9, grain: 'fine' },
    { name: 'Cosmic Drift', src: 'uigradients', pal: 'Cosmic Fusion', layout: 'scatter', seed: 8080, blur: .6, grain: 'fine', vig: .4 },
    { name: 'Argon Glow', src: 'uigradients', pal: 'Argon', layout: 'flow', seed: 1818, blur: .7, glow: .5, grain: 'fine' },
    { name: 'Starfall', src: 'uigradients', pal: 'Starfall', layout: 'bloom', seed: 4040, blur: 1.1, grain: 'paper' },
    { name: 'Retrowave', src: 'webgradients', pal: 'New Retrowave', layout: 'flow', seed: 1984, blur: .6, grain: 'fine' },
    { name: 'Ibiza', src: 'uigradients', pal: 'Ibiza Sunset', layout: 'scatter', seed: 7777, blur: 2.6, grain: 'fine' },
    { name: 'Midnight Bloom', src: 'webgradients', pal: 'Midnight Bloom', layout: 'bloom', seed: 1212, blur: .8, grain: 'silver', vig: .35 },
    { name: 'Wiretap', src: 'uigradients', pal: 'Wiretap', layout: 'flow', seed: 3030, blur: .5, glow: .4, grain: 'fine' },
    { name: 'Celestial', src: 'uigradients', pal: 'Celestial', layout: 'scatter', seed: 5555, blur: 1.3, grain: 'fine' },
    { name: 'Prism', src: 'uigradients', pal: 'JShine', layout: 'scatter', seed: 2468, blur: 3.5, grain: 'cloud' },
    { name: 'Predawn', src: 'uigradients', pal: 'Predawn', layout: 'flow', seed: 6543, blur: 1.8, grain: 'fine' },
    { name: 'Vice Sky', src: 'grabient', pal: 'GTA 6 logo', layout: 'flow', seed: 2025, blur: .9, glow: .3, grain: 'fine' }
  ];
  const SRC_NAMES = { webgradients: 'WebGradients', uigradients: 'uiGradients', grabient: 'Grabient' };
  const ACCENTS = [
    ['Periwinkle', 'oklch(0.74 0.12 268)', '#93a4ec'], ['Amber', 'oklch(0.8 0.14 70)', '#f3b14d'],
    ['Mint', 'oklch(0.8 0.12 165)', '#62d6aa'], ['Rose', 'oklch(0.72 0.15 10)', '#ec7d93']
  ];

  /* ── Document model ── */
  function defaultDoc() {
    return {
      v: 4, name: 'Untitled', seed: 1024, w: 1920, h: 1080, bg: '#06060a', transparent: false, points: [],
      contrast: 1, vignette: 0, blendPow: 2, magnet: 0,
      blur: { on: false, amount: .25 },
      glow: { on: false, intensity: .5, threshold: .62, knee: .25, radius: .3, tint: '#ffffff' },
      liquid: { on: false, amount: .45, scale: 2.4, angle: -35, stretch: .55, detail: .5, shine: .25, speed: 1, seed: 7 },
      layers: [],
      shimmer: { on: false, amount: .55, angle: 24, width: .16, soft: .7, spacing: 1, pos: .3, speed: 2, sparkle: .25, mask: .4, tint: '#ffffff' },
      bars: { on: false, count: 7, angle: -28, gap: .04, soft: .3, depth: .5, offset: .18, mirror: 'alt', gapDark: .85, slide: .1, slideSpeed: 1 },
      bands: { on: false, steps: 6 },
      grain: { on: false, preset: 'fine', amount: .07, size: 1.1, rough: .35, color: .12, resp: .6, bite: .55, seed: 7 },
      randomizeEffects: false,
      warp: { on: false, mode: 'grid', gridLines: 4, gridPoints: gridFor(4), pins: [], pinRadius: .18, pinStrength: 1 },
      adj: { h: 0, s: 1, l: 0 },
      harmony: { on: false, mode: 'analogous', base: .58, spread: .08, lock: true, mood: 'none' },
      colorMode: 'free',
      palette: { name: 'Dusk ember', source: 'Gradient Lab', angle: 135, anchors: DEFAULT_ANCHORS.map(a => Object.assign({}, a)), flow: 0, dark: true, offB: .22, interp: 'smooth' },
      motion: { loop: 60, fps: 30, speed: 1, drift: .08, pulse: .06, sway: 4, orbit: 0, wave: 0, breathe: 0, spin: 0, wander: 0, hueSwing: 0, hueCycle: false, grainMove: true, grainFps: 24, floor: .02, keyLoop: true, autoKey: true }
    };
  }
  function gridFor(n) { return Array.from({ length: n * n }, () => ({ dx: 0, dy: 0 })); }
  function randMo(r = Math.random) {
    return { a: r() * TAU, b: r() * TAU, c: r() * TAU, kx: r() < .7 ? 1 : 2, ky: r() < .7 ? 1 : 2, amt: .6 + r() * .8 };
  }
  function makePoint(o = {}) {
    return Object.assign({
      id: uid(), on: true, x: .5, y: .5, sx: .45, sy: .45, rot: 0,
      L: .7, C: .15, H: 250, fill: 0, L2: .6, C2: .16, H2: 30, gAngle: 0, gHard: 1,
      opacity: 1, falloff: 2, shape: 0, blend: 0, round: .35, sides: 5, star: 0, slot: 0,
      custom: { closed: false, verts: [] }, mo: randMo(), pt: Math.random(), keys: []
    }, o);
  }
  function hslToLch(hh, s, l) {
    const f = n => { const k = (n + hh * 12) % 12, a = s * Math.min(l, 1 - l); return l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)); };
    return M.hexToLch(M.srgbToHex([f(0), f(8), f(4)]));
  }
  function normalize(src) {
    const d = src && typeof src === 'object' ? src : {};
    const D = defaultDoc();
    const num = (v, a, b, def) => { v = +v; return Number.isFinite(v) ? clamp(v, a, b) : def; };
    const bool = (v, def) => (typeof v === 'boolean' ? v : def);
    const o = D;
    o.name = typeof d.name === 'string' ? d.name.slice(0, 80) : D.name;
    o.seed = Math.round(num(d.seed, 0, 2147483647, 1024));
    o.w = Math.round(num(d.w, 64, 12000, 1920)); o.h = Math.round(num(d.h, 64, 12000, 1080));
    o.bg = M.validHex(d.bg, D.bg); o.transparent = bool(d.transparent, false);
    o.contrast = num(d.contrast, .3, 2, 1); o.vignette = num(d.vignette, 0, 1, 0); o.blendPow = num(d.blendPow, .2, 8, 2); o.magnet = num(d.magnet, 0, 1, 0);
    const b = d.blur || {}; o.blur = { on: bool(b.on, false), amount: num(b.amount, 0, 5, .25) };
    const g = d.glow || {}; o.glow = { on: bool(g.on, false), intensity: num(g.intensity, 0, 3, .5), threshold: num(g.threshold, 0, 1, .62), knee: num(g.knee, 0, .5, .25), radius: num(g.radius, 0, 1, .3), tint: M.validHex(g.tint, '#ffffff') };
    const lq = d.liquid || {}; o.liquid = { on: bool(lq.on, false), amount: num(lq.amount, 0, 1.5, .45), scale: num(lq.scale, .5, 8, 2.4), angle: num(lq.angle, -180, 180, -35), stretch: num(lq.stretch, 0, 1, .55), detail: num(lq.detail, 0, 1, .5), shine: num(lq.shine, 0, 1, .25), speed: Math.round(num(lq.speed, 0, 4, 1)), seed: Math.round(num(lq.seed, 0, 999, 7)) };
    // text and texture layers above the gradient (see layers.js)
    o.layers = (Array.isArray(d.layers) ? d.layers : []).slice(0, 12).map(L => GL_LAYERS.normalize(L)).filter(Boolean);
    const sh = d.shimmer || {}; o.shimmer = { on: bool(sh.on, false), amount: num(sh.amount, 0, 1.5, .55), angle: num(sh.angle, -90, 90, 24), width: num(sh.width, .01, .8, .16), soft: num(sh.soft, 0, 1, .7), spacing: num(sh.spacing, .3, 3, 1), pos: num(sh.pos, 0, 1, .3), speed: Math.round(num(sh.speed, 1, 8, 2)), sparkle: num(sh.sparkle, 0, 1, .25), mask: num(sh.mask, 0, 1, .4), tint: M.validHex(sh.tint, '#ffffff') };
    const br = d.bars || {}; o.bars = { on: bool(br.on, false), count: Math.round(num(br.count, 2, 40, 7)), angle: num(br.angle, -90, 90, -28), gap: num(br.gap, 0, .6, .04), soft: num(br.soft, 0, 1, .3), depth: num(br.depth, 0, 1, .5), offset: num(br.offset, 0, 1, .18), mirror: ['off', 'alt', 'inside', 'all'].includes(br.mirror) ? br.mirror : 'alt', gapDark: num(br.gapDark, 0, 1, .85), slide: num(br.slide, 0, .5, .1), slideSpeed: Math.round(num(br.slideSpeed, 1, 4, 1)) };
    const bd = d.bands || {}; o.bands = { on: bool(bd.on, false), steps: Math.round(num(bd.steps, 2, 32, 6)) };
    const gr = d.grain || {}; const gp = GRAIN_PRESETS[gr.preset] ? gr.preset : 'fine';
    o.grain = { on: bool(gr.on, false), preset: gp, amount: num(gr.amount, 0, .5, .07), size: num(gr.size, .2, 20, 1.1), rough: num(gr.rough, .05, .95, .35), color: num(gr.color, 0, 1, .12), resp: num(gr.resp, 0, 1, .6), bite: num(gr.bite, 0, 1, .55), seed: Math.round(num(gr.seed, 0, 999, 7)) };
    o.randomizeEffects = false; // retired in 1.3.0: Shuffle always keeps effects
    const w = d.warp || {}; const N = Math.round(num(w.gridLines, 2, 8, 4));
    let gp2 = Array.isArray(w.gridPoints) && w.gridPoints.length === N * N ? w.gridPoints.map(q => ({ dx: num(q && q.dx, -.5, .5, 0), dy: num(q && q.dy, -.5, .5, 0) })) : gridFor(N);
    o.warp = { on: bool(w.on, false), mode: w.mode === 'pins' ? 'pins' : 'grid', gridLines: N, gridPoints: gp2,
      pins: (Array.isArray(w.pins) ? w.pins : []).slice(0, 16).map(p => ({ ox: num(p.ox, -1, 2, .5), oy: num(p.oy, -1, 2, .5), dx: num(p.dx, -1, 1, 0), dy: num(p.dy, -1, 1, 0), radius: num(p.radius, .01, 1, .18), strength: num(p.strength, 0, 3, 1) })),
      pinRadius: num(w.pinRadius, .02, .8, .18), pinStrength: num(w.pinStrength, 0, 3, 1) };
    const a = d.adj || (d.hsl ? { h: (+d.hsl.h || 0) * 360, s: d.hsl.s, l: d.hsl.l } : {});
    o.adj = { h: num(a.h, -180, 180, 0), s: num(a.s, 0, 2, 1), l: num(a.l, -.5, .5, 0) };
    const hm = d.harmony || {};
    const hmMode = hm.mode === 'tetrad' ? 'square' : hm.mode;
    o.harmony = { on: bool(hm.on, false), mode: HARM[hmMode] ? hmMode : 'analogous', base: num(hm.base, 0, 1, .58), spread: num(hm.spread, 0, .5, .08), lock: bool(hm.lock, true), mood: MOODS[hm.mood] ? hm.mood : 'none' };
    o.colorMode = ['free', 'wheel', 'palette'].includes(d.colorMode) ? d.colorMode : (o.harmony.on ? 'wheel' : 'free');
    o.harmony.on = o.colorMode === 'wheel';
    const pl = d.palette || {};
    o.palette = { name: typeof pl.name === 'string' ? pl.name.slice(0, 80) : D.palette.name, source: typeof pl.source === 'string' ? pl.source.slice(0, 40) : D.palette.source,
      angle: pl.angle === null ? null : num(pl.angle, -720, 720, 135), anchors: GL_PAL.norm(pl.anchors) || D.palette.anchors,
      flow: Math.round(num(pl.flow, 0, 4, 0)), dark: bool(pl.dark, true), offB: num(pl.offB, -1, 1, .22), interp: pl.interp === 'linear' ? 'linear' : 'smooth' };
    const m = d.motion || {};
    o.motion = { loop: Math.round(num(m.loop, 2, 600, 60)), fps: [24, 25, 30, 50, 60].includes(+m.fps) ? +m.fps : 30, drift: num(m.drift, 0, .5, .08), pulse: num(m.pulse, 0, .5, .06), sway: num(m.sway, 0, 90, 4), speed: [1, 2, 3, 4].includes(+m.speed) ? +m.speed : 1, orbit: Math.round(num(m.orbit, -3, 3, 0)), wave: num(m.wave, 0, .3, 0), breathe: num(m.breathe, 0, .4, 0), spin: Math.round(num(m.spin, -4, 4, 0)), wander: num(m.wander, 0, .3, 0), keyLoop: bool(m.keyLoop, true), autoKey: bool(m.autoKey, true), hueSwing: num(m.hueSwing, 0, 180, 0), hueCycle: bool(m.hueCycle, false), grainMove: bool(m.grainMove, true), grainFps: [6, 12, 24, 30, 60].includes(+m.grainFps) ? +m.grainFps : 24, floor: num(m.floor, 0, .15, .02) };
    o.points = (Array.isArray(d.points) ? d.points : []).slice(0, 16).map((p, i) => normPoint(p, i, num));
    return o;
  }
  function normPoint(p, i, num) {
    p = p || {};
    const q = makePoint({ id: typeof p.id === 'string' ? p.id : uid() });
    q.on = p.on !== false;
    q.x = num(p.x, -1, 2, .5); q.y = num(p.y, -1, 2, .5); q.sx = num(p.sx, .005, 4, .45); q.sy = num(p.sy, .005, 4, .45); q.rot = num(p.rot, -100, 100, 0);
    if (p.L == null && p.h != null) {
      const A = hslToLch(num(p.h, 0, 1, .58), num(p.s, 0, 1, .75), num(p.l, 0, 1, .55)); q.L = A.L; q.C = A.C; q.H = A.H;
      const B = hslToLch(num(p.h2, 0, 1, .08), num(p.s2, 0, 1, .8), num(p.l2, 0, 1, .5)); q.L2 = B.L; q.C2 = B.C; q.H2 = B.H;
    } else {
      q.L = num(p.L, 0, 1, .7); q.C = num(p.C, 0, .4, .15); q.H = M.wrapHue(num(p.H, -1e4, 1e4, 250));
      q.L2 = num(p.L2, 0, 1, .6); q.C2 = num(p.C2, 0, .4, .16); q.H2 = M.wrapHue(num(p.H2, -1e4, 1e4, 30));
    }
    q.fill = Math.round(num(p.fill, 0, 2, 0)); q.gAngle = num(p.gAngle, -100, 100, 0); q.gHard = num(p.gHard, .02, 2, 1);
    q.opacity = num(p.opacity, 0, 1, 1); q.falloff = num(p.falloff, .2, 8, 2);
    q.shape = Math.round(num(p.shape, 0, 5, 0)); q.blend = Math.round(num(p.blend, 0, 10, 0));
    q.round = num(p.round, 0, 1, .35); q.sides = Math.round(num(p.sides, 3, 12, 5)); q.star = num(p.star, 0, .95, 0);
    q.slot = Math.round(num(p.slot, 0, 64, i));
    const cs = p.custom || p.customShape || {};
    const vv = (Array.isArray(cs.verts) ? cs.verts : Array.isArray(cs.vertices) ? cs.vertices : []).slice(0, 16)
      .filter(v => Array.isArray(v)).map(v => [num(v[0], -1.5, 1.5, 0), num(v[1], -1.5, 1.5, 0)]);
    q.custom = { closed: !!cs.closed && vv.length >= 3, verts: vv };
    const mo = p.mo || {};
    q.pt = num(p.pt, 0, 1, (i * .37) % 1);
    q.keys = (Array.isArray(p.keys) ? p.keys : []).slice(0, 200).filter(k => k && isFinite(+k.t)).map(k => ({
      t: num(k.t, 0, 600, 0), x: num(k.x, -1, 2, q.x), y: num(k.y, -1, 2, q.y), sx: num(k.sx, .005, 4, q.sx), sy: num(k.sy, .005, 4, q.sy),
      rot: num(k.rot, -100, 100, q.rot), opacity: num(k.opacity, 0, 1, q.opacity),
      ease: KEY_EASES.some(e => e[0] === k.ease) ? k.ease : 'smooth', pad: num(k.pad, 0, 1, .5), damp: num(k.damp, 0, 1, .5) })).sort((a, b) => a.t - b.t);
    q.mo = mo.a != null ?{ a: num(mo.a, -100, 100, 0), b: num(mo.b, -100, 100, 0), c: num(mo.c, -100, 100, 0), kx: mo.kx === 2 ? 2 : 1, ky: mo.ky === 2 ? 2 : 1, amt: num(mo.amt, 0, 3, 1) } : randMo();
    return q;
  }

  /* ── Colour wheel (Adobe-style rules + moods) ── */
  function applyHarmony(d) {
    const hm = d.harmony; if (d.colorMode !== 'wheel' || hm.mode === 'custom') return;
    const off = HARM[hm.mode].off(hm.spread); const n = d.points.length;
    d.points.forEach(p => {
      const s = p.slot, k = n > 1 ? (s % n) / (n - 1) : .5;
      p.H = M.wrapHue((hm.base + off[s % off.length]) * 360);
      if (hm.mode === 'shades') { p.L = .3 + .55 * k; p.H2 = p.H; p.L2 = clamp(p.L - .25, .08, .95); p.C2 = p.C; }
      else if (hm.mode === 'mono') { p.L = .38 + .45 * k; p.C = clamp(.05 + .15 * ((s * 7) % 5) / 4, .03, .3); p.H2 = p.H; p.L2 = clamp(p.L + .2, .1, .95); p.C2 = p.C * .6; }
      else p.H2 = M.wrapHue(p.H + Math.max(hm.spread, .05) * 360);
    });
  }
  function applyMood(d, mood) {
    const m = MOODS[mood]; if (!m) return;
    d.harmony.mood = mood;
    d.points.forEach(p => {
      const [L, C] = m[1][p.slot % m[1].length];
      if (d.harmony.mode !== 'shades' && d.harmony.mode !== 'mono') p.L = L;
      p.C = C; p.L2 = clamp(L + (L > .6 ? -.18 : .18), .05, .95); p.C2 = C * .9;
    });
  }
  function deriveBase(d, p) {
    const h = HARM[d.harmony.mode]; if (!h.off) return;
    const off = h.off(d.harmony.spread);
    d.harmony.base = (((p.H / 360 - off[p.slot % off.length]) % 1) + 1) % 1;
  }

  /* ── Palette (Grabient-style keyframes) ── */
  const mirror01 = x => GL_PAL.bounce(x);
  function palSample(d, t) {
    const s = GL_PAL.sample(d.palette.anchors, t, d.palette.interp === 'linear');
    if (d.palette.dark && s.L > .58) s.L = .58 + (s.L - .58) * .35; // Dark stage: tame highlights for LED walls
    return s;
  }
  function applyPalette(d) {
    if (d.colorMode !== 'palette') return;
    d.points.forEach(p => {
      const a = palSample(d, p.pt), b = palSample(d, mirror01(p.pt + d.palette.offB));
      p.L = a.L; p.C = a.C; p.H = a.H; p.L2 = b.L; p.C2 = b.C; p.H2 = b.H;
    });
  }
  function paletteBackdrop(d) {
    const k = GL_PAL.darkest(d.palette.anchors);
    return d.palette.dark ? M.lchToHex(Math.min(.1, k.l * .45), Math.min(k.c, .045), M.wrapHue(k.h)) : M.lchToHex(k.l, k.c, M.wrapHue(k.h));
  }
  function applyColour(d) { if (d.colorMode === 'wheel') applyHarmony(d); else if (d.colorMode === 'palette') applyPalette(d); }
  // New point arrangements that show a palette off. Positions are in uv; sizes in canvas-height units.
  // Classic gradient styles. Points sit on the palette (pt 0..1), so any palette recolours them.
  const STYLE_KINDS = ['circle', 'linear', 'diagonal', 'horizon', 'corners', 'spotlight', 'aurora', 'conic'];
  function styleLayout(d, kind, r) {
    const aspect = d.w / d.h, R = (a, b) => a + (b - a) * r(), pts = [];
    const add = o => pts.push(makePoint(Object.assign({ falloff: 1.3, slot: pts.length, mo: randMo(r) }, o)));
    const at = (rad, ang) => [.5 + rad * Math.cos(ang) / aspect, .5 + rad * Math.sin(ang)];
    if (kind === 'circle') {
      // true five-tone radial: a centre dot plus four rings, each one ring-step wide, so neighbours hand off evenly
      const reach = Math.hypot(aspect / 2, .5), step = reach / 4;
      add({ x: .5, y: .5, sx: step, sy: step, pt: 0, falloff: 1 });
      for (let k = 1; k <= 4; k++) add({ x: .5, y: .5, shape: 5, sx: step * k, sy: step * k, round: 1 / k, pt: k / 4, falloff: 1 });
    } else if (kind === 'linear' || kind === 'horizon' || kind === 'diagonal') {
      // five bands from edge to edge, each as wide as the gap to the next: a smooth straight gradient
      const n = 5;
      for (let i = 0; i < n; i++) {
        const t = i / (n - 1);
        if (kind === 'linear') add({ x: t, y: .5, shape: 2, rot: Math.PI / 2, sx: 1, sy: aspect / (n - 1), pt: t, falloff: 1 });
        else if (kind === 'horizon') add({ x: .5, y: t, shape: 2, rot: 0, sx: 1, sy: 1 / (n - 1), pt: t, falloff: 1 });
        else { const ang = Math.atan2(1, aspect); add({ x: t, y: t, shape: 2, rot: ang + Math.PI / 2, sx: 1, sy: Math.hypot(aspect, 1) / (n - 1), pt: t, falloff: 1 }); }
      }
    } else if (kind === 'corners') {
      [[0, 0, 0], [1, 0, .33], [1, 1, .66], [0, 1, 1]].forEach(([x, y, t]) => add({ x, y, sx: .8, sy: .8, pt: t, falloff: 1.2 }));
      add({ x: .5, y: .5, sx: .32, sy: .32, pt: .5, falloff: 1.5 });
    } else if (kind === 'spotlight') {
      add({ x: .5, y: .45, sx: .5, sy: .45, pt: 1, falloff: 1.05 });
      [[0, 0], [1, 0], [1, 1], [0, 1]].forEach(([x, y]) => add({ x, y, sx: .7, sy: .7, pt: 0, falloff: 1.2 }));
      [[.5, 0], [1, .5], [.5, 1], [0, .5]].forEach(([x, y]) => add({ x, y, sx: .42, sy: .42, pt: .45, falloff: 1.4 }));
    } else if (kind === 'aurora') {
      [[.24, .16, .15], [.42, -.1, .4], [.58, .2, .7], [.76, -.06, 1]].forEach(([y, rot, t]) => add({ x: .5 + R(-.08, .08), y, shape: 2, rot, sx: 1, sy: .12, pt: t, falloff: 1.7 }));
      add({ x: .5, y: .95, sx: 1.1, sy: .35, pt: 0, falloff: 1.2 });
    } else if (kind === 'conic') {
      // round the wheel and back, so the last colour meets the first smoothly
      [0, .33, .66, 1, .66, .33].forEach((t, j) => { const [x, y] = at(.36, -Math.PI / 2 + j * Math.PI / 3); add({ x, y, sx: .42, sy: .42, pt: t, falloff: 1.2 }); });
      add({ x: .5, y: .5, sx: .18, sy: .18, pt: .5, falloff: 1.8 });
    }
    d.points = pts;
  }
  function layoutPoints(d, kind, r = Math.random, count) {
    if (STYLE_KINDS.includes(kind)) { styleLayout(d, kind, r); return; }
    const A = d.palette.anchors, n = count ? clamp(count, 2, 16) : clamp(A.length + 1, 4, 7), aspect = d.w / d.h, pts = [];
    const R = (a, b) => a + (b - a) * r();
    const ts = Array.from({ length: n }, (_, i) => i / (n - 1));
    if (kind === 'flow' && d.palette.angle != null) {
      const th = d.palette.angle * Math.PI / 180, dx = Math.sin(th), dy = -Math.cos(th);
      const span = Math.abs(dx) * aspect + Math.abs(dy);
      ts.forEach((t, i) => {
        const along = (t - .5) * span * 1.05, jit = R(-.18, .18);
        const hx = along * dx - jit * dy, hy = along * dy + jit * dx;
        pts.push(makePoint({ x: .5 + hx / aspect, y: .5 + hy, sx: span / (n - 1) * R(1.35, 1.75), sy: R(.75, 1.15), rot: Math.atan2(dy, dx), falloff: R(1, 1.5), pt: t, slot: i, mo: randMo(r) }));
      });
    } else if (kind === 'bloom' || (kind === 'flow' && d.palette.angle == null)) {
      ts.forEach((t, i) => {
        if (i === 0) { pts.push(makePoint({ x: .5, y: .5, sx: .42, sy: .42, falloff: 1.1, pt: 0, slot: 0, mo: randMo(r) })); return; }
        const a = R(0, Math.PI * 2), rad = .12 + .42 * t;
        pts.push(makePoint({ x: .5 + Math.cos(a) * rad / aspect, y: .5 + Math.sin(a) * rad, sx: R(.35, .55), sy: R(.35, .55), rot: R(0, Math.PI * 2), falloff: R(1, 1.8), pt: t, slot: i, mo: randMo(r) }));
      });
    } else if (kind === 'spiral') {
      // golden-angle spiral out from the centre: big soft points in the middle, smaller ones outside
      ts.forEach((t, i) => {
        const a = i * 2.39996 + R(-.15, .15), rad = .05 + .44 * Math.sqrt(t), s = .5 - .22 * t;
        pts.push(makePoint({ x: .5 + Math.cos(a) * rad / aspect * 1.25, y: .5 + Math.sin(a) * rad, sx: s * R(.9, 1.1), sy: s * R(.9, 1.1), rot: a, falloff: R(1, 1.5), pt: t, slot: i, mo: randMo(r) }));
      });
    } else if (kind === 'grid') {
      // an even grid with a little jitter; the palette runs corner to corner
      const cols = Math.max(1, Math.round(Math.sqrt(n * aspect))), rows = Math.ceil(n / cols), cells = [];
      for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) if (cells.length < n) cells.push([(i + .5) / cols, (j + .5) / rows]);
      cells.sort((a, b) => (a[0] + a[1]) - (b[0] + b[1]));
      cells.forEach(([cx, cy], i) => {
        const s = .62 / rows;
        pts.push(makePoint({ x: cx + R(-.04, .04) / cols, y: cy + R(-.04, .04) / rows, sx: s * aspect / cols * rows * R(.95, 1.15), sy: s * R(.95, 1.15), rot: 0, shape: 0, falloff: R(1, 1.4), pt: n > 1 ? i / (n - 1) : 0, slot: i, mo: randMo(r) }));
      });
    } else {
      const sh = ts.slice(); for (let i = sh.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [sh[i], sh[j]] = [sh[j], sh[i]]; }
      sh.forEach((t, i) => { const sx = R(.35, .72); pts.push(makePoint({ x: R(.08, .92), y: R(.08, .92), sx, sy: sx * R(.7, 1.35), rot: R(0, Math.PI * 2), falloff: R(.9, 1.8), pt: t, slot: i, mo: randMo(r) })); });
    }
    d.points = pts;
  }

  /* ── Seeded generator ── */
  function roll(seed, prev) {
    const r = M.mulberry32(seed); const R = (a, b) => a + (b - a) * r();
    const base = prev ? normalize(JSON.parse(JSON.stringify(prev))) : defaultDoc();
    const d = defaultDoc();
    Object.assign(d, { name: base.name, w: base.w, h: base.h, transparent: base.transparent, motion: base.motion, harmony: base.harmony, colorMode: base.colorMode, palette: base.palette });
    // Shuffle never touches effects: keep the current blur, glow, bands, grain, warp, global colour and vignette
    Object.assign(d, { blur: base.blur, glow: base.glow, bands: base.bands, grain: base.grain, warp: base.warp, adj: base.adj, vignette: base.vignette });
    d.seed = seed;
    const n = 3 + Math.floor(r() * 3);
    const baseH = r() * 360;
    const patterns = [[0, 30, -30, 60, -60], [0, 180, 30, 210, -30], [0, 120, 240, 60, 180], [0, 40, 80, 120, 160], [0, 150, 210, 20, -20]];
    const pat = patterns[Math.floor(r() * patterns.length)]; const spread = R(.6, 1.3);
    const Ls = Array.from({ length: n }, (_, i) => .42 + (.4 * i) / Math.max(1, n - 1));
    for (let i = Ls.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [Ls[i], Ls[j]] = [Ls[j], Ls[i]]; }
    for (let i = 0; i < n; i++) {
      const q = r();
      const H = M.wrapHue(baseH + pat[i % pat.length] * spread);
      const sx = R(.38, .8);
      d.points.push(makePoint({
        x: R(.08, .92), y: R(.08, .92), sx, sy: sx * R(.7, 1.35), rot: R(0, TAU),
        L: Ls[i], C: R(.1, .2), H, fill: r() < .22 ? (r() < .5 ? 1 : 2) : 0,
        L2: R(.4, .8), C2: R(.1, .2), H2: M.wrapHue(H + R(40, 120)), gAngle: R(0, TAU), gHard: R(.6, 1.2),
        falloff: R(.9, 2), shape: q < .06 ? 1 : q < .12 ? 2 : q < .18 ? 3 : 0, blend: r() < .1 ? 1 : 0,
        round: R(.2, .8), sides: 3 + Math.floor(r() * 5), star: r() < .5 ? 0 : R(.2, .6), slot: i, mo: randMo(r)
      }));
    }
    d.bg = M.lchToHex(R(.1, .17), R(.01, .045), baseH);
    d.blendPow = R(1.5, 3.1); d.contrast = R(.96, 1.2); r(); // r() keeps old seeds producing the same layout
    if (d.colorMode === 'palette') {
      // palette locked: new shapes and places, same colours
      const ts = d.points.map((_, i) => i / Math.max(1, d.points.length - 1));
      for (let i = ts.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [ts[i], ts[j]] = [ts[j], ts[i]]; }
      d.points.forEach((p, i) => { p.pt = ts[i]; });
      applyPalette(d); d.bg = paletteBackdrop(d);
    } else if (d.colorMode === 'wheel') {
      applyHarmony(d); if (d.harmony.mood !== 'none') applyMood(d, d.harmony.mood);
    }
    return d;
  }
  // Builds a built-in preset at the current canvas size. The seed fixes the layout, so it looks the same every time.
  function builtinDoc(b, o = {}) {
    const d = defaultDoc(), seed = o.seed != null ? o.seed : b.seed;
    Object.assign(d, { name: b.name, seed, w: o.w || doc.w, h: o.h || doc.h, motion: JSON.parse(JSON.stringify(doc.motion)), colorMode: 'palette' });
    d.harmony.on = false;
    const row = (GL_PALETTE_DATA[b.src] || []).find(r => r[0] === b.pal);
    if (row) Object.assign(d.palette, { name: row[0], source: SRC_NAMES[b.src], angle: row[1], anchors: GL_PAL.fromHexes(row[2].split(' ')), dark: true, flow: 0 });
    const r = M.mulberry32(seed);
    layoutPoints(d, b.layout, r);
    d.points.forEach(p => { p.id = 'b' + seed + '_' + p.slot; });
    applyPalette(d); d.bg = paletteBackdrop(d);
    d.blendPow = b.blend || 2.2; d.contrast = 1.06; d.vignette = b.vig != null ? b.vig : .25;
    if (b.blur) d.blur = { on: true, amount: b.blur };
    if (b.grain) { d.grain = Object.assign({}, d.grain, GRAIN_PRESETS[b.grain], { on: true, preset: b.grain }); delete d.grain.name; }
    if (b.glow) d.glow = Object.assign({}, d.glow, { on: true, intensity: b.glow });
    if (b.bands) d.bands = { on: true, steps: b.bands };
    return d;
  }

  // A new document from a mesh choice ({kind:"builtin", b} or {kind:"preset", state}), optionally recoloured by a palette item
  function meshDoc(m, pal, w, hh, seed) {
    let d;
    if (m.kind === 'builtin') d = builtinDoc(m.b, { w, h: hh, seed: seed != null ? seed : m.b.seed });
    else { d = normalize(JSON.parse(JSON.stringify(m.state))); d.w = w; d.h = hh; if (seed != null) d.seed = seed; }
    if (pal) {
      d.colorMode = 'palette'; d.harmony.on = false;
      Object.assign(d.palette, { name: pal.name, source: pal.source, angle: pal.angle, anchors: itemAnchors(pal), dark: true, interp: pal.interp === 'linear' ? 'linear' : 'smooth' });
      if (d.points.some(p => p.pt == null)) d.points.forEach((p, i) => { p.pt = d.points.length > 1 ? i / (d.points.length - 1) : 0; });
      applyPalette(d); d.bg = paletteBackdrop(d);
    }
    d.name = 'Untitled';
    return d;
  }

  /* ── Frame (what the renderer draws), incl. Motion evaluation ── */
  function inradius(v) {
    let cx = 0, cy = 0; v.forEach(p => { cx += p[0]; cy += p[1]; }); cx /= v.length; cy /= v.length;
    let m = 1e9;
    for (let i = 0; i < v.length; i++) {
      const a = v[i], b = v[(i + 1) % v.length], ex = b[0] - a[0], ey = b[1] - a[1];
      const t = clamp(((cx - a[0]) * ex + (cy - a[1]) * ey) / (ex * ex + ey * ey || 1), 0, 1);
      m = Math.min(m, Math.hypot(cx - a[0] - ex * t, cy - a[1] - ey * t));
    }
    return Math.max(.05, m);
  }
  /* ── Keyframes ──
     Each point can carry keys: { t (seconds), x, y, sx, sy, rot, opacity, ease, pad, damp }.
     A key's ease shapes the move from it to the next key. Pad is the keyframe padding (how long
     it eases in and out), damp is how quickly Spring settles. Movement still plays on top. */
  const KEY_PROPS = ['x', 'y', 'sx', 'sy', 'rot', 'opacity'];
  const KEY_EASES = [['smooth', 'Smooth'], ['linear', 'Linear'], ['in', 'Ease in'], ['out', 'Ease out'], ['spring', 'Spring'], ['bounce', 'Bounce'], ['hold', 'Hold']];
  function bezier1(x1, y1, x2, y2, u) {
    // cubic-bezier(x1,y1,x2,y2) like CSS: solve x(s)=u, return y(s)
    const bx = s => 3 * (1 - s) * (1 - s) * s * x1 + 3 * (1 - s) * s * s * x2 + s * s * s;
    const by = s => 3 * (1 - s) * (1 - s) * s * y1 + 3 * (1 - s) * s * s * y2 + s * s * s;
    let lo = 0, hi = 1, s = u;
    for (let i = 0; i < 24; i++) { const x = bx(s); if (Math.abs(x - u) < 1e-5) break; if (x < u) lo = s; else hi = s; s = (lo + hi) / 2; }
    return by(s);
  }
  function easeKey(k, u) {
    u = clamp(u, 0, 1); const p = .05 + .9 * (k.pad == null ? .5 : k.pad);
    switch (k.ease) {
      case 'linear': return u;
      case 'hold': return u >= 1 ? 1 : 0;
      case 'in': return bezier1(p, 0, 1, 1, u);
      case 'out': return bezier1(0, 0, 1 - p, 1, u);
      case 'spring': {
        const dmp = k.damp == null ? .5 : k.damp, rate = 3 + dmp * 9, f = x => 1 - Math.exp(-rate * x) * Math.cos(TAU * (1.6 - dmp * .8) * x);
        return f(u) + (1 - f(1)) * u * u * u;
      }
      case 'bounce': {
        const n = 7.5625, d1 = 2.75; let x = u;
        if (x < 1 / d1) return n * x * x;
        if (x < 2 / d1) return n * (x -= 1.5 / d1) * x + .75;
        if (x < 2.5 / d1) return n * (x -= 2.25 / d1) * x + .9375;
        return n * (x -= 2.625 / d1) * x + .984375;
      }
      default: return bezier1(p, 0, 1 - p, 1, u);
    }
  }
  // the keyed pose of a point at time t (null when it has no keys)
  function sampleKeys(p, t, m) {
    const ks = p.keys; if (!ks || !ks.length) return null;
    const pose = (a, b, u) => { const o = {}; KEY_PROPS.forEach(k => o[k] = a[k] + (b[k] - a[k]) * u); return o; };
    if (ks.length === 1) return pose(ks[0], ks[0], 0);
    const L = m.loop, first = ks[0], last = ks[ks.length - 1];
    if (t >= first.t && t <= last.t) {
      let i = 0; while (i < ks.length - 2 && t > ks[i + 1].t) i++;
      const a = ks[i], b = ks[i + 1], span = b.t - a.t;
      return pose(a, b, span > 1e-6 ? easeKey(a, (t - a.t) / span) : 1);
    }
    if (!m.keyLoop) return pose(t < first.t ? first : last, first, 0);
    // wrap from the last key round to the first, across the end of the clip, so the loop is seamless
    const span = L - last.t + first.t, el = t > last.t ? t - last.t : L - last.t + t;
    return pose(last, first, span > 1e-6 ? easeKey(last, el / span) : 1);
  }
  function frameFor(d, t = 0, opts = {}) {
    const mo = !!opts.motion, m = d.motion, phi = TAU * t / m.loop * (m.speed || 1), aspect = d.w / d.h, turn = t / m.loop;
    const flow = mo && d.colorMode === 'palette' && d.palette.flow > 0 ? d.palette.flow : 0;
    const points = d.points.map(p => {
      let { x, y, sx, sy, rot, H, H2, L, C, L2, C2 } = p, opacity = p.opacity;
      if (mo && p.keys && p.keys.length) ({ x, y, sx, sy, rot, opacity } = sampleKeys(p, t, m));
      if (flow) {
        // colour flow: the point's palette position bounces along the strip; whole passes per loop keep it seamless
        const pos = p.pt + 2 * flow * t / m.loop;
        const a = palSample(d, GL_PAL.bounce(pos)), b = palSample(d, GL_PAL.bounce(pos + d.palette.offB));
        ({ L, C, H } = a); L2 = b.L; C2 = b.C; H2 = b.H;
      }
      if (mo) {
        const q = p.mo, k = m.drift * q.amt;
        x += k * Math.cos(q.kx * phi + q.a) / aspect; y += k * Math.sin(q.ky * phi + q.b);
        sx *= 1 + m.pulse * Math.sin(phi + q.c); sy *= 1 + m.pulse * Math.sin(phi + q.c + .9);
        rot += m.sway * Math.PI / 180 * Math.sin(phi + q.a * .7);
        if (m.wander) { x += m.wander * q.amt * (.6 * Math.sin(2 * phi + q.b) + .4 * Math.sin(3 * phi + q.c)) / aspect; y += m.wander * q.amt * (.6 * Math.cos(2 * phi + q.a) + .4 * Math.sin(3 * phi + q.b * .5)); }
        if (m.wave) y += m.wave * Math.sin(phi - TAU * x);                       // a wave travelling across the canvas
        if (m.breathe) { const b = 1 + m.breathe * Math.sin(phi); sx *= b; sy *= b; }  // every point grows and shrinks together
        if (m.orbit) { const a = TAU * m.orbit * turn, dx = (x - .5) * aspect, dy = y - .5; x = .5 + (dx * Math.cos(a) - dy * Math.sin(a)) / aspect; y = .5 + dx * Math.sin(a) + dy * Math.cos(a); rot += a; }
        if (m.spin) rot += TAU * m.spin * turn;
        const hs = m.hueSwing * Math.sin(phi + q.c) + (m.hueCycle ? 360 * t / m.loop : 0);
        H += hs; H2 += hs;
      }
      const drawing = !GL_OUTPUT && ui.drawing && ui.drawing.id === p.id;
      const useCustom = p.shape === 4 && p.custom.verts.length >= 3 && (p.custom.closed || drawing);
      return {
        x, y, sx, sy, rot, falloff: p.falloff, opacity, on: p.on,
        shape: p.shape === 4 && !useCustom ? 0 : p.shape, blend: p.blend, round: p.round, sides: p.sides, star: p.star,
        fill: p.fill, gAngle: p.gAngle, gHard: p.gHard,
        labA: M.lchToLabMapped(L, C, M.wrapHue(H)), labB: M.lchToLabMapped(L2, C2, M.wrapHue(H2)),
        verts: useCustom ? p.custom.verts : null, inr: useCustom ? inradius(p.custom.verts) : .3
      };
    });
    return {
      points, bgLab: M.hexToLab(d.bg), transparent: opts.transparent != null ? opts.transparent : d.transparent,
      blendPow: d.blendPow, magnet: d.magnet, aspect, warp: d.warp, blur: d.blur,
      // Liquid flows and Bars slide in whole cycles per clip, so loops stay seamless
      liquid: Object.assign({}, d.liquid, { phase: mo ? TAU * d.liquid.speed * t / m.loop : 0 }),
      // Shimmer sweeps whole periods per clip, so the glint is back where it started when the loop wraps
      shimmer: Object.assign({}, d.shimmer, { phase: mo ? d.shimmer.speed * t / m.loop : d.shimmer.pos, tintRgb: M.hexToSrgb(d.shimmer.tint) || [1, 1, 1] }),
      bars: Object.assign({}, d.bars, { offsetNow: d.bars.offset + (mo ? d.bars.slide * Math.sin(TAU * d.bars.slideSpeed * t / m.loop) : 0) }),
      glow: Object.assign({}, d.glow, { tintRgb: M.hexToSrgb(d.glow.tint) || [1, 1, 1] }),
      adj: d.adj, contrast: d.contrast, bands: d.bands, vignette: d.vignette,
      floor: mo ? m.floor : 0, grain: d.grain, grainSeed: mo && m.grainMove ? Math.floor(t * m.grainFps) : 0,
      layers: d.layers || [], t, motion: mo, loop: m.loop, bgRgb: M.hexToSrgb(d.bg) || [0, 0, 0]
    };
  }

  // The Output window needs only the maths above (normalize, frameFor), not the editor
  if (GL_OUTPUT) return { output: true, frameFor, normalize, h };

  /* ── State ── */
  const prefs = Object.assign({ theme: null, accent: 0, accentHex: null, ws: 'studio', mode: 'still', tab: 'colour', launched: false, vecStyle: 'editable', vecPreview: false, open: {} }, store.get('gradientLab.ui.v2') || {});
  const ui = {
    mode: ['still', 'motion', 'vector'].includes(prefs.mode) ? prefs.mode : 'still', tab: prefs.tab, sel: null, zoom: 1, panX: 0, panY: 0,
    open: Object.assign({ colsource: true, point: true }, prefs.open2 || {}), makerView: prefs.makerView === 'gradient' ? 'gradient' : 'bars', mkTab: prefs.mkTab || 'wheel', mkRule: 'custom', mkSpread: .08, bw: 1, bh: 1, fit: 1, time: 0, playing: false, drawing: null, focus: false, vecStyle: prefs.vecStyle, vecPreview: prefs.vecPreview
  };
  let doc = normalize(store.get('gradientlab.session.v4') || roll(1024, null));
  if (!doc.points.length) doc = roll(1024, doc);
  ui.sel = doc.points[0] ? doc.points[0].id : null;
  const savePrefs = () => store.set('gradientLab.ui.v2', Object.assign(prefs, { mode: ui.mode, tab: ui.tab, vecStyle: ui.vecStyle, vecPreview: ui.vecPreview, open2: ui.open }));
  const selPt = () => doc.points.find(p => p.id === ui.sel) || null;

  /* ── History ── */
  let undoStack = [], redoStack = [], committed = JSON.stringify(doc), saveTimer, saveWarned = false;
  function commit() {
    const cur = JSON.stringify(doc);
    if (cur === committed) return;
    undoStack.push(committed); if (undoStack.length > 50) undoStack.shift();
    redoStack = []; committed = cur; updateUndo();
    clearTimeout(saveTimer); saveTimer = setTimeout(() => {
      if (!store.set('gradientlab.session.v4', doc) && !saveWarned) { saveWarned = true; toast('Autosave is off: this browser is not letting the app use storage.', 'warn'); }
      saveProject();
    }, 250);
  }
  /* Project files: each project autosaves as you work; the main menu lists them */
  const projectName = () => ((prefs.projectType === 'palette' ? doc.palette.name : doc.name) || 'Untitled').trim();
  function saveProject() {
    if (!prefs.currentProject) return Promise.resolve();
    noteTab(prefs.currentProject, { name: projectName(), type: prefs.projectType === 'palette' ? 'palette' : 'gradient', strip: projectStrip(doc) });
    return PROJ.put({ id: prefs.currentProject, type: prefs.projectType === 'palette' ? 'palette' : 'gradient', name: projectName(), openedAt: Date.now(), state: JSON.parse(JSON.stringify(doc)) }).catch(() => { });
  }
  function flushProject() { clearTimeout(saveTimer); store.set('gradientlab.session.v4', doc); return saveProject(); }
  let historyReset = false;   // a new or switched project starts with its own undo history
  function startProject(type) { prefs.currentProject = 'p' + Date.now().toString(36) + uid(); prefs.projectType = type; historyReset = true; savePrefs(); }
  function undo() { if (!undoStack.length) return; redoStack.push(committed); committed = undoStack.pop(); doc = normalize(JSON.parse(committed)); afterLoad(); store.set('gradientlab.session.v4', doc); saveProject(); }
  function redo() { if (!redoStack.length) return; undoStack.push(committed); committed = redoStack.pop(); doc = normalize(JSON.parse(committed)); afterLoad(); store.set('gradientlab.session.v4', doc); saveProject(); }
  function updateUndo() { $('#btnUndo').disabled = !undoStack.length; $('#btnRedo').disabled = !redoStack.length; }
  function loadDoc(d, keepSel) {
    doc = normalize(d);
    if (!keepSel || !selPt()) ui.sel = doc.points[0] ? doc.points[0].id : null;
    ui.drawing = null; afterLoad();
    // set the baseline after loading has settled, so a fresh tab opens with nothing to undo
    if (historyReset) { historyReset = false; undoStack = []; redoStack = []; committed = JSON.stringify(doc); updateUndo(); }
    commit();
    // the session copy must always match the open project, or a reload would save the wrong canvas into it
    clearTimeout(saveTimer); store.set('gradientlab.session.v4', doc);
  }
  function afterLoad() {
    if (!selPt()) ui.sel = doc.points[0] ? doc.points[0].id : null;
    ui.drawing = null; $('#modebar').hidden = true;
    clampTime(); applyPose(); refreshAll(); if (ui.kfOpen) renderKeyDock();
  }

  /* ── Toasts ── */
  function toast(msg, kind) {
    const t = h('div', { class: 'toast' + (kind ? ' ' + kind : '') }, msg);
    $('#toasts').append(t); setTimeout(() => t.remove(), 3200);
  }

  /* ── Renderer ── */
  const view = $('#view'), board = $('#board'), stage = $('#stage'), overlay = $('#overlay');
  let R = null;
  try { R = GL_RENDER.create(view); } catch (e) { console.error(e); }
  if (!R) {
    stage.append(h('div', { class: 'fatal' }, h('div', {}, h('h3', {}, 'Gradient Lab needs WebGL2'), h('p', {}, 'This browser or GPU did not give the app a WebGL2 context. Try a current Chrome, Safari or Firefox, and check that hardware acceleration is on.'))));
  }
  let dirty = false;
  function requestRender() { if (!dirty && R) { dirty = true; requestAnimationFrame(renderNow); } }
  function previewSize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    let w = ui.bw * dpr, hh = ui.bh * dpr;
    const cap = Math.min(2400, Math.max(doc.w, doc.h), R ? R.maxSize : 4096);
    const s = Math.min(1, cap / Math.max(w, hh));
    w = Math.max(16, Math.round(w * s)); hh = Math.max(16, Math.round(hh * s));
    return [w, hh];
  }
  function renderNow() {
    dirty = false; if (!R) return;
    const [w, hh] = previewSize();
    if (view.width !== w || view.height !== hh) { view.width = w; view.height = hh; }
    try { R.render(frameFor(ui.previewDoc || doc, ui.time, { motion: ui.mode === 'motion' }), w, hh); }
    catch (e) { console.error(e); }
    outNote();
  }

  GL_LAYERS.onReady(() => { requestRender(); if (selLayer()) drawOverlay(); });
  /* ── Output: a clean live feed for screens, capture and NDI ──
     Output windows (and the desktop app's NDI sender) listen on a BroadcastChannel. They say hello and
     ping every second; while one is listening, the editor sends the doc whenever it changes, plus the
     play clock, so the output can run the animation itself between messages. */
  const outBus = 'BroadcastChannel' in window ? new BroadcastChannel('gradientlab-output') : null;
  let outSeen = 0, outDoc = '', outKey = '', outClock = 0;
  const outLive = () => Date.now() - outSeen < 3500;
  if (outBus) outBus.onmessage = e => {
    const m = e.data || {};
    if (m.type !== 'hello' && m.type !== 'ping') return;
    const fresh = m.type === 'hello' || !outLive();
    outSeen = Date.now(); outDot();
    if (fresh) outNote(true);
  };
  function outNote(force) {
    if (!outBus || !outLive()) return;
    const motion = ui.mode === 'motion', playing = motion && ui.playing, now = Date.now();
    const s = JSON.stringify(doc), key = motion + '|' + playing + '|' + (playing ? '' : ui.time.toFixed(4));
    if (!force && s === outDoc && key === outKey && !(playing && now - outClock > 1000)) return;
    const msg = { type: 'state', motion, playing, time: ui.time, at: now };
    if (force || s !== outDoc) msg.doc = s;
    outDoc = s; outKey = key; outClock = now;
    outBus.postMessage(msg);
  }
  function outDot() { const d = $('#btnOutput .out-dot'); if (d) d.hidden = !outLive(); }
  setInterval(outDot, 2000);
  function openOutputWindow() {
    const D = window.glDesktop;
    if (D && D.openOutput) { D.openOutput(); return; }
    const w = window.open(location.pathname + '?output', 'gradientlab-output', 'popup,width=960,height=540');
    if (!w) toast('The browser blocked the output window. Allow pop-ups for this site, then try again.', 'warn');
  }
  let ndiPaint = null, ndiState = { on: false };
  if (window.glDesktop && window.glDesktop.onNdiStatus) window.glDesktop.onNdiStatus(s => { ndiState = s || { on: false }; const b = $('#btnOutput'); if (b) b.classList.toggle('ndi-on', !!ndiState.on); if (ndiPaint) ndiPaint(ndiState); });
  // Output › Start NDI in the desktop menu starts with the last settings used
  if (window.glDesktop && window.glDesktop.onNdiStartRequest) window.glDesktop.onNdiStartRequest(() => window.glDesktop.ndiStart(Object.assign({ name: 'Gradient Lab', res: '1080', fps: 30 }, prefs.ndi || {})));
  function openOutputPop(anchor) {
    anchor = anchor && anchor.isConnected ? anchor : $('#btnOutput');
    const D = window.glDesktop;
    const parts = [
      h('div', { class: 'psec' }, h('div', { class: 'proj-head' }, 'Output')),
      sec('Output window',
        h('button', { class: 'btn sm', onclick: () => { closePop(); openOutputWindow(); } }, 'Open output window'),
        h('div', { class: 'hint' }, outLive() ? 'An output is open and following this canvas.' : 'No output is open.'),
        TIP('A clean copy of the canvas with no handles or panels. It follows your edits and playback live. Drag it to a projector and double-click it for full screen', D ? '.' : ', or capture it with NDI Scan Converter (free in NDI Tools).'))
    ];
    if (D && D.ndiStart) {
      const N = Object.assign({ name: 'Gradient Lab', res: '1080', fps: 30 }, prefs.ndi || {});
      const nameIn = h('input', { class: 'txt', value: N.name, 'aria-label': 'NDI source name', spellcheck: 'false', maxlength: 60 });
      nameIn.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Enter') nameIn.blur(); });
      const resSel = h('select', { class: 'sel-ctl', 'aria-label': 'NDI resolution' }, [['720', 'HD 720p'], ['1080', 'Full HD 1080p'], ['2160', '4K UHD 2160p'], ['canvas', 'Canvas size']].map(([v, l]) => h('option', { value: v }, l)));
      const fpsSel = h('select', { class: 'sel-ctl', 'aria-label': 'NDI frame rate' }, [24, 25, 30, 50, 60].map(v => h('option', { value: v }, v + ' fps')));
      resSel.value = N.res; fpsSel.value = String(N.fps);
      const go = h('button', { class: 'btn sm primary' });
      const status = h('div', { class: 'hint ndi-status' });
      const save = () => { N.name = nameIn.value.trim() || 'Gradient Lab'; N.res = resSel.value; N.fps = +fpsSel.value; prefs.ndi = Object.assign({}, N); savePrefs(); };
      ndiPaint = s => {
        if (!go.isConnected) { ndiPaint = null; return; }
        go.textContent = s.on ? 'Stop NDI' : 'Start NDI'; go.classList.toggle('primary', !s.on);
        status.classList.toggle('on', !!s.on);
        status.textContent = s.error ? 'NDI problem: ' + s.error
          : s.on ? `Sending “${s.name}” · ${s.w ? s.w + '×' + s.h + ' · ' : ''}${s.fps} fps · ${s.receivers ? s.receivers + (s.receivers === 1 ? ' receiver' : ' receivers') : 'no receivers yet'}`
          : 'Not sending.';
      };
      go.onclick = () => { save(); if (ndiState.on) D.ndiStop(); else D.ndiStart(Object.assign({}, N)); };
      [nameIn, resSel, fpsSel].forEach(el => el.addEventListener('change', () => { save(); if (ndiState.on) D.ndiStart(Object.assign({}, N)); }));
      parts.push(sec('NDI',
        h('div', { class: 'field' }, h('label', {}, 'Source name'), nameIn),
        h('div', { class: 'row' }, resSel, fpsSel),
        go, status,
        TIP('Sends the canvas as an NDI source on your network, with transparency when the backdrop is off. In ProPresenter, add it as a live video input. The sender keeps running when this menu is closed.')));
    } else {
      parts.push(sec('NDI', h('div', { class: 'hint' }, 'Native NDI is in the Gradient Lab desktop app. In the browser, open the output window and capture it with NDI Scan Converter.')));
    }
    openPop(anchor, parts, 'pop-output');
    if (ndiPaint) ndiPaint(ndiState);   // paint once the menu is on the page
  }

  /* ── Board layout, zoom, pan ── */
  function layoutBoard() {
    const st = stage.getBoundingClientRect();
    const pad = ui.focus ? 0 : Math.min(48, st.width * .06);
    ui.fit = Math.max(.0001, Math.min((st.width - pad * 2) / doc.w, (st.height - pad * 2) / doc.h));
    const s = ui.fit * ui.zoom;
    ui.bw = doc.w * s; ui.bh = doc.h * s;
    board.style.width = ui.bw + 'px'; board.style.height = ui.bh + 'px';
    board.style.left = ((st.width - ui.bw) / 2 + ui.panX) + 'px'; board.style.top = ((st.height - ui.bh) / 2 + ui.panY) + 'px';
    board.classList.toggle('transparent', doc.transparent);
    overlay.setAttribute('viewBox', `0 0 ${ui.bw} ${ui.bh}`);
    $('#zVal').textContent = Math.round(ui.zoom * 100) + '%';
    drawOverlay(); requestRender();
  }
  function setZoom(z, cx, cy) {
    z = clamp(z, .25, 4);
    const st = stage.getBoundingClientRect();
    if (cx == null) { cx = st.width / 2; cy = st.height / 2; }
    const bl = (st.width - ui.bw) / 2 + ui.panX, bt = (st.height - ui.bh) / 2 + ui.panY;
    const fx = (cx - bl) / ui.bw, fy = (cy - bt) / ui.bh;
    ui.zoom = z;
    const nbw = doc.w * ui.fit * z, nbh = doc.h * ui.fit * z;
    ui.panX = cx - fx * nbw - (st.width - nbw) / 2; ui.panY = cy - fy * nbh - (st.height - nbh) / 2;
    layoutBoard();
  }
  function fitView() { ui.zoom = 1; ui.panX = ui.panY = 0; layoutBoard(); }
  new ResizeObserver(() => layoutBoard()).observe(stage);
  stage.addEventListener('wheel', e => {
    e.preventDefault();
    const st = stage.getBoundingClientRect();
    if (e.ctrlKey || e.metaKey || Math.abs(e.deltaY) > Math.abs(e.deltaX)) setZoom(ui.zoom * Math.exp(-e.deltaY * .0015), e.clientX - st.left, e.clientY - st.top);
    else { ui.panX -= e.deltaX; layoutBoard(); }
  }, { passive: false });
  $('#zIn').onclick = () => setZoom(ui.zoom * 1.25);
  $('#zOut').onclick = () => setZoom(ui.zoom / 1.25);
  $('#zFit').onclick = fitView;

  /* ── Geometry helpers (board px ↔ point-local) ── */
  function toLocal(p, X, Y) {
    const dx = X - p.x * ui.bw, dy = Y - p.y * ui.bh, c = Math.cos(p.rot), s = Math.sin(p.rot);
    return [(c * dx + s * dy) / (p.sx * ui.bh), (-s * dx + c * dy) / (p.sy * ui.bh)];
  }
  function fromLocal(p, qx, qy) {
    const lx = qx * p.sx * ui.bh, ly = qy * p.sy * ui.bh, c = Math.cos(p.rot), s = Math.sin(p.rot);
    return [p.x * ui.bw + c * lx - s * ly, p.y * ui.bh + s * lx + c * ly];
  }
  function localOutline(p) {
    if (p.shape === 3) {
      const n = p.sides, sec = TAU / n, ri = (1 - p.star) * Math.cos(sec / 2) + p.star * .06, out = [];
      for (let i = 0; i < n; i++) {
        const a = -Math.PI / 2 + i * sec; out.push([Math.cos(a), Math.sin(a)]);
        out.push([ri * Math.cos(a + sec / 2), ri * Math.sin(a + sec / 2)]);
      }
      return out;
    }
    if (p.shape === 4 && p.custom.verts.length >= 3) return p.custom.verts;
    const n = p.shape === 1 ? 2 + (1 - p.round) * 22 : 2, out = [];
    for (let i = 0; i < 72; i++) {
      const t = i / 72 * TAU, c = Math.cos(t), s = Math.sin(t);
      out.push([Math.sign(c) * Math.pow(Math.abs(c), 2 / n), Math.sign(s) * Math.pow(Math.abs(s), 2 / n)]);
    }
    return out;
  }
  const pathOf = (pts, close = true) => pts.map((q, i) => (i ? 'L' : 'M') + q[0].toFixed(1) + ' ' + q[1].toFixed(1)).join('') + (close ? 'Z' : '');
  const cl = (v, max) => clamp(v, 8, max - 8);
  const ptHex = p => M.lchToHex(p.L, p.C, p.H);

  /* ── Overlay ── */
  function drawOverlay() {
    const bw = ui.bw, bh = ui.bh; let s = '';
    const hideHandles = ui.mode === 'motion' && ui.playing;
    if (doc.warp.on) {
      const w = doc.warp;
      if (w.mode === 'grid') {
        const N = w.gridLines, P = (i, j) => { const g = w.gridPoints[j * N + i]; return [(i / (N - 1) + g.dx) * bw, (j / (N - 1) + g.dy) * bh]; };
        s += '<g class="ov-grid">';
        for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
          const a = P(i, j);
          if (i < N - 1) { const b = P(i + 1, j); s += `<line x1="${a[0]}" y1="${a[1]}" x2="${b[0]}" y2="${b[1]}"/>`; }
          if (j < N - 1) { const b = P(i, j + 1); s += `<line x1="${a[0]}" y1="${a[1]}" x2="${b[0]}" y2="${b[1]}"/>`; }
        }
        s += '</g>';
        for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const a = P(i, j); s += `<circle class="ov-gpt" data-h="gpt" data-k="${j * N + i}" cx="${a[0]}" cy="${a[1]}" r="6"><title>Drag to bend · right-click to reset</title></circle>`; }
      } else {
        w.pins.forEach((p, k) => {
          const ox = p.ox * bw, oy = p.oy * bh, dx = (p.ox + p.dx) * bw, dy = (p.oy + p.dy) * bh;
          s += `<circle class="ov-dash" cx="${dx}" cy="${dy}" r="${p.radius * bh}"/><line class="ov-axis" x1="${ox}" y1="${oy}" x2="${dx}" y2="${dy}"/><circle cx="${ox}" cy="${oy}" r="2.5" fill="#fff"/>`;
          s += `<circle class="ov-pin" data-h="pin" data-k="${k}" cx="${dx}" cy="${dy}" r="7"><title>Drag to push · right-click to delete</title></circle>`;
        });
      }
      overlay.innerHTML = s; return;
    }
    if (hideHandles) { overlay.innerHTML = ''; return; }
    const SL = selLayer();
    if (SL) {
      // the selected text layer: its box, a move handle and a rotate handle (textures cover the canvas, so none)
      if (SL.type === 'text') {
        const b = GL_LAYERS.bounds(SL, doc.w, doc.h), cx = SL.x * bw, cy = SL.y * bh, W = b.w * bw, H = b.h * bh, deg = SL.rot * 180 / Math.PI;
        s += `<g class="ov-layer" transform="translate(${cx} ${cy}) rotate(${deg})">`;
        if (!b.full) s += `<rect class="ov-lbox" data-h="lyr" x="${-(b.ax != null ? b.ax : .5) * W}" y="${-H / 2}" width="${W}" height="${H}"><title>Drag to move</title></rect>`;
        const rh = (b.full ? 34 : H / 2 + 26);
        s += `<line class="ov-axis" x1="0" y1="${-rh + 8}" x2="0" y2="${b.full ? 0 : -H / 2}"/><circle class="ov-grip" data-h="lyrrot" cx="0" cy="${-rh}" r="6"><title>Drag to rotate · Shift snaps</title></circle>`;
        s += `<circle class="ov-lmove" data-h="lyr" cx="0" cy="0" r="8"><title>Drag to move</title></circle></g>`;
      }
      overlay.innerHTML = s; return;
    }
    const p = selPt();
    if (p && ui.drawing && ui.drawing.id === p.id) {
      const vs = p.custom.verts.map(v => fromLocal(p, v[0], v[1]));
      if (vs.length) s += `<path class="ov-outline" d="${pathOf(vs, false)}"/>`;
      vs.forEach((v, k) => { s += `<circle class="ov-vert${k === 0 && vs.length >= 3 ? ' closer' : ''}" data-h="vert" data-k="${k}" cx="${v[0]}" cy="${v[1]}" r="${k === 0 ? 7 : 6}"><title>${k === 0 && vs.length >= 3 ? 'Drag to move · click to close the shape' : 'Drag to move'}</title></circle>`; });
      const c = fromLocal(p, 0, 0); s += `<circle cx="${c[0]}" cy="${c[1]}" r="3" fill="#fff" opacity=".6" pointer-events="none"/>`;
      overlay.innerHTML = s; return;
    }
    overlay.classList.toggle('gz-off', !!ui.gizmoOff);
    const gb = ui.tool === 'transform' ? groupBox() : null;
    if (gb) {
      const { l, t, r, b, cx } = gb;
      s += `<rect class="ov-gbox" x="${l}" y="${t}" width="${r - l}" height="${b - t}"/><line class="ov-axis" x1="${cx}" y1="${t}" x2="${cx}" y2="${t - 26}"/>`;
      const hs = [['tl', l, t], ['t', cx, t], ['tr', r, t], ['r', r, (t + b) / 2], ['br', r, b], ['b', cx, b], ['bl', l, b], ['l', l, (t + b) / 2]];
      hs.forEach(([g, x, y]) => { s += `<rect class="ov-ghandle" data-h="gbox" data-g="${g}" x="${x - 5}" y="${y - 5}" width="10" height="10" rx="2"><title>Scale</title></rect>`; });
      s += `<circle class="ov-grip rot" data-h="gbox" data-g="rot" cx="${cx}" cy="${t - 26}" r="7"><title>Rotate all</title></circle>`;
    }
    if (p && p.on && !gb) {
      s += '<g class="ov-gizmo">';
      if (p.shape === 2) {
        const L = (bw + bh) * 2, a1 = fromLocal(p, -L / (p.sx * bh), -1), b1 = fromLocal(p, L / (p.sx * bh), -1), a2 = fromLocal(p, -L / (p.sx * bh), 1), b2 = fromLocal(p, L / (p.sx * bh), 1);
        s += `<path class="ov-outline" d="M${a1}L${b1}M${a2}L${b2}"/>`;
      } else {
        const loc = localOutline(p);
        s += `<path class="ov-outline" d="${pathOf(loc.map(q => fromLocal(p, q[0], q[1])))}"/>`;
        const k = 1 - Math.pow(.5, 1 / p.falloff);
        if (p.shape !== 4) s += `<path class="ov-dash" d="${pathOf(loc.map(q => fromLocal(p, q[0] * k, q[1] * k)))}"/>`;
      }
      if (p.fill === 1) {
        const dx = Math.cos(p.gAngle), dy = Math.sin(p.gAngle), a = fromLocal(p, -dx, -dy), b = fromLocal(p, dx, dy);
        s += `<line class="ov-axis" x1="${a[0]}" y1="${a[1]}" x2="${b[0]}" y2="${b[1]}"/><circle cx="${a[0]}" cy="${a[1]}" r="4" fill="${ptHex(p)}" stroke="#fff"/><circle cx="${b[0]}" cy="${b[1]}" r="4" fill="${M.lchToHex(p.L2, p.C2, p.H2)}" stroke="#fff"/>`;
      }
      if (p.shape === 4 && p.custom.closed) p.custom.verts.forEach((v, k) => { const q = fromLocal(p, v[0], v[1]); s += `<circle class="ov-vert" data-h="vert" data-k="${k}" cx="${q[0]}" cy="${q[1]}" r="5"/>`; });
      // grips
      const kf = 1 - Math.pow(.5, 1 / p.falloff);
      // width grips on the left and right, height grips on the top and bottom
      const grips = [['w', fromLocal(p, 1, 0)], ['w2', fromLocal(p, -1, 0)], ['h', fromLocal(p, 0, -1)], ['h2', fromLocal(p, 0, 1)], ['u', fromLocal(p, .7071, .7071)], ['f', fromLocal(p, -kf * .999, 0)]];
      const top = fromLocal(p, 0, -1), c0 = fromLocal(p, 0, 0), len = Math.hypot(top[0] - c0[0], top[1] - c0[1]) || 1;
      const rp = [top[0] + (top[0] - c0[0]) / len * 26, top[1] + (top[1] - c0[1]) / len * 26];
      s += `<line class="ov-axis" x1="${cl(top[0], bw)}" y1="${cl(top[1], bh)}" x2="${cl(rp[0], bw)}" y2="${cl(rp[1], bh)}"/>`;
      grips.push(['r', rp]);
      for (const [g, q] of grips) {
        const x = cl(q[0], bw), y = cl(q[1], bh);
        const cls = g === 'r' ? 'ov-grip rot' : g === 'f' ? 'ov-grip fall' : 'ov-grip';
        s += `<g data-h="grip" data-g="${g}"><title>${{ w: 'Width', w2: 'Width', h: 'Height', h2: 'Height', u: 'Scale', r: 'Rotate', f: 'Falloff' }[g]}</title><circle class="${cls}" cx="${x}" cy="${y}" r="7"/>${g === 'f' ? '' : `<text class="ov-glabel" x="${x}" y="${y}">${g[0]}</text>`}</g>`;
      }
      s += '</g>';
    }
    doc.points.forEach((q, i) => {
      const x = cl(q.x * bw, bw), y = cl(q.y * bh, bh);
      s += `<g class="ov-pt${q.id === ui.sel ? ' sel' : ''}" data-h="pt" data-id="${q.id}" opacity="${q.on ? 1 : .45}"><circle cx="${x}" cy="${y}" r="11" fill="${ptHex(q)}"/><text x="${x}" y="${y}">${i + 1}</text></g>`;
    });
    overlay.innerHTML = s;
  }

  /* ── Canvas toolbar ──
     Move (V): drag points and grips · Hand (H): pan anywhere · Gradient (G): drag on the canvas to
     draw a new point, sized as you drag; hold or use the arrow to pick its shape · Transform (T):
     move, scale and rotate every point together · Warp pins (W): drop pins and push the gradient ·
     Zoom (Z): click to zoom in, Alt-click to zoom out. */
  const TOOL_ICONS = {
    move: '<path d="M5 3.5 18.5 11l-6 1.6-2.4 6z"/>',
    hand: '<path d="M8 13V6a1.5 1.5 0 0 1 3 0v5"/><path d="M11 11V4.5a1.5 1.5 0 0 1 3 0V11"/><path d="M14 11V6a1.5 1.5 0 0 1 3 0v8a6 6 0 0 1-6 6h-.8a6 6 0 0 1-4.9-2.6L3.6 14a1.5 1.5 0 0 1 2.5-1.7L8 15"/>',
    transform: '<rect x="5" y="5" width="14" height="14" rx="1" stroke-dasharray="2.5 2.5"/><rect x="3" y="3" width="4" height="4" rx="1"/><rect x="17" y="3" width="4" height="4" rx="1"/><rect x="3" y="17" width="4" height="4" rx="1"/><rect x="17" y="17" width="4" height="4" rx="1"/>',
    pins: '<path d="M12 21s-6-5.4-6-10.5a6 6 0 0 1 12 0C18 15.6 12 21 12 21z"/><circle cx="12" cy="10.5" r="2.2"/>',
    zoom: '<circle cx="10.5" cy="10.5" r="6"/><path d="m15 15 5 5M8 10.5h5M10.5 8v5"/>'
  };
  const SHAPE_TOOLS = [[0, 'Ellipse', '<ellipse cx="12" cy="12" rx="8" ry="6.5"/>'], [1, 'Box', '<rect x="4.5" y="5.5" width="15" height="13" rx="3.5"/>'],
    [2, 'Band', '<path d="M3 8.5h18M3 15.5h18"/>'], [3, 'Polygon', '<path d="m12 3.5 8 5.8-3 9.2H7l-3-9.2z"/>'], [5, 'Ring', '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="4"/>'],
    [4, 'Pen (custom shape)', '<path d="M4 20 6 14 16 4l4 4-10 10z"/><path d="m14 6 4 4"/>']];
  ui.tool = 'move'; ui.shapeTool = 0;
  let shapeHoldT = null, shapeHeld = false;
  const svgI = d => `<svg class="i" viewBox="0 0 24 24">${d}</svg>`;
  function setTool(t) {
    if (ui.drawing && t !== 'shape') cancelDraw();
    ui.tool = t; stage.dataset.tool = t;
    if (t === 'pins' && !(doc.warp.on && doc.warp.mode === 'pins')) {
      doc.warp.on = true; doc.warp.mode = 'pins'; changed(true); commit();
      toast('Warp pins: click the canvas to drop a pin, then drag it to push the gradient.');
    }
    renderToolbar(); drawOverlay();
  }
  function shapeFlyout(anchor) {
    // always drop down from the live button (the toolbar may have been redrawn since the press)
    anchor = $('#toolbar [data-t="shape"]') || anchor;
    const item = ([v, label, icon]) => h('button', { class: 'menu-item tool-item' + (ui.shapeTool === v ? ' on' : ''), role: 'menuitemradio', 'aria-checked': String(ui.shapeTool === v), onclick: () => { closePop(); ui.shapeTool = v; setTool('shape'); } },
      h('span', { class: 'ti', html: svgI(icon) }), h('span', {}, label));
    openPop(anchor, [h('div', { class: 'menu', role: 'menu', 'aria-label': 'Gradient shape' }, h('div', { class: 'menu-label' }, 'Draw a gradient point'), ...SHAPE_TOOLS.map(item))]);
  }
  function renderToolbar() {
    const bar = $('#toolbar'); bar.innerHTML = '';
    const btn = (t, label, key, icon, extra) => {
      const b = h('button', { class: 'tool' + (ui.tool === t ? ' on' : ''), 'data-t': t, 'aria-pressed': String(ui.tool === t), title: `${label} (${key})`, 'aria-label': `${label} (${key})`, html: svgI(icon) + (extra || '') });
      b.addEventListener('click', () => setTool(t));
      return b;
    };
    const cur = SHAPE_TOOLS.find(s => s[0] === ui.shapeTool) || SHAPE_TOOLS[0];
    const shapeBtn = btn('shape', `Gradient: ${cur[1]}`, 'G', cur[2], '<i class="tool-more"></i>');
    // a click picks the tool; press and hold, right-click, or a second click drops down the shape list
    shapeBtn.addEventListener('pointerdown', e => {
      if (e.button !== 0) return;
      shapeHeld = false; clearTimeout(shapeHoldT);
      shapeHoldT = setTimeout(() => { shapeHeld = true; shapeFlyout(shapeBtn); }, 380);
    });
    ['pointerup', 'pointerleave', 'pointercancel'].forEach(ev => shapeBtn.addEventListener(ev, () => clearTimeout(shapeHoldT)));
    // clicking it again while it's already the active tool also drops the list down
    shapeBtn.addEventListener('click', e => {
      if (shapeHeld) { e.stopImmediatePropagation(); e.preventDefault(); shapeHeld = false; return; }
      if (ui.tool === 'shape') { e.stopImmediatePropagation(); e.preventDefault(); if (pop) closePop(); else shapeFlyout(shapeBtn); }
    }, true);
    shapeBtn.addEventListener('contextmenu', e => { e.preventDefault(); clearTimeout(shapeHoldT); shapeFlyout(shapeBtn); });
    bar.append(btn('move', 'Move', 'V', TOOL_ICONS.move), btn('hand', 'Hand', 'H', TOOL_ICONS.hand), h('span', { class: 'tool-sep' }), shapeBtn,
      btn('transform', 'Transform all points', 'T', TOOL_ICONS.transform), btn('pins', 'Warp pins', 'W', TOOL_ICONS.pins), h('span', { class: 'tool-sep' }), btn('zoom', 'Zoom', 'Z', TOOL_ICONS.zoom));
    // Motion: one-press keyframing for the selected point
    if (ui.mode === 'motion') {
      const kb = h('button', { class: 'tool tool-key', title: 'Add a keyframe for the selected point (K)', 'aria-label': 'Add a keyframe for the selected point (K)', html: '<svg class="i" viewBox="0 0 24 24"><path d="M12 3 21 12 12 21 3 12z"/><path d="M12 9v6M9 12h6"/></svg>' });
      kb.addEventListener('click', () => keyAndStep());
      bar.append(h('span', { class: 'tool-sep' }), kb);
    }
  }
  // bounding box of every visible point (board px), for the Transform tool
  function groupBox() {
    const pts = doc.points.filter(q => q.on); if (!pts.length) return null;
    let l = 1e9, t = 1e9, r = -1e9, b = -1e9;
    // bands run forever, so only their thickness counts; the box stays on the canvas so its handles can be reached
    pts.forEach(q => { const cx = q.x * ui.bw, cy = q.y * ui.bh, ext = (q.shape === 2 ? q.sy : Math.max(q.sx, q.sy)) * ui.bh; l = Math.min(l, cx - ext); r = Math.max(r, cx + ext); t = Math.min(t, cy - ext); b = Math.max(b, cy + ext); });
    l = Math.max(l, 0); t = Math.max(t, 0); r = Math.min(r, ui.bw); b = Math.min(b, ui.bh);
    if (r - l < 12) { const c = (l + r) / 2; l = c - 6; r = c + 6; }
    if (b - t < 12) { const c = (t + b) / 2; t = c - 6; b = c + 6; }
    return { l, t, r, b, cx: (l + r) / 2, cy: (t + b) / 2 };
  }
  function newPointAt(x, y, shape) {
    const s = selPt();
    const H = s ? M.wrapHue(s.H + 65) : Math.random() * 360;
    const p = makePoint({ x, y, sx: .01, sy: .01, shape, H, H2: M.wrapHue(H + 60), L: s ? s.L : .7, C: s ? s.C : .15, slot: doc.points.length, falloff: shape === 5 ? 1.2 : 1.6 });
    if (shape === 2) p.sy = .01;
    doc.points.push(p); ui.sel = p.id; ui.gizmoOff = false; applyColour(doc);
    return p;
  }

  /* ── Canvas interaction ── */
  function boardXY(e) { const r = board.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; }
  function inBoard(X, Y) { return X >= 0 && Y >= 0 && X <= ui.bw && Y <= ui.bh; }
  let drag = null;
  stage.addEventListener('pointerdown', e => {
    if (e.button !== 0 && e.button !== 1) return;
    if (e.target.closest('.zoom-pill, .modebar, .toolbar')) return;
    const hEl = e.target.closest('[data-h]');
    const [X, Y] = boardXY(e);
    try { stage.setPointerCapture(e.pointerId); } catch { }
    const tool = ui.tool;
    if (e.button === 1 || tool === 'hand') { drag = { type: 'pan', x0: e.clientX, y0: e.clientY, px: ui.panX, py: ui.panY, moved: false, X, Y, hand: true }; e.preventDefault(); return; }
    if (tool === 'zoom') { drag = null; const st = stage.getBoundingClientRect(); setZoom(ui.zoom * (e.altKey || e.shiftKey ? 1 / 1.5 : 1.5), e.clientX - st.left, e.clientY - st.top); return; }
    if (tool === 'transform') {
      const box = groupBox();
      if (hEl && hEl.dataset.h === 'gbox' && box) {
        drag = { type: 'gbox', g: hEl.dataset.g, box, X0: X, Y0: Y, snap: doc.points.map(q => ({ x: q.x, y: q.y, sx: q.sx, sy: q.sy, rot: q.rot })) };
        e.preventDefault(); return;
      }
      if (box && X >= box.l && X <= box.r && Y >= box.t && Y <= box.b) {
        drag = { type: 'gbox', g: 'move', box, X0: X, Y0: Y, snap: doc.points.map(q => ({ x: q.x, y: q.y, sx: q.sx, sy: q.sy, rot: q.rot })) };
        e.preventDefault(); return;
      }
      drag = { type: 'pan', x0: e.clientX, y0: e.clientY, px: ui.panX, py: ui.panY, moved: false, X, Y }; return;
    }
    if (tool === 'shape' && doc.warp.on && !hEl) { toast('Warp is on. Turn it off in Effects to draw points.'); drag = null; return; }
    // with the Gradient tool, pressing on any existing handle (a numbered point, a grip, a corner) moves it;
    // only empty canvas draws a new point
    if (tool === 'shape' && !ui.drawing && inBoard(X, Y) && !hEl && !doc.warp.on) {
      if (doc.points.length >= 16) { toast('16 points is the limit. Delete one to draw another.'); return; }
      const p = newPointAt(X / ui.bw, Y / ui.bh, ui.shapeTool);
      drag = { type: 'create', id: p.id, X0: X, Y0: Y, moved: false };
      renderLayers(); drawOverlay(); requestRender(); e.preventDefault(); return;
    }
    if (hEl && e.button === 0 && (hEl.dataset.h === 'lyr' || hEl.dataset.h === 'lyrrot') && selLayer()) {
      const L = selLayer();
      drag = hEl.dataset.h === 'lyr' ? { type: 'lyr', ox: X - L.x * ui.bw, oy: Y - L.y * ui.bh } : { type: 'lyrrot' };
      e.preventDefault(); return;
    }
    if (hEl && e.button === 0) {
      const type = hEl.dataset.h;
      if (type === 'pt') {
        const id = hEl.dataset.id; const changed = ui.sel !== id || !!ui.lsel; ui.sel = id; ui.lsel = null; ui.gizmoOff = false;
        const p = selPt(); drag = { type, ox: X - p.x * ui.bw, oy: Y - p.y * ui.bh };
        if (changed) { renderLayers(); buildInspector(); }
        drawOverlay();
      } else if (type === 'grip') {
        const p = selPt(); drag = { type, g: hEl.dataset.g, sx0: p.sx, sy0: p.sy, d0: Math.hypot(X - p.x * ui.bw, Y - p.y * ui.bh) || 1 };
      } else drag = { type, k: +hEl.dataset.k };
      e.preventDefault(); return;
    }
    drag = { type: 'pan', x0: e.clientX, y0: e.clientY, px: ui.panX, py: ui.panY, moved: false, X, Y, noPan: !!ui.drawing };
  });
  stage.addEventListener('pointermove', e => {
    if (!drag) return;
    const [X, Y] = boardXY(e), p = selPt();
    switch (drag.type) {
      case 'pan': {
        const dx = e.clientX - drag.x0, dy = e.clientY - drag.y0;
        if (!drag.moved && Math.hypot(dx, dy) < 4) return;
        drag.moved = true;
        if (drag.noPan) return;
        stage.classList.add('panning');
        ui.panX = drag.px + dx; ui.panY = drag.py + dy; layoutBoard(); return;
      }
      case 'pt': p.x = (X - drag.ox) / ui.bw; p.y = (Y - drag.oy) / ui.bh; break;
      case 'lyr': { const L = selLayer(); if (L) { L.x = (X - drag.ox) / ui.bw; L.y = (Y - drag.oy) / ui.bh; } break; }
      case 'lyrrot': { const L = selLayer(); if (L) { let a = Math.atan2(Y - L.y * ui.bh, X - L.x * ui.bw) + Math.PI / 2; if (e.shiftKey) a = Math.round(a / (Math.PI / 12)) * (Math.PI / 12); L.rot = Math.atan2(Math.sin(a), Math.cos(a)); } break; }
      case 'create': {
        // drawing a new point: the press is its centre, the drag sets its size (Shift keeps it round)
        const dx = X - drag.X0, dy = Y - drag.Y0;
        if (!drag.moved && Math.hypot(dx, dy) < 4) return;
        drag.moved = true;
        if (p.shape === 2) { p.rot = Math.atan2(dy, dx) + Math.PI / 2; p.sx = 2; p.sy = Math.max(.01, Math.hypot(dx, dy) / ui.bh); }
        else {
          let w = Math.max(.01, Math.abs(dx) / ui.bh), hh = Math.max(.01, Math.abs(dy) / ui.bh);
          if (e.shiftKey || p.shape === 5 || p.shape === 3) w = hh = Math.max(.01, Math.hypot(dx, dy) / ui.bh);
          p.sx = w; p.sy = hh; p.rot = 0;
        }
        break;
      }
      case 'gbox': {
        const b = drag.box, S = drag.snap, g = drag.g;
        if (g === 'move') {
          const dx = (X - drag.X0) / ui.bw, dy = (Y - drag.Y0) / ui.bh;
          doc.points.forEach((q, i) => { if (!S[i]) return; q.x = S[i].x + dx; q.y = S[i].y + dy; });
        } else if (g === 'rot') {
          const a = Math.atan2(Y - b.cy, X - b.cx) - Math.atan2(drag.Y0 - b.cy, drag.X0 - b.cx);
          const ang = e.shiftKey ? Math.round(a / (Math.PI / 12)) * (Math.PI / 12) : a, c = Math.cos(ang), sn = Math.sin(ang);
          doc.points.forEach((q, i) => { if (!S[i]) return; const px = S[i].x * ui.bw - b.cx, py = S[i].y * ui.bh - b.cy; q.x = (b.cx + px * c - py * sn) / ui.bw; q.y = (b.cy + px * sn + py * c) / ui.bh; q.rot = S[i].rot + ang; });
        } else {
          // scale from the opposite side; corners keep proportions unless Shift is held
          const hx = g.includes('l') ? -1 : g.includes('r') ? 1 : 0, hy = g.includes('t') ? -1 : g.includes('b') ? 1 : 0;
          const ax = hx < 0 ? b.r : b.l, ay = hy < 0 ? b.b : b.t, gx = hx < 0 ? b.l : b.r, gy = hy < 0 ? b.t : b.b;
          let kx = hx ? (X - ax) / ((gx - ax) || 1) : 1, ky = hy ? (Y - ay) / ((gy - ay) || 1) : 1;
          if (hx && hy && !e.shiftKey) kx = ky = Math.max(Math.abs(kx), Math.abs(ky)) * Math.sign(kx || 1);
          kx = Math.max(.05, Math.abs(kx)); ky = Math.max(.05, Math.abs(ky));
          doc.points.forEach((q, i) => { if (!S[i]) return; q.x = (ax + (S[i].x * ui.bw - ax) * kx) / ui.bw; q.y = (ay + (S[i].y * ui.bh - ay) * ky) / ui.bh; q.sx = clamp(S[i].sx * (hx ? kx : 1), .005, 4); q.sy = clamp(S[i].sy * (hy ? ky : 1), .005, 4); });
        }
        break;
      }
      case 'grip': {
        const c = [p.x * ui.bw, p.y * ui.bh], dx = X - c[0], dy = Y - c[1], co = Math.cos(p.rot), si = Math.sin(p.rot);
        const ax = co * dx + si * dy, ay = -si * dx + co * dy;
        if (drag.g === 'w') p.sx = Math.max(.005, ax / ui.bh);
        else if (drag.g === 'w2') p.sx = Math.max(.005, -ax / ui.bh);
        else if (drag.g === 'h') p.sy = Math.max(.005, -ay / ui.bh);
        else if (drag.g === 'h2') p.sy = Math.max(.005, ay / ui.bh);
        else if (drag.g === 'u') { const k = Math.hypot(dx, dy) / drag.d0; p.sx = Math.max(.005, drag.sx0 * k); p.sy = Math.max(.005, drag.sy0 * k); }
        else if (drag.g === 'r') { p.rot = Math.atan2(dy, dx) + Math.PI / 2; if (e.shiftKey) p.rot = Math.round(p.rot / (Math.PI / 12)) * (Math.PI / 12); }
        else if (drag.g === 'f') { const r = clamp(-ax / (p.sx * ui.bh), .02, .98); p.falloff = clamp(Math.log(.5) / Math.log(1 - r), .2, 8); }
        break;
      }
      case 'vert': { drag.moved = true; const q = toLocal(p, X, Y); p.custom.verts[drag.k] = [clamp(q[0], -1.5, 1.5), clamp(q[1], -1.5, 1.5)]; break; }
      case 'gpt': { const N = doc.warp.gridLines, i = drag.k % N, j = Math.floor(drag.k / N), g = doc.warp.gridPoints[drag.k]; g.dx = clamp(X / ui.bw - i / (N - 1), -.5, .5); g.dy = clamp(Y / ui.bh - j / (N - 1), -.5, .5); break; }
      case 'pin': { const pn = doc.warp.pins[drag.k]; pn.dx = clamp(X / ui.bw - pn.ox, -1, 1); pn.dy = clamp(Y / ui.bh - pn.oy, -1, 1); break; }
    }
    if (drag.type === 'pt' || drag.type === 'grip') autoKey(p);
    drawOverlay(); requestRender(); syncInspector(); svgPreviewSoon();
  });
  function endDrag(e) {
    if (!drag) return;
    const d = drag; drag = null; stage.classList.remove('panning');
    if (d.type === 'create') {
      const p = doc.points.find(q => q.id === d.id);
      if (p && !d.moved) { p.sx = p.sy = .3; if (p.shape === 2) { p.sx = 2; p.sy = .12; } }
      if (p && p.shape === 4) { p.sx = p.sy = Math.max(p.sx, .35); startDraw(); ui.drawing.fresh = true; addVertex(d.X0, d.Y0); toast('Pen: click to add corners, Enter to close the shape, Esc to cancel.'); return; }
      changed(true); commit(); return;
    }
    if (d.type === 'gbox') { changed(true); commit(); return; }
    // drawing: a click on the first corner closes the shape; dragging a corner just moves it
    if (d.type === 'vert' && ui.drawing) {
      const p = selPt();
      if (!d.moved && d.k === 0 && p && p.custom.verts.length >= 3) { finishDraw(); return; }
      updateModebar(); changed(); return;
    }
    if (d.type === 'pan') {
      if (d.moved) return;
      if (ui.lsel && !ui.drawing) { selectLayer(null); return; }
      if (!ui.drawing && !doc.warp.on && !ui.gizmoOff && selPt()) { ui.gizmoOff = true; overlay.classList.add('gz-off'); }
      if (!inBoard(d.X, d.Y)) return;
      if (ui.drawing) { addVertex(d.X, d.Y); return; }
      if (doc.warp.on && doc.warp.mode === 'pins') {
        if (doc.warp.pins.length >= 16) { toast('16 pins is the limit.'); return; }
        doc.warp.pins.push({ ox: d.X / ui.bw, oy: d.Y / ui.bh, dx: 0, dy: 0, radius: doc.warp.pinRadius, strength: doc.warp.pinStrength });
        drawOverlay(); commit(); toast('Pin dropped. Drag it to push the gradient.');
      }
      return;
    }
    commit(); renderLayers(); buildInspectorIfStructural();
  }
  // right-click a warp pin to delete it; right-click a grid lattice point to put it back where it started
  stage.addEventListener('contextmenu', e => {
    const hEl = e.target.closest('[data-h="pin"], [data-h="gpt"]');
    if (!hEl) return;
    e.preventDefault(); drag = null;
    const k = +hEl.dataset.k;
    if (hEl.dataset.h === 'pin') { doc.warp.pins.splice(k, 1); toast(doc.warp.pins.length ? 'Pin deleted.' : 'Pin deleted. Click the canvas to drop a new one.'); }
    else { const g = doc.warp.gridPoints[k]; if (g) { g.dx = 0; g.dy = 0; } }
    changed(); commit();
  });
  stage.addEventListener('pointerup', endDrag);
  stage.addEventListener('pointercancel', endDrag);
  stage.addEventListener('dblclick', e => {
    const [X, Y] = boardXY(e);
    if (!inBoard(X, Y) || ui.drawing || doc.warp.on) return;
    if (e.target.closest('[data-h="pt"],[data-h="grip"]')) return;
    const p = selPt();
    if (p && p.shape === 4 && p.custom.closed && p.custom.verts.length < 16) {
      const vs = p.custom.verts.map(v => fromLocal(p, v[0], v[1]));
      let best = null;
      for (let i = 0; i < vs.length; i++) {
        const a = vs[i], b = vs[(i + 1) % vs.length], ex = b[0] - a[0], ey = b[1] - a[1];
        const t = clamp(((X - a[0]) * ex + (Y - a[1]) * ey) / (ex * ex + ey * ey || 1), 0, 1);
        const dd = Math.hypot(X - a[0] - ex * t, Y - a[1] - ey * t);
        if (!best || dd < best.d) best = { d: dd, i };
      }
      if (best && best.d < 12) {
        const q = toLocal(p, X, Y); p.custom.verts.splice(best.i + 1, 0, [clamp(q[0], -1.5, 1.5), clamp(q[1], -1.5, 1.5)]);
        changed(); commit(); return;
      }
    }
    addPoint(X / ui.bw, Y / ui.bh);
  });

  /* ── Points ── */
  function addPoint(x, y) {
    if (doc.points.length >= 16) { toast('16 points is the limit. Delete one to add another.'); return; }
    const s = selPt();
    const H = s ? M.wrapHue(s.H + 65) : Math.random() * 360;
    const p = makePoint({ x: x == null ? .15 + Math.random() * .7 : x, y: y == null ? .15 + Math.random() * .7 : y, sx: .3, sy: .3, H, H2: M.wrapHue(H + 60), L: s ? s.L : .7, C: s ? s.C : .15, slot: doc.points.length });
    doc.points.push(p); ui.sel = p.id; ui.gizmoOff = false;
    applyColour(doc);
    changed(true); commit();
  }
  function duplicatePoint() {
    const s = selPt(); if (!s) return;
    if (doc.points.length >= 16) { toast('16 points is the limit.'); return; }
    const p = JSON.parse(JSON.stringify(s)); p.id = uid(); p.x += .04; p.y += .04; p.slot = doc.points.length; p.mo = randMo();
    doc.points.splice(doc.points.indexOf(s) + 1, 0, p); ui.sel = p.id; ui.gizmoOff = false; changed(true); commit();
  }
  function deletePoint() {
    const s = selPt(); if (!s) return;
    const i = doc.points.indexOf(s); doc.points.splice(i, 1);
    const n = doc.points[Math.min(i, doc.points.length - 1)]; ui.sel = n ? n.id : null;
    changed(true); commit();
  }

  /* ── Custom shape drawing ── */
  function startDraw() {
    const p = selPt(); if (!p) return;
    ui.drawing = { id: p.id, prev: JSON.stringify(p.custom), prevShape: p.shape };
    p.shape = 4; p.custom = { closed: false, verts: [] };
    updateModebar(); changed(true);
  }
  function addVertex(X, Y) {
    const p = selPt(); if (!p) return;
    if (p.custom.verts.length >= 16) { toast('16 vertices is the limit. Press Enter to close the shape.'); return; }
    const q = toLocal(p, X, Y); p.custom.verts.push([clamp(q[0], -1.5, 1.5), clamp(q[1], -1.5, 1.5)]);
    updateModebar(); changed();
  }
  function finishDraw() {
    const p = selPt(); if (!p || !ui.drawing) return;
    if (p.custom.verts.length < 3) { toast('Add at least 3 points before closing the shape.'); return; }
    // move the point to the middle of its shape so its numbered handle doesn't sit on the first corner
    const vs = p.custom.verts, cx = vs.reduce((a, v) => a + v[0], 0) / vs.length, cy = vs.reduce((a, v) => a + v[1], 0) / vs.length;
    const ox = cx * p.sx * ui.bh, oy = cy * p.sy * ui.bh, c = Math.cos(p.rot), sn = Math.sin(p.rot);
    p.x += (c * ox - sn * oy) / ui.bw; p.y += (sn * ox + c * oy) / ui.bh;
    p.custom.verts = vs.map(v => [clamp(v[0] - cx, -1.5, 1.5), clamp(v[1] - cy, -1.5, 1.5)]);
    p.custom.closed = true; ui.drawing = null; updateModebar(); changed(true); commit();
  }
  function cancelDraw() {
    const p = doc.points.find(q => ui.drawing && q.id === ui.drawing.id);
    // a point the Pen tool just made goes away again; an existing point gets its old shape back
    if (p && ui.drawing.fresh) { doc.points = doc.points.filter(q => q !== p); ui.sel = doc.points.length ? doc.points[doc.points.length - 1].id : null; ui.drawing = null; updateModebar(); changed(true); commit(); return; }
    if (p) { p.custom = JSON.parse(ui.drawing.prev); p.shape = ui.drawing.prevShape; }
    ui.drawing = null; updateModebar(); changed(true);
  }
  function updateModebar() {
    const mb = $('#modebar');
    if (!ui.drawing) { mb.hidden = true; return; }
    const p = selPt(), n = p ? p.custom.verts.length : 0;
    mb.hidden = false; mb.innerHTML = '';
    mb.append(h('span', {}, `Drawing custom shape · ${n} point${n === 1 ? '' : 's'}`),
      h('button', { class: 'btn sm ghost', onclick: cancelDraw }, 'Cancel'),
      h('button', { class: 'btn sm primary', onclick: finishDraw }, 'Close shape'));
  }

  /* ── Change plumbing ── */
  let live = [];
  function changed(structural) {
    autoKey(selPt());
    requestRender(); drawOverlay(); svgPreviewSoon();
    if (structural) { renderLayers(); buildInspector(); } else { renderLayers(); syncInspector(); }
    if (makerOpen) { if (structural) renderMakerPage(); else makerLive.forEach(f => f()); }
  }
  function syncInspector() { live.forEach(f => f()); }
  let lastStructKey = '';
  function structKey() { const p = selPt(); return p ? [p.id, p.shape, p.fill, p.custom.closed, ui.mode === 'motion' ? p.keys.length : ''].join() : ''; }
  function buildInspectorIfStructural() { if (structKey() !== lastStructKey) buildInspector(); else syncInspector(); }

  /* ── Controls ── */
  function slider(o) {
    const step = o.step || .01, fmt = o.fmt || (v => (+v).toFixed(step >= 1 ? 0 : 2));
    const rng = h('input', { type: 'range', class: 'rng' + (o.track ? ' custom-track' : ''), min: o.min, max: o.max, step, 'aria-label': o.label });
    const val = h('span', { class: 'val', tabindex: 0, role: 'button', title: 'Drag to scrub · click to type' });
    const update = () => {
      const v = o.get(); rng.value = v; val.textContent = fmt(v);
      rng.style.setProperty('--p', clamp((v - o.min) / (o.max - o.min) * 100, 0, 100) + '%');
      if (o.track) rng.style.setProperty('--ct', o.track());
    };
    rng.addEventListener('input', () => { o.set(+rng.value); update(); changed(o.struct); });
    rng.addEventListener('change', () => { commit(); if (o.onCommit) o.onCommit(); });
    val.addEventListener('pointerdown', e => {
      const x0 = e.clientX, v0 = +o.get(); let moved = false;
      val.setPointerCapture(e.pointerId);
      const mv = ev => {
        const dx = ev.clientX - x0; if (Math.abs(dx) > 2) moved = true;
        if (!moved) return;
        let v = v0 + dx / 220 * (o.max - o.min) * (ev.shiftKey ? .1 : 1);
        v = clamp(Math.round(v / step) * step, o.min, o.max); o.set(v); update(); changed(o.struct);
      };
      const up = () => { val.removeEventListener('pointermove', mv); val.removeEventListener('pointerup', up); if (moved) commit(); else edit(); };
      val.addEventListener('pointermove', mv); val.addEventListener('pointerup', up);
    });
    val.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); edit(); } });
    function edit() {
      const inp = h('input', { class: 'val-input', value: String(+(+o.get()).toFixed(4)) });
      let done = false;
      const fin = ok => {
        if (done) return; done = true;
        if (ok) { const v = parseFloat(inp.value); if (Number.isFinite(v)) { o.set(clamp(v, o.min, o.max)); changed(o.struct); commit(); } }
        inp.replaceWith(val); update();
      };
      inp.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Enter') fin(true); if (e.key === 'Escape') fin(false); });
      inp.addEventListener('blur', () => fin(true));
      val.replaceWith(inp); inp.focus(); inp.select();
    }
    update(); live.push(update);
    return h('div', { class: 'ctl' }, h('div', { class: 'ctl-top' }, h('label', {}, o.label), val), rng);
  }
  function select(o) {
    const s = h('select', { class: 'sel-ctl', 'aria-label': o.label }, o.options.map(([v, l]) => h('option', { value: v }, l)));
    const update = () => { s.value = String(o.get()); };
    s.addEventListener('change', () => { o.set(s.value); changed(o.struct !== false); commit(); });
    update(); live.push(update);
    return o.bare ? s : h('div', { class: o.inline ? 'field-row' : 'field' }, h('label', {}, o.label), s);
  }
  function toggle(o) {
    const inp = h('input', { type: 'checkbox' });
    const update = () => { inp.checked = !!o.get(); };
    inp.addEventListener('change', () => { o.set(inp.checked); changed(o.struct !== false); commit(); });
    update(); live.push(update);
    return h('label', { class: 'check' }, h('span', { class: 'switch' }, inp, h('span')), o.label);
  }
  function seg(o) {
    const wrap = h('div', { class: 'seg full', role: 'group', 'aria-label': o.label }, h('span', { class: 'thumb' }));
    o.options.forEach(([v, l]) => wrap.append(h('button', { 'data-v': v, onclick: () => { o.set(v); changed(o.struct !== false); commit(); } }, l)));
    const update = () => { wrap.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.v === String(o.get())))); placeThumb(wrap); };
    update(); live.push(update); requestAnimationFrame(() => placeThumb(wrap));
    return wrap;
  }
  function colorCtl(o) {
    const sw = h('span', { class: 'swatch' }), pick = h('input', { type: 'color', 'aria-label': o.label + ' picker' }), hex = h('input', { class: 'txt mono', spellcheck: 'false', 'aria-label': o.label + ' hex' });
    sw.append(pick);
    const update = () => { const c = o.get(), hx = M.lchToHex(c.L, c.C, c.H); sw.style.background = hx; pick.value = hx; if (document.activeElement !== hex) hex.value = hx; };
    const setHex = (v, fin) => { if (!M.hexToSrgb(v)) return; o.set(M.hexToLch(v)); update(); changed(); if (fin) commit(); };
    pick.addEventListener('input', () => setHex(pick.value)); pick.addEventListener('change', () => commit());
    hex.addEventListener('change', () => setHex(hex.value, true));
    hex.addEventListener('keydown', e => { if (e.key === 'Enter') hex.blur(); });
    const stops = (fn, n) => Array.from({ length: n + 1 }, (_, i) => fn(i / n)).join(', ');
    const part = (k, label, min, max, step, fmt, trackFn) => slider({ label, min, max, step, fmt, get: () => o.get()[k], set: v => { const c = Object.assign({}, o.get()); c[k] = v; o.set(c); }, track: trackFn });
    update(); live.push(update);
    return h('div', { class: 'fx-body' },
      h('div', { class: 'field' }, h('label', {}, o.label), h('div', { class: 'colrow' }, sw, hex)),
      part('L', 'Lightness', 0, 1, .005, v => Math.round(v * 100) + '%', () => { const c = o.get(); return `linear-gradient(90deg in oklch, oklch(0 ${c.C} ${c.H}), oklch(1 ${c.C} ${c.H}))`; }),
      part('C', 'Chroma', 0, .37, .002, v => v.toFixed(3), () => { const c = o.get(); return `linear-gradient(90deg in oklch, oklch(${c.L} 0 ${c.H}), oklch(${c.L} .37 ${c.H}))`; }),
      part('H', 'Hue', 0, 360, 1, v => Math.round(v) + '°', () => { const c = o.get(); return `linear-gradient(90deg, ${stops(t => `oklch(${c.L} ${Math.max(c.C, .08)} ${t * 360})`, 12)})`; })
    );
  }
  function placeThumb(wrap) {
    const on = wrap.querySelector('button[aria-pressed="true"],button[aria-selected="true"]'), th = wrap.querySelector('.thumb');
    if (!th) return;
    if (!on) { th.style.width = '0'; return; }
    th.style.left = on.offsetLeft + 'px'; th.style.width = on.offsetWidth + 'px';
  }
  /* ── Help tips: an info block becomes a "?" that shows its text on hover or focus ── */
  function splitTips(kids) {
    const tips = [], rest = [];
    kids.flat().forEach(k => { if (k && k.__tip) tips.push(qtip(k.__tip)); else rest.push(k); });
    return [tips, rest];
  }
  function sec(title, ...kids) {
    const [tips, rest] = splitTips(kids);
    return h('div', { class: 'psec' }, title || tips.length ? h('div', { class: 'sec-title' }, title || '', title ? null : h('span', { class: 'grow' }), ...tips) : null, ...rest);
  }
  // collapsible section; remembers open/closed per key
  const CHEV = '<svg class="i" viewBox="0 0 24 24"><path d="m6 9 6 6 6-6"/></svg>';
  function csec(title, key, ...kids) {
    const [tips, rest] = splitTips(kids);
    const d = h('details', { class: 'psec csec' + (key.startsWith('sub:') ? ' sub' : '') },
      h('summary', { class: 'sec-title' }, h('span', { class: 'csec-title' }, title), ...tips, h('span', { class: 'grow' }), h('span', { class: 'chev', html: CHEV })),
      h('div', { class: 'csec-body' }, ...rest));
    d.open = !!ui.open[key];
    d.addEventListener('toggle', () => { ui.open[key] = d.open; savePrefs(); });
    return d;
  }
  // Effect section: click the name to open or close it (on or off); the switch only turns the effect on or off.
  function fxSec(title, obj, body, onToggle) {
    const key = 'fx:' + title.toLowerCase();
    const inp = h('input', { type: 'checkbox', 'aria-label': 'Turn ' + title + ' on or off' });
    inp.checked = obj.on;
    inp.addEventListener('change', () => { obj.on = inp.checked; if (onToggle) onToggle(inp.checked); if (inp.checked) ui.open[key] = true; savePrefs(); changed(true); commit(); });
    const [tips, rest] = splitTips(body());
    const open = !!ui.open[key];
    const bodyEl = h('div', { class: 'fx-body' + (obj.on ? '' : ' is-off') }, obj.on ? null : h('div', { class: 'muted' }, `${title} is off. You can set it up now and switch it on when you want it.`), ...rest);
    bodyEl.hidden = !open;
    const name = h('button', { class: 'fx-name', 'aria-expanded': String(open) }, h('h4', {}, title), h('span', { class: 'chev', html: CHEV }));
    const toggleOpen = () => { ui.open[key] = !ui.open[key]; bodyEl.hidden = !ui.open[key]; name.setAttribute('aria-expanded', String(!!ui.open[key])); wrap.classList.toggle('open', !!ui.open[key]); savePrefs(); };
    const head = h('div', { class: 'fx-head' }, name, ...tips, h('span', { class: 'switch' }, inp, h('span')));
    head.addEventListener('click', e => { if (e.target.closest('.switch, .qtip')) return; toggleOpen(); });
    const wrap = h('div', { class: 'psec fx-sec' + (open ? ' open' : '') }, head, bodyEl);
    return wrap;
  }

  /* ── Inspector: right panel = Colour + Effects (+ Motion / Vector); left panel = points ── */
  const TABS = { still: ['colour', 'effects'], motion: ['colour', 'effects', 'motion'], vector: ['colour', 'effects', 'vector'] };
  const TAB_NAMES = { colour: 'Colour', effects: 'Effects', motion: 'Motion', vector: 'Vector' };
  function buildTabs() {
    const tabs = $('#tabs'); tabs.innerHTML = ''; tabs.append(h('span', { class: 'thumb' }));
    if (!TABS[ui.mode].includes(ui.tab)) ui.tab = ui.mode === 'motion' ? 'motion' : ui.mode === 'vector' ? 'vector' : 'colour';
    TABS[ui.mode].forEach(t => tabs.append(h('button', { role: 'tab', 'aria-selected': String(t === ui.tab), onclick: () => { if (t !== 'colour' && ui.palBrowse) { ui.palBrowse = false; ui.previewDoc = null; requestRender(); } ui.tab = t; savePrefs(); buildTabs(); buildInspector(); } }, TAB_NAMES[t])));
    requestAnimationFrame(() => placeThumb(tabs));
  }
  function buildInspector() {
    live = []; lastStructKey = structKey();
    buildLeftPanel();
    const insp = $('#insp'), st = insp.scrollTop; insp.innerHTML = '';
    const fn = { colour: inspColour, effects: inspEffects, motion: inspMotion, vector: inspVector }[ui.tab] || inspColour;
    insp.append(...fn().filter(Boolean)); insp.scrollTop = st;
  }
  const noPoint = () => sec(null, h('div', { class: 'empty' }, 'No point selected. Click a layer, a numbered handle on the canvas, or double-click the canvas to add a point.'));

  /* ── Layer settings (left panel, when a text or texture layer is selected) ── */
  function layerPanel(L) {
    const pct = v => Math.round(v * 100) + '%', deg = v => Math.round(v) + '°';
    const rotSlider = slider({ label: 'Rotation', min: -180, max: 180, step: 1, fmt: deg, get: () => L.rot * 180 / Math.PI, set: v => L.rot = v * Math.PI / 180 });
    const common = [
      select({ label: 'Blend Mode', inline: true, options: GL_LAYERS.BLEND_MODES, get: () => L.blend, set: v => L.blend = v, struct: false }),
      slider({ label: 'Opacity', min: 0, max: 1, fmt: pct, get: () => L.opacity, set: v => L.opacity = v }),
      select({ label: 'Alpha key', options: GL_LAYERS.KEYS, get: () => L.key, set: v => L.key = v }),
      TIP('Blend Mode mixes this layer with everything below it, like in Photoshop. Alpha key uses the layer as a stencil instead of drawing it: “Show below inside” keeps the gradient only inside the letters (with a transparent backdrop that gives you an alpha-keyed title for NDI), and “Cut out” punches the letters out of it.')
    ];
    if (L.type === 'texture') {
      const texSel = h('select', { class: 'sel-ctl', 'aria-label': 'Texture' },
        h('optgroup', { label: 'Built in' }, GL_LAYERS.BUILTIN_TEX.map(([v, l]) => h('option', { value: v }, l))),
        h('option', { value: '__import' }, 'Import an image…'));
      texSel.value = L.src;
      GL_LAYERS.textureAssets().then(list => {
        if (!list.length) return;
        texSel.insertBefore(h('optgroup', { label: 'Imported' }, list.map(a => h('option', { value: 'asset:' + a.id }, a.name))), texSel.lastChild);
        texSel.value = L.src;
      });
      const pick = h('input', { type: 'file', accept: 'image/*', hidden: true, onchange: async e => {
        const f = e.target.files[0]; if (!f) return;
        try { const a = await GL_LAYERS.importTexture(f); L.src = 'asset:' + a.id; L.name = a.name; changed(true); commit(); toast(`Imported “${a.name}”. It tiles across the canvas; Scale sets its size.`); }
        catch (err) { toast(err.message || 'Could not import that image.', 'warn'); }
      } });
      texSel.addEventListener('change', () => {
        if (texSel.value === '__import') { texSel.value = L.src; pick.click(); return; }
        L.src = texSel.value; const b = GL_LAYERS.BUILTIN_TEX.find(t => t[0] === L.src); L.name = b ? b[1] + ' texture' : texSel.selectedOptions[0].textContent;
        changed(true); commit();
      });
      return [csec(h('span', { class: 'pt-head' }, h('span', { class: 'pt-sw ltex' }), layerTitle(L)), 'layer',
        h('div', { class: 'field' }, h('label', {}, 'Texture'), texSel), pick,
        slider({ label: 'Scale', min: .1, max: 8, step: .01, fmt: v => v.toFixed(2) + '×', get: () => L.scale, set: v => L.scale = v }),
        rotSlider,
        slider({ label: 'Contrast', min: 0, max: 3, step: .01, fmt: v => v.toFixed(2), get: () => L.contrast, set: v => L.contrast = v }),
        toggle({ label: 'Invert', get: () => L.invert, set: v => L.invert = v }),
        ...common,
        TIP('Textures tile across the whole canvas. Soft light, Overlay and Multiply work well for paper and grain. Import a photo of paper, card or film to use your own.'))];
    }
    // text
    const ta = h('textarea', { class: 'txt layer-text', rows: L.grid.on ? 3 : 2, spellcheck: 'false', 'aria-label': 'Text' });
    ta.value = L.text;
    ta.addEventListener('keydown', e => e.stopPropagation());
    ta.addEventListener('input', () => { L.text = ta.value; changed(); drawOverlay(); });
    ta.addEventListener('change', () => { commit(); renderLayers(); });
    const F = GL_LAYERS.fontLists();
    const fontSel = h('select', { class: 'sel-ctl', 'aria-label': 'Font' },
      F.imported.length ? h('optgroup', { label: 'Imported' }, F.imported.map(f => h('option', { value: f }, f))) : null,
      h('optgroup', { label: 'On this computer' }, F.system.map(f => h('option', { value: f }, f))),
      h('optgroup', { label: 'Google Fonts (need internet)' }, F.google.map(f => h('option', { value: f }, f))),
      h('option', { value: '__import' }, 'Import a font…'));
    if (![...F.imported, ...F.system, ...F.google].includes(L.font)) fontSel.prepend(h('option', { value: L.font }, L.font + ' (missing)'));
    fontSel.value = L.font;
    const fontPick = h('input', { type: 'file', accept: '.ttf,.otf,.woff,.woff2,font/*', hidden: true, onchange: async e => {
      const f = e.target.files[0]; if (!f) return;
      try { const name = await GL_LAYERS.importFont(f); L.font = name; changed(true); commit(); toast(`Imported “${name}”. It's in Settings › Fonts too.`); }
      catch (err) { toast(err.message || 'Could not import that font.', 'warn'); }
    } });
    fontSel.addEventListener('change', () => { if (fontSel.value === '__import') { fontSel.value = L.font; fontPick.click(); return; } L.font = fontSel.value; changed(); commit(); });
    const G = L.grid;
    const gridBody = () => {
      const out = [
        toggle({ label: 'Fill the canvas', get: () => G.fill, set: v => G.fill = v }),
        G.fill ? null : h('div', { class: 'mk-pair' },
          slider({ label: 'Rows', min: 1, max: 30, step: 1, get: () => G.rows, set: v => G.rows = v }),
          slider({ label: 'Columns', min: 1, max: 30, step: 1, get: () => G.cols, set: v => G.cols = v })),
        slider({ label: 'Column gap', min: -.3, max: 2, step: .01, fmt: v => v.toFixed(2) + ' em', get: () => G.gapX, set: v => G.gapX = v }),
        slider({ label: 'Row gap', min: -.4, max: 2, step: .01, fmt: v => v.toFixed(2) + ' em', get: () => G.gapY, set: v => G.gapY = v }),
        slider({ label: 'Row offset', min: -1, max: 1, step: .01, fmt: v => (v > 0 ? '+' : '') + Math.round(v * 100) + '%', get: () => G.offset, set: v => G.offset = v }),
        slider({ label: 'Word shift per row', min: 0, max: 4, step: 1, get: () => G.wordStep, set: v => G.wordStep = v }),
        select({ label: 'Alternate', options: [['none', 'Off'], ['check', 'Checkerboard'], ['rows', 'Every other row'], ['cols', 'Every other column']], get: () => G.pattern, set: v => G.pattern = v }),
        G.pattern === 'none' ? null : select({ label: 'Alternate words are', options: [['outline', 'Outlined'], ['colour', 'Second colour'], ['faded', 'Faded'], ['hidden', 'Hidden']], get: () => G.style, set: v => G.style = v }),
        G.pattern !== 'none' && G.style === 'colour' ? colorCtl({ label: 'Second colour', get: () => M.hexToLch(G.color2), set: c => G.color2 = M.lchToHex(c.L, c.C, c.H) }) : null,
        slider({ label: 'Fade outer rows', min: 0, max: 1, fmt: v => v ? pct(v) : 'Off', get: () => G.fade, set: v => G.fade = v }),
        select({ label: 'Scroll in Motion', options: [[0, 'Off'], [1, '1 loop per clip'], [2, '2 loops per clip'], [3, '3 loops per clip'], [4, '4 loops per clip'], [-1, '1 loop, reversed'], [-2, '2 loops, reversed']], get: () => G.scroll, set: v => G.scroll = +v, struct: false }),
        toggle({ label: 'Rows scroll opposite ways', get: () => G.alt, set: v => G.alt = v }),
        TIP('Each line in the text box is one word; the grid repeats them along every row. Row offset staggers the rows, Word shift per row changes which word starts each row, and Alternate outlines, recolours, fades or hides every other word. In Motion the rows slide a whole number of loops per clip, so the loop stays seamless.')
      ];
      return out.filter(Boolean);
    };
    return [csec(h('span', { class: 'pt-head' }, h('span', { class: 'pt-sw ltxt', style: `color:${L.color}` }, 'T'), layerTitle(L)), 'layer',
      h('div', { class: 'field' }, h('label', {}, L.grid.on ? 'Words (one per line)' : 'Text'), ta),
      h('div', { class: 'field' }, h('label', {}, 'Font'), fontSel), fontPick,
      h('div', { class: 'mk-pair' },
        select({ label: 'Weight', options: [[100, 'Thin'], [200, 'Extra light'], [300, 'Light'], [400, 'Regular'], [500, 'Medium'], [600, 'Semibold'], [700, 'Bold'], [800, 'Extra bold'], [900, 'Black']], get: () => L.weight, set: v => L.weight = +v, struct: false }),
        L.grid.on ? null : seg({ label: 'Align', options: [['left', 'L'], ['center', 'C'], ['right', 'R']], get: () => L.align, set: v => L.align = v })),
      h('div', { class: 'row' }, toggle({ label: 'Italic', get: () => L.italic, set: v => L.italic = v }), toggle({ label: 'All caps', get: () => L.caps, set: v => L.caps = v })),
      slider({ label: 'Size', min: .01, max: 1, step: .002, fmt: pct, get: () => L.size, set: v => L.size = v }),
      slider({ label: 'Tracking', min: -.15, max: .6, step: .005, fmt: v => v.toFixed(2) + ' em', get: () => L.track, set: v => L.track = v }),
      slider({ label: 'Line height', min: .6, max: 2.5, step: .01, fmt: v => v.toFixed(2), get: () => L.lead, set: v => L.lead = v }),
      colorCtl({ label: 'Colour', get: () => M.hexToLch(L.color), set: c => L.color = M.lchToHex(c.L, c.C, c.H) }),
      slider({ label: 'Outline', min: 0, max: .12, step: .002, fmt: v => v ? v.toFixed(3) + ' em' : 'Off', get: () => L.outline, set: v => L.outline = v }),
      L.outline > 0 || (L.grid.on && L.grid.pattern !== 'none' && L.grid.style === 'outline') ? colorCtl({ label: 'Outline colour', get: () => M.hexToLch(L.stroke), set: c => L.stroke = M.lchToHex(c.L, c.C, c.H) }) : null,
      csec('Position', 'sub:lpos',
        slider({ label: 'X', min: -.25, max: 1.25, step: .001, fmt: pct, get: () => L.x, set: v => L.x = v }),
        slider({ label: 'Y', min: -.25, max: 1.25, step: .001, fmt: pct, get: () => L.y, set: v => L.y = v }),
        rotSlider),
      ...common),
      fxSec('Word grid', G, gridBody)];
  }

  /* ── Left panel: Arrange points + the selected point's settings ── */
  const posSig = () => doc.points.map(p => [p.x, p.y, p.sx, p.sy, p.rot].map(v => v.toFixed(4)).join(',')).join('|');
  function buildLeftPanel() {
    const box = $('#leftDyn'); if (!box) return;
    const sc = $('#left .scroll'), st = sc.scrollTop;
    box.innerHTML = '';
    // 1) the selected point (open by default), with Transform folded inside
    const p = selPt(), SL = selLayer();
    if (SL) box.append(...layerPanel(SL));
    else if (!p) box.append(noPoint());
    else {
      const i = doc.points.indexOf(p), extra = [];
      if (p.shape === 1) extra.push(slider({ label: 'Corner', min: 0, max: 1, get: () => p.round, set: v => p.round = v }));
      if (p.shape === 5) extra.push(slider({ label: 'Ring width', min: .02, max: 1.5, step: .01, get: () => p.round, set: v => p.round = v }));
      if (p.shape === 3) extra.push(slider({ label: 'Sides', min: 3, max: 12, step: 1, get: () => p.sides, set: v => p.sides = v }), slider({ label: 'Star', min: 0, max: .95, get: () => p.star, set: v => p.star = v }));
      if (p.shape === 4) extra.push(h('div', { class: 'row' }, h('button', { class: 'btn sm', onclick: startDraw }, 'Draw shape'), h('button', { class: 'btn sm', onclick: () => { p.custom = { closed: false, verts: [] }; changed(true); commit(); } }, 'Reset shape')),
        TIP(p.custom.closed ? 'Drag a vertex to move it. Double-click an edge to add a vertex.' : 'Click on the canvas to drop up to 16 vertices. Enter closes the shape, Esc cancels, Backspace removes the last one.'));
      const keyRow = ui.mode === 'motion' ? (() => {
        const stepSel = h('select', { class: 'sel-ctl', 'aria-label': 'After adding a keyframe, move the playhead ahead by' }, KEY_STEPS.map(([v, l]) => h('option', { value: v }, l)));
        stepSel.value = String(keyStep());
        stepSel.addEventListener('change', () => { prefs.keyStep = +stepSel.value; savePrefs(); });
        const nk = p.keys.length;
        return h('div', { class: 'key-box' },
          h('div', { class: 'row key-row' },
            h('button', { class: 'btn sm primary key-add', title: 'Keyframe this point at the playhead (K)', onclick: () => keyAndStep(), html: '<svg class="i" viewBox="0 0 24 24"><path d="M12 3 21 12 12 21 3 12z"/><path d="M12 9v6M9 12h6"/></svg><span>Add keyframe</span><kbd>K</kbd>' }),
            h('button', { class: 'btn sm ghost icon-btn', title: 'Previous keyframe', 'aria-label': 'Previous keyframe', disabled: nk ? null : true, onclick: () => jumpKey(p, -1) }, '‹'),
            h('button', { class: 'btn sm ghost icon-btn', title: 'Next keyframe', 'aria-label': 'Next keyframe', disabled: nk ? null : true, onclick: () => jumpKey(p, 1) }, '›')),
          h('div', { class: 'field-row' }, h('label', {}, 'Then jump ahead'), stepSel),
          h('div', { class: 'hint' }, nk ? `${nk} keyframe${nk === 1 ? '' : 's'}. Move the point at a new time and press K to add another.` : 'Press K to key where the point is now, move it, then press K again.'));
      })() : null;
      if (keyRow) box.append(h('div', { class: 'psec key-sec' }, keyRow));
      box.append(csec(h('span', { class: 'pt-head' }, h('span', { class: 'pt-sw', style: `background:${ptHex(p)}` }), `Point ${i + 1}`), 'point',
        select({ label: 'Shape', inline: true, options: SHAPES.map((sh, k) => [k, sh]), get: () => p.shape, set: v => { v = +v; if (v === 4 && !p.custom.verts.length) { startDraw(); return; } p.shape = v; } }),
        select({ label: 'Blend Mode', inline: true, options: BLENDS.map((bl, k) => [k, bl]), get: () => p.blend, set: v => p.blend = +v, struct: false }),
        ...extra,
        csec('Transform', 'sub:transform',
          slider({ label: 'X', min: -.25, max: 1.25, step: .001, fmt: v => Math.round(v * 100) + '%', get: () => p.x, set: v => p.x = v }),
          slider({ label: 'Y', min: -.25, max: 1.25, step: .001, fmt: v => Math.round(v * 100) + '%', get: () => p.y, set: v => p.y = v }),
          slider({ label: 'Width', min: .01, max: 2, step: .005, get: () => p.sx, set: v => p.sx = v }),
          slider({ label: 'Height', min: .01, max: 2, step: .005, get: () => p.sy, set: v => p.sy = v }),
          slider({ label: 'Rotation', min: -180, max: 180, step: 1, fmt: v => Math.round(v) + '°', get: () => ((p.rot * 180 / Math.PI + 540) % 360) - 180, set: v => p.rot = v * Math.PI / 180 }),
          slider({ label: 'Falloff', min: .2, max: 8, step: .05, get: () => p.falloff, set: v => p.falloff = v }),
          slider({ label: 'Opacity', min: 0, max: 1, fmt: v => Math.round(v * 100) + '%', get: () => p.opacity, set: v => p.opacity = v }))));
    }
    // 2) Arrange points at the bottom, closed by default
    const arranged = ui.lastArrange && ui.arrangeSig === posSig() ? ui.lastArrange : null;
    box.append(csec('Arrange points', 'arrange',
      TIP('Flow lines the points up along the palette angle, Scatter places them at random, and Bloom grows them from the centre. In Free and Wheel colour the points keep their colours. Points sets how many there are: right after an arrangement it re-arranges at the new count.'),
      h('div', { class: 'row arrange-row' }, ...[['flow', 'Flow'], ['scatter', 'Scatter'], ['bloom', 'Bloom'], ['spiral', 'Spiral'], ['grid', 'Grid']].map(([k, l]) => h('button', { class: 'btn sm' + (arranged === k ? ' on' : ''), 'aria-pressed': String(arranged === k), onclick: () => arrangePoints(k) }, l))),
      slider({ label: 'Points', min: 1, max: 16, step: 1, get: () => doc.points.length, set: v => setPointCount(v), onCommit: () => buildInspector() }),
      slider({ label: 'Blend', min: .2, max: 6, step: .05, get: () => doc.blendPow, set: v => doc.blendPow = v }),
      slider({ label: 'Magnet', min: 0, max: 1, step: .01, fmt: v => Math.round(v * 100) + '%', get: () => doc.magnet, set: v => doc.magnet = v }),
      TIP('Blend sets how softly Mesh points mix where they overlap. Magnet pulls them toward each other like metaballs: shapes stretch to reach their neighbours and fuse into one blob. It works on points set to the Mesh blend mode.')));
    sc.scrollTop = st;
  }
  // Arrange points. Same seed while you slide Points, so the layout grows or shrinks instead of jumping.
  function arrangePoints(kind, count, quiet) {
    if (!quiet) ui.arrSeed = 1 + Math.floor(Math.random() * 1e9);
    const old = doc.points.slice();
    if (doc.colorMode !== 'palette' && !old.length && !count) { toast('Add a point first.'); return; }
    layoutPoints(doc, kind, M.mulberry32(ui.arrSeed), doc.colorMode === 'palette' ? count : (count || old.length));
    const keep = ['on', 'L', 'C', 'H', 'L2', 'C2', 'H2', 'fill', 'gAngle', 'gHard', 'opacity', 'shape', 'blend', 'round', 'sides', 'star', 'custom', 'slot', 'mo'];
    doc.points.forEach((p, i) => {
      if (old[i]) p.id = old[i].id;                              // keep layer identity (and selection) stable
      if (doc.colorMode === 'palette' || !old.length) return;
      const src = old[i] || old[i % old.length];
      keep.forEach(k => { p[k] = k === 'custom' || k === 'mo' ? JSON.parse(JSON.stringify(src[k])) : src[k]; });
      if (!old[i]) { p.slot = i; p.H = M.wrapHue(p.H + 25 * Math.floor(i / old.length)); p.H2 = M.wrapHue(p.H2 + 25 * Math.floor(i / old.length)); }
    });
    applyColour(doc);
    if (doc.colorMode === 'palette' && !quiet) doc.bg = paletteBackdrop(doc);
    if (!selPt()) ui.sel = doc.points[0] ? doc.points[0].id : null;
    ui.lastArrange = kind; ui.arrangeSig = posSig();
    if (quiet) { renderLayers(); drawOverlay(); requestRender(); svgPreviewSoon(); return; }
    refreshLeft(); changed(true); commit();
    toast({ flow: 'Points lined up along the palette angle.', scatter: 'Points scattered.', bloom: 'Points grown from the centre.' }[kind]);
  }
  function setPointCount(n) {
    n = clamp(Math.round(n), 1, 16);
    const was = doc.points.length;
    if (n === was) return;
    // growing always selects the newest point, which is the bottom layer
    const pickNewest = () => { if (n > was && doc.points.length) { ui.sel = doc.points[doc.points.length - 1].id; renderLayers(); drawOverlay(); } };
    if (ui.lastArrange && ui.arrangeSig === posSig()) { arrangePoints(ui.lastArrange, n, true); pickNewest(); return; }
    while (doc.points.length > n) doc.points.pop();
    while (doc.points.length < n) {
      const last = doc.points[doc.points.length - 1], H = last ? M.wrapHue(last.H + 65) : Math.random() * 360;
      doc.points.push(makePoint({ x: .15 + Math.random() * .7, y: .15 + Math.random() * .7, sx: .35, sy: .35, H, H2: M.wrapHue(H + 60), L: last ? last.L : .7, C: last ? last.C : .15, slot: doc.points.length }));
    }
    applyColour(doc);
    if (!selPt()) ui.sel = doc.points.length ? doc.points[doc.points.length - 1].id : null;   // removed the selected one: pick the new bottom layer
    renderLayers(); drawOverlay(); requestRender(); svgPreviewSoon(); pickNewest();
  }

  /* ── Colour tab ── */
  function setPointColor(p, c, which) {
    if (which === 'B') { p.L2 = c.L; p.C2 = c.C; p.H2 = c.H; return; }
    if (Math.abs(c.L - p.L) > 1e-4 || Math.abs(c.C - p.C) > 1e-4) doc.harmony.mood = 'none';
    p.L = c.L; p.C = c.C; p.H = c.H;
    if (doc.colorMode === 'wheel' && doc.harmony.mode !== 'custom') { deriveBase(doc, p); const keep = { L: p.L, C: p.C }; applyHarmony(doc); Object.assign(p, keep); }
  }
  function setColorMode(v) {
    if (v === doc.colorMode) return;
    doc.colorMode = v; doc.harmony.on = v === 'wheel';
    if (v === 'wheel') { const s = selPt() || doc.points[0]; if (s && doc.harmony.mode !== 'custom') deriveBase(doc, s); applyHarmony(doc); }
    if (v === 'palette') applyPalette(doc);
    refreshLeft();
  }
  function pickSeg(options, value, onPick) {
    const wrap = h('div', { class: 'seg full' }, h('span', { class: 'thumb' }));
    const mark = () => { wrap.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.v === String(value)))); placeThumb(wrap); };
    options.forEach(([v, l]) => wrap.append(h('button', { 'data-v': v, onclick: () => { value = v; mark(); onPick(v); } }, l)));
    requestAnimationFrame(mark);
    return wrap;
  }
  const SOURCE_HINT = {
    free: 'Every point keeps its own colour.',
    wheel: 'Pick a colour rule and a mood, like Adobe Color. The points follow the wheel.',
    palette: 'Points take their colours from a smooth palette strip. Browse 576 presets, import from Grabient, or make your own in the Palette Maker.'
  };
  function selectPoint(id) { ui.sel = id; ui.gizmoOff = false; renderLayers(); buildInspector(); drawOverlay(); }
  function pointPicker() {
    const p = selPt(), n = doc.points.length, i = p ? doc.points.indexOf(p) : -1;
    const go = d => { if (!n) return; const j = (((i < 0 ? 0 : i + d) % n) + n) % n; selectPoint(doc.points[j].id); };
    return h('div', { class: 'pt-picker' },
      h('button', { class: 'btn sm ghost icon-btn', 'aria-label': 'Previous point', disabled: n < 2 ? true : null, onclick: () => go(-1), html: '<svg class="i" viewBox="0 0 24 24"><path d="m15 6-6 6 6 6"/></svg>' }),
      h('div', { class: 'pt-now' }, p ? h('span', { class: 'pt-sw', style: `background:${ptHex(p)}` }) : null, h('b', {}, p ? `Point ${i + 1}` : 'No point'), n ? h('small', {}, `of ${n}`) : null),
      h('button', { class: 'btn sm ghost icon-btn', 'aria-label': 'Next point', disabled: n < 2 ? true : null, onclick: () => go(1), html: '<svg class="i" viewBox="0 0 24 24"><path d="m9 6 6 6-6 6"/></svg>' }));
  }
  function inspColour() {
    if (ui.palBrowse) return palBrowser();
    const p = selPt(), out = [];
    out.push(csec('Colour source', 'colsource', TIP(SOURCE_HINT[doc.colorMode]),
      seg({ label: 'Colour source', options: [['free', 'Free'], ['wheel', 'Wheel'], ['palette', 'Palette']], get: () => doc.colorMode, set: setColorMode })));
    out.push(h('div', { class: 'psec pt-sec' }, pointPicker()));
    out.push(p ? pointColourSec(p) : noPoint());
    if (doc.colorMode === 'wheel') out.push(...wheelSecs());
    if (doc.colorMode === 'palette') out.push(paletteSec());
    out.push(csec('Global colour', 'global',
      TIP('Adjusts the whole image after the points are mixed.'),
      slider({ label: 'Hue shift', min: -180, max: 180, step: 1, fmt: v => Math.round(v) + '°', get: () => doc.adj.h, set: v => doc.adj.h = v }),
      slider({ label: 'Saturation', min: 0, max: 2, fmt: v => Math.round(v * 100) + '%', get: () => doc.adj.s, set: v => doc.adj.s = v }),
      slider({ label: 'Lightness', min: -.5, max: .5, step: .005, fmt: v => (v >= 0 ? '+' : '') + v.toFixed(2), get: () => doc.adj.l, set: v => doc.adj.l = v }),
      slider({ label: 'Contrast', min: .5, max: 1.6, get: () => doc.contrast, set: v => doc.contrast = v }),
      h('button', { class: 'btn sm', onclick: () => { doc.adj = { h: 0, s: 1, l: 0 }; doc.contrast = 1; changed(true); commit(); } }, 'Reset global colour')));
    return out;
  }
  function pointColourSec(p) {
    const body = [seg({ label: 'Fill', options: [[0, 'Solid'], [1, 'Linear'], [2, 'Radial']], get: () => p.fill, set: v => p.fill = +v })];
    if (p.fill === 1) body.push(slider({ label: 'Fill angle', min: -180, max: 180, step: 1, fmt: v => Math.round(v) + '°', get: () => ((p.gAngle * 180 / Math.PI + 540) % 360) - 180, set: v => p.gAngle = v * Math.PI / 180 }));
    if (p.fill) body.push(slider({ label: 'Fill blend', min: .02, max: 2, step: .01, get: () => p.gHard, set: v => p.gHard = v }));
    if (doc.colorMode === 'palette') {
      body.push(slider({ label: 'Place on palette', min: 0, max: 1, step: .005, fmt: v => Math.round(v * 100) + '%', get: () => p.pt, set: v => { p.pt = v; applyPalette(doc); }, track: () => GL_PAL.css(doc.palette.anchors, 90, 14, doc.palette.interp === 'linear') }));
      if (p.fill) body.push(slider({ label: 'Colour B offset (all points)', min: -1, max: 1, step: .01, fmt: v => (v >= 0 ? '+' : '') + Math.round(v * 100) + '%', get: () => doc.palette.offB, set: v => { doc.palette.offB = v; applyPalette(doc); } }));
      body.push(TIP('In Palette colour, this point takes its colour from its place on the palette strip.'));
    } else {
      const set = [colorCtl({ label: p.fill ? 'Colour A' : 'Colour', get: () => ({ L: p.L, C: p.C, H: p.H }), set: c => setPointColor(p, c, 'A') })];
      if (p.fill) set.push(colorCtl({ label: 'Colour B', get: () => ({ L: p.L2, C: p.C2, H: p.H2 }), set: c => setPointColor(p, c, 'B') }));
      body.push(csec('Settings', 'sub:ptsettings', ...set));
    }
    return csec(h('span', { class: 'pt-head' }, h('span', { class: 'pt-sw', style: `background:${ptHex(p)}` }), 'Colour'), 'ptcolour', ...body);
  }

  /* ── Palette browser in the Colour tab ──
     A grid of every palette. Hovering one previews it on the canvas (nothing changes until you
     click); clicking applies it to your points and keeps the browser open to try more. */
  function palBrowser() {
    const D = GL_PALETTE_DATA;
    let src = ui.palSrc || 'webgradients', q = ui.palQuery || '';
    const clearPreview = () => { if (ui.previewDoc) { ui.previewDoc = null; requestRender(); } };
    const anchorsOf = it => itemAnchors(it);
    const preview = it => {
      const anchors = anchorsOf(it); if (!anchors) return;
      const d = JSON.parse(JSON.stringify(doc));
      d.colorMode = 'palette'; d.harmony.on = false;
      Object.assign(d.palette, { name: it.name, source: it.source, angle: it.angle, anchors, interp: it.interp === 'linear' ? 'linear' : 'smooth' });
      applyPalette(d); d.bg = paletteBackdrop(d);
      ui.previewDoc = d; requestRender();
    };
    const apply = it => {
      const anchors = anchorsOf(it);
      if (!anchors) { toast('That palette has fewer than two colours.', 'warn'); return; }
      ui.previewDoc = null;
      doc.colorMode = 'palette'; doc.harmony.on = false;
      Object.assign(doc.palette, { name: it.name, source: it.source, angle: it.angle, anchors, interp: it.interp === 'linear' ? 'linear' : 'smooth' });
      applyPalette(doc); doc.bg = paletteBackdrop(doc); ui.kf = 0;
      changed(true); commit();
    };
    const close = () => { ui.palBrowse = false; clearPreview(); buildInspector(); };
    const search = h('input', { class: 'txt', type: 'search', placeholder: 'Search palettes', 'aria-label': 'Search palettes', value: q });
    const source = h('select', { class: 'sel-ctl', 'aria-label': 'Palette library' },
      [['favs', `★ Favourites · ${getFavs().length}`], ['mine', `Mine · ${getMine().length}`], ['webgradients', `WebGradients · ${D.webgradients.length}`], ['uigradients', `uiGradients · ${D.uigradients.length}`], ['grabient', 'Grabient']].map(([v, l]) => h('option', { value: v }, l)));
    source.value = src;
    const grid = h('div', { class: 'pal-grid pb-grid' }), count = h('span', { class: 'hint' });
    const render = () => {
      grid.innerHTML = '';
      const list = paletteList(src).filter(it => !q || it.name.toLowerCase().includes(q)), favSet = new Set(getFavs());
      list.forEach(it => {
        const bg = it.hexes ? GL_PAL.cssHexes(it.hexes, 90) : GL_PAL.css(it.anchors, 90), fav = favSet.has(favKey(it));
        const cur = doc.colorMode === 'palette' && doc.palette.name === it.name && doc.palette.source === it.source;
        const star = h('button', { class: 'pal-star' + (fav ? ' on' : ''), 'aria-pressed': String(fav), 'aria-label': fav ? `Remove ${it.name} from favourites` : `Add ${it.name} to favourites`, html: STAR,
          onclick: e => { e.stopPropagation(); const k = favKey(it), f = getFavs(); setFavs(f.includes(k) ? f.filter(x => x !== k) : [k, ...f]); render(); } });
        const card = h('div', { class: 'pal-card' + (fav ? ' fav' : '') + (cur ? ' cur' : ''), role: 'button', tabindex: 0, 'aria-pressed': String(cur), title: `${it.name} · ${it.source}` },
          h('span', { class: 'pal-strip', style: `background:${bg}` }, star), h('span', { class: 'pal-name' }, it.name));
        card.addEventListener('pointerenter', () => preview(it));
        card.addEventListener('focus', () => preview(it));
        card.addEventListener('click', () => { apply(it); render(); });
        card.addEventListener('keydown', e => { if (e.target === card && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); apply(it); render(); } });
        grid.append(card);
      });
      if (!list.length) grid.append(h('div', { class: 'empty', style: 'grid-column:1/-1' }, src === 'favs' && !q ? 'No favourites yet. Star a palette to keep it here.' : src === 'mine' && !q ? 'No palettes of your own yet. Make one in the Palette Maker.' : 'No palettes match that name.'));
      count.textContent = `${list.length} palette${list.length === 1 ? '' : 's'}`;
    };
    grid.addEventListener('pointerleave', clearPreview);
    grid.addEventListener('focusout', e => { if (!grid.contains(e.relatedTarget)) clearPreview(); });
    search.addEventListener('input', () => { q = ui.palQuery = search.value.trim().toLowerCase(); render(); });
    source.addEventListener('change', () => { src = ui.palSrc = source.value; grid.scrollTop = 0; render(); });
    render();
    requestAnimationFrame(() => { const c = grid.querySelector('.pal-card.cur'); if (c) c.scrollIntoView({ block: 'nearest' }); });
    return [h('div', { class: 'psec pb-head' },
      h('div', { class: 'row pb-top' },
        h('button', { class: 'btn sm ghost', onclick: close, html: '<svg class="i" viewBox="0 0 24 24"><path d="m15 6-6 6 6 6"/></svg><span>Done</span>' }),
        h('b', { class: 'pb-title' }, 'Browse palettes'), h('span', { class: 'grow' }),
        h('button', { class: 'btn sm ghost', title: 'Open the full Palettes window (import, arrange)', onclick: () => { close(); openPalettes(); } }, 'More…')),
      search, source,
      h('div', { class: 'row pb-meta' }, count, h('span', { class: 'grow' }), h('span', { class: 'hint' }, 'Hover to preview · click to apply'))),
      h('div', { class: 'psec pb-body' }, grid)];
  }

  /* ── Wheel mode ── */
  function rulePreview(key) {
    const hm = doc.harmony, rule = HARM[key];
    return Array.from({ length: 5 }, (_, s) => {
      if (!rule.off) { const q = doc.points[s % Math.max(1, doc.points.length)]; return q ? ptHex(q) : '#888888'; }
      const off = rule.off(hm.spread || .08), H = M.wrapHue((hm.base + off[s % off.length]) * 360);
      const L = key === 'shades' ? .3 + .55 * s / 4 : key === 'mono' ? .38 + .45 * s / 4 : .72;
      const C = key === 'mono' ? .05 + .15 * ((s * 7) % 5) / 4 : key === 'shades' ? .12 : .15;
      return M.lchToHex(L, C, H);
    });
  }
  const moodSwatch = k => `linear-gradient(90deg, ${MOODS[k][1].map(([L, C], i) => M.lchToHex(L, C, M.wrapHue(doc.harmony.base * 360 + i * 25))).join(', ')})`;
  function wheelSecs() {
    const hm = doc.harmony;
    const rules = h('div', { class: 'rules', role: 'group', 'aria-label': 'Colour rule' });
    Object.entries(HARM).forEach(([k, v]) => rules.append(h('button', {
      class: 'rule-chip', 'aria-pressed': String(hm.mode === k),
      onclick: () => { hm.mode = k; if (k !== 'custom') { const s = selPt() || doc.points[0]; if (s) deriveBase(doc, s); applyHarmony(doc); if (hm.mood !== 'none') applyMood(doc, hm.mood); } changed(true); commit(); }
    }, h('span', { class: 'mini' }, rulePreview(k).map(c => h('i', { style: `background:${c}` }))), h('span', { class: 'rule-name' }, v.name))));
    const moods = h('div', { class: 'moods', role: 'group', 'aria-label': 'Mood' });
    Object.entries(MOODS).forEach(([k, v]) => moods.append(h('button', { class: 'mood-chip', 'aria-pressed': String(hm.mood === k), onclick: () => { applyMood(doc, k); changed(true); commit(); } }, h('i', { style: `background:${moodSwatch(k)}` }), v[0])));
    const swatches = h('div', { class: 'swrow' });
    doc.points.forEach((q, i) => swatches.append(h('button', { class: 'swatch-b' + (q.id === ui.sel ? ' sel' : ''), title: 'Point ' + (i + 1), 'aria-label': 'Select point ' + (i + 1), style: `background:${ptHex(q)}`, onclick: () => selectPoint(q.id) })));
    const wheelSec = csec('Wheel', 'wheel', wheel(), swatches,
      TIP(hm.mode === 'custom' ? 'Custom: drag each colour on the wheel on its own.' : 'Drag any colour on the wheel and the others follow the rule. Distance from the centre sets how vivid it is.'));
    const wheelBody = wheelSec.querySelector('.csec-body');
    if (hm.mode !== 'custom') {
      wheelBody.append(slider({ label: 'Base hue', min: 0, max: 360, step: 1, fmt: v => Math.round(v) + '°', get: () => hm.base * 360, set: v => { hm.base = v / 360; applyHarmony(doc); }, track: () => `linear-gradient(90deg, ${Array.from({ length: 13 }, (_, i) => `oklch(.72 .14 ${i * 30})`).join(',')})` }));
      if (!['mono', 'shades'].includes(hm.mode)) wheelBody.append(slider({ label: 'Spread', min: 0, max: .5, step: .005, fmt: v => Math.round(v * 360) + '°', get: () => hm.spread, set: v => { hm.spread = v; applyHarmony(doc); } }));
      wheelBody.append(h('div', { class: 'row' },
        h('button', { class: 'btn sm', onclick: () => { doc.points.forEach((q, i) => q.slot = i); applyHarmony(doc); changed(true); commit(); } }, 'Spread points evenly'),
        h('button', { class: 'btn sm', onclick: () => { hm.base = (hm.base + 30 / 360) % 1; applyHarmony(doc); changed(true); commit(); } }, 'Rotate 30°')));
    }
    return [wheelSec, csec('Colour rule', 'rules', TIP('Rules decide how the point hues relate around the wheel, like Adobe Color.'), rules), csec('Mood', 'mood', TIP('Moods set how light and how vivid the colours are.'), moods)];
  }
  let wheelImg = null;
  function wheel() {
    const S = 220, Cmax = .33;
    const cv = h('canvas', { width: S, height: S }), svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', `0 0 ${S} ${S}`);
    if (!wheelImg) {
      const x = cv.getContext('2d'), img = x.createImageData(S, S);
      for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) {
        const dx = i - S / 2 + .5, dy = S / 2 - j - .5, r = Math.hypot(dx, dy) / (S / 2), k = (j * S + i) * 4;
        if (r > 1) { img.data[k + 3] = 0; continue; }
        let Hd = Math.atan2(dy, dx) * 180 / Math.PI; if (Hd < 0) Hd += 360;
        const c = M.lchToSrgb(.72, r * Cmax, Hd);
        img.data[k] = c[0] * 255; img.data[k + 1] = c[1] * 255; img.data[k + 2] = c[2] * 255; img.data[k + 3] = 255;
      }
      wheelImg = img;
    }
    cv.getContext('2d').putImageData(wheelImg, 0, 0);
    const pos = p => { const r = Math.min(1, p.C / Cmax) * (S / 2 - 2), a = p.H * Math.PI / 180; return [S / 2 + r * Math.cos(a), S / 2 - r * Math.sin(a)]; };
    const draw = () => {
      let s = '';
      doc.points.forEach(p => { const [x, y] = pos(p); s += `<line x1="${S / 2}" y1="${S / 2}" x2="${x}" y2="${y}" stroke="rgba(255,255,255,.6)" stroke-width="1"/>`; });
      doc.points.forEach((p, i) => {
        const [x, y] = pos(p), sel = p.id === ui.sel, base = doc.harmony.mode !== 'custom' && p.slot === 0;
        s += `<circle data-i="${i}" cx="${x}" cy="${y}" r="${sel ? 10 : base ? 9 : 7}" fill="${ptHex(p)}" stroke="${sel ? '#fff' : 'rgba(0,0,0,.45)'}" stroke-width="2" style="cursor:grab"/>`;
        if (base) s += `<circle cx="${x}" cy="${y}" r="${sel ? 14 : 13}" fill="none" stroke="#fff" stroke-width="1.5" stroke-dasharray="3 3" pointer-events="none"/>`;
      });
      svg.innerHTML = s;
    };
    draw(); live.push(draw);
    let dragI = -1;
    svg.addEventListener('pointerdown', e => { const c = e.target.closest('circle[data-i]'); if (!c) return; dragI = +c.dataset.i; ui.sel = doc.points[dragI].id; try { svg.setPointerCapture(e.pointerId); } catch { } renderLayers(); drawOverlay(); draw(); });
    svg.addEventListener('pointermove', e => {
      if (dragI < 0) return;
      const r = svg.getBoundingClientRect(), x = (e.clientX - r.left) / r.width * S - S / 2, y = S / 2 - (e.clientY - r.top) / r.height * S;
      let Hd = Math.atan2(y, x) * 180 / Math.PI; if (Hd < 0) Hd += 360;
      const p = doc.points[dragI];
      setPointColor(p, { L: p.L, C: clamp(Math.hypot(x, y) / (S / 2) * Cmax, 0, Cmax), H: Hd }, 'A');
      changed();
    });
    const up = () => { if (dragI >= 0) { dragI = -1; commit(); buildInspector(); } };
    svg.addEventListener('pointerup', up); svg.addEventListener('pointercancel', up);
    return h('div', { class: 'wheel-wrap' }, h('div', { class: 'wheel' }, cv, svg));
  }

  /* ── Palette mode (Colour tab) ── */
  function paletteSec() {
    const P = doc.palette;
    if (ui.kf == null || ui.kf >= P.anchors.length) ui.kf = 0;
    const bar = h('div', { class: 'pbar' }), kfs = h('div', { class: 'pkfs' }), pms = h('div', { class: 'ppts' });
    const strip = h('div', { class: 'pstrip' }, kfs, bar, pms);
    const draw = () => {
      bar.style.background = GL_PAL.css(P.anchors, 90, 24, P.interp === 'linear');
      kfs.innerHTML = '';
      P.anchors.forEach((a, i) => kfs.append(h('button', { class: 'pkf' + (i === ui.kf ? ' sel' : ''), style: `left:${i / (P.anchors.length - 1) * 100}%;background:${M.lchToHex(a.l, a.c, M.wrapHue(a.h))}`, 'aria-label': 'Edit keyframe ' + (i + 1), title: 'Keyframe ' + (i + 1), onclick: () => { ui.kf = i; buildInspector(); } })));
      pms.innerHTML = '';
      doc.points.forEach((q, i) => pms.append(h('span', { class: 'ppt' + (q.id === ui.sel ? ' sel' : ''), 'data-i': i, title: `Point ${i + 1}: drag to move it along the palette`, style: `left:${q.pt * 100}%;background:${ptHex(q)}` }, String(i + 1))));
    };
    draw(); live.push(draw);
    pms.addEventListener('pointerdown', e => {
      const mk = e.target.closest('.ppt'); if (!mk) return;
      const q = doc.points[+mk.dataset.i]; ui.sel = q.id; try { pms.setPointerCapture(e.pointerId); } catch { }
      const move = ev => { const r = pms.getBoundingClientRect(); q.pt = clamp((ev.clientX - r.left) / r.width, 0, 1); applyPalette(doc); changed(); };
      const up = () => { pms.removeEventListener('pointermove', move); pms.removeEventListener('pointerup', up); commit(); renderLayers(); buildInspector(); drawOverlay(); };
      pms.addEventListener('pointermove', move); pms.addEventListener('pointerup', up);
      renderLayers(); drawOverlay(); draw();
    });
    const kfCtl = colorCtl({
      label: `Keyframe ${ui.kf + 1} of ${P.anchors.length}`,
      get: () => { const a = P.anchors[ui.kf]; return { L: a.l, C: a.c, H: M.wrapHue(a.h) }; },
      set: c => { const a = P.anchors[ui.kf]; a.l = c.L; a.c = c.C; a.h = c.H + 360 * Math.round((a.h - c.H) / 360); P.source = 'Edited'; applyPalette(doc); }
    });
    const tools = h('div', { class: 'row' },
      h('button', { class: 'btn sm', onclick: () => {
        if (P.anchors.length >= 8) { toast('8 keyframes is the limit.'); return; }
        const i = Math.min(ui.kf, P.anchors.length - 2), s = GL_PAL.sample(P.anchors, (i + .5) / (P.anchors.length - 1)), prev = P.anchors[i];
        P.anchors.splice(i + 1, 0, { l: s.L, c: s.C, h: s.H + 360 * Math.round((prev.h - s.H) / 360) }); ui.kf = i + 1; applyPalette(doc); changed(true); commit();
      } }, '+ Keyframe'),
      h('button', { class: 'btn sm', disabled: P.anchors.length <= 2 ? true : null, onclick: () => { P.anchors.splice(ui.kf, 1); ui.kf = Math.max(0, ui.kf - 1); GL_PAL.unwrap(P.anchors); applyPalette(doc); changed(true); commit(); } }, '− Keyframe'),
      h('button', { class: 'btn sm', onclick: () => { P.anchors.reverse(); applyPalette(doc); changed(true); commit(); } }, 'Reverse'));
    return csec('Palette', 'palette',
      TIP('Click a keyframe above the strip to edit it. Drag the numbered markers below it to move points along the palette.'),
      h('div', { class: 'pal-head' }, h('div', { class: 'pal-title' }, h('b', {}, P.name || 'Untitled palette'), h('span', { class: 'muted' }, P.source)), h('button', { class: 'btn sm', onclick: () => { ui.palBrowse = true; buildInspector(); } }, 'Browse…')),
      strip, kfCtl, tools,
      h('button', { class: 'btn sm primary', onclick: () => openMaker() }, 'Open Palette Maker'),
      h('div', { class: 'tip-row' }, toggle({ label: 'Dark stage', get: () => P.dark, set: v => { P.dark = v; applyPalette(doc); doc.bg = paletteBackdrop(doc); refreshLeft(); } }),
        TIP('For LED walls: the backdrop becomes a near-black version of the palette’s darkest colour, and colours above about 58% lightness are pulled down so pale tones don’t glare.')));
  }

  /* ── Palette Maker (its own page) ──
     Edits doc.palette.anchors directly, like Grabient's editor: three curves (lightness,
     chroma, hue) over the keyframes, plus range controls, locks and Random. */
  let mySession = [];
  const getMine = () => { const v = store.get('gradientlab.mypalettes.v1'); return Array.isArray(v) ? v : mySession; };
  const setMine = list => { mySession = list; store.set('gradientlab.mypalettes.v1', list); };
  const LOCKS = { l: false, c: false, h: false };
  let makerSteps = 9, makerOpen = false, makerLive = [], makerSrc = 'favs', makerQ = '';
  const isLin = () => doc.palette.interp === 'linear';
  function copyText(text, msg) {
    try {
      navigator.clipboard.writeText(text).then(() => toast(msg), () => toast('Could not copy: the browser blocked the clipboard.', 'warn'));
    } catch { toast('Could not copy: the browser blocked the clipboard.', 'warn'); }
  }
  // first edit switches the colour source to Palette, so the mesh follows the maker
  function makerEdit() {
    if (doc.colorMode !== 'palette') { doc.colorMode = 'palette'; doc.harmony.on = false; refreshLeft(); toast('Colour source switched to Palette, so the mesh uses this palette.'); }
    if (doc.palette.source !== 'Palette maker') doc.palette.source = 'Palette maker';
    applyPalette(doc);
  }
  function reline(key, a0, a1, lo, hi) {
    const A = doc.palette.anchors, n = A.length, o0 = A[0][key], o1 = A[n - 1][key];
    A.forEach((x, i) => { const t = n > 1 ? i / (n - 1) : 0; x[key] = clamp(a0 + (a1 - a0) * t + (x[key] - (o0 + (o1 - o0) * t)), lo, hi); });
  }
  const avgC = () => doc.palette.anchors.reduce((s, a) => s + a.c, 0) / doc.palette.anchors.length;
  function randomPalette() {
    const A = doc.palette.anchors, n = A.length, R = (a, b) => a + (b - a) * Math.random();
    const lo = R(.12, .38), hi = R(.58, .92), down = Math.random() < .35;
    const peak = R(.08, .24), at = Math.random(), h0 = R(0, 360), travel = R(-150, 150);
    A.forEach((x, i) => {
      const t = n > 1 ? i / (n - 1) : 0;
      if (!LOCKS.l) x.l = clamp((down ? hi + (lo - hi) * t : lo + (hi - lo) * t) + R(-.035, .035), .03, .97);
      if (!LOCKS.c) x.c = clamp(peak * (1 - 1.4 * (t - at) * (t - at)) + R(-.02, .02), .01, .33);
      if (!LOCKS.h) x.h = h0 + travel * t + R(-12, 12);
    });
    if (!LOCKS.h && !LOCKS.l && !LOCKS.c) doc.palette.name = 'Random palette';
  }
  const LOCK_SVG = on => `<svg class="i" viewBox="0 0 24 24"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 ${on ? '8 0v4' : '7.5-1.5'}"/></svg>`;
  function lockBtn(key, label) {
    return h('button', { class: 'btn sm ghost icon-btn mk-lock' + (LOCKS[key] ? ' on' : ''), 'aria-pressed': String(LOCKS[key]), 'aria-label': `Lock ${label}`, title: LOCKS[key] ? `${label} is locked: Random leaves it alone` : `Lock ${label} so Random leaves it alone`, html: LOCK_SVG(LOCKS[key]),
      onclick: () => { LOCKS[key] = !LOCKS[key]; renderMakerPage(); } });
  }
  function curve(key, lo, hi, fmtAx, W = 280, H = 112) {
    const NS = 'http://www.w3.org/2000/svg', pad = 10, P = doc.palette;
    const svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`); svg.setAttribute('class', 'mk-curve');
    svg.setAttribute('role', 'img'); svg.setAttribute('aria-label', { l: 'Lightness', c: 'Chroma', h: 'Hue' }[key] + ' curve: drag the dots up or down');
    let range = [lo, hi], dragging = -1;
    const hueRange = () => { const hs = P.anchors.map(a => a.h); return [Math.floor((Math.min(...hs) - 25) / 10) * 10, Math.ceil((Math.max(...hs) + 25) / 10) * 10]; };
    const X = i => pad + (W - 2 * pad) * (P.anchors.length > 1 ? i / (P.anchors.length - 1) : .5);
    const Y = v => H - pad - (H - 2 * pad) * (clamp(v, range[0], range[1]) - range[0]) / (range[1] - range[0]);
    const draw = () => {
      if (key === 'h' && dragging < 0) range = hueRange();
      const line = Array.from({ length: 81 }, (_, k) => { const t = k / 80; return (k ? 'L' : 'M') + (pad + (W - 2 * pad) * t).toFixed(1) + ' ' + Y(GL_PAL.channel(P.anchors, key, t, isLin())).toFixed(1); }).join('');
      const stops = GL_PAL.steps(P.anchors, 12, isLin()).map((hx, i) => `<stop offset="${(i / 11).toFixed(3)}" stop-color="${hx}"/>`).join('');
      let s = `<defs><linearGradient id="mkg-${key}" x1="0" x2="1">${stops}</linearGradient></defs>`;
      s += `<rect x="${pad}" y="${pad}" width="${W - 2 * pad}" height="${H - 2 * pad}" rx="6" class="mk-bg"/>`;
      s += `<path d="${line}L${W - pad} ${H - pad}L${pad} ${H - pad}Z" fill="url(#mkg-${key})" opacity=".32"/><path d="${line}" class="mk-line"/>`;
      s += `<text x="${W - pad - 4}" y="${pad + 11}" class="mk-ax" text-anchor="end">${fmtAx(range[1])}</text><text x="${W - pad - 4}" y="${H - pad - 4}" class="mk-ax" text-anchor="end">${fmtAx(range[0])}</text>`;
      P.anchors.forEach((a, i) => { s += `<circle data-i="${i}" cx="${X(i).toFixed(1)}" cy="${Y(a[key]).toFixed(1)}" r="${i === ui.kf ? 8 : 6.5}" fill="${M.lchToHex(a.l, a.c, M.wrapHue(a.h))}" class="mk-node${i === ui.kf ? ' sel' : ''}"><title>Keyframe ${i + 1}</title></circle>`; });
      svg.innerHTML = s;
    };
    draw(); live.push(draw);
    svg.addEventListener('pointerdown', e => { const c = e.target.closest('circle[data-i]'); if (!c) return; dragging = +c.dataset.i; ui.kf = dragging; try { svg.setPointerCapture(e.pointerId); } catch { } e.preventDefault(); draw(); });
    svg.addEventListener('pointermove', e => {
      if (dragging < 0) return;
      const r = svg.getBoundingClientRect(), y = (e.clientY - r.top) / r.height * H;
      let v = range[0] + (H - pad - y) / (H - 2 * pad) * (range[1] - range[0]);
      v = key === 'h' ? clamp(v, range[0] - 40, range[1] + 40) : clamp(v, lo, hi);
      P.anchors[dragging][key] = v; makerEdit(); changed();
    });
    const up = () => { if (dragging < 0) return; dragging = -1; GL_PAL.unwrap(P.anchors); commit(); changed(true); };
    svg.addEventListener('pointerup', up); svg.addEventListener('pointercancel', up);
    return svg;
  }
  function openMaker() {
    closePop(); modals.slice().forEach(m => m.close());
    makerOpen = true; $('#makerPage').hidden = false; document.body.classList.add('maker-on');
    renderMakerPage();
    const b = $('#makerPage .mk-back'); if (b) b.focus();
  }
  // drop or paste a picture anywhere on the Palette Maker to make a palette from it
  {
    const pg = $('#makerPage'), hasFiles = e => [...((e.dataTransfer && e.dataTransfer.types) || [])].includes('Files');
    pg.addEventListener('dragover', e => { if (!hasFiles(e)) return; e.preventDefault(); pg.classList.add('drop-on'); });
    pg.addEventListener('dragleave', e => { if (!pg.contains(e.relatedTarget)) pg.classList.remove('drop-on'); });
    pg.addEventListener('drop', e => {
      if (!hasFiles(e)) return; e.preventDefault(); pg.classList.remove('drop-on');
      const f = [...e.dataTransfer.files].find(x => /^image\//.test(x.type));
      if (f) loadMakerImage(f); else toast('Drop an image file: JPG, PNG or WebP.');
    });
    document.addEventListener('paste', e => {
      if (!makerOpen || (e.target && e.target.matches && e.target.matches('input, textarea'))) return;
      const f = [...((e.clipboardData && e.clipboardData.files) || [])].find(x => /^image\//.test(x.type));
      if (f) { e.preventDefault(); loadMakerImage(f); }
    });
  }
  function closeMaker() {
    makerOpen = false; $('#makerPage').hidden = true; document.body.classList.remove('maker-on');
    refreshLeft(); renderLayers(); buildTabs(); buildInspector(); layoutBoard(); requestRender();
  }
  /* swatch exports */
  function aseBlob(name, hexes) {
    const parts = [];
    const u16 = v => { const b = new Uint8Array(2); new DataView(b.buffer).setUint16(0, v); return b; };
    const u32 = v => { const b = new Uint8Array(4); new DataView(b.buffer).setUint32(0, v); return b; };
    const f32 = v => { const b = new Uint8Array(4); new DataView(b.buffer).setFloat32(0, v); return b; };
    const str = s => { const a = new Uint8Array((s.length + 1) * 2), dv = new DataView(a.buffer); for (let i = 0; i < s.length; i++) dv.setUint16(i * 2, s.charCodeAt(i)); return a; };
    const block = (type, body) => { parts.push(u16(type), u32(body.reduce((n, b) => n + b.length, 0)), ...body); };
    const nm = s => [u16(s.length + 1), str(s)];
    block(0xC001, nm(name));
    hexes.forEach(hx => { const c = M.hexToSrgb(hx); block(0x0001, [...nm(hx.toUpperCase()), new TextEncoder().encode('RGB '), f32(c[0]), f32(c[1]), f32(c[2]), u16(2)]); });
    block(0xC002, []);
    return new Blob([new TextEncoder().encode('ASEF'), u16(1), u16(0), u32(hexes.length + 2), ...parts], { type: 'application/octet-stream' });
  }
  function exportSwatches(kind) {
    const P = doc.palette, name = (P.name || 'palette').trim(), file = name.replace(/[^\w\-]+/g, '-').replace(/^-+|-+$/g, '') || 'palette';
    const hexes = GL_PAL.steps(P.anchors, makerSteps, isLin());
    if (kind === 'hex') return copyText(hexes.join(', '), `Copied ${hexes.length} hex colours.`);
    if (kind === 'css') { const ang = P.angle == null ? 90 : P.angle; return copyText(`background: linear-gradient(${ang}deg, ${hexes.join(', ')});\nbackground: ${GL_PAL.css(P.anchors, ang, makerSteps, isLin())};`, 'Copied the CSS gradient.'); }
    if (kind === 'json') { GL_EXPORT.download(new Blob([JSON.stringify({ app: 'gradient-lab', appVersion: GL_VERSION, name, interp: P.interp, anchors: P.anchors, colors: hexes }, null, 1)], { type: 'application/json' }), `${file}.json`); return toast('Saved the palette as JSON.'); }
    if (kind === 'ase') { GL_EXPORT.download(aseBlob(name, hexes), `${file}.ase`); return toast('Saved Adobe swatches (.ase). Load it in Illustrator or Photoshop from the Swatches panel menu.'); }
    if (kind === 'svg') {
      const w = 120, svg = `<?xml version="1.0" encoding="UTF-8"?>\n<svg xmlns="http://www.w3.org/2000/svg" width="${w * hexes.length}" height="170" viewBox="0 0 ${w * hexes.length} 170"><title>${name.replace(/[<&>"]/g, '')}</title>` +
        hexes.map((hx, i) => `<g id="${hx.slice(1)}"><rect x="${i * w}" y="0" width="${w}" height="130" fill="${hx}"/><text x="${i * w + 10}" y="155" font-family="monospace" font-size="14" fill="#333">${hx}</text></g>`).join('') + '</svg>';
      GL_EXPORT.download(new Blob([svg], { type: 'image/svg+xml' }), `${file}-swatches.svg`); return toast('Saved swatches as SVG.');
    }
    if (kind === 'png') {
      const W = 1600, H = 700, c = document.createElement('canvas'); c.width = W; c.height = H;
      const x = c.getContext('2d'), sw = W / hexes.length;
      x.fillStyle = '#111116'; x.fillRect(0, 0, W, H);
      hexes.forEach((hx, i) => { x.fillStyle = hx; x.fillRect(Math.round(i * sw), 0, Math.ceil(sw), 560); x.fillStyle = '#e8e8ef'; x.font = '500 26px "Geist Mono", ui-monospace, monospace'; x.fillText(hx, i * sw + 16, 610); });
      x.fillStyle = '#8a8a96'; x.font = '500 24px Geist, system-ui, sans-serif'; x.fillText(name, 16, 670);
      c.toBlob(b => { if (b) { GL_EXPORT.download(b, `${file}-swatches.png`); toast('Saved swatches as PNG.'); } else toast('The browser could not make the PNG.', 'warn'); }, 'image/png');
    }
  }
  /* ── Palette Maker · Wheel tab: the palette's colours as dots on an OKLCH wheel,
     joined in order, with Adobe-style rules and moods applied to the keyframes ── */
  function mkRuleApply(rule, base) {
    const A = doc.palette.anchors, n = A.length, R = HARM[rule];
    if (!R || !R.off) return;
    const off = R.off(ui.mkSpread);
    A.forEach((a, k) => {
      const t = n > 1 ? k / (n - 1) : .5;
      a.h = base + off[k % off.length] * 360;
      if (rule === 'shades') a.l = .25 + .6 * t;
      if (rule === 'mono') { a.l = .3 + .55 * t; a.c = clamp(.05 + .15 * ((k * 7) % 5) / 4, .03, .3); }
    });
    GL_PAL.unwrap(A);
  }
  function makerWheelCards() {
    const P = doc.palette, S = 220, Cmax = .33;
    if (!HARM[ui.mkRule]) ui.mkRule = 'custom';
    if (ui.mkSpread == null) ui.mkSpread = .08;
    const cv = h('canvas', { width: S, height: S }), svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', `0 0 ${S} ${S}`);
    if (!wheelImg) {
      const x = cv.getContext('2d'), img = x.createImageData(S, S);
      for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) {
        const dx = i - S / 2 + .5, dy = S / 2 - j - .5, r = Math.hypot(dx, dy) / (S / 2), k = (j * S + i) * 4;
        if (r > 1) { img.data[k + 3] = 0; continue; }
        let Hd = Math.atan2(dy, dx) * 180 / Math.PI; if (Hd < 0) Hd += 360;
        const c = M.lchToSrgb(.72, r * Cmax, Hd);
        img.data[k] = c[0] * 255; img.data[k + 1] = c[1] * 255; img.data[k + 2] = c[2] * 255; img.data[k + 3] = 255;
      }
      wheelImg = img;
    }
    cv.getContext('2d').putImageData(wheelImg, 0, 0);
    const pos = a => { const r = Math.min(1, a.c / Cmax) * (S / 2 - 2), ang = M.wrapHue(a.h) * Math.PI / 180; return [S / 2 + r * Math.cos(ang), S / 2 - r * Math.sin(ang)]; };
    const draw = () => {
      const pts = P.anchors.map(pos);
      let s = `<polyline points="${pts.map(p => p.map(v => v.toFixed(1)).join(',')).join(' ')}" fill="none" stroke="rgba(255,255,255,.75)" stroke-width="1.5" stroke-dasharray="4 3"/>`;
      P.anchors.forEach((a, i) => {
        const [x, y] = pts[i], sel = i === ui.kf;
        s += `<circle data-i="${i}" cx="${x}" cy="${y}" r="${sel ? 11 : 9}" fill="${M.lchToHex(a.l, a.c, M.wrapHue(a.h))}" stroke="${sel ? '#fff' : 'rgba(0,0,0,.45)'}" stroke-width="2.5" style="cursor:grab"/>`;
        s += `<text x="${x}" y="${y}" text-anchor="middle" dominant-baseline="central" font-size="9" font-weight="700" fill="${a.l > .64 ? '#16161c' : '#fff'}" pointer-events="none">${i + 1}</text>`;
      });
      svg.innerHTML = s;
    };
    draw(); live.push(draw);
    let dragI = -1;
    svg.addEventListener('pointerdown', e => { const c = e.target.closest('circle[data-i]'); if (!c) return; dragI = +c.dataset.i; ui.kf = dragI; try { svg.setPointerCapture(e.pointerId); } catch { } draw(); });
    svg.addEventListener('pointermove', e => {
      if (dragI < 0) return;
      const r = svg.getBoundingClientRect(), x = (e.clientX - r.left) / r.width * S - S / 2, y = S / 2 - (e.clientY - r.top) / r.height * S;
      let Hd = Math.atan2(y, x) * 180 / Math.PI; if (Hd < 0) Hd += 360;
      const a = P.anchors[dragI];
      a.h = Hd + 360 * Math.round((a.h - Hd) / 360); a.c = clamp(Math.hypot(x, y) / (S / 2) * Cmax, 0, Cmax);
      if (ui.mkRule !== 'custom') { const off = HARM[ui.mkRule].off(ui.mkSpread); mkRuleApply(ui.mkRule, Hd - off[dragI % off.length] * 360); P.anchors[dragI].c = a.c; }
      makerEdit(); changed();                       // live: preview, bars and curves follow the drag
    });
    const up = () => { if (dragI < 0) return; dragI = -1; GL_PAL.unwrap(P.anchors); commit(); changed(true); };
    svg.addEventListener('pointerup', up); svg.addEventListener('pointercancel', up);
    // rules: previews built from the palette's first colour
    const base = M.wrapHue(P.anchors[0].h);
    const rules = h('div', { class: 'rules', role: 'group', 'aria-label': 'Colour rule' });
    Object.entries(HARM).forEach(([k, v]) => {
      const prev = Array.from({ length: 5 }, (_, s) => {
        if (!v.off) { const a = P.anchors[s % P.anchors.length]; return M.lchToHex(a.l, a.c, M.wrapHue(a.h)); }
        const off = v.off(ui.mkSpread), H = M.wrapHue(base + off[s % off.length] * 360);
        return M.lchToHex(k === 'shades' ? .3 + .55 * s / 4 : k === 'mono' ? .38 + .45 * s / 4 : .72, k === 'mono' ? .05 + .15 * ((s * 7) % 5) / 4 : k === 'shades' ? .12 : .15, H);
      });
      rules.append(h('button', { class: 'rule-chip', 'aria-pressed': String(ui.mkRule === k), onclick: () => { ui.mkRule = k; if (k !== 'custom') mkRuleApply(k, base); makerEdit(); commit(); changed(true); } },
        h('span', { class: 'mini' }, prev.map(c => h('i', { style: `background:${c}` }))), h('span', { class: 'rule-name' }, v.name)));
    });
    const moods = h('div', { class: 'moods', role: 'group', 'aria-label': 'Mood' });
    Object.entries(MOODS).forEach(([k, v]) => moods.append(h('button', { class: 'mood-chip', onclick: () => { P.anchors.forEach((a, i) => { const [L, C] = v[1][i % v[1].length]; a.l = L; a.c = C; }); makerEdit(); commit(); changed(true); } },
      h('i', { style: `background:linear-gradient(90deg, ${v[1].map(([L, C], i) => M.lchToHex(L, C, M.wrapHue(base + i * 25))).join(', ')})` }), v[0])));
    const spread = ui.mkRule !== 'custom' && !['mono', 'shades'].includes(ui.mkRule)
      ? slider({ label: 'Spread', min: 0, max: .5, step: .005, fmt: v => Math.round(v * 360) + '°', get: () => ui.mkSpread, set: v => { ui.mkSpread = v; mkRuleApply(ui.mkRule, M.wrapHue(P.anchors[0].h)); makerEdit(); } })
      : null;
    return [
      h('div', { class: 'mk-card' }, h('div', { class: 'mk-row' }, h('span', { class: 'glabel' }, 'Wheel'), h('span', { class: 'grow' }),
        qtip(ui.mkRule === 'custom' ? 'Drag each colour around the wheel: the angle is the hue, the distance from the centre is how vivid it is. The dashed line follows the palette in order.' : 'Drag any colour and the others follow the rule. Distance from the centre sets how vivid it is.')),
        h('div', { class: 'wheel-wrap' }, h('div', { class: 'wheel mk-wheel' }, cv, svg))),
      h('div', { class: 'mk-card' }, h('div', { class: 'mk-row' }, h('span', { class: 'glabel' }, 'Colour rule'), h('span', { class: 'grow' }), qtip('Rules set how the palette’s hues relate around the wheel, like Adobe Color. Custom leaves every colour free.')), rules, spread),
      h('div', { class: 'mk-card' }, h('div', { class: 'mk-row' }, h('span', { class: 'glabel' }, 'Mood')), moods)];
  }

  function openExportPop(anchor) {
    const steps = pickSeg([[5, '5'], [7, '7'], [9, '9'], [13, '13']], makerSteps, v => { makerSteps = +v; });
    openPop(anchor, [sec('Export swatches', TIP('Exports this many evenly spaced colours from the palette. ASE files load straight into Illustrator and Photoshop swatches.'),
      h('div', { class: 'mk-row' }, h('span', { class: 'glabel' }, 'Steps'), steps),
      h('div', { class: 'mk-exp' }, ...[['png', 'PNG'], ['svg', 'SVG'], ['ase', 'Adobe .ase'], ['json', 'JSON'], ['css', 'Copy CSS'], ['hex', 'Copy hex']].map(([k, l]) => h('button', { class: 'btn sm', onclick: () => exportSwatches(k) }, l))))], 'pop-export');
  }
  // Save project: name it and save now (projects also autosave); it shows on the main menu
  function openSavePop(anchor) {
    const inp = h('input', { class: 'txt', value: projectName(), 'aria-label': 'Project name', spellcheck: 'false' });
    const save = async () => {
      const nm = inp.value.trim().slice(0, 80) || 'Untitled';
      if (prefs.projectType === 'palette') doc.palette.name = nm; else doc.name = nm;
      commit(); await flushProject(); closePop(); refreshLeft();
      if (makerOpen) renderMakerPage();
      toast(`Saved “${nm}”. It’s under Recent projects on the main menu.`);
    };
    inp.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Enter') save(); });
    openPop(anchor, [sec('Save project', TIP('Projects also save automatically as you work. Give this one a name so it’s easy to find under Recent projects on the main menu.'),
      inp, h('button', { class: 'btn primary', onclick: save }, 'Save'))], 'pop-save');
    setTimeout(() => { inp.focus(); inp.select(); }, 30);
  }
  /* ── Palette Maker › Image: colours from a picture ──
     Dominant: k-means in OKLab finds the main colours (optionally favouring vivid ones).
     Along a line: samples colours in order between two handles you drag on the picture.
     The picture stays in memory only; the palette is what gets saved. */
  let mkImg = null;
  function loadMakerImage(file) {
    if (!file || !/^image\//.test(file.type || '')) { toast('That file is not an image.'); return; }
    const url = URL.createObjectURL(file), img = new Image();
    img.onload = () => {
      const S = 160, sc = Math.min(1, S / Math.max(img.naturalWidth, img.naturalHeight));
      const w = Math.max(1, Math.round(img.naturalWidth * sc)), hh = Math.max(1, Math.round(img.naturalHeight * sc));
      const c = document.createElement('canvas'); c.width = w; c.height = hh;
      const ctx = c.getContext('2d', { willReadFrequently: true });
      ctx.drawImage(img, 0, 0, w, hh);
      const px = ctx.getImageData(0, 0, w, hh).data, lab = new Float32Array(w * hh * 3), ok = new Uint8Array(w * hh);
      for (let i = 0; i < w * hh; i++) {
        const L = M.linToLab(M.toLin(px[i * 4] / 255), M.toLin(px[i * 4 + 1] / 255), M.toLin(px[i * 4 + 2] / 255));
        lab[i * 3] = L[0]; lab[i * 3 + 1] = L[1]; lab[i * 3 + 2] = L[2]; ok[i] = px[i * 4 + 3] > 127 ? 1 : 0;
      }
      if (mkImg) URL.revokeObjectURL(mkImg.url);
      mkImg = { url, name: (file.name || 'Image').replace(/\.[^.]+$/, '').slice(0, 60) || 'Image', w, h: hh, lab, ok, ar: img.naturalWidth / img.naturalHeight, line: [[.06, .5], [.94, .5]] };
      ui.mkTab = 'image'; prefs.mkTab = 'image'; savePrefs();
      imageToPalette(true);
      toast(`Made a palette from “${mkImg.name}”.`);
    };
    img.onerror = () => { URL.revokeObjectURL(url); toast('Could not read that image. Try a JPG, PNG or WebP.', 'warn'); };
    img.src = url;
  }
  // main colours: seeded k-means++ in OKLab, so the same picture always gives the same palette
  function dominantColours(k, vivid) {
    const { lab, ok, w, h: hh } = mkImg, N = w * hh, idx = [];
    for (let i = 0; i < N; i++) if (ok[i]) idx.push(i);
    if (!idx.length) return [];
    const wt = new Float32Array(N);
    idx.forEach(i => { const c = Math.hypot(lab[i * 3 + 1], lab[i * 3 + 2]); wt[i] = vivid ? .25 + c * 9 : 1; });
    const d2 = (i, c) => { const a = lab[i * 3] - c[0], b = lab[i * 3 + 1] - c[1], e = lab[i * 3 + 2] - c[2]; return a * a + b * b + e * e; };
    const rnd = M.mulberry32(7), cents = [];
    let pick = idx[Math.floor(rnd() * idx.length)];
    cents.push([lab[pick * 3], lab[pick * 3 + 1], lab[pick * 3 + 2]]);
    const best = new Float32Array(N).fill(1e9);
    while (cents.length < k) {
      let sum = 0; const c = cents[cents.length - 1];
      idx.forEach(i => { best[i] = Math.min(best[i], d2(i, c)); sum += best[i] * wt[i]; });
      if (sum <= 0) break;
      let r = rnd() * sum; pick = idx[idx.length - 1];
      for (const i of idx) { r -= best[i] * wt[i]; if (r <= 0) { pick = i; break; } }
      cents.push([lab[pick * 3], lab[pick * 3 + 1], lab[pick * 3 + 2]]);
    }
    const asg = new Int32Array(N);
    for (let it = 0; it < 14; it++) {
      const acc = cents.map(() => [0, 0, 0, 0]);
      idx.forEach(i => {
        let bi = 0, bd = 1e9; cents.forEach((c, j) => { const d = d2(i, c); if (d < bd) { bd = d; bi = j; } });
        asg[i] = bi; const A = acc[bi], ww = wt[i]; A[0] += lab[i * 3] * ww; A[1] += lab[i * 3 + 1] * ww; A[2] += lab[i * 3 + 2] * ww; A[3] += ww;
      });
      cents.forEach((c, j) => { const A = acc[j]; if (A[3] > 0) { c[0] = A[0] / A[3]; c[1] = A[1] / A[3]; c[2] = A[2] / A[3]; } });
    }
    // how much of the picture each colour covers, and the pixel closest to it (for the dots)
    return cents.map((c, j) => {
      let n = 0, bi = idx[0], bd = 1e9;
      idx.forEach(i => { if (asg[i] === j) { n++; const d = d2(i, c); if (d < bd) { bd = d; bi = i; } } });
      return { lab: c, share: n / idx.length, x: (bi % w + .5) / w, y: (Math.floor(bi / w) + .5) / hh };
    }).filter(c => c.share > 0);
  }
  // colours in order along the line, each averaged over a small disc so noise and grain don't spike it
  function lineColours(k) {
    const { lab, ok, w, h: hh, line: [a, b] } = mkImg, r = Math.max(1.5, Math.min(w, hh) * .03), out = [];
    for (let j = 0; j < k; j++) {
      const t = k > 1 ? j / (k - 1) : .5, x = (a[0] + (b[0] - a[0]) * t) * w, y = (a[1] + (b[1] - a[1]) * t) * hh;
      let s = [0, 0, 0], n = 0;
      for (let yy = Math.floor(y - r); yy <= Math.ceil(y + r); yy++) for (let xx = Math.floor(x - r); xx <= Math.ceil(x + r); xx++) {
        if (xx < 0 || yy < 0 || xx >= w || yy >= hh || (xx + .5 - x) ** 2 + (yy + .5 - y) ** 2 > r * r) continue;
        const i = yy * w + xx; if (!ok[i]) continue; s[0] += lab[i * 3]; s[1] += lab[i * 3 + 1]; s[2] += lab[i * 3 + 2]; n++;
      }
      if (!n) { const i = clamp(Math.floor(y), 0, hh - 1) * w + clamp(Math.floor(x), 0, w - 1); s = [lab[i * 3], lab[i * 3 + 1], lab[i * 3 + 2]]; n = 1; }
      out.push({ lab: s.map(v => v / n), x: x / w, y: y / hh });
    }
    return out;
  }
  function imageToPalette(final) {
    if (!mkImg) return;
    const P = doc.palette, k = P.anchors.length, mode = prefs.mkImgMode === 'line' ? 'line' : 'dominant';
    let cols = mode === 'line' ? lineColours(k) : dominantColours(k, prefs.mkImgVivid !== false);
    if (!cols.length) return;
    if (mode === 'dominant') {
      const sort = prefs.mkImgSort || 'light';
      if (sort === 'light') cols.sort((a, b) => a.lab[0] - b.lab[0]);
      else if (sort === 'amount') cols.sort((a, b) => b.share - a.share);
      else cols.sort((a, b) => Math.atan2(a.lab[2], a.lab[1]) - Math.atan2(b.lab[2], b.lab[1]));
      while (cols.length < k) cols.push(cols[cols.length - 1]);
    }
    mkImg.dots = cols;
    // OKLab → OKLCH, with hue unwrapped so the spline takes the short way between neighbours
    let prevH = null;
    P.anchors = cols.map(c => {
      const C = Math.hypot(c.lab[1], c.lab[2]); let H = M.wrapHue(Math.atan2(c.lab[2], c.lab[1]) * 180 / Math.PI);
      if (prevH != null) { H += 360 * Math.round((prevH - H) / 360); }
      if (C > .01) prevH = H; else if (prevH != null) H = prevH;
      return { l: clamp(c.lab[0], 0, 1), c: clamp(C, 0, .37), h: H };
    });
    makerEdit(); P.name = mkImg.name; P.source = 'Image';
    if (final) { commit(); changed(true); } else changed();
  }
  function makerImageCards() {
    if (!mkImg) {
      const pick = h('input', { type: 'file', accept: 'image/*', hidden: true, onchange: e => loadMakerImage(e.target.files[0]) });
      return [h('div', { class: 'mk-card' },
        h('div', { class: 'mk-drop', role: 'button', tabindex: 0, onclick: () => pick.click(), onkeydown: e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick.click(); } } },
          h('span', { class: 'mk-drop-ic', html: '<svg class="i" viewBox="0 0 24 24"><rect x="3" y="4" width="18" height="16" rx="3"/><circle cx="9" cy="10" r="1.8"/><path d="m4 18 5-5 4 4 3-3 4 4"/></svg>' }),
          h('b', {}, 'Choose an image'),
          h('span', {}, 'or drop one anywhere on this page, or paste it (⌘V)')), pick,
        h('p', { class: 'hint' }, 'Gradient Lab finds its main colours, or samples them in order along a line you drag across it. The image stays on this computer.'))];
    }
    const mode = prefs.mkImgMode === 'line' ? 'line' : 'dominant';
    const wrap = h('div', { class: 'mk-img', style: `aspect-ratio:${mkImg.ar.toFixed(4)}` }, h('img', { src: mkImg.url, alt: mkImg.name, draggable: 'false' }));
    const ov = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); ov.setAttribute('class', 'mk-img-ov'); wrap.append(ov);
    const hexOf = c => M.srgbToHex(M.labToLin(...c.lab).map(v => M.toGam(clamp(v, 0, 1))));
    const drawOv = () => {
      const W = wrap.clientWidth || 300, H = wrap.clientHeight || 200; ov.setAttribute('viewBox', `0 0 ${W} ${H}`);
      let s = '';
      if (mode === 'line') {
        const [a, b] = mkImg.line;
        s += `<line x1="${a[0] * W}" y1="${a[1] * H}" x2="${b[0] * W}" y2="${b[1] * H}" class="mk-ln"/>`;
        (mkImg.dots || []).forEach(d => { s += `<circle cx="${d.x * W}" cy="${d.y * H}" r="6" fill="${hexOf(d)}" class="mk-dot"/>`; });
        [a, b].forEach((q, i) => { s += `<circle cx="${q[0] * W}" cy="${q[1] * H}" r="9" class="mk-end" data-end="${i}"/>`; });
      } else (mkImg.dots || []).forEach(d => { s += `<circle cx="${d.x * W}" cy="${d.y * H}" r="7" fill="${hexOf(d)}" class="mk-dot"/>`; });
      ov.innerHTML = s;
    };
    requestAnimationFrame(drawOv);
    if (mode === 'line') {
      ov.addEventListener('pointerdown', e => {
        const r = wrap.getBoundingClientRect(), at = ev => [clamp((ev.clientX - r.left) / r.width, 0, 1), clamp((ev.clientY - r.top) / r.height, 0, 1)];
        const t = e.target.closest('[data-end]');
        // grab an end, or press anywhere else to start a new line there
        let end = t ? +t.dataset.end : 1;
        if (!t) { const q = at(e); mkImg.line = [q, q.slice()]; }
        e.preventDefault(); try { ov.setPointerCapture(e.pointerId); } catch { }
        const mv = ev => { mkImg.line[end] = at(ev); imageToPalette(false); drawOv(); };
        const up = () => { ov.removeEventListener('pointermove', mv); ov.removeEventListener('pointerup', up); const [a, b] = mkImg.line; if (Math.hypot(a[0] - b[0], a[1] - b[1]) < .02) mkImg.line = [[.06, .5], [.94, .5]]; imageToPalette(true); };
        ov.addEventListener('pointermove', mv); ov.addEventListener('pointerup', up);
        if (!t) mv(e);
      });
    }
    const pick = h('input', { type: 'file', accept: 'image/*', hidden: true, onchange: e => loadMakerImage(e.target.files[0]) });
    const rows = [
      h('div', { class: 'mk-row' }, h('span', { class: 'glabel' }, mkImg.name), h('span', { class: 'grow' }),
        h('button', { class: 'btn sm ghost', onclick: () => pick.click() }, 'Change'),
        h('button', { class: 'btn sm ghost', onclick: () => { URL.revokeObjectURL(mkImg.url); mkImg = null; renderMakerPage(); } }, 'Remove'), pick),
      wrap,
      pickSeg([['dominant', 'Main colours'], ['line', 'Along a line']], mode, v => { prefs.mkImgMode = v; savePrefs(); imageToPalette(true); })
    ];
    if (mode === 'dominant') {
      const vivid = h('input', { type: 'checkbox' }); vivid.checked = prefs.mkImgVivid !== false;
      vivid.onchange = () => { prefs.mkImgVivid = vivid.checked; savePrefs(); imageToPalette(true); };
      rows.push(
        h('div', { class: 'field-row' }, h('label', {}, 'Order'), pickSeg([['light', 'Dark → light'], ['hue', 'Hue'], ['amount', 'Most used']], prefs.mkImgSort || 'light', v => { prefs.mkImgSort = v; savePrefs(); imageToPalette(true); })),
        h('label', { class: 'check' }, h('span', { class: 'switch' }, vivid, h('span')), 'Favour vivid colours'),
        h('p', { class: 'hint' }, 'The − and + above set how many colours it finds.'));
    } else rows.push(h('p', { class: 'hint' }, 'Drag the two round handles, or press and drag anywhere on the picture to draw a new line. The colours follow it in order.'));
    return [h('div', { class: 'mk-card' }, ...rows)];
  }
  function renderMakerPage() {
    if (!makerOpen) return;
    const page = $('#makerPage'), P = doc.palette;
    const keep = { side: page.querySelector('.mk-side .mk-list') ? page.querySelector('.mk-side .mk-list').scrollTop : 0, ctrl: page.querySelector('.mk-ctrl') ? page.querySelector('.mk-ctrl').scrollTop : 0 };
    const saved = live; live = [];
    if (ui.kf == null || ui.kf >= P.anchors.length) ui.kf = 0;
    const lin = isLin(), n = P.anchors.length;
    // top bar
    const name = h('input', { class: 'txt mk-name', value: P.name, 'aria-label': 'Palette name', spellcheck: 'false' });
    name.onchange = () => { P.name = name.value.trim().slice(0, 80) || 'Untitled palette'; commit(); };
    const save = () => {
      const nm = (P.name || 'Untitled palette').trim();
      setMine([{ name: nm, anchors: P.anchors.map(a => ({ l: +a.l.toFixed(4), c: +a.c.toFixed(4), h: +a.h.toFixed(2) })), angle: P.angle == null ? 90 : P.angle, interp: P.interp, at: Date.now() }, ...getMine().filter(m => m.name !== nm)].slice(0, 300));
      toast(`Saved “${nm}” to My palettes.`); renderMakerPage();
    };
    const exportBtn = h('button', { class: 'btn', title: 'Export swatches', 'aria-haspopup': 'dialog', onclick: e => openExportPop(e.currentTarget), html: '<svg class="i" viewBox="0 0 24 24"><path d="M12 3v12"/><path d="m7 10 5 5 5-5"/><path d="M5 21h14"/></svg><span>Export</span>' });
    const sideBtn = h('button', { class: 'btn ghost icon-btn' + (prefs.mkSideClosed ? '' : ' on'), title: 'Show or hide the palette libraries', 'aria-label': 'Show or hide the palette libraries', 'aria-pressed': String(!prefs.mkSideClosed), html: '<svg class=\"i\" viewBox=\"0 0 24 24\"><rect x=\"3\" y=\"4\" width=\"18\" height=\"16\" rx=\"3\"/><path d=\"M9 4v16\"/></svg>',
      onclick: () => { prefs.mkSideClosed = !prefs.mkSideClosed; savePrefs(); page.querySelector('.mk-body').classList.toggle('side-closed', !!prefs.mkSideClosed); sideBtn.classList.toggle('on', !prefs.mkSideClosed); sideBtn.setAttribute('aria-pressed', String(!prefs.mkSideClosed)); } });
    const top = h('header', { class: 'mk-top' },
      h('button', { class: 'btn mk-back', title: 'Back to the main menu', onclick: () => openWelcome(), html: '<span class="logo"></span><span>Main menu</span>' }),
      sideBtn,
      h('div', { class: 'mk-title' }, h('b', {}, 'Palette Maker')),
      name, h('span', { class: 'spacer' }),
      exportBtn,
      h('button', { class: 'btn ghost', disabled: !undoStack.length ? true : null, onclick: undo, 'aria-label': 'Undo', title: 'Undo (⌘Z)', html: '<svg class="i" viewBox="0 0 24 24"><path d="M9 14 4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/></svg>' }),
      h('button', { class: 'btn ghost', disabled: !redoStack.length ? true : null, onclick: redo, 'aria-label': 'Redo', title: 'Redo (⇧⌘Z)', html: '<svg class="i" viewBox="0 0 24 24"><path d="m15 14 5-5-5-5"/><path d="M20 9H9.5a5.5 5.5 0 0 0 0 11H13"/></svg>' }),
      h('button', { class: 'btn', title: 'Keep this palette in your Palettes, under Mine', onclick: save }, 'Add to My palettes'),
      h('button', { class: 'btn primary', title: 'Save this project (name it first)', onclick: e => openSavePop(e.currentTarget), html: '<svg class="i" viewBox="0 0 24 24"><path d="M5 3h11l5 5v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z"/><path d="M7 3v5h8"/><rect x="7" y="13" width="10" height="8" rx="1"/></svg><span>Save</span>' }));
    // sidebar: libraries + export
    const list = h('div', { class: 'mk-list' });
    const srcSel = h('select', { class: 'sel-ctl', 'aria-label': 'Palette library' }, Object.entries(SRC_LABEL).map(([k, l]) => h('option', { value: k }, l)));
    srcSel.value = makerSrc;
    const search = h('input', { class: 'txt', type: 'search', placeholder: 'Search palettes', value: makerQ, 'aria-label': 'Search palettes' });
    const fillList = () => {
      list.innerHTML = '';
      const favs = new Set(getFavs());
      const items = paletteList(makerSrc).filter(it => !makerQ || it.name.toLowerCase().includes(makerQ));
      if (!items.length) list.append(h('div', { class: 'empty' }, makerSrc === 'favs' ? 'No favourites yet. Star a palette to keep it here.' : makerSrc === 'mine' ? 'Nothing saved yet. Press Save to My palettes.' : 'No palettes match.'));
      items.slice(0, 400).forEach(it => {
        const fav = favs.has(favKey(it));
        const star = h('button', { class: 'mk-star' + (fav ? ' on' : ''), 'aria-label': fav ? `Remove ${it.name} from favourites` : `Add ${it.name} to favourites`, html: STAR, onclick: e => { e.stopPropagation(); const k = favKey(it), f = getFavs(); setFavs(f.includes(k) ? f.filter(x => x !== k) : [k, ...f]); fillList(); } });
        list.append(h('div', { class: 'mk-item', role: 'button', tabindex: 0, title: `${it.name} · ${it.source}`, onclick: () => loadItem(it), onkeydown: e => { if (e.target === e.currentTarget && e.key === 'Enter') loadItem(it); } },
          h('span', { class: 'mk-item-strip', style: `background:${it.hexes ? GL_PAL.cssHexes(it.hexes, 90) : GL_PAL.css(it.anchors, 90, 12, it.interp === 'linear')}` }),
          h('span', { class: 'mk-item-name' }, it.name, makerSrc === 'favs' ? h('small', {}, it.source) : null), star));
      });
    };
    const loadItem = it => {
      const anchors = itemAnchors(it); if (!anchors) return;
      Object.assign(P, { name: it.name, source: it.source, angle: it.angle, anchors, interp: it.interp === 'linear' ? 'linear' : 'smooth' });
      ui.kf = 0; makerEdit(); P.source = it.source; commit(); changed(true); toast(`Loaded “${it.name}” into the maker.`);
    };
    srcSel.onchange = () => { makerSrc = srcSel.value; fillList(); list.scrollTop = 0; };
    search.oninput = () => { makerQ = search.value.trim().toLowerCase(); fillList(); };
    fillList();
    const stepsSeg = pickSeg([[5, '5'], [7, '7'], [9, '9'], [13, '13']], makerSteps, v => { makerSteps = +v; renderMakerPage(); });
    const side = h('aside', { class: 'mk-side' },
      h('div', { class: 'mk-side-sec mk-lib' }, h('div', { class: 'sec-title' }, 'Palette libraries', qtip('Click a palette to load it into the maker. Star it to keep it in Favourites.')), srcSel, search, list));
    // main preview
    // one bar per keyframe; Bars view swaps the space: bars grow up, the gradient shrinks to a strip on top
    const keyHex = P.anchors.map(a => M.lchToHex(a.l, a.c, M.wrapHue(a.h)));
    const main = h('main', { class: 'mk-main' + (ui.makerView !== 'gradient' ? ' bars' : '') },
      h('div', { class: 'mk-stage' }, h('div', { class: 'mk-big', style: `background:${GL_PAL.css(P.anchors, 90, 32, lin)}` }),
      h('div', { class: 'mk-stepbar' }, ...keyHex.map((hx, i) => h('button', { class: 'mk-stepcell' + (i === ui.kf ? ' sel' : ''), style: `background:${hx};color:${M.hexToLch(hx).L > .64 ? '#16161c' : '#ffffff'}`, title: `Keyframe ${i + 1}: copy ${hx}`, onclick: () => copyText(hx, `Copied ${hx}`) },
        h('span', { class: 'mk-cellnum' }, String(i + 1)), h('span', { class: 'mk-cellhex' }, hx))))),
      h('div', { class: 'mk-meta' }, h('b', {}, P.name || 'Untitled palette'), h('span', { class: 'muted' }, `${P.source} · ${n} keyframes · ${lin ? 'linear' : 'smooth'}`)));
    // controls
    const setCount = k => { P.anchors = GL_PAL.resample(P.anchors, k, lin); ui.kf = Math.min(ui.kf, k - 1); if (tab === 'image' && mkImg) { imageToPalette(true); return; } makerEdit(); commit(); changed(true); };
    const A = () => P.anchors, last = () => P.anchors[P.anchors.length - 1];
    const sw = h('div', { class: 'mk-swatches' }, ...P.anchors.map((a, i) => h('button', { class: 'mk-sw' + (i === ui.kf ? ' sel' : ''), style: `background:${M.lchToHex(a.l, a.c, M.wrapHue(a.h))}`, 'aria-label': `Keyframe ${i + 1}`, title: `Keyframe ${i + 1}`, onclick: () => { ui.kf = i; renderMakerPage(); } })));
    const count = h('div', { class: 'mk-count' },
      h('button', { class: 'btn sm ghost icon-btn', 'aria-label': 'Fewer keyframes', disabled: n <= 2 ? true : null, onclick: () => setCount(n - 1) }, '−'),
      h('span', { class: 'mono', title: 'Keyframes' }, String(n)),
      h('button', { class: 'btn sm ghost icon-btn', 'aria-label': 'More keyframes', disabled: n >= 8 ? true : null, onclick: () => setCount(n + 1) }, '+'));
    const CW = 380, CH = 130;
    const viewSeg = pickSeg([['bars', 'Bars'], ['gradient', 'Gradient']], ui.makerView === 'gradient' ? 'gradient' : 'bars', v => {
      ui.makerView = v; prefs.makerView = v; savePrefs();
      main.classList.toggle('bars', v === 'bars');   // class change only, so the swap animates
    });
    // live preview: big gradient, bars, swatches and meta follow every drag, not just the release
    const big = main.querySelector('.mk-big'), cells = [...main.querySelectorAll('.mk-stepcell')], swBtns = [...sw.querySelectorAll('.mk-sw')];
    live.push(() => {
      const L2 = isLin();
      big.style.background = GL_PAL.css(P.anchors, 90, 32, L2);
      P.anchors.forEach((a, i) => {
        const hx = M.lchToHex(a.l, a.c, M.wrapHue(a.h));
        if (cells[i]) { cells[i].style.background = hx; cells[i].style.color = M.hexToLch(hx).L > .64 ? '#16161c' : '#ffffff'; const t = cells[i].querySelector('.mk-cellhex'); if (t) t.textContent = hx; cells[i].title = `Keyframe ${i + 1}: copy ${hx}`; }
        if (swBtns[i]) swBtns[i].style.background = hx;
      });
    });
    const tab = ['graph', 'wheel', 'picker', 'image'].includes(ui.mkTab) ? ui.mkTab : 'wheel';
    const tabSeg = pickSeg([['wheel', 'Wheel'], ['graph', 'Graph'], ['picker', 'Picker'], ['image', 'Image']], tab, v => { ui.mkTab = v; prefs.mkTab = v; savePrefs(); renderMakerPage(); });
    let tabCards;
    if (tab === 'graph') {
      tabCards = [
        h('div', { class: 'mk-card' },
          h('div', { class: 'mk-pair' },
            slider({ label: 'Lightness start', min: 0, max: 1, step: .001, fmt: v => v.toFixed(3), get: () => A()[0].l, set: v => { reline('l', v, last().l, 0, 1); makerEdit(); } }),
            slider({ label: 'End', min: 0, max: 1, step: .001, fmt: v => v.toFixed(3), get: () => last().l, set: v => { reline('l', A()[0].l, v, 0, 1); makerEdit(); } }),
            lockBtn('l', 'lightness')),
          curve('l', 0, 1, v => v.toFixed(0), CW, CH)),
        h('div', { class: 'mk-card' },
          h('div', { class: 'mk-pair' },
            slider({ label: 'Chroma', min: 0, max: .33, step: .001, fmt: v => v.toFixed(3), get: avgC, set: v => { const k = avgC(); A().forEach(a => { a.c = clamp(k > .002 ? a.c * v / k : v, 0, .37); }); makerEdit(); } }),
            lockBtn('c', 'chroma')),
          curve('c', 0, .33, v => v.toFixed(2), CW, CH)),
        h('div', { class: 'mk-card' },
          h('div', { class: 'mk-pair' },
            slider({ label: 'Hue', min: 0, max: 360, step: 1, fmt: v => Math.round(v) + '°', get: () => M.wrapHue(A()[0].h), set: v => { const d = v - M.wrapHue(A()[0].h); A().forEach(a => { a.h += d; }); makerEdit(); }, track: () => `linear-gradient(90deg, ${Array.from({ length: 13 }, (_, i) => `oklch(.72 .14 ${i * 30})`).join(',')})` }),
            lockBtn('h', 'hue'),
            slider({ label: 'Travel', min: -360, max: 360, step: 1, fmt: v => (v > 0 ? '+' : '') + Math.round(v) + '°', get: () => last().h - A()[0].h, set: v => { const h0 = A()[0].h; reline('h', h0, h0 + v, -1e4, 1e4); makerEdit(); } })),
          curve('h', 0, 360, v => Math.round(M.wrapHue(v)) + '°', CW, CH))];
    } else if (tab === 'wheel') {
      tabCards = makerWheelCards();
    } else if (tab === 'image') {
      tabCards = makerImageCards();
    } else {
      const k = ui.kf;
      tabCards = [h('div', { class: 'mk-card' },
        h('div', { class: 'mk-row' }, h('span', { class: 'glabel' }, `Colour ${k + 1} of ${n}`), h('span', { class: 'grow' }), qtip('Pick a colour bar above (or in the preview), then set it here with the picker, a hex code or the sliders.')),
        colorCtl({
          label: 'Colour',
          get: () => { const a = P.anchors[ui.kf]; return { L: a.l, C: a.c, H: M.wrapHue(a.h) }; },
          set: c => { const a = P.anchors[ui.kf]; a.l = c.L; a.c = c.C; a.h = c.H + 360 * Math.round((a.h - c.H) / 360); makerEdit(); }
        }))];
      // in Picker, clicking a preview bar selects it
      cells.forEach((c, i) => c.addEventListener('click', () => { ui.kf = i; renderMakerPage(); }));
    }
    const ctrl = h('aside', { class: 'mk-ctrl' },
      h('div', { class: 'mk-card' }, h('div', { class: 'mk-row' }, h('span', { class: 'glabel' }, 'View'), viewSeg)),
      h('div', { class: 'mk-card' }, h('div', { class: 'mk-row' }, sw, count)),
      h('div', { class: 'mk-card mk-tabs' }, tabSeg),
      ...tabCards,
      h('div', { class: 'mk-card mk-actions' },
        h('button', { class: 'btn', onclick: () => { randomPalette(); makerEdit(); commit(); changed(true); }, html: '<svg class="i" viewBox="0 0 24 24"><rect x="3" y="3" width="18" height="18" rx="4"/><circle cx="8.5" cy="8.5" r="1.2" fill="currentColor"/><circle cx="15.5" cy="15.5" r="1.2" fill="currentColor"/><circle cx="12" cy="12" r="1.2" fill="currentColor"/></svg><span>Random</span>' }),
        pickSeg([['smooth', 'Smooth'], ['linear', 'Linear']], P.interp, v => { P.interp = v; makerEdit(); commit(); changed(true); }),
        h('button', { class: 'btn', title: 'Flip the palette end to end', onclick: () => { P.anchors.reverse(); makerEdit(); commit(); changed(true); } }, 'Reverse'),
        qtip('Graph: drag the dots on the curves. Wheel: drag the colours around the wheel, or pick a rule. Picker: choose one colour and set it exactly. Locks keep a channel as it is when you press Random.')));
    page.innerHTML = '';
    page.append(top, h('div', { class: 'mk-body' + (prefs.mkSideClosed ? ' side-closed' : '') }, side, main, ctrl));
    makerLive = live; live = saved;
    const nl = page.querySelector('.mk-side .mk-list'); if (nl) nl.scrollTop = keep.side;
    page.querySelector('.mk-ctrl').scrollTop = keep.ctrl;
  }

  function inspEffects() {
    const g = doc.grain, gl = doc.glow, w = doc.warp;
    const out = [
      fxSec('Blur', doc.blur, () => [slider({ label: 'Amount', min: 0, max: 5, step: .01, get: () => doc.blur.amount, set: v => doc.blur.amount = v }),
        TIP('Up to 1 softens the edges. 2 to 5 melts everything into a haze, good for calm LED backgrounds.')]),
      fxSec('Grain', g, () => [
        select({ label: 'Preset', options: Object.entries(GRAIN_PRESETS).map(([k, v]) => [k, v.name]), get: () => g.preset, set: v => { const pr = GRAIN_PRESETS[v]; Object.assign(g, { preset: v, amount: pr.amount, size: pr.size, rough: pr.rough, color: pr.color, resp: pr.resp, bite: pr.bite }); } }),
        slider({ label: 'Amount', min: 0, max: .4, step: .005, get: () => g.amount, set: v => g.amount = v }),
        slider({ label: 'Size', min: .3, max: 16, step: .05, get: () => g.size, set: v => g.size = v }),
        slider({ label: 'Bite', min: 0, max: 1, get: () => g.bite, set: v => g.bite = v }),
        slider({ label: 'Roughness', min: .1, max: .9, get: () => g.rough, set: v => g.rough = v }),
        slider({ label: 'Colour', min: 0, max: 1, get: () => g.color, set: v => g.color = v }),
        slider({ label: 'Mid response', min: 0, max: 1, get: () => g.resp, set: v => g.resp = v }),
        h('button', { class: 'btn sm', onclick: () => { g.seed = Math.floor(Math.random() * 999); changed(); commit(); } }, 'New grain seed')]),
      fxSec('Glow', gl, () => [
        slider({ label: 'Intensity', min: 0, max: 2, get: () => gl.intensity, set: v => gl.intensity = v }),
        slider({ label: 'Threshold', min: 0, max: 1, get: () => gl.threshold, set: v => gl.threshold = v }),
        slider({ label: 'Softness', min: 0, max: .5, get: () => gl.knee, set: v => gl.knee = v }),
        slider({ label: 'Radius', min: 0, max: 1, get: () => gl.radius, set: v => gl.radius = v }),
        colorCtl({ label: 'Tint', get: () => M.hexToLch(gl.tint), set: c => gl.tint = M.lchToHex(c.L, c.C, c.H) })]),
      fxSec('Liquid', doc.liquid, () => {
        const L = doc.liquid;
        return [
          slider({ label: 'Amount', min: 0, max: 1.5, step: .01, get: () => L.amount, set: v => L.amount = v }),
          slider({ label: 'Scale', min: .5, max: 8, step: .05, get: () => L.scale, set: v => L.scale = v }),
          slider({ label: 'Direction', min: -90, max: 90, step: 1, fmt: v => Math.round(v) + '°', get: () => L.angle, set: v => L.angle = v }),
          slider({ label: 'Stretch', min: 0, max: 1, step: .01, fmt: v => Math.round(v * 100) + '%', get: () => L.stretch, set: v => L.stretch = v }),
          slider({ label: 'Detail', min: 0, max: 1, step: .01, fmt: v => Math.round(v * 100) + '%', get: () => L.detail, set: v => L.detail = v }),
          slider({ label: 'Shine', min: 0, max: 1, step: .01, fmt: v => Math.round(v * 100) + '%', get: () => L.shine, set: v => L.shine = v }),
          select({ label: 'Flow in Motion', options: [[0, 'Still'], [1, '1 cycle per clip'], [2, '2 cycles per clip'], [3, '3 cycles per clip'], [4, '4 cycles per clip']], get: () => L.speed, set: v => L.speed = +v, struct: false }),
          h('button', { class: 'btn sm', onclick: () => { L.seed = Math.floor(Math.random() * 999); changed(); commit(); } }, 'New flow'),
          TIP('Liquid folds the whole image into flowing, marbled ribbons. Direction and Stretch line the folds up; Shine adds a glossy highlight along the ridges. In Motion it flows in whole cycles, so the loop stays seamless.')];
      }),
      fxSec('Shimmer', doc.shimmer, () => {
        const S = doc.shimmer;
        return [
          slider({ label: 'Strength', min: 0, max: 1.5, step: .01, fmt: v => Math.round(v * 100) + '%', get: () => S.amount, set: v => S.amount = v }),
          slider({ label: 'Angle', min: -90, max: 90, step: 1, fmt: v => Math.round(v) + '°', get: () => S.angle, set: v => S.angle = v }),
          slider({ label: 'Width', min: .01, max: .8, step: .005, fmt: v => Math.round(v * 100) + '%', get: () => S.width, set: v => S.width = v }),
          slider({ label: 'Softness', min: 0, max: 1, step: .01, fmt: v => Math.round(v * 100) + '%', get: () => S.soft, set: v => S.soft = v }),
          slider({ label: 'Spacing', min: .3, max: 3, step: .01, fmt: v => v.toFixed(2) + '×', get: () => S.spacing, set: v => S.spacing = v }),
          slider({ label: 'Sparkle', min: 0, max: 1, step: .01, fmt: v => v ? Math.round(v * 100) + '%' : 'Off', get: () => S.sparkle, set: v => S.sparkle = v }),
          slider({ label: 'Light areas only', min: 0, max: 1, step: .01, fmt: v => Math.round(v * 100) + '%', get: () => S.mask, set: v => S.mask = v }),
          ui.mode === 'motion'
            ? select({ label: 'Sweeps in Motion', options: [1, 2, 3, 4, 6, 8].map(n => [n, n === 1 ? '1 sweep per clip' : n + ' sweeps per clip']), get: () => S.speed, set: v => S.speed = +v, struct: false })
            : slider({ label: 'Position', min: 0, max: 1, step: .005, fmt: v => Math.round(v * 100) + '%', get: () => S.pos, set: v => S.pos = v }),
          colorCtl({ label: 'Tint', get: () => M.hexToLch(S.tint), set: c => S.tint = M.lchToHex(c.L, c.C, c.H) }),
          TIP('Shimmer sweeps a soft band of light across the image, like a glint on foil. Sparkle adds twinkling specks inside the band, and Light areas only keeps it off the dark parts. In Motion it sweeps a whole number of times per clip, so the loop stays seamless. Glow picks it up too.')];
      }),
      fxSec('Bars', doc.bars, () => {
        const B = doc.bars;
        return [
          slider({ label: 'Bars', min: 2, max: 40, step: 1, get: () => B.count, set: v => B.count = v }),
          slider({ label: 'Angle', min: -90, max: 90, step: 1, fmt: v => Math.round(v) + '°', get: () => B.angle, set: v => B.angle = v }),
          select({ label: 'Mirror', options: [['off', 'Off'], ['alt', 'Every other bar'], ['inside', 'Inside each bar'], ['all', 'Every bar']], get: () => B.mirror, set: v => B.mirror = v, struct: false }),
          slider({ label: 'Offset', min: 0, max: 1, step: .01, fmt: v => Math.round(v * 100) + '%', get: () => B.offset, set: v => B.offset = v }),
          slider({ label: 'Gap', min: 0, max: .6, step: .005, fmt: v => Math.round(v * 100) + '%', get: () => B.gap, set: v => B.gap = v }),
          slider({ label: 'Gap darkness', min: 0, max: 1, step: .01, fmt: v => Math.round(v * 100) + '%', get: () => B.gapDark, set: v => B.gapDark = v }),
          slider({ label: 'Edge softness', min: 0, max: 1, step: .01, fmt: v => Math.round(v * 100) + '%', get: () => B.soft, set: v => B.soft = v }),
          slider({ label: 'Depth', min: 0, max: 1, step: .01, fmt: v => Math.round(v * 100) + '%', get: () => B.depth, set: v => B.depth = v }),
          slider({ label: 'Slide in Motion', min: 0, max: .5, step: .005, fmt: v => v ? Math.round(v * 100) + '%' : 'Off', get: () => B.slide, set: v => B.slide = v }),
          select({ label: 'Slide speed', options: [[1, '1 cycle per clip'], [2, '2 cycles per clip'], [3, '3 cycles per clip'], [4, '4 cycles per clip']], get: () => B.slideSpeed, set: v => B.slideSpeed = +v, struct: false }),
          TIP('Bars slices the image into strips. Offset slides neighbouring bars opposite ways. Mirror picks what flips: every other bar, each bar about its own centre line, or every bar. Depth shades each strip like a bevel. In Motion the bars slide back and forth and stay seamless.')];
      }),
      fxSec('Bands', doc.bands, () => [slider({ label: 'Steps', min: 2, max: 24, step: 1, get: () => doc.bands.steps, set: v => doc.bands.steps = v })]),
      csec('Vignette', 'fx:vignette',
        slider({ label: 'Amount', min: 0, max: 1, fmt: v => (v ? Math.round(v * 100) + '%' : 'Off'), get: () => doc.vignette, set: v => doc.vignette = v })),
      fxSec('Warp', w, () => [
        seg({ label: 'Warp mode', options: [['grid', 'Grid'], ['pins', 'Pins']], get: () => w.mode, set: v => w.mode = v }),
        ...(w.mode === 'grid' ? [
          slider({ label: 'Grid lines', min: 2, max: 8, step: 1, get: () => w.gridLines, set: v => { if (v !== w.gridLines) { w.gridLines = v; w.gridPoints = gridFor(v); } }, struct: false }),
          TIP('Drag the lattice points on the canvas to bend the gradient.'),
          h('button', { class: 'btn sm', onclick: () => { w.gridPoints = gridFor(w.gridLines); changed(); commit(); } }, 'Reset grid')
        ] : [
          slider({ label: 'Pin radius', min: .03, max: .6, step: .005, get: () => w.pinRadius, set: v => { w.pinRadius = v; w.pins.forEach(p => p.radius = v); } }),
          slider({ label: 'Strength', min: 0, max: 2, get: () => w.pinStrength, set: v => { w.pinStrength = v; w.pins.forEach(p => p.strength = v); } }),
          TIP('Click the canvas to drop a pin, then drag it.'),
          h('button', { class: 'btn sm', onclick: () => { w.pins = []; changed(); commit(); } }, 'Clear pins')
        ]),
        TIP('While warp is on, point handles are hidden and double-click does not add points.')])
    ];
    return out;
  }
  const mmss = s => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
  function inspMotion() {
    const m = doc.motion, p = selPt();
    const sizeGrid = h('div', { class: 'size-grid' });
    LED_SIZES.forEach(([n, w, hh]) => sizeGrid.append(h('button', { class: 'btn sm' + (doc.w === w && doc.h === hh ? ' primary' : ''), onclick: () => setCanvasSize(w, hh) }, `${n} · ${w}×${hh}`)));
    sizeGrid.append(h('button', { class: 'btn sm', onclick: e => openCanvasPop(e.currentTarget) }, 'Custom size…'));
    return [
      csec('Clip', 'mo:loop',
        slider({ label: 'Clip length', min: 5, max: 300, step: 1, fmt: mmss, get: () => m.loop, set: v => { const old = m.loop; m.loop = v; doc.points.forEach(q => { q.keys.forEach(k => k.t = Math.min(k.t, v - 1 / m.fps)); q.keys = q.keys.filter((k, j, a) => !j || Math.abs(k.t - a[j - 1].t) > .5 / m.fps); }); clampTime(); updateTimeline(); if (old !== v && ui.kfOpen) renderKeyDock(); } }),
        select({ label: 'Frame rate', options: [24, 25, 30, 50, 60].map(f => [f, f + ' fps']), get: () => m.fps, set: v => { m.fps = +v; updateTimeline(); }, struct: false }),
        TIP('Clip length is how long the video runs. Every movement completes whole cycles in that time, so the last frame flows straight back into the first.')),
      csec('Keyframes', 'mo:keys',
        h('button', { class: 'btn' + (ui.kfOpen ? ' primary' : ''), onclick: () => { openKeys(); buildInspector(); } }, ui.kfOpen ? 'Hide keyframe timeline' : 'Open keyframe timeline'),
        p ? h('div', { class: 'kf-pt-row' },
          h('button', { class: 'btn sm', title: 'Keyframe the selected point at the playhead (K)', onclick: () => keyAndStep() }, '◆ Key point ' + (doc.points.indexOf(p) + 1) + ' here  (K)'),
          p.keys.length ? h('button', { class: 'btn sm ghost', onclick: () => { p.keys = []; if (ui.kfSel && ui.kfSel.id === p.id) ui.kfSel = null; changed(true); renderKeyDock(); commit(); toast('Keyframes cleared for this point.'); } }, `Clear ${p.keys.length}`) : null) : null,
        TIP('Set keyframes to move points by hand: position, size, rotation and opacity. Each keyframe has its own easing (smooth, spring, bounce and more) and padding. Movement below still plays on top; set it to zero for pure keyframed motion.')),
      csec('Movement', 'mo:move',
        select({ label: 'Speed', options: [[1, '1 cycle per clip'], [2, '2 cycles per clip'], [3, '3 cycles per clip'], [4, '4 cycles per clip']], get: () => m.speed, set: v => m.speed = +v, struct: false }),
        slider({ label: 'Drift', min: 0, max: .3, step: .002, get: () => m.drift, set: v => m.drift = v }),
        slider({ label: 'Wander', min: 0, max: .2, step: .002, get: () => m.wander, set: v => m.wander = v }),
        slider({ label: 'Pulse', min: 0, max: .3, step: .002, fmt: v => '±' + Math.round(v * 100) + '%', get: () => m.pulse, set: v => m.pulse = v }),
        slider({ label: 'Breathe', min: 0, max: .3, step: .002, fmt: v => '±' + Math.round(v * 100) + '%', get: () => m.breathe, set: v => m.breathe = v }),
        slider({ label: 'Sway', min: 0, max: 45, step: .5, fmt: v => '±' + v.toFixed(1) + '°', get: () => m.sway, set: v => m.sway = v }),
        slider({ label: 'Wave', min: 0, max: .2, step: .002, get: () => m.wave, set: v => m.wave = v }),
        select({ label: 'Orbit', options: [[0, 'Off'], [1, '1 turn clockwise'], [2, '2 turns clockwise'], [-1, '1 turn anticlockwise'], [-2, '2 turns anticlockwise']], get: () => m.orbit, set: v => m.orbit = +v, struct: false }),
        select({ label: 'Spin', options: [[0, 'Off'], [1, '1 turn clockwise'], [2, '2 turns clockwise'], [-1, '1 turn anticlockwise'], [-2, '2 turns anticlockwise']], get: () => m.spin, set: v => m.spin = +v, struct: false }),
        TIP('Drift moves each point on its own path. Wander is a looser, more organic drift. Pulse sizes points up and down on their own; Breathe sizes them all together. Sway rocks each point. Wave sends a ripple across the canvas. Orbit turns the whole layout around the centre, and Spin turns each point in place.'),
        slider({ label: 'Hue swing', min: 0, max: 90, step: 1, fmt: v => '±' + Math.round(v) + '°', get: () => m.hueSwing, set: v => m.hueSwing = v }),
        toggle({ label: 'Full hue cycle (one turn per loop)', get: () => m.hueCycle, set: v => m.hueCycle = v }),
        doc.colorMode === 'palette'
          ? select({ label: 'Colour flow along the palette', options: [[0, 'Off'], [1, '1 pass per loop'], [2, '2 passes per loop'], [3, '3 passes per loop'], [4, '4 passes per loop']], get: () => doc.palette.flow, set: v => doc.palette.flow = +v, struct: false })
          : TIP('Colour flow (points travelling through a palette) is available when Colour source is set to Palette.')),
      p ? csec('Selected point', 'mo:point',
        slider({ label: 'Drift amount', min: 0, max: 3, step: .01, fmt: v => Math.round(v * 100) + '%', get: () => p.mo.amt, set: v => p.mo.amt = v }),
        h('button', { class: 'btn sm', onclick: () => { const a = p.mo.amt; p.mo = randMo(); p.mo.amt = a; changed(); commit(); } }, 'New motion path')) : null,
      csec('Film & LED', 'mo:film',
        toggle({ label: 'Moving grain', get: () => m.grainMove, set: v => m.grainMove = v }),
        m.grainMove ? select({ label: 'Grain rate', options: [6, 12, 24, 30, 60].map(f => [f, f + ' per second']), get: () => m.grainFps, set: v => m.grainFps = +v, struct: false }) : null,
        slider({ label: 'Black floor', min: 0, max: .08, step: .001, fmt: v => (v * 100).toFixed(1) + '%', get: () => m.floor, set: v => m.floor = v }),
        TIP('Black floor lifts the deepest shadows a little so dark gradients don’t break into blocks on LED panels. Moving grain needs more bitrate; turn it off for smaller files.')),
      csec('LED canvas', 'mo:led', sizeGrid)
    ];
  }
  function inspVector() {
    const opts = [['editable', 'Editable layers', 'One named layer per colour point, with gradient fills you can edit. Close to the canvas, not identical.'],
      ['exact', 'Exact + editable', 'A full-resolution image at the bottom (with effects baked in), and the editable layers above it, hidden.'],
      ['outlines', 'Outlines only', 'Just the shape paths, for cutting or reuse.']];
    const cards = h('div', { class: 'cards' });
    opts.forEach(([k, t, d]) => cards.append(h('button', { class: 'card-opt', 'aria-pressed': String(ui.vecStyle === k), onclick: () => { ui.vecStyle = k; savePrefs(); buildInspector(); } }, h('i', { class: 'dot' }), h('div', {}, h('b', {}, t), h('span', {}, d)))));
    return [
      csec('Illustrator export', 'vec:export', cards,
        toggle({ label: 'Preview the SVG on the canvas', get: () => ui.vecPreview, set: v => { ui.vecPreview = v; savePrefs(); svgPreviewSoon(true); }, struct: false }),
        h('button', { class: 'btn primary', onclick: () => GL_EXPORT.open() }, 'Export SVG…')),
      csec('What carries over', 'vec:carry',
        TIP('Shapes, colours, two-colour fills, falloff, opacity and blend modes become editable SVG. Grain, glow, blur, warp, liquid, shimmer, bars, bands, text and texture layers, Magnet and global colour have no vector version: they are baked into the image layer in “Exact + editable”, and left out of the other styles.'),
        TIP('In Illustrator use File › Open on the .svg, then File › Save As to keep it as an .ai file.'))
    ];
  }

  /* ── Layers ── */
  let dragLayer = null;
  /* ── Text and texture layers (above the gradient) ── */
  const selLayer = () => (ui.lsel && doc.layers.find(L => L.id === ui.lsel)) || null;
  const layerTitle = L => L.type === 'texture' ? L.name || 'Texture' : (String(L.text).split('\n').find(s => s.trim()) || 'Text').slice(0, 28);
  const EYE_ON = '<svg class="i" viewBox="0 0 24 24"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>';
  const EYE_OFF = '<svg class="i" viewBox="0 0 24 24"><path d="M3 3l18 18"/><path d="M10.6 5.1A10 10 0 0 1 12 5c6.4 0 10 7 10 7a17 17 0 0 1-3.2 4"/><path d="M6.6 6.6C3.7 8.4 2 12 2 12s3.6 7 10 7a9.6 9.6 0 0 0 5.4-1.6"/></svg>';
  function selectLayer(id) { ui.lsel = id; ui.gizmoOff = false; if (id) ui.open.layer = true; renderLayers(); buildInspector(); drawOverlay(); }
  function addLayer(type, preset) {
    if (doc.layers.length >= 12) { toast('12 layers is the limit.'); return; }
    const L = GL_LAYERS.defaults(type, preset);
    doc.layers.push(L); ui.lsel = L.id; ui.open.layer = true; if (preset === 'grid') ui.open['fx:word grid'] = true;
    changed(true); commit(); drawOverlay();
    toast(type === 'texture' ? 'Texture added. Pick one in the layer settings, or import your own.' : preset === 'grid' ? 'Word grid added. Type one word per line; the grid repeats them.' : 'Text added. Type in the layer settings and drag it on the canvas.');
  }
  function deleteLayer(L) {
    doc.layers = doc.layers.filter(q => q !== L); if (ui.lsel === L.id) ui.lsel = null;
    GL_LAYERS.forget(doc.layers.map(q => q.id)); changed(true); commit(); drawOverlay();
  }
  function openAddLayerMenu(anchor) {
    const item = (label, sub, fn) => h('button', { class: 'menu-item', role: 'menuitem', onclick: () => { closePop(); fn(); } }, h('span', {}, label, h('small', { class: 'menu-sub' }, sub)));
    openPop(anchor, [h('div', { class: 'menu', role: 'menu', 'aria-label': 'Add a layer' },
      item('Text', 'A word or a few lines', () => addLayer('text')),
      item('Word grid', 'Words repeated in offset rows', () => addLayer('text', 'grid')),
      item('Texture', 'Paper, linen, concrete or your own image', () => addLayer('texture')))], 'pop-menu pop-addlayer');
  }
  $('#btnAddLayer').onclick = e => { if (pop && pop.classList.contains('pop-addlayer')) closePop(); else openAddLayerMenu(e.currentTarget); };
  function openOverMenu(L) {
    selectLayer(L.id);
    const i = doc.layers.indexOf(L), n = doc.layers.length;
    const anchor = $('#overList').children[n - 1 - i].querySelector('.lmore');
    const item = (label, fn, opts = {}) => h('button', { class: 'menu-item' + (opts.danger ? ' danger' : ''), role: 'menuitem', disabled: opts.disabled ? true : null, onclick: () => { closePop(); fn(); } }, h('span', {}, label), opts.key ? h('kbd', {}, opts.key) : null);
    const move = d => { const [m] = doc.layers.splice(i, 1); doc.layers.splice(i + d, 0, m); changed(true); commit(); };
    openPop(anchor, [h('div', { class: 'menu', role: 'menu', 'aria-label': layerTitle(L) },
      item('Duplicate', () => { const c = GL_LAYERS.normalize(Object.assign(JSON.parse(JSON.stringify(L)), { id: undefined })); c.id = 'L' + uid(); if (c.type === 'text') { c.x += .03; c.y += .03; } doc.layers.splice(i + 1, 0, c); ui.lsel = c.id; changed(true); commit(); drawOverlay(); }, { disabled: n >= 12 }),
      item('Move up', () => move(1), { disabled: i === n - 1 }),
      item('Move down', () => move(-1), { disabled: i === 0 }),
      item(L.on ? 'Hide' : 'Show', () => { L.on = !L.on; changed(); commit(); }),
      h('div', { class: 'menu-sep' }),
      item('Delete', () => deleteLayer(L), { danger: true, key: '⌫' }))], 'pop-menu');
  }
  function renderOverList() {
    const ol = $('#overList'); ol.innerHTML = '';
    // top of the list is the top of the stack
    doc.layers.slice().reverse().forEach(L => {
      const eye = h('button', { class: 'leye', 'aria-label': L.on ? 'Hide layer' : 'Show layer', title: L.on ? 'Hide' : 'Show', html: L.on ? EYE_ON : EYE_OFF });
      eye.addEventListener('click', e => { e.stopPropagation(); L.on = !L.on; changed(); commit(); });
      const more = h('button', { class: 'leye lmore', 'aria-label': `More actions for ${layerTitle(L)}`, 'aria-haspopup': 'menu', title: 'More', html: '<svg class="i" viewBox="0 0 24 24"><circle cx="5" cy="12" r="1.4" fill="currentColor"/><circle cx="12" cy="12" r="1.4" fill="currentColor"/><circle cx="19" cy="12" r="1.4" fill="currentColor"/></svg>' });
      more.addEventListener('click', e => { e.stopPropagation(); openOverMenu(L); });
      const icon = L.type === 'texture'
        ? h('span', { class: 'lsw ltex', 'aria-hidden': 'true' })
        : h('span', { class: 'lsw ltxt', style: `color:${L.color}`, 'aria-hidden': 'true' }, L.grid.on ? '▦' : 'T');
      const tag = L.key !== 'none' ? (L.key === 'stencil' ? 'Stencil' : 'Knockout') : L.blend !== 'normal' ? (GL_LAYERS.BLEND_MODES.find(b => b[0] === L.blend) || [, ''])[1] : (L.type === 'text' && L.grid.on ? 'Word grid' : '');
      const li = h('li', { class: 'layer over' + (L.id === ui.lsel ? ' sel' : '') + (L.on ? '' : ' off') },
        h('span', { class: 'lnum mono' }, L.type === 'texture' ? 'TX' : 'T'), icon,
        h('span', { class: 'lname' }, layerTitle(L), tag ? h('small', {}, tag) : null), eye, more);
      li.addEventListener('click', () => selectLayer(L.id));
      ol.append(li);
    });
    ol.hidden = !doc.layers.length;
  }
  function renderLayers() {
    renderOverList();
    const ol = $('#layerList'), keepTop = ol.scrollTop; ol.innerHTML = '';
    if (!doc.points.length) ol.append(h('li', { class: 'empty' }, 'No points yet. Double-click the canvas or press + to add one.'));
    doc.points.forEach((p, i) => {
      const a = M.cssLch(p.L, p.C, p.H), b = M.cssLch(p.L2, p.C2, p.H2);
      const sw = p.fill === 1 ? `linear-gradient(135deg in oklch, ${a}, ${b})` : p.fill === 2 ? `radial-gradient(circle in oklch, ${a}, ${b})` : a;
      const eye = h('button', { class: 'leye', 'aria-label': p.on ? 'Hide point' : 'Show point', title: p.on ? 'Hide' : 'Show', html: p.on ? '<svg class="i" viewBox="0 0 24 24"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>' : '<svg class="i" viewBox="0 0 24 24"><path d="M3 3l18 18"/><path d="M10.6 5.1A10 10 0 0 1 12 5c6.4 0 10 7 10 7a17 17 0 0 1-3.2 4"/><path d="M6.6 6.6C3.7 8.4 2 12 2 12s3.6 7 10 7a9.6 9.6 0 0 0 5.4-1.6"/></svg>' });
      eye.addEventListener('click', e => { e.stopPropagation(); p.on = !p.on; changed(); commit(); });
      const more = h('button', { class: 'leye lmore', 'aria-label': `More actions for point ${i + 1}`, 'aria-haspopup': 'menu', title: 'More', html: '<svg class="i" viewBox="0 0 24 24"><circle cx="5" cy="12" r="1.4" fill="currentColor"/><circle cx="12" cy="12" r="1.4" fill="currentColor"/><circle cx="19" cy="12" r="1.4" fill="currentColor"/></svg>' });
      more.addEventListener('click', e => { e.stopPropagation(); openLayerMenu(more, p); });
      const li = h('li', { class: 'layer' + (p.id === ui.sel && !ui.lsel ? ' sel' : '') + (p.on ? '' : ' off'), draggable: 'true' },
        h('span', { class: 'lnum mono' }, i + 1), h('span', { class: 'lsw', style: `background:${sw}` }),
        h('span', { class: 'lname' }, SHAPES[p.shape], p.blend ? h('small', {}, BLENDS[p.blend]) : null), eye, more);
      li.addEventListener('click', () => { ui.sel = p.id; ui.lsel = null; ui.gizmoOff = false; renderLayers(); buildInspector(); drawOverlay(); });
      li.addEventListener('dragstart', e => { dragLayer = i; e.dataTransfer.effectAllowed = 'move'; });
      li.addEventListener('dragover', e => { e.preventDefault(); li.classList.add('drop-before'); });
      li.addEventListener('dragleave', () => li.classList.remove('drop-before'));
      li.addEventListener('drop', e => {
        e.preventDefault(); if (dragLayer == null || dragLayer === i) return;
        const [m] = doc.points.splice(dragLayer, 1); doc.points.splice(dragLayer < i ? i - 1 : i, 0, m); dragLayer = null; changed(true); commit();
      });
      ol.append(li);
    });
    // Canvas: always the bottom layer. Can't be moved or deleted; the eye makes the backdrop transparent.
    const pick = h('input', { type: 'color', value: doc.bg, 'aria-label': 'Backdrop colour' });
    pick.addEventListener('click', e => e.stopPropagation());
    pick.addEventListener('input', () => { doc.bg = pick.value; refreshLeft(); requestRender(); svgPreviewSoon(); cv.querySelector('.lsw').style.background = doc.bg; });
    pick.addEventListener('change', () => { commit(); renderLayers(); });
    const cvEye = h('button', { class: 'leye', 'aria-label': doc.transparent ? 'Show backdrop (currently transparent)' : 'Make backdrop transparent', title: doc.transparent ? 'Transparent: click to show the backdrop' : 'Make the backdrop transparent (PNG, SVG)',
      html: doc.transparent ? '<svg class="i" viewBox="0 0 24 24"><path d="M3 3l18 18"/><path d="M10.6 5.1A10 10 0 0 1 12 5c6.4 0 10 7 10 7a17 17 0 0 1-3.2 4"/><path d="M6.6 6.6C3.7 8.4 2 12 2 12s3.6 7 10 7a9.6 9.6 0 0 0 5.4-1.6"/></svg>' : '<svg class="i" viewBox="0 0 24 24"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>' });
    cvEye.addEventListener('click', e => { e.stopPropagation(); doc.transparent = !doc.transparent; board.classList.toggle('transparent', doc.transparent); requestRender(); svgPreviewSoon(); renderLayers(); commit(); toast(doc.transparent ? 'Backdrop is transparent. PNG and SVG exports keep it see-through.' : 'Backdrop is back.'); });
    const cv = h('li', { class: 'layer canvas-layer' + (doc.transparent ? ' off' : ''), title: 'Canvas: the backdrop behind every point' },
      h('span', { class: 'lnum mono', title: 'Background' }, 'BG'),
      h('span', { class: 'lsw' + (doc.transparent ? ' checker' : ''), style: doc.transparent ? '' : `background:${doc.bg}`, title: 'Backdrop colour' }, pick),
      h('span', { class: 'lname' }, 'Canvas'), cvEye);
    const cvRow = $('#canvasRow'); cvRow.innerHTML = ''; cvRow.append(cv);
    // the list holds eight rows and scrolls past that; keep the scroll and show the selected row
    ol.scrollTop = keepTop;
    const selLi = ol.querySelector('.layer.sel');
    if (selLi) { const top = selLi.offsetTop, bot = top + selLi.offsetHeight; if (top < ol.scrollTop) ol.scrollTop = top; else if (bot > ol.scrollTop + ol.clientHeight) ol.scrollTop = bot - ol.clientHeight; }
    if (ui.kfOpen && ui.mode === 'motion' && !kfDragging) renderKeyDock();
    const hb = $('#harmBadge');
    hb.hidden = doc.colorMode === 'free';
    hb.textContent = doc.colorMode === 'wheel' ? HARM[doc.harmony.mode].name : 'Palette';
  }

  /* ── Left panel: seed, canvas ── */
  function refreshLeft() {
    // the backdrop colour lives on the Canvas layer row
    const cs = document.querySelector('.canvas-layer .lsw');
    if (cs) { if (!doc.transparent) cs.style.background = doc.bg; const ci = cs.querySelector('input'); if (ci) ci.value = doc.bg; }
    
    const s = SIZES.find(z => z[1] === doc.w && z[2] === doc.h) || LED_SIZES.find(z => z[1] === doc.w && z[2] === doc.h);
    $('#stageChip').textContent = s ? `${s[0]} · ${doc.w}×${doc.h}` : `${doc.w}×${doc.h}`;
    if (document.activeElement !== $('#docName')) $('#docName').value = doc.name;
  }
  function shuffle() { loadDoc(roll(1 + Math.floor(Math.random() * 99998), doc)); }
  $('#docName').onchange = e => { doc.name = e.target.value.trim().slice(0, 80) || 'Untitled'; commit(); };
  $('#btnAddPt').onclick = () => addPoint();
  // ⋯ menu on each layer row
  function openLayerMenu(_, p) {
    ui.sel = p.id; ui.gizmoOff = false; renderLayers(); buildInspector(); drawOverlay();
    const i = doc.points.indexOf(p), n = doc.points.length;
    // the list was just redrawn, so anchor to the fresh ⋯ button for this row
    const anchor = $('#layerList').children[i].querySelector('.lmore');
    const item = (label, fn, opts = {}) => h('button', { class: 'menu-item' + (opts.danger ? ' danger' : ''), role: 'menuitem', disabled: opts.disabled ? true : null, onclick: () => { closePop(); fn(); } },
      h('span', {}, label), opts.key ? h('kbd', {}, opts.key) : null);
    const move = d => { const [m] = doc.points.splice(i, 1); doc.points.splice(i + d, 0, m); changed(true); commit(); };
    openPop(anchor, [h('div', { class: 'menu', role: 'menu', 'aria-label': `Point ${i + 1}` },
      item('Duplicate', duplicatePoint, { disabled: n >= 16 }),
      item('Move up', () => move(-1), { disabled: i === 0 }),
      item('Move down', () => move(1), { disabled: i === n - 1 }),
      item(p.on ? 'Hide' : 'Show', () => { p.on = !p.on; changed(); commit(); }),
      h('div', { class: 'menu-sep' }),
      item('Delete', deletePoint, { danger: true, key: '⌫' }))], 'pop-menu');
    const first = pop && pop.querySelector('.menu-item:not([disabled])'); if (first) first.focus();
  }
  $('#btnUndo').onclick = undo; $('#btnRedo').onclick = redo;
  $('#btnCanvas').onclick = e => { if (pop && pop.classList.contains('pop-project')) closePop(); else openProjectPop(e.currentTarget); };
  $('#btnLibrary').onclick = () => openLibrary();
  $('#btnPalettes').onclick = () => openPalettes();
  $('#btnSettings').onclick = e => openSettings(e.currentTarget);
  $('#btnTheme').onclick = toggleTheme;
  $('#btnHome').onclick = () => openWelcome();
  $('#btnSave').onclick = e => openSavePop(e.currentTarget);
  $('#btnExport').onclick = () => GL_EXPORT.open();
  $('#btnOutput').onclick = e => { if (pop && pop.classList.contains('pop-output')) closePop(); else openOutputPop(e.currentTarget); };
  $('#btnSide').onclick = () => {
    if (matchMedia('(max-width: 860px)').matches) { $('#app').classList.toggle('left-open'); return; }
    setWorkspace(prefs.ws === 'immersive' ? 'studio' : 'immersive');
  };

  function setCanvasSize(w, hh) {
    doc.w = Math.round(clamp(w, 64, 12000)); doc.h = Math.round(clamp(hh, 64, 12000));
    refreshLeft(); fitView(); if (ui.tab === 'motion') buildInspector(); svgPreviewSoon(); commit();
  }

  /* ── Modes, workspace, theme ── */
  function setMode(m, boot) {
    if (ui.drawing) cancelDraw();
    if (!boot && m !== ui.mode && (m === 'motion' || m === 'vector')) ui.tab = m;
    ui.mode = m; $('#app').dataset.mode = m; savePrefs();
    if (m !== 'motion') setPlaying(false);
    $('#timeline').hidden = m !== 'motion';
    if (m === 'motion' && ui.kfOpen) renderKeyDock();
    document.querySelectorAll('#modeSeg button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.mode === m)));
    placeThumb($('#modeSeg'));
    buildTabs(); buildInspector(); updateTimeline(); svgPreviewSoon(true); renderToolbar();
    requestAnimationFrame(layoutBoard);
  }
  document.querySelectorAll('#modeSeg button').forEach(b => b.addEventListener('click', () => setMode(b.dataset.mode)));
  /* ── Canvas tabs ──
     Every open project is a tab above the canvas, like documents in Photoshop. Closing a tab
     only closes it; the project file stays on the main menu. Each tab keeps its own undo history. */
  const tabMeta = new Map(), histories = new Map();
  if (!Array.isArray(prefs.openTabs)) prefs.openTabs = [];
  function noteTab(id, meta) {
    tabMeta.set(id, Object.assign(tabMeta.get(id) || {}, meta));
    if (!prefs.openTabs.includes(id)) { prefs.openTabs.push(id); savePrefs(); }
    renderTabs();
  }
  function renderTabs() {
    const bar = $('#docTabs'); if (!bar) return;
    bar.innerHTML = '';
    const ids = prefs.openTabs.filter(id => tabMeta.has(id) || id === prefs.currentProject);
    ids.forEach((id, i) => {
      const m = tabMeta.get(id) || { name: 'Untitled' }, on = id === prefs.currentProject;
      const x = ids.length > 1 ? h('button', { class: 'dt-x', 'aria-label': `Close ${m.name}`, title: 'Close tab (the project stays on the main menu)', html: '<svg class="i" viewBox="0 0 24 24"><path d="M7 7l10 10M17 7 7 17"/></svg>' }) : null;
      const tab = h('div', { class: 'dt' + (on ? ' on' : ''), role: 'tab', 'aria-selected': String(on), tabindex: 0, draggable: 'true', title: m.name + (m.type === 'palette' ? ' · Palette Maker' : '') },
        h('span', { class: 'dt-strip' + (m.strip ? '' : ' blank'), style: m.strip ? `background:${m.strip}` : '' }),
        h('span', { class: 'dt-name' }, m.name || 'Untitled'), m.type === 'palette' ? h('span', { class: 'dt-kind' }, 'Palette') : null, x);
      tab.addEventListener('click', e => { if (e.target.closest('.dt-x')) { e.stopPropagation(); closeTab(id); return; } switchToProject(id); });
      tab.addEventListener('auxclick', e => { if (e.button === 1 && ids.length > 1) { e.preventDefault(); closeTab(id); } });
      tab.addEventListener('keydown', e => { if (e.key === 'Enter') switchToProject(id); });
      tab.addEventListener('dragstart', e => { e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/x-tab', id); tab.classList.add('dragging'); });
      tab.addEventListener('dragend', () => tab.classList.remove('dragging'));
      tab.addEventListener('dragover', e => { e.preventDefault(); tab.classList.add('drop'); });
      tab.addEventListener('dragleave', () => tab.classList.remove('drop'));
      tab.addEventListener('drop', e => {
        e.preventDefault(); tab.classList.remove('drop');
        const from = e.dataTransfer.getData('text/x-tab'); if (!from || from === id) return;
        const list = prefs.openTabs.filter(t => t !== from); list.splice(list.indexOf(id), 0, from); prefs.openTabs = list; savePrefs(); renderTabs();
      });
      bar.append(tab);
    });
    bar.append(h('button', { class: 'dt-new', title: 'New canvas in a new tab', 'aria-label': 'New canvas', onclick: newTab, html: '<svg class="i" viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg>' }));
    const on = bar.querySelector('.dt.on'); if (on && on.scrollIntoViewIfNeeded) on.scrollIntoViewIfNeeded(false);
  }
  async function switchToProject(id) {
    if (id === prefs.currentProject) { if (prefs.projectType === 'palette' && !makerOpen) openMaker(); return; }
    await flushProject();
    histories.set(prefs.currentProject, { undo: undoStack, redo: redoStack });
    const full = await PROJ.get(id).catch(() => null);
    if (!full || !full.state) { prefs.openTabs = prefs.openTabs.filter(t => t !== id); savePrefs(); renderTabs(); toast('That project could not be opened.', 'warn'); return; }
    prefs.currentProject = full.id; prefs.projectType = full.type === 'palette' ? 'palette' : 'gradient'; savePrefs();
    historyReset = true; loadDoc(full.state); fitView();
    const hst = histories.get(id); if (hst) { undoStack = hst.undo; redoStack = hst.redo; updateUndo(); }
    if (ui.kfSel) ui.kfSel = null;
    if (prefs.projectType === 'palette') { if (!makerOpen) openMaker(); else renderMakerPage(); } else if (makerOpen) closeMaker();
    saveProject();
  }
  async function closeTab(id) {
    const ids = prefs.openTabs; if (ids.length <= 1) return;
    const i = ids.indexOf(id);
    if (id === prefs.currentProject) await switchToProject(ids[i + 1] || ids[i - 1]);
    prefs.openTabs = prefs.openTabs.filter(t => t !== id); histories.delete(id); savePrefs(); renderTabs();
  }
  async function newTab() {
    await flushProject();
    histories.set(prefs.currentProject, { undo: undoStack, redo: redoStack });
    const d = defaultDoc(); d.w = doc.w; d.h = doc.h; d.name = 'Untitled';
    startProject('gradient'); loadDoc(d); fitView();
    if (makerOpen) closeMaker();
    saveProject(); toast('New canvas. Draw with the Gradient tool (G), or double-click to add points.');
  }
  // Create Variant: the same look with the points shuffled, saved as its own project in a new tab
  async function createVariant() {
    if (!doc.points.length) { toast('Add a few points first, then make a variant.'); return; }
    await flushProject();
    histories.set(prefs.currentProject, { undo: undoStack, redo: redoStack });
    const v = JSON.parse(JSON.stringify(doc)), r = Math.random, R = (a, b) => a + (b - a) * r();
    // swap positions between points, then nudge each one, so the colours and shapes stay but the layout changes
    const spots = v.points.map(p => ({ x: p.x, y: p.y }));
    for (let i = spots.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [spots[i], spots[j]] = [spots[j], spots[i]]; }
    v.points.forEach((p, i) => {
      const nx = clamp(spots[i].x + R(-.12, .12), -.1, 1.1), ny = clamp(spots[i].y + R(-.12, .12), -.1, 1.1);
      const dx = nx - p.x, dy = ny - p.y, dr = p.shape === 2 ? R(-.25, .25) : R(-.6, .6), k = R(.88, 1.14);
      p.x = nx; p.y = ny; p.rot += dr; p.sx = clamp(p.sx * k, .005, 4); p.sy = clamp(p.sy * k * R(.94, 1.06), .005, 4); p.mo = randMo();
      (p.keys || []).forEach(q => { q.x += dx; q.y += dy; q.rot += dr; q.sx = clamp(q.sx * k, .005, 4); q.sy = clamp(q.sy * k, .005, 4); });
    });
    const base = (doc.name || 'Untitled').replace(/ variant \d+$/, '');
    const n = 1 + [...tabMeta.values()].filter(m => (m.name || '').startsWith(base + ' variant')).length;
    v.name = `${base} variant ${n}`;
    startProject('gradient'); loadDoc(v); fitView();
    saveProject(); toast(`Made “${v.name}” in a new tab. Press Variant again for another.`);
  }
  $('#btnVariant').onclick = createVariant;

  /* ── Layout for big screens: panel widths, which side the layers sit on, layer list height ── */
  const PANEL_W = { left: [236, 200, 520], right: [304, 260, 600] };   // default, min, max
  function applyLayout() {
    const app = $('#app');
    app.style.setProperty('--lw', clamp(prefs.lw || PANEL_W.left[0], PANEL_W.left[1], PANEL_W.left[2]) + 'px');
    app.style.setProperty('--rw', clamp(prefs.rw || PANEL_W.right[0], PANEL_W.right[1], PANEL_W.right[2]) + 'px');
    app.dataset.side = prefs.side === 'right' ? 'right' : 'left';
    $('#layerList').style.setProperty('--layer-h', layerH(prefs.layerH) + 'px');
  }
  const LAYER_ROW = 38, LAYER_MIN = 8 * 36 + 7 * 2;               // never fewer than eight rows
  function layerH(v) {
    const panel = $('#left'), max = Math.max(LAYER_MIN, (panel ? panel.clientHeight : 900) - 170);
    return clamp(Math.round(v || LAYER_MIN), LAYER_MIN, Math.min(max, 40 * LAYER_ROW));
  }
  // layers on the left or the right; the swap animates where the browser supports view transitions
  function setSide(side) {
    if ((prefs.side === 'right' ? 'right' : 'left') === side) return;
    const go = () => { prefs.side = side; savePrefs(); applyLayout(); layoutBoard(); };
    if (document.startViewTransition && !matchMedia('(prefers-reduced-motion: reduce)').matches) document.startViewTransition(go).finished.then(() => requestAnimationFrame(layoutBoard));
    else go();
  }
  document.querySelectorAll('.panel-resizer').forEach(hd => {
    const which = hd.dataset.panel;
    hd.addEventListener('pointerdown', e => {
      e.preventDefault(); try { hd.setPointerCapture(e.pointerId); } catch { }
      const panel = $('#' + which), r = panel.getBoundingClientRect(), onLeftEdge = getComputedStyle(hd).left === '0px';
      const x0 = e.clientX, w0 = r.width;
      hd.classList.add('dragging'); document.body.classList.add('resizing');
      let raf = 0, w = w0;
      const mv = ev => {
        // a handle on the panel's left edge grows the panel when dragged left
        const dx = ev.clientX - x0; w = clamp(onLeftEdge ? w0 - dx : w0 + dx, PANEL_W[which][1], PANEL_W[which][2]);
        if (!raf) raf = requestAnimationFrame(() => { raf = 0; $('#app').style.setProperty(which === 'left' ? '--lw' : '--rw', w + 'px'); });
      };
      const up = () => {
        hd.removeEventListener('pointermove', mv); hd.removeEventListener('pointerup', up); hd.removeEventListener('pointercancel', up);
        hd.classList.remove('dragging'); document.body.classList.remove('resizing');
        prefs[which === 'left' ? 'lw' : 'rw'] = Math.round(w); savePrefs(); placeThumb($('#tabs'));
      };
      hd.addEventListener('pointermove', mv); hd.addEventListener('pointerup', up); hd.addEventListener('pointercancel', up);
    });
    hd.addEventListener('dblclick', () => { prefs[which === 'left' ? 'lw' : 'rw'] = PANEL_W[which][0]; savePrefs(); applyLayout(); requestAnimationFrame(() => placeThumb($('#tabs'))); });
  });
  // the Point settings bar: drag it down to show more layers
  (() => {
    const bar = $('#layerSplit');
    bar.addEventListener('pointerdown', e => {
      e.preventDefault(); try { bar.setPointerCapture(e.pointerId); } catch { }
      const y0 = e.clientY, h0 = $('#layerList').offsetHeight; let hgt = h0, raf = 0;
      bar.classList.add('dragging'); document.body.classList.add('resizing-v');
      const mv = ev => { hgt = layerH(h0 + ev.clientY - y0); if (!raf) raf = requestAnimationFrame(() => { raf = 0; $('#layerList').style.setProperty('--layer-h', hgt + 'px'); }); };
      const up = () => { bar.removeEventListener('pointermove', mv); bar.removeEventListener('pointerup', up); bar.removeEventListener('pointercancel', up); bar.classList.remove('dragging'); document.body.classList.remove('resizing-v'); prefs.layerH = hgt; savePrefs(); };
      bar.addEventListener('pointermove', mv); bar.addEventListener('pointerup', up); bar.addEventListener('pointercancel', up);
    });
    bar.addEventListener('dblclick', () => { prefs.layerH = LAYER_MIN; savePrefs(); applyLayout(); });
    bar.addEventListener('keydown', e => {
      if (e.key !== 'ArrowUp' && e.key !== 'ArrowDown') return; e.preventDefault();
      prefs.layerH = layerH($('#layerList').offsetHeight + (e.key === 'ArrowDown' ? LAYER_ROW : -LAYER_ROW)); savePrefs(); applyLayout();
    });
  })();
  // point handles fade out a couple of seconds after the mouse leaves the canvas (Settings › Canvas)
  let idleT = null;
  stage.addEventListener('pointerenter', () => { clearTimeout(idleT); overlay.classList.remove('idle'); });
  stage.addEventListener('pointerleave', e => {
    clearTimeout(idleT);
    if (prefs.fadeHandles === false || e.pointerType === 'touch' || drag) return;
    idleT = setTimeout(() => overlay.classList.add('idle'), 2000);
  });

  function setWorkspace(ws) {
    if (ws === 'focus') { setFocus(true); return; }
    prefs.ws = ws; $('#app').dataset.ws = ws; savePrefs(); requestAnimationFrame(layoutBoard);
  }
  let hintTimer;
  function setFocus(on) {
    ui.focus = on; $('#app').classList.toggle('focus', on);
    const hint = $('#focusHint'); hint.classList.toggle('show', on); clearTimeout(hintTimer);
    if (on) hintTimer = setTimeout(() => hint.classList.remove('show'), 2600);
    requestAnimationFrame(layoutBoard);
  }
  const SUN_SVG = '<svg class="i" viewBox="0 0 24 24"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>';
  const MOON_SVG = '<svg class="i" viewBox="0 0 24 24"><path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z"/></svg>';
  function toggleTheme() {
    const cur = document.documentElement.dataset.theme === 'light' ? 'light' : 'dark';
    prefs.theme = cur === 'dark' ? 'light' : 'dark'; savePrefs(); applyTheme();
  }
  function applyTheme() {
    const theme = prefs.theme || (matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark');
    document.documentElement.dataset.theme = theme;
    const tb = $('#btnTheme');
    if (tb) { tb.innerHTML = theme === 'dark' ? SUN_SVG : MOON_SVG; tb.title = theme === 'dark' ? 'Switch to light' : 'Switch to dark'; tb.setAttribute('aria-label', tb.title); }
    document.querySelectorAll('.wl-theme').forEach(b => { b.innerHTML = (theme === 'dark' ? SUN_SVG : MOON_SVG) + '<span>' + (theme === 'dark' ? 'Light mode' : 'Dark mode') + '</span>'; });
    let accent, L;
    if (prefs.accentHex) { accent = prefs.accentHex; L = M.hexToLch(prefs.accentHex).L; }
    else { const a = ACCENTS[prefs.accent] || ACCENTS[0]; accent = a[1]; L = M.hexToLch(a[2]).L; }
    const root = document.documentElement.style;
    root.setProperty('--accent', accent);
    root.setProperty('--accent-ink', L > .62 ? 'oklch(0.2 0.03 265)' : 'oklch(0.99 0 0)');
  }

  /* ── Timeline / playback ── */
  function clampTime() { ui.time = clamp(ui.time, 0, doc.motion.loop); if (ui.time >= doc.motion.loop) ui.time = 0; }
  function updateTimeline() {
    if (ui.mode !== 'motion') return;
    const m = doc.motion;
    $('#scrub').value = Math.round(ui.time / m.loop * 1000);
    $('#scrub').style.setProperty('--p', (ui.time / m.loop * 100) + '%');
    $('#tlTime').textContent = `${mmss(ui.time)} / ${mmss(m.loop)}`;
    $('#tlMeta').textContent = `${m.fps} fps · ${doc.w}×${doc.h} · seamless loop`;
    updateKeyHead(); syncKeyInspector();
  }
  let lastT = 0;
  function setPlaying(on) {
    if (on === ui.playing) return;
    ui.playing = on;
    const b = $('#btnPlay'); b.setAttribute('aria-label', on ? 'Pause' : 'Play');
    b.querySelector('.ic-play').classList.toggle('ic-out', on); b.querySelector('.ic-pause').classList.toggle('ic-out', !on);
    if (!on) applyPose();
    drawOverlay(); outNote();
    if (on) { lastT = performance.now(); requestAnimationFrame(tick); }
  }
  function tick(now) {
    if (!ui.playing) return;
    ui.time = (ui.time + (now - lastT) / 1000) % doc.motion.loop; lastT = now;
    renderNow(); updateTimeline(); requestAnimationFrame(tick);
  }
  $('#btnPlay').onclick = () => setPlaying(!ui.playing);
  $('#scrub').addEventListener('input', e => setTime((+e.target.value / 1000) * doc.motion.loop));

  /* ── Keyframe editing ── */
  // keyed points show their pose at the playhead, so dragging them edits that moment
  function applyPose() {
    doc.points.forEach(p => { const k = sampleKeys(p, ui.time, doc.motion); if (k) Object.assign(p, k); });
  }
  function setTime(t) {
    const L = doc.motion.loop; ui.time = ((t % L) + L) % L;
    applyPose(); updateTimeline(); requestRender(); drawOverlay(); syncInspector();
  }
  const frameSnap = t => { const f = doc.motion.fps; return clamp(Math.round(t * f) / f, 0, doc.motion.loop - 1 / f); };
  function keyAt(p, t) { const half = .5 / doc.motion.fps; return p.keys.find(k => Math.abs(k.t - t) < half); }
  function setKey(p, t) {
    t = frameSnap(t);
    let k = keyAt(p, t);
    if (!k) {
      const prev = p.keys.filter(q => q.t < t).pop();
      k = { t, ease: prev ? prev.ease : 'smooth', pad: prev ? prev.pad : .5, damp: prev ? prev.damp : .5 };
      p.keys.push(k); p.keys.sort((a, b) => a.t - b.t);
    }
    KEY_PROPS.forEach(n => k[n] = p[n]);
    return k;
  }
  // with auto-key on, moving a keyed point on the canvas (or in Transform) sets a keyframe at the playhead
  function autoKey(p) {
    if (!p || ui.playing || !p.keys || !p.keys.length) return;
    const cur = sampleKeys(p, ui.time, doc.motion);
    if (KEY_PROPS.every(n => Math.abs(cur[n] - p[n]) < 1e-6)) return;
    if (ui.mode !== 'motion') {
      // outside Motion, moving a keyed point moves its whole animation with it
      p.keys.forEach(k => {
        k.x += p.x - cur.x; k.y += p.y - cur.y; k.rot += p.rot - cur.rot;
        k.sx = clamp(k.sx * p.sx / cur.sx, .005, 4); k.sy = clamp(k.sy * p.sy / cur.sy, .005, 4);
        k.opacity = clamp(k.opacity + p.opacity - cur.opacity, 0, 1);
      });
      return;
    }
    if (!doc.motion.autoKey) return;
    const k = setKey(p, ui.time); ui.kfSel = { id: p.id, key: k };
    if (ui.kfOpen) renderKeyDock();
  }
  function addKeyNow(p) {
    if (!p) return;
    const k = setKey(p, ui.time); ui.kfSel = { id: p.id, key: k };
    renderKeyDock(); buildInspectorIfStructural(); commit();
    if (p.keys.length === 1) toast(`Keyframe set for point ${doc.points.indexOf(p) + 1}. Move the playhead, then move the point to set the next one.`);
  }
  /* One-press keyframing: K (or the ◆ button) keys the selected point at the playhead, then moves the
     playhead ahead by the Key step, so the flow is: K, move the point, K, move the point, K… */
  const KEY_STEPS = [[0, 'Stay'], [.5, '½ s'], [1, '1 s'], [2, '2 s'], [5, '5 s']];
  const keyStep = () => (KEY_STEPS.some(s => s[0] === prefs.keyStep) ? prefs.keyStep : 1);
  function keyAndStep() {
    const p = selPt();
    if (!p) { toast('Select a point first, then press K to keyframe it.'); return; }
    if (ui.mode !== 'motion') { setMode('motion'); toast('Keyframes live in Motion, so the app switched to Motion.'); }
    setPlaying(false);
    const first = !p.keys.length;
    const k = setKey(p, ui.time); ui.kfSel = { id: p.id, key: k };
    if (!ui.kfOpen) openKeys(true);
    const step = keyStep(), L = doc.motion.loop, at = k.t;
    if (step > 0) setTime(Math.min(frameSnap(at + step), L - 1 / doc.motion.fps));
    renderKeyDock(); buildInspector(); renderLayers(); drawOverlay(); commit();
    toast(`Key ${p.keys.indexOf(k) + 1} for point ${doc.points.indexOf(p) + 1} at ${mmss(at)}.` + (step > 0 ? ` Playhead moved to ${mmss(ui.time)}: move the point, then press K again.` : first ? ' Move the playhead, move the point, then press K again.' : ''));
  }
  function jumpKey(p, dir) {
    if (!p || !p.keys.length) return;
    const half = .5 / doc.motion.fps;
    const k = dir > 0 ? p.keys.find(q => q.t > ui.time + half) : p.keys.slice().reverse().find(q => q.t < ui.time - half);
    if (!k) { toast(dir > 0 ? 'No later keyframe.' : 'No earlier keyframe.'); return; }
    ui.kfSel = { id: p.id, key: k }; setTime(k.t); renderKeyDock();
  }
  function deleteKey(p, k) {
    p.keys = p.keys.filter(q => q !== k);
    if (ui.kfSel && ui.kfSel.key === k) ui.kfSel = null;
    applyPose(); changed(); renderKeyDock(); commit();
  }
  function openKeys(on) {
    ui.kfOpen = on == null ? !ui.kfOpen : on;
    $('#kfDock').hidden = !ui.kfOpen; $('#btnKeys').setAttribute('aria-pressed', String(!!ui.kfOpen));
    if (ui.kfOpen) renderKeyDock();
    requestAnimationFrame(layoutBoard);
  }
  $('#btnKeys').onclick = () => openKeys();

  function renderKeyDock() {
    const dock = $('#kfDock'); if (!ui.kfOpen || !dock) return;
    const m = doc.motion, L = m.loop;
    if (ui.kfSel && !(doc.points.some(p => p.id === ui.kfSel.id && p.keys.includes(ui.kfSel.key)))) ui.kfSel = null;
    const keepScroll = dock.querySelector('.kf-rows') ? dock.querySelector('.kf-rows').scrollTop : 0;
    dock.innerHTML = '';
    // tick spacing: at least ~38px between labels at the current track width
    const narrow = innerWidth <= 900, trackPx = Math.max(120, narrow ? innerWidth - 130 : innerWidth - (prefs.ws === 'immersive' ? 0 : (prefs.lw || 236)) - (prefs.rw || 304) - 168 - 248 - 70);
    const step = [1, 2, 5, 10, 15, 30, 60, 120].find(st => L / st <= trackPx / 38) || 120;
    const ruler = h('div', { class: 'kf-ruler' });
    for (let t = 0; t <= L + 1e-6; t += step) ruler.append(h('span', { class: 'kf-tick', style: `left:${t / L * 100}%` }, t < 60 ? `${t}s` : mmss(t)));
    const rows = h('div', { class: 'kf-rows' });
    const head = h('div', { class: 'kf-row kf-headrow' }, h('div', { class: 'kf-label kf-title' }, 'Points'), ruler);
    doc.points.forEach((p, i) => {
      const track = h('div', { class: 'kf-track' + (p.keys.length ? '' : ' empty'), title: p.keys.length ? 'Drag a diamond to retime it. Double-click to add a keyframe.' : 'Double-click to add a keyframe here' });
      p.keys.forEach(k => {
        const sel = ui.kfSel && ui.kfSel.key === k;
        const dm = h('button', { class: 'kf-key ease-' + k.ease + (sel ? ' sel' : ''), style: `left:${k.t / L * 100}%`, 'aria-label': `Point ${i + 1} keyframe at ${k.t.toFixed(2)} seconds`, title: `${k.t.toFixed(2)} s · ${KEY_EASES.find(e => e[0] === k.ease)[1]}` });
        dm.addEventListener('pointerdown', e => {
          e.stopPropagation(); e.preventDefault();
          ui.kfSel = { id: p.id, key: k }; ui.sel = p.id; ui.gizmoOff = false;
          const r = track.getBoundingClientRect(), x0 = e.clientX, t0 = k.t; let moved = false;
          try { dm.setPointerCapture(e.pointerId); } catch { }
          kfDragging = true;
          const mv = ev => {
            if (!moved && Math.abs(ev.clientX - x0) < 3) return; moved = true;
            let t = t0 + (ev.clientX - x0) / r.width * L; t = ev.shiftKey ? Math.round(t) : t;
            t = frameSnap(t);
            if (p.keys.some(q => q !== k && Math.abs(q.t - t) < .5 / m.fps)) return;   // never stack two keys on one frame
            k.t = t; p.keys.sort((a, b) => a.t - b.t); dm.style.left = (t / L * 100) + '%';
            ui.time = t; applyPose(); updateTimeline(); requestRender(); drawOverlay(); syncKeyInspector();
          };
          const up = () => { kfDragging = false; dm.removeEventListener('pointermove', mv); dm.removeEventListener('pointerup', up); renderLayers(); buildInspectorIfStructural(); renderKeyDock(); commit(); };
          dm.addEventListener('pointermove', mv); dm.addEventListener('pointerup', up);
          ui.time = k.t; applyPose(); updateTimeline(); requestRender(); drawOverlay(); syncInspector();
          dock_markSel(dm);
        });
        track.append(dm);
      });
      track.addEventListener('dblclick', e => {
        const r = track.getBoundingClientRect(); setTime(frameSnap((e.clientX - r.left) / r.width * L));
        ui.sel = p.id; addKeyNow(p); renderLayers(); drawOverlay();
      });
      const add = h('button', { class: 'btn ghost icon-btn sm kf-add', title: 'Add a keyframe at the playhead', 'aria-label': `Add a keyframe for point ${i + 1} at the playhead`, html: '<svg class="i" viewBox="0 0 24 24"><path d="M12 3 21 12 12 21 3 12z"/><path d="M12 9v6M9 12h6"/></svg>' });
      add.onclick = () => { ui.sel = p.id; addKeyNow(p); renderLayers(); drawOverlay(); };
      const label = h('div', { class: 'kf-label' + (p.id === ui.sel ? ' sel' : ''), onclick: () => selectPoint(p.id) },
        h('span', { class: 'lnum mono' }, i + 1), h('span', { class: 'lsw', style: `background:${ptHex(p)}` }), h('span', { class: 'kf-name' }, `Point ${i + 1}`), h('span', { class: 'kf-count mono' }, p.keys.length || ''), add);
      rows.append(h('div', { class: 'kf-row' + (p.id === ui.sel ? ' sel' : '') }, label, track));
    });
    if (!doc.points.length) rows.append(h('div', { class: 'empty' }, 'Add a point to keyframe it.'));
    const lanes = h('div', { class: 'kf-lanes' }, head, rows, h('div', { class: 'kf-playhead', id: 'kfHead' }));
    // click or drag on the ruler/tracks to move the playhead
    lanes.addEventListener('pointerdown', e => {
      if (e.target.closest('.kf-key, .kf-label, button')) return;
      const tr = lanes.querySelector('.kf-ruler').getBoundingClientRect();
      if (e.clientX < tr.left) return;
      const go = ev => setTime(frameSnap((ev.clientX - tr.left) / tr.width * L));
      go(e); try { lanes.setPointerCapture(e.pointerId); } catch { }
      const up = () => { lanes.removeEventListener('pointermove', go); lanes.removeEventListener('pointerup', up); };
      lanes.addEventListener('pointermove', go); lanes.addEventListener('pointerup', up);
    });
    const insp = h('div', { class: 'kf-insp', id: 'kfInsp' });
    dock.append(lanes, insp);
    rows.scrollTop = keepScroll;
    renderKeyInspector(); updateKeyHead();
  }
  // mark a diamond selected without rebuilding the dock (rebuilding mid-drag would drop the pointer)
  function dock_markSel(dm) {
    document.querySelectorAll('#kfDock .kf-key.sel').forEach(x => x.classList.remove('sel')); dm.classList.add('sel');
    document.querySelectorAll('#layerList .layer').forEach((li, j) => li.classList.toggle('sel', doc.points[j] && doc.points[j].id === ui.sel));
    renderKeyInspector();
  }
  function updateKeyHead() {
    const hd = $('#kfHead'); if (!hd) return;
    const tr = hd.parentElement.querySelector('.kf-ruler'); if (!tr) return;
    hd.style.left = (tr.offsetLeft + ui.time / doc.motion.loop * tr.offsetWidth) + 'px';
  }
  let syncKeyInspector = () => { }, kfDragging = false;
  function renderKeyInspector() {
    const box = $('#kfInsp'); if (!box) return; box.innerHTML = '';
    const m = doc.motion, sel = ui.kfSel, p = sel && doc.points.find(q => q.id === sel.id), k = sel && sel.key;
    if (!p || !k) {
      syncKeyInspector = () => { };
      box.append(h('div', { class: 'kf-insp-title' }, 'Keyframes'),
        h('p', { class: 'kf-hint' }, 'Press ◆ on a point (or double-click its track) to set a keyframe at the playhead. Then move the playhead and move the point: with auto-key on, that sets the next keyframe. Click a diamond to set its easing.'),
        kfCheck('Auto-key: moving a keyed point sets a keyframe', () => m.autoKey, v => { m.autoKey = v; commit(); }),
        kfCheck('Loop back to the first keyframe (seamless)', () => m.keyLoop, v => { m.keyLoop = v; applyPose(); changed(); commit(); }));
      return;
    }
    const i = doc.points.indexOf(p), idx = p.keys.indexOf(k);
    const time = h('input', { type: 'number', class: 'kf-num mono', min: 0, max: (m.loop - 1 / m.fps).toFixed(3), step: (1 / m.fps).toFixed(3), 'aria-label': 'Keyframe time in seconds' });
    time.value = k.t.toFixed(2);
    time.addEventListener('change', () => {
      const t = frameSnap(+time.value || 0);
      if (p.keys.some(q => q !== k && Math.abs(q.t - t) < .5 / m.fps)) { toast('There is already a keyframe on that frame.'); time.value = k.t.toFixed(2); return; }
      k.t = t; p.keys.sort((a, b) => a.t - b.t); setTime(t); renderKeyDock(); commit();
    });
    const ease = h('select', { class: 'sel-ctl', 'aria-label': 'Easing to the next keyframe' }, KEY_EASES.map(([v, l]) => h('option', { value: v }, l)));
    ease.value = k.ease;
    ease.addEventListener('change', () => { k.ease = ease.value; applyPose(); changed(); renderKeyDock(); commit(); });
    const curve = h('div', { class: 'kf-curve', 'aria-hidden': 'true' });
    const drawCurve = () => {
      let d = ''; for (let j = 0; j <= 48; j++) { const u = j / 48, v = easeKey(k, u); d += (j ? 'L' : 'M') + (4 + u * 112).toFixed(1) + ',' + (56 - v * 40).toFixed(1); }
      curve.innerHTML = `<svg viewBox="0 0 120 64" preserveAspectRatio="none"><path class="kf-grid" d="M4 56H116M4 16H116"/><path class="kf-line" d="${d}"/></svg>`;
    };
    drawCurve();
    const rangeRow = (label, get, set, fmt) => {
      const r = h('input', { type: 'range', class: 'rng', min: 0, max: 1, step: .01, 'aria-label': label }), v = h('span', { class: 'val mono' });
      const up = () => { r.value = get(); v.textContent = fmt(get()); r.style.setProperty('--p', get() * 100 + '%'); };
      r.addEventListener('input', () => { set(+r.value); up(); drawCurve(); applyPose(); requestRender(); drawOverlay(); });
      r.addEventListener('change', () => commit());
      up(); return h('div', { class: 'field' }, h('label', {}, label, v), r);
    };
    const showPad = ['smooth', 'in', 'out'].includes(k.ease), showDamp = k.ease === 'spring';
    const nav = d => { const q = p.keys[idx + d]; if (!q) return; ui.kfSel = { id: p.id, key: q }; setTime(q.t); renderKeyDock(); };
    box.append(...[
      h('div', { class: 'kf-insp-title' }, h('span', { class: 'pt-sw', style: `background:${ptHex(p)}` }), `Point ${i + 1} · key ${idx + 1} of ${p.keys.length}`),
      h('div', { class: 'field-row' }, h('label', {}, 'Time (s)'), time),
      h('div', { class: 'field-row' }, h('label', {}, 'Ease out'), ease),
      curve,
      showPad ? rangeRow('Padding', () => k.pad, v => k.pad = v, v => Math.round(v * 100) + '%') : null,
      showDamp ? rangeRow('Dampening', () => k.damp, v => k.damp = v, v => Math.round(v * 100) + '%') : null,
      h('p', { class: 'kf-hint' }, { smooth: 'Eases out of this key and into the next. Padding sets how long it eases.', linear: 'Constant speed to the next key.', in: 'Starts slow, arrives fast.', out: 'Starts fast, settles into the next key.', spring: 'Overshoots the next key and settles. Dampening sets how quickly it settles.', bounce: 'Bounces into the next key.', hold: 'Stays put, then jumps to the next key.' }[k.ease]),
      h('div', { class: 'kf-actions' },
        h('button', { class: 'btn sm', disabled: idx > 0 ? null : true, onclick: () => nav(-1) }, '‹ Prev'),
        h('button', { class: 'btn sm', disabled: idx < p.keys.length - 1 ? null : true, onclick: () => nav(1) }, 'Next ›'),
        h('span', { class: 'grow' }),
        h('button', { class: 'btn sm danger', onclick: () => deleteKey(p, k) }, 'Delete'))].filter(Boolean));
    syncKeyInspector = () => { if (document.activeElement !== time) time.value = k.t.toFixed(2); };
  }
  function kfCheck(label, get, set) {
    const inp = h('input', { type: 'checkbox' }); inp.checked = !!get();
    inp.addEventListener('change', () => set(inp.checked));
    return h('label', { class: 'check' }, h('span', { class: 'switch' }, inp, h('span')), label);
  }
  $('#kfDock').addEventListener('keydown', e => {
    if ((e.key === 'Delete' || e.key === 'Backspace') && ui.kfSel && !e.target.matches('input, select, textarea')) {
      const p = doc.points.find(q => q.id === ui.kfSel.id); if (p) { e.preventDefault(); e.stopPropagation(); deleteKey(p, ui.kfSel.key); }
    }
  });

  /* ── SVG preview (Vector mode) ── */
  let svgTimer, svgUrl = null;
  function svgPreviewSoon(now) {
    clearTimeout(svgTimer);
    const img = $('#svgPrev');
    if (ui.mode !== 'vector' || !ui.vecPreview) { img.hidden = true; return; }
    svgTimer = setTimeout(() => {
      try {
        const svg = GL_EXPORT.buildSVG(doc, { style: 'editable' });
        const prev = svgUrl;
        svgUrl = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }));
        img.onload = img.onerror = () => { if (prev && prev !== svgUrl) URL.revokeObjectURL(prev); };
        img.src = svgUrl; img.hidden = false;
      } catch (e) { console.error(e); }
    }, now ? 0 : 160);
  }

  /* ── Popovers & modals ── */
  let pop = null;
  function closePop() { if (pop) { pop.remove(); pop = null; } }
  function openPop(anchor, content, cls) {
    closePop();
    pop = h('div', { class: 'pop' + (cls ? ' ' + cls : ''), role: 'dialog' }, ...content);
    document.body.append(pop);
    const r = anchor.getBoundingClientRect(), pw = pop.offsetWidth;
    pop.style.top = Math.min(r.bottom + 6, window.innerHeight - pop.offsetHeight - 8) + 'px';
    // menus line up with the button's right edge; other popovers centre on it
    const left = cls === 'pop-menu' ? r.right - pw : r.left + r.width / 2 - pw / 2;
    pop.style.left = clamp(left, 8, window.innerWidth - pw - 8) + 'px';
    setTimeout(() => document.addEventListener('pointerdown', outside), 0);
    function outside(e) { if (pop && !pop.contains(e.target) && !anchor.contains(e.target)) { closePop(); document.removeEventListener('pointerdown', outside); } }
  }
  // Project settings (top bar): canvas size, seed + shuffle, and the active palette
  function openProjectPop(anchor) {
    anchor = anchor && anchor.isConnected ? anchor : $('#btnCanvas');
    const all = [...SIZES, ...LED_SIZES.filter(l => !SIZES.some(s => s[1] === l[1] && s[2] === l[2]))];
    const curIdx = () => all.findIndex(s => s[1] === doc.w && s[2] === doc.h);
    const sel = h('select', { class: 'sel-ctl', 'aria-label': 'Ratio' }, all.map(([n, w, hh], i) => h('option', { value: i }, `${n} · ${w}×${hh}`)), h('option', { value: 'c' }, 'Custom'));
    sel.value = curIdx() >= 0 ? curIdx() : 'c';
    const W = h('input', { class: 'txt mono', type: 'number', min: 64, max: 12000, value: doc.w, 'aria-label': 'Width' });
    const H = h('input', { class: 'txt mono', type: 'number', min: 64, max: 12000, value: doc.h, 'aria-label': 'Height' });
    sel.onchange = () => { if (sel.value === 'c') return; const s = all[+sel.value]; W.value = s[1]; H.value = s[2]; setCanvasSize(s[1], s[2]); };
    const apply = () => { const w = +W.value, hh = +H.value; if (w >= 64 && hh >= 64) setCanvasSize(w, hh); else toast('Width and height must be between 64 and 12000 px.'); sel.value = curIdx() >= 0 ? curIdx() : 'c'; };
    W.onchange = apply; H.onchange = apply;
    const seed = h('input', { class: 'txt mono', inputmode: 'numeric', value: doc.seed, 'aria-label': 'Seed' });
    const applySeed = () => { const v = parseInt(seed.value, 10); if (Number.isFinite(v) && v >= 0) { loadDoc(roll(v, doc)); openProjectPop(anchor); } else toast('A seed is a whole number, like 1024.'); };
    seed.addEventListener('keydown', e => { if (e.key === 'Enter') applySeed(); e.stopPropagation(); });
    const P = doc.palette;
    const palBody = doc.colorMode === 'palette'
      ? [h('div', { class: 'proj-pal' }, h('b', {}, P.name || 'Untitled palette'), h('span', { class: 'hint' }, P.source)),
         h('div', { class: 'proj-strip', style: `background:${GL_PAL.css(P.anchors, 90, 20, P.interp === 'linear')}` })]
      : [h('div', { class: 'hint' }, doc.colorMode === 'wheel' ? `No palette: colours come from the wheel (${HARM[doc.harmony.mode].name}).` : 'No palette: every point keeps its own colour.')];
    openPop(anchor, [
      h('div', { class: 'psec' }, h('div', { class: 'proj-head' }, 'Project settings')),
      sec('Canvas size', sel,
        h('div', { class: 'wh' }, W, h('span', { class: 'hint' }, '×'), H, h('span', { class: 'hint' }, 'px')),
        TIP('Exports can go larger than the canvas; the canvas only sets the shape.')),
      h('div', { class: 'psec' }, h('div', { class: 'sec-title' }, 'Seed'),
        h('div', { class: 'row' }, seed, h('button', { class: 'btn sm', style: 'flex:none', onclick: applySeed }, 'Apply')),
        h('button', { class: 'btn sm', title: 'Shuffle (R)', onclick: () => { shuffle(); openProjectPop(anchor); } }, 'Shuffle', h('kbd', { class: 'proj-kbd' }, 'R')),
        TIP('Shuffle picks a new seed. It changes points and colours, never your effects.')),
      sec('Palette', ...palBody,
        h('div', { class: 'row' },
          h('button', { class: 'btn sm', onclick: () => { closePop(); openPalettes(); } }, 'Browse palettes'),
          h('button', { class: 'btn sm', onclick: () => { closePop(); openMaker(); } }, 'Palette Maker')))
    ], 'pop-project');
  }
  const openCanvasPop = openProjectPop;
  function openSettings(anchor) {
    const themeSeg = h('div', { class: 'seg full' }, h('span', { class: 'thumb' }));
    [['dark', 'Dark'], ['light', 'Light']].forEach(([k, l]) => themeSeg.append(h('button', { 'aria-pressed': String(document.documentElement.dataset.theme === k), onclick: () => { prefs.theme = k; savePrefs(); applyTheme(); openSettings(anchor); } }, l)));
    const sw = h('div', { class: 'swatches' });
    ACCENTS.forEach(([n, css], i) => sw.append(h('button', { title: n, 'aria-label': n + ' accent', 'aria-pressed': String(!prefs.accentHex && prefs.accent === i), style: `background:${css}`, onclick: () => { prefs.accent = i; prefs.accentHex = null; savePrefs(); applyTheme(); openSettings(anchor); } })));
    const custom = h('input', { type: 'color', value: prefs.accentHex || '#93a4ec', 'aria-label': 'Custom accent' });
    custom.oninput = () => { prefs.accentHex = custom.value; savePrefs(); applyTheme(); };
    sw.append(h('span', { class: 'swatch', style: `width:26px;height:26px;border-radius:50%;background:${prefs.accentHex || 'conic-gradient(in oklch longer hue, red, red)'}` }, custom));
    const sideSeg = h('div', { class: 'seg full' }, h('span', { class: 'thumb' }));
    [['left', 'Left'], ['right', 'Right']].forEach(([k, l]) => sideSeg.append(h('button', { 'aria-pressed': String((prefs.side === 'right' ? 'right' : 'left') === k), onclick: () => { setSide(k); sideSeg.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(b.textContent === l))); placeThumb(sideSeg); } }, l)));
    const fadeIn = h('input', { type: 'checkbox' }); fadeIn.checked = prefs.fadeHandles !== false;
    fadeIn.addEventListener('change', () => { prefs.fadeHandles = fadeIn.checked; savePrefs(); if (!fadeIn.checked) { clearTimeout(idleT); overlay.classList.remove('idle'); } });
    const fadeTg = h('label', { class: 'check' }, h('span', { class: 'switch' }, fadeIn, h('span')), 'Fade point handles when the mouse leaves the canvas');
    const wsSeg = h('div', { class: 'seg full' }, h('span', { class: 'thumb' }));
    [['studio', 'Studio'], ['immersive', 'Immersive'], ['focus', 'Focus']].forEach(([k, l]) => wsSeg.append(h('button', { 'aria-pressed': String((ui.focus ? 'focus' : prefs.ws) === k), onclick: () => { closePop(); setWorkspace(k); } }, l)));
    openPop(anchor, [
      sec('Theme', themeSeg),
      sec('Accent', sw),
      sec('Workspace', wsSeg, TIP('Tab hides everything but the canvas. Press Tab or Esc to bring it back.')),
      sec('Layers panel', sideSeg, TIP('Put the layers on the right and the settings on the left. Drag the inner edge of either panel to resize it, and drag the Point settings bar to show more layers. Double-click any of them to reset.'),
        h('button', { class: 'btn sm', onclick: () => { delete prefs.lw; delete prefs.rw; delete prefs.layerH; savePrefs(); applyLayout(); requestAnimationFrame(() => { layoutBoard(); placeThumb($('#tabs')); }); toast('Panel sizes reset.'); } }, 'Reset panel sizes')),
      sec('Canvas', fadeTg),
      fontsSec(anchor),
      h('div', { class: 'psec about' },
        h('div', { class: 'about-row' }, h('b', {}, 'Gradient Lab'), h('span', { class: 'ver mono' }, 'v' + GL_VERSION)),
        h('div', { class: 'hint' }, `Built ${GL_BUILT}.`, ' ', h('a', { href: 'https://github.com/mbeckerone-create/gradientlab/blob/main/CHANGELOG.md', target: '_blank', rel: 'noopener' }, 'What’s new')))
    ]);
    requestAnimationFrame(() => { placeThumb(themeSeg); placeThumb(wsSeg); placeThumb(sideSeg); });
  }
  // Settings › Fonts: fonts you import here show up in every text layer's font menu
  function fontsSec(anchor) {
    const list = h('div', { class: 'font-list' });
    const fill = () => {
      list.innerHTML = '';
      const names = GL_LAYERS.fontLists().imported;
      if (!names.length) list.append(h('div', { class: 'hint' }, 'No imported fonts yet.'));
      names.forEach(n => list.append(h('div', { class: 'font-row' },
        h('span', { class: 'font-name', style: `font-family:"${n}"` }, n),
        h('button', { class: 'btn ghost icon-btn sm', title: `Remove ${n}`, 'aria-label': `Remove ${n}`, onclick: async () => {
          await GL_LAYERS.removeFont(n); fill(); requestRender(); toast(`Removed “${n}”. Layers using it fall back to Geist.`);
        } }, '×'))));
    };
    fill();
    const pick = h('input', { type: 'file', accept: '.ttf,.otf,.woff,.woff2,font/*', multiple: true, hidden: true, onchange: async e => {
      let ok = 0;
      for (const f of e.target.files) { try { await GL_LAYERS.importFont(f); ok++; } catch (err) { toast(`${f.name}: ${err.message || 'could not import it.'}`, 'warn'); } }
      if (ok) { toast(ok === 1 ? 'Font imported.' : `${ok} fonts imported.`); fill(); requestRender(); if (selLayer()) buildInspector(); }
      e.target.value = '';
    } });
    return sec('Fonts', list, pick, h('button', { class: 'btn sm', onclick: () => pick.click() }, 'Import fonts…'),
      TIP('Import .ttf, .otf, .woff or .woff2 files to use them in text layers. They stay in this browser (or the desktop app) and work offline.'));
  }
  const modals = [];
  function openModal({ title, body, foot, narrow, onClose, tip }) {
    const close = () => { scrim.remove(); const i = modals.indexOf(api); if (i >= 0) modals.splice(i, 1); if (onClose) onClose(); };
    const api = { close };
    const scrim = h('div', { class: 'scrim' }, h('div', { class: 'modal' + (narrow ? ' narrow' : ''), role: 'dialog', 'aria-modal': 'true', 'aria-label': title },
      h('div', { class: 'mhead' }, h('h2', {}, title, tip ? qtip(tip) : null), h('button', { class: 'btn ghost icon-btn', 'aria-label': 'Close', onclick: close, html: '<svg class="i" viewBox="0 0 24 24"><path d="M6 6l12 12M18 6 6 18"/></svg>' })),
      h('div', { class: 'mbody' }, ...[].concat(body)), foot ? h('div', { class: 'mfoot' }, ...[].concat(foot)) : null));
    scrim.addEventListener('pointerdown', e => { if (e.target === scrim) close(); });
    document.body.append(scrim); modals.push(api);
    const f = scrim.querySelector('.mbody input, .mfoot .primary'); if (f) setTimeout(() => f.focus(), 30);
    return api;
  }

  /* ── Main menu (opens on every launch): Gradient Maker or Palette Maker ──
     Gradient Maker pushes down a Project settings panel: seed (in the header), canvas size
     (collapsible) and a visual palette picker. No palette and no seed = a blank canvas. */
  const SUBTITLES = [
    'What would you like to make?',
    'Pick a canvas. Bring the colour.',
    'Smooth gradients. Zero banding. Mostly.',
    'Today feels like a teal-to-magenta kind of day.',
    'Your LED wall called. It wants something new.',
    'Fewer sliders than a mixing desk. Almost.',
    'Every colour is just a point waiting to blend.',
    'OKLCH under the hood, good vibes on top.',
    'Make it glow. Then make it loop.',
    'Mesh first, decide later.',
    'No two seeds alike, unless you reuse one.',
    'Grain: the secret ingredient.',
    'Ready when your coffee is.',
    'Dusk, ember or nebula? Your call.',
    'Somewhere between sunset and screensaver.',
    'Backgrounds for walls, slides and everything between.',
    'Shuffle until it feels right.',
    'Good palettes make easy decisions.',
    'Colour theory, minus the homework.',
    'Let’s make something the projector will love.'
  ];
  let welcomeOpen = false;
  function openWelcome() {
    closePop(); modals.slice().forEach(m => m.close());
    if (makerOpen) closeMaker();
    const el = $('#welcome'); el.innerHTML = ''; el.hidden = false; welcomeOpen = true;
    requestAnimationFrame(() => el.classList.add('in'));
    setTimeout(applyTheme, 0);
    // a different subtitle each time the menu opens, cycling through all 20
    const subIdx = Number.isInteger(prefs.subIdx) ? (prefs.subIdx + 1) % SUBTITLES.length : 0;
    prefs.subIdx = subIdx; savePrefs();
    // canvas size (collapsible; the summary shows the current pick)
    const allSizes = [...SIZES, ...LED_SIZES.filter(l => !SIZES.some(s => s[1] === l[1] && s[2] === l[2]))];
    let pick = allSizes.some(z => z[1] === doc.w && z[2] === doc.h) ? [doc.w, doc.h] : [1920, 1080];
    const sizeName = () => { const z = allSizes.find(s => s[1] === pick[0] && s[2] === pick[1]); return z ? `${z[0]} · ${pick[0]}×${pick[1]}` : `Custom · ${pick[0]}×${pick[1]}`; };
    const sizeNow = h('span', { class: 'wl-now mono' }, sizeName());
    const W = h('input', { class: 'txt mono', type: 'number', min: 64, max: 12000, value: pick[0], 'aria-label': 'Custom width' });
    const H = h('input', { class: 'txt mono', type: 'number', min: 64, max: 12000, value: pick[1], 'aria-label': 'Custom height' });
    const cards = [];
    const card = ([n, w, hh]) => {
      const s = 30 / Math.max(w, hh);
      const b = h('button', { class: 'size-card', 'aria-pressed': String(pick[0] === w && pick[1] === hh), onclick: () => { pick = [w, hh]; W.value = w; H.value = hh; cards.forEach(c => c.setAttribute('aria-pressed', String(c === b))); sizeNow.textContent = sizeName(); } },
        h('div', { class: 'shape' }, h('i', { style: `width:${w * s}px;height:${hh * s}px` })), h('b', {}, n), h('span', {}, `${w}×${hh}`));
      cards.push(b); return b;
    };
    const onCustom = () => { pick = [+W.value, +H.value]; cards.forEach(c => c.setAttribute('aria-pressed', 'false')); sizeNow.textContent = sizeName(); };
    W.oninput = onCustom; H.oninput = onCustom;
    const sizeSec = h('details', { class: 'wl-fold' },
      h('summary', {}, h('span', { class: 'glabel' }, 'Canvas size'), sizeNow, h('span', { class: 'chev', html: CHEV })),
      h('div', { class: 'wl-fold-body' }, h('div', { class: 'sizes wl-sizes' }, allSizes.map(card)), h('div', { class: 'wh' }, W, h('span', { class: 'hint' }, '×'), H, h('span', { class: 'hint' }, 'px'))));
    // seed lives in the header: just a number, no Apply
    const seedIn = h('input', { class: 'txt mono wl-seed', inputmode: 'numeric', placeholder: 'Random', 'aria-label': 'Seed' });
    // visual palette picker: strips you can see, by library, with search
    let chosen = null, src = getFavs().length ? 'favs' : 'webgradients', q = '';
    const palNow = h('span', { class: 'wl-now' }, 'Mesh colours');
    const grid = h('div', { class: 'wl-pals' });
    const srcSel = h('select', { class: 'sel-ctl', 'aria-label': 'Palette library' }, ...Object.entries(SRC_LABEL).map(([k, l]) => h('option', { value: k }, l)));
    srcSel.value = src;
    const search = h('input', { class: 'txt', type: 'search', placeholder: 'Search palettes', 'aria-label': 'Search palettes' });
    const fill = () => {
      grid.innerHTML = '';
      const none = h('button', { class: 'wl-pal none' + (chosen ? '' : ' sel'), 'aria-pressed': String(!chosen), onclick: () => { chosen = null; fill(); fillMesh(); } },
        h('span', { class: 'wl-pal-strip' }, 'Mesh colours'), h('span', { class: 'wl-pal-name' }, 'No palette'));
      grid.append(none);
      const items = paletteList(src).filter(it => !q || it.name.toLowerCase().includes(q));
      items.slice(0, 300).forEach(it => {
        const on = chosen && chosen.name === it.name && chosen.source === it.source;
        grid.append(h('button', { class: 'wl-pal' + (on ? ' sel' : ''), 'aria-pressed': String(!!on), title: `${it.name} · ${it.source}`, onclick: () => { chosen = it; fill(); fillMesh(); } },
          h('span', { class: 'wl-pal-strip', style: `background:${it.hexes ? GL_PAL.cssHexes(it.hexes, 90) : GL_PAL.css(it.anchors, 90, 12, it.interp === 'linear')}` }),
          h('span', { class: 'wl-pal-name' }, it.name)));
      });
      if (!items.length) grid.append(h('div', { class: 'empty', style: 'grid-column:1/-1' }, src === 'favs' ? 'No favourites yet. Star palettes in the Palettes browser to see them here.' : src === 'mine' ? 'No saved palettes yet. Make one in the Palette Maker.' : 'No palettes match.'));
      palNow.textContent = chosen ? chosen.name : 'Mesh colours';
    };
    srcSel.onchange = () => { src = srcSel.value; fill(); grid.scrollTop = 0; };
    search.oninput = () => { q = search.value.trim().toLowerCase(); fill(); };
    fill();
    // mesh picker: gradient styles (Circle is the default), Blank, and More… for the whole Mesh Library
    const styles = BUILTINS.filter(b => b.menu);   // Circle, Linear, Diagonal, Horizontal; the rest live in the Mesh Library
    let mesh = { kind: 'builtin', b: styles[0], name: styles[0].name };
    const meshGrid = h('div', { class: 'wl-meshes' }), meshNow = h('span', { class: 'wl-now' }, mesh.name);
    const thumbCache = new Map();
    const meshThumb = m => {
      const key = m.name + '|' + (chosen ? chosen.source + chosen.name : '-');
      if (!thumbCache.has(key)) { let t = null; try { t = GL_EXPORT.thumb(meshDoc(m, chosen, 1600, 900)); } catch { } thumbCache.set(key, t); }
      return thumbCache.get(key);
    };
    const same = (a, b) => a.kind === b.kind && a.name === b.name;
    function fillMesh() {
      meshGrid.innerHTML = '';
      const opts = styles.map(b => ({ kind: 'builtin', b, name: b.name }));
      if (mesh.kind !== 'blank' && !opts.some(o => same(o, mesh))) opts.push(mesh);   // a mesh picked from More…
      opts.forEach(m => { const t = meshThumb(m), on = same(m, mesh);
        meshGrid.append(h('button', { class: 'wl-mesh' + (on ? ' sel' : ''), 'aria-pressed': String(on), title: m.name, onclick: () => { mesh = m; meshNow.textContent = m.name; fillMesh(); } },
          h('span', { class: 'wl-mesh-img', style: t ? `background-image:url(${t})` : '' }), h('span', { class: 'wl-pal-name' }, m.name))); });
      const blankOn = mesh.kind === 'blank';
      meshGrid.append(h('button', { class: 'wl-mesh blank' + (blankOn ? ' sel' : ''), 'aria-pressed': String(blankOn), onclick: () => { mesh = { kind: 'blank', name: 'Blank' }; meshNow.textContent = 'Blank canvas'; fillMesh(); } },
        h('span', { class: 'wl-mesh-img' }, 'Blank'), h('span', { class: 'wl-pal-name' }, 'Blank canvas')));
      meshGrid.append(h('button', { class: 'wl-mesh more', onclick: () => openLibrary({ pick: m => { mesh = m; meshNow.textContent = m.name; fillMesh(); } }) },
        h('span', { class: 'wl-mesh-img' }, 'More…'), h('span', { class: 'wl-pal-name' }, 'Mesh Library')));
    }
    fillMesh();
    const create = () => {
      const [w, hh] = pick;
      if (!(w >= 64 && w <= 12000 && hh >= 64 && hh <= 12000)) { toast('Width and height must be between 64 and 12000 px.'); sizeSec.open = true; return; }
      const sv = seedIn.value.trim();
      if (sv && !/^\d+$/.test(sv)) { toast('A seed is a whole number, like 1024. Leave it empty for a random one.'); seedIn.focus(); return; }
      const seed = sv ? +sv : null;
      let d, blank = false;
      if (mesh.kind === 'blank') {
        d = Object.assign(defaultDoc(), { w, h: hh, name: 'Untitled', seed: seed != null ? seed : 1 + Math.floor(Math.random() * 99998) }); d.points = []; blank = true;
        if (chosen) { d.colorMode = 'palette'; d.harmony.on = false; Object.assign(d.palette, { name: chosen.name, source: chosen.source, angle: chosen.angle, anchors: itemAnchors(chosen), dark: true, interp: chosen.interp === 'linear' ? 'linear' : 'smooth' }); d.bg = paletteBackdrop(d); }
      } else d = meshDoc(mesh, chosen, w, hh, seed);
      const it = chosen;
      flushProject(); startProject('gradient');           // keep the old project file, start a new one
      closeWelcome(); loadDoc(d); fitView();
      toast(blank ? 'Blank canvas. Double-click it, or press + in Layers, to add points.' : `New ${mesh.name} gradient${it ? ` in “${it.name}”` : ''}.`);
    };
    seedIn.addEventListener('keydown', e => { if (e.key === 'Enter') create(); });
    const settings = h('div', { class: 'wl-settings', 'aria-hidden': 'true' }, h('div', { class: 'wl-settings-inner' },
      h('div', { class: 'wl-head' }, h('div', { class: 'wl-sec-title' }, 'Project settings'), h('span', { class: 'grow' }),
        h('label', { class: 'wl-seedrow' }, h('span', { class: 'glabel' }, 'Seed'), seedIn, qtip('Have a seed number from before? Type it to get the same gradient again. Leave it empty for a random one.'))),
      sizeSec,
      h('div', { class: 'wl-sec' }, h('div', { class: 'wl-palhead' }, h('span', { class: 'glabel' }, 'Mesh'), meshNow, qtip('The layout of the gradient. Circle is a classic five-tone radial. More… opens the whole Mesh Library.')), meshGrid),
      h('div', { class: 'wl-sec' },
        h('div', { class: 'wl-palhead' }, h('span', { class: 'glabel' }, 'Palette'), palNow, h('span', { class: 'grow' }), srcSel, search),
        grid),
      h('div', { class: 'wl-foot' }, h('button', { class: 'btn ghost', onclick: () => choose(false) }, 'Back'), h('span', { class: 'grow' }), h('button', { class: 'btn primary', onclick: create }, 'Create gradient'))));
    // choice cards with live previews, names only
    let thumb = null; try { thumb = GL_EXPORT.thumb(builtinDoc(BUILTINS[0])); } catch { }
    const gradCard = h('button', { class: 'wl-choice', 'aria-expanded': 'false', onclick: () => choose(!gradCard.classList.contains('on')) },
      h('span', { class: 'wl-prev', style: thumb ? `background-image:url(${thumb})` : `background:${GL_PAL.css(doc.palette.anchors, 135, 12)}` }),
      h('span', { class: 'wl-txt' }, h('b', {}, 'Gradient Maker')));
    const barHex = GL_PAL.steps(doc.palette.anchors, 6, doc.palette.interp === 'linear');
    const palCard = h('button', { class: 'wl-choice', onclick: () => {
      flushProject(); startProject('palette');            // a new palette project file
      const base = Object.assign(defaultDoc(), { w: doc.w, h: doc.h, name: 'Untitled', colorMode: 'palette' });
      base.harmony.on = false; Object.assign(base.palette, { name: 'Untitled palette', source: 'Palette maker' });
      const d = roll(1 + Math.floor(Math.random() * 99998), base);
      closeWelcome(); loadDoc(d); fitView(); openMaker();
    } },
      h('span', { class: 'wl-prev wl-bars' }, ...barHex.map(hx => h('i', { style: `background:${hx}` }))),
      h('span', { class: 'wl-txt' }, h('b', {}, 'Palette Maker')));
    function choose(on) {
      gradCard.classList.toggle('on', on); gradCard.setAttribute('aria-expanded', String(on));
      el.querySelector('.wl').classList.toggle('picked', on);
      settings.classList.toggle('open', on); settings.setAttribute('aria-hidden', String(!on));
      if (on) setTimeout(() => settings.scrollIntoView({ behavior: 'smooth', block: 'nearest' }), 380);
    }
    const hasWork = doc.points.length > 0;
    const recent = recentProjects();
    const projIn = h('input', { type: 'file', accept: '.json,.gradientlab,application/json', multiple: true, hidden: true });
    projIn.addEventListener('change', () => { const fs = [...projIn.files]; projIn.value = ''; if (fs.length) recent.importFiles(fs); });
    el.append(h('div', { class: 'wl' },
      h('div', { class: 'wl-brand' }, h('span', { class: 'logo' }), h('b', {}, 'Gradient Lab'), h('span', { class: 'ver mono' }, 'v' + GL_VERSION), h('span', { class: 'grow' }), h('button', { class: 'btn ghost sm wl-theme', onclick: toggleTheme })),
      h('div', { class: 'wl-hero' }, h('h1', {}, 'Welcome'), h('p', { class: 'wl-lede' }, SUBTITLES[subIdx])),
      h('div', { class: 'wl-choices' }, gradCard, palCard),
      settings,
      h('div', { class: 'wl-links' },
        hasWork ? h('button', { class: 'btn ghost', onclick: continueProject }, `Continue “${projectName()}”`) : null,
        h('button', { class: 'btn ghost', onclick: () => { closeWelcome(); openLibrary(); } }, 'Mesh Library'),
        h('button', { class: 'btn ghost', title: 'Open a .gradientlab.json project file', onclick: () => projIn.click() }, 'Import project file')),
      recent, projIn));
  }
  function continueProject() { closeWelcome(); if (prefs.projectType === 'palette') openMaker(); saveProject(); }
  // Recent projects: name, type, last opened. Newest first, five rows tall, scrolls for more.
  function fmtWhen(ts) {
    const d = new Date(ts), now = new Date(), day = 864e5;
    const t = d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
    const startToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    if (ts >= startToday) return `Today, ${t}`;
    if (ts >= startToday - day) return `Yesterday, ${t}`;
    return d.toLocaleDateString([], { month: 'short', day: 'numeric', year: d.getFullYear() === now.getFullYear() ? undefined : 'numeric' });
  }
  function projectStrip(st) {
    try {
      if (st.colorMode === 'palette' && st.palette && st.palette.anchors) return GL_PAL.css(st.palette.anchors, 90, 10, st.palette.interp === 'linear');
      const hx = (st.points || []).map(p => M.lchToHex(p.L, p.C, M.wrapHue(p.H)));
      if (!hx.length) return null;
      return hx.length === 1 ? hx[0] : `linear-gradient(90deg in oklch, ${hx.join(', ')})`;
    } catch { return null; }
  }
  function recentProjects() {
    const DOTS = '<svg class="i" viewBox="0 0 24 24"><circle cx="5" cy="12" r="1.4" fill="currentColor"/><circle cx="12" cy="12" r="1.4" fill="currentColor"/><circle cx="19" cy="12" r="1.4" fill="currentColor"/></svg>';
    const slug = n => (String(n || '').trim().replace(/[^\w\-]+/g, '-').replace(/^-+|-+$/g, '') || 'project');
    // the full record (the open project is saved first so the copy or export is up to date)
    const fullRecord = async rec => { if (rec.id === prefs.currentProject) await flushProject(); return PROJ.get(rec.id).catch(() => null); };
    const duplicate = async rec => {
      const full = await fullRecord(rec); if (!full) { toast('That project could not be read.', 'warn'); return; }
      const copy = Object.assign({}, full, { id: 'p' + Date.now().toString(36) + uid(), name: (full.name || 'Untitled') + ' copy', openedAt: Date.now() });
      if (copy.state) copy.state.name = copy.name;
      await PROJ.put(copy).catch(() => { }); toast(`Duplicated as “${copy.name}”.`); refresh();
    };
    const exportFile = async rec => {
      const full = await fullRecord(rec); if (!full) { toast('That project could not be read.', 'warn'); return; }
      const file = { format: 'gradient-lab-project', version: 1, app: GL_VERSION, name: full.name || 'Untitled', type: full.type === 'palette' ? 'palette' : 'gradient', savedAt: new Date().toISOString(), state: full.state };
      // imported fonts and textures the layers use travel inside the file
      const packed = await GL_LAYERS.packAssets(full.state).catch(() => []);
      if (packed.length) file.assets = packed;
      GL_EXPORT.download(new Blob([JSON.stringify(file, null, 1)], { type: 'application/json' }), `${slug(file.name)}.gradientlab.json`);
      toast(`Exported “${file.name}”.`);
    };
    const rowMenu = (btn, rec) => {
      const item = (label, fn, danger) => h('button', { class: 'menu-item' + (danger ? ' danger' : ''), role: 'menuitem', onclick: () => { closePop(); fn(); } }, h('span', {}, label));
      openPop(btn, [h('div', { class: 'menu', role: 'menu', 'aria-label': rec.name || 'Project' },
        item('Duplicate', () => duplicate(rec)),
        item('Export project file', () => exportFile(rec)),
        item('Delete…', () => confirmDelete([rec]), true))], 'pop-menu');
    };
    const rows = h('div', { class: 'wl-rows', role: 'list' });
    let selecting = false, picked = new Set(), all = [];
    const selBtn = h('button', { class: 'wl-head-btn' }, 'Select');
    const head = h('div', { class: 'wl-recent-head' }, h('span', {}, 'Recent projects'), h('span', {}, 'Type'), h('span', {}, 'Last opened'), selBtn);
    const bulk = h('div', { class: 'wl-bulk', hidden: true });
    const box = h('section', { class: 'wl-recent', hidden: true }, head, bulk, rows);
    const open = async rec => {
      if (rec.id === prefs.currentProject) { continueProject(); return; }
      closeWelcome(); await switchToProject(rec.id);
      toast(`Opened “${rec.name || 'Untitled'}” in a tab.`);
    };
    // deleting is permanent, so it always asks first and names what goes
    const confirmDelete = recs => {
      if (!recs.length) return;
      const one = recs.length === 1, hasCur = recs.some(r => r.id === prefs.currentProject);
      const m = openModal({
        title: one ? `Delete “${recs[0].name || 'Untitled'}”?` : `Delete ${recs.length} projects?`, narrow: true,
        body: [h('p', { class: 'muted' }, `${one ? 'This project is' : 'These projects are'} removed from this browser for good. This can’t be undone.`),
          hasCur ? h('p', { class: 'muted' }, 'The project you have open is included, so a new blank project starts in its place.') : null].filter(Boolean),
        foot: [h('button', { class: 'btn', onclick: () => m.close() }, 'Cancel'),
          h('button', { class: 'btn danger-solid', onclick: async () => {
            m.close();
            for (const r of recs) { await PROJ.del(r.id).catch(() => { }); tabMeta.delete(r.id); histories.delete(r.id); }
            prefs.openTabs = prefs.openTabs.filter(t => !recs.some(r => r.id === t)); savePrefs(); renderTabs();
            if (hasCur) { startProject('gradient'); loadDoc(defaultDoc()); }
            toast(one ? `Deleted “${recs[0].name || 'Untitled'}”.` : `Deleted ${recs.length} projects.`);
            selecting = false; picked.clear();
            if (hasCur) openWelcome(); else refresh();
          } }, one ? 'Delete project' : `Delete ${recs.length} projects`)]
      });
    };
    const renderBulk = () => {
      bulk.hidden = !selecting; bulk.innerHTML = '';
      selBtn.textContent = selecting ? 'Cancel' : 'Select';
      if (!selecting) return;
      const allPicked = all.length && picked.size === all.length;
      bulk.append(
        h('button', { class: 'btn sm ghost', onclick: () => { picked = allPicked ? new Set() : new Set(all.map(r => r.id)); fill(all); } }, allPicked ? 'Select none' : 'Select all'),
        h('span', { class: 'hint' }, picked.size ? `${picked.size} selected` : 'Tick the projects to delete'),
        h('span', { class: 'grow' }),
        h('button', { class: 'btn sm danger-solid', disabled: picked.size ? null : true, onclick: () => confirmDelete(all.filter(r => picked.has(r.id))) }, picked.size ? `Delete ${picked.size}` : 'Delete'));
    };
    selBtn.onclick = () => { selecting = !selecting; picked.clear(); fill(all); };
    const fill = list => {
      all = list.sort((a, b) => (b.openedAt || 0) - (a.openedAt || 0));
      rows.innerHTML = ''; box.classList.toggle('selecting', selecting);
      all.forEach(rec => {
        const cur = rec.id === prefs.currentProject, bg = projectStrip(rec.state || {}), on = picked.has(rec.id);
        const del = h('button', { class: 'wl-del', title: 'More', 'aria-haspopup': 'menu', 'aria-label': `More actions for ${rec.name || 'Untitled'}`, html: DOTS,
          onclick: e => { e.stopPropagation(); rowMenu(e.currentTarget, rec); } });
        const tick = selecting ? h('span', { class: 'wl-tick' + (on ? ' on' : ''), 'aria-hidden': 'true' }) : null;
        const act = () => { if (selecting) { on ? picked.delete(rec.id) : picked.add(rec.id); fill(all); } else open(rec); };
        rows.append(h('div', { class: 'wl-row' + (cur ? ' cur' : '') + (on ? ' picked' : ''), role: selecting ? 'checkbox' : 'listitem', 'aria-checked': selecting ? String(on) : null, tabindex: 0, title: selecting ? 'Select' : `Open ${rec.name}`, onclick: act, onkeydown: e => { if (e.target === e.currentTarget && (e.key === 'Enter' || (selecting && e.key === ' '))) { e.preventDefault(); act(); } } },
          h('span', { class: 'wl-row-name' }, tick, h('span', { class: 'wl-row-strip' + (bg ? '' : ' blank'), style: bg ? `background:${bg}` : '' }), h('b', {}, rec.name || 'Untitled'), cur ? h('span', { class: 'tag' }, 'current') : null),
          h('span', { class: 'wl-type ' + rec.type }, rec.type === 'palette' ? 'Palette Maker' : 'Gradient Maker'),
          h('span', { class: 'wl-when' }, fmtWhen(rec.openedAt || Date.now())), selecting ? h('span') : del));
      });
      box.hidden = !all.length;
      renderBulk();
    };
    const refresh = () => PROJ.all().then(fill).catch(() => { box.hidden = true; });
    // import project files (.gradientlab.json, or a bare saved document); one file opens straight away
    box.importFiles = async files => {
      const added = [];
      for (const f of files) {
        try {
          const j = JSON.parse(await f.text());
          const isWrapped = j && j.format === 'gradient-lab-project' && j.state;
          const state = isWrapped ? j.state : (j && Array.isArray(j.points) ? j : null);
          if (!state) throw new Error('not a project');
          const name = String((isWrapped && j.name) || state.name || f.name.replace(/(\.gradientlab)?\.json$/i, '') || 'Imported').slice(0, 80);
          if (isWrapped && j.assets) await GL_LAYERS.unpackAssets(j.assets);
          const clean = normalize(state); clean.name = name;
          const rec = { id: 'p' + Date.now().toString(36) + uid(), name, type: (isWrapped ? j.type : null) === 'palette' ? 'palette' : 'gradient', openedAt: Date.now() + added.length, state: JSON.parse(JSON.stringify(clean)) };
          await PROJ.put(rec); added.push(rec);
        } catch (e) { toast(`“${f.name}” isn’t a Gradient Lab project file.`, 'warn'); }
      }
      if (!added.length) return;
      if (added.length === 1) { toast(`Imported “${added[0].name}”.`); open(added[0]); }
      else { toast(`Imported ${added.length} projects.`); refresh(); }
    };
    refresh();
    return box;
  }
  // Every project opens the same way: Colour tab with the Wheel open, the selected
  // point folded and Arrange points open; the Palette Maker opens on its Wheel tab.
  function resetPanels() {
    Object.assign(ui.open, { wheel: true, point: false, arrange: true });
    ui.tab = TABS[ui.mode].includes('colour') ? 'colour' : ui.tab; ui.mkTab = prefs.mkTab = 'wheel';
    savePrefs(); refreshLeft(); buildTabs(); buildInspector();
  }
  function closeWelcome() {
    const el = $('#welcome'); if (!welcomeOpen) return;
    resetPanels();
    welcomeOpen = false; el.classList.remove('in');
    setTimeout(() => { if (!welcomeOpen) { el.hidden = true; el.innerHTML = ''; } }, 260);
    requestAnimationFrame(() => { layoutBoard(); placeThumb($('#modeSeg')); placeThumb($('#tabs')); });
  }
  const openStart = openWelcome;

  /* ── Palette browser ── */
  let grabSession = []; // used when the browser blocks storage
  const grabStore = () => { const v = store.get('gradientlab.grabient.v1'); return Array.isArray(v) ? v : grabSession; };
  // Favourite palettes: a list of "Source|Name" keys, newest first
  let favSession = [];
  const favKey = it => `${it.source}|${it.name}`;
  const getFavs = () => { const v = store.get('gradientlab.favs.v1'); return Array.isArray(v) ? v : favSession; };
  const setFavs = list => { favSession = list; store.set('gradientlab.favs.v1', list); };
  const STAR = '<svg viewBox="0 0 24 24"><path d="M12 3.2l2.7 5.6 6.1.8-4.4 4.3 1 6.1L12 17.1 6.6 20l1-6.1-4.4-4.3 6.1-.8z"/></svg>';
  // Palette libraries, shared by the Palettes browser and the Palette Maker sidebar
  const SRC_LABEL = { favs: '★ Favourites', mine: 'Mine', webgradients: 'WebGradients', uigradients: 'uiGradients', grabient: 'Grabient' };
  function paletteSource(s) {
    const D = GL_PALETTE_DATA, row = (r, source) => ({ name: r[0], source, angle: r[1], hexes: r[2].split(' ') });
    if (s === 'mine') return getMine().map(p => ({ name: p.name, source: 'Mine', angle: p.angle == null ? 90 : p.angle, anchors: p.anchors, interp: p.interp }));
    if (s === 'grabient') return [...grabStore().map(g => ({ name: g.name, source: 'Grabient', angle: g.angle, anchors: g.anchors })), ...D.grabient.map(r => row(r, 'Grabient'))];
    return (D[s] || []).map(r => row(r, s === 'webgradients' ? 'WebGradients' : 'uiGradients'));
  }
  function paletteList(src) {
    const favs = getFavs(), rank = new Map(favs.map((k, i) => [k, i]));
    if (src === 'favs') {
      const all = [...paletteSource('mine'), ...paletteSource('webgradients'), ...paletteSource('uigradients'), ...paletteSource('grabient')], seen = new Set();
      return all.filter(it => { const k = favKey(it); if (!rank.has(k) || seen.has(k)) return false; seen.add(k); return true; }).sort((a, b) => rank.get(favKey(a)) - rank.get(favKey(b)));
    }
    // starred palettes move to the top, in the order you starred them; the rest go in rainbow order
    const list = paletteSource(src).sort((a, b) => colourKey(a) - colourKey(b));
    return [...list.filter(it => rank.has(favKey(it))).sort((a, b) => rank.get(favKey(a)) - rank.get(favKey(b))), ...list.filter(it => !rank.has(favKey(it)))];
  }
  // Rainbow sort key: chroma-weighted average hue (red first, round to pink); near-greys after, dark to light
  const colourKeys = new Map();
  function colourKey(it) {
    const id = it.source + '|' + it.name;
    if (colourKeys.has(id)) return colourKeys.get(id);
    const cols = it.anchors ? it.anchors.map(a => ({ L: a.l, C: a.c, H: a.h })) : it.hexes.map(hx => M.hexToLch(hx));
    let x = 0, y = 0, c = 0, l = 0;
    cols.forEach(o => { x += o.C * Math.cos(o.H * Math.PI / 180); y += o.C * Math.sin(o.H * Math.PI / 180); c += o.C; l += o.L; });
    c /= cols.length; l /= cols.length;
    let key;
    if (c < .045) key = 1000 + l;                                 // greys and near-neutrals at the end
    else { const hue = ((Math.atan2(y, x) * 180 / Math.PI) + 360) % 360; key = ((hue - 15 + 360) % 360) + l * .01; }
    colourKeys.set(id, key);
    return key;
  }
  const itemAnchors = it => (it.anchors ? GL_PAL.norm(it.anchors) : GL_PAL.fromHexes(it.hexes));
  function openPalettes() {
    const D = GL_PALETTE_DATA;
    let src = ui.palSrc || 'webgradients', layout = ui.palLayout || 'flow', q = '';
    const items = () => paletteList(src);
    const toggleFav = it => {
      const k = favKey(it), favs = getFavs();
      setFavs(favs.includes(k) ? favs.filter(x => x !== k) : [k, ...favs]);
      favTab.textContent = `★ Favourites · ${getFavs().length}`;
    };
    const search = h('input', { class: 'txt', type: 'search', placeholder: 'Search by name, like sunset or ocean', 'aria-label': 'Search palettes' });
    const grid = h('div', { class: 'pal-grid' }), count = h('span', { class: 'hint' });
    const imp = h('input', { class: 'txt', placeholder: 'Paste a grabient.com palette or collection link', 'aria-label': 'Grabient link', spellcheck: 'false' });
    const impBtn = h('button', { class: 'btn primary', style: 'flex:none' }, 'Import');
    const impRow = h('div', { class: 'row' }, imp, impBtn, TIP('Works with a single palette (grabient.com/kUPDblqJnCLuTvfLljlA) or a whole collection (grabient.com/dusk-swatches). Imported palettes stay in this list.'));
    const dark = h('input', { type: 'checkbox' }); dark.checked = doc.palette.dark;
    const render = () => {
      impRow.hidden = src !== 'grabient'; grid.innerHTML = '';
      const list = items().filter(it => !q || it.name.toLowerCase().includes(q));
      const favSet = new Set(getFavs());
      list.forEach(it => {
        const bg = it.hexes ? GL_PAL.cssHexes(it.hexes, 90) : GL_PAL.css(it.anchors, 90), fav = favSet.has(favKey(it));
        const star = h('button', { class: 'pal-star' + (fav ? ' on' : ''), 'aria-pressed': String(fav), 'aria-label': fav ? `Remove ${it.name} from favourites` : `Add ${it.name} to favourites`, title: fav ? 'Remove from favourites' : 'Add to favourites', html: STAR,
          onclick: e => { e.stopPropagation(); toggleFav(it); render(); } });
        grid.append(h('div', { class: 'pal-card' + (fav ? ' fav' : ''), role: 'button', tabindex: 0, title: `${it.name} · ${it.source}`, onclick: () => apply(it), onkeydown: e => { if (e.target === e.currentTarget && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); apply(it); } } },
          h('span', { class: 'pal-strip', style: `background:${bg}` }, star, it.source === 'Mine' ? h('button', { class: 'pal-star pal-del', 'aria-label': `Delete ${it.name}`, title: 'Delete from My palettes', html: '×', onclick: e => { e.stopPropagation(); setMine(getMine().filter(p => p.name !== it.name)); toast(`Deleted “${it.name}”.`); render(); } }) : null),
          h('span', { class: 'pal-name' }, it.name, src === 'favs' ? h('small', {}, it.source) : null)));
      });
      if (!list.length) grid.append(h('div', { class: 'empty', style: 'grid-column:1/-1' }, src === 'mine' && !q ? 'No palettes of your own yet. Make one in the Palette tab and press Save to My palettes.' : src === 'favs' && !q ? 'No favourites yet. Tap the star on any palette and it shows up here, and at the top of its own list.' : 'No palettes match that name.'));
      count.textContent = `${list.length} palette${list.length === 1 ? '' : 's'}`;
    };
    function apply(it) {
      const anchors = itemAnchors(it);
      if (!anchors) { toast('That palette has fewer than two colours.', 'warn'); return; }
      doc.colorMode = 'palette'; doc.harmony.on = false;
      Object.assign(doc.palette, { name: it.name, source: it.source, angle: it.angle, anchors, dark: dark.checked, interp: it.interp === 'linear' ? 'linear' : 'smooth' });
      if (layout !== 'keep') { layoutPoints(doc, layout); ui.sel = doc.points[0].id; }
      applyPalette(doc); doc.bg = paletteBackdrop(doc); ui.kf = 0; ui.tab = 'colour';
      m.close(); refreshLeft(); buildTabs(); changed(true); commit();
      toast(`Applied “${it.name}”. Shuffle now keeps this palette.`);
    }
    impBtn.onclick = async () => {
      const v = imp.value.trim();
      const mm = v.match(/grabient\.com\/([A-Za-z0-9_-]+)/) || v.match(/^([A-Za-z0-9_-]{6,})$/);
      if (!mm) { toast('Paste a link from grabient.com, like grabient.com/dusk-swatches.'); return; }
      impBtn.disabled = true; impBtn.textContent = 'Importing…';
      try {
        const res = await fetch(`https://grabient.com/${mm[1]}.json`);
        if (!res.ok) throw new Error(res.status === 404 ? 'Grabient has no palette or collection at that link.' : `Grabient did not answer (error ${res.status}).`);
        const j = await res.json();
        const list = (Array.isArray(j.palettes) ? j.palettes : [j]).filter(p => p && p.spec && Array.isArray(p.spec.anchors)).map(p => ({
          name: String(p.title || p.name || 'Grabient palette').slice(0, 80),
          angle: String(p.style || '').toLowerCase().includes('radial') ? null : (Number.isFinite(+p.angle) ? +p.angle : 90),
          anchors: GL_PAL.norm(p.spec.anchors)
        })).filter(p => p.anchors);
        if (!list.length) throw new Error('That link has no palettes Gradient Lab can read.');
        const cur = grabStore(), seen = new Set(cur.map(c => c.name + JSON.stringify(c.anchors)));
        const merged = [...list.filter(p => !seen.has(p.name + JSON.stringify(p.anchors))), ...cur].slice(0, 400);
        grabSession = merged;
        if (!store.set('gradientlab.grabient.v1', merged)) toast('Imported for now, but this browser will not keep them after you close it.', 'warn');
        toast(`Imported ${list.length} palette${list.length === 1 ? '' : 's'}${j.title ? ` from “${j.title}”` : ''}.`);
        imp.value = ''; q = ''; search.value = '';
        render();
        if (list.length === 1 && !Array.isArray(j.palettes)) apply({ name: list[0].name, source: 'Grabient', angle: list[0].angle, anchors: list[0].anchors });
      } catch (e) {
        toast(e.message && !/fetch/i.test(e.message) ? e.message : 'Could not reach grabient.com. Check your internet connection.', 'warn');
      } finally { impBtn.disabled = false; impBtn.textContent = 'Import'; }
    };
    imp.addEventListener('keydown', e => { if (e.key === 'Enter') impBtn.click(); });
    search.addEventListener('input', () => { q = search.value.trim().toLowerCase(); render(); });
    const srcSeg = pickSeg([['favs', `★ Favourites · ${getFavs().length}`], ['mine', `Mine · ${getMine().length}`], ['webgradients', `WebGradients · ${D.webgradients.length}`], ['uigradients', `uiGradients · ${D.uigradients.length}`], ['grabient', 'Grabient']], src, v => { src = ui.palSrc = v; render(); });
    const favTab = srcSeg.querySelector('[data-v="favs"]');
    const m = openModal({
      title: 'Palettes', tip: 'WebGradients and uiGradients are MIT-licensed collections. Grabient palettes load from grabient.com. Starred palettes move to the top of their list.',
      body: [h('button', { class: 'maker-cta', onclick: () => { m.close(); openMaker(); } },
          h('span', { class: 'maker-cta-strip', style: `background:${GL_PAL.css(doc.palette.anchors, 90, 16, doc.palette.interp === 'linear')}` }),
          h('span', {}, h('b', {}, 'Palette Maker'), h('small', {}, 'Make your own palette on a full-screen page, then export the swatches.')),
          h('span', { class: 'chev', html: '<svg class="i" viewBox="0 0 24 24"><path d="m9 6 6 6-6 6"/></svg>' })),
        search,
        srcSeg,
        impRow,
        h('div', { class: 'pal-opts' }, h('span', { class: 'glabel' }, 'Arrange'), pickSeg([['flow', 'Flow'], ['scatter', 'Scatter'], ['bloom', 'Bloom'], ['spiral', 'Spiral'], ['grid', 'Grid'], ['keep', 'Keep my points']], layout, v => { layout = ui.palLayout = v; }),
          h('label', { class: 'check' }, h('span', { class: 'switch' }, dark, h('span')), 'Dark stage')),
        count, grid],
    });
    render();
  }

  /* ── Library (IndexedDB) ── */
  /* IndexedDB: "presets" = Mesh Library, "projects" = your project files */
  const IDB = (() => {
    let dbp = null;
    const db = () => dbp || (dbp = new Promise((res, rej) => {
      const r = indexedDB.open('gradientlab', 2);
      r.onupgradeneeded = () => { const d = r.result; if (!d.objectStoreNames.contains('presets')) d.createObjectStore('presets', { keyPath: 'id' }); if (!d.objectStoreNames.contains('projects')) d.createObjectStore('projects', { keyPath: 'id' }); };
      r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); r.onblocked = () => rej(new Error('Storage is busy in another tab.'));
    }));
    const tx = (store, mode, fn) => db().then(d => new Promise((res, rej) => { const t = d.transaction(store, mode), st = t.objectStore(store), q = fn(st); t.oncomplete = () => res(q && q.result); t.onerror = () => rej(t.error); }));
    const api = store => ({ all: () => tx(store, 'readonly', st => st.getAll()), get: id => tx(store, 'readonly', st => st.get(id)), put: p => tx(store, 'readwrite', st => st.put(p)), del: id => tx(store, 'readwrite', st => st.delete(id)) });
    return { presets: api('presets'), projects: api('projects') };
  })();
  const LIB = IDB.presets, PROJ = IDB.projects;
  const builtinThumbs = {};
  // opts.pick(choice): choose a mesh for the main menu instead of loading it
  async function openLibrary(opts = {}) {
    const pick = opts.pick || null;
    const grid = h('div', { class: 'lib-grid' });
    const nameIn = h('input', { class: 'txt', placeholder: 'Name this gradient', value: doc.name !== 'Untitled' ? doc.name : '', 'aria-label': 'Preset name' });
    const m = openModal({
      title: pick ? 'Choose a mesh' : 'Mesh Library', tip: 'Gradient styles are classic layouts any palette can recolour. Mesh presets are made from the colour palettes. Save current keeps yours here.', body: [pick ? null : h('div', { class: 'row' }, nameIn, h('button', { class: 'btn primary', style: 'flex:none', onclick: saveCurrent }, 'Save current')), grid],
      foot: [h('button', { class: 'btn', onclick: () => $('#fileImport').click() }, 'Import .json'), h('button', { class: 'btn', onclick: exportJson }, 'Export .json'), h('span', { class: 'grow' }), h('button', { class: 'btn', onclick: () => { m.close(); openWelcome(); } }, 'Start screen…')]
    });
    libModal = { m, refresh };
    async function saveCurrent() {
      const name = nameIn.value.trim() || doc.name || 'Untitled';
      const state = JSON.parse(JSON.stringify(doc)); state.name = name;
      try { await LIB.put({ id: uid(), name, builtin: false, state, thumb: GL_EXPORT.thumb(state), at: Date.now() }); toast(`Saved “${name}”.`); refresh(); }
      catch (e) { toast('Could not save: browser storage is full. Delete some presets.', 'warn'); }
    }
    async function exportJson() {
      let user = []; try { user = await LIB.all(); } catch { }
      const blob = new Blob([JSON.stringify({ app: 'gradient-lab', v: 4, appVersion: GL_VERSION, presets: user.map(p => ({ name: p.name, state: p.state })) }, null, 1)], { type: 'application/json' });
      GL_EXPORT.download(blob, 'gradient-lab-library.json'); toast(`Exported ${user.length} preset${user.length === 1 ? '' : 's'}.`);
    }
    async function refresh() {
      grid.innerHTML = '';
      let user = []; try { user = (await LIB.all()).sort((a, b) => (b.at || 0) - (a.at || 0)); } catch { toast('The library could not open browser storage.', 'warn'); }
      const bi = b => ({ id: `b:${b.name}:${doc.w}x${doc.h}`, name: b.name, builtin: true, b });
      // order: gradient styles, then your saved meshes, then the palette-based presets
      const items = [...BUILTINS.filter(b => b.style).map(bi), ...user, ...BUILTINS.filter(b => !b.style).map(bi)];
      items.forEach((it, i) => {
        if (!it.builtin && (i === 0 || items[i - 1].builtin)) grid.append(h('div', { class: 'glabel', style: 'grid-column:1/-1;margin-top:6px' }, 'Your meshes'));
        if (it.builtin && !it.b.style && !user.length && items[i - 1] && items[i - 1].b && items[i - 1].b.style && !pick) grid.append(h('div', { class: 'glabel', style: 'grid-column:1/-1;margin-top:6px' }, 'Your meshes'), h('div', { class: 'empty', style: 'grid-column:1/-1' }, 'Your saved meshes show up here. Name the current one above and press Save current.'));
        if (it.builtin && it.b.style && (i === 0 || !items[i - 1].builtin)) grid.append(h('div', { class: 'glabel', style: 'grid-column:1/-1;margin-top:6px' }, `Gradient styles · ${BUILTINS.filter(b => b.style).length}`));
        if (it.builtin && !it.b.style && (i === 0 || !items[i - 1].builtin || items[i - 1].b.style)) grid.append(h('div', { class: 'glabel', style: 'grid-column:1/-1;margin-top:6px' }, `Mesh presets · ${BUILTINS.filter(b => !b.style).length} made from the colour palettes`));
        if (it.builtin && !builtinThumbs[it.id]) builtinThumbs[it.id] = GL_EXPORT.thumb(builtinDoc(it.b));
        const thumb = it.builtin ? builtinThumbs[it.id] : it.thumb;
        const card = h('div', { class: 'lib-card', role: 'button', tabindex: 0, 'aria-label': 'Load ' + it.name, title: it.builtin ? `${it.b.pal} · ${SRC_NAMES[it.b.src]}` : it.name },
          thumb ? h('img', { src: thumb, alt: '' }) : h('div', { class: 'ph' }),
          h('div', { class: 'meta' }, h('b', {}, it.name), it.builtin ? h('span', { class: 'tag' }, 'built-in') : null),
          it.builtin ? h('div', { class: 'lib-sub' }, `${it.b.pal} · ${SRC_NAMES[it.b.src]}`) : null,
          it.builtin ? null : h('button', { class: 'x', 'aria-label': 'Delete ' + it.name, html: '×', onclick: async e => { e.stopPropagation(); await LIB.del(it.id); toast(`Deleted “${it.name}”.`); refresh(); } }));
        const load = () => {
          if (pick) { m.close(); pick(it.builtin ? { kind: 'builtin', b: it.b, name: it.name } : { kind: 'preset', state: it.state, name: it.name }); return; }
          loadDoc(it.builtin ? builtinDoc(it.b) : it.state); fitView(); m.close(); toast(`Loaded “${it.name}”. Undo brings back what you had.`);
        };
        card.addEventListener('click', load); card.addEventListener('keydown', e => { if (e.key === 'Enter') load(); });
        grid.append(card);
      });

    }
    refresh();
  }
  let libModal = null;
  $('#fileImport').addEventListener('change', async e => {
    const f = e.target.files[0]; e.target.value = ''; if (!f) return;
    try {
      const data = JSON.parse(await f.text());
      const list = Array.isArray(data) ? data : Array.isArray(data.presets) ? data.presets : [data];
      let n = 0;
      for (const p of list) {
        const st = normalize(p.state || p); const name = (p.name || st.name || 'Imported').slice(0, 80); st.name = name;
        await LIB.put({ id: uid(), name, builtin: false, state: st, thumb: GL_EXPORT.thumb(st), at: Date.now() }); n++;
      }
      toast(`Imported ${n} preset${n === 1 ? '' : 's'}.`);
      if (libModal) libModal.refresh();
    } catch (err) { console.error(err); toast('That file is not a Gradient Lab library or preset.', 'warn'); }
  });

  /* ── Keyboard ── */
  window.addEventListener('keydown', e => {
    const tgt = e.target, tag = tgt.tagName;
    const typing = (tag === 'INPUT' && !['range', 'checkbox', 'color', 'button'].includes(tgt.type)) || tag === 'TEXTAREA' || tag === 'SELECT' || tgt.isContentEditable;
    const mod = e.metaKey || e.ctrlKey, k = e.key;
    if (welcomeOpen) { if (k === 'Escape' && !modals.length) closeWelcome(); return; }
    if (k === 'Escape') {
      if (ui.drawing) { cancelDraw(); return; }
      if (pop) { closePop(); return; }
      if (modals.length) { modals[modals.length - 1].close(); return; }
      if (makerOpen) { if (typing) tgt.blur(); else closeMaker(); return; }
      if (ui.focus) { setFocus(false); return; }
      if (typing) tgt.blur();
      return;
    }
    if (typing) return;
    if (mod && k.toLowerCase() === 'z') { e.preventDefault(); e.shiftKey ? redo() : undo(); return; }
    if (mod && k.toLowerCase() === 'y') { e.preventDefault(); redo(); return; }
    if (mod || e.altKey || modals.length || makerOpen) return;
    if (ui.drawing) {
      if (k === 'Enter') { e.preventDefault(); finishDraw(); }
      else if (k === 'Backspace' || k === 'Delete') { e.preventDefault(); const p = selPt(); if (p) { p.custom.verts.pop(); updateModebar(); changed(); } }
      return;
    }
    if (k === ' ') { e.preventDefault(); if (ui.mode === 'motion') setPlaying(!ui.playing); else shuffle(); }
    else if (k === 'r' || k === 'R') shuffle();
    else if (k === 'e' || k === 'E') GL_EXPORT.open();
    else if (k === 'p' || k === 'P') openPalettes();
    else if (k === '1') setMode('still'); else if (k === '2') setMode('motion'); else if (k === '3') setMode('vector');
    else if (k === 'Tab') { e.preventDefault(); setFocus(!ui.focus); }
    else if (k === 'Delete' || k === 'Backspace') { e.preventDefault(); const SL = selLayer(); if (SL) deleteLayer(SL); else deletePoint(); }
    else if (k === 'v' || k === 'V') setTool('move');
    else if (k === 'h' || k === 'H') setTool('hand');
    else if (k === 'g' || k === 'G') setTool('shape');
    else if (k === 't' || k === 'T') setTool('transform');
    else if (k === 'w' || k === 'W') setTool('pins');
    else if (k === 'z' || k === 'Z') setTool('zoom');
    else if (k === 'k' || k === 'K') keyAndStep();
  });

  /* ── Tooltip layer for "?" help icons ── */
  const tipLayer = h('div', { class: 'tip-layer', role: 'tooltip' }); tipLayer.hidden = true; document.body.append(tipLayer);
  let tipFor = null;
  function showTip(el) {
    tipFor = el; tipLayer.textContent = el.dataset.tip; tipLayer.hidden = false;
    const r = el.getBoundingClientRect(), w = tipLayer.offsetWidth, hh = tipLayer.offsetHeight;
    let top = r.bottom + 8; if (top + hh > innerHeight - 8) top = r.top - hh - 8;
    tipLayer.style.top = Math.max(8, top) + 'px'; tipLayer.style.left = clamp(r.left + r.width / 2 - w / 2, 8, innerWidth - w - 8) + 'px';
  }
  const hideTip = () => { tipLayer.hidden = true; tipFor = null; };
  const qOf = e => (e.target && e.target.closest ? e.target.closest('.qtip') : null);
  document.addEventListener('mouseover', e => { const q = qOf(e); if (q) showTip(q); });
  document.addEventListener('mouseout', e => { const q = qOf(e); if (q && !q.contains(e.relatedTarget)) hideTip(); });
  document.addEventListener('focusin', e => { const q = qOf(e); if (q) showTip(q); });
  document.addEventListener('focusout', e => { if (qOf(e)) hideTip(); });
  // tap on touch screens; also keeps a click on the ? from toggling a collapsible section
  document.addEventListener('click', e => { const q = qOf(e); if (!q) return; e.preventDefault(); e.stopPropagation(); if (tipFor === q && !tipLayer.hidden) hideTip(); else showTip(q); }, true);
  document.addEventListener('scroll', hideTip, true);

  /* ── Refresh & boot ── */
  function refreshAll() {
    refreshLeft(); renderLayers(); buildTabs(); buildInspector(); updateUndo(); updateModebar(); updateTimeline(); layoutBoard(); svgPreviewSoon(true);
    if (makerOpen) renderMakerPage();
  }
  applyTheme();
  $('#app').dataset.ws = prefs.ws === 'immersive' ? 'immersive' : 'studio';
  applyLayout();
  setMode(ui.mode, true);
  stage.dataset.tool = ui.tool; renderToolbar();
  PROJ.all().then(list => {
    list.forEach(r => { if (prefs.openTabs.includes(r.id)) tabMeta.set(r.id, { name: r.name || 'Untitled', type: r.type, strip: projectStrip(r.state || {}) }); });
    prefs.openTabs = prefs.openTabs.filter(id => tabMeta.has(id) || id === prefs.currentProject); savePrefs(); renderTabs();
  }).catch(() => renderTabs());
  refreshAll();
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { placeThumb($('#modeSeg')); placeThumb($('#tabs')); });
  window.addEventListener('resize', () => { closePop(); placeThumb($('#modeSeg')); placeThumb($('#tabs')); });
  if (!prefs.currentProject) startProject('gradient');
  saveProject().then(() => setTimeout(openWelcome, 0)); // the main menu opens on every launch

  return {
    get doc() { return doc; }, ui, M, h, frameFor, normalize, openModal, toast, SIZES, LED_SIZES, BLENDS, SHAPES, localOutline,
    renderer: () => R, setPlaying, mmss
  };
})();
