// The header and the footer typed on the page, as in Word: a double click in a page's top or
// bottom margin (or Header › Edit header) opens its three places, left, centre and right, as
// fields where the header or footer is drawn; the Header & Footer tab shows meanwhile (CONTEXTS
// in src/ribbon/order.js), and Escape, Close header and footer or a press on the text closes
// them. A place holds LaTeX as fancyhdr takes it (\thepage is the page's number): typed text is
// written to \fancyhead or \fancyfoot as it is typed, one step of history for each run of
// typing in one place (src/pagesrc.js slotEdits through App.pageSlotSteps). In a two sided
// document a place is the odd or the even pages', the page's own.

import { mk } from './dom.js';
import { mapPos } from '../wrap.js';

const POS = ['L', 'C', 'R'], NAMES = ['left', 'center', 'right'];

export function installHeaderFooter(app) {
  // (where the caret stood before a double click's first press in a margin, which moved it to the
  // text's start: Escape and Close give that place back)
  // (a press counts as the first unless one came just before: a click on the ribbon a moment
  // earlier made the double click's first press a second one)
  let before = null;
  app.root.addEventListener('mousedown', (e) => {
    if (app.hf || (e.detail > 1 && before && e.timeStamp - before.t < 700)) return;
    const pg = e.target.closest && e.target.closest('.page'), pb = pg && pg.querySelector('.pb'), r = pb && pb.getBoundingClientRect();
    before = r && (e.clientY < r.top || e.clientY > r.bottom) ? { c: app.caretNow(), t: e.timeStamp } : null;
  }, true);
  app.root.addEventListener('dblclick', (e) => {
    const pg = e.target.closest && e.target.closest('.page');
    if (!pg || app.hf || !pg.querySelector('.pb')) return;
    const pb = pg.querySelector('.pb').getBoundingClientRect();
    const where = e.clientY < pb.top ? 'head' : e.clientY > pb.bottom ? 'foot' : null;
    if (!where) return;
    e.preventDefault();
    hfOpen(app, where, { page: [...app.root.querySelectorAll(':scope > .page')].indexOf(pg), back: before && e.timeStamp - before.t < 1500 ? before.c : null });
  });
  // a press on the text closes them, as in Word
  app.root.addEventListener('mousedown', (e) => { if (app.hf && !e.target.closest('.hfedit')) hfClose(app, false); }, true);
}

// the page the caret is on, else the first one in sight
function pageInView(app) {
  const pages = [...app.root.querySelectorAll(':scope > .page')];
  const c = getSelection().rangeCount ? getSelection().getRangeAt(0).startContainer : null;
  const el = c && (c.nodeType === 1 ? c : c.parentElement);
  const mine = el && el.closest && el.closest('.page');
  if (mine && pages.includes(mine)) return pages.indexOf(mine);
  const top = app.desk ? app.desk.getBoundingClientRect().top : 0;
  const k = pages.findIndex((p) => p.getBoundingClientRect().bottom > top + 40);
  return Math.max(0, k);
}

// The places' text for a page: those of the style the document's pages take (fancyhdr's or a
// \fancypagestyle of its own, KOMA's scrheadings, or LaTeX's: plain's number at the foot, a
// book's running head), on the page's side
function slotsOf(app, k, where) {
  const L = app.layout, pg = app.plan && app.plan[k];
  const page = app.model.opts.page || {};
  const side = L.g.twoside && pg && pg.num % 2 === 0 ? 'E' : 'O';
  const W = where === 'head' ? 'H' : 'F';
  const S = page.slots || (page.style === 'empty' ? {} : { FOC: '\\thepage', FEC: '\\thepage' });
  return { side, texts: POS.map((p) => S[W + side + p] || '') };
}

export function hfOpen(app, where, o = {}) {
  if (!app.model || !app.layout.pages.length) return false;
  // (where the caret stood in the text, given back by Escape and Close as Word's: each place
  // written rebuilt the page with no caret, and typing after Escape went to the text's start)
  // (opened again while open, Go to Footer: the place noted first, unless the caret is in the
  // text now, the fields left open behind it, which is the place then; and only with the text it
  // is a place of, which the fields' own writes alone change)
  const kept = (b) => b && app.files.has(b.f) && app.src(b.f) === b.text;
  const now = app.hf ? app.caretNow() : null;
  const c0 = app.hf ? (now && !now.ghost ? now : null) : o.back || app.caretNow();
  const back = c0 && !c0.ghost && c0.f != null ? { f: c0.f, p: c0.a, bias: -1, text: app.src(c0.f) } : app.hf && kept(app.hf.back) ? app.hf.back : null;
  hfClose(app, false);
  let k = Math.min(app.layout.pages.length - 1, o.page != null && o.page >= 0 ? o.page : pageInView(app));
  // (R1) a landscape page's header runs down its side: the fields go over the nearest upright page's
  const up = (j) => app.layout.pages[j] && !app.layout.pages[j].el.classList.contains('land');
  if (!up(k)) for (let d = 1; d < app.layout.pages.length; d++) { if (up(k - d)) { k -= d; break; } if (up(k + d)) { k += d; break; } }
  const P = app.layout.pages[k];
  const { side, texts } = slotsOf(app, k, where);
  const two = !!app.layout.g.twoside;
  const name = (where === 'head' ? 'Header' : 'Footer') + (two ? (side === 'E' ? ' (even pages)' : ' (odd pages)') : '');
  const box = mk('div', 'hfedit ' + where);
  box.setAttribute('role', 'group');
  box.setAttribute('aria-label', name);
  box.contentEditable = 'false';
  box.append(mk('span', 'hf-tag', name));
  const inputs = POS.map((p, i) => {
    const inp = mk('input', 'hf-in hf-' + NAMES[i]);
    inp.type = 'text';
    inp.value = texts[i];
    inp.spellcheck = false;
    inp.setAttribute('aria-label', (where === 'head' ? 'Header ' : 'Footer ') + NAMES[i]);
    inp.placeholder = i === 1 ? (where === 'head' ? 'Header' : 'Footer') : '';
    inp.title = TITLE;
    let t = 0;
    // (base: the place's text as the source has it, which typing is told apart from)
    inp.base = texts[i];
    const write = () => { clearTimeout(t); t = 0; hfWrite(app, where, i, inp); };
    inp.addEventListener('input', () => { clearTimeout(t); t = setTimeout(write, 350); });
    inp.addEventListener('change', write);
    inp.addEventListener('focus', () => { if (app.hf) app.hf.last = inp; });
    inp.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); write(); hfClose(app, true); }
      else if (e.key === 'Enter') { e.preventDefault(); write(); }
    });
    inp.flush = () => { if (t || inp.value !== inp.base) write(); };
    return inp;
  });
  box.append(...inputs);
  // (outside the page's editable text: the page's own keys and typing never reach the fields)
  document.body.appendChild(box);
  P.el.classList.add('hf-' + where);
  app.root.classList.add('hf-on');
  app.hf = { where, k, side, inputs, el: box, P, last: inputs[POS.indexOf(o.slot || 'L')] || inputs[0], back };
  const place = () => hfPlace(app);
  app.hf.place = place;
  app.desk.addEventListener('scroll', place, { passive: true });
  window.addEventListener('resize', place);
  app.hf.ro = typeof ResizeObserver === 'function' ? new ResizeObserver(place) : null;
  if (app.hf.ro) app.hf.ro.observe(app.root);
  place();
  // (a field out of the desk's sight is hidden and takes no keys: the page scrolls to it first)
  if (box.style.visibility === 'hidden' && app.desk) {
    const d = app.desk.getBoundingClientRect(), y = parseFloat(box.style.top) || 0;
    app.desk.scrollTop += y - d.top - Math.min(120, d.height / 3);
    place();
  }
  app.hf.last.focus();
  app.ribbonSync();
  if (app.rbTabs && app.rbTabs.includes('headfoot')) app.selectTab('headfoot');
  return true;
}

// The fields over the page's header or footer, where TeX sets it (src/layout.js: the head's
// baseline headsep above the text, the foot's footskip under it); hidden while the page is out of
// the desk's sight
export function hfPlace(app) {
  const H = app.hf;
  if (!H) return;
  const P = app.layout.pages[H.k];
  if (!P || !P.el.isConnected) { hfClose(app, false); return; }
  const g = app.layout.g, px = app.px, r = P.el.getBoundingClientRect(), d = app.desk.getBoundingClientRect();
  const even = P.el.classList.contains('even');
  const fs = g.pt * px;
  const base = H.where === 'head' ? (g.mt - (g.headsep ?? 25)) * px : (g.mt + g.th + g.footskip) * px;
  const top = r.top + base - fs - 7;
  // (cut: the left margin a phone leaves out of view, src/cmd/view.js marginCut)
  const cut = g.cut ? (even ? g.cut.e : g.cut.l) : 0;
  H.el.style.left = (r.left + (((even ? g.mlE : g.ml) ?? g.ml) - cut) * px) + 'px';
  H.el.style.width = (g.tw * px) + 'px';
  H.el.style.top = top + 'px';
  H.el.style.setProperty('--fs', fs + 'px');
  H.el.style.visibility = top < d.top - 4 || top > d.bottom - 10 ? 'hidden' : '';
}

// What one place holds, written: on this side's pages in a two sided document, else on both.
// What was typed since the source's text (the field's base) has TeX's signs written as text
// (escapeTyped); a field whose braces do not pair, or that ends in a lone backslash, is not
// written (it would stop TeX, and the next keystroke may well finish it): it is marked, and says
// why, until it is whole again.
function hfWrite(app, where, i, inp) {
  const H = app.hf;
  if (!H) return false;
  const text = escapeTyped(inp.base, inp.value);
  const bad = unbalanced(text);
  inp.setAttribute('aria-invalid', bad ? 'true' : 'false');
  inp.title = bad || TITLE;
  if (bad) return false;
  const place = (where === 'head' ? 'H' : 'F') + POS[i];
  const edits = app.pageSlotSteps([place], text, { side: H.side, before: inp.preSteps || [] });
  if (edits === null) {
    inp.setAttribute('aria-invalid', 'true');
    inp.title = 'Not written: the source has a comment where this changes. Change it in the source.';
    return false;
  }
  // (the field shows what the source now has: a typed % reads \%)
  if (text !== inp.value) { const a = inp.selectionStart, grow = text.length - inp.value.length; inp.value = text; if (a != null) inp.setSelectionRange(a + grow, a + grow); }
  inp.base = text;
  inp.preSteps = null;
  if (!edits.length) return true;
  // (each run of typing in one place is one step of history: record joins them)
  const before = app.src(app.main);
  app.commit(edits.map((x) => ({ f: app.main, ...x })), null, 'hf-' + place);
  if (H.back && H.back.f === app.main && H.back.text === before) H.back = { ...H.back, p: mapPos(edits, H.back.p), text: app.src(app.main) };
  hfPlace(app);
  return true;
}
const TITLE = 'LaTeX: \\thepage is the page number, \\today the date';
// TeX's signs typed as words: in what changed from base to value, & % # $ _ as \& \% \# \$ \_,
// ^ and ~ as \textasciicircum{} and \textasciitilde{}, unless a backslash before makes them a
// command already; the rest of the text, the source's, stays as it is (its $x$ is maths)
export function escapeTyped(base, value) {
  base = String(base || ''); value = String(value || '').slice(0, 400);
  let p = 0;
  while (p < base.length && p < value.length && base[p] === value[p]) p++;
  let z = 0;
  while (z < base.length - p && z < value.length - p && base[base.length - 1 - z] === value[value.length - 1 - z]) z++;
  const mid = value.slice(p, value.length - z);
  let out = '';
  for (let k = 0; k < mid.length; k++) {
    const c = mid[k];
    // (the backslashes right before it: an odd number makes it a command, \$)
    let n = 0;
    for (let j = k - 1 + p; j >= 0 && (j >= p ? mid[j - p] : value[j]) === '\\'; j--) n++;
    if (n % 2) { out += c; continue; }
    out += c === '^' ? '\\textasciicircum{}' : c === '~' ? '\\textasciitilde{}' : '&%#$_'.includes(c) ? '\\' + c : c;
  }
  return value.slice(0, p) + out + value.slice(value.length - z);
}
// why a place's text cannot be written as it is, or ''
export function unbalanced(t) {
  let d = 0;
  for (let k = 0; k < t.length; k++) {
    if (t[k] === '\\') { if (k === t.length - 1) return 'A backslash ends this: finish the command (\\thepage) before it is written.'; k++; continue; }
    if (t[k] === '{') d++;
    else if (t[k] === '}' && --d < 0) return 'A } here closes nothing: braces must pair before it is written.';
  }
  return d > 0 ? 'A { here is not closed yet: braces must pair before it is written.' : '';
}
// & % # typed as words, not as TeX's own signs (the whole text typed anew)
export const escapeText = (v) => escapeTyped('', v);

export function hfClose(app, back) {
  const H = app.hf;
  if (!H) return false;
  for (const inp of H.inputs) inp.flush();
  // (a place left with braces that do not pair keeps what the source had, and says so)
  const left = H.inputs.filter((inp) => inp.getAttribute('aria-invalid') === 'true');
  if (left.length && app.toast) app.toast('Not written: ' + left.map((x) => x.getAttribute('aria-label')).join(', ') + ' (' + (left[0].title || 'its braces do not pair') + ')', 7000);
  app.hf = null;
  H.el.remove();
  app.desk.removeEventListener('scroll', H.place);
  window.removeEventListener('resize', H.place);
  if (H.ro) H.ro.disconnect();
  H.P.el.classList.remove('hf-head', 'hf-foot');
  app.root.classList.remove('hf-on');
  app.closeGroup();
  app.ribbonSync();
  if (back) {
    app.root.focus({ preventScroll: true });
    if (H.back && app.files.has(H.back.f) && app.src(H.back.f) === H.back.text) app.restoreCaret(H.back, true);
    else if (app.ribbonBack) app.ribbonBack();
  }
  return true;
}

// \today or \thepage where the caret is in the open header or footer
// before: a step the preamble needs for it (a function of the main file's text giving edits,
// src/cmd/page.js pageSteps), written in the same step of history as the place
export function hfInsert(app, tex, before) {
  const H = app.hf;
  if (!H) return false;
  const inp = H.last || H.inputs[0];
  if (before) inp.preSteps = [...(inp.preSteps || []), before];
  const a = inp.selectionStart ?? inp.value.length, b = inp.selectionEnd ?? a;
  // (a command put in: the base moves with it, so it is not escaped as typing would be)
  const v = inp.value.slice(0, a) + tex + inp.value.slice(b);
  if (inp.value === inp.base) inp.base = v;
  inp.value = v;
  inp.focus();
  inp.setSelectionRange(a + tex.length, a + tex.length);
  inp.dispatchEvent(new Event('change'));
  return true;
}
