// The hosted site's question pages and comparison page (answer pages for people and for AI
// search): plain static HTML beside the app, written by appFiles (build/app.mjs) into dist/ as
// <slug>.html, which Cloudflare Pages answers at /<slug>. Each source in build/pages/ holds the
// page's own text and head, and four placeholders the build fills: {{SITE}}, {{STYLE}} (the one
// inline style sheet, STYLE, which style-src 'unsafe-inline' allows), {{HEADER}}, {{FOOTER}} and
// {{LD}} (schema.org data: the page, and Rikuy as the app it describes). No page runs a script.
import fs from 'node:fs';
import path from 'node:path';

const DIR = path.join(path.dirname(new URL(import.meta.url).pathname), 'pages');

// slug (the address Pages answers it at, without .html), the short name the lists use, and the
// one line llms.txt gives it
export const PAGES = [
  ['overleaf-alternative-without-an-account', 'An Overleaf alternative without an account', 'Rikuy opens in the browser with no account; TeX Live 2026 compiles there, and documents stay on the device.'],
  ['convert-word-to-latex', 'Convert Word (.docx) to LaTeX in the browser', 'A Word .docx opened in Rikuy becomes a LaTeX project, converted by pandoc in the browser.'],
  ['latex-editor-type-on-the-page', 'A LaTeX editor where you type on the typeset page, like Word', 'Typing on the typeset page, what can be edited there, and how the LaTeX source stays up to date.'],
  ['open-an-overleaf-zip-offline', 'Open and edit an Overleaf .zip project offline', 'An Overleaf project downloaded as its source .zip, opened and edited in the browser, offline after one visit.'],
  ['rikuy-vs-overleaf-vs-lyx', 'Rikuy vs Overleaf vs LyX', 'Where each of the three is the better choice, set out side by side.']
];
export const pageFiles = () => PAGES.map(([slug]) => slug + '.html');

const STYLE = `<style>
:root{color-scheme:light dark;--bar:#DCEAF7;--bar-ink:#13314F;--bar-mute:#3E5470;--desk:#DCE1E7;--paper:#fff;--ink:#1b1f24;--mute:#4a5560;--line:#c5d0dc;--link:#1a5a96;--accent:#2B74B0}
@media (prefers-color-scheme:dark){:root{--bar:#1C2A3A;--bar-ink:#E6EEF6;--bar-mute:#B7C6D6;--desk:#121820;--paper:#1A222C;--ink:#E8EEF4;--mute:#B7C6D6;--line:#334454;--link:#8CB8E8;--accent:#5B9BD5}}
*{box-sizing:border-box}
body{margin:0;background:var(--desk);color:var(--ink);font:17px/1.6 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif}
a{color:var(--link)}
header{background:var(--bar);color:var(--bar-ink);border-bottom:1px solid var(--line)}
header nav,main,footer{max-width:46rem;margin:0 auto;padding:0 1.25rem}
header nav{display:flex;flex-wrap:wrap;gap:.25rem 1.25rem;align-items:baseline;padding-top:.75rem;padding-bottom:.75rem}
header .brand{font-weight:700;font-size:1.15rem;color:var(--bar-ink);text-decoration:none}
header a{color:var(--bar-ink)}
main{background:var(--paper);padding-top:1.5rem;padding-bottom:2rem;margin-top:1.25rem;margin-bottom:1.25rem;border:1px solid var(--line);border-radius:6px}
h1{font-size:1.9rem;line-height:1.25;margin:.25rem 0 1rem}
h2{font-size:1.3rem;line-height:1.3;margin:2rem 0 .5rem}
p.answer{font-size:1.1rem}
li{margin:.25rem 0}
code{font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;font-size:.92em}
.tablewrap{overflow-x:auto;margin:1rem 0}
table{border-collapse:collapse;width:100%;min-width:36rem;font-size:.95rem}
caption{text-align:left;color:var(--mute);margin-bottom:.5rem}
th,td{border:1px solid var(--line);padding:.5rem .6rem;text-align:left;vertical-align:top}
th[scope=row]{min-width:6.5rem}
thead th{background:var(--bar);color:var(--bar-ink)}
p.cta{margin-top:2rem}
a.button{display:inline-block;background:var(--accent);color:#fff;text-decoration:none;font-weight:600;padding:.55rem 1.1rem;border-radius:4px;margin-right:.5rem}
footer{color:var(--mute);font-size:.95rem;padding-bottom:2rem}
footer ul{list-style:none;padding:0;display:flex;flex-wrap:wrap;gap:.25rem 1.25rem}
:focus-visible{outline:2px solid var(--accent);outline-offset:2px}
@media (max-width:40rem){body{font-size:16px}h1{font-size:1.55rem}main{margin-top:0;border-left:0;border-right:0;border-radius:0}}
</style>`;

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

function header(site) {
  return '<header><nav aria-label="Rikuy"><a class="brand" href="' + esc(site) + '">Rikuy</a><a href="' + esc(site) + '">Open the editor</a><a href="' + esc(site) + 'rikuy-vs-overleaf-vs-lyx">Rikuy vs Overleaf vs LyX</a></nav></header>';
}
function footer(site, slug) {
  const items = PAGES.filter(([s]) => s !== slug).map(([s, name]) => '<li><a href="' + esc(site + s) + '">' + esc(name) + '</a></li>').join('');
  return '<footer><nav aria-label="More about Rikuy"><ul><li><a href="' + esc(site) + '">Rikuy, the editor</a></li>' + items
    + '<li><a href="' + esc(site) + 'llms.txt">For AI agents</a></li><li><a href="https://github.com/pdfrackebrandt/rikuy">Source code</a></li></ul></nav>'
    + '<p>Rikuy is free and open source (AGPL-3.0).</p></footer>';
}

export function pageHtml(slug, site, structured) {
  const src = fs.readFileSync(path.join(DIR, slug + '.html'), 'utf8');
  const title = /<title>([^<]+)<\/title>/.exec(src)[1];
  const description = /<meta name="description" content="([^"]+)">/.exec(src)[1];
  const ld = {
    '@context': 'https://schema.org',
    '@type': 'WebPage',
    name: title,
    description,
    url: site + slug,
    inLanguage: 'en',
    isPartOf: { '@type': 'WebSite', name: 'Rikuy', url: site },
    about: structured
  };
  const fill = { SITE: site, STYLE, HEADER: header(site), FOOTER: footer(site, slug), LD: JSON.stringify(ld).replace(/</g, '\\u003c') };
  const out = src.replace(/\{\{([A-Z]+)\}\}/g, (m, k) => { if (!(k in fill)) throw new Error(slug + ': unknown placeholder ' + m); return fill[k]; });
  if (/\{\{/.test(out)) throw new Error(slug + ': a placeholder is left');
  return out;
}

export function writePages(OUT, site, structured) {
  for (const [slug] of PAGES) fs.writeFileSync(path.join(OUT, slug + '.html'), pageHtml(slug, site, structured));
}

// the section llms.txt ends its description with
export function llmsPages(site) {
  return '\n## Pages that answer questions\n\n' + PAGES.map(([s, name, line]) => '- [' + name + '](' + site + s + '): ' + line).join('\n') + '\n';
}
