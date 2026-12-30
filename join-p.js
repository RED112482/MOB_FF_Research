// Join at the same scheduled endpoints used by the case review. Tiles load on demand.
for(const report of D){
 const data=window.pData[report.id]
 if(!data)continue
 for(const k of ['rise10','computed']){
  const rows=window.hourData[report.id][k]=data[k].filter(a=>a[0]>=0&&a[0]<=180)
  const a=rows.at(-1),values={}
  for(const [j,km] of [1,3,5].entries()){
   const c=2+3*j
   values[km]=[a[c]??null,a[c+1]??null,a[c+2]??0,report.snapshot.usf.values[km][3]]
  }
  report.snapshot[k]={age:a[0],utc:reviewHour.iso(report,a[0]),unit:k==='computed'?'P':'cfs/smi',values}
 }
}

// Respect the shorter pilot window when comparing products on Peak timing.
for(const r of D){
 const series=window.pData[r.id]
 if(!series)continue
 for(const [j,km] of [1,3,5].entries()){
  for(const k of ['computed','rise10']){
   const c=2+3*j
   const a=series[k],values=a.map(row=>row[c]).filter(v=>v!=null)
   if(!values.length)continue
   const max=Math.max(...values)
   if(k==='computed')window.replayRanges[r.id][km][3]=[Math.min(...values),max,a.findIndex(row=>row[c]===max),values.length]
   if(!r.series[3])continue
   const selected=a.filter(row=>{
    const utc=reviewHour.iso(r,row[0])
    return !r.time.startsWith('2023/06/19')||(utc>='2023-06-19 18:00'&&utc<='2023-06-19 20:30')
   })
   const valid=selected.filter(row=>row[c]!=null)
   const peak=Math.max(...valid.map(row=>row[c]))
   const hits=valid.filter(row=>row[c]===peak)
   const flat=hits.length===valid.length
   impactData[2].push([r.id,k,km,flat?null:-hits[0][0],flat?null:-hits.at(-1)[0],flat?0:hits.length,Number(!flat&&(hits.includes(selected[0])||hits.includes(selected.at(-1))))])
  }
 }
}
