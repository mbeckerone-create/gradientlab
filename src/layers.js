/* ── Gradient Lab · layers: text and texture layers drawn above the gradient ──────────────
   Each layer is drawn with Canvas2D at render size, then the renderer composites it in WebGL
   with a blend mode, opacity and an optional alpha key (see FS_LAYER in render.js).
   Imported fonts and textures live in their own IndexedDB ("gradientlab-assets"), so the
   Output window and the desktop app's NDI window can load them as well as the editor.      */
const GL_LAYERS = (() => {
  const M = GL_MATH, clamp = M.clamp;

  /* ── Asset store ── */
  let dbp = null;
  const db = () => dbp || (dbp = new Promise((res, rej) => {
    const r = indexedDB.open('gradientlab-assets', 1);
    r.onupgradeneeded = () => { if (!r.result.objectStoreNames.contains('assets')) r.result.createObjectStore('assets', { keyPath: 'id' }); };
    r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
  }));
  const tx = (mode, fn) => db().then(d => new Promise((res, rej) => { const t = d.transaction('assets', mode), q = fn(t.objectStore('assets')); t.oncomplete = () => res(q && q.result); t.onerror = () => rej(t.error); }));
  const assets = {
    all: () => tx('readonly', s => s.getAll()).catch(() => []),
    get: id => tx('readonly', s => s.get(id)).catch(() => null),
    put: a => tx('readwrite', s => s.put(a)),
    del: id => tx('readwrite', s => s.delete(id))
  };
  const listeners = [];
  const ready = () => listeners.forEach(f => { try { f(); } catch (e) { console.error(e); } });

  /* ── Fonts ── */
  // system fonts Macs have; Geist is loaded by the page; the Google ones load when first used
  const SYSTEM_FONTS = ['Geist', 'Geist Mono', 'Helvetica Neue', 'Arial', 'Avenir Next', 'Futura', 'Gill Sans', 'Optima', 'Impact', 'Georgia', 'Baskerville', 'Didot', 'Times New Roman', 'American Typewriter', 'Courier New', 'Menlo'];
  const GOOGLE_FONTS = {
    'Anton': 'Anton', 'Bebas Neue': 'Bebas+Neue', 'Archivo Black': 'Archivo+Black', 'Oswald': 'Oswald:wght@200..700',
    'Inter': 'Inter:ital,wght@0,100..900;1,100..900', 'Montserrat': 'Montserrat:ital,wght@0,100..900;1,100..900',
    'Space Grotesk': 'Space+Grotesk:wght@300..700', 'Syne': 'Syne:wght@400..800', 'Unbounded': 'Unbounded:wght@200..900',
    'Playfair Display': 'Playfair+Display:ital,wght@0,400..900;1,400..900', 'DM Serif Display': 'DM+Serif+Display:ital@0;1',
    'Instrument Serif': 'Instrument+Serif:ital@0;1'
  };
  const imported = new Map();   // family → asset id
  const googleAsked = new Set(), pendingFonts = new Set();
  const loadImportedFonts = assets.all().then(list => Promise.all(list.filter(a => a.kind === 'font').map(addFontFace))).then(ready).catch(() => { });
  function addFontFace(a) {
    try {
      const ff = new FontFace(a.name, a.data);
      return ff.load().then(f => { document.fonts.add(f); imported.set(a.name, a.id); }).catch(err => console.warn('Font failed', a.name, err));
    } catch (err) { console.warn(err); return Promise.resolve(); }
  }
  const fontSpec = (L, px) => `${L.italic ? 'italic ' : ''}${L.weight} ${Math.max(1, px).toFixed(1)}px "${L.font}", "Geist", system-ui, sans-serif`;
  // true when the font can be drawn now; otherwise starts loading it and re-renders when it lands
  function ensureFont(L) {
    // check and load the chosen family on its own: with fallbacks in the list, the browser would report Geist as "loaded"
    const spec = `${L.italic ? 'italic ' : ''}${L.weight} 40px "${L.font}"`;
    if (SYSTEM_FONTS.includes(L.font) && L.font !== 'Geist' && L.font !== 'Geist Mono') return true;
    if (GOOGLE_FONTS[L.font] && !googleAsked.has(L.font)) {
      googleAsked.add(L.font);
      const link = document.createElement('link'); link.rel = 'stylesheet';
      link.href = `https://fonts.googleapis.com/css2?family=${GOOGLE_FONTS[L.font]}&display=swap`;
      document.head.append(link);
    }
    let ok = false; try { ok = document.fonts.check(spec); } catch { ok = true; }
    if (!ok && !pendingFonts.has(spec)) {
      pendingFonts.add(spec);
      const tryLoad = (n) => document.fonts.load(spec, 'AaGg09').then(fs => { if (fs.length || n <= 0) { pendingFonts.delete(spec); bust(); ready(); } else setTimeout(() => tryLoad(n - 1), 400); }).catch(() => pendingFonts.delete(spec));
      tryLoad(8);
    }
    return ok;
  }
  async function importFont(file) {
    const data = await file.arrayBuffer();
    let name = file.name.replace(/\.(ttf|otf|woff2?|ttc)$/i, '').replace(/[-_]+/g, ' ').trim().slice(0, 48) || 'Imported font';
    let n = 2; const base = name; while (imported.has(name)) name = `${base} ${n++}`;
    const a = { id: 'f' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), kind: 'font', name, type: file.type || 'font/ttf', data, at: Date.now() };
    await addFontFace(a);
    if (!imported.has(name)) throw new Error('That file is not a font the browser can read.');
    await assets.put(a); bust(); ready();
    return name;
  }
  async function removeFont(name) { const id = imported.get(name); if (!id) return; await assets.del(id); imported.delete(name); }
  const fontLists = () => ({ imported: [...imported.keys()].sort(), system: SYSTEM_FONTS, google: Object.keys(GOOGLE_FONTS) });

  /* ── Textures ── */
  const texCache = new Map();   // src → canvas | ImageBitmap | 'loading'
  const BUILTIN_TEX = [['paper', 'Paper'], ['linen', 'Linen'], ['concrete', 'Concrete'], ['speckle', 'Speckle']];
  // seamless value noise: a random lattice that wraps, smoothly interpolated
  function noiseTile(S, cells, rnd) {
    const g = new Float32Array(cells * cells); for (let i = 0; i < g.length; i++) g[i] = rnd();
    const out = new Float32Array(S * S), f = t => t * t * (3 - 2 * t);
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      const gx = x / S * cells, gy = y / S * cells, x0 = Math.floor(gx), y0 = Math.floor(gy), tx = f(gx - x0), ty = f(gy - y0);
      const a = g[(y0 % cells) * cells + x0 % cells], b = g[(y0 % cells) * cells + (x0 + 1) % cells], c = g[((y0 + 1) % cells) * cells + x0 % cells], d = g[((y0 + 1) % cells) * cells + (x0 + 1) % cells];
      out[y * S + x] = a + (b - a) * tx + (c - a) * ty + (a - b - c + d) * tx * ty;
    }
    return out;
  }
  function makeBuiltin(kind) {
    const S = 512, c = document.createElement('canvas'); c.width = c.height = S;
    const ctx = c.getContext('2d'), img = ctx.createImageData(S, S), rnd = M.mulberry32({ paper: 11, linen: 23, concrete: 37, speckle: 41 }[kind] || 5);
    const v = new Float32Array(S * S);
    const oct = (list) => list.forEach(([cells, w]) => { const n = noiseTile(S, cells, rnd); for (let i = 0; i < v.length; i++) v[i] += (n[i] - .5) * w; });
    if (kind === 'paper') {
      oct([[4, .18], [16, .16], [64, .14], [128, .12], [256, .10]]);
      for (let i = 0; i < v.length; i++) v[i] += (rnd() - .5) * .10;
    } else if (kind === 'linen') {
      const P = 4, rows = new Float32Array(S / P), cols = new Float32Array(S / P);
      for (let i = 0; i < S / P; i++) { rows[i] = (rnd() - .5) * .35; cols[i] = (rnd() - .5) * .35; }
      oct([[8, .10], [128, .06]]);
      for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
        const over = ((x / P | 0) + (y / P | 0)) & 1, u = (x % P + .5) / P, w = (y % P + .5) / P;
        const prof = over ? Math.sin(Math.PI * w) : Math.sin(Math.PI * u);
        v[y * S + x] += (over ? rows[y / P | 0] : cols[x / P | 0]) + (prof - .64) * .5 + (rnd() - .5) * .06;
      }
    } else if (kind === 'concrete') {
      oct([[3, .30], [8, .22], [24, .12], [96, .08], [256, .08]]);
      for (let k = 0; k < 900; k++) {   // pits
        const px = rnd() * S, py = rnd() * S, r = .6 + rnd() * 2.2, d = .25 + rnd() * .4;
        for (let yy = -3; yy <= 3; yy++) for (let xx = -3; xx <= 3; xx++) { if (xx * xx + yy * yy > r * r) continue; const X = ((px + xx) % S + S) % S | 0, Y = ((py + yy) % S + S) % S | 0; v[Y * S + X] -= d; }
      }
    } else {   // speckle: sparse dust and flecks on a quiet ground
      oct([[6, .06], [64, .05]]);
      for (let k = 0; k < 2600; k++) { const i = (rnd() * S | 0) + (rnd() * S | 0) * S; v[i] += (rnd() < .5 ? -1 : 1) * (.3 + rnd() * .4); }
    }
    for (let i = 0; i < S * S; i++) { const g = clamp(128 + v[i] * 255, 0, 255); img.data[i * 4] = img.data[i * 4 + 1] = img.data[i * 4 + 2] = g; img.data[i * 4 + 3] = 255; }
    ctx.putImageData(img, 0, 0);
    return c;
  }
  function textureSource(src) {
    if (texCache.has(src)) { const t = texCache.get(src); return t === 'loading' || t === 'missing' ? null : t; }
    if (BUILTIN_TEX.some(b => b[0] === src)) { const c = makeBuiltin(src); texCache.set(src, c); return c; }
    if (src.startsWith('asset:')) {
      texCache.set(src, 'loading');
      assets.get(src.slice(6)).then(a => a && a.data ? createImageBitmap(a.data) : null).then(bmp => { texCache.set(src, bmp || 'missing'); bust(); ready(); }).catch(() => texCache.set(src, 'missing'));
    }
    return null;
  }
  async function importTexture(file) {
    if (!/^image\//.test(file.type || '')) throw new Error('That file is not an image.');
    const bmp = await createImageBitmap(file);
    // keep big photos manageable: textures tile, so 2048 px is plenty
    let blob = file;
    if (Math.max(bmp.width, bmp.height) > 2048) {
      const k = 2048 / Math.max(bmp.width, bmp.height), c = document.createElement('canvas');
      c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k); c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
      blob = await new Promise(r => c.toBlob(r, 'image/jpeg', .9));
    }
    const a = { id: 't' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), kind: 'texture', name: file.name.replace(/\.[^.]+$/, '').slice(0, 48) || 'Texture', type: blob.type, data: blob, at: Date.now() };
    await assets.put(a);
    texCache.delete('asset:' + a.id);
    return a;
  }
  const textureAssets = () => assets.all().then(l => l.filter(a => a.kind === 'texture').map(a => ({ id: a.id, name: a.name })));

  /* ── Layer model ── */
  const BLEND_MODES = [['normal', 'Normal'], ['multiply', 'Multiply'], ['screen', 'Screen'], ['overlay', 'Overlay'], ['soft', 'Soft light'], ['hard', 'Hard light'], ['darken', 'Darken'], ['lighten', 'Lighten'], ['dodge', 'Colour dodge'], ['burn', 'Colour burn'], ['add', 'Add'], ['difference', 'Difference'], ['exclusion', 'Exclusion']];
  const KEYS = [['none', 'Off'], ['stencil', 'Show below inside this layer'], ['knockout', 'Cut this layer out of below']];
  const num = (v, a, b, d) => { v = +v; return Number.isFinite(v) ? clamp(v, a, b) : d; };
  const hex = (v, d) => M.validHex(v, d);
  const uid = () => 'L' + Math.random().toString(36).slice(2, 9);
  function defaults(type, preset) {
    const base = { id: uid(), type, name: '', on: true, opacity: 1, blend: 'normal', key: 'none' };
    if (type === 'texture') return Object.assign(base, { name: 'Paper texture', src: 'paper', scale: 1, rot: 0, contrast: 1, invert: false, opacity: .55, blend: 'soft' });
    const t = Object.assign(base, {
      name: 'Text', text: 'GRADIENT', font: 'Geist', weight: 700, italic: false, caps: false, size: .16, track: 0, lead: 1, align: 'center',
      color: '#ffffff', outline: 0, stroke: '#ffffff', x: .5, y: .5, rot: 0,
      grid: { on: false, fill: true, rows: 5, cols: 3, gapX: .35, gapY: .05, offset: .5, pattern: 'check', style: 'outline', color2: '#ffffff', fade: 0, scroll: 0, alt: true, wordStep: 0 }
    });
    if (preset === 'grid') Object.assign(t, { name: 'Word grid', text: 'GRADIENT\nLAB', size: .11, track: .02, grid: Object.assign(t.grid, { on: true, scroll: 1 }) });
    return t;
  }
  function normalize(L) {
    if (!L || typeof L !== 'object') return null;
    const type = L.type === 'texture' ? 'texture' : 'text', D = defaults(type);
    const o = {
      id: typeof L.id === 'string' ? L.id.slice(0, 20) : D.id, type, name: String(L.name || D.name).slice(0, 60), on: L.on !== false,
      opacity: num(L.opacity, 0, 1, D.opacity), blend: BLEND_MODES.some(b => b[0] === L.blend) ? L.blend : D.blend, key: KEYS.some(k => k[0] === L.key) ? L.key : 'none'
    };
    if (type === 'texture') return Object.assign(o, { src: typeof L.src === 'string' && (BUILTIN_TEX.some(b => b[0] === L.src) || L.src.startsWith('asset:')) ? L.src : 'paper', scale: num(L.scale, .1, 8, 1), rot: num(L.rot, -Math.PI, Math.PI, 0), contrast: num(L.contrast, 0, 3, 1), invert: !!L.invert });
    const g = L.grid || {}, G = D.grid;
    return Object.assign(o, {
      text: String(L.text == null ? D.text : L.text).slice(0, 400), font: String(L.font || D.font).slice(0, 60), weight: [100, 200, 300, 400, 500, 600, 700, 800, 900].includes(+L.weight) ? +L.weight : 700,
      italic: !!L.italic, caps: !!L.caps, size: num(L.size, .01, 1.2, D.size), track: num(L.track, -.2, 1, 0), lead: num(L.lead, .5, 3, 1), align: ['left', 'center', 'right'].includes(L.align) ? L.align : 'center',
      color: hex(L.color, D.color), outline: num(L.outline, 0, .2, 0), stroke: hex(L.stroke, D.stroke), x: num(L.x, -1, 2, .5), y: num(L.y, -1, 2, .5), rot: num(L.rot, -Math.PI, Math.PI, 0),
      grid: {
        on: !!g.on, fill: g.fill !== false, rows: Math.round(num(g.rows, 1, 40, G.rows)), cols: Math.round(num(g.cols, 1, 40, G.cols)), gapX: num(g.gapX, -.5, 3, G.gapX), gapY: num(g.gapY, -.5, 3, G.gapY),
        offset: num(g.offset, -2, 2, G.offset), pattern: ['none', 'check', 'rows', 'cols'].includes(g.pattern) ? g.pattern : G.pattern, style: ['outline', 'colour', 'faded', 'hidden'].includes(g.style) ? g.style : G.style,
        color2: hex(g.color2, G.color2), fade: num(g.fade, 0, 1, 0), scroll: Math.round(num(g.scroll, -8, 8, 0)), alt: g.alt !== false, wordStep: Math.round(num(g.wordStep, 0, 8, 1))
      }
    });
  }

  /* ── Drawing ── */
  const words = L => { const w = String(L.text || '').split('\n').map(s => (L.caps ? s.toUpperCase() : s)).filter(s => s.trim() !== ''); return w.length ? w : [' ']; };
  const scratch = document.createElement('canvas').getContext('2d');
  function setFont(ctx, L, px) { ctx.font = fontSpec(L, px); try { ctx.letterSpacing = (L.track * px).toFixed(2) + 'px'; } catch { } }
  // grid geometry in px for a render of height h: cell size and how many rows and columns to draw
  function gridGeom(L, w, h) {
    const px = L.size * h; setFont(scratch, L, px);
    const ws = words(L), wMax = Math.max(...ws.map(s => scratch.measureText(s).width), px * .2);
    // in Fill mode the grid has to reach every corner even when its centre is off to one side or rotated
    const cw = wMax + L.grid.gapX * px, ch = px * L.lead + L.grid.gapY * px, span = Math.hypot(w, h) + 2 * Math.hypot((L.x - .5) * w, (L.y - .5) * h);
    let rows = L.grid.rows, cols = L.grid.cols;
    if (L.grid.fill) {
      rows = Math.ceil(span / ch) + 3;
      const n = ws.length || 1; cols = n * Math.max(1, Math.ceil((span + cw * 2) / (cw * n)));
    }
    return { px, cw: Math.max(cw, 1), ch: Math.max(ch, 1), rows, cols, ws };
  }
  function drawText(ctx, L, w, h, t, motion, loop) {
    const okFont = ensureFont(L);
    const px = L.size * h;
    ctx.save();
    ctx.translate(L.x * w, L.y * h); ctx.rotate(L.rot);
    setFont(ctx, L, px); ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
    const paint = (s, x, y, style, alpha) => {
      ctx.globalAlpha = alpha;
      const outlineOnly = style === 'outline';
      if (!outlineOnly) { ctx.fillStyle = style === 'colour' ? L.grid.color2 : L.color; ctx.fillText(s, x, y); }
      const ow = outlineOnly ? Math.max(L.outline, .025) : L.outline;
      if (ow > 0) { ctx.lineWidth = ow * px; ctx.strokeStyle = outlineOnly ? (L.outline > 0 ? L.stroke : L.color) : L.stroke; ctx.strokeText(s, x, y); }
    };
    if (!L.grid.on) {
      const ws = words(L), lh = px * L.lead;
      ctx.textAlign = L.align;
      ws.forEach((s, i) => paint(s, 0, (i - (ws.length - 1) / 2) * lh, 'normal', 1));
    } else {
      const G = L.grid, g = gridGeom(L, w, h), ring = g.cols * g.cw, n = g.ws.length;
      ctx.textAlign = 'center';
      for (let r = 0; r < g.rows; r++) {
        const rr = r - (g.rows - 1) / 2, y = rr * g.ch;
        const ri = Math.round(rr - .5 * ((g.rows + 1) % 2));   // integer row index, 0 at the middle row
        const dir = G.alt && (ri & 1) ? -1 : 1;
        // stagger each row, and in Motion slide the whole ring of cells a whole number of times per clip
        let shift = ri * G.offset * g.cw;
        if (motion && G.scroll) shift += dir * G.scroll * ring * (t / loop);
        const fade = G.fade ? Math.max(0, 1 - G.fade * Math.abs(rr) / Math.max(1, g.rows / 2)) : 1;
        if (fade <= .001) continue;
        for (let c = 0; c < g.cols; c++) {
          let x = ((c * g.cw + shift) % ring + ring) % ring - ring / 2 + g.cw / 2;
          const word = g.ws[(((c + ri * G.wordStep) % n) + n) % n];
          const alt = G.pattern === 'check' ? ((c + ri) & 1) : G.pattern === 'rows' ? (ri & 1) : G.pattern === 'cols' ? (c & 1) : 0;
          if (alt && G.style === 'hidden') continue;
          const style = alt ? (G.style === 'faded' ? 'normal' : G.style) : 'normal';
          paint(word, x, y, style, fade * (alt && G.style === 'faded' ? .35 : 1));
        }
      }
    }
    ctx.restore();
    return okFont;
  }
  function drawTexture(ctx, L, w, h) {
    const src = textureSource(L.src); if (!src) return false;
    const sw = src.width, sh = src.height, k = L.scale * h / Math.max(sh, 1) * (L.src.startsWith('asset:') ? 1 : 1.0);
    const pat = ctx.createPattern(src, 'repeat'); if (!pat) return false;
    ctx.save();
    const f = []; if (L.contrast !== 1) f.push(`contrast(${L.contrast})`); if (L.invert) f.push('invert(1)');
    if (f.length) ctx.filter = f.join(' ');
    ctx.translate(w / 2, h / 2); ctx.rotate(L.rot); ctx.scale(k, k);
    ctx.fillStyle = pat;
    const R = Math.hypot(w, h) / k;
    ctx.fillRect(-R, -R, R * 2, R * 2);
    ctx.restore();
    return true;
  }

  /* ── Raster cache: one canvas per layer, redrawn only when it changes ── */
  const cache = new Map();
  let gen = 0; const bust = () => { gen++; };
  const animated = (L, motion) => motion && L.type === 'text' && L.grid.on && L.grid.scroll;
  function raster(L, w, h, t, motion, loop) {
    let e = cache.get(L.id);
    if (!e) { e = { canvas: document.createElement('canvas'), key: '' }; cache.set(L.id, e); }
    const key = gen + '|' + w + 'x' + h + '|' + JSON.stringify(L) + (animated(L, motion) ? '|' + t.toFixed(4) : '');
    if (key === e.key) return e.canvas;
    const c = e.canvas; if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
    const ctx = c.getContext('2d'); ctx.clearRect(0, 0, w, h);
    const complete = L.type === 'texture' ? drawTexture(ctx, L, w, h) : drawText(ctx, L, w, h, t, motion, loop);
    e.key = complete ? key : '';   // a font or picture still loading: draw again next time
    return c;
  }
  function forget(liveIds) { for (const id of cache.keys()) if (!liveIds.includes(id)) cache.delete(id); }

  // the layer's box on the canvas (fractions of the canvas), for the on-canvas move handle
  function bounds(L, W, H) {
    if (L.type === 'texture' || (L.grid.on && L.grid.fill)) return { x: L.type === 'texture' ? .5 : L.x, y: L.type === 'texture' ? .5 : L.y, w: 1, h: 1, rot: 0, full: true };
    const px = L.size * H; setFont(scratch, L, px);
    let bw, bh;
    if (L.grid.on) { const g = gridGeom(L, W, H); bw = g.cols * g.cw; bh = g.rows * g.ch; }
    else { const ws = words(L); bw = Math.max(...ws.map(s => scratch.measureText(s).width)); bh = ws.length * px * L.lead; }
    const ax = L.grid.on || L.align === 'center' ? .5 : L.align === 'left' ? 0 : 1;
    return { x: L.x, y: L.y, w: bw / W, h: bh / H, ax, rot: L.rot };
  }

  /* ── Project files carry the fonts and textures their layers use ── */
  const toB64 = buf => { const u = new Uint8Array(buf); let s = ''; for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000)); return btoa(s); };
  const fromB64 = b => { const s = atob(b), u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); return u.buffer; };
  async function packAssets(state) {
    const layers = (state && state.layers) || [], out = [], all = await assets.all();
    const fonts = new Set(layers.filter(L => L.type === 'text').map(L => L.font)), texIds = new Set(layers.filter(L => L.type === 'texture' && String(L.src).startsWith('asset:')).map(L => L.src.slice(6)));
    for (const a of all) {
      if (a.kind === 'font' && fonts.has(a.name)) out.push({ id: a.id, kind: 'font', name: a.name, type: a.type, b64: toB64(a.data) });
      if (a.kind === 'texture' && texIds.has(a.id)) out.push({ id: a.id, kind: 'texture', name: a.name, type: a.type, b64: toB64(await a.data.arrayBuffer()) });
    }
    return out;
  }
  async function unpackAssets(list) {
    if (!Array.isArray(list)) return;
    for (const a of list) {
      try {
        if (a.kind === 'font') {
          if (imported.has(a.name)) continue;
          const rec = { id: a.id, kind: 'font', name: String(a.name).slice(0, 48), type: a.type, data: fromB64(a.b64), at: Date.now() };
          await addFontFace(rec); if (imported.has(rec.name)) await assets.put(rec);
        } else if (a.kind === 'texture') {
          if (await assets.get(a.id)) continue;
          await assets.put({ id: a.id, kind: 'texture', name: String(a.name).slice(0, 48), type: a.type, data: new Blob([fromB64(a.b64)], { type: a.type || 'image/png' }), at: Date.now() });
        }
      } catch (err) { console.warn('Asset skipped', a && a.name, err); }
    }
    bust(); ready();
  }

  return { packAssets, unpackAssets, assets, onReady: f => listeners.push(f), defaults, normalize, raster, forget, bounds, BLEND_MODES, KEYS, BUILTIN_TEX, fontLists, importFont, removeFont, importTexture, textureAssets, loaded: loadImportedFonts };
})();
