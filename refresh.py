import json, numpy as np
from pathlib import Path
import subprocess, tempfile, gzip, shutil
html=Path('index.html').read_text()
prefix,body=html.split('const [D,G,T]=',1)
data,suffix=body.split('\n',1)
D,g,times=json.loads(data)
z={}
product='FLASH_CREST_MAXUNITSTREAMFLOW_00.00'
with tempfile.TemporaryDirectory() as tmp:
 for t in times:
  url=f'https://noaa-mrms-pds.s3.amazonaws.com/CONUS/{product}/20230619/MRMS_{product}_20230619-{t}00.grib2.gz'
  file=Path(tmp)/t
  subprocess.run(['curl','-fsSL','--retry','3',url,'-o',str(file)+'.gz'],check=True)
  with gzip.open(str(file)+'.gz') as src, file.open('wb') as dst:
   shutil.copyfileobj(src,dst)
  subprocess.run(['gdal_translate','-q','-projwin','-88.5','30.7','-87.5','30.1','-of','XYZ',str(file),str(file)+'.xyz'],check=True)
  z[t]=np.loadtxt(str(file)+'.xyz').T
assert list(z)==[f'{m//60:02d}{m%60:02d}' for m in range(1080,1231,10)]
CFS_PER_SMI = 1.609344**2 / 0.3048**3
for r in D:
 if r['series'] and not r.get('times'):
  a={}
  for rad in [1,3,5]:
   a[rad]=[]
   for t,(x,y,v) in z.items():
    h=np.hypot((x-r['x'])*111.2*np.cos(np.radians(r['y'])),(y-r['y'])*111.2)
    w=v[(h<=rad)&(v>=0)&np.isfinite(v)] * CFS_PER_SMI
    a[rad].append([round(float(w.max()),2),round(float(np.percentile(w,90)),2),len(w)] if len(w) else None)
  assert all(all(seq) for seq in a.values())
  r['series']=a
Path('index.html').write_text(prefix+'const [D,G,T]='+json.dumps([D,g,times]).replace('<',r'\u003c')+'\n'+suffix)
