import * as T from 'three'
import {createBridge} from './bridge'
import {createHull} from './hull'
import {createDecks} from './decks'
import {createSky} from './sky'
import {Airlock,Sound} from './systems'

const $=s=>document.querySelector(s), $$=s=>document.querySelectorAll(s)
const canvas=$('#view'),app=$('#home'),hud=$('#hud'),dialog=$('#backdrop'),photo=$('#photo')
const icons={
  mute:'M3 9h4l5-4v14l-5-4H3z M16 10l5 5m0-5-5 5',
  sound:'M3 9h4l5-4v14l-5-4H3z M16 8q3 4 0 8M19 5q6 7 0 14',
  expand:'M3 9V4h5m8 0h5v5m0 6v5h-5M8 20H3v-5',
  gear:'M10 3h4l.6 2.25 2.1 1.18L19 5.8l2 3.4-1.6 1.7v2.3l1.6 1.7-2 3.4-2.3-.7-2.1 1.2L14 21h-4l-.6-2.2-2.1-1.2-2.3.7-2-3.4 1.6-1.7v-2.3L3 9.2l2-3.4 2.3.63 2.1-1.18Z M15 12a3 3 0 1 0-6 0 3 3 0 1 0 6 0',
  left:'M14.5 6l-6 6 6 6',right:'M9.5 6l6 6-6 6',keyboard:'M2 5h20v14H2Z M5 9h.3m3 0h.3m3 0h.3m3 0h.3m3 0h.3M5 12h.3m3 0h.3m3 0h.3m3 0h.3m3 0h.3M8 15h8',
  map:'M3 5l6-2 6 2 6-2v16l-6 2-6-2-6 2zM9 3v16m6-14v16',
  list:'M3 6h1m4 0h13M3 12h1m4 0h13M3 18h1m4 0h13',
  menu:'M3 6h18M3 12h18M3 18h18',
  camera:'M3 7h5l2-3h4l2 3h5v13H3zM16 13a4 4 0 1 0-8 0 4 4 0 1 0 8 0',
  close:'M5 5l14 14M19 5 5 19'
}
const icon=n=>'<svg viewBox="0 0 24 24"><path d="'+icons[n]+'"/></svg>'
$$('[data-icon]').forEach(el=>el.innerHTML=icon(el.dataset.icon)+el.innerHTML)
$('#sound').innerHTML=icon('mute')
let opts={quality:2,sens:1,volume:.65,bob:.5,fov:65,exposure:1.1}
const saved=()=>{try{return JSON.parse(localStorage.getItem('df01')||'{}')}catch{return {}}}
Object.assign(opts,saved().opts)
let tasks=new Set(saved().tasks||[])
const save=()=>{try{localStorage.setItem('df01',JSON.stringify({opts,tasks:[...tasks]}))}catch{}}
const complete=id=>{if(!tasks.has(id)){tasks.add(id);save()}}
const audio=new Sound(),lock=new Airlock()
const scene=new T.Scene(),camera=new T.PerspectiveCamera(62,1,.045,6500)
const renderer=new T.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance',alpha:false})
renderer.toneMapping=T.ACESFilmicToneMapping
renderer.toneMappingExposure=opts.exposure
const skyLight=new T.HemisphereLight(0xdceaff,0x515361,1.4),sun=new T.DirectionalLight(0xffe2ba,3)
sun.position.set(.18,.115,-1)
const torch=new T.SpotLight(0xdcefff,0,32,.43,.7,1.8)
camera.add(torch);camera.add(torch.target);torch.target.position.z=-1
scene.add(camera,sun,skyLight)
const V=(...a)=>new T.Vector3(...a)
const clamp=T.MathUtils.clamp
let mode='home',shot=0,time=0,seat=null,zoom=false,hide=false,sunshade=false,pitch=0,yaw=0,roll=0,lockPointer=false
let eva=false,boots=false,tether=true,returning=false,fuel=100,oxygen=100,suitTime=0,snap='',tracking=null
let speed=0,steps=0,walkPhase=0,focus=null,context='',toastID,photoFov=58,free=false
let player=V(0,0,13),velocity=V(),keys=new Set(),origin=V(-24.5,.1,-1)
const state={player,lights:true,suited:false,floor:0,lock,notify,terminal,map:()=>open('map'),
  sit:(x,y,z,angle)=>{seat=V(x,y,z);yaw=angle;pitch=0;velocity.setScalar(0)},
  telescope:()=>{zoom=!zoom;if(zoom){yaw=-.178;pitch=.112;complete(2)}},
  suit:()=>{if(suitTime)return
    if(state.suited){state.suited=false;notify('宇航服已归位');return}
    suitTime=4.5;velocity.setScalar(0);audio.tone(260,.65,.1,620)
  }
}
const solids=[],targets=[],regions=[
 {name:'中央舰桥',x1:-19,x2:19,z1:0,z2:55,x:0,z:13,yaw:0},
 {name:'宇航服准备室',x1:-30,x2:-19,z1:12,z2:26,x:-24.5,z:19,yaw:Math.PI/2},
 {name:'气闸舱',x1:-28,x2:-21,z1:0,z2:12,x:-24.5,z:6,yaw:0}
]
function solid(x,y,z,w,h,d){
  const b={x1:x-w*.5,x2:x+w*.5,y1:y-h*.5,y2:y+h*.5,z1:z-d*.5,z2:z+d*.5}
  solids.push(b);return b
}
function interact(x,y,z,label,action,range=3){targets.push({p:V(x,y,z),label,action,range})}
function notify(msg,ms=2600){
  clearTimeout(toastID);$('#toast').hidden=false;$('#toast').textContent=msg
  toastID=setTimeout(()=>$('#toast').hidden=true,ms)
}
function region(){
  if(eva)return player.distanceTo(origin)<15?'舱外观测平台':'舱外自由飞行'
  const r=regions.find(a=>player.x>=a.x1&&player.x<=a.x2&&player.z>=a.z1&&player.z<=a.z2)
  return r?.name||'连接通道'
}
$('progress').value=26
const sky=createSky(scene)
const bridge=createBridge(scene,solid,interact,state)
const hull=createHull(scene,solid)
const decks=createDecks(scene,solid,interact,regions,state)
$('progress').value=65
let scale=1
function resize(){
  const ratio=Math.min(devicePixelRatio,[.74,1,1.35,2][opts.quality],Math.sqrt([.91,1.8,3.3,8.4][opts.quality]*1e6/(innerWidth*innerHeight)))
  renderer.setPixelRatio(ratio*scale);renderer.setSize(innerWidth,innerHeight,false)
  camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix()
}
addEventListener('resize',resize);resize()
function aim(x,y,z,l,m,n){
  camera.position.set(x,y,z);camera.lookAt(l,m,n)
}
const views=['指挥舰桥','东方号全景','舱外观测台']
function titleCamera(){
  const sway=Math.sin(time*.13),tall=camera.aspect<.99
  if(shot===0){
    camera.position.set(.14*sway,3.55+.055*Math.sin(time*.25),13.05+sway*.14)
    camera.rotation.set(tall?-.049:.016,tall?-.077:0,0,'YXZ')
    return tall?77:62
  }
  if(shot===1){aim(740+35*sway,245,-390,0,-76,493);return Math.min(108,Math.max(37,60/camera.aspect))}
  aim(-24.5,1.85,-1.3+sway*.38,-24.5,2,-15)
  return 72
}
function cycleView(n){
  shot=(n+3)%3;$('#shotname').textContent=views[shot]
  $$('.bars button').forEach((el,i)=>el.classList.toggle('active',i===shot))
  $('#fade').animate([{opacity:.78},{opacity:0}],{duration:680});audio.tone()
}
views.forEach((s,i)=>{let b=document.createElement('button');b.setAttribute('aria-label',s);b.onclick=()=>cycleView(i);$('.bars').append(b)})
$('#prev').onclick=()=>cycleView(shot-1);$('#next').onclick=()=>cycleView(shot+1);cycleView(0)
function draw(dt){
  if(mode!=='photo'||photoTime)time+=dt
  audio.update(time,eva?0:inChamber()?lock.pressure:101.3,state.suited,lock.stage,opts.volume)
  let fov=opts.fov
  if(mode==='home')fov=titleCamera()
  else if(mode==='photo'){fov=photoFov;movePhoto(dt)}
  else if(mode==='intro'){fov=intro(dt)}
  else {play(dt);if(zoom)fov=14}
  if(camera.fov!==fov){camera.fov=fov;camera.updateProjectionMatrix()}
  const interior=camera.position.z>0&&camera.position.z<320&&Math.abs(camera.position.x)<80&&camera.position.y>=0&&camera.position.y<=46
  const dim=interior?(state.lights?1:.14):1
  skyLight.intensity=(interior?1.12:1.4)*dim
  sun.intensity=interior?1.35:3
  renderer.toneMappingExposure=opts.exposure
  sky(time,camera,opts.quality);hull(time,camera);bridge(time,camera);decks(time,camera,dt)
  renderer.render(scene,camera)
}
let last=performance.now(),elapsed=0,frames=0
function frame(now){
  const dt=Math.min(.1,(now-last)/1000);last=now
  if(dialog.hidden||context==='settings'){
    draw(dialog.hidden?dt:0)
    elapsed+=dt;frames++
    if(elapsed>3){
      if(mode==='play'&&opts.quality<3&&frames/elapsed<33&&scale>.65){scale-=.12;resize()}
      frames=elapsed=0
    }
  }
  requestAnimationFrame(frame)
}
async function start(){
  await sky.ready
  $('progress').value=90;draw(0);$('progress').value=100
  $('#load').style.opacity=0;setTimeout(()=>$('#load').hidden=true,610)
  requestAnimationFrame(frame)
}
start().catch(e=>{$('#load span').textContent=e.message;console.error(e)})
const actions=[
  ['查看航行数据','舰桥 · 正前方中央控制台'],
  ['熄灯观星','观景大厅 · 操作左侧灯控台'],
  ['观测白洞','白洞观测中心 · 对准观景镜'],
  ['穿戴宇航服','舰桥左侧 · 准备室'],
  ['开启外门','气闸舱 · 启动减压'],
  ['踏出东方号','离开气闸 · 向外飞行'],
  ['回望飞船','在舱外转身看向东方号'],
  ['记录影像','舱外 · 摄影模式拍照'],
  ['返回飞船','气闸舱 · 加压后进入准备室']
]
function visit(i){
  if(eva||lock.stage!=='inside'||suitTime||state.floor%9!==0){notify('请先结束当前流程，回到常压舱内');return}
  const r=regions[i];state.floor=0;seat=null;zoom=false
  player.set(r.x,0,r.z);yaw=r.yaw;pitch=0;roll=0;velocity.setScalar(0)
  close();$('#fade').animate([{opacity:.87},{opacity:0}],{duration:680})
}
function terminal(title,rows){
  if(title==='航行数据')complete(0)
  open('terminal',title,rows.map(s=>'<div class="item">'+s+'</div>').join(''))
}
const btn=(t,id)=>'<button data-action="'+id+'">'+t+'</button>'
function range(key,label,min,max,step){
  return '<label class="row">'+label+'<input type="range" data-opt="'+key+'" min="'+min+'" max="'+max+'" step="'+step+'" value="'+opts[key]+'"></label>'
}
function open(which,title,body){
  keys.clear();unlock();context=which
  if(which==='help'){
    title='操作指南'
    body='<p>点击画面锁定鼠标，也可按住拖动视角。靠近设备，用准星瞄准后按 E。触屏可使用左侧摇杆和右侧滑动。</p>'+[
      ['W A S D','步行 / 推进'],['Shift · C','加速 / 蹲下'],['E','交互 / 离座 / 退出观测'],['M · Tab','地图与快速前往 / 观测任务'],['F · V','手电筒 / 遮阳面罩'],['Space · Ctrl','舱外上升 / 下降'],['Q · R · X','向左 / 向右翻滚 / 制动'],['T · G · B','安全绳 / 平台磁靴 / 返航辅助'],['P · H','摄影 / 隐藏界面'],['Esc','暂停 / 返回']].map(([k,v])=>'<div class="row"><kbd>'+k+'</kbd>'+v+'</div>').join('')+'<p>出舱路线　从舰桥左侧走进宇航服准备室，穿好宇航服后，朝气闸外门走。在舱内按 E 启动减压。回到气闸再次按 E 加压。</p>'
  }
  if(which==='settings'){
    title='系统设置'
    body='<label class="row">渲染质量<select id="quality">'+['低','中','高','电影级'].map((s,i)=>'<option '+(i===opts.quality?'selected':'')+'>'+s+'</option>').join('')+'</select></label>'+
      range('exposure','画面曝光',.4,1.8,.05)+range('fov','视野角度',45,95,1)+range('sens','视角灵敏度',.3,2.1,.05)+range('bob','步行起伏',0,1,.05)+range('volume','环境音量',0,1,.05)+btn(audio.enabled?'关闭声音':'开启声音','audio')+btn('切换全屏','fullscreen')+btn('恢复默认视角','resetview')
  }
  if(which==='mission'){
    title='白洞观测任务'
    body='<p>可按任意顺序探索。进度自动保存在本机。</p>'+actions.map(([t,d],i)=>'<div class="item '+(tasks.has(i)?'done':'')+'">'+(tasks.has(i)?'✓ ':('0'+(i+1)+'　'))+t+'<br><small>'+d+'</small></div>').join('')
  }
  if(which==='pause'){
    title='航行暂停'
    body=btn('继续探索','close')+btn('舱室地图','map')+btn('观测任务','mission')+btn('操作指南','help')+btn('系统设置','settings')+btn('重返标题画面','home')
  }
  if(which==='map'){
    title='舱室地图'
    body='<p>舰艏朝上　·　'+region()+'　/　选择舱室快速前往</p><svg viewBox="-90 -10 180 342" style="width:100%;height:28vh;display:block;margin:8px 0 18px">'+regions.map(({name,x1,x2,z1,z2},i)=>'<g class="locator" data-num="'+i+'"><rect x="'+x1+'" y="'+z1+'" width="'+(x2-x1)+'" height="'+(z2-z1)+'" stroke="#82acc8" stroke-width=".8" fill="'+(name===region()?'#744827':'#182e40')+'"/><text x="'+(x1+x2)/2+'" y="'+((z1+z2)/2+3)+'" font-size="8" text-anchor="middle" fill="white">'+(i+1)+'</text></g>').join('')+'<circle cx="'+player.x+'" cy="'+player.z+'" r="3" fill="#ffb15c"/></svg><div class="rooms">'+regions.map((r,i)=>'<button data-num="'+i+'" class="'+(r.name===region()?'here':'')+'">'+String(i+1).padStart(2,'0')+'　'+r.name+'</button>').join('')+'</div>'
    if(eva)body='<p>舱外活动中无法快速前往。自动返航会将你引导至舰艏气闸。</p>'+btn('返航辅助','recall')
    else if(lock.stage!=='inside')body='<p>气闸联锁中。请完成加压，再使用快速前往。</p>'
  }
  $('aside h2').textContent=title;$('main').innerHTML=body;dialog.hidden=false;$('aside').scrollTop=0
  bindOptions()
  $$('[data-num]').forEach(e=>e.onclick=()=>visit(+e.dataset.num))
  $$('[data-action]').forEach(e=>e.onclick=()=>{
    const id=e.dataset.action
    switch(id){
      case 'close':close();break
      case 'home':mode='home';shot=0;cycleView(0);app.hidden=false;hud.hidden=true;$('#toast').hidden=true;close();break
      case 'audio':sound();open('settings');break
      case 'fullscreen':fullscreen();break
      case 'resetview':Object.assign(opts,{fov:65,exposure:1.1,sens:1,bob:.5});pitch=roll=0;save();open('settings');break
      case 'recall':recall();close();break
      default:open(id)
    }
  })
}
function bindOptions(){
  $$('[data-opt]').forEach(e=>e.oninput=()=>{opts[e.dataset.opt]=+e.value;save()})
  if($('#quality'))$('#quality').onchange=e=>{opts.quality=e.target.selectedIndex;scale=1;resize();save()}
}
function close(){
  dialog.hidden=true;context='';keys.clear()
  if(mode==='play')capture()
}
function sound(){
  audio.start();audio.enabled=!audio.enabled;$('#sound').innerHTML=icon(audio.enabled?'sound':'mute')
  $('#sound').title=audio.enabled?'关闭声音':'开启声音'
}
async function fullscreen(){
  try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen()}catch{notify('当前浏览器不支持全屏')}
}
$('#sound').onclick=sound;$('#full').onclick=fullscreen;$('#close').onclick=close
dialog.onclick=e=>{if(e.target===dialog)close()}
$$('[data-open]').forEach(e=>e.onclick=()=>open(e.dataset.open))
let introT=0
function reset(){
  Object.assign(state,{floor:0,lights:true,suited:false})
  Object.assign(lock,new Airlock());velocity.setScalar(0)
  seat=null;zoom=hide=eva=boots=returning=sunshade=false;tether=true;tracking=null
  oxygen=fuel=100;pitch=yaw=roll=suitTime=0;torch.intensity=0;keys.clear()
  player.set(0,0,13);canvas.style.filter='';$('#helmet').hidden=true
}
function enter(){
  audio.start();audio.tone(345,.6,.1,690);reset();app.hidden=true;mode='intro';introT=0;capture()
  $('#toast').hidden=true
}
function begin(){
  mode='play';hud.hidden=false
  $('#fade').animate([{opacity:1},{opacity:0}],{duration:510})
  notify('WASD 移动　·　E 交互　·　M 舱室地图',4000)
}
function intro(dt){
  introT+=dt
  if(introT<3.1){
    aim(750-155*introT,236-introT*28,-390+introT*70,0,-50,478-introT*106)
    return Math.min(101,Math.max(39,62/camera.aspect))
  }
  if(introT-dt<3.1)$('#fade').animate([{opacity:1},{opacity:0}],{duration:390})
  const t=clamp((introT-3.1)/2.1,0,1)
  camera.position.set(0,1.65+1.9*(1-t)**2,13+1.6*(1-t)**2);camera.rotation.set(.02,0,0)
  if(t===1)begin()
  return 62+3*t
}
$('#enter').onclick=enter
function capture(){
  if(document.pointerLockElement||matchMedia('(pointer:coarse)').matches)return
  try{canvas.requestPointerLock()?.catch(()=>{})}catch{}
}
function unlock(){
  lockPointer=false
  if(document.pointerLockElement)document.exitPointerLock()
}
document.addEventListener('pointerlockchange',()=>{
  if(lockPointer&&!document.pointerLockElement&&mode==='play'&&dialog.hidden){lockPointer=false;open('pause')}
  lockPointer=!!document.pointerLockElement
})
function moveAxis(axis,v){
  if(!v)return
  player[axis]+=v
  for(const b of solids){
    if(player.x<=b.x1-.31||player.x>=b.x2+.31||player.z<=b.z1-.31||player.z>=b.z2+.31||player.y+height+.12<=b.y1||player.y>=b.y2-.001)continue
    const p=axis==='y'?(v>0?height+.12:0):.31
    player[axis]=v>0?b[axis+'1']-p:b[axis+'2']+p
    velocity[axis]=0
  }
}
let height=1.65
const key=name=>keys.has(name)?1:0
const move=()=>V(key('KeyD')-key('KeyA')+joyX,key('Space')-key('ControlLeft')-key('ControlRight'),key('KeyS')-key('KeyW')+joyZ).clampLength(0,1)
function recall(){
  returning=!returning;boots=false
  notify(returning?'返航辅助已启动 · B 取消':'已取消返航')
}
function physics(dt){
  if(seat||zoom||suitTime||(!eva&&!['inside','outside'].includes(lock.stage))||(state.floor>0&&state.floor<9))return
  let input=move(),fast=key('ShiftLeft')||key('ShiftRight')
  if(eva&&!boots){
    if(returning){
      const target=player.z>0?V(player.x,Math.max(4,player.y),-6):V(-24.5,.15,-5)
      if(player.distanceTo(target)<.7){returning=false;boots=true;velocity.setScalar(0);yaw=Math.PI;pitch=roll=0;notify('已抵达气闸外 · 向前进入')}
      else velocity.lerp(target.sub(player).multiplyScalar(1.4).clampLength(0,34),1-Math.exp(-dt*4))
    }else{
      roll+=(key('KeyQ')-key('KeyR'))*dt*1.22
      const force=fast?12:3.5
      if(fuel>0){
        velocity.addScaledVector(input.applyQuaternion(camera.quaternion),dt*force)
        fuel=Math.max(0,fuel-input.length()*dt*force*.031)
      }
      if(key('KeyX'))velocity.multiplyScalar(Math.exp(-5*dt))
    }
    velocity.clampLength(0,34)
    oxygen=Math.max(0,oxygen-dt*.026)
    if(oxygen<3&&!returning&&!boots)recall()
  }else{
    input.y=0
    input.applyAxisAngle(V(0,1,0),yaw)
    velocity.lerp(input.multiplyScalar(fast?3.5:key('KeyC')?.92:1.72),1-Math.exp(-dt*13))
    velocity.y=0
    player.y=eva?.001:state.floor
    walkPhase+=velocity.length()*dt*5.4
    steps+=velocity.length()*dt
    if(steps>.84){audio.tone(116,.19,.095,38);steps=0}
  }
  moveAxis('x',velocity.x*dt);moveAxis('y',velocity.y*dt)
  // Step over the one-centimetre lip from the EVA platform to the airlock.
  if(eva&&Math.abs(player.x+24.5)<1.66&&player.z>-.7&&player.z<0&&player.y<0&&player.y>-.02)player.y=0
  moveAxis('z',velocity.z*dt)
  if(!eva&&player.z<-.01){
    eva=true;boots=false;velocity.y=0;complete(5)
    notify('已出舱 · X 制动　T 解绳　B 返航')
  }else if(eva){
    if(boots&&(player.z<-14||key('Space'))){boots=false;velocity.y=.45}
    if(tether&&player.distanceTo(origin)>60){
      const n=player.clone().sub(origin).normalize()
      player.copy(origin).addScaledVector(n,60)
      velocity.addScaledVector(n,-Math.max(0,velocity.dot(n)))
    }
    if(player.x>-26.25&&player.x<-22.75&&player.z>.04&&player.z<1&&player.y>=-.03&&player.y<2.74&&lock.stage==='outside'){
      eva=returning=boots=false;roll=0;velocity.setScalar(0);player.y=0
      notify('磁力鞋已接合 · 进入气闸中央后按 E 加压')
    }
  }
  speed=velocity.length()
}
function use(){
  if(seat){seat=null;return}
  if(zoom){zoom=false;return}
  if(suitTime)return
  if(inChamber()){
    const info=lock.cycle(state.suited,player.z>1.15&&player.z<10.86)
    notify(info);audio.tone(435,.27,.08,265);return
  }
  if(eva){toggleBoots();return}
  if(focus){audio.tone();focus.action()}
  else if(region()==='宇航服准备室')state.suit()
  else notify('靠近设备并将准星对准它')
}
function inChamber(){return !eva&&player.x>-28&&player.x<-21&&player.z>=0&&player.z<=12}
function toggleBoots(){
  if(boots){boots=false;velocity.y=.43}
  else if(player.x>-27.7&&player.x<-21.3&&player.z>-14&&Math.abs(player.y)<1.26){
    boots=true;returning=false;player.y=.001;velocity.setScalar(0);roll=0
  }else notify('请靠近观测平台表面')
}
const forward=V(),delta=V()
function probe(){
  focus=null
  let best=.67
  camera.getWorldDirection(forward)
  for(const a of targets){
    delta.copy(a.p).sub(camera.position)
    const dist=delta.length()
    if(dist>a.range)continue
    const score=delta.normalize().dot(forward)-dist*.046
    if(score>best){focus=a;best=score}
  }
}
function play(dt){
  const inside=inChamber(),name=region()
  if(suitTime){
    suitTime=Math.max(0,suitTime-dt)
    if(!suitTime){
      state.suited=true;oxygen=fuel=100;tether=true;complete(3);audio.tone(514,.23,.08,920)
      notify('密封检查通过 · 进入前方气闸舱')
      pitch=yaw=0
    }
  }
  if(inside)lock.update(dt)
  if(lock.stage==='outside')complete(4)
  if(lock.stage==='inside'&&name==='宇航服准备室'&&tasks.has(5))complete(8)
  if(!state.lights&&name==='观景大厅')complete(1)
  height=T.MathUtils.lerp(height,key('KeyC')&&!eva?1.06:1.65,1-Math.exp(-dt*12))
  const steps=Math.ceil(dt*90)
  for(let i=0;i<steps;i++)physics(dt/steps)
  camera.position.copy(seat||player)
  if(!seat)camera.position.y+=height+(eva?0:Math.sin(walkPhase)*Math.min(speed,2)*.012*opts.bob)
  camera.rotation.set(pitch,yaw,roll,'YXZ')
  if(zoom)camera.position.set(player.z>53?(player.x<0?-53:42):0,5.7,player.z>53?58:1)
  probe()
  if(eva&&forward.z>.65)complete(6)
  $('#zone').textContent=name;$('#helmet').hidden=!state.suited
  let tip=seat?'起身':zoom?'退出观测':suitTime?['穿戴宇航服','连接生命支持','关闭头盔','检查密封性'][Math.floor((4.5-suitTime)*.88)]+'…':
    inside?lock.label+(!['inside','outside','open','unlock'].includes(lock.stage)?' · 中止':''):
    eva?(boots?'解除磁力鞋':Math.abs(player.y)<1.26&&player.z>-14&&Math.abs(player.x+24.5)<3.2?'接合磁力鞋':''):
    focus?(typeof focus.label==='function'?focus.label():focus.label):name==='宇航服准备室'&&!state.suited?'穿戴宇航服':''
  const prompt=tip?(suitTime?'':'<kbd>E</kbd> ')+tip:''
  if($('#tip').innerHTML!==prompt)$('#tip').innerHTML=prompt
  $('#stats').textContent=(eva?'O₂ '+oxygen.toFixed(0)+'%   /   燃料 '+fuel.toFixed(0)+'%\n'+speed.toFixed(1)+' m/s   ·   '+(tether?'系绳 '+player.distanceTo(origin).toFixed(0)+' / 60 m':'自由飞行')+(returning?'  ·  返航中':''):(inside?lock.pressure.toFixed(1):'101.3')+' kPa    /    '+(state.suited?'EVA 已就绪':'磁靴已接合'))
  const next=actions.findIndex((_,i)=>!tasks.has(i))
  const task=eva?'B　返航辅助　·　X　制动':inside?'气闸联锁　/　'+lock.label:name==='宇航服准备室'&&state.suited?'向舰艏气闸移动':(next<0?'已完成观测任务':'0'+(next+1)+'　'+actions[next][0])+'　·　M 地图'
  $('#task').textContent=task
  canvas.style.filter=sunshade&&state.suited?'brightness(.57) sepia(.22)':''
}

const angles=[
  ['当前视角'],['舰桥全景',0,3.5,13,0,3.75,0,62],['舰长座椅',0,1.76,5.35,0,2.21,0,77],
  ['窗前',0,1.66,1.45,.18,1.775,.45,66],['观景大厅',43,10.7,69,44,11,55,67],
  ['气闸',-24.5,1.64,7,-24.5,2.3,0,62],['舱外平台',-24.5,1.86,-1,-24.5,2,-15,69],
  ['船体与白洞',-155,63,1470,30,12,400,56],['人工重力环',315,86,405,0,-47,640,69],
  ['蓝色行星',0,50,-40,-.39,50.18,-41,22],['东方号全景',740,245,-390,0,-76,493,38]
]
let prior,photoTime=true,grid=false
function photoMode(){
  if(mode==='photo'){
    mode='play';hud.hidden=hide;photo.hidden=true;grid=false;$('#grid')?.remove()
    yaw=prior.yaw;pitch=prior.pitch;roll=prior.roll;keys.clear();capture();return
  }
  if(mode!=='play')return
  mode='photo';prior={yaw,pitch,roll,pos:camera.position.clone(),fov:camera.fov}
  unlock();hud.hidden=true;photo.hidden=false;photoFov=camera.fov;keys.clear()
  photo.innerHTML='<div class="caption">摄影模式<button id="exitphoto">'+icon('close')+'</button></div><p>按住拖动视角 · WASD 飞行 · H 隐藏</p><label class="row">机位<select id="angle">'+angles.map(a=>'<option>'+a[0]+'</option>').join('')+'</select></label><label class="row">视角<input type="range" id="lens" min="10" max="104" value="'+photoFov+'"></label>'+range('exposure','曝光',.4,1.8,.05)+'<div class="row"><button id="third">三分线</button><button id="freeze">'+(photoTime?'暂停时间':'继续时间')+'</button><button id="shot">拍照 PNG</button></div>'
  bindOptions()
  $('#exitphoto').onclick=photoMode
  $('#angle').onchange=e=>{
    const a=angles[e.target.selectedIndex]
    if(a.length===1){camera.position.copy(prior.pos);({yaw,pitch,roll}=prior);photoFov=prior.fov}
    else{
      aim(...a.slice(1,7))
      const eu=new T.Euler().setFromQuaternion(camera.quaternion,'YXZ')
      yaw=eu.y;pitch=eu.x;roll=0;photoFov=a[7]
    }
    $('#lens').value=photoFov
  }
  $('#lens').oninput=e=>photoFov=+e.target.value
  $('#freeze').onclick=e=>{photoTime=!photoTime;e.currentTarget.textContent=photoTime?'暂停时间':'继续时间'}
  $('#third').onclick=()=>{
    if(grid)$('#grid').remove()
    else{const div=document.createElement('div');div.id='grid';document.body.append(div)}
    grid=!grid
  }
  $('#shot').onclick=()=>{
    const [w,h]=[canvas.width,canvas.height]
    const width=Math.min(3840,Math.round(2160*camera.aspect))
    renderer.setSize(width/renderer.getPixelRatio(),Math.round(width/camera.aspect)/renderer.getPixelRatio(),false)
    renderer.render(scene,camera)
    canvas.toBlob(blob=>{
      if(!blob)return notify('截图失败')
      const a=document.createElement('a');a.href=URL.createObjectURL(blob)
      a.download='DONGFANG-'+Date.now()+'.png';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),4000)
      if(eva)complete(7)
      notify('影像已记录')
    })
    resize()
  }
}
function movePhoto(dt){
  camera.rotation.set(pitch,yaw,roll,'YXZ')
  camera.position.addScaledVector(move().applyQuaternion(camera.quaternion),dt*(key('ShiftLeft')?98:5))
}
$('#photokey').onclick=photoMode
function action(code){
  if(mode==='intro'){begin();return}
  if(!dialog.hidden){if(['Escape','KeyM','Tab'].includes(code))close();return}
  if(mode==='home'){
    if(code==='Enter')enter()
    if(code==='ArrowRight')cycleView(shot+1)
    if(code==='ArrowLeft')cycleView(shot-1)
    return
  }
  if(mode==='photo'){
    if(['KeyP','Escape'].includes(code))photoMode()
    if(code==='KeyH')photo.hidden=!photo.hidden
    return
  }
  switch(code){
    case 'KeyE':use();break
    case 'Escape':open('pause');break
    case 'KeyM':open('map');break
    case 'Tab':open('mission');break
    case 'KeyH':hide=!hide;hud.hidden=hide;break
    case 'KeyP':photoMode();break
    case 'KeyF':torch.intensity=torch.intensity?0:112;break
    case 'KeyG':if(eva)toggleBoots();break
    case 'KeyV':if(state.suited)sunshade=!sunshade;break
    case 'KeyT':if(eva){
      if(tether||player.distanceTo(origin)<60)tether=!tether
      else notify('距离锚点过远 · 请先返航')
    }break
    case 'KeyB':if(eva)recall();break
  }
}
addEventListener('keydown',e=>{
  if(e.code==='Tab')e.preventDefault()
  if(e.repeat)return
  if(dialog.hidden)keys.add(e.code)
  action(e.code)
})
addEventListener('keyup',e=>keys.delete(e.code))
addEventListener('blur',()=>{keys.clear();joyX=joyZ=0})
canvas.onpointerdown=e=>{
  if(mode==='intro'){begin();return}
  if(mode==='play'&&e.pointerType==='mouse')capture()
  tracking={id:e.pointerId,x:e.clientX,y:e.clientY}
  canvas.setPointerCapture(e.pointerId)
}
canvas.onlostpointercapture=()=>tracking=null
canvas.onpointermove=e=>{
  if(!dialog.hidden||(!lockPointer&&tracking?.id!==e.pointerId)||!['play','photo'].includes(mode))return
  const factor=opts.sens*(zoom?.0007:e.pointerType==='touch'?.005:.0021)
  yaw-=(lockPointer?e.movementX:e.clientX-tracking.x)*factor
  pitch=clamp(pitch-(lockPointer?e.movementY:e.clientY-tracking.y)*factor,-1.56,1.56)
  if(tracking){tracking.x=e.clientX;tracking.y=e.clientY}
}
$('#tip').onclick=use
let joyX=0,joyZ=0
const stick=$('#stick')
function joystick(e){
  if(!stick.hasPointerCapture(e.pointerId))return
  const r=stick.getBoundingClientRect()
  joyX=clamp((e.clientX-r.left-56)/48,-1,1);joyZ=clamp((e.clientY-r.top-56)/48,-1,1)
  stick.firstChild.style.transform='translate('+joyX*38+'px,'+joyZ*38+'px)'
}
stick.onpointerdown=e=>{stick.setPointerCapture(e.pointerId);joystick(e)}
stick.onpointermove=joystick
stick.onlostpointercapture=()=>{joyX=joyZ=0;stick.firstChild.style.transform=''}
for(let [name,code] of [['交互','KeyE'],['加速','ShiftLeft'],['上升','Space'],['下降','ControlLeft'],['制动','KeyX'],['返航','KeyB']]){
  const b=document.createElement('button');b.textContent=name
  b.onpointerdown=e=>{b.setPointerCapture(e.pointerId);keys.add(code);action(code)}
  b.onlostpointercapture=()=>keys.delete(code)
  $('#touchKeys').append(b)
}
