// Node 20+. Exercise the actual playback decoder without network access.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict')
const read=file=>fs.readFileSync(file,'utf8')
const D=JSON.parse(read('index.html').split('const [D,G,T]=')[1].split('\n')[0])[0]
global.window=global
global.paintGrid=()=>{}
global.el=()=>({})
for(const file of ['crest/study.js','rise-data.js','ranges.js','replay-crest.js'])vm.runInThisContext(read(file))
const study=crestStudy[0]
;(async()=>{
 let complete=0,partial=0,samples=0
 for(const r of D.filter(canReplay)){
  const k=Math.floor(r.id/12)
  if(!crestChunks.has(k)){
   vm.runInThisContext(read('crest-frames/'+k+'.js'))
   crestRequests.set(k,Promise.resolve(crestChunks.get(k)))
  }
  const history=await crestHistory(r)
  const {times,report,layers}=history
  const [expected,native]=r.coverage.match(/(\d+)\/(\d+)/).slice(1).map(Number)
  assert.equal(Object.keys(layers.usf.frames).length,expected,'coverage '+r.id)
  assert.equal(new Set(layers.usf.refs).size,native)
  const offsets=times.map(t=>(Date.parse(t)-Date.parse(times[report]))/60000)
  if(study[r.id])complete++
  else partial++
  for(const [j,km] of [1,3,5].entries()){
   const record=study[r.id]?.radii[km]
   for(const [m,key] of ['usf','rise10','change'].entries()){
    const layer=layers[key]
    const maxima=[...new Set(layer.refs)].map(t=>layer.frames[t]?.[0][j][0]??null)
    const good=maxima.filter(v=>v!=null)
    const stats=replayRanges[r.id][km]?.[m]
    if(!stats){assert.equal(good.length,0);continue}
    assert.deepEqual([Math.min(...good),Math.max(...good),maxima.indexOf(Math.max(...good)),good.length],stats,'range '+r.id+' '+km+' '+key)
    if(record){
     maxima.forEach((value,i)=>assert.equal(value,record.values[i][m],'study '+r.id+' '+key+' '+km+' '+i))
     samples+=maxima.length
    }
   }
   if(record)for(const hours of [1,3,6])for(const [q,key] of ['rise10','run2','run3'].entries()){
    const last=riseData[0][r.id][1][km][hours][q]
    const layer=layers[key]
    const maxima=times.map((t,i)=>offsets[i]<0&&offsets[i]>=-hours*60+10*(q+1)?layer.frames[t][0][j][0]:-Infinity)
    const best=Math.max(0,...maxima)
    assert.equal(best,last[0],'rise '+r.id+' '+key+' '+km+' '+hours)
    if(best>0)assert(maxima[offsets.indexOf(last[1])]===best)
   }
  }
 }
 console.log({complete,partial,samples})
 assert.deepEqual([complete,partial],[319,14])
})().catch(e=>{console.error(e.message.slice(0,400),e.stack.split('\n').at(-1));process.exitCode=1})
