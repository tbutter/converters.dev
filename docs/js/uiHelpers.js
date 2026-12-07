/**
 * Shared DOM, escaping, and standard bidirectional converter UI builders.
 */

export function esc(val) {
  return String(val ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function kvRow(label, value, copyValue = value) {
  return `
    <div class="kv-row">
      <div class="kv-key">${esc(label)}</div>
      <div class="kv-val">${esc(value)}</div>
      <button type="button" class="copy-btn" data-copy="${esc(copyValue)}">Copy</button>
    </div>
  `;
}

export function emitCopy(el, text) {
  el.dispatchEvent(new CustomEvent('converters:copy', { bubbles: true, detail: String(text ?? '') }));
}

/**
 * Renders a clean two-pane bidirectional or one-way text converter.
 */
export function mountSplitConverter(container, config) {
  const {
    title,
    description,
    leftLabel = 'Input',
    rightLabel = 'Output',
    initialLeft = '',
    presets = [],
    optionsHtml = '',
    bidirectional = true,
    forward,
    backward,
    onMount,
  } = config;

  container.innerHTML = `
    <div class="stage-header">
      <div>
        <h2>${esc(title)}</h2>
        <p>${esc(description)}</p>
      </div>
      <span class="badge badge-live">100% Browser</span>
    </div>

    ${optionsHtml ? `<div class="toolbar" id="sc-options">${optionsHtml}</div>` : ''}

    <div class="split-io">
      <div class="field">
        <label class="field-label" for="sc-left">
          <span id="sc-left-label">${esc(leftLabel)}</span>
          <span class="toolbar-group">
            <button type="button" class="copy-btn" id="sc-copy-left">Copy</button>
            <button type="button" class="copy-btn" id="sc-clear">Clear</button>
          </span>
        </label>
        <textarea id="sc-left" class="textarea textarea-tall mono" spellcheck="false">${esc(initialLeft)}</textarea>
      </div>

      <div class="field">
        <label class="field-label" for="sc-right">
          <span id="sc-right-label">${esc(rightLabel)}</span>
          <span class="toolbar-group">
            ${bidirectional ? '<button type="button" class="copy-btn" id="sc-swap" title="Swap input and output">⇄ Swap</button>' : ''}
            <button type="button" class="copy-btn" id="sc-copy-right">Copy</button>
          </span>
        </label>
        <textarea id="sc-right" class="textarea textarea-tall mono" spellcheck="false" ${bidirectional ? '' : 'readonly'}></textarea>
      </div>
    </div>

    ${
      presets.length
        ? `<div class="preset-row">${presets
            .map((p, i) => `<button type="button" class="preset-btn" data-sc-preset="${i}">${esc(p.label)}</button>`)
            .join('')}</div>`
        : ''
    }

    <div id="sc-error" class="error-banner" hidden></div>
    <div id="sc-extra" class="section-gap"></div>
  `;

  const leftEl = container.querySelector('#sc-left');
  const rightEl = container.querySelector('#sc-right');
  const errEl = container.querySelector('#sc-error');
  const extraEl = container.querySelector('#sc-extra');
  const optionsEl = container.querySelector('#sc-options');

  function runForward() {
    try {
      const res = forward(leftEl.value, { container, optionsEl, extraEl });
      if (res && typeof res === 'object' && res.error) {
        errEl.textContent = res.error;
        errEl.hidden = false;
        return;
      }
      errEl.hidden = true;
      rightEl.value = typeof res === 'string' ? res : res?.output ?? '';
      if (res && typeof res === 'object' && res.extraHtml !== undefined) {
        extraEl.innerHTML = res.extraHtml;
      }
    } catch (err) {
      errEl.textContent = err?.message || 'Conversion error.';
      errEl.hidden = false;
    }
  }

  function runBackward() {
    if (!bidirectional || !backward) return;
    try {
      const res = backward(rightEl.value, { container, optionsEl, extraEl });
      if (res && typeof res === 'object' && res.error) {
        errEl.textContent = res.error;
        errEl.hidden = false;
        return;
      }
      errEl.hidden = true;
      leftEl.value = typeof res === 'string' ? res : res?.output ?? '';
      if (res && typeof res === 'object' && res.extraHtml !== undefined) {
        extraEl.innerHTML = res.extraHtml;
      }
    } catch (err) {
      errEl.textContent = err?.message || 'Reverse conversion error.';
      errEl.hidden = false;
    }
  }

  leftEl.addEventListener('input', runForward);
  if (bidirectional && backward) {
    rightEl.addEventListener('input', runBackward);
  }

  container.querySelector('#sc-copy-left').addEventListener('click', () => emitCopy(container, leftEl.value));
  container.querySelector('#sc-copy-right').addEventListener('click', () => emitCopy(container, rightEl.value));
  container.querySelector('#sc-clear').addEventListener('click', () => {
    leftEl.value = '';
    rightEl.value = '';
    errEl.hidden = true;
    extraEl.innerHTML = '';
    leftEl.focus();
  });

  container.querySelector('#sc-swap')?.addEventListener('click', () => {
    const tmp = leftEl.value;
    leftEl.value = rightEl.value;
    rightEl.value = tmp;
    runForward();
  });

  container.querySelectorAll('[data-sc-preset]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const p = presets[Number(btn.dataset.scPreset)];
      if (!p) return;
      leftEl.value = p.value;
      runForward();
    });
  });

  if (optionsEl) {
    optionsEl.addEventListener('change', runForward);
    optionsEl.addEventListener('input', runForward);
  }

  const cleanup = onMount ? onMount({ container, leftEl, rightEl, extraEl, runForward, runBackward }) : null;
  runForward();
  return cleanup || null;
}
