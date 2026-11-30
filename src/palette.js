/* ── Gradient Lab · palettes: OKLCH keyframes joined by a Catmull-Rom spline ──
   Same model Grabient uses: a palette is 2–8 anchors {l, c, h} (hue unwrapped, so a
   ramp can travel more than 180°). Points sample the strip at a position 0–1.        */
const GL_PAL = (() => {
  const M = GL_MATH, { clamp } = M;
  function unwrap(a) {
    for (let i = 1; i < a.length; i++) {
      let d = a[i].h - a[i - 1].h;
      while (d > 180) { a[i].h -= 360; d -= 360; }
      while (d < -180) { a[i].h += 360; d += 360; }
    }
    return a;
  }
  // greys have no real hue: borrow the nearest coloured neighbour's so the ramp doesn't spin
  function fixGreys(a) {
    const coloured = a.map((x, i) => (x.c >= .025 ? i : -1)).filter(i => i >= 0);
    if (!coloured.length) return a;
    a.forEach((x, i) => { if (x.c < .025) { let best = coloured[0]; coloured.forEach(j => { if (Math.abs(j - i) < Math.abs(best - i)) best = j; }); x.h = a[best].h; } });
    return a;
  }
  function fromHexes(hexes) {
    const a = hexes.map(hx => { const o = M.hexToLch(hx); return { l: +o.L.toFixed(4), c: +o.C.toFixed(4), h: +o.H.toFixed(2) }; });
    return unwrap(fixGreys(a));
  }
  function norm(anchors) {
    const a = (Array.isArray(anchors) ? anchors : []).slice(0, 8).map(x => ({
      l: clamp(+x.l || 0, 0, 1), c: clamp(+x.c || 0, 0, .4), h: Number.isFinite(+x.h) ? +x.h : 0
    }));
    return a.length >= 2 ? unwrap(a) : null;
  }
  const cr = (p0, p1, p2, p3, f) => .5 * ((2 * p1) + (-p0 + p2) * f + (2 * p0 - 5 * p1 + 4 * p2 - p3) * f * f + (-p0 + 3 * p1 - 3 * p2 + p3) * f * f * f);
  function sample(anchors, t) {
    const n = anchors.length;
    if (n === 1) return { L: anchors[0].l, C: anchors[0].c, H: M.wrapHue(anchors[0].h) };
    t = clamp(t, 0, 1);
    const x = t * (n - 1), i = Math.min(n - 2, Math.floor(x)), f = x - i;
    const P = k => anchors[clamp(k, 0, n - 1)];
    const g = key => cr(P(i - 1)[key], P(i)[key], P(i + 1)[key], P(i + 2)[key], f);
    return { L: clamp(g('l'), 0, 1), C: clamp(g('c'), 0, .4), H: M.wrapHue(g('h')) };
  }
  // 0→1→0 triangle, so a looping position bounces along the strip without a jump
  const bounce = x => 1 - Math.abs(((x % 2) + 2) % 2 - 1);
  function css(anchors, angle = 90, steps = 14) {
    const stops = Array.from({ length: steps }, (_, i) => { const t = i / (steps - 1), s = sample(anchors, t); return `${M.cssLch(s.L, s.C, s.H)} ${(t * 100).toFixed(1)}%`; });
    return `linear-gradient(${angle}deg in oklch, ${stops.join(', ')})`;
  }
  const cssHexes = (hexes, angle = 90) => `linear-gradient(${angle}deg in oklch, ${hexes.join(', ')})`;
  function darkest(anchors) { return anchors.reduce((a, b) => (b.l < a.l ? b : a)); }
  return { fromHexes, norm, sample, bounce, css, cssHexes, darkest, unwrap };
})();
