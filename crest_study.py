"""Retrospective paired fixed-cell CREST study. Run after backfill.py."""
from backfill import catalog,required,path,stamp
from extract import masks,FACTOR
from datetime import timedelta
from functools import lru_cache
from pathlib import Path
from collections import Counter
import numpy as np
import json,csv,sys,argparse

@lru_cache(maxsize=96)
def read(t):
    if path(t).exists():
        return np.load(path(t),mmap_mode='r')

def summarize_series(data):
    answer=[]
    for v in data.T:
        idx=np.flatnonzero(v==v.max())
        answer.append(dict(value=float(v.max()),first=int(idx[0]),last=int(idx[-1]),
                           ties=len(idx),edge=bool(0 in idx or len(v)-1 in idx),
                           flat=bool(np.ptp(v)==0)))
    return answer

def calc_p(raw):
    """Viewer score on same-cell, adjacent native 10-minute fields."""
    c=np.clip(raw.astype(float)*91.8,0,2000)
    d=c[3:]-c[2:-1]
    f=np.minimum(1,c[3:]/200)
    p=(1-f)*1500*np.expm1(.001*d)/np.expm1(.25)+f*5000*np.expm1(.007*d)/np.expm1(1.75)
    return np.clip(p,0,5000)

def compute(a):
    # Same fixed set of pixels throughout the window, including lag frames.
    keep=np.isfinite(a).all(axis=0)
    u=a[:,keep]*FACTOR
    if not u.shape[1]:return None
    fields=[u[3:],u[3:]-u[2:-1],u[3:]-u[:-3],calc_p(a[:,keep])]
    values=np.stack([v.max(axis=1) for v in fields],axis=1).round(2)
    cells=np.stack([np.flatnonzero(keep)[v.argmax(axis=1)] for v in fields],axis=1)
    return values,cells,int(keep.sum())

def analyze(r):
    times=required(r)
    grids=[read(t) for t in times]
    if any(g is None for g in grids):return None
    offset=[int((t-stamp(r)).total_seconds()/60) for t in times[3:]]
    out={'start':times[3].strftime('%Y-%m-%dT%H:%MZ'),'offset':offset,'radii':{}}
    for km,idx in masks(r).items():
        result=compute(np.array([g[idx] for g in grids]))
        if result is None:continue
        values,cells,n=result
        out['radii'][km]=dict(count=n,total=len(idx[0]),values=values.tolist(),peak=summarize_series(values),
              points=(idx[0]*400+idx[1]).tolist(),winner=cells.tolist())
    return out

def group_rows(rows,labels):
    group=0
    last=None
    for r in sorted(rows,key=stamp):
        if last is None or stamp(r)-last>timedelta(hours=24):
            group+=1
        last=stamp(r)
        rec=analyze(r)
        if rec:
            rec.update(block=group,level=int(labels[r['id']]['provisionalLevel']),
                       uncertain='Timing uncertain' in labels[r['id']]['flags'],
                       kind=r['type'],year=last.year,county=r['county'],place=r['place'],utc=r['time'])
            yield r['id'],rec

def paired(data,km,which,strict=False,flash=False):
    rows=[]
    for rid,r in data.items():
        if km not in r['radii'] or (flash and r['kind']!='FLASH FLOOD'):continue
        z=r['radii'][km]
        p,q=z['peak'][0],z['peak'][which]
        if p['flat'] or q['flat'] or q['value']<=0:continue
        if strict and (p['edge'] or q['edge'] or r['uncertain']):continue
        delta=10*(p['first']-q['first'])
        earlier=p['first']>q['last']
        offset=r['offset'][q['first']]
        rows.append([r['block'],delta,int(earlier),int(offset<0),int(r['offset'][p['first']]<0),int(q['edge'] or p['edge']),int(p['ties']>1 or q['ties']>1)])
    return np.array(rows,dtype=float).reshape(-1,7)

def stats(a):
    if not len(a):return {}
    groups=np.unique(a[:,0])
    blocks=[a[a[:,0]==g,1:] for g in groups]
    rng=np.random.default_rng(2157)
    # Preserve reports together when resampling time blocks.
    ix=rng.integers(len(groups),size=(2000,len(groups)))
    def metrics(m):
        return [np.median(m[:,0]),np.mean(m[:,0]>0),np.mean(m[:,2]-m[:,3])]
    sims=np.array([metrics(np.concatenate([blocks[i] for i in sample])) for sample in ix])
    ci=np.quantile(sims,[.025,.975],axis=0).T.round(4).tolist()
    return dict(n=len(a),blocks=len(groups),median=float(np.median(a[:,1])),intervals=ci,
                earlier=int(sum(a[:,1]>0)),same=int(sum(a[:,1]==0)),later=int(sum(a[:,1]<0)),
                separated=int(sum(a[:,2])),changeBefore=int(sum(a[:,3])),levelBefore=int(sum(a[:,4])),
                edge=int(sum(a[:,5])),ties=int(sum(a[:,6])),
                blockMedian=float(np.median([np.median(x[:,0]) for x in blocks])))

def evaluate(data):
    return {str(km):{str(lag):{name:stats(paired(data,km,index,strict,flash))
            for name,strict,flash in [('all',False,False),('interior',True,False),('flash',False,True)]}
            for index,lag in [(1,10),(2,30),(3,"P")]} for km in (1,3,5)}

def publication(data,folder):
    folder.mkdir(exist_ok=True,parents=True)
    with (folder/'paired-peaks.csv').open('w',newline='') as f:
        w=csv.writer(f,lineterminator='\n')
        w.writerow('id reportUTC place county type provisionalImpact timeBlock radiusKm validCells totalCells field unit peak firstOffsetMin lastOffsetMin tiedFrames edge flat earlierThanLevelMin unambiguousEarlier peakLat peakLon'.split())
        for rid,r in data.items():
            for km,z in r['radii'].items():
                for j,p in enumerate(z['peak']):
                    a,b=p['first'],p['last']
                    pos=z['points'][z['winner'][a][j]]
                    level=z['peak'][0]
                    ok=j and not p['flat'] and not level['flat'] and p['value']>0
                    w.writerow([rid,r['utc'],r['place'],r['county'],r['kind'],r['level'],r['block'],km,z['count'],z['total'],['USF','D10','D30','computed'][j],'P' if j==3 else 'cfs/smi',p['value'],r['offset'][a],r['offset'][b],p['ties'],int(p['edge']),int(p['flat']),10*(level['first']-a) if ok else '',int(level['first']>b) if ok else '',round(32.995-pos//400*.01,3),round(-89.995+pos%400*.01,3)])
    report={'timing':evaluate(data),'impact':impact(data)}
    (folder/'results.json').write_text(json.dumps(report,indent=2,allow_nan=False)+'\n')
    (folder/'study.js').write_text('window.crestStudy='+json.dumps([data,report],separators=(',',':'),allow_nan=False)+';\n')
    print('Cases',len(data),'usable radii',Counter(k for r in data.values() for k in r['radii']))
    print(report['timing']['3']['30']['all'])
    print(report['impact'])

def predict(train,y,test):
    mean=train.mean(axis=0)
    sd=train.std(axis=0)
    sd[sd==0]=1
    def design(z):return np.c_[np.ones(len(z)),(z-mean)/sd]
    X=design(train)
    b=np.zeros(X.shape[1])
    penalty=np.diag([0]+[1]*(len(b)-1))
    def sigmoid(x):return 1/(1+np.exp(-np.clip(x,-35,35)))
    for _ in range(40):
        p=sigmoid(X@b)
        step=np.linalg.solve((X.T*(p*(1-p)))@X+penalty,X.T@(p-y)+penalty@b)
        b-=step
        if np.linalg.norm(step)<1e-8:break
    return sigmoid(design(test)@b)

def impact(data):
    # One common landmark. No full-window maxima, later grids or text features.
    entries=[]
    for r in data.values():
        region=r['radii'].get(3,r['radii'].get('3'))
        if not r['level'] or not region:continue
        t=max(i for i,x in enumerate(r['offset']) if x<=-30)
        entries.append([r['year'],r['block'],int(r['level']>=3),*region['values'][t]])
    if not entries:return {}
    a=np.array(entries)
    year,group,y=a[:,:3].T
    if len(set(year))<2 or len(set(y))<2:return {}
    X=np.arcsinh(a[:,3:]/100)
    models=[[0],[0,1],[0,2],[1],[3],[0,3],[0,1,3]]
    scores=np.zeros((len(a),len(models)))
    folds=[]
    for yr in sorted(set(year)):
        test=year==yr
        train=~np.isin(group,group[test])
        if len(set(y[train]))<2:return {}
        for j,cols in enumerate(models):
            scores[test,j]=predict(X[train][:,cols],y[train],X[test][:,cols])
        folds.append([int(yr),int(sum(test)),int(sum(y[test])),*((scores[test]-y[test,None])**2).mean(axis=0).round(5).tolist()])
    loss=(scores-y[:,None])**2
    blocks=np.unique(group)
    sums=np.array([np.r_[sum(group==g),loss[group==g].sum(axis=0)] for g in blocks])
    sampled=sums[np.random.default_rng(780).integers(len(blocks),size=(2000,len(blocks)))].sum(axis=1)
    gain=(sampled[:,1:2]-sampled[:,2:])/sampled[:,:1]
    return dict(n=len(y),positive=int(y.sum()),blocks=len(blocks),brier=loss.mean(axis=0).round(5).tolist(),
                gainCI=np.quantile(gain,[.025,.975],axis=0).T.round(5).tolist(),folds=folds)

if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('--partial',action='store_true')
    parser.add_argument('--out',type=Path,default=Path('crest'))
    args=parser.parse_args()
    with open('impact-labels.csv') as f:labels={int(r['id']):r for r in csv.DictReader(f)}
    rows=catalog()
    data=dict(group_rows(rows,labels))
    if len(data)!=len(rows) and not args.partial:sys.exit('Incomplete cache. Resume backfill.py or use --partial for a pilot.')
    publication(data,args.out)
