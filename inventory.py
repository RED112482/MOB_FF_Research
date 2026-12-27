from grids import *
import xml.etree.ElementTree as ET
FIRST=datetime(2020,10,14,21,10)
def write_html(rows):
    file=Path('index.html')
    prefix,rest=file.read_text().split('const [D,G,T]=',1)
    data,suffix=rest.split('\n',1)
    _,g,t=json.loads(data)
    tmp=file.with_suffix('.tmp')
    tmp.write_text(prefix+'const [D,G,T]='+json.dumps([rows,g,t]).replace('<',r'\u003c')+'\n'+suffix)
    tmp.replace(file)

def reports():
    return json.loads(Path('index.html').read_text().split('const [D,G,T]=')[1].splitlines()[0])[0]
def stamp(r):
    return datetime.strptime(r['time'],'%Y/%m/%d %H:%M')
def window(r):
    t=stamp(r)
    base=t-timedelta(minutes=t.minute%10)
    return [base+timedelta(minutes=k) for k in range(-360,61,10) if -360<=(base+timedelta(minutes=k)-t).total_seconds()/60<=60]
def listing(day):
    link=ROOT.replace('com/CONUS','com/?list-type=2&prefix=CONUS')+day+'/'
    try:
        root=ET.fromstring(subprocess.check_output(['curl','-fsSL','--max-time','30','--retry','2',link]))
        if root.findtext('{*}IsTruncated')!='false': raise ValueError(link)
        return {datetime.strptime(x.text.split('_')[-1],'%Y%m%d-%H%M%S.grib2.gz') for x in root.findall('.//{*}Key')}
    except Exception as e:
        print(day,e,file=sys.stderr)
        return None
if __name__=='__main__':
    rows=reports()
    days=sorted({t.strftime('%Y%m%d') for r in rows for t in window(r) if t>=FIRST})
    with ThreadPoolExecutor(5) as pool:
        files=dict(zip(days,pool.map(listing,days)))
    with open('coverage.csv','w') as f:
        w=csv.writer(f)
        w.writerow(['id','utc','expected','listed','unknown','status'])
        for r in rows:
            times=window(r)
            n=u=0
            for t in times:
                if t<FIRST: continue
                keys=files[t.strftime('%Y%m%d')]
                if keys is None: u+=1
                elif t in keys: n+=1
            status='unknown' if u else 'complete' if n==len(times) else 'partial' if n else 'before_archive' if times[-1]<FIRST else 'unlisted'
            w.writerow([r['id'],r['time'],len(times),n,u,status])
    with open('coverage.csv') as f:
        for r,c in zip(rows,csv.DictReader(f)):
            r['coverage']=c['status'].replace('_',' ')+' · '+c['listed']+'/'+c['expected']+' grids listed'
    write_html(rows)
