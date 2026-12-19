//! Hardened XML reader matching src/docx.js parseXml byte-for-byte / tree-for-tree.
//! Operates on UTF-16 code units, refuses DTDs, enforces size and nesting caps, and emits
//! a compact i32 op stream in OUT plus unescaped entity slices in AUX (u16).

use crate::{aux_ptr, grow_aux, grow_out, out_ptr, set_aux_len};

pub const OP_OPEN: i32 = 1;
pub const OP_SELF: i32 = 2;
pub const OP_CLOSE: i32 = 3;
pub const OP_TEXT: i32 = 4;

pub const ERR_OOM: i32 = -1;
pub const ERR_XML_TOO_LARGE: i32 = -3;
pub const ERR_XML_DTD: i32 = -4;
pub const ERR_XML_DEPTH: i32 = -5;
pub const ERR_XML_MALFORMED: i32 = -6;

const MAX_STACK: usize = 4096;
static mut STACK_S: [u32; MAX_STACK] = [0; MAX_STACK];
static mut STACK_E: [u32; MAX_STACK] = [0; MAX_STACK];

#[inline(always)]
fn is_js_ws(c: u16) -> bool {
    match c {
        0x0009..=0x000d
        | 0x0020
        | 0x00a0
        | 0x1680
        | 0x2000..=0x200a
        | 0x2028
        | 0x2029
        | 0x202f
        | 0x205f
        | 0x3000
        | 0xfeff => true,
        _ => false,
    }
}

#[inline(always)]
fn starts_with(src: &[u16], pos: usize, pat: &[u8]) -> bool {
    if pos + pat.len() > src.len() {
        return false;
    }
    let mut k = 0;
    while k < pat.len() {
        if src[pos + k] != pat[k] as u16 {
            return false;
        }
        k += 1;
    }
    true
}

#[inline(always)]
fn find_u16(src: &[u16], start: usize, ch: u16) -> Option<usize> {
    let mut i = start;
    while i < src.len() {
        if src[i] == ch {
            return Some(i);
        }
        i += 1;
    }
    None
}

fn find_pat(src: &[u16], start: usize, pat: &[u8]) -> Option<usize> {
    if pat.len() > src.len() || start + pat.len() > src.len() {
        return None;
    }
    let end = src.len() - pat.len();
    let first = pat[0] as u16;
    let mut i = start;
    while i <= end {
        if src[i] == first {
            let mut k = 1;
            while k < pat.len() && src[i + k] == pat[k] as u16 {
                k += 1;
            }
            if k == pat.len() {
                return Some(i);
            }
        }
        i += 1;
    }
    None
}

#[inline(always)]
fn slice_eq(src: &[u16], s1: usize, e1: usize, s2: usize, e2: usize) -> bool {
    if e1 - s1 != e2 - s2 {
        return false;
    }
    let mut k = 0;
    let len = e1 - s1;
    while k < len {
        if src[s1 + k] != src[s2 + k] {
            return false;
        }
        k += 1;
    }
    true
}

#[inline(always)]
fn has_amp(src: &[u16], s: usize, e: usize) -> bool {
    let mut i = s;
    while i < e {
        if src[i] == b'&' as u16 {
            return true;
        }
        i += 1;
    }
    false
}

#[inline(always)]
fn is_all_ws(src: &[u16], s: usize, e: usize) -> bool {
    let mut i = s;
    while i < e {
        if !is_js_ws(src[i]) {
            return false;
        }
        i += 1;
    }
    true
}

struct OutStream {
    len: usize, // i32 count
    aux_u16: usize, // u16 count in AUX
}

impl OutStream {
    #[inline(always)]
    unsafe fn push(&mut self, v: i32) -> bool {
        let byte_need = (self.len + 1) * 4;
        if !grow_out(byte_need, self.len * 4) {
            return false;
        }
        *(out_ptr() as *mut i32).add(self.len) = v;
        self.len += 1;
        true
    }

    #[inline(always)]
    unsafe fn push_u16(&mut self, u: u16) -> bool {
        let byte_need = (self.aux_u16 + 1) * 2;
        if !grow_aux(byte_need, self.aux_u16 * 2) {
            return false;
        }
        *(aux_ptr() as *mut u16).add(self.aux_u16) = u;
        self.aux_u16 += 1;
        true
    }

    /// Unescape XML entities in src[s..e] matching /&( #x[0-9a-fA-F]+ | #d+ | [a-zA-Z]+ );/g.
    /// Returns Ok((enc_s, enc_e)) where enc_s < 0 means AUX slice at (-1 - enc_s) with length enc_e.
    unsafe fn encode_unescaped(&mut self, src: &[u16], s: usize, e: usize) -> Result<(i32, i32), i32> {
        if !has_amp(src, s, e) {
            return Ok((s as i32, e as i32));
        }
        let start_u16 = self.aux_u16;
        let mut i = s;
        while i < e {
            if src[i] == b'&' as u16 {
                if let Some((next_i, cp_opt)) = parse_entity(src, i, e) {
                    if let Some(cp) = cp_opt {
                        if cp <= 0xffff {
                            if !self.push_u16(cp as u16) { return Err(ERR_OOM); }
                        } else {
                            let adj = cp - 0x10000;
                            let hi = (0xd800 + (adj >> 10)) as u16;
                            let lo = (0xdc00 + (adj & 0x3ff)) as u16;
                            if !self.push_u16(hi) || !self.push_u16(lo) { return Err(ERR_OOM); }
                        }
                    }
                    i = next_i;
                    continue;
                }
            }
            if !self.push_u16(src[i]) { return Err(ERR_OOM); }
            i += 1;
        }
        let written = self.aux_u16 - start_u16;
        Ok((-1 - (start_u16 as i32), written as i32))
    }
}

/// Try to match /&(#x[0-9a-fA-F]+|#d+|[a-zA-Z]+);/ at src[amp..e].
/// Returns Some((index_after_semicolon, Option<codepoint>)) if regex matches, else None.
fn parse_entity(src: &[u16], amp: usize, e: usize) -> Option<(usize, Option<u32>)> {
    let mut j = amp + 1;
    if j >= e {
        return None;
    }
    if src[j] == b'#' as u16 {
        j += 1;
        if j >= e {
            return None;
        }
        if src[j] == b'x' as u16 {
            j += 1;
            let dstart = j;
            let mut val: u32 = 0;
            let mut overflow = false;
            while j < e {
                let c = src[j];
                let d = if c >= b'0' as u16 && c <= b'9' as u16 {
                    (c - b'0' as u16) as u32
                } else if c >= b'a' as u16 && c <= b'f' as u16 {
                    (c - b'a' as u16 + 10) as u32
                } else if c >= b'A' as u16 && c <= b'F' as u16 {
                    (c - b'A' as u16 + 10) as u32
                } else {
                    break;
                };
                if val > 0x10ffff {
                    overflow = true;
                } else {
                    val = val.saturating_mul(16).saturating_add(d);
                }
                j += 1;
            }
            if j == dstart || j >= e || src[j] != b';' as u16 {
                return None;
            }
            let cp = if !overflow && val > 0 && val <= 0x10ffff { Some(val) } else { None };
            return Some((j + 1, cp));
        } else {
            let dstart = j;
            let mut val: u32 = 0;
            let mut overflow = false;
            while j < e {
                let c = src[j];
                if c >= b'0' as u16 && c <= b'9' as u16 {
                    if val > 0x10ffff {
                        overflow = true;
                    } else {
                        val = val.saturating_mul(10).saturating_add((c - b'0' as u16) as u32);
                    }
                    j += 1;
                } else {
                    break;
                }
            }
            if j == dstart || j >= e || src[j] != b';' as u16 {
                return None;
            }
            let cp = if !overflow && val > 0 && val <= 0x10ffff { Some(val) } else { None };
            return Some((j + 1, cp));
        }
    } else {
        let astart = j;
        while j < e {
            let c = src[j];
            if (c >= b'a' as u16 && c <= b'z' as u16) || (c >= b'A' as u16 && c <= b'Z' as u16) {
                j += 1;
            } else {
                break;
            }
        }
        if j == astart || j >= e || src[j] != b';' as u16 {
            return None;
        }
        let len = j - astart;
        let cp = match len {
            2 => {
                if src[astart] == b'l' as u16 && src[astart + 1] == b't' as u16 { Some(b'<' as u32) }
                else if src[astart] == b'g' as u16 && src[astart + 1] == b't' as u16 { Some(b'>' as u32) }
                else { None }
            }
            3 => {
                if src[astart] == b'a' as u16 && src[astart + 1] == b'm' as u16 && src[astart + 2] == b'p' as u16 { Some(b'&' as u32) }
                else { None }
            }
            4 => {
                if src[astart] == b'q' as u16 && src[astart + 1] == b'u' as u16 && src[astart + 2] == b'o' as u16 && src[astart + 3] == b't' as u16 { Some(b'"' as u32) }
                else if src[astart] == b'a' as u16 && src[astart + 1] == b'p' as u16 && src[astart + 2] == b'o' as u16 && src[astart + 3] == b's' as u16 { Some(0x27u32) }
                else { None }
            }
            _ => None,
        };
        return Some((j + 1, cp));
    }
}

pub unsafe fn xml_parse(src: &[u16], max_xml: u32, max_depth: u32, strict: bool) -> i32 {
    let l = src.len();
    if l > max_xml as usize {
        return ERR_XML_TOO_LARGE;
    }
    if max_depth as usize > MAX_STACK {
        return ERR_OOM; // let JS handle unusually huge custom depth cap
    }

    if !grow_out(l.min(65536).max(4096), 0) {
        return ERR_OOM;
    }

    let mut out = OutStream { len: 0, aux_u16: 0 };
    // depth = number of open elements (root #doc is depth 0; matches JS stack.length - 1)
    let mut depth: usize = 0;
    let mut i: usize = 0;

    while i < l {
        let lt = match find_u16(src, i, b'<' as u16) {
            Some(p) => p,
            None => {
                // pushText(stack, src.slice(i))
                if !(depth == 0 && is_all_ws(src, i, l)) {
                    let (ts, te) = match out.encode_unescaped(src, i, l) {
                        Ok(v) => v,
                        Err(c) => return c,
                    };
                    if !out.push(OP_TEXT) || !out.push(ts) || !out.push(te) { return ERR_OOM; }
                }
                break;
            }
        };

        if lt > i {
            if !(depth == 0 && is_all_ws(src, i, lt)) {
                let (ts, te) = match out.encode_unescaped(src, i, lt) {
                    Ok(v) => v,
                    Err(c) => return c,
                };
                if !out.push(OP_TEXT) || !out.push(ts) || !out.push(te) { return ERR_OOM; }
            }
        }

        // Comment <!-- ... -->
        if starts_with(src, lt, b"<!--") {
            i = match find_pat(src, lt + 4, b"-->") {
                Some(e) => e + 3,
                None => l,
            };
            continue;
        }

        // CDATA <![CDATA[ ... ]]>
        if starts_with(src, lt, b"<![CDATA[") {
            let content_s = lt + 9;
            let (content_e, next_i) = match find_pat(src, content_s, b"]]>") {
                Some(e) => (e, e + 3),
                None => (l, l),
            };
            if !out.push(OP_TEXT) || !out.push(content_s as i32) || !out.push(content_e as i32) {
                return ERR_OOM;
            }
            i = next_i;
            continue;
        }

        // Processing instruction <? ... ?>
        if starts_with(src, lt, b"<?") {
            i = match find_pat(src, lt + 2, b"?>") {
                Some(e) => e + 2,
                None => l,
            };
            continue;
        }

        // DTD / DOCTYPE / ENTITY / any other <!
        if starts_with(src, lt, b"<!") {
            return ERR_XML_DTD;
        }

        // End tag </ ... >
        if lt + 1 < l && src[lt + 1] == b'/' as u16 {
            let e_opt = find_u16(src, lt, b'>' as u16);
            let raw_e = e_opt.unwrap_or(l);
            let mut ns = lt + 2;
            let mut ne = raw_e;
            while ns < ne && is_js_ws(src[ns]) { ns += 1; }
            while ne > ns && is_js_ws(src[ne - 1]) { ne -= 1; }

            if strict {
                if e_opt.is_none() || depth == 0 {
                    return ERR_XML_MALFORMED;
                }
                let top_s = STACK_S[depth - 1] as usize;
                let top_e = STACK_E[depth - 1] as usize;
                if !slice_eq(src, top_s, top_e, ns, ne) {
                    return ERR_XML_MALFORMED;
                }
                depth -= 1;
                if !out.push(OP_CLOSE) { return ERR_OOM; }
            } else {
                // Close up to matching element; stray end tag ignored
                let mut k = depth;
                while k > 0 {
                    k -= 1;
                    if slice_eq(src, STACK_S[k] as usize, STACK_E[k] as usize, ns, ne) {
                        let pops = depth - k;
                        depth = k;
                        for _ in 0..pops {
                            if !out.push(OP_CLOSE) { return ERR_OOM; }
                        }
                        break;
                    }
                }
            }
            i = match e_opt { Some(e) => e + 1, None => l };
            continue;
        }

        // Start tag: name, attributes, maybe />
        let name_s = lt + 1;
        let mut j = name_s;
        while j < l {
            let c = src[j];
            if is_js_ws(c) || c == b'/' as u16 || c == b'>' as u16 {
                break;
            }
            j += 1;
        }
        let name_e = j;

        // Reserve header slot: [OP, name_s, name_e, attr_count]
        let hdr_idx = out.len;
        if !out.push(0) || !out.push(name_s as i32) || !out.push(name_e as i32) || !out.push(0) {
            return ERR_OOM;
        }
        let mut attr_count: i32 = 0;

        loop {
            while j < l && is_js_ws(src[j]) { j += 1; }
            if j >= l { break; }
            if src[j] == b'>' as u16 || (src[j] == b'/' as u16 && j + 1 < l && src[j + 1] == b'>' as u16) {
                break;
            }
            let mut k = j;
            while k < l {
                let c = src[k];
                if is_js_ws(c) || c == b'=' as u16 || c == b'/' as u16 || c == b'>' as u16 {
                    break;
                }
                k += 1;
            }
            let an_s = j;
            let an_e = k;
            while k < l && is_js_ws(src[k]) { k += 1; }
            if k >= l || src[k] != b'=' as u16 {
                j = if k > j + 1 { k } else { j + 1 };
                continue;
            }
            k += 1;
            while k < l && is_js_ws(src[k]) { k += 1; }
            if k >= l {
                j = k + 1;
                continue;
            }
            let q = src[k];
            if q != b'"' as u16 && q != 0x27u16 {
                j = k + 1;
                continue;
            }
            let e = match find_u16(src, k + 1, q) {
                Some(p) => p,
                None => { j = l; break; }
            };
            let (av_s, av_e) = match out.encode_unescaped(src, k + 1, e) {
                Ok(v) => v,
                Err(c) => return c,
            };
            if !out.push(an_s as i32) || !out.push(an_e as i32) || !out.push(av_s) || !out.push(av_e) {
                return ERR_OOM;
            }
            attr_count += 1;
            j = e + 1;
        }

        let is_self = j < l && src[j] == b'/' as u16;
        i = if is_self { j + 2 } else { j + 1 };

        // Patch header OP and attr_count
        let op_ptr = (out_ptr() as *mut i32).add(hdr_idx);
        *op_ptr = if is_self { OP_SELF } else { OP_OPEN };
        *op_ptr.add(3) = attr_count;

        if !is_self {
            // Matches JS: stack.length > lim.depth (stack has root + depth elements = depth + 1)
            if depth + 1 > max_depth as usize {
                return ERR_XML_DEPTH;
            }
            STACK_S[depth] = name_s as u32;
            STACK_E[depth] = name_e as u32;
            depth += 1;
        }
    }

    if strict && depth > 0 {
        return ERR_XML_MALFORMED;
    }

    set_aux_len(out.aux_u16);
    out.len as i32
}
