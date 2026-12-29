// MRMS GRIB2 template 5.41. Decode losslessly in a worker (canvas downscales 16-bit PNG).
function archiveWorker(){
 async function unpack(blob,type){
  return new Uint8Array(await new Response(blob.stream().pipeThrough(new DecompressionStream(type))).arrayBuffer())
 }
 async function decode(blob,date,x,y,scale){
  const bytes=await unpack(blob,'gzip'),d=new DataView(bytes.buffer)
  const u=i=>d.getUint32(i),s=i=>d.getUint16(i),signed=i=>(s(i)&32767)*(s(i)&32768?-1:1)
  const require=ok=>{if(!ok)throw Error('Unsupported MRMS grid or packing')}
  require(u(0)===0x47524942&&bytes[7]===2)
  const sec={}
  for(let i=16;i<bytes.length-4;i+=u(i)){
   require(u(i)>=5&&i+u(i)<=bytes.length)
   sec[bytes[i+4]]=i
  }
  const a=sec[1],g=sec[3],b=sec[5],png=sec[7]+5
  require(Date.UTC(s(a+12),bytes[a+14]-1,bytes[a+15],bytes[a+16],bytes[a+17])===Date.parse(date))
  require(s(g+12)===0&&u(g+30)===7000&&u(g+34)===3500&&Math.abs(u(g+46)-54995000)<20&&Math.abs(u(g+50)-230005000)<20&&u(g+63)===10000&&u(g+67)===10000&&bytes[g+71]===0)
  require(s(b+9)===41&&bytes[sec[6]+5]===255&&u(png)===0x89504e47&&u(png+16)===7000&&u(png+20)===3500&&bytes[png+28]===0)
  const n=bytes[png+24]/8*(bytes[png+25]===2?3:1)
  require([0,2].includes(bytes[png+25])&&[1,2,3,4].includes(n))
  const parts=[]
  for(let p=png+8;p+12<=bytes.length;p+=12+u(p)){
   require(p+12+u(p)<=bytes.length)
   if(u(p+4)===0x49444154)parts.push(bytes.subarray(p+8,p+8+u(p)))
   if(u(p+4)===0x49454e44)break
  }
  const stride=7000*n+1,start=Math.round((55-y)*100)-12,col=Math.round((130+x)*100)-16
  const stream=new Blob(parts).stream().pipeThrough(new DecompressionStream('deflate')).getReader()
  const raw=new Uint8Array(stride*(start+24))
  for(let i=0;i<raw.length;){
   const {value,done}=await stream.read()
   require(!done)
   raw.set(value.subarray(0,raw.length-i),i);i+=value.length
  }
  await stream.cancel()
  const base=d.getFloat32(b+11),mult=2**signed(b+15),div=10**signed(b+17)
  const tile=new Int32Array(768).fill(-2147483648),vals=new Float64Array(768).fill(NaN)
  for(let row=0;row<start+24;row++){
   const off=row*stride+1,filter=raw[off-1]
   require(filter<=4)
   if(filter)for(let j=0;j<(col+32)*n;j++){
    const p=off+j,left=j<n?0:raw[p-n],up=row?raw[p-stride]:0,corner=row&&j>=n?raw[p-stride-n]:0
    if(filter===4){
     const l=Math.abs(up-corner),h=Math.abs(left-corner),c=Math.abs(left+up-2*corner)
     raw[p]+=l<=h&&l<=c?left:h<=c?up:corner
    }else raw[p]+=filter===1?left:filter===2?up:(left+up)>>1
   }
   if(row<start)continue
   for(let i=0;i<32;i++){
    let packed=0
    for(let j=0;j<n;j++)packed=packed*256+raw[off+(col+i)*n+j]
    const v=(base+packed*mult)/div*scale,k=(row-start)*32+i
    if(v>=0){vals[k]=v;tile[k]=Math.round(v*100)}
   }
  }
  const stats=[1,3,5].map(km=>{
   const a=Array.from(vals).filter((v,i)=>Number.isFinite(v)&&Math.hypot((i%32-15.5)*1.112*Math.cos(y*Math.PI/180),(11.5-Math.floor(i/32))*1.112)<=km).sort((a,b)=>a-b)
   if(!a.length)return [null,null,0]
   const q=.9*(a.length-1),l=Math.floor(q),round=x=>Math.round(x*100)/100
   return [round(a.at(-1)),round(a[l]+(a[Math.ceil(q)]-a[l])*(q-l)),a.length]
  })
  return [stats,tile]
 }
 self.onmessage=async({data:{url,date,x,y,scale}})=>{
  try{
   const response=await fetch(url,{signal:AbortSignal.timeout(60000)})
   if(!response.ok)throw Error('HTTP '+response.status)
   const frame=await decode(await response.blob(),date,x,y,scale)
   postMessage({frame},[frame[1].buffer])
  }catch(e){postMessage({error:e.message})}
 }
}
const archiveFields={soil:['FLASH_CREST_MAXSOILSAT',10,'%',1],rate:['PrecipRate',2,'in/h',1/25.4]}
for(const h of [1,3,6]){
 archiveFields['qpe'+h]=['RadarOnly_QPE_0'+h+'H',h===1?2:60,'in',1/25.4]
 archiveFields['ffg'+h]=['FLASH_QPE_FFG0'+h+'H',2,'%',1]
 archiveFields['ari'+h]=['FLASH_QPE_ARI0'+h+'H',2,'yr',1]
}
function archiveURL(name,date){
 const stamp=date.replace(/[-:Z]/g,'').replace('T','-')+'00'
 return 'https://noaa-mrms-pds.s3.amazonaws.com/CONUS/'+name+'_00.00/'+stamp.slice(0,8)+'/MRMS_'+name+'_00.00_'+stamp+'.grib2.gz'
}
const loadedCases=new Map()
let activeDownload
function stopArchive(){
 if(activeDownload){
  activeDownload.worker.terminate()
  activeDownload.resolve?.({error:'Stopped'})
  activeDownload=null
 }
 el('stopArchive').hidden=true
 el('allArchive').disabled=false
 el('retryArchive').disabled=false
}
function initArchive(data){
 el('archiveBox').hidden=!data.regional
 if(!data.regional)return
 el('downloadStatus').textContent='Select a field to fetch its history from NOAA. Full windows can use hundreds of MB.'
 const existing=loadedCases.get(chosen.id)||{}
 loadedCases.delete(chosen.id)
 loadedCases.set(chosen.id,existing)
 if(loadedCases.size>6)loadedCases.delete(loadedCases.keys().next().value)
 for(const [key,[,step,unit]] of Object.entries(archiveFields)){
  const refs=data.times.map(t=>new Date(Math.floor(Date.parse(t)/(60000*step))*60000*step).toISOString().slice(0,16)+'Z')
  data.layers[key]={unit,refs,frames:existing[key]??={}}
 }
}
async function requestArchive(keys){
 stopArchive()
 const history=timeline,r=chosen
 if(!history?.regional)return
 const src=URL.createObjectURL(new Blob(['('+archiveWorker.toString()+')()'],{type:'application/javascript'}))
 const job=activeDownload={worker:new Worker(src),keys}
 URL.revokeObjectURL(src)
 el('stopArchive').hidden=false
 el('allArchive').disabled=el('retryArchive').disabled=true
 const status=el('downloadStatus')
 const tasks=[]
 for(const key of keys){
  const layer=history.layers[key]
  if(!archiveFields[key])continue
  for(const date of new Set(layer.refs))if(!layer.frames[date])tasks.push({key,date,layer})
 }
 const origin=Date.parse(history.times[frame])
 tasks.sort((a,b)=>Math.abs(Date.parse(a.date)-origin)-Math.abs(Date.parse(b.date)-origin))
 let failures=0,last='',done=0
 for(const {key,date,layer} of tasks){
  status.textContent='NOAA · '+fields[key]+' · '+done+'/'+tasks.length+' checked · '+failures+' gaps'
  const [name,,,scale]=archiveFields[key]
  const result=await new Promise(resolve=>{
   job.resolve=resolve
   job.worker.onmessage=e=>resolve(e.data)
   job.worker.onerror=()=>resolve({error:'Worker failed'})
   job.worker.postMessage({date,url:archiveURL(name,date),x:r.x,y:r.y,scale})
  })
  if(job!==activeDownload||timeline!==history)return
  if(result.error){failures++;last=result.error}
  else layer.frames[date]=result.frame
  done++
  if(done===1||done%5===0||layer.refs[frame]===date){buildChart();seek(frame)}
 }
 stopArchive()
 status.textContent=done?'NOAA · '+(done-failures)+' grids added'+(failures?' · '+failures+' gaps ('+last+'). Retry missing grids.':''):'All requested grids loaded.'
 buildChart();seek(frame)
}
el('stopArchive').onclick=()=>{stopArchive();el('downloadStatus').textContent='Stopped. Loaded grids retained.';buildChart();seek(frame)}
el('allArchive').onclick=()=>requestArchive(Object.keys(archiveFields))
el('retryArchive').onclick=()=>requestArchive([seriesKey])
function archiveSelection(){
 const remote=timeline?.regional&&archiveFields[seriesKey]
 el('retryArchive').hidden=!remote
 el('retryArchive').textContent='Load remaining grids'
 if(activeDownload?.keys.length===1&&!activeDownload.keys.includes(seriesKey)){
  stopArchive()
  el('downloadStatus').textContent='Previous field paused. Use Retry missing to finish it.'
 }
 if(remote&&!activeDownload){
  const layer=timeline.layers[seriesKey]
  if(!Object.keys(layer.frames).length)requestArchive([seriesKey])
  else if(layer.refs.some(t=>!layer.frames[t]))el('downloadStatus').textContent='Partial history loaded. Load remaining grids for the full window.'
 }
}
