// Power-user wave 13:
// 1. Smart Rename Symbol (Label / Citation Key / Macro) Across Project (Ctrl+Alt+Shift+R)
// 2. Quick Preamble & Package Manager Popover (Ctrl+Alt+K)
// 3. Academic Table & Equation Power Transforms:
//    - Convert Table to Booktabs (with auto \usepackage{booktabs})
//    - Transpose Table (rectangular tabular without \multicolumn / \multirow)
//    - Convert Equation Environment (searchable mini-picker for display equations)

import { register } from '../commands.js';
import { openRenamePopover, detectRenameTarget } from '../ui/rename.js';
import { openPackageManager } from '../ui/pkgmanager.js';
import { openEquationEnvPicker } from '../ui/eqpicker.js';
import { convertTableToBooktabs, transposeTableEdits, findDisplayEquationAt } from '../transforms.js';

const always = () => true;

const tableCtx = (app, at) => {
  if (!at || !at.cell || !at.c || at.c.ghost) return null;
  const m = at.memo || (at.memo = {});
  if (!('table' in m)) {
    try { m.table = app.tableHere(at); } catch { m.table = null; }
  }
  return m.table;
};

function runConvertToBooktabs(app, at) {
  const h = tableCtx(app, at) || (app.tableHere && app.tableHere(at));
  if (!h || !h.T) {
    app.toast('Put the caret in a table cell first.');
    return false;
  }
  const src = app.src(h.f);
  if (typeof src !== 'string') return false;
  const res = convertTableToBooktabs(src, h.T);
  if (res.why) {
    app.toast(res.why);
    return false;
  }
  const tableEdits = res.edits.map((ed) => ({ f: h.f, s: ed.s, e: ed.e, t: ed.t }));
  const pkgEdits = app.packageEdits ? app.packageEdits(['booktabs']) : [];
  const allEdits = [...pkgEdits, ...tableEdits];
  if (!allEdits.length) {
    app.toast('Table is already in Booktabs format.');
    return true;
  }
  const c = (at && at.c) || (app.caretNow && app.caretNow());
  const caret = c && !c.ghost && c.f != null ? { f: c.f, p: c.a, bias: 1 } : null;
  app.closeGroup();
  app.commit(allEdits, caret, 'table');
  app.closeGroup();
  app.toast(pkgEdits.length ? 'Converted table to Booktabs (added \\usepackage{booktabs}).' : 'Converted table to Booktabs.');
  return true;
}

function runTransposeTable(app, at) {
  const h = tableCtx(app, at) || (app.tableHere && app.tableHere(at));
  if (!h || !h.T) {
    app.toast('Put the caret in a table cell first.');
    return false;
  }
  const src = app.src(h.f);
  if (typeof src !== 'string') return false;
  const res = transposeTableEdits(src, h.T);
  if (res.why) {
    app.toast(res.why);
    return false;
  }
  const edits = res.edits.map((ed) => ({ f: h.f, s: ed.s, e: ed.e, t: ed.t }));
  app.closeGroup();
  app.commit(edits, { f: h.f, p: h.T.bodyS, bias: 1 }, 'table');
  app.closeGroup();
  app.toast('Transposed table.');
  return true;
}

register([
  {
    id: 'rename-symbol',
    name: 'Rename Symbol',
    menuName: 'Rename Symbol',
    title: 'Rename a \\label, \\ref, \\cite key, or user macro across all project files (Ctrl+Alt+Shift+R)',
    synonyms: ['Smart Rename', 'Rename Label', 'Rename Citation', 'Rename Macro', 'Refactor Symbol', 'F2'],
    keys: ['Ctrl+Alt+Shift+R'],
    menu: { peek: 2 },
    dialog: true,
    when: always,
    run: (app, _args, at) => openRenamePopover(app, at),
  },
  {
    id: 'package-manager',
    name: 'Preamble & Package Manager',
    menuName: 'Package Manager',
    title: 'View, comment, remove, or add LaTeX \\usepackage lines in the document preamble (Ctrl+Alt+K)',
    synonyms: ['Packages', 'Add Package', 'Manage Packages', 'Preamble', 'usepackage', 'Booktabs', 'Siunitx'],
    keys: ['Ctrl+Alt+K'],
    dialog: true,
    when: always,
    run: (app, _args, at) => openPackageManager(app, at),
  },
  {
    id: 'table-to-booktabs',
    name: 'Convert Table to Booktabs',
    menuName: 'Convert to Booktabs',
    title: 'Convert \\hline table rules to publication-grade Booktabs (\\toprule, \\midrule, \\bottomrule) and load booktabs',
    synonyms: ['Booktabs', 'Publication Table', 'Academic Table', 'Clean Table Rules', 'toprule'],
    menu: { table: 90 },
    when: (app, at) => !!tableCtx(app, at),
    whyNot: () => 'Put the caret in a table cell first.',
    run: (app, _args, at) => runConvertToBooktabs(app, at),
  },
  {
    id: 'table-transpose',
    name: 'Transpose Table',
    menuName: 'Transpose Table',
    title: 'Swap rows and columns of the current rectangular tabular table',
    synonyms: ['Swap Rows and Columns', 'Flip Table', 'Pivot Table'],
    menu: { table: 91 },
    when: (app, at) => !!tableCtx(app, at),
    whyNot: () => 'Put the caret in a table cell first.',
    run: (app, _args, at) => runTransposeTable(app, at),
  },
  {
    id: 'convert-equation-env',
    name: 'Convert Equation Environment',
    menuName: 'Convert Equation',
    title: 'Switch a display equation between equation, equation*, align, align*, gather, gather*, multline, and \\[ ... \\]',
    synonyms: ['Change Equation Environment', 'Equation to Align', 'Align to Equation', 'Switch Math Environment'],
    dialog: true,
    when: always,
    run: (app, _args, at) => openEquationEnvPicker(app, at),
  },
]);

export const methods = {
  renameTarget(at) { return detectRenameTarget(this, at); },
  displayEquationAt(at) { return findDisplayEquationAt(this, at); },
};
