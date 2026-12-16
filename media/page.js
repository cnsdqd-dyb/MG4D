const $=id=>document.getElementById(id)
const reduce=matchMedia('(prefers-reduced-motion:reduce)').matches
function watch(el,fn,margin='0px',once=false){
 const io=new IntersectionObserver(a=>{for(const e of a){if(once&&!e.isIntersecting)continue;if(once)io.disconnect();fn(e.isIntersecting)}},{rootMargin:margin})
 io.observe(el)
}
// Warm the next section while the current one is being read. Keep direct
// navigation independent of this path on slow or metered connections.
const readAhead=!navigator.connection?.saveData&&!/2g/.test(navigator.connection?.effectiveType||'')
function ahead(el,fn){
 if(!readAhead)return
 watch(el,()=>{
   const run=()=>Promise.resolve().then(fn).catch(()=>{})
   if(window.requestIdleCallback)requestIdleCallback(run,{timeout:700})
   else setTimeout(run,80)
 },'0px',true)
}
function start(v){v.play().catch(()=>{})}
function bind(v){
 v.muted=true
 watch(v,on=>{
  v.live=on
  if(on){
    if(!v.getAttribute('src')&&v.dataset.url)v.src=v.dataset.url
    if(!reduce&&!v.hold)start(v)
  }else v.pause()
 })
 v.onpause=()=>{if(v.live&&!v.ended&&!v.seeking&&v.readyState>=3)v.hold=true}
 v.onplay=()=>v.hold=false
}
for(const v of document.querySelectorAll('video'))if(v.id!=='mrVideo')bind(v)
const hero=document.querySelector('.hero video')
$('motion').onclick=()=>hero.paused?start(hero):hero.pause()
function heroButton(){
 $('motion').textContent=hero.paused?'▶':'Ⅱ'
 $('motion').setAttribute('aria-label',$('motion').title=hero.paused?'Play trajectories':'Pause trajectories')
}
hero.addEventListener('play',heroButton);hero.addEventListener('pause',heroButton);heroButton()
function swap(v,name){
 const u='media/'+name+'.mp4'
 if(v.dataset.url===u&&v.src)return
 v.dataset.url=u;v.poster='media/'+name+'.jpg';v.src=u;v.hold=false
 if(!reduce&&v.live)start(v)
}
function group(box,options,change){
 options.forEach((o,i)=>{
   const b=document.createElement('button');b.textContent=o;b.setAttribute('aria-pressed',!i)
   b.onclick=()=>{for(let btn of box.children)btn.setAttribute('aria-pressed',btn===b);change(i)}
   box.appendChild(b)
 })
}
let method='Compare',picked='Basketball'
function showK(){
 $('picked').textContent=picked
 swap($('k'),method+'-'+picked)
}
group($('methods'),['Compare','MG4D','Adam','HiCoM','Spatial'],i=>{method=['Compare','MG4D','Adam','HiCoM','Spatial'][i];showK()})
for(const b of $('gallery').children)b.onclick=()=>{
 for(let other of $('gallery').children)other.setAttribute('aria-pressed',other===b)
 picked=b.dataset.scene;showK()
}
const scripts={}
function load(name,low=false){
 return scripts[name]??=new Promise((yes,no)=>{
    const s=document.createElement('script');if(low)s.fetchPriority='low';s.src='media/'+name+'.js'+(name==='viewer'?'?v=ahead1':name==='samples'?'?v=ds1216a':'');s.onload=yes;s.onerror=()=>{delete scripts[name];s.remove();no(Error(name))};document.head.appendChild(s)
 })
}
const sceneRequests=new Map()
function sceneInfo(name,low=false){
 if(!sceneRequests.has(name))sceneRequests.set(name,fetch('media/shared/'+name+'.json'+(name==='vrheadset'?'?v=room6':''),{priority:low?'low':'auto'})
   .then(r=>{if(!r.ok)throw Error(name);return r.json()})
   .catch(e=>{sceneRequests.delete(name);throw e}))
 return sceneRequests.get(name)
}
let fieldRequest
function getField(low){
 return fieldRequest??=fetch('media/field-v1.bin',{priority:low?'low':'auto'}).then(r=>{
  if(!r.ok)throw Error('Update field')
  return new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).json()
 }).catch(e=>{fieldRequest=null;throw e})
}
const studios=[...document.querySelectorAll('[data-studio]')]
for(const host of studios){
 const slot=+host.dataset.studio
 let job
 async function prepare(low){
   const resources=slot===0?sceneInfo('vrheadset',low):slot===1?getField(low):load('benchdata',low)
   const [,payload]=await Promise.all([load('viewer',low),resources])
   await mount(host,slot,slot===1?payload:null)
 }
 function open(low=false){
   return job??=prepare(low).catch(e=>{
     job=null
     if(host.shadowRoot)host.shadowRoot.replaceChildren()
     throw e
   })
 }
 if(slot!==2)ahead([hero,$('lab')][slot],()=>open(true))
 watch(host,async()=>{
   try{await open()}catch(err){
     try{await open()}catch(e){host.dataset.mounted='failed';host.textContent='Unable to open visualization.';console.error(e)}
   }
 },'950px',true)
}
// Let the browser buffer the gallery without playing it offscreen.
const galleryClips=[...document.querySelectorAll('#six video[data-url]')]
function buffer(v){
 if(!v.getAttribute('src')){v.preload='auto';v.src=v.dataset.url}
}
ahead($('fit'),()=>buffer($('k')))
ahead(studios[1],()=>galleryClips.forEach(buffer))
// In each clip, all three panels share one encoded frame and one clock.
function meetRoom(){
 const video=$('mrVideo'), bar=$('mrTime'), btn=$('mrPlay'), scenes=['vrheadset','trimming','discussion']
 const modes=['fast','joint'], labels=['VR headset','Trimming','Discussion']
 let scene=0,mode=1,live=false,ready=false,hold=reduce,seekTo=0,rev=0
 const tick=()=>mode?24:12
 const frameOf=i=>mode?i+1:5+i*2
 const show=i=>{
  i=Math.min(+bar.max,Math.max(i,0))
  bar.value=i
  const frame=String(frameOf(i)).padStart(3,'0')
  $('mrFrame').textContent=frame+' / 299'
  bar.setAttribute('aria-valuetext','Frame '+frame+' of 299')
 }
 function play(){
  if(live&&!hold&&ready&&video.paused)video.play().catch(()=>{})
 }
 function status(){
  btn.textContent=video.paused?'▶':'Ⅱ'
  btn.setAttribute('aria-label',(video.paused?'Play':'Pause')+' MeetRoom')
 }
 function seek(i){
  seekTo=+i;show(seekTo)
  if(ready)video.currentTime=(seekTo+.08)/tick()
 }
 const clips=new Map()
 function getClip(path,priority='auto'){
  if(!clips.has(path)){
   const pending=fetch(path+'.mp4',{priority}).then(r=>{
     if(!r.ok)throw Error('Video unavailable')
     return r.blob()
   }).then(blob=>URL.createObjectURL(blob)).catch(err=>{clips.delete(path);throw err})
   clips.set(path,pending)
  }
  return clips.get(path)
 }
 async function loadClip(){
  const id=++rev
  video.pause()
  ready=false
  const path='media/meetroom/'+scenes[scene]+'-'+modes[mode]
  video.removeAttribute('src')
  video.load()
  video.poster=path+'.jpg'
  video.dataset.clip=path
  video.dataset.ready='no'
  $('mrRetry').hidden=true
  let src
  try { src=await getClip(path) }
  catch { if(id===rev)$('mrRetry').hidden=false;return }
  if(id!==rev)return
  video.onloadedmetadata=()=>{
   if(id!==rev)return
   ready=true
   video.dataset.ready="yes"
   video.playbackRate=+$('mrSpeed').value
   seek(seekTo);play()
  }
  video.onerror=()=>{if(id===rev){clips.delete(path);$('mrRetry').hidden=false}}
  video.src=src
  warmAlternate()
  video.preload='auto'
 }
 function choose(s,m){
  const frame=frameOf(+bar.value)
  const changed=scene!==s||mode!==m
  scene=s;mode=m
  bar.max=m?298:147
  seekTo=m?frame-1:Math.max(0,Math.floor((frame-5)/2))
  show(seekTo)
  $('mrBase').textContent=m?'C-AdamW':'Previous fit'
  $('mrOurs').textContent=m?'MG4D':'MG4D prediction'
  $('mrNote').textContent=m?
    'Matched crops from a held-out camera. Both trackers use 25 training image draws per frame. These clips replay a separate run of the main experiment.':
    'Only skipped frames are shown. The center holds the last fit. MG4D predicts one frame ahead using past fits alone, with 10 training image draws per fit.'
  video.setAttribute('aria-label',labels[s]+', reference, '+$('mrBase').textContent+', '+$('mrOurs').textContent)
  if(changed||video.hasAttribute('src'))loadClip()
 }
 group($('mrScenes'),labels,i=>{if(scene!==i)choose(i,mode)})
 group($('mrModes'),['K = 25','Skipped frames'],i=>{if(mode!==1-i)choose(scene,1-i)})
 choose(0,1)
 btn.onclick=()=>{
   if(!video.paused){hold=true;video.pause()}
   else{hold=false;if(!rev)loadClip();play()}
 }
 btn.addEventListener('keydown',e=>{if(e.key===' ')e.stopPropagation()})
 video.onplay=video.onpause=status
 video.onclick=()=>btn.click()
 $('mrRetry').onclick=loadClip
 $('mrSpeed').onchange=e=>video.playbackRate=+e.target.value
 bar.oninput=()=>{hold=true;video.pause();seek(+bar.value)}
 const sync=t=>{if(ready&&!video.seeking&&!video.paused)show(Math.floor(t*tick()+.001))}
 if(video.requestVideoFrameCallback){
    const update=(_,meta)=>{sync(meta.mediaTime);video.requestVideoFrameCallback(update)}
    video.requestVideoFrameCallback(update)
 }else video.ontimeupdate=()=>sync(video.currentTime)
 const figure=$('mrDemo')
 $('mrFull').onclick=()=>{
   if(document.fullscreenElement)document.exitFullscreen()
   else if(figure.requestFullscreen)figure.requestFullscreen().catch(()=>{})
   else if(video.webkitEnterFullscreen)video.webkitEnterFullscreen()
 }
 const warmAlternate=()=>{if(readAhead&&live)getClip('media/meetroom/'+scenes[scene]+'-'+modes[1-mode],'low').catch(()=>{})}
 const warm=()=>{if(!rev)loadClip()}
 ahead($('fit'),warm)
 watch(figure,visible=>{live=visible;if(visible){warm();play();if(ready)warmAlternate()}else video.pause()})
}
meetRoom()

function demo(app,j){
 const article=document.createElement('article');article.id='application'+j

 const H=j?335:447,cw=j?.218:.313,ch=cw*246/H
 const time=ms=>j?'+'+Math.round(ms)+' ms':(ms/1000).toFixed(1)+' s'
 const note=j?'Full PSNR over seven held-out frames · Four shown. Time is extra refinement per clip.':'Dynamic PSNR and total compute time over 60 frames.'
 article.innerHTML='<h3>'+app.name+'</h3><p>'+app.story+'</p><div class="toolbar"><div class="switch"></div><div class="switch errors"></div></div><div class="comparison"></div><div class="transport"><button aria-label="Pause samples">Ⅱ</button><input type="range" aria-label="'+app.name+' sample" min="0" max="'+(app.ids.length-1)+'" value="0"><output></output><button>Reset crop</button></div><figcaption></figcaption><details><summary>Mean scores and timing</summary><p>'+app.scope+'</p><div class="overflow"><table><thead><tr><th>Method</th><th>Steps</th><th>Full PSNR</th><th>'+app.region+'</th><th>'+app.clock+'</th></tr></thead><tbody></tbody></table></div></details>'
 $('others').appendChild(article)
 const q=s=>article.querySelector(s),btn=q('.transport button'),slider=q('input'),norm=(v,d=2)=>v.toFixed(d)
 let errorMode=true
 let id=0,frame=0,custom=null,active=false,paused=reduce,interval,run=0
 const figures=[0,1,2].map(i=>{
   let f=document.createElement('figure');q('.comparison').appendChild(f)
   f.innerHTML='<h4></h4><canvas width="596" height="591"></canvas><div class="metrics"></div>'
   let cv=f.querySelector('canvas');cv.height=H+256;cv.setAttribute('aria-label',app.name+' '+['reference','baseline','with MG4D'][i])
   cv.onclick=e=>{
     let area=cv.getBoundingClientRect(),x=(e.clientX-area.left)/area.width,y=(e.clientY-area.top)*cv.height/area.height/H
     if(y>1)return
     custom=[x,y];show()
   }
   return [f.querySelector('h4'),cv.getContext('2d',{willReadFrequently:true}),f.querySelector('.metrics')]
 })
 for(let [key,label] of app.lines){
    let a=app.means[key]
    q('tbody').insertAdjacentHTML('beforeend','<tr><td>'+label+'</td><td>'+a.K+'</td><td>'+norm(a.psnr)+'</td><td>'+norm(a.region)+'</td><td>'+time(a.ms)+'</td></tr>')
 }
 let cache=new Map()
 function img(f){
    if(!cache.has(f)){let im=new Image();im.src=f;cache.set(f,im)}
    return cache.get(f)
 }
 async function show(low=false){
    article.dataset.busy="yes";const job=++run,scene=app.scenes[id],slot=frame
    const cols=[['ref','Reference'],['base','Base'],['ours','Ours']]
    try{await load(scene.pack,low)}catch(err){if(job===run)delete article.dataset.busy;throw err}
    if(job!==run)return
    const arr=cols.map(([m])=>img(window[scene.pack][m][slot]))
    await Promise.all(arr.map(v=>v.decode()))
    if(job!==run)return
    let [x,y]=custom||scene.centers[slot]
    const u=Math.max(0,Math.min(1-cw,x-cw/2)),v=Math.max(0,Math.min(1-ch,y-ch/2))
    let ref
    for(let i=0;i<3;i++){
      const [head,ctx,info]=figures[i],[key,label]=cols[i],pic=arr[i],m=scene.metrics[key]
      head.innerHTML=label+'<small>'+[scene.name,app.name,'+ MG4D'][i]+'</small>'
      function draw(y,h,sx,sy,a,b){
         ctx.save();ctx.beginPath();ctx.roundRect(0,y,596,h,12);ctx.clip()
         ctx.drawImage(pic,sx*pic.width,sy*pic.height,a*pic.width,b*pic.height,0,y,596,h);ctx.restore()
      }
      ctx.clearRect(0,0,596,H+256);draw(0,H,0,0,1,1);draw(H+10,246,u,v,cw,ch)
      if(errorMode){
        const pixels=ctx.getImageData(0,H+10,596,246)
        if(!i)ref=pixels.data
        else {
          for(let k=0;k<ref.length;k++)if(k%4!==3)pixels.data[k]=Math.abs(pixels.data[k]-ref[k])
          ctx.putImageData(pixels,0,H+10)
        }
      }
      for(const [w,c] of [[4,'#18273877'],[2,'white']]){
        ctx.lineWidth=w;ctx.strokeStyle=c;ctx.strokeRect(u*596,v*H,cw*596,ch*H)
      }
      if(!i){
        info.textContent=errorMode?'Reference crop':'Matched crop'
      }else{
        const base=scene.metrics.base
        const gain=m.psnr-base.psnr
        const delta=base.ms>0&&m.ms>0?'SpeedUp '+norm(base.ms/m.ms)+'×':(gain>0?'+':'')+norm(gain)+' dB'
        const badge=key==='ours'?'<strong class="scene-gain">'+delta+'</strong>':''
        info.innerHTML='<span><b>'+norm(m.psnr)+'</b> dB</span><span class="scene-time">'+time(m.ms)+badge+'</span>'
      }
    }
    slider.value=slot;q('output').textContent='Frame '+app.ids[slot]
    q('figcaption').textContent=note+(errorMode?' Lower crops show absolute RGB differences at 1× from the reference crop. Darker means closer.':'')
    article.dataset.ready='yes';delete article.dataset.busy
 }
 function sync(){
   clearInterval(interval)
   btn.textContent=paused?'▶':'Ⅱ';btn.setAttribute('aria-label',paused?'Play samples':'Pause samples')
   if(active&&!paused)interval=setInterval(()=>{if(!article.dataset.ready || article.dataset.busy)return;frame=(frame+1)%app.ids.length;show()},j?800:110)
 }
 group(q('.switch'),app.scenes.map(s=>s.name),i=>{id=i;custom=null;frame=0;cache.clear();show();sync()})
 group(q('.errors'),['Detail','Error ×1'],i=>{errorMode=!!i;show()})
 for(let b of q('.errors').children)b.setAttribute('aria-pressed',b===q('.errors').lastChild)
 btn.onclick=()=>{paused=!paused;sync()}
 slider.oninput=()=>{paused=true;sync();frame=+slider.value;show()}
 q('.transport button:last-child').onclick=()=>{custom=null;show()}
 const prime=()=>{if(!article.dataset.busy&&!article.dataset.ready)return show(true)}
 ahead(studios[1],prime)
 watch(article,prime,'1200px',true)
 watch(article,on=>{active=on;sync()})
}
load('samples').then(()=>examples.forEach(demo))
