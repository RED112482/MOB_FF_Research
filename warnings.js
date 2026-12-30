// Signed minutes relative to LSR valid time. Start inclusive, end exclusive.
function coverageAtReport(rows,products){
 const history=rows.map(([ref,a,b])=>({...products[ref],a,b}))
 const active=history.filter(x=>x.a<=0&&x.b>0)
 const highest=Math.max(0,...active.map(x=>x.tier))
 const start=(last,exact)=>{
  let first=last
  for(;;){
   const prev=history.find(x=>x.key===last.key&&x.b===first.a&&(!exact||x.tier===last.tier))
   if(!prev)return first
   first=prev
  }
 }
 const first=list=>list.sort((a,b)=>a.a-b.a)[0]
 const ff=active.filter(x=>x.tier>=2)
 const starts=[first(active.map(x=>start(x,false))),...[1,2,3,4].map(i=>first(active.filter(x=>x.tier===i).map(x=>start(x,true)))),first(ff.map(x=>start(x,false)))]
 const upgraded=ff.some(x=>history.some(y=>y.key===x.key&&y.a>=start(x,false).a&&y.a<x.a&&y.tier<x.tier))
 const later=first(history.filter(x=>x.a>0&&x.a<=180))
 const expired=history.some(x=>x.b<=0&&x.b>-180)
 return {history,active,highest,starts,upgraded,later,expired}
}

;(()=>{
 const $=id=>document.getElementById(id)
 const [links,products]=window.warningData
 const names=['No active match','Flood Advisory','FFW · Base / untagged','FFW · Considerable','FFW · Emergency','Any FFW','All reports']
 const colors=['#8193aa','#64d2b4','#f3cf6c','#ff906a','#e581dd']
 const records=D.map(r=>({r,...coverageAtReport(links[r.id],products)}))
 const option=(id,values)=>values.forEach(v=>$(id).add(new Option(v,v)))
 option('wYear',[...new Set(D.map(r=>r.time.slice(0,4)))].sort().reverse())
 option('wCounty',[...new Set(D.map(r=>r.county))].sort())
 impactData[0].forEach((v,i)=>$('wImpact').add(new Option('L'+i+' · '+v,i)))
 const title=i=>i===0?'Any listed product':i===-1?names[0]:names[i]
 const fmt=v=>v==null?'—':v+' min'
 const pct=(a,n)=>n?Math.round(100*a/n)+'%':'—'
 const median=a=>{
  const b=a.slice().sort((x,y)=>x-y)
  return b.length?(b[b.length>>1]+b[(b.length-1)>>1])/2:null
 }
 const utc=(r,m)=>reviewHour.iso(r,-m)
 const relative=m=>m===0?'At LSR':Math.abs(m)+' min '+(m<0?'before':'after')
 const node=(tag,t)=>{const a=document.createElement(tag);a.textContent=t;return a}
 function table(id,labels){
  const t=document.createElement('table'),h=t.createTHead().insertRow(),b=t.createTBody()
  for(const label of labels)h.append(node('th',label))
  $(id).replaceChildren(t)
  return cells=>{
   const tr=b.insertRow()
   for(const v of cells)tr.insertCell().append(v)
   return tr
  }
 }
 const button=(text,fn)=>{const b=node('button',text);b.onclick=fn;return b}
 function bar(counts,palette,labels){
  const total=counts.reduce((a,b)=>a+b,0)
  return counts.map((n,i)=>'<span title="'+labels[i]+' · '+n+'" style="width:'+(total?100*n/total:0)+'%;background:'+palette[i]+'"></span>').join('')
 }
 let mode=5,selected,visible=[],map,overlays
 const eligible=(x,i)=>i===6|| (i===-1?!x.highest:!!x.starts[i])
 const reference=x=>x.starts[mode===6?0:mode]
 const km=()=>+$('wRadius').value,minutes=()=>60*+$('wHours').value
 function signal(x,k,cut){
  const s=reviewHour.summary(x.r,k,km(),minutes())
  const row=s.rows.find(a=>a[s.c]!=null&&a[s.c]>=cut)
  const status=!s.rows.length?'No archive':s.n!==s.rows.length?'Incomplete':!row?'No hit':row===s.rows[0]?'At start':'Timed'
  const ref=reference(x)
  const age=row?.[0]
  return {age,status,diff:ref&&status==='Timed'?age+ref.a:null}
 }
 function render(){
  const base=records.filter(({r})=>r.time.startsWith($('wYear').value)&&(!$('wCounty').value||r.county===$('wCounty').value)&&(!$('wType').value||r.type===$('wType').value)&&(!$('wImpact').value||effectiveImpact(r.id)===+$('wImpact').value))
  const counts=colors.map((_,i)=>base.filter(x=>x.highest===i).length)
  $('wTotals').textContent=base.length+' LSRs · '+(base.length-counts[0])+' with an active product · '+counts[0]+' without'
  $('wStack').innerHTML=bar(counts,colors,names)
  $('wLegend').innerHTML=counts.map((n,i)=>'<span style="color:'+colors[i]+'">● '+names[i]+' '+n+'</span>').join('　')
  const add=table('wCoverage',['Active at LSR','Reports','Share','Median lead','≥ 15 min','≥ 30 min','≥ 60 min'])
  for(const i of [6,0,1,5,2,3,4,-1]){
   const rows=base.filter(x=>eligible(x,i))
   const leads=rows.map(x=>x.starts[i]).filter(Boolean).map(a=>-a.a)
   const b=button(title(i),()=>{mode=i;$('wShow').value=$('wFind').value='';render()})
   b.setAttribute('aria-pressed',String(i===mode))
   add([b,rows.length,pct(rows.length,base.length),fmt(median(leads)),...[15,30,60].map(t=>leads.length?leads.filter(v=>v>=t).length:'—')])
  }
  const ff=base.filter(x=>x.starts[5])
  const prior=ff.filter(x=>x.history.some(v=>v.tier===1&&v.a<x.starts[5].a&&v.b>x.starts[5].a-180))
  const late=base.filter(x=>!x.highest&&x.later)
  $('wPath').textContent=prior.length+' of '+ff.length+' FFW reports had advisory coverage in the 3 h before the warning. '+ff.filter(x=>x.upgraded).length+' had an FFW tier upgrade. '+late.length+' uncovered reports gained coverage within 3 h after the LSR'+(late.length?' (median '+median(late.map(x=>x.later.a))+' min later)':'')+'.'
  const rows=base.filter(x=>eligible(x,mode))
  for(const x of rows){
   x.rise=signal(x,'rise10',+$('wRise').value)
   x.p=signal(x,'computed',+$('wP').value)
  }
  $('wQuestion').textContent=title(mode)+' · '+(mode===-1?'Were signals present before the LSR?':'Did MRMS signal before coverage began?')
  $('wSignals').replaceChildren()
  for(const [key,label] of [['rise','CREST Δ10'],['p','Computed P']]){
   const vals=rows.map(x=>x[key])
   const d=vals.map(v=>v.diff).filter(Number.isFinite)
   const count=s=>vals.filter(v=>v.status===s).length
   const split=[d.filter(v=>v>0).length,d.filter(v=>v===0).length,d.filter(v=>v<0).length]
   const captions=['Earlier','Same minute','Later']
   const div=node('article','')
   const mid=median(d)
   const text=mid==null?'No timed pairs':mid===0?'Same minute at median':Math.abs(mid)+' min '+(mid>0?'earlier':'later')+' at median'
   div.innerHTML='<h3>'+label+'</h3>'+(mode===-1?'<strong>'+count('Timed')+' timed hits · '+fmt(median(vals.filter(v=>v.status==='Timed').map(v=>v.age)))+' median before LSR</strong>':
   '<strong>'+text+' · '+d.length+' paired reports</strong><div class="wBar">'+bar(split,['#69e1bb','#9fb4ca','#ff9279'],captions)+'</div>'+split[0]+' earlier ('+pct(split[0],d.length)+') · '+split[1]+' same · '+split[2]+' later<br>'+d.filter(v=>v>=15).length+' at least 15 min earlier · '+d.filter(v=>v>=30).length+' at least 30 min earlier'+(split[0]?'<br>Median among earlier hits · '+fmt(median(d.filter(v=>v>0))):''))+
   '<br><small>'+count('No hit')+' no hit · '+count('At start')+' already high at start · '+count('Incomplete')+' gaps · '+count('No archive')+' no archive'+(mode===6?' · '+(count('Timed')-d.length)+' timed without coverage':'')+'</small>'
   $('wSignals').append(div)
  }
  const before=rows.filter(x=>reference(x)?.a<=-minutes()).length
  $('wCaution').textContent=(before?before+' reports already covered when this window opened. ':'')+'Exploratory thresholds. Only complete windows with a first hit after the initial grid enter the timing comparison. '+(mode===6?'All reports uses the first active listed product. ':'')+'These minutes measure an opportunity to investigate. They cannot establish a feasible issue time or verified warning lead time.'
  const q=$('wFind').value.toLowerCase().trim(),show=$('wShow').value
  visible=rows.filter(x=>(!q||[x.r.id,x.r.place,x.r.note,x.r.county].join(' ').toLowerCase().includes(q))&&(!show||({upgrade:x.upgraded,rise:x.rise.diff>0,p:x.p.diff>0,later:!x.highest&&x.later,expired:!x.highest&&x.expired,none:!x.history.length})[show])).reverse()
  list()
 }
 const display=v=>v.diff!=null?(v.diff>0?'+':'')+v.diff+'m':v.status==='Timed'?v.age+'m to LSR':v.status
 const note=x=>x.highest?names[x.highest]+(x.upgraded?' ↑':''):x.expired&&x.later?'Expired + later':x.expired?'Expired':x.later?'Later only':'No match'
 function inspect(x){
  pick(x)
  $('wPlace').scrollIntoView({block:'start'})
 }
 function list(){
  $('wListTitle').textContent=title(mode)+' · '+visible.length+' cases'
  $('wSave').disabled=!visible.length
  $('wList').scrollTop=0
  const add=table('wList',['LSR · UTC','Location','Highest active','Lead','Δ10','P'])
  for(const x of visible){
   const r=x.r,ref=reference(x)
   const tr=add([button('#'+r.id+' · '+r.time,()=>inspect(x)),r.place+' · '+r.county,note(x),ref?fmt(-ref.a):'—',display(x.rise),display(x.p)])
   tr.onclick=e=>{if(e.target.tagName!=='BUTTON')inspect(x)}
   x.tr=tr
  }
  pick(visible.includes(selected)?selected:visible[0])
 }
 function trace(x){
  const holder=$('wTrace')
  const start=Math.min(-minutes(),...x.history.map(v=>v.a)),end=Math.max(30,...x.history.map(v=>v.a>0?v.a+20:0))
  const at=t=>98+420*(t-start)/(end-start)
  let svg='<svg viewBox="0 0 530 169" role="img" aria-label="Product coverage and first sampled signals relative to the report" fill="#acc5dd" font-size="11">'
  for(const [i,name] of ['Advisory','Base','Considerable','Emergency','Δ10','Computed P'].entries()){
   const y=32+i*21
   svg+='<text x="0" y="'+(y+4)+'">'+name+'</text><path stroke="#22374b" d="M98 '+y+'H518"/>'
   if(i<4){
    for(const v of x.history.filter(t=>t.tier===i+1&&t.a<end)){
     svg+='<rect x="'+at(v.a)+'" y="'+(y-6)+'" width="'+Math.max(1,at(Math.min(v.b,end))-at(v.a))+'" height="12" rx="2" fill="'+colors[i+1]+'"><title>'+utc(x.r,v.a)+' to '+utc(x.r,v.b)+' UTC</title></rect>'
    }
   }else{
    const hit=i===4?x.rise:x.p
    if(hit.age!=null)svg+='<circle cx="'+at(-hit.age)+'" cy="'+y+'" r="5" stroke="#80f1df" fill="'+(hit.status==='Timed'?'#80f1df':'#0b1827')+'"><title>'+relative(-hit.age)+' · '+hit.status+'</title></circle>'
   }
  }
  svg+='<path stroke="white" stroke-dasharray="3 3" d="M'+at(0)+' 18V149"/><text x="'+at(0)+'" y="13" text-anchor="middle" fill="white">LSR</text>'
  svg+='<text x="98" y="163">'+start+'m</text><text x="518" y="163" text-anchor="end">+'+end+'m</text>'
  holder.innerHTML=svg+'</svg><small>Bars show coverage at the report point. Circles show first sampled hits. Open circles are excluded from timed pairs.</small>'
 }
 function pick(x){
  if(selected)selected.tr.classList.remove('wPicked')
  selected=x
  $('wPlace').parentElement.parentElement.hidden=!x
  if(!x)return
  trace(x)
  x.tr.classList.add('wPicked')
  const r=x.r
  $('wPlace').textContent='#'+r.id+' · '+r.place+' · '+r.time+' UTC'
  $('wNote').textContent=r.type+' · L'+effectiveImpact(r.id)+' · '+(r.note||'No remark')
  const add=table('wHistory',['Product','Start UTC','End UTC','Text'])
  if(!map){
   map=L.map('wMap',{attributionControl:false,zoomSnap:.25})
   L.control.attribution({prefix:false}).addTo(map).addAttribution('US Census · 2023')
   L.geoJSON(localCounties,{interactive:false,style:{color:'#658298',fillColor:'#1b3344',fillOpacity:1,weight:1}}).addTo(map)
   overlays=L.layerGroup().addTo(map)
  }
  map.invalidateSize()
  function show(v,tr){
   for(const row of $('wHistory').querySelectorAll('tr'))row.classList.toggle('wPicked',row===tr)
   overlays.clearLayers()
   if(v){
    const poly=L.geoJSON(v.geometry,{style:{color:colors[v.tier],weight:2,fillOpacity:.28}}).addTo(overlays)
    map.fitBounds(poly.getBounds(),{padding:[16,16],maxZoom:11,animate:false})
    $('wMapNote').textContent=v.key+' · '+names[v.tier]+' · '+relative(v.a)+' · '+(v.a<=0&&v.b>0?'Active at LSR':v.a>0?'After LSR':'Ended before or at LSR')
   }else{
    map.setView([r.y,r.x],9,{animate:false})
    $('wMapNote').textContent='No matching MOB advisory or FFW polygon within ±3 hours.'
   }
   L.circleMarker([r.y,r.x],{radius:6,fillColor:'#fff',fillOpacity:1,color:'#101720',weight:2}).bindTooltip(r.place).addTo(overlays)
  }
  const focus=reference(x)||x.active.find(v=>v.tier===x.highest)||x.later||x.history.at(-1)
  if(!focus)show()
  for(const v of x.history){
   const link=node('a',v.action)
   link.href='https://mesonet.agron.iastate.edu/api/1/nwstext/'+v.pid
   link.target='_blank';link.rel='noopener'
   const tr=add([button(names[v.tier]+(v.a<=0&&v.b>0?' ●':''),()=>show(v,tr)),utc(r,v.a).slice(5),utc(r,v.b).slice(5),link])
   tr.onclick=e=>{if(e.target.tagName==='TD')show(v,tr)}
   if(v===focus)show(v,tr)
  }
  const t=$('wTiming'),ref=reference(x)
  t.replaceChildren(node('p',ref?title(mode===6?0:mode)+' began '+utc(r,ref.a)+' UTC · '+relative(ref.a):'No active product to compare.'))
  for(const [key,name,k] of [['rise','Δ10','rise10'],['p','Computed P','computed']]){
   const v=x[key],p=node('p',name+' · '+(v.age==null?v.status:utc(r,-v.age)+' UTC · '+relative(-v.age)+' · '+(v.diff==null?v.status:v.diff===0?'At issuance':Math.abs(v.diff)+' min '+(v.diff>0?'before':'after')+' coverage')))
   if(v.age!=null)p.append(' ',button('View grid',()=>openRise(r.id,km(),k,-v.age)))
   t.append(p)
  }
  t.append(button('Open report review',()=>reviewHour.open(r,visible.map(x=>x.r),{km:km(),mins:minutes()})))
 }
 $('wSave').onclick=()=>{
  const header=['id','utc','lat','lon','location','county','type','impact','highestActive','comparison','leadMin','referenceEvent','referenceProduct','upgrade','laterUTC','priorExpired','radiusKm','hours','deltaCut','pCut',...[0,1,5,2,3,4].map(i=>title(i)+' start UTC'),...['delta','P'].flatMap(k=>[k+'Status',k+'UTC',k+'MinutesEarlier']),'history']
  const rows=visible.map(x=>{
   const r=x.r,ref=reference(x)
   return [r.id,r.time,r.y,r.x,r.place,r.county,r.type,effectiveImpact(r.id),names[x.highest],title(mode),ref?-ref.a:'',ref?.key||'',ref?.pid||'',x.upgraded,x.later?utc(r,x.later.a):'',x.expired,km(),minutes()/60,$('wRise').value,$('wP').value,...[0,1,5,2,3,4].map(i=>x.starts[i]?utc(r,x.starts[i].a):''),...[x.rise,x.p].flatMap(v=>[v.status,v.age==null?'':utc(r,-v.age),v.diff??'']),x.history.map(v=>[v.key,v.pid,v.action,names[v.tier],utc(r,v.a),utc(r,v.b)].join(' ')).join(' | ')]
  })
  downloadRows([header,...rows],'MOB-warning-timing.csv')
 }
 $('wFilters').onchange=render
 $('wSettings').onchange=e=>{
  if(!e.target.value||!e.target.validity.valid)e.target.value=e.target.defaultValue
  render()
 }
 $('wFind').oninput=$('wShow').onchange=render
 $('wReset').onclick=()=>{
  for(const id of ['wYear','wCounty','wType','wImpact','wShow','wFind'])$(id).value=''
  for(const id of ['wHours','wRadius'])$(id).value=3
  for(const id of ['wP','wRise'])$(id).value=$(id).defaultValue
  mode=5;render()
 }
 window.renderWarnings=render
})()
