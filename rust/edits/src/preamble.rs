use alloc::vec::Vec;

use crate::{
    blank_comments, group_end, is_cmd_letter, is_js_ws, is_line_term, last_nl_before,
    next_nl_from, preamble_end, push_str, resolve_pre_slice, skip_ws_one_nl, starts_with_ascii,
    trim_bounds, GROUP_LIMIT, MAX_PRE,
};

// Parse comma-separated key=value list in raw slice (comments blanked inside).
// Appends 6 i32s per item: [item_s, item_e, key_ss, key_se, val_ss, val_se] (val_ss = -1 for flag).
pub(crate) fn parse_kv_into(raw: &[u16], base: i32, out: &mut Vec<i32>, pool: &mut Vec<u16>) {
    let u = blank_comments(raw);
    let mut start = 0usize;
    let push = |z: usize, start_pos: usize, out: &mut Vec<i32>, pool: &mut Vec<u16>| {
        let (a, b) = trim_bounds(&u, start_pos, z);
        if b > a {
            let mut eq_pos = None;
            let mut k = a;
            while k < b {
                if u[k] == b'=' as u16 {
                    eq_pos = Some(k);
                    break;
                }
                k += 1;
            }
            if let Some(q) = eq_pos {
                let (ka, kb) = trim_bounds(&u, a, q);
                let (va, vb) = trim_bounds(&u, q + 1, b);
                let (kss, kse) = push_str(pool, &u[ka..kb]);
                let (vss, vse) = push_str(pool, &u[va..vb]);
                out.push(base + a as i32);
                out.push(base + b as i32);
                out.push(kss);
                out.push(kse);
                out.push(vss);
                out.push(vse);
            } else {
                let (kss, kse) = push_str(pool, &u[a..b]);
                out.push(base + a as i32);
                out.push(base + b as i32);
                out.push(kss);
                out.push(kse);
                out.push(-1);
                out.push(-1);
            }
        }
    };

    let mut i = 0usize;
    while i < u.len() {
        let c = u[i];
        if c == b'\\' as u16 {
            i += 2;
            continue;
        }
        if c == b'{' as u16 || c == b'[' as u16 {
            let z = group_end(&u, i, GROUP_LIMIT, true);
            if z < 0 {
                break;
            }
            i = z as usize;
            continue;
        }
        if c == b',' as u16 {
            push(i, start, out, pool);
            start = i + 1;
        }
        i += 1;
    }
    push(u.len(), start, out, pool);
}

// Package record layout:
// [cmd (0=usepackage, 1=RequirePackage), s, e, ls, le, os, oe (-1 if none), ns, ne, name_count,
//   then name_count * 4 ints: (name_s, name_e, str_s, str_e)]
pub(crate) fn scan_packages(src: &[u16], end_arg: i32) -> (Vec<i32>, Vec<u16>) {
    let (_, slice_len) = resolve_pre_slice(src, end_arg);
    let pre = blank_comments(&src[..slice_len]);
    let mut out = Vec::new();
    let mut pool = Vec::new();
    let mut pos = 0usize;
    let mut matches = 0usize;
    let mut count = 0usize;
    let mut bad = 0usize;

    while pos < pre.len() && matches < 4000 && count < 2000 {
        if pre[pos] != b'\\' as u16 {
            pos += 1;
            continue;
        }
        let (cmd_id, cmd_len) = if starts_with_ascii(&pre, pos + 1, b"usepackage") {
            (0i32, 11usize)
        } else if starts_with_ascii(&pre, pos + 1, b"RequirePackage") {
            (1i32, 15usize)
        } else {
            pos += 1;
            continue;
        };
        let after = pos + cmd_len;
        if after < pre.len() && is_cmd_letter(pre[after]) {
            pos += 1;
            continue;
        }
        matches += 1;
        let m_start = pos;
        pos = after;

        let mut i = skip_ws_one_nl(&pre, after);
        let (mut os, mut oe) = (-1i32, -1i32);
        if i < pre.len() && pre[i] == b'[' as u16 {
            let e = group_end(&pre, i, GROUP_LIMIT, true);
            if e < 0 {
                bad += 1;
                if bad > 20 {
                    break;
                }
                continue;
            }
            os = (i + 1) as i32;
            oe = (e - 1) as i32;
            i = skip_ws_one_nl(&pre, e as usize);
        }
        if i >= pre.len() || pre[i] != b'{' as u16 {
            continue;
        }
        let e = group_end(&pre, i, GROUP_LIMIT, true);
        if e < 0 {
            bad += 1;
            if bad > 20 {
                break;
            }
            continue;
        }
        let e_u = e as usize;
        let ns = i + 1;
        let ne = e_u - 1;

        let mut z = e_u;
        let sw = skip_ws_one_nl(&pre, z);
        if sw < pre.len() && pre[sw] == b'[' as u16 {
            let v = group_end(&pre, sw, GROUP_LIMIT, true);
            if v > 0 {
                z = v as usize;
            }
        }
        let ls = last_nl_before(&pre, m_start) as i32;
        let nl = next_nl_from(&pre, z);
        let le = if nl < 0 { pre.len() as i32 } else { nl + 1 };

        out.push(cmd_id);
        out.push(m_start as i32);
        out.push(z as i32);
        out.push(ls);
        out.push(le);
        out.push(os);
        out.push(oe);
        out.push(ns as i32);
        out.push(ne as i32);
        let nc_idx = out.len();
        out.push(0);

        // Scan body pre[ns..ne] for /[^,\s][^,]*/g up to 100 matches
        let mut bi = ns;
        let mut k = 0usize;
        let mut ncount = 0i32;
        while bi < ne && k < 100 {
            while bi < ne && (pre[bi] == b',' as u16 || is_js_ws(pre[bi])) {
                bi += 1;
            }
            if bi >= ne {
                break;
            }
            let ms = bi;
            while bi < ne && pre[bi] != b',' as u16 {
                bi += 1;
            }
            k += 1;
            let mut te = bi;
            while te > ms && is_js_ws(pre[te - 1]) {
                te -= 1;
            }
            let (ta, tb) = trim_bounds(&pre, ms, bi);
            if tb > ta {
                let (ss, se) = push_str(&mut pool, &pre[ta..tb]);
                out.push(ms as i32);
                out.push(te as i32);
                out.push(ss);
                out.push(se);
                ncount += 1;
            }
        }
        out[nc_idx] = ncount;
        count += 1;
        pos = e_u;
    }

    (out, pool)
}

// Returns [] if no \documentclass, else:
// [s, e, os, oe (-1 if none), ns, ne, name_ss, name_se, kv_count, then kv_count * 6 ints]
pub(crate) fn scan_doc_class(src: &[u16]) -> (Vec<i32>, Vec<u16>) {
    let end = preamble_end(src);
    let slice_len = if end < 0 {
        src.len().min(MAX_PRE)
    } else {
        src.len().min(end as usize)
    };
    let pre = blank_comments(&src[..slice_len]);
    let mut out = Vec::new();
    let mut pool = Vec::new();

    let mut pos = 0usize;
    let mut found = None;
    while pos + 14 <= pre.len() {
        if pre[pos] == b'\\' as u16
            && starts_with_ascii(&pre, pos + 1, b"documentclass")
            && (pos + 14 >= pre.len() || !is_cmd_letter(pre[pos + 14]))
        {
            found = Some(pos);
            break;
        }
        pos += 1;
    }
    let Some(m_start) = found else {
        return (out, pool);
    };

    let mut i = skip_ws_one_nl(&pre, m_start + 14);
    let (mut os, mut oe) = (-1i32, -1i32);
    if i < pre.len() && pre[i] == b'[' as u16 {
        let z = group_end(&pre, i, GROUP_LIMIT, true);
        if z < 0 {
            return (out, pool);
        }
        os = (i + 1) as i32;
        oe = (z - 1) as i32;
        i = skip_ws_one_nl(&pre, z as usize);
    }
    if i >= pre.len() || pre[i] != b'{' as u16 {
        return (out, pool);
    }
    let z = group_end(&pre, i, GROUP_LIMIT, true);
    if z < 0 {
        return (out, pool);
    }
    let ns = i + 1;
    let ne = (z as usize) - 1;
    let (ta, tb) = trim_bounds(&pre, ns, ne);
    let (nss, nse) = push_str(&mut pool, &pre[ta..tb]);

    out.push(m_start as i32);
    out.push(z);
    out.push(os);
    out.push(oe);
    out.push(ns as i32);
    out.push(ne as i32);
    out.push(nss);
    out.push(nse);
    if os >= 0 {
        parse_kv_into(&src[os as usize..oe as usize], os, &mut out, &mut pool);
    }
    (out, pool)
}

// Returns [] if none, else [s, e, os, oe, as, ae].
pub(crate) fn scan_last_call(src: &[u16], cmd: &[u16], end_arg: i32) -> Vec<i32> {
    let (_, slice_len) = resolve_pre_slice(src, end_arg);
    let pre = blank_comments(&src[..slice_len]);
    let clen = cmd.len();
    let mut last: Option<[i32; 6]> = None;
    let mut pos = 0usize;
    let mut matches = 0usize;

    while pos + 1 + clen <= pre.len() && matches < 1000 {
        if pre[pos] != b'\\' as u16 {
            pos += 1;
            continue;
        }
        let mut ok = true;
        let mut j = 0;
        while j < clen {
            if pre[pos + 1 + j] != cmd[j] {
                ok = false;
                break;
            }
            j += 1;
        }
        let after = pos + 1 + clen;
        if !ok || (after < pre.len() && is_cmd_letter(pre[after])) {
            pos += 1;
            continue;
        }
        matches += 1;
        let m_start = pos;
        pos = after;

        let mut i = skip_ws_one_nl(&pre, after);
        let (mut os, mut oe) = (-1i32, -1i32);
        if i < pre.len() && pre[i] == b'[' as u16 {
            let z = group_end(&pre, i, GROUP_LIMIT, true);
            if z < 0 {
                continue;
            }
            os = (i + 1) as i32;
            oe = (z - 1) as i32;
            i = skip_ws_one_nl(&pre, z as usize);
        }
        if i >= pre.len() || pre[i] != b'{' as u16 {
            continue;
        }
        let z = group_end(&pre, i, GROUP_LIMIT, true);
        if z < 0 {
            continue;
        }
        last = Some([m_start as i32, z, os, oe, (i + 1) as i32, z - 1]);
    }

    match last {
        Some(a) => a.to_vec(),
        None => Vec::new(),
    }
}

fn match_definer(pre: &[u16], pos: usize, kind: i32) -> Option<usize> {
    const CMD_NAMES: &[&[u8]] = &[
        b"newcommand",
        b"renewcommand",
        b"providecommand",
        b"DeclareRobustCommand",
        b"NewDocumentCommand",
        b"RenewDocumentCommand",
        b"ProvideDocumentCommand",
        b"DeclareDocumentCommand",
        b"def",
        b"gdef",
        b"edef",
        b"xdef",
        b"let",
    ];
    const ENV_NAMES: &[&[u8]] = &[
        b"newenvironment",
        b"renewenvironment",
        b"NewDocumentEnvironment",
        b"RenewDocumentEnvironment",
        b"newtheorem",
    ];
    const COLOR_NAMES: &[&[u8]] = &[b"definecolor", b"providecolor", b"colorlet"];
    const COUNTER_NAMES: &[&[u8]] = &[b"newcounter"];
    const LENGTH_NAMES: &[&[u8]] = &[b"newlength"];

    let list = match kind {
        0 => CMD_NAMES,
        1 => ENV_NAMES,
        2 => COLOR_NAMES,
        3 => COUNTER_NAMES,
        4 => LENGTH_NAMES,
        _ => return None,
    };
    for &pat in list {
        if starts_with_ascii(pre, pos + 1, pat) {
            let after = pos + 1 + pat.len();
            if after >= pre.len() || !is_cmd_letter(pre[after]) {
                return Some(after);
            }
        }
    }
    None
}

#[inline]
fn skip_chars(pre: &[u16], mut i: usize, chars: &[u8]) -> usize {
    let mut n = 0usize;
    while n < 64 && i < pre.len() {
        let c = pre[i];
        let mut hit = false;
        for &ch in chars {
            if c == ch as u16 {
                hit = true;
                break;
            }
        }
        if !hit {
            break;
        }
        i += 1;
        n += 1;
    }
    i
}

pub(crate) fn scan_defines(src: &[u16], name: &[u16], kind: i32, end_arg: i32) -> bool {
    let (_, slice_len) = resolve_pre_slice(src, end_arg);
    let pre = blank_comments(&src[..slice_len]);
    let want = if !name.is_empty() && name[0] == b'\\' as u16 {
        &name[1..]
    } else {
        name
    };
    let mut pos = 0usize;
    let mut k = 0usize;

    while pos < pre.len() && k < 5000 {
        if pre[pos] != b'\\' as u16 {
            pos += 1;
            continue;
        }
        let Some(after) = match_definer(&pre, pos, kind) else {
            pos += 1;
            continue;
        };
        k += 1;
        pos = after;

        if kind == 0 || kind == 4 {
            let i = skip_chars(&pre, after, b" 	
*{");
            if i >= pre.len() || pre[i] != b'\\' as u16 {
                continue;
            }
            let max_e = pre.len().min(i + 80);
            if i + 1 >= max_e {
                continue;
            }
            let mut j = i + 1;
            if is_cmd_letter(pre[j]) {
                while j < max_e && is_cmd_letter(pre[j]) {
                    j += 1;
                }
            } else if !is_line_term(pre[j]) {
                j += 1;
            } else {
                continue;
            }
            if &pre[i + 1..j] == want {
                return true;
            }
        } else {
            let mut i = skip_chars(&pre, after, b" 	
*");
            if i < pre.len() && pre[i] == b'[' as u16 {
                let z = group_end(&pre, i, 400, true);
                if z < 0 {
                    continue;
                }
                i = skip_chars(&pre, z as usize, b" 	
");
            }
            if i >= pre.len() || pre[i] != b'{' as u16 {
                continue;
            }
            let mut z = i;
            let mut found_close = false;
            while z < pre.len() {
                if pre[z] == b'}' as u16 {
                    found_close = true;
                    break;
                }
                z += 1;
            }
            if found_close && z > i && z - i < 200 {
                let (ta, tb) = trim_bounds(&pre, i + 1, z);
                if &pre[ta..tb] == want {
                    return true;
                }
            }
        }
    }
    false
}
