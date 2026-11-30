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
    for (const c of kids.flat()) { if (c == null || c === false) continue; el.append(c.nodeType ? c : document.createTextNode(c)); }
    return el;
  }
  const uid = () => Math.random().toString(36).slice(2, 9);
  const store = {
    get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch { return false; } }
  };

  /* ── Constants ── */
  const BLENDS = ['Mesh', 'Add', 'Screen', 'Multiply', 'Overlay', 'Darken', 'Lighten', 'Soft light', 'Hard light', 'Difference', 'Exclusion'];
  const SHAPES = ['Ellipse', 'Box', 'Band', 'Polygon', 'Custom'];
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
      contrast: 1, vignette: 0, blendPow: 2,
      blur: { on: false, amount: .25 },
      glow: { on: false, intensity: .5, threshold: .62, knee: .25, radius: .3, tint: '#ffffff' },
      bands: { on: false, steps: 6 },
      grain: { on: false, preset: 'fine', amount: .07, size: 1.1, rough: .35, color: .12, resp: .6, bite: .55, seed: 7 },
      randomizeEffects: false,
      warp: { on: false, mode: 'grid', gridLines: 4, gridPoints: gridFor(4), pins: [], pinRadius: .18, pinStrength: 1 },
      adj: { h: 0, s: 1, l: 0 },
      harmony: { on: false, mode: 'analogous', base: .58, spread: .08, lock: true, mood: 'none' },
      colorMode: 'free',
      palette: { name: 'Dusk ember', source: 'Gradient Lab', angle: 135, anchors: DEFAULT_ANCHORS.map(a => Object.assign({}, a)), flow: 0, dark: true, offB: .22, interp: 'smooth' },
      motion: { loop: 60, fps: 30, drift: .08, pulse: .06, sway: 4, hueSwing: 0, hueCycle: false, grainMove: true, grainFps: 24, floor: .02 }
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
      custom: { closed: false, verts: [] }, mo: randMo(), pt: Math.random()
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
    o.contrast = num(d.contrast, .3, 2, 1); o.vignette = num(d.vignette, 0, 1, 0); o.blendPow = num(d.blendPow, .2, 8, 2);
    const b = d.blur || {}; o.blur = { on: bool(b.on, false), amount: num(b.amount, 0, 5, .25) };
    const g = d.glow || {}; o.glow = { on: bool(g.on, false), intensity: num(g.intensity, 0, 3, .5), threshold: num(g.threshold, 0, 1, .62), knee: num(g.knee, 0, .5, .25), radius: num(g.radius, 0, 1, .3), tint: M.validHex(g.tint, '#ffffff') };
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
    o.motion = { loop: Math.round(num(m.loop, 2, 600, 60)), fps: [24, 25, 30, 50, 60].includes(+m.fps) ? +m.fps : 30, drift: num(m.drift, 0, .5, .08), pulse: num(m.pulse, 0, .5, .06), sway: num(m.sway, 0, 90, 4), hueSwing: num(m.hueSwing, 0, 180, 0), hueCycle: bool(m.hueCycle, false), grainMove: bool(m.grainMove, true), grainFps: [6, 12, 24, 30, 60].includes(+m.grainFps) ? +m.grainFps : 24, floor: num(m.floor, 0, .15, .02) };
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
    q.shape = Math.round(num(p.shape, 0, 4, 0)); q.blend = Math.round(num(p.blend, 0, 10, 0));
    q.round = num(p.round, 0, 1, .35); q.sides = Math.round(num(p.sides, 3, 12, 5)); q.star = num(p.star, 0, .95, 0);
    q.slot = Math.round(num(p.slot, 0, 64, i));
    const cs = p.custom || p.customShape || {};
    const vv = (Array.isArray(cs.verts) ? cs.verts : Array.isArray(cs.vertices) ? cs.vertices : []).slice(0, 16)
      .filter(v => Array.isArray(v)).map(v => [num(v[0], -1.5, 1.5, 0), num(v[1], -1.5, 1.5, 0)]);
    q.custom = { closed: !!cs.closed && vv.length >= 3, verts: vv };
    const mo = p.mo || {};
    q.pt = num(p.pt, 0, 1, (i * .37) % 1);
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
  function layoutPoints(d, kind, r = Math.random, count) {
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
  function builtinDoc(b) {
    const d = defaultDoc();
    Object.assign(d, { name: b.name, seed: b.seed, w: doc.w, h: doc.h, motion: JSON.parse(JSON.stringify(doc.motion)), colorMode: 'palette' });
    d.harmony.on = false;
    const row = (GL_PALETTE_DATA[b.src] || []).find(r => r[0] === b.pal);
    if (row) Object.assign(d.palette, { name: row[0], source: SRC_NAMES[b.src], angle: row[1], anchors: GL_PAL.fromHexes(row[2].split(' ')), dark: true, flow: 0 });
    const r = M.mulberry32(b.seed);
    layoutPoints(d, b.layout, r);
    d.points.forEach(p => { p.id = 'b' + b.seed + '_' + p.slot; });
    applyPalette(d); d.bg = paletteBackdrop(d);
    d.blendPow = 2.2; d.contrast = 1.06; d.vignette = b.vig != null ? b.vig : .25;
    if (b.blur) d.blur = { on: true, amount: b.blur };
    if (b.grain) { d.grain = Object.assign({}, d.grain, GRAIN_PRESETS[b.grain], { on: true, preset: b.grain }); delete d.grain.name; }
    if (b.glow) d.glow = Object.assign({}, d.glow, { on: true, intensity: b.glow });
    if (b.bands) d.bands = { on: true, steps: b.bands };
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
  function frameFor(d, t = 0, opts = {}) {
    const mo = !!opts.motion, m = d.motion, phi = TAU * t / m.loop, aspect = d.w / d.h;
    const flow = mo && d.colorMode === 'palette' && d.palette.flow > 0 ? d.palette.flow : 0;
    const points = d.points.map(p => {
      let { x, y, sx, sy, rot, H, H2, L, C, L2, C2 } = p;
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
        const hs = m.hueSwing * Math.sin(phi + q.c) + (m.hueCycle ? 360 * t / m.loop : 0);
        H += hs; H2 += hs;
      }
      const drawing = ui.drawing && ui.drawing.id === p.id;
      const useCustom = p.shape === 4 && p.custom.verts.length >= 3 && (p.custom.closed || drawing);
      return {
        x, y, sx, sy, rot, falloff: p.falloff, opacity: p.opacity, on: p.on,
        shape: p.shape === 4 && !useCustom ? 0 : p.shape, blend: p.blend, round: p.round, sides: p.sides, star: p.star,
        fill: p.fill, gAngle: p.gAngle, gHard: p.gHard,
        labA: M.lchToLabMapped(L, C, M.wrapHue(H)), labB: M.lchToLabMapped(L2, C2, M.wrapHue(H2)),
        verts: useCustom ? p.custom.verts : null, inr: useCustom ? inradius(p.custom.verts) : .3
      };
    });
    return {
      points, bgLab: M.hexToLab(d.bg), transparent: opts.transparent != null ? opts.transparent : d.transparent,
      blendPow: d.blendPow, aspect, warp: d.warp, blur: d.blur,
      glow: Object.assign({}, d.glow, { tintRgb: M.hexToSrgb(d.glow.tint) || [1, 1, 1] }),
      adj: d.adj, contrast: d.contrast, bands: d.bands, vignette: d.vignette,
      floor: mo ? m.floor : 0, grain: d.grain, grainSeed: mo && m.grainMove ? Math.floor(t * m.grainFps) : 0
    };
  }

  /* ── State ── */
  const prefs = Object.assign({ theme: 'dark', accent: 0, accentHex: null, ws: 'studio', mode: 'still', tab: 'point', launched: false, vecStyle: 'editable', vecPreview: false }, store.get('gradientLab.ui.v2') || {});
  const ui = {
    mode: ['still', 'motion', 'vector'].includes(prefs.mode) ? prefs.mode : 'still', tab: prefs.tab, sel: null, zoom: 1, panX: 0, panY: 0,
    bw: 1, bh: 1, fit: 1, time: 0, playing: false, drawing: null, focus: false, vecStyle: prefs.vecStyle, vecPreview: prefs.vecPreview
  };
  let doc = normalize(store.get('gradientlab.session.v4') || roll(1024, null));
  if (!doc.points.length) doc = roll(1024, doc);
  ui.sel = doc.points[0] ? doc.points[0].id : null;
  const savePrefs = () => store.set('gradientLab.ui.v2', Object.assign(prefs, { mode: ui.mode, tab: ui.tab, vecStyle: ui.vecStyle, vecPreview: ui.vecPreview }));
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
    }, 250);
  }
  function undo() { if (!undoStack.length) return; redoStack.push(committed); committed = undoStack.pop(); doc = normalize(JSON.parse(committed)); afterLoad(); store.set('gradientlab.session.v4', doc); }
  function redo() { if (!redoStack.length) return; undoStack.push(committed); committed = redoStack.pop(); doc = normalize(JSON.parse(committed)); afterLoad(); store.set('gradientlab.session.v4', doc); }
  function updateUndo() { $('#btnUndo').disabled = !undoStack.length; $('#btnRedo').disabled = !redoStack.length; }
  function loadDoc(d, keepSel) {
    doc = normalize(d);
    if (!keepSel || !selPt()) ui.sel = doc.points[0] ? doc.points[0].id : null;
    ui.drawing = null; afterLoad(); commit();
  }
  function afterLoad() {
    if (!selPt()) ui.sel = doc.points[0] ? doc.points[0].id : null;
    ui.drawing = null; $('#modebar').hidden = true;
    clampTime(); refreshAll();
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
    try { R.render(frameFor(doc, ui.time, { motion: ui.mode === 'motion' }), w, hh); }
    catch (e) { console.error(e); }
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
        for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const a = P(i, j); s += `<circle class="ov-gpt" data-h="gpt" data-k="${j * N + i}" cx="${a[0]}" cy="${a[1]}" r="6"/>`; }
      } else {
        w.pins.forEach((p, k) => {
          const ox = p.ox * bw, oy = p.oy * bh, dx = (p.ox + p.dx) * bw, dy = (p.oy + p.dy) * bh;
          s += `<circle class="ov-dash" cx="${dx}" cy="${dy}" r="${p.radius * bh}"/><line class="ov-axis" x1="${ox}" y1="${oy}" x2="${dx}" y2="${dy}"/><circle cx="${ox}" cy="${oy}" r="2.5" fill="#fff"/>`;
          s += `<circle class="ov-pin" data-h="pin" data-k="${k}" cx="${dx}" cy="${dy}" r="7"/>`;
        });
      }
      overlay.innerHTML = s; return;
    }
    if (hideHandles) { overlay.innerHTML = ''; return; }
    const p = selPt();
    if (p && ui.drawing && ui.drawing.id === p.id) {
      const vs = p.custom.verts.map(v => fromLocal(p, v[0], v[1]));
      if (vs.length) s += `<path class="ov-outline" d="${pathOf(vs, false)}"/>`;
      vs.forEach((v, k) => { s += `<circle class="ov-vert" cx="${v[0]}" cy="${v[1]}" r="${k === 0 ? 7 : 5}"/>`; });
      const c = fromLocal(p, 0, 0); s += `<circle cx="${c[0]}" cy="${c[1]}" r="3" fill="#fff" opacity=".6"/>`;
      overlay.innerHTML = s; return;
    }
    if (p && p.on) {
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
      const grips = [['w', fromLocal(p, 1, 0)], ['h', fromLocal(p, 0, -1)], ['u', fromLocal(p, .7071, .7071)], ['f', fromLocal(p, -kf, 0)]];
      const top = fromLocal(p, 0, -1), c0 = fromLocal(p, 0, 0), len = Math.hypot(top[0] - c0[0], top[1] - c0[1]) || 1;
      const rp = [top[0] + (top[0] - c0[0]) / len * 26, top[1] + (top[1] - c0[1]) / len * 26];
      s += `<line class="ov-axis" x1="${cl(top[0], bw)}" y1="${cl(top[1], bh)}" x2="${cl(rp[0], bw)}" y2="${cl(rp[1], bh)}"/>`;
      grips.push(['r', rp]);
      for (const [g, q] of grips) {
        const x = cl(q[0], bw), y = cl(q[1], bh);
        const cls = g === 'r' ? 'ov-grip rot' : g === 'f' ? 'ov-grip fall' : 'ov-grip';
        s += `<g data-h="grip" data-g="${g}"><title>${{ w: 'Width', h: 'Height', u: 'Scale', r: 'Rotate', f: 'Falloff' }[g]}</title><circle class="${cls}" cx="${x}" cy="${y}" r="7"/>${g === 'f' ? '' : `<text class="ov-glabel" x="${x}" y="${y}">${g}</text>`}</g>`;
      }
    }
    doc.points.forEach((q, i) => {
      const x = cl(q.x * bw, bw), y = cl(q.y * bh, bh);
      s += `<g class="ov-pt${q.id === ui.sel ? ' sel' : ''}" data-h="pt" data-id="${q.id}" opacity="${q.on ? 1 : .45}"><circle cx="${x}" cy="${y}" r="11" fill="${ptHex(q)}"/><text x="${x}" y="${y}">${i + 1}</text></g>`;
    });
    overlay.innerHTML = s;
  }

  /* ── Canvas interaction ── */
  function boardXY(e) { const r = board.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; }
  function inBoard(X, Y) { return X >= 0 && Y >= 0 && X <= ui.bw && Y <= ui.bh; }
  let drag = null;
  stage.addEventListener('pointerdown', e => {
    if (e.button !== 0 && e.button !== 1) return;
    if (e.target.closest('.zoom-pill, .modebar')) return;
    const hEl = e.target.closest('[data-h]');
    const [X, Y] = boardXY(e);
    stage.setPointerCapture(e.pointerId);
    if (hEl && e.button === 0) {
      const type = hEl.dataset.h;
      if (type === 'pt') {
        const id = hEl.dataset.id; const changed = ui.sel !== id; ui.sel = id;
        const p = selPt(); drag = { type, ox: X - p.x * ui.bw, oy: Y - p.y * ui.bh };
        if (changed) { renderLayers(); buildInspector(); }
        drawOverlay();
      } else if (type === 'grip') {
        const p = selPt(); drag = { type, g: hEl.dataset.g, sx0: p.sx, sy0: p.sy, d0: Math.hypot(X - p.x * ui.bw, Y - p.y * ui.bh) || 1 };
      } else drag = { type, k: +hEl.dataset.k };
      e.preventDefault(); return;
    }
    drag = { type: 'pan', x0: e.clientX, y0: e.clientY, px: ui.panX, py: ui.panY, moved: false, X, Y };
  });
  stage.addEventListener('pointermove', e => {
    if (!drag) return;
    const [X, Y] = boardXY(e), p = selPt();
    switch (drag.type) {
      case 'pan': {
        const dx = e.clientX - drag.x0, dy = e.clientY - drag.y0;
        if (!drag.moved && Math.hypot(dx, dy) < 4) return;
        drag.moved = true; stage.classList.add('panning');
        ui.panX = drag.px + dx; ui.panY = drag.py + dy; layoutBoard(); return;
      }
      case 'pt': p.x = (X - drag.ox) / ui.bw; p.y = (Y - drag.oy) / ui.bh; break;
      case 'grip': {
        const c = [p.x * ui.bw, p.y * ui.bh], dx = X - c[0], dy = Y - c[1], co = Math.cos(p.rot), si = Math.sin(p.rot);
        const ax = co * dx + si * dy, ay = -si * dx + co * dy;
        if (drag.g === 'w') p.sx = Math.max(.005, ax / ui.bh);
        else if (drag.g === 'h') p.sy = Math.max(.005, -ay / ui.bh);
        else if (drag.g === 'u') { const k = Math.hypot(dx, dy) / drag.d0; p.sx = Math.max(.005, drag.sx0 * k); p.sy = Math.max(.005, drag.sy0 * k); }
        else if (drag.g === 'r') { p.rot = Math.atan2(dy, dx) + Math.PI / 2; if (e.shiftKey) p.rot = Math.round(p.rot / (Math.PI / 12)) * (Math.PI / 12); }
        else if (drag.g === 'f') { const r = clamp(-ax / (p.sx * ui.bh), .02, .98); p.falloff = clamp(Math.log(.5) / Math.log(1 - r), .2, 8); }
        break;
      }
      case 'vert': { const q = toLocal(p, X, Y); p.custom.verts[drag.k] = [clamp(q[0], -1.5, 1.5), clamp(q[1], -1.5, 1.5)]; break; }
      case 'gpt': { const N = doc.warp.gridLines, i = drag.k % N, j = Math.floor(drag.k / N), g = doc.warp.gridPoints[drag.k]; g.dx = clamp(X / ui.bw - i / (N - 1), -.5, .5); g.dy = clamp(Y / ui.bh - j / (N - 1), -.5, .5); break; }
      case 'pin': { const pn = doc.warp.pins[drag.k]; pn.dx = clamp(X / ui.bw - pn.ox, -1, 1); pn.dy = clamp(Y / ui.bh - pn.oy, -1, 1); break; }
    }
    drawOverlay(); requestRender(); syncInspector(); svgPreviewSoon();
  });
  function endDrag(e) {
    if (!drag) return;
    const d = drag; drag = null; stage.classList.remove('panning');
    if (d.type === 'pan') {
      if (d.moved) return;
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
    doc.points.push(p); ui.sel = p.id;
    applyColour(doc);
    changed(true); commit();
  }
  function duplicatePoint() {
    const s = selPt(); if (!s) return;
    if (doc.points.length >= 16) { toast('16 points is the limit.'); return; }
    const p = JSON.parse(JSON.stringify(s)); p.id = uid(); p.x += .04; p.y += .04; p.slot = doc.points.length; p.mo = randMo();
    doc.points.splice(doc.points.indexOf(s) + 1, 0, p); ui.sel = p.id; changed(true); commit();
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
    p.custom.closed = true; ui.drawing = null; updateModebar(); changed(true); commit();
  }
  function cancelDraw() {
    const p = doc.points.find(q => ui.drawing && q.id === ui.drawing.id);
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
    requestRender(); drawOverlay(); svgPreviewSoon();
    if (structural) { renderLayers(); buildInspector(); } else { renderLayers(); syncInspector(); }
  }
  function syncInspector() { live.forEach(f => f()); }
  let lastStructKey = '';
  function structKey() { const p = selPt(); return p ? [p.id, p.shape, p.fill, p.custom.closed].join() : ''; }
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
    rng.addEventListener('change', () => commit());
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
    return o.bare ? s : h('div', { class: 'field' }, h('label', {}, o.label), s);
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
  const sec = (title, ...kids) => h('div', { class: 'psec' }, title ? h('div', { class: 'sec-title' }, title) : null, ...kids);
  function fxSec(title, obj, body, onToggle) {
    const inp = h('input', { type: 'checkbox', 'aria-label': 'Turn ' + title + ' on or off' });
    inp.checked = obj.on;
    inp.addEventListener('change', () => { obj.on = inp.checked; if (onToggle) onToggle(inp.checked); changed(true); commit(); });
    return h('div', { class: 'psec' }, h('div', { class: 'fx-head' }, h('h4', {}, title), h('span', { class: 'switch' }, inp, h('span'))), obj.on ? h('div', { class: 'fx-body' }, ...body()) : null);
  }

  /* ── Inspector ── */
  const TABS = { still: ['point', 'colour', 'palette', 'effects'], motion: ['point', 'colour', 'palette', 'effects', 'motion'], vector: ['point', 'colour', 'palette', 'effects', 'vector'] };
  const TAB_NAMES = { point: 'Point', colour: 'Colour', palette: 'Palette', effects: 'Effects', motion: 'Motion', vector: 'Vector' };
  function buildTabs() {
    const tabs = $('#tabs'); tabs.innerHTML = ''; tabs.append(h('span', { class: 'thumb' }));
    if (!TABS[ui.mode].includes(ui.tab)) ui.tab = ui.mode === 'motion' ? 'motion' : ui.mode === 'vector' ? 'vector' : 'point';
    TABS[ui.mode].forEach(t => tabs.append(h('button', { role: 'tab', 'aria-selected': String(t === ui.tab), onclick: () => { ui.tab = t; savePrefs(); buildTabs(); buildInspector(); } }, TAB_NAMES[t])));
    requestAnimationFrame(() => placeThumb(tabs));
  }
  function buildInspector() {
    live = []; lastStructKey = structKey();
    const insp = $('#insp'), st = insp.scrollTop; insp.innerHTML = '';
    const fn = { point: inspPoint, colour: inspColour, palette: inspMaker, effects: inspEffects, motion: inspMotion, vector: inspVector }[ui.tab] || inspPoint;
    insp.append(...fn().filter(Boolean)); insp.scrollTop = st;
  }
  const noPoint = () => sec(null, h('div', { class: 'empty' }, 'No point selected. Click a numbered handle on the canvas, or double-click the canvas to add a point.'));
  const SHAPE_ICONS = [
    '<svg viewBox="0 0 24 24"><ellipse cx="12" cy="12" rx="8" ry="6"/></svg>',
    '<svg viewBox="0 0 24 24"><rect x="4" y="6" width="16" height="12" rx="3"/></svg>',
    '<svg viewBox="0 0 24 24"><path d="M3 9h18M3 15h18"/></svg>',
    '<svg viewBox="0 0 24 24"><path d="M12 3l2.6 5.6 6 .7-4.5 4.1 1.2 6L12 16.4 6.7 19.4l1.2-6L3.4 9.3l6-.7z"/></svg>',
    '<svg viewBox="0 0 24 24"><path d="M5 18 4 8l7-4 9 5-3 9z"/><circle cx="5" cy="18" r="1.4"/><circle cx="4" cy="8" r="1.4"/><circle cx="11" cy="4" r="1.4"/><circle cx="20" cy="9" r="1.4"/><circle cx="17" cy="18" r="1.4"/></svg>'
  ];
  function inspPoint() {
    const p = selPt(); if (!p) return [noPoint()];
    const pick = h('div', { class: 'shape-pick', role: 'group', 'aria-label': 'Shape' });
    SHAPES.forEach((n, i) => pick.append(h('button', { title: n, 'aria-label': n, 'aria-pressed': String(p.shape === i), html: SHAPE_ICONS[i], onclick: () => {
      if (i === 4 && !p.custom.verts.length) { startDraw(); return; }
      p.shape = i; changed(true); commit();
    } })));
    const extra = [];
    if (p.shape === 1) extra.push(slider({ label: 'Corner', min: 0, max: 1, get: () => p.round, set: v => p.round = v }));
    if (p.shape === 3) extra.push(slider({ label: 'Sides', min: 3, max: 12, step: 1, get: () => p.sides, set: v => p.sides = v }), slider({ label: 'Star', min: 0, max: .95, get: () => p.star, set: v => p.star = v }));
    if (p.shape === 4) extra.push(h('div', { class: 'row' }, h('button', { class: 'btn sm', onclick: startDraw }, 'Draw shape'), h('button', { class: 'btn sm', onclick: () => { p.custom = { closed: false, verts: [] }; changed(true); commit(); } }, 'Reset shape')),
      h('div', { class: 'hint' }, p.custom.closed ? 'Drag a vertex to move it. Double-click an edge to add a vertex.' : 'Click on the canvas to drop up to 16 vertices. Enter closes the shape, Esc cancels, Backspace removes the last one.'));
    return [
      sec('Shape', pick, ...extra, select({ label: 'Blend', options: BLENDS.map((b, i) => [i, b]), get: () => p.blend, set: v => p.blend = +v, struct: false })),
      sec('Transform',
        slider({ label: 'X', min: -.25, max: 1.25, step: .001, fmt: v => Math.round(v * 100) + '%', get: () => p.x, set: v => p.x = v }),
        slider({ label: 'Y', min: -.25, max: 1.25, step: .001, fmt: v => Math.round(v * 100) + '%', get: () => p.y, set: v => p.y = v }),
        slider({ label: 'Width', min: .01, max: 2, step: .005, get: () => p.sx, set: v => p.sx = v }),
        slider({ label: 'Height', min: .01, max: 2, step: .005, get: () => p.sy, set: v => p.sy = v }),
        slider({ label: 'Rotation', min: -180, max: 180, step: 1, fmt: v => Math.round(v) + '°', get: () => ((p.rot * 180 / Math.PI + 540) % 360) - 180, set: v => p.rot = v * Math.PI / 180 }),
        slider({ label: 'Falloff', min: .2, max: 8, step: .05, get: () => p.falloff, set: v => p.falloff = v }),
        slider({ label: 'Opacity', min: 0, max: 1, fmt: v => Math.round(v * 100) + '%', get: () => p.opacity, set: v => p.opacity = v }))
    ];
  }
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
    palette: 'Points take their colours from a smooth palette strip. Browse 576 presets or import from Grabient.'
  };
  function inspColour() {
    const p = selPt(), out = [];
    out.push(sec('Colour source',
      seg({ label: 'Colour source', options: [['free', 'Free'], ['wheel', 'Wheel'], ['palette', 'Palette']], get: () => doc.colorMode, set: setColorMode }),
      h('div', { class: 'hint' }, SOURCE_HINT[doc.colorMode])));
    if (doc.colorMode === 'wheel') out.push(...wheelSecs());
    if (doc.colorMode === 'palette') out.push(...paletteSecs());
    out.push(p ? pointColourSec(p) : noPoint());
    out.push(sec('Mix',
      slider({ label: 'Blend', min: .2, max: 6, step: .05, get: () => doc.blendPow, set: v => doc.blendPow = v }),
      slider({ label: 'Contrast', min: .5, max: 1.6, get: () => doc.contrast, set: v => doc.contrast = v })));
    out.push(sec('Global colour',
      slider({ label: 'Hue shift', min: -180, max: 180, step: 1, fmt: v => Math.round(v) + '°', get: () => doc.adj.h, set: v => doc.adj.h = v }),
      slider({ label: 'Saturation', min: 0, max: 2, fmt: v => Math.round(v * 100) + '%', get: () => doc.adj.s, set: v => doc.adj.s = v }),
      slider({ label: 'Lightness', min: -.5, max: .5, step: .005, fmt: v => (v >= 0 ? '+' : '') + v.toFixed(2), get: () => doc.adj.l, set: v => doc.adj.l = v }),
      h('button', { class: 'btn sm', onclick: () => { doc.adj = { h: 0, s: 1, l: 0 }; changed(true); commit(); } }, 'Reset global colour')));
    return out;
  }
  function pointColourSec(p) {
    const body = [seg({ label: 'Fill', options: [[0, 'Solid'], [1, 'Linear'], [2, 'Radial']], get: () => p.fill, set: v => p.fill = +v })];
    if (doc.colorMode === 'palette') {
      body.push(slider({ label: 'Place on palette', min: 0, max: 1, step: .005, fmt: v => Math.round(v * 100) + '%', get: () => p.pt, set: v => { p.pt = v; applyPalette(doc); }, track: () => GL_PAL.css(doc.palette.anchors, 90, 14, doc.palette.interp === 'linear') }));
      if (p.fill) body.push(slider({ label: 'Colour B offset (all points)', min: -1, max: 1, step: .01, fmt: v => (v >= 0 ? '+' : '') + Math.round(v * 100) + '%', get: () => doc.palette.offB, set: v => { doc.palette.offB = v; applyPalette(doc); } }));
    } else {
      body.push(colorCtl({ label: p.fill ? 'Colour A' : 'Colour', get: () => ({ L: p.L, C: p.C, H: p.H }), set: c => setPointColor(p, c, 'A') }));
      if (p.fill) body.push(colorCtl({ label: 'Colour B', get: () => ({ L: p.L2, C: p.C2, H: p.H2 }), set: c => setPointColor(p, c, 'B') }));
    }
    if (p.fill === 1) body.push(slider({ label: 'Fill angle', min: -180, max: 180, step: 1, fmt: v => Math.round(v) + '°', get: () => ((p.gAngle * 180 / Math.PI + 540) % 360) - 180, set: v => p.gAngle = v * Math.PI / 180 }));
    if (p.fill) body.push(slider({ label: 'Fill blend', min: .02, max: 2, step: .01, get: () => p.gHard, set: v => p.gHard = v }));
    return sec(`Point ${doc.points.indexOf(p) + 1} colour`, ...body);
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
      onclick: () => { hm.mode = k; if (k !== 'custom') { const s = selPt() || doc.points[0]; if (s && hm.mode !== 'custom') deriveBase(doc, s); applyHarmony(doc); if (hm.mood !== 'none') applyMood(doc, hm.mood); } changed(true); commit(); }
    }, h('span', { class: 'mini' }, rulePreview(k).map(c => h('i', { style: `background:${c}` }))), h('span', { class: 'rule-name' }, v.name))));
    const moods = h('div', { class: 'moods', role: 'group', 'aria-label': 'Mood' });
    Object.entries(MOODS).forEach(([k, v]) => moods.append(h('button', { class: 'mood-chip', 'aria-pressed': String(hm.mood === k), onclick: () => { applyMood(doc, k); changed(true); commit(); } }, h('i', { style: `background:${moodSwatch(k)}` }), v[0])));
    const swatches = h('div', { class: 'swrow' });
    doc.points.forEach((q, i) => swatches.append(h('button', { class: 'swatch-b' + (q.id === ui.sel ? ' sel' : ''), title: 'Point ' + (i + 1), 'aria-label': 'Select point ' + (i + 1), style: `background:${ptHex(q)}`, onclick: () => { ui.sel = q.id; renderLayers(); buildInspector(); drawOverlay(); } })));
    const wheelSec = sec('Wheel', wheel(), swatches);
    if (hm.mode !== 'custom') {
      wheelSec.append(
        slider({ label: 'Base hue', min: 0, max: 360, step: 1, fmt: v => Math.round(v) + '°', get: () => hm.base * 360, set: v => { hm.base = v / 360; applyHarmony(doc); }, track: () => `linear-gradient(90deg, ${Array.from({ length: 13 }, (_, i) => `oklch(.72 .14 ${i * 30})`).join(',')})` }));
      if (!['mono', 'shades'].includes(hm.mode)) wheelSec.append(slider({ label: 'Spread', min: 0, max: .5, step: .005, fmt: v => Math.round(v * 360) + '°', get: () => hm.spread, set: v => { hm.spread = v; applyHarmony(doc); } }));
      wheelSec.append(h('div', { class: 'row' },
        h('button', { class: 'btn sm', onclick: () => { doc.points.forEach((q, i) => q.slot = i); applyHarmony(doc); changed(true); commit(); } }, 'Spread points evenly'),
        h('button', { class: 'btn sm', onclick: () => { hm.base = (hm.base + 30 / 360) % 1; applyHarmony(doc); changed(true); commit(); } }, 'Rotate 30°')),
        h('div', { class: 'hint' }, 'Drag any colour on the wheel and the others follow the rule. Distance from the centre sets how vivid it is.'));
    } else wheelSec.append(h('div', { class: 'hint' }, 'Custom: drag each colour on the wheel on its own.'));
    return [sec('Colour rule', rules), sec('Mood', moods), wheelSec];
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
    svg.addEventListener('pointerdown', e => { const c = e.target.closest('circle[data-i]'); if (!c) return; dragI = +c.dataset.i; ui.sel = doc.points[dragI].id; svg.setPointerCapture(e.pointerId); renderLayers(); drawOverlay(); draw(); });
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

  /* ── Palette mode ── */
  function paletteSecs() {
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
      const q = doc.points[+mk.dataset.i]; ui.sel = q.id; pms.setPointerCapture(e.pointerId);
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
    return [
      sec('Palette',
        h('div', { class: 'pal-head' }, h('div', { class: 'pal-title' }, h('b', {}, P.name || 'Untitled palette'), h('span', { class: 'hint' }, P.source)), h('button', { class: 'btn sm primary', onclick: () => openPalettes() }, 'Browse…')),
        strip, h('div', { class: 'hint' }, 'Click a keyframe above the strip to edit it. Drag the numbered markers below it to move points along the palette. Arrange points is in the left panel.'),
        kfCtl, tools,
        toggle({ label: 'Dark stage: deep backdrop and softer highlights, for LED walls', get: () => P.dark, set: v => { P.dark = v; applyPalette(doc); doc.bg = paletteBackdrop(doc); refreshLeft(); } }))
    ];
  }
  // Arrange points (left panel). In Palette mode the layout is rebuilt around the palette;
  // in Free / Wheel mode the points keep their colours and shapes and only move.
  function arrangePoints(kind) {
    if (doc.colorMode === 'palette') {
      layoutPoints(doc, kind); applyPalette(doc); doc.bg = paletteBackdrop(doc);
    } else {
      const old = doc.points.slice();
      if (!old.length) { toast('Add a point first.'); return; }
      layoutPoints(doc, kind, Math.random, old.length);
      const keep = ['id', 'on', 'L', 'C', 'H', 'L2', 'C2', 'H2', 'fill', 'gAngle', 'gHard', 'opacity', 'shape', 'blend', 'round', 'sides', 'star', 'custom', 'slot'];
      doc.points.forEach((p, i) => keep.forEach(k => { p[k] = old[i][k]; }));
    }
    if (!selPt()) ui.sel = doc.points[0] ? doc.points[0].id : null;
    refreshLeft(); changed(true); commit();
    toast({ flow: 'Points lined up along the palette angle.', scatter: 'Points scattered.', bloom: 'Points grown from the centre.' }[kind]);
  }

  /* ── Palette maker (Palette tab) ──
     Edits doc.palette.anchors directly, like Grabient's editor: three curves (lightness,
     chroma, hue) over the keyframes, plus range controls, locks and Random. */
  let mySession = [];
  const getMine = () => { const v = store.get('gradientlab.mypalettes.v1'); return Array.isArray(v) ? v : mySession; };
  const setMine = list => { mySession = list; store.set('gradientlab.mypalettes.v1', list); };
  const LOCKS = { l: false, c: false, h: false };
  let makerSteps = 9;
  const isLin = () => doc.palette.interp === 'linear';
  function copyText(text, msg) {
    try {
      navigator.clipboard.writeText(text).then(() => toast(msg), () => toast('Could not copy: the browser blocked the clipboard.', 'warn'));
    } catch { toast('Could not copy: the browser blocked the clipboard.', 'warn'); }
  }
  // first edit here switches the colour source to Palette, so the mesh follows the maker
  function makerEdit() {
    if (doc.colorMode !== 'palette') { doc.colorMode = 'palette'; doc.harmony.on = false; refreshLeft(); toast('Colour source switched to Palette, so the mesh uses this palette.'); }
    if (doc.palette.source !== 'Palette maker') doc.palette.source = 'Palette maker';
    applyPalette(doc);
  }
  // keep each keyframe's offset from the straight start→end line when the range changes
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
      onclick: () => { LOCKS[key] = !LOCKS[key]; buildInspector(); } });
  }
  function curve(key, lo, hi, fmtAx) {
    const NS = 'http://www.w3.org/2000/svg', W = 280, H = 112, pad = 10, P = doc.palette;
    const svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`); svg.setAttribute('class', 'mk-curve');
    svg.setAttribute('role', 'img'); svg.setAttribute('aria-label', { l: 'Lightness', c: 'Chroma', h: 'Hue' }[key] + ' curve: drag the dots up or down');
    let range = [lo, hi], dragging = -1;
    const hueRange = () => { const hs = P.anchors.map(a => a.h); return [Math.floor((Math.min(...hs) - 25) / 10) * 10, Math.ceil((Math.max(...hs) + 25) / 10) * 10]; };
    const X = i => pad + (W - 2 * pad) * (P.anchors.length > 1 ? i / (P.anchors.length - 1) : .5);
    const Y = v => H - pad - (H - 2 * pad) * (clamp(v, range[0], range[1]) - range[0]) / (range[1] - range[0]);
    const draw = () => {
      if (key === 'h' && dragging < 0) range = hueRange();
      const line = Array.from({ length: 57 }, (_, k) => { const t = k / 56; return (k ? 'L' : 'M') + (pad + (W - 2 * pad) * t).toFixed(1) + ' ' + Y(GL_PAL.channel(P.anchors, key, t, isLin())).toFixed(1); }).join('');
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
    const up = () => { if (dragging < 0) return; dragging = -1; GL_PAL.unwrap(P.anchors); commit(); buildInspector(); };
    svg.addEventListener('pointerup', up); svg.addEventListener('pointercancel', up);
    return svg;
  }
  function inspMaker() {
    const P = doc.palette;
    if (ui.kf == null || ui.kf >= P.anchors.length) ui.kf = 0;
    const name = h('input', { class: 'txt', value: P.name, 'aria-label': 'Palette name', spellcheck: 'false' });
    name.onchange = () => { P.name = name.value.trim().slice(0, 80) || 'Untitled palette'; commit(); };
    const prev = h('div', { class: 'mk-prev' }), sw = h('div', { class: 'mk-swatches' }), stepsGrid = h('div', { class: 'mk-steps' });
    const drawTop = () => {
      prev.style.background = GL_PAL.css(P.anchors, 90, 28, isLin());
      sw.innerHTML = '';
      P.anchors.forEach((a, i) => sw.append(h('button', { class: 'mk-sw' + (i === ui.kf ? ' sel' : ''), style: `background:${M.lchToHex(a.l, a.c, M.wrapHue(a.h))}`, 'aria-label': `Keyframe ${i + 1}`, title: `Keyframe ${i + 1}`, onclick: () => { ui.kf = i; buildInspector(); } })));
      stepsGrid.innerHTML = '';
      GL_PAL.steps(P.anchors, makerSteps, isLin()).forEach(hx => stepsGrid.append(h('button', { class: 'mk-step', style: `background:${hx};color:${M.hexToLch(hx).L > .64 ? '#16161c' : '#ffffff'}`, title: `Copy ${hx}`, onclick: () => copyText(hx, `Copied ${hx}`) }, hx.slice(1))));
    };
    drawTop(); live.push(drawTop);
    const n = P.anchors.length;
    const setCount = k => { P.anchors = GL_PAL.resample(P.anchors, k, isLin()); ui.kf = Math.min(ui.kf, k - 1); makerEdit(); changed(true); commit(); };
    const count = h('div', { class: 'mk-count' },
      h('button', { class: 'btn sm ghost icon-btn', 'aria-label': 'Fewer keyframes', disabled: n <= 2 ? true : null, onclick: () => setCount(n - 1) }, '−'),
      h('span', { class: 'mono', title: 'Keyframes' }, String(n)),
      h('button', { class: 'btn sm ghost icon-btn', 'aria-label': 'More keyframes', disabled: n >= 8 ? true : null, onclick: () => setCount(n + 1) }, '+'));
    const stepsSeg = pickSeg([[5, '5'], [7, '7'], [9, '9'], [13, '13']], makerSteps, v => { makerSteps = +v; drawTop(); });
    const A = () => P.anchors, last = () => P.anchors[P.anchors.length - 1];
    const hexList = () => GL_PAL.steps(P.anchors, makerSteps, isLin());
    const cssText = () => { const ang = P.angle == null ? 90 : P.angle; return `background: linear-gradient(${ang}deg, ${hexList().join(', ')});\nbackground: ${GL_PAL.css(P.anchors, ang, makerSteps, isLin())};`; };
    return [
      sec('Palette maker',
        h('div', { class: 'hint' }, 'Build a palette by shaping three curves. The mesh follows as you go, and Save keeps it in your Palettes under Mine.'),
        name, prev, h('div', { class: 'mk-row' }, sw, count),
        h('div', { class: 'mk-row' }, h('span', { class: 'glabel' }, 'Steps'), stepsSeg), stepsGrid),
      sec('Lightness',
        h('div', { class: 'mk-pair' },
          slider({ label: 'Start', min: 0, max: 1, step: .001, fmt: v => v.toFixed(3), get: () => A()[0].l, set: v => { reline('l', v, last().l, 0, 1); makerEdit(); } }),
          slider({ label: 'End', min: 0, max: 1, step: .001, fmt: v => v.toFixed(3), get: () => last().l, set: v => { reline('l', A()[0].l, v, 0, 1); makerEdit(); } }),
          lockBtn('l', 'lightness')),
        curve('l', 0, 1, v => v.toFixed(0))),
      sec('Chroma',
        h('div', { class: 'mk-pair' },
          slider({ label: 'Chroma', min: 0, max: .33, step: .001, fmt: v => v.toFixed(3), get: avgC, set: v => { const k = avgC(); A().forEach(a => { a.c = clamp(k > .002 ? a.c * v / k : v, 0, .37); }); makerEdit(); } }),
          lockBtn('c', 'chroma')),
        curve('c', 0, .33, v => v.toFixed(2))),
      sec('Hue',
        h('div', { class: 'mk-pair' },
          slider({ label: 'Hue', min: 0, max: 360, step: 1, fmt: v => Math.round(v) + '°', get: () => M.wrapHue(A()[0].h), set: v => { const d = v - M.wrapHue(A()[0].h); A().forEach(a => { a.h += d; }); makerEdit(); }, track: () => `linear-gradient(90deg, ${Array.from({ length: 13 }, (_, i) => `oklch(.72 .14 ${i * 30})`).join(',')})` }),
          lockBtn('h', 'hue')),
        slider({ label: 'Travel', min: -360, max: 360, step: 1, fmt: v => (v > 0 ? '+' : '') + Math.round(v) + '°', get: () => last().h - A()[0].h, set: v => { const h0 = A()[0].h; reline('h', h0, h0 + v, -1e4, 1e4); makerEdit(); } }),
        curve('h', 0, 360, v => Math.round(M.wrapHue(v)) + '°')),
      sec('Make',
        h('div', { class: 'row' },
          h('button', { class: 'btn sm', onclick: () => { randomPalette(); makerEdit(); changed(true); commit(); } }, 'Random'),
          h('button', { class: 'btn sm', title: 'Flip the palette end to end', onclick: () => { P.anchors.reverse(); makerEdit(); changed(true); commit(); } }, 'Reverse')),
        seg({ label: 'Curve shape', options: [['smooth', 'Smooth'], ['linear', 'Linear']], get: () => P.interp, set: v => { P.interp = v; makerEdit(); } }),
        h('button', { class: 'btn primary', onclick: () => {
          const nm = (P.name || 'Untitled palette').trim(), mine = getMine();
          setMine([{ name: nm, anchors: P.anchors.map(a => ({ l: +a.l.toFixed(4), c: +a.c.toFixed(4), h: +a.h.toFixed(2) })), angle: P.angle == null ? 90 : P.angle, interp: P.interp, at: Date.now() }, ...mine.filter(m => m.name !== nm)].slice(0, 300));
          toast(`Saved “${nm}” to My palettes.`);
        } }, 'Save to My palettes'),
        h('div', { class: 'row' },
          h('button', { class: 'btn sm', onclick: () => copyText(cssText(), 'Copied the CSS gradient.') }, 'Copy CSS'),
          h('button', { class: 'btn sm', onclick: () => copyText(hexList().join(', '), `Copied ${makerSteps} hex colours.`) }, 'Copy hex')),
        h('div', { class: 'hint' }, 'Locks keep a channel as it is when you press Random. Keyframes are the dots on the curves; the − and + buttons change how many there are.'))
    ];
  }

  function inspEffects() {
    const g = doc.grain, gl = doc.glow, w = doc.warp;
    const out = [
      fxSec('Blur', doc.blur, () => [slider({ label: 'Amount', min: 0, max: 5, step: .01, get: () => doc.blur.amount, set: v => doc.blur.amount = v }),
        h('div', { class: 'hint' }, 'Up to 1 softens the edges. 2 to 5 melts everything into a haze, good for calm LED backgrounds.')]),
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
      fxSec('Bands', doc.bands, () => [slider({ label: 'Steps', min: 2, max: 24, step: 1, get: () => doc.bands.steps, set: v => doc.bands.steps = v })]),
      sec(null, h('div', { class: 'fx-head' }, h('h4', {}, 'Vignette')),
        slider({ label: 'Amount', min: 0, max: 1, fmt: v => (v ? Math.round(v * 100) + '%' : 'Off'), get: () => doc.vignette, set: v => doc.vignette = v })),
      fxSec('Warp', w, () => [
        seg({ label: 'Warp mode', options: [['grid', 'Grid'], ['pins', 'Pins']], get: () => w.mode, set: v => w.mode = v }),
        ...(w.mode === 'grid' ? [
          slider({ label: 'Grid lines', min: 2, max: 8, step: 1, get: () => w.gridLines, set: v => { if (v !== w.gridLines) { w.gridLines = v; w.gridPoints = gridFor(v); } }, struct: false }),
          h('div', { class: 'hint' }, 'Drag the lattice points on the canvas to bend the gradient.'),
          h('button', { class: 'btn sm', onclick: () => { w.gridPoints = gridFor(w.gridLines); changed(); commit(); } }, 'Reset grid')
        ] : [
          slider({ label: 'Pin radius', min: .03, max: .6, step: .005, get: () => w.pinRadius, set: v => { w.pinRadius = v; w.pins.forEach(p => p.radius = v); } }),
          slider({ label: 'Strength', min: 0, max: 2, get: () => w.pinStrength, set: v => { w.pinStrength = v; w.pins.forEach(p => p.strength = v); } }),
          h('div', { class: 'hint' }, 'Click the canvas to drop a pin, then drag it.'),
          h('button', { class: 'btn sm', onclick: () => { w.pins = []; changed(); commit(); } }, 'Clear pins')
        ]),
        h('div', { class: 'hint' }, 'While warp is on, point handles are hidden and double-click does not add points.')])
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
      sec('Loop',
        slider({ label: 'Loop length', min: 5, max: 300, step: 1, fmt: mmss, get: () => m.loop, set: v => { m.loop = v; clampTime(); updateTimeline(); } }),
        select({ label: 'Frame rate', options: [24, 25, 30, 50, 60].map(f => [f, f + ' fps']), get: () => m.fps, set: v => { m.fps = +v; updateTimeline(); }, struct: false }),
        h('div', { class: 'hint' }, 'Every movement completes a whole number of cycles per loop, so the last frame flows straight back into the first.')),
      sec('Movement',
        slider({ label: 'Drift', min: 0, max: .3, step: .002, get: () => m.drift, set: v => m.drift = v }),
        slider({ label: 'Pulse', min: 0, max: .3, step: .002, fmt: v => '±' + Math.round(v * 100) + '%', get: () => m.pulse, set: v => m.pulse = v }),
        slider({ label: 'Sway', min: 0, max: 45, step: .5, fmt: v => '±' + v.toFixed(1) + '°', get: () => m.sway, set: v => m.sway = v }),
        slider({ label: 'Hue swing', min: 0, max: 90, step: 1, fmt: v => '±' + Math.round(v) + '°', get: () => m.hueSwing, set: v => m.hueSwing = v }),
        toggle({ label: 'Full hue cycle (one turn per loop)', get: () => m.hueCycle, set: v => m.hueCycle = v }),
        doc.colorMode === 'palette'
          ? select({ label: 'Colour flow along the palette', options: [[0, 'Off'], [1, '1 pass per loop'], [2, '2 passes per loop'], [3, '3 passes per loop'], [4, '4 passes per loop']], get: () => doc.palette.flow, set: v => doc.palette.flow = +v, struct: false })
          : h('div', { class: 'hint' }, 'Colour flow (points travelling through a palette) is available when Colour source is set to Palette.')),
      p ? sec('Selected point',
        slider({ label: 'Drift amount', min: 0, max: 3, step: .01, fmt: v => Math.round(v * 100) + '%', get: () => p.mo.amt, set: v => p.mo.amt = v }),
        h('button', { class: 'btn sm', onclick: () => { const a = p.mo.amt; p.mo = randMo(); p.mo.amt = a; changed(); commit(); } }, 'New motion path')) : null,
      sec('Film & LED',
        toggle({ label: 'Moving grain', get: () => m.grainMove, set: v => m.grainMove = v }),
        m.grainMove ? select({ label: 'Grain rate', options: [6, 12, 24, 30, 60].map(f => [f, f + ' per second']), get: () => m.grainFps, set: v => m.grainFps = +v, struct: false }) : null,
        slider({ label: 'Black floor', min: 0, max: .08, step: .001, fmt: v => (v * 100).toFixed(1) + '%', get: () => m.floor, set: v => m.floor = v }),
        h('div', { class: 'hint' }, 'Black floor lifts the deepest shadows a little so dark gradients don’t break into blocks on LED panels. Moving grain needs more bitrate; turn it off for smaller files.')),
      sec('LED canvas', sizeGrid)
    ];
  }
  function inspVector() {
    const opts = [['editable', 'Editable layers', 'One named layer per colour point, with gradient fills you can edit. Close to the canvas, not identical.'],
      ['exact', 'Exact + editable', 'A full-resolution image at the bottom (with effects baked in), and the editable layers above it, hidden.'],
      ['outlines', 'Outlines only', 'Just the shape paths, for cutting or reuse.']];
    const cards = h('div', { class: 'cards' });
    opts.forEach(([k, t, d]) => cards.append(h('button', { class: 'card-opt', 'aria-pressed': String(ui.vecStyle === k), onclick: () => { ui.vecStyle = k; savePrefs(); buildInspector(); } }, h('i', { class: 'dot' }), h('div', {}, h('b', {}, t), h('span', {}, d)))));
    return [
      sec('Illustrator export', cards,
        toggle({ label: 'Preview the SVG on the canvas', get: () => ui.vecPreview, set: v => { ui.vecPreview = v; savePrefs(); svgPreviewSoon(true); }, struct: false }),
        h('button', { class: 'btn primary', onclick: () => GL_EXPORT.open() }, 'Export SVG…')),
      sec('What carries over',
        h('div', { class: 'note' }, 'Shapes, colours, two-colour fills, falloff, opacity and blend modes become editable SVG. Grain, glow, blur, warp, bands and global colour have no vector version: they are baked into the image layer in “Exact + editable”, and left out of the other styles.'),
        h('div', { class: 'hint' }, 'In Illustrator use File › Open on the .svg, then File › Save As to keep it as an .ai file.'))
    ];
  }

  /* ── Layers ── */
  let dragLayer = null;
  function renderLayers() {
    const ol = $('#layerList'); ol.innerHTML = '';
    if (!doc.points.length) ol.append(h('li', { class: 'empty' }, 'No points yet. Double-click the canvas or press + to add one.'));
    doc.points.forEach((p, i) => {
      const a = M.cssLch(p.L, p.C, p.H), b = M.cssLch(p.L2, p.C2, p.H2);
      const sw = p.fill === 1 ? `linear-gradient(135deg in oklch, ${a}, ${b})` : p.fill === 2 ? `radial-gradient(circle in oklch, ${a}, ${b})` : a;
      const eye = h('button', { class: 'leye', 'aria-label': p.on ? 'Hide point' : 'Show point', title: p.on ? 'Hide' : 'Show', html: p.on ? '<svg class="i" viewBox="0 0 24 24"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>' : '<svg class="i" viewBox="0 0 24 24"><path d="M3 3l18 18"/><path d="M10.6 5.1A10 10 0 0 1 12 5c6.4 0 10 7 10 7a17 17 0 0 1-3.2 4"/><path d="M6.6 6.6C3.7 8.4 2 12 2 12s3.6 7 10 7a9.6 9.6 0 0 0 5.4-1.6"/></svg>' });
      eye.addEventListener('click', e => { e.stopPropagation(); p.on = !p.on; changed(); commit(); });
      const more = h('button', { class: 'leye lmore', 'aria-label': `More actions for point ${i + 1}`, 'aria-haspopup': 'menu', title: 'More', html: '<svg class="i" viewBox="0 0 24 24"><circle cx="5" cy="12" r="1.4" fill="currentColor"/><circle cx="12" cy="12" r="1.4" fill="currentColor"/><circle cx="19" cy="12" r="1.4" fill="currentColor"/></svg>' });
      more.addEventListener('click', e => { e.stopPropagation(); openLayerMenu(more, p); });
      const li = h('li', { class: 'layer' + (p.id === ui.sel ? ' sel' : '') + (p.on ? '' : ' off'), draggable: 'true' },
        h('span', { class: 'lnum mono' }, i + 1), h('span', { class: 'lsw', style: `background:${sw}` }),
        h('span', { class: 'lname' }, SHAPES[p.shape], p.blend ? h('small', {}, BLENDS[p.blend]) : null), eye, more);
      li.addEventListener('click', () => { ui.sel = p.id; renderLayers(); buildInspector(); drawOverlay(); });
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
      h('span', { class: 'lnum mono', 'aria-hidden': 'true' }, ''),
      h('span', { class: 'lsw swatch' + (doc.transparent ? ' checker' : ''), style: doc.transparent ? '' : `background:${doc.bg}`, title: 'Backdrop colour' }, pick),
      h('span', { class: 'lname' }, 'Canvas'), cvEye);
    ol.append(cv);
    const hb = $('#harmBadge');
    hb.hidden = doc.colorMode === 'free';
    hb.textContent = doc.colorMode === 'wheel' ? HARM[doc.harmony.mode].name : 'Palette';
  }

  /* ── Left panel: seed, canvas ── */
  function refreshLeft() {
    // the backdrop colour lives on the Canvas layer row
    const cs = document.querySelector('.canvas-layer .lsw');
    if (cs) { if (!doc.transparent) cs.style.background = doc.bg; const ci = cs.querySelector('input'); if (ci) ci.value = doc.bg; }
    const lbl = `${doc.w} × ${doc.h}`; $('#btnCanvas .lbl-size').textContent = lbl;
    const s = SIZES.find(z => z[1] === doc.w && z[2] === doc.h) || LED_SIZES.find(z => z[1] === doc.w && z[2] === doc.h);
    $('#stageChip').textContent = s ? `${s[0]} · ${doc.w}×${doc.h}` : `${doc.w}×${doc.h}`;
    if (document.activeElement !== $('#docName')) $('#docName').value = doc.name;
  }
  document.querySelectorAll('#arrangeRow [data-arrange]').forEach(b => b.addEventListener('click', () => arrangePoints(b.dataset.arrange)));
  function shuffle() { loadDoc(roll(1 + Math.floor(Math.random() * 99998), doc)); }
  $('#btnShuffle').onclick = shuffle;
  $('#docName').onchange = e => { doc.name = e.target.value.trim().slice(0, 80) || 'Untitled'; commit(); };
  $('#btnAddPt').onclick = () => addPoint();
  // ⋯ menu on each layer row
  function openLayerMenu(_, p) {
    ui.sel = p.id; renderLayers(); buildInspector(); drawOverlay();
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
  $('#btnExport').onclick = () => GL_EXPORT.open();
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
    document.querySelectorAll('#modeSeg button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.mode === m)));
    placeThumb($('#modeSeg'));
    buildTabs(); buildInspector(); updateTimeline(); svgPreviewSoon(true);
    requestAnimationFrame(layoutBoard);
  }
  document.querySelectorAll('#modeSeg button').forEach(b => b.addEventListener('click', () => setMode(b.dataset.mode)));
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
  function applyTheme() {
    document.documentElement.dataset.theme = prefs.theme;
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
  }
  let lastT = 0;
  function setPlaying(on) {
    if (on === ui.playing) return;
    ui.playing = on;
    const b = $('#btnPlay'); b.setAttribute('aria-label', on ? 'Pause' : 'Play');
    b.querySelector('.ic-play').classList.toggle('ic-out', on); b.querySelector('.ic-pause').classList.toggle('ic-out', !on);
    drawOverlay();
    if (on) { lastT = performance.now(); requestAnimationFrame(tick); }
  }
  function tick(now) {
    if (!ui.playing) return;
    ui.time = (ui.time + (now - lastT) / 1000) % doc.motion.loop; lastT = now;
    renderNow(); updateTimeline(); requestAnimationFrame(tick);
  }
  $('#btnPlay').onclick = () => setPlaying(!ui.playing);
  $('#scrub').addEventListener('input', e => { ui.time = (+e.target.value / 1000) * doc.motion.loop; if (ui.time >= doc.motion.loop) ui.time = 0; updateTimeline(); requestRender(); });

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
      h('div', { class: 'psec' }, h('div', { class: 'sec-title' }, 'Canvas size'), sel,
        h('div', { class: 'wh' }, W, h('span', { class: 'hint' }, '×'), H, h('span', { class: 'hint' }, 'px')),
        h('div', { class: 'hint' }, 'Exports can go larger than the canvas; the canvas only sets the shape.')),
      h('div', { class: 'psec' }, h('div', { class: 'sec-title' }, 'Seed'),
        h('div', { class: 'row' }, seed, h('button', { class: 'btn sm', style: 'flex:none', onclick: applySeed }, 'Apply')),
        h('button', { class: 'btn sm', title: 'Shuffle (R)', onclick: () => { shuffle(); openProjectPop(anchor); } }, 'Shuffle', h('kbd', { class: 'proj-kbd' }, 'R')),
        h('div', { class: 'hint' }, 'Shuffle picks a new seed. It changes points and colours, never your effects.')),
      h('div', { class: 'psec' }, h('div', { class: 'sec-title' }, 'Palette'), ...palBody,
        h('div', { class: 'row' },
          h('button', { class: 'btn sm', onclick: () => { closePop(); openPalettes(); } }, 'Browse palettes'),
          h('button', { class: 'btn sm', onclick: () => { closePop(); ui.tab = 'palette'; savePrefs(); buildTabs(); buildInspector(); } }, 'Edit palette')))
    ], 'pop-project');
  }
  const openCanvasPop = openProjectPop;
  function openSettings(anchor) {
    const themeSeg = h('div', { class: 'seg full' }, h('span', { class: 'thumb' }));
    [['dark', 'Dark'], ['light', 'Light']].forEach(([k, l]) => themeSeg.append(h('button', { 'aria-pressed': String(prefs.theme === k), onclick: () => { prefs.theme = k; savePrefs(); applyTheme(); openSettings(anchor); } }, l)));
    const sw = h('div', { class: 'swatches' });
    ACCENTS.forEach(([n, css], i) => sw.append(h('button', { title: n, 'aria-label': n + ' accent', 'aria-pressed': String(!prefs.accentHex && prefs.accent === i), style: `background:${css}`, onclick: () => { prefs.accent = i; prefs.accentHex = null; savePrefs(); applyTheme(); openSettings(anchor); } })));
    const custom = h('input', { type: 'color', value: prefs.accentHex || '#93a4ec', 'aria-label': 'Custom accent' });
    custom.oninput = () => { prefs.accentHex = custom.value; savePrefs(); applyTheme(); };
    sw.append(h('span', { class: 'swatch', style: `width:26px;height:26px;border-radius:50%;background:${prefs.accentHex || 'conic-gradient(in oklch longer hue, red, red)'}` }, custom));
    const wsSeg = h('div', { class: 'seg full' }, h('span', { class: 'thumb' }));
    [['studio', 'Studio'], ['immersive', 'Immersive'], ['focus', 'Focus']].forEach(([k, l]) => wsSeg.append(h('button', { 'aria-pressed': String((ui.focus ? 'focus' : prefs.ws) === k), onclick: () => { closePop(); setWorkspace(k); } }, l)));
    openPop(anchor, [
      h('div', { class: 'psec' }, h('div', { class: 'sec-title' }, 'Theme'), themeSeg),
      h('div', { class: 'psec' }, h('div', { class: 'sec-title' }, 'Accent'), sw),
      h('div', { class: 'psec' }, h('div', { class: 'sec-title' }, 'Workspace'), wsSeg, h('div', { class: 'hint' }, 'Tab hides everything but the canvas. Press Tab or Esc to bring it back.')),
      h('div', { class: 'psec about' },
        h('div', { class: 'about-row' }, h('b', {}, 'Gradient Lab'), h('span', { class: 'ver mono' }, 'v' + GL_VERSION)),
        h('div', { class: 'hint' }, `Built ${GL_BUILT}.`, ' ', h('a', { href: 'https://github.com/mbeckerone-create/gradientlab/blob/main/CHANGELOG.md', target: '_blank', rel: 'noopener' }, 'What’s new')))
    ]);
    requestAnimationFrame(() => { placeThumb(themeSeg); placeThumb(wsSeg); });
  }
  const modals = [];
  function openModal({ title, body, foot, narrow, onClose }) {
    const close = () => { scrim.remove(); const i = modals.indexOf(api); if (i >= 0) modals.splice(i, 1); if (onClose) onClose(); };
    const api = { close };
    const scrim = h('div', { class: 'scrim' }, h('div', { class: 'modal' + (narrow ? ' narrow' : ''), role: 'dialog', 'aria-modal': 'true', 'aria-label': title },
      h('div', { class: 'mhead' }, h('h2', {}, title), h('button', { class: 'btn ghost icon-btn', 'aria-label': 'Close', onclick: close, html: '<svg class="i" viewBox="0 0 24 24"><path d="M6 6l12 12M18 6 6 18"/></svg>' })),
      h('div', { class: 'mbody' }, ...[].concat(body)), foot ? h('div', { class: 'mfoot' }, ...[].concat(foot)) : null));
    scrim.addEventListener('pointerdown', e => { if (e.target === scrim) close(); });
    document.body.append(scrim); modals.push(api);
    const f = scrim.querySelector('.mbody input, .mfoot .primary'); if (f) setTimeout(() => f.focus(), 30);
    return api;
  }

  /* ── Start screen ── */
  function openStart() {
    let pick = [doc.w, doc.h];
    const W = h('input', { class: 'txt mono', type: 'number', min: 64, max: 12000, value: doc.w, 'aria-label': 'Custom width' });
    const H = h('input', { class: 'txt mono', type: 'number', min: 64, max: 12000, value: doc.h, 'aria-label': 'Custom height' });
    const cards = [];
    const card = ([n, w, hh]) => {
      const s = 44 / Math.max(w, hh);
      const b = h('button', { class: 'size-card', 'aria-pressed': String(pick[0] === w && pick[1] === hh), onclick: () => { pick = [w, hh]; W.value = w; H.value = hh; cards.forEach(c => c.setAttribute('aria-pressed', String(c === b))); } },
        h('div', { class: 'shape' }, h('i', { style: `width:${w * s}px;height:${hh * s}px` })), h('b', {}, n), h('span', {}, `${w}×${hh}`));
      cards.push(b); return b;
    };
    const onCustom = () => { pick = [+W.value, +H.value]; cards.forEach(c => c.setAttribute('aria-pressed', 'false')); };
    W.oninput = onCustom; H.oninput = onCustom;
    const create = () => {
      const [w, hh] = pick;
      if (!(w >= 64 && w <= 12000 && hh >= 64 && hh <= 12000)) { toast('Width and height must be between 64 and 12000 px.'); return; }
      m.close(); prefs.launched = true; savePrefs();
      const base = Object.assign(JSON.parse(JSON.stringify(doc)), { w, h: hh, name: 'Untitled' });
      loadDoc(roll(1 + Math.floor(Math.random() * 99998), base)); fitView();
    };
    const m = openModal({
      title: 'Create a new gradient',
      body: [h('div', { class: 'glabel' }, 'Popular sizes'), h('div', { class: 'sizes' }, SIZES.map(card)),
        h('div', { class: 'glabel' }, 'LED wall'), h('div', { class: 'sizes' }, LED_SIZES.filter(l => !SIZES.some(s => s[1] === l[1] && s[2] === l[2])).map(card)),
        h('div', { class: 'glabel' }, 'Custom size'), h('div', { class: 'wh' }, W, h('span', { class: 'hint' }, '×'), H, h('span', { class: 'hint' }, 'px · 64 to 12000'))],
      foot: [h('button', { class: 'btn', onclick: () => { m.close(); prefs.launched = true; savePrefs(); openLibrary(); } }, 'Open Library'), h('span', { class: 'grow' }),
        h('button', { class: 'btn primary', onclick: create }, 'Create gradient')],
      onClose: () => { prefs.launched = true; savePrefs(); }
    });
  }

  /* ── Palette browser ── */
  let grabSession = []; // used when the browser blocks storage
  const grabStore = () => { const v = store.get('gradientlab.grabient.v1'); return Array.isArray(v) ? v : grabSession; };
  // Favourite palettes: a list of "Source|Name" keys, newest first
  let favSession = [];
  const favKey = it => `${it.source}|${it.name}`;
  const getFavs = () => { const v = store.get('gradientlab.favs.v1'); return Array.isArray(v) ? v : favSession; };
  const setFavs = list => { favSession = list; store.set('gradientlab.favs.v1', list); };
  const STAR = '<svg viewBox="0 0 24 24"><path d="M12 3.2l2.7 5.6 6.1.8-4.4 4.3 1 6.1L12 17.1 6.6 20l1-6.1-4.4-4.3 6.1-.8z"/></svg>';
  function openPalettes() {
    const D = GL_PALETTE_DATA;
    let src = ui.palSrc || 'webgradients', layout = ui.palLayout || 'flow', q = '';
    const row = (r, source) => ({ name: r[0], source, angle: r[1], hexes: r[2].split(' ') });
    const fromSource = s => s === 'mine'
      ? getMine().map(p => ({ name: p.name, source: 'Mine', angle: p.angle == null ? 90 : p.angle, anchors: p.anchors, interp: p.interp }))
      : s === 'grabient'
      ? [...grabStore().map(g => ({ name: g.name, source: 'Grabient', angle: g.angle, anchors: g.anchors })), ...D.grabient.map(r => row(r, 'Grabient'))]
      : D[s].map(r => row(r, s === 'webgradients' ? 'WebGradients' : 'uiGradients'));
    const items = () => {
      const favs = getFavs(), rank = new Map(favs.map((k, i) => [k, i]));
      if (src === 'favs') {
        const all = [...fromSource('mine'), ...fromSource('webgradients'), ...fromSource('uigradients'), ...fromSource('grabient')];
        const seen = new Set();
        return all.filter(it => { const k = favKey(it); if (!rank.has(k) || seen.has(k)) return false; seen.add(k); return true; }).sort((a, b) => rank.get(favKey(a)) - rank.get(favKey(b)));
      }
      // starred palettes move to the top of their own list, in the order you starred them
      const list = fromSource(src);
      return [...list.filter(it => rank.has(favKey(it))).sort((a, b) => rank.get(favKey(a)) - rank.get(favKey(b))), ...list.filter(it => !rank.has(favKey(it)))];
    };
    const toggleFav = it => {
      const k = favKey(it), favs = getFavs();
      setFavs(favs.includes(k) ? favs.filter(x => x !== k) : [k, ...favs]);
      favTab.textContent = `★ Favourites · ${getFavs().length}`;
    };
    const search = h('input', { class: 'txt', type: 'search', placeholder: 'Search by name, like sunset or ocean', 'aria-label': 'Search palettes' });
    const grid = h('div', { class: 'pal-grid' }), count = h('span', { class: 'hint' });
    const imp = h('input', { class: 'txt', placeholder: 'Paste a grabient.com palette or collection link', 'aria-label': 'Grabient link', spellcheck: 'false' });
    const impBtn = h('button', { class: 'btn primary', style: 'flex:none' }, 'Import');
    const impRow = h('div', { class: 'fx-body' }, h('div', { class: 'row' }, imp, impBtn), h('div', { class: 'hint' }, 'Works with a single palette (grabient.com/kUPDblqJnCLuTvfLljlA) or a whole collection (grabient.com/dusk-swatches). Imported palettes stay in this list.'));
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
      const anchors = it.anchors ? GL_PAL.norm(it.anchors) : GL_PAL.fromHexes(it.hexes);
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
      title: 'Palettes',
      body: [search,
        srcSeg,
        impRow,
        h('div', { class: 'pal-opts' }, h('span', { class: 'glabel' }, 'Arrange'), pickSeg([['flow', 'Flow'], ['scatter', 'Scatter'], ['bloom', 'Bloom'], ['keep', 'Keep my points']], layout, v => { layout = ui.palLayout = v; }),
          h('label', { class: 'check' }, h('span', { class: 'switch' }, dark, h('span')), 'Dark stage')),
        count, grid],
      foot: [h('span', { class: 'hint' }, 'WebGradients and uiGradients are MIT-licensed collections. Grabient palettes load from grabient.com.')]
    });
    render();
  }

  /* ── Library (IndexedDB) ── */
  const LIB = (() => {
    let dbp = null;
    const db = () => dbp || (dbp = new Promise((res, rej) => { const r = indexedDB.open('gradientlab', 1); r.onupgradeneeded = () => r.result.createObjectStore('presets', { keyPath: 'id' }); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); }));
    const tx = (mode, fn) => db().then(d => new Promise((res, rej) => { const t = d.transaction('presets', mode), s = t.objectStore('presets'), q = fn(s); t.oncomplete = () => res(q && q.result); t.onerror = () => rej(t.error); }));
    return { all: () => tx('readonly', s => s.getAll()), put: p => tx('readwrite', s => s.put(p)), del: id => tx('readwrite', s => s.delete(id)) };
  })();
  const builtinThumbs = {};
  async function openLibrary() {
    const grid = h('div', { class: 'lib-grid' });
    const nameIn = h('input', { class: 'txt', placeholder: 'Name this gradient', value: doc.name !== 'Untitled' ? doc.name : '', 'aria-label': 'Preset name' });
    const m = openModal({
      title: 'Library', body: [h('div', { class: 'row' }, nameIn, h('button', { class: 'btn primary', style: 'flex:none', onclick: saveCurrent }, 'Save current')), grid],
      foot: [h('button', { class: 'btn', onclick: () => $('#fileImport').click() }, 'Import .json'), h('button', { class: 'btn', onclick: exportJson }, 'Export .json'), h('span', { class: 'grow' }), h('button', { class: 'btn', onclick: () => { m.close(); openStart(); } }, 'New gradient…')]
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
      const items = [...user, ...BUILTINS.map(b => ({ id: `b:${b.name}:${doc.w}x${doc.h}`, name: b.name, builtin: true, b }))];
      items.forEach((it, i) => {
        if (it.builtin && (i === 0 || !items[i - 1].builtin)) grid.append(h('div', { class: 'glabel', style: 'grid-column:1/-1;margin-top:6px' }, `Built-in · ${BUILTINS.length} made from the colour palettes`));
        if (it.builtin && !builtinThumbs[it.id]) builtinThumbs[it.id] = GL_EXPORT.thumb(builtinDoc(it.b));
        const thumb = it.builtin ? builtinThumbs[it.id] : it.thumb;
        const card = h('div', { class: 'lib-card', role: 'button', tabindex: 0, 'aria-label': 'Load ' + it.name, title: it.builtin ? `${it.b.pal} · ${SRC_NAMES[it.b.src]}` : it.name },
          thumb ? h('img', { src: thumb, alt: '' }) : h('div', { class: 'ph' }),
          h('div', { class: 'meta' }, h('b', {}, it.name), it.builtin ? h('span', { class: 'tag' }, 'built-in') : null),
          it.builtin ? h('div', { class: 'lib-sub' }, `${it.b.pal} · ${SRC_NAMES[it.b.src]}`) : null,
          it.builtin ? null : h('button', { class: 'x', 'aria-label': 'Delete ' + it.name, html: '×', onclick: async e => { e.stopPropagation(); await LIB.del(it.id); toast(`Deleted “${it.name}”.`); refresh(); } }));
        const load = () => { loadDoc(it.builtin ? builtinDoc(it.b) : it.state); fitView(); m.close(); toast(`Loaded “${it.name}”. Undo brings back what you had.`); };
        card.addEventListener('click', load); card.addEventListener('keydown', e => { if (e.key === 'Enter') load(); });
        grid.append(card);
      });
      if (!user.length) grid.prepend(h('div', { class: 'empty', style: 'grid-column:1/-1' }, 'Your saved gradients show up here. Name the current one above and press Save current.'));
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
    if (k === 'Escape') {
      if (ui.drawing) { cancelDraw(); return; }
      if (pop) { closePop(); return; }
      if (modals.length) { modals[modals.length - 1].close(); return; }
      if (ui.focus) { setFocus(false); return; }
      if (typing) tgt.blur();
      return;
    }
    if (typing) return;
    if (mod && k.toLowerCase() === 'z') { e.preventDefault(); e.shiftKey ? redo() : undo(); return; }
    if (mod && k.toLowerCase() === 'y') { e.preventDefault(); redo(); return; }
    if (mod || e.altKey || modals.length) return;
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
    else if (k === 'Delete' || k === 'Backspace') { e.preventDefault(); deletePoint(); }
  });

  /* ── Refresh & boot ── */
  function refreshAll() {
    refreshLeft(); renderLayers(); buildTabs(); buildInspector(); updateUndo(); updateModebar(); updateTimeline(); layoutBoard(); svgPreviewSoon(true);
  }
  applyTheme();
  $('#app').dataset.ws = prefs.ws === 'immersive' ? 'immersive' : 'studio';
  setMode(ui.mode, true);
  refreshAll();
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { placeThumb($('#modeSeg')); placeThumb($('#tabs')); });
  window.addEventListener('resize', () => { closePop(); placeThumb($('#modeSeg')); placeThumb($('#tabs')); });
  setTimeout(() => { if (!prefs.launched) openStart(); }, 0);

  return {
    get doc() { return doc; }, ui, M, h, frameFor, normalize, openModal, toast, SIZES, LED_SIZES, BLENDS, SHAPES, localOutline,
    renderer: () => R, setPlaying, mmss
  };
})();
