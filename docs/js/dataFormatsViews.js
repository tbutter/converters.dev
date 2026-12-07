/**
 * Interactive UI views for all 16 Data Formats & Serialization converters.
 */

import * as D from './dataFormatsEngine.js';
import { mountSplitConverter } from './uiHelpers.js';

const SAMPLE_JSON = JSON.stringify(
  {
    service: 'converters.dev',
    version: 2,
    clientOnly: true,
    limits: { maxBytes: 1048576, timeoutMs: 5000 },
    tags: ['fast', 'offline', 'developer'],
  },
  null,
  2
);

const SAMPLE_ARRAY_JSON = JSON.stringify(
  [
    { id: 1, name: 'Ada Lovelace', role: 'Architect', active: true },
    { id: 2, name: 'Alan Turing', role: 'Cryptanalyst', active: true },
    { id: 3, name: 'Grace Hopper', role: 'Compiler Lead', active: false },
  ],
  null,
  2
);

const SAMPLE_CSV = `id,name,role,active
1,Ada Lovelace,Architect,true
2,Alan Turing,Cryptanalyst,true
3,Grace Hopper,Compiler Lead,false`;

function parseInputToRows(val) {
  const trimmed = val.trim();
  if (trimmed.startsWith('[') || trimmed.startsWith('{')) {
    const csv = D.jsonToCsv(JSON.parse(trimmed));
    return D.parseCsv(csv);
  }
  return D.parseCsv(trimmed);
}

const VIEWS = {
  'json-yaml'(container) {
    return mountSplitConverter(container, {
      title: 'JSON ↔ YAML',
      description: 'Convert structured payloads between JSON and clean indented YAML.',
      leftLabel: 'JSON',
      rightLabel: 'YAML',
      initialLeft: SAMPLE_JSON,
      forward: (val) => (val.trim() ? D.toYaml(JSON.parse(val)) : ''),
      backward: (val) => (val.trim() ? JSON.stringify(D.parseYaml(val), null, 2) : ''),
    });
  },

  'json-toml'(container) {
    return mountSplitConverter(container, {
      title: 'JSON ↔ TOML',
      description: 'Convert application configuration between JSON objects and TOML tables.',
      leftLabel: 'JSON',
      rightLabel: 'TOML',
      initialLeft: SAMPLE_JSON,
      forward: (val) => (val.trim() ? D.toToml(JSON.parse(val)) : ''),
      backward: (val) => (val.trim() ? JSON.stringify(D.parseToml(val), null, 2) : ''),
    });
  },

  'json-xml'(container) {
    return mountSplitConverter(container, {
      title: 'JSON ↔ XML',
      description: 'Convert between JSON objects (using @attr and #text conventions) and XML documents.',
      leftLabel: 'JSON',
      rightLabel: 'XML',
      initialLeft: JSON.stringify({ catalog: { '@version': '1.0', item: [{ '@id': '1', name: 'Unix Timestamp' }, { '@id': '2', name: 'Cron' }] } }, null, 2),
      forward(val) {
        if (!val.trim()) return '';
        const parsed = JSON.parse(val);
        const keys = Object.keys(parsed);
        if (keys.length === 1 && !Array.isArray(parsed)) {
          return D.jsonToXml(parsed[keys[0]], keys[0]);
        }
        return D.jsonToXml(parsed, 'root');
      },
      backward: (val) => (val.trim() ? JSON.stringify(D.xmlToJson(val), null, 2) : ''),
    });
  },

  'json-csv'(container) {
    return mountSplitConverter(container, {
      title: 'JSON ↔ CSV / TSV',
      description: 'Flatten JSON arrays to RFC 4180 CSV/TSV or parse CSV back to typed JSON objects.',
      leftLabel: 'JSON Array',
      rightLabel: 'CSV / TSV',
      initialLeft: SAMPLE_ARRAY_JSON,
      optionsHtml: `
        <select id="jc-delim" class="select" style="width:160px;height:32px;font-size:0.82rem">
          <option value="," selected>Comma (CSV)</option>
          <option value="\t">Tab (TSV)</option>
          <option value=";">Semicolon (;)</option>
        </select>
      `,
      forward: (val, { container }) => (val.trim() ? D.jsonToCsv(JSON.parse(val), container.querySelector('#jc-delim').value) : ''),
      backward: (val, { container }) => (val.trim() ? JSON.stringify(D.csvToJson(val, container.querySelector('#jc-delim').value), null, 2) : ''),
    });
  },

  'json-ndjson'(container) {
    return mountSplitConverter(container, {
      title: 'JSON Array ↔ NDJSON (JSON Lines)',
      description: 'Convert between pretty-printed JSON arrays and newline-delimited JSON streams.',
      leftLabel: 'JSON Array',
      rightLabel: 'NDJSON (.jsonl)',
      initialLeft: SAMPLE_ARRAY_JSON,
      forward: (val) => (val.trim() ? D.jsonToNdjson(val) : ''),
      backward: (val) => (val.trim() ? D.ndjsonToJson(val) : ''),
    });
  },

  'json-json5'(container) {
    return mountSplitConverter(container, {
      title: 'JSON5 / JSONC → Strict JSON',
      description: 'Strip single/multi-line comments, trailing commas, single quotes, unquoted keys, and hex numbers into strict JSON.',
      leftLabel: 'JSON5 / JSONC',
      rightLabel: 'Strict JSON',
      bidirectional: false,
      initialLeft: `{
  // Comment allowed in JSON5 / JSONC
  unquotedKey: 'single-quoted string',
  hexMask: 0xFF,
  /* trailing comma below */
  features: ['comments', 'trailing-commas',],
}`,
      forward: (val) => (val.trim() ? D.json5ToStrictJson(val) : ''),
    });
  },

  'json-env-ini'(container) {
    return mountSplitConverter(container, {
      title: 'JSON ↔ .env / INI / Java .properties',
      description: 'Convert nested JSON configs to flat .env, INI sections, or Java .properties and back.',
      leftLabel: 'JSON',
      rightLabel: '.env / INI / .properties',
      initialLeft: JSON.stringify({ app: { host: '0.0.0.0', port: 8080 }, debug: true }, null, 2),
      optionsHtml: `
        <select id="ei-fmt" class="select" style="width:185px;height:32px;font-size:0.82rem">
          <option value="env" selected>.env (UPPER_SNAKE)</option>
          <option value="ini">INI ([sections])</option>
          <option value="properties">Java .properties</option>
        </select>
      `,
      forward: (val, { container }) => (val.trim() ? D.jsonToEnvIni(JSON.parse(val), container.querySelector('#ei-fmt').value) : ''),
      backward: (val) => (val.trim() ? JSON.stringify(D.envIniToJson(val), null, 2) : ''),
    });
  },

  'json-querystring'(container) {
    return mountSplitConverter(container, {
      title: 'JSON ↔ URL Query String',
      description: 'Encode nested JSON objects/arrays as bracketed query parameters or parse query strings back to JSON.',
      leftLabel: 'JSON',
      rightLabel: 'Query String',
      initialLeft: JSON.stringify({ q: 'date time', page: 2, filter: { browser: true }, tags: ['utc', 'cron'] }, null, 2),
      forward: (val) => (val.trim() ? D.jsonToQueryString(JSON.parse(val)) : ''),
      backward: (val) => (val.trim() ? JSON.stringify(D.queryStringToJson(val), null, 2) : ''),
    });
  },

  'json-msgpack'(container) {
    return mountSplitConverter(container, {
      title: 'JSON ↔ MessagePack (Hex / Base64)',
      description: 'Encode JSON values into compact MessagePack binary wire format or decode MessagePack back to JSON.',
      leftLabel: 'JSON',
      rightLabel: 'MessagePack Wire Bytes',
      initialLeft: JSON.stringify({ compact: true, schema: 0, items: [1, 2, 3] }, null, 2),
      optionsHtml: `
        <select id="mp-enc" class="select" style="width:150px;height:32px;font-size:0.82rem">
          <option value="hex" selected>Hexadecimal</option>
          <option value="base64">Base64</option>
        </select>
      `,
      forward(val, { container }) {
        if (!val.trim()) return '';
        const bytes = D.encodeMsgPack(JSON.parse(val));
        const enc = container.querySelector('#mp-enc').value;
        return {
          output: D.encodeBinaryWire(bytes, enc),
          extraHtml: `<div class="stat-row"><span class="stat-pill">JSON: <strong>${val.length} B</strong></span><span class="stat-pill">MessagePack: <strong>${bytes.length} B</strong></span></div>`,
        };
      },
      backward(val, { container }) {
        if (!val.trim()) return '';
        const bytes = D.decodeBinaryWire(val, container.querySelector('#mp-enc').value);
        return JSON.stringify(D.decodeMsgPack(bytes), null, 2);
      },
    });
  },

  'json-cbor'(container) {
    return mountSplitConverter(container, {
      title: 'JSON ↔ CBOR (Hex / Base64)',
      description: 'RFC 8949 Concise Binary Object Representation encoder and decoder.',
      leftLabel: 'JSON',
      rightLabel: 'CBOR Wire Bytes',
      initialLeft: JSON.stringify({ alg: -7, ok: true, msg: 'hello cbor' }, null, 2),
      optionsHtml: `
        <select id="cbor-enc" class="select" style="width:150px;height:32px;font-size:0.82rem">
          <option value="hex" selected>Hexadecimal</option>
          <option value="base64">Base64</option>
        </select>
      `,
      forward(val, { container }) {
        if (!val.trim()) return '';
        const bytes = D.encodeCbor(JSON.parse(val));
        const enc = container.querySelector('#cbor-enc').value;
        return {
          output: D.encodeBinaryWire(bytes, enc),
          extraHtml: `<div class="stat-row"><span class="stat-pill">JSON: <strong>${val.length} B</strong></span><span class="stat-pill">CBOR: <strong>${bytes.length} B</strong></span></div>`,
        };
      },
      backward(val, { container }) {
        if (!val.trim()) return '';
        const bytes = D.decodeBinaryWire(val, container.querySelector('#cbor-enc').value);
        return JSON.stringify(D.decodeCbor(bytes), null, 2);
      },
    });
  },

  'csv-delimiters'(container) {
    return mountSplitConverter(container, {
      title: 'CSV ↔ TSV / Pipe / Fixed-Width',
      description: 'Switch delimiters cleanly with proper quoting or align columns into a fixed-width monospace table.',
      leftLabel: 'Input Delimited Text',
      rightLabel: 'Converted Table',
      initialLeft: SAMPLE_CSV,
      optionsHtml: `
        <div class="toolbar-group">
          <label class="check-label">From:
            <select id="cd-from" class="select" style="width:120px;height:32px;font-size:0.82rem">
              <option value="," selected>Comma (,)</option>
              <option value="\t">Tab (TSV)</option>
              <option value="|">Pipe (|)</option>
              <option value=";">Semicolon (;)</option>
            </select>
          </label>
          <label class="check-label">To:
            <select id="cd-to" class="select" style="width:145px;height:32px;font-size:0.82rem">
              <option value="\t" selected>Tab (TSV)</option>
              <option value="|">Pipe (|)</option>
              <option value=";">Semicolon (;)</option>
              <option value=",">Comma (,)</option>
              <option value="fixed">Fixed-Width</option>
            </select>
          </label>
        </div>
      `,
      forward(val, { container }) {
        const rows = D.parseCsv(val, container.querySelector('#cd-from').value);
        const to = container.querySelector('#cd-to').value;
        return to === 'fixed' ? D.csvToFixedWidth(rows) : D.serializeCsv(rows, to);
      },
      backward(val, { container }) {
        const to = container.querySelector('#cd-to').value;
        if (to === 'fixed') return { error: 'Switch target delimiter from Fixed-Width to reverse-convert.' };
        const rows = D.parseCsv(val, to);
        return D.serializeCsv(rows, container.querySelector('#cd-from').value);
      },
    });
  },

  'csv-sql-insert'(container) {
    return mountSplitConverter(container, {
      title: 'CSV / JSON → SQL INSERT Statements',
      description: 'Generate ready-to-run SQL INSERT statements from CSV or JSON arrays.',
      leftLabel: 'CSV or JSON Array',
      rightLabel: 'SQL INSERT Statements',
      bidirectional: false,
      initialLeft: SAMPLE_CSV,
      optionsHtml: `
        <div class="toolbar-group">
          <input id="sqli-table" class="input mono" type="text" value="engineers" style="width:140px;height:32px;font-size:0.82rem" placeholder="Table name" />
          <select id="sqli-dialect" class="select" style="width:140px;height:32px;font-size:0.82rem">
            <option value="postgres" selected>PostgreSQL</option>
            <option value="mysql">MySQL</option>
            <option value="sqlite">SQLite</option>
          </select>
          <label class="check-label"><input type="checkbox" id="sqli-batch" checked /> Batch VALUES</label>
        </div>
      `,
      forward(val, { container }) {
        if (!val.trim()) return '';
        const rows = parseInputToRows(val);
        return D.rowsToSqlInsert(rows, {
          table: container.querySelector('#sqli-table').value.trim() || 'items',
          dialect: container.querySelector('#sqli-dialect').value,
          batch: container.querySelector('#sqli-batch').checked,
        });
      },
    });
  },

  'csv-markdown-table'(container) {
    return mountSplitConverter(container, {
      title: 'CSV / JSON ↔ Markdown Table',
      description: 'Convert CSV or JSON arrays into GitHub Flavored Markdown tables and parse Markdown tables back to CSV.',
      leftLabel: 'CSV or JSON Array',
      rightLabel: 'Markdown Table',
      initialLeft: SAMPLE_CSV,
      optionsHtml: `
        <select id="md-align" class="select" style="width:150px;height:32px;font-size:0.82rem">
          <option value="left" selected>Left Align</option>
          <option value="center">Center Align</option>
          <option value="right">Right Align</option>
        </select>
      `,
      forward: (val, { container }) => (val.trim() ? D.rowsToMarkdownTable(parseInputToRows(val), container.querySelector('#md-align').value) : ''),
      backward: (val) => (val.trim() ? D.serializeCsv(D.markdownTableToRows(val)) : ''),
    });
  },

  'csv-html-table'(container) {
    return mountSplitConverter(container, {
      title: 'CSV / JSON ↔ HTML Table',
      description: 'Convert tabular CSV/JSON data to semantic HTML <table> markup or extract HTML tables back to CSV.',
      leftLabel: 'CSV or JSON Array',
      rightLabel: 'HTML <table>',
      initialLeft: SAMPLE_CSV,
      forward: (val) => (val.trim() ? D.rowsToHtmlTable(parseInputToRows(val)) : ''),
      backward: (val) => (val.trim() ? D.serializeCsv(D.htmlTableToRows(val)) : ''),
    });
  },

  'xml-yaml'(container) {
    return mountSplitConverter(container, {
      title: 'XML ↔ YAML',
      description: 'Direct conversion between XML documents and YAML.',
      leftLabel: 'XML',
      rightLabel: 'YAML',
      initialLeft: `<config env="prod">\n  <host>converters.dev</host>\n  <port>443</port>\n  <tls>true</tls>\n</config>`,
      forward: (val) => (val.trim() ? D.toYaml(D.xmlToJson(val)) : ''),
      backward(val) {
        if (!val.trim()) return '';
        const obj = D.parseYaml(val);
        const keys = obj && typeof obj === 'object' ? Object.keys(obj) : [];
        return keys.length === 1 ? D.jsonToXml(obj[keys[0]], keys[0]) : D.jsonToXml(obj, 'root');
      },
    });
  },

  'yaml-toml'(container) {
    return mountSplitConverter(container, {
      title: 'YAML ↔ TOML',
      description: 'Convert configuration files directly between YAML and TOML.',
      leftLabel: 'YAML',
      rightLabel: 'TOML',
      initialLeft: `title: converters.dev\nversion: 2\nserver:\n  host: 127.0.0.1\n  port: 8080\n  tls: true`,
      forward: (val) => (val.trim() ? D.toToml(D.parseYaml(val)) : ''),
      backward: (val) => (val.trim() ? D.toYaml(D.parseToml(val)) : ''),
    });
  },

  'json-prototext'(container) {
    return mountSplitConverter(container, {
      title: 'JSON ↔ Prototext (Textproto)',
      description: 'Convert between JSON and Protocol Buffers Text Format (textproto), supporting nested messages, repeated fields, comments, and snake_case/camelCase keys.',
      leftLabel: 'JSON',
      rightLabel: 'Prototext (.textproto)',
      initialLeft: JSON.stringify(
        {
          serviceName: 'converters.dev',
          version: 2,
          clientOnly: true,
          status: 'ACTIVE',
          limits: { maxBytes: 1048576, timeoutMs: 5000 },
          tags: ['protobuf', 'textproto', 'browser'],
          endpoints: [
            { path: '/convert', method: 'POST' },
            { path: '/health', method: 'GET' },
          ],
        },
        null,
        2
      ),
      optionsHtml: `
        <div class="toolbar-group">
          <label class="check-label"><input type="checkbox" id="pt-snake" checked /> snake_case ↔ camelCase keys</label>
          <label class="check-label"><input type="checkbox" id="pt-compact" /> Compact scalar lists ([a, b])</label>
          <label class="check-label"><input type="checkbox" id="pt-enum" checked /> ALL_CAPS strings as Enum</label>
        </div>
      `,
      forward(val, { container }) {
        if (!val.trim()) return '';
        return D.jsonToPrototext(JSON.parse(val), {
          snakeCase: container.querySelector('#pt-snake').checked,
          compactLists: container.querySelector('#pt-compact').checked,
          enumsUnquoted: container.querySelector('#pt-enum').checked,
        });
      },
      backward(val, { container }) {
        if (!val.trim()) return '';
        return JSON.stringify(
          D.prototextToJson(val, {
            camelCase: container.querySelector('#pt-snake').checked,
          }),
          null,
          2
        );
      },
    });
  },
};

export function renderDataFormatsConverter(converterId, container) {
  const fn = VIEWS[converterId] || VIEWS['json-yaml'];
  return fn(container) || null;
}
