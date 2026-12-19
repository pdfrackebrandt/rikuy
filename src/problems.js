// Problems a reader would hit in the PDF, found without compiling: references with no
// label, citations with no .bib entry, duplicate labels, unclosed environments and braces,
// missing files, math KaTeX cannot read, commands Rikuy shows as source.

import { widgetPath } from './widget.js';
import { isGraph, readGraph, kit as K } from './graph.js';

let nativeScan = null;
export function setNativeProblems(fn) { nativeScan = fn || null; }

// Comments blanked out (same length, so positions stay true) and verbatim bodies hidden.
function scrub(src) {
  let out = src.replace(/(^|[^\\])(%.*)$/gm, (m, a, c) => a + ' '.repeat(c.length));
  out = out.replace(/(\\begin\s*\{(verbatim\*?|lstlisting|minted|comment|Verbatim)\}(?:\[[^\]]*\]|\{[^}]*\})*)([\s\S]*?)(\\end\s*\{\2\})/g,
    (m, a, env, body, b) => a + body.replace(/[^\n]/g, ' ') + b);
  out = out.replace(/\\(verb|lstinline)\*?([^A-Za-z\s])([\s\S]*?)\2/g, (m) => m.replace(/./g, ' '));
  return out;
}
const lineOf = (src, p) => src.slice(0, p).split('\n').length;

const FIG_EXTS = ['', '.png', '.jpg', '.jpeg', '.pdf', '.eps', '.svg', '.gif'];
function* figureRefs(s) {
  const img = /\\includegraphics\*?\s*(?:\[[^\]]*\])?\s*\{([^}]*)\}/g;
  let m;
  while ((m = img.exec(s))) yield { n: m[1].trim(), p: m.index };
  // a live figure's fallback is the picture TeX prints (rikuy.sty)
  const w = new RegExp(WIDGET, 'g');
  while ((m = w.exec(s))) yield { n: m[2].trim(), p: m.index, html: m[1].trim() };
}
// an interactive graph's picture (PGF or PNG) Rikuy draws itself before every compile, from the
// graph's file: not missing while that file is there (src/cmd/insert.js graphRefresh)
const drawn = (o, r) => !!r.html && /\.(pgf|png)$/i.test(r.n) && isGraph(o.files.get(widgetPath(o.files, o.main, r.html)));
const WIDGET = /\\rikuywidget\s*(?:\[[^\]]*\])?\s*\{([^}]*)\}\s*\{([^}]*)\}/;

// What is wrong with a graph's file Rikuy made, in words, or '' (it reads and its formulas parse)
function graphFault(html) {
  const s = readGraph(html);
  if (!s) return 'its description is not JSON Rikuy can read';
  try { K.formulas(s); } catch (e) { return String(e.message || e).slice(0, 160); }
  return '';
}

// Tags emitted by rust/pure scan_problems
const TAG_LABEL = 1, TAG_REF = 2, TAG_CITE = 3, TAG_BEGIN = 4, TAG_END = 5,
  TAG_BRACE_CLOSE = 6, TAG_BRACE_OPEN = 7, TAG_INPUT = 8, TAG_IMG = 9, TAG_WIDGET = 10;

// the figures the .tex files ask for that the project does not have, by the name as written
export function missingFiguresJS(o) {
  const names = [...o.files.keys(), ...(o.assets || [])];
  const has = (n) => FIG_EXTS.some((x) => names.some((k) => k === n + x || k.endsWith('/' + n + x)));
  const out = new Set();
  for (const [n, t] of o.files) {
    if (!/\.(tex|ltx)$/i.test(n)) continue;
    for (const r of figureRefs(scrub(t))) if (r.n && !drawn(o, r) && !['', ...(o.graphicsPath || [])].some((d) => has(d + r.n))) out.add(r.n);
  }
  return [...out];
}

export function missingFigures(o) {
  if (!nativeScan) return missingFiguresJS(o);
  const names = [...o.files.keys(), ...(o.assets || [])];
  const has = (n) => FIG_EXTS.some((x) => names.some((k) => k === n + x || k.endsWith('/' + n + x)));
  const dirs = ['', ...(o.graphicsPath || [])];
  const out = new Set();
  for (const [f, t] of o.files) {
    if (!/\.(tex|ltx)$/i.test(f)) continue;
    const rec = nativeScan(t);
    if (!rec) return missingFiguresJS(o);
    const imgs = [];
    const widgets = [];
    for (let q = 3; q < rec.length;) {
      const tag = rec[q++];
      if (tag === TAG_IMG) {
        const p = rec[q++]; q++; // line
        const a = rec[q++], b = rec[q++];
        imgs.push({ n: t.slice(a, b).trim(), p });
      } else if (tag === TAG_WIDGET) {
        const p = rec[q++]; q++; // line
        const a1 = rec[q++], b1 = rec[q++], a2 = rec[q++], b2 = rec[q++];
        widgets.push({ n: t.slice(a2, b2).trim(), p, html: t.slice(a1, b1).trim() });
      } else if (tag === TAG_BRACE_CLOSE || tag === TAG_BRACE_OPEN) {
        q += 2;
      } else {
        q += 4;
      }
    }
    for (const r of imgs) if (r.n && !drawn(o, r) && !dirs.some((d) => has(d + r.n))) out.add(r.n);
    for (const r of widgets) if (r.n && !drawn(o, r) && !dirs.some((d) => has(d + r.n))) out.add(r.n);
  }
  return [...out];
}

export function findProblemsJS(o) {
  const out = [];
  const add = (sev, f, p, msg, key) => out.push({ sev, f, p, line: lineOf(o.files.get(f) || '', p), msg, key: key || msg });
  const tex = [...o.files.entries()].filter(([n]) => /\.(tex|ltx)$/i.test(n));
  const scrubbed = new Map(tex.map(([n, t]) => [n, scrub(t)]));

  // labels
  const labels = new Map();
  for (const [f, s] of scrubbed) {
    const re = /\\label\s*\{([^}]*)\}/g;
    let m;
    while ((m = re.exec(s))) {
      const k = m[1].trim();
      if (labels.has(k)) add('warn', f, m.index, 'Label “' + k + '” is defined twice; references go to the first one.');
      else labels.set(k, { f, p: m.index });
    }
  }
  // (a label a package defines: lastpage's LastPage, of Page X of Y)
  if ([...scrubbed.values()].some((s) => /\\usepackage\s*(?:\[[^\]]*\])?\s*\{[^}]*\blastpage\b/.test(s))) labels.set('LastPage', { f: null, p: 0 });
  // references
  for (const [f, s] of scrubbed) {
    const re = /\\(ref|eqref|pageref|autoref|cref|Cref|nameref|vref|labelcref)\*?\s*\{([^}]*)\}/g;
    let m;
    while ((m = re.exec(s))) {
      for (const k of m[2].split(',').map((x) => x.trim()).filter(Boolean)) {
        if (!labels.has(k)) add('error', f, m.index, 'Nothing has \\label{' + k + '}, so this shows as ??.', 'ref:' + k);
      }
    }
  }
  // citations
  const bib = o.bibKeys || new Set();
  const hasBibSource = [...o.files.keys()].some((n) => /\.bib$/i.test(n)) || [...scrubbed.values()].some((s) => /\\bibitem/.test(s));
  let citedSomething = false;
  for (const [f, s] of scrubbed) {
    const re = /\\(?:no)?(cite|citep|citet|citealp|citealt|citeauthor|citeyear|citeyearpar|parencite|textcite|autocite|footcite|smartcite|supercite|Cite|Citep|Citet|Parencite|Textcite|Autocite)\*?\s*(?:\[[^\]]*\]\s*){0,2}\{([^}]*)\}/g;
    let m;
    while ((m = re.exec(s))) {
      for (const k of m[2].split(',').map((x) => x.trim()).filter(Boolean)) {
        if (k === '*') continue;
        citedSomething = true;
        if (hasBibSource && !bib.has(k)) add('error', f, m.index, 'No entry “' + k + '” in the bibliography.', 'cite:' + k);
      }
    }
  }
  if (citedSomething && !hasBibSource) {
    const f = o.main;
    const s = scrubbed.get(f) || '';
    const at = Math.max(0, s.search(/\\cite|\\parencite|\\textcite/));
    add('warn', f, at, 'Citations, but no .bib file in the project. Open the .bib to show references.');
  }
  // environments and braces
  for (const [f, s] of scrubbed) {
    const stack = [];
    const re = /\\(begin|end)\s*\{([^}]*)\}/g;
    let m;
    while ((m = re.exec(s))) {
      if (m[1] === 'begin') { stack.push({ env: m[2], p: m.index }); continue; }
      const top = stack[stack.length - 1];
      if (top && top.env === m[2]) { stack.pop(); continue; }
      if (stack.some((x) => x.env === m[2])) {
        while (stack.length && stack[stack.length - 1].env !== m[2]) { const x = stack.pop(); add('error', f, x.p, '\\begin{' + x.env + '} is never closed.'); }
        stack.pop();
      } else add('error', f, m.index, '\\end{' + m[2] + '} has no matching \\begin{' + m[2] + '}.');
    }
    for (const x of stack) if (x.env !== 'document' || f === o.main) add('error', f, x.p, '\\begin{' + x.env + '} is never closed.');
    const open = [];
    for (let i = 0; i < s.length; i++) {
      const c = s[i];
      if (c === '\\') { i++; continue; }
      if (c === '{') open.push(i);
      else if (c === '}') { if (open.length) open.pop(); else add('error', f, i, 'This } closes nothing.'); }
    }
    for (const p of open.slice(0, 3)) add('error', f, p, 'This { is never closed.');
  }
  // files
  const names = [...o.files.keys(), ...(o.assets || [])];
  const has = (n, exts) => names.some((k) => exts.some((x) => k === n + x || k.endsWith('/' + n + x)));
  for (const [f, s] of scrubbed) {
    let m;
    const inp = /\\(input|include|subfile)\s*\{([^}]*)\}/g;
    while ((m = inp.exec(s))) if (!has(m[2].trim(), ['', '.tex'])) add('error', f, m.index, 'File “' + m[2].trim() + '” is not in the project.');
    // a copy opened from someone's link has no figures (the link carries none): the page says
    // whose they are and the PDF gets gray boxes in their place (missingFigures), not problems
    if (o.figuresWith) continue;
    for (const r of figureRefs(s)) {
      const { n, p } = r;
      if (drawn(o, r)) {
        // a graph whose description no longer draws (a hand edit gone wrong): the PDF keeps the
        // last picture drawn from it, which the reader should know (review M15)
        const path = widgetPath(o.files, o.main, r.html), why = graphFault(o.files.get(path));
        if (why) add('error', f, p, 'The graph ' + path + ' cannot be drawn: ' + why + '. The PDF keeps its last picture; Edit graph, or mend its file.', 'graph:' + path);
        continue;
      }
      const dirs = ['', ...(o.graphicsPath || [])];
      if (!dirs.some((d) => has(d + n, FIG_EXTS))) add('warn', f, p, 'Image “' + n + '” is not in the project.');
    }
  }
  // live figures: rikuy.sty defines the command for TeX, and the page runs the widget's file
  const usesRikuy = [...scrubbed.values()].some((s) => /\\usepackage\s*(?:\[[^\]]*\])?\s*\{[^}]*\brikuy\b[^}]*\}/.test(s));
  const hasSty = names.some((k) => k === 'rikuy.sty' || k.endsWith('/rikuy.sty'));
  let told = false;
  for (const [f, s] of scrubbed) {
    const re = new RegExp(WIDGET, 'g');
    let m;
    while ((m = re.exec(s))) {
      if (!told && !(usesRikuy && hasSty)) { told = true; add('error', f, m.index, '\\rikuywidget needs \\usepackage{rikuy} and rikuy.sty in the project (sample/widget has it); without them TeX stops here.', 'rikuy.sty'); }
      if (!widgetPath(o.files, o.main, m[1])) add('warn', f, m.index, 'Widget “' + m[1].trim() + '” is not in the project; the page shows its fallback image.');
    }
  }
  // math and unknown commands, reported by the renderer and the model
  for (const e of o.mathErrors || []) add('error', e.f, e.p, 'Math error: ' + e.msg.replace(/^KaTeX parse error:\s*/, ''), 'math:' + e.f + ':' + e.p);
  for (const name of o.unknown || []) {
    for (const [f, s] of scrubbed) {
      const i = s.search(new RegExp(name.replace(/\\/g, '\\\\') + '(?![A-Za-z])'));
      if (i >= 0) { add('info', f, i, name + ' is shown as source; Rikuy cannot typeset it.'); break; }
    }
  }
  const rank = { error: 0, warn: 1, info: 2 };
  out.sort((a, b) => rank[a.sev] - rank[b.sev] || (a.f === b.f ? a.p - b.p : a.f < b.f ? -1 : 1));
  return out;
}

export function findProblems(o) {
  if (!nativeScan) return findProblemsJS(o);
  const tex = [...o.files.entries()].filter(([n]) => /\.(tex|ltx)$/i.test(n));
  const scanned = [];
  for (const [f, t] of tex) {
    const rec = nativeScan(t);
    if (!rec) return findProblemsJS(o);
    scanned.push([f, t, rec]);
  }
  const out = [];
  const add = (sev, f, p, line, msg, key) => out.push({ sev, f, p, line, msg, key: key || msg });

  let hasLastPage = false, usesRikuy = false, hasBibitem = false;
  for (const [, , rec] of scanned) {
    const fl = rec[0];
    if (fl & 1) hasLastPage = true;
    if (fl & 2) usesRikuy = true;
    if (fl & 4) hasBibitem = true;
  }

  // Pass 1: labels
  const labels = new Map();
  for (const [f, t, rec] of scanned) {
    for (let q = 3; q < rec.length;) {
      const tag = rec[q++];
      if (tag === TAG_LABEL) {
        const p = rec[q++], line = rec[q++], a = rec[q++], b = rec[q++];
        const k = t.slice(a, b).trim();
        if (labels.has(k)) add('warn', f, p, line, 'Label “' + k + '” is defined twice; references go to the first one.');
        else labels.set(k, { f, p });
      } else if (tag === TAG_WIDGET) q += 6;
      else if (tag === TAG_BRACE_CLOSE || tag === TAG_BRACE_OPEN) q += 2;
      else q += 4;
    }
  }
  if (hasLastPage) labels.set('LastPage', { f: null, p: 0 });

  const bib = o.bibKeys || new Set();
  const hasBibSource = [...o.files.keys()].some((n) => /\.bib$/i.test(n)) || hasBibitem;
  let citedSomething = false;

  const names = [...o.files.keys(), ...(o.assets || [])];
  const has = (n, exts) => names.some((k) => exts.some((x) => k === n + x || k.endsWith('/' + n + x)));
  const hasSty = names.some((k) => k === 'rikuy.sty' || k.endsWith('/rikuy.sty'));
  const dirs = ['', ...(o.graphicsPath || [])];
  let told = false;

  // Pass 2: refs, cites, envs, braces, inputs, figures, widgets
  for (const [f, t, rec] of scanned) {
    const stack = [];
    for (let q = 3; q < rec.length;) {
      const tag = rec[q++];
      if (tag === TAG_REF) {
        const p = rec[q++], line = rec[q++], a = rec[q++], b = rec[q++];
        for (const k of t.slice(a, b).split(',').map((x) => x.trim()).filter(Boolean)) {
          if (!labels.has(k)) add('error', f, p, line, 'Nothing has \\label{' + k + '}, so this shows as ??.', 'ref:' + k);
        }
      } else if (tag === TAG_CITE) {
        const p = rec[q++], line = rec[q++], a = rec[q++], b = rec[q++];
        for (const k of t.slice(a, b).split(',').map((x) => x.trim()).filter(Boolean)) {
          if (k === '*') continue;
          citedSomething = true;
          if (hasBibSource && !bib.has(k)) add('error', f, p, line, 'No entry “' + k + '” in the bibliography.', 'cite:' + k);
        }
      } else if (tag === TAG_BEGIN) {
        const p = rec[q++], line = rec[q++], a = rec[q++], b = rec[q++];
        stack.push({ env: t.slice(a, b), p, line });
      } else if (tag === TAG_END) {
        const p = rec[q++], line = rec[q++], a = rec[q++], b = rec[q++];
        const env = t.slice(a, b);
        const top = stack[stack.length - 1];
        if (top && top.env === env) { stack.pop(); continue; }
        if (stack.some((x) => x.env === env)) {
          while (stack.length && stack[stack.length - 1].env !== env) {
            const x = stack.pop();
            add('error', f, x.p, x.line, '\\begin{' + x.env + '} is never closed.');
          }
          stack.pop();
        } else add('error', f, p, line, '\\end{' + env + '} has no matching \\begin{' + env + '}.');
      } else if (tag === TAG_BRACE_CLOSE) {
        const p = rec[q++], line = rec[q++];
        add('error', f, p, line, 'This } closes nothing.');
      } else if (tag === TAG_BRACE_OPEN) {
        const p = rec[q++], line = rec[q++];
        add('error', f, p, line, 'This { is never closed.');
      } else if (tag === TAG_INPUT) {
        const p = rec[q++], line = rec[q++], a = rec[q++], b = rec[q++];
        const fn = t.slice(a, b).trim();
        if (!has(fn, ['', '.tex'])) add('error', f, p, line, 'File “' + fn + '” is not in the project.');
      } else if (tag === TAG_IMG) {
        const p = rec[q++], line = rec[q++], a = rec[q++], b = rec[q++];
        if (!o.figuresWith) {
          const n = t.slice(a, b).trim();
          if (!dirs.some((d) => has(d + n, FIG_EXTS))) add('warn', f, p, line, 'Image “' + n + '” is not in the project.');
        }
      } else if (tag === TAG_WIDGET) {
        const p = rec[q++], line = rec[q++], a1 = rec[q++], b1 = rec[q++], a2 = rec[q++], b2 = rec[q++];
        const html = t.slice(a1, b1).trim(), n = t.slice(a2, b2).trim();
        if (!o.figuresWith) {
          const r = { n, p, html };
          if (drawn(o, r)) {
            const path = widgetPath(o.files, o.main, html), why = graphFault(o.files.get(path));
            if (why) add('error', f, p, line, 'The graph ' + path + ' cannot be drawn: ' + why + '. The PDF keeps its last picture; Edit graph, or mend its file.', 'graph:' + path);
          } else if (!dirs.some((d) => has(d + n, FIG_EXTS))) {
            add('warn', f, p, line, 'Image “' + n + '” is not in the project.');
          }
        }
        if (!told && !(usesRikuy && hasSty)) {
          told = true;
          add('error', f, p, line, '\\rikuywidget needs \\usepackage{rikuy} and rikuy.sty in the project (sample/widget has it); without them TeX stops here.', 'rikuy.sty');
        }
        if (!widgetPath(o.files, o.main, html)) add('warn', f, p, line, 'Widget “' + html + '” is not in the project; the page shows its fallback image.');
      } else {
        q += 4;
      }
    }
    for (const x of stack) if (x.env !== 'document' || f === o.main) add('error', f, x.p, x.line, '\\begin{' + x.env + '} is never closed.');
  }

  if (citedSomething && !hasBibSource) {
    const mainEntry = scanned.find(([f]) => f === o.main);
    const at = mainEntry && mainEntry[2][1] >= 0 ? mainEntry[2][1] : 0;
    const line = mainEntry && mainEntry[2][1] >= 0 ? mainEntry[2][2] : 1;
    add('warn', o.main, at, line, 'Citations, but no .bib file in the project. Open the .bib to show references.');
  }

  for (const e of o.mathErrors || []) add('error', e.f, e.p, lineOf(o.files.get(e.f) || '', e.p), 'Math error: ' + e.msg.replace(/^KaTeX parse error:\s*/, ''), 'math:' + e.f + ':' + e.p);
  if (o.unknown && o.unknown.length) {
    const scrubbed = tex.map(([f, t]) => [f, scrub(t)]);
    for (const name of o.unknown) {
      const re = new RegExp(name.replace(/\\/g, '\\\\') + '(?![A-Za-z])');
      for (const [f, s] of scrubbed) {
        const i = s.search(re);
        if (i >= 0) { add('info', f, i, lineOf(o.files.get(f) || '', i), name + ' is shown as source; Rikuy cannot typeset it.'); break; }
      }
    }
  }
  const rank = { error: 0, warn: 1, info: 2 };
  out.sort((a, b) => rank[a.sev] - rank[b.sev] || (a.f === b.f ? a.p - b.p : a.f < b.f ? -1 : 1));
  return out;
}
