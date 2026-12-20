use alloc::vec::Vec;

use crate::{
    blank_comments, eq_ascii, group_end, is_ascii_alpha, is_ascii_digit, is_cmd_letter, is_js_ws,
    last_nl_before, next_nl_from, preamble_end, push_str, skip_ws_one_nl, starts_with_ascii,
    trim_bounds, GROUP_LIMIT, MAX_PRE,
};
use crate::preamble::parse_kv_into;

#[inline]
fn is_hws_only(s: &[u16]) -> bool {
    for &c in s {
        if c != b' ' as u16 && c != b'\t' as u16 {
            return false;
        }
    }
    true
}

// Record stream:
// - tag 0 = newlist: [0, name_ss, name_se, kind (0=itemize,1=enumerate,2=description), depth]
// - tag 1 = setlist: [1, s, e, arg_s, arg_e, name_count, level_mask (bits 0..9), kv_count,
//                     name_count * 2 ints (ss, se), kv_count * 6 ints]
// - tag 2 = label/the: [2, which (0=labelitem,1=labelenum,2=theenum), level (1..4),
//                       val_ss, val_se, s, e, vs, ve, ls (-1 if line null), le]
pub(crate) fn scan_list_setup(src: &[u16], end_arg: i32) -> (Vec<i32>, Vec<u16>) {
    let end = if end_arg < -1 {
        preamble_end(src)
    } else {
        end_arg
    };
    if end < 0 {
        return (Vec::new(), Vec::new());
    }
    let slice_len = src.len().min((end as usize).min(MAX_PRE));
    let pre = blank_comments(&src[..slice_len]);
    let mut out = Vec::new();
    let mut pool = Vec::new();
    let mut pos = 0usize;
    let mut n = 0usize;

    while pos < pre.len() && n < 3000 {
        if pre[pos] != b'\\' as u16 {
            pos += 1;
            continue;
        }
        let (cmd_kind, cmd_len) = if starts_with_ascii(&pre, pos + 1, b"setlist") {
            (0u8, 8usize)
        } else if starts_with_ascii(&pre, pos + 1, b"renewcommand") {
            (1u8, 13usize)
        } else if starts_with_ascii(&pre, pos + 1, b"def") {
            (2u8, 4usize)
        } else if starts_with_ascii(&pre, pos + 1, b"newlist") {
            (3u8, 8usize)
        } else {
            pos += 1;
            continue;
        };
        let after = pos + cmd_len;
        if after < pre.len() && is_cmd_letter(pre[after]) {
            pos += 1;
            continue;
        }
        n += 1;
        let m_start = pos;
        pos = after;
        let mut i = skip_ws_one_nl(&pre, after);

        if cmd_kind == 3 {
            // \newlist{name}{itemize|enumerate|description}{digit} within pre[i..i+120]
            let lim = pre.len().min(i + 120);
            let mut j = i;
            if j >= lim || pre[j] != b'{' as u16 {
                continue;
            }
            j += 1;
            while j < lim && is_js_ws(pre[j]) {
                j += 1;
            }
            let ns = j;
            while j < lim && is_ascii_alpha(pre[j]) {
                j += 1;
            }
            let alpha_len = j - ns;
            if alpha_len == 0 || alpha_len > 40 {
                continue;
            }
            if j < lim && pre[j] == b'*' as u16 {
                j += 1;
            }
            let ne = j;
            while j < lim && is_js_ws(pre[j]) {
                j += 1;
            }
            if j >= lim || pre[j] != b'}' as u16 {
                continue;
            }
            j += 1;
            while j < lim && is_js_ws(pre[j]) {
                j += 1;
            }
            if j >= lim || pre[j] != b'{' as u16 {
                continue;
            }
            j += 1;
            while j < lim && is_js_ws(pre[j]) {
                j += 1;
            }
            let ts = j;
            while j < lim && is_ascii_alpha(pre[j]) {
                j += 1;
            }
            let te = j;
            let tkind = if eq_ascii(&pre[ts..te], b"itemize") {
                0i32
            } else if eq_ascii(&pre[ts..te], b"enumerate") {
                1i32
            } else if eq_ascii(&pre[ts..te], b"description") {
                2i32
            } else {
                continue;
            };
            while j < lim && is_js_ws(pre[j]) {
                j += 1;
            }
            if j >= lim || pre[j] != b'}' as u16 {
                continue;
            }
            j += 1;
            while j < lim && is_js_ws(pre[j]) {
                j += 1;
            }
            if j >= lim || pre[j] != b'{' as u16 {
                continue;
            }
            j += 1;
            while j < lim && is_js_ws(pre[j]) {
                j += 1;
            }
            if j >= lim || !is_ascii_digit(pre[j]) {
                continue;
            }
            let depth = (pre[j] - b'0' as u16) as i32;
            j += 1;
            while j < lim && is_js_ws(pre[j]) {
                j += 1;
            }
            if j >= lim || pre[j] != b'}' as u16 {
                continue;
            }
            let (nss, nse) = push_str(&mut pool, &pre[ns..ne]);
            out.push(0);
            out.push(nss);
            out.push(nse);
            out.push(tkind);
            out.push(depth);
            continue;
        }

        if cmd_kind == 0 {
            if i < pre.len() && pre[i] == b'*' as u16 {
                i = skip_ws_one_nl(&pre, i + 1);
            }
            let mut names_list: Vec<(i32, i32)> = Vec::new();
            let mut level_mask = 0i32;
            if i < pre.len() && pre[i] == b'[' as u16 {
                let z = group_end(&pre, i, 400, true);
                if z < 0 {
                    continue;
                }
                let z_u = z as usize;
                let opt = &pre[i + 1..z_u - 1];
                let mut op = 0usize;
                while op <= opt.len() {
                    let mut oe = op;
                    while oe < opt.len() && opt[oe] != b',' as u16 {
                        oe += 1;
                    }
                    let (pa, pb) = trim_bounds(opt, op, oe);
                    if pb > pa {
                        let part = &opt[pa..pb];
                        if part.len() == 1 && is_ascii_digit(part[0]) {
                            let d = (part[0] - b'0' as u16) as i32;
                            level_mask |= 1 << d;
                        } else {
                            names_list.push(push_str(&mut pool, part));
                        }
                    }
                    if oe == opt.len() {
                        break;
                    }
                    op = oe + 1;
                }
                i = skip_ws_one_nl(&pre, z_u);
            }
            if i >= pre.len() || pre[i] != b'{' as u16 {
                continue;
            }
            let z = group_end(&pre, i, GROUP_LIMIT, true);
            if z < 0 {
                continue;
            }
            let z_u = z as usize;
            out.push(1);
            out.push(m_start as i32);
            out.push(z);
            out.push((i + 1) as i32);
            out.push((z_u - 1) as i32);
            out.push(names_list.len() as i32);
            out.push(level_mask);
            let kvc_idx = out.len();
            out.push(0);
            for (ss, se) in names_list {
                out.push(ss);
                out.push(se);
            }
            let before = out.len();
            parse_kv_into(&src[i + 1..z_u - 1], (i + 1) as i32, &mut out, &mut pool);
            out[kvc_idx] = ((out.len() - before) / 6) as i32;
            pos = z_u;
            continue;
        }

        // renewcommand / def
        if i < pre.len() && pre[i] == b'*' as u16 {
            i = skip_ws_one_nl(&pre, i + 1);
        }
        let br = i < pre.len() && pre[i] == b'{' as u16;
        if br {
            i = skip_ws_one_nl(&pre, i + 1);
        }
        let lim = pre.len().min(i + 20);
        if i >= lim || pre[i] != b'\\' as u16 {
            continue;
        }
        let (which, base_len) = if starts_with_ascii(&pre, i + 1, b"labelitem") {
            (0i32, 10usize)
        } else if starts_with_ascii(&pre, i + 1, b"labelenum") {
            (1i32, 10usize)
        } else if starts_with_ascii(&pre, i + 1, b"theenum") {
            (2i32, 8usize)
        } else {
            continue;
        };
        let rpos = i + base_len;
        let (lvl, rlen) = if rpos + 2 <= lim && starts_with_ascii(&pre, rpos, b"iv") {
            (4i32, 2usize)
        } else if rpos + 3 <= lim && starts_with_ascii(&pre, rpos, b"iii") {
            (3i32, 3usize)
        } else if rpos + 2 <= lim && starts_with_ascii(&pre, rpos, b"ii") {
            (2i32, 2usize)
        } else if rpos + 1 <= lim && pre[rpos] == b'i' as u16 {
            (1i32, 1usize)
        } else {
            continue;
        };
        let w_end = rpos + rlen;
        if w_end < lim && is_cmd_letter(pre[w_end]) {
            continue;
        }
        i = w_end;
        if br {
            i = skip_ws_one_nl(&pre, i);
            if i >= pre.len() || pre[i] != b'}' as u16 {
                continue;
            }
            i += 1;
        }
        i = skip_ws_one_nl(&pre, i);
        if i >= pre.len() || pre[i] != b'{' as u16 {
            continue;
        }
        let z = group_end(&pre, i, 2000, true);
        if z < 0 {
            continue;
        }
        let z_u = z as usize;
        let (va, vb) = trim_bounds(src, i + 1, z_u - 1);
        let (vss, vse) = push_str(&mut pool, &src[va..vb]);
        let ls = last_nl_before(&pre, m_start);
        let nl = next_nl_from(&pre, z_u);
        let le_line = if nl < 0 { pre.len() } else { nl as usize };
        let whole = is_hws_only(&pre[ls..m_start]) && is_hws_only(&pre[z_u..le_line]);
        let (out_ls, out_le) = if whole {
            (
                ls as i32,
                if nl < 0 { pre.len() as i32 } else { nl + 1 },
            )
        } else {
            (-1, -1)
        };
        out.push(2);
        out.push(which);
        out.push(lvl);
        out.push(vss);
        out.push(vse);
        out.push(m_start as i32);
        out.push(z);
        out.push((i + 1) as i32);
        out.push((z_u - 1) as i32);
        out.push(out_ls);
        out.push(out_le);
        pos = z_u;
    }

    (out, pool)
}
