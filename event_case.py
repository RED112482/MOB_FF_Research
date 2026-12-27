"""Create a private case JSON from one UTC timestamp and location for the browser."""
from backfill import required,ThreadPoolExecutor,fetch
from crest_study import analyze
from datetime import datetime
from pathlib import Path
import argparse,json

def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('--utc',type=lambda v:datetime.strptime(v,'%Y-%m-%dT%H:%M'),required=True)
    p.add_argument('--lat',type=float,required=True)
    p.add_argument('--lon',type=float,required=True)
    p.add_argument('--place',default='Local case')
    p.add_argument('--out',type=Path,required=True)
    a=p.parse_args()
    if not (30.06<=a.lat<=32.94 and -89.93<=a.lon<=-86.07):p.error('Choose a point within the regional grid with space for a 5 km circle.')
    if a.out.exists():p.error('Choose a new output name.')
    r=dict(x=a.lon,y=a.lat,time=a.utc.strftime('%Y/%m/%d %H:%M'))
    with ThreadPoolExecutor(4) as pool:
        if not all(pool.map(fetch,required(r))):raise SystemExit('Incomplete archive. Retry later.')
    result=analyze(r)
    if not result or not result['radii']:raise SystemExit('No consistently valid cells.')
    result.update(place=a.place,utc=r['time'],lat=a.lat,lon=a.lon,kind='Local case',county='User reference')
    with a.out.open('x') as f:json.dump(result,f,allow_nan=False)
if __name__=='__main__':main()
