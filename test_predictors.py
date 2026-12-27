import unittest
from datetime import datetime
import numpy as np
from predictors import FIELDS, valid, plan, summarize
from grids import PRODUCT, url

class TestPredictors(unittest.TestCase):
    def test_native_schedule(self):
        t=datetime(2025,4,7,0,45)
        for field,minute in [('rate',44),('qpe1',44),('usf',40),('soil',40),('qpe3',0),('qpe6',0)]:
            self.assertEqual(valid(t,field),t.replace(minute=minute))
        self.assertEqual(FIELDS['usf'][0]+'_00.00',PRODUCT)
        self.assertIn('MRMS_PrecipRate_00.00_20250407-004400',url(valid(t,'rate'),'PrecipRate_00.00'))

    def test_aggregation(self):
        idx=(np.array([0,1,2]),)
        for key,native,expected in [('rate',25.4,1),('qpe1',50.8,2),('soil',72,72),
                                    ('usf',1,91.46),('ari6',10,10),('ffg1',125,125)]:
            hi,_,n,status=summarize(np.array([native,0,np.nan]),idx,FIELDS[key][3])
            self.assertEqual((hi,n,status),(expected,2,'partial_cells'))
        self.assertEqual(summarize(None,idx,1)[0],None)
        self.assertEqual(summarize(np.full(3,np.nan),idx,1)[3],'no_data')

    def test_history(self):
        rows=[{'time':'2025/04/07 00:05'}]
        jobs=plan(rows,['rate','qpe3'],True)
        self.assertEqual(sum(map(len,jobs.values())),84)
        self.assertLess(len(jobs),84)
        for (k,t),items in jobs.items():
            for _,target in items:
                self.assertTrue(0<=(target-t).total_seconds()<FIELDS[k][1]*60)
        self.assertEqual(len(plan(rows*2,FIELDS,False)),12)

if __name__=='__main__': unittest.main()
