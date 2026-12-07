/**
 * Interactive UI views for all 12 Numbers, Math & Computing converters.
 */

import * as M from './numbersMathEngine.js';
import { esc, kvRow } from './uiHelpers.js';

const VIEWS = {
  radix(container) {
    container.innerHTML = `
      <div class="stage-header">
        <div>
          <h2>Number Base / Radix Converter</h2>
          <p>Arbitrary-precision BigInt base conversion across Binary, Octal, Decimal, Hex, Base36, Base62, and custom radices 2–64.</p>
        </div>
        <span class="badge badge-live">BigInt Precision</span>
      </div>
      <div class="form-grid-3">
        <div class="field">
          <label class="field-label" for="rad-val">Number</label>
          <input id="rad-val" class="input input-lg mono" type="text" value="DEADBEEF" spellcheck="false" />
        </div>
        <div class="field">
          <label class="field-label" for="rad-from">From Base (2–64)</label>
          <input id="rad-from" class="input input-lg mono" type="number" min="2" max="64" value="16" />
        </div>
        <div class="field">
          <label class="field-label" for="rad-to">Custom Target Base (2–64)</label>
          <input id="rad-to" class="input input-lg mono" type="number" min="2" max="64" value="62" />
        </div>
      </div>
      <div class="preset-row">
        <button type="button" class="preset-btn" data-rv="255" data-rb="10">255 (dec)</button>
        <button type="button" class="preset-btn" data-rv="10101010" data-rb="2">10101010 (bin)</button>
        <button type="button" class="preset-btn" data-rv="DEADBEEF" data-rb="16">0xDEADBEEF</button>
        <button type="button" class="preset-btn" data-rv="18446744073709551615" data-rb="10">2⁶⁴ − 1</button>
      </div>
      <div id="rad-err" class="error-banner" hidden></div>
      <div class="kv-list section-gap" id="rad-rows"></div>
    `;
    const valEl = container.querySelector('#rad-val');
    const fromEl = container.querySelector('#rad-from');
    const toEl = container.querySelector('#rad-to');
    const errEl = container.querySelector('#rad-err');
    const rowsEl = container.querySelector('#rad-rows');

    function update() {
      try {
        const fromBase = Math.max(2, Math.min(64, Number(fromEl.value) || 10));
        const toBase = Math.max(2, Math.min(64, Number(toEl.value) || 62));
        const n = M.parseBigIntBase(valEl.value, fromBase);
        errEl.hidden = true;
        rowsEl.innerHTML = [
          kvRow(`Custom Base ${toBase}`, M.formatBigIntBase(n, toBase)),
          kvRow('Binary (Base 2)', M.formatBigIntBase(n, 2)),
          kvRow('Octal (Base 8)', M.formatBigIntBase(n, 8)),
          kvRow('Decimal (Base 10)', M.formatBigIntBase(n, 10)),
          kvRow('Hexadecimal (Base 16)', M.formatBigIntBase(n, 16)),
          kvRow('Base 36', M.formatBigIntBase(n, 36)),
          kvRow('Base 62', M.formatBigIntBase(n, 62)),
        ].join('');
      } catch (err) {
        errEl.textContent = err.message;
        errEl.hidden = false;
        rowsEl.innerHTML = '';
      }
    }
    [valEl, fromEl, toEl].forEach((e) => e.addEventListener('input', update));
    container.querySelectorAll('[data-rv]').forEach((b) =>
      b.addEventListener('click', () => { valEl.value = b.dataset.rv; fromEl.value = b.dataset.rb; update(); })
    );
    update();
  },

  roman(container) {
    container.innerHTML = `
      <div class="stage-header">
        <div>
          <h2>Arabic ↔ Roman Numerals</h2>
          <p>Bidirectional converter for standard Roman numerals (1 to 3999).</p>
        </div>
      </div>
      <div class="form-grid">
        <div class="field"><label class="field-label" for="rom-num">Arabic Integer (1–3999)</label><input id="rom-num" class="input input-lg mono" type="number" min="1" max="3999" value="2026" /></div>
        <div class="field"><label class="field-label" for="rom-str">Roman Numeral</label><input id="rom-str" class="input input-lg mono" type="text" value="MMXXVI" spellcheck="false" /></div>
      </div>
      <div class="preset-row">
        <button type="button" class="preset-btn" data-rn="42">42 (XLII)</button>
        <button type="button" class="preset-btn" data-rn="1999">1999 (MCMXCIX)</button>
        <button type="button" class="preset-btn" data-rn="2026">2026 (MMXXVI)</button>
        <button type="button" class="preset-btn" data-rn="3999">3999 (MMMCMXCIX)</button>
      </div>
      <div id="rom-err" class="error-banner" hidden></div>
    `;
    const numEl = container.querySelector('#rom-num');
    const strEl = container.querySelector('#rom-str');
    const errEl = container.querySelector('#rom-err');

    numEl.addEventListener('input', () => {
      try { strEl.value = M.arabicToRoman(numEl.value); errEl.hidden = true; }
      catch (e) { errEl.textContent = e.message; errEl.hidden = false; }
    });
    strEl.addEventListener('input', () => {
      try { numEl.value = String(M.romanToArabic(strEl.value)); errEl.hidden = true; }
      catch (e) { errEl.textContent = e.message; errEl.hidden = false; }
    });
    container.querySelectorAll('[data-rn]').forEach((b) =>
      b.addEventListener('click', () => { numEl.value = b.dataset.rn; strEl.value = M.arabicToRoman(b.dataset.rn); errEl.hidden = true; })
    );
  },

  'number-words'(container) {
    container.innerHTML = `
      <div class="stage-header">
        <div>
          <h2>Numbers ↔ Words</h2>
          <p>Spell numbers out in English words (including decimals, negatives, and quintillions) or parse English words back to numbers.</p>
        </div>
      </div>
      <div class="form-grid">
        <div class="field"><label class="field-label" for="nw-num">Numeric Value</label><input id="nw-num" class="input input-lg mono" type="text" value="1234567.89" /></div>
        <div class="field"><label class="field-label" for="nw-words">English Words</label><input id="nw-words" class="input input-lg" type="text" /></div>
      </div>
      <div id="nw-err" class="error-banner" hidden></div>
      <div class="callout section-gap" id="nw-callout"></div>
    `;
    const numEl = container.querySelector('#nw-num');
    const wEl = container.querySelector('#nw-words');
    const errEl = container.querySelector('#nw-err');
    const callEl = container.querySelector('#nw-callout');

    function fromNum() {
      try {
        const w = M.numberToWords(numEl.value);
        wEl.value = w;
        callEl.textContent = w.charAt(0).toUpperCase() + w.slice(1);
        errEl.hidden = true;
      } catch (e) { errEl.textContent = e.message; errEl.hidden = false; }
    }
    numEl.addEventListener('input', fromNum);
    wEl.addEventListener('input', () => {
      try {
        const n = M.wordsToNumber(wEl.value);
        numEl.value = String(n);
        callEl.textContent = n.toLocaleString();
        errEl.hidden = true;
      } catch (e) { errEl.textContent = e.message; errEl.hidden = false; }
    });
    fromNum();
  },

  'fraction-decimal'(container) {
    container.innerHTML = `
      <div class="stage-header">
        <div>
          <h2>Decimal ↔ Fraction ↔ Percentage ↔ Ratio</h2>
          <p>Enter any decimal (0.375), fraction (3/8), mixed number (1 3/4), ratio (3:8), or percentage (37.5%).</p>
        </div>
      </div>
      <div class="field">
        <label class="field-label" for="fd-in">Expression</label>
        <input id="fd-in" class="input input-lg mono" type="text" value="0.375" />
      </div>
      <div class="preset-row">
        <button type="button" class="preset-btn" data-fd="0.375">0.375</button>
        <button type="button" class="preset-btn" data-fd="3.14159265">π approx</button>
        <button type="button" class="preset-btn" data-fd="1 3/4">1 3/4</button>
        <button type="button" class="preset-btn" data-fd="62.5%">62.5%</button>
      </div>
      <div id="fd-err" class="error-banner" hidden></div>
      <div class="kv-list section-gap" id="fd-rows"></div>
    `;
    const inp = container.querySelector('#fd-in');
    const errEl = container.querySelector('#fd-err');
    const rowsEl = container.querySelector('#fd-rows');

    function update() {
      try {
        const val = M.parseFractionOrDecimal(inp.value);
        const f = M.decimalToFraction(val);
        errEl.hidden = true;
        rowsEl.innerHTML = [
          kvRow('Decimal', Number(val.toPrecision(10)).toString()),
          kvRow('Reduced Fraction', f.fraction),
          kvRow('Mixed Number', f.mixed),
          kvRow('Percentage', f.percent),
          kvRow('Ratio', f.ratio),
        ].join('');
      } catch (e) { errEl.textContent = e.message; errEl.hidden = false; rowsEl.innerHTML = ''; }
    }
    inp.addEventListener('input', update);
    container.querySelectorAll('[data-fd]').forEach((b) => b.addEventListener('click', () => { inp.value = b.dataset.fd; update(); }));
    update();
  },

  'scientific-notation'(container) {
    container.innerHTML = `
      <div class="stage-header">
        <div>
          <h2>Decimal ↔ Scientific &amp; Engineering Notation</h2>
          <p>Convert numbers between standard decimal, scientific notation, engineering exponents (multiples of 3), and SI prefixes.</p>
        </div>
      </div>
      <div class="field">
        <label class="field-label" for="sci-in">Number (decimal or e-notation, e.g. 6.022e23 or 0.000047)</label>
        <input id="sci-in" class="input input-lg mono" type="text" value="299792458" />
      </div>
      <div class="preset-row">
        <button type="button" class="preset-btn" data-sc="299792458">Speed of Light</button>
        <button type="button" class="preset-btn" data-sc="0.00000047">470 nano</button>
        <button type="button" class="preset-btn" data-sc="6.02214076e23">Avogadro’s Constant</button>
        <button type="button" class="preset-btn" data-sc="1.602176634e-19">Elementary Charge</button>
      </div>
      <div id="sci-err" class="error-banner" hidden></div>
      <div class="kv-list section-gap" id="sci-rows"></div>
    `;
    const inp = container.querySelector('#sci-in');
    const errEl = container.querySelector('#sci-err');
    const rowsEl = container.querySelector('#sci-rows');

    function update() {
      try {
        const val = Number(inp.value.trim().replace(/,/g, ''));
        const res = M.formatNotations(val);
        errEl.hidden = true;
        rowsEl.innerHTML = [
          kvRow('Scientific Notation', res.scientific),
          kvRow('E-Notation', res.eNotation),
          kvRow('Engineering Notation', res.engineering),
          kvRow('SI Prefix Form', res.si),
          kvRow('Standard Decimal', res.decimal),
        ].join('');
      } catch (e) { errEl.textContent = e.message; errEl.hidden = false; rowsEl.innerHTML = ''; }
    }
    inp.addEventListener('input', update);
    container.querySelectorAll('[data-sc]').forEach((b) => b.addEventListener('click', () => { inp.value = b.dataset.sc; update(); }));
    update();
  },

  ieee754(container) {
    container.innerHTML = `
      <div class="stage-header">
        <div>
          <h2>IEEE 754 Floating-Point Inspector</h2>
          <p>Inspect sign, exponent, and mantissa bits across Float16 (Half), Float32 (Single), and Float64 (Double), or decode raw hex.</p>
        </div>
      </div>
      <div class="form-grid-3">
        <div class="field">
          <label class="field-label" for="fp-bits">Precision</label>
          <select id="fp-bits" class="select">
            <option value="32" selected>Float32 (Single — 32-bit)</option>
            <option value="64">Float64 (Double — 64-bit)</option>
            <option value="16">Float16 (Half — 16-bit)</option>
          </select>
        </div>
        <div class="field"><label class="field-label" for="fp-num">Decimal Float</label><input id="fp-num" class="input mono" type="text" value="3.1415927" /></div>
        <div class="field"><label class="field-label" for="fp-hex">Hex Representation</label><input id="fp-hex" class="input mono" type="text" /></div>
      </div>
      <div id="fp-err" class="error-banner" hidden></div>
      <div class="section-gap bit-strip" id="fp-strip"></div>
      <div class="kv-list section-gap" id="fp-rows"></div>
    `;
    const bitsSel = container.querySelector('#fp-bits');
    const numEl = container.querySelector('#fp-num');
    const hexEl = container.querySelector('#fp-hex');
    const errEl = container.querySelector('#fp-err');
    const stripEl = container.querySelector('#fp-strip');
    const rowsEl = container.querySelector('#fp-rows');

    function render(info, skipHex = false, skipNum = false) {
      errEl.hidden = true;
      if (!skipHex) hexEl.value = info.hex;
      if (!skipNum) numEl.value = String(info.actual);
      stripEl.innerHTML = `
        <div class="bit-seg"><span class="bit-seg-label">Sign (1b)</span><span>${info.sign}</span></div>
        <div class="bit-seg"><span class="bit-seg-label">Exponent (${info.expBits.length}b · bias ${info.expBias})</span><span>${info.expBits}</span></div>
        <div class="bit-seg"><span class="bit-seg-label">Mantissa (${info.mantBits.length}b)</span><span>${info.mantBits}</span></div>`;
      rowsEl.innerHTML = [
        kvRow('Exact Stored Value', String(info.actual)),
        kvRow('Hexadecimal', info.hex),
        kvRow('Full Binary', info.bin),
        kvRow('Sign', info.sign === '1' ? '-1 (Negative)' : '+1 (Positive)'),
        kvRow('Unbiased Exponent', `2^${info.expUnbiased}`),
      ].join('');
    }

    function fromNum() {
      const n = Number(numEl.value);
      if (numEl.value.trim() === '' || (Number.isNaN(n) && numEl.value.trim().toLowerCase() !== 'nan')) return;
      render(M.inspectIeee754(n, Number(bitsSel.value)), false, true);
    }

    numEl.addEventListener('input', fromNum);
    bitsSel.addEventListener('change', fromNum);
    hexEl.addEventListener('input', () => {
      try {
        const val = M.decodeIeee754Hex(hexEl.value, Number(bitsSel.value));
        render(M.inspectIeee754(val, Number(bitsSel.value)), true, false);
      } catch (e) { errEl.textContent = e.message; errEl.hidden = false; }
    });
    fromNum();
  },

  'twos-complement'(container) {
    container.innerHTML = `
      <div class="stage-header">
        <div>
          <h2>Signed Integer ↔ Two’s Complement</h2>
          <p>Inspect 8, 16, 32, and 64-bit Two’s Complement, One’s Complement, and Sign-Magnitude binary encodings.</p>
        </div>
      </div>
      <div class="form-grid">
        <div class="field"><label class="field-label" for="tc-int">Signed Integer</label><input id="tc-int" class="input input-lg mono" type="text" value="-42" /></div>
        <div class="field">
          <label class="field-label" for="tc-width">Bit Width</label>
          <select id="tc-width" class="select input-lg">
            <option value="8" selected>8-bit (int8: -128 .. 127)</option>
            <option value="16">16-bit (int16)</option>
            <option value="32">32-bit (int32)</option>
            <option value="64">64-bit (int64)</option>
          </select>
        </div>
      </div>
      <div id="tc-err" class="error-banner" hidden></div>
      <div class="kv-list section-gap" id="tc-rows"></div>
    `;
    const intEl = container.querySelector('#tc-int');
    const wEl = container.querySelector('#tc-width');
    const errEl = container.querySelector('#tc-err');
    const rowsEl = container.querySelector('#tc-rows');

    function update() {
      try {
        const res = M.signedRepresentations(intEl.value, Number(wEl.value));
        errEl.hidden = true;
        rowsEl.innerHTML = [
          kvRow('Two’s Complement (Binary)', res.twosBin),
          kvRow('Two’s Complement (Hex)', res.twosHex),
          kvRow('Unsigned Interpretation', res.unsignedValue),
          kvRow('One’s Complement (Binary)', res.onesBin),
          kvRow('Sign-Magnitude (Binary)', res.signMagBin),
        ].join('');
      } catch (e) { errEl.textContent = e.message; errEl.hidden = false; rowsEl.innerHTML = ''; }
    }
    intEl.addEventListener('input', update);
    wEl.addEventListener('change', update);
    update();
  },

  'coordinates-math'(container) {
    container.innerHTML = `
      <div class="stage-header">
        <div>
          <h2>Cartesian ↔ Polar / Cylindrical / Spherical</h2>
          <p>Transform 2D and 3D Cartesian coordinates (x, y, z) into Polar, Cylindrical, and Physics-convention Spherical coordinates.</p>
        </div>
      </div>
      <div class="form-grid-3">
        <div class="field"><label class="field-label" for="cm-x">x</label><input id="cm-x" class="input mono" type="number" step="any" value="3" /></div>
        <div class="field"><label class="field-label" for="cm-y">y</label><input id="cm-y" class="input mono" type="number" step="any" value="4" /></div>
        <div class="field"><label class="field-label" for="cm-z">z (for 3D)</label><input id="cm-z" class="input mono" type="number" step="any" value="5" /></div>
      </div>
      <div class="kv-list section-gap" id="cm-rows"></div>
    `;
    const xEl = container.querySelector('#cm-x'), yEl = container.querySelector('#cm-y'), zEl = container.querySelector('#cm-z');
    const rowsEl = container.querySelector('#cm-rows');
    const f = (n) => Number(n.toFixed(6));
    function update() {
      const c = M.cartesianToCoords(Number(xEl.value) || 0, Number(yEl.value) || 0, Number(zEl.value) || 0);
      rowsEl.innerHTML = [
        kvRow('2D Polar (r, θ)', `r = ${f(c.polar.r)},  θ = ${f(c.polar.thetaDeg)}° (${f(c.polar.thetaRad)} rad)`),
        kvRow('3D Cylindrical (ρ, φ, z)', `ρ = ${f(c.cylindrical.rho)},  φ = ${f(c.cylindrical.phiDeg)}°,  z = ${f(c.cylindrical.z)}`),
        kvRow('3D Spherical (r, θ polar, φ azimuth)', `r = ${f(c.spherical.r)},  θ = ${f(c.spherical.thetaDeg)}°,  φ = ${f(c.spherical.phiDeg)}°`),
      ].join('');
    }
    [xEl, yEl, zEl].forEach((e) => e.addEventListener('input', update));
    update();
  },

  angles(container) {
    container.innerHTML = `
      <div class="stage-header">
        <div>
          <h2>Angles: Degrees ↔ Radians ↔ Gradians ↔ Turns</h2>
          <p>Convert angles with exact π-fraction representation, arcminutes, and arcseconds.</p>
        </div>
      </div>
      <div class="form-grid">
        <div class="field"><label class="field-label" for="ang-v">Value</label><input id="ang-v" class="input input-lg mono" type="number" step="any" value="45" /></div>
        <div class="field">
          <label class="field-label" for="ang-u">Unit</label>
          <select id="ang-u" class="select input-lg">
            <option value="deg" selected>Degrees (°)</option>
            <option value="rad">Radians (rad)</option>
            <option value="grad">Gradians (gon)</option>
            <option value="turn">Turns (revolutions)</option>
            <option value="arcmin">Arcminutes (′)</option>
          </select>
        </div>
      </div>
      <div class="kv-list section-gap" id="ang-rows"></div>
    `;
    const vEl = container.querySelector('#ang-v'), uEl = container.querySelector('#ang-u'), rowsEl = container.querySelector('#ang-rows');
    const f = (n) => Number(n.toPrecision(10)).toString();
    function update() {
      const a = M.convertAngle(Number(vEl.value) || 0, uEl.value);
      rowsEl.innerHTML = [
        kvRow('Degrees (°)', `${f(a.deg)}°`, f(a.deg)),
        kvRow('Radians (rad)', `${f(a.rad)} rad`, f(a.rad)),
        kvRow('Exact π Multiple', a.piMultiple),
        kvRow('Gradians (gon)', `${f(a.grad)} gon`, f(a.grad)),
        kvRow('Turns', f(a.turn)),
        kvRow('Arcminutes / Arcseconds', `${f(a.arcmin)}′  ·  ${f(a.arcsec)}″`, f(a.arcsec)),
      ].join('');
    }
    vEl.addEventListener('input', update);
    uEl.addEventListener('change', update);
    update();
  },

  'complex-numbers'(container) {
    container.innerHTML = `
      <div class="stage-header">
        <div>
          <h2>Complex Numbers: Rectangular ↔ Polar</h2>
          <p>Convert z = a + bi ↔ r∠θ and Euler’s form r·e^(iθ), plus complex conjugate and reciprocal.</p>
        </div>
      </div>
      <div class="form-grid-4">
        <div class="field"><label class="field-label" for="cx-a">Real (a)</label><input id="cx-a" class="input mono" type="number" step="any" value="3" /></div>
        <div class="field"><label class="field-label" for="cx-b">Imaginary (b)</label><input id="cx-b" class="input mono" type="number" step="any" value="4" /></div>
        <div class="field"><label class="field-label" for="cx-r">Magnitude (r)</label><input id="cx-r" class="input mono" type="number" step="any" /></div>
        <div class="field"><label class="field-label" for="cx-th">Angle θ (°)</label><input id="cx-th" class="input mono" type="number" step="any" /></div>
      </div>
      <div class="kv-list section-gap" id="cx-rows"></div>
    `;
    const aEl = container.querySelector('#cx-a'), bEl = container.querySelector('#cx-b');
    const rEl = container.querySelector('#cx-r'), thEl = container.querySelector('#cx-th');
    const rowsEl = container.querySelector('#cx-rows');

    function renderRows(c) {
      rowsEl.innerHTML = [
        kvRow('Rectangular (a + bi)', c.rectStr),
        kvRow('Polar Phasor (r ∠ θ)', c.polarStr),
        kvRow('Euler Exponential', c.eulerStr),
        kvRow('Conjugate (z̄)', c.conjugate),
        kvRow('Reciprocal (1/z)', c.reciprocal),
      ].join('');
    }
    function fromRect() {
      const c = M.complexFromRect(Number(aEl.value) || 0, Number(bEl.value) || 0);
      rEl.value = Number(c.r.toFixed(6));
      thEl.value = Number(c.thetaDeg.toFixed(4));
      renderRows(c);
    }
    function fromPolar() {
      const r = Number(rEl.value) || 0, rad = ((Number(thEl.value) || 0) * Math.PI) / 180;
      const a = r * Math.cos(rad), b = r * Math.sin(rad);
      aEl.value = Number(a.toFixed(6));
      bEl.value = Number(b.toFixed(6));
      renderRows(M.complexFromRect(a, b));
    }
    aEl.addEventListener('input', fromRect);
    bEl.addEventListener('input', fromRect);
    rEl.addEventListener('input', fromPolar);
    thEl.addEventListener('input', fromPolar);
    fromRect();
  },

  'boolean-truth-table'(container) {
    container.innerHTML = `
      <div class="stage-header">
        <div>
          <h2>Boolean Expression ↔ Truth Table</h2>
          <p>Evaluate logical expressions (AND, OR, NOT, XOR, NAND, NOR, -&gt;, &lt;-&gt;) and derive canonical Sum-of-Products (SOP).</p>
        </div>
      </div>
      <div class="field">
        <label class="field-label" for="bool-in">Boolean Expression</label>
        <input id="bool-in" class="input input-lg mono" type="text" value="(A AND B) OR (NOT C)" spellcheck="false" />
      </div>
      <div class="preset-row">
        <button type="button" class="preset-btn" data-be="(A AND B) OR (NOT C)">(A AND B) OR (NOT C)</button>
        <button type="button" class="preset-btn" data-be="A XOR B">A XOR B</button>
        <button type="button" class="preset-btn" data-be="(A -> B) <-> (NOT A OR B)">Implication Tautology</button>
        <button type="button" class="preset-btn" data-be="NOT (A OR B) <-> (NOT A AND NOT B)">De Morgan’s Law</button>
      </div>
      <div id="bool-err" class="error-banner" hidden></div>
      <div class="kv-list section-gap" id="bool-meta"></div>
      <div class="kv-list section-gap" id="bool-tbl" style="overflow-x:auto"></div>
    `;
    const inp = container.querySelector('#bool-in');
    const errEl = container.querySelector('#bool-err');
    const metaEl = container.querySelector('#bool-meta');
    const tblEl = container.querySelector('#bool-tbl');

    function update() {
      try {
        const t = M.evaluateTruthTable(inp.value);
        errEl.hidden = true;
        const status = t.minterms.length === t.rows.length ? 'Tautology (always TRUE)' : t.minterms.length === 0 ? 'Contradiction (always FALSE)' : `Satisfiable (${t.minterms.length}/${t.rows.length} true)`;
        metaEl.innerHTML = [
          kvRow('Classification', status),
          kvRow('Minterms Σm', `Σm(${t.minterms.join(', ')})`),
          kvRow('Sum of Products (SOP)', t.sop),
        ].join('');
        tblEl.innerHTML = `
          <table class="data-table mono">
            <thead><tr>${t.vars.map((v) => `<th>${esc(v)}</th>`).join('')}<th>Output</th></tr></thead>
            <tbody>
              ${t.rows
                .map(
                  (r) => `<tr>${r.vals.map((b) => `<td>${b ? '1' : '0'}</td>`).join('')}<td style="font-weight:700;color:${r.out ? 'var(--ok)' : 'var(--ink-muted)'}">${r.out ? '1 (T)' : '0 (F)'}</td></tr>`
                )
                .join('')}
            </tbody>
          </table>`;
      } catch (e) {
        errEl.textContent = e.message;
        errEl.hidden = false;
        metaEl.innerHTML = '';
        tblEl.innerHTML = '';
      }
    }
    inp.addEventListener('input', update);
    container.querySelectorAll('[data-be]').forEach((b) => b.addEventListener('click', () => { inp.value = b.dataset.be; update(); }));
    update();
  },

  'matrix-syntax'(container) {
    container.innerHTML = `
      <div class="stage-header">
        <div>
          <h2>Matrix ↔ LaTeX / CSV / NumPy / MATLAB</h2>
          <p>Paste a matrix in space/comma/JSON/MATLAB/LaTeX syntax to reformat across scientific notations and compute its transpose.</p>
        </div>
      </div>
      <div class="field">
        <label class="field-label" for="mat-in">Input Matrix</label>
        <textarea id="mat-in" class="textarea mono" spellcheck="false">1 2 3
4 5 6
7 8 9</textarea>
      </div>
      <div id="mat-err" class="error-banner" hidden></div>
      <div class="kv-list section-gap" id="mat-rows"></div>
    `;
    const inp = container.querySelector('#mat-in');
    const errEl = container.querySelector('#mat-err');
    const rowsEl = container.querySelector('#mat-rows');
    function update() {
      try {
        const res = M.formatMatrix(M.parseMatrix(inp.value));
        errEl.hidden = true;
        rowsEl.innerHTML = [
          kvRow('Dimensions', res.dims),
          kvRow('LaTeX (bmatrix)', res.latex),
          kvRow('NumPy', res.numpy),
          kvRow('MATLAB', res.matlab),
          kvRow('JSON 2D Array', res.json),
          kvRow('CSV', res.csv),
          kvRow('Transpose (CSV)', res.transposeCsv),
        ].join('');
      } catch (e) { errEl.textContent = e.message; errEl.hidden = false; rowsEl.innerHTML = ''; }
    }
    inp.addEventListener('input', update);
    update();
  },
};

export function renderNumbersMathConverter(converterId, container) {
  const fn = VIEWS[converterId] || VIEWS.radix;
  return fn(container) || null;
}
