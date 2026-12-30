"""Sample archived product grids on the replay clock within the inclusive prior three hours."""
from case_metrics import FIELDS,stamp,reports,valid,cache,download,ThreadPoolExecutor,masks,summarize,Path,np,json,argparse
from inventory import window
from collections import defaultdict
import time

def schedule(r,k):
    dt=stamp(r)
    return sorted({valid(t,k) for t in window(r)+[dt] if 0<=(dt-valid(t,k)).total_seconds()<=10800})

def records():
    return [r for r in reports() if not r['coverage'].startswith('before archive')]

def retrieve(workers):
    jobs=dict.fromkeys((k,t) for r in records() for k in FIELDS if k!='usf' for t in schedule(r,k))
    missing=[j for j in jobs if not cache(*j).exists()]
    print(len(missing),'grids to fetch',flush=True)
    start=time.time()
    failed=[]
    with ThreadPoolExecutor(workers) as pool:
        for i,result in enumerate(pool.map(download,missing)):
            if not result:failed.append(missing[i])
            if i%100==0:print(i,round(time.time()-start),len(failed),flush=True)
    print('Unavailable',len(failed))

if __name__=='__main__':
    p=argparse.ArgumentParser()
    p.add_argument('--workers',type=int,default=4)
    p.add_argument('--download',action='store_true')
    args=p.parse_args()
    if args.download:retrieve(args.workers)
