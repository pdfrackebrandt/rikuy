// Share links, comments in the source and the three way merge (src/share.js).
import assert from 'node:assert/strict';
import { packShare, unpackShare, shareParam, texParam, unpackTex, findComments, commentEdit, stripComments, merge3 as merge3_, mergeProjects as mergeProjects_, commentOnly, base32, unbase32, parseCommentLine, commentBodyAt, wideSaid } from '../src/share.js';
import { changes } from '../src/diff.js';
import { TeXEngine } from '../src/tex.js';
import { graphShort, graphWhole, graphHtml, readGraph, OTHER_VERSION } from '../src/graph.js';

import zlib from 'node:zlib';
import { llms, llmsFull, robots, sitemap, structured } from '../build/app.mjs';
import { PAGES } from '../build/pages.mjs';
import fs from 'node:fs';

// Every merge with a conflict is kept, so test/share.py's merges_compile compiles each result in
// the page (RIKUY_MERGE_OUT names the file): a conflict must leave a text TeX takes
const conflicts = [];
const merge3 = (...a) => { const r = merge3_(...a); if (!r.clean) conflicts.push(r.text); return r; };
const mergeProjects = (...a) => { const r = mergeProjects_(...a); for (const f of r.conflicts) if (/\.tex$/.test(f) && typeof r.files.get(f) === 'string') conflicts.push(r.files.get(f)); return r; };

let n = 0;
const ok = (name, f) => Promise.resolve(f()).then(() => { n++; }, (e) => { console.error('FAIL', name); throw e; });
const apply = (t, e) => t.slice(0, e.s) + e.t + t.slice(e.e);

const DOC = '\\documentclass{article}\n\\begin{document}\nThe source map is exact.\nSecond line here.\n\n\\begin{verbatim}\n50% done\n\\end{verbatim}\nLast.\\end{document}';

// llms.txt tells an agent how to make a link by hand: the recipe there must give a link the
// page opens, and its example must be the JSON the page reads
await ok('a link built by llms.txt\'s recipe opens', async () => {
  const guide = llms();
  const line = guide.split('\n').map((l) => l.trim()).find((l) => l.startsWith('{"v":1'));
  assert.ok(line, 'the guide shows the JSON');
  const example = JSON.parse(line);
  assert.deepEqual(Object.keys(example), ['v', 'name', 'main', 'files', 'by']);
  assert.ok(example.files[0][1].startsWith('\\documentclass'), 'the example escapes its backslash as JSON does');
  const o = { v: 1, name: 'From an agent', main: 'main.tex', files: [['main.tex', DOC + ' ü ∑']], by: 'An agent' };
  // raw DEFLATE, base64url without padding, after "1."
  const payload = zlib.deflateRawSync(Buffer.from(JSON.stringify(o), 'utf8'), { level: 9 }).toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  const m = /^\s*(https:\/\/\S+)#share=1\.<payload>$/m.exec(guide);
  assert.ok(m, 'the guide shows the link');
  const got = await unpackShare(shareParam(m[1] + '#share=1.' + payload));
  assert.equal(got.main, 'main.tex');
  assert.equal(got.files[0][1], DOC + ' ü ∑');
  assert.equal(got.by, 'An agent');
  assert.ok(/compressobj\(9, zlib\.DEFLATED, -15\)/.test(guide), 'the Python lines ask for raw DEFLATE');
});

// a link with the LaTeX itself as base64url after #tex=, no compression
await ok('a #tex= link gives its LaTeX back, unicode and all', () => {
  const text = DOC + ' ü — ∑ 😀 中文 عربي';
  const want = { v: 1, name: 'main.tex', main: 'main.tex', files: [['main.tex', text]], base: null, by: '', role: 'coauthor', own: true };
  const url = Buffer.from(text, 'utf8').toString('base64url');
  assert.match(url, /^[A-Za-z0-9_-]+$/);
  assert.equal(texParam('https://x.test/rikuy/#tex=' + url), url);
  assert.deepEqual(unpackTex(texParam('https://x.test/rikuy/#tex=' + url)), want);
  // Python's urlsafe_b64encode pads with =, and most other tools write + and /: read as well,
  // also when a program wrote the = as %3D
  const padded = Buffer.from(text + '!', 'utf8').toString('base64').replace(/\+/g, '-').replace(/\//g, '_');
  assert.ok(padded.endsWith('='));
  assert.equal(unpackTex(texParam('https://x.test/#tex=' + padded)).files[0][1], text + '!');
  assert.equal(unpackTex(texParam('https://x.test/#tex=' + padded.replace(/=/g, '%3D'))).files[0][1], text + '!');
  const plain = Buffer.from('\\documentclass{article}\\begin{document}>>>???~~~\\end{document}', 'utf8').toString('base64');
  assert.ok(/[+/]/.test(plain), 'the example has a + or a /');
  assert.equal(unpackTex(texParam('#tex=' + plain)).files[0][1], '\\documentclass{article}\\begin{document}>>>???~~~\\end{document}');
  // in the fragment only, alone or after another part of it
  assert.equal(texParam('#a=1&tex=QUJD'), 'QUJD');
  assert.equal(texParam('https://x.test/render?tex=QUJD'), null);
  assert.equal(texParam('https://x.test/#latex=QUJD'), null);
  assert.equal(texParam('https://x.test/'), null);
  assert.equal(texParam('#tex='), '');
  // a share link is still a share link
  assert.equal(shareParam('#tex=QUJD'), null);
});

// llms.txt's recipe for it: the link it shows and its line of Python give a link that opens
await ok('a #tex= link built by llms.txt\'s recipe opens', () => {
  const guide = llms();
  const m = /^\s*(https:\/\/\S+)#tex=<base64url of the LaTeX source as UTF-8>$/m.exec(guide);
  assert.ok(m, 'the guide shows the link');
  assert.ok(/#tex=" \+ base64\.urlsafe_b64encode\(tex\.encode\("utf-8"\)\)\.decode\(\)/.test(guide), 'the Python line');
  // what that line gives: base64url with its padding
  const link = m[1] + '#tex=' + Buffer.from(DOC + ' ü ∑', 'utf8').toString('base64').replace(/\+/g, '-').replace(/\//g, '_');
  assert.equal(unpackTex(texParam(link)).files[0][1], DOC + ' ü ∑');
});

await ok('a hostile or broken #tex= link is refused, with a reason', () => {
  const b64 = (x) => Buffer.from(x).toString('base64url');
  for (const bad of ['', '!!!!', 'A', 'QUJD*', '%E0%A4%A', b64([0xff, 0xfe, 0x41]), b64([0xc3]), b64('   \n\t ')]) assert.throws(() => unpackTex(bad), /damaged or cut short|does not hold a document/, JSON.stringify(bad));
  assert.throws(() => unpackTex(b64('   ')), /does not hold a document/);
  assert.throws(() => unpackTex(b64([0xff])), /damaged or cut short/);
  // the limit: a million characters of base64 pass, one more does not, and neither takes long
  const t0 = Date.now();
  const full = b64('a'.repeat(750000 - 14) + '\\end{document}');
  assert.equal(full.length, 1e6);
  assert.equal(unpackTex(full).files[0][1].length, 750000);
  assert.throws(() => unpackTex('YWFh'.repeat(250000) + 'YWFh'), /too large to open: a #tex= link holds up to 750 kB/);
  assert.throws(() => unpackTex('%41'.repeat(400000)), /too large/);
  assert.throws(() => unpackTex('A'.repeat(64e6)), /too large/);
  assert.ok(Date.now() - t0 < 1500, 'in ' + (Date.now() - t0) + ' ms');
  // what is in it is text and stays text: one file under a fixed name, nothing else settable
  const o = unpackTex(b64('<img src=x onerror=alert(1)>\\input{../../etc/passwd}\u0000\\end{document}'));
  assert.deepEqual([o.name, o.main, o.files.length, o.files[0][0], o.by, o.role, o.base], ['main.tex', 'main.tex', 1, 'main.tex', '', 'coauthor', null]);
  assert.equal(o.files[0][1], '<img src=x onerror=alert(1)>\\input{../../etc/passwd}\u0000\\end{document}');
  // cut at a multiple of four characters the base64 still decodes: refused all the same, as the
  // document has lost its end; and so is text that never was a document
  const whole = b64(DOC);
  for (const n of [40, 100, whole.length - 20 - (whole.length - 20) % 4]) assert.throws(() => unpackTex(whole.slice(0, n)), /cut short, or what it holds is not a whole LaTeX document/, 'cut at ' + n);
  assert.throws(() => unpackTex(b64('hello world')), /not a whole LaTeX document: it has no \\end\{document\}/);
  assert.equal(unpackTex(b64(DOC + '% a comment after the end\n')).files[0][1], DOC + '% a comment after the end\n');
  // a pattern that cannot be made slow: a megabyte with no payload in it
  const t1 = Date.now();
  assert.equal(texParam('#' + 'a&'.repeat(500000) + 'x'), null);
  assert.equal(texParam('#'.repeat(1e6)), null);
  assert.ok(Date.now() - t1 < 1000, 'in ' + (Date.now() - t1) + ' ms');
});

// "by" is optional in a link built by hand: without it there is nobody to be the guest of
await ok('a link that names no sender opens as the reader\'s own document', async () => {
  const link = (o) => packShare({ v: 1, main: 'main.tex', files: [['main.tex', DOC]], ...o });
  const o = await unpackShare(await link({}));
  assert.equal(o.own, true);
  assert.equal(o.name, 'main.tex', 'named by its main file');
  assert.equal((await unpackShare(await link({ by: '   ' }))).own, true);
  assert.equal((await unpackShare(await link({ by: 7 }))).own, true);
  assert.equal('own' in (await unpackShare(await link({ by: 'Ana' }))), false);
  assert.equal('own' in (await unpackShare(await link({ role: 'back' }))), false, 'a copy coming back is never one\'s own');
  assert.equal('own' in (await unpackShare(await link({ by: 'Ana', own: true }))), false, 'the link cannot say so itself');
});

// what the guide says must be what the page does: the limits and names it gives are checked
// where they are made (test/agent.py does the clicking)
await ok('llms.txt says what is so, and llms-full.txt adds to it', async () => {
  const guide = llms(), full = llmsFull();
  assert.ok(!/no fonts yet/.test(guide), 'the old limit is gone');
  assert.ok(/no fonts for scripts beyond those named above: none for Khmer, Lao, Tibetan, Georgian,\s+Armenian or Ethiopic/.test(guide));
  for (const h of ['## Handing a person a document', '## For agents with JavaScript access', '## For agents that click', '## Where documents are kept', '## What it cannot do', '## Facts']) assert.ok(guide.includes('\n' + h + '\n'), h);
  for (const k of ['version', 'whenReady()', 'getSource()', 'getFiles()', 'setSource(text)', 'compile()', 'needs()', 'setUpScripts()']) assert.ok(guide.includes('\n- ' + k + ':'), k);
  assert.ok(/- Version: \d+\.\d+\.\d+\n/.test(guide) && /- Questions and problems: https:\/\/\S+\/issues\n/.test(guide));
  assert.ok(/up to 750 kB of LaTeX \(1,000,000\s+characters of base64\)/.test(guide), 'the limit unpackTex has');
  // the sizes it gives are the sample's
  assert.ok(full.startsWith(guide) && full.length > guide.length + 4000);
  for (const h of ['## Keyboard', '## Engines and programs', '## The sample document']) assert.ok(full.includes('\n' + h + '\n'), h);
  const sample = /```latex\n([\s\S]*?)\n```/.exec(full)[1];
  assert.ok(sample.startsWith('\\documentclass') && sample.endsWith('\\end{document}'));
  // (what the guide says the sample's links measure is so, within 3 %: the sample grew with its
  // live graph, 7,000 to 7,100 for #tex=, and the guide must follow it. A #share= link carries the
  // graph's description, not its 85 kB file: 5,600 characters, not 43,000)
  const tex = Buffer.from(sample + '\n', 'utf8').toString('base64url').length;
  const said = (re) => +re.exec(guide.replace(/\s+/g, ' '))[1].replace(/,/g, '');
  const saidTex = said(/makes a #tex= link of ([\d,]+)/), saidShare = said(/makes a #share= link of ([\d,]+) characters/);
  assert.ok(Math.abs(tex - saidTex) < 0.03 * saidTex, 'the #tex= link of the sample is ' + tex + ' characters, the guide says ' + saidTex);
  const { SAMPLE } = await import('../src/sample.js');
  const share = (await packShare({ v: 1, name: 'main.tex', main: 'main.tex', files: Object.entries(SAMPLE).filter(([, t]) => typeof t === 'string') }, graphShort)).length;
  assert.ok(Math.abs(share - saidShare) < 0.03 * saidShare, 'the #share= link of the sample is ' + share + ' characters, the guide says ' + saidShare);
});

await ok('robots.txt, the sitemap and the page\'s data for search engines', () => {
  const r = robots();
  assert.ok(r.startsWith('User-agent: *\nAllow: /\n'));
  for (const a of ['GPTBot', 'ChatGPT-User', 'OAI-SearchBot', 'ClaudeBot', 'Claude-User', 'Claude-SearchBot', 'PerplexityBot', 'Perplexity-User', 'Google-Extended', 'Applebot-Extended', 'CCBot', 'Bytespider', 'Amazonbot', 'meta-externalagent']) assert.ok(r.includes('\nUser-agent: ' + a + '\nAllow: /\n'), a);
  assert.ok(!/Disallow/i.test(r) && /\nSitemap: https:\/\/\S+\/sitemap\.xml\n$/.test(r));
  const locs = [...sitemap().matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
  assert.equal(locs.length, 8);
  // (llms-full.txt stays last: test/offline.py looks for it in the sitemap's last 200 characters)
  assert.deepEqual(locs.slice(2, -1), PAGES.map(([slug]) => locs[0] + slug));
  assert.ok(locs[1] === locs[0] + 'llms.txt' && locs[locs.length - 1] === locs[0] + 'llms-full.txt');
  const s = structured();
  assert.deepEqual([s['@context'], s['@type'], s.name, s.operatingSystem, s.offers.price, s.url], ['https://schema.org', 'SoftwareApplication', 'Rikuy', 'Any (web browser)', '0', locs[0]]);
  assert.ok(/^\d+\.\d+\.\d+$/.test(s.softwareVersion) && /^https:\/\/github\.com\//.test(s.sameAs) && s.description.length > 40 && s.applicationCategory);
});

await ok('a link round trips, unicode and all', async () => {
  const o = { v: 1, name: 'Paper', main: 'main.tex', files: [['main.tex', DOC + ' ü — ∑ 😀'], ['refs.bib', '@article{a,}']], base: 'abc', by: 'Ana', role: 'coauthor', rid: null };
  const s = await packShare(o);
  assert.match(s, /^1\.[A-Za-z0-9_-]+$/);
  assert.deepEqual(await unpackShare(s), o);
  // (R4) a comments only link keeps its role and its name; a name that is no name is dropped
  const c = await unpackShare(await packShare({ ...o, role: 'comments', rid: 'a1b2c3d4e5f6a7b8c9d0e1f2' }));
  assert.equal(c.role, 'comments'); assert.equal(c.rid, 'a1b2c3d4e5f6a7b8c9d0e1f2');
  for (const bad of ['short', '<script>x</script>xxxxxxxx', 'x'.repeat(41), 42]) assert.equal((await unpackShare(await packShare({ ...o, rid: bad }))).rid, null, String(bad));
  assert.equal((await unpackShare(await packShare({ ...o, role: 'owner' }))).role, 'coauthor', 'an unknown role is a coauthor\'s');
  assert.equal(shareParam('https://x.test/rikuy/#share=' + s), s);
  assert.equal(shareParam('#a=1&share=' + s), s);
  assert.equal(shareParam('https://x.test/'), null);
  await assert.rejects(unpackShare('2.abc'));
});

await ok('a hostile link is refused, not opened', async () => {
  const doc = (o) => packShare({ v: 1, name: 'x', main: 'main.tex', files: [['main.tex', 'x']], ...o });
  // names that would leave the project's folder, or reach its git repository
  for (const bad of ['../../texlive/texmf-dist/tex/latex/base/article.cls', 'a/../../b.tex', '.git/config', 'a\u0000.tex', '', 7]) {
    await assert.rejects(unpackShare(await doc({ files: [['main.tex', 'x'], [bad, 'y']] })), String(bad));
  }
  await assert.rejects(unpackShare(await doc({ files: [['main.tex', { toString: 1 }]] })));
  await assert.rejects(unpackShare(await doc({ main: 'other.tex' })));
  await assert.rejects(unpackShare(await doc({ files: Array.from({ length: 2001 }, (_, i) => ['f' + i + '.tex', '']) })));
  await assert.rejects(unpackShare('1.%E0%A4%A'));
  await assert.rejects(unpackShare('1.!!!!'));
  // a small link that inflates past the cap (64 MB of spaces): refused, quickly
  const zlib = await import('node:zlib');
  const z = zlib.deflateRawSync(Buffer.concat([Buffer.from('{"files":[["main.tex","'), Buffer.alloc(64e6, 32), Buffer.from('"]],"main":"main.tex"}')]), { level: 9 });
  const t0 = Date.now();
  await assert.rejects(unpackShare('1.' + z.toString('base64url')), /too large/);
  assert.ok(Date.now() - t0 < 3000, 'took ' + (Date.now() - t0) + ' ms');
  // backslashes, ./ and a leading / are tidied, other fields become strings of a sane length
  const o = await unpackShare(await doc({ files: [['main.tex', 'x'], ['figs\\a.tex', 'y'], ['./b.tex', 'z'], ['/abs/c.tex', 'w']], name: { a: 1 }, by: 'B'.repeat(5000), role: 'admin' }));
  assert.deepEqual(o.files.map((f) => f[0]), ['main.tex', 'figs/a.tex', 'b.tex', 'abs/c.tex']);
  assert.equal(o.name, 'main.tex');
  assert.equal(o.by.length, 200);
  assert.equal(o.role, 'coauthor');
});

await ok('a long document makes a short link', async () => {
  const body = Array.from({ length: 400 }, (_, i) => 'Sentence number ' + i + ' of a paper about mechanism design.').join('\n');
  const s = await packShare({ v: 1, name: 'x', main: 'main.tex', files: [['main.tex', body]] });
  assert.ok(s.length < body.length / 4, s.length + ' vs ' + body.length);
});

// a graph's file is 85 kB of which the link needs only the description: the reader's Rikuy
// writes the same file again (src/graph.js graphShort, graphWhole); CI on ab27d09
await ok('a link carries a graph as its description, and the file comes back byte for byte', async () => {
  const { SAMPLE } = await import('../src/sample.js');
  const files = Object.entries(SAMPLE).filter(([, t]) => typeof t === 'string');
  const html = SAMPLE['graphs/saving.html'];
  assert.ok(html.length > 60000 && readGraph(html));
  const o = { v: 1, name: 'Sample', main: 'main.tex', files, base: null, by: 'Ana', role: 'coauthor', rid: null };
  const whole = await packShare(o), short = await packShare(o, graphShort);
  assert.ok(short.length < 8000 && short.length < whole.length / 5, short.length + ' vs ' + whole.length);
  assert.deepEqual(await unpackShare(short, graphWhole), o);
  // a page that cannot write graphs again (none given) refuses such a link rather than open half of it
  await assert.rejects(unpackShare(short), /cannot accept/);
  // a file edited by hand is not what Rikuy writes: it travels whole, as it stands
  const mine = html.replace('<title>', '<title>Mine: ');
  const o2 = { ...o, files: [['main.tex', 'x'], ['graphs/saving.html', mine], ['notes.html', '<p>hi</p>']] };
  const s2 = await packShare(o2, graphShort);
  assert.deepEqual((await unpackShare(s2, graphWhole)).files, o2.files);
  assert.equal(graphShort(mine), null);
  assert.equal(graphShort('<p>hi</p>'), null);
  // a stranger's description is read as a graph's file is (normalized, capped), and only into an
  // .html file; too many graphs, a name that is no .html, or what is no description: refused
  const g = (files) => packShare({ v: 1, main: 'main.tex', files: [['main.tex', 'x'], ...files] });
  // (a description as a link carries it: normalized by the writer, src/graph.js graphShort)
  const canon = (spec) => graphShort(graphHtml(spec));
  const back = await unpackShare(await g([['g.html', canon({ kind: 'function', f: ['x'], title: '</script><script>alert(1)</script>' }), 'g']]), graphWhole);
  const made = back.files[1][1];
  assert.ok(readGraph(made) && made === graphHtml(readGraph(made)) && !/<\/script><script>alert/.test(made));
  for (const bad of [[['g.tex', '{}', 'g']], [['g.html', 'not json', 'g']], [['g.html', '[1,2]', 'g']], [['g.html', 'null', 'g']], [['g.html', ' '.repeat(1e6 + 1), 'g']]]) {
    await assert.rejects(unpackShare(await g(bad), graphWhole), /cannot accept/, JSON.stringify(bad).slice(0, 60));
  }
  await assert.rejects(unpackShare(await g(Array.from({ length: 51 }, (_, i) => ['g' + i + '.html', canon({}), 'g'])), graphWhole), /too many graphs/);
  // fifty is a document's worth, and opens
  assert.equal((await unpackShare(await g(Array.from({ length: 50 }, (_, i) => ['g' + i + '.html', canon({}), 'g'])), graphWhole)).files.length, 51);
  // (review of 89a05a4, L1) a description this copy would normalize otherwise is another version's:
  // a key it does not know (a newer Rikuy's), one it would drop or reorder, or one not normalized;
  // the link is refused with that said, not opened with the graph quietly drawn another way
  const known = canon({ kind: 'function', f: ['a x'], sliders: [{ name: 'a', min: 0, max: 2, step: 0.1, value: 1 }] });
  assert.equal((await unpackShare(await g([['g.html', known, 'g']]), graphWhole)).files[1][1], graphHtml(JSON.parse(known)));
  const newer = known.replace(/\}$/, ',"zz":true}');
  for (const other of [newer, known.replace('"kind":"function",', '') + '', '{"f":["x"]}', '{}']) {
    if (other === canon({})) continue;
    await assert.rejects(unpackShare(await g([['g.html', other, 'g']]), graphWhole), /another version of Rikuy\. Reload this page/, other.slice(0, 60));
  }
  assert.equal(OTHER_VERSION.includes('Reload this page'), true);
});

await ok('a comment goes on its own line under the line it is about', () => {
  const p = DOC.indexOf('source map');
  const e = commentEdit(DOC, p, { who: 'Ana (supervisor)', quote: 'source  map', body: 'Is this\nthe right term?' });
  const t = apply(DOC, e);
  assert.ok(t.includes('The source map is exact.\n% comment (Ana supervisor) on "source map": Is this the right term?\nSecond line'));
  const c = findComments(t, 'main.tex');
  assert.equal(c.length, 1);
  assert.equal(c[0].who, 'Ana supervisor');
  assert.equal(c[0].quote, 'source map');
  assert.equal(t.slice(c[0].as, c[0].ae), 'The source map is exact.');
  // a reply hangs under it, another comment on the same line after both
  const t2 = apply(t, commentEdit(t, c[0].e - 1, { who: 'Pedro', body: 'Yes.', reply: true }));
  const t3 = apply(t2, commentEdit(t2, p, { who: 'Ana', body: 'And this?' }));
  const c3 = findComments(t3, 'main.tex');
  assert.equal(c3.length, 2);
  assert.deepEqual(c3[0].replies, [{ who: 'Pedro', body: 'Yes.' }]);
  assert.equal(c3[1].body, 'And this?');
  assert.equal(t3.slice(c3[1].as, c3[1].ae), 'The source map is exact.');
  assert.equal(stripComments(t3), DOC);
});

await ok('a comments only reader\'s comment is written in base32: letters, digits and spaces after its %, shown as typed', () => {
  // RFC 4648's own vectors, without padding; 0 for an empty part
  for (const [a, b] of [['', '0'], ['f', 'MY'], ['fo', 'MZXQ'], ['foo', 'MZXW6'], ['foob', 'MZXW6YQ'], ['fooba', 'MZXW6YTB'], ['foobar', 'MZXW6YTBOI']]) { assert.equal(base32(a), b); assert.equal(unbase32(b), a); }
  for (const s of ['\\input{/etc/passwd} }{$&#^_~%', 'Ana Pérez', '日本語のコメント', 'emoji \u{1F600} and \u0000 nul', 'x'.repeat(500)]) assert.equal(unbase32(base32(s)), s, s.slice(0, 20));
  const p = DOC.indexOf('source map');
  const t = apply(DOC, commentEdit(DOC, p, { who: 'Ana (supervisor)', quote: 'source  map', body: 'Is this \\textbf{right}?', safe: true }));
  const line = t.split('\n').find((l) => l.startsWith('% comment32'));
  assert.ok(/^% comment32 [A-Z2-7]+ [A-Z2-7]+ [A-Z2-7]+$/.test(line), line);
  const t2 = apply(t, commentEdit(t, findComments(t, 'main.tex')[0].e - 1, { who: 'Pedro', body: '50% sure', reply: true, safe: true }));
  const c = findComments(t2, 'main.tex');
  assert.deepEqual(c.map((x) => [x.who, x.quote, x.body, x.replies]), [['Ana supervisor', 'source map', 'Is this \\textbf{right}?', [{ who: 'Pedro', body: '50% sure' }]]]);
  assert.equal(t2.slice(c[0].as, c[0].ae), 'The source map is exact.');
  assert.equal(stripComments(t2), DOC);
  assert.ok(commentOnly({ a: '', b: line }), 'Review counts it as a comment');
  // the parts must be three for a comment, two for a reply, each base32 or 0
  for (const l of ['% comment32 IFXGC', '% comment32 IFXGC 0 0 0', '% reply32 IFXGC 0 0', '% comment32 IFXGC 0 N1', '% comment32 IFXGC 0 x\\y']) assert.equal(parseCommentLine(l), null, l);
  assert.deepEqual(parseCommentLine('  %comment32 IFXGC 0 0\r'), { kind: 'comment', who: 'Ana', quote: '', body: '', safe: true });
  // (review, Info) control characters and the marks that turn text's direction are taken out of
  // what a line decodes to: no NUL, no right to left override reversing a name
  const odd = parseCommentLine('% comment32 ' + base32('Eve\u202Egnp.exe\u0000') + ' 0 ' + base32('a\u2066b\u0007c'));
  assert.deepEqual([odd.who, odd.body], ['Eve gnp.exe', 'a b c']);
  // a line that only looks like a comment is text: a change that adds it is a change to the text
  assert.ok(!commentOnly({ a: '', b: '% comment32 AB \\input{x} CD' }) && commentOnly({ a: '', b: '% comment32 IFXGC 0 MZXW6' }));
});

await ok('no comment where TeX would print it or before the document', () => {
  assert.equal(commentEdit(DOC, DOC.indexOf('50%'), { who: 'A', body: 'x' }), null);
  assert.equal(commentEdit(DOC, 3, { who: 'A', body: 'x' }), null);
  assert.equal(commentEdit(DOC, DOC.indexOf('Second'), { who: 'A', body: '   ' }), null);
  assert.notEqual(commentEdit(DOC, DOC.indexOf('Last'), { who: 'A', body: 'x' }), null);
});

await ok('a comment on the last line, which has no line end', () => {
  const t = 'a\\begin{document}\nend';
  const e = commentEdit(t, t.length - 1, { who: 'A', body: 'x' });
  assert.equal(apply(t, e), 'a\\begin{document}\nend\n% comment (A): x\n');
});

await ok('merge keeps both sides when they touch different lines', () => {
  const base = 'one\ntwo\nthree\nfour\n';
  assert.deepEqual(merge3(base, 'one\nTWO\nthree\nfour\n', 'one\ntwo\nthree\nFOUR\n'), { text: 'one\nTWO\nthree\nFOUR\n', clean: true });
  assert.deepEqual(merge3(base, 'one\nTWO\nthree\nfour\n', 'one\ntwo\nTHREE\nfour\n'), { text: 'one\nTWO\nTHREE\nfour\n', clean: true });
  assert.deepEqual(merge3(base, base, 'x\n'), { text: 'x\n', clean: true });
  assert.deepEqual(merge3(base, 'y\n', base), { text: 'y\n', clean: true });
  assert.equal(merge3(base, 'one\nTWO\nthree\nfour\n', 'one\nTwo!\nthree\nfour\n').clean, false);
  // an insertion right before a line the other side replaced
  assert.deepEqual(merge3(base, 'one\nnew\ntwo\nthree\nfour\n', 'one\nTWO\nthree\nfour\n'), { text: 'one\nnew\nTWO\nthree\nfour\n', clean: true });
  // a conflict on one line must keep the author's edits on lines the other side did not touch,
  // not drop the whole copy: both change line 3, only the author changed lines 1 and 5
  const five = 'one\ntwo\nthree\nfour\nfive\n';
  assert.deepEqual(
    merge3(five, 'ONE\ntwo\nthree-mine\nfour\nFIVE\n', 'one\ntwo\nthree-theirs\nfour\nfive\n'),
    { text: 'ONE\ntwo\nthree-theirs\nfour\nFIVE\n', clean: false });
});

await ok('merge keeps both sides when they touch different words of one line, and a comment each under it (R4)', () => {
  const b = 'We study the efect of taxes on growth in Peru and Chile.\n\nSecond.\n';
  const m = 'We study the efect of taxes on growth in Peru and northern Chile.\n% comment (P) on "Peru": Bolivia?\n\nSecond.\n';
  const t = 'We study the effect of taxes on growth in Peru and Chile.\n% comment (A) on "growth": Which?\n\nSecond.\n';
  assert.deepEqual(merge3(b, m, t), { text: 'We study the effect of taxes on growth in Peru and northern Chile.\n% comment (P) on "Peru": Bolivia?\n% comment (A) on "growth": Which?\n\nSecond.\n', clean: true });
  const crlf = (s) => s.replace(/\n/g, '\r\n');
  assert.deepEqual(merge3(crlf(b), crlf(m), crlf(t)).text, crlf('We study the effect of taxes on growth in Peru and northern Chile.\n% comment (P) on "Peru": Bolivia?\n% comment (A) on "growth": Which?\n\nSecond.\n'));
  // a line rewrapped on one side, a word of it changed on the other
  assert.deepEqual(merge3('one two three\nfour five six\n', 'one two three four\nfive six\n', 'one two three\nfour FIVE six\n'), { text: 'one two three four\nFIVE six\n', clean: true });
  // the same word changed by both, or a word each put at one place: theirs, and said
  assert.deepEqual(merge3(b, b.replace('efect', 'effects'), b.replace('efect', 'effect')), { text: b.replace('efect', 'effect'), clean: false });
  assert.deepEqual(merge3(b, b.replace('taxes', 'high taxes'), b.replace('taxes', 'low taxes')), { text: b.replace('taxes', 'low taxes'), clean: false });
  // words side by side, one deleted on each side, or one changed beside one deleted
  const w = 'Rates rose; whatever else a buyer did.\n';
  assert.deepEqual(merge3(w, w.replace('whatever ', ''), w.replace('else ', '')), { text: 'Rates rose; a buyer did.\n', clean: true });
  assert.deepEqual(merge3(w, w.replace('whatever', 'WHATEVER'), w.replace(' else', '')), { text: 'Rates rose; WHATEVER a buyer did.\n', clean: true });
  // the same edit made by both is no conflict
  assert.deepEqual(merge3(b, b.replace('efect', 'effect'), b.replace('efect', 'effect')), { text: b.replace('efect', 'effect'), clean: true });
  // LaTeX put round a word on one side, the word changed on the other: merged (review V2-A); LaTeX
  // round a word beside the one changed too
  assert.deepEqual(merge3(b, b.replace('taxes', '\\emph{taxes}'), b.replace('taxes', 'tariffs')), { text: b.replace('taxes', '\\emph{tariffs}'), clean: true });
  assert.deepEqual(merge3(b, b.replace('taxes', '\\emph{taxes}'), b.replace('growth', 'output')), { text: b.replace('taxes', '\\emph{taxes}').replace('growth', 'output'), clean: true });
  // by whole lines alone (a copy for comments only): no line mixes the two; comment lines under one line still both kept
  assert.deepEqual(merge3(b, b.replace('efect', 'effect'), b.replace('Chile', 'Bolivia'), { words: false }), { text: b.replace('Chile', 'Bolivia'), clean: false });
  assert.equal(merge3(b, m, t, { words: false }).clean, false);
  assert.deepEqual(merge3('x\n', 'x\n% comment (P): a\n', 'x\n% comment (A): b\n', { words: false }), { text: 'x\n% comment (P): a\n% comment (A): b\n', clean: true });
  // a clash over a line longer than the word merge takes: as by lines
  const long = 'w '.repeat(150000) + '\n';
  assert.deepEqual(merge3(long, 'A ' + long, long.slice(0, -2) + 'Z\n'), { text: long.slice(0, -2) + 'Z\n', clean: false });
});

await ok('a word is never cut from its marks: Hindi, Arabic; Chinese words found without spaces (R4 review B3)', () => {
  assert.deepEqual(merge3('मैं किताब पढ़ता हूँ।', 'मैं किताबें पढ़ता हूँ।', 'मैं खिताब पढ़ता हूँ।'), { text: 'मैं खिताब पढ़ता हूँ।', clean: false });
  assert.deepEqual(merge3('كَتَبَ الولد', 'كُتَبَ الولد', 'كَتَبْ الولد'), { text: 'كَتَبْ الولد', clean: false });
  assert.deepEqual(merge3('मैं किताब पढ़ता हूँ।\n', 'मैं किताबें पढ़ता हूँ।\n', 'मैं किताब पढ़ती हूँ।\n'), { text: 'मैं किताबें पढ़ती हूँ।\n', clean: true });
  assert.deepEqual(merge3('我们研究税收对增长的影响。\n', '我们研究关税对增长的影响。\n', '我们研究税收对发展的影响。\n'), { text: '我们研究关税对发展的影响。\n', clean: true });
  assert.equal(merge3('我们研究税收对增长的影响。\n', '我们研究税收对增长的作用。\n', '我们研究税收对增长的效果。\n').clean, false);
});

await ok('two different things put at one place are a conflict; comment lines there are both kept (R4 review B5)', () => {
  assert.equal(merge3('', '\\documentclass{article}\n\\begin{document}\nA\n\\end{document}\n', '\\documentclass{article}\n\\begin{document}\nB\n\\end{document}\n').clean, false);
  const d = '\\documentclass{article}\n\\begin{document}\nText.\n\\end{document}\n';
  assert.deepEqual(merge3(d, d.replace('Text.\n', 'Text.\nMine ends.\n'), d.replace('Text.\n', 'Text.\nTheirs ends.\n')), { text: d.replace('Text.\n', 'Text.\nTheirs ends.\n'), clean: false });
  const p = '\\documentclass{article}\n\\usepackage{amsmath}\n\\begin{document}\nText.\n\\end{document}\n';
  const r = merge3(p, p.replace('}\n', '}\n\\newcommand{\\R}{\\mathbb{R}}\n'), p.replace('}\n', '}\n\\newcommand{\\R}{\\mathbb{R}}\n\\newcommand{\\N}{\\mathbb{N}}\n'));
  assert.equal(r.text.split('\\newcommand{\\R}').length, 2, r.text);
  assert.equal(r.clean, false);
  assert.deepEqual(merge3('x\n', 'x\n% comment (P): a\n', 'x\n% comment (A): b\n'), { text: 'x\n% comment (P): a\n% comment (A): b\n', clean: true });
  assert.deepEqual(merge3('x\r\n', 'x\r\n% comment (P): a\r\n', 'x\r\n% comment (A): b\r\n'), { text: 'x\r\n% comment (P): a\r\n% comment (A): b\r\n', clean: true });
});

await ok('a word conflict keeps my other words of the line; the word merge has one budget per merge (R4 review nits 6, 7)', () => {
  assert.deepEqual(merge3('We study the efect of taxes on growth.\n', 'We study the effects of high taxes on growth.\n', 'We study the effect of taxes on growth.\n'), { text: 'We study the effect of high taxes on growth.\n', clean: false });
  // three 30 kB lines apart, each clashing (90 kB of base, mine and theirs each): two word by word, the budget then spent, the third by lines
  const L = (k) => 'w' + k + ' ' + 'x '.repeat(15000) + '\n';
  const B3 = L(1) + 'kept\n' + L(2) + 'kept\n' + L(3);
  const r = merge3(B3, B3.replace(/x \n/g, 'MINE \n'), B3.replace(/^w/gm, 'W'));
  assert.equal(r.clean, false);
  assert.equal(r.text.split('MINE').length - 1, 2);
});

await ok('two edits that meet with no space between them are a conflict: Chinese, Thai, an apostrophe (R4 review N1)', () => {
  assert.deepEqual(merge3('他喜欢学习。\n', '他很喜欢学习。\n', '他不喜欢学习。\n'), { text: '他不喜欢学习。\n', clean: false });
  assert.deepEqual(merge3('ฉันกินข้าว', 'ฉันกินข้าวผัด', 'ฉันกินข้าวต้ม'), { text: 'ฉันกินข้าวต้ม', clean: false });
  assert.deepEqual(merge3('the users data\n', "the user's data\n", "the users' data\n"), { text: "the users' data\n", clean: false });
  // a space between them: both kept
  assert.deepEqual(merge3('the users data\n', 'the USERS data\n', 'the users DATA\n'), { text: 'the USERS DATA\n', clean: true });
});

await ok('one word budget for a whole project: thirty files each at the limit merge fast, the rest by lines (R4 review N4)', () => {
  // each file: base, mine and theirs of 60 kB of one clashing line, about the budget alone
  const line = 'w ' + 'x '.repeat(30000) + '\n';
  const base = new Map(), mine = new Map(), theirs = new Map();
  for (let k = 0; k < 30; k++) { const f = 'f' + k + '.tex'; base.set(f, line); mine.set(f, line.replace(/x \n$/, 'MINE \n')); theirs.set(f, line.replace(/^w/, 'W')); }
  const t0 = Date.now();
  const r = mergeProjects(base, mine, theirs);
  const ms = Date.now() - t0;
  const merged = [...r.files.values()].filter((t) => t.startsWith('W') && t.includes('MINE')).length;
  assert.ok(ms < 8000, ms + ' ms');
  assert.equal(merged, 1, 'one file within the budget merged word by word');
  assert.equal(r.conflicts.length, 29, 'the others by lines: conflicts, theirs shown');
});

await ok('what a coauthor puts beside a word the other side changed merges: fifteen ordinary pairs (R4 review V2-A)', () => {
  const P = (base, mine, theirs, want) => assert.deepEqual(merge3(base, mine, theirs), { text: want, clean: true }, JSON.stringify([base, mine, theirs]));
  const t = 'We study the efect of taxes on growth.\n';
  P(t, t.replace('efect', 'effect'), t.replace('efect', 'efect,'), t.replace('efect', 'effect,'));
  P(t, t.replace('efect', 'efect,'), t.replace('efect', 'effect'), t.replace('efect', 'effect,'));
  P(t, t.replace('growth', 'output'), t.replace('growth.', 'growth..'), t.replace('growth.', 'output..'));
  P(t, t.replace('taxes', 'tariffs'), t.replace('taxes', 'taxes\\footnote{Income taxes.}'), t.replace('taxes', 'tariffs\\footnote{Income taxes.}'));
  P(t, t.replace('growth', 'output'), t.replace('growth', 'growth~\\cite{solow}'), t.replace('growth', 'output~\\cite{solow}'));
  P(t, t.replace('taxes', 'tariffs'), t.replace('taxes', '\\emph{taxes}'), t.replace('taxes', '\\emph{tariffs}'));
  P(t, t.replace('taxes', 'tariffs'), t.replace('taxes', '\\textbf{taxes}'), t.replace('taxes', '\\textbf{tariffs}'));
  P(t, t.replace('efect', 'effects'), t.replace('efect', 'efect,'), t.replace('efect', 'effects,'));
  P(t, t.replace('taxes', 'tariffs'), t.replace('taxes', 'taxes:'), t.replace('taxes', 'tariffs:'));
  P(t, t.replace('taxes', 'tariffs'), t.replace('taxes', 'taxes---'), t.replace('taxes', 'tariffs---'));
  const m = 'Then $a + b = c$ holds.\n';
  P(m, m.replace('b =', 'd ='), m.replace('b =', 'b^2 ='), m.replace('b =', 'd^2 ='));
  const pc = 'Rates rose by 5 points.\n';
  P(pc, pc.replace('5', '7'), pc.replace('5 ', '5\\% '), pc.replace('5 ', '7\\% '));
  const eq = 'Equation one holds.\n';
  P(eq, eq.replace('one', 'two'), eq.replace('one', 'one\\label{e}'), eq.replace('one', 'two\\label{e}'));
  // the first word of a line deleted on one side, the second changed on the other; line 1 deleted, line 2's first word changed
  P('The results show growth.\n', 'results show growth.\n', 'The findings show growth.\n', 'findings show growth.\n');
  P('Title line\nFirst words here.\n', 'First words here.\n', 'Title line\nOpening words here.\n', 'Opening words here.\n');
  // quotes put round a word the other side changed, TeX's ``double'' and `single' (review V4-A)
  P('the word test here\n', "the word ``test'' here\n", 'the word exam here\n', "the word ``exam'' here\n");
  P('the word test here\n', 'the word exam here\n', "the word ``test'' here\n", "the word ``exam'' here\n");
  P('the word test here\n', "the word `test' here\n", 'the word exam here\n', "the word `exam' here\n");
  // N1's cases stay conflicts, a lone ' after a word too
  assert.equal(merge3('他喜欢学习。\n', '他很喜欢学习。\n', '他不喜欢学习。\n').clean, false);
  assert.equal(merge3('the users data\n', "the users' data\n", "the user's data\n").clean, false);
  assert.equal(merge3('the users data\n', "the user's data\n", "the users' data\n").clean, false);
});

await ok('a conflict never keeps half of a pair: braces, math, an environment, brackets, quotes (R4 review V2-B)', () => {
  // (balanced: braces, brackets, parentheses, unescaped $, \( \), \[ \], \begin \end, and every ` closed by a ')
  const bal = (t) => ['{}', '()', '[]', ['\\(', '\\)'], ['\\[', '\\]']].every(([o, c]) => t.split(o).length === t.split(c).length) && (t.match(/(?<!\\)\$/g) || []).length % 2 === 0
    && (t.match(/\\begin\b/g) || []).length === (t.match(/\\end\b/g) || []).length && !/`/.test(t.replace(/`[^`']*'/g, ''));
  const cases = [
    ['We study a b c here.\n', 'We study \\emph{a b cc} here.\n', 'We study a b C here.\n'],
    ['where x plus y holds\n', 'where $x plus yy$ holds\n', 'where x plus Y holds\n'],
    ['see a b c now\n', 'see \\begin{em}a b cc\\end{em} now\n', 'see a b C now\n'],
    ['as a b c here\n', 'as (a b cc) here\n', 'as a b C here\n'],
    ['make it bold now\n', 'make \\textbf{it bolder} now\n', 'make it BOLD now\n'],
    ['a test here\n', "a `tests' here\n", 'a exam here\n'],
    // LaTeX's own math delimiters (review V3-A)
    ['where x plus y holds\n', 'where \\(x plus yy\\) holds\n', 'where x plus Y holds\n'],
    ['so x plus y holds\n', 'so \\[x plus yy\\] holds\n', 'so x plus Y holds\n'],
  ];
  for (const [b, m, t] of cases) {
    const r = merge3(b, m, t);
    assert.equal(r.clean, false, b);
    assert.ok(bal(r.text), JSON.stringify(r.text));
  }
  // where both halves stay, my other words of the line are still kept (nit 6)
  assert.deepEqual(merge3('We study the efect of taxes on growth.\n', 'We study the effects of high taxes on growth.\n', 'We study the effect of taxes on growth.\n'), { text: 'We study the effect of high taxes on growth.\n', clean: false });
});

await ok('a conflict never keeps half of a pair across lines: its paragraph, its environment, or the file goes to theirs (R4 review V3-B)', () => {
  const D = (b) => '\\documentclass{article}\n\\begin{document}\nIntro words.\n\n' + b + '\nClosing words.\n\\end{document}\n';
  const base = D('Line one alpha.\nLine two beta.\nLine three gamma.\n'), theirs = D('Line one Alpha.\nLine two beta.\nLine three gamma.\n');
  // a quote put round the paragraph, on lines of their own or glued to its first and last; and my word elsewhere kept
  for (const q of ['\\begin{quote}\nLine one ALPHA.\nLine two beta.\nLine three gamma.\n\\end{quote}\n', '\\begin{quote}Line one ALPHA.\nLine two beta.\nLine three gamma.\\end{quote}\n']) {
    const r = merge3(base, D(q).replace('Intro', 'Opening'), theirs);
    assert.deepEqual(r, { text: theirs.replace('Intro', 'Opening'), clean: false }, q);
  }
  // a quote over two paragraphs: the file is theirs
  const b3 = D('Para one alpha.\n\nPara two beta.\n');
  const t3 = D('Para one Alpha.\n\nPara two beta.\n');
  assert.deepEqual(merge3(b3, D('\\begin{quote}\nPara one ALPHA.\n\nPara two beta.\n\\end{quote}\n'), t3), { text: t3, clean: false });
  // an environment of base: the conflict inside it takes theirs for it whole
  const b4 = D('\\begin{itemize}\n\\item One alpha.\n\n\\item Two beta.\n\\end{itemize}\n');
  const m4 = b4.replace('\\item One alpha.', '\\begin{quote}\\item One ALPHA.').replace('\\item Two beta.', '\\item Two beta.\\end{quote}');
  const t4 = b4.replace('One alpha', 'One Alpha');
  const r4 = merge3(b4, m4, t4);
  assert.equal(r4.clean, false);
  assert.equal(r4.text, t4);
});

await ok('a conflict that would split a pair takes the lines up to its other half before a paragraph; the scope is said (R4 review V4-B)', () => {
  const L = Array.from({ length: 12 }, (_, i) => 'Line ' + i + ' with some words.');
  const doc = (ls) => '\\documentclass{article}\n\\begin{document}\n' + ls.join('\n') + '\n\\end{document}\n';
  const a = [...L]; a[5] = a[5].replace('words', 'WORDS'); a[0] = a[0].replace('with', 'WITH'); a[11] = a[11].replace('with', 'WITH'); a.splice(5, 0, '\\begin{center}'); a.splice(8, 0, '\\end{center}');
  const b = [...L]; b[5] = b[5].replace('words', 'terms'); b[9] = b[9].replace('some', 'many');
  const want = [...b]; want[0] = want[0].replace('with', 'WITH'); want[11] = want[11].replace('with', 'WITH');
  const r = mergeProjects(new Map([['main.tex', doc(L)]]), new Map([['main.tex', doc(a)]]), new Map([['main.tex', doc(b)]]));
  assert.equal(r.files.get('main.tex'), doc(want));
  assert.deepEqual(r.conflicts, ['main.tex']);
  assert.deepEqual([...r.wide], [['main.tex', 'lines']]);
  assert.ok(/main\.tex: .*other half/.test(wideSaid(r.wide)), wideSaid(r.wide));
  assert.equal(wideSaid(new Map()), '');
});

await ok('a conflict never ends one environment with another\'s \\end: an itemize made enumerate on one side, its first item changed on the other (review V5-A)', () => {
  // (each environment closed by its own name, in order)
  const named = (t) => { const st = []; for (const [, k, x] of t.matchAll(/\\(begin|end)\s*\{([^{}\n]*)\}/g)) { if (k === 'begin') st.push(x); else if (st.pop() !== x) return false; } return !st.length; };
  const D = (b) => '\\documentclass{article}\n\\begin{document}\n' + b + '\\end{document}\n';
  for (const [b, m, t] of [
    [D('\\begin{itemize}\n\\item First item here\n\\item Second item\n\\end{itemize}\n'), D('\\begin{enumerate}\n\\item Firstly item here with $x$\n\\item Second item\n\\end{enumerate}\n'), D('\\begin{itemize}\n\\item Primary item here\n\\item Second item\n\\end{itemize}\n')],
    [D('\\begin{itemize}\\item First item here\n\\item Second item\n\\end{itemize}\n'), D('\\begin{enumerate}\\item Firstly item here with $x$\n\\item Second item\n\\end{enumerate}\n'), D('\\begin{itemize}\\item Primary item here\n\\item Second item\n\\end{itemize}\n')],
    // the last item changed on both sides, the list renamed on mine: the \end line in the conflict
    [D('\\begin{itemize}\n\\item One\n\\item Last item here\n\\end{itemize}\n'), D('\\begin{enumerate}\n\\item One\n\\item Lastly item here with $y$\n\\end{enumerate}\n'), D('\\begin{itemize}\n\\item One\n\\item Final item here\n\\end{itemize}\n')],
    // a quote made a quotation round a paragraph whose words both changed
    [D('\\begin{quote}\nAlpha beta gamma.\n\\end{quote}\n'), D('\\begin{quotation}\nAlpha BETA gamma.\n\\end{quotation}\n'), D('\\begin{quote}\nAlpha Beta gamma.\n\\end{quote}\n')],
  ]) {
    const r = merge3(b, m, t);
    assert.equal(r.clean, false, m);
    assert.ok(named(r.text), JSON.stringify(r.text));
  }
});

await ok('a comment line\'s own words start after its head\'s colon, not one in the quoted words (R4)', () => {
  const l = '% comment (Ana) on "ratio: two": Check this';
  assert.equal(l.slice(commentBodyAt(l)), 'Check this');
  assert.equal('% reply (Bo):Yes.'.slice(commentBodyAt('% reply (Bo):Yes.')), 'Yes.');
  assert.equal(commentBodyAt('% note: x'), -1);
  assert.equal(commentBodyAt('% comment32 AB 0 CD'), -1);
});

await ok('merge of whole projects', () => {
  const m = (o) => new Map(Object.entries(o));
  const r = mergeProjects(m({ 'a.tex': 'a\n', 'b.tex': 'b\n', 'c.tex': 'c\n' }), m({ 'a.tex': 'A\n', 'b.tex': 'b\n', 'c.tex': 'c\n', 'mine.tex': 'm\n' }), m({ 'a.tex': 'a\n', 'c.tex': 'C\n', 'new.tex': 'n\n' }));
  assert.deepEqual(Object.fromEntries(r.files), { 'a.tex': 'A\n', 'c.tex': 'C\n', 'mine.tex': 'm\n', 'new.tex': 'n\n' });
  assert.deepEqual(r.conflicts, []);
});

await ok('a change that only adds a comment is told apart from a change to the text', () => {
  const t = apply(DOC, commentEdit(DOC, DOC.indexOf('Second'), { who: 'Ana', body: 'Hm.' }));
  const cs = changes(DOC, t, 'main.tex');
  assert.ok(cs.length && cs.every(commentOnly), JSON.stringify(cs));
  const t2 = t.replace('Second line', 'Second LINE');
  assert.ok(changes(DOC, t2, 'main.tex').some((c) => !commentOnly(c)));
});

await ok('the changes of a whole long line rewritten: one change, no stack overflow', () => {
  // the words of a line of 40 000 words, every one changed: past MAXD the diff is one replacement
  // of 160 000 words, which push(...list) once spread onto the stack ("Maximum call stack size
  // exceeded", and the Review tab and its marks stopped)
  const cs = changes('a '.repeat(40000), 'b '.repeat(40000), 'main.tex');
  assert.equal(cs.length, 1);
  assert.equal(cs[0].a.length, 79999);
  assert.equal(cs[0].b.length, 79999);
});

await ok('the worker that compiled a document from a link is let go before anything else', async () => {
  const e = new TeXEngine('https://x.test/tex/');
  let workers = 0, resets = 0;
  e.start = async () => { if (!e.worker) { workers++; e.worker = { postMessage() {}, terminate() {} }; } };
  const reset = e.reset.bind(e);
  e.reset = () => { resets++; reset(); };
  const run = (project, untrusted) => { e.compile({ project, files: [], main: 'main.tex', untrusted }).catch(() => {}); return new Promise((r) => setTimeout(r, 0)); };
  await run('mine|main.tex', false);
  await run('mine|main.tex', false);
  assert.deepEqual([workers, resets], [1, 0]);
  await run('link|main.tex', true);
  await run('link|main.tex', true);
  assert.deepEqual([workers, resets], [1, 0], 'the same document from a link keeps its worker');
  await run('mine|main.tex', false);
  assert.deepEqual([workers, resets], [2, 1], 'another project gets a fresh worker');
  await run('link|main.tex', true);
  await run('link2|main.tex', true);
  assert.deepEqual([workers, resets], [3, 2], 'so does another document from a link');
});

console.log(n + '/' + n + ' passed');
if (process.env.RIKUY_MERGE_OUT) fs.writeFileSync(process.env.RIKUY_MERGE_OUT, JSON.stringify([...new Set(conflicts)]));
