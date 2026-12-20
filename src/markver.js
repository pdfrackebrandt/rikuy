// Whether opening a version would let an Allow cover text it was not given for.
// A version stores the shell-escape mark's id from when it was saved (markId).
// An older version has no markId. Either way, a different id than the key's mark
// now means the Allow must not carry over: the caller restricts again with a new id.
// No mark on the key means the document is the person's own, and nothing is added.

export function versionMarkClash(version, current) {
  if (!current) return false;
  if (!version || !Object.prototype.hasOwnProperty.call(version, 'markId')) return true;
  return (version.markId || null) !== (current.id || null);
}

const PIC_EXT = /\.(png|jpe?g|gif|webp|pdf)$/i;
const INCLUDEGRAPHICS = /\\includegraphics\*?(?:\s*\[[^\]]*\])*\s*\{[^{}]*\}/g;

// Whether a file in a git pull or branch switch counts as code for shell-escape trust.
// Non-picture files always count as code. A picture counts as code too when any text file
// in the project names it (full path or basename) outside \includegraphics (for example
// \input{logo.png} or Lua's dofile("logo.png")), so a pull that swaps it revokes an Allow.
export function pullFileIsCode(name, texts) {
  if (!PIC_EXT.test(name)) return true;
  if (!texts) return false;
  const base = name.split('/').pop();
  const names = base && base !== name ? [name, base] : [name];
  const iter = texts instanceof Map ? texts.values() : Object.values(texts);
  for (const src of iter) {
    if (typeof src !== 'string') continue;
    if (!names.some((k) => src.includes(k))) continue;
    const stripped = src.replace(INCLUDEGRAPHICS, '');
    if (names.some((k) => stripped.includes(k))) return true;
  }
  return false;
}
