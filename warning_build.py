"""Build point-in-time flood product matches from IEM polygon revisions and NWS text."""
import json,re,subprocess,collections
from datetime import datetime,timezone
from pathlib import Path
from concurrent.futures import ThreadPoolExecutor
from shapely.geometry import shape,Point
root=Path('cache/alerts')
root.mkdir(parents=True,exist_ok=True)
def fetch(name,url):
    f=root/name
    if not f.exists():
        text=subprocess.check_output(['curl','-fsSL','--retry','3','--max-time','75',url]).decode()
        if name.endswith('.json'):json.loads(text)
        else: assert 'KMOB' in text and 'FF.W.' in text,name
        f.write_text(text)
    return f.read_text()
api='https://mesonet.agron.iastate.edu/api/1/'
reports=json.loads(Path('index.html').read_text().split('const [D,G,T]=')[1].splitlines()[0])[0]
def stamp(s):return int(datetime.fromisoformat(s.replace('Z','+00:00')).timestamp()/60)
events=collections.defaultdict(list)
for y in range(2016,2027):
    url=api+f'vtec/sbw_interval.geojson?begints={y}-01-01T00:00:00Z&endts={y+1}-01-01T00:00:00Z&wfo=MOB&ph=FA&ph=FF&only_new=false&include_can=true'
    for item in json.loads(fetch(f'{y}.json',url))['features']:
        p=item['properties']
        if p['ph_sig'] not in ['FA.Y','FF.W'] or p['status']=='CAN':continue
        start=stamp(p['utc_polygon_begin'])
        end=min(stamp(p['utc_polygon_end']),stamp(p['utc_expire']))
        if start>=end:continue
        key=f"{p['year']}-KMOB-{p['ph_sig']}-{p['eventid']:04}"
        events[key].append((start,end,p['status'],p['product_id'],shape(item['geometry'])))
cases={}
needed=set()
for r in reports:
    t=int(datetime.strptime(r['time'],'%Y/%m/%d %H:%M').replace(tzinfo=timezone.utc).timestamp()/60)
    pt=Point(r['x'],r['y'])
    nearby={}
    for key,seq in events.items():
        if any(a<=t+180 and b>t-180 and poly.covers(pt) for a,b,_,_,poly in seq):
            nearby[key]=sorted(seq,key=lambda row:row[0])
            if 'FF.W' in key:needed.update(row[3] for row in seq)
    # Retrieve advisory history for three hours before the warning even for long leads.
    for key,seq in list(nearby.items()):
        if 'FF.W' not in key:continue
        for a,b,_,_,poly in seq:
            if not a<=t<b or not poly.covers(pt):continue
            begin=a
            for u,v,_,_,prev in reversed(seq):
                if v==begin and prev.covers(pt):begin=u
            for adv,versions in events.items():
                if 'FA.Y' in adv and any(u<begin and v>begin-180 and p.covers(pt) for u,v,_,_,p in versions):
                    nearby[adv]=sorted(versions,key=lambda row:row[0])
    cases[r['id']]=(t,pt,nearby)
def product(pid):return fetch(pid+'.txt',api+'nwstext/'+pid)
print(len(needed),'products',flush=True)
with ThreadPoolExecutor(5) as pool:
    list(pool.map(product,sorted(needed)))

def classify(pid,key,action,prior):
    if 'FA.Y' in key:return 1
    text=product(pid).upper()
    etn=key[-4:]
    # Isolate the matching VTEC segment, especially for partial cancellations.
    parts=[s for s in text.split('$$') if 'KMOB.FF.W.'+etn+'.' in s]
    if not parts:raise ValueError((pid,key))
    segment=next((s for s in parts if '.'+action+'.KMOB.FF.W.'+etn+'.' in s),parts[0])
    flat=' '.join(segment.split())
    if re.search(r'FLASH FLOOD EMERGENCY|DAMAGE THREAT\s*\.+\s*CATASTROPHIC',flat):return 4
    if re.search(r'DAMAGE THREAT\s*\.+\s*CONSIDERABLE',flat):return 3
    if action=='EXP' and prior:return prior
    return 2

data={}
polys={}
for rid,(t,pt,nearby) in cases.items():
    matches=[]
    for key,seq in nearby.items():
        prior=None
        for a,b,action,pid,poly in seq:
            tier=classify(pid,key,action,prior)
            prior=tier
            if not poly.covers(pt):continue
            ref=key+'-'+pid
            assert ref not in polys or polys[ref]['geometry']==poly.__geo_interface__
            polys[ref]=dict(key=key,pid=pid,tier=tier,action=action,geometry=poly.__geo_interface__)
            matches.append([ref,a-t,b-t])
    data[rid]=sorted(matches,key=lambda x:x[1])
assert len(data)==len(reports)
counts=collections.Counter(max((polys[k]['tier'] for k,a,b in rows if a<=0<b),default=0) for rows in data.values())
print('Highest active tier',counts)
Path('warning-data.js').write_text('window.warningData='+json.dumps([data,polys],separators=(',',':'))+';\n')
