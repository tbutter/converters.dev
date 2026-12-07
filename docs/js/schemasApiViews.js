/**
 * Interactive UI views for all 11 Database, Query & API Schemas converters.
 */

import * as S from './schemasApiEngine.js';
import { mountSplitConverter } from './uiHelpers.js';

const SAMPLE_PAYLOAD = JSON.stringify(
  {
    id: '550e8400-e29b-41d4-a716-446655440000',
    email: 'ada@converters.dev',
    createdAt: '2026-12-07T12:00:00Z',
    isActive: true,
    score: 98.5,
    tags: ['engineering', 'web'],
    profile: { handle: 'adalovelace', website: 'https://converters.dev' },
  },
  null,
  2
);

const SAMPLE_SWAGGER = JSON.stringify(
  {
    swagger: '2.0',
    info: { title: 'Converters API', version: '1.0.0' },
    host: 'api.converters.dev',
    basePath: '/v1',
    schemes: ['https'],
    paths: {
      '/items': {
        post: {
          summary: 'Create item',
          parameters: [{ in: 'body', name: 'body', required: true, schema: { $ref: '#/definitions/Item' } }],
          responses: { '201': { description: 'Created', schema: { $ref: '#/definitions/Item' } } },
        },
      },
    },
    definitions: {
      Item: { type: 'object', properties: { id: { type: 'string' }, name: { type: 'string' } } },
    },
  },
  null,
  2
);

const VIEWS = {
  'json-json-schema'(container) {
    return mountSplitConverter(container, {
      title: 'JSON → JSON Schema (Draft 2020-12)',
      description: 'Infer strict JSON Schema with types, required keys, and string format detection (uuid, email, uri, date-time).',
      leftLabel: 'Sample JSON',
      rightLabel: 'JSON Schema (2020-12)',
      bidirectional: false,
      initialLeft: SAMPLE_PAYLOAD,
      forward: (v) => (v.trim() ? S.jsonToJsonSchema(JSON.parse(v)) : ''),
    });
  },

  'json-typescript'(container) {
    return mountSplitConverter(container, {
      title: 'JSON → TypeScript Interfaces',
      description: 'Generate clean nested TypeScript interfaces from any sample JSON response.',
      leftLabel: 'Sample JSON',
      rightLabel: 'TypeScript',
      bidirectional: false,
      initialLeft: SAMPLE_PAYLOAD,
      optionsHtml: `<input id="ts-root" class="input mono" type="text" value="UserResponse" style="width:180px;height:32px;font-size:0.82rem" placeholder="Root interface name" />`,
      forward: (v, { container }) => (v.trim() ? S.jsonToTypeScript(JSON.parse(v), container.querySelector('#ts-root').value || 'Root') : ''),
    });
  },

  'json-zod'(container) {
    return mountSplitConverter(container, {
      title: 'JSON → Zod / Valibot Schema',
      description: 'Generate runtime TypeScript validation schemas with format validators and inferred types.',
      leftLabel: 'Sample JSON',
      rightLabel: 'Validation Schema',
      bidirectional: false,
      initialLeft: SAMPLE_PAYLOAD,
      optionsHtml: `
        <select id="zod-lib" class="select" style="width:160px;height:32px;font-size:0.82rem">
          <option value="zod" selected>Zod</option>
          <option value="valibot">Valibot</option>
        </select>
      `,
      forward: (v, { container }) => (v.trim() ? S.jsonToZod(JSON.parse(v), { lib: container.querySelector('#zod-lib').value }) : ''),
    });
  },

  'json-go-struct'(container) {
    return mountSplitConverter(container, {
      title: 'JSON → Go Structs',
      description: 'Generate idiomatic Go structs with exported field names and json struct tags.',
      leftLabel: 'Sample JSON',
      rightLabel: 'Go Structs',
      bidirectional: false,
      initialLeft: SAMPLE_PAYLOAD,
      optionsHtml: `
        <div class="toolbar-group">
          <input id="go-root" class="input mono" type="text" value="User" style="width:150px;height:32px;font-size:0.82rem" />
          <label class="check-label"><input type="checkbox" id="go-omit" /> Add omitempty</label>
        </div>
      `,
      forward: (v, { container }) =>
        v.trim() ? S.jsonToGoStruct(JSON.parse(v), container.querySelector('#go-root').value || 'Root', container.querySelector('#go-omit').checked) : '',
    });
  },

  'json-rust-struct'(container) {
    return mountSplitConverter(container, {
      title: 'JSON → Rust Structs (serde)',
      description: 'Generate #[derive(Debug, Clone, Serialize, Deserialize)] Rust structs with automatic #[serde(rename)] attributes.',
      leftLabel: 'Sample JSON',
      rightLabel: 'Rust (serde)',
      bidirectional: false,
      initialLeft: SAMPLE_PAYLOAD,
      optionsHtml: `<input id="rs-root" class="input mono" type="text" value="User" style="width:150px;height:32px;font-size:0.82rem" />`,
      forward: (v, { container }) => (v.trim() ? S.jsonToRustStruct(JSON.parse(v), container.querySelector('#rs-root').value || 'Root') : ''),
    });
  },

  'json-python-pydantic'(container) {
    return mountSplitConverter(container, {
      title: 'JSON → Python Dataclasses / Pydantic',
      description: 'Generate typed Python Pydantic v2 BaseModel classes or standard library @dataclass models.',
      leftLabel: 'Sample JSON',
      rightLabel: 'Python Models',
      bidirectional: false,
      initialLeft: SAMPLE_PAYLOAD,
      optionsHtml: `
        <select id="py-style" class="select" style="width:170px;height:32px;font-size:0.82rem">
          <option value="pydantic" selected>Pydantic v2 BaseModel</option>
          <option value="dataclass">@dataclass</option>
        </select>
      `,
      forward: (v, { container }) => (v.trim() ? S.jsonToPython(JSON.parse(v), { style: container.querySelector('#py-style').value }) : ''),
    });
  },

  'json-java-kotlin'(container) {
    return mountSplitConverter(container, {
      title: 'JSON → Java Records / Kotlin / C# / Swift',
      description: 'Generate strongly typed immutable DTOs across Java, Kotlin, C#, and Swift.',
      leftLabel: 'Sample JSON',
      rightLabel: 'Typed Model',
      bidirectional: false,
      initialLeft: SAMPLE_PAYLOAD,
      optionsHtml: `
        <select id="oop-lang" class="select" style="width:175px;height:32px;font-size:0.82rem">
          <option value="java" selected>Java Record</option>
          <option value="kotlin">Kotlin data class</option>
          <option value="csharp">C# record</option>
          <option value="swift">Swift Codable struct</option>
        </select>
      `,
      forward: (v, { container }) => (v.trim() ? S.jsonToOopModel(JSON.parse(v), { lang: container.querySelector('#oop-lang').value }) : ''),
    });
  },

  'json-graphql'(container) {
    return mountSplitConverter(container, {
      title: 'JSON → GraphQL SDL Types',
      description: 'Infer GraphQL Schema Definition Language types from JSON payloads.',
      leftLabel: 'Sample JSON',
      rightLabel: 'GraphQL SDL',
      bidirectional: false,
      initialLeft: SAMPLE_PAYLOAD,
      forward: (v) => (v.trim() ? S.jsonToGraphql(JSON.parse(v), 'User') : ''),
    });
  },

  'json-sql-ddl'(container) {
    return mountSplitConverter(container, {
      title: 'JSON → SQL CREATE TABLE DDL',
      description: 'Infer relational table DDL with dialect-aware column types (UUID, TIMESTAMPTZ, JSONB, BIGINT).',
      leftLabel: 'Sample JSON Object / Array',
      rightLabel: 'SQL CREATE TABLE',
      bidirectional: false,
      initialLeft: SAMPLE_PAYLOAD,
      optionsHtml: `
        <div class="toolbar-group">
          <input id="ddl-table" class="input mono" type="text" value="users" style="width:140px;height:32px;font-size:0.82rem" />
          <select id="ddl-dialect" class="select" style="width:145px;height:32px;font-size:0.82rem">
            <option value="postgres" selected>PostgreSQL</option>
            <option value="mysql">MySQL</option>
            <option value="sqlite">SQLite</option>
          </select>
        </div>
      `,
      forward: (v, { container }) =>
        v.trim()
          ? S.jsonToSqlDdl(JSON.parse(v), {
              table: container.querySelector('#ddl-table').value.trim() || 'records',
              dialect: container.querySelector('#ddl-dialect').value,
            })
          : '',
    });
  },

  'curl-code'(container) {
    return mountSplitConverter(container, {
      title: 'cURL → Fetch / Axios / Python / Go / HTTPie',
      description: 'Parse a cURL command with method, headers, auth, and JSON body into idiomatic HTTP client snippets.',
      leftLabel: 'cURL Command',
      rightLabel: 'Client Code',
      bidirectional: false,
      initialLeft: `curl -X POST https://api.converters.dev/v1/convert \\
  -H "Content-Type: application/json" \\
  -H "Authorization: Bearer demo-token" \\
  -d '{"input":"2026-12-07T00:00:00Z","to":"unix"}'`,
      optionsHtml: `
        <select id="curl-target" class="select" style="width:185px;height:32px;font-size:0.82rem">
          <option value="fetch" selected>JavaScript fetch()</option>
          <option value="axios">Axios (JS / TS)</option>
          <option value="python">Python requests</option>
          <option value="go">Go net/http</option>
          <option value="httpie">HTTPie CLI</option>
        </select>
      `,
      forward: (v, { container }) => (v.trim() ? S.curlToCode(v, container.querySelector('#curl-target').value) : ''),
    });
  },

  'swagger-openapi'(container) {
    return mountSplitConverter(container, {
      title: 'Swagger 2.0 → OpenAPI 3.0.3',
      description: 'Upgrade Swagger 2.0 JSON specifications to OpenAPI 3.0.3 (servers, requestBody, responses content, components.schemas).',
      leftLabel: 'Swagger 2.0 JSON',
      rightLabel: 'OpenAPI 3.0.3 JSON',
      bidirectional: false,
      initialLeft: SAMPLE_SWAGGER,
      forward: (v) => (v.trim() ? S.swagger2ToOpenApi3(v) : ''),
    });
  },
};

export function renderSchemasApiConverter(converterId, container) {
  const fn = VIEWS[converterId] || VIEWS['json-json-schema'];
  return fn(container) || null;
}
