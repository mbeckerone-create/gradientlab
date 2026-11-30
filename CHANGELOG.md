# Changelog

Gradient Lab uses [semantic versioning](https://semver.org): **major.minor.patch**.

- **Major:** saved documents or presets from an older version no longer open the same way.
- **Minor:** new features or a visible change to the interface.
- **Patch:** fixes and small tweaks, with nothing new to learn.

The version lives in `VERSION`. `bash build.sh` stamps it into the app, which shows it in Settings. To start a new version, run `bash tools/bump.sh patch|minor|major` and then fill in its notes below.

## 1.16.0 · 2026-11-30

- **Text and texture layers** above the gradient. The new **T+** button at the top of the Layers panel adds **Text**, a **Word grid** or a **Texture**. Layers list above the points, top of the list is the top of the stack, and each has an eye and a ⋯ menu (Duplicate, Move up and down, Hide, Delete).
- **Text layers:**
  - Type in the layer settings. Choose the font, weight, italic and all caps, then set size, tracking, line height, alignment, colour and an outline.
  - Drag the text on the canvas to move it, and drag the round handle above it to rotate (Shift snaps). Position and rotation are also in the settings.
  - Fonts: the ones on your Mac, Geist, 12 Google Fonts (Anton, Bebas Neue, Inter, Playfair Display and more; these need internet the first time), and fonts you import.
- **Word grid:** words repeated in rows across the canvas, like kinetic type.
  - Put one word per line; the grid repeats them along every row.
  - **Fill the canvas**, or set a fixed number of rows and columns. Column and row gaps set the spacing.
  - **Row offset** staggers the rows. **Word shift per row** changes which word starts each row.
  - **Alternate** (checkerboard, every other row or column) makes every other word outlined, a second colour, faded or hidden.
  - **Fade outer rows** fades towards the top and bottom.
  - **Scroll in Motion** slides the rows a whole number of loops per clip (forwards or reversed), with rows going opposite ways if you like. The loop stays seamless.
- **Blend modes and alpha key on every layer:**
  - Normal, Multiply, Screen, Overlay, Soft light, Hard light, Darken, Lighten, Colour dodge, Colour burn, Add, Difference and Exclusion, plus Opacity.
  - **Alpha key** turns a layer into a stencil. **Show below inside this layer** keeps the gradient (and the layers under it) only inside the letters. With a transparent backdrop that's an alpha-keyed title for NDI and ProPresenter. **Cut this layer out of below** punches the letters out instead.
- **Texture layers:** built-in Paper, Linen, Concrete and Speckle, or **Import an image…** of your own. They tile across the canvas, with scale, rotation, contrast and invert. Soft light, Overlay and Multiply suit them best.
- **Font importer** in Settings › Fonts (.ttf, .otf, .woff, .woff2), or from a text layer's font menu. Imported fonts and textures stay in this browser and work offline.
- Exported project files now carry the imported fonts and textures their layers use, so a project opens the same on another computer.
- Layers show in the Output window, NDI, stills and video. In SVG they're part of the baked image layer.

## 1.15.0 · 2026-11-30

- **Palette from an image:** the Palette Maker has a new **Image** tab.
  - Choose a picture, drop one anywhere on the Palette Maker, or paste one (⌘V).
  - **Main colours** finds the picture's dominant colours. You can order them dark to light, by hue or by how much of the picture they cover, and **Favour vivid colours** keeps bright accents from being drowned out by large dull areas.
  - **Along a line** samples colours in order between two handles you drag on the picture, so you get a gradient that follows the image. Press and drag anywhere on the picture to draw a new line.
  - Dots on the picture show where each colour came from. The − and + buttons set how many colours you get.
  - The picture stays on your computer and isn't saved; the palette is.
- **Faster keyframing in Motion:** select a point and press **K** (or the ◆ button on the canvas toolbar, or **Add keyframe** in Point settings). It keys the point where it is, then moves the playhead ahead, so you can go K, move the point, K, move the point…
  - **Then jump ahead** sets how far the playhead moves after each key: stay, ½ s, 1 s, 2 s or 5 s.
  - ‹ and › jump to the point's previous and next keyframe.
  - Pressing K outside Motion switches to Motion, and the keyframe timeline opens with the first key.
- **Shimmer effect** in Effects: a soft band of light sweeps across the image, like a glint on foil.
  - You can set its strength, angle, width, softness, spacing between sweeps and tint.
  - **Sparkle** adds twinkling specks inside the band. **Light areas only** keeps it off the dark parts.
  - In Motion it sweeps a whole number of times per clip, so loops stay seamless. In Still, Position places the band.
  - Glow picks up the shimmer, and it reaches the Output window and NDI like everything else.

## 1.14.0 · 2026-11-30

- **Output window:** the new **Output** button (top right) opens a clean live copy of the canvas, with no handles or panels.
  - It follows every edit and plays Motion loops in step with the editor.
  - Drag it to a projector and double-click for full screen. The cursor and hint hide when the mouse rests.
  - A green dot on the Output button shows when an output is connected.
- **Gradient Lab for Mac (desktop app)** with native **NDI output**, for ProPresenter and anything else that takes NDI:
  - **Output › Start NDI** sends the canvas as an NDI source called "Gradient Lab". You can pick the name, 720p, 1080p, 4K or the canvas size, and 24 to 60 fps.
  - A hidden backdrop sends an **alpha channel**, so the gradient can sit over other content.
  - The Output menu shows the sending status and how many receivers are watching, and the Output button's dot turns red while NDI is on.
  - It comes as a .dmg installer and checks GitHub for newer versions when it opens.
  - Build it with `bash tools/desktop.sh dist`. See `desktop/README.md` for how desktop updates work and `desktop/INSTALL.md` for the install steps.

## 1.13.0 · 2026-11-30

- **Canvas tabs** above the canvas, like documents in Photoshop:
  - Every project you open gets a tab, with its colour strip and name. Click a tab to switch, and **+** opens a new blank canvas at the same size.
  - Close a tab with its × or a middle-click. Closing only closes the tab; the project stays on the main menu.
  - Drag tabs to reorder them.
  - Each tab keeps its own undo history, and your open tabs come back when you relaunch.
  - Palette Maker projects show a Palette tag and open the Palette Maker.
- **Create Variant:** the Variant button at the top of the Layers panel makes a new version of your canvas.
  - Same colours, shapes, sizes and effects, with the points shuffled and nudged into new positions.
  - It's saved as its own project ("… variant 1", "… variant 2", …) and opens in a new tab, so press it a few times and compare.
- **Two new arrangements** in Arrange points and the Palettes window:
  - **Spiral:** a golden-angle spiral from the centre, big soft points inside and smaller ones outside.
  - **Grid:** an even grid with a little jitter, with the palette running corner to corner.

## 1.12.4 · 2026-11-30

- **Gradient tool:** pressing on a numbered point handle (or a grip or corner) moves it. Only empty canvas draws a new point.
- **Pen shapes:**
  - When the shape closes, its point moves to the middle of the shape, so the numbered handle no longer sits on top of the first corner.
  - Clicking the first corner now reliably closes the shape. A small centre dot was catching the click and adding an extra corner.
  - Esc on a shape you've only just started removes it, instead of leaving an empty point.

## 1.12.3 · 2026-11-30

- **Right-click a warp pin to delete it.** Undo brings it back.
- **Right-click a warp grid point** to put it back where it started.
- Hovering a pin or grid point shows these hints.

## 1.12.2 · 2026-11-30

- **Pen mode:**
  - Dragging on the canvas no longer pans it; the Hand tool and the middle mouse button still do.
  - Drag any corner you've placed to move it.
  - Once there are three corners, the first one is outlined, and clicking it closes the shape (Enter still works).

## 1.12.1 · 2026-11-30

- **Project menu:** each project on the main menu has a ⋯ menu in place of the trash button.
  - **Duplicate** makes a copy named "… copy" at the top of the list.
  - **Export project file** saves a `.gradientlab.json` file you can back up or share.
  - **Delete…** asks first, as before.
- **Import project file** on the main menu opens `.gradientlab.json` files (or a plain saved document).
  - One file opens straight away; several are added to the list.
  - A file that isn't a project gets a clear message.

## 1.12.0 · 2026-11-30

Built for bigger screens.

- **Resizable panels:** drag the inner edge of the layers panel or the settings panel to make it wider or narrower. Double-click the edge to reset it. Your sizes are remembered.
- **Layers on the right:** Settings › Layers panel › Right swaps the two side panels, with a smooth animation. Reset panel sizes is there too.
- **Point settings bar:** the bar between the layer list and the point controls now reads Point settings. Drag it down to show more layers, never fewer than eight. Double-click it to reset, or use the arrow keys when it has focus.
- **Delete projects:** on the main menu, every project row has a trash button.
  - **Select** in the list header lets you tick several projects (or Select all) and delete them together.
  - It always asks first and says it can't be undone.
  - The project you have open can be deleted too, and a blank project takes its place.
- **Handles fade when you leave the canvas:** two seconds after the mouse leaves, the point handles fade out slowly, and they come back as soon as you return. Turn it off in Settings › Canvas.

## 1.11.0 · 2026-11-30

- **Canvas toolbar** floating at the top of the canvas. Each tool has a one-key shortcut:
  - **Move (V):** drag points and grips, as before.
  - **Hand (H):** pan from anywhere, even on top of a point. The middle mouse button pans with any tool.
  - **Gradient (G):** press where the new point's centre goes and drag to size it. Shift keeps it round; Band takes its angle and width from the drag; a click without dragging makes a medium point.
    - One click picks the tool. Press and hold it, right-click it or click it again while it's active, and the shape list drops down below it: Ellipse, Box, Band, Polygon, Ring and Pen.
    - Pen starts a custom shape where you click. Keep clicking to add corners, then press Enter to close the shape.
  - **Transform (T):** a box around every point. Drag inside to move them all, drag a handle to scale from the opposite side (corners keep proportions unless you hold Shift), or drag the round handle to rotate (Shift snaps to 15°).
  - **Warp pins (W):** turns on Warp in pin mode. Click to drop a pin and drag it to push the gradient.
  - **Zoom (Z):** click to zoom in, Alt-click to zoom out.
- The custom-shape drawing bar sits below the toolbar so they never overlap.

## 1.10.0 · 2026-11-29

- **Keyframe timeline (Motion mode):**
  - Open it with Keyframes in the timeline bar or in the Motion tab. It shows a row per point, a ruler and a playhead.
  - ◆ (or double-clicking a track) sets a keyframe at the playhead. With auto-key on, moving a keyed point on the canvas or in Transform sets the next one.
  - Keyframes hold position, size, rotation and opacity. Drag a diamond to retime it (Shift snaps to whole seconds); Delete removes the selected one.
  - Each keyframe has its own ease to the next: Smooth, Linear, Ease in, Ease out, Spring, Bounce or Hold. Padding sets how long Smooth and the eases take, and Dampening sets how fast Spring settles. A small curve previews the ease.
  - Loop back to the first keyframe keeps the clip seamless.
  - Outside Motion, moving a keyed point moves its whole animation.
- **Browse palettes in the Colour tab:** Browse… opens a grid of every palette right in the panel, so the canvas stays in view.
  - Hovering a palette previews it on the canvas. Nothing changes until you click.
  - Clicking applies it to your points and keeps the grid open so you can try more. Undo steps back.
  - Search and a library picker (Favourites, Mine, WebGradients, uiGradients, Grabient) sit at the top, with stars to favourite.
  - Done returns to the Colour tab, and More… opens the full Palettes window.
- **Liquid effect** in the Effects tab. It folds the image into flowing, marbled ribbons.
  - Settings: Amount, Scale, Direction, Stretch, Detail and Shine (a soft glossy sheen along the folds).
  - New flow reshuffles the pattern.
  - In Motion it flows 1–4 whole cycles per clip, so loops stay seamless.
- **Bars effect** in the Effects tab. It slices the image into strips, with Bars count and Angle.
  - Mirror options: off, every other bar, inside each bar (about its centre line) or every bar.
  - Offset slides neighbouring bars opposite ways.
  - Gap, Gap darkness, Edge softness and Depth (a bevel) shape the strips.
  - Slide in Motion moves the bars back and forth, seamlessly.
- **Magnet slider** under Arrange points, next to Blend. It pulls Mesh points toward each other like metaballs: shapes stretch to reach their neighbours, form necks, then fuse into one blob. It plays in Motion and video exports. SVG export can't carry it.
- **New movements:** Wander, Breathe, Wave, Orbit and Spin, plus a Speed setting (1–4 cycles per clip). They all stay seamless.
- **Loop is now Clip:** the slider reads Clip length.
- **Layers list:** room for eight rows, then it scrolls, so the panel no longer jumps while you drag the Points slider.
  - Adding points selects the newest, which is the bottom layer.
  - Removing the selected point selects the new bottom layer.
  - Canvas stays pinned under the list.
- **Grips on all four sides:** width on the left and right, height on the top and bottom. Each resizes around the centre.
- **Click off to hide the transform:** clicking empty canvas fades the outline and grips but keeps the numbered handles. Clicking a layer or a handle brings them back.

## 1.9.1 · 2026-11-29

- The main menu's mesh picker has six tiles: Circle, Linear, Diagonal, Horizontal, Blank canvas and Mesh Library.
- Four corners, Spotlight, Aurora and Conic moved off the main menu. You'll still find them under Gradient styles in the Mesh Library.
- Horizon is renamed Horizontal.
- Projects open the same way every time, whether new or continued from the main menu:
  - The Gradient Maker opens on the Colour tab with the Wheel section open.
  - The selected point is folded and Arrange points is open.
  - The Palette Maker opens on its Wheel tab.
- New logo: a blue-to-orange gradient. It shows on the main menu, the Main menu button and the Palette Maker back button, and it is the browser-tab icon. To change it, replace `assets/logo-source.jpg` and run `bash tools/build-logo.sh`.

## 1.9.0 · 2026-11-29

- **Project files:**
  - Every project now autosaves as its own file.
  - The main menu lists **Recent projects** under Continue and Mesh Library, with name, type (Gradient Maker or Palette Maker) and when it was last opened. The list is newest first, five rows tall and scrolls for more.
  - Click a row to reopen it: palette projects open in the Palette Maker. Hover a row to delete it, which asks you to confirm.
- **Save button** in the top bar of both the Gradient Maker and the Palette Maker. Name the project and save it now; it also keeps autosaving.
- **Gradient styles** at the top of the Mesh Library: Circle (a true five-tone radial), Linear, Diagonal, Horizon, Four corners, Spotlight, Aurora and Conic. Any palette recolours them, and the 24 mesh presets are still there below.
- **New Ring shape,** which builds smooth radial gradients. It has a Ring width setting and exports to SVG.
- **Mesh picker on the main menu,** before Palette:
  - Circle is the default, and live thumbnails re-tint when you pick a palette.
  - Blank starts an empty canvas, and More… opens the whole Mesh Library to choose from.
  - With no palette, the mesh keeps its own colours.
- **Palette Maker:**
  - Bars is the default view and comes first; Wheel is the default tab and comes first.
  - The palette library sidebar collapses with a button in the top bar.
  - Export swatches moved to an Export button next to undo.

## 1.8.0 · 2026-11-29

- **Main menu:**
  - The title is centred, with a subtitle that changes each time it opens, cycling through 20 lines.
  - The cards are now **Gradient Maker** and **Palette Maker**, with names only.
  - Project settings has the **Seed** in its header, **Canvas size** as a collapsible section showing the current pick, and a **visual palette picker** (colour strips you click, by library, with search).
- **Main menu buttons:** the gradient page's logo button and the Palette Maker's back button both return to the main menu.
- **Palette Maker tabs:** under View and the colour bar count, choose **Graph** (the curves), **Wheel** (drag colours around an OKLCH wheel, with Adobe-style rules, spread and moods) or **Picker** (pick one colour and set it with a picker, hex code or sliders).
- **Live editing:** the Palette Maker preview, bars and swatches update while you drag a curve or a wheel dot, not just when you let go.
- **Rainbow order:** palette libraries are sorted by colour (red, orange, yellow, green, blue, purple, pink, then neutrals) in the Palettes browser, the Palette Maker sidebar and the main menu. Starred favourites stay on top.

## 1.7.0 · 2026-11-29

- **Welcome screen on every launch** with two choices:
  - **Start a gradient** pushes down a Project settings panel with canvas size, an optional seed (just a number, no Apply button) and an optional palette. No palette and no seed starts a blank canvas; a seed alone gives free colours; a palette colours the points.
  - **Start a palette** opens the Palette Maker.
  - **Continue** returns to your last project, and **Mesh Library** opens the presets.
- **Library is renamed Mesh Library,** since it holds mesh presets.
- **Dark and light mode toggle** (sun or moon) in the top bar and on the welcome screen. Your choice is saved in the browser and comes back on relaunch. Until you pick one, it follows your system setting.

## 1.6.0 · 2026-11-29

- Every section in the Layers panel, Colour tab and Effects tab folds open and closed, and most start closed. Motion and Vector sections fold too.
- Effects fold by name: click "Grain" to close it even while it is on. The switch only turns the effect on or off, and switching an effect on opens it. An effect that is off can still be opened to set it up.
- Layers panel order: the layer list, then a divider, then the selected point (Shape, Blend Mode, with Transform folded inside), with Arrange points at the bottom, closed.
- Palette Maker: a View switch at the top of the right column toggles Gradient and Bars. Bars mode animates the bars up to fill the preview while the gradient shrinks to a strip on top. There is one bar per keyframe.

## 1.5.0 · 2026-11-29

Works through `design/gradient-lab-todo.md`.

- **Point settings moved to the Layers panel.** Click a layer and the panel below shows that point: Shape and Blend Mode as inline drop-down rows, the shape's own options, and Transform, which starts closed. The Point tab is gone, so the right panel is Colour and Effects, plus Motion or Vector in those modes.
- **Canvas row lines up with the layers:** same swatch size, name aligned, and "BG" in the number column.
- **Points slider** under Arrange points (1–16). Pressing an arrangement presets it. Sliding right after an arrangement re-arranges at the new count; otherwise it adds or removes points.
- **Info blocks became "?" icons** across the app. Hover or focus one to read its text; tap it on touch screens.
- **Mix section removed.** Blend moved to Arrange points in the Layers panel, and Contrast moved into Global colour, which is now collapsible and starts closed.
- **Colour tab reordered:**
  - Colour source, then a point picker (‹ Point 3 of 7 ›), then a collapsible Colour section (Solid, Linear or Radial).
  - The colour, lightness, chroma and hue settings sit in a Settings sub-section that starts closed.
  - Palette is collapsible.
  - In Wheel mode the Wheel comes first, then Colour rule and Mood.
- **Palette Maker is now its own full-screen page,** opened from the Palettes menu, the Colour tab or Project Settings, with a back button to Gradient Lab.
  - Wide layout modelled on Grabient's editor.
  - A sidebar with every palette library, searchable and with favourites.
  - Swatch export: PNG, SVG, Adobe .ase, JSON, Copy CSS and Copy hex, at 5–13 steps.
- **Top bar:** Shuffle removed (it's in Project Settings, and R still works). The menu button now reads "Project Settings".

## 1.4.0 · 2026-11-29

- New Palette tab: a palette maker in the style of Grabient's editor.
  - Lightness, chroma and hue curves with draggable keyframes.
  - Lightness start and end, overall chroma, and hue with travel, each with a lock that Random respects.
  - A keyframe count from 2 to 8, Smooth or Linear curves, and Reverse.
  - Hex steps you can copy, Copy CSS, and Save to My palettes. The mesh updates as you edit.
- Palettes browser gains a Mine tab for palettes you've saved, with delete and favourites.
- Canvas is now the bottom row of the layer list. It can't be moved or deleted, and its eye makes the backdrop transparent. This replaces the Transparent backdrop toggle. Canvas size lives in the top bar, which now shows on phones too.
- The canvas size button in the top bar opens a new Project settings menu with three sections: Canvas size, Seed (Apply and Shuffle), and the active Palette (Browse and Edit). The Seed section left the left panel.
- The left panel's Backdrop section is gone. Set the backdrop colour from the Canvas layer's swatch. Dark stage moved back to the Colour tab's Palette section, where it applies.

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
