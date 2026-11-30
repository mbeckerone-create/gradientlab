/* ── Gradient Lab · colour + math helpers ─────────────────────────────── */
const GL_MATH = (() => {
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const TAU = Math.PI * 2;

  function mulberry32(seed) {
    let a = seed >>> 0;
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  // sRGB <-> linear
  const toLin = c => (c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4));
  const toGam = c => (c <= 0.0031308 ? c * 12.92 : 1.055 * Math.pow(c, 1 / 2.4) - 0.055);

  function linToLab(r, g, b) {
    const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
    const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
    const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
    return [
      0.2104542553 * l + 0.7936177850 * m - 0.0040720468 * s,
      1.9779984951 * l - 2.4285922050 * m + 0.4505937099 * s,
      0.0259040371 * l + 0.7827717662 * m - 0.8086757660 * s
    ];
  }
  function labToLin(L, a, b) {
    const l_ = L + 0.3963377774 * a + 0.2158037573 * b;
    const m_ = L - 0.1055613458 * a - 0.0638541728 * b;
    const s_ = L - 0.0894841775 * a - 1.2914855480 * b;
    const l = l_ * l_ * l_, m = m_ * m_ * m_, s = s_ * s_ * s_;
    return [
      4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
      -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
      -0.0041960863 * l - 0.7034186147 * m + 1.7076147010 * s
    ];
  }
  const lchToLab = (L, C, H) => [L, C * Math.cos(H * Math.PI / 180), C * Math.sin(H * Math.PI / 180)];
  const inGamut = lin => lin.every(v => v >= -0.0005 && v <= 1.0005);

  // OKLCH -> gamut-mapped linear sRGB (reduces chroma until it fits)
  function lchToLinMapped(L, C, H) {
    L = clamp(L, 0, 1);
    let lin = labToLin(...lchToLab(L, C, H));
    if (inGamut(lin)) return lin.map(v => clamp(v, 0, 1));
    let lo = 0, hi = C;
    for (let i = 0; i < 14; i++) {
      const mid = (lo + hi) / 2;
      if (inGamut(labToLin(...lchToLab(L, mid, H)))) lo = mid; else hi = mid;
    }
    return labToLin(...lchToLab(L, lo, H)).map(v => clamp(v, 0, 1));
  }
  const lchToSrgb = (L, C, H) => lchToLinMapped(L, C, H).map(toGam);
  // gamut-mapped OKLab (what the shader mixes)
  const lchToLabMapped = (L, C, H) => linToLab(...lchToLinMapped(L, C, H));

  function srgbToHex(rgb) {
    return '#' + rgb.map(v => Math.round(clamp(v, 0, 1) * 255).toString(16).padStart(2, '0')).join('');
  }
  function hexToSrgb(hex) {
    let h = String(hex || '').trim().replace('#', '');
    if (h.length === 3) h = h.split('').map(c => c + c).join('');
    if (!/^[0-9a-f]{6}$/i.test(h)) return null;
    return [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16) / 255);
  }
  const validHex = (hex, fallback) => (hexToSrgb(hex) ? '#' + String(hex).replace('#', '').toLowerCase().padEnd(6, '0').slice(0, 6) : fallback);
  function hexToLch(hex) {
    const s = hexToSrgb(hex) || [0, 0, 0];
    const [L, a, b] = linToLab(...s.map(toLin));
    const C = Math.hypot(a, b);
    let H = Math.atan2(b, a) * 180 / Math.PI; if (H < 0) H += 360;
    return { L, C, H: C < 1e-4 ? 0 : H };
  }
  const lchToHex = (L, C, H) => srgbToHex(lchToSrgb(L, C, H));
  const hexToLab = hex => linToLab(...(hexToSrgb(hex) || [0, 0, 0]).map(toLin));
  const cssLch = (L, C, H) => `oklch(${(L * 100).toFixed(1)}% ${C.toFixed(3)} ${H.toFixed(1)})`;
  const wrapHue = h => ((h % 360) + 360) % 360;

  return { clamp, lerp, TAU, mulberry32, toLin, toGam, linToLab, labToLin, lchToSrgb, lchToLabMapped,
    lchToLinMapped, srgbToHex, hexToSrgb, validHex, hexToLch, lchToHex, hexToLab, cssLch, wrapHue };
})();
