"""Rebuild provisional impact labels and descriptive timing from the LSR catalog."""
import csv,json,re
from pathlib import Path
from datetime import datetime
from collections import Counter,defaultdict

LABELS=['Unclear','Inundation','Road hazard / access loss','Damage / water inside','Life safety']
RULES=[
(4,'Rescue or trapped people',r'\b(?:highwater|water|vehicle) rescues?\b|\brescued\b|rescue had to be performed|(?:people|families|persons?) (?:were )?(?:en)?trapped|(?:en)?trapped (?:occupants?|motorists?|people)|\b(?:drowned|fatalit(?:y|ies))\b'),
(3,'Infrastructure damage',r'\b(?:dam breached|houses damaged|wash(?:ed|ing)?[ -]?out|washed away|collaps\w*|road damage|destroyed|caved in|buckled|undermined)\b'),
(3,'Building inundation',r'(?:enter(?:ing|ed)?|into|inside|water in|flooding in|feet in)\b[^.;]{0,34}\b(?:homes?|houses?|structures?|buildings?|residences?|business(?:es)?|apartments?|store|school|church|hospital|restaurant|garage)\b|(?:homes?|houses?|buildings?|structures?|residences?|business(?:es)?|apartments?) (?:that |were |also |are |being |have been |had |with |reportedly |partially |is )*(?:flooded|inundated|taking on water|water inside|flooding)|homes [^.;]{1,60} are flooded|flooded roads and businesses|flooded (?:homes?|houses?|buildings?|businesses|structures)'),
(2,'Access loss',r'impass(?:a|i)ble|not passable|clos(?:ed|ing|ures?)\b|barricad\w*|evacuat(?:ed|ing)|blocked|unable to (?:pass|travel)|inaccessible|cut off|shut down|unpassable|unpassible'),
(2,'Vehicle impact',r'\b(?:stall(?:ed|ing)|strand(?:ed|ing)|stuck|marooned|disabled)\b|(?:cars?|vehicles?|trucks?) (?:are |were |was |partilly |partially |completely |being )*(?:submerged|trapped|flooded|swept)|(?:submerged|flooded) (?:cars?|vehicles?)|washing cars off'),
(2,'Deep water on road',r'(?:[2-9](?: to [0-9]|-[0-9])? (?:feet|ft) of water over|deep water .{0,14}feet covering) (?:us|al|fl|ms|hwy|highway|the road|road)\b'),
(1,'Reported inundation',r'\b(?:causeway|crossing flooded|boulevard|parkway|avenue|pkwy|streeting|rd under|minor flooding|underwater|water over mailboxes|roads?|roadways?|streets?|highways?|intersections?|yards?|parking lots?|lanes?|driveways?|bridges?|fields?|cropland|covered by flood waters|ponding|sidewalks?|underpass(?:es)?|lots?)\b|(?:water|flood(?:ed|ing|waters?)?)\b.{0,50}\b(?:st|ave|hwy|rd|dr|blvd|us [0-9]+|i-\d+|al [0-9]+)\b|(?:st|ave|hwy|rd|dr|blvd)\b.{0,30}\b(?:under water|flooded|submerged)|overflowing|out of (?:its |their )?banks|ankle|knee|waist deep')]
def classify(text):
    s=text.lower().replace('_',' ')
    flags=[]
    for tag,rx in [('Timing uncertain','radar|estimat|delayed|earlier|overnight'),('Correction','corrects|incorrect|edit'),('Threat or uncertainty','approach|potential|possibly|possible |threaten'),('Grouped mPING options','mping'),('Depth mentioned',r'\b(?:feet|ft|inches|knee|waist)\b')]:
        if re.search(rx,s):flags.append(tag)
    s=re.sub(r'\b(?:no |without )(?:reports? of )?(?:high )?(?:water rescues?|rescues?|trapped occupants?|road closures?)\b|\bwater rescues? (?:were |was )?not (?:needed|required)\b','',s)
    s=re.sub(r'no people are trapped|into the foundation of at least one home|approaching homes|possible washout|potentially going inside','',s)
    hits=[(n,name,m.group()) for n,name,rx in RULES if (m:=re.search(rx,s))]
    n=hits[0][0] if hits else 0
    if n==1 and re.search('(?:[2-9] (?:to [0-9] )?|[2-9]-[0-9] )(?:feet|ft) of water over|deep water .{0,14}feet covering',s):
        flags.append('Deep water reported')
    return [n,' | '.join(name for _,name,_ in hits),hits[0][2] if hits else '',', '.join(flags)]

def source():
    return json.loads(Path('index.html').read_text().split('const [D,G,T]=')[1].splitlines()[0])[0]

def timing(r,band=10):
    raw=Path(f"playback/{r['id']}.js").read_text().strip()
    d=json.loads(raw.split(',',1)[1][:-1])
    event=d['times'][d['report']]
    for key,layer in d['layers'].items():
        refs=sorted(set(layer['refs']))
        for i,radius in enumerate((1,3,5)):
            values={t:layer['frames'][t][0][i][0] for t in refs if t in layer['frames'] and layer['frames'][t][0][i][0]!=None}
            if len(set(values.values()))<2:
                yield [r['id'],key,radius,None,None,0,0,'Flat / missing']
                continue
            peak=max(values.values())
            peaks=[t for t,v in values.items() if v==peak]
            offsets=[int((datetime.strptime(t,'%Y-%m-%dT%H:%MZ')-datetime.strptime(event,'%Y-%m-%dT%H:%MZ')).total_seconds()/60) for t in peaks]
            edge=int(refs[0] in peaks or refs[-1] in peaks)
            yield [r['id'],key,radius,offsets[0],offsets[-1],len(peaks),edge,category(offsets[0],offsets[-1],band)]

def category(a,b,band):
    def side(x):return 'Before' if x < -band else 'After' if x>band else 'Near'
    return side(a) if side(a)==side(b) else 'Spans bins'

def write(name,header,rows):
    with open(name,'w',newline='') as f:
        w=csv.writer(f,lineterminator='\n')
        w.writerow(header.split())
        w.writerows(rows)

def build():
    rows=source()
    labels={r['id']:classify(r['note']) for r in rows}
    print(Counter(x[0] for x in labels.values()))
    write('impact-labels.csv','id timeUTC type county place source provisionalLevel provisionalImpact indicators matchedText flags remarks',
          ([r['id'],r['time'],r['type'],r['county'],r['place'],r['source'],labels[r['id']][0],LABELS[labels[r['id']][0]],*labels[r['id']][1:],r['note']] for r in rows))
    timed=[entry for r in rows if r['series'] for entry in timing(r)]
    meta={r['id']:[r['time'],r['county'],labels[r['id']][0]] for r in rows}
    write('peak-timing.csv','id product radiusKm firstPeakOffsetMin lastPeakOffsetMin peakFrames boundaryPeak timing10min reportUTC county provisionalLevel',
          ([*x,*meta[x[0]]] for x in timed))
    groups=defaultdict(list)
    for rec in timed:
        rid,key,radius=rec[:3]
        date,county,n=meta[rid]
        for group,value in [('All','All'),('Date',date[:10]),('Impact',LABELS[n]),('County',county)]:
            groups[(key,radius,group,value)].append(rec)
    def summary():
        for group,items in sorted(groups.items()):
            counts=Counter(x[-1] for x in items)
            yield [*group,len(items),*(counts[k] for k in ['Before','Near','After','Spans bins','Flat / missing']),sum(i[6] for i in items)]
    write('timing-summary.csv','product radiusKm group stratum reports before near after spansBins flatOrMissing boundaryPeak',summary())
    compact=[LABELS,labels,[x[:-1] for x in timed]]
    Path('impact-data.js').write_text('window.impactData='+json.dumps(compact,separators=(',',':')).replace('<',r'\u003c')+';\n')
if __name__=='__main__':build()
