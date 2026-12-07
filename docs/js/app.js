/**
 * Main application controller for converters.dev
 * Handles category chooser, tool routing, global search, live UTC header, clipboard, and theme.
 */

import { CATEGORIES, findCategory, findConverter, getCatalogStats } from './catalog.js';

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
  cleanupFn: null,
  searchIndex: [],
  activeSearchIdx: -1,
};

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

const categoryChooserEl = document.getElementById('category-chooser');
const catalogMetaEl = document.getElementById('catalog-meta');
const workspaceEl = document.getElementById('workspace');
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

async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    showToast('Copied to clipboard');
  } catch {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    document.execCommand('copy');
    ta.remove();
    showToast('Copied to clipboard');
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
   Live Header UTC Clock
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
}

/* ==========================================================================
   Category Chooser & Workspace Rendering
   ========================================================================== */

function renderCategoryChooser() {
  const stats = getCatalogStats();
  catalogMetaEl.textContent = `${stats.implemented} of ${stats.total} browser-native tools live across ${stats.categories} categories (zero file uploads)`;

  categoryChooserEl.innerHTML = CATEGORIES.map((cat) => {
    const liveCount = cat.converters.filter((c) => c.implemented).length;
    const active = cat.id === state.categoryId;
    return `
      <button
        type="button"
        class="cat-chip ${active ? 'is-active' : ''}"
        data-cat="${esc(cat.id)}"
        aria-pressed="${active ? 'true' : 'false'}"
      >
        ${liveCount > 0 ? '<span class="cat-chip-dot" title="Interactive tools ready"></span>' : ''}
        <span>${esc(cat.shortName)}</span>
        <span class="cat-chip-count">${cat.converters.length}</span>
      </button>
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
}

async function mountCategoryConverter(catId, selectedId, stage, seq) {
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
    const cleanup = renderer(selectedId, stage);
    if (typeof cleanup === 'function') state.cleanupFn = cleanup;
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
        <span class="badge badge-live">${liveCount} Interactive Tools Ready</span>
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
    mountCategoryConverter(cat.id, selectedId, stage, seq);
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
   Hash Routing
   ========================================================================== */

function parseHash() {
  const hash = window.location.hash.replace(/^#\/?/, '');
  if (!hash) return { categoryId: 'date-time', converterId: 'unix-timestamp' };
  const [catId, convId] = hash.split('/');
  const cat = findCategory(catId);
  if (!cat) return { categoryId: 'date-time', converterId: 'unix-timestamp' };
  if (convId && findConverter(cat.id, convId)) {
    return { categoryId: cat.id, converterId: convId };
  }
  const firstImpl = cat.converters.find((c) => c.implemented);
  return { categoryId: cat.id, converterId: firstImpl ? firstImpl.id : null };
}

function navigate(categoryId, converterId = null, pushHash = true) {
  state.categoryId = categoryId;
  state.converterId = converterId;
  if (pushHash) {
    const nextHash = converterId ? `#${categoryId}/${converterId}` : `#${categoryId}`;
    if (window.location.hash !== nextHash) {
      window.location.hash = nextHash;
      return; // hashchange listener will render
    }
  }
  renderCategoryChooser();
  renderWorkspace();
}

window.addEventListener('hashchange', () => {
  const { categoryId, converterId } = parseHash();
  navigate(categoryId, converterId, false);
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
navigate(initial.categoryId, initial.converterId, false);
