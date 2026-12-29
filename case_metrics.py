"""Build report-time metrics across available MRMS dates. Run from repository root."""
from predictors import FIELDS, masks, stamp, reports, plan, download, summarize, np, ThreadPoolExecutor, valid
from pathlib import Path
import json, argparse, csv
from collections import Counter

def cache(key,t):
    base=Path('cache')
    if key!='usf':base=base/(FIELDS[key][0]+'_00.00')
    return base/f'{t:%Y%m%d%H%M}.npy'

def main():
    parser=argparse.ArgumentParser()
    parser.add_argument('--download',action='store_true')
    parser.add_argument('--workers',type=int,default=4)
    args=parser.parse_args()
    rows=[r for r in reports() if not r['coverage'].startswith('before archive')]
    jobs=plan(rows,FIELDS,False)
    missing=[job for job in jobs if not cache(*job).exists()]
    print(len(rows),len(jobs),len(missing),'missing',flush=True)
    if args.download:
        with ThreadPoolExecutor(args.workers) as pool:
            for i,p in enumerate(pool.map(download,missing)):
                if i%50==0:print(i,flush=True)
    output={}
    gaps=Counter()
    for r in rows:
        record=output[r['id']]={}
        indices=masks(r)
        for k,(_,_,unit,scale) in FIELDS.items():
            t=valid(stamp(r),k)
            path=cache(k,t)
            grid=np.load(path,mmap_mode='r') if path.exists() else None
            if grid is None:gaps[k]+=1
            values={km:[*summarize(grid,idx,scale)[:3],len(idx[0])] for km,idx in indices.items()}
            record[k]=dict(unit=unit,utc=t.strftime('%Y-%m-%d %H:%M'),age=int((stamp(r)-t).total_seconds()/60),values=values)
    print('missing report fields',gaps)
    Path('case-data.js').write_text('window.caseMetrics='+json.dumps(output,separators=(',',':'),allow_nan=False)+';\n')
if __name__=='__main__':main()
