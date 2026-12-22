import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'

function texture(w,h,paint){
  const c=document.createElement('canvas'); c.width=w;c.height=h
  paint(c.getContext('2d'),w,h)
  const map=new T.CanvasTexture(c)
  map.colorSpace=T.SRGBColorSpace; map.anisotropy=4
  return map
}
function display(n){
  const names=['NAVIGATION','LIFE SUPPORT','COMMS','POWER GRID','DF–01   ORBITAL VIEW','DEEP SPACE ARRAY']
  return texture(768,392,(c,w,h)=>{
    const a=n%3===1?'#ffaf61':'#7dd5f6', b=n%3===1?'#f56724':'#2298da'
    c.fillStyle=n%3===1?'#20140e':'#061625';c.fillRect(0,0,w,h)
    function line(x,y,r,d,color=a){c.fillStyle=color;c.fillRect(x,y,r,d)}
    function text(s,x,y,size=14,color=a){c.fillStyle=color;c.font='bold '+size+'px Consolas,monospace';c.fillText(s,x,y)}
    function arc(x,y,r,ang=0,len=2*Math.PI,color=a,width=2){c.strokeStyle=color;c.lineWidth=width;c.beginPath();c.arc(x,y,r,ang,ang+len);c.stroke()}
    line(14,12,12,19);text(names[n],40,30,22,'white');text('DONGFANG   /   0'+(n+1),560,30,16)
    line(14,42,740,2)
    for(let y=0;y<4;y++)for(let x=0;x<3;x++){
      const X=16+x*59,Y=76+y*75
      text(['SYS','AUX','RCS','PWR'][y]+' '+(x+1),X,Y,12)
      text((11+(n*13+x*8+y)*17%86)+'.4',X,Y+25,19,'white')
      for(let i=0;i<8;i++)line(X+6*i,Y+35,4,8,i<3+x+y?b:'#343d48')
    }
    for(let j=0;j<14;j++){
      line(209,60+21*j,315,1,b+'44');line(222+21*j,58,1,290,b+'44')
    }
    if(n%2===0){
      for(let r=26;r<=140;r+=26)arc(365,205,r,0,6.29,b+'94',1)
      for(let j=0;j<100;j++){
        c.save();c.translate(365,205);c.rotate(j*.062832)
        line(129,0,j%5===0?12:4,2);c.restore()
      }
      for(let j=0;j<6;j++)arc(365,205,92+j*4,j,1.9,j%2?a:'#ffb65e',2)
      c.save();c.translate(365,205);c.rotate(-.55);c.scale(1,.42)
      arc(0,0,137,0,6.29,'white',3);c.restore()
      arc(365,205,14,0,6.29,'#ffd49a',9);line(462,140,9,9,'white')
    } else {
      for(let j=0;j<3;j++)for(let i=0;i<305;i++)line(211+i,112+j*95,1,-Math.abs(11*Math.sin(i*.05+j)+Math.sin(i*.27)*6+Math.sin(i*.015)*26+Math.random()*18),j===1?'#ffa05b':a)
    }
    for(let i=0;i<11;i++){
      const y=72+i*26
      text('0'+(i+12)+' |',550,y,13)
      line(601,y-8,138,6,'#304256');line(601,y-8,20+(n+i+1)*37%103,6,i%4?a:'#ffb460')
    }
    for(let i=0;i<12;i++){line(14+i*62,358,57,23,i===n?b:b+'33');text('F'+(i+1),32+i*62,375,14,'white')}
    for(let y=0;y<h;y+=4)line(0,y,768,1,'#00000040')
  })
}
export function createBridge(scene,solid,interact,state){
  const zone=new T.Group();scene.add(zone)
  const boxGeo=new T.BoxGeometry(), roundGeo=new RoundedBoxGeometry(1,1,1,2,.11), cylGeo=new T.CylinderGeometry(.5,.5,1,24), planeGeo=new T.PlaneGeometry()
  const batches=new Map()
  const basic=(color,map=null)=>new T.MeshBasicMaterial({color,map,toneMapped:false})
  const metal=(color,roughness=.47,metalness=.58)=>new T.MeshStandardMaterial({color,roughness,metalness})
  const dark=metal(0x141c24),edge=metal(0x70818c,.33),black=metal(0x080c12,.5,.21),panel=metal(0x354554),gray=metal(0xa4acaf),orange=metal(0xcd5926,.55,.25),leather=metal(0x18202b,.83,.03)
  const white=basic(0xffebd0),warm=basic(0xffab50),cold=basic(0x93e2ff),blue=basic(0x3d8aac),mint=basic(0x30ffe1)
  const displays=Array.from({length:6},(_,i)=>basic(0xffffff,display(i)))
  const render=(geo,mat,x,y,z,w,h,d,rx=0,ry=0,rz=0)=>{
    const key=geo.id+'-'+mat.id
    if(!batches.has(key))batches.set(key,{geo,mat,matrices:[]})
    const m=new T.Matrix4().compose(new T.Vector3(x,y,z),new T.Quaternion().setFromEuler(new T.Euler(rx,ry,rz,'YXZ')),new T.Vector3(w,h,d))
    batches.get(key).matrices.push(m)
  }
  const box=(...p)=>render(boxGeo,...p),rub=(...p)=>render(roundGeo,...p),tube=(...p)=>render(cylGeo,...p)
  const flat=(m,x,y,z,w,h,rx=0,ry=0)=>render(planeGeo,m,x,y,z,w,h,1,rx,ry)
  const wall=(...p)=>{box(...p);solid(...p.slice(1,7))}
  const label=(s,x,y,z,w,h,ry=0,color='#ecf5ff',bg='transparent')=>{
    const t=texture(1024,160,(c,W,H)=>{
      c.fillStyle=bg;c.fillRect(0,0,W,H);c.fillStyle=color;c.font='bold 96px "Microsoft YaHei", Arial';c.textAlign='center';c.textBaseline='middle';c.fillText(s,W/2,H/2,980)
    })
    const mat=basic(0xffffff,t);mat.transparent=true;mat.depthWrite=false
    flat(mat,x,y,z,w,h,0,ry)
  }
  const glowMap=texture(128,128,c=>{
    let g=c.createRadialGradient(64,64,0,64,64,64)
    g.addColorStop(0,'#ffffffac');g.addColorStop(.22,'#ffffff51');g.addColorStop(.6,'#ffffff12');g.addColorStop(1,'#ffffff00');c.fillStyle=g;c.fillRect(0,0,128,128)
  })
  const glow=(color,a)=>new T.MeshBasicMaterial({map:glowMap,color,opacity:a,blending:T.AdditiveBlending,transparent:true,depthWrite:false,toneMapped:false})
  const goldFog=glow(0xff8c35,.58),iceFog=glow(0x63c7ff,.37)
  const ao=basic(0x000000,glowMap);ao.transparent=true;ao.depthWrite=false
  const deck=metal(0x99a7b6,.39,.6)
  deck.map=texture(512,512,(c,w,h)=>{
    c.fillStyle='#111419';c.fillRect(0,0,w,h);c.fillStyle='#a4a6a7';c.fillRect(3,3,506,506)
    c.fillStyle='#646a74';c.fillRect(5,6,504,503)
    for(let i=0;i<38000;i++){c.fillStyle=Math.random()<.5?'#ffffff0b':'#00000016';c.fillRect(Math.random()*w,Math.random()*h,Math.random()*7,1)}
    for(const x of [18,494])for(const y of [18,494]){
      c.fillStyle='#252b32';c.beginPath();c.arc(x,y,5,0,6.29);c.fill()
      c.fillStyle='#8d9498';c.fillRect(x-2,y-2,4,4)
    }
    c.strokeStyle='#4c525c';c.lineWidth=2;c.strokeRect(32,32,448,448)
    c.fillStyle='#33383d';for(let i=0;i<18;i++)c.fillRect(188+i*8,456,5,13)
  })
  deck.map.wrapS=deck.map.wrapT=T.RepeatWrapping;deck.map.repeat.set(19,27)
  box(deck,0,-.18,27.5,38,.36,55)
  solid(0,-.18,27.5,38,.36,55)
  wall(dark,0,14.16,27.5,38,.32,55)
  // pressure hull, panoramic observation bay
  solid(0,7,0,38,14,.18)
  wall(panel,0,.38,.23,38,.76,.5)
  box(dark,0,.77,.31,38,.12,.65)
  for(let s of [-1,1]){
    solid(19*s,7,6,.18,14,12)
    box(panel,19*s,.45,6,.35,.9,12)
    if(s>0)wall(panel,19,7,33.5,.4,14,43)
    else {
      wall(panel,-19,7,14.5,.4,14,5);wall(panel,-19,7,38,.4,14,34)
      wall(panel,-19,9.25,19,.4,9.5,4)
    }
    wall(panel,s*11,7,55,16,14,.34)
    const beam=(x1,y1,x2,y2,width,depth,z,m)=>box(m,s*(x1+x2)/2,(y1+y2)/2,z,width,Math.hypot(x1-x2,y1-y2),depth,0,0,-s*Math.atan2(x2-x1,y2-y1))
    for(const [x,y,ex,ey,k] of [[8.85,0,6.42,9.55,.22],[15,0,10.8,9.55,.45],[18.7,0,18.7,13,.7]]){
      beam(x,y,ex,ey,k+.26,.66,.3,black);beam(x,y,ex,ey,k,.73,.48,edge)
      beam(x,y,ex,ey,k*.86,.57,.61,dark)
      for(let i=0;i<5;i++){
        const f=i/5
        beam(x+(ex-x)*f,y+(ey-y)*f,x+(ex-x)*(f+.02),y+(ey-y)*(f+.02),k+.24,.9,.43,panel)
      }
    }
    // overhead armored visor, recessed luminaires
    for(let i=0;i<6;i++){
      const x=s*(1.53+3.06*i),y=10.9-Math.max(0,i-1)*.68
      box(black,x,(14+y)/2,.43,3.1,14-y,1.45)
      box(panel,x,y,.85,3.05,.57,2.15,-.16)
      rub(dark,x,y-.14,1.77,3,.41,.46)
      box(edge,x,y-.39,1.67,3.06,.06,.3)
      box(black,x,y-.18,2.01,2.6,.2,.09)
      box(white,x,y-.19,2.065,2.26,.058,.02)
      flat(goldFog,x,y-.19,2.1,4.8,.83)
      for(let j=-1;j<=1;j+=2)box(edge,x+j*1.4,y-.05,1.97,.1,.5,.09)
    }
    for(let i=0;i<10;i++){
      let z=2+i*5.6
      box(panel,s*17.2,11.7,z,.85,7,1.2,0,0,s*.7)
      box(edge,s*17.2,11.7,z,.96,7,.1,0,0,s*.7)
      box(dark,s*9,13.1,z,18,1.2,1)
      box(white,s*9,12.46,z,8,.06,.31)
      for(let k=0;k<3;k++)tube(k===2?orange:panel,s*(2.15+k*.37),12.83,z,.25,5.6,.25,Math.PI/2)
      if(z<13)continue
      box(dark,s*18.6,6.5,z,.62,13,1.2)
      box(edge,s*18.25,6.5,z,.16,13,.9)
      box(white,s*18.15,4.1,z,.07,5,.17)
      for(let j=0;j<5;j++)box(black,s*18.76,8.6+j*.28,z-2.61,.14,.15,3.2)
    }
    for(let x of [1.85,6.45,14.9]){
      box(black,x*s,.009,27.5,.25,.016,54)
      for(let i=0;i<18;i++){
        box(edge,x*s,.025,1.7+i*3,.17,.02,2.87)
        box(i%3===0?warm:white,x*s,.04,1.7+i*3,.045,.012,1.36)
        flat(goldFog,x*s,.048,1.7+i*3,.6,3,-Math.PI/2)
      }
    }
    for(let j=0;j<6;j++){
      let x=s*(1.53+3.06*j)
      box(white,x,.68,.485,2.82,.04,.02)
      flat(goldFog,x,.68,.51,4,.93)
    }
  }
  wall(dark,0,9.5,55,6,9,.35)
  label('02     /     主通道     MAIN DECK',0,5.87,54.81,6,.85,Math.PI)
  label('EVA     /     舱外活动区',-18.76,5.07,19,4,.78,Math.PI/2,'#ffbf6c')
  for(const z of [16.8,21.2])box(warm,-18.72,2.2,z,.08,4.4,.09)

  function consoleAt(x,z,n,angle=0){
    const a=Math.cos(angle),b=Math.sin(angle)
    const at=(u,v)=>[x+u*a+v*b,z-u*b+v*a]
    function part(fn,m,u,y,v,w,h,d,r=0){
      const [X,Z]=at(u,v)
      fn(m,X,y,Z,w,h,d,r,angle)
    }
    flat(ao,x,.014,z,5.6,3,-Math.PI/2,angle)
    part(rub,dark,0,.13,0,2.62,.25,1.25)
    part(rub,panel,0,.55,0,2.35,.91,.9)
    part(box,black,0,.67,.46,2.18,.5,.08)
    for(let i=0;i<9;i++)part(box,panel,0,.47+i*.05,.51,2.04,.024,.05)
    part(rub,edge,0,.985,0,2.94,.17,1.32)
    part(rub,dark,0,1.08,.04,2.98,.14,1.3)
    part(box,black,0,1.45,-.23,2.86,.92,.22,-.33)
    for(let i=0;i<3;i++){
      const u=(i-1)*.926
      part(box,panel,u,1.45,-.115,.906,.79,.07,-.33)
      part(box,displays[(n+i)%6],u,1.45,-.067,.848,.703,.018,-.33)
      part(box,displays[(n+3+i)%6],u-.078,1.164,.38,.61,.02,.38)
      for(let j=0;j<6;j++)part(box,[cold,black,warm,blue,warm,black][(j+i)%6],u+.342,1.18,.21+.068*j,.116,.04,.04)
    }
    part(box,edge,0,1.904,-.365,2.91,.06,.26)
    part(box,cold,0,1.934,-.29,1.2,.014,.04)
    part(box,warm,0,.959,.68,1.85,.02,.016)
    for(let s of [-1,1]){
      part(box,panel,s*1.45,1.5,-.2,.09,.95,.34,-.33)
      part(box,gray,s*1.45,1.15,.35,.08,.22,.72)
      part(box,orange,s*1.448,1.276,.49,.075,.045,.26)
    }
    flat(iceFog,x,1.53,z+.34,4,1.93,0,angle)
    solid(x,.94,z,2.93,1.88,1.25+1.7*Math.abs(b))
    interact(x,1.46,z,()=>['航行数据','生命维持','通信日志','调节舱内照明','观测白洞','科学简报'][n],()=>{
      if(n===3){state.lights=!state.lights;state.notify(state.lights?'照明已开启':'观测模式 · 照明已关闭')}
      else if(n===4)state.telescope()
      else state.terminal(['航行数据','生命维持','通信日志','','','科学简报'][n],[
        ['东方号  DF–01   /   深空科学考察舰','航行模式　相对巡航','船体全长　1,280 m','居住环　1.89 rpm   /   0.80 g','非旋转舰桥　微重力 · 磁靴辅助'],
        ['大气压　101.3 kPa','氧气体积分数　20.9%','舱内温度　22.4 °C','系统功率　'+(state.lights?'42.8':'38.1')+' MW','气闸压力　'+state.lock.pressure.toFixed(1)+' kPa'],
        ['航行日 187　/　地球来信','你们离开时种下的树，今年第一次开了花。','航行日 224　/　观测组','发现背景恒星出现弧状重像。已转入连续观测。','航行日 225　/　舰长','在气闸外完成一次光谱记录。记得回头看看我们的船。'],
        [],[],['观测目标　WH–01','白洞是假想天体，目前尚无确证。眼前的光环、喷流和物质流是艺术化模拟。','引力透镜会偏折背景光，使遥远的星光形成弧线甚至环形重像。']
      ][n])
    },3.65)
  }
  function chair(x,z,yaw=0){
    solid(x,.91,z,1.12,1.82,1.06)
    flat(ao,x,.02,z,3.5,3,-Math.PI/2)
    tube(dark,x,.08,z,1.25,.14,1.25);tube(edge,x,.19,z,.52,.28,.52)
    tube(black,x,.3,z,.69,.13,.69)
    rub(edge,x,.49,z,1.01,.22,1.03)
    rub(leather,x,.66,z,.9,.21,.93)
    rub(panel,x,1.21,z+.38,.99,1.36,.34,.12)
    rub(leather,x,1.22,z+.24,.89,1.18,.32,.12)
    rub(dark,x,1.32,z+.54,.83,.91,.18,.12)
    rub(edge,x,1.89,z+.45,.56,.22,.19)
    rub(leather,x,2.02,z+.42,.74,.42,.42,.12)
    box(orange,x,1.49,z+.666,.47,.058,.025,.12)
    for(let i=0;i<5;i++)box(edge,x,1.29-i*.055,z+.635-i*.007,.31,.018,.021)
    for(const s of [-1,1]){
      rub(dark,x+s*.546,.79,z,.13,.68,.29,-.2)
      rub(edge,x+s*.546,1.03,z-.06,.22,.15,.89)
      rub(black,x+s*.546,1.11,z-.06,.24,.12,.87)
      box(cold,x+s*.546,1.178,z-.32,.14,.02,.17)
      rub(panel,x+s*.45,1.54,z+.375,.19,.66,.43,.16)
      box(warm,x+s*.452,1.64,z+.608,.054,.198,.015,.16)
    }
    interact(x,1.4,z+.28,'坐入指挥席',()=>state.sit(x,1.68,z-.13,yaw))
  }
  consoleAt(0,3.85,0);chair(0,5.58)
  for(const s of [-1,1]){
    for(let i=0;i<4;i++){
      const x=s*(3.5+3.33*i),z=4.32+.16*i
      consoleAt(x,z,(i+(s===1?1:3))%6,-s*.06)
      if(i!==0)chair(x,z+1.55)
    }
    for(const [x,z,n] of [[4.46,8.3,4],[7.65,8.89,5],[10.81,9.5,0],[5.1,14.2,2],[8.3,14.2,1],[11.51,14.2,3],[7.4,34,0],[10.7,34,1],[7.4,42,5],[10.7,42,2]]){
      consoleAt(x*s,z,(n+(s===1?2:0))%6,z<13?-s*.185:0)
      chair(x*s,z+1.72)
    }
    // guide rails alongside the central aisle
    for(let i=0;i<3;i++){
      let x=s*2.57,z=9.1+i*3.6
      box(edge,x,.59,z,.1,1.18,.11);box(dark,x,.2,z,.27,.4,.22)
      box(orange,x,.82,z,.108,.17,.119)
      if(i!==2){
        tube(edge,x,1.16,z+1.8,.11,3.6,.11,Math.PI/2)
        box(warm,x-s*.052,1.135,z+1.8,.014,.03,3.42)
        tube(panel,x,.57,z+1.8,.06,3.6,.06,Math.PI/2)
      }
    }
    solid(s*2.57,.56,12.7,.11,1.12,7.28)
    for(let i=0;i<5;i++){
      const z=24+i*6
      box(dark,s*18,2.1,z,1,4.2,3.3)
      box(displays[(i+3)%6],s*17.48,2.45,z,.04,1.65,2.87)
      solid(s*18,2.1,z,1,4.2,3.3)
    }
  }
  tube(dark,0,.6,27,6,1.2,6);tube(edge,0,1.21,27,6.7,.12,6.7);tube(cold,0,1.29,27,6.32,.03,6.32);tube(black,0,1.31,27,6.26,.04,6.26)
  flat(displays[4],0,1.34,27,4.7,3.4,-Math.PI/2)
  solid(0,.66,27,6.1,1.32,6.1)
  interact(0,1.34,27,'查看全舰地图',state.map,5.9)
  label('DF – 01    /    CENTRAL BRIDGE',0,8,54.8,10,1.31,Math.PI)
  for(let s of [-1,1])label(s===1?'01   /   中央舰桥':'02   /   主通道',s*10,3.9,54.8,7,1.3,Math.PI)
  // EVA preparation and pressure lock
  for(const [x,w,z,d] of [[-24.5,11,19,14],[-24.5,7,6,12]]){
    wall(panel,x,-.15,z,w,.3,d);wall(dark,x,6.1,z,w,.2,d)
    for(let i=-1;i<=1;i++){
      box(white,x+i*2,5.94,z,.19,.07,d-.6)
      box(black,x+i*2,5.99,z,.32,.05,d)
      box(edge,x+i*2,.01,z,.24,.02,d)
    }
    for(let i=0;i<d;i+=2)box(dark,x,.018,z-d*.5+i,w,.024,.035)
  }
  wall(panel,-29.98,3,19,.2,6,14);wall(panel,-24.5,3,26,11,6,.22)
  label('01  |  舱外活动准备室',-24.5,4.6,25.83,7,1,Math.PI)
  label('气 闸    /    AIRLOCK',-24.5,5.18,12.28,4.3,.74)
  for(const s of [-1,1]){
    wall(panel,-24.5+s*3.77,3,12,3.54,6,.44)
    wall(panel,-24.5+s*2.78,3,0,1.56,6,.44)
    wall(panel,-24.5+s*3.55,3,6,.22,6,12)
    for(const z of [1,3,5,7,9,11]){
      box(edge,-24.5+s*3.29,3,z,.33,6,.34)
      box(dark,-24.5+s*3.06,5.6,z,.83,.75,.34,0,0,s*.65)
      box(warm,-24.5+s*3.11,3,z,.035,2,.097)
    }
    for(const z of [0,12]){
      box(edge,-24.5+s*2.21,2.26,z,.45,4.52,.7)
      box(warm,-24.5+s*1.985,2.24,z,.04,4.48,.63)
    }
    tube(orange,-24.5+s*2.92,1.3,6,.076,11,.076,Math.PI/2)
  }
  const doors=[0,12].map(z=>{
    wall(dark,-24.5,5.25,z,4,1.5,.55)
    let frame=new T.Group();zone.add(frame)
    for(const [m,w,h,d,y] of [[panel,4,4.5,.27,0],[edge,3.75,4.29,.31,0],[dark,3.62,4.16,.36,0],[panel,3.42,3.97,.39,0],[orange,3.46,.16,.41,1.23],[orange,3.46,.16,.41,-1.23],[black,1.36,.72,.42,0],[edge,1.1,.47,.44,0]]){
      const part=new T.Mesh(boxGeo,m);part.scale.set(w,h,d);part.position.y=y;frame.add(part)
    }
    // Retraction into a pocket above the door, clipped by scaling.
    return {frame,z,barrier:solid(-24.5,2.25,z,4,4.5,.4)}
  })
  const status=basic(0xffffff,texture(512,288,()=>{}))
  const screen=status.map.image,ctx=screen.getContext('2d')
  box(black,-22.03,1.69,.43,.86,1.09,.34)
  flat(status,-22.03,1.81,.612,.81,.53)
  box(mint,-22.04,1.34,.62,.56,.13,.06)
  flat(status,-24.5,5.26,.32,2.31,1.24)
  flat(status,-24.5,5.26,11.68,2.31,1.24,0,Math.PI)
  // EVA suits and life support units
  for(let i=0;i<4;i++){
    let x=-28.82,z=14.6+i*3.14
    box(black,x-.34,1.6,z,1.23,3.2,2.12)
    box(edge,x-.19,.12,z,1.75,.24,2.42)
    box(white,x,2.94,z,.78,.07,1.72)
    rub(gray,x+.25,1.5,z,.59,.95,.87)
    rub(dark,x+.62,1.58,z,.19,.4,.55)
    box(displays[1],x+.72,1.59,z,.03,.26,.39)
    tube(black,x+.25,1.99,z,.58,.17,.58)
    rub(gray,x+.27,2.285,z,.65,.61,.64)
    rub(black,x+.46,2.27,z,.43,.45,.597)
    rub(edge,x+.482,2.29,z,.427,.36,.528)
    for(let s of [-1,1]){
      rub(gray,x+.22,.73,z+s*.218,.42,.91,.37)
      rub(dark,x+.33,.33,z+s*.22,.58,.24,.39)
      rub(orange,x+.22,.89,z+s*.22,.435,.13,.39)
      rub(gray,x+.26,1.49,z+s*.55,.369,.89,.31,0,0,.11)
      rub(orange,x+.24,1.68,z+s*.53,.38,.14,.351)
      rub(black,x+.33,1.08,z+s*.57,.28,.25,.26)
    }
    solid(x,1.5,z,1.59,3,2.26)
    interact(x+.65,1.57,z,()=>state.suited?'脱下宇航服':'穿戴宇航服',state.suit,4)
  }
  label('EVA    /    宇航服',-29.72,3.94,19,6,.91,Math.PI/2)
  for(const {geo,mat,matrices} of batches.values()){
    const mesh=new T.InstancedMesh(geo,mat,matrices.length)
    matrices.forEach((m,i)=>mesh.setMatrixAt(i,m))
    zone.add(mesh)
  }
  const light=new T.PointLight(0xffdfbc,56,28,1.7)
  light.position.set(0,7,9);scene.add(light)
  const airLamp=new T.PointLight(0xb2dfff,30,14,1.55);scene.add(airLamp)
  let last=''
  return (time,camera)=>{
    const lock=state.lock
    zone.visible=camera.position.z<80||Math.abs(camera.position.x)>19||camera.position.y>14
    light.intensity=state.lights?52:0
    airLamp.position.set(-24.5,4,Math.max(3,Math.min(23,camera.position.z)))
    for(const {frame,z,barrier} of doors){
      const f=z?lock.inner:lock.outer
      frame.position.set(-24.5,2.25+2.25*f,z)
      frame.scale.y=Math.max(.001,1-f)
      frame.visible=f<1
      barrier.y1=f*4.5
      if(f<1)barrier.y1=0
    }
    let line=lock.pressure.toFixed(1)+' kPa'
    if(last!==line+lock.stage){
      last=line+lock.stage
      ctx.fillStyle='#0b1a25';ctx.fillRect(0,0,512,288)
      ctx.fillStyle='#83c9ee';ctx.font='bold 26px monospace';ctx.fillText('AIRLOCK   //   DF-01',20,44)
      ctx.fillStyle='white';ctx.font='bold 74px monospace';ctx.fillText(line,20,145)
      ctx.fillStyle='#ffb866';ctx.fillRect(20,173,472*lock.pressure/101.3,9)
      ctx.font='bold 38px Microsoft YaHei';ctx.fillText(lock.label,21,248,472);status.map.needsUpdate=true
    }
  }
}
