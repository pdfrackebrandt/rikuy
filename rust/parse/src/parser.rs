//! Exact port of src/parser.js (parseJS) and tex/native/core/parse.cc,
//! plus B2b incremental top-level document-child re-parsing.

use alloc::vec;
use alloc::vec::Vec;

use crate::tables::{
    StrMap, Tables, F_ACCENT, F_BEGIN, F_CHAR, F_DEF, F_DIM, F_DMO, F_END, F_ENVDEF, F_LET,
    F_NEWTHM, F_SIG, F_TEXDEF, F_TIKZ, F_VERB,
};

pub const N_TEXT: i32 = 1;
pub const N_SPECIAL: i32 = 2;
pub const N_COMMENT: i32 = 3;
pub const N_PAR: i32 = 4;
pub const N_GROUP: i32 = 5;
pub const N_MATH: i32 = 6;
pub const N_CMD: i32 = 7;
pub const N_STRAY: i32 = 8;
pub const N_VERB: i32 = 9;
pub const N_ENV: i32 = 10;

const A_NULL: i32 = 0;
const A_OPT: i32 = 1;
const A_RAW: i32 = 2;
const A_PLAIN: i32 = 3;
const A_SINGLE: i32 = 4;

const X_UNKNOWN: i32 = 1;
const X_ACCENT: i32 = 2;
const X_DEF: i32 = 3;

const D_LET: i32 = 1;
const D_OP: i32 = 2;
const D_CMD: i32 = 3;
const D_ENV: i32 = 4;

const CH_DD: i32 = 0x10000;
const CH_PAREN: i32 = 0x10001;
const CH_BRACKET: i32 = 0x10002;

const STOP_NONE: i32 = 0;
const STOP_BRACE: i32 = 1;
const STOP_BRACKET: i32 = 2;

const DEPTH: i32 = 200;
const MATH_BUDGET: i32 = 2_000_000;
const MATH_SCAN: i32 = 1000;

const KIND: [u8; 128] = [
    0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0,
    1, 0, 0, 2, 2, 2, 2, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0,
    0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 2, 2, 2, 2,
    0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 2, 0, 2, 2, 0,
];

#[inline(always)]
pub fn is_letter(c: i32) -> bool {
    (c >= b'a' as i32 && c <= b'z' as i32) || (c >= b'A' as i32 && c <= b'Z' as i32)
}

#[inline(always)]
pub fn is_ws(c: i32) -> bool {
    c == 32 || c == 9 || c == 10 || c == 13
}

#[inline(always)]
fn js_space(c: i32) -> bool {
    c == 9
        || c == 10
        || c == 11
        || c == 12
        || c == 13
        || c == 32
        || c == 0xA0
        || c == 0x1680
        || (c >= 0x2000 && c <= 0x200A)
        || c == 0x2028
        || c == 0x2029
        || c == 0x202F
        || c == 0x205F
        || c == 0x3000
        || c == 0xFEFF
}

#[inline(always)]
fn js_dot(c: i32) -> bool {
    c >= 0 && c != 10 && c != 13 && c != 0x2028 && c != 0x2029
}

#[inline(always)]
fn name_ch(c: i32) -> bool {
    is_letter(c) || c == b'@' as i32 || c == b'*' as i32 || c == b'_' as i32
}

#[derive(Clone, Copy)]
pub struct ChildMeta {
    pub s: i32,
    pub e: i32,
    pub kind: u8,
    pub ends_nl: bool,
    pub starts_ws: bool,
}

#[derive(Clone, Copy)]
pub struct DocMeta {
    pub has_doc: bool,
    pub multi_doc: bool,
    pub doc_idx: i32,
    pub doc_name_s: i32,
    pub doc_name_e: i32,
    pub doc_be: i32,
    pub doc_es: i32,
    pub doc_e: i32,
    pub doc_closed: bool,
    pub had_failed_scan: bool,
    pub had_unclosed: bool,
}

impl DocMeta {
    pub const fn empty() -> Self {
        Self {
            has_doc: false,
            multi_doc: false,
            doc_idx: -1,
            doc_name_s: 0,
            doc_name_e: 0,
            doc_be: 0,
            doc_es: 0,
            doc_e: 0,
            doc_closed: false,
            had_failed_scan: false,
            had_unclosed: false,
        }
    }

    pub fn incr_ok(&self) -> bool {
        self.has_doc
            && !self.multi_doc
            && self.doc_closed
            && !self.had_failed_scan
            && !self.had_unclosed
    }
}

#[derive(Clone, Copy)]
struct Seen {
    from: i32,
    found: i32, // -2 = unknown
}

impl Seen {
    const fn new() -> Self {
        Self { from: 0, found: -2 }
    }
    #[inline]
    fn known(&self, p: i32) -> bool {
        self.found != -2 && p >= self.from && (self.found < 0 || p <= self.found)
    }
}

#[derive(Clone, Copy)]
struct EnvSeen {
    exact: Seen,
    loose: Seen,
    loose_len: i32,
}

impl EnvSeen {
    const fn new() -> Self {
        Self {
            exact: Seen::new(),
            loose: Seen::new(),
            loose_len: 0,
        }
    }
}

#[derive(Clone, Copy)]
struct NodeInfo {
    t: i32,
    e: i32,
}

#[derive(Clone, Copy)]
struct ArgsAcc {
    all_null: bool,
    max_e: i32,
}

#[derive(Clone, Copy)]
struct Head {
    pe: usize,
    px: usize,
    pa: usize,
}

pub struct Parser<'a> {
    src: &'a [u16],
    n: i32,
    i: i32,
    tables: &'a Tables,
    o: &'a mut Vec<i32>,

    env_stack: Vec<(i32, i32)>,
    depth: i32,
    pub bail: bool,
    pub failed_scan: i32,
    pub had_unclosed: bool,

    seen_bracket: Seen,
    seen_paren: Seen,
    seen_square: Seen,
    env_idx: StrMap,
    env_seen: Vec<EnvSeen>,

    ix_built: bool,
    ix_names: StrMap,
    ix_n: i32,
    x_off: Vec<i32>,
    x_pos: Vec<i32>,
    l_off: Vec<i32>,
    l_pos: Vec<i32>,
    l_len: Vec<i32>,

    // Recording top-level document metadata & children during full parse
    record_doc: bool,
    top_count: i32,
    pub doc: DocMeta,
    pub children: Vec<ChildMeta>,
}

impl<'a> Parser<'a> {
    pub fn new(src: &'a [u16], tables: &'a Tables, o: &'a mut Vec<i32>, record_doc: bool) -> Self {
        Self {
            src,
            n: src.len() as i32,
            i: 0,
            tables,
            o,
            env_stack: Vec::new(),
            depth: 0,
            bail: false,
            failed_scan: 0,
            had_unclosed: false,
            seen_bracket: Seen::new(),
            seen_paren: Seen::new(),
            seen_square: Seen::new(),
            env_idx: StrMap::new(),
            env_seen: Vec::new(),
            ix_built: false,
            ix_names: StrMap::new(),
            ix_n: 0,
            x_off: Vec::new(),
            x_pos: Vec::new(),
            l_off: Vec::new(),
            l_pos: Vec::new(),
            l_len: Vec::new(),
            record_doc,
            top_count: 0,
            doc: DocMeta::empty(),
            children: Vec::new(),
        }
    }

    #[inline(always)]
    fn at(&self, k: i32) -> i32 {
        if k >= 0 && k < self.n {
            self.src[k as usize] as i32
        } else {
            -1
        }
    }

    #[inline]
    fn starts_with(&self, lit: &[u8], k: i32) -> bool {
        if k < 0 || k + (lit.len() as i32) > self.n {
            return false;
        }
        let s = &self.src[k as usize..k as usize + lit.len()];
        for (q, &b) in lit.iter().enumerate() {
            if s[q] != b as u16 {
                return false;
            }
        }
        true
    }

    #[inline]
    fn slice_is(&self, a: i32, b: i32, lit: &[u8]) -> bool {
        if b - a != lit.len() as i32 {
            return false;
        }
        let s = &self.src[a as usize..b as usize];
        for (q, &ch) in lit.iter().enumerate() {
            if s[q] != ch as u16 {
                return false;
            }
        }
        true
    }

    #[inline]
    fn lim(&self, a: i32, w: i32) -> i32 {
        let l = a.saturating_add(w).min(self.n);
        if l < a { a } else { l }
    }

    #[inline]
    fn trim(&self, a: &mut i32, b: &mut i32) {
        while *a < *b && js_space(self.src[*a as usize] as i32) {
            *a += 1;
        }
        while *b > *a && js_space(self.src[(*b - 1) as usize] as i32) {
            *b -= 1;
        }
    }

    #[inline]
    fn mark(&mut self) -> usize {
        let idx = self.o.len();
        self.o.push(0);
        idx
    }

    #[inline]
    fn set(&mut self, idx: usize, v: i32) {
        self.o[idx] = v;
    }

    #[inline]
    fn inc(&mut self, idx: usize) {
        self.o[idx] += 1;
    }

    #[inline]
    fn text(&mut self, s: i32, e: i32) {
        self.o.push(N_TEXT);
        self.o.push(s);
        self.o.push(e);
    }

    #[inline]
    fn special(&mut self, ch: i32, s: i32, e: i32, err: bool) {
        if err {
            self.had_unclosed = true;
        }
        self.o.push(N_SPECIAL);
        self.o.push(ch);
        self.o.push(s);
        self.o.push(e);
        self.o.push(if err { 1 } else { 0 });
    }

    fn delim_end(&self, a: i32) -> i32 {
        let d = self.at(a);
        if d < 33
            || d > 126
            || is_letter(d)
            || (d >= b'0' as i32 && d <= b'9' as i32)
            || d == b'{' as i32
            || d == b'}' as i32
            || d == b'[' as i32
            || d == b']' as i32
            || d == b'\\' as i32
            || d == b'%' as i32
        {
            return -1;
        }
        let mut k = a + 1;
        while k < self.n && self.src[k as usize] != b'\n' as u16 {
            if self.src[k as usize] as i32 == d {
                return k;
            }
            k += 1;
        }
        -1
    }

    fn index_of_ch(&self, c: u16, from: i32) -> i32 {
        let start = if from < 0 { 0 } else { from as usize };
        let s = self.src;
        let mut k = start;
        while k < s.len() {
            if s[k] == c {
                return k as i32;
            }
            k += 1;
        }
        -1
    }

    fn index_of_slice(&self, pat: &[u16], from: i32) -> i32 {
        let start = if from < 0 { 0 } else { from as usize };
        let m = pat.len();
        if m == 0 {
            return (start.min(self.src.len())) as i32;
        }
        if start + m > self.src.len() {
            return -1;
        }
        let first = pat[0];
        let limit = self.src.len() - m;
        let mut k = start;
        while k <= limit {
            if self.src[k] == first && &self.src[k..k + m] == pat {
                return k as i32;
            }
            k += 1;
        }
        -1
    }

    fn next_ch_bracket(&mut self, p: i32) -> i32 {
        if self.seen_bracket.known(p) {
            let r = self.seen_bracket.found;
            if r < 0 {
                self.had_unclosed = true;
            }
            return r;
        }
        let r = self.index_of_ch(b']' as u16, p);
        self.seen_bracket = Seen { from: p, found: r };
        if r < 0 {
            self.had_unclosed = true;
        }
        r
    }

    fn next_math_closer(&mut self, paren: bool, p: i32) -> i32 {
        let seen = if paren { self.seen_paren } else { self.seen_square };
        if seen.known(p) {
            if seen.found < 0 {
                self.had_unclosed = true;
            }
            return seen.found;
        }
        let pat = [b'\\' as u16, if paren { b')' as u16 } else { b']' as u16 }];
        let r = self.index_of_slice(&pat, p);
        let ns = Seen { from: p, found: r };
        if paren {
            self.seen_paren = ns;
        } else {
            self.seen_square = ns;
        }
        if r < 0 {
            self.had_unclosed = true;
        }
        r
    }

    fn env_seen_of(&mut self, a: i32, b: i32) -> usize {
        let key = &self.src[a as usize..b as usize];
        let v = self.env_idx.get(self.src, key);
        if v >= 0 {
            return v as usize;
        }
        let idx = self.env_seen.len();
        self.env_idx.put(self.src, a as usize, (b - a) as usize, idx as i32);
        self.env_seen.push(EnvSeen::new());
        idx
    }

    fn env_open(&self, a: i32, b: i32) -> bool {
        let key = &self.src[a as usize..b as usize];
        for &(es, ee) in &self.env_stack {
            if ee - es == b - a && &self.src[es as usize..ee as usize] == key {
                return true;
            }
        }
        false
    }

    fn skip_spaces_no_par(&mut self) {
        let mut j = self.i;
        let mut nl = 0;
        while j < self.n && is_ws(self.src[j as usize] as i32) {
            if self.src[j as usize] == b'\n' as u16 {
                nl += 1;
                if nl > 1 {
                    return;
                }
            }
            j += 1;
        }
        if nl > 1 {
            return;
        }
        self.i = j;
    }

    fn peek_after_spaces(&self) -> i32 {
        let mut j = self.i;
        let mut nl = 0;
        while j < self.n && is_ws(self.src[j as usize] as i32) {
            if self.src[j as usize] == b'\n' as u16 {
                nl += 1;
            }
            j += 1;
        }
        if nl > 1 { -1 } else { j }
    }

    fn end_at(&self, k: i32) -> Option<(i32, i32, i32)> {
        let l = self.lim(k, 80);
        if k + 4 > l || !self.starts_with(b"\\end", k) {
            return None;
        }
        let mut p = k + 4;
        while p < l && js_space(self.src[p as usize] as i32) {
            p += 1;
        }
        if p >= l || self.src[p as usize] != b'{' as u16 {
            return None;
        }
        let mut q = p + 1;
        while q < l && self.src[q as usize] != b'}' as u16 {
            q += 1;
        }
        if q >= l {
            return None;
        }
        Some((p + 1, q, q + 1))
    }

    fn braced_at(&self, k: i32, w: i32) -> Option<(i32, i32, i32)> {
        let l = self.lim(k, w);
        let mut p = k;
        while p < l && js_space(self.src[p as usize] as i32) {
            p += 1;
        }
        if p >= l || self.src[p as usize] != b'{' as u16 {
            return None;
        }
        let mut q = p + 1;
        while q < l && self.src[q as usize] != b'}' as u16 {
            q += 1;
        }
        if q >= l {
            return None;
        }
        Some((p + 1, q, q + 1))
    }

    #[inline]
    fn text_run(&self, mut k: i32) -> i32 {
        let s = self.src;
        let n = self.n;
        while k < n {
            let c = s[k as usize] as usize;
            if c >= 128 || KIND[c] == 0 {
                k += 1;
                continue;
            }
            if KIND[c] == 2 {
                return k;
            }
            let mut j = k;
            let mut nl = 0;
            while j < n {
                let d = s[j as usize];
                if d == b'\n' as u16 {
                    nl += 1;
                } else if d != b' ' as u16 && d != b'\t' as u16 && d != b'\r' as u16 {
                    break;
                }
                j += 1;
            }
            if nl >= 2 {
                return k;
            }
            k = j;
        }
        k
    }

    fn build_end_index(&mut self) {
        self.ix_built = true;
        // (pos, id, len, is_exact)
        let mut entries: Vec<(i32, i32, i32, bool)> = Vec::new();
        let mut k = 0;
        while k + 4 <= self.n {
            if self.src[k as usize] != b'\\' as u16 || !self.starts_with(b"\\end", k) {
                k += 1;
                continue;
            }
            let mut p = k + 4;
            while p < self.n && js_space(self.src[p as usize] as i32) {
                p += 1;
            }
            if self.at(p) != b'{' as i32 {
                k += 1;
                continue;
            }
            let mut a = p + 1;
            while a < self.n && js_space(self.src[a as usize] as i32) {
                a += 1;
            }
            let mut b = a;
            while b < self.n && name_ch(self.src[b as usize] as i32) {
                b += 1;
            }
            let mut c = b;
            while c < self.n && js_space(self.src[c as usize] as i32) {
                c += 1;
            }
            if self.at(c) != b'}' as i32 {
                k += 1;
                continue;
            }
            let key = &self.src[a as usize..b as usize];
            let mut id = self.ix_names.get(self.src, key);
            if id < 0 {
                id = self.ix_n;
                self.ix_n += 1;
                self.ix_names.put(self.src, a as usize, (b - a) as usize, id);
            }
            let exact = self.at(k + 4) == b'{' as i32 && a == k + 5 && c == b;
            entries.push((k, id, c + 1 - k, exact));
            k = c + 1;
        }

        let ix_n = self.ix_n as usize;
        let cnt = entries.len();
        self.x_off = vec![0; ix_n + 1];
        self.l_off = vec![0; ix_n + 1];
        for &(_, id, _, exact) in &entries {
            self.l_off[id as usize + 1] += 1;
            if exact {
                self.x_off[id as usize + 1] += 1;
            }
        }
        for q in 0..ix_n {
            self.l_off[q + 1] += self.l_off[q];
            self.x_off[q + 1] += self.x_off[q];
        }
        self.x_pos = vec![0; cnt + 1];
        self.l_pos = vec![0; cnt + 1];
        self.l_len = vec![0; cnt + 1];
        let mut l_fill = self.l_off.clone();
        let mut x_fill = self.x_off.clone();
        for &(pos, id, len, exact) in &entries {
            let uid = id as usize;
            let lp = l_fill[uid] as usize;
            self.l_pos[lp] = pos;
            self.l_len[lp] = len;
            l_fill[uid] += 1;
            if exact {
                let xp = x_fill[uid] as usize;
                self.x_pos[xp] = pos;
                x_fill[uid] += 1;
            }
        }
    }

    #[inline]
    fn at_or_after(list: &[i32], mut lo: i32, mut hi: i32, p: i32) -> i32 {
        while lo < hi {
            let m = (lo + hi) >> 1;
            if list[m as usize] < p {
                lo = m + 1;
            } else {
                hi = m;
            }
        }
        lo
    }

    #[allow(unused_assignments)]
    fn parse_seq(&mut self, stop: i32, record_children: bool) -> i32 {
        self.depth += 1;
        if self.depth > DEPTH {
            self.bail = true;
            self.depth -= 1;
            return 0;
        }
        let is_top = self.record_doc && self.depth == 1;
        let mut count = 0;
        let mut ts = -1i32;
        let mut prev_t = 0i32;
        let mut prev_e = 0i32;

        macro_rules! record_child {
            ($s:expr, $e:expr, $t:expr) => {
                if record_children {
                    let s0 = $s;
                    let e0 = $e;
                    let t0 = $t;
                    let ends_nl = e0 > s0 && self.at(e0 - 1) == b'\n' as i32;
                    let starts_ws = s0 < e0 && is_ws(self.at(s0));
                    self.children.push(ChildMeta {
                        s: s0,
                        e: e0,
                        kind: t0 as u8,
                        ends_nl,
                        starts_ws,
                    });
                }
            };
        }

        macro_rules! flush {
            () => {
                if ts >= 0 && ts < self.i {
                    let s0 = ts;
                    let e0 = self.i;
                    self.text(s0, e0);
                    count += 1;
                    if is_top {
                        self.top_count += 1;
                    }
                    prev_t = N_TEXT;
                    prev_e = e0;
                    record_child!(s0, e0, N_TEXT);
                }
                ts = -1;
            };
        }

        while self.i < self.n && !self.bail {
            let c = self.src[self.i as usize] as i32;
            if stop == STOP_BRACE && c == b'}' as i32 {
                break;
            }
            if stop == STOP_BRACKET && c == b']' as i32 {
                break;
            }
            if c == b'\\' as i32 {
                if self.starts_with(b"\\end", self.i) && !is_letter(self.at(self.i + 4)) {
                    if let Some((mut a, mut b, _)) = self.end_at(self.i) {
                        self.trim(&mut a, &mut b);
                        if !self.env_stack.is_empty() && self.env_open(a, b) {
                            break;
                        }
                    }
                }
                flush!();
                let cs = self.i;
                let r = self.parse_command(false);
                count += 1;
                if is_top {
                    self.top_count += 1;
                }
                prev_t = r.t;
                prev_e = r.e;
                record_child!(cs, r.e, r.t);
                continue;
            }
            if c == b'{' as i32 {
                flush!();
                let cs = self.i;
                let r = self.parse_group(N_GROUP);
                count += 1;
                if is_top {
                    self.top_count += 1;
                }
                prev_t = r.t;
                prev_e = r.e;
                record_child!(cs, r.e, r.t);
                continue;
            }
            if c == b'}' as i32 {
                flush!();
                let cs = self.i;
                self.special(b'}' as i32, cs, cs + 1, true);
                count += 1;
                if is_top {
                    self.top_count += 1;
                }
                prev_t = N_SPECIAL;
                prev_e = cs + 1;
                self.i = cs + 1;
                record_child!(cs, cs + 1, N_SPECIAL);
                continue;
            }
            if c == b'$' as i32 {
                flush!();
                let cs = self.i;
                let r = self.parse_dollar();
                count += 1;
                if is_top {
                    self.top_count += 1;
                }
                prev_t = r.t;
                prev_e = r.e;
                record_child!(cs, r.e, r.t);
                continue;
            }
            if c == b'%' as i32 {
                flush!();
                let cs = self.i;
                let mut j = cs;
                while j < self.n && self.src[j as usize] != b'\n' as u16 {
                    j += 1;
                }
                if j < self.n {
                    j += 1;
                    while j < self.n
                        && (self.src[j as usize] == b' ' as u16
                            || self.src[j as usize] == b'\t' as u16)
                    {
                        j += 1;
                    }
                }
                self.o.push(N_COMMENT);
                self.o.push(cs);
                self.o.push(j);
                count += 1;
                if is_top {
                    self.top_count += 1;
                }
                prev_t = N_COMMENT;
                prev_e = j;
                self.i = j;
                record_child!(cs, j, N_COMMENT);
                continue;
            }
            if c == b'~' as i32
                || c == b'&' as i32
                || c == b'^' as i32
                || c == b'_' as i32
                || c == b'#' as i32
            {
                flush!();
                let cs = self.i;
                self.special(c, cs, cs + 1, false);
                count += 1;
                if is_top {
                    self.top_count += 1;
                }
                prev_t = N_SPECIAL;
                prev_e = cs + 1;
                self.i = cs + 1;
                record_child!(cs, cs + 1, N_SPECIAL);
                continue;
            }
            if is_ws(c) {
                let mut j = self.i;
                let mut nl = 0;
                while j < self.n && is_ws(self.src[j as usize] as i32) {
                    if self.src[j as usize] == b'\n' as u16 {
                        nl += 1;
                    }
                    j += 1;
                }
                if ts < 0
                    && count > 0
                    && prev_t == N_COMMENT
                    && self.at(prev_e - 1) == b'\n' as i32
                    && nl >= 1
                {
                    nl += 1;
                }
                if nl >= 2 {
                    flush!();
                    let cs = self.i;
                    self.o.push(N_PAR);
                    self.o.push(cs);
                    self.o.push(j);
                    self.o.push(nl);
                    count += 1;
                    if is_top {
                        self.top_count += 1;
                    }
                    prev_t = N_PAR;
                    prev_e = j;
                    self.i = j;
                    record_child!(cs, j, N_PAR);
                    continue;
                }
                if ts < 0 {
                    ts = self.i;
                }
                self.i = self.text_run(j);
                continue;
            }
            if ts < 0 {
                ts = self.i;
            }
            self.i = self.text_run(self.i + 1);
        }
        flush!();
        self.depth -= 1;
        count
    }

    fn parse_group(&mut self, tag: i32) -> NodeInfo {
        let s = self.i;
        self.i += 1;
        self.o.push(tag);
        self.o.push(s);
        let pe = self.mark();
        self.o.push(s + 1);
        let pie = self.mark();
        let pn = self.mark();
        let cnt = self.parse_seq(STOP_BRACE, false);
        let ie = self.i;
        let e = if self.at(self.i) == b'}' as i32 {
            self.i += 1;
            self.i
        } else {
            self.had_unclosed = true;
            self.i
        };
        self.set(pe, e);
        self.set(pie, ie);
        self.set(pn, cnt);
        NodeInfo { t: N_GROUP, e }
    }

    fn failed_dollar(&mut self, j: i32, from: i32) -> i32 {
        if self.failed_scan <= MATH_BUDGET {
            self.failed_scan += j - from;
        }
        -1
    }

    fn find_closing_dollar(&mut self, from: i32, dbl: bool) -> i32 {
        let mut d = 0i32;
        let end = if self.failed_scan > MATH_BUDGET {
            (from + MATH_SCAN).min(self.n)
        } else {
            self.n
        };
        let mut j = from;
        while j < end {
            let c = self.src[j as usize] as i32;
            if c == b'\\' as i32 {
                j += 2;
                continue;
            }
            if c == b'{' as i32 {
                d += 1;
            } else if c == b'}' as i32 {
                d -= 1;
            } else if c == b'%' as i32 {
                while j < end && self.src[j as usize] != b'\n' as u16 {
                    j += 1;
                }
            } else if c == b'\n' as i32 {
                let mut k = j + 1;
                while k < self.n {
                    let ch = self.src[k as usize];
                    if ch == b' ' as u16 || ch == b'\t' as u16 || ch == b'\r' as u16 {
                        k += 1;
                    } else {
                        break;
                    }
                }
                if self.at(k) == b'\n' as i32 {
                    return self.failed_dollar(j, from);
                }
            } else if c == b'$' as i32 && d <= 0 {
                if dbl {
                    if self.at(j + 1) == b'$' as i32 {
                        return j;
                    }
                } else {
                    return j;
                }
            }
            j += 1;
        }
        self.failed_dollar(j, from)
    }

    fn parse_dollar(&mut self) -> NodeInfo {
        let s = self.i;
        let dbl = self.at(self.i + 1) == b'$' as i32;
        let from = self.i + if dbl { 2 } else { 1 };
        let close = self.find_closing_dollar(from, dbl);
        if close < 0 {
            self.i = from;
            self.special(if dbl { CH_DD } else { b'$' as i32 }, s, from, true);
            return NodeInfo {
                t: N_SPECIAL,
                e: from,
            };
        }
        self.i = close + if dbl { 2 } else { 1 };
        self.o.push(N_MATH);
        self.o.push(s);
        self.o.push(self.i);
        self.o.push(from);
        self.o.push(close);
        self.o.push(if dbl { 1 } else { 0 });
        self.o.push(if dbl { 1 } else { 0 });
        NodeInfo {
            t: N_MATH,
            e: self.i,
        }
    }

    fn parse_args_slice(&mut self, sig: &[u16], argc: usize, mut acc: ArgsAcc) -> ArgsAcc {
        for &kind_u16 in sig {
            if self.bail {
                break;
            }
            let kind = kind_u16 as i32;
            let save = self.i;
            if kind == b'o' as i32 || kind == b'p' as i32 {
                let open = if kind == b'o' as i32 { b'[' as i32 } else { b'(' as i32 };
                let close = if kind == b'o' as i32 { b']' as i32 } else { b')' as i32 };
                let j = self.peek_after_spaces();
                if j >= 0 && self.at(j) == open {
                    self.i = j;
                    let s = self.i;
                    self.i += 1;
                    self.o.push(A_OPT);
                    self.o.push(s);
                    let pe = self.mark();
                    self.o.push(s + 1);
                    let pie = self.mark();
                    let pn = self.mark();
                    let cnt = if kind == b'o' as i32 {
                        self.parse_seq(STOP_BRACKET, false)
                    } else {
                        while self.i < self.n && self.src[self.i as usize] != b')' as u16 {
                            self.i += 1;
                        }
                        0
                    };
                    let ie = self.i;
                    if self.at(self.i) == close {
                        self.i += 1;
                    } else {
                        self.had_unclosed = true;
                    }
                    self.set(pe, self.i);
                    self.set(pie, ie);
                    self.set(pn, cnt);
                    self.inc(argc);
                    acc.all_null = false;
                    if self.i > acc.max_e {
                        acc.max_e = self.i;
                    }
                } else {
                    self.o.push(A_NULL);
                    self.inc(argc);
                    self.i = save;
                }
            } else if kind == b'g' as i32 {
                let j = self.peek_after_spaces();
                if j >= 0 && j < self.n && self.src[j as usize] == b'{' as u16 {
                    self.i = j;
                    let g = self.parse_group(A_PLAIN);
                    self.inc(argc);
                    acc.all_null = false;
                    if g.e > acc.max_e {
                        acc.max_e = g.e;
                    }
                } else {
                    self.o.push(A_NULL);
                    self.inc(argc);
                    self.i = save;
                }
            } else if kind == b'm' as i32 || kind == b'v' as i32 {
                let j = self.peek_after_spaces();
                if j < 0 || j >= self.n {
                    self.o.push(A_NULL);
                    self.inc(argc);
                    continue;
                }
                self.i = j;
                let ch = self.src[self.i as usize] as i32;
                if ch == b'{' as i32 {
                    if kind == b'v' as i32 {
                        let s = self.i;
                        let mut d = 0;
                        let mut k = self.i;
                        while k < self.n {
                            let c = self.src[k as usize];
                            if c == b'\\' as u16 {
                                k += 2;
                                continue;
                            }
                            if c == b'{' as u16 {
                                d += 1;
                            } else if c == b'}' as u16 {
                                d -= 1;
                                if d == 0 {
                                    break;
                                }
                            }
                            k += 1;
                        }
                        if k >= self.n {
                            self.had_unclosed = true;
                        }
                        self.i = (k + 1).min(self.n);
                        self.o.push(A_RAW);
                        self.o.push(s);
                        self.o.push(self.i);
                        self.o.push(s + 1);
                        self.o.push(k.min(self.n));
                        self.inc(argc);
                        acc.all_null = false;
                        if self.i > acc.max_e {
                            acc.max_e = self.i;
                        }
                    } else {
                        let g = self.parse_group(A_PLAIN);
                        self.inc(argc);
                        acc.all_null = false;
                        if g.e > acc.max_e {
                            acc.max_e = g.e;
                        }
                    }
                } else if ch == b'}' as i32
                    || ch == b']' as i32
                    || (ch == b'\\' as i32
                        && self.starts_with(b"\\end", self.i)
                        && !is_letter(self.at(self.i + 4)))
                {
                    self.o.push(A_NULL);
                    self.inc(argc);
                    self.i = save;
                } else if kind == b'v' as i32 && self.delim_end(self.i) >= 0 {
                    let s = self.i;
                    let k = self.delim_end(self.i);
                    self.i = k + 1;
                    self.o.push(A_RAW);
                    self.o.push(s);
                    self.o.push(self.i);
                    self.o.push(s + 1);
                    self.o.push(k);
                    self.inc(argc);
                    acc.all_null = false;
                    if self.i > acc.max_e {
                        acc.max_e = self.i;
                    }
                } else if ch == b'\\' as i32 {
                    let s = self.i;
                    self.o.push(A_SINGLE);
                    self.o.push(s);
                    let pe = self.mark();
                    self.o.push(s);
                    let pie = self.mark();
                    self.parse_command(true);
                    self.set(pe, self.i);
                    self.set(pie, self.i);
                    self.inc(argc);
                    acc.all_null = false;
                    if self.i > acc.max_e {
                        acc.max_e = self.i;
                    }
                } else {
                    let s = self.i;
                    self.i += 1;
                    self.o.push(A_SINGLE);
                    self.o.push(s);
                    self.o.push(self.i);
                    self.o.push(s);
                    self.o.push(self.i);
                    self.text(s, self.i);
                    self.inc(argc);
                    acc.all_null = false;
                    if self.i > acc.max_e {
                        acc.max_e = self.i;
                    }
                }
            }
        }
        acc
    }

    fn parse_args_ascii(&mut self, sig: &[u8], argc: usize, acc: ArgsAcc) -> ArgsAcc {
        let mut w = [0u16; 8];
        for (q, &b) in sig.iter().enumerate() {
            w[q] = b as u16;
        }
        self.parse_args_slice(&w[..sig.len()], argc, acc)
    }

    fn head(&mut self, ns: i32, name_e: i32, s: i32, e: i32, ne: i32, star: bool) -> Head {
        self.o.push(N_CMD);
        self.o.push(ns);
        self.o.push(name_e);
        self.o.push(s);
        let pe = self.mark();
        self.set(pe, e);
        self.o.push(ne);
        self.o.push(if star { 1 } else { 0 });
        let px = self.mark();
        let pa = self.mark();
        Head { pe, px, pa }
    }

    fn last_end(&mut self, ne: i32, max_e: i32) -> i32 {
        let e = ne.max(max_e);
        if self.i < e {
            self.i = e;
        }
        e.max(self.i)
    }

    fn first_arg_present(&self, h: Head) -> bool {
        h.pa + 1 < self.o.len() && self.o[h.pa] > 0 && self.o[h.pa + 1] != A_NULL
    }

    fn parse_command(&mut self, no_args: bool) -> NodeInfo {
        let s = self.i;
        let mut j = self.i + 1;
        if j >= self.n {
            self.i = self.n;
            self.special(b'\\' as i32, s, self.n, true);
            return NodeInfo {
                t: N_SPECIAL,
                e: self.n,
            };
        }
        let ns = self.i + 1;
        let word = is_letter(self.src[j as usize] as i32);
        if word {
            while j < self.n && is_letter(self.src[j as usize] as i32) {
                j += 1;
            }
        } else {
            j += 1;
        }
        let name_e = j;
        let bs = !word && self.src[ns as usize] == b'\\' as u16;
        let cls_raw = self
            .tables
            .names
            .get(&self.tables.text, &self.src[ns as usize..name_e as usize]);
        let cls = if cls_raw < 0 { 0 } else { cls_raw };
        let mut star = false;
        if self.at(j) == b'*' as i32 && (word || bs) && (cls & F_CHAR) == 0 {
            star = true;
            j += 1;
        }
        let ne = j;
        self.i = j;
        if word {
            self.skip_spaces_no_par();
        }
        let ge = self.i;
        if no_args {
            self.head(ns, name_e, s, ge, ne, star);
            return NodeInfo { t: N_CMD, e: ge };
        }

        if (cls & F_BEGIN) != 0 {
            return self.parse_env(s);
        }
        if (cls & F_END) != 0 {
            let m = self.braced_at(self.i, 80);
            if let Some((a, b, end)) = m {
                self.i = end;
                self.o.push(N_STRAY);
                self.o.push(0);
                self.o.push(a);
                self.o.push(b);
            } else {
                self.o.push(N_STRAY);
                self.o.push(3);
                self.o.push(0);
                self.o.push(0);
            }
            self.o.push(s);
            self.o.push(self.i);
            self.o.push(0);
            return NodeInfo {
                t: N_STRAY,
                e: self.i,
            };
        }
        if !word
            && (self.src[ns as usize] == b'(' as u16 || self.src[ns as usize] == b'[' as u16)
        {
            let paren = self.src[ns as usize] == b'(' as u16;
            let k = self.next_math_closer(paren, ne);
            if k < 0 {
                self.i = ne;
                self.special(
                    if paren { CH_PAREN } else { CH_BRACKET },
                    s,
                    ne,
                    true,
                );
                return NodeInfo {
                    t: N_SPECIAL,
                    e: ne,
                };
            }
            self.i = k + 2;
            self.o.push(N_MATH);
            self.o.push(s);
            self.o.push(self.i);
            self.o.push(ne);
            self.o.push(k);
            self.o.push(if paren { 0 } else { 1 });
            self.o.push(if paren { 2 } else { 3 });
            return NodeInfo {
                t: N_MATH,
                e: self.i,
            };
        }
        if (cls & F_VERB) != 0 {
            let code = !self.slice_is(ns, name_e, b"verb");
            let mint = self.slice_is(ns, name_e, b"mintinline");
            let mut a = ne;
            if code {
                while self.at(a) == b' ' as i32 || self.at(a) == b'\t' as i32 {
                    a += 1;
                }
            }
            if code && self.at(a) == b'[' as i32 {
                let mut depth = 0i32;
                let mut k = a + 1;
                while k < self.n {
                    let ch = self.src[k as usize];
                    if ch == b'{' as u16 {
                        depth += 1;
                    } else if ch == b'}' as u16 {
                        depth -= 1;
                    } else if ch == b']' as u16 && depth <= 0 {
                        break;
                    } else if ch == b'\n' as u16 {
                        let mut z = k + 1;
                        while z < self.n {
                            let c2 = self.src[z as usize];
                            if c2 == b' ' as u16 || c2 == b'\t' as u16 || c2 == b'\r' as u16 {
                                z += 1;
                            } else {
                                break;
                            }
                        }
                        if z >= self.n || self.src[z as usize] == b'\n' as u16 {
                            k = self.n;
                            break;
                        }
                    }
                    k += 1;
                }
                if k >= self.n {
                    self.had_unclosed = true;
                    self.i = ne;
                    self.head(ns, name_e, s, ge, ne, star);
                    return NodeInfo { t: N_CMD, e: ge };
                }
                a = k + 1;
                while self.at(a) == b' ' as i32 || self.at(a) == b'\t' as i32 {
                    a += 1;
                }
            }
            if mint {
                let mut k = if self.at(a) == b'{' as i32 {
                    a + 1
                } else {
                    self.n
                };
                while k < self.n
                    && self.src[k as usize] != b'}' as u16
                    && self.src[k as usize] != b'\n' as u16
                {
                    k += 1;
                }
                if k >= self.n || self.src[k as usize] != b'}' as u16 {
                    self.had_unclosed = true;
                    self.i = ne;
                    self.head(ns, name_e, s, ge, ne, star);
                    return NodeInfo { t: N_CMD, e: ge };
                }
                a = k + 1;
                while self.at(a) == b' ' as i32 || self.at(a) == b'\t' as i32 {
                    a += 1;
                }
            }
            let d = self.at(a);
            if d < 0 || is_letter(d) || is_ws(d) {
                self.i = ne;
                self.head(ns, name_e, s, ge, ne, star);
                return NodeInfo { t: N_CMD, e: ge };
            }
            let close = if code && d == b'{' as i32 && !mint {
                b'}' as i32
            } else {
                d
            };
            let bal = code && d == b'{' as i32 && mint;
            let mut end = -1i32;
            let mut eol = a + 1;
            let mut depth = 1i32;
            while eol < self.n && self.src[eol as usize] != b'\n' as u16 {
                let ch = self.src[eol as usize] as i32;
                if bal {
                    if ch == b'{' as i32 {
                        depth += 1;
                    } else if ch == b'}' as i32 {
                        depth -= 1;
                        if depth == 0 {
                            end = eol;
                            break;
                        }
                    }
                } else if ch == close {
                    end = eol;
                    break;
                }
                eol += 1;
            }
            if end < 0 {
                self.had_unclosed = true;
                let z = if eol > a + 1 && self.src[(eol - 1) as usize] == b'\r' as u16 {
                    eol - 1
                } else {
                    eol
                };
                self.i = z;
                self.o.push(N_VERB);
                self.o.push(s);
                self.o.push(z);
                self.o.push(a + 1);
                self.o.push(z);
                return NodeInfo {
                    t: N_VERB,
                    e: self.i,
                };
            }
            self.i = end + 1;
            self.o.push(N_VERB);
            self.o.push(s);
            self.o.push(self.i);
            self.o.push(a + 1);
            self.o.push(end);
            return NodeInfo {
                t: N_VERB,
                e: self.i,
            };
        }
        if (cls & F_DEF) != 0 {
            return self.parse_def(ns, name_e, s, ge, ne, star);
        }
        if (cls & F_ENVDEF) != 0 {
            return self.parse_env_def(ns, name_e, s, ge, ne, star);
        }
        if (cls & F_TEXDEF) != 0 {
            return self.parse_tex_def(ns, name_e, s, ge, ne, star);
        }
        if (cls & F_LET) != 0 {
            let h = self.head(ns, name_e, s, ge, ne, star);
            if let Some((g1a, g1b, g2a, g2b, end)) = self.let_at(ne) {
                self.i = end;
                self.set(h.pe, self.i);
                self.set(h.px, X_DEF);
                self.o.push(D_LET);
                self.o.push(g1a);
                self.o.push(g1b);
                self.o.push(g2a);
                self.o.push(g2b);
                return NodeInfo {
                    t: N_CMD,
                    e: self.i,
                };
            }
            return NodeInfo { t: N_CMD, e: ge };
        }
        if (cls & F_DMO) != 0 {
            let h = self.head(ns, name_e, s, ge, ne, star);
            let a = self.parse_args_ascii(
                b"mm",
                h.pa,
                ArgsAcc {
                    all_null: true,
                    max_e: -1,
                },
            );
            let e = self.last_end(ne, a.max_e);
            self.set(h.pe, e);
            self.set(h.px, X_DEF);
            self.o.push(D_OP);
            return NodeInfo { t: N_CMD, e };
        }
        if (cls & F_NEWTHM) != 0 {
            let h = self.head(ns, name_e, s, ge, ne, star);
            let a = self.parse_args_ascii(
                if star { b"mm" } else { b"momo" },
                h.pa,
                ArgsAcc {
                    all_null: true,
                    max_e: -1,
                },
            );
            let e = self.last_end(ne, a.max_e);
            self.set(h.pe, e);
            return NodeInfo { t: N_CMD, e };
        }
        if (cls & F_DIM) != 0 {
            let h = self.head(ns, name_e, s, ge, ne, star);
            let end = self.dim_at(ne);
            if end >= 0 {
                self.i = end;
                self.set(h.pe, self.i);
                return NodeInfo {
                    t: N_CMD,
                    e: self.i,
                };
            }
            return NodeInfo { t: N_CMD, e: ge };
        }
        if (cls & F_ACCENT) != 0 && (!word || name_e - ns == 1) {
            let h = self.head(ns, name_e, s, ge, ne, star);
            self.set(h.px, X_ACCENT);
            let mut max_e = -1i32;
            if !word {
                if self.at(self.i) == b'{' as i32 {
                    let g = self.parse_group(A_PLAIN);
                    self.set(h.pa, 1);
                    max_e = g.e;
                } else if self.at(self.i) == b'\\' as i32 {
                    let s2 = self.i;
                    self.o.push(A_SINGLE);
                    self.o.push(s2);
                    let pe = self.mark();
                    self.o.push(s2);
                    let pie = self.mark();
                    self.parse_command(true);
                    self.set(pe, self.i);
                    self.set(pie, self.i);
                    self.set(h.pa, 1);
                    max_e = self.i;
                } else if self.i < self.n && !is_ws(self.src[self.i as usize] as i32) {
                    let s2 = self.i;
                    self.o.push(A_SINGLE);
                    self.o.push(s2);
                    self.o.push(s2 + 1);
                    self.o.push(s2);
                    self.o.push(s2 + 1);
                    self.text(s2, s2 + 1);
                    self.set(h.pa, 1);
                    max_e = s2 + 1;
                    self.i += 1;
                }
            } else {
                let a = self.parse_args_ascii(
                    b"m",
                    h.pa,
                    ArgsAcc {
                        all_null: true,
                        max_e: -1,
                    },
                );
                max_e = a.max_e;
            }
            let e = self.last_end(ne, max_e);
            self.set(h.pe, e);
            return NodeInfo { t: N_CMD, e };
        }

        // Signature lookup
        let mut sig_idx: i32 = if (cls & F_SIG) != 0 {
            (cls >> 16) - 1
        } else {
            -1
        };
        if sig_idx < 0 {
            sig_idx = self.tables.user.get(
                &self.tables.user_text,
                &self.src[ns as usize..name_e as usize],
            );
        }
        let known = sig_idx >= 0 || bs;
        if !known && (cls & F_CHAR) != 0 {
            self.i = ne;
            let h = self.head(ns, name_e, s, ge, ne, star);
            if self.at(self.i) == b'{' as i32 && self.at(self.i + 1) == b'}' as i32 {
                self.i += 2;
                self.o.push(A_PLAIN);
                self.o.push(ne);
                self.o.push(self.i);
                self.o.push(ne + 1);
                self.o.push(ne + 1);
                self.o.push(0);
                self.set(h.pa, 1);
                self.set(h.pe, self.i);
                return NodeInfo {
                    t: N_CMD,
                    e: self.i,
                };
            }
            self.i = ge;
            return NodeInfo { t: N_CMD, e: ge };
        }
        if !known {
            let h = self.head(ns, name_e, s, ge, ne, star);
            self.set(h.px, X_UNKNOWN);
            self.i = ne;
            let mut args_n = 0;
            let mut max_e = -1i32;
            while !self.bail {
                let c = self.at(self.i);
                if c == b'{' as i32 {
                    let g = self.parse_group(A_PLAIN);
                    self.inc(h.pa);
                    args_n += 1;
                    if g.e > max_e {
                        max_e = g.e;
                    }
                    continue;
                }
                if c == b'[' as i32 && args_n == 0 {
                    let k = self.next_ch_bracket(self.i);
                    if k > 0 && self.at(k + 1) == b'{' as i32 {
                        let a = self.parse_args_ascii(
                            b"o",
                            h.pa,
                            ArgsAcc {
                                all_null: true,
                                max_e: -1,
                            },
                        );
                        args_n += 1;
                        if a.max_e > max_e {
                            max_e = a.max_e;
                        }
                        continue;
                    }
                }
                break;
            }
            if args_n == 0 {
                self.i = ge;
            }
            let e = if args_n > 0 {
                self.last_end(ne, max_e)
            } else {
                ge
            };
            self.set(h.pe, e);
            return NodeInfo { t: N_CMD, e };
        }

        let h = self.head(ns, name_e, s, ge, ne, star);
        let mut e = ge;
        let mut any_arg = false;
        if bs {
            let save = self.i;
            let a = self.parse_args_ascii(
                b"o",
                h.pa,
                ArgsAcc {
                    all_null: true,
                    max_e: -1,
                },
            );
            if a.all_null {
                self.i = save;
                e = ge;
            } else {
                e = self.last_end(ne, a.max_e);
                any_arg = true;
            }
        } else {
            let sig = self.tables.sig_slice(sig_idx as usize);
            if !sig.is_empty() {
                let save = self.i;
                let a = self.parse_args_slice(
                    sig,
                    h.pa,
                    ArgsAcc {
                        all_null: true,
                        max_e: -1,
                    },
                );
                if a.all_null {
                    self.i = save;
                    e = ge;
                } else {
                    e = self.last_end(ne, a.max_e);
                    any_arg = true;
                }
            }
        }
        self.set(h.pe, e);
        if (cls & F_TIKZ) != 0 && any_arg && self.first_arg_present(h) {
            let end = self.tikz_at(self.i);
            if end >= 0 {
                let k = self.match_bracket(end - 1) + 1;
                self.i = k.min(self.n);
                e = self.i;
                self.set(h.pe, e);
            }
        }
        NodeInfo { t: N_CMD, e }
    }

    fn let_at(&self, k: i32) -> Option<(i32, i32, i32, i32, i32)> {
        let l = self.lim(k, 120);
        let mut p = k;
        while p < l && js_space(self.src[p as usize] as i32) {
            p += 1;
        }
        if p >= l || self.src[p as usize] != b'\\' as u16 {
            return None;
        }
        let a = p + 1;
        let mut len = 0;
        while a + len < l && is_letter(self.src[(a + len) as usize] as i32) {
            len += 1;
        }
        for alt in 0..=len {
            let q = if alt < len {
                a + (len - alt)
            } else {
                if !(a < l && js_dot(self.src[a as usize] as i32)) {
                    continue;
                }
                a + 1
            };
            if let Some((g2a, g2b, end)) = self.let_rest(q, l) {
                return Some((a, q, g2a, g2b, end));
            }
        }
        None
    }

    fn let_rest(&self, q: i32, l: i32) -> Option<(i32, i32, i32)> {
        let mut amax = 0;
        while q + amax < l && js_space(self.src[(q + amax) as usize] as i32) {
            amax += 1;
        }
        for x in (0..=amax).rev() {
            let p = q + x;
            let has_eq = p < l && self.src[p as usize] == b'=' as u16;
            let eq_opts: &[i32] = if has_eq { &[1, 0] } else { &[0] };
            for &eq in eq_opts {
                let p2 = p + eq;
                let mut bmax = 0;
                while p2 + bmax < l && js_space(self.src[(p2 + bmax) as usize] as i32) {
                    bmax += 1;
                }
                for y in (0..=bmax).rev() {
                    let r = p2 + y;
                    if r >= l {
                        continue;
                    }
                    let c = self.src[r as usize] as i32;
                    if c == b'\\' as i32 && r + 1 < l && is_letter(self.src[(r + 1) as usize] as i32)
                    {
                        let mut z = r + 1;
                        while z < l && is_letter(self.src[z as usize] as i32) {
                            z += 1;
                        }
                        return Some((r, z, z));
                    }
                    if c == b'\\' as i32 && r + 1 < l && js_dot(self.src[(r + 1) as usize] as i32) {
                        return Some((r, r + 2, r + 2));
                    }
                    if !js_space(c) {
                        return Some((r, r + 1, r + 1));
                    }
                }
            }
        }
        None
    }

    fn unit_at(&self, p: i32, l: i32, units: &[&[u8]]) -> i32 {
        for &w in units {
            let m = w.len() as i32;
            if p + m <= l && self.slice_is(p, p + m, w) {
                return m;
            }
        }
        0
    }

    fn num_unit_no_sign(&self, p: i32, l: i32, units: &[&[u8]]) -> i32 {
        let mut q = p;
        while q < l {
            let c = self.src[q as usize];
            if (c >= b'0' as u16 && c <= b'9' as u16) || c == b'.' as u16 {
                q += 1;
            } else {
                break;
            }
        }
        if q == p {
            return -1;
        }
        while q < l && js_space(self.src[q as usize] as i32) {
            q += 1;
        }
        let u = self.unit_at(q, l, units);
        if u > 0 { q + u } else { -1 }
    }

    fn num_unit(&self, p: i32, l: i32, units: &[&[u8]]) -> i32 {
        if p < l && self.src[p as usize] == b'-' as u16 {
            let r = self.num_unit_no_sign(p + 1, l, units);
            if r >= 0 {
                return r;
            }
        }
        self.num_unit_no_sign(p, l, units)
    }

    fn glue(&self, p: i32, l: i32, word: &[u8], units: &[&[u8]]) -> i32 {
        let mut q = p;
        while q < l && js_space(self.src[q as usize] as i32) {
            q += 1;
        }
        let m = word.len() as i32;
        if q + m > l || !self.slice_is(q, q + m, word) {
            return -1;
        }
        q += m;
        while q < l && js_space(self.src[q as usize] as i32) {
            q += 1;
        }
        self.num_unit(q, l, units)
    }

    fn dim_at(&self, k: i32) -> i32 {
        const U1: &[&[u8]] = &[
            b"pt", b"em", b"ex", b"in", b"cm", b"mm", b"bp", b"pc", b"dd", b"cc", b"sp", b"mu",
        ];
        const U2: &[&[u8]] = &[
            b"fill", b"fil", b"pt", b"em", b"ex", b"in", b"cm", b"mm", b"mu",
        ];
        const U3: &[&[u8]] = &[b"pt", b"em", b"ex", b"in", b"cm", b"mm", b"mu"];
        let l = self.lim(k, 120);
        let mut p = k;
        while p < l && js_space(self.src[p as usize] as i32) {
            p += 1;
        }
        let mut q = self.num_unit(p, l, U1);
        if q < 0 {
            if p < l
                && self.src[p as usize] == b'\\' as u16
                && p + 1 < l
                && is_letter(self.src[(p + 1) as usize] as i32)
            {
                q = p + 1;
                while q < l && is_letter(self.src[q as usize] as i32) {
                    q += 1;
                }
            } else {
                return -1;
            }
        }
        let r = self.glue(q, l, b"plus", U2);
        if r >= 0 {
            q = r;
        }
        let r = self.glue(q, l, b"minus", U3);
        if r >= 0 {
            q = r;
        }
        q
    }

    fn tikz_at(&self, k: i32) -> i32 {
        let l = self.lim(k, 40);
        let mut p = k;
        while p < l && js_space(self.src[p as usize] as i32) {
            p += 1;
        }
        if p < l
            && self.src[p as usize] == b'+' as u16
            && p + 1 < l
            && self.src[(p + 1) as usize] == b'=' as u16
        {
            p += 2;
        } else if p < l && self.src[p as usize] == b'=' as u16 {
            p += 1;
        } else {
            return -1;
        }
        while p < l && js_space(self.src[p as usize] as i32) {
            p += 1;
        }
        if p < l && self.src[p as usize] == b'[' as u16 {
            p + 1
        } else {
            -1
        }
    }

    fn name_then<F>(&self, a: i32, l: i32, rest: F) -> Option<(i32, i32, i32)>
    where
        F: Fn(i32) -> i32,
    {
        let mut len = 0;
        while a + len < l && is_letter(self.src[(a + len) as usize] as i32) {
            len += 1;
        }
        for x in (1..=len).rev() {
            let r = rest(a + x);
            if r >= 0 {
                return Some((a, a + x, r));
            }
        }
        if a < l && js_dot(self.src[a as usize] as i32) {
            let r = rest(a + 1);
            if r >= 0 {
                return Some((a, a + 1, r));
            }
        }
        None
    }

    fn parse_def(&mut self, ns: i32, name_e: i32, s: i32, ge: i32, ne: i32, star: bool) -> NodeInfo {
        let h = self.head(ns, name_e, s, ge, ne, star);
        let l = self.lim(ne, 200);
        let mut p = ne;
        while p < l && js_space(self.src[p as usize] as i32) {
            p += 1;
        }
        let mut m = None;
        if p < l && self.src[p as usize] == b'{' as u16 {
            let mut q = p + 1;
            while q < l && js_space(self.src[q as usize] as i32) {
                q += 1;
            }
            if q < l && self.src[q as usize] == b'\\' as u16 {
                m = self.name_then(q + 1, l, |mut r| {
                    while r < l && js_space(self.src[r as usize] as i32) {
                        r += 1;
                    }
                    if r < l && self.src[r as usize] == b'}' as u16 {
                        r + 1
                    } else {
                        -1
                    }
                });
            }
        }
        if m.is_none() && p < l && self.src[p as usize] == b'\\' as u16 {
            m = self.name_then(p + 1, l, |r| r);
        }
        let Some((ga, gb, end)) = m else {
            self.i = ne;
            return NodeInfo { t: N_CMD, e: ge };
        };
        self.i = end;
        let (mut nmode, mut na, mut nb, mut da, mut db) = (0, 0, 0, -1, -1);
        let mut j = self.peek_after_spaces();
        if j >= 0 && self.at(j) == b'[' as i32 {
            let k = self.next_ch_bracket(j);
            if k > 0 {
                nmode = 1;
                na = j + 1;
                nb = k;
                self.i = k + 1;
            }
        }
        j = self.peek_after_spaces();
        if j >= 0 && self.at(j) == b'[' as i32 {
            let k = self.match_bracket(j);
            da = j + 1;
            db = k;
            self.i = k + 1;
        }
        j = self.peek_after_spaces();
        let (mut bs, mut be) = (-1, -1);
        if j >= 0 && self.at(j) == b'{' as i32 {
            self.i = j;
            let k = self.match_brace(j);
            bs = j + 1;
            be = k;
            self.i = (k + 1).min(self.n);
        }
        self.set(h.pe, self.i);
        self.set(h.px, X_DEF);
        self.o.push(D_CMD);
        self.o.push(ga);
        self.o.push(gb);
        self.o.push(nmode);
        self.o.push(na);
        self.o.push(nb);
        self.o.push(da);
        self.o.push(db);
        self.o.push(bs);
        self.o.push(be);
        NodeInfo {
            t: N_CMD,
            e: self.i,
        }
    }

    fn parse_env_def(
        &mut self,
        ns: i32,
        name_e: i32,
        s: i32,
        ge: i32,
        ne: i32,
        star: bool,
    ) -> NodeInfo {
        let h = self.head(ns, name_e, s, ge, ne, star);
        let Some((mut a, mut b, end)) = self.braced_at(ne, 200) else {
            self.i = ne;
            return NodeInfo { t: N_CMD, e: ge };
        };
        self.i = end;
        let (mut nmode, mut na, mut nb) = (0, 0, 0);
        let mut j = self.peek_after_spaces();
        if j >= 0 && self.at(j) == b'[' as i32 {
            let k = self.next_ch_bracket(j);
            if k > 0 {
                nmode = 1;
                na = j + 1;
                nb = k;
                self.i = k + 1;
            }
        }
        j = self.peek_after_spaces();
        if j >= 0 && self.at(j) == b'[' as i32 {
            let k = self.match_bracket(j);
            self.i = k + 1;
        }
        let mut pa = [-1i32; 2];
        let mut pb = [-1i32; 2];
        let mut parts = 0usize;
        for _ in 0..2 {
            j = self.peek_after_spaces();
            if j >= 0 && self.at(j) == b'{' as i32 {
                let k = self.match_brace(j);
                pa[parts] = j + 1;
                pb[parts] = k;
                parts += 1;
                self.i = (k + 1).min(self.n);
            }
        }
        self.trim(&mut a, &mut b);
        self.set(h.pe, self.i);
        self.set(h.px, X_DEF);
        self.o.push(D_ENV);
        self.o.push(a);
        self.o.push(b);
        self.o.push(nmode);
        self.o.push(na);
        self.o.push(nb);
        self.o.push(pa[0]);
        self.o.push(pb[0]);
        self.o.push(pa[1]);
        self.o.push(pb[1]);
        NodeInfo {
            t: N_CMD,
            e: self.i,
        }
    }

    fn parse_tex_def(
        &mut self,
        ns: i32,
        name_e: i32,
        s: i32,
        ge: i32,
        ne: i32,
        star: bool,
    ) -> NodeInfo {
        let h = self.head(ns, name_e, s, ge, ne, star);
        let l = self.lim(ne, 200);
        let mut p = ne;
        while p < l && js_space(self.src[p as usize] as i32) {
            p += 1;
        }
        if p >= l || self.src[p as usize] != b'\\' as u16 {
            self.i = ne;
            return NodeInfo { t: N_CMD, e: ge };
        }
        let a = p + 1;
        let mut q = a;
        while q < l && is_letter(self.src[q as usize] as i32) {
            q += 1;
        }
        if q == a {
            if a < l && js_dot(self.src[a as usize] as i32) {
                q = a + 1;
            } else {
                self.i = ne;
                return NodeInfo { t: N_CMD, e: ge };
            }
        }
        let mut nargs = 0;
        let mut r = q;
        loop {
            let mut t = r;
            while t < l && js_space(self.src[t as usize] as i32) {
                t += 1;
            }
            if t + 1 < l
                && self.src[t as usize] == b'#' as u16
                && self.src[(t + 1) as usize] >= b'0' as u16
                && self.src[(t + 1) as usize] <= b'9' as u16
            {
                nargs += 1;
                r = t + 2;
            } else {
                break;
            }
        }
        while r < l && js_space(self.src[r as usize] as i32) {
            r += 1;
        }
        self.i = r;
        let (mut bs, mut be) = (-1, -1);
        if self.at(self.i) == b'{' as i32 {
            let k = self.match_brace(self.i);
            bs = self.i + 1;
            be = k;
            self.i = (k + 1).min(self.n);
        }
        self.set(h.pe, self.i);
        self.set(h.px, X_DEF);
        self.o.push(D_CMD);
        self.o.push(a);
        self.o.push(q);
        self.o.push(0);
        self.o.push(nargs);
        self.o.push(0);
        self.o.push(-1);
        self.o.push(-1);
        self.o.push(bs);
        self.o.push(be);
        NodeInfo {
            t: N_CMD,
            e: self.i,
        }
    }

    fn match_brace(&mut self, j: i32) -> i32 {
        let mut d = 0i32;
        let mut k = j;
        while k < self.n {
            let c = self.src[k as usize];
            if c == b'\\' as u16 {
                k += 2;
                continue;
            }
            if c == b'%' as u16 {
                while k < self.n && self.src[k as usize] != b'\n' as u16 {
                    k += 1;
                }
                k += 1;
                continue;
            }
            if c == b'{' as u16 {
                d += 1;
            } else if c == b'}' as u16 {
                d -= 1;
                if d == 0 {
                    return k;
                }
            }
            k += 1;
        }
        self.had_unclosed = true;
        self.n
    }

    fn match_bracket(&mut self, j: i32) -> i32 {
        let mut d = 0i32;
        let mut k = j + 1;
        while k < self.n {
            let c = self.src[k as usize];
            if c == b'\\' as u16 {
                k += 2;
                continue;
            }
            if c == b'{' as u16 {
                d += 1;
            } else if c == b'}' as u16 {
                d -= 1;
            } else if c == b']' as u16 && d == 0 {
                return k;
            }
            k += 1;
        }
        self.had_unclosed = true;
        self.n
    }

    fn end_loose(&self, from: i32, a: i32, b: i32) -> Option<(i32, i32)> {
        let m = b - a;
        let name = &self.src[a as usize..b as usize];
        let mut k = from.max(0);
        while k + 4 <= self.n {
            if self.src[k as usize] != b'\\' as u16 || !self.starts_with(b"\\end", k) {
                k += 1;
                continue;
            }
            let mut p = k + 4;
            while p < self.n && js_space(self.src[p as usize] as i32) {
                p += 1;
            }
            if self.at(p) != b'{' as i32 {
                k += 1;
                continue;
            }
            p += 1;
            while p < self.n && js_space(self.src[p as usize] as i32) {
                p += 1;
            }
            if p + m > self.n || &self.src[p as usize..(p + m) as usize] != name {
                k += 1;
                continue;
            }
            p += m;
            while p < self.n && js_space(self.src[p as usize] as i32) {
                p += 1;
            }
            if self.at(p) != b'}' as i32 {
                k += 1;
                continue;
            }
            return Some((k, p + 1));
        }
        None
    }

    fn user_raw_env(&self, a: i32, b: i32) -> bool {
        let m = (b - a) as usize;
        if m > 128 {
            return false;
        }
        let mut buf = [0u16; 136];
        const PRE: &[u8] = b" rawenv:";
        for (q, &ch) in PRE.iter().enumerate() {
            buf[q] = ch as u16;
        }
        buf[8..8 + m].copy_from_slice(&self.src[a as usize..b as usize]);
        let v = self.tables.user.get(&self.tables.user_text, &buf[..8 + m]);
        v >= 0 && !self.tables.sig_slice(v as usize).is_empty()
    }

    fn parse_env(&mut self, s: i32) -> NodeInfo {
        let Some((mut a, mut b, end)) = self.braced_at(self.i, 120) else {
            self.o.push(N_STRAY);
            self.o.push(2);
            self.o.push(0);
            self.o.push(0);
            self.o.push(s);
            self.o.push(self.i);
            self.o.push(0);
            return NodeInfo {
                t: N_STRAY,
                e: self.i,
            };
        };
        self.trim(&mut a, &mut b);
        self.i = end;
        let name_end = self.i;
        let key = &self.src[a as usize..b as usize];
        let sv = self.tables.env_sig.get(&self.tables.text, key);
        let math = self.tables.math_envs.get(&self.tables.text, key) >= 0;
        let is_raw = math
            || self.tables.raw_envs.get(&self.tables.text, key) >= 0
            || self.user_raw_env(a, b);
        let start = self.o.len();
        self.o.push(N_ENV);
        self.o.push(a);
        self.o.push(b);
        self.o.push(s);
        let pe = self.mark();
        self.o.push(s);
        let pbe = self.mark();
        let pes = self.mark();
        self.o.push(name_end);
        let praw = self.mark();
        self.o.push(if math { 1 } else { 0 });
        let pa = self.mark();

        if is_raw {
            self.set(praw, 1);
            if self.slice_is(a, b, b"alignat") || self.slice_is(a, b, b"alignat*") {
                self.parse_args_ascii(
                    b"m",
                    pa,
                    ArgsAcc {
                        all_null: true,
                        max_e: -1,
                    },
                );
            } else if self.slice_is(a, b, b"minted") {
                self.parse_args_ascii(
                    b"om",
                    pa,
                    ArgsAcc {
                        all_null: true,
                        max_e: -1,
                    },
                );
            } else if self.slice_is(a, b, b"lstlisting") || self.slice_is(a, b, b"Verbatim") {
                if self.at(self.i) == b'[' as i32 {
                    self.parse_args_ascii(
                        b"o",
                        pa,
                        ArgsAcc {
                            all_null: true,
                            max_e: -1,
                        },
                    );
                }
            }
            let be = self.i;
            let m = b - a;
            let mut plain_name = true;
            for q in a..b {
                if !name_ch(self.src[q as usize] as i32) {
                    plain_name = false;
                    break;
                }
            }
            if plain_name {
                if !self.ix_built {
                    self.build_end_index();
                }
                let id = self.ix_names.get(self.src, &self.src[a as usize..b as usize]);
                let mut k = -1i32;
                let mut len = 0i32;
                if id >= 0 {
                    let uid = id as usize;
                    let x = Self::at_or_after(&self.x_pos, self.x_off[uid], self.x_off[uid + 1], be);
                    if x < self.x_off[uid + 1] {
                        k = self.x_pos[x as usize];
                        len = m + 6;
                    } else {
                        let l =
                            Self::at_or_after(&self.l_pos, self.l_off[uid], self.l_off[uid + 1], be);
                        if l < self.l_off[uid + 1] {
                            k = self.l_pos[l as usize];
                            len = self.l_len[l as usize];
                        }
                    }
                }
                if k < 0 {
                    self.had_unclosed = true;
                    self.i = be;
                    self.o.truncate(start);
                    self.o.push(N_STRAY);
                    self.o.push(1);
                    self.o.push(a);
                    self.o.push(b);
                    self.o.push(s);
                    self.o.push(be);
                    self.o.push(1);
                    return NodeInfo {
                        t: N_STRAY,
                        e: be,
                    };
                }
                self.i = k + len;
                self.set(pe, self.i);
                self.set(pbe, be);
                self.set(pes, k);
                return NodeInfo {
                    t: N_ENV,
                    e: self.i,
                };
            }

            // Non-plain raw env name
            let mut closer = Vec::with_capacity((m + 6) as usize);
            for &ch in b"\\end{" {
                closer.push(ch as u16);
            }
            closer.extend_from_slice(&self.src[a as usize..b as usize]);
            closer.push(b'}' as u16);
            let es_idx = self.env_seen_of(a, b);
            let k_exact = if self.env_seen[es_idx].exact.known(be) {
                self.env_seen[es_idx].exact.found
            } else {
                let r = self.index_of_slice(&closer, be);
                self.env_seen[es_idx].exact = Seen { from: be, found: r };
                r
            };
            let k = if k_exact >= 0 {
                self.i = k_exact + m + 6;
                k_exact
            } else {
                if !self.env_seen[es_idx].loose.known(be) {
                    self.env_seen[es_idx].loose.from = be;
                    if let Some((ms, me)) = self.end_loose(be, a, b) {
                        self.env_seen[es_idx].loose.found = ms;
                        self.env_seen[es_idx].loose_len = me - ms;
                    } else {
                        self.env_seen[es_idx].loose.found = -1;
                    }
                }
                let lf = self.env_seen[es_idx].loose.found;
                if lf >= 0 {
                    self.i = lf + self.env_seen[es_idx].loose_len;
                    lf
                } else {
                    self.had_unclosed = true;
                    self.i = be;
                    self.o.truncate(start);
                    self.o.push(N_STRAY);
                    self.o.push(1);
                    self.o.push(a);
                    self.o.push(b);
                    self.o.push(s);
                    self.o.push(be);
                    self.o.push(1);
                    return NodeInfo {
                        t: N_STRAY,
                        e: be,
                    };
                }
            };
            self.set(pe, self.i);
            self.set(pbe, be);
            self.set(pes, k);
            return NodeInfo {
                t: N_ENV,
                e: self.i,
            };
        }

        // Non-raw environment
        let has_sig = sv >= 0 && !self.tables.sig_slice(sv as usize).is_empty();
        let is_plain = self
            .tables
            .plain_envs
            .get(&self.tables.text, &self.src[a as usize..b as usize])
            >= 0;
        if has_sig {
            let sig = self.tables.sig_slice(sv as usize);
            self.parse_args_slice(
                sig,
                pa,
                ArgsAcc {
                    all_null: true,
                    max_e: -1,
                },
            );
        } else if !is_plain {
            self.parse_args_ascii(
                b"o",
                pa,
                ArgsAcc {
                    all_null: true,
                    max_e: -1,
                },
            );
        }
        let be = self.i;

        // Check if this is the top-level document environment
        let is_top_doc = self.record_doc
            && self.env_stack.is_empty()
            && self.depth == 1
            && self.slice_is(a, b, b"document");
        let rec_children = is_top_doc && !self.doc.has_doc;
        if is_top_doc && self.doc.has_doc {
            self.doc.multi_doc = true;
        }

        self.env_stack.push((a, b));
        let pn = self.mark();
        let cnt = self.parse_seq(STOP_NONE, rec_children);
        self.env_stack.pop();

        let es = self.i;
        let mut e = self.i;
        let mut closed = false;
        if let Some((mut ma, mut mb, mend)) = self.end_at(self.i) {
            self.trim(&mut ma, &mut mb);
            if mb - ma == b - a
                && self.src[ma as usize..mb as usize] == self.src[a as usize..b as usize]
            {
                self.i = mend;
                e = self.i;
                closed = true;
            }
        }
        if !closed {
            self.had_unclosed = true;
        }
        if rec_children {
            self.doc.has_doc = true;
            self.doc.doc_idx = self.top_count;
            self.doc.doc_name_s = a;
            self.doc.doc_name_e = b;
            self.doc.doc_be = be;
            self.doc.doc_es = es;
            self.doc.doc_e = e;
            self.doc.doc_closed = closed;
        }
        self.set(pe, e);
        self.set(pbe, be);
        self.set(pes, es);
        self.set(pn, cnt);
        NodeInfo { t: N_ENV, e }
    }

    pub fn run(&mut self) {
        let pn = self.mark();
        let mut cnt = self.parse_seq(STOP_NONE, false);
        while self.i < self.n && !self.bail {
            let s = self.i;
            self.special(self.src[s as usize] as i32, s, s + 1, true);
            cnt += 1;
            self.top_count += 1;
            self.i += 1;
            cnt += self.parse_seq(STOP_NONE, false);
        }
        self.set(pn, cnt);
        self.doc.had_failed_scan = self.failed_scan > 0;
        self.doc.had_unclosed = self.had_unclosed;
    }

    /// Incremental re-parse of top-level children inside the document environment.
    /// Returns Some((lo, hi, delta, new_doc_es, new_doc_e, new_children)) on exact resync,
    /// or None if a full re-parse is needed.
    pub fn run_doc_incr(
        src: &'a [u16],
        tables: &'a Tables,
        o: &'a mut Vec<i32>,
        doc: &DocMeta,
        old_children: &[ChildMeta],
        start: i32,
        deleted: i32,
        inserted: i32,
    ) -> Option<(usize, usize, i32, i32, i32, Vec<ChildMeta>)> {
        if !doc.incr_ok() {
            return None;
        }
        let edit_old_end = start + deleted;
        if start < doc.doc_be || edit_old_end > doc.doc_es {
            return None;
        }
        let delta = inserted - deleted;
        let edit_new_end = start + inserted;
        let new_doc_es = doc.doc_es + delta;
        let new_doc_e = doc.doc_e + delta;

        // Binary search for first child with e >= start
        let mut lo = {
            let mut l = 0usize;
            let mut r = old_children.len();
            while l < r {
                let m = (l + r) >> 1;
                if old_children[m].e < start {
                    l = m + 1;
                } else {
                    r = m;
                }
            }
            l
        };
        if lo > 0 {
            lo -= 1;
        }
        if lo > 0
            && old_children[lo - 1].kind == N_COMMENT as u8
            && old_children[lo - 1].ends_nl
        {
            lo -= 1;
        }

        let region_start = if lo == 0 {
            doc.doc_be
        } else {
            old_children[lo - 1].e
        };
        let mut prev_t = if lo == 0 {
            0
        } else {
            old_children[lo - 1].kind as i32
        };
        let mut prev_e = if lo == 0 {
            0
        } else {
            old_children[lo - 1].e
        };
        let mut count_so_far = lo;

        o.clear();
        // Header: [1 (incr), doc_idx, lo, hi, delta, new_doc_es, new_doc_e, new_count]
        o.push(1);
        o.push(doc.doc_idx);
        o.push(lo as i32);
        let p_hi = o.len();
        o.push(0);
        o.push(delta);
        o.push(new_doc_es);
        o.push(new_doc_e);
        let p_cnt = o.len();
        o.push(0);

        let mut p = Parser::new(src, tables, o, false);
        p.i = region_start;
        p.depth = 2; // top-level is 1, document body is 2
        p.env_stack.push((doc.doc_name_s, doc.doc_name_e));

        let mut new_children: Vec<ChildMeta> = Vec::new();
        let mut resync_hi: Option<usize> = None;

        // Helper: verify end{document} sits intact at new_doc_es..new_doc_e
        let check_doc_end = |p: &Parser| -> bool {
            if p.i != new_doc_es {
                return false;
            }
            if let Some((mut ma, mut mb, mend)) = p.end_at(p.i) {
                p.trim(&mut ma, &mut mb);
                mend == new_doc_e
                    && mb - ma == doc.doc_name_e - doc.doc_name_s
                    && p.src[ma as usize..mb as usize]
                        == p.src[doc.doc_name_s as usize..doc.doc_name_e as usize]
            } else {
                false
            }
        };

        while p.i < p.n && !p.bail {
            let c = p.src[p.i as usize] as i32;
            if c == b'\\' as i32 && p.starts_with(b"\\end", p.i) && !is_letter(p.at(p.i + 4)) {
                if let Some((mut a, mut b, _)) = p.end_at(p.i) {
                    p.trim(&mut a, &mut b);
                    if p.env_open(a, b) {
                        break;
                    }
                }
            }

            let cs = p.i;
            let (ct, ce) = if c == b'\\' as i32 {
                let r = p.parse_command(false);
                (r.t, r.e)
            } else if c == b'{' as i32 {
                let r = p.parse_group(N_GROUP);
                (r.t, r.e)
            } else if c == b'}' as i32 {
                p.special(b'}' as i32, cs, cs + 1, true);
                p.i = cs + 1;
                (N_SPECIAL, cs + 1)
            } else if c == b'$' as i32 {
                let r = p.parse_dollar();
                (r.t, r.e)
            } else if c == b'%' as i32 {
                let mut j = cs;
                while j < p.n && p.src[j as usize] != b'\n' as u16 {
                    j += 1;
                }
                if j < p.n {
                    j += 1;
                    while j < p.n
                        && (p.src[j as usize] == b' ' as u16 || p.src[j as usize] == b'\t' as u16)
                    {
                        j += 1;
                    }
                }
                p.o.push(N_COMMENT);
                p.o.push(cs);
                p.o.push(j);
                p.i = j;
                (N_COMMENT, j)
            } else if c == b'~' as i32
                || c == b'&' as i32
                || c == b'^' as i32
                || c == b'_' as i32
                || c == b'#' as i32
            {
                p.special(c, cs, cs + 1, false);
                p.i = cs + 1;
                (N_SPECIAL, cs + 1)
            } else if is_ws(c) {
                let mut j = cs;
                let mut nl = 0;
                while j < p.n && is_ws(p.src[j as usize] as i32) {
                    if p.src[j as usize] == b'\n' as u16 {
                        nl += 1;
                    }
                    j += 1;
                }
                if count_so_far > 0
                    && prev_t == N_COMMENT
                    && p.at(prev_e - 1) == b'\n' as i32
                    && nl >= 1
                {
                    nl += 1;
                }
                if nl >= 2 {
                    p.o.push(N_PAR);
                    p.o.push(cs);
                    p.o.push(j);
                    p.o.push(nl);
                    p.i = j;
                    (N_PAR, j)
                } else {
                    p.i = p.text_run(j);
                    p.finish_text_node(cs);
                    (N_TEXT, p.i)
                }
            } else {
                p.i = p.text_run(cs + 1);
                p.finish_text_node(cs);
                (N_TEXT, p.i)
            };

            if p.bail || p.failed_scan > 0 || p.had_unclosed {
                return None;
            }

            let ends_nl = ce > cs && p.at(ce - 1) == b'\n' as i32;
            let starts_ws = cs < ce && is_ws(p.at(cs));
            new_children.push(ChildMeta {
                s: cs,
                e: ce,
                kind: ct as u8,
                ends_nl,
                starts_ws,
            });
            prev_t = ct;
            prev_e = ce;
            count_so_far += 1;

            if p.i >= edit_new_end {
                if p.i == new_doc_es {
                    if check_doc_end(&p) {
                        resync_hi = Some(old_children.len());
                        break;
                    }
                    return None;
                }
                if p.i < new_doc_es {
                    let old_pos = p.i - delta;
                    // Binary search old_children for s == old_pos
                    let mut l = lo;
                    let mut r = old_children.len();
                    while l < r {
                        let m = (l + r) >> 1;
                        if old_children[m].s < old_pos {
                            l = m + 1;
                        } else {
                            r = m;
                        }
                    }
                    if l < old_children.len() && old_children[l].s == old_pos {
                        let next = old_children[l];
                        let ok_text =
                            !(prev_t == N_TEXT && (next.kind == N_TEXT as u8 || next.starts_ws));
                        let ok_par = !(prev_t == N_PAR && next.starts_ws);
                        let ok_prev_comment =
                            !(prev_t == N_COMMENT && ends_nl && next.starts_ws);
                        let ok_old_comment = !(l > 0
                            && old_children[l - 1].kind == N_COMMENT as u8
                            && old_children[l - 1].ends_nl
                            && next.starts_ws);
                        if ok_text && ok_par && ok_prev_comment && ok_old_comment {
                            resync_hi = Some(l);
                            break;
                        }
                    }
                }
            }
        }

        if resync_hi.is_none() && !p.bail && p.failed_scan == 0 && !p.had_unclosed {
            if check_doc_end(&p) {
                resync_hi = Some(old_children.len());
            }
        }

        let hi = resync_hi?;
        p.o[p_hi] = hi as i32;
        p.o[p_cnt] = new_children.len() as i32;
        Some((lo, hi, delta, new_doc_es, new_doc_e, new_children))
    }

    /// Continue an open N_TEXT node across non-stopping KIND==2 chars (specifically ']')
    /// and single-newline whitespace, then emit N_TEXT.
    fn finish_text_node(&mut self, cs: i32) {
        while self.i < self.n {
            let c = self.src[self.i as usize] as i32;
            if c == b'\\' as i32
                || c == b'{' as i32
                || c == b'}' as i32
                || c == b'$' as i32
                || c == b'%' as i32
                || c == b'~' as i32
                || c == b'&' as i32
                || c == b'^' as i32
                || c == b'_' as i32
                || c == b'#' as i32
            {
                break;
            }
            if is_ws(c) {
                let mut j = self.i;
                let mut nl = 0;
                while j < self.n && is_ws(self.src[j as usize] as i32) {
                    if self.src[j as usize] == b'\n' as u16 {
                        nl += 1;
                    }
                    j += 1;
                }
                if nl >= 2 {
                    break;
                }
                self.i = self.text_run(j);
                continue;
            }
            self.i = self.text_run(self.i + 1);
        }
        self.text(cs, self.i);
    }
}
