//! Line-breaking & paragraph height engine in Rust (RUST-PLAN B11).
//!
//! #![no_std], zero external crates, byte-for-byte reproducible under rustc 1.83.0.
//! Accepts a persistent font advance table (ASCII 0x20..=0x7E, Latin-1 0xA0..=0xFF,
//! optional sorted Unicode extra pairs, fallback/CJK/tab/stretch/shrink scalars) and
//! a flat batch of UTF-16 paragraphs. Implements both:
//! - Mode 0: Fast greedy line-breaking (CSS overflow-wrap: break-word / anywhere,
//!   normal whitespace collapsing and white-space: pre-wrap).
//! - Mode 1: Knuth-Plass optimal line-breaking (TeX box-glue-penalty model).
//!
//! All width arithmetic uses IEEE-754 f64 to match JavaScript Number bit-for-bit.

#![no_std]

extern crate alloc;

use alloc::vec::Vec;
use core::alloc::{GlobalAlloc, Layout};
use core::arch::wasm32;

#[panic_handler]
fn panic(_: &core::panic::PanicInfo) -> ! {
    wasm32::unreachable()
}

// ---- Bump allocator (reclaimed on every prep_batch) ----

static mut BASE: usize = 0;
static mut TOP: usize = 0;
static mut END: usize = 0;

struct Bump;

unsafe impl GlobalAlloc for Bump {
    unsafe fn alloc(&self, l: Layout) -> *mut u8 {
        if BASE == 0 {
            BASE = wasm32::memory_size(0) * 65536;
            TOP = BASE;
            END = BASE;
        }
        let a = (TOP + l.align() - 1) & !(l.align() - 1);
        let Some(e) = a.checked_add(l.size()) else {
            return core::ptr::null_mut();
        };
        if e > END {
            let pages = (e - END).div_ceil(65536).max(16);
            if wasm32::memory_grow(0, pages) == usize::MAX {
                return core::ptr::null_mut();
            }
            END += pages * 65536;
        }
        TOP = e;
        a as *mut u8
    }
    unsafe fn dealloc(&self, p: *mut u8, l: Layout) {
        if p as usize + l.size() == TOP {
            TOP = p as usize;
        }
    }
    unsafe fn realloc(&self, p: *mut u8, l: Layout, size: usize) -> *mut u8 {
        if p as usize + l.size() == TOP {
            let Some(e) = (p as usize).checked_add(size) else {
                return core::ptr::null_mut();
            };
            if e > END {
                let pages = (e - END).div_ceil(65536).max(16);
                if wasm32::memory_grow(0, pages) == usize::MAX {
                    return core::ptr::null_mut();
                }
                END += pages * 65536;
            }
            TOP = e;
            return p;
        }
        let q = self.alloc(Layout::from_size_align_unchecked(size, l.align()));
        if !q.is_null() {
            core::ptr::copy_nonoverlapping(p, q, l.size().min(size));
        }
        q
    }
}

#[global_allocator]
static A: Bump = Bump;

// ---- Persistent font advance table ----
// 0..95   : ASCII 0x20..=0x7E
// 95..191 : Latin-1 0xA0..=0xFF
// 191     : fallback_w
// 192     : cjk_w
// 193     : tab_spaces (default 4.0)
// 194     : space_stretch (default 0.5, as fraction of space_w)
// 195     : space_shrink (default 1/3, as fraction of space_w)

const ADV_LEN: usize = 196;
const EXTRA_MAX: usize = 512;

static mut ADV: [f64; ADV_LEN] = [0.0; ADV_LEN];
static mut EXTRA_CP: [u32; EXTRA_MAX] = [0; EXTRA_MAX];
static mut EXTRA_W: [f64; EXTRA_MAX] = [0.0; EXTRA_MAX];
static mut EXTRA_LEN: usize = 0;

// ---- Per-batch buffers ----

static mut TEXT_PTR: usize = 0;
static mut SPANS_PTR: usize = 0;
static mut GEOM_PTR: usize = 0;

static mut OUT_COUNTS_PTR: usize = 0;
static mut OUT_HEIGHTS_PTR: usize = 0;
static mut OUT_BREAKS_PTR: usize = 0;

const FLAG_KP: u32 = 1;
const FLAG_PRE_WRAP: u32 = 2;
const FLAG_WANT_BREAKS: u32 = 4;
const FLAG_BREAK_ANYWHERE: u32 = 8;

#[no_mangle]
pub extern "C" fn adv_ptr() -> *mut f64 {
    core::ptr::addr_of_mut!(ADV) as *mut f64
}

#[no_mangle]
pub extern "C" fn extra_cp_ptr() -> *mut u32 {
    core::ptr::addr_of_mut!(EXTRA_CP) as *mut u32
}

#[no_mangle]
pub extern "C" fn extra_w_ptr() -> *mut f64 {
    core::ptr::addr_of_mut!(EXTRA_W) as *mut f64
}

#[no_mangle]
pub extern "C" fn set_extra_len(n: u32) {
    unsafe {
        EXTRA_LEN = (n as usize).min(EXTRA_MAX);
    }
}

#[no_mangle]
pub extern "C" fn prep_batch(total_u16: u32, para_count: u32) -> u32 {
    unsafe {
        if BASE != 0 {
            TOP = BASE;
        }
        let tu = total_u16 as usize;
        let pc = para_count as usize;
        let text_bytes = tu.checked_mul(2).unwrap_or(0).max(2);
        let spans_bytes = pc.checked_mul(12).unwrap_or(0).max(4);
        let geom_bytes = pc.checked_mul(40).unwrap_or(0).max(8);

        let tp = A.alloc(Layout::from_size_align_unchecked(text_bytes, 2));
        if tp.is_null() {
            return 0;
        }
        let sp = A.alloc(Layout::from_size_align_unchecked(spans_bytes, 4));
        if sp.is_null() {
            return 0;
        }
        let gp = A.alloc(Layout::from_size_align_unchecked(geom_bytes, 8));
        if gp.is_null() {
            return 0;
        }
        TEXT_PTR = tp as usize;
        SPANS_PTR = sp as usize;
        GEOM_PTR = gp as usize;
        OUT_COUNTS_PTR = 0;
        OUT_HEIGHTS_PTR = 0;
        OUT_BREAKS_PTR = 0;
        1
    }
}

#[no_mangle]
pub extern "C" fn text_ptr() -> *mut u16 {
    unsafe { TEXT_PTR as *mut u16 }
}

#[no_mangle]
pub extern "C" fn spans_ptr() -> *mut u32 {
    unsafe { SPANS_PTR as *mut u32 }
}

#[no_mangle]
pub extern "C" fn geom_ptr() -> *mut f64 {
    unsafe { GEOM_PTR as *mut f64 }
}

#[no_mangle]
pub extern "C" fn out_counts() -> *const u32 {
    unsafe { OUT_COUNTS_PTR as *const u32 }
}

#[no_mangle]
pub extern "C" fn out_heights() -> *const f64 {
    unsafe { OUT_HEIGHTS_PTR as *const f64 }
}

#[no_mangle]
pub extern "C" fn out_breaks() -> *const u32 {
    unsafe { OUT_BREAKS_PTR as *const u32 }
}

// ---- Character classification & width lookup ----

#[inline]
fn is_combining(cp: u32) -> bool {
    (0x0300..=0x036F).contains(&cp)
        || (0x1AB0..=0x1AFF).contains(&cp)
        || (0x1DC0..=0x1DFF).contains(&cp)
        || (0x20D0..=0x20FF).contains(&cp)
        || (0xFE20..=0xFE2F).contains(&cp)
}

#[inline]
fn is_zero_width(cp: u32) -> bool {
    is_combining(cp)
        || cp == 0x200B
        || cp == 0x200C
        || cp == 0x200D
        || cp == 0xFEFF
        || cp == 0x00AD
}

#[inline]
fn is_cjk(cp: u32) -> bool {
    (0x3040..=0x30FF).contains(&cp)
        || (0x3400..=0x4DBF).contains(&cp)
        || (0x4E00..=0x9FFF).contains(&cp)
        || (0xAC00..=0xD7AF).contains(&cp)
        || (0xF900..=0xFAFF).contains(&cp)
        || (0xFF00..=0xFFEF).contains(&cp)
        || (0x20000..=0x2FA1F).contains(&cp)
}

#[inline]
fn is_collapsible_ws(u: u16) -> bool {
    u == 0x20 || u == 0x09 || u == 0x0A || u == 0x0D || u == 0x0C
}

#[inline]
fn is_break_after_punct(cp: u32) -> bool {
    cp == 0x2D || cp == 0x2013 || cp == 0x2014
}

#[inline]
fn char_width(cp: u32) -> f64 {
    if is_zero_width(cp) {
        return 0.0;
    }
    unsafe {
        if (0x20..=0x7E).contains(&cp) {
            return ADV[(cp - 0x20) as usize];
        }
        if (0xA0..=0xFF).contains(&cp) {
            return ADV[95 + (cp - 0xA0) as usize];
        }
        let n = EXTRA_LEN;
        if n > 0 {
            let mut lo = 0usize;
            let mut hi = n;
            while lo < hi {
                let mid = (lo + hi) >> 1;
                let k = EXTRA_CP[mid];
                if k < cp {
                    lo = mid + 1;
                } else {
                    hi = mid;
                }
            }
            if lo < n && EXTRA_CP[lo] == cp {
                return EXTRA_W[lo];
            }
        }
        if is_cjk(cp) {
            ADV[192]
        } else {
            ADV[191]
        }
    }
}

#[inline]
fn space_w() -> f64 {
    unsafe { ADV[0] }
}

#[inline]
fn hyphen_w() -> f64 {
    unsafe { ADV[0x2D - 0x20] }
}

#[inline]
fn tab_spaces() -> f64 {
    let t = unsafe { ADV[193] };
    if t > 0.0 { t } else { 4.0 }
}

#[inline]
fn stretch_k() -> f64 {
    let s = unsafe { ADV[194] };
    if s > 0.0 { s } else { 0.5 }
}

#[inline]
fn shrink_k() -> f64 {
    let s = unsafe { ADV[195] };
    if s > 0.0 { s } else { 1.0 / 3.0 }
}

#[inline]
fn decode_cp(s: &[u16], i: usize) -> (u32, usize) {
    let u = s[i];
    if (0xD800..=0xDBFF).contains(&u) && i + 1 < s.len() {
        let u2 = s[i + 1];
        if (0xDC00..=0xDFFF).contains(&u2) {
            let cp = 0x10000 + (((u as u32 - 0xD800) << 10) | (u2 as u32 - 0xDC00));
            return (cp, i + 2);
        }
    }
    (u as u32, i + 1)
}

// Read one grapheme cluster (base codepoint + trailing combining marks).
// Returns (base_cp, next_index, cluster_width).
#[inline]
fn next_cluster(s: &[u16], i: usize) -> (u32, usize, f64) {
    let (cp, mut j) = decode_cp(s, i);
    let w = char_width(cp);
    while j < s.len() {
        let (cp2, j2) = decode_cp(s, j);
        if is_combining(cp2) {
            j = j2;
        } else {
            break;
        }
    }
    (cp, j, w)
}

#[inline]
fn line_avail(line_idx: u32, box_w: f64, first_indent: f64, hang_indent: f64) -> f64 {
    let raw = if line_idx == 0 {
        box_w - first_indent
    } else {
        box_w - hang_indent
    };
    if raw > 0.0 { raw } else { 0.0 }
}

#[inline]
fn floor_f64(x: f64) -> f64 {
    let i = x as i64;
    let f = i as f64;
    if x < f { f - 1.0 } else { f }
}

// ---- Tokenization ----
// Token kinds:
// 0 = Word (non-space chunk; may end with soft hyphen or break-after punct)
// 1 = Space (normal collapsed space or single pre-wrap space)
// 2 = Tab (pre-wrap tab)

#[derive(Clone, Copy)]
struct Tok {
    kind: u8,
    start: u32,
    end: u32,
    width: f64,
    soft_hyph: bool,
    flagged: bool,
}

fn tokenize_normal(s: &[u16], out: &mut Vec<Tok>) {
    out.clear();
    let n = s.len();
    let mut i = 0usize;
    while i < n && is_collapsible_ws(s[i]) {
        i += 1;
    }
    let sw = space_w();
    while i < n {
        if is_collapsible_ws(s[i]) {
            let sp_start = i;
            while i < n && is_collapsible_ws(s[i]) {
                i += 1;
            }
            if i < n {
                out.push(Tok {
                    kind: 1,
                    start: sp_start as u32,
                    end: i as u32,
                    width: sw,
                    soft_hyph: false,
                    flagged: false,
                });
            }
            continue;
        }
        // Build word chunk until whitespace or break opportunity
        let w_start = i;
        let mut w_width = 0.0f64;
        let mut soft_hyph = false;
        let mut flagged = false;
        while i < n && !is_collapsible_ws(s[i]) {
            let (cp, j, cw) = next_cluster(s, i);
            if cp == 0x200B {
                // ZWSP: flush word before it if non-empty, consume ZWSP
                if i > w_start {
                    break;
                }
                i = j;
                break;
            }
            if cp == 0x00AD {
                // Soft hyphen: include in token end and mark break opportunity
                i = j;
                soft_hyph = true;
                flagged = true;
                break;
            }
            if is_cjk(cp) {
                if i > w_start {
                    // Flush preceding non-CJK run before this CJK char
                    break;
                }
                w_width += cw;
                i = j;
                // Break opportunity after each CJK char
                break;
            }
            w_width += cw;
            i = j;
            if is_break_after_punct(cp) {
                flagged = true;
                break;
            }
        }
        if i > w_start {
            out.push(Tok {
                kind: 0,
                start: w_start as u32,
                end: i as u32,
                width: w_width,
                soft_hyph,
                flagged,
            });
        }
    }
}

fn tokenize_prewrap(s: &[u16], out: &mut Vec<Tok>) {
    out.clear();
    let n = s.len();
    let mut i = 0usize;
    let sw = space_w();
    while i < n {
        let u = s[i];
        if u == 0x20 {
            let st = i;
            i += 1;
            out.push(Tok {
                kind: 1,
                start: st as u32,
                end: i as u32,
                width: sw,
                soft_hyph: false,
                flagged: false,
            });
            continue;
        }
        if u == 0x09 {
            let st = i;
            i += 1;
            out.push(Tok {
                kind: 2,
                start: st as u32,
                end: i as u32,
                width: 0.0,
                soft_hyph: false,
                flagged: false,
            });
            continue;
        }
        let w_start = i;
        let mut w_width = 0.0f64;
        let mut soft_hyph = false;
        let mut flagged = false;
        while i < n && s[i] != 0x20 && s[i] != 0x09 {
            let (cp, j, cw) = next_cluster(s, i);
            if cp == 0x200B {
                if i > w_start {
                    break;
                }
                i = j;
                break;
            }
            if cp == 0x00AD {
                i = j;
                soft_hyph = true;
                flagged = true;
                break;
            }
            if is_cjk(cp) {
                if i > w_start {
                    break;
                }
                w_width += cw;
                i = j;
                break;
            }
            w_width += cw;
            i = j;
            if is_break_after_punct(cp) {
                flagged = true;
                break;
            }
        }
        if i > w_start {
            out.push(Tok {
                kind: 0,
                start: w_start as u32,
                end: i as u32,
                width: w_width,
                soft_hyph,
                flagged,
            });
        }
    }
}

// ---- Greedy Line-Breaking ----

#[allow(clippy::too_many_arguments)]
fn break_word_clusters(
    s: &[u16],
    seg_off: u32,
    w_start: usize,
    w_end: usize,
    box_w: f64,
    first_indent: f64,
    hang_indent: f64,
    line_idx: &mut u32,
    line_start: &mut u32,
    line_end: &mut u32,
    line_x: &mut f64,
    has_content: &mut bool,
    want_breaks: bool,
    breaks: &mut Vec<u32>,
) {
    let mut i = w_start;
    while i < w_end {
        let avail = line_avail(*line_idx, box_w, first_indent, hang_indent);
        let (_, j, cw) = next_cluster(s, i);
        if *has_content && *line_x + cw > avail {
            if want_breaks {
                breaks.push(seg_off + *line_start);
                breaks.push(seg_off + *line_end);
            }
            *line_idx += 1;
            *line_start = i as u32;
            *line_end = j as u32;
            *line_x = cw;
            *has_content = true;
        } else {
            if !*has_content {
                *line_start = i as u32;
                *has_content = true;
            }
            *line_end = j as u32;
            *line_x += cw;
        }
        i = j;
    }
}

#[allow(clippy::too_many_arguments)]
fn greedy_segment(
    s: &[u16],
    seg_off: u32,
    pre_wrap: bool,
    break_anywhere: bool,
    box_w: f64,
    first_indent: f64,
    hang_indent: f64,
    line_idx: &mut u32,
    want_breaks: bool,
    breaks: &mut Vec<u32>,
    toks: &mut Vec<Tok>,
) {
    if pre_wrap {
        tokenize_prewrap(s, toks);
        if toks.is_empty() {
            if want_breaks {
                breaks.push(seg_off);
                breaks.push(seg_off);
            }
            *line_idx += 1;
            return;
        }
        let tab_w = tab_spaces() * space_w();
        let mut line_start: u32 = 0;
        let mut line_end: u32 = 0;
        let mut line_x: f64 = 0.0;
        let mut has_content = false;

        for ti in 0..toks.len() {
            let t = toks[ti];
            let avail = line_avail(*line_idx, box_w, first_indent, hang_indent);
            if t.kind == 1 {
                // Hanging space in pre-wrap: always append to current line
                if !has_content {
                    line_start = t.start;
                    has_content = true;
                }
                line_end = t.end;
                line_x += t.width;
                continue;
            }
            if t.kind == 2 {
                // Tab stop in pre-wrap
                let adv = if tab_w > 0.0 {
                    (floor_f64(line_x / tab_w) + 1.0) * tab_w - line_x
                } else {
                    0.0
                };
                if !has_content {
                    line_start = t.start;
                    has_content = true;
                }
                line_end = t.end;
                line_x += adv;
                continue;
            }
            // Word token
            if has_content && line_x + t.width > avail {
                if break_anywhere && t.width > avail {
                    break_word_clusters(
                        s, seg_off, t.start as usize, t.end as usize,
                        box_w, first_indent, hang_indent,
                        line_idx, &mut line_start, &mut line_end, &mut line_x, &mut has_content,
                        want_breaks, breaks,
                    );
                    continue;
                }
                if want_breaks {
                    breaks.push(seg_off + line_start);
                    breaks.push(seg_off + line_end);
                }
                *line_idx += 1;
                line_start = t.start;
                line_end = t.start;
                line_x = 0.0;
                has_content = false;
            }
            let avail2 = line_avail(*line_idx, box_w, first_indent, hang_indent);
            if !has_content && t.width > avail2 {
                break_word_clusters(
                    s, seg_off, t.start as usize, t.end as usize,
                    box_w, first_indent, hang_indent,
                    line_idx, &mut line_start, &mut line_end, &mut line_x, &mut has_content,
                    want_breaks, breaks,
                );
            } else {
                if !has_content {
                    line_start = t.start;
                    has_content = true;
                }
                line_end = t.end;
                line_x += t.width;
            }
        }
        if has_content {
            if want_breaks {
                breaks.push(seg_off + line_start);
                breaks.push(seg_off + line_end);
            }
            *line_idx += 1;
        }
        return;
    }

    // Normal mode (whitespace collapsed)
    tokenize_normal(s, toks);
    if toks.is_empty() {
        return;
    }
    let mut line_start: u32 = 0;
    let mut line_end: u32 = 0;
    let mut line_x: f64 = 0.0;
    let mut has_content = false;
    let mut pending_space_w: f64 = 0.0;

    for ti in 0..toks.len() {
        let t = toks[ti];
        if t.kind == 1 {
            if has_content {
                pending_space_w = t.width;
            }
            continue;
        }
        let avail = line_avail(*line_idx, box_w, first_indent, hang_indent);
        if has_content && line_x + pending_space_w + t.width > avail {
            if break_anywhere && t.width > avail {
                line_x += pending_space_w;
                pending_space_w = 0.0;
                break_word_clusters(
                    s, seg_off, t.start as usize, t.end as usize,
                    box_w, first_indent, hang_indent,
                    line_idx, &mut line_start, &mut line_end, &mut line_x, &mut has_content,
                    want_breaks, breaks,
                );
                continue;
            }
            if want_breaks {
                breaks.push(seg_off + line_start);
                breaks.push(seg_off + line_end);
            }
            *line_idx += 1;
            line_start = t.start;
            line_end = t.start;
            line_x = 0.0;
            has_content = false;
            pending_space_w = 0.0;
        }
        let avail2 = line_avail(*line_idx, box_w, first_indent, hang_indent);
        if !has_content && t.width > avail2 {
            break_word_clusters(
                s, seg_off, t.start as usize, t.end as usize,
                box_w, first_indent, hang_indent,
                line_idx, &mut line_start, &mut line_end, &mut line_x, &mut has_content,
                want_breaks, breaks,
            );
        } else {
            if !has_content {
                line_start = t.start;
                has_content = true;
            } else {
                line_x += pending_space_w;
            }
            pending_space_w = 0.0;
            line_end = t.end;
            line_x += t.width;
        }
    }
    if has_content {
        if want_breaks {
            breaks.push(seg_off + line_start);
            breaks.push(seg_off + line_end);
        }
        *line_idx += 1;
    }
}

// ---- Knuth-Plass Optimal Line-Breaking ----

const KP_BOX: u8 = 0;
const KP_GLUE: u8 = 1;
const KP_PENALTY: u8 = 2;
const KP_INF_PEN: f64 = 10000.0;
const KP_NEG_INF_PEN: f64 = -10000.0;
const KP_FLAGGED_DEMERIT: f64 = 3000.0;

#[derive(Clone, Copy)]
struct KpItem {
    kind: u8,
    w: f64,
    y: f64, // stretch
    z: f64, // shrink
    penalty: f64,
    flagged: bool,
    start: u32,
    end: u32,
}

#[derive(Clone, Copy)]
struct KpNode {
    item_idx: usize,
    line_num: u32,
    demerits: f64,
    flagged: bool,
    after_w: f64,
    after_y: f64,
    after_z: f64,
    prev: i32,
}

fn kp_solve(
    items: &[KpItem],
    sum_w: &[f64],
    sum_y: &[f64],
    sum_z: &[f64],
    base_line: u32,
    box_w: f64,
    first_indent: f64,
    hang_indent: f64,
    tolerance: f64,
    nodes: &mut Vec<KpNode>,
    active: &mut Vec<usize>,
    next_active: &mut Vec<usize>,
    best_by_line: &mut Vec<(u32, usize)>,
) -> Option<usize> {
    nodes.clear();
    active.clear();
    nodes.push(KpNode {
        item_idx: 0,
        line_num: 0,
        demerits: 0.0,
        flagged: false,
        after_w: 0.0,
        after_y: 0.0,
        after_z: 0.0,
        prev: -1,
    });
    active.push(0);

    let n = items.len();
    for i in 0..n {
        let it = items[i];
        let is_legal = match it.kind {
            KP_PENALTY => it.penalty < KP_INF_PEN,
            KP_GLUE => i > 0 && items[i - 1].kind == KP_BOX,
            _ => false,
        };
        if !is_legal {
            continue;
        }
        let forced = it.kind == KP_PENALTY && it.penalty <= KP_NEG_INF_PEN;
        let pen_w = if it.kind == KP_PENALTY { it.w } else { 0.0 };
        let pen = if it.kind == KP_PENALTY { it.penalty } else { 0.0 };
        let flg = it.kind == KP_PENALTY && it.flagged;

        next_active.clear();
        best_by_line.clear();

        // Compute after-break cumulative sums (skipping glue and non-forced penalties after i)
        let mut k = i + 1;
        while k < n {
            let kk = items[k];
            if kk.kind == KP_GLUE || (kk.kind == KP_PENALTY && kk.penalty > KP_NEG_INF_PEN) {
                k += 1;
            } else {
                break;
            }
        }
        let aw = sum_w[k];
        let ay = sum_y[k];
        let az = sum_z[k];

        for &a_idx in active.iter() {
            let a = nodes[a_idx];
            let avail = line_avail(base_line + a.line_num, box_w, first_indent, hang_indent);
            let actual = sum_w[i] - a.after_w + pen_w;
            let r = if actual < avail {
                let st = sum_y[i] - a.after_y;
                if st > 0.0 {
                    (avail - actual) / st
                } else {
                    1e9
                }
            } else if actual > avail {
                let sh = sum_z[i] - a.after_z;
                if sh > 0.0 {
                    (avail - actual) / sh
                } else {
                    -1e9
                }
            } else {
                0.0
            };

            let deactivate = r < -1.0 || forced;
            if !deactivate {
                next_active.push(a_idx);
            }
            if r >= -1.0 && r <= tolerance {
                let ar = if r < 0.0 { -r } else { r };
                let b_raw = 100.0 * ar * ar * ar;
                let b = if b_raw > 10000.0 { 10000.0 } else { b_raw };
                let mut d = if pen >= 0.0 {
                    let t = 1.0 + b + pen;
                    t * t
                } else if pen > KP_NEG_INF_PEN {
                    let t = 1.0 + b;
                    t * t - pen * pen
                } else {
                    let t = 1.0 + b;
                    t * t
                };
                if a.flagged && flg {
                    d += KP_FLAGGED_DEMERIT;
                }
                let total_d = a.demerits + d;
                let ln = a.line_num + 1;

                // Keep best candidate per line number
                let mut found = false;
                for slot in best_by_line.iter_mut() {
                    if slot.0 == ln {
                        if total_d < nodes[slot.1].demerits {
                            nodes[slot.1] = KpNode {
                                item_idx: i,
                                line_num: ln,
                                demerits: total_d,
                                flagged: flg,
                                after_w: aw,
                                after_y: ay,
                                after_z: az,
                                prev: a_idx as i32,
                            };
                        }
                        found = true;
                        break;
                    }
                }
                if !found {
                    let new_idx = nodes.len();
                    nodes.push(KpNode {
                        item_idx: i,
                        line_num: ln,
                        demerits: total_d,
                        flagged: flg,
                        after_w: aw,
                        after_y: ay,
                        after_z: az,
                        prev: a_idx as i32,
                    });
                    best_by_line.push((ln, new_idx));
                }
            }
        }

        for &(_, ni) in best_by_line.iter() {
            next_active.push(ni);
        }
        core::mem::swap(active, next_active);
        if active.is_empty() {
            return None;
        }
    }

    // Pick lowest-demerit node at the final forced break
    let mut best: Option<usize> = None;
    for &idx in active.iter() {
        if nodes[idx].item_idx == n - 1 {
            match best {
                None => best = Some(idx),
                Some(b) if nodes[idx].demerits < nodes[b].demerits => best = Some(idx),
                _ => {}
            }
        }
    }
    best
}

#[allow(clippy::too_many_arguments)]
fn kp_segment(
    s: &[u16],
    seg_off: u32,
    pre_wrap: bool,
    break_anywhere: bool,
    box_w: f64,
    first_indent: f64,
    hang_indent: f64,
    line_idx: &mut u32,
    want_breaks: bool,
    breaks: &mut Vec<u32>,
    toks: &mut Vec<Tok>,
) {
    if pre_wrap {
        // Pre-wrap preserves exact whitespace & tab stops; use greedy directly.
        greedy_segment(
            s, seg_off, true, break_anywhere, box_w, first_indent, hang_indent,
            line_idx, want_breaks, breaks, toks,
        );
        return;
    }

    tokenize_normal(s, toks);
    if toks.is_empty() {
        return;
    }

    let max_avail = {
        let a0 = line_avail(*line_idx, box_w, first_indent, hang_indent);
        let a1 = line_avail(*line_idx + 1, box_w, first_indent, hang_indent);
        if a0 > a1 { a0 } else { a1 }
    };
    if max_avail <= 0.0 {
        greedy_segment(
            s, seg_off, false, break_anywhere, box_w, first_indent, hang_indent,
            line_idx, want_breaks, breaks, toks,
        );
        return;
    }

    let hw = hyphen_w();
    let sk = stretch_k();
    let zk = shrink_k();
    let mut items: Vec<KpItem> = Vec::with_capacity(toks.len() * 2 + 2);

    for ti in 0..toks.len() {
        let t = toks[ti];
        if t.kind == 1 {
            items.push(KpItem {
                kind: KP_GLUE,
                w: t.width,
                y: t.width * sk,
                z: t.width * zk,
                penalty: 0.0,
                flagged: false,
                start: t.start,
                end: t.end,
            });
            continue;
        }
        // Word token: if wider than max_avail, split into cluster sub-boxes with penalty 50
        if t.width > max_avail {
            let mut ci = t.start as usize;
            let ce = t.end as usize;
            while ci < ce {
                let (_, cj, cw) = next_cluster(s, ci);
                items.push(KpItem {
                    kind: KP_BOX,
                    w: cw,
                    y: 0.0,
                    z: 0.0,
                    penalty: 0.0,
                    flagged: false,
                    start: ci as u32,
                    end: cj as u32,
                });
                if cj < ce {
                    items.push(KpItem {
                        kind: KP_PENALTY,
                        w: 0.0,
                        y: 0.0,
                        z: 0.0,
                        penalty: 50.0,
                        flagged: false,
                        start: cj as u32,
                        end: cj as u32,
                    });
                }
                ci = cj;
            }
        } else {
            items.push(KpItem {
                kind: KP_BOX,
                w: t.width,
                y: 0.0,
                z: 0.0,
                penalty: 0.0,
                flagged: false,
                start: t.start,
                end: t.end,
            });
        }
        // Break opportunity after this word if followed by another word (no space)
        let next_is_word = ti + 1 < toks.len() && toks[ti + 1].kind == 0;
        if next_is_word {
            items.push(KpItem {
                kind: KP_PENALTY,
                w: if t.soft_hyph { hw } else { 0.0 },
                y: 0.0,
                z: 0.0,
                penalty: if t.flagged { 50.0 } else { 0.0 },
                flagged: t.flagged,
                start: t.end,
                end: t.end,
            });
        }
    }

    let seg_end = toks[toks.len() - 1].end;
    items.push(KpItem {
        kind: KP_GLUE,
        w: 0.0,
        y: 1e9,
        z: 0.0,
        penalty: 0.0,
        flagged: false,
        start: seg_end,
        end: seg_end,
    });
    items.push(KpItem {
        kind: KP_PENALTY,
        w: 0.0,
        y: 0.0,
        z: 0.0,
        penalty: KP_NEG_INF_PEN,
        flagged: false,
        start: seg_end,
        end: seg_end,
    });

    let m = items.len();
    let mut sum_w = Vec::with_capacity(m + 1);
    let mut sum_y = Vec::with_capacity(m + 1);
    let mut sum_z = Vec::with_capacity(m + 1);
    let (mut sw, mut sy, mut sz) = (0.0, 0.0, 0.0);
    sum_w.push(0.0);
    sum_y.push(0.0);
    sum_z.push(0.0);
    for it in &items {
        if it.kind == KP_BOX || it.kind == KP_GLUE {
            sw += it.w;
            sy += it.y;
            sz += it.z;
        }
        sum_w.push(sw);
        sum_y.push(sy);
        sum_z.push(sz);
    }

    let mut nodes: Vec<KpNode> = Vec::new();
    let mut active: Vec<usize> = Vec::new();
    let mut next_active: Vec<usize> = Vec::new();
    let mut best_by_line: Vec<(u32, usize)> = Vec::new();

    let solved = kp_solve(
        &items, &sum_w, &sum_y, &sum_z, *line_idx,
        box_w, first_indent, hang_indent, 2.0,
        &mut nodes, &mut active, &mut next_active, &mut best_by_line,
    )
    .or_else(|| {
        kp_solve(
            &items, &sum_w, &sum_y, &sum_z, *line_idx,
            box_w, first_indent, hang_indent, 10.0,
            &mut nodes, &mut active, &mut next_active, &mut best_by_line,
        )
    });

    let Some(end_node) = solved else {
        // Fallback to greedy when even tolerance 10 cannot pack (e.g. extreme narrow box)
        greedy_segment(
            s, seg_off, false, break_anywhere, box_w, first_indent, hang_indent,
            line_idx, want_breaks, breaks, toks,
        );
        return;
    };

    // Reconstruct break item indices
    let mut chain: Vec<usize> = Vec::new();
    let mut cur = end_node as i32;
    while cur > 0 {
        let nd = nodes[cur as usize];
        chain.push(nd.item_idx);
        cur = nd.prev;
    }
    chain.reverse();

    if !want_breaks {
        *line_idx += chain.len() as u32;
        return;
    }

    let mut start_item = 0usize;
    for &brk_idx in &chain {
        // Skip leading glue / penalties to find first box of line
        let mut s_idx = start_item;
        while s_idx < brk_idx && items[s_idx].kind != KP_BOX {
            s_idx += 1;
        }
        // Find last box before brk_idx
        let mut e_idx = brk_idx;
        while e_idx > s_idx && items[e_idx - 1].kind != KP_BOX {
            e_idx -= 1;
        }
        let ls = if s_idx < m { items[s_idx].start } else { seg_end };
        let le = if e_idx > s_idx { items[e_idx - 1].end } else { ls };
        breaks.push(seg_off + ls);
        breaks.push(seg_off + le);
        *line_idx += 1;
        start_item = brk_idx + 1;
    }
}

// ---- Batch Entry Point ----

#[no_mangle]
pub extern "C" fn run_batch(total_u16: u32, para_count: u32) -> u32 {
    unsafe {
        let tu = total_u16 as usize;
        let pc = para_count as usize;
        let text = if tu == 0 {
            &[][..]
        } else {
            core::slice::from_raw_parts(TEXT_PTR as *const u16, tu)
        };
        let spans = if pc == 0 {
            &[][..]
        } else {
            core::slice::from_raw_parts(SPANS_PTR as *const u32, pc * 3)
        };
        let geom = if pc == 0 {
            &[][..]
        } else {
            core::slice::from_raw_parts(GEOM_PTR as *const f64, pc * 5)
        };

        let mut counts: Vec<u32> = Vec::with_capacity(pc * 3);
        let mut heights: Vec<f64> = Vec::with_capacity(pc);
        let mut breaks: Vec<u32> = Vec::new();
        let mut toks: Vec<Tok> = Vec::with_capacity(128);

        for p in 0..pc {
            let st = (spans[p * 3] as usize).min(tu);
            let ln = (spans[p * 3 + 1] as usize).min(tu - st);
            let flags = spans[p * 3 + 2];

            let box_w = geom[p * 5];
            let line_h = geom[p * 5 + 1];
            let first_ind = geom[p * 5 + 2];
            let hang_ind = geom[p * 5 + 3];
            let pad_v = geom[p * 5 + 4];

            let use_kp = (flags & FLAG_KP) != 0;
            let pre_wrap = (flags & FLAG_PRE_WRAP) != 0;
            let want_breaks = (flags & FLAG_WANT_BREAKS) != 0;
            let break_anywhere = (flags & FLAG_BREAK_ANYWHERE) != 0;

            let para = &text[st..st + ln];
            let brk_start = (breaks.len() / 2) as u32;
            let mut line_idx: u32 = 0;

            if ln > 0 {
                if pre_wrap {
                    // Split on CR+LF, LF, or CR
                    let mut seg_s = 0usize;
                    let mut i = 0usize;
                    while i < ln {
                        if para[i] == 0x0A || para[i] == 0x0D {
                            greedy_segment(
                                &para[seg_s..i],
                                seg_s as u32,
                                true,
                                break_anywhere,
                                box_w,
                                first_ind,
                                hang_ind,
                                &mut line_idx,
                                want_breaks,
                                &mut breaks,
                                &mut toks,
                            );
                            if para[i] == 0x0D && i + 1 < ln && para[i + 1] == 0x0A {
                                i += 2;
                            } else {
                                i += 1;
                            }
                            seg_s = i;
                        } else {
                            i += 1;
                        }
                    }
                    greedy_segment(
                        &para[seg_s..ln],
                        seg_s as u32,
                        true,
                        break_anywhere,
                        box_w,
                        first_ind,
                        hang_ind,
                        &mut line_idx,
                        want_breaks,
                        &mut breaks,
                        &mut toks,
                    );
                } else if use_kp {
                    kp_segment(
                        para,
                        0,
                        false,
                        break_anywhere,
                        box_w,
                        first_ind,
                        hang_ind,
                        &mut line_idx,
                        want_breaks,
                        &mut breaks,
                        &mut toks,
                    );
                } else {
                    greedy_segment(
                        para,
                        0,
                        false,
                        break_anywhere,
                        box_w,
                        first_ind,
                        hang_ind,
                        &mut line_idx,
                        want_breaks,
                        &mut breaks,
                        &mut toks,
                    );
                }
            }

            let brk_len = ((breaks.len() / 2) as u32) - brk_start;
            counts.push(line_idx);
            counts.push(brk_start);
            counts.push(brk_len);
            heights.push((line_idx as f64) * line_h + pad_v);
        }

        let total_brk_pairs = (breaks.len() / 2) as u32;
        OUT_COUNTS_PTR = counts.as_ptr() as usize;
        OUT_HEIGHTS_PTR = heights.as_ptr() as usize;
        OUT_BREAKS_PTR = breaks.as_ptr() as usize;
        core::mem::forget(counts);
        core::mem::forget(heights);
        core::mem::forget(breaks);
        total_brk_pairs
    }
}
