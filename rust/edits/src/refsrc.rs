use alloc::vec::Vec;

use crate::{group_end, is_cmd_letter, is_line_term, GROUP_LIMIT};

const CAP: usize = 2000;

#[inline]
fn is_ascii_ws(c: u16) -> bool {
    c == b' ' as u16 || c == b'\t' as u16 || c == b'\n' as u16 || c == b'\n' as u16
}

#[inline]
fn sp(t: &[u16], mut i: usize, b: usize) -> usize {
    let mut k = 0usize;
    while k < 200 && i < b && is_ascii_ws(t[i]) {
        i += 1;
        k += 1;
    }
    i
}

// Record layout per matched call:
// [s, e, star (0|1), opt_s (-1 if null), opt_e, then arg_n * 2 ints: (arg_s, arg_e)]
pub(crate) fn scan_cmd_calls(
    t: &[u16],
    name: &[u16],
    arg_n: i32,
    a_arg: i32,
    b_arg: i32,
    opt: bool,
) -> Vec<i32> {
    let a = if a_arg < 0 { 0 } else { (a_arg as usize).min(t.len()) };
    let b = if b_arg < 0 { 0 } else { (b_arg as usize).min(t.len()) };
    let nlen = name.len();
    let an = if arg_n < 0 { 0 } else { arg_n as usize };
    let mut out = Vec::new();
    let mut pos = a;
    let mut k = 0usize;

    while pos + 1 + nlen <= t.len() && pos < b && k < CAP {
        if t[pos] != b'\\' as u16 {
            pos += 1;
            continue;
        }
        let mut ok = true;
        let mut j = 0;
        while j < nlen {
            if t[pos + 1 + j] != name[j] {
                ok = false;
                break;
            }
            j += 1;
        }
        let after = pos + 1 + nlen;
        if !ok || (after < t.len() && is_cmd_letter(t[after])) {
            pos += 1;
            continue;
        }
        k += 1;
        let m_start = pos;
        let mut i = after;
        let mut star = 0i32;
        if i < t.len() && t[i] == b'*' as u16 {
            star = 1;
            i += 1;
        }
        let (mut os, mut oe) = (-1i32, -1i32);
        if opt {
            let si = sp(t, i, b);
            if si < t.len() && t[si] == b'[' as u16 {
                let z = group_end(t, si, GROUP_LIMIT, true);
                if z > 0 && (z as usize) <= b {
                    os = (si + 1) as i32;
                    oe = z - 1;
                    i = z as usize;
                }
            }
        }
        let mut args: Vec<(i32, i32)> = Vec::with_capacity(an);
        for _ in 0..an {
            i = sp(t, i, b);
            if i < t.len() && t[i] == b'{' as u16 {
                let z = group_end(t, i, GROUP_LIMIT, true);
                if z < 0 || (z as usize) > b {
                    break;
                }
                args.push(((i + 1) as i32, z - 1));
                i = z as usize;
            } else if i < t.len() && t[i] == b'\\' as u16 {
                let max_e = t.len().min(i + 80);
                if i + 1 >= max_e {
                    break;
                }
                let mut w_end = i + 1;
                if is_cmd_letter(t[w_end]) {
                    while w_end < max_e && is_cmd_letter(t[w_end]) {
                        w_end += 1;
                    }
                } else if !is_line_term(t[w_end]) {
                    w_end += 1;
                } else {
                    break;
                }
                args.push((i as i32, w_end as i32));
                i = w_end;
            } else {
                break;
            }
        }
        if args.len() == an {
            out.push(m_start as i32);
            out.push(i as i32);
            out.push(star);
            out.push(os);
            out.push(oe);
            for (as_, ae) in args {
                out.push(as_);
                out.push(ae);
            }
        }
        pos = after.max(i);
    }
    out
}
