// Power-user UI/UX wave 49: Empirical Tables & Replication Polish (Tell Me only).
//   - Insert Summary Statistics Grid
//   - Insert Covariate Balance Grid
//   - Audit Floats: Captions, Rules & Labels (read-only modal)

import { preambleEnd, packages, eolOf, groupEnd } from '../preamble.js';
import { maskIgnoredExtended } from './mathclean.js';
import { bodyRange } from './secflow.js';
import { lineOf } from './tikzergo.js';
import { openAuditPop } from './proseergo.js';

function booktabsPreambleEdit(mainSrc) {
  const end = preambleEnd(mainSrc);
  if (end < 0) return null;
  const pkgs = packages(mainSrc, end);
  for (const p of pkgs) {
    if (p.names.some((n) => n.name === 'booktabs')) return null;
  }
  const eol = eolOf(mainSrc);
  const line = '\\usepackage{booktabs}' + eol;
  const at = mainSrc.lastIndexOf('\n', end - 1) + 1;
  return { s: at, e: at, t: line, main: true };
}

function collectLabels(src) {
  const out = new Set();
  if (!src) return out;
  const masked = maskIgnoredExtended(src);
  const re = /\\label\s*\{([^{}]+)\}/g;
  for (let m; (m = re.exec(masked));) {
    const raw = src.slice(m.index, m.index + m[0].length).match(/\{([^{}]+)\}/);
    if (raw) out.add(raw[1].trim());
  }
  return out;
}

function uniqueLabel(base, mainSrc, curSrc) {
  const used = collectLabels(curSrc);
  if (mainSrc && mainSrc !== curSrc) {
    for (const lb of collectLabels(mainSrc)) used.add(lb);
  }
  if (!used.has(base)) return base;
  let n = 2;
  while (used.has(base + n)) n++;
  return base + n;
}

function padBlock(src, a, b, block, eol) {
  const pre = a > 0 && src[a - 1] !== '\n' ? eol : '';
  const post = b < src.length && src[b] !== '\n' ? eol : '';
  return { pre, text: pre + block + post };
}

function buildTableInsertEdits(mainSrc, curSrc, sameFile, a, b, captionText, baseLabel, lines) {
  const masked = maskIgnoredExtended(curSrc);
  const [bs] = bodyRange(curSrc, masked);
  if (preambleEnd(curSrc) >= 0 && a < bs) return { error: 'in-preamble' };

  const eol = eolOf(curSrc);
  const label = uniqueLabel(baseLabel, mainSrc, curSrc);
  const block = lines.map((l) => l.replace('__LABEL__', label).replace('__CAPTION__', captionText)).join(eol);
  const { pre, text } = padBlock(curSrc, a, b, block, eol);

  const edits = [];
  const pkgEdit = booktabsPreambleEdit(mainSrc);
  let shift = 0;
  if (pkgEdit) {
    edits.push(pkgEdit);
    if (sameFile && pkgEdit.s <= a) shift = pkgEdit.t.length;
  }
  edits.push({ s: a, e: b, t: text });

  const capToken = '\\caption{' + captionText + '}';
  const capRel = text.indexOf(capToken);
  let sel = null;
  if (capRel >= 0) {
    const start = a + shift + capRel + '\\caption{'.length;
    sel = { a: start, b: start + captionText.length };
  }
  return { edits, label, addedBooktabs: !!pkgEdit, sel };
}

// ---- 1. Insert Summary Statistics Grid ----------------------------------------------------------

export function insertSummaryStatsTableEdits(mainSrc, curSrc, sameFile, a, b) {
  const lines = [
    '\\begin{table}[htbp]',
    '  \\centering',
    '  \\caption{__CAPTION__}',
    '  \\label{__LABEL__}',
    '  \\begin{tabular}{lrrrrr}',
    '    \\toprule',
    '    Variable & $N$ & Mean & SD & Min & Max \\\\',
    '    \\midrule',
    '    Outcome $Y$ & 1,000 & 0.50 & 0.25 & 0.00 & 1.00 \\\\',
    '    Covariate $X_1$ & 1,000 & 12.40 & 3.10 & 4.00 & 22.00 \\\\',
    '    \\bottomrule',
    '  \\end{tabular}',
    '  \\par\\smallskip',
    '  \\footnotesize\\textit{Notes:} Sample summary statistics. Standard deviations reported in column SD.',
    '\\end{table}',
  ];
  return buildTableInsertEdits(mainSrc, curSrc, sameFile, a, b, 'Summary Statistics', 'tab:sumstats', lines);
}

// ---- 2. Insert Covariate Balance Grid -----------------------------------------------------------

export function insertBalanceTableEdits(mainSrc, curSrc, sameFile, a, b) {
  const lines = [
    '\\begin{table}[htbp]',
    '  \\centering',
    '  \\caption{__CAPTION__}',
    '  \\label{__LABEL__}',
    '  \\begin{tabular}{lrrrr}',
    '    \\toprule',
    '    Variable & Control & Treated & Diff. & $p$-value \\\\',
    '    \\midrule',
    '    Age & 34.20 & 34.55 & 0.35 & 0.42 \\\\',
    '    Female & 0.51 & 0.49 & -0.02 & 0.61 \\\\',
    '    \\bottomrule',
    '  \\end{tabular}',
    '  \\par\\smallskip',
    '  \\footnotesize\\textit{Notes:} Means by treatment assignment with two-sided difference-in-means $p$-values.',
    '\\end{table}',
  ];
  return buildTableInsertEdits(mainSrc, curSrc, sameFile, a, b, 'Covariate Balance', 'tab:balance', lines);
}

// ---- 3. Audit Floats: Captions, Rules & Labels (read-only) --------------------------------------

const TABLE_ENVS = new Set(['table', 'table*', 'longtable', 'sidewaystable', 'sidewaystable*']);

function scanTableEnvs(masked) {
  const out = [];
  const stack = [];
  const re = /\\(begin|end)\s*\{([A-Za-z0-9*]+)\}/g;
  for (let m; (m = re.exec(masked));) {
    const kind = m[1];
    const env = m[2];
    if (!TABLE_ENVS.has(env)) continue;
    if (kind === 'begin') {
      stack.push({ env, s: m.index, bodyS: m.index + m[0].length });
    } else {
      for (let i = stack.length - 1; i >= 0; i--) {
        if (stack[i].env === env) {
          const open = stack.splice(i, 1)[0];
          out.push({ env: open.env, s: open.s, e: m.index + m[0].length });
          break;
        }
      }
    }
  }
  out.sort((x, y) => x.s - y.s);
  return out;
}

function collectReferencedLabels(src, masked) {
  const refs = new Set();
  const re = /\\(?:eq|page|auto|name|c|C|cpage|Cpage|v|V|f|F)?ref\*?\s*\{([^{}]+)\}/g;
  for (let m; (m = re.exec(masked));) {
    const raw = src.slice(m.index, m.index + m[0].length).match(/\{([^{}]+)\}/);
    if (!raw) continue;
    for (const part of raw[1].split(',')) {
      const k = part.trim();
      if (k) refs.add(k);
    }
  }
  return refs;
}

function extractCaption(src, masked, s, e) {
  const slice = masked.slice(s, e);
  const m = /\\caption\*?(?:\s*\[[^\]]*\])?\s*\{/.exec(slice);
  if (!m) return null;
  const openBrace = s + m.index + m[0].length - 1;
  const closeBrace = groupEnd(masked, openBrace);
  if (closeBrace < 0 || closeBrace > e) return '';
  return src.slice(openBrace + 1, closeBrace - 1).replace(/\s+/g, ' ').trim();
}

export function auditTablesCaptionsAndNotes(src) {
  const masked = maskIgnoredExtended(src);
  const envs = scanTableEnvs(masked);
  const refs = collectReferencedLabels(src, masked);

  let noCaption = 0, noLabel = 0, hlineCount = 0, unreferenced = 0;
  const rows = [];
  for (let i = 0; i < envs.length; i++) {
    const t = envs[i];
    const line = lineOf(src, t.s);
    const sliceMasked = masked.slice(t.s, t.e);
    const caption = extractCaption(src, masked, t.s, t.e);
    const labelMatch = /\\label\s*\{([^{}]+)\}/.exec(sliceMasked);
    const label = labelMatch
      ? (src.slice(t.s + labelMatch.index, t.s + labelMatch.index + labelMatch[0].length).match(/\{([^{}]+)\}/)?.[1].trim() || '')
      : '';
    const hasBooktabs = /\\(toprule|midrule|bottomrule)(?![A-Za-z@])/.test(sliceMasked);
    const hasHline = /\\hline(?![A-Za-z@])/.test(sliceMasked);
    const isReferenced = label ? refs.has(label) : false;

    const flags = [];
    const notes = [];
    if (caption === null) { flags.push('NO CAPTION'); notes.push('missing \\caption'); noCaption++; }
    if (!label) {
      flags.push('NO LABEL');
      notes.push('missing \\label{tab:...}');
      noLabel++;
    } else {
      if (!/^(tab|tbl):/i.test(label)) {
        flags.push('LABEL PREFIX');
        notes.push('label "' + label + '" lacks tab: prefix');
      }
      if (!isReferenced) {
        flags.push('UNREFERENCED');
        notes.push('\\label{' + label + '} not referenced');
        unreferenced++;
      }
    }
    if (hasHline && !hasBooktabs) {
      flags.push('HLINE');
      notes.push('uses \\hline instead of booktabs');
      hlineCount++;
    } else if (hasHline && hasBooktabs) {
      flags.push('MIXED RULES');
      notes.push('mixes \\hline with booktabs');
      hlineCount++;
    } else if (!hasBooktabs) {
      notes.push('no rules detected');
    } else {
      notes.push('booktabs');
    }

    const capPreview = caption ? ' "' + (caption.length > 36 ? caption.slice(0, 35) + '…' : caption) + '"' : '';
    rows.push({
      env: t.env,
      pos: t.s,
      line,
      caption,
      label,
      hasBooktabs,
      hasHline,
      isReferenced,
      flags,
      title: '\\begin{' + t.env + '}' + capPreview + (flags.length ? ' · ' + flags.join(' · ') : ' · OK'),
      detail: 'line ' + line + (label ? ' · ' + label : '') + ' · ' + notes.join('; '),
    });
  }
  const issueCount = rows.filter((r) => r.flags.length > 0).length;
  return { rows, total: envs.length, issueCount, noCaption, noLabel, hlineCount, unreferenced };
}

export function openTablesAudit(app, f) {
  if (!app || !app.files || !app.files.size) return false;
  if (!f || !app.files.has(f)) f = app.main;
  const src = app.src(f);
  if (typeof src !== 'string') return false;
  const r = auditTablesCaptionsAndNotes(src);
  if (!r.total) { app.toast('No table environments found in this document.'); return true; }
  const parts = [];
  if (r.noCaption) parts.push(r.noCaption + ' missing caption');
  if (r.noLabel) parts.push(r.noLabel + ' missing label');
  if (r.hlineCount) parts.push(r.hlineCount + ' using \\hline');
  if (r.unreferenced) parts.push(r.unreferenced + ' unreferenced');
  const summary = 'Float audit: ' + r.issueCount + (r.issueCount === 1 ? ' issue' : ' issues') + ' across ' + r.total + (r.total === 1 ? ' float' : ' floats') + (parts.length ? ' (' + parts.join(', ') + ')' : ' — all clean');
  const popRows = r.rows.map((it) => ({ title: it.title, detail: it.detail, pos: it.pos, line: it.line, f }));
  return openAuditPop(app, f, 'pop-tables-audit49', 'Floats: Captions, Rules & Labels', summary, popRows, 'No table environments found in this document.');
}
