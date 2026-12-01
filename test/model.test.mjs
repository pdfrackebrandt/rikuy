// The editor model on the sample document: prints its blocks, and checks that every character
// on the page maps back to the source text that makes it.
import fs from 'fs';
import { buildModel } from '../src/model.js';
// the repository's sample/, found from this file rather than the working folder
const sample = (n) => fs.readFileSync(new URL('../sample/' + n, import.meta.url), 'utf8');
const files = new Map([['main.tex', sample('main.tex')], ['refs.bib', sample('refs.bib')]]);
const t0 = performance.now();
const M = buildModel({ files, main: 'main.tex' });
const t1 = performance.now();
console.log('build ms', (t1-t0).toFixed(1), 'blocks', M.blocks.length, 'words', M.words, 'warn', M.warn);
const src = files.get('main.tex');
const show = (inl) => inl.map(x => x.k==='seg' ? x.t : x.k==='sty' ? `<${x.st}>${show(x.kids)}</${x.st}>` : x.k==='chr' ? `[${x.text}]` : x.k==='mac' ? `{mac:${show(x.kids)}}` : `<${x.k}:${x.text||x.tex||x.num||''}>`).join('');
for (const b of M.blocks) {
  for (const it of b.items) {
    let d = it.type;
    if (it.type==='p') d += (it.indent?' ind':'') + (it.lead? ' lead='+show(it.lead):'') + (it.label? ' label='+show(it.label):'') + ' | ' + show(it.inl).slice(0,110);
    if (it.type==='h') d += ' '+it.level+' '+it.num+' '+show(it.inl);
    if (it.type==='math') d += ' '+it.env+' tags='+it.tags+' '+it.tex.slice(0,60);
    if (it.type==='title') d += ' '+show(it.title)+' / '+it.authors.map(show).join(' & ')+' / '+show(it.date||[]);
    if (it.type==='float') d += ' '+it.kind+' '+it.num+' parts='+it.parts.map(p=>p.type).join(',');
    if (it.type==='refs') d += ' '+it.entries.map(e=>e.runs.map(r=>r.t).join('')).join('\n      ');
    console.log(' ', d);
  }
  for (const fn of b.fns) console.log('   fn', fn.num, show(fn.inl));
}
console.log([...M.labels].map(([k,v])=>k+'='+v.num+'('+v.kind+')').join(', '));
// verify seg maps point to sensible source
let bad=0, checked=0;
const check=(inl)=>{ for (const x of inl) { if (x.k==='seg' && !x.ph) { for (let i=0;i<x.t.length;i++){ const s=x.map[2*i], e=x.map[2*i+1]; checked++; const raw=files.get(x.f).slice(s,e); const ch=x.t[i]; if (ch===' ' ? !/^\s+$/.test(raw) && raw!=='~' && !raw.startsWith('\\') : (raw!==ch && !raw.startsWith('\\') && !/^(--|---|``|''|`|'|~)$/.test(raw))) { if(bad<10) console.log('BAD map', JSON.stringify(ch), JSON.stringify(raw)); bad++; } } } if (x.kids) check(x.kids); } };
for (const b of M.blocks) { for (const it of b.items) { if (it.inl) check(it.inl); if (it.lead) check(it.lead); if (it.title) { check(it.title); it.authors.forEach(check);} if (it.parts) it.parts.forEach(p=>{ if (p.inl) check(p.inl); if (p.rows) p.rows.forEach(r=>r.cells.forEach(c=>check(c.inl)));}); } b.fns.forEach(f=>check(f.inl)); }
console.log('map check', checked, 'bad', bad);
if (bad) process.exitCode = 1;

// Live figures (sample/widget): \rikuywidget is one atom whose widget file is resolved from the
// main file's folder, rikuy.sty's own definition is not expanded as a macro, and the block's key
// moves when the widget's text does (so the page draws it again) and only then.
{
  const W = (n) => fs.readFileSync(new URL('../sample/widget/' + n, import.meta.url), 'utf8');
  const wf = new Map([['main.tex', W('main.tex')], ['rikuy.sty', W('rikuy.sty')], ['widgets/clt.html', W('widgets/clt.html')]]);
  const find = (M) => {
    for (const b of M.blocks) for (const it of b.items) for (const p of it.parts || []) for (const x of p.inl || []) if (x.k === 'widget') return { b, it, x };
    return null;
  };
  const M1 = buildModel({ files: wf, main: 'main.tex' });
  const w = find(M1);
  const fails = [];
  if (!w) fails.push('no widget atom');
  else {
    const src = wf.get('main.tex');
    if (src.slice(w.x.s, w.x.e) !== '\\rikuywidget[width=\\textwidth]{widgets/clt.html}{figures/clt.png}') fails.push('atom range ' + JSON.stringify(src.slice(w.x.s, w.x.e)));
    if (w.x.wfile !== 'widgets/clt.html' || w.x.fallback !== 'figures/clt.png' || w.x.opts !== 'width=\\textwidth') fails.push('atom fields ' + JSON.stringify([w.x.wfile, w.x.fallback, w.x.opts]));
    if (w.it.type !== 'float' || !w.it.parts.some((p) => p.type === 'caption')) fails.push('not in a figure with its caption');
    if (M1.textMacros.has('rikuywidget') || M1.warn.length) fails.push('macro or warning: ' + M1.warn.join(','));
    const edited = new Map(wf); edited.set('widgets/clt.html', wf.get('widgets/clt.html').replace('value="4"', 'value="5"'));
    const k2 = find(buildModel({ files: edited, main: 'main.tex' })).b.key;
    const k3 = find(buildModel({ files: new Map(wf), main: 'main.tex' })).b.key;
    if (k2 === w.b.key) fails.push('key unchanged after the widget changed');
    if (k3 !== w.b.key) fails.push('key changed with nothing changed');
    const moved = new Map([['paper/main.tex', src.replace('widgets/clt.html', '../widgets/clt.html')], ['widgets/clt.html', wf.get('widgets/clt.html')]]);
    const m = find(buildModel({ files: moved, main: 'paper/main.tex' }));
    if (!m || m.x.wfile !== 'widgets/clt.html') fails.push('path relative to the main file not resolved');
    const gone = find(buildModel({ files: new Map([['main.tex', src]]), main: 'main.tex' }));
    if (!gone || gone.x.wfile !== null) fails.push('a missing widget file resolves');
  }
  console.log('widget model', fails.length ? 'FAIL ' + fails.join('; ') : 'ok');
  if (fails.length) process.exitCode = 1;
}

// A .bib is read once per text (Builder.ensureBib, parsedBib): a build after it gives the same
// model; another text of the same file, or another project's file of the same name, its own
// entries, never the kept ones.
{
  const fails = [];
  const { modelText, bibKept } = await import('../src/model.js');
  const bib = sample('refs.bib');
  const a = modelText(buildModel({ files, main: 'main.tex' }));
  const b = modelText(buildModel({ files: new Map(files), main: 'main.tex' }));
  if (a !== b) fails.push('the same files give the same model with the kept entries');
  const key = (/@\w+\s*\{\s*([^,\s]+)/.exec(bib) || [])[1];
  const changed = bib.replace(/title\s*=\s*\{/i, 'title = {Changed ');
  const m2 = buildModel({ files: new Map([...files, ['refs.bib', changed]]), main: 'main.tex' });
  const e2 = [...m2.bibEntries.values()].find((e) => /^Changed /.test(e.fields.title || ''));
  if (!e2) fails.push('an edited .bib is read again');
  const m3 = buildModel({ files, main: 'main.tex' });
  if ([...m3.bibEntries.values()].some((e) => /^Changed /.test(e.fields.title || ''))) fails.push('the text before the edit gives its own entries again');
  const other = buildModel({ files: new Map([['main.tex', '\\documentclass{article}\\begin{document}\\cite{zz}\\bibliography{refs}\\end{document}'], ['refs.bib', '@book{zz, title={Other}, author={O. Ther}, year={2001}}']]), main: 'main.tex' });
  if (!other.bibEntries.has('zz') || other.bibEntries.has(key)) fails.push('another project\'s refs.bib is its own');
  // (B0's review F3) the kept entries are frozen: a writer throws, and the next build is unchanged
  const one = [...buildModel({ files, main: 'main.tex' }).bibEntries.values()][0];
  let threw = false;
  try { one.fields.title = 'Written'; } catch (e) { threw = true; }
  try { one.key = 'other'; } catch (e) { threw = threw && true; }
  if (!threw || [...buildModel({ files, main: 'main.tex' }).bibEntries.values()].some((e) => e.fields.title === 'Written')) fails.push('a kept entry cannot be written');
  // (F2) what is kept: past the budget the older files go, and the newest stays however large
  const many = (k, n) => Array.from({ length: n }, (_, i) => '@book{k' + k + '_' + i + ', title={T' + i + '}, author={A. Author}, year={2000}}').join('\n');
  const bigBib = many('big', 62000);
  const mb = buildModel({ files: new Map([['main.tex', '\\documentclass{article}\\begin{document}\\cite{kbig_5}\\bibliography{big}\\end{document}'], ['big.bib', bigBib]]), main: 'main.tex' });
  if (bigBib.length < 4e6 || !mb.bibEntries.has('kbig_5')) fails.push('a .bib past the budget is still read (' + bigBib.length + ')');
  const again = buildModel({ files, main: 'main.tex' });
  if (again.bibEntries.has('kbig_5') || a !== modelText(again)) fails.push('another project after it reads its own .bib');
  if (JSON.stringify(bibKept()) !== '["refs.bib"]') fails.push('only what the last build asked for is kept: ' + JSON.stringify(bibKept()));
  // a small .bib of a project closed since is let go too
  buildModel({ files: new Map([['main.tex', '\\documentclass{article}\\begin{document}\\cite{kx_1}\\bibliography{x}\\end{document}'], ['x.bib', many('x', 3)]]), main: 'main.tex' });
  buildModel({ files, main: 'main.tex' });
  if (JSON.stringify(bibKept()) !== '["refs.bib"]') fails.push('a closed project\'s small .bib is let go: ' + JSON.stringify(bibKept()));
  // two files asked together are both kept, past the budget too (the model holds their entries)
  const two = buildModel({ files: new Map([['main.tex', '\\documentclass{article}\\begin{document}\\cite{kbig_5,ksmall_1}\\bibliography{big,small}\\end{document}'], ['big.bib', bigBib], ['small.bib', many('small', 5)]]), main: 'main.tex' });
  if (!two.bibEntries.has('ksmall_1') || !two.bibEntries.has('kbig_5') || JSON.stringify(bibKept().sort()) !== '["big.bib","small.bib"]') fails.push('the files a build asks for stay, past the budget too: ' + JSON.stringify(bibKept()));
  console.log('bib cache', fails.length ? 'FAIL ' + fails.join('; ') : 'ok');
  if (fails.length) process.exitCode = 1;
}

// beamer: an item's [label] after its overlay specification (\item<+->[a)]) labels the item, as
// \item[a)] does; it was drawn as text, "[a)] Lab", beside a bullet (review N2)
{
  const fails = [];
  const show = (inl) => (inl || []).map((x) => x.k === 'seg' ? x.t : x.k === 'sty' || x.k === 'mac' ? show(x.kids) : x.k === 'chr' ? x.text : '').join('');
  for (const [body, label, text] of [['\\item<+->[a)] Lab', 'a)', 'Lab'], ['\\item<2->[\\textbf{b)}] Bold', 'b)', 'Bold'], ['\\item<+-> [d)] Space', 'd)', 'Space'],
    ['\\item<3>[f)]\\label{x} After', 'f)', 'After'], ['\\item<1-> Plain [not a label]', '•', 'Plain [not a label]'], ['\\item[c)] Bare', 'c)', 'Bare']]) {
    const s = '\\documentclass{beamer}\n\\begin{document}\n\\begin{frame}\n\\begin{itemize}\n' + body + '\n\\end{itemize}\n\\end{frame}\n\\end{document}\n';
    const mb = buildModel({ files: new Map([['main.tex', s]]), main: 'main.tex' });
    const p = mb.blocks.flatMap((b) => b.items).find((x) => x.type === 'p' && x.label);
    const got = p ? [show(p.label), show(p.inl).trim()] : null;
    if (!got || got[0] !== label || got[1] !== text) fails.push(body + ' -> ' + JSON.stringify(got));
    // the label's place in the source is the brackets' inside, so typing on it edits them
    else if (label !== '•' && s.slice(p.label[0].is, p.label[0].ie).replace(/\\textbf\{|\}/g, '') !== label) fails.push(body + ' label maps to ' + JSON.stringify(s.slice(p.label[0].is, p.label[0].ie)));
  }
  console.log('beamer item labels', fails.length ? 'FAIL ' + fails.join('; ') : 'ok');
  if (fails.length) process.exitCode = 1;
}

// \ensuremath in text (\text{in \R}, a package's \newcommand{\R}{\ensuremath{\mathbb{R}}}) is math
// there, as LaTeX makes it; '{#1}' kept text mode and KaTeX refused \mathbb (review N1)
{
  const { KATEX_DEFAULT_MACROS } = await import('../src/render.js');
  const katex = (await import('katex/dist/katex.mjs')).default;
  const fails = [];
  for (const t of ['\\text{area \\ensuremath{\\alpha}}', '\\ensuremath{\\alpha}^2', 'x^\\ensuremath{2}', '\\R^n', '\\text{in \\R}', '\\ensuremath\\alpha']) {
    try { katex.renderToString(t, { throwOnError: true, macros: { ...KATEX_DEFAULT_MACROS, '\\R': '\\ensuremath{\\mathbb{R}}' } }); } catch (e) { fails.push(t + ': ' + e.message.slice(0, 80)); }
  }
  console.log('ensuremath', fails.length ? 'FAIL ' + fails.join('; ') : 'ok');
  if (fails.length) process.exitCode = 1;
}

// beamer's \subject and \keywords go into the PDF's properties only, no slide prints them; the page
// drew "Computer Science" (round 5: the corpus's Basic talk). KOMA-Script's \subject still shows.
{
  const fails = [];
  const words = (cls) => {
    const s = '\\documentclass{' + cls + '}\n\\begin{document}\n\\subject{Computer Science}\n\\keywords{alpha}\n\\frame{\\titlepage}\nWords here.\n\\end{document}\n';
    return (JSON.stringify(buildModel({ files: new Map([['main.tex', s]]), main: 'main.tex' }).blocks).match(/"t":"[^"]*"/g) || []).join(' ');
  };
  if (/Computer Science|alpha/.test(words('beamer'))) fails.push('beamer draws \\subject or \\keywords');
  if (!/Computer Science/.test(words('scrartcl'))) fails.push('scrartcl lost its \\subject');
  console.log('beamer subject', fails.length ? 'FAIL ' + fails.join('; ') : 'ok');
  if (fails.length) process.exitCode = 1;
}

// biblatex's multi-cites are one citation with each group's notes, as biblatex prints them; read
// as \parencites alone their notes and keys were words of the page, and typing there stopped TeX
// (round 5: the corpus's seminar-paper)
{
  const fails = [];
  const src = '\\documentclass{article}\n\\usepackage[style=authoryear]{biblatex}\n\\addbibresource{b.bib}\n\\begin{document}\nSeen \\parencites(see)(etc.)[p. 1]{bob}[2]{alice} and \\textcites{bob}{alice} after [x] here.\n\\end{document}\n';
  const bib = '@book{bob, author={Bob Smith}, title={T}, year={2001}}\n@book{alice, author={Alice Jones}, title={U}, year={2002}}\n';
  const m = buildModel({ files: new Map([['main.tex', src], ['b.bib', bib]]), main: 'main.tex' });
  const items = m.blocks.flatMap((b) => b.items).filter((x) => x.type === 'p');
  const cites = items.flatMap((x) => x.inl || []).filter((x) => x.k === 'cite');
  const words = (JSON.stringify(m.blocks).match(/"t":"[^"]*"/g) || []).join(' ');
  if (cites.length !== 2) fails.push(cites.length + ' citations');
  else {
    if (!/^\(see Smith.*2001, p\. 1; Jones.*2002, 2, etc\.\)$/.test(cites[0].text)) fails.push(cites[0].text);
    if (src.slice(cites[0].s, cites[0].e) !== '\\parencites(see)(etc.)[p. 1]{bob}[2]{alice}') fails.push('maps to ' + src.slice(cites[0].s, cites[0].e));
    if (cites[0].keys.join() !== 'bob,alice') fails.push('keys ' + cites[0].keys);
  }
  if (/bob|alice|p\. 1/.test(words) || !/after \[x\] here/.test(words)) fails.push('words: ' + words);
  console.log('multi-cites', fails.length ? 'FAIL ' + fails.join('; ') : 'ok');
  if (fails.length) process.exitCode = 1;
}

// (verification of 86231597) every multi-cite form as biblatex prints it, read off TeX's PDF with
// biber: the global notes kept by \cites and \textcites, \textcites' notes in numeric, groups
// apart by commas in numeric, \footcitetexts a citation, no words
{
  const fails = [];
  const bib = '@book{bob, author={Bob Smith}, title={T}, year={2001}}\n@book{alice, author={Alice Jones}, title={U}, year={2002}}\n';
  const cite = (style, cmd) => {
    const src = '\\documentclass{article}\n\\usepackage[style=' + style + ']{biblatex}\n\\addbibresource{b.bib}\n\\begin{document}\nX \\' + cmd + '(Gpre)(gpost)[see][p. 12]{bob}[p. 34]{alice} Y.\n\\end{document}\n';
    const m = buildModel({ files: new Map([['main.tex', src], ['b.bib', bib]]), main: 'main.tex' });
    const c = m.blocks.flatMap((b) => b.items).flatMap((x) => x.inl || []).find((x) => x.k === 'cite');
    return c ? c.text : null;
  };
  const want = [
    ['authoryear', 'cites', 'Gpre see Smith 2001, p. 12; Jones 2002, p. 34, gpost'],
    ['authoryear', 'parencites', '(Gpre see Smith 2001, p. 12; Jones 2002, p. 34, gpost)'],
    ['authoryear', 'textcites', 'Gpre Smith (see 2001, p. 12) and Jones (2002, p. 34), gpost'],
    ['numeric', 'cites', '[Gpre see 2, p. 12, 1, p. 34, gpost]'],
    ['numeric', 'textcites', 'Gpre Smith [see 2, p. 12] and Jones [1, p. 34], gpost'],
    ['numeric', 'supercites', 'Gpre 2,1, gpost'],
    ['numeric', 'footcitetexts', '[Gpre see 2, p. 12, 1, p. 34, gpost]']];
  for (const [style, cmd, text] of want) { const got = cite(style, cmd); if (got !== text) fails.push(style + ' \\' + cmd + ': ' + got); }
  console.log('multi-cites as biblatex prints them', fails.length ? 'FAIL ' + fails.join('; ') : 'ok');
  if (fails.length) process.exitCode = 1;
}
