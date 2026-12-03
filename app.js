import {renderChart,formatValue} from './charts.js?v=20261202.2';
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
let viewGeographyState = {};
let tableSortState = {};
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
  worker = new Worker('worker.mjs?v=20261202.2',{type:'module'});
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
  viewGeographyState={};
  tableSortState={};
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

const filterIds=['filter-geography','filter-metric','filter-plant-type','filter-period','filter-period2','filter-activity-year','filter-activity-scope','filter-activity-exclusions','filter-rank-limit','filter-status','filter-frequency','filter-capacity-unit','filter-start-period','filter-end-period','filter-start-year','filter-end-year'];
function selectedGeographies(){return [...document.querySelectorAll('#multi-geography-options input:checked')].map(input=>input.value);}
function updateGeographySummary(){const selected=selectedGeographies();$('#multi-geography-summary').textContent=selected.length===1?selected[0]:`${selected.length} regions selected`;}
function captureViewFilters(view){if(!metadata||!view)return;viewFilterState[view]=Object.fromEntries(filterIds.map(id=>[id,$(`#${id}`).value]));if(['half_totals','status_changes'].includes(view))viewGeographyState[view]=selectedGeographies();}
function defaultViewFilters(view){return {'filter-geography':'Global','filter-metric':'capacity_mw','filter-plant-type':'All','filter-period':metadata.periods.at(-2)||metadata.latest_period,'filter-period2':metadata.latest_period,'filter-activity-year':(metadata.activity_periods||metadata.annual_periods).at(-1),'filter-activity-scope':'countries','filter-activity-exclusions':'none','filter-rank-limit':'10','filter-status':['status_changes','changes_all'].includes(view)?'Retired':view==='status_all'?'All development':'Operating + Mothballed','filter-frequency':'annual','filter-capacity-unit':'gw','filter-start-period':['status_changes','changes_all'].includes(view)&&metadata.periods.includes('H1 2015')?'H1 2015':metadata.periods[0],'filter-end-period':metadata.latest_period,'filter-start-year':metadata.addition_years[0],'filter-end-year':metadata.addition_years.at(-1)};}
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
  $('#activity-exclusions-filter-wrap').hidden=view!=='activity';
  $('#rank-limit-filter-wrap').hidden=view!=='status_rank';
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
['#filter-geography','#filter-metric','#filter-plant-type','#filter-period','#filter-period2','#filter-activity-year','#filter-activity-scope','#filter-activity-exclusions','#filter-rank-limit','#filter-status','#filter-frequency','#filter-capacity-unit','#filter-start-period','#filter-end-period','#filter-start-year','#filter-end-year'].forEach(id=>$(id).addEventListener('change',()=>{updateTimeSeriesControls();renderView();}));
$('#multi-geography-options').addEventListener('change',event=>{const selected=selectedGeographies();if(selected.length>10){event.target.checked=false;alert('Choose up to 10 regions.');return;}if(!selected.length){event.target.checked=true;return;}updateGeographySummary();renderView();});
$('#multi-geography-search').addEventListener('input',event=>{const term=event.target.value.trim().toLocaleLowerCase();document.querySelectorAll('#multi-geography-options label').forEach(label=>{label.hidden=Boolean(term)&&!label.textContent.toLocaleLowerCase().includes(term);});});

async function renderView(){
  if(!metadata)return;const token=++requestId;const params={view:activeView,geography:$('#filter-geography').value,geographies:['half_totals','status_changes'].includes(activeView)?selectedGeographies():[$('#filter-geography').value],metric:$('#filter-metric').value,plant_type:$('#filter-plant-type').value,period:$('#filter-period').value,period2:$('#filter-period2').value,activity_year:$('#filter-activity-year').value,activity_scope:$('#filter-activity-scope').value,activity_exclusions:$('#filter-activity-exclusions').value,rank_limit:$('#filter-rank-limit').value,status:$('#filter-status').value,frequency:$('#filter-frequency').value,capacity_unit:$('#filter-capacity-unit').value,start_period:$('#filter-start-period').value,end_period:$('#filter-end-period').value,start_year:$('#filter-start-year').value,end_year:$('#filter-end-year').value};
  $('#chart-panel').innerHTML='<div class="empty-state">Calculating view…</div>';$('#table-panel').innerHTML='';
  const data=await query(params);if(token>requestId)return;draw(data);
}

function draw(data){
  lastViewData=data;
  if(data.error){$('#summary-cards').replaceChildren();$('#chart-panel').innerHTML=`<div class="empty-state">${data.error}</div>`;$('#table-panel').innerHTML='';return;}
  const cards=$('#summary-cards');cards.replaceChildren();
  (data.cards||[]).forEach(card=>{const d=document.createElement('div');d.className='summary-card';d.innerHTML=`<small>${card.label}</small><strong>${card.value}</strong>`;cards.append(d);});
  drawBars(data);drawTable(data.columns||[],data.rows||[]);
}
function sentence(value){const s=String(value??'').trim();return s?s.charAt(0).toUpperCase()+s.slice(1).toLowerCase():'';}
function escapeHtml(value){return String(value??'').replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));}
function spanLabel(rows){if(!rows.length)return '';const a=String(rows[0].label),b=String(rows.at(-1).label);return a===b?a:`${a}–${b}`;}
function tooltipTable(title,items,unit){return `<strong>${title}</strong>`+items.map(item=>`<div class="tip-row"><i style="background:${item.color}"></i><span>${item.name}</span><b>${formatValue(item.value)}${unit?` ${unit}`:''}</b></div>`).join('');}
function chartSpec(data){
  const type=data.chartType,rows=data.chart||[],series=data.series||[],view=activeView;
  const metric=$('#filter-metric').value,noun={capacity_mw:'capacity',units:'units',power_stations:'power stations'}[metric];
  const unit=rows[0]?.unit||(metric==='capacity_mw'?'MW':noun);
  const statusText=sentence($('#filter-status').value),plantType=$('#filter-plant-type').value,plantText=plantType==='All'?'All plant types':`${plantType} plants only`;
  const geo=$('#filter-geography').value,geos=selectedGeographies(),annual=$('#filter-frequency').value==='annual',span=spanLabel(rows);
  const p1=$('#filter-period').value,p2=$('#filter-period2').value;
  const base={rows,series,unit,markers:data.markers||[],filename:`gcpt-${view.replaceAll('_','-')}-${metadata.latest_period.replace(' ','-').toLowerCase()}`};
  let spec,note='';
  if(type==='multi-line'){
    const isChange=view==='status_changes';
    spec={...base,kind:'lines',title:isChange?`${statusText} coal ${noun}, by ${annual?'year':'half-year'}`:`${statusText} coal ${noun}`,subtitle:[geos.length===1?geos[0]:`${geos.length} regions`,plantText,span,annual&&!isChange?'Annual (H2) values':''],
      tooltip:(i,p)=>tooltipTable(rows[i].label,series.map(s=>({name:s,value:rows[i].values[s],color:p.colors[s]})).sort((a,b)=>(Number(b.value)||0)-(Number(a.value)||0)),unit)};
    if(isChange)note=annual?'Annual values compare H2 status to the previous H2.':'Half-yearly values compare each period with the one before.';
  }else if(type==='line-zero'){
    const lineRows=rows.map(r=>({label:r.label,values:{Countries:r.value}}));
    spec={...base,kind:'lines',rows:lineRows,series:['Countries'],colors:{Countries:'#016B83'},unit:'countries',yTitle:'Countries',integer:true,
      title:view==='status_all'?`Countries with ${statusText.toLowerCase()} coal plants`:`Countries recording a change to “${statusText.toLowerCase()}”`,
      subtitle:[plantText,span,annual?'Annual':'Half-yearly'],tooltip:i=>tooltipTable(rows[i].label,[{name:'Countries',value:rows[i].value,color:'#016B83'}],'')};
  }else if(type==='mixed'){
    const legend=[{name:'Added',color:'#016B83'},{name:'Retired',color:'#FE4F2D'},{name:'Net change',color:'#002430',shape:'line'}];
    spec={...base,kind:'mixed',legend,colors:{Added:'#016B83',Retired:'#FE4F2D','Net change':'#002430'},title:`Coal ${noun} added and retired, ${span}`,subtitle:[geo,plantText],
      tooltip:i=>tooltipTable(rows[i].label,[{name:'Added',value:rows[i].added,color:'#016B83'},{name:'Retired',value:rows[i].retired,color:'#FE4F2D'},{name:'Net change',value:rows[i].net,color:'#002430'}],unit)};
    note='Retirements are shown as negative values. Years are taken from the latest GCPT start and retirement year fields.';
  }else if(type==='bar'){
    const barRows=rows.map(r=>({...r,value:Math.abs(Number(r.value)||0)}));
    spec={...base,kind:'bar',rows:barRows,barColor:'#FE4F2D',title:`Planned coal retirements, ${span}`,subtitle:[geo,plantText],
      tooltip:i=>tooltipTable(rows[i].label,[{name:'Planned retirement',value:barRows[i].value,color:'#FE4F2D'}],unit)};
    if(base.markers.length)spec.legend=base.markers.map(m=>({name:m.label==='Net zero'?'Net-zero target':'Coal phaseout commitment',color:m.kind==='netzero'?'#4A57A8':'#7F142A',shape:'line'}));
    note='Based on the planned retirement year field in the latest GCPT.';
  }else if(type==='stacked'){
    const isAge=view==='age',limit=20,shown=isAge?rows:rows.slice(0,limit);
    spec={...base,kind:isAge?'stacked-v':'stacked-h',rows:shown,toggle:true,toggleKey:view,hint:'Click legend items to show or hide categories',
      tooltip:(i,p)=>{const r=shown[i],items=p.activeSeries.filter(s=>Number(r.values[s])).map(s=>({name:s,value:r.values[s],color:p.colors[s]}));const total=items.reduce((t,x)=>t+(Number(x.value)||0),0);return tooltipTable(`${r.label}${isAge?' years':''}`,items,unit)+`<div class="tip-total">Total <b>${formatValue(total)} ${unit}</b></div>`;}};
    if(isAge){spec.title=`Age profile of ${statusText.toLowerCase()} coal ${noun}`;spec.subtitle=[geo,plantText,'By plant age (years) and combustion technology'];spec.yTitle=unit;}
    else{const scope=$('#filter-activity-scope').value==='countries'?'countries':'regions';spec.title=`Coal status-change activity by ${scope==='countries'?'country':'region'}, ${$('#filter-activity-year').value}`;spec.subtitle=[plantText,unit];if(rows.length>limit)note=`Showing the top ${limit} of ${rows.length} ${scope} by total activity; the table lists all.`;}
  }else if(type==='country-summary'){
    const colored=rows.map(r=>({...r,color:{increased:'#016B83',decreased:'#FE4F2D',unchanged:'#8A9599'}[r.kind]}));
    spec={...base,kind:'hbar',rows:colored,integer:true,unit:'countries',rowHeight:40,title:`Countries by change in ${statusText.toLowerCase()} coal ${noun}`,subtitle:[`${p1} to ${p2}`,plantText],
      tooltip:i=>tooltipTable(colored[i].label,[{name:'Countries',value:colored[i].value,color:colored[i].color}],'')};
  }else if(type==='rank-bars'){
    spec={...base,kind:'hbar',rowHeight:30,legend:data.legend,title:`Country rankings for ${statusText.toLowerCase()} coal ${noun}`,subtitle:[`${p1} and ${p2}`,plantText,unit],
      tooltip:i=>tooltipTable(rows[i].country,[{name:rows[i].period,value:rows[i].value,color:rows[i].color}],unit)};
  }else{
    spec={...base,kind:'hbar',colors:{value:'#016B83'},title:`Coal ${noun} by status, ${metadata.latest_period}`,subtitle:[geo,plantText,unit],
      tooltip:i=>tooltipTable(rows[i].label,[{name:sentence(noun),value:rows[i].value,color:'#016B83'}],unit)};
  }
  if(!['line-zero','country-summary'].includes(type)&&Array.isArray(spec.subtitle)&&!spec.subtitle.includes(unit)&&spec.kind!=='hbar')spec.subtitle.push(unit);
  spec.subtitle=(spec.subtitle||[]).filter(Boolean).join(' · ');
  spec.source=`Source: Global Energy Monitor, Global Coal Plant Tracker, ${metadata.latest_period}.${note?` ${note}`:''}`;
  return spec;
}
function drawBars(data){
  const panel=$('#chart-panel'),type=data.chartType;
  if(type==='none'){panel.hidden=true;panel.innerHTML='';return;}
  panel.hidden=false;
  if(!(data.chart||[]).length){panel.innerHTML='<div class="empty-state">No chart data for this selection.</div>';return;}
  renderChart(panel,chartSpec(data));
}
function drawTable(columns,rows){
  const panel=$('#table-panel');if(!rows.length){panel.innerHTML='<div class="empty-state">No rows match this selection.</div>';return;}
  const state=tableSortState[activeView],firstKey=columns[0]?.key;
  const summaryRows=rows.filter(row=>String(row[firstKey]??'').startsWith('Total'));
  let bodyRows=rows.filter(row=>!summaryRows.includes(row));
  if(state){const column=columns.find(item=>item.key===state.key);bodyRows=[...bodyRows].sort((a,b)=>{const av=a[state.key],bv=b[state.key];let result;if(column?.numeric||String(av).endsWith('%')||String(bv).endsWith('%'))result=(parseFloat(av)||0)-(parseFloat(bv)||0);else result=String(av??'').localeCompare(String(bv??''),undefined,{numeric:true,sensitivity:'base'});return state.direction==='asc'?result:-result;});}
  bodyRows.push(...summaryRows);
  const heading=activeView==='status_rank'?'Country rankings':'Data table';
  panel.innerHTML=`<h3>${heading}</h3><table><thead><tr>`+columns.map(c=>{const active=state?.key===c.key,arrow=active?(state.direction==='asc'?' ▲':' ▼'):'';return `<th aria-sort="${active?(state.direction==='asc'?'ascending':'descending'):'none'}"><button class="table-sort" type="button" data-key="${escapeHtml(c.key)}">${escapeHtml(c.label)}${arrow}</button></th>`;}).join('')+'</tr></thead><tbody>'+bodyRows.map(row=>'<tr>'+columns.map(c=>{const value=row[c.key],display=activeView==='status_all'&&c.key==='category'?statusLabel(value):(value??'');return `<td>${c.numeric?(value==null||value===''?'':formatNumber(value)):escapeHtml(display)}</td>`;}).join('')+'</tr>').join('')+'</tbody></table>';
  panel.querySelectorAll('.table-sort').forEach(button=>button.onclick=()=>{const current=tableSortState[activeView],key=button.dataset.key;tableSortState[activeView]={key,direction:current?.key===key&&current.direction==='desc'?'asc':'desc'};drawTable(columns,rows);});
}

$('#try-again').onclick=()=>{errorPanel.hidden=true;setup.hidden=false;};
$('#new-dashboard').onclick=()=>{dashboard.hidden=true;setup.hidden=false;};
$('#clear-data').onclick=()=>{if(confirm('Clear the processed dashboard data from this browser session?')){worker?.terminate();worker=null;metadata=null;form.reset();$('#history-name').textContent='Choose file';$('#gcpt-name').textContent='Choose file';dashboard.hidden=true;setup.hidden=false;}};
$('#download-view').onclick=()=>{if(!lastViewData?.rows?.length)return;const columns=lastViewData.columns;const quote=value=>`"${String(value??'').replaceAll('"','""')}"`;const csv=[columns.map(c=>quote(c.label)).join(','),...lastViewData.rows.map(row=>columns.map(c=>quote(row[c.key])).join(','))].join('\n');const blob=new Blob([csv],{type:'text/csv;charset=utf-8'});const link=document.createElement('a');link.href=URL.createObjectURL(blob);link.download=`gcpt-${activeView.replaceAll('_','-')}.csv`;link.click();setTimeout(()=>URL.revokeObjectURL(link.href),1000);};

