"""Reproduce pre-LSR persistence and held-out impact analysis from native CREST."""
from crest_study import catalog, read, required, masks, FACTOR, predict
from pathlib import Path
import json, csv, argparse, hashlib
import numpy as np
from osgeo import ogr

def urban_areas(rows):
    # US Census Bureau cartographic boundaries, 2020, 1:500,000.
    archive=Path('urban.zip')
    if hashlib.sha256(archive.read_bytes()).hexdigest()!='3637e86feb2b1b37b7a67eaff16dcc9ef17f779e9be513279831906fc195035d':
        raise ValueError('Check urban.zip against the documented vintage')
    ogr.UseExceptions()
    src=ogr.Open('/vsizip/'+str(archive.resolve()))
    layer=src.GetLayer()
    layer.SetSpatialFilterRect(-90,30,-86,33)
    areas=[(f['NAME20'],f.GetGeometryRef().Clone()) for f in layer]
    assert len(areas)>2
    for r in rows:
        pt=ogr.Geometry(ogr.wkbPoint)
        pt.AddPoint_2D(r['x'],r['y'])
        r['urban']=next((name for name,g in areas if g.Intersects(pt)),'Outside urban areas')

def sustained(diff,k):
    """Minimum of k successive differences in each fixed cell. Indexed by run end."""
    return np.minimum.reduce([diff[i:i+len(diff)-k+1] for i in range(k)])

def describe(u,offset,hours):
    # Require the baseline and every endpoint to be inside [−hours,0).
    subset=(offset>=-60*hours)&(offset<0)
    a=u[subset]
    result=[]
    for k in (1,2,3):
        v=sustained(np.diff(a,axis=0),k)
        i,j=np.unravel_index(v.argmax(),v.shape)
        peak=float(v[i,j])
        coincident=(v>=50)&(a[k:]>=200)
        result.append([round(peak,2),int(offset[subset][i+k]),round(float(a[i+k,j]),2),
                       int(offset[subset][k:][coincident.any(axis=1)][0]) if coincident.any() else None]
                      if peak>0 else [0,None,None,None])
    return result

def landmark(u,offset):
    # Avoid any use of later grid values or later availability for the model.
    t=np.flatnonzero(offset<=-30)[-1]
    a=u[t-3:t+1]
    a=a[:,np.isfinite(a).all(axis=0)]
    if not a.shape[1]:return
    d=np.diff(a,axis=0)
    v=[np.maximum(0,d[-k:].min(axis=0)) for k in (1,2,3)]
    return [a[-1].max(),*(x.max() for x in v),int(((a[-1]>=200)&(v[0]>=50)).any())]

def validate(rows):
    x=np.array(rows)
    year,group,y=x[:,:3].T
    z=np.arcsinh(x[:,3:7]/100)
    features=np.c_[z,x[:,7]]
    models=[[0],[0,1],[0,2],[0,3],[0,1,4]]
    predictions=np.zeros((len(y),len(models)))
    for yr in np.unique(year):
        test=year==yr
        train=~np.isin(group,group[test])
        if len(set(y[train]))<2:return None
        for j,cols in enumerate(models):
            predictions[test,j]=predict(features[train][:,cols],y[train],features[test][:,cols])
    loss=(predictions-y[:,None])**2
    groups=np.unique(group)
    totals=np.array([np.r_[sum(group==g),loss[group==g].sum(axis=0)] for g in groups])
    samples=totals[np.random.default_rng(780).integers(len(groups),size=(5000,len(groups)))].sum(axis=1)
    gain=(samples[:,1:2]-samples[:,2:])/samples[:,:1]
    return dict(n=len(y),positive=int(y.sum()),blocks=len(groups),brier=loss.mean(axis=0).round(6).tolist(),
                ci=np.quantile(gain,[.025,.975],axis=0).T.round(6).tolist())

def build(pilot=False):
    old=json.loads(Path('crest/study.js').read_text().split('=',1)[1].strip().rstrip(';'))[0]
    rows=catalog()
    urban_areas(rows)
    records={}
    features=[]
    export=[]
    for r in rows:
        id=r['id']
        study=old[str(id)]
        grids=[read(t) for t in required(r)]
        if any(g is None for g in grids):
            if pilot:continue
            raise ValueError(f'Missing report {id}')
        offset=np.array(study['offset'])
        tabs={}
        for km,idx in masks(r).items():
            u=np.array([g[idx] for g in grids])*FACTOR
            if km==3 and study['level']:
                f=landmark(u[3:],offset)
                if f is not None:
                    features.append([study['year'],study['block'],int(study['level']>=3),*f])
            valid=np.isfinite(u).all(axis=0)
            if not valid.any():continue
            a=u[3:,valid]
            reference=np.array(study['radii'][str(km)]['values'])[:,0]
            assert np.allclose(reference,a.max(axis=1),atol=.0051,rtol=0),id
            tabs[km]={}
            for hours in (1,2,3,6):
                results=describe(a,offset,hours)
                tabs[km][hours]=results
                for k,row in enumerate(results,1):
                    export.append([id,study['utc'],r['urban'],study['block'],study['level'],km,hours,k,*row])
        records[id]=[r['urban'],tabs]
    model=validate(features) if features else None
    Path('rise-data.js').write_text('window.riseData='+json.dumps([records,model],separators=(',',':'))+';\n')
    with open('crest/rises.csv','w',newline='') as fp:
        writer=csv.writer(fp,lineterminator='\n')
        writer.writerow('id utc area2020 block provisional_level km hours intervals sustained_cfs_smi_per_10min end_offset_min colocated_cfs_smi first_joint_offset_min'.split())
        writer.writerows(export)
    print(len(records),model)

if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('--pilot',action='store_true')
    build(parser.parse_args().pilot)
