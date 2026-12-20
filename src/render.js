// Rikuy renderer: model blocks -> DOM flow items. Each block owns a
// registry of segments, atoms and style wrappers with offsets relative
// to the block start, so unchanged blocks survive edits elsewhere.

import { siInMath } from './siunitx.js';
import { graphicBox, unescapeAlt } from './picture.js';
import { drawRaw, drawSmart, drawIcon, smartItems } from './drawing.js';
import { parseKV } from './preamble.js';
// (what each part says to a screen reader and to an agent reading the accessibility tree)
import * as A11Y from './a11y.js';
// TeX's \leftmargin by list depth (article, report, book: \leftmargini to vi), in em; the text's
// indent is their sum to the depth, the label's box the last one, standing at the sum before it
export const LEFTMARGINS = [2.5, 2.2, 1.87, 1.7, 1, 1];
// (chain: the margins of the lists the paragraph stands in, outermost first, where the model gives
// them: paralist widens one)
function setListIndent(el, depth, chain) {
  const d = Math.max(1, Math.min(6, depth)), M = chain && chain.length === depth ? chain : LEFTMARGINS, sum = (n) => M.slice(0, n).reduce((a, b) => a + b, 0);
  el.style.setProperty('--ind', sum(d) + 'em'); el.style.setProperty('--lab-in', sum(d - 1) + 'em'); el.style.setProperty('--lab-w', M[d - 1] + 'em');
}

export const BLOCKS = new Map();
let blockSeq = 1;
let itemSeq = 1;

export const KATEX_DEFAULT_MACROS = {
  '\\mathbbm': '\\mathbb', '\\mathds': '\\mathbb', '\\bbm': '\\mathbb', '\\nicefrac': '\\frac',
  '\\eqqcolon': '=\\vcentcolon', '\\T': '^{\\top}', '\\middlebar': '\\middle|',
  // \mleft ... \mright (mleftright package): brackets without the extra space before them
  '\\mleft': '\\left', '\\mright': '\\right',
  // \ensuremath (LaTeX's own): in a formula it is its argument, in text a formula; KaTeX lacks
  // it, so a package's \newcommand{\R}[1]{\ensuremath{...}} used in $...$ showed as an error
  // (and, as its argument alone, in \text{in \R}: \mathbb in text mode)
  '\\ensuremath': '\\TextOrMath{$#1$}{#1}',
  // amsmath and mathdots symbols KaTeX lacks
  '\\iiiint': '\\mathop{\\int\\mkern-9mu\\int\\mkern-9mu\\int\\mkern-9mu\\int}\\nolimits',
  '\\iddots': '\\mathinner{\\mkern1mu\\raisebox{0.1em}{.}\\mkern2mu\\raisebox{0.4em}{.}\\mkern2mu\\raisebox{0.7em}{.}\\mkern1mu}'
};

export class Renderer {
  constructor(app) {
    this.app = app;
    this.blocks = [];
    this.mathCache = new Map();
    this.macroSig = '';
    this.macros = {};
    this.optMacros = [];
  }

  // si: siunitx settings of the document ({ opts, units, lang }) for \SI and friends in formulas
  setMacros(mathMacros, si) {
    const sig = JSON.stringify([mathMacros, si ? [si.opts, [...si.units], si.lang] : null]);
    if (sig === this.macroSig) return false;
    this.macroSig = sig;
    this.si = si || null;
    this.macros = { ...KATEX_DEFAULT_MACROS };
    this.optMacros = [];
    for (const [k, v] of Object.entries(mathMacros)) {
      if (typeof v === 'string') this.macros[k] = v;
      else this.optMacros.push([k, v]);
    }
    this.mathCache.clear();
    return true;
  }

  expandOpt(tex) {
    if (!this.optMacros.length) return tex;
    for (let round = 0; round < 4; round++) {
      let changed = false;
      for (const [name, M] of this.optMacros) {
        let idx = 0;
        for (;;) {
          const at = tex.indexOf(name, idx);
          if (at < 0) break;
          const after = at + name.length;
          if (/[A-Za-z]/.test(tex[after] || '')) { idx = after; continue; }
          let k = after;
          const args = [];
          while (tex[k] === ' ') k++;
          if (M.opt) {
            if (tex[k] === '[') { const e = tex.indexOf(']', k); args.push(tex.slice(k + 1, e)); k = e + 1; } else args.push(M.dflt);
          }
          for (let n = M.opt ? 1 : 0; n < M.nargs; n++) {
            while (tex[k] === ' ') k++;
            if (tex[k] === '{') {
              let d = 0, j = k;
              for (; j < tex.length; j++) { if (tex[j] === '\\') { j++; continue; } if (tex[j] === '{') d++; else if (tex[j] === '}') { d--; if (d === 0) break; } }
              args.push(tex.slice(k + 1, j)); k = j + 1;
            } else if (tex[k] === '\\') { const m = /^\\([A-Za-z]+|.)/.exec(tex.slice(k)); args.push(m[0]); k += m[0].length; }
            else { args.push(tex[k] || ''); k++; }
          }
          const body = M.body.replace(/#(\d)/g, (m, d) => '{' + (args[+d - 1] ?? '') + '}');
          tex = tex.slice(0, at) + body + tex.slice(k);
          idx = at + body.length;
          changed = true;
        }
      }
      if (!changed) break;
    }
    return tex;
  }

  katex(tex, display) {
    const key = (display ? 'D' : 'I') + tex;
    let r = this.mathCache.get(key);
    if (r) return r;
    const K = window.katex;
    if (!K) return { html: '<span class="mloading">' + esc(tex) + '</span>', err: null, loading: true };
    try {
      const t = this.si ? siInMath(tex, this.si.opts, this.si.units, this.si.lang) : tex;
      const html = K.renderToString(this.expandOpt(t), { displayMode: display, macros: { ...this.macros }, throwOnError: true, strict: 'ignore', trust: false, output: 'html', globalGroup: false });
      r = { html, err: null };
    } catch (e) {
      const msg = String(e.message || e).replace(/^KaTeX parse error: /, '');
      r = { html: '<span class="merr">' + esc(tex.trim() || '…') + '</span>', err: msg };
    }
    if (this.mathCache.size > 4000) this.mathCache.clear();
    this.mathCache.set(key, r);
    return r;
  }

  // Sync with a new model: reuse unchanged blocks, render new ones.
  sync(model, prefix) {
    // (R2, D1) hyperref's colorlinks: the colours links, citations and addresses print in
    const L = model.opts.links, R = this.app && this.app.root;
    if (R) {
      const lsig = L ? (L.link || '') + '|' + (L.cite || '') + '|' + (L.url || '') : '';
      if (lsig !== this._linkSig) {
        this._linkSig = lsig;
        R.classList.toggle('colorlinks', !!L);
        for (const k of ['link', 'cite', 'url']) R.style.setProperty('--lk-' + k, (L && L[k]) || 'inherit');
      }
    }
    const pool = new Map();
    for (const b of this.blocks) {
      const prev = pool.get(b.key);
      if (prev === undefined) pool.set(b.key, b);
      else if (Array.isArray(prev)) prev.push(b);
      else pool.set(b.key, [prev, b]);
    }
    const mBlocks = model.blocks, next = new Array(mBlocks.length);
    const fresh = [];
    for (let i = 0; i < mBlocks.length; i++) {
      const mb = mBlocks[i], key = prefix + mb.key;
      // (a list of references is kept as any block: its key holds everything drawn of it, each
      // entry's words, italics and place in its .bib, src/model.js refsBlock; drawn every time, it
      // was 81 elements made, measured and placed again at every keystroke of dev/bench/long)
      const q = pool.get(key);
      let b;
      if (q !== undefined) {
        if (Array.isArray(q)) {
          b = q.shift();
          if (!q.length) pool.delete(key);
        } else {
          b = q;
          pool.delete(key);
        }
        b.base = mb.s; b.s = mb.s; b.e = mb.e;
      } else {
        b = this.renderBlock(mb, key, model);
        fresh.push(b);
      }
      next[i] = b;
    }
    for (const q of pool.values()) {
      if (Array.isArray(q)) for (const b of q) BLOCKS.delete(b.id);
      else BLOCKS.delete(q.id);
    }
    this.blocks = next;
    return fresh;
  }

  renderBlock(mb, key, model) {
    const B = { id: blockSeq++, key, f: mb.f, base: mb.s, s: mb.s, e: mb.e, segs: [], atoms: [], stys: [], items: [], fns: [] };
    BLOCKS.set(B.id, B);
    this.model = model;
    this.B = B;
    const fnEls = [];
    for (const fn of mb.fns) {
      const el = document.createElement('div');
      el.className = 'fn' + (fn.th ? ' fn-th' : '');
      el.dataset.ctx = 'fn';
      setDir(el, fn.dir);
      const sup = chr(fn.num, 'fnn');
      el.appendChild(sup);
      this.inl(fn.inl, el);
      const fi = { uid: itemSeq++, el, num: fn.num, block: B, h: 0 };
      fnEls.push(fi);
      B.fns.push(fi);
    }
    const all = [];
    for (const it of mb.items) {
      const item = this.item(it, mb);
      if (!item) continue;
      all.push(item);
      if (item.extra) for (const x of item.extra) all.push(x);
    }
    for (const item of all) {
      item.block = B;
      item.uid = itemSeq++;
      item.el.dataset.b = B.id;
      // footnotes whose marks are inside this item
      item.fnIdx = [];
      const marks = item.el.querySelectorAll('.fnm');
      for (const m of marks) {
        const a = this.atomOf(m);
        if (a && a.fnIndex != null) item.fnIdx.push(a.fnIndex);
      }
      // (a caption or a footnote mark whose page a list or the page's numbering reads: App.tocPages)
      item.pageMark = item.fnIdx.length > 0 || !!item.el.querySelector('[data-cap], sup.a-fn');
      // live figures inside: their boxes take a new height when the widget asks (App.widgetResized)
      const w = item.el.querySelectorAll('.w-live');
      if (w.length) item.widgets = [...w];
      B.items.push(item);
    }
    // Attach fn index to atoms (by order of fn marks)
    return B;
  }

  // (B2) a paragraph's own settings, as the model read them from its environments and its start
  // (src/model.js): its line spacing against the document's, adjustwidth's margins, a hanging
  // indent, a tcolorbox's colour and frame, samepage (its lines stay on one page), \nopagebreak
  // after it, no hyphenation. Lengths are points, drawn at the page's scale (--pt).
  paraLook(it, el, item) {
    const pt = (v) => 'calc(var(--pt) * ' + (+v).toFixed(2) + ' * 1px)';
    if (it.spread) el.style.lineHeight = 'calc(var(--lh) * ' + (it.spread / (this.model.opts.spread || 1)).toFixed(4) + ')';
    if (it.mx) { if (it.mx[0]) el.style.marginLeft = pt(it.mx[0]); if (it.mx[1]) el.style.marginRight = pt(it.mx[1]); }
    if (it.hang) { el.classList.add('hang'); el.style.setProperty('--hang', pt(it.hang)); }
    if (it.box) {
      const b = it.box, line = b.rule > 0 ? pt(Math.max(b.rule, 0.4)) + ' solid ' + (cssColor(b.fr) || '#404040') : '';
      el.classList.add('bx');
      el.style.background = cssColor(b.bg) || '#F2F2F2';
      el.style.paddingLeft = pt(b.l); el.style.paddingRight = pt(b.r);
      if (line) { el.style.borderLeft = line; el.style.borderRight = line; }
      if (b.w) { el.style.boxSizing = 'border-box'; el.style.width = (b.w * 100) + '%'; if (b.center) el.style.marginLeft = el.style.marginRight = 'auto'; }
      if (it.boxFirst) { el.style.paddingTop = pt(b.t); if (line) el.style.borderTop = line; if (!b.sharp) { el.style.borderTopLeftRadius = el.style.borderTopRightRadius = pt(2.85); } }
      if (it.boxLast) { el.style.paddingBottom = pt(b.b); if (line) el.style.borderBottom = line; if (!b.sharp) { el.style.borderBottomLeftRadius = el.style.borderBottomRightRadius = pt(2.85); } }
    }
    if (it.keepLines) item.splittable = false;
    if (it.keepNext) item.keepNext = true;
    if (it.nohy) el.classList.add('nohy');
  }

  atomOf(el) {
    const id = el.dataset.a;
    if (!id) return null;
    const [bid, k] = id.split('.');
    const B = BLOCKS.get(+bid);
    return B ? B.atoms[+k] : null;
  }

  rel(x) { return x == null || x < 0 ? null : x - this.B.base; }

  // ---- items -------------------------------------------------------------------
  item(it, mb) {
    const B = this.B;
    const el = document.createElement('div');
    el.className = 'it';
    const item = { el, kind: it.type, splittable: false, sb: 0, sbEm: 0, keepNext: false };
    // paragraphs, headings, the title and the contents run the way the model says (floats,
    // formulas and code have no direction of their own: their parts do, or they stay as they are)
    if (it.type === 'p' || it.type === 'h' || it.type === 'title' || it.type === 'toc') setDir(el, it.dir);
    switch (it.type) {
      case 'p': {
        el.classList.add('p');
        // (a paragraph to a screen reader and an agent, which can then pick one inside the page)
        el.setAttribute('role', 'paragraph');
        if (it.cls) for (const c of it.cls.split(/\s+/).filter(Boolean)) el.classList.add(c);
        if (it.indent) el.classList.add('ind');
        if (it.cont) el.classList.add('cont');
        if (it.align) el.classList.add('al-' + it.align);
        el.dataset.ctx = it.ctx || 'p';
        if (it.depth) el.style.setProperty('--depth', it.depth);
        if (it.depth) el.classList.add('deep');
        // (a list's text and label where TeX's \leftmargini to vi put them, by depth: 2.5em then
        // 2.2, 1.87, 1.7, 1; at 2.5em each, a nested list's labels stood 3.6pt right of TeX's)
        if (it.depth) setListIndent(el, it.depth, it.lmChain);
        // (a list's own indents, enumitem's: the text's margin and the label's box, in em; R2)
        if (it.lmPad != null) el.style.paddingInlineStart = it.lmPad + 'em';
        // (the labels of items whose words start with this nested list, on its first line in their
        // own columns, read before its own, as TeX sets "2. (a) Sub": src/model.js listBlock)
        // (after a description's term TeX sets the nested list's first label in the term's line:
        // from the outer margin, the term, then the label in a box as wide as the inner list's
        // \leftmargin, flush right, then \labelsep and the words (LaTeX's \@donoparitem). The label
        // stood in its own column, 2em right of TeX's with an empty term)
        const dOuter = it.outer && it.label && it.labelKind !== 'desc' ? it.outer.find((o) => o.labelKind === 'desc') : null;
        if (dOuter) {
          const t = document.createElement('span');
          t.className = 'dlbl dlbl-outer';
          this.inl(dOuter.label, t);
          el.appendChild(t);
          el.style.textIndent = -(LEFTMARGINS[Math.max(0, Math.min(5, dOuter.depth - 1))] + LEFTMARGINS[Math.max(0, Math.min(5, it.depth - 1))]) + 'em';
        }
        // (a theorem whose words start with a list: TeX sets its head first, from the theorem's
        // margin, then the list's first label in its box and \labelsep, then the words, all on one
        // line (\@donoparitem, as after a description's term). The label stood in its column,
        // left of "Theorem 1.", found by test/lists.py r5_fuzz)
        const leadIn = !!(it.lead && it.thmFirst && it.label && it.ctx === 'li' && it.labelKind !== 'desc' && !it.outer && !dOuter);
        if (leadIn) {
          const t = document.createElement('span');
          t.className = 'thm-lead';
          // (the space after the head is the label's box's own: TeX's \labelsep after the head)
          this.inl(it.lead.filter((x, i, a) => !(i === a.length - 1 && x.cls === 'sp')), t);
          el.appendChild(t);
          el.style.textIndent = it.lmPad != null ? -it.lmPad + 'em' : 'calc(-1 * var(--ind))';
        }
        if (it.outer) for (const o of it.outer) {
          if (o === dOuter) continue;
          const lab = document.createElement('span');
          // (a description's term from the outer margin, bold, its words to edit as on its own line)
          lab.className = o.labelKind === 'desc' ? 'lbl lbl-outer dlbl-outer' : 'lbl lbl-' + (o.labelKind || 'item') + ' lbl-outer';
          lab.style.setProperty('--depth', o.depth);
          setListIndent(lab, o.depth, o.lmChain);
          if (o.lm) { lab.style.insetInlineStart = o.lm.lab + 'em'; lab.style.width = (o.lm.w + o.lm.sep) + 'em'; lab.style.paddingInlineEnd = o.lm.sep + 'em'; }
          this.inl(o.label, lab);
          el.appendChild(lab);
        }
        if (it.label) {
          const lab = document.createElement('span');
          lab.className = 'lbl lbl-' + (it.labelKind || 'item');
          if (it.lm) { lab.style.insetInlineStart = it.lm.lab + 'em'; lab.style.width = (it.lm.w + it.lm.sep) + 'em'; lab.style.paddingInlineEnd = it.lm.sep + 'em'; }
          this.inl(it.label, lab);
          // description labels are editable inline text
          if (it.labelKind === 'desc') { lab.removeAttribute('contenteditable'); lab.className = 'dlbl'; }
          if (dOuter || leadIn) lab.classList.add('lbl-inline');
          el.appendChild(lab);
          if (it.labelKind === 'desc') el.appendChild(chr(' ', 'sp'));
        }
        if (it.li) {
          const L = it.li;
          el.dataset.li = [this.rel(L.itemS), this.rel(L.itemE), this.rel(L.listS), this.rel(L.listE), this.rel(L.cmdE), L.kind, L.cont ? 1 : 0].join(',');
        }
        if (it.envTag) { const t = chr(it.envTag, 'envtag'); el.appendChild(t); }
        // a run in heading's room at the line's start: its words again, unseen (the heading
        // itself is drawn over them, src/model.js runIns), and the space after it
        if (it.runIn) {
          const g = document.createElement('span');
          g.className = 'runin-gap';
          g.setAttribute('aria-hidden', 'true');
          g.contentEditable = 'false';
          if (it.runIn.num) { const n = document.createElement('span'); n.className = 'secnum'; n.textContent = it.runIn.num; g.append(n); }
          g.append(document.createTextNode(it.runIn.text));
          headLook(g, it.runIn.look, true);
          el.appendChild(g);
          el.classList.add('ri' + it.runIn.level);
        }
        if (it.lead && !leadIn) this.inl(it.lead, el);
        this.inl(it.inl, el);
        // a paragraph style of the document's own (\newenvironment of formatting alone)
        if (it.look) headLook(el, { ...it.look, bf: !!it.look.bf }, false);
        if (it.tail) { this.inl(it.tail, el); if (it.tail.some((t) => t.cls === 'qed')) el.classList.add('has-qed'); }
        item.splittable = true;
        let sbEm = 0;
        if (it.ctx === 'li' && it.label) sbEm = it.sbList ? 0.8 : 0.45;
        else if (it.ctx === 'li') sbEm = 0.4;
        if (it.sbThm) sbEm = Math.max(sbEm, 0.8);
        if (it.sbList && it.ctx === 'li') sbEm = 0.8;
        // (a list's own space between items, and none around it for nosep: src/model.js listBlock)
        if (it.liSep != null && it.ctx === 'li' && it.label) sbEm = it.sbList ? (it.liTop ?? 0.8) : it.liSep;
        if (/\bbibitem\b/.test(it.cls || '')) sbEm = 0.3;
        if (/\babs\b/.test(it.cls || '') && !it.indent) sbEm = 0;
        item.sbEm = sbEm || (this.model.opts.parskip || 0);
        // (a run in heading's paragraph starts on the heading's line: the space before it is the heading's)
        if (it.runIn) item.sbEm = 0;
        if (it.saThm || it.saList) el.classList.add('pad-after');
        if (/\bthm\b/.test(it.cls || '') && it.thmFirst) el.dataset.thm = '1';
        this.paraLook(it, el, item);
        break;
      }
      case 'h': {
        el.classList.add('h', 'h' + it.level);
        el.dataset.ctx = 'h';
        // a heading to a screen reader and an agent too, one level under the title's
        el.setAttribute('role', 'heading');
        el.setAttribute('aria-level', String(typeof it.level === 'number' ? Math.min(6, it.level + 1 || 1) : 2));
        if (it.chapLabel) {
          if (it.num) { const l = chr(it.chapLabel + ' ' + it.num, 'chapl'); el.appendChild(l); }
        } else if (it.num) { el.appendChild(chr(it.num, it.numBlock ? 'chapl' : 'secnum')); }
        this.inl(it.inl, el);
        A11Y.heading(el, it);
        headLook(el, it.look, false);
        // a heading that runs into its paragraph takes no height of its own: drawn over the room
        // its paragraph keeps for it at its first line's start
        if (it.runIn) { el.classList.add('runin'); item.runin = true; }
        item.keepNext = true;
        item.level = it.level;
        // (its number and label apart from its words: a running head's mark, src/layout.js)
        item.hnum = it.num || '';
        item.hlabel = it.chapLabel || '';
        item.sbEm = { 0: 2.5, 1: 1.5, 2: 1.35, 3: 1.35, 4: 1.1, 5: 1.1, abs: 0.6 }[it.level] ?? 1.2;
        // (and the \parskip its paragraph would have had before it)
        if (it.runIn) item.sbEm += this.model.opts.parskip || 0;
        break;
      }
      case 'title': {
        el.classList.add('ttl');
        el.dataset.ctx = 'ttl';
        const t = div('ttl-t'); this.inl(it.title, t); el.appendChild(t);
        t.setAttribute('role', 'heading');
        t.setAttribute('aria-level', '1');
        if (it.subtitle) { const st = div('ttl-s'); this.inl(it.subtitle, st); el.appendChild(st); }
        const a = div('ttl-a');
        for (const au of it.authors) { const s = document.createElement('span'); s.className = 'ttl-au'; this.inl(au, s); a.appendChild(s); }
        el.appendChild(a);
        if (it.date && it.date.length) { const d = div('ttl-d'); this.inl(it.date, d); el.appendChild(d); }
        // (TeX's own date takes the caret, a double click's word and a key, as typed words do: shut
        // to the caret, a click put it after the date, a double click before the title, and the
        // key went to the author's words)
        for (const x of el.querySelectorAll('.ttl-auto')) x.removeAttribute('contenteditable');
        A11Y.titleParts(el);
        item.sbEm = 0;
        break;
      }
      case 'math': {
        el.classList.add('dm', 'atom');
        el.contentEditable = 'false';
        const r = this.katex(it.tex, true);
        el.innerHTML = r.html;
        // \intertext's words between the rows, across the display (src/model.js displayMath)
        if (it.parts && !r.err) {
          el.replaceChildren();
          for (const P of it.parts) {
            const d = document.createElement('div');
            if (P.tex != null) { d.className = 'dm-rows'; d.innerHTML = this.katex(P.tex, true).html; }
            else {
              d.className = 'intertext';
              for (const [k, bit] of P.text.split(/(\$[^$]*\$)/).entries()) {
                if (k % 2) { const m = document.createElement('span'); m.innerHTML = this.katex(bit.slice(1, -1), false).html; d.appendChild(m); }
                else d.appendChild(document.createTextNode(bit.replace(/\\[A-Za-z]+\*?\s*/g, '').replace(/[{}]/g, '').replace(/~/g, '\u00a0')));
              }
            }
            el.appendChild(d);
          }
        }
        A11Y.displayMath(el, it);
        if (r.err) { el.classList.add('has-err'); el.title = r.err; }
        const idx = B.atoms.length;
        B.atoms.push({ kind: 'math', display: true, tex: it.tex, f: it.f, s: this.rel(it.s), e: this.rel(it.e), is: this.rel(it.is), ie: this.rel(it.ie), env: it.env, err: r.err });
        el.dataset.a = B.id + '.' + idx;
        item.sbEm = 0.9;
        el.classList.add('pad-math');
        break;
      }
      case 'float': {
        el.classList.add('flt', 'flt-' + it.kind);
        // (float's styles: ruled's rules round the caption and under the float, boxed's frame)
        if (it.rule) el.classList.add('flt-' + it.rule);
        if (it.wide) el.classList.add('wide');
        if (it.depth) { el.classList.add('deep'); el.style.setProperty('--depth', it.depth); }
        // a wrapfigure: its parts as wide as it is (its pictures' \linewidth), until the page wraps
        // text round it (B6); a share of the line, or a length in points
        // (a width of 0pt is wrapfig's "as wide as what is in it": max-content, measured as drawn)
        const natural = it.wrapW != null && /^0+(\.0*)?\s*(pt|cm|mm|in|bp|em)?$/.test(String(it.wrapW).trim());
        const ww = natural ? 'max-content' : it.wrapW ? cssLength(it.wrapW) : null;
        if (ww) { el.classList.add('flt-wrap'); el.style.setProperty('--wrapw', ww); item.wrapSide = it.side || 'r'; if (it.side === 'i' || it.side === 'o') el.dataset.side = it.side; }
        const lwWas = this.lineW;
        if (ww && !natural) this.lineW = it.wrapW;
        for (const p of it.parts) el.appendChild(this.floatPart(p));
        A11Y.float(el, it);
        this.lineW = lwWas;
        item.isFloat = it.kind !== 'inline';
        if (it.kind === 'inline' && it.parts.length === 1 && it.parts[0].type === 'tabular' && it.parts[0].rows.length > 3) { item.splittable = true; item.rowSplit = true; }
        item.placement = it.placement || 'tbp';
        item.sbEm = it.kind === 'inline' ? 0.6 : 1.1;
        el.classList.add('pad-flt');
        break;
      }
      case 'raw': {
        el.classList.add('raw', 'atom');
        el.contentEditable = 'false';
        // a TikZ picture of plain paths or a pgfplots axis (Insert › Shapes, Chart): drawn as TeX
        // prints it (src/drawing.js); a click edits its source as before
        const whole = it.name === 'tikzpicture' && it.s != null && it.e != null && it.e - it.s < 20000 ? (this.app.files.get(it.f) || '').slice(it.s, it.e) : null;
        const pic = whole && /^\\begin\s*\{tikzpicture\}/.test(whole) ? drawRaw(whole) : null;
        if (pic) {
          el.classList.add('drawn');
          el.title = 'TikZ picture: click to edit its source';
          el.appendChild(pic);
          const idx = B.atoms.length;
          B.atoms.push({ kind: 'raw', f: it.f, s: this.rel(it.s), e: this.rel(it.e), is: this.rel(it.is), ie: this.rel(it.ie), name: it.name });
          el.dataset.a = B.id + '.' + idx;
          item.sbEm = 0.6;
          break;
        }
        const head = div('raw-h');
        head.textContent = it.verb ? '' : (it.name || 'source');
        if (!it.verb) el.appendChild(head);
        const pre = document.createElement('pre');
        pre.textContent = it.text;
        el.appendChild(pre);
        if (it.verb) el.classList.add('verb');
        // (LaTeX's verbatim never breaks a line: drawn so, R2)
        if (/^verbatim\*?$/.test(it.name || '')) el.classList.add('verbatim-env');
        const idx = B.atoms.length;
        B.atoms.push({ kind: 'raw', f: it.f, s: this.rel(it.s), e: this.rel(it.e), is: this.rel(it.is), ie: this.rel(it.ie), name: it.name });
        el.dataset.a = B.id + '.' + idx;
        item.sbEm = 0.6;
        break;
      }
      case 'tex': {
        // A LaTeX paragraph (src/styles.js): its source as text to type in, each character
        // mapped to itself (App.texEdit writes what is typed as it is). Code runs left to right
        // and is not spell checked, whatever the document's language; the box's "LaTeX" header
        // is drawn by the style sheet, so it is never selected, copied or typed into.
        el.classList.add('tex');
        el.dataset.ctx = 'tex';
        el.dir = 'ltr';
        el.spellcheck = false;
        el.setAttribute('role', 'paragraph');
        el.setAttribute('aria-roledescription', it.view ? 'LaTeX view' : 'LaTeX paragraph');
        // (a block shown as its LaTeX for a while, src/cmd/view.js: no mark in the source)
        if (it.view) el.classList.add('texview');
        this.inl(it.inl, el);
        B.tex = { is: this.rel(it.is), ie: this.rel(it.ie), para: !!it.para, nest: it.nest.map(([s, e]) => [this.rel(s), this.rel(e)]), view: !!it.view };
        item.splittable = true;
        item.sbEm = 0.6;
        break;
      }
      case 'toc': {
        // (a block with page numbers to fill in once the pages are laid out: App.tocPages)
        if (this.B) this.B.pageNums = true;
        el.classList.add('toc');
        el.contentEditable = 'false';
        const h = div('toc-head'); h.textContent = it.head || (this.model.opts.lang === 'de' ? 'Inhaltsverzeichnis' : 'Contents');
        el.appendChild(h);
        it.entries.forEach((e, k) => {
          const row = div('toc-e toc-l' + (e.level + (it.chapters ? 1 : 0)));
          const n = document.createElement('span'); n.className = 'toc-n'; n.textContent = e.num || '';
          const t = document.createElement('span'); t.className = 'toc-t';
          for (const part of (e.parts || [e.text])) {
            if (typeof part === 'string') t.appendChild(document.createTextNode(part));
            else { const m = document.createElement('span'); m.innerHTML = this.katex(part.m, false).html; t.appendChild(m); }
          }
          const d = document.createElement('span'); d.className = 'toc-d';
          const pg = document.createElement('span'); pg.className = 'toc-p'; pg.dataset.hk = k;
          // (B9) a list of figures' row finds its page by its caption; a short title's by the heading's own words
          if (it.lof) pg.dataset.cap = it.lof + ':' + (e.num || '');
          else if (e.tocText != null && e.tocText !== e.text) row.dataset.full = (e.num || '') + e.text;
          row.append(n, t, d, pg);
          el.appendChild(row);
        });
        item.toc = true;
        item.sbEm = 1.6;
        el.classList.add('pad-after');
        break;
      }
      case 'idx': {
        // (an index's numbers are the pages of words anywhere: App.tocPages)
        if (this.B) this.B.pageNums = 'idx';
        // (B9) the index (\printindex) or the endnotes (\printendnotes, \theendnotes): a heading as
        // \section* sets it, then one row an entry; the index's rows in its columns, page numbers
        // filled in once the pages are laid out (src/cmd/refs.js refPages)
        el.classList.add('h', 'h1', 'refs-h');
        el.contentEditable = 'false';
        el.textContent = it.head;
        A11Y.sectionHead(el);
        item.keepNext = true;
        item.sbEm = 1.5;
        const region = it.notes ? null : (it.key || 'ix');
        item.extra = it.rows.map((r, k) => {
          const e2 = div('it p rol ' + (it.notes ? 'en-e en-' + it.notes + ' z-footnotesize' : 'idx-e idx-l' + Math.min(2, r.lvl) + (r.gap ? ' idx-gap' : '') + (it.right ? ' idx-right idx-' + it.right : '')));
          e2.contentEditable = 'false';
          if (it.notes) {
            const l = document.createElement(it.notes === 'endnotes' ? 'sup' : 'span'); l.className = 'en-n'; l.textContent = r.num + (it.notes === 'endnotes' ? '' : '.');
            e2.appendChild(l);
            const t = document.createElement('span'); t.className = 'en-t';
            for (const part of (r.parts || [r.text])) {
              if (typeof part === 'string') t.appendChild(document.createTextNode(part));
              else { const m = document.createElement('span'); m.innerHTML = this.katex(part.m, false).html; t.appendChild(m); }
            }
            e2.appendChild(t);
          } else {
            // (R4: a category of a Table of Authorities in bold; a leader to page numbers set at the right)
            if (r.bold) { const b = document.createElement('b'); b.textContent = r.text; e2.appendChild(b); } else e2.appendChild(document.createTextNode(r.text));
            if (it.right && r.pages.length) { const l = document.createElement('span'); l.className = 'idx-lead'; e2.appendChild(l); }
            const pg = document.createElement('span'); pg.className = 'idx-p';
            pg.dataset.row = String(k);
            e2.appendChild(pg);
            for (const x of r.see) { e2.appendChild(document.createTextNode(r.pages.length || x !== r.see[0] ? ', ' : ', ')); const i = document.createElement('i'); i.textContent = x.also ? 'see also' : 'see'; e2.append(i, ' ' + x.text); }
          }
          const rec = { el: e2, kind: 'p', splittable: true, sbEm: it.notes ? 0.35 : r.gap ? 1 : 0 };
          if (region) { rec.cols = it.cols || 2; rec.region = region; rec.balance = true; }
          return rec;
        });
        break;
      }
      case 'refs': {
        // heading + one item per entry
        const items = [];
        el.classList.add('h', 'h1', 'refs-h');
        el.contentEditable = 'false';
        el.textContent = it.head;
        A11Y.sectionHead(el);
        item.keepNext = true;
        item.sbEm = 1.5;
        item.extra = it.entries.map((en) => {
          const e2 = document.createElement('div');
          e2.className = 'it p ref atom' + (it.numeric ? ' num' : '');
          e2.contentEditable = 'false';
          if (en.label) { const l = document.createElement('span'); l.className = 'ref-l'; l.textContent = en.label; e2.appendChild(l); }
          for (const r of en.runs) {
            const s = document.createElement(r.it ? 'i' : 'span');
            s.textContent = r.t;
            e2.appendChild(s);
          }
          if (en.f) {
            const idx = B.atoms.length;
            B.atoms.push({ kind: 'bib', f: en.f, s: en.s, e: en.e, absolute: true, key: en.key });
            e2.dataset.a = B.id + '.' + idx;
          }
          return { el: e2, kind: 'p', splittable: true, sbEm: 0.35 };
        });
        void items;
        break;
      }
      case 'space': {
        el.classList.add('vs');
        el.style.height = 'calc(var(--pt) * ' + Math.max(0, it.pt) + ' * 1px)';
        el.contentEditable = 'false';
        item.sbEm = 0;
        // \vspace*{\fill}: what the page has left (src/layout.js)
        if (it.fill) item.fill = true;
        // (a share of what the page has left, not all of it: letter.cls's top of a letter's first page)
        if (it.fill && it.share) item.fillShare = Math.max(0, Math.min(1, +it.share || 0));
        break;
      }
      case 'pagebreak': {
        el.classList.add('pbk');
        el.contentEditable = 'false';
        item.kind = 'break';
        // (to an odd page, a column's end, or one that ends a column alone: src/layout.js)
        item.odd = !!it.odd; item.column = !!it.column; item.only = !!it.only; item.parity = it.parity || null;
        break;
      }
      case 'pagemark': {
        // \thispagestyle, \pagenumbering and their like: nothing on the page but its header,
        // footer and numbers (src/layout.js)
        el.classList.add('pbk');
        el.contentEditable = 'false';
        item.kind = 'mark';
        item.mark = it.mark;
        break;
      }
      case 'rule': {
        el.classList.add('hrule');
        el.contentEditable = 'false';
        item.sbEm = 0.5;
        break;
      }
      default:
        return null;
    }
    // a paragraph of multicols: set in its columns (src/layout.js)
    if (it.mc) { item.cols = it.mc.n; item.region = it.mc.key; item.balance = !it.mc.star; }
    // (R1) lines lineno leaves without numbers (nolinenumbers): src/layout.js eachLine
    if (it.noLn) item.noLn = true;
    // (R1) a paragraph of pdflscape's landscape: on turned pages (src/layout.js)
    if (it.land) item.land = it.land;
    // (R1) a line of a tabbing: its fields at the stops (src/layout.js tabStops)
    if (it.tab) { item.tab = it.tab; item.tabSets = !!it.tabSets; item.tabFrom = it.tabFrom || 0; }
    return item;
  }

  lineEm() { const O = this.model.opts; return ({ 10: 1.2, 11: 1.236, 12: 1.208 }[O.pt] || 1.2) * (O.spread || 1); }

  floatPart(p) {
    const B = this.B;
    if (p.type === 'p') {
      const d = div('fp al-' + (p.align || 'center'));
      d.dataset.ctx = 'p';
      setDir(d, p.dir);
      this.inl(p.inl, d);
      return d;
    }
    if (p.type === 'caption') {
      const d = div('cap');
      d.dataset.ctx = 'cap';
      setDir(d, p.dir);
      // (R4: p.lab, the name of a float of the document's own, or '' for the number alone)
      const lab = p.lab != null ? p.lab : { figure: 'Figure', table: 'Table' }[p.kind] || p.kind;
      // (\caption*: the words alone; beamer's: "Figure:" with no number)
      if (p.kind === 'sub') d.appendChild(chr('(' + p.num + ') ', 'caplab'));
      // (a float style's label: algorithm's ruled "Algorithm 1" in bold, then a space)
      else if (!p.star) { d.appendChild(chr((lab ? lab + (p.num ? ' ' + p.num : '') : p.num) + (p.sep != null ? p.sep : ': '), p.bold ? 'caplab caplab-b' : 'caplab')); d.dataset.cap = p.kind + ':' + (p.num || ''); }
      this.inl(p.inl, d);
      return d;
    }
    if (p.type === 'row') {
      // (subfigures and minipages side by side: each its share of the line, its gap before it, the
      // row spread to the margins by \hfill; t, c, b: their tops, middles or bottoms in line)
      const d = div('fp fp-row al-' + (p.align || 'center'));
      if (p.fill) d.classList.add('fill');
      for (const c of p.cells) {
        const e = div('fp-cell v-' + (c.pos || 'c') + (c.tight ? ' tight' : ''));
        if (c.w && /^[\d.]+(%|em)$/.test(c.w)) e.style.width = c.w;
        if (c.gap && !p.fill) e.style.marginLeft = Math.min(20, c.gap) + 'em';
        for (const q of c.parts) e.appendChild(this.floatPart(q));
        d.appendChild(e);
      }
      return d;
    }
    if (p.type === 'tabular') {
      const wrap = div('tabw');
      // (B2: a float with no \centering sets its table at the left margin, as TeX does)
      if (p.falign === 'left' || p.falign === 'right') wrap.classList.add('tw-' + p.falign);
      const t = document.createElement('table');
      t.className = 'tab';
      // (which table it is: a table that runs over pages is cut into one <table> a page, each
      // with this, so Tab, Select and the selection's block go on across them)
      if (p.f != null && p.s != null) t.dataset.tab = p.f + ':' + p.s;
      // in a right to left document TeX sets the first column at the right (babel's bidi=basic
      // turns alignments with the paragraph direction), and so does a table with dir="rtl"
      if (p.dir === 'rtl') setDir(t, p.dir);
      // (G2) a tabularx as wide as its width: a share of the line, or a length that follows the zoom
      if (p.width) { const cw = cssLength(p.width); if (cw) { t.style.width = cw; t.classList.add('tb-wide'); } }
      const tb = document.createElement('tbody');
      const ncol = p.cols.length;
      // (B7) the settings before the table: rows' height, the cells' side space, the rules' width
      // and colour; a cell merged down covers the cells under it; \rowcolors bands the rows
      if (p.stretch && p.stretch !== 1) t.style.setProperty('--tb-st', String(Math.max(0.3, Math.min(5, p.stretch))));
      // (a length as the source writes it, trimmed and short first: no pattern backtracks over a
      // stranger's run of spaces)
      const len = (v) => { const m = /^([\d.]{1,12})(pt|mm|cm|em|ex|in|bp)?$/.exec(String(v || '').slice(0, 60).replace(/[ \t\n]/g, '')); if (!m) return null; return +m[1] * ({ pt: 1, mm: 2.845, cm: 28.45, em: 10, ex: 4.3, in: 72.27, bp: 1.004 }[m[2] || 'pt']); };
      if (len(p.tabcolsep) != null) t.style.setProperty('--tb-sep', String(len(p.tabcolsep) / 6));
      if (len(p.arrayrulewidth) != null) t.style.setProperty('--tb-rw', String(len(p.arrayrulewidth) / 0.4));
      if (len(p.extrarowheight) != null) t.style.setProperty('--tb-xr', String(len(p.extrarowheight)));
      if (p.rulecolor) { t.style.setProperty('--tb-rc', cssColor(p.rulecolor)); t.classList.add('tb-rc'); }
      if (p.stretch || p.tabcolsep || p.arrayrulewidth || p.extrarowheight) t.classList.add('tb-set');
      // (\small and its kin before the table: its words in that size)
      if (p.size && /^(tiny|scriptsize|footnotesize|small|normalsize|large|Large|LARGE|huge|Huge)$/.test(p.size)) t.classList.add('z-' + p.size);
      const covered = new Map();
      let rowNo = 0;
      const drawRow = (r, ri) => {
        const tr = document.createElement('tr');
        if (r.rs != null && r.re != null) { tr.dataset.rs = String(r.rs); tr.dataset.re = String(r.re); }
        // (a longtable's head and foot for the pages it runs on to: drawn hidden, put on those pages
        // by the layout, src/layout.js pieces; seen there, never edited there)
        if (r.rep) { tr.classList.add(r.rep); tr.inert = true; }
        // (two whole rules in one gap, \hline\hline: a double rule)
        if (r.rules.filter((x) => !x.range && x.kind !== 'space').length > 1) tr.classList.add('r-dbl');
        for (const rule of r.rules) {
          if (rule.range) continue;
          if (rule.kind === 'heavy') tr.classList.add(ri === 0 ? 'r-top' : (r.empty ? 'r-bot' : 'r-heavy'));
          else if (rule.kind === 'light') tr.classList.add('r-light');
          else if (rule.kind === 'space') tr.classList.add('r-space');
          if (rule.range) tr.dataset.cr = rule.range.join('-');
        }
        if (r.empty) { tr.classList.add('r-empty'); const td = document.createElement('td'); td.colSpan = ncol; td.className = 'rule-cell'; td.contentEditable = 'false'; tr.appendChild(td); tb.appendChild(tr); return; }
        const partial = r.rules.filter((x) => x.range);
        rowNo++;
        if (p.band && rowNo >= p.band.start) { const bc = rowNo % 2 ? p.band.odd : p.band.even; if (bc) tr.style.background = cssColor(bc); }
        let col = 0;
        r.cells.forEach((c) => {
          // (a cell under one merged down, empty: the merged one stands there)
          const cov = covered.get(col);
          if (cov && cov.left > 0 && c.inl.every((x) => x.ph)) {
            // (each column it covers counts the row: a \multicolumn{2}{c}{} under a cell merged
            // both ways uses up both)
            for (let q = col; q < col + c.span; q++) { const v = covered.get(q); if (v && v.left > 0) v.left--; }
            // its place stays reachable: the caret goes into the merged cell's words
            col += c.span;
            return;
          }
          const td = document.createElement('td');
          const colInfo = p.cols[col] || {};
          td.className = 'al-' + (c.align === 'p' ? 'l' : c.align);
          const lastCol = p.cols[col + c.span - 1] || {};
          // (a longtable's caption: across the table, no column's rules)
          if (c.cap) { td.classList.add('lt-cap'); if (c.capKey && !r.rep) td.dataset.cap = c.capKey; }
          else {
            if (colInfo.vl) td.classList.add('vl');
            if (colInfo.vl > 1) td.classList.add('vl2');
            if (lastCol.vr) td.classList.add('vr');
            if (lastCol.vr > 1) td.classList.add('vr2');
          }
          if (c.span > 1) td.colSpan = c.span;
          if (colInfo.align === 'p' && colInfo.w && !c.cap) td.classList.add('pcol');
          for (const pr of partial) if (col + 1 >= pr.range[0] && col + 1 <= pr.range[1]) td.classList.add(pr.kind === 'heavy' ? 'cr-heavy' : 'cr-top');
          td.dataset.ctx = 'cell';
          // a cell's words run right to left
          if (p.dir === 'rtl') setDir(td, p.dir);
          if (c.bg) td.style.background = cssColor(c.bg);
          if (c.rowbg) tr.style.background = cssColor(c.rowbg);
          if (c.bold) td.classList.add('tb-b');
          if (c.palign) { td.classList.remove('pcol', 'al-l', 'al-c', 'al-r'); td.classList.add('al-' + c.palign); }
          if (c.valign) td.classList.add('tb-v' + c.valign);
          if (c.rows > 1) { td.rowSpan = c.rows; td.classList.add(c.vpos === 't' ? 'tb-vt' : c.vpos === 'b' ? 'tb-vb' : 'tb-vm'); for (let q = col; q < col + c.span; q++) covered.set(q, { left: c.rows - 1 }); }
          if (c.rot) { const w = document.createElement('span'); w.className = 'tb-rot tb-rot' + c.rot; this.inl(c.inl, w); td.appendChild(w); td.classList.add('tb-turned'); }
          else this.inl(c.inl, td);
          tr.appendChild(td);
          col += c.span;
        });
        while (col < ncol) { tr.appendChild(document.createElement('td')); col++; }
        tb.appendChild(tr);
      };
      if (p.repHead || p.repFoot) {
        (p.repHead || []).forEach((r, ri) => drawRow({ ...r, rep: 'lt-rh' }, ri));
        (p.repFoot || []).forEach((r, ri) => drawRow({ ...r, rep: 'lt-rf' }, ri + 1));
        covered.clear(); rowNo = 0;
      }
      p.rows.forEach(drawRow);
      // partial rules (cmidrule) apply to the row below
      t.appendChild(tb);
      wrap.appendChild(t);
      return wrap;
    }
    if (p.type === 'math') {
      const d = div('fm atom');
      d.contentEditable = 'false';
      const r = this.katex(p.tex, true);
      d.innerHTML = r.html;
      const idx = B.atoms.length;
      B.atoms.push({ kind: 'math', display: true, f: p.f, s: this.rel(p.s), e: this.rel(p.e), is: this.rel(p.is), ie: this.rel(p.ie), env: p.env, err: r.err });
      d.dataset.a = B.id + '.' + idx;
      return d;
    }
    if (p.type === 'h') { const d = div('fp'); this.inl(p.inl, d); return d; }
    if (p.type === 'raw') {
      // a TikZ picture in a figure: drawn as in the text, selected as there (src/ui/shapes.js)
      const d = div('fp raw atom al-' + (p.align || 'center'));
      d.contentEditable = 'false';
      const whole = p.text == null && p.e - p.s < 20000 ? (this.app.files.get(p.f) || '').slice(p.s, p.e) : '';
      const pic = whole ? drawRaw(whole) : null;
      if (pic) { d.classList.add('drawn'); d.appendChild(pic); } else if (p.text == null) { const h = div('raw-h'); h.textContent = 'tikzpicture'; d.appendChild(h); } else {
        // (another environment shown as its source: its name and its lines, as the text's box)
        if (!p.verb) { const h = div('raw-h'); h.textContent = p.name; d.appendChild(h); } else d.classList.add('verb');
        const pre = document.createElement('pre'); pre.textContent = p.text; d.appendChild(pre);
      }
      const idx = B.atoms.length;
      B.atoms.push({ kind: 'raw', f: p.f, s: this.rel(p.s), e: this.rel(p.e), is: this.rel(p.is), ie: this.rel(p.ie), name: p.name || 'tikzpicture' });
      d.dataset.a = B.id + '.' + idx;
      return d;
    }
    return div('fp');
  }

  // ---- inlines -----------------------------------------------------------------
  inl(list, parent) {
    const B = this.B;
    for (const x of list) {
      switch (x.k) {
        case 'seg': {
          const s = document.createElement('span');
          s.className = x.ph ? 't ph' : 't';
          const idx = B.segs.length;
          const rel = new Int32Array(x.map.length);
          for (let i = 0; i < x.map.length; i++) rel[i] = x.map[i] - B.base;
          B.segs.push({ f: x.f, rel, len: x.t.length, ph: !!x.ph });
          s.dataset.g = B.id + '.' + idx;
          s.textContent = x.t;
          parent.appendChild(s);
          break;
        }
        case 'chr': parent.appendChild(chr(x.text, x.cls)); break;
        case 'sty': {
          const tag = x.st === 'sup' ? 'sup' : x.st === 'sub' ? 'sub' : 'span';
          const s = document.createElement(tag);
          s.className = 'y y-' + (x.st || 'none') + (x.decl ? ' decl' : '');
          if (x.tight) s.classList.add('tight');
          if (x.rule != null) s.style.setProperty('--fbr', String(Math.round(x.rule * 100) / 100));
          if (x.st === 'dropcap') { s.style.setProperty('--dl', String(x.lines || 2)); if (x.hang) s.classList.add('hang'); }
          if (x.mp) { const w = cssLength(x.mp.replace(/^\\dimexpr\s*|\s*-.*$/g, '')); s.classList.add('mp'); if (w) s.style.width = w; }
          paint(s, x);
          if (x.st === 'dir') setDir(s, x.dir);
          if (x.title) s.title = x.title;
          if (x.url) s.dataset.url = x.url;
          if (x.s != null && x.s >= 0 && !x.ro) {
            const idx = B.stys.length;
            B.stys.push({ f: x.f, s: this.rel(x.s), e: this.rel(x.e), is: this.rel(x.is), ie: this.rel(x.ie), st: x.st, cmd: x.cmd });
            s.dataset.y = B.id + '.' + idx;
          }
          this.inl(x.kids, s);
          // A box around one picture (B8: a border, a flip, a turn): what it does is drawn on the
          // picture, through custom properties its frame reads (src/app.css, .a-img); around words a
          // scale or a turn is shown as an unknown command's words were
          if (/^(fbox|fliph|xf)$/.test(x.st) && picOnly(s)) {
            s.classList.add('pic');
            // (boxes inside boxes compose: a flip of a flip is none; kept on the picture's element)
            const a = s.querySelector('.a-img');
            if (a && x.st !== 'fbox') {
              let fx = +(a.dataset.fx || 1), fy = +(a.dataset.fy || 1), rot = +(a.dataset.rot || 0);
              if (x.st === 'fliph') fx = -fx;
              if (x.xf && x.xf.sx != null) { fx *= Math.sign(x.xf.sx) || 1; fy *= Math.sign(x.xf.sy) || 1; }
              if (x.xf && x.xf.rot != null) rot += clampN(x.xf.rot, 360);
              a.dataset.fx = String(fx); a.dataset.fy = String(fy); a.dataset.rot = String(rot);
              a.style.scale = fx + ' ' + fy;
              a.style.rotate = rot ? (-rot) + 'deg' : '';
            }
          } else if (x.st === 'xf') s.classList.add('y-unk');
          parent.appendChild(s);
          break;
        }
        case 'mac': {
          const s = document.createElement('span');
          s.className = 'mac';
          s.title = '\\' + x.name;
          if (x.s >= 0) {
            const idx = B.atoms.length;
            B.atoms.push({ kind: 'mac', f: x.f, s: this.rel(x.s), e: this.rel(x.e), name: x.name, soft: true });
            s.dataset.m = B.id + '.' + idx;
          }
          this.inl(x.kids, s);
          parent.appendChild(s);
          break;
        }
        default: parent.appendChild(this.atomEl(x));
      }
    }
  }

  // Inlines drawn to be read, not edited: no source maps, so nothing in them takes a caret or an
  // edit (the atom around them is edited as source).
  ro(list, parent) {
    for (const x of list) {
      if (x.k === 'seg') { if (!x.ph) parent.appendChild(document.createTextNode(x.t)); }
      else if (x.k === 'sty' || x.k === 'mac') {
        const s = document.createElement(x.st === 'sup' ? 'sup' : x.st === 'sub' ? 'sub' : 'span');
        if (x.k === 'sty') { s.className = 'y y-' + (x.st || 'none'); paint(s, x); if (x.st === 'dir') setDir(s, x.dir); }
        this.ro(x.kids, s);
        parent.appendChild(s);
      } else if (x.k === 'math') {
        const s = document.createElement('span');
        s.className = 'm';
        s.innerHTML = this.katex(x.tex, false).html;
        parent.appendChild(s);
      } else if (x.k === 'br') parent.appendChild(document.createElement('br'));
      else if (x.k === 'chip' && (x.list || x.table)) parent.appendChild(x.list ? this.roList(x.list) : this.roTable(x.table));
      else if (x.text != null || x.num != null) parent.appendChild(document.createTextNode(String(x.text != null ? x.text : x.num)));
    }
  }

  roList(l) {
    const el = document.createElement(l.ordered ? 'ol' : 'ul');
    el.style.margin = '0'; el.style.paddingLeft = '1.3em';
    for (const it of l.items) { const li = document.createElement('li'); this.ro(it, li); el.appendChild(li); }
    return el;
  }

  roTable(p) {
    const t = document.createElement('table');
    t.className = 'tab';
    const tb = document.createElement('tbody');
    p.rows.forEach((r, ri) => {
      if (r.empty) return;
      const tr = document.createElement('tr');
      for (const rule of r.rules) if (!rule.range) tr.classList.add(rule.kind === 'heavy' ? (ri === 0 ? 'r-top' : 'r-heavy') : rule.kind === 'light' ? 'r-light' : 'r-space');
      for (const c of r.cells) {
        const td = document.createElement('td');
        td.className = 'al-' + (c.align === 'p' ? 'l' : c.align);
        if (c.span > 1) td.colSpan = c.span;
        if (c.bg) td.style.background = cssColor(c.bg);
        this.ro(c.inl, td);
        tr.appendChild(td);
      }
      tb.appendChild(tr);
    });
    t.appendChild(tb);
    return t;
  }

  atomEl(x) {
    const B = this.B;
    const s = document.createElement(x.k === 'fn' || x.k === 'en' ? 'sup' : 'span');
    s.contentEditable = 'false';
    s.className = 'atom a-' + x.k;
    // made by a macro's own text: shown, not edited here (openAtom says where it is defined)
    if (x.ro) s.classList.add('a-ro');
    const rec = { kind: x.k, f: x.f, s: this.rel(x.s), e: this.rel(x.e), is: this.rel(x.is), ie: this.rel(x.ie), ro: !!x.ro };
    switch (x.k) {
      case 'math': {
        s.classList.add('m');
        const r = this.katex(x.tex, false);
        s.innerHTML = r.html;
        rec.tex = x.tex;
        if (r.err) { s.classList.add('has-err'); s.title = r.err; rec.err = r.err; }
        // (a $ never closed: TeX's error, the formula it reads to the paragraph's end: src/model.js)
        else if (x.unclosed) { s.classList.add('has-err'); s.title = rec.err = 'Missing $ inserted: this $ has no closing $, so TeX reads the rest of the paragraph as a formula. Write \\$ for a dollar sign, or close the formula with $.'; }
        break;
      }
      case 'cite': s.textContent = x.text; rec.keys = x.keys; rec.cmd = x.cmd; if (x.missing) s.classList.add('miss');
        // (natbib's super mode: the numbers raised, the space before them taken as TeX's \unskip does)
        if (x.sup) { const u = document.createElement('sup'); u.textContent = x.sup; s.appendChild(u); if (x.unskip) s.classList.add('cite-unskip'); }
        break;
      case 'ref':
        s.textContent = x.text; rec.key = x.key; rec.cmd = x.cmd; if (x.missing) s.classList.add('miss');
        // (\pageref: its page is written in after the layout, as an index's are: App.refPages)
        if (x.pg) { s.dataset.pg = x.key; if (x.pre) s.dataset.pre = x.pre; B.pageNums = 'idx'; }
        break;
      case 'fn': s.classList.add('fnm'); if (x.th) s.classList.add('fn-th'); s.textContent = x.num; rec.num = x.num; rec.fnIndex = B.fns.findIndex((f) => f.num === x.num && !f.claimed); if (rec.fnIndex >= 0) B.fns[rec.fnIndex].claimed = true; break;
      case 'en': s.classList.add('fnm', 'enm'); s.textContent = x.num; rec.num = x.num; break;
      case 'br': s.innerHTML = '<br>'; break;
      case 'url': s.textContent = x.text; rec.url = x.url; break;
      case 'verb': s.textContent = x.text; break;
      case 'chip': {
        // a list or a table in a table cell: drawn, and edited as source like any chip
        if (x.list || x.table) {
          s.classList.add('plain');
          s.style.display = 'inline-block'; s.style.verticalAlign = 'top'; s.style.whiteSpace = 'normal'; s.style.textAlign = 'left';
          s.appendChild(x.list ? this.roList(x.list) : this.roTable(x.table));
          if (x.title) s.title = x.title;
          break;
        }
        s.textContent = x.text;
        if (x.title) s.title = x.title;
        if (x.err) s.classList.add('err');
        if (x.plain) s.classList.add('plain');
        if (x.note) s.classList.add('note');
        // (R3) a field the layout fills in with its page's number or the pages' count
        if (x.fld) { s.classList.add('fld'); s.dataset.fld = x.fld; }
        break;
      }
      case 'form': {
        // (R3) a form field as hyperref sets it: its label, a space, the box (src/forms.js)
        s.classList.add('a-form', 'ff-' + x.kind);
        if (x.label) s.append(x.label + ' ');
        const b = document.createElement('span');
        b.className = 'ff';
        if (x.wpt) b.style.width = ptCss(x.wpt);
        if (x.kind === 'check') b.textContent = x.checked ? '✓' : '';
        else b.textContent = x.value || '';
        s.appendChild(b);
        s.title = { text: 'Text field', date: 'Date field', check: 'Check box', combo: 'Combo box', list: 'Drop-down list' }[x.kind] + ' (hyperref): filled in in the PDF. Click to edit its source.';
        break;
      }
      case 'logo': s.innerHTML = logo(x.text); break;
      case 'sp': {
        if (x.w === 'fill') s.classList.add('fill'); else s.style.width = x.w;
        if (x.dots) s.classList.add('dots'); else if (x.rule) s.classList.add('rulefill');
        // (pifont's \dingfill: the dingbat centred in a box every 0.2in, as many whole ones as fit)
        else if (x.glyph) {
          const w = Math.max(0.2, Math.min(20, +x.tile || 1.4454)) * 10;
          s.classList.add('ding');
          s.style.backgroundImage = 'url("data:image/svg+xml,' + encodeURIComponent("<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 " + w.toFixed(2) + " 10'><text x='" + (w / 2).toFixed(2) + "' y='8.6' font-size='10' text-anchor='middle'>" + esc(x.glyph) + '</text></svg>') + '")';
          s.style.backgroundSize = (w / 10).toFixed(3) + 'em 1em';
        }
        s.innerHTML = '&#8203;';
        break;
      }
      case 'pic': {
        // (a picture environment, or picture mode's \line in a line of text: drawn as TeX draws it,
        // in points from its bottom left, its bottom oy under the baseline; thin lines 0.4pt)
        const NS = 'http://www.w3.org/2000/svg', W = Math.max(0.01, Math.min(5000, +x.w || 0)), H = Math.max(0.01, Math.min(5000, +x.h || 0)), Y = (v) => (H - v).toFixed(2);
        const svg = document.createElementNS(NS, 'svg');
        svg.setAttribute('viewBox', '0 0 ' + W.toFixed(2) + ' ' + H.toFixed(2));
        svg.setAttribute('class', 'pic-svg');
        svg.style.width = ptCss(W); svg.style.height = ptCss(H);
        if (x.oy) svg.style.verticalAlign = ptCss(-Math.min(5000, +x.oy || 0));
        const el = (tag, at) => { const e = document.createElementNS(NS, tag); for (const k in at) e.setAttribute(k, at[k]); svg.appendChild(e); return e; };
        const text = (t, tx, ty, anchor, base) => { const e = el('text', { x: tx.toFixed(2), y: ty, 'text-anchor': anchor, 'dominant-baseline': base, 'font-size': String(this.model.opts.pt || 10) }); e.textContent = t; };
        let clips = 0;
        for (const g of (x.items || []).slice(0, 2000)) {
          const sw = String(Math.max(0, Math.min(100, g.lw != null ? +g.lw : 0.4)));
          if (g.t === 'qbez') {
            const [a, b, c] = g.pts;
            el('path', { d: 'M' + a[0].toFixed(2) + ' ' + Y(a[1]) + ' Q' + b[0].toFixed(2) + ' ' + Y(b[1]) + ' ' + c[0].toFixed(2) + ' ' + Y(c[1]), fill: 'none', stroke: 'currentColor', 'stroke-width': sw });
            continue;
          }
          if (g.t === 'line') {
            el('line', { x1: g.x1.toFixed(2), y1: Y(g.y1), x2: g.x2.toFixed(2), y2: Y(g.y2), stroke: 'currentColor', 'stroke-width': g.lw != null ? sw : '0.4' });
            if (g.arrow) {
              const a = Math.atan2(g.y2 - g.y1, g.x2 - g.x1), L = 3.5, Wd = 1.3, bx = g.x2 - L * Math.cos(a), by = g.y2 - L * Math.sin(a);
              const pts = [[g.x2, g.y2], [bx + Wd * Math.sin(a), by - Wd * Math.cos(a)], [bx - Wd * Math.sin(a), by + Wd * Math.cos(a)]];
              el('polygon', { points: pts.map(([u, v]) => u.toFixed(2) + ',' + Y(v)).join(' '), fill: 'currentColor' });
            }
          } else if (g.t === 'circle') el('circle', { cx: g.cx.toFixed(2), cy: Y(g.cy), r: Math.max(0, g.r).toFixed(2), fill: g.fill ? 'currentColor' : 'none', stroke: 'currentColor', 'stroke-width': g.fill ? '0' : sw });
          else if (g.t === 'oval') {
            const o = el('rect', { x: g.x.toFixed(2), y: Y(g.y + g.h), width: Math.max(0, g.w).toFixed(2), height: Math.max(0, g.h).toFixed(2), rx: g.r.toFixed(2), fill: 'none', stroke: 'currentColor', 'stroke-width': sw });
            // (\oval[t]: the half its letters name, cut by a clip of that half; two letters, a quarter)
            if (g.part) {
              const p = g.part, m = 2 * (+sw + 1), cx = g.x + g.w / 2, cy = g.y + g.h / 2;
              let x0 = g.x - m, x1 = g.x + g.w + m, y0 = g.y - m, y1 = g.y + g.h + m;
              if (p.includes('l')) x1 = cx; if (p.includes('r')) x0 = cx; if (p.includes('t')) y0 = cy; if (p.includes('b')) y1 = cy;
              const cp = el('clipPath', { id: 'pc' + B.id + '-' + (++clips) + '-' + Math.random().toString(36).slice(2, 8) });
              const r = document.createElementNS(NS, 'rect');
              r.setAttribute('x', x0.toFixed(2)); r.setAttribute('y', Y(y1)); r.setAttribute('width', Math.max(0, x1 - x0).toFixed(2)); r.setAttribute('height', Math.max(0, y1 - y0).toFixed(2));
              cp.appendChild(r);
              svg.insertBefore(cp, o);
              o.setAttribute('clip-path', 'url(#' + cp.id + ')');
            }
          }
          else if (g.t === 'box') {
            if (g.frame) el('rect', { x: g.x.toFixed(2), y: Y(g.y + g.h), width: Math.max(0, g.w).toFixed(2), height: Math.max(0, g.h).toFixed(2), fill: 'none', stroke: 'currentColor', 'stroke-width': '0.4', ...(g.frame === 'dash' ? { 'stroke-dasharray': '2 2' } : {}) });
            if (g.text) {
              const p = g.pos || '', tx = /l/.test(p) ? g.x + 3 : /r/.test(p) ? g.x + g.w - 3 : g.x + g.w / 2;
              const ty = /t/.test(p) ? Y(g.y + g.h - 3) : /b/.test(p) ? Y(g.y + 3) : Y(g.y + g.h / 2);
              text(g.text, tx, ty, /l/.test(p) ? 'start' : /r/.test(p) ? 'end' : 'middle', /t/.test(p) ? 'hanging' : /b/.test(p) ? 'auto' : 'central');
            }
          } else if (g.t === 'text' && g.inl) {
            // (words with a formula in them: set as the text sets them, their baseline at the point)
            const fo = el('foreignObject', { x: g.x.toFixed(2), y: (H - g.y - 20).toFixed(2), width: '1', height: '20', overflow: 'visible' });
            const d = document.createElement('div');
            d.className = 'pic-words';
            d.style.fontSize = (this.model.opts.pt || 10) + 'px';
            const sp = document.createElement('span');
            this.inl(g.inl, sp);
            d.appendChild(sp);
            fo.appendChild(d);
          } else if (g.t === 'text') text(g.text, g.x, Y(g.y), 'start', 'auto');
        }
        s.appendChild(svg);
        break;
      }
      case 'rule': {
        // \rule[raise]{width}{height}: a box of ink standing on the baseline, as TeX draws it (a
        // width of the line's a share of it; nothing where a length is not read)
        s.innerHTML = '';
        const fs = this.model.opts.pt || 10, wpt = /\\/.test(x.w || '') ? null : lengthPtOf(x.w || '', 0, fs);
        const w = wpt != null ? (wpt > 0 ? ptCss(Math.min(wpt, 2000)) : null) : cssLength(x.w || ''), h = lengthPtOf(x.h || '', 0, fs), r = x.raise ? lengthPtOf(x.raise, 0, fs) : 0;
        if (w && h > 0) { s.classList.add('inked'); s.style.width = w; s.style.height = ptCss(Math.min(h, 2000)); if (r) s.style.verticalAlign = ptCss(Math.max(-2000, Math.min(r, 2000))); }
        break;
      }
      case 'img': {
        const url = this.app.assetURL(x.file);
        const w = inBox(imgWidth(x.opts), x.box);
        // (its keys, read once: alt text, and for a crop, a turn or a height the box graphicx
        // makes of the file's natural size, which comes from its first bytes: src/picture.js)
        const kv = x.opts && x.opts.length < 4000 ? parseKV(x.opts) : [];
        const alt = kv.find((k) => k.key === 'alt');
        const fancy = kv.some((k) => /^(trim|viewport|angle|height|totalheight)$/.test(k.key)) || !!x.outer;
        const nat = (fancy || !w) && this.app.picNatural ? this.app.picNatural(x.file) : null;
        const box = fancy && nat ? this.picBox(kv, nat, x.box, x.outer) : null;
        if (url) {
          const img = document.createElement('img');
          img.src = url;
          img.alt = alt && alt.value ? unescapeAlt(alt.value.replace(/^\{([\s\S]*)\}$/, '$1')) : x.file;
          if (box) this.picDraw(s, img, box);
          else {
            // (the width on the box, a share of its line, not of the box's own shrunk width)
            if (w) { s.style.width = w; img.style.width = '100%'; }
            else if (nat) img.style.width = ptCss(nat.w * 72.27 / 72);
            s.appendChild(img);
          }
        } else {
          s.classList.add('img-missing');
          if (box) { s.style.width = ptCss(box.bw); s.style.aspectRatio = (box.bw / box.bh).toFixed(4); }
          else if (nat) s.style.aspectRatio = (nat.w / nat.h).toFixed(4);
          if (w && !box) s.style.width = w;
          const lab = document.createElement('span');
          lab.textContent = x.file;
          const sub = document.createElement('small');
          const held = this.app.figuresWith && this.app.figuresWith();
          sub.textContent = held ? 'Stays with ' + held + ': a link carries no figures' : /\.(pdf|eps)$/i.test(x.file) || (this.app.vectorFigure && this.app.vectorFigure(x.file)) ? 'PDF and EPS figures show in the compiled PDF' : 'Image file not loaded';
          s.append(lab, sub);
        }
        rec.file = x.file;
        break;
      }
      case 'icon': {
        // fontawesome5's icon, the code's drawing of it (src/drawing.js), at the text's size
        s.appendChild(drawIcon(x.name));
        s.title = '\\faIcon{' + x.name + '}';
        break;
      }
      case 'smart': {
        s.appendChild(drawSmart(x.kind, smartItems(x.items || ''), document, x.set || ''));
        s.title = 'SmartArt (smartdiagram): click to select it, double click to edit its items';
        // (its \smartdiagramset just before it is part of the object: SmartArt Design's colours)
        rec.ss = this.rel(x.ss != null ? x.ss : x.s); rec.se = this.rel(x.se != null ? x.se : x.e);
        break;
      }
      case 'widget': {
        // A live figure. This box keeps the widget's place and size in the text; the widget runs
        // in a frame laid over it (src/widget.js), which outlives this box being drawn again.
        // (a graph's PGF picture is TeX's: the page shows Rikuy's own drawing of the graph instead)
        const fb = /\.pgf$/i.test(x.fallback) ? (x.wfile && this.app.graphPictureURL ? this.app.graphPictureURL(x.wfile) : null) : this.app.assetURL(x.fallback);
        const html = x.wfile ? this.app.files.get(x.wfile) : null;
        if (html != null && !this.app.widgetsAllowed()) {
          // from someone else and not allowed yet: the fallback, and a button over it (WidgetLayer)
          s.classList.add('w-live', 'gated');
          s.dataset.w = x.wfile + ':' + x.wsig;
          s.dataset.wf = x.wfile;
          // (its width option sizes it as it sizes the running figure and TeX's picture: a shared
          // copy's graph at 0.48\linewidth showed at the whole line's width, twice as wide)
          const gw = imgWidth(x.opts);
          if (gw) { s.style.width = gw; s.style.marginInline = 'auto'; }
          if (fb) { const img = document.createElement('img'); img.src = fb; img.alt = x.fallback; s.appendChild(img); }
          else {
            s.classList.add('img-missing');
            const lab = document.createElement('span');
            lab.textContent = x.file;
            const sub = document.createElement('small');
            const held = this.app.figuresWith && this.app.figuresWith();
            sub.textContent = 'Live figure' + (held ? ' from ' + held : '') + ', not run yet';
            s.append(lab, sub);
          }
        } else if (html != null) {
          s.classList.add('w-live');
          s.dataset.w = x.wfile + ':' + x.wsig;
          s.dataset.wf = x.wfile;
          const h = this.app.widgetHeight && this.app.widgetHeight(s.dataset.w, x.wfile);
          if (h) { s.classList.add('sized'); s.style.height = widgetCss(h); }
          // (a width option sizes the live figure as it sizes the picture TeX prints: the graph's
          // text then prints at its own size, not shrunk with it)
          const lw = imgWidth(x.opts);
          if (lw) { s.style.width = lw; s.style.marginInline = 'auto'; }
          // printed in its place: a print of the page shows the picture TeX prints
          if (fb) { const img = document.createElement('img'); img.className = 'wfb'; img.src = fb; img.alt = ''; s.appendChild(img); }
        } else if (fb) {
          // no widget file in the project: its fallback, as TeX prints it
          s.classList.add('a-img');
          s.title = x.file + ' is not in the project: its fallback image shows instead';
          const img = document.createElement('img');
          img.src = fb;
          img.alt = x.fallback;
          const w = imgWidth(x.opts);
          if (w) img.style.width = w;
          s.appendChild(img);
        } else {
          s.classList.add('img-missing');
          const lab = document.createElement('span');
          lab.textContent = x.file;
          const sub = document.createElement('small');
          sub.textContent = 'Widget file not in the project, nor its fallback ' + (x.fallback || 'image');
          s.append(lab, sub);
        }
        rec.file = x.file;
        break;
      }
      default: s.textContent = x.text || '';
    }
    A11Y.atom(s, x, this.app.files);
    const idx = B.atoms.length;
    B.atoms.push(rec);
    s.dataset.a = B.id + '.' + idx;
    return s;
  }
}

// (B8) the box of a picture, in TeX points, its line the wrapfigure's or the text's width
Renderer.prototype.picBox = function (kv, nat, inbox, outer) {
  const g = this.app.layout && this.app.layout.g, tw = g && g.tw ? g.tw : 345;
  let lw = this.lineW ? (lengthPtOf(this.lineW, tw) || tw) : tw;
  if (inbox) lw = inbox.pt || lw * inbox.share;
  try {
    const B = graphicBox(kv, nat, lw);
    // (a \scalebox round it: the box and the picture scaled, as TeX's box is)
    if (outer) { const sx = Math.min(50, outer.sx), sy = Math.min(50, outer.sy); B.bw *= sx; B.bh *= sy; const q = Math.abs(Math.round(B.angle / 90)) % 2 === 1; if (q) { B.iw *= sy; B.ih *= sx; } else { B.iw *= sx; B.ih *= sy; } }
    return B;
  } catch (e) { return null; }
};
// A picture drawn as graphicx sets it: its box the size TeX gives it, the picture turned in it
// about its middle, of the file only the part kept (trim), the rest cut off where clip says so
Renderer.prototype.picDraw = function (s, img, B) {
  s.classList.add('a-box');
  s.style.width = ptCss(B.bw); s.style.height = ptCss(B.bh);
  const inner = document.createElement('span');
  inner.className = 'pic-in' + (B.clip ? ' clip' : '');
  inner.style.width = ptCss(B.iw); inner.style.height = ptCss(B.ih);
  if (B.angle) inner.style.rotate = (-B.angle) + 'deg';
  const kw = 1 - B.crop.l - B.crop.r, kh = 1 - B.crop.t - B.crop.b;
  img.style.width = ptCss(B.iw / Math.max(0.01, kw)); img.style.height = ptCss(B.ih / Math.max(0.01, kh));
  img.style.left = ptCss(-B.crop.l * B.iw / Math.max(0.01, kw)); img.style.top = ptCss(-B.crop.t * B.ih / Math.max(0.01, kh));
  inner.appendChild(img);
  s.appendChild(inner);
};
const ptCss = (pt) => 'calc(var(--pt) * ' + (Math.round(pt * 100) / 100) + ' * 1px)';
const clampN = (v, m = 50) => (Number.isFinite(v) ? Math.max(-m, Math.min(m, v)) : 1);
// (fs: the type's size, for em and ex, as Computer Modern has them: 1em the size, 1ex 0.43 of it;
// a sign as TeX reads one, \rule[-3pt] lowered)
function lengthPtOf(t, lw, fs = 10) {
  const m = /^([-+]?)\s*([\d.]*)\s*(\\(?:linewidth|textwidth|columnwidth|hsize)|cm|mm|in|pt|bp|em|ex)$/.exec(String(t).trim());
  if (!m) return null;
  const f = (m[1] === '-' ? -1 : 1) * (m[2] === '' ? 1 : parseFloat(m[2]));
  if (!Number.isFinite(f)) return null;
  return m[3][0] === '\\' ? f * lw : f * { cm: 28.4528, mm: 2.84528, in: 72.27, pt: 1, bp: 72.27 / 72, em: fs, ex: 0.43 * fs }[m[3]];
}
// a wrapfigure's width as CSS: a share of the line, or a length that follows the zoom
function cssLength(t) {
  const m = /^([\d.]*)\s*\\(linewidth|textwidth|columnwidth|hsize)$/.exec(String(t).trim());
  if (m) { const f = m[1] === '' ? 1 : parseFloat(m[1]); return Number.isFinite(f) ? Math.min(100, f * 100) + '%' : null; }
  const pt = lengthPtOf(t, 0);
  return pt ? ptCss(pt) : null;
}
// an element that holds one picture and nothing else (spaces aside), maybe in other boxes of one picture
function picOnly(s) {
  const kids = [...s.childNodes].filter((n) => !(n.nodeType === 3 && !n.textContent.trim()));
  if (kids.length !== 1 || kids[0].nodeType !== 1) return false;
  const k = kids[0];
  return k.classList.contains('a-img') || (k.classList.contains('pic') && k.classList.contains('y'));
}

function chr(text, cls) {
  const s = document.createElement('span');
  s.className = 'chr' + (cls ? ' ' + cls : '');
  s.contentEditable = 'false';
  s.textContent = text;
  return s;
}
function div(cls) { const d = document.createElement('div'); d.className = cls; return d; }
// The direction of an item or a run of words, as its dir attribute. The model's value comes from
// the document, maybe a stranger's: the attribute takes one of two fixed words, or is not set.
function setDir(el, d) { if (d === 'rtl' || d === 'ltr') el.dir = d === 'rtl' ? 'rtl' : 'ltr'; }
export function esc(s) { return String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])); }

function logo(name) {
  const L = '<span class="lg-a">A</span>';
  const E = '<span class="lg-e">E</span>';
  switch (name) {
    case 'TeX': return 'T' + E + 'X';
    case 'LaTeX': return 'L' + L + 'T' + E + 'X';
    case 'LaTeXe': return 'L' + L + 'T' + E + 'X 2<span class="lg-eps">ε</span>';
    case 'BibTeX': return 'B<span class="lg-sc">IB</span>T' + E + 'X';
    case 'XeLaTeX': return 'X<span class="lg-rev">E</span>L' + L + 'T' + E + 'X';
    case 'pdfLaTeX': return 'pdfL' + L + 'T' + E + 'X';
    case 'LuaLaTeX': return 'LuaL' + L + 'T' + E + 'X';
    default: return name;
  }
}

// a widget's height in its own pixels (laid out at 100 % zoom) as a length that follows the zoom
export function widgetCss(h) { return 'calc(var(--pt) * ' + (h * 72.27 / 96).toFixed(4) + ' * 1px)'; }

// a picture's width in the box it stands in (a minipage, a subfigure, a parbox: { share } of the
// line or { pt }): a share of that box, not of the page's line
function inBox(w, box) {
  if (!w || !box || !/%$/.test(w)) return w;
  const f = parseFloat(w) / 100;
  return box.pt ? ptCss(box.pt * f) : Math.min(100, box.share * f * 100) + '%';
}
function imgWidth(opts) {
  if (!opts) return null;
  let m = /width\s*=\s*([\d.]*)\s*\\(textwidth|linewidth|columnwidth|hsize)/.exec(opts);
  if (m) return (parseFloat(m[1] || '1') * 100) + '%';
  m = /width\s*=\s*([\d.]+)\s*(cm|mm|in|pt|em)/.exec(opts);
  if (m) {
    const pt = parseFloat(m[1]) * { cm: 28.45, mm: 2.845, in: 72.27, pt: 1, em: 10 }[m[2]];
    return 'calc(var(--pt) * ' + pt.toFixed(2) + ' * 1px)';
  }
  m = /scale\s*=\s*([\d.]+)/.exec(opts);
  if (m) return Math.min(100, parseFloat(m[1]) * 100) + '%';
  return null;
}

const NAMED = { lightgreen: '#cfeccf', verylightgreen: '#e6f5e6', lightblue: '#d6e6f5', lightyellow: '#fff8cc', red: '#c0392b', blue: '#1f5fa8', green: '#1e7b3c', gray: '#777', grey: '#777', black: '#111', white: '#fff', orange: '#d9761a', purple: '#7b3fa0', magenta: '#b0307a', cyan: '#1b8a9c', yellow: '#d6b500', brown: '#8a5a2b', teal: '#1b7a7a', olive: '#6b6b1e', violet: '#6b3fa0', pink: '#d4789a', lightgray: '#bbb', darkgray: '#444', lime: '#7bbf2a' };
// Only a colour reaches the style: the argument is the document's text, maybe a stranger's,
// and url(...) there would have the reader's browser fetch from wherever it points (a copy
// served without the artifact host's policy lets it).
// a heading's look from the preamble (titlesec, KOMA-Script): its size, series, shape, family,
// colour, alignment and rule, through the style API only. gap: the run in heading's room in its
// paragraph, which needs the font alone.
function headLook(el, L, gap) {
  if (!L) return;
  if (L.size && /^[A-Za-z]+$/.test(L.size)) el.style.fontSize = L.size === 'normalsize' ? '1em' : 'calc(var(--z-' + L.size + ') * 1em)';
  el.style.fontWeight = L.bf ? 'bold' : 'normal';
  el.style.fontStyle = L.it ? 'italic' : 'normal';
  el.style.fontVariant = L.sc ? 'small-caps' : 'normal';
  if (L.sf) el.style.fontFamily = 'var(--font-doc-sf)'; else if (L.tt) el.style.fontFamily = 'var(--font-doc-tt)';
  if (gap) return;
  if (L.color) { const c = cssColor(L.color); if (c) el.style.color = c; }
  if (L.align === 'center' || L.align === 'right') el.style.textAlign = L.align;
  if (L.rule) el.classList.add('h-rule');
}

// a styled run's colour (or its background, for \colorbox), through the style API only
function paint(s, x) {
  // a size, a tracking, a shift or a scale the source gives in numbers (src/model.js made them numbers)
  const num = (v) => typeof v === 'number' && Number.isFinite(v);
  if (num(x.fs)) s.style.fontSize = 'calc(var(--pt) * ' + Math.min(400, Math.max(1, x.fs)) + 'px)';
  if (num(x.ls)) s.style.letterSpacing = Math.min(1, Math.max(-0.5, x.ls / 1000)) + 'em';
  if (num(x.raise)) { s.style.position = 'relative'; s.style.top = 'calc(var(--pt) * ' + Math.min(200, Math.max(-200, -x.raise)) + 'px)'; }
  if (num(x.scale)) { s.style.display = 'inline-block'; s.style.transform = 'scaleX(' + Math.min(10, Math.max(0.05, x.scale)) + ')'; s.style.transformOrigin = '0 50%'; }
  if (!x.color) return;
  // (the highlighter's colour is its background, as \colorbox's is)
  if (x.st === 'bg' || x.st === 'hl') s.style.background = cssColor(x.color);
  else if (x.st === 'ul') s.style.textDecorationColor = cssColor(x.color);
  else s.style.color = cssColor(x.color);
}
const SAFE_COLOR = /^(#[0-9a-f]{3,8}|[a-z]+)$/i;
function cssColor(c) {
  c = (c || '').trim();
  if (NAMED[c.toLowerCase()] && !NAMED[c]) return NAMED[c.toLowerCase()];
  const mix = /^(\w+)!(\d+)/.exec(c);
  if (mix) return 'color-mix(in srgb, ' + (NAMED[mix[1]] || mix[1]) + ' ' + mix[2] + '%, white)';
  const out = NAMED[c] || c;
  return SAFE_COLOR.test(out) ? out : '';
}
