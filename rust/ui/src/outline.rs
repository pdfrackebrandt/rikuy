//! Navigation pane / Outline tree visibility, collapse, filter & active heading planner
//! (RUST-PLAN B-UI Phase 2).
//!
//! Matches src/nav.js paintHeadings() and markCurrentHeading() 1-for-1, plus supports
//! caret-offset active heading resolution and optional ancestor-preserving filter.

use alloc::vec::Vec;
use crate::{rd_f64, rd_i32, rd_u32, set_out, wr_i32, wr_u32};

struct RowIn {
    orig_idx: u32,
    is_heading: bool,
    collapsed: bool,
    connected: bool,
    filter_match: bool,
    level: u8,
    file_id: i32,
    offset: i32,
    top: f64,
}

pub fn run(buf: &[u8]) -> i32 {
    if buf.len() < 28 {
        return -1;
    }
    let levels = rd_u32(buf, 0);
    let flags = rd_u32(buf, 4);
    let with_text = (flags & 1) != 0;
    let active_mode = (flags >> 1) & 3; // 0=none, 1=viewport top<threshold, 2=caret (file, offset)
    let filter_active = (flags & 8) != 0;
    let threshold = rd_f64(buf, 8);
    let caret_file = rd_i32(buf, 16);
    let caret_offset = rd_i32(buf, 20);
    let n_rows = rd_u32(buf, 24) as usize;

    let need = 28usize.saturating_add(n_rows.saturating_mul(24));
    if buf.len() < need {
        return -1;
    }

    // 1. Filter rows by level/valid/with_text
    let mut kept: Vec<RowIn> = Vec::with_capacity(n_rows);
    let mut top_level: u8 = 255;
    let mut has_heading = false;

    for i in 0..n_rows {
        let off = 28 + i * 24;
        let rf = buf[off];
        let is_heading = (rf & 1) != 0;
        let collapsed = (rf & 2) != 0;
        let valid = (rf & 4) != 0;
        let connected = (rf & 8) != 0;
        let filter_match = (rf & 16) != 0;
        let level = buf[off + 1];

        if is_heading {
            if !valid || (level as u32) > levels {
                continue;
            }
            has_heading = true;
            if level < top_level {
                top_level = level;
            }
        } else if !with_text {
            continue;
        }

        kept.push(RowIn {
            orig_idx: i as u32,
            is_heading,
            collapsed,
            connected,
            filter_match,
            level,
            file_id: rd_i32(buf, off + 4),
            offset: rd_i32(buf, off + 8),
            top: rd_f64(buf, off + 16),
        });
    }

    if !has_heading {
        top_level = 1;
    }

    // 2. Optional ancestor-preserving filter
    if filter_active && !kept.is_empty() {
        let mut keep_mask = alloc::vec![false; kept.len()];
        let mut need_ancestor_below: Option<u8> = None;
        for i in (0..kept.len()).rev() {
            let r = &kept[i];
            if r.filter_match {
                keep_mask[i] = true;
                if r.is_heading {
                    need_ancestor_below = Some(match need_ancestor_below {
                        Some(m) => m.min(r.level),
                        None => r.level,
                    });
                } else {
                    need_ancestor_below = Some(255);
                }
            } else if r.is_heading {
                if let Some(m) = need_ancestor_below {
                    if r.level < m {
                        keep_mask[i] = true;
                        need_ancestor_below = Some(r.level);
                    }
                }
            }
        }
        let mut filtered = Vec::with_capacity(kept.len());
        for (i, r) in kept.into_iter().enumerate() {
            if keep_mask[i] {
                filtered.push(r);
            }
        }
        kept = filtered;
        // Recompute top_level and has_heading after filter
        has_heading = false;
        top_level = 255;
        for r in &kept {
            if r.is_heading {
                has_heading = true;
                if r.level < top_level {
                    top_level = r.level;
                }
            }
        }
        if !has_heading {
            top_level = 1;
        }
    }

    let empty: u32 = if !has_heading && !with_text { 1 } else { 0 };
    if empty != 0 || kept.is_empty() {
        let mut out = Vec::with_capacity(20);
        wr_u32(&mut out, 0);
        wr_u32(&mut out, top_level as u32);
        wr_u32(&mut out, empty);
        wr_i32(&mut out, -1);
        wr_i32(&mut out, -1);
        set_out(out);
        return 0;
    }

    // 3. Walk kept rows for collapse hiding, depth, aria-level, toggles, and active heading
    let mut vis: Vec<(u32, u8, u8, u8, u8)> = Vec::with_capacity(kept.len());
    let mut hide_to: Option<u8> = None;
    let mut depth: u8 = 0;
    let mut active_vis_idx: i32 = -1;
    let mut active_head_idx: i32 = -1;
    let mut head_counter: i32 = 0;

    for i in 0..kept.len() {
        let r = &kept[i];
        if r.is_heading {
            if let Some(ht) = hide_to {
                if r.level <= ht {
                    hide_to = None;
                }
            }
            depth = r.level.saturating_sub(top_level).min(5);
        }
        if !filter_active && hide_to.is_some() {
            continue;
        }

        let vis_idx = vis.len() as i32;
        if r.is_heading {
            let has_kids = if i + 1 < kept.len() {
                let nxt = &kept[i + 1];
                !(nxt.is_heading && nxt.level <= r.level)
            } else {
                false
            };
            let shut = !filter_active && has_kids && r.collapsed;
            let level_class = r.level.saturating_sub(top_level).min(3);
            let mut vf: u8 = 1; // is_heading
            if has_kids {
                vf |= 2;
            }
            if shut {
                vf |= 4;
            }
            vis.push((r.orig_idx, depth, depth + 1, level_class, vf));

            let is_active = match active_mode {
                1 => r.connected && r.top < threshold,
                2 => r.file_id == caret_file && r.offset <= caret_offset,
                _ => false,
            };
            if is_active {
                active_vis_idx = vis_idx;
                active_head_idx = head_counter;
            }
            head_counter += 1;

            if shut {
                hide_to = Some(r.level);
            }
        } else {
            vis.push((r.orig_idx, depth + 1, depth + 2, 0, 0));
        }
    }

    let mut out = Vec::with_capacity(20 + vis.len() * 8);
    wr_u32(&mut out, vis.len() as u32);
    wr_u32(&mut out, top_level as u32);
    wr_u32(&mut out, empty);
    wr_i32(&mut out, active_vis_idx);
    wr_i32(&mut out, active_head_idx);
    for (orig_idx, indent, aria_level, level_class, vf) in vis {
        wr_u32(&mut out, orig_idx);
        out.push(indent);
        out.push(aria_level);
        out.push(level_class);
        out.push(vf);
    }
    set_out(out);
    0
}
