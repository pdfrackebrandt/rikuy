// Thin runtime platform adapter for Rikuy's Tauri 2 desktop shell (Milestones I2 & I3).
// Compiled out of RIKUY_SHARE artifact builds via __RIKUY_APP__ guards at every call site,
// and a clean no-op/fallback when running in a normal browser or PWA.

const OPEN_FILE_EVENT = 'rikuy://open-file';
const PROJECT_CHANGED_EVENT = 'rikuy://project-changed';
const BINARY_EXT = /\.(zip|docx|png|jpe?g|gif|webp|pdf|eps)$/i;

const appEnabled = () => (typeof __RIKUY_APP__ === 'undefined' ? true : !!__RIKUY_APP__);

function resolveWin(win) {
  if (win !== undefined) return win;
  return typeof window !== 'undefined' ? window : null;
}

export function isDesktop(win) {
  if (!appEnabled()) return false;
  const w = resolveWin(win);
  return !!(w && w.__TAURI_INTERNALS__ && typeof w.__TAURI_INTERNALS__.invoke === 'function');
}

export async function invokeDesktop(cmd, args = {}, win) {
  if (!isDesktop(win)) return null;
  const w = resolveWin(win);
  return w.__TAURI_INTERNALS__.invoke(cmd, args);
}

export async function listenDesktop(event, handler, win) {
  if (!isDesktop(win) || typeof handler !== 'function') return () => {};
  const w = resolveWin(win);
  if (w.__TAURI__ && w.__TAURI__.event && typeof w.__TAURI__.event.listen === 'function') {
    return w.__TAURI__.event.listen(event, handler);
  }
  const internals = w.__TAURI_INTERNALS__;
  if (typeof internals.transformCallback !== 'function') return () => {};
  const cbId = internals.transformCallback((ev) => handler(ev));
  const eventId = await internals.invoke('plugin:event|listen', {
    event,
    target: { kind: 'Any' },
    handler: cbId,
  });
  return async () => {
    try {
      await internals.invoke('plugin:event|unlisten', { event, eventId });
    } catch (e) { /* window closing */ }
  };
}

export async function getDesktopInfo(win) {
  if (!isDesktop(win)) return null;
  return invokeDesktop('rikuy_desktop_info', {}, win);
}

export async function takePendingOpenFiles(win) {
  if (!isDesktop(win)) return [];
  const res = await invokeDesktop('take_pending_open_files', {}, win);
  return Array.isArray(res) ? res : [];
}

export async function openLocalFolder(win) {
  if (!isDesktop(win)) return null;
  const root = await invokeDesktop('pick_project_dir', {}, win);
  if (!root || typeof root !== 'string') return null;
  return invokeDesktop('read_project_dir', { root }, win);
}

export async function saveLocalFile(content, opts = {}, win) {
  if (!isDesktop(win)) return null;
  let target = opts && typeof opts.path === 'string' && opts.path ? opts.path : null;
  if (!target) {
    target = await invokeDesktop('pick_save_file', {
      defaultName: (opts && opts.defaultName) || null,
    }, win);
    if (!target) return null;
  }
  await invokeDesktop('write_text_file_atomic', { path: target, content: String(content ?? '') }, win);
  return { path: target, saved: true };
}

export async function setWindowTitle(title, dirty = false, win) {
  if (!isDesktop(win)) return false;
  await invokeDesktop('set_window_dirty_title', { title: String(title || 'Rikuy'), dirty: !!dirty }, win);
  return true;
}

export async function detectSystemTex(win) {
  if (!isDesktop(win)) {
    return { available: false, pdflatex: null, xelatex: null, lualatex: null, bibtex: null, biber: null, searched: [] };
  }
  const info = await invokeDesktop('detect_system_tex', {}, win);
  return info || { available: false, pdflatex: null, xelatex: null, lualatex: null, bibtex: null, biber: null, searched: [] };
}

export async function compileNativeTex(opts = {}, win) {
  const fallback = {
    available: false,
    ok: false,
    pdfBase64: null,
    log: '',
    synctexPath: null,
    engine: (opts && opts.engine) || null,
    elapsedMs: 0,
    timedOut: false,
    exitCode: null,
  };
  if (!isDesktop(win)) return fallback;
  const projectDir = opts && typeof opts.projectDir === 'string' ? opts.projectDir : '';
  const mainFile = opts && typeof opts.mainFile === 'string' ? opts.mainFile : '';
  if (!projectDir || !mainFile) return fallback;
  const res = await invokeDesktop('compile_native_tex', {
    projectDir,
    mainFile,
    engine: (opts && opts.engine) || null,
    allowShellEscape: !!(opts && opts.allowShellEscape),
    runBib: opts && opts.runBib !== undefined ? !!opts.runBib : true,
    timeoutMs: opts && typeof opts.timeoutMs === 'number' ? opts.timeoutMs : null,
  }, win);
  return res || fallback;
}

export async function watchProjectDir(root, win) {
  if (!isDesktop(win) || !root || typeof root !== 'string') {
    return { available: false, watching: false, root: null };
  }
  const watchedRoot = await invokeDesktop('watch_project_dir', { root }, win);
  return { available: true, watching: true, root: watchedRoot || root };
}

export async function unwatchProjectDir(win) {
  if (!isDesktop(win)) return { available: false, watching: false };
  await invokeDesktop('unwatch_project_dir', {}, win);
  return { available: true, watching: false };
}

export async function onProjectChanged(handler, win) {
  if (!isDesktop(win) || typeof handler !== 'function') return () => {};
  return listenDesktop(PROJECT_CHANGED_EVENT, (ev) => {
    const payload = ev && ev.payload !== undefined ? ev.payload : ev;
    handler(payload);
  }, win);
}

export const nativeGit = {
  async status(projectDir, win) {
    const fallback = {
      available: false,
      ok: false,
      isRepo: false,
      branch: null,
      ahead: 0,
      behind: 0,
      entries: [],
      raw: '',
      error: null,
    };
    if (!isDesktop(win) || !projectDir) return fallback;
    const res = await invokeDesktop('git_status', { projectDir }, win);
    return res || fallback;
  },

  async diff(projectDir, opts = {}, win) {
    const fallback = { available: false, ok: false, diff: '', error: null };
    if (!isDesktop(win) || !projectDir) return fallback;
    const res = await invokeDesktop('git_diff', {
      projectDir,
      path: (opts && opts.path) || null,
      staged: !!(opts && opts.staged),
    }, win);
    return res || fallback;
  },

  async commit(projectDir, message, opts = {}, win) {
    const fallback = { available: false, ok: false, stdout: '', stderr: '', exitCode: null, error: null };
    if (!isDesktop(win) || !projectDir || !message) return fallback;
    const res = await invokeDesktop('git_commit', {
      projectDir,
      message: String(message),
      paths: opts && Array.isArray(opts.paths) ? opts.paths : null,
      stageAll: !!(opts && opts.stageAll),
    }, win);
    return res || fallback;
  },

  async pull(projectDir, opts = {}, win) {
    const fallback = { available: false, ok: false, stdout: '', stderr: '', exitCode: null, error: null };
    if (!isDesktop(win) || !projectDir) return fallback;
    const res = await invokeDesktop('git_pull', {
      projectDir,
      remote: (opts && opts.remote) || null,
      branch: (opts && opts.branch) || null,
    }, win);
    return res || fallback;
  },

  async push(projectDir, opts = {}, win) {
    const fallback = { available: false, ok: false, stdout: '', stderr: '', exitCode: null, error: null };
    if (!isDesktop(win) || !projectDir) return fallback;
    const res = await invokeDesktop('git_push', {
      projectDir,
      remote: (opts && opts.remote) || null,
      branch: (opts && opts.branch) || null,
    }, win);
    return res || fallback;
  },
};

function decodeBase64(b64) {
  if (typeof atob === 'function') {
    const bin = atob(b64);
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  }
  if (typeof Buffer !== 'undefined') return new Uint8Array(Buffer.from(b64, 'base64'));
  return new Uint8Array(0);
}

function baseName(p) {
  const norm = String(p || '').replace(/\\/g, '/');
  const idx = norm.lastIndexOf('/');
  return idx >= 0 ? norm.slice(idx + 1) : norm;
}

function makeFileObject(bytesOrText, name, relPath) {
  const file = new File([bytesOrText], name);
  if (relPath) {
    try {
      Object.defineProperty(file, 'webkitRelativePath', { value: relPath, configurable: true });
    } catch (e) { /* ignore read-only environments */ }
  }
  return file;
}

export async function readLocalFileAsFile(filePath, win) {
  if (!isDesktop(win) || !filePath) return null;
  const name = baseName(filePath);
  if (BINARY_EXT.test(name)) {
    const b64 = await invokeDesktop('read_binary_file', { path: filePath }, win);
    if (typeof b64 !== 'string') return null;
    return makeFileObject(decodeBase64(b64), name);
  }
  const text = await invokeDesktop('read_text_file', { path: filePath }, win);
  if (typeof text !== 'string') return null;
  return makeFileObject(text, name);
}

export async function openLocalFolderInApp(app, win) {
  const listing = await openLocalFolder(win);
  if (!listing || !Array.isArray(listing.files) || !listing.files.length) return null;
  const folderName = listing.name || 'project';
  const files = [];
  for (const entry of listing.files) {
    if (!entry || !entry.path) continue;
    const name = baseName(entry.path);
    const rel = folderName + '/' + entry.path;
    if (entry.is_text && typeof entry.content === 'string') {
      files.push(makeFileObject(entry.content, name, rel));
    } else if (typeof entry.base64 === 'string') {
      files.push(makeFileObject(decodeBase64(entry.base64), name, rel));
    }
  }
  if (files.length && app && typeof app.openFiles === 'function') {
    app._desktopProjectRoot = listing.root || null;
    await app.openFiles(files);
  }
  return listing;
}

export async function initDesktop(app, win) {
  if (!isDesktop(win)) return null;
  const openPaths = async (paths) => {
    const list = Array.isArray(paths) ? paths : (typeof paths === 'string' ? [paths] : []);
    const files = [];
    for (const p of list) {
      try {
        const f = await readLocalFileAsFile(p, win);
        if (f) files.push(f);
      } catch (e) { /* unreadable or missing path */ }
    }
    if (files.length && app && typeof app.openFiles === 'function') {
      const texPath = list.find((p) => /\.tex$/i.test(p));
      if (texPath) app._desktopFilePath = texPath;
      await app.openFiles(files);
    }
    return files.length;
  };

  if (app) {
    app.isDesktop = true;
    app.openLocalFolder = () => openLocalFolderInApp(app, win);
    app.saveLocalFile = (content, opts) => saveLocalFile(content, opts, win);
    app.setWindowTitle = (title, dirty) => setWindowTitle(title, dirty, win);
    app.detectSystemTex = () => detectSystemTex(win);
    app.compileNativeTex = (opts) => compileNativeTex(opts, win);
    app.watchProjectDir = (root) => watchProjectDir(root, win);
    app.unwatchProjectDir = () => unwatchProjectDir(win);
    app.onProjectChanged = (handler) => onProjectChanged(handler, win);
    app.nativeGit = {
      status: (dir) => nativeGit.status(dir, win),
      diff: (dir, opts) => nativeGit.diff(dir, opts, win),
      commit: (dir, message, opts) => nativeGit.commit(dir, message, opts, win),
      pull: (dir, opts) => nativeGit.pull(dir, opts, win),
      push: (dir, opts) => nativeGit.push(dir, opts, win),
    };
  }

  const unlisten = await listenDesktop(OPEN_FILE_EVENT, (ev) => {
    const payload = ev && ev.payload !== undefined ? ev.payload : ev;
    openPaths(payload);
  }, win);

  const pending = await takePendingOpenFiles(win);
  if (pending.length) await openPaths(pending);

  return { unlisten, openPaths };
}
