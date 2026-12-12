/**
 * Pure, zero-dependency X.509 v1/v2/v3 & Merkle Tree Certificate (MTC) PEM/DER Decoder.
 * Supports full certificate chains, Distinguished Names (including RELATIVE-OID Trust Anchor IDs),
 * validity status, RSA/EC/EdDSA/ML-DSA/SLH-DSA SPKI, SPKI SHA-256 pinning, fingerprints,
 * major X.509 v3 extensions, RFC 9925 unsigned certificates, CERTIFICATE PROPERTIES blocks,
 * and IETF PLANTS Merkle Tree Certificates (draft-ietf-plants-merkle-tree-certs).
 */

import { bytesToHex, bytesToUtf8, decodeBase64, encodeBase64, hexToBytes, sha256Sync } from './encodingEngine.js';
import { md5 } from './cryptoTokensEngine.js';

const DN_OIDS = {
  '2.5.4.3': 'CN',
  '2.5.4.4': 'SN',
  '2.5.4.5': 'serialNumber',
  '2.5.4.6': 'C',
  '2.5.4.7': 'L',
  '2.5.4.8': 'ST',
  '2.5.4.9': 'STREET',
  '2.5.4.10': 'O',
  '2.5.4.11': 'OU',
  '2.5.4.12': 'title',
  '2.5.4.15': 'businessCategory',
  '2.5.4.17': 'postalCode',
  '2.5.4.42': 'GN',
  '2.5.4.97': 'organizationIdentifier',
  '1.2.840.113549.1.9.1': 'emailAddress',
  '0.9.2342.19200300.100.1.1': 'UID',
  '0.9.2342.19200300.100.1.25': 'DC',
  '1.3.6.1.4.1.311.60.2.1.1': 'jurisdictionL',
  '1.3.6.1.4.1.311.60.2.1.2': 'jurisdictionST',
  '1.3.6.1.4.1.311.60.2.1.3': 'jurisdictionC',
  // RFC 9925 & IETF PLANTS MTC / TLS Trust Anchor IDs
  '1.3.6.1.5.5.7.25.1': 'unsigned',
  '1.3.6.1.5.5.7.25.3': 'trustAnchorID',
  '1.3.6.1.4.1.44363.47.3': 'trustAnchorID',
  '1.3.6.1.4.1.44363.47.1': 'trustAnchorID',
};

const TRUST_ANCHOR_ID_DN_OIDS = new Set([
  '1.3.6.1.5.5.7.25.3',     // IANA PKIX id-rdna-trustAnchorID (draft-07+)
  '1.3.6.1.4.1.44363.47.3', // Draft plants-06 id-rdna-trustAnchorID (RELATIVE-OID)
  '1.3.6.1.4.1.44363.47.1', // Draft prior to plants-06 id-rdna-trustAnchorID (UTF8String)
]);

const MTC_PROOF_OIDS = new Set([
  '1.3.6.1.5.5.7.6.67',     // IANA PKIX id-alg-mtcProof (draft-07+)
  '1.3.6.1.4.1.44363.47.5', // Draft plants-07+ experimental id-alg-mtcProof
  '1.3.6.1.4.1.44363.47.0', // Draft prior to plants-07 experimental id-alg-mtcProof
]);

const MTC_CA_EXT_OIDS = new Set([
  '1.3.6.1.5.5.7.1.38',     // IANA PKIX id-pe-mtcCertificationAuthority-SHA256
  '1.3.6.1.4.1.44363.47.4', // Draft plants-06 experimental id-pe-mtcCertificationAuthority-SHA256
  '1.3.6.1.4.1.44363.47.2', // Draft prior to plants-06 experimental id-pe-mtcCertificationAuthority
]);

const UNSIGNED_ALG_OID = '1.3.6.1.5.5.7.6.36'; // RFC 9925 id-alg-unsigned

const ALG_OIDS = {
  '1.2.840.113549.1.1.1': 'RSA (rsaEncryption)',
  '1.2.840.113549.1.1.4': 'MD5 with RSA',
  '1.2.840.113549.1.1.5': 'SHA-1 with RSA',
  '1.2.840.113549.1.1.10': 'RSASSA-PSS',
  '1.2.840.113549.1.1.11': 'SHA-256 with RSA',
  '1.2.840.113549.1.1.12': 'SHA-384 with RSA',
  '1.2.840.113549.1.1.13': 'SHA-512 with RSA',
  '1.2.840.10045.2.1': 'EC (id-ecPublicKey)',
  '1.2.840.10045.4.1': 'ECDSA with SHA-1',
  '1.2.840.10045.4.3.2': 'ECDSA with SHA-256',
  '1.2.840.10045.4.3.3': 'ECDSA with SHA-384',
  '1.2.840.10045.4.3.4': 'ECDSA with SHA-512',
  '1.3.101.110': 'X25519',
  '1.3.101.112': 'Ed25519',
  '1.3.101.113': 'Ed448',
  // Merkle Tree Certificates & RFC 9925 Unsigned Certificates
  '1.3.6.1.5.5.7.6.67': 'Merkle Tree Certificate Proof (id-alg-mtcProof)',
  '1.3.6.1.4.1.44363.47.5': 'Merkle Tree Certificate Proof (draft-07 id-alg-mtcProof)',
  '1.3.6.1.4.1.44363.47.0': 'Merkle Tree Certificate Proof (draft id-alg-mtcProof)',
  '1.3.6.1.5.5.7.6.36': 'Unsigned Certificate (id-alg-unsigned, RFC 9925)',
  // Post-Quantum Signatures (FIPS 204 ML-DSA / RFC 9881, FIPS 205 SLH-DSA)
  '2.16.840.1.101.3.4.3.17': 'ML-DSA-44',
  '2.16.840.1.101.3.4.3.18': 'ML-DSA-65',
  '2.16.840.1.101.3.4.3.19': 'ML-DSA-87',
  '2.16.840.1.101.3.4.3.20': 'SLH-DSA-SHA2-128s',
  '2.16.840.1.101.3.4.3.21': 'SLH-DSA-SHA2-128f',
  '2.16.840.1.101.3.4.3.22': 'SLH-DSA-SHA2-192s',
  '2.16.840.1.101.3.4.3.23': 'SLH-DSA-SHA2-192f',
  '2.16.840.1.101.3.4.3.24': 'SLH-DSA-SHA2-256s',
  '2.16.840.1.101.3.4.3.25': 'SLH-DSA-SHA2-256f',
  '2.16.840.1.101.3.4.3.26': 'SLH-DSA-SHAKE-128s',
  '2.16.840.1.101.3.4.3.27': 'SLH-DSA-SHAKE-128f',
  '2.16.840.1.101.3.4.3.28': 'SLH-DSA-SHAKE-192s',
  '2.16.840.1.101.3.4.3.29': 'SLH-DSA-SHAKE-192f',
  '2.16.840.1.101.3.4.3.30': 'SLH-DSA-SHAKE-256s',
  '2.16.840.1.101.3.4.3.31': 'SLH-DSA-SHAKE-256f',
  // Digest algorithms (e.g. inside draft-05 MTCCertificationAuthority)
  '2.16.840.1.101.3.4.2.1': 'SHA-256',
  '2.16.840.1.101.3.4.2.2': 'SHA-384',
  '2.16.840.1.101.3.4.2.3': 'SHA-512',
};

const CURVE_OIDS = {
  '1.2.840.10045.3.1.7': 'P-256 (prime256v1)',
  '1.3.132.0.10': 'secp256k1',
  '1.3.132.0.34': 'P-384 (secp384r1)',
  '1.3.132.0.35': 'P-521 (secp521r1)',
};

const EXT_OIDS = {
  '2.5.29.14': 'Subject Key Identifier',
  '2.5.29.15': 'Key Usage',
  '2.5.29.17': 'Subject Alternative Name',
  '2.5.29.18': 'Issuer Alternative Name',
  '2.5.29.19': 'Basic Constraints',
  '2.5.29.30': 'Name Constraints',
  '2.5.29.31': 'CRL Distribution Points',
  '2.5.29.32': 'Certificate Policies',
  '2.5.29.35': 'Authority Key Identifier',
  '2.5.29.37': 'Extended Key Usage',
  '1.3.6.1.5.5.7.1.1': 'Authority Information Access',
  '1.3.6.1.4.1.11129.2.4.2': 'Certificate Transparency SCTs',
  '1.3.6.1.5.5.7.1.24': 'TLS Feature (OCSP Must-Staple)',
  // IETF PLANTS Merkle Tree Certificates CA Extensions
  '1.3.6.1.5.5.7.1.38': 'MTC Certification Authority (SHA-256)',
  '1.3.6.1.4.1.44363.47.4': 'MTC Certification Authority (SHA-256, draft-06)',
  '1.3.6.1.4.1.44363.47.2': 'MTC Certification Authority (draft-00..05)',
};

const EKU_OIDS = {
  '1.3.6.1.5.5.7.3.1': 'TLS Web Server Authentication',
  '1.3.6.1.5.5.7.3.2': 'TLS Web Client Authentication',
  '1.3.6.1.5.5.7.3.3': 'Code Signing',
  '1.3.6.1.5.5.7.3.4': 'Email Protection (S/MIME)',
  '1.3.6.1.5.5.7.3.8': 'Time Stamping',
  '1.3.6.1.5.5.7.3.9': 'OCSP Signing',
  '1.3.6.1.4.1.311.20.2.2': 'Smart Card Logon',
  '1.3.6.1.5.5.7.3.5': 'IPsec End System',
};

const AIA_OIDS = {
  '1.3.6.1.5.5.7.48.1': 'OCSP',
  '1.3.6.1.5.5.7.48.2': 'CA Issuers',
};

const POLICY_OIDS = {
  '2.23.140.1.2.1': 'Domain Validated (DV)',
  '2.23.140.1.2.2': 'Organization Validated (OV)',
  '2.23.140.1.2.3': 'Individual Validated (IV)',
  '2.23.140.1.1': 'Extended Validation (EV)',
};

const KEY_USAGE_BITS = [
  'Digital Signature',
  'Non-Repudiation (Content Commitment)',
  'Key Encipherment',
  'Data Encipherment',
  'Key Agreement',
  'Certificate Sign',
  'CRL Sign',
  'Encipher Only',
  'Decipher Only',
];

const ML_DSA_LEVELS = {
  '2.16.840.1.101.3.4.3.17': { name: 'ML-DSA-44', level: 'NIST Level 2' },
  '2.16.840.1.101.3.4.3.18': { name: 'ML-DSA-65', level: 'NIST Level 3' },
  '2.16.840.1.101.3.4.3.19': { name: 'ML-DSA-87', level: 'NIST Level 5' },
};

/* ==========================================================================
   ASN.1 DER PARSER
   ========================================================================== */

export function parseDerNode(bytes, offset = 0, limit = bytes.length) {
  if (offset >= limit) throw new Error('Unexpected end of DER buffer.');
  const rawStart = offset;
  const firstTag = bytes[offset++];
  const tagClass = (firstTag >>> 6) & 0x03; // 0=universal, 1=app, 2=context, 3=private
  const constructed = Boolean(firstTag & 0x20);
  let tagNumber = firstTag & 0x1f;
  if (tagNumber === 0x1f) {
    tagNumber = 0;
    while (offset < limit) {
      const b = bytes[offset++];
      tagNumber = (tagNumber << 7) | (b & 0x7f);
      if ((b & 0x80) === 0) break;
    }
  }
  if (offset >= limit) throw new Error('Truncated DER length.');
  let len = bytes[offset++];
  if (len & 0x80) {
    const count = len & 0x7f;
    if (count === 0 || count > 4 || offset + count > limit) throw new Error('Invalid DER length encoding.');
    len = 0;
    for (let i = 0; i < count; i++) len = (len << 8) | bytes[offset++];
  }
  const valueStart = offset;
  const valueEnd = valueStart + len;
  if (valueEnd > limit) throw new Error('DER element exceeds buffer bounds.');

  const children = [];
  if (constructed) {
    let cur = valueStart;
    while (cur < valueEnd) {
      const child = parseDerNode(bytes, cur, valueEnd);
      children.push(child);
      cur = child.rawEnd;
    }
  }

  return {
    tag: firstTag,
    tagClass,
    tagNumber,
    constructed,
    rawStart,
    rawEnd: valueEnd,
    valueStart,
    valueEnd,
    bytes: bytes.subarray(valueStart, valueEnd),
    rawBytes: bytes.subarray(rawStart, valueEnd),
    children,
  };
}

function decodeOidBytes(bytes) {
  if (!bytes.length) return '';
  const parts = [Math.floor(bytes[0] / 40).toString(), (bytes[0] % 40).toString()];
  let acc = 0n;
  for (let i = 1; i < bytes.length; i++) {
    acc = (acc << 7n) | BigInt(bytes[i] & 0x7f);
    if ((bytes[i] & 0x80) === 0) {
      parts.push(acc.toString());
      acc = 0n;
    }
  }
  return parts.join('.');
}

/**
 * Decode an ASN.1 RELATIVE-OID (X.690 §8.20) / binary Trust Anchor ID (draft-ietf-tls-trust-anchor-ids §4)
 * into dotted-decimal notation (relative to 1.3.6.1.4.1).
 */
export function decodeRelativeOidBytes(bytes) {
  if (!bytes.length) return '';
  const parts = [];
  let acc = 0n;
  let started = false;
  for (let i = 0; i < bytes.length; i++) {
    const b = bytes[i];
    if (!started && b === 0x80) throw new Error('Non-minimal RELATIVE-OID base-128 encoding.');
    started = true;
    acc = (acc << 7n) | BigInt(b & 0x7f);
    if ((b & 0x80) === 0) {
      parts.push(acc.toString());
      acc = 0n;
      started = false;
    }
  }
  if (started) throw new Error('Truncated RELATIVE-OID encoding.');
  return parts.join('.');
}

function decodeDerString(node) {
  if (node.tag === 0x0d) {
    // RELATIVE-OID (used by id-rdna-trustAnchorID in draft-06+)
    return decodeRelativeOidBytes(node.bytes);
  }
  if (node.tag === 0x06) {
    // OBJECT IDENTIFIER
    return decodeOidBytes(node.bytes);
  }
  if (node.tag === 0x1e) {
    // BMPString (UTF-16BE)
    let out = '';
    for (let i = 0; i + 1 < node.bytes.length; i += 2) {
      out += String.fromCharCode((node.bytes[i] << 8) | node.bytes[i + 1]);
    }
    return out;
  }
  return bytesToUtf8(node.bytes);
}

function decodeDerTime(node) {
  const s = bytesToUtf8(node.bytes).trim();
  if (node.tag === 0x17) {
    // UTCTime: YYMMDDHHMM(SS)Z
    const m = s.match(/^(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})?Z$/);
    if (!m) return new Date(NaN);
    const yy = Number(m[1]);
    const year = yy >= 50 ? 1900 + yy : 2000 + yy;
    return new Date(Date.UTC(year, Number(m[2]) - 1, Number(m[3]), Number(m[4]), Number(m[5]), Number(m[6] || 0)));
  }
  // GeneralizedTime: YYYYMMDDHHMMSS(.fff)Z
  const m = s.match(/^(\d{4})(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})?(?:\.\d+)?Z$/);
  if (!m) return new Date(NaN);
  return new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]), Number(m[4]), Number(m[5]), Number(m[6] || 0)));
}

function decodeName(nameNode) {
  const attrs = [];
  for (const rdnSet of nameNode.children) {
    for (const atv of rdnSet.children) {
      if (atv.children.length < 2) continue;
      const oid = decodeOidBytes(atv.children[0].bytes);
      const label = DN_OIDS[oid] || oid;
      const value = decodeDerString(atv.children[1]);
      attrs.push({ oid, label, value, valueTag: atv.children[1].tag });
    }
  }
  const trustAnchorAttr = attrs.find((a) => TRUST_ANCHOR_ID_DN_OIDS.has(a.oid));
  return {
    attributes: attrs,
    formatted: attrs.map((a) => `${a.label}=${a.value}`).join(', '),
    cn: attrs.find((a) => a.label === 'CN')?.value || null,
    trustAnchorId: trustAnchorAttr ? trustAnchorAttr.value : null,
    trustAnchorOid: trustAnchorAttr ? trustAnchorAttr.oid : null,
  };
}

function colonHex(bytes) {
  return bytesToHex(bytes, ':').toUpperCase();
}

function decodeIpBytes(bytes) {
  if (bytes.length === 4) return Array.from(bytes).join('.');
  if (bytes.length === 16) {
    const g = [];
    for (let i = 0; i < 16; i += 2) g.push(((bytes[i] << 8) | bytes[i + 1]).toString(16));
    return g.join(':');
  }
  return colonHex(bytes);
}

function decodeGeneralNames(seqNode) {
  const out = [];
  for (const gn of seqNode.children) {
    if (gn.tagClass !== 2) continue;
    const t = gn.tagNumber;
    if (t === 1) out.push({ type: 'email', value: bytesToUtf8(gn.bytes) });
    else if (t === 2) out.push({ type: 'DNS', value: bytesToUtf8(gn.bytes) });
    else if (t === 6) out.push({ type: 'URI', value: bytesToUtf8(gn.bytes) });
    else if (t === 7) out.push({ type: 'IP', value: decodeIpBytes(gn.bytes) });
    else if (t === 4 && gn.children.length) out.push({ type: 'DirName', value: decodeName(gn.children[0]).formatted });
    else out.push({ type: `Other[${t}]`, value: colonHex(gn.bytes) });
  }
  return out;
}

function bigIntFromDerInteger(bytes) {
  const clean = bytes[0] === 0 && bytes.length > 1 ? bytes.subarray(1) : bytes;
  return BigInt(`0x${bytesToHex(clean, '') || '0'}`);
}

/* ==========================================================================
   MERKLE TREE CERTIFICATE (MTC) & TRUST ANCHOR ID HELPERS
   ========================================================================== */

function unpackMtcSerial(serialBigInt) {
  const MASK_48 = (1n << 48n) - 1n;
  const logNum = serialBigInt >> 48n;
  const idx = serialBigInt & MASK_48;
  if (logNum >= 1n && logNum <= 65535n) {
    return {
      logNumber: Number(logNum),
      entryIndex: Number(idx),
      entryIndexBigInt: idx,
      packedFormat: true,
    };
  }
  if (logNum === 0n) {
    return {
      logNumber: null,
      entryIndex: Number(idx),
      entryIndexBigInt: idx,
      packedFormat: false,
    };
  }
  return {
    logNumber: null,
    entryIndex: null,
    entryIndexBigInt: null,
    packedFormat: false,
  };
}

function formatMtcSerialBrief(serialBigInt) {
  const u = unpackMtcSerial(serialBigInt);
  if (u.packedFormat) {
    return `log #${u.logNumber}, entry #${u.entryIndex} (${serialBigInt.toString()})`;
  }
  return serialBigInt.toString();
}

function bitCeilBigInt(n) {
  if (n <= 1n) return 1n;
  return 1n << BigInt((n - 1n).toString(2).length);
}

/**
 * Check Section 4.1 subtree validity: 0 <= start <= end and start is a multiple of BIT_CEIL(end - start).
 */
export function isValidMtcSubtree(start, end) {
  const s = BigInt(start);
  const e = BigInt(end);
  if (s < 0n || s > e) return false;
  const size = e - s;
  if (size === 0n) return true;
  return s % bitCeilBigInt(size) === 0n;
}

function concatBytes(...arrays) {
  let total = 0;
  for (const a of arrays) total += a.length;
  const out = new Uint8Array(total);
  let pos = 0;
  for (const a of arrays) {
    out.set(a, pos);
    pos += a.length;
  }
  return out;
}

function readUint16(buf, off) {
  return (buf[off] << 8) | buf[off + 1];
}

function readUint24(buf, off) {
  return (buf[off] << 16) | (buf[off + 1] << 8) | buf[off + 2];
}

function readUint48BigInt(buf, off) {
  let v = 0n;
  for (let i = 0; i < 6; i++) v = (v << 8n) | BigInt(buf[off + i]);
  return v;
}

function readUint64BigInt(buf, off) {
  let v = 0n;
  for (let i = 0; i < 8; i++) v = (v << 8n) | BigInt(buf[off + i]);
  return v;
}

function inferCosignerAlgFromSigLen(len) {
  if (len === 2420) return 'ML-DSA-44 (2,420 bytes)';
  if (len === 3309) return 'ML-DSA-65 (3,309 bytes)';
  if (len === 4627) return 'ML-DSA-87 (4,627 bytes)';
  if (len === 64) return 'Ed25519 / ECDSA P-256 raw (64 bytes)';
  if (len === 96) return 'ECDSA P-384 raw (96 bytes)';
  if (len >= 70 && len <= 72) return `ECDSA P-256 DER (${len} bytes)`;
  if (len >= 102 && len <= 104) return `ECDSA P-384 DER (${len} bytes)`;
  if (len === 0) return 'Empty (0 bytes)';
  return `${len} bytes`;
}

function parseCosignaturesVector(buf, startOff, endOff) {
  const list = [];
  let off = startOff;
  while (off < endOff) {
    if (off + 1 > endOff) return null;
    const idLen = buf[off++];
    if (idLen < 1 || off + idLen + 2 > endOff) return null;
    const idBytes = buf.subarray(off, off + idLen);
    off += idLen;
    let cosignerId;
    try {
      cosignerId = decodeRelativeOidBytes(idBytes);
    } catch {
      return null;
    }
    const sigLen = readUint16(buf, off);
    off += 2;
    if (off + sigLen > endOff) return null;
    const sigBytes = buf.subarray(off, off + sigLen);
    off += sigLen;
    list.push({
      cosignerId,
      fullOid: `1.3.6.1.4.1.${cosignerId}`,
      signatureByteLength: sigLen,
      inferredAlgorithm: inferCosignerAlgFromSigLen(sigLen),
      signaturePreview: sigLen ? colonHex(sigBytes.subarray(0, 16)) + (sigLen > 16 ? ' …' : '') : '(empty)',
    });
  }
  if (off !== endOff) return null;
  return list;
}

function parseLogEntryExtensions(buf, startOff, endOff) {
  const exts = [];
  let off = startOff;
  while (off < endOff) {
    if (off + 4 > endOff) return null;
    const type = readUint16(buf, off);
    off += 2;
    const len = readUint16(buf, off);
    off += 2;
    if (off + len > endOff) return null;
    const data = buf.subarray(off, off + len);
    off += len;
    exts.push({
      type,
      byteLength: len,
      dataHex: len ? colonHex(data.subarray(0, 32)) + (len > 32 ? ' …' : '') : '(empty)',
    });
  }
  if (off !== endOff) return null;
  return exts;
}

function tryParseMtcProofVariant(buf, variant) {
  let off = 0;
  let logEntryExtensions = [];
  let rawExtensionsBytes = new Uint8Array(0);
  let startBig;
  let endBig;

  if (variant === 'draft-06+' || variant === 'draft-00..05') {
    if (buf.length < 2) return null;
    const extLen = readUint16(buf, off);
    off += 2;
    if (off + extLen > buf.length) return null;
    rawExtensionsBytes = buf.subarray(off, off + extLen);
    const parsedExts = parseLogEntryExtensions(buf, off, off + extLen);
    if (!parsedExts) return null;
    logEntryExtensions = parsedExts;
    off += extLen;

    if (off + 12 > buf.length) return null;
    startBig = readUint48BigInt(buf, off);
    off += 6;
    endBig = readUint48BigInt(buf, off);
    off += 6;
  } else {
    // legacy-u64: uint64 start; uint64 end; inclusion_proof<u16>; signatures<u16>
    if (buf.length < 16) return null;
    startBig = readUint64BigInt(buf, off);
    off += 8;
    endBig = readUint64BigInt(buf, off);
    off += 8;
  }

  if (startBig > endBig) return null;

  if (off + 2 > buf.length) return null;
  const proofLen = readUint16(buf, off);
  off += 2;
  if (off + proofLen > buf.length) return null;
  const proofBytes = buf.subarray(off, off + proofLen);
  off += proofLen;

  let sigsLen;
  if (variant === 'draft-06+') {
    if (off + 3 > buf.length) return null;
    sigsLen = readUint24(buf, off);
    off += 3;
  } else {
    if (off + 2 > buf.length) return null;
    sigsLen = readUint16(buf, off);
    off += 2;
  }

  if (off + sigsLen !== buf.length) return null;
  const cosignatures = parseCosignaturesVector(buf, off, off + sigsLen);
  if (!cosignatures) return null;

  const hashSize = 32; // SHA-256 (default MTC log hash)
  const inclusionProofHashes = [];
  if (proofLen % hashSize === 0) {
    for (let i = 0; i < proofLen; i += hashSize) {
      inclusionProofHashes.push(proofBytes.subarray(i, i + hashSize));
    }
  }

  return {
    wireVariant: variant,
    logEntryExtensions,
    rawExtensionsBytes,
    subtreeStart: Number(startBig),
    subtreeEnd: Number(endBig),
    subtreeStartBigInt: startBig,
    subtreeEndBigInt: endBig,
    subtreeSize: Number(endBig - startBig),
    isValidSubtree: isValidMtcSubtree(startBig, endBig),
    inclusionProofByteLength: proofLen,
    inclusionProofHashCount: inclusionProofHashes.length,
    inclusionProofHashesHex: inclusionProofHashes.map((h) => bytesToHex(h, '')),
    inclusionProofRawNodes: inclusionProofHashes,
    cosignatures,
    proofByteLength: buf.length,
  };
}

/**
 * Parse a binary MTCProof structure (Section 6.2 of draft-ietf-plants-merkle-tree-certs).
 */
export function parseMtcProof(buf) {
  const variants = ['draft-06+', 'draft-00..05', 'legacy-u64'];
  for (const v of variants) {
    const res = tryParseMtcProofVariant(buf, v);
    if (res) return res;
  }
  return null;
}

/**
 * Reconstruct the SHA-256 leaf hash MTH({d[index]}) per Section 5.2.1 of draft-ietf-plants-merkle-tree-certs-09.
 */
function computeMtcLeafHash(tbsNode, spkiNode, rawExtensionsBytes) {
  const parts = [];
  let cursor = 0;
  // Optional version [0] EXPLICIT
  if (tbsNode.children[0]?.tagClass === 2 && tbsNode.children[0]?.tagNumber === 0) {
    parts.push(tbsNode.children[0].rawBytes);
    cursor = 1;
  }
  // Skip serialNumber (cursor) and signature (cursor + 1)
  cursor += 2;
  // issuer, validity, subject
  const issuerNode = tbsNode.children[cursor++];
  const validityNode = tbsNode.children[cursor++];
  const subjectNode = tbsNode.children[cursor++];
  cursor++; // spkiNode is passed in directly

  const spkiAlgRaw = spkiNode.children[0].rawBytes;
  const spkiHash = sha256Sync(spkiNode.rawBytes);
  const spkiHashOctetString = new Uint8Array(2 + spkiHash.length);
  spkiHashOctetString[0] = 0x04;
  spkiHashOctetString[1] = spkiHash.length;
  spkiHashOctetString.set(spkiHash, 2);

  parts.push(issuerNode.rawBytes, validityNode.rawBytes, subjectNode.rawBytes, spkiAlgRaw, spkiHashOctetString);

  // Remaining optional fields: issuerUniqueID [1], subjectUniqueID [2], extensions [3]
  while (cursor < tbsNode.children.length) {
    parts.push(tbsNode.children[cursor++].rawBytes);
  }

  const tbsCertEntryData = concatBytes(...parts);
  const header = new Uint8Array(4 + rawExtensionsBytes.length);
  header[0] = (rawExtensionsBytes.length >>> 8) & 0xff;
  header[1] = rawExtensionsBytes.length & 0xff;
  header.set(rawExtensionsBytes, 2);
  // MTCLogEntryType: tbs_cert_entry(1) as uint16
  header[2 + rawExtensionsBytes.length] = 0x00;
  header[3 + rawExtensionsBytes.length] = 0x01;

  const logEntry = concatBytes(header, tbsCertEntryData);
  const leafHash = sha256Sync(concatBytes(new Uint8Array([0x00]), logEntry));
  return {
    logEntryByteLength: logEntry.length,
    spkiHashHex: bytesToHex(spkiHash, ''),
    leafHash,
    leafHashHex: bytesToHex(leafHash, ''),
  };
}

/**
 * Evaluate a Subtree Inclusion Proof per Section 4.3.2 of draft-ietf-plants-merkle-tree-certs-09.
 */
export function evaluateMtcInclusionProof(start, end, entryIndex, leafHashBytes, proofNodes) {
  const s = BigInt(start);
  const e = BigInt(end);
  const idx = BigInt(entryIndex);
  if (!isValidMtcSubtree(s, e)) {
    return { evaluated: false, reason: 'Invalid subtree interval [start, end).' };
  }
  if (idx < s || idx >= e) {
    return { evaluated: false, reason: `Entry index ${idx} is outside subtree [${s}, ${e}).` };
  }

  let fn = idx - s;
  let sn = e - s - 1n;
  let r = leafHashBytes;
  const nodePrefix = new Uint8Array([0x01]);

  for (const p of proofNodes) {
    if (sn === 0n) {
      return { evaluated: false, reason: 'Inclusion proof contains extra hash nodes.' };
    }
    if ((fn & 1n) === 1n || fn === sn) {
      r = sha256Sync(concatBytes(nodePrefix, p, r));
      while ((fn & 1n) === 0n && fn !== 0n) {
        fn >>= 1n;
        sn >>= 1n;
      }
    } else {
      r = sha256Sync(concatBytes(nodePrefix, r, p));
    }
    fn >>= 1n;
    sn >>= 1n;
  }

  if (sn !== 0n) {
    return { evaluated: false, reason: 'Inclusion proof has fewer hash nodes than required for subtree.' };
  }
  return {
    evaluated: true,
    subtreeHashHex: bytesToHex(r, ''),
    subtreeHashColonHex: colonHex(r),
  };
}

/**
 * Decode a TrustAnchorIDPattern (draft-ietf-tls-trust-anchor-ids-08 §5.3.1) into dotted text,
 * e.g., "32473.1.2.1.{42-}" or "32473.1.2.{0-}.{0-}".
 */
function decodeTrustAnchorIdPattern(bytes) {
  const parts = [];
  let i = 0;

  function readBase128() {
    if (i >= bytes.length) throw new Error('Truncated TrustAnchorIDPattern.');
    if (bytes[i] === 0x80) throw new Error('Invalid leading 0x80 in base-128 integer.');
    let acc = 0n;
    while (i < bytes.length) {
      const b = bytes[i++];
      acc = (acc << 7n) | BigInt(b & 0x7f);
      if ((b & 0x80) === 0) return acc;
    }
    throw new Error('Unterminated base-128 integer in TrustAnchorIDPattern.');
  }

  while (i < bytes.length) {
    const min = readBase128();
    if (i < bytes.length && bytes[i] === 0x80) {
      i++;
      parts.push(`{${min.toString()}-}`);
    } else {
      const max = readBase128();
      if (min === max) parts.push(min.toString());
      else parts.push(`{${min.toString()}-${max.toString()}}`);
    }
  }
  return parts.join('.');
}

/**
 * Decode a CertificatePropertyList from a PEM CERTIFICATE PROPERTIES block
 * (draft-ietf-tls-trust-anchor-ids-08 §7).
 */
export function decodeCertificateProperties(bytes) {
  if (bytes.length < 2) throw new Error('Truncated CERTIFICATE PROPERTIES block.');
  const totalLen = readUint16(bytes, 0);
  if (2 + totalLen !== bytes.length) {
    throw new Error('CERTIFICATE PROPERTIES length mismatch.');
  }

  let off = 2;
  const properties = [];
  let trustAnchorId = null;
  let trustAnchorGroups = [];

  while (off < bytes.length) {
    if (off + 4 > bytes.length) throw new Error('Truncated CertificateProperty entry.');
    const type = readUint16(bytes, off);
    off += 2;
    const len = readUint16(bytes, off);
    off += 2;
    if (off + len > bytes.length) throw new Error('CertificateProperty data exceeds bounds.');
    const data = bytes.subarray(off, off + len);
    off += len;

    if (type === 0) {
      // trust_anchor_id(0)
      const id = decodeRelativeOidBytes(data);
      trustAnchorId = id;
      properties.push({
        type,
        name: 'trust_anchor_id',
        value: id,
        fullOid: `1.3.6.1.4.1.${id}`,
      });
    } else if (type === 1) {
      // trust_anchor_groups(1): TrustAnchorIDPatternList<1..2^16-1>
      if (data.length < 2) throw new Error('Truncated trust_anchor_groups property.');
      const listLen = readUint16(data, 0);
      if (2 + listLen !== data.length) throw new Error('Invalid trust_anchor_groups list length.');
      let pOff = 2;
      const patterns = [];
      while (pOff < data.length) {
        const patLen = data[pOff++];
        if (pOff + patLen > data.length) throw new Error('Truncated TrustAnchorIDPattern.');
        const patBytes = data.subarray(pOff, pOff + patLen);
        pOff += patLen;
        patterns.push(decodeTrustAnchorIdPattern(patBytes));
      }
      trustAnchorGroups = patterns;
      properties.push({
        type,
        name: 'trust_anchor_groups',
        value: patterns.join(', '),
        patterns,
      });
    } else {
      properties.push({
        type,
        name: `unknown(${type})`,
        value: colonHex(data.subarray(0, 32)) + (data.length > 32 ? ' …' : ''),
      });
    }
  }

  return {
    byteLength: bytes.length,
    trustAnchorId,
    trustAnchorFullOid: trustAnchorId ? `1.3.6.1.4.1.${trustAnchorId}` : null,
    trustAnchorGroups,
    properties,
  };
}

function decodeMtcCaExtension(oid, octBytes) {
  const seq = parseDerNode(octBytes);
  const algSeqs = [];
  const ints = [];
  for (const ch of seq.children) {
    if (ch.tag === 0x30) algSeqs.push(ch);
    else if (ch.tag === 0x02) ints.push(bigIntFromDerInteger(ch.bytes));
  }

  let logHashAlg = oid === '1.3.6.1.4.1.44363.47.2' ? null : 'SHA-256 (implicit in extension OID)';
  let sigAlgOid = null;
  let sigAlgName = null;

  if (algSeqs.length >= 2) {
    const hOid = decodeOidBytes(algSeqs[0].children[0].bytes);
    logHashAlg = `${ALG_OIDS[hOid] || hOid} (${hOid})`;
    sigAlgOid = decodeOidBytes(algSeqs[1].children[0].bytes);
    sigAlgName = `${ALG_OIDS[sigAlgOid] || sigAlgOid} (${sigAlgOid})`;
  } else if (algSeqs.length === 1) {
    sigAlgOid = decodeOidBytes(algSeqs[0].children[0].bytes);
    sigAlgName = `${ALG_OIDS[sigAlgOid] || sigAlgOid} (${sigAlgOid})`;
  }

  const minSerial = ints.length >= 1 ? ints[0] : null;
  const maxSerial = ints.length >= 2 ? ints[1] : null;
  const parts = [];
  if (logHashAlg) parts.push(`Hash: ${logHashAlg}`);
  if (sigAlgName) parts.push(`Cosigner SigAlg: ${sigAlgName}`);
  if (minSerial !== null) parts.push(`Min Serial: ${formatMtcSerialBrief(minSerial)}`);
  if (maxSerial !== null) parts.push(`Max Serial: ${formatMtcSerialBrief(maxSerial)}`);

  const minU = minSerial !== null ? unpackMtcSerial(minSerial) : null;
  const maxU = maxSerial !== null ? unpackMtcSerial(maxSerial) : null;
  return {
    summary: parts.join(' · ') || colonHex(octBytes),
    mtcCa: {
      extensionOid: oid,
      logHashAlgorithm: logHashAlg,
      cosignerSignatureAlgorithm: sigAlgName,
      cosignerSignatureAlgOid: sigAlgOid,
      minSerialDec: minSerial !== null ? minSerial.toString() : null,
      maxSerialDec: maxSerial !== null ? maxSerial.toString() : null,
      minSerialUnpacked: minU ? { logNumber: minU.logNumber, entryIndex: minU.entryIndex, packedFormat: minU.packedFormat } : null,
      maxSerialUnpacked: maxU ? { logNumber: maxU.logNumber, entryIndex: maxU.entryIndex, packedFormat: maxU.packedFormat } : null,
    },
  };
}

function decodeExtensionValue(oid, octBytes) {
  try {
    if (MTC_CA_EXT_OIDS.has(oid)) {
      return decodeMtcCaExtension(oid, octBytes);
    }
    if (oid === '2.5.29.14') {
      // Subject Key Identifier: OCTET STRING
      const inner = parseDerNode(octBytes);
      return { summary: colonHex(inner.bytes) };
    }
    if (oid === '2.5.29.15') {
      // Key Usage: BIT STRING
      const inner = parseDerNode(octBytes);
      const unused = inner.bytes[0] || 0;
      const totalBits = (inner.bytes.length - 1) * 8 - unused;
      const usages = [];
      for (let i = 0; i < Math.min(totalBits, KEY_USAGE_BITS.length); i++) {
        const byteIdx = 1 + Math.floor(i / 8);
        const bitMask = 0x80 >>> (i % 8);
        if (inner.bytes[byteIdx] & bitMask) usages.push(KEY_USAGE_BITS[i]);
      }
      return { summary: usages.join(', ') || '(none)', usages };
    }
    if (oid === '2.5.29.17') {
      // Subject Alternative Name
      const seq = parseDerNode(octBytes);
      const names = decodeGeneralNames(seq);
      return { summary: names.map((n) => `${n.type}:${n.value}`).join(', '), sans: names };
    }
    if (oid === '2.5.29.18') {
      // Issuer Alternative Name (used by MTCs for human-readable CA display name)
      const seq = parseDerNode(octBytes);
      const names = decodeGeneralNames(seq);
      return {
        summary: names.map((n) => `${n.type}:${n.value}`).join(', '),
        issuerAltNames: names,
      };
    }
    if (oid === '2.5.29.19') {
      // Basic Constraints: SEQUENCE { cA BOOLEAN DEFAULT FALSE, pathLenConstraint INTEGER OPTIONAL }
      const seq = parseDerNode(octBytes);
      let isCa = false, pathLen = null;
      for (const ch of seq.children) {
        if (ch.tag === 0x01) isCa = ch.bytes[0] !== 0;
        else if (ch.tag === 0x02) pathLen = Number(BigInt(`0x${bytesToHex(ch.bytes, '') || '0'}`));
      }
      return {
        summary: `CA: ${isCa ? 'TRUE' : 'FALSE'}${pathLen !== null ? `, Path Length: ${pathLen}` : ''}`,
        isCa,
        pathLen,
      };
    }
    if (oid === '2.5.29.35') {
      // Authority Key Identifier
      const seq = parseDerNode(octBytes);
      const parts = [];
      for (const ch of seq.children) {
        if (ch.tagClass === 2 && ch.tagNumber === 0) parts.push(`KeyID: ${colonHex(ch.bytes)}`);
        else if (ch.tagClass === 2 && ch.tagNumber === 2) parts.push(`Serial: ${colonHex(ch.bytes)}`);
      }
      return { summary: parts.join(' · ') || colonHex(octBytes) };
    }
    if (oid === '2.5.29.37') {
      // Extended Key Usage
      const seq = parseDerNode(octBytes);
      const list = seq.children.map((n) => {
        const o = decodeOidBytes(n.bytes);
        return EKU_OIDS[o] ? `${EKU_OIDS[o]} (${o})` : o;
      });
      return { summary: list.join(', '), ekus: list };
    }
    if (oid === '1.3.6.1.5.5.7.1.1') {
      // Authority Information Access
      const seq = parseDerNode(octBytes);
      const items = seq.children
        .map((ad) => {
          if (ad.children.length < 2) return null;
          const methodOid = decodeOidBytes(ad.children[0].bytes);
          const method = AIA_OIDS[methodOid] || methodOid;
          const loc = bytesToUtf8(ad.children[1].bytes);
          return `${method}: ${loc}`;
        })
        .filter(Boolean);
      return { summary: items.join(' · ') };
    }
    if (oid === '2.5.29.31') {
      // CRL Distribution Points — extract all embedded URI strings
      const text = bytesToUtf8(octBytes);
      const uris = text.match(/https?:\/\/[^\x00-\x1f\x7f-\xff]+|ldap:\/\/[^\x00-\x1f\x7f-\xff]+/g) || [];
      return { summary: uris.length ? uris.join(', ') : colonHex(octBytes) };
    }
    if (oid === '2.5.29.32') {
      // Certificate Policies
      const seq = parseDerNode(octBytes);
      const pols = seq.children.map((pi) => {
        const pOid = pi.children[0] ? decodeOidBytes(pi.children[0].bytes) : '';
        return POLICY_OIDS[pOid] ? `${POLICY_OIDS[pOid]} (${pOid})` : pOid;
      });
      return { summary: pols.join(', ') };
    }
    if (oid === '1.3.6.1.4.1.11129.2.4.2') {
      return { summary: `Embedded SCT list (${octBytes.length} bytes)` };
    }
  } catch {
    // Fallback to hex preview
  }
  return { summary: colonHex(octBytes.subarray(0, 32)) + (octBytes.length > 32 ? ' …' : '') };
}

function decodeSpki(spkiNode) {
  const algSeq = spkiNode.children[0];
  const pubBitStr = spkiNode.children[1];
  const algOid = decodeOidBytes(algSeq.children[0].bytes);
  const algName = ALG_OIDS[algOid] || algOid;
  const paramNode = algSeq.children[1];
  let details = algName;
  let keyBits = null;
  let exponent = null;
  let curve = null;

  // Strip leading unused-bits byte from BIT STRING
  const keyBytes = pubBitStr.bytes.subarray(1);

  if (algOid === '1.2.840.113549.1.1.1') {
    // RSA: SEQUENCE { modulus INTEGER, publicExponent INTEGER }
    try {
      const rsaSeq = parseDerNode(keyBytes);
      const modBytes = rsaSeq.children[0].bytes;
      const effectiveMod = modBytes[0] === 0 ? modBytes.subarray(1) : modBytes;
      keyBits = effectiveMod.length * 8;
      const expHex = bytesToHex(rsaSeq.children[1].bytes, '');
      exponent = Number(BigInt(`0x${expHex || '0'}`));
      details = `RSA ${keyBits}-bit (e = ${exponent})`;
    } catch {
      details = 'RSA Public Key';
    }
  } else if (algOid === '1.2.840.10045.2.1') {
    if (paramNode && paramNode.tag === 0x06) {
      const curveOid = decodeOidBytes(paramNode.bytes);
      curve = CURVE_OIDS[curveOid] || curveOid;
      keyBits =
        curveOid === '1.2.840.10045.3.1.7' || curveOid === '1.3.132.0.10'
          ? 256
          : curveOid === '1.3.132.0.34'
            ? 384
            : curveOid === '1.3.132.0.35'
              ? 521
              : null;
      details = `EC ${curve}`;
    }
  } else if (algOid === '1.3.101.112') {
    keyBits = 256;
    details = 'Ed25519 (256-bit)';
  } else if (algOid === '1.3.101.113') {
    keyBits = 456;
    details = 'Ed448';
  } else if (ML_DSA_LEVELS[algOid]) {
    const info = ML_DSA_LEVELS[algOid];
    keyBits = keyBytes.length * 8;
    details = `${info.name} (${keyBytes.length.toLocaleString()}-byte public key, ${info.level})`;
  } else if (algOid.startsWith('2.16.840.1.101.3.4.3.')) {
    keyBits = keyBytes.length * 8;
    details = `${algName} (${keyBytes.length}-byte public key)`;
  }

  const spkiPinSha256 = `pin-sha256="${encodeBase64(sha256Sync(spkiNode.rawBytes))}"`;
  return { algorithm: algName, algOid, keyBits, exponent, curve, details, spkiPinSha256 };
}

/* ==========================================================================
   MAIN CERTIFICATE DECODER (SINGLE, FULL PEM CHAIN, OR MTC + PROPERTIES)
   ========================================================================== */

export async function decodeX509Certificates(input) {
  const s = String(input).trim();
  if (!s) throw new Error('Paste a PEM certificate (-----BEGIN CERTIFICATE-----) or DER hex.');

  // Parse optional CERTIFICATE PROPERTIES PEM block(s) (draft-ietf-tls-trust-anchor-ids §7.3)
  let parsedCertProperties = null;
  const propRe = /-----BEGIN CERTIFICATE PROPERTIES-----([\s\S]+?)-----END CERTIFICATE PROPERTIES-----/g;
  const propMatch = propRe.exec(s);
  if (propMatch) {
    try {
      parsedCertProperties = decodeCertificateProperties(decodeBase64(propMatch[1]));
    } catch (e) {
      parsedCertProperties = { parseError: e.message };
    }
  }

  const certBuffers = [];
  const pemRe = /-----BEGIN CERTIFICATE-----([\s\S]+?)-----END CERTIFICATE-----/g;
  let m;
  while ((m = pemRe.exec(s))) {
    certBuffers.push(decodeBase64(m[1]));
  }
  if (!certBuffers.length) {
    if (parsedCertProperties) {
      throw new Error('Found CERTIFICATE PROPERTIES block, but no -----BEGIN CERTIFICATE----- block.');
    }
    if (/^[0-9a-fA-F\s:]+$/.test(s)) certBuffers.push(hexToBytes(s));
    else certBuffers.push(decodeBase64(s));
  }

  const certs = [];
  for (let idx = 0; idx < certBuffers.length; idx++) {
    const der = certBuffers[idx];
    const root = parseDerNode(der);
    if (root.tag !== 0x30 || root.children.length < 3) {
      throw new Error(`Certificate #${idx + 1}: Not a valid X.509 Certificate ASN.1 SEQUENCE.`);
    }

    const tbs = root.children[0];
    const sigAlgNode = root.children[1];
    const sigValNode = root.children[2];

    let cursor = 0;
    let version = 1;
    if (tbs.children[0]?.tagClass === 2 && tbs.children[0]?.tagNumber === 0) {
      const vNode = tbs.children[0].children[0];
      version = (vNode.bytes[0] ?? 0) + 1;
      cursor = 1;
    }

    const serialNode = tbs.children[cursor++];
    const tbsSigAlgNode = tbs.children[cursor++];
    const issuerNode = tbs.children[cursor++];
    const validityNode = tbs.children[cursor++];
    const subjectNode = tbs.children[cursor++];
    const spkiNode = tbs.children[cursor++];

    const serialBytes =
      serialNode.bytes[0] === 0 && serialNode.bytes.length > 1 ? serialNode.bytes.subarray(1) : serialNode.bytes;
    const serialHex = colonHex(serialBytes);
    const serialBigInt = BigInt(`0x${bytesToHex(serialBytes, '') || '0'}`);
    const serialDec = serialBigInt.toString();

    const sigAlgOid = decodeOidBytes(sigAlgNode.children[0].bytes);
    const sigAlgName = ALG_OIDS[sigAlgOid] || sigAlgOid;
    const tbsSigAlgOid = tbsSigAlgNode?.children?.[0] ? decodeOidBytes(tbsSigAlgNode.children[0].bytes) : null;
    const issuer = decodeName(issuerNode);
    const subject = decodeName(subjectNode);

    const notBefore = decodeDerTime(validityNode.children[0]);
    const notAfter = decodeDerTime(validityNode.children[1]);
    const now = Date.now();
    const totalDays = Math.round((notAfter.getTime() - notBefore.getTime()) / 86400000);
    const daysRemaining = Math.ceil((notAfter.getTime() - now) / 86400000);
    const status =
      now < notBefore.getTime()
        ? 'Not Yet Valid'
        : now > notAfter.getTime()
          ? 'Expired'
          : 'Valid';

    const publicKey = decodeSpki(spkiNode);

    // Parse optional v3 extensions ([3] EXPLICIT SEQUENCE OF Extension)
    const extensions = [];
    let sans = [];
    let issuerAltNames = [];
    let isCa = false;
    let mtcCa = null;
    while (cursor < tbs.children.length) {
      const node = tbs.children[cursor++];
      if (node.tagClass === 2 && node.tagNumber === 3 && node.children[0]) {
        for (const extSeq of node.children[0].children) {
          const extOid = decodeOidBytes(extSeq.children[0].bytes);
          let critical = false;
          let valNode = extSeq.children[1];
          if (valNode.tag === 0x01) {
            critical = valNode.bytes[0] !== 0;
            valNode = extSeq.children[2];
          }
          const decoded = decodeExtensionValue(extOid, valNode.bytes);
          if (decoded.sans) sans = decoded.sans;
          if (decoded.issuerAltNames) issuerAltNames = decoded.issuerAltNames;
          if (decoded.isCa !== undefined) isCa = decoded.isCa;
          if (decoded.mtcCa) mtcCa = decoded.mtcCa;
          extensions.push({
            oid: extOid,
            name: EXT_OIDS[extOid] || extOid,
            critical,
            summary: decoded.summary,
          });
        }
      }
    }

    // Merkle Tree Certificate (MTC) detection & decoding
    const isMtcProof = MTC_PROOF_OIDS.has(sigAlgOid);
    const isUnsigned = sigAlgOid === UNSIGNED_ALG_OID;
    const isMtcCa = Boolean(mtcCa);
    const isMtc = isMtcProof || isMtcCa;

    let mtc = null;
    if (isMtcProof) {
      const sigPayload = sigValNode.bytes.subarray(1); // strip BIT STRING unused-bits octet
      const parsedProof = parseMtcProof(sigPayload);
      const unpackedSerial = unpackMtcSerial(serialBigInt);
      const caId = issuer.trustAnchorId;
      const logId = caId && unpackedSerial.logNumber !== null ? `${caId}.0.${unpackedSerial.logNumber}` : null;
      const issuerDisplayName = issuerAltNames.find((n) => n.type === 'DirName')?.value || null;
      const oidTier =
        sigAlgOid === '1.3.6.1.5.5.7.6.67'
          ? 'IANA PKIX (draft-07+)'
          : sigAlgOid === '1.3.6.1.4.1.44363.47.5'
            ? 'Experimental draft-07+ (44363.47.5)'
            : 'Experimental draft-00..06 (44363.47.0)';

      let leafInfo = null;
      let proofEval = null;
      if (parsedProof) {
        try {
          leafInfo = computeMtcLeafHash(tbs, spkiNode, parsedProof.rawExtensionsBytes);
          if (
            unpackedSerial.entryIndexBigInt !== null &&
            parsedProof.inclusionProofRawNodes.length * 32 === parsedProof.inclusionProofByteLength
          ) {
            proofEval = evaluateMtcInclusionProof(
              parsedProof.subtreeStartBigInt,
              parsedProof.subtreeEndBigInt,
              unpackedSerial.entryIndexBigInt,
              leafInfo.leafHash,
              parsedProof.inclusionProofRawNodes,
            );
          }
        } catch {
          // Non-fatal: still show decoded proof fields
        }
      }

      mtc = {
        role: 'End-Entity',
        oidTier,
        sigAlgMatchesTbs: tbsSigAlgOid === sigAlgOid,
        mode: parsedProof
          ? parsedProof.cosignatures.length === 0
            ? 'Landmark-Relative (Signatureless)'
            : 'Standalone (Cosigned)'
          : 'Unparsed MTCProof',
        caTrustAnchorId: caId,
        caFullOid: caId ? `1.3.6.1.4.1.${caId}` : null,
        issuerDisplayName,
        logNumber: unpackedSerial.logNumber,
        entryIndex: unpackedSerial.entryIndex,
        logId,
        logFullOid: logId ? `1.3.6.1.4.1.${logId}` : null,
        tlogOrigin: logId ? `oid/1.3.6.1.4.1.${logId}` : null,
        proofByteLength: sigPayload.length,
        proof: parsedProof
          ? {
              wireVariant: parsedProof.wireVariant,
              subtreeStart: parsedProof.subtreeStart,
              subtreeEnd: parsedProof.subtreeEnd,
              subtreeRange: `[${parsedProof.subtreeStart}, ${parsedProof.subtreeEnd})`,
              subtreeSize: parsedProof.subtreeSize,
              isValidSubtree: parsedProof.isValidSubtree,
              inclusionProofByteLength: parsedProof.inclusionProofByteLength,
              inclusionProofHashCount: parsedProof.inclusionProofHashCount,
              inclusionProofHashes: parsedProof.inclusionProofHashesHex,
              logEntryExtensions: parsedProof.logEntryExtensions,
              cosignatures: parsedProof.cosignatures,
            }
          : null,
        leafHash: leafInfo ? leafInfo.leafHashHex : null,
        spkiHash: leafInfo ? leafInfo.spkiHashHex : null,
        logEntryByteLength: leafInfo ? leafInfo.logEntryByteLength : null,
        computedSubtreeHash: proofEval?.evaluated ? proofEval.subtreeHashHex : null,
        proofEvaluationNote: proofEval && !proofEval.evaluated ? proofEval.reason : null,
      };
    } else if (isMtcCa) {
      mtc = {
        role: 'CA Trust Anchor',
        caTrustAnchorId: subject.trustAnchorId,
        caFullOid: subject.trustAnchorId ? `1.3.6.1.4.1.${subject.trustAnchorId}` : null,
        isUnsigned,
        authority: mtcCa,
      };
    }

    const sha256Fp = colonHex(sha256Sync(der));
    const sha1Buf = await globalThis.crypto.subtle.digest('SHA-1', der);
    const sha1Fp = colonHex(new Uint8Array(sha1Buf));
    const md5Fp = md5(der).toUpperCase().match(/.{2}/g).join(':');
    const isSelfSigned =
      !isMtcProof && !isUnsigned && Boolean(issuer.formatted) && issuer.formatted === subject.formatted;

    const certProperties = idx === 0 && parsedCertProperties ? parsedCertProperties : null;

    certs.push({
      index: idx + 1,
      version: `v${version} (0x${version - 1})`,
      serialHex,
      serialDec,
      signatureAlgorithm: `${sigAlgName} (${sigAlgOid})`,
      issuer,
      subject,
      isSelfSigned,
      isUnsigned,
      isCa,
      isMtc,
      mtc,
      certificateProperties: certProperties,
      validity: {
        notBeforeIso: notBefore.toISOString(),
        notAfterIso: notAfter.toISOString(),
        status,
        daysRemaining,
        totalDays,
      },
      publicKey,
      sans,
      issuerAltNames,
      extensions,
      fingerprints: {
        sha256: sha256Fp,
        sha1: sha1Fp,
        md5: md5Fp,
      },
      derByteLength: der.length,
      signatureHex:
        sigValNode.bytes.length > 1
          ? colonHex(sigValNode.bytes.subarray(1, 25)) + (sigValNode.bytes.length > 25 ? ' …' : '')
          : '(empty)',
    });
  }

  return certs;
}

