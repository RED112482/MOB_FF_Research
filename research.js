(()=>{
const [names,labels,raw]=window.impactData
const $=id=>document.getElementById(id),byId=new Map(D.map(r=>[r.id,r]))
let reviews={},current,choice,queue=[],key='usf',exported=[]
const storage='MOB-impacts-v1'
try{reviews=JSON.parse(localStorage.getItem(storage)||'{}')}catch{}
const human=id=>reviews[id]&&!reviews[id].auto
const statusOf=id=>human(id)?'Reviewed':reviews[id]?.auto?'Auto-filled':'Provisional'
const level=id=>reviews[id]?.level??labels[id][0]
const desc=['Insufficient detail or threatened impacts only','Reported inundation without a higher documented impact','Deep road water, closure, stalled vehicle or evacuation','Water entering buildings or physical damage','Rescues or people trapped']
const views=[0,1,5,6,2,3,7]
function view(i){
 pause()
 document.querySelector('main').hidden=i!==0
 $('research').hidden=i===0
 $('review').hidden=i!==1
 $('timing').hidden=i!==2
 $('crestLab').hidden=i!==3
 $('caseLab').hidden=i!==5
 $('impactMapLab').hidden=i!==6
 $('warningLab').hidden=i!==7
 if(i===7)window.renderWarnings()
 if(i===6)window.renderImpactMap()
 if(i===3)window.refreshCohort()
 if(i===5)window.renderCases()
 if(i===0)density.refresh()
 Array.from($('tabs').children).forEach((b,j)=>b.classList.toggle('active',views[j]===i))
 if(i===1)reviewList(current?.id)
 if(i===2)compare()
}
Array.from($('tabs').children).forEach((b,i)=>b.onclick=()=>view(views[i]))
for(const id of ['impactFilter','levelFilter'])names.forEach((n,i)=>$(id).add(new Option(i+' · '+n,i)))
window.switchLab=view
window.impactStatus=statusOf
window.effectiveImpact=level
window.reviewReport=id=>{
 $('advancedTraining').open=true
 requestAnimationFrame(()=>$('advancedTraining').scrollIntoView({block:'start'}))
 $('queue').value='all'
 $('findNote').value=$('reviewYear').value=$('reviewCounty').value=''
 current=byId.get(id)
 view(1)
}
$('reviewCase').onclick=()=>window.inspectCase(current)
window.reportImpact=r=>{
 const el=document.createElement('small')
 el.textContent=statusOf(r.id)+' · '+level(r.id)+' · '+names[level(r.id)]
 $('detail').append(el)
}
// Keep the first assigned suggestion stable when corrections change the next vote.
const original=r=>reviews[r.id]?.initial??(reviews[r.id]?.auto?reviews[r.id].level:human(r.id)?labels[r.id][0]:learner.suggest(r).level)
let category=null,visibleRows=50
function quickReview(reset=false){
 if(reset)visibleRows=50

 const box=$('quickLabels'),top=reset?0:box.scrollTop
 const query=$('quickSearch').value.trim().toLowerCase()
 const counts=names.map(()=>0),assigned=names.map(()=>0),rows=[]
 for(const r of D){
  const initial=original(r)
  counts[initial]++
  if(reviews[r.id])assigned[level(r.id)]++
  if(category!=null&&category!==initial)continue
  if(query&&![r.id,r.note,r.county,r.place,r.time].join(' ').toLowerCase().includes(query))continue
  rows.push(r)
 }
 $('levelBreakdown').replaceChildren()
 names.forEach((name,i)=>{
  const b=document.createElement('button')
  b.setAttribute('aria-pressed',String(category===i))
  b.title=desc[i]
  b.innerHTML='<b>L'+i+' · '+name+'</b><strong>'+counts[i]+' suggested</strong>'+assigned[i]+' assigned'
  b.onclick=()=>{category=category===i?null:i;quickReview(true)}
  $('levelBreakdown').append(b)
 })
 $('quickCount').textContent=(category==null?'All levels':'Suggested L'+category)+' · '+rows.length+' reports'
 box.replaceChildren()
 for(const r of rows.slice(0,visibleRows)){
  const line=document.createElement('article'),text=document.createElement('div'),meta=document.createElement('small')
  const controls=document.createElement('div'),select=document.createElement('select')
  meta.textContent='#'+r.id+' · '+r.time.slice(0,10)+' · '+r.place+' · '+r.county+' · Suggested L'+original(r)+' · '+statusOf(r.id)
  text.append(meta,r.note||'No remark recorded')
  select.setAttribute('aria-label','Impact level for report '+r.id)
  names.forEach((n,i)=>select.add(new Option('L'+i+' · '+n,i)))
  select.value=reviews[r.id]?.level??original(r)
  function commit(){
   const initial=original(r)
   reviews[r.id]={initial,level:+select.value,note:reviews[r.id]?.note||''}
   persist()
   $('quickFeedback').textContent='#'+r.id+' saved as L'+select.value+' · Model updated'
   reviewList(r.id)
   refreshLabels()
  }
  select.onchange=commit
  controls.append(select)
  if(!human(r.id)){
   const confirm=document.createElement('button')
   confirm.textContent='Confirm'
   confirm.onclick=commit
   controls.append(confirm)
  }
  line.append(text,controls);box.append(line)
 }
 if(rows.length>visibleRows){
  const more=document.createElement('button')
  more.textContent='Show more reports'
  more.onclick=()=>{visibleRows+=50;quickReview()}
  box.append(more)
 }
 box.scrollTop=top
}
$('allSuggested').onclick=()=>{category=null;$('quickSearch').value='';quickReview(true)}
$('quickSearch').oninput=()=>quickReview(true)

const training={}
const learner=impactLearner(D,labels,training)
try{$('useSeeds').checked=localStorage.getItem(storage+'-include')!=='false'}catch{}
$('useSeeds').onchange=()=>{persist();reviewList(current?.id)}
function bulk(clear){
 $('quickFeedback').textContent=''
 // Freeze every recommendation before modifying the training set.
 const changes=clear?D.filter(r=>reviews[r.id]?.auto).map(r=>[r.id,null]):
  D.filter(r=>!reviews[r.id]).map(r=>{
   const v=learner.suggest(r)
   return [r.id,{level:v.level,initial:v.level,note:'',auto:v.learned==null?'rule':'model'}]
  })
 for(const [id,v] of changes)if(v)reviews[id]=v;else delete reviews[id]
 if(!clear)$('useSeeds').checked=true
 $('reviewYear').value=$('reviewCounty').value=''
 $('queue').value=clear?'all':'auto'
 $('findNote').value=''
 persist();reviewList();refreshLabels()
}
$('seedAll').onclick=()=>bulk(false)
$('clearSeeds').onclick=()=>bulk(true)
function retrain(){
 for(const id of Object.keys(training))delete training[id]
 let manual=0,auto=0
 for(const r of D){
  const v=reviews[r.id]
  if(!v)continue
  if(v.auto)auto++;else manual++
  if(!v.auto||$('useSeeds').checked)training[r.id]=v
 }
 const left=D.length-auto-manual
 $('seedAll').textContent='Apply suggested values ('+left+')'
 $('seedAll').disabled=!left
 $('clearSeeds').disabled=!auto
 $('useSeeds').disabled=!auto
 $('seedInfo').textContent=manual+' reviewed · '+auto+' auto-filled · '+left+' unassigned. '+(auto&&$('useSeeds').checked?'Training includes unverified suggestions and can repeat their errors. ':'Training uses human reviews only. ')
 const examples=learner.train()
 $('trainStats').textContent=examples.length+' training remarks'+(Object.keys(training).length>examples.length?' ('+(Object.keys(training).length-examples.length)+' without usable text excluded)':'')+' · '+names.map((_,i)=>'L'+i+'  '+examples.filter(r=>reviews[r.id].level===i).length).join('   /   ')
}
retrain()
function assist(r){
 const {rule,learned,level:n,neighbors}=learner.suggest(r)
 $('assistantCard').hidden=$('blind').checked
 $('suggestion').textContent=(learned==null?'Rule fallback':'Learned suggestion')+' · '+n+' · '+names[n]
 $('modelWhy').textContent=learned==null?
  'Insufficient similar examples or agreement. '+$('reason').textContent:
  'Weighted vote from '+neighbors.length+' training remarks. Rule label '+rule+(rule===learned?' agrees.':' differs. Check negation and context.')
 $('useHint').onclick=()=>mark(n)
 $('examples').replaceChildren()
 for(const {example,level,similarity} of neighbors){
  const p=document.createElement('p')
  p.textContent=statusOf(example.id)+' · L'+level+' · #'+example.id+' · '+Math.round(100*similarity)+'% text similarity · '+example.note
  $('examples').append(p)
 }
 $('examples').parentElement.hidden=!neighbors.length
 $('examples').parentElement.open=false
}
$('blind').onchange=()=>{$('simpleTraining').hidden=$('blind').checked;if(current){assist(current);if(reviews[current.id]?.auto)mark($('blind').checked?undefined:level(current.id))};$('evidence').hidden=$('blind').checked}
$('startLearn').onclick=()=>{$('queue').value='learn';$('findNote').value='';reviewList()}
$('backup').onclick=()=> {
 const a=document.createElement('a')
 a.href=URL.createObjectURL(new Blob([JSON.stringify({format:'MOB-impact-1',reviews},null,2)],{type:'application/json'}))
 a.download='MOB-training.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)
}
$('importReviews').onchange=async e=>{
 const file=e.target.files[0]
 if(!file)return
 try{
  const data=JSON.parse(await file.text())
  if(data.format!=='MOB-impact-1'||!data.reviews)throw Error('Unknown format')
  const rows=Object.entries(data.reviews)
  for(const [id,v] of rows)if(!byId.has(+id)||String(+id)!==id||!Number.isInteger(v.level)||v.level<0||v.level>4||typeof v.note!=='string')throw Error('Invalid label')
  let added=0
  for(const [id,v] of rows){
   const auto=['model','rule'].includes(v.auto)?v.auto:null
   if(!reviews[id]||(reviews[id].auto&&!auto)){reviews[id]={level:v.level,note:v.note,auto,initial:names[v.initial]&&Number.isInteger(v.initial)?v.initial:undefined};added++}
  }
  $('localMessage').textContent='Imported '+added+' reviews. Existing human reviews preserved.'
  persist()
  reviewList();refreshLabels()
 }catch(err){$('localMessage').textContent='Unable to import. '+err.message}
 e.target.value=''
}
function refreshLabels(){
 if($('impactFilter').value){focused=false;draw()}
 else if(chosen){
  const prior=$('detail').querySelector('small:last-child')
  if(prior)prior.remove()
  window.reportImpact(chosen)
 }
}
function persist(){
 retrain()
 try{localStorage.setItem(storage,JSON.stringify(reviews));localStorage.setItem(storage+'-include',String($('useSeeds').checked))}catch{$('localMessage').textContent='Browser storage unavailable. Export before closing.'}
}

function reviewList(next){
 quickReview()
 const mode=$('queue').value,q=$('findNote').value.toLowerCase()
 queue=D.filter(r=>r.time.startsWith($('reviewYear').value)&&(!$('reviewCounty').value||r.county===$('reviewCounty').value)&&({all:true,learn:!human(r.id),auto:!!reviews[r.id]?.auto,diff:mode==='diff'&&reviews[r.id]?.auto&&learner.suggest(r).level!==level(r.id),conflict:mode==='conflict'&&!human(r.id)&&learner.suggest(r).level!==labels[r.id][0],pending:!reviews[r.id],flagged:!!labels[r.id][3],done:!!human(r.id)})[mode]&&[r.id,r.place,r.county,r.note].join(' ').toLowerCase().includes(q))
 if(mode==='learn'){
  const rank=r=>{
   const v=learner.suggest(r)
   if(reviews[r.id]?.auto&&v.level!==level(r.id))return -1
   return (v.level!==v.rule?0:v.learned==null?2:4)+(labels[r.id][3]?0:1)
  }
  queue.sort((a,b)=>rank(a)-rank(b))
 }
 $('progress').textContent=Object.values(reviews).filter(v=>!v.auto).length+' / '+D.length+' reviewed · '+queue.length+' matches'
 const list=$('reviewList')
 list.replaceChildren()
 for(const r of queue){
  const b=document.createElement('button')
  b.textContent=(human(r.id)?'✓ ':reviews[r.id]?.auto?'Auto · ':'')+'#'+r.id+' · '+r.time+' · '+r.place+' · '+r.county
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
 if($('advancedTraining').open)$('reviewList').children[idx].scrollIntoView({block:'nearest'})
 $('reviewPlace').textContent='#'+r.id+' · '+r.place+' · '+r.county
 $('reviewMeta').textContent=r.time+' UTC · '+r.source+' · '+r.type
 $('remark').textContent=r.note||'No remark recorded'
 $('labelState').textContent=statusOf(r.id)+(reviews[r.id]?.auto?' from '+(reviews[r.id].auto==='rule'?'rules':'model')+' · Save to confirm':'')
 $('reviewNote').value=reviews[r.id]?.note||''
 $('evidence').open=false
 const [n,signals,match,flags]=labels[r.id]
 $('reason').textContent=[names[n],signals,match?'Matched “'+match+'”':'No specific cue',flags].filter(Boolean).join(' · ')
 assist(r)
 mark($('blind').checked&&reviews[r.id]?.auto?undefined:reviews[r.id]?.level)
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
 else reviews[current.id]={initial:original(current),level:choice,note:$('reviewNote').value}
 persist()
 reviewList($('queue').value==='learn'?undefined:next?.id)
 refreshLabels()
}
$('reviewYear').onchange=$('reviewCounty').onchange=$('queue').onchange=$('findNote').oninput=()=>reviewList()
$('applyReview').onclick=()=>save(false)
$('undoReview').onclick=()=>save(true)
$('skipReview').onclick=()=>select(advance())
$('labelCSV').onclick=()=>downloadRows([['id','UTC','county','place','type','remark','provisional','signals','match','flags','reviewedLevel','reviewNote','effectiveImpact','learnedSuggestion','supportingTrainingIDs','status','autoLevel','autoSource'],...D.map(r=>[r.id,r.time,r.county,r.place,r.type,r.note,...labels[r.id],human(r.id)?level(r.id):'',reviews[r.id]?.note??'',names[level(r.id)],learner.suggest(r).learned??'',learner.suggest(r).neighbors.map(x=>x.example.id).join(' '),statusOf(r.id),reviews[r.id]?.auto?level(r.id):'',reviews[r.id]?.auto||''])],'MOB-impact-review.csv')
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
 exported=[['id','reportUTC','county','impact','status','product','radiusKm','nearMinutes','firstOffset','lastOffset','peakFrames','edge','bin'],...items.map(x=>[x.r.id,x.r.time,x.r.county,names[level(x.r.id)],statusOf(x.r.id).toLowerCase(),x.k,radius,band,x.a??'',x.b??'',x.n,x.edge,categories[x.bin]])]
}
for(const id of ['eventFilter','areaFilter','levelFilter','radiusFilter','timeBand','removeEdge'])$(id).onchange=compare
$('saveTiming').onclick=()=>downloadRows(exported,'MOB-peak-comparison.csv')
})()
