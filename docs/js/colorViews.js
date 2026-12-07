/**
 * Interactive UI views for all 11 Color & Design converters.
 */

import * as C from './colorEngine.js';
import { esc, kvRow } from './uiHelpers.js';

function renderColorHeader(rgba) {
  const hex = C.rgbaToHex(rgba, false);
  const cWhite = C.contrastRatio(rgba, { r: 255, g: 255, b: 255 });
  const cBlack = C.contrastRatio(rgba, { r: 0, g: 0, b: 0 });
  const textColor = cWhite >= cBlack ? '#ffffff' : '#111111';
  const cssBg = `rgba(${rgba.r}, ${rgba.g}, ${rgba.b}, ${rgba.a ?? 1})`;
  return {
    hex,
    cssBg,
    textColor,
    badges: `
      <span class="badge ${cWhite >= 4.5 ? 'badge-live' : 'badge-queued'}">vs White: ${cWhite}:1</span>
      <span class="badge ${cBlack >= 4.5 ? 'badge-live' : 'badge-queued'}">vs Black: ${cBlack}:1</span>
    `,
  };
}

function mountUniversalColorSpace(container, { title, description, focusSpace }) {
  let state = { r: 13, g: 110, b: 110, a: 1 }; // #0d6e6e

  container.innerHTML = `
    <div class="stage-header">
      <div>
        <h2>${esc(title)}</h2>
        <p>${esc(description)}</p>
      </div>
      <span class="badge badge-live">100% Browser</span>
    </div>

    <div class="swatch-hero">
      <div class="swatch-box" id="col-swatch"></div>
      <div style="display:flex;flex-direction:column;gap:10px;justify-content:center">
        <div class="input-row">
          <input id="col-picker" type="color" value="#0d6e6e" style="width:48px;height:40px;padding:2px;border:1px solid var(--border);border-radius:6px;background:var(--bg-surface);cursor:pointer" aria-label="Color picker" />
          <input id="col-any" class="input mono" type="text" value="#0d6e6e" placeholder="Type HEX, rgb(), hsl(), oklch(), or CSS name…" spellcheck="false" />
        </div>
        <div id="col-wcag" class="toolbar-group"></div>
      </div>
    </div>

    <div id="col-focus-controls"></div>
    <div id="col-error" class="error-banner" hidden></div>

    <div class="section-gap">
      <h3 class="section-label">All Color Spaces</h3>
      <div class="kv-list" id="col-outputs"></div>
    </div>
  `;

  const swatchEl = container.querySelector('#col-swatch');
  const pickerEl = container.querySelector('#col-picker');
  const anyEl = container.querySelector('#col-any');
  const wcagEl = container.querySelector('#col-wcag');
  const focusEl = container.querySelector('#col-focus-controls');
  const errEl = container.querySelector('#col-error');
  const outEl = container.querySelector('#col-outputs');

  function buildFocusControls() {
    if (focusSpace === 'rgb') {
      focusEl.innerHTML = `
        <div class="form-grid-4">
          <div class="field"><label class="field-label" for="cf-r">R (0–255)</label><input id="cf-r" class="input mono" type="number" min="0" max="255" /></div>
          <div class="field"><label class="field-label" for="cf-g">G (0–255)</label><input id="cf-g" class="input mono" type="number" min="0" max="255" /></div>
          <div class="field"><label class="field-label" for="cf-b">B (0–255)</label><input id="cf-b" class="input mono" type="number" min="0" max="255" /></div>
          <div class="field"><label class="field-label" for="cf-a">Alpha (0–1)</label><input id="cf-a" class="input mono" type="number" min="0" max="1" step="0.05" /></div>
        </div>`;
      ['cf-r', 'cf-g', 'cf-b', 'cf-a'].forEach((id) => {
        focusEl.querySelector(`#${id}`).addEventListener('input', () => {
          state = {
            r: Math.max(0, Math.min(255, Number(focusEl.querySelector('#cf-r').value) || 0)),
            g: Math.max(0, Math.min(255, Number(focusEl.querySelector('#cf-g').value) || 0)),
            b: Math.max(0, Math.min(255, Number(focusEl.querySelector('#cf-b').value) || 0)),
            a: Math.max(0, Math.min(1, Number(focusEl.querySelector('#cf-a').value) ?? 1)),
          };
          sync('focus');
        });
      });
    } else if (focusSpace === 'hsl') {
      focusEl.innerHTML = `
        <div class="form-grid-3">
          <div class="field"><label class="field-label" for="cf-h">Hue (0–360°)</label><input id="cf-h" class="input mono" type="number" min="0" max="360" step="0.5" /></div>
          <div class="field"><label class="field-label" for="cf-s">Saturation (0–100%)</label><input id="cf-s" class="input mono" type="number" min="0" max="100" step="0.5" /></div>
          <div class="field"><label class="field-label" for="cf-l">Lightness (0–100%)</label><input id="cf-l" class="input mono" type="number" min="0" max="100" step="0.5" /></div>
        </div>`;
      ['cf-h', 'cf-s', 'cf-l'].forEach((id) => {
        focusEl.querySelector(`#${id}`).addEventListener('input', () => {
          const rgb = C.hslToRgb(
            Number(focusEl.querySelector('#cf-h').value) || 0,
            Number(focusEl.querySelector('#cf-s').value) || 0,
            Number(focusEl.querySelector('#cf-l').value) || 0
          );
          state = { ...rgb, a: state.a };
          sync('focus');
        });
      });
    } else if (focusSpace === 'hsv') {
      focusEl.innerHTML = `
        <div class="form-grid-3">
          <div class="field"><label class="field-label" for="cf-h">Hue (0–360°)</label><input id="cf-h" class="input mono" type="number" min="0" max="360" step="0.5" /></div>
          <div class="field"><label class="field-label" for="cf-s">Saturation (0–100%)</label><input id="cf-s" class="input mono" type="number" min="0" max="100" step="0.5" /></div>
          <div class="field"><label class="field-label" for="cf-v">Value / Brightness (0–100%)</label><input id="cf-v" class="input mono" type="number" min="0" max="100" step="0.5" /></div>
        </div>`;
      ['cf-h', 'cf-s', 'cf-v'].forEach((id) => {
        focusEl.querySelector(`#${id}`).addEventListener('input', () => {
          const rgb = C.hsvToRgb(
            Number(focusEl.querySelector('#cf-h').value) || 0,
            Number(focusEl.querySelector('#cf-s').value) || 0,
            Number(focusEl.querySelector('#cf-v').value) || 0
          );
          state = { ...rgb, a: state.a };
          sync('focus');
        });
      });
    } else if (focusSpace === 'cmyk') {
      focusEl.innerHTML = `
        <div class="form-grid-4">
          <div class="field"><label class="field-label" for="cf-c">Cyan %</label><input id="cf-c" class="input mono" type="number" min="0" max="100" step="0.5" /></div>
          <div class="field"><label class="field-label" for="cf-m">Magenta %</label><input id="cf-m" class="input mono" type="number" min="0" max="100" step="0.5" /></div>
          <div class="field"><label class="field-label" for="cf-y">Yellow %</label><input id="cf-y" class="input mono" type="number" min="0" max="100" step="0.5" /></div>
          <div class="field"><label class="field-label" for="cf-k">Key / Black %</label><input id="cf-k" class="input mono" type="number" min="0" max="100" step="0.5" /></div>
        </div>`;
      ['cf-c', 'cf-m', 'cf-y', 'cf-k'].forEach((id) => {
        focusEl.querySelector(`#${id}`).addEventListener('input', () => {
          const rgb = C.cmykToRgb(
            Number(focusEl.querySelector('#cf-c').value) || 0,
            Number(focusEl.querySelector('#cf-m').value) || 0,
            Number(focusEl.querySelector('#cf-y').value) || 0,
            Number(focusEl.querySelector('#cf-k').value) || 0
          );
          state = { ...rgb, a: 1 };
          sync('focus');
        });
      });
    } else if (focusSpace === 'oklch') {
      focusEl.innerHTML = `
        <div class="form-grid-3">
          <div class="field"><label class="field-label" for="cf-L">Lightness L (0–1)</label><input id="cf-L" class="input mono" type="number" min="0" max="1" step="0.01" /></div>
          <div class="field"><label class="field-label" for="cf-C">Chroma C (0–0.4)</label><input id="cf-C" class="input mono" type="number" min="0" max="0.5" step="0.005" /></div>
          <div class="field"><label class="field-label" for="cf-H">Hue H (0–360°)</label><input id="cf-H" class="input mono" type="number" min="0" max="360" step="1" /></div>
        </div>
        <div id="oklch-gamut" style="margin-top:8px"></div>`;
      ['cf-L', 'cf-C', 'cf-H'].forEach((id) => {
        focusEl.querySelector(`#${id}`).addEventListener('input', () => {
          const res = C.oklchToRgb(
            Number(focusEl.querySelector('#cf-L').value) || 0,
            Number(focusEl.querySelector('#cf-C').value) || 0,
            Number(focusEl.querySelector('#cf-H').value) || 0
          );
          focusEl.querySelector('#oklch-gamut').innerHTML = res.inGamut
            ? '<span class="badge badge-live">Inside sRGB gamut</span>'
            : '<span class="badge badge-warn">Out of sRGB gamut — clipped to nearest sRGB</span>';
          state = { ...res.rgb, a: 1 };
          sync('focus');
        });
      });
    } else if (focusSpace === 'lab') {
      focusEl.innerHTML = `
        <div class="form-grid-3">
          <div class="field"><label class="field-label" for="cf-L">CIE L* (0–100)</label><input id="cf-L" class="input mono" type="number" min="0" max="100" step="0.5" /></div>
          <div class="field"><label class="field-label" for="cf-a">CIE a* (-128–127)</label><input id="cf-a" class="input mono" type="number" min="-128" max="127" step="0.5" /></div>
          <div class="field"><label class="field-label" for="cf-b">CIE b* (-128–127)</label><input id="cf-b" class="input mono" type="number" min="-128" max="127" step="0.5" /></div>
        </div>`;
      ['cf-L', 'cf-a', 'cf-b'].forEach((id) => {
        focusEl.querySelector(`#${id}`).addEventListener('input', () => {
          const res = C.labToRgb(
            Number(focusEl.querySelector('#cf-L').value) || 0,
            Number(focusEl.querySelector('#cf-a').value) || 0,
            Number(focusEl.querySelector('#cf-b').value) || 0
          );
          state = { ...res.rgb, a: 1 };
          sync('focus');
        });
      });
    } else if (focusSpace === 'hwb') {
      focusEl.innerHTML = `
        <div class="form-grid-3">
          <div class="field"><label class="field-label" for="cf-h">Hue (0–360°)</label><input id="cf-h" class="input mono" type="number" min="0" max="360" step="1" /></div>
          <div class="field"><label class="field-label" for="cf-w">Whiteness (0–100%)</label><input id="cf-w" class="input mono" type="number" min="0" max="100" step="0.5" /></div>
          <div class="field"><label class="field-label" for="cf-b">Blackness (0–100%)</label><input id="cf-b" class="input mono" type="number" min="0" max="100" step="0.5" /></div>
        </div>`;
      ['cf-h', 'cf-w', 'cf-b'].forEach((id) => {
        focusEl.querySelector(`#${id}`).addEventListener('input', () => {
          const rgb = C.hwbToRgb(
            Number(focusEl.querySelector('#cf-h').value) || 0,
            Number(focusEl.querySelector('#cf-w').value) || 0,
            Number(focusEl.querySelector('#cf-b').value) || 0
          );
          state = { ...rgb, a: 1 };
          sync('focus');
        });
      });
    }
  }

  function sync(source = 'init') {
    errEl.hidden = true;
    const hdr = renderColorHeader(state);
    swatchEl.style.background = hdr.cssBg;
    wcagEl.innerHTML = hdr.badges;
    if (source !== 'picker') pickerEl.value = hdr.hex;
    if (source !== 'any') anyEl.value = C.rgbaToHex(state, state.a < 1);

    const hsl = C.rgbToHsl(state.r, state.g, state.b);
    const hsv = C.rgbToHsv(state.r, state.g, state.b);
    const cmyk = C.rgbToCmyk(state.r, state.g, state.b);
    const hwb = C.rgbToHwb(state.r, state.g, state.b);
    const xyz = C.rgbToXyz(state.r, state.g, state.b);
    const lab = C.rgbToLab(state.r, state.g, state.b);
    const oklab = C.rgbToOklab(state.r, state.g, state.b);
    const oklch = C.rgbToOklch(state.r, state.g, state.b);

    if (source !== 'focus') {
      if (focusSpace === 'rgb') {
        focusEl.querySelector('#cf-r').value = state.r;
        focusEl.querySelector('#cf-g').value = state.g;
        focusEl.querySelector('#cf-b').value = state.b;
        focusEl.querySelector('#cf-a').value = state.a;
      } else if (focusSpace === 'hsl') {
        focusEl.querySelector('#cf-h').value = hsl.h;
        focusEl.querySelector('#cf-s').value = hsl.s;
        focusEl.querySelector('#cf-l').value = hsl.l;
      } else if (focusSpace === 'hsv') {
        focusEl.querySelector('#cf-h').value = hsv.h;
        focusEl.querySelector('#cf-s').value = hsv.s;
        focusEl.querySelector('#cf-v').value = hsv.v;
      } else if (focusSpace === 'cmyk') {
        focusEl.querySelector('#cf-c').value = cmyk.c;
        focusEl.querySelector('#cf-m').value = cmyk.m;
        focusEl.querySelector('#cf-y').value = cmyk.y;
        focusEl.querySelector('#cf-k').value = cmyk.k;
      } else if (focusSpace === 'oklch') {
        focusEl.querySelector('#cf-L').value = oklch.L;
        focusEl.querySelector('#cf-C').value = oklch.C;
        focusEl.querySelector('#cf-H').value = oklch.H;
      } else if (focusSpace === 'lab') {
        focusEl.querySelector('#cf-L').value = lab.L;
        focusEl.querySelector('#cf-a').value = lab.a;
        focusEl.querySelector('#cf-b').value = lab.b;
      } else if (focusSpace === 'hwb') {
        focusEl.querySelector('#cf-h').value = hwb.h;
        focusEl.querySelector('#cf-w').value = hwb.w;
        focusEl.querySelector('#cf-b').value = hwb.b;
      }
    }

    const rgbStr = state.a < 1 ? `rgba(${state.r}, ${state.g}, ${state.b}, ${state.a})` : `rgb(${state.r}, ${state.g}, ${state.b})`;
    outEl.innerHTML = [
      kvRow('HEX', C.rgbaToHex(state, state.a < 1)),
      kvRow('RGB / RGBA', rgbStr),
      kvRow('HSL', `hsl(${hsl.h}deg ${hsl.s}% ${hsl.l}%)`),
      kvRow('HSV / HSB', `hsv(${hsv.h}°, ${hsv.s}%, ${hsv.v}%)`),
      kvRow('CMYK', `cmyk(${cmyk.c}%, ${cmyk.m}%, ${cmyk.y}%, ${cmyk.k}%)`),
      kvRow('OKLCH (CSS 4)', `oklch(${(oklch.L * 100).toFixed(2)}% ${oklch.C} ${oklch.H})`),
      kvRow('OKLab', `oklab(${oklab.L} ${oklab.a} ${oklab.b})`),
      kvRow('CIE LAB (D65)', `lab(${lab.L}% ${lab.a} ${lab.b})`),
      kvRow('CIE XYZ (D65)', `${xyz.x}, ${xyz.y}, ${xyz.z}`),
      kvRow('HWB (CSS 4)', `hwb(${hwb.h} ${hwb.w}% ${hwb.b}%)`),
    ].join('');
  }

  pickerEl.addEventListener('input', () => {
    const parsed = C.hexToRgba(pickerEl.value);
    if (parsed) { state = { ...parsed, a: state.a }; sync('picker'); }
  });

  anyEl.addEventListener('input', () => {
    const parsed = C.parseColorString(anyEl.value);
    if (!parsed) {
      errEl.textContent = 'Enter a valid HEX (#0d6e6e), rgb(), hsl(), hwb(), oklch(), or CSS color name.';
      errEl.hidden = false;
      return;
    }
    state = parsed;
    sync('any');
  });

  buildFocusControls();
  sync('init');
}

const VIEWS = {
  'hex-rgb': (c) => mountUniversalColorSpace(c, { title: 'HEX ↔ RGB / RGBA', description: 'Convert between 3/4/6/8-digit HEX and RGB(A) with live WCAG contrast ratios.', focusSpace: 'rgb' }),
  'rgb-hsl': (c) => mountUniversalColorSpace(c, { title: 'RGB ↔ HSL / HSLA', description: 'Edit Hue, Saturation, and Lightness or paste any CSS color notation.', focusSpace: 'hsl' }),
  'rgb-hsv': (c) => mountUniversalColorSpace(c, { title: 'RGB ↔ HSV / HSB', description: 'Hue, Saturation, and Value/Brightness conversion for Figma, Photoshop, and Blender.', focusSpace: 'hsv' }),
  'rgb-cmyk': (c) => mountUniversalColorSpace(c, { title: 'RGB / HEX ↔ CMYK', description: 'Convert digital sRGB colors to and from CMYK print percentages.', focusSpace: 'cmyk' }),
  'rgb-oklch': (c) => mountUniversalColorSpace(c, { title: 'RGB / HEX ↔ OKLCH / OKLAB', description: 'Perceptually uniform CSS Color Level 4 OKLCH with live sRGB gamut check.', focusSpace: 'oklch' }),
  'rgb-lab': (c) => mountUniversalColorSpace(c, { title: 'RGB / HEX ↔ CIE LAB / XYZ', description: 'Device-independent CIE 1931 XYZ and CIELAB (D65) conversions.', focusSpace: 'lab' }),
  'rgb-hwb': (c) => mountUniversalColorSpace(c, { title: 'RGB / HEX ↔ HWB', description: 'Intuitive CSS Hue-Whiteness-Blackness color mixing notation.', focusSpace: 'hwb' }),

  'css-color-names'(container) {
    container.innerHTML = `
      <div class="stage-header">
        <div>
          <h2>CSS Named Colors ↔ HEX / RGB</h2>
          <p>Search all 148 standard W3C CSS named colors or pick any color to find the perceptually closest CSS names.</p>
        </div>
        <span class="badge badge-live">148 W3C Names</span>
      </div>
      <div class="form-grid">
        <div class="field">
          <label class="field-label" for="cn-pick">Find Nearest Named Colors</label>
          <div class="input-row">
            <input id="cn-picker" type="color" value="#6495ed" style="width:48px;height:40px;padding:2px;border:1px solid var(--border);border-radius:6px;background:var(--bg-surface)" />
            <input id="cn-input" class="input mono" type="text" value="cornflowerblue" placeholder="Type name or #hex…" />
          </div>
        </div>
        <div class="field">
          <label class="field-label" for="cn-filter">Filter All 148 Names</label>
          <input id="cn-filter" class="input" type="search" placeholder="e.g. blue, slate, coral…" />
        </div>
      </div>
      <div class="section-gap">
        <h3 class="section-label">Closest Matches (OKLab Perceptual Distance)</h3>
        <div class="swatch-grid" id="cn-nearest"></div>
      </div>
      <div class="section-gap">
        <h3 class="section-label">CSS Named Colors Directory</h3>
        <div class="swatch-grid" id="cn-all" style="max-height:320px;overflow-y:auto;padding:2px"></div>
      </div>
    `;

    const picker = container.querySelector('#cn-picker');
    const inp = container.querySelector('#cn-input');
    const filt = container.querySelector('#cn-filter');
    const nearestEl = container.querySelector('#cn-nearest');
    const allEl = container.querySelector('#cn-all');

    const card = (name, hex) => `
      <button type="button" class="swatch-card" data-copy="${esc(hex)}" title="Click to copy ${esc(hex)}">
        <span class="swatch-chip" style="background:${esc(hex)}"></span>
        <div class="swatch-meta">
          <div style="font-weight:600;overflow:hidden;text-overflow:ellipsis">${esc(name)}</div>
          <div class="mono" style="color:var(--ink-muted)">${esc(hex)}</div>
        </div>
      </button>`;

    function updateNearest() {
      const parsed = C.parseColorString(inp.value);
      if (!parsed) return;
      picker.value = C.rgbaToHex(parsed);
      const matches = C.findNearestCssColors(parsed, 8);
      nearestEl.innerHTML = matches.map((m) => card(m.name, m.hex)).join('');
    }

    function updateAll() {
      const q = filt.value.trim().toLowerCase();
      const entries = Object.entries(C.CSS_NAMED_COLORS).filter(([n, h]) => !q || n.includes(q) || h.includes(q));
      allEl.innerHTML = entries.map(([n, h]) => card(n, h)).join('');
    }

    picker.addEventListener('input', () => { inp.value = picker.value; updateNearest(); });
    inp.addEventListener('input', updateNearest);
    filt.addEventListener('input', updateAll);
    updateNearest();
    updateAll();
  },

  'color-tailwind'(container) {
    container.innerHTML = `
      <div class="stage-header">
        <div>
          <h2>HEX / RGB → Nearest Tailwind CSS Shade</h2>
          <p>Match any brand or design color to the closest Tailwind CSS palette tokens using OKLab perceptual distance.</p>
        </div>
      </div>
      <div class="swatch-hero">
        <div class="swatch-box" id="tw-swatch"></div>
        <div class="field" style="justify-content:center">
          <label class="field-label" for="tw-input">Source Color</label>
          <div class="input-row">
            <input id="tw-picker" type="color" value="#0d6e6e" style="width:48px;height:40px;padding:2px;border:1px solid var(--border);border-radius:6px;background:var(--bg-surface)" />
            <input id="tw-input" class="input mono" type="text" value="#0d6e6e" />
          </div>
        </div>
      </div>
      <div class="section-gap">
        <h3 class="section-label">Closest Tailwind Palette Tokens (Click to copy)</h3>
        <div class="swatch-grid" id="tw-matches"></div>
      </div>
      <div class="kv-list section-gap" id="tw-classes"></div>
    `;

    const sw = container.querySelector('#tw-swatch');
    const picker = container.querySelector('#tw-picker');
    const inp = container.querySelector('#tw-input');
    const matchesEl = container.querySelector('#tw-matches');
    const classesEl = container.querySelector('#tw-classes');

    function update() {
      const rgb = C.parseColorString(inp.value);
      if (!rgb) return;
      const hex = C.rgbaToHex(rgb);
      sw.style.background = hex;
      picker.value = hex;
      const best = C.findNearestTailwind(rgb, 10);
      matchesEl.innerHTML = best
        .map(
          (m) => `
          <button type="button" class="swatch-card" data-copy="${esc(m.token)}">
            <span class="swatch-chip" style="background:${esc(m.hex)}"></span>
            <div class="swatch-meta">
              <div style="font-weight:700">${esc(m.token)}</div>
              <div class="mono" style="color:var(--ink-muted)">${esc(m.hex)}</div>
            </div>
          </button>`
        )
        .join('');

      const top = best[0];
      classesEl.innerHTML = [
        kvRow('Closest Token', `${top.token} (${top.hex})`, top.token),
        kvRow('Background Utility', `bg-${top.token}`),
        kvRow('Text Utility', `text-${top.token}`),
        kvRow('Border Utility', `border-${top.token}`),
      ].join('');
    }

    picker.addEventListener('input', () => { inp.value = picker.value; update(); });
    inp.addEventListener('input', update);
    update();
  },

  'color-ansi'(container) {
    container.innerHTML = `
      <div class="stage-header">
        <div>
          <h2>HEX / RGB ↔ ANSI Terminal Codes</h2>
          <p>Convert any color into 16-color, xterm-256, and 24-bit TrueColor ANSI escape sequences for CLI tools.</p>
        </div>
      </div>
      <div class="swatch-hero">
        <div class="swatch-box" id="ansi-swatch"></div>
        <div class="field" style="justify-content:center">
          <label class="field-label" for="ansi-input">Color</label>
          <div class="input-row">
            <input id="ansi-picker" type="color" value="#3cbab5" style="width:48px;height:40px;padding:2px;border:1px solid var(--border);border-radius:6px;background:var(--bg-surface)" />
            <input id="ansi-input" class="input mono" type="text" value="#3cbab5" />
          </div>
        </div>
      </div>
      <div class="kv-list" id="ansi-rows"></div>
    `;

    const sw = container.querySelector('#ansi-swatch');
    const picker = container.querySelector('#ansi-picker');
    const inp = container.querySelector('#ansi-input');
    const rowsEl = container.querySelector('#ansi-rows');

    function update() {
      const rgb = C.parseColorString(inp.value);
      if (!rgb) return;
      const hex = C.rgbaToHex(rgb);
      sw.style.background = hex;
      picker.value = hex;
      const a = C.rgbToAnsi(rgb.r, rgb.g, rgb.b);
      rowsEl.innerHTML = [
        kvRow('24-Bit TrueColor Foreground', a.fgTrue),
        kvRow('24-Bit TrueColor Background', a.bgTrue),
        kvRow('xterm-256 Code Index', String(a.code256)),
        kvRow('xterm-256 Foreground', a.fg256),
        kvRow('xterm-256 Background', a.bg256),
        kvRow(`ANSI 16-Color (${a.name16}) FG`, a.fg16),
        kvRow(`ANSI 16-Color (${a.name16}) BG`, a.bg16),
        kvRow('Bash Example', `printf "${a.fgTrue}Hello converters.dev\\x1b[0m\\n"`),
      ].join('');
    }

    picker.addEventListener('input', () => { inp.value = picker.value; update(); });
    inp.addEventListener('input', update);
    update();
  },

  'kelvin-rgb'(container) {
    container.innerHTML = `
      <div class="stage-header">
        <div>
          <h2>Kelvin Color Temperature ↔ RGB / HEX</h2>
          <p>Approximate blackbody radiation color from 1,000 K (candlelight) to 40,000 K (clear blue sky), or estimate CCT from any RGB color.</p>
        </div>
      </div>
      <div class="swatch-hero">
        <div class="swatch-box" id="kel-swatch"></div>
        <div class="field" style="justify-content:center">
          <label class="field-label" for="kel-num">
            Color Temperature (Kelvin)
            <span class="mono" id="kel-label" style="font-weight:700">6500 K</span>
          </label>
          <input id="kel-range" type="range" min="1000" max="20000" step="50" value="6500" style="width:100%" />
          <div class="input-row">
            <input id="kel-num" class="input mono" type="number" min="1000" max="40000" step="100" value="6500" />
            <input id="kel-hex" class="input mono" type="text" placeholder="#ffffff" />
          </div>
        </div>
      </div>
      <div class="preset-row">
        <button type="button" class="preset-btn" data-k="1850">Candle (1850 K)</button>
        <button type="button" class="preset-btn" data-k="2700">Warm LED (2700 K)</button>
        <button type="button" class="preset-btn" data-k="3200">Halogen (3200 K)</button>
        <button type="button" class="preset-btn" data-k="5000">D50 Horizon (5000 K)</button>
        <button type="button" class="preset-btn" data-k="6500">D65 Daylight (6500 K)</button>
        <button type="button" class="preset-btn" data-k="9000">Overcast Sky (9000 K)</button>
        <button type="button" class="preset-btn" data-k="15000">Deep Blue Sky (15000 K)</button>
      </div>
      <div class="kv-list section-gap" id="kel-rows"></div>
    `;

    const sw = container.querySelector('#kel-swatch');
    const range = container.querySelector('#kel-range');
    const num = container.querySelector('#kel-num');
    const hexEl = container.querySelector('#kel-hex');
    const lbl = container.querySelector('#kel-label');
    const rowsEl = container.querySelector('#kel-rows');

    function fromKelvin(k) {
      const clamped = Math.max(1000, Math.min(40000, Number(k) || 6500));
      const rgb = C.kelvinToRgb(clamped);
      const hex = C.rgbaToHex(rgb);
      sw.style.background = hex;
      lbl.textContent = `${Math.round(clamped)} K`;
      range.value = Math.min(20000, Math.round(clamped));
      num.value = Math.round(clamped);
      hexEl.value = hex;
      const hsl = C.rgbToHsl(rgb.r, rgb.g, rgb.b);
      rowsEl.innerHTML = [
        kvRow('Temperature', `${Math.round(clamped)} K`, String(Math.round(clamped))),
        kvRow('HEX', hex),
        kvRow('RGB', `rgb(${rgb.r}, ${rgb.g}, ${rgb.b})`),
        kvRow('HSL', `hsl(${hsl.h}deg ${hsl.s}% ${hsl.l}%)`),
      ].join('');
    }

    range.addEventListener('input', () => fromKelvin(range.value));
    num.addEventListener('input', () => fromKelvin(num.value));
    hexEl.addEventListener('input', () => {
      const rgb = C.parseColorString(hexEl.value);
      if (!rgb) return;
      const est = C.rgbToApproxKelvin(rgb.r, rgb.g, rgb.b);
      sw.style.background = C.rgbaToHex(rgb);
      lbl.textContent = `~${est} K (McCamy CCT)`;
      num.value = est;
      range.value = Math.min(20000, est);
    });
    container.querySelectorAll('[data-k]').forEach((b) => b.addEventListener('click', () => fromKelvin(b.dataset.k)));
    fromKelvin(6500);
  },
};

export function renderColorConverter(converterId, container) {
  const fn = VIEWS[converterId] || VIEWS['hex-rgb'];
  return fn(container) || null;
}
