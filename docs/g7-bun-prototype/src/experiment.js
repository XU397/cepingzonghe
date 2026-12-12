import { glass, updateGlass } from './glass.js'

const paths={
  book:'M12 5Q7 2 2 5v15q5-3 10 0 5-3 10 0V5q-5-3-10 0v15',
  expand:'M9 4H4v5m11-5h5v5M4 15v5h5m11-5v5h-5',
  exit:'M4 9h5V4M15 4v5h5M4 15h5v5M15 20v-5h5',
  close:'M6 6l12 12M18 6 6 18', minus:'M5 12h14', plus:'M5 12h14M12 5v14',
  reset:'M3 4v6h6M3 10a9 9 0 1 1 1 7',
  play:'M6 4Q6 2 8 3L20 11Q21 12 20 13L8 21Q6 22 6 20Z',
  clock:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 6v6l4 2',
  time:'M9 2h6M12 2v3M19 5l-2 2M20 13a8 8 0 1 1-16 0 8 8 0 1 1 16 0M12 9v5',
  check:'M5 12l4.5 4.5L19 7',left:'M15 5l-7 7 7 7',right:'M9 5l7 7-7 7',
  mag:'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0M15 15l6 6M7 10h6m-3-3v6',
  flat:'M3 4h18v16H3zM8 15V9m4 6v-3m4 3V7', box:'M12 2l9 5v10l-9 5-9-5V7zM3 7l9 5 9-5M12 12v10',
  front:'M4 9V5h4m8 0h4v4m0 6v4h-4M8 19H4v-4M15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0',
  info:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 11v5m0-9v.5',
  move:'M3 12h18m-3-3 3 3-3 3M6 9l-3 3 3 3M12 3v18M9 6l3-3 3 3M9 18l3 3 3-3',
  return:'M4 4v7h7M4 11a8 8 0 1 1 2 7',
}
const $=id=>document.getElementById(id)
const icon=k=>'<svg class="ico" viewBox="0 0 24 24" fill="'+(k==='play'?'currentColor':'none')+'" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+paths[k]+'"/></svg>'
document.querySelectorAll('[data-ico]').forEach(b=>b.insertAdjacentHTML('afterbegin',icon(b.dataset.ico)))
const palette=[
 ['#1477c8','#e8f5ff','#a8ceee'],['#0198b2','#e0f8fb','#92d5dd'],['#149d75','#e4f8ed','#9cd9c0'],
 ['#e88a1c','#fff4da','#efce89'],['#e85f42','#ffede7','#ecb5a6']
]
const plate=i=>{
 const [tone,fill,edge]=palette[i]
 return `<div class="temperature" style="--edge:${edge};--badge:${fill};color:inherit">
    <svg viewBox="0 0 22 30" aria-hidden="true"><g stroke="${tone}" stroke-width="2" stroke-linecap="round" fill="#fff">
    <path d="M6 17V6a4 4 0 0 1 8 0v11a6.5 6.5 0 1 1-8 0z"/><path d="M10 22V${14-i*2}M17.5 6h2M17.5 11h2M17.5 16h2"/>
    <circle cx="10" cy="22" r="2.4" fill="${tone}"/></g></svg><span>${TEMPS[i]}<small> °C</small></span></div>`
}
const params=new URLSearchParams(location.search)
const variant=params.get('variant')?.toUpperCase()
if((variant==='3D'||variant==='2D')&&variant!==(HAS_3D?'3D':'2D')){
  const target=new URL(variant+'.html',location.href)
  target.search=location.search
  location.replace(target.href)
}
const limit=(v,a,b)=>Math.max(a,Math.min(b,v))
let hours=limit(parseInt(params.get('hours'),10)||1,1,8)
let run=limit(parseInt(params.get('run'),10)||0,0,8)
let baseline=params.get('line')==='1'
let focus=-1, running=false, solid=null, failed=false, lastFocus=null,drag=null
let yaw=0,tilt=0,volumes=VOLUMES[run].slice()
function frontView(){
  yaw=0
  tilt=0
}
const reduced=window.matchMedia?.('(prefers-reduced-motion: reduce)')
const show=()=>focus<0?[0,1,2,3,4]:[focus]
const compact=()=>window.innerWidth<=650&&focus<0
let lastWidth=innerWidth
const prefix=()=>run?'发酵 '+run+' 小时后':'发酵前'
const buttonLabel=(id,key,label)=>{$(id).innerHTML=icon(key)+label}
const guide=document.querySelector('.reference')
function viewTip(){
  if(focus>=0)return
  const label=running?'下方读数显示本次实验的最终体积'
    :!solid?'点量筒可放大观察'
    :tilt>0?'比较高度时，请点“回到正面”':'拖动改变视角，点量筒放大'
  if($('tip').textContent!==label)$('tip').textContent=label
}
const status=()=>{
  document.body.classList.toggle('solid',!!solid)
  document.body.classList.toggle('zoom',focus>=0)
  $('phase').textContent=running?'发酵演示中':prefix()
  $('phaseIcon').innerHTML=icon(running?'time':run?'check':'clock')
  $('straight').hidden=!solid
  $('guide').setAttribute('aria-checked',String(baseline))
  if(focus>=0)$('tip').innerHTML='<button id="back">'+icon('return')+'查看全部</button>'
  else viewTip()
  $('angleNote').hidden=!solid
  if(focus>=0)$('back').onclick=()=>zoom(-1)
  $('value').textContent=hours
  $('less').disabled=running||hours===1
  $('more').disabled=running||hours===8
  $('reset').disabled=running
  $('start').disabled=running
  buttonLabel('start',running?'time':'play',running?'发酵中…':'计时开始')
  for(const id of ['flat','solid']){
    $(id).setAttribute('aria-pressed', String(id===(solid?'solid':'flat')))
    $(id).disabled=running||(failed&&id==='solid')
  }
  $('modeHelp').textContent=failed?'2D 兼容模式':'观察原型'
  let message=run?(hours!==run?'已选 '+hours+' 小时，点“计时开始”更新结果。':'调整时长，可以再做一次实验。'):'每份面团的初始体积都是 70 mL。'
  if(innerWidth<=840&&!running)message=solid?'拖动改变视角，点量筒可以放大。':'点量筒可以放大，查看面团和刻度。'
  if(running)message='发酵演示中，下方已显示最终体积。'
  $('hint').innerHTML=icon('info')+(failed?'已自动切换到 2D，可以继续实验。':message)
}
function readings(){
  $('volumes').innerHTML=show().map(i=>'<div class="reading" aria-label="'+TEMPS[i]+' 摄氏度，'+VOLUMES[run][i]+' 毫升"><span>'+VOLUMES[run][i].toFixed(1)+'</span><small>mL</small></div>').join('')
}
function draw(){
  const indices=show()
  if(solid){
    try{solid.draw(indices,volumes,yaw,tilt,baseline)}
    catch{fallback();return}
  }else{
    const box=$('drawing')
    Array.from(box.children).forEach((s,k)=>{
      const close=focus>=0
      const view=close?'0 112 208 228':'0 0 208 340'
      if(s.getAttribute('viewBox')!==view)s.setAttribute('viewBox',view)
      s.setAttribute('preserveAspectRatio',compact()?'none':'xMidYMid meet')
      updateGlass(s,volumes[indices[k]])
    })
    guide.hidden=!baseline
    if(baseline){
      const extent=focus>=0?228:340
      const scale=compact()?box.clientHeight/340:Math.min(box.clientHeight/extent,box.clientWidth/indices.length/208)
      guide.style.top=(box.offsetTop+box.clientHeight/2+(extent/2-126)*scale-1)+'px'
    }
  }
}
function layout(){
  document.querySelector('.zoomNav').hidden=focus<0
  $('plates').innerHTML=show().map(plate).join('')
  $('hits').innerHTML=show().map(i=>'<button data-i="'+i+'" aria-label="'+(focus<0?'放大观察 '+TEMPS[i]+' 摄氏度量筒':'返回五个量筒')+'"><span class="mag">'+icon('mag')+'</span></button>').join('')
  $('drawing').innerHTML=show().map(glass).join('')
  $('drawing').hidden=!!solid
  guide.hidden=!!solid||!baseline
  status()
  readings()
  draw()
}
function zoom(i){
  const prev=focus
  if(i>=0&&prev<0)lastFocus=document.activeElement
  focus=i
  layout()
  if(focus<0){
    const hit=$('hits').querySelector('[data-i="'+prev+'"]')
    ;(hit||lastFocus)?.focus({preventScroll:true})
  }else if(prev<0)$('back').focus({preventScroll:true})
}
function fallback(){
  const scene=solid
  solid=null
  failed=true
  if(scene)scene.dispose()
  $('canvasMount').replaceChildren()
  layout()
}
function to(mode){
  if(running||mode===(solid?'3D':'2D')||failed)return
  const url=new URL(mode+'.html',location.href)
  url.searchParams.set('variant',mode.toLowerCase())
  url.searchParams.set('hours',hours)
  url.searchParams.set('run',run)
  if(baseline)url.searchParams.set('line','1')
  location.href=url.href
}
function runExperiment(){
  if(running)return
  const from=volumes.slice()
  run=hours
  const to=VOLUMES[run]
  running=true
  readings()
  status()
  const t0=performance.now()
  function tick(t){
    const t1=limit((t-t0)/1500,0,1)
    const f=reduced?.matches?1:t1*t1*(3-2*t1)
    volumes=to.map((v,i)=>from[i]+(v-from[i])*f)
    draw()
    $('progress').style.transform='scaleX('+(t1===1?0:t1)+')'
    if(t1<1)requestAnimationFrame(tick)
    else{running=false;status()}
  }
  requestAnimationFrame(tick)
}
$('reset').onclick=()=>{
  if(running)return
  hours=1;run=0;volumes=VOLUMES[0].slice();frontView()
  status();readings();draw()
}
$('less').onclick=()=>{hours=limit(hours-1,1,8);status()}
$('more').onclick=()=>{hours=limit(hours+1,1,8);status()}
$('start').onclick=runExperiment
$('guide').onclick=()=>{baseline=!baseline;$('guide').setAttribute('aria-checked',String(baseline));draw()}
$('straight').onclick=()=>{frontView();viewTip();draw()}
$('prev').onclick=()=>zoom((focus+4)%5)
$('next').onclick=()=>zoom((focus+1)%5)
$('flat').onclick=()=>to('2D')
$('solid').onclick=()=>to('3D')
const help=$('instructions')
$('help').onclick=()=>typeof help.showModal==='function'?help.showModal():help.setAttribute('open','')
$('close').onclick=$('understand').onclick=()=>typeof help.close==='function'?help.close():help.removeAttribute('open')
$('instructions').onclick=e=>{if(e.target===$('instructions'))$('close').click()}
$('fullscreen').hidden=!document.fullscreenEnabled
$('fullscreen').onclick=async()=>{
  try{if(document.fullscreenElement)await document.exitFullscreen()
  else await document.documentElement.requestFullscreen()}catch{$('fullscreen').hidden=true}
}
document.addEventListener('fullscreenchange',()=>{
  $('fullscreen').title=document.fullscreenElement?'退出全屏':'全屏观察'
  $('fullscreen').setAttribute('aria-label',$('fullscreen').title)
  $('fullscreen').innerHTML=icon(document.fullscreenElement?'exit':'expand')
})
window.addEventListener('keydown',e=>{
  if(help.hasAttribute('open')&&e.key==='Escape'){$('close').click();return}
  if(help.hasAttribute('open')||e.altKey||e.ctrlKey||e.metaKey)return
  if(e.key==='Escape'&&focus>=0){zoom(-1);return}
  if(e.key!=='ArrowLeft'&&e.key!=='ArrowRight')return
  if(e.target.closest('.stepper')){
    $(e.key==='ArrowLeft'?'less':'more').click();return
  }
  if(focus>=0)zoom((focus+(e.key==='ArrowLeft'?4:1))%5)
  else to(solid?'2D':'3D')
})
let suppress=false
$('hits').onpointerdown=e=>{
  suppress=false
  if(!solid||e.button!==0)return
  drag={x:e.clientX,y:e.clientY,yaw,tilt,id:e.pointerId}
  e.target.closest('button')?.setPointerCapture(e.pointerId)
}
$('hits').onpointermove=e=>{
  if(!solid||!drag||drag.id!==e.pointerId)return
  const dx=e.clientX-drag.x,dy=e.clientY-drag.y
  if(Math.abs(dx)+Math.abs(dy)<5&&!suppress)return
  suppress=true;document.body.classList.add('dragging')
  yaw=limit(drag.yaw+dx*.28,-48,48)
  tilt=limit(drag.tilt-dy*.18,0,32)
  viewTip()
  draw()
}
const endDrag=()=>{drag=null;document.body.classList.remove('dragging')}
window.addEventListener('pointerup',endDrag)
window.addEventListener('pointercancel',endDrag)
$('hits').onclick=e=>{
  if(suppress&&e.detail){suppress=false;return}
  const b=e.target.closest('[data-i]')
  if(b)zoom(focus<0?Number(b.dataset.i):-1)
}
layout()
if(HAS_3D){
  try{
    if(typeof WebGL2RenderingContext==='undefined')throw Error()
    const {makeLab}=require('./studio.js')
    solid=makeLab($('canvasMount'),fallback)
    layout()
  }catch{fallback()}
}
function resized(){
  if((lastWidth<=840)!==(innerWidth<=840))status()
  lastWidth=innerWidth
  draw()
}
if(typeof ResizeObserver==='function')new ResizeObserver(resized).observe($('space'))
else window.addEventListener('resize',resized)
