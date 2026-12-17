//! The source scanner (RUST-PLAN B1, B2): a text's comments made spaces, and where its preamble
//! ends. The same answers as src/scan.js `blank` and `preambleEnd`. The JavaScript stays the
//! fallback and the reference.
//!
//! B1 took the whole text in and gave the whole answer back on every call. B2 keeps texts in the
//! module, in slots, each with its comments already made spaces. An edit is sent as a splice
//! (start, units removed, units inserted) and only the lines it touches are scanned again: a
//! comment ends at its line's end, and the unit after a newline is never escaped (a backslash
//! takes the newline itself), so every line is scanned alone. The answer that comes back is the
//! changed stretch, which the JavaScript splices into the answer it already holds.
//!
//! No allocator: regions taken with memory.grow, and a short free list so a region a buffer grew
//! out of is used again.

#![no_std]

use core::arch::wasm32;

#[panic_handler]
fn panic(_: &core::panic::PanicInfo) -> ! {
    wasm32::unreachable()
}

#[derive(Clone, Copy)]
struct Buf {
    ptr: *mut u16,
    cap: usize,
    len: usize,
}

const EMPTY: Buf = Buf { ptr: core::ptr::null_mut(), cap: 0, len: 0 };

static mut IN: Buf = EMPTY;
static mut OUT: Buf = EMPTY;

/// Texts kept in the module: the text and its comments made spaces, the same length.
const SLOTS: usize = 8;
#[derive(Clone, Copy)]
struct Slot {
    text: Buf,
    blank: Buf,
    live: bool,
}
static mut SL: [Slot; SLOTS] = [Slot { text: EMPTY, blank: EMPTY, live: false }; SLOTS];
/// The end of the stretch the last splice scanned again.
static mut REGION_END: usize = 0;

/// Regions given back, (address, code units), used again first.
const FREE: usize = 32;
static mut FREE_LIST: [(usize, usize); FREE] = [(0, 0); FREE];

unsafe fn give_back(b: Buf) {
    if b.ptr.is_null() || b.cap == 0 {
        return;
    }
    let mut k = 0;
    while k < FREE {
        if FREE_LIST[k].1 == 0 {
            FREE_LIST[k] = (b.ptr as usize, b.cap);
            return;
        }
        k += 1;
    }
    // (the list is full: the smallest entry is dropped if this one is larger)
    let mut s = 0;
    k = 1;
    while k < FREE {
        if FREE_LIST[k].1 < FREE_LIST[s].1 {
            s = k;
        }
        k += 1;
    }
    if FREE_LIST[s].1 < b.cap {
        FREE_LIST[s] = (b.ptr as usize, b.cap);
    }
}

/// A region of at least n code units, or null when the module cannot grow.
unsafe fn take(n: usize) -> (*mut u16, usize) {
    let mut best = FREE;
    let mut k = 0;
    while k < FREE {
        let c = FREE_LIST[k].1;
        if c >= n && c != 0 && (best == FREE || c < FREE_LIST[best].1) {
            best = k;
        }
        k += 1;
    }
    if best < FREE {
        let (p, c) = FREE_LIST[best];
        FREE_LIST[best] = (0, 0);
        return (p as *mut u16, c);
    }
    let bytes = n.saturating_mul(2).saturating_add(8);
    let pages = bytes.div_ceil(65536).max(1);
    let prev = wasm32::memory_grow(0, pages);
    if prev == usize::MAX {
        return (core::ptr::null_mut(), 0);
    }
    ((prev * 65536) as *mut u16, (pages * 65536) / 2)
}

/// Room for n code units in b; with keep, what b holds is moved along. False when the module
/// cannot grow (b is then as it was).
unsafe fn ensure(b: *mut Buf, n: usize, keep: bool) -> bool {
    if n <= (*b).cap && !(*b).ptr.is_null() {
        return true;
    }
    // (a text that grows is given half again, so typing does not grow it every key)
    let want = if keep { n.max((*b).cap.saturating_add((*b).cap / 2)) } else { n };
    let (p, c) = take(want.max(1));
    if p.is_null() {
        return false;
    }
    if keep && (*b).len > 0 && !(*b).ptr.is_null() {
        core::ptr::copy_nonoverlapping((*b).ptr, p, (*b).len);
    }
    give_back(*b);
    (*b).ptr = p;
    (*b).cap = c;
    true
}

unsafe fn slice<'a>(b: &Buf) -> &'a [u16] {
    if b.ptr.is_null() || b.len == 0 {
        return &[];
    }
    core::slice::from_raw_parts(b.ptr, b.len)
}

fn find_from(s: &[u16], ch: u16, from: usize) -> isize {
    let mut i = from;
    while i < s.len() {
        if s[i] == ch {
            return i as isize;
        }
        i += 1;
    }
    -1
}

/// JavaScript `\s` without the `u` flag: WhiteSpace, line terminators, and the Zs spaces
/// the specification lists. A rare space this misses makes the oracle fail, which is the point.
fn js_space(c: u16) -> bool {
    matches!(c,
        0x09 | 0x0A | 0x0B | 0x0C | 0x0D | 0x20 | 0xA0 | 0x1680 | 0x2028 | 0x2029 | 0x202F | 0x205F | 0x3000 | 0xFEFF
    ) || (0x2000..=0x200A).contains(&c)
}

fn put(out: &mut [u16], w: &mut usize, c: u16) {
    if *w < out.len() {
        out[*w] = c;
    }
    *w += 1;
}

/// `blank` in src/scan.js. `cap` is the caller's `n`. A comment past `cap` is spaces to its
/// newline, so the answer can be longer than `cap`. A backslash keeps the next code unit. With
/// an empty `out` it only counts.
fn blank_into(src: &[u16], cap: usize, out: &mut [u16]) -> usize {
    let n = cap.min(src.len());
    let mut nb = find_from(src, b'\\' as u16, 0);
    let mut np = find_from(src, b'%' as u16, 0);
    let mut i = 0usize;
    let mut from = 0usize;
    let mut w = 0usize;
    while i < n {
        if nb >= 0 && (nb as usize) < i {
            nb = find_from(src, b'\\' as u16, i);
        }
        if np >= 0 && (np as usize) < i {
            np = find_from(src, b'%' as u16, i);
        }
        let k = if nb < 0 { np } else if np < 0 { nb } else { nb.min(np) };
        if k < 0 || (k as usize) >= n {
            break;
        }
        if k == nb {
            i = (k as usize).saturating_add(2);
            continue;
        }
        let ku = k as usize;
        let j = find_from(src, b'\n' as u16, ku);
        let e = if j < 0 { n } else { j as usize };
        while from < ku {
            let c = src.get(from).copied().unwrap_or(0);
            put(out, &mut w, c);
            from += 1;
        }
        let mut s = ku;
        while s < e {
            put(out, &mut w, b' ' as u16);
            s += 1;
        }
        from = e;
        i = e;
    }
    if i < n {
        i = n;
    }
    // slice() stops at the string: a backslash at the last unit sets i one past it
    let end = i.min(src.len());
    while from < end {
        let c = src.get(from).copied().unwrap_or(0);
        put(out, &mut w, c);
        from += 1;
    }
    w
}

/// Room for `n` code units of input. The caller writes them, then calls `scan_blank`, or
/// `slot_splice` with them as the inserted text.
#[no_mangle]
pub unsafe extern "C" fn scan_in(n: u32) -> *mut u16 {
    if !ensure(&raw mut IN, n as usize, false) {
        IN.len = 0;
        return core::ptr::null_mut();
    }
    IN.len = n as usize;
    IN.ptr
}

/// Blank the first `cap` code units of the input into the output buffer. Returns its length,
/// or `u32::MAX` when the module could not grow. (B1's call: the whole text each time.)
#[no_mangle]
pub unsafe extern "C" fn scan_blank(cap: u32) -> u32 {
    let src = slice(&*core::ptr::addr_of!(IN));
    let n = (cap as usize).min(src.len());
    // count, then write: a comment past `cap` can make the answer longer than `cap`
    let need = blank_into(src, n, &mut []);
    if !ensure(&raw mut OUT, need.max(1), false) {
        return u32::MAX;
    }
    let out = core::slice::from_raw_parts_mut(OUT.ptr, OUT.cap);
    let got = blank_into(src, n, out);
    OUT.len = got;
    got as u32
}

#[no_mangle]
pub unsafe extern "C" fn scan_out() -> *const u16 {
    OUT.ptr
}

/// Where the preamble ends: the first `\begin{document}` outside a comment, in the first
/// 200,000 code units, or -1. Whitespace between `\begin` and `{` is JavaScript's `\s`.
#[no_mangle]
pub unsafe extern "C" fn scan_preamble_end() -> i32 {
    let src_all = slice(&*core::ptr::addr_of!(IN));
    let n = src_all.len().min(200_000);
    let need = blank_into(src_all, n, &mut []);
    if !ensure(&raw mut OUT, need.max(1), false) {
        return -2;
    }
    let out = core::slice::from_raw_parts_mut(OUT.ptr, OUT.cap);
    let got = blank_into(src_all, n, out);
    OUT.len = got;
    let s = core::slice::from_raw_parts(OUT.ptr, got);
    find_begin_document(s)
}

fn find_begin_document(s: &[u16]) -> i32 {
    let begin: [u16; 6] = [b'\\' as u16, b'b' as u16, b'e' as u16, b'g' as u16, b'i' as u16, b'n' as u16];
    let doc: [u16; 10] = [b'{' as u16, b'd' as u16, b'o' as u16, b'c' as u16, b'u' as u16, b'm' as u16, b'e' as u16, b'n' as u16, b't' as u16, b'}' as u16];
    let mut i = 0;
    while i + begin.len() + doc.len() <= s.len() {
        if s[i..].starts_with(&begin) {
            let mut j = i + begin.len();
            while j < s.len() && js_space(s[j]) {
                j += 1;
            }
            if j + doc.len() <= s.len() && s[j..j + doc.len()] == doc {
                return i as i32;
            }
        }
        i += 1;
    }
    -1
}

// ---- B2: texts kept in the module ----

unsafe fn slot_mut(id: u32) -> Option<&'static mut Slot> {
    let k = id as usize;
    if k >= SLOTS {
        return None;
    }
    Some(&mut *core::ptr::addr_of_mut!(SL[k]))
}

/// Room for a text of n code units in slot `id`, which the caller then writes and passes to
/// `slot_set`. Null when the slot is no slot or the module cannot grow.
#[no_mangle]
pub unsafe extern "C" fn slot_text(id: u32, n: u32) -> *mut u16 {
    let Some(s) = slot_mut(id) else { return core::ptr::null_mut() };
    s.live = false;
    let n = n as usize;
    if !ensure(&raw mut s.text, n, false) || !ensure(&raw mut s.blank, n, false) {
        return core::ptr::null_mut();
    }
    s.text.len = n;
    s.blank.len = n;
    s.text.ptr
}

/// The text slot `id` was given is whole: its comments made spaces. 0, or u32::MAX.
#[no_mangle]
pub unsafe extern "C" fn slot_set(id: u32) -> u32 {
    let Some(s) = slot_mut(id) else { return u32::MAX };
    if s.text.ptr.is_null() || s.blank.ptr.is_null() || s.blank.len != s.text.len {
        return u32::MAX;
    }
    let src = slice(&s.text);
    let out = core::slice::from_raw_parts_mut(s.blank.ptr, s.blank.len);
    // (all of a text: the answer is exactly as long)
    let got = blank_into(src, src.len(), out);
    if got != src.len() {
        return u32::MAX;
    }
    s.live = true;
    0
}

#[no_mangle]
pub unsafe extern "C" fn slot_blank(id: u32) -> *const u16 {
    match slot_mut(id) {
        Some(s) if s.live => s.blank.ptr,
        _ => core::ptr::null(),
    }
}

#[no_mangle]
pub unsafe extern "C" fn slot_len(id: u32) -> i32 {
    match slot_mut(id) {
        Some(s) if s.live => s.text.len as i32,
        _ => -1,
    }
}

#[no_mangle]
pub unsafe extern "C" fn slot_drop(id: u32) {
    if let Some(s) = slot_mut(id) {
        s.live = false;
    }
}

/// An edit of slot `id`: `del` units from `start` taken out and the `ins` units of the
/// input put there. Returns where the stretch scanned again starts (its end: `slot_region_end`),
/// in the new text; -1 when the edit is no edit of this text (the slot is then dropped).
#[no_mangle]
pub unsafe extern "C" fn slot_splice(id: u32, start: u32, del: u32, ins: u32) -> i32 {
    let Some(s) = slot_mut(id) else { return -1 };
    if !s.live {
        return -1;
    }
    let len = s.text.len;
    let (start, del, ins) = (start as usize, del as usize, ins as usize);
    if start > len || del > len - start || ins > IN.len || (ins > 0 && IN.ptr.is_null()) {
        s.live = false;
        return -1;
    }
    let now = len - del + ins;
    if now > i32::MAX as usize || !ensure(&raw mut s.text, now, true) || !ensure(&raw mut s.blank, now, true) {
        s.live = false;
        return -1;
    }
    let tail = len - start - del;
    if ins != del && tail > 0 {
        core::ptr::copy(s.text.ptr.add(start + del), s.text.ptr.add(start + ins), tail);
        core::ptr::copy(s.blank.ptr.add(start + del), s.blank.ptr.add(start + ins), tail);
    }
    if ins > 0 {
        core::ptr::copy_nonoverlapping(IN.ptr, s.text.ptr.add(start), ins);
    }
    s.text.len = now;
    s.blank.len = now;
    let t = slice(&s.text);
    // the lines the edit touches, in the new text: from the line start before it to the newline
    // after what it put in
    let mut a = start;
    while a > 0 && t[a - 1] != b'\n' as u16 {
        a -= 1;
    }
    let mut b = start + ins;
    while b < now && t[b] != b'\n' as u16 {
        b += 1;
    }
    let out = core::slice::from_raw_parts_mut(s.blank.ptr.add(a), b - a);
    let got = blank_into(&t[a..b], b - a, out);
    if got != b - a {
        s.live = false;
        return -1;
    }
    REGION_END = b;
    a as i32
}

#[no_mangle]
pub unsafe extern "C" fn slot_region_end() -> u32 {
    REGION_END as u32
}

/// How long `blank` of the slot's text cut at `n` is: the answer is the slot's own, up to there
/// (the line the cut falls in is scanned alone). -1 when the slot holds nothing.
#[no_mangle]
pub unsafe extern "C" fn slot_cut(id: u32, n: u32) -> i32 {
    let Some(s) = slot_mut(id) else { return -1 };
    if !s.live {
        return -1;
    }
    let t = slice(&s.text);
    let n = (n as usize).min(t.len());
    let mut ls = n;
    while ls > 0 && t[ls - 1] != b'\n' as u16 {
        ls -= 1;
    }
    // (the rest of the line is enough: a comment ends at the newline, a backslash takes one unit)
    let mut le = n;
    while le < t.len() && t[le] != b'\n' as u16 {
        le += 1;
    }
    if le < t.len() {
        le += 1;
    }
    let w = blank_into(&t[ls..le], n - ls, &mut []);
    (ls + w) as i32
}

/// Where the preamble of the slot's text ends, as `scan_preamble_end`, read from the kept answer.
#[no_mangle]
pub unsafe extern "C" fn slot_end(id: u32) -> i32 {
    let Some(s) = slot_mut(id) else { return -2 };
    if !s.live {
        return -2;
    }
    let b = slice(&s.blank);
    find_begin_document(&b[..b.len().min(200_000)])
}
