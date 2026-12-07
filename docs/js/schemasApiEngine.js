/**
 * Pure, zero-dependency engine for all 11 Database, Query & API Schemas converters.
 */

const toPascal = (s) =>
  String(s)
    .replace(/[^a-zA-Z0-9]+/g, ' ')
    .trim()
    .split(/\s+/)
    .map((w) => (w ? w[0].toUpperCase() + w.slice(1) : ''))
    .join('') || 'Item';

const toSnake = (s) =>
  String(s)
    .replace(/([a-z0-9])([A-Z])/g, '$1_$2')
    .replace(/[^a-zA-Z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .toLowerCase() || 'field';

const toCamel = (s) => {
  const p = toPascal(s);
  return p ? p[0].toLowerCase() + p.slice(1) : 'field';
};

function detectStringFormat(v) {
  if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}/.test(v)) return 'date-time';
  if (/^\d{4}-\d{2}-\d{2}$/.test(v)) return 'date';
  if (/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v)) return 'uuid';
  if (/^https?:\/\//i.test(v)) return 'uri';
  if (/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v)) return 'email';
  return null;
}

/* ==========================================================================
   1. JSON → JSON SCHEMA (DRAFT 2020-12)
   ========================================================================== */

export function jsonToJsonSchema(val, rootTitle = 'Root') {
  function infer(v) {
    if (v === null) return { type: 'null' };
    if (Array.isArray(v)) {
      return { type: 'array', items: v.length ? infer(v[0]) : {} };
    }
    if (typeof v === 'object') {
      const properties = {};
      const required = [];
      for (const [k, child] of Object.entries(v)) {
        properties[k] = infer(child);
        if (child !== null && child !== undefined) required.push(k);
      }
      return { type: 'object', properties, required };
    }
    if (typeof v === 'number') return { type: Number.isInteger(v) ? 'integer' : 'number' };
    if (typeof v === 'boolean') return { type: 'boolean' };
    const fmt = detectStringFormat(String(v));
    return fmt ? { type: 'string', format: fmt } : { type: 'string' };
  }
  return JSON.stringify(
    { $schema: 'https://json-schema.org/draft/2020-12/schema', title: rootTitle, ...infer(val) },
    null,
    2
  );
}

/* ==========================================================================
   2. JSON → TYPESCRIPT INTERFACES
   ========================================================================== */

export function jsonToTypeScript(val, rootName = 'Root') {
  const blocks = [];
  function resolveType(v, name) {
    if (v === null) return 'null';
    if (Array.isArray(v)) {
      if (!v.length) return 'unknown[]';
      const inner = resolveType(v[0], name.replace(/s$/, '') || 'Item');
      return inner.includes('|') ? `(${inner})[]` : `${inner}[]`;
    }
    if (typeof v === 'object') {
      const ifaceName = toPascal(name);
      const lines = Object.entries(v).map(([k, child]) => {
        const key = /^[A-Za-z_$][\w$]*$/.test(k) ? k : JSON.stringify(k);
        return `  ${key}: ${resolveType(child, k)};`;
      });
      blocks.push(`export interface ${ifaceName} {\n${lines.join('\n')}\n}`);
      return ifaceName;
    }
    return typeof v;
  }
  const top = resolveType(val, rootName);
  if (!blocks.length) return `export type ${toPascal(rootName)} = ${top};`;
  return blocks.reverse().join('\n\n');
}

/* ==========================================================================
   3. JSON → ZOD / VALIBOT SCHEMA
   ========================================================================== */

export function jsonToZod(val, { lib = 'zod', rootName = 'RootSchema' } = {}) {
  const v = lib === 'valibot';
  function gen(node, indent = 0) {
    const pad = '  '.repeat(indent);
    if (node === null) return v ? 'v.null_()' : 'z.null()';
    if (typeof node === 'boolean') return v ? 'v.boolean()' : 'z.boolean()';
    if (typeof node === 'number') {
      if (v) return 'v.number()';
      return Number.isInteger(node) ? 'z.number().int()' : 'z.number()';
    }
    if (typeof node === 'string') {
      const fmt = detectStringFormat(node);
      if (v) return 'v.string()';
      if (fmt === 'email') return 'z.string().email()';
      if (fmt === 'uri') return 'z.string().url()';
      if (fmt === 'uuid') return 'z.string().uuid()';
      if (fmt === 'date-time') return 'z.string().datetime()';
      return 'z.string()';
    }
    if (Array.isArray(node)) {
      const item = node.length ? gen(node[0], indent) : v ? 'v.unknown()' : 'z.unknown()';
      return v ? `v.array(${item})` : `z.array(${item})`;
    }
    const entries = Object.entries(node).map(([k, child]) => {
      const key = /^[A-Za-z_$][\w$]*$/.test(k) ? k : JSON.stringify(k);
      return `${pad}  ${key}: ${gen(child, indent + 1)},`;
    });
    return `${v ? 'v.object' : 'z.object'}({\n${entries.join('\n')}\n${pad}})`;
  }
  const imp = v ? "import * as v from 'valibot';" : "import { z } from 'zod';";
  const infer = v ? `export type Root = v.InferOutput<typeof ${rootName}>;` : `export type Root = z.infer<typeof ${rootName}>;`;
  return `${imp}\n\nexport const ${rootName} = ${gen(val, 0)};\n\n${infer}`;
}

/* ==========================================================================
   4. JSON → GO STRUCTS
   ========================================================================== */

export function jsonToGoStruct(val, rootName = 'Root', omitempty = false) {
  const structs = [];
  function goType(node, name) {
    if (node === null) return 'any';
    if (typeof node === 'boolean') return 'bool';
    if (typeof node === 'number') return Number.isInteger(node) ? 'int64' : 'float64';
    if (typeof node === 'string') return 'string';
    if (Array.isArray(node)) return `[]${node.length ? goType(node[0], name.replace(/s$/, '') || 'Item') : 'any'}`;
    const sName = toPascal(name);
    const fields = Object.entries(node).map(([k, child]) => {
      const t = goType(child, k);
      const tag = omitempty ? `${k},omitempty` : k;
      return `\t${toPascal(k)} ${t} \`json:"${tag}"\``;
    });
    structs.push(`type ${sName} struct {\n${fields.join('\n')}\n}`);
    return sName;
  }
  const top = goType(val, rootName);
  return structs.length ? structs.reverse().join('\n\n') : `type ${toPascal(rootName)} ${top}`;
}

/* ==========================================================================
   5. JSON → RUST STRUCTS (SERDE)
   ========================================================================== */

export function jsonToRustStruct(val, rootName = 'Root') {
  const structs = [];
  function rustType(node, name) {
    if (node === null) return 'Option<serde_json::Value>';
    if (typeof node === 'boolean') return 'bool';
    if (typeof node === 'number') return Number.isInteger(node) ? 'i64' : 'f64';
    if (typeof node === 'string') return 'String';
    if (Array.isArray(node)) return `Vec<${node.length ? rustType(node[0], name.replace(/s$/, '') || 'Item') : 'serde_json::Value'}>`;
    const sName = toPascal(name);
    const fields = Object.entries(node).map(([k, child]) => {
      const snake = toSnake(k);
      const rename = snake !== k ? `    #[serde(rename = "${k}")]\n` : '';
      return `${rename}    pub ${snake}: ${rustType(child, k)},`;
    });
    structs.push(`#[derive(Debug, Clone, Serialize, Deserialize)]\npub struct ${sName} {\n${fields.join('\n')}\n}`);
    return sName;
  }
  rustType(val, rootName);
  return `use serde::{Deserialize, Serialize};\n\n${structs.reverse().join('\n\n')}`;
}

/* ==========================================================================
   6. JSON → PYTHON PYDANTIC / DATACLASS
   ========================================================================== */

export function jsonToPython(val, { style = 'pydantic', rootName = 'Root' } = {}) {
  const classes = [];
  function pyType(node, name) {
    if (node === null) return 'Optional[Any]';
    if (typeof node === 'boolean') return 'bool';
    if (typeof node === 'number') return Number.isInteger(node) ? 'int' : 'float';
    if (typeof node === 'string') return 'str';
    if (Array.isArray(node)) return `list[${node.length ? pyType(node[0], name.replace(/s$/, '') || 'Item') : 'Any'}]`;
    const cName = toPascal(name);
    const fields = Object.entries(node).map(([k, child]) => `    ${toSnake(k)}: ${pyType(child, k)}`);
    const header = style === 'dataclass' ? `@dataclass\nclass ${cName}:` : `class ${cName}(BaseModel):`;
    classes.push(`${header}\n${fields.length ? fields.join('\n') : '    pass'}`);
    return cName;
  }
  pyType(val, rootName);
  const imp =
    style === 'dataclass'
      ? 'from dataclasses import dataclass\nfrom typing import Any, Optional'
      : 'from typing import Any, Optional\nfrom pydantic import BaseModel';
  return `${imp}\n\n\n${classes.join('\n\n\n')}`;
}

/* ==========================================================================
   7. JSON → JAVA / KOTLIN / C# / SWIFT
   ========================================================================== */

export function jsonToOopModel(val, { lang = 'java', rootName = 'Root' } = {}) {
  const models = [];
  function resolve(node, name) {
    if (node === null) return lang === 'swift' ? 'String?' : lang === 'kotlin' ? 'Any?' : lang === 'csharp' ? 'object?' : 'Object';
    if (typeof node === 'boolean') return lang === 'java' ? 'boolean' : lang === 'kotlin' ? 'Boolean' : lang === 'swift' ? 'Bool' : 'bool';
    if (typeof node === 'number') {
      const isInt = Number.isInteger(node);
      if (lang === 'java') return isInt ? 'long' : 'double';
      if (lang === 'kotlin') return isInt ? 'Long' : 'Double';
      if (lang === 'csharp') return isInt ? 'long' : 'double';
      return isInt ? 'Int' : 'Double';
    }
    if (typeof node === 'string') return lang === 'csharp' ? 'string' : 'String';
    if (Array.isArray(node)) {
      const inner = node.length ? resolve(node[0], name.replace(/s$/, '') || 'Item') : 'Object';
      return lang === 'swift' ? `[${inner}]` : `List<${inner}>`;
    }
    const cName = toPascal(name);
    const entries = Object.entries(node);
    if (lang === 'java') {
      const params = entries.map(([k, c]) => `  ${resolve(c, k)} ${toCamel(k)}`).join(',\n');
      models.push(`public record ${cName}(\n${params}\n) {}`);
    } else if (lang === 'kotlin') {
      const params = entries.map(([k, c]) => `  val ${toCamel(k)}: ${resolve(c, k)}`).join(',\n');
      models.push(`data class ${cName}(\n${params}\n)`);
    } else if (lang === 'csharp') {
      const params = entries.map(([k, c]) => `  ${resolve(c, k)} ${toPascal(k)}`).join(',\n');
      models.push(`public record ${cName}(\n${params}\n);`);
    } else {
      const props = entries.map(([k, c]) => `  let ${toCamel(k)}: ${resolve(c, k)}`).join('\n');
      models.push(`struct ${cName}: Codable {\n${props}\n}`);
    }
    return cName;
  }
  resolve(val, rootName);
  return models.reverse().join('\n\n');
}

/* ==========================================================================
   8. JSON → GRAPHQL SDL
   ========================================================================== */

export function jsonToGraphql(val, rootName = 'Root') {
  const types = [];
  function gqlType(node, name) {
    if (node === null) return 'String';
    if (typeof node === 'boolean') return 'Boolean!';
    if (typeof node === 'number') return Number.isInteger(node) ? 'Int!' : 'Float!';
    if (typeof node === 'string') return 'String!';
    if (Array.isArray(node)) return `[${node.length ? gqlType(node[0], name.replace(/s$/, '') || 'Item') : 'String'}]!`;
    const tName = toPascal(name);
    const fields = Object.entries(node).map(([k, c]) => `  ${k}: ${gqlType(c, k)}`);
    types.push(`type ${tName} {\n${fields.join('\n')}\n}`);
    return `${tName}!`;
  }
  gqlType(val, rootName);
  return types.reverse().join('\n\n');
}

/* ==========================================================================
   9. JSON → SQL CREATE TABLE DDL
   ========================================================================== */

export function jsonToSqlDdl(val, { table = 'records', dialect = 'postgres' } = {}) {
  const sample = Array.isArray(val) ? val[0] : val;
  if (!sample || typeof sample !== 'object') throw new Error('Input must be a JSON object or array of objects.');
  const q = (id) => (dialect === 'mysql' ? `\`${id}\`` : `"${id}"`);
  const sqlType = (v) => {
    if (typeof v === 'boolean') return dialect === 'sqlite' ? 'INTEGER' : 'BOOLEAN';
    if (typeof v === 'number') {
      if (Number.isInteger(v)) return dialect === 'sqlite' ? 'INTEGER' : 'BIGINT';
      return dialect === 'postgres' ? 'DOUBLE PRECISION' : 'REAL';
    }
    if (typeof v === 'string') {
      const fmt = detectStringFormat(v);
      if (fmt === 'date-time') return dialect === 'postgres' ? 'TIMESTAMPTZ' : dialect === 'mysql' ? 'DATETIME' : 'TEXT';
      if (fmt === 'uuid' && dialect === 'postgres') return 'UUID';
      return dialect === 'mysql' ? 'VARCHAR(255)' : 'TEXT';
    }
    if (v && typeof v === 'object') return dialect === 'postgres' ? 'JSONB' : dialect === 'mysql' ? 'JSON' : 'TEXT';
    return 'TEXT';
  };
  const cols = Object.entries(sample).map(([k, v]) => `  ${q(toSnake(k))} ${sqlType(v)}${v !== null ? ' NOT NULL' : ''}`);
  return `CREATE TABLE ${q(table)} (\n${cols.join(',\n')}\n);`;
}

/* ==========================================================================
   10. cURL → FETCH / AXIOS / PYTHON / GO / HTTPIE
   ========================================================================== */

export function parseCurl(cmd) {
  const cleaned = String(cmd).replace(/\\\r?\n/g, ' ').trim();
  const tokens = [];
  const re = /'([^']*)'|"((?:\\.|[^"\\])*)"|(\S+)/g;
  let m;
  while ((m = re.exec(cleaned))) {
    tokens.push(m[1] !== undefined ? m[1] : m[2] !== undefined ? m[2].replace(/\\"/g, '"') : m[3]);
  }
  let method = null, url = '', body = null;
  const headers = {};

  for (let i = 0; i < tokens.length; i++) {
    const t = tokens[i];
    if (t === 'curl') continue;
    if ((t === '-X' || t === '--request') && tokens[i + 1]) { method = tokens[++i].toUpperCase(); continue; }
    if ((t === '-H' || t === '--header') && tokens[i + 1]) {
      const h = tokens[++i];
      const idx = h.indexOf(':');
      if (idx !== -1) headers[h.slice(0, idx).trim()] = h.slice(idx + 1).trim();
      continue;
    }
    if ((t === '-d' || t === '--data' || t === '--data-raw' || t === '--data-binary') && tokens[i + 1]) {
      body = tokens[++i];
      if (!method) method = 'POST';
      continue;
    }
    if ((t === '-u' || t === '--user') && tokens[i + 1]) {
      headers.Authorization = `Basic ${btoa(tokens[++i])}`;
      continue;
    }
    if (!t.startsWith('-') && /^https?:\/\//i.test(t)) url = t;
    else if (!t.startsWith('-') && !url) url = t;
  }
  if (!url) throw new Error('Could not find URL in cURL command.');
  return { method: method || 'GET', url, headers, body };
}

export function curlToCode(cmd, target = 'fetch') {
  const { method, url, headers, body } = parseCurl(cmd);
  const hasHeaders = Object.keys(headers).length > 0;

  if (target === 'fetch') {
    const opts = { method };
    if (hasHeaders) opts.headers = headers;
    if (body !== null) opts.body = body;
    return `const response = await fetch(${JSON.stringify(url)}, ${JSON.stringify(opts, null, 2)});\nconst data = await response.json();`;
  }
  if (target === 'axios') {
    let parsedBody = body;
    try { if (body) parsedBody = JSON.parse(body); } catch { /* keep string */ }
    const cfg = { method: method.toLowerCase(), url };
    if (hasHeaders) cfg.headers = headers;
    if (parsedBody !== null) cfg.data = parsedBody;
    return `import axios from 'axios';\n\nconst { data } = await axios(${JSON.stringify(cfg, null, 2)});`;
  }
  if (target === 'python') {
    const lines = ['import requests', ''];
    if (hasHeaders) lines.push(`headers = ${JSON.stringify(headers, null, 2)}`);
    if (body !== null) lines.push(`data = ${JSON.stringify(body)}`);
    const args = [JSON.stringify(url)];
    if (hasHeaders) args.push('headers=headers');
    if (body !== null) args.push('data=data');
    lines.push(`resp = requests.${method.toLowerCase()}(${args.join(', ')})`);
    lines.push('print(resp.status_code, resp.text)');
    return lines.join('\n');
  }
  if (target === 'go') {
    const bodyInit = body !== null ? `strings.NewReader(${JSON.stringify(body)})` : 'nil';
    const hLines = Object.entries(headers).map(([k, v]) => `req.Header.Set(${JSON.stringify(k)}, ${JSON.stringify(v)})`).join('\n');
    return `req, err := http.NewRequest(${JSON.stringify(method)}, ${JSON.stringify(url)}, ${bodyInit})\n${hLines ? hLines + '\n' : ''}resp, err := http.DefaultClient.Do(req)\ndefer resp.Body.Close()`;
  }
  // HTTPie
  const parts = [`http ${method} ${url}`];
  for (const [k, v] of Object.entries(headers)) parts.push(`'${k}:${v}'`);
  if (body !== null) return `echo '${body}' | ${parts.join(' \\\n  ')}`;
  return parts.join(' \\\n  ');
}

/* ==========================================================================
   11. SWAGGER 2.0 → OPENAPI 3.0.3
   ========================================================================== */

export function swagger2ToOpenApi3(rawJson) {
  const sw = JSON.parse(rawJson);
  if (!sw.swagger || !String(sw.swagger).startsWith('2')) {
    throw new Error('Expected a Swagger 2.0 JSON specification ("swagger": "2.0").');
  }
  const schemes = sw.schemes?.length ? sw.schemes : ['https'];
  const host = sw.host || 'api.example.com';
  const basePath = sw.basePath || '';
  const servers = schemes.map((sc) => ({ url: `${sc}://${host}${basePath}` }));
  const globalProduces = sw.produces || ['application/json'];
  const globalConsumes = sw.consumes || ['application/json'];

  const fixRefs = (obj) =>
    JSON.parse(JSON.stringify(obj).replace(/#\/definitions\//g, '#/components/schemas/'));

  const paths = {};
  for (const [pKey, pItem] of Object.entries(sw.paths || {})) {
    paths[pKey] = {};
    for (const [method, op] of Object.entries(pItem)) {
      if (typeof op !== 'object' || op === null) { paths[pKey][method] = op; continue; }
      const newOp = { ...op };
      const consumes = op.consumes || globalConsumes;
      const produces = op.produces || globalProduces;
      delete newOp.consumes;
      delete newOp.produces;

      if (Array.isArray(op.parameters)) {
        const bodyParam = op.parameters.find((p) => p.in === 'body');
        const rest = op.parameters.filter((p) => p.in !== 'body').map((p) => {
          const { type, format, items, ...meta } = p;
          return type ? { ...meta, schema: { type, ...(format ? { format } : {}), ...(items ? { items } : {}) } } : p;
        });
        if (rest.length) newOp.parameters = rest;
        else delete newOp.parameters;
        if (bodyParam) {
          newOp.requestBody = {
            required: Boolean(bodyParam.required),
            content: Object.fromEntries(consumes.map((ct) => [ct, { schema: bodyParam.schema || {} }])),
          };
        }
      }
      if (op.responses) {
        newOp.responses = {};
        for (const [code, resp] of Object.entries(op.responses)) {
          const { schema, ...rMeta } = resp;
          newOp.responses[code] = schema
            ? { ...rMeta, content: Object.fromEntries(produces.map((ct) => [ct, { schema }])) }
            : rMeta;
        }
      }
      paths[pKey][method] = newOp;
    }
  }

  const out = {
    openapi: '3.0.3',
    info: sw.info || { title: 'Converted API', version: '1.0.0' },
    servers,
    paths,
    ...(sw.definitions ? { components: { schemas: sw.definitions } } : {}),
  };
  return JSON.stringify(fixRefs(out), null, 2);
}
