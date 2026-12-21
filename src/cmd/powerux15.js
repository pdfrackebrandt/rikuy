// Power-user wave 15:
// 1. Project-Wide Search & Replace Across Files (Ctrl+Alt+Shift+F)
// 2. Smart Math Delimiter & Matching-Pair Tools:
//    - Toggle \left / \right Sizing (Ctrl+Alt+Shift+L)
//    - Cycle Enclosing Bracket Pair (Ctrl+Alt+Shift+G)
//    - Jump to Matching Delimiter / Environment (Ctrl+Alt+Shift+O)
// 3. Enclosing LaTeX Environment Actions:
//    - Unwrap Enclosing Environment (Ctrl+Alt+Shift+U)
//    - Rename Enclosing Environment (Ctrl+Alt+Shift+N)

import { register } from '../commands.js';
import { openProjectSearch } from '../ui/projectsearch.js';
import { openRenameEnvironmentPopover } from '../ui/envrename.js';
import {
  toggleLeftRightAt,
  cycleBracketsAt,
  findMatchingPairAt,
  findEnclosingEnvironment,
  unwrapEnvironmentEdits,
} from '../mathdelims.js';

const always = () => true;

function activeCursor(app, at) {
  const act = typeof document !== 'undefined' ? document.activeElement : null;
  if (act && act.closest && act.closest('#srcpane') && app.cm) {
    const doc = app.cm.getDoc();
    const f = app.srcFile || app.main;
    const from = doc.indexFromPos(doc.getCursor('from'));
    const to = doc.indexFromPos(doc.getCursor('to'));
    return { f, a: Math.min(from, to), b: Math.max(from, to), fromSource: true };
  }
  const c = (at && at.c) || (app.caretNow && app.caretNow());
  if (!c || c.ghost || c.f == null) return null;
  return { f: c.f, a: c.a, b: c.b, collapsed: c.collapsed, fromSource: false };
}

function adjustPos(pos, edits) {
  let delta = 0;
  for (const ed of edits) {
    if (ed.e <= pos) delta += ed.t.length - (ed.e - ed.s);
    else if (ed.s < pos && pos < ed.e) return ed.s + delta + ed.t.length;
  }
  return Math.max(0, pos + delta);
}

function commitCursorEdits(app, cur, rawEdits, kind) {
  const edits = rawEdits.map((ed) => ({ f: cur.f, s: ed.s, e: ed.e, t: ed.t }));
  const nextPos = adjustPos(cur.a, rawEdits);
  const nextCaret = cur.fromSource ? null : { f: cur.f, p: nextPos, bias: 1 };
  app.closeGroup();
  app.commit(edits, nextCaret, kind);
  app.closeGroup();
  if (cur.fromSource && app.cm) {
    const doc = app.cm.getDoc();
    doc.setCursor(doc.posFromIndex(nextPos));
    app.cm.focus();
  }
}

function runToggleLeftRight(app, at) {
  const cur = activeCursor(app, at);
  if (!cur) { app.toast('Place the caret inside a math expression first.'); return false; }
  const src = app.src(cur.f);
  if (typeof src !== 'string') return false;
  const res = toggleLeftRightAt(src, cur.a);
  if (res.why) { app.toast(res.why); return false; }
  commitCursorEdits(app, cur, res.edits, 'math-delim');
  app.toast(res.action === 'added' ? 'Added \\left / \\right delimiter sizing.' : 'Removed \\left / \\right delimiter sizing.');
  return true;
}

function runCycleBrackets(app, at) {
  const cur = activeCursor(app, at);
  if (!cur) { app.toast('Place the caret inside an enclosing bracket pair first.'); return false; }
  const src = app.src(cur.f);
  if (typeof src !== 'string') return false;
  const res = cycleBracketsAt(src, cur.a);
  if (res.why) { app.toast(res.why); return false; }
  commitCursorEdits(app, cur, res.edits, 'math-delim');
  const names = { paren: '(...)', brack: '[...]', brace: '\\{...\\}', angle: '\\langle...\\rangle' };
  app.toast('Cycled brackets to ' + (names[res.to] || res.to) + (res.sized ? ' (kept \\left/\\right).' : '.'));
  return true;
}

function runJumpMatchingPair(app, at) {
  const cur = activeCursor(app, at);
  if (!cur) { app.toast('Place the caret on a delimiter or environment tag first.'); return false; }
  const src = app.src(cur.f);
  if (typeof src !== 'string') return false;
  const hit = findMatchingPairAt(src, cur.a);
  if (!hit) { app.toast('No matching delimiter or environment found at the caret.'); return false; }

  if (app.jumpHistory && typeof app.jumpHistory.record === 'function') {
    app.jumpHistory.record({ f: cur.f, p: cur.a });
  }

  if (cur.fromSource && app.cm) {
    const doc = app.cm.getDoc();
    const pos = doc.posFromIndex(hit.target);
    doc.setCursor(pos);
    app.cm.scrollIntoView(pos, 120);
    app.cm.focus();
  } else {
    app.goTo(cur.f, hit.target);
    app.restoreCaret({ f: cur.f, p: hit.target, bias: 1 }, true);
    if (document.body.classList.contains('src-on') && app.reveal) {
      app.reveal(cur.f, hit.target, false);
    }
  }
  app.toast('Jumped to matching ' + hit.label + '.');
  return true;
}

function runUnwrapEnvironment(app, at) {
  const cur = activeCursor(app, at);
  if (!cur) { app.toast('Place the caret inside a LaTeX environment first.'); return false; }
  const src = app.src(cur.f);
  if (typeof src !== 'string') return false;
  const env = findEnclosingEnvironment(src, cur.a);
  if (!env) { app.toast('No enclosing LaTeX environment at the caret.'); return false; }
  const edits = unwrapEnvironmentEdits(src, env);
  if (!edits.length) return false;
  commitCursorEdits(app, cur, edits, 'unwrap-env');
  app.toast('Unwrapped \\begin{' + env.name + '} environment.');
  return true;
}

register([
  {
    id: 'project-search',
    name: 'Search & Replace Across Project',
    menuName: 'Search Across Project',
    title: 'Search and replace across all .tex, .bib, .sty, and .cls files in the project (Ctrl+Alt+Shift+F)',
    synonyms: ['Project Search', 'Find in Files', 'Search All Files', 'Replace Across Project', 'Grep Project', 'Multi-File Search'],
    keys: ['Ctrl+Alt+Shift+F'],
    dialog: true,
    when: always,
    run: (app, _args, at) => openProjectSearch(app, at),
  },
  {
    id: 'math-toggle-left-right',
    name: 'Toggle \\left / \\right Sizing',
    menuName: 'Toggle \\left/\\right',
    title: 'Toggle \\left and \\right sizing on the enclosing math delimiter pair (Ctrl+Alt+Shift+L)',
    synonyms: ['Left Right Delimiters', 'Auto-Size Brackets', 'Math Delimiter Sizing', 'Smart Delimiters'],
    keys: ['Ctrl+Alt+Shift+L'],
    when: always,
    run: (app, _args, at) => runToggleLeftRight(app, at),
  },
  {
    id: 'math-cycle-brackets',
    name: 'Cycle Enclosing Bracket Pair',
    menuName: 'Cycle Brackets',
    title: 'Cycle enclosing brackets through (...), [...], \\{...\\}, and \\langle...\\rangle preserving \\left/\\right (Ctrl+Alt+Shift+G)',
    synonyms: ['Cycle Delimiters', 'Switch Brackets', 'Change Parentheses', 'Math Brackets'],
    keys: ['Ctrl+Alt+Shift+G'],
    when: always,
    run: (app, _args, at) => runCycleBrackets(app, at),
  },
  {
    id: 'jump-matching-pair',
    name: 'Jump to Matching Delimiter or Environment',
    menuName: 'Jump to Matching Pair',
    title: 'Jump between matching \\begin/\\end, \\left/\\right, braces, parentheses, or brackets (Ctrl+Alt+Shift+O)',
    synonyms: ['Match Bracket', 'Go to Matching Brace', 'Matching Environment', 'Jump Matching Delimiter'],
    keys: ['Ctrl+Alt+Shift+O'],
    when: always,
    run: (app, _args, at) => runJumpMatchingPair(app, at),
  },
  {
    id: 'unwrap-environment',
    name: 'Unwrap Enclosing Environment',
    menuName: 'Unwrap Environment',
    title: 'Remove the innermost enclosing \\begin{env}...\\end{env} while keeping its inner content (Ctrl+Alt+Shift+U)',
    synonyms: ['Remove Environment', 'Strip Environment', 'Delete Begin End'],
    keys: ['Ctrl+Alt+Shift+U'],
    when: always,
    run: (app, _args, at) => runUnwrapEnvironment(app, at),
  },
  {
    id: 'rename-environment',
    name: 'Rename Enclosing Environment',
    menuName: 'Rename Environment',
    title: 'Rename the innermost enclosing \\begin{env} and \\end{env} tags together (Ctrl+Alt+Shift+N)',
    synonyms: ['Change Environment', 'Edit Environment Name', 'Refactor Environment'],
    keys: ['Ctrl+Alt+Shift+N'],
    dialog: true,
    when: always,
    run: (app, _args, at) => openRenameEnvironmentPopover(app, at),
  },
]);

export const methods = {
  enclosingEnvironmentAt(at) {
    const cur = activeCursor(this, at);
    if (!cur) return null;
    const src = this.src(cur.f);
    return typeof src === 'string' ? findEnclosingEnvironment(src, cur.a) : null;
  },
};
