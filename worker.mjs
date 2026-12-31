import { loadPyodide } from 'https://cdn.jsdelivr.net/pyodide/v314.0.8/full/pyodide.mjs';

let pyodide;
const postProgress=(title,message)=>self.postMessage({type:'progress',title,message});
const textDecoder=new TextDecoder();

async function fetchText(path){
  const separator=path.includes('?')?'&':'?';
  const response=await fetch(`${path}${separator}v=20261201.18`,{cache:'no-store'});
  if(!response.ok)throw new Error(`Could not load ${path}`);
  return response.text();
}
function safeName(name,fallback){const ext=(name.split('.').pop()||'').toLowerCase();return `${fallback}.${['csv','xlsx','xls'].includes(ext)?ext:'xlsx'}`;}

async function buildGcpt(message){
  try{
    postProgress('Loading GCPT builder…','Preparing the spreadsheet calculation engine.');
    pyodide=await loadPyodide();
    await pyodide.loadPackage(['numpy','pandas','micropip']);
    await pyodide.runPythonAsync("import micropip; await micropip.install(['openpyxl','xlsxwriter'])");
    const src=message.sources||{};
    const [builder,release,about,dashboardBuilder]=await Promise.all([
      src.gcptBuilder||fetchText('python/build_gcpt.py'),
      src.gcptRelease||fetchText('python/release_workbook.py'),
      src.gcptAbout||fetchText('data/gcpt_about.json'),
      src.dashboardBuilder||fetchText('python/build_gcpt_dashboard.py'), // its status-history checks run here
    ]);
    const FS=pyodide.FS;['/work','/work/python','/work/data'].forEach(path=>{try{FS.mkdir(path)}catch{}});
    const sourceName=safeName(message.source.name,'raw-gcpt');
    FS.writeFile(`/work/${sourceName}`,new Uint8Array(message.source.data));
    FS.writeFile('/work/ember.json',message.ember);
    FS.writeFile('/work/commitments.csv',message.commitments);
    FS.writeFile('/work/python/build_gcpt.py',builder);
    FS.writeFile('/work/python/release_workbook.py',release);
    // The contact line as entered in step 1 (reviewed each release) replaces the stored one.
    let aboutText=about;if(message.contact){try{const a=JSON.parse(about);a.contact=String(message.contact);aboutText=JSON.stringify(a,null,2);}catch{}}
    FS.writeFile('/work/data/gcpt_about.json',aboutText);
    FS.writeFile('/work/python/build_gcpt_dashboard.py',dashboardBuilder);
    // Optional history sheets for the release: status changes and planned retirements.
    const extra=(file,stem)=>{if(!file)return '';const path=`/work/${safeName(file.name,stem)}`;FS.writeFile(path,new Uint8Array(file.data));return path;};
    pyodide.globals.set('gcpt_args',[`/work/${sourceName}`,'/work/ember.json','/work/commitments.csv',String(Number(message.year)),'/work/GCPT.xlsx','/work/gcpt_qa.json',
      String(message.release||''),'',extra(message.statusChanges,'status-changes'),extra(message.planned,'planned-retirements'),extra(message.previous,'last-public-release')]);
    postProgress('Building the GCPT…','Checking the export and status history, adding capacity factors, emissions and commitments, and writing the release workbook.');
    await pyodide.runPythonAsync(`
import runpy, sys
sys.argv=['build_gcpt.py',*gcpt_args.to_py()]
runpy.run_path('/work/python/build_gcpt.py',run_name='__main__')
`);
    const data=FS.readFile('/work/GCPT.xlsx').slice().buffer;
    const qa=JSON.parse(FS.readFile('/work/gcpt_qa.json',{encoding:'utf8'}));
    const text=path=>{try{return FS.readFile(path,{encoding:'utf8'});}catch{return '';}};
    let qaXlsx=null;try{qaXlsx=FS.readFile('/work/gcpt_qa.xlsx').slice().buffer;}catch{}
    self.postMessage({type:'gcptBuilt',data,qa,qaCsv:text('/work/gcpt_qa.csv'),qaXlsx,changesCsv:text('/work/gcpt_added_removed.csv')},qaXlsx?[data,qaXlsx]:[data]);
  }catch(error){self.postMessage({type:'gcptError',message:cleanError(error)});}
}

async function build(message){
  try{
    postProgress('Loading calculation engine…','Downloading Python and spreadsheet libraries. This only happens once per browser cache.');
    pyodide=await loadPyodide();
    await pyodide.loadPackage(['numpy','pandas','micropip']);
    await pyodide.runPythonAsync("import micropip; await micropip.install('openpyxl')");
    postProgress('Preparing inputs…','Loading the validated GCPT transformation rules.');
    const [builder,statusKey,summaryTables,publicDashboard]=await Promise.all([fetchText('python/build_gcpt_dashboard.py'),fetchText('data/status%20changes%20key.csv'),fetchText('python/summary_tables.py'),fetchText('python/public_dashboard.py')]);
    const FS=pyodide.FS;['/work','/work/python','/work/data','/work/output'].forEach(path=>{try{FS.mkdir(path)}catch{}});
    const historyName=safeName(message.history.name,'history'),gcptName=safeName(message.gcpt.name,'gcpt');
    FS.writeFile(`/work/${historyName}`,new Uint8Array(message.history.data));FS.writeFile(`/work/${gcptName}`,new Uint8Array(message.gcpt.data));
    FS.writeFile('/work/python/build_gcpt_dashboard.py',builder);FS.writeFile('/work/python/summary_tables.py',summaryTables);FS.writeFile('/work/python/public_dashboard.py',publicDashboard);FS.writeFile('/work/data/status changes key.csv',statusKey);if(message.ember)FS.writeFile('/work/ember_coal.json',message.ember);
    pyodide.globals.set('history_path',`/work/${historyName}`);pyodide.globals.set('gcpt_path',`/work/${gcptName}`);pyodide.globals.set('latest_period',message.period);
    postProgress('Building dashboard…','Validating IDs and statuses, creating regions, and calculating aggregates.');
    await pyodide.runPythonAsync(`
import os, runpy, sys
os.chdir('/work')
sys.path.insert(0, '/work/python')
sys.argv=['build_gcpt_dashboard.py','--history',history_path,'--gcpt',gcpt_path,'--latest-period',latest_period,'--status-key','/work/data/status changes key.csv','--output-dir','/work/output','--skip-workbook']+(['--ember','/work/ember_coal.json'] if os.path.exists('/work/ember_coal.json') else [])
try:
    runpy.run_path('/work/python/build_gcpt_dashboard.py', run_name='__main__')
except SystemExit as exc:
    raise RuntimeError(str(exc))
`);
    postProgress('Opening dashboard…','Preparing the interactive views.');
    const metadataJson=await pyodide.runPythonAsync(`
import json, pandas as pd
from pathlib import Path
out=Path('/work/output')
summary=json.loads((out/'run_summary.json').read_text())
agg=pd.read_csv(out/'dashboard_aggregates.csv', dtype={'period':str})
_agg_base=agg # each query starts from the release's own aggregates (Rest of world adds rows for one query)
rank=pd.read_csv(out/'status_rank_data.csv', dtype={'period':str})
# Releases built before the rename use the old names for the two combined statuses.
_renamed={'All '+'proposed':'Pre-construction','All '+'development':'Active pipeline'}
agg['category']=agg['category'].replace(_renamed)
rank['status']=rank['status'].replace(_renamed)
for _old,_new in _renamed.items():rank['lookup_key']=rank['lookup_key'].astype(str).str.replace(_old+'|',_new+'|',regex=False)
activity=pd.read_csv(out/'activity_by_year_data.csv', dtype={'year':str})
commitments=pd.read_csv(out/'commitments.csv')
units=pd.read_csv(out/'units_dashboard.csv')
# Releases built before the status-change rename use the old change names (also as prefixes,
# e.g. "<old name> | operating", and as Activity by year columns).
_renamed_changes={'New + Revived '+'Proposed':'Proposed (new or revived)','Revived '+'proposed':'Re-proposed','Proposal '+'regressed':'Proposal moved back','Newly '+'operating':'Started operating','Revived '+'operation':'Resumed operating'}
def _renamed_change(v):
    s=str(v)
    for _old,_new in _renamed_changes.items():
        if s==_old or s.startswith(_old+' | '):return _new+s[len(_old):]
    return v
_cats={c:_renamed_change(c) for c in agg['category'].dropna().unique()}
_cats={k:v for k,v in _cats.items() if v!=k}
if _cats:agg['category']=agg['category'].replace(_cats)
activity=activity.rename(columns=_renamed_changes)
countries=sorted(rank['country'].dropna().astype(str).unique().tolist())
region_column='Regions' if 'Regions' in units.columns else 'Geographies'
activity_entities=sorted(set(countries)|set(agg.loc[agg.geography.astype(str).str.contains(' — ',regex=False),'geography'].dropna().astype(str)))
release_year=int(summary['latest_period'][-4:])
release_half=summary['latest_period'][:2]
event_rows=agg[agg.analysis.eq('year_event')].copy()
actual_years=pd.to_numeric(event_rows.loc[event_rows.category.isin(['Start year','Retired year']),'period'],errors='coerce').dropna().astype(int)
actual_end=min(release_year,int(actual_years.max())) if len(actual_years) else release_year
planned_start=release_year+(1 if release_half=='H2' else 0)
planned_year_values=pd.to_numeric(event_rows.loc[event_rows.category.eq('Planned retirement'),'period'],errors='coerce').dropna().astype(int)
commitment_year_values=pd.to_numeric(commitments['year'],errors='coerce').dropna().astype(int)
planned_end=max([planned_start]+planned_year_values.tolist()+commitment_year_values.tolist())
activity_periods=[str(x) for x in summary['annual_periods']]
# Which units each geography covers, so the charts can detect overlapping selections.
# Published releases retain anonymized unit IDs, making this work in both generator and viewer mode.
_m=units[['GEM unit/phase ID',region_column]].dropna(subset=['GEM unit/phase ID',region_column]).copy()
_m['atom']=_m['GEM unit/phase ID'].astype(str)
_m=_m.drop_duplicates(['atom',region_column])
_atoms={a:i for i,a in enumerate(sorted(_m['atom'].unique()))}
_members={}
for _a,_regions in zip(_m['atom'],_m[region_column].astype(str)):
    for _g in _regions.split(' | '):_members.setdefault(_g,set()).add(_atoms[_a])
geography_members={g:sorted(v) for g,v in _members.items()}
# Countries within a region, subregion or group (Country rankings and Activity by year "Within").
def countries_in(area):
    # 'sub:China' = China's provinces (likewise India's and the United States' states).
    if str(area).startswith('sub:'):return [e for e in activity_entities if e.startswith(str(area)[4:]+' — ')]
    if not area or area=='Global' or 'Country/Area' not in units.columns:return countries
    m=units[[region_column,'Country/Area']].dropna()
    inside=set(m.loc[m[region_column].astype(str).map(lambda s:area in s.split(' | ')),'Country/Area'].astype(str))
    return [c for c in countries if c in inside]
# Permits page: one row per unit and geography with a permit year (Permit Parsed) and its status today.
_permit_cache={}
def permit_units():
    if 'pu' in _permit_cache:return _permit_cache['pu']
    if 'Permit Parsed' not in units.columns:_permit_cache['pu']=None;return None
    cols=[c for c in [region_column,'Plant type','Status','Capacity (MW)','GEM unit/phase ID','GEM location ID','Permit Parsed'] if c in units.columns]
    pu=units[cols].copy()
    pu['year']=pu['Permit Parsed'].astype('string').str.extract('Year:[ ]*([0-9]{4})',expand=False)
    # A month outside 1–12 is treated as unknown, like a permit recorded by year only.
    pu['month']=pd.to_numeric(pu['Permit Parsed'].astype('string').str.extract('Month:[ ]*([0-9]{1,2})',expand=False),errors='coerce')
    pu['month']=pu['month'].where(pu['month'].between(1,12))
    pu=pu[pu.year.notna()].copy()
    pu['status']=pu['Status'].astype(str).str.strip().str.lower().map(lambda s:'Pre-permit' if s=='pre-permit' else s.capitalize())
    pu['geography']=pu[region_column].astype(str).str.split(' | ',regex=False)
    pu=pu.explode('geography')
    _permit_cache['pu']=pu
    return pu
_py=sorted(set(permit_units()['year'].astype(int))) if permit_units() is not None and len(permit_units()) else []
permit_years=[str(y) for y in range(_py[0],release_year+1)] if _py else []
if release_half=='H1' and activity_periods and activity_periods[-1]==str(release_year):activity_periods[-1]=summary['latest_period']
json.dumps({'latest_period':summary['latest_period'],'periods':summary['historical_periods']+[summary['latest_period']],
'annual_periods':[str(x) for x in summary['annual_periods']],
'activity_periods':activity_periods,
'geographies':sorted(agg['geography'].dropna().astype(str).unique().tolist()),
'statuses':['Operating + Mothballed','operating','mothballed','retired','Active pipeline','Pre-construction','announced','pre-permit','permitted','construction','shelved','cancelled','Shelved + Cancelled'],
'change_categories':sorted(agg.loc[(agg.analysis=='change')&(~agg.category.isin(['XXX','No change','[check]'])),'category'].dropna().astype(str).unique().tolist()),
'permit_years':permit_years,
'summary_available':bool(globals().get('gcpt_path')) or (out/'summary_input.csv').exists(),
'us_phaseout':bool(all(c in units.columns for c in ['Coal phaseout commitment','Country/Area','Status']) and pd.to_numeric(units.loc[(units['Country/Area'].astype(str)=='United States')&units['Status'].astype(str).str.lower().isin(['operating','mothballed','construction']),'Coal phaseout commitment'],errors='coerce').le(2050).any()),
'region_tree':({str(r):sorted(units.loc[units['Region']==r,'Subregion'].dropna().astype(str).unique().tolist()) for r in sorted(units['Region'].dropna().unique())} if 'Region' in units.columns and 'Subregion' in units.columns else {}),
'country_regions':({str(c):[str(x) for x in g[['Region','Subregion']].dropna().iloc[0].tolist()] for c,g in units.groupby('Country/Area') if len(g[['Region','Subregion']].dropna())} if 'Region' in units.columns and 'Subregion' in units.columns and 'Country/Area' in units.columns else {}),
'addition_years':[str(y) for y in range(2000,actual_end+1)],
'planned_years':[str(y) for y in range(planned_start,planned_end+1)],
'countries':countries,'activity_entities':activity_entities,'geography_members':geography_members,'qa':summary['qa'],'latest_rows':summary['latest_rows'],'geography_count':summary['geography_count'],
'new_ids':summary['new_ids'],'missing_ids':summary['missing_ids'],'publish_ready':summary['publish_ready']})
`);
    self.postMessage({type:'built',metadata:JSON.parse(metadataJson)});
  }catch(error){self.postMessage({type:'error',message:cleanError(error)});}
}

function cleanError(error){const text=String(error?.message||error);const last=text.split('\n').filter(Boolean).slice(-3).join(' ');return last.replace(/^.*RuntimeError:\s*/, '')||'Unknown processing error.';}

async function query(message){
  try{pyodide.globals.set('query_json',JSON.stringify(message.params));const result=await pyodide.runPythonAsync(`
import json, pandas as pd
q=json.loads(query_json)
view=q['view']; metric=q['metric']; geo=q['geography']; pt=q['plant_type']; period=q['period']
metric_name={'capacity_mw':'Capacity (MW)','units':'Units','power_stations':'Power stations'}[metric]
def records(df):
    return json.loads(df.where(pd.notna(df), None).to_json(orient='records'))
def card(label, value):
    return {'label':label,'value':value}
def fmt(value):
    return f'{float(value):,.1f}' if metric=='capacity_mw' else f'{int(round(float(value))):,}'
def selected(analysis):
    return agg[(agg.analysis==analysis)&(agg.geography==geo)&(agg.metric==metric)&(agg.plant_type==pt)]
result={'cards':[],'chart':[],'columns':[],'rows':[]}
agg=_agg_base
# Rest of world (figure Options): Global minus the regions shown, as one more region. The regions are
# checked by their units: one inside another (China in Asia) is subtracted once, through the larger;
# two that partly overlap (Asia and BRICS) can't be, and the chart says so.
if q.get('rest_of_world') and view in {'half_totals','status_changes','status_today','operating_history','additions_retirements','planned_retirements'} and q.get('geographies'):
    _sel=[g for g in q['geographies'] if g!='Global' and g in geography_members]
    if _sel:
        _S={g:set(geography_members[g]) for g in _sel}
        _top=[g for k,g in enumerate(_sel) if not any(o!=g and _S[g]<=_S[o] and (_S[g]!=_S[o] or _sel.index(o)<k) for o in _sel)]
        _in=set().union(*(_S[g] for g in _top))
        # Power stations are counted once each, so subtracting is exact only if no station has units
        # both inside and outside the regions shown; otherwise Rest of world isn't drawn.
        _split=0
        if metric=='power_stations' and 'GEM location ID' in units.columns:
            if '_atom_loc' not in globals() or globals().get('_atom_loc_src') is not units:
                _al=units[['GEM unit/phase ID','GEM location ID']].dropna().astype(str).drop_duplicates('GEM unit/phase ID')
                _atom_loc={_atoms[a]:l for a,l in zip(_al['GEM unit/phase ID'],_al['GEM location ID']) if a in _atoms};_atom_loc_src=units
            _li={_atom_loc[a] for a in _in if a in _atom_loc};_lo={_atom_loc[a] for a in set(geography_members.get('Global',[]))-_in if a in _atom_loc}
            _split=len(_li&_lo)
        if any(_S[a]&_S[b] for i,a in enumerate(_top) for b in _top[i+1:]):result['restOfWorld']='overlap'
        elif _split:result['restOfWorld']='stations';result['restSplit']=_split
        else:
            _k=['analysis','metric','plant_type','category','period']
            _r=agg[agg.geography=='Global'].groupby(_k,dropna=False).value.sum().sub(agg[agg.geography.isin(_top)].groupby(_k,dropna=False).value.sum(),fill_value=0).reset_index()
            _r['geography']='Rest of world';agg=pd.concat([agg,_r[agg.columns]],ignore_index=True)
            q['geographies']=list(q['geographies'])+['Rest of world'];result['restOfWorld']='added';result['restMinus']=_top
if view=='overview':
    # What's in this release: global capacity by status now and at the previous release, the period's
    # status changes for the world, China and India, and the countries that moved most. The build
    # checks (summary['qa']) go along for the publisher's screen only.
    import os
    # H2 (January) releases compare with the year before (H2 to H2, as GEM reports annually); H1
    # (July) releases with the half-year before.
    lp=summary['latest_period'];year_before=f"H2 {int(lp[3:])-1}" if lp.startswith('H2 ') else ''
    annual=bool(year_before) and year_before in summary['historical_periods']
    prev=year_before if annual else (summary['historical_periods'] or [lp])[-1]
    st=agg[(agg.analysis=='status')&(agg.metric=='capacity_mw')&(agg.plant_type=='All')]
    st_now=st[st.period==lp].set_index(['geography','category'])['value'];st_prev=st[st.period==prev].set_index(['geography','category'])['value']
    val=lambda ser,g,c:float(ser.get((g,c),0.0))
    gw=lambda v:f"{v/1000:,.1f} GW" if abs(v)<10000 else f"{v/1000:,.0f} GW"
    sign=lambda v:('+' if v>0 else '−' if v<0 else '±')+gw(abs(v))
    heads=[('operating','Operating'),('construction','Construction'),('Pre-construction','Pre-construction'),('retired','Retired (since 2000)')]
    result['cards']=[card(f"{l} · {sign(val(st_now,'Global',c)-val(st_prev,'Global',c))} since {prev}",gw(val(st_now,'Global',c))) for c,l in heads]
    ch=agg[(agg.analysis==('annual_change' if annual else 'change'))&(agg.metric=='capacity_mw')&(agg.plant_type=='All')&(agg.period==(lp[3:] if annual else lp))].set_index(['geography','category'])['value']
    cats=[('Proposed (new or revived)','Proposed'),('Started construction','Construction'),('Started operating','Operating'),('Retired','Retired'),('Shelved','Shelved'),('Cancelled','Cancelled')]
    places=[g for g in ['Global','China','India'] if (g,'operating') in st_now.index or g=='Global']
    # Rest of world: everything outside China and India (Global minus the two; neither overlaps the other).
    rest='Rest of world' if 'China' in places and 'India' in places else None
    flow=lambda g,c:abs(float(ch.get((g,c),0.0)))
    result['overviewChanges']=[{'label':l,'values':{**{g:round(flow(g,c)/1000,2) for g in places},**({rest:round(max(flow('Global',c)-flow('China',c)-flow('India',c),0.0)/1000,2)} if rest else {})},'unit':'GW'} for c,l in cats]
    if rest:places=places+[rest]
    result['overviewPlaces']=places
    countries=sorted(set(units['Country/Area'].dropna().astype(str)))
    movers=[]
    for c,l in [('operating','Operating'),('construction','Construction'),('Pre-construction','Pre-construction')]:
        d=[(g,val(st_prev,g,c),val(st_now,g,c)) for g in countries]
        d=[(g,a_,b_,b_-a_) for g,a_,b_ in d if abs(b_-a_)>=50]  # at least 50 MW
        up=sorted([x for x in d if x[3]>0],key=lambda x:-x[3])[:5];down=sorted([x for x in d if x[3]<0],key=lambda x:x[3])[:5]
        movers+=[{'status':l,'country':g,'previous':round(a_/1000,2),'latest':round(b_/1000,2),'change':round(x/1000,2)} for g,a_,b_,x in up+down]
    result['columns']=[{'key':'status','label':'Status'},{'key':'country','label':'Country/area'},{'key':'previous','label':f'{prev} (GW)','numeric':True},{'key':'latest','label':f'{lp} (GW)','numeric':True},{'key':'change','label':'Change (GW)','numeric':True}]
    result['rows']=movers
    result['overviewMeta']={'latest':lp,'previous':prev,'annual':annual,'built':summary.get('generated_at_utc'),'gcpt':os.path.basename(str(summary.get('gcpt_source') or '')) if summary.get('gcpt_source') else '','units':int(summary.get('latest_rows') or len(units)),'countries':len(countries)}
    result['qa']=summary.get('qa') or [];result['publishReady']=bool(summary.get('publish_ready'))
    result['chartType']='overview'
elif view=='half_totals':
    status=q['status'];frequency=q.get('frequency','half_year');capacity_unit=q.get('capacity_unit','mw');geos=q.get('geographies') or [geo];ordered=summary['historical_periods']+[summary['latest_period']]
    start=q.get('start_period',ordered[0]);end=q.get('end_period',ordered[-1])
    start_i=ordered.index(start) if start in ordered else 0;end_i=ordered.index(end) if end in ordered else len(ordered)-1
    low,high=sorted([start_i,end_i]);visible_periods=ordered[low:high+1]
    d=agg[(agg.analysis=='status')&(agg.metric==metric)&(agg.plant_type==pt)&(agg.category==status)&(agg.geography.isin(geos))&(agg.period.isin(visible_periods))][['geography','period','value']]
    p=d.pivot_table(index='period',columns='geography',values='value',aggfunc='sum',fill_value=0).reindex(index=visible_periods,columns=geos,fill_value=0)
    if frequency=='annual':
        p=p.loc[[period_name for period_name in visible_periods if period_name.startswith('H2 ')]].copy();p.index=p.index.str[3:]
    series_metric_name=metric_name;series_unit={'capacity_mw':'MW','units':'units','power_stations':'power stations'}[metric]
    if metric=='capacity_mw' and capacity_unit=='gw':
        p=p/1000;series_metric_name='Capacity (GW)';series_unit='GW'
    p.index=p.index.astype(str);first_label=p.index[0] if len(p) else start;latest_label=p.index[-1] if len(p) else end;table=p.reset_index().rename(columns={'index':'period'})
    result['cards']=[card(f'{g} percent change · {first_label}–{latest_label}',('—' if not float(p[g].iloc[0]) else f"{(float(p[g].iloc[-1])-float(p[g].iloc[0]))/float(p[g].iloc[0]):.1%}")) for g in geos]
    result['chartType']='multi-line';result['series']=geos;result['chart']=[{'label':str(idx),'values':{g:row[g] for g in geos},'unit':series_unit} for idx,row in p.iterrows()]
    result['columns']=[{'key':'period','label':'Period'}]+[{'key':g,'label':g,'numeric':True} for g in geos];result['rows']=records(table[['period']+geos])
elif view=='status_changes':
    category=q['status'];frequency=q.get('frequency','half_year');capacity_unit=q.get('capacity_unit','mw');geos=q.get('geographies') or [geo];ordered=summary['historical_periods']+[summary['latest_period']]
    start=q.get('start_period',ordered[0]);end=q.get('end_period',ordered[-1])
    start_i=ordered.index(start) if start in ordered else 0;end_i=ordered.index(end) if end in ordered else len(ordered)-1
    low,high=sorted([start_i,end_i]);visible_periods=ordered[low:high+1]
    if frequency=='annual':
        visible_years=list(dict.fromkeys(period_name[3:] for period_name in visible_periods))
        d=agg[(agg.analysis=='annual_change')&(agg.metric==metric)&(agg.plant_type==pt)&(agg.category==category)&(agg.geography.isin(geos))].copy();d['period']=d.period.astype(str);d=d[d.period.isin(visible_years)]
        p=d.pivot_table(index='period',columns='geography',values='value',aggfunc='sum',fill_value=0).reindex(index=visible_years,columns=geos,fill_value=0)
        selected_start,selected_end=visible_years[0],visible_years[-1]
    else:
        d=agg[(agg.analysis=='change')&(agg.metric==metric)&(agg.plant_type==pt)&(agg.category==category)&(agg.geography.isin(geos))&(agg.period.isin(visible_periods))]
        p=d.pivot_table(index='period',columns='geography',values='value',aggfunc='sum',fill_value=0).reindex(index=visible_periods,columns=geos,fill_value=0)
        selected_start,selected_end=visible_periods[0],visible_periods[-1]
    series_metric_name=metric_name;series_unit={'capacity_mw':'MW','units':'units','power_stations':'power stations'}[metric]
    if metric=='capacity_mw' and capacity_unit=='gw':
        p=p/1000;series_metric_name='Capacity (GW)';series_unit='GW'
    p.index=p.index.astype(str);table=p.reset_index().rename(columns={'index':'period'})
    result['cards']=[card(f'{g} percent change · {selected_start}–{selected_end}',('—' if not float(p[g].iloc[0]) else f"{(float(p[g].iloc[-1])-float(p[g].iloc[0]))/abs(float(p[g].iloc[0])):.1%}")) for g in geos]
    result['chartType']='multi-line';result['series']=geos;result['chart']=[{'label':str(idx),'values':{g:row[g] for g in geos},'unit':series_unit} for idx,row in p.iterrows()]
    result['columns']=[{'key':'period','label':'Period'}]+[{'key':g,'label':g,'numeric':True} for g in geos];result['rows']=records(table[['period']+geos])
elif view=='operating_history':
    # Operating capacity since 2000: rebuilt from start and retirement years before 2015, then the
    # status history (operating + mothballed at each H2, or the latest half for the current year).
    capacity_unit=q.get('capacity_unit','gw');geos=q.get('geographies') or ['Global']
    lo,hi=sorted([int(q.get('start_year') or 2000),int(q.get('end_year') or release_year)]);years=[str(y) for y in range(max(lo,2000),hi+1)]
    status_periods=set(summary['historical_periods']+[summary['latest_period']])
    base=agg[(agg.metric==metric)&(agg.plant_type==pt)&(agg.geography.isin(geos))&(agg.category=='Operating + Mothballed')]
    running=base[base.analysis=='running'].pivot_table(index='period',columns='geography',values='value',aggfunc='sum',fill_value=0)
    snaps=base[base.analysis=='status'].pivot_table(index='period',columns='geography',values='value',aggfunc='sum',fill_value=0)
    def source(y):
        if int(y)>=2015:
            if f'H2 {y}' in status_periods:return f'H2 {y}',y
            if summary['latest_period']==f'H1 {y}':return summary['latest_period'],summary['latest_period']
        return None,y
    def values_at(y):
        snap,label=source(y)
        table=snaps if snap else running;key=snap or y
        return label,{g:float(table.loc[key,g]) if key in table.index and g in table.columns else 0.0 for g in geos}
    rows=[]
    for y in years:
        label,vals=values_at(y)
        rows.append({'label':label,'year':y,'values':vals})
    div=1;series_unit={'capacity_mw':'MW','units':'units','power_stations':'power stations'}[metric]
    if metric=='capacity_mw' and capacity_unit=='gw':div=1000;series_unit='GW'
    for r in rows:r['values']={g:v/div for g,v in r['values'].items()};r['unit']=series_unit
    result['chartType']='operating-history';result['series']=geos;result['chart']=[{k:r[k] for k in ('label','values','unit')} for r in rows]
    last=rows[-1] if rows else None
    # The 2015 baseline comes from the data, not the chart, so the card holds whatever years are shown.
    paris_base={g:v/div for g,v in values_at('2015')[1].items()}
    def change_since(g):
        d=last['values'][g]-paris_base[g];return ('+' if d>=0 else '−')+f'{fmt(abs(d))} {series_unit}'
    result['cards']=[]
    for g in geos[:4]:
        if not last:break
        result['cards'].append(card(f"{g} · Operating, {last['label']}",f"{fmt(last['values'][g])} {series_unit}"))
        if len(geos)<=2 and int(last['year'])>2015:result['cards'].append(card(f"{g} · Change since 2015, to {last['label']}",change_since(g)))
    result['columns']=[{'key':'year','label':'Year'}]+[{'key':g,'label':g,'numeric':True} for g in geos]
    result['rows']=[{'year':r['label'],**r['values']} for r in rows]
elif view=='status_today':
    # Status today: the units that made one status change in each period, split by their status in
    # the latest GCPT. '<change> | Total' counts each power station once.
    change=q['status'];frequency=q.get('frequency','annual');capacity_unit=q.get('capacity_unit','gw');geos=q.get('geographies') or [geo];ordered=summary['historical_periods']+[summary['latest_period']]
    start=q.get('start_period',ordered[0]);end=q.get('end_period',ordered[-1])
    start_i=ordered.index(start) if start in ordered else 0;end_i=ordered.index(end) if end in ordered else len(ordered)-1
    low,high=sorted([start_i,end_i]);visible_periods=ordered[low:high+1]
    if frequency=='annual':labels=list(dict.fromkeys(period_name[3:] for period_name in visible_periods));analysis='annual_change_outcome'
    else:labels=visible_periods;analysis='change_outcome'
    d=agg[(agg.analysis==analysis)&(agg.metric==metric)&(agg.plant_type==pt)&(agg.geography.isin(geos))&(agg.category.astype(str).str.startswith(change+' | '))][['geography','period','category','value']].copy()
    d['period']=d.period.astype(str);d=d[d.period.isin(labels)];d['status']=d.category.astype(str).str[len(change)+3:]
    div=1;series_unit={'capacity_mw':'MW','units':'units','power_stations':'power stations'}[metric]
    if metric=='capacity_mw' and capacity_unit=='gw':div=1000;series_unit='GW'
    d['value']=d.value/div
    order=['operating','mothballed','retired','construction','permitted','pre-permit','announced','shelved','cancelled','unknown']
    names={'pre-permit':'Pre-permit'}
    present=set(d.loc[d.status!='Total'].groupby('status').value.sum().loc[lambda s:s>0].index)
    statuses=[s for s in order if s in present];labels_of=[names.get(s,s.capitalize()) for s in statuses]
    panels=[]
    for g in geos:
        x=d[d.geography==g].pivot_table(index='period',columns='status',values='value',aggfunc='sum',fill_value=0).reindex(index=labels,columns=statuses+['Total'],fill_value=0)
        panels.append({'title':g,'rows':[{'label':y,'values':{labels_of[k]:float(x.loc[y,s]) for k,s in enumerate(statuses)},'total':float(x.loc[y,'Total']),'unit':series_unit} for y in labels]})
    span=f'{labels[0]}–{labels[-1]}' if labels else ''
    def share_now(p,name):
        t=sum(r['total'] for r in p['rows']);v=sum(r['values'].get(name,0) for r in p['rows'])
        return '—' if not t else f'{v/t:.0%}'
    # One card per region: the share now operating, with the share cancelled or shelved below.
    for p in panels:
        t=sum(r['total'] for r in p['rows']);share=lambda names:'—' if not t else f"{sum(r['values'].get(n,0) for r in p['rows'] for n in names)/t:.0%}"
        result['cards'].append(card(f"{p['title']} · {share(['Cancelled','Shelved'])} cancelled or shelved, of {fmt(t)} {series_unit} in {span}",f"{share(['Operating'])} operating"))
    result['chartType']='status-today';result['series']=labels_of;result['panels']=panels;result['chart']=panels[0]['rows'] if panels else []
    result['statusTodayChange']=change;result['statusTodaySpan']=span
    t=pd.DataFrame([{'period':r['label'],'region':p['title'],**r['values'],'Total':r['total']} for p in panels for r in p['rows']])
    cols=['period','region']+labels_of+['Total']
    result['columns']=[{'key':'period','label':'Period'},{'key':'region','label':'Region'}]+[{'key':c,'label':c,'numeric':True} for c in labels_of+['Total']];result['rows']=records(t[cols]) if len(t) else []
elif view=='permits':
    # Permits by permit year (Permit Parsed in the latest GCPT), optionally split by each unit's status
    # today. Counted from the units themselves so power stations stay distinct: a plant whose units
    # were permitted in several years, or sit in several statuses, counts once in any total.
    scope=q.get('permit_scope','countries');show=q.get('permit_show','total');layout=q.get('permit_layout','ranked');capacity_unit=q.get('capacity_unit','gw')
    pu=permit_units()
    if pu is None:
        result['error']='Permit dates are not in this release. Rebuild or republish it from the latest GCPT to see permits.'
    else:
        lo,hi=sorted([int(q.get('start_year') or permit_years[0]),int(q.get('end_year') or permit_years[-1])]);years=[str(y) for y in range(lo,hi+1)]
        u=pu[pu.year.isin(years)]
        if pt!='All':u=u[u['Plant type'].astype(str)==pt]
        series_unit={'capacity_mw':'MW','units':'units','power_stations':'power stations'}[metric];div=1
        if metric=='capacity_mw' and capacity_unit=='gw':div=1000;series_unit='GW'
        def measure(frame,keys):
            if metric=='capacity_mw':out=frame.groupby(keys)['Capacity (MW)'].sum()/div
            elif metric=='units':out=frame.groupby(keys)['GEM unit/phase ID'].nunique()
            else:out=frame.groupby(keys)['GEM location ID'].nunique()
            return out.astype(float)
        def whole(frame):
            if metric=='capacity_mw':return float(frame['Capacity (MW)'].sum())/div
            return float(frame['GEM unit/phase ID' if metric=='units' else 'GEM location ID'].nunique())
        order=['Operating','Mothballed','Retired','Construction','Permitted','Pre-permit','Announced','Shelved','Cancelled']
        span=f'{years[0]}–{years[-1]}'
        # By quarter or month (over time only): permits by the month in Permit Parsed. A year's permits
        # with no month get their own "Month unknown" period after its last month, so a year's periods
        # still add up to its total; nothing is spread over months it may not belong to.
        by_place=scope in ('china_provinces','india_states')
        by=q.get('permit_by','year') if (not by_place or layout=='time') else 'year'
        by=by if by in ('month','quarter') else 'year';unknown_note=''
        if by!='year':
            base=u[u.geography.astype(str).str.startswith({'china_provinces':'China — ','india_states':'India — '}[scope])] if by_place else u[u.geography.isin({'china':['China'],'india':['India']}.get(scope,['China','India']))]
            last_m=6 if str(summary['latest_period']).startswith('H1') else 12
            MON=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];word='Month' if by=='month' else 'Quarter'
            def plabel(y,m):
                if pd.isna(m):return f'{y}, no {word.lower()}'
                m=int(m);return f'{MON[m-1]} {y}' if by=='month' else f'Q{(m-1)//3+1} {y}'
            unk=base[base.month.isna()];unk_years=set(unk.year)
            periods=[]
            # A mid-year release runs to June, but never past a month that has permits, so the
            # timeline, table and cards always count the same permits.
            seen=base.loc[base.year==str(release_year),'month'].dropna()
            last_m=max(last_m,int(seen.max())) if len(seen) else last_m
            for y in years:
                top=last_m if int(y)==release_year else 12
                periods+=[plabel(y,m) for m in (range(1,top+1) if by=='month' else range(1,top+1,3))]
                if y in unk_years:periods.append(plabel(y,float('nan')))
            if len(unk):
                per=measure(unk,['year'])
                parts=[f'{fmt(v)} {series_unit} in {y}' for y,v in per.items() if v>0]
                unknown_note=f"Permits with no month in the GCPT ({', '.join(parts)}) are shown after each year’s last {word.lower()}, hatched in bars and as hollow points on lines."
            u=u.assign(year=[plabel(y,m) for y,m in zip(u.year,u.month)])
            years=periods
        result['permitScope']=scope;result['permitShow']=show;result['chartType']='permits';result['permitSpan']=span
        stations_split=metric=='power_stations' and show=='status'
        if scope not in ('china_provinces','india_states'):
            # Permit dates are recorded for China and India (a handful of units elsewhere), so the
            # country view is those two, together or one at a time.
            geos={'china':['China'],'india':['India']}.get(scope,['China','India'])
            d=u[u.geography.isin(geos)]
            tot=measure(d,['year','geography']).unstack(fill_value=0).reindex(index=years,columns=geos,fill_value=0)
            by_geo=measure(d,['geography']).reindex(geos,fill_value=0)
            result['series']=geos;result['chart']=[{'label':y,'values':{g:float(tot.loc[y,g]) for g in geos},'unit':series_unit} for y in years]
            result['cards']=[card(f'{g} · Permitted, {span}',f'{fmt(by_geo[g])} {series_unit}') for g in geos[:4]]
            if show=='status':
                statuses=[c for c in order if c in set(d.status)]
                panels=[]
                for g in geos:
                    s=measure(d[d.geography==g],['year','status']).unstack(fill_value=0).reindex(index=years,columns=statuses,fill_value=0)
                    panels.append({'title':g,'rows':[{'label':y,'values':{c:float(s.loc[y,c]) for c in statuses},'total':float(tot.loc[y,g]),'unit':series_unit} for y in years]})
                result['series']=statuses;result['panels']=panels;result['chart']=panels[0]['rows'] if panels else []
                t=pd.DataFrame([{'year':r['label'],'region':p['title'],**r['values'],'Total':r['total']} for p in panels for r in p['rows']])
                cols=['year','region']+statuses+['Total']
                result['columns']=[{'key':'year','label':'Year'},{'key':'region','label':'Region'}]+[{'key':c,'label':c,'numeric':True} for c in statuses+['Total']];result['rows']=records(t[cols]) if len(t) else []
            else:
                t=tot.rename_axis('year').reset_index()
                result['columns']=[{'key':'year','label':'Year'}]+[{'key':g,'label':g,'numeric':True} for g in geos];result['rows']=records(t[['year']+geos])
        else:
            country,singular,plural={'china_provinces':('China','province','provinces'),'india_states':('India','state','states')}[scope];prefix=f'{country} — '
            d=u[u.geography.astype(str).str.startswith(prefix)]
            statuses=[c for c in order if c in set(d.status)]
            result['permitCountry']=country;result['permitPlace']=[singular,plural];result['permitLayout']=layout
            if layout=='time':
                # Over time: the provinces with the most permits in the range, each its own series, and
                # the rest together; by status today, one panel per province.
                ranked=measure(d,['geography']).sort_values(ascending=False)
                ranked=ranked[ranked>0];top=ranked.index[:9 if show=='status' else 8].tolist()
                short=lambda g:str(g)[len(prefix):]
                tot=measure(d,['year','geography']).unstack(fill_value=0).reindex(index=years,columns=top,fill_value=0)
                rest=d[~d.geography.isin(top)];other=measure(rest,['year']).reindex(years,fill_value=0) if len(rest) else None
                other_name=f'Other {plural}'
                names=[short(g) for g in top]+([other_name] if other is not None and other.sum()>0 else [])
                def row_values(y):
                    v={short(g):float(tot.loc[y,g]) for g in top}
                    if other_name in names:v[other_name]=float(other.loc[y])
                    return v
                whole_year=measure(d,['year']).reindex(years,fill_value=0)
                result['series']=names;result['chart']=[{'label':y,'values':row_values(y),'total':float(whole_year.loc[y]),'unit':series_unit} for y in years]
                result['cards']=[card(f'{country} · Permitted, {span}',f'{fmt(whole(d))} {series_unit}'),card(plural.capitalize(),f'{len(ranked):,}'),card(f'Top {singular}',short(ranked.index[0]) if len(ranked) else '—')]
                if show=='status':
                    panels=[]
                    for g in top:
                        s=measure(d[d.geography==g],['year','status']).unstack(fill_value=0).reindex(index=years,columns=statuses,fill_value=0)
                        panels.append({'title':short(g),'rows':[{'label':y,'values':{c:float(s.loc[y,c]) for c in statuses},'total':float(tot.loc[y,g]),'unit':series_unit} for y in years]})
                    result['series']=statuses;result['panels']=panels;result['chart']=panels[0]['rows'] if panels else []
                t=pd.DataFrame([{'year':r['label'],**r['values'],'Total':r['total']} for r in result['chart']]) if show!='status' else pd.DataFrame([{'year':r['label'],singular:pp['title'],**r['values'],'Total':r['total']} for pp in result['panels'] for r in pp['rows']])
                cols=list(t.columns)
                result['columns']=[{'key':c,'label':c.capitalize() if c in ('year',singular) else c,'numeric':c not in ('year',singular)} for c in cols];result['rows']=records(t[cols]) if len(t) else []
            else:
                p=measure(d,['geography','status']).unstack(fill_value=0).reindex(columns=statuses,fill_value=0)
                p['Total']=measure(d,['geography']).reindex(p.index,fill_value=0)
                p=p[p.Total>0].sort_values('Total',ascending=False)
                p.index=p.index.astype(str).str[len(prefix):];p=p.rename_axis('place').reset_index();p['rank']=range(1,len(p)+1)
                series=statuses if show=='status' else ['Permitted']
                result['series']=series;result['chart']=[{'label':r['place'],'values':({c:float(r[c]) for c in statuses} if show=='status' else {'Permitted':float(r['Total'])}),'total':float(r['Total']),'unit':series_unit} for _,r in p.iterrows()]
                result['cards']=[card(f'{country} · Permitted, {span}',f"{fmt(whole(d))} {series_unit}"),card(plural.capitalize(),f'{len(p):,}'),card(f'Top {singular}',p.place.iloc[0] if len(p) else '—')]
                cols=['rank','place']+statuses+['Total']
                result['columns']=[{'key':'rank','label':'Rank','numeric':True},{'key':'place','label':singular.capitalize()}]+[{'key':c,'label':c,'numeric':True} for c in statuses+['Total']];result['rows']=records(p[cols])
        if by!='year':
            unknown=lambda l:str(l).endswith((', no month',', no quarter'))
            for r in (result.get('chart') or [])+[r for p_ in (result.get('panels') or []) for r in p_['rows']]:
                if unknown(r['label']):r['hatched']=True
            for c in result.get('columns') or []:
                if c['key']=='year':c['label']='Month' if by=='month' else 'Quarter'
        result['permitBy']=by;result['permitUnknownNote']=unknown_note
        result['permitStationsSplit']=stations_split
elif view=='profile':
    # BEGIN PROFILE VIEW
    # Country profile: key numbers, capacity by status, the latest year's status changes, planned
    # retirements with the country's pledges, and the operating fleet's age profile.
    if '_util' not in globals():
        _uf=out/'capacity_factor_history.csv';_util=pd.read_csv(_uf) if _uf.exists() else None
    c=q.get('country') or ''
    if c not in countries:c='China' if 'China' in countries else (countries[0] if countries else '')
    lp=summary['latest_period']
    if '_pstatus' not in globals():
        _x=agg[(agg.analysis=='status')&(agg.plant_type=='All')&(agg.period==lp)&agg.metric.isin(['capacity_mw','units'])]
        _pstatus=_x.groupby(['metric','geography','category']).value.sum()
    def status_mw(g,cat):return float(_pstatus.get(('capacity_mw',g,cat),0.0))
    def units_of(cat):return int(_pstatus.get(('units',c,cat),0))
    order=['operating','mothballed','construction','permitted','pre-permit','announced','shelved']
    names={'pre-permit':'Pre-permit'}
    mw={s:status_mw(c,s) for s in order}
    big=max([mw[s] for s in order]+[status_mw(c,'retired'),0])>=1000
    div,u=(1000,'GW') if big else (1,'MW')
    def amount(v):
        v=float(v)/div
        return (f'{v:,.1f} GW' if v<100 else f'{v:,.0f} GW') if u=='GW' else f'{v:,.0f} MW'
    ops={cc:status_mw(cc,'operating') for cc in countries};op_world=sum(ops.values())
    ranked=sorted(countries,key=lambda cc:-ops[cc])
    rank=ranked.index(c)+1 if mw['operating']>0 else None
    pre=mw['permitted']+mw['pre-permit']+mw['announced']
    # Retired since 2000 (by retirement year) and cancelled in the status history.
    ev=agg[(agg.analysis=='year_event')&(agg.geography==c)&(agg.metric=='capacity_mw')&(agg.plant_type=='All')].copy();ev['y']=pd.to_numeric(ev.period,errors='coerce')
    retired2000=float(ev[(ev.category=='Retired year')&(ev.y>=2000)].value.sum())
    cu=units[units['Country/Area'].astype(str)==c] if 'Country/Area' in units.columns else units.iloc[0:0]
    def first_year(col):
        v=pd.to_numeric(cu[col],errors='coerce').dropna() if col in cu.columns else pd.Series(dtype=float)
        return int(v.iloc[0]) if len(v) else None
    phaseout,netzero=first_year('Coal phaseout commitment'),first_year('Net-zero commitment')
    nops=sum(1 for v in ops.values() if v>0);nu=units_of('operating')
    share=(('<0.1%' if mw['operating']/op_world<0.001 else f"{mw['operating']/op_world:.1%}") if op_world and mw['operating'] else '—')
    cards=[card('Operating'+(f' · {nu:,} units' if nu else '')+(f' · rank {rank} of {nops} worldwide' if rank else ''),amount(mw['operating'])),
           card('Share of world · operating capacity',share),
           card(f"In development · {amount(mw['construction'])} construction, {amount(pre)} pre-construction",amount(mw['construction']+pre)),
           card('Retired · since 2000',amount(retired2000)),
           card('Coal phaseout · country pledge',str(phaseout) if phaseout else 'None'),
           card('Net zero · country target',str(netzero) if netzero else 'None')]
    util_note=''
    if _util is not None and len(_util):
        x=_util[(_util.geography==c)&_util.capacity_factor.notna()].sort_values('year')
        if len(x):
            r=x.iloc[-1]
            hi=isinstance(r.check,str) and r.check=='High'
            cards.insert(2,card(f"Capacity factor · {int(r.year)}",'Not shown (>90%)' if hi else f"{float(r.capacity_factor):.0f}%"))
            if pd.notna(r.emissions_mt):cards.insert(3,card(f"CO₂ from coal power · {int(r.year)}",f"{float(r.emissions_mt):,.0f} Mt" if float(r.emissions_mt)>=10 else f"{float(r.emissions_mt):,.1f} Mt"))
            util_note=f"Capacity factor and CO₂ for {int(r.year)} use Ember’s coal generation"+(f" (accessed {r.ember_accessed})" if 'ember_accessed' in x.columns and isinstance(r.ember_accessed,str) else '')+'.'
    status_rows=[{'label':names.get(s,s.capitalize()),'value':mw[s]/div} for s in order if mw[s]>0]
    # The latest year's status changes (H2 to H2, or to the latest half).
    lab=summary['annual_periods'][-1] if summary['annual_periods'] else None
    span_text=(f"H2 {int(lab)-1} to {lp}" if lp.endswith(str(lab)) else f"H2 {int(lab)-1} to H2 {lab}") if lab else ''
    flow=['Newly proposed','Re-proposed','Proposal advanced','Started construction','Resumed construction','Started operating','Resumed operating','Proposal moved back','Suspended construction','Shelved','Cancelled','Mothballed','Retired']
    ch=agg[(agg.analysis=='annual_change')&(agg.geography==c)&(agg.metric=='capacity_mw')&(agg.plant_type=='All')&(agg.period.astype(str)==str(lab))]
    chv=ch.groupby('category').value.sum().abs()
    change_rows=[{'label':k,'value':float(chv.get(k,0))/div} for k in flow if float(chv.get(k,0))>0]
    # Planned retirements from next year to 2050, with the country's phaseout and net-zero years.
    start_y=int(lp[-4:])+(1 if lp.startswith('H2') else 0)
    pr=ev[(ev.category=='Planned retirement')&(ev.y>=start_y)&(ev.y<=2050)].groupby('y').value.sum().abs()
    last_y=int(max([y for y,v in pr.items() if v>0]+[start_y+4,phaseout or 0,netzero or 0]))
    retire_rows=[{'label':str(y),'value':float(pr.get(y,0))/div} for y in range(start_y,min(last_y,2050)+1)]
    markers=[m for m in [{'label':'Coal phaseout','year':str(phaseout),'kind':'phaseout'} if phaseout and start_y<=phaseout<=2050 else None,
                         {'label':'Net zero','year':str(netzero),'kind':'netzero'} if netzero and start_y<=netzero<=2050 else None] if m]
    # Today's operating and mothballed fleet if planned retirements happen: each unit leaves in its
    # planned retirement year, including a plan that falls in the country's phaseout year. Plants
    # already past their planned year often close late, so that capacity is spread evenly over the
    # first five years shown. Units without a plan stay: no plant lifetime is assumed.
    def remaining_after_plans(uu,years,first,spread_years=5):
        live=uu[uu['Status'].astype(str).str.strip().str.lower().isin(['operating','mothballed'])]
        cap=pd.to_numeric(live['Capacity (MW)'],errors='coerce').fillna(0)
        plan=pd.to_numeric(live['Planned retirement'],errors='coerce') if 'Planned retirement' in live.columns else pd.Series(float('nan'),index=live.index)
        late=plan.notna()&(plan<first)
        overdue=float(cap[late].sum());plan=plan.where(~late)
        total=float(cap.sum())
        return total,{y:total-float(cap[plan.le(y)].sum())-overdue*min(1.0,max(0,y-first+1)/spread_years) for y in years},overdue
    remain_years=list(range(start_y,2051))
    fleet,left,overdue=remaining_after_plans(cu,remain_years,start_y)
    # Today's fleet: a mid-year release is labelled H1; a year-end one is just its year (the next point is the next year).
    remain_rows=[{'label':lp if lp.startswith('H1') else lp[-4:],'value':fleet/div,'ref':fleet/div}]+[{'label':str(y),'value':left[y]/div,'ref':fleet/div} for y in remain_years]
    unplanned=left.get(2050,0.0)
    if fleet:
        at=next((i+1 for i,x in enumerate(cards) if x['label'].startswith('Retired')),len(cards))
        cards.insert(at,card(f"After planned retirements · left in 2035, {left.get(2035,0)/fleet:.0%} of today’s fleet; {amount(left.get(2050,0))} in 2050",amount(left.get(2035,0))))
    # Age profile of operating and mothballed units, by combustion technology.
    bounds=list(range(0,81,5));age_labels=[f'{lo}–{lo+5}' if lo==0 else f'{lo+1}–{lo+5}' for lo in bounds]+['86+']
    au=cu[cu['Status'].astype(str).str.lower().isin(['operating','mothballed'])].copy()
    au['age']=pd.to_numeric(au['Plant age (years)'],errors='coerce');au=au[au.age.notna()&au.age.ge(0)]
    au['technology']=au['Combustion technology'].fillna('unknown').astype(str).str.strip().replace('','unknown')
    au['band']=pd.cut(au.age,bins=[-0.001]+[x+5 for x in bounds]+[float('inf')],labels=age_labels,right=True)
    techs=[t for t in ['subcritical','supercritical','ultra-supercritical','IGCC','unknown'] if t in set(au.technology)]+sorted(set(au.technology)-{'subcritical','supercritical','ultra-supercritical','IGCC','unknown'})
    at=au.groupby(['band','technology'],observed=False)['Capacity (MW)'].sum().unstack(fill_value=0).reindex(index=age_labels,columns=techs,fill_value=0)/div if len(au) else pd.DataFrame(index=age_labels)
    nz=[i for i,l in enumerate(age_labels) if len(at.columns) and float(at.loc[l].sum())>0]
    age_rows=[{'label':l,'values':{t:float(at.loc[l,t]) for t in techs},'unit':u} for l in (age_labels[min(nz):max(nz)+1] if nz else [])]
    avg_age=float((au.age*au['Capacity (MW)']).sum()/au['Capacity (MW)'].sum()) if len(au) and au['Capacity (MW)'].sum() else None
    # Unit by unit for the age chart: [age, MW, technology, plant, unit, planned retirement, status, start year,
    # province/state, country/area].
    # Older published dashboards retained only the aggregate age fields; keep those usable by
    # falling back to the age-band bars until the dashboard is republished.
    swarm=[]
    if all(c in au.columns for c in ['Plant name','Unit name','Start year']):
        pr=pd.to_numeric(au['Planned retirement'],errors='coerce');sy=pd.to_numeric(au['Start year'],errors='coerce')
        _sub=au['Subnational unit (province, state)'] if 'Subnational unit (province, state)' in au.columns else pd.Series('',index=au.index)
        swarm=[[int(a),round(float(m),1),t,str(pl),str(un) if pd.notna(un) else '',int(r) if pd.notna(r) else None,str(st).lower(),int(y) if pd.notna(y) else None,str(sb) if pd.notna(sb) else '',str(co) if pd.notna(co) else ''] for a,m,t,pl,un,r,st,y,sb,co in zip(au.age,au['Capacity (MW)'].fillna(0),au.technology,au['Plant name'],au['Unit name'],pr,au['Status'],sy,_sub,au['Country/Area']) if m>0]
    result['cards']=cards
    result['chartType']='profile';result['chart']=status_rows or [{'label':'—','value':0}]
    result['profile']={'country':c,'unit':u,'release':lp,'status':status_rows,'changes':change_rows,'changeSpan':span_text,
        'retire':retire_rows,'remain':remain_rows if fleet else [],'fleet':fleet/div,'overdue':overdue/div,'markers':markers,'unplanned':max(unplanned,0)/div,'age':age_rows,'techs':techs,'avgAge':avg_age,'swarm':swarm,
        'phaseout':phaseout,'netzero':netzero,'utilNote':util_note}
    result['columns']=[];result['rows']=[]
    # END PROFILE VIEW
elif view=='utilisation':
    # BEGIN UTILISATION VIEW
    # Capacity factor and emissions by place and year: Ember's coal generation over GEM's average
    # operating capacity (the mean of the year's start and end), and Ember generation times the
    # fleet's emissions intensity in GEM's unit data. Groups count only countries with Ember data.
    _uf=out/'capacity_factor_history.csv'
    if '_util' not in globals():
        _util=pd.read_csv(_uf) if _uf.exists() else None
    show=q.get('util_show') or 'capacity_factor';geos=q.get('geographies') or ['Global']
    if _util is None or not len(_util):
        result['error']='Capacity factors and emissions need Ember data, which the GCPT build (step 1) on the internal site adds. Rebuild this release from step 1 to see this page.'
    else:
        measures={'capacity_factor':('Capacity factor','%',1),'emissions_mt':('Coal power CO₂','Mt CO₂',1),'generation_twh':('Coal power generation','TWh',1),
                  'intensity_t_mwh':('Emissions intensity','t CO₂/MWh',1),'capacity_avg_mw':('Average operating capacity','GW',1000)}
        name,series_unit,div=measures.get(show,measures['capacity_factor'])
        col=show if show in measures else 'capacity_factor'
        sub=[g for g in geos if ' — ' in g]
        geos=[g for g in geos if ' — ' not in g]
        years_all=sorted(_util['year'].astype(int).unique())
        lo,hi=sorted([int(q.get('start_year') or years_all[0]),int(q.get('end_year') or years_all[-1])])
        years=[y for y in years_all if lo<=y<=hi]
        d=_util[_util.geography.isin(geos)&_util.year.astype(int).isin(years)].copy();d['year']=d.year.astype(int)
        def val(g,y,c=col):
            x=d[(d.geography==g)&(d.year==y)]
            if not len(x) or pd.isna(x[c].iloc[0]):return None
            v=float(x[c].iloc[0]);return v/div if c==col else v
        def info(g,y):
            x=d[(d.geography==g)&(d.year==y)]
            return x.iloc[0] if len(x) else None
        rows=[]
        for y in years:
            vals={g:val(g,y) for g in geos}
            notes={}
            for g in geos:
                r=info(g,y)
                if r is None:continue
                # Above 90% Ember's generation and GEM's capacity don't match: left off the chart, flagged.
                if col=='capacity_factor' and isinstance(r.check,str) and r.check=='High' and vals[g] is not None:
                    vals[g]=None;notes[g]=f"Above 90% ({float(r.capacity_factor):.0f}%): not shown; Ember generation and GEM capacity don't match";continue
                if vals[g] is None:continue
                bits=[]
                # The provisional year (Ember monthly data, year to date): everything but GEM's own capacity.
                pv=getattr(r,'provisional','');pv=pv if isinstance(pv,str) else ''
                if pv and col!='capacity_avg_mw':bits.append(f"Provisional: Ember monthly data, {pv} {y} against the same months of {y-1}" if ' to ' not in pv else f"Provisional: Ember monthly data, {y} to date ({pv.replace(' to ',' or ')}, by country) against the same months of {y-1}")
                miss=[m for m in str(r.missing).split(', ') if m and m!='nan'] if isinstance(r.missing,str) else []
                if miss:miss=', '.join(miss[:5])+(f' and {len(miss)-5} more' if len(miss)>5 else '')
                # Average capacity counts every country, with or without Ember data, so only the measures
                # built on Ember's generation are partial (or need the capacity-factor check).
                hs=float(getattr(r,'held_share',0) or 0) if pd.notna(getattr(r,'held_share',0)) else 0.0
                hn=[m for m in str(getattr(r,'held','') or '').split(', ') if m and m!='nan'];hn=', '.join(hn[:5])+(f' and {len(hn)-5} more' if len(hn)>5 else '')
                if pv and col!='capacity_avg_mw':
                    # Provisional year: say what the estimate rests on, not the usual partial coverage.
                    if col=='capacity_factor' and float(r.coverage)<0.999:bits.append(f"From countries with monthly data ({float(r.coverage):.0%} of capacity)")
                    if col!='capacity_factor' and pd.notna(r.coverage) and float(r.coverage)<0.999:bits.append(f"Monthly data for {float(r.coverage):.0%} of capacity")
                    if col!='capacity_factor' and hs>=0.005:bits.append(f"{hs:.0%} of capacity held at {y-1} levels (no monthly data: {hn})")
                    if miss and col!='capacity_factor':bits.append(f"Not counted (no Ember data): {miss}")
                elif col!='capacity_avg_mw' and pd.notna(r.coverage) and 0<float(r.coverage)<0.999:bits.append(f"Partial: countries with {float(r.coverage):.0%} of capacity" + (f" (missing {miss})" if miss else ''))
                if col=='capacity_factor' and isinstance(r.check,str) and r.check:bits.append('Below 10%: check' if r.check=='Low' else 'Capacity factor above 90%: check')
                if bits:notes[g]='; '.join(bits)
            rows.append({'label':str(y),'values':vals,'unit':series_unit,'notes':notes})
        last_year=years[-1] if years else None
        def fmt_u(v):
            if v is None:return '—'
            return f'{v:,.2f}' if series_unit=='t CO₂/MWh' else (f'{v:,.0f}' if series_unit=='%' else f'{v:,.1f}')
        result['cards']=[]
        for g in geos[:4]:
            if last_year is None:break
            r=info(g,last_year);v=val(g,last_year)
            pv=getattr(r,'provisional','') if r is not None else '';pv=pv if isinstance(pv,str) else ''
            tag=' (provisional)' if pv and col!='capacity_avg_mw' else ''
            hidden_high=col=='capacity_factor' and r is not None and isinstance(r.check,str) and r.check=='High' and v is not None
            value='Not shown (>90%)' if hidden_high else (f"{fmt_u(v)}{'%' if series_unit=='%' else ' '+series_unit}" if v is not None else 'No Ember data')
            result['cards'].append(card(f"{g} · {name}, {last_year}{tag}",value))
            if col=='emissions_mt' and len(geos)<=2 and r is not None and pd.notna(r.ember_emissions_mt):
                result['cards'].append(card(f"{g} · Ember’s estimate, {last_year}",f"{float(r.ember_emissions_mt):,.1f} Mt CO₂e"))
        partial=sorted({g for r in rows for g,n in r['notes'].items() if n.startswith('Partial')})
        checks=sorted({g for r in rows for g,n in r['notes'].items() if 'Below 10%' in n})
        hidden=sorted({g for r in rows for g,n in r['notes'].items() if n.startswith('Above 90%')})
        result['chartType']='utilisation';result['series']=geos;result['chart']=rows
        result['utilShow']=col;result['utilName']=name;result['utilUnit']=series_unit;result['utilPartial']=partial;result['utilChecks']=checks;result['utilHidden']=hidden
        _pv=d[d['provisional'].fillna('').astype(str).str.len().gt(0)] if 'provisional' in d.columns else d.iloc[0:0];_pv=_pv[_pv[col].notna()] if len(_pv) and col in _pv.columns else _pv
        result['utilProvisional']={'year':int(_pv['year'].iloc[0]),'months':sorted(set(_pv['provisional'].astype(str))),'places':sorted(set(_pv['geography'].astype(str))&set(geos))} if len(_pv) and col!='capacity_avg_mw' else ''
        result['utilSubnational']=sub
        result['utilAccessed']=str(_util['ember_accessed'].dropna().iloc[0]) if 'ember_accessed' in _util.columns and _util['ember_accessed'].notna().any() else ''
        cols=[('geography','Place',False),('year','Year',False),('capacity_factor','Capacity factor (%)',True),('generation_twh','Coal power generation (TWh, Ember)',True),
              ('emissions_mt','CO₂ (Mt, GEM estimate)',True),('ember_emissions_mt','CO₂e (Mt, Ember)',True),('intensity_t_mwh','Emissions intensity (t CO₂/MWh)',True),
              ('capacity_avg_mw','Average operating capacity (MW)',True),('capacity_end_mw','Year-end operating capacity (MW)',True),('coverage','Capacity with Ember data (%)',True),
              ('missing','Countries without Ember data',False),('assumed_share','Capacity on assumed start or retirement years (%)',True),('check','Check',False),('basis','Ember basis',False)]
        t=d.sort_values(['geography','year']).copy()
        if 'basis' not in t.columns:
            _p=t['provisional'] if 'provisional' in t.columns else pd.Series('',index=t.index)
            t['basis']=[f"Monthly, {p} (provisional)" if isinstance(p,str) and p else 'Yearly' for p in _p]
        t['coverage']=(t['coverage']*100).round(1);t['assumed_share']=(t['assumed_share']*100).round(1)
        order={g:i for i,g in enumerate(geos)};t=t.assign(_o=t.geography.map(order)).sort_values(['_o','year'])
        result['columns']=[{'key':k,'label':l,'numeric':n} for k,l,n in cols]
        result['rows']=records(t[[k for k,_,_ in cols]])
    # END UTILISATION VIEW
elif view=='commitments':
    # Closure commitments: today's operating, mothballed and construction capacity by the firmest
    # commitment to close it (the plant's own planned retirement, else its country's coal phaseout
    # pledge, else a net-zero target only, else none), and what stays online each year to 2050 if
    # plans and pledges hold. No lifetime is assumed; net-zero targets are not closure dates.
    need=['Planned retirement','Coal phaseout commitment','Net-zero commitment','Capacity (MW)','Status']
    geos=q.get('geographies') or [geo];count_us=bool(q.get('count_us_phaseout',True));show=q.get('commit_show','today');capacity_unit=q.get('capacity_unit','gw')
    if any(c not in units.columns for c in need):
        result['error']='Closure commitments are not in this release. Rebuild or republish it from the latest GCPT to see this page.'
    else:
        import numpy as np
        horizon=2050;first=release_year;years=list(range(first,horizon+1))
        # Construction is counted unless switched off (Options: Include construction); plant type isn't filtered here.
        inc_con=bool(q.get('include_construction',True))
        f=units[units['Status'].astype(str).str.lower().isin(['operating','mothballed']+(['construction'] if inc_con else []))].copy()
        div=1000 if capacity_unit=='gw' else 1;series_unit='GW' if capacity_unit=='gw' else 'MW'
        f['v']=pd.to_numeric(f['Capacity (MW)'],errors='coerce').fillna(0)/div
        plan=pd.to_numeric(f['Planned retirement'],errors='coerce');pledge=pd.to_numeric(f['Coal phaseout commitment'],errors='coerce');nz=pd.to_numeric(f['Net-zero commitment'],errors='coerce')
        if not count_us and 'Country/Area' in f.columns:pledge=pledge.where(f['Country/Area'].astype(str)!='United States')
        f['tier']=np.select([plan.le(horizon),pledge.le(horizon),nz.notna()],['plan','pledge','nz'],'none')
        f['year']=np.where(f['tier']=='plan',plan,np.where(f['tier']=='pledge',pledge,np.nan))
        names={'plan':'Planned retirement','pledge':'Country phaseout','nz':'Net-zero target','none':'No commitment'}
        panels=[]
        inside=lambda g:pd.Series(True,index=f.index) if g=='Global' else f[region_column].astype(str).map(lambda s:g in s.split(' | '))
        groups=[(g,inside(g)) for g in geos]
        # Other: Global's units outside every other place shown (overlapping places are counted once).
        if q.get('commit_other') and 'Global' in geos and len(geos)>1:
            rest=pd.Series(True,index=f.index)
            for g in geos:
                if g!='Global':rest&=~inside(g)
            if float(f.loc[rest,'v'].sum())>0:groups.append(('Other',rest))
        for g,mask in groups:
            x=f[mask]
            tiers={names[t]:float(x.loc[x.tier==t,'v'].sum()) for t in names}
            plan_left=[float(x.loc[(x.tier=='plan')&~(x.year<y),'v'].sum()) for y in years]
            pledge_left=[float(x.loc[(x.tier=='pledge')&~(x.year<y),'v'].sum()) for y in years]
            panels.append({'title':g,'tiers':tiers,'total':float(x.v.sum()),'years':[str(y) for y in years],'plan':plan_left,'pledge':pledge_left})
        for p in panels:
            t=p['total'];dated=p['tiers'][names['plan']]+p['tiers'][names['pledge']]
            result['cards'].append(card(f"{p['title']} · has a dated plan or pledge to close, of {fmt(t)} {series_unit} operating{', mothballed or under construction' if inc_con else ' or mothballed'}",'—' if not t else f'{dated/t:.0%}'))
        result['chartType']='commitments';result['commitPanels']=panels;result['commitTiers']=[names[t] for t in names];result['commitShow']=show;result['commitUnit']=series_unit
        result['commitUsCounted']=count_us;result['commitConstruction']=inc_con;result['chart']=panels
        if show=='time':
            rows=[{'year':y,'place':p['title'],names['plan']:p['plan'][i],names['pledge']:p['pledge'][i],names['nz']:p['tiers'][names['nz']],names['none']:p['tiers'][names['none']],'Total':p['plan'][i]+p['pledge'][i]+p['tiers'][names['nz']]+p['tiers'][names['none']]} for p in panels for i,y in enumerate(p['years'])]
            result['columns']=[{'key':'year','label':'Year'},{'key':'place','label':'Place'}]+[{'key':names[t],'label':f"{names[t]} ({series_unit})",'numeric':True} for t in names]+[{'key':'Total','label':f'Total ({series_unit})','numeric':True}]
        else:
            rows=[{'place':p['title'],**{names[t]:p['tiers'][names[t]] for t in names},'Total':p['total'],**{names[t]+' share':(f"{p['tiers'][names[t]]/p['total']:.1%}" if p['total'] else '') for t in names}} for p in panels]
            result['columns']=[{'key':'place','label':'Place'}]+[{'key':names[t],'label':f"{names[t]} ({series_unit})",'numeric':True} for t in names]+[{'key':'Total','label':f'Total ({series_unit})','numeric':True}]+[{'key':names[t]+' share','label':f'{names[t]} (share)'} for t in names]
        result['rows']=records(pd.DataFrame(rows)) if rows else []
elif view=='planned_retirements' and q.get('retire_show') in ('remaining','remaining_share'):
    # BEGIN REMAINING VIEW
    # Planned retirements page, "Capacity remaining": today's operating and mothballed capacity still
    # online each year if planned retirements happen, in GW/MW or as a share of today's fleet.
    # Today's operating and mothballed fleet if planned retirements happen: each unit leaves in its
    # planned retirement year, including a plan that falls in the country's phaseout year. Plants
    # already past their planned year often close late, so that capacity is spread evenly over the
    # first five years shown. Units without a plan stay: no plant lifetime is assumed.
    def remaining_after_plans(uu,years,first,spread_years=5):
        live=uu[uu['Status'].astype(str).str.strip().str.lower().isin(['operating','mothballed'])]
        cap=pd.to_numeric(live['Capacity (MW)'],errors='coerce').fillna(0)
        plan=pd.to_numeric(live['Planned retirement'],errors='coerce') if 'Planned retirement' in live.columns else pd.Series(float('nan'),index=live.index)
        late=plan.notna()&(plan<first)
        overdue=float(cap[late].sum());plan=plan.where(~late)
        total=float(cap.sum())
        return total,{y:total-float(cap[plan.le(y)].sum())-overdue*min(1.0,max(0,y-first+1)/spread_years) for y in years},overdue
    lp=summary['latest_period'];first=release_year+(1 if lp.startswith('H2') else 0)
    share=q.get('retire_show')=='remaining_share';geos=q.get('geographies') or [geo]
    lo,hi=sorted([int(q.get('start_year') or first),int(q.get('end_year') or 2050)])
    # Left at the page's default (the last planned year, often decades out), the chart stops at 2050.
    if 'planned_end' in globals() and hi==int(planned_end) and hi>2050:hi=2050
    years=list(range(max(lo,first),max(hi,first)+1))
    scale=1000 if q.get('capacity_unit','mw')=='gw' else 1;series_unit='%' if share else ('GW' if scale==1000 else 'MW')
    def members(g):
        if region_column not in units.columns:return units.iloc[0:0]
        return units[units[region_column].fillna('').astype(str).str.split(' | ',regex=False).apply(lambda labels:g in labels)]
    fleets={};lefts={};overdue={}
    for g in geos:
        fleets[g],lefts[g],overdue[g]=remaining_after_plans(members(g),list(range(first,max(hi,first)+1)),first)
    conv=lambda g,v:(v/fleets[g]*100 if fleets[g] else None) if share else v/scale
    rows=[{'label':lp,'values':{g:conv(g,fleets[g]) for g in geos},'unit':series_unit}]+[{'label':str(y),'values':{g:conv(g,lefts[g][y]) for g in geos},'unit':series_unit} for y in years]
    markers=[]
    if len(geos)==1:
        c=commitments[commitments.geography.eq(geos[0])]
        for name,label,kind in [('Coal phaseout commitment','Coal phaseout','phaseout'),('Net-zero commitment','Net zero','netzero')]:
            vals=sorted(c.loc[c.commitment.eq(name),'year'].dropna().astype(int).unique().tolist())
            if len(vals)==1 and years and years[0]<=vals[0]<=years[-1]:markers.append({'year':str(vals[0]),'label':label,'kind':kind})
    end=years[-1] if years else first
    def fmt_u(v):return '—' if v is None else (f'{v:,.0f}%' if share else (f'{v:,.1f} {series_unit}' if scale==1000 else f'{v:,.0f} {series_unit}'))
    result['cards']=[card(f"{g} · left in {end}, of today’s {fleets[g]/1000:,.1f} GW fleet",fmt_u(conv(g,lefts[g].get(end,0)))) for g in geos[:6]]
    result['chartType']='remaining';result['series']=geos;result['chart']=rows;result['markers']=markers;result['remainShare']=share
    result['remainFleet']={g:conv(g,fleets[g]) for g in geos}
    result['remainOverdue']={g:overdue[g]/1000 for g in geos};result['remainSpread']=[str(first),str(first+4)]
    result['columns']=[{'key':'year','label':'Year'}]+[{'key':g,'label':g+(' (% of today)' if share else f' ({series_unit})'),'numeric':True} for g in geos]
    result['rows']=[{'year':r['label'],**{g:(None if r['values'][g] is None else round(r['values'][g],3)) for g in geos}} for r in rows]
    # END REMAINING VIEW
elif view in ['additions_retirements','planned_retirements']:
    years=([str(y) for y in range(2000,release_year+1)] if view=='additions_retirements' else [str(y) for y in range(release_year+(1 if summary['latest_period'].startswith('H2') else 0),2101)])
    start=q.get('start_year',years[0]);end=q.get('end_year',years[-1]);low,high=sorted([int(start),int(end)]);visible_years=[str(y) for y in range(low,high+1)]
    geos=q.get('geographies') or [geo]
    if len(geos)>1:
        # Several regions: regions as series, for one or more measures (Added, Retired, Net change);
        # with several measures each series is "Region · Measure". Planned retirements has one measure.
        if view=='planned_retirements':measures=['Planned retirement']
        else:
            asked=q.get('measures') or [q.get('measure','Added')]
            measures=[m for m in ['Added','Retired','Net change'] if m in asked] or ['Added']
        sources={'Added':['Start year'],'Retired':['Retired year'],'Net change':['Start year','Retired year'],'Planned retirement':['Planned retirement']}
        d=agg[(agg.analysis=='year_event')&(agg.geography.isin(geos))&(agg.metric==metric)&(agg.plant_type==pt)&(agg.category.isin(['Start year','Retired year','Planned retirement']))].copy();d['period']=d.period.astype(int).astype(str)
        d['value']=d['value']*d['category'].map({'Start year':1,'Retired year':-1,'Planned retirement':-1})
        series_unit={'capacity_mw':'MW','units':'units','power_stations':'power stations'}[metric]
        scale=1000 if metric=='capacity_mw' and q.get('capacity_unit','mw')=='gw' else 1
        if scale!=1:series_unit='GW'
        frames={}
        for m in measures:
            pm=d[d.category.isin(sources[m])].pivot_table(index='period',columns='geography',values='value',aggfunc='sum',fill_value=0).reindex(index=visible_years,columns=geos,fill_value=0)/scale
            for g in geos:frames[g if len(measures)==1 else f'{g} · {m}']=pm[g]
        names=[g if len(measures)==1 else f'{g} · {m}' for g in geos for m in measures]
        p=pd.DataFrame(frames,index=visible_years)[names]
        p.index=p.index.astype(str);p.index.name='year';table=p.reset_index()
        result['measure']=measures[0];result['measures']=measures
        if len(measures)>1:result['measureOf']={f'{g} · {m}':{'geo':g,'measure':m} for g in geos for m in measures}
        result['cards']=[card(f'{x} ({series_unit})' if len(measures)>1 else f'{x} · {measures[0].lower()} ({series_unit})',fmt(abs(p[x].sum()) if measures==['Planned retirement'] else p[x].sum())) for x in names]
        result['chartType']='multi-line';result['series']=names;result['chart']=[{'label':str(idx),'values':{x:row[x] for x in names},'unit':series_unit} for idx,row in p.iterrows()]
        result['columns']=[{'key':'year','label':'Year'}]+[{'key':x,'label':x,'numeric':True} for x in names];result['rows']=records(table[['year']+names])
    else:
        d=selected('year_event').copy();d['period']=d.period.astype(int).astype(str)
        p=d.pivot_table(index='period',columns='category',values='value',aggfunc='sum',fill_value=0).reindex(visible_years,fill_value=0).rename_axis('year').reset_index()
        for c in ['Start year','Retired year','Planned retirement']:
            if c not in p:p[c]=0
        p=p.rename(columns={'Start year':'Added','Retired year':'Retired'});p['Retired']=-p['Retired'];p['Planned retirement']=-p['Planned retirement'];p['Net change']=p['Added']+p['Retired']
        series_metric_name=metric_name;series_unit={'capacity_mw':'MW','units':'units','power_stations':'power stations'}[metric]
        if metric=='capacity_mw' and q.get('capacity_unit','mw')=='gw':
            for c in ['Added','Retired','Planned retirement','Net change']:p[c]=p[c]/1000
            series_metric_name='Capacity (GW)';series_unit='GW'
        if view=='additions_retirements':
            added=float(p['Added'].sum());retired=float(p['Retired'].sum());net=float(p['Net change'].sum())
            # Show (Additions, Retirements, Net change) picks the measures; the cards follow it.
            shown=[m for m in ['Added','Retired','Net change'] if m in (q.get('measures') or ['Added','Retired','Net change'])] or ['Added','Retired','Net change']
            result['measures']=shown
            result['cards']=[c for m,c in [('Added',card(f'Added ({series_unit})',fmt(added))),('Retired',card(f'Retired ({series_unit})',fmt(retired))),('Net change',card(f'Net change ({series_unit})',fmt(net)))] if m in shown]+[card('Years',f'{low}–{high}')]
            result['chartType']='mixed';result['chart']=[{'label':str(r['year']),'added':r['Added'],'retired':r['Retired'],'net':r['Net change'],'unit':series_unit} for _,r in p.iterrows()]
            result['columns']=[{'key':'year','label':'Year'},{'key':'Added','label':'Added','numeric':True},{'key':'Retired','label':'Retired','numeric':True},{'key':'Net change','label':'Net change','numeric':True}];result['rows']=records(p[['year','Added','Retired','Net change']])
        else:
            planned=float(p['Planned retirement'].sum())
            current_status=selected('status')
            operating_capacity=float(current_status[(current_status.period==summary['latest_period'])&(current_status.category.isin(['operating','mothballed']))].value.sum())
            if metric=='capacity_mw' and q.get('capacity_unit','mw')=='gw':operating_capacity/=1000
            c=commitments[commitments.geography.eq(geo)]
            def commitment_value(name):
                values=sorted(c.loc[c.commitment.eq(name),'year'].dropna().astype(int).unique().tolist())
                return ('—' if not values else str(values[0]) if len(values)==1 else 'Varies by country'),values
            phaseout_label,phaseout_years=commitment_value('Coal phaseout commitment')
            netzero_label,netzero_years=commitment_value('Net-zero commitment')
            markers=[]
            if len(phaseout_years)==1 and low<=phaseout_years[0]<=high:markers.append({'year':str(phaseout_years[0]),'label':'Coal phaseout','kind':'phaseout'})
            if len(netzero_years)==1 and low<=netzero_years[0]<=high:markers.append({'year':str(netzero_years[0]),'label':'Net zero','kind':'netzero'})
            remaining=max(0,operating_capacity+planned);active_years=p.loc[p['Planned retirement'].ne(0),'year'].astype(str).tolist()
            result['cards']=[card(f'Planned retirement ({series_unit})',fmt(abs(planned))),card(f'Currently operating + mothballed ({series_unit})',fmt(operating_capacity)),card(f'Capacity remaining ({series_unit})',fmt(remaining)),card('Coal phaseout',phaseout_label),card('Net zero',netzero_label)]
            if active_years:result['cards'].append(card('Planned retirement years',f'{active_years[0]}–{active_years[-1]}'))
            result['markers']=markers
            result['chartType']='bar';result['chart']=[{'label':str(r['year']),'value':r['Planned retirement'],'unit':series_unit} for _,r in p.iterrows()]
            result['columns']=[{'key':'year','label':'Year'},{'key':'Planned retirement','label':series_metric_name,'numeric':True}];result['rows']=records(p[['year','Planned retirement']])
elif view=='country_compare':
    status=q['status'];p2=q['period2'];d=agg[(agg.analysis=='status')&(agg.metric==metric)&(agg.plant_type==pt)&(agg.category==status)&(agg.geography.isin(countries))&(agg.period.isin([period,p2]))]
    p=d.pivot_table(index='geography',columns='period',values='value',aggfunc='sum',fill_value=0).reset_index().rename(columns={'geography':'country'})
    for c in [period,p2]:
        if c not in p:p[c]=0
    p['Net change']=p[p2]-p[period]
    series_metric_name=metric_name;series_unit={'capacity_mw':'MW','units':'units','power_stations':'power stations'}[metric]
    if metric=='capacity_mw' and q.get('capacity_unit','mw')=='gw':
        for c in dict.fromkeys([period,p2,'Net change']):p[c]=p[c]/1000 # the same period twice is one column, scaled once
        series_metric_name='Capacity (GW)';series_unit='GW'
    first=float(p[period].sum());latest=float(p[p2].sum());net=latest-first
    # From nothing, a percentage means nothing: the card says New (or a dash when both are zero).
    percent_text=f'{net/first:.1%}' if first else ('New' if latest>0 else '—')
    increased=int((p['Net change']>0).sum());decreased=int((p['Net change']<0).sum());unchanged=int((p['Net change']==0).sum())
    p=p.sort_values('Net change',ascending=False)
    # Each country's value in both periods for the arrow, bar and scatter views; the counts of countries
    # that went up, down or stayed the same are cards.
    p['Percent change']=[(b-a)/a*100 if a else None for a,b in zip(p[period],p[p2])]
    result['cards']=[card(f'{period} ({series_unit})',fmt(first)),card(f'{p2} ({series_unit})',fmt(latest)),card(f'Net change ({series_unit})',fmt(net)),card('Percent change',percent_text),
                     card('Countries · increased / decreased / unchanged',f'{increased:,} / {decreased:,} / {unchanged:,}')]
    live=p[(p[period]!=0)|(p[p2]!=0)]
    result['chartType']='country-change';result['chart']=[{'label':r['country'],'a':float(r[period]),'b':float(r[p2])} for _,r in live.iterrows()]
    result['changePeriods']=[period,p2];result['changeUnit']=series_unit
    result['columns']=[{'key':'country','label':'Country'}]+[{'key':c,'label':c,'numeric':True} for c in dict.fromkeys([period,p2])]+[{'key':'Net change','label':'Net change','numeric':True},{'key':'Percent change','label':'Percent change (%)','numeric':True}];result['rows']=records(p.loc[:,~p.columns.duplicated()])
elif view=='status_rank':
    status=q['status'];p2=q['period2'];capacity_unit=q.get('capacity_unit','mw');within=q.get('within') or 'Global';pool=countries_in(within);sub_country=within[4:] if within.startswith('sub:') else '';area=sub_country or within
    def ranking(selected_period,prefix):
        d=agg[(agg.analysis=='status')&(agg.metric==metric)&(agg.plant_type==pt)&(agg.category==status)&(agg.period==selected_period)&(agg.geography.isin(pool))][['geography','value']].rename(columns={'geography':'country'})
        d=d[d.value>0].sort_values('value',ascending=False).reset_index(drop=True);d['rank']=d.index+1
        total=float(agg[(agg.analysis=='status')&(agg.metric==metric)&(agg.plant_type==pt)&(agg.category==status)&(agg.period==selected_period)&(agg.geography==area)].value.sum())
        d['percent']=d.value/total if total else 0;d['cumulative']=d['percent'].cumsum()
        if metric=='capacity_mw' and capacity_unit=='gw':d['value']=d.value/1000
        d['share']=d['percent'].map(lambda x:f'{x:.1%}');d['cumulative_share']=d['cumulative'].map(lambda x:f'{x:.1%}')
        if sub_country:d['country']=d.country.astype(str).str[len(sub_country)+3:]
        d=d.rename(columns={c:f'{prefix}_{c}' for c in ['rank','country','value','share','cumulative_share']})
        top_ten=float(d['percent'].head(10).sum())
        return d[[f'{prefix}_rank',f'{prefix}_country',f'{prefix}_value',f'{prefix}_share',f'{prefix}_cumulative_share']],total,top_ten
    left,left_total,left_top_ten=ranking(period,'p1');right,right_total,right_top_ten=ranking(p2,'p2');row_count=max(len(left),len(right));left=left.reindex(range(row_count));right=right.reindex(range(row_count));comparison=pd.concat([left,right],axis=1)
    if metric=='capacity_mw' and capacity_unit=='gw':left_total/=1000;right_total/=1000
    result['rankTotals']=[left_total,right_total] # the area's exact totals, for shares and the treemap's remainder
    series_unit={'capacity_mw':('GW' if capacity_unit=='gw' else 'MW'),'units':'units','power_stations':'power stations'}[metric]
    result['cards']=[card(f'{period} total ({series_unit})',fmt(left_total)),card(f'{period} top 10 share',f'{left_top_ten:.1%}'),card(f'{p2} total ({series_unit})',fmt(right_total)),card(f'{p2} top 10 share',f'{right_top_ten:.1%}')]
    result['chartType']='none'
    place_words=(['province','provinces'] if sub_country=='China' else ['state','states']) if sub_country else ['country','countries'];result['rankPlace']=place_words;result['rankArea']=area
    result['columns']=[{'key':'p1_rank','label':f'{period} rank','numeric':True},{'key':'p1_country','label':place_words[0].capitalize()},{'key':'p1_value','label':f'{period} total','numeric':True},{'key':'p1_share','label':f'{area} share'},{'key':'p1_cumulative_share','label':'Cumulative share'},{'key':'p2_rank','label':f'{p2} rank','numeric':True},{'key':'p2_country','label':place_words[0].capitalize()},{'key':'p2_value','label':f'{p2} total','numeric':True},{'key':'p2_share','label':f'{area} share'},{'key':'p2_cumulative_share','label':'Cumulative share'}];result['rows']=records(comparison)
elif view=='activity':
    activity_label=str(q.get('activity_year',summary['annual_periods'][-1]));year=activity_label[-4:];categories=[c for c in (q.get('activity_categories') or []) if isinstance(c,str)] or ['Newly proposed','Re-proposed','Permitted','Started construction','Resumed construction','Started operating','Retired','Cancelled'];scope=q.get('activity_scope','all_regions')
    # Provinces and states are stored as 'China — Shanxi'; their views list one country's and drop the prefix.
    prefixes={'china_provinces':'China — ','india_states':'India — ','us_states':'United States — '};prefix=prefixes.get(scope,'')
    entities=countries_in(q.get('within') or 'Global') if scope=='countries' else [e for e in activity_entities if e.startswith(prefix)] if prefix else activity_entities
    d=agg[(agg.analysis=='annual_change')&(agg.period.astype(str)==str(year))&(agg.metric==metric)&(agg.plant_type==pt)&(agg.geography.isin(entities))&(agg.category.isin(categories))][['geography','category','value']].copy()
    permitted=agg[(agg.analysis=='permit')&(agg.period.astype(str)==str(year))&(agg.metric==metric)&(agg.plant_type==pt)&(agg.geography.isin(entities))][['geography','category','value']].copy()
    d=pd.concat([d,permitted],ignore_index=True)
    d['value']=d['value'].abs() # activity counts size, so retirements (stored negative) add up like the rest
    p=d.pivot_table(index='geography',columns='category',values='value',aggfunc='sum',fill_value=0).reindex(columns=categories,fill_value=0).reset_index().rename(columns={'geography':'country'})
    if prefix:p['country']=p['country'].astype(str).str[len(prefix):]
    p['Total activity']=p[categories].sum(axis=1);p=p[p['Total activity']>0].sort_values(['Total activity','country'],ascending=[False,True]).reset_index(drop=True);p['rank']=p.index+1
    series_unit={'capacity_mw':'MW','units':'units','power_stations':'power stations'}[metric]
    if metric=='capacity_mw' and q.get('capacity_unit','mw')=='gw':
        for c in categories+['Total activity']:p[c]=p[c]/1000
        series_unit='GW'
    total=float(p['Total activity'].sum());top=p.country.iloc[0] if len(p) else '—'
    entity_label,singular={'countries':('Countries','country'),'china_provinces':('Provinces','province'),'india_states':('States','state'),'us_states':('States','state')}.get(scope,('Regions','region'));result['cards']=[card('Period',activity_label),card(f'Total activity ({series_unit})',fmt(total)),card(entity_label,f"{len(p):,}"),card(f'Top {singular}',top)]
    result['chartType']='stacked';result['series']=categories;result['chart']=[{'label':row['country'],'values':{c:row[c] for c in categories},'unit':series_unit} for _,row in p.iterrows()]
    cols=['rank','country']+categories+['Total activity'];result['columns']=[{'key':c,'label':singular.capitalize() if c=='country' else c,'numeric':c!='country'} for c in cols];result['rows']=records(p[cols])
elif view=='summary':
    # Step 3: GEM's published summary tables (python/summary_tables.py, ported from the summary
    # notebook), built from the same GCPT as this dashboard, checked against the dashboard's own
    # numbers, previewed, downloaded as Excel and (Apps Script site) written to Google Sheets.
    import os, sys, base64
    result['chartType']='summary'
    # The GCPT this dashboard was built from, or (a published dashboard) the GCPT columns it kept.
    gp=globals().get('gcpt_path')
    if not gp or not os.path.exists(str(gp)):gp='/work/output/summary_input.csv'
    if not os.path.exists(str(gp)) or not os.path.exists('/work/python/summary_tables.py'):
        result['summaryMissing']=True
    else:
        if '/work/python' not in sys.path:sys.path.insert(0,'/work/python')
        import summary_tables as ST
        key=(str(q.get('sum_release')),int(q.get('sum_last_year')),int(q.get('sum_planned_from')),int(q.get('sum_planned_to') or 2040),str(gp))
        if globals().get('_sum_key')!=key:
            if str(gp).endswith('summary_input.csv'):_u=pd.read_csv(gp,low_memory=False)
            else:
                from build_gcpt_dashboard import read_units_workbook
                _u=read_units_workbook(gp)
            _t=ST.build_summary_tables(_u,key[0],key[1],key[2],key[3])
            globals().update(_sum_key=key,_sum_units=_u,_sum_tables=_t,_sum_checks=ST.check_tables(_t,agg,summary['latest_period'],_u),_sum_notes=ST.input_notes(_u))
        tabs=[]
        for t,c in zip(_sum_tables,_sum_checks):
            h,r=ST.prepare_table(t['frame'])
            tabs.append({'title':t['title'],'tab':ST.tab_label(t),'sheet_url':t['sheet_url'],'worksheet_name':t['worksheet_name'],'headers':h,'rows':json.loads(json.dumps(r,default=lambda v:float(v) if hasattr(v,'__float__') else str(v))),'check':c})
        src_name=os.path.basename(str(summary.get('gcpt_source') or gp)) if str(gp).endswith('summary_input.csv') else os.path.basename(str(gp))
        result['summary']={'release':key[0],'last_year':key[1],'planned_from':key[2],'planned_to':key[3],'source':src_name,'tables':tabs,'notes':_sum_notes,'release_line':ST.release_line(key[0])}
        if q.get('sum_xlsx'):
            ST.write_xlsx(_sum_tables,key[0],'/work/output/summary_tables.xlsx')
            result['summaryXlsx']=base64.b64encode(open('/work/output/summary_tables.xlsx','rb').read()).decode()
    # END SUMMARY VIEW
elif view=='public':
    # Step 4: the public GCPT dashboard (GlobalEnergyMonitor/GCPT-dashboard-v2), built by
    # python/public_dashboard.py (a port of the repo's notebook) from this dashboard's units,
    # checked against this dashboard's numbers and compared with what the public dashboard shows
    # now. The repo's current config files and data come from the page (q['pub_repo']).
    import os, sys, base64
    result['chartType']='public'
    if not os.path.exists('/work/python/public_dashboard.py'):
        result['publicMissing']='This dashboard was opened without the public dashboard builder. Reload the page and open it again.'
    else:
        if '/work/python' not in sys.path:sys.path.insert(0,'/work/python')
        import public_dashboard as PD
        lp=summary['latest_period']
        if q.get('pub_repo'):globals().update(_pub_repo=q['pub_repo'],_pub_repo_key=q.get('pub_repo_key'),_pub_cfg_key=None)
        repo=globals().get('_pub_repo') if globals().get('_pub_repo_key')==q.get('pub_repo_key') else None
        if q.get('pub_repo_key') and repo is None:result['publicNeedsRepo']=True
        try:
            if globals().get('_pub_key')!=lp:
                _pr=PD.build_public_dashboard(units,PD.places_from_geographies(units,region_column,' | '),lp)
                globals().update(_pub_key=lp,_pub_res=_pr,_pub_checks=PD.check_against_explorer(_pr,agg,lp),_pub_cfg_key=None)
            res=_pub_res
            if repo and globals().get('_pub_cfg_key')!=(lp,q.get('pub_repo_key')):
                try:_cf=PD.update_configs(res,repo['chart'],repo['page'],repo['text']);_ce=''
                except Exception as _e:_cf=None;_ce=str(_e)
                globals().update(_pub_cfg=_cf,_pub_cfg_error=_ce,_pub_live=PD.compare_with_live(res,json.loads(repo.get('live_status') or '[]')),_pub_cfg_key=(lp,q.get('pub_repo_key')))
            cf=globals().get('_pub_cfg') if repo else None
            st=res['settings']
            result['public']={'settings':st,'places':len(res['countries']),'checks':_pub_checks,
                'repo':{k:repo.get(k) for k in ['source','sha','loaded_at','live_dataset']} if repo else None,
                'configError':globals().get('_pub_cfg_error') if repo else '',
                'live':globals().get('_pub_live') if repo else None,
                'summaries':[x for x in cf['summaries'] if x['before']!=x['after'] or x.get('added')] if cf else [],
                'summariesTotal':len(cf['summaries']) if cf else 0,
                'dropdownWithoutData':cf['dropdown_without_data'] if cf else [],
                'addedToDropdown':cf['added_to_dropdown'] if cf else [],
                'files':[{'path':p_} for p_ in list(res['file_names'].values())+list(cf['files'])+[f"public/assets/data/gcpt_{st['slug']}_dashboard_data.xlsx"]] if cf else [],
                'downloads':[{'suffix':d_['suffix'],'title':d_['title']} for d_ in PD.DOWNLOAD_SPECS]}
            if q.get('pub_zip'):
                result['publicZip']=base64.b64encode(PD.zip_bundle(res,cf)).decode()
            if q.get('pub_files'):
                _b=PD.bundle(res,cf)
                enc=lambda v_:base64.b64encode(v_.encode('utf-8') if isinstance(v_,str) else v_).decode()
                result['publicFiles']={'files':[{'path':p_,'data':enc(v_)} for p_,v_ in _b['files'].items()],
                    'downloads':[{'suffix':k_,'data':enc(v_)} for k_,v_ in _b['downloads'].items()]}
        except ValueError as _e:
            result['publicMissing']=f'The public dashboard could not be built from this release: {_e}'
    # END PUBLIC VIEW
elif view=='units':
    # Units: every unit in the selected place with its attributes and its status each half-year (one
    # letter per period), plus the status-change key, for the Units page's own table and filters.
    periods=[p for p in summary['historical_periods']+[summary['latest_period']] if p in units.columns]
    keep=['GEM unit/phase ID','Plant name','Unit name','Country/Area','Subnational unit (province, state)','Wiki URL','Capacity (MW)','Status','Combustion technology','Plant type','Start year','Retired year','Planned retirement','Captive']
    if len(periods)<2 or not all(c in units.columns for c in ['Plant name','Wiki URL','Subnational unit (province, state)']):
        result['chartType']='units';result['unitsMissing']=True
    else:
        uu=units[units[region_column].fillna('').astype(str).str.split(' | ',regex=False).apply(lambda labels:geo in labels)]
        if pt!='All':uu=uu[uu['Plant type'].eq(pt)]
        uu=uu.sort_values('Capacity (MW)',ascending=False)
        codes={'announced':'A','pre-permit':'P','permitted':'M','construction':'C','operating':'O','mothballed':'B','retired':'R','shelved':'S','cancelled':'X'}
        hist=uu[periods].fillna('').astype(str).apply(lambda col:col.str.strip().str.lower().map(codes).fillna('-'))
        def col(c,num=False):
            if c not in uu.columns:return [None]*len(uu)
            v=pd.to_numeric(uu[c],errors='coerce') if num else uu[c]
            return [None if pd.isna(x) else (round(float(x),1) if num else str(x)) for x in v]
        from pathlib import Path
        key={}
        kp=next((k for k in [Path('/work/data/status changes key.csv'),Path('data/status changes key.csv')] if k.exists()),None)
        if summary.get('status_key'):key=summary['status_key']
        elif kp:
            kd=pd.read_csv(kp);key=dict(zip(kd.iloc[:,0].astype(str),kd.iloc[:,1].astype(str)))
        result['chartType']='units'
        result['units']={'periods':periods,'codes':codes,'key':key,'history':[''.join(r) for r in hist.itertuples(index=False)],
            'cols':{'id':col('Unit ID' if 'Unit ID' in uu.columns else 'GEM unit/phase ID'),'plant':col('Plant name'),'unit':col('Unit name'),'country':col('Country/Area'),'sub':col('Subnational unit (province, state)'),'wiki':col('Wiki URL'),
                    'mw':col('Capacity (MW)',True),'status':col('Status'),'tech':col('Combustion technology'),'ptype':col('Plant type'),'start':col('Start year',True),'retired':col('Retired year',True),'planned':col('Planned retirement',True),'captive':col('Captive')}}
        result['unitsPlace']=geo
    from pathlib import Path
    result['unitsBuilt']=summary.get('generated_at_utc');result['unitsSources']=[Path(str(x)).name for x in [summary.get('gcpt_source'),summary.get('history_source')] if x]
    # END UNITS VIEW
elif view=='age':
    status=q['status'];capacity_unit=q.get('capacity_unit','mw');geos=q.get('geographies') or [geo];split=q.get('age_split','technology')
    import numpy as np
    bounds=list(range(0,81,5));labels=[f'{lo}–{lo+5}' if lo==0 else f'{lo+1}–{lo+5}' for lo in bounds]+['86+']
    def age_units(g):
        u=units.copy()
        membership=u[region_column].fillna('').astype(str).str.split(' | ',regex=False).apply(lambda region_labels:g in region_labels)
        u=u[membership]
        if pt!='All':u=u[u['Plant type'].eq(pt)]
        normalized_status=u['Status'].fillna('').astype(str).str.lower()
        if status=='Operating + Mothballed':u=u[normalized_status.isin(['operating','mothballed'])]
        elif status=='Pre-construction':u=u[normalized_status.isin(['announced','pre-permit','permitted'])]
        elif status=='Active pipeline':u=u[normalized_status.isin(['announced','pre-permit','permitted','construction'])]
        elif status=='Shelved + Cancelled':u=u[normalized_status.isin(['shelved','cancelled'])]
        else:u=u[normalized_status.eq(str(status).lower())]
        u['age']=pd.to_numeric(u['Plant age (years)'],errors='coerce');u=u[u.age.notna()&u.age.ge(0)].copy()
        u['technology']=u['Combustion technology'].fillna('unknown').astype(str).str.strip().replace('','unknown')
        if split=='plan':
            # Retirement plan: whether the unit has a planned retirement year or not.
            planned=pd.to_numeric(u['Planned retirement'],errors='coerce')
            u['technology']=np.where(planned.isna(),'No planned retirement','Planned retirement')
        u['age_band']=pd.cut(u.age,bins=[-0.001]+[x+5 for x in bounds]+[float('inf')],labels=labels,right=True)
        return u
    selected_units={g:age_units(g) for g in geos}
    if split=='plan':
        technologies=['Planned retirement','No planned retirement']
        result['ageSplit']='plan'
    else:
        technologies=['subcritical','supercritical','ultra-supercritical','unknown','IGCC']
        # Every region shares one technology list, so all panels use the same colours.
        extras=sorted({x for u in selected_units.values() for x in u.technology.dropna().unique()}-set(technologies));technologies+=extras
    # Units by start year (the default): one place, unit by unit, as in the country profile. Releases
    # published without the unit fields, or several places, fall back to the capacity bars.
    if split=='units' and len(geos)==1:
        u0=selected_units[geos[0]]
        if all(c in u0.columns for c in ['Plant name','Unit name','Start year','Planned retirement']):
            pr=pd.to_numeric(u0['Planned retirement'],errors='coerce');sy=pd.to_numeric(u0['Start year'],errors='coerce')
            _sub=u0['Subnational unit (province, state)'] if 'Subnational unit (province, state)' in u0.columns else pd.Series('',index=u0.index)
            result['ageUnits']=[[int(a),round(float(m),1),t,str(pl),str(un) if pd.notna(un) else '',int(r) if pd.notna(r) else None,str(st).lower(),int(y) if pd.notna(y) else None,str(sb) if pd.notna(sb) else '',str(co) if pd.notna(co) else ''] for a,m,t,pl,un,r,st,y,sb,co in zip(u0.age,u0['Capacity (MW)'].fillna(0),u0.technology,u0['Plant name'],u0['Unit name'],pr,u0['Status'],sy,_sub,u0['Country/Area']) if m>0]
            result['ageUnitsPlace']=geos[0]
    series_unit={'capacity_mw':'MW','units':'units','power_stations':'power stations'}[metric]
    if metric=='capacity_mw' and capacity_unit=='gw':series_unit='GW'
    def age_table(u):
        if metric=='capacity_mw':grouped=u.groupby(['age_band','technology'],observed=False)['Capacity (MW)'].sum()
        elif metric=='units':grouped=u.groupby(['age_band','technology'],observed=False)['GEM unit/phase ID'].nunique()
        else:grouped=u.groupby(['age_band','technology'],observed=False)['GEM location ID'].nunique()
        table=grouped.unstack(fill_value=0).reindex(index=labels,columns=technologies,fill_value=0) if len(grouped) else pd.DataFrame(0,index=labels,columns=technologies)
        if metric=='capacity_mw' and capacity_unit=='gw':table=table/1000
        table['Total']=table.sum(axis=1);return table.reset_index().rename(columns={'age_band':'Age range (years)','index':'Age range (years)'})
    def chart_rows(table):
        return [{'label':row['Age range (years)'],'values':{c:row[c] for c in technologies},'unit':series_unit} for _,row in table.iterrows()]
    if len(geos)>1:
        # Several regions: one age profile per region, drawn as a grid of panels.
        tables={g:age_table(selected_units[g]) for g in geos}
        result['cards']=[card(f'{g} · average age',f"{float(selected_units[g].age.mean()):.1f} years" if len(selected_units[g]) else '—') for g in geos]
        result['chartType']='stacked';result['series']=technologies;result['chart']=chart_rows(tables[geos[0]])
        result['panels']=[{'title':g,'rows':chart_rows(tables[g])} for g in geos]
        long=pd.concat([tables[g].assign(Region=g) for g in geos],ignore_index=True)
        cols=['Region','Age range (years)']+technologies+['Total'];result['columns']=[{'key':c,'label':c.title() if c not in ['IGCC','Age range (years)','Region'] and split!='plan' else c,'numeric':c not in ['Age range (years)','Region']} for c in cols];result['rows']=records(long[cols])
    else:
        u=selected_units[geos[0]];table=age_table(u)
        average=float(u.age.mean()) if len(u) else 0;median=float(u.age.median()) if len(u) else 0
        decade=u.age.apply(lambda age:'50+' if age>=50 else f'{int(age//10)*10}–{int(age//10)*10+9}');mode=(decade.value_counts().index[0] if len(decade) else '—')
        # Average age at retirement: units retired since 2000 in this place (their GCPT plant age is the
        # age at retirement), weighted by capacity.
        rt=units[units[region_column].fillna('').astype(str).str.split(' | ',regex=False).apply(lambda r:geos[0] in r)]
        if pt!='All':rt=rt[rt['Plant type'].eq(pt)]
        rt=rt[rt['Status'].fillna('').astype(str).str.lower().eq('retired')]
        rt_year=pd.to_numeric(rt['Retired year'],errors='coerce') if 'Retired year' in rt.columns else pd.Series(dtype=float)
        rt_age=pd.to_numeric(rt['Plant age (years)'],errors='coerce');rt_mw=pd.to_numeric(rt['Capacity (MW)'],errors='coerce').fillna(0)
        ok=rt_year.ge(2000)&rt_age.notna()&rt_age.ge(0)&rt_mw.gt(0)
        retire_age=float(rt_age[ok].mean()) if ok.any() else None
        retire_age_mw=float((rt_age[ok]*rt_mw[ok]).sum()/rt_mw[ok].sum()) if ok.any() else None
        result['retireAge']={'age':retire_age,'weighted':retire_age_mw,'units':int(ok.sum()),'gw':float(rt_mw[ok].sum()/1000)}
        result['cards']=[card('Average age',f'{average:.1f} years'),card('Median age',f'{median:.1f} years'),card('Most common age range',mode),card('Average retirement age (since 2000)',f'{retire_age:.1f} years' if retire_age is not None else 'No retirements'),card('Capacity-weighted retirement age',f'{retire_age_mw:.1f} years' if retire_age_mw is not None else 'No retirements')]
        result['chartType']='stacked';result['series']=technologies;result['chart']=chart_rows(table)
        cols=['Age range (years)']+technologies+['Total'];result['columns']=[{'key':c,'label':c.title() if c not in ['IGCC','Age range (years)'] and split!='plan' else c,'numeric':c!='Age range (years)'} for c in cols];result['rows']=records(table[cols])
elif view in ['status_all','changes_all']:
    # Countries by status / by changes: one line per chosen status (or change), counting countries with
    # any of it in each period; the table is tidy (one row per country and period, a column per status).
    picks=[s for s in (q.get('statuses') or [q.get('status')]) if s];frequency=q.get('frequency','half_year' if view=='status_all' else 'annual');capacity_unit=q.get('capacity_unit','mw');ordered=summary['historical_periods']+[summary['latest_period']]
    start=q.get('start_period',ordered[0]);end=q.get('end_period',ordered[-1]);start_i=ordered.index(start) if start in ordered else 0;end_i=ordered.index(end) if end in ordered else len(ordered)-1;low,high=sorted([start_i,end_i]);visible_periods=ordered[low:high+1]
    if view=='status_all':
        if frequency=='annual':visible_periods=[p for p in visible_periods if p.startswith('H2 ')]
        labels=[p[3:] if frequency=='annual' else p for p in visible_periods];analysis='status';keys=visible_periods
    elif view=='changes_all':
        # Always annual (H2 to H2), chosen by year. On a mid-year release the latest year is only its
        # first half (H2 of the year before to H1), and is flagged as such.
        frequency='annual';years_all=[str(y) for y in summary['annual_periods']]
        ys=[y for y in (q.get('start_year'),q.get('end_year')) if str(y) in years_all]
        lo_y,hi_y=sorted([str(ys[0]),str(ys[-1])]) if len(ys)==2 else (years_all[0],years_all[-1])
        labels=[y for y in years_all if lo_y<=y<=hi_y];analysis='annual_change';keys=labels
        if summary['latest_period'].startswith('H1') and labels and labels[-1]==summary['latest_period'][-4:]:result['partialYear']=labels[-1]
    elif frequency=='annual':
        labels=[]
        for period_name in visible_periods:
            year=period_name[-4:]
            if (period_name.startswith('H2 ') or period_name==summary['latest_period']) and year not in labels:labels.append(year)
        analysis='annual_change';keys=labels
    else:
        labels=visible_periods;analysis='change';keys=visible_periods
    series_unit={'capacity_mw':'MW','units':'units','power_stations':'power stations'}[metric];scale=1
    if metric=='capacity_mw' and capacity_unit=='gw':scale=1000;series_unit='GW'
    name=lambda s:str(s)[:1].upper()+str(s)[1:]
    names=[name(s) for s in picks]
    d=agg[(agg.analysis==analysis)&(agg.metric==metric)&(agg.plant_type==pt)&(agg.category.isin(picks))&(agg.geography.isin(countries))][['geography','period','category','value']].copy();d['period']=d.period.astype(str)
    d=d[d.period.isin(keys)];d['period']=d.period.map(dict(zip(keys,labels)))
    wide=d.pivot_table(index=['geography','period'],columns='category',values='value',aggfunc='sum',fill_value=0)
    full=pd.MultiIndex.from_product([countries,labels],names=['geography','period'])
    wide=wide.reindex(index=full,columns=picks,fill_value=0)
    counts={s:[int((wide[s].xs(l,level='period').abs()>0).sum()) for l in labels] for s in picks}
    totals={s:[float(wide[s].xs(l,level='period').sum())/scale for l in labels] for s in picks}
    active=wide.abs().sum(axis=1).groupby(level='geography').sum();keep=[c for c in countries if active.get(c,0)>0]
    t=(wide/scale).loc[keep].reset_index();t.columns=['country','period']+names
    order={l:i for i,l in enumerate(labels)};t=t.sort_values(['country','period'],key=lambda s:s.map(order) if s.name=='period' else s.astype(str).str.casefold())
    period_label='Year' if frequency=='annual' else 'Period'
    rows=records(t)+[{'country':'All countries','period':l,**{n:totals[s][i] for s,n in zip(picks,names)},'_summary':1} for i,l in enumerate(labels)]+[{'country':'Number of countries','period':l,**{n:counts[s][i] for s,n in zip(picks,names)},'_summary':1} for i,l in enumerate(labels)]
    result['columns']=[{'key':'country','label':'Country'},{'key':'period','label':period_label}]+[{'key':n,'label':f'{n} ({series_unit})','numeric':True} for n in names];result['rows']=rows
    if view=='changes_all':
        # What each year covers, beside the clean Year: a mid-year release's latest year is a half-year.
        part=result.get('partialYear')
        for r in rows:r['coverage']=f"H2 {int(part)-1} to H1 {part} (first half only)" if part and str(r.get('period'))==part else 'Full year (H2 to H2)'
        result['columns'].insert(2,{'key':'coverage','label':'Coverage'})
    # Countries by changes with one change: each country's last period with that change, on every row.
    if view=='changes_all' and len(picks)==1:
        nz=t[t[names[0]].abs()>0];last=nz.assign(_o=nz['period'].map(order)).sort_values('_o').groupby('country')['period'].last()
        for r in rows:r['last_activity']='—' if r.get('_summary') else last.get(r['country'],'None')
        result['columns'].append({'key':'last_activity','label':'Last year with activity' if frequency=='annual' else 'Last period with activity'})
    first_label=labels[0] if labels else start;last_label=labels[-1] if labels else end
    if len(picks)==1:
        c=counts[picks[0]];first=c[0] if c else 0;latest=c[-1] if c else 0;percent=(latest-first)/first if first else 0
        result['cards']=[card(f'{first_label} countries',f'{first:,}'),card(f'{last_label} countries',f'{latest:,}'),card('Net change',f'{latest-first:+,}'),card('Percent change',f'{percent:.1%}')]
    else:
        result['cards']=[card(f'{n} · {last_label} countries',f"{(counts[s][-1] if labels else 0):,} ({(counts[s][-1]-counts[s][0] if labels else 0):+,} since {first_label})") for s,n in zip(picks,names)]
    result['chartType']='country-lines';result['series']=names;result['seriesUnit']=series_unit
    result['chart']=[{'label':l,'values':{n:counts[s][i] for s,n in zip(picks,names)}} for i,l in enumerate(labels)]
json.dumps(result)
`);
    self.postMessage({type:'result',id:message.id,data:JSON.parse(result)});
  }catch(error){self.postMessage({type:'queryError',id:message.id,message:cleanError(error)});}
}

self.onmessage=event=>{if(event.data.type==='buildGcpt')buildGcpt(event.data);if(event.data.type==='build')build(event.data);if(event.data.type==='query')query(event.data);};

