(()=>{
const $=id=>document.getElementById(id)
const names=window.impactData[0],colors=['#b0c4d8','#6bdfde','#f8d065','#ff9b6d','#ff839f']
const years=unique(D.map(r=>r.time.slice(0,4))).reverse(),counties=unique(D.map(r=>r.county))
const units={usf:'cfs/smi',soil:'%',rate:'in/h',qpe:'in',ffg:'%',ari:'yr'}
const unit=k=>units[k.replace(/[136]$/,'')]
for(const prefix of ['case','review']){
 for(const y of years)$(prefix+'Year').add(new Option(y,y))
 for(const c of counties)$(prefix+'County').add(new Option(c,c))
}
for(const [k,name] of Object.entries(fields))$('caseField').add(new Option(name,k))
names.forEach((name,i)=>$('caseLevel').add(new Option(i+' · '+name,i)))
const source=id=>window.impactStatus(id)
const label=id=>window.effectiveImpact(id)
const urban=r=>window.riseData?.[0]?.[r.id]?.[0]||'Unclassified'
const radius=()=>+$('caseKm').value
const value=(r,k)=>r.snapshot?.[k]?.values[radius()]
const available=r=>Object.keys(fields).some(k=>value(r,k)?.[0]!=null)
let all=[],current=null
function node(tag,text,css){
 const e=document.createElement(tag)
 if(text!=null)e.textContent=text
 if(css)e.className=css
 return e
}
function button(text,fn){
 const b=node('button',text)
 b.onclick=fn
 return b
}
function badge(n,full=false){
 const span=node('span','L'+n+(full?' · '+names[n]:''),'caseBadge')
 span.style.setProperty('--caseColor',colors[n])
 return span
}
function table(id,headers,rows){
 const t=node('table'),tr=t.createTHead().insertRow(),body=t.createTBody()
 for(const text of headers)tr.append(node('th',text))
 for(const cells of rows){
  const row=body.insertRow()
  for(const item of cells)row.insertCell().append(item??'—')
 }
 $(id).replaceChildren(t)
 return body
}
function pick(r,scroll=true){
 current=r
 studyArea.highlight(r)
 const n=all.indexOf(r)
 $('caseDetail').hidden=!r
 $('casePrev').disabled=n<=0
 $('caseNext').disabled=n<0||n===all.length-1
 $('caseNumber').textContent=r?(n+1)+' / '+all.length:'0 / 0'
 if(!r)return
 $('caseList').querySelector('.active')?.classList.remove('active')
 const b=$('caseList').children[n]
 b.classList.add('active')
 if(scroll)$('caseList').scrollTop=Math.max(0,b.offsetTop-$('caseList').firstChild.offsetTop-60)
 $('caseIdentity').replaceChildren(node('h3',r.place+' · '+r.county),badge(label(r.id),true),
  '  '+source(r.id),node('small','#'+r.id+' · '+r.time+' UTC · '+r.type+' · '+r.source+' · '+r.y.toFixed(2)+'°N '+(-r.x).toFixed(2)+'°W'))
 if(urban(r)!=='Unclassified')$('caseIdentity').append(node('small','2020 Census · '+urban(r)))
 $('caseWords').textContent=r.note||'No remark recorded'
 $('caseClassify').onclick=()=>window.reviewReport(r.id)
 $('caseReplay').hidden=!canReplay(r)
 $('caseReplay').onclick=()=>openRise(r.id,radius(),'usf',0)
 $('caseDownload').onclick=()=>exportRows([r])
 $('caseUnavailable').hidden=!!r.snapshot
 $('caseValues').hidden=!r.snapshot
 if(!r.snapshot)return
 $('caseCaption').textContent='At report time · '+radius()+' km radius'
 const body=table('caseProducts',['Product','Max','P90','Units','Grid UTC','Age','Cells'],Object.entries(fields).map(([key,name])=>{
  const s=r.snapshot[key],v=value(r,key)
  const btn=button(name,()=>openRise(r.id,radius(),key,0))
  return [btn,displayValue(v[0]),displayValue(v[1]),s.unit,v[2]?s.utc.slice(5):'—',v[2]?s.age+'m':'—',v[2]+'/'+v[3]]
 }))
 body.rows[Object.keys(fields).indexOf($('caseField').value)].className='caseChosen'
 const record=window.crestStudy[0][r.id],series=record?.radii[radius()]
 let prior='Prior comparison unavailable for incomplete windows or missing cells.'
 if(series){
  const vals=series.values.map((v,i)=>record.offset[i]<0?v[0]:-Infinity)
  const peak=Math.max(...vals)
  prior='Highest CREST before the report · '+displayValue(peak)+' cfs/smi · '+(-record.offset[vals.indexOf(peak)])+' min before LSR · up to 6 h lookback'
 }
 $('casePrior').textContent=prior
}
function quantile(sorted,p){
 if(!sorted.length)return null
 const x=p*(sorted.length-1),i=Math.floor(x)
 return sorted[i]+(sorted[Math.ceil(x)]-sorted[i])*(x-i)
}
function compareCases(){
 matrix()
 const k=$('caseField').value,j=$('caseStatistic').selectedIndex,mode=$('caseGroup').selectedIndex
 const groups=new Map()
 if(!mode)names.forEach((_,i)=>groups.set(i,[]))
 for(const r of all){
  const group=mode===0?label(r.id):mode===1?r.county:mode===2?r.time.slice(0,4):urban(r)
  if(!groups.has(group))groups.set(group,[])
  groups.get(group).push(r)
 }
 const summary=[...groups].map(([g,rows])=>{
  const usable=rows.filter(r=>value(r,k)?.[j]!=null),a=usable.map(r=>value(r,k)[j]).sort((a,b)=>a-b)
  return {g,rows,usable,a,median:quantile(a,.5)}
 })
 if(mode)summary.sort((a,b)=>mode!==2?a.g.localeCompare(b.g):b.g.localeCompare(a.g))
 const upper=Math.max(.01,...summary.map(s=>s.median||0))
 $('caseBasis').textContent=fields[k]+' ('+unit(k)+') · '+radius()+' km · report time · '+$('caseStatistic').value+' per report · '+all.filter(r=>source(r.id)==='Reviewed').length+' human-reviewed among '+all.length+' selected'
 table('caseComparison',[['Level','County','Year','Urban area'][mode],'Usable / selected','Dates','Median','Relative median','Middle 50%','Highest'],summary.map(({g,rows,usable,a,median})=>{
  const bar=node('span',null,'caseBar'),fill=node('i')
  fill.style.width=100*median/upper+'%'
  fill.style.background=mode?'#73e4da':colors[g]
  bar.append(fill)
  return [mode?g:badge(g,true),a.length+' / '+rows.length,days(usable),displayValue(median),a.length?bar:'—',a.length?displayValue(quantile(a,.25))+' – '+displayValue(quantile(a,.75)):'—',displayValue(a.at(-1))]
 }))
}
function matrix(){
 const stat=$('caseStatistic').selectedIndex
 const groups=names.map((_,level)=>all.filter(r=>label(r.id)===level))
 table('caseMatrix',['Product','Units',...names.map((_,i)=>badge(i))],Object.entries(fields).map(([k,name])=>{
  const btn=button(name,()=>{
   $('caseField').value=k
   $('caseGroup').selectedIndex=0
   compareCases();pick(current,false)
   $('caseStats').scrollIntoView({block:'start'})
  })
  return [btn,unit(k),...groups.map(rows=>{
   const a=rows.map(r=>value(r,k)?.[stat]).filter(v=>v!=null).sort((a,b)=>a-b)
   return a.length?displayValue(quantile(a,.5))+' (n='+a.length+')':'—'
  })]
 }))
}
function exportRows(rows){
 const data=[['id','reportUTC','county','urbanArea2020','place','lat','lon','type','level','impact','labelSource','remark','radiusKm','product','unit','scheduledGridUTC','ageMin','maximum','p90','validCells','totalCells','coverage','studyArea']]
 for(const r of rows)for(const [k,name] of Object.entries(fields)){
  const s=r.snapshot?.[k],v=value(r,k)
  data.push([r.id,r.time,r.county,urban(r),r.place,r.y,r.x,r.type,label(r.id),names[label(r.id)],source(r.id),r.note,radius(),name,unit(k),s?.utc??'',s?.age??'',v?.[0]??'',v?.[1]??'',v?.[2]??'',v?.[3]??'',r.coverage,studyArea.title])
 }
 downloadRows(data,'MOB-impacts-'+radius()+'km-'+(rows.length===1?rows[0].id:'selection')+'.csv')
}
function render(id=current?.id){
 const y=$('caseYear').value,c=$('caseCounty').value,l=$('caseLevel').value,s=$('caseSource').value
 all=D.filter(r=>studyArea.matches(r)&&r.time.startsWith(y)&&(!c||r.county===c)&&(!l||label(r.id)===+l)&&(!s||source(r.id)===s)&&(!$('caseAvailable').checked||available(r))).reverse()
 $('caseCounts').textContent=all.length+' reports · '+all.filter(available).length+' with MRMS · '+all.filter(r=>Object.keys(fields).every(k=>value(r,k)?.[0]!=null)).length+' with all 12 products · '+radius()+' km'
 $('caseExport').disabled=!all.length
 const list=$('caseList')
 list.replaceChildren()
 for(const r of all){
  const b=button('',()=>pick(r,false))
  b.append(badge(label(r.id)),r.time+' · #'+r.id,node('small',r.place+' · '+r.county+' · '+(available(r)?source(r.id):'No MRMS')))
  list.append(b)
 }
 if(!all.length)list.textContent='No matching reports. Reset filters or change the selection.'
 studyArea.draw(all)
 areaSummary()
 pick(all.find(r=>r.id===id)||all[0])
 compareCases()
}
function areaSummary(){
 if(!$('areaPanel').open)return
 const j=$('areaStat').selectedIndex
 const withData=all.filter(available)
 const years=unique(all.map(r=>r.time.slice(0,4)))
 $('areaTitle').textContent=studyArea.title+' · '+radius()+' km per LSR'
 $('areaTotal').textContent=all.length+' reports · '+days(all)+' UTC dates'+(years.length?' · '+years[0]+(years.length>1?'–'+years.at(-1):''):'')+' · '+withData.length+' with MRMS · '+all.filter(r=>source(r.id)==='Reviewed').length+' reviewed'
 $('areaLevels').replaceChildren(...names.map((name,i)=>{
  const item=badge(i)
  item.textContent+=' · '+all.filter(r=>label(r.id)===i).length
  item.title=name
  return item
 }))
 $('areaCSV').disabled=$('areaSummaryCSV').disabled=!all.length
 const csv=[['area','yearFilter','countyFilter','impactFilter','sourceFilter','onlyWithMRMS','km','statistic','reports','UTC_dates','humanReviewed','L0','L1','L2','L3','L4','field','unit','usableReports','usableDates','p25','median','p75','highest']]
 const base=[studyArea.title,...['caseYear','caseCounty','caseLevel','caseSource'].map(id=>$(id).value||'all'),$('caseAvailable').checked,radius(),$('areaStat').value,all.length,days(all),all.filter(r=>source(r.id)==='Reviewed').length,...names.map((_,i)=>all.filter(r=>label(r.id)===i).length)]
 $('areaSummaryCSV').onclick=()=>downloadRows(csv,'MOB-area-summary-'+radius()+'km.csv')
 table('areaTable',['Product','Unit','LSRs','Median','Middle 50%','Highest'],Object.entries(fields).map(([k,name])=>{
  const a=all.map(r=>value(r,k)?.[j]).filter(v=>v!=null).sort((a,b)=>a-b)
  csv.push([...base,name,unit(k),a.length,days(all.filter(r=>value(r,k)?.[j]!=null)),...[.25,.5,.75,1].map(q=>quantile(a,q)??'')])
  return [name,unit(k),a.length,displayValue(quantile(a,.5)),a.length?displayValue(quantile(a,.25))+' – '+displayValue(quantile(a,.75)):'—',displayValue(a.at(-1))]
 }))
}
$('areaStat').onchange=areaSummary
$('areaCSV').onclick=()=>exportRows(all)
studyArea.connect(render,r=>{pick(r);$('caseDetail').scrollIntoView({block:'start'})},()=>reset(true))
function reset(keepRadius=false){
 for(const key of ['caseYear','caseCounty','caseLevel','caseSource'])$(key).value=''
 $('caseAvailable').checked=false
 if(!keepRadius)$('caseKm').value='3'
}
$('casePrev').onclick=()=>pick(all[all.indexOf(current)-1])
$('caseNext').onclick=()=>pick(all[all.indexOf(current)+1])
$('caseFilters').onchange=()=>render()
$('caseReset').onclick=()=>{reset();studyArea.clear()}
$('caseExport').onclick=()=>exportRows(all)
for(const id of ['caseField','caseStatistic','caseGroup'])$(id).onchange=()=>{compareCases();pick(current,false)}
window.renderCases=render
window.inspectCase=r=>{
 if(!all.includes(r))reset()
 if(!studyArea.matches(r))studyArea.clear()
 if(!value(r,'usf')?.[0]&&$('caseAvailable').checked)$('caseAvailable').checked=false
 $('caseKm').value=rad
 current=r
 switchLab(5)
}
})()
