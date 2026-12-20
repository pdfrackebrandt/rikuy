use alloc::vec::Vec;

use crate::{
    blank_comments, eq_ascii, group_end, is_ascii_alpha, is_cmd_letter, is_js_ws, preamble_end,
    push_str, starts_with_ascii, trim_bounds, MAX_PRE,
};

#[inline]
fn sp(pre: &[u16], mut i: usize) -> usize {
    while i < pre.len() && is_js_ws(pre[i]) {
        i += 1;
    }
    i
}

#[inline]
fn is_valid_thm_name(s: &[u16]) -> bool {
    if s.is_empty() || s.len() > 40 {
        return false;
    }
    for &c in s {
        if !is_ascii_alpha(c) {
            return false;
        }
    }
    true
}

struct DeclOpts<'a> {
    name: Option<&'a [u16]>,
    title: Option<&'a [u16]>,
    numbered: Option<&'a [u16]>,
    sibling: Option<&'a [u16]>,
    numberlike: Option<&'a [u16]>,
    style: Option<&'a [u16]>,
}

impl<'a> DeclOpts<'a> {
    fn new() -> Self {
        Self {
            name: None,
            title: None,
            numbered: None,
            sibling: None,
            numberlike: None,
            style: None,
        }
    }
    fn merge_kv(&mut self, t: &'a [u16]) {
        let mut pos = 0usize;
        let mut parts = 0usize;
        while pos <= t.len() && parts < 40 {
            let mut end = pos;
            while end < t.len() && t[end] != b',' as u16 {
                end += 1;
            }
            parts += 1;
            let part = &t[pos..end];
            let mut eq = None;
            let mut j = 0;
            while j < part.len() {
                if part[j] == b'=' as u16 {
                    eq = Some(j);
                    break;
                }
                j += 1;
            }
            if let Some(k) = eq {
                if k > 0 {
                    let (ka, kb) = trim_bounds(part, 0, k);
                    let (mut va, mut vb) = trim_bounds(part, k + 1, part.len());
                    // .replace(/^\{|\}$/g, '')
                    if va < vb && part[va] == b'{' as u16 {
                        va += 1;
                    }
                    if vb > va && part[vb - 1] == b'}' as u16 {
                        vb -= 1;
                    }
                    let key = &part[ka..kb];
                    let val = &part[va..vb];
                    if eq_ascii(key, b"name") {
                        self.name = Some(val);
                    } else if eq_ascii(key, b"title") {
                        self.title = Some(val);
                    } else if eq_ascii(key, b"numbered") {
                        self.numbered = Some(val);
                    } else if eq_ascii(key, b"sibling") {
                        self.sibling = Some(val);
                    } else if eq_ascii(key, b"numberlike") {
                        self.numberlike = Some(val);
                    } else if eq_ascii(key, b"style") {
                        self.style = Some(val);
                    }
                }
            }
            if end == t.len() {
                break;
            }
            pos = end + 1;
        }
    }
}

// Record layout per theorem (9 i32s):
// [name_ss, name_se, title_ss, title_se, numbered (0|1), sib_ss (-1 if null), sib_se, style_ss (-1 for "plain"), style_se]
pub(crate) fn scan_thm_makers(src: &[u16]) -> (Vec<i32>, Vec<u16>) {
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
    let mut k = 0usize;
    let mut count = 0usize;

    while pos < pre.len() && k < 500 && count < 300 {
        if pre[pos] != b'\\' as u16 {
            pos += 1;
            continue;
        }
        let (kind, cmd_len) = if starts_with_ascii(&pre, pos + 1, b"declaretheorem") {
            (0u8, 15usize)
        } else if starts_with_ascii(&pre, pos + 1, b"newmdtheoremenv") {
            (1u8, 16usize)
        } else if starts_with_ascii(&pre, pos + 1, b"spnewtheorem") {
            (2u8, 13usize)
        } else {
            pos += 1;
            continue;
        };
        let mut i = pos + cmd_len;
        let mut star = false;
        if i < pre.len() && pre[i] == b'*' as u16 {
            star = true;
            i += 1;
        }
        if i < pre.len() && is_cmd_letter(pre[i]) {
            pos += 1;
            continue;
        }
        k += 1;
        while i < pre.len() && is_js_ws(pre[i]) {
            i += 1;
        }
        pos = i;

        if kind == 0 {
            let mut opts = DeclOpts::new();
            if i < pre.len() && pre[i] == b'[' as u16 {
                let z = group_end(&pre, i, 2000, false);
                if z < 0 {
                    continue;
                }
                opts.merge_kv(&pre[i + 1..(z as usize) - 1]);
                i = sp(&pre, z as usize);
            }
            if i >= pre.len() || pre[i] != b'{' as u16 {
                continue;
            }
            let z = group_end(&pre, i, 2000, false);
            if z < 0 {
                continue;
            }
            let names_slice = &pre[i + 1..(z as usize) - 1];
            i = sp(&pre, z as usize);
            if i < pre.len() && pre[i] == b'[' as u16 {
                let h = group_end(&pre, i, 2000, false);
                if h > 0 {
                    opts.merge_kv(&pre[i + 1..(h as usize) - 1]);
                }
            }
            let numbered = match opts.numbered {
                Some(v) if eq_ascii(v, b"no") || eq_ascii(v, b"false") => 0i32,
                _ => 1i32,
            };
            let sib = match opts.sibling {
                Some(v) if !v.is_empty() => Some(v),
                _ => match opts.numberlike {
                    Some(v) if !v.is_empty() => Some(v),
                    _ => None,
                },
            };
            let sty = match opts.style {
                Some(v) if !v.is_empty() => Some(v),
                _ => None,
            };
            let title_opt = match opts.name {
                Some(v) if !v.is_empty() => Some(v),
                _ => match opts.title {
                    Some(v) if !v.is_empty() => Some(v),
                    _ => None,
                },
            };

            let mut np = 0usize;
            while np <= names_slice.len() {
                let mut ne = np;
                while ne < names_slice.len() && names_slice[ne] != b',' as u16 {
                    ne += 1;
                }
                let (na, nb) = trim_bounds(names_slice, np, ne);
                let nm = &names_slice[na..nb];
                if is_valid_thm_name(nm) {
                    let (nss, nse) = push_str(&mut pool, nm);
                    let (tss, tse) = if let Some(tv) = title_opt {
                        push_str(&mut pool, tv)
                    } else {
                        let start = pool.len() as i32;
                        let first = if nm[0] >= b'a' as u16 && nm[0] <= b'z' as u16 {
                            nm[0] - 32
                        } else {
                            nm[0]
                        };
                        pool.push(first);
                        pool.extend_from_slice(&nm[1..]);
                        (start, pool.len() as i32)
                    };
                    let (sss, sse) = match sib {
                        Some(sv) => push_str(&mut pool, sv),
                        None => (-1, -1),
                    };
                    let (stss, stse) = match sty {
                        Some(sv) => push_str(&mut pool, sv),
                        None => (-1, -1),
                    };
                    out.push(nss);
                    out.push(nse);
                    out.push(tss);
                    out.push(tse);
                    out.push(numbered);
                    out.push(sss);
                    out.push(sse);
                    out.push(stss);
                    out.push(stse);
                    count += 1;
                }
                if ne == names_slice.len() {
                    break;
                }
                np = ne + 1;
            }
            continue;
        }

        // newmdtheoremenv / spnewtheorem
        if kind == 1 && i < pre.len() && pre[i] == b'[' as u16 {
            let z = group_end(&pre, i, 2000, false);
            if z < 0 {
                continue;
            }
            i = sp(&pre, z as usize);
        }
        if i >= pre.len() || pre[i] != b'{' as u16 {
            continue;
        }
        let g = group_end(&pre, i, 2000, false);
        if g < 0 {
            continue;
        }
        let g_u = g as usize;
        let (na, nb) = trim_bounds(&pre, i + 1, g_u - 1);
        i = sp(&pre, g_u);
        let mut sib: Option<&[u16]> = None;
        if i < pre.len() && pre[i] == b'[' as u16 {
            let h = group_end(&pre, i, 2000, false);
            if h < 0 {
                continue;
            }
            let h_u = h as usize;
            let (sa, sb) = trim_bounds(&pre, i + 1, h_u - 1);
            if sb > sa {
                sib = Some(&pre[sa..sb]);
            }
            i = sp(&pre, h_u);
        }
        if i >= pre.len() || pre[i] != b'{' as u16 {
            continue;
        }
        let t = group_end(&pre, i, 2000, false);
        if t < 0 {
            continue;
        }
        let t_u = t as usize;
        let nm = &pre[na..nb];
        if is_valid_thm_name(nm) {
            let (nss, nse) = push_str(&mut pool, nm);
            let (ta, tb) = trim_bounds(&pre, i + 1, t_u - 1);
            let tss = pool.len() as i32;
            for &ch in &pre[ta..tb] {
                if ch != b'{' as u16 && ch != b'}' as u16 && ch != b'\\' as u16 {
                    pool.push(ch);
                }
            }
            let tse = pool.len() as i32;
            let (sss, sse) = match sib {
                Some(sv) => push_str(&mut pool, sv),
                None => (-1, -1),
            };
            out.push(nss);
            out.push(nse);
            out.push(tss);
            out.push(tse);
            out.push(if star { 0 } else { 1 });
            out.push(sss);
            out.push(sse);
            out.push(-1);
            out.push(-1);
            count += 1;
        }
    }

    (out, pool)
}
