"""Run with python -m unittest test_rises once GDAL and NumPy are installed."""
import unittest
import numpy as np
from rise_study import describe, landmark, sustained

class RiseTests(unittest.TestCase):
    def test_moving_maxima_do_not_make_a_run(self):
        changes=np.array([[100.,0],[0,200.],[150.,0]])
        self.assertEqual(sustained(changes,2).max(),0)
        self.assertEqual(sustained(changes,3).max(),0)

    def test_time_and_pairing(self):
        # Second pixel has a high level and no rise, so cannot create a joint hit.
        x=np.array([[0.,500.],[80.,500.],[140.,500.],[180.,500.],[1200.,500.]])
        self.assertEqual(describe(x,np.arange(-40,1,10),1),
            [[80.,-30,80.,None],[60.,-20,140.,None],[40.,-10,180.,None]])
        x[:,0]+=80
        self.assertEqual(describe(x,np.arange(-40,1,10),1)[1],[60.,-20,220.,-20])

    def test_landmark_excludes_later_availability(self):
        x=np.arange(10,dtype=float).reshape(5,2)
        times=np.arange(-65,-24,10)
        before=landmark(x,times)
        x[-1,:]=np.nan
        self.assertEqual(before,landmark(x,times))
        self.assertEqual(before,[7.,2.,2.,2.,0])

    def test_no_positive_run_and_lookback(self):
        x=np.array([[0.],[400.],[380.],[380.],[400.]])
        self.assertEqual(describe(x,np.arange(-70,-29,10),1),
                         [[20.,-30,400.,None],[0,None,None,None],[0,None,None,None]])

if __name__=='__main__':unittest.main()
