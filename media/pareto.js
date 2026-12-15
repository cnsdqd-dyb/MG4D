(()=>{
'use strict'
const el=id=>document.getElementById('pt-'+id)
const plot=el('plot'), svg=plot.querySelector('svg'), slider=el('limit'), scene=el('scene'), base=el('base')
const blue='#1764dc', ink='#253348', grey='#64758b', amber='#b86021'
const suites=[
 {path:'updates.csv',scenes:{all:'Two-scene mean',juggle:'Juggling',football:'Football'},
  labels:{mg10:'MG4D · K10',mg25:'MG4D · K25',mg50:'MG4D · K50',fast:'MG4D · Fast',adam:'Adam · K25',hicom:'HiCoM · K25'},
  ref:'hicom',note:'CMU Panoptic · Juggling and Football · 149 frames each · Original two-level update. Fast uses K = 10 every other frame, including predictions in the mean. All other settings fit every frame.'},
 {path:'lab/wall/meta.json',scenes:{all:'Nine-scene mean',C:'Wave',G:'Salute',E:'Bow',A:'Turn',B:'Walk',D:'Cheer',F:'Fold arms',H:'Laugh',I:'Praise'},
  labels:{mg:'MG4D',hi:'HiCoM',tr:'3DGS²-TR',l2s:'Learn2Splat',ntc:'NTC',adamR:'Adam',warm:'Warm Adam',lbfgs:'L-BFGS'},
  ref:'adamR',note:'Nine motion sequences · K = 25 training views per frame · Joint solver. Timings include the first update. The mean weights all nine scenes equally.'}
]
let pausedAt=0,suite=0,metric='fg',rows=[],front=[],ticket=0,raf=0,domain,drag=null
const avg=a=>a.reduce((s,x)=>s+x,0)/a.length
function csv(text){
 const lines=text.trim().split(/\r?\n/),head=lines.shift().split(','),out={}
 for(const line of lines){
  const a=line.split(','),get=k=>a[head.indexOf(k)]
  const d=out[get('scene')]??={}
  d[get('method')]={ms:+get('ms_mean'),full:+get('full_psnr_db'),fg:+get('fg_psnr_db')}
 }
 return out
}
function stop(){
 pausedAt=0;cancelAnimationFrame(raf);raf=0;el('play').textContent='▶';el('play').title='Sweep time budget';el('play').setAttribute('aria-label','Sweep time budget')
}
async function select(i){
 const id=++ticket,s=suites[i]
 stop();suite=i;scene.replaceChildren();base.replaceChildren()
 for(const [k,v] of Object.entries(s.scenes))scene.add(new Option(v,k))
 for(const [k,v] of Object.entries(s.labels))base.add(new Option(v,k))
 base.value=s.ref
 slider.disabled=el('play').disabled=scene.disabled=base.disabled=true
 rows=[];svg.replaceChildren();el('tip').hidden=true;el('body').style.opacity='.54'
 try{
  if(!s.data){
   const r=await fetch('media/'+s.path)
   if(!r.ok)throw Error(r.status)
   s.data=i?await r.json():csv(await r.text())
  }
  if(ticket!==id)return
  el('note').textContent=s.note+' Mean update times on an RTX 4090 exclude loading, evaluation and display.'
  update()
  slider.disabled=el('play').disabled=scene.disabled=base.disabled=false
 }catch(err){
  if(ticket===id)el('note').textContent='Unable to load measurements. Select the benchmark to retry.'
 }finally{if(ticket===id)el('body').style.opacity=''}
}
function update(){
 stop()
 const s=suites[suite]
 if(!s.data)return
 const ids=scene.value==='all'?Object.keys(s.scenes).slice(1):[scene.value]
 rows=Object.entries(s.labels).map(([key,label])=>{
  const a=ids.map(k=>s.data[k][key])
  const ms=avg(a.map(d=>Array.isArray(d.ms)?avg(d.ms):d.ms)),q=avg(a.map(d=>d[metric]))
  if(!Number.isFinite(q+ms))throw Error(key)
  return {key,label,ms,q,ours:key.startsWith('mg')||key==='fast'}
 }).sort((a,b)=>a.ms-b.ms||b.q-a.q)
 front=[]
 for(const r of rows)if(!front.length||r.q>front.at(-1).q)front.push(r)
 slider.min=Math.ceil(rows[0].ms)
 slider.max=Math.ceil(rows.at(-1).ms/50)*50
 render()
}
const num=(v,p=2)=>v.toFixed(p)
const signed=v=>(v>0?'+':v<0?'−':'')+num(Math.abs(v))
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
 el('db').textContent=num(best.q);el('ms').textContent=num(best.ms,1)
 el('comp').textContent=num(other.q)+' dB · '+num(other.ms,1)+' ms'
 const dt=100*(best.ms/other.ms-1)
 el('delta').innerHTML=best===other?'Same measurement':
   '<span>'+signed(best.q-other.q)+' dB</span><span>'+num(Math.abs(dt),1)+'% '+(dt<0?'less':'more')+' update time</span>'
}
function render(){
 if(!rows.length)return
 const W=svg.clientWidth,H=svg.clientHeight,small=W<530
 if(!W)return
 const l=small?30:42,right=W-(small?12:20),top=41,bottom=H-52
 const lo=2*Math.floor((Math.min(...rows.map(r=>r.q))-.55)/2)
 const hi=2*Math.ceil((Math.max(...rows.map(r=>r.q))+.55)/2)
 const max=+slider.max,x=v=>l+v/max*(right-l),y=v=>bottom-(v-lo)/(hi-lo)*(bottom-top)
 domain={x,l,right,max}
 for(const r of rows){r.x=x(r.ms);r.y=y(r.q)}
 const txt=(x,y,t,c=grey,anchor='start',size=small?11:13,weight=500)=>
  '<text x="'+x+'" y="'+y+'" fill="'+c+'" text-anchor="'+anchor+'" font-size="'+size+'" font-weight="'+weight+'">'+t+'</text>'
 let s=txt(l,17,(metric==='fg'?'Foreground':'Full-image')+' PSNR ↑ dB',ink,'start',small?12:14,600)
 s+='<path stroke="'+blue+'" stroke-width="2.5" fill="none" d="M'+(right-121)+' 18h12v-7h12"/>'+txt(right,17,'Pareto frontier',blue,'end',12,600)
 s+='<rect class="pt-area" x="'+l+'" y="'+top+'" height="'+(bottom-top)+'" fill="#f3f8ff"/>'
 const dy=hi-lo>14?4:2
 for(let q=lo;q<=hi;q+=dy){
  s+='<path stroke="#dfe6ef" stroke-dasharray="'+(q===lo?'none':'3 4')+'" d="M'+l+' '+y(q)+'H'+right+'"/>'+txt(l-9,y(q)+4,q,grey,'end')
 }
 const step=Math.ceil(max/(small?5:8)/50)*50
 for(let t=0;t<=max;t+=step)s+=txt(x(t),bottom+19,t,grey,'middle')
 s+=txt((l+right)/2,H-5,'Mean update time (ms)  ·  Faster to the left',grey,'middle',small?11:13)
 s+='<g class="pt-limit"><path d="M0 '+top+'V'+bottom+'" stroke="#5989ca" stroke-width="1.4" stroke-dasharray="4 4"/><path fill="'+blue+'" d="M-5 '+(top-5)+'h10l-5 7Z"/></g>'
 s+='<path class="pt-curve" fill="none" stroke="'+blue+'" stroke-width="2.6" stroke-linejoin="round" d="M'+front[0].x+' '+front[0].y+front.slice(1).map(r=>'H'+r.x+'V'+r.y).join('')+'H'+right+'"/>'
 s+='<g class="pt-pick"><circle r="16" fill="#3078ef" opacity=".15"/><circle r="11" fill="none" stroke="'+blue+'" stroke-width="1.6"/></g>'
 const size=small?11:13
 const occupied=rows.map(r=>[r.x-11,r.y-11,r.x+11,r.y+11])
 const overlaps=b=>occupied.some(a=>b[0]<a[2]&&b[2]>a[0]&&b[1]<a[3]&&b[3]>a[1])
 const labels=[]
 for(const r of [...rows].sort((a,b)=>Number(b.ours)-Number(a.ours))){
  const c=r.ours?blue:r.key===base.value?amber:ink
  const caption=r.label.replace('MG4D · ','MG4D ').replace(' · K25','')
  const w=caption.length*size*.59+5
  for(const [dx,dy] of [[0,-23],[0,24],[1,-17],[-1,-17],[1,19],[-1,19],[1,0],[-1,0],[0,-40],[0,42]]){
   const lx=Math.max(l,Math.min(right-w,r.x+(dx>0?13:dx<0?-13-w:-w/2)))
   const ly=r.y+dy,box=[lx-3,ly-9,lx+w+3,ly+9]
   if(ly>bottom-8||ly<top+2||overlaps(box))continue
   occupied.push(box)
   labels.push('<g stroke="white" stroke-width="4" paint-order="stroke" stroke-linejoin="round">'+txt(lx+w/2,ly+4,caption,c,'middle',size,600)+'</g>')
   break
  }
 }
 s+=labels.join('')
 for(const r of rows){
  const c=r.ours?blue:r.key===base.value?amber:grey
  s+='<g data-id="'+r.key+'" transform="translate('+r.x+' '+r.y+')" tabindex="0" role="button" aria-label="'+r.label+', '+num(r.q)+' dB, '+num(r.ms,1)+' ms. Set budget.">'+
   '<circle class="pt-ring" fill="'+c+'" r="13"/><circle r="11" fill="transparent"/>'+
   (r.ours?'<circle r="7"':'<rect x="-6" y="-6" width="12" height="12" rx="3"')+' stroke="white" stroke-width="2" fill="'+c+'"/></g>'
 }
 svg.innerHTML=s
 for(const g of svg.querySelectorAll('[data-id]')){
  const r=rows.find(d=>d.key===g.dataset.id),tip=el('tip')
  function show(){
   tip.innerHTML='<strong>'+r.label+'</strong><br>'+num(r.q)+' dB · '+num(r.ms,1)+' ms'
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
 if(!front.includes(r)){base.value=r.key;render();svg.querySelector('[data-id="'+r.key+'"]').focus({preventScroll:true})}else refresh()
}
function move(e){
 const p=e.clientX-svg.getBoundingClientRect().left
 slider.value=Math.round((p-domain.l)/(domain.right-domain.l)*domain.max)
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
scene.onchange=update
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
group(el('set'),['Step budgets','Nine motions'],select)
group(el('metric'),['Foreground','Full image'],i=>{metric=i?'full':'fg';update()})
new ResizeObserver(render).observe(plot)
const entrance=new IntersectionObserver(entries=>{
 if(!entries.some(e=>e.isIntersecting))return
 entrance.disconnect()
 plot.classList.add('pt-enter')
 setTimeout(()=>plot.classList.remove('pt-enter'),3200)
},{threshold:.45})
entrance.observe(plot)
select(0)
})()
