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
