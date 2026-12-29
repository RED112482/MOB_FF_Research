(()=>{
 const $=id=>document.getElementById(id)
 const [records,model]=window.riseData
 const cohort=window.crestStudy[0]
 const groups=['Mobile','Pensacola','Other urban','Outside urban areas']
 const area=name=>name==='Mobile, AL'?groups[0]:name==='Pensacola, FL--AL'?groups[1]:name===groups[3]?name:groups[2]
 const table=(titles,rows)=>'<table><thead><tr>'+titles.map(x=>'<th>'+x+'</th>').join('')+'</tr></thead><tbody>'+rows.map(row=>'<tr>'+row.map(x=>'<td>'+x+'</td>').join('')+'</tr>').join('')+'</tbody></table>'
 function quartile(values,q){
  if(!values.length)return '—'
  const a=values.slice().sort((a,b)=>a-b),p=q*(a.length-1),i=Math.floor(p)
  return (a[i]+(p-i)*(a[Math.ceil(p)]-a[i])).toFixed(1)
 }
 function populate(){
  const radius=+$('riseRadius').value,hours=+$('riseHours').value,k=+$('runLength').value
  const data=Object.entries(records).filter(([id,[name,tabs]])=>tabs[radius]&&(!$('riseArea').value||area(name)===$('riseArea').value)&&(!$('riseClass').value||cohort[id].level===+$('riseClass').value)&&(!$('riseFlash').checked||cohort[id].kind==='FLASH FLOOD')&&(!$('riseTime').checked||!cohort[id].uncertain))
   .map(([id,[name,tabs]])=>({id,area:area(name),runs:tabs[radius][hours],s:cohort[id]}))
  const summarize=(label,rows,i)=>{
   const runs=rows.map(r=>r.runs[i]),vals=runs.map(a=>a[0])
   const fraction=n=>runs.length?n+' ('+(100*n/runs.length).toFixed(0)+'%)':'—'
   return [label,runs.length,new Set(rows.map(r=>r.s.block)).size,quartile(vals,.5),vals.length?quartile(vals,.25)+' – '+quartile(vals,.75):'—',fraction(vals.filter(v=>v>=50).length),fraction(runs.filter(a=>a[3]!=null).length),quartile(runs.filter(a=>a[1]!=null).map(a=>-a[1]),.5)]
  }
  const titles=['Group','LSRs','Blocks','Median rise','Middle 50%','Rise ≥50','Also ≥200','Min before LSR¹']
  $('riseSummary').innerHTML=table(titles,[1,2,3].map(n=>summarize(n+' × 10 min',data,n-1)))
  $('riseByArea').innerHTML=table(titles,groups.map(g=>summarize(g,data.filter(r=>r.area===g),k-1)).concat(['Unclear','Inundation','Road hazard','Damage / building','Life safety'].map((g,i)=>summarize(g,data.filter(r=>r.s.level===i),k-1))))
  const list=$('riseCases')
  list.replaceChildren()
  data.sort((a,b)=>b.runs[k-1][0]-a.runs[k-1][0])
  for(const r of data){
   const [value,end,level,joint]=r.runs[k-1]
   const b=document.createElement('button')
   b.textContent='#'+r.id+' · '+r.s.utc+'Z · '+r.s.place+' · '+value.toFixed(2)+(end==null?' · No positive run':' at '+end+' min · USF '+level.toFixed(2))+(joint==null?'':' · First joint at '+joint+' min')
   b.onclick=()=>window.openRise(+r.id,radius,['rise10','run2','run3'][k-1],end)
   list.append(b)
  }
  if(!data.length)list.textContent='No usable cases match these filters.'
  $('riseExport').onclick=()=>downloadRows([['id','UTC','area','impact','block','km','hours','intervals','rise_cfs_smi_per_10min','end_min','same_cell_USF_cfs_smi','first_joint_min'],...data.map(r=>[r.id,r.s.utc,r.area,r.s.level,r.s.block,radius,hours,k,...r.runs[k-1].map(x=>x??'')])],'MOB-rises.csv')
 }
 groups.forEach(g=>$('riseArea').add(new Option(g,g)))
 $('riseFilters').onchange=populate
 populate()
 if(model){
  const names=['USF only','USF + one rise','USF + two rises','USF + three rises','USF + one rise + joint flag']
  $('riseModel').innerHTML='<p>'+model.positive+' higher-impact reports among '+model.n+' classifiable reports in '+model.blocks+' time blocks. Lower Brier scores are better. Positive gain favors adding the predictor.</p>'+table(['Model','Brier score','Gain vs USF','95% interval for gain'],names.map((n,i)=>[n,model.brier[i].toFixed(5),i?(model.brier[0]-model.brier[i]).toFixed(5):'—',i?model.ci[i-1].map(v=>v.toFixed(5)).join(' to '):'—']))
 }
})()
