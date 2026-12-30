"""Check clocks, native tiles, circle statistics and overlap with original snapshots."""
import base64,gzip,json
from collections import Counter
from pathlib import Path
from datetime import timedelta
import numpy as np
from hour_build import records, stamp, FIELDS, schedule

def load(path):
    return json.loads(Path(path).read_text().split('=',1)[1].strip().rstrip(';'))

def verify():
    data=load('hour-data.js')
    prior=load('case-data.js')
    counts=Counter()
    tiles={}
    assert set(data)==set(prior)
    for file in Path('hour-frames').glob('*.js'):
        tiles.update(json.loads(file.read_text().split(',',1)[1].strip()[:-1]))
    assert set(data)==set(tiles)
    y,x=np.mgrid[:24,:32]
    for r in records():
        rid=str(r['id'])
        t=stamp(r)
        dist=np.hypot((x-15.5)*1.112*np.cos(np.deg2rad(r['y'])),(y-11.5)*1.112)
        cube=np.frombuffer(gzip.decompress(base64.b64decode(tiles[rid])),dtype='<i4').reshape(-1,24,32)
        assert set(data[rid])==set(FIELDS)
        n=0
        for k,rows in data[rid].items():
            assert [t-timedelta(minutes=a[0]) for a in rows]==schedule(r,k)
            for row in rows:
                assert 0<=row[0]<=180
                if len(row)==1:
                    counts['missing']+=1
                    continue
                assert row[1]==n
                tile=cube[n]
                n+=1
                for j,km in enumerate([1,3,5]):
                    z=tile[(dist<=km)&(tile!=-2147483648)]/100
                    mx,p90,size=row[2+j*3:5+j*3]
                    assert size==len(z)
                    if size:
                        assert abs(mx-z.max())<.011
                        assert abs(p90-np.percentile(z,90))<.011
                    else:assert mx is None and p90 is None
                    counts['radius checks']+=1
            now=prior[rid][k]
            assert rows[-1][0]==now['age']
            for j,km in enumerate([1,3,5]):
                triplet=rows[-1][2+j*3:5+j*3] or [None,None,0]
                assert triplet==now['values'][str(km)][:3],(rid,k,km,triplet,now)
                counts['snapshot checks']+=1
            if any(len(a)>5 and a[5]!=None for a in rows):counts['usable '+k]+=1
            if k=='usf' and rows[-1][5]!=None:
                counts['CREST paired']+=1
                if max(a[5] for a in rows if len(a)>5 and a[5]!=None)>rows[-1][5]:counts['earlier higher CREST']+=1
        assert n==len(cube)
    print(counts)
if __name__=='__main__':verify()
