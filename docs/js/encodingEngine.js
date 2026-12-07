/**
 * Pure, zero-dependency conversion engine for all 15 Encoding, Escaping & Ciphers converters.
 */

const textEncoder = new TextEncoder();
const textDecoder = new TextDecoder('utf-8', { fatal: false });

export function utf8ToBytes(str) {
  return textEncoder.encode(String(str ?? ''));
}

export function bytesToUtf8(bytes) {
  return textDecoder.decode(bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes));
}

export function bytesToHex(bytes, sep = ' ') {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join(sep);
}

export function hexToBytes(hex) {
  const cleaned = String(hex).replace(/[^0-9a-fA-F]/g, '');
  if (cleaned.length % 2 !== 0) throw new Error('Hex input must have an even number of hex digits.');
  const out = new Uint8Array(cleaned.length / 2);
  for (let i = 0; i < out.length; i++) out[i] = parseInt(cleaned.slice(i * 2, i * 2 + 2), 16);
  return out;
}

/* ==========================================================================
   1. BASE64 & BASE64URL
   ========================================================================== */

export function encodeBase64(bytes, { urlSafe = false, padding = true } = {}) {
  let bin = '';
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  let out = btoa(bin);
  if (urlSafe) out = out.replace(/\+/g, '-').replace(/\//g, '_');
  if (!padding) out = out.replace(/=+$/, '');
  return out;
}

export function decodeBase64(str) {
  let cleaned = String(str).trim().replace(/\s+/g, '').replace(/-/g, '+').replace(/_/g, '/');
  if (!cleaned) return new Uint8Array(0);
  const pad = cleaned.length % 4;
  if (pad === 1) throw new Error('Invalid Base64 length.');
  if (pad) cleaned += '='.repeat(4 - pad);
  const bin = atob(cleaned);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

/* ==========================================================================
   2. BASE32 / BASE32HEX / CROCKFORD BASE32
   ========================================================================== */

const BASE32_ALPHABETS = {
  rfc4648: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567',
  hex: '0123456789ABCDEFGHIJKLMNOPQRSTUV',
  crockford: '0123456789ABCDEFGHJKMNPQRSTVWXYZ',
};

export function encodeBase32(bytes, { variant = 'rfc4648', padding = true } = {}) {
  const alphabet = BASE32_ALPHABETS[variant] || BASE32_ALPHABETS.rfc4648;
  let bits = 0;
  let value = 0;
  let output = '';
  for (const byte of bytes) {
    value = (value << 8) | byte;
    bits += 8;
    while (bits >= 5) {
      output += alphabet[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits > 0) output += alphabet[(value << (5 - bits)) & 31];
  if (padding && variant !== 'crockford') {
    while (output.length % 8 !== 0) output += '=';
  }
  return output;
}

export function decodeBase32(str, variant = 'rfc4648') {
  const alphabet = BASE32_ALPHABETS[variant] || BASE32_ALPHABETS.rfc4648;
  const map = new Map();
  for (let i = 0; i < alphabet.length; i++) map.set(alphabet[i], i);
  if (variant === 'crockford') {
    map.set('O', 0);
    map.set('I', 1);
    map.set('L', 1);
  }
  const cleaned = String(str).trim().toUpperCase().replace(/[\s=-]/g, '');
  let bits = 0;
  let value = 0;
  const out = [];
  for (const ch of cleaned) {
    const v = map.get(ch);
    if (v === undefined) throw new Error(`Invalid Base32 character "${ch}".`);
    value = (value << 5) | v;
    bits += 5;
    if (bits >= 8) {
      out.push((value >>> (bits - 8)) & 0xff);
      bits -= 8;
    }
  }
  return new Uint8Array(out);
}

/* ==========================================================================
   3. BASE58 & BASE58CHECK (with pure JS SHA-256)
   ========================================================================== */

const BASE58_ALPHA = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz';
const BASE58_MAP = new Map([...BASE58_ALPHA].map((c, i) => [c, BigInt(i)]));

// Pure synchronous SHA-256 for Base58Check
const SHA256_K = new Uint32Array([
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
  0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
  0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
  0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
  0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
  0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
  0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
  0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
]);

export function sha256Sync(bytes) {
  const rotr = (x, n) => (x >>> n) | (x << (32 - n));
  const msgLen = bytes.length;
  const bitLen = BigInt(msgLen) * 8n;
  const padLen = ((56 - ((msgLen + 1) % 64)) + 64) % 64;
  const buf = new Uint8Array(msgLen + 1 + padLen + 8);
  buf.set(bytes);
  buf[msgLen] = 0x80;
  const view = new DataView(buf.buffer);
  view.setBigUint64(buf.length - 8, bitLen, false);

  let h0 = 0x6a09e667, h1 = 0xbb67ae85, h2 = 0x3c6ef372, h3 = 0xa54ff53a;
  let h4 = 0x510e527f, h5 = 0x9b05688c, h6 = 0x1f83d9ab, h7 = 0x5be0cd19;
  const w = new Uint32Array(64);

  for (let off = 0; off < buf.length; off += 64) {
    for (let i = 0; i < 16; i++) w[i] = view.getUint32(off + i * 4, false);
    for (let i = 16; i < 64; i++) {
      const s0 = rotr(w[i - 15], 7) ^ rotr(w[i - 15], 18) ^ (w[i - 15] >>> 3);
      const s1 = rotr(w[i - 2], 17) ^ rotr(w[i - 2], 19) ^ (w[i - 2] >>> 10);
      w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0;
    }
    let a = h0, b = h1, c = h2, d = h3, e = h4, f = h5, g = h6, h = h7;
    for (let i = 0; i < 64; i++) {
      const S1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
      const ch = (e & f) ^ (~e & g);
      const temp1 = (h + S1 + ch + SHA256_K[i] + w[i]) >>> 0;
      const S0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22);
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const temp2 = (S0 + maj) >>> 0;
      h = g; g = f; f = e; e = (d + temp1) >>> 0;
      d = c; c = b; b = a; a = (temp1 + temp2) >>> 0;
    }
    h0 = (h0 + a) >>> 0; h1 = (h1 + b) >>> 0; h2 = (h2 + c) >>> 0; h3 = (h3 + d) >>> 0;
    h4 = (h4 + e) >>> 0; h5 = (h5 + f) >>> 0; h6 = (h6 + g) >>> 0; h7 = (h7 + h) >>> 0;
  }

  const out = new Uint8Array(32);
  const outView = new DataView(out.buffer);
  [h0, h1, h2, h3, h4, h5, h6, h7].forEach((val, idx) => outView.setUint32(idx * 4, val, false));
  return out;
}

export function encodeBase58(bytes, { check = false } = {}) {
  let data = bytes;
  if (check) {
    const hash = sha256Sync(sha256Sync(bytes));
    data = new Uint8Array(bytes.length + 4);
    data.set(bytes);
    data.set(hash.subarray(0, 4), bytes.length);
  }
  let zeros = 0;
  while (zeros < data.length && data[zeros] === 0) zeros++;
  let num = 0n;
  for (const b of data) num = (num << 8n) | BigInt(b);
  let encoded = '';
  while (num > 0n) {
    encoded = BASE58_ALPHA[Number(num % 58n)] + encoded;
    num /= 58n;
  }
  return '1'.repeat(zeros) + encoded;
}

export function decodeBase58(str, { check = false } = {}) {
  const cleaned = String(str).trim();
  if (!cleaned) return new Uint8Array(0);
  let zeros = 0;
  while (zeros < cleaned.length && cleaned[zeros] === '1') zeros++;
  let num = 0n;
  for (const ch of cleaned) {
    const v = BASE58_MAP.get(ch);
    if (v === undefined) throw new Error(`Invalid Base58 character "${ch}".`);
    num = num * 58n + v;
  }
  const bytes = [];
  while (num > 0n) {
    bytes.push(Number(num & 0xffn));
    num >>= 8n;
  }
  bytes.reverse();
  const full = new Uint8Array(zeros + bytes.length);
  full.set(bytes, zeros);
  if (check) {
    if (full.length < 4) throw new Error('Base58Check payload too short for 4-byte checksum.');
    const payload = full.subarray(0, full.length - 4);
    const checksum = full.subarray(full.length - 4);
    const expected = sha256Sync(sha256Sync(payload)).subarray(0, 4);
    for (let i = 0; i < 4; i++) {
      if (checksum[i] !== expected[i]) throw new Error('Base58Check checksum mismatch.');
    }
    return payload;
  }
  return full;
}

/* ==========================================================================
   4. BASE85 / ASCII85 / Z85
   ========================================================================== */

const Z85_ALPHA = '0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ.-:+=^!/*?&<>()[]{}@%$#';
const Z85_MAP = new Map([...Z85_ALPHA].map((c, i) => [c, i]));

export function encodeBase85(bytes, variant = 'ascii85') {
  if (variant === 'z85') {
    const pad = (4 - (bytes.length % 4)) % 4;
    const buf = new Uint8Array(bytes.length + pad);
    buf.set(bytes);
    let out = '';
    for (let i = 0; i < buf.length; i += 4) {
      let val = (((buf[i] << 24) | (buf[i + 1] << 16) | (buf[i + 2] << 8) | buf[i + 3]) >>> 0);
      let chunk = '';
      for (let j = 0; j < 5; j++) {
        chunk = Z85_ALPHA[val % 85] + chunk;
        val = Math.floor(val / 85);
      }
      out += chunk;
    }
    return pad ? out.slice(0, out.length - pad) : out;
  }

  // Ascii85 (Adobe)
  let out = '';
  for (let i = 0; i < bytes.length; i += 4) {
    const rem = Math.min(4, bytes.length - i);
    const b0 = bytes[i] || 0;
    const b1 = bytes[i + 1] || 0;
    const b2 = bytes[i + 2] || 0;
    const b3 = bytes[i + 3] || 0;
    let val = (((b0 << 24) | (b1 << 16) | (b2 << 8) | b3) >>> 0);
    if (rem === 4 && val === 0) {
      out += 'z';
      continue;
    }
    let chunk = '';
    for (let j = 0; j < 5; j++) {
      chunk = String.fromCharCode((val % 85) + 33) + chunk;
      val = Math.floor(val / 85);
    }
    out += chunk.slice(0, rem + 1);
  }
  return variant === 'ascii85-wrapped' ? `<~${out}~>` : out;
}

export function decodeBase85(str, variant = 'ascii85') {
  let cleaned = String(str).trim();
  if (!cleaned) return new Uint8Array(0);
  if (variant === 'z85') {
    cleaned = cleaned.replace(/\s+/g, '');
    const out = [];
    for (let i = 0; i < cleaned.length; i += 5) {
      const slice = cleaned.slice(i, i + 5);
      const pad = 5 - slice.length;
      const padded = slice + '#'.repeat(pad);
      let val = 0;
      for (const ch of padded) {
        const idx = Z85_MAP.get(ch);
        if (idx === undefined) throw new Error(`Invalid Z85 character "${ch}".`);
        val = val * 85 + idx;
      }
      const bytes = [(val >>> 24) & 0xff, (val >>> 16) & 0xff, (val >>> 8) & 0xff, val & 0xff];
      for (let k = 0; k < 4 - pad; k++) out.push(bytes[k]);
    }
    return new Uint8Array(out);
  }

  cleaned = cleaned.replace(/^<~/, '').replace(/~>$/, '').replace(/\s+/g, '');
  const out = [];
  let i = 0;
  while (i < cleaned.length) {
    if (cleaned[i] === 'z') {
      out.push(0, 0, 0, 0);
      i++;
      continue;
    }
    const slice = cleaned.slice(i, i + 5);
    const pad = 5 - slice.length;
    const padded = slice + 'u'.repeat(pad);
    let val = 0;
    for (const ch of padded) {
      const code = ch.charCodeAt(0) - 33;
      if (code < 0 || code > 84) throw new Error(`Invalid Ascii85 character "${ch}".`);
      val = val * 85 + code;
    }
    if (val > 0xffffffff) throw new Error('Ascii85 32-bit overflow.');
    const bytes = [(val >>> 24) & 0xff, (val >>> 16) & 0xff, (val >>> 8) & 0xff, val & 0xff];
    for (let k = 0; k < 4 - pad; k++) out.push(bytes[k]);
    i += slice.length;
  }
  return new Uint8Array(out);
}

/* ==========================================================================
   5. URL / PERCENT ENCODING
   ========================================================================== */

export function encodeUrlText(str, mode = 'component') {
  if (mode === 'uri') return encodeURI(str);
  if (mode === 'form') return encodeURIComponent(str).replace(/%20/g, '+');
  return encodeURIComponent(str);
}

export function decodeUrlText(str, mode = 'component') {
  const prepared = mode === 'form' ? str.replace(/\+/g, ' ') : str;
  return mode === 'uri' ? decodeURI(prepared) : decodeURIComponent(prepared);
}

/* ==========================================================================
   6. HTML ENTITIES
   ========================================================================== */

const NAMED_ENCODE = {
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  '\u00a0': '&nbsp;', '©': '&copy;', '®': '&reg;', '™': '&trade;',
  '€': '&euro;', '£': '&pound;', '¥': '&yen;', '¢': '&cent;',
  '§': '&sect;', '°': '&deg;', '±': '&plusmn;', '×': '&times;', '÷': '&divide;',
  '–': '&ndash;', '—': '&mdash;', '…': '&hellip;', '•': '&bull;',
  '←': '&larr;', '→': '&rarr;', '↑': '&uarr;', '↓': '&darr;', '↔': '&harr;',
  '≤': '&le;', '≥': '&ge;', '≠': '&ne;', '≈': '&asymp;', '∞': '&infin;',
};

const NAMED_DECODE = Object.fromEntries(
  Object.entries(NAMED_ENCODE).map(([ch, ent]) => [ent.slice(1, -1), ch]).concat([['apos', "'"]])
);

export function encodeHtmlEntities(str, mode = 'named') {
  if (mode === 'decimal') {
    return Array.from(str, (ch) => {
      const cp = ch.codePointAt(0);
      return cp > 127 || '&<>"\''.includes(ch) ? `&#${cp};` : ch;
    }).join('');
  }
  if (mode === 'hex') {
    return Array.from(str, (ch) => {
      const cp = ch.codePointAt(0);
      return cp > 127 || '&<>"\''.includes(ch) ? `&#x${cp.toString(16).toUpperCase()};` : ch;
    }).join('');
  }
  return Array.from(str, (ch) => {
    if (NAMED_ENCODE[ch]) return NAMED_ENCODE[ch];
    const cp = ch.codePointAt(0);
    return cp > 127 ? `&#${cp};` : ch;
  }).join('');
}

export function decodeHtmlEntities(str) {
  return String(str).replace(/&(#x[0-9a-fA-F]+|#\d+|[a-zA-Z][a-zA-Z0-9]+);/g, (full, body) => {
    if (body.startsWith('#x') || body.startsWith('#X')) {
      const cp = parseInt(body.slice(2), 16);
      return cp <= 0x10ffff ? String.fromCodePoint(cp) : full;
    }
    if (body.startsWith('#')) {
      const cp = parseInt(body.slice(1), 10);
      return cp <= 0x10ffff ? String.fromCodePoint(cp) : full;
    }
    return NAMED_DECODE[body] ?? full;
  });
}

/* ==========================================================================
   7. UNICODE CODE POINTS & UTF BYTES
   ========================================================================== */

export function inspectUnicode(str) {
  const chars = Array.from(String(str));
  const codePoints = chars.map((ch) => `U+${ch.codePointAt(0).toString(16).toUpperCase().padStart(4, '0')}`);
  const jsEscapes = chars.map((ch) => {
    const cp = ch.codePointAt(0);
    return cp > 0xffff ? `\\u{${cp.toString(16).toUpperCase()}}` : `\\u${cp.toString(16).toUpperCase().padStart(4, '0')}`;
  });
  const cssEscapes = chars.map((ch) => `\\${ch.codePointAt(0).toString(16).toUpperCase()}`);
  const utf8Hex = bytesToHex(utf8ToBytes(str), ' ').toUpperCase();
  const utf16Units = [];
  for (let i = 0; i < str.length; i++) utf16Units.push(str.charCodeAt(i).toString(16).toUpperCase().padStart(4, '0'));
  const utf32Units = chars.map((ch) => ch.codePointAt(0).toString(16).toUpperCase().padStart(8, '0'));

  return {
    codePoints: codePoints.join(' '),
    jsEscapes: jsEscapes.join(''),
    cssEscapes: cssEscapes.join(' '),
    utf8Hex,
    utf16Hex: utf16Units.join(' '),
    utf32Hex: utf32Units.join(' '),
    charCount: chars.length,
    utf8Bytes: utf8ToBytes(str).length,
    utf16CodeUnits: str.length,
  };
}

export function decodeCodePoints(raw) {
  const matches = [...String(raw).matchAll(/(?:U\+|\\u\{?|0x)([0-9a-fA-F]{1,6})\}?/g)];
  if (!matches.length) throw new Error('Expected code points like U+1F680 or \\u0041.');
  return matches.map((m) => String.fromCodePoint(parseInt(m[1], 16))).join('');
}

/* ==========================================================================
   8. TEXT ↔ BINARY / OCTAL / DECIMAL / HEX
   ========================================================================== */

export function textToRadix(str, base = 16, sep = ' ') {
  const bytes = utf8ToBytes(str);
  const padLen = base === 2 ? 8 : base === 8 ? 3 : base === 16 ? 2 : 0;
  return Array.from(bytes, (b) => b.toString(base).toUpperCase().padStart(padLen, '0')).join(sep);
}

export function radixToText(str, base = 16) {
  const trimmed = String(str).trim();
  if (!trimmed) return '';
  let tokens;
  if (base === 16 && !/[\s,;:-]/.test(trimmed)) {
    tokens = trimmed.match(/.{1,2}/g) || [];
  } else if (base === 2 && !/[\s,;:-]/.test(trimmed)) {
    tokens = trimmed.match(/.{1,8}/g) || [];
  } else {
    tokens = trimmed.split(/[\s,;:-]+/).filter(Boolean);
  }
  const bytes = tokens.map((tok) => {
    const clean = tok.replace(/^0[xXbBoO]/, '');
    const v = parseInt(clean, base);
    if (Number.isNaN(v) || v < 0 || v > 255) throw new Error(`Invalid base-${base} byte "${tok}".`);
    return v;
  });
  return bytesToUtf8(new Uint8Array(bytes));
}

/* ==========================================================================
   9. PUNYCODE (RFC 3492) & IDNA DOMAIN
   ========================================================================== */

const PUNY_BASE = 36, TMIN = 1, TMAX = 26, SKEW = 38, DAMP = 700, INIT_BIAS = 72, INIT_N = 128;

function adapt(delta, numPoints, firstTime) {
  delta = firstTime ? Math.floor(delta / DAMP) : delta >> 1;
  delta += Math.floor(delta / numPoints);
  let k = 0;
  while (delta > ((PUNY_BASE - TMIN) * TMAX) >> 1) {
    delta = Math.floor(delta / (PUNY_BASE - TMIN));
    k += PUNY_BASE;
  }
  return k + Math.floor(((PUNY_BASE - TMIN + 1) * delta) / (delta + SKEW));
}

function encodeDigit(d) {
  return String.fromCharCode(d + 22 + 75 * (d < 26 ? 1 : 0));
}

function decodeDigit(cp) {
  if (cp - 48 < 10) return cp - 22;
  if (cp - 65 < 26) return cp - 65;
  if (cp - 97 < 26) return cp - 97;
  return PUNY_BASE;
}

export function punycodeEncodeLabel(input) {
  const cps = Array.from(input, (ch) => ch.codePointAt(0));
  const basic = cps.filter((cp) => cp < 128);
  let out = String.fromCodePoint(...basic);
  const b = basic.length;
  let h = b;
  if (b > 0) out += '-';
  let n = INIT_N, delta = 0, bias = INIT_BIAS;

  while (h < cps.length) {
    const m = Math.min(...cps.filter((cp) => cp >= n));
    delta += (m - n) * (h + 1);
    n = m;
    for (const c of cps) {
      if (c < n) delta++;
      if (c === n) {
        let q = delta;
        for (let k = PUNY_BASE; ; k += PUNY_BASE) {
          const t = k <= bias ? TMIN : k >= bias + TMAX ? TMAX : k - bias;
          if (q < t) break;
          out += encodeDigit(t + ((q - t) % (PUNY_BASE - t)));
          q = Math.floor((q - t) / (PUNY_BASE - t));
        }
        out += encodeDigit(q);
        bias = adapt(delta, h + 1, h === b);
        delta = 0;
        h++;
      }
    }
    delta++;
    n++;
  }
  return out;
}

export function punycodeDecodeLabel(input) {
  const output = [];
  const delim = input.lastIndexOf('-');
  let i = 0;
  if (delim > 0) {
    for (let j = 0; j < delim; j++) output.push(input.charCodeAt(j));
    i = delim + 1;
  }
  let n = INIT_N, bias = INIT_BIAS, idx = 0;
  while (i < input.length) {
    const oldi = idx;
    let w = 1;
    for (let k = PUNY_BASE; ; k += PUNY_BASE) {
      if (i >= input.length) throw new Error('Invalid Punycode input.');
      const digit = decodeDigit(input.charCodeAt(i++));
      if (digit >= PUNY_BASE) throw new Error('Invalid Punycode character.');
      idx += digit * w;
      const t = k <= bias ? TMIN : k >= bias + TMAX ? TMAX : k - bias;
      if (digit < t) break;
      w *= PUNY_BASE - t;
    }
    const len = output.length + 1;
    bias = adapt(idx - oldi, len, oldi === 0);
    n += Math.floor(idx / len);
    idx %= len;
    output.splice(idx++, 0, n);
  }
  return String.fromCodePoint(...output);
}

export function domainToASCII(domain) {
  return String(domain)
    .trim()
    .split('.')
    .map((label) => (/^[\x00-\x7F]*$/.test(label) ? label : `xn--${punycodeEncodeLabel(label.toLowerCase())}`))
    .join('.');
}

export function domainToUnicode(domain) {
  return String(domain)
    .trim()
    .split('.')
    .map((label) => (label.toLowerCase().startsWith('xn--') ? punycodeDecodeLabel(label.slice(4)) : label))
    .join('.');
}

/* ==========================================================================
   10. QUOTED-PRINTABLE & MIME HEADER (RFC 2045 / 2047)
   ========================================================================== */

export function encodeQuotedPrintable(str, { mimeHeader = false } = {}) {
  const bytes = utf8ToBytes(str);
  let out = '';
  for (const b of bytes) {
    if (mimeHeader) {
      if (b === 32) out += '_';
      else if (b >= 33 && b <= 126 && b !== 61 && b !== 63 && b !== 95) out += String.fromCharCode(b);
      else out += '=' + b.toString(16).toUpperCase().padStart(2, '0');
    } else {
      if ((b >= 33 && b <= 126 && b !== 61) || b === 9 || b === 32 || b === 10 || b === 13) {
        out += String.fromCharCode(b);
      } else {
        out += '=' + b.toString(16).toUpperCase().padStart(2, '0');
      }
    }
  }
  return mimeHeader ? `=?UTF-8?Q?${out}?=` : out;
}

export function decodeQuotedPrintable(str) {
  let s = String(str).trim();
  const mimeMatch = s.match(/^=\?([^?]+)\?([QBqb])\?([^?]*)\?=$/);
  if (mimeMatch) {
    const enc = mimeMatch[2].toUpperCase();
    if (enc === 'B') return bytesToUtf8(decodeBase64(mimeMatch[3]));
    s = mimeMatch[3].replace(/_/g, ' ');
  }
  s = s.replace(/=\r?\n/g, '');
  const bytes = [];
  for (let i = 0; i < s.length; i++) {
    if (s[i] === '=' && /^[0-9A-Fa-f]{2}$/.test(s.slice(i + 1, i + 3))) {
      bytes.push(parseInt(s.slice(i + 1, i + 3), 16));
      i += 2;
    } else {
      bytes.push(s.charCodeAt(i) & 0xff);
    }
  }
  return bytesToUtf8(new Uint8Array(bytes));
}

/* ==========================================================================
   11. STRING ESCAPER / UNESCAPER
   ========================================================================== */

function escapeGoString(str) {
  let out = '"';
  for (const ch of String(str)) {
    const cp = ch.codePointAt(0);
    if (ch === '\\') out += '\\\\';
    else if (ch === '"') out += '\\"';
    else if (cp === 0x07) out += '\\a';
    else if (cp === 0x08) out += '\\b';
    else if (cp === 0x0c) out += '\\f';
    else if (cp === 0x0a) out += '\\n';
    else if (cp === 0x0d) out += '\\r';
    else if (cp === 0x09) out += '\\t';
    else if (cp === 0x0b) out += '\\v';
    else if (cp < 0x20 || cp === 0x7f) out += `\\x${cp.toString(16).padStart(2, '0')}`;
    else out += ch;
  }
  return out + '"';
}

function unescapeGoString(raw) {
  const s = String(raw);
  if (s.length >= 2 && s.startsWith('`') && s.endsWith('`')) {
    return s.slice(1, -1).replace(/\r/g, '');
  }
  const inner = s.length >= 2 && s.startsWith('"') && s.endsWith('"') ? s.slice(1, -1) : s;
  let out = '';
  for (let i = 0; i < inner.length; i++) {
    if (inner[i] !== '\\' || i + 1 >= inner.length) {
      out += inner[i];
      continue;
    }
    const nxt = inner[++i];
    if (nxt === 'a') out += '\x07';
    else if (nxt === 'b') out += '\b';
    else if (nxt === 'f') out += '\f';
    else if (nxt === 'n') out += '\n';
    else if (nxt === 'r') out += '\r';
    else if (nxt === 't') out += '\t';
    else if (nxt === 'v') out += '\v';
    else if (nxt === '\\' || nxt === '"' || nxt === "'") out += nxt;
    else if (nxt === 'x' && /^[0-9a-fA-F]{2}/.test(inner.slice(i + 1, i + 3))) {
      out += String.fromCharCode(parseInt(inner.slice(i + 1, i + 3), 16));
      i += 2;
    } else if (nxt === 'u' && /^[0-9a-fA-F]{4}/.test(inner.slice(i + 1, i + 5))) {
      out += String.fromCodePoint(parseInt(inner.slice(i + 1, i + 5), 16));
      i += 4;
    } else if (nxt === 'U' && /^[0-9a-fA-F]{8}/.test(inner.slice(i + 1, i + 9))) {
      out += String.fromCodePoint(parseInt(inner.slice(i + 1, i + 9), 16));
      i += 8;
    } else if (/^[0-7]{3}/.test(inner.slice(i, i + 3))) {
      out += String.fromCharCode(parseInt(inner.slice(i, i + 3), 8));
      i += 2;
    } else {
      throw new Error(`Invalid Go escape sequence "\\${nxt}".`);
    }
  }
  return out;
}

function escapeJavaString(str) {
  let out = '"';
  for (let i = 0; i < str.length; i++) {
    const ch = str[i];
    const code = str.charCodeAt(i);
    if (ch === '\\') out += '\\\\';
    else if (ch === '"') out += '\\"';
    else if (code === 0x08) out += '\\b';
    else if (code === 0x0c) out += '\\f';
    else if (code === 0x0a) out += '\\n';
    else if (code === 0x0d) out += '\\r';
    else if (code === 0x09) out += '\\t';
    else if (code < 0x20 || code === 0x7f) out += `\\u${code.toString(16).padStart(4, '0')}`;
    else out += ch;
  }
  return out + '"';
}

function unescapeJavaString(raw) {
  let inner = String(raw);
  if (inner.length >= 6 && inner.startsWith('"""') && inner.endsWith('"""')) {
    inner = inner.slice(3, -3).replace(/^\r?\n/, '');
  } else if (inner.length >= 2 && inner.startsWith('"') && inner.endsWith('"')) {
    inner = inner.slice(1, -1);
  }
  // Java \uXXXX Unicode escapes (multiple 'u' allowed per JLS §3.3)
  inner = inner.replace(/\\u+([0-9a-fA-F]{4})/g, (_, hex) => String.fromCharCode(parseInt(hex, 16)));
  let out = '';
  for (let i = 0; i < inner.length; i++) {
    if (inner[i] !== '\\' || i + 1 >= inner.length) {
      out += inner[i];
      continue;
    }
    const nxt = inner[++i];
    if (nxt === 'b') out += '\b';
    else if (nxt === 't') out += '\t';
    else if (nxt === 'n') out += '\n';
    else if (nxt === 'f') out += '\f';
    else if (nxt === 'r') out += '\r';
    else if (nxt === 's') out += ' ';
    else if (nxt === '\\' || nxt === '"' || nxt === "'") out += nxt;
    else if (nxt === '\n') { /* Java text-block line continuation */ }
    else if (nxt === '\r' && inner[i + 1] === '\n') { i++; }
    else if (/[0-7]/.test(nxt)) {
      const octMatch = inner.slice(i).match(/^(?:[0-3][0-7]{1,2}|[0-7]{1,2})/);
      out += String.fromCharCode(parseInt(octMatch[0], 8));
      i += octMatch[0].length - 1;
    } else {
      throw new Error(`Invalid Java escape sequence "\\${nxt}".`);
    }
  }
  return out;
}

export function escapeString(str, lang = 'json') {
  switch (lang) {
    case 'json':
      return JSON.stringify(str).slice(1, -1);
    case 'js':
      return str
        .replace(/\\/g, '\\\\')
        .replace(/'/g, "\\'")
        .replace(/"/g, '\\"')
        .replace(/\n/g, '\\n')
        .replace(/\r/g, '\\r')
        .replace(/\t/g, '\\t');
    case 'go':
      return escapeGoString(str);
    case 'java':
      return escapeJavaString(str);
    case 'python':
      return str
        .replace(/\\/g, '\\\\')
        .replace(/'/g, "\\'")
        .replace(/\n/g, '\\n')
        .replace(/\r/g, '\\r')
        .replace(/\t/g, '\\t');
    case 'sql':
      return `'${str.replace(/'/g, "''")}'`;
    case 'shell':
      return `'${str.replace(/'/g, `'\\''`)}'`;
    case 'xml':
      return str.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&apos;');
    default:
      return str;
  }
}

export function unescapeString(str, lang = 'json') {
  switch (lang) {
    case 'json':
    case 'js':
    case 'python': {
      const cleaned = str.replace(/\\'/g, "'");
      return JSON.parse(`"${cleaned.replace(/(?<!\\)"/g, '\\"')}"`);
    }
    case 'go':
      return unescapeGoString(str);
    case 'java':
      return unescapeJavaString(str);
    case 'sql':
      return str.replace(/^'|'$/g, '').replace(/''/g, "'");
    case 'shell':
      return str.replace(/^'|'$/g, '').replace(/'\\''/g, "'");
    case 'xml':
      return decodeHtmlEntities(str);
    default:
      return str;
  }
}

/* ==========================================================================
   12. MORSE CODE
   ========================================================================== */

const MORSE_MAP = {
  A: '.-', B: '-...', C: '-.-.', D: '-..', E: '.', F: '..-.', G: '--.', H: '....',
  I: '..', J: '.---', K: '-.-', L: '.-..', M: '--', N: '-.', O: '---', P: '.--.',
  Q: '--.-', R: '.-.', S: '...', T: '-', U: '..-', V: '...-', W: '.--', X: '-..-',
  Y: '-.--', Z: '--..', 0: '-----', 1: '.----', 2: '..---', 3: '...--', 4: '....-',
  5: '.....', 6: '-....', 7: '--...', 8: '---..', 9: '----.', '.': '.-.-.-',
  ',': '--..--', '?': '..--..', "'": '.----.', '!': '-.-.--', '/': '-..-.',
  '(': '-.--.', ')': '-.--.-', '&': '.-...', ':': '---...', ';': '-.-.-.',
  '=': '-...-', '+': '.-.-.', '-': '-....-', _: '..--.-', '"': '.-..-.',
  '@': '.--.-.',
};
const MORSE_REV = Object.fromEntries(Object.entries(MORSE_MAP).map(([k, v]) => [v, k]));

export function textToMorse(str) {
  return String(str)
    .toUpperCase()
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .map((word) => [...word].map((ch) => MORSE_MAP[ch] || '?').join(' '))
    .join(' / ');
}

export function morseToText(str) {
  return String(str)
    .trim()
    .split(/\s*\/\s*|\s{3,}/)
    .map((word) =>
      word
        .trim()
        .split(/\s+/)
        .filter(Boolean)
        .map((code) => MORSE_REV[code] || '?')
        .join('')
    )
    .join(' ');
}

/* ==========================================================================
   13. NATO PHONETIC ALPHABET
   ========================================================================== */

const NATO_MAP = {
  A: 'Alpha', B: 'Bravo', C: 'Charlie', D: 'Delta', E: 'Echo', F: 'Foxtrot',
  G: 'Golf', H: 'Hotel', I: 'India', J: 'Juliet', K: 'Kilo', L: 'Lima',
  M: 'Mike', N: 'November', O: 'Oscar', P: 'Papa', Q: 'Quebec', R: 'Romeo',
  S: 'Sierra', T: 'Tango', U: 'Uniform', V: 'Victor', W: 'Whiskey', X: 'X-ray',
  Y: 'Yankee', Z: 'Zulu', 0: 'Zero', 1: 'One', 2: 'Two', 3: 'Three', 4: 'Four',
  5: 'Five', 6: 'Six', 7: 'Seven', 8: 'Eight', 9: 'Niner',
};
const NATO_REV = Object.fromEntries(Object.entries(NATO_MAP).map(([k, v]) => [v.toUpperCase(), k]));

export function textToNato(str) {
  return String(str)
    .toUpperCase()
    .split(/\s+/)
    .filter(Boolean)
    .map((word) => [...word].map((c) => NATO_MAP[c] || c).join(' '))
    .join(' · ');
}

export function natoToText(str) {
  return String(str)
    .split(/·|\n/)
    .map((segment) =>
      segment
        .trim()
        .split(/\s+/)
        .filter(Boolean)
        .map((tok) => NATO_REV[tok.toUpperCase()] ?? tok)
        .join('')
    )
    .join(' ');
}

/* ==========================================================================
   14. UNICODE BRAILLE (GRADE 1)
   ========================================================================== */

const BRAILLE_MAP = {
  a: '⠁', b: '⠃', c: '⠉', d: '⠙', e: '⠑', f: '⠋', g: '⠛', h: '⠓', i: '⠊', j: '⠚',
  k: '⠅', l: '⠇', m: '⠍', n: '⠝', o: '⠕', p: '⠏', q: '⠟', r: '⠗', s: '⠎', t: '⠞',
  u: '⠥', v: '⠧', w: '⠺', x: '⠭', y: '⠽', z: '⠵', ' ': '⠀',
  ',': '⠂', ';': '⠆', ':': '⠒', '.': '⠲', '!': '⠖', '(': '⠶', ')': '⠶', '?': '⠦', '-': '⠤',
};
const BRAILLE_NUM = { 1: '⠁', 2: '⠃', 3: '⠉', 4: '⠙', 5: '⠑', 6: '⠋', 7: '⠛', 8: '⠓', 9: '⠊', 0: '⠚' };
const BRAILLE_REV = Object.fromEntries(Object.entries(BRAILLE_MAP).map(([k, v]) => [v, k]));
const BRAILLE_NUM_REV = Object.fromEntries(Object.entries(BRAILLE_NUM).map(([k, v]) => [v, k]));

export function textToBraille(str) {
  let out = '';
  let inNum = false;
  for (const ch of String(str)) {
    if (/[0-9]/.test(ch)) {
      if (!inNum) { out += '⠼'; inNum = true; }
      out += BRAILLE_NUM[ch];
    } else {
      inNum = false;
      if (/[A-Z]/.test(ch)) out += '⠠' + BRAILLE_MAP[ch.toLowerCase()];
      else out += BRAILLE_MAP[ch] ?? ch;
    }
  }
  return out;
}

export function brailleToText(str) {
  let out = '';
  let cap = false;
  let num = false;
  for (const ch of String(str)) {
    if (ch === '⠠') { cap = true; continue; }
    if (ch === '⠼') { num = true; continue; }
    if (ch === '⠀' || ch === ' ') { num = false; cap = false; out += ' '; continue; }
    if (num && BRAILLE_NUM_REV[ch]) {
      out += BRAILLE_NUM_REV[ch];
    } else {
      num = false;
      const mapped = BRAILLE_REV[ch] ?? ch;
      out += cap ? mapped.toUpperCase() : mapped;
      cap = false;
    }
  }
  return out;
}

/* ==========================================================================
   15. CLASSICAL CIPHERS (ROT13, CAESAR, VIGENERE, ATBASH)
   ========================================================================== */

export function caesarCipher(str, shift = 13) {
  const s = ((shift % 26) + 26) % 26;
  return String(str).replace(/[A-Za-z]/g, (ch) => {
    const base = ch <= 'Z' ? 65 : 97;
    return String.fromCharCode(((ch.charCodeAt(0) - base + s) % 26) + base);
  });
}

export function atbashCipher(str) {
  return String(str).replace(/[A-Za-z]/g, (ch) => {
    const base = ch <= 'Z' ? 65 : 97;
    return String.fromCharCode(base + (25 - (ch.charCodeAt(0) - base)));
  });
}

export function vigenereCipher(str, key, decrypt = false) {
  const cleanKey = String(key || 'KEY').toUpperCase().replace(/[^A-Z]/g, '') || 'A';
  let kIdx = 0;
  return String(str).replace(/[A-Za-z]/g, (ch) => {
    const base = ch <= 'Z' ? 65 : 97;
    const shift = cleanKey.charCodeAt(kIdx++ % cleanKey.length) - 65;
    const delta = decrypt ? 26 - shift : shift;
    return String.fromCharCode(((ch.charCodeAt(0) - base + delta) % 26) + base);
  });
}
