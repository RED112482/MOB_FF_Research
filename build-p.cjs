// Run with Node 22+ after updating crest-frames. Reuse the actual replay decoder.
const fs=require('node:fs'),vm=require('node:vm')
global.window=global
global.el=()=>({});global.paintGrid=()=>{}
const read=p=>fs.readFileSync(p,'utf8')
vm.runInThisContext(read('replay-crest.js'))
const reports=JSON.parse(read('index.html').split('const [D,G,T]=')[1].split('\n')[0].replace(/;$/,''))[0]
async function build(){
 const out={}
 for(const file of fs.readdirSync('crest-frames').filter(f=>f.endsWith('.js'))){
  vm.runInThisContext(read('crest-frames/'+file))
  const key=parseInt(file)
  crestRequests.set(key,Promise.resolve(crestChunks.get(key)))
  for(const id of Object.keys(crestChunks.get(key))){
   const r=reports.find(x=>x.id==id)
   const {layers,times,report}=await crestHistory(r)
   const data=out[id]={}
   for(const k of ['rise10','computed']){
    const layer=layers[k]
    data[k]=Array.from(new Set(layer.refs),t=>{
     const age=(Date.parse(times[report])-Date.parse(t))/60000
     const frame=layer.frames[t]
     return frame?[age,0,...frame[0].flat()]:[age]
    })
   }
  }
 }
 fs.writeFileSync('p-data.js','window.pData='+JSON.stringify(out)+'\n')
}
build()
