//! src/problems.js: scrub + single-pass scanner + O(log L) line table.

use alloc::vec::Vec;
use crate::{is_ascii_alpha, is_js_ws, is_line_term, is_word_char};

pub const FLAG_LASTPAGE: i32 = 1;
pub const FLAG_RIKUY: i32 = 2;
pub const FLAG_BIBITEM: i32 = 4;

pub const TAG_LABEL: i32 = 1;
pub const TAG_REF: i32 = 2;
pub const TAG_CITE: i32 = 3;
pub const TAG_BEGIN: i32 = 4;
pub const TAG_END: i32 = 5;
pub const TAG_BRACE_CLOSE: i32 = 6;
pub const TAG_BRACE_OPEN: i32 = 7;
pub const TAG_INPUT: i32 = 8;
pub const TAG_IMG: i32 = 9;
pub const TAG_WIDGET: i32 = 10;

#[inline]
fn eq_ascii(s: &[u16], pat: &[u8]) -> bool {
    if s.len() != pat.len() {
        return false;
    }
    for i in 0..pat.len() {
        if s[i] != pat[i] as u16 {
            return false;
        }
    }
    true
}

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

fn contains_word(s: &[u16], word: &[u8]) -> bool {
    let n = s.len();
    let m = word.len();
    if n < m {
        return false;
    }
    let mut i = 0;
    while i + m <= n {
        if starts_with_ascii(s, i, word) {
            let left_ok = i == 0 || !is_word_char(s[i - 1]);
            let right_ok = i + m == n || !is_word_char(s[i + m]);
            if left_ok && right_ok {
                return true;
            }
        }
        i += 1;
    }
    false
}

fn is_verbatim_env(env: &[u16]) -> bool {
    eq_ascii(env, b"verbatim")
        || eq_ascii(env, b"verbatim*")
        || eq_ascii(env, b"lstlisting")
        || eq_ascii(env, b"minted")
        || eq_ascii(env, b"comment")
        || eq_ascii(env, b"Verbatim")
}

fn is_ref_cmd(name: &[u16]) -> bool {
    eq_ascii(name, b"ref")
        || eq_ascii(name, b"eqref")
        || eq_ascii(name, b"pageref")
        || eq_ascii(name, b"autoref")
        || eq_ascii(name, b"cref")
        || eq_ascii(name, b"Cref")
        || eq_ascii(name, b"nameref")
        || eq_ascii(name, b"vref")
        || eq_ascii(name, b"labelcref")
}

fn is_cite_cmd(name: &[u16]) -> bool {
    let base = if name.len() > 2 && name[0] == b'n' as u16 && name[1] == b'o' as u16 {
        &name[2..]
    } else {
        name
    };
    eq_ascii(base, b"cite")
        || eq_ascii(base, b"citep")
        || eq_ascii(base, b"citet")
        || eq_ascii(base, b"citealp")
        || eq_ascii(base, b"citealt")
        || eq_ascii(base, b"citeauthor")
        || eq_ascii(base, b"citeyear")
        || eq_ascii(base, b"citeyearpar")
        || eq_ascii(base, b"parencite")
        || eq_ascii(base, b"textcite")
        || eq_ascii(base, b"autocite")
        || eq_ascii(base, b"footcite")
        || eq_ascii(base, b"smartcite")
        || eq_ascii(base, b"supercite")
        || eq_ascii(base, b"Cite")
        || eq_ascii(base, b"Citep")
        || eq_ascii(base, b"Citet")
        || eq_ascii(base, b"Parencite")
        || eq_ascii(base, b"Textcite")
        || eq_ascii(base, b"Autocite")
}

// Exact port of src/problems.js scrub(src) + newline index table.
fn scrub(src: &[u16]) -> (Vec<u16>, Vec<u32>) {
    let n = src.len();
    let mut s = Vec::with_capacity(n);
    let mut nls = Vec::with_capacity(n / 40 + 8);
    // Pass 1: copy + record '\n' positions + blank % comments
    let mut i = 0;
    while i < n {
        let c = src[i];
        if c == b'\n' as u16 {
            nls.push(i as u32);
            s.push(c);
            i += 1;
            continue;
        }
        if c == b'%' as u16 && (i == 0 || src[i - 1] != b'\\' as u16) {
            while i < n && !is_line_term(src[i]) {
                s.push(b' ' as u16);
                i += 1;
            }
            continue;
        }
        s.push(c);
        i += 1;
    }

    // Pass 2: blank verbatim environments
    // /(\begin\s*\{(verbatim\*?|lstlisting|minted|comment|Verbatim)\}(?:\[[^\]]*\]|\{[^}]*\})*)([\s\S]*?)(\end\s*\{\2\})/g
    i = 0;
    while i < n {
        if s[i] == b'\\' as u16 && starts_with_ascii(&s, i + 1, b"begin") {
            let mut k = i + 6;
            while k < n && is_js_ws(s[k]) {
                k += 1;
            }
            if k < n && s[k] == b'{' as u16 {
                let env_s = k + 1;
                let mut env_e = env_s;
                while env_e < n && s[env_e] != b'}' as u16 {
                    env_e += 1;
                }
                if env_e < n && is_verbatim_env(&s[env_s..env_e]) {
                    let env_len = env_e - env_s;
                    let mut body_s = env_e + 1;
                    // optional trailing [^]]* or {[^}]*} groups
                    loop {
                        if body_s < n && s[body_s] == b'[' as u16 {
                            let mut q = body_s + 1;
                            while q < n && s[q] != b']' as u16 {
                                q += 1;
                            }
                            if q < n {
                                body_s = q + 1;
                                continue;
                            }
                        } else if body_s < n && s[body_s] == b'{' as u16 {
                            let mut q = body_s + 1;
                            while q < n && s[q] != b'}' as u16 {
                                q += 1;
                            }
                            if q < n {
                                body_s = q + 1;
                                continue;
                            }
                        }
                        break;
                    }
                    // Find earliest \end\s*{env}
                    let mut scan = body_s;
                    let mut found_end: Option<(usize, usize)> = None;
                    while scan < n {
                        if s[scan] == b'\\' as u16 && starts_with_ascii(&s, scan + 1, b"end") {
                            let mut q = scan + 4;
                            while q < n && is_js_ws(s[q]) {
                                q += 1;
                            }
                            if q < n && s[q] == b'{' as u16 {
                                let es = q + 1;
                                if es + env_len < n
                                    && s[es + env_len] == b'}' as u16
                                    && s[es..es + env_len] == s[env_s..env_e]
                                {
                                    found_end = Some((scan, es + env_len + 1));
                                    break;
                                }
                            }
                        }
                        scan += 1;
                    }
                    if let Some((body_e, after_end)) = found_end {
                        for p in body_s..body_e {
                            if s[p] != b'\n' as u16 {
                                s[p] = b' ' as u16;
                            }
                        }
                        i = after_end;
                        continue;
                    }
                }
            }
        }
        i += 1;
    }

    // Pass 3: blank \(verb|lstinline)\*?([^A-Za-z\s])([\s\S]*?)\2
    i = 0;
    while i < n {
        if s[i] == b'\\' as u16 {
            let cmd_len = if starts_with_ascii(&s, i + 1, b"verb") {
                4
            } else if starts_with_ascii(&s, i + 1, b"lstinline") {
                9
            } else {
                0
            };
            if cmd_len > 0 {
                let mut k = i + 1 + cmd_len;
                if k < n && s[k] == b'*' as u16 {
                    k += 1;
                }
                if k < n && !is_ascii_alpha(s[k]) && !is_js_ws(s[k]) {
                    let delim = s[k];
                    let mut q = k + 1;
                    while q < n && s[q] != delim {
                        q += 1;
                    }
                    if q < n {
                        let end = q + 1;
                        for p in i..end {
                            if !is_line_term(s[p]) {
                                s[p] = b' ' as u16;
                            }
                        }
                        i = end;
                        continue;
                    }
                }
            }
        }
        i += 1;
    }

    (s, nls)
}

#[inline]
fn line_of(nls: &[u32], p: usize) -> i32 {
    let target = p as u32;
    let mut lo = 0usize;
    let mut hi = nls.len();
    while lo < hi {
        let mid = (lo + hi) >> 1;
        if nls[mid] < target {
            lo = mid + 1;
        } else {
            hi = mid;
        }
    }
    (lo + 1) as i32
}

#[inline]
fn skip_ws(s: &[u16], mut k: usize) -> usize {
    while k < s.len() && is_js_ws(s[k]) {
        k += 1;
    }
    k
}

#[inline]
fn read_brace_arg(s: &[u16], k: usize) -> Option<(usize, usize, usize)> {
    if k >= s.len() || s[k] != b'{' as u16 {
        return None;
    }
    let start = k + 1;
    let mut q = start;
    while q < s.len() && s[q] != b'}' as u16 {
        q += 1;
    }
    if q < s.len() {
        Some((start, q, q + 1))
    } else {
        None
    }
}

#[inline]
fn skip_opt_bracket(s: &[u16], k: usize) -> Option<usize> {
    if k >= s.len() || s[k] != b'[' as u16 {
        return None;
    }
    let mut q = k + 1;
    while q < s.len() && s[q] != b']' as u16 {
        q += 1;
    }
    if q < s.len() {
        Some(q + 1)
    } else {
        None
    }
}

pub fn run(src: &[u16]) -> Vec<i32> {
    let (s, nls) = scrub(src);
    let n = s.len();
    let mut out = Vec::with_capacity(256);
    out.push(0); // flags placeholder
    out.push(-1); // first_cite_at placeholder
    out.push(0); // first_cite_line placeholder

    let mut flags: i32 = 0;
    let mut first_cite_at: i32 = -1;

    // Single pass over scrubbed text for all \-commands
    let mut i = 0;
    while i < n {
        if s[i] != b'\\' as u16 {
            i += 1;
            continue;
        }
        let name_s = i + 1;
        let mut name_e = name_s;
        while name_e < n && is_ascii_alpha(s[name_e]) {
            name_e += 1;
        }
        let name = &s[name_s..name_e];
        if name.is_empty() {
            i += 1;
            continue;
        }

        // Check first_cite_at: /\cite|\parencite|\textcite/
        if first_cite_at < 0
            && (starts_with_ascii(&s, name_s, b"cite")
                || starts_with_ascii(&s, name_s, b"parencite")
                || starts_with_ascii(&s, name_s, b"textcite"))
        {
            first_cite_at = i as i32;
        }

        // Check \bibitem (substring match, as /\bibitem/.test(s))
        if (flags & FLAG_BIBITEM) == 0 && starts_with_ascii(&s, name_s, b"bibitem") {
            flags |= FLAG_BIBITEM;
        }

        let p = i;
        if eq_ascii(name, b"label") {
            let k = skip_ws(&s, name_e);
            if let Some((a, b, _)) = read_brace_arg(&s, k) {
                out.push(TAG_LABEL);
                out.push(p as i32);
                out.push(line_of(&nls, p));
                out.push(a as i32);
                out.push(b as i32);
            }
        } else if eq_ascii(name, b"usepackage") {
            let mut k = skip_ws(&s, name_e);
            if let Some(after) = skip_opt_bracket(&s, k) {
                k = skip_ws(&s, after);
            }
            if let Some((a, b, _)) = read_brace_arg(&s, k) {
                let arg = &s[a..b];
                if (flags & FLAG_LASTPAGE) == 0 && contains_word(arg, b"lastpage") {
                    flags |= FLAG_LASTPAGE;
                }
                if (flags & FLAG_RIKUY) == 0 && contains_word(arg, b"rikuy") {
                    flags |= FLAG_RIKUY;
                }
            }
        } else if is_ref_cmd(name) {
            let mut k = name_e;
            if k < n && s[k] == b'*' as u16 {
                k += 1;
            }
            k = skip_ws(&s, k);
            if let Some((a, b, _)) = read_brace_arg(&s, k) {
                out.push(TAG_REF);
                out.push(p as i32);
                out.push(line_of(&nls, p));
                out.push(a as i32);
                out.push(b as i32);
            }
        } else if is_cite_cmd(name) {
            let mut k = name_e;
            if k < n && s[k] == b'*' as u16 {
                k += 1;
            }
            k = skip_ws(&s, k);
            for _ in 0..2 {
                if let Some(after) = skip_opt_bracket(&s, k) {
                    k = skip_ws(&s, after);
                } else {
                    break;
                }
            }
            if let Some((a, b, _)) = read_brace_arg(&s, k) {
                out.push(TAG_CITE);
                out.push(p as i32);
                out.push(line_of(&nls, p));
                out.push(a as i32);
                out.push(b as i32);
            }
        } else if eq_ascii(name, b"begin") {
            let k = skip_ws(&s, name_e);
            if let Some((a, b, _)) = read_brace_arg(&s, k) {
                out.push(TAG_BEGIN);
                out.push(p as i32);
                out.push(line_of(&nls, p));
                out.push(a as i32);
                out.push(b as i32);
            }
        } else if eq_ascii(name, b"end") {
            let k = skip_ws(&s, name_e);
            if let Some((a, b, _)) = read_brace_arg(&s, k) {
                out.push(TAG_END);
                out.push(p as i32);
                out.push(line_of(&nls, p));
                out.push(a as i32);
                out.push(b as i32);
            }
        } else if eq_ascii(name, b"input")
            || eq_ascii(name, b"include")
            || eq_ascii(name, b"subfile")
        {
            let k = skip_ws(&s, name_e);
            if let Some((a, b, _)) = read_brace_arg(&s, k) {
                out.push(TAG_INPUT);
                out.push(p as i32);
                out.push(line_of(&nls, p));
                out.push(a as i32);
                out.push(b as i32);
            }
        } else if eq_ascii(name, b"includegraphics") {
            let mut k = name_e;
            if k < n && s[k] == b'*' as u16 {
                k += 1;
            }
            k = skip_ws(&s, k);
            if let Some(after) = skip_opt_bracket(&s, k) {
                k = skip_ws(&s, after);
            }
            if let Some((a, b, _)) = read_brace_arg(&s, k) {
                out.push(TAG_IMG);
                out.push(p as i32);
                out.push(line_of(&nls, p));
                out.push(a as i32);
                out.push(b as i32);
            }
        } else if eq_ascii(name, b"rikuywidget") {
            let mut k = skip_ws(&s, name_e);
            if let Some(after) = skip_opt_bracket(&s, k) {
                k = skip_ws(&s, after);
            }
            if let Some((a1, b1, next1)) = read_brace_arg(&s, k) {
                let k2 = skip_ws(&s, next1);
                if let Some((a2, b2, _)) = read_brace_arg(&s, k2) {
                    out.push(TAG_WIDGET);
                    out.push(p as i32);
                    out.push(line_of(&nls, p));
                    out.push(a1 as i32);
                    out.push(b1 as i32);
                    out.push(a2 as i32);
                    out.push(b2 as i32);
                }
            }
        }

        // Advance past \name so nested commands inside {...} are still visited
        i = name_e;
    }

    // Brace balance check on scrubbed text (exact JS loop)
    let mut open: Vec<usize> = Vec::with_capacity(32);
    let mut bi = 0;
    while bi < n {
        let c = s[bi];
        if c == b'\\' as u16 {
            bi += 2;
            continue;
        }
        if c == b'{' as u16 {
            open.push(bi);
        } else if c == b'}' as u16 {
            if open.pop().is_none() {
                out.push(TAG_BRACE_CLOSE);
                out.push(bi as i32);
                out.push(line_of(&nls, bi));
            }
        }
        bi += 1;
    }
    for &p in open.iter().take(3) {
        out.push(TAG_BRACE_OPEN);
        out.push(p as i32);
        out.push(line_of(&nls, p));
    }

    out[0] = flags;
    out[1] = first_cite_at;
    out[2] = if first_cite_at >= 0 {
        line_of(&nls, first_cite_at as usize)
    } else {
        1
    };
    out
}
