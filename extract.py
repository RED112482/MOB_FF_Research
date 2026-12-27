"""Sample archive grids once per UTC time across overlapping report windows."""
import argparse
from inventory import FIRST,reports,stamp,window,write_html
from grids import Path,datetime,timedelta,np,ThreadPoolExecutor,fetch,url,csv,json

FACTOR=1.609344**2/.3048**3
RADII=(1,3,5)

def masks(r):
    y,x=np.ogrid[0:300,0:400]
    d=np.hypot((x*.01-89.995-r['x'])*111.2*np.cos(np.radians(r['y'])),
               (32.995-y*.01-r['y'])*111.2)
    return {k:np.where(d<=k) for k in RADII}

def sample(grid,idx):
    v=grid[idx]
    v=v[np.isfinite(v)]*FACTOR
    if not len(v): return None
    return [round(float(v.max()),2),round(float(np.percentile(v,90)),2),len(v)]

def main():
    parser=argparse.ArgumentParser(description=__doc__)
    sel=parser.add_mutually_exclusive_group(required=True)
    sel.add_argument('--date',action='append',help='UTC YYYY-MM-DD, repeatable')
    sel.add_argument('--all',action='store_true')
    parser.add_argument('--embed',action='store_true',help='add complete windows to index.html')
    parser.add_argument('--workers',type=int,choices=range(1,6),default=3)
    parser.add_argument('--plan',action='store_true')
    args=parser.parse_args()
    rows=reports()
    selected=[r for r in rows if args.all or stamp(r).date().isoformat() in args.date]
    if not selected: parser.error('No matching reports')
    jobs={}
    for r in selected:
        for t in window(r):
            jobs.setdefault(t,[]).append(r)
    times=sorted(t for t in jobs if t>=FIRST)
    print(len(selected),'reports,',len(times),'unique candidate grids,',len(jobs)-len(times),'before archive')
    if args.plan:return
    Path('cache').mkdir(exist_ok=True)
    points={r['id']:masks(r) for r in selected}
    series={r['id']:{k:[] for k in RADII} for r in selected}
    with open('samples.csv','w') as out, ThreadPoolExecutor(args.workers) as pool:
        w=csv.writer(out)
        w.writerow(['id','lsr_utc','grid_utc','offset_min','radius_km','valid_cells','total_cells','max_cfs_smi','p90_cfs_smi','delta10_max_cfs_smi','delta30_max_cfs_smi','delta60_max_cfs_smi','status','source'])
        results=pool.map(fetch,times)
        for t in sorted(jobs):
            path=next(results) if t>=FIRST else None
            grid=np.load(path) if path else None
            for r in jobs[t]:
                rid=r['id']
                for k,idx in points[rid].items():
                    seq=series[rid][k]
                    s=sample(grid,idx) if path else None
                    changes=[round(s[0]-seq[-j][0],2) if s and len(seq)>=j and seq[-j] else '' for j in (1,3,6)]
                    seq.append(s)
                    status='before_archive' if t<FIRST else 'fetch_or_decode_failed' if not path else 'no_data' if not s else 'partial_cells' if s[2]<len(idx[0]) else 'ok'
                    w.writerow([rid,r['time'],t.isoformat()+'Z',int((t-stamp(r)).total_seconds()/60),k,s[2] if s else 0,len(idx[0]),*(s[:2] if s else ['','']),*changes,status,url(t)])
            out.flush()
    complete=0
    for r in selected:
        a=series[r['id']]
        if all(all(seq) for seq in a.values()):
            complete+=1
            r['series']=a
            r['total']={k:len(idx[0]) for k,idx in points[r['id']].items()}
            r['times']=[t.strftime('%Y%m%d%H%M') for t in window(r)]
    print(complete,'complete time series across all radii. Inspect samples.csv for missing cells.')
    if args.embed: write_html(rows)
if __name__=='__main__': main()
