// Power-user UI/UX wave 18: Draft Snapshot & Diff Compare (localStorage-backed)
// - Save Named Draft Snapshot: compact prompt defaulting to "Draft N — HH:MM", saving full LaTeX
//   source, timestamp, and word count per document/project (up to 20 snapshots).
// - Compare Current Draft Against Snapshot: keyboard-navigable diff modal showing saved snapshots,
//   word-count delta (+N / -N words), paragraph-level Added / Removed / Modified diff hunks,
//   Jump to Paragraph (recording jumpHistory), Delete Snapshot, and Restore Snapshot (1 Undo step).

import { mk } from './dom.js';
import { maskIgnored } from './refinspector.js';

const MAX_SNAPSHOTS = 20;

function activeFileOf(app, at) {
  const c = (at && at.c) || (app.caretNow && app.caretNow());
  if (c && !c.ghost && c.f != null && app.files.has(c.f)) return c.f;
  return app.cur || app.main;
}

function storageKey(app, f) {
  const scope = (app && (app.projId || app.projectId || app.docId))
    || (typeof location !== 'undefined' ? location.pathname : 'default');
  return 'rikuy.draftSnapshots.v1::' + scope + '::' + f;
}

export function loadSnapshots(app, f) {
  try {
    const raw = localStorage.getItem(storageKey(app, f));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((x) => x && typeof x.id === 'string' && typeof x.source === 'string');
  } catch {
    return [];
  }
}

export function saveSnapshotsList(app, f, list) {
  try {
    const trimmed = list.slice(0, MAX_SNAPSHOTS);
    if (!trimmed.length) {
      localStorage.removeItem(storageKey(app, f));
    } else {
      localStorage.setItem(storageKey(app, f), JSON.stringify(trimmed));
    }
  } catch { /* ignore storage quota errors */ }
}

export function countDocWords(src) {
  if (!src) return 0;
  const masked = maskIgnored(src);
  const bMatch = /\\begin\{document\}/.exec(masked);
  const eMatch = /\\end\{document\}/.exec(masked);
  const body = bMatch
    ? masked.slice(bMatch.index + bMatch[0].length, eMatch && eMatch.index > bMatch.index ? eMatch.index : masked.length)
    : masked;
  const stripped = body
    .replace(/\\(?:begin|end)\{[^}]*\}/g, ' ')
    .replace(/\\(?:label|ref|eqref|cref|cite[a-z]*|usepackage|documentclass)\*?(?:\[[^\]]*\])?\{[^}]*\}/g, ' ')
    .replace(/\\[a-zA-Z@]+\*?/g, ' ')
    .replace(/[\{\}\[\]$&~^_]/g, ' ');
  const m = stripped.match(/[A-Za-z0-9\u00C0-\u024F]+(?:['’-][A-Za-z0-9\u00C0-\u024F]+)*/g);
  return m ? m.length : 0;
}

function fmtClock(ts) {
  const d = new Date(ts);
  return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
}

function fmtStamp(ts) {
  const d = new Date(ts);
  const mon = d.toLocaleString('en-US', { month: 'short' });
  return mon + ' ' + d.getDate() + ', ' + fmtClock(ts);
}

// Split document into paragraphs with exact character offsets [s, e)
export function splitParagraphs(src) {
  if (!src) return [];
  const out = [];
  const re = /\r?\n[ \t]*\r?\n+/g;
  let last = 0;
  const pushSeg = (segStart, segEnd) => {
    const raw = src.slice(segStart, segEnd);
    const leadWs = raw.match(/^[ \t\r\n]*/)[0].length;
    const trimmed = raw.trim();
    if (!trimmed) return;
    const s = segStart + leadWs;
    const e = s + trimmed.length;
    out.push({ text: trimmed, s, e });
  };
  for (let m; (m = re.exec(src));) {
    pushSeg(last, m.index);
    last = m.index + m[0].length;
  }
  pushSeg(last, src.length);
  return out;
}

// Paragraph-level LCS diff with adjacent removed+added paired as 'modified'
export function diffParagraphs(oldSrc, newSrc) {
  const A = splitParagraphs(oldSrc);
  const B = splitParagraphs(newSrc);
  const m = A.length, n = B.length;

  // Compute LCS DP table (paragraphs per paper are typically < 1000)
  const dp = Array.from({ length: m + 1 }, () => new Uint32Array(n + 1));
  for (let i = m - 1; i >= 0; i--) {
    for (let j = n - 1; j >= 0; j--) {
      if (A[i].text === B[j].text) dp[i][j] = dp[i + 1][j + 1] + 1;
      else dp[i][j] = dp[i + 1][j] >= dp[i][j + 1] ? dp[i + 1][j] : dp[i][j + 1];
    }
  }

  const rawOps = [];
  let i = 0, j = 0;
  while (i < m && j < n) {
    if (A[i].text === B[j].text) {
      rawOps.push({ type: 'same', old: A[i], cur: B[j] });
      i++; j++;
    } else if (dp[i + 1][j] >= dp[i][j + 1]) {
      rawOps.push({ type: 'removed', old: A[i], anchorCurIdx: j });
      i++;
    } else {
      rawOps.push({ type: 'added', cur: B[j] });
      j++;
    }
  }
  while (i < m) { rawOps.push({ type: 'removed', old: A[i], anchorCurIdx: j }); i++; }
  while (j < n) { rawOps.push({ type: 'added', cur: B[j] }); j++; }

  const hunks = [];
  let k = 0;
  while (k < rawOps.length) {
    const op = rawOps[k];
    if (op.type === 'same') { k++; continue; }
    // Collect contiguous run of removed/added to pair into modified hunks
    const rems = [], adds = [];
    while (k < rawOps.length && rawOps[k].type !== 'same') {
      if (rawOps[k].type === 'removed') rems.push(rawOps[k]);
      else adds.push(rawOps[k]);
      k++;
    }
    const pairs = Math.min(rems.length, adds.length);
    for (let p = 0; p < pairs; p++) {
      hunks.push({
        kind: 'modified',
        oldText: rems[p].old.text,
        newText: adds[p].cur.text,
        s: adds[p].cur.s,
        e: adds[p].cur.e,
      });
    }
    for (let p = pairs; p < rems.length; p++) {
      const idx = Math.min(rems[p].anchorCurIdx, B.length - 1);
      const anchorPos = idx >= 0 && B[idx] ? B[idx].s : newSrc.length;
      hunks.push({
        kind: 'removed',
        oldText: rems[p].old.text,
        newText: '',
        s: anchorPos,
        e: anchorPos,
      });
    }
    for (let p = pairs; p < adds.length; p++) {
      hunks.push({
        kind: 'added',
        oldText: '',
        newText: adds[p].cur.text,
        s: adds[p].cur.s,
        e: adds[p].cur.e,
      });
    }
  }
  return hunks;
}

function createSnapshotObject(app, f, name) {
  const source = app.src(f) || '';
  const now = Date.now();
  return {
    id: 'snap_' + now + '_' + Math.random().toString(36).slice(2, 7),
    name: name.trim(),
    file: f,
    source,
    timestamp: now,
    words: countDocWords(source),
  };
}

export function openSaveSnapshotPrompt(app, at) {
  if (!app || !app.files || !app.files.size) return false;
  const f = activeFileOf(app, at);
  if (typeof app.src(f) !== 'string') return false;

  const c = (at && at.c) || (app.caretNow && app.caretNow());
  const kept = c && !c.ghost && c.f != null
    ? (c.collapsed ? { f: c.f, p: c.a, bias: 1 } : { f: c.f, selA: c.a, selB: c.b })
    : null;

  const existing = loadSnapshots(app, f);
  const defaultName = 'Draft ' + (existing.length + 1) + ' — ' + fmtClock(Date.now());

  const p = app.makePop(null, 'pop-snap-save', 'Save Draft Snapshot');
  if (!p) return false;
  if (app.pop) {
    const w = Math.min(380, (typeof innerWidth !== 'undefined' ? innerWidth : 1024) - 24);
    const l = Math.max(12, Math.round(((typeof innerWidth !== 'undefined' ? innerWidth : 1024) - w) / 2));
    app.pop.rect = { left: l, top: 90, right: l + w, bottom: 110 };
    app.pop.returnCaret = kept;
  }

  const head = mk('div', 'snap-head');
  head.append(
    mk('span', 'snap-title', 'Save Draft Snapshot'),
    mk('span', 'snap-meta', countDocWords(app.src(f)) + ' words · ' + f),
  );
  p.append(head);

  const lbl = mk('label', 'snap-lbl', 'Snapshot name');
  const inp = mk('input', 'snap-in');
  inp.type = 'text';
  inp.value = defaultName;
  inp.setAttribute('aria-label', 'Snapshot name');
  p.append(lbl, inp);

  const foot = mk('div', 'snap-foot');
  const cancelBtn = mk('button', 'snap-btn', 'Cancel');
  cancelBtn.type = 'button';
  cancelBtn.dataset.action = 'cancel';
  const saveBtn = mk('button', 'snap-btn snap-primary', 'Save Snapshot');
  saveBtn.type = 'button';
  saveBtn.dataset.action = 'save';
  foot.append(cancelBtn, saveBtn);
  p.append(foot);

  const doSave = () => {
    const label = inp.value.trim() || defaultName;
    const snap = createSnapshotObject(app, f, label);
    const next = [snap, ...loadSnapshots(app, f)].slice(0, MAX_SNAPSHOTS);
    saveSnapshotsList(app, f, next);
    app.closePop();
    if (app.toast) app.toast('Saved snapshot "' + snap.name + '" (' + snap.words + ' words).');
  };

  cancelBtn.addEventListener('click', () => app.closePop());
  saveBtn.addEventListener('click', doSave);
  inp.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      doSave();
    }
  });

  if (app.positionPop) app.positionPop();
  requestAnimationFrame(() => {
    inp.focus({ preventScroll: true });
    inp.select();
  });
  return true;
}

function excerpt(text, max = 180) {
  const s = (text || '').replace(/\s+/g, ' ').trim();
  return s.length > max ? s.slice(0, max - 1) + '…' : s;
}

export function openCompareSnapshotModal(app, at) {
  if (!app || !app.files || !app.files.size) return false;
  const f = activeFileOf(app, at);
  const curSrc = app.src(f);
  if (typeof curSrc !== 'string') return false;

  const c = (at && at.c) || (app.caretNow && app.caretNow());
  const kept = c && !c.ghost && c.f != null
    ? (c.collapsed ? { f: c.f, p: c.a, bias: 1 } : { f: c.f, selA: c.a, selB: c.b })
    : null;
  const beforeSpot = c && !c.ghost && c.f != null
    ? { f: c.f, p: c.a, selA: c.collapsed ? undefined : c.a, selB: c.collapsed ? undefined : c.b }
    : (app.jumpHistory && app.jumpHistory.last) || null;

  const p = app.makePop(null, 'pop-snap-diff', 'Compare Draft Snapshot');
  if (!p) return false;
  if (app.pop) {
    const w = Math.min(680, (typeof innerWidth !== 'undefined' ? innerWidth : 1024) - 24);
    const l = Math.max(12, Math.round(((typeof innerWidth !== 'undefined' ? innerWidth : 1024) - w) / 2));
    app.pop.rect = { left: l, top: 72, right: l + w, bottom: 92 };
    app.pop.returnCaret = kept;
  }

  const head = mk('div', 'snap-head');
  const titleEl = mk('span', 'snap-title', 'Compare Draft Snapshot');
  const saveNowBtn = mk('button', 'snap-btn', '+ New Snapshot');
  saveNowBtn.type = 'button';
  saveNowBtn.dataset.action = 'new-snapshot';
  head.append(titleEl, saveNowBtn);
  p.append(head);

  const body = mk('div', 'snap-body');
  const listCol = mk('div', 'snap-list-col');
  listCol.setAttribute('role', 'listbox');
  listCol.setAttribute('aria-label', 'Saved draft snapshots');
  const diffCol = mk('div', 'snap-diff-col');
  body.append(listCol, diffCol);
  p.append(body);

  const foot = mk('div', 'snap-foot snap-diff-foot');
  const hint = mk('span', 'snap-hint', '↑/↓ select hunk · Enter jump · Esc close');
  const actions = mk('div', 'snap-actions');
  const delBtn = mk('button', 'snap-btn snap-danger', 'Delete Snapshot');
  delBtn.type = 'button';
  delBtn.dataset.action = 'delete';
  const restoreBtn = mk('button', 'snap-btn snap-primary', 'Restore Snapshot');
  restoreBtn.type = 'button';
  restoreBtn.dataset.action = 'restore';
  actions.append(delBtn, restoreBtn);
  foot.append(hint, actions);
  p.append(foot);

  let snaps = loadSnapshots(app, f);
  let snapIdx = 0;
  let hunks = [];
  let hunkIdx = 0;

  const jumpToHunk = (hunk) => {
    if (!hunk) return;
    if (app.jumpHistory && beforeSpot) {
      app.jumpHistory.record(beforeSpot);
    }
    if (app.pop) app.pop.returnCaret = null;
    app.closePop();

    const liveSrc = app.src(f) || '';
    const pos = Math.max(0, Math.min(hunk.s, liveSrc.length));
    app.root.focus({ preventScroll: true });
    app.restoreCaret({ f, p: pos, bias: 1 }, true);
    if (app.goTo) app.goTo(f, pos);
    if (app.scrollToCaret) app.scrollToCaret();
    if (document.body.classList.contains('src-on') && app.reveal) {
      app.reveal(f, pos, false);
    }
    if (app.toast) app.toast('Jumped to ' + hunk.kind + ' paragraph.');
  };

  const renderDiff = () => {
    diffCol.innerHTML = '';
    const snap = snaps[snapIdx];
    delBtn.disabled = !snap;
    restoreBtn.disabled = !snap;

    if (!snap) {
      const empty = mk('div', 'snap-empty', 'No saved snapshots for ' + f + ' yet. Save a snapshot first to compare changes.');
      diffCol.append(empty);
      hunks = [];
      return;
    }

    const liveSrc = app.src(f) || '';
    const curWords = countDocWords(liveSrc);
    const delta = curWords - snap.words;
    const deltaLabel = (delta > 0 ? '+' : '') + delta + ' word' + (Math.abs(delta) === 1 ? '' : 's');

    hunks = diffParagraphs(snap.source, liveSrc);
    if (hunkIdx >= hunks.length) hunkIdx = Math.max(0, hunks.length - 1);

    const addedN = hunks.filter((x) => x.kind === 'added').length;
    const removedN = hunks.filter((x) => x.kind === 'removed').length;
    const modN = hunks.filter((x) => x.kind === 'modified').length;

    const bar = mk('div', 'snap-diff-bar');
    const deltaEl = mk('span', 'snap-delta ' + (delta > 0 ? 'pos' : delta < 0 ? 'neg' : 'zero'), deltaLabel);
    deltaEl.dataset.delta = String(delta);
    const countsEl = mk(
      'span',
      'snap-counts',
      hunks.length
        ? (addedN + ' added · ' + removedN + ' removed · ' + modN + ' modified')
        : 'No paragraph differences'
    );
    bar.append(deltaEl, countsEl);
    diffCol.append(bar);

    const hunksWrap = mk('div', 'snap-hunks');
    hunksWrap.setAttribute('role', 'list');
    if (!hunks.length) {
      hunksWrap.append(mk('div', 'snap-empty', 'Current draft matches "' + snap.name + '" exactly.'));
    } else {
      hunks.forEach((h, idx) => {
        const card = mk('div', 'snap-hunk snap-hunk-' + h.kind + (idx === hunkIdx ? ' on' : ''));
        card.setAttribute('role', 'listitem');
        card.dataset.kind = h.kind;
        card.dataset.idx = String(idx);

        const top = mk('div', 'snap-hunk-top');
        const badgeLabel = h.kind === 'added' ? 'Added' : h.kind === 'removed' ? 'Removed' : 'Modified';
        const badge = mk('span', 'snap-badge snap-badge-' + h.kind, badgeLabel);
        const jumpBtn = mk('button', 'snap-jump-btn', 'Jump');
        jumpBtn.type = 'button';
        jumpBtn.dataset.action = 'jump';
        jumpBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          jumpToHunk(h);
        });
        top.append(badge, jumpBtn);
        card.append(top);

        if (h.oldText) {
          card.append(mk('div', 'snap-hunk-old', '− ' + excerpt(h.oldText)));
        }
        if (h.newText) {
          card.append(mk('div', 'snap-hunk-new', '+ ' + excerpt(h.newText)));
        }
        card.addEventListener('click', () => {
          hunkIdx = idx;
          hunksWrap.querySelectorAll('.snap-hunk').forEach((el, k) => el.classList.toggle('on', k === hunkIdx));
        });
        hunksWrap.append(card);
      });
    }
    diffCol.append(hunksWrap);
  };

  const renderList = () => {
    listCol.innerHTML = '';
    if (!snaps.length) {
      listCol.append(mk('div', 'snap-list-empty', 'No snapshots'));
      renderDiff();
      return;
    }
    if (snapIdx >= snaps.length) snapIdx = snaps.length - 1;
    snaps.forEach((s, idx) => {
      const btn = mk('button', 'snap-item' + (idx === snapIdx ? ' on' : ''));
      btn.type = 'button';
      btn.setAttribute('role', 'option');
      btn.setAttribute('aria-selected', idx === snapIdx ? 'true' : 'false');
      btn.dataset.id = s.id;
      btn.append(
        mk('div', 'snap-item-name', s.name),
        mk('div', 'snap-item-meta', fmtStamp(s.timestamp) + ' · ' + s.words + ' words'),
      );
      btn.addEventListener('click', () => {
        snapIdx = idx;
        hunkIdx = 0;
        renderList();
      });
      listCol.append(btn);
    });
    renderDiff();
  };

  saveNowBtn.addEventListener('click', () => {
    app.closePop();
    openSaveSnapshotPrompt(app, at);
  });

  delBtn.addEventListener('click', () => {
    const snap = snaps[snapIdx];
    if (!snap) return;
    snaps = snaps.filter((x) => x.id !== snap.id);
    saveSnapshotsList(app, f, snaps);
    snapIdx = Math.max(0, Math.min(snapIdx, snaps.length - 1));
    hunkIdx = 0;
    renderList();
    if (app.toast) app.toast('Deleted snapshot "' + snap.name + '".');
  });

  restoreBtn.addEventListener('click', () => {
    const snap = snaps[snapIdx];
    if (!snap) return;
    const liveSrc = app.src(f) || '';
    if (app.pop) app.pop.returnCaret = null;
    app.closePop();

    app.closeGroup();
    app.commit([{ f, s: 0, e: liveSrc.length, t: snap.source }], { f, p: 0, bias: 1 }, 'snapshot');
    app.closeGroup();
    app.root.focus({ preventScroll: true });
    if (app.toast) app.toast('Restored snapshot "' + snap.name + '" (Undo to revert).');
  });

  p.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown' && hunks.length) {
      e.preventDefault();
      hunkIdx = (hunkIdx + 1) % hunks.length;
      const cards = diffCol.querySelectorAll('.snap-hunk');
      cards.forEach((el, k) => el.classList.toggle('on', k === hunkIdx));
      if (cards[hunkIdx]) cards[hunkIdx].scrollIntoView({ block: 'nearest' });
    } else if (e.key === 'ArrowUp' && hunks.length) {
      e.preventDefault();
      hunkIdx = (hunkIdx - 1 + hunks.length) % hunks.length;
      const cards = diffCol.querySelectorAll('.snap-hunk');
      cards.forEach((el, k) => el.classList.toggle('on', k === hunkIdx));
      if (cards[hunkIdx]) cards[hunkIdx].scrollIntoView({ block: 'nearest' });
    } else if (e.key === 'Enter' && hunks.length && !e.target.closest('button')) {
      e.preventDefault();
      jumpToHunk(hunks[hunkIdx]);
    }
  });

  renderList();
  if (app.positionPop) app.positionPop();
  return true;
}
