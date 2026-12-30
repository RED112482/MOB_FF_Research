// Decode one record from its compressed native cutout, never interpolate missing times.
const crestChunks=new Map(),crestRequests=new Map()
function registerCrest(key,records){crestChunks.set(key,records)}
const canReplay=r=>!!r?.coverage&&!r.coverage.startsWith('before archive')
const crestOnly=r=>canReplay(r)&&(!rasterData[r.id]||extendedMode)
let extendedMode=false
function getCrestChunk(id){
 const key=Math.floor(id/12)
 if(!crestRequests.has(key))crestRequests.set(key,new Promise((ok,fail)=>{
  const script=document.createElement('script')
  script.src='crest-frames/'+key+'.js'
  script.onload=()=>ok(crestChunks.get(key))
  script.onerror=()=>{crestRequests.delete(key);fail(new Error('Missing playback file'))}
  document.head.append(script)
 }))
 return crestRequests.get(key)
}
async function crestHistory(r){
 const pack=(await getCrestChunk(r.id))[r.id]
 if(!pack)throw Error('No CREST frame bundle for this report')
 const bytes=Uint8Array.from(atob(pack.bytes),c=>c.charCodeAt(0))
 const native=new Float32Array(await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer())
 const N=32*24,n=native.length/N
 if(n!==pack.available.length)throw Error('Unexpected cube dimensions')
 const report=r.time.replaceAll('/','-').replace(' ','T')+'Z'
 const iso=i=>new Date(Date.parse(pack.start)+600000*i).toISOString().slice(0,16)+'Z'
 const times=Array.from({length:n-3},(_,i)=>iso(i))
 if(!times.includes(report))times.push(report)
 times.sort()
 const refs=times.map(t=>iso(Math.floor((Date.parse(t)-Date.parse(pack.start))/600000)))
 const layers={},masks=[[],[],[]],total=[0,0,0],stable=new Uint8Array(N).fill(1)
 for(let i=0;i<N;i++){
  const d=Math.hypot((i%32-15.5)*1.112*Math.cos(r.y*Math.PI/180),(11.5-Math.floor(i/32))*1.112)
  for(let j=0;j<n;j++)if(pack.available[j]&&!Number.isFinite(native[j*N+i]))stable[i]=0
  ;[1,3,5].forEach((km,k)=>{if(d<=km){total[k]++;if(stable[i])masks[k].push(i)}})
 }
 const factor=1.609344**2/.3048**3
 const round=v=>Math.round(v*100)/100
 for(const [key,lag] of [['usf',0],['rise10',1],['computed',1],['run2',2],['run3',3],['change',3]]){
  const frames={},run=key.startsWith('run')
  for(let t=3;t<n;t++){
   if(!pack.available[t]||!pack.available[t-lag])continue
   if(run&&!pack.available.slice(t-lag,t+1).every(Boolean))continue
   const values=new Float64Array(N)
   const tile=new Int32Array(N).fill(-2147483648)
   for(let i=0;i<N;i++){
    let v=(native[t*N+i]-(lag?native[(t-lag)*N+i]:0))*factor
    if(key==='computed')v=crestP(native[t*N+i],native[(t-1)*N+i])
    if(run){
     v=Infinity
     for(let h=t;h>t-lag;h--)v=Math.min(v,(native[h*N+i]-native[(h-1)*N+i])*factor)
     v=Math.max(v,0)
    }
    values[i]=v
    if(stable[i]&&Number.isFinite(v))tile[i]=Math.round(v*100)
   }
   const stats=masks.map(indices=>{
    const a=indices.map(i=>values[i]).sort((x,y)=>x-y)
    if(!a.length)return [null,null,0]
    const q=.9*(a.length-1),l=Math.floor(q)
    return [round(a.at(-1)),round(a[l]+(a[Math.ceil(q)]-a[l])*(q-l)),a.length]
   })
   frames[iso(t-3)]=[stats,tile]
  }
  layers[key]={unit:key==='computed'?'P':run?'cfs/smi per 10 min':'cfs/smi',refs,frames}
 }
 return {times,report:times.indexOf(report),layers,cells:total,regional:true,maskIndices:masks}
}
function expandCrest(frame){
 const expanded=new Int32Array(64*48).fill(-2147483648)
 for(let j=0;j<24;j++)expanded.set(frame.subarray(j*32,j*32+32),(12+j)*64+16)
 return expanded
}
function replayRange(r){
 if(!canReplay(r))return 'No archived CREST window'
 const t=Date.parse(r.time.replaceAll('/','-').replace(' ','T')+'Z')
 const stamp=x=>new Date(x).toISOString().slice(0,16).replace('T',' ')
 return stamp(Math.ceil(t/600000-36)*600000)+' – '+stamp(Math.floor(t/600000+6)*600000)+' UTC'
}
function showRanges(){
 const box=el('ranges')
 if(!box||!timeline)return
 const vals=valuesFor(seriesKey).filter(x=>x!=null)
 const layer=timeline.layers[seriesKey]
 const all=[...new Set(layer.refs)]
 const available=all.filter(t=>layer.frames[t]?.[0][[1,3,5].indexOf(rad)]?.[metric]!=null)
 box.textContent=vals.length?'Window range · '+displayValue(Math.min(...vals))+' – '+displayValue(Math.max(...vals))+' '+layer.unit+' · '+available.length+'/'+all.length+' usable grids':'No valid samples at this radius'
 for(const k in timeline.layers){
  const v=valuesFor(k).filter(x=>x!=null),td=el('trend-'+k).cells[6]
  td.textContent=v.length?displayValue(Math.min(...v))+' – '+displayValue(Math.max(...v)):'—'
 }
}
let jumpRise=null
window.openRise=(id,radius,key,end,preserve=false)=>{
 switchLab(0)
 if(!preserve||!list.some(r=>r.id===id))resetAll()
 extendedMode=true
 focused=true
 seriesKey=key
 rad=radius
 metric=0
 jumpRise={id,end}
 el('markPeak').checked=true
 show(D.find(r=>r.id===id))
 el('inspect').scrollIntoView({block:'start'})
}

function updateDirectory(){
 const parent=el('directory')
 const km=+el('dirRadius').value,field=el('dirField').selectedIndex
 const results=list.filter(canReplay).map(r=>[r,window.replayRanges?.[r.id]?.[km]?.[field]])
 el('dirCount').textContent='Replay ranges · '+results.length+' available / '+list.length+' selected LSRs'
 if(!parent.open)return
 const body=el('dirRows')
 body.replaceChildren()
 if(el('dirSort').selectedIndex)results.sort((a,b)=>(b[1]?.[1]??-Infinity)-(a[1]?.[1]??-Infinity))
 else results.reverse()
 for(const [r,v] of results){
  const tr=body.insertRow()
  const btn=document.createElement('button')
  btn.textContent='#'+r.id+' · '+r.time+' · '+r.place
  const start=Math.ceil(Date.parse(r.time.replaceAll('/','-').replace(' ','T')+'Z')/600000-36)*600000
  const peak=v?new Date(start+v[2]*600000).toISOString().slice(0,16).replace('T',' '):'—'
  btn.onclick=()=>{
   parent.open=false;extendedMode=true;focused=true;rad=km;metric=0
   seriesKey=['usf','rise10','change','computed'][field]
   el('markPeak').checked=true
   jumpRise=v?{id:r.id,end:toMin(peak.replace(' ','T')+'Z',r.time.replaceAll('/','-').replace(' ','T')+'Z')}:null
   show(r);el('inspect').scrollIntoView({block:'start'})
  }
  tr.insertCell().append(btn)
  for(const x of [replayRange(r).replace(' UTC',''),v?v[3]+'/'+(r.time.at(-1)==='0'?43:42):'—',v?displayValue(v[0]):'—',v?displayValue(v[1]):'—',peak])tr.insertCell().textContent=x
 }
}
el('directory').ontoggle=updateDirectory
el('directory').onchange=updateDirectory

// Pair level and rise on the same native pixel, never the separate spatial maxima.
function jointCells(index){
 const layer=timeline.layers
 const ref=layer.usf.refs[index]
 const u=layer.usf.frames[ref]?.[1],delta=layer[el('jointLength').value].frames[ref]?.[1]
 if(!u||!delta)return null
 const counts=[0,0,0,0],matches=[]
 for(const i of timeline.maskIndices[[1,3,5].indexOf(rad)]){
  const flag=Number(u[i]>=20000)+2*Number(delta[i]>=5000)
  counts[flag]++
  if(flag===3)matches.push(i)
 }
 return {counts,matches}
}
function jointSummary(){
 el('joint').hidden=!timeline?.regional
 if(!timeline?.regional)return
 const now=jointCells(frame)
 el('jointCount').textContent=now&&now.counts.some(Boolean)?
  ['Neither','Level only','Rise only','Both'].map((s,i)=>s+' '+now.counts[i]).join('  ·  ')+' cells':'No paired cells at this time'
 const first=timeline.times.findIndex((t,i)=>i<timeline.report&&jointCells(i)?.matches.length)
 const b=el('firstJoint')
 b.disabled=first<0
 b.textContent=first<0?'No joint hit observed before LSR':'First observed together · '+shortDate(timeline.times[first])+'Z · '+relative(toMin(timeline.times[first],timeline.times[timeline.report]))
 b.onclick=()=>{el('jointMark').checked=true;panX=panY=0;zoom=2;go(first)}
}
function paintJoint(ctx,x,y){
 if(!timeline?.regional||!el('jointMark').checked)return
 for(const i of jointCells(frame)?.matches||[]){
  const left=x(16+i%32),top=y(12+Math.floor(i/32))
  ctx.beginPath();ctx.arc(left+6,top+6,3.7,0,Math.PI*2);ctx.fillStyle='#7aff7c';ctx.fill()
  ctx.strokeStyle='black';ctx.lineWidth=1.5;ctx.stroke()
 }
}
el('jointLength').onchange=()=>{jointSummary();paintGrid()}
el('jointMark').onchange=paintGrid

// Match mrms-cusf-viewer app.py, including its rounded conversion and display caps.
function crestP(now,prior){
 const clip=x=>Math.min(2000,Math.max(0,x*91.8))
 const c=clip(now),d=c-clip(prior),f=Math.min(1,c/200)
 return Math.max(0,Math.min(5000,(1-f)*1500*Math.expm1(.001*d)/Math.expm1(.25)+f*5000*Math.expm1(.007*d)/Math.expm1(1.75)))
}
