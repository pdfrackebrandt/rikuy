// Verifies Installable Rikuy Phase 1 (I1):
// - PWA manifest schema, icons, file_handlers, shortcuts, and HTML/SW wiring
// - beforeinstallprompt / appinstalled lifecycle in src/pwa.js
// - Isolated Tauri 2 desktop/ starter scaffold (tauri.conf.json, Cargo.toml, capabilities)
// - Architecture plan docs/handoff/INSTALLABLE-PLAN.md
// Runs in npm test both before and after npm run build (validates dist/ when present).
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { manifest } from '../build/app.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const R = (...p) => path.join(ROOT, ...p);
const PNG_MAGIC = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

let passed = 0;
function check(name, fn) {
  fn();
  passed++;
}

function assertValidManifest(man, iconRoot) {
  assert.equal(man.id, './', 'manifest id');
  assert.equal(man.name, 'Rikuy');
  assert.equal(man.short_name, 'Rikuy');
  assert.ok(typeof man.description === 'string' && man.description.length > 20, 'manifest description');
  assert.equal(man.start_url, './');
  assert.equal(man.scope, './');
  assert.equal(man.display, 'standalone');
  assert.match(man.background_color, /^#[0-9a-fA-F]{6}$/);
  assert.match(man.theme_color, /^#[0-9a-fA-F]{6}$/);
  assert.ok(Array.isArray(man.categories) && man.categories.includes('productivity'), 'manifest categories');
  assert.ok(Array.isArray(man.shortcuts) && man.shortcuts.length >= 1, 'manifest shortcuts');
  for (const sc of man.shortcuts) {
    assert.ok(sc.name && sc.url && sc.url.startsWith('./'), 'shortcut in scope');
  }

  // Icons: 192x192, 512x512, and maskable 512x512
  assert.ok(Array.isArray(man.icons) && man.icons.length >= 3, 'manifest icons');
  const sizes = new Set(man.icons.map((i) => i.sizes));
  assert.ok(sizes.has('192x192'), '192x192 icon');
  assert.ok(sizes.has('512x512'), '512x512 icon');
  assert.ok(man.icons.some((i) => i.purpose && i.purpose.includes('maskable')), 'maskable icon');
  for (const icon of man.icons) {
    const file = path.join(iconRoot, path.basename(icon.src));
    assert.ok(fs.existsSync(file), 'icon file exists: ' + file);
    const head = fs.readFileSync(file).subarray(0, 8);
    assert.ok(head.equals(PNG_MAGIC), 'icon is valid PNG: ' + file);
  }

  // File handlers: .tex, .bib, .zip, .docx
  assert.ok(Array.isArray(man.file_handlers) && man.file_handlers.length >= 1, 'file_handlers');
  const exts = new Set();
  for (const h of man.file_handlers) {
    assert.equal(h.action, './');
    for (const list of Object.values(h.accept || {})) {
      for (const e of list) exts.add(e);
    }
  }
  for (const need of ['.tex', '.bib', '.zip', '.docx']) {
    assert.ok(exts.has(need), 'file_handler accepts ' + need);
  }
  assert.ok(man.launch_handler && Array.isArray(man.launch_handler.client_mode), 'launch_handler');
  assert.ok(man.share_target && man.share_target.action === './share-target', 'share_target');
}

// 1. Source manifest() and build/icons/
check('build/app.mjs manifest() schema and build/icons/*.png', () => {
  assertValidManifest(manifest(), R('build/icons'));
  for (const extra of ['favicon-32.png', 'apple-touch-icon.png']) {
    const p = R('build/icons', extra);
    assert.ok(fs.existsSync(p), extra + ' exists');
    assert.ok(fs.readFileSync(p).subarray(0, 8).equals(PNG_MAGIC), extra + ' is PNG');
  }
});

// 2. PWA install prompt wiring in src/pwa.js and src/ui/fileview.js
check('src/pwa.js handles beforeinstallprompt and appinstalled', () => {
  const pwa = fs.readFileSync(R('src/pwa.js'), 'utf8');
  assert.ok(pwa.includes("beforeinstallprompt"), 'listens for beforeinstallprompt');
  assert.ok(pwa.includes("appinstalled"), 'listens for appinstalled');
  assert.ok(pwa.includes("export async function promptInstall"), 'exports promptInstall');
  const fv = fs.readFileSync(R('src/ui/fileview.js'), 'utf8');
  assert.ok(fv.includes("app.canInstall"), 'File backstage hooks app.canInstall');
  assert.ok(fv.includes("__RIKUY_APP__"), 'File backstage guards install hook behind __RIKUY_APP__');
});

// 3. Tauri 2 desktop/ scaffold validity and isolation
check('desktop/src-tauri/tauri.conf.json is valid Tauri 2 config', () => {
  const pkg = JSON.parse(fs.readFileSync(R('package.json'), 'utf8'));
  const confPath = R('desktop/src-tauri/tauri.conf.json');
  const conf = JSON.parse(fs.readFileSync(confPath, 'utf8'));
  assert.equal(conf.productName, 'Rikuy');
  assert.equal(conf.version, pkg.version, 'desktop version matches package.json');
  assert.equal(conf.identifier, 'pe.rackebrandt.rikuy');
  assert.equal(conf.build.frontendDist, '../../dist');
  assert.ok(Array.isArray(conf.app.windows) && conf.app.windows.length >= 1, 'main window defined');
  const assocExts = new Set((conf.bundle.fileAssociations || []).flatMap((a) => a.ext || []));
  for (const ext of ['tex', 'bib', 'docx']) {
    assert.ok(assocExts.has(ext), 'Tauri file association for .' + ext);
  }
  for (const ic of conf.bundle.icon || []) {
    const resolved = path.resolve(path.dirname(confPath), ic);
    assert.ok(fs.existsSync(resolved), 'Tauri bundle icon exists: ' + ic);
  }
});

check('desktop/src-tauri/capabilities/default.json and Rust files are valid & isolated', () => {
  const cap = JSON.parse(fs.readFileSync(R('desktop/src-tauri/capabilities/default.json'), 'utf8'));
  assert.equal(cap.identifier, 'default');
  assert.ok(Array.isArray(cap.windows) && cap.windows.includes('main'));
  assert.ok(Array.isArray(cap.permissions) && cap.permissions.includes('core:default'));

  const desktopCargo = fs.readFileSync(R('desktop/src-tauri/Cargo.toml'), 'utf8');
  assert.ok(desktopCargo.includes('[workspace]'), 'desktop Cargo.toml declares standalone [workspace]');
  assert.ok(desktopCargo.includes('tauri = { version = "2"'), 'targets Tauri 2');

  const rustCargo = fs.readFileSync(R('rust/Cargo.toml'), 'utf8');
  assert.ok(!rustCargo.includes('desktop'), 'rust/Cargo.toml does not pull in desktop/');

  for (const rel of ['desktop/README.md', 'desktop/src-tauri/build.rs', 'desktop/src-tauri/src/main.rs', 'desktop/src-tauri/src/lib.rs']) {
    assert.ok(fs.existsSync(R(rel)), rel + ' exists');
  }
});

// 4. Architecture plan doc
check('docs/handoff/INSTALLABLE-PLAN.md exists and covers milestones I1–I5', () => {
  const doc = fs.readFileSync(R('docs/handoff/INSTALLABLE-PLAN.md'), 'utf8');
  for (const m of ['Milestone I1', 'Milestone I2', 'Milestone I3', 'Milestone I4', 'Milestone I5', 'Tauri 2']) {
    assert.ok(doc.includes(m), 'INSTALLABLE-PLAN.md mentions ' + m);
  }
});

// 5. Built dist/ verification (runs whenever dist/ exists, e.g. after npm run build)
if (fs.existsSync(R('dist/manifest.webmanifest'))) {
  check('dist/manifest.webmanifest, icons, index.html, sw.js, and desktop isolation', () => {
    const builtMan = JSON.parse(fs.readFileSync(R('dist/manifest.webmanifest'), 'utf8'));
    assertValidManifest(builtMan, R('dist/icons'));

    const indexHtml = fs.readFileSync(R('dist/index.html'), 'utf8');
    assert.ok(indexHtml.includes('<link rel="manifest" href="manifest.webmanifest"'), 'index.html links manifest');
    assert.ok(indexHtml.includes('<link rel="apple-touch-icon" href="icons/apple-touch-icon.png">'), 'index.html links apple-touch-icon');
    assert.ok(indexHtml.includes('name="theme-color"'), 'index.html sets theme-color');
    assert.ok(indexHtml.includes('id="b-install"'), 'index.html has hidden #b-install button');

    const sw = fs.readFileSync(R('dist/sw.js'), 'utf8');
    assert.ok(sw.includes('"manifest.webmanifest"'), 'sw.js precaches manifest.webmanifest');
    assert.ok(sw.includes('"icons/icon-192.png"'), 'sw.js precaches icon-192.png');
    assert.ok(sw.includes('"icons/icon-512.png"'), 'sw.js precaches icon-512.png');

    assert.ok(!fs.existsSync(R('dist/desktop')), 'desktop/ is not copied into dist/');
  });
}

console.log(`installable.test.mjs: ${passed}/${passed} passed`);
