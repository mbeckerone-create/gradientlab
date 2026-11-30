// Copies the built web app (index.html, favicon) into the desktop build and makes it work offline:
// the two video muxer scripts are saved next to it instead of loading from the CDN.
// usage: node desktop/sync-app.js <repo root> <build app dir>
const fs = require('fs'), path = require('path');
const [root, out] = process.argv.slice(2);
(async () => {
  fs.mkdirSync(path.join(out, 'vendor'), { recursive: true });
  let html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  const re = /<script src="(https:\/\/cdn\.jsdelivr\.net\/npm\/([^"]+?)\/build\/([^"\/]+\.js))"><\/script>/g;
  const found = [...html.matchAll(re)];
  for (const [tag, url, pkg, file] of found) {
    const local = 'vendor/' + pkg.replace(/[^\w.@-]+/g, '_') + '-' + file;
    const dest = path.join(out, local);
    if (!fs.existsSync(dest)) {
      const r = await fetch(url);
      if (!r.ok) throw new Error(`Could not fetch ${url} (${r.status})`);
      fs.writeFileSync(dest, Buffer.from(await r.arrayBuffer()));
      console.log('  saved', local);
    }
    html = html.replace(tag, `<script src="${local}"></script>`);
  }
  fs.writeFileSync(path.join(out, 'index.html'), html);
  fs.copyFileSync(path.join(root, 'favicon.png'), path.join(out, 'favicon.png'));
  console.log(`  app copied (${found.length} scripts made local)`);
})().catch(e => { console.error(e.message || e); process.exit(1); });
