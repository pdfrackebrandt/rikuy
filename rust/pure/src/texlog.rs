//! src/tex.js parseTeXLog: 79-char line unwrapping, paren file stack, error/warning/overfull extraction.

use alloc::vec::Vec;
use crate::{is_ascii_alnum, is_ascii_digit, is_js_ws};

const SEV_ERROR: i32 = 0;
const SEV_WARN: i32 = 1;
const SEV_INFO: i32 = 2;

#[inline]
fn starts_with_ascii(s: &[u16], i: usize, pat: &[u8]) -> bool {
    if i + pat.len() > s.len() {
        return false;
    }
    for k in 0..pat.len() {
        if s[i + k] != pat[k] as u16 {
            return false;
        }
    }
    true
}

#[inline]
fn eq_ascii(s: &[u16], pat: &[u8]) -> bool {
    s.len() == pat.len() && starts_with_ascii(s, 0, pat)
}

#[inline]
fn trim_slice(s: &[u16]) -> &[u16] {
    let mut a = 0;
    let mut b = s.len();
    while a < b && is_js_ws(s[a]) {
        a += 1;
    }
    while b > a && is_js_ws(s[b - 1]) {
        b -= 1;
    }
    &s[a..b]
}

fn push_str(pool: &mut Vec<u16>, s: &[u16]) -> (i32, i32) {
    let a = pool.len() as i32;
    pool.extend_from_slice(s);
    (a, pool.len() as i32)
}

fn push_collapsed_ws(pool: &mut Vec<u16>, prefix: Option<&[u16]>, s: &[u16]) -> (i32, i32) {
    let a = pool.len() as i32;
    if let Some(p) = prefix {
        pool.extend_from_slice(p);
        pool.push(b':' as u16);
        pool.push(b' ' as u16);
    }
    let trimmed = trim_slice(s);
    let mut in_ws = false;
    for &c in trimmed {
        if is_js_ws(c) {
            if !in_ws {
                pool.push(b' ' as u16);
                in_ws = true;
            }
        } else {
            pool.push(c);
            in_ws = false;
        }
    }
    (a, pool.len() as i32)
}

fn parse_u32(s: &[u16]) -> Option<i32> {
    if s.is_empty() {
        return None;
    }
    let mut val: i64 = 0;
    for &c in s {
        if !is_ascii_digit(c) {
            return None;
        }
        val = val * 10 + (c - b'0' as u16) as i64;
        if val > i32::MAX as i64 {
            return None;
        }
    }
    Some(val as i32)
}

// /^(?:\.\/)?([^\s:()][^:()]*?\.[A-Za-z0-9]+):(\d+): (.*)$/
fn match_file_line(l: &[u16]) -> Option<(&[u16], i32, &[u16])> {
    let n = l.len();
    let start = if n >= 2 && l[0] == b'.' as u16 && l[1] == b'/' as u16 {
        2
    } else {
        0
    };
    if start >= n {
        return None;
    }
    let first = l[start];
    if is_js_ws(first) || first == b':' as u16 || first == b'(' as u16 || first == b')' as u16 {
        return None;
    }
    // Find first ':' (stopping on '(' or ')')
    let mut colon = start + 1;
    while colon < n {
        let c = l[colon];
        if c == b':' as u16 {
            break;
        }
        if c == b'(' as u16 || c == b')' as u16 {
            return None;
        }
        colon += 1;
    }
    if colon >= n {
        return None;
    }
    // Verify extension: .[A-Za-z0-9]+ right before colon, with at least 1 char before '.'
    let mut dot = colon;
    while dot > start && is_ascii_alnum(l[dot - 1]) {
        dot -= 1;
    }
    if dot == colon || dot <= start + 1 || l[dot - 1] != b'.' as u16 {
        return None;
    }
    // After first ':': (\d+): (.*)
    let dig_s = colon + 1;
    let mut dig_e = dig_s;
    while dig_e < n && is_ascii_digit(l[dig_e]) {
        dig_e += 1;
    }
    if dig_e == dig_s || dig_e + 1 >= n || l[dig_e] != b':' as u16 || l[dig_e + 1] != b' ' as u16 {
        return None;
    }
    let line_no = parse_u32(&l[dig_s..dig_e])?;
    Some((&l[start..colon], line_no, &l[dig_e + 2..]))
}

// /^l\.(\d+) (.*)$/
fn match_l_dot_space(l: &[u16]) -> Option<(i32, &[u16])> {
    if l.len() < 4 || l[0] != b'l' as u16 || l[1] != b'.' as u16 {
        return None;
    }
    let mut k = 2;
    while k < l.len() && is_ascii_digit(l[k]) {
        k += 1;
    }
    if k == 2 || k >= l.len() || l[k] != b' ' as u16 {
        return None;
    }
    Some((parse_u32(&l[2..k])?, &l[k + 1..]))
}

// /^l\.(\d+)/
fn match_l_dot(l: &[u16]) -> Option<i32> {
    if l.len() < 3 || l[0] != b'l' as u16 || l[1] != b'.' as u16 {
        return None;
    }
    let mut k = 2;
    while k < l.len() && is_ascii_digit(l[k]) {
        k += 1;
    }
    if k == 2 {
        return None;
    }
    parse_u32(&l[2..k])
}

// /^(LaTeX|Package \S+) Error: /
fn is_latex_or_pkg_error(msg: &[u16]) -> bool {
    if starts_with_ascii(msg, 0, b"LaTeX Error: ") {
        return true;
    }
    if starts_with_ascii(msg, 0, b"Package ") {
        let mut k = 8;
        while k < msg.len() && !is_js_ws(msg[k]) {
            k += 1;
        }
        if k > 8 && starts_with_ascii(msg, k, b" Error: ") {
            return true;
        }
    }
    false
}

// /^(?:LaTeX|Package (\S+)) Warning: (.*)$/
fn match_warning(l: &[u16]) -> Option<(Option<&[u16]>, &[u16])> {
    if starts_with_ascii(l, 0, b"LaTeX Warning: ") {
        return Some((None, &l[15..]));
    }
    if starts_with_ascii(l, 0, b"Package ") {
        let mut k = 8;
        while k < l.len() && !is_js_ws(l[k]) {
            k += 1;
        }
        if k > 8 && starts_with_ascii(l, k, b" Warning: ") {
            return Some((Some(&l[8..k]), &l[k + 10..]));
        }
    }
    None
}

// /^\(\S+\)\s/ and strip /^\(\S+\)\s+/
fn strip_warn_cont(l: &[u16]) -> Option<&[u16]> {
    if l.len() < 4 || l[0] != b'(' as u16 {
        return None;
    }
    let mut k = 1;
    while k < l.len() && !is_js_ws(l[k]) && l[k] != b')' as u16 {
        k += 1;
    }
    // Wait: JS regex is /^\(\S+\)\s/, where \S+ CAN contain ')' if backtracking finds a later ')' before \s!
    // Handle exact semantics: find last ')' before a whitespace where everything between '(' and ')' is \S.
    let mut end_non_ws = 1;
    while end_non_ws < l.len() && !is_js_ws(l[end_non_ws]) {
        end_non_ws += 1;
    }
    if end_non_ws < 3 || end_non_ws >= l.len() || l[end_non_ws - 1] != b')' as u16 {
        return None;
    }
    let mut rest = end_non_ws;
    while rest < l.len() && is_js_ws(l[rest]) {
        rest += 1;
    }
    Some(&l[rest..])
}

// /on input line (\d+)/
fn find_input_line(s: &[u16]) -> Option<i32> {
    let pat = b"on input line ";
    if s.len() <= pat.len() {
        return None;
    }
    let mut i = 0;
    while i + pat.len() < s.len() {
        if starts_with_ascii(s, i, pat) {
            let ds = i + pat.len();
            let mut de = ds;
            while de < s.len() && is_ascii_digit(s[de]) {
                de += 1;
            }
            if de > ds {
                return parse_u32(&s[ds..de]);
            }
        }
        i += 1;
    }
    None
}

#[inline]
fn eq_ignore_ascii_case(s: &[u16], i: usize, pat_lower: &[u8]) -> bool {
    if i + pat_lower.len() > s.len() {
        return false;
    }
    for k in 0..pat_lower.len() {
        let mut c = s[i + k];
        if c >= b'A' as u16 && c <= b'Z' as u16 {
            c += 32;
        }
        if c != pat_lower[k] as u16 {
            return false;
        }
    }
    true
}

// /undefined|Citation|Reference|not found|Rerun/i
fn is_warn_sev(s: &[u16]) -> bool {
    for i in 0..s.len() {
        let mut c = s[i];
        if c >= b'A' as u16 && c <= b'Z' as u16 {
            c += 32;
        }
        match c as u8 {
            b'u' if eq_ignore_ascii_case(s, i, b"undefined") => return true,
            b'c' if eq_ignore_ascii_case(s, i, b"citation") => return true,
            b'r' if eq_ignore_ascii_case(s, i, b"reference")
                || eq_ignore_ascii_case(s, i, b"rerun") =>
            {
                return true;
            }
            b'n' if eq_ignore_ascii_case(s, i, b"not found") => return true,
            _ => {}
        }
    }
    false
}

// /^(Overfull|Underfull) \\[hv]box \(([^)]*)\).*?lines? (\d+)/
fn match_overfull(l: &[u16]) -> Option<(bool, &[u16], i32)> {
    let (is_over, off) = if starts_with_ascii(l, 0, b"Overfull \\") {
        (true, 10)
    } else if starts_with_ascii(l, 0, b"Underfull \\") {
        (false, 11)
    } else {
        return None;
    };
    if off + 6 >= l.len() {
        return None;
    }
    if (l[off] != b'h' as u16 && l[off] != b'v' as u16)
        || !starts_with_ascii(l, off + 1, b"box (")
    {
        return None;
    }
    let bs = off + 6;
    let mut be = bs;
    while be < l.len() && l[be] != b')' as u16 {
        be += 1;
    }
    if be >= l.len() {
        return None;
    }
    // Find earliest "line " or "lines " followed by digits
    let mut k = be + 1;
    while k + 5 < l.len() {
        if starts_with_ascii(l, k, b"line") {
            let mut q = k + 4;
            if q < l.len() && l[q] == b's' as u16 {
                q += 1;
            }
            if q < l.len() && l[q] == b' ' as u16 {
                let ds = q + 1;
                let mut de = ds;
                while de < l.len() && is_ascii_digit(l[de]) {
                    de += 1;
                }
                if de > ds {
                    return Some((is_over, &l[bs..be], parse_u32(&l[ds..de])?));
                }
            }
        }
        k += 1;
    }
    None
}

#[inline]
fn starts_with_path(s: &[u16], i: usize) -> bool {
    if i >= s.len() {
        return false;
    }
    if s[i] == b'/' as u16 {
        return true;
    }
    if s[i] == b'.' as u16 {
        if i + 1 < s.len() && s[i + 1] == b'/' as u16 {
            return true;
        }
        if i + 2 < s.len() && s[i + 1] == b'.' as u16 && s[i + 2] == b'/' as u16 {
            return true;
        }
    }
    false
}

fn track(l: &[u16], scratch: &mut Vec<u16>, stack: &mut Vec<(usize, usize)>, path_pool: &mut Vec<u16>) {
    // Remove /\((?!\.{0,2}\/)[^()]*\)/g
    scratch.clear();
    let n = l.len();
    let mut i = 0;
    while i < n {
        if l[i] == b'(' as u16 && !starts_with_path(l, i + 1) {
            let mut q = i + 1;
            while q < n && l[q] != b'(' as u16 && l[q] != b')' as u16 {
                q += 1;
            }
            if q < n && l[q] == b')' as u16 {
                i = q + 1;
                continue;
            }
        }
        scratch.push(l[i]);
        i += 1;
    }
    // Match /\((\.{0,2}\/[^\s()]+)|\)/g
    let m = scratch.len();
    i = 0;
    while i < m {
        if scratch[i] == b'(' as u16 && starts_with_path(scratch, i + 1) {
            let ps = i + 1;
            let mut pe = ps;
            while pe < m && !is_js_ws(scratch[pe]) && scratch[pe] != b'(' as u16 && scratch[pe] != b')' as u16 {
                pe += 1;
            }
            // Must have at least 1 char after '/'
            let slash_end = if scratch[ps] == b'/' as u16 {
                ps + 1
            } else if scratch[ps + 1] == b'/' as u16 {
                ps + 2
            } else {
                ps + 3
            };
            if pe > slash_end {
                let a = path_pool.len();
                path_pool.extend_from_slice(&scratch[ps..pe]);
                stack.push((a, path_pool.len()));
                i = pe;
                continue;
            }
        } else if scratch[i] == b')' as u16 {
            stack.pop();
        }
        i += 1;
    }
}

fn here<'a>(stack: &[(usize, usize)], path_pool: &'a [u16]) -> Option<&'a [u16]> {
    for &(a, b) in stack.iter().rev() {
        let p = &path_pool[a..b];
        if p.len() >= 2 && p[0] == b'.' as u16 && p[1] == b'/' as u16 {
            return Some(&p[2..]);
        }
    }
    None
}

pub fn run(log: &[u16]) -> (Vec<i32>, Vec<u16>) {
    let mut out = Vec::new();
    let mut pool = Vec::new();
    if log.is_empty() {
        return (out, pool);
    }

    // Split on '\n' into raw spans
    let mut raw: Vec<(usize, usize)> = Vec::with_capacity(log.len() / 50 + 16);
    let mut start = 0;
    for i in 0..log.len() {
        if log[i] == b'\n' as u16 {
            raw.push((start, i));
            start = i + 1;
        }
    }
    raw.push((start, log.len()));

    // Unwrap 79-char lines into joined buffer
    let mut joined: Vec<u16> = Vec::with_capacity(log.len());
    let mut lines: Vec<(usize, usize)> = Vec::with_capacity(raw.len());
    let mut ri = 0;
    while ri < raw.len() {
        let ls = joined.len();
        let (a, b) = raw[ri];
        joined.extend_from_slice(&log[a..b]);
        while raw[ri].1 - raw[ri].0 == 79 && ri + 1 < raw.len() {
            ri += 1;
            let (na, nb) = raw[ri];
            joined.extend_from_slice(&log[na..nb]);
        }
        lines.push((ls, joined.len()));
        ri += 1;
    }

    let mut stack: Vec<(usize, usize)> = Vec::with_capacity(32);
    let mut path_pool: Vec<u16> = Vec::with_capacity(1024);
    let mut scratch: Vec<u16> = Vec::with_capacity(256);
    let mut msg_buf: Vec<u16> = Vec::with_capacity(256);
    let mut ctx_buf: Vec<u16> = Vec::with_capacity(256);

    let nlines = lines.len();
    for i in 0..nlines {
        let (la, lb) = lines[i];
        let l = &joined[la..lb];

        if let Some((file_s, line_no, msg0)) = match_file_line(l) {
            msg_buf.clear();
            msg_buf.extend_from_slice(msg0);
            ctx_buf.clear();
            let k_end = (i + 8).min(nlines);
            for k in (i + 1)..k_end {
                let (ka, kb) = lines[k];
                if let Some((_, c2)) = match_l_dot_space(&joined[ka..kb]) {
                    ctx_buf.extend_from_slice(c2);
                    if k + 1 < nlines {
                        let (na, nb) = lines[k + 1];
                        ctx_buf.extend_from_slice(trim_slice(&joined[na..nb]));
                    }
                    break;
                }
            }
            if is_latex_or_pkg_error(&msg_buf)
                && !msg_buf.ends_with(&[b'.' as u16])
                && i + 1 < nlines
            {
                let (na, nb) = lines[i + 1];
                let next_l = &joined[na..nb];
                if !next_l.is_empty() && !is_js_ws(next_l[0]) && match_file_line(next_l).is_none()
                {
                    msg_buf.push(b' ' as u16);
                    msg_buf.extend_from_slice(trim_slice(next_l));
                }
            }
            let in_tree = !file_s.is_empty() && file_s[0] == b'/' as u16;
            let (fs, fe) = if in_tree {
                match here(&stack, &path_pool) {
                    Some(h) => push_str(&mut pool, h),
                    None => (-1, -1),
                }
            } else {
                push_str(&mut pool, file_s)
            };
            let out_line = if in_tree { -1 } else { line_no };
            let (ms, me) = push_collapsed_ws(&mut pool, None, &msg_buf);
            let mut has_runaway = 0;
            let (cs, ce) = if i >= 2
                && eq_ascii(&joined[lines[i - 2].0..lines[i - 2].1], b"Runaway argument?")
                && !trim_slice(&joined[lines[i - 1].0..lines[i - 1].1]).is_empty()
            {
                has_runaway = 1;
                push_str(&mut pool, &joined[lines[i - 1].0..lines[i - 1].1])
            } else if in_tree {
                let p = pool.len() as i32;
                (p, p)
            } else {
                push_str(&mut pool, &ctx_buf)
            };
            out.extend_from_slice(&[SEV_ERROR, fs, fe, out_line, ms, me, cs, ce, has_runaway]);
            continue;
        }

        if !l.is_empty() && l[0] == b'!' as u16 {
            let mut c_line: Option<i32> = None;
            let k_end = (i + 10).min(nlines);
            for k in (i + 1)..k_end {
                let (ka, kb) = lines[k];
                if let Some(ln) = match_l_dot(&joined[ka..kb]) {
                    c_line = Some(ln);
                    break;
                }
            }
            let f = here(&stack, &path_pool);
            let (fs, fe) = match f {
                Some(h) => push_str(&mut pool, h),
                None => (-1, -1),
            };
            let out_line = match (c_line, f) {
                (Some(ln), Some(_)) => ln,
                _ => -1,
            };
            let mut m0 = 1;
            while m0 < l.len() && is_js_ws(l[m0]) {
                m0 += 1;
            }
            let (ms, me) = push_str(&mut pool, trim_slice(&l[m0..]));
            let mut has_runaway = 0;
            let (cs, ce) = if c_line.is_none()
                && i >= 2
                && eq_ascii(&joined[lines[i - 2].0..lines[i - 2].1], b"Runaway argument?")
                && !trim_slice(&joined[lines[i - 1].0..lines[i - 1].1]).is_empty()
            {
                has_runaway = 1;
                push_str(&mut pool, &joined[lines[i - 1].0..lines[i - 1].1])
            } else {
                (-1, -1)
            };
            out.extend_from_slice(&[SEV_ERROR, fs, fe, out_line, ms, me, cs, ce, has_runaway]);
            continue;
        }

        if let Some((pkg, msg0)) = match_warning(l) {
            msg_buf.clear();
            msg_buf.extend_from_slice(msg0);
            let mut k = i + 1;
            while k < nlines {
                let (ka, kb) = lines[k];
                if let Some(cont) = strip_warn_cont(&joined[ka..kb]) {
                    msg_buf.push(b' ' as u16);
                    msg_buf.extend_from_slice(cont);
                    k += 1;
                } else {
                    break;
                }
            }
            let out_line = find_input_line(&msg_buf).unwrap_or(-1);
            let sev = if is_warn_sev(&msg_buf) {
                SEV_WARN
            } else {
                SEV_INFO
            };
            let (fs, fe) = match here(&stack, &path_pool) {
                Some(h) => push_str(&mut pool, h),
                None => (-1, -1),
            };
            let (ms, me) = push_collapsed_ws(&mut pool, pkg, &msg_buf);
            out.extend_from_slice(&[sev, fs, fe, out_line, ms, me, -1, -1, 0]);
            track(l, &mut scratch, &mut stack, &mut path_pool);
            continue;
        }

        if let Some((is_over, amt, ln)) = match_overfull(l) {
            if is_over {
                let (fs, fe) = match here(&stack, &path_pool) {
                    Some(h) => push_str(&mut pool, h),
                    None => (-1, -1),
                };
                let ms = pool.len() as i32;
                for &b in b"Overfull line (" {
                    pool.push(b as u16);
                }
                pool.extend_from_slice(amt);
                pool.push(b')' as u16);
                let me = pool.len() as i32;
                out.extend_from_slice(&[SEV_INFO, fs, fe, ln, ms, me, -1, -1, 0]);
            }
        }
        track(l, &mut scratch, &mut stack, &mut path_pool);
    }

    (out, pool)
}
