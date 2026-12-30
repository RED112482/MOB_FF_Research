"""Append older samples without re-downloading or changing first-hour grids."""
from hour_pack import *
from predictors import download,ThreadPoolExecutor

def extend(r,old,encoded):
    rid=str(r['id'])
    source=np.frombuffer(gzip.decompress(base64.b64decode(encoded)),dtype='<i4').reshape(-1,24,32)
    extra,blob=build(r)
    fresh=np.frombuffer(gzip.decompress(base64.b64decode(blob)),dtype='<i4').reshape(-1,24,32)
    out=[]
    for k,rows in extra.items():
        known={a[0]:a for a in old[k]}
        for i,a in enumerate(rows):
            prev=known.get(a[0])
            if prev is not None and (a[0]<=60 or len(prev)>1):
                a=rows[i]=prev.copy()
                stack=source
            else:
                stack=fresh
            if len(a)>1:
                out.append(stack[a[1]])
                a[1]=len(out)-1
    return extra,base64.b64encode(gzip.compress(np.stack(out).tobytes(),compresslevel=6,mtime=0)).decode()

def run(part,parts,workers):
    data=json.loads(Path('hour-data.js').read_text().split('=',1)[1].strip().rstrip(';'))
    groups=defaultdict(list)
    for r in records():
        key=r['id']//12
        if key%parts==part:groups[key].append(r)
    jobs=set()
    for rs in groups.values():
        for r in rs:
            for k in FIELDS:
                if k=='usf':continue
                known={row[0] for row in data[str(r['id'])][k] if len(row)>1}
                for t in schedule(r,k):
                    age=int((stamp(r)-t).total_seconds()/60)
                    if age>60 and age not in known:jobs.add((k,t))
    if workers:
        with ThreadPoolExecutor(workers) as pool:
            for attempt in range(2):
                missing=[j for j in sorted(jobs) if not cache(*j).exists()]
                print(len(missing),'grids requested',flush=True)
                for n,result in enumerate(pool.map(download,missing)):
                    if n%100==0:print(n,flush=True)
    dest=Path('extended')
    dest.mkdir(exist_ok=True)
    for key,rs in groups.items():
        source=Path(f'hour-frames/{key}.js')
        tiles=json.loads(source.read_text().split(',',1)[1].strip()[:-1])
        chunk={}
        for r in rs:
            rid=str(r['id'])
            chunk[rid],tiles[rid]=extend(r,data[rid],tiles[rid])
        (dest/f'{key}.json').write_text(json.dumps(chunk,separators=(',',':'),allow_nan=False))
        (dest/f'{key}.js').write_text('registerHour('+str(key)+','+json.dumps(tiles,separators=(',',':'))+')\n')

def merge():
    data={}
    for path in sorted(Path('extended').glob('*.json')):
        data.update(json.loads(path.read_text()))
    assert set(data)=={str(r['id']) for r in records()}
    for path in Path('extended').glob('*.js'):
        (Path('hour-frames')/path.name).write_bytes(path.read_bytes())
    Path('hour-data.js').write_text('window.hourData='+json.dumps(data,separators=(',',':'),allow_nan=False)+';\n')

if __name__=='__main__':
    p=argparse.ArgumentParser()
    p.add_argument('--part',type=int,default=0)
    p.add_argument('--parts',type=int,default=1)
    p.add_argument('--workers',type=int,default=4)
    p.add_argument('--merge',action='store_true')
    args=p.parse_args()
    if args.merge:merge()
    else:run(args.part,args.parts,args.workers)
