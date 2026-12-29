(()=>{
const $=id=>document.getElementById(id)
const [data,stats]=window.crestStudy
const ids=Object.keys(data)
const pct=n=>(100*n).toFixed(1)+'%'
const interval=a=>a.map(x=>x.toFixed(1)).join(' to ')
const fmt=n=>n.toFixed(2),signed=m=>m>0?'+'+m:String(m)
const names=['CREST level','Δ10 min','Δ30 min'],colors=['#74ece0','#ffbf70','#bc9eff']
const table=(h,rows)=>'<table><thead><tr>'+h.map(x=>'<th>'+x+'</th>').join('')+'</tr></thead><tbody>'+rows.map(row=>'<tr>'+row.map(x=>'<td>'+x+'</td>').join('')+'</tr>').join('')+'</tbody></table>'
let record,caseId,series,rad=3,cursor,local
function summary(){
 rad=+$('cRadius').value
 const lag=$('cLag').value,s=stats.timing[rad][lag][$('cGroup').value]
 if(!s.n){$('cText').textContent='No eligible pairs';$('cCounts').replaceChildren();return}
 const c=s.intervals
 const cards=[['Paired reports',s.n,s.blocks+' time groups'],['Change peaked first',pct(s.earlier/s.n),s.earlier+' earlier · '+s.same+' tied · '+s.later+' later'],['Median level time − Δ time',s.median+' min','95% interval '+interval(c[0])+' min'],['Δ peak before LSR',s.changeBefore+' / '+s.n,'Level peak before LSR '+s.levelBefore+' / '+s.n]]
 $('cCounts').innerHTML=cards.map(([a,b,d])=>'<div>'+a+'<strong>'+b+'</strong><span class="minor">'+d+'</span></div>').join('')
 $('cText').innerHTML='<p>At '+rad+' km, the Δ'+lag+' peak preceded the LSR in <b>'+((s.changeBefore-s.levelBefore)*100/s.n).toFixed(1)+' percentage points</b> more reports than the level peak (95% interval '+interval(c[2].map(v=>v*100))+'). '+s.ties+' pairs had repeated maxima. In '+s.separated+' pairs, even the last peak change preceded the first peak level. '+s.edge+' pairs touched a time boundary.</p><p class="minor">These are retrospective peak times. They do not establish operational warning lead time or detection skill.</p>'
}
function model(){
 const m=stats.impact
 if(!m.n){$('cModel').textContent='Insufficient data for a year-held-out test.';return}
 const b=m.brier
 $('cModel').innerHTML='<p>'+m.positive+' of '+m.n+' reports had a provisional level 3 or 4 impact. Each year was predicted from other years. Lower Brier scores are better. Positive gain favors adding the change.</p>'+table(['Inputs','Brier score','Gain','95% gain interval'],['Level','Level + Δ10','Level + Δ30'].map((n,i)=>[n,b[i].toFixed(5),i?(b[0]-b[i]).toFixed(5):'—',i?m.gainCI[i-1].map(x=>x.toFixed(5)).join(' to '):'—']))+'<p class="minor">Intervals resample grouped held-out scores. A range that includes zero leaves improvement uncertain. The classifier uses unreviewed rule labels. This is not a flood occurrence forecast.</p>'+table(['Year','Reports','Level 3–4','Level','+ Δ10','+ Δ30'],m.folds)
}
function populate(){
 const opt=$('cReport'),day=$('cDay').value
 opt.replaceChildren()
 for(const id of ids){
  const r=data[id]
  if(r.utc.startsWith(day))opt.add(new Option(r.utc.slice(11)+'Z · '+r.place+' · #'+id,id))
 }
 load()
}
function load(){
 caseId=$('cReport').value
 record=data[caseId]||local
 series=record.radii[rad]
 $('caseTitle').textContent=record.place+' · '+record.utc+' UTC · '+rad+' km'
 const r=D.find(d=>d.id===Number(caseId))
 $('caseReport').textContent=r?r.type+' · '+r.county+' · '+(r.note||'No remark'): 'User-specified reference point and time'
 $('cMap').disabled=!r||!series
 $('cMap').onclick=()=>window.openRise(r.id,rad,'usf',record.offset[cursor])
 $('cExport').disabled=!series
 $('casePosition').disabled=!series
 for(const id of ['cPeaks','caseClock','plotBox','cValues'])$(id).replaceChildren()
 if(!series){$('caseQC').textContent='No consistently valid cells for this radius. Try a different radius.';return}
 $('casePosition').max=series.values.length-1
 $('caseQC').textContent=series.count+' of '+series.total+' cells valid throughout. '+(record.uncertain?'The remark flags uncertain timing. ':'')+(series.peak.some(p=>p.edge)?'A maximum touches the window boundary.':'')
 $('cPeaks').innerHTML=table(['Field','Peak','First UTC','Offset (min)','Ties'],series.peak.map((p,j)=>[names[j],fmt(p.value),'<button data-peak="'+p.first+'">'+utc(p.first).slice(11,16)+'</button>',signed(record.offset[p.first]),p.ties]))
 $('cPeaks').querySelectorAll('button').forEach(b=>b.onclick=()=>move(+b.dataset.peak))
 move(record.offset.findLastIndex(n=>n<=0))
}
const utc=i=>new Date(Date.parse(record.start)+600000*i).toISOString().slice(0,16).replace('T',' ')
function point(i,j){
 const p=series.points[series.winner[i][j]]
 return [(32.995-Math.floor(p/400)*.01).toFixed(3),(-89.995+(p%400)*.01).toFixed(3)]
}
function move(i){
 cursor=i
 $('casePosition').value=i
 $('caseClock').textContent=utc(i)+' UTC · '+signed(record.offset[i])+' min relative to reference'
 $('cValues').innerHTML=table(['Field','cfs/smi','Latitude','Longitude'],names.map((n,j)=>[n,fmt(series.values[i][j]),...point(i,j)]))
 const last=series.values.length-1,X=n=>58+n*542/last
 let html='<svg viewBox="0 0 620 415" role="img" aria-label="Aligned CREST level and fixed-cell changes">'
 names.forEach((name,j)=>{
  const vals=series.values.map(v=>v[j]),peak=series.peak[j],high=Math.max(...vals,0),low=Math.min(0,...vals)
  const y=v=>j*127+109-77*(v-low)/(high-low||1)
  html+='<text x="58" y="'+(19+j*127)+'" fill="'+colors[j]+'">'+name+' · '+fmt(vals[i])+'</text>'
  for(const v of new Set([low,0,high]))html+='<path stroke="#283945" d="M58 '+y(v)+'H600"/><text fill="#adc5da" text-anchor="end" font-size="11" x="53" y="'+(y(v)+4)+'">'+Math.round(v)+'</text>'
  html+='<polyline fill="none" stroke-width="2.5" stroke="'+colors[j]+'" points="'+vals.map((v,n)=>X(n)+','+y(v)).join(' ')+'"/><circle cx="'+X(peak.first)+'" cy="'+y(peak.value)+'" r="5" stroke="white" fill="none"/>'
 })
 const x=X(-record.offset[0]/10)
 html+='<path stroke="#ffaa6a" stroke-dasharray="4 4" d="M'+x+' 22V380"/><text x="'+x+'" text-anchor="middle" y="17" fill="#ffaa6a">Ref</text><path stroke="white" d="M'+X(i)+' 23V380"/>'
 for(let n=0;n<=last;n+=6)html+='<text text-anchor="middle" x="'+X(n)+'" y="400" font-size="12" fill="#adc5da">'+utc(n).slice(11)+'</text>'
 $('plotBox').innerHTML=html+'</svg>'
}
$('plotBox').onclick=e=>{
 if(!series)return
 const box=$('plotBox').getBoundingClientRect()
 move(Math.max(0,Math.min(series.values.length-1,Math.round(((e.clientX-box.left)*620/box.width-58)*(series.values.length-1)/542))))
}
$('casePosition').oninput=e=>move(+e.target.value)
$('cExport').onclick=()=>{
 const rows=[['id','referenceUTC','gridUTC','offsetMinutes','radiusKm','validCells','totalCells','field','cfs_per_smi','lat','lon']]
 series.values.forEach((v,i)=>v.forEach((n,j)=>rows.push([caseId,record.utc,utc(i),record.offset[i],rad,series.count,series.total,names[j],n,...point(i,j)])))
 downloadRows(rows,'CREST-'+caseId+'-'+rad+'km.csv')
}
$('cPrint').onclick=()=>window.print()
$('cImport').onchange=async e=>{
 try{
  const item=JSON.parse(await e.target.files[0].text())
  if(!Number.isFinite(Date.parse(item.start))||!item.offset.length||!item.radii)throw Error()
  // Only finite numeric arrays and scalar summaries may reach chart markup.
  function numeric(x){
   if(typeof x==='boolean'||Number.isFinite(x))return true
   return !!x&&typeof x==='object'&&Object.values(x).every(numeric)
  }
  if(!numeric(item.offset)||!numeric(item.radii))throw Error()
  local=item
  if(!$('cDay').querySelector('option[value="local"]'))$('cDay').add(new Option('Local case','local'))
  $('cDay').value='local';$('cDay').onchange()
  $('cError').textContent=''
 }catch{$('cError').textContent='Could not load this case. Use JSON from event_case.py.'}
}
$('cDay').add(new Option('All study dates',''))
for(const d of unique(ids.map(id=>data[id].utc.slice(0,10))))$('cDay').add(new Option(d,d))
$('cDay').onchange=()=>{
 if($('cDay').value!=='local')return populate()
 $('cReport').replaceChildren(new Option(local.place,'local'));load()
}
$('cReport').onchange=load
$('cRadius').onchange=()=>{summary();load()}
$('cLag').onchange=$('cGroup').onchange=summary
summary();model();populate()
})()
