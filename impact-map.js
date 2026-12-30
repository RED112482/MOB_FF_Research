(()=>{
 const $=id=>document.getElementById(id)
 $('impactMapLab').innerHTML=`
 <style>
 #impactMapLab label{font-size:12px;color:#abc5db}#impactMapLab select{display:block;margin-top:4px;max-width:100%}
 #imCanvas svg{width:revert;max-width:none;height:revert}#imCanvas{height:55vh;min-height:370px;background:#091725;border-radius:12px}
 #imScale{height:12px;border-radius:4px;margin-top:12px}
 #imTicks{display:flex;justify-content:space-between;font-size:12px}
 #imInfo{color:#8eeadd} .imTown{color:white;text-shadow:0 1px 3px black,0 0 4px black;font:12px Poppins,sans-serif;white-space:nowrap}
 </style>
 <h2>Impact map · Median of report peaks</h2>
 <div class="flex" id="imFilters"></div>
 <p id="imInfo"></p><div id="imScale"></div><div id="imTicks"></div>
 <div id="imCanvas"></div>
 <p>Click a square to review its reports. Dashed outlines mark single reports. Blank areas have no matching observations. Each report contributes its largest available grid value within the radius and lookback, including partial records. These associations cannot establish a flood threshold or cause.</p>
 <button id="imExport">Export mapped reports and cell statistics</button>`
 function add(id,label,options,start){
  const l=document.createElement('label'),s=document.createElement('select')
  l.textContent=label;s.id=id
  for(const [value,name] of options)s.add(new Option(name,value))
  if(start!=null)s.value=start
  l.append(s);$('imFilters').append(l)
  return s
 }
 const lev=add('imLevel','Exact impact',impactData[0].map((n,i)=>[i,'L'+i+' · '+n]),3)
 const field=add('imField','Product',Object.entries(fields))
 const year=add('imYear','UTC year',[['','All'],...Array.from(new Set(D.map(r=>r.time.slice(0,4))),y=>[y,y])])
 const month=add('imMonth','UTC month',[['','All'],...'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ').map((n,i)=>[i+1,n])])
 const distances=a=>a.map(n=>[n,n+' km'])
 const radius=add('imRadius','Report radius',distances([1,3,5]),3)
 const windowMin=add('imMin','Lookback',[[180,'3 hours'],[120,'2 hours'],[60,'1 hour'],[30,'30 min'],[0,'LSR time']])
 const size=add('imSize','Map cell',distances([5,10,20,40]),10)
 const source=add('imSource','Labels',[[0,'All current labels'],[1,'Reviewed only']])
 let map,layer
 function render(){
  if(!map){
   map=L.map('imCanvas',{minZoom:5,zoomSnap:.25,maxZoom:13,attributionControl:false})
   L.control.attribution({prefix:false}).addTo(map).addAttribution('US Census · 2023')
   L.geoJSON(localCounties,{interactive:false,style:{fillColor:'#1a3042',fillOpacity:1,color:'#57738b',weight:1}}).addTo(map)
   map.fitBounds(L.latLngBounds(D.map(r=>[r.y,r.x])),{padding:[18,18]})
   layer=L.layerGroup().addTo(map)
   const towns=L.layerGroup().addTo(map)
   function label(){
    towns.clearLayers()
    for(const [y,x,name,min=0] of density.cities)if(map.getZoom()>=min)L.marker([y,x],{interactive:false,icon:L.divIcon({className:'imTown',html:name})}).addTo(towns)
   }
   label();map.on('zoomend',label)
  }
  map.invalidateSize();layer.clearLayers()
  const k=field.value,km=+radius.value,mins=+windowMin.value,d=+size.value
  const groups=new Map(),scale=scales[familyOf(k)],lo=scale[0][0],hi=scale.at(-1)[0]
  const unit=D.find(r=>r.snapshot?.[k]).snapshot[k].unit
  $('imScale').style.background='linear-gradient(to right,'+scale.map(([v,c])=>c+' '+100*(v-lo)/(hi-lo)+'%').join(',')+')'
  $('imTicks').innerHTML=Array.from({length:6},(_,i)=>'<span>'+ +(lo+(hi-lo)*i/5).toFixed(2)+'</span>').join('')
  let total=0,n=0,partial=0
  for(const r of D){
   if(+effectiveImpact(r.id)!==+lev.value||!r.time.startsWith(year.value)||(month.value&&+r.time.slice(5,7)!==+month.value)||(+source.value&&impactStatus(r.id)!=='Reviewed'))continue
   total++
   const s=reviewHour.summary(r,k,km,mins)
   if(!s.n)continue
   n++;if(s.n<s.rows.length)partial++
   const x=Math.floor((r.x+90)*95.32/d),y=Math.floor((33-r.y)*111.2/d),id=x+','+y
   if(!groups.has(id))groups.set(id,{x,y,rows:[]})
   groups.get(id).rows.push({r,v:s.values[0],s})
  }
  $('imInfo').textContent=fields[k]+' ('+unit+') · '+n+' of '+total+' matching reports mapped · '+partial+' with time gaps · '+groups.size+' cells · '+(source.value==='0'?'Includes provisional and auto-filled labels':'Reviewed labels')
  const csv=[['id','UTC','impact','source','field','unit','radiusKm','lookback','peak','minutesBefore','valid','scheduled','cellKm','south','west','median','n','days','min','max',...reviewHour.columns]]
  for(const {x,y,rows} of groups.values()){
   rows.sort((a,b)=>a.v-b.v)
   const m=rows.length,v=(rows[m>>1].v+rows[(m-1)>>1].v)/2,days=new Set(rows.map(a=>a.r.time.slice(0,10))).size
   const south=33-(y+1)*d/111.2,west=x*d/95.32-90
   const box=L.rectangle([[south,west],[south+d/111.2,west+d/95.32]],{color:'#e3f4ff',weight:1,dashArray:m===1?'3 3':null,fillColor:shade(v,scale),fillOpacity:1}).addTo(layer)
   box.bindTooltip('<b>'+v.toFixed(2)+' '+unit+'</b><br>'+m+' reports · '+days+' UTC days<br>Range '+rows[0].v+' – '+rows.at(-1).v)
   box.on('click',()=>reviewHour.open(rows[0].r,rows.map(a=>a.r),{key:k,km,mins}))
   for(const {r,v:peak,s} of rows)csv.push([r.id,r.time,lev.value,impactStatus(r.id),k,unit,km,mins,peak,s.max[0],s.n,s.rows.length,d,south,west,v,m,days,rows[0].v,rows.at(-1).v,...reviewHour.hourValues(s)])
  }
  $('imExport').onclick=()=>downloadRows(csv,'MOB-L'+lev.value+'-'+k+'.csv')
 }
 $('imFilters').onchange=window.renderImpactMap=render
})()
