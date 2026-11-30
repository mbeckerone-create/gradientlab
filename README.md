# Gradient Lab

Mesh-gradient studio with three modes: **Still** (photo), **Motion** (seamless LED video loops) and **Vector** (SVG for Illustrator). Design rules: [[gradient-lab-rulebook.html]]. Original feature spec: `Claude/GRADIENT-LAB-SPEC.md`.

## Open it

**Online:** https://mbeckerone-create.github.io/gradientlab/ (GitHub Pages, updates on every push to `main`).

**Offline:** double-click `index.html` to open it in Chrome. Everything is in that one file.

Saved work lives in the browser per address, so the online copy and the local file each keep their own autosave and Library. Use Library › Export .json / Import to move presets between them.

- Stills and SVG export work offline.
- Video export (MP4/WebM) needs Chrome or Safari 17+. The first time you use it, the app needs internet to load its small encoder library.
- PNG-sequence export needs Chrome or Edge, because it writes frames into a folder you pick.

## Edit it

The source is in `src/`. After changing anything there, rebuild the single file (`index.html`), then commit and push:

```bash
bash build.sh
```

| File | What it holds |
|---|---|
| `src/shell.html` | Page markup; `@include` lines pull in the files below |
| `src/app.css` | Styles and design tokens (concentric radii, OKLCH, alpha borders) |
| `src/color.js` | OKLCH / OKLab maths, seeded random |
| `src/render.js` | WebGL2 renderer: gradient, warp, blur, glow, composite, grain |
| `src/app.js` | Document model, generator, harmony, canvas tools, inspector, library |
| `src/export.js` | Image, video (WebCodecs + mp4-muxer/webm-muxer) and SVG export |

## Storage

- The current document autosaves in the browser (`gradientlab.session.v4`).
- The Library lives in IndexedDB, and **Export .json** backs it up.
- Old Gradient Lab presets (HSL colours) can be imported; they're converted to OKLCH.
