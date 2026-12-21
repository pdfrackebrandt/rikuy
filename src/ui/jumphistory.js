// Caret navigation history (power-user wave 5): Go Back and Go Forward over the places the caret
// was before a jump, as VS Code's and browsers' Back and Forward. The place before a jump is kept
// from the last caret the page had (selectionchange), because most jumps put the caret at their
// target before they scroll (restoreCaret, then goTo). Jumps recorded: goTo and goToPage (Go To,
// the Search box's # headings and : page / :L line, the Navigation pane's headings and pages,
// Go to File, a \bibitem jump), followRef (F12 or Ctrl+click on a cross reference) and a jump to
// a .bib entry. Up to 50 places; places within 2 characters of the one before count as the same.
// Going back or forward moves the caret only: nothing is written, so there is no Undo step.

const MAX = 50;
const CLOSE = 2;

const same = (a, b) => !!a && !!b && a.f === b.f && Math.abs(a.p - b.p) <= CLOSE;

function spot(app) {
  const c = app.caretNow && app.caretNow();
  if (!c || c.ghost || c.f == null) return null;
  return { f: c.f, p: c.collapsed ? c.a : c.a, selA: c.collapsed ? undefined : c.a, selB: c.collapsed ? undefined : c.b };
}

export function installJumpHistory(app) {
  if (app.jumpHistory) return app.jumpHistory;
  const H = { back: [], fwd: [], last: null, moving: false,  };
  app.jumpHistory = H;

  document.addEventListener('selectionchange', () => {
    if (H.moving) return;
    const s = spot(app);
    if (s) H.last = s;
  });

  const trim = (st) => { while (st.length > MAX) st.shift(); };

  // a jump is about to happen: the place before it goes on the back stack
  H.record = (before) => {
    if (H.moving) return;
    const b = before || H.last;
    if (!b || b.f == null) return;
    const top = H.back[H.back.length - 1];
    if (!same(top, b)) { H.back.push({ ...b }); trim(H.back); }
    H.fwd.length = 0;
  };

  const proto = Object.getPrototypeOf(app);
  const wrap = (name, before) => {
    const owner = typeof app[name] === 'function' ? (Object.prototype.hasOwnProperty.call(app, name) ? app : proto) : null;
    if (!owner) return;
    const orig = owner[name];
    owner[name] = function (...args) {
      if (before) before(this, args);
      const b = H.last;
      const r = orig.apply(this, args);
      if (r && typeof r.then === 'function') { const bib = H.bibJump; return r.then((v) => { if (v !== false && (name !== 'reveal' || bib)) H.record(b); return v; }); }
      if (r !== false && (name !== 'reveal' || H.bibJump)) H.record(b);
      return r;
    };
  };
  wrap('goTo');
  wrap('goToPage');
  wrap('followRef');
  // a citation's definition in a .bib file is shown in the source pane (quickinsert jumpToBibKey),
  // not through goTo: the source revealing a .bib file is that jump
  wrap('reveal', (self, args) => { H.bibJump = /\.bib$/i.test(String(args[0] || '')); });

  const land = (at) => {
    if (!at || app.files.get(at.f) == null) return false;
    H.moving = true;
    try {
      const t = app.src(at.f) || '';
      const p = Math.max(0, Math.min(at.p, t.length));
      const c = at.selA != null ? { f: at.f, selA: Math.min(at.selA, t.length), selB: Math.min(at.selB, t.length) } : { f: at.f, p, bias: 1 };
      if (document.body.classList.contains('src-on') && app.cm && app.showSrcFile && !app.renderer.blocks.some((B) => B.f === at.f && B.e > B.s)) {
        app.showSrcFile(at.f);
      }
      app.restoreCaret(c, true);
      app.goTo(at.f, p);
      app.scrollToCaret();
      H.last = { f: at.f, p };
    } finally { H.moving = false; }
    return true;
  };

  app.jumpBack = () => {
    while (H.back.length && app.files.get(H.back[H.back.length - 1].f) == null) H.back.pop();
    if (!H.back.length) { app.toast('No earlier place to go back to.'); return false; }
    const now = spot(app) || H.last;
    const at = H.back.pop();
    if (now && !same(now, at)) { H.fwd.push({ ...now }); trim(H.fwd); }
    return land(at);
  };
  app.jumpForward = () => {
    while (H.fwd.length && app.files.get(H.fwd[H.fwd.length - 1].f) == null) H.fwd.pop();
    if (!H.fwd.length) { app.toast('No later place to go forward to.'); return false; }
    const now = spot(app) || H.last;
    const at = H.fwd.pop();
    if (now && !same(now, at)) { H.back.push({ ...now }); trim(H.back); }
    return land(at);
  };
  return H;
}
