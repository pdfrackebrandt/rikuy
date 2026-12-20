use alloc::vec::Vec;

use crate::{
    blank_comments, eq_ascii, group_end, is_ascii_alpha, is_js_ws, push_str, resolve_pre_slice,
    starts_with_ascii, trim_bounds,
};

const ARG: usize = 2000;

const HEAD_CMDS: &[&[u8]] = &[
    b"part",
    b"chapter",
    b"section",
    b"subsection",
    b"subsubsection",
    b"paragraph",
    b"subparagraph",
];

const SIZES: &[&[u8]] = &[
    b"tiny",
    b"scriptsize",
    b"footnotesize",
    b"small",
    b"normalsize",
    b"large",
    b"Large",
    b"LARGE",
    b"huge",
    b"Huge",
];

#[inline]
fn skip_sp(t: &[u16], mut i: usize) -> usize {
    let mut n = 0usize;
    while n < 200 && i < t.len() && is_js_ws(t[i]) {
        i += 1;
        n += 1;
    }
    i
}

#[inline]
fn head_cmd_id(s: &[u16]) -> i32 {
    let mut k = 0;
    while k < HEAD_CMDS.len() {
        if eq_ascii(s, HEAD_CMDS[k]) {
            return k as i32;
        }
        k += 1;
    }
    -1
}

// Record layout per matched line (in order):
// [kind (0=titleformat*, 1=titleformat, 2=titlespacing), cmd_id (0..6), s, e, star (0|1), head,
//   then arg slots (each 4 i32s: [s, e, str_s, str_e], with s=-1 when null):
//   - kind 0: 1 slot  [format]
//   - kind 1: 6 slots [shape, format, label, sep, before, after]
//   - kind 2: 4 slots [left, before, after, right]]
pub(crate) fn scan_title_lines(src: &[u16], end_arg: i32) -> (Vec<i32>, Vec<u16>) {
    let (_, slice_len) = resolve_pre_slice(src, end_arg);
    let pre = blank_comments(&src[..slice_len]);
    let mut out = Vec::new();
    let mut pool = Vec::new();
    let mut pos = 0usize;
    let mut k = 0usize;

    while pos < pre.len() && k < 300 {
        if pre[pos] != b'\\' as u16 {
            pos += 1;
            continue;
        }
        let (is_fmt, cmd_len) = if starts_with_ascii(&pre, pos + 1, b"titleformat") {
            (true, 12usize)
        } else if starts_with_ascii(&pre, pos + 1, b"titlespacing") {
            (false, 13usize)
        } else {
            pos += 1;
            continue;
        };
        k += 1;
        let m_start = pos;
        let mut i = pos + cmd_len;
        let mut star = false;
        if i < pre.len() && pre[i] == b'*' as u16 {
            star = true;
            i += 1;
        }
        while i < pre.len() && is_js_ws(pre[i]) {
            i += 1;
        }
        pos = i;

        if i >= pre.len() || pre[i] != b'{' as u16 {
            continue;
        }
        let z = group_end(&pre, i, ARG, false);
        if z < 0 {
            continue;
        }
        let z_u = z as usize;
        let (mut ca, cb) = trim_bounds(&pre, i + 1, z_u - 1);
        if ca < cb && pre[ca] == b'\\' as u16 {
            ca += 1;
        }
        let cid = head_cmd_id(&pre[ca..cb]);
        if cid < 0 {
            continue;
        }
        i = z_u;
        let head = i as i32;

        let take = |i: &mut usize, want: u8, pool: &mut Vec<u16>| -> Option<[i32; 4]> {
            let j = skip_sp(&pre, *i);
            if j >= pre.len() || pre[j] != want as u16 {
                return None;
            }
            let e = group_end(&pre, j, ARG, false);
            if e < 0 {
                return None;
            }
            let e_u = e as usize;
            *i = e_u;
            let (ss, se) = push_str(pool, &pre[j + 1..e_u - 1]);
            Some([(j + 1) as i32, (e_u - 1) as i32, ss, se])
        };

        if is_fmt && star {
            let Some(f) = take(&mut i, b'{', &mut pool) else {
                continue;
            };
            out.push(0);
            out.push(cid);
            out.push(m_start as i32);
            out.push(i as i32);
            out.push(1);
            out.push(head);
            out.extend_from_slice(&f);
        } else if is_fmt {
            let shape = take(&mut i, b'[', &mut pool).unwrap_or([-1, -1, -1, -1]);
            let Some(a0) = take(&mut i, b'{', &mut pool) else {
                continue;
            };
            let Some(a1) = take(&mut i, b'{', &mut pool) else {
                continue;
            };
            let Some(a2) = take(&mut i, b'{', &mut pool) else {
                continue;
            };
            let Some(a3) = take(&mut i, b'{', &mut pool) else {
                continue;
            };
            let after = take(&mut i, b'[', &mut pool).unwrap_or([-1, -1, -1, -1]);
            out.push(1);
            out.push(cid);
            out.push(m_start as i32);
            out.push(i as i32);
            out.push(0);
            out.push(head);
            out.extend_from_slice(&shape);
            out.extend_from_slice(&a0);
            out.extend_from_slice(&a1);
            out.extend_from_slice(&a2);
            out.extend_from_slice(&a3);
            out.extend_from_slice(&after);
        } else {
            let Some(a0) = take(&mut i, b'{', &mut pool) else {
                continue;
            };
            let Some(a1) = take(&mut i, b'{', &mut pool) else {
                continue;
            };
            let Some(a2) = take(&mut i, b'{', &mut pool) else {
                continue;
            };
            let right = take(&mut i, b'[', &mut pool).unwrap_or([-1, -1, -1, -1]);
            out.push(2);
            out.push(cid);
            out.push(m_start as i32);
            out.push(i as i32);
            out.push(if star { 1 } else { 0 });
            out.push(head);
            out.extend_from_slice(&a0);
            out.extend_from_slice(&a1);
            out.extend_from_slice(&a2);
            out.extend_from_slice(&right);
        }
    }

    (out, pool)
}

// Format field delta record (12 i32s):
// [mask, size_idx, bf, it, sc, sf, tt, align (0=left,1=center,2=right), color_ss, color_se, extra_ss, extra_se]
// mask bits: 1=size, 2=bf, 4=it, 8=sc, 16=sf, 32=tt, 64=align, 128=color
pub(crate) fn scan_format(t: &[u16]) -> (Vec<i32>, Vec<u16>) {
    let mut mask = 0i32;
    let mut size_idx = -1i32;
    let mut bf = 0i32;
    let mut it = 0i32;
    let mut sc = 0i32;
    let mut sf = 0i32;
    let mut tt = 0i32;
    let mut align = 0i32;
    let mut color_ss = -1i32;
    let mut color_se = -1i32;
    let mut extra: Vec<u16> = Vec::new();
    let mut pool: Vec<u16> = Vec::new();

    let mut i = 0usize;
    let mut n = 0usize;
    while i < t.len() && n < 60 {
        i = skip_sp(t, i);
        if i >= t.len() {
            break;
        }
        n += 1;
        if t[i] == b'\\' as u16 && i + 1 < t.len() && is_ascii_alpha(t[i + 1]) {
            let max_e = t.len().min(i + 40);
            let mut j = i + 1;
            while j < max_e && is_ascii_alpha(t[j]) {
                j += 1;
            }
            let w = &t[i + 1..j];
            i = j;
            if eq_ascii(w, b"normalfont") {
                mask |= 1 | 2 | 4 | 8 | 16 | 32;
                bf = 0;
                it = 0;
                sc = 0;
                sf = 0;
                tt = 0;
                size_idx = 4; // normalsize
            } else if let Some(sidx) = SIZES.iter().position(|&p| eq_ascii(w, p)) {
                mask |= 1;
                size_idx = sidx as i32;
            } else if eq_ascii(w, b"bfseries") || eq_ascii(w, b"bf") {
                mask |= 2;
                bf = 1;
            } else if eq_ascii(w, b"mdseries") {
                mask |= 2;
                bf = 0;
            } else if eq_ascii(w, b"itshape") || eq_ascii(w, b"it") || eq_ascii(w, b"slshape") {
                mask |= 4;
                it = 1;
            } else if eq_ascii(w, b"upshape") {
                mask |= 4;
                it = 0;
            } else if eq_ascii(w, b"scshape") || eq_ascii(w, b"sc") {
                mask |= 8;
                sc = 1;
            } else if eq_ascii(w, b"sffamily") || eq_ascii(w, b"sf") {
                mask |= 16 | 32;
                sf = 1;
                tt = 0;
            } else if eq_ascii(w, b"ttfamily") || eq_ascii(w, b"tt") {
                mask |= 16 | 32;
                tt = 1;
                sf = 0;
            } else if eq_ascii(w, b"rmfamily") || eq_ascii(w, b"rm") {
                mask |= 16 | 32;
                sf = 0;
                tt = 0;
            } else if eq_ascii(w, b"filcenter") || eq_ascii(w, b"centering") {
                mask |= 64;
                align = 1;
            } else if eq_ascii(w, b"filleft") || eq_ascii(w, b"raggedleft") {
                mask |= 64;
                align = 2;
            } else if eq_ascii(w, b"filright") || eq_ascii(w, b"raggedright") {
                mask |= 64;
                align = 0;
            } else if eq_ascii(w, b"color") {
                i = skip_sp(t, i);
                let z = if i < t.len() && t[i] == b'{' as u16 {
                    group_end(t, i, ARG, false)
                } else {
                    -1
                };
                if z < 0 {
                    extra.push(b'\\' as u16);
                    for &ch in b"color" {
                        extra.push(ch as u16);
                    }
                    continue;
                }
                let z_u = z as usize;
                let (ca, cb) = trim_bounds(t, i + 1, z_u - 1);
                let (cs, ce) = push_str(&mut pool, &t[ca..cb]);
                mask |= 128;
                color_ss = cs;
                color_se = ce;
                i = z_u;
            } else {
                extra.push(b'\\' as u16);
                extra.extend_from_slice(w);
            }
        } else {
            let z = if t[i] == b'{' as u16 {
                group_end(t, i, ARG, false)
            } else {
                -1
            };
            let e = if z > 0 { z as usize } else { i + 1 };
            extra.extend_from_slice(&t[i..e]);
            i = e;
        }
    }

    let (ess, ese) = if extra.is_empty() {
        (-1, -1)
    } else {
        push_str(&mut pool, &extra)
    };
    let out = alloc::vec![
        mask, size_idx, bf, it, sc, sf, tt, align, color_ss, color_se, ess, ese
    ];
    (out, pool)
}
