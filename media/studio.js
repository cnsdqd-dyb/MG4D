(()=>{
'use strict'
const grid=document.getElementById('studio-grid')
const scenes=[
 ['dance','Fan dance'],['gym','Gymnastics'],['vr','Virtual reality'],['flower','FlowerDance']
]
const reduce=matchMedia('(prefers-reduced-motion: reduce)')
const modal=document.createElement('dialog')
grid.after(modal)
const icons={
 left:'M15 5l-7 7 7 7',right:'M9 5l7 7-7 7',
 zoom:'M4 9V4h5 M15 4h5v5 M20 15v5h-5 M9 20H4v-5',
 close:'M5 5l14 14 M5 19L19 5',
 pause:'M7 5h2v14H7z M15 5h2v14h-2z',play:'M6 4l13 8-13 8z'
}
function icon(name){
 return '<svg aria-hidden="true" viewBox="0 0 24 24" fill="'+(['pause','play'].includes(name)?'currentColor':'none')+'" stroke="currentColor" stroke-linejoin="round" stroke-linecap="round" stroke-width="2"><path d="'+icons[name]+'"/></svg>'
}
const syncAll=[]
const visibility=()=>syncAll.forEach(f=>f())
document.addEventListener('visibilitychange',visibility)
for(const [key,name] of scenes){
 const vr=key==='vr',flower=key==='flower',orbit=vr||flower
 const cols=flower?6:vr?4:3,width=orbit?512:768,height=orbit?512:432
 const rate=vr?15:25,count=orbit?50:100,hold=flower?null:vr?15:6
 // VirtualLife's extra view at 84° sits between the 72° and 96° training views.
 const order=vr?[0,1,2,3,15,4,5,6,7,8,9,10,11,12,13,14]:Array.from({length:flower?24:12},(_,i)=>i)
 const card=document.createElement('article')
 card.dataset.clip=key
 card.innerHTML='<div class="st-head"><h3>'+name+'</h3><small>'+(vr?'VirtualLife':flower?'UVG-GS':'SJTU')+'</small></div>'+
 '<div class="st-view" tabindex="0" role="group" aria-label="'+name+'. Drag or use arrow keys to change view. Space toggles playback.">'+
 '<canvas width="'+width+'" height="'+height+'"></canvas><img alt="MG4D reconstruction of '+name+'" loading="lazy" src="media/studio/'+key+'.webp">'+
 '<span class="st-status" hidden>Loading views…</span><button class="st-zoom" aria-label="Enlarge '+name+'">'+icon('zoom')+'</button></div>'+
 '<div class="st-line"><div class="st-modes" role="group" aria-label="'+name+' camera mode"><button>Auto</button><button>Fixed</button>'+(hold===null?'':'<button>Held-out view</button>')+'</div>'+
 '<div class="st-cam"><button aria-label="Previous view of '+name+'">'+icon('left')+'</button><span class="st-pos"></span><button aria-label="Next view of '+name+'">'+icon('right')+'</button></div></div>'+
 '<div class="st-row"><button class="st-play"></button><input type="range" min="0" max="'+(count-1)+'" value="0" aria-label="'+name+' replay frame"><span class="st-frame">Frame 1</span></div>'
 grid.append(card)
 const q=s=>card.querySelector(s),view=q('.st-view'),zoom=q('.st-zoom'),time=q('input'),play=q('.st-play')
 const [prev,next]=card.querySelectorAll('.st-cam button'),modes=card.querySelectorAll('.st-modes button')
 const cv=q('canvas'),ctx=cv.getContext('2d',{alpha:false}),pos=q('.st-pos'),note=q('.st-status'),img=q('img'),frame=q('.st-frame')
 const v=document.createElement('video')
 v.preload='none';v.loop=v.muted=v.defaultMuted=v.playsInline=true
 let mode=0,paused=reduce.matches,index=orbit?0:6,direction=1,last=-1,inside=false,active=false,clock=0,handle=0,drag=null,target=null
 function paint(){
  if(v.readyState<2||v.seeking||target!==null)return
  if(v.videoWidth!==cols*width||v.videoHeight!==4*height){note.textContent='Unexpected video size';note.hidden=false;return}
  const n=Math.min(count-1,Math.floor(v.currentTime*rate+.001)),j=order[index],stamp=n*16+j
  if(last===stamp)return
  last=stamp
  ctx.drawImage(v,(j%cols)*width,Math.floor(j/cols)*height,width,height,0,0,width,height)
  frame.textContent='Frame '+(n+1)
  time.value=n
  time.setAttribute('aria-valuetext','Frame '+(n+1)+' of '+count)
  note.hidden=img.hidden=true
  card.dataset.ready='yes'
 }
 function select(x){
  index=orbit?(x%order.length+order.length)%order.length:Math.max(0,Math.min(order.length-1,x))
  pos.textContent=flower?(order[index]*15)+'°':vr?(order[index]===15?84:order[index]*24)+'°':'View '+(order[index]+1)
  prev.disabled=!orbit&&index===0
  next.disabled=!orbit&&index===order.length-1
  paint()
 }
 function tick(ts){
  handle=0
  if(!active||paused)return
  if(mode===0&&!drag&&v.readyState>=2&&!v.seeking&&ts-clock>(flower?166:vr?205:306)){
   if(!orbit&&(index===0||index===11))direction=index===0?1:-1
   select(index+direction)
   clock=ts
  }
  paint()
  handle=requestAnimationFrame(tick)
 }
 function load(){
  if(v.src)return
  v.preload='auto'
  v.src='media/studio/'+key+'.mp4'
  v.load()
 }
 function sync(){
  active=!document.hidden&&(modal.open?modal.contains(card):inside)
  const action=paused?'Play':'Pause'
  if(play.title!==action){
   play.title=action
   play.setAttribute('aria-label',action+' '+name)
   play.innerHTML=icon(action.toLowerCase())
  }
  modes.forEach((b,i)=>b.setAttribute('aria-pressed',i===mode))
  if(active)load()
  if(!active||paused){v.pause();paint();return}
  if(v.paused)v.play().catch(e=>{if(e.name==='NotAllowedError'){paused=true;sync()}})
  if(!handle){clock=performance.now();handle=requestAnimationFrame(tick)}
 }
 function fixed(x){
  if(mode!==1){mode=1;sync()}
  select(x)
 }
 modes.forEach((b,i)=>b.onclick=()=>{
  mode=i
  if(i===2)select(order.indexOf(hold))
  clock=performance.now()
  sync()
 })
 prev.onclick=()=>fixed(index-1)
 next.onclick=()=>fixed(index+1)
 play.onclick=()=>{paused=!paused;sync()}
 function seek(){
  if(target===null||!v.readyState)return
  v.currentTime=(target+.15)/rate
  target=null
 }
 time.oninput=()=>{
  target=+time.value
  paused=true
  load();sync();seek()
 }
 view.onpointerdown=e=>{
  if(!e.isPrimary||e.button!==0||e.target.closest('button'))return
  drag={x:e.clientX,start:index}
  view.setPointerCapture(e.pointerId)
 }
 view.onpointermove=e=>{
  if(!drag)return
  const x=drag.start-Math.round((e.clientX-drag.x)*order.length/view.clientWidth)
  if(x!==index)fixed(x)
 }
 view.onpointercancel=view.onlostpointercapture=view.onpointerup=()=>{drag=null}
 view.onkeydown=e=>{
  if(e.target!==view)return
  if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();fixed(index+(e.key==='ArrowLeft'?-1:1))}
  if(e.key===' '){e.preventDefault();play.click()}
 }
 zoom.onclick=()=>{
  if(modal.open){modal.close();return}
  const slot=document.createElement('div')
  slot.style.height=card.offsetHeight+'px'
  card.replaceWith(slot)
  modal.append(card)
  modal.setAttribute('aria-label',name)
  card.classList.add('st-open')
  zoom.innerHTML=icon('close')
  zoom.setAttribute('aria-label','Close '+name)
  modal.onclose=()=>{
   slot.replaceWith(card)
   card.classList.remove('st-open')
   zoom.innerHTML=icon('zoom')
   zoom.setAttribute('aria-label','Enlarge '+name)
   zoom.focus({preventScroll:true})
   visibility()
  }
  modal.showModal()
  visibility()
 }
 v.onloadedmetadata=seek
 v.onloadeddata=v.onseeked=()=>{clock=performance.now();last=-1;paint()}
 v.onerror=()=>{note.textContent='Playback unavailable';note.hidden=false}
 v.onwaiting=()=>{if(!img.hidden)note.hidden=false}
 reduce.addEventListener('change',e=>{if(e.matches){paused=true;sync()}})
 syncAll.push(sync)
 new IntersectionObserver(([e])=>{inside=e.isIntersecting;sync()}).observe(card)
 if(!navigator.connection?.saveData)new IntersectionObserver(([e],io)=>{if(e.isIntersecting){load();io.disconnect()}},{rootMargin:'700px'}).observe(card)
 select(index);sync()
}
})()
