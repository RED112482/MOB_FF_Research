"""Build report-specific playback bundles from cached regional fields."""
from pathlib import Path
from datetime import datetime, timedelta
from functools import lru_cache
import json
import argparse
from concurrent.futures import ThreadPoolExecutor
from predictors import download
import numpy as np
from predictors import FIELDS, valid, stamp, summarize, masks, reports
from spatial import tile

@lru_cache(maxsize=48)
def cached(key,t):
    folder=Path('cache')
    if key!='usf': folder=folder/(FIELDS[key][0]+'_00.00')
    path=folder/f'{t:%Y%m%d%H%M}.npy'
    if not path.exists(): return None
    return np.load(path,mmap_mode='r')

def targets(r):
    report=stamp(r)
    # The original June pilot uses a common UTC replay for all its reports.
    times=([datetime.strptime(t,'%Y%m%d%H%M') for t in r['times']] if r.get('times') else
           [datetime(2023,6,19,18)+timedelta(minutes=10*i) for i in range(16)])
    return sorted(set(times+[report]))

def jobs_for(rows):
    jobs={}
    for r in rows:
        for target in targets(r):
            for key in FIELDS:
                jobs[key,valid(target,key)]=None
            jobs['usf',valid(target,'usf')-timedelta(minutes=30)]=None
    return list(jobs)

def build(r):
    report=stamp(r)
    times=targets(r)
    idx=masks(r)
    data={'times':[t.isoformat(timespec='minutes')+'Z' for t in times],
          'report':times.index(report),'layers':{},'cells':[len(i[0]) for i in idx.values()]}
    for key in [*FIELDS,'change']:
        k='usf' if key=='change' else key
        _,_,unit,scale=FIELDS[k]
        frames={}
        layer={'unit':unit,'refs':[],'frames':frames}
        for target in times:
            t=valid(target,k)
            label=t.isoformat(timespec='minutes')+'Z'
            layer['refs'].append(label)
            if label in frames: continue
            grid=cached(k,t)
            if grid is None: continue
            if key=='change':
                earlier=cached(k,t-timedelta(minutes=30))
                if earlier is None: continue
                grid=grid-earlier
            stats=[summarize(grid,i,scale)[:3] for i in idx.values()]
            frames[label]=[stats,tile(r,grid,scale)]
        if frames:
            data['layers'][key]=layer
    return data

def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--plan',action='store_true')
    parser.add_argument('--download',action='store_true',help='Retrieve missing native grids')
    parser.add_argument('--workers',type=int,default=3,choices=range(1,8))
    parser.add_argument('--date',help='UTC report date YYYY-MM-DD')
    parser.add_argument('--allow-gaps',action='store_true',help='Rebuild even when some grids are absent')
    args=parser.parse_args()
    rows=[r for r in reports() if r['series'] and (not args.date or stamp(r).date().isoformat()==args.date)]
    if not rows:parser.error('No replay reports for selected date')
    jobs=jobs_for(rows)
    missing=[j for j in jobs if cached(*j) is None]
    print(len(rows),'reports,',len(jobs),'native grids,',len(missing),'missing',flush=True)
    if args.plan:return
    if args.download:
        with ThreadPoolExecutor(args.workers) as pool:
            missing=[j for j,path in zip(missing,pool.map(download,missing)) if not path]
        cached.cache_clear()
    if missing and not args.allow_gaps:
        raise SystemExit(f'{len(missing)} grids missing. Retry with --download before rebuilding.')
    Path('playback').mkdir(exist_ok=True)
    for r in rows:
        data=build(r)
        path=Path('playback')/f"{r['id']}.js"
        tmp=path.with_suffix('.tmp')
        tmp.write_text('registerHistory('+str(r['id'])+','+json.dumps(data,separators=(',',':'),allow_nan=False)+')\n')
        tmp.replace(path)
        print(path,path.stat().st_size,sum(len(v['frames']) for v in data['layers'].values()),flush=True)

if __name__=='__main__': main()
