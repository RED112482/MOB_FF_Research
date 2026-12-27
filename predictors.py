"""Sample native MRMS predictors at report locations without rounding times forward."""
from collections import defaultdict
from extract import masks, FACTOR, RADII
from inventory import reports, stamp, window, write_html
from grids import PRODUCT, fetch, url, timedelta, ThreadPoolExecutor, np, csv
import argparse

# Product name (without vertical level), minutes between grids, display unit, scale.
FIELDS={
    'usf':(PRODUCT[:-6],10,'cfs/smi',FACTOR),
    'soil':('FLASH_CREST_MAXSOILSAT',10,'%',1),
    'rate':('PrecipRate',2,'in/h',1/25.4),
}
for h in (1,3,6):
    FIELDS[f'qpe{h}']=(f'RadarOnly_QPE_{h:02}H',2 if h==1 else 60,'in',1/25.4)
    FIELDS[f'ffg{h}']=(f'FLASH_QPE_FFG{h:02}H',2,'%',1)
    FIELDS[f'ari{h}']=(f'FLASH_QPE_ARI{h:02}H',2,'yr',1)

def valid(t,key):
    return t-timedelta(minutes=t.minute%FIELDS[key][1])

def plan(rows,keys,history):
    jobs=defaultdict(list)
    for r in rows:
        for target in (window(r) if history else [stamp(r)]):
            for key in keys:
                jobs[key,valid(target,key)].append((r,target))
    return jobs

def download(job):
    key,t=job
    return fetch(t,FIELDS[key][0]+'_00.00')

def summarize(grid,idx,scale):
    if grid is None: return None,None,0,'unavailable'
    cells=grid[idx]
    v=cells[np.isfinite(cells)]*scale
    if not len(v): return None,None,0,'no_data'
    return (round(float(v.max()),2),round(float(np.percentile(v,90)),2),
            len(v),'ok' if len(v)==len(cells) else 'partial_cells')

def main():
    p=argparse.ArgumentParser(description=__doc__)
    dates=p.add_mutually_exclusive_group(required=True)
    dates.add_argument('--date',action='append',help='YYYY-MM-DD UTC (repeatable)')
    dates.add_argument('--all',action='store_true')
    p.add_argument('--fields',nargs='+',choices=FIELDS,default=list(FIELDS))
    p.add_argument('--history',action='store_true',help='Use 10-minute targets from -6 h through +1 h instead of report time')
    p.add_argument('--embed',action='store_true',help='Update report snapshots in index.html')
    p.add_argument('--workers',type=int,choices=range(1,6),default=3)
    p.add_argument('--plan',action='store_true')
    p.add_argument('--output',default='predictors.csv')
    args=p.parse_args()
    if args.history and args.embed:p.error('--embed requires report snapshots')
    rows=reports()
    selected=[r for r in rows if args.all or stamp(r).date().isoformat() in args.date]
    if not selected:p.error('No matching reports')
    jobs=plan(selected,dict.fromkeys(args.fields),args.history)
    print(len(selected),'reports,',len(jobs),'distinct product grids')
    if args.plan:return
    points={r['id']:masks(r) for r in selected}
    missing=0
    with open(args.output,'w',newline='') as out,ThreadPoolExecutor(args.workers) as pool:
        w=csv.writer(out)
        w.writerow(['id','report_utc','target_utc','grid_utc','target_minus_grid_min','grid_minus_report_min',
                    'field','unit','radius_km','max','p90','valid_cells','total_cells','status','source'])
        for (key,t),file in zip(jobs,pool.map(download,jobs)):
            product,_,unit,scale=FIELDS[key]
            source=url(t,product+'_00.00')
            grid=np.load(file) if file else None
            if file is None:missing+=1
            for r,target in jobs[key,t]:
                age=int((target-t).total_seconds()/60)
                offset=int((t-stamp(r)).total_seconds()/60)
                samples={}
                for k,idx in points[r['id']].items():
                    hi,p90,n,status=summarize(grid,idx,scale)
                    total=len(idx[0])
                    samples[k]=[hi,p90,n,total]
                    w.writerow([r['id'],r['time'],target.isoformat()+'Z',t.isoformat()+'Z',age,
                                offset,key,unit,k,hi,p90,n,total,status,source])
                if args.embed and file:
                    r.setdefault('snapshot',{})[key]=dict(unit=unit,utc=t.strftime('%Y-%m-%d %H:%M'),
                                                           age=age,values=samples)
            out.flush()
    if args.embed:write_html(rows)
    print(missing,'unavailable grids. Review status and valid cell counts in',args.output)
    if missing:raise SystemExit(2)
if __name__=='__main__': main()
