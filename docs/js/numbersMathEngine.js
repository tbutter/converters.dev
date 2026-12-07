/**
 * Pure, zero-dependency math & computing engine for all 12 Numbers, Math & Computing converters.
 */

const RADIX_ALPHA = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz+/';

/* ==========================================================================
   1. ARBITRARY-PRECISION RADIX CONVERTER (BigInt, Base 2–64)
   ========================================================================== */

export function parseBigIntBase(raw, base) {
  let s = String(raw).trim().replace(/[_\s]/g, '');
  if (!s) throw new Error('Enter a number.');
  const neg = s.startsWith('-');
  if (neg || s.startsWith('+')) s = s.slice(1);
  if (base === 16) s = s.replace(/^0x/i, '');
  if (base === 2) s = s.replace(/^0b/i, '');
  if (base === 8) s = s.replace(/^0o/i, '');
  const caseSensitive = base > 36;
  const src = caseSensitive ? s : s.toUpperCase();
  const b = BigInt(base);
  let acc = 0n;
  for (const ch of src) {
    const idx = RADIX_ALPHA.indexOf(ch);
    if (idx < 0 || idx >= base) throw new Error(`Invalid base-${base} digit "${ch}".`);
    acc = acc * b + BigInt(idx);
  }
  return neg ? -acc : acc;
}

export function formatBigIntBase(val, base) {
  const b = BigInt(base);
  if (val === 0n) return '0';
  const neg = val < 0n;
  let n = neg ? -val : val;
  let out = '';
  while (n > 0n) {
    out = RADIX_ALPHA[Number(n % b)] + out;
    n /= b;
  }
  return neg ? `-${out}` : out;
}

/* ==========================================================================
   2. ARABIC ↔ ROMAN NUMERALS
   ========================================================================== */

const ROMAN_PAIRS = [
  [1000, 'M'], [900, 'CM'], [500, 'D'], [400, 'CD'],
  [100, 'C'], [90, 'XC'], [50, 'L'], [40, 'XL'],
  [10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I'],
];

export function arabicToRoman(n) {
  const num = Math.trunc(Number(n));
  if (!Number.isInteger(num) || num < 1 || num > 3999) {
    throw new Error('Standard Roman numerals support integers from 1 to 3999.');
  }
  let rem = num, out = '';
  for (const [val, sym] of ROMAN_PAIRS) {
    while (rem >= val) { out += sym; rem -= val; }
  }
  return out;
}

export function romanToArabic(raw) {
  const s = String(raw).trim().toUpperCase();
  if (!/^M{0,3}(CM|CD|D?C{0,3})(XC|XL|L?X{0,3})(IX|IV|V?I{0,3})$/.test(s) || !s) {
    throw new Error('Invalid standard Roman numeral.');
  }
  const map = { I: 1, V: 5, X: 10, L: 50, C: 100, D: 500, M: 1000 };
  let total = 0;
  for (let i = 0; i < s.length; i++) {
    const cur = map[s[i]], next = map[s[i + 1]] || 0;
    total += cur < next ? -cur : cur;
  }
  return total;
}

/* ==========================================================================
   3. NUMBERS ↔ ENGLISH WORDS
   ========================================================================== */

const ONES = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine',
  'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen'];
const TENS = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];
const SCALES = ['', 'thousand', 'million', 'billion', 'trillion', 'quadrillion', 'quintillion'];

function chunkToWords(n) {
  const parts = [];
  if (n >= 100) { parts.push(`${ONES[Math.floor(n / 100)]} hundred`); n %= 100; }
  if (n >= 20) {
    const t = TENS[Math.floor(n / 10)];
    const o = n % 10;
    parts.push(o ? `${t}-${ONES[o]}` : t);
  } else if (n > 0) {
    parts.push(ONES[n]);
  }
  return parts.join(' ');
}

export function numberToWords(raw) {
  const str = String(raw).trim().replace(/,/g, '');
  if (!/^-?\d+(\.\d+)?$/.test(str)) throw new Error('Enter a valid decimal or integer number.');
  const neg = str.startsWith('-');
  const [intStr, decStr] = str.replace(/^-/, '').split('.');
  let bi = BigInt(intStr);
  let words;
  if (bi === 0n) {
    words = 'zero';
  } else {
    const groups = [];
    let scaleIdx = 0;
    while (bi > 0n) {
      const chunk = Number(bi % 1000n);
      if (chunk > 0) {
        const sc = SCALES[scaleIdx] || `10^${scaleIdx * 3}`;
        groups.unshift(sc ? `${chunkToWords(chunk)} ${sc}` : chunkToWords(chunk));
      }
      bi /= 1000n;
      scaleIdx++;
    }
    words = groups.join(' ');
  }
  if (decStr) {
    words += ' point ' + [...decStr].map((d) => ONES[Number(d)]).join(' ');
  }
  return neg ? `negative ${words}` : words;
}

export function wordsToNumber(raw) {
  const tokens = String(raw).toLowerCase().replace(/[^a-z\s-]/g, ' ').replace(/-/g, ' ').split(/\s+/).filter((t) => t && t !== 'and');
  if (!tokens.length) throw new Error('Enter English number words.');
  const wordVal = {
    zero: 0, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9,
    ten: 10, eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16, seventeen: 17, eighteen: 18, nineteen: 19,
    twenty: 20, thirty: 30, forty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90,
  };
  const scaleVal = { thousand: 1e3, million: 1e6, billion: 1e9, trillion: 1e12, quadrillion: 1e15 };
  let neg = false, total = 0, current = 0;
  for (const tok of tokens) {
    if (tok === 'negative' || tok === 'minus') { neg = true; continue; }
    if (tok === 'hundred') { current = (current || 1) * 100; }
    else if (scaleVal[tok]) { total += (current || 1) * scaleVal[tok]; current = 0; }
    else if (tok in wordVal) { current += wordVal[tok]; }
    else throw new Error(`Unknown number word "${tok}".`);
  }
  return neg ? -(total + current) : total + current;
}

/* ==========================================================================
   4. DECIMAL ↔ FRACTION / MIXED / PERCENTAGE / RATIO
   ========================================================================== */

const gcd = (a, b) => { a = Math.abs(a); b = Math.abs(b); while (b) [a, b] = [b, a % b]; return a || 1; };

export function decimalToFraction(value, maxDenom = 1000000) {
  if (!Number.isFinite(value)) throw new Error('Invalid number.');
  const sign = value < 0 ? -1 : 1;
  const x = Math.abs(value);
  let h1 = 1, h2 = 0, k1 = 0, k2 = 1, b = x;
  for (let i = 0; i < 64; i++) {
    const a = Math.floor(b);
    let h = a * h1 + h2;
    let k = a * k1 + k2;
    if (k > maxDenom) break;
    h2 = h1; h1 = h; k2 = k1; k1 = k;
    if (Math.abs(x - h1 / k1) < 1e-12) break;
    const rem = b - a;
    if (rem < 1e-12) break;
    b = 1 / rem;
  }
  const num = sign * h1, den = k1;
  const whole = Math.trunc(num / den);
  const remNum = Math.abs(num % den);
  const mixed = whole !== 0 && remNum !== 0 ? `${whole} ${remNum}/${den}` : `${num}/${den}`;
  return {
    num,
    den,
    fraction: `${num}/${den}`,
    mixed,
    percent: `${Number((value * 100).toPrecision(8))}%`,
    ratio: `${num} : ${den}`,
  };
}

export function parseFractionOrDecimal(raw) {
  const s = String(raw).trim();
  if (!s) throw new Error('Enter a decimal, fraction (3/8), mixed number (1 3/4), or percentage (75%).');
  if (s.endsWith('%')) {
    const n = Number(s.slice(0, -1));
    if (!Number.isFinite(n)) throw new Error('Invalid percentage.');
    return n / 100;
  }
  let m = s.match(/^([+-]?\d+)\s+(\d+)\s*\/\s*(\d+)$/);
  if (m) {
    const w = Number(m[1]), n = Number(m[2]), d = Number(m[3]);
    if (d === 0) throw new Error('Denominator cannot be zero.');
    return w < 0 ? w - n / d : w + n / d;
  }
  m = s.match(/^([+-]?\d+(?:\.\d+)?)\s*[:/]\s*(\d+(?:\.\d+)?)$/);
  if (m) {
    const n = Number(m[1]), d = Number(m[2]);
    if (d === 0) throw new Error('Denominator cannot be zero.');
    return n / d;
  }
  const v = Number(s);
  if (!Number.isFinite(v)) throw new Error('Invalid numeric expression.');
  return v;
}

/* ==========================================================================
   5. SCIENTIFIC & ENGINEERING NOTATION (SI PREFIXES)
   ========================================================================== */

const SI_PREFIXES = new Map([
  [-24, ['y', 'yocto']], [-21, ['z', 'zepto']], [-18, ['a', 'atto']], [-15, ['f', 'femto']],
  [-12, ['p', 'pico']], [-9, ['n', 'nano']], [-6, ['µ', 'micro']], [-3, ['m', 'milli']],
  [0, ['', '']], [3, ['k', 'kilo']], [6, ['M', 'mega']], [9, ['G', 'giga']],
  [12, ['T', 'tera']], [15, ['P', 'peta']], [18, ['E', 'exa']], [21, ['Z', 'zetta']], [24, ['Y', 'yotta']],
]);

export function formatNotations(val) {
  if (!Number.isFinite(val)) throw new Error('Enter a valid finite number.');
  if (val === 0) return { scientific: '0 × 10⁰', eNotation: '0e+0', engineering: '0 × 10⁰', si: '0', decimal: '0' };
  const exp = Math.floor(Math.log10(Math.abs(val)));
  const mant = val / (10 ** exp);
  const engExp = Math.floor(exp / 3) * 3;
  const engMant = val / (10 ** engExp);
  const prefix = SI_PREFIXES.get(engExp);
  const si = prefix ? `${Number(engMant.toPrecision(8))} ${prefix[0]}${prefix[1] ? ` (${prefix[1]})` : ''}`.trim() : `${Number(engMant.toPrecision(8))}e${engExp}`;
  return {
    decimal: val.toString(),
    eNotation: val.toExponential(6).replace(/\.?0+e/, 'e'),
    scientific: `${Number(mant.toPrecision(8))} × 10^${exp}`,
    engineering: `${Number(engMant.toPrecision(8))} × 10^${engExp}`,
    si,
  };
}

/* ==========================================================================
   6. IEEE 754 FLOATING POINT (16 / 32 / 64-BIT)
   ========================================================================== */

export function inspectIeee754(num, bits = 32) {
  if (bits === 64) {
    const buf = new ArrayBuffer(8);
    const dv = new DataView(buf);
    dv.setFloat64(0, num, false);
    const hi = dv.getUint32(0, false);
    const lo = dv.getUint32(4, false);
    const bin = hi.toString(2).padStart(32, '0') + lo.toString(2).padStart(32, '0');
    const hex = hi.toString(16).padStart(8, '0') + lo.toString(16).padStart(8, '0');
    const sign = bin[0];
    const expBits = bin.slice(1, 12);
    const mantBits = bin.slice(12);
    const expRaw = parseInt(expBits, 2);
    return { bits: 64, sign, expBits, mantBits, expBias: 1023, expUnbiased: expRaw === 0 ? -1022 : expRaw - 1023, hex: `0x${hex.toUpperCase()}`, bin, actual: dv.getFloat64(0, false) };
  }
  if (bits === 16) {
    // IEEE 754 binary16 conversion
    const f32 = new Float32Array([num]);
    const u32 = new Uint32Array(f32.buffer)[0];
    const sign = (u32 >>> 31) & 1;
    const exp32 = (u32 >>> 23) & 0xff;
    const frac32 = u32 & 0x7fffff;
    let h;
    if (exp32 === 0xff) h = (sign << 15) | (0x1f << 10) | (frac32 ? 0x200 : 0);
    else {
      const exp16 = exp32 - 127 + 15;
      if (exp16 >= 31) h = (sign << 15) | (0x1f << 10);
      else if (exp16 <= 0) h = sign << 15;
      else h = (sign << 15) | (exp16 << 10) | (frac32 >>> 13);
    }
    const bin = h.toString(2).padStart(16, '0');
    return {
      bits: 16,
      sign: bin[0],
      expBits: bin.slice(1, 6),
      mantBits: bin.slice(6),
      expBias: 15,
      expUnbiased: parseInt(bin.slice(1, 6), 2) - 15,
      hex: `0x${h.toString(16).toUpperCase().padStart(4, '0')}`,
      bin,
      actual: decodeIeee754Hex(h.toString(16).padStart(4, '0'), 16),
    };
  }
  // 32-bit
  const buf = new ArrayBuffer(4);
  const dv = new DataView(buf);
  dv.setFloat32(0, num, false);
  const u = dv.getUint32(0, false);
  const bin = u.toString(2).padStart(32, '0');
  const expRaw = parseInt(bin.slice(1, 9), 2);
  return {
    bits: 32,
    sign: bin[0],
    expBits: bin.slice(1, 9),
    mantBits: bin.slice(9),
    expBias: 127,
    expUnbiased: expRaw === 0 ? -126 : expRaw - 127,
    hex: `0x${u.toString(16).toUpperCase().padStart(8, '0')}`,
    bin,
    actual: dv.getFloat32(0, false),
  };
}

export function decodeIeee754Hex(hexStr, bits = 32) {
  const clean = String(hexStr).trim().replace(/^0x/i, '');
  if (!/^[0-9a-fA-F]+$/.test(clean)) throw new Error('Invalid hex string.');
  if (bits === 16) {
    const h = parseInt(clean.padStart(4, '0').slice(-4), 16);
    const s = (h >>> 15) ? -1 : 1;
    const e = (h >>> 10) & 0x1f;
    const f = h & 0x3ff;
    if (e === 0) return s * (f / 1024) * (2 ** -14);
    if (e === 31) return f ? NaN : s * Infinity;
    return s * (1 + f / 1024) * (2 ** (e - 15));
  }
  if (bits === 64) {
    const padded = clean.padStart(16, '0').slice(-16);
    const buf = new ArrayBuffer(8);
    const dv = new DataView(buf);
    dv.setUint32(0, parseInt(padded.slice(0, 8), 16), false);
    dv.setUint32(4, parseInt(padded.slice(8, 16), 16), false);
    return dv.getFloat64(0, false);
  }
  const padded = clean.padStart(8, '0').slice(-8);
  const buf = new ArrayBuffer(4);
  const dv = new DataView(buf);
  dv.setUint32(0, parseInt(padded, 16), false);
  return dv.getFloat32(0, false);
}

/* ==========================================================================
   7. TWO'S COMPLEMENT / SIGNED INTEGER REPRESENTATIONS
   ========================================================================== */

export function signedRepresentations(intStr, width = 8) {
  const n = BigInt(String(intStr).trim());
  const w = BigInt(width);
  const minSigned = -(1n << (w - 1n));
  const maxSigned = (1n << (w - 1n)) - 1n;
  if (n < minSigned || n > maxSigned) {
    throw new Error(`Value out of ${width}-bit signed range [${minSigned} .. ${maxSigned}].`);
  }
  const mask = (1n << w) - 1n;
  const twos = n < 0n ? (1n << w) + n : n;
  const ones = n < 0n ? ((1n << w) - 1n) + n : n;
  const signMag = n < 0n ? (1n << (w - 1n)) | (-n) : n;

  const fmtBin = (v) => v.toString(2).padStart(width, '0').replace(/(.{4})(?=.)/g, '$1 ');
  const fmtHex = (v) => `0x${(v & mask).toString(16).toUpperCase().padStart(width / 4, '0')}`;

  return {
    decimal: n.toString(),
    unsignedValue: twos.toString(),
    twosBin: fmtBin(twos),
    twosHex: fmtHex(twos),
    onesBin: fmtBin(ones),
    signMagBin: fmtBin(signMag),
  };
}

/* ==========================================================================
   8–10. COORDINATES, ANGLES, COMPLEX NUMBERS
   ========================================================================== */

export function cartesianToCoords(x, y, z = 0) {
  const r2 = Math.hypot(x, y);
  const phiRad = Math.atan2(y, x);
  const r3 = Math.hypot(x, y, z);
  const thetaRad = r3 === 0 ? 0 : Math.acos(Math.max(-1, Math.min(1, z / r3)));
  return {
    polar: { r: r2, thetaDeg: (phiRad * 180) / Math.PI, thetaRad: phiRad },
    cylindrical: { rho: r2, phiDeg: (phiRad * 180) / Math.PI, z },
    spherical: { r: r3, thetaDeg: (thetaRad * 180) / Math.PI, phiDeg: (phiRad * 180) / Math.PI },
  };
}

export function convertAngle(val, from) {
  let deg;
  if (from === 'deg') deg = val;
  else if (from === 'rad') deg = (val * 180) / Math.PI;
  else if (from === 'grad') deg = val * 0.9;
  else if (from === 'turn') deg = val * 360;
  else deg = val / 60; // arcmin
  const rad = (deg * Math.PI) / 180;
  const piFrac = decimalToFraction(deg / 180, 1000);
  return {
    deg,
    rad,
    piMultiple: `${piFrac.fraction} π`,
    grad: deg / 0.9,
    turn: deg / 360,
    arcmin: deg * 60,
    arcsec: deg * 3600,
  };
}

export function complexFromRect(a, b) {
  const r = Math.hypot(a, b);
  const thetaRad = Math.atan2(b, a);
  const thetaDeg = (thetaRad * 180) / Math.PI;
  const denom = a * a + b * b;
  return {
    a, b, r, thetaRad, thetaDeg,
    rectStr: `${Number(a.toFixed(6))} ${b >= 0 ? '+' : '-'} ${Number(Math.abs(b).toFixed(6))}i`,
    polarStr: `${Number(r.toFixed(6))} ∠ ${Number(thetaDeg.toFixed(4))}°`,
    eulerStr: `${Number(r.toFixed(6))} · e^(${Number(thetaRad.toFixed(6))}i)`,
    conjugate: `${Number(a.toFixed(6))} ${b >= 0 ? '-' : '+'} ${Number(Math.abs(b).toFixed(6))}i`,
    reciprocal: denom ? `${Number((a / denom).toFixed(6))} ${-b >= 0 ? '+' : '-'} ${Number(Math.abs(b / denom).toFixed(6))}i` : 'undefined',
  };
}

/* ==========================================================================
   11. BOOLEAN EXPRESSION → TRUTH TABLE
   ========================================================================== */

export function evaluateTruthTable(exprRaw) {
  const src = String(exprRaw).trim();
  if (!src) throw new Error('Enter a boolean expression like (A AND B) OR NOT C.');

  // Tokenize safely (no eval!)
  const norm = src
    .replace(/<->|<=>|XNOR/gi, ' XNOR ')
    .replace(/->|=>/g, ' IMP ')
    .replace(/\bNAND\b/gi, ' NAND ')
    .replace(/\bNOR\b/gi, ' NOR ')
    .replace(/\bXOR\b|\^|⊕/gi, ' XOR ')
    .replace(/\bAND\b|&&|&|∧/gi, ' AND ')
    .replace(/\bOR\b|\|\||\||∨/gi, ' OR ')
    .replace(/\bNOT\b|!|~|¬/gi, ' NOT ')
    .replace(/\(/g, ' ( ')
    .replace(/\)/g, ' ) ');

  const tokens = norm.split(/\s+/).filter(Boolean);
  const ops = new Set(['NOT', 'AND', 'NAND', 'OR', 'NOR', 'XOR', 'XNOR', 'IMP', '(', ')']);
  const vars = Array.from(new Set(tokens.filter((t) => !ops.has(t) && !/^[01]$/.test(t) && !/^(TRUE|FALSE)$/i.test(t)))).sort();
  if (vars.length > 6) throw new Error('Maximum 6 variables (64 rows) supported in truth table.');

  // Shunting-yard to RPN
  const prec = { NOT: 5, AND: 4, NAND: 4, XOR: 3, XNOR: 3, OR: 2, NOR: 2, IMP: 1 };
  const rightAssoc = new Set(['NOT', 'IMP']);
  const rpn = [];
  const stack = [];

  for (const tok of tokens) {
    if (tok === '(') stack.push(tok);
    else if (tok === ')') {
      while (stack.length && stack[stack.length - 1] !== '(') rpn.push(stack.pop());
      if (!stack.length) throw new Error('Mismatched parentheses.');
      stack.pop();
    } else if (prec[tok]) {
      while (
        stack.length &&
        prec[stack[stack.length - 1]] &&
        (prec[stack[stack.length - 1]] > prec[tok] || (prec[stack[stack.length - 1]] === prec[tok] && !rightAssoc.has(tok)))
      ) {
        rpn.push(stack.pop());
      }
      stack.push(tok);
    } else {
      rpn.push(tok);
    }
  }
  while (stack.length) {
    const top = stack.pop();
    if (top === '(') throw new Error('Mismatched parentheses.');
    rpn.push(top);
  }

  function evalEnv(env) {
    const st = [];
    for (const tok of rpn) {
      if (tok === 'NOT') {
        if (st.length < 1) throw new Error('Invalid NOT syntax.');
        st.push(!st.pop());
      } else if (prec[tok]) {
        if (st.length < 2) throw new Error(`Invalid binary operator ${tok}.`);
        const b = st.pop(), a = st.pop();
        if (tok === 'AND') st.push(a && b);
        else if (tok === 'NAND') st.push(!(a && b));
        else if (tok === 'OR') st.push(a || b);
        else if (tok === 'NOR') st.push(!(a || b));
        else if (tok === 'XOR') st.push(a !== b);
        else if (tok === 'XNOR') st.push(a === b);
        else if (tok === 'IMP') st.push(!a || b);
      } else if (tok === '1' || /^true$/i.test(tok)) st.push(true);
      else if (tok === '0' || /^false$/i.test(tok)) st.push(false);
      else st.push(Boolean(env[tok]));
    }
    if (st.length !== 1) throw new Error('Malformed boolean expression.');
    return st[0];
  }

  const rowCount = 1 << vars.length;
  const rows = [];
  const minterms = [];
  for (let i = 0; i < rowCount; i++) {
    const env = {};
    const vals = vars.map((v, idx) => {
      const bit = Boolean((i >>> (vars.length - 1 - idx)) & 1);
      env[v] = bit;
      return bit;
    });
    const out = evalEnv(env);
    rows.push({ vals, out });
    if (out) minterms.push(i);
  }

  const sop = minterms.length
    ? minterms
        .map((m) =>
          vars
            .map((v, idx) => (((m >>> (vars.length - 1 - idx)) & 1) ? v : `¬${v}`))
            .join('·')
        )
        .join(' + ')
    : '0 (Contradiction)';

  return { vars, rows, minterms, sop };
}

/* ==========================================================================
   12. MATRIX SYNTAX CONVERTER
   ========================================================================== */

export function parseMatrix(raw) {
  const cleaned = String(raw)
    .replace(/\\begin\{[a-zA-Z*]+\}|\\end\{[a-zA-Z*]+\}/g, '')
    .replace(/np\.array\s*\(|\)/g, '')
    .trim();
  if (!cleaned) throw new Error('Enter matrix rows separated by newlines or semicolons.');

  // Try JSON 2D array first
  if (cleaned.startsWith('[')) {
    try {
      const parsed = JSON.parse(cleaned);
      if (Array.isArray(parsed) && parsed.length && Array.isArray(parsed[0])) {
        return parsed.map((r) => r.map(String));
      }
    } catch { /* fall through */ }
  }

  const rowStrings = cleaned
    .split(/\\\\|;|\n/)
    .map((r) => r.replace(/[\[\]]/g, '').trim())
    .filter(Boolean);

  const matrix = rowStrings.map((r) =>
    r
      .split(/[,\t&]+|\s+/)
      .map((c) => c.trim())
      .filter(Boolean)
  );
  if (!matrix.length || !matrix[0].length) throw new Error('Could not parse matrix.');
  return matrix;
}

export function formatMatrix(mat) {
  const rows = mat.length;
  const cols = Math.max(...mat.map((r) => r.length));
  const norm = mat.map((r) => Array.from({ length: cols }, (_, i) => r[i] ?? '0'));
  const transpose = Array.from({ length: cols }, (_, c) => norm.map((r) => r[c]));

  return {
    dims: `${rows} × ${cols}`,
    latex: `\\begin{bmatrix}\n${norm.map((r) => `  ${r.join(' & ')}`).join(' \\\\\n')}\n\\end{bmatrix}`,
    numpy: `np.array([\n${norm.map((r) => `  [${r.join(', ')}]`).join(',\n')}\n])`,
    matlab: `[${norm.map((r) => r.join(' ')).join('; ')}]`,
    csv: norm.map((r) => r.join(',')).join('\n'),
    json: JSON.stringify(norm.map((r) => r.map((v) => (Number.isFinite(Number(v)) ? Number(v) : v)))),
    transposeCsv: transpose.map((r) => r.join(', ')).join('\n'),
  };
}
