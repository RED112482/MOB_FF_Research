"""Validate shipped data without fetching NOAA grids or requiring the regional cache."""
import base64
import gzip
import json
import unittest
from datetime import datetime
from pathlib import Path

import numpy as np
from predictors import FIELDS, reports, stamp, valid

def load_history(record):
    prefix=f"registerHistory({record['id']},"
    data=Path(f"playback/{record['id']}.js").read_text().strip()
    assert data.startswith(prefix) and data.endswith(')')
    return json.loads(data[len(prefix):-1])

class Playback(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.cases=[(r,load_history(r)) for r in reports() if r['series']]

    def test_replay_clock(self):
        for report,data in self.cases:
            times=[datetime.strptime(t,'%Y-%m-%dT%H:%MZ') for t in data['times']]
            self.assertEqual(times,sorted(set(times)))
            self.assertEqual(times[data['report']],stamp(report))
            self.assertEqual(set(data['layers']),set(FIELDS)|{'change'})
            for key,layer in data['layers'].items():
                field='usf' if key=='change' else key
                self.assertEqual(layer['unit'],FIELDS[field][2])
                expected=[valid(t,field).strftime('%Y-%m-%dT%H:%MZ') for t in times]
                self.assertEqual(layer['refs'],expected)
                self.assertEqual(set(layer['frames']),set(expected),(report['id'],key))

    def test_agreement_with_original_extractions(self):
        for report,data in self.cases:
            layer=data['layers']['usf']
            for i,k in enumerate(['1','3','5']):
                for j,expected in enumerate(report['series'][k]):
                    t=report['times'][j] if report.get('times') else '20230619'+f'{18+j//6:02}{(j%6)*10:02}'
                    ref=datetime.strptime(t,'%Y%m%d%H%M').strftime('%Y-%m-%dT%H:%MZ')
                    self.assertEqual(layer['frames'][ref][0][i],expected)
                for name,snapshot in report.get('snapshot',{}).items():
                    item=data['layers'][name]
                    ref=item['refs'][data['report']]
                    self.assertEqual(item['frames'][ref][0][i],snapshot['values'][k][:3])

    def test_map_statistics(self):
        y,x=np.ogrid[0:48,0:64]
        for r,data in self.cases:
            d=np.hypot((x-31.5)*1.112*np.cos(np.radians(r['y'])),(23.5-y)*1.112)
            masks=[np.where(d<=k) for k in (1,3,5)]
            self.assertEqual(data['cells'],[len(m[0]) for m in masks])
            for name,layer in data['layers'].items():
                for ref,(stats,encoded) in layer['frames'].items():
                    grid=np.frombuffer(gzip.decompress(base64.b64decode(encoded)),dtype='<i4').reshape(48,64)
                    for mask,(hi,p90,n) in zip(masks,stats):
                        z=grid[mask]
                        z=z[z!=-2147483648]/100
                        self.assertEqual(n,len(z))
                        if n:
                            self.assertAlmostEqual(hi,z.max(),delta=.011)
                            self.assertAlmostEqual(p90,np.percentile(z,90),delta=.011)
                        else:
                            self.assertIsNone(hi)
                            self.assertIsNone(p90)

if __name__=='__main__':unittest.main()
