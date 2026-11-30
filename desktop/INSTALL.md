### Install

1. Download **Gradient-Lab-…-arm64.dmg** (for Macs with Apple silicon: M1 or newer).
2. Open it and drag **Gradient Lab** onto **Applications**.
3. The first time, open it from Applications. macOS will say it can't check the app for malicious software, because it isn't signed with a paid Apple developer certificate. Click **Done**, then go to **System Settings › Privacy & Security**, scroll down, and click **Open Anyway** next to Gradient Lab. You only do this once.
4. When macOS asks whether Gradient Lab may find devices on your local network, click **Allow**. NDI needs it.

To update, download the newer .dmg and drag it over the old one in Applications. Your projects stay. The app checks for new versions when it opens, and under **Gradient Lab › Check for Updates…**.

### Send it to ProPresenter

1. In Gradient Lab, click **Output** (top right) and then **Start NDI**. The menu bar's **Output › Start NDI** (⇧⌘N) does the same.
2. In ProPresenter, add a live video input and choose the NDI source called **Gradient Lab** (it may show as *YOUR-MAC (Gradient Lab)*). Put it on a slide or in a look.
3. Keep editing in Gradient Lab. The screen follows every change and plays Motion loops live.

- **Resolution and frame rate** are in the same Output menu (720p, 1080p, 4K or the canvas size; 24 to 60 fps).
- **Transparency:** hide the canvas backdrop (the eye on the Canvas layer) and the NDI feed carries an alpha channel, so you can layer the gradient over other content.
- **No NDI?** **Open output window** shows a clean full-screen copy you can put on a second display.

NDI® is a registered trademark of Vizrt NDI AB. https://ndi.video
