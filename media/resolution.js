(()=>{
'use strict'
const $=id=>document.getElementById('rs-'+id)
const select=$('scene'), names={flame_steak:'Flame steak',cut_roasted_beef:'Cut roasted beef',cook_spinach:'Cook spinach',sear_steak:'Sear steak',coffee_martini:'Coffee martini',flame_salmon_1:'Flame salmon',discussion:'Discussion',trimming:'Trimming',vrheadset:'VR headset',basketball:'Basketball',boxes:'Boxes',tennis:'Tennis',juggle:'Juggling',softball:'Softball',football:'Football',C:'Wave',G:'Salute',E:'Bow',A:'Turn',B:'Walk',D:'Cheer',F:'Fold arms',H:'Laugh',I:'Praise'}
const sets={all:'All 15 scenes',n3dv:'N3DV',meetroom:'MeetRoom',panoptic:'CMU Panoptic'}
const trackers=['Adam','C-AdamW','HiCoM','MG4D']
const cols=['full_psnr_db','region_psnr_db','ssim','lpips_alex','mean_ms']
const labels=['Full PSNR ↑','Region PSNR ↑','SSIM ↑','LPIPS ↓','Update time ↓']
const fmt=(v,i)=>v.toFixed([2,2,4,4,1][i])
const cell=(row,style,txt)=>{const node=row.insertCell();node.className=style;node.textContent=txt;return node}
let idx=0
async function read(path){
 const r=await fetch('media/'+path)
 if(!r.ok)throw Error('No measurements')
 const lines=(await r.text()).trim().split(/\r?\n/), keys=lines.shift().split(',')
 return lines.map(line=>Object.fromEntries(line.split(',').map((v,i)=>[keys[i],v])))
}
async function boot(){
 const [original,small]=await Promise.all([read('mg4d-scenes.csv?v=cal5'),read('resolution.csv?v=inputs1')])
 const full=original.filter(r=>r.dataset in sets&&r.S==='1'&&r.K==='25'&&trackers.includes(r.method))
 const all=[...full,...small], modes=[undefined,'filtered','direct']
 const scenes=[...new Set(full.map(r=>r.scene))]
 if(full.length!==60||small.length!==120||scenes.length!==15)throw Error('Missing data')
 for(const r of full)for(const render of modes){
   const a=all.filter(t=>t.render===render&&t.scene===r.scene&&t.method===r.method&&t.dataset===r.dataset&&t.K==='25')
   if(a.length!==1||cols.some(c=>!Number.isFinite(+a[0][c])))throw Error('Pairing failed')
 }
 for(const [k,v] of Object.entries(sets))select.add(new Option(v,k))
 for(const id of scenes)select.add(new Option(names[id],id))
 function draw(){
  const id=select.value, keep=r=>id==='all'||id===r.dataset||id===r.scene
  const a=all.filter(keep), n=a.length/12
  const values=trackers.map(m=>modes.map(mode=>a.filter(r=>r.method===m&&r.render===mode).reduce((s,t)=>s+ +t[cols[idx]],0)/n))
  const lo=Math.min(...values.flatMap(t=>t.slice(0,2))),hi=Math.max(...values.flatMap(t=>t.slice(0,2)))
  const pos=v=>4+92*(v-lo)/(hi-lo||1)
  const best=modes.map((_,j)=>(idx<3?Math.max:Math.min)(...values.map(t=>t[j])))
  const body=$('rows')
  body.replaceChildren()
  for(const [i,m] of trackers.entries()){
   const row=body.insertRow()
   if(m==='MG4D')row.className='tint'
   cell(row,'',m==='HiCoM'?'HiCoM†':m)
   const [x,y]=values[i]
   values[i].forEach((v,j)=>{const td=cell(row,'',fmt(v,idx));if(v===best[j])td.style.fontWeight='700'})
   const graph=cell(row,'rs-compare','')
   const u=pos(x),v=pos(y)
   graph.innerHTML='<div><span style="left:'+Math.min(u,v)+'%;width:'+Math.abs(u-v)+'%"></span><i style="left:'+u+'%"></i><i style="left:'+v+'%"></i></div>'
  }
  const r=a.find(t=>t.render==='filtered')
  const detail=n===1?r.test_w+' × '+r.test_h+' → '+r.input_w+' × '+r.input_h+' RGB inputs':n+' scenes, weighted equally'
  const units=[' dB',' dB','','',' ms'][idx]
  const delta=values[3][1]-values[3][0]
  $('score').textContent=detail+' · MG4D from full to low  '+fmt(values[3][0],idx)+' → '+fmt(values[3][1],idx)+units+' ('+(delta>0?'+':'')+fmt(delta,idx)+units+').'
 }
 select.onchange=draw
 labels.forEach((label,i)=>{
  const b=document.createElement('button')
  b.textContent=label
  b.setAttribute('aria-pressed',i===idx)
  b.onclick=()=>{idx=i;for(const e of $('metric').children)e.setAttribute('aria-pressed',e===b);draw()}
  $('metric').append(b)
 })
 draw()
}
boot().catch(e=>{$('score').textContent='Unable to load paired results. Reload to try again.';console.error(e)})
})()