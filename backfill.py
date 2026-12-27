"""Cache native CREST for complete LSR windows and the 30 min needed for differences."""
from inventory import reports,window,stamp
from grids import fetch,Path,ThreadPoolExecutor,timedelta,csv
import argparse,time

def catalog():
    with open('coverage.csv') as f:
        ids={int(x['id']) for x in csv.DictReader(f) if x['status']=='complete'}
    return [r for r in reports() if r['id'] in ids]

def required(r):
    w=window(r)
    return [w[0]-timedelta(minutes=j) for j in (30,20,10)]+w

def path(t):return Path(f'cache/{t:%Y%m%d%H%M}.npy')

def jobs(rows):
    groups={}
    for r in rows:groups.setdefault(stamp(r).date(),[]).append(r)
    seen=set()
    for day in sorted(groups,key=lambda d:-len(groups[d])):
        for t in sorted({t for r in groups[day] for t in required(r)}):
            if t not in seen:
                seen.add(t)
                yield t

if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('--workers',type=int,default=4)
    p.add_argument('--plan',action='store_true')
    p.add_argument('--limit',type=int)
    args=p.parse_args()
    rows=catalog()
    ordered=list(jobs(rows))
    missing=[t for t in ordered if not path(t).exists()][:args.limit]
    print(len(rows),'reports',len(ordered),'grids',len(missing),'queued',flush=True)
    if not args.plan:
        start=time.time()
        with ThreadPoolExecutor(args.workers) as pool:
            for i,f in enumerate(pool.map(fetch,missing)):
                if i%25==0:print(i,missing[i],round(time.time()-start),flush=True)
        print('Remaining:',sum(not path(t).exists() for t in ordered))
