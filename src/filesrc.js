// A project's files as a tree, and the edits that create, rename or delete one. Pure, so the
// Navigation pane (src/nav.js) and test/file.test.mjs share them. The source pane's tabs stay;
// these edits only change the files and the \input that names a new one.

export const dirOf = (p) => (p && p.includes('/') ? p.slice(0, p.lastIndexOf('/') + 1) : '');

// A path the project may hold: no empty name, no .., no leading slash.
export function safePath(name) {
  const n = String(name || '').replace(/\\/g, '/').replace(/^\/+/, '').replace(/\/+/g, '/');
  if (!n || n === '.' || n.endsWith('/') || n.split('/').some((p) => !p || p === '.' || p === '..')) return null;
  if (/[\0\r\n]/.test(n)) return null;
  return n;
}

const stemOf = (path) => path.replace(/\.tex$/i, '');
const namesOf = (path) => {
  const p = path.replace(/\\/g, '/');
  return new Set([p, stemOf(p)]);
};

export function fileRows(names) {
  return [...names].filter((n) => typeof n === 'string').sort((a, b) => a.localeCompare(b)).map((path) => {
    const parts = path.split('/');
    return { path, name: parts[parts.length - 1], depth: parts.length - 1 };
  });
}

// Where a new \input goes: just before \end{document}, or at the end.
export function inputAt(src) {
  const m = /\\end\s*\{document\}/.exec(src || '');
  return m ? m.index : (src || '').length;
}

export function createFileEdits(mainSrc, main, path) {
  const p = safePath(path);
  if (!p || p === main) return { error: 'That name cannot be a file.' };
  const line = '\\input{' + stemOf(p) + '}\n';
  const at = inputAt(mainSrc);
  return { edits: [{ f: main, s: at, e: at, t: line }, { f: p, s: 0, e: 0, t: '\n' }] };
}

// Lines that are only \input or \include of this path, taken out. Other mentions stay.
export function stripInputs(src, path) {
  const names = namesOf(path);
  const lines = String(src || '').split('\n');
  let removed = 0;
  const keep = lines.filter((line) => {
    const m = /^\s*\\(?:input|include)\s*\{([^}]*)\}\s*$/.exec(line);
    if (m && names.has(m[1].trim())) { removed++; return false; }
    return true;
  });
  return { text: keep.join('\n'), removed };
}

const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export function renameInText(src, from, to) {
  const toStem = stemOf(to);
  let out = String(src || '');
  for (const name of namesOf(from)) {
    const re = new RegExp('(\\\\(?:input|include)\\s*\\{)\\s*' + esc(name) + '\\s*(\\})', 'g');
    out = out.replace(re, '$1' + toStem + '$2');
  }
  return out;
}

// Edits that point every \input of `from` at `to`, empty `from` (the caller drops the key),
// and put the old text in `to`. Refuses the main file and a name that is not a path.
export function renameFileEdits(files, main, from, to) {
  const a = safePath(from), b = safePath(to);
  if (!a || !b) return { error: 'That name cannot be a file.' };
  if (a === main) return { error: 'The main file keeps its name. Rename the document instead.' };
  if (a === b) return { edits: [] };
  if (b !== a && files.has(b)) return { error: 'A file already has that name.' };
  const text = files.get(a);
  if (text == null) return { error: 'That file is not in this project.' };
  const edits = [];
  for (const [f, src] of files) {
    if (f === a) continue;
    const next = renameInText(src, a, b);
    if (next !== src) edits.push({ f, s: 0, e: src.length, t: next });
  }
  edits.push({ f: b, s: 0, e: files.get(b) ? files.get(b).length : 0, t: text });
  edits.push({ f: a, s: 0, e: text.length, t: '' });
  return { edits, drop: a };
}

export function deleteFileEdits(files, main, path) {
  const p = safePath(path);
  if (!p) return { error: 'That name cannot be a file.' };
  if (p === main) return { error: 'The main file stays. Remove the document from File if you want it gone.' };
  const text = files.get(p);
  if (text == null) return { error: 'That file is not in this project.' };
  const edits = [];
  for (const [f, src] of files) {
    if (f === p) continue;
    const next = stripInputs(src, p);
    if (next.removed) edits.push({ f, s: 0, e: src.length, t: next.text });
  }
  edits.push({ f: p, s: 0, e: text.length, t: '' });
  return { edits, drop: p };
}
