// node check-warnings.cjs
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm')
const ctx=vm.createContext({window:{}})
vm.runInContext(fs.readFileSync('warnings.js','utf8').split(';(()=>')[0],ctx)
vm.runInContext(fs.readFileSync('warning-data.js','utf8'),ctx)
const match=ctx.coverageAtReport
const p={a:{key:'FA.Y.1',tier:1},b:{key:'FF.W.1',tier:2},c:{key:'FF.W.1',tier:3},d:{key:'FF.W.1',tier:4}}
const m=match([['a',-110,-50],['b',-50,-30],['c',-30,-10],['c',-10,20],['d',20,80]],p)
assert.equal(m.highest,3)
assert.equal(m.starts[5].a,-50)
assert.equal(m.starts[3].a,-30)
assert.ok(m.upgraded)
assert.equal(m.starts[1],undefined)
assert.equal(m.starts[4],undefined)
assert.equal(match([['b',-50,-10],['c',0,60]],p).starts[5].a,0)
assert.equal(match([['a',-35,0],['b',1,45]],p).highest,0)
assert.equal(match([['b',-40,-5],['c',-4,15]],p).upgraded,false)
const [links,versions]=ctx.window.warningData
const D=JSON.parse(fs.readFileSync('index.html','utf8').split('const [D,G,T]=')[1].split('\n')[0])[0]
assert.equal(Object.keys(links).length,D.length)
const tally=[0,0,0,0,0]
for(const r of D){
 const rows=links[r.id]
 const t=Date.parse(r.time.replaceAll('/','-').replace(' ','T')+'Z')
 const x=match(rows,versions)
 for(const [id,a,b] of rows){
  assert.ok(b>a)
  assert.equal(versions[id].pid.slice(0,12),new Date(t+a*60000).toISOString().replace(/\D/g,'').slice(0,12))
 }
 if(x.highest>=2)assert.ok(x.starts[5].a<=x.starts[x.highest].a)
 assert.equal(!!x.starts[0],!!x.highest)
 tally[x.highest]++
}
console.log('Highest active product counts',tally)
