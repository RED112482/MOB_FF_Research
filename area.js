// Geometry uses the same Web Mercator projection as the drawing. Boundary points count.
const studyArea=(()=>{
 const $=id=>document.getElementById(id), project=([y,x])=>L.CRS.EPSG3857.project(L.latLng(y,x))
 const cross=(a,b,c)=>(b.x-a.x)*(c.y-a.y)-(b.y-a.y)*(c.x-a.x)
 const on=(a,b,p)=>Math.abs(cross(a,b,p))<.0001&&p.x>=Math.min(a.x,b.x)&&p.x<=Math.max(a.x,b.x)&&p.y>=Math.min(a.y,b.y)&&p.y<=Math.max(a.y,b.y)
 function intersects(a,b,c,d){
  return on(a,b,c)||on(a,b,d)||on(c,d,a)||on(c,d,b)||
   (cross(a,b,c)*cross(a,b,d)<0&&cross(c,d,a)*cross(c,d,b)<0)
 }
 function valid(path){
  if(path.length<3)return false
  const pts=path.map(project),n=pts.length
  for(let i=0;i<n;i++){
   const a=pts[i],b=pts[(i+1)%n]
   if(a.distanceTo(b)<.1||Math.abs(cross(a,b,pts[(i+2)%n]))<.0001)return false
   for(let j=i+2;j<n;j++)if(!(i===0&&j===n-1)&&intersects(a,b,pts[j],pts[(j+1)%n]))return false
  }
  return true
 }
 function inside(p,coords){
  let yes=false
  for(let i=0,j=coords.length-1;i<coords.length;j=i++){
   const a=coords[j],b=coords[i]
   if(on(a,b,p))return true
   if((a.y>p.y)!==(b.y>p.y)&&p.x<a.x+(p.y-a.y)*(b.x-a.x)/(b.y-a.y))yes=!yes
  }
  return yes
 }
 let hits=[],map,points,shape,sketch,ring=[],ids=null,draft=null,name='',saved=[],selected,refresh,focus,resetFilters
 const example={name:'Pensacola example',ring:[[30.51502685, -87.32884536], [30.51502685, -87.11193275], [30.36104556, -87.11193275], [30.36104556, -87.32884536]]}
 const storage='MOB-study-areas-1'
 try{saved=JSON.parse(localStorage.getItem(storage)||'[]').filter(s=>typeof s.name==='string'&&valid(s.ring))}catch{saved=[]}
 const panel=$('areaPanel')
 const home=()=>map.fitBounds(D.map(r=>[r.y,r.x]),{padding:[15,15],animate:false})
 function options(){
  const box=$('areaSaved')
  box.replaceChildren(new Option('Saved areas ('+saved.length+')',''),new Option('Pensacola example','pensacola'))
  saved.forEach((item,i)=>box.add(new Option(item.name,i)))
 }
 function init(){
  if(map)return
  map=L.map('areaMap',{zoomSnap:.25,minZoom:4,maxZoom:16,preferCanvas:true,attributionControl:false})
  L.control.attribution({prefix:false}).addTo(map).addAttribution('US Census · 2023')
  const base=L.geoJSON(localCounties,{interactive:false,style:{fillColor:'#213947',fillOpacity:1,color:'#647b8c',weight:1}}).addTo(map)
  const roads=L.geoJSON(localHighways,{interactive:false,style:{color:'#dabe8b',opacity:.7,weight:1.3}}).addTo(map)
  const tiles=L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:16,attribution:'© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',className:'streetTiles'})
  $('areaRoads').onchange=()=>{
   const online=$('areaRoads').checked
   base.setStyle({fillOpacity:online?0:1})
   if(online){roads.remove();tiles.addTo(map)}else{tiles.remove();roads.addTo(map)}
  }
  L.control.scale({imperial:false}).addTo(map)
  shape=L.layerGroup().addTo(map)
  points=L.layerGroup().addTo(map)
  sketch=L.layerGroup().addTo(map)
  home()
  const cityLabels=density.cities.map(([y,x,n,min],i)=>{
   $('areaCity').add(new Option(n,i))
   return [L.marker([y,x],{interactive:false,keyboard:false,icon:L.divIcon({className:'areaTown',iconSize:[130,20],iconAnchor:[65,23],html:n})}),min||7]
  })
  function towns(){for(const [m,z] of cityLabels)if(map.getZoom()>=z)m.addTo(map);else m.remove()}
  map.on('zoomend',towns);towns()
  $('areaCity').onchange=()=>{
   if($('areaCity').value==='')return
   map.setView(density.cities[+$('areaCity').value].slice(0,2),11,{animate:false})
   $('areaCity').value=''
  }
  map.on('click',e=>{
   if(!draft){
    let candidate=null,dist=13
    for(const r of hits){
     const d=map.latLngToContainerPoint([r.y,r.x]).distanceTo(e.containerPoint)
     if(d<dist){dist=d;candidate=r}
    }
    if(candidate)focus(candidate)
    return
   }
   const p=e.latlng
   if(draft.length>=3&&map.latLngToContainerPoint(draft[0]).distanceTo(e.containerPoint)<12){finish();return}
   if(draft.length&&map.latLngToContainerPoint(draft.at(-1)).distanceTo(e.containerPoint)<4)return
   draft.push([p.lat,p.lng]);preview()
  })
  map.on('mousemove',e=>{if(draft?.length)preview([e.latlng.lat,e.latlng.lng])})
  new ResizeObserver(()=>map.invalidateSize({pan:false})).observe($('areaMap'))
  options();mode()
 }
 function preview(cursor){
  sketch.clearLayers()
  const path=cursor?[...draft,cursor]:draft
  const style={color:'#ffd06d',weight:2,interactive:false,fillOpacity:.12}
  if(path.length>1)(path.length>2?L.polygon:L.polyline)(path,style).addTo(sketch)
  draft.forEach((p,i)=>L.circleMarker(p,{...style,radius:i?4:7,fillOpacity:1}).addTo(sketch))
  $('areaFinish').disabled=draft.length<3
  $('areaUndo').disabled=!draft.length
  if(!cursor)$('areaHelp').textContent=draft.length+' points · Click around the area. Click the first point or Finish area to close. Drag to pan. Finishing selects all years and clears other filters.'
 }
 function mode(){
  const busy=!!draft
  for(const k of ['areaFinish','areaCancel','areaUndo'])$(k).hidden=!busy
  for(const k of ['areaDraw','areaExample','areaSaved','areaSave','areaGeo','areaClear'])$(k).disabled=busy||(!ring.length&&['areaSave','areaGeo','areaClear'].includes(k))
  $('areaDraw').textContent=ring.length?'Redraw polygon':'Draw polygon'
  $('areaMap').classList.toggle('drawing',busy)
  if(busy)map.doubleClickZoom.disable()
  else{
   map.doubleClickZoom.enable()
   sketch.clearLayers()
   $('areaHelp').textContent='Wheel or +/− to zoom. Select Draw polygon to outline an area. Bright points match the filters. Select a bright point for radar review.'
  }
 }
 function apply(path,title='',reset=false){
  ring=path;name=title;draft=null
  const coords=ring.map(project)
  ids=ring.length?new Set(D.filter(r=>inside(project([r.y,r.x]),coords)).map(r=>r.id)):null
  $('areaName').value=name
  $('areaMessage').textContent=''
  if(map){
   shape.clearLayers()
   if(ring.length)L.polygon(ring,{color:'#64ffdb',weight:2,fillOpacity:.11,interactive:false}).addTo(shape)
   mode()
  }
  if(reset)resetFilters()
  refresh(null)
 }
 function finish(){
  if(!valid(draft)){$('areaHelp').textContent='The outline crosses itself or has overlapping points. Undo a point and try again.';return}
  apply(draft,'',true)
 }
 $('areaDraw').onclick=()=>{draft=[];mode();preview()}
 $('areaUndo').onclick=()=>{draft.pop();preview()}
 $('areaFinish').onclick=finish
 $('areaCancel').onclick=()=>{draft=null;mode()}
 $('areaClear').onclick=()=>apply([])
 $('areaHome').onclick=home
 $('areaAll').onclick=()=>{resetFilters();refresh(null)}
 $('areaSave').onclick=()=>{
  const title=$('areaName').value.trim()
  if(!title||title===example.name||saved.some(s=>s.name===title)){$('areaMessage').textContent='Enter a new, unique area name.';return}
  const next=[...saved,{name:title,ring}]
  try{localStorage.setItem(storage,JSON.stringify(next))}catch{$('areaMessage').textContent='Browser storage unavailable. Export GeoJSON instead.';return}
  saved=next;name=title;options();refresh();$('areaMessage').textContent='Saved in this browser.'
 }
 $('areaExample').onclick=()=>{$('areaSaved').value='pensacola';$('areaSaved').onchange()}
 $('areaSaved').onchange=()=>{
  const s=$('areaSaved').value==='pensacola'?example:saved[$('areaSaved').value]
  if(!s)return
  apply(s.ring,s.name,true)
  map.fitBounds(ring,{padding:[24,24],maxZoom:15,animate:false})
  $('areaSaved').value=''
 }
 $('areaGeo').onclick=()=>{
  const feature=L.polygon(ring).toGeoJSON(8)
  feature.properties={name:name||'Study area'}
  const a=document.createElement('a')
  a.href=URL.createObjectURL(new Blob([JSON.stringify(feature)],{type:'application/geo+json'}))
  a.download='MOB-study-area.geojson';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)
 }
 function highlight(r){
  selected=r
  if(!map)return
  if(map.activeReport)map.activeReport.remove()
  if(r)map.activeReport=L.circleMarker([r.y,r.x],{radius:8,weight:3,color:'#fff',fill:false,interactive:false}).addTo(map)
 }
 function draw(rows){
  $('areaTag').textContent=' · '+(ids?(name||'Drawn area')+' · '+rows.length+' of '+ids.size+' reports':'All locations')
  if(!panel.open)return
  init();map.invalidateSize({pan:false})
  points.clearLayers()
  hits=rows
  const subset=new Set(rows)
  for(const r of D){
   const hit=subset.has(r)
   L.circleMarker([r.y,r.x],{radius:hit?4:2,weight:1,color:hit?'#062733':'#52647d',fillColor:hit?'#68f5db':'#627386',fillOpacity:hit?.9:.35,interactive:false,bubblingMouseEvents:true}).addTo(points)
  }
  highlight(selected)
 }
 panel.ontoggle=()=>{if(panel.open)refresh()}
 return {connect:(render,select,reset)=>{refresh=render;focus=select;resetFilters=reset},matches:r=>!ids||ids.has(r.id),draw,highlight,clear:()=>apply([]),get title(){return name||(ids?'Drawn area':'All locations')}}
})()
