/**
 * Main application controller for converters.dev
 * Handles category chooser, tool routing, global search, live UTC header, clipboard, and theme.
 */

import { CATEGORIES, findCategory, findConverter } from './catalog.js';

const CATEGORY_LOADERS = {
  'date-time': () => import('./dateTimeViews.js').then((m) => m.renderDateTimeConverter),
  encoding: () => import('./encodingViews.js').then((m) => m.renderEncodingConverter),
  'data-formats': () => import('./dataFormatsViews.js').then((m) => m.renderDataFormatsConverter),
  color: () => import('./colorViews.js').then((m) => m.renderColorConverter),
  units: () => import('./unitsViews.js').then((m) => m.renderUnitsConverter),
  'numbers-math': () => import('./numbersMathViews.js').then((m) => m.renderNumbersMathConverter),
  networking: () => import('./networkingViews.js').then((m) => m.renderNetworkingConverter),
  'text-strings': () => import('./textStringsViews.js').then((m) => m.renderTextStringsConverter),
  'developer-code': () => import('./developerCodeViews.js').then((m) => m.renderDeveloperCodeConverter),
  'schemas-api': () => import('./schemasApiViews.js').then((m) => m.renderSchemasApiConverter),
  'crypto-tokens': () => import('./cryptoTokensViews.js').then((m) => m.renderCryptoTokensConverter),
  markup: () => import('./markupViews.js').then((m) => m.renderMarkupConverter),
  geo: () => import('./geoViews.js').then((m) => m.renderGeoConverter),
  finance: () => import('./financeViews.js').then((m) => m.renderFinanceConverter),
};

const loadedRenderers = new Map();
let renderSeq = 0;

function esc(val) {
  return String(val ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

const state = {
  categoryId: 'date-time',
  converterId: 'unix-timestamp',
  urlParams: new URLSearchParams(),
  cleanupFn: null,
  syncUrlFn: null,
  searchIndex: [],
  activeSearchIdx: -1,
};

// Derived mirror fields that are automatically recomputed from their authoritative peer
const DERIVED_INPUT_IDS = new Set([
  'sc-right', 'unix-date-input', 'dur-seconds', 'dur-y', 'dur-mo', 'dur-d', 'dur-h', 'dur-mi', 'dur-s',
  'cal-jdn', 'cal-iso-week', 'tc-frames', 'tc-ms', 'col-picker', 'cn-picker', 'tw-picker', 'ansi-picker',
  'cf-r', 'cf-g', 'cf-b', 'cf-a', 'cf-h', 'cf-s', 'cf-l', 'cf-v', 'cf-c', 'cf-m', 'cf-y', 'cf-k',
  'cf-L', 'cf-C', 'cf-H', 'cf-w', 'kel-range', 'kel-hex', 'u-to-val', 'rom-str', 'nw-words', 'fp-hex',
  'cx-r', 'cx-th', 'ch-sym', 'jwt-hdr', 'jwt-pay', 'jp-pem', 'utm-z', 'utm-h', 'utm-e', 'utm-n',
  'gh-hash', 'aa-apy', 'bp-pct', 'bp-dec', 'vt-gross', 'mm-margin', 'cu-mbtc', 'cu-bits', 'cu-sat',
  'cu-gwei', 'cu-wei', 'tz-add-select', 'mp-add-tz', 'rg-re',
]);

// Build flat search index across all categories and converters
for (const cat of CATEGORIES) {
  for (const conv of cat.converters) {
    state.searchIndex.push({
      categoryId: cat.id,
      categoryName: cat.name,
      converterId: conv.id,
      name: conv.name,
      short: conv.short,
      implemented: Boolean(conv.implemented),
      haystack: `${conv.name} ${conv.short} ${cat.name} ${(conv.keywords || []).join(' ')}`.toLowerCase(),
    });
  }
}

/* ==========================================================================
   DOM References
   ========================================================================== */

const categoryScrollWrapEl = document.getElementById('category-scroll-wrap');
const categoryChooserEl = document.getElementById('category-chooser');
const catScrollLeftBtn = document.getElementById('cat-scroll-left');
const catScrollRightBtn = document.getElementById('cat-scroll-right');
const workspaceEl = document.getElementById('workspace');
const shareLinkBtn = document.getElementById('share-link-btn');
const liveUtcTextEl = document.getElementById('live-utc-text');
const liveUtcBtn = document.getElementById('live-utc-btn');
const themeToggleBtn = document.getElementById('theme-toggle');
const searchInput = document.getElementById('global-search');
const searchDropdown = document.getElementById('search-dropdown');
const toastEl = document.getElementById('toast');

/* ==========================================================================
   Toast & Clipboard
   ========================================================================== */

let toastTimer = null;
function showToast(message) {
  toastEl.textContent = message;
  toastEl.classList.add('is-visible');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toastEl.classList.remove('is-visible'), 1800);
}

async function copyText(text, toastMessage = 'Copied to clipboard') {
  try {
    await navigator.clipboard.writeText(text);
    showToast(toastMessage);
  } catch {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    document.execCommand('copy');
    ta.remove();
    showToast(toastMessage);
  }
}

document.addEventListener('click', (e) => {
  const btn = e.target.closest('[data-copy]');
  if (btn) {
    copyText(btn.dataset.copy);
  }
});

document.addEventListener('converters:copy', (e) => {
  if (typeof e.detail === 'string') copyText(e.detail);
});

/* ==========================================================================
   Theme Management
   ========================================================================== */

function initTheme() {
  const saved = localStorage.getItem('converters-theme');
  const preferredDark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
  const initial = saved || (preferredDark ? 'dark' : 'light');
  applyTheme(initial);

  themeToggleBtn.addEventListener('click', () => {
    const cur = document.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'light';
    const next = cur === 'dark' ? 'light' : 'dark';
    localStorage.setItem('converters-theme', next);
    applyTheme(next);
  });
}

function applyTheme(theme) {
  document.documentElement.setAttribute('data-theme', theme);
  themeToggleBtn.setAttribute('aria-label', theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme');
  themeToggleBtn.innerHTML =
    theme === 'dark'
      ? `<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"/></svg>`
      : `<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/></svg>`;
}

/* ==========================================================================
   Live Header UTC Clock & Share Button
   ========================================================================== */

function initLiveClock() {
  const tick = () => {
    const now = new Date();
    liveUtcTextEl.textContent = now.toISOString().slice(11, 19) + 'Z';
  };
  tick();
  setInterval(tick, 1000);
  liveUtcBtn.addEventListener('click', () => {
    copyText(String(Math.floor(Date.now() / 1000)));
  });

  shareLinkBtn?.addEventListener('click', () => {
    if (typeof state.syncUrlFn === 'function') {
      state.syncUrlFn({ force: true });
    }
    copyText(window.location.href, 'Copied shareable link');
  });
}

/* ==========================================================================
   Deep-Link Value Sync (Serialize & Restore Converter Inputs)
   ========================================================================== */

function getStageControls(stage) {
  const all = [...stage.querySelectorAll('input, textarea, select')];
  const controls = [];
  let seenEpoch = false;
  let seenUkey = false;
  let primaryEl = null;

  for (const el of all) {
    if (el.readOnly || el.disabled) continue;
    if (el.type === 'color' || el.type === 'button' || el.type === 'submit') continue;
    if (el.dataset.bit) continue;
    if (el.id && DERIVED_INPUT_IDS.has(el.id)) continue;

    if (el.dataset.epoch) {
      if (seenEpoch) continue;
      seenEpoch = true;
    }
    if (el.dataset.ukey) {
      if (seenUkey) continue;
      seenUkey = true;
    }

    const rawKey = el.id || (el.dataset.epoch ? `epoch_${el.dataset.epoch}` : el.dataset.ukey ? `u_${el.dataset.ukey}` : null);
    if (!rawKey) continue;

    const isOption = el.tagName === 'SELECT' || el.type === 'checkbox';
    if (!primaryEl && !isOption) {
      primaryEl = el;
    }
    controls.push({
      el,
      rawKey,
      paramKey: el === primaryEl ? 'v' : rawKey,
      isOption,
      isPrimary: el === primaryEl,
    });
  }
  return controls;
}

function readControlValue(el) {
  if (el.type === 'checkbox') return el.checked ? '1' : '0';
  return el.value;
}

function writeControlValue(el, val) {
  if (el.type === 'checkbox') {
    const next = val === '1' || val === 'true';
    if (el.checked !== next) {
      el.checked = next;
      el.dispatchEvent(new Event('change', { bubbles: true }));
    }
    return;
  }
  if (el.tagName === 'SELECT') {
    if ([...el.options].some((o) => o.value === val)) {
      el.value = val;
      el.dispatchEvent(new Event('change', { bubbles: true }));
      el.dispatchEvent(new Event('input', { bubbles: true }));
    }
    return;
  }
  el.value = val;
  el.dispatchEvent(new Event('input', { bubbles: true }));
  el.dispatchEvent(new Event('change', { bubbles: true }));
}

function bindStageUrlSync(stage, catId, selectedId, incomingParams) {
  const controls = getStageControls(stage);
  const defaults = new Map(controls.map((c) => [c.paramKey, readControlValue(c.el)]));

  // 1. Restore from URL query params if present
  if (incomingParams && [...incomingParams.keys()].length > 0) {
    // Restore options (selects / checkboxes) first so units/modes are active before values compute
    for (const c of controls.filter((x) => x.isOption)) {
      const val = incomingParams.get(c.paramKey) ?? incomingParams.get(c.rawKey);
      if (val !== null) writeControlValue(c.el, val);
    }
    // Restore values
    for (const c of controls.filter((x) => !x.isOption)) {
      let val = incomingParams.get(c.paramKey) ?? incomingParams.get(c.rawKey);
      if (val === null && c.isPrimary) {
        val = incomingParams.get('value') ?? incomingParams.get('q');
      }
      if (val !== null) writeControlValue(c.el, val);
    }
  }

  // 2. Sync user edits back into URL hash without pushing extra history entries
  let debounceTimer = null;
  let dirty = incomingParams && [...incomingParams.keys()].length > 0;

  function syncNow({ force = false } = {}) {
    if (!force && !dirty) return;
    const params = new URLSearchParams();
    const MAX_QUERY_LEN = 2000;

    for (const c of controls) {
      const cur = readControlValue(c.el);
      const def = defaults.get(c.paramKey);
      const shouldInclude = c.isPrimary ? (force || cur !== def || dirty) : cur !== def;
      if (!shouldInclude) continue;
      if (c.isPrimary && cur === '' && !force) continue;

      const candidate = new URLSearchParams(params);
      candidate.set(c.paramKey, cur);
      if (candidate.toString().length <= MAX_QUERY_LEN) {
        params.set(c.paramKey, cur);
      }
    }

    const qs = params.toString();
    const nextHash = `#${catId}/${selectedId}${qs ? `?${qs}` : ''}`;
    if (window.location.hash !== nextHash) {
      history.replaceState(null, '', nextHash);
    }
  }

  function scheduleSync() {
    dirty = true;
    clearTimeout(debounceTimer);
    debounceTimer = setTimeout(() => syncNow(), 150);
  }

  const onInput = () => scheduleSync();
  const onClick = (e) => {
    if (e.target.closest('.preset-btn, .btn, .segmented button, [data-clk], [data-slot-hour]')) {
      setTimeout(scheduleSync, 0);
    }
  };

  stage.addEventListener('input', onInput);
  stage.addEventListener('change', onInput);
  stage.addEventListener('click', onClick);

  state.syncUrlFn = syncNow;

  return () => {
    clearTimeout(debounceTimer);
    stage.removeEventListener('input', onInput);
    stage.removeEventListener('change', onInput);
    stage.removeEventListener('click', onClick);
    if (state.syncUrlFn === syncNow) state.syncUrlFn = null;
  };
}

/* ==========================================================================
   Category Chooser & Workspace Rendering
   ========================================================================== */

function updateCategoryScrollState() {
  if (!categoryChooserEl || !categoryScrollWrapEl) return;
  const maxScroll = categoryChooserEl.scrollWidth - categoryChooserEl.clientWidth;
  const hasOverflow = maxScroll > 2;
  const canLeft = hasOverflow && categoryChooserEl.scrollLeft > 2;
  const canRight = hasOverflow && categoryChooserEl.scrollLeft < maxScroll - 2;

  categoryScrollWrapEl.classList.toggle('can-scroll-left', canLeft);
  categoryScrollWrapEl.classList.toggle('can-scroll-right', canRight);
  if (catScrollLeftBtn) catScrollLeftBtn.hidden = !canLeft;
  if (catScrollRightBtn) catScrollRightBtn.hidden = !canRight;
}

let categoryChooserInitialized = false;

function initCategoryChooser() {
  if (categoryChooserInitialized || !categoryChooserEl) return;
  categoryChooserInitialized = true;

  categoryChooserEl.innerHTML = CATEGORIES.map((cat) => {
    const active = cat.id === state.categoryId;
    return `
      <button
        type="button"
        class="cat-chip ${active ? 'is-active' : ''}"
        data-cat="${esc(cat.id)}"
        aria-pressed="${active ? 'true' : 'false'}"
        title="${esc(cat.name)} (${cat.converters.length} converters)"
      >${esc(cat.shortName)}</button>
    `;
  }).join('');

  categoryChooserEl.querySelectorAll('[data-cat]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const cat = findCategory(btn.dataset.cat);
      if (!cat) return;
      const firstImpl = cat.converters.find((c) => c.implemented);
      navigate(cat.id, firstImpl ? firstImpl.id : null);
    });
  });

  const scrollStep = () => Math.max(180, Math.round(categoryChooserEl.clientWidth * 0.65));
  catScrollLeftBtn?.addEventListener('click', () => {
    categoryChooserEl.scrollBy({ left: -scrollStep(), behavior: 'smooth' });
  });
  catScrollRightBtn?.addEventListener('click', () => {
    categoryChooserEl.scrollBy({ left: scrollStep(), behavior: 'smooth' });
  });

  categoryChooserEl.addEventListener('scroll', updateCategoryScrollState, { passive: true });
  if (typeof ResizeObserver === 'function') {
    const ro = new ResizeObserver(updateCategoryScrollState);
    ro.observe(categoryChooserEl);
  }
  window.addEventListener('resize', updateCategoryScrollState, { passive: true });
  requestAnimationFrame(updateCategoryScrollState);
}

function renderCategoryChooser() {
  const isFirstRender = !categoryChooserInitialized;
  if (isFirstRender) initCategoryChooser();

  let activeBtn = null;
  categoryChooserEl.querySelectorAll('[data-cat]').forEach((btn) => {
    const active = btn.dataset.cat === state.categoryId;
    btn.classList.toggle('is-active', active);
    btn.setAttribute('aria-pressed', active ? 'true' : 'false');
    if (active) activeBtn = btn;
  });

  if (activeBtn && categoryChooserEl.scrollWidth > categoryChooserEl.clientWidth + 2) {
    activeBtn.scrollIntoView({
      behavior: isFirstRender ? 'auto' : 'smooth',
      inline: 'nearest',
      block: 'nearest',
    });
  }
  requestAnimationFrame(updateCategoryScrollState);
}

async function mountCategoryConverter(catId, selectedId, stage, seq, incomingParams) {
  try {
    let renderer = loadedRenderers.get(catId);
    if (!renderer) {
      stage.innerHTML = `<div style="padding:24px;color:var(--ink-muted);font-size:0.9rem">Loading converter module…</div>`;
      const loader = CATEGORY_LOADERS[catId];
      if (!loader) throw new Error(`No loader registered for ${catId}`);
      renderer = await loader();
      loadedRenderers.set(catId, renderer);
    }
    if (seq !== renderSeq) return;
    const hasUrlState = incomingParams && [...incomingParams.keys()].length > 0;
    stage.dataset.hasUrlState = hasUrlState ? '1' : '0';
    const viewCleanup = renderer(selectedId, stage);
    const syncCleanup = bindStageUrlSync(stage, catId, selectedId, incomingParams);
    state.cleanupFn = () => {
      syncCleanup();
      if (typeof viewCleanup === 'function') viewCleanup();
    };
  } catch (err) {
    if (seq !== renderSeq) return;
    stage.innerHTML = `<div class="error-banner">Failed to load converter: ${esc(err?.message || err)}</div>`;
  }
}

function renderWorkspace() {
  if (typeof state.cleanupFn === 'function') {
    state.cleanupFn();
    state.cleanupFn = null;
  }

  const seq = ++renderSeq;
  const cat = findCategory(state.categoryId) || CATEGORIES[0];
  const liveCount = cat.converters.filter((c) => c.implemented).length;

  const activeConv = state.converterId ? cat.converters.find((c) => c.id === state.converterId) : null;
  document.title = activeConv && activeConv.implemented
    ? `${activeConv.name} — converters.dev`
    : `${cat.name} — converters.dev`;

  if (liveCount > 0) {
    const selectedId =
      activeConv && activeConv.implemented
        ? activeConv.id
        : cat.converters.find((c) => c.implemented).id;
    state.converterId = selectedId;

    workspaceEl.innerHTML = `
      <div class="category-hero">
        <div>
          <h1>${esc(cat.name)}</h1>
          <p>${esc(cat.description)}</p>
        </div>
      </div>

      <div class="workspace-grid">
        <aside class="tool-rail" aria-label="${esc(cat.name)} converters">
          <div class="tool-rail-heading">Choose Converter (${cat.converters.length})</div>
          <ul class="tool-list">
            ${cat.converters
              .map((c) => {
                const isActive = c.id === selectedId;
                return `
                  <li>
                    <button
                      type="button"
                      class="tool-btn ${isActive ? 'is-active' : ''}"
                      data-tool="${esc(c.id)}"
                      aria-current="${isActive ? 'page' : 'false'}"
                    >
                      <span class="tool-btn-name">${esc(c.name)}</span>
                      <span class="tool-btn-short">${esc(c.short)}</span>
                    </button>
                  </li>
                `;
              })
              .join('')}
          </ul>
        </aside>

        <section class="converter-stage" id="converter-stage" aria-live="polite"></section>
      </div>
    `;

    workspaceEl.querySelectorAll('[data-tool]').forEach((btn) => {
      btn.addEventListener('click', () => navigate(cat.id, btn.dataset.tool));
    });

    const stage = workspaceEl.querySelector('#converter-stage');
    const params = state.urlParams;
    state.urlParams = new URLSearchParams();
    mountCategoryConverter(cat.id, selectedId, stage, seq, params);
  } else {
    workspaceEl.innerHTML = `
      <div class="category-hero">
        <div>
          <h1>${esc(cat.name)}</h1>
          <p>${esc(cat.description)}</p>
        </div>
        <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">
          <span class="badge badge-accent">Priority #${cat.priority} · Browser-Native</span>
          <button type="button" class="btn btn-sm btn-primary" id="jump-date-time">Open Date &amp; Time Tools →</button>
        </div>
      </div>

      <div class="catalog-grid">
        ${cat.converters
          .map(
            (c) => `
          <article class="catalog-card" id="card-${esc(c.id)}">
            <div class="catalog-card-top">
              <h3>${esc(c.name)}</h3>
              <span class="badge badge-queued">Queued</span>
            </div>
            <p>${esc(c.short)}</p>
          </article>
        `
          )
          .join('')}
      </div>
    `;

    workspaceEl.querySelector('#jump-date-time')?.addEventListener('click', () => {
      navigate('date-time', 'unix-timestamp');
    });

    if (state.converterId) {
      const targetCard = workspaceEl.querySelector(`#card-${CSS.escape(state.converterId)}`);
      if (targetCard) {
        targetCard.style.borderColor = 'var(--accent)';
        targetCard.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    }
  }
}

/* ==========================================================================
   Hash Routing (with Deep-Link Query Parameters)
   ========================================================================== */

function parseHash() {
  const raw = window.location.hash.replace(/^#\/?/, '');
  const qIdx = raw.indexOf('?');
  const path = qIdx === -1 ? raw : raw.slice(0, qIdx);
  const hashParams = qIdx === -1 ? new URLSearchParams() : new URLSearchParams(raw.slice(qIdx + 1));
  const params = [...hashParams.keys()].length > 0 ? hashParams : new URLSearchParams(window.location.search);

  if (!path) return { categoryId: 'date-time', converterId: 'unix-timestamp', params };
  const [catId, convId] = path.split('/');
  const cat = findCategory(catId);
  if (!cat) return { categoryId: 'date-time', converterId: 'unix-timestamp', params };
  if (convId && findConverter(cat.id, convId)) {
    return { categoryId: cat.id, converterId: convId, params };
  }
  const firstImpl = cat.converters.find((c) => c.implemented);
  return { categoryId: cat.id, converterId: firstImpl ? firstImpl.id : null, params };
}

function navigate(categoryId, converterId = null, pushHash = true, params = new URLSearchParams()) {
  state.categoryId = categoryId;
  state.converterId = converterId;
  state.urlParams = params instanceof URLSearchParams ? params : new URLSearchParams();
  if (pushHash) {
    const qs = state.urlParams.toString();
    const nextHash = converterId ? `#${categoryId}/${converterId}${qs ? `?${qs}` : ''}` : `#${categoryId}`;
    if (window.location.hash !== nextHash) {
      window.location.hash = nextHash;
      return; // hashchange listener will render
    }
  }
  renderCategoryChooser();
  renderWorkspace();
}

window.addEventListener('hashchange', () => {
  const { categoryId, converterId, params } = parseHash();
  navigate(categoryId, converterId, false, params);
});

/* ==========================================================================
   Global Quick Search
   ========================================================================== */

function initSearch() {
  let currentMatches = [];

  function renderDropdown(query) {
    const q = query.trim().toLowerCase();
    if (!q) {
      searchDropdown.hidden = true;
      currentMatches = [];
      state.activeSearchIdx = -1;
      return;
    }

    currentMatches = state.searchIndex
      .filter((item) => item.haystack.includes(q))
      .sort((a, b) => Number(b.implemented) - Number(a.implemented))
      .slice(0, 12);

    state.activeSearchIdx = currentMatches.length ? 0 : -1;

    if (!currentMatches.length) {
      searchDropdown.innerHTML = `<div style="padding:12px;font-size:0.84rem;color:var(--ink-muted)">No browser-native converter matched "${esc(query)}".</div>`;
      searchDropdown.hidden = false;
      return;
    }

    searchDropdown.innerHTML = currentMatches
      .map(
        (m, idx) => `
        <button type="button" class="search-item ${idx === 0 ? 'active' : ''}" data-search-idx="${idx}">
          <div>
            <div class="search-item-title">${esc(m.name)}</div>
            <div class="search-item-sub">${esc(m.categoryName)} · ${esc(m.short)}</div>
          </div>
          <span class="badge ${m.implemented ? 'badge-live' : 'badge-queued'}">${m.implemented ? 'Live' : 'Queued'}</span>
        </button>
      `
      )
      .join('');

    searchDropdown.hidden = false;

    searchDropdown.querySelectorAll('[data-search-idx]').forEach((btn) => {
      btn.addEventListener('click', () => selectMatch(Number(btn.dataset.searchIdx)));
    });
  }

  function selectMatch(idx) {
    const m = currentMatches[idx];
    if (!m) return;
    searchInput.value = '';
    searchDropdown.hidden = true;
    searchInput.blur();
    navigate(m.categoryId, m.converterId);
  }

  searchInput.addEventListener('input', () => renderDropdown(searchInput.value));

  searchInput.addEventListener('keydown', (e) => {
    if (searchDropdown.hidden || !currentMatches.length) return;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      state.activeSearchIdx = (state.activeSearchIdx + 1) % currentMatches.length;
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      state.activeSearchIdx = (state.activeSearchIdx - 1 + currentMatches.length) % currentMatches.length;
    } else if (e.key === 'Enter') {
      e.preventDefault();
      selectMatch(state.activeSearchIdx >= 0 ? state.activeSearchIdx : 0);
      return;
    } else if (e.key === 'Escape') {
      searchDropdown.hidden = true;
      searchInput.blur();
      return;
    } else {
      return;
    }
    searchDropdown.querySelectorAll('.search-item').forEach((el, i) => {
      el.classList.toggle('active', i === state.activeSearchIdx);
    });
  });

  document.addEventListener('click', (e) => {
    if (!e.target.closest('.search-wrap')) searchDropdown.hidden = true;
  });

  document.addEventListener('keydown', (e) => {
    const isInput = ['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName);
    if ((e.key === '/' && !isInput) || ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k')) {
      e.preventDefault();
      searchInput.focus();
      searchInput.select();
    }
  });
}

/* ==========================================================================
   Bootstrap
   ========================================================================== */

initTheme();
initLiveClock();
initSearch();

const initial = parseHash();
navigate(initial.categoryId, initial.converterId, false, initial.params);

if ('serviceWorker' in navigator && (window.location.protocol === 'https:' || window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1')) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  });
}
