//! Ribbon state & paint-list engine in Rust (RUST-PLAN B-UI Phase 1).
//!
//! Pure data -> paint list for Rikuy's ribbon:
//! - Contextual tabs, command button states & roving tabindex (plan_sync, plan_rove)
//! - Styles gallery & narrow style select paint list (plan_gallery)
//! - Laid-out group column packing & large-button two-line wrapping (plan_pack, plan_two_lines)
//! - Responsive ribbon fit step planner & touch-screen fold-set search (plan_fit, plan_fold_sets)
//!
//! Zero external crates, #![no_std] with a bump allocator reset on every prep().

#![no_std]

extern crate alloc;

use alloc::vec::Vec;
use core::alloc::{GlobalAlloc, Layout};
use core::arch::wasm32;

#[panic_handler]
fn panic(_: &core::panic::PanicInfo) -> ! {
    wasm32::unreachable()
}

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
            let pages = (e - END).div_ceil(65536).max(4);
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
                let pages = (e - END).div_ceil(65536).max(4);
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
static ALLOC: Bump = Bump;

static mut OUT_PTR: *const u8 = core::ptr::null();
static mut OUT_LEN: usize = 0;

pub(crate) fn set_out(v: Vec<u8>) {
    let len = v.len();
    let ptr = v.as_ptr();
    core::mem::forget(v);
    unsafe {
        OUT_PTR = ptr;
        OUT_LEN = len;
    }
}

#[no_mangle]
pub extern "C" fn prep(cap: usize) -> *mut u8 {
    unsafe {
        if BASE != 0 {
            TOP = BASE;
        }
        OUT_PTR = core::ptr::null();
        OUT_LEN = 0;
        let n = cap.max(8);
        let Ok(layout) = Layout::from_size_align(n, 8) else {
            return core::ptr::null_mut();
        };
        ALLOC.alloc(layout)
    }
}

#[no_mangle]
pub extern "C" fn out_ptr() -> *const u8 {
    unsafe { OUT_PTR }
}

#[no_mangle]
pub extern "C" fn out_len() -> usize {
    unsafe { OUT_LEN }
}

#[inline]
pub(crate) fn rd_u32(b: &[u8], off: usize) -> u32 {
    u32::from_le_bytes([b[off], b[off + 1], b[off + 2], b[off + 3]])
}

#[inline]
pub(crate) fn rd_i32(b: &[u8], off: usize) -> i32 {
    i32::from_le_bytes([b[off], b[off + 1], b[off + 2], b[off + 3]])
}

#[inline]
pub(crate) fn rd_u16(b: &[u8], off: usize) -> u16 {
    u16::from_le_bytes([b[off], b[off + 1]])
}

#[inline]
pub(crate) fn rd_f64(b: &[u8], off: usize) -> f64 {
    f64::from_le_bytes([
        b[off],
        b[off + 1],
        b[off + 2],
        b[off + 3],
        b[off + 4],
        b[off + 5],
        b[off + 6],
        b[off + 7],
    ])
}

#[inline]
pub(crate) fn wr_u32(out: &mut Vec<u8>, v: u32) {
    out.extend_from_slice(&v.to_le_bytes());
}

#[inline]
pub(crate) fn wr_i32(out: &mut Vec<u8>, v: i32) {
    out.extend_from_slice(&v.to_le_bytes());
}

#[inline]
fn wr_f64(out: &mut Vec<u8>, v: f64) {
    out.extend_from_slice(&v.to_le_bytes());
}

#[inline]
fn compute_rove(rove: &[u8]) -> i32 {
    let mut first: i32 = -1;
    for (i, &b) in rove.iter().enumerate() {
        let visible = (b & 1) != 0;
        let off = (b & 2) != 0;
        let is_stop = (b & 4) != 0;
        if visible && !off {
            if is_stop {
                return i as i32;
            }
            if first < 0 {
                first = i as i32;
            }
        }
    }
    first
}

/// Roving tabindex target for the open ribbon panel.
/// Returns index of control that gets tabIndex = 0, or -1 if none.
#[no_mangle]
pub extern "C" fn plan_rove(in_ptr: *const u8, in_len: usize) -> i32 {
    if in_len == 0 {
        return -1;
    }
    let slice = unsafe { core::slice::from_raw_parts(in_ptr, in_len) };
    compute_rove(slice)
}

/// Ribbon sync paint list: contextual tab visibility, command button disabled/split/pressed,
/// and roving tabindex target.
#[no_mangle]
pub extern "C" fn plan_sync(in_ptr: *const u8, in_len: usize) -> i32 {
    if in_len < 16 {
        return -1;
    }
    let b = unsafe { core::slice::from_raw_parts(in_ptr, in_len) };
    let active_ctx_idx = rd_i32(b, 0);
    let n_ctx = rd_u32(b, 4) as usize;
    let n_btns = rd_u32(b, 8) as usize;
    let n_rove = rd_u32(b, 12) as usize;
    let Some(total) = 16usize
        .checked_add(n_ctx)
        .and_then(|x| x.checked_add(n_btns))
        .and_then(|x| x.checked_add(n_rove))
    else {
        return -1;
    };
    if in_len < total {
        return -1;
    }
    let ctx_in = &b[16..16 + n_ctx];
    let btns_in = &b[16 + n_ctx..16 + n_ctx + n_btns];
    let rove_in = &b[16 + n_ctx + n_btns..total];

    let mut out = Vec::with_capacity(8 + n_ctx + n_btns);
    let mut gone: i32 = 0;
    let rove_cur = compute_rove(rove_in);

    // Reserve header
    wr_i32(&mut out, 0);
    wr_i32(&mut out, rove_cur);

    for (i, &cb) in ctx_in.iter().enumerate() {
        let currently_hidden = (cb & 1) != 0;
        let on = (cb & 2) != 0;
        let want_hidden = !on;
        let changed = currently_hidden != want_hidden;
        if changed && !on && (i as i32) == active_ctx_idx {
            gone = 1;
        }
        let mut ob: u8 = 0;
        if want_hidden {
            ob |= 1 | 2 | 4; // opt_hidden | opt_disabled | tab_hidden
        }
        if changed {
            ob |= 8; // tab_changed
        }
        out.push(ob);
    }

    for &bb in btns_in {
        let enabled = (bb & 1) != 0;
        let has_split = (bb & 2) != 0;
        let menu_when_off = (bb & 4) != 0;
        let pressed = (bb >> 3) & 3;
        let off = !enabled;
        let mut ob: u8 = 0;
        if off {
            ob |= 1;
        }
        if has_split && off && !menu_when_off {
            ob |= 2;
        }
        ob |= pressed << 2;
        out.push(ob);
    }

    let gone_bytes = gone.to_le_bytes();
    out[0..4].copy_from_slice(&gone_bytes);
    set_out(out);
    0
}

/// Styles gallery & narrow style select paint list (gallerySlots + tileOrder + pageStarts +
/// paintGallery + styleSync option visibility/disabled).
#[no_mangle]
pub extern "C" fn plan_gallery(in_ptr: *const u8, in_len: usize) -> i32 {
    // Fixed header: 10 * 4 bytes (40) + 6 bytes slot_level_codes + 2 pad (48) + 80 bytes widths (128) + 4 bytes n_opts = 132 bytes
    if in_len < 132 {
        return -1;
    }
    let b = unsafe { core::slice::from_raw_parts(in_ptr, in_len) };
    let flags = rd_u32(b, 0);
    let on = (flags & 1) != 0;
    let code = (flags & 2) != 0;
    let rb_follow = (flags & 4) != 0;
    let has_widths = (flags & 8) != 0;

    let n_raw = rd_i32(b, 4);
    let n = if n_raw > 0 { n_raw as usize } else { 6 };
    let rb_start_in = rd_i32(b, 8).max(0) as usize;
    let prev_list_n = rd_i32(b, 12);
    let to_size = rd_i32(b, 16);
    let current_slot = rd_i32(b, 20);
    let has_val_mask = rd_u32(b, 24);
    let hidden_mask = rd_u32(b, 28);
    let in_to_mask = rd_u32(b, 32);
    let used_levels_mask = rd_u32(b, 36);

    let mut level_codes = [-99i8; 6];
    for k in 0..6 {
        level_codes[k] = b[40 + k] as i8;
    }
    let mut widths = [0.0f64; 10];
    if has_widths {
        for s in 0..10 {
            widths[s] = rd_f64(b, 48 + s * 8);
        }
    }
    let n_opts = rd_u32(b, 128) as usize;
    if in_len < 132 + n_opts {
        return -1;
    }
    let opts_in = &b[132..132 + n_opts];

    // 1. gallerySlots: determine shown slots in SLOTS order (0..10)
    // SLOTS = [0:p, 1:title, 2:h1, 3:h2, 4:h3, 5:h4, 6:h5, 7:h6, 8:latex, 9:quote]
    let mut list = [0u8; 10];
    let mut list_len: usize = 0;
    for s in 0..10usize {
        if (has_val_mask & (1u32 << s)) == 0 {
            continue;
        }
        let is_cur = (s as i32) == current_slot;
        let show = if is_cur {
            true
        } else if (hidden_mask & (1u32 << s)) != 0 {
            false
        } else if s == 1 {
            // 'title'
            false
        } else if (5..=7).contains(&s) {
            // h4 (s=5, k=4) -> above = h3 (idx 2); h5 (s=6) -> idx 3; h6 (s=7) -> idx 4
            let above_idx = s - 3;
            let lvl = level_codes[above_idx];
            if lvl < -1 || lvl > 5 {
                false
            } else {
                (used_levels_mask & (1u32 << ((lvl + 1) as u32))) != 0
            }
        } else {
            true
        };
        if show {
            list[list_len] = s as u8;
            list_len += 1;
        }
    }

    // 2. tileOrder(n, show): move slot 8 ('latex') to index n-1 if currently at >= n
    if let Some(pos) = (0..list_len).find(|&i| list[i] == 8) {
        if pos >= n && n >= 1 {
            let target = n - 1;
            let val = list[pos];
            let mut j = pos;
            while j > target {
                list[j] = list[j - 1];
                j -= 1;
            }
            list[target] = val;
        }
    }

    // 3. pageStarts(list_len, n)
    let mut starts = [0usize; 12];
    let mut starts_len: usize = 0;
    let mut k: usize = 0;
    while k + n < list_len {
        starts[starts_len] = k;
        starts_len += 1;
        k += n;
    }
    starts[starts_len] = list_len.saturating_sub(n);
    starts_len += 1;

    // 4. Compute new start
    let last_start = starts[starts_len - 1];
    let mut start = rb_start_in.min(last_start);
    let mut in_starts = false;
    for i in 0..starts_len {
        if starts[i] == start {
            in_starts = true;
            break;
        }
    }
    if !in_starts {
        let mut best = starts[0];
        for i in 0..starts_len {
            if starts[i] <= start {
                best = starts[i];
            }
        }
        start = best;
    }

    let at_idx = if current_slot >= 0 {
        (0..list_len).find(|&i| list[i] == current_slot as u8)
    } else {
        None
    };
    if rb_follow {
        if let Some(at) = at_idx {
            if at < start || at >= start + n {
                let mut best = starts[0];
                for i in 0..starts_len {
                    if starts[i] <= at {
                        best = starts[i];
                    }
                }
                start = best;
            }
        }
    }

    // 5. view bitmask (slots in list[start..min(start+n, list_len)])
    let view_end = (start + n).min(list_len);
    let mut view_mask: u32 = 0;
    for i in start..view_end {
        view_mask |= 1u32 << list[i];
    }

    // 6. DOM order: [...list, ...SLOTS not in list]
    let mut in_list_mask: u32 = 0;
    let mut order = [0u8; 10];
    for i in 0..list_len {
        order[i] = list[i];
        in_list_mask |= 1u32 << list[i];
    }
    let mut oi = list_len;
    for s in 0..10u8 {
        if (in_list_mask & (1u32 << s)) == 0 {
            order[oi] = s;
            oi += 1;
        }
    }

    // 7. Tile attributes for each slot 0..10
    let mut tiles = [0u8; 10];
    for s in 0..10usize {
        let has_val = (has_val_mask & (1u32 << s)) != 0;
        let is_cur = has_val && (s as i32) == current_slot;
        let in_to = has_val && (in_to_mask & (1u32 << s)) != 0;
        let can = has_val && on && (in_to || (is_cur && to_size > 0));
        let hidden = (view_mask & (1u32 << s)) == 0;
        let show_why = !(can || is_cur);
        let mut tb: u8 = 0;
        if hidden {
            tb |= 1;
        }
        if is_cur {
            tb |= 2;
        }
        if !can {
            tb |= 4;
        }
        if show_why {
            tb |= 8;
        }
        tiles[s] = tb;
    }

    // 8. rowWidth
    let row_width = if has_widths {
        let mut max_w: f64 = 0.0;
        let mut first_page = true;
        for i in 0..starts_len {
            let st_k = starts[i];
            let end_k = (st_k + n).min(list_len);
            let mut sum = 0.0;
            for j in st_k..end_k {
                sum += widths[list[j] as usize];
            }
            if first_page || sum > max_w {
                max_w = sum;
                first_page = false;
            }
        }
        max_w + 2.0 * ((n as f64) - 1.0)
    } else {
        -1.0
    };

    let paged = starts_len > 1;
    let list_changed = prev_list_n >= 0 && (prev_list_n as usize) != list_len;
    let up_disabled = !paged || start == starts[0];
    let down_disabled = !paged || start == starts[starts_len - 1];
    let select_disabled = (!on && !code) || to_size == 0;

    let mut flags_out: u32 = 0;
    if paged {
        flags_out |= 1;
    }
    if list_changed {
        flags_out |= 2;
    }
    if up_disabled {
        flags_out |= 4;
    }
    if down_disabled {
        flags_out |= 8;
    }
    if select_disabled {
        flags_out |= 16;
    }

    let mut out = Vec::with_capacity(44 + n_opts);
    wr_i32(&mut out, start as i32);
    wr_i32(&mut out, list_len as i32);
    wr_i32(&mut out, starts_len as i32);
    wr_u32(&mut out, flags_out);
    wr_f64(&mut out, row_width);
    out.extend_from_slice(&order);
    out.extend_from_slice(&tiles);

    // 9. Narrow <select> option states
    for &ob in opts_in {
        let kind = ob & 3;
        let is_cur = (ob & 4) != 0;
        let in_to = (ob & 8) != 0;
        let res = match kind {
            3 => 1u8, // skip '__*'
            1 => {
                // 'title'
                let x = !is_cur && !in_to;
                (if x { 2 | 4 } else { 0 }) | 8
            }
            2 => {
                // ''
                let x = !is_cur;
                (if x { 2 | 4 } else { 0 }) | 8
            }
            _ => {
                let dis = !is_cur && !in_to;
                if dis { 4 } else { 0 }
            }
        };
        out.push(res);
    }

    set_out(out);
    0
}

/// Laid-out group column packing (src/ribbon/tabs.js packed()).
#[no_mangle]
pub extern "C" fn plan_pack(in_ptr: *const u8, in_len: usize, small: i32) -> i32 {
    let items = if in_len == 0 {
        &[][..]
    } else {
        unsafe { core::slice::from_raw_parts(in_ptr, in_len) }
    };
    let sm = small != 0;
    let mut n: u32 = 0;
    let mut row: u32 = 3;
    let mut brks: Vec<u32> = Vec::new();
    for i in 0..items.len() {
        let big = (items[i] & 1) != 0;
        let brk = (items[i] & 2) != 0;
        if brk {
            row = 3;
        }
        if !sm && big {
            n += 1;
            row = 3;
            continue;
        }
        let prev_big = i > 0 && (items[i - 1] & 1) != 0;
        if sm && !big && (i == 0 || prev_big || brk) && row < 3 {
            let mut len: u32 = 0;
            let mut j = i;
            while j < items.len() {
                let j_big = (items[j] & 1) != 0;
                let j_brk = (items[j] & 2) != 0;
                if j_big || (j != i && j_brk) {
                    break;
                }
                len += 1;
                j += 1;
            }
            if row + len.min(3) > 3 {
                brks.push(i as u32);
                row = 3;
            }
        }
        if row >= 3 {
            n += 1;
            row = 0;
        }
        row += 1;
    }
    let cols = n.max(1);
    let mut out = Vec::with_capacity(8 + brks.len() * 4);
    wr_u32(&mut out, cols);
    wr_u32(&mut out, brks.len() as u32);
    for idx in brks {
        wr_u32(&mut out, idx);
    }
    set_out(out);
    0
}

/// Optimal two-line break for a large button's label (src/ribbon/tabs.js twoLines()).
/// Returns the UTF-16 index of the space to split on, or -1 if fewer than two words.
#[no_mangle]
pub extern "C" fn plan_two_lines(in_ptr: *const u16, len: usize) -> i32 {
    if len == 0 {
        return -1;
    }
    let s = unsafe { core::slice::from_raw_parts(in_ptr, len) };
    let mut best_m: usize = usize::MAX;
    let mut best_pos: i32 = -1;
    for (i, &ch) in s.iter().enumerate() {
        if ch == 0x20 {
            let a_len = i;
            let b_len = len - i - 1;
            let m = a_len.max(b_len);
            if m < best_m {
                best_m = m;
                best_pos = i as i32;
            }
        }
    }
    best_pos
}

#[derive(Clone, Copy)]
struct GroupSpec {
    idx: u32,
    rank: i32,
    item_count: u16,
    spare: bool,
    lay: bool,
}

fn sort_by_rank(v: &mut Vec<GroupSpec>) {
    v.sort_by(|x, y| x.rank.cmp(&y.rank).then_with(|| y.idx.cmp(&x.idx)));
}

/// Responsive ribbon fit step planner and fold order (src/ribbon/tabs.js ribbonFit()).
#[no_mangle]
pub extern "C" fn plan_fit(in_ptr: *const u8, in_len: usize) -> i32 {
    if in_len < 8 {
        return -1;
    }
    let b = unsafe { core::slice::from_raw_parts(in_ptr, in_len) };
    let flags = rd_u32(b, 0);
    let gal = (flags & 1) != 0;
    let wide = (flags & 2) != 0;
    let wide_lay = (flags & 4) != 0;
    let folds_groups = (flags & 8) != 0;
    let n_groups = rd_u32(b, 4) as usize;
    if in_len < 8 + n_groups * 8 {
        return -1;
    }

    let mut groups = Vec::with_capacity(n_groups);
    for i in 0..n_groups {
        let off = 8 + i * 8;
        let rank = rd_i32(b, off);
        let item_count = rd_u16(b, off + 4);
        let gf = b[off + 6];
        groups.push(GroupSpec {
            idx: i as u32,
            rank,
            item_count,
            spare: (gf & 1) != 0,
            lay: (gf & 2) != 0,
        });
    }

    // Step encoding: [kind, arg, chain, spare]
    // kind: 0=spareFold(idx), 1=rb-nolab, 2=small(idx), 3=bare(idx), 4=tiles(n), 5=rb-dl1, 6=rb-fold, 7=rb-narrow
    let mut steps: Vec<[u8; 4]> = Vec::new();

    if folds_groups {
        let mut spare: Vec<GroupSpec> = groups.iter().copied().filter(|g| g.spare).collect();
        sort_by_rank(&mut spare);
        for g in spare {
            steps.push([0, g.idx as u8, 0, 1]);
        }
    }
    // flag('rb-nolab')
    steps.push([1, 0, 0, 0]);

    let mut lay: Vec<GroupSpec> = if wide_lay {
        let mut v: Vec<GroupSpec> = groups.iter().copied().filter(|g| g.lay).collect();
        sort_by_rank(&mut v);
        v
    } else {
        Vec::new()
    };
    let named: Vec<GroupSpec> = lay.iter().copied().filter(|g| g.item_count > 1).collect();
    for g in &lay {
        steps.push([2, g.idx as u8, 1, 0]);
    }

    let home = lay.is_empty() && gal && wide;
    for g in &named {
        if g.rank < 4 {
            steps.push([3, g.idx as u8, 1, 0]);
        }
    }
    if gal && wide {
        steps.push([4, 5, 1, 0]);
        steps.push([4, 4, 1, 0]);
        steps.push([4, 3, 1, 0]);
    }
    if !lay.is_empty() {
        steps.push([5, 0, 1, 0]);
    }
    for g in &named {
        if g.rank >= 4 {
            steps.push([3, g.idx as u8, 1, 0]);
        }
    }
    steps.push([6, 0, 1, 0]);
    if gal && wide {
        steps.push([7, 0, 1, 0]);
    }
    if home {
        steps.push([5, 0, 1, 0]);
    } else if lay.is_empty() {
        steps.push([5, 0, 0, 0]);
    }
    // suppress unused mut warning
    lay.clear();

    let order: Vec<u32> = if folds_groups {
        let mut ord: Vec<GroupSpec> = groups.iter().copied().filter(|g| !g.spare).collect();
        sort_by_rank(&mut ord);
        ord.into_iter().map(|g| g.idx).collect()
    } else {
        Vec::new()
    };

    let mut out = Vec::with_capacity(8 + steps.len() * 4 + order.len() * 4);
    wr_u32(&mut out, steps.len() as u32);
    wr_u32(&mut out, order.len() as u32);
    for st in steps {
        out.extend_from_slice(&st);
    }
    for idx in order {
        wr_u32(&mut out, idx);
    }
    set_out(out);
    0
}

#[derive(Clone, Copy)]
struct FoldGroup {
    gain: f64,
    c: i32,
    n: i32,
    at: i32,
}

#[derive(Clone, Copy)]
struct FoldCand {
    m: u32,
    c: i32,
    n: i32,
    k: i32,
    at: i32,
}

/// Optimal touch-screen fold-set subset search (src/ribbon/tabs.js foldSets()).
#[no_mangle]
pub extern "C" fn plan_fold_sets(in_ptr: *const u8, in_len: usize) -> i32 {
    if in_len < 16 {
        return -1;
    }
    let b = unsafe { core::slice::from_raw_parts(in_ptr, in_len) };
    let need = rd_f64(b, 0);
    let n_gs = rd_u32(b, 8) as usize;
    if n_gs == 0 || n_gs > 12 {
        let mut out = Vec::with_capacity(4);
        wr_u32(&mut out, 0);
        set_out(out);
        return 0;
    }
    if in_len < 16 + n_gs * 24 {
        return -1;
    }
    let mut gs = [FoldGroup { gain: 0.0, c: 0, n: 0, at: 0 }; 12];
    for i in 0..n_gs {
        let off = 16 + i * 24;
        gs[i] = FoldGroup {
            gain: rd_f64(b, off),
            c: rd_i32(b, off + 8),
            n: rd_i32(b, off + 12),
            at: rd_i32(b, off + 16),
        };
    }

    let limit: u32 = 1u32 << n_gs;
    let mut sets: Vec<u32> = Vec::with_capacity(48);

    for &slack in &[0.0f64, 24.0f64] {
        let thr = need + slack;
        let mut lean: Vec<FoldCand> = Vec::new();
        for m in 1..limit {
            let mut gain = 0.0f64;
            let mut c: i32 = 0;
            let mut n: i32 = 0;
            let mut k: i32 = 0;
            let mut at: i32 = 0;
            for i in 0..n_gs {
                if (m & (1u32 << i)) != 0 {
                    gain += gs[i].gain;
                    c += gs[i].c;
                    n += gs[i].n;
                    k += 1;
                    at += gs[i].at;
                }
            }
            if gain >= thr {
                let mut is_lean = true;
                for i in 0..n_gs {
                    if (m & (1u32 << i)) != 0 && !(gain - gs[i].gain < thr) {
                        is_lean = false;
                        break;
                    }
                }
                if is_lean {
                    lean.push(FoldCand { m, c, n, k, at });
                }
            }
        }
        lean.sort_by(|x, y| {
            x.c.cmp(&y.c)
                .then_with(|| x.n.cmp(&y.n))
                .then_with(|| x.k.cmp(&y.k))
                .then_with(|| x.at.cmp(&y.at))
                .then_with(|| x.m.cmp(&y.m))
        });
        for x in lean.iter().take(24) {
            if !sets.contains(&x.m) {
                sets.push(x.m);
            }
        }
    }

    let mut out = Vec::with_capacity(4 + sets.len() * 4);
    wr_u32(&mut out, sets.len() as u32);
    for m in sets {
        wr_u32(&mut out, m);
    }
    set_out(out);
    0
}

mod outline;
mod search;
mod status;

/// Command/label search & ranking (RUST-PLAN B-UI Phase 2).
#[no_mangle]
pub extern "C" fn plan_search(in_ptr: *const u8, in_len: usize) -> i32 {
    if in_ptr.is_null() {
        return -1;
    }
    let buf = unsafe { core::slice::from_raw_parts(in_ptr, in_len) };
    search::run(buf)
}

/// Navigation pane / Outline tree visibility, collapse, filter & active heading resolution (B-UI Phase 2).
#[no_mangle]
pub extern "C" fn plan_outline(in_ptr: *const u8, in_len: usize) -> i32 {
    if in_ptr.is_null() {
        return -1;
    }
    let buf = unsafe { core::slice::from_raw_parts(in_ptr, in_len) };
    outline::run(buf)
}

/// Status bar & TeX compile indicator state planner (B-UI Phase 2).
#[no_mangle]
pub extern "C" fn plan_status(in_ptr: *const u8, in_len: usize) -> i32 {
    if in_ptr.is_null() {
        return -1;
    }
    let buf = unsafe { core::slice::from_raw_parts(in_ptr, in_len) };
    status::run(buf)
}
