/**
 * Interactive UI views for all 10 Developer & Code Utilities converters.
 */

import * as Dev from './developerCodeEngine.js';
import { esc, kvRow, mountSplitConverter } from './uiHelpers.js';

const SAMPLE_SVG = `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#0d6e6e" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
  <path d="M5 9h14m0 0-4-4m4 4-4 4M19 15H5m0 0 4-4m-4 4 4 4" />
</svg>`;

const VIEWS = {
  'html-jsx'(container) {
    return mountSplitConverter(container, {
      title: 'HTML ↔ JSX / TSX',
      description: 'Convert class/for/event attributes, inline styles, HTML comments, and void elements between HTML and JSX.',
      leftLabel: 'HTML',
      rightLabel: 'JSX',
      initialLeft: `<!-- Converter Card -->
<div class="card" style="padding: 16px; background-color: #ffffff;">
  <label for="email" tabindex="0">Email</label>
  <input id="email" type="email" readonly>
  <br>
  <button onclick="handleSubmit()">Convert</button>
</div>`,
      forward: (v) => Dev.htmlToJsx(v),
      backward: (v) => Dev.jsxToHtml(v),
    });
  },

  'css-inline'(container) {
    return mountSplitConverter(container, {
      title: 'CSS ↔ React Inline Styles / CSS-in-JS',
      description: 'Convert CSS declaration blocks to camelCased JavaScript style objects and back.',
      leftLabel: 'CSS Declarations',
      rightLabel: 'React / JS Style Object',
      initialLeft: `display: flex;
align-items: center;
gap: 12px;
padding: 16px 20px;
border-radius: 10px;
background-color: #ffffff;
font-weight: 600;`,
      forward: (v) => Dev.cssToJsStyle(v),
      backward: (v) => Dev.jsStyleToCss(v),
    });
  },

  'css-tailwind'(container) {
    return mountSplitConverter(container, {
      title: 'CSS → Tailwind Utility Classes',
      description: 'Translate CSS declarations into standard Tailwind CSS utility classes with arbitrary-value fallbacks.',
      leftLabel: 'CSS Declarations',
      rightLabel: 'Tailwind Utility Classes',
      bidirectional: false,
      initialLeft: `display: flex;
flex-direction: row;
align-items: center;
justify-content: space-between;
gap: 16px;
padding: 12px 16px;
border-radius: 8px;
font-size: 14px;
font-weight: 600;
cursor: pointer;`,
      forward: (v) => Dev.cssToTailwind(v),
    });
  },

  'svg-component'(container) {
    return mountSplitConverter(container, {
      title: 'SVG → React / Vue / Svelte Component',
      description: 'Wrap raw SVG markup into clean framework components with camelCased JSX attributes.',
      leftLabel: 'Raw SVG',
      rightLabel: 'Framework Component',
      bidirectional: false,
      initialLeft: SAMPLE_SVG,
      optionsHtml: `
        <div class="toolbar-group">
          <select id="svgc-fw" class="select" style="width:170px;height:32px;font-size:0.82rem">
            <option value="react" selected>React (JSX)</option>
            <option value="react-ts">React (TSX)</option>
            <option value="vue">Vue 3 SFC</option>
            <option value="svelte">Svelte</option>
          </select>
          <input id="svgc-name" class="input mono" type="text" value="ConvertIcon" style="width:160px;height:32px;font-size:0.82rem" placeholder="Component name" />
        </div>
      `,
      forward: (v, { container }) =>
        Dev.svgToComponent(v, {
          framework: container.querySelector('#svgc-fw').value,
          name: container.querySelector('#svgc-name').value.trim() || 'Icon',
        }),
    });
  },

  'svg-data-uri'(container) {
    container.innerHTML = `
      <div class="stage-header">
        <div>
          <h2>SVG → Data URI &amp; CSS background-image</h2>
          <p>Minify SVG markup and encode as optimal UTF-8 Data URI, Base64 Data URI, CSS background-image, or &lt;img&gt; tag.</p>
        </div>
      </div>
      <div class="field">
        <label class="field-label" for="sdu-in">SVG Markup</label>
        <textarea id="sdu-in" class="textarea mono" spellcheck="false">${esc(SAMPLE_SVG)}</textarea>
      </div>
      <div class="section-gap" style="display:flex;align-items:center;gap:16px">
        <div class="qr-frame" id="sdu-prev" style="padding:12px"></div>
        <div class="stat-row" id="sdu-stats" style="margin:0"></div>
      </div>
      <div class="kv-list section-gap" id="sdu-rows"></div>
    `;
    const inp = container.querySelector('#sdu-in'), prev = container.querySelector('#sdu-prev');
    const stats = container.querySelector('#sdu-stats'), rows = container.querySelector('#sdu-rows');
    function update() {
      const r = Dev.svgToDataUri(inp.value);
      prev.innerHTML = `<img src="${esc(r.utf8Uri)}" alt="SVG preview" style="width:48px;height:48px;display:block" />`;
      stats.innerHTML = `<span class="stat-pill">UTF-8 URI: <strong>${r.utf8Uri.length} B</strong></span><span class="stat-pill">Base64 URI: <strong>${r.b64Uri.length} B</strong></span>`;
      rows.innerHTML = [
        kvRow('UTF-8 Data URI (Smallest)', r.utf8Uri),
        kvRow('CSS background-image', r.cssBg),
        kvRow('Base64 Data URI', r.b64Uri),
        kvRow('HTML <img> Tag', r.imgTag),
      ].join('');
    }
    inp.addEventListener('input', update);
    update();
  },

  'cjs-esm'(container) {
    return mountSplitConverter(container, {
      title: 'CommonJS (require) ↔ ES Modules (import)',
      description: 'Convert Node.js CommonJS require/module.exports statements to ES Module import/export syntax and back.',
      leftLabel: 'CommonJS',
      rightLabel: 'ES Modules (ESM)',
      initialLeft: `const fs = require('node:fs');
const { join, resolve } = require('node:path');

exports.readConfig = (dir) => fs.readFileSync(join(dir, 'config.json'), 'utf8');
module.exports = { resolve };`,
      forward: (v) => Dev.cjsToEsm(v),
      backward: (v) => Dev.esmToCjs(v),
    });
  },

  'docker-run-compose'(container) {
    return mountSplitConverter(container, {
      title: 'docker run ↔ Docker Compose YAML',
      description: 'Translate docker run CLI commands with ports, env vars, volumes, and restart policies into compose.yaml services and back.',
      leftLabel: 'docker run Command',
      rightLabel: 'compose.yaml',
      initialLeft: `docker run -d --name postgres-dev --restart unless-stopped -p 5432:5432 -e POSTGRES_USER=admin -e POSTGRES_PASSWORD=secret -v pgdata:/var/lib/postgresql/data postgres:16-alpine`,
      forward: (v) => (v.trim() ? Dev.dockerRunToCompose(v) : ''),
      backward: (v) => (v.trim() ? Dev.composeToDockerRun(v) : ''),
    });
  },

  'regex-glob'(container) {
    container.innerHTML = `
      <div class="stage-header">
        <div>
          <h2>Glob Pattern → Regular Expression</h2>
          <p>Convert shell / .gitignore glob patterns (*, **, ?, {a,b}, [abc]) into RegExp and test paths interactively.</p>
        </div>
      </div>
      <div class="form-grid">
        <div class="field">
          <label class="field-label" for="rg-glob">Glob Pattern</label>
          <input id="rg-glob" class="input input-lg mono" type="text" value="src/**/*.{ts,tsx}" spellcheck="false" />
        </div>
        <div class="field">
          <label class="field-label" for="rg-re">Generated RegExp</label>
          <div class="input-row">
            <input id="rg-re" class="input input-lg mono" type="text" readonly />
            <button type="button" class="btn" id="rg-copy">Copy</button>
          </div>
        </div>
      </div>
      <div class="section-gap field">
        <label class="field-label" for="rg-paths">Test Paths (one per line)</label>
        <textarea id="rg-paths" class="textarea mono" spellcheck="false">src/index.ts
src/components/Button.tsx
src/styles.css
tests/index.ts</textarea>
      </div>
      <div class="kv-list section-gap" id="rg-results"></div>
    `;
    const globEl = container.querySelector('#rg-glob'), reEl = container.querySelector('#rg-re');
    const pathsEl = container.querySelector('#rg-paths'), resEl = container.querySelector('#rg-results');

    function update() {
      const pattern = Dev.globToRegex(globEl.value);
      reEl.value = `/${pattern}/`;
      const rx = new RegExp(pattern);
      resEl.innerHTML = pathsEl.value
        .split('\n')
        .filter((l) => l.trim())
        .map((p) => {
          const ok = rx.test(p.trim());
          return `<div class="kv-row"><div class="kv-key">${esc(p.trim())}</div><div class="kv-val"><span class="badge ${ok ? 'badge-live' : 'badge-queued'}">${ok ? 'Matches' : 'No match'}</span></div><div></div></div>`;
        })
        .join('');
    }
    globEl.addEventListener('input', update);
    pathsEl.addEventListener('input', update);
    container.querySelector('#rg-copy').addEventListener('click', () => {
      container.dispatchEvent(new CustomEvent('converters:copy', { bubbles: true, detail: reEl.value }));
    });
    update();
  },

  'cron-github-actions'(container) {
    container.innerHTML = `
      <div class="stage-header">
        <div>
          <h2>Cron → GitHub Actions / AWS EventBridge / Kubernetes</h2>
          <p>Convert standard 5-field Unix cron expressions into cloud scheduler snippets.</p>
        </div>
      </div>
      <div class="field">
        <label class="field-label" for="ccron-in">5-Field Unix Cron (UTC)</label>
        <input id="ccron-in" class="input input-lg mono" type="text" value="0 9 * * 1-5" spellcheck="false" />
      </div>
      <div id="ccron-err" class="error-banner" hidden></div>
      <div class="kv-list section-gap" id="ccron-rows"></div>
    `;
    const inp = container.querySelector('#ccron-in'), errEl = container.querySelector('#ccron-err'), rowsEl = container.querySelector('#ccron-rows');
    function update() {
      try {
        const r = Dev.convertCloudCron(inp.value);
        errEl.hidden = true;
        rowsEl.innerHTML = [
          kvRow('AWS EventBridge (6-field)', r.awsExpr),
          kvRow('GitHub Actions Workflow', r.ghaYaml),
          kvRow('Kubernetes CronJob', r.k8sYaml),
        ].join('');
      } catch (e) { errEl.textContent = e.message; errEl.hidden = false; rowsEl.innerHTML = ''; }
    }
    inp.addEventListener('input', update);
    update();
  },

  'htaccess-nginx'(container) {
    return mountSplitConverter(container, {
      title: 'Apache .htaccess ↔ Nginx Rewrite Rules',
      description: 'Translate common Redirect, RewriteRule, Header, ErrorDocument, and access directives between Apache and Nginx.',
      leftLabel: 'Apache .htaccess',
      rightLabel: 'Nginx Directives',
      initialLeft: `RewriteEngine On
Redirect 301 /old-page https://converters.dev/new-page
RewriteRule ^blog/(.*)$ /articles/$1 [R=301,L]
Header always set X-Frame-Options "SAMEORIGIN"
ErrorDocument 404 /404.html`,
      forward: (v) => Dev.htaccessToNginx(v),
      backward: (v) => Dev.nginxToHtaccess(v),
    });
  },
};

export function renderDeveloperCodeConverter(converterId, container) {
  const fn = VIEWS[converterId] || VIEWS['html-jsx'];
  return fn(container) || null;
}
