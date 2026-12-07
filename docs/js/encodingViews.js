/**
 * Interactive UI views for all 15 Encoding, Escaping & Ciphers converters.
 */

import * as E from './encodingEngine.js';
import { esc, kvRow, mountSplitConverter } from './uiHelpers.js';

function bytesInputHelper(value, mode) {
  return mode === 'hex' ? E.hexToBytes(value) : E.utf8ToBytes(value);
}

function bytesOutputHelper(bytes, mode) {
  return mode === 'hex' ? E.bytesToHex(bytes, ' ') : E.bytesToUtf8(bytes);
}

const VIEWS = {
  base64(container) {
    return mountSplitConverter(container, {
      title: 'Text / Bytes ↔ Base64 & Base64URL',
      description: 'UTF-8 safe Base64 and RFC 4648 URL-safe Base64 encoding and decoding.',
      leftLabel: 'Plain Text / Hex Bytes',
      rightLabel: 'Base64 Output',
      initialLeft: 'Hello, converters.dev! 🚀',
      optionsHtml: `
        <div class="toolbar-group">
          <select id="b64-inmode" class="select" style="width:140px;height:32px;font-size:0.82rem">
            <option value="utf8" selected>UTF-8 Text</option>
            <option value="hex">Hex Bytes</option>
          </select>
          <label class="check-label"><input type="checkbox" id="b64-urlsafe" /> Base64URL (- and _)</label>
          <label class="check-label"><input type="checkbox" id="b64-pad" checked /> Include = padding</label>
        </div>
      `,
      presets: [
        { label: 'Hello UTF-8', value: 'Hello, converters.dev! 🚀' },
        { label: 'JWT Header JSON', value: '{"alg":"HS256","typ":"JWT"}' },
        { label: 'Basic Auth', value: 'alice:s3cr3t-p@ss' },
      ],
      forward(val, { container }) {
        const inMode = container.querySelector('#b64-inmode').value;
        const urlSafe = container.querySelector('#b64-urlsafe').checked;
        const padding = container.querySelector('#b64-pad').checked;
        const bytes = bytesInputHelper(val, inMode);
        const out = E.encodeBase64(bytes, { urlSafe, padding });
        return {
          output: out,
          extraHtml: `<div class="stat-row"><span class="stat-pill">Input: <strong>${bytes.length} B</strong></span><span class="stat-pill">Encoded: <strong>${out.length} chars</strong></span><span class="stat-pill">Hex: <strong>${esc(E.bytesToHex(bytes).slice(0, 60))}${bytes.length > 20 ? '…' : ''}</strong></span></div>`,
        };
      },
      backward(val, { container }) {
        const inMode = container.querySelector('#b64-inmode').value;
        const bytes = E.decodeBase64(val);
        return bytesOutputHelper(bytes, inMode);
      },
    });
  },

  base32(container) {
    return mountSplitConverter(container, {
      title: 'Text / Bytes ↔ Base32 & Crockford Base32',
      description: 'RFC 4648 standard Base32 (used in TOTP secrets), Base32hex, and Crockford Base32.',
      leftLabel: 'Plain Text',
      rightLabel: 'Base32',
      initialLeft: 'converters.dev',
      optionsHtml: `
        <div class="toolbar-group">
          <select id="b32-var" class="select" style="width:185px;height:32px;font-size:0.82rem">
            <option value="rfc4648" selected>RFC 4648 Standard</option>
            <option value="hex">RFC 4648 Base32hex</option>
            <option value="crockford">Crockford Base32</option>
          </select>
          <label class="check-label"><input type="checkbox" id="b32-pad" checked /> Padding (=)</label>
        </div>
      `,
      forward(val, { container }) {
        const variant = container.querySelector('#b32-var').value;
        const padding = container.querySelector('#b32-pad').checked;
        return E.encodeBase32(E.utf8ToBytes(val), { variant, padding });
      },
      backward(val, { container }) {
        const variant = container.querySelector('#b32-var').value;
        return E.bytesToUtf8(E.decodeBase32(val, variant));
      },
    });
  },

  base58(container) {
    return mountSplitConverter(container, {
      title: 'Text / Bytes ↔ Base58 & Base58Check',
      description: 'Ambiguity-free Base58 encoding (Bitcoin / IPFS) with optional double-SHA-256 Base58Check.',
      leftLabel: 'Text / Hex Bytes',
      rightLabel: 'Base58',
      initialLeft: 'Hello Base58!',
      optionsHtml: `
        <div class="toolbar-group">
          <select id="b58-mode" class="select" style="width:140px;height:32px;font-size:0.82rem">
            <option value="utf8" selected>UTF-8 Text</option>
            <option value="hex">Hex Bytes</option>
          </select>
          <label class="check-label"><input type="checkbox" id="b58-check" /> Base58Check (4-byte double-SHA256)</label>
        </div>
      `,
      forward(val, { container }) {
        const mode = container.querySelector('#b58-mode').value;
        const check = container.querySelector('#b58-check').checked;
        return E.encodeBase58(bytesInputHelper(val, mode), { check });
      },
      backward(val, { container }) {
        const mode = container.querySelector('#b58-mode').value;
        const check = container.querySelector('#b58-check').checked;
        return bytesOutputHelper(E.decodeBase58(val, { check }), mode);
      },
    });
  },

  base85(container) {
    return mountSplitConverter(container, {
      title: 'Text / Bytes ↔ Base85 / Ascii85 / Z85',
      description: 'Compact 4:5 binary-to-ASCII encodings including Adobe Ascii85 and ZeroMQ Z85.',
      leftLabel: 'Plain Text',
      rightLabel: 'Base85',
      initialLeft: 'Man is distinguished, not only by his reason.',
      optionsHtml: `
        <div class="toolbar-group">
          <select id="b85-var" class="select" style="width:200px;height:32px;font-size:0.82rem">
            <option value="ascii85" selected>Ascii85 (Raw)</option>
            <option value="ascii85-wrapped">Ascii85 (&lt;~…~&gt;)</option>
            <option value="z85">ZeroMQ Z85</option>
          </select>
        </div>
      `,
      forward(val, { container }) {
        return E.encodeBase85(E.utf8ToBytes(val), container.querySelector('#b85-var').value);
      },
      backward(val, { container }) {
        return E.bytesToUtf8(E.decodeBase85(val, container.querySelector('#b85-var').value));
      },
    });
  },

  'url-encode'(container) {
    return mountSplitConverter(container, {
      title: 'Text ↔ URL / Percent Encoding',
      description: 'Encode or decode URI components, full URIs, and application/x-www-form-urlencoded strings.',
      leftLabel: 'Decoded Text / URL',
      rightLabel: 'Percent-Encoded',
      initialLeft: 'https://converters.dev/search?q=date & time&lang=en-US',
      optionsHtml: `
        <div class="toolbar-group">
          <select id="url-mode" class="select" style="width:230px;height:32px;font-size:0.82rem">
            <option value="component" selected>encodeURIComponent (strict)</option>
            <option value="uri">encodeURI (preserve URL structure)</option>
            <option value="form">Form URL-encoded (+ for space)</option>
          </select>
        </div>
      `,
      forward(val, { container }) {
        return E.encodeUrlText(val, container.querySelector('#url-mode').value);
      },
      backward(val, { container }) {
        return E.decodeUrlText(val, container.querySelector('#url-mode').value);
      },
    });
  },

  'html-entities'(container) {
    return mountSplitConverter(container, {
      title: 'Text ↔ HTML Entities',
      description: 'Convert special and non-ASCII characters to named, decimal, or hex HTML entities.',
      leftLabel: 'Plain Text / HTML',
      rightLabel: 'HTML Entities',
      initialLeft: '<a href="https://converters.dev">5 € & © 2026 — "Fast"</a>',
      optionsHtml: `
        <div class="toolbar-group">
          <select id="ent-mode" class="select" style="width:190px;height:32px;font-size:0.82rem">
            <option value="named" selected>Named (&amp;copy;, &amp;lt;)</option>
            <option value="decimal">Decimal (&amp;#169;)</option>
            <option value="hex">Hexadecimal (&amp;#xA9;)</option>
          </select>
        </div>
      `,
      forward(val, { container }) {
        return E.encodeHtmlEntities(val, container.querySelector('#ent-mode').value);
      },
      backward(val) {
        return E.decodeHtmlEntities(val);
      },
    });
  },

  'unicode-codepoints'(container) {
    container.innerHTML = `
      <div class="stage-header">
        <div>
          <h2>Text ↔ Unicode Code Points &amp; UTF Bytes</h2>
          <p>Inspect code points, JavaScript/CSS escapes, and UTF-8 / UTF-16 / UTF-32 byte encodings, or decode code points back to text.</p>
        </div>
      </div>
      <div class="form-grid">
        <div class="field">
          <label class="field-label" for="uni-text">Unicode Text</label>
          <input id="uni-text" class="input input-lg" type="text" value="Café 🚀 日本語" />
        </div>
        <div class="field">
          <label class="field-label" for="uni-cp">Code Points (edit to decode)</label>
          <input id="uni-cp" class="input input-lg mono" type="text" />
        </div>
      </div>
      <div id="uni-error" class="error-banner" hidden></div>
      <div class="kv-list section-gap" id="uni-rows"></div>
    `;

    const textEl = container.querySelector('#uni-text');
    const cpEl = container.querySelector('#uni-cp');
    const errEl = container.querySelector('#uni-error');
    const rowsEl = container.querySelector('#uni-rows');

    function syncFromText(skipCp = false) {
      const info = E.inspectUnicode(textEl.value);
      errEl.hidden = true;
      if (!skipCp) cpEl.value = info.codePoints;
      rowsEl.innerHTML = [
        kvRow('Code Points', info.codePoints),
        kvRow('JS / JSON Escapes', info.jsEscapes),
        kvRow('CSS Escapes', info.cssEscapes),
        kvRow('UTF-8 Bytes (Hex)', info.utf8Hex),
        kvRow('UTF-16 Code Units (Hex)', info.utf16Hex),
        kvRow('UTF-32 (Hex)', info.utf32Hex),
        kvRow('Lengths', `${info.charCount} code points · ${info.utf16CodeUnits} UTF-16 units · ${info.utf8Bytes} UTF-8 bytes`, String(info.utf8Bytes)),
      ].join('');
    }

    textEl.addEventListener('input', () => syncFromText(false));
    cpEl.addEventListener('input', () => {
      try {
        textEl.value = E.decodeCodePoints(cpEl.value);
        syncFromText(true);
      } catch (err) {
        errEl.textContent = err.message;
        errEl.hidden = false;
      }
    });
    syncFromText(false);
  },

  'text-radix'(container) {
    return mountSplitConverter(container, {
      title: 'Text ↔ ASCII / Binary / Octal / Decimal / Hex',
      description: 'Convert UTF-8 text to space-separated byte values in Binary, Octal, Decimal, or Hexadecimal.',
      leftLabel: 'Plain Text',
      rightLabel: 'Encoded Bytes',
      initialLeft: 'converters.dev',
      optionsHtml: `
        <div class="toolbar-group">
          <select id="tr-base" class="select" style="width:170px;height:32px;font-size:0.82rem">
            <option value="16" selected>Hexadecimal (Base 16)</option>
            <option value="2">Binary (Base 2)</option>
            <option value="10">Decimal (Base 10)</option>
            <option value="8">Octal (Base 8)</option>
          </select>
          <select id="tr-sep" class="select" style="width:140px;height:32px;font-size:0.82rem">
            <option value=" " selected>Space separated</option>
            <option value="">No separator</option>
            <option value=":">Colon (:)</option>
            <option value=", ">Comma (, )</option>
          </select>
        </div>
      `,
      forward(val, { container }) {
        const base = Number(container.querySelector('#tr-base').value);
        const sep = container.querySelector('#tr-sep').value;
        return E.textToRadix(val, base, sep);
      },
      backward(val, { container }) {
        const base = Number(container.querySelector('#tr-base').value);
        return E.radixToText(val, base);
      },
    });
  },

  punycode(container) {
    return mountSplitConverter(container, {
      title: 'Text ↔ Punycode (IDNA Domains)',
      description: 'Full RFC 3492 Punycode encoder/decoder for Internationalized Domain Names (xn-- labels).',
      leftLabel: 'Unicode Domain',
      rightLabel: 'ASCII Punycode (IDNA)',
      initialLeft: 'münchen.de\ncafé.example.org\n日本語.jp',
      presets: [
        { label: 'münchen.de', value: 'münchen.de' },
        { label: 'bücher.example', value: 'bücher.example' },
        { label: 'россия.рф', value: 'россия.рф' },
      ],
      forward(val) {
        return val.split('\n').map((line) => (line.trim() ? E.domainToASCII(line) : '')).join('\n');
      },
      backward(val) {
        return val.split('\n').map((line) => (line.trim() ? E.domainToUnicode(line) : '')).join('\n');
      },
    });
  },

  'quoted-printable'(container) {
    return mountSplitConverter(container, {
      title: 'Text ↔ Quoted-Printable & MIME Headers',
      description: 'RFC 2045 email Quoted-Printable body and RFC 2047 UTF-8 MIME header encoding.',
      leftLabel: 'Plain Text',
      rightLabel: 'Quoted-Printable / MIME',
      initialLeft: 'Résumé for José — 100% ready = great!',
      optionsHtml: `
        <label class="check-label"><input type="checkbox" id="qp-mime" /> Wrap as RFC 2047 MIME Header (=?UTF-8?Q?…?=)</label>
      `,
      forward(val, { container }) {
        return E.encodeQuotedPrintable(val, { mimeHeader: container.querySelector('#qp-mime').checked });
      },
      backward(val) {
        return E.decodeQuotedPrintable(val);
      },
    });
  },

  'string-escape'(container) {
    return mountSplitConverter(container, {
      title: 'String Escaper / Unescaper',
      description: 'Escape and unescape string literals for JSON, JavaScript, Go, Java, Python, SQL, POSIX Shell, and XML.',
      leftLabel: 'Raw Text',
      rightLabel: 'Escaped Literal',
      initialLeft: `Line 1: "Hello"\nLine 2: It's 100% browser-native\t✓`,
      optionsHtml: `
        <select id="esc-lang" class="select" style="width:200px;height:32px;font-size:0.82rem">
          <option value="json" selected>JSON String</option>
          <option value="js">JavaScript Literal</option>
          <option value="go">Go String ("...")</option>
          <option value="java">Java String ("...")</option>
          <option value="python">Python String</option>
          <option value="sql">SQL Single-Quoted</option>
          <option value="shell">POSIX Shell Quoted</option>
          <option value="xml">XML Escaped</option>
        </select>
      `,
      forward(val, { container }) {
        return E.escapeString(val, container.querySelector('#esc-lang').value);
      },
      backward(val, { container }) {
        return E.unescapeString(val, container.querySelector('#esc-lang').value);
      },
    });
  },

  morse(container) {
    let audioCtx = null;
    const cleanup = () => {
      if (audioCtx) {
        audioCtx.close().catch(() => {});
        audioCtx = null;
      }
    };

    const innerCleanup = mountSplitConverter(container, {
      title: 'Text ↔ Morse Code (with Web Audio)',
      description: 'International Morse Code translator with built-in Web Audio API tone playback.',
      leftLabel: 'Plain Text',
      rightLabel: 'Morse Code (. and -)',
      initialLeft: 'SOS CONVERTERS DEV',
      optionsHtml: `
        <div class="toolbar-group">
          <button type="button" class="btn btn-sm btn-primary" id="morse-play">▶ Play Audio</button>
          <button type="button" class="btn btn-sm" id="morse-stop">■ Stop</button>
          <label class="check-label">Speed (WPM): <input id="morse-wpm" type="number" class="input mono" min="5" max="40" value="18" style="width:70px;height:30px" /></label>
        </div>
      `,
      forward: (val) => E.textToMorse(val),
      backward: (val) => E.morseToText(val),
      onMount({ container, rightEl }) {
        container.querySelector('#morse-stop').addEventListener('click', cleanup);
        container.querySelector('#morse-play').addEventListener('click', () => {
          cleanup();
          const code = rightEl.value.trim();
          if (!code) return;
          const AudioCtor = window.AudioContext || window.webkitAudioContext;
          if (!AudioCtor) return;
          audioCtx = new AudioCtor();
          const wpm = Math.max(5, Math.min(40, Number(container.querySelector('#morse-wpm').value) || 18));
          const dot = 1.2 / wpm;
          let t = audioCtx.currentTime + 0.05;
          const osc = audioCtx.createOscillator();
          const gain = audioCtx.createGain();
          osc.frequency.value = 660;
          gain.gain.setValueAtTime(0, t);
          osc.connect(gain);
          gain.connect(audioCtx.destination);
          osc.start(t);

          for (const ch of code) {
            if (ch === '.') {
              gain.gain.setValueAtTime(0.2, t);
              t += dot;
              gain.gain.setValueAtTime(0, t);
              t += dot;
            } else if (ch === '-') {
              gain.gain.setValueAtTime(0.2, t);
              t += dot * 3;
              gain.gain.setValueAtTime(0, t);
              t += dot;
            } else if (ch === ' ') {
              t += dot * 2;
            } else if (ch === '/') {
              t += dot * 4;
            }
          }
          osc.stop(t + 0.05);
        });
      },
    });

    return () => {
      cleanup();
      if (innerCleanup) innerCleanup();
    };
  },

  'nato-phonetic'(container) {
    return mountSplitConverter(container, {
      title: 'Text ↔ NATO Phonetic Alphabet',
      description: 'Spell callsigns, confirmation codes, and identifiers using the ICAO / NATO phonetic alphabet.',
      leftLabel: 'Text',
      rightLabel: 'NATO Phonetic',
      initialLeft: 'CONVERTERS 2026',
      forward: (val) => E.textToNato(val),
      backward: (val) => E.natoToText(val),
    });
  },

  braille(container) {
    return mountSplitConverter(container, {
      title: 'Text ↔ Unicode Braille Patterns',
      description: 'Bidirectional Grade 1 English Braille using Unicode Braille Patterns (U+2800–U+28FF).',
      leftLabel: 'Plain Text',
      rightLabel: 'Unicode Braille',
      initialLeft: 'Hello World 2026!',
      forward: (val) => E.textToBraille(val),
      backward: (val) => E.brailleToText(val),
    });
  },

  'classical-ciphers'(container) {
    return mountSplitConverter(container, {
      title: 'ROT13 / Caesar / Vigenère / Atbash Ciphers',
      description: 'Classic substitution and polyalphabetic ciphers, including a full 25-shift Caesar brute-force table.',
      leftLabel: 'Plaintext',
      rightLabel: 'Ciphertext',
      initialLeft: 'The quick brown fox jumps over 13 lazy dogs.',
      optionsHtml: `
        <div class="toolbar-group">
          <select id="cip-type" class="select" style="width:165px;height:32px;font-size:0.82rem">
            <option value="rot13" selected>ROT13</option>
            <option value="caesar">Caesar Shift</option>
            <option value="vigenere">Vigenère Cipher</option>
            <option value="atbash">Atbash (A↔Z)</option>
          </select>
          <input id="cip-shift" class="input mono" type="number" min="1" max="25" value="3" style="width:74px;height:32px" title="Caesar shift" hidden />
          <input id="cip-key" class="input mono" type="text" value="CONVERTERS" placeholder="Key" style="width:150px;height:32px" title="Vigenère key" hidden />
        </div>
      `,
      forward(val, { container }) {
        const type = container.querySelector('#cip-type').value;
        const shiftEl = container.querySelector('#cip-shift');
        const keyEl = container.querySelector('#cip-key');
        shiftEl.hidden = type !== 'caesar';
        keyEl.hidden = type !== 'vigenere';

        let output = '';
        let extraHtml = '';
        if (type === 'rot13') output = E.caesarCipher(val, 13);
        else if (type === 'caesar') {
          const s = Number(shiftEl.value) || 0;
          output = E.caesarCipher(val, s);
          const preview = val.slice(0, 70);
          extraHtml = `
            <h3 class="section-label">All 25 Caesar Shifts (Brute-Force)</h3>
            <div class="kv-list" style="max-height:240px;overflow-y:auto">
              ${Array.from({ length: 25 }, (_, i) => kvRow(`ROT+${i + 1}`, E.caesarCipher(preview, i + 1))).join('')}
            </div>`;
        } else if (type === 'vigenere') {
          output = E.vigenereCipher(val, keyEl.value, false);
        } else {
          output = E.atbashCipher(val);
        }
        return { output, extraHtml };
      },
      backward(val, { container }) {
        const type = container.querySelector('#cip-type').value;
        if (type === 'rot13') return E.caesarCipher(val, 13);
        if (type === 'caesar') return E.caesarCipher(val, -(Number(container.querySelector('#cip-shift').value) || 0));
        if (type === 'vigenere') return E.vigenereCipher(val, container.querySelector('#cip-key').value, true);
        return E.atbashCipher(val);
      },
    });
  },
};

export function renderEncodingConverter(converterId, container) {
  const fn = VIEWS[converterId] || VIEWS.base64;
  return fn(container) || null;
}
