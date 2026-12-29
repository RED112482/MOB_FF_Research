"""Generate searchable replay summaries and verify native replay against the study."""
from pack_crest import eligible, cube, required
from crest_study import FACTOR
from pathlib import Path
import csv,json
import numpy as np

def summarize(r):
    a=cube(r).astype(float)
    available=np.isfinite(a).any(axis=(1,2))
    valid=np.isfinite(a[available]).all(axis=0)
    y,x=np.mgrid[:24,:32]
    dist=np.hypot((x-15.5)*1.112*np.cos(np.radians(r['y'])),(y-11.5)*1.112)
    output={}
    for km in (1,3,5):
        u=a[:,valid&(dist<=km)]
        if not u.shape[1]:continue
        fields=[u[3:],u[3:]-u[2:-1],u[3:]-u[:-3]]
        maxima=np.array([f.max(axis=1)*FACTOR for f in fields]).T
        if r['coverage'].startswith('complete'):
            ref=prior[str(r['id'])]['radii'][str(km)]
            assert ref['count']==u.shape[1]
            assert np.allclose(maxima,ref['values'],rtol=0,atol=.00501),r['id']
        output[km]=[[round(float(np.nanmin(v)),2),round(float(np.nanmax(v)),2),int(np.nanargmax(v)),int(np.isfinite(v).sum())] for v in maxima.T]
    return output

if __name__=='__main__':
    prior=json.loads(Path('crest/study.js').read_text().split('=',1)[1].strip().rstrip(';'))[0]
    result={}
    with open('crest/replay-ranges.csv','w',newline='') as fp:
        w=csv.writer(fp,lineterminator='\n')
        w.writerow('id LSR_UTC km field first_target_UTC last_target_UTC min_of_max_cfs_smi max_cfs_smi first_peak_UTC usable expected'.split())
        for r in eligible():
            ts=[t.strftime('%Y-%m-%d %H:%M') for t in required(r)[3:]]
            result[r['id']]=summarize(r)
            for km,fields in result[r['id']].items():
                for name,(lo,hi,index,n) in zip(['USF','delta10','delta30'],fields):
                    w.writerow([r['id'],r['time'],km,name,ts[0],ts[-1],lo,hi,ts[index],n,len(ts)])
    Path('ranges.js').write_text('window.replayRanges='+json.dumps(result,separators=(',',':'))+';\n')
    print('Verified',len(result),'report windows')
