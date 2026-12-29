"""Pack native cropped CREST cubes. Rebuild after backfill.py and partial.py."""
import base64, gzip, json, argparse
from collections import defaultdict
from backfill import required, path, reports, stamp
from crest_study import read
from pathlib import Path
import numpy as np

def cube(r):
    t=required(r)
    i,j=round((90+r['x'])*100),round((33-r['y'])*100)
    # 32 longitude columns x 24 latitude rows. Retain native binary precision.
    a=np.full((len(t),24,32),np.nan,dtype='<f4')
    for n,when in enumerate(t):
        src=read(when)
        if src is not None:
            sub=src[j-12:j+12,i-16:i+16]
            a[n]=sub
            assert np.array_equal(a[n],sub,equal_nan=True)
    return a

def pack(r,strict=True):
    times=required(r)
    a=cube(r)
    available=[path(t).exists() for t in times]
    if strict and r['coverage'].startswith('complete') and not all(available):
        raise ValueError(f"Missing grids for {r['id']}")
    enc=base64.b64encode(gzip.compress(a.tobytes(),compresslevel=6,mtime=0)).decode()
    return dict(start=times[3].isoformat(timespec='minutes')+'Z',available=available,bytes=enc)

def eligible():
    return [r for r in reports() if not r['coverage'].startswith('before archive')]

if __name__=='__main__':
    p=argparse.ArgumentParser()
    p.add_argument('--pilot',action='store_true')
    args=p.parse_args()
    target=Path('crest-frames')
    target.mkdir(exist_ok=True)
    batches=defaultdict(dict)
    for r in eligible():
        if args.pilot and not all(path(t).exists() for t in required(r)):continue
        batches[r['id']//12][r['id']]=pack(r)
    for key,value in batches.items():
        dest=target/f'{key}.js'
        dest.write_text('registerCrest('+str(key)+','+json.dumps(value,separators=(',',':'))+')\n')
    print(sum(map(len,batches.values())),'cases in',len(batches),'packs')
