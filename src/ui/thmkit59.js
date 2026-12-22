// Power-user UI/UX wave 59: Theorems, Definitions & Proof Declarations (Tell Me only).
//   - Insert Definition & Example Pair (auto-uniquified def:concept / ex:concept)
//   - Cycle Theorem Environment Kind (theorem -> proposition -> lemma -> corollary -> definition -> assumption -> remark -> theorem)
//   - Audit Theorem Envs & Declarations (read-only modal with Jump buttons)
// Every document mutation is one atomic Undo step.

import { maskIgnoredExtended } from './mathclean.js';
import { preambleEnd, eolOf } from '../preamble.js';
import { lineOf } from './tikzergo.js';
import { openAuditPop } from './proseergo.js';

const CYCLE_KINDS = ['theorem', 'proposition', 'lemma', 'corollary', 'definition', 'assumption', 'remark'];
const KIND_PREFIX = {
  theorem: 'thm',
  proposition: 'prop',
  lemma: 'lem',
  corollary: 'cor',
  definition: 'def',
  assumption: 'assump',
  remark: 'rem',
};
const STD_PREFIXES = new Set(Object.values(KIND_PREFIX));
const AUDIT_ENVS = ['theorem', 'proposition', 'lemma', 'corollary', 'definition', 'assumption', 'remark', 'conjecture', 'example', 'proof'];

function bodyStart(src, masked) {
  const end = preambleEnd(src);
  if (end < 0) return 0;
  const m = /\\begin\{document\}/.exec(masked.slice(end));
  return m ? end + m.index + m[0].length : end;
}

function padBlock(src, a, b, block, eol) {
  const before = src.slice(0, a);
  const after = src.slice(b);
  const needLead = a > 0 && !before.endsWith('\n');
  const needTrail = after.length > 0 && !after.startsWith('\n');
  return (needLead ? eol : '') + block + (needTrail ? eol : '');
}

function collectLabels(masked) {
  const set = new Set();
  const re = /\\label\{([^{}]+)\}/g;
  for (let m; (m = re.exec(masked));) set.add(m[1].trim());
  return set;
}

function uniquePairSuffix(existing) {
  if (!existing.has('def:concept') && !existing.has('ex:concept')) return '';
  for (let i = 2; i < 10000; i++) {
    if (!existing.has('def:concept' + i) && !existing.has('ex:concept' + i)) return String(i);
  }
  return String(Date.now());
}

function findEnvSpans(masked, allowedNames) {
  const allowed = new Set(allowedNames);
  const stack = [];
  const spans = [];
  const re = /\\(begin|end)\{([A-Za-z]+\*?)\}/g;
  for (let m; (m = re.exec(masked));) {
    const tag = m[1];
    const rawName = m[2];
    const baseName = rawName.endsWith('*') ? rawName.slice(0, -1) : rawName;
    if (!allowed.has(baseName)) continue;
    if (tag === 'begin') {
      stack.push({
        rawName,
        baseName,
        star: rawName.endsWith('*') ? '*' : '',
        openStart: m.index,
        openEnd: m.index + m[0].length,
        nameStart: m.index + 7, // length of '\begin{'
        nameEnd: m.index + 7 + rawName.length,
      });
    } else {
      for (let k = stack.length - 1; k >= 0; k--) {
        if (stack[k].rawName === rawName) {
          const open = stack.splice(k, 1)[0];
          spans.push({
            ...open,
            closeStart: m.index,
            closeEnd: m.index + m[0].length,
            closeNameStart: m.index + 5, // length of '\end{'
            closeNameEnd: m.index + 5 + rawName.length,
          });
          break;
        }
      }
    }
  }
  spans.sort((a, b) => (a.closeEnd - a.openStart) - (b.closeEnd - b.openStart));
  return spans;
}

// ---- 1. Insert Definition & Example Pair ---------------------------------------------------------

export function insertDefinitionAndExamplePairEdits(src, selA, selB) {
  src = String(src || '');
  const eol = eolOf(src);
  const a = Math.min(selA, selB), b = Math.max(selA, selB);
  const masked = maskIgnoredExtended(src);
  const labels = collectLabels(masked);
  const suffix = uniquePairSuffix(labels);
  const defLabel = 'def:concept' + suffix;
  const exLabel = 'ex:concept' + suffix;
  const title = 'Key Concept';
  const block = [
    '\\begin{definition}[' + title + ']\\label{' + defLabel + '}',
    '  ...',
    '\\end{definition}',
    '',
    '\\begin{example}\\label{' + exLabel + '}',
    '  ...',
    '\\end{example}',
  ].join(eol);
  const text = padBlock(src, a, b, block, eol);
  const titlePos = a + text.indexOf('[' + title + ']') + 1;
  return {
    edits: [{ s: a, e: b, t: text }],
    sel: { a: titlePos, b: titlePos + title.length },
    defLabel,
    exLabel,
  };
}

// ---- 2. Cycle Theorem Environment Kind -----------------------------------------------------------

export function cycleTheoremEnvironmentKindEdits(src, selA, selB) {
  src = String(src || '');
  const a = Math.min(selA, selB), b = Math.max(selA, selB);
  const masked = maskIgnoredExtended(src);
  const spans = findEnvSpans(masked, CYCLE_KINDS);
  const hit = spans.find((sp) => sp.openStart <= a && b <= sp.closeEnd);
  if (!hit) return { ok: false, reason: 'not-in-theorem-env', edits: [] };

  const idx = CYCLE_KINDS.indexOf(hit.baseName);
  const nextBase = CYCLE_KINDS[(idx + 1) % CYCLE_KINDS.length];
  const nextRaw = nextBase + hit.star;
  const edits = [
    { s: hit.nameStart, e: hit.nameEnd, t: nextRaw },
    { s: hit.closeNameStart, e: hit.closeNameEnd, t: nextRaw },
  ];

  // If a \label{prefix:...} with a standard prefix sits inside the environment, update its prefix.
  const bodySlice = masked.slice(hit.openEnd, hit.closeStart);
  const labelRe = /\\label\{([a-z]+):([^{}]+)\}/;
  const lm = labelRe.exec(bodySlice);
  let labelUpdated = false;
  if (lm && STD_PREFIXES.has(lm[1])) {
    const newPrefix = KIND_PREFIX[nextBase];
    if (newPrefix && newPrefix !== lm[1]) {
      const pStart = hit.openEnd + lm.index + 7; // length of '\label{'
      edits.push({ s: pStart, e: pStart + lm[1].length, t: newPrefix });
      labelUpdated = true;
    }
  }

  return {
    ok: true,
    from: hit.rawName,
    to: nextRaw,
    labelUpdated,
    edits,
  };
}

// ---- 3. Audit Theorem Envs & Declarations (read-only) --------------------------------------------

export function auditTheoremEnvsAndDeclarations(src) {
  src = String(src || '');
  const masked = maskIgnoredExtended(src);
  const bStart = bodyStart(src, masked);
  const preMasked = masked.slice(0, bStart);

  // Collect \newtheorem{env} and \newtheorem*{env} in preamble
  const declared = new Set();
  const ntRe = /\\newtheorem\*?\s*\{([A-Za-z]+\*?)\}/g;
  for (let m; (m = ntRe.exec(preMasked));) declared.add(m[1].trim());

  // Check for \usepackage[...]{amsthm} (including comma-separated lists)
  let hasAmsthm = false;
  const pkgRe = /\\usepackage\s*(?:\[[^\]]*\])?\s*\{([^{}]+)\}/g;
  for (let m; (m = pkgRe.exec(preMasked));) {
    const pkgs = m[1].split(',').map((s) => s.trim());
    if (pkgs.includes('amsthm')) { hasAmsthm = true; break; }
  }

  const allSpans = findEnvSpans(masked, AUDIT_ENVS).filter((sp) => sp.openStart >= bStart);
  const rows = [];
  let undeclaredCount = 0;
  let missingLabelCount = 0;
  let missingAmsthmCount = 0;

  for (const sp of allSpans) {
    const line = lineOf(src, sp.openStart);
    if (sp.baseName === 'proof') {
      if (!hasAmsthm) {
        missingAmsthmCount++;
        rows.push({
          title: 'WARN · \\begin{proof} used without \\usepackage{amsthm}',
          detail: 'line ' + line + ' · add \\usepackage{amsthm} to the preamble for proof environments',
          pos: sp.openStart,
          line,
        });
      }
      continue;
    }

    if (!declared.has(sp.rawName) && !declared.has(sp.baseName)) {
      undeclaredCount++;
      rows.push({
        title: 'WARN · Undeclared theorem environment: ' + sp.rawName,
        detail: 'line ' + line + ' · no matching \\newtheorem{' + sp.baseName + '} in preamble',
        pos: sp.openStart,
        line,
      });
    }

    const inner = masked.slice(sp.openEnd, sp.closeStart);
    if (!/\\label\{[^{}]+\}/.test(inner)) {
      missingLabelCount++;
      rows.push({
        title: 'WARN · Missing \\label{...} in \\begin{' + sp.rawName + '}',
        detail: 'line ' + line + ' · add a \\label{' + (KIND_PREFIX[sp.baseName] || sp.baseName.slice(0, 3)) + ':...} for cross-referencing',
        pos: sp.openStart,
        line,
      });
    }
  }

  rows.sort((a, b) => a.pos - b.pos);
  const issues = rows.length;
  if (!issues) {
    rows.push({
      title: 'PASS · Theorem environments & declarations look clean',
      detail: 'Checked ' + allSpans.length + ' theorem-like block' + (allSpans.length === 1 ? '' : 's') + ': all declared, labeled, and amsthm-ready.',
      pos: bStart,
      line: lineOf(src, bStart),
    });
  }

  return {
    totalBlocks: allSpans.length,
    undeclaredCount,
    missingLabelCount,
    missingAmsthmCount,
    issues,
    rows,
  };
}

export function openTheoremEnvsAudit(app, f) {
  if (!app || !app.files || !app.files.size) {
    if (app && app.toast) app.toast('Open a document first.');
    return false;
  }
  if (!f || !app.files.has(f)) f = app.main;
  const src = app.src(f);
  if (typeof src !== 'string') return false;
  const r = auditTheoremEnvsAndDeclarations(src);
  const summary = 'Theorem audit: '
    + r.undeclaredCount + ' undeclared env' + (r.undeclaredCount === 1 ? '' : 's')
    + ' · ' + r.missingLabelCount + ' missing label' + (r.missingLabelCount === 1 ? '' : 's')
    + ' · ' + r.missingAmsthmCount + ' missing amsthm';
  const rows = r.rows.map((it) => ({ ...it, f }));
  return openAuditPop(app, f, 'pop-thmkit59-audit', 'Audit Theorem Envs & Declarations', summary, rows, 'Theorem audit complete.');
}
