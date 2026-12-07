/**
 * Interactive UI views for all 21 Units & Physical Measurements converters.
 */

import * as U from './unitsEngine.js';
import { esc, kvRow } from './uiHelpers.js';

function mountLinearUnitView(container, setKey) {
  const set = U.LINEAR_UNIT_SETS[setKey];
  const opts = (selected) =>
    set.units.map((u) => `<option value="${u.id}" ${u.id === selected ? 'selected' : ''}>${esc(u.label)}</option>`).join('');

  const isBandwidth = setKey === 'bandwidth';
  const storageOpts = isBandwidth
    ? U.LINEAR_UNIT_SETS['digital-storage'].units
        .map((u) => `<option value="${u.id}" ${u.id === 'gb' ? 'selected' : ''}>${esc(u.label)}</option>`)
        .join('')
    : '';
  const timeOpts = isBandwidth
    ? U.LINEAR_UNIT_SETS['time-units'].units
        .filter((u) => ['ms', 's', 'min', 'hr', 'day', 'wk'].includes(u.id))
        .map((u) => `<option value="${u.id}" ${u.id === 's' ? 'selected' : ''}>${esc(u.label)}</option>`)
        .join('')
    : '';

  container.innerHTML = `
    <div class="stage-header">
      <div>
        <h2>${esc(set.title)}</h2>
        <p>${esc(set.description)}${isBandwidth ? ' Or enter a data size and transfer duration to calculate required bandwidth.' : ''}</p>
      </div>
    </div>

    <div class="form-grid">
      <div class="field">
        <label class="field-label" for="u-from-val">From</label>
        <div class="input-row">
          <input id="u-from-val" class="input input-lg mono" type="number" step="any" value="${set.defaultValue}" />
          <select id="u-from-unit" class="select input-lg" style="max-width:210px">${opts(set.defaultFrom)}</select>
        </div>
      </div>

      <div class="field">
        <label class="field-label" for="u-to-val">
          <span>To</span>
          <button type="button" class="copy-btn" id="u-swap">⇄ Swap</button>
        </label>
        <div class="input-row">
          <input id="u-to-val" class="input input-lg mono" type="number" step="any" />
          <select id="u-to-unit" class="select input-lg" style="max-width:210px">${opts(set.defaultTo)}</select>
        </div>
      </div>
    </div>

    ${
      isBandwidth
        ? `
      <div class="section-gap">
        <h3 class="section-label">Calculate from Data Size &amp; Transfer Time</h3>
        <div class="form-grid">
          <div class="field">
            <label class="field-label" for="bw-size-val">Data Size</label>
            <div class="input-row">
              <input id="bw-size-val" class="input input-lg mono" type="number" min="0" step="any" value="1" />
              <select id="bw-size-unit" class="select input-lg" style="max-width:210px">${storageOpts}</select>
            </div>
          </div>

          <div class="field">
            <label class="field-label" for="bw-time-val">
              <span>Transfer Time</span>
              <span class="field-hint mono" id="bw-time-human">1m 20s</span>
            </label>
            <div class="input-row">
              <input id="bw-time-val" class="input input-lg mono" type="number" min="0" step="any" value="80" />
              <select id="bw-time-unit" class="select input-lg" style="max-width:180px">${timeOpts}</select>
            </div>
          </div>
        </div>
        <div class="preset-row">
          <button type="button" class="preset-btn" data-bw-size="1" data-bw-sunit="gb" data-bw-time="10" data-bw-tunit="s">1 GB in 10 s</button>
          <button type="button" class="preset-btn" data-bw-size="50" data-bw-sunit="gb" data-bw-time="1" data-bw-tunit="hr">50 GB in 1 hr</button>
          <button type="button" class="preset-btn" data-bw-size="1" data-bw-sunit="tb" data-bw-time="24" data-bw-tunit="hr">1 TB in 24 hr</button>
          <button type="button" class="preset-btn" data-bw-size="100" data-bw-sunit="mib" data-bw-time="5" data-bw-tunit="s">100 MiB in 5 s</button>
        </div>
      </div>
    `
        : ''
    }

    <div class="section-gap">
      <h3 class="section-label">All Equivalent Units</h3>
      <div class="kv-list" id="u-all-rows"></div>
    </div>
  `;

  const fromVal = container.querySelector('#u-from-val');
  const fromUnit = container.querySelector('#u-from-unit');
  const toVal = container.querySelector('#u-to-val');
  const toUnit = container.querySelector('#u-to-unit');
  const rowsEl = container.querySelector('#u-all-rows');

  const sizeValEl = container.querySelector('#bw-size-val');
  const sizeUnitEl = container.querySelector('#bw-size-unit');
  const timeValEl = container.querySelector('#bw-time-val');
  const timeUnitEl = container.querySelector('#bw-time-unit');
  const timeHumanEl = container.querySelector('#bw-time-human');

  function updateHumanTime() {
    if (!isBandwidth) return;
    const t = Number(timeValEl.value);
    if (!Number.isFinite(t) || t < 0) {
      timeHumanEl.textContent = '—';
      return;
    }
    const sec = U.convertLinear('time-units', t, timeUnitEl.value, 's');
    timeHumanEl.textContent = U.formatDurationHuman(sec);
  }

  function renderAll(val, unitId) {
    const rows = set.units.map((u) => {
      const converted = U.convertLinear(setKey, val, unitId, u.id);
      return kvRow(u.label, U.formatNumber(converted));
    });
    if (setKey === 'frequency') {
      const hz = U.convertLinear('frequency', val, unitId, 'hz');
      const wl = hz > 0 ? 299792458 / hz : Infinity;
      rows.push(kvRow('EM Wavelength in Vacuum (m)', Number.isFinite(wl) ? `${U.formatNumber(wl)} m` : '—', U.formatNumber(wl)));
    }
    if (isBandwidth) {
      const sVal = Number(sizeValEl.value);
      const sec = U.calculateTransferTime(sVal, sizeUnitEl.value, val, unitId, 's');
      const sizeLabel = `${U.formatNumber(sVal)} ${sizeUnitEl.value.toUpperCase()}`;
      rows.push(kvRow(`Time to transfer ${sizeLabel}`, U.formatDurationHuman(sec), U.formatNumber(sec)));
    }
    rowsEl.innerHTML = rows.join('');
  }

  function syncTransferTimeFromBw(bwVal, bwUnitId) {
    if (!isBandwidth) return;
    const sVal = Number(sizeValEl.value);
    const t = U.calculateTransferTime(sVal, sizeUnitEl.value, bwVal, bwUnitId, timeUnitEl.value);
    if (Number.isFinite(t)) {
      timeValEl.value = U.formatNumber(t);
    }
    updateHumanTime();
  }

  function syncBwFromSizeAndTime() {
    if (!isBandwidth) return;
    const sVal = Number(sizeValEl.value);
    const tVal = Number(timeValEl.value);
    updateHumanTime();
    if (!Number.isFinite(sVal) || !Number.isFinite(tVal) || tVal <= 0 || sVal < 0) return;
    const bw = U.calculateBandwidthFromTransfer(sVal, sizeUnitEl.value, tVal, timeUnitEl.value, fromUnit.value);
    if (!Number.isFinite(bw)) return;
    fromVal.value = U.formatNumber(bw);
    toVal.value = U.formatNumber(U.convertLinear(setKey, bw, fromUnit.value, toUnit.value));
    renderAll(bw, fromUnit.value);
  }

  function syncForward() {
    const v = Number(fromVal.value);
    if (!Number.isFinite(v)) return;
    toVal.value = U.formatNumber(U.convertLinear(setKey, v, fromUnit.value, toUnit.value));
    syncTransferTimeFromBw(v, fromUnit.value);
    renderAll(v, fromUnit.value);
  }

  function syncBackward() {
    const v = Number(toVal.value);
    if (!Number.isFinite(v)) return;
    fromVal.value = U.formatNumber(U.convertLinear(setKey, v, toUnit.value, fromUnit.value));
    syncTransferTimeFromBw(v, toUnit.value);
    renderAll(v, toUnit.value);
  }

  fromVal.addEventListener('input', syncForward);
  fromUnit.addEventListener('change', syncForward);
  toUnit.addEventListener('change', syncForward);
  toVal.addEventListener('input', syncBackward);
  container.querySelector('#u-swap').addEventListener('click', () => {
    const tmp = fromUnit.value;
    fromUnit.value = toUnit.value;
    toUnit.value = tmp;
    syncForward();
  });

  if (isBandwidth) {
    sizeValEl.addEventListener('input', syncBwFromSizeAndTime);
    sizeUnitEl.addEventListener('change', syncBwFromSizeAndTime);
    timeValEl.addEventListener('input', syncBwFromSizeAndTime);
    timeUnitEl.addEventListener('change', syncBwFromSizeAndTime);
    container.querySelectorAll('[data-bw-size]').forEach((btn) => {
      btn.addEventListener('click', () => {
        sizeValEl.value = btn.dataset.bwSize;
        sizeUnitEl.value = btn.dataset.bwSunit;
        timeValEl.value = btn.dataset.bwTime;
        timeUnitEl.value = btn.dataset.bwTunit;
        syncBwFromSizeAndTime();
      });
    });
  }

  syncForward();
}

function mountCustomEditableGrid(container, { title, description, fields, initialKey, initialVal, compute, formatRow }) {
  container.innerHTML = `
    <div class="stage-header">
      <div>
        <h2>${esc(title)}</h2>
        <p>${esc(description)}</p>
      </div>
    </div>
    <div class="kv-list" id="ug-list">
      ${fields
        .map(
          (f) => `
        <div class="epoch-row">
          <div>
            <div class="kv-key">${esc(f.label)}</div>
            ${f.hint ? `<div class="field-hint">${esc(f.hint)}</div>` : ''}
          </div>
          <input class="input mono" type="number" step="any" data-ukey="${f.key}" />
          <button type="button" class="copy-btn" data-ucopy="${f.key}">Copy</button>
        </div>`
        )
        .join('')}
    </div>
    <div id="ug-extra" class="section-gap"></div>
  `;

  const inputs = new Map();
  container.querySelectorAll('[data-ukey]').forEach((el) => inputs.set(el.dataset.ukey, el));
  const extraEl = container.querySelector('#ug-extra');

  function sync(srcKey, val) {
    const out = compute(val, srcKey);
    for (const [k, el] of inputs.entries()) {
      if (k !== srcKey) el.value = U.formatNumber(out[k]);
    }
    if (formatRow) extraEl.innerHTML = formatRow(out);
  }

  for (const [k, el] of inputs.entries()) {
    el.addEventListener('input', () => {
      const v = Number(el.value);
      if (Number.isFinite(v)) sync(k, v);
    });
  }
  container.querySelectorAll('[data-ucopy]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const v = inputs.get(btn.dataset.ucopy)?.value || '';
      container.dispatchEvent(new CustomEvent('converters:copy', { bubbles: true, detail: v }));
    });
  });

  inputs.get(initialKey).value = String(initialVal);
  sync(initialKey, initialVal);
}

const CUSTOM_VIEWS = {
  temperature(container) {
    return mountCustomEditableGrid(container, {
      title: 'Temperature',
      description: 'Edit Celsius, Fahrenheit, Kelvin, or Rankine — all scales sync instantly.',
      initialKey: 'C',
      initialVal: 20,
      fields: [
        { key: 'C', label: 'Celsius (°C)', hint: 'Water freezes 0 °C, boils 100 °C' },
        { key: 'F', label: 'Fahrenheit (°F)', hint: 'Water freezes 32 °F, boils 212 °F' },
        { key: 'K', label: 'Kelvin (K)', hint: 'Absolute zero = 0 K' },
        { key: 'R', label: 'Rankine (°R)', hint: 'Absolute Fahrenheit scale' },
      ],
      compute: (v, k) => U.convertTemperature(v, k),
    });
  },

  'speed-pace'(container) {
    return mountCustomEditableGrid(container, {
      title: 'Speed & Running Pace',
      description: 'Convert m/s, km/h, mph, knots, Mach, and running pace (min/km & min/mile).',
      initialKey: 'kmh',
      initialVal: 12,
      fields: [
        { key: 'kmh', label: 'Kilometers/hour (km/h)' },
        { key: 'mph', label: 'Miles/hour (mph)' },
        { key: 'ms', label: 'Meters/second (m/s)' },
        { key: 'kn', label: 'Knots (kn)' },
        { key: 'mach', label: 'Mach (sea level, 343 m/s)' },
        { key: 'minkm', label: 'Running Pace (decimal min/km)' },
        { key: 'minmi', label: 'Running Pace (decimal min/mi)' },
      ],
      compute: (v, k) => U.convertSpeedPace(v, k),
      formatRow: (out) => `
        <div class="kv-list">
          ${kvRow('Formatted Pace (min/km)', `${U.formatPaceMin(out.minkm)} /km`)}
          ${kvRow('Formatted Pace (min/mile)', `${U.formatPaceMin(out.minmi)} /mi`)}
        </div>`,
    });
  },

  power(container) {
    return mountCustomEditableGrid(container, {
      title: 'Power & RF (dBm ↔ mW)',
      description: 'Convert Watts, kW, MW, mechanical/metric horsepower, BTU/h, and RF decibel-milliwatts (dBm).',
      initialKey: 'w',
      initialVal: 1,
      fields: [
        { key: 'mw', label: 'Milliwatts (mW)' },
        { key: 'w', label: 'Watts (W)' },
        { key: 'kw', label: 'Kilowatts (kW)' },
        { key: 'mw_big', label: 'Megawatts (MW)' },
        { key: 'hp', label: 'Mechanical Horsepower (hp)' },
        { key: 'ps', label: 'Metric Horsepower (PS / cv)' },
        { key: 'btuh', label: 'BTU / hour' },
        { key: 'dbm', label: 'RF Power (dBm)', hint: '10·log₁₀(P in mW)' },
      ],
      compute: (v, k) => U.convertPower(v, k),
    });
  },

  'fuel-economy'(container) {
    return mountCustomEditableGrid(container, {
      title: 'Fuel Economy',
      description: 'Convert between MPG (US), MPG (UK Imperial), L/100 km, and km/L.',
      initialKey: 'mpgUs',
      initialVal: 30,
      fields: [
        { key: 'mpgUs', label: 'Miles per Gallon (US)' },
        { key: 'mpgUk', label: 'Miles per Gallon (UK Imperial)' },
        { key: 'l100km', label: 'Liters per 100 km (L/100 km)' },
        { key: 'kml', label: 'Kilometers per Liter (km/L)' },
      ],
      compute: (v, k) => U.convertFuelEconomy(v, k),
    });
  },

  electrical(container) {
    container.innerHTML = `
      <div class="stage-header">
        <div>
          <h2>Electrical Units &amp; Ohm’s Law</h2>
          <p>Scale electrical SI prefixes (m/µ/n/p ↔ k/M/G) and compute Voltage, Current, Resistance, and Power.</p>
        </div>
      </div>

      <h3 class="section-label">Ohm’s Law Calculator (Enter Voltage &amp; Resistance or Current)</h3>
      <div class="form-grid-4">
        <div class="field"><label class="field-label" for="el-v">Voltage (V)</label><input id="el-v" class="input mono" type="number" step="any" value="12" /></div>
        <div class="field"><label class="field-label" for="el-i">Current (A)</label><input id="el-i" class="input mono" type="number" step="any" value="2" /></div>
        <div class="field"><label class="field-label" for="el-r">Resistance (Ω)</label><input id="el-r" class="input mono" type="number" step="any" value="6" /></div>
        <div class="field"><label class="field-label" for="el-p">Power (W)</label><input id="el-p" class="input mono" type="number" step="any" value="24" readonly /></div>
      </div>

      <div class="section-gap">
        <h3 class="section-label">SI Prefix Converter (V, A, Ω, F, H, C, S)</h3>
        <div class="form-grid-3">
          <div class="field"><label class="field-label" for="el-val">Value</label><input id="el-val" class="input mono" type="number" step="any" value="470" /></div>
          <div class="field">
            <label class="field-label" for="el-unit">Base Quantity</label>
            <select id="el-unit" class="select">
              <option value="Ω">Resistance (Ω)</option>
              <option value="F" selected>Capacitance (F)</option>
              <option value="H">Inductance (H)</option>
              <option value="V">Voltage (V)</option>
              <option value="A">Current (A)</option>
              <option value="C">Charge (C)</option>
              <option value="S">Conductance (S)</option>
            </select>
          </div>
          <div class="field">
            <label class="field-label" for="el-prefix">Input Prefix</label>
            <select id="el-prefix" class="select">
              <option value="1e9">Giga (G)</option>
              <option value="1e6">Mega (M)</option>
              <option value="1e3">Kilo (k)</option>
              <option value="1">Base (1)</option>
              <option value="1e-3">Milli (m)</option>
              <option value="1e-6" selected>Micro (µ)</option>
              <option value="1e-9">Nano (n)</option>
              <option value="1e-12">Pico (p)</option>
            </select>
          </div>
        </div>
        <div class="kv-list section-gap" id="el-rows"></div>
      </div>
    `;

    const vEl = container.querySelector('#el-v');
    const iEl = container.querySelector('#el-i');
    const rEl = container.querySelector('#el-r');
    const pEl = container.querySelector('#el-p');

    function syncOhm(changed) {
      const v = Number(vEl.value), i = Number(iEl.value), r = Number(rEl.value);
      if (changed === 'r' && r > 0) {
        iEl.value = U.formatNumber(v / r);
        pEl.value = U.formatNumber((v * v) / r);
      } else if (changed === 'i' && i > 0) {
        rEl.value = U.formatNumber(v / i);
        pEl.value = U.formatNumber(v * i);
      } else if (r > 0) {
        iEl.value = U.formatNumber(v / r);
        pEl.value = U.formatNumber((v * v) / r);
      }
    }
    vEl.addEventListener('input', () => syncOhm('v'));
    iEl.addEventListener('input', () => syncOhm('i'));
    rEl.addEventListener('input', () => syncOhm('r'));

    const valEl = container.querySelector('#el-val');
    const unitEl = container.querySelector('#el-unit');
    const prefEl = container.querySelector('#el-prefix');
    const rowsEl = container.querySelector('#el-rows');

    const prefixes = [
      ['Giga', 'G', 1e9], ['Mega', 'M', 1e6], ['Kilo', 'k', 1e3], ['Base', '', 1],
      ['Milli', 'm', 1e-3], ['Micro', 'µ', 1e-6], ['Nano', 'n', 1e-9], ['Pico', 'p', 1e-12],
    ];

    function syncPrefixes() {
      const base = (Number(valEl.value) || 0) * Number(prefEl.value);
      const u = unitEl.value;
      rowsEl.innerHTML = prefixes
        .map(([name, sym, mult]) => kvRow(`${name} (${sym}${u})`, `${U.formatNumber(base / mult)} ${sym}${u}`, U.formatNumber(base / mult)))
        .join('');
    }
    valEl.addEventListener('input', syncPrefixes);
    unitEl.addEventListener('change', syncPrefixes);
    prefEl.addEventListener('change', syncPrefixes);
    syncPrefixes();
  },

  'css-units'(container) {
    container.innerHTML = `
      <div class="stage-header">
        <div>
          <h2>Typography &amp; CSS Units</h2>
          <p>Convert px, rem, em, pt, pc, in, cm, mm, vw, and vh using your exact root font size and viewport dimensions.</p>
        </div>
      </div>
      <div class="form-grid-4">
        <div class="field"><label class="field-label" for="css-val">Value</label><input id="css-val" class="input mono" type="number" step="any" value="24" /></div>
        <div class="field">
          <label class="field-label" for="css-unit">Unit</label>
          <select id="css-unit" class="select">
            <option value="px" selected>px</option><option value="rem">rem</option><option value="em">em</option>
            <option value="pt">pt</option><option value="pc">pc</option><option value="vw">vw</option>
            <option value="vh">vh</option><option value="cm">cm</option><option value="in">in</option>
          </select>
        </div>
        <div class="field"><label class="field-label" for="css-root">Root Font (px)</label><input id="css-root" class="input mono" type="number" min="1" value="16" /></div>
        <div class="field"><label class="field-label" for="css-vp">Viewport W × H</label><div class="input-row"><input id="css-vw" class="input mono" type="number" value="1440" /><input id="css-vh" class="input mono" type="number" value="900" /></div></div>
      </div>
      <div class="kv-list section-gap" id="css-rows"></div>
    `;

    const valEl = container.querySelector('#css-val');
    const unitEl = container.querySelector('#css-unit');
    const rootEl = container.querySelector('#css-root');
    const vwEl = container.querySelector('#css-vw');
    const vhEl = container.querySelector('#css-vh');
    const rowsEl = container.querySelector('#css-rows');

    function update() {
      const out = U.convertCssUnits(Number(valEl.value) || 0, unitEl.value, {
        rootPx: Number(rootEl.value) || 16,
        vwPx: Number(vwEl.value) || 1440,
        vhPx: Number(vhEl.value) || 900,
      });
      rowsEl.innerHTML = Object.entries(out)
        .map(([k, v]) => kvRow(k.toUpperCase(), `${U.formatNumber(v)}${k}`))
        .join('');
    }
    [valEl, unitEl, rootEl, vwEl, vhEl].forEach((el) => el.addEventListener('input', update));
    update();
  },

  'clothing-sizes'(container) {
    container.innerHTML = `
      <div class="stage-header">
        <div>
          <h2>Clothing, Shoe &amp; Ring Size Converter</h2>
          <p>Cross-reference US, UK, EU, JP, and millimeter/centimeter sizing for shoes and rings.</p>
        </div>
      </div>

      <h3 class="section-label">International Shoe Size Chart</h3>
      <div class="kv-list" style="overflow-x:auto">
        <table class="data-table mono">
          <thead><tr><th>Foot (cm)</th><th>US Men</th><th>US Women</th><th>UK</th><th>EU</th><th>JP (cm)</th></tr></thead>
          <tbody>
            ${U.SHOE_SIZE_CHART.map(
              (r) => `<tr><td>${r.cm.toFixed(1)}</td><td>${r.usM}</td><td>${r.usW}</td><td>${r.uk}</td><td>${r.eu}</td><td>${r.jp.toFixed(1)}</td></tr>`
            ).join('')}
          </tbody>
        </table>
      </div>

      <h3 class="section-label section-gap">International Ring Size Chart</h3>
      <div class="kv-list" style="overflow-x:auto">
        <table class="data-table mono">
          <thead><tr><th>Inside Diameter (mm)</th><th>US / CA</th><th>UK / AU</th><th>EU (Circumference)</th><th>JP</th></tr></thead>
          <tbody>
            ${U.RING_SIZE_CHART.map(
              (r) => `<tr><td>${r.mm.toFixed(1)} mm</td><td>${r.us}</td><td>${r.uk}</td><td>${r.eu}</td><td>${r.jp}</td></tr>`
            ).join('')}
          </tbody>
        </table>
      </div>
    `;
  },
};

export function renderUnitsConverter(converterId, container) {
  if (U.LINEAR_UNIT_SETS[converterId]) {
    mountLinearUnitView(container, converterId);
    return null;
  }
  const fn = CUSTOM_VIEWS[converterId] || (() => mountLinearUnitView(container, 'length'));
  return fn(container) || null;
}
