const assert=require('node:assert/strict')
const vm=require('node:vm')
vm.runInThisContext(require('node:fs').readFileSync('learning.js','utf8'))
const rows=['water in homes','water in homes on main street','water in homes on oak street','road flooded','minor ponding'].map((note,id)=>({id,note}))
const labels=rows.map(()=>[0])
const reviews={}
const model=impactLearner(rows,labels,reviews)
model.train()
assert.equal(model.suggest(rows[0]).learned,null)
reviews[0]={level:4}
reviews[1]={level:3}
reviews[2]={level:3}
reviews[3]={level:1}
model.train()
assert.equal(model.suggest(rows[0]).learned,3)
assert(!model.suggest(rows[0]).neighbors.some(n=>n.example.id===0))
assert.equal(model.suggest(rows[4]).learned,null)
reviews[1].level=2
reviews[2].level=2
model.train()
assert.equal(model.suggest(rows[0]).learned,2)
delete reviews[2]
model.train()
assert.equal(model.suggest(rows[0]).learned,null)
console.log('Training, fallback, exclusion, correction and revert passed')
