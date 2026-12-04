// "Compare: Regions | Statuses" for the Status trends and Status changes views.
// Regions mode is the original behaviour (several regions, one status). Statuses mode shows one
// region with several statuses (or change categories), built by running the existing per-status
// query once for each status and merging the results, so the data pipeline is unchanged.
// Bundled into the Apps Script page by tools/sync-apps-script-charts.mjs; keep it free of imports.

const COMPARE_VIEWS = ['half_totals', 'status_changes'];
const MAX_STATUSES = 8;
const compareState = {}; // view -> { mode: 'regions' | 'statuses', statuses: [raw status values] }
let compareRerender = null;
let compareView = null;

// Series names shown in charts and tables: 'pre-permit' -> 'Pre-permit'; groups keep their case.
export function compareStatusName(value) {
  const s = String(value ?? '');
  return s ? s.charAt(0).toUpperCase() + s.slice(1) : s;
}

function controlsEl(id) { return document.getElementById(id); }

function ensureCompareControls() {
  if (controlsEl('compare-wrap')) return;
  const bar = document.querySelector('.filter-bar');
  if (!bar) return;
  const compare = document.createElement('div');
  compare.id = 'compare-wrap';
  compare.className = 'compare-switch';
  compare.hidden = true;
  compare.innerHTML = '<span>Compare</span><div class="chart-seg"><button type="button" data-compare="regions">Regions</button><button type="button" data-compare="statuses">Statuses</button></div>';
  bar.prepend(compare);

  const picker = document.createElement('div');
  picker.id = 'multi-status-wrap';
  picker.className = 'multi-region-picker multi-status-picker';
  picker.hidden = true;
  picker.innerHTML = `<span id="multi-status-label">Statuses (up to ${MAX_STATUSES})</span><details><summary id="multi-status-summary">Choose statuses</summary><div id="multi-status-options" class="region-checkboxes"></div></details>`;
  const regions = controlsEl('multi-geography-wrap');
  (regions || compare).after(picker);

  compare.addEventListener('click', (event) => {
    const button = event.target.closest('button[data-compare]');
    if (!button || !compareView) return;
    const state = compareState[compareView];
    if (state.mode === button.dataset.compare) return;
    state.mode = button.dataset.compare;
    applyCompareVisibility();
    compareRerender?.();
  });

  const details = picker.querySelector('details');
  document.addEventListener('pointerdown', (event) => { if (details.open && !picker.contains(event.target)) details.open = false; });
  picker.addEventListener('keydown', (event) => { if (event.key === 'Escape' && details.open) { details.open = false; details.querySelector('summary')?.focus(); } });
  controlsEl('multi-status-options').addEventListener('change', (event) => {
    const input = event.target;
    if (!(input instanceof HTMLInputElement) || input.type !== 'checkbox' || !compareView) return;
    const state = compareState[compareView];
    const chosen = [...picker.querySelectorAll('.status-list input:checked')].map((x) => x.value);
    if (chosen.length > MAX_STATUSES) { input.checked = false; alert(`Choose up to ${MAX_STATUSES} statuses.`); return; }
    if (!chosen.length) { input.checked = true; return; }
    state.statuses = chosen;
    updateStatusSummary();
    compareRerender?.();
  });
}

function statusChoices(view, metadata) {
  return view === 'status_changes' ? metadata.change_categories || [] : metadata.statuses || [];
}

function buildStatusOptions(view, metadata) {
  const box = controlsEl('multi-status-options');
  const items = statusChoices(view, metadata), key = `${view}|${items.join('|')}`;
  controlsEl('multi-status-label').textContent = `${view === 'status_changes' ? 'Changes' : 'Statuses'} (up to ${MAX_STATUSES})`;
  if (box.dataset.key !== key) {
    box.dataset.key = key;
    const groups = view === 'status_changes'
      ? [['Status changes', items]]
      : [['Combined statuses', items.filter((s) => /[A-Z]/.test(s.charAt(0)))], ['Statuses', items.filter((s) => !/[A-Z]/.test(s.charAt(0)))]];
    const head = '<div class="region-picker-head"><button type="button" class="region-reset status-reset" title="Clear the selection">Reset</button></div>';
    box.innerHTML = head + `<div class="status-list">${groups.filter(([, list]) => list.length).map(([title, list]) =>
      `<div class="region-group"><div class="region-group-title">${title}</div>${list.map((s) => `<label><input type="checkbox" value="${String(s).replace(/"/g, '&quot;')}"> ${compareStatusName(s)}</label>`).join('')}</div>`).join('')}</div>`;
    box.querySelector('.status-reset').addEventListener('click', () => {
      const state = compareState[compareView];
      const fallback = controlsEl('filter-status')?.value || items[0];
      state.statuses = [fallback];
      syncStatusChecks();
      updateStatusSummary();
      compareRerender?.();
    });
  }
  syncStatusChecks();
  updateStatusSummary();
}

function syncStatusChecks() {
  const state = compareState[compareView];
  document.querySelectorAll('#multi-status-options .status-list input').forEach((input) => { input.checked = state.statuses.includes(input.value); });
}

function updateStatusSummary() {
  const state = compareState[compareView], n = state.statuses.length;
  controlsEl('multi-status-summary').textContent = n === 1 ? compareStatusName(state.statuses[0]) : `${n} ${compareView === 'status_changes' ? 'changes' : 'statuses'} selected`;
}

function applyCompareVisibility() {
  const applicable = COMPARE_VIEWS.includes(compareView);
  const compare = controlsEl('compare-wrap'), picker = controlsEl('multi-status-wrap');
  if (!compare || !picker) return;
  compare.hidden = !applicable;
  if (!applicable) { picker.hidden = true; return; }
  const state = compareState[compareView], statuses = state.mode === 'statuses';
  compare.querySelectorAll('button[data-compare]').forEach((b) => b.classList.toggle('active', b.dataset.compare === state.mode));
  compare.querySelector('button[data-compare="statuses"]').textContent = compareView === 'status_changes' ? 'Changes' : 'Statuses';
  picker.hidden = !statuses;
  const set = (id, hidden) => { const el = controlsEl(id); if (el) el.hidden = hidden; };
  set('multi-geography-wrap', statuses);
  set('status-filter-wrap', statuses);
  set('geography-filter-wrap', !statuses);
}

// Called by the app at the end of setView, after it has set the usual filter visibility.
export function syncCompareControls(view, metadata, rerender) {
  ensureCompareControls();
  compareRerender = rerender;
  compareView = view;
  if (COMPARE_VIEWS.includes(view) && metadata) {
    if (!compareState[view]) compareState[view] = { mode: 'regions', statuses: [controlsEl('filter-status')?.value].filter(Boolean) };
    const valid = statusChoices(view, metadata);
    compareState[view].statuses = compareState[view].statuses.filter((s) => valid.includes(s));
    if (!compareState[view].statuses.length && valid.length) compareState[view].statuses = [valid[0]];
    buildStatusOptions(view, metadata);
  }
  applyCompareVisibility();
}

// Wraps the app's query: in Statuses mode, one query per status for the selected region, merged
// into the same shape the multi-region view returns (one series per status).
export async function compareQuery(params, query) {
  const state = compareState[params.view];
  if (!COMPARE_VIEWS.includes(params.view) || !state || state.mode !== 'statuses') return query(params);
  const geo = params.geography;
  const statuses = state.statuses.length ? state.statuses : [params.status];
  // The calculation worker stores each request in one shared Python global. Run these in order so
  // a later status cannot overwrite an earlier request before Python has consumed it.
  const results = [];
  for (const status of statuses) results.push(await query({ ...params, status, geographies: [geo] }));
  const failed = results.find((r) => r && r.error);
  if (failed) return failed;
  if (results.some((r) => !r)) return null; // superseded by a newer request
  const names = statuses.map(compareStatusName), first = results[0];
  const chart = (first.chart || []).map((row, i) => ({
    label: row.label, unit: row.unit,
    values: Object.fromEntries(statuses.map((_, j) => [names[j], Number(results[j].chart?.[i]?.values?.[geo]) || 0])),
  }));
  const cards = results.map((r, j) => {
    const card = (r.cards || [])[0];
    return card ? { label: String(card.label).replace(`${geo} percent change`, `${names[j]} percent change`), value: card.value } : null;
  }).filter(Boolean);
  return {
    ...first, chartType: 'multi-line', series: names, chart, cards,
    columns: [{ key: 'period', label: 'Period' }, ...names.map((n) => ({ key: n, label: n, numeric: true }))],
    rows: chart.map((r) => ({ period: r.label, ...r.values })),
    compare: { mode: 'statuses', geography: geo, statuses, names },
  };
}
