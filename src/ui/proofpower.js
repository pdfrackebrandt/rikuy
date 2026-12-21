// Power-user UI/UX wave 23: Smart Theorem & Proof Ergonomics.
// 1. Insert Matching Proof: jumps to an existing proof referencing the theorem's label (with
//    jumpHistory), or ensures a semantic \label{...} + \usepackage{amsthm} and inserts
//    \begin{proof}[Proof of <Type>~\ref{<label>}]...\end{proof} right after the theorem in
//    a single Undo step.
// 2. Move Proof to Appendix: extracts the enclosing proof to \appendix / \section{Proofs}
//    before bibliography / \end{document}, adds \label{proof:...}, and leaves an inline
//    pointer in a single Undo step.
// 3. Toggle Numbered / Starred Theorem Environment: toggles theorem <-> theorem* (and lemma,
//    proposition, corollary, definition, remark, example, claim, conjecture) in a single Undo step.

import { maskIgnored } from './refinspector.js';
import { scanEnvironments } from '../mathdelims.js';
import { slugifyLabel, uniqueLabelKey, collectProjectLabels } from './autolabel.js';
import { usePackage, eolOf } from '../preamble.js';

const PROOF_THEOREMS = new Set([
  'theorem', 'theorem*',
  'lemma', 'lemma*',
  'proposition', 'proposition*',
  'corollary', 'corollary*',
  'claim', 'claim*',
  'conjecture', 'conjecture*',
]);

const TOGGLE_THEOREMS = new Set([
  'theorem', 'theorem*',
  'lemma', 'lemma*',
  'proposition', 'proposition*',
  'corollary', 'corollary*',
  'definition', 'definition*',
  'remark', 'remark*',
  'example', 'example*',
  'claim', 'claim*',
  'conjecture', 'conjecture*',
]);

const TYPE_TITLE = {
  theorem: 'Theorem',
  lemma: 'Lemma',
  proposition: 'Proposition',
  corollary: 'Corollary',
  claim: 'Claim',
  conjecture: 'Conjecture',
};

const LABEL_PREFIX = {
  theorem: 'thm:',
  lemma: 'lem:',
  proposition: 'prop:',
  corollary: 'cor:',
  claim: 'clm:',
  conjecture: 'conj:',
};

function toast(app, msg) { if (app && app.toast) app.toast(msg); }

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
  return { f: c.f, a: c.a, b: c.b, fromSource: false };
}

function commitEdits(app, cur, edits, caretPos, kind) {
  const list = edits.filter((e) => e && !(e.s === e.e && !e.t))
    .map((e) => ({ f: e.f || cur.f, s: e.s, e: e.e, t: e.t }));
  if (!list.length) return false;
  list.sort((x, y) => (x.f === y.f ? x.s - y.s : String(x.f).localeCompare(String(y.f))));
  const next = { f: cur.f, p: caretPos, bias: 1 };
  app.closeGroup();
  app.commit(list, cur.fromSource ? null : next, kind);
  app.closeGroup();
  if (cur.fromSource && app.cm) {
    const doc = app.cm.getDoc();
    const clamped = Math.max(0, Math.min(caretPos, doc.getValue().length));
    doc.setCursor(doc.posFromIndex(clamped));
    app.cm.focus();
  }
  return true;
}

function lineStart(src, p) { return src.lastIndexOf('\n', Math.max(0, p - 1)) + 1; }
function indentOf(src, p) {
  const ls = lineStart(src, p);
  const m = /^[ \t]*/.exec(src.slice(ls, p));
  return m ? m[0] : '';
}

function enclosingEnv(envs, pos, allowed) {
  let best = null;
  for (const env of envs) {
    if (allowed && !allowed.has(env.name)) continue;
    if (pos >= env.beginStart && pos <= env.endEnd) {
      if (!best || (env.endEnd - env.beginStart) < (best.endEnd - best.beginStart)) best = env;
    }
  }
  return best;
}

function firstLabelIn(masked, start, end) {
  const m = /\\label\s*\{([^{}]*)\}/.exec(masked.slice(start, end));
  return m ? m[1].trim() : null;
}

function firstRefIn(masked, start, end) {
  const m = /\\(?:eq|c|C|auto|name|page)?ref\s*\{([^{}]*)\}/.exec(masked.slice(start, end));
  return m ? m[1].trim() : null;
}

function escapeRe(s) { return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }

function jumpToPos(app, cur, f, pos) {
  const beforeSpot = { f: cur.f, p: cur.a, selA: cur.b > cur.a ? cur.a : undefined, selB: cur.b > cur.a ? cur.b : undefined };
  if (app.jumpHistory) app.jumpHistory.record(beforeSpot);
  if (cur.fromSource && app.cm) {
    if ((app.srcFile || app.main) !== f && app.showSrcFile) app.showSrcFile(f);
    const doc = app.cm.getDoc();
    const cmPos = doc.posFromIndex(pos);
    doc.setCursor(cmPos);
    app.cm.scrollIntoView(cmPos, 120);
    app.cm.focus();
    return true;
  }
  if (app.root) app.root.focus({ preventScroll: true });
  if (app.restoreCaret) app.restoreCaret({ f, p: pos, bias: 1 }, true);
  if (app.goTo) app.goTo(f, pos);
  if (app.scrollToCaret) app.scrollToCaret();
  return true;
}

function extractOptionalTitle(rawSrc, env) {
  const hdr = rawSrc.slice(env.beginRawEnd, env.beginEnd).trim();
  if (hdr.startsWith('[') && hdr.endsWith(']')) return hdr.slice(1, -1).trim();
  return '';
}

export function insertMatchingProof(app, at) {
  const cur = activeCursor(app, at);
  if (!cur) { toast(app, 'Put the caret inside a theorem-like environment first.'); return false; }
  const rawSrc = app.src(cur.f);
  if (typeof rawSrc !== 'string') return false;
  const masked = maskIgnored(rawSrc);
  const envs = scanEnvironments(masked);
  const env = enclosingEnv(envs, cur.a, PROOF_THEOREMS);
  if (!env) {
    toast(app, 'Put the caret inside a theorem, lemma, proposition, corollary, claim, or conjecture first.');
    return false;
  }

  const base = env.name.replace(/\*$/, '');
  const typeName = TYPE_TITLE[base] || 'Theorem';
  let label = firstLabelIn(masked, env.beginEnd, env.endStart);

  // If theorem already has a label, check if a matching \begin{proof} already exists.
  if (label) {
    const refRe = new RegExp('\\\\(?:eq|c|C|auto|name|page)?ref\\s*\\{' + escapeRe(label) + '\\}');
    const lblRe = new RegExp('\\\\label\\s*\\{proof:' + escapeRe(label) + '\\}');
    for (const pEnv of envs) {
      if (pEnv.name !== 'proof') continue;
      const chunk = masked.slice(pEnv.beginStart, pEnv.endEnd);
      if (refRe.test(chunk) || lblRe.test(chunk)) {
        let target = pEnv.beginEnd;
        while (target < pEnv.endStart && (rawSrc[target] === '\r' || rawSrc[target] === '\n' || rawSrc[target] === ' ' || rawSrc[target] === '\t')) {
          target++;
        }
        if (target >= pEnv.endStart) target = pEnv.beginEnd;
        jumpToPos(app, cur, cur.f, target);
        toast(app, 'Jumped to existing proof of ' + label);
        return true;
      }
    }
  }

  const eol = eolOf(rawSrc);
  const indent = indentOf(rawSrc, env.beginStart);
  const edits = [];

  // Ensure amsthm package in preamble if missing
  const pkgEdits = usePackage(rawSrc, 'amsthm', null, { others: app.preambleOthers ? app.preambleOthers() : [] });
  for (const pe of pkgEdits) edits.push({ f: cur.f, s: pe.s, e: pe.e, t: pe.t });

  // Ensure semantic label on the theorem
  if (!label) {
    const prefix = LABEL_PREFIX[base] || 'thm:';
    const title = extractOptionalTitle(rawSrc, env);
    const bodyText = rawSrc.slice(env.beginEnd, env.endStart);
    const slug = slugifyLabel(title || bodyText, base);
    const existing = collectProjectLabels(app);
    label = uniqueLabelKey(prefix, slug, existing);
    edits.push({ f: cur.f, s: env.beginEnd, e: env.beginEnd, t: '\\label{' + label + '}' });
  }

  const proofHead = eol + eol + indent + '\\begin{proof}[Proof of ' + typeName + '~\\ref{' + label + '}]' + eol + indent + '  ';
  const proofTail = eol + indent + '\\end{proof}';
  const proofText = proofHead + proofTail;
  edits.push({ f: cur.f, s: env.endEnd, e: env.endEnd, t: proofText });

  // Compute caret position inside the new proof body after accounting for earlier edits.
  let delta = 0;
  for (const e of edits) {
    if (e.s < env.endEnd) delta += e.t.length - (e.e - e.s);
  }
  const caretPos = env.endEnd + delta + proofHead.length;

  const ok = commitEdits(app, cur, edits, caretPos, 'insert-matching-proof');
  if (ok) toast(app, 'Inserted proof of ' + typeName + ' (' + label + ')');
  return ok;
}

function findEndAnchor(masked, afterPos) {
  const patterns = [
    /\\bibliography\s*\{/g,
    /\\printbibliography(?![A-Za-z@])/g,
    /\\begin\s*\{thebibliography\}/g,
    /\\end\s*\{document\}/g,
  ];
  let best = masked.length;
  for (const re of patterns) {
    re.lastIndex = afterPos;
    const m = re.exec(masked);
    if (m && m.index < best) best = m.index;
  }
  return best;
}

export function moveProofToAppendix(app, at) {
  const cur = activeCursor(app, at);
  if (!cur) { toast(app, 'Put the caret inside a \\begin{proof} environment first.'); return false; }
  const rawSrc = app.src(cur.f);
  if (typeof rawSrc !== 'string') return false;
  const masked = maskIgnored(rawSrc);
  const envs = scanEnvironments(masked);
  const env = enclosingEnv(envs, cur.a, new Set(['proof']));
  if (!env) {
    toast(app, 'Put the caret inside a \\begin{proof} environment first.');
    return false;
  }

  // Check if already after \appendix
  const appMatch = /\\appendix(?![A-Za-z@])/.exec(masked);
  if (appMatch && appMatch.index < env.beginStart) {
    toast(app, 'Proof is already in the appendix.');
    return false;
  }

  const eol = eolOf(rawSrc);
  const allLabels = collectProjectLabels(app);
  let proofLabel = firstLabelIn(masked, env.beginEnd, env.endStart);
  let proofBlock = rawSrc.slice(env.beginStart, env.endEnd);

  if (!proofLabel) {
    const refKey = firstRefIn(masked, env.beginStart, env.endEnd);
    proofLabel = uniqueLabelKey('proof:', refKey || '1', allLabels);
    const relInsert = env.beginEnd - env.beginStart;
    proofBlock = proofBlock.slice(0, relInsert) + '\\label{' + proofLabel + '}' + proofBlock.slice(relInsert);
  }

  const pointer = '\\noindent\\emph{Proof.} See Appendix~\\ref{' + proofLabel + '}.';
  const anchor = findEndAnchor(masked, env.endEnd);

  let insertPos = anchor;
  let insertText = '';

  if (appMatch && appMatch.index >= env.endEnd) {
    // \appendix already exists later in the document: look for \section{Proofs}
    const afterApp = masked.slice(appMatch.index, anchor);
    const proofsSec = /\\section\*?\s*\{\s*Proofs\s*\}/.exec(afterApp);
    if (proofsSec) {
      const secStart = appMatch.index + proofsSec.index + proofsSec[0].length;
      const nextSecRe = /\\(?:section|chapter)\*?\s*\{/g;
      nextSecRe.lastIndex = secStart;
      const nextSec = nextSecRe.exec(masked);
      insertPos = nextSec && nextSec.index < anchor ? nextSec.index : anchor;
    } else {
      insertPos = anchor;
    }
    // Trim trailing whitespace before insertPos so spacing stays clean
    let p = insertPos;
    while (p > env.endEnd && (rawSrc[p - 1] === ' ' || rawSrc[p - 1] === '\t' || rawSrc[p - 1] === '\n' || rawSrc[p - 1] === '\r')) p--;
    insertPos = p;
    insertText = eol + eol + proofBlock + eol;
  } else {
    let p = anchor;
    while (p > env.endEnd && (rawSrc[p - 1] === ' ' || rawSrc[p - 1] === '\t' || rawSrc[p - 1] === '\n' || rawSrc[p - 1] === '\r')) p--;
    insertPos = p;
    insertText = eol + eol + '\\appendix' + eol + '\\section{Proofs}' + eol + eol + proofBlock + eol;
  }

  // Handle the edge case where insertPos === env.endEnd (proof was the very last thing before \end{document})
  const edits = insertPos <= env.endEnd
    ? [{ f: cur.f, s: env.beginStart, e: env.endEnd, t: pointer + insertText }]
    : [
        { f: cur.f, s: env.beginStart, e: env.endEnd, t: pointer },
        { f: cur.f, s: insertPos, e: insertPos, t: insertText },
      ];

  const caretPos = env.beginStart + pointer.length;
  const ok = commitEdits(app, cur, edits, caretPos, 'move-proof-to-appendix');
  if (ok) toast(app, 'Moved proof to Appendix (' + proofLabel + ')');
  return ok;
}

export function toggleTheoremStarred(app, at) {
  const cur = activeCursor(app, at);
  if (!cur) { toast(app, 'Put the caret inside a theorem-like environment first.'); return false; }
  const rawSrc = app.src(cur.f);
  if (typeof rawSrc !== 'string') return false;
  const masked = maskIgnored(rawSrc);
  const envs = scanEnvironments(masked);
  const env = enclosingEnv(envs, cur.a, TOGGLE_THEOREMS);
  if (!env) {
    toast(app, 'Put the caret inside a theorem-like environment first.');
    return false;
  }

  const oldName = env.name;
  const newName = oldName.endsWith('*') ? oldName.slice(0, -1) : oldName + '*';
  const delta = newName.length - oldName.length;
  const caretPos = cur.a >= env.nameEnd ? cur.a + delta : cur.a;

  const edits = [
    { f: cur.f, s: env.nameStart, e: env.nameEnd, t: newName },
    { f: cur.f, s: env.endNameStart, e: env.endNameEnd, t: newName },
  ];

  const ok = commitEdits(app, cur, edits, Math.max(0, caretPos), 'toggle-theorem-starred');
  if (ok) toast(app, 'Switched ' + oldName + ' \u2192 ' + newName);
  return ok;
}
