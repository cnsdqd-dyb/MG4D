(()=>{
'use strict'
const el=id=>document.getElementById('pt-'+id)
const plot=el('plot'), svg=plot.querySelector('svg'), slider=el('limit'), scene=el('scene'), base=el('base')
const blue='#1764dc', ink='#253348', grey='#64758b', amber='#b86021'
const datasets={n3dv:'N3DV',meetroom:'MeetRoom',panoptic:'CMU Panoptic',motions:'Nine motions'}
const names={flame_steak:'Flame steak',cut_roasted_beef:'Cut roasted beef',cook_spinach:'Cook spinach',sear_steak:'Sear steak',coffee_martini:'Coffee martini',flame_salmon_1:'Flame salmon',discussion:'Discussion',trimming:'Trimming',vrheadset:'VR headset',basketball:'Basketball',boxes:'Boxes',tennis:'Tennis',juggle:'Juggling',softball:'Softball',football:'Football',C:'Wave',G:'Salute',E:'Bow',A:'Turn',B:'Walk',D:'Cheer',F:'Fold arms',H:'Laugh',I:'Praise'}
const budget=el('k')
const mainSets=Object.keys(datasets).slice(0,3),ours=['fast','mg10','mg25','mg50']
const keyFor=(method,k,s)=>method==='MG4D'?(s===2?'fast':'mg'+k):method+k
const digits=k=>k==='ms'?1:['lpips','ssim'].includes(k)?4:2
const fmt=(n,k)=>n.toFixed(digits(k))
const metricUnit=k=>k==='full'||k==='dyn'?' dB':''
const value=q=>fmt(q,metric)+metricUnit(metric)
const mean=a=>a.reduce((x,y)=>x+y,0)/a.length
const sceneIds=ds=>[...new Set(data.filter(r=>ds.includes(r.ds)).map(r=>r.id))]
let data=[],rows=[],front=[],suite=0,metric='full',raf=0,pausedAt=0,drag=null,domain,tableMode=0,tableBudget=0
function parse(text){
 return text.trim().split(/\r?\n/).slice(1).map(line=>{
  const [ds,id,method,k,s,n,region,p,q,ss,lp,images,ms]=line.split(',')
  const key=keyFor(method,k,+s),isOurs=method==='MG4D'
  const name=method==='3DGS2TR'?'3DGS²-TR':method==='NTC'?'3DGStream-NTC†':method==='HiCoM'?'HiCoM†':method
  const label=isOurs?'MG4D · '+(key==='fast'?'Fast':'K'+k):name+' · K'+k
  const r={key,ds,id,method,k,label,ours:isOurs,ms:+ms,full:+p,dyn:+q,ssim:+ss,lpips:+lp}
  if(!names[id]||!datasets[ds]||!Number.isFinite(r.full+r.dyn+r.ssim+r.lpips+r.ms)||!+images||!+n)throw Error('Invalid measurement')
  return r
 })
}
function aggregate(ids){
 const result=[]
 const batch=data.filter(d=>ids.includes(d.id))
 for(const key of new Set(batch.map(r=>r.key))){
  const group=batch.filter(d=>d.key===key)
  if(group.length!==ids.length||new Set(group.map(r=>r.id)).size!==ids.length)continue
  const r={...group[0]}
  for(const f of ['ms','full','dyn','ssim','lpips'])r[f]=mean(group.map(x=>x[f]))
  result.push(r)
 }
 return result
}
function table(){
 const sets=mainSets.map(ds=>aggregate(sceneIds([ds])))
 const k=[25,10,50,0,100][tableBudget]
 const keys=tableBudget===3?ours:['Adam'+k,'HiCoM'+k,'3DGS2TR'+k,'Learn2Splat'+k,'C-AdamW'+k,'NTC'+k,'mg'+k].filter(key=>sets.every(rs=>rs.some(d=>d.key===key)))
 const cols=tableMode?['ssim','lpips']:['full','dyn']
 const header=tableMode?['SSIM ↑','LPIPS ↓']:['Full ↑','Dynamic ↑']
 el('cols').innerHTML='<th>Method</th>'+sets.map((_,i)=>header.map(x=>'<th>'+(i===2?x.replace('Dynamic','Foreground'):x)+'</th>').join('')).join('')
 const cells=keys.map(key=>sets.flatMap(rs=>cols.map(c=>rs.find(d=>d.key===key)?.[c])))
 document.getElementById('numbers').innerHTML=cells.map((row,i)=>{
  const key=keys[i],own=ours.includes(key),title=sets[0].find(x=>x.key===key).label
  const td=row.map((v,j)=>{
   if(v===undefined)return '<td>—</td>'
   const field=cols[j%2],best=field==='lpips'?Math.min:Math.max
   const top=best(...cells.map(a=>a[j]).filter(Number.isFinite))
   const s=fmt(v,field)
   return '<td>'+(v===top?'<strong>'+s+'</strong>':s)+'</td>'
  }).join('')
  return '<tr'+(own&&tableBudget!==3?' class="tint"':'')+'><td>'+(tableBudget===3?title:title.split(' · ')[0])+'</td>'+td+'</tr>'
 }).join('')
}
function select(i){
 suite=i;scene.replaceChildren()
 scene.add(new Option(i?'Nine-scene mean':'15-scene mean','all'))
 for(const ds of i?['motions']:mainSets){
  const group=document.createElement('optgroup');group.label=datasets[ds]
  if(!i)group.append(new Option(datasets[ds]+' mean',ds))
  for(const id of sceneIds([ds]))group.append(new Option(names[id],id))
  scene.append(group)
 }
 base.replaceChildren()
 update(true)
}
function update(reset=false){
 stop()
 const sets=suite?['motions']:mainSets
 const ids=scene.value==='all'?sceneIds(sets):datasets[scene.value]?sceneIds([scene.value]):[scene.value]
 const coverage=aggregate(ids).filter(r=>r.k==='100'&&!r.ours)
 const highOption=budget.querySelector('[value="100"]')
 highOption.disabled=highOption.hidden=!coverage.length||!aggregate(ids).some(r=>r.key==='mg100')
 if(highOption.disabled&&budget.value==='100')budget.value='all'
 const extra=budget.querySelector('[value="long"]')
 extra.disabled=extra.hidden=!coverage.length
 if(!coverage.length&&budget.value==='long')budget.value='all'
 const cross=budget.value==='long'
 const types=new Set(data.filter(r=>ids.includes(r.id)).map(r=>r.ds))
 const roi=types.size>1&&types.has('panoptic')?'Region':types.has('panoptic')||suite?'Foreground':'Dynamic'
 el('roi').textContent=roi+' PSNR ↑'
 el('metric').children[1].textContent=roi
 el('note').textContent=(suite?'Nine motions · 640 × 640, held-out view. ':types.size===3?'N3DV, MeetRoom and CMU Panoptic · Equal weight per scene. ':datasets[[...types][0]]+' · '+(ids.length===1?names[ids[0]]:ids.length+' scenes')+'. ')+(metric==='lpips'?'LPIPS (AlexNet) measures perceptual error. Lower is better. ':metric==='dyn'&&roi==='Region'?'Region PSNR combines dynamic pixels on N3DV and MeetRoom with foreground on Panoptic. ':'')+(budget.value==='all'?'Dashed lines connect baseline budgets.'+(coverage.length?' K = 100 appears only with complete coverage of this selection.':''):cross?'MG4D at K = 25 vs. baselines at K = 100 with complete coverage.':'Shown methods use '+budget.value+' image draws per frame.')+' † Fixed-count adapters.'
 const sign=metric==='lpips'?-1:1
 const all=budget.value==='all',k=all||cross?'25':budget.value
 const previous=rows.find(r=>r.key===base.value)
 rows=aggregate(ids).filter(r=>cross?r.key==='mg25'||(!r.ours&&r.k==='100'):all||(r.k===k&&r.key!=='fast')).map(r=>({...r,q:r[metric],score:sign*r[metric]})).sort((a,b)=>a.ms-b.ms||b.score-a.score)
 const chosen=base.value
 base.replaceChildren()
 for(const r of [...rows].sort((a,b)=>Number(b.ours)-Number(a.ours)||a.label.localeCompare(b.label,undefined,{numeric:true})))base.add(new Option(r.label,r.key))
 const ref=cross?'HiCoM100':'HiCoM'+k
 base.value=[cross&&!chosen.endsWith('100')?ref:chosen,previous?keyFor(previous.method,k,1):'',ref,'mg'+k].find(key=>rows.some(r=>r.key===key))||rows[0].key
 front=[]
 for(const r of rows)if(!front.length||r.score>front.at(-1).score)front.push(r)
 slider.min=Math.ceil(rows[0].ms)
 slider.max=Math.ceil(rows.at(-1).ms/50)*50
 if(reset===true)slider.value=Math.ceil(rows.find(r=>r.key==='mg'+k).ms)
 el('list').innerHTML=rows.map(r=>'<tr'+(r.ours?' class="tint"':'')+'><td>'+r.label+'</td>'+['full','dyn','ssim','lpips','ms'].map(k=>'<td>'+fmt(r[k],k)+'</td>').join('')+'</tr>').join('')
 el('unit').textContent=metricUnit(metric)
 render()
}
function axis(){
 const min=Math.min(...rows.map(r=>r.score)),max=Math.max(...rows.map(r=>r.score))
 const rough=(max-min)/6,order=10**Math.floor(Math.log10(rough||.001))
 const step=order*([1,2,2.5,5,10].find(d=>d*order>=rough)||10)
 const upper=metric==='lpips'?0:metric==='ssim'?1:Infinity
 return {lo:Math.floor(min/step-.22)*step,hi:Math.min(upper,Math.ceil(max/step+.22)*step),step}
}
function stop(){
 pausedAt=0;cancelAnimationFrame(raf);raf=0;el('play').textContent='▶';el('play').title='Sweep time budget';el('play').setAttribute('aria-label','Sweep time budget')
}
const num=(v,p=2)=>v.toFixed(p)
const signed=v=>(v>0?'+':v<0?'−':'')+fmt(Math.abs(v),metric)
function refresh(){
 if(!rows.length||!domain)return
 const limit=+slider.value,best=front.filter(r=>r.ms<=limit).at(-1),other=rows.find(r=>r.key===base.value)
 if(!best||!other)return
 const xx=domain.x(limit)
 el('budget').textContent=limit+' ms'
 svg.querySelector('.pt-limit').setAttribute('transform','translate('+xx+' 0)')
 svg.querySelector('.pt-area').setAttribute('width',Math.max(0,xx-domain.l))
 svg.querySelector('.pt-pick').setAttribute('transform','translate('+best.x+' '+best.y+')')
 el('tip').hidden=true
 if(el('name').textContent===best.label&&el('stats').dataset.state===best.q+'|'+best.ms+'|'+other.key+'|'+metric+'|'+scene.value)return
 el('stats').dataset.state=best.q+'|'+best.ms+'|'+other.key+'|'+metric+'|'+scene.value
 el('name').textContent=best.label;el('name').style.color=best.ours?blue:ink
 el('db').textContent=fmt(best.q,metric);el('ms').textContent=num(best.ms,1)
 el('comp').textContent=value(other.q)+' · '+num(other.ms,1)+' ms'
 const dt=100*(best.ms/other.ms-1)
 el('delta').innerHTML=best===other?'Same measurement':
   '<span>'+signed(best.q-other.q)+(metricUnit(metric)||' '+metric.toUpperCase())+'</span><span>'+num(Math.abs(dt),1)+'% '+(dt<0?'less':'more')+' update time</span>'
}
function render(){
 if(!rows.length)return
 const W=svg.clientWidth,H=svg.clientHeight,small=W<530
 if(!W)return
 const precise=metric==='ssim'||metric==='lpips'
 const l=precise?(small?46:58):(small?30:42),right=W-(small?12:20),top=small?58:51,bottom=H-52
 const {lo,hi,step:dy}=axis()
 const max=+slider.max,shift=+slider.min*.72,span=Math.log(max*1.13/shift),x=v=>l+Math.log(v/shift)/span*(right-l),y=v=>bottom-(v-lo)/(hi-lo)*(bottom-top)
 domain={x,l,right,max,shift,span}
 for(const r of rows){r.x=x(r.ms);r.y=y(r.score)}
 const txt=(x,y,t,c=grey,anchor='start',size=small?11:13,weight=500)=>
  '<text x="'+x+'" y="'+y+'" fill="'+c+'" text-anchor="'+anchor+'" font-size="'+size+'" font-weight="'+weight+'">'+t+'</text>'
 const axisName={dyn:el('roi').textContent.replace('PSNR ↑','PSNR ↑ dB'),full:'Full PSNR ↑ dB',ssim:'SSIM ↑',lpips:'LPIPS ↓'}[metric]
 let s=txt(l,17,W<350?axisName.replace('Foreground','FG').replace('Dynamic','Dyn.').replace(' dB',''):axisName,ink,'start',small?12:14,600)
 s+='<path stroke="'+blue+'" stroke-width="2.5" fill="none" d="M'+(right-121)+' 18h12v-7h12"/>'+txt(right,17,'Pareto frontier',blue,'end',12,600)
 s+='<rect class="pt-area" x="'+l+'" y="'+top+'" height="'+(bottom-top)+'" fill="#f3f8ff"/>'
 for(let q=lo;q<=hi+dy/2;q+=dy){
  const digit=Number((metric==='lpips'?-q:q).toFixed(4))
  s+='<path stroke="#dfe6ef" stroke-dasharray="'+(q===lo?'none':'3 4')+'" d="M'+l+' '+y(q)+'H'+right+'"/>'+txt(l-7,y(q)+4,digit,grey,'end')
 }
 let lastTick=-Infinity
 for(const t of [0,10,25,50,100,200,500,1000,2000,5000,10000,20000]){
  if(t<shift||t>max||x(t)-lastTick<(small?42:56))continue
  s+=txt(x(t),bottom+19,t,grey,'middle')
  lastTick=x(t)
 }
 s+=txt((l+right)/2,H-5,'Update time (ms) · Log scale',grey,'middle',small?11:13)
 s+='<g class="pt-limit"><path d="M0 '+top+'V'+bottom+'" stroke="#5989ca" stroke-width="1.4" stroke-dasharray="4 4"/><path fill="'+blue+'" d="M-5 '+(top-5)+'h10l-5 7Z"/></g>'
 const ref=rows.find(r=>r.key===base.value)?.method
 if(budget.value==='all'){
  const methods=[...new Set(rows.filter(r=>!r.ours).map(r=>r.method))]
  for(const method of methods.sort((a,b)=>Number(a===ref)-Number(b===ref))){
   const active=method===ref
   const series=rows.filter(r=>r.method===method).sort((a,b)=>+a.k-+b.k)
   if(series.length<3)continue
   const points=series.map(r=>r.x+','+r.y).join(' ')
   s+='<polyline data-series="'+method+'" fill="none" pointer-events="none" stroke="'+(active?amber:grey)+'" opacity="'+(active?'.94':small?'.39':'.49')+'" stroke-width="'+(active?'2':'1.35')+'" stroke-dasharray="5 4" stroke-linejoin="round" points="'+points+'"/>'
  }
 }
 s+='<path class="pt-curve" fill="none" stroke="'+blue+'" stroke-width="2.6" stroke-linejoin="round" d="M'+front[0].x+' '+front[0].y+front.slice(1).map(r=>'H'+r.x+'V'+r.y).join('')+'H'+right+'"/>'
 s+='<g class="pt-pick"><circle r="16" fill="#3078ef" opacity=".15"/><circle r="11" fill="none" stroke="'+blue+'" stroke-width="1.6"/></g>'
 const size=small?11:13
 const occupied=rows.map(r=>[r.x-11,r.y-11,r.x+11,r.y+11])
 const overlaps=b=>occupied.some(a=>b[0]<a[2]&&b[2]>a[0]&&b[1]<a[3]&&b[3]>a[1])
 const labels=[],leaders=[]
 const priority=r=>r.ours?4:r.key===base.value?3:r.method===ref?2:front.includes(r)?1:0
 for(const r of [...rows].sort((a,b)=>priority(b)-priority(a))){
  if(budget.value==='all'&&r.k!=='100'&&!priority(r)&&r.k!=='25')continue
  if(small&&rows.length>11&&!priority(r))continue
  const c=r.ours?blue:r.method===ref?amber:ink
  const caption=['all','long'].includes(budget.value)?r.label.replace(' · ',' '):r.label.split(' · ')[0]
  const w=caption.length*size*.56+4
  for(const [dx,dy] of [[0,-23],[0,24],[1,-17],[-1,-17],[1,19],[-1,19],[1,0],[-1,0],[0,-40],[0,42],[1,38],[-1,38],[1,-40],[-1,-40],[0,59],[0,-59],[1,60],[-1,60]]){
   const lx=Math.max(l,Math.min(right-w,r.x+(dx>0?13:dx<0?-13-w:-w/2)))
   const ly=r.y+dy,box=[lx-3,ly-9,lx+w+3,ly+9]
   if(ly>bottom-8||ly<32||overlaps(box))continue
   occupied.push(box)
   if(Math.abs(dy)>26)leaders.push('<path d="M'+r.x+' '+r.y+' L'+Math.max(lx+5,Math.min(lx+w-5,r.x))+' '+ly+'" fill="none" stroke="'+c+'" stroke-width=".85" opacity=".58"/>')
   labels.push('<g stroke="white" stroke-width="4" paint-order="stroke" stroke-linejoin="round">'+txt(lx+w/2,ly+4,caption,c,'middle',size,600)+'</g>')
   break
  }
 }
 s+=leaders.join('')+labels.join('')
 for(const r of [...rows].sort((a,b)=>priority(a)-priority(b))){
  const c=r.ours?blue:r.method===ref?amber:grey
  s+='<g data-id="'+r.key+'" transform="translate('+r.x+' '+r.y+')" tabindex="0" role="button" aria-label="'+r.label+', '+value(r.q)+', '+num(r.ms,1)+' ms. Set budget.">'+
   '<circle class="pt-ring" fill="'+c+'" r="13"/><circle r="11" fill="transparent"/>'+
   (r.ours?'<circle r="7"':'<rect x="-6" y="-6" width="12" height="12" rx="3"')+' stroke="white" stroke-width="2" fill="'+c+'"/></g>'
 }
 svg.innerHTML=s
 for(const g of svg.querySelectorAll('[data-id]')){
  const r=rows.find(d=>d.key===g.dataset.id),tip=el('tip')
  function show(){
   tip.innerHTML='<strong>'+r.label+'</strong><br>'+value(r.q)+' · '+num(r.ms,1)+' ms'
   tip.hidden=false
   tip.style.left=Math.max(0,Math.min(W-tip.offsetWidth,r.x-tip.offsetWidth/2))+'px'
   tip.style.top=(r.y>86?r.y-tip.offsetHeight-15:r.y+15)+'px'
  }
  g.onpointerenter=()=>{if(drag===null&&!raf)show()}
  g.onfocus=show
  g.onblur=g.onpointerleave=()=>tip.hidden=true
  g.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();pick(r);show()}}
 }
 refresh()
}
function pick(r){
 stop();slider.value=Math.ceil(r.ms)
 if(!r.ours){base.value=r.key;render();svg.querySelector('[data-id="'+r.key+'"]').focus({preventScroll:true})}else refresh()
}
function move(e){
 const p=e.clientX-svg.getBoundingClientRect().left
 slider.value=Math.round(domain.shift*Math.exp((p-domain.l)/(domain.right-domain.l)*domain.span))
 refresh()
}
svg.onpointerdown=e=>{
 if(!rows.length||e.button!==0)return
 stop()
 const id=e.target.closest('[data-id]')?.dataset.id
 if(id){pick(rows.find(r=>r.key===id));return}
 drag=e.pointerId;svg.setPointerCapture(drag);move(e)
}
svg.onpointermove=e=>{if(drag===e.pointerId)move(e)}
svg.onlostpointercapture=()=>drag=null
slider.oninput=()=>{stop();refresh()}
scene.onchange=()=>update(true)
budget.onchange=()=>update(true)
base.onchange=()=>{stop();render()}
el('play').onclick=()=>{
 if(raf){stop();pausedAt=+slider.value;el('play').title='Resume time sweep';el('play').setAttribute('aria-label','Resume time sweep');return}
 const resumed=pausedAt?(pausedAt-slider.min)/(slider.max-slider.min):0
 const start=performance.now()-6500*resumed
 function tick(now){
  const frac=Math.max(0,Math.min(1,(now-start)/6500))
  slider.value=Math.round(+slider.min+frac*(slider.max-slider.min));refresh()
  if(frac<1)raf=requestAnimationFrame(tick);else stop()
 }
 el('play').title='Pause time sweep';el('play').textContent='Ⅱ';el('play').setAttribute('aria-label','Pause time sweep')
 raf=requestAnimationFrame(tick)
}

new ResizeObserver(render).observe(plot)
const entrance=new IntersectionObserver(entries=>{
 if(!entries.some(e=>e.isIntersecting))return
 entrance.disconnect()
 plot.classList.add('pt-enter')
 setTimeout(()=>plot.classList.remove('pt-enter'),3200)
},{threshold:.45})
entrance.observe(plot)
async function boot(){
 try{
  const response=await fetch('media/mg4d-scenes.csv?v=cal5')
  if(!response.ok)throw Error(response.status)
  data=parse(await response.text())
  if(sceneIds(mainSets).length!==15||sceneIds(['motions']).length!==9)throw Error('Incomplete data')
  for(const id of Object.keys(names)){
   const a=data.filter(r=>r.id===id)
   const methods=new Set(a.map(r=>r.method))
   if(methods.size!==(a[0].ds==='motions'?10:7)||a.length!==3*methods.size+1)throw Error('Missing method')
   for(const method of methods)if(!['10','25','50'].every(k=>a.some(r=>r.method===method&&r.k===k&&r.key!=='fast')))throw Error('Unpaired results')
   if(new Set(a.map(r=>r.key)).size!==a.length||!ours.every(k=>a.some(r=>r.key===k)))throw Error('Incomplete budgets')
  }
  group(el('set'),['15 scenes','Nine motions'],select)
  group(el('metric'),['Full PSNR','Region','SSIM','LPIPS'],i=>{metric=['full','dyn','ssim','lpips'][i];update()})
  group(el('table'),['PSNR (dB) ↑','SSIM & LPIPS'],i=>{tableMode=i;table()})
  try{
   const extension=await fetch('media/budget100.csv?v=pilot100')
   if(extension.ok){
    const high=parse(await extension.text())
    if(new Set(high.map(r=>r.id+'|'+r.key)).size!==high.length||high.some(r=>r.k!=='100'||!mainSets.includes(r.ds)||!data.some(d=>d.id===r.id&&d.method===r.method&&d.ds===r.ds)))throw Error('Invalid K100 extension')
    data.push(...high)
   }
  }catch(e){console.warn('K100',e)}
  const complete100=aggregate(sceneIds(mainSets)).some(r=>r.key==='mg100')
  if(complete100)ours.push('mg100')
  group(document.getElementById('budgets'),['K = 25','K = 10','K = 50','All MG4D',...(complete100?['K = 100']:[])],i=>{tableBudget=i;table()})
  select(0);table()
  slider.disabled=el('play').disabled=false
 }catch(err){
  console.error(err)
  el('note').textContent='Unable to load measurements. Reload to retry.'
  document.getElementById('numbers').innerHTML='<tr><td colspan="7">Measurements are unavailable.</td></tr>'
 }
}
el('play').disabled=true
boot()
})()
