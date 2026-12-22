// Power-user UI/UX wave 68: subfiles / standalone structure ergonomics (Tell Me only).
//   - Insert subfiles Child Preamble (\documentclass[<main>]{subfiles} + \begin{document})
//   - Insert \subfile Include
//   - Audit subfiles & standalone Structure (read-only modal with Jump buttons)
// Every document mutation is one atomic Undo step.

import { eolOf } from '../preamble.js';
import { maskIgnoredExtended } from './mathclean.js';
import { lineOf } from './tikzergo.js';
import { openAuditPop } from './proseergo.js';
import { braceArg } from './urlergo60.js';

function baseName(f) {
  return String(f || '').replace(/^.*[\\/]/, '').replace(/\.tex$/i, '');
}

function loadsPackage(masked, name) {
  const re = /\\(?:usepackage|RequirePackage)\s*(?:\[[^\]]*\])?\s*\{([^}]*)\}/g;
  for (let m; (m = re.exec(masked));) if (m[1].split(',').map((x) => x.trim()).includes(name)) return true;
  return false;
}

function docClassOf(masked) {
  const m = /\\documentclass\s*(?:\[([^\]]*)\])?\s*\{([^}]*)\}/.exec(masked);
  return m ? { index: m.index, opt: (m[1] || '').trim(), cls: m[2].trim() } : null;
}

// ---- 1. Insert subfiles Child Preamble ----------------------------------------------------------

export function insertSubfilesChildPreambleEdits(src, a, b, mainFile) {
  src = String(src || '');
  a = Math.max(0, Math.min(a, src.length));
  b = Math.max(a, Math.min(b, src.length));
  const eol = eolOf(src);
  const masked = maskIgnoredExtended(src);
  const dc = docClassOf(masked);
  if (dc) return { error: 'hasclass', pos: dc.index };
  const sel = b > a ? src.slice(a, b).trim() : '';
  const main = sel && /^[^\s{}\[\],\\]+$/.test(sel) ? baseName(sel) : (baseName(mainFile) || 'main');
  const head = '\\documentclass[' + main + ']{subfiles}' + eol + '\\begin{document}' + eol;
  const edits = [{ s: 0, e: 0, t: head }];
  const hasEnd = /\\end\s*\{document\}/.test(masked);
  if (!hasEnd) {
    const tail = (src.length && !src.endsWith('\n') ? eol : '') + '\\end{document}' + eol;
    edits.push({ s: src.length, e: src.length, t: tail });
  }
  return { edits, pos: head.length, main, addedEnd: !hasEnd };
}

// ---- 2. Insert \subfile Include -----------------------------------------------------------------

export function insertSubfileIncludeEdits(src, a, b) {
  src = String(src || '');
  a = Math.max(0, Math.min(a, src.length));
  b = Math.max(a, Math.min(b, src.length));
  const raw = src.slice(a, b);
  const lead = raw.length - raw.trimStart().length;
  const sel = raw.trim();
  if (b > a && sel) {
    const target = sel.replace(/\.tex$/i, '');
    const t = '\\subfile{' + target + '}';
    const s = a + lead;
    return { edits: [{ s, e: s + sel.length, t }], pos: s + t.length, target };
  }
  const t = '\\subfile{}';
  return { edits: [{ s: a, e: a, t }], pos: a + t.length - 1, target: '' };
}

// ---- 3. Audit subfiles & standalone Structure (read-only) ----------------------------------------

function subfileCalls(src, masked) {
  const out = [];
  const re = /\\(subfile|subfileinclude|input|include)\s*(?=\{)/g;
  for (let m; (m = re.exec(masked));) {
    if (m[1] !== 'subfile' && m[1] !== 'subfileinclude') continue;
    const g = braceArg(src, m.index + m[0].length);
    if (!g) continue;
    out.push({ cmd: m[1], start: m.index, target: src.slice(g.open + 1, g.close - 1).trim() });
  }
  return out;
}

// files: Map or object of project files (name -> text); f: the audited file.
function auditOneFile(f, files, mainFile) {
  const get = (n) => (files instanceof Map ? files.get(n) : files[n]);
  const names = files instanceof Map ? [...files.keys()] : Object.keys(files);
  const src = String(get(f) || '');
  const mainSrc = String(get(mainFile) || '');
  const masked = maskIgnoredExtended(src);
  const maskedMain = maskIgnoredExtended(mainSrc);
  const rows = [];
  const add = (kind, title, detail, pos, file) => rows.push({ kind, title, detail, pos, line: lineOf(src, pos), f: file || f });

  const classes = [...masked.matchAll(/\\documentclass(?![A-Za-z@])/g)];
  for (const c of classes.slice(1)) add('dup-class', 'Duplicate \\documentclass', 'Line ' + lineOf(src, c.index) + ': a file has one \\documentclass; remove this extra declaration.', c.index);

  const dc = docClassOf(masked);
  const mainIsSubfiles = loadsPackage(maskedMain, 'subfiles') || /\\documentclass\s*(?:\[[^\]]*\])?\s*\{subfiles\}/.test(maskedMain);
  if (dc && dc.cls === 'subfiles') {
    if (f !== mainFile && !mainIsSubfiles) {
      add('main-no-subfiles', 'subfiles class but main file lacks the subfiles package', 'Line ' + lineOf(src, dc.index) + ': this child uses \\documentclass{subfiles}, but ' + mainFile + ' does not load \\usepackage{subfiles}.', dc.index);
    }
    if (!dc.opt) add('no-main-opt', 'subfiles class without the main file option', 'Line ' + lineOf(src, dc.index) + ': write \\documentclass[<main>]{subfiles} naming the main file.', dc.index);
    else {
      const want = dc.opt.replace(/\.tex$/i, '');
      const found = names.some((n) => baseName(n) === baseName(want));
      if (!found) add('bad-main-opt', 'subfiles main option names a missing file', 'Line ' + lineOf(src, dc.index) + ': \\documentclass[' + dc.opt + ']{subfiles} names "' + dc.opt + '", which is not a project file.', dc.index);
    }
    if (!/\\begin\s*\{document\}/.test(masked)) add('no-begin', 'subfiles child without \\begin{document}', 'Line ' + lineOf(src, dc.index) + ': a subfiles child needs \\begin{document}.', dc.index);
  }

  const calls = subfileCalls(src, masked);
  if (calls.length && !loadsPackage(masked, 'subfiles') && !(dc && dc.cls === 'subfiles')) {
    add('uses-no-pkg', '\\subfile used without the subfiles package', 'Line ' + lineOf(src, calls[0].start) + ': \\' + calls[0].cmd + ' needs \\usepackage{subfiles} in the preamble.', calls[0].start);
  }
  for (const c of calls) {
    const t = c.target;
    let why = '';
    if (!t) why = 'the target is empty';
    else if (/\s/.test(t)) why = 'the target contains spaces';
    else if (/\\/.test(t)) why = 'the target contains a backslash';
    else if (/^[\\/]|^[A-Za-z]:/.test(t)) why = 'the target is an absolute path';
    else if (/\.(pdf|png|jpg|jpeg|eps)$/i.test(t)) why = 'the target looks like a graphic, not a .tex file';
    else if (/\.[A-Za-z0-9]+$/.test(t) && !/\.tex$/i.test(t)) why = 'the target has a non-.tex extension';
    else {
      const want = baseName(t);
      const found = names.some((n) => baseName(n) === want);
      if (!found && names.length) why = '"' + t + '" is not a project file';
      else if (baseName(t) === baseName(f)) why = 'the file includes itself';
    }
    if (why) add('bad-target', '\\' + c.cmd + ' target looks wrong', 'Line ' + lineOf(src, c.start) + ': \\' + c.cmd + '{' + t + '}: ' + why + '.', c.start);
  }
  rows.sort((x, y) => x.pos - y.pos);
  return { rows };
}

// Project-wide: the current file first, then the other .tex files (a caret on \subfile{...} in the
// page view can sit inside the included child, so auditing one file alone would miss the main file).
export function auditSubfilesStandalone(f, files, mainFile) {
  const names = files instanceof Map ? [...files.keys()] : Object.keys(files);
  const order = [f, ...names.filter((n) => n !== f && /\.tex$/i.test(n)).sort()];
  const rows = [];
  for (const n of order) {
    if (!files || (files instanceof Map ? !files.has(n) : !(n in files))) continue;
    for (const r of auditOneFile(n, files, mainFile).rows) rows.push({ ...r, title: n === f ? r.title : n + ': ' + r.title });
  }
  return { rows };
}

export function openSubfilesAudit(app, f) {
  const files = app.files;
  const res = auditSubfilesStandalone(f, files, app.main);
  const n = res.rows.length;
  const summary = n + ' subfiles / standalone ' + (n === 1 ? 'issue' : 'issues');
  return openAuditPop(app, f, 'pop-subf68', 'subfiles & standalone Structure Audit', summary, res.rows, 'subfiles and standalone structure look fine across the project.');
}
