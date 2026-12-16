async function mount(host,slot,update){
 const root=host.shadowRoot||host.attachShadow({mode:'open'})
 root.innerHTML="<style>*{box-sizing:border-box}[hidden]{display:none!important}\n:host{display:block;position:relative;color:#192033;font:15px/1.45 \"Segoe UI\",Arial,sans-serif;--blue:#145dd2}\n.flex,#top,#bottom,.group{display:flex;align-items:center;flex-wrap:wrap;gap:6px}\n#top,#bottom{justify-content:space-between;gap:8px}\n#top{margin:0 0 12px}#bottom{margin-top:8px}#stage{position:relative;display:grid;place-items:center;background:white}#stage:fullscreen canvas{max-height:100vh;object-fit:contain}\n#stage:fullscreen{width:100%;height:100%;background:white}canvas{width:100%;height:auto;display:block;touch-action:pan-y;cursor:grab}canvas:active{cursor:grabbing}\n#load{position:absolute;top:45%;color:#526279}button,select{font:600 14px/1.35 \"Segoe UI\",Arial,sans-serif;cursor:pointer;background:transparent;border:none;color:#495468;padding:8px 13px;border-radius:22px;white-space:nowrap}\nbutton:hover,button[aria-pressed=true],#nav .on{background:#ebf2ff;color:#104db7}.on,#replay,#play{background:#175acc;color:white}\n#play{width:36px;height:36px;padding:0;flex:none}#replay:hover,#play:hover{background:#10419a}\n.group{gap:2px}#modes,#factor,#race,#bset{background:#f4f6fa;border-radius:22px}select{border:1px solid #dfe4ec;background:white}#fieldbar{gap:10px}\n#bar{flex-wrap:nowrap;margin-top:14px;gap:13px}input{accent-color:#175acc;min-width:0}#time{flex:1}output{font:14px Consolas,monospace;white-space:nowrap}#tools label{display:flex;align-items:center;gap:6px;font-size:13px;color:#667187}#tools input{width:90px}#cam button{font-size:13px}#full{font-size:20px;padding:3px 8px}#config:disabled{opacity:.6;cursor:default}#framing{color:#1651ae}\n@media(max-width:850px){button,select,#cam button{font-size:12px;padding:7px 9px}#top,#bottom{justify-content:center}#bar{gap:5px}#tools input{width:60px}#nav{justify-content:center}#play{height:32px;width:32px}output{font-size:12px}#nav button{padding:6px 7px}#tools label{gap:3px;font-size:12px}}\n</style><div id=\"top\">\n<div class=\"group\" id=\"nav\"></div>\n<div class=\"group\" id=\"modes\"><button class=\"on\">Split</button><button>Gaussians</button><button>Anchors</button><button>Overlay</button></div>\n<div class=\"group\"><button id=\"framing\" hidden>Fit full scene</button><button id=\"config\"></button></div>\n<div class=\"group\" id=\"factor\" hidden><button>1×</button><button>6×</button><button class=\"on\">12×</button><button>20×</button></div>\n<div id=\"fieldbar\" class=\"group\" hidden><select id=\"frameSelect\" aria-label=\"Source frame\"></select><button id=\"replay\">▶　Replay 25 steps</button></div>\n<div class=\"group\" id=\"clips\" hidden><button class=\"on\">Juggling</button><button>Football</button></div>\n<div class=\"group\" id=\"bset\" hidden><button class=\"on\">Methods</button><button>Step budget</button></div>\n<div class=\"group\" id=\"race\" hidden><button class=\"on\">Same frame</button><button>Measured time</button></div>\n<div id=\"modeNote\" hidden></div></div>\n<div id=\"stage\"><canvas width=\"1920\" height=\"960\" id=\"view\"></canvas><div id=\"load\">Loading…</div></div>\n<div id=\"bar\" class=\"flex\"><button id=\"play\" title=\"Play / pause\">▶</button><input type=\"range\" id=\"time\" min=\"0\" max=\"148\" aria-label=\"Seek\"><output id=\"count\"></output><button id=\"speed\">0.5×</button><button id=\"full\" aria-label=\"Full screen\" title=\"Full screen\">⛶</button></div>\n<div id=\"bottom\"><div class=\"group\" id=\"cam\"><button id=\"orbit\" aria-pressed=\"false\">Auto orbit</button><button id=\"reset\">Reset view</button><button id=\"trails\" aria-pressed=\"true\">Trails</button><button id=\"links\" aria-pressed=\"true\">Links</button></div>\n<div id=\"tools\" class=\"flex\"><label>History <input type=\"range\" id=\"hist\" min=\"4\" step=\"2\" max=\"72\" value=\"30\"><output id=\"nh\"></output></label><label>Density <input type=\"range\" id=\"density\" min=\"15\" max=\"420\" step=\"5\" value=\"175\"><output id=\"nd\"></output></label></div>\n<span hidden id=\"help\" class=\"hint\"></span></div>\n<div hidden><div id=\"tabs\"></div><footer><div id=\"desc\"></div></footer><span id=\"name\"></span><span id=\"meta\"></span><span id=\"caption\"></span><span id=\"visible\"></span></div>"
 let active=false,lastDraw=0
 const BANK=slot===2?window.getBench():[null]
 const upd=slot!==1?{chosen:[],init:'',fine:'',coarse:''}:update
 const UP={...upd}
 const SOURCES=slot===0?[{"file":"vrheadset","label":"VR headset"},{"file":"cook_spinach","label":"Cook spinach"},{"file":"coffee_martini","label":"Coffee martini"},{"file":"cut_roasted_beef","label":"Cut beef"}]:slot===2?[{label:'Speed'}]:[]
 const ALT=[]
const $=id=>root.getElementById(id),canvas=$('view'),ctx=canvas.getContext("2d",{alpha:false,willReadFrequently:slot===0}),PI=Math.PI;
let data=null,playing=false,t=0,historyFrames=30,density=155,angle=0,tilt=.06,zoom=1,sp=.5,trails=true,orbit=false,focus=0,token=0,dirty=true;
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const n2=x=>('00'+x).slice(-3);
let X,Y,Z,P,W,H,cx,cy,F,R,C,S,ca,sa;
function project(x,y,z){
 let a=C*x+S*z,b=-S*x+C*z,d=R+b*ca-y*sa;
 P=F/d;X=cx+a*P;Y=cy-(y*ca+b*sa)*P;Z=d
}
function line3(x,y,z){project(x,y,z);ctx.lineTo(X,Y)}
function floorGrid(y){
 ctx.save();ctx.lineWidth=.8*W/1300;
 const g=ctx.createRadialGradient(cx,cy,1,cx,cy,W*.43);g.addColorStop(0,'#77879a4d');g.addColorStop(1,'#8abbbc00');ctx.strokeStyle=g;
 for(let i=-8;i<=8;i++){
  ctx.beginPath();line3(i*.25,y,-1.8);line3(i*.25,y,1.8);ctx.stroke();
  ctx.beginPath();line3(-2,y,i*.25);line3(2,y,i*.25);ctx.stroke()
 }
 for(let r of [.7,1.1]){
  ctx.beginPath();for(let i=0;i<=120;i++)line3(r*Math.cos(i*PI/60),y,r*Math.sin(i*PI/60));ctx.stroke();
 }
 ctx.restore();
}
function panel(pos,width,kind){
 if(!data)return;
 pos=clamp(pos,0,data.frames-1);
 const i=Math.floor(pos),mix=pos-i,hist=historyFrames/data.step;
 const {n,frames,xyz,colors,ids,palette,sizes}=data;
 W=width;H=canvas.height;cx=W*.5;cy=H*.539;C=Math.cos(angle);S=Math.sin(angle);ca=Math.cos(tilt);sa=Math.sin(tilt);R=5;F=R*H*zoom*(W/H<1.4?.74:.76);
 let g=ctx.createRadialGradient(cx,cy,0,cx,cy,W*.68);g.addColorStop(0,'#ffffff');g.addColorStop(.58,'#fcfdff');g.addColorStop(1,'#fff');
 ctx.fillStyle=g;ctx.fillRect(0,0,W,H);
 floorGrid(data.floor);
 const unit=H/900;

 const Xs=data.x,Ys=data.y,Ds=data.d,sz=data.r,ord=data.order,first=i*n*3;
 for(let j=0;j<n;j++){
  let k=first+j*3;
  let h=mix?k+3*n:k;
  project(xyz[k]+mix*(xyz[h]-xyz[k]),xyz[k+1]+mix*(xyz[h+1]-xyz[k+1]),xyz[k+2]+mix*(xyz[h+2]-xyz[k+2]));Xs[j]=X;Ys[j]=Y;Ds[j]=Z;sz[j]=P*sizes[j];
 }
 ord.sort((a,b)=>Ds[b]-Ds[a])
 const m=Math.min(ids.length,density);
 function lines(front){
  if(!trails||pos===0)return
  const count=Math.min(i,hist)
  ctx.lineJoin='round';ctx.lineCap='round';
  for(let j=0;j<m;j++){
   let v=ids[j];
   if(front&&Ds[v]>R+.15)continue;
   ctx.strokeStyle=palette[j];ctx.fillStyle=palette[j]
   const k0=((i-count)*n+v)*3;
   project(xyz[k0],xyz[k0+1],xyz[k0+2]);let x=X,y=Y,dist=0
   for(let r=1;r<=count;r++){
    const k=k0+r*n*3;
    project(xyz[k],xyz[k+1],xyz[k+2])
    let a=(r+hist-count-mix)/hist;
    dist+=Math.hypot(X-x,Y-y)
    ctx.lineWidth=(front?1.2:1.3+1.72*a)*unit;
    ctx.globalAlpha=(front?.27:.95)*a**.85;
    ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(X,Y);ctx.stroke();
    x=X;y=Y;
   }
   if(mix){
    ctx.lineWidth=2.61*unit;ctx.globalAlpha=front?.27:.95;
    ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(Xs[v],Ys[v]);ctx.stroke();
    dist+=Math.hypot(Xs[v]-x,Ys[v]-y);x=Xs[v];y=Ys[v];
   }
   ctx.globalAlpha=(front?.98:.86)*Math.min(1,dist/15);
   ctx.beginPath();ctx.arc(x,y,2.65*unit,0,2*PI);ctx.fill();
  }
  ctx.globalAlpha=1
 }
 if(kind!==2)lines(false);
 const off=i*n;
 for(let j=0;j<n;j++){
   const b=ord[j];
   if(kind===2&&j%3)continue;
   const x=Xs[b],y=Ys[b],r=sz[b];
   ctx.fillStyle=kind===2?'#64758b':colors[b];ctx.globalAlpha=kind===2?.17:data.opacity[b];
   ctx.beginPath();ctx.arc(x,y,r,0,PI*2);ctx.fill();
 }
 ctx.globalAlpha=1;if(kind!==2)lines(true);

 const nodes=data.nodes,pts=data.cp;
 if(kind>1){
    const xyzA=(j,k)=>{let b=3*(nodes.length*k+j);project(pts[b],pts[b+1],pts[b+2]);return [X,Y,Z]};
    const now=nodes.map((v,j)=>{let b=3*(nodes.length*i+j),h=mix?b+3*nodes.length:b;project(pts[b]+mix*(pts[h]-pts[b]),pts[b+1]+mix*(pts[h+1]-pts[b+1]),pts[b+2]+mix*(pts[h+2]-pts[b+2]));return [X,Y,Z]});
    let sel=-1;
    if(hover&&hover[0]>=shift&&hover[0]<shift+W){
      let ds=32;now.forEach(([x,y],j)=>{let r=Math.hypot(x+shift-hover[0],y-hover[1]);if(r<ds){sel=j;ds=r}})
    }
    if(links){ctx.strokeStyle='#44728d99';ctx.lineWidth=1.6;ctx.beginPath()
     for(const [a,b] of data.links){let [x,y]=now[a],[u,v]=now[b];if(Math.hypot(x-u,y-v)>H*.17)continue;ctx.moveTo(x,y);ctx.lineTo(u,v)}ctx.stroke()}
    if(trails)for(let j=0;j<nodes.length;j++){
       let p=xyzA(j,Math.max(0,i-hist));ctx.strokeStyle=data.cpal[j];ctx.lineCap='round';
       for(let l=Math.max(0,i-hist)+1;l<=i+(mix>0);l++){
         let q=l>i?now[j]:xyzA(j,l),a=clamp(1-(pos-l)/hist,0,1)
         ctx.globalAlpha=(sel<0||sel===j?.91:.18)*a;ctx.lineWidth=1.5+3.3*a;ctx.beginPath();ctx.moveTo(p[0],p[1]);ctx.lineTo(q[0],q[1]);ctx.stroke();p=q
       }
    }
    ctx.globalAlpha=1
    if(sel>=0){
       let [x,y]=now[sel],cnt=0;ctx.strokeStyle='#468bd57d';ctx.lineWidth=1;ctx.fillStyle='#2864cd'
       for(let j=0;j<n;j++)if(data.members[j]===sel){cnt++;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(Xs[j],Ys[j]);ctx.stroke();ctx.fillRect(Xs[j]-2,Ys[j]-2,4,4)}
       label('Anchor '+nodes[sel]+'   /   '+cnt+' linked samples',W-35,H-40,22,'#2154a9','right',500,true)
    }
    now.forEach(([x,y,z],j)=>{let rad=(j===sel?11:7.3)*R/z;ctx.beginPath();ctx.arc(x,y,rad,0,2*PI);ctx.fillStyle=data.cpal[j];ctx.fill();ctx.strokeStyle='#fff';ctx.lineWidth=j===sel?3:1.5;ctx.stroke()})
 }
}
function label(s,x,y,size,color='#edf4ff',align='left',weight=500,mono=false){
 ctx.font=weight+' '+size+'px '+(mono?'Consolas,monospace':'"Segoe UI",Arial');ctx.fillStyle=color;ctx.textAlign=align;ctx.fillText(s,x,y)
}
let tab=0,mode=0,links=true,shift=0,hover=null,amp=4
function read64(s){
 if(Uint8Array.fromBase64)return Uint8Array.fromBase64(s).buffer
 const raw=atob(s),bytes=new Uint8Array(raw.length)
 for(let i=0;i<raw.length;i++)bytes[i]=raw.charCodeAt(i)
 return bytes.buffer
}
for(const k of ['init','fine','coarse'])UP[k]=new Float32Array(read64(UP[k]))
let frameIdx=-1,iter=25,probe=-1,probePts=[],ampField=12,fieldFrame=120
const stageData=UP.delta?new Int16Array(read64(UP.delta)):null, fromData=UP.starts?new Float32Array(read64(UP.starts)):null
function arrow(x,y,b,c,col,gain=1){
 const dx=b-x,dy=c-y,len=Math.hypot(dx,dy),d=Math.max(.001,len),u=dx/d,v=dy/d;
 ctx.fillStyle='#98a4b4';ctx.beginPath();ctx.arc(x,y,2.1*gain,0,2*PI);ctx.fill()
 if(len<.5)return;
 const h=Math.min(len*.52,7.4*gain)
 ctx.lineWidth=2.4*gain;ctx.lineCap='round';ctx.strokeStyle=col;ctx.fillStyle=col;
 ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(b-u*h*.68,c-v*h*.68);ctx.stroke()
 ctx.beginPath();ctx.moveTo(b,c);ctx.lineTo(b-h*u-h*.52*v,c-h*v+h*.52*u);ctx.lineTo(b-h*u+h*.52*v,c-h*v-h*.52*u);ctx.fill()
}
function field(f,coarse){
 W=960;H=960;cx=297;cy=491;R=5;F=R*568*zoom;C=Math.cos(angle);S=Math.sin(angle);ca=Math.cos(tilt);sa=Math.sin(tilt)
 const detail=frameIdx>=0,step=detail?Math.round(iter):25
 const start=UP.n*3*(detail?frameIdx:f-1),vec=coarse?UP.coarse:UP.fine,p=detail?fromData:UP.init
 const col=coarse?'#006fae':'#d25317',bg=coarse?'#f0f8ff':'#fff6ec',muted='#546378'
 const pts=[],buff=[];let mx=0,my=0
 const offset=(((frameIdx*25+step-1)*2+coarse)*UP.n)*3
 const sc=1/(200000*UP.size)
 for(let j=0;j<UP.n;j++){
    const k=start+j*3,x=p[k],y=p[k+1],z=p[k+2],i=offset+j*3
    project(x,y,z);let u=X,v=Y
    let dx=detail?(step?stageData[i]*sc:0):vec[k],dy=detail?(step?-stageData[i+1]*sc:0):vec[k+1],dz=detail?(step?stageData[i+2]*sc:0):vec[k+2]
    project(x+ampField*dx,y+ampField*dy,z+ampField*dz)
    pts.push([u,v,X-u,Y-v,Math.hypot(dx,dy,dz)])
    mx+=u;my+=v
 }
 let by=pts.map(v=>v[1]).sort((a,b)=>a-b),bx=pts.map(v=>v[0]).sort((a,b)=>a-b)
 mx=280-(bx[1]+bx[bx.length-2])/2;my=478-(by[1]+by[by.length-2])/2
 for(const q of pts){q[0]+=mx;q[1]+=my}
 if(!coarse)probePts=pts
 ctx.fillStyle='#fff';ctx.fillRect(0,0,W,H)
 label(coarse?'L₂   Anchor correction':'L₁   Fine correction',36,64,39,col,'left',650)
 label(coarse?'Shared motion projected to Gaussians':'Individual Gaussian updates',36,106,24,muted)
 label('Step '+step+' / 25',916,62,27,'#23324b','right',600,true)
 label('Frame '+n2(f),916,103,23,muted,'right',500,true)
 ctx.save();ctx.beginPath();ctx.rect(0,116,552,730);ctx.clip()
 for(const [x,y] of pts){ctx.fillStyle='#c0c9d675';ctx.beginPath();ctx.arc(x,y,3.6,0,2*PI);ctx.fill()}
 const seen=new Set()
 for(const [x,y,dx,dy] of pts){
    let a=(x/16|0)+500*(y/16|0);if(seen.has(a))continue;seen.add(a)
    ctx.globalAlpha=.84;arrow(x,y,x+dx,y+dy,col)
 }
 ctx.restore()
 let ix=probe
 if(ix<0){
    let d=1e9
    for(let j=0;j<pts.length;j++){const [x,y]=pts[j],v=Math.hypot(x-279,y-403);if(v<d){ix=j;d=v}}
 }
 let [px,py]=pts[ix]
 const side=144,xx=558,yy=258,L=368,mult=L/side
 ctx.strokeStyle=col;ctx.lineWidth=2.2;ctx.strokeRect(px-side/2,py-side/2,side,side)
 ctx.save();ctx.strokeStyle=col+'65';ctx.setLineDash([6,6]);ctx.beginPath();ctx.moveTo(px+side/2,py-side/2);ctx.lineTo(xx,yy);ctx.moveTo(px+side/2,py+side/2);ctx.lineTo(xx,yy+L);ctx.stroke();ctx.restore()
 label('Local detail',xx,yy-24,24,'#26374c','left',600)
 label(mult.toFixed(1)+'×',xx+L,yy-24,24,muted,'right',500,true)
 ctx.save();ctx.beginPath();ctx.roundRect(xx,yy,L,L,18);ctx.fillStyle=bg;ctx.fill();ctx.clip()
 const near=pts.map(([x,y],j)=>[Math.hypot(x-px,y-py),j]).sort((a,b)=>a[0]-b[0])
 const picked=[]
 for(let [d,j] of near){
    let [x,y,dx,dy]=pts[j];x=(x-px)*mult+xx+L/2;y=(y-py)*mult+yy+L/2
    if(x<xx+16||x>xx+L-16||y<yy+16||y>yy+L-16||picked.some(([u,v])=>Math.hypot(u-x,v-y)<43))continue
    picked.push([x,y]);arrow(x,y,x+dx*mult,y+dy*mult,col,1.55)
 }
 ctx.restore()
 label('Vector scale',xx,699,25,muted);label(ampField+'×',xx+L,699,28,col,'right',600,true)
 let avg=pts.reduce((sum,q)=>sum+q[4],0)/pts.length*UP.size
 label('Mean length',xx,752,25,muted);label(avg.toFixed(5),xx+L,752,28,col,'right',600,true)
 ctx.fillStyle='#e5eaf0';ctx.fillRect(35,856,888,1)
 label('Juggling    /    S1 · K25',36,912,25,'#34455b','left',500,true)
 arrow(603,903,649,903,col,1.25);label('Cumulative shift',670,912,24,muted)
}
function draw(pos){
 if(tab===2){benchDraw();return}
 if(!data)return
 let f=clamp(Math.round(pos*data.step),tab===1?1:0,lastFrame())
 for(let j=0;j<(tab===1||mode===0?2:1);j++){
   let w=tab===1||mode===0?960:1920,k=mode||j+1
   shift=w*j;ctx.save();ctx.translate(shift,0);ctx.beginPath();ctx.rect(0,0,w,960);ctx.clip();
   if(tab===1)field(f,j)
   else{
    panel(pos,w,k)
    label(['','L₁    /    Fine Gaussians','L₂    /    Coarse anchors','L₁ + L₂    /    Overlay'][k],36,60,34,k===2?'#2154a9':'#141c2b','left',600)
    label(k===2?data.nodes.length+' foreground anchors   ·   4,096 total':data.n.toLocaleString('en-US')+' foreground samples   ·   '+data.total.toLocaleString('en-US')+' total',36,98,22,'#5a6d85','left',500,true)
    label((data.dataset?data.dataset+'   /   ':'')+data.label+'   /   '+data.setting,36,924,23,'#415574','left',500,true)
   }
   if(tab!==1)label(n2(f),w-36,58,25,'#34465d','right',500,true)
   ctx.restore()
 }
 if(tab===1||!mode){ctx.fillStyle='#e2e8ef';ctx.fillRect(959,0,2,960)}
 if(tab===1&&frameIdx>=0){$('time').value=Math.round(iter);$('count').textContent=Math.round(iter)+' / 25';return}
 $('time').value=f;$('count').textContent=n2(f)+' / '+n2(lastFrame())
}


let fullFrame=false
function lastFrame(){return slot===0&&data?(data.frames-1)*data.step:148}
function framePlayers(wide){
 fullFrame=wide;
 $('framing').hidden=tab!==0||!data||data.label!=='Football'
 if($('framing').hidden)return
 $('framing').textContent=wide?'Frame players':'Fit full scene'
 const s=data.world/2.12,ctr=[-.25,.89,-.31]
 for(let key of ['xyz','cp']){
   const raw=data[key+'Original']??=data[key]
   data[key]=wide?raw:raw.map((v,i)=>v*s+(data.origin[i%3]-ctr[i%3])/2.12)
 }
 data.floor=wide?-data.origin[1]/data.world:-.89/2.12
 zoom=wide?1:data.zoom;dirty=true
}
$('framing').onclick=()=>framePlayers(!fullFrame)

async function openScene(id,swap=false){
 const job=++token;
 let meta=swap&&ALT[id]&&data.stride===SOURCES[id].stride?ALT[id]:SOURCES[id];
 $('load').hidden=false;$('load').textContent="Decoding points…";
 for(const [i,el] of [...$('nav').children].entries())el.classList.toggle('on',i===id);
 if(slot===0){
   if(!meta.src){
     try{
       meta=SOURCES[id]={...meta,...await sceneInfo(meta.file)};
     }catch(e){if(job===token)$('load').textContent='Select a scene to retry.';return}
   }
   if(job!==token)return;
 }
 const buf=await new Response(new Blob([read64(meta.src)]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
 if(token!==job)return;
 let n=meta.n,N=meta.frames*n*3, q=new Int16Array(buf,0,N),rgb=new Uint8Array(buf,N*2,n*3),xyz=new Float32Array(N);
 for(let i=0;i<N;i++){if(i>=n*3)q[i]+=q[i-n*3];xyz[i]=q[i]/10000}
 let colors=[],opacity=new Float32Array(n),sizes=new Float32Array(n);
 const info=new Uint8Array(buf,N*2+3*n,2*n)
 for(let i=0;i<n;i++){
  let r=i*3;colors.push('rgb('+rgb[r]+','+rgb[r+1]+','+rgb[r+2]+')')
  opacity[i]=.52+.48*info[i*2]/255;sizes[i]=(.0008+info[i*2+1]*.000037)
 }
 const prev=swap?t*data.step:0;
 data={...meta,xyz,colors,opacity,sizes,order:Uint32Array.from({length:n},(_,i)=>i),x:new Float32Array(n),y:new Float32Array(n),d:new Float32Array(n),r:new Float32Array(n)}
 data.cp=new Int16Array(read64(data.centers));
 data.cp=Float32Array.from(data.cp,x=>x*.0001);data.members=new Int16Array(read64(data.match))
 if(swap)t=prev/meta.step;
 else {angle=meta.angle;tilt=meta.tilt;zoom=meta.zoom;t=meta.start}
 $('config').textContent=meta.setting+(ALT[id]?'  ⇄':'');$('config').disabled=!ALT[id];
 $('config').setAttribute('aria-label','Current '+meta.setting+(ALT[id]?'. Switch setting':''));
 $('name').textContent=data.label;$('meta').textContent=n.toLocaleString('en-US')+' foreground samples';
 $('caption').textContent=meta.dataset||'CMU Panoptic';
 $('time').max=lastFrame();focus=id;framePlayers(false);$('load').hidden=true;dirty=true;draw(t);host.dataset.loaded=job;
}
let old=performance.now(),last=-1;
function animate(stamp){
 const elapsed=Math.max(0,(stamp-old)/1000);
 const dt=tab===2?elapsed:Math.min(elapsed,.09);
 if(data&&active&&stamp-lastDraw>32){lastDraw=old=stamp;
  if(tab===2){if(playing)tickBench(dt);if(dirty){dirty=false;benchDraw()};requestAnimationFrame(animate);return}
  if(tab===1&&frameIdx>=0){
     if(playing){iter+=dt*sp*12;dirty=true;if(iter>=25){iter=25;play(false)}}
  }else if(playing)t=((t*data.step+dt*30*sp)%(lastFrame()+1))/data.step;
  if(tab===1&&t*data.step<1)t=1/data.step;
  if(orbit&&(slot!==0||playing)){
   angle=(angle+(slot===0?elapsed*2*PI/3:dt*.24))%(2*PI);dirty=true
  }
  if(dirty||last!==t){last=t;draw(t);dirty=false}
 }
 requestAnimationFrame(animate)
}
function play(v){if(v){old=performance.now();if(tab===1&&frameIdx>=0&&iter>=25)iter=0;if(tab===2&&race&&bt>=sumTime)bt=0}playing=v;$('play').textContent=v?'Ⅱ':'▶';$('play').setAttribute('aria-label',v?'Pause':'Play')}
function reset(){if(tab===0)framePlayers(false);angle=data.angle;tilt=data.tilt;zoom=data.zoom;if(tab===1){angle=1.17;tilt=.09;zoom=1;probe=-1}dirty=true}
function auto(v){orbit=v;$('orbit').setAttribute('aria-pressed',String(v))}
$('reset').onclick=()=>{auto(false);reset()}
$('play').onclick=()=>play(!playing);
$('time').oninput=e=>{play(false);if(tab===2)bt=+e.target.value;else if(tab===1&&frameIdx>=0)iter=+e.target.value;else t=+e.target.value/data.step;dirty=true};
$('speed').onclick=()=>{sp=sp===1?.25:sp===.25?.5:1;$('speed').textContent=sp+'×'};
$('trails').onclick=()=>{trails=!trails;$('trails').setAttribute('aria-pressed',String(trails));dirty=true}
$('orbit').onclick=()=>{auto(!orbit);if(orbit&&slot===0&&!playing)play(true)}
function limits(){historyFrames=+$('hist').value;density=+$('density').value;$('nh').textContent=historyFrames;$('nd').textContent=density;dirty=true}
if(slot===0){$('hist').value=16;$('density').value=95;$('density').max=200}limits();$('hist').oninput=$('density').oninput=limits;
let pointer=null;
let downXY=null;
canvas.onpointerdown=e=>{downXY=[e.clientX,e.clientY];canvas.setPointerCapture(e.pointerId);pointer=e;auto(false)}
canvas.onpointermove=e=>{if(tab===2)return;let b=canvas.getBoundingClientRect();let r=Math.min(b.width/1920,b.height/960);hover=[(e.clientX-b.left-b.width/2)/r+960,(e.clientY-b.top-b.height/2)/r+480];dirty=true;if(pointer){angle+=(e.clientX-pointer.clientX)*.007;tilt=clamp(tilt+(e.clientY-pointer.clientY)*.006,-1.2,1.2);pointer=e;dirty=true}}
canvas.onpointerup=e=>{
 if(downXY&&tab===1&&Math.hypot(e.clientX-downXY[0],e.clientY-downXY[1])<5){
    const rect=canvas.getBoundingClientRect(),r=Math.min(rect.width/1920,rect.height/960),x=((e.clientX-rect.left-rect.width*.5)/r+960)%960,y=(e.clientY-rect.top-rect.height*.5)/r+480;
    if(x<550){let min=1e8;probePts.forEach(([a,b],i)=>{let d=(a-x)**2+(b-y)**2;if(d<min){probe=i;min=d}});dirty=true}
 }
 pointer=downXY=null;
}
canvas.onpointercancel=()=>pointer=downXY=null;
canvas.onwheel=e=>{if(tab===2||!e.shiftKey)return;e.preventDefault();zoom=clamp(zoom*Math.exp(-e.deltaY*.00095),.45,3.4);dirty=true}
$('full').onclick=()=>document.fullscreenElement?document.exitFullscreen():$('stage').requestFullscreen()
root.onkeydown=e=>{
 if(!data)return;
 if(['SELECT','BUTTON','INPUT'].includes(e.target.tagName))return
 if(e.key===' '){e.preventDefault();play(!playing)}
 if(e.key==='ArrowRight'||e.key==='ArrowLeft'){e.preventDefault();play(false);if(tab===1&&frameIdx>=0){iter=clamp(Math.round(iter)+(e.key==='ArrowRight'?1:-1),0,25);dirty=true;return}if(tab===2){bt=clamp(bt+(e.key==='ArrowRight'?1:-1)*(race?100:1),0,+$('time').max);dirty=true;return}let len=lastFrame()+1;t=(Math.round(t*data.step)+(e.key==='ArrowRight'?1:-1)+len)%len/data.step;dirty=true}
}
for(const [id,meta] of SOURCES.entries()){let b=document.createElement('button');b.textContent=meta.label;b.onclick=()=>openScene(id);$('nav').appendChild(b)}

canvas.onpointerleave=()=>{hover=null;dirty=true}
$('links').onclick=()=>{links=!links;$('links').setAttribute('aria-pressed',links);dirty=true}
$('config').onclick=()=>{if(data){play(false);auto(false);openScene(focus,true)}}
function group(id,fn){
 [...$(id).children].forEach((b,i)=>b.onclick=async()=>{[...$(id).children].forEach((v,j)=>v.classList.toggle('on',j===i));await fn(i);dirty=true})
}
group('modes',i=>{mode=i})
group('factor',i=>{ampField=[1,6,12,20][i]})
function pickFrame(i){
 frameIdx=i;iter=25;play(false);probe=-1;
 fieldFrame=frameIdx>=0?UP.chosen[i]:120
 t=fieldFrame/data.step
 $('frameSelect').value=i
 $('time').min=i>=0?0:1;$('time').max=i>=0?25:148
 $('replay').hidden=i<0;dirty=true
}
for(const [i,f] of (UP.chosen||[]).entries())$('frameSelect').add(new Option('Juggling · F'+n2(f),i))
$('frameSelect').add(new Option('All frames · final shifts',-1))
$('frameSelect').onchange=e=>pickFrame(+e.target.value)
$('replay').onclick=()=>{iter=0;play(true);dirty=true}

let saved=null
async function choose(i){
 play(false);auto(false);hover=null
 if(tab===0&&i!==0&&data)saved=[focus,data.stride,t,angle,tilt,zoom,fullFrame]
 tab=i;$('framing').hidden=true
 for(let id of ['nav','config','modes','tools','links','trails'])$(id).hidden=i!==0
 $('cam').hidden=i===2;$('race').hidden=i!==2;$('factor').hidden=i!==1;$('modeNote').hidden=true;$('fieldbar').hidden=i!==1;$('clips').hidden=i!==2;$('bset').hidden=i!==2
 $('modeNote').textContent=i===1?'Juggling   /   S1 · K25    ·    vector scale':'Juggling    /    test camera 01    ·    RTX 4090'
 $('help').textContent=['Drag to rotate   ·   Hover an anchor to see its support','Click a point to inspect it   ·   Drag to rotate','Replay of recorded update times   ·   Space to play or pause'][i]
 $('desc').textContent=['L₁ shows individual Gaussian centers. L₂ shows foreground centroids pooled with the model’s fixed weights. Lines between nearby anchors give spatial context. The viewer interpolates odd frames between even-frame estimates.','Gray points mark predicted positions. Arrows show cumulative corrections at the selected step. Both layers share a scale and a set of 800 foreground samples. Mean lengths are unscaled. Choose a frame and replay its 25 recorded steps, or select All frames to see final corrections over time.','Same frame aligns all outputs. Step budget compares 10, 25 and 50 optimization steps at stride 1. Fast uses stride 2. Measured time advances each method after its recorded update, starting at frame 1. Rates include the first update and exclude loading, evaluation and display. Foreground PSNR uses the uncropped test view. Fast alternates optimization with prediction after frame 2.'][i]
 $('time').min=i===1?1:0;$('time').max=lastFrame()
 if(i===1){data={step:2};$('load').hidden=true;angle=1.17;zoom=1;pickFrame(UP.chosen?UP.chosen.indexOf(120):-1);sp=.5;$('speed').textContent='0.5×'}
 if(i===0&&saved){let [id,s,pt,y,a,z,isWide]=saved;await openScene(id);if(data.stride!==s)await openScene(id,true);framePlayers(isWide);t=pt;angle=y;tilt=a;zoom=z}
 if(i!==2&&i!==1){sp=.5;$('speed').textContent='0.5×'}
 if(i===2){sp=1;$('speed').textContent='1×';setRace(race)}
 dirty=true
}
group('tabs',choose)



let clip=0,budget=0,keys=[],sumTime=0,BENCH=BANK[0];const images=new Map()
function refreshBank(keepFrame=false){
 BENCH=BANK[clip];images.clear()
 keys=budget?['gt','mg10','mg25','mg50','fast']:['gt','adam','hicom','mg25','fast']
 sumTime=Math.ceil(Math.max(...keys.slice(1).map(k=>BENCH[k]?.time[148]||0)))
 let prior=bt;setRace(race);if(keepFrame)bt=clamp(prior,0,race?sumTime:148)
}
group('clips',i=>{clip=i;refreshBank(true);play(true)})
group('bset',i=>{budget=i;refreshBank(true);play(true)})
let race=false,bt=54
function frameImage(k,j){
 const key=k+j
 if(!images.has(key)){
    if(images.size>125)images.delete(images.keys().next().value)
    let im=new Image(); im.src='data:image/webp;base64,'+BENCH[k].frames[j]
    im.onload=()=>{if(tab===2)dirty=true};images.set(key,im)
 }
 return images.get(key)
}
function setRace(v){
 race=!!v;play(false);bt=race?0:54;$('time').max=race?sumTime:148;dirty=true
}
group('race',i=>{setRace(i);play(true)})
function tickBench(dt){
 bt+=dt*sp*(race?1000:25)
 if(bt>=(race?sumTime:149)){if(race){bt=sumTime;play(false)}else bt%=149}
 dirty=true
}
function at(k){
 if(!race)return Math.min(148,Math.floor(bt))
 if(k==='gt')return Math.min(148,Math.floor(bt/40))
 let a=BENCH[k].time
 let j=a.findIndex(v=>v>bt)
 return j<0?148:j-1
}
async function waitImages(){
 await Promise.all(keys.map(k=>{const j=at(k);return j<0?null:frameImage(k,j).decode()}))
 benchDraw()
}
function benchDraw(){
 ctx.fillStyle='#ffffff';ctx.fillRect(0,0,1920,960)
 label(race?'Measured update time':'Frame-aligned comparison',34,63,36,'#172331','left',600)
 label(race?(bt/1000).toFixed(2)+' s':'Frame '+n2(1+Math.floor(bt))+'  /  149',1884,61,28,'#1f5796','right',500,true)
 const acc=budget?['#39516e','#5371a7','#165ac3','#4936a8','#00796c']:['#39516e','#af4e15','#7149a4','#165ac3','#00796c']
 keys.forEach((k,i)=>{
    const d=BENCH[k],j=at(k),x=20+378*i,w=368,c=acc[i]
    ctx.fillStyle='#f4f7fa';ctx.fillRect(x,106,w,770)
    ctx.fillStyle=c;ctx.fillRect(x,106,w,3)
    label(d.name,x+17,154,30,c,'left',600)
    label((budget?['Test view 01','K10 · S1','K25 · S1','K50 · S1','K10 · S2']:['Test view 01','K25','K25','K25 · S1','K10 · S2'])[i],x+w-16,153,22,'#53657a','right',500,true)
    if(j>=0){
      let im=frameImage(k,j)
      if(im.complete&&im.naturalWidth)ctx.drawImage(im,x+4,180,360,464)
      for(let n=1;n<=4&&j+n<149;n++)frameImage(k,j+n)
      ctx.fillStyle='#07121ddc';ctx.fillRect(x+13,594,97,38)
      label('f '+n2(j+1),x+24,621,22,'#fff','left',500,true)
    }else label('Updating…',x+w/2,404,25,'#58687b','center')
    ctx.fillStyle='#e6ebf1';ctx.fillRect(x+4,644,360,5);ctx.fillStyle=c;ctx.fillRect(x+4,644,360*(j+1)/149,5)
    if(i===0){
      label(clip?'Football':'Juggling',x+18,709,32,'#213454','left',600)
      label('CMU PANOPTIC',x+18,750,22,'#536781','left',500,true)
      label(race?'25 fps reference clock':'Same camera crop',x+18,808,23,'#536781')
    }else{
      const len=Math.min(10,j+1),short=j<0?0:1000*len/(d.time[j]-(j>=10?d.time[j-10]:0))
      label(d.avg.toFixed(2),x+18,708,37,c,'left',600,true)
      label('fps avg',x+156,706,22,'#496079','left',500,true)
      label('Last '+(len||'—'),x+18,756,23,'#506177')
      label(j<0?'—':short.toFixed(2)+' fps',x+w-16,756,23,'#1e2d46','right',500,true)
      label('Update',x+18,804,23,'#506177')
      label(j<0?'—':d.ms[j].toFixed(2)+' ms',x+w-16,804,23,'#1e2d46','right',500,true)
      label('FG PSNR',x+18,850,23,'#506177')
      label(j<0?'—':d.fg[j].toFixed(2)+' dB',x+w-16,850,23,'#1e2d46','right',500,true)
      if(i===4&&j>=0){
        ctx.fillStyle='#0a131ee0';ctx.fillRect(x+182,594,171,38)
        label(j>=2&&!(j%2)?'Predicted':'Optimized',x+268,621,22,'#9effed','center',500,true)
      }
    }
 })
 label('MG4D   /   RTX 4090',30,918,25,'#194884','left',600,true)
 label('Recorded updates   ·   149 frames   ·   I/O, evaluation and display excluded',1888,916,25,'#485874','right')
 $('time').value=Math.floor(bt);$('count').textContent=race?(bt/1000).toFixed(2)+' s':n2(1+Math.floor(bt))+' / 149'
}
const basePlay=$('play').onclick
$('play').onclick=()=>{if(tab===2&&race&&bt>=sumTime)bt=0;basePlay()}

 if(slot===2){refreshBank();data={};await choose(2);await waitImages();$('load').hidden=true}
 else if(slot===1){await choose(1);draw(t)}
 else {await openScene(0);await choose(0);draw(t)}
 host.dataset.mounted='yes'
 const mq=matchMedia('(prefers-reduced-motion: reduce)')
 let first=true
 new IntersectionObserver(entries=>{
    active=entries[0].isIntersecting
    if(active&&first){
       first=false
       if(!mq.matches){if(slot===0)auto(true);if(slot===1)iter=0;play(true)}
    }
    if(active){dirty=true;old=performance.now()}
 },{threshold:0}).observe(host)
 requestAnimationFrame(animate)
}
