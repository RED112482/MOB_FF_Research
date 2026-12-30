// Offline regression checks after rebuilding p-data.js and the CREST study.
const assert=require('node:assert/strict')
global.window=global
global.el=()=>({})
global.paintGrid=()=>{}
require('node:vm').runInThisContext(require('node:fs').readFileSync('replay-crest.js','utf8'))
require('./p-data.js')
require('./crest/study.js')
assert.equal(crestP(1,2),0)
assert.equal(crestP(100,0),5000)
assert.equal(crestP(100,90),0)
assert.ok(Number.isNaN(crestP(NaN,0)))
let count=0
for(const [id,record] of Object.entries(crestStudy[0])){
 for(const [j,km] of [1,3,5].entries()){
  const z=record.radii[km]
  if(!z)continue
  for(const [k,column] of [['computed',3],['rise10',1]]){
   const rows=pData[id][k]
   assert.equal(rows.length,record.offset.length)
   rows.forEach((row,t)=>{
    assert.ok(row[0]===-record.offset[t])
    assert.ok(Math.abs(row[2+3*j]-z.values[t][column])<.011,id+' '+k+' '+km+' km')
    count++
   })
  }
 }
}
console.log(count+' native frame maxima checked')
