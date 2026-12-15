(()=>{
'use strict';
const path='media/lab/', q=s=>document.querySelector(s), qa=s=>Array.from(document.querySelectorAll(s)), clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
const scenes={C:'Wave',G:'Salute',E:'Bow',A:'Turn',B:'Walk',D:'Cheer',F:'Fold arms',H:'Laugh',I:'Praise'};
const methods={hi:'HiCoM',tr:'3DGS²-TR',l2s:'Learn2Splat',ntc:'NTC',adamR:'Adam',warm:'Warm Adam',lbfgs:'L-BFGS',mg:'MG4D'};
const get=async (name,bin=false)=>{let r=await fetch(path+name);if(!r.ok)throw Error(name);return bin?r.arrayBuffer():r.json()};
function tabs(elem,labels,cb){
 group(elem,labels,cb);
}
function driver(section,bar,render){
 const [toggle,replay,plus]=qa('#'+bar+' button'),slider=q('#'+bar+' input'),label=q('#'+bar+' output');
 let visible=false,last=0,playing=!reduce,t=0,end=1,speed=1,ready=false,dirty=false,loop=true;
 function mark(){toggle.textContent=playing?'Ⅱ':'▶'}
 function draw(){if(!ready)return;slider.value=t;label.textContent=render(t);dirty=false}
 function start(run){playing=run;mark();last=performance.now();if(t>=end&&run)t=0;dirty=true}
 toggle.onclick=()=>start(!playing);
 if(!plus)replay.onclick=()=>{t=0;start(true)};
 slider.oninput=()=>{start(false);t=+slider.value;draw()};
 function tick(now){
   if(visible&&ready){
     if(playing){t+=clamp(now-last,0,90)*speed/1000;if(t>end){if(loop)t=0;else{t=end;start(false)}}dirty=true}
     if(dirty)draw()
   }
   last=now;requestAnimationFrame(tick)
 }
 watch($(section),on=>{visible=on;dirty=true;last=performance.now()});mark();requestAnimationFrame(tick);
 return {set(n,s,repeat=true,init=0){end=n;speed=s;t=init;loop=repeat;slider.max=n;slider.step='any';ready=true;dirty=true;draw()},clear(){ready=false},refresh(){dirty=true},get active(){return visible&&ready},get fraction(){return t/end},start}
}
function camera(id,player,init){
 const panel=$(id), canvases=qa('#'+id+' canvas');
 let yaw=init,pitch=id==='space'?Math.PI/90:.05,zoom=1,spin=false,previous=performance.now();
 const reset=()=>{yaw=init;pitch=id==='space'?Math.PI/90:.05;zoom=1;automatic(false);player.refresh()};
 const automatic=state=>{spin=state;if(id==='space')$('autoSpin').setAttribute('aria-pressed',spin)};
 function scale(f){zoom=clamp(zoom*f,.6,3.5);player.refresh()}
 for(let c of canvases){
   let at=null;
   c.onpointerdown=e=>{automatic(false);c.setPointerCapture(e.pointerId);at=[e.clientX,e.clientY]};
   c.onpointermove=e=>{if(!at)return;yaw+=(e.clientX-at[0])*4/c.clientWidth;pitch=clamp(pitch+(e.clientY-at[1])*3/c.clientHeight,-1.45,1.45);at=[e.clientX,e.clientY];player.refresh()};
   c.onlostpointercapture=c.onpointercancel=c.onpointerup=()=>at=null;c.ondblclick=reset;
   c.addEventListener('wheel',e=>{if(!e.shiftKey)return;e.preventDefault();scale(Math.exp(-e.deltaY*.002))},{passive:false});
   c.onkeydown=e=>{if(e.key==='ArrowRight')yaw+=.13;else if(e.key==='ArrowLeft')yaw-=.13;else if(e.key==='Home')reset();else return;e.preventDefault();player.refresh()}
 }
 if(id==='space'){
  $('autoSpin').onclick=()=>automatic(!spin);$('homeCam').onclick=reset;
  const buttons=qa('#spacetime button');buttons[1].onclick=()=>scale(.8);buttons[2].onclick=()=>scale(1.25);
  function spinFrame(now){if(spin&&player.active){yaw+=.00049*Math.min(75,now-previous);player.refresh()}previous=now;requestAnimationFrame(spinFrame)}
  requestAnimationFrame(spinFrame)
 }
 return {reset,canvases,get front(){return !spin&&yaw===0&&pitch===Math.PI/90},get zoom(){return zoom},project(s){
    let a=Math.cos(yaw),b=Math.sin(yaw),d=Math.sin(pitch),e=Math.cos(pitch);
    return (x,y,z,p)=>{let u=x*a+z*b,v=z*a-x*b,h=v*e+y*d,k=s*zoom/(1-h*.28);if(id==='space'){
       const [dx,dy,dz]=spaceData.offset,F=spaceData.focal*zoom/(dz-h);
       p[0]=380+(u+dx)*F;p[1]=320+(dy-y*e+v*d)*F;p[2]=h;return
    }
    p[0]=380+u*k;p[1]=330-(y*e-v*d)*k;p[2]=h}
 }}
}
let spaceData,scene='C',spinTracks=true,spaceVersion=0;
const space=driver('lab','spacetime',drawSpace),cam=camera('space',space,0),ctx=cam.canvases.map(c=>c.getContext('2d'));
async function clipURL(file){
 const response=await fetch(file);
 if(!response.ok)throw Error(file);
 return URL.createObjectURL(await response.blob())
}
function clip(v,u){const prev=v.src;v.src=u;if(prev.startsWith('blob:'))URL.revokeObjectURL(prev);v.load()}
const front=document.createElement('video'),zero=new Image();
front.muted=true;front.playsInline=true;front.preload='auto';
const still=document.createElement('canvas');still.width=still.height=640;
let presented=-1;
front.onseeked=front.onloadeddata=()=>{
 if(front.readyState>=2&&!front.seeking){
    still.getContext('2d').drawImage(front,0,0);
    presented=1+Math.floor(front.currentTime*30);
    space.refresh()
 }
};
zero.onload=()=>space.refresh();
let lastVideo=-1;
const layer=document.createElement('canvas');layer.width=760;layer.height=640;
const lctx=layer.getContext('2d'),raster=lctx.createImageData(760,640),pixels=new Uint32Array(raster.data.buffer),zbuf=new Float32Array(760*640);
const dot=[];for(let j=-3;j<=3;j++)for(let i=-3;i<=3;i++)if(i*i+j*j<=11)dot.push(760*j+i);
function drawSpace(t){
 const {n,ts,fine,pos,rgb}=spaceData,N=n+128,proj=cam.project(505),p=[0,0,0];
 const desired=t;
 if(cam.front&&presented>0&&t>.5)t=presented;
 let h=1;while(h<ts.length-1&&ts[h]<t)h++;let f=h-1,ratio=(t-ts[f])/(ts[h]-ts[f]);
 function at(i,j,r=0){
   let a=3*(i+N*j),b=a+3*N;
   proj(pos[a]+(pos[b]-pos[a])*r,pos[a+1]+(pos[b+1]-pos[a+1])*r,pos[a+2]+(pos[b+2]-pos[a+2])*r,p)
 }
 const target=Math.max(1,Math.round(desired));
 if(cam.front&&front.readyState>=1&&!front.seeking&&lastVideo!==target){front.currentTime=(target-.85)/30;lastVideo=target}
 const video=cam.front&&(Math.round(t)===0?zero.naturalWidth&&zero:presented>0?still:zero.naturalWidth&&zero);
 if(!video){
 pixels.fill(0);zbuf.fill(-10);
 for(let i=0;i<n;i++){
  at(i,f,ratio);const x=p[0]|0,y=p[1]|0;if(x<4||x>755||y<4||y>635)continue;
  let c=rgb[i],j=x+y*760,z=p[2];for(let k=0;k<dot.length;k++){let a=j+dot[k];if(z>zbuf[a]){pixels[a]=c;zbuf[a]=z}}
 }
 lctx.putImageData(raster,0,0)}
 ctx.forEach((c,m)=>{
  c.clearRect(0,0,760,640);c.globalAlpha=m?.42:1;
  if(video){
   const size=640*cam.zoom;c.drawImage(video,380-size/2,320-size/2,size,size)
  }else c.drawImage(layer,0,0);
  c.globalAlpha=1;
  c.lineCap='round';c.lineJoin='round';
  for(let l=0;l<128;l++){
    const i=m?n+l:fine[l];at(i,0);
    const hue=(150+p[0]*.87+p[1]*.19)%360;
    if(spinTracks){
     const first=Math.max(0,f-11);
     at(i,first);let x=p[0],y=p[1];
     for(let j=first+1;j<=h;j++){
       if(j===h)at(i,f,ratio);else at(i,j);
       let w=(j-first)/(h-first);c.strokeStyle='hsla('+hue+',88%,47%,'+(.08+.8*w)+')';c.lineWidth=(m?3:2.2)*w+.4;
       c.beginPath();c.moveTo(x,y);c.lineTo(p[0],p[1]);c.stroke();x=p[0];y=p[1]
     }
    }else at(i,f,ratio);
    c.fillStyle='hsl('+hue+',80%,46%)';c.beginPath();c.arc(p[0],p[1],m?4.3:2.4,0,7);c.fill();if(m){c.strokeStyle='#fff';c.lineWidth=1.4;c.stroke()}
  }
 });
 return Math.round(t)+' / '+ts.at(-1)
}
$('trails').onclick=()=>{$('trails').setAttribute('aria-pressed',spinTracks=!spinTracks);space.refresh()};
async function openSpace(){
 let token=++spaceVersion,key=scene+'/',msg=q('#space>output');space.clear();cam.reset();presented=-1;lastVideo=-1;if(front.src.startsWith('blob:'))URL.revokeObjectURL(front.src);front.removeAttribute('src');front.load();zero.src=path+key+'initial.webp';ctx.forEach(c=>c.clearRect(0,0,760,640));msg.textContent='Loading 3D tracks…';
 $('sceneTitle').textContent=scenes[scene];
 try{
  const [s,buffer,url]=await Promise.all([get(key+'space.json'),get(key+'space.bin',true),clipURL(path+key+'mg.mp4')]);
  if(token!==spaceVersion){URL.revokeObjectURL(url);return}clip(front,url);
  const dc=new Uint8Array(buffer,0,3*s.n),bits=new Uint32Array(buffer,3*s.n);
  s.rgb=new Uint32Array(s.n);s.pos=new Float32Array(bits.length*3);
  for(let i=0;i<s.n;i++)s.rgb[i]=0xff000000|dc[i*3]|dc[i*3+1]<<8|dc[i*3+2]<<16;
  for(let i=0;i<bits.length;i++){let v=bits[i];s.pos[i*3]=((v&2047)/2047-.5)*1.2;s.pos[i*3+1]=((v>>>11&2047)/2047-.5)*1.2;s.pos[i*3+2]=((v>>>22)/1023-.5)*1.2}
  spaceData=s;msg.textContent='';space.set(s.ts.at(-1),15,true,s.ts.at(-1)*.31)
 }catch(e){if(token===spaceVersion)msg.textContent='Unable to load tracks. Select the scene to retry.'}
}
let cold=false;
let peer='hi',timeMode=false,runId=0,stats,ready=false,zoomed=false;
const clock=driver('race','clock',drawClock),lanes=['Reference',methods[peer],'MG4D'].map(name=>{
 let f=document.createElement('figure');f.innerHTML='<h4>'+name+'</h4><div class="lens"><video playsinline muted preload="auto"></video></div><em></em><small><i></i></small><div class="metrics"></div>';
 $('lane').appendChild(f);
 let video=f.querySelector('video'),lens=f.querySelector('.lens');
 lens.onclick=e=>{zoomed=!zoomed;let r=lens.getBoundingClientRect();for(let l of lanes){l.video.style.transformOrigin=100*(e.clientX-r.x)/r.width+'% '+100*(e.clientY-r.y)/r.height+'%';l.lens.classList.toggle('focused',zoomed)}};
 return {video,lens,name:f.querySelector('h4'),frame:f.querySelector('em'),metrics:f.querySelector('.metrics'),line:f.querySelector('i'),shown:-1}
});
for(let [key,name] of Object.entries(methods))if(key!=='mg')$('against').add(new Option(name,key));
const fixed=n=>n.toFixed(2),sum=a=>a.reduce((x,y)=>x+y,0);
function drawClock(t){
 const n=stats.mg.ms.length;
 const frame=k=>timeMode?stats[k].end.filter(x=>x<=t+(cold?0:stats[k].ms[0])).length:Math.min(n,Math.floor(t)+1);
 let a=frame(peer),b=frame('mg');
 [Math.max(a,b),a,b].forEach((f,j)=>{
   const l=lanes[j];if(l.shown===f)return;
   l.video.style.visibility=f?'visible':'hidden';
   if(f){l.video.currentTime=(f-.85)/30}
   l.line.style.width=(100*f/n)+'%';l.frame.textContent=f?'f '+f:'Updating…';l.shown=f;
 });
 return timeMode?(t/1000).toFixed(2)+' s':Math.min(n,Math.floor(t)+1)+' / '+n
}
function align(keep=false){
 if(!ready)return;
 const n=stats.mg.ms.length,total=Math.max(...[peer,'mg'].map(k=>stats[k].end.at(-1)-(cold?0:stats[k].ms[0])));
 $('startup').hidden=!timeMode;
 [peer,'mg'].forEach((k,i)=>{const a=stats[k],ms=a.ms.slice(timeMode&&!cold?1:0);lanes[i+1].metrics.innerHTML='<b>'+a.mean+' dB FG</b><span>'+(sum(ms)/ms.length).toFixed(1)+' ms</span>'});
 $('clockNote').textContent=(timeMode?'1× clock · '+(cold?'From initialization.':'Both start at frame 1. Mean times exclude the first update.')+' Reference follows the leading method.':'Matched frames · ½ speed · Each pair shows the same moment.')+' Click to zoom all three. PSNR covers the full clip.';
 clock.set(timeMode?total:n,timeMode?1000:15,!timeMode,keep?clock.fraction*(timeMode?total:n):0);
}
function table(){
 $('board').innerHTML=Object.keys(methods).map(k=>{
 let a=stats[k],n=a.fg.length,ms=sum(a.ms);
 a.end=[];let counter=0;for(let v of a.ms)a.end.push(counter+=v);
 a.mean=fixed(sum(a.fg)/n);a.speed=(ms/n).toFixed(1)+' ms';
 return '<tr class="'+(k==='mg'?'tint':'')+'"><td>'+methods[k]+'</td><td>'+fixed(a.full)+'</td><td>'+a.mean+' dB</td><td>'+a.speed+'</td><td>'+fixed(ms/1000)+' s</td></tr>'
 }).join('')
}
async function openRace(changePeer=false){
 const token=++runId,key=scene+'/';clock.clear();ready=false;
 $('clockNote').textContent='Preparing synchronized frames…';
 try{
  if(!changePeer||!stats||stats.key!==key){
   $('board').innerHTML='';
   const pairs=await Promise.all(Object.keys(methods).map(async k=>[k,await get(key+k+'.json')]));
   if(token!==runId)return;stats=Object.fromEntries(pairs);stats.key=key;table()
  }
  await Promise.all(['ref',peer,'mg'].map(async (k,i)=>{
    let l=lanes[i],v=l.video,u=path+key+k+'.mp4';l.shown=-1;
    l.lens.style.background='center / contain no-repeat url('+path+key+(i?'initial':'zero')+'.webp)';l.name.textContent=methods[k]||'Reference';
    l.metrics.innerHTML=i?'<b>'+stats[k].mean+' FG</b><span>'+stats[k].speed+'</span>':'<b>'+scenes[scene]+'</b><span>Held-out view</span>';
    if(v.dataset.clip===u&&v.readyState>=2)return;
    v.style.visibility='hidden';
    const url=await clipURL(u);if(token!==runId){URL.revokeObjectURL(url);return}v.dataset.clip=u;return new Promise((ok,bad)=>{v.onloadeddata=v.oncanplay=ok;v.onerror=bad;clip(v,url)})
  }));
  if(token!==runId)return;ready=true;align(changePeer&&!timeMode);if(timeMode&&!reduce)clock.start(true)
 }catch(e){if(token===runId)$('clockNote').textContent='Unable to load this capture. Choose a scene to retry.'}
}
q('#startup input').onchange=e=>{cold=e.target.checked;align();clock.start(!reduce)};
$('against').onchange=e=>{peer=e.target.value;openRace(true)};
tabs($('alignment'),['Frame aligned','Simulated time'],i=>{timeMode=!!i;align();clock.start(!reduce)});
let opened=false,seenRace=false;
function select(s){
 scene=s;
 for(let row of qa('.takes'))for(let b of row.children){
   let chosen=b.dataset.id===scene;b.setAttribute('aria-pressed',chosen);
   if(chosen&&row.scrollWidth>row.clientWidth)row.scrollLeft+=b.getBoundingClientRect().x-row.getBoundingClientRect().x-(row.clientWidth-b.offsetWidth)/2
 }
 if(opened)openSpace();if(seenRace)openRace()
}
for(let row of qa('.takes'))for(let [s,name] of Object.entries(scenes)){
 const b=document.createElement('button');b.innerHTML='<img alt="" loading="lazy" src="'+path+s+'/thumb.webp">'+name;b.dataset.id=s;
 b.onclick=()=>select(s);row.appendChild(b)
}
select('C');
watch($('lab'),on=>{if(on){opened=true;openSpace()}},'350px',true);
watch($('race'),on=>{if(on){seenRace=true;openRace()}},'250px',true);
let shape=0,steps=0,shapeData,shapeID=0;
const fit=driver('fit','fitTime',drawShape),lens=camera('sculpt',fit,-.25);
const swatches=Array.from({length:72},(_,i)=>{
 let dot=document.createElement('canvas');dot.width=dot.height=36;let c=dot.getContext('2d'),g=c.createRadialGradient(12,9,1,18,18,18);
 const hue=i*5;g.addColorStop(0,'hsl('+hue+',100%,90%)');g.addColorStop(.5,'hsl('+hue+',84%,61%)');g.addColorStop(1,'hsl('+hue+',76%,37%)');c.fillStyle=g;c.beginPath();c.arc(18,18,18,0,7);c.fill();return dot
});
function drawShape(t){
 let j=Math.min(72,Math.floor(t)),{n,err,xyz}=shapeData,project=lens.project(491);
 let locations=block=>Array.from({length:n},(_,i)=>{
  let k=((block*73+j)*n+i)*3,p=[];project(xyz[k]/24000,xyz[k+1]/24000,xyz[k+2]/24000,p);
  p.push(i);return p
 }).sort((a,b)=>a[2]-b[2]);
 const target=locations(0);
 lens.canvases.forEach((canvas,r)=>{
  const c=canvas.getContext('2d');c.clearRect(0,0,760,640);
  c.fillStyle='rgba(74,103,146,.24)';c.beginPath();
  for(let [x,y] of target){c.moveTo(x+7,y);c.arc(x,y,7,0,7)}c.fill();
  for(let [x,y,z,i] of locations(1+steps*2+r)){
    let h=(shape===0?179:shape===1?222:295)+(shape===2?99:100)*i/n,sz=clamp(13+z*11,7,22);
    c.drawImage(swatches[Math.floor(h/5)%72],x-sz/2,y-sz/2,sz,sz)
  }
  canvas.parentElement.querySelector('output').textContent='Error '+(err[steps][r][j]*100).toFixed(2)+'%'
 });
 return j+' / 72'
}
async function openShape(){
 let token=++shapeID;fit.clear();
 try{
  let [s,b]=await Promise.all([get('shape'+shape+'.json'),get('shape'+shape+'.bin',true)]);
  if(token!==shapeID)return;shapeData=s;s.xyz=new Int16Array(b);fit.set(73,12,true,12)
 }catch(e){q('#fitTime output').textContent='Select to retry'}
}
tabs($('fitCases'),['Jellyfish','Trefoil knot','Bloom'],i=>{shape=i;lens.reset();openShape()});
tabs($('fitBudget'),['1 step','4 steps'],i=>{steps=i;fit.refresh()});
watch($('fit'),on=>{if(on)openShape()},'400px',true);
const original=q('.hero'),holder=$('heroSpace'),viewer=q('[data-studio="0"]'),pin=document.createComment('trajectory viewer');
viewer.before(pin);
function orbitHero(yes){
 original.hidden=yes;holder.hidden=!yes;
 if(yes){holder.appendChild(viewer);hero.pause()}else{pin.after(viewer);if(!reduce)start(hero)}
 $('heroToggle').textContent=yes?'Return to film':'Explore in 3D ↗';
}
$('heroToggle').onclick=()=>orbitHero(holder.hidden);
let anchor=null;
hero.onpointerdown=e=>{anchor=e.clientX};
hero.onpointerup=hero.onpointercancel=()=>anchor=null;
hero.onpointermove=e=>{if(anchor!=null&&Math.abs(e.clientX-anchor)>12){anchor=null;orbitHero(true)}};
})();