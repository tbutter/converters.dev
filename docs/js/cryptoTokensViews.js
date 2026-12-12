/**
 * Interactive UI views for all 8 Cryptography, Hashing & Tokens converters.
 */

import * as K from './cryptoTokensEngine.js';
import { decodeX509Certificates } from './x509Engine.js';
import { emitCopy, esc, kvRow } from './uiHelpers.js';

const SAMPLE_ED25519 =
  'ssh-ed25519 AAAAC3NzaC1lZDI1NTE5AAAAIOMqqnkVzrm0SdG6UOoqKLsabgH5C9okWi0dh2l9GKJl demo@converters.dev';

const SAMPLE_X509_CERT = `-----BEGIN CERTIFICATE-----
MIICujCCAmCgAwIBAgIUXnw/tW8n7GMmlKUMCdgIKTH8Vg4wCgYIKoZIzj0EAwIw
dzELMAkGA1UEBhMCREUxDzANBgNVBAgMBkJlcmxpbjEPMA0GA1UEBwwGQmVybGlu
MRcwFQYDVQQKDA5jb252ZXJ0ZXJzLmRldjEUMBIGA1UECwwLRW5naW5lZXJpbmcx
FzAVBgNVBAMMDmNvbnZlcnRlcnMuZGV2MB4XDTI2MTIwNzE0MTA0OVoXDTI3MTIw
NzE0MTA0OVowdzELMAkGA1UEBhMCREUxDzANBgNVBAgMBkJlcmxpbjEPMA0GA1UE
BwwGQmVybGluMRcwFQYDVQQKDA5jb252ZXJ0ZXJzLmRldjEUMBIGA1UECwwLRW5n
aW5lZXJpbmcxFzAVBgNVBAMMDmNvbnZlcnRlcnMuZGV2MFkwEwYHKoZIzj0CAQYI
KoZIzj0DAQcDQgAEK2P3hY3KyDF9OstQxHDrlORjKSpB9C6oDxfrhmvAkZK96XBu
tiizqb70bGxsFRMtnKrgp8sXYHbi9CGsm3hEfaOByTCBxjAdBgNVHQ4EFgQU44dP
CDq6ILcls0XdedC0ZzYmpUMwHwYDVR0jBBgwFoAU44dPCDq6ILcls0XdedC0ZzYm
pUMwRwYDVR0RBEAwPoIOY29udmVydGVycy5kZXaCECouY29udmVydGVycy5kZXaH
BH8AAAGBFGFkbWluQGNvbnZlcnRlcnMuZGV2MA4GA1UdDwEB/wQEAwIFoDAdBgNV
HSUEFjAUBggrBgEFBQcDAQYIKwYBBQUHAwIwDAYDVR0TAQH/BAIwADAKBggqhkjO
PQQDAgNIADBFAiEA7I0UbXqTgW1Yqf5z2lSMw5TkWDoI3oGBSatJHNZFvqcCIH6/
6/UvnvqDecOVa+sLHaC1yBQVXOTxn6cprmZ4cOJp
-----END CERTIFICATE-----`;

const SAMPLE_MTC_LANDMARK = `-----BEGIN CERTIFICATE PROPERTIES-----
ACAAAAAHgf1ZAQEBDAABABEADw6B/VmB/VkBAQICAQEMgA==
-----END CERTIFICATE PROPERTIES-----
-----BEGIN CERTIFICATE-----
MIICIDCCAXmgAwIBAgIHAQAAAAAAKjAKBggrBgEFBQcGQzAUMRIwEAYIKwYBBQUH
GQMNBIH9WQEwHhcNMjYxMjAxMDAwMDAwWhcNMjcxMjAxMDAwMDAwWjAAMFkwEwYH
KoZIzj0CAQYIKoZIzj0DAQcDQgAEAw87/6azcKLZutaI3uzsc7996c0fW0GyVlGe
afXDb6npBC9Nwg90hpS0lOGm9RtO1rFWClIgaq9IFt9wq0dgn6OByTCBxjA1BgNV
HREELjAsghJtdGMuY29udmVydGVycy5kZXaCFnd3dy5tdGMuY29udmVydGVycy5k
ZXYwWgYDVR0SBFMwUaRPME0xJjAkBgNVBAoMHUNvbnZlcnRlcnMuZGV2IEV4YW1w
bGUgTVRDIENBMSMwIQYDVQQDDBpFeGFtcGxlIFBMQU5UUyBMYW5kbWFyayBDQTAO
BgNVHQ8BAf8EBAMCB4AwEwYDVR0lBAwwCgYIKwYBBQUHAwEwDAYDVR0TAQH/BAIw
ADAKBggrBgEFBQcGQwOBlAAAAAAAAAAAIAAAAAAAMACAczakvZOpCPkyB3jpX10R
K0kpKa1+6IeSDIyHA3jz1qh7//D1GD+frL1RgoGUQq0C4ZJLBGiP4WxhK+fyfNGt
6ViCfZiFN5W8rueQo6Pe0wZ6DlZ1YOwUxlqstZ7EBc6xNrjvTxD2vS9L7cnTHhME
4Tod4kJrI8mjQKvH2YPEfugAAAA=
-----END CERTIFICATE-----`;

const SAMPLE_MTC_STANDALONE = `-----BEGIN CERTIFICATE-----
MIICpDCCAW6gAwIBAgIHAQAAAAAAaTAKBggrBgEFBQcGQzAUMRIwEAYIKwYBBQUH
GQMNBIH9WQEwHhcNMjYxMjAxMDAwMDAwWhcNMjcxMjAxMDAwMDAwWjAAMFkwEwYH
KoZIzj0CAQYIKoZIzj0DAQcDQgAEAw87/6azcKLZutaI3uzsc7996c0fW0GyVlGe
afXDb6npBC9Nwg90hpS0lOGm9RtO1rFWClIgaq9IFt9wq0dgn6OBvjCBuzAoBgNV
HREEITAfgh1zdGFuZGFsb25lLm10Yy5jb252ZXJ0ZXJzLmRldjBcBgNVHRIEVTBT
pFEwTzEmMCQGA1UECgwdQ29udmVydGVycy5kZXYgRXhhbXBsZSBNVEMgQ0ExJTAj
BgNVBAMMHEV4YW1wbGUgUExBTlRTIFN0YW5kYWxvbmUgQ0EwDgYDVR0PAQH/BAQD
AgeAMBMGA1UdJQQMMAoGCCsGAQUFBwMBMAwGA1UdEwEB/wQCMAAwCgYIKwYBBQUH
BkMDggEiAAAAAAAAAABgAAAAAABwAIDWWfM4dt42kyrLOviLSXGsTamckG1kFRzr
RSiFkKHvEL7OAQD0wcsKeRCOFNpU3MvwlmBd5woZpXjGzhKkgWa8UJ62glFofyjF
HKF6K48LrHqw2pi8xShBzTSFPB1rkoMdmz7KaduzuEQE/AjzGDLmpwCYsnHFatFE
x8U7fnA7MQAAjgSB/VkBAECL887FsZIRRsMD6k1aWWKwn/vmmwGx74Ot2Wp7z3vx
k2DM6evyEEC5tU2JBqCvxWERRu5bHNv6q/6goSRw8g1ZBIH9WQIAQHQaDyYyOWwr
tZdPW/3bwdYcl05uotqLUyl5lTjdkCdunAPj/l4oAy/ETelMadEdaRTSZRtT8CE0
zj7TRYlqeOw=
-----END CERTIFICATE-----`;

const SAMPLE_PEM = `-----BEGIN PUBLIC KEY-----
MFkwEwYHKoZIzj0CAQYIKoZIzj0DAQcDQgAEV3jW4m3n7v4l8xL6yZ9x9p2Q7W9w
V1F8N0h0Q2k1T3J5U1p6W1Z8Y2V9Z2h0aWprbG1ub3BxcnN0dXZ3eHl6MDEyMzQ1
Ng==
-----END PUBLIC KEY-----`;

const VIEWS = {
  'sha-hash'(container) {
    container.innerHTML = `
      <div class="stage-header">
        <div>
          <h2>Text → SHA-1 / SHA-256 / SHA-384 / SHA-512</h2>
          <p>Computed locally via the browser’s native Web Crypto SubtleCrypto API — input never leaves your device.</p>
        </div>
        <span class="badge badge-live">Web Crypto API</span>
      </div>
      <div class="field">
        <label class="field-label" for="sha-in">Input Text</label>
        <textarea id="sha-in" class="textarea mono" spellcheck="false">converters.dev</textarea>
      </div>
      <div class="kv-list section-gap" id="sha-rows"></div>
    `;
    const inp = container.querySelector('#sha-in'), rowsEl = container.querySelector('#sha-rows');
    async function update() {
      const txt = inp.value;
      const [s1, s256, s384, s512] = await Promise.all([
        K.digestSha(txt, 'SHA-1'),
        K.digestSha(txt, 'SHA-256'),
        K.digestSha(txt, 'SHA-384'),
        K.digestSha(txt, 'SHA-512'),
      ]);
      rowsEl.innerHTML = [
        kvRow('SHA-256 (Hex)', s256.hex),
        kvRow('SHA-256 (Base64)', s256.base64),
        kvRow('SHA-512 (Hex)', s512.hex),
        kvRow('SHA-384 (Hex)', s384.hex),
        kvRow('SHA-1 (Hex — Legacy)', s1.hex),
      ].join('');
    }
    inp.addEventListener('input', update);
    update();
  },

  'md5-crc'(container) {
    container.innerHTML = `
      <div class="stage-header">
        <div>
          <h2>Text → MD5 / CRC32 / Adler-32 / FNV-1a</h2>
          <p>Fast pure-JavaScript checksums and legacy digests computed locally on every keystroke.</p>
        </div>
      </div>
      <div class="field">
        <label class="field-label" for="chk-in">Input Text</label>
        <textarea id="chk-in" class="textarea mono" spellcheck="false">converters.dev</textarea>
      </div>
      <div class="kv-list section-gap" id="chk-rows"></div>
    `;
    const inp = container.querySelector('#chk-in'), rowsEl = container.querySelector('#chk-rows');
    function update() {
      const t = inp.value;
      rowsEl.innerHTML = [
        kvRow('MD5 (128-bit Hex)', K.md5(t)),
        kvRow('CRC32 (IEEE 802.3)', K.crc32(t)),
        kvRow('Adler-32', K.adler32(t)),
        kvRow('FNV-1a (32-bit)', K.fnv1a32(t)),
      ].join('');
    }
    inp.addEventListener('input', update);
    update();
  },

  hmac(container) {
    container.innerHTML = `
      <div class="stage-header">
        <div>
          <h2>Text + Key → HMAC (SHA-256 / SHA-512)</h2>
          <p>Compute keyed-hash message authentication codes (for webhook signatures and API auth) via Web Crypto.</p>
        </div>
      </div>
      <div class="form-grid">
        <div class="field"><label class="field-label" for="hm-key">Secret Key</label><input id="hm-key" class="input mono" type="text" value="whsec_test_secret_123" spellcheck="false" /></div>
        <div class="field">
          <label class="field-label" for="hm-alg">Hash Algorithm</label>
          <select id="hm-alg" class="select">
            <option value="SHA-256" selected>HMAC-SHA256</option>
            <option value="SHA-512">HMAC-SHA512</option>
            <option value="SHA-384">HMAC-SHA384</option>
            <option value="SHA-1">HMAC-SHA1</option>
          </select>
        </div>
      </div>
      <div class="field section-gap">
        <label class="field-label" for="hm-msg">Message Payload</label>
        <textarea id="hm-msg" class="textarea mono" spellcheck="false">{"event":"conversion.completed","ok":true}</textarea>
      </div>
      <div class="kv-list section-gap" id="hm-rows"></div>
    `;
    const keyEl = container.querySelector('#hm-key'), algEl = container.querySelector('#hm-alg');
    const msgEl = container.querySelector('#hm-msg'), rowsEl = container.querySelector('#hm-rows');
    async function update() {
      if (!keyEl.value) { rowsEl.innerHTML = ''; return; }
      const r = await K.computeHmac(msgEl.value, keyEl.value, algEl.value);
      rowsEl.innerHTML = [
        kvRow(`HMAC-${algEl.value} (Hex)`, r.hex),
        kvRow(`HMAC-${algEl.value} (Base64)`, r.base64),
        kvRow(`HMAC-${algEl.value} (Base64URL)`, r.base64Url),
      ].join('');
    }
    [keyEl, msgEl].forEach((e) => e.addEventListener('input', update));
    algEl.addEventListener('change', update);
    update();
  },

  pbkdf2(container) {
    container.innerHTML = `
      <div class="stage-header">
        <div>
          <h2>Password → PBKDF2 Key Derivation</h2>
          <p>Derive cryptographic keys from passwords using Web Crypto PBKDF2 with custom salt, iterations, and output bit length.</p>
        </div>
        <button type="button" class="btn btn-sm btn-primary" id="pb-run">Derive Key</button>
      </div>
      <div class="form-grid-4">
        <div class="field"><label class="field-label" for="pb-pass">Password</label><input id="pb-pass" class="input mono" type="text" value="correct-horse-battery" /></div>
        <div class="field"><label class="field-label" for="pb-salt">Salt</label><input id="pb-salt" class="input mono" type="text" value="random-salt-2026" /></div>
        <div class="field"><label class="field-label" for="pb-iter">Iterations</label><input id="pb-iter" class="input mono" type="number" min="1" max="1000000" value="100000" /></div>
        <div class="field">
          <label class="field-label" for="pb-hash">Hash / Bits</label>
          <select id="pb-hash" class="select">
            <option value="SHA-256:256" selected>SHA-256 · 256-bit</option>
            <option value="SHA-512:512">SHA-512 · 512-bit</option>
            <option value="SHA-256:128">SHA-256 · 128-bit</option>
          </select>
        </div>
      </div>
      <div class="kv-list section-gap" id="pb-rows"></div>
    `;
    const passEl = container.querySelector('#pb-pass'), saltEl = container.querySelector('#pb-salt');
    const iterEl = container.querySelector('#pb-iter'), hashEl = container.querySelector('#pb-hash');
    const rowsEl = container.querySelector('#pb-rows');
    async function run() {
      const [hash, bits] = hashEl.value.split(':');
      const t0 = performance.now();
      const res = await K.derivePbkdf2(passEl.value, saltEl.value, {
        iterations: Math.max(1, Number(iterEl.value) || 100000),
        keyBits: Number(bits),
        hash,
      });
      const dt = (performance.now() - t0).toFixed(1);
      rowsEl.innerHTML = [
        kvRow('Derived Key (Hex)', res.hex),
        kvRow('Derived Key (Base64)', res.base64),
        kvRow('Elapsed Time', `${dt} ms`, `${dt} ms`),
      ].join('');
    }
    container.querySelector('#pb-run').addEventListener('click', run);
    run();
  },

  jwt(container) {
    container.innerHTML = `
      <div class="stage-header">
        <div>
          <h2>JWT Decoder &amp; HS256 Signer / Verifier</h2>
          <p>Inspect JWT headers, claims, and human-readable exp/iat timestamps, or verify &amp; sign HS256 tokens locally.</p>
        </div>
        <button type="button" class="btn btn-sm btn-primary" id="jwt-sign-btn">Sign New HS256 Token</button>
      </div>
      <div class="form-grid">
        <div class="field">
          <label class="field-label" for="jwt-token">JWT Token</label>
          <textarea id="jwt-token" class="textarea mono" spellcheck="false"></textarea>
        </div>
        <div class="field">
          <label class="field-label" for="jwt-secret">HMAC Verification / Signing Secret</label>
          <input id="jwt-secret" class="input mono" type="text" value="your-256-bit-secret" />
          <div id="jwt-verdict" style="margin-top:10px"></div>
          <div class="kv-list section-gap" id="jwt-claims"></div>
        </div>
      </div>
      <div id="jwt-err" class="error-banner" hidden></div>
      <div class="split-io section-gap">
        <div class="field">
          <label class="field-label" for="jwt-hdr">Decoded Header (JSON)</label>
          <textarea id="jwt-hdr" class="textarea mono" spellcheck="false"></textarea>
        </div>
        <div class="field">
          <label class="field-label" for="jwt-pay">Decoded Payload (JSON)</label>
          <textarea id="jwt-pay" class="textarea mono" spellcheck="false"></textarea>
        </div>
      </div>
    `;

    const tokEl = container.querySelector('#jwt-token'), secEl = container.querySelector('#jwt-secret');
    const hdrEl = container.querySelector('#jwt-hdr'), payEl = container.querySelector('#jwt-pay');
    const verdictEl = container.querySelector('#jwt-verdict'), claimsEl = container.querySelector('#jwt-claims');
    const errEl = container.querySelector('#jwt-err');

    async function decode() {
      try {
        const d = K.decodeJwt(tokEl.value);
        errEl.hidden = true;
        hdrEl.value = JSON.stringify(d.header, null, 2);
        payEl.value = JSON.stringify(d.payload, null, 2);
        const v = await K.verifyJwtHs(tokEl.value, secEl.value);
        verdictEl.innerHTML = `<span class="badge ${v.verified ? 'badge-live' : 'badge-warn'}">${esc(v.reason)}</span>`;
        const rows = [];
        for (const k of ['iat', 'nbf', 'exp']) {
          if (typeof d.payload[k] === 'number') {
            rows.push(kvRow(`Claim "${k}"`, new Date(d.payload[k] * 1000).toISOString()));
          }
        }
        claimsEl.innerHTML = rows.join('');
      } catch (e) {
        errEl.textContent = e.message;
        errEl.hidden = false;
        verdictEl.innerHTML = '';
      }
    }

    async function sign() {
      try {
        const h = JSON.parse(hdrEl.value);
        const p = JSON.parse(payEl.value);
        tokEl.value = await K.signJwtHs256(h, p, secEl.value);
        await decode();
      } catch (e) { errEl.textContent = e.message; errEl.hidden = false; }
    }

    tokEl.addEventListener('input', decode);
    secEl.addEventListener('input', decode);
    container.querySelector('#jwt-sign-btn').addEventListener('click', sign);

    const now = Math.floor(Date.now() / 1000);
    hdrEl.value = JSON.stringify({ alg: 'HS256', typ: 'JWT' }, null, 2);
    payEl.value = JSON.stringify({ sub: '1234567890', name: 'Ada Lovelace', iat: now, exp: now + 3600 }, null, 2);
    if (container.dataset.hasUrlState !== '1') {
      sign();
    }
  },

  'jwk-pem'(container) {
    container.innerHTML = `
      <div class="stage-header">
        <div>
          <h2>JWK ↔ PEM (RSA / EC)</h2>
          <p>Convert JSON Web Keys (JWK) to SPKI/PKCS#8 PEM armor and back using SubtleCrypto.</p>
        </div>
        <button type="button" class="btn btn-sm btn-primary" id="jp-gen">Generate Sample EC P-256 Key</button>
      </div>
      <div class="split-io">
        <div class="field"><label class="field-label" for="jp-jwk">JWK (JSON)</label><textarea id="jp-jwk" class="textarea textarea-tall mono" spellcheck="false"></textarea></div>
        <div class="field"><label class="field-label" for="jp-pem">PEM (SPKI / PKCS#8)</label><textarea id="jp-pem" class="textarea textarea-tall mono" spellcheck="false"></textarea></div>
      </div>
      <div id="jp-err" class="error-banner" hidden></div>
    `;
    const jwkEl = container.querySelector('#jp-jwk'), pemEl = container.querySelector('#jp-pem'), errEl = container.querySelector('#jp-err');

    async function fromJwk() {
      try {
        pemEl.value = await K.jwkToPem(JSON.parse(jwkEl.value));
        errEl.hidden = true;
      } catch (e) { errEl.textContent = e.message; errEl.hidden = false; }
    }
    async function fromPem() {
      try {
        jwkEl.value = JSON.stringify(await K.pemToJwk(pemEl.value), null, 2);
        errEl.hidden = true;
      } catch (e) { errEl.textContent = e.message; errEl.hidden = false; }
    }
    async function genSample() {
      const jwk = await K.generateSampleEcJwk();
      jwkEl.value = JSON.stringify(jwk, null, 2);
      await fromJwk();
    }
    jwkEl.addEventListener('input', fromJwk);
    pemEl.addEventListener('input', fromPem);
    container.querySelector('#jp-gen').addEventListener('click', genSample);
    if (container.dataset.hasUrlState !== '1') {
      genSample();
    }
  },

  'pem-der-hex'(container) {
    container.innerHTML = `
      <div class="stage-header">
        <div>
          <h2>PEM ↔ Base64 / Hex DER &amp; ASN.1 Inspector</h2>
          <p>Decode PEM armor or raw DER hex bytes and inspect the ASN.1 TLV structure locally.</p>
        </div>
      </div>
      <div class="field">
        <label class="field-label" for="pd-in">PEM Block or DER Hex</label>
        <textarea id="pd-in" class="textarea mono" spellcheck="false">${esc(SAMPLE_PEM)}</textarea>
      </div>
      <div id="pd-err" class="error-banner" hidden></div>
      <div class="kv-list section-gap" id="pd-rows"></div>
      <div class="section-gap">
        <h3 class="section-label">ASN.1 TLV Tree</h3>
        <pre class="code-block" id="pd-asn1"></pre>
      </div>
    `;
    const inp = container.querySelector('#pd-in'), errEl = container.querySelector('#pd-err');
    const rowsEl = container.querySelector('#pd-rows'), asnEl = container.querySelector('#pd-asn1');
    function update() {
      try {
        const r = K.pemToDerInfo(inp.value);
        errEl.hidden = true;
        rowsEl.innerHTML = [
          kvRow('PEM Label / Size', `${r.label} · ${r.byteLength} bytes`, r.label),
          kvRow('DER Hex', r.derHex),
          kvRow('DER Base64', r.derBase64),
          kvRow('Normalized PEM', r.pem),
        ].join('');
        asnEl.textContent = r.asn1 || '(empty)';
      } catch (e) { errEl.textContent = e.message; errEl.hidden = false; rowsEl.innerHTML = ''; asnEl.textContent = ''; }
    }
    inp.addEventListener('input', update);
    update();
  },

  'x509-decoder'(container) {
    container.innerHTML = `
      <div class="stage-header">
        <div>
          <h2>X.509 &amp; MTC PEM Certificate Decoder</h2>
          <p>Paste a single PEM certificate, full chain, Merkle Tree Certificate (MTC) with optional <code>CERTIFICATE PROPERTIES</code>, or DER hex to decode Subject, Issuer, SANs, validity, public key, fingerprints, v3 extensions, and MTC proofs locally.</p>
        </div>
        <button type="button" class="btn btn-sm" id="x509-copy-json">Copy JSON</button>
      </div>
      <div class="field">
        <label class="field-label" for="x509-in">
          PEM Certificate / MTC / Fullchain / DER Hex
          <span class="toolbar-group">
            <button type="button" class="copy-btn" id="x509-sample-std">Sample X.509</button>
            <button type="button" class="copy-btn" id="x509-sample-mtc-landmark">Sample MTC (Landmark)</button>
            <button type="button" class="copy-btn" id="x509-sample-mtc-standalone">Sample MTC (Standalone)</button>
            <button type="button" class="copy-btn" id="x509-clear">Clear</button>
          </span>
        </label>
        <textarea id="x509-in" class="textarea mono" spellcheck="false" placeholder="-----BEGIN CERTIFICATE-----&#10;...&#10;-----END CERTIFICATE-----">${esc(SAMPLE_X509_CERT)}</textarea>
      </div>
      <div id="x509-err" class="error-banner" hidden></div>
      <div id="x509-out" class="section-gap"></div>
    `;

    const inp = container.querySelector('#x509-in');
    const errEl = container.querySelector('#x509-err');
    const outEl = container.querySelector('#x509-out');
    let lastCerts = [];

    function renderMtcSection(c) {
      if (!c.isMtc || !c.mtc) return '';
      const m = c.mtc;
      const rows = [];

      if (m.role === 'End-Entity') {
        rows.push(kvRow('MTC Proof Mode', m.mode));
        rows.push(
          kvRow(
            'MTC OID Profile',
            m.sigAlgMatchesTbs ? m.oidTier : `${m.oidTier} · WARNING: TBSCertificate signature OID mismatch`,
            m.oidTier,
          ),
        );
        if (m.caTrustAnchorId) {
          rows.push(kvRow('CA Trust Anchor ID', `${m.caTrustAnchorId} (${m.caFullOid})`, m.caTrustAnchorId));
        }
        if (m.issuerDisplayName) {
          rows.push(kvRow('Issuer Display Name (IAN)', m.issuerDisplayName));
        }
        if (m.logNumber !== null) {
          rows.push(kvRow('Issuance Log Number', `#${m.logNumber}`, String(m.logNumber)));
        }
        if (m.entryIndex !== null) {
          rows.push(kvRow('Log Entry Index', `#${m.entryIndex}`, String(m.entryIndex)));
        }
        if (m.logId) {
          rows.push(kvRow('Issuance Log ID', `${m.logId} (${m.logFullOid})`, m.logId));
        }
        if (m.tlogOrigin) {
          rows.push(kvRow('tlog Origin', m.tlogOrigin));
        }

        if (m.proof) {
          const p = m.proof;
          rows.push(
            kvRow(
              'Subtree Interval [start, end)',
              `${p.subtreeRange} · ${p.subtreeSize.toLocaleString()} entries · ${p.isValidSubtree ? 'valid subtree' : 'invalid subtree'}`,
              p.subtreeRange,
            ),
          );
          rows.push(
            kvRow(
              'MTCProof Wire Format',
              `${p.wireVariant} · ${m.proofByteLength.toLocaleString()} bytes total`,
              p.wireVariant,
            ),
          );
          rows.push(
            kvRow(
              'Inclusion Proof',
              `${p.inclusionProofHashCount} SHA-256 sibling hash${p.inclusionProofHashCount === 1 ? '' : 'es'} (${p.inclusionProofByteLength} bytes)`,
              String(p.inclusionProofHashCount),
            ),
          );
          if (m.leafHash) {
            rows.push(kvRow('Leaf Hash MTH({d[index]})', m.leafHash));
          }
          if (m.computedSubtreeHash) {
            rows.push(kvRow('Computed Subtree Hash', m.computedSubtreeHash));
          } else if (m.proofEvaluationNote) {
            rows.push(kvRow('Proof Evaluation', m.proofEvaluationNote));
          }
          if (m.spkiHash) {
            rows.push(kvRow('Log Entry SPKI SHA-256', m.spkiHash));
          }
          if (p.logEntryExtensions.length) {
            rows.push(
              kvRow(
                'Log Entry Extensions',
                p.logEntryExtensions.map((ex) => `type ${ex.type} (${ex.byteLength} B): ${ex.dataHex}`).join(' · '),
              ),
            );
          }
          if (!p.cosignatures.length) {
            rows.push(kvRow('Cosignatures', 'None (0 cosignatures — landmark-relative / signatureless)'));
          }
        } else {
          rows.push(kvRow('MTCProof Payload', `Unrecognized binary MTCProof layout (${m.proofByteLength} bytes)`));
        }

        const cosigHtml =
          m.proof && m.proof.cosignatures.length
            ? `<div class="section-gap">
                 <h3 class="section-label">MTC Subtree Cosignatures (${m.proof.cosignatures.length})</h3>
                 <div class="kv-list">
                   ${m.proof.cosignatures
                     .map((cs, i) =>
                       kvRow(
                         `Cosigner #${i + 1} (${cs.cosignerId})`,
                         `${cs.fullOid} · ${cs.inferredAlgorithm} · ${cs.signaturePreview}`,
                         cs.cosignerId,
                       ),
                     )
                     .join('')}
                 </div>
               </div>`
            : '';

        const hashesHtml =
          m.proof && m.proof.inclusionProofHashes.length
            ? `<div class="section-gap">
                 <h3 class="section-label">Merkle Inclusion Proof Path (${m.proof.inclusionProofHashes.length} hashes)</h3>
                 <div class="kv-list">
                   ${m.proof.inclusionProofHashes.map((h, i) => kvRow(`Sibling Hash [${i}]`, h)).join('')}
                 </div>
               </div>`
            : '';

        return `
          <div class="section-gap">
            <h3 class="section-label">Merkle Tree Certificate (MTC) Details</h3>
            <div class="kv-list">${rows.join('')}</div>
          </div>
          ${cosigHtml}
          ${hashesHtml}
        `;
      }

      // MTC CA Trust Anchor
      const a = m.authority;
      if (m.caTrustAnchorId) {
        rows.push(kvRow('CA Trust Anchor ID', `${m.caTrustAnchorId} (${m.caFullOid})`, m.caTrustAnchorId));
      }
      if (a.logHashAlgorithm) rows.push(kvRow('Issuance Log Hash', a.logHashAlgorithm));
      if (a.cosignerSignatureAlgorithm) rows.push(kvRow('CA Cosigner Signature Alg', a.cosignerSignatureAlgorithm));
      if (a.minSerialDec !== null) {
        const minLabel = a.minSerialUnpacked?.packedFormat
          ? `log #${a.minSerialUnpacked.logNumber}, entry #${a.minSerialUnpacked.entryIndex} (${a.minSerialDec})`
          : a.minSerialDec;
        rows.push(kvRow('Minimum Allowed Serial', minLabel, a.minSerialDec));
      }
      if (a.maxSerialDec !== null) {
        const maxLabel = a.maxSerialUnpacked?.packedFormat
          ? `log #${a.maxSerialUnpacked.logNumber}, entry #${a.maxSerialUnpacked.entryIndex} (${a.maxSerialDec})`
          : a.maxSerialDec;
        rows.push(kvRow('Maximum Allowed Serial', maxLabel, a.maxSerialDec));
      }
      if (m.isUnsigned) {
        rows.push(kvRow('Trust Anchor Signature', 'Unsigned X.509 Certificate (RFC 9925 id-alg-unsigned)'));
      }
      return `
        <div class="section-gap">
          <h3 class="section-label">Merkle Tree Certificate CA (Trust Anchor) Details</h3>
          <div class="kv-list">${rows.join('')}</div>
        </div>
      `;
    }

    function renderCertPropertiesSection(c) {
      if (!c.certificateProperties) return '';
      const cp = c.certificateProperties;
      if (cp.parseError) {
        return `
          <div class="section-gap">
            <h3 class="section-label">Certificate Properties (TLS Trust Anchor IDs)</h3>
            <div class="kv-list">${kvRow('Parse Error', cp.parseError)}</div>
          </div>
        `;
      }
      const rows = [];
      if (cp.trustAnchorId) {
        rows.push(kvRow('Trust Anchor ID', `${cp.trustAnchorId} (${cp.trustAnchorFullOid})`, cp.trustAnchorId));
      }
      if (cp.trustAnchorGroups.length) {
        rows.push(kvRow('Trust Anchor Group Patterns', cp.trustAnchorGroups.join(', ')));
      }
      for (const prop of cp.properties) {
        if (prop.type !== 0 && prop.type !== 1) {
          rows.push(kvRow(`Property ${prop.name}`, prop.value));
        }
      }
      if (!rows.length) {
        rows.push(kvRow('Properties', `Empty CertificatePropertyList (${cp.byteLength} bytes)`));
      }
      return `
        <div class="section-gap">
          <h3 class="section-label">Certificate Properties (TLS Trust Anchor IDs)</h3>
          <div class="kv-list">${rows.join('')}</div>
        </div>
      `;
    }

    function renderCertCard(c, total) {
      const statusCls = c.validity.status === 'Valid' ? 'badge-live' : 'badge-warn';
      const statusDetail =
        c.validity.status === 'Valid'
          ? `Valid · ${c.validity.daysRemaining}d left`
          : c.validity.status === 'Expired'
            ? `Expired ${Math.abs(c.validity.daysRemaining)}d ago`
            : 'Not Yet Valid';

      const mtcBadges = [];
      if (c.isMtc && c.mtc) {
        mtcBadges.push('<span class="badge badge-accent">Merkle Tree Certificate (MTC)</span>');
        if (c.mtc.role === 'End-Entity' && c.mtc.proof) {
          const nCosigs = c.mtc.proof.cosignatures.length;
          mtcBadges.push(
            nCosigs === 0
              ? '<span class="badge badge-live">Landmark-Relative</span>'
              : `<span class="badge badge-accent">Standalone · ${nCosigs} Cosigner${nCosigs === 1 ? '' : 's'}</span>`,
          );
        } else if (c.mtc.role === 'CA Trust Anchor') {
          mtcBadges.push('<span class="badge badge-accent">MTC CA Trust Anchor</span>');
        }
      }

      const badges = [
        `<span class="badge ${statusCls}">${esc(statusDetail)}</span>`,
        ...mtcBadges,
        `<span class="badge badge-queued">${esc(c.version)}</span>`,
        c.isCa ? '<span class="badge badge-accent">CA Certificate</span>' : '<span class="badge badge-queued">End-Entity (Leaf)</span>',
        c.isUnsigned ? '<span class="badge badge-queued">Unsigned (RFC 9925)</span>' : '',
        c.isSelfSigned ? '<span class="badge badge-warn">Self-Signed</span>' : '',
      ]
        .filter(Boolean)
        .join(' ');

      const primaryTitle =
        c.subject.cn ||
        c.sans[0]?.value ||
        (c.subject.trustAnchorId ? `Trust Anchor ${c.subject.trustAnchorId}` : null);
      const heading =
        total > 1
          ? `Certificate #${c.index} of ${total}${primaryTitle ? ` — ${primaryTitle}` : ''}`
          : primaryTitle || 'Decoded Certificate';

      const sanHtml = c.sans.length
        ? `<div class="section-gap">
             <h3 class="section-label">Subject Alternative Names (${c.sans.length})</h3>
             <div class="kv-list">
               ${c.sans.map((s) => kvRow(s.type, s.value)).join('')}
             </div>
           </div>`
        : '';

      const subjectRows = c.subject.attributes.length
        ? c.subject.attributes.map((a) => kvRow(`Subject ${a.label}`, a.value)).join('')
        : kvRow('Subject', '(empty)');

      const issuerRows = c.issuer.attributes.length
        ? c.issuer.attributes.map((a) => kvRow(`Issuer ${a.label}`, a.value)).join('')
        : kvRow('Issuer', '(empty)');

      const extHtml = c.extensions.length
        ? `<div class="section-gap">
             <h3 class="section-label">X.509 v3 Extensions (${c.extensions.length})</h3>
             <div class="kv-list">
               ${c.extensions
                 .map((ex) => {
                   const lbl = `${ex.name}${ex.critical ? ' [critical]' : ''}`;
                   return kvRow(lbl, ex.summary);
                 })
                 .join('')}
             </div>
           </div>`
        : '';

      return `
        <div style="margin-bottom:28px">
          <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;margin-bottom:12px">
            <h3 style="margin:0;font-size:1.05rem">${esc(heading)}</h3>
            <div class="toolbar-group">${badges}</div>
          </div>

          <div class="kv-list">
            ${kvRow('Subject (Full DN)', c.subject.formatted || '(empty)')}
            ${kvRow('Issuer (Full DN)', c.issuer.formatted || '(empty)')}
            ${kvRow('Valid From (Not Before)', c.validity.notBeforeIso)}
            ${kvRow('Valid Until (Not After)', `${c.validity.notAfterIso} (${c.validity.totalDays} days total)`, c.validity.notAfterIso)}
            ${kvRow('Public Key', c.publicKey.details)}
            ${kvRow('SPKI SHA-256 Pin', c.publicKey.spkiPinSha256)}
            ${kvRow('Signature Algorithm', c.signatureAlgorithm)}
            ${kvRow('Serial Number (Hex)', c.serialHex)}
            ${kvRow('Serial Number (Dec)', c.serialDec)}
            ${kvRow('SHA-256 Fingerprint', c.fingerprints.sha256)}
            ${kvRow('SHA-1 Fingerprint', c.fingerprints.sha1)}
            ${kvRow('MD5 Fingerprint', c.fingerprints.md5)}
            ${kvRow('DER Size', `${c.derByteLength} bytes`, String(c.derByteLength))}
          </div>

          ${renderMtcSection(c)}
          ${renderCertPropertiesSection(c)}
          ${sanHtml}

          <div class="section-gap form-grid">
            <div>
              <h3 class="section-label">Subject Attributes</h3>
              <div class="kv-list">${subjectRows}</div>
            </div>
            <div>
              <h3 class="section-label">Issuer Attributes</h3>
              <div class="kv-list">${issuerRows}</div>
            </div>
          </div>

          ${extHtml}
        </div>
      `;
    }

    async function update() {
      if (!inp.value.trim()) {
        errEl.hidden = true;
        outEl.innerHTML = '';
        lastCerts = [];
        return;
      }
      try {
        const certs = await decodeX509Certificates(inp.value);
        lastCerts = certs;
        errEl.hidden = true;
        outEl.innerHTML = certs.map((c) => renderCertCard(c, certs.length)).join('');
      } catch (e) {
        errEl.textContent = e.message;
        errEl.hidden = false;
        outEl.innerHTML = '';
        lastCerts = [];
      }
    }

    inp.addEventListener('input', update);
    container.querySelector('#x509-sample-std').addEventListener('click', () => {
      inp.value = SAMPLE_X509_CERT;
      inp.dispatchEvent(new Event('input', { bubbles: true }));
    });
    container.querySelector('#x509-sample-mtc-landmark').addEventListener('click', () => {
      inp.value = SAMPLE_MTC_LANDMARK;
      inp.dispatchEvent(new Event('input', { bubbles: true }));
    });
    container.querySelector('#x509-sample-mtc-standalone').addEventListener('click', () => {
      inp.value = SAMPLE_MTC_STANDALONE;
      inp.dispatchEvent(new Event('input', { bubbles: true }));
    });
    container.querySelector('#x509-clear').addEventListener('click', () => {
      inp.value = '';
      inp.dispatchEvent(new Event('input', { bubbles: true }));
      inp.focus();
    });
    container.querySelector('#x509-copy-json').addEventListener('click', () => {
      emitCopy(container, JSON.stringify(lastCerts.length === 1 ? lastCerts[0] : lastCerts, null, 2));
    });
    update();
  },

  'ssh-key-format'(container) {
    container.innerHTML = `
      <div class="stage-header">
        <div>
          <h2>OpenSSH Public Key Inspector &amp; Fingerprint</h2>
          <p>Parse ssh-ed25519, ssh-rsa, and ecdsa-sha2-* public keys to compute exact SHA-256 and MD5 fingerprints.</p>
        </div>
      </div>
      <div class="field">
        <label class="field-label" for="ssh-in">OpenSSH Public Key</label>
        <textarea id="ssh-in" class="textarea mono" spellcheck="false">${esc(SAMPLE_ED25519)}</textarea>
      </div>
      <div id="ssh-err" class="error-banner" hidden></div>
      <div class="kv-list section-gap" id="ssh-rows"></div>
    `;
    const inp = container.querySelector('#ssh-in'), errEl = container.querySelector('#ssh-err'), rowsEl = container.querySelector('#ssh-rows');
    function update() {
      try {
        const r = K.inspectOpenSshKey(inp.value);
        errEl.hidden = true;
        rowsEl.innerHTML = [
          kvRow('SHA-256 Fingerprint', r.sha256Fingerprint),
          kvRow('MD5 Fingerprint (Legacy)', r.md5Fingerprint),
          kvRow('Key Type', r.keyType),
          kvRow('Key Size / Curve', r.keyBits),
          kvRow('Comment', r.comment),
          kvRow('Wire Blob Size', r.blobLength),
        ].join('');
      } catch (e) { errEl.textContent = e.message; errEl.hidden = false; rowsEl.innerHTML = ''; }
    }
    inp.addEventListener('input', update);
    update();
  },
};

export function renderCryptoTokensConverter(converterId, container) {
  const fn = VIEWS[converterId] || VIEWS['sha-hash'];
  return fn(container) || null;
}
