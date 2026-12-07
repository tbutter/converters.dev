/**
 * Interactive UI views for all 12 Networking, Identifiers & System converters.
 */

import * as N from './networkingEngine.js';
import { emitCopy, esc, kvRow, mountSplitConverter } from './uiHelpers.js';

const VIEWS = {
  'ipv4-formats'(container) {
    container.innerHTML = `
      <div class="stage-header">
        <div>
          <h2>IPv4 ↔ Binary / Hex / 32-Bit Integer</h2>
          <p>Enter a dotted IPv4 address (192.168.1.1), hex (0xC0A80101), or 32-bit unsigned integer.</p>
        </div>
      </div>
      <div class="field">
        <label class="field-label" for="v4-in">IPv4 Address / Hex / Integer</label>
        <input id="v4-in" class="input input-lg mono" type="text" value="192.168.1.1" spellcheck="false" />
      </div>
      <div class="preset-row">
        <button type="button" class="preset-btn" data-v4="192.168.1.1">192.168.1.1 (Private)</button>
        <button type="button" class="preset-btn" data-v4="127.0.0.1">127.0.0.1 (Loopback)</button>
        <button type="button" class="preset-btn" data-v4="1.1.1.1">1.1.1.1 (Cloudflare)</button>
        <button type="button" class="preset-btn" data-v4="0x08080808">0x08080808 (8.8.8.8)</button>
      </div>
      <div id="v4-err" class="error-banner" hidden></div>
      <div class="kv-list section-gap" id="v4-rows"></div>
    `;
    const inp = container.querySelector('#v4-in'), errEl = container.querySelector('#v4-err'), rowsEl = container.querySelector('#v4-rows');
    function update() {
      try {
        const r = N.inspectIpv4(inp.value);
        errEl.hidden = true;
        rowsEl.innerHTML = [
          kvRow('Dotted Decimal', r.dotted),
          kvRow('32-Bit Integer', r.integer),
          kvRow('Hexadecimal', r.hex),
          kvRow('Binary (Octets)', r.binDotted),
          kvRow('Binary (32-bit)', r.binCompact),
          kvRow('IPv4-Mapped IPv6', r.mappedV6),
          kvRow('Reverse DNS (PTR)', r.reverseDns),
          kvRow('Class & Scope', `${r.ipClass} · ${r.scope}`),
        ].join('');
      } catch (e) { errEl.textContent = e.message; errEl.hidden = false; rowsEl.innerHTML = ''; }
    }
    inp.addEventListener('input', update);
    container.querySelectorAll('[data-v4]').forEach((b) => b.addEventListener('click', () => { inp.value = b.dataset.v4; update(); }));
    update();
  },

  'ipv6-formats'(container) {
    container.innerHTML = `
      <div class="stage-header">
        <div>
          <h2>IPv6 Compress ↔ Expand &amp; IPv4-Mapped</h2>
          <p>Canonical RFC 5952 zero compression, full 32-hex expansion, 128-bit integer, and ip6.arpa reverse DNS.</p>
        </div>
      </div>
      <div class="field">
        <label class="field-label" for="v6-in">IPv6 Address</label>
        <input id="v6-in" class="input input-lg mono" type="text" value="2001:0db8:0000:0000:0000:ff00:0042:8329" spellcheck="false" />
      </div>
      <div class="preset-row">
        <button type="button" class="preset-btn" data-v6="2001:0db8:0000:0000:0000:ff00:0042:8329">2001:db8::ff00:42:8329</button>
        <button type="button" class="preset-btn" data-v6="::1">Loopback (::1)</button>
        <button type="button" class="preset-btn" data-v6="::ffff:192.0.2.128">IPv4-Mapped</button>
        <button type="button" class="preset-btn" data-v6="fe80::1">Link-Local</button>
      </div>
      <div id="v6-err" class="error-banner" hidden></div>
      <div class="kv-list section-gap" id="v6-rows"></div>
    `;
    const inp = container.querySelector('#v6-in'), errEl = container.querySelector('#v6-err'), rowsEl = container.querySelector('#v6-rows');
    function update() {
      try {
        const r = N.inspectIpv6(inp.value);
        errEl.hidden = true;
        const rows = [
          kvRow('Compressed (RFC 5952)', r.compressed),
          kvRow('Expanded (Full)', r.expanded),
          kvRow('128-Bit Integer', r.integer),
          kvRow('Hexadecimal', r.hex),
          kvRow('Reverse DNS (ip6.arpa)', r.reverseDns),
        ];
        if (r.embeddedV4) rows.push(kvRow('Embedded IPv4', r.embeddedV4));
        rowsEl.innerHTML = rows.join('');
      } catch (e) { errEl.textContent = e.message; errEl.hidden = false; rowsEl.innerHTML = ''; }
    }
    inp.addEventListener('input', update);
    container.querySelectorAll('[data-v6]').forEach((b) => b.addEventListener('click', () => { inp.value = b.dataset.v6; update(); }));
    update();
  },

  'cidr-subnet'(container) {
    container.innerHTML = `
      <div class="stage-header">
        <div>
          <h2>CIDR ↔ Subnet Mask / Wildcard / IP Range</h2>
          <p>Compute network address, broadcast address, subnet &amp; wildcard masks, and usable host range from CIDR or IP/netmask.</p>
        </div>
      </div>
      <div class="field">
        <label class="field-label" for="cidr-in">CIDR Block (e.g. 10.24.0.0/16 or 192.168.1.50/255.255.255.0)</label>
        <input id="cidr-in" class="input input-lg mono" type="text" value="192.168.1.0/24" spellcheck="false" />
      </div>
      <div class="preset-row">
        <button type="button" class="preset-btn" data-c="192.168.1.0/24">/24 (254 hosts)</button>
        <button type="button" class="preset-btn" data-c="10.0.0.0/8">/8 (Class A Private)</button>
        <button type="button" class="preset-btn" data-c="172.16.0.0/12">/12 (RFC 1918)</button>
        <button type="button" class="preset-btn" data-c="10.20.30.40/28">/28 (14 hosts)</button>
        <button type="button" class="preset-btn" data-c="10.0.0.0/31">/31 (Point-to-Point)</button>
      </div>
      <div id="cidr-err" class="error-banner" hidden></div>
      <div class="kv-list section-gap" id="cidr-rows"></div>
    `;
    const inp = container.querySelector('#cidr-in'), errEl = container.querySelector('#cidr-err'), rowsEl = container.querySelector('#cidr-rows');
    function update() {
      try {
        const r = N.calculateCidr(inp.value);
        errEl.hidden = true;
        rowsEl.innerHTML = [
          kvRow('Canonical CIDR', r.cidr),
          kvRow('Network Address', r.network),
          kvRow('Broadcast Address', r.broadcast),
          kvRow('Subnet Mask', r.subnetMask),
          kvRow('Wildcard Mask', r.wildcardMask),
          kvRow('Usable Host Range', `${r.firstHost} – ${r.lastHost}`),
          kvRow('Total / Usable Hosts', `${r.totalAddresses.toLocaleString()} total · ${r.usableHosts.toLocaleString()} usable`, String(r.usableHosts)),
          kvRow('Mask (Binary)', r.maskBinary),
        ].join('');
      } catch (e) { errEl.textContent = e.message; errEl.hidden = false; rowsEl.innerHTML = ''; }
    }
    inp.addEventListener('input', update);
    container.querySelectorAll('[data-c]').forEach((b) => b.addEventListener('click', () => { inp.value = b.dataset.c; update(); }));
    update();
  },

  'mac-address'(container) {
    container.innerHTML = `
      <div class="stage-header">
        <div>
          <h2>MAC Address Formatter &amp; EUI-64</h2>
          <p>Convert between colon, hyphen, Cisco dot, and bare hex notations and derive the IPv6 Modified EUI-64 link-local address.</p>
        </div>
      </div>
      <div class="field">
        <label class="field-label" for="mac-in">MAC Address</label>
        <input id="mac-in" class="input input-lg mono" type="text" value="00:1A:2B:3C:4D:5E" spellcheck="false" />
      </div>
      <div id="mac-err" class="error-banner" hidden></div>
      <div class="kv-list section-gap" id="mac-rows"></div>
    `;
    const inp = container.querySelector('#mac-in'), errEl = container.querySelector('#mac-err'), rowsEl = container.querySelector('#mac-rows');
    function update() {
      try {
        const r = N.inspectMac(inp.value);
        errEl.hidden = true;
        rowsEl.innerHTML = [
          kvRow('Colon Uppercase', r.colonUpper),
          kvRow('Colon Lowercase', r.colonLower),
          kvRow('Hyphenated (Windows)', r.hyphen),
          kvRow('Cisco Dot Notation', r.cisco),
          kvRow('Bare Hex', r.bare),
          kvRow('OUI (Vendor) / NIC', `${r.oui}  ·  ${r.nic}`, r.oui),
          kvRow('Address Type', r.type),
          kvRow('IPv6 EUI-64 Link-Local', r.eui64LinkLocal),
        ].join('');
      } catch (e) { errEl.textContent = e.message; errEl.hidden = false; rowsEl.innerHTML = ''; }
    }
    inp.addEventListener('input', update);
    update();
  },

  chmod(container) {
    container.innerHTML = `
      <div class="stage-header">
        <div>
          <h2>Unix Permissions: Symbolic ↔ Octal</h2>
          <p>Toggle permission checkboxes or type octal (755) / symbolic (rwxr-xr-x) strings — includes setuid, setgid, and sticky bits.</p>
        </div>
      </div>
      <div class="form-grid">
        <div class="field"><label class="field-label" for="ch-oct">Octal (e.g. 755 or 4755)</label><input id="ch-oct" class="input input-lg mono" type="text" value="755" /></div>
        <div class="field"><label class="field-label" for="ch-sym">Symbolic (e.g. rwxr-xr-x)</label><input id="ch-sym" class="input input-lg mono" type="text" value="rwxr-xr-x" /></div>
      </div>
      <div class="perm-grid section-gap">
        <div class="perm-card">
          <h4>Owner (u)</h4>
          <label class="check-label"><input type="checkbox" data-bit="ur" /> Read (4)</label>
          <label class="check-label"><input type="checkbox" data-bit="uw" /> Write (2)</label>
          <label class="check-label"><input type="checkbox" data-bit="ux" /> Execute (1)</label>
          <label class="check-label"><input type="checkbox" data-bit="suid" /> Setuid (4000)</label>
        </div>
        <div class="perm-card">
          <h4>Group (g)</h4>
          <label class="check-label"><input type="checkbox" data-bit="gr" /> Read (4)</label>
          <label class="check-label"><input type="checkbox" data-bit="gw" /> Write (2)</label>
          <label class="check-label"><input type="checkbox" data-bit="gx" /> Execute (1)</label>
          <label class="check-label"><input type="checkbox" data-bit="sgid" /> Setgid (2000)</label>
        </div>
        <div class="perm-card">
          <h4>Other (o)</h4>
          <label class="check-label"><input type="checkbox" data-bit="or" /> Read (4)</label>
          <label class="check-label"><input type="checkbox" data-bit="ow" /> Write (2)</label>
          <label class="check-label"><input type="checkbox" data-bit="ox" /> Execute (1)</label>
          <label class="check-label"><input type="checkbox" data-bit="sticky" /> Sticky (1000)</label>
        </div>
      </div>
      <div id="ch-err" class="error-banner" hidden></div>
      <div class="kv-list section-gap" id="ch-rows"></div>
    `;
    const octEl = container.querySelector('#ch-oct'), symEl = container.querySelector('#ch-sym');
    const errEl = container.querySelector('#ch-err'), rowsEl = container.querySelector('#ch-rows');
    const cbs = new Map([...container.querySelectorAll('[data-bit]')].map((el) => [el.dataset.bit, el]));

    function applyOctal(oct, skip = null) {
      try {
        const r = N.octalToChmod(oct);
        errEl.hidden = true;
        if (skip !== 'oct') octEl.value = r.octal4.startsWith('0') ? r.octal3 : r.octal4;
        if (skip !== 'sym') symEl.value = r.symbolic;
        for (const [k, v] of Object.entries(r.bits)) cbs.get(k).checked = v;
        rowsEl.innerHTML = [
          kvRow('Command', r.command),
          kvRow('ls -l Format', r.lsStyle),
          kvRow('4-Digit Octal', r.octal4),
        ].join('');
      } catch (e) { errEl.textContent = e.message; errEl.hidden = false; }
    }

    octEl.addEventListener('input', () => applyOctal(octEl.value, 'oct'));
    symEl.addEventListener('input', () => {
      try { applyOctal(N.symbolicToOctal(symEl.value), 'sym'); }
      catch (e) { errEl.textContent = e.message; errEl.hidden = false; }
    });
    for (const cb of cbs.values()) {
      cb.addEventListener('change', () => {
        const sp = (cbs.get('suid').checked ? 4 : 0) + (cbs.get('sgid').checked ? 2 : 0) + (cbs.get('sticky').checked ? 1 : 0);
        const u = (cbs.get('ur').checked ? 4 : 0) + (cbs.get('uw').checked ? 2 : 0) + (cbs.get('ux').checked ? 1 : 0);
        const g = (cbs.get('gr').checked ? 4 : 0) + (cbs.get('gw').checked ? 2 : 0) + (cbs.get('gx').checked ? 1 : 0);
        const o = (cbs.get('or').checked ? 4 : 0) + (cbs.get('ow').checked ? 2 : 0) + (cbs.get('ox').checked ? 1 : 0);
        applyOctal(`${sp}${u}${g}${o}`);
      });
    }
    applyOctal('755');
  },

  endianness(container) {
    container.innerHTML = `
      <div class="stage-header">
        <div>
          <h2>Byte Order / Endianness Converter</h2>
          <p>Reverse byte order between Big-Endian (network order) and Little-Endian (x86/ARM) across 16/32/64-bit words or full buffers.</p>
        </div>
      </div>
      <div class="form-grid">
        <div class="field"><label class="field-label" for="end-hex">Hex Bytes</label><input id="end-hex" class="input input-lg mono" type="text" value="12 34 56 78" spellcheck="false" /></div>
        <div class="field">
          <label class="field-label" for="end-word">Swap Word Size</label>
          <select id="end-word" class="select input-lg">
            <option value="0" selected>Full Buffer</option>
            <option value="2">16-bit Words (2 bytes)</option>
            <option value="4">32-bit Words (4 bytes)</option>
            <option value="8">64-bit Words (8 bytes)</option>
          </select>
        </div>
      </div>
      <div id="end-err" class="error-banner" hidden></div>
      <div class="kv-list section-gap" id="end-rows"></div>
    `;
    const inp = container.querySelector('#end-hex'), wSel = container.querySelector('#end-word');
    const errEl = container.querySelector('#end-err'), rowsEl = container.querySelector('#end-rows');
    function update() {
      try {
        const r = N.swapEndianness(inp.value, Number(wSel.value));
        errEl.hidden = true;
        rowsEl.innerHTML = [
          kvRow('Original Bytes', r.originalSpaced),
          kvRow('Byte-Swapped (Spaced)', r.swappedSpaced),
          kvRow('Byte-Swapped (Hex)', r.swappedHex),
          kvRow('Big-Endian Unsigned Int', r.bigEndianUint),
          kvRow('Little-Endian Unsigned Int', r.littleEndianUint),
        ].join('');
      } catch (e) { errEl.textContent = e.message; errEl.hidden = false; rowsEl.innerHTML = ''; }
    }
    inp.addEventListener('input', update);
    wSel.addEventListener('change', update);
    update();
  },

  'uuid-formats'(container) {
    container.innerHTML = `
      <div class="stage-header">
        <div>
          <h2>UUID Format Converter</h2>
          <p>Paste a UUID as hyphenated, compact hex, URN, Base64, or 128-bit integer to convert between all representations.</p>
        </div>
        <button type="button" class="btn btn-sm btn-primary" id="uuid-gen">Generate UUIDv4</button>
      </div>
      <div class="field">
        <label class="field-label" for="uuid-in">UUID Input (Hex / URN / Base64 / Integer)</label>
        <input id="uuid-in" class="input input-lg mono" type="text" value="${N.generateUuidV4()}" spellcheck="false" />
      </div>
      <div id="uuid-err" class="error-banner" hidden></div>
      <div class="kv-list section-gap" id="uuid-rows"></div>
    `;
    const inp = container.querySelector('#uuid-in'), errEl = container.querySelector('#uuid-err'), rowsEl = container.querySelector('#uuid-rows');
    function update() {
      try {
        const r = N.inspectUuid(inp.value);
        errEl.hidden = true;
        rowsEl.innerHTML = [
          kvRow('Standard Hyphenated', r.hyphenated),
          kvRow('Uppercase', r.uppercase),
          kvRow('Compact (32 hex)', r.compact),
          kvRow('URN', r.urn),
          kvRow('Microsoft Braced GUID', r.braced),
          kvRow('Base64 (16 bytes)', r.base64),
          kvRow('Base64URL (22 chars)', r.base64Url),
          kvRow('128-Bit Integer', r.integer),
          kvRow('Version & Variant', `${r.version} · ${r.variant}`),
        ].join('');
      } catch (e) { errEl.textContent = e.message; errEl.hidden = false; rowsEl.innerHTML = ''; }
    }
    inp.addEventListener('input', update);
    container.querySelector('#uuid-gen').addEventListener('click', () => { inp.value = N.generateUuidV4(); update(); });
    update();
  },

  'phone-e164'(container) {
    container.innerHTML = `
      <div class="stage-header">
        <div>
          <h2>Phone Number ↔ E.164 / RFC 3966</h2>
          <p>Normalize phone numbers into strict E.164 international format and RFC 3966 tel: URIs.</p>
        </div>
      </div>
      <div class="form-grid">
        <div class="field"><label class="field-label" for="ph-in">Phone Number</label><input id="ph-in" class="input input-lg mono" type="text" value="(415) 555-2671" /></div>
        <div class="field">
          <label class="field-label" for="ph-cc">Default Country Calling Code</label>
          <select id="ph-cc" class="select input-lg">
            <option value="1" selected>+1 (US / Canada)</option>
            <option value="44">+44 (United Kingdom)</option>
            <option value="49">+49 (Germany)</option>
            <option value="33">+33 (France)</option>
            <option value="81">+81 (Japan)</option>
            <option value="61">+61 (Australia)</option>
            <option value="91">+91 (India)</option>
          </select>
        </div>
      </div>
      <div id="ph-err" class="error-banner" hidden></div>
      <div class="kv-list section-gap" id="ph-rows"></div>
    `;
    const inp = container.querySelector('#ph-in'), ccEl = container.querySelector('#ph-cc');
    const errEl = container.querySelector('#ph-err'), rowsEl = container.querySelector('#ph-rows');
    function update() {
      try {
        const r = N.formatPhoneE164(inp.value, ccEl.value);
        errEl.hidden = true;
        rowsEl.innerHTML = [
          kvRow('E.164 Format', r.e164),
          kvRow('RFC 3966 URI', r.rfc3966),
          kvRow('International Readable', r.international),
          kvRow('National', r.national),
          kvRow('Digits Only', r.digitsOnly),
        ].join('');
      } catch (e) { errEl.textContent = e.message; errEl.hidden = false; rowsEl.innerHTML = ''; }
    }
    inp.addEventListener('input', update);
    ccEl.addEventListener('change', update);
    update();
  },

  'qr-payload'(container) {
    container.innerHTML = `
      <div class="stage-header">
        <div>
          <h2>QR Payload Builder (Client-Side SVG)</h2>
          <p>Generate crisp vector QR codes locally in your browser for URLs, plain text, or Wi-Fi credentials.</p>
        </div>
        <button type="button" class="btn btn-sm btn-primary" id="qr-copy-svg">Copy SVG Markup</button>
      </div>
      <div class="toolbar">
        <div class="segmented" role="group">
          <button type="button" class="is-active" data-qrmode="text">URL / Text</button>
          <button type="button" data-qrmode="wifi">Wi-Fi Network</button>
        </div>
      </div>
      <div id="qr-text-wrap" class="field">
        <label class="field-label" for="qr-text">Payload (up to 134 bytes)</label>
        <input id="qr-text" class="input input-lg mono" type="text" value="https://converters.dev" />
      </div>
      <div id="qr-wifi-wrap" class="form-grid-3" hidden>
        <div class="field"><label class="field-label" for="qr-ssid">SSID</label><input id="qr-ssid" class="input" type="text" value="StudioWiFi" /></div>
        <div class="field"><label class="field-label" for="qr-pass">Password</label><input id="qr-pass" class="input mono" type="text" value="correcthorse" /></div>
        <div class="field"><label class="field-label" for="qr-sec">Security</label><select id="qr-sec" class="select"><option value="WPA" selected>WPA/WPA2</option><option value="WEP">WEP</option><option value="nopass">Open</option></select></div>
      </div>
      <div id="qr-err" class="error-banner" hidden></div>
      <div class="section-gap" style="display:flex;align-items:flex-start;gap:20px;flex-wrap:wrap">
        <div class="qr-frame" id="qr-preview"></div>
        <div style="flex:1;min-width:240px" class="kv-list" id="qr-meta"></div>
      </div>
    `;
    let mode = 'text', lastSvg = '';
    const textWrap = container.querySelector('#qr-text-wrap'), wifiWrap = container.querySelector('#qr-wifi-wrap');
    const textEl = container.querySelector('#qr-text'), ssidEl = container.querySelector('#qr-ssid');
    const passEl = container.querySelector('#qr-pass'), secEl = container.querySelector('#qr-sec');
    const errEl = container.querySelector('#qr-err'), prevEl = container.querySelector('#qr-preview'), metaEl = container.querySelector('#qr-meta');

    function update() {
      const payload = mode === 'wifi'
        ? `WIFI:T:${secEl.value};S:${ssidEl.value};P:${passEl.value};;`
        : textEl.value;
      try {
        lastSvg = N.generateQrSvg(payload);
        errEl.hidden = true;
        prevEl.innerHTML = lastSvg;
        metaEl.innerHTML = [
          kvRow('Encoded Payload', payload),
          kvRow('Payload Length', `${new TextEncoder().encode(payload).length} bytes`, String(payload.length)),
          kvRow('SVG Data URI', `data:image/svg+xml;utf8,${encodeURIComponent(lastSvg)}`),
        ].join('');
      } catch (e) { errEl.textContent = e.message; errEl.hidden = false; }
    }

    container.querySelectorAll('[data-qrmode]').forEach((b) => {
      b.addEventListener('click', () => {
        mode = b.dataset.qrmode;
        container.querySelectorAll('[data-qrmode]').forEach((x) => x.classList.toggle('is-active', x === b));
        textWrap.hidden = mode !== 'text';
        wifiWrap.hidden = mode !== 'wifi';
        update();
      });
    });
    [textEl, ssidEl, passEl, secEl].forEach((e) => e.addEventListener('input', update));
    container.querySelector('#qr-copy-svg').addEventListener('click', () => emitCopy(container, lastSvg));
    update();
  },

  'vcard-json'(container) {
    return mountSplitConverter(container, {
      title: 'vCard (.vcf text) ↔ JSON',
      description: 'Parse RFC 6350 vCard contact blocks into JSON or generate vCard text from JSON.',
      leftLabel: 'vCard (.vcf)',
      rightLabel: 'JSON',
      initialLeft: `BEGIN:VCARD\nVERSION:3.0\nFN:Ada Lovelace\nORG:Analytical Engine Lab\nEMAIL:ada@converters.dev\nTEL:+14155552671\nEND:VCARD`,
      forward: (val) => (val.trim() ? JSON.stringify(N.parseVcard(val), null, 2) : ''),
      backward: (val) => (val.trim() ? N.jsonToVcard(JSON.parse(val)) : ''),
    });
  },

  'ical-json'(container) {
    return mountSplitConverter(container, {
      title: 'iCalendar (.ics text) ↔ JSON',
      description: 'Parse RFC 5545 VCALENDAR / VEVENT blocks into structured JSON and back.',
      leftLabel: 'iCalendar (.ics)',
      rightLabel: 'JSON',
      initialLeft: `BEGIN:VCALENDAR\nVERSION:2.0\nPRODID:-//converters.dev//EN\nBEGIN:VEVENT\nUID:release-2026@converters.dev\nDTSTART:20261207T150000Z\nDTEND:20261207T160000Z\nSUMMARY:Ship converters.dev\nEND:VEVENT\nEND:VCALENDAR`,
      forward: (val) => (val.trim() ? JSON.stringify(N.parseIcal(val), null, 2) : ''),
      backward: (val) => (val.trim() ? N.jsonToIcal(JSON.parse(val)) : ''),
    });
  },

  'http-status'(container) {
    container.innerHTML = `
      <div class="stage-header">
        <div>
          <h2>HTTP Status Code ↔ Constant &amp; Meaning</h2>
          <p>Search HTTP status codes, RFC reason phrases, and Go / Python / Node / Rust constant names.</p>
        </div>
      </div>
      <div class="field">
        <label class="field-label" for="hs-filter">Search by Code, Name, or Description</label>
        <input id="hs-filter" class="input input-lg" type="search" placeholder="e.g. 429, teapot, redirect, unauthorized…" />
      </div>
      <div class="kv-list section-gap" style="overflow-x:auto">
        <table class="data-table">
          <thead><tr><th>Code</th><th>Reason Phrase</th><th>Go / Standard Constant</th><th>Meaning</th></tr></thead>
          <tbody id="hs-body"></tbody>
        </table>
      </div>
    `;
    const filt = container.querySelector('#hs-filter'), body = container.querySelector('#hs-body');
    function update() {
      const q = filt.value.trim().toLowerCase();
      const rows = N.HTTP_STATUS_CODES.filter(
        ([code, phrase, cat, goConst, desc]) =>
          !q || `${code} ${phrase} ${cat} ${goConst} ${desc}`.toLowerCase().includes(q)
      );
      body.innerHTML = rows
        .map(
          ([code, phrase, cat, goConst, desc]) => `
          <tr>
            <td class="mono" style="font-weight:700">${code}</td>
            <td><strong>${esc(phrase)}</strong><div class="field-hint">${esc(cat)}</div></td>
            <td class="mono">http.${esc(goConst)}</td>
            <td>${esc(desc)}</td>
          </tr>`
        )
        .join('');
    }
    filt.addEventListener('input', update);
    update();
  },
};

export function renderNetworkingConverter(converterId, container) {
  const fn = VIEWS[converterId] || VIEWS['ipv4-formats'];
  return fn(container) || null;
}
