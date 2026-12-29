"""Build compact 10-minute review cutouts and radius summaries from hour_build.py outputs."""
import base64,gzip,json,argparse
from collections import defaultdict,Counter
from pathlib import Path
from datetime import datetime,timedelta
from functools import lru_cache
from hour_build import records,schedule,FIELDS,stamp,cache,masks,summarize,np

@lru_cache(2)
def crest_pack(key):
    return json.loads(Path(f'crest-frames/{key}.js').read_text().split(',',1)[1].strip()[:-1])

def crest_cube(r):
    item=crest_pack(r['id']//12)[str(r['id'])]
    start=datetime.strptime(item['start'],'%Y-%m-%dT%H:%MZ')-timedelta(minutes=30)
    frames=np.frombuffer(gzip.decompress(base64.b64decode(item['bytes'])),dtype='<f4').reshape(-1,24,32)
    return {start+timedelta(minutes=i*10):v.astype(float) for i,v in enumerate(frames) if item['available'][i]}

def build(r):
    y=round((33-r['y'])*100)-12
    x=round((90+r['x'])*100)-16
    indices=[(i-y,j-x) for i,j in masks(r).values()]
    cube=crest_cube(r)
    summary={}
    images=[]
    for k,(_,_,_,factor) in FIELDS.items():
        rows=summary[k]=[]
        for t in schedule(r,k):
            age=int((stamp(r)-t).total_seconds()/60)
            path=cache(k,t)
            grid=cube.get(t) if k=='usf' else np.load(path,mmap_mode='r')[y:y+24,x:x+32] if path.exists() else None
            if grid is None:
                rows.append([age])
                continue
            assert grid.shape==(24,32)
            row=[age,len(images)]
            for idx in indices:
                row.extend(summarize(grid,idx,factor)[:3])
            rows.append(row)
            tile=np.where(np.isfinite(grid),np.rint(grid*factor*100),-2147483648).astype('<i4')
            images.append(tile)
    return summary,base64.b64encode(gzip.compress(np.stack(images).tobytes(),compresslevel=6,mtime=0)).decode()

def main():
    p=argparse.ArgumentParser()
    p.add_argument('--pilot',action='store_true')
    args=p.parse_args()
    group=defaultdict(dict)
    data={}
    missing=Counter()
    for r in records():
        if args.pilot and r['id'] not in (343,344,345,675,601):continue
        key=r['id']
        data[key],group[key//12][key]=build(r)
        for k,rows in data[key].items():
            missing[k]+=sum(len(v)==1 for v in rows)
    print('Missing grids by report and product',missing)
    if not args.pilot and sum(missing.values())>500:
        raise SystemExit('Incomplete cache. Finish hour_build.py first.')
    target=Path('hour-frames')
    target.mkdir(exist_ok=True)
    for i,items in group.items():
        (target/f'{i}.js').write_text('registerHour('+str(i)+','+json.dumps(items,separators=(',',':'))+')\n')
    Path('hour-data.js').write_text('window.hourData='+json.dumps(data,separators=(',',':'),allow_nan=False)+';\n')
    print(len(data),'cases')
if __name__=='__main__':main()
