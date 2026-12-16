(()=>{
'use strict';
const path='media/lab/', q=s=>document.querySelector(s), qa=s=>Array.from(document.querySelectorAll(s)), clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
const scenes={C:'Wave',G:'Salute',E:'Bow',A:'Turn',B:'Walk',D:'Cheer',F:'Fold arms',H:'Laugh',I:'Praise'};
const methods={hi:'HiCoM',tr:'3DGS²-TR',l2s:'Learn2Splat',ntc:'NTC',adamR:'Adam',warm:'Warm Adam',lbfgs:'L-BFGS',mg:'MG4D'};
const get=async (name,bin=false,low=false)=>{let r=await fetch(path+name,{priority:low?'low':'auto'});if(!r.ok)throw Error(name);return bin?r.arrayBuffer():r.json()};
function tabs(elem,labels,cb){
 group(elem,labels,cb);
}
const wall=$('wall'),ids=Object.keys(scenes),base=path+'wall/';
const labels=['Motion','Compare','Simulated time'],short=['L1 · Gaussians','L2 · Anchors'];
let mode=1,peer='hi',cold=false,level=0,playing=!reduce,speed=1,phase=0,visible=false,booted=false,version=0,meta,tracks,active=[],asked=-1,shown=-1,last=0,redraw=true,requestedMode=1;
let memory=new Map(),files=new Map();
const fixed=n=>n.toFixed(2);
const fetchOne=(url,type,low=false)=>{
 if(files.has(url))return files.get(url);
 const req=fetch(base+url,{priority:low?'low':'high'}).then(r=>{if(!r.ok)throw Error(url);return r[type]()} )
 .catch(e=>{files.delete(url);throw e});
 files.set(url,req);return req
};
const movie=(name,low=false)=>{
 if(memory.has(name))return memory.get(name);
 const key=name+'.mp4';
 const req=fetchOne(key,'blob',low).then(blob=>new Promise((ok,bad)=>{
   let v=document.createElement('video');v.preload='auto';v.loop=true;v.muted=true;v.playsInline=true;
   v.onloadeddata=()=>{v.onloadeddata=null;v.at=0;ok(v)};
   v.onerror=()=>bad(Error(name));v.src=URL.createObjectURL(blob);v.load()
 })).catch(e=>{memory.delete(name);files.delete(key);throw e});
 memory.set(name,req);return req
};
let hd=!navigator.connection?.saveData&&innerWidth>600;
const size=640,half=size/2,tiles=[];
$('sharp').setAttribute('aria-pressed',hd);
$('sharp').onclick=()=>{hd=!hd;$('sharp').setAttribute('aria-pressed',hd);configure()};
$('wallWide').onclick=()=>{$('wallWide').setAttribute('aria-pressed',$('lab').classList.toggle('expanded'))};
document.addEventListener('keydown',e=>{if(e.key==='Escape'){$('lab').classList.remove('expanded');$('wallWide').setAttribute('aria-pressed','false')}});
for(const [i,s] of ids.entries()){
 const el=document.createElement('figure');el.className='tile3';el.style.setProperty('--cut','50%');
 el.innerHTML='<canvas width="640" height="640" tabindex="0" aria-label="'+scenes[s]+' · Drag to orbit"></canvas><img alt="" loading="lazy" src="'+path+s+'/thumb.webp"><div class="side"><span></span><small></small></div><div class="side ours"><span>MG4D</span><small></small></div><div class="split"></div><div class="tip"></div>';
 wall.appendChild(el);
 const c=el.querySelector('canvas'),ctx=c.getContext('2d',{alpha:false,willReadFrequently:true});
 const o={s,i,el,c,ctx,name:el.querySelector('.side span'),info:el.querySelectorAll('small'),tip:el.querySelector('.tip'),yaw:0,pitch:0,rotate:false,zoom:1,hover:null,cut:.5,down:null,cloud:{},wait:{},token:0};
 o.name.textContent=scenes[s];tiles.push(o);
}
function sizeTiles(){
 for(let o of tiles){
  const w=Math.round(size*o.c.clientWidth/Math.max(1,o.c.clientHeight));
  if(w>0&&o.c.width!==w)o.c.width=w
 }
 redraw=true
}
new ResizeObserver(sizeTiles).observe(wall);sizeTiles();
// Keep the source order and media clocks intact while a tile moves to the center.
let focusTile=null,focusTimer=0,settleUntil=0,lastMouse=null;
function placeTiles(){
 const W=wall.clientWidth,H=wall.clientHeight;
 if(!W||!H)return;
 const side=innerWidth<=600?.192:.211,gap=innerWidth<=600?.009:.008;
 const large=1-2*(side+gap), unit=tiles[0].el.offsetWidth;
 const slots=tiles.map(o=>{
   if(!focusTile)return '';
   const i=o===focusTile?4:o.i===4?focusTile.i:o.i;
   const k=i===4?large:side;
   const ax=[0,(1-k)/2,1-k];
   const x=W*ax[i%3]-o.el.offsetLeft,y=H*ax[Math.floor(i/3)]-o.el.offsetTop;
   return 'translate3d('+x+'px,'+y+'px,0) scale('+(k*W/unit)+')'
 });
 tiles.forEach((o,i)=>{o.el.style.transform=slots[i];o.el.classList.toggle('selected',o===focusTile)})
}
function spotlight(target){
 clearTimeout(focusTimer);
 if(target===focusTile)return;
 focusTile=target;settleUntil=performance.now()+(reduce?30:405);
 wall.classList.toggle('focused',!!target);
 if(target)wall.dataset.focus=target.s;else delete wall.dataset.focus;
 tiles.forEach(o=>{o.hover=null});
 placeTiles();redraw=true
}
function releaseSpot(){
 clearTimeout(focusTimer);
 focusTimer=setTimeout(()=>{if(!tiles.some(o=>o.down))spotlight(null)},135)
}
wall.addEventListener('pointermove',e=>{
 if(e.pointerType!=='mouse'||e.buttons||tiles.some(o=>o.down))return;
 const x=e.clientX,y=e.clientY;
 if(lastMouse&&Math.hypot(x-lastMouse.x,y-lastMouse.y)<1.5)return;
 lastMouse={x,y};clearTimeout(focusTimer);
 const wait=Math.max(0,settleUntil-performance.now());
 focusTimer=setTimeout(()=>{
  if(tiles.some(o=>o.down))return;
  const el=document.elementFromPoint(x,y);
  const hovered=tiles.find(o=>o.el.contains(el));
  if(hovered)spotlight(hovered);
  else if(!wall.contains(el)||!wait)spotlight(null)
 },wait+180);
});
wall.addEventListener('pointerenter',()=>{clearTimeout(focusTimer);lastMouse=null});
wall.addEventListener('pointerleave',e=>{if(e.pointerType==='mouse')releaseSpot()});
wall.addEventListener('pointerdown',e=>{clearTimeout(focusTimer);if(e.target===wall)spotlight(null)});
document.addEventListener('pointerdown',e=>{if(!wall.contains(e.target))spotlight(null)});
wall.addEventListener('focusin',e=>{if(e.target.matches(':focus-visible'))spotlight(tiles.find(o=>o.c===e.target)||null)});
wall.addEventListener('focusout',e=>{if(!wall.contains(e.relatedTarget))releaseSpot()});
window.addEventListener('blur',()=>spotlight(null));
document.addEventListener('keydown',e=>{if(e.key==='Escape')spotlight(null)});
new ResizeObserver(placeTiles).observe(wall);
const cameraKey=()=>mode?peer:'mg';
async function cloud(o,key){
 if(o.cloud[key])return;
 if(!o.wait[key])o.wait[key]=fetchOne(o.s+'/'+key+'.bin','arrayBuffer').then(buf=>{
   const start=key==='mg'?30000:0;
   if(start)o.colors=new Uint8Array(buf,0,start);
   o.cloud[key]=new Uint32Array(buf,start)
 }).catch(e=>{delete o.wait[key];throw e});
 return o.wait[key]
}
function rotate(o){
 if(mode&&peer==='ref'){o.tip.textContent='Fixed camera';return}
 o.rotate=true;const key=cameraKey(),token=++o.token;
 if(o.cloud.mg&&o.cloud[key]){o.tip.textContent='';redraw=true;return}
 o.tip.textContent='Loading 3D…';
 Promise.all([cloud(o,'mg'),cloud(o,key)]).then(()=>{if(o.token===token){o.tip.textContent='';redraw=true}})
 .catch(()=>{if(o.token===token)o.tip.textContent='Drag to retry'})
}
// In Compare, alternate two fixed loops with two gently orbiting loops.
let tourTime=0,touring=false,orbitOverride=false,preparing=false;
const autoTour=()=>mode===1&&peer!=='ref'&&!reduce&&!navigator.connection?.saveData&&!orbitOverride;
function warmTour(){
 if(!visible||!playing||!autoTour()||preparing||!active.length)return;
 preparing=true;
 const key=peer;
 // Limit concurrent transfers so the visible comparison always loads first.
 (async()=>{
  for(const o of tiles){
   if(!visible||!playing||!autoTour()||peer!==key)return;
   await Promise.all([cloud(o,'mg'),cloud(o,key)])
  }
 })().catch(()=>{}).finally(()=>{preparing=false;if(peer!==key)warmTour()})
}
function setTour(on){
 touring=on;
 if(!orbitOverride)$('orbitAll').setAttribute('aria-pressed',on);
 for(const o of tiles){
  if(on&&!o.rotate&&!o.down)o.tour=true;
  if(!on&&o.tour){o.tour=false;o.yaw=0}
 }
 redraw=true
}
function advanceTour(ms){
 if(!autoTour())return;
 tourTime+=ms;
 if(tourTime>=6000){
  tourTime%=6000;
  const ready=tiles.every(o=>o.cloud.mg&&o.cloud[peer]);
  setTour(!touring&&ready);
  if(!ready)warmTour()
 }
 if(touring)for(const o of tiles)if(o.tour)o.yaw=.68*Math.sin(tourTime*Math.PI/3000)
}
function takeCamera(o){
 if(o.tour){o.tour=false;o.rotate=true}
 o.auto=false
}
function home(o){
 o.auto=o.tour=false;
 o.token++;o.yaw=o.pitch=0;o.zoom=1;o.rotate=false;o.tip.textContent='';redraw=true
}
for(let o of tiles){
 const c=o.c,ratio=e=>{const b=c.getBoundingClientRect();return clamp((e.clientX-b.left)/b.width,.01,.99)};
 c.onpointerenter=e=>{if(e.pointerType==='mouse'&&performance.now()>=settleUntil)o.hover=ratio(e)};
 c.onpointerdown=e=>{
  if(e.button!==0)return;
  const slide=mode&&(e.pointerType!=='mouse'&&Math.abs(ratio(e)-o.cut)<.13||e.shiftKey);
  if(!slide)takeCamera(o);
  o.down={box:c.getBoundingClientRect(),x:e.clientX,y:e.clientY,yaw:o.yaw,pitch:o.pitch,slide};o.hover=slide?ratio(e):o.cut;c.setPointerCapture(e.pointerId)
 };
 c.onpointermove=e=>{
  if(!o.down||o.down.slide){if(mode){o.hover=ratio(e);redraw=true}return}
  let dx=e.clientX-o.down.x,dy=e.clientY-o.down.y;
  if(dx*dx+dy*dy<5)return;
  if(!o.rotate||o.tip.textContent==='Drag to retry')rotate(o);
  o.yaw=o.down.yaw+dx*4.8/o.down.box.width;o.pitch=clamp(o.down.pitch+dy*3.5/o.down.box.height,-1.48,1.48);redraw=true
 };
 c.onpointerup=e=>{if(o.down&&Math.hypot(e.clientX-o.down.x,e.clientY-o.down.y)<4){if(e.pointerType!=='mouse'){spotlight(o===focusTile?null:o)}else if(o!==focusTile){spotlight(o)}else if(!o.down.slide){rotate(o);o.yaw+=.55;redraw=true}}o.down=null;o.hover=e.pointerType==='mouse'&&ratio(e)>.01&&ratio(e)<.99?ratio(e):null};
 c.onpointercancel=()=>{o.down=null;o.hover=null};
 c.onpointerleave=()=>{if(!o.down){o.hover=null;o.tip.textContent=o.rotate?o.tip.textContent:''}};
 c.ondblclick=()=>home(o);
 c.onkeydown=e=>{takeCamera(o);if(e.key==='Home'||e.key==='Escape')home(o);else if(['ArrowRight','ArrowLeft'].includes(e.key)){rotate(o);o.yaw+=e.key==='ArrowRight'?.2:-.2;redraw=true}else return;e.preventDefault()};
 c.addEventListener('wheel',e=>{if(!e.shiftKey)return;e.preventDefault();takeCamera(o);rotate(o);o.zoom=clamp(o.zoom*Math.exp(-e.deltaY*.002),.65,2.3);redraw=true},{passive:false})
}
function toggleOrbit(on){
 $('orbitAll').setAttribute('aria-pressed',on);
 for(let o of tiles){
  if(on){o.tour=false;o.auto=true;rotate(o)}
  else if(o.auto)home(o)
 }
}
$('orbitAll').onclick=()=>{
 const on=$('orbitAll').getAttribute('aria-pressed')!=='true';
 orbitOverride=true;setTour(false);toggleOrbit(on)
};
$('wallReset').onclick=()=>{
 spotlight(null);orbitOverride=false;toggleOrbit(false);tiles.forEach(home);
 tourTime=0;setTour(false);warmTour()
};
function configure(){
 const sim=requestedMode===2;
 $('layerOptions').hidden=requestedMode!==0;$('peers').hidden=!requestedMode;$('startup').hidden=!sim;
 const ref=q('#against option[value=ref]');ref.disabled=sim;ref.hidden=sim;
 if(sim&&$('against').value==='ref')$('against').value='hi';
 if(booted)swap()
}
function setLayer(i){
 level=i;wall.dataset.level=i+1;
 qa('#layers button').forEach((b,k)=>b.setAttribute('aria-pressed',i===k));redraw=true
}
for(let [key,name] of Object.entries({...methods,ref:'Reference'}))if(key!=='mg')$('against').add(new Option(name,key));
tabs($('wallMode'),labels,i=>{requestedMode=i;configure()});
$('wallMode').children[1].click();
tabs($('layers'),short,i=>{setLayer(i);phase=0;syncMovie()});
$('against').onchange=configure;$('includeFirst').onchange=configure;
function showTable(){
 if(!meta)return;
 const s=$('resultPick').value;
 $('board').innerHTML=Object.keys(methods).map(k=>{
   const rows=(s==='all'?ids:[s]).map(id=>meta[id][k]);
   const avg=f=>rows.reduce((z,a)=>z+f(a),0)/rows.length;
   const ms=a=>a.ms.reduce((x,y)=>x+y,0);
   return '<tr class="'+(k==='mg'?'tint':'')+'"><td>'+methods[k]+'</td><td>'+fixed(avg(a=>a.full))+'</td><td>'+fixed(avg(a=>a.fg))+'</td><td>'+avg(a=>ms(a)/a.ms.length).toFixed(1)+' ms</td><td>'+fixed(avg(ms)/1000)+' s</td></tr>'
 }).join('')
}
$('resultPick').add(new Option('Nine-scene mean','all'));for(let s of ids)$('resultPick').add(new Option(scenes[s],s));$('resultPick').onchange=showTable;
const at=(a,t)=>{let x=0;while(x<a.length&&a[x]<=t+.00001)x++;return x};
function times(a){let t=0;return a.ms.map((ms,i)=>t+=(cold||i?ms:0))}
const timedKey=(m,c)=>m+(c?'-cold':'-time');
async function swap(){
 const token=++version,which=requestedMode,m=$('against').value,c=$('includeFirst').checked;
 const prefix=hd?'hd/':'';
 const keys=(which===0?['mg']:which===1?['mg',m]:[timedKey(m,c)]).map(k=>prefix+k);
 $('wallStatus').textContent='';
 const wait=setTimeout(()=>{if(version===token)$('wallStatus').textContent='Loading '+(which?methods[m]||'Reference':'motion')+'…'},250);
 try{
  const [movies,info,coords]=await Promise.all([Promise.all(keys.map(k=>movie(k))),fetchOne('meta.json','json'),fetchOne('trails.bin','arrayBuffer')]);
  if(token!==version)return;
  for(const v of active)v.pause();
  setTour(false);tourTime=0;review=0;
  for(const o of tiles)if(o.hover===null)o.cut=.11;
  meta=info;tracks=new Uint32Array(coords);active=movies;mode=which;peer=m;cold=c;wall.dataset.mode=mode;asked=shown=-1;
  wall.dataset.method=m;wall.dataset.source=movies[0].videoHeight/3;syncMovie();
  if(peer==='ref'&&mode){toggleOrbit(false);orbitOverride=false}
  $('orbitAll').disabled=peer==='ref'&&!!mode;
  for(let [key,value] of memory)if(memory.size>4&&!keys.includes(key)){
   memory.delete(key);value.then(v=>{v.pause();URL.revokeObjectURL(v.src);v.removeAttribute('src');v.load()}).catch(()=>{})
  }
  for(const o of tiles){
    const d=meta[o.s];
    o.name.textContent=mode?methods[peer]||'Reference':scenes[o.s];
    if(mode===2){o.a=times(d[peer]);o.b=times(d.mg);o.duration=Math.max(o.a.at(-1),o.b.at(-1))}
    if(o.rotate){if(peer==='ref'&&mode)home(o);else rotate(o)}
  }
  $('wallHelp').textContent=['Hover or tap to enlarge · Drag to orbit · Double-click to reset the camera.','Matched frames · Mean foreground PSNR · Hover to compare. Drag to orbit. On touchscreens, drag the line.','Each pair shares a measured clock, replayed in one loop. The faster method holds its final frame.'][mode];
  $('wallStatus').textContent='';redraw=true;showTable();warmTour();
  if(!navigator.connection?.saveData){
   const next=mode===0?'hi':mode===1&&peer!=='ref'?timedKey(peer,c):null;
   if(mode===1&&navigator.connection?.effectiveType!=='2g'){
    const idle=async()=>{
      for(let k of (hd?['tr','l2s','ntc']:['tr','l2s','ntc','adamR','warm','lbfgs','ref','hi'])){
        if(token!==version||!visible)return;
        if(!files.has(prefix+k+'.mp4'))await fetchOne(prefix+k+'.mp4','blob',true).catch(()=>{})
      }
    };
    setTimeout(idle,950)
   }
   if(next)setTimeout(()=>{if(token===version&&visible)fetchOne(prefix+next+'.mp4','blob',true).catch(()=>{})},450)
  }
 }catch(e){
   if(token===version&&hd){hd=false;$('sharp').setAttribute('aria-pressed',false);swap();return}
   if(token===version){$('wallStatus').innerHTML='<button>Could not load this view. Retry</button>';$('wallStatus').firstChild.onclick=swap}
 }finally{clearTimeout(wait)}
}
watch($('lab'),on=>{if(on&&!booted){booted=true;swap()}},'420px',true);
watch($('lab'),on=>{visible=on;if(!on)spotlight(null);else warmTour();last=performance.now();redraw=true;syncMovie()});
// Project moving centers and trail samples with a separate camera for each tile.
const points=document.createElement('canvas'),screen=points.getContext('2d'),temp=[0,0,0];
let depth,image,rgba;
function view(o){
 const d=meta[o.s],a=Math.cos(o.yaw),b=Math.sin(o.yaw),r=Math.PI/90+o.pitch,e=Math.cos(r),g=Math.sin(r);
 const sx=o.c.width/2,[dx,dy,dz]=d.offset,m=d.focal*o.scale/640*o.zoom;
 return (u,v,t)=>{
  let x=((u&2047)+t*((v&2047)-(u&2047)))*1.2/2047-.6;
  let y=((u>>>11&2047)+t*((v>>>11&2047)-(u>>>11&2047)))*1.2/2047-.6;
  let z=((u>>>22)+t*((v>>>22)-(u>>>22)))*1.2/1023-.6;
  let h=z*a-x*b,k=h*e+y*g,F=m/(dz-k);
  temp[0]=sx+(x*a+z*b+dx)*F;temp[1]=half+(dy-y*e+h*g)*F;temp[2]=k
 }
}
function bounds(ts,t){
 let a=1;while(a<ts.length-1&&ts[a]<t)a++;
 return [a-1,clamp((t-ts[a-1])/(ts[a]-ts[a-1]),0,1)]
}
function drawPoints(o,key,t,project){
 const w=o.c.width;
 if(w!==points.width||!image){
  points.width=w;points.height=size;depth=new Float32Array(w*size);
  image=screen.createImageData(w,size);rgba=new Uint32Array(image.data.buffer)
 }
 const [j,r]=bounds(meta[o.s].it,t),bits=o.cloud[key],rgb=o.colors;
 depth.fill(-8);rgba.fill(0xfff8f8f8);
 const offsets=[];for(let dy=-3;dy<=3;dy++)for(let dx=-3;dx<=3;dx++)if(dx*dx+dy*dy<=11)offsets.push(dx+w*dy);
 for(let k=0;k<10000;k++){
  let i=j*10000+k;project(bits[i],bits[i+10000],r);
  let x=temp[0]|0,y=temp[1]|0,z=temp[2];if(x<3||x>=w-3||y<3||y>=size-3)continue;
  const col=0xff000000|rgb[3*k]|rgb[3*k+1]<<8|rgb[3*k+2]<<16;
  const xy=x+w*y;
  for(let l=0;l<offsets.length;l++){let index=xy+offsets[l];if(z>depth[index]){depth[index]=z;rgba[index]=col}}
 }
 screen.putImageData(image,0,0);o.ctx.drawImage(points,0,0)
}
function drawTrails(o,t,project){
 const [j,r]=bounds(meta[o.s].ts,t),c=o.ctx,offset=o.i*36*256+128*level;
 const first=Math.max(0,j-9);
 c.lineJoin='round';c.lineCap='round';
 for(let k=0;k<128;k+=level?3:2){
   let id=offset+k;
   let hue=(k*2.13+182)%350;
   c.beginPath();
   for(let f=first;f<=j;f++){let v=tracks[id+256*f];project(v,v,0);c.lineTo(temp[0],temp[1])}
   project(tracks[id+256*j],tracks[id+256*(j+1)],r);c.lineTo(temp[0],temp[1]);
   c.strokeStyle='hsla('+hue+',84%,45%,.75)';c.lineWidth=level?3.3:2.1;c.stroke();
   c.beginPath();c.arc(temp[0],temp[1],level?5.4:2.7,0,7);
   c.fillStyle='hsl('+hue+',81%,43%)';c.fill();
   if(level){c.strokeStyle='white';c.lineWidth=1.5;c.stroke()}
 }
}
const stills=[document.createElement('canvas'),document.createElement('canvas')];
function storeFrame(v,i){
 let c=stills[i];if(c.width!==v.videoWidth||c.height!==v.videoHeight){c.width=v.videoWidth;c.height=v.videoHeight}
 c.getContext('2d',{alpha:false,willReadFrequently:true}).drawImage(v,0,0)
}
function paint(o,j){
 const d=meta[o.s],c=o.ctx,w=o.c.width,cut=Math.round(w*o.cut),i=o.i;
 let frame=1+Math.round(j*(d.n-1)/89),left=frame,right=frame;
 if(mode===2){
  let time=o.duration*j/89;left=at(o.a,time);right=at(o.b,time);
  o.info[0].textContent='f '+left;o.info[1].textContent='f '+right;
  o.el.dataset.elapsed=(time/1000).toFixed(1)+' s'
 }else if(mode===1){
  o.info[0].textContent=peer==='ref'?'':fixed(d[peer].fg)+' dB';o.info[1].textContent=fixed(d.mg.fg)+' dB'
 }
 o.scale=Math.min(w,size);
 const project=view(o),orbit=(o.rotate||o.tour)&&o.cloud.mg&&o.cloud[cameraKey()];
 c.fillStyle='#f8f8f8';c.fillRect(0,0,w,size);
 function side(key,t,ours){
  if(orbit){drawPoints(o,key,t,project);return}
  const atlas=stills[mode===1&&!ours?1:0],side=atlas.height/3;
  let x=(i%3+(mode===2&&ours?3:0))*side,y=Math.floor(i/3)*side;
  c.drawImage(atlas,x,y,side,side,(w-o.scale)/2,half-o.scale/2,o.scale,o.scale)
 }
 if(!mode){
  c.globalAlpha=level?.50:1;side('mg',right,true);c.globalAlpha=1;drawTrails(o,right,project)
 }else{
  side('mg',right,true);c.save();c.beginPath();c.rect(0,0,cut,size);c.clip();side(peer,left,false);c.restore();
  o.el.style.setProperty('--cut',(100*o.cut).toFixed(2)+'%')
 }
}
// Hold MG4D in motion, compare both sides of one frozen frame, then resume.
const holdMs=2000,wipeMs=1350,cycleMs=2*(holdMs+wipeMs);
let review=0;
function swipe(){
 const x=clamp(Math.min(review-holdMs,cycleMs-review)/wipeMs,0,1);
 return .11+.78*x*x*(3-2*x)
}
function syncMovie(){
 if(!active.length)return;
 const v=active[0];v.at=-1;
 if(mode||!playing||!visible){v.pause();return}
 v.playbackRate=speed;v.currentTime=phase*3;
 v.play().catch(()=>{if(active[0]===v&&visible&&v.paused)v.blocked=true})
}
function play(on){
 playing=on;syncMovie();if(on)warmTour();$('wallPlay').textContent=on?'Ⅱ':'▶';last=performance.now()
}
$('wallPlay').onclick=()=>play(!playing);
$('wallBar').oninput=e=>{play(false);review=0;phase=+e.target.value/90;redraw=true};
$('wallSpeed').onclick=e=>{speed=speed===1?.5:speed===.5?.25:1;e.target.textContent=speed+'×';if(active[0])active[0].playbackRate=speed};
play(playing);
function tick(now){
 requestAnimationFrame(tick);
 const dt=clamp(now-last,0,110);last=now;
 if(!visible||!active.length)return;
 const native=playing&&!mode&&!active[0].blocked;
 if(mode&&playing&&shown>=0&&!reduce)review=(review+dt)%cycleMs;
 const frozen=mode&&playing&&review>=holdMs;
 const advance=playing&&!frozen&&shown>=0;
 if(advance)advanceTour(dt*speed);
 if(native){
  const v=active[0],p=v.currentTime/3;
  if(!mode&&phase>.8&&p<.2&&$('alternate').checked)setLayer(1-level);
  phase=p;asked=Math.min(89,Math.floor(phase*90))
 }else if(advance){
  phase+=dt*speed/3000;
  if(phase>=1){phase%=1;if(!mode&&$('alternate').checked)setLayer(1-level)}
 }
 const target=Math.min(89,Math.floor(phase*90));
 const complete=active.every(v=>v.readyState>=2&&!v.seeking);
 if(!frozen&&complete&&asked!==shown&&asked>=0){
   active.forEach(storeFrame);shown=asked;redraw=true;
   $('wallBar').value=shown;$('wallCount').textContent=(shown/30).toFixed(1)+' s';
   for(const o of tiles)if(o.el.firstChild.nextSibling?.tagName==='IMG')o.el.querySelector('img').remove()
 }
 if(!native&&!frozen&&complete&&asked!==target){
  asked=target;
  for(const v of active)if(v.at!==asked){v.currentTime=(asked+.15)/30;v.at=asked}
 }
 if(shown<0)return;
 for(const o of tiles){
  const desired=o.hover??swipe(),prior=o.cut;
  if(mode){
   if(o.hover!==null)o.returning=true;
   if(o.returning&&o.hover===null&&Math.abs(desired-prior)<.003)o.returning=false;
   o.cut=o.returning&&o.hover===null?prior+(desired-prior)*Math.min(1,dt*.022):desired
  }
  if(o.auto&&advance&&o.cloud[cameraKey()])o.yaw+=dt*.0006*speed;
  if(redraw||Math.abs(prior-o.cut)>.00015||((o.auto||o.tour)&&advance))paint(o,shown)
 }
 redraw=false
}
requestAnimationFrame(tick);
function driver(section,bar,render){
 const [toggle,replay,plus]=qa('#'+bar+' button'),slider=q('#'+bar+' input'),label=q('#'+bar+' output');
 let visible=false,last=0,playing=!reduce,t=0,end=1,speed=1,ready=false,dirty=false,loop=true;
 function mark(){toggle.textContent=playing?'Ⅱ':'▶'}
 function draw(dt=0){if(!ready)return;slider.value=t;label.textContent=render(t,dt);dirty=false}
 function start(run){playing=run;mark();last=performance.now();if(t>=end&&run)t=0;dirty=true}
 toggle.onclick=()=>start(!playing);
 if(!plus)replay.onclick=()=>{t=0;start(true)};
 slider.oninput=()=>{start(false);t=+slider.value;draw()};
 function tick(now){
   if(visible&&ready){
     const dt=playing?clamp(now-last,0,90)/1000:0;
     if(playing){t+=dt*speed;if(t>end){if(loop)t=0;else{t=end;start(false)}}dirty=true}
     if(dirty)draw(dt)
   }
   last=now;requestAnimationFrame(tick)
 }
 watch($(section),on=>{visible=on;dirty=true;last=performance.now()});mark();requestAnimationFrame(tick);
 return {set(n,s,repeat=true,init=0){end=n;speed=s;t=init;loop=repeat;slider.max=n;slider.step='any';ready=true;dirty=true;draw()},clear(){ready=false},refresh(){dirty=true},get active(){return visible&&ready},get fraction(){return t/end},start}
}

let shape=0,steps=0,shapeData,shapeID=0,yaw=-.25,tilt=.07,zoom=1;
const fit=driver('fit','fitTime',drawShape),forms=qa('#sculpt canvas');
const fitPointers=new Set(),orbitPeriod=24;
let orbitFrom=0;
function holdOrbit(){orbitFrom=performance.now()+1800}
function centerFit(){yaw=-.25;tilt=.07;zoom=1;holdOrbit();fit.refresh()}
for(let c of forms){
 let down=null;
 c.onpointerdown=e=>{if(!e.isPrimary)return;c.setPointerCapture(e.pointerId);fitPointers.add(e.pointerId);down=[e.clientX,e.clientY,yaw,tilt]};
 c.onpointermove=e=>{if(down&&fitPointers.has(e.pointerId)){yaw=down[2]+4*(e.clientX-down[0])/c.clientWidth;tilt=clamp(down[3]+3*(e.clientY-down[1])/c.clientHeight,-1.5,1.5);fit.refresh()}};
 c.onlostpointercapture=c.onpointercancel=c.onpointerup=e=>{if(fitPointers.delete(e.pointerId)){down=null;holdOrbit()}};c.ondblclick=centerFit;
 c.onkeydown=e=>{if(e.key==='Home')centerFit();else if(e.key.startsWith('Arrow')){holdOrbit();yaw+=e.key==='ArrowLeft'?-.2:.2;fit.refresh();e.preventDefault()}};
 c.addEventListener('wheel',e=>{if(!e.shiftKey)return;e.preventDefault();holdOrbit();zoom=clamp(zoom*Math.exp(-e.deltaY*.002),.6,2);fit.refresh()},{passive:false})
}
function drawShape(t,dt){
 // Advance one shared camera in playback time, independent of target frame wraps.
 if(dt&&!reduce&&!fitPointers.size&&performance.now()>=orbitFrom)yaw+=2*Math.PI*dt/orbitPeriod;
 const j=Math.min(72,Math.floor(t)),{n,err,xyz,colors}=shapeData;
 const a=Math.cos(yaw),b=Math.sin(yaw),d=Math.sin(tilt),e=Math.cos(tilt);
 function locations(block){
   return Array.from({length:n},(_,i)=>{
    const k=((block*73+j)*n+i)*3,x=xyz[k]/20000,y=xyz[k+1]/20000,z=xyz[k+2]/20000;
    const u=x*a+z*b,v=z*a-x*b,h=v*e+y*d,f=510*zoom/(1-.24*h);
    return [320+u*f,320-(y*e-v*d)*f,h,i]
   }).sort((a,b)=>a[2]-b[2])
 }
 const target=locations(0);
 forms.forEach((canvas,r)=>{
  const c=canvas.getContext('2d');c.clearRect(0,0,640,640);
  c.fillStyle='#d6dfeb';c.beginPath();for(let [x,y] of target){c.moveTo(x+8,y);c.arc(x,y,8,0,7)}c.fill();
  for(let [x,y,z,i] of locations(1+steps*4+r)){
    c.fillStyle=colors[i];c.beginPath();c.arc(x,y,clamp((9+z*5)*zoom,4,18),0,Math.PI*2);c.fill()
  }
  canvas.parentElement.querySelector('output').textContent='Error '+(err[steps][r][j]*100).toFixed(2)+'%'
 });
 return j+' / 72'
}
const shapes=new Map()
function shapePack(id,low=false){
 if(!shapes.has(id))shapes.set(id,Promise.all([get('form'+id+'.json?v=fitHistory2',false,low),get('form'+id+'.bin?v=fitHistory2',true,low)])
   .catch(e=>{shapes.delete(id);throw e}))
 return shapes.get(id)
}
async function openShape(low=false){
 let token=++shapeID;fit.clear();
 try{
  let [s,b]=await shapePack(shape,low);
  if(token!==shapeID)return;shapeData=s;s.xyz=new Int16Array(b);
  s.colors=Array.from({length:s.n},(_,i)=>{
   const [x,y,z]=[0,1,2].map(k=>s.xyz[3*i+k]/20000);
   return 'hsl('+((225-145*y+110*x+80*z+shape*46)%360)+',80%,'+clamp(49+z*20+y*6,36,62)+'%)'
  });
  fit.set(73,12,true,9)
 }catch(e){if(token===shapeID){shapeID=0;q('#fitTime output').textContent='Select to retry'}}
}
tabs($('fitCases'),['Jellyfish','Trefoil knot','Bloom'],i=>{shape=i;centerFit();openShape()});
tabs($('fitBudget'),['1 step','4 steps'],i=>{steps=i;fit.refresh()});
ahead(hero,()=>{if(!shapeID)openShape(true)})
ahead($('shared-motion'),async()=>{await shapePack(1,true);await shapePack(2,true)})
watch($('fit'),()=>{if(!shapeID)openShape()},'1000px',true);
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