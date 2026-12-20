//! Parser lookup tables loaded from JS PARSE_TABLES and per-document userSigs.

use alloc::vec;
use alloc::vec::Vec;

pub const F_DEF: i32 = 1;
pub const F_ENVDEF: i32 = 2;
pub const F_DIM: i32 = 4;
pub const F_ACCENT: i32 = 8;
pub const F_CHAR: i32 = 16;
pub const F_SIG: i32 = 32;
pub const F_BEGIN: i32 = 64;
pub const F_END: i32 = 128;
pub const F_VERB: i32 = 256;
pub const F_TEXDEF: i32 = 512;
pub const F_LET: i32 = 1024;
pub const F_DMO: i32 = 2048;
pub const F_NEWTHM: i32 = 4096;
pub const F_TIKZ: i32 = 8192;

const NAMED: [(&[u8], i32); 13] = [
    (b"begin", F_BEGIN),
    (b"end", F_END),
    (b"verb", F_VERB),
    (b"lstinline", F_VERB),
    (b"mintinline", F_VERB),
    (b"def", F_TEXDEF),
    (b"gdef", F_TEXDEF),
    (b"edef", F_TEXDEF),
    (b"xdef", F_TEXDEF),
    (b"let", F_LET),
    (b"DeclareMathOperator", F_DMO),
    (b"newtheorem", F_NEWTHM),
    (b"tikzstyle", F_TIKZ),
];

#[inline]
pub fn hash_u16(s: &[u16]) -> u32 {
    let mut h: u32 = 2166136261;
    for &c in s {
        h ^= c as u32;
        h = h.wrapping_mul(16777619);
    }
    h
}

/// Open-addressing map from UTF-16 slices stored inside a backing buffer to i32.
#[derive(Clone)]
pub struct StrMap {
    /// Each slot: (offset_in_backing_plus_1, len, value). offset == 0 means empty.
    slots: Vec<(u32, u32, i32)>,
    used: usize,
}

impl StrMap {
    pub const fn new() -> Self {
        Self {
            slots: Vec::new(),
            used: 0,
        }
    }

    pub fn clear(&mut self) {
        self.slots.clear();
        self.used = 0;
    }

    fn grow(&mut self, buf: &[u16]) {
        let nc = if self.slots.is_empty() { 64 } else { self.slots.len() * 2 };
        let mut ns = vec![(0u32, 0u32, 0i32); nc];
        let mask = nc - 1;
        for &(off1, len, val) in &self.slots {
            if off1 == 0 {
                continue;
            }
            let start = (off1 - 1) as usize;
            let key = &buf[start..start + len as usize];
            let mut h = (hash_u16(key) as usize) & mask;
            while ns[h].0 != 0 {
                h = (h + 1) & mask;
            }
            ns[h] = (off1, len, val);
        }
        self.slots = ns;
    }

    pub fn put(&mut self, buf: &[u16], start: usize, len: usize, val: i32) {
        if (self.used + 1) * 2 > self.slots.len() {
            self.grow(buf);
        }
        let mask = self.slots.len() - 1;
        let key = &buf[start..start + len];
        let mut h = (hash_u16(key) as usize) & mask;
        while self.slots[h].0 != 0 {
            let s0 = (self.slots[h].0 - 1) as usize;
            let l0 = self.slots[h].1 as usize;
            if l0 == len && &buf[s0..s0 + l0] == key {
                self.slots[h].2 = val;
                return;
            }
            h = (h + 1) & mask;
        }
        self.slots[h] = ((start + 1) as u32, len as u32, val);
        self.used += 1;
    }

    #[inline]
    pub fn get(&self, buf: &[u16], key: &[u16]) -> i32 {
        let cap = self.slots.len();
        if cap == 0 {
            return -1;
        }
        let mask = cap - 1;
        let mut h = (hash_u16(key) as usize) & mask;
        while self.slots[h].0 != 0 {
            let s0 = (self.slots[h].0 - 1) as usize;
            let l0 = self.slots[h].1 as usize;
            if l0 == key.len() && &buf[s0..s0 + l0] == key {
                return self.slots[h].2;
            }
            h = (h + 1) & mask;
        }
        -1
    }

    pub fn iter(&self) -> impl Iterator<Item = (usize, usize, i32)> + '_ {
        self.slots.iter().filter_map(|&(off1, len, val)| {
            if off1 == 0 {
                None
            } else {
                Some(((off1 - 1) as usize, len as usize, val))
            }
        })
    }
}

/// Signature slice: (in_user_buf, start, len)
#[derive(Clone, Copy)]
pub struct SigRef {
    pub in_user: bool,
    pub start: u32,
    pub len: u32,
}

pub struct Tables {
    pub ok: bool,
    /// Backing buffer for static tables + NAMED literals
    pub text: Vec<u16>,
    /// Backing buffer for current document userSigs
    pub user_text: Vec<u16>,
    pub user_ver: u64,

    pub sig: StrMap,
    pub chars: StrMap,
    pub accents: StrMap,
    pub env_sig: StrMap,
    pub math_envs: StrMap,
    pub raw_envs: StrMap,
    pub def_cmds: StrMap,
    pub env_def: StrMap,
    pub dim_cmds: StrMap,
    pub plain_envs: StrMap,
    pub names: StrMap,
    pub user: StrMap,

    pub sigs: Vec<SigRef>,
    pub nsigs_tables: usize,
}

impl Tables {
    pub const fn new() -> Self {
        Self {
            ok: false,
            text: Vec::new(),
            user_text: Vec::new(),
            user_ver: 0,
            sig: StrMap::new(),
            chars: StrMap::new(),
            accents: StrMap::new(),
            env_sig: StrMap::new(),
            math_envs: StrMap::new(),
            raw_envs: StrMap::new(),
            def_cmds: StrMap::new(),
            env_def: StrMap::new(),
            dim_cmds: StrMap::new(),
            plain_envs: StrMap::new(),
            names: StrMap::new(),
            user: StrMap::new(),
            sigs: Vec::new(),
            nsigs_tables: 0,
        }
    }

    #[inline]
    pub fn sig_slice(&self, idx: usize) -> &[u16] {
        let r = self.sigs[idx];
        let s = r.start as usize;
        let e = s + r.len as usize;
        if r.in_user {
            &self.user_text[s..e]
        } else {
            &self.text[s..e]
        }
    }

    pub fn load_tables(&mut self, input: &[u16]) -> bool {
        self.ok = false;
        self.sig.clear();
        self.chars.clear();
        self.accents.clear();
        self.env_sig.clear();
        self.math_envs.clear();
        self.raw_envs.clear();
        self.def_cmds.clear();
        self.env_def.clear();
        self.dim_cmds.clear();
        self.plain_envs.clear();
        self.names.clear();
        self.user.clear();
        self.sigs.clear();
        self.nsigs_tables = 0;
        self.user_text.clear();
        self.user_ver = self.user_ver.wrapping_add(1);

        // Copy input + append NAMED ASCII strings into self.text so self.names uses one backing buf
        let extra: usize = NAMED.iter().map(|(s, _)| s.len()).sum();
        self.text.clear();
        self.text.reserve(input.len() + extra);
        self.text.extend_from_slice(input);

        let n = input.len();
        let mut ranges = [(0usize, 0usize); 10];
        let mut p = 0;
        for sec in 0..10 {
            let mut e = p;
            while e < n && self.text[e] != 3 {
                e += 1;
            }
            ranges[sec] = (p, e);
            p = if e < n { e + 1 } else { n };
        }

        // Read sections
        read_section(&self.text, ranges[0].0, ranges[0].1, &mut self.sig, true, false, &mut self.sigs);
        read_section(&self.text, ranges[1].0, ranges[1].1, &mut self.chars, false, false, &mut self.sigs);
        read_section(&self.text, ranges[2].0, ranges[2].1, &mut self.accents, false, false, &mut self.sigs);
        read_section(&self.text, ranges[3].0, ranges[3].1, &mut self.env_sig, true, false, &mut self.sigs);
        read_section(&self.text, ranges[4].0, ranges[4].1, &mut self.math_envs, false, false, &mut self.sigs);
        read_section(&self.text, ranges[5].0, ranges[5].1, &mut self.raw_envs, false, false, &mut self.sigs);
        read_section(&self.text, ranges[6].0, ranges[6].1, &mut self.def_cmds, false, false, &mut self.sigs);
        read_section(&self.text, ranges[7].0, ranges[7].1, &mut self.env_def, false, false, &mut self.sigs);
        read_section(&self.text, ranges[8].0, ranges[8].1, &mut self.dim_cmds, false, false, &mut self.sigs);
        read_section(&self.text, ranges[9].0, ranges[9].1, &mut self.plain_envs, false, false, &mut self.sigs);

        // Build unified NAMES map
        if !add_all(&self.text, &self.sig, &mut self.names, F_SIG, true)
            || !add_all(&self.text, &self.chars, &mut self.names, F_CHAR, false)
            || !add_all(&self.text, &self.accents, &mut self.names, F_ACCENT, false)
            || !add_all(&self.text, &self.def_cmds, &mut self.names, F_DEF, false)
            || !add_all(&self.text, &self.env_def, &mut self.names, F_ENVDEF, false)
            || !add_all(&self.text, &self.dim_cmds, &mut self.names, F_DIM, false)
        {
            return false;
        }

        for &(lit, flag) in &NAMED {
            let start = self.text.len();
            for &b in lit {
                self.text.push(b as u16);
            }
            add_flags(&self.text, &mut self.names, start, lit.len(), flag);
        }

        self.nsigs_tables = self.sigs.len();
        self.ok = true;
        true
    }

    pub fn load_user(&mut self, input: &[u16]) -> bool {
        if self.user_text.as_slice() == input {
            return true;
        }
        self.user.clear();
        self.sigs.truncate(self.nsigs_tables);
        self.user_text.clear();
        self.user_text.extend_from_slice(input);
        self.user_ver = self.user_ver.wrapping_add(1);
        read_section(
            &self.user_text,
            0,
            self.user_text.len(),
            &mut self.user,
            true,
            true,
            &mut self.sigs,
        );
        true
    }
}

fn read_section(
    buf: &[u16],
    a: usize,
    b: usize,
    map: &mut StrMap,
    has_values: bool,
    in_user: bool,
    sigs: &mut Vec<SigRef>,
) {
    let mut p = a;
    while p < b {
        let mut e = p;
        while e < b && buf[e] != 1 {
            e += 1;
        }
        if e > p {
            let (ke, val) = if has_values {
                let mut sep = p;
                while sep < e && buf[sep] != 2 {
                    sep += 1;
                }
                let (vs, vl) = if sep < e {
                    (sep + 1, e - (sep + 1))
                } else {
                    (e, 0)
                };
                let idx = sigs.len() as i32;
                sigs.push(SigRef {
                    in_user,
                    start: vs as u32,
                    len: vl as u32,
                });
                (sep, idx)
            } else {
                (e, 1)
            };
            map.put(buf, p, ke - p, val);
        }
        p = if e < b { e + 1 } else { b };
    }
}

fn add_flags(buf: &[u16], names: &mut StrMap, start: usize, len: usize, flags: i32) {
    let cur = names.get(buf, &buf[start..start + len]);
    let next = (if cur < 0 { 0 } else { cur }) | flags;
    names.put(buf, start, len, next);
}

fn add_all(buf: &[u16], src: &StrMap, names: &mut StrMap, flags: i32, is_sig: bool) -> bool {
    for (start, len, val) in src.iter() {
        if is_sig && (val < 0 || val > 0x7FFE) {
            return false;
        }
        let f = flags | if is_sig { (val + 1) << 16 } else { 0 };
        add_flags(buf, names, start, len, f);
    }
    true
}
