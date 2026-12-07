/**
 * Interactive UI views for all 10 Text, Strings & Linguistics converters.
 */

import * as T from './textStringsEngine.js';
import { kvRow, mountSplitConverter } from './uiHelpers.js';

const VIEWS = {
  'case-converter'(container) {
    container.innerHTML = `
      <div class="stage-header">
        <div>
          <h2>Case Converter</h2>
          <p>Transform identifiers and prose simultaneously across camelCase, PascalCase, snake_case, kebab-case, CONSTANT_CASE, Title Case, and more.</p>
        </div>
      </div>
      <div class="field">
        <label class="field-label" for="cc-in">Input Text or Identifier</label>
        <input id="cc-in" class="input input-lg mono" type="text" value="convertUnixTimestampToISO8601" />
      </div>
      <div class="kv-list section-gap" id="cc-rows"></div>
    `;
    const inp = container.querySelector('#cc-in'), rowsEl = container.querySelector('#cc-rows');
    function update() {
      const c = T.convertAllCases(inp.value);
      rowsEl.innerHTML = [
        kvRow('camelCase', c.camel),
        kvRow('PascalCase', c.pascal),
        kvRow('snake_case', c.snake),
        kvRow('CONSTANT_CASE', c.constant),
        kvRow('kebab-case', c.kebab),
        kvRow('COBOL-CASE', c.cobol),
        kvRow('Train-Case', c.train),
        kvRow('dot.case', c.dot),
        kvRow('path/case', c.path),
        kvRow('Title Case', c.title),
        kvRow('Sentence case', c.sentence),
        kvRow('UPPER CASE', c.upper),
        kvRow('lower case', c.lower),
      ].join('');
    }
    inp.addEventListener('input', update);
    update();
  },

  slugify(container) {
    container.innerHTML = `
      <div class="stage-header">
        <div>
          <h2>Text → URL Slug</h2>
          <p>Transliterate diacritics and generate clean, SEO-friendly URL slugs.</p>
        </div>
      </div>
      <div class="toolbar">
        <div class="toolbar-group">
          <select id="sl-sep" class="select" style="width:150px;height:32px;font-size:0.82rem">
            <option value="-" selected>Hyphen (-)</option>
            <option value="_">Underscore (_)</option>
          </select>
          <label class="check-label"><input type="checkbox" id="sl-lower" checked /> Lowercase</label>
          <label class="check-label">Max len: <input id="sl-max" class="input mono" type="number" min="0" value="0" style="width:74px;height:30px" /></label>
        </div>
      </div>
      <div class="field">
        <label class="field-label" for="sl-in">Title or Headline</label>
        <input id="sl-in" class="input input-lg" type="text" value="Über-Fast Browser Converters: 100% Client-Side & Café-Ready!" />
      </div>
      <div class="kv-list section-gap" id="sl-rows"></div>
    `;
    const inp = container.querySelector('#sl-in'), sep = container.querySelector('#sl-sep');
    const low = container.querySelector('#sl-lower'), max = container.querySelector('#sl-max'), rows = container.querySelector('#sl-rows');
    function update() {
      const slug = T.toSlug(inp.value, { separator: sep.value, lower: low.checked, maxLength: Number(max.value) || 0 });
      rows.innerHTML = [
        kvRow('URL Slug', slug),
        kvRow('Full Path Preview', `https://converters.dev/${slug}`),
        kvRow('Length', `${slug.length} chars`, String(slug.length)),
      ].join('');
    }
    [inp, sep, low, max].forEach((e) => e.addEventListener('input', update));
    sep.addEventListener('change', update);
    low.addEventListener('change', update);
    update();
  },

  'line-endings'(container) {
    return mountSplitConverter(container, {
      title: 'Line Endings Converter (LF ↔ CRLF ↔ CR)',
      description: 'Inspect and normalize Unix (LF), Windows/HTTP (CRLF), and legacy Mac (CR) newline sequences.',
      leftLabel: 'Input Text',
      rightLabel: 'Normalized Output',
      bidirectional: false,
      initialLeft: 'First line\nSecond line\nThird line',
      optionsHtml: `
        <select id="le-target" class="select" style="width:190px;height:32px;font-size:0.82rem">
          <option value="lf" selected>LF (\\n — Unix / macOS)</option>
          <option value="crlf">CRLF (\\r\\n — Windows / HTTP)</option>
          <option value="cr">CR (\\r — Classic Mac)</option>
        </select>
      `,
      forward(val, { container }) {
        const stats = T.inspectLineEndings(val);
        const out = T.convertLineEndings(val, container.querySelector('#le-target').value);
        const outStats = T.inspectLineEndings(out);
        return {
          output: out,
          extraHtml: `<div class="stat-row">
            <span class="stat-pill">Input: <strong>${stats.lf} LF · ${stats.crlf} CRLF · ${stats.cr} CR</strong></span>
            <span class="stat-pill">Output: <strong>${outStats.lf} LF · ${outStats.crlf} CRLF · ${outStats.cr} CR</strong></span>
            <span class="stat-pill">Lines: <strong>${stats.lines}</strong></span>
          </div>`,
        };
      },
    });
  },

  'tabs-spaces'(container) {
    return mountSplitConverter(container, {
      title: 'Tabs ↔ Spaces Indentation',
      description: 'Convert leading or all tabs to spaces and spaces back to tabs with configurable indent width.',
      leftLabel: 'Spaces',
      rightLabel: 'Tabs',
      initialLeft: 'function greet(name) {\n  if (name) {\n    return `Hello, ${name}`;\n  }\n}',
      optionsHtml: `
        <div class="toolbar-group">
          <label class="check-label">Width:
            <select id="ts-w" class="select" style="width:95px;height:32px;font-size:0.82rem">
              <option value="2" selected>2 spaces</option>
              <option value="4">4 spaces</option>
              <option value="8">8 spaces</option>
            </select>
          </label>
          <label class="check-label"><input type="checkbox" id="ts-lead" checked /> Leading indentation only</label>
        </div>
      `,
      forward: (val, { container }) => T.spacesToTabs(val, Number(container.querySelector('#ts-w').value), container.querySelector('#ts-lead').checked),
      backward: (val, { container }) => T.tabsToSpaces(val, Number(container.querySelector('#ts-w').value), container.querySelector('#ts-lead').checked),
    });
  },

  'full-half-width'(container) {
    return mountSplitConverter(container, {
      title: 'Full-Width ↔ Half-Width Characters',
      description: 'Convert between ASCII Half-Width (Han-kaku) and CJK Full-Width (Zen-kaku) characters.',
      leftLabel: 'Half-Width (ASCII)',
      rightLabel: 'Full-Width (Zen-kaku)',
      initialLeft: 'Hello World! 12345 (converters.dev)',
      forward: (val) => T.toFullWidth(val),
      backward: (val) => T.toHalfWidth(val),
    });
  },

  'unicode-normalize'(container) {
    container.innerHTML = `
      <div class="stage-header">
        <div>
          <h2>Unicode Normalization &amp; Diacritics</h2>
          <p>Compare NFC, NFD, NFKC, NFKD canonical/compatibility forms and strip accents to clean ASCII.</p>
        </div>
      </div>
      <div class="field">
        <label class="field-label" for="un-in">Input Unicode Text</label>
        <input id="un-in" class="input input-lg" type="text" value="Café résumé naïve — ﬁle № 1 (Straße, Łódź)" />
      </div>
      <div class="kv-list section-gap" id="un-rows"></div>
    `;
    const inp = container.querySelector('#un-in'), rowsEl = container.querySelector('#un-rows');
    const codeLen = (s) => `${s.length} UTF-16 units`;
    function update() {
      const s = inp.value;
      const nfc = s.normalize('NFC'), nfd = s.normalize('NFD'), nfkc = s.normalize('NFKC'), nfkd = s.normalize('NFKD');
      const ascii = T.stripDiacritics(s);
      rowsEl.innerHTML = [
        kvRow('ASCII (Diacritics Stripped)', ascii),
        kvRow(`NFC (${codeLen(nfc)})`, nfc),
        kvRow(`NFD (${codeLen(nfd)})`, nfd),
        kvRow(`NFKC (${codeLen(nfkc)})`, nfkc),
        kvRow(`NFKD (${codeLen(nfkd)})`, nfkd),
      ].join('');
    }
    inp.addEventListener('input', update);
    update();
  },

  'smart-quotes'(container) {
    return mountSplitConverter(container, {
      title: 'Smart / Curly Quotes ↔ Straight Quotes',
      description: 'Convert straight ASCII quotes, --/--- dashes, and ... ellipses into typographic punctuation and back.',
      leftLabel: 'Straight ASCII',
      rightLabel: 'Smart Typography',
      initialLeft: `"Hello," she said -- it's a "great" day... really---truly!`,
      forward: (val) => T.toSmartQuotes(val),
      backward: (val) => T.toStraightQuotes(val),
    });
  },

  'unicode-styles'(container) {
    container.innerHTML = `
      <div class="stage-header">
        <div>
          <h2>Text ↔ Unicode Mathematical Styling</h2>
          <p>Generate bold, italic, monospace, double-struck, small caps, superscript, subscript, and upside-down Unicode text.</p>
        </div>
      </div>
      <div class="field">
        <label class="field-label" for="us-in">Input Text</label>
        <input id="us-in" class="input input-lg" type="text" value="converters.dev 2026" />
      </div>
      <div class="kv-list section-gap" id="us-rows"></div>
    `;
    const inp = container.querySelector('#us-in'), rowsEl = container.querySelector('#us-rows');
    function update() {
      const u = T.unicodeStyles(inp.value);
      rowsEl.innerHTML = [
        kvRow('Math Bold (Serif)', u.bold),
        kvRow('Math Bold (Sans)', u.sansBold),
        kvRow('Math Italic', u.italic),
        kvRow('Monospace', u.monospace),
        kvRow('Double-Struck', u.doubleStruck),
        kvRow('Small Caps', u.smallCaps),
        kvRow('Superscript', u.superscript),
        kvRow('Subscript', u.subscript),
        kvRow('Upside-Down', u.upsideDown),
      ].join('');
    }
    inp.addEventListener('input', update);
    update();
  },

  'plural-singular'(container) {
    return mountSplitConverter(container, {
      title: 'English Singular ↔ Plural',
      description: 'Batch-inflect English nouns (one per line) including common irregulars like person/people, datum/data, matrix/matrices.',
      leftLabel: 'Singular (one per line)',
      rightLabel: 'Plural (one per line)',
      initialLeft: 'person\nchild\nmatrix\nindex\nleaf\ncity\nbox\nstatus\ndatum',
      forward: (val) => val.split('\n').map((l) => (l.trim() ? T.pluralize(l) : '')).join('\n'),
      backward: (val) => val.split('\n').map((l) => (l.trim() ? T.singularize(l) : '')).join('\n'),
    });
  },

  'list-delimiter'(container) {
    return mountSplitConverter(container, {
      title: 'List Converter (Lines ↔ Comma / JSON / SQL IN)',
      description: 'Reformat newline or comma-separated lists into JSON arrays, SQL IN clauses, quoted CSV, or Markdown bullets.',
      leftLabel: 'Items (lines or comma-separated)',
      rightLabel: 'Formatted List',
      bidirectional: false,
      initialLeft: 'apple\nbanana\ncherry\napple\ndate',
      optionsHtml: `
        <div class="toolbar-group">
          <select id="ld-fmt" class="select" style="width:190px;height:32px;font-size:0.82rem">
            <option value="json" selected>JSON Array</option>
            <option value="sql-in">SQL IN ('a', 'b')</option>
            <option value="quoted-csv">Quoted CSV ("a", "b")</option>
            <option value="comma">Comma-separated</option>
            <option value="markdown">Markdown Bullet List</option>
            <option value="lines">One Per Line</option>
          </select>
          <label class="check-label"><input type="checkbox" id="ld-dedupe" checked /> Deduplicate</label>
          <label class="check-label"><input type="checkbox" id="ld-sort" /> Sort A→Z</label>
        </div>
      `,
      forward: (val, { container }) =>
        T.transformList(val, {
          format: container.querySelector('#ld-fmt').value,
          dedupe: container.querySelector('#ld-dedupe').checked,
          sort: container.querySelector('#ld-sort').checked,
        }),
    });
  },
};

export function renderTextStringsConverter(converterId, container) {
  const fn = VIEWS[converterId] || VIEWS['case-converter'];
  return fn(container) || null;
}
