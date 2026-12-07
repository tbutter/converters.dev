/**
 * Pure, zero-dependency conversion engine for all 16 Data Formats & Serialization converters.
 * Includes full YAML, TOML, XML, CSV, JSON5, INI/.env, QueryString, MessagePack, CBOR,
 * SQL INSERT, Markdown Table, and HTML Table codecs.
 */

import { bytesToHex, decodeBase64, encodeBase64, hexToBytes, utf8ToBytes, bytesToUtf8 } from './encodingEngine.js';

/* ==========================================================================
   YAML PARSER & SERIALIZER
   ========================================================================== */

function parseYamlScalar(raw) {
  const s = raw.trim();
  if (s === '' || s === 'null' || s === '~') return null;
  if (s === 'true') return true;
  if (s === 'false') return false;
  if (/^-?(0|[1-9]\d*)(\.\d+)?([eE][+-]?\d+)?$/.test(s)) return Number(s);
  if ((s.startsWith('"') && s.endsWith('"')) || (s.startsWith("'") && s.endsWith("'"))) {
    if (s.startsWith('"')) {
      try { return JSON.parse(s); } catch { return s.slice(1, -1); }
    }
    return s.slice(1, -1).replace(/''/g, "'");
  }
  if ((s.startsWith('[') && s.endsWith(']')) || (s.startsWith('{') && s.endsWith('}'))) {
    try { return JSON.parse(s); } catch { /* fallback below */ }
    if (s.startsWith('[')) {
      const inner = s.slice(1, -1).trim();
      return inner ? splitTopLevel(inner, ',').map(parseYamlScalar) : [];
    }
  }
  return s;
}

function splitTopLevel(str, delim) {
  const out = [];
  let cur = '', depth = 0, quote = null;
  for (let i = 0; i < str.length; i++) {
    const ch = str[i];
    if (quote) {
      cur += ch;
      if (ch === quote && str[i - 1] !== '\\') quote = null;
    } else if (ch === '"' || ch === "'") {
      quote = ch;
      cur += ch;
    } else if (ch === '[' || ch === '{') {
      depth++;
      cur += ch;
    } else if (ch === ']' || ch === '}') {
      depth--;
      cur += ch;
    } else if (ch === delim && depth === 0) {
      out.push(cur.trim());
      cur = '';
    } else {
      cur += ch;
    }
  }
  if (cur.trim() !== '') out.push(cur.trim());
  return out;
}

function stripYamlComment(line) {
  let quote = null;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (quote) {
      if (ch === quote && line[i - 1] !== '\\') quote = null;
    } else if (ch === '"' || ch === "'") {
      quote = ch;
    } else if (ch === '#' && (i === 0 || /\s/.test(line[i - 1]))) {
      return line.slice(0, i).trimEnd();
    }
  }
  return line.trimEnd();
}

export function parseYaml(text) {
  const rawLines = String(text)
    .replace(/\r\n/g, '\n')
    .split('\n')
    .map(stripYamlComment)
    .filter((l) => l.trim() !== '' && l.trim() !== '---' && l.trim() !== '...');

  if (!rawLines.length) return null;

  const lines = rawLines.map((l) => ({
    indent: l.match(/^ */)[0].length,
    content: l.trim(),
  }));

  let idx = 0;

  function parseBlock(minIndent) {
    if (idx >= lines.length) return null;
    if (lines[idx].content.startsWith('- ') || lines[idx].content === '-') {
      return parseArray(lines[idx].indent);
    }
    return parseObject(lines[idx].indent);
  }

  function parseArray(arrIndent) {
    const arr = [];
    while (idx < lines.length && lines[idx].indent === arrIndent && (lines[idx].content.startsWith('- ') || lines[idx].content === '-')) {
      const rest = lines[idx].content.slice(1).trim();
      idx++;
      if (!rest) {
        arr.push(idx < lines.length && lines[idx].indent > arrIndent ? parseBlock(lines[idx].indent) : null);
      } else {
        const colonIdx = findKeyColon(rest);
        if (colonIdx !== -1) {
          const key = unquoteKey(rest.slice(0, colonIdx).trim());
          const valStr = rest.slice(colonIdx + 1).trim();
          const obj = {};
          if (valStr) {
            obj[key] = parseYamlScalar(valStr);
          } else if (idx < lines.length && lines[idx].indent > arrIndent) {
            obj[key] = parseBlock(lines[idx].indent);
          } else {
            obj[key] = null;
          }
          if (idx < lines.length && lines[idx].indent > arrIndent) {
            Object.assign(obj, parseObject(lines[idx].indent));
          }
          arr.push(obj);
        } else {
          arr.push(parseYamlScalar(rest));
        }
      }
    }
    return arr;
  }

  function parseObject(objIndent) {
    const obj = {};
    while (idx < lines.length && lines[idx].indent === objIndent && !lines[idx].content.startsWith('- ')) {
      const line = lines[idx].content;
      const colonIdx = findKeyColon(line);
      if (colonIdx === -1) break;
      const key = unquoteKey(line.slice(0, colonIdx).trim());
      const valStr = line.slice(colonIdx + 1).trim();
      idx++;
      if (valStr === '|' || valStr === '>') {
        const block = [];
        const baseIndent = idx < lines.length ? lines[idx].indent : objIndent + 2;
        while (idx < lines.length && lines[idx].indent >= baseIndent) {
          block.push(lines[idx].content);
          idx++;
        }
        obj[key] = block.join(valStr === '|' ? '\n' : ' ');
      } else if (valStr) {
        obj[key] = parseYamlScalar(valStr);
      } else if (idx < lines.length && lines[idx].indent > objIndent) {
        obj[key] = parseBlock(lines[idx].indent);
      } else if (idx < lines.length && lines[idx].indent === objIndent && lines[idx].content.startsWith('- ')) {
        obj[key] = parseArray(lines[idx].indent);
      } else {
        obj[key] = null;
      }
    }
    return obj;
  }

  return parseBlock(lines[0].indent);
}

function findKeyColon(str) {
  let quote = null;
  for (let i = 0; i < str.length; i++) {
    const ch = str[i];
    if (quote) {
      if (ch === quote && str[i - 1] !== '\\') quote = null;
    } else if (ch === '"' || ch === "'") {
      quote = ch;
    } else if (ch === ':' && (i === str.length - 1 || str[i + 1] === ' ')) {
      return i;
    }
  }
  return -1;
}

function unquoteKey(k) {
  if ((k.startsWith('"') && k.endsWith('"')) || (k.startsWith("'") && k.endsWith("'"))) return k.slice(1, -1);
  return k;
}

function formatYamlScalar(v) {
  if (v === null || v === undefined) return 'null';
  if (typeof v === 'boolean' || typeof v === 'number') return String(v);
  const s = String(v);
  if (
    s === '' ||
    /^(true|false|null|~|-?\d+(\.\d+)?)$/i.test(s) ||
    /[:#\[\]{}&*!|>'"%@`\n]/.test(s) ||
    /^\s|\s$/.test(s)
  ) {
    return JSON.stringify(s);
  }
  return s;
}

export function toYaml(value, indent = 0) {
  const pad = '  '.repeat(indent);
  if (value === null || typeof value !== 'object') return formatYamlScalar(value);
  if (Array.isArray(value)) {
    if (!value.length) return '[]';
    return value
      .map((item) => {
        if (item !== null && typeof item === 'object') {
          if (Array.isArray(item)) {
            return `${pad}-\n${toYaml(item, indent + 1)}`;
          }
          const entries = Object.entries(item);
          if (!entries.length) return `${pad}- {}`;
          const [firstK, firstV] = entries[0];
          const firstLine =
            firstV !== null && typeof firstV === 'object'
              ? `${pad}- ${formatYamlScalar(firstK)}:\n${toYaml(firstV, indent + 2)}`
              : `${pad}- ${formatYamlScalar(firstK)}: ${formatYamlScalar(firstV)}`;
          const rest = entries.slice(1).map(([k, v]) => {
            if (v !== null && typeof v === 'object') {
              return `${pad}  ${formatYamlScalar(k)}:\n${toYaml(v, indent + 2)}`;
            }
            return `${pad}  ${formatYamlScalar(k)}: ${formatYamlScalar(v)}`;
          });
          return [firstLine, ...rest].join('\n');
        }
        return `${pad}- ${formatYamlScalar(item)}`;
      })
      .join('\n');
  }
  const entries = Object.entries(value);
  if (!entries.length) return '{}';
  return entries
    .map(([k, v]) => {
      const key = formatYamlScalar(k);
      if (v !== null && typeof v === 'object') {
        if ((Array.isArray(v) && !v.length) || (!Array.isArray(v) && !Object.keys(v).length)) {
          return `${pad}${key}: ${Array.isArray(v) ? '[]' : '{}'}`;
        }
        return `${pad}${key}:\n${toYaml(v, indent + 1)}`;
      }
      return `${pad}${key}: ${formatYamlScalar(v)}`;
    })
    .join('\n');
}

/* ==========================================================================
   TOML PARSER & SERIALIZER
   ========================================================================== */

function parseTomlValue(raw) {
  const s = raw.trim();
  if (s === 'true') return true;
  if (s === 'false') return false;
  if (s.startsWith('"') && s.endsWith('"')) return JSON.parse(s);
  if (s.startsWith("'") && s.endsWith("'")) return s.slice(1, -1);
  if (/^[+-]?\d[\d_]*(\.\d[\d_]*)?([eE][+-]?\d+)?$/.test(s)) return Number(s.replace(/_/g, ''));
  if (s.startsWith('[') && s.endsWith(']')) {
    const inner = s.slice(1, -1).trim();
    return inner ? splitTopLevel(inner, ',').filter(Boolean).map(parseTomlValue) : [];
  }
  if (s.startsWith('{') && s.endsWith('}')) {
    const obj = {};
    const inner = s.slice(1, -1).trim();
    if (inner) {
      for (const pair of splitTopLevel(inner, ',')) {
        const eq = pair.indexOf('=');
        if (eq !== -1) obj[unquoteKey(pair.slice(0, eq).trim())] = parseTomlValue(pair.slice(eq + 1));
      }
    }
    return obj;
  }
  return s;
}

export function parseToml(text) {
  const root = {};
  let current = root;
  const lines = String(text).replace(/\r\n/g, '\n').split('\n');

  for (const rawLine of lines) {
    const line = stripYamlComment(rawLine).trim();
    if (!line) continue;

    if (line.startsWith('[[') && line.endsWith(']]')) {
      const path = line.slice(2, -2).split('.').map((p) => unquoteKey(p.trim()));
      let target = root;
      for (let i = 0; i < path.length - 1; i++) {
        if (!target[path[i]]) target[path[i]] = {};
        target = target[path[i]];
      }
      const last = path[path.length - 1];
      if (!Array.isArray(target[last])) target[last] = [];
      const item = {};
      target[last].push(item);
      current = item;
      continue;
    }

    if (line.startsWith('[') && line.endsWith(']')) {
      const path = line.slice(1, -1).split('.').map((p) => unquoteKey(p.trim()));
      let target = root;
      for (const seg of path) {
        if (!target[seg] || typeof target[seg] !== 'object') target[seg] = {};
        target = target[seg];
      }
      current = target;
      continue;
    }

    const eq = line.indexOf('=');
    if (eq === -1) throw new Error(`Invalid TOML line: "${line}"`);
    const keyPath = line.slice(0, eq).trim().split('.').map((p) => unquoteKey(p.trim()));
    const val = parseTomlValue(line.slice(eq + 1));
    let target = current;
    for (let i = 0; i < keyPath.length - 1; i++) {
      if (!target[keyPath[i]]) target[keyPath[i]] = {};
      target = target[keyPath[i]];
    }
    target[keyPath[keyPath.length - 1]] = val;
  }
  return root;
}

function formatTomlKey(k) {
  return /^[A-Za-z0-9_-]+$/.test(k) ? k : JSON.stringify(k);
}

function formatTomlInline(v) {
  if (v === null || v === undefined) return '""';
  if (typeof v === 'boolean' || typeof v === 'number') return String(v);
  if (typeof v === 'string') return JSON.stringify(v);
  if (Array.isArray(v)) return `[${v.map(formatTomlInline).join(', ')}]`;
  return `{ ${Object.entries(v).map(([k, val]) => `${formatTomlKey(k)} = ${formatTomlInline(val)}`).join(', ')} }`;
}

export function toToml(obj, prefix = []) {
  if (typeof obj !== 'object' || obj === null || Array.isArray(obj)) {
    throw new Error('Top-level TOML document must be a JSON object.');
  }
  const scalars = [];
  const tables = [];

  for (const [k, v] of Object.entries(obj)) {
    if (Array.isArray(v) && v.length > 0 && v.every((x) => x && typeof x === 'object' && !Array.isArray(x))) {
      for (const item of v) {
        const hdr = [...prefix, formatTomlKey(k)].join('.');
        tables.push(`[[${hdr}]]\n${toToml(item, [...prefix, formatTomlKey(k)])}`);
      }
    } else if (v !== null && typeof v === 'object' && !Array.isArray(v)) {
      const hdr = [...prefix, formatTomlKey(k)].join('.');
      tables.push(`[${hdr}]\n${toToml(v, [...prefix, formatTomlKey(k)])}`);
    } else {
      scalars.push(`${formatTomlKey(k)} = ${formatTomlInline(v)}`);
    }
  }
  return [...scalars, ...tables].filter(Boolean).join('\n\n');
}

/* ==========================================================================
   XML PARSER & SERIALIZER (PURE JS — WORKS IN BROWSER & NODE)
   ========================================================================== */

function escapeXml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function unescapeXml(str) {
  return String(str)
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, '&');
}

export function jsonToXml(value, rootName = 'root', indent = 0) {
  const pad = '  '.repeat(indent);
  if (value === null || value === undefined) return `${pad}<${rootName}/>`;
  if (typeof value !== 'object') return `${pad}<${rootName}>${escapeXml(value)}</${rootName}>`;

  if (Array.isArray(value)) {
    return value.map((item) => jsonToXml(item, rootName, indent)).join('\n');
  }

  const attrs = [];
  const children = [];
  let textVal = null;

  for (const [k, v] of Object.entries(value)) {
    if (k.startsWith('@')) attrs.push(`${k.slice(1)}="${escapeXml(v)}"`);
    else if (k === '#text') textVal = v;
    else children.push([k, v]);
  }

  const attrStr = attrs.length ? ' ' + attrs.join(' ') : '';
  if (!children.length && textVal === null) return `${pad}<${rootName}${attrStr}/>`;
  if (!children.length) return `${pad}<${rootName}${attrStr}>${escapeXml(textVal)}</${rootName}>`;

  const inner = children.map(([k, v]) => jsonToXml(v, k, indent + 1)).join('\n');
  const textLine = textVal !== null ? `${'  '.repeat(indent + 1)}${escapeXml(textVal)}\n` : '';
  return `${pad}<${rootName}${attrStr}>\n${textLine}${inner}\n${pad}</${rootName}>`;
}

export function xmlToJson(xml) {
  const src = String(xml)
    .replace(/<\?xml[\s\S]*?\?>/gi, '')
    .replace(/<!--[\s\S]*?-->/g, '')
    .trim();
  if (!src) return null;

  let pos = 0;

  function parseNode() {
    while (pos < src.length && /\s/.test(src[pos])) pos++;
    if (src[pos] !== '<') throw new Error('Expected "<" at position ' + pos);
    pos++;
    const tagMatch = src.slice(pos).match(/^([A-Za-z_][\w:.-]*)/);
    if (!tagMatch) throw new Error('Invalid XML tag name at position ' + pos);
    const tag = tagMatch[1];
    pos += tag.length;

    const obj = {};
    while (pos < src.length) {
      while (pos < src.length && /\s/.test(src[pos])) pos++;
      if (src.startsWith('/>', pos)) {
        pos += 2;
        return { tag, value: Object.keys(obj).length ? obj : null };
      }
      if (src[pos] === '>') {
        pos++;
        break;
      }
      const attrMatch = src.slice(pos).match(/^([A-Za-z_][\w:.-]*)\s*=\s*(?:"([^"]*)"|'([^']*)')/);
      if (!attrMatch) throw new Error('Invalid XML attribute near: ' + src.slice(pos, pos + 25));
      obj[`@${attrMatch[1]}`] = unescapeXml(attrMatch[2] ?? attrMatch[3] ?? '');
      pos += attrMatch[0].length;
    }

    const childNodes = [];
    let textBuf = '';
    while (pos < src.length) {
      if (src.startsWith(`</${tag}`, pos)) {
        const closeEnd = src.indexOf('>', pos);
        if (closeEnd === -1) throw new Error(`Unclosed closing tag </${tag}>`);
        pos = closeEnd + 1;
        break;
      }
      if (src[pos] === '<') {
        childNodes.push(parseNode());
      } else {
        const nextLt = src.indexOf('<', pos);
        const end = nextLt === -1 ? src.length : nextLt;
        textBuf += src.slice(pos, end);
        pos = end;
      }
    }

    const trimmedText = unescapeXml(textBuf.trim());
    if (!childNodes.length && !Object.keys(obj).length) {
      return { tag, value: parseYamlScalar(trimmedText) };
    }
    if (trimmedText) obj['#text'] = trimmedText;
    for (const child of childNodes) {
      if (child.tag in obj) {
        if (!Array.isArray(obj[child.tag])) obj[child.tag] = [obj[child.tag]];
        obj[child.tag].push(child.value);
      } else {
        obj[child.tag] = child.value;
      }
    }
    return { tag, value: obj };
  }

  const root = parseNode();
  return { [root.tag]: root.value };
}

/* ==========================================================================
   CSV / TSV / DELIMITERS / TABLES / SQL INSERT
   ========================================================================== */

export function parseCsv(text, delimiter = ',') {
  const rows = [];
  let row = [], field = '', inQuotes = false;
  const s = String(text).replace(/\r\n/g, '\n').replace(/\r/g, '\n');

  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if (inQuotes) {
      if (ch === '"' && s[i + 1] === '"') {
        field += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        field += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === delimiter) {
      row.push(field);
      field = '';
    } else if (ch === '\n') {
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
    } else {
      field += ch;
    }
  }
  if (field !== '' || row.length > 0) {
    row.push(field);
    rows.push(row);
  }
  return rows.filter((r) => !(r.length === 1 && r[0] === ''));
}

export function serializeCsv(rows, delimiter = ',') {
  return rows
    .map((r) =>
      r
        .map((cell) => {
          const s = cell === null || cell === undefined ? '' : String(cell);
          if (s.includes(delimiter) || s.includes('"') || s.includes('\n')) {
            return `"${s.replace(/"/g, '""')}"`;
          }
          return s;
        })
        .join(delimiter)
    )
    .join('\n');
}

export function flattenObject(obj, prefix = '', out = {}) {
  for (const [k, v] of Object.entries(obj || {})) {
    const key = prefix ? `${prefix}.${k}` : k;
    if (v !== null && typeof v === 'object' && !Array.isArray(v)) {
      flattenObject(v, key, out);
    } else {
      out[key] = Array.isArray(v) ? JSON.stringify(v) : v;
    }
  }
  return out;
}

export function jsonToCsv(jsonVal, delimiter = ',') {
  const arr = Array.isArray(jsonVal) ? jsonVal : [jsonVal];
  const flat = arr.map((item) => (item && typeof item === 'object' ? flattenObject(item) : { value: item }));
  const headers = Array.from(new Set(flat.flatMap((o) => Object.keys(o))));
  const rows = [headers, ...flat.map((o) => headers.map((h) => o[h] ?? ''))];
  return serializeCsv(rows, delimiter);
}

export function csvToJson(csvText, delimiter = ',') {
  const rows = parseCsv(csvText, delimiter);
  if (rows.length < 2) return [];
  const headers = rows[0];
  return rows.slice(1).map((r) => {
    const obj = {};
    headers.forEach((h, i) => {
      const raw = r[i] ?? '';
      obj[h] = /^-?(0|[1-9]\d*)(\.\d+)?$/.test(raw) ? Number(raw) : raw === 'true' ? true : raw === 'false' ? false : raw;
    });
    return obj;
  });
}

export function csvToFixedWidth(rows) {
  if (!rows.length) return '';
  const cols = Math.max(...rows.map((r) => r.length));
  const widths = Array.from({ length: cols }, (_, c) => Math.max(...rows.map((r) => String(r[c] ?? '').length)));
  return rows.map((r) => widths.map((w, c) => String(r[c] ?? '').padEnd(w, ' ')).join('  ')).join('\n');
}

export function rowsToMarkdownTable(rows, align = 'left') {
  if (!rows.length) return '';
  const headers = rows[0];
  const sepCell = align === 'center' ? ':---:' : align === 'right' ? '---:' : '---';
  const escCell = (c) => String(c ?? '').replace(/\|/g, '\\|').replace(/\n/g, ' ');
  const line1 = `| ${headers.map(escCell).join(' | ')} |`;
  const line2 = `| ${headers.map(() => sepCell).join(' | ')} |`;
  const body = rows.slice(1).map((r) => `| ${headers.map((_, i) => escCell(r[i] ?? '')).join(' | ')} |`);
  return [line1, line2, ...body].join('\n');
}

export function markdownTableToRows(md) {
  const lines = String(md).trim().split('\n').map((l) => l.trim()).filter((l) => l.includes('|'));
  if (lines.length < 2) throw new Error('Expected a Markdown table with header and separator rows.');
  const parseLine = (l) => l.replace(/^\||\|$/g, '').split('|').map((c) => c.trim().replace(/\\\|/g, '|'));
  const header = parseLine(lines[0]);
  const body = lines.slice(2).map(parseLine);
  return [header, ...body];
}

export function rowsToHtmlTable(rows) {
  if (!rows.length) return '';
  const escH = (s) => escapeXml(s ?? '');
  const head = `  <thead>\n    <tr>\n${rows[0].map((c) => `      <th>${escH(c)}</th>`).join('\n')}\n    </tr>\n  </thead>`;
  const body = `  <tbody>\n${rows
    .slice(1)
    .map((r) => `    <tr>\n${rows[0].map((_, i) => `      <td>${escH(r[i] ?? '')}</td>`).join('\n')}\n    </tr>`)
    .join('\n')}\n  </tbody>`;
  return `<table>\n${head}\n${body}\n</table>`;
}

export function htmlTableToRows(html) {
  const trMatches = [...String(html).matchAll(/<tr[\s\S]*?>([\s\S]*?)<\/tr>/gi)];
  if (!trMatches.length) throw new Error('No <tr> elements found in HTML.');
  return trMatches.map((m) =>
    [...m[1].matchAll(/<t[hd][\s\S]*?>([\s\S]*?)<\/t[hd]>/gi)].map((c) => unescapeXml(c[1].replace(/<[^>]+>/g, '').trim()))
  );
}

export function rowsToSqlInsert(rows, { table = 'users', dialect = 'postgres', batch = false } = {}) {
  if (rows.length < 2) throw new Error('Need at least a header row and one data row.');
  const qId = (id) => (dialect === 'mysql' ? `\`${id}\`` : `"${id}"`);
  const cols = rows[0].map(qId).join(', ');
  const fmtVal = (v) => {
    if (v === '' || v === null || v === undefined || String(v).toLowerCase() === 'null') return 'NULL';
    if (/^-?(0|[1-9]\d*)(\.\d+)?$/.test(String(v))) return String(v);
    if (v === 'true' || v === 'false' || typeof v === 'boolean') return String(v).toUpperCase();
    return `'${String(v).replace(/'/g, "''")}'`;
  };
  const tuples = rows.slice(1).map((r) => `(${rows[0].map((_, i) => fmtVal(r[i])).join(', ')})`);
  if (batch) {
    return `INSERT INTO ${qId(table)} (${cols})\nVALUES\n  ${tuples.join(',\n  ')};`;
  }
  return tuples.map((t) => `INSERT INTO ${qId(table)} (${cols}) VALUES ${t};`).join('\n');
}

/* ==========================================================================
   NDJSON, JSON5/JSONC, .ENV/INI/PROPERTIES, QUERY STRING
   ========================================================================== */

export function jsonToNdjson(jsonStr) {
  const parsed = JSON.parse(jsonStr);
  const arr = Array.isArray(parsed) ? parsed : [parsed];
  return arr.map((item) => JSON.stringify(item)).join('\n');
}

export function ndjsonToJson(ndjsonStr) {
  const items = String(ndjsonStr)
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean)
    .map((l, idx) => {
      try { return JSON.parse(l); } catch (e) { throw new Error(`Line ${idx + 1}: ${e.message}`); }
    });
  return JSON.stringify(items, null, 2);
}

export function json5ToStrictJson(input) {
  let out = '';
  let i = 0;
  const s = String(input);

  while (i < s.length) {
    const ch = s[i];
    // Double-quoted string
    if (ch === '"') {
      out += ch;
      i++;
      while (i < s.length) {
        if (s[i] === '\\') { out += s[i] + (s[i + 1] || ''); i += 2; continue; }
        out += s[i];
        if (s[i++] === '"') break;
      }
      continue;
    }
    // Single-quoted string -> double-quoted JSON string
    if (ch === "'") {
      let buf = '';
      i++;
      while (i < s.length) {
        if (s[i] === '\\' && s[i + 1] === "'") { buf += "'"; i += 2; continue; }
        if (s[i] === '\\') { buf += s[i] + (s[i + 1] || ''); i += 2; continue; }
        if (s[i] === "'") { i++; break; }
        buf += s[i++];
      }
      out += JSON.stringify(buf);
      continue;
    }
    // Line comment
    if (ch === '/' && s[i + 1] === '/') {
      while (i < s.length && s[i] !== '\n') i++;
      continue;
    }
    // Block comment
    if (ch === '/' && s[i + 1] === '*') {
      i += 2;
      while (i < s.length && !(s[i] === '*' && s[i + 1] === '/')) i++;
      i += 2;
      continue;
    }
    out += ch;
    i++;
  }

  // Quote unquoted keys, convert hex numbers, strip trailing commas
  out = out.replace(/([{,]\s*)([A-Za-z_$][\w$]*)(\s*:)/g, '$1"$2"$3');
  out = out.replace(/:\s*0x([0-9a-fA-F]+)/g, (_, hex) => `: ${parseInt(hex, 16)}`);
  out = out.replace(/,\s*([}\]])/g, '$1');

  return JSON.stringify(JSON.parse(out), null, 2);
}

export function jsonToEnvIni(obj, format = 'env') {
  if (format === 'env') {
    const flat = flattenObject(obj);
    return Object.entries(flat)
      .map(([k, v]) => {
        const key = k.replace(/[^A-Za-z0-9_]/g, '_').toUpperCase();
        const val = String(v ?? '');
        return `${key}=${/[\s#"'=]/.test(val) ? JSON.stringify(val) : val}`;
      })
      .join('\n');
  }
  if (format === 'properties') {
    const flat = flattenObject(obj);
    return Object.entries(flat).map(([k, v]) => `${k}=${v ?? ''}`).join('\n');
  }
  // INI
  const top = [];
  const sections = [];
  for (const [k, v] of Object.entries(obj || {})) {
    if (v && typeof v === 'object' && !Array.isArray(v)) {
      const lines = Object.entries(flattenObject(v)).map(([sk, sv]) => `${sk}=${sv ?? ''}`);
      sections.push(`[${k}]\n${lines.join('\n')}`);
    } else {
      top.push(`${k}=${v ?? ''}`);
    }
  }
  return [...top, ...sections].filter(Boolean).join('\n\n');
}

export function envIniToJson(text) {
  const root = {};
  let section = root;
  for (const raw of String(text).replace(/\r\n/g, '\n').split('\n')) {
    const line = raw.trim();
    if (!line || line.startsWith('#') || line.startsWith(';')) continue;
    if (line.startsWith('[') && line.endsWith(']')) {
      const name = line.slice(1, -1).trim();
      root[name] = root[name] || {};
      section = root[name];
      continue;
    }
    const clean = line.replace(/^export\s+/, '');
    const eq = clean.indexOf('=');
    if (eq === -1) continue;
    const key = clean.slice(0, eq).trim();
    let val = clean.slice(eq + 1).trim();
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1);
    }
    section[key] = parseYamlScalar(val);
  }
  return root;
}

export function jsonToQueryString(obj) {
  const pairs = [];
  function walk(prefix, val) {
    if (Array.isArray(val)) {
      val.forEach((item, idx) => walk(`${prefix}[${idx}]`, item));
    } else if (val !== null && typeof val === 'object') {
      for (const [k, v] of Object.entries(val)) {
        walk(prefix ? `${prefix}[${k}]` : k, v);
      }
    } else {
      pairs.push(`${encodeURIComponent(prefix)}=${encodeURIComponent(val ?? '')}`);
    }
  }
  walk('', obj);
  return pairs.join('&');
}

export function queryStringToJson(qs) {
  const cleaned = String(qs).trim().replace(/^\?/, '');
  if (!cleaned) return {};
  const result = {};
  for (const part of cleaned.split('&')) {
    if (!part) continue;
    const [kRaw, ...rest] = part.split('=');
    const key = decodeURIComponent(kRaw.replace(/\+/g, ' '));
    const val = parseYamlScalar(decodeURIComponent(rest.join('=').replace(/\+/g, ' ')));
    const segments = key.replace(/\]/g, '').split('[');
    let cur = result;
    for (let i = 0; i < segments.length - 1; i++) {
      const seg = segments[i];
      const nextIsNum = /^\d+$/.test(segments[i + 1]);
      if (!(seg in cur)) cur[seg] = nextIsNum ? [] : {};
      cur = cur[seg];
    }
    const last = segments[segments.length - 1];
    if (Array.isArray(cur) && /^\d+$/.test(last)) cur[Number(last)] = val;
    else cur[last] = val;
  }
  return result;
}

/* ==========================================================================
   MESSAGEPACK ENCODER & DECODER
   ========================================================================== */

export function encodeMsgPack(val) {
  const out = [];
  const pushU16 = (n) => out.push((n >>> 8) & 0xff, n & 0xff);
  const pushU32 = (n) => out.push((n >>> 24) & 0xff, (n >>> 16) & 0xff, (n >>> 8) & 0xff, n & 0xff);

  function enc(v) {
    if (v === null || v === undefined) { out.push(0xc0); return; }
    if (v === false) { out.push(0xc2); return; }
    if (v === true) { out.push(0xc3); return; }
    if (typeof v === 'number') {
      if (Number.isInteger(v)) {
        if (v >= 0 && v < 128) out.push(v);
        else if (v >= -32 && v < 0) out.push(v & 0xff);
        else if (v >= 0 && v <= 0xff) out.push(0xcc, v);
        else if (v >= 0 && v <= 0xffff) { out.push(0xcd); pushU16(v); }
        else if (v >= 0 && v <= 0xffffffff) { out.push(0xce); pushU32(v); }
        else if (v >= -128 && v < 0) out.push(0xd0, v & 0xff);
        else if (v >= -32768 && v < 0) { out.push(0xd1); pushU16(v & 0xffff); }
        else if (v >= -2147483648 && v < 0) { out.push(0xd2); pushU32(v >>> 0); }
        else {
          const buf = new ArrayBuffer(8);
          new DataView(buf).setFloat64(0, v, false);
          out.push(0xcb, ...new Uint8Array(buf));
        }
      } else {
        const buf = new ArrayBuffer(8);
        new DataView(buf).setFloat64(0, v, false);
        out.push(0xcb, ...new Uint8Array(buf));
      }
      return;
    }
    if (typeof v === 'string') {
      const bytes = utf8ToBytes(v);
      const len = bytes.length;
      if (len < 32) out.push(0xa0 | len);
      else if (len <= 0xff) out.push(0xd9, len);
      else if (len <= 0xffff) { out.push(0xda); pushU16(len); }
      else { out.push(0xdb); pushU32(len); }
      out.push(...bytes);
      return;
    }
    if (Array.isArray(v)) {
      const len = v.length;
      if (len < 16) out.push(0x90 | len);
      else if (len <= 0xffff) { out.push(0xdc); pushU16(len); }
      else { out.push(0xdd); pushU32(len); }
      v.forEach(enc);
      return;
    }
    if (typeof v === 'object') {
      const entries = Object.entries(v);
      const len = entries.length;
      if (len < 16) out.push(0x80 | len);
      else if (len <= 0xffff) { out.push(0xde); pushU16(len); }
      else { out.push(0xdf); pushU32(len); }
      for (const [k, val] of entries) { enc(k); enc(val); }
    }
  }
  enc(val);
  return new Uint8Array(out);
}

export function decodeMsgPack(bytes) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let pos = 0;

  function dec() {
    if (pos >= bytes.length) throw new Error('Unexpected end of MessagePack buffer.');
    const b = bytes[pos++];
    if (b <= 0x7f) return b;
    if (b >= 0xe0) return b - 256;
    if ((b & 0xf0) === 0x80) return decMap(b & 0x0f);
    if ((b & 0xf0) === 0x90) return decArr(b & 0x0f);
    if ((b & 0xe0) === 0xa0) return decStr(b & 0x1f);
    switch (b) {
      case 0xc0: return null;
      case 0xc2: return false;
      case 0xc3: return true;
      case 0xca: { const v = view.getFloat32(pos, false); pos += 4; return v; }
      case 0xcb: { const v = view.getFloat64(pos, false); pos += 8; return v; }
      case 0xcc: return bytes[pos++];
      case 0xcd: { const v = view.getUint16(pos, false); pos += 2; return v; }
      case 0xce: { const v = view.getUint32(pos, false); pos += 4; return v; }
      case 0xd0: { const v = view.getInt8(pos); pos += 1; return v; }
      case 0xd1: { const v = view.getInt16(pos, false); pos += 2; return v; }
      case 0xd2: { const v = view.getInt32(pos, false); pos += 4; return v; }
      case 0xd9: return decStr(bytes[pos++]);
      case 0xda: { const l = view.getUint16(pos, false); pos += 2; return decStr(l); }
      case 0xdb: { const l = view.getUint32(pos, false); pos += 4; return decStr(l); }
      case 0xdc: { const l = view.getUint16(pos, false); pos += 2; return decArr(l); }
      case 0xdd: { const l = view.getUint32(pos, false); pos += 4; return decArr(l); }
      case 0xde: { const l = view.getUint16(pos, false); pos += 2; return decMap(l); }
      case 0xdf: { const l = view.getUint32(pos, false); pos += 4; return decMap(l); }
      default: throw new Error(`Unsupported MessagePack byte 0x${b.toString(16)}`);
    }
  }
  const decStr = (len) => { const s = bytesToUtf8(bytes.subarray(pos, pos + len)); pos += len; return s; };
  const decArr = (len) => Array.from({ length: len }, dec);
  const decMap = (len) => { const o = {}; for (let i = 0; i < len; i++) { const k = dec(); o[String(k)] = dec(); } return o; };
  return dec();
}

/* ==========================================================================
   CBOR (RFC 8949) ENCODER & DECODER
   ========================================================================== */

export function encodeCbor(val) {
  const out = [];
  function pushHeader(major, n) {
    const m = major << 5;
    if (n < 24) out.push(m | n);
    else if (n <= 0xff) out.push(m | 24, n);
    else if (n <= 0xffff) out.push(m | 25, (n >>> 8) & 0xff, n & 0xff);
    else out.push(m | 26, (n >>> 24) & 0xff, (n >>> 16) & 0xff, (n >>> 8) & 0xff, n & 0xff);
  }
  function enc(v) {
    if (v === null) { out.push(0xf6); return; }
    if (v === undefined) { out.push(0xf7); return; }
    if (v === false) { out.push(0xf4); return; }
    if (v === true) { out.push(0xf5); return; }
    if (typeof v === 'number') {
      if (Number.isInteger(v) && v >= 0 && v <= 0xffffffff) { pushHeader(0, v); return; }
      if (Number.isInteger(v) && v < 0 && -1 - v <= 0xffffffff) { pushHeader(1, -1 - v); return; }
      const buf = new ArrayBuffer(8);
      new DataView(buf).setFloat64(0, v, false);
      out.push(0xfb, ...new Uint8Array(buf));
      return;
    }
    if (typeof v === 'string') {
      const b = utf8ToBytes(v);
      pushHeader(3, b.length);
      out.push(...b);
      return;
    }
    if (Array.isArray(v)) {
      pushHeader(4, v.length);
      v.forEach(enc);
      return;
    }
    if (typeof v === 'object') {
      const entries = Object.entries(v);
      pushHeader(5, entries.length);
      for (const [k, val] of entries) { enc(k); enc(val); }
    }
  }
  enc(val);
  return new Uint8Array(out);
}

export function decodeCbor(bytes) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let pos = 0;

  function readArg(ai) {
    if (ai < 24) return ai;
    if (ai === 24) return bytes[pos++];
    if (ai === 25) { const v = view.getUint16(pos, false); pos += 2; return v; }
    if (ai === 26) { const v = view.getUint32(pos, false); pos += 4; return v; }
    if (ai === 27) { const v = Number(view.getBigUint64(pos, false)); pos += 8; return v; }
    throw new Error(`Unsupported CBOR additional info ${ai}`);
  }

  function dec() {
    if (pos >= bytes.length) throw new Error('Unexpected end of CBOR data.');
    const initial = bytes[pos++];
    const major = initial >>> 5;
    const ai = initial & 31;
    if (major === 0) return readArg(ai);
    if (major === 1) return -1 - readArg(ai);
    if (major === 2) { const len = readArg(ai); const sub = bytes.subarray(pos, pos + len); pos += len; return bytesToHex(sub, ''); }
    if (major === 3) { const len = readArg(ai); const s = bytesToUtf8(bytes.subarray(pos, pos + len)); pos += len; return s; }
    if (major === 4) { const len = readArg(ai); return Array.from({ length: len }, dec); }
    if (major === 5) { const len = readArg(ai); const o = {}; for (let i = 0; i < len; i++) { const k = dec(); o[String(k)] = dec(); } return o; }
    if (major === 7) {
      if (ai === 20) return false;
      if (ai === 21) return true;
      if (ai === 22) return null;
      if (ai === 23) return undefined;
      if (ai === 26) { const v = view.getFloat32(pos, false); pos += 4; return v; }
      if (ai === 27) { const v = view.getFloat64(pos, false); pos += 8; return v; }
    }
    throw new Error(`Unsupported CBOR major type ${major} (ai=${ai})`);
  }
  return dec();
}

export function encodeBinaryWire(bytes, encoding = 'hex') {
  return encoding === 'base64' ? encodeBase64(bytes) : bytesToHex(bytes, ' ');
}

export function decodeBinaryWire(str, encoding = 'hex') {
  return encoding === 'base64' ? decodeBase64(str) : hexToBytes(str);
}

/* ==========================================================================
   JSON ↔ PROTOTEXT (PROTOCOL BUFFERS TEXT FORMAT / TEXTPROTO)
   ========================================================================== */

function camelToSnakeKey(key) {
  return String(key).replace(/([a-z0-9])([A-Z])/g, '$1_$2').toLowerCase();
}

function snakeToCamelKey(key) {
  return String(key).replace(/_([a-z0-9])/g, (_, ch) => ch.toUpperCase());
}

function formatPrototextScalar(val, { enumsUnquoted = false } = {}) {
  if (typeof val === 'boolean') return val ? 'true' : 'false';
  if (typeof val === 'number') return Number.isFinite(val) ? String(val) : '0';
  const s = String(val);
  if (enumsUnquoted && /^[A-Z][A-Z0-9_]*$/.test(s)) return s;
  return JSON.stringify(s);
}

export function jsonToPrototext(
  value,
  { snakeCase = false, compactLists = false, enumsUnquoted = false, omitNull = true } = {}
) {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) {
    throw new Error('Top-level Prototext message must be a JSON object.');
  }

  function formatKey(rawKey) {
    const k = snakeCase ? camelToSnakeKey(rawKey) : rawKey;
    return /^(\[[^\]]+\]|[A-Za-z_][\w]*|\d+)$/.test(k) ? k : `[${k}]`;
  }

  function renderObject(obj, indent) {
    const pad = '  '.repeat(indent);
    const lines = [];

    for (const [rawKey, v] of Object.entries(obj)) {
      if (v === undefined || (v === null && omitNull)) continue;
      const key = formatKey(rawKey);

      if (v === null) {
        lines.push(`${pad}# ${key}: null`);
      } else if (Array.isArray(v)) {
        if (v.length === 0) continue;
        const allScalars = v.every((x) => x === null || typeof x !== 'object');
        if (compactLists && allScalars) {
          const items = v.filter((x) => x !== null).map((x) => formatPrototextScalar(x, { enumsUnquoted }));
          lines.push(`${pad}${key}: [${items.join(', ')}]`);
        } else {
          for (const item of v) {
            if (item === null && omitNull) continue;
            if (item !== null && typeof item === 'object' && !Array.isArray(item)) {
              const inner = renderObject(item, indent + 1);
              lines.push(inner ? `${pad}${key} {\n${inner}\n${pad}}` : `${pad}${key} {}`);
            } else {
              lines.push(`${pad}${key}: ${formatPrototextScalar(item, { enumsUnquoted })}`);
            }
          }
        }
      } else if (typeof v === 'object') {
        const inner = renderObject(v, indent + 1);
        lines.push(inner ? `${pad}${key} {\n${inner}\n${pad}}` : `${pad}${key} {}`);
      } else {
        lines.push(`${pad}${key}: ${formatPrototextScalar(v, { enumsUnquoted })}`);
      }
    }
    return lines.join('\n');
  }

  return renderObject(value, 0);
}

export function prototextToJson(text, { camelCase = false } = {}) {
  const src = String(text);
  const tokens = [];
  let i = 0;

  while (i < src.length) {
    const ch = src[i];
    if (/\s/.test(ch)) { i++; continue; }
    if (ch === '#') {
      while (i < src.length && src[i] !== '\n') i++;
      continue;
    }
    if ('{}:<>[],;'.includes(ch)) {
      tokens.push({ type: 'punct', value: ch, pos: i });
      i++;
      continue;
    }
    if (ch === '"' || ch === "'") {
      const quote = ch;
      let str = '';
      i++;
      while (i < src.length && src[i] !== quote) {
        if (src[i] === '\\' && i + 1 < src.length) {
          const nxt = src[++i];
          if (nxt === 'n') str += '\n';
          else if (nxt === 'r') str += '\r';
          else if (nxt === 't') str += '\t';
          else if (nxt === '\\' || nxt === '"' || nxt === "'") str += nxt;
          else if (nxt === 'x' && /^[0-9a-fA-F]{2}/.test(src.slice(i + 1, i + 3))) {
            str += String.fromCharCode(parseInt(src.slice(i + 1, i + 3), 16));
            i += 2;
          } else if (nxt === 'u' && /^[0-9a-fA-F]{4}/.test(src.slice(i + 1, i + 5))) {
            str += String.fromCharCode(parseInt(src.slice(i + 1, i + 5), 16));
            i += 4;
          } else {
            str += nxt;
          }
          i++;
        } else {
          str += src[i++];
        }
      }
      if (src[i] !== quote) throw new Error('Unterminated string literal in Prototext.');
      i++;
      tokens.push({ type: 'string', value: str });
      continue;
    }
    // Identifier, extension path, or number
    let start = i;
    while (i < src.length && !/[\s#{}<>\[\]:,;'"']/.test(src[i])) i++;
    tokens.push({ type: 'atom', value: src.slice(start, i), pos: start });
  }

  let pos = 0;
  const peek = () => tokens[pos];
  const next = () => tokens[pos++];

  function parseFieldName() {
    const t = peek();
    if (!t) return null;
    if (t.type === 'punct' && t.value === '[') {
      next();
      let ext = '';
      while (peek() && !(peek().type === 'punct' && peek().value === ']')) {
        ext += next().value;
      }
      if (!peek() || peek().value !== ']') throw new Error('Expected "]" to close extension field name.');
      next();
      return `[${ext}]`;
    }
    if (t.type === 'atom') {
      next();
      return camelCase ? snakeToCamelKey(t.value) : t.value;
    }
    throw new Error(`Unexpected token "${t.value}" while expecting a field name.`);
  }

  function parseScalar() {
    const t = peek();
    if (!t) throw new Error('Unexpected end of Prototext while expecting a value.');
    if (t.type === 'string') {
      let s = next().value;
      // Adjacent string literals concatenate in Prototext
      while (peek() && peek().type === 'string') s += next().value;
      return s;
    }
    if (t.type === 'atom') {
      const raw = next().value;
      if (raw === 'true') return true;
      if (raw === 'false') return false;
      if (raw === 'null') return null;
      if (/^-?0x[0-9a-fA-F]+$/i.test(raw)) return parseInt(raw, 16);
      if (/^-?(0|[1-9]\d*)(\.\d+)?([eE][+-]?\d+)?[fF]?$/.test(raw)) {
        return Number(raw.replace(/[fF]$/, ''));
      }
      return raw; // Enum identifier
    }
    throw new Error(`Unexpected token "${t.value}" in value.`);
  }

  function parseValue() {
    const t = peek();
    if (!t) throw new Error('Unexpected end of Prototext.');
    if (t.type === 'punct' && (t.value === '{' || t.value === '<')) {
      const closeChar = t.value === '{' ? '}' : '>';
      next();
      const obj = parseMessage(closeChar);
      if (!peek() || peek().value !== closeChar) throw new Error(`Expected "${closeChar}" to close message.`);
      next();
      return obj;
    }
    if (t.type === 'punct' && t.value === '[') {
      next();
      const arr = [];
      while (peek() && !(peek().type === 'punct' && peek().value === ']')) {
        arr.push(parseValue());
        if (peek() && peek().type === 'punct' && peek().value === ',') next();
      }
      if (!peek() || peek().value !== ']') throw new Error('Expected "]" to close list.');
      next();
      return arr;
    }
    return parseScalar();
  }

  function parseMessage(stopChar = null) {
    const obj = {};
    while (peek()) {
      if (stopChar && peek().type === 'punct' && peek().value === stopChar) break;
      if (peek().type === 'punct' && (peek().value === ',' || peek().value === ';')) { next(); continue; }
      const key = parseFieldName();
      if (!key) break;
      let val;
      if (peek() && peek().type === 'punct' && peek().value === ':') {
        next();
        val = parseValue();
      } else if (peek() && peek().type === 'punct' && (peek().value === '{' || peek().value === '<')) {
        val = parseValue();
      } else {
        throw new Error(`Expected ":" or "{" after field "${key}".`);
      }

      if (key in obj) {
        if (!Array.isArray(obj[key])) obj[key] = [obj[key]];
        if (Array.isArray(val)) obj[key].push(...val);
        else obj[key].push(val);
      } else {
        obj[key] = val;
      }

      if (peek() && peek().type === 'punct' && (peek().value === ',' || peek().value === ';')) next();
    }
    return obj;
  }

  return parseMessage(null);
}

