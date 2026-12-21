// Verifies Installable Rikuy Phases 1–3 (I1 + I2 + I3 + I4 packaging foundations):
// - PWA manifest schema, icons, file_handlers, shortcuts, and HTML/SW wiring
// - beforeinstallprompt / appinstalled lifecycle in src/pwa.js
// - Thin desktop platform adapter src/platform.js (browser fallback + mocked __TAURI_INTERNALS__)
// - Isolated Tauri 2 desktop/ backend (Cargo.toml, capabilities, lib.rs, tex.rs, watch.rs, git.rs)
// - Desktop release workflow .github/workflows/desktop.yml & packaging manifests (Homebrew, Winget)
// - Architecture plan docs/handoff/INSTALLABLE-PLAN.md & desktop/README.md
// - Built dist/ verification and RIKUY_SHARE=1 build isolation when present
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { manifest } from '../build/app.mjs';
import {
  isDesktop,
  invokeDesktop,
  getDesktopInfo,
  takePendingOpenFiles,
  openLocalFolder,
  saveLocalFile,
  setWindowTitle,
  detectSystemTex,
  compileNativeTex,
  watchProjectDir,
  unwatchProjectDir,
  onProjectChanged,
  nativeGit,
  initDesktop,
} from '../src/platform.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const R = (...p) => path.join(ROOT, ...p);
const PNG_MAGIC = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

let passed = 0;
async function check(name, fn) {
  await fn();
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
await check('build/app.mjs manifest() schema and build/icons/*.png', () => {
  assertValidManifest(manifest(), R('build/icons'));
  for (const extra of ['favicon-32.png', 'apple-touch-icon.png']) {
    const p = R('build/icons', extra);
    assert.ok(fs.existsSync(p), extra + ' exists');
    assert.ok(fs.readFileSync(p).subarray(0, 8).equals(PNG_MAGIC), extra + ' is PNG');
  }
});

// 2. PWA install prompt & desktop hooks in src/pwa.js, src/app.js, src/ui/fileview.js
await check('src/pwa.js, src/app.js, and src/ui/fileview.js guard install & desktop hooks behind __RIKUY_APP__', () => {
  const pwa = fs.readFileSync(R('src/pwa.js'), 'utf8');
  assert.ok(pwa.includes('beforeinstallprompt'), 'listens for beforeinstallprompt');
  assert.ok(pwa.includes('appinstalled'), 'listens for appinstalled');
  assert.ok(pwa.includes('export async function promptInstall'), 'exports promptInstall');

  const fv = fs.readFileSync(R('src/ui/fileview.js'), 'utf8');
  assert.ok(fv.includes('app.canInstall'), 'File backstage hooks app.canInstall');
  assert.ok(fv.includes('__RIKUY_APP__'), 'File backstage guards install hook behind __RIKUY_APP__');
  assert.ok(fv.includes('isDesktop()'), 'File backstage checks isDesktop() for Open local folder');
  assert.ok(fv.includes('rf-open-folder'), 'File backstage defines #rf-open-folder');

  const appSrc = fs.readFileSync(R('src/app.js'), 'utf8');
  assert.ok(appSrc.includes("import { initDesktop } from './platform.js'"), 'src/app.js imports initDesktop');
  assert.ok(appSrc.includes('if (__RIKUY_APP__) await initDesktop(this);'), 'src/app.js guards initDesktop behind __RIKUY_APP__');
});

// 3. src/platform.js browser fallback behavior (I2 + I3)
await check('src/platform.js is a clean no-op in browser/PWA environments', async () => {
  const browserWin = {};
  assert.equal(isDesktop(browserWin), false);
  assert.equal(await invokeDesktop('rikuy_desktop_info', {}, browserWin), null);
  assert.equal(await getDesktopInfo(browserWin), null);
  assert.deepEqual(await takePendingOpenFiles(browserWin), []);
  assert.equal(await openLocalFolder(browserWin), null);
  assert.equal(await saveLocalFile('hello', { path: '/tmp/a.tex' }, browserWin), null);
  assert.equal(await setWindowTitle('Paper', true, browserWin), false);
  const tex = await detectSystemTex(browserWin);
  assert.equal(tex.available, false);
  assert.equal(tex.pdflatex, null);

  // I3 browser fallbacks
  const compiled = await compileNativeTex({ projectDir: '/tmp/p', mainFile: 'main.tex' }, browserWin);
  assert.equal(compiled.available, false);
  assert.equal(compiled.ok, false);
  assert.equal(compiled.pdfBase64, null);

  const watchRes = await watchProjectDir('/tmp/p', browserWin);
  assert.equal(watchRes.available, false);
  assert.equal(watchRes.watching, false);

  const unwatchRes = await unwatchProjectDir(browserWin);
  assert.equal(unwatchRes.available, false);
  assert.equal(unwatchRes.watching, false);

  const unsub = await onProjectChanged(() => {}, browserWin);
  assert.equal(typeof unsub, 'function');
  unsub();

  assert.equal((await nativeGit.status('/tmp/p', browserWin)).available, false);
  assert.equal((await nativeGit.diff('/tmp/p', {}, browserWin)).available, false);
  assert.equal((await nativeGit.commit('/tmp/p', 'msg', {}, browserWin)).available, false);
  assert.equal((await nativeGit.pull('/tmp/p', {}, browserWin)).available, false);
  assert.equal((await nativeGit.push('/tmp/p', {}, browserWin)).available, false);

  assert.equal(await initDesktop({}, browserWin), null);
});

// 4. src/platform.js mocked __TAURI_INTERNALS__ IPC behavior (I2 + I3)
await check('src/platform.js drives Tauri 2 IPC commands and events (I2 + I3)', async () => {
  const calls = [];
  const callbacks = new Map();
  let nextCbId = 1;
  let nextEvId = 100;
  const listeners = new Map();

  const mockWin = {
    __TAURI_INTERNALS__: {
      transformCallback(fn) {
        const id = nextCbId++;
        callbacks.set(id, fn);
        return id;
      },
      async invoke(cmd, args = {}) {
        calls.push([cmd, args]);
        if (cmd === 'rikuy_desktop_info') return { version: '0.26.0', platform: 'macos', arch: 'aarch64' };
        if (cmd === 'plugin:event|listen') {
          const evId = nextEvId++;
          listeners.set(args.event, { evId, cb: callbacks.get(args.handler) });
          return evId;
        }
        if (cmd === 'plugin:event|unlisten') {
          listeners.delete(args.event);
          return null;
        }
        if (cmd === 'take_pending_open_files') return ['/Users/pedro/paper/main.tex'];
        if (cmd === 'read_text_file') return '\\documentclass{article}\\begin{document}Hi\\end{document}';
        if (cmd === 'read_binary_file') return Buffer.from('PK\x03\x04').toString('base64');
        if (cmd === 'pick_project_dir') return '/Users/pedro/paper';
        if (cmd === 'read_project_dir') {
          return {
            root: '/Users/pedro/paper',
            name: 'paper',
            truncated: false,
            files: [
              { path: 'main.tex', size: 52, is_text: true, content: '\\documentclass{article}\\begin{document}Hi\\end{document}', base64: null },
              { path: 'figs/plot.png', size: 4, is_text: false, content: null, base64: Buffer.from([0x89, 0x50, 0x4e, 0x47]).toString('base64') },
            ],
          };
        }
        if (cmd === 'pick_save_file') return '/Users/pedro/paper/saved.tex';
        if (cmd === 'write_text_file_atomic') return null;
        if (cmd === 'set_window_dirty_title') return null;
        if (cmd === 'detect_system_tex') {
          return { available: true, pdflatex: '/Library/TeX/texbin/pdflatex', xelatex: null, lualatex: null, bibtex: '/Library/TeX/texbin/bibtex', biber: null, searched: ['/Library/TeX/texbin'] };
        }
        if (cmd === 'compile_native_tex') {
          return {
            available: true,
            ok: true,
            pdfBase64: Buffer.from('%PDF-1.7').toString('base64'),
            log: 'Output written on main.pdf (1 page).',
            synctexPath: '/Users/pedro/paper/main.synctex.gz',
            engine: args.engine || 'pdflatex',
            elapsedMs: 142,
            timedOut: false,
            exitCode: 0,
          };
        }
        if (cmd === 'watch_project_dir') return args.root;
        if (cmd === 'unwatch_project_dir') return null;
        if (cmd === 'git_status') {
          return {
            available: true,
            ok: true,
            isRepo: true,
            branch: 'main',
            ahead: 1,
            behind: 0,
            entries: [{ path: 'main.tex', index: ' ', worktree: 'M' }],
            raw: '## main...origin/main [ahead 1]\n M main.tex\n',
            error: null,
          };
        }
        if (cmd === 'git_diff') {
          return { available: true, ok: true, diff: '@@ -1 +1 @@\n-old\n+new\n', error: null };
        }
        if (cmd === 'git_commit') {
          return { available: true, ok: true, stdout: '[main abc1234] update paper\n', stderr: '', exitCode: 0, error: null };
        }
        if (cmd === 'git_pull') {
          return { available: true, ok: true, stdout: 'Already up to date.\n', stderr: '', exitCode: 0, error: null };
        }
        if (cmd === 'git_push') {
          return { available: true, ok: true, stdout: '', stderr: 'To github.com:user/paper.git\n', exitCode: 0, error: null };
        }
        throw new Error('Unexpected IPC command: ' + cmd);
      },
    },
  };

  assert.equal(isDesktop(mockWin), true);
  const info = await getDesktopInfo(mockWin);
  assert.equal(info.platform, 'macos');

  const openedBatches = [];
  const mockApp = {
    async openFiles(files) {
      openedBatches.push(files);
    },
  };

  const handle = await initDesktop(mockApp, mockWin);
  assert.ok(handle && typeof handle.unlisten === 'function');
  assert.equal(mockApp.isDesktop, true);
  assert.equal(openedBatches.length, 1, 'drains pending open files on startup');
  assert.equal(openedBatches[0][0].name, 'main.tex');
  assert.equal(mockApp._desktopFilePath, '/Users/pedro/paper/main.tex');

  // Simulate OS emitting rikuy://open-file for a .zip
  const evListener = listeners.get('rikuy://open-file');
  assert.ok(evListener && typeof evListener.cb === 'function', 'subscribed to rikuy://open-file');
  evListener.cb({ payload: ['/Users/pedro/paper/archive.zip'] });
  await new Promise((r) => setTimeout(r, 10));
  assert.equal(openedBatches.length, 2, 'handles live rikuy://open-file event');
  assert.equal(openedBatches[1][0].name, 'archive.zip');

  // Open local folder
  const listing = await mockApp.openLocalFolder();
  assert.equal(listing.name, 'paper');
  assert.equal(openedBatches.length, 3, 'openLocalFolder feeds folder files into app.openFiles');
  assert.equal(openedBatches[2].length, 2);
  assert.equal(openedBatches[2][0].webkitRelativePath, 'paper/main.tex');
  assert.equal(openedBatches[2][1].webkitRelativePath, 'paper/figs/plot.png');

  // Save file via picker + atomic write
  const saved = await mockApp.saveLocalFile('% updated', { defaultName: 'main.tex' });
  assert.deepEqual(saved, { path: '/Users/pedro/paper/saved.tex', saved: true });
  assert.ok(calls.some(([c, a]) => c === 'write_text_file_atomic' && a.path === '/Users/pedro/paper/saved.tex' && a.content === '% updated'));

  // Window dirty title
  assert.equal(await setWindowTitle('Thesis', true, mockWin), true);
  assert.ok(calls.some(([c, a]) => c === 'set_window_dirty_title' && a.title === 'Thesis' && a.dirty === true));

  // System TeX probe + native compilation (default allowShellEscape: false)
  const tex = await mockApp.detectSystemTex();
  assert.equal(tex.available, true);
  assert.equal(tex.pdflatex, '/Library/TeX/texbin/pdflatex');

  const compiled = await mockApp.compileNativeTex({
    projectDir: '/Users/pedro/paper',
    mainFile: 'main.tex',
    engine: 'pdflatex',
  });
  assert.equal(compiled.ok, true);
  assert.equal(compiled.engine, 'pdflatex');
  assert.equal(compiled.synctexPath, '/Users/pedro/paper/main.synctex.gz');
  assert.ok(calls.some(([c, a]) => c === 'compile_native_tex' && a.allowShellEscape === false && a.runBib === true));

  // Local project watcher + rikuy://project-changed event
  const watched = await mockApp.watchProjectDir('/Users/pedro/paper');
  assert.deepEqual(watched, { available: true, watching: true, root: '/Users/pedro/paper' });

  const changedEvents = [];
  const unsubChanged = await mockApp.onProjectChanged((ev) => changedEvents.push(ev));
  const changeListener = listeners.get('rikuy://project-changed');
  assert.ok(changeListener && typeof changeListener.cb === 'function', 'subscribed to rikuy://project-changed');
  changeListener.cb({ payload: { root: '/Users/pedro/paper', paths: ['main.tex', 'refs.bib'], kind: 'modify' } });
  assert.equal(changedEvents.length, 1);
  assert.deepEqual(changedEvents[0].paths, ['main.tex', 'refs.bib']);

  await unsubChanged();
  assert.equal(listeners.has('rikuy://project-changed'), false);
  const unwatched = await mockApp.unwatchProjectDir();
  assert.deepEqual(unwatched, { available: true, watching: false });

  // Native Git commands
  const st = await mockApp.nativeGit.status('/Users/pedro/paper');
  assert.equal(st.ok, true);
  assert.equal(st.branch, 'main');
  assert.equal(st.ahead, 1);
  assert.equal(st.entries[0].path, 'main.tex');

  const df = await mockApp.nativeGit.diff('/Users/pedro/paper', { path: 'main.tex', staged: false });
  assert.equal(df.ok, true);
  assert.ok(df.diff.includes('+new'));

  const cm = await mockApp.nativeGit.commit('/Users/pedro/paper', 'update paper', { paths: ['main.tex'] });
  assert.equal(cm.ok, true);
  assert.ok(calls.some(([c, a]) => c === 'git_commit' && a.message === 'update paper' && a.paths[0] === 'main.tex'));

  const pl = await mockApp.nativeGit.pull('/Users/pedro/paper', { remote: 'origin', branch: 'main' });
  assert.equal(pl.ok, true);

  const ps = await mockApp.nativeGit.push('/Users/pedro/paper', { remote: 'origin', branch: 'main' });
  assert.equal(ps.ok, true);

  await handle.unlisten();
  assert.equal(listeners.has('rikuy://open-file'), false);
});

// 5. Tauri 2 desktop/ backend config, capabilities, Cargo.toml, lib.rs, tex.rs, watch.rs, git.rs
await check('desktop/src-tauri/tauri.conf.json is valid Tauri 2 config', () => {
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

await check('desktop/src-tauri/Cargo.toml, capabilities/default.json, and Rust modules wire I2 & I3 safely', () => {
  const cap = JSON.parse(fs.readFileSync(R('desktop/src-tauri/capabilities/default.json'), 'utf8'));
  assert.equal(cap.identifier, 'default');
  assert.ok(Array.isArray(cap.windows) && cap.windows.includes('main'));
  for (const perm of ['core:default', 'core:event:default', 'core:window:allow-set-title', 'dialog:allow-open', 'dialog:allow-save', 'fs:default', 'opener:default']) {
    assert.ok(cap.permissions.includes(perm), 'capability includes ' + perm);
  }
  assert.ok(!JSON.stringify(cap).includes('**/*'), 'capability does not grant wildcard fs scope');

  const desktopCargo = fs.readFileSync(R('desktop/src-tauri/Cargo.toml'), 'utf8');
  assert.ok(desktopCargo.includes('[workspace]'), 'desktop Cargo.toml declares standalone [workspace]');
  assert.ok(desktopCargo.includes('tauri = { version = "2"'), 'targets Tauri 2');
  for (const dep of ['notify =', 'tauri-plugin-fs', 'tauri-plugin-dialog', 'tauri-plugin-single-instance', 'tauri-plugin-opener']) {
    assert.ok(desktopCargo.includes(dep), 'Cargo.toml wires ' + dep);
  }

  const rustCargo = fs.readFileSync(R('rust/Cargo.toml'), 'utf8');
  assert.ok(!rustCargo.includes('desktop'), 'rust/Cargo.toml does not pull in desktop/');

  const libRs = fs.readFileSync(R('desktop/src-tauri/src/lib.rs'), 'utf8');
  for (const symbol of [
    'mod tex;',
    'mod watch;',
    'mod git;',
    'rikuy://open-file',
    'RunEvent::Opened',
    'tauri_plugin_single_instance::init',
    'fn rikuy_desktop_info',
    'fn take_pending_open_files',
    'fn read_project_dir',
    'fn read_text_file',
    'fn read_binary_file',
    'fn write_text_file_atomic',
    'async fn pick_project_dir',
    'async fn pick_open_file',
    'async fn pick_save_file',
    'fn set_window_dirty_title',
    'fn detect_system_tex',
    'async fn compile_native_tex',
    'fn watch_project_dir',
    'fn unwatch_project_dir',
    'async fn git_status',
    'async fn git_diff',
    'async fn git_commit',
    'async fn git_pull',
    'async fn git_push',
  ]) {
    assert.ok(libRs.includes(symbol), 'lib.rs defines/uses ' + symbol);
  }

  // tex.rs security & correctness checks
  const texRs = fs.readFileSync(R('desktop/src-tauri/src/tex.rs'), 'utf8');
  assert.ok(texRs.includes('--no-shell-escape'), 'tex.rs enforces --no-shell-escape by default');
  assert.ok(texRs.includes('allow_shell_escape.unwrap_or(false)'), 'tex.rs defaults allow_shell_escape to false');
  assert.ok(texRs.includes('--interaction=nonstopmode'), 'tex.rs passes --interaction=nonstopmode');
  assert.ok(texRs.includes('--synctex=1'), 'tex.rs passes --synctex=1');
  assert.ok(texRs.includes('DEFAULT_TIMEOUT_MS: u64 = 60_000'), 'tex.rs enforces 60s default timeout');
  assert.ok(texRs.includes('biber') && texRs.includes('bibtex'), 'tex.rs supports optional bibtex/biber pass');

  // watch.rs filtering & event checks
  const watchRs = fs.readFileSync(R('desktop/src-tauri/src/watch.rs'), 'utf8');
  assert.ok(watchRs.includes('rikuy://project-changed'), 'watch.rs emits rikuy://project-changed');
  assert.ok(watchRs.includes('.rikuy-tmp-'), 'watch.rs ignores Rikuy atomic temp files');
  assert.ok(watchRs.includes('".git"'), 'watch.rs ignores .git directory');

  // git.rs safety checks: direct Command::new("git"), zero shell interpolation
  const gitRs = fs.readFileSync(R('desktop/src-tauri/src/git.rs'), 'utf8');
  assert.ok(gitRs.includes('Command::new("git")'), 'git.rs invokes git directly');
  assert.ok(gitRs.includes('GIT_TERMINAL_PROMPT'), 'git.rs disables interactive terminal prompts');
  assert.ok(gitRs.includes('"--"'), 'git.rs separates paths with --');
  for (const forbidden of ['sh -c', '/bin/sh', 'cmd /C', 'cmd /c', 'Command::new("sh")', 'Command::new("bash")', 'Command::new("cmd")', 'powershell']) {
    assert.ok(!gitRs.includes(forbidden), 'git.rs never uses shell interpolation: ' + forbidden);
  }

  for (const rel of [
    'desktop/README.md',
    'desktop/src-tauri/build.rs',
    'desktop/src-tauri/src/main.rs',
    'desktop/src-tauri/src/lib.rs',
    'desktop/src-tauri/src/tex.rs',
    'desktop/src-tauri/src/watch.rs',
    'desktop/src-tauri/src/git.rs',
  ]) {
    assert.ok(fs.existsSync(R(rel)), rel + ' exists');
  }
});

// 6. Packaging manifests (Homebrew Cask & Winget) match package.json version
await check('desktop/packaging/ Homebrew Cask and Winget manifests match package.json version', () => {
  const pkg = JSON.parse(fs.readFileSync(R('package.json'), 'utf8'));
  const cask = fs.readFileSync(R('desktop/packaging/homebrew/rikuy.rb'), 'utf8');
  assert.ok(cask.includes('cask "rikuy"'), 'Homebrew cask declares rikuy');
  assert.ok(cask.includes(`version "${pkg.version}"`), 'Homebrew cask version matches package.json');
  assert.ok(cask.includes('app "Rikuy.app"'), 'Homebrew cask installs Rikuy.app');

  const winget = fs.readFileSync(R('desktop/packaging/winget/PedroRackebrandt.Rikuy.yaml'), 'utf8');
  assert.ok(winget.includes('PackageIdentifier: PedroRackebrandt.Rikuy'), 'Winget manifest declares identifier');
  assert.ok(winget.includes(`PackageVersion: ${pkg.version}`), 'Winget manifest version matches package.json');
  assert.ok(winget.includes(`v${pkg.version}/Rikuy_${pkg.version}`), 'Winget installer URLs match package.json version');
});

// 7. Desktop release CI workflow (.github/workflows/desktop.yml)
await check('.github/workflows/desktop.yml triggers only on v* tags and workflow_dispatch with 3-OS matrix', () => {
  const wf = fs.readFileSync(R('.github/workflows/desktop.yml'), 'utf8');
  assert.ok(wf.includes("- 'v*'"), 'triggers on v* tags');
  assert.ok(wf.includes('workflow_dispatch:'), 'triggers on workflow_dispatch');
  assert.ok(!wf.includes('pull_request:'), 'does not trigger on pull_request');
  assert.ok(!wf.includes('branches:'), 'does not trigger on branch pushes');
  for (const need of ['macos-latest', 'windows-latest', 'ubuntu-22.04', 'npm run build', 'tauri-apps/tauri-action']) {
    assert.ok(wf.includes(need), 'desktop.yml includes ' + need);
  }
});

// 8. Architecture plan & desktop README
await check('docs/handoff/INSTALLABLE-PLAN.md and desktop/README.md document I2 & I3', () => {
  const doc = fs.readFileSync(R('docs/handoff/INSTALLABLE-PLAN.md'), 'utf8');
  for (const m of ['Milestone I1', 'Milestone I2', 'Milestone I3', 'Milestone I4', 'Milestone I5', 'Tauri 2', 'src/platform.js', 'compile_native_tex', 'watch_project_dir', 'git_status']) {
    assert.ok(doc.includes(m), 'INSTALLABLE-PLAN.md mentions ' + m);
  }
  const readme = fs.readFileSync(R('desktop/README.md'), 'utf8');
  assert.ok(readme.includes('desktop.yml'), 'desktop/README.md documents desktop.yml');
  assert.ok(readme.includes('cargo tauri build'), 'desktop/README.md documents cargo tauri build');
  assert.ok(readme.includes('compile_native_tex'), 'desktop/README.md documents compile_native_tex');
  assert.ok(readme.includes('desktop/packaging/homebrew/rikuy.rb'), 'desktop/README.md documents Homebrew cask');
});

// 9. Built dist/ verification (hosted build vs RIKUY_SHARE=1 artifact build)
if (fs.existsSync(R('dist/manifest.webmanifest'))) {
  await check('dist/manifest.webmanifest, icons, index.html, sw.js, and desktop isolation', () => {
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
} else if (fs.existsSync(R('dist/rikuy.html'))) {
  await check('RIKUY_SHARE=1 artifact build compiles out desktop platform adapter', () => {
    const html = fs.readFileSync(R('dist/rikuy.html'), 'utf8');
    assert.ok(!html.includes('rikuy://open-file'), 'RIKUY_SHARE build excludes rikuy://open-file');
    assert.ok(!html.includes('rikuy://project-changed'), 'RIKUY_SHARE build excludes rikuy://project-changed');
    assert.ok(!html.includes('take_pending_open_files'), 'RIKUY_SHARE build excludes take_pending_open_files');
    assert.ok(!html.includes('compile_native_tex'), 'RIKUY_SHARE build excludes compile_native_tex');
    assert.ok(!html.includes('watch_project_dir'), 'RIKUY_SHARE build excludes watch_project_dir');
    assert.ok(!html.includes('git_status'), 'RIKUY_SHARE build excludes git_status');
    assert.ok(!html.includes('__TAURI_INTERNALS__'), 'RIKUY_SHARE build excludes __TAURI_INTERNALS__');
    assert.ok(!fs.existsSync(R('dist/desktop')), 'desktop/ is not copied into dist/');
  });
}

console.log(`installable.test.mjs: ${passed}/${passed} passed`);
