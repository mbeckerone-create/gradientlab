# Changelog

Gradient Lab uses [semantic versioning](https://semver.org): **major.minor.patch**.

- **Major:** saved documents or presets from an older version no longer open the same way.
- **Minor:** new features or a visible change to the interface.
- **Patch:** fixes and small tweaks, with nothing new to learn.

The version lives in `VERSION`. `bash build.sh` stamps it into the app, which shows it in Settings. To start a new version, run `bash tools/bump.sh patch|minor|major` and then fill in its notes below.

## 1.3.0 · 2026-11-29

- Vignette moved from the Colour tab to the Effects tab.
- Arrange points (Flow, Scatter, Bloom) moved to the Layers panel. It now works in every colour mode: outside Palette mode, points keep their colours and only move.
- Dark stage moved to the Canvas section, beside the backdrop colour. It only shows in Palette mode.
- Each layer has a ⋯ menu with Duplicate, Move up, Move down, Hide and Delete. It replaces the Duplicate and Delete buttons under the list.
- Shuffle never changes effects (blur, grain, glow, bands, warp, global colour, vignette). The "Include effects when shuffling" option is gone.
- Seed moved to the bottom of the left panel.
- Version numbers: shown in Settings, written into exported SVGs and Library files, and listed in this changelog.

## 1.2.0 · 2026-11-29

- Favourite palettes: star any palette. A Favourites tab lists them, and starred palettes move to the top of their own source list.
- Library rebuilt: 24 built-in mesh presets, each made from one of the bundled palettes.
- Blur goes up to 5. Values from 0 to 1 look the same as before.
- Flow layout bands overlap more, so they no longer look like stripes.

## 1.1.0 · 2026-11-29

- Colour source: Free, Wheel or Palette.
- Wheel: Adobe Color-style rules and moods.
- Palette: Grabient-style OKLCH keyframes, with an editable strip and Flow, Scatter and Bloom layouts.
- Palettes browser with 576 bundled presets, plus import from grabient.com links.
- Shuffle keeps the active palette. Motion gains colour flow.

## 1.0.1 · 2026-11-29

- The app is served as `index.html`, so the GitHub Pages address opens it directly.

## 1.0.0 · 2026-11-29

- First release: WebGL2 mesh-gradient studio with Still, Motion (seamless LED loops: MP4, WebM, PNG sequence) and Vector (SVG for Illustrator) modes.
