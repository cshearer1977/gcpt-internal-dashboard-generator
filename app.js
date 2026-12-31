import {CHANGE_COLOURS,schemeRank,refreshRegionPicker,renderChart,exportBrief,formatValue,buildRegionOptions,MAX_REGIONS,seriesColors,orderPlaces,setPlaceOrder,placeOrderDragged,enableFigureLinks,exportFigureState,importFigureState,encodeFigure,decodeFigure,showFigureLink} from './charts.js?v=20261231.6';
import {syncCompareControls,compareQuery,getCompareState,setCompareState,keepOrder,orderChips,setStatusRank,COMBINED_CHANGES,changeMenuOrder} from './dashboard-controls.js?v=20261231.6';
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
let viewGeographyState = {}, viewPlaceDragged = {};
let latestRender = 0;
let builtGcptFile = null;
let builtEmber = null; // Ember coal generation and emissions from step 1, for the Capacity factor & emissions page
const pending = new Map();

const views = [
  ['overview','This release'],['profile','Country profile'],['units','Units'],['half_totals','Status trends'],['status_changes','Status changes'],['status_today','Status today'],['permits','Permits'],
  ['operating_history','Operating capacity'],['utilisation','Capacity factor & emissions'],['additions_retirements','Additions & retirements'],['planned_retirements','Planned retirements'],['commitments','Closure commitments'],
  ['country_compare','Changes by country'],['status_rank','Country rankings'],
  ['activity','Activity by year'],['age','Plant age profile'],['status_all','Countries by status'],['changes_all','Countries by changes'],['summary','Summary tables'],['public','Public dashboard']
];
const descriptions = {
  overview:'What’s in this release: global capacity by status and how it changed since the last release, this period’s status changes, the countries that moved most, and where to look next.',
  public:'Step 4: GEM’s public GCPT dashboard, built from the same units as this dashboard and checked against it. See what changes online, then write the chart download files and open the pull request that updates the dashboard.',
  summary:'Step 3: GEM’s published summary tables, built from the same GCPT as this dashboard and checked against it. Preview each table, download them all as Excel, then write them to their Google Sheets.',
  units:'Every unit in the release, with its status each half-year and the change it made in a chosen period. Filter, sort, open a unit’s history, or download the rows as a CSV.',
  profile:'One country at a glance: key numbers, capacity by status, the latest year’s status changes, planned retirements and pledges, and the age of the fleet. Download it all as a PDF brief.',
  half_totals:'Capacity, units, or power stations over time for the selected status.',
  status_changes:'Status changes over time, shown half-yearly or as H2-to-H2 annual changes.',
  status_today:'What became of the units that made one status change in each period: their status in the latest GCPT, for one region or several side by side.',
  operating_history:'Operating coal capacity each year since 2000: rebuilt from start and retirement years before 2015, then the status history.',
  utilisation:'Capacity factor, generation and CO₂ from coal power each year since 2000: Ember’s yearly coal generation against GEM’s operating capacity, for countries, regions and groups.',
  additions_retirements:'Additions, retirements, and net change based on the latest GCPT year fields.',
  planned_retirements:'Planned retirements by year based on the latest GCPT planned retirement field.',
  commitments:'Today’s operating and mothballed capacity (and, optionally, construction) by its firmest commitment to close, and what stays online to 2050 if plans and pledges hold.',
  country_compare:'Compare a selected status across two reporting periods for every country.',
  status_rank:'Compare country rankings, shares and cumulative shares across two reporting periods, worldwide or within a region, subregion or group.',
  permits:'Coal plant permits by permit year, from the permit dates in the latest GCPT, for China and India or by province and state.',
  activity:'Countries with the most recorded annual status-change activity.',
  age:'Plant age by five-year range and combustion technology, with summary age statistics.',
  status_all:'Number of countries with the selected status over time, with country-level totals below.',
  changes_all:'Number of countries recording the selected status change over time, with each country’s last period of activity.'
};

function setFileName(input, target){ $(target).textContent = input.files[0]?.name || 'Choose file'; input.closest('.file-field')?.classList.toggle('has-file',!!input.files[0]); }
$('#history-file').addEventListener('change', e => setFileName(e.target,'#history-name'));
$('#gcpt-file').addEventListener('change', e => setFileName(e.target,'#gcpt-name'));
$('#raw-gcpt-file').addEventListener('change', e => setFileName(e.target,'#raw-gcpt-name'));
$('#sc-history-file').addEventListener('change', e => setFileName(e.target,'#sc-history-name'));
$('#pr-history-file').addEventListener('change', e => setFileName(e.target,'#pr-history-name'));
$('#prev-release-file').addEventListener('change', e => setFileName(e.target,'#prev-release-name'));
// The release name follows the data year (2026 data -> January 2027) until it is edited by hand.
$('#gcpt-release').addEventListener('input',e=>{e.target.dataset.edited='1';});
$('#gcpt-data-year').addEventListener('input',e=>{const y=Number(e.target.value),r=$('#gcpt-release');if(!r.dataset.edited&&Number.isInteger(y))r.value=`January ${y+1}`;});
let gcptQa=null,gcptQaCsv='',gcptQaXlsx=null,gcptChangesCsv='';
const saveText=(text,name)=>{const link=document.createElement('a');link.href=URL.createObjectURL(new Blob([text],{type:'text/csv;charset=utf-8'}));link.download=name;document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(link.href),1000);};
// Step 1 is often run several times per update, so each run's files carry when it was built
// (local time, e.g. 2026-12-31-1405) and downloads from different runs never get mixed up.
let gcptRunStamp='';
const runStamp=()=>{const d=new Date(),p=n=>String(n).padStart(2,'0');return `${d.getFullYear()}-${p(d.getMonth()+1)}-${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}`;};
const releaseSlug=()=>`${String(gcptQa?.release||'release').replaceAll(' ','-').toLowerCase()}${gcptRunStamp?`-${gcptRunStamp}`:''}`;
// The QA findings as a workbook (each unit beside its history rows), or the CSV if the workbook could not be made.
$('#download-gcpt-qa').addEventListener('click',()=>{if(gcptQaXlsx){const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([gcptQaXlsx],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'}));a.download=`gcpt-qa-${releaseSlug()}.xlsx`;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),1000);}else if(gcptQaCsv)saveText(gcptQaCsv,`gcpt-qa-${releaseSlug()}.csv`);});
// The About sheet's contact line: shown for review on every release, and remembered once edited.
try{const saved=localStorage.getItem('gcpt-contact');if(saved)$('#gcpt-contact').value=saved;}catch{}
$('#gcpt-contact').addEventListener('input',e=>{try{localStorage.setItem('gcpt-contact',e.target.value);}catch{}});
$('#download-gcpt-changes').addEventListener('click',()=>{if(gcptChangesCsv)saveText(gcptChangesCsv,`gcpt-added-removed-units-${releaseSlug()}.csv`);});
// Release ready: one line per check with what it found, and the added/removed count.
function showGcptChecks(qa){
  const by=qa?.qa_by_check||{},n=v=>Number(v||0).toLocaleString();
  const line=(label,count,detail='')=>`<li class="${count?'':'clear'}"><span>${label}</span><b>${count?`${n(count)} to review${detail}`:'Passed'}</b></li>`;
  const high=label=>qa?.high_by_check?.[label]?` (${n(qa.high_by_check[label])} high priority)`:'';
  $('#gcpt-result-checks').innerHTML=line('GCPT export',by['GCPT export'],high('GCPT export'))+line('Status history',by['Status history'],high('Status history'))
    +line('Status Changes sheet',by['Status Changes sheet'])+(by['Planned Retirements sheet']!=null||qa?.planned?line('Planned Retirements sheet',by['Planned Retirements sheet']):'')
    +(by['Release layout']?line('Release layout',by['Release layout'],high('Release layout')):'')
    +(qa?.previous?`<li><span>Since the last public release</span><b>${n(qa.added)} added · ${n(qa.removed)} removed</b></li>`:'');
}
async function optionalFile(id){const file=$(id).files[0];return file?{name:file.name,data:await file.arrayBuffer()}:undefined;}

function showWorkflow(panel){
  ['workflow-choice','gcpt-builder-form','gcpt-result','generator-form'].forEach(id=>{$(`#${id}`).hidden=id!==panel;});
  // Step 2 shows step 1 as done once a release has been built in this session.
  document.querySelector('#generator-form .step-track li')?.classList.toggle('done',!!builtGcptFile);
}
$('#choose-gcpt-build').addEventListener('click',()=>showWorkflow('gcpt-builder-form'));
$('#choose-dashboard').addEventListener('click',()=>showWorkflow('generator-form'));
document.querySelectorAll('[data-workflow-back]').forEach(button=>button.addEventListener('click',()=>showWorkflow('workflow-choice')));
$('#continue-dashboard').addEventListener('click',()=>{showWorkflow('generator-form');$('#gcpt-name').textContent=builtGcptFile?.name||'Built GCPT';$('#gcpt-file').required=!builtGcptFile;
  // The status changes uploaded for the release are the dashboard's status history too.
  const sc=$('#sc-history-file').files[0];if(sc&&!$('#history-file').files.length){try{const dt=new DataTransfer();dt.items.add(sc);$('#history-file').files=dt.files;setFileName($('#history-file'),'#history-name');}catch{}}});
$('#download-gcpt').addEventListener('click',()=>{
  if(!builtGcptFile)return;const link=document.createElement('a');link.href=URL.createObjectURL(builtGcptFile);link.download=builtGcptFile.name;link.click();setTimeout(()=>URL.revokeObjectURL(link.href),1000);
});

function showProgress(title, message){ setup.hidden=true;dashboard.hidden=true;errorPanel.hidden=true;progress.hidden=false;$('#progress-title').textContent=title;$('#progress-message').textContent=message;window.scrollTo({top:0,behavior:'smooth'}); }
function showError(message){ progress.hidden=true;dashboard.hidden=true;errorPanel.hidden=false;$('#error-message').textContent=message; }
function optionList(select, items, preferred){ select.replaceChildren(...items.map(item=>new Option(item,item))); if(preferred&&items.includes(preferred))select.value=preferred; }
function statusLabel(value){return String(value).split(' ').map(word=>word==='+'?word:word.charAt(0).toUpperCase()+word.slice(1)).join(' ');}
// Status and change menus share one layout: the combined ones first (as in the Status trends picker),
// then the single statuses or changes.
function groupedOptions(select,groups,label,preferred){const all=groups.flatMap(([,list])=>list);
  select.replaceChildren(...groups.filter(([,list])=>list.length).map(([title,list])=>{const g=document.createElement('optgroup');g.label=title;list.forEach(item=>g.append(new Option(label(item),item)));return g;}));
  if(preferred&&all.includes(preferred))select.value=preferred;}
function statusOptionList(select,items,preferred){groupedOptions(select,[['Combined statuses',items.filter(s=>/[A-Z]/.test(String(s).charAt(0)))],['Statuses',items.filter(s=>!/[A-Z]/.test(String(s).charAt(0)))]],statusLabel,preferred);}
function changeOptionList(select,items,preferred){groupedOptions(select,[['Combined changes',items.filter(c=>COMBINED_CHANGES.includes(c))],['Status changes',changeMenuOrder(items.filter(c=>!COMBINED_CHANGES.includes(c)))]],c=>c,preferred);}
function formatNumber(value){ const n=Number(value)||0; return new Intl.NumberFormat('en-US',{maximumFractionDigits:1}).format(n); }
function metricLabel(){ return $('#filter-metric').selectedOptions[0]?.textContent || ''; }

function ensureWorker(){
  if(worker) worker.terminate();
  worker = new Worker('worker.mjs?v=20261231.6',{type:'module'});
  worker.onmessage = event => {
    const msg=event.data;
    if(msg.type==='progress'){showProgress(msg.title,msg.message);return;}
    if(msg.type==='built'){metadata=msg.metadata;initializeDashboard();return;}
    if(msg.type==='gcptBuilt'){
      gcptQa=msg.qa;gcptRunStamp=runStamp();builtGcptFile=new File([msg.data],`Global-Coal-Plant-Tracker-${String(msg.qa?.release||$('#gcpt-release').value).replaceAll(' ','-')}-${gcptRunStamp}.xlsx`,{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'});
      progress.hidden=true;setup.hidden=false;showWorkflow('gcpt-result');
      gcptQaCsv=msg.qaCsv||'';gcptQaXlsx=msg.qaXlsx||null;$('#download-gcpt-qa').textContent=gcptQaXlsx?'Download QA findings':'Download QA findings (CSV)';gcptChangesCsv=msg.changesCsv||'';const count=msg.qa?.qa_count||0;$('#gcpt-result-summary').textContent=`${Number(msg.qa?.rows||0).toLocaleString()} units processed. ${count?`${count.toLocaleString()} findings to review across the checks below; they are in the QA download, not the release.`:'The export and the status history passed every check.'}`;showGcptChecks(msg.qa);// The QA workbook carries the findings and the added and removed units, so it shows when either is there;
      // without a workbook (CSV fallback), the unit list keeps its own CSV.
      const unitChanges=gcptChangesCsv.trim().split('\n').length>1;$('#download-gcpt-qa').hidden=!(count||(gcptQaXlsx&&unitChanges));$('#download-gcpt-changes').hidden=!(unitChanges&&!gcptQaXlsx);
      return;
    }
    if(msg.type==='gcptError'){showWorkflow('gcpt-builder-form');showError(msg.message);return;}
    if(msg.type==='error'){showError(msg.message);return;}
    if(msg.type==='queryError'&&pending.has(msg.id)){pending.get(msg.id)({error:msg.message,cards:[],chart:[],columns:[],rows:[]});pending.delete(msg.id);return;}
    if(msg.type==='result'&&pending.has(msg.id)){pending.get(msg.id)(msg.data);pending.delete(msg.id);}
  };
  worker.onerror = event => showError(event.message || 'The browser calculation worker stopped unexpectedly.');
}

function query(params){ return new Promise(resolve=>{ const id=++requestId;pending.set(id,resolve);worker.postMessage({type:'query',id,params}); }); }


function hostedCall(name,...args){
  return new Promise((resolve,reject)=>{
    if(!globalThis.google?.script?.run){reject(new Error('Build the GCPT from the internal Apps Script site so Ember and commitments data remain protected.'));return;}
    google.script.run.withSuccessHandler(resolve).withFailureHandler(error=>reject(new Error(error?.message||String(error))))[name](...args);
  });
}

$('#gcpt-builder-form').addEventListener('submit',async event=>{
  event.preventDefault();
  const source=$('#raw-gcpt-file').files[0],year=Number($('#gcpt-data-year').value);
  if(!source||!Number.isInteger(year))return;
  try{
    showProgress('Retrieving current reference data…','Loading Ember generation and closure commitments securely.');
    const [references,data,statusChanges,planned,previous]=await Promise.all([hostedCall('getGcptReferenceData'),source.arrayBuffer(),optionalFile('#sc-history-file'),optionalFile('#pr-history-file'),optionalFile('#prev-release-file')]);
    ensureWorker();
    builtEmber=emberBundle(references);
    worker.postMessage({type:'buildGcpt',source:{name:source.name,data},year,release:$('#gcpt-release').value.trim(),contact:$('#gcpt-contact').value.trim(),statusChanges,planned,previous,ember:references.ember,commitments:references.commitments},[data,...[statusChanges,planned,previous].filter(Boolean).map(f=>f.data)]);
  }catch(error){showWorkflow('gcpt-builder-form');showError(error.message);}
});

form.addEventListener('submit',async event=>{
  event.preventDefault();
  const history=$('#history-file').files[0],gcpt=$('#gcpt-file').files[0]||builtGcptFile,period=$('#latest-period').value.trim().toUpperCase();
  if(!history||!gcpt||!/^H[12] \d{4}$/.test(period))return;
  try{
    showProgress('Reading source files…','Both files remain on this device.');
    // A publisher who starts with a finalized GCPT skips step 1, so retrieve Ember history here too.
    // GitHub Pages cannot access the protected API key; it still builds the other dashboard pages.
    if(!builtEmber&&globalThis.google?.script?.run){
      showProgress('Retrieving Ember history…','Adding capacity-factor, generation and emissions trends.');
      builtEmber=emberBundle(await hostedCall('getGcptReferenceData'));
    }
    ensureWorker();
    const [historyData,gcptData]=await Promise.all([history.arrayBuffer(),gcpt.arrayBuffer()]);
    worker.postMessage({type:'build',history:{name:history.name,data:historyData},gcpt:{name:gcpt.name,data:gcptData},period,ember:builtEmber},[historyData,gcptData]);
  }catch(error){showWorkflow('generator-form');showError(error.message);}
});

function initializeDashboard(){
  progress.hidden=true;setup.hidden=true;dashboard.hidden=false;
  viewFilterState={};
  $('#dashboard-title').textContent=`GCPT internal dashboard · ${metadata.latest_period}`;
  optionList($('#filter-geography'),metadata.geographies,'Global');
  buildRegionOptions(metadata.geographies,metadata.countries||[],undefined,{tree:metadata.region_tree||{},countryRegions:metadata.country_regions||{}});
  optionList($('#filter-period'),metadata.periods,metadata.periods.at(-2) || metadata.latest_period);
  optionList($('#filter-period2'),metadata.periods,metadata.latest_period);
  optionList($('#filter-country'),metadata.countries||[],(metadata.countries||[]).includes('China')?'China':(metadata.countries||[])[0]);
  optionList($('#filter-activity-year'),metadata.activity_periods||metadata.annual_periods,(metadata.activity_periods||metadata.annual_periods).at(-1));buildActivityPicker();fillActivityPicker();buildCountryPicker();
  buildWithinOptions($('#filter-within'));
  optionList($('#filter-start-period'),metadata.periods,metadata.periods[0]);
  optionList($('#filter-end-period'),metadata.periods,metadata.latest_period);
  optionList($('#filter-start-year'),metadata.addition_years,metadata.addition_years[0]);
  optionList($('#filter-end-year'),metadata.addition_years,metadata.addition_years.at(-1));
  statusOptionList($('#filter-status'),metadata.statuses,'operating');
  const nav=$('#dashboard-nav');nav.replaceChildren(...views.filter(([id])=>(id!=='summary'||metadata?.summary_available)&&(id!=='public'||typeof canPublish==='undefined'||canPublish)).map(([id,label])=>{const b=document.createElement('button');b.className='nav-button';b.textContent=label;b.dataset.view=id;b.onclick=()=>setView(id);return b;}));
  setView('overview');
  applyPendingFigure();
}

// "Within" for Country rankings and Activity by year: Global, regions (subregions indented), groups.
function buildWithinOptions(select){
  const geos=metadata.geographies||[],have=new Set(geos),countries=new Set(metadata.countries||[]),tree=metadata.region_tree||{},byName=(a,b)=>a.localeCompare(b);
  const globals=['Global','Global minus China','Global minus China and India'].filter(g=>have.has(g));
  const regional=new Set(Object.entries(tree).flatMap(([r,subs])=>[r,...subs]));
  const group=(label,items)=>{const g=document.createElement('optgroup');g.label=label;items.forEach(([value,text])=>g.append(new Option(text,value)));return g;};
  const regionItems=Object.keys(tree).filter(r=>have.has(r)).sort(byName).flatMap(r=>[[r,r],...(tree[r]||[]).filter(s=>have.has(s)).sort(byName).map(s=>[s,`\u2003${s}`])]);
  const groups=geos.filter(g=>!globals.includes(g)&&!regional.has(g)&&!countries.has(g)&&!g.includes(' — ')).sort(byName).map(g=>[g,g]);
  // Provinces and states: rank China's provinces or India's or the US's states (sub:<country>).
  const subs=[['China','China provinces'],['India','India states'],['United States','US states']].filter(([c])=>geos.some(g=>g.startsWith(`${c} — `))).map(([c,text])=>[`sub:${c}`,text]);
  select.replaceChildren(group('Global',globals.map(g=>[g,g])),...(regionItems.length?[group('Regions',regionItems)]:[]),...(groups.length?[group('Groups',groups)]:[]),...(subs.length?[group('Provinces and states',subs)]:[]));
  select.value='Global';
}
const filterIds=['filter-geography','filter-metric','filter-plant-type','filter-period','filter-period2','filter-activity-year','filter-activity-scope','filter-within','filter-permit-scope','filter-permit-show','filter-permit-layout','filter-permit-by','filter-compare-view','filter-status','filter-frequency','filter-capacity-unit','filter-start-period','filter-end-period','filter-start-year','filter-end-year','filter-util-show','filter-country','filter-retire-show','filter-age-split'];
function selectedGeographies(){return orderPlaces([...document.querySelectorAll('#multi-geography-options .region-list input:checked')].map(input=>input.value));}
function updateGeographySummary(){const selected=selectedGeographies();$('#multi-geography-summary').textContent=selected.length===1?selected[0]:`${selected.length} places selected`;}
function captureViewFilters(view){if(!metadata||!view)return;viewFilterState[view]=Object.fromEntries(filterIds.map(id=>[id,$(`#${id}`).value]));if(['half_totals','status_changes','status_today','additions_retirements','operating_history','utilisation','planned_retirements','age','permits','commitments'].includes(view)){viewGeographyState[view]=selectedGeographies();viewPlaceDragged[view]=placeOrderDragged();}}
function defaultViewFilters(view){return {'filter-geography':'Global','filter-metric':'capacity_mw','filter-plant-type':'All','filter-period':view==='country_compare'?(metadata.periods.includes('H2 2014')?'H2 2014':metadata.periods[0]):metadata.periods.at(-2)||metadata.latest_period,'filter-period2':metadata.latest_period,'filter-activity-year':(metadata.activity_periods||metadata.annual_periods).at(-1),'filter-activity-scope':'countries','filter-within':'Global','filter-permit-scope':'countries','filter-permit-show':'total','filter-permit-layout':'ranked','filter-permit-by':'year','filter-compare-view':'arrows','filter-status':view==='status_today'?(metadata.change_categories.includes('Proposed (new or revived)')?'Proposed (new or revived)':'Newly proposed'):['status_changes','changes_all'].includes(view)?'Retired':['status_all','country_compare'].includes(view)?'Active pipeline':'operating','filter-frequency':'annual','filter-capacity-unit':'gw','filter-start-period':['status_changes','status_today','changes_all'].includes(view)&&metadata.periods.includes('H1 2015')?'H1 2015':metadata.periods[0],'filter-end-period':metadata.latest_period,'filter-start-year':view==='changes_all'?String((metadata.annual_periods||[])[0]):view==='permits'?((metadata.permit_years||[]).includes('2005')?'2005':(metadata.permit_years||[])[0]):metadata.addition_years[0],'filter-end-year':view==='changes_all'?String((metadata.annual_periods||[]).at(String(metadata.latest_period).startsWith('H1')&&(metadata.annual_periods||[]).length>1?-2:-1)):view==='permits'?(metadata.permit_years||[]).at(-1):metadata.addition_years.at(-1)};}
function restoreViewFilters(view){const state=viewFilterState[view]||defaultViewFilters(view);filterIds.forEach(id=>{const select=$(`#${id}`),value=state[id];if(select&&(select.options?[...select.options].some(option=>option.value===value):value!=null))select.value=value;});}
function restoreGeographies(view){const saved=viewGeographyState[view]||(view==='permits'?['China','India']:['Global']);setPlaceOrder(saved,viewPlaceDragged[view]);const selected=new Set(saved);document.querySelectorAll('#multi-geography-options input').forEach(input=>input.checked=selected.has(input.value));refreshRegionPicker($('#multi-geography-options'));updateGeographySummary();}

function setView(view){
  captureViewFilters(activeView);
  activeView=view;document.querySelectorAll('.nav-button').forEach(b=>b.classList.toggle('active',b.dataset.view===view));
  const isTimeSeries=['half_totals','status_changes','status_today','status_all','changes_all'].includes(view);
  $('#status-filter-wrap').hidden=!['half_totals','status_changes','status_today','country_compare','status_rank','status_all','changes_all','age'].includes(view);
  $('#status-filter-label').textContent=['status_changes','status_today','changes_all'].includes(view)?'Change':'Status';
  const selector=$('#filter-status'),mode=['status_changes','status_today','changes_all'].includes(view)?'changes':'statuses',items=mode==='changes'?changeItems():metadata.statuses;
  if(selector.dataset.mode!==mode){(mode==='statuses'?statusOptionList:changeOptionList)(selector,items,mode==='changes'?'Retired':'operating');selector.dataset.mode=mode;}
  // Countries by changes is always annual and chosen by year (below), so it has no intervals or half-years.
  $('#frequency-filter-wrap').hidden=!isTimeSeries||view==='changes_all';
  $('#start-filter-wrap').hidden=!isTimeSeries||view==='changes_all';
  $('#end-filter-wrap').hidden=!isTimeSeries||view==='changes_all';
  const isYearView=['additions_retirements','operating_history','utilisation','planned_retirements','permits','changes_all'].includes(view);
  $('#start-year-filter-wrap').hidden=!isYearView;
  $('#end-year-filter-wrap').hidden=!isYearView;
  if(isYearView){
    const yearMode=view==='planned_retirements'?'planned':view==='permits'?'permit':view==='changes_all'?'change':'actual',years=yearMode==='planned'?metadata.planned_years:yearMode==='permit'?(metadata.permit_years||[]):yearMode==='change'?(metadata.annual_periods||[]).map(String):metadata.addition_years;
    if($('#filter-start-year').dataset.mode!==yearMode){optionList($('#filter-start-year'),years,years[0]);optionList($('#filter-end-year'),years,years.at(-1));$('#filter-start-year').dataset.mode=yearMode;
      // Countries by changes on a mid-year release: the latest year holds only its first half.
      if(yearMode==='change'&&String(metadata.latest_period).startsWith('H1'))[$('#filter-start-year'),$('#filter-end-year')].forEach(s=>{const o=[...s.options].find(x=>x.value===String(metadata.latest_period).slice(-4));if(o)o.textContent=`${o.value} (first half only)`;});}
  }
  $('#period2-filter-wrap').hidden=!['country_compare','status_rank'].includes(view);$('#compare-view-filter-wrap').hidden=view!=='country_compare';
  // Countries by status / by changes: Show (number of countries, cumulative, heatmap) sits with the
  // filters, so it's seen; the page keeps the choice per view.
  {const wrap=$('#country-show-filter-wrap'),on=['status_all','changes_all'].includes(view);wrap.hidden=!on;
    if(on){const sel=$('#filter-country-show'),items=[['count','Number of countries'],...(view==='changes_all'?[['cumulative','Cumulative countries']]:[]),['heatmap','Heatmap by country']];
      sel.replaceChildren(...items.map(([v,t])=>new Option(t,v)));sel.value=items.some(([v])=>v===countryShow[view])?countryShow[view]:'count';}}
  const isMultiRegion=['half_totals','status_changes','status_today','additions_retirements','operating_history','utilisation','planned_retirements','age','commitments'].includes(view);
  $('#multi-geography-wrap').hidden=!isMultiRegion;
  $('#permit-scope-filter-wrap').hidden=view!=='permits';$('#measures-filter-wrap').hidden=view!=='additions_retirements';$('#permit-show-filter-wrap').hidden=view!=='permits';
  $('#metric-filter-wrap').hidden=['commitments','utilisation','profile','units','summary','public','overview'].includes(view);$('#country-filter-wrap').hidden=view!=='profile';if(view==='profile')fillProfileCountries();$('#util-show-filter-wrap').hidden=view!=='utilisation';$('#commit-show-filter-wrap').hidden=view!=='commitments';syncCommitFilters(view);
  $('#geography-filter-wrap').hidden=isMultiRegion||['country_compare','status_rank','activity','status_all','changes_all','permits','profile','summary','public','overview'].includes(view);
  $('#period-filter-label').textContent=['country_compare','status_rank'].includes(view)?'Period 1':'Period';
  $('#period-filter-wrap').hidden=['overview','profile','half_totals','status_changes','status_today','status_all','changes_all','additions_retirements','operating_history','utilisation','planned_retirements','age','permits','commitments'].includes(view);
  $('#period-filter-wrap').hidden=$('#period-filter-wrap').hidden||view==='activity'||view==='units'||view==='summary'||view==='public';
  $('#activity-year-filter-wrap').hidden=view!=='activity';
  $('#activity-scope-filter-wrap').hidden=view!=='activity';if($('#activity-cats-wrap'))$('#activity-cats-wrap').hidden=view!=='activity';
  restoreViewFilters(view);
  syncWithinFilter(view);
  // Countries by status / by changes pick several statuses from a checklist instead of the Status select.
  if(COUNTRY_VIEWS.includes(view)){$('#status-filter-wrap').hidden=true;$('#country-status-wrap').hidden=false;fillCountryPicker();}else if($('#country-status-wrap'))$('#country-status-wrap').hidden=true;
  if(isMultiRegion)restoreGeographies(view);
  $('#permit-layout-filter-wrap').hidden=view!=='permits'||['countries','china','india'].includes($('#filter-permit-scope').value);syncPermitBy(view);
  document.querySelector('.visual-grid').classList.toggle('time-series-layout',isTimeSeries||['additions_retirements','operating_history','utilisation','planned_retirements','age','permits','commitments'].includes(view));
  document.querySelector('.visual-grid').classList.toggle('country-compare-layout',view==='country_compare');document.querySelector('.visual-grid').classList.toggle('profile-layout',view==='profile');
  document.querySelector('.visual-grid').classList.toggle('status-rank-layout',view==='status_rank');
  document.querySelector('.visual-grid').classList.toggle('activity-layout',view==='activity');
  document.querySelector('.visual-grid').classList.toggle('units-layout',view==='units'||view==='summary'||view==='public');
  document.querySelector('.visual-grid').classList.toggle('status-all-layout',['status_all','changes_all'].includes(view));
  updateTimeSeriesControls();
  const [title]=views.filter(v=>v[0]===view).map(v=>v[1]);$('#view-intro').innerHTML=`<h2>${title}</h2><p>${descriptions[view]}</p>`;syncCompareControls(view,metadata,renderView);renderView();}

function updateTimeSeriesControls(){
  $('#unit-filter-wrap').hidden=!['half_totals','status_changes','status_today','additions_retirements','operating_history','planned_retirements','country_compare','status_rank','activity','age','status_all','changes_all','permits','commitments'].includes(activeView)||($('#filter-metric').value!=='capacity_mw'&&activeView!=='commitments');
  // Planned retirements: Show "Retirements by year" or "Capacity remaining" (capacity only, all plant types).
  const remaining=activeView==='planned_retirements'&&$('#filter-retire-show').value!=='yearly';
  $('#retire-show-filter-wrap').hidden=activeView!=='planned_retirements';
  $('#age-split-filter-wrap').hidden=activeView!=='age';
  if(activeView==='planned_retirements'){$('#metric-filter-wrap').hidden=remaining;$('#plant-type-filter-wrap').hidden=remaining;if(remaining)$('#unit-filter-wrap').hidden=$('#filter-retire-show').value==='remaining_share';}
}
['#filter-geography','#filter-metric','#filter-plant-type','#filter-period','#filter-period2','#filter-activity-year','#filter-activity-scope','#filter-within','#filter-permit-scope','#filter-permit-show','#filter-permit-layout','#filter-permit-by','#filter-compare-view','#filter-commit-show','#filter-commit-values','#filter-commit-us','#filter-commit-construction','#filter-commit-other','#filter-status','#filter-frequency','#filter-capacity-unit','#filter-start-period','#filter-end-period','#filter-start-year','#filter-end-year','#filter-util-show','#filter-country','#filter-retire-show','#filter-age-split'].forEach(id=>$(id).addEventListener('change',()=>{updateTimeSeriesControls();renderView();}));
$('#multi-geography-options').addEventListener('change',event=>{const selected=selectedGeographies();const max=MAX_REGIONS;if(selected.length>max){event.target.checked=false;alert(`Choose up to ${max} places.`);return;}if(!selected.length){event.target.checked=true;return;}updateGeographySummary();renderView();});

// Change categories with the combined ones (Proposed (new or revived), …) first.
function changeItems(){const all=metadata.change_categories||[];return [...COMBINED_CHANGES.filter(c=>all.includes(c)),...all.filter(c=>!COMBINED_CHANGES.includes(c))];}
// Additions & retirements: the measures ticked in Show (at least one stays ticked).
function chosenMeasures(){const m=[...document.querySelectorAll('#measures-filter-wrap input:checked')].map(i=>i.value);return m.length?m:['Added','Retired','Net change'];}
document.querySelector('#measures-filter-wrap')?.addEventListener('change',e=>{if(!document.querySelector('#measures-filter-wrap input:checked')){e.target.checked=true;return;}renderView();});
// Activity by year: which status changes count, from a checklist. Opens on the usual eight; any
// change category can be added (the combined "Proposed (new or revived)" is left out so nothing counts twice).
// Activity by year: the single changes listed in the picker, and the default set — the two combined
// proposal and construction changes plus Permitted, Started operating, Cancelled and Retired (six legend entries). A dashboard built before
// the combined changes existed falls back to the single changes.
const ACTIVITY_SINGLES=['Newly proposed','Re-proposed','Permitted','Started construction','Resumed construction','Started operating','Retired','Shelved','Cancelled'];
const ACTIVITY_COMBINED_DEFAULT=['Proposed (new or revived)','Construction (started or resumed)','Permitted','Started operating','Cancelled','Retired'];
function activityDefault(){const all=metadata?.change_categories||[];return ['Proposed (new or revived)','Construction (started or resumed)'].every(c=>all.includes(c))?ACTIVITY_COMBINED_DEFAULT.filter(c=>c==='Permitted'||all.includes(c)):ACTIVITY_SINGLES.filter(c=>c!=='Shelved');}
let activityCats=null; // null = the default set
// A shared figure opened from a snapshot link (internal site), and the data behind the last figure drawn.
let figureSnapshot=null,lastDraw=null;
const restOfWorld={}; // view -> Rest of world shown (figure Options)
const countryShow={},heatPick={}; // Countries by status / by changes: 'count' | 'cumulative' | 'heatmap', and the heatmap's status (figure Options)
let activityOrdered=false; // the changes were dragged into a custom order (the chart keeps it)
setStatusRank(schemeRank);
const escText=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function buildActivityPicker(){
  if($('#activity-cats-wrap'))return;
  const w=document.createElement('div');w.id='activity-cats-wrap';w.className='multi-region-picker multi-status-picker';w.hidden=activeView!=='activity';
  w.innerHTML='<span>Changes</span><details><summary id="activity-cats-summary">Changes</summary><div id="activity-cats-options" class="region-checkboxes"></div></details>';
  $('#activity-scope-filter-wrap').after(w);
  w.addEventListener('change',e=>{const v=e.target?.value;
    if(e.target?.checked&&v){const clash=CHANGE_PARTS[v]||Object.keys(CHANGE_PARTS).filter(k=>CHANGE_PARTS[k].includes(v));w.querySelectorAll('.status-list input').forEach(i=>{if(clash.includes(i.value))i.checked=false;});}
    const picked=[...w.querySelectorAll('.status-list input:checked')].map(i=>i.value),chosen=activityOrdered?keepOrder(activityCats||activityDefault(),picked):picked;
    setActivityCats(chosen);renderView();});
  w.addEventListener('click',e=>{if(e.target.closest('.activity-default')){activityCats=null;activityOrdered=false;fillActivityPicker();renderView();}
    if(e.target.closest('.activity-clear')){activityCats=[];activityOrdered=false;fillActivityPicker();renderView();}});
  // Close on a click or tap outside, or Escape, like the other pickers.
  const details=w.querySelector('details');
  document.addEventListener('pointerdown',e=>{if(details.open&&!w.contains(e.target))details.open=false;});
  w.addEventListener('keydown',e=>{if(e.key==='Escape'&&details.open){details.open=false;details.querySelector('summary')?.focus();}});
}
// Countries by status / by changes: several statuses (or changes) at once, one line each (up to nine).
const COUNTRY_VIEWS=['status_all','changes_all'],countryPicks={}; // view -> chosen status values
function buildCountryPicker(){
  if($('#country-status-wrap'))return;
  const w=document.createElement('div');w.id='country-status-wrap';w.className='multi-region-picker multi-status-picker';w.hidden=true;
  w.innerHTML='<span id="country-status-label">Statuses</span><details><summary id="country-status-summary">Statuses</summary><div id="country-status-options" class="region-checkboxes"></div></details>';
  $('#status-filter-wrap').after(w);
  w.addEventListener('change',e=>{const chosen=[...w.querySelectorAll('.status-list input:checked')].map(i=>i.value);
    if(chosen.length>9){e.target.checked=false;alert('Choose up to nine.');return;}
    countryPicks[activeView]=keepOrder(countryPicks[activeView],chosen);syncCountrySummary();renderCountryChips();renderView();});
  w.addEventListener('click',e=>{if(e.target.closest('.country-clear')){countryPicks[activeView]=[];fillCountryPicker();renderView();}});
  const details=w.querySelector('details');
  document.addEventListener('pointerdown',e=>{if(details.open&&!w.contains(e.target))details.open=false;});
  w.addEventListener('keydown',e=>{if(e.key==='Escape'&&details.open){details.open=false;details.querySelector('summary')?.focus();}});
}
function fillCountryPicker(){
  const box=$('#country-status-options');if(!box)return;
  const options=[...$('#filter-status').options].filter(o=>!o.disabled&&o.value);
  const chosen=countryPicks[activeView]??=[$('#filter-status').value];
  $('#country-status-label').textContent=activeView==='changes_all'?'Changes':'Statuses';
  const row=o=>`<label><input type="checkbox" value="${escText(o.value)}"${chosen.includes(o.value)?' checked':''}> ${escText(o.textContent)}</label>`;
  // Grouped like the Status menu: combined statuses (or changes) first.
  const groups=[...$('#filter-status').children].map(g=>g.tagName==='OPTGROUP'?[g.label,[...g.children].filter(o=>options.includes(o))]:['',[g].filter(o=>options.includes(o))]).filter(([,l])=>l.length);
  box.innerHTML='<div class="region-picker-head"><div class="region-chips" hidden></div></div><div class="status-list">'+groups.map(([t,l])=>t?`<div class="region-group"><div class="region-group-title">${escText(t)}</div>${l.map(row).join('')}</div>`:l.map(row).join('')).join('')+'</div><div class="activity-actions"><button type="button" class="country-clear link-button activity-clear">Clear all</button></div>';
  syncCountrySummary();renderCountryChips();
}
function renderCountryChips(){const list=countryPicks[activeView]||[],label=v=>[...$('#filter-status').options].find(o=>o.value===v)?.textContent||v;
  orderChips($('#country-status-options .region-chips'),list,{label,onOrder:l=>{countryPicks[activeView]=l;renderCountryChips();renderView();},onRemove:n=>{countryPicks[activeView]=list.filter(v=>v!==n);fillCountryPicker();renderView();}});}
function syncCountrySummary(){const s=$('#country-status-summary');if(!s)return;const chosen=countryPicks[activeView]||[],noun=activeView==='changes_all'?'change':'status',plural=activeView==='changes_all'?'changes':'statuses';
  const label=v=>[...$('#filter-status').options].find(o=>o.value===v)?.textContent||v;
  s.textContent=!chosen.length?'None selected':chosen.length===1?label(chosen[0]):`${chosen.length} ${plural}`;}
function fillActivityPicker(){
  const box=$('#activity-cats-options');if(!box)return;
  const all=metadata.change_categories||[],combined=COMBINED_CHANGES.filter(c=>all.includes(c));
  const singles=ACTIVITY_SINGLES.filter(c=>all.includes(c)||c==='Permitted'),extra=all.filter(c=>!ACTIVITY_SINGLES.includes(c)&&!COMBINED_CHANGES.includes(c)&&c!=='No change'&&!String(c).startsWith('['));
  const chosen=activityCats||activityDefault(),row=c=>`<label><input type="checkbox" value="${escText(c)}"${chosen.includes(c)?' checked':''}> ${escText(c)}</label>`;
  // Combined changes first; a combined change and its parts can't both count, so picking one clears the other.
  box.innerHTML='<div class="region-picker-head"><div class="region-chips" hidden></div></div><div class="status-list">'+(combined.length?`<div class="region-group"><div class="region-group-title">Combined changes</div>${combined.map(row).join('')}</div><div class="region-group"><div class="region-group-title">Changes</div>`:'')+changeMenuOrder([...singles,...extra]).map(row).join('')+(combined.length?'</div>':'')+'</div><div class="activity-actions"><button type="button" class="activity-default link-button">Default changes</button><button type="button" class="activity-clear link-button">Clear all</button></div>';
  syncActivitySummary();renderActivityChips();
}
// The default set, in its default order, is stored as null (so shared links keep "Default").
function setActivityCats(list){const d=activityDefault();activityCats=!list.length?[]:!activityOrdered&&list.length===d.length&&d.every(c=>list.includes(c))?null:list;syncActivitySummary();renderActivityChips();}
// Until dragged, the chips show the chart's own (pipeline) order.
function renderActivityChips(){const chosen=activityCats||activityDefault(),list=activityOrdered?chosen:chosen.map((c,i)=>[c,i]).sort((a,b)=>schemeRank('changes',a[0])-schemeRank('changes',b[0])||a[1]-b[1]).map(([c])=>c);
  orderChips($('#activity-cats-options .region-chips'),list,{onOrder:l=>{activityOrdered=true;setActivityCats(l);renderView();},onRemove:n=>{setActivityCats(list.filter(c=>c!==n));const i=[...document.querySelectorAll('#activity-cats-options .status-list input')].find(x=>x.value===n);if(i)i.checked=false;renderView();}});}
function syncActivitySummary(){const s=$('#activity-cats-summary');if(!s)return;const n=(activityCats||activityDefault()).length;s.textContent=!activityCats?`Default (${n} changes)`:n?`${n} change${n===1?'':'s'}`:'None selected';}
// Closure commitments: Values applies to Today's fleet; the US pledge checkbox appears only while the
// tracker has US phaseout pledges (it goes away by itself if they leave the data).
function syncCommitFilters(view=activeView){const on=view==='commitments';$('#commit-values-filter-wrap').hidden=!on||$('#filter-commit-show').value!=='today';$('#commit-us-filter-wrap').hidden=!on||!metadata?.us_phaseout;$('#commit-construction-filter-wrap').hidden=!on;{const g=on?selectedGeographies():[];$('#commit-other-filter-wrap').hidden=!(g.includes('Global')&&g.length>1);}$('#plant-type-filter-wrap').hidden=on||['utilisation','profile','summary','public','overview'].includes(view);}
$('#filter-commit-show').addEventListener('change',()=>syncCommitFilters());
$('#filter-country-show').addEventListener('change',e=>{countryShow[activeView]=e.target.value;renderView();});
// Permits: Ranking or Over time applies to provinces and states.
$('#filter-permit-scope').addEventListener('change',()=>{if(activeView==='permits')$('#permit-layout-filter-wrap').hidden=['countries','china','india'].includes($('#filter-permit-scope').value);syncPermitBy();});
// Permits by year, quarter or month: only over time (China and India, or provinces and states over
// time). Choosing months or quarters narrows a long range to the last two or five years, which can
// be widened again.
function syncPermitBy(view=activeView){$('#permit-by-filter-wrap').hidden=view!=='permits'||(['china_provinces','india_states'].includes($('#filter-permit-scope').value)&&$('#filter-permit-layout').value!=='time');}
$('#filter-permit-layout').addEventListener('change',()=>syncPermitBy());
$('#filter-permit-by').addEventListener('change',()=>{const by=$('#filter-permit-by').value,s=$('#filter-start-year'),e=Number($('#filter-end-year').value),keep=by==='month'?2:by==='quarter'?5:0;
  if(keep&&e&&Number(s.value)<e-keep+1&&[...s.options].some(o=>Number(o.value)===e-keep+1)){s.value=String(e-keep+1);s.dispatchEvent(new Event('change'));}});
// Within applies to Country rankings, and to Activity by year when it lists countries.
function syncWithinFilter(view=activeView){$('#within-filter-wrap').hidden=!(view==='status_rank'||(view==='activity'&&$('#filter-activity-scope').value==='countries'));}
$('#filter-activity-scope').addEventListener('change',()=>syncWithinFilter());
// On Activity by year, a province or state choice in Within is the same as View by: switch to it.
$('#filter-within').addEventListener('change',event=>{const v=$('#filter-within').value;if(activeView!=='activity'||!v.startsWith('sub:'))return;
  const scope={'sub:China':'china_provinces','sub:India':'india_states','sub:United States':'us_states'}[v];if(!scope)return;
  $('#filter-within').value='Global';$('#filter-activity-scope').value=scope;syncWithinFilter();renderView();});
async function renderView(){
  if(!metadata)return;if(activeView==='commitments')syncCommitFilters();
  if(COUNTRY_VIEWS.includes(activeView)&&!(countryPicks[activeView]||[]).length){++latestRender;lastViewData=null;$('#download-view').disabled=true;$('#summary-cards').replaceChildren();$('#table-panel').replaceChildren();$('#chart-panel').hidden=false;$('#chart-panel').innerHTML=`<div class="empty-state">Choose at least one ${activeView==='changes_all'?'change':'status'}.</div>`;return;}
  if(activeView==='activity'&&activityCats&&!activityCats.length){++latestRender;lastViewData=null;$('#download-view').disabled=true;$('#summary-cards').replaceChildren();$('#table-panel').replaceChildren();$('#chart-panel').hidden=false;$('#chart-panel').innerHTML='<div class="empty-state">Choose at least one change in Changes.</div>';return;}
  const token=++latestRender;const params={...(activeView==='summary'?summaryParams():{}),...(activeView==='public'?publicParams():{}),view:activeView,geography:['additions_retirements','operating_history','planned_retirements','age'].includes(activeView)?selectedGeographies()[0]:$('#filter-geography').value,geographies:['half_totals','status_changes','status_today','additions_retirements','operating_history','utilisation','planned_retirements','age','permits','commitments'].includes(activeView)?selectedGeographies():[$('#filter-geography').value],util_show:$('#filter-util-show').value,retire_show:$('#filter-retire-show').value,age_split:$('#filter-age-split').value,country:$('#filter-country').value,permit_scope:$('#filter-permit-scope').value,permit_show:$('#filter-permit-show').value,permit_layout:$('#filter-permit-layout').value,permit_by:$('#filter-permit-by').value,rest_of_world:!!restOfWorld[activeView],activity_categories:activeView==='activity'?(activityCats||activityDefault()):undefined,statuses:COUNTRY_VIEWS.includes(activeView)?countryPicks[activeView]:undefined,commit_show:$('#filter-commit-show').value,count_us_phaseout:$('#filter-commit-us').checked,include_construction:$('#filter-commit-construction').checked,commit_other:!$('#commit-other-filter-wrap').hidden&&$('#filter-commit-other').checked,measures:chosenMeasures(),metric:$('#filter-metric').value,plant_type:$('#filter-plant-type').value,period:$('#filter-period').value,period2:$('#filter-period2').value,activity_year:$('#filter-activity-year').value,activity_scope:$('#filter-activity-scope').value,within:$('#filter-within').value,status:$('#filter-status').value,frequency:$('#filter-frequency').value,capacity_unit:$('#filter-capacity-unit').value,start_period:$('#filter-start-period').value,end_period:$('#filter-end-period').value,start_year:$('#filter-start-year').value,end_year:$('#filter-end-year').value};
  // Shared figure (snapshot link): the figure's own data, saved with the link, draws it without the
  // calculation engine. Any change that needs new numbers loads the full dashboard instead.
  if(figureSnapshot){if(!figureSnapshot.ready)return;const key=JSON.stringify(params);
    if(activeView===figureSnapshot.view&&(figureSnapshot.first||key===figureSnapshot.key)){figureSnapshot.first=false;figureSnapshot.key=key;lastDraw={view:activeView,params,data:figureSnapshot.data};draw(JSON.parse(JSON.stringify(figureSnapshot.data)));return;}
    lastViewData=null;$('#download-view').disabled=true;$('#summary-cards').replaceChildren();$('#table-panel').replaceChildren();$('#chart-panel').hidden=false;
    $('#chart-panel').innerHTML='<div class="empty-state">This is a shared figure: its text, colours and options can be edited here, but changing the data needs the full dashboard. <button type="button" class="units-more snapshot-full">Load the full dashboard</button></div>';
    $('#chart-panel .snapshot-full').onclick=()=>openFullFromSnapshot();return;}
  $('#chart-panel').innerHTML='<div class="empty-state">Calculating view…</div>';$('#table-panel').innerHTML='';
  const data=await compareQuery(params,query);if(token!==latestRender||!data)return;lastDraw={view:activeView,params,data};draw(data);
}

// Permits: China and India in fixed colours on every view (together, alone, cards).
function permitColours(names){const fixed={China:'#016B83',India:'#FE4F2D'},base=seriesColors(names);return Object.fromEntries(names.map(n=>[n,fixed[n]||base[n]]));}
function draw(data){
  lastViewData=data;
  document.getElementById('overview-head')?.remove();document.getElementById('overview-extra')?.remove();
  if(data.chartType==='units'){drawUnits(data);return;}
  if(data.chartType==='summary'){drawSummary(data);return;}
  if(data.chartType==='public'){drawPublic(data);return;}
  if(data.chartType==='overview'){lastViewData=data;drawOverview(data);return;}
  // The internal site disables Download CSV while a view is calculating; re-enable it once there are rows.
  $('#download-view').disabled=!data?.rows?.length;
  if(data.error){$('#summary-cards').replaceChildren();$('#chart-panel').innerHTML=`<div class="empty-state">${data.error}</div>`;$('#table-panel').innerHTML='';return;}
  drawCards(data);
  drawBars(data);
  // The country profile has no table: its figures and key numbers are the page.
  $('#table-panel').hidden=data.chartType==='profile';
  drawTable(data.columns||[],data.rows||[]);
}
// Summary cards: a name (with its chart colour where it has one), the figure, and what it measures.
// Multi-series views build theirs from the chart data so they match the figure exactly.
function drawCards(data){
  const box=$('#summary-cards');box.replaceChildren();
  // Swatches take the colours the chart actually drew, updated on every redraw (e.g. Line ↔ Bar).
  if(!drawCards.wired){drawCards.wired=true;$('#chart-panel').addEventListener('gem:colors',e=>{document.querySelectorAll('#summary-cards i[data-series]').forEach(i=>{const c=e.detail[i.dataset.series];if(c)i.style.background=c;});});}
  const rows=data.chart||[],series=data.series||[];let cards;
  if(data.compare?.mode==='grid')cards=[];
  else if(data.chartType==='multi-line'&&rows.length&&series.length){
    const spec=chartSpec(data),span=spanLabel(rows),unit=rows[0].unit||'';
    const signed=v=>`${v>0?'+':v<0?'−':''}${formatValue(Math.abs(v))}${unit?` ${unit}`:''}`;
    if(spec.measureOf){
      // Region panels: each region's net change over the span.
      const geos=[...new Set(series.map(s=>spec.measureOf[s].geo))],colors=seriesColors(geos);
      cards=geos.map(g=>({label:g,series:g,color:colors[g],value:signed(rows.reduce((t,r)=>t+(Number(r.values[`${g} · Net change`])||0),0)),detail:`Net change, ${span}`}));
    }else if(['half_totals','status_changes'].includes(activeView)){
      // Percent change from the first to the last period. Retirements are compared by size, so
      // "up" means more retirements whichever way the chart draws them.
      const colors=seriesColors(series,spec.colorScheme),ret=spec.retirementSeries==='all'?series:Array.isArray(spec.retirementSeries)?spec.retirementSeries:[];
      cards=series.map(s=>{let a=Number(rows[0].values[s])||0,b=Number(rows.at(-1).values[s])||0;if(ret.includes(s)){a=Math.abs(a);b=Math.abs(b);}
        const pct=a?(b-a)/Math.abs(a):null,value=pct===null?'—':Math.abs(pct)<0.0005?'No change':`${pct>0?'Up':'Down'} ${(Math.abs(pct)*100).toFixed(1)}%`;
        return {label:s,series:s,color:colors[s],value,detail:`Change, ${span}`};});
    }else{
      const colors=seriesColors(series,spec.colorScheme);
      cards=(data.cards||[]).map(c=>{const [head,...rest]=String(c.label).split(' · ');return {label:head,series:head,color:colors[head],value:c.value,detail:rest.length?capFirst(rest.join(' · ')):''};});
    }
  }else{
    // Permits by region: swatches in the regions' chart colours.
    const colors=data.chartType==='permits'&&!['china_provinces','india_states'].includes(data.permitScope)&&data.permitShow!=='status'?permitColours(series):{};
    cards=(data.cards||[]).map(c=>{const [head,...rest]=String(c.label).split(' · ');return {label:head,series:colors[head]?head:undefined,color:colors[head],value:c.value,detail:rest.length?capFirst(rest.join(' · ')):''};});
  }
  cards.forEach(c=>{const d=document.createElement('div');d.className='summary-card';const small=document.createElement('small');
    if(c.color){const i=document.createElement('i');i.style.background=c.color;if(c.series)i.dataset.series=c.series;small.append(i);}
    small.append(c.label);const strong=document.createElement('strong');strong.textContent=c.value;d.append(small,strong);
    if(c.detail){const span=document.createElement('span');span.textContent=c.detail;d.append(span);}box.append(d);});
}
function capFirst(value){const s=String(value??'');return s?s.charAt(0).toUpperCase()+s.slice(1):s;}
function sentence(value){const s=String(value??'').trim();return s?s.charAt(0).toUpperCase()+s.slice(1).toLowerCase():'';}
function spanLabel(rows){if(!rows.length)return '';const a=String(rows[0].label),b=String(rows.at(-1).label);return a===b?a:`${a}–${b}`;}
function tooltipTable(title,items,unit,decimals){const swatch=c=>String(c).startsWith('hatch:')?`repeating-linear-gradient(45deg,${String(c).slice(6)} 0 2px,#fff 2px 4px)`:c;return `<strong>${title}</strong>`+items.map(item=>`<div class="tip-row"><i style="background:${swatch(item.color)}"></i><span>${item.name}</span><b>${decimals!=null?new Intl.NumberFormat('en-US',{minimumFractionDigits:decimals,maximumFractionDigits:decimals}).format(Number(item.value)||0):formatValue(item.value)}${unit?` ${unit}`:''}</b></div>`).join('');}
// GCPT releases are named by month: H1 data is the July release, H2 data the following January release.
function releaseLabel(period){const m=/^H([12]) (\d{4})$/.exec(String(period));return m?(m[1]==='1'?`July ${m[2]}`:`January ${Number(m[2])+1}`):period;}
// Stacking or summing regions is only valid when the pieces don't overlap. Selected regions that
// are completely separate stack as they are. When one region sits inside another (China inside
// BRICS inside Global), the larger one is shown as a remainder, e.g. "Global excluding BRICS",
// calculated by subtraction, so the stack still adds up to the outermost total without double
// counting. Partial overlaps (Asia and BRICS) cannot be split this way and stay blocked.
function listJoin(items){return items.length<2?items.join(''):`${items.slice(0,-1).join(', ')} and ${items.at(-1)}`;}
function regionStructure(geos,rows){
  if(geos.length<2)return {blocked:'',stack:null};
  if(!metadata.geography_members)return {blocked:'Stacked and combined bars are unavailable because region coverage could not be checked for this data.',stack:null};
  return partitionStructure(geos,rows,metadata.geography_members,'regions');
}
// Combined statuses and derived change categories contain basic ones, so they nest like regions.
const STATUS_PARTS={'Operating + Mothballed':['operating','mothballed'],'Pre-construction':['announced','pre-permit','permitted'],'Active pipeline':['announced','pre-permit','permitted','construction'],'Shelved + Cancelled':['shelved','cancelled']};
const CHANGE_PARTS={'Proposed (new or revived)':['Newly proposed','Re-proposed'],'Construction (started or resumed)':['Started construction','Resumed construction'],'Shelved + Cancelled':['Shelved','Cancelled']};
// Statuses and change categories in lower case, so groups ("Proposed (new or revived)") match their parts ("Newly proposed").
function statusMembers(compare){return Object.fromEntries(compare.statuses.map((s,j)=>[compare.names[j],(STATUS_PARTS[s]||CHANGE_PARTS[s]||[s]).map(x=>String(x).toLowerCase())]));}
function partitionStructure(geos,rows,members,things){
  if(geos.length<2)return {blocked:'',stack:null};
  const sets=geos.map(g=>new Set(members[g]||[])),parent=geos.map(()=>-1);
  for(let a=0;a<geos.length;a++)for(let b=a+1;b<geos.length;b++){
    let shared=0;for(const x of sets[b])if(sets[a].has(x))shared++;
    if(!shared)continue;
    const aInB=shared===sets[a].size,bInA=shared===sets[b].size;
    if(aInB&&bInA)return {blocked:`Stacked and combined bars are unavailable because ${geos[a]} and ${geos[b]} cover the same ${things==='regions'?'countries':'plants'}.`,stack:null};
    if(!aInB&&!bInA)return {blocked:`Stacked and combined bars are unavailable because ${geos[a]} and ${geos[b]} partly overlap, so they can't be split without double counting.`,stack:null};
  }
  // Each region's parent is the smallest selected region that contains it.
  geos.forEach((_,a)=>{geos.forEach((_,b)=>{if(a===b||sets[a].size>=sets[b].size)return;for(const x of sets[a])if(!sets[b].has(x))return;if(parent[a]<0||sets[b].size<sets[parent[a]].size)parent[a]=b;});});
  if(parent.every(p=>p<0))return {blocked:'',stack:null};
  const children=geos.map((_,b)=>geos.filter((_,a)=>parent[a]===b));
  const names=geos.map((g,b)=>children[b].length?`${g} excluding ${listJoin(children[b])}`:g);
  let order=geos.map((_,i)=>i).sort((x,y)=>sets[x].size-sets[y].size);
  const derived=rows.map(r=>({...r,values:Object.fromEntries(order.map(b=>[names[b],(Number(r.values[geos[b]])||0)-children[b].reduce((t,c)=>t+(Number(r.values[c])||0),0)]))}));
  // A remainder that is zero in every period (a group fully covered by its selected parts) is dropped.
  const empty=new Set(order.filter(b=>children[b].length&&derived.every(r=>Math.abs(r.values[names[b]])<1e-9)));
  if(empty.size){order=order.filter(b=>!empty.has(b));derived.forEach(r=>empty.forEach(b=>delete r.values[names[b]]));}
  const parents=order.filter(b=>children[b].length).map(b=>geos[b]);
  return {blocked:'',stack:{series:order.map(b=>names[b]),base:order.map(b=>geos[b]),rows:derived,parents,note:parents.length?`${listJoin(parents.map(g=>`“${names[geos.indexOf(g)]}”`))} ${parents.length>1?'are':'is'} calculated by subtracting the selected ${things} within ${parents.length>1?'them':'it'}.`:''}};
}
function chartSpec(data){
  const type=data.chartType,rows=data.chart||[],series=data.series||[],view=activeView;
  const metric=$('#filter-metric').value,noun={capacity_mw:'capacity',units:'units',power_stations:'power stations'}[metric];
  const unit=rows[0]?.unit||(metric==='capacity_mw'?'MW':noun);
  const statusText=sentence($('#filter-status').value),plantType=$('#filter-plant-type').value,plantText=plantType==='All'?'All plant types':`${plantType} plants only`;
  // Where the Places picker is in use (not the single Region select), its first place names the figure.
  const geos=selectedGeographies(),geo=$('#multi-geography-wrap')&&!$('#multi-geography-wrap').hidden&&geos.length?geos[0]:$('#filter-geography').value,annual=$('#filter-frequency').value==='annual',span=spanLabel(rows);
  const p1=$('#filter-period').value,p2=$('#filter-period2').value,within=(w=>w.startsWith('sub:')?w.slice(4):w)($('#filter-within')?.value||'Global');
  const base={rows,series,unit,markers:data.markers||[],filename:`gcpt-${view.replaceAll('_','-')}-${metadata.latest_period.replace(' ','-').toLowerCase()}`};
  let spec,note='';
  if(type==='multi-line'){
    const isChange=view==='status_changes',grid=data.compare?.mode==='grid',plantSplit=data.compare?.mode==='plantTypes',byStatus=data.compare?.mode==='statuses'||grid,yearView=['additions_retirements','planned_retirements'].includes(view),measure=data.measure||'',measures=data.measures||[measure],measureOf=data.measureOf||null;
    const structure=measureOf||grid||plantSplit?{blocked:'',stack:null}:byStatus?partitionStructure(series,rows,statusMembers(data.compare),'statuses'):regionStructure(series,rows);
    // Retirement changes and cumulative retired capacity can optionally be drawn below zero in
    // the figure. This display choice never changes the underlying table values.
    const retired=yearView?(!measureOf&&['Retired','Planned retirement'].includes(measure)?'all':null):byStatus?series.filter(s=>s==='Retired'):($('#filter-status').value===(isChange?'Retired':'retired')?'all':null);
    // Status trends and Status changes comparing statuses (or changes) open as stacked bars.
    spec={...base,kind:'lines',timeSeries:true,parisOption:true,retirementSeries:retired,keepSeriesOrder:!!data.seriesOrdered,colorScheme:byStatus?(isChange?'changes':'statuses'):null,displayModes:true,stackBlocked:structure.blocked,stack:structure.stack,seriesNoun:byStatus?(isChange?'Changes':'Statuses'):'Regions',defaultMode:byStatus?'stacked':'line',editKey:`${view}:${byStatus?'statuses':'regions'}`,
      title:byStatus?(isChange?`Coal ${noun} by status change, by ${annual?'year':'half-year'}`:`Coal ${noun} by status`):(isChange?`${statusText} coal ${noun}, by ${annual?'year':'half-year'}`:`${statusText} coal ${noun}`),
      subtitle:[byStatus?data.compare.geography:'{series}',plantText,span,annual&&!isChange?'Annual (H2) values':''],
      tooltip:(i,p)=>{const summed=['stacked','combined','shares'].includes(p.displayMode),st=summed&&p.stackInfo,raw=p.rows?.[i]?.values||rows[i].values,names=(st?st.series:(p.series||series)).filter(s=>!p.activeSeries||p.activeSeries.includes(s));
        const magnitude=names.reduce((t,s)=>t+Math.abs(Number(raw[s])||0),0),src=p.percent?Object.fromEntries(names.map(s=>[s,magnitude?Math.abs(Number(raw[s])||0)/magnitude*100:0])):raw,tipUnit=p.percent?'%':unit;
        const items=names.map((s,j)=>({name:measureOf?measureOf[s].measure:s,value:src[s],color:p.colors[s]||(st&&p.baseColors?.[st.base[j]])||'#016B83'})).sort((a,b)=>measureOf?0:(Number(b.value)||0)-(Number(a.value)||0));const total=items.reduce((t,x)=>t+(Number(x.value)||0),0);
        return tooltipTable(rows[i].label,items,tipUnit)+(summed&&items.length>1?`<div class="tip-total">Total <b>${formatValue(total)} ${tipUnit}</b></div>`:'')+(st&&!p.percent?st.parents.map(g=>`<div class="tip-note">${g} in full: ${formatValue(rows[i].values[g])} ${unit}</div>`).join(''):'');}};
    if(isChange)note=annual?'Annual values compare H2 status to the previous H2.':'Half-yearly values compare each period with the one before.';
    if(plantSplit){
      // Grid vs captive for one region and one status: two series that add up to All plant types.
      spec={...spec,colors:{Captive:'#7F142A',Grid:'#CA4A50'},seriesNoun:'Plant types',defaultMode:'stacked',
        title:isChange?`${statusText} coal ${noun} by plant type, by ${annual?'year':'half-year'}`:`${statusText} coal ${noun} by plant type`,
        subtitle:[data.compare.geography,'Grid and captive plants',span,annual&&!isChange?'Annual (H2) values':'']};
    }
    if(grid){
      // Several statuses × several regions: one panel per region, stacked by status, with the key
      // across the top (click to hide a status). Where regions are nested (Global with China and
      // India), an option shows the larger one without the smaller ones, e.g. "Global excluding
      // China and India", using the same subtraction as the stacked regions view.
      const geosG=data.compare.geographies,byName={};let panels=data.panels||[],gridSeries=series,seriesBase=null,stackMsg='';
      // Nested statuses (Active pipeline with Announced, Operating + Mothballed with Operating, …)
      // are split exactly as in the single-region statuses chart, so no panel counts a plant twice:
      // the group becomes "Active pipeline excluding Announced", coloured like the group.
      const parts=panels.map(p=>partitionStructure(series,p.rows,statusMembers(data.compare),'statuses')),clash=parts.find(x=>x.blocked);
      if(clash)stackMsg=`${clash.blocked.replace('Stacked and combined bars are unavailable','These panels double-count')} Choose statuses that don’t overlap.`;
      else if(parts.some(x=>x.stack)){
        seriesBase={};parts.forEach(x=>x.stack?.series.forEach((n,j)=>{seriesBase[n]=x.stack.base[j];}));
        gridSeries=Object.keys(seriesBase).sort((x,y)=>series.indexOf(seriesBase[x])-series.indexOf(seriesBase[y]));
        panels=panels.map((p,k)=>({...p,rows:p.rows.map((r,i)=>({...r,values:Object.fromEntries(gridSeries.map(n=>[n,Number(parts[k].stack?.rows[i]?.values[n])||0]))}))}));
        const stNote=parts.find(x=>x.stack).stack.note;if(stNote)note=note?`${note} ${stNote}`:stNote;
      }
      gridSeries.forEach(n=>{byName[n]=regionStructure(geosG,rows.map((r,i)=>({...r,values:Object.fromEntries(geosG.map((g,k)=>[g,Number(panels[k]?.rows[i]?.values[n])||0]))})));});
      const sts=Object.values(byName),nameOf={};
      if(sts.length&&sts.every(st=>!st.blocked&&st.stack))sts.forEach(st=>st.stack.base.forEach((g,k)=>{nameOf[g]=st.stack.series[k];}));
      const parents=geosG.filter(g=>nameOf[g]&&nameOf[g]!==g);
      // Remainders ("Global excluding BRICS") come after the regions they are taken from: the rest last.
      const remOrder=[...geosG.filter(g=>!parents.includes(g)),...geosG.filter(g=>parents.includes(g))];
      const remainderPanels=parents.length?remOrder.filter(g=>nameOf[g]).map(g=>({title:nameOf[g],rows:rows.map((r,i)=>({label:r.label,unit:r.unit,values:Object.fromEntries(gridSeries.map(n=>[n,Number(byName[n].stack.rows[i]?.values[nameOf[g]])||0]))}))})):null;
      // Both: the regions as picked, then each larger region's remainder at the end (within the 9-panel cap).
      const remainderBoth=remainderPanels&&panels.length+parents.length<=9?[...panels,...parents.map(g=>remainderPanels.find(p=>p.title===nameOf[g])).filter(Boolean)]:null;
      const groupColors=seriesColors(series,isChange?'changes':'statuses');
      if(data.compare.plantTypes){
        // Grid vs captive across regions: Captive and Grid stacked in each region's panel.
        spec={...spec,colors:{Captive:'#7F142A',Grid:'#CA4A50'},title:isChange?`${statusText} coal ${noun} by plant type, by ${annual?'year':'half-year'}`:`${statusText} coal ${noun} by plant type`};
        stackMsg='';seriesBase=null;
      }
      spec={...spec,panels,series:gridSeries,seriesBase,stackBlocked:stackMsg,retirementSeries:gridSeries.filter(n=>n==='Retired'),colors:seriesBase?Object.fromEntries(gridSeries.map(n=>[n,groupColors[seriesBase[n]]])):spec.colors,remainderPanels,remainderBoth,remainderLabel:parents.length===1?`Show ${parents[0]} as`:'Show larger regions as',remainderExclLabel:parents.length===1?nameOf[parents[0]]:'Excluding their parts',forceGrid:true,noLegend:true,toggle:true,toggleKey:`${view}:grid`,
        subtitle:[geosG.length<=4?geosG.join(', '):`${geosG.length} regions`,data.compare.plantTypes?'Grid and captive plants':plantText,span,annual&&!isChange?'Annual (H2) values':'']};
      if(data.compare.plantTypes)spec.toggleKey=`${view}:plantgrid`;
      // Panels can swap (chart's Panels control): one panel per status or change, with the regions
      // side by side (or as lines) in each, in their region colours. Nothing is stacked, so nested
      // regions (Global and China) can sit together.
      else{const raw=data.panels||[];spec.swapLabel=`By ${isChange?'change':'status'}`;
        spec.swapped={panels:series.map(s=>({title:s,rows:rows.map((r,i)=>({label:r.label,unit:r.unit,values:Object.fromEntries(geosG.map((g,k)=>[g,Number(raw[k]?.rows[i]?.values[s])||0]))}))})),
          series:geosG,colors:seriesColors(geosG),colorScheme:null,seriesBase:null,toggleKey:`${view}:gridswap`,retirementSeries:null,remainderPanels:null,remainderBoth:null,stackBlocked:'',panelGrouped:true,swappedOn:true};}
    }
    if(yearView){
      // Additions & retirements and Planned retirements with several regions: one measure, regions as series.
      const what=measure==='Planned retirement'?'Planned coal retirements':measureOf?measuresTitle(data.measures,noun):measure==='Net change'?`Net change in coal ${noun}`:`Coal ${noun} ${measure.toLowerCase()}`;
      spec={...spec,timeSeries:view==='additions_retirements',defaultMode:'line',allowArea:true,parisOption:view==='additions_retirements',title:`${what}, ${span}`,subtitle:['{series}',plantText]};
      // Additions & retirements with several regions: one panel per region (added and retired bars,
      // net change line), with a one-line key in the first panel instead of a legend.
      if(measureOf){const geosM=[...new Set(series.map(s=>measureOf[s].geo))];spec={...spec,measureOf,forceGrid:true,noLegend:true,subtitle:[geosM.length<=4?geosM.join(', '):`${geosM.length} regions`,plantText]};}
      note='';
    }
  }else if(type==='operating-history'){
    // Operating capacity since 2000: opens as an area (one place filled, several stacked); the Paris
    // Agreement marker is an Options checkbox (on by default here).
    const structure=regionStructure(series,rows);
    const tip=(i,p)=>{const r=p.rows[i],names=(p.activeSeries||series).filter(s=>r.values[s]!=null);
      return tooltipTable(r.label,names.map(s=>({name:s,value:r.values[s],color:p.colors?.[s]||'#7F142A'})),unit);};
    spec={...base,kind:'lines',timeSeries:true,displayModes:true,defaultMode:'area',allowArea:true,parisOption:true,parisDefault:true,seriesNoun:'Places',colors:series.length===1?{[series[0]]:'#7F142A'}:undefined,
      stackBlocked:structure.blocked,stack:structure.stack,title:`Operating coal ${noun}, ${span}`,subtitle:['{series}',plantText],tooltip:tip};
    note='Operating includes mothballed capacity.';
  }else if(type==='utilisation'){
    // Capacity factor & emissions: a line per place. Years without Ember data leave a gap; hollow
    // points mark partial coverage (a group's countries without Ember data) and capacity factors
    // below 10%. Options can hide them; the footnote then lists those years instead.
    const uu=data.utilUnit||'',show=data.utilShow,h=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
    const hollow=Object.fromEntries(series.map(s=>[s,rows.map((r,i)=>r.notes?.[s]?i:-1).filter(i=>i>=0)]));
    const tip=(i,p)=>{const r=p.rows[i],names=(p.activeSeries||series);
      return tooltipTable(r.label,names.filter(s=>r.values[s]!=null).map(s=>({name:s,value:r.values[s],color:p.colors?.[s]||'#7F142A'})),uu,show==='intensity_t_mwh'?2:undefined)
        +names.filter(s=>r.values[s]==null&&!r.notes?.[s]).map(s=>`<div class="tip-note">${h(s)}: no Ember data</div>`).join('')
        +names.filter(s=>r.notes?.[s]).map(s=>`<div class="tip-note">${h(s)}: ${h(r.notes[s])}</div>`).join('');};
    const titles={capacity_factor:'Coal power capacity factor',emissions_mt:'CO₂ emissions from coal power',generation_twh:'Coal power generation',intensity_t_mwh:'Emissions intensity of coal power',capacity_avg_mw:'Average operating coal capacity'};
    spec={...base,kind:'lines',timeSeries:true,parisOption:true,gaps:true,hollow,unit:uu,seriesNoun:'Places',integer:false,colors:series.length===1?{[series[0]]:'#7F142A'}:undefined,
      title:`${titles[show]||data.utilName}, ${span}`,subtitle:['{series}'],tooltip:tip,
      // Emissions intensity moves by hundredths a year, so its values and tooltips show two decimals.
      ...(show==='intensity_t_mwh'?{valueDecimals:2}:{})};
    const capText='GEM’s average operating and mothballed capacity (the mean of the start and end of each year)';
    // Years per place as ranges ("2023–2025, 2019"), for the footnote when hollow points are hidden.
    const ranges=ys=>ys.sort((a,b)=>a-b).reduce((out,y)=>{const last=out.at(-1);if(last&&y===last[1]+1)last[1]=y;else out.push([y,y]);return out;},[]).map(([a,b])=>a===b?`${a}`:`${a}–${b}`).join(', ');
    const yearsOf=test=>series.map(s=>[s,rows.filter(r=>r.values[s]!=null&&test(r.notes?.[s]||'')).map(r=>Number(r.label))]).filter(([,ys])=>ys.length).map(([s,ys])=>`${s} ${ranges(ys)}`).join('; ');
    const partialYears=yearsOf(n=>n.startsWith('Partial')),lowYears=yearsOf(n=>n.includes('Below 10%'));
    const hollowSentence=partialYears||lowYears?`Hollow points: ${[partialYears?'partial coverage':'',lowYears?'a capacity factor below 10%':''].filter(Boolean).join(' or ')}.`:'';
    spec.hollowSwap=[hollowSentence,[partialYears?`Partial coverage (some member countries without Ember data): ${partialYears}.`:'',lowYears?`Capacity factor below 10%: ${lowYears}.`:''].filter(Boolean).join(' ')];
    note=[show==='capacity_factor'?`Capacity factor is Ember’s coal power generation divided by what ${capText} would produce running all year.`
      :show==='emissions_mt'||show==='intensity_t_mwh'?'CO₂ is Ember’s coal power generation times the fleet’s emissions intensity in GEM’s unit data (heat rate by technology, size and age; emission factor by coal type).'
      :show==='capacity_avg_mw'?`Capacity is ${capText}.`:'Generation is Ember’s yearly coal power generation, including captive plants where Ember estimates them.',
      show==='capacity_avg_mw'?'':'Groups and regions count only countries with Ember data.',
      // The provisional year: Ember's monthly data, year to date, against the same months a year earlier.
      data.utilProvisional?.year?(()=>{const P=data.utilProvisional,y=P.year,m=P.months.length===1&&!P.months[0].includes(' to ')?`${P.months[0]} ${y}`:`${y} to date (the months each country reports)`;
        return `${y} is provisional (hollow): Ember’s ${y-1} annual coal generation scaled by the change in its monthly data, ${m} against the same months of ${y-1}. Places appear only where countries with monthly data hold at least 90% of the capacity.${show==='capacity_factor'?' The capacity factor counts those countries only.':` In regional totals, countries without monthly data are held at their ${y-1} level (no change assumed), so totals compare like with like; hover for the share.`} Ember’s annual figure replaces the estimate once published.`;})():'',
      hollowSentence,
      (data.utilHidden||[]).length?`Capacity factors above 90% are left out, as Ember’s generation and GEM’s capacity don’t match (${data.utilHidden.join(', ')}).`:'',
      (data.utilChecks||[]).length?`Capacity factors below 10% need checking (${data.utilChecks.join(', ')}).`:'',
      (data.utilSubnational||[]).length?`Provinces and states are not shown: Ember’s API has no subnational data.`:''].filter(Boolean).join(' ');
  }else if(type==='remaining'){
    // Planned retirements, "Capacity remaining": today's operating and mothballed fleet still online
    // each year if planned retirements happen. One place: a filled area under today's fleet, with
    // its phaseout and net-zero years; several places: a line each (as a share of today's to compare).
    const one=series.length===1,share=!!data.remainShare,tipUnit=share?'%':unit;
    const rowsR=one?rows.map(r=>({...r,ref:data.remainFleet?.[series[0]]})):rows;
    spec={...base,kind:'lines',timeSeries:true,parisOption:true,rows:rowsR,seriesNoun:'Places',markers:data.markers||[],
      title:`Coal capacity left after planned retirements, ${span}`,subtitle:['{series}','Operating and mothballed capacity',share?'Share of today’s fleet':''],
      tooltip:(i,p)=>tooltipTable(rowsR[i].label,(p.activeSeries||series).filter(s=>rowsR[i].values[s]!=null).map(s=>({name:s,value:rowsR[i].values[s],color:p.colors?.[s]||'#7F142A'})),tipUnit)};
    if(one)spec={...spec,colors:{[series[0]]:'#7F142A'},area:true,
      legend:[{name:series[0],color:'#7F142A'},...(data.markers||[]).map(m=>({name:m.kind==='netzero'?'Net-zero target':'Coal phaseout pledge',color:m.kind==='netzero'?'#4A57A8':'#7F142A',shape:'line'}))]};
    const od=data.remainOverdue||{},odTotal=series.reduce((t,s)=>t+(Number(od[s])||0),0),[s0,s1]=data.remainSpread||[];
    note=['Today’s operating and mothballed fleet, less each unit’s planned retirement; units without one stay (no plant lifetime is assumed).',
      odTotal>0?(one?`${formatValue(odTotal)} GW already past its planned retirement year is spread evenly over the next five years, from ${s0}–${s1}.`
        :`Capacity already past its planned retirement year (${series.filter(s=>od[s]>0).map(s=>`${s} ${formatValue(od[s])} GW`).join(', ')}) is spread evenly over the next five years, from ${s0}–${s1}.`):''].filter(Boolean).join(' ');
  }else if(type==='commitments'){
    // Closure commitments: today's fleet by its firmest commitment to close (bars, one per place),
    // or capacity left each year to 2050 if plans and pledges hold (stacked areas, a grid for several
    // places), with a dashed line for capacity without country phaseouts.
    const P=data.commitPanels||[],T=data.commitTiers||[],cu=data.commitUnit||'GW',share=$('#filter-commit-values').value==='share';
    const [tPlan,tPledge,tNz,tNone]=T,colors={[tPlan]:'#016B83',[tPledge]:'hatch:#016B83',[tNz]:'#BECCCF',[tNone]:'#7F142A'};
    const names=P.map(p=>p.title).filter(t=>t!=='Other'),where=names.length<=4?names.join(', '):`${names.length} places`,fleet=data.commitConstruction===false?'Operating and mothballed capacity':'Operating, mothballed and construction capacity';
    if(data.commitShow==='time'){
      const rowsOf=p=>p.years.map((y,i)=>({label:y,values:{[tNone]:p.tiers[tNone],[tNz]:p.tiers[tNz],[tPledge]:p.pledge[i],[tPlan]:p.plan[i]},
        ref:p.tiers[tPledge]>0?p.tiers[tNone]+p.tiers[tNz]+p.tiers[tPledge]+p.plan[i]:null,unit:cu}));
      const tip=(r,p)=>{const all=(p.activeSeries||[tPlan,tPledge,tNz,tNone]).slice().reverse().filter(s=>r.values[s]!=null).reverse();const items=[tPlan,tPledge,tNz,tNone].filter(s=>all.includes(s)&&Number(r.values[s])).map(s=>({name:s,value:r.values[s],color:colors[s]}));
        return tooltipTable(r.label,items,cu)+`<div class="tip-total">Total <b>${formatValue(items.reduce((t,x)=>t+(Number(x.value)||0),0))} ${cu}</b></div>`+(r.ref!=null&&!p.refOff?`<div class="tip-total">Without phaseouts <b>${formatValue(r.ref-[tNone,tNz].filter(t=>p.activeSeries&&!p.activeSeries.includes(t)).reduce((a,t)=>a+(Number(r.values[t])||0),0))} ${cu}</b></div>`:'');};
      const present=[tNone,tNz,tPledge,tPlan].filter(t=>P.some(p=>p.tiers[t]>0)); // tiers no chosen place has are left out
      spec={...base,kind:'lines',timeSeries:true,parisOption:true,area:'stacked',series:present,colors,unit:cu,rows:P.length?rowsOf(P[0]):[],
        refLine:{label:'Without phaseouts',color:'#016B83',exclude:[tNone,tNz],note:'The dashed line leaves out country phaseouts.'},endLabelSize:13,keepLegend:true,
        title:`Coal ${noun} still online if closure plans and pledges hold`,subtitle:[where,fleet,cu],tooltip:(i,p)=>tip(p.rows[i],p)};
      // Several places: a panel each, on its own scale so smaller fleets still show their commitments.
      if(P.length>1)spec={...spec,kind:'grid',gridChart:'line',panelArea:true,noLegend:true,panels:P.map(p=>({title:p.title,rows:rowsOf(p)})),gridScale:'independent',subtitle:[where,fleet,cu,'Each place on its own scale']};
    }else{
      const rowsT=P.map(p=>({label:p.title,values:Object.fromEntries(T.map(t=>[t,share?(p.total?p.tiers[t]/p.total*100:0):p.tiers[t]])),tiers:p.tiers,total:p.total}));
      const tip=i=>{const r=rowsT[i];if(!r)return '';return tooltipTable(r.label,T.filter(t=>r.tiers[t]).map(t=>({name:`${t} (${r.total?Math.round(r.tiers[t]/r.total*100):0}%)`,value:r.tiers[t],color:colors[t]})),cu)+`<div class="tip-total">Total <b>${formatValue(r.total)} ${cu}</b></div>`;};
      spec={...base,kind:'stacked-h',series:T,colors,legendFromSeries:true,rows:rowsT,unit:share?'%':cu,rowHeight:44,maxWidth:1000,
        segmentLabels:(v)=>share?`${Math.round(v)}%`:formatValue(v),noTotals:share,
        title:`Coal ${noun} by commitment to close`,subtitle:[`${fleet}, ${releaseLabel(metadata.latest_period)}`,share?'Share of each place’s fleet':cu],tooltip:tip};
    }
    note=['Each unit counts once: its own planned retirement by 2050, else its country’s coal phaseout pledge, else a net-zero target. No plant lifetime is assumed.',
      data.commitShow==='time'?'The dashed line leaves out country phaseouts.':'',
      metadata.us_phaseout&&data.commitUsCounted===false?'US coal phaseout pledges are not counted.':'',
      P.some(p=>p.title==='Other')?'Other is Global minus the places shown.':''].filter(Boolean).join(' ');
  }else if(type==='status-today'){
    // Status today: each period's units that made the chosen change, split by their status in the
    // latest GCPT; several regions side by side as a grid.
    const panels=data.panels||[],names=panels.map(p=>p.title),change=data.statusTodayChange||statusText,tspan=data.statusTodaySpan||span;
    // Each status's amount and its share of the period's total; with Shares chosen the share leads.
    const tip=(r,p)=>{const all=p.activeSeries||series,items=all.filter(s=>Number(r.values[s])).map(s=>({name:s,value:Number(r.values[s]),color:p.colors?.[s]||'#7F142A'}));
      // Shares use the chart's denominator, the sum of the visible bars. A power station with units in
      // more than one status is in several bars, so its distinct count is given separately.
      const sum=items.reduce((t,x)=>t+(Number(x.value)||0),0),distinct=Number.isFinite(r.total)&&all.length===series.length?r.total:null;
      const pct=v=>sum?`${(v/sum*100).toFixed(v/sum<0.1&&v/sum>0?1:0)}%`:'—',amt=v=>`${formatValue(v)}${unit?` ${v===1&&/^(units|power stations)$/.test(unit)?unit.slice(0,-1):unit}`:''}`;
      const totals=metric==='power_stations'&&distinct!=null&&distinct!==sum
        ?`<div class="tip-total">Total in the bars <b>${amt(sum)}</b></div><div class="tip-total">Distinct power stations <b>${amt(distinct)}</b></div>`
        :items.length>1?`<div class="tip-total">Total <b>${amt(distinct??sum)}</b></div>`:'';
      return `<strong>${r.label}</strong>`+items.map(x=>`<div class="tip-row"><i style="background:${x.color}"></i><span>${x.name}</span><b>${p.percent?`${pct(x.value)} <span class="tip-sub">· ${amt(x.value)}</span>`:`${amt(x.value)} <span class="tip-sub">· ${pct(x.value)}</span>`}</b></div>`).join('')+totals;};
    spec={...base,kind:'lines',timeSeries:true,parisOption:true,rows:panels[0]?.rows||rows,series,colorScheme:'statuses',displayModes:true,defaultMode:'stacked',seriesNoun:'Statuses',toggle:true,toggleKey:`${view}:${names.length>1?'grid':'single'}`,
      title:`${sentence(change)} coal ${noun}, by status today`,
      subtitle:[names.length<=4?names.join(', '):`${names.length} regions`,plantText,tspan,annual?'Annual (H2 to H2)':'Half-yearly'],tooltip:(i,p)=>tip(p.rows[i],p)};
    if(names.length>1)spec={...spec,panels,forceGrid:true,noLegend:true};
    note=`Bars count the ${noun} that changed to “${change.toLowerCase()}” in each period; colours show its status in the latest GCPT.`;
    if(metric==='power_stations')note+=' A power station with units in more than one status today is counted in each, so stacks can exceed the totals in the table and tooltips.';
  }else if(type==='permits'){
    // Permits by permit year: China and India over time (stacked or lines; by status today, a grid of
    // the two), or provinces and states ranked over the chosen years or over time.
    const show=data.permitShow,pspan=data.permitSpan||span,status=show==='status',what=`Coal ${noun} permitted`;
    // By quarter or month, a year's permits with no month are their own hatched period (hatched in
    // bars, hollow points on lines) after its last month.
    const by=data.permitBy||'year',stepText=by==='month'?'By permit month':by==='quarter'?'By permit quarter':'By permit year';
    const unk=(rows||[]).map((r,i)=>r.hatched?i:-1).filter(i=>i>=0),hollowFor=ss=>unk.length?{hollow:Object.fromEntries((ss||[]).map(x=>[x,unk]))}:{};
    const tip=(label,r,p)=>{const names=(p.activeSeries||series).filter(s=>Number(r.values[s]));const items=names.map(s=>({name:s,value:r.values[s],color:p.colors?.[s]||'#7F142A'}));const summed=items.reduce((t,x)=>t+(Number(x.value)||0),0);
      // Power stations split by status: a plant in several statuses counts once in the total.
      const total=Number.isFinite(r.total)&&(p.activeSeries||series).length===series.length?r.total:summed;
      if(!items.length)return `<strong>${label}</strong><div class="tip-row"><span class="tip-sub">No permits</span></div>`;
      return tooltipTable(label,items,unit)+(items.length>1?`<div class="tip-total">Total <b>${formatValue(total)} ${unit}</b></div>`:'')+(r.hatched?`<div class="tip-total"><span class="tip-sub">Permit year known, month not recorded</span></div>`:'');};
    const byPlace=['china_provinces','india_states'].includes(data.permitScope),[singular,plural]=data.permitPlace||['province','provinces'];
    if(byPlace&&data.permitLayout==='time'){
      // Provinces or states over time: the largest each as a series and the rest together (grey);
      // by status today, one panel per province or state.
      const other=`Other ${plural}`,where=`in ${data.permitCountry}`;
      spec={...base,kind:'lines',timeSeries:true,parisOption:true,displayModes:true,defaultMode:'stacked',seriesNoun:sentence(plural),toggle:true,toggleKey:`${view}:${data.permitScope}:time`,...hollowFor(series),
        colors:status?undefined:{[other]:'#BECCCF'},colorScheme:status?'statuses':null,
        title:status?`${what} ${where} by ${singular} and status today, ${pspan}`:`${what} ${where}, by ${singular}, ${pspan}`,
        subtitle:[status?`Top ${(data.panels||[]).length} ${plural}`:'{series}',plantText,stepText],tooltip:(i,p)=>tip(p.rows[i].label,p.rows[i],p)};
      if(status)spec={...spec,rows:data.panels?.[0]?.rows||rows,panels:data.panels,forceGrid:true,noLegend:true};
      else spec.subtitle[0]=`Top ${series.length-(series.includes(other)?1:0)} ${plural} and the rest`;
      note='';
    }else if(!byPlace){
      // China or India on its own: named in the title, not repeated in the subtitle.
      const only={china:'China',india:'India'}[data.permitScope]||'',inOnly=only?` in ${only}`:'';
      if(status){
        const names=(data.panels||[]).map(p=>p.title);
        spec={...base,kind:'lines',timeSeries:true,parisOption:true,rows:data.panels?.[0]?.rows||rows,series,colorScheme:'statuses',displayModes:true,defaultMode:'stacked',toggle:true,toggleKey:`${view}:status`,...hollowFor(series),
          title:`${what}${inOnly} by status today, ${pspan}`,subtitle:[only?'':names.length<=4?names.join(', '):`${names.length} regions`,plantText,stepText],
          tooltip:(i,p)=>tip(p.rows[i].label,p.rows[i],p)};
        if(names.length>1)spec={...spec,panels:data.panels,forceGrid:true,noLegend:true};
      }else{
        const structure=regionStructure(series,rows);
        spec={...base,kind:'lines',timeSeries:true,parisOption:true,displayModes:true,defaultMode:'stacked',stackBlocked:structure.blocked,stack:structure.stack,seriesNoun:'Regions',...hollowFor(series),
          title:`${what}${inOnly}, ${pspan}`,subtitle:[only?'':'{series}',plantText,stepText],tooltip:(i,p)=>{const r=(p.rows||rows)[i];return r?tip(r.label,r,p):'';}, // the rows drawn (Leave out drops some)
          // China and India keep their colours whether shown together or alone, so Highlight latest
          // fades the earlier years rather than switching the latest to orange (India's colour).
          colors:permitColours(series),highlightKeepsColour:!!only};
      }
      note='';
    }else{
      spec={...base,kind:'stacked-h',rows,colorScheme:'statuses',toggle:true,toggleKey:`${view}:${data.permitScope}`,limit:40,limitNoun:plural,
        title:`${what} in ${data.permitCountry}, by ${singular}, ${pspan}`,subtitle:[plantText,status?'By status today':'',unit],tooltip:(i,p)=>tip(p.rows[i].label,p.rows[i],p)};
      note='';
    }
    if(status)note+=' Colours show each unit’s status in the latest GCPT.';
    if(data.permitUnknownNote)note+=' '+data.permitUnknownNote;
    // Options: permits with no month shown after each year (hatched), or left out of the figure.
    if(unk.length&&data.permitUnknownNote){const word=by==='month'?'month':'quarter';
      spec.optionSelects=[...(spec.optionSelects||[]),{key:'noMonth',label:'Permits with no month',choices:[['show',`Show after each year’s last ${word}`],['omit','Leave out']],value:'show'}];
      spec.hatchedOption={key:'noMonth',note:data.permitUnknownNote,omitNote:data.permitUnknownNote.replace(/ are shown after[^.]*\./,' are left out.')};}
    if(data.permitStationsSplit)note+=' A power station with units in more than one status is counted in each, so stacks can exceed the totals in the table and tooltips.';
    if(String(pspan).endsWith(String(metadata.latest_period).slice(-4)))note+=` ${String(metadata.latest_period).slice(-4)} is through this release.`;
  }else if(type==='country-lines'){
    // Countries by status / by changes: a line per status (or change), counting countries. Lines take
    // the dashboard's fixed category colours (distinct hues), not the status scheme's shades.
    const names=data.series||[],change=view==='changes_all',lineRows=rows.map(r=>({label:r.label,values:r.values}));
    const one=names.length===1;
    spec={...base,kind:'lines',timeSeries:true,parisOption:true,rows:lineRows,series:names,unit:'countries',yTitle:'Countries',integer:true,keepLegend:true,
      colors:one?{[names[0]]:'#016B83'}:undefined,
      title:one?(change?`Countries recording a change to “${names[0].toLowerCase()}”`:`Countries with ${names[0].toLowerCase()} coal plants`):(change?'Countries recording each status change':'Countries with coal plants, by status'),
      subtitle:[plantText,span,change||annual?'Annual':'Half-yearly'],
      // A mid-year release's latest year holds only its first half: a hollow point, named in the tooltip and note.
      ...(change&&data.partialYear?{hollow:Object.fromEntries(names.map(n=>[n,[lineRows.length-1]]))}:{}),
      tooltip:(i,p)=>tooltipTable(`${lineRows[i].label}${change&&data.partialYear===lineRows[i].label?' (first half only)':''}`,(p.activeSeries||names).map(n=>({name:n,value:lineRows[i].values[n],color:p.colors?.[n]||'#016B83'})),'countries')};
    note=change?`A country is counted when any of its units records the change in that year (H2 to H2).${data.partialYear?` ${data.partialYear} covers only H2 ${Number(data.partialYear)-1} to H1 ${data.partialYear}, the latest update.`:''}`:'A country is counted when it has any capacity in that status.';
    // Show (figure Options): the count of countries, the cumulative count (changes only), or a heatmap
    // of the values by country and period. The page keeps the choice per view; links carry it.
    const show=countryShow[view]==='cumulative'&&!change?'count':countryShow[view]||'count',labels=lineRows.map(r=>r.label);
    const partNote=change&&data.partialYear?` ${data.partialYear} covers only H2 ${Number(data.partialYear)-1} to H1 ${data.partialYear}, the latest update.`:'';
    spec.optionSelects=[]; // Show itself is a filter above the figure (#filter-country-show)
    const tidy=(data.rows||[]).filter(r=>!r._summary);
    if(show==='cumulative'){
      // Countries that have recorded the change at least once from the first year shown onwards.
      const firsts=Object.fromEntries(names.map(n=>{const f={};tidy.forEach(r=>{if(Math.abs(Number(r[n])||0)>0){const i=labels.indexOf(String(r.period));if(i>=0&&(f[r.country]==null||i<f[r.country]))f[r.country]=i;}});return [n,Object.values(f)];}));
      const cum=labels.map((l,i)=>({label:l,values:Object.fromEntries(names.map(n=>[n,firsts[n].filter(x=>x<=i).length]))}));
      spec={...spec,rows:cum,title:one?`Countries that have recorded a change to “${names[0].toLowerCase()}” since ${labels[0]}`:`Countries that have recorded each status change since ${labels[0]}`,
        subtitle:[plantText,span,'Cumulative'],
        tooltip:(i,p)=>tooltipTable(`Since ${labels[0]}, to ${cum[i].label}${data.partialYear===cum[i].label?' (first half only)':''}`,(p.activeSeries||names).map(n=>({name:n,value:cum[i].values[n],color:p.colors?.[n]||'#016B83'})),'countries')};
      note=`A country is counted from the first year any of its units records the change (H2 to H2), ${labels[0]} onwards.${partNote}`;
    }else if(show==='heatmap'){
      // One heatmap per chosen status or change (Options pick which); countries with the highest peak first.
      const unitH=data.seriesUnit||unit,sets=Object.fromEntries(names.map(n=>{const byC={};tidy.forEach(r=>{const v=Math.abs(Number(r[n])||0);(byC[r.country]??=labels.map(()=>0))[labels.indexOf(String(r.period))]=v;});
        const rowsH=Object.entries(byC).filter(([,v])=>v.some(x=>x>0)).sort((a,b)=>Math.max(...b[1])-Math.max(...a[1])||a[0].localeCompare(b[0]));
        return [n,{rows:rowsH.map(([c])=>c),cols:labels,values:rowsH.map(([,v])=>v)}];}));
      const cells=[];
      // With several chosen, Options pick which one the heatmap shows (the page keeps it, for the title).
      const pick=names.includes(heatPick[view])?heatPick[view]:names[0];
      const opts=[...(names.length>1?[{key:'heatOf',label:change?'Change':'Status',choices:names.map(n=>[n,n]),value:pick,onChange:v=>{heatPick[view]=v;renderView();}}]:[]),
        {key:'heatTop',label:'Countries',choices:[['15','Top 15'],['20','Top 20'],['30','Top 30'],['all','All']],value:'20'},
        {key:'heatScale',label:'Shading',choices:[['row','Each country’s own peak'],['shared','Same scale for all']],value:'row'},
        {key:'heatSort',label:'Order',choices:[['peakYear','Year of peak'],['peak','Peak'],['latest',`Latest (${labels.at(-1)})`],['alpha','A–Z']],value:'peakYear'}];
      spec={...spec,kind:'heatmap',heatSets:{[pick]:sets[pick]},heatOf:pick,heatCells:cells,unit:unitH,optionSelects:opts,legend:undefined,colors:undefined,hollow:undefined,parisOption:false,
        title:change?`Coal ${noun} recording a change to “${pick.toLowerCase()}”, by country`:`${sentence(pick)} coal ${noun} by country`,
        subtitle:[plantText,span,change?'Annual (H2 to H2)':annual?'Annual (H2) values':'Half-yearly',unitH],
        tooltip:i=>{const c=cells[i];if(!c)return '';return tooltipTable(`${c.country} · ${c.period}${change&&data.partialYear===c.period?' (first half only)':''}`,[{name:c.name,value:c.value,color:'#016B83'}],unitH);}};
      note='';
      spec.sourceWith=x=>{const by={peak:'by peak',latest:`by value in ${labels.at(-1)}`,alpha:'by name'}[x.heatSort]||'by the year of their peak, earliest first';
        return `Source: Global Energy Monitor, Global Coal Plant Tracker, ${releaseLabel(metadata.latest_period)}. ${x.heatScale==='shared'?'Shading uses one scale for all countries.':'Each country is shaded against its own peak (shown beside its name).'} ${x.heatTop==='all'?'All countries with any,':`The ${x.heatTop||20} countries with the highest peak,`} ordered ${by}.${partNote}`;};
    }
  }else if(type==='line-zero'){
    const lineRows=rows.map(r=>({label:r.label,values:{Countries:r.value}}));
    spec={...base,kind:'lines',timeSeries:true,parisOption:true,rows:lineRows,series:['Countries'],colors:{Countries:'#016B83'},unit:'countries',yTitle:'Countries',integer:true,
      title:view==='status_all'?`Countries with ${statusText.toLowerCase()} coal plants`:`Countries recording a change to “${statusText.toLowerCase()}”`,
      subtitle:[plantText,span,annual?'Annual':'Half-yearly'],tooltip:i=>tooltipTable(rows[i].label,[{name:'Countries',value:rows[i].value,color:'#016B83'}],'')};
  }else if(type==='mixed'){
    // The page's Show checks choose the measures; the legend can still hide one of those for a moment.
    const shown=data.measures||['Added','Retired','Net change'],has=m=>shown.includes(m);
    const legend=[{name:'Added',color:'#016B83'},{name:'Retired',color:'#FE4F2D'},{name:'Net change',color:'#002430',shape:'line'}].filter(x=>has(x.name));
    const what=measuresTitle(shown,noun);
    spec={...base,kind:'mixed',timeSeries:true,parisOption:true,legend,measuresShown:shown,colors:{Added:'#016B83',Retired:'#FE4F2D','Net change':'#002430'},title:`${what}, ${span}`,subtitle:[geo,plantText],
      // Measures hidden from the legend are left out of the tooltip too.
      tooltip:(i,p)=>tooltipTable(rows[i].label,[{name:'Added',value:rows[i].added,color:'#016B83'},{name:'Retired',value:rows[i].retired,color:'#FE4F2D'},{name:'Net change',value:rows[i].net,color:'#002430'}].filter(x=>has(x.name)&&!p?.hiddenMeasures?.has(x.name)),unit)};
    note=has('Retired')?'Retirements are shown as negative values.':'';
  }else if(type==='bar'){
    const barRows=rows.map(r=>({...r,value:Math.abs(Number(r.value)||0)}));
    spec={...base,kind:'bar',rows:barRows,retirementSeries:'bar',barColor:'#FE4F2D',title:`Planned coal retirements, ${span}`,subtitle:[geo,plantText],
      tooltip:(i,p)=>tooltipTable(rows[i].label,[{name:'Planned retirement',value:p.rows?.[i]?.value??barRows[i].value,color:'#FE4F2D'}],unit)};
    if(base.markers.length)spec.legend=base.markers.map(m=>({name:m.label==='Net zero'?'Net-zero target':'Coal phaseout commitment',marker:m.label,color:m.kind==='netzero'?'#4A57A8':'#7F142A',shape:'line'}));
    note='';
  }else if(type==='stacked'){
    const isAge=view==='age';
    // Colours: the GEM red ramp, by efficiency for technologies and by pipeline stage for activity
    // (the same colours as Status changes).
    const actPlace=String(data.columns?.[1]?.label||'Country').toLowerCase(),actPlural={country:'countries',province:'provinces',state:'states',region:'regions'}[actPlace]||'places';
    spec={...base,kind:isAge?'stacked-v':'stacked-h',rows,toggle:true,toggleKey:view,colorScheme:isAge?'tech':'changes',keepSeriesOrder:!isAge&&activityOrdered,
      ...(isAge?{}:{optionSelects:outlierSelects(['stacked-h']),placePlural:actPlural}),
      tooltip:(i,p)=>{const r=p.rows[i],items=p.activeSeries.filter(s=>Number(r.values[s])).map(s=>({name:s,value:r.values[s],color:p.colors[s]}));const total=items.reduce((t,x)=>t+(Number(x.value)||0),0);
        // With retirements drawn as negative there is no single total: each category is listed on its own.
        return tooltipTable(`${r.label}${isAge?' years':''}`,items,unit)+(items.some(x=>Number(x.value)<0)?'':`<div class="tip-total">Total <b>${formatValue(total)} ${unit}</b></div>`);}};
    // Split by retirement plan: no planned retirement in GEM red (the story), planned in muted teal-greys.
    const byPlan=isAge&&data.ageSplit==='plan',splitText=byPlan?'By plant age and retirement plan':'By plant age and combustion technology';
    if(byPlan){spec.colorScheme=undefined;spec.colors={'Planned retirement':'#6E8C91','No planned retirement':'#7F142A'};spec.toggleKey=`${view}:plan`;}
    if(isAge){spec.title=`Age profile of ${statusText.toLowerCase()} coal ${noun}`;spec.subtitle=[geos[0]||geo,plantText,splitText];spec.yTitle=unit;spec.xTitle='Years';spec.ageBands=true;
      // Several regions: one age profile panel per region, technologies coloured the same in every panel.
      if(data.panels){const names=data.panels.map(p=>p.title);spec={...spec,panels:data.panels,displayModes:true,forceGrid:true,noLegend:true,subtitle:[names.length<=4?names.join(', '):`${names.length} regions`,plantText,splitText]};}}
    else{
      // Activity by country, by region, or by province/state within China, India or the US.
      const scopeValue=$('#filter-activity-scope').value,sub={china_provinces:['China','province','provinces'],india_states:['India','state','states'],us_states:['United States','state','states']}[scopeValue];
      const scope=scopeValue==='countries'?'countries':sub?sub[2]:'regions',year=$('#filter-activity-year').value;
      spec.title=sub?`Coal status-change activity in ${sub[0]==='United States'?'the United States':sub[0]}, by ${sub[1]}, ${year}`:`Coal status-change activity by ${scope==='countries'?'country':'region'}${scope==='countries'&&within!=='Global'?` in ${within}`:''}, ${year}`;
      spec.subtitle=[plantText,unit];spec.limit=20;spec.limitNoun=scope;spec.sortByActive=true;
      // Retirements can be drawn to the left of zero (Options); the other categories stay on the right.
      if(series.includes('Retired'))spec.retirementSeries=['Retired'];
      if(!sub)spec.exclude={names:['China','India'],label:'Hide China and India'};}
  }else if(view==='status_rank'){
    const valueUnit=metric==='capacity_mw'?($('#filter-capacity-unit').value==='gw'?'GW':'MW'):noun;
    const pct=s=>(parseFloat(String(s??'').replace('%',''))||0)/100;
    let names=[statusText],side=prefix=>(data.rows||[]).filter(r=>r[`${prefix}_country`]).map(r=>({rank:r[`${prefix}_rank`],country:r[`${prefix}_country`],value:Number(r[`${prefix}_value`])||0,values:{[statusText]:Number(r[`${prefix}_value`])||0},shareNum:pct(r[`${prefix}_share`]),share:r[`${prefix}_share`],cumulative:r[`${prefix}_cumulative_share`]}));
    let rankBase=null,rankNote='';
    // Each period carries its area's exact total (shares in the rows are rounded to 0.1%).
    const rankPeriods=()=>(p1===p2?[p1]:[p1,p2]).map((p,i)=>{const items=side(i===0?'p1':'p2');return {label:releaseLabel(p),items,total:Number.isFinite(items.total)?items.total:data.rankTotals?.[p1===p2?1:i]};});
    if(data.rankMulti){
      // Several statuses: merge each status's ranking by country, split nested statuses (e.g. All
      // development with Construction) so nothing is counted twice, and rank by the combined total.
      const m=data.rankMulti,members=statusMembers({statuses:m.statuses,names:m.names});names=m.names;
      side=prefix=>{
        const byC=new Map(),totals={};
        m.results.forEach((rs,j)=>rs.forEach(r=>{const c=r[`${prefix}_country`];if(!c)return;const v=Number(r[`${prefix}_value`])||0,sh=pct(r[`${prefix}_share`]);
          if(!byC.has(c))byC.set(c,Object.fromEntries(m.names.map(n=>[n,0])));byC.get(c)[m.names[j]]=v;if(totals[m.names[j]]==null){const exact=m.totals?.[j]?.[prefix==='p1'?0:1];totals[m.names[j]]=Number.isFinite(exact)?exact:sh>0?v/sh:0;}}));
        let rowsP=[...byC].map(([c,values])=>({label:c,values})),globalRow={label:'Global',values:Object.fromEntries(m.names.map(n=>[n,totals[n]||0]))};
        const st=partitionStructure(m.names,[...rowsP,globalRow],members,'statuses');
        if(st.blocked)rankNote=st.blocked.replace('Stacked and combined bars are unavailable because','Totals may double count:');
        if(st.stack){rankNote=st.stack.note;rankBase=Object.fromEntries(st.stack.series.map((n,k)=>[n,st.stack.base[k]]));names=st.stack.series;rowsP=st.stack.rows.slice(0,-1).map((r,k)=>({label:rowsP[k].label,values:r.values}));globalRow=st.stack.rows.at(-1);}
        const global=Object.values(globalRow.values).reduce((t,v)=>t+(Number(v)||0),0);
        const items=rowsP.map(r=>{const value=Object.values(r.values).reduce((t,v)=>t+(Number(v)||0),0);return {country:r.label,value,values:r.values,shareNum:global?value/global:0};}).filter(x=>x.value>0).sort((x,y)=>y.value-x.value);
        let cum=0;return Object.assign(items.map((x,k)=>{cum+=x.shareNum;return {...x,rank:k+1,share:`${(x.shareNum*100).toFixed(1)}%`,cumulative:`${(cum*100).toFixed(1)}%`};}),{total:global});
      };
    }
    const rankP=rankPeriods();
    if(data.rankMulti){
      // Grid layout: each chosen status ranked on its own (unsplit values), one panel per status.
      const m=data.rankMulti;
      rankP.forEach((p,i)=>{const prefix=i===0?'p1':'p2';p.panels=m.names.map((name,j)=>({name,items:(m.results[j]||[]).filter(r=>r[`${prefix}_country`]).map(r=>({rank:r[`${prefix}_rank`],country:r[`${prefix}_country`],value:Number(r[`${prefix}_value`])||0,cumulative:r[`${prefix}_cumulative_share`]}))}));});
    }
    if(data.rankMulti){
      // The table and CSV use the same split values as the chart, ranked by the latest period's total.
      const last=rankP.at(-1),byC=new Map();
      rankP.forEach((p,i)=>p.items.forEach(x=>{if(!byC.has(x.country))byC.set(x.country,{country:x.country});const r=byC.get(x.country);
        names.forEach(n=>{r[`p${i}|${n}`]=Number(x.values[n])||0;});r[`p${i}|total`]=x.value;r[`p${i}|share`]=x.share;}));
      const lastRank=new Map(last.items.map(x=>[x.country,x.rank]));
      data.rows=[...byC.values()].map(r=>({rank:lastRank.get(r.country)??'',...r})).sort((x,y)=>(Number(y[`p${rankP.length-1}|total`])||0)-(Number(x[`p${rankP.length-1}|total`])||0));
      data.columns=[{key:'rank',label:`${last.label} rank`,numeric:true},{key:'country',label:sentence((data.rankPlace||['country'])[0])},...rankP.flatMap((p,i)=>[...names.map(n=>({key:`p${i}|${n}`,label:`${p.label} ${n}`,numeric:true})),{key:`p${i}|total`,label:`${p.label} total`,numeric:true},{key:`p${i}|share`,label:`${p.label} ${within==='Global'?'global':within} share`}])];
    }
    spec={...base,kind:'rank-table',rows:[],unit:valueUnit,optionSelects:outlierSelects(['rank-grid','stacked-h','hbar']),valueLabel:metric==='capacity_mw'?`Capacity (${valueUnit})`:sentence(noun),
      // Periods are named by GCPT release (H1 2026 = July 2026, H2 2026 = January 2027).
      ranking:{periods:rankP,subtitleTail:plantText},topOptions:[5,10,15,20,25],defaultTop:10,
      hint:`Choose how many ${(data.rankPlace||['country','countries'])[1]} and which periods to show; the table below lists all of them`,
      title:`Top {n} ${(data.rankPlace||['country','countries'])[1]}${within!=='Global'?` in ${within}`:''} by ${data.rankMulti?listJoin(data.rankMulti.names).toLowerCase():statusText.toLowerCase()} coal ${noun}`,rankWithin:within!=='Global'?within:'',rankPlace:data.rankPlace,subtitle:[p1===p2?releaseLabel(p1):`${releaseLabel(p1)} and ${releaseLabel(p2)}`,plantText],
      // Bars (Show as) or several statuses: ranked horizontal bars, one segment per status.
      series:names,seriesBase:rankBase||undefined,rankNote,rankNoun:noun,colorScheme:'statuses',keepSeriesOrder:!!data.seriesOrdered,
      tooltip:(i,p)=>{const r=p.rows?.[i];if(!r?.values)return '';const items=(p.activeSeries||Object.keys(r.values)).filter(n=>Number(r.values[n])).map(n=>({name:n,value:r.values[n],color:p.colors?.[n]||'#7F142A'}));
        return tooltipTable(r.label,items,valueUnit)+(items.length>1?`<div class="tip-total">Total <b>${formatValue(items.reduce((t,x)=>t+(Number(x.value)||0),0))} ${valueUnit}</b></div>`:'');}};
    note=[`Shares are of the ${within==='Global'?'global':within} total in each period.`,rankNote].filter(Boolean).join(' ');
  }else if(type==='country-change'){
    // Changes by country: arrows (Increased and Decreased panels), net change bars, or a
    // before-and-after scatter; Options choose how many countries, the ranking and the scale.
    const cv=$('#filter-compare-view').value||'arrows',[pa,pb]=data.changePeriods||[p1,p2],cu=data.changeUnit||unit;
    const pctMin=metric==='capacity_mw'?(cu==='GW'?1:1000):metric==='units'?5:3,C=CHANGE_COLOURS;
    const tip=i=>{const r=rows[i];if(!r)return '';const ch=r.b-r.a,pv=r.a?Math.abs(ch/r.a*100):0,pct=r.a?`${ch>0?'+':ch<0?'−':''}${pv<10?pv.toFixed(1):Math.round(pv)}%`:'new';
      return tooltipTable(r.label,[{name:pa,value:r.a,color:C.flat},{name:pb,value:r.b,color:ch>0?C.up:ch<0?C.down:C.flat}],cu)+`<div class="tip-total">Change <b>${ch>0?'+':ch<0?'−':''}${formatValue(Math.abs(ch),Math.abs(ch)>=1||!ch?undefined:Math.abs(ch)>=0.1?1:2)} ${cu} (${pct})</b></div>`;};
    const topN={key:'topN',label:cv==='bars'?'Countries per side':'Countries per panel',choices:[['10','10'],['15','15'],['20','20'],['30','30'],['all','All']],value:'15'};
    const rankBy={key:'rankBy',label:'Rank by',choices:[['change','Change'],['pct','Percentage change']],value:'change'};
    // Scale: by default the change itself in capacity (arrows from zero; the scatter's change up and down);
    // the levels of both periods remain an option.
    const scale=cv==='scatter'?{key:'scale',label:'Show',choices:[['levels','Both periods (log scales)'],['change','Change against size']],value:'levels'}
      :{key:'scale',label:'Show',choices:[['levels','Both periods'],['change','Change only']],value:'levels'};
    const what=`${statusText.toLowerCase()} coal ${noun}`;
    spec={...base,kind:'country-change',changeRows:rows,changeView:cv,periods:[pa,pb],pctMin,unit:cu,tooltip:tip,
      optionSelects:cv==='scatter'?[scale]:cv==='bars'?[topN,rankBy]:[topN,rankBy,scale],...(cv==='bars'?{valuesDefault:'all'}:{}),
      legend:cv==='scatter'?[{name:'Increased',color:C.up},{name:'Decreased',color:C.down},{name:'No change',color:C.flat}]:undefined,
      title:cv==='scatter'?`${sentence(what)} by country, ${pa} and ${pb}`:`Change in ${what} by country, ${pa} to ${pb}`,
      subtitle:[plantText,cv==='scatter'?'Each dot is a country':`Change from ${pa} to ${pb}`,cu]};
    // The note describes the figure as drawn (ranking and scale from Options), with no dashboard wording.
    spec.sourceWith=x=>{const sc=x.scale||'levels',parts=cv==='scatter'
        ?[sc==='levels'?'Log scales; countries above the diagonal increased.':`Each country's change from ${pa} to ${pb} against its size in ${pa} (log scale).`,sc==='levels'?(()=>{const n=rows.filter(r=>!(r.a>0)&&r.b>0).length,z=rows.filter(r=>r.a>0&&!(r.b>0)).length,c=k=>`${k} ${k===1?'country':'countries'}`;return n||z?`Hollow dots: ${[n?`${c(n)} with none in ${pa} (new)`:'',z?`${c(z)} with none in ${pb} (went to zero)`:''].filter(Boolean).join(' and ')}.`:'';})():`Hollow dots are countries with none in ${pa}.`]
        :[x.rankBy==='pct'?`Countries ranked by percentage change, among those with at least ${formatValue(pctMin)} ${cu} in ${pa}.`:'Countries ranked by the size of the change.',
          cv==='arrows'&&sc==='change'?'Arrow length is the change.':''];
      const t=parts.filter(Boolean).join(' ');return `Source: Global Energy Monitor, Global Coal Plant Tracker, ${releaseLabel(metadata.latest_period)}${t?`. ${t}`:''}`;};
    note='';
  }else{
    spec={...base,kind:'hbar',colors:{value:'#016B83'},title:`Coal ${noun} by status, ${metadata.latest_period}`,subtitle:[geo,plantText,unit],
      tooltip:i=>tooltipTable(rows[i].label,[{name:sentence(noun),value:rows[i].value,color:'#016B83'}],unit)};
  }
  if(!['line-zero','country-lines','country-summary','country-change','commitments'].includes(type)&&Array.isArray(spec.subtitle)&&!spec.subtitle.includes(unit)&&!['hbar','rank-table'].includes(spec.kind))spec.subtitle.push(unit);
  spec.subtitle=(spec.subtitle||[]).filter(Boolean).join(' · ');
  // Pre-construction and Active pipeline are defined wherever a figure shows them.
  {const shown=JSON.stringify([spec.series,spec.title,spec.subtitle,(spec.panels||[]).map(p=>p.title),data.rankMulti?.names]).toLowerCase(),pre=shown.includes('pre-construction'),act=shown.includes('active pipeline');
   const def=pre&&act?'Pre-construction includes announced, pre-permit and permitted projects. Active pipeline includes pre-construction and construction.':pre?'Pre-construction includes announced, pre-permit and permitted projects.':act?'Active pipeline includes announced, pre-permit, permitted and construction projects.':'';
   if(def)note=[note,def].filter(Boolean).map(t=>t.replace(/\.?$/,'.')).join(' ');}
  if(view==='age'&&$('#filter-age-split').value==='units'&&!data.ageUnits?.length&&data.panels)note=[note,'Units by start year shows one place at a time; pick a single region to see it.'].filter(Boolean).join(' ');
  // Plant age profile, Units by start year: the unit chart keeps its own footnote (it follows the highlighted age).
  if(view==='age'&&data.ageUnits?.length){const now=Number(String(metadata.latest_period).slice(-4))||new Date().getFullYear(),place=data.ageUnitsPlace||geos[0]||geo;
    const src=n=>`Source: Global Energy Monitor, Global Coal Plant Tracker, ${releaseLabel(metadata.latest_period)}${n?`. ${n}`:''}`;
    const u=ageUnitSpec(data.ageUnits,place==='Global'?'the world':place,now,{filename:spec.filename,editKey:`${view}:units`},src,`${statusText} units`);
    return {...u,title:place==='Global'?'Coal units worldwide by age and technology':u.title};}
  // Bar width (Options): with up to four periods, bars can fill each panel (up to three: on by default),
  // as in GEM's report figures that compare regions for a single year.
  {const periodsN=(spec.panels?.[0]?.rows||spec.rows||[]).length;
    if(['half_totals','status_changes','status_today'].includes(view)&&periodsN>0&&periodsN<=4)
      spec.optionSelects=[...(spec.optionSelects||[]),{key:'barFill',label:'Bar width',choices:[['standard','Standard'],['fill','Fill the panel']],value:periodsN<=3?'fill':'standard',kinds:['grouped','stacked-v','bar','grid']}];}
  // Rest of world (figure Options): on region views whose figures add up, whenever a region other than
  // Global is shown. The worker adds Global minus the regions shown as one more region.
  if(['half_totals','status_changes','status_today','operating_history','additions_retirements','planned_retirements'].includes(view)&&!(view==='planned_retirements'&&$('#filter-retire-show')?.value!=='yearly')
    &&!['statuses','plantTypes'].includes(data.compare?.mode)&&(selectedGeographies().some(g=>g!=='Global')||data.restOfWorld)){
    spec.optionSelects=[...(spec.optionSelects||[]),{key:'restOfWorld',label:'Rest of world',choices:[['off','Hide'],['on','Show']],value:restOfWorld[view]?'on':'off',onChange:v=>{restOfWorld[view]=v==='on';renderView();}}];
    if(data.restOfWorld==='added')note+=` Rest of world is Global minus ${listJoin(data.restMinus||selectedGeographies().filter(g=>g!=='Global'))}.`;
    if(data.restOfWorld==='overlap')note+=' Rest of world can’t be shown: some of the regions shown partly overlap.';
    if(data.restOfWorld==='stations')note+=` Rest of world can’t count power stations here: ${formatValue(data.restSplit)} ${data.restSplit===1?'station has':'stations have'} units both inside and outside the regions shown.`;
  }
  spec.source=`Source: Global Energy Monitor, Global Coal Plant Tracker, ${releaseLabel(metadata.latest_period)}${note.trim()?`. ${note.trim()}`:''}`;
  if(type==='operating-history'){spec.editKey=view;return spec;}
  if(type==='remaining'){spec.editKey=`${view}:remaining:${data.remainShare?'share':'capacity'}:${series.length>1?'many':'one'}`;return spec;}
  if(type==='utilisation'){spec.editKey=`${view}:${data.utilShow}`;spec.source=`Source: Global Energy Monitor, Global Coal Plant Tracker, ${releaseLabel(metadata.latest_period)}${data.utilShow==='capacity_avg_mw'?'':`; Ember, ${data.utilProvisional?.year?'yearly and monthly':'yearly'} electricity data${data.utilAccessed?` (accessed ${data.utilAccessed})`:''}`}${note.trim()?`. ${note.trim()}`:''}`; // average capacity is GEM's alone
    // With hollow points hidden (Options), the footnote names the years they marked.
    const [hs,ys]=spec.hollowSwap||[];if(hs)spec.hollowSource=spec.source.replace(hs,ys);return spec;}
  if(type==='status-today'){spec.editKey=`${view}:${spec.panels?'grid':'single'}`;return spec;}
  if(type==='commitments'){spec.editKey=`${view}:${data.commitShow}:${spec.panels?'grid':'single'}${data.commitShow==='today'?':'+$('#filter-commit-values').value:''}`;return spec;}
  if(type==='country-change'){spec.editKey=`${view}:${spec.changeView}`;return spec;}
  // Number of countries keeps the view's own key (links made before the other displays still match).
  if(type==='country-lines'){const sh=spec.kind==='heatmap'?'heatmap':countryShow[view]==='cumulative'&&view==='changes_all'?'cumulative':'count';spec.editKey=sh==='count'?view:`${view}:${sh}${sh==='heatmap'?`:${spec.heatOf}`:''}`;return spec;}
  if(type==='permits'){spec.editKey=`${view}:${data.permitScope}:${data.permitLayout||'ranked'}:${data.permitShow}${data.permitBy&&data.permitBy!=='year'?`:${data.permitBy}`:''}${spec.panels?':grid':''}`;return spec;}
  spec.editKey=data.compare?.plantTypes?`${view}:plantgrid`:data.compare?.mode==='grid'?`${view}:grid`:(data.compare?.mode==='plantTypes'?`${view}:plant`:view)+(data.ageSplit==='plan'?':plan':''); // the region grid keeps its own titles and options
  return spec;
}
function drawBars(data){
  const panel=$('#chart-panel'),type=data.chartType;
  const ranking=activeView==='status_rank';
  if(type==='none'&&!ranking){panel.hidden=true;panel.innerHTML='';return;}
  panel.hidden=false;
  if(type==='profile'){drawProfile(panel,data);return;}
  if(ranking?!(data.rows||[]).length&&!data.rankMulti:!(data.chart||[]).length){panel.innerHTML='<div class="empty-state">No chart data for this selection.</div>';return;}
  renderChart(panel,chartSpec(data));
}
// Figure links: a link that reopens this page with its filters, places, statuses and every chart
// setting (text edits, colours, hidden categories, options). The internal site replaces the hooks
// with its own URL and ?fig= parameter; elsewhere the link uses #fig= on this page.
const figureLinkHooks={
  link:async code=>`${location.origin}${location.pathname}#fig=${code}`,
  pending:async()=>{const h=location.hash;if(!h.startsWith('#fig='))return null;history.replaceState(null,'',location.pathname+location.search);return h.slice(5);},
  stamp:()=>'',
};
const figureRelease=()=>`${metadata?.latest_period||''}|${figureLinkHooks.stamp()}`;
function captureFigure(){
  const view=activeView;
  return {v:1,view,release:figureRelease(),
    selects:Object.fromEntries([...document.querySelectorAll('.filter-bar select[id]')].map(s=>[s.id,s.value])),
    checks:Object.fromEntries([...document.querySelectorAll('.filter-bar input[type=checkbox][id]')].map(i=>[i.id,i.checked])),
    places:selectedGeographies(),placesDragged:placeOrderDragged(),compare:getCompareState(view),
    // The changes actually chosen, never null: the default set can change between releases of this page.
    activity:activityCats??activityDefault(),activityOrdered,countryPicks:countryPicks[view]??null,restOfWorld:!!restOfWorld[view],countryShow:countryShow[view]||null,heatPick:heatPick[view]||null,charts:exportFigureState(view)};
}
async function applyFigure(state){
  if(!state||state.v!==1||!views.some(([id])=>id===state.view))return false;
  const view=state.view,selects=state.selects||{};
  viewFilterState[view]=Object.fromEntries(filterIds.map(id=>[id,selects[id]]).filter(([,v])=>v!=null));
  Object.entries(selects).forEach(([id,v])=>{const el=document.getElementById(id);if(el&&!filterIds.includes(id)&&[...el.options].some(o=>o.value===v))el.value=v;});
  Object.entries(state.checks||{}).forEach(([id,v])=>{const el=document.getElementById(id);if(el)el.checked=!!v;});
  if(state.places?.length){viewGeographyState[view]=state.places;viewPlaceDragged[view]=!!state.placesDragged;}
  setCompareState(view,state.compare);
  // Links made before the default changed saved null for "Default": that was the eight single changes,
  // so they reopen with those. A saved list matching today's default (in its order) shows as Default.
  {const OLD_ACTIVITY_DEFAULT=['Newly proposed','Re-proposed','Permitted','Started construction','Resumed construction','Started operating','Retired','Cancelled'];
    activityOrdered=!!state.activityOrdered;
    const saved=Array.isArray(state.activity)?state.activity:view==='activity'?OLD_ACTIVITY_DEFAULT:null,d=activityDefault();
    activityCats=saved&&!activityOrdered&&saved.length===d.length&&d.every(c=>saved.includes(c))?null:saved;fillActivityPicker();}if(state.countryPicks)countryPicks[view]=state.countryPicks;
  restOfWorld[view]=!!state.restOfWorld; // Rest of world (figure Options) is kept by the page, so the link carries it
  if(state.countryShow)countryShow[view]=state.countryShow;else delete countryShow[view];if(state.heatPick)heatPick[view]=state.heatPick;else delete heatPick[view];
  importFigureState(state.charts,view);
  $('#chart-panel')._chart=null; // so the shared title and legend edits are not cleared as the page changes
  setView(view);
  const note=document.createElement('p');note.className='figure-link-note';
  note.textContent=state.release&&state.release!==figureRelease()?`Opened from a shared link made with an earlier release (${String(state.release).split('|')[0]}); the data may have changed since.`:'Opened from a shared link.';
  $('#view-intro').append(note);
  return true;
}
async function applyPendingFigure(){
  try{const code=await figureLinkHooks.pending();if(code)await applyFigure(await decodeFigure(code));}
  catch{const note=document.createElement('p');note.className='figure-link-note';note.textContent='This shared link could not be opened; showing the dashboard as usual.';$('#view-intro').append(note);}
}
enableFigureLinks(async panel=>{
  try{const url=await figureLinkHooks.link(await encodeFigure(captureFigure()));
    showFigureLink(panel,url,'Opens this page with the same filters, places, statuses, colours and text edits, for anyone with access to the internal dashboard.');}
  catch(error){showFigureLink(panel,'',`The link could not be made: ${error.message||error}`);}
});
// Ember's coal generation and power-sector coal emissions from step 1 (the internal site's protected
// Country profile: key numbers (cards), four figures (capacity by status, the latest year's status
// changes, planned retirements with the country's pledges, the operating fleet's age), and a
// one-click PDF brief of the whole page.
// Coal units by age and technology: one circle per unit at its start year (circle area = capacity),
// a row per combustion technology. Red flags units past an age (35 years by default, the average age
// at which coal plants have retired globally; Options can change it) with no planned retirement;
// planned retirements in teal; the rest in light grey. swarm rows come from the worker as
// [age, MW, technology, plant, unit, planned retirement, status, start year, province/state, country/area].
function ageUnitSpec(swarm,place,now,base,src,what='Operating and mothballed units'){
  const h=s=>String(s??'').replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch])),capitalizeWord=t=>String(t).charAt(0).toUpperCase()+String(t).slice(1);
  // Location: province/state and country/area (the country is left out on a country's own chart). The
  // technology is the chart's row, so the tooltip names it only in the mixed Other / unknown row.
  const where=p=>[p.sub,p.country&&p.country!==place?p.country:''].filter(Boolean).join(', ')||p.country||'';
  const rowOf=t=>({subcritical:'Subcritical',supercritical:'Supercritical','ultra-supercritical':'Ultra-supercritical'}[t]||'Other / unknown');
  const units=swarm.map(([age,mw,tech,plant,unit,plan,status,start,sub,country])=>({x:start??(now-age),age,mw,row:rowOf(tech),tech,plant,unit,plan,status,sub,country}));
  const flagged=age=>{const F=`${age}+ years, no planned retirement`,PL='Planned retirement',Y=`Under ${age} years, no planned retirement`;
    const points=units.map(p=>({...p,series:p.plan!=null?PL:p.age>=age?F:Y})),flag=points.filter(p=>p.series===F),flagMw=flag.reduce((t,p)=>t+p.mw,0),nPlan=points.filter(p=>p.series===PL).length;
    return {points,series:[F,PL,Y],colors:{[F]:'#7F142A',[PL]:'#6E8C91',[Y]:'#C9CFD1'},shadeBefore:{x:now-age+0.5,label:`${age}+ years old`},
      source:src([`${flag.length.toLocaleString('en-US')} of ${points.length.toLocaleString('en-US')} units (${formatValue(flagMw/1000)} GW) are ${age} or more years old with no planned retirement; ${nPlan.toLocaleString('en-US')} have a planned retirement.`,points.some(p=>p.x<1950)?'Units that started before 1950 are shown at 1950.':''].filter(Boolean).join(' '))};};
  return {...base,kind:'swarm',...flagged(35),flagAge:35,flagAgeChoices:[20,25,30,35,40,45,50],withFlagAge:flagged,
    swarmRows:['Subcritical','Supercritical','Ultra-supercritical','Other / unknown'],legendFromSeries:true,xTitle:'Start year',xMin:1950,xMax:now,maxRowHalf:90,
    title:`Coal units in ${place} by age and technology`,subtitle:`${what} by start year and combustion technology; circle area reflects unit capacity`,
    tooltip:(i,ps)=>{const p=(ps?.points||units)[i],sw=ps?.colors?.[p.series]||'transparent';return `<strong>${h(p.plant)}${p.unit?` · ${h(p.unit)}`:''}</strong>`+[...(where(p)?[['Location',where(p)]]:[]),['Capacity',`${formatValue(p.mw)} MW`],['Start year',`${p.x} (${p.age} years)`],...(p.row==='Other / unknown'?[['Technology',capitalizeWord(p.tech)]]:[]),['Planned retirement',p.plan??'None'],...(p.status==='mothballed'?[['Status','Mothballed']]:[])].map(([k,v])=>`<div class="tip-row"><i style="background:${k==='Planned retirement'?sw:'transparent'};${k==='Planned retirement'?'':'outline:0'}"></i><span>${k}</span><b>${h(v)}</b></div>`).join('');}};
}
function profileSpecs(data){
  const P=data.profile,c=P.country,u=P.unit,rel=releaseLabel(P.release),slug=c.toLowerCase().replace(/[^a-z0-9]+/g,'-');
  const base=k=>({filename:`gcpt-profile-${slug}-${k}-${P.release.replace(' ','-').toLowerCase()}`,editKey:`profile:${c}:${k}`,unit:u,markers:[]});
  const src=note=>`Source: Global Energy Monitor, Global Coal Plant Tracker, ${rel}${note?`. ${note}`:''}`;
  const tip=(rows,name)=>i=>tooltipTable(rows[i].label,[{name:name||rows[i].label,value:rows[i].value,color:rows[i].color||'#016B83'}],u);
  const specs={},h=s=>String(s??'').replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch])),capitalizeWord=t=>String(t).charAt(0).toUpperCase()+String(t).slice(1);
  if(P.status.length){const col=seriesColors(P.status.map(r=>r.label),'statuses'),rows=P.status.map(r=>({...r,color:col[r.label]}));
    specs.status={...base('status'),kind:'hbar',rows,colors:{value:'#016B83'},title:`Coal power capacity in ${c} by status`,subtitle:[P.release,u].join(' · '),tooltip:tip(rows,'Capacity'),
      source:src('Pre-construction covers announced, pre-permit and permitted projects.')};}
  if(P.changes.length){const col=seriesColors(P.changes.map(r=>r.label),'changes'),rows=P.changes.map(r=>({...r,color:col[r.label]}));
    specs.changes={...base('changes'),kind:'hbar',rows,colors:{value:'#016B83'},title:`Status changes in ${c}, ${P.changeSpan}`,subtitle:['Capacity making each change',u].join(' · '),tooltip:tip(rows,'Capacity'),
      source:src('A unit can make more than one change in a year.')};}
  if(P.remain.length){const rows=P.remain.map(r=>({label:r.label,values:{'Still operating':r.value},ref:r.ref,unit:u})),last=rows.at(-1);
    const notes=['Today’s operating and mothballed fleet, less each unit’s planned retirement. Units without a planned retirement stay; no plant lifetime is assumed.',
      P.overdue>0?`${formatValue(P.overdue)} ${u} already past its planned retirement year is spread evenly over the next five years, from ${rows[1]?.label}–${rows[5]?.label??rows.at(-1)?.label}.`:''].filter(Boolean).join(' ');
    // Today's fleet is labelled at the start only when the line ends within 25% of it, so a nearly
    // flat line can still be compared; the line's end label always gives 2050.
    const startV=rows[0].values['Still operating'],endV=last.values['Still operating'],flat=startV>0&&Math.abs(startV-endV)/startV<=0.25;
    specs.retire={...base('remaining'),kind:'lines',timeSeries:true,rows,series:['Still operating'],colors:{'Still operating':'#7F142A'},area:true,markers:P.markers,...(flat?{valuesDefault:'ends'}:{}),
      title:`Coal capacity left in ${c} after planned retirements, ${rows[0].label}–${last.label}`,subtitle:['Operating and mothballed capacity',u].join(' · '),
      legend:[{name:'Still operating',color:'#7F142A'},...P.markers.map(m=>({name:m.kind==='netzero'?'Net-zero target':'Coal phaseout pledge',color:m.kind==='netzero'?'#4A57A8':'#7F142A',shape:'line'}))],
      tooltip:i=>tooltipTable(rows[i].label,[{name:'Still operating',value:rows[i].values['Still operating'],color:'#7F142A'},{name:'Retired by plan',value:rows[i].ref-rows[i].values['Still operating'],color:'#FE4F2D'}],u),source:src(notes)};}
if(P.age.length){const rows=P.age;
    specs.age={...base('age'),kind:'stacked-v',rows,series:P.techs,toggle:true,toggleKey:`profile:${c}:age`,colorScheme:'tech',ageBands:true,xTitle:'Years',yTitle:u,
      title:`Age of operating coal plants in ${c}`,subtitle:['Operating and mothballed capacity by plant age and combustion technology',u].join(' · '),
      tooltip:(i,p)=>{const r=p.rows[i],items=p.activeSeries.filter(s=>Number(r.values[s])).map(s=>({name:s,value:r.values[s],color:p.colors[s]}));return tooltipTable(`${r.label} years`,items,u);},
      source:src(P.avgAge!=null?`Capacity-weighted average age: ${P.avgAge.toFixed(1)} years.`:'')};}
  return specs;
}
const PROFILE_EMPTY={status:'No operating, mothballed or proposed capacity.',changes:'No status changes in the latest year.',retire:'No operating or mothballed capacity.',age:'No operating or mothballed units.'};
function drawProfile(panel,data){
  const P=data.profile,specs=profileSpecs(data),h=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  panel._chart=null; // the page's own charts sit in sub-panels
  panel.innerHTML=`<div class="profile-head"><button type="button" class="download-button profile-pdf">Download profile (PDF)</button></div>`
    +`<div class="profile-grid">${Object.keys(PROFILE_EMPTY).map(k=>`<div class="panel chart-panel profile-chart" data-k="${k}"></div>`).join('')}</div>`
    +(P.utilNote?`<p class="profile-note">${h(P.utilNote)}</p>`:'');
  Object.keys(PROFILE_EMPTY).forEach(k=>{const el=panel.querySelector(`.profile-chart[data-k="${k}"]`);if(specs[k])renderChart(el,{...specs[k],minScale:.8});else el.innerHTML=`<div class="empty-state">${h(PROFILE_EMPTY[k])}</div>`;});
  const button=panel.querySelector('.profile-pdf');
  button.onclick=async()=>{button.disabled=true;const label=button.textContent;button.textContent='Preparing PDF…';
    try{
      await exportBrief({title:`Coal power in ${P.country}`,subtitle:`Global Coal Plant Tracker, ${releaseLabel(P.release)} · Country profile`,
        cards:(data.cards||[]).map(c=>({label:String(c.label).replace(' · ',': ').replaceAll(' · ',', '),value:c.value})),specs:Object.keys(PROFILE_EMPTY).map(k=>specs[k]).filter(Boolean),
        notes:P.utilNote,footer:`Global Energy Monitor · Global Coal Plant Tracker, ${releaseLabel(P.release)}`,
        filename:`gcpt-profile-${P.country.toLowerCase().replace(/[^a-z0-9]+/g,'-')}-${P.release.replace(' ','-').toLowerCase()}`});
    }catch(error){alert(error.message||'The PDF could not be created.');}
    finally{button.disabled=false;button.textContent=label;}};
}
// The profile's country picker, filled once from the release's countries.
function fillProfileCountries(){const sel=$('#filter-country');if(!sel||sel.options.length||!metadata)return;const list=metadata.countries||[];optionList(sel,list,list.includes('China')?'China':list[0]);}
// fetch), passed on to the dashboard build for the Capacity factor & emissions page.
function emberBundle(references){
  try{
    const parse=t=>{if(!t)return null;const p=JSON.parse(t);return (Array.isArray(p)?p:(p.data||[])).filter(r=>String(r.series).toLowerCase()==='coal');};
    const accessed=new Date().toLocaleDateString('en-GB',{day:'numeric',month:'long',year:'numeric'});
    return JSON.stringify({generation:parse(references?.ember),emissions:parse(references?.emissions),monthly:parse(references?.monthly),accessed});
  }catch{return null;}
}
// Units page: every unit in the selected place, its status each half-year as a strip of coloured
// cells, and the change it made in a chosen period (the same change key as Status changes). Filters,
// sorting, the unit's history and the CSV download all run here on the rows the worker sent.
const UNIT_STATUS=[['A','announced','#F4C7C3'],['P','pre-permit','#E89B95'],['M','permitted','#D8655F'],['C','construction','#A83A3F'],['O','operating','#004F61'],['B','mothballed','#6E8C91'],['R','retired','#9AA6AA'],['S','shelved','#E8C48A'],['X','cancelled','#D5D9DA']];
const unitsUI={search:'',status:'',country:'',change:'',period:'',sort:'mw',dir:-1,shown:100,open:null};
function drawUnits(data){
  const panel=$('#chart-panel'),h=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  $('#summary-cards').replaceChildren();$('#table-panel').hidden=true;$('#download-view').disabled=true;
  const built=data.unitsBuilt?new Date(data.unitsBuilt):null,when=built&&!isNaN(built)?built.toLocaleString('en-GB',{day:'numeric',month:'short',year:'numeric',hour:'2-digit',minute:'2-digit',timeZone:'UTC'})+' UTC':'';
  const head=`<div class="units-source"><b>GCPT ${h(releaseLabel(metadata.latest_period))} release</b> (data to ${h(metadata.latest_period)})${when?` · dashboard built ${h(when)}`:''}${data.unitsSources?.length?` · from ${data.unitsSources.map(h).join(' and ')}`:''}</div>`;
  if(data.unitsMissing||!data.units){panel.innerHTML=head+'<div class="empty-state">This published dashboard was made before the Units page and doesn’t include unit histories. Publish the release again to see it.</div>';return;}
  const U=data.units,C=U.cols,n=U.history.length,periods=U.periods,word={},color={};UNIT_STATUS.forEach(([k,w,c])=>{word[k]=w;color[k]=c;});
  const nameOf=k=>k==='-'?'XXX':word[k];
  // Periods to compare: years (H2 to H2, as on Status changes) and every half-year.
  const pairs=[];periods.forEach((p,i)=>{if(p.startsWith('H2 ')){const j=periods.lastIndexOf(`H2 ${Number(p.slice(3))-1}`);if(j>=0)pairs.push([j,i,`${p.slice(3)} (H2 ${Number(p.slice(3))-1} to H2 ${p.slice(3)})`]);}});
  // An H1 release still has a current-year annual value: H2 of the previous year to that H1.
  const latest=periods.at(-1);if(latest?.startsWith('H1 ')){const year=Number(latest.slice(3)),j=periods.lastIndexOf(`H2 ${year-1}`);if(j>=0)pairs.push([j,periods.length-1,`${year} (H2 ${year-1} to ${latest})`]);}
  const halves=periods.slice(1).map((p,k)=>[k,k+1,`${periods[k]} to ${p}`]);
  const allPairs=[...pairs.reverse(),...halves.reverse()];
  if(!unitsUI.period||!allPairs.some(x=>x[2]===unitsUI.period))unitsUI.period=allPairs[0]?.[2]||'';
  const pick=allPairs.find(x=>x[2]===unitsUI.period)||allPairs[0];
  const changeAt=(i,[a,b])=>{const f=U.history[i][a],t=U.history[i][b];return U.key[nameOf(f)+nameOf(t)]||(f===t?'No change':`${nameOf(f)} → ${nameOf(t)}`);};
  const changes=[...new Set(Object.values(U.key))].filter(c=>c&&c!=='No change'&&c!=='[check]').sort();
  const statuses=[...new Set(C.status.filter(Boolean))].sort(),countries=[...new Set(C.country.filter(Boolean))].sort();
  if(unitsUI.country&&!countries.includes(unitsUI.country))unitsUI.country='';
  const opts=(list,val,any)=>`<option value="">${any}</option>`+list.map(x=>`<option${x===val?' selected':''}>${h(x)}</option>`).join('');
  const controls=`<div class="units-filters">
    <label>Search<input type="search" data-u="search" value="${h(unitsUI.search)}" placeholder="Plant, unit or ID"></label>
    <label>Status today<select data-u="status">${opts(statuses,unitsUI.status,'Any')}</select></label>
    <label>Country/area<select data-u="country">${opts(countries,unitsUI.country,'All')}</select></label>
    <label>Change<select data-u="change">${opts(changes,unitsUI.change,'Any (show all units)')}</select></label>
    <label>Period<select data-u="period">${allPairs.map(x=>`<option${x[2]===unitsUI.period?' selected':''}>${h(x[2])}</option>`).join('')}</select></label></div>`;
  const q=unitsUI.search.trim().toLowerCase();
  let idx=[];for(let i=0;i<n;i++){
    if(unitsUI.status&&C.status[i]!==unitsUI.status)continue;
    if(unitsUI.country&&C.country[i]!==unitsUI.country)continue;
    if(unitsUI.change&&changeAt(i,pick)!==unitsUI.change)continue;
    if(q&&![C.plant[i],C.unit[i],C.id[i]].some(v=>String(v??'').toLowerCase().includes(q)))continue;
    idx.push(i);}
  const sortKey={plant:i=>`${C.plant[i]} ${C.unit[i]}`,country:i=>`${C.country[i]} ${C.sub[i]||''}`,sub:i=>C.sub[i]||'',mw:i=>C.mw[i]??-1,status:i=>C.status[i]||'',tech:i=>C.tech[i]||'',start:i=>C.start[i]??-1,planned:i=>C.planned[i]??-1,change:i=>changeAt(i,pick)}[unitsUI.sort]||(i=>C.mw[i]??-1);
  idx.sort((a,b)=>{const x=sortKey(a),y=sortKey(b);return (x<y?-1:x>y?1:0)*unitsUI.dir;});
  const gw=idx.reduce((t,i)=>t+(C.mw[i]||0),0)/1000;
  const cols=[['plant','Plant · unit'],['country','Country/area'],['sub','Province/state'],['mw','MW'],['status','Status'],['tech','Technology'],['start','Start'],['change',`Change, ${pick?pick[2].replace(/ \(.*\)/,''):''}`],['strip',`Status, ${periods[0]} → ${periods.at(-1)}`]];
  const th=cols.map(([k,t])=>`<th${k==='strip'?'':` data-sort="${k}"`} class="${['mw','start'].includes(k)?'num':''}${unitsUI.sort===k?' sorted':''}">${h(t)}${unitsUI.sort===k?(unitsUI.dir>0?' ▲':' ▼'):''}</th>`).join('');
  const strip=i=>`<span class="units-strip">${[...U.history[i]].map((k,j)=>`<i title="${h(periods[j])}: ${k==='-'?'not in tracker':h(word[k])}" style="${k==='-'?'':`background:${color[k]}`}"${k==='-'?' class="none"':''}></i>`).join('')}</span>`;
  const detail=i=>{const hist=U.history[i],rows=[];for(let j=1;j<hist.length;j++)if(hist[j]!==hist[j-1])rows.push(`<tr><td>${h(periods[j-1])} to ${h(periods[j])}</td><td>${h(U.key[nameOf(hist[j-1])+nameOf(hist[j])]||'')}</td><td>${hist[j-1]==='-'?'—':h(word[hist[j-1]])} → ${h(word[hist[j]]||'—')}</td></tr>`);
    const facts=[['GEM unit ID',C.id[i]],['Plant type',C.ptype[i]],['Captive',C.captive[i]],['Start year',C.start[i]],['Retired year',C.retired[i]],['Planned retirement',C.planned[i]]].filter(([,v])=>v!=null&&v!=='').map(([k,v])=>`<span><em>${k}</em> ${h(v)}</span>`).join('');
    return `<tr class="units-detail"><td colspan="${cols.length}"><div class="units-facts">${facts}${C.wiki[i]?`<a href="${h(C.wiki[i])}" target="_blank" rel="noopener">GEM.wiki page</a>`:''}</div>${rows.length?`<table class="units-history"><thead><tr><th>Period</th><th>Change</th><th>Status</th></tr></thead><tbody>${rows.join('')}</tbody></table>`:'<p>No status changes recorded since '+h(periods[0])+'.</p>'}</td></tr>`;};
  const body=idx.slice(0,unitsUI.shown).map(i=>{const ch=changeAt(i,pick);
    return `<tr data-i="${i}" class="units-row${unitsUI.open===i?' open':''}"><td><b>${h(C.plant[i])}</b>${C.unit[i]&&C.unit[i]!=='--'?` <span class="muted">· ${h(C.unit[i])}</span>`:''}</td><td class="units-place">${h(C.country[i])}</td><td class="units-place">${h(C.sub[i]||'')}</td><td class="num">${C.mw[i]!=null?formatNumber(C.mw[i]):''}</td><td>${h(statusLabel(C.status[i]||''))}</td><td>${h(C.tech[i]||'')}</td><td class="num">${C.start[i]??''}</td><td${ch==='No change'?' class="muted"':''}>${h(ch)}</td><td>${strip(i)}</td></tr>`+(unitsUI.open===i?detail(i):'');}).join('');
  const legend=`<div class="units-legend">${UNIT_STATUS.map(([,w,c])=>`<span><i style="background:${c}"></i>${h(statusLabel(w))}</span>`).join('')}<span><i class="none"></i>Not in tracker</span></div>`;
  panel.innerHTML=head+controls+`<div class="units-summary"><span><b>${idx.length.toLocaleString('en-US')} units</b> · ${formatValue(gw)} GW · ${h(unitsUI.country||(data.unitsPlace==='Global'?'worldwide':data.unitsPlace))}</span><button type="button" class="download-button units-csv">Download CSV</button></div>`+legend
    +`<div class="units-wrap"><table class="units-table"><thead><tr>${th}</tr></thead><tbody>${body||`<tr><td colspan="${cols.length}" class="muted">No units match these filters.</td></tr>`}</tbody></table></div>`
    +(idx.length>unitsUI.shown?`<button type="button" class="units-more">${idx.length-unitsUI.shown<=500?`Show the remaining ${(idx.length-unitsUI.shown).toLocaleString('en-US')}`:`Show 500 more of ${(idx.length-unitsUI.shown).toLocaleString('en-US')}`}</button>`:'');
  const redraw=()=>drawUnits(data);
  panel.querySelectorAll('[data-u]').forEach(el=>el.addEventListener(el.tagName==='INPUT'?'input':'change',()=>{unitsUI[el.dataset.u]=el.value;unitsUI.shown=100;unitsUI.open=null;
    if(el.tagName==='INPUT'){clearTimeout(drawUnits.t);drawUnits.t=setTimeout(()=>{redraw();const s=$('#chart-panel input[data-u="search"]');if(s){s.focus();s.setSelectionRange(s.value.length,s.value.length);}},250);}else redraw();}));
  panel.querySelectorAll('th[data-sort]').forEach(el=>el.addEventListener('click',()=>{const k=el.dataset.sort;unitsUI.dir=unitsUI.sort===k?-unitsUI.dir:(['mw','start','planned'].includes(k)?-1:1);unitsUI.sort=k;redraw();}));
  panel.querySelectorAll('tr.units-row').forEach(el=>el.addEventListener('click',e=>{if(e.target.closest('a'))return;const i=Number(el.dataset.i);unitsUI.open=unitsUI.open===i?null:i;redraw();}));
  panel.querySelector('.units-more')?.addEventListener('click',()=>{unitsUI.shown+=500;redraw();});
  panel.querySelector('.units-csv').addEventListener('click',()=>{
    const esc=v=>{const t=String(v??'');return /[",\n]/.test(t)?`"${t.replace(/"/g,'""')}"`:t;};
    const header=['GEM unit/phase ID','Plant name','Unit name','Country/Area','Subnational unit (province, state)','Capacity (MW)','Status','Combustion technology','Plant type','Captive','Start year','Retired year','Planned retirement','Wiki URL',`Change ${pick?.[2]||''}`,...periods];
    const lines=[header.map(esc).join(',')].concat(idx.map(i=>[C.id[i],C.plant[i],C.unit[i],C.country[i],C.sub[i],C.mw[i],C.status[i],C.tech[i],C.ptype[i],C.captive[i],C.start[i],C.retired[i],C.planned[i],C.wiki[i],changeAt(i,pick),...[...U.history[i]].map(k=>k==='-'?'':word[k])].map(esc).join(',')));
    const blob=new Blob(['﻿'+lines.join('\n')],{type:'text/csv'}),a=document.createElement('a');
    a.href=URL.createObjectURL(blob);a.download=`gcpt-units-${String(data.unitsPlace||'all').toLowerCase().replace(/[^a-z0-9]+/g,'-')}-${metadata.latest_period.replace(' ','-').toLowerCase()}.csv`;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);});
}
// Step 3, Summary tables: GEM's published summary tables, built (in the worker) from the same GCPT as
// this dashboard and checked against it. Each table can be previewed as it will look in its Google
// Sheet, all of them download as one Excel file, and on the Apps Script site a publisher can write
// them to their sheets (each tab is copied to a backup spreadsheet first).
const summaryUI={period:'',release:'',lastYear:null,plannedFrom:null,plannedTo:2040,pick:0,open:null,xlsx:false,log:{},busy:false};
function summaryParams(){
  // A PM can build more than one update without reloading the page. Never carry dates, logs or the
  // selected preview from the preceding release into the next set of published tables.
  if(metadata&&summaryUI.period!==metadata.latest_period){const label=releaseLabel(metadata.latest_period);Object.assign(summaryUI,{period:metadata.latest_period,release:label,lastYear:Number(String(metadata.latest_period).slice(-4)),plannedFrom:Number(String(label).slice(-4))||Number(String(metadata.latest_period).slice(-4)),plannedTo:2040,pick:0,open:null,xlsx:false,log:{},busy:false});}
  return {sum_release:summaryUI.release,sum_last_year:summaryUI.lastYear,sum_planned_from:summaryUI.plannedFrom,sum_planned_to:summaryUI.plannedTo,sum_xlsx:summaryUI.xlsx};
}
function drawSummary(data){
  const panel=$('#chart-panel'),h=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  $('#summary-cards').replaceChildren();$('#table-panel').hidden=true;$('#download-view').disabled=true;
  if(data.summaryMissing||!data.summary){panel.innerHTML='<div class="empty-state">Summary tables are made from the GCPT used to build this dashboard. Build the dashboard from the GCPT (New update), then open this page.</div>';return;}
  const S=data.summary,T=S.tables,canWrite=typeof serverCall==='function'&&typeof canPublish!=='undefined'&&canPublish;
  if(data.summaryXlsx){summaryUI.xlsx=false;const bytes=Uint8Array.from(atob(data.summaryXlsx),c=>c.charCodeAt(0)),a=document.createElement('a');
    a.href=URL.createObjectURL(new Blob([bytes],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'}));a.download=`gcpt-summary-tables-${String(S.release).toLowerCase().replace(/[^a-z0-9]+/g,'-')}.xlsx`;a.click();delete data.summaryXlsx;setTimeout(()=>URL.revokeObjectURL(a.href),2000);}
  const fmt=v=>typeof v==='number'?new Intl.NumberFormat('en-US',{maximumFractionDigits:0}).format(v):h(v);
  const sheetId=u=>(String(u).match(/\/d\/([^/]+)/)||[])[1]||'';
  const nDiff=T.filter(t=>t.check.status==='Differs').length;
  const nCompared=T.filter(t=>t.check.against).length,nInternal=T.length-nCompared;
  const badge=st=>`<span class="sum-badge ${st==='Differs'?'bad':st==='Matches'?'good':'ok'}">${h(st==='Totals add up'?'Totals add up · no dashboard equivalent':st==='Matches'?'Matches the dashboard':'Differs')}</span>`;
  const settings=`<div class="units-filters sum-settings">
    <label>Release date in row 4<input data-s="release" value="${h(summaryUI.release)}"></label>
    <label>By-year tables end in<input data-s="lastYear" type="number" value="${summaryUI.lastYear}" style="min-width:90px"></label>
    <label>Planned retirements from<input data-s="plannedFrom" type="number" value="${summaryUI.plannedFrom}" style="min-width:90px"></label>
    <label>to<input data-s="plannedTo" type="number" value="${summaryUI.plannedTo}" style="min-width:90px"></label>
    <button type="button" class="units-more sum-apply">Rebuild tables</button></div>`;
  const notes=(S.notes||[]).map(n=>`<div class="sum-note">${h(n)}</div>`).join('');
  const issuesOf=t=>[...t.check.internal,...t.check.diffs];
  const rows=T.map((t,i)=>{const n=issuesOf(t).length,open=summaryUI.open===i,log=summaryUI.log[i];
    return `<tr class="units-row${open?' open':''}" data-i="${i}"><td><b>${h(t.worksheet_name||t.title)}</b>${t.worksheet_name?'':' <span class="muted">· first tab</span>'}</td><td>${badge(t.check.status)}${n?` <span class="muted">${n.toLocaleString('en-US')} cell${n>1?'s':''}</span>`:''}</td><td class="muted">${h(t.check.against||'Its own totals')}</td><td><a href="${h(t.sheet_url)}" target="_blank" rel="noopener">Sheet</a></td><td><button type="button" class="sum-preview" data-i="${i}">Preview</button></td>${canWrite?`<td class="sum-log">${h(log||'')}</td>`:''}</tr>`
      +(open?`<tr class="units-detail"><td colspan="${canWrite?6:5}">${t.check.notes.map(n=>`<p class="sum-note">${h(n)}</p>`).join('')}${n?`<table class="units-history"><thead><tr><th>Row</th><th>Column</th><th>Table</th><th>Expected</th><th></th></tr></thead><tbody>${issuesOf(t).slice(0,60).map(d=>`<tr><td>${h(d.row)}</td><td>${h(d.column)}</td><td>${d.table==null?'':fmt(d.table)}</td><td>${d.expected==null?'':fmt(d.expected)}</td><td>${h(d.why)}</td></tr>`).join('')}</tbody></table>${n>60?`<p class="muted">…and ${n-60} more.</p>`:''}`:'<p>No differences.</p>'}</td></tr>`:'');}).join('');
  const t=T[Math.min(summaryUI.pick,T.length-1)],yearCol=x=>/^\d{4}$/.test(x);
  const preview=`<div class="sum-preview-box"><div class="sum-preview-head"><b>${h(t.title)}</b>${t.worksheet_name?` <span class="muted">· tab “${h(t.worksheet_name)}”</span>`:''}<a href="${h(t.sheet_url)}" target="_blank" rel="noopener">Open the Google Sheet</a>${canWrite?`<button type="button" class="sum-write-one" data-i="${T.indexOf(t)}">Write this table</button>`:''}</div>
    <div class="sum-row4">${h(S.release_line)}</div><div class="sum-sheet"><table><thead><tr>${t.headers.map(x=>`<th class="${yearCol(x)?'num':''}">${h(x)}</th>`).join('')}</tr></thead><tbody>${t.rows.map(r=>{const tot=String(r[0]).trim().toUpperCase()==='TOTAL';return `<tr${tot?' class="total"':''}>${r.map((v,j)=>`<td${j?' class="num"':''}>${j?fmt(v):h(v)}</td>`).join('')}</tr>`;}).join('')}</tbody></table></div>
    <p class="muted">Rows 1–7 of each sheet (title and notes) stay as they are; only the release date in row 4 changes. The table is written from row 8.</p></div>`;
  panel.innerHTML=`<div class="units-source"><b>Summary tables for the GCPT ${h(S.release)} release</b> · built from ${h(S.source)}, the GCPT used for this dashboard · ${T.length} tables in ${new Set(T.map(x=>sheetId(x.sheet_url))).size} Google Sheets</div>`+settings+notes
    +`<div class="units-summary"><span><b>${nDiff?`${nDiff} of ${T.length} tables need review`:`${nCompared} tables match the dashboard${nInternal?` · ${nInternal} pass internal checks`:''}`}</b>${nDiff?' · open a table to see where':nInternal?' · those tables have no direct dashboard equivalent':''}</span><span class="sum-actions"><button type="button" class="download-button sum-xlsx">Download Excel (all tables)</button>${canWrite?`<button type="button" class="download-button sum-write-all">Write all to Google Sheets</button>`:''}</span></div>`
    +`<div class="units-wrap"><table class="units-table sum-table"><thead><tr><th>Table (tab)</th><th>Check</th><th>Compared with</th><th></th><th></th>${canWrite?'<th>Written</th>':''}</tr></thead><tbody>${rows}</tbody></table></div>`+preview
    +(canWrite?'':'<p class="muted">Writing to Google Sheets is available to publishers on the Apps Script site.</p>');
  const redraw=()=>drawSummary(data);
  panel.querySelectorAll('tr.units-row').forEach(el=>el.addEventListener('click',e=>{if(e.target.closest('a,button'))return;const i=+el.dataset.i;summaryUI.open=summaryUI.open===i?null:i;redraw();}));
  panel.querySelectorAll('.sum-preview').forEach(b=>b.addEventListener('click',()=>{summaryUI.pick=+b.dataset.i;redraw();panel.querySelector('.sum-preview-box')?.scrollIntoView({behavior:'smooth',block:'start'});}));
  panel.querySelector('.sum-apply').addEventListener('click',()=>{panel.querySelectorAll('[data-s]').forEach(el=>{summaryUI[el.dataset.s]=el.type==='number'?Number(el.value):el.value.trim();});summaryUI.log={};renderView();});
  panel.querySelector('.sum-xlsx').addEventListener('click',()=>{summaryUI.xlsx=true;renderView();});
  const write=async list=>{
    if(summaryUI.busy)return;
    const sheets=new Set(list.map(i=>sheetId(T[i].sheet_url))).size;
    if(!confirm(`Write ${list.length} table${list.length>1?'s':''} to ${sheets} Google Sheet${sheets>1?'s':''} for the ${S.release} release?\n\nEach tab is first copied to a new backup spreadsheet in the release folder. Rows 1–7 are kept; the release date in row 4 is updated.`))return;
    summaryUI.busy=true;
    try{
      const backup=await serverCall('createSummaryBackup',S.release);
      for(const i of list){const x=T[i];summaryUI.log[i]='Writing…';redraw();
        try{await serverCall('writeSummaryTable',{backupId:backup.id,release:S.release,sheetUrl:x.sheet_url,worksheetName:x.worksheet_name,headers:x.headers,rows:x.rows});summaryUI.log[i]=`Written ${new Date().toLocaleTimeString('en-GB',{hour:'2-digit',minute:'2-digit'})}`;}
        catch(e){summaryUI.log[i]=`Failed: ${e.message||e}`;}
        redraw();}
      summaryUI.log.backup=backup.url;
      if(typeof releaseInfo!=='undefined'&&releaseInfo?.id&&!editing)serverCall('recordSummaryWrite',releaseInfo.id,backup.id).catch(()=>{});
    }catch(e){alert(`Could not start writing: ${e.message||e}`);}
    finally{summaryUI.busy=false;redraw();}
  };
  panel.querySelector('.sum-write-all')?.addEventListener('click',()=>write(T.map((_,i)=>i)));
  panel.querySelector('.sum-write-one')?.addEventListener('click',e=>write([+e.currentTarget.dataset.i]));
  if(summaryUI.log.backup)panel.querySelector('.units-summary').insertAdjacentHTML('afterend',`<p class="sum-note">Backups of the previous tables: <a href="${h(summaryUI.log.backup)}" target="_blank" rel="noopener">backup spreadsheet</a>.</p>`);
}
// Step 4, Public dashboard: GEM's public GCPT dashboard (GlobalEnergyMonitor/GCPT-dashboard-v2)
// built from this dashboard's units, checked against this dashboard, compared with what is online
// now, then handed over as a pull request (Apps Script site) and as the four download files the
// Flourish charts link to. Everything can also be downloaded as a zip.
const PUBLIC_REPO='GlobalEnergyMonitor/GCPT-dashboard-v2';
const PUBLIC_FLOURISH=[['28341797','Cumulative capacity'],['28341814','Added, retired and net change'],['28341833','Status over time'],['28341844','Age and technology']];
const publicUI={period:'',repo:null,repoKey:'',repoSent:'',repoError:'',loading:false,open:null,action:'',busy:false,log:{},show:'movers'};
function publicParams(){
  if(metadata&&publicUI.period!==metadata.latest_period)Object.assign(publicUI,{period:metadata.latest_period,open:null,action:'',busy:false,log:{}});
  const p={pub_repo_key:publicUI.repoKey||undefined,pub_zip:publicUI.action==='zip',pub_files:['pr','drive'].includes(publicUI.action)};
  if(publicUI.repo&&publicUI.repoSent!==publicUI.repoKey){p.pub_repo=publicUI.repo;publicUI.repoSent=publicUI.repoKey;}
  return p;
}
// The repo's current config files and the status data now online: through Apps Script (works for a
// private repo with GITHUB_TOKEN) or, on the test site, straight from GitHub.
async function loadPublicRepo(){
  if(publicUI.loading)return;publicUI.loading=true;publicUI.repoError='';
  try{
    let repo;
    if(typeof serverCall==='function')repo=await serverCall('getPublicRepoFiles');
    else{
      const raw=f=>fetch(`https://raw.githubusercontent.com/${PUBLIC_REPO}/main/public/assets/${f}`,{cache:'no-store'}).then(r=>{if(!r.ok)throw new Error(`${f}: HTTP ${r.status}`);return r.text();});
      const [chart,page,text]=await Promise.all([raw('chart-config.json'),raw('page-config.json'),raw('text-config.json')]);
      const live=Object.values(JSON.parse(chart)).map(c=>c.dataset).find(d=>/_status_over_time$/.test(d||''));
      repo={chart,page,text,live_dataset:live||'',live_status:live?await raw(`data/${live}.json`):'[]',source:'GitHub (main, read directly)',sha:''};
    }
    repo.loaded_at=new Date().toISOString();
    publicUI.repo=repo;publicUI.repoKey=`${repo.sha||''}|${repo.loaded_at}`;publicUI.repoSent='';
  }catch(e){publicUI.repoError=e.message||String(e);}
  finally{publicUI.loading=false;if(activeView==='public')renderView();}
}
function drawPublic(data){
  const panel=$('#chart-panel'),h=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  $('#summary-cards').replaceChildren();$('#table-panel').hidden=true;$('#download-view').disabled=true;
  if(data.publicMissing||!data.public){panel.innerHTML=`<div class="empty-state">${h(data.publicMissing||'The public dashboard could not be built.')}</div>`;return;}
  if(data.publicNeedsRepo&&publicUI.repo){publicUI.repoSent='';renderView();return;}
  if(!publicUI.repo&&!publicUI.repoError&&!publicUI.loading)void loadPublicRepo();
  const P=data.public,S=P.settings,canWrite=typeof serverCall==='function'&&typeof canPublish!=='undefined'&&canPublish;
  const gw=v=>v==null?'—':new Intl.NumberFormat('en-US',{minimumFractionDigits:1,maximumFractionDigits:1}).format(v);
  const save=(b64,name,type)=>{const bytes=Uint8Array.from(atob(b64),c=>c.charCodeAt(0)),a=document.createElement('a');a.href=URL.createObjectURL(new Blob([bytes],{type}));a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2000);};
  const redraw=()=>drawPublic(data);
  // Hand-overs: a zip for anyone; on the Apps Script site, publishers write the download files and open the pull request.
  if(data.publicZip&&publicUI.action==='zip'){publicUI.action='';save(data.publicZip,`gcpt-public-dashboard-${S.slug}.zip`,'application/zip');delete data.publicZip;}
  if(data.publicFiles&&['pr','drive'].includes(publicUI.action)&&canWrite&&!publicUI.busy){
    const action=publicUI.action,files=data.publicFiles;publicUI.action='';delete data.publicFiles;publicUI.busy=true;publicUI.log[action]='Working…';
    (async()=>{try{
      if(action==='pr'){const pr=await serverCall('openPublicPullRequest',S.half+' '+S.year,files.files,publicUI.repo?.sha||'');publicUI.log.pr=pr;
        if(typeof releaseInfo!=='undefined'&&releaseInfo?.id&&!editing)serverCall('recordPublicStep',releaseInfo.id,{publicPr:pr.url}).catch(()=>{});}
      else{const out=await serverCall('writePublicDownloads',S.half+' '+S.year,files.downloads);publicUI.log.drive=out;
        if(typeof releaseInfo!=='undefined'&&releaseInfo?.id&&!editing)serverCall('recordPublicStep',releaseInfo.id,{publicDownloadsAt:new Date().toISOString()}).catch(()=>{});}
    }catch(e){publicUI.log[action]={error:e.message||String(e)};}
    finally{publicUI.busy=false;redraw();}})();
  }
  const checks=P.checks||[],bad=checks.filter(c=>c.status==='Differs').length,expected=checks.filter(c=>c.status==='Expected differences').length;
  const badge=st=>`<span class="sum-badge ${st==='Differs'?'bad':st==='Matches'?'good':'ok'}">${h(st==='Matches'?'Matches the dashboard':st)}</span>`;
  const checkRows=checks.map((c,i)=>{const open=publicUI.open===i;
    return `<tr class="units-row${open?' open':''}" data-i="${i}"><td><b>${h(c.name)}</b></td><td>${badge(c.status)}${c.differing?` <span class="muted">${c.differing.toLocaleString('en-US')} of ${c.compared.toLocaleString('en-US')} values · ${c.places} place${c.places>1?'s':''}</span>`:` <span class="muted">${c.compared.toLocaleString('en-US')} values</span>`}</td></tr>`
      +(open?`<tr class="units-detail"><td colspan="2"><p class="sum-note">${h(c.note)}</p>${c.diffs.length?`<table class="units-history"><thead><tr><th>Place</th><th>Year</th><th>Value</th><th>Public (GW)</th><th>This dashboard (GW)</th></tr></thead><tbody>${c.diffs.slice(0,60).map(d=>`<tr><td>${h(d.place)}</td><td>${h(d.year)}</td><td>${h(d.column)}</td><td>${gw(d.public)}</td><td>${gw(d.explorer)}</td></tr>`).join('')}</tbody></table>${c.diffs.length>60?`<p class="muted">First 60 of ${c.differing.toLocaleString('en-US')}, largest first.</p>`:''}`:''}</td></tr>`:'');}).join('');
  // What changes online: the headline numbers, now and after the update.
  let live='';
  if(publicUI.loading&&!publicUI.repo)live='<p class="muted">Reading the public dashboard’s current files…</p>';
  else if(!publicUI.repo)live=`<div class="sum-note">Could not read the public dashboard’s current files${publicUI.repoError?`: ${h(publicUI.repoError)}`:''}. The checks above still apply; the comparison, the country summaries and the pull request need them. <button type="button" class="units-more pub-reload">Try again</button></div>`;
  else if(P.live?.available){
    const L=P.live,key=['Global','China','India'],delta=r=>Math.abs((r.operating_new??0)-(r.operating_live??0))+Math.abs((r.development_new??0)-(r.development_live??0));
    let rows=L.rows;
    if(publicUI.show==='movers')rows=[...rows.filter(r=>key.includes(r.place)).sort((a,b)=>key.indexOf(a.place)-key.indexOf(b.place)),...rows.filter(r=>!key.includes(r.place)&&delta(r)>=0.05).sort((a,b)=>delta(b)-delta(a)).slice(0,20)];
    const cell=(a,b)=>{const d=a==null||b==null?null:b-a;return `<td class="num">${gw(a)}</td><td class="num"><b>${gw(b)}</b>${d!=null&&Math.abs(d)>=0.05?` <span class="${d>0?'pub-up':'pub-down'}">${d>0?'+':''}${gw(d)}</span>`:''}</td>`;};
    live=`<h3 class="pub-h">What changes on the public dashboard</h3><p class="muted">The three headline numbers for each place, online now (${h(L.live_label)} data) and after this update (${h(L.new_label)} data). ${L.added.length?`New places: ${h(L.added.join(', '))}. `:''}${L.removed.length?`Places no longer listed: ${h(L.removed.join(', '))}. `:''}</p>
      <div class="units-filters"><label>Show<select class="pub-show"><option value="movers"${publicUI.show==='movers'?' selected':''}>Global, China, India and the biggest changes</option><option value="all"${publicUI.show==='all'?' selected':''}>All ${L.rows.length} places</option></select></label></div>
      <div class="units-wrap"><table class="units-table pub-table"><thead><tr><th rowspan="2">Place</th><th colspan="2">Operating (GW)</th><th colspan="2">Under development (GW)</th><th colspan="2">Change since 2015 (GW)</th></tr><tr><th>Now</th><th>Update</th><th>Now</th><th>Update</th><th>Now</th><th>Update</th></tr></thead><tbody>${rows.map(r=>`<tr><td>${h(r.place)}${r.status?` <span class="muted">(${h(r.status)})</span>`:''}</td>${cell(r.operating_live,r.operating_new)}${cell(r.development_live,r.development_new)}${cell(r.change_live,r.change_new)}</tr>`).join('')}</tbody></table></div>`;
  }
  // Text that changes: the country summaries in text-config.json, and dropdown gaps.
  let text='';
  if(publicUI.repo&&P.configError)text=`<div class="sum-note"><b>The config files could not be updated:</b> ${h(P.configError)}</div>`;
  else if(publicUI.repo){
    text=`<h3 class="pub-h">Country summaries</h3><p class="muted">“Last updated in ${h(S.release_label)}”, and the sentence under each place’s name. ${P.summaries.length} of ${P.summariesTotal} change.</p>`
      +(P.summaries.length?`<div class="units-wrap"><table class="units-table pub-text"><thead><tr><th>Place</th><th>Online now</th><th>After the update</th></tr></thead><tbody>${P.summaries.map(x=>`<tr><td>${h(x.country)}</td><td class="muted">${x.added?'<i>Not in the place menu</i>':h(x.before)}</td><td>${x.after?h(x.after):'<i class="muted">No sentence: no operating capacity in 2015 or now</i>'}</td></tr>`).join('')}</tbody></table></div>`:'')
      +(P.addedToDropdown.length?`<p class="sum-note">Added to the dashboard’s place menu, where they were missing although the dashboard has their data: ${h(P.addedToDropdown.join(', '))}.</p>`:'')
      +(P.dropdownWithoutData.length?`<p class="sum-note"><b>In the place menu but without data:</b> ${h(P.dropdownWithoutData.join(', '))}. Remove them from text-config.json or they show “No data available”.</p>`:'');
  }
  // Hand-over and what stays manual.
  const prLog=publicUI.log.pr,driveLog=publicUI.log.drive;
  const prState=prLog==='Working…'?'<span class="muted">Opening the pull request…</span>':prLog?.error?`<span class="pub-error">${h(prLog.error)}</span>`:prLog?.url?`Pull request <a href="${h(prLog.url)}" target="_blank" rel="noopener">#${h(prLog.number)}</a> is open (branch ${h(prLog.branch)}).`:'';
  const driveState=driveLog==='Working…'?'<span class="muted">Writing the download files…</span>':driveLog?.error?`<span class="pub-error">${h(driveLog.error)}</span>`:Array.isArray(driveLog)?`Written: ${driveLog.map(d=>`<a href="${h(d.url)}" target="_blank" rel="noopener">${h(d.title)}</a>`).join(', ')}. Previous versions were copied to the release folder${driveLog[0]?.backupUrl?` (<a href="${h(driveLog[0].backupUrl)}" target="_blank" rel="noopener">first backup</a>)`:''}.`:'';
  const files=P.files.length?`<p class="muted">The pull request changes ${P.files.length} files in ${h(PUBLIC_REPO)}: ${P.files.map(f=>`<code>${h(f.path.replace('public/assets/',''))}</code>`).join(', ')}.</p>`:'';
  const tickLabel=P.live?.available?(P.live.live_label!==P.live.new_label?`the last label changes from “${h(P.live.live_label)}” to “${h(P.live.new_label)}”`:`the last label stays “${h(P.live.new_label)}”`):`the last label is “${h(S.latest_label)}”`;
  const steps=`<h3 class="pub-h">Publishing</h3><ol class="pub-steps">
    <li><b>Download files.</b> ${canWrite?'Write the four files that the charts’ download links point to. They keep their links; each previous version is copied to the release folder first. The new data can be downloaded as soon as they are written.':'On the Apps Script site, publishers write the four download files directly. Here, download the zip and replace them in Drive by hand.'}${canWrite?` <button type="button" class="download-button pub-drive"${publicUI.busy?' disabled':''}>Write download files</button>`:''}<div class="pub-state">${driveState}</div></li>
    <li><b>Pull request.</b> ${canWrite?`Commit the new data and config files to a new branch of ${h(PUBLIC_REPO)} and open a pull request against main.`:`On the Apps Script site, publishers open the pull request directly. Here, copy the zip’s GCPT-dashboard-v2 folder into the repo and push a branch.`}${canWrite&&!prLog?.url?` <button type="button" class="download-button pub-pr"${publicUI.busy||!P.files.length?' disabled':''}>Open pull request</button>`:''}${files}<div class="pub-state">${prState}</div></li>
    <li><b>Go live.</b> Review and merge the pull request on GitHub. Merging into main rebuilds the dashboard on Heroku within minutes.</li>
    <li><b>Flourish.</b> The charts take their data from the repo, but their x-axis ticks are set by hand: ${tickLabel}. Update <i>X axis → Ticks &amp; labels → Ticks to show</i> in ${PUBLIC_FLOURISH.slice(0,3).map(([id,name])=>`<a href="https://app.flourish.studio/visualisation/${id}/edit" target="_blank" rel="noopener">${h(name)}</a>`).join(', ')}. ${canWrite?'The download links stay the same once the files above are written.':'If the download files are replaced in Drive, the links stay the same.'}</li></ol>`;
  panel.innerHTML=`<div class="units-source"><b>Public GCPT dashboard · ${h(S.release_label)} release (${h(S.half)} ${h(S.year)} data)</b> · ${P.places} places, built from this dashboard’s units${publicUI.repo?` · compared with ${h(PUBLIC_REPO)} ${h(publicUI.repo.source||'')}${publicUI.repo.sha?` @ ${h(String(publicUI.repo.sha).slice(0,7))}`:''} <button type="button" class="units-more pub-reload">Reload from GitHub</button>`:''}</div>
    <div class="units-summary"><span><b>${bad?`${bad} of ${checks.length} checks need review`:`${checks.length-expected} of ${checks.length} checks match this dashboard`}</b>${expected?` · ${expected} with expected differences`:''}${bad?' · open a check to see where':''}</span><span class="sum-actions"><button type="button" class="download-button pub-zip"${publicUI.action==='zip'?' disabled':''}>${publicUI.action==='zip'?'Preparing zip…':'Download all files (zip)'}</button></span></div>
    <div class="units-wrap"><table class="units-table sum-table"><thead><tr><th>Check</th><th>Result</th></tr></thead><tbody>${checkRows}</tbody></table></div>${live}${text}${steps}`;
  panel.querySelectorAll('tr.units-row').forEach(el=>el.addEventListener('click',()=>{const i=+el.dataset.i;publicUI.open=publicUI.open===i?null:i;redraw();}));
  panel.querySelector('.pub-show')?.addEventListener('change',e=>{publicUI.show=e.target.value;redraw();});
  panel.querySelector('.pub-reload')?.addEventListener('click',()=>loadPublicRepo());
  panel.querySelector('.pub-zip').addEventListener('click',()=>{publicUI.action='zip';renderView();});
  panel.querySelector('.pub-drive')?.addEventListener('click',()=>{if(publicUI.busy||!confirm(`Replace the four public download files with the ${S.release_label} data?\n\nAnyone with the chart download links gets the new data at once. Each file keeps its link; the previous version is copied to the release folder first.`))return;publicUI.action='drive';renderView();});
  panel.querySelector('.pub-pr')?.addEventListener('click',()=>{if(publicUI.busy||!confirm(`Open a pull request in ${PUBLIC_REPO} with the ${S.release_label} data and config files?\n\nNothing goes live until the pull request is merged into main.`))return;publicUI.action='pr';renderView();});
}
// Overview, "What's in this release": the release and its source, global capacity by status with the
// change since the previous release (cards), this period's status changes for the world, China and
// India (chart), the countries that moved most (table) and where to go next. The build checks show
// only while building and publishing (not on a shared dashboard link).
const OVERVIEW_GUIDE=[['profile','One country at a glance, with a PDF brief'],['units','Find specific plants and units, and their status history'],['half_totals','A status over time, for any place'],['status_changes','What changed each half-year or year'],['additions_retirements','Capacity added and retired each year'],['planned_retirements','Planned retirements and the capacity left after them'],['commitments','Closure commitments for today’s fleet'],['age','How old the fleet is, unit by unit'],['utilisation','Capacity factors and CO₂ since 2000'],['summary','GEM’s published summary statistics']];
function drawOverview(data){
  const h=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  $('#download-view').disabled=!data?.rows?.length;
  drawCards(data);
  const M=data.overviewMeta||{},places=data.overviewPlaces||['Global'],built=M.built?new Date(M.built):null;
  const when=built&&!isNaN(built)?built.toLocaleString('en-GB',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'}):'';
  const label=releaseLabel(M.latest||metadata.latest_period);
  const spec={kind:'grouped',rows:data.overviewChanges||[],series:places,colors:seriesColors(places),unit:'GW',legendFromSeries:true,
    title:`What changed in ${M.annual?String(M.latest).slice(3):M.latest} (since ${M.previous})`,subtitle:`Coal power capacity newly proposed or revived, starting construction, starting operation, retired, shelved or cancelled · GW`,
    source:`Source: Global Energy Monitor, Global Coal Plant Tracker, ${label}. ${places.includes('Rest of world')?'Rest of world is Global minus China and India.':'Global includes China and India.'}`,
    editKey:`overview:changes:${M.annual?'year':'half'}`,filename:`gcpt-overview-changes-${String(M.latest).replace(' ','-').toLowerCase()}`,
    tooltip:(i,p)=>tooltipTable({Proposed:'Newly proposed or revived',Construction:'Started construction',Operating:'Started operating'}[p.rows[i].label]||p.rows[i].label,(p.activeSeries||places).map(g=>({name:g,value:p.rows[i].values[g],color:p.colors[g]})),'GW')};
  renderChart($('#chart-panel'),spec);
  $('#table-panel').hidden=false;
  drawTable(data.columns||[],data.rows||[]);
  const tp=$('#table-panel'),title=tp.querySelector('h3');if(title){title.textContent=`Biggest movers since ${M.previous}`;
    // The chart counts flows; this table compares stocks, so the two rarely match.
    title.insertAdjacentHTML('afterend',`<p class="overview-movers-note">Each country’s capacity in each status in ${h(M.previous)} and ${h(M.latest)}. Unlike the chart above, which counts capacity moving into a status, this nets out what arrived and what left. Construction can shrink in a year of new construction starts if more units finished and began operating.</p>`);}
  // The release band sits above the cards; where to go next and the build checks below the panels.
  $('#summary-cards').insertAdjacentHTML('beforebegin',`<div id="overview-head" class="units-source"><b>GCPT ${h(label)} release</b> (data to ${h(M.latest)})${when?` · dashboard built ${h(when)}`:''}${M.gcpt?` · from ${h(M.gcpt)}`:''} · ${Number(M.units||0).toLocaleString('en-US')} units in ${Number(M.countries||0).toLocaleString('en-US')} countries and areas</div>`);
  document.querySelector('.visual-grid').insertAdjacentHTML('afterend','<div id="overview-extra"></div>');const ex=$('#overview-extra');
  const available=new Set([...document.querySelectorAll('.nav-button')].map(b=>b.dataset.view));
  const guide=OVERVIEW_GUIDE.filter(([id])=>available.has(id)).map(([id,what])=>`<li><button type="button" data-go="${id}">${h(views.find(v=>v[0]===id)?.[1]||id)}</button><span>${h(what)}</span></li>`).join('');
  ex.insertAdjacentHTML('beforeend',`<div class="overview-guide"><h3>Where to go next</h3><ul>${guide}</ul></div>`);
  ex.querySelectorAll('[data-go]').forEach(b=>b.addEventListener('click',()=>setView(b.dataset.go)));
  const showBuild=typeof editing==='undefined'||editing;
  if(showBuild&&data.qa?.length){const fails=data.qa.filter(q=>q.status==='FAIL').length;
    ex.insertAdjacentHTML('beforeend',`<details class="overview-build"${fails?' open':''}><summary>Build checks: ${fails?`${fails} failed, so this can’t be published`:'all passed'} <span class="muted">(shown while building only)</span></summary><table><thead><tr><th>Check</th><th>Actual</th><th>Expected</th><th>Status</th></tr></thead><tbody>${data.qa.map(q=>`<tr><td>${h(q.test)}</td><td>${h(q.actual)}</td><td>${h(q.expected)}</td><td>${h(q.status)}</td></tr>`).join('')}</tbody></table></details>`);}
}
// Bar charts where China (and often India) dwarf the rest: Options can break their bars or give them
// a panel of their own (charts.js hbarPlot); which countries count is automatic or a fixed top 1–3.
function outlierSelects(kinds){return [{key:'outliers',label:'Outliers',choices:[['full','Show in full'],['break','Break long bars'],['split','Separate panel']],value:'full',kinds},
  {key:'outlierCount',label:'Outliers to treat',choices:[['auto','Automatic'],['1','Top 1'],['2','Top 2'],['3','Top 3']],value:'auto',kinds}];}
// Additions & retirements titles from the measures shown: what is added and/or retired, and net
// change named only when it is shown beside one of them ("added, and net change"); all three read
// "added and retired", as the net change line is their difference.
function measuresTitle(measures,noun){const ms=measures||['Added','Retired','Net change'],parts=[ms.includes('Added')&&'added',ms.includes('Retired')&&'retired'].filter(Boolean);
  if(!parts.length)return `Net change in coal ${noun}`;
  return `Coal ${noun} ${parts.join(' and ')}`+(parts.length===1&&ms.includes('Net change')?', and net change':'');}
function drawTable(columns,rows){const panel=$('#table-panel');if(!rows.length){panel.innerHTML='<div class="empty-state">No rows match this selection.</div>';return;}const escape=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));const heading=activeView==='status_rank'?'Country rankings':'Data table';panel.innerHTML=`<h3>${escape(heading)}</h3><table><thead><tr>`+columns.map(c=>`<th>${escape(c.label)}</th>`).join('')+'</tr></thead><tbody>'+rows.map(row=>(row._summary?'<tr class="summary-row">':'<tr>')+columns.map(c=>{const value=row[c.key],display=c.numeric?(value==null||value===''?'':formatNumber(value)):activeView==='status_all'&&c.key==='category'?statusLabel(value):(value??'');return `<td>${escape(display)}</td>`;}).join('')+'</tr>').join('')+'</tbody></table>';}

$('#try-again').onclick=()=>{errorPanel.hidden=true;setup.hidden=false;};
$('#new-dashboard').onclick=()=>{dashboard.hidden=true;setup.hidden=false;};
$('#clear-data').onclick=()=>{if(confirm('Clear the processed dashboard data from this browser session?')){worker?.terminate();worker=null;metadata=null;builtGcptFile=null;builtEmber=null;form.reset();$('#gcpt-file').required=true;$('#history-name').textContent='Choose file';$('#gcpt-name').textContent='Choose file';dashboard.hidden=true;setup.hidden=false;showWorkflow('workflow-choice');}};
$('#download-view').onclick=()=>{if(!lastViewData?.rows?.length)return;const columns=lastViewData.columns;const quote=value=>`"${String(value??'').replaceAll('"','""')}"`;const csv=[columns.map(c=>quote(c.label)).join(','),...lastViewData.rows.map(row=>columns.map(c=>quote(row[c.key])).join(','))].join('\n');const blob=new Blob([csv],{type:'text/csv;charset=utf-8'});const link=document.createElement('a');link.href=URL.createObjectURL(blob);link.download=`gcpt-${activeView.replaceAll('_','-')}.csv`;document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(link.href),1000);};

