# Gradient Lab desktop

The web app in a Mac app, with native **NDI output** for ProPresenter and anything else that takes NDI. It's built with Electron, and NDI comes from [`@stagetimerio/grandiose`](https://github.com/stagetimerio/grandiose), which bundles the NDI SDK.

## How updates work

The web version is where all the work happens. The desktop app is a **snapshot** of it:

1. Keep working on the web version as usual (`src/`, `bash build.sh`, version bump, commit, push).
2. When you want a desktop update, run one command from the repo:

   ```bash
   bash tools/desktop.sh dist
   ```

   That builds the web app, wraps the current `index.html` in the desktop app, and writes the installer to `desktop/dist/Gradient-Lab-<version>-arm64.dmg`. The desktop version always matches `VERSION`.
3. Send the .dmg to people, or publish it so the app's update check finds it:

   ```bash
   bash tools/desktop.sh release
   ```

   This needs the version committed, tagged and pushed first. It creates a GitHub Release for `v<version>` with the .dmg and install notes. When someone opens an older desktop app, it offers the download.

To try the desktop app without making an installer, use `bash tools/desktop.sh dev`.

## Where things are

| File | What it does |
|---|---|
| `main.js` | Windows, the `gl://app/` page origin, the Output window, the NDI window, menus, update check |
| `preload.js` | Gives the editor page `window.glDesktop` (open output, start/stop NDI, status) |
| `ndi-preload.js` | Runs in the hidden NDI window: hands each rendered frame to the NDI sender |
| `sync-app.js` | Copies the built `index.html` in and saves the video-encoder scripts locally, so the app works offline |
| `build/icon.png` | App icon (1024 px, made from `assets/logo-source.jpg`) |
| `INSTALL.md` | Install and ProPresenter steps, added to each GitHub Release |
| `package.json` | Dependencies and the installer settings (electron-builder) |

The web side lives in `src/output.js` (the `index.html?output` page) and the Output section of `src/app.js` (the Output button, and the editor broadcasting its canvas).

## How NDI works here

- The editor sends its document and play clock over a `BroadcastChannel` whenever an output is listening.
- When NDI starts, the app opens a hidden window on `index.html?output&ndi`. It renders the canvas at the chosen size and frame rate, reads the pixels and sends them as RGBA frames (alpha included) through the NDI SDK.
- The Output window is the same page without `&ndi`. It fits the canvas to the window, and you double-click it for full screen.

## Build notes

- Building happens in `~/.gradientlab-build`, not in this folder. The NDI library won't compile in a path with spaces or brackets (this repo is in "Dropbox (Personal)"), and this keeps the 300 MB of `node_modules` out of Dropbox. Only the .dmg is copied back to `desktop/dist/` (git-ignored).
- The installer is for **Apple silicon** Macs. Intel Macs and Windows would each need a build of the NDI module made on that platform.
- The app is **ad-hoc signed**, not signed with an Apple Developer ID, so people approve it once in Privacy & Security (see `INSTALL.md`). With a paid Apple developer account ($99/year) it could be signed and notarized, which removes that step and allows silent auto-updates.
- Projects in the desktop app are stored in the app itself, separate from the browser. Use **Export project file** / **Import project file** on the main menu to move them between the two.
