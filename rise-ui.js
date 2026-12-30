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
 const keys=['usf','rise10','computed'],namesShort=['CREST','Δ10','P'],colors=['#75d7ff','#ffbf70','#ace779']
 function signals(data,radius,hours){
  const cuts=['baseCut','riseCut','pCut'].map(id=>+$(id).value)
  const span=60*hours
  const rows=data.map(({id,s})=>{
   const start=s.offset.findIndex(t=>t>=-span)
   const hits=[0,1,3].map((col,j)=>{
    const i=s.offset.findIndex((t,i)=>i>=start&&t<=0&&s.radii[radius].values[i][col]>=cuts[j])
    return i<0?null:{t:s.offset[i],edge:i===start}
   })
   return {id,s,hits}
  })
  const n=rows.length
  $('signalN').textContent=n+' matching reports in '+new Set(data.map(r=>r.s.block)).size+' time groups · '+Object.keys(cohort).length+' complete CREST windows available · '+radius+' km radius'
  const count=(j,t)=>rows.filter(r=>r.hits[j]&&r.hits[j].t<=t).length
  const fraction=v=>n?v+' of '+n+' ('+Math.round(100*v/n)+'%)':'—'
  const pair=(r,j)=>{
   const a=r.hits[0],b=r.hits[j]
   if(!a||!b)return a?'CREST only':b?'Signal only':'Neither'
   if(a.edge||b.edge)return 'At start'
   return a.t-b.t
  }
  const summary=[]
  $('baseStat').innerHTML='<strong>'+fraction(count(0,0))+'</strong>reached the CREST threshold by the LSR'
  for(const j of [1,2]){
   const all=rows.map(r=>pair(r,j)),diff=all.filter(Number.isFinite)
   const earlier=diff.filter(x=>x>0).length,later=diff.filter(x=>x<0).length
   const median=+quartile(diff,.5)
   const title=!diff.length?'No timed pairs':median===0?'0 min difference':Math.abs(median)+' min '+(median>0?'earlier':'later')
   $(j===1?'riseStat':'pStat').innerHTML='<strong>'+title+'</strong>Median vs CREST · '+diff.length+' timed pairs<br><small>'+fraction(count(j,0))+' reached this threshold</small>'
   const same=diff.length-earlier-later
   if(diff.length){
    const segments=[earlier,same,later].map((v,i)=>'<span style="width:'+100*v/diff.length+'%;background:'+['#6ae1bd','#94afc8','#ff9279'][i]+'"></span>').join('')
    $(j===1?'riseStat':'pStat').innerHTML+='<div style="display:flex;height:9px;overflow:hidden;border-radius:6px;margin:12px 0 5px">'+segments+'</div><small style="color:#6ae1bd">'+earlier+' earlier</small> · <small style="color:#94afc8">'+same+' tied</small> · <small style="color:#ff9279">'+later+' later</small>'
   }
   summary.push([namesShort[j],earlier,same,later,...['At start','Signal only','CREST only','Neither'].map(k=>all.filter(x=>x===k).length)])
  }
  $('signalPairs').innerHTML=table(['vs CREST','Earlier','Same grid','Later','Both, one at start','Signal only','CREST only','Neither'],summary)
  const holder=$('signalPlot')
  holder.innerHTML='<h3>Share of reports that had reached each threshold</h3>'
  if(!n)holder.textContent='No reports match these filters. Try a wider area or include flood reports.'
  else{
   const x=t=>50+720*(1+t/span),y=v=>210-185*v/n
   let svg='<svg viewBox="0 0 810 250" role="img" aria-label="Cumulative threshold hits by minutes before LSR" font-size="12" fill="#bdd0df">'
   for(let i=0;i<=4;i++){
    const h=y(n*i/4)
    svg+='<path d="M50 '+h+'H770" stroke="#2c4357"/><text x="42" y="'+(h+4)+'" text-anchor="end">'+25*i+'%</text>'
   }
   for(let t=-span;t<=0;t+=span/6)svg+='<text x="'+x(t)+'" y="235" text-anchor="middle">'+(t?t+'m':'LSR')+'</text>'
   svg+='<path stroke="#a9c2d0" stroke-dasharray="4 4" d="M'+x(-30)+' 18V210"/>'
   for(const [j,c] of colors.entries()){
    let path='M50 '+y(0)
    for(const t of new Set(rows.map(r=>r.hits[j]?.t).filter(Number.isFinite).sort((a,b)=>a-b)))path+='H'+x(t)+'V'+y(count(j,t))
    svg+='<path stroke="'+c+'" stroke-width="3" fill="none" d="'+path+'H770"/><circle fill="'+c+'" cx="'+x(-30)+'" cy="'+y(count(j,-30))+'" r="4"/>'
   }
   holder.innerHTML+='<div class="flex">By 30 minutes before the LSR '+colors.map((c,j)=>'<b style="color:'+c+'">'+namesShort[j]+' · '+fraction(count(j,-30))+'</b>').join('')+'</div>'+svg+'</svg>'
  }
  const t=document.createElement('table')
  t.innerHTML='<thead><tr><th>Report · UTC</th><th>CREST</th><th>Δ10</th><th>P</th><th>Δ10 vs CREST</th><th>P vs CREST</th></tr></thead>'
  const body=t.createTBody()
  for(const r of rows){
   const tr=body.insertRow()
   tr.insertCell().textContent='#'+r.id+' · '+r.s.utc+' · '+r.s.place
   r.hits.forEach((h,j)=>{
    const td=tr.insertCell()
    if(!h){td.textContent='—';return}
    const b=document.createElement('button')
    b.textContent=-h.t+'m'+(h.edge?'*':'')
    b.onclick=()=>window.openRise(+r.id,radius,keys[j],h.t)
    td.append(b)
   })
   for(const j of [1,2]){
    const v=pair(r,j),td=tr.insertCell()
    td.textContent=typeof v==='string'?v:!v?'Same grid':Math.abs(v)+'m '+(v>0?'earlier':'later')
    if(Number.isFinite(v)&&v)td.style.color=v>0?'#8ce9c6':'#ffac96'
   }
  }
  $('signalCases').replaceChildren(t)
  $('signalCSV').disabled=!n
  $('signalCSV').onclick=()=>downloadRows([['id','UTC','place','kind','block','provisionalImpact','radiusKm','hours',...keys.map(k=>k+'Cut'),...keys.flatMap(k=>[k+'OffsetMin',k+'AtStart']),'D10MinutesEarlier','PMinutesEarlier'],...rows.map(r=>[r.id,r.s.utc,r.s.place,r.s.kind,r.s.block,r.s.level,radius,hours,...cuts,...r.hits.flatMap(h=>[h?.t??'',h?.edge??'']),pair(r,1),pair(r,2)])],'CREST-first-crossings.csv')
 }
 $('signalInputs').onchange=e=>{
  if(!e.target.validity.valid||!e.target.value)e.target.value=e.target.defaultValue
  populate()
 }
 $('resetCuts').onclick=()=>{for(const input of $('signalInputs').querySelectorAll('input'))input.value=input.defaultValue;populate()}
 $('runLength').onchange=()=>populate()
 function populate(){
  const radius=+$('riseRadius').value,hours=+$('riseHours').value,k=+$('runLength').value
  const data=Object.entries(records).filter(([id,[name,tabs]])=>tabs[radius]&&(!$('riseArea').value||area(name)===$('riseArea').value)&&(!$('riseClass').value||cohort[id].level===+$('riseClass').value)&&(!$('riseFlash').checked||cohort[id].kind==='FLASH FLOOD')&&(!$('riseTime').checked||!cohort[id].uncertain))
   .map(([id,[name,tabs]])=>({id,area:area(name),runs:tabs[radius][hours],s:cohort[id]}))
  signals(data,radius,hours)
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
