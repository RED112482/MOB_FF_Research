"""Summarize every displayed product and radius from the local replay bundles."""
import base64,csv,gzip,json,struct,math
from datetime import datetime
from pathlib import Path

def minutes(a,b):
    return int((datetime.fromisoformat(a.replace('Z','+00:00'))-datetime.fromisoformat(b.replace('Z','+00:00'))).total_seconds()/60)

def summary(r,data):
    event=data['times'][data['report']]
    for field,layer in data['layers'].items():
        times=sorted(set(layer['refs']))
        for i,radius in enumerate([1,3,5]):
            vals={t:layer['frames'][t][0][i][0] for t in times if t in layer['frames'] and layer['frames'][t][0][i][0] is not None}
            prior={t:v for t,v in vals.items() if t<event}
            best=max(vals,key=vals.get) if vals else None
            pre=max(prior,key=prior.get) if prior else None
            lat=lon=None
            if best:
                pixels=struct.unpack('<3072i',gzip.decompress(base64.b64decode(layer['frames'][best][1])))
                xscale=1.112*math.cos(math.radians(r['y']))
                inside=(p for p in range(len(pixels)) if math.hypot((p%64-31.5)*xscale,(23.5-p//64)*1.112)<=radius)
                pos=max(inside,key=pixels.__getitem__)
                assert abs(pixels[pos]/100-vals[best])<.011
                lat=round(r['y']+(23.5-pos//64)*.01,3)
                lon=round(r['x']+(pos%64-31.5)*.01,3)
            yield [r['id'],r['place'],event,data['times'][0],data['times'][-1],field,layer['unit'],radius,
                   vals.get(best),best,minutes(best,event) if best else None,lat,lon,
                   sum(v==vals.get(best) for v in vals.values()),prior.get(pre),pre,minutes(pre,event) if pre else None,len(vals),len(times)]

if __name__=='__main__':
    rows=json.loads(Path('index.html').read_text().split('const [D,G,T]=')[1].splitlines()[0])[0]
    with open('window-maxima.csv','w',newline='') as file:
        writer=csv.writer(file,lineterminator='\n')
        writer.writerow('id place reportUTC startUTC endUTC product unit radiusKm windowMax gridUTC offsetMin cellLat cellLon tiedFrames priorMax priorGridUTC priorOffsetMin validFrames distinctFrames'.split())
        for r in rows:
            if not r['series']:continue
            s=Path(f"playback/{r['id']}.js").read_text().strip()
            writer.writerows(summary(r,json.loads(s.split(',',1)[1][:-1])))
