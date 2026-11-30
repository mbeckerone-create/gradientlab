/* ── Gradient Lab · Output window ─────────────────────────────────────────
   index.html?output shows only the render, following the editor live over a BroadcastChannel.
   Window mode: fits the canvas to the window (black around it), double-click for full screen.
   NDI mode (?output&ndi, desktop app only): renders fixed-size frames at a set rate and hands
   the pixels to window.glNDI, which the desktop app's preload connects to the NDI sender.      */
const GL_OUTPUT_PAGE = (() => {
  if (!GL_OUTPUT) return null;
  const A = GLAPP, q = new URLSearchParams(location.search);
  const ndi = q.has('ndi') && !!window.glNDI;
  const res = q.get('res') || '1080', fps = Math.min(60, Math.max(1, +q.get('fps') || 30));
  document.title = 'Gradient Lab · Output';
  document.body.className = 'output-page';
  document.body.replaceChildren();

  const cv = document.createElement('canvas'); cv.className = 'out-canvas';
  const msg = A.h('div', { class: 'out-msg' },
    A.h('b', {}, 'Waiting for Gradient Lab'),
    A.h('span', {}, 'Keep the editor open. This window follows the canvas there.'));
  const hud = A.h('div', { class: 'out-hud' }, 'Double-click for full screen');
  document.body.append(cv, msg, hud);

  const R = GL_RENDER.create(cv, { preserve: false });
  // fonts and textures load in the background; draw again when they arrive
  let need = true;
  GL_LAYERS.onReady(() => { need = true; });
  if (!R) { msg.querySelector('b').textContent = 'This window needs WebGL2'; return null; }

  let doc = null;
  const st = { motion: false, playing: false, time: 0, at: 0 };
  const bus = new BroadcastChannel('gradientlab-output');
  bus.onmessage = e => {
    const m = e.data || {};
    if (m.type !== 'state') return;
    if (m.doc) { try { doc = A.normalize(JSON.parse(m.doc)); } catch (err) { console.error(err); } }
    st.motion = !!m.motion; st.playing = !!m.playing; st.time = +m.time || 0; st.at = +m.at || Date.now();
    need = true; msg.hidden = !!doc;
  };
  const hello = () => bus.postMessage({ type: 'hello', from: ndi ? 'ndi' : 'window' });
  hello();
  setInterval(() => bus.postMessage({ type: 'ping', from: ndi ? 'ndi' : 'window' }), 1000);

  function now() {
    if (!doc) return 0;
    const L = doc.motion.loop || 1;
    if (!st.playing) return st.time;
    const t = st.time + (Date.now() - st.at) / 1000;
    return ((t % L) + L) % L;
  }
  const frame = () => A.frameFor(doc, now(), { motion: st.motion });

  /* NDI: fixed-size frames, top row first, RGBA with alpha */
  if (ndi) {
    document.body.classList.add('ndi');
    hud.remove();
    const dims = () => {
      if (res === 'canvas') return [doc.w, doc.h];
      const s = +res || 1080, land = doc.w >= doc.h;
      const even = v => Math.max(2, Math.round(v / 2) * 2);
      return land ? [even(s * doc.w / doc.h), s] : [s, even(s * doc.h / doc.w)];
    };
    let busy = false;
    setInterval(() => {
      if (!doc || busy) return;
      busy = true;
      try {
        const [w, hh] = dims();
        if (cv.width !== w || cv.height !== hh) { cv.width = w; cv.height = hh; }
        R.render(frame(), w, hh, { flip: true });
        const px = R.readPixels(w, hh);
        Promise.resolve(window.glNDI.frame(px, w, hh, fps)).catch(err => console.error(err)).finally(() => { busy = false; });
      } catch (err) { console.error(err); busy = false; }
    }, 1000 / fps);
    return { ndi: true };
  }

  /* Window: fit the canvas inside the window and redraw when something changes or while playing */
  function fit() {
    if (!doc) return;
    const ww = innerWidth, wh = innerHeight, a = doc.w / doc.h;
    let cw = ww, ch = ww / a; if (ch > wh) { ch = wh; cw = wh * a; }
    cv.style.width = cw + 'px'; cv.style.height = ch + 'px';
    const dpr = Math.min(devicePixelRatio || 1, 2), cap = Math.min(3840, R.maxSize);
    const s = Math.min(1, cap / Math.max(cw * dpr, ch * dpr));
    const pw = Math.max(16, Math.round(cw * dpr * s)), ph = Math.max(16, Math.round(ch * dpr * s));
    if (cv.width !== pw || cv.height !== ph) { cv.width = pw; cv.height = ph; need = true; }
  }
  function loop() {
    if (doc && (need || st.playing)) {
      need = false; fit();
      try { R.render(frame(), cv.width, cv.height); } catch (err) { console.error(err); }
    }
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);
  addEventListener('resize', () => { need = true; });

  // full screen on double-click; the hint and cursor hide when the mouse rests
  addEventListener('dblclick', () => {
    if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen().catch(() => { });
  });
  let idle;
  const wake = () => { document.body.classList.remove('idle'); clearTimeout(idle); idle = setTimeout(() => document.body.classList.add('idle'), 1800); };
  addEventListener('pointermove', wake); wake();
  return { ndi: false };
})();
