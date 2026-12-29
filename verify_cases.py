"""Check all snapshot fields, clocks, valid counts and overlap with prior studies."""
from pathlib import Path
from datetime import datetime
from inventory import reports, stamp
from predictors import valid, FIELDS
from collections import Counter
import json

def load(file):
    return json.loads(Path(file).read_text().split('=',1)[1].strip().rstrip(';'))

def verify():
    cases=load('case-data.js')
    study=load('crest/study.js')[0]
    matched=counts=0
    gaps=Counter()
    expected=[r for r in reports() if not r['coverage'].startswith('before archive')]
    assert set(cases)=={str(r['id']) for r in expected}
    for r in expected:
        rid=str(r['id'])
        row=cases[rid]
        assert set(row)==set(FIELDS)
        for k,s in row.items():
            grid=datetime.strptime(s['utc'],'%Y-%m-%d %H:%M')
            assert grid==valid(stamp(r),k) and 0<=s['age']<FIELDS[k][1]
            assert FIELDS[k][2]==s['unit']
            assert set(s['values'])=={'1','3','5'}
            for km,(mx,p90,n,total) in s['values'].items():
                assert 0<=n<=total
                if not n:
                    assert mx is None and p90 is None
                    gaps[(k,km)]+=1
                else:assert mx>=p90>=0
                if k=='usf' and rid in study and km in study[rid]['radii']:
                    prior=study[rid]['radii'][km]
                    if prior['count']==n:
                        j=max(i for i,x in enumerate(study[rid]['offset']) if x<=0)
                        assert abs(prior['values'][j][0]-mx)<.011
                        counts+=1
            if k in r.get('snapshot',{}):
                assert s==r['snapshot'][k],(rid,k)
                matched+=1
    print('Cases',len(cases),'prior field matches',matched,'CREST radius checks',counts,'empty',gaps)
if __name__=='__main__':verify()
