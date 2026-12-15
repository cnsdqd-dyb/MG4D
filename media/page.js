const $=id=>document.getElementById(id)
const reduce=matchMedia('(prefers-reduced-motion:reduce)').matches
function watch(el,fn,margin='0px',once=false){
 const io=new IntersectionObserver(a=>{for(const e of a){if(e.isIntersecting&&once)io.disconnect();fn(e.isIntersecting)}},{rootMargin:margin})
 io.observe(el)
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
for(const v of document.querySelectorAll('video'))bind(v)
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
function load(name){
 return scripts[name]??=new Promise((yes,no)=>{
    const s=document.createElement('script');s.src='media/'+name+'.js'+(name==='viewer'?'?v=shared2':'');s.onload=yes;s.onerror=no;document.head.appendChild(s)
 })
}
for(let host of document.querySelectorAll('[data-studio]')){
 watch(host,async on=>{
   if(!on)return
   const slot=+host.dataset.studio
   try{
      await Promise.all([load('viewer'),slot===0?Promise.resolve():load(slot===2?'benchdata':'basis')])
      await mount(host,slot)
   }catch(err){host.dataset.mounted='failed';host.textContent='Unable to open visualization.';console.error(err)}
 },'620px',true)
}
function demo(app,j){
 const article=document.createElement('article');article.id='application'+j

 const H=j?335:447,cw=j?.218:.313,ch=cw*246/H
 const time=ms=>j?'+'+Math.round(ms)+' ms':(ms/1000).toFixed(1)+' s'
 const note=j?'Full PSNR over seven held-out frames · Extra time per clip. Four frames are shown.':'Dynamic PSNR and compute time over all 60 frames.'
 article.innerHTML='<h3>'+app.name+'</h3><p>'+app.story+'</p><div class="toolbar"><div class="switch"></div><div class="switch errors"></div></div><div class="comparison"></div><div class="transport"><button aria-label="Pause samples">Ⅱ</button><input type="range" aria-label="'+app.name+' sample" min="0" max="'+(app.ids.length-1)+'" value="0"><output></output><button>Reset crop</button></div><figcaption></figcaption><details><summary>Mean scores and timing</summary><p>'+app.scope+'</p><div class="overflow"><table><thead><tr><th>Method</th><th>Steps</th><th>Full PSNR</th><th>'+app.region+'</th><th>'+app.clock+'</th></tr></thead><tbody></tbody></table></div></details>'
 $('others').appendChild(article)
 const q=s=>article.querySelector(s),btn=q('.transport button'),slider=q('input'),norm=(v,d=2)=>v.toFixed(d)
 let errorMode=!!j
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
 async function show(){
    article.dataset.busy="yes";const job=++run,scene=app.scenes[id],slot=frame
    const cols=[['ref','Reference'],['base','Base'],['ours','Ours']]
    await load(scene.pack)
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
          for(let k=0;k<ref.length;k++)if(k%4!==3)pixels.data[k]=(j?8:4)*Math.abs(pixels.data[k]-ref[k])
          ctx.putImageData(pixels,0,H+10)
        }
      }
      for(const [w,c] of [[4,'#18273877'],[2,'white']]){
        ctx.lineWidth=w;ctx.strokeStyle=c;ctx.strokeRect(u*596,v*H,cw*596,ch*H)
      }
      info.innerHTML=i?'<span><b>'+norm(m.psnr)+'</b> dB</span><span>'+time(m.ms)+'</span>':'<span>'+(errorMode?'Reference crop':'Matched crop')+'</span>'
    }
    slider.value=slot;q('output').textContent='Frame '+app.ids[slot]
    q('figcaption').textContent=note+(errorMode?' The lower two comparison crops show '+(j?8:4)+'× absolute RGB differences from the displayed reference. Darker means closer.':'')
    article.dataset.ready='yes';delete article.dataset.busy
 }
 function sync(){
   clearInterval(interval)
   btn.textContent=paused?'▶':'Ⅱ';btn.setAttribute('aria-label',paused?'Play samples':'Pause samples')
   if(active&&!paused)interval=setInterval(()=>{if(!article.dataset.ready || article.dataset.busy)return;frame=(frame+1)%app.ids.length;show()},j?800:110)
 }
 group(q('.switch'),app.scenes.map(s=>s.name),i=>{id=i;custom=null;frame=0;cache.clear();show();sync()})
 group(q('.errors'),['Detail',j?'Error × 8':'Error × 4'],i=>{errorMode=!!i;show()})
 if(j)for(let b of q('.errors').children)b.setAttribute('aria-pressed',b===q('.errors').lastChild)
 btn.onclick=()=>{paused=!paused;sync()}
 slider.oninput=()=>{paused=true;sync();frame=+slider.value;show()}
 q('.transport button:last-child').onclick=()=>{custom=null;show()}
 watch(article,on=>{if(on)show()},'500px',true)
 watch(article,on=>{active=on;sync()})
}
load('samples').then(()=>examples.forEach(demo))

const scores=[
 [[31,26.85,26.28,22.58,24.92,16.98],[30.88,24.94,25.94,19.54,null,null],[31.28,27.22,26.97,23.12,28.48,23.12],[31.56,28.34,27.41,25.26,29.45,25.54]],
 [[28.57,23.1,23.92,17.63,23.84,15.12],[30.28,23.04,25.47,18.17,null,null],[30.71,25.41,26.54,21.02,27.45,20.93],[31.23,26.76,26.91,22.36,28.72,23.26]]
]
function fillScores(i){
 const data=scores[i]
 $('numbers').innerHTML=data.map((row,m)=>'<tr'+(m===3?' class="tint"':'')+'><td>'+['Adam','3DGS²-TR','HiCoM','MG4D'][m]+'</td>'+row.map((x,j)=>{
   const high=x===Math.max(...data.map(r=>r[j]))
   return '<td>'+(x===null?'—':high?'<strong>'+x.toFixed(2)+'</strong>':x.toFixed(2))+'</td>'
 }).join('')+'</tr>').join('')
}
group($('budgets'),['K = 25','K = 10'],fillScores)
fillScores(0)
