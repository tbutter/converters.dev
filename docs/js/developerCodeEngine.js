/**
 * Pure, zero-dependency engine for all 10 Developer & Code Utilities converters.
 */

import { encodeBase64, utf8ToBytes } from './encodingEngine.js';

const camelProp = (p) => p.trim().toLowerCase().replace(/-([a-z])/g, (_, c) => c.toUpperCase());
const kebabProp = (p) => p.replace(/([a-z0-9])([A-Z])/g, '$1-$2').toLowerCase();

/* ==========================================================================
   1. HTML ↔ JSX
   ========================================================================== */

const HTML_TO_JSX_ATTRS = {
  class: 'className', for: 'htmlFor', tabindex: 'tabIndex', readonly: 'readOnly',
  maxlength: 'maxLength', minlength: 'minLength', colspan: 'colSpan', rowspan: 'rowSpan',
  autocomplete: 'autoComplete', autofocus: 'autoFocus', autoplay: 'autoPlay',
  contenteditable: 'contentEditable', crossorigin: 'crossOrigin', enctype: 'encType',
  novalidate: 'noValidate', spellcheck: 'spellCheck', srcset: 'srcSet',
  onclick: 'onClick', onchange: 'onChange', oninput: 'onInput', onsubmit: 'onSubmit',
  onkeydown: 'onKeyDown', onkeyup: 'onKeyUp', onfocus: 'onFocus', onblur: 'onBlur',
};
const JSX_TO_HTML_ATTRS = Object.fromEntries(Object.entries(HTML_TO_JSX_ATTRS).map(([h, j]) => [j, h]));
const VOID_TAGS = new Set(['area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'param', 'source', 'track', 'wbr']);

export function cssTextToStyleObject(css) {
  const obj = {};
  for (const decl of String(css).split(';')) {
    const idx = decl.indexOf(':');
    if (idx === -1) continue;
    const prop = camelProp(decl.slice(0, idx));
    const val = decl.slice(idx + 1).trim();
    if (prop && val) obj[prop] = val;
  }
  return obj;
}

export function htmlToJsx(html) {
  let out = String(html);
  // Comments
  out = out.replace(/<!--([\s\S]*?)-->/g, (_, body) => `{/*${body}*/}`);
  // Inline style="..."
  out = out.replace(/\bstyle\s*=\s*"([^"]*)"/gi, (_, css) => {
    const entries = Object.entries(cssTextToStyleObject(css)).map(([k, v]) => `${k}: ${JSON.stringify(v)}`);
    return `style={{ ${entries.join(', ')} }}`;
  });
  // Attribute renames
  out = out.replace(/\b([a-zA-Z]+)(?=\s*=)/g, (m, attr) => HTML_TO_JSX_ATTRS[attr.toLowerCase()] || attr);
  // Self-close void tags
  out = out.replace(/<([a-zA-Z]+)([^<>]*?)(?<!\/)>/g, (full, tag, attrs) => {
    return VOID_TAGS.has(tag.toLowerCase()) ? `<${tag}${attrs} />` : full;
  });
  return out;
}

export function jsxToHtml(jsx) {
  let out = String(jsx);
  out = out.replace(/\{\/\*([\s\S]*?)\*\/\}/g, (_, body) => `<!--${body}-->`);
  out = out.replace(/\bstyle\s*=\s*\{\{([\s\S]*?)\}\}/g, (_, body) => {
    const pairs = body
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
      .map((pair) => {
        const i = pair.indexOf(':');
        if (i === -1) return '';
        const k = kebabProp(pair.slice(0, i).trim().replace(/^['"]|['"]$/g, ''));
        const v = pair.slice(i + 1).trim().replace(/^['"]|['"]$/g, '');
        return `${k}: ${v}`;
      })
      .filter(Boolean);
    return `style="${pairs.join('; ')}"`;
  });
  out = out.replace(/\b([a-zA-Z]+)(?=\s*=)/g, (m, attr) => JSX_TO_HTML_ATTRS[attr] || attr);
  out = out.replace(/<([a-zA-Z]+)([^<>]*?)\s*\/>/g, (full, tag, attrs) =>
    VOID_TAGS.has(tag.toLowerCase()) ? `<${tag}${attrs}>` : full
  );
  return out;
}

/* ==========================================================================
   2. CSS ↔ REACT INLINE STYLE OBJECT
   ========================================================================== */

export function cssToJsStyle(css) {
  const cleaned = String(css).replace(/^[^{]*\{|\}[^}]*$/g, '');
  const obj = cssTextToStyleObject(cleaned);
  const lines = Object.entries(obj).map(([k, v]) => {
    const numPx = /^-?\d+(?:\.\d+)?px$/.test(v) ? Number(v.slice(0, -2)) : null;
    return `  ${k}: ${numPx !== null ? numPx : JSON.stringify(v)},`;
  });
  return `{\n${lines.join('\n')}\n}`;
}

export function jsStyleToCss(js) {
  const inner = String(js).trim().replace(/^\{|\}$/g, '');
  const lines = [];
  for (const part of inner.split(/,|\n/)) {
    const t = part.trim().replace(/,$/, '');
    const i = t.indexOf(':');
    if (i === -1) continue;
    const prop = kebabProp(t.slice(0, i).trim().replace(/^['"]|['"]$/g, ''));
    let val = t.slice(i + 1).trim().replace(/^['"]|['"]$/g, '');
    if (/^-?\d+(\.\d+)?$/.test(val) && !['opacity', 'z-index', 'font-weight', 'flex', 'flex-grow', 'flex-shrink', 'order', 'line-height'].includes(prop)) {
      val += 'px';
    }
    if (prop && val) lines.push(`  ${prop}: ${val};`);
  }
  return lines.join('\n');
}

/* ==========================================================================
   3. CSS → TAILWIND UTILITY CLASSES
   ========================================================================== */

const TW_SPACING = {
  '0': '0', '0px': '0', '1px': 'px', '2px': '0.5', '4px': '1', '6px': '1.5', '8px': '2', '10px': '2.5',
  '12px': '3', '14px': '3.5', '16px': '4', '20px': '5', '24px': '6', '28px': '7', '32px': '8',
  '36px': '9', '40px': '10', '48px': '12', '56px': '14', '64px': '16', '80px': '20', '96px': '24',
  '0.25rem': '1', '0.5rem': '2', '0.75rem': '3', '1rem': '4', '1.25rem': '5', '1.5rem': '6', '2rem': '8',
};
const twScale = (v) => TW_SPACING[v] ?? `[${v}]`;

export function cssToTailwind(css) {
  const cleaned = String(css).replace(/\/\*[\s\S]*?\*\//g, '').replace(/^[^{]*\{|\}[^}]*$/g, '');
  const classes = [];
  for (const decl of cleaned.split(';')) {
    const i = decl.indexOf(':');
    if (i === -1) continue;
    const p = decl.slice(0, i).trim().toLowerCase();
    const v = decl.slice(i + 1).trim();
    if (!p || !v) continue;

    if (p === 'display') {
      const m = { flex: 'flex', 'inline-flex': 'inline-flex', grid: 'grid', block: 'block', 'inline-block': 'inline-block', inline: 'inline', none: 'hidden' };
      classes.push(m[v] || `[display:${v}]`);
    } else if (p === 'flex-direction') {
      const m = { row: 'flex-row', column: 'flex-col', 'row-reverse': 'flex-row-reverse', 'column-reverse': 'flex-col-reverse' };
      classes.push(m[v] || `flex-[${v}]`);
    } else if (p === 'align-items') {
      const m = { center: 'items-center', 'flex-start': 'items-start', start: 'items-start', 'flex-end': 'items-end', end: 'items-end', stretch: 'items-stretch', baseline: 'items-baseline' };
      classes.push(m[v] || `items-[${v}]`);
    } else if (p === 'justify-content') {
      const m = { center: 'justify-center', 'space-between': 'justify-between', 'space-around': 'justify-around', 'space-evenly': 'justify-evenly', 'flex-start': 'justify-start', 'flex-end': 'justify-end' };
      classes.push(m[v] || `justify-[${v}]`);
    } else if (p === 'position') {
      classes.push(v);
    } else if (p === 'gap') classes.push(`gap-${twScale(v)}`);
    else if (p === 'padding') {
      const parts = v.split(/\s+/);
      if (parts.length === 1) classes.push(`p-${twScale(parts[0])}`);
      else if (parts.length === 2) classes.push(`py-${twScale(parts[0])}`, `px-${twScale(parts[1])}`);
      else classes.push(`p-[${v.replace(/\s+/g, '_')}]`);
    } else if (p === 'margin') {
      const parts = v.split(/\s+/);
      if (parts.length === 1) classes.push(v === 'auto' ? 'm-auto' : `m-${twScale(parts[0])}`);
      else if (parts.length === 2) classes.push(parts[0] === 'auto' ? 'my-auto' : `my-${twScale(parts[0])}`, parts[1] === 'auto' ? 'mx-auto' : `mx-${twScale(parts[1])}`);
      else classes.push(`m-[${v.replace(/\s+/g, '_')}]`);
    } else if (p === 'width') classes.push(v === '100%' ? 'w-full' : v === 'auto' ? 'w-auto' : `w-${twScale(v)}`);
    else if (p === 'height') classes.push(v === '100%' ? 'h-full' : v === 'auto' ? 'h-auto' : `h-${twScale(v)}`);
    else if (p === 'border-radius') {
      const m = { '0': 'rounded-none', '0px': 'rounded-none', '4px': 'rounded', '6px': 'rounded-md', '8px': 'rounded-lg', '12px': 'rounded-xl', '16px': 'rounded-2xl', '9999px': 'rounded-full', '50%': 'rounded-full' };
      classes.push(m[v] || `rounded-[${v}]`);
    } else if (p === 'font-weight') {
      const m = { '400': 'font-normal', '500': 'font-medium', '600': 'font-semibold', '700': 'font-bold', bold: 'font-bold' };
      classes.push(m[v] || `font-[${v}]`);
    } else if (p === 'font-size') {
      const m = { '12px': 'text-xs', '14px': 'text-sm', '16px': 'text-base', '18px': 'text-lg', '20px': 'text-xl', '24px': 'text-2xl' };
      classes.push(m[v] || `text-[${v}]`);
    } else if (p === 'text-align') classes.push(`text-${v}`);
    else if (p === 'color') classes.push(`text-[${v}]`);
    else if (p === 'background' || p === 'background-color') classes.push(`bg-[${v}]`);
    else if (p === 'cursor') classes.push(`cursor-${v}`);
    else if (p === 'overflow') classes.push(`overflow-${v}`);
    else classes.push(`[${p}:${v.replace(/\s+/g, '_')}]`);
  }
  return classes.join(' ');
}

/* ==========================================================================
   4. SVG → COMPONENT & 5. SVG → DATA URI
   ========================================================================== */

export function svgToComponent(svg, { framework = 'react', name = 'Icon' } = {}) {
  const clean = String(svg).trim().replace(/<\?xml[\s\S]*?\?>/gi, '').trim();
  if (framework === 'vue') {
    return `<template>\n  ${clean.replace(/\n/g, '\n  ')}\n</template>\n\n<script setup>\n// ${name}\n</script>`;
  }
  if (framework === 'svelte') {
    return `<script>\n  export let className = '';\n</script>\n\n${clean.replace('<svg', '<svg class={className} {...$$restProps}')}`;
  }
  const jsxSvg = htmlToJsx(clean)
    .replace(/\b([a-z]+-[a-z-]+)(?=\s*=)/g, (m) => (m.startsWith('aria-') || m.startsWith('data-') ? m : camelProp(m)))
    .replace('<svg', '<svg {...props}');
  const tsType = framework === 'react-ts' ? ': React.SVGProps<SVGSVGElement>' : '';
  return `export function ${name}(props${tsType}) {\n  return (\n    ${jsxSvg.replace(/\n/g, '\n    ')}\n  );\n}`;
}

export function svgToDataUri(svg) {
  const minified = String(svg)
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/\s+/g, ' ')
    .replace(/>\s+</g, '><')
    .trim();
  const encoded = encodeURIComponent(minified)
    .replace(/%20/g, ' ')
    .replace(/%3D/g, '=')
    .replace(/%3A/g, ':')
    .replace(/%2F/g, '/')
    .replace(/%22/g, "'");
  const utf8Uri = `data:image/svg+xml,${encoded}`;
  const b64Uri = `data:image/svg+xml;base64,${encodeBase64(utf8ToBytes(minified))}`;
  return {
    utf8Uri,
    b64Uri,
    cssBg: `background-image: url("${utf8Uri}");`,
    imgTag: `<img src="${utf8Uri}" alt="" />`,
    minified,
  };
}

/* ==========================================================================
   6. COMMONJS ↔ ES MODULES
   ========================================================================== */

export function cjsToEsm(code) {
  let out = String(code);
  out = out.replace(/(?:const|let|var)\s+(\{[^}]+\})\s*=\s*require\(\s*(['"][^'"]+['"])\s*\)\s*;?/g, 'import $1 from $2;');
  out = out.replace(/(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*=\s*require\(\s*(['"][^'"]+['"])\s*\)\s*;?/g, 'import $1 from $2;');
  out = out.replace(/require\(\s*(['"][^'"]+['"])\s*\)\s*;?/g, 'import $1;');
  out = out.replace(/module\.exports\s*=\s*\{([\s\S]*?)\}\s*;?/g, 'export {$1};');
  out = out.replace(/module\.exports\s*=\s*/g, 'export default ');
  out = out.replace(/\bexports\.([A-Za-z_$][\w$]*)\s*=\s*/g, 'export const $1 = ');
  return out;
}

export function esmToCjs(code) {
  let out = String(code);
  out = out.replace(/import\s+(\{[^}]+\})\s+from\s+(['"][^'"]+['"])\s*;?/g, 'const $1 = require($2);');
  out = out.replace(/import\s+\*\s+as\s+([A-Za-z_$][\w$]*)\s+from\s+(['"][^'"]+['"])\s*;?/g, 'const $1 = require($2);');
  out = out.replace(/import\s+([A-Za-z_$][\w$]*)\s+from\s+(['"][^'"]+['"])\s*;?/g, 'const $1 = require($2);');
  out = out.replace(/import\s+(['"][^'"]+['"])\s*;?/g, 'require($1);');
  out = out.replace(/export\s+default\s+/g, 'module.exports = ');
  out = out.replace(/export\s+(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*=/g, 'exports.$1 =');
  out = out.replace(/export\s+function\s+([A-Za-z_$][\w$]*)/g, 'exports.$1 = function $1');
  return out;
}

/* ==========================================================================
   7. DOCKER RUN ↔ DOCKER COMPOSE
   ========================================================================== */

function tokenizeShell(cmd) {
  const tokens = [];
  const cleaned = String(cmd).replace(/\\\r?\n/g, ' ').trim();
  const re = /'([^']*)'|"([^"]*)"|(\S+)/g;
  let m;
  while ((m = re.exec(cleaned))) tokens.push(m[1] ?? m[2] ?? m[3]);
  return tokens;
}

export function dockerRunToCompose(cmd) {
  const tokens = tokenizeShell(cmd);
  let i = 0;
  if (tokens[i] === 'docker') i++;
  if (tokens[i] === 'run') i++;

  let name = 'app', image = '', restart = '', workdir = '', network = '';
  const ports = [], env = [], volumes = [], command = [];

  while (i < tokens.length) {
    const t = tokens[i];
    if (image) { command.push(t); i++; continue; }
    if (t === '-d' || t === '--detach' || t === '--rm' || t === '-it' || t === '-i' || t === '-t') { i++; continue; }
    if ((t === '-p' || t === '--publish') && tokens[i + 1]) { ports.push(tokens[++i]); i++; continue; }
    if ((t === '-e' || t === '--env') && tokens[i + 1]) { env.push(tokens[++i]); i++; continue; }
    if ((t === '-v' || t === '--volume') && tokens[i + 1]) { volumes.push(tokens[++i]); i++; continue; }
    if (t === '--name' && tokens[i + 1]) { name = tokens[++i]; i++; continue; }
    if (t === '--restart' && tokens[i + 1]) { restart = tokens[++i]; i++; continue; }
    if ((t === '-w' || t === '--workdir') && tokens[i + 1]) { workdir = tokens[++i]; i++; continue; }
    if (t === '--network' && tokens[i + 1]) { network = tokens[++i]; i++; continue; }
    if (t.startsWith('--name=')) { name = t.slice(7); i++; continue; }
    if (t.startsWith('--restart=')) { restart = t.slice(10); i++; continue; }
    if (t.startsWith('-')) { i++; continue; }
    image = t;
    i++;
  }
  if (!image) throw new Error('Could not detect Docker image in docker run command.');

  const lines = ['services:', `  ${name}:`, `    image: ${image}`];
  if (restart) lines.push(`    restart: ${restart}`);
  if (workdir) lines.push(`    working_dir: ${workdir}`);
  if (ports.length) { lines.push('    ports:'); ports.forEach((p) => lines.push(`      - "${p}"`)); }
  if (env.length) { lines.push('    environment:'); env.forEach((e) => lines.push(`      - ${e}`)); }
  if (volumes.length) { lines.push('    volumes:'); volumes.forEach((v) => lines.push(`      - ${v}`)); }
  if (network) { lines.push('    networks:', `      - ${network}`); }
  if (command.length) lines.push(`    command: ${command.join(' ')}`);
  return lines.join('\n');
}

export function composeToDockerRun(yamlText) {
  const lines = String(yamlText).replace(/\r\n/g, '\n').split('\n');
  let name = '', image = '', restart = '', workdir = '', command = '';
  const ports = [], env = [], volumes = [];
  let section = '';

  for (const raw of lines) {
    const trimmed = raw.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const indent = raw.match(/^ */)[0].length;
    if (indent === 2 && trimmed.endsWith(':') && !name) { name = trimmed.slice(0, -1); continue; }
    if (trimmed.startsWith('image:')) { image = trimmed.slice(6).trim().replace(/^['"]|['"]$/g, ''); section = ''; }
    else if (trimmed.startsWith('restart:')) { restart = trimmed.slice(8).trim(); section = ''; }
    else if (trimmed.startsWith('working_dir:')) { workdir = trimmed.slice(12).trim(); section = ''; }
    else if (trimmed.startsWith('command:')) { command = trimmed.slice(8).trim(); section = ''; }
    else if (trimmed === 'ports:') section = 'ports';
    else if (trimmed === 'environment:') section = 'env';
    else if (trimmed === 'volumes:') section = 'volumes';
    else if (trimmed.startsWith('- ')) {
      const v = trimmed.slice(2).trim().replace(/^['"]|['"]$/g, '');
      if (section === 'ports') ports.push(v);
      else if (section === 'env') env.push(v);
      else if (section === 'volumes') volumes.push(v);
    } else if (section === 'env' && trimmed.includes(':')) {
      const i = trimmed.indexOf(':');
      env.push(`${trimmed.slice(0, i).trim()}=${trimmed.slice(i + 1).trim().replace(/^['"]|['"]$/g, '')}`);
    }
  }
  if (!image) throw new Error('No "image:" field found in Docker Compose YAML.');
  const parts = ['docker run -d'];
  if (name) parts.push(`--name ${name}`);
  if (restart) parts.push(`--restart ${restart}`);
  if (workdir) parts.push(`-w ${workdir}`);
  ports.forEach((p) => parts.push(`-p ${p}`));
  env.forEach((e) => parts.push(`-e ${e}`));
  volumes.forEach((v) => parts.push(`-v ${v}`));
  parts.push(image);
  if (command) parts.push(command);
  return parts.join(' \\\n  ');
}

/* ==========================================================================
   8. GLOB ↔ REGEX
   ========================================================================== */

export function globToRegex(glob) {
  let re = '^';
  const s = String(glob);
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if (ch === '*' && s[i + 1] === '*') {
      if (s[i + 2] === '/') { re += '(?:.*/)?'; i += 2; }
      else { re += '.*'; i++; }
    } else if (ch === '*') re += '[^/]*';
    else if (ch === '?') re += '[^/]';
    else if (ch === '{') {
      const end = s.indexOf('}', i);
      if (end !== -1) {
        const alts = s.slice(i + 1, end).split(',').map((a) => a.replace(/[.+^$|()[\]\\]/g, '\\$&'));
        re += `(?:${alts.join('|')})`;
        i = end;
      } else re += '\\{';
    } else if (ch === '[') {
      const end = s.indexOf(']', i);
      if (end !== -1) { re += s.slice(i, end + 1).replace(/^\[!/, '[^'); i = end; }
      else re += '\\[';
    } else if ('.+^$|()\\'.includes(ch)) {
      re += '\\' + ch;
    } else {
      re += ch;
    }
  }
  return re + '$';
}

/* ==========================================================================
   9. CRON → GITHUB ACTIONS / AWS EVENTBRIDGE / K8S CRONJOB
   ========================================================================== */

export function convertCloudCron(unixCron) {
  const parts = String(unixCron).trim().split(/\s+/);
  if (parts.length !== 5) throw new Error('Enter a standard 5-field Unix cron expression (min hour dom month dow).');
  const [min, hr, dom, mon, dow] = parts;
  // AWS EventBridge uses 6 fields: min hr dom month dow year, and requires ? in either dom or dow
  const awsDow = dow === '*' ? (dom === '*' ? '?' : '?') : dow.replace(/\b0\b/g, 'SUN').replace(/\b([1-6])\b/g, (_, d) => String(Number(d) + 1));
  const awsDom = awsDow !== '?' && dom === '*' ? '?' : dom;
  const awsExpr = `cron(${min} ${hr} ${awsDom} ${mon} ${awsDow} *)`;

  const ghaYaml = `on:\n  schedule:\n    - cron: '${parts.join(' ')}'`;
  const k8sYaml = `apiVersion: batch/v1\nkind: CronJob\nmetadata:\n  name: scheduled-task\nspec:\n  schedule: "${parts.join(' ')}"\n  jobTemplate:\n    spec:\n      template:\n        spec:\n          restartPolicy: OnFailure`;
  return { awsExpr, ghaYaml, k8sYaml };
}

/* ==========================================================================
   10. APACHE .HTACCESS ↔ NGINX REWRITE RULES
   ========================================================================== */

export function htaccessToNginx(src) {
  const out = [];
  for (const raw of String(src).replace(/\r\n/g, '\n').split('\n')) {
    const line = raw.trim();
    if (!line || line.startsWith('#')) { if (line) out.push(line); continue; }
    if (/^RewriteEngine\s+On/i.test(line)) continue;

    let m = line.match(/^Redirect\s+(301|302|permanent|temp)\s+(\S+)\s+(\S+)/i);
    if (m) {
      const code = m[1] === 'permanent' || m[1] === '301' ? '301' : '302';
      out.push(`location = ${m[2]} {\n  return ${code} ${m[3]};\n}`);
      continue;
    }
    m = line.match(/^RewriteRule\s+(\S+)\s+(\S+)(?:\s+\[([^\]]+)\])?/i);
    if (m) {
      const flags = (m[3] || '').toUpperCase();
      const ngFlag = flags.includes('R=301') ? 'permanent' : flags.includes('R') ? 'redirect' : flags.includes('L') ? 'last' : 'break';
      const pat = m[1].startsWith('^/') ? m[1] : `^/${m[1].replace(/^\^/, '')}`;
      out.push(`rewrite ${pat} ${m[2]} ${ngFlag};`);
      continue;
    }
    m = line.match(/^Header\s+(?:always\s+)?set\s+(\S+)\s+(.+)$/i);
    if (m) {
      out.push(`add_header ${m[1]} ${m[2]} always;`);
      continue;
    }
    m = line.match(/^ErrorDocument\s+(\d{3})\s+(\S+)/i);
    if (m) {
      out.push(`error_page ${m[1]} ${m[2]};`);
      continue;
    }
    if (/^Deny\s+from\s+all/i.test(line)) { out.push('deny all;'); continue; }
    out.push(`# Unmapped Apache directive: ${line}`);
  }
  return out.join('\n');
}

export function nginxToHtaccess(src) {
  const out = ['RewriteEngine On'];
  for (const raw of String(src).replace(/\r\n/g, '\n').split('\n')) {
    const line = raw.trim().replace(/;$/, '');
    if (!line || line.startsWith('#') || line === '{' || line === '}') continue;

    let m = line.match(/^rewrite\s+(\S+)\s+(\S+)\s+(permanent|redirect|last|break)$/i);
    if (m) {
      const fl = m[3] === 'permanent' ? 'R=301,L' : m[3] === 'redirect' ? 'R=302,L' : 'L';
      out.push(`RewriteRule ${m[1]} ${m[2]} [${fl}]`);
      continue;
    }
    m = line.match(/^add_header\s+(\S+)\s+(.+?)(?:\s+always)?$/i);
    if (m) { out.push(`Header always set ${m[1]} ${m[2]}`); continue; }
    m = line.match(/^error_page\s+(\d{3})\s+(\S+)/i);
    if (m) { out.push(`ErrorDocument ${m[1]} ${m[2]}`); continue; }
    if (/^deny\s+all$/i.test(line)) { out.push('Deny from all'); continue; }
    out.push(`# Unmapped Nginx directive: ${line}`);
  }
  return out.join('\n');
}
