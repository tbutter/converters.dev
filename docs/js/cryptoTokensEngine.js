/**
 * Pure Web Crypto + JS engine for all 8 Cryptography, Hashing & Tokens converters.
 * Runs 100% locally in the browser (and Node 22+ for unit testing).
 */

import { bytesToHex, bytesToUtf8, decodeBase64, encodeBase64, hexToBytes, sha256Sync, utf8ToBytes } from './encodingEngine.js';

const subtle = globalThis.crypto.subtle;

/* ==========================================================================
   1. WEB CRYPTO SHA DIGESTS
   ========================================================================== */

export async function digestSha(text, alg = 'SHA-256') {
  const buf = await subtle.digest(alg, utf8ToBytes(text));
  const bytes = new Uint8Array(buf);
  return { hex: bytesToHex(bytes, ''), base64: encodeBase64(bytes) };
}

/* ==========================================================================
   2. PURE JS MD5, CRC32, ADLER-32, FNV-1a
   ========================================================================== */

export function md5(input) {
  const bytes = input instanceof Uint8Array ? input : utf8ToBytes(input);
  const len = bytes.length;
  const padLen = ((56 - ((len + 1) % 64)) + 64) % 64;
  const buf = new Uint8Array(len + 1 + padLen + 8);
  buf.set(bytes);
  buf[len] = 0x80;
  const view = new DataView(buf.buffer);
  view.setUint32(buf.length - 8, (len * 8) >>> 0, true);
  view.setUint32(buf.length - 4, Math.floor((len * 8) / 0x100000000), true);

  const s = [
    7, 12, 17, 22, 7, 12, 17, 22, 7, 12, 17, 22, 7, 12, 17, 22,
    5, 9, 14, 20, 5, 9, 14, 20, 5, 9, 14, 20, 5, 9, 14, 20,
    4, 11, 16, 23, 4, 11, 16, 23, 4, 11, 16, 23, 4, 11, 16, 23,
    6, 10, 15, 21, 6, 10, 15, 21, 6, 10, 15, 21, 6, 10, 15, 21,
  ];
  const K = new Uint32Array(64);
  for (let i = 0; i < 64; i++) K[i] = Math.floor(Math.abs(Math.sin(i + 1)) * 0x100000000) >>> 0;

  let a0 = 0x67452301, b0 = 0xefcdab89, c0 = 0x98badcfe, d0 = 0x10325476;
  const M = new Uint32Array(16);

  for (let off = 0; off < buf.length; off += 64) {
    for (let i = 0; i < 16; i++) M[i] = view.getUint32(off + i * 4, true);
    let A = a0, B = b0, C = c0, D = d0;
    for (let i = 0; i < 64; i++) {
      let F, g;
      if (i < 16) { F = (B & C) | (~B & D); g = i; }
      else if (i < 32) { F = (D & B) | (~D & C); g = (5 * i + 1) % 16; }
      else if (i < 48) { F = B ^ C ^ D; g = (3 * i + 5) % 16; }
      else { F = C ^ (B | ~D); g = (7 * i) % 16; }
      F = (F + A + K[i] + M[g]) >>> 0;
      A = D; D = C; C = B;
      B = (B + ((F << s[i]) | (F >>> (32 - s[i])))) >>> 0;
    }
    a0 = (a0 + A) >>> 0; b0 = (b0 + B) >>> 0; c0 = (c0 + C) >>> 0; d0 = (d0 + D) >>> 0;
  }

  const out = new Uint8Array(16);
  const ov = new DataView(out.buffer);
  ov.setUint32(0, a0, true); ov.setUint32(4, b0, true); ov.setUint32(8, c0, true); ov.setUint32(12, d0, true);
  return bytesToHex(out, '');
}

const CRC32_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[i] = c >>> 0;
  }
  return t;
})();

export function crc32(str) {
  const bytes = utf8ToBytes(str);
  let c = 0xffffffff;
  for (const b of bytes) c = CRC32_TABLE[(c ^ b) & 0xff] ^ (c >>> 8);
  return ((c ^ 0xffffffff) >>> 0).toString(16).padStart(8, '0');
}

export function adler32(str) {
  const bytes = utf8ToBytes(str);
  let a = 1, b = 0;
  for (const byte of bytes) {
    a = (a + byte) % 65521;
    b = (b + a) % 65521;
  }
  return (((b << 16) | a) >>> 0).toString(16).padStart(8, '0');
}

export function fnv1a32(str) {
  let h = 0x811c9dc5;
  for (const b of utf8ToBytes(str)) {
    h ^= b;
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(16).padStart(8, '0');
}

/* ==========================================================================
   3. HMAC & 4. PBKDF2
   ========================================================================== */

export async function computeHmac(message, secret, hash = 'SHA-256') {
  const key = await subtle.importKey('raw', utf8ToBytes(secret), { name: 'HMAC', hash }, false, ['sign']);
  const sig = new Uint8Array(await subtle.sign('HMAC', key, utf8ToBytes(message)));
  return { hex: bytesToHex(sig, ''), base64: encodeBase64(sig), base64Url: encodeBase64(sig, { urlSafe: true, padding: false }) };
}

export async function derivePbkdf2(password, salt, { iterations = 100000, keyBits = 256, hash = 'SHA-256' } = {}) {
  const baseKey = await subtle.importKey('raw', utf8ToBytes(password), 'PBKDF2', false, ['deriveBits']);
  const bits = await subtle.deriveBits(
    { name: 'PBKDF2', salt: utf8ToBytes(salt), iterations, hash },
    baseKey,
    keyBits
  );
  const bytes = new Uint8Array(bits);
  return { hex: bytesToHex(bytes, ''), base64: encodeBase64(bytes) };
}

/* ==========================================================================
   5. JWT DECODER & HS256 SIGNER / VERIFIER
   ========================================================================== */

export function decodeJwt(token) {
  const parts = String(token).trim().split('.');
  if (parts.length !== 3) throw new Error('JWT must have 3 dot-separated segments (header.payload.signature).');
  const header = JSON.parse(bytesToUtf8(decodeBase64(parts[0])));
  const payload = JSON.parse(bytesToUtf8(decodeBase64(parts[1])));
  return { header, payload, signature: parts[2], signingInput: `${parts[0]}.${parts[1]}` };
}

export async function signJwtHs256(headerObj, payloadObj, secret) {
  const h = encodeBase64(utf8ToBytes(JSON.stringify(headerObj)), { urlSafe: true, padding: false });
  const p = encodeBase64(utf8ToBytes(JSON.stringify(payloadObj)), { urlSafe: true, padding: false });
  const algMap = { HS256: 'SHA-256', HS384: 'SHA-384', HS512: 'SHA-512' };
  const hash = algMap[headerObj.alg] || 'SHA-256';
  const mac = await computeHmac(`${h}.${p}`, secret, hash);
  return `${h}.${p}.${mac.base64Url}`;
}

export async function verifyJwtHs(token, secret) {
  const decoded = decodeJwt(token);
  const algMap = { HS256: 'SHA-256', HS384: 'SHA-384', HS512: 'SHA-512' };
  const hash = algMap[decoded.header.alg];
  if (!hash) return { verified: false, reason: `Verification supports HS256/HS384/HS512 (found ${decoded.header.alg}).` };
  const expected = await computeHmac(decoded.signingInput, secret, hash);
  return { verified: expected.base64Url === decoded.signature, reason: expected.base64Url === decoded.signature ? 'Signature valid' : 'Signature mismatch' };
}

/* ==========================================================================
   6. JWK ↔ PEM (SPKI / PKCS8 VIA WEB CRYPTO)
   ========================================================================== */

function wrapPem(bytes, label) {
  const b64 = encodeBase64(bytes);
  const lines = b64.match(/.{1,64}/g) || [];
  return `-----BEGIN ${label}-----\n${lines.join('\n')}\n-----END ${label}-----`;
}

export function unwrapPem(pem) {
  const m = String(pem).trim().match(/-----BEGIN ([^-]+)-----([\s\S]+?)-----END [^-]+-----/);
  if (!m) throw new Error('Expected PEM armor (-----BEGIN ...-----).');
  return { label: m[1].trim(), bytes: decodeBase64(m[2]) };
}

export async function generateSampleEcJwk() {
  const pair = await subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
  return await subtle.exportKey('jwk', pair.publicKey);
}

export async function jwkToPem(jwkObj) {
  const isPrivate = Boolean(jwkObj.d);
  let alg;
  if (jwkObj.kty === 'EC') alg = { name: 'ECDSA', namedCurve: jwkObj.crv || 'P-256' };
  else if (jwkObj.kty === 'RSA') alg = { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' };
  else throw new Error(`Unsupported JWK kty "${jwkObj.kty}" (supports EC and RSA).`);
  const key = await subtle.importKey('jwk', jwkObj, alg, true, []);
  const fmt = isPrivate ? 'pkcs8' : 'spki';
  const der = new Uint8Array(await subtle.exportKey(fmt, key));
  return wrapPem(der, isPrivate ? 'PRIVATE KEY' : 'PUBLIC KEY');
}

export async function pemToJwk(pemStr) {
  const { label, bytes } = unwrapPem(pemStr);
  const isPrivate = label.includes('PRIVATE');
  const fmt = isPrivate ? 'pkcs8' : 'spki';
  const algs = [
    { name: 'ECDSA', namedCurve: 'P-256' },
    { name: 'ECDSA', namedCurve: 'P-384' },
    { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' },
  ];
  for (const alg of algs) {
    try {
      const key = await subtle.importKey(fmt, bytes, alg, true, []);
      return await subtle.exportKey('jwk', key);
    } catch { /* try next algorithm */ }
  }
  throw new Error('Could not import PEM as ECDSA (P-256/P-384) or RSA SPKI/PKCS#8.');
}

/* ==========================================================================
   7. PEM ↔ DER HEX & ASN.1 TLV INSPECTOR
   ========================================================================== */

const ASN1_TAGS = {
  0x01: 'BOOLEAN', 0x02: 'INTEGER', 0x03: 'BIT STRING', 0x04: 'OCTET STRING', 0x05: 'NULL',
  0x06: 'OID', 0x0c: 'UTF8String', 0x13: 'PrintableString', 0x16: 'IA5String',
  0x17: 'UTCTime', 0x18: 'GeneralizedTime', 0x30: 'SEQUENCE', 0x31: 'SET',
};

function decodeOid(bytes) {
  if (!bytes.length) return '';
  const out = [Math.floor(bytes[0] / 40), bytes[0] % 40];
  let val = 0;
  for (let i = 1; i < bytes.length; i++) {
    val = (val << 7) | (bytes[i] & 0x7f);
    if ((bytes[i] & 0x80) === 0) { out.push(val); val = 0; }
  }
  return out.join('.');
}

export function inspectAsn1(bytes, maxNodes = 60) {
  const lines = [];
  let count = 0;
  function walk(off, end, depth) {
    while (off < end && count < maxNodes) {
      const tag = bytes[off++];
      if (off >= end) break;
      let len = bytes[off++];
      if (len & 0x80) {
        const nBytes = len & 0x7f;
        len = 0;
        for (let i = 0; i < nBytes && off < end; i++) len = (len << 8) | bytes[off++];
      }
      const valEnd = Math.min(end, off + len);
      const name = ASN1_TAGS[tag] || `TAG 0x${tag.toString(16).toUpperCase()}`;
      const pad = '  '.repeat(depth);
      count++;
      if ((tag & 0x20) !== 0) {
        lines.push(`${pad}${name} (${len} bytes)`);
        walk(off, valEnd, depth + 1);
      } else {
        const slice = bytes.subarray(off, valEnd);
        let preview;
        if (tag === 0x06) preview = decodeOid(slice);
        else if ([0x0c, 0x13, 0x16, 0x17, 0x18].includes(tag)) preview = JSON.stringify(bytesToUtf8(slice));
        else preview = bytesToHex(slice.subarray(0, 16), ' ') + (slice.length > 16 ? ' …' : '');
        lines.push(`${pad}${name} (${len}B): ${preview}`);
      }
      off = valEnd;
    }
  }
  walk(0, bytes.length, 0);
  return lines.join('\n');
}

export function pemToDerInfo(input) {
  const s = String(input).trim();
  let bytes, label = 'CERTIFICATE';
  if (s.includes('-----BEGIN')) {
    const u = unwrapPem(s);
    bytes = u.bytes;
    label = u.label;
  } else {
    bytes = hexToBytes(s);
  }
  return {
    label,
    byteLength: bytes.length,
    derHex: bytesToHex(bytes, ' '),
    derBase64: encodeBase64(bytes),
    pem: wrapPem(bytes, label),
    asn1: inspectAsn1(bytes),
  };
}

/* ==========================================================================
   8. OPENSSH PUBLIC KEY INSPECTOR & FINGERPRINT
   ========================================================================== */

export function inspectOpenSshKey(line) {
  const parts = String(line).trim().split(/\s+/);
  if (parts.length < 2) throw new Error('Expected OpenSSH public key: "<type> <base64> [comment]".');
  const [keyType, b64, ...commentParts] = parts;
  const blob = decodeBase64(b64);
  const view = new DataView(blob.buffer, blob.byteOffset, blob.byteLength);
  let pos = 0;
  const readChunk = () => {
    const len = view.getUint32(pos, false);
    pos += 4;
    const chunk = blob.subarray(pos, pos + len);
    pos += len;
    return chunk;
  };
  const wireType = bytesToUtf8(readChunk());
  let keyBits = '—';
  if (wireType === 'ssh-ed25519') {
    const pub = readChunk();
    keyBits = `${pub.length * 8} bits (Ed25519)`;
  } else if (wireType === 'ssh-rsa') {
    readChunk(); // exponent e
    const mod = readChunk();
    const effective = mod[0] === 0 ? mod.length - 1 : mod.length;
    keyBits = `${effective * 8} bits (RSA)`;
  } else if (wireType.startsWith('ecdsa-sha2-')) {
    const curve = bytesToUtf8(readChunk());
    keyBits = curve;
  }

  const sha256Fp = `SHA256:${encodeBase64(sha256Sync(blob), { padding: false })}`;
  const md5Fp = md5(blob).match(/.{2}/g).join(':');

  return {
    keyType,
    wireType,
    keyBits,
    comment: commentParts.join(' ') || '(none)',
    blobLength: `${blob.length} bytes`,
    sha256Fingerprint: sha256Fp,
    md5Fingerprint: `MD5:${md5Fp}`,
  };
}
