/**
 * Pure, zero-dependency X.509 v1/v2/v3 PEM & DER Certificate Decoder.
 * Supports full certificate chains, Distinguished Names, validity status, RSA/EC/EdDSA SPKI,
 * SPKI SHA-256 pinning, fingerprints, and all major X.509 v3 extensions.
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
};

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
  '2.5.29.19': 'Basic Constraints',
  '2.5.29.30': 'Name Constraints',
  '2.5.29.31': 'CRL Distribution Points',
  '2.5.29.32': 'Certificate Policies',
  '2.5.29.35': 'Authority Key Identifier',
  '2.5.29.37': 'Extended Key Usage',
  '1.3.6.1.5.5.7.1.1': 'Authority Information Access',
  '1.3.6.1.4.1.11129.2.4.2': 'Certificate Transparency SCTs',
  '1.3.6.1.5.5.7.1.24': 'TLS Feature (OCSP Must-Staple)',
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
  const parts = [Math.floor(bytes[0] / 40), bytes[0] % 40];
  let acc = 0;
  for (let i = 1; i < bytes.length; i++) {
    acc = (acc << 7) | (bytes[i] & 0x7f);
    if ((bytes[i] & 0x80) === 0) {
      parts.push(acc);
      acc = 0;
    }
  }
  return parts.join('.');
}

function decodeDerString(node) {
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
      attrs.push({ oid, label, value });
    }
  }
  return {
    attributes: attrs,
    formatted: attrs.map((a) => `${a.label}=${a.value}`).join(', '),
    cn: attrs.find((a) => a.label === 'CN')?.value || null,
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

function decodeExtensionValue(oid, octBytes) {
  try {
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
      keyBits = curveOid === '1.2.840.10045.3.1.7' || curveOid === '1.3.132.0.10' ? 256 : curveOid === '1.3.132.0.34' ? 384 : curveOid === '1.3.132.0.35' ? 521 : null;
      details = `EC ${curve}`;
    }
  } else if (algOid === '1.3.101.112') {
    keyBits = 256;
    details = 'Ed25519 (256-bit)';
  } else if (algOid === '1.3.101.113') {
    keyBits = 456;
    details = 'Ed448';
  }

  const spkiPinSha256 = `pin-sha256="${encodeBase64(sha256Sync(spkiNode.rawBytes))}"`;
  return { algorithm: algName, algOid, keyBits, exponent, curve, details, spkiPinSha256 };
}

/* ==========================================================================
   MAIN CERTIFICATE DECODER (SINGLE OR FULL PEM CHAIN)
   ========================================================================== */

export async function decodeX509Certificates(input) {
  const s = String(input).trim();
  if (!s) throw new Error('Paste a PEM certificate (-----BEGIN CERTIFICATE-----) or DER hex.');

  const certBuffers = [];
  const pemRe = /-----BEGIN CERTIFICATE-----([\s\S]+?)-----END CERTIFICATE-----/g;
  let m;
  while ((m = pemRe.exec(s))) {
    certBuffers.push(decodeBase64(m[1]));
  }
  if (!certBuffers.length) {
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

    const serialBytes = serialNode.bytes[0] === 0 && serialNode.bytes.length > 1 ? serialNode.bytes.subarray(1) : serialNode.bytes;
    const serialHex = colonHex(serialBytes);
    const serialDec = BigInt(`0x${bytesToHex(serialBytes, '') || '0'}`).toString();

    const sigAlgOid = decodeOidBytes(sigAlgNode.children[0].bytes);
    const sigAlgName = ALG_OIDS[sigAlgOid] || sigAlgOid;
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
    let isCa = false;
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
          if (decoded.isCa !== undefined) isCa = decoded.isCa;
          extensions.push({
            oid: extOid,
            name: EXT_OIDS[extOid] || extOid,
            critical,
            summary: decoded.summary,
          });
        }
      }
    }

    const sha256Fp = colonHex(sha256Sync(der));
    const sha1Buf = await globalThis.crypto.subtle.digest('SHA-1', der);
    const sha1Fp = colonHex(new Uint8Array(sha1Buf));
    const md5Fp = md5(der).toUpperCase().match(/.{2}/g).join(':');
    const isSelfSigned = issuer.formatted === subject.formatted;

    certs.push({
      index: idx + 1,
      version: `v${version} (0x${version - 1})`,
      serialHex,
      serialDec,
      signatureAlgorithm: `${sigAlgName} (${sigAlgOid})`,
      issuer,
      subject,
      isSelfSigned,
      isCa,
      validity: {
        notBeforeIso: notBefore.toISOString(),
        notAfterIso: notAfter.toISOString(),
        status,
        daysRemaining,
        totalDays,
      },
      publicKey,
      sans,
      extensions,
      fingerprints: {
        sha256: sha256Fp,
        sha1: sha1Fp,
        md5: md5Fp,
      },
      derByteLength: der.length,
      signatureHex: colonHex(sigValNode.bytes.subarray(1, 25)) + (sigValNode.bytes.length > 25 ? ' …' : ''),
    });
  }

  return certs;
}
