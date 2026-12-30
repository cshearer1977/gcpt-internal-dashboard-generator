// "Compare: Regions | Statuses" for the Status trends and Status changes views.
// Regions mode shows several regions for the chosen statuses (or change categories): with one
// status it is the original behaviour; with several statuses and several regions it becomes a grid
// of one panel per region, stacked by status. Statuses mode shows one region with several
// statuses. Both run the existing per-status query once for each status and merge the results,
// so the data pipeline is unchanged.
// Bundled into the Apps Script page by tools/sync-apps-script-charts.mjs; keep it free of imports.

const COMPARE_VIEWS = ['half_totals', 'status_changes'];
// Views with the multi-status picker: the compare views, and Country rankings (several statuses
// draw as stacked bars).
const PICKER_VIEWS = [...COMPARE_VIEWS, 'status_rank'];
// Change categories that combine others, listed first wherever changes are picked.
export const COMBINED_CHANGES = ['Proposed (new or revived)', 'Construction (started or resumed)', 'Shelved + Cancelled'];
// Single changes in menus, in pipeline order (proposal through to retirement); any change not listed
// here follows, alphabetically.
const CHANGE_MENU_ORDER = ['Newly proposed', 'Re-proposed', 'Proposal advanced', 'Proposal moved back', 'Permitted', 'Started construction', 'Resumed construction',
  'Suspended construction', 'Started operating', 'Resumed operating', 'Mothballed', 'Shelved', 'Cancelled', 'Retired'];
export const changeMenuOrder = (items) => [...items].sort((a, b) => {
  const i = CHANGE_MENU_ORDER.indexOf(a), j = CHANGE_MENU_ORDER.indexOf(b);
  return (i < 0 ? 99 : i) - (j < 0 ? 99 : j) || String(a).localeCompare(String(b));
});
const MAX_STATUSES = 9; // matches MAX_REGIONS in charts.js: a full 3 × 3 grid
const compareState = {}; // view -> { mode: 'regions' | 'statuses', statuses: [raw status values], ordered: dragged into a custom order }
// The charts' pipeline order (charts.js schemeRank), handed over by the app so this file needs no imports.
let statusRank = () => 0;
export function setStatusRank(fn) { statusRank = fn; }
const pipelineOrder = (values) => values.map((v, i) => [v, i]).sort((a, b) => statusRank(compareView === 'status_changes' ? 'changes' : 'statuses', compareStatusName(a[0])) - statusRank(compareView === 'status_changes' ? 'changes' : 'statuses', compareStatusName(b[0])) || a[1] - b[1]).map(([v]) => v);
let compareRerender = null;
// Country rankings: the table ranks one status (the Status select); Bars can stack several (the picker).
let rankBarsMode = false;
document.addEventListener('gem:rankshow', (event) => {
  rankBarsMode = event.detail === 'bars' || event.detail === 'concentration'; // both can total several statuses
  const state = compareState.status_rank, select = controlsEl('filter-status');
  if (state && select) {
    // Bars start from the table's status if it was changed there; the table takes the first bar status.
    if (rankBarsMode && select.value && !state.statuses.includes(select.value)) state.statuses = [select.value];
    if (rankBarsMode && compareView === 'status_rank') { syncStatusChecks(); updateStatusSummary(); } else if (!rankBarsMode) syncStatusFilter();
  }
  if (compareView !== 'status_rank') return;
  applyCompareVisibility();
  // Only a selection of several statuses changes the data; then the app re-queries and redraws.
  if (state && state.statuses.length > 1 && compareRerender) { event.preventDefault(); compareRerender(); }
});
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
  picker.innerHTML = `<span id="multi-status-label">Statuses</span><details><summary id="multi-status-summary">Choose statuses</summary><div id="multi-status-options" class="region-checkboxes"></div></details>`;
  const regions = controlsEl('multi-geography-wrap');
  (regions || compare).after(picker);

  // Single-region picker for Statuses mode: same grouped, searchable list as the regions picker,
  // but choosing a region replaces the current one. It drives the app's own #filter-geography.
  const single = document.createElement('div');
  single.id = 'single-region-wrap';
  single.className = 'multi-region-picker single-region-picker';
  single.hidden = true;
  single.innerHTML = '<span>Place</span><details><summary id="single-region-summary">Global</summary><div id="single-region-options" class="region-checkboxes"></div></details>';
  picker.before(single);
  wirePickerClose(single);
  const singleBox = controlsEl('single-region-options');
  singleBox.addEventListener('change', (event) => {
    const input = event.target;
    if (!(input instanceof HTMLInputElement) || input.type !== 'radio') return;
    const select = controlsEl('filter-geography');
    if (select) { select.value = input.value; select.dispatchEvent(new Event('change', { bubbles: true })); }
    controlsEl('single-region-summary').textContent = input.value;
    single.querySelector('details').open = false;
  });
  single.querySelector('details').addEventListener('toggle', (event) => {
    const search = singleBox.querySelector('.region-search');
    if (event.target.open) { syncSingleRegion(); search?.focus(); }
    else if (search && search.value) { search.value = ''; search.dispatchEvent(new Event('input')); }
  });

  compare.addEventListener('click', (event) => {
    const button = event.target.closest('button[data-compare]');
    if (!button || !compareView) return;
    const state = compareState[compareView];
    if (state.mode === button.dataset.compare) return;
    state.mode = button.dataset.compare;
    applyCompareVisibility();
    compareRerender?.();
  });

  wirePickerClose(picker);
  controlsEl('multi-status-options').addEventListener('change', (event) => {
    const input = event.target;
    if (!(input instanceof HTMLInputElement) || input.type !== 'checkbox' || !compareView) return;
    const state = compareState[compareView];
    const chosen = [...picker.querySelectorAll('.status-list input:checked')].map((x) => x.value);
    if (chosen.length > MAX_STATUSES) { input.checked = false; alert(`Choose up to ${MAX_STATUSES} statuses.`); return; }
    if (!chosen.length) { input.checked = true; return; }
    state.statuses = state.ordered ? keepOrder(state.statuses, chosen) : pipelineOrder(chosen);
    renderStatusChips();
    updateStatusSummary();
    syncStatusFilter();
    compareRerender?.();
  });
}

// The app's own status select follows the first chosen status, so single-status charts and their
// titles stay as before.
function syncStatusFilter() {
  const state = compareState[compareView], select = controlsEl('filter-status');
  if (!state || !select || !state.statuses.length) return;
  if ([...select.options].some((o) => o.value === state.statuses[0])) select.value = state.statuses[0];
}

// Close a dropdown picker on a click outside it or on Escape.
function wirePickerClose(wrap) {
  const details = wrap.querySelector('details');
  document.addEventListener('pointerdown', (event) => { if (details.open && !wrap.contains(event.target)) details.open = false; });
  wrap.addEventListener('keydown', (event) => { if (event.key === 'Escape' && details.open) { details.open = false; details.querySelector('summary')?.focus(); } });
}

const plainName = (text) => String(text).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const htmlText = (text) => String(text ?? '').replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));

// Any multi-choice picker (statuses, changes, activity changes): the chosen items as chips above
// the list, in the order the chart shows them. Drag a chip to reorder, × to remove.
export function keepOrder(previous, chosen) {
  const prev = (previous || []).filter((n) => chosen.includes(n));
  return [...prev, ...chosen.filter((n) => !prev.includes(n))];
}
// Chips reorder by dragging: the drop can land on a chip or anywhere in the chip area (between chips,
// past the last one, on the hint); the nearest gap in the nearest row takes it. The holder keeps the
// current names and the chip being dragged, so a redraw during a drag can't lose the drop.
function wireOrderChipDrop(holder) {
  if (holder._dropWired) return;
  holder._dropWired = true;
  const clear = () => holder.querySelectorAll('.drop-before,.drop-after').forEach((c) => c.classList.remove('drop-before', 'drop-after'));
  const spot = (x, y) => {
    const rects = [...holder.querySelectorAll('.region-chip')].filter((c) => c.dataset.chip !== holder._dragging).map((c) => [c, c.getBoundingClientRect()]);
    if (!rects.length) return null;
    // Group the chips into rows (wrapped chips share a top edge), pick the one row nearest the pointer
    // (a tie goes to the upper row), then the gap within that row.
    const rows = [];
    rects.forEach((e) => { const row = rows.find((g) => Math.abs(g.top - e[1].top) < 4); if (row) row.items.push(e); else rows.push({ top: e[1].top, bottom: e[1].bottom, items: [e] }); });
    rows.forEach((g) => { g.bottom = Math.max(...g.items.map(([, r]) => r.bottom)); });
    rows.sort((a, b) => a.top - b.top);
    const dist = (g) => (y < g.top ? g.top - y : y > g.bottom ? y - g.bottom : 0);
    const row = rows.reduce((best, g) => (dist(g) < dist(best) ? g : best)).items.sort((a, b) => a[1].left - b[1].left);
    const hit = row.find(([, r]) => x < r.left + r.width / 2);
    return hit ? { chip: hit[0], after: false } : { chip: row.at(-1)[0], after: true };
  };
  holder.addEventListener('dragover', (e) => {
    if (holder._dragging == null) return;
    e.preventDefault();
    const s = spot(e.clientX, e.clientY);
    clear(); if (s) s.chip.classList.add(s.after ? 'drop-after' : 'drop-before');
  });
  holder.addEventListener('dragleave', (e) => { if (!holder.contains(e.relatedTarget)) clear(); });
  holder.addEventListener('drop', (e) => {
    if (holder._dragging == null) return;
    e.preventDefault();
    const dragged = holder._dragging, s = spot(e.clientX, e.clientY);
    holder._dragging = null; clear();
    if (!s) return;
    const list = holder._names.filter((n) => n !== dragged);
    list.splice(list.indexOf(s.chip.dataset.chip) + (s.after ? 1 : 0), 0, dragged);
    if (list.join('\u0001') !== holder._names.join('\u0001')) holder._onOrder(list);
  });
}
export function orderChips(holder, names, { label = (n) => n, onOrder, onRemove } = {}) {
  if (!holder) return;
  const several = names.length > 1;
  holder._names = names;
  holder._onOrder = (list) => onOrder?.(list);
  wireOrderChipDrop(holder);
  holder.replaceChildren(...names.map((name) => {
    const chip = document.createElement('span'), text = label(name);
    chip.className = `region-chip${several ? ' draggable' : ''}`;
    chip.draggable = several;
    chip.dataset.chip = name;
    chip.title = several ? 'Drag to reorder' : text;
    chip.innerHTML = `${htmlText(text)}${onRemove ? ` <button type="button" class="region-chip-remove" title="Remove ${htmlText(text)}" aria-label="Remove ${htmlText(text)}">×</button>` : ''}`;
    chip.querySelector('button')?.addEventListener('click', (e) => { e.stopPropagation(); e.preventDefault(); onRemove(name); });
    chip.addEventListener('dragstart', (e) => { holder._dragging = name; chip.classList.add('dragging'); e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', name); });
    chip.addEventListener('dragend', () => { holder._dragging = null; chip.classList.remove('dragging'); holder.querySelectorAll('.drop-before,.drop-after').forEach((c) => c.classList.remove('drop-before', 'drop-after')); });
    return chip;
  }));
  if (several) { const hint = document.createElement('span'); hint.className = 'chip-hint'; hint.textContent = 'Drag to reorder'; holder.append(hint); }
  holder.hidden = !names.length;
}


// Same grouping as the regions picker: regions and groups (Global first, then A–Z), countries
// and areas, then provinces and states.
function buildSingleRegionOptions(metadata) {
  const box = controlsEl('single-region-options');
  const geographies = metadata.geographies || [], key = geographies.join('|');
  if (box.dataset.key === key) return;
  box.dataset.key = key;
  // Same sections as the Places picker: Global, Regions (subregions indented), Groups, then
  // countries and provinces folded until opened or searched.
  const have = new Set(geographies), countries = new Set(metadata.countries || []), byName = (a, b) => a.localeCompare(b), isSub = (g) => g.includes(' — ');
  const tree = metadata.region_tree || {}, countryRegions = metadata.country_regions || {};
  const globals = ['Global', 'Global minus China', 'Global minus China and India'].filter((g) => have.has(g));
  const regionRows = Object.keys(tree).filter((r) => have.has(r)).sort(byName)
    .flatMap((r) => [[r, false], ...(tree[r] || []).filter((s) => have.has(s)).sort(byName).map((s) => [s, true])]);
  const regional = new Set(regionRows.map(([g]) => g));
  const groups = countries.size
    ? [['Global', globals.map((g) => [g, false]), false],
       ['Regions', regionRows, false],
       ['Groups', geographies.filter((g) => !globals.includes(g) && !regional.has(g) && !countries.has(g) && !isSub(g)).sort(byName).map((g) => [g, false]), false],
       ['Countries and areas', geographies.filter((g) => countries.has(g)).sort(byName).map((g) => [g, false]), true],
       ['Provinces and states', geographies.filter(isSub).sort(byName).map((g) => [g, false]), true]]
    : [['', [...globals, ...geographies.filter((g) => !globals.includes(g)).sort(byName)].map((g) => [g, false]), false]];
  const row = ([g, sub]) => `<label${sub ? ' class="region-sub"' : ''} data-search="${htmlText(plainName([g, ...(countryRegions[g] || [])].join(' ')))}"><input type="radio" name="single-region" value="${htmlText(g)}"> ${htmlText(g)}</label>`;
  const title = (name, list, folded) => !name ? '' : folded
    ? `<button type="button" class="region-group-title" aria-expanded="false">${name} (${list.length})</button>`
    : `<div class="region-group-title">${name}</div>`;
  box.innerHTML = '<div class="region-picker-head"><input type="search" class="region-search" placeholder="Search, e.g. Africa or Shanxi" aria-label="Search places" autocomplete="off"></div>'
    + `<div class="region-list">${groups.filter(([, list]) => list.length).map(([name, list, folded]) => `<div class="region-group"${folded ? ' data-collapsed="true"' : ''}>${title(name, list, folded)}${list.map(row).join('')}</div>`).join('')}</div>`
    + '<p class="region-empty" hidden>No places match.</p>';
  box.querySelectorAll('button.region-group-title').forEach((heading) => heading.addEventListener('click', () => {
    const section = heading.parentElement, open = section.dataset.collapsed === 'true';
    section.dataset.collapsed = open ? 'false' : 'true';
    heading.setAttribute('aria-expanded', String(open));
  }));
  const search = box.querySelector('.region-search'), empty = box.querySelector('.region-empty');
  search.addEventListener('change', (event) => event.stopPropagation());
  search.addEventListener('input', () => {
    const q = plainName(search.value.trim());
    let any = false;
    box.querySelectorAll('.region-group').forEach((section) => {
      let shown = 0;
      section.querySelectorAll('label').forEach((label) => { const match = !q || label.dataset.search.includes(q); label.hidden = !match; if (match) shown++; });
      section.hidden = !shown;
      section.classList.toggle('searching', !!q);
      if (shown) any = true;
    });
    empty.hidden = any;
  });
  search.addEventListener('keydown', (event) => {
    if (event.key !== 'Enter') return;
    event.preventDefault();
    box.querySelector('.region-list label:not([hidden]) input')?.click();
  });
}

function syncSingleRegion() {
  const value = controlsEl('filter-geography')?.value || 'Global';
  const summary = controlsEl('single-region-summary');
  if (summary) summary.textContent = value;
  document.querySelectorAll('#single-region-options input[type="radio"]').forEach((input) => { input.checked = input.value === value; });
}

function statusChoices(view, metadata) {
  return view === 'status_changes' ? metadata.change_categories || [] : metadata.statuses || [];
}

// The plain statuses (operating, construction, …), without the combined ones (Active pipeline, …).
const singleStatuses = (items) => items.filter((s) => !/[A-Z]/.test(String(s).charAt(0)));

function buildStatusOptions(view, metadata) {
  const box = controlsEl('multi-status-options');
  const items = statusChoices(view, metadata), key = `${view}|${items.join('|')}`;
  controlsEl('multi-status-label').textContent = view === 'status_changes' ? 'Changes' : 'Statuses';
  if (box.dataset.key !== key) {
    box.dataset.key = key;
    const groups = view === 'status_changes'
      ? [['Combined changes', COMBINED_CHANGES.filter((c) => items.includes(c))], ['Status changes', changeMenuOrder(items.filter((c) => !COMBINED_CHANGES.includes(c)))]]
      : [['Combined statuses', items.filter((s) => /[A-Z]/.test(s.charAt(0)))], ['Statuses', items.filter((s) => !/[A-Z]/.test(s.charAt(0)))]];
    const singles = view === 'status_changes' ? [] : singleStatuses(items);
    const all = singles.length > 1 && singles.length <= MAX_STATUSES ? '<button type="button" class="region-reset status-all" title="Choose every status (not the combined ones)">All statuses</button>' : '';
    const head = `<div class="region-picker-head">${all}<button type="button" class="region-reset status-reset" title="Clear the selection">Reset</button><div class="region-chips" hidden></div></div>`;
    box.innerHTML = head + `<div class="status-list">${groups.filter(([, list]) => list.length).map(([title, list]) =>
      `<div class="region-group"><div class="region-group-title">${title}</div>${list.map((s) => `<label><input type="checkbox" value="${String(s).replace(/"/g, '&quot;')}"> ${compareStatusName(s)}</label>`).join('')}</div>`).join('')}</div>`;
    box.querySelector('.status-all')?.addEventListener('click', () => {
      compareState[compareView].statuses = pipelineOrder(singles);
      compareState[compareView].ordered = false;
      syncStatusChecks();
      updateStatusSummary();
      syncStatusFilter();
      compareRerender?.();
    });
    box.querySelector('.status-reset').addEventListener('click', () => {
      const state = compareState[compareView];
      const fallback = controlsEl('filter-status')?.value || items[0];
      state.statuses = [fallback];
      state.ordered = false;
      syncStatusChecks();
      updateStatusSummary();
      syncStatusFilter();
      compareRerender?.();
    });
  }
  syncStatusChecks();
  updateStatusSummary();
}

function syncStatusChecks() {
  const state = compareState[compareView];
  document.querySelectorAll('#multi-status-options .status-list input').forEach((input) => { input.checked = state.statuses.includes(input.value); });
  renderStatusChips();
}

// The chosen statuses (or changes) in chart order: drag to reorder legends, stacks and panels.
function renderStatusChips() {
  const state = compareState[compareView], holder = document.querySelector('#multi-status-options .region-chips');
  if (!state || !holder) return;
  orderChips(holder, state.statuses, {
    label: compareStatusName,
    onOrder: (list) => { state.statuses = list; state.ordered = true; renderStatusChips(); updateStatusSummary(); syncStatusFilter(); compareRerender?.(); },
    onRemove: state.statuses.length > 1 ? (name) => { state.statuses = state.statuses.filter((s) => s !== name); syncStatusChecks(); updateStatusSummary(); syncStatusFilter(); compareRerender?.(); } : null,
  });
}

function updateStatusSummary() {
  const state = compareState[compareView], n = state.statuses.length;
  controlsEl('multi-status-summary').textContent = n === 1 ? compareStatusName(state.statuses[0]) : `${n} of ${MAX_STATUSES} ${compareView === 'status_changes' ? 'changes' : 'statuses'}`; // the limit shows where it applies
}

function applyCompareVisibility() {
  const applicable = COMPARE_VIEWS.includes(compareView);
  const compare = controlsEl('compare-wrap'), picker = controlsEl('multi-status-wrap'), single = controlsEl('single-region-wrap');
  if (!compare || !picker) return;
  if (compareView === 'status_rank') {
    // Country rankings: in Bars the status picker replaces the status select; the table keeps the
    // select (one status). No Regions/Statuses switch.
    compare.hidden = true; picker.hidden = !rankBarsMode; if (single) single.hidden = true;
    const select = controlsEl('status-filter-wrap'); if (select) select.hidden = rankBarsMode;
    return;
  }
  compare.hidden = !applicable;
  if (!applicable) { picker.hidden = true; if (single) single.hidden = true; return; }
  const state = compareState[compareView], statuses = state.mode === 'statuses';
  compare.querySelectorAll('button[data-compare]').forEach((b) => b.classList.toggle('active', b.dataset.compare === state.mode));
  compare.querySelector('button[data-compare="statuses"]').textContent = compareView === 'status_changes' ? 'Changes' : 'Statuses';
  picker.hidden = false; // several statuses can be chosen in either mode
  const set = (id, hidden) => { const el = controlsEl(id); if (el) el.hidden = hidden; };
  set('multi-geography-wrap', statuses);
  set('status-filter-wrap', true);
  // Statuses mode uses the searchable single-region picker in place of the plain region select.
  set('geography-filter-wrap', true);
  if (single) single.hidden = !statuses;
  if (statuses) syncSingleRegion();
}

// Called by the app at the end of setView, after it has set the usual filter visibility.
export function syncCompareControls(view, metadata, rerender) {
  ensureCompareControls();
  compareRerender = rerender;
  compareView = view;
  if (PICKER_VIEWS.includes(view) && metadata) {
    const valid = statusChoices(view, metadata);
    if (!compareState[view]) {
      // Status trends opens on every status stacked in one region, so the options are visible at once.
      // Status changes opens on the changes most often reported: new and revived proposals, and
      // construction starts, stacked.
      const find = (name) => valid.find((v) => String(v).toLowerCase() === name.toLowerCase());
      const proposals = find('Proposed (new or revived)') ? [find('Proposed (new or revived)')] : ['Newly proposed', 'Re-proposed'].map(find).filter(Boolean);
      const usual = [...proposals, find('Started construction')].filter(Boolean);
      // Status trends opens on the active fleet and the pipeline (fewer cards than every status).
      const trends = [find('Operating + Mothballed') || find('operating'), ...['construction', 'permitted', 'pre-permit', 'announced'].map(find)].filter(Boolean);
      compareState[view] = view === 'half_totals' && trends.length > 1
        ? { mode: 'statuses', statuses: trends }
        : view === 'status_changes' && usual.length > 1
          ? { mode: 'statuses', statuses: usual }
          : { mode: 'regions', statuses: [controlsEl('filter-status')?.value].filter(Boolean) };
    }
    compareState[view].statuses = compareState[view].statuses.filter((s) => valid.includes(s));
    if (!compareState[view].statuses.length && valid.length) compareState[view].statuses = [valid[0]];
    // Before someone drags, chips and charts both use the same pipeline order. This also upgrades
    // older shared links, which have no `ordered` flag.
    if (!compareState[view].ordered) compareState[view].statuses = pipelineOrder(compareState[view].statuses);
    buildStatusOptions(view, metadata);
    buildSingleRegionOptions(metadata);
    syncStatusFilter();
  }
  if (!COMPARE_VIEWS.includes(view)) syncPlantSplit(false, false);
  applyCompareVisibility();
}

// Wraps the app's query: in Statuses mode, one query per status for the selected region, merged
// into the same shape the multi-region view returns (one series per status).
// "Grid vs captive" on the Plant type filter, for one status: the existing query run once for grid
// and once for captive plants. One region gives two series; several regions give the region grid
// with Captive and Grid stacked in each panel. Several statuses fall back to All.
const PLANT_SPLIT = 'grid-vs-captive';
function plantSplitOption() {
  const select = controlsEl('filter-plant-type');
  if (!select) return null;
  let option = select.querySelector(`option[value="${PLANT_SPLIT}"]`);
  if (!option) { option = document.createElement('option'); option.value = PLANT_SPLIT; option.textContent = 'Grid vs captive'; select.append(option); }
  return option;
}
function syncPlantSplit(allowed, available) {
  const option = plantSplitOption(), select = controlsEl('filter-plant-type');
  if (!option) return false;
  option.hidden = !available;
  option.disabled = !allowed;
  option.textContent = allowed || !available ? 'Grid vs captive' : 'Grid vs captive (one status)';
  if (select.value === PLANT_SPLIT && !allowed) select.value = 'All';
  return select.value === PLANT_SPLIT;
}

export async function compareQuery(params, query) {
  const out = await compareQueryInner(params, query);
  // A dragged picker order wins over the charts' pipeline order.
  if (out && typeof out === 'object') out.seriesOrdered = !!compareState[params.view]?.ordered;
  return out;
}
async function compareQueryInner(params, query) {
  const state = compareState[params.view];
  if (params.view === 'status_rank' && state) {
    if (!rankBarsMode) return query(params);
    const chosen = state.statuses.length ? state.statuses : [params.status];
    return chosen.length > 1 ? rankStatusesQuery(params, query, chosen) : query({ ...params, status: chosen[0] });
  }
  if (!COMPARE_VIEWS.includes(params.view) || !state) {
    if (params.plant_type === PLANT_SPLIT) { syncPlantSplit(false, false); params = { ...params, plant_type: 'All' }; }
    return query(params);
  }
  const statuses = state.statuses.length ? state.statuses : [params.status];
  const splitGeos = state.mode === 'statuses' ? [params.geography] : (params.geographies || [params.geography]);
  const split = syncPlantSplit(statuses.length === 1, true);
  if (split) return splitGeos.length > 1 ? plantGridQuery(params, query, statuses[0], splitGeos) : plantSplitQuery(params, query, statuses[0], splitGeos[0]);
  if (params.plant_type === PLANT_SPLIT) params = { ...params, plant_type: 'All' };
  if (state.mode === 'statuses') return statusesQuery(params, query, statuses, params.geography);
  // Regions mode: one status is the original multi-region query; one region is the statuses chart
  // for that region; several of each make the region grid.
  const geos = params.geographies || [params.geography];
  if (statuses.length < 2) return query({ ...params, status: statuses[0] || params.status });
  if (geos.length < 2) return statusesQuery(params, query, statuses, geos[0]);
  return gridQuery(params, query, statuses, geos);
}

// The calculation worker stores each request in one shared Python global. Run these in order so
// a later status cannot overwrite an earlier request before Python has consumed it.
async function runEach(params, query, statuses, geographies) {
  const results = [];
  for (const status of statuses) results.push(await query({ ...params, status, geographies }));
  const failed = results.find((r) => r && r.error);
  if (failed) return { failed };
  if (results.some((r) => !r)) return { superseded: true };
  return { results };
}

// Several statuses × several regions: one panel per region, each with one series per status.
async function gridQuery(params, query, statuses, geos) {
  const run = await runEach(params, query, statuses, geos);
  if (run.failed) return run.failed;
  if (run.superseded) return null;
  const { results } = run, names = statuses.map(compareStatusName), first = results[0];
  const periods = first.chart || [];
  geos = first.restOfWorld === 'added' ? [...geos, 'Rest of world'] : geos; // the worker's Global minus the regions shown
  const panels = geos.map((g) => ({
    title: g,
    rows: periods.map((row, i) => ({ label: row.label, unit: row.unit, values: Object.fromEntries(names.map((n, j) => [n, Number(results[j].chart?.[i]?.values?.[g]) || 0])) })),
  }));
  const rows = panels.flatMap((p) => p.rows.map((r) => ({ region: p.title, period: r.label, ...r.values })));
  return {
    ...first, chartType: 'multi-line', series: names, chart: panels[0].rows, panels, cards: [],
    columns: [{ key: 'region', label: 'Region' }, { key: 'period', label: 'Period' }, ...names.map((n) => ({ key: n, label: n, numeric: true }))],
    rows,
    compare: { mode: 'grid', geographies: geos, statuses, names },
  };
}

// One region, one status: grid and captive plants as two series (captive at the base of a stack).
async function plantSplitQuery(params, query, status, geo) {
  const types = ['Captive', 'Grid'], results = [];
  for (const plant_type of types) results.push(await query({ ...params, plant_type, status, geographies: [geo] }));
  const failed = results.find((r) => r && r.error);
  if (failed) return failed;
  if (results.some((r) => !r)) return null;
  const first = results[0];
  const chart = (first.chart || []).map((row, i) => ({ label: row.label, unit: row.unit, values: Object.fromEntries(types.map((t, j) => [t, Number(results[j].chart?.[i]?.values?.[geo]) || 0])) }));
  return {
    ...first, chartType: 'multi-line', series: types, chart, cards: [],
    columns: [{ key: 'period', label: 'Period' }, ...types.map((t) => ({ key: t, label: t, numeric: true }))],
    rows: chart.map((r) => ({ period: r.label, ...r.values })),
    compare: { mode: 'plantTypes', geography: geo, status, names: types },
  };
}

// Several regions, one status: the region grid with Captive and Grid as the stacked series.
async function plantGridQuery(params, query, status, geos) {
  const types = ['Captive', 'Grid'], results = [];
  for (const plant_type of types) results.push(await query({ ...params, plant_type, status, geographies: geos }));
  const failed = results.find((r) => r && r.error);
  if (failed) return failed;
  if (results.some((r) => !r)) return null;
  const first = results[0], periods = first.chart || [];
  geos = first.restOfWorld === 'added' ? [...geos, 'Rest of world'] : geos; // the worker's Global minus the regions shown
  const panels = geos.map((g) => ({
    title: g,
    rows: periods.map((row, i) => ({ label: row.label, unit: row.unit, values: Object.fromEntries(types.map((t, j) => [t, Number(results[j].chart?.[i]?.values?.[g]) || 0])) })),
  }));
  return {
    ...first, chartType: 'multi-line', series: types, chart: panels[0].rows, panels, cards: [],
    columns: [{ key: 'region', label: 'Region' }, { key: 'period', label: 'Period' }, ...types.map((t) => ({ key: t, label: t, numeric: true }))],
    rows: panels.flatMap((p) => p.rows.map((r) => ({ region: p.title, period: r.label, ...r.values }))),
    compare: { mode: 'grid', geographies: geos, statuses: types, names: types, plantTypes: true, status },
  };
}

// Country rankings with several statuses: the ranking query once per status. The app merges them by
// country, splits nested statuses so nothing is counted twice, and builds both the chart and the
// table rows from those split values.
async function rankStatusesQuery(params, query, statuses) {
  const run = await runEach(params, query, statuses, params.geographies);
  if (run.failed) return run.failed;
  if (run.superseded) return null;
  const { results } = run;
  return { ...results[0], cards: [], columns: [], rows: [], rankMulti: { statuses, names: statuses.map(compareStatusName), results: results.map((r) => r.rows || []), totals: results.map((r) => r.rankTotals || null) } };
}

// One region × several statuses, merged into the multi-region shape (one series per status).
async function statusesQuery(params, query, statuses, geo) {
  const run = await runEach(params, query, statuses, [geo]);
  if (run.failed) return run.failed;
  if (run.superseded) return null;
  const { results } = run, names = statuses.map(compareStatusName), first = results[0];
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

// Figure links carry a view's Compare mode and chosen statuses.
export function getCompareState(view) { return compareState[view] ? JSON.parse(JSON.stringify(compareState[view])) : null; }
export function setCompareState(view, state) { if (state) compareState[view] = JSON.parse(JSON.stringify(state)); }
