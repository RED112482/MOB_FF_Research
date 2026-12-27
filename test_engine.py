import unittest
from extract import *
class Engine(unittest.TestCase):
    def test_midnight(self):
        w=window({'time':'2025/04/07 00:05'})
        self.assertEqual((len(w),w[0],w[-1]),(42,datetime(2025,4,6,18,10),datetime(2025,4,7,1)))
        self.assertEqual(len(window({'time':'2025/04/07 00:00'})),43)
    def test_units(self):
        grid=np.array([1.,np.nan,0.])
        self.assertEqual(sample(grid,[0,1,2]),[91.46,82.32,2])
        self.assertIsNone(sample(grid,[1]))
    def test_points(self):
        idx=masks({'x':-88.17,'y':30.55})
        self.assertEqual(len(idx[3][0]),28)
if __name__=='__main__': unittest.main()
