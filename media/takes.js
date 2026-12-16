(()=>{
'use strict'
const setup=[
 ['softball','Sports replay','Softball',['Orbit','Freeze & orbit','Fixed view'],15],
 ['boxes','Camera blocking','Boxes',['Cut between views','Left','Front','Right'],23],
 ['juggle','Performer capture','Juggling',['Orbit','Front','Profile','Back'],20],
 ['basketball','Spatial video','Basketball',['Stereo pair','Left eye','Right eye','Anaglyph'],4]
]
const mod=(x,n)=>(x%n+n)%n
const root=document.getElementById('takes')
const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
for(const [key,title,scene,labels,base] of setup){
 const stereo=key==='basketball',court=key==='softball',set=key==='boxes'
 const wrap=document.createElement('article')
 wrap.dataset.take=key
 const last=court?64:74
 wrap.innerHTML='<div class="tk-head"><h3>'+title+'</h3><small>'+scene+'</small></div>'+
  '<div class="tk-view" tabindex="0" role="group" aria-label="'+scene+' camera. Drag or use the arrow keys. Space pauses playback.">'+
  '<canvas width="480" height="480"></canvas><img loading="lazy" alt="'+scene+' reconstructed with MG4D" src="media/takes/'+key+'.webp"><span class="tk-note">Loading views…</span><div class="tk-controls"><button class="tk-prev" aria-label="Previous camera for '+scene+'">‹</button><span class="tk-angle"></span><button class="tk-next" aria-label="Next camera for '+scene+'">›</button></div><button class="tk-full" aria-label="Toggle fullscreen">⛶</button></div>'+
  '<div class="tk-mode"></div><div class="tk-row"><button class="tk-play" aria-label="Pause">Ⅱ</button><input type="range" min="0" max="'+last+'" value="0" aria-label="'+scene+' replay time"><output>Frame 1</output></div>'
 root.append(wrap)
 const q=x=>wrap.querySelector(x),cv=q('canvas'),view=q('.tk-view'),play=q('.tk-play'),time=q('input'),note=q('.tk-note'),poster=q('img'),angle=q('.tk-angle')
 const ctx=cv.getContext('2d',{alpha:false,willReadFrequently:stereo})
 const v=document.createElement('video')
 v.preload='none';v.muted=true;v.defaultMuted=true;v.loop=true;v.playsInline=true
 let active=false,mode=0,paused=reduced,pos=base,frame=0,previous=0,handle=0,drag=null,prior=-1
 function camera(i){
  const j=stereo?Math.max(0,Math.min(11,Math.round(i))):mod(Math.round(i),24)
  if(j!==pos){pos=j;prior=-1}
 }
 const tile=(j,left=0)=>ctx.drawImage(v,(j%6)*480,Math.floor(j/6)*480,480,480,left,0,480,480)
 function paint(){
  if(v.readyState<2||!v.videoWidth||v.seeking)return
  if(v.videoWidth!==2880||v.videoHeight!==1920){note.textContent='Unexpected view size';return}
  frame=Math.min(last,Math.floor(v.currentTime*15+.001))
  if(set&&mode===0&&!drag)camera([18,base,3][Math.floor(frame/25)])
  const id=frame*200+mode*30+pos
  if(prior===id)return
  prior=id
  const w=stereo&&mode===0?960:480
  if(cv.width!==w)cv.width=w
  if(!stereo)tile(pos)
  else if(mode===0){tile(pos*2);tile(pos*2+1,480)}
  else if(mode===3){
   tile(pos*2)
   const left=ctx.getImageData(0,0,480,480)
   tile(pos*2+1)
   const right=ctx.getImageData(0,0,480,480)
   for(let k=0;k<left.data.length;k+=4)right.data[k]=left.data[k]
   ctx.putImageData(right,0,0)
  }else tile(pos*2+(mode===2?1:0))
  time.value=frame
  q('.tk-prev').disabled=stereo&&pos===0
  q('.tk-next').disabled=stereo&&pos===11
  q('output').textContent='Frame '+(frame*2+1)
  angle.textContent=stereo?(mode===0?'L + R  ·  ':'')+((pos-5.5)*5)+'°':mod((pos-base)*15,360)+'°'
  note.hidden=poster.hidden=true
  wrap.dataset.loaded='true'
 }
 function running(){return active&&(!paused||(court&&mode===1))}
 function tick(ts){
  if(!running()){handle=0;return}
  const rotating=(!set&&!stereo&&mode===0)||(court&&mode===1)
  if(rotating&&!drag&&v.readyState>=2&&!v.seeking&&ts-previous>235){camera(pos+1);previous=ts}
  paint()
  handle=requestAnimationFrame(tick)
 }
 function load(){
  if(v.src)return
  v.preload='auto'
  v.src='media/takes/'+key+'.mp4'
  v.load()
 }
 function sync(){
  play.textContent=paused?'▶':'Ⅱ'
  play.setAttribute('aria-label',(paused?'Play ':'Pause ')+scene)
  for(const [i,button]of [...q('.tk-mode').children].entries())button.setAttribute('aria-pressed',i===mode)
  if(!active||paused)v.pause()
  else {load();v.play().catch(e=>{if(e.name==='NotAllowedError'){paused=true;sync()}})}
  if(running()&&!handle){previous=performance.now();handle=requestAnimationFrame(tick)}
  paint()
 }
 function toggle(){
   paused=!paused
   if(court&&mode===1&&!paused)mode=0
   sync()
 }
 function select(i){
  mode=i;prior=-1;previous=performance.now()
  if(court){
    if(i===1)paused=true
    if(i===2)camera(base)
  }else if(set){
    if(i)camera([base,18,23,3][i])
  }else if(!stereo){
    if(i)camera(base+[0,0,6,12][i])
  }
  sync()
 }
 labels.forEach((s,i)=>{const b=document.createElement('button');b.textContent=s;b.onclick=()=>select(i);q('.tk-mode').append(b)})
 play.onclick=toggle
 time.oninput=()=>{load();paused=true;if(court&&mode===1)mode=0;v.currentTime=(+time.value+.2)/15;prior=-1;sync()}
 function manual(i){
   if(!stereo)mode=-1
   camera(i);sync()
 }
 q('.tk-prev').onclick=()=>manual(pos-1)
 q('.tk-next').onclick=()=>manual(pos+1)
 view.onpointerdown=e=>{
  if(!e.isPrimary||e.button!==0||e.target.closest('button'))return
  drag={x:e.clientX,p:pos};view.setPointerCapture(e.pointerId)
 }
 view.onpointermove=e=>{if(drag){
  const target=Math.round(drag.p-(e.clientX-drag.x)*(stereo?12:24)/view.clientWidth)
  if(target!==pos)manual(target)
 }}
 view.onpointercancel=view.onlostpointercapture=view.onpointerup=()=>{drag=null}
 view.onkeydown=e=>{
  if(e.target!==view)return
  if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();manual(pos+(e.key==='ArrowLeft'?-1:1))}
  if(e.key===' '){e.preventDefault();toggle()}
 }
 if(!document.fullscreenEnabled)q('.tk-full').hidden=true
 q('.tk-full').onclick=()=>{
  if(document.fullscreenElement)document.exitFullscreen()
  else if(view.requestFullscreen)view.requestFullscreen().catch(()=>{})
 }
 v.onloadeddata=v.onseeked=()=>{prior=-1;paint()}
 v.onerror=()=>{note.hidden=false;note.textContent='View playback unavailable. Reload to retry.'}
 let inview=false
 const activate=()=>{active=inview&&!document.hidden;if(active)load();sync()}
 new IntersectionObserver(([e])=>{inview=e.isIntersecting;activate()},{threshold:.02}).observe(wrap)
 document.addEventListener('visibilitychange',activate)
 if(!navigator.connection?.saveData)new IntersectionObserver(([e],io)=>{if(e.isIntersecting){load();io.disconnect()}},{rootMargin:'750px'}).observe(wrap)
 sync()
}
})()
