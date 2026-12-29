// Map the reported coordinates directly. The optional grid is a separate aggregation.
const density=(()=>{
 const $=id=>document.getElementById(id)
 const map=L.map('densityMap',{attributionControl:false,zoomSnap:.25,minZoom:4,maxZoom:16,scrollWheelZoom:true,preferCanvas:true})
 const credit=L.control.attribution({prefix:false}).addTo(map)
 credit.addAttribution('US Census · 2023')
 const base=L.geoJSON(localCounties,{interactive:false,style:{fillColor:'#223946',fillOpacity:1,color:'#597485',weight:.9}}).addTo(map)
 const highways=L.geoJSON(localHighways,{interactive:false,style:{color:'#d2c099',weight:1.3,opacity:.65}}).addTo(map)
 function roads(){
  if($('highways').checked&&!$('roads').checked)highways.addTo(map)
  else highways.remove()
 }
 $('highways').onchange=roads
 const tiles=L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:16,attribution:'© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',className:'streetTiles',updateWhenIdle:true})
 $('roads').onchange=()=>{
  roads()
  if($('roads').checked){tiles.addTo(map);base.setStyle({fillOpacity:0,weight:1.2})}
  else{tiles.remove();base.setStyle({fillOpacity:1,weight:.9})}
 }
 L.control.scale({imperial:false}).addTo(map)
 const pane=map.createPane('densityPane')
 pane.style.zIndex=430;pane.style.pointerEvents='none'
 const drawCanvas=L.DomUtil.create('canvas','leaflet-zoom-hide',pane)
 let filtered=[],cells={},rawPoints=[],band=5,peak=1,active,raf
 const home=()=>map.fitBounds(L.latLngBounds(D.map(r=>[r.y,r.x])).pad(.23),{padding:[20,20],animate:false})
 home()
 const cities=[
 [30.69,-88.04,'Mobile'],[30.42,-87.22,'Pensacola'],[30.40,-86.61,'Ft Walton Beach'],[31.15,-88.56,'Lucedale'],[31.51,-87.89,'Jackson'],[31.10,-87.07,'Brewton'],[31.99,-87.29,'Camden'],[31.31,-86.48,'Andalusia'],[31.69,-89.13,'Laurel'],[30.73,-89.14,'Wiggins'],[31.91,-88.31,'Butler'],[30.89,-87.77,'Bay Minette',9],[30.41,-87.68,'Foley',9],[30.63,-87.04,'Milton',9],[31.02,-87.49,'Atmore',9],[31.53,-87.32,'Monroeville',9],[31.69,-88.65,'Waynesboro',9],[30.55,-88.17,'Theodore',10],[30.27,-87.68,'Gulf Shores',10],[30.76,-88.08,'Prichard',10],[30.84,-88.07,'Saraland',10],[30.52,-86.48,'Niceville',10],[30.52,-87.90,'Fairhope',10],[30.60,-87.90,'Daphne',10]]
 const cellKey=(lat,lon)=>[Math.floor((lon+90)*95.32/size.value),Math.floor((33-lat)*111.2/size.value)].join(',')
 function update(records){
  filtered=records
  band=Number($('blurKm').value)
  cells={}
  for(const r of filtered)(cells[cellKey(r.y,r.x)]??=[]).push(r)
  // Normalize once per filter, not independently on each pan or zoom.
  peak=1
  for(const a of records){
   let total=0,dated={}
   for(const b of records){
    const sq=((a.y-b.y)*111.2)**2+((a.x-b.x)*95.32)**2
    if(sq>9*band*band)continue
    const w=Math.exp(-sq/(2*band*band)),day=b.time.slice(0,10)
    if(measure.selectedIndex)total+=w
    else dated[day]=Math.max(dated[day]||0,w)
   }
   peak=Math.max(peak,measure.selectedIndex?total:Object.values(dated).reduce((a,b)=>a+b,0))
  }
  $('heatPeak').textContent='Peak at reports ≈ '+peak.toFixed(1)+' weighted '+(measure.selectedIndex?'reports':'days')
  refresh()
  return cells
 }
 const ramp=[[0,20,54,140,0],[.07,17,93,218,90],[.19,11,190,243,140],[.33,29,236,201,172],[.48,229,237,74,205],[.66,255,146,40,226],[.83,255,57,45,240],[1,255,242,215,255]]
 const lut=Array.from({length:256},(_,i)=>{
  const v=i/255,b=ramp.findIndex(x=>x[0]>=v)||1,p=ramp[b-1],q=ramp[b]
  return p.slice(1).map((x,j)=>Math.round(x+(q[j+1]-x)*(v-p[0])/(q[0]-p[0])))
 })
 function surface(ctx,w,h,kmPixel){
  const sigma=band/kmPixel,step=Math.max(1,Math.min(3,Math.floor(sigma/4))),W=Math.ceil(w/step),H=Math.ceil(h/step)
  const z=new Float32Array(W*H),tmp=new Float32Array(z.length),touched=[]
  const s=sigma/step
  let day=''
  function flush(){for(const i of touched){z[i]+=tmp[i];tmp[i]=0}touched.length=0}
  for(const {p,r} of rawPoints){
   const date=r.time.slice(0,10)
   if(!measure.selectedIndex&&date!==day){flush();day=date}
   const cx=p.x/step-.5,cy=p.y/step-.5
   if(cx< -3*s||cy< -3*s||cx>W+3*s||cy>H+3*s)continue
   const ix=Math.max(0,Math.floor(cx-3*s)),last=Math.min(W-1,Math.ceil(cx+3*s))
   const weights=[]
   for(let x=ix;x<=last;x++)weights.push(Math.exp(-.5*((x-cx)/s)**2))
   for(let y=Math.max(0,Math.floor(cy-3*s));y<=Math.min(H-1,cy+3*s);y++){
    const wy=Math.exp(-.5*((y-cy)/s)**2)
    for(let x=ix;x<=last;x++){
     const i=y*W+x,v=weights[x-ix]*wy
     if(v<.0111)continue
     if(measure.selectedIndex)z[i]+=v
     else if(v>tmp[i]){if(!tmp[i])touched.push(i);tmp[i]=v}
    }
   }
  }
  flush()
  const normal=Math.log1p(peak)
  for(let i=0;i<z.length;i++)z[i]=Math.min(1,Math.log1p(z[i])/normal)
  if($('showHeat').checked){
   const tmpCanvas=document.createElement('canvas');tmpCanvas.width=W;tmpCanvas.height=H
   const c=tmpCanvas.getContext('2d'),img=c.createImageData(W,H)
   for(let i=0;i<z.length;i++)if(z[i])img.data.set(lut[Math.round(255*z[i])],i*4)
   c.putImageData(img,0,0);ctx.drawImage(tmpCanvas,0,0,W*step,H*step)
  }
  if($('showLines').checked){
   ctx.save();ctx.scale(step,step);ctx.lineWidth=.9/step
   for(const collection of d3.contours().size([W,H]).thresholds([.2,.4,.6,.8])(z)){
    ctx.beginPath()
    for(const poly of collection.coordinates)for(const loop of poly){
     loop.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));ctx.closePath()
    }
    ctx.strokeStyle=$('showHeat').checked?'#f3ffff99':['#5ccfff','#4ff5d0','#ffad49','#ff5747'][Math.round(collection.value*5)-1]
    ctx.stroke()
   }
   ctx.restore()
  }
 }
 function paint(){
  const {x:w,y:h}=map.getSize()
  if(!w||!h)return
  const dpr=Math.min(2,devicePixelRatio||1)
  L.DomUtil.setPosition(drawCanvas,map.containerPointToLayerPoint([0,0]))
  drawCanvas.width=w*dpr;drawCanvas.height=h*dpr;drawCanvas.style.width=w+'px';drawCanvas.style.height=h+'px'
  const ctx=drawCanvas.getContext('2d');ctx.scale(dpr,dpr)
  const at=(a,b)=>map.latLngToContainerPoint([a,b])
  rawPoints=filtered.map(r=>({r,p:at(r.y,r.x)})).sort((a,b)=>a.r.time.localeCompare(b.r.time))
  const kmPixel=map.distance(map.containerPointToLatLng([w/2,h/2]),map.containerPointToLatLng([w/2+1,h/2]))/1000
  if($('showHeat').checked||$('showLines').checked)surface(ctx,w,h,kmPixel)
  if($('showGrid').checked)for(const [k,arr] of Object.entries(cells)){
   const [i,j]=k.split(',').map(Number),c=size.value,n=measure.selectedIndex?arr.length:days(arr)
   const a=at(33-j*c/111.2,i*c/95.32-90),b=at(33-(j+1)*c/111.2,(i+1)*c/95.32-90)
   ctx.fillStyle=colors[Math.min(4,Math.floor(Math.log2(n)))]+($('showHeat').checked?'60':'de')
   ctx.strokeStyle=k===cell?'white':'#101f36'
   ctx.fillRect(a.x,a.y,b.x-a.x,b.y-a.y);ctx.strokeRect(a.x,a.y,b.x-a.x,b.y-a.y)
   if(b.x-a.x>24){ctx.fillStyle='white';ctx.font='600 12px Poppins';ctx.textAlign='center';ctx.strokeStyle='#000';ctx.lineWidth=3;ctx.strokeText(n,(a.x+b.x)/2,(a.y+b.y)/2+5);ctx.fillText(n,(a.x+b.x)/2,(a.y+b.y)/2+5);ctx.lineWidth=1}
  }
  if($('showPoints').checked)for(const {p} of rawPoints){
   ctx.beginPath();ctx.arc(p.x,p.y,map.getZoom()>9?4:2.1,0,Math.PI*2)
   ctx.fillStyle='#e3fcff';ctx.strokeStyle='#142236';ctx.fill();ctx.stroke()
  }
  if(active){
   const p=at(active.y,active.x)
   ctx.beginPath();ctx.arc(p.x,p.y,8,0,2*Math.PI);ctx.lineWidth=4;ctx.strokeStyle='#122033';ctx.stroke();ctx.strokeStyle='white';ctx.lineWidth=2;ctx.stroke()
  }
  ctx.fillStyle='#f4f8ff';ctx.strokeStyle='#09131f';ctx.lineWidth=3;ctx.textAlign='center';ctx.font='600 12px Poppins'
  for(const [lat,lon,name,min=0] of cities)if(map.getZoom()>=min){
   const p=at(lat,lon);ctx.strokeText(name,p.x,p.y-7);ctx.fillText(name,p.x,p.y-7)
  }
 }
 function refresh(){cancelAnimationFrame(raf);raf=requestAnimationFrame(()=>{map.invalidateSize({pan:false});paint()})}
 map.on('moveend resize',refresh)
 new ResizeObserver(refresh).observe($('densityMap'))
 function nearest(e){
  let best=15,hit
  for(const {p,r} of rawPoints){const d=p.distanceTo(e.containerPoint);if(d<best){best=d;hit=r}}
  return hit
 }
 map.on('mousemove',e=>{
  const r=nearest(e)
  let sum=0
  const byDay=new Map()
  for(const v of filtered){
   const sq=((e.latlng.lat-v.y)*111.2)**2+((e.latlng.lng-v.x)*95.32)**2
   if(sq>9*band*band)continue
   const weight=Math.exp(-sq/(2*band*band)),d=v.time.slice(0,10)
   if(measure.selectedIndex)sum+=weight
   else byDay.set(d,Math.max(byDay.get(d)||0,weight))
  }
  for(const weight of byDay.values())sum+=weight
  const info=' · '+sum.toFixed(1)+' weighted '+(measure.selectedIndex?'reports':'days')
  if(r)hover.textContent=r.place+' · '+r.y.toFixed(2)+'°N '+(-r.x).toFixed(2)+'°W · '+(cells[cellKey(r.y,r.x)]||[]).length+' reports in cell'+info
  else hover.textContent=e.latlng.lat.toFixed(3)+'°N '+(-e.latlng.lng).toFixed(3)+'°W'+info
 })
 map.on('click',e=>{
  const r=nearest(e),k=cellKey(e.latlng.lat,e.latlng.lng)
  if(!r&&!cells[k])return
  if(r){
   if(cell&&!list.includes(r)){cell=null;draw()}
   const rows=list.slice().reverse()
   const nearby=rows.filter(v=>v.x===r.x&&v.y===r.y)
   reviewExplorer(r,nearby.concat(rows.filter(v=>!nearby.includes(v))))
   return
  }
  cell=k;focused=false;draw()
 })
 $('homeMap').onclick=()=>{home();refresh()}
 for(const id of ['showGrid','showHeat','showLines','showPoints'])$(id).onchange=()=>{legend.hidden=!$('showGrid').checked;$('heatKey').hidden=!$('showHeat').checked&&!$('showLines').checked;refresh()}
 $('blurKm').onchange=()=>update(filtered)
 return {cities,update,refresh,mark:r=>{active=r;refresh()},locate:r=>{map.setView([r.y,r.x],Math.max(map.getZoom(),10),{animate:false});refresh()}}
})()
