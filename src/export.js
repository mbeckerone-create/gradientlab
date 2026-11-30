/* ── Gradient Lab · export: still images, video, Illustrator SVG ─────────── */
const GL_EXPORT = (() => {
  const A = GLAPP, M = GL_MATH, h = A.h, { clamp } = M;
  let XR = null;
  function exportRenderer() {
    if (XR && !XR.gl.isContextLost()) return XR;
    XR = GL_RENDER.create(document.createElement('canvas'), { preserve: true });
    if (!XR) throw new Error('WebGL2 is not available for export.');
    return XR;
  }
  function release() { if (!XR) return; XR.freeTargets(); XR.canvas.width = XR.canvas.height = 1; }
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const slug = s => (String(s || '').trim().replace(/[^\w\-]+/g, '-').replace(/^-+|-+$/g, '') || 'gradient');
  function download(blob, name) {
    const a = document.createElement('a'); const url = URL.createObjectURL(blob);
    a.href = url; a.download = name; document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
  }
  const fmtBytes = b => b > 1e9 ? (b / 1e9).toFixed(2) + ' GB' : b > 1e6 ? (b / 1e6).toFixed(1) + ' MB' : Math.round(b / 1e3) + ' KB';
  function dims(d, longEdge) {
    const L = Math.round(longEdge);
    return d.w >= d.h ? [L, Math.max(1, Math.round(L * d.h / d.w))] : [Math.max(1, Math.round(L * d.w / d.h)), L];
  }
  function renderCanvas(frame, w, hh) {
    const R = exportRenderer();
    R.canvas.width = w; R.canvas.height = hh;
    R.render(frame, w, hh, { flip: true });
    if (R.gl.isContextLost()) throw new Error('The GPU gave up on a render this size.');
    const px = R.readPixels(w, hh);
    const c = document.createElement('canvas'); c.width = w; c.height = hh;
    const ctx = c.getContext('2d');
    if (!ctx) throw new Error('The browser refused a ' + w + '×' + hh + ' image.');
    ctx.putImageData(new ImageData(new Uint8ClampedArray(px.buffer), w, hh), 0, 0);
    return c;
  }
  const toBlob = (c, type, q) => new Promise(res => c.toBlob(res, type, q));

  function thumb(state) {
    try {
      const d = A.normalize(JSON.parse(JSON.stringify(state)));
      const [w, hh] = d.w >= d.h ? [320, Math.round(320 * d.h / d.w)] : [Math.round(320 * d.w / d.h), 320];
      const c = renderCanvas(A.frameFor(d, 0, { transparent: false }), w, hh);
      return c.toDataURL('image/webp', .82);
    } catch (e) { console.error(e); return null; }
  }

  /* ── Small form helpers ── */
  function segPick(options, value, onPick) {
    const wrap = h('div', { class: 'seg full' }, h('span', { class: 'thumb' }));
    const set = v => { value = v; wrap.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.v === String(v)))); place(); onPick(v); };
    const place = () => { const on = wrap.querySelector('[aria-pressed="true"]'), th = wrap.querySelector('.thumb'); if (on) { th.style.left = on.offsetLeft + 'px'; th.style.width = on.offsetWidth + 'px'; } };
    options.forEach(([v, l, dis]) => wrap.append(h('button', { 'data-v': v, disabled: dis ? true : null, title: dis || null, onclick: () => set(v) }, l)));
    requestAnimationFrame(() => set(value));
    return wrap;
  }
  const field = (label, el) => h('div', { class: 'field' }, h('label', {}, label), el);

  /* ── Export dialog router ── */
  function open(kind) {
    A.setPlaying(false);
    kind = kind || A.ui.mode;
    if (kind === 'motion') openVideo(); else if (kind === 'vector') openSvg(); else openStill();
  }

  /* ── Still ── */
  function openStill() {
    const d = A.doc, R = exportRenderer(), cap = Math.min(12000, R.maxSize);
    let fmt = d.transparent ? 'png' : 'jpeg', long = Math.min(3840, cap), custom = false;
    const quality = h('input', { type: 'range', class: 'rng', min: 50, max: 100, step: 1, value: 94, 'aria-label': 'Quality' });
    const qVal = h('span', { class: 'val' }, '94');
    const qRow = h('div', { class: 'ctl' }, h('div', { class: 'ctl-top' }, h('label', {}, 'Quality'), qVal), quality);
    const custIn = h('input', { class: 'txt mono', type: 'number', min: 64, max: cap, value: Math.max(d.w, d.h), 'aria-label': 'Custom long edge' });
    const transp = h('input', { type: 'checkbox' }); transp.checked = d.transparent;
    const trRow = h('label', { class: 'check' }, h('span', { class: 'switch' }, transp, h('span')), 'Transparent backdrop');
    const name = h('input', { class: 'txt', value: slug(d.name), 'aria-label': 'File name', spellcheck: 'false' });
    const info = h('div', { class: 'info' });
    const status = h('span', { class: 'hint' });
    const upd = () => {
      quality.style.setProperty('--p', ((quality.value - 50) / 50 * 100) + '%'); qVal.textContent = quality.value;
      qRow.hidden = fmt === 'png'; trRow.hidden = fmt === 'jpeg'; custIn.hidden = !custom;
      const L = custom ? clamp(+custIn.value || 64, 64, cap) : long, [w, hh] = dims(d, L);
      info.textContent = `${w} × ${hh} px · ${(w * hh / 1e6).toFixed(1)} megapixels · ${R.floatOK ? '16-bit float' : '8-bit'} pipeline · GPU limit ${R.maxSize} px`;
    };
    quality.oninput = upd; custIn.oninput = upd;
    const presets = [['HD', 1080], ['2K', 2048], ['4K', 3840], ['5K', 5120], ['6K', 6144]].filter(p => p[1] <= cap);
    const res = segPick([...presets.map(([l, v]) => [v, `${l}`]), ['c', 'Custom']], presets.some(p => p[1] === long) ? long : 'c', v => { custom = v === 'c'; if (!custom) long = +v; upd(); });
    const fmtSeg = segPick([['jpeg', 'JPEG'], ['png', 'PNG'], ['webp', 'WebP']], fmt, v => { fmt = v; upd(); });
    const go = h('button', { class: 'btn primary' }, 'Render & save');
    const m = A.openModal({
      title: 'Export image', narrow: true,
      body: [field('Format', fmtSeg), field('Long edge', res), custIn, qRow, trRow, field('File name', name), info],
      foot: [status, h('span', { class: 'grow' }), go]
    });
    upd();
    go.onclick = async () => {
      const L = custom ? clamp(+custIn.value || 64, 64, cap) : long, [w, hh] = dims(d, L);
      go.disabled = true; status.textContent = 'Rendering…'; await sleep(30);
      try {
        const tr = fmt !== 'jpeg' && transp.checked;
        const motion = A.ui.mode === 'motion';
        const c = renderCanvas(A.frameFor(d, motion ? A.ui.time : 0, { motion, transparent: tr }), w, hh);
        const type = 'image/' + fmt, blob = await toBlob(c, type, fmt === 'png' ? undefined : quality.value / 100);
        if (!blob) throw new Error(`The browser refused to save a ${w}×${hh} image. Try a smaller size.`);
        const ext = fmt === 'jpeg' ? 'jpg' : fmt;
        if (blob.type !== type) A.toast(`This browser can't write ${fmt.toUpperCase()}, so it saved ${blob.type.split('/')[1].toUpperCase()} instead.`, 'warn');
        download(blob, `${slug(name.value)}_${w}x${hh}.${blob.type === type ? ext : blob.type.split('/')[1]}`);
        A.toast(`Saved ${w}×${hh} · ${fmtBytes(blob.size)}`); m.close();
      } catch (e) { console.error(e); status.textContent = ''; A.toast(e.message || 'Export failed.', 'warn'); go.disabled = false; }
      finally { release(); }
    };
  }

  /* ── Video ── */
  function openVideo() {
    const d = A.doc, R = exportRenderer(), mo = d.motion;
    const hasVE = 'VideoEncoder' in window, hasMux = !!window.Mp4Muxer, hasWebm = !!window.WebMMuxer, hasDir = 'showDirectoryPicker' in window;
    const veNote = !hasVE ? 'This browser cannot encode video. Use Chrome or Safari 17+.' : !hasMux ? 'The video encoder library did not load. Check your internet connection and reopen the app.' : null;
    let fmt = hasVE && hasMux ? 'mp4' : hasDir ? 'png' : 'mp4';
    let sizeKey = 'canvas', fps = mo.fps, loops = 1;
    const cap = Math.min(8192, R.maxSize);
    const custIn = h('input', { class: 'txt mono', type: 'number', min: 64, max: cap, value: Math.max(d.w, d.h), 'aria-label': 'Custom long edge', hidden: true });
    const loopsIn = h('input', { class: 'txt mono', type: 'number', min: 1, max: 20, value: 1, 'aria-label': 'Loops' });
    const brIn = h('input', { type: 'range', class: 'rng', min: 4, max: 120, step: 1, 'aria-label': 'Bitrate' });
    const brVal = h('span', { class: 'val' });
    const brRow = h('div', { class: 'ctl' }, h('div', { class: 'ctl-top' }, h('label', {}, 'Bitrate'), brVal), brIn);
    const name = h('input', { class: 'txt', value: slug(d.name) + '-loop', spellcheck: 'false', 'aria-label': 'File name' });
    const info = h('div', { class: 'info' });
    const bar = h('div', { class: 'progress', hidden: true }, h('i'));
    const status = h('span', { class: 'hint' });
    const note = h('div', { class: 'note', hidden: true });
    const size = () => {
      const even = v => Math.max(2, Math.round(v / 2) * 2);
      let w, hh;
      if (sizeKey === 'canvas') [w, hh] = [d.w, d.h];
      else [w, hh] = dims(d, sizeKey === 'c' ? clamp(+custIn.value || 64, 64, cap) : +sizeKey);
      const s = Math.min(1, cap / Math.max(w, hh));
      return [even(w * s), even(hh * s)];
    };
    let brTouched = false;
    const defaultBr = (w, hh) => Math.round(clamp(w * hh * fps / 1e6 * (mo.grainMove && d.grain.on ? .55 : .3), 6, 100));
    const upd = () => {
      const [w, hh] = size(); loops = clamp(Math.round(+loopsIn.value || 1), 1, 20);
      if (!brTouched) brIn.value = defaultBr(w, hh);
      brIn.style.setProperty('--p', ((brIn.value - 4) / 116 * 100) + '%'); brVal.textContent = brIn.value + ' Mbps';
      brRow.hidden = fmt === 'png'; custIn.hidden = sizeKey !== 'c';
      const secs = mo.loop * loops, frames = Math.round(secs * fps);
      const est = fmt === 'png' ? `about ${fmtBytes(frames * w * hh * 1.2)} of PNGs` : `about ${fmtBytes(secs * brIn.value * 1e6 / 8)}`;
      info.textContent = `${w} × ${hh} px · ${fps} fps · ${A.mmss(secs)} (${loops} loop${loops > 1 ? 's' : ''}) · ${frames} frames · ${est}`;
      const n = fmt === 'png' ? (!hasDir ? 'PNG sequences need a browser that can write to a folder (Chrome or Edge).' : 'You will pick a folder; frames are written there one by one. Good for Resolve or for making ProRes.') : veNote;
      note.hidden = !n; note.textContent = n || '';
      go.disabled = fmt === 'png' ? !hasDir : !!veNote || (fmt === 'webm' && !hasWebm);
    };
    custIn.oninput = upd; loopsIn.oninput = upd; brIn.oninput = () => { brTouched = true; upd(); };
    const sizeSeg = segPick([['canvas', `Canvas ${d.w}×${d.h}`], ['1920', '1080p'], ['3840', '4K'], ['c', 'Custom']], 'canvas', v => { sizeKey = v; upd(); });
    const fpsSel = h('select', { class: 'sel-ctl', 'aria-label': 'Frame rate' }, [24, 25, 30, 50, 60].map(f => h('option', { value: f, selected: f === fps ? true : null }, f + ' fps')));
    fpsSel.onchange = () => { fps = +fpsSel.value; upd(); };
    const fmtSeg = segPick([['mp4', 'MP4 · H.264'], ['webm', 'WebM · VP9'], ['png', 'PNG sequence']], fmt, v => { fmt = v; upd(); });
    const go = h('button', { class: 'btn primary' }, 'Render video');
    let cancel = false, running = false;
    const cancelBtn = h('button', { class: 'btn', onclick: () => { if (running) cancel = true; else m.close(); } }, 'Cancel');
    const m = A.openModal({
      title: 'Export video loop', tip: 'Frames are rendered one at a time at full size, so the result is smooth no matter how fast this computer is. The loop is seamless: the last frame leads straight back into the first.',
      body: [field('Format', fmtSeg), note, field('Size', sizeSeg), custIn,
        h('div', { class: 'row' }, field('Frame rate', fpsSel), field('Loops', loopsIn)), brRow, field('File name', name), info, bar,],
      foot: [h('button', { class: 'btn ghost', onclick: () => { m.close(); openStill(); } }, 'Save this frame as an image'), h('span', { class: 'grow' }), status, cancelBtn, go],
      onClose: () => { if (running && !finished) cancel = true; }
    });
    let finished = false;
    upd();
    go.onclick = async () => {
      const [w, hh] = size(), secs = mo.loop * loops, total = Math.round(secs * fps), bitrate = +brIn.value * 1e6;
      let dir = null;
      if (fmt === 'png') { try { dir = await window.showDirectoryPicker({ mode: 'readwrite' }); } catch { return; } }
      running = true; cancel = false; finished = false; go.disabled = true; bar.hidden = false; status.textContent = 'Starting…';
      const t0 = performance.now();
      const prog = i => {
        bar.firstChild.style.width = (i / total * 100) + '%';
        const el = (performance.now() - t0) / 1000, left = i ? el / i * (total - i) : 0;
        status.textContent = `Frame ${i} of ${total}${i > 4 ? ` · ${A.mmss(left)} left` : ''}`;
      };
      try {
        const Rx = exportRenderer(); Rx.canvas.width = w; Rx.canvas.height = hh;
        if (fmt === 'png') {
          for (let i = 0; i < total && !cancel; i++) {
            const c = renderCanvas(A.frameFor(A.doc, (i / fps) % mo.loop, { motion: true, transparent: false }), w, hh);
            const blob = await toBlob(c, 'image/png');
            const fh = await dir.getFileHandle(`${slug(name.value)}_${String(i).padStart(5, '0')}.png`, { create: true });
            const wr = await fh.createWritable(); await wr.write(blob); await wr.close();
            prog(i + 1);
          }
          if (!cancel) { finished = true; A.toast(`Wrote ${total} PNG frames.`); m.close(); }
        } else {
          let cfg = null;
          const cands = fmt === 'mp4' ? ['avc1.640034', 'avc1.640033', 'avc1.64002a', 'avc1.640028', 'avc1.4d0034', 'avc1.42003e'] : ['vp09.00.41.08', 'vp09.00.40.08', 'vp09.00.31.08'];
          for (const codec of cands) {
            const c = { codec, width: w, height: hh, bitrate, framerate: fps, latencyMode: 'quality' };
            if (fmt === 'mp4') c.avc = { format: 'avc' };
            try { const s = await VideoEncoder.isConfigSupported(c); if (s.supported) { cfg = c; break; } } catch { }
          }
          if (!cfg) throw new Error(`This browser can't encode ${fmt === 'mp4' ? 'H.264' : 'VP9'} at ${w}×${hh}. Try a smaller size or the other format.`);
          const muxer = fmt === 'mp4'
            ? new Mp4Muxer.Muxer({ target: new Mp4Muxer.ArrayBufferTarget(), video: { codec: 'avc', width: w, height: hh, frameRate: fps }, fastStart: 'in-memory' })
            : new WebMMuxer.Muxer({ target: new WebMMuxer.ArrayBufferTarget(), video: { codec: 'V_VP9', width: w, height: hh, frameRate: fps } });
          let encErr = null;
          const enc = new VideoEncoder({ output: (chunk, meta) => muxer.addVideoChunk(chunk, meta), error: e => { encErr = e; } });
          enc.configure(cfg);
          const dur = Math.round(1e6 / fps);
          for (let i = 0; i < total && !cancel; i++) {
            if (encErr) throw encErr;
            Rx.render(A.frameFor(A.doc, (i / fps) % mo.loop, { motion: true, transparent: false }), w, hh);
            const vf = new VideoFrame(Rx.canvas, { timestamp: i * dur, duration: dur, alpha: 'discard' });
            enc.encode(vf, { keyFrame: i % (fps * 2) === 0 }); vf.close();
            while (enc.encodeQueueSize > 4) await sleep(2);
            if (i % 3 === 0) { prog(i + 1); await sleep(0); }
          }
          if (cancel) { try { enc.close(); } catch { } }
          else {
            status.textContent = 'Finishing file…';
            await enc.flush(); enc.close(); muxer.finalize();
            const blob = new Blob([muxer.target.buffer], { type: fmt === 'mp4' ? 'video/mp4' : 'video/webm' });
            download(blob, `${slug(name.value)}_${w}x${hh}_${fps}fps.${fmt}`);
            finished = true; A.toast(`Saved ${A.mmss(secs)} loop · ${fmtBytes(blob.size)}`); m.close();
          }
        }
        if (cancel) A.toast('Export cancelled.');
      } catch (e) {
        console.error(e); A.toast(e.message || 'Video export failed.', 'warn');
      } finally {
        running = false; go.disabled = false; bar.hidden = true; status.textContent = ''; release();
      }
    };
  }

  /* ── SVG (Illustrator) ── */
  const BLEND_CSS = ['normal', 'screen', 'screen', 'multiply', 'overlay', 'darken', 'lighten', 'soft-light', 'hard-light', 'difference', 'exclusion'];
  const f2 = v => (+v).toFixed(2);
  function mixHex(p, t) {
    const a = M.lchToLabMapped(p.L, p.C, p.H), b = M.lchToLabMapped(p.L2, p.C2, p.H2);
    const lab = [0, 1, 2].map(i => a[i] + (b[i] - a[i]) * t);
    return M.srgbToHex(M.labToLin(...lab).map(v => M.toGam(clamp(v, 0, 1))));
  }
  const sharpen = (p, t) => { t = clamp((t - .5) / Math.max(p.gHard, .02) + .5, 0, 1); return t * t * (3 - 2 * t); };
  function shapeMarkup(p, W, H, attrs, sc = 1) {
    const band0 = p.shape === 2;
    const rx = p.sx * H * (band0 ? 1 : sc), ry = p.sy * H * sc;
    const useCustom = p.shape === 4 && p.custom.verts.length >= 3;
    const shape = p.shape === 4 && !useCustom ? 0 : p.shape;
    if (shape === 0) return `<ellipse cx="0" cy="0" rx="${f2(rx)}" ry="${f2(ry)}" ${attrs}/>`;
    if (shape === 5) { const k = 1 + p.round; return `<ellipse cx="0" cy="0" rx="${f2(rx * k)}" ry="${f2(ry * k)}" ${attrs}/>`; }
    if (shape === 1) return `<rect x="${f2(-rx)}" y="${f2(-ry)}" width="${f2(2 * rx)}" height="${f2(2 * ry)}" rx="${f2(p.round * Math.min(rx, ry))}" ${attrs}/>`;
    if (shape === 2) { const L = 4 * Math.max(W, H); return `<rect x="${-L}" y="${f2(-ry)}" width="${2 * L}" height="${f2(2 * ry)}" ${attrs}/>`; }
    const pts = A.localOutline(p).map(q => f2(q[0] * rx) + ',' + f2(q[1] * ry)).join(' ');
    return `<polygon points="${pts}" ${attrs}/>`;
  }
  function buildSVG(d, o = {}) {
    const W = d.w, H = d.h, style = o.style || 'editable', defs = [], layers = [];
    const N = 10;
    d.points.forEach((p, i) => {
      if (!p.on) return;
      const id = `P${i + 1}`, tr = `translate(${f2(p.x * W)} ${f2(p.y * H)}) rotate(${f2(p.rot * 180 / Math.PI)})`;
      const lname = `Point_${i + 1}_${A.SHAPES[p.shape]}`;
      if (style === 'outlines') {
        const st = 'fill="none" stroke="#000000" stroke-width="2"';
        if (p.shape === 2) { const L = 4 * Math.max(W, H), ry = p.sy * H; layers.push(`<g id="${lname}" transform="${tr}"><line x1="${-L}" y1="${f2(-ry)}" x2="${L}" y2="${f2(-ry)}" ${st}/><line x1="${-L}" y1="${f2(ry)}" x2="${L}" y2="${f2(ry)}" ${st}/></g>`); }
        else layers.push(`<g id="${lname}" transform="${tr}">${shapeMarkup(p, W, H, st)}</g>`);
        return;
      }
      const rx = p.sx * H, ry = p.sy * H, band = p.shape === 2;
      const alphaAt = t => Math.pow(clamp(1 - t, 0, 1), p.falloff) * p.opacity;
      // alpha geometry: radial (scaled to the shape) or vertical for bands
      const geo = band ? `gradientUnits="userSpaceOnUse" x1="0" y1="${f2(-ry)}" x2="0" y2="${f2(ry)}"` : `gradientUnits="userSpaceOnUse" cx="0" cy="0" r="1" gradientTransform="scale(${f2(rx)} ${f2(ry)})"`;
      const tag = band ? 'linearGradient' : 'radialGradient';
      const stops = colorAt => Array.from({ length: band ? 2 * N + 1 : N + 1 }, (_, k) => {
        const off = band ? k / (2 * N) : k / N, dd = band ? Math.abs(off * 2 - 1) : off;
        return `<stop offset="${off.toFixed(3)}" stop-color="${colorAt(dd)}" stop-opacity="${alphaAt(dd).toFixed(4)}"/>`;
      }).join('');
      const blend = BLEND_CSS[p.blend];
      const open = `<g id="${lname}" transform="${tr}"${blend !== 'normal' ? ` style="mix-blend-mode:${blend}"` : ''}>`;
      const realShape = p.shape === 4 && p.custom.verts.length < 3 ? 0 : p.shape;
      if (realShape === 5 && p.fill !== 1) {
        // ring: a radial gradient out to radius (1 + width); alpha peaks on the ring and fades both ways
        const w = Math.max(p.round, .01), k = 1 + w, colorAt = p.fill === 2 ? t => mixHex(p, sharpen(p, t)) : () => M.lchToHex(p.L, p.C, p.H);
        const st = Array.from({ length: 4 * N + 1 }, (_, j) => { const off = j / (4 * N), dd = Math.abs(off * k - 1) / w; return `<stop offset="${off.toFixed(4)}" stop-color="${colorAt(Math.min(1, dd))}" stop-opacity="${alphaAt(dd).toFixed(4)}"/>`; }).join('');
        defs.push(`<radialGradient id="${id}g" gradientUnits="userSpaceOnUse" cx="0" cy="0" r="1" gradientTransform="scale(${f2(rx * k)} ${f2(ry * k)})">${st}</radialGradient>`);
        layers.push(open + shapeMarkup(p, W, H, `fill="url(#${id}g)"`) + '</g>');
        return;
      }
      if ((realShape === 0 || band) && p.fill !== 1) {
        // exact: one gradient carries both colour and falloff
        const colorAt = p.fill === 2 ? t => mixHex(p, sharpen(p, t)) : () => M.lchToHex(p.L, p.C, p.H);
        defs.push(`<${tag} id="${id}g" ${geo}>${stops(colorAt)}</${tag}>`);
        layers.push(open + shapeMarkup(p, W, H, `fill="url(#${id}g)"`) + '</g>');
        return;
      }
      // contour stack: scaled copies of the shape are its falloff contours, so the fade follows
      // the real outline (box, polygon, star, custom). Opacities are set so the stack builds up to
      // the same falloff curve the canvas uses.
      let colorRef = null;
      if (p.fill === 1) {
        const dx = Math.cos(p.gAngle), dy = Math.sin(p.gAngle);
        const cs = Array.from({ length: 9 }, (_, k) => `<stop offset="${(k / 8).toFixed(3)}" stop-color="${mixHex(p, sharpen(p, k / 8))}"/>`).join('');
        defs.push(`<linearGradient id="${id}c" gradientUnits="userSpaceOnUse" x1="${f2(-dx)}" y1="${f2(-dy)}" x2="${f2(dx)}" y2="${f2(dy)}" gradientTransform="scale(${f2(rx)} ${f2(ry)})">${cs}</linearGradient>`);
        colorRef = `url(#${id}c)`;
      }
      const K = 48, parts = []; let prevA = 0;
      for (let k = 0; k < K; k++) {
        const sc = 1 - k / K, dMid = 1 - (k + .5) / K, Ak = alphaAt(dMid);
        const a = prevA >= .9999 ? 0 : clamp(1 - (1 - Ak) / (1 - prevA), 0, 1); prevA = Math.max(prevA, Ak);
        if (a < .001) continue;
        const fill = colorRef || (p.fill === 2 ? mixHex(p, sharpen(p, dMid)) : M.lchToHex(p.L, p.C, p.H));
        parts.push(shapeMarkup(p, W, H, `fill="${fill}" fill-opacity="${a.toFixed(4)}"`, sc));
      }
      layers.push(open + parts.join('') + '</g>');
    });
    const out = [`<?xml version="1.0" encoding="UTF-8"?>`,
      `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">`,
      `<title>${(d.name || 'Gradient').replace(/[<&>"]/g, '')}</title>`,
      `<desc>Made with Gradient Lab v${GL_VERSION}</desc>`,
      `<defs><clipPath id="artboard"><rect width="${W}" height="${H}"/></clipPath>${defs.join('')}</defs>`];
    if (!d.transparent && style !== 'outlines') out.push(`<g id="Backdrop"><rect width="${W}" height="${H}" fill="${d.bg}"/></g>`);
    if (style === 'exact' && o.exactPng) out.push(`<g id="Exact_render"><image width="${W}" height="${H}" preserveAspectRatio="none" xlink:href="${o.exactPng}" href="${o.exactPng}"/></g>`);
    out.push(`<g id="Colour_points" clip-path="url(#artboard)"${style === 'exact' ? ' visibility="hidden"' : ''} style="isolation:isolate">${layers.join('')}</g>`);
    if (style === 'outlines') out.push(`<rect id="Artboard_edge" width="${W}" height="${H}" fill="none" stroke="#999999" stroke-width="1"/>`);
    out.push('</svg>');
    return out.join('\n');
  }
  function openSvg() {
    const d = A.doc, R = exportRenderer();
    let style = A.ui.vecStyle;
    const name = h('input', { class: 'txt', value: slug(d.name), spellcheck: 'false', 'aria-label': 'File name' });
    const exactIn = h('input', { class: 'txt mono', type: 'number', min: 256, max: Math.min(8192, R.maxSize), value: Math.min(4096, Math.max(d.w, d.h)), 'aria-label': 'Image layer long edge' });
    const exactRow = field('Image layer long edge (px)', exactIn);
    const info = h('div', { class: 'info' });
    const status = h('span', { class: 'hint' });
    const upd = () => {
      exactRow.hidden = style !== 'exact';
      const n = d.points.filter(p => p.on).length;
      info.textContent = `${d.w} × ${d.h} artboard · ${n} point layer${n === 1 ? '' : 's'}${style === 'exact' ? ' · plus a full image layer' : ''}${d.transparent ? ' · no backdrop' : ''}`;
    };
    const stSeg = segPick([['editable', 'Editable layers'], ['exact', 'Exact + editable'], ['outlines', 'Outlines only']], style, v => { style = v; A.ui.vecStyle = v; upd(); });
    const go = h('button', { class: 'btn primary' }, 'Save SVG');
    const m = A.openModal({
      title: 'Export for Illustrator', narrow: true, tip: 'Open the .svg in Illustrator with File › Open. Each colour point arrives as its own named group, with its gradient editable in the Gradient panel. Save As .ai from there if you want a native file.',
      body: [field('Style', stSeg), exactRow, field('File name', name), info],
      foot: [h('button', { class: 'btn ghost', onclick: () => { m.close(); openStill(); } }, 'Export an image instead'), h('span', { class: 'grow' }), status, go]
    });
    upd();
    go.onclick = async () => {
      go.disabled = true; status.textContent = 'Building…'; await sleep(20);
      try {
        let exactPng = null;
        if (style === 'exact') {
          const [w, hh] = dims(d, clamp(+exactIn.value || 2048, 256, Math.min(8192, R.maxSize)));
          exactPng = renderCanvas(A.frameFor(d, 0, {}), w, hh).toDataURL('image/png');
        }
        const svg = buildSVG(d, { style, exactPng });
        const blob = new Blob([svg], { type: 'image/svg+xml' });
        download(blob, `${slug(name.value)}.svg`);
        A.toast(`Saved SVG · ${fmtBytes(blob.size)}`); m.close();
      } catch (e) { console.error(e); A.toast(e.message || 'SVG export failed.', 'warn'); go.disabled = false; status.textContent = ''; }
      finally { release(); }
    };
  }

  return { open, buildSVG, thumb, download };
})();
