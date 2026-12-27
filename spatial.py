"""Embed local 0.01 degree cutouts from the MRMS cache into the offline viewer."""
from predictors import FIELDS,valid,stamp,fetch,reports
from pathlib import Path
from datetime import timedelta
import gzip,base64,json,numpy as np

def tile(r,grid,scale):
    i,j=round((90+r['x'])*100),round((33-r['y'])*100)
    a=grid[j-24:j+24,i-32:i+32]
    assert a.shape==(48,64)
    v=np.where(np.isfinite(a),np.rint(a*scale*100),-2147483648).astype('<i4')
    return base64.b64encode(gzip.compress(v.tobytes(),mtime=0)).decode()

def build():
    data={}
    for r in reports():
        if not r['series'] and not r.get('snapshot'): continue
        layers={}
        for key in dict.fromkeys((['usf'] if r['series'] else [])+list(r.get('snapshot',{}))):
            product,_,unit,scale=FIELDS[key]
            t=valid(stamp(r),key)
            if key in r.get('snapshot',{}):
                assert r['snapshot'][key]['utc']==t.strftime('%Y-%m-%d %H:%M')
            path=fetch(t,product+'_00.00')
            if not path: raise RuntimeError((key,t))
            grid=np.load(path)
            layers[key]=[str(t)[:16],unit,tile(r,grid,scale)]
            if key=='usf':
                prior=t-timedelta(minutes=30)
                prev=Path(f'cache/{prior:%Y%m%d%H%M}.npy')
                if prev.exists():
                    layers['change']=[str(t)[:16],unit,tile(r,grid-np.load(prev),scale)]
        data[r['id']]=layers
    path=Path('index.html')
    before,after=path.read_text().split('const rasterData=',1)
    path.write_text(before+'const rasterData='+json.dumps(data,separators=(',',':'))+'\n'+after.split('\n',1)[1])
    print(len(data),'reports',sum(map(len,data.values())),'layers')
if __name__=='__main__':build()
