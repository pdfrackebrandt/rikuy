//! Status bar & TeX compile status indicator planner (RUST-PLAN B-UI Phase 2).
//!
//! Computes exact indicator strings and flags for:
//! - Page X of Y (#st-pages)
//! - Word count / selection count with en-US thousands commas (#st-words)
//! - Problems / warnings indicator & nav badge (#st-warn, #nt-count)
//! - Dirty / saved browser storage state (#st-save)
//! - TeX compile status label, announcement & progress (#pdf-status, #pdf-prog)
//! - Zoom percentage & slider clamping (#zoomv, #st-zoom, #st-zoomv)

use alloc::vec::Vec;
use crate::{rd_f64, rd_u32, set_out, wr_i32, wr_u32};

/// Matches JavaScript Math.round(x) for finite numbers in #![no_std].
#[inline]
fn round_js(x: f64) -> i64 {
    if !x.is_finite() {
        return 0;
    }
    let t = x as i64;
    let frac = x - (t as f64);
    if x >= 0.0 {
        if frac >= 0.5 { t + 1 } else { t }
    } else if frac < -0.5 {
        t - 1
    } else {
        t
    }
}

fn push_u64(out: &mut Vec<u8>, mut v: u64) {
    if v == 0 {
        out.push(b'0');
        return;
    }
    let mut tmp = [0u8; 20];
    let mut n = 0;
    while v > 0 {
        tmp[n] = b'0' + (v % 10) as u8;
        v /= 10;
        n += 1;
    }
    for i in (0..n).rev() {
        out.push(tmp[i]);
    }
}

fn push_i64(out: &mut Vec<u8>, v: i64) {
    if v < 0 {
        out.push(b'-');
        push_u64(out, v.unsigned_abs());
    } else {
        push_u64(out, v as u64);
    }
}

/// Format unsigned integer with en-US thousands separators (e.g. 1234567 -> "1,234,567").
fn push_comma_u32(out: &mut Vec<u8>, mut v: u32) {
    if v == 0 {
        out.push(b'0');
        return;
    }
    let mut tmp = [0u8; 16];
    let mut n = 0;
    let mut grp = 0;
    while v > 0 {
        if grp == 3 {
            tmp[n] = b',';
            n += 1;
            grp = 0;
        }
        tmp[n] = b'0' + (v % 10) as u8;
        v /= 10;
        n += 1;
        grp += 1;
    }
    for i in (0..n).rev() {
        out.push(tmp[i]);
    }
}

/// Matches src/app.js: const fmtMB = (b) => (b / 1e6).toFixed(b < 1e7 ? 1 : 0) + ' MB';
fn push_fmt_mb(out: &mut Vec<u8>, b: f64) {
    let b = if b.is_finite() && b >= 0.0 { b } else { 0.0 };
    if b < 1e7 {
        let tenths = round_js(b / 1e5).max(0) as u64;
        push_u64(out, tenths / 10);
        out.push(b'.');
        out.push(b'0' + (tenths % 10) as u8);
    } else {
        let whole = round_js(b / 1e6).max(0) as u64;
        push_u64(out, whole);
    }
    out.extend_from_slice(b" MB");
}

fn push_lp(out: &mut Vec<u8>, s: &[u8]) {
    wr_u32(out, s.len() as u32);
    out.extend_from_slice(s);
}

fn engine_label(code: u8) -> Option<&'static [u8]> {
    match code {
        1 => Some(b"pdfLaTeX"),
        2 => Some(b"XeLaTeX"),
        3 => Some(b"LuaLaTeX"),
        4 => Some(b"LaTeX (dvips)"),
        _ => None,
    }
}

pub fn run(buf: &[u8]) -> i32 {
    if buf.len() < 76 {
        return -1;
    }
    let page_count = rd_u32(buf, 0);
    let raw_page = rd_u32(buf, 4);
    let total_words = rd_u32(buf, 8);
    let sel_words = rd_u32(buf, 12);
    let total_problems = rd_u32(buf, 16);
    let serious_problems = rd_u32(buf, 20);
    let flags = rd_u32(buf, 24);
    let has_selection = (flags & 1) != 0;
    let single_file = (flags & 2) != 0;
    let save_state = buf[28];
    let tex_kind = buf[29];
    let tex_engine = buf[30];
    let pass_no = rd_u32(buf, 32);
    let got_bytes = rd_f64(buf, 36);
    let total_bytes = rd_f64(buf, 44);
    let px = rd_f64(buf, 52);
    let px_per_pt = rd_f64(buf, 60);
    let tool_len = rd_u32(buf, 68) as usize;
    let custom_save_len = rd_u32(buf, 72) as usize;

    let need = 76usize
        .saturating_add(tool_len)
        .saturating_add(custom_save_len);
    if buf.len() < need {
        return -1;
    }
    let tool = &buf[76..76 + tool_len];
    let custom_save = &buf[76 + tool_len..76 + tool_len + custom_save_len];

    // 1. Page X of Y
    let page_num = page_count.min(if raw_page == 0 { 1 } else { raw_page });
    let mut page_text = Vec::with_capacity(24);
    page_text.extend_from_slice(b"Page ");
    push_u64(&mut page_text, page_num as u64);
    page_text.extend_from_slice(b" of ");
    push_u64(&mut page_text, page_count as u64);

    // 2. Word count / selection count
    let mut words_text = Vec::with_capacity(32);
    if has_selection {
        push_comma_u32(&mut words_text, sel_words);
        words_text.extend_from_slice(b" of ");
    }
    push_comma_u32(&mut words_text, total_words);
    words_text.extend_from_slice(b" words");

    // 3. Problems / warnings
    let warn_hidden = total_problems == 0;
    let mut warn_text = Vec::with_capacity(32);
    if serious_problems > 0 {
        push_u64(&mut warn_text, serious_problems as u64);
        warn_text.extend_from_slice(if serious_problems == 1 {
            b" problem"
        } else {
            b" problems"
        });
    } else {
        push_u64(&mut warn_text, total_problems as u64);
        warn_text.extend_from_slice(if total_problems == 1 {
            b" command shown as source"
        } else {
            b" commands shown as source"
        });
    }
    let mut nav_badge = Vec::with_capacity(12);
    if total_problems > 0 {
        push_u64(&mut nav_badge, total_problems as u64);
    }

    // 4. Dirty / saved browser storage state
    let mut save_text = Vec::with_capacity(64);
    let save_quiet: bool;
    match save_state {
        0 => {
            save_text.extend_from_slice(b"Kept in this browser");
            save_quiet = true;
        }
        1 => {
            save_text.extend_from_slice(b"Saved in this browser");
            save_quiet = true;
        }
        2 => {
            save_text.extend_from_slice(b"Text kept in this browser, figures not. Save ");
            save_text.extend_from_slice(if single_file { b"the .tex" } else { b"the .zip" });
            save_text.push(b'.');
            save_quiet = false;
        }
        3 => {
            save_text.extend_from_slice(b"Not kept in this browser. Save ");
            save_text.extend_from_slice(if single_file { b"the .tex" } else { b"the .zip" });
            save_text.push(b'.');
            save_quiet = false;
        }
        4 => {
            save_text.extend_from_slice(b"Unsaved changes");
            save_quiet = false;
        }
        _ => {
            // Trim ASCII whitespace for quiet check
            let mut s = custom_save;
            while !s.is_empty() && s[0].is_ascii_whitespace() {
                s = &s[1..];
            }
            while !s.is_empty() && s[s.len() - 1].is_ascii_whitespace() {
                s = &s[..s.len() - 1];
            }
            save_text.extend_from_slice(custom_save);
            save_quiet = s.is_empty()
                || s == b"Kept in this browser"
                || s == b"Saved in this browser";
        }
    }

    // 5. TeX compile status label, announcement & progress
    let mut tex_label = Vec::with_capacity(64);
    let mut tex_announce = Vec::with_capacity(64);
    let mut tex_progress_pct: i32 = -1;
    let mut tex_bar_hidden = false;
    let mut tex_bar_busy = true;
    const ELLIPSIS: &[u8] = "…".as_bytes();

    match tex_kind {
        0 => {
            tex_label.extend_from_slice(b"LaTeX");
            tex_bar_hidden = true;
            tex_bar_busy = false;
        }
        1 => {
            tex_label.extend_from_slice(b"Starting TeX");
            tex_label.extend_from_slice(ELLIPSIS);
        }
        2 => {
            tex_label.extend_from_slice(b"Downloading TeX Live, once: ");
            push_fmt_mb(&mut tex_label, got_bytes);
            tex_label.extend_from_slice(b" of ");
            push_fmt_mb(&mut tex_label, total_bytes);
            tex_announce.extend_from_slice(b"Downloading TeX Live, once");
            tex_announce.extend_from_slice(ELLIPSIS);
            if total_bytes > 0.0 && got_bytes.is_finite() && total_bytes.is_finite() {
                tex_progress_pct = round_js((got_bytes / total_bytes) * 100.0) as i32;
                tex_bar_busy = false;
            }
        }
        3 => {
            tex_label.extend_from_slice(b"Preparing TeX");
            tex_label.extend_from_slice(ELLIPSIS);
        }
        4 => {
            tex_label.extend_from_slice(b"Loading LaTeX");
            tex_label.extend_from_slice(ELLIPSIS);
        }
        5 => {
            tex_label.extend_from_slice(b"Fetching packages");
            tex_label.extend_from_slice(ELLIPSIS);
        }
        6 => {
            if let Some(el) = engine_label(tex_engine) {
                tex_label.extend_from_slice(el);
                tex_label.extend_from_slice(b": typesetting");
            } else {
                tex_label.extend_from_slice(b"Typesetting");
            }
            if pass_no > 1 {
                tex_label.extend_from_slice(b", pass ");
                push_u64(&mut tex_label, pass_no as u64);
            }
            tex_label.extend_from_slice(ELLIPSIS);
        }
        7 => {
            tex_label.extend_from_slice(b"Writing the PDF (");
            if tool.is_empty() {
                tex_label.extend_from_slice(b"xdvipdfmx");
            } else {
                tex_label.extend_from_slice(tool);
            }
            tex_label.push(b')');
            tex_label.extend_from_slice(ELLIPSIS);
        }
        8 => {
            tex_label.extend_from_slice(b"Running ");
            tex_label.extend_from_slice(tool);
            tex_label.extend_from_slice(ELLIPSIS);
        }
        9 => {
            tex_label.extend_from_slice(b"Fetching ");
            tex_label.extend_from_slice(tool);
            tex_label.extend_from_slice(b", once");
            tex_label.extend_from_slice(ELLIPSIS);
        }
        10 => {
            tex_label.extend_from_slice(b"Bibliography");
            tex_label.extend_from_slice(ELLIPSIS);
        }
        11 => {
            tex_label.extend_from_slice(b"Fetching biber for biblatex, once");
            tex_label.extend_from_slice(ELLIPSIS);
        }
        12 => {
            tex_label.extend_from_slice(b"Bibliography (biber)");
            tex_label.extend_from_slice(ELLIPSIS);
        }
        _ => {
            tex_label.extend_from_slice(b"LaTeX");
            tex_bar_hidden = true;
            tex_bar_busy = false;
        }
    }
    if tex_announce.is_empty() {
        tex_announce.extend_from_slice(&tex_label);
    }

    // 6. Zoom display
    let zoom_pct: i32 = if px_per_pt > 0.0 && px.is_finite() && px_per_pt.is_finite() {
        round_js((px / px_per_pt) * 100.0) as i32
    } else {
        100
    };
    let zoom_slider = zoom_pct.clamp(25, 400);
    let mut zoom_text = Vec::with_capacity(8);
    push_i64(&mut zoom_text, zoom_pct as i64);
    zoom_text.push(b'%');

    let mut out_flags: u32 = 0;
    if warn_hidden {
        out_flags |= 1;
    }
    if save_quiet {
        out_flags |= 2;
    }
    if tex_bar_hidden {
        out_flags |= 4;
    }
    if tex_bar_busy {
        out_flags |= 8;
    }

    let mut out = Vec::with_capacity(
        20 + 32
            + page_text.len()
            + words_text.len()
            + warn_text.len()
            + nav_badge.len()
            + save_text.len()
            + tex_label.len()
            + tex_announce.len()
            + zoom_text.len(),
    );
    wr_u32(&mut out, page_num);
    wr_i32(&mut out, zoom_pct);
    wr_i32(&mut out, zoom_slider);
    wr_i32(&mut out, tex_progress_pct);
    wr_u32(&mut out, out_flags);
    push_lp(&mut out, &page_text);
    push_lp(&mut out, &words_text);
    push_lp(&mut out, &warn_text);
    push_lp(&mut out, &nav_badge);
    push_lp(&mut out, &save_text);
    push_lp(&mut out, &tex_label);
    push_lp(&mut out, &tex_announce);
    push_lp(&mut out, &zoom_text);

    set_out(out);
    0
}
