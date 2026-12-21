// Power-user UI/UX wave 42: Lists & Enumeration Ergonomics (Tell Me only).
//   - Cycle List Environment Type (itemize -> enumerate -> description -> itemize)
//   - Sort List Items Alphabetically (top-level \item entries of the enclosing list)
//   - Toggle Compact List Spacing ([noitemsep, topsep=0pt], adding enumitem when enabling)
// (src/ui/listergo.js already exists from wave 27, so this wave's list module is listergo42.js.)

import { maskIgnoredExtended } from './mathclean.js';
import { addPackagesEdit } from './econpower.js';
import { findEnclosingList, sortListItemsEdit } from './listergo.js';

export const LIST_CYCLE = ['itemize', 'enumerate', 'description'];

function groupEnd(masked, open, oc, cc) {
  let depth = 0;
  for (let i = open; i < masked.length; i++) {
    const c = masked[i];
    if (c === '\\') { i++; continue; }
    if (c === oc) depth++;
    else if (c === cc) { depth--; if (depth === 0) return i + 1; }
  }
  return -1;
}

// ---- Cycle List Environment Type ---------------------------------------------------------------

export function cycleListEnvironmentEdit(src, caret) {
  const list = findEnclosingList(src, caret);
  if (!list) return { error: 'Place the caret inside an itemize, enumerate or description list to cycle its type.' };
  const idx = LIST_CYCLE.indexOf(list.env);
  const next = LIST_CYCLE[(idx + 1) % LIST_CYCLE.length];
  const masked = maskIgnoredExtended(src);
  // the environment name inside \begin{...} / \end{...}
  const nameSpan = (from, to) => {
    const seg = masked.slice(from, to);
    const o = seg.indexOf('{');
    const c = seg.lastIndexOf('}');
    return { s: from + o + 1, e: from + c };
  };
  const b = nameSpan(list.openS, list.openE);
  const e = nameSpan(list.closeS, list.closeE);
  return {
    edits: [{ s: b.s, e: b.e, t: next }, { s: e.s, e: e.e, t: next }],
    from: list.env,
    to: next,
  };
}

// ---- Sort List Items Alphabetically ------------------------------------------------------------

export function sortListItemsAlphabeticallyEdit(src, caret) {
  const res = sortListItemsEdit(src, caret);
  if (res.error === 'no-list') return { error: 'Place the caret inside an itemize, enumerate or description list to sort its items.' };
  if (res.error === 'too-few') return { error: 'The enclosing list has fewer than 2 items; nothing to sort.' };
  if (res.error === 'already-sorted') return { error: 'The list items are already in alphabetical order.', noop: true };
  return { edits: [res.edit], env: res.env, count: res.count };
}

// ---- Toggle Compact List Spacing ---------------------------------------------------------------

function splitTopLevel(s) {
  const out = [];
  let depth = 0, cur = '';
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (c === '\\') { cur += c + (s[i + 1] || ''); i++; continue; }
    if (c === '{' || c === '[') depth++;
    else if (c === '}' || c === ']') depth = Math.max(0, depth - 1);
    if (c === ',' && depth === 0) { out.push(cur); cur = ''; continue; }
    cur += c;
  }
  if (cur.trim()) out.push(cur);
  return out.map((x) => x.trim()).filter((x) => x.length);
}

const isNoitemsep = (o) => /^noitemsep$/i.test(o.replace(/\s+/g, ''));
const isTopsep0 = (o) => /^topsep\s*=\s*0(?:\.0+)?\s*(?:pt|em|ex|bp|mm|cm|in|sp)?$/i.test(o.trim());

export function toggleCompactListSpacingEdit(src, caret) {
  const list = findEnclosingList(src, caret);
  if (!list) return { error: 'Place the caret inside an itemize, enumerate or description list to toggle compact spacing.' };
  const masked = maskIgnoredExtended(src);
  let i = list.openE;
  while (i < masked.length && (masked[i] === ' ' || masked[i] === '\t')) i++;
  let optS = -1, optE = -1, opts = [];
  if (masked[i] === '[') {
    const end = groupEnd(masked, i, '[', ']');
    if (end > 0) { optS = i; optE = end; opts = splitTopLevel(src.slice(i + 1, end - 1)); }
  }
  const compact = opts.some(isNoitemsep) && opts.some(isTopsep0);
  const edits = [];
  const added = [];
  if (compact) {
    const rest = opts.filter((o) => !isNoitemsep(o) && !isTopsep0(o));
    if (rest.length) edits.push({ s: optS, e: optE, t: '[' + rest.join(', ') + ']' });
    else {
      // drop the brackets, and spaces before them
      let s = optS;
      while (s > list.openE && (src[s - 1] === ' ' || src[s - 1] === '\t')) s--;
      edits.push({ s, e: optE, t: '' });
    }
    return { edits, on: false, env: list.env, added };
  }
  const merged = opts.filter((o) => !isNoitemsep(o) && !/^topsep\s*=/i.test(o));
  merged.push('noitemsep', 'topsep=0pt');
  const t = '[' + merged.join(', ') + ']';
  if (optS >= 0) edits.push({ s: optS, e: optE, t });
  else edits.push({ s: list.openE, e: list.openE, t });
  const pk = addPackagesEdit(src, ['enumitem']);
  if (pk) { edits.push({ s: pk.s, e: pk.e, t: pk.t }); added.push(...(pk.missing || [])); }
  return { edits, on: true, env: list.env, added };
}
