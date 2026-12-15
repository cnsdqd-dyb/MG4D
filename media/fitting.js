(()=>{
 const view=$('fit'),slider=view.querySelector('input'),play=view.querySelector('.transport button')
 const canvases=[...view.querySelectorAll('canvas')],cases=window.fitCasesData
 const F=60
 let active=false,running=!reduce,clock,scenario=0,budget=0,frame=reduce?37:0,model,pair,scale,bound
 function setup(){
   model=cases[scenario];pair=model.modes[budget]
   const points=pair.flatMap(r=>r.pos.flat()).concat(model.borders.flat(2))
   let mx=0,my=0
   for(const [x,y] of points){mx=Math.max(mx,Math.abs(x));my=Math.max(my,Math.abs(y))}
   scale=Math.min(249/mx,132/my)
   bound=Math.ceil(Math.max(...pair.flatMap(r=>r.loss))*2)/2
   $('fitSettings').textContent=model.name+' · '+pair[0].pos[0].length+' Gaussians · '+model.ix.length+' anchors · Learning rates of '+pair[0].rate+' (independent) and '+pair[1].rate+' (two levels).'
   draw()
 }
 function draw(){
   slider.value=frame;view.querySelector('output').textContent='Frame '+frame+' / '+F
   canvases.forEach((cv,i)=>{
     const ctx=cv.getContext('2d'),r=pair[i],col=i?'#008675':'#285dc4'
     ctx.setTransform(2,0,0,2,0,0);ctx.clearRect(0,0,540,360)
     const map=([x,y])=>[270+x*scale,145+y*scale]
     function dot(x,y,rad,fill){
        ctx.beginPath();ctx.arc(x,y,rad,0,Math.PI*2);ctx.fillStyle=fill;ctx.fill()
     }
     function line(points,color,w,closed=false){
        ctx.beginPath();points.forEach(([x,y])=>ctx.lineTo(x,y))
        if(closed)ctx.closePath()
        ctx.strokeStyle=color;ctx.lineWidth=w;ctx.stroke()
     }
     const pos=r.pos[frame].map(map)
     const border=model.borders[frame].map(poly=>poly.map(map))
     ctx.lineJoin='round';ctx.lineCap='round'
     for(const poly of border){
       line(poly,'#e0dcf8',1,true);ctx.fillStyle='#e6def85a';ctx.fill()
     }
     for(const [x,y] of pos){
       let radius=scale*1.35
       const g=ctx.createRadialGradient(x,y,0,x,y,radius)
       g.addColorStop(0,col+'85');g.addColorStop(.36,col+'4b');g.addColorStop(.68,col+'12');g.addColorStop(1,col+'00')
       dot(x,y,radius,g)
     }
     for(const poly of border){
       line(poly,'#ffffffb0',3,true)
       ctx.setLineDash([5,4]);line(poly,'#7850a4',1.8,true);ctx.setLineDash([])
     }
     for(const [x,y] of pos)dot(x,y,Math.min(3.4,scale*.205),col)
     if(i)for(const ix of model.ix){
       const [x,y]=pos[ix]
       dot(x,y,5.9,'white');dot(x,y,4.35,col);dot(x,y,1.4,'white')
     }
     const error=r.loss[frame].toFixed(2)+'%'
     cv.setAttribute('aria-label',(i?'MG4D':'Independent')+' · '+model.name+' · Frame '+frame+' · Relative error '+error)
     ctx.fillStyle='#546175';ctx.font='15px Segoe UI, Arial';ctx.fillText('Density error',19,309)
     ctx.font='600 23px Segoe UI, Arial';ctx.fillStyle=col;ctx.fillText(error,18,338)
     line([[140,338],[519,338]],'#cfd7e4',1)
     const path=r.loss.map((e,t)=>[140+379*t/F,338-45*e/bound])
     line(path.slice(0,frame+1),col,2)
     dot(...path[frame],3.6,col)
   })
 }
 function sync(){
   clearTimeout(clock)
   play.textContent=running?'Ⅱ':'▶';play.setAttribute('aria-label',running?'Pause fitting':'Play fitting')
   if(active&&running)clock=setTimeout(()=>{frame=(frame+1)%(F+1);draw();sync()},frame===F?1600:frame===0?450:108)
 }
 group($('fitCases'),cases.map(c=>c.name),i=>{scenario=i;setup();sync()})
 group($('fitBudget'),['1 step / frame','3 steps / frame'],i=>{budget=i;setup();sync()})
 play.onclick=()=>{running=!running;sync()}
 slider.oninput=()=>{frame=+slider.value;running=false;draw();sync()}
 $('restartFit').onclick=()=>{frame=0;running=true;draw();sync()}
 setup();sync();watch(view,on=>{active=on;sync()})
})()
