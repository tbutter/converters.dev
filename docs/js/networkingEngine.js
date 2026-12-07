/**
 * Pure, zero-dependency engine for all 12 Networking, Identifiers & System converters.
 * Includes IPv4/IPv6/CIDR, MAC/EUI-64, chmod, endianness, UUID, E.164, pure-JS QR SVG,
 * vCard, iCalendar, and HTTP status codes.
 */

import { decodeBase64, encodeBase64 } from './encodingEngine.js';

/* ==========================================================================
   1. IPv4 & 3. CIDR SUBNET
   ========================================================================== */

export function parseIpv4(raw) {
  const s = String(raw).trim();
  if (/^\d+$/.test(s)) {
    const n = Number(s);
    if (n < 0 || n > 0xffffffff) throw new Error('32-bit IPv4 integer must be 0..4294967295.');
    return n >>> 0;
  }
  if (/^0x[0-9a-fA-F]{1,8}$/.test(s)) {
    return parseInt(s, 16) >>> 0;
  }
  const parts = s.split('.');
  if (parts.length !== 4 || parts.some((p) => !/^\d+$/.test(p) || Number(p) > 255)) {
    throw new Error('Invalid IPv4 address (expected dotted quad like 192.168.1.1, hex, or 32-bit integer).');
  }
  return (((Number(parts[0]) << 24) | (Number(parts[1]) << 16) | (Number(parts[2]) << 8) | Number(parts[3])) >>> 0);
}

export function intToIpv4(n) {
  const u = n >>> 0;
  return `${(u >>> 24) & 255}.${(u >>> 16) & 255}.${(u >>> 8) & 255}.${u & 255}`;
}

export function inspectIpv4(raw) {
  const u = parseIpv4(raw);
  const octets = [(u >>> 24) & 255, (u >>> 16) & 255, (u >>> 8) & 255, u & 255];
  const dotted = octets.join('.');
  const hex = `0x${u.toString(16).toUpperCase().padStart(8, '0')}`;
  const binDotted = octets.map((o) => o.toString(2).padStart(8, '0')).join('.');
  const ipClass = octets[0] < 128 ? 'Class A' : octets[0] < 192 ? 'Class B' : octets[0] < 224 ? 'Class C' : octets[0] < 240 ? 'Class D (Multicast)' : 'Class E (Reserved)';
  const isPrivate =
    octets[0] === 10 ||
    (octets[0] === 172 && octets[1] >= 16 && octets[1] <= 31) ||
    (octets[0] === 192 && octets[1] === 168);
  const scope =
    octets[0] === 127 ? 'Loopback (RFC 1122)' :
    isPrivate ? 'Private (RFC 1918)' :
    octets[0] === 169 && octets[1] === 254 ? 'Link-Local (APIPA)' :
    octets[0] === 100 && octets[1] >= 64 && octets[1] <= 127 ? 'CGNAT (RFC 6598)' :
    'Public / Routable';
  const mappedV6 = `::ffff:${((octets[0] << 8) | octets[1]).toString(16)}:${((octets[2] << 8) | octets[3]).toString(16)}`;
  return {
    dotted,
    integer: String(u),
    hex,
    binDotted,
    binCompact: u.toString(2).padStart(32, '0'),
    reverseDns: `${octets.slice().reverse().join('.')}.in-addr.arpa`,
    mappedV6,
    ipClass,
    scope,
  };
}

export function calculateCidr(input) {
  const s = String(input).trim();
  let ipStr, prefix;
  if (s.includes('/')) {
    const [a, b] = s.split('/');
    ipStr = a.trim();
    if (b.includes('.')) {
      const maskInt = parseIpv4(b);
      const bin = maskInt.toString(2).padStart(32, '0');
      if (!/^1*0*$/.test(bin)) throw new Error('Invalid contiguous subnet mask.');
      prefix = bin.indexOf('0') === -1 ? 32 : bin.indexOf('0');
    } else {
      prefix = Number(b);
    }
  } else {
    throw new Error('Expected CIDR like 192.168.1.0/24 or 10.0.0.1/255.255.0.0.');
  }
  if (!Number.isInteger(prefix) || prefix < 0 || prefix > 32) throw new Error('Prefix length must be 0..32.');
  const ip = parseIpv4(ipStr);
  const mask = prefix === 0 ? 0 : (0xffffffff << (32 - prefix)) >>> 0;
  const wildcard = (~mask) >>> 0;
  const network = (ip & mask) >>> 0;
  const broadcast = (network | wildcard) >>> 0;
  const totalAddresses = 2 ** (32 - prefix);
  const usableHosts = prefix === 32 ? 1 : prefix === 31 ? 2 : Math.max(0, totalAddresses - 2);
  const firstHost = prefix >= 31 ? network : (network + 1) >>> 0;
  const lastHost = prefix >= 31 ? broadcast : (broadcast - 1) >>> 0;

  return {
    cidr: `${intToIpv4(network)}/${prefix}`,
    network: intToIpv4(network),
    broadcast: intToIpv4(broadcast),
    subnetMask: intToIpv4(mask),
    wildcardMask: intToIpv4(wildcard),
    firstHost: intToIpv4(firstHost),
    lastHost: intToIpv4(lastHost),
    totalAddresses,
    usableHosts,
    maskBinary: [24, 16, 8, 0].map((sh) => ((mask >>> sh) & 255).toString(2).padStart(8, '0')).join('.'),
  };
}

/* ==========================================================================
   2. IPv6 COMPRESS ↔ EXPAND
   ========================================================================== */

export function parseIpv6Groups(raw) {
  let s = String(raw).trim().toLowerCase().replace(/%.+$/, '');
  if (!s) throw new Error('Enter an IPv6 address.');
  // Handle embedded IPv4 suffix (e.g., ::ffff:192.0.2.128)
  const v4Match = s.match(/:(\d+\.\d+\.\d+\.\d+)$/);
  if (v4Match) {
    const v4 = parseIpv4(v4Match[1]);
    const hi = ((v4 >>> 16) & 0xffff).toString(16);
    const lo = (v4 & 0xffff).toString(16);
    s = s.slice(0, s.length - v4Match[1].length) + `${hi}:${lo}`;
  }
  const halves = s.split('::');
  if (halves.length > 2) throw new Error('IPv6 address can contain at most one "::".');
  const left = halves[0] ? halves[0].split(':') : [];
  const right = halves.length === 2 && halves[1] ? halves[1].split(':') : [];
  const missing = 8 - (left.length + right.length);
  if (halves.length === 1 && missing !== 0) throw new Error('Expanded IPv6 must have 8 groups.');
  if (halves.length === 2 && missing < 0) throw new Error('Too many IPv6 groups.');
  const groups = [...left, ...Array(Math.max(0, missing)).fill('0'), ...right];
  return groups.map((g) => {
    if (!/^[0-9a-f]{1,4}$/.test(g)) throw new Error(`Invalid IPv6 group "${g}".`);
    return parseInt(g, 16);
  });
}

export function inspectIpv6(raw) {
  const groups = parseIpv6Groups(raw);
  const expanded = groups.map((g) => g.toString(16).padStart(4, '0')).join(':');
  // RFC 5952 longest run of zeros (length >= 2)
  let bestStart = -1, bestLen = 0, curStart = -1, curLen = 0;
  for (let i = 0; i < 8; i++) {
    if (groups[i] === 0) {
      if (curStart === -1) curStart = i;
      curLen++;
      if (curLen > bestLen) { bestStart = curStart; bestLen = curLen; }
    } else {
      curStart = -1; curLen = 0;
    }
  }
  const hexGroups = groups.map((g) => g.toString(16));
  let compressed;
  if (bestLen >= 2) {
    const pre = hexGroups.slice(0, bestStart).join(':');
    const post = hexGroups.slice(bestStart + bestLen).join(':');
    compressed = `${pre}::${post}`;
  } else {
    compressed = hexGroups.join(':');
  }
  let bi = 0n;
  for (const g of groups) bi = (bi << 16n) | BigInt(g);
  const nibbles = expanded.replace(/:/g, '').split('').reverse().join('.');
  const isV4Mapped = groups.slice(0, 5).every((g) => g === 0) && groups[5] === 0xffff;
  const embeddedV4 = isV4Mapped ? intToIpv4(((groups[6] << 16) | groups[7]) >>> 0) : null;

  return {
    compressed,
    expanded,
    integer: bi.toString(),
    hex: `0x${expanded.replace(/:/g, '')}`,
    reverseDns: `${nibbles}.ip6.arpa`,
    embeddedV4,
  };
}

/* ==========================================================================
   4. MAC ADDRESS & EUI-64
   ========================================================================== */

export function inspectMac(raw) {
  const hex = String(raw).trim().replace(/[^0-9a-fA-F]/g, '').toUpperCase();
  if (hex.length !== 12) throw new Error('MAC address must contain exactly 12 hex digits.');
  const pairs = hex.match(/.{2}/g);
  const firstByte = parseInt(pairs[0], 16);
  const isMulticast = Boolean(firstByte & 1);
  const isLocal = Boolean(firstByte & 2);
  const euiFirst = (firstByte ^ 2).toString(16).padStart(2, '0');
  const euiBytes = [euiFirst, pairs[1], pairs[2], 'FF', 'FE', pairs[3], pairs[4], pairs[5]].map((b) => b.toLowerCase());
  const linkLocal = `fe80::${euiBytes[0]}${euiBytes[1]}:${euiBytes[2]}${euiBytes[3]}:${euiBytes[4]}${euiBytes[5]}:${euiBytes[6]}${euiBytes[7]}`;

  return {
    colonUpper: pairs.join(':'),
    colonLower: pairs.join(':').toLowerCase(),
    hyphen: pairs.join('-'),
    cisco: `${hex.slice(0, 4)}.${hex.slice(4, 8)}.${hex.slice(8, 12)}`.toLowerCase(),
    bare: hex,
    oui: pairs.slice(0, 3).join(':'),
    nic: pairs.slice(3).join(':'),
    type: `${isMulticast ? 'Multicast' : 'Unicast'} · ${isLocal ? 'Locally Administered' : 'Universally Administered (OUI)'}`,
    eui64LinkLocal: inspectIpv6(linkLocal).compressed,
  };
}

/* ==========================================================================
   5. UNIX CHMOD PERMISSIONS
   ========================================================================== */

export function octalToChmod(octStr) {
  const s = String(octStr).trim().replace(/^0o/i, '');
  if (!/^[0-7]{3,4}$/.test(s)) throw new Error('Octal permissions must be 3 or 4 digits (0–7), e.g. 755 or 4755.');
  const padded = s.padStart(4, '0');
  const [sp, u, g, o] = padded.split('').map(Number);
  const tri = (val, specialBit, sChar) => {
    const r = val & 4 ? 'r' : '-';
    const w = val & 2 ? 'w' : '-';
    let x = val & 1 ? 'x' : '-';
    if (specialBit) x = val & 1 ? sChar : sChar.toUpperCase();
    return r + w + x;
  };
  const symbolic = tri(u, sp & 4, 's') + tri(g, sp & 2, 's') + tri(o, sp & 1, 't');
  return {
    octal3: padded.slice(1),
    octal4: padded,
    symbolic,
    lsStyle: `-${symbolic}`,
    command: `chmod ${sp ? padded : padded.slice(1)} <file>`,
    bits: {
      suid: Boolean(sp & 4), sgid: Boolean(sp & 2), sticky: Boolean(sp & 1),
      ur: Boolean(u & 4), uw: Boolean(u & 2), ux: Boolean(u & 1),
      gr: Boolean(g & 4), gw: Boolean(g & 2), gx: Boolean(g & 1),
      or: Boolean(o & 4), ow: Boolean(o & 2), ox: Boolean(o & 1),
    },
  };
}

export function symbolicToOctal(sym) {
  const s = String(sym).trim().replace(/^[-dlcbps]/, '');
  if (s.length !== 9) throw new Error('Symbolic string must be 9 chars like rwxr-xr-x.');
  let sp = 0;
  const parseTri = (str, spBit, sChar) => {
    let v = 0;
    if (str[0] === 'r') v |= 4;
    if (str[1] === 'w') v |= 2;
    if (str[2] === 'x') v |= 1;
    else if (str[2] === sChar) { v |= 1; sp |= spBit; }
    else if (str[2] === sChar.toUpperCase()) { sp |= spBit; }
    return v;
  };
  const u = parseTri(s.slice(0, 3), 4, 's');
  const g = parseTri(s.slice(3, 6), 2, 's');
  const o = parseTri(s.slice(6, 9), 1, 't');
  return `${sp}${u}${g}${o}`;
}

/* ==========================================================================
   6. ENDIANNESS / BYTE ORDER
   ========================================================================== */

export function swapEndianness(hexInput, wordBytes = 4) {
  const clean = String(hexInput).trim().replace(/^0x/i, '').replace(/[^0-9a-fA-F]/g, '').toUpperCase();
  if (!clean || clean.length % 2 !== 0) throw new Error('Enter an even number of hexadecimal characters.');
  const bytes = clean.match(/.{2}/g);
  const w = wordBytes === 0 ? bytes.length : wordBytes;
  const swapped = [];
  for (let i = 0; i < bytes.length; i += w) {
    swapped.push(...bytes.slice(i, i + w).reverse());
  }
  const beHex = bytes.join('');
  const leHex = swapped.join('');
  const beBig = BigInt(`0x${beHex}`);
  const leBig = BigInt(`0x${leHex}`);
  return {
    originalSpaced: bytes.join(' '),
    swappedSpaced: swapped.join(' '),
    swappedHex: `0x${leHex}`,
    bigEndianUint: beBig.toString(),
    littleEndianUint: leBig.toString(),
  };
}

/* ==========================================================================
   7. UUID FORMAT CONVERTER
   ========================================================================== */

export function inspectUuid(raw) {
  let s = String(raw).trim().replace(/^urn:uuid:/i, '').replace(/^\{|\}$/g, '');
  let hex;
  if (/^[0-9a-fA-F-]{32,36}$/.test(s)) {
    hex = s.replace(/-/g, '').toLowerCase();
  } else if (/^\d+$/.test(s)) {
    hex = BigInt(s).toString(16).padStart(32, '0');
  } else {
    // Try base64
    const b = decodeBase64(s);
    if (b.length !== 16) throw new Error('Invalid UUID (expected 32 hex digits, URN, 128-bit integer, or 16-byte Base64).');
    hex = Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('');
  }
  if (!/^[0-9a-f]{32}$/.test(hex)) throw new Error('UUID must represent exactly 128 bits (32 hex chars).');
  const bytes = new Uint8Array(16);
  for (let i = 0; i < 16; i++) bytes[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  const hyphenated = `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
  const version = parseInt(hex[12], 16);
  const varNib = parseInt(hex[16], 16);
  const variant = (varNib & 8) === 0 ? 'NCS' : (varNib & 0xc) === 8 ? 'RFC 4122 / 9562' : (varNib & 0xe) === 0xc ? 'Microsoft GUID' : 'Future';

  return {
    hyphenated,
    uppercase: hyphenated.toUpperCase(),
    compact: hex,
    urn: `urn:uuid:${hyphenated}`,
    braced: `{${hyphenated.toUpperCase()}}`,
    base64: encodeBase64(bytes),
    base64Url: encodeBase64(bytes, { urlSafe: true, padding: false }),
    integer: BigInt(`0x${hex}`).toString(),
    version: `v${version}`,
    variant,
  };
}

export function generateUuidV4() {
  const b = new Uint8Array(16);
  globalThis.crypto.getRandomValues(b);
  b[6] = (b[6] & 0x0f) | 0x40;
  b[8] = (b[8] & 0x3f) | 0x80;
  const h = Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}

/* ==========================================================================
   8. PHONE NUMBER ↔ E.164 / RFC 3966
   ========================================================================== */

export function formatPhoneE164(raw, defaultCountryCode = '1') {
  const s = String(raw).trim();
  const hasPlus = s.startsWith('+');
  const digits = s.replace(/\D/g, '');
  if (digits.length < 4 || digits.length > 15) throw new Error('Phone number must contain 4–15 digits.');
  let cc = defaultCountryCode.replace(/\D/g, '') || '1';
  let full = digits;
  if (hasPlus) {
    full = digits;
  } else if (digits.startsWith('00')) {
    full = digits.slice(2);
  } else if (!digits.startsWith(cc)) {
    full = cc + digits.replace(/^0+/, '');
  }
  const e164 = `+${full}`;
  const national = full.startsWith(cc) ? full.slice(cc.length) : full;
  const prettyNat =
    cc === '1' && national.length === 10
      ? `(${national.slice(0, 3)}) ${national.slice(3, 6)}-${national.slice(6)}`
      : national.replace(/(\d{3})(?=\d)/g, '$1 ');
  return {
    e164,
    rfc3966: `tel:${e164}`,
    international: `+${cc} ${prettyNat}`,
    national: prettyNat,
    digitsOnly: full,
  };
}

/* ==========================================================================
   9. PURE-JS QR CODE GENERATOR (ISO/IEC 18004, Byte Mode, Versions 1–6, ECC-L)
   ========================================================================== */

const QR_VER_SPEC = [
  null,
  { size: 21, dataBytes: 19, ecBytes: 7, align: [] },
  { size: 25, dataBytes: 34, ecBytes: 10, align: [6, 18] },
  { size: 29, dataBytes: 55, ecBytes: 15, align: [6, 22] },
  { size: 33, dataBytes: 80, ecBytes: 20, align: [6, 26] },
  { size: 37, dataBytes: 108, ecBytes: 26, align: [6, 30] },
  { size: 41, dataBytes: 136, ecBytes: 18, blocks: 2, align: [6, 34] },
];

const GF_EXP = new Uint8Array(512);
const GF_LOG = new Uint8Array(256);
(() => {
  let x = 1;
  for (let i = 0; i < 255; i++) {
    GF_EXP[i] = x;
    GF_LOG[x] = i;
    x <<= 1;
    if (x & 0x100) x ^= 0x11d;
  }
  for (let i = 255; i < 512; i++) GF_EXP[i] = GF_EXP[i - 255];
})();

function gfMul(a, b) {
  return a === 0 || b === 0 ? 0 : GF_EXP[GF_LOG[a] + GF_LOG[b]];
}

function rsEncode(data, ecCount) {
  let poly = [1];
  for (let i = 0; i < ecCount; i++) {
    const next = new Array(poly.length + 1).fill(0);
    for (let j = 0; j < poly.length; j++) {
      next[j] ^= poly[j];
      next[j + 1] ^= gfMul(poly[j], GF_EXP[i]);
    }
    poly = next;
  }
  const rem = new Array(ecCount).fill(0);
  for (const byte of data) {
    const factor = byte ^ rem.shift();
    rem.push(0);
    for (let i = 0; i < ecCount; i++) rem[i] ^= gfMul(poly[i + 1], factor);
  }
  return rem;
}

export function generateQrSvg(text) {
  const payload = new TextEncoder().encode(String(text || 'https://converters.dev'));
  let ver = 1;
  while (ver <= 6 && payload.length + 2 > QR_VER_SPEC[ver].dataBytes) ver++;
  if (ver > 6) throw new Error('Text exceeds QR Version 6 capacity (134 bytes). Shorten input.');
  const spec = QR_VER_SPEC[ver];

  // Build bit stream: Mode 0100 (Byte), 8-bit length, payload, terminator, pad
  const bits = [];
  const pushBits = (val, len) => { for (let i = len - 1; i >= 0; i--) bits.push((val >>> i) & 1); };
  pushBits(0b0100, 4);
  pushBits(payload.length, 8);
  for (const b of payload) pushBits(b, 8);
  const maxBits = spec.dataBytes * 8;
  pushBits(0, Math.min(4, maxBits - bits.length));
  while (bits.length % 8 !== 0) bits.push(0);
  const dataCW = [];
  for (let i = 0; i < bits.length; i += 8) {
    let b = 0;
    for (let j = 0; j < 8; j++) b = (b << 1) | bits[i + j];
    dataCW.push(b);
  }
  const padBytes = [0xec, 0x11];
  let pi = 0;
  while (dataCW.length < spec.dataBytes) dataCW.push(padBytes[pi++ & 1]);

  // Split into blocks if needed (v6 has 2 blocks of 68 data + 18 EC)
  const blockCount = spec.blocks || 1;
  const blockLen = spec.dataBytes / blockCount;
  const dataBlocks = [], ecBlocks = [];
  for (let b = 0; b < blockCount; b++) {
    const slice = dataCW.slice(b * blockLen, (b + 1) * blockLen);
    dataBlocks.push(slice);
    ecBlocks.push(rsEncode(slice, spec.ecBytes));
  }
  const codewords = [];
  for (let i = 0; i < blockLen; i++) for (let b = 0; b < blockCount; b++) codewords.push(dataBlocks[b][i]);
  for (let i = 0; i < spec.ecBytes; i++) for (let b = 0; b < blockCount; b++) codewords.push(ecBlocks[b][i]);

  const N = spec.size;
  const grid = Array.from({ length: N }, () => new Int8Array(N).fill(-1)); // -1 empty, 0 white, 1 black
  const isFunc = Array.from({ length: N }, () => new Uint8Array(N));

  const setFunc = (r, c, v) => {
    if (r >= 0 && r < N && c >= 0 && c < N) { grid[r][c] = v; isFunc[r][c] = 1; }
  };

  // Finder patterns + separators
  const drawFinder = (r0, c0) => {
    for (let dr = -1; dr <= 7; dr++) {
      for (let dc = -1; dc <= 7; dc++) {
        const inOuter = dr >= 0 && dr <= 6 && dc >= 0 && dc <= 6;
        const onBorder = dr === 0 || dr === 6 || dc === 0 || dc === 6;
        const inCenter = dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4;
        setFunc(r0 + dr, c0 + dc, inOuter && (onBorder || inCenter) ? 1 : 0);
      }
    }
  };
  drawFinder(0, 0);
  drawFinder(0, N - 7);
  drawFinder(N - 7, 0);

  // Alignment patterns
  for (const r of spec.align) {
    for (const c of spec.align) {
      if (isFunc[r][c]) continue;
      for (let dr = -2; dr <= 2; dr++) {
        for (let dc = -2; dc <= 2; dc++) {
          const onEdge = Math.abs(dr) === 2 || Math.abs(dc) === 2;
          setFunc(r + dr, c + dc, onEdge || (dr === 0 && dc === 0) ? 1 : 0);
        }
      }
    }
  }

  // Timing patterns
  for (let i = 8; i < N - 8; i++) {
    if (!isFunc[6][i]) setFunc(6, i, i % 2 === 0 ? 1 : 0);
    if (!isFunc[i][6]) setFunc(i, 6, i % 2 === 0 ? 1 : 0);
  }

  // Reserve format info + dark module
  for (let i = 0; i < 9; i++) {
    if (!isFunc[8][i]) setFunc(8, i, 0);
    if (!isFunc[i][8]) setFunc(i, 8, 0);
  }
  for (let i = 0; i < 8; i++) {
    setFunc(8, N - 1 - i, 0);
    setFunc(N - 1 - i, 8, 0);
  }
  setFunc(N - 8, 8, 1);

  // Place data bits with mask 0: (r + c) % 2 === 0
  const allBits = [];
  for (const cw of codewords) for (let i = 7; i >= 0; i--) allBits.push((cw >>> i) & 1);
  let bitIdx = 0;
  let upward = true;
  for (let col = N - 1; col >= 1; col -= 2) {
    if (col === 6) col--;
    for (let step = 0; step < N; step++) {
      const r = upward ? N - 1 - step : step;
      for (let dc = 0; dc < 2; dc++) {
        const c = col - dc;
        if (!isFunc[r][c]) {
          const rawBit = bitIdx < allBits.length ? allBits[bitIdx++] : 0;
          grid[r][c] = rawBit ^ ((r + c) % 2 === 0 ? 1 : 0);
        }
      }
    }
    upward = !upward;
  }

  // Format bits for ECC Level L (01) + Mask 0 (000) -> 15-bit BCH + XOR 0x5412 = 0x77C4
  const fmt = 0x77c4;
  for (let i = 0; i < 15; i++) {
    const bit = (fmt >>> i) & 1;
    if (i < 6) grid[i][8] = bit;
    else if (i < 8) grid[i + 1][8] = bit;
    else grid[N - 15 + i][8] = bit;

    if (i < 8) grid[8][N - 1 - i] = bit;
    else if (i < 9) grid[8][15 - i] = bit;
    else grid[8][14 - i] = bit;
  }

  // Build crisp SVG with 4-module quiet zone
  const q = 4;
  const dim = N + q * 2;
  const rects = [];
  for (let r = 0; r < N; r++) {
    for (let c = 0; c < N; c++) {
      if (grid[r][c] === 1) rects.push(`<rect x="${c + q}" y="${r + q}" width="1" height="1"/>`);
    }
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${dim} ${dim}" width="220" height="220" shape-rendering="crispEdges"><rect width="${dim}" height="${dim}" fill="#ffffff"/><g fill="#111111">${rects.join('')}</g></svg>`;
}

/* ==========================================================================
   10. vCARD ↔ JSON  &  11. iCALENDAR ↔ JSON
   ========================================================================== */

export function parseVcard(text) {
  const unfolded = String(text).replace(/\r\n[ \t]/g, '').replace(/\r\n/g, '\n');
  const cards = [];
  let cur = null;
  for (const line of unfolded.split('\n')) {
    const t = line.trim();
    if (!t) continue;
    if (t.toUpperCase() === 'BEGIN:VCARD') { cur = {}; continue; }
    if (t.toUpperCase() === 'END:VCARD') { if (cur) cards.push(cur); cur = null; continue; }
    if (!cur) continue;
    const colon = t.indexOf(':');
    if (colon === -1) continue;
    const key = t.slice(0, colon).split(';')[0].toUpperCase();
    const val = t.slice(colon + 1);
    if (key in cur) {
      if (!Array.isArray(cur[key])) cur[key] = [cur[key]];
      cur[key].push(val);
    } else cur[key] = val;
  }
  return cards.length === 1 ? cards[0] : cards;
}

export function jsonToVcard(obj) {
  const list = Array.isArray(obj) ? obj : [obj];
  return list
    .map((c) => {
      const lines = ['BEGIN:VCARD', `VERSION:${c.VERSION || '3.0'}`];
      for (const [k, v] of Object.entries(c)) {
        if (k.toUpperCase() === 'VERSION') continue;
        const vals = Array.isArray(v) ? v : [v];
        vals.forEach((item) => lines.push(`${k.toUpperCase()}:${item}`));
      }
      lines.push('END:VCARD');
      return lines.join('\n');
    })
    .join('\n\n');
}

export function parseIcal(text) {
  const unfolded = String(text).replace(/\r\n[ \t]/g, '').replace(/\r\n/g, '\n');
  const root = { events: [] };
  let curEvent = null;
  for (const raw of unfolded.split('\n')) {
    const line = raw.trim();
    if (!line) continue;
    if (line === 'BEGIN:VEVENT') { curEvent = {}; continue; }
    if (line === 'END:VEVENT') { if (curEvent) root.events.push(curEvent); curEvent = null; continue; }
    const colon = line.indexOf(':');
    if (colon === -1) continue;
    const key = line.slice(0, colon).split(';')[0].toUpperCase();
    const val = line.slice(colon + 1);
    if (curEvent) curEvent[key] = val;
    else if (key !== 'BEGIN' && key !== 'END') root[key] = val;
  }
  return root;
}

export function jsonToIcal(obj) {
  const lines = ['BEGIN:VCALENDAR', `VERSION:${obj.VERSION || '2.0'}`, `PRODID:${obj.PRODID || '-//converters.dev//EN'}`];
  for (const ev of obj.events || []) {
    lines.push('BEGIN:VEVENT');
    for (const [k, v] of Object.entries(ev)) lines.push(`${k.toUpperCase()}:${v}`);
    lines.push('END:VEVENT');
  }
  lines.push('END:VCALENDAR');
  return lines.join('\n');
}

/* ==========================================================================
   12. HTTP STATUS CODES DIRECTORY
   ========================================================================== */

export const HTTP_STATUS_CODES = [
  [100, 'Continue', 'Informational', 'StatusContinue', 'Client should continue sending request body.'],
  [101, 'Switching Protocols', 'Informational', 'StatusSwitchingProtocols', 'Server is upgrading protocol (e.g., to WebSocket).'],
  [103, 'Early Hints', 'Informational', 'StatusEarlyHints', 'Preload links before final response headers.'],
  [200, 'OK', 'Success', 'StatusOK', 'Request succeeded.'],
  [201, 'Created', 'Success', 'StatusCreated', 'New resource created successfully.'],
  [202, 'Accepted', 'Success', 'StatusAccepted', 'Request accepted for asynchronous processing.'],
  [204, 'No Content', 'Success', 'StatusNoContent', 'Succeeded with no response body.'],
  [206, 'Partial Content', 'Success', 'StatusPartialContent', 'Range request partially fulfilled.'],
  [301, 'Moved Permanently', 'Redirection', 'StatusMovedPermanently', 'Resource permanently moved to Location URI.'],
  [302, 'Found', 'Redirection', 'StatusFound', 'Temporary redirect (method may change to GET).'],
  [304, 'Not Modified', 'Redirection', 'StatusNotModified', 'Cached representation is still valid.'],
  [307, 'Temporary Redirect', 'Redirection', 'StatusTemporaryRedirect', 'Temporary redirect preserving HTTP method.'],
  [308, 'Permanent Redirect', 'Redirection', 'StatusPermanentRedirect', 'Permanent redirect preserving HTTP method.'],
  [400, 'Bad Request', 'Client Error', 'StatusBadRequest', 'Malformed request syntax or invalid parameters.'],
  [401, 'Unauthorized', 'Client Error', 'StatusUnauthorized', 'Authentication required or failed.'],
  [403, 'Forbidden', 'Client Error', 'StatusForbidden', 'Authenticated but lacking permission.'],
  [404, 'Not Found', 'Client Error', 'StatusNotFound', 'Requested resource does not exist.'],
  [405, 'Method Not Allowed', 'Client Error', 'StatusMethodNotAllowed', 'HTTP method not supported for this endpoint.'],
  [408, 'Request Timeout', 'Client Error', 'StatusRequestTimeout', 'Server timed out waiting for client request.'],
  [409, 'Conflict', 'Client Error', 'StatusConflict', 'Request conflicts with current resource state.'],
  [410, 'Gone', 'Client Error', 'StatusGone', 'Resource permanently deleted.'],
  [413, 'Content Too Large', 'Client Error', 'StatusRequestEntityTooLarge', 'Payload exceeds server limit.'],
  [415, 'Unsupported Media Type', 'Client Error', 'StatusUnsupportedMediaType', 'Unsupported Content-Type header.'],
  [418, "I'm a Teapot", 'Client Error', 'StatusTeapot', 'RFC 2324 Hyper Text Coffee Pot Control Protocol.'],
  [422, 'Unprocessable Content', 'Client Error', 'StatusUnprocessableEntity', 'Well-formed syntax but failed semantic validation.'],
  [429, 'Too Many Requests', 'Client Error', 'StatusTooManyRequests', 'Rate limit exceeded.'],
  [500, 'Internal Server Error', 'Server Error', 'StatusInternalServerError', 'Unexpected server failure.'],
  [501, 'Not Implemented', 'Server Error', 'StatusNotImplemented', 'Server does not support required functionality.'],
  [502, 'Bad Gateway', 'Server Error', 'StatusBadGateway', 'Invalid response from upstream server.'],
  [503, 'Service Unavailable', 'Server Error', 'StatusServiceUnavailable', 'Server overloaded or in maintenance.'],
  [504, 'Gateway Timeout', 'Server Error', 'StatusGatewayTimeout', 'Upstream server did not respond in time.'],
];
