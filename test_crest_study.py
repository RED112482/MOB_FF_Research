import unittest
from crest_study import *
from backfill import jobs

class PairedStudy(unittest.TestCase):
    def test_fixed_pixels(self):
        # Spatial maximum never changes. A second cell has risen by 8 native units.
        a=np.array([[10,1],[10,2],[10,6],[10,9]],float)
        values,winners,n=compute(a)
        self.assertEqual(n,2)
        self.assertEqual(winners.tolist(),[[0,1,1]])
        self.assertEqual(values.tolist(),[np.round(np.array([10,3,8])*FACTOR,2).tolist()])

    def test_mask(self):
        a=np.array([[1,np.nan],[2,20],[3,60],[4,99]],float)
        values,winners,n=compute(a)
        self.assertEqual(n,1)
        self.assertEqual(values[0,2],round(3*FACTOR,2))
        self.assertIsNone(compute(a[:,1:]))

    def test_lags(self):
        r={'time':'2025/04/07 00:05'}
        t=required(r)
        self.assertEqual(t[0].strftime('%Y%m%d%H%M'),'202504061740')
        self.assertEqual(t[-1].strftime('%H%M'),'0100')
        self.assertEqual(list(jobs([r,r])),t)

    def test_tied_peaks(self):
        a=np.array([[1,4,0],[5,4,4],[5,0,2],[3,0,4]])
        p=summarize_series(a)
        self.assertEqual([x['first'] for x in p],[1,0,1])
        self.assertEqual([x['last'] for x in p],[2,1,3])
        self.assertEqual([x['edge'] for x in p],[False,True,True])

    def test_intercept(self):
        self.assertAlmostEqual(predict(np.zeros((4,1)),np.array([0,0,0,1]),np.zeros((1,1)))[0],.25)

    @unittest.skipUnless(Path('crest/study.js').exists(),'No study bundle')
    def test_published(self):
        data,report=json.loads(Path('crest/study.js').read_text().split('=',1)[1].strip()[:-1])
        self.assertEqual(set(data),{str(r['id']) for r in catalog()})
        for r in data.values():
            for km,z in r['radii'].items():
                self.assertEqual(len(z['values']),len(r['offset']))
                self.assertEqual(z['peak'],summarize_series(np.array(z['values'])))
                self.assertTrue(0<z['count']<=z['total'])
        self.assertEqual(impact(data),report['impact'])
        for km in ['1','3','5']:
            for j,lag in [(1,'10'),(2,'30')]:
                s=report['timing'][km][lag]['all']
                self.assertEqual(s['n'],s['earlier']+s['later']+s['same'])
                self.assertLessEqual(s['separated'],s['earlier'])
                self.assertEqual(len(paired(data,km,j)),s['n'])

    def test_replay_agreement(self):
        # Independently decompressed maps, only where all neighborhood cells were valid.
        from test_playback import load_history
        count=0
        for r in catalog():
            if not r['series']:continue
            d=load_history(r)
            observed=analyze(r)
            if not observed:continue
            for km,z in observed['radii'].items():
                if z['total']!=z['count']:continue
                for j,off in enumerate(observed['offset']):
                    ref=(stamp(r)+timedelta(minutes=off)).strftime('%Y-%m-%dT%H:%MZ')
                    if ref not in d['layers']['change']['frames']:continue
                    for field,col in [('change',2),('usf',0)]:
                        source=d['layers'][field]['frames'][ref][0][[1,3,5].index(km)][0]
                        self.assertAlmostEqual(source,z['values'][j][col],delta=.011)
                        count+=1
        if not count:self.skipTest('Requires cached playback grids')
        print('Cross-checked map statistics:',count)
