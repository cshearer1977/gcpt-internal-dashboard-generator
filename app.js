const $ = (selector) => document.querySelector(selector);
const form = $('#generator-form');
const setup = $('#setup');
const progress = $('#progress-panel');
const errorPanel = $('#error-panel');
const dashboard = $('#dashboard');
let worker;
let metadata;
let activeView = 'overview';
let viewFilterState = {};
let lastViewData = null;
let requestId = 0;
let activityLegendSelection = null;
let viewGeographyState = {};
const pending = new Map();

const views = [
  ['overview','Overview'],['half_totals','Status trends'],['status_changes','Status changes'],
  ['additions_retirements','Additions & retirements'],['planned_retirements','Planned retirements'],
  ['country_compare','Changes by country'],['status_rank','Country rankings'],
  ['activity','Activity by year'],['age','Age profile'],['status_all','Countries by status'],['changes_all','Countries by changes']
];
const descriptions = {
  overview:'QA results and a snapshot of the newly generated dashboard.',
  half_totals:'Capacity, units, or power stations over time for the selected status.',
  status_changes:'Status changes over time, shown half-yearly or as H2-to-H2 annual changes.',
  additions_retirements:'Additions, retirements, and net change based on the latest GCPT year fields.',
  planned_retirements:'Planned retirements by year based on the latest GCPT planned retirement field.',
  country_compare:'Compare a selected status across two reporting periods for every country.',
  status_rank:'Compare country rankings, global shares, and cumulative shares across two reporting periods.',
  activity:'Countries with the most recorded annual status-change activity.',
  age:'Plant age by five-year range and combustion technology, with summary age statistics.',
  status_all:'Number of countries with the selected status over time, with country-level totals below.',
  changes_all:'Number of countries recording the selected status change over time, with each country’s last period of activity.'
};

function setFileName(input, target){ $(target).textContent = input.files[0]?.name || 'Choose file'; }
$('#history-file').addEventListener('change', e => setFileName(e.target,'#history-name'));
$('#gcpt-file').addEventListener('change', e => setFileName(e.target,'#gcpt-name'));

function showProgress(title, message){ setup.hidden=true;dashboard.hidden=true;errorPanel.hidden=true;progress.hidden=false;$('#progress-title').textContent=title;$('#progress-message').textContent=message;window.scrollTo({top:0,behavior:'smooth'}); }
function showError(message){ progress.hidden=true;dashboard.hidden=true;errorPanel.hidden=false;$('#error-message').textContent=message; }
function optionList(select, items, preferred){ select.replaceChildren(...items.map(item=>new Option(item,item))); if(preferred&&items.includes(preferred))select.value=preferred; }
function statusLabel(value){return String(value).split(' ').map(word=>word==='+'?word:word.charAt(0).toUpperCase()+word.slice(1)).join(' ');}
function statusOptionList(select,items,preferred){select.replaceChildren(...items.map(item=>new Option(statusLabel(item),item)));if(preferred&&items.includes(preferred))select.value=preferred;}
function formatNumber(value){ const n=Number(value)||0; return new Intl.NumberFormat('en-US',{maximumFractionDigits:1}).format(n); }
function metricLabel(){ return $('#filter-metric').selectedOptions[0]?.textContent || ''; }

function ensureWorker(){
  if(worker) worker.terminate();
  worker = new Worker('worker.mjs?v=20261201.18',{type:'module'});
  worker.onmessage = event => {
    const msg=event.data;
    if(msg.type==='progress'){showProgress(msg.title,msg.message);return;}
    if(msg.type==='built'){metadata=msg.metadata; initializeDashboard();return;}
    if(msg.type==='error'){showError(msg.message);return;}
    if(msg.type==='queryError'&&pending.has(msg.id)){pending.get(msg.id)({error:msg.message,cards:[],chart:[],columns:[],rows:[]});pending.delete(msg.id);return;}
    if(msg.type==='result'&&pending.has(msg.id)){pending.get(msg.id)(msg.data);pending.delete(msg.id);}
  };
  worker.onerror = event => showError(event.message || 'The browser calculation worker stopped unexpectedly.');
}

function query(params){ return new Promise(resolve=>{ const id=++requestId;pending.set(id,resolve);worker.postMessage({type:'query',id,params}); }); }

form.addEventListener('submit',async event=>{
  event.preventDefault();
  const history=$('#history-file').files[0],gcpt=$('#gcpt-file').files[0],period=$('#latest-period').value.trim().toUpperCase();
  if(!history||!gcpt||!/^H[12] \d{4}$/.test(period))return;
  showProgress('Reading source files…','Both files remain on this device.');ensureWorker();
  const [historyData,gcptData]=await Promise.all([history.arrayBuffer(),gcpt.arrayBuffer()]);
  worker.postMessage({type:'build',history:{name:history.name,data:historyData},gcpt:{name:gcpt.name,data:gcptData},period},[historyData,gcptData]);
});

function initializeDashboard(){
  progress.hidden=true;setup.hidden=true;dashboard.hidden=false;
  viewFilterState={};
  $('#dashboard-title').textContent=`GCPT internal dashboard · ${metadata.latest_period}`;
  optionList($('#filter-geography'),metadata.geographies,'Global');
  $('#multi-geography-options').replaceChildren(...metadata.geographies.map(geography=>{const label=document.createElement('label'),input=document.createElement('input');input.type='checkbox';input.value=geography;input.checked=geography==='Global';label.append(input,document.createTextNode(geography));return label;}));
  optionList($('#filter-period'),metadata.periods,metadata.periods.at(-2) || metadata.latest_period);
  optionList($('#filter-period2'),metadata.periods,metadata.latest_period);
  optionList($('#filter-activity-year'),metadata.activity_periods||metadata.annual_periods,(metadata.activity_periods||metadata.annual_periods).at(-1));
  optionList($('#filter-start-period'),metadata.periods,metadata.periods[0]);
  optionList($('#filter-end-period'),metadata.periods,metadata.latest_period);
  optionList($('#filter-start-year'),metadata.addition_years,metadata.addition_years[0]);
  optionList($('#filter-end-year'),metadata.addition_years,metadata.addition_years.at(-1));
  statusOptionList($('#filter-status'),metadata.statuses,'Operating + Mothballed');
  const nav=$('#dashboard-nav');nav.replaceChildren(...views.map(([id,label])=>{const b=document.createElement('button');b.className='nav-button';b.textContent=label;b.dataset.view=id;b.onclick=()=>setView(id);return b;}));
  setView('overview');
}

const filterIds=['filter-geography','filter-metric','filter-plant-type','filter-period','filter-period2','filter-activity-year','filter-activity-scope','filter-status','filter-frequency','filter-capacity-unit','filter-start-period','filter-end-period','filter-start-year','filter-end-year'];
function selectedGeographies(){return [...document.querySelectorAll('#multi-geography-options input:checked')].map(input=>input.value);}
function updateGeographySummary(){const selected=selectedGeographies();$('#multi-geography-summary').textContent=selected.length===1?selected[0]:`${selected.length} regions selected`;}
function captureViewFilters(view){if(!metadata||!view)return;viewFilterState[view]=Object.fromEntries(filterIds.map(id=>[id,$(`#${id}`).value]));if(['half_totals','status_changes'].includes(view))viewGeographyState[view]=selectedGeographies();}
function defaultViewFilters(view){return {'filter-geography':'Global','filter-metric':'capacity_mw','filter-plant-type':'All','filter-period':metadata.periods.at(-2)||metadata.latest_period,'filter-period2':metadata.latest_period,'filter-activity-year':(metadata.activity_periods||metadata.annual_periods).at(-1),'filter-activity-scope':'all_regions','filter-status':['status_changes','changes_all'].includes(view)?'Retired':view==='status_all'?'All development':'Operating + Mothballed','filter-frequency':view==='changes_all'?'annual':'half_year','filter-capacity-unit':'gw','filter-start-period':['status_changes','changes_all'].includes(view)&&metadata.periods.includes('H1 2015')?'H1 2015':metadata.periods[0],'filter-end-period':metadata.latest_period,'filter-start-year':metadata.addition_years[0],'filter-end-year':metadata.addition_years.at(-1)};}
function restoreViewFilters(view){const state=viewFilterState[view]||defaultViewFilters(view);filterIds.forEach(id=>{const select=$(`#${id}`),value=state[id];if(select&&[...select.options].some(option=>option.value===value))select.value=value;});}
function restoreGeographies(view){const selected=new Set(viewGeographyState[view]||['Global']);document.querySelectorAll('#multi-geography-options input').forEach(input=>input.checked=selected.has(input.value));updateGeographySummary();}

function setView(view){
  captureViewFilters(activeView);
  activeView=view;document.querySelectorAll('.nav-button').forEach(b=>b.classList.toggle('active',b.dataset.view===view));
  const isTimeSeries=['half_totals','status_changes','status_all','changes_all'].includes(view);
  $('#status-filter-wrap').hidden=!['half_totals','status_changes','country_compare','status_rank','status_all','changes_all','age'].includes(view);
  $('#status-filter-label').textContent=['status_changes','changes_all'].includes(view)?'Change':'Status';
  const selector=$('#filter-status'),mode=['status_changes','changes_all'].includes(view)?'changes':'statuses',items=mode==='changes'?metadata.change_categories:metadata.statuses;
  if(selector.dataset.mode!==mode){(mode==='statuses'?statusOptionList:optionList)(selector,items,mode==='changes'?'Retired':'Operating + Mothballed');selector.dataset.mode=mode;}
  $('#frequency-filter-wrap').hidden=!isTimeSeries;
  $('#start-filter-wrap').hidden=!isTimeSeries;
  $('#end-filter-wrap').hidden=!isTimeSeries;
  const isYearView=['additions_retirements','planned_retirements'].includes(view);
  $('#start-year-filter-wrap').hidden=!isYearView;
  $('#end-year-filter-wrap').hidden=!isYearView;
  if(isYearView){
    const yearMode=view==='planned_retirements'?'planned':'actual',years=yearMode==='planned'?metadata.planned_years:metadata.addition_years;
    if($('#filter-start-year').dataset.mode!==yearMode){optionList($('#filter-start-year'),years,years[0]);optionList($('#filter-end-year'),years,years.at(-1));$('#filter-start-year').dataset.mode=yearMode;}
  }
  $('#period2-filter-wrap').hidden=!['country_compare','status_rank'].includes(view);
  const isMultiRegion=['half_totals','status_changes'].includes(view);
  $('#multi-geography-wrap').hidden=!isMultiRegion;
  $('#geography-filter-wrap').hidden=isMultiRegion||['country_compare','status_rank','activity','status_all','changes_all'].includes(view);
  $('#period-filter-label').textContent=['country_compare','status_rank'].includes(view)?'Period 1':'Period';
  $('#period-filter-wrap').hidden=['overview','half_totals','status_changes','status_all','changes_all','additions_retirements','planned_retirements','age'].includes(view);
  $('#period-filter-wrap').hidden=$('#period-filter-wrap').hidden||view==='activity';
  $('#activity-year-filter-wrap').hidden=view!=='activity';
  $('#activity-scope-filter-wrap').hidden=view!=='activity';
  restoreViewFilters(view);
  if(isMultiRegion)restoreGeographies(view);
  document.querySelector('.visual-grid').classList.toggle('time-series-layout',isTimeSeries||['additions_retirements','planned_retirements','age'].includes(view));
  document.querySelector('.visual-grid').classList.toggle('country-compare-layout',view==='country_compare');
  document.querySelector('.visual-grid').classList.toggle('status-rank-layout',view==='status_rank');
  document.querySelector('.visual-grid').classList.toggle('activity-layout',view==='activity');
  document.querySelector('.visual-grid').classList.toggle('status-all-layout',['status_all','changes_all'].includes(view));
  updateTimeSeriesControls();
  const [title]=views.filter(v=>v[0]===view).map(v=>v[1]);$('#view-intro').innerHTML=`<h2>${title}</h2><p>${descriptions[view]}</p>`;renderView();}

function updateTimeSeriesControls(){
  $('#unit-filter-wrap').hidden=!['half_totals','status_changes','additions_retirements','planned_retirements','country_compare','status_rank','activity','age','status_all','changes_all'].includes(activeView)||$('#filter-metric').value!=='capacity_mw';
}
['#filter-geography','#filter-metric','#filter-plant-type','#filter-period','#filter-period2','#filter-activity-year','#filter-activity-scope','#filter-status','#filter-frequency','#filter-capacity-unit','#filter-start-period','#filter-end-period','#filter-start-year','#filter-end-year'].forEach(id=>$(id).addEventListener('change',()=>{updateTimeSeriesControls();renderView();}));
$('#multi-geography-options').addEventListener('change',event=>{const selected=selectedGeographies();if(selected.length>10){event.target.checked=false;alert('Choose up to 10 regions.');return;}if(!selected.length){event.target.checked=true;return;}updateGeographySummary();renderView();});

async function renderView(){
  if(!metadata)return;const token=++requestId;const params={view:activeView,geography:$('#filter-geography').value,geographies:['half_totals','status_changes'].includes(activeView)?selectedGeographies():[$('#filter-geography').value],metric:$('#filter-metric').value,plant_type:$('#filter-plant-type').value,period:$('#filter-period').value,period2:$('#filter-period2').value,activity_year:$('#filter-activity-year').value,activity_scope:$('#filter-activity-scope').value,status:$('#filter-status').value,frequency:$('#filter-frequency').value,capacity_unit:$('#filter-capacity-unit').value,start_period:$('#filter-start-period').value,end_period:$('#filter-end-period').value,start_year:$('#filter-start-year').value,end_year:$('#filter-end-year').value};
  $('#chart-panel').innerHTML='<div class="empty-state">Calculating view…</div>';$('#table-panel').innerHTML='';
  const data=await query(params);if(token>requestId)return;draw(data);
}

function draw(data){
  lastViewData=data;
  if(data.error){$('#summary-cards').replaceChildren();$('#chart-panel').innerHTML=`<div class="empty-state">${data.error}</div>`;$('#table-panel').innerHTML='';return;}
  const cards=$('#summary-cards');cards.replaceChildren();
  (data.cards||[]).forEach(card=>{const d=document.createElement('div');d.className='summary-card';d.innerHTML=`<small>${card.label}</small><strong>${card.value}</strong>`;cards.append(d);});
  drawBars(data.chart||[],data.chartType,data.markers||[],data.series||[]);drawTable(data.columns||[],data.rows||[]);
}
function drawBars(rows,type,markers=[],series=[]){
  const panel=$('#chart-panel');
  panel.hidden=type==='none';
  if(type==='none')return;
  if(!rows.length){panel.innerHTML='<div class="empty-state">No chart data for this selection.</div>';return;}
  if(type==='mixed'){
    const width=1100,height=390,pad={l:76,r:24,t:28,b:52};
    const values=rows.flatMap(r=>[Number(r.added)||0,Number(r.retired)||0,Number(r.net)||0]),min=Math.min(0,...values),max=Math.max(0,...values),spread=max-min||1;
    const x=i=>pad.l+(i+.5)*(width-pad.l-pad.r)/rows.length,y=v=>pad.t+(max-v)*(height-pad.t-pad.b)/spread,zero=y(0);
    const slot=(width-pad.l-pad.r)/rows.length,barWidth=Math.max(4,Math.min(22,slot*.6)),step=Math.max(1,Math.ceil(rows.length/12));
    const bars=rows.map((r,i)=>{const added=Number(r.added)||0,retired=Number(r.retired)||0,barX=x(i)-barWidth/2;return `<rect class="bar-added" x="${barX}" y="${Math.min(y(added),zero)}" width="${barWidth}" height="${Math.abs(zero-y(added))}"/><rect class="bar-retired" x="${barX}" y="${Math.min(y(retired),zero)}" width="${barWidth}" height="${Math.abs(zero-y(retired))}"/>`;}).join('');
    const points=rows.map((r,i)=>`${x(i)},${y(Number(r.net)||0)}`).join(' '),dots=rows.map((r,i)=>`<circle class="net-point" cx="${x(i)}" cy="${y(Number(r.net)||0)}" r="3"/>`).join('');
    const labels=rows.map((r,i)=>i%step===0||i===rows.length-1?`<text x="${x(i)}" y="${height-18}" text-anchor="middle">${r.label}</text>`:'').join('');
    const hits=rows.map((r,i)=>`<rect class="hit-point" data-tooltip="${r.label}: Added ${formatNumber(r.added)} ${r.unit}; Retired ${formatNumber(r.retired)} ${r.unit}; Net ${formatNumber(r.net)} ${r.unit}" x="${x(i)-slot/2}" y="${pad.t}" width="${slot}" height="${height-pad.t-pad.b}"/>`).join('');
    panel.innerHTML=`<h3>Additions, retirements, and net change</h3><div class="chart-legend"><span><i class="legend-swatch added-swatch"></i>Added</span><span><i class="legend-swatch retired-swatch"></i>Retired</span><span><i class="legend-line"></i>Net change</span></div><div class="chart-tooltip" hidden></div><svg class="line-chart" viewBox="0 0 ${width} ${height}" role="img" aria-label="Additions, retirements, and net change by year"><line class="grid" x1="${pad.l}" y1="${pad.t}" x2="${pad.l}" y2="${height-pad.b}"/><line class="zero-line" x1="${pad.l}" y1="${zero}" x2="${width-pad.r}" y2="${zero}"/><text class="value-label" x="${pad.l-10}" y="${pad.t+4}" text-anchor="end">${formatNumber(max)}</text><text class="value-label" x="${pad.l-10}" y="${height-pad.b+4}" text-anchor="end">${formatNumber(min)}</text>${bars}<polyline class="net-series" points="${points}"/>${dots}${hits}${labels}</svg>`;
    const tooltip=panel.querySelector('.chart-tooltip');
    panel.querySelectorAll('.hit-point').forEach(hit=>{hit.addEventListener('pointerenter',()=>{tooltip.hidden=false;tooltip.textContent=hit.dataset.tooltip;});hit.addEventListener('pointermove',event=>{const box=panel.getBoundingClientRect();tooltip.style.left=`${event.clientX-box.left}px`;tooltip.style.top=`${event.clientY-box.top}px`;});hit.addEventListener('pointerleave',()=>{tooltip.hidden=true;});});
    return;
  }
  if(type==='bar'){
    const width=1100,height=360,pad={l:72,r:24,t:30,b:52};
    const values=rows.map(r=>Number(r.value)||0),min=Math.min(0,...values),max=Math.max(0,...values),spread=max-min||1;
    const slot=(width-pad.l-pad.r)/rows.length,x=i=>pad.l+(i+.5)*slot,y=v=>pad.t+(max-v)*(height-pad.t-pad.b)/spread,zero=y(0);
    const barWidth=Math.max(4,Math.min(26,slot*.66)),step=Math.max(1,Math.ceil(rows.length/12));
    const bars=rows.map((r,i)=>`<rect class="bar-retired" x="${x(i)-barWidth/2}" y="${Math.min(y(values[i]),zero)}" width="${barWidth}" height="${Math.max(1,Math.abs(zero-y(values[i])))}"/>`).join('');
    const labels=rows.map((r,i)=>i%step===0||i===rows.length-1?`<text x="${x(i)}" y="${height-18}" text-anchor="middle">${r.label}</text>`:'').join('');
    const hits=rows.map((r,i)=>`<rect class="hit-point" data-tooltip="${r.label}: ${formatNumber(r.value)} ${r.unit||''}" x="${x(i)-slot/2}" y="${pad.t}" width="${slot}" height="${height-pad.t-pad.b}"/>`).join('');
    const milestoneLines=markers.map(m=>{const i=rows.findIndex(r=>String(r.label)===String(m.year));if(i<0)return '';return `<line class="milestone ${m.kind}" x1="${x(i)}" y1="${pad.t}" x2="${x(i)}" y2="${height-pad.b}"/><text class="milestone-label ${m.kind}" x="${x(i)+5}" y="${pad.t+14}">${m.label} ${m.year}</text>`;}).join('');
    panel.innerHTML=`<h3>Planned retirements by year</h3><div class="chart-tooltip" hidden></div><svg class="line-chart" viewBox="0 0 ${width} ${height}" role="img" aria-label="Planned retirements by year"><line class="grid" x1="${pad.l}" y1="${pad.t}" x2="${pad.l}" y2="${height-pad.b}"/><line class="zero-line" x1="${pad.l}" y1="${zero}" x2="${width-pad.r}" y2="${zero}"/><text class="value-label" x="${pad.l-10}" y="${pad.t+4}" text-anchor="end">${formatNumber(max)}</text><text class="value-label" x="${pad.l-10}" y="${height-pad.b+4}" text-anchor="end">${formatNumber(min)}</text>${milestoneLines}${bars}${hits}${labels}</svg>`;
    const tooltip=panel.querySelector('.chart-tooltip');
    panel.querySelectorAll('.hit-point').forEach(hit=>{hit.addEventListener('pointerenter',()=>{tooltip.hidden=false;tooltip.textContent=hit.dataset.tooltip;});hit.addEventListener('pointermove',event=>{const box=panel.getBoundingClientRect();tooltip.style.left=`${event.clientX-box.left}px`;tooltip.style.top=`${event.clientY-box.top}px`;});hit.addEventListener('pointerleave',()=>{tooltip.hidden=true;});});
    return;
  }
  if(type==='country-summary'){
    panel.innerHTML='<h3>Countries by direction of change</h3><div class="direction-cards">'+rows.map(r=>`<div class="direction-card ${r.kind}"><strong>${formatNumber(r.value)}</strong><span>${r.label}</span></div>`).join('')+'</div>';
    return;
  }
  if(type==='stacked'){
    const palette=['#016b83','#fe4f2d','#002430','#4a57a8','#f2c94c','#6f7f84','#a5e9e4'];
    if(!activityLegendSelection||![...activityLegendSelection].every(item=>series.includes(item)))activityLegendSelection=new Set(series);
    const active=series.filter(item=>activityLegendSelection.has(item));
    const totals=rows.map(row=>active.reduce((sum,item)=>sum+(Number(row.values[item])||0),0)),max=Math.max(...totals,1);
    const legend=series.map((item,i)=>`<button type="button" class="stacked-legend-button${activityLegendSelection.has(item)?' active':''}" data-category="${item}" style="--series-color:${palette[i%palette.length]}"><i></i>${item}</button>`).join('');
    const bars=rows.slice(0,['age','activity'].includes(activeView)?rows.length:15).map((row,rowIndex)=>{const total=totals[rowIndex],segments=active.map(item=>{const value=Number(row.values[item])||0,index=series.indexOf(item);return value?`<span class="stacked-segment" title="${row.label} · ${item}: ${formatNumber(value)} ${row.unit}" style="width:${value/Math.max(total,1)*100}%;background:${palette[index%palette.length]}"></span>`:'';}).join('');return `<div class="stacked-row"><span class="stacked-label">${row.label}</span><span class="stacked-track"><span class="stacked-total" style="width:${total/max*100}%">${segments}</span></span><strong>${formatNumber(total)}</strong></div>`;}).join('');
    const stackedTitle=activeView==='age'?'Age profile by combustion technology':'Annual activity by country or subnational area';
    panel.innerHTML=`<h3>${stackedTitle}</h3><div class="stacked-legend" aria-label="Filter chart categories">${legend}</div><div class="stacked-chart">${bars}</div>`;
    panel.querySelectorAll('.stacked-legend-button').forEach(button=>button.onclick=()=>{const category=button.dataset.category;if(activityLegendSelection.has(category)){if(activityLegendSelection.size===1)return;activityLegendSelection.delete(category);}else activityLegendSelection.add(category);drawBars(rows,type,markers,series);});
    return;
  }
  if(type==='multi-line'){
    const palette=['#016b83','#fe4f2d','#002430','#4a57a8','#b07d00','#6f7f84','#7b2d8e','#2f7d32','#bd4e88','#7b5b3a'];
    const width=1100,height=390,pad={l:72,r:24,t:30,b:52},values=rows.flatMap(row=>series.map(item=>Number(row.values[item])||0));
    const min=Math.min(0,...values),max=Math.max(0,...values),spread=max-min||1,x=i=>pad.l+i*(width-pad.l-pad.r)/Math.max(rows.length-1,1),y=value=>pad.t+(max-value)*(height-pad.t-pad.b)/spread;
    const step=Math.max(1,Math.ceil(rows.length/12)),labels=rows.map((row,i)=>i%step===0||i===rows.length-1?`<text x="${x(i)}" y="${height-18}" text-anchor="middle">${row.label}</text>`:'').join('');
    const lines=series.map((item,seriesIndex)=>{const color=palette[seriesIndex%palette.length],points=rows.map((row,i)=>`${x(i)},${y(Number(row.values[item])||0)}`).join(' '),dots=rows.map((row,i)=>`<circle cx="${x(i)}" cy="${y(Number(row.values[item])||0)}" r="3" fill="${color}"/><circle class="hit-point" data-label="${row.label}" data-series="${item}" data-value="${row.values[item]||0}" data-unit="${row.unit||''}" cx="${x(i)}" cy="${y(Number(row.values[item])||0)}" r="11"/>`).join('');return `<polyline fill="none" stroke="${color}" stroke-width="2.5" points="${points}"/>${dots}`;}).join('');
    const legend=series.map((item,i)=>`<span style="--series-color:${palette[i%palette.length]}"><i></i>${item}</span>`).join('');
    panel.innerHTML=`<h3>Regional comparison · Hover over a point to see its value</h3><div class="multi-line-legend">${legend}</div><div class="chart-tooltip" hidden></div><svg class="line-chart" viewBox="0 0 ${width} ${height}" role="img" aria-label="Regional time-series comparison"><line class="grid" x1="${pad.l}" y1="${pad.t}" x2="${pad.l}" y2="${height-pad.b}"/><line class="zero-line" x1="${pad.l}" y1="${y(0)}" x2="${width-pad.r}" y2="${y(0)}"/><text class="value-label" x="${pad.l-10}" y="${pad.t+4}" text-anchor="end">${formatNumber(max)}</text><text class="value-label" x="${pad.l-10}" y="${height-pad.b+4}" text-anchor="end">${formatNumber(min)}</text>${lines}${labels}</svg>`;
    const tooltip=panel.querySelector('.chart-tooltip');panel.querySelectorAll('.hit-point').forEach(point=>{point.addEventListener('pointerenter',()=>{tooltip.hidden=false;tooltip.textContent=`${point.dataset.series} · ${point.dataset.label}: ${formatNumber(point.dataset.value)} ${point.dataset.unit}`.trim();});point.addEventListener('pointermove',event=>{const box=panel.getBoundingClientRect();tooltip.style.left=`${event.clientX-box.left}px`;tooltip.style.top=`${event.clientY-box.top}px`;});point.addEventListener('pointerleave',()=>tooltip.hidden=true);});
    return;
  }
  if(type==='line'||type==='line-zero'){
    const width=1100,height=360,pad={l:72,r:24,t:30,b:52};
    const values=rows.map(r=>Number(r.value)||0),min=Math.min(0,...values),max=Math.max(0,...values),spread=max-min||1;
    const x=i=>pad.l+i*(width-pad.l-pad.r)/Math.max(rows.length-1,1),y=v=>pad.t+(max-v)*(height-pad.t-pad.b)/spread;
    const points=rows.map((r,i)=>`${x(i)},${y(values[i])}`).join(' '),step=Math.max(1,Math.ceil(rows.length/12));
    const labels=rows.map((r,i)=>{const last=String(rows.at(-1)?.label||''),hidePenultimate=i===rows.length-2&&String(r.label).startsWith('H1 ')&&last===`H2 ${String(r.label).slice(-4)}`;return !hidePenultimate&&(i%step===0||i===rows.length-1)?`<text x="${x(i)}" y="${height-18}" text-anchor="middle">${r.label}</text>`:'';}).join('');
    const dots=rows.map((r,i)=>`<circle class="point" cx="${x(i)}" cy="${y(values[i])}" r="3"/><circle class="hit-point" data-label="${r.label}" data-value="${r.value}" data-unit="${r.unit||''}" cx="${x(i)}" cy="${y(values[i])}" r="14"/>`).join('');
    const milestoneLines=markers.map(m=>{const i=rows.findIndex(r=>String(r.label)===String(m.year));if(i<0)return '';return `<line class="milestone ${m.kind}" x1="${x(i)}" y1="${pad.t}" x2="${x(i)}" y2="${height-pad.b}"/><text class="milestone-label ${m.kind}" x="${x(i)+5}" y="${pad.t+14}">${m.label} ${m.year}</text>`;}).join('');
    const chartTitle=['status_all','changes_all'].includes(activeView)?'Countries over time · Hover over a point to see its value':'Change over time · Hover over a point to see its value';
    panel.innerHTML=`<h3>${chartTitle}</h3><div class="chart-tooltip" hidden></div><svg class="line-chart" viewBox="0 0 ${width} ${height}" role="img" aria-label="Time series"><line class="grid" x1="${pad.l}" y1="${pad.t}" x2="${pad.l}" y2="${height-pad.b}"/><line class="grid" x1="${pad.l}" y1="${height-pad.b}" x2="${width-pad.r}" y2="${height-pad.b}"/><text class="value-label" x="${pad.l-10}" y="${pad.t+4}" text-anchor="end">${formatNumber(max)}</text><text class="value-label" x="${pad.l-10}" y="${height-pad.b+4}" text-anchor="end">${formatNumber(min)}</text>${milestoneLines}<polyline class="series" points="${points}"/>${dots}${labels}</svg>`;
    const tooltip=panel.querySelector('.chart-tooltip');
    panel.querySelectorAll('.hit-point').forEach(point=>{
      point.addEventListener('pointerenter',()=>{tooltip.hidden=false;tooltip.textContent=`${point.dataset.label}: ${formatNumber(point.dataset.value)} ${point.dataset.unit}`.trim();});
      point.addEventListener('pointermove',event=>{const box=panel.getBoundingClientRect();tooltip.style.left=`${event.clientX-box.left}px`;tooltip.style.top=`${event.clientY-box.top}px`;});
      point.addEventListener('pointerleave',()=>{tooltip.hidden=true;});
    });
    return;
  }
  const max=Math.max(...rows.map(r=>Math.abs(Number(r.value)||0)),1);
  panel.innerHTML='<h3>Selected view</h3><div class="bar-list">'+rows.slice(0,18).map(r=>`<div class="bar-row"><span>${r.label}</span><span class="bar-track"><span class="bar-fill" style="display:block;width:${Math.abs(r.value)/max*100}%"></span></span><span class="bar-value">${formatNumber(r.value)}</span></div>`).join('')+'</div>';
}
function drawTable(columns,rows){const panel=$('#table-panel');if(!rows.length){panel.innerHTML='<div class="empty-state">No rows match this selection.</div>';return;}const heading=activeView==='status_rank'?'Country rankings':'Data table';panel.innerHTML=`<h3>${heading}</h3><table><thead><tr>`+columns.map(c=>`<th>${c.label}</th>`).join('')+'</tr></thead><tbody>'+rows.map(row=>'<tr>'+columns.map(c=>{const value=row[c.key],display=activeView==='status_all'&&c.key==='category'?statusLabel(value):(value??'');return `<td>${c.numeric?(value==null||value===''?'':formatNumber(value)):display}</td>`;}).join('')+'</tr>').join('')+'</tbody></table>';}

$('#try-again').onclick=()=>{errorPanel.hidden=true;setup.hidden=false;};
$('#new-dashboard').onclick=()=>{dashboard.hidden=true;setup.hidden=false;};
$('#clear-data').onclick=()=>{if(confirm('Clear the processed dashboard data from this browser session?')){worker?.terminate();worker=null;metadata=null;form.reset();$('#history-name').textContent='Choose file';$('#gcpt-name').textContent='Choose file';dashboard.hidden=true;setup.hidden=false;}};
$('#download-view').onclick=()=>{if(!lastViewData?.rows?.length)return;const columns=lastViewData.columns;const quote=value=>`"${String(value??'').replaceAll('"','""')}"`;const csv=[columns.map(c=>quote(c.label)).join(','),...lastViewData.rows.map(row=>columns.map(c=>quote(row[c.key])).join(','))].join('\n');const blob=new Blob([csv],{type:'text/csv;charset=utf-8'});const link=document.createElement('a');link.href=URL.createObjectURL(blob);link.download=`gcpt-${activeView.replaceAll('_','-')}.csv`;link.click();setTimeout(()=>URL.revokeObjectURL(link.href),1000);};

