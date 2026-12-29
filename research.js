(()=>{
const [names,labels,raw]=window.impactData
const $=id=>document.getElementById(id),byId=new Map(D.map(r=>[r.id,r]))
let reviews={},current,choice,queue=[],key='usf',exported=[]
const storage='MOB-impacts-v1'
try{reviews=JSON.parse(localStorage.getItem(storage)||'{}')}catch{}
const level=id=>reviews[id]?.level??labels[id][0]
const desc=['Insufficient detail or threatened impacts only','Reported inundation without a higher documented impact','Deep road water, closure, stalled vehicle or evacuation','Water entering buildings or physical damage','Rescues or people trapped']
function view(i){
 pause()
 document.querySelector('main').hidden=i!==0
 $('research').hidden=i===0
 $('review').hidden=i!==1
 $('timing').hidden=i!==2
 $('crestLab').hidden=i!==3
 $('riseLab').hidden=i!==4
 if(i===0)density.refresh()
 Array.from($('tabs').children).forEach((b,j)=>b.classList.toggle('active',j===i))
 if(i===1)reviewList()
 if(i===2)compare()
}
Array.from($('tabs').children).forEach((b,i)=>b.onclick=()=>view(i))
for(const id of ['impactFilter','levelFilter'])names.forEach((n,i)=>$(id).add(new Option(i+' · '+n,i)))
window.switchLab=view
window.effectiveImpact=level
window.reportImpact=r=>{
 const el=document.createElement('small')
 el.textContent=(reviews[r.id]?'Reviewed':'Provisional')+' · '+level(r.id)+' · '+names[level(r.id)]
 $('detail').append(el)
}
function reviewList(next){
 const mode=$('queue').value,q=$('findNote').value.toLowerCase()
 queue=D.filter(r=>({all:true,pilot:canReplay(r),pending:!reviews[r.id],flagged:!!labels[r.id][3],done:!!reviews[r.id]})[mode]&&[r.id,r.place,r.county,r.note].join(' ').toLowerCase().includes(q))
 $('progress').textContent=Object.keys(reviews).length+' / '+D.length+' reviewed · '+queue.length+' matches'
 const list=$('reviewList')
 list.replaceChildren()
 for(const r of queue){
  const b=document.createElement('button')
  b.textContent=(reviews[r.id]?'✓ ':'')+'#'+r.id+' · '+r.time+' · '+r.place+' · '+r.county
  b.onclick=()=>select(r)
  list.append(b)
 }
 select(queue.find(r=>r.id===next)||queue[0])
}
function select(r){
 current=r
 $('reviewCard').hidden=!r
 if(!r)return
 const idx=queue.indexOf(r)
 Array.from($('reviewList').children).forEach((b,i)=>b.classList.toggle('active',i===idx))
 $('reviewList').children[idx].scrollIntoView({block:'nearest'})
 $('reviewPlace').textContent='#'+r.id+' · '+r.place+' · '+r.county
 $('reviewMeta').textContent=r.time+' UTC · '+r.source+' · '+r.type
 $('remark').textContent=r.note||'No remark recorded'
 $('reviewNote').value=reviews[r.id]?.note||''
 $('evidence').open=false
 const [n,signals,match,flags]=labels[r.id]
 $('reason').textContent=[names[n],signals,match?'Matched “'+match+'”':'No specific cue',flags].filter(Boolean).join(' · ')
 mark(reviews[r.id]?.level)
}
function mark(n){
 choice=n
 $('applyReview').disabled=n==null
 $('levelButtons').replaceChildren()
 names.forEach((name,i)=>{
  const b=document.createElement('button')
  b.textContent=i+' · '+name+' — '+desc[i]
  b.className=i===n?'active':''
  b.onclick=()=>mark(i)
  $('levelButtons').append(b)
 })
}
function advance(){return queue[(queue.indexOf(current)+1)%queue.length]}
function save(revert){
 const next=advance()
 if(revert)delete reviews[current.id]
 else reviews[current.id]={level:choice,note:$('reviewNote').value}
 try{localStorage.setItem(storage,JSON.stringify(reviews))}catch{$('localMessage').textContent='Browser storage unavailable. Export before closing.'}
 reviewList(next?.id)
 draw()
}
$('queue').onchange=$('findNote').oninput=()=>reviewList()
$('applyReview').onclick=()=>save(false)
$('undoReview').onclick=()=>save(true)
$('skipReview').onclick=()=>select(advance())
$('labelCSV').onclick=()=>downloadRows([['id','UTC','county','place','type','remark','provisional','signals','match','flags','reviewedLevel','reviewNote','effectiveImpact'],...D.map(r=>[r.id,r.time,r.county,r.place,r.type,r.note,...labels[r.id],reviews[r.id]?.level??'',reviews[r.id]?.note??'',names[level(r.id)]])],'MOB-impact-review.csv')
const cases=D.filter(r=>r.series[3])
for(const [id,fn] of [['eventFilter',r=>r.time.slice(0,10)],['areaFilter',r=>r.county]])for(const value of unique(cases.map(fn)))$(id).add(new Option(value,value))
const categories=['Before','Near','After','Spans bins','Flat / missing'],colors=['#52d7c8','#f3ca6b','#f48285','#b4a1ff','#72869e']
$('keyTiming').innerHTML=categories.map((s,i)=>'<span><i style="background:'+colors[i]+'"></i>'+s+'</span>').join('')
const summaryHeader=['Group','Distribution','N','Before','Near','After','Spans','Flat / NA','Edge']
function table(holder,head){
 const t=document.createElement('table')
 const tr=t.createTHead().insertRow()
 for(const h of head){const th=document.createElement('th');th.textContent=h;tr.append(th)}
 holder.append(t)
 return t.createTBody()
}
function row(t,vals){
 const tr=t.insertRow()
 vals.forEach(v=>tr.insertCell().textContent=v)
 return tr
}
function group(t,label,items){
 const counts=categories.map((_,i)=>items.filter(x=>x.bin===i).length)
 const tr=row(t,[label,'',items.length,...counts,items.filter(x=>x.edge).length])
 tr.cells[1].innerHTML='<div class="dist">'+counts.map((n,i)=>'<i style="background:'+colors[i]+';width:'+100*n/(items.length||1)+'%"></i>').join('')+'</div>'
 return tr
}
function compare(){
 const band=+$('timeBand').value,radius=+$('radiusFilter').value
 const bin=n=>n< -band?0:n>band?2:1
 const ids=new Set(cases.filter(r=>r.time.startsWith($('eventFilter').value)&&(!$('areaFilter').value||r.county===$('areaFilter').value)&&($('levelFilter').value===''||level(r.id)===+$('levelFilter').value)).map(r=>r.id))
 const items=raw.filter(([id,k,rad,a,b,n,edge])=>ids.has(id)&&rad===radius&&(!edge||!$('removeEdge').checked)).map(([id,k,rad,a,b,n,edge])=>({r:byId.get(id),k,a,b,n,edge,bin:a==null?4:bin(a)===bin(b)?bin(a):3}))
 const chosenItems=items.filter(x=>x.k===key)
 $('caseCount').textContent=ids.size+' matching reports · '+chosenItems.length+' included for '+layerNames[key]+' · '+radius+' km'
 $('comparison').replaceChildren()
 const t=table($('comparison'),['Product',...summaryHeader.slice(1)])
 for(const k of Object.keys(layerNames)){
  const tr=group(t,layerNames[k],items.filter(x=>x.k===k))
  tr.tabIndex=0
  if(k===key)tr.className='picked'
  tr.onclick=()=>{key=k;compare()}
  tr.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();tr.click()}}
 }
 $('splitTitle').textContent=layerNames[key]+' by impact, county and date'
 $('split').replaceChildren()
 for(const [title,fn] of [['Impact',x=>names[level(x.r.id)]],['County',x=>x.r.county],['Date',x=>x.r.time.slice(0,10)]]){
  const body=table($('split'),[title,...summaryHeader.slice(1)])
  for(const name of unique(chosenItems.map(fn)))group(body,name,chosenItems.filter(x=>fn(x)===name))
 }
 $('timingCases').replaceChildren()
 const detail=table($('timingCases'),['Replay','LSR UTC','County','Impact','Timing','First (min)','Last (min)','Tied grids','Boundary'])
 for(const x of chosenItems){
  const r=x.r
  const tr=row(detail,['',r.time,r.county,names[level(r.id)],categories[x.bin],x.a??'—',x.b??'—',x.n||'—',x.edge?'Yes':''])
  const b=document.createElement('button')
  b.textContent='#'+r.id+' '+r.place
  b.onclick=()=>{view(0);seriesKey=key;rad=radius;metric=0;resetAll('all');show(r);$('inspect').scrollIntoView()}
  tr.cells[0].append(b)
 }
 exported=[['id','reportUTC','county','impact','status','product','radiusKm','nearMinutes','firstOffset','lastOffset','peakFrames','edge','bin'],...items.map(x=>[x.r.id,x.r.time,x.r.county,names[level(x.r.id)],reviews[x.r.id]?'reviewed':'provisional',x.k,radius,band,x.a??'',x.b??'',x.n,x.edge,categories[x.bin]])]
}
for(const id of ['eventFilter','areaFilter','levelFilter','radiusFilter','timeBand','removeEdge'])$(id).onchange=compare
$('saveTiming').onclick=()=>downloadRows(exported,'MOB-peak-comparison.csv')
})()
