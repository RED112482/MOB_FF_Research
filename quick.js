// Look back from the recorded UTC time. Never include a post-report grid.
const reviewHour=(()=>{
 const $=id=>document.getElementById(id)
 const iso=(r,age)=>new Date(Date.parse(r.time.replaceAll('/','-').replace(' ','T')+'Z')-age*60000).toISOString().slice(0,16).replace('T',' ')
 const col=km=>2+[1,3,5].indexOf(+km)*3
 function summary(r,k,km,mins){
  const frames=window.hourData?.[r.id]?.[k]||[]
  const rows=+mins===0?frames.slice(-1):frames.filter(a=>a[0]<=+mins)
  const c=col(km),usable=rows.filter(a=>a[c]!=null)
  const best=j=>usable.reduce((b,a)=>!b||a[c+j]>b[c+j]?a:b,null)
  const max=best(0),p90=best(1),last=frames.at(-1)
  const ties=usable.filter(v=>v[c]===max?.[c]).length
  return {rows,c,max,p90,last,mins:+mins,n:usable.length,ties,values:[max?.[c]??null,p90?.[c+1]??null,max?.[c+2]??0,r.snapshot?.[k]?.values[km]?.[3]??0]}
 }
 // Boundary samples belong to the more recent hour, including the LSR endpoint.
 function bins(s){
  if(s.hours)return s.hours
  return s.hours=[1,2,3].map(h=>{
   const rows=s.mins>=60*h?s.rows.filter(a=>a[0]<=60*h&&(h===1||a[0]>60*(h-1))):[]
   const good=rows.filter(a=>a[s.c]!=null)
   const peak=good.reduce((b,a)=>!b||a[s.c]>b[s.c]?a:b,null)
   return {peak,valid:good.length,total:rows.length}
  })
 }
 const columns=[1,2,3].flatMap(h=>['Max','MinutesBefore','Valid','Scheduled'].map(v=>'hour'+h+v))
 const hourValues=s=>bins(s).flatMap(b=>[b.peak?.[s.c]??'',b.peak?.[0]??'',b.valid,b.total])
 const cache=new Map()
 window.registerHour=(key,records)=>cache.set(key,records)
 const loading=new Map()
 async function get(id){
  const key=Math.floor(id/12)
  if(!cache.has(key)&&!loading.has(key)){
   loading.set(key,new Promise((resolve,reject)=>{
    const script=document.createElement('script')
    script.src='hour-frames/'+key+'.js?v=180'
    script.onload=()=>{loading.delete(key);resolve()}
    script.onerror=()=>{loading.delete(key);reject(Error('Review tile file unavailable'))}
    document.head.append(script)
   }))
  }
  await loading.get(key)
  const code=cache.get(key)[id]
  const bytes=Uint8Array.from(atob(code),c=>c.charCodeAt(0))
  return new Int32Array(await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer())
 }
 const dlg=$('radarReview'),canvas=$('quickMap'),ctx=canvas.getContext('2d')
 let native,core,derivedError
 let reports=[],r,key,km,mins,mark,selected,error,seq=0,source
 const info=k=>summary(r,k,km,mins)
 const palette=k=>scales[familyOf(k)]
 const val=displayValue
 function open(item,rows,options={}){
  pause()
  source=options
  mark=options.mark||(()=>{})
  reports=rows.slice()
  if(!reports.includes(item))reports.unshift(item)
  km=options.km||3
  mins=options.mins??180
  key=options.key||'usf'
  $('quickRadius').value=km
  $('quickWindow').value=mins
  $('quickReports').replaceChildren()
  for(const row of reports)$('quickReports').add(new Option('#'+row.id+' · '+row.time+' · '+row.place,row.id))
  if(!dlg.open)dlg.showModal()
  dlg.scrollTop=0
  choose(item)
 }
 function choose(item){
  r=item;mark(r)
  const i=reports.indexOf(r)
  $('quickPrev').disabled=i<=0
  $('quickNext').disabled=i===reports.length-1
  $('quickReports').value=r.id
  $('quickTitle').textContent=r.place+' · '+r.county+' · '+r.time+' UTC'
  $('quickMeta').textContent=r.type+' · '+r.source+' · '+r.y.toFixed(2)+'°N '+(-r.x).toFixed(2)+'°W · L'+effectiveImpact(r.id)+' '+impactData[0][effectiveImpact(r.id)]+' ('+impactStatus(r.id)+') · '+reports.length+' in selection'
  $('quickNotes').textContent=r.note||'No remarks recorded'
  const token=++seq
  const available=!!window.hourData?.[r.id]
  $('quickGrid').hidden=$('quickFull').hidden=!available
  $('quickMissing').hidden=available
  if(!available)return
  core=native=null;error=derivedError=''
  select(key)
  crestHistory(r).then(h=>{if(seq===token){native=h.layers;paint()}}).catch(()=>{if(seq===token){derivedError='CREST grids unavailable';paint()}})
  get(r.id).then(a=>{if(seq===token){core=a;paint()}}).catch(()=>{if(seq===token){error='Grid file unavailable. Reload to retry.';paint()}})
 }
 function select(k,index){
  key=k
  const s=info(key)
  selected=index??(s.max?s.rows.indexOf(s.max):Math.max(0,s.rows.length-1))
  const scrub=$('quickScrub')
  scrub.max=Math.max(0,s.rows.length-1);scrub.value=selected;scrub.disabled=s.rows.length<2
  $('quickPeak').disabled=!s.max
  $('quickLatest').disabled=!s.rows.length
  $('quickHint').textContent=(mins>=120?'Click an hourly max to view its grid. Teal outlines mark the overall high. Exact hour boundaries count in the more recent hour. † Partial hour. ':'Choose a row for its peak grid. ')+(mins?'Peak = highest sampled circle maximum in the '+mins+' minutes through LSR time. ':'LSR time uses the latest scheduled grid. ')+'At LSR uses the latest scheduled grid at or before the report. Sampling every 10 min plus the LSR, hourly for 3 h and 6 h QPE. Amber counts show gaps. * First of tied peaks. Flat = no variation in usable grids.'
  table();paint()
 }
 function table(){
  const body=$('quickTable').tBodies[0]
  body.replaceChildren()
  $('quickTable').querySelectorAll('[data-hour]').forEach(th=>th.hidden=mins<120||+th.dataset.hour*60>mins)
  for(const [k,title] of Object.entries(fields)){
   const s=info(k),a=s.max,c=s.c,tr=body.insertRow()
   tr.className=k===key?'active':''
   tr.tabIndex=0
   tr.onclick=()=>select(k)
   tr.onkeydown=e=>{if(['Enter',' '].includes(e.key)){e.preventDefault();select(k)}}
   tr.insertCell().textContent=title+' ('+r.snapshot[k].unit+')'
   const tiny=document.createElement('span')
   tiny.className='tiny'
   s.rows.forEach((row,i)=>{
    const bar=document.createElement('i'),v=row[c]
    bar.style.height=v==null?'100%':(Math.round(16*Math.abs(v)/(Math.max(...s.rows.map(t=>Math.abs(t[c]??0)))||1))+3)+'px'
    bar.style.background=v==null?'#4b423b':shade(v,palette(k))
    bar.title=iso(r,row[0])+'Z · '+val(v)
    if(k===key&&i===selected)bar.className='here'
    bar.onclick=e=>{e.stopPropagation();select(k,i)}
    tiny.append(bar)
   })
   tr.insertCell().append(tiny)
   tr.insertCell().textContent=val(a?.[c])
   if(mins>=120)for(let h=mins/60;h>=1;h--){
    const cell=tr.insertCell(),{peak,valid,total}=bins(s)[h-1]
    cell.title=valid+' of '+total+' grids usable'
    if(!peak){cell.textContent='—';continue}
    const jump=document.createElement('button')
    jump.className='hourJump'+(a[c]===peak[c]?' winner':'')
    jump.textContent=val(peak[c])+(valid<total?'†':'')
    jump.title=iso(r,peak[0])+' UTC · '+peak[0]+' min before · '+cell.title
    jump.onclick=e=>{e.stopPropagation();select(k,s.rows.indexOf(peak))}
    jump.onkeydown=e=>e.stopPropagation()
    cell.append(jump)
   }
   tr.insertCell().textContent=val(s.last?.[c])
   const timing=tr.insertCell()
   timing.textContent=s.ties>1&&s.ties===s.n?'Flat':a?iso(r,a[0]).slice(11)+(s.ties>1?'*':''):'—'
   if(s.ties>1)timing.title=s.ties+' ties. First at '+iso(r,a[0])+' UTC.'
   tr.insertCell().textContent=a&&!(s.ties>1&&s.ties===s.n)?a[0]+'m':'—'
   const count=tr.insertCell()
   count.textContent=s.n+'/'+s.rows.length
   if(s.n<s.rows.length||!s.n)count.className='gap'
  }
 }
 function grid(a){
  if(key!=='rise10'&&key!=='computed')return core
  return a&&native?.[key].frames[iso(r,a[0]).replace(' ','T')+'Z']?.[1]
 }
 function paint(){
  const s=info(key),a=s.rows[selected],unit=r.snapshot[key].unit
  const bytes=grid(a),ramp=palette(key),bottom=ramp[0][0],top=ramp.at(-1)[0]-bottom
  $('quickField').textContent=fields[key]+' · '+unit
  $('quickClock').textContent=a?iso(r,a[0])+' UTC · '+a[0]+' min before LSR':'No scheduled grid inside window'
  $('quickTop').textContent='Max '+val(a?.[s.c])+' · P90 '+val(a?.[s.c+1])
  $('quickLegend').style.background='linear-gradient(to right,'+ramp.map(([v,color])=>color+' '+(100*(v-bottom)/top)+'%').join(',')+')'
  $('quickTicks').replaceChildren(...[0,.25,.5,.75,1].map(v=>{const x=document.createElement('span');x.textContent=+(bottom+v*top).toFixed(2);return x}))
  $('quickProbe').textContent='Hover or tap a grid cell for its value.'
  ctx.fillStyle='#101d2b';ctx.fillRect(0,0,768,576)
  if(!bytes||a?.[1]==null){
   ctx.font='24px sans-serif';ctx.fillStyle='#c4d3ea'
   ctx.fillText(a?.[1]==null?'No grid for this time':((['computed','rise10'].includes(key)?derivedError:error)||'Loading grid…'),90,285);return
  }
  const cos=Math.cos(r.y*Math.PI/180)
  let win=-1,best=-Infinity
  for(let i=0;i<768;i++){
   const x=i%32,y=Math.floor(i/32),v=bytes[a[1]*768+i]
   ctx.fillStyle=v===-2147483648?'#354252':shade(v/100,ramp)
   ctx.fillRect(x*24,y*24,24,24)
   ctx.strokeStyle='#ffffff15';ctx.strokeRect(x*24,y*24,24,24)
   if(v!==-2147483648&&v>best&&Math.hypot((x-15.5)*1.112*cos,(y-11.5)*1.112)<=km){win=i;best=v}
  }
  ctx.beginPath()
  for(const ring of G)ring.forEach(([x,y],i)=>ctx[i?'lineTo':'moveTo'](384+(x-r.x)*2400,288+(r.y-y)*2400))
  ctx.lineWidth=2;ctx.strokeStyle='#ffe974';ctx.stroke()
  ctx.beginPath();ctx.ellipse(384,288,km*24/(1.112*cos),km*24/1.112,0,0,2*Math.PI)
  ctx.lineWidth=6;ctx.strokeStyle='#000';ctx.stroke();ctx.strokeStyle='white';ctx.lineWidth=3;ctx.setLineDash([9,6]);ctx.stroke();ctx.setLineDash([])
  if(win>=0)for(const [w,col] of [[6,'black'],[3,'#62ffef']]){
   ctx.strokeStyle=col;ctx.lineWidth=w;ctx.strokeRect(win%32*24,Math.floor(win/32)*24,24,24)
  }
  ctx.beginPath();ctx.arc(384,288,6,0,2*Math.PI);ctx.fillStyle='white';ctx.fill();ctx.strokeStyle='black';ctx.stroke()
 }
 canvas.onpointerdown=canvas.onpointermove=e=>{
  const a=info(key).rows[selected],bytes=grid(a)
  if(!bytes||a?.[1]==null)return
  const b=canvas.getBoundingClientRect(),x=Math.floor((e.clientX-b.left)*32/b.width),y=Math.floor((e.clientY-b.top)*24/b.height)
  if(x<0||x>31||y<0||y>23)return
  const v=bytes[a[1]*768+y*32+x]
  $('quickProbe').textContent=(v===-2147483648?'Missing':val(v/100)+' '+r.snapshot[key].unit)+' · '+(r.y+(11.5-y)*.01).toFixed(3)+'°N '+(-r.x+(15.5-x)*.01).toFixed(3)+'°W'
 }
 $('quickReports').onchange=e=>choose(reports.find(v=>v.id===+e.target.value))
 $('quickPrev').onclick=()=>choose(reports[reports.indexOf(r)-1])
 $('quickNext').onclick=()=>choose(reports[reports.indexOf(r)+1])
 $('quickScrub').oninput=e=>select(key,+e.target.value)
 $('quickPeak').onclick=()=>select(key)
 $('quickLatest').onclick=()=>select(key,info(key).rows.length-1)
 $('quickRadius').onchange=e=>{km=+e.target.value;select(key);source.update?.(km,mins,r)}
 $('quickWindow').onchange=e=>{mins=+e.target.value;select(key);source.update?.(km,mins,r)}
 $('quickClose').onclick=()=>dlg.close()
 dlg.onclose=()=>{seq++}
 $('quickReview').onclick=()=>{dlg.close();reviewReport(r.id)}
 $('quickFull').onclick=()=>{
  const age=info(key).rows[selected]?.[0]??0
  if(core){
   const prefilled=loadedCases.get(r.id)||{}
   for(const k of Object.keys(archiveFields)){
    const frames=prefilled[k]??={}
    for(const a of window.hourData[r.id][k]){
     if(a[1]==null)continue
     const t=iso(r,a[0]).replace(' ','T')+'Z'
     frames[t]=[[a.slice(2,5),a.slice(5,8),a.slice(8,11)],core.slice(768*a[1],768*(a[1]+1))]
    }
   }
   loadedCases.set(r.id,prefilled)
  }
  dlg.close();openRise(r.id,km,key,-age,source.explorer)
 }
 $('quickExport').onclick=()=>{
  const rows=[['LSR','LSR_UTC','km','lookbackMinutes','product','unit','gridUTC','minutesBefore','max','p90','validCells','peakMax','peakP90','hourBefore','hourPeak']]
  for(const k of Object.keys(fields)){
   const s=info(k)
   for(const a of s.rows)rows.push([r.id,r.time,km,mins,k,r.snapshot[k].unit,iso(r,a[0]),a[0],a[s.c]??'',a[s.c+1]??'',a[s.c+2]??0,a===s.max,a===s.p90,Math.max(1,Math.ceil(a[0]/60)),bins(s).some(b=>b.peak===a)])
  }
  downloadRows(rows,'MOB-case-'+r.id+'-'+km+'km.csv')
 }
 return {open,summary,iso,columns,hourValues}
})()
