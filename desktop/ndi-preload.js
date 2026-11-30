// Hidden NDI window: connects the Output page's frames (window.glNDI.frame) to the NDI SDK.
// Frames arrive as RGBA, top row first, straight (not premultiplied) alpha.
const { ipcRenderer } = require('electron');

const q = new URLSearchParams(location.search);
const name = q.get('ndiname') || 'Gradient Lab';
let grandiose = null, sender = null, lastStats = 0;

const ready = (async () => {
  try {
    grandiose = require('@stagetimerio/grandiose');
    // clockVideo off: the page already paces frames at the chosen rate
    sender = await grandiose.send({ name, clockVideo: false, clockAudio: false });
  } catch (err) {
    ipcRenderer.send('ndi-error', (err && err.message) || String(err));
  }
})();

window.glNDI = {
  async frame(px, w, h, fps) {
    await ready;
    if (!sender) return;
    await sender.video({
      xres: w, yres: h,
      frameRateN: fps * 1000, frameRateD: 1000,
      fourCC: grandiose.FOURCC_RGBA,
      pictureAspectRatio: w / h,
      frameFormatType: grandiose.FORMAT_TYPE_PROGRESSIVE,
      lineStrideBytes: w * 4,
      data: Buffer.from(px.buffer, px.byteOffset, px.byteLength)
    });
    const now = Date.now();
    if (now - lastStats > 1000) {
      lastStats = now;
      let receivers = 0;
      try { receivers = sender.connections(); } catch { }
      ipcRenderer.send('ndi-stats', { receivers, w, h });
    }
  }
};

window.addEventListener('beforeunload', () => { try { if (sender) sender.destroy(); } catch { } });
