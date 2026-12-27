import csv,unittest
from impacts import classify,category,source,timing

class Research(unittest.TestCase):
    def test_cues(self):
        for remark,level in [('Water approaching homes',0),('Fire Rescue dispatched',0),
                             ('No water rescues. Street flooding.',1),
                             ('Road closed for possible washout',2),
                             ('Water entering house but no people are trapped',3),
                             ('Water rescues with several roads closed',4),
                             ('Vehicles stalled',2),('Water over the road',1)]:
            self.assertEqual(classify(remark)[0],level,remark)

    def test_windows(self):
        self.assertEqual(category(-10,10,10),'Near')
        self.assertEqual(category(-11,-10,10),'Spans bins')
        self.assertEqual(category(-25,-15,10),'Before')
        self.assertEqual(category(11,12,10),'After')

    def test_catalog(self):
        rows=source()
        self.assertEqual(len(rows),675)
        self.assertEqual(len(set(r['id'] for r in rows)),len(rows))
        with open('impact-labels.csv') as f:
            saved=list(csv.DictReader(f))
        self.assertEqual([int(r['provisionalLevel']) for r in saved],[classify(r['note'])[0] for r in rows])
        with open('window-maxima.csv') as f:
            maxima={(int(x['id']),x['product'],int(x['radiusKm'])):x for x in csv.DictReader(f)}
        results=[x for r in rows if r['series'] for x in timing(r)]
        self.assertEqual(len(results),975)
        for r in results:
            original=maxima[tuple(r[:3])]
            if r[-1]!='Flat / missing':
                self.assertEqual(r[3],int(original['offsetMin']))
                self.assertEqual(r[5],int(original['tiedFrames']))
        with open('timing-summary.csv') as f:
            for r in csv.DictReader(f):
                self.assertEqual(sum(int(r[k]) for k in ['before','near','after','spansBins','flatOrMissing']),int(r['reports']))
