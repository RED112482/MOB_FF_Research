// A local, supervised, similarity-weighted nearest-neighbor classifier.
function impactLearner(reports,labels,reviews){
 const frequency=new Map(),vectors=new Map()
 const tokens=text=>{
  const words=(text.toLowerCase().match(/[a-z0-9]+/g)||[]).filter(w=>!['the','in','of','is','a','to','and','on','at','by','for','was','from','an','as','with'].includes(w))
  return words.concat(words.slice(1).map((w,i)=>words[i]+' '+w))
 }
 for(const r of reports){
  const counts=new Map()
  for(const t of tokens(r.note||''))counts.set(t,(counts.get(t)||0)+1)
  for(const t of counts.keys())frequency.set(t,(frequency.get(t)||0)+1)
  vectors.set(r.id,counts)
 }
 for(const v of vectors.values()){
  let sum=0
  for(const [t,n] of v){
   const weight=(1+Math.log(n))*(1+Math.log((reports.length+1)/(1+frequency.get(t))))
   v.set(t,weight);sum+=weight**2
  }
  for(const [t,n] of v)v.set(t,n/Math.sqrt(sum))
 }
 let examples=[],memo=new Map()
 function train(){
  examples=reports.filter(r=>reviews[r.id]&&vectors.get(r.id).size)
  memo.clear()
  return examples
 }
 function suggest(r){
  if(memo.has(r.id))return memo.get(r.id)
  const target=vectors.get(r.id),near=[],classes=new Set()
  for(const example of examples){
   if(example.id===r.id)continue
   const level=reviews[example.id].level
   classes.add(level)
   const v=vectors.get(example.id)
   let similarity=0
   for(const [t,w] of target)similarity+=w*(v.get(t)||0)
   if(similarity>=.12)near.push({example,level,similarity})
  }
  near.sort((a,b)=>b.similarity-a.similarity)
  const neighbors=near.slice(0,5),votes=[0,0,0,0,0]
  for(const n of neighbors)votes[n.level]+=n.similarity**2
  const order=votes.map((v,i)=>i).sort((a,b)=>votes[b]-votes[a])
  const ready=classes.size>=2&&neighbors.length>=2&&neighbors[0].similarity>=.2&&votes[order[0]]>votes[order[1]]*1.2
  const rule=labels[r.id][0]
  const result={rule,neighbors,learned:ready?order[0]:null,level:ready?order[0]:rule}
  memo.set(r.id,result)
  return result
 }
 return {train,suggest}
}
