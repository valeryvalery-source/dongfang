import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'

// Deck A. All equipment and bulkhead positions are in ship coordinates.
// Geometry is batched per compartment so an entire room costs a handful of draws.
export function createDecks(scene, solid, interact, regions, state) {
  const PI=Math.PI, R=PI/2, both=[-1,1]
  const ivory=0xc4ccc9, steel=0x6c8391, gun=0x354958, dark=0x192531, seal=0x0c151f,
    amber=0xf5a43c, frost=0x9aeeff, white=0xfff8e4, red=0xce4632, navy=0x254565
  let seed=73013
  const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
  const cuboid=new T.BoxGeometry(), tube=new T.CylinderGeometry(.5,.5,1,16), plane=new T.PlaneGeometry()
  const metal=new T.MeshStandardMaterial({metalness:.38, roughness:.49})
  const soft=new T.MeshStandardMaterial({metalness:.06, roughness:.9})
  const lit=new T.MeshBasicMaterial({toneMapped:false})
  const led=new T.MeshBasicMaterial({toneMapped:false})
  const glass=new T.MeshBasicMaterial({color:0x75cce8,transparent:true,opacity:.055,depthWrite:false,side:T.DoubleSide})
  const sample=new T.IcosahedronGeometry(.48,1)
  const cushion=new RoundedBoxGeometry(1,1,1,1,.11)
  function texture(w,h,draw){
    const el=document.createElement('canvas')
    el.width=w;el.height=h;draw(el.getContext('2d'),w,h)
    const tex=new T.CanvasTexture(el);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4
    return tex
  }
  // Repeatable recessed floor plate and stamped fasteners.
  const tile=texture(512,512,(c,w,h)=>{
    c.fillStyle='#323942';c.fillRect(0,0,w,h)
    c.fillStyle='#bbc6cc';c.fillRect(3,3,506,506)
    c.fillStyle='#9ba8b0';c.fillRect(5,5,504,504)
    c.fillStyle='#73808a'
    for(let j=24;j<496;j+=9)for(let k=28;k<488;k+=13)c.fillRect(k+(j%2)*4,j,6,2)
    for(const x of [10,491])for(const z of [10,491]){
      c.fillStyle='#35404b';c.fillRect(x,z,10,10)
      c.fillStyle='#a0a8aa';c.fillRect(x+2,z+3,7,7)
    }
    for(let i=0;i<30000;i++){c.fillStyle=rand()>.5?'#fff2':'#0002';c.fillRect(rand()*512,rand()*512,2,1)}
  })
  tile.wrapS=tile.wrapT=T.RepeatWrapping
  // Sheet metal stays at a metre-based scale even on very large wall meshes.
  const skin=texture(512,512,(c,w,h)=>{
    c.fillStyle='#585e65';c.fillRect(0,0,w,h)
    for(let j=0;j<3;j++)for(const s of [0,256]){
      const x=[0,106,361][j],width=[106,255,151][j]
      c.fillStyle='#ffffff';c.fillRect(x+1,s+2,width-2,253)
      c.fillStyle=['#dadddf','#eeeeee','#e6e8eb'][j];c.fillRect(x+3,s+4,width-4,250)
      c.fillStyle='#707677'
      for(const u of [x+9,x+width-8])for(const v of [s+9,s+247])c.fillRect(u,v,3,3)
      c.fillRect(x+14,s+226,18,3)
      if(j===2)for(let i=0;i<7;i++)c.fillRect(x+31,s+38+i*6,82,2)
    }
    for(let i=0;i<12000;i++){c.fillStyle='rgba(0,0,0,.07)';c.fillRect(rand()*512,rand()*512,rand()*8,1)}
  })
  skin.wrapS=skin.wrapT=T.RepeatWrapping
  metal.map=skin
  metal.onBeforeCompile=shader=>{
    shader.vertexShader=shader.vertexShader.replace('#include <uv_vertex>',`
      #include <uv_vertex>
      vec3 scaleM=vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));
      vec3 n=abs(normal);
      vec2 span=scaleM.xy;
      if(n.x>.5)span=scaleM.zy;
      if(n.y>.5)span=scaleM.xz;
      if(max(span.x,span.y)>2.5)vMapUv=uv*max(vec2(.15),span*.255);
      else vMapUv=vec2(.29,.15)+uv*.26;
    `)
  }
  const deckPlate=new T.MeshStandardMaterial({map:tile,metalness:.24,roughness:.53})
  const shadowTex=texture(64,64,(c)=>{
    const g=c.createRadialGradient(32,32,2,32,32,32)
    g.addColorStop(0,'rgba(0,0,0,.95)');g.addColorStop(.72,'rgba(0,0,0,.54)');g.addColorStop(1,'rgba(0,0,0,0)')
    c.fillStyle=g;c.fillRect(0,0,64,64)
  })
  const dim=new T.MeshBasicMaterial({map:shadowTex,transparent:true,depthWrite:false})
  const haloTex=texture(128,128,(c)=>{
    const g=c.createRadialGradient(64,64,0,64,64,64)
    g.addColorStop(0,'rgba(255,255,255,.48)');g.addColorStop(.32,'rgba(255,255,255,.22)');g.addColorStop(1,'rgba(255,255,255,0)')
    c.fillStyle=g;c.fillRect(0,0,128,128)
  })
  const glow=new T.MeshBasicMaterial({map:haloTex,transparent:true,blending:T.AdditiveBlending,depthWrite:false})
  const cache=new Map()
  function display(title,subtitle='',color=frost,monitor=false){
    const key=title+subtitle+color+monitor
    if(cache.has(key))return cache.get(key)
    const tex=texture(768,monitor?384:192,(c,w,h)=>{
      c.scale(.75,.75);w/=.75;h/=.75
      const tint='#'+color.toString(16).padStart(6,'0')
      c.fillStyle='#0c1923';c.fillRect(0,0,w,h)
      c.fillStyle=tint;c.fillRect(0,0,11,h);c.fillRect(50,30,42,7)
      c.font='bold 88px "Microsoft YaHei", sans-serif'
      c.fillStyle='#f5ffff';c.fillText(title,50,140,930)
      c.font='42px Consolas, monospace';c.fillStyle=tint;c.fillText(subtitle,54,211,915)
      c.fillStyle=tint
      for(let i=0;i<74;i+=3)c.fillRect(880+i,167,2,30+rand()*14)
      if(monitor){
        c.fillStyle='#183443';c.fillRect(50,238,925,2)
        for(let i=0;i<36;i++)c.fillRect(50+i*26,251,2,220)
        c.strokeStyle=tint;c.lineWidth=4;c.beginPath()
        for(let i=0;i<640;i++)c.lineTo(50+i,352+47*Math.sin(i*.027)+26*Math.cos(i*.012)+24*rand())
        c.stroke()
        for(let i=0;i<9;i++)c.fillRect(744,260+i*24,rand()*135+90,8)
      }
    })
    const mat=new T.MeshBasicMaterial({map:tex,toneMapped:false});cache.set(key,mat)
    return mat
  }
  const sectors=[]
  let group,batch,animations
  function start(name,x1,x2,z1,z2,x,z,yaw,color){
    group=new T.Group();scene.add(group)
    batch=new Map();animations=[]
    const rec={name,x1,x2,z1,z2,x,z,yaw}
    const bounds=new T.Box3(new T.Vector3(x1-1,-1,z1-1),new T.Vector3(x2+1,46,z2+1))
    regions.push(rec);sectors.push({...rec,group,animations,color,bounds})
  }
  function finish(){
    for(const {geo,mat,parts} of batch.values()){
      const mesh=new T.InstancedMesh(geo,mat,parts.length)
      parts.forEach(([matrix,tint],i)=>{mesh.setMatrixAt(i,matrix);mesh.setColorAt(i,tint)})
      mesh.userData.near=!(geo===cuboid&&(mat===metal||mat===lit)||geo===tube&&mat===metal||mat===glass)
      group.add(mesh)
    }
    batch.clear()
  }
  const dummy=new T.Object3D()
  function piece(geo,mat,col,x,y,z,w,h,d,rx=0,ry=0,rz=0){
    const k=geo.id+'-'+mat.id
    if(!batch.has(k))batch.set(k,{geo,mat,parts:[]})
    dummy.position.set(x,y,z);dummy.scale.set(w,h,d);dummy.rotation.set(rx,ry,rz,'YXZ');dummy.updateMatrix()
    batch.get(k).parts.push([dummy.matrix.clone(),new T.Color(col)])
  }
  const box=(x,y,z,w,h,d,col=steel,mat=metal,rx=0,ry=0,rz=0)=>piece(cuboid,mat,col,x,y,z,w,h,d,rx,ry,rz)
  function block(x,y,z,w,h,d,col,mat){box(x,y,z,w,h,d,col,mat);solid(x,y,z,w,h,d)}
  const cyl=(x,y,z,d,h,col,axis='',mat=metal)=>piece(tube,mat,col,x,y,z,d,h,d,axis==='z'?R:0,0,axis==='x'?R:0)
  const strip=(x,y,z,w,h,d,col=frost)=>box(x,y,z,w,h,d,col,lit)
  const pool=(x,z,w,d,col=0x000000,y=.013)=>piece(plane,col?glow:dim,col||0xffffff,x,y,z,w,d,1,-R)
  const sign=(x,y,z,w,dir,title,subtitle,color,monitor=false)=>piece(plane,display(title,subtitle,color,monitor),0xffffff,x,y,z,w,w/(monitor?2:4),1,0,dir)
  function floor(x,z,w,d,col){
    box(x,-.17,z,w,.32,d,dark)
    const g=plane.clone(),a=g.attributes.uv
    for(let i=0;i<a.count;i++)a.setXY(i,a.getX(i)*w/2,a.getY(i)*d/2)
    piece(g,deckPlate,col,x,0,z,w,d,1,-R)
  }
  function consoleAt(x,z,yaw,title,subtitle,col=frost){
    const s=Math.sin(yaw),c=Math.cos(yaw)
    const bar=(y,f,w,h,d,clr,m,rx=0)=>box(x+s*f,y,z+c*f,w,h,d,clr,m,rx,yaw)
    pool(x,z,3.4,3.4);bar(.08,0,1.75,.14,.85,seal);bar(.64,0,.46,1.18,.45,steel)
    bar(1.49,0,2.05,1.11,.19,dark)
    sign(x+s*.1,1.49,z+c*.1,1.92,yaw,title,subtitle,col,true)
    bar(.88,.24,2.12,.15,.83,gun,metal,.17)
    bar(.9,.46,2,.02,.025,col,led)
    for(let i=-8;i<=8;i++)box(x+s*.29+c*i*.104,.963,z+c*.29-s*i*.104,.08,.047,.12,i%4?ivory:amber,i%4?metal:led,.17,yaw)
    solid(x+s*.2,1,z+c*.2,Math.abs(s)>.6?1:2.1,2,Math.abs(c)>.6?1:2.1)
  }
  function rail(x,z,w,d,y=0){
    const count=Math.ceil((w+d)/2.6)
    const along=w>d
    for(let i=0;i<=count;i++)box(x+w*(i/count-.5),y+.55,z+d*(i/count-.5),.075,1.1,.075,steel)
    for(const j of [.13,.55,1.08])box(x,y+j,z,w+.08,.075,d+.08,j>1?ivory:gun)
    strip(x,y+1.13,z,w+.04,.015,d+.04,amber)
    solid(x,y+.57,z,along?w:.13,1.14,along?.13:d)
  }
  function bench(x,z,w=3,col=0x895436){
    pool(x,z,w*1.65,2.4)
    block(x,.31,z,w,.59,.89,dark)
    const n=Math.round(w/.98)
    for(let i=0;i<n;i++){
      const u=x-w/2+w/n*(i+.5)
      piece(cushion,soft,col,u,.56,z,w/n-.018,.21,.96)
      piece(cushion,soft,col,u,.97,z+.39,w/n-.02,.78,.28,-.1)
      box(u,.34,z-.46,.35,.022,.023,seal)
    }
    for(const s of both)box(x+s*w*.49,.74,z,.13,.32,.96,steel)
    strip(x,.22,z-.455,w*.89,.023,.013,amber)
    interact(x,.9,z,'坐下休息',()=>state.sit(x,1.23,z-.07,0))
  }
  function crate(x,y,z,col=ivory){
    box(x,y+.62,z,1.66,1.24,1.33,gun)
    for(const s of both){
      box(x,y+.61,z+s*.68,1.54,1.08,.05,col)
      box(x+s*.84,y+.62,z,.08,1.14,1.14,col)
      box(x+s*.49,y+.65,z,.09,1.31,1.5,dark)
      box(x+s*.48,y+.68,z+.75,.12,.18,.05,amber)
      box(x,y+.81,z+s*.715,.55,.11,.03,seal)
    }
  }
  const rooms=[
    // Name, secondary sign, side of spine, nose, stern, height, entry, light, waypoint, bearing
    ['观景大厅','01   PANORAMA',1,55,175,32,78,0x87dfff,42.6,72,0],
    ['白洞观测中心','02   OBSERVATORY',-1,55,95,17,75,0xaad9ff,-49,78,0],
    ['科研实验室','03   LABORATORY',-1,95,123,9,108,0xa5ffec,-14,108,R],
    ['生活休息区','04   COMMONS',-1,123,145,7,134,0xffbb72,-13,133,R-.2],
    ['舰长休息室','05   CAPTAIN',-1,145,160,6,152,0xffce99,-14,154,1.06],
    ['植物生态舱','06   HYDROPONICS',1,175,235,22,201,0xb8ffaa,26.5,204,-.18],
    ['工程动力舱','07   ENGINEERING',-1,160,320,45,222,0xff9c46,-21,218,2.15],
    ['停机库','08   HANGAR',1,235,320,36,263,0xffbd74,16,274,-.62]
  ]
  start('中央交通廊',-5,5,55,320,0,65,PI,0xb4deff)
  floor(0,187.5,10,265,0x8397aa)
  block(0,3,319.9,10,6,.22,gun)
  for(const s of both){
    block(s*4,2.5,55.1,2,5,.2,gun)
    for(const xx of [1.9,3.8])box(s*xx,.004,187.5,.065,.008,265,xx>2?amber:ivory)
    for(let j=0;j<7;j++)cyl(s*(2.5+j*.25),5.55,187.5,.2,265,j==2?amber:steel,'z')
  }
  block(0,5.5,55.1,6,1,.22,gun);block(0,6.05,187.5,10,.25,265,seal)
  sign(0,4.33,55.24,5.5,0,'中央舰桥  ·  出舱','00    BRIDGE  /  EVA',frost)
  for(let i=0;i<53;i++){
    const z=57.5+i*5
    box(0,5.36,z,9.98,.34,.4,gun)
    box(0,5.61,z,4.6,.5,4.84,gun)
    strip(0,5.31,z-1.22,3.84,.11,.62,white)
    pool(0,z,8,6,0x587089)
    for(const s of both){
      if(rooms.some(([, ,side,,,,door])=>side===s&&Math.abs(z-door)<5.6))continue
      box(s*4.84,2.52,z,.24,5,4.95,dark)
      box(s*4.55,2.45,z-2.4,.59,4.95,.27,steel)
      box(s*4.66,2.99,z,.2,3.44,4.32,ivory)
      box(s*4.65,.59,z,.24,1.1,4.69,steel)
      box(s*4.55,2.33,z,.065,.44,4.38,gun)
      strip(s*4.51,2.33,z,.05,.04,4.16)
      cyl(s*4.35,1.12,z,.08,5,amber,'z')
      for(let k=0;k<5;k++)box(s*4.52,.39+k*.08,z,.08,.04,2.4,dark)
      if(i%4===0)sign(s*4.52,3.22,z,3.6,-s*R,'东方号    DF-01','DECK  A  /  '+String(i+1).padStart(2,'0'),frost)
    }
  }
  for(const [name,code,s,,, ,door,col] of rooms){
    for(const k of both){
      box(4.9*s,2.44,door+k*3.2,.68,4.88,.42,gun)
      strip(4.53*s,2.56,door+k*3.17,.08,4.46,.053,col)
      box(4.67*s,.87,door+k*3.18,.51,.84,.48,amber)
    }
    box(4.87*s,4.65,door,.59,1.27,6.42,gun)
    sign(4.51*s,4.66,door,4.77,-s*R,name,code,col)
    box(2.58*s,4.44,door-4,3.95,1.07,.18,dark)
    sign(2.58*s,4.44,door-4.1,3.94,PI,(s>0?'‹  ':'')+name+(s>0?'':'  ›'),code,col)
    sign(2.58*s,4.44,door-3.9,3.94,0,(s>0?'':'‹  ')+name+(s>0?'  ›':''),code,col)
    box(3.4*s,.005,door,2.85,.009,.16,col)
    pool(3.9*s,door,4,7,col)
  }
  finish()


  // A line of guided uplights leads back to every pressure hatch.
  function shell(i){
    const [name,code,s,a,b,h,door,col,px,pz,yaw]=rooms[i]
    const width=i===6?65:75,outer=5+width,x=s*(5+width/2),z=(a+b)/2,len=b-a
    const cozy=i===3||i===4
    start(name,s<0?-outer:5,s>0?outer:-5,a,b,px,pz,yaw,col)
    floor(x,z,width,len,cozy?0xba9d8a:i===0?0x5a728b:0x7f96a3)
    block(x,h,z,width,.36,len,gun)
    block(s*5.18,h/2,(door-3+a)/2,.3,h,door-3-a,steel)
    block(s*5.18,h/2,(door+3+b)/2,.3,h,b-door-3,steel)
    block(s*5.18,h/2+2,door,.3,h-4,6,steel)
    block(x,h/2,b-.17,width,h,.31,gun)
    if(i>1)block(x,h/2,a+.17,width,h,.31,gun)
    else{
      const frame=i===0?15:12,mid=x+s*frame/2,w=width-frame
      block(s*(5+frame/2),h/2,a+.17,frame,h,.31,gun)
      block(mid,.39,a+.19,w,.78,.36,gun)
      block(mid,h-1,a+.19,w,2,.36,gun)
      solid(mid,h/2,a+.17,w,h,.31)
      piece(plane,glass,0xffffff,mid,h/2,a+.2,w,h-2,1)
      for(let n=0;n<=6;n++){
        const u=mid+w*(n/6-.5)
        box(u,h/2,a+.26,.58,h,.9,dark)
        box(u,h/2,a+.76,.32,h,.28,steel)
        for(const k of both){
          box(u+k*.93,1.54,a+.26,.42,3.78,.94,gun,metal,0,0,-k*.65)
          box(u+k*.93,h-2.54,a+.26,.42,3.78,.94,gun,metal,0,0,k*.65)
        }
      }
      strip(mid,.81,a+.4,w,.03,.035)
      rail(mid,a+2.42,w-1,0)
    }
    const windowed=i!==6&&i!==7
    if(windowed){
      block(s*(outer-.2),.52,z,.35,1.04,len,gun)
      block(s*(outer-.2),h-1,z,.35,2,len,gun)
      solid(s*(outer-.2),h/2,z,.35,h,len)
      piece(plane,glass,0xffffff,s*(outer-.2),h/2,z,len,h-2,1,0,R)
    }else block(s*(outer-.2),h/2,z,.35,h,len,gun)
    const bays=Math.ceil(len/8)
    for(let j=0;j<bays;j++){
      const v=a+(j+.5)*len/bays
      box(s*(outer-.4),h/2,v,.72,h,.91,steel)
      box(s*(outer-.83),h/2,v,.3,h,.37,gun)
      strip(s*(outer-.98),h*.55,v,.06,h*.51,.14,col)
      if(Math.abs(v-door)>6.2)for(const k of [0,.8]){
        box(s*5.44,2.3,v+k,.28,4.53,.76,dark)
        box(s*5.63,2.3,v+k,.14,4.34,.65,ivory)
        strip(s*5.72,1.63,v+k,.035,.22,.45,col)
      }
      box(x,h-.38,v,width,.58,.75,dark)
      for(const u of [16,34,52,67]){
        const d=s*u
        box(d,h-.68,v,3.44,.33,1.58,gun)
        strip(d,h-.88,v,3,.1,1,cozy?0xffe0ae:white)
        pool(d,v,13,9,cozy?0xff9744:0x5580a8)
      }
    }
    for(let j=0;j<9;j++){
      const d=s*(8+j*7.25)
      box(d,h-.29,z,.36,.38,len,steel)
      for(const k of both){
        cyl(d+k*.66,h-.5,z,.23,len,j===2?col:gun,'z')
        if(i>1||k>0){
          const wall=k>0?b-.6:a+.6
          box(d,h/2,wall,.56,h,.61,steel)
          box(d,h*.38,wall-k*.3,.34,h*.67,.32,dark)
          strip(d,h*.49,wall-k*.48,.11,h*.23,.05,col)
          for(let r=0;r<4;r++)box(d+s*3,1.23+r*.32,wall,4.31,.22,.29,steel)
        }
      }
    }
    for(const k of both){
      box(s*5.6,2.04,door+k*3.3,.63,4.1,.57,gun)
      strip(s*5.94,2.33,door+k*3.27,.02,3.15,.08,col)
      box(s*11,.006,door+2.65*k,12,.01,.11,col)
      strip(s*11,.01,door+2.42*k,12,.015,.047,col)
    }
    sign(5.39*s,4.9,door,5.8,s*R,'中央交通廊','A    TRANSIT  /  EXIT',frost)
    sign(5.39*s,h>10?7.69:3.4,door+(door-a>13?-9:9),5.5,s*R,name,code,col)
    sign(x,Math.min(8,h*.64),b-.98,Math.min(17,h*1.43),PI,name,code,col)
  }
  const terminal=(x,z,label,rows,y=1.45)=>interact(x,y,z,'查看'+label,()=>state.terminal(label,typeof rows==='function'?rows():rows))
  shell(0)
  // Panorama hall with a moving floor and a fenced viewing gallery.
  for(const u of [19,72]){
    for(let j=0;j<5;j++){
      const v=65+24*j
      block(u,16,v,1.9,32,2.22,dark)
      for(const k of both){
        box(u+k*.88,16,v,.71,32,1.48,steel)
        strip(u+k*1.24,15,v,.04,23,.3)
        box(u+k*2.45,29.5,v,1.1,8,1.22,gun,metal,0,0,-k*.85)
        box(u,29.5,v+k*3.41,1.45,9,1.72,steel,metal,k*.98)
      }
      block(u,.62,v,3.32,1.24,3.39,gun);pool(u,v,8,8);pool(u,v,7,7,frost)
    }
  }
  for(let j=0;j<4;j++){
    const v=87+j*21
    for(const u of [28,41,58,67]){
      bench(u,v,5,0x304958)
      bench(u,v+5,5,0x304958)
      box(u,.011,v+.9,7,.015,.055,ivory)
      for(const k of both)strip(u+k*3,.014,v+2.4,.04,.018,11,amber)
    }
    for(const u of [14,76]){
      box(u,9.67,v,5,.6,21,steel)
      strip(u,9.35,v,1,.03,19,frost)
      for(const k of both)rail(u+k*2.27,v,0,21,10)
    }
  }
  for(const u of [27,38,49,60,69]){
    cyl(u,.51,60,.27,1.01,gun);cyl(u,.11,60,.92,.18,dark)
    cyl(u,1.5,60,.37,1.17,steel,'z')
    cyl(u,1.5,60.73,.14,.38,seal,'z')
    cyl(u,1.5,59.56,.43,.33,ivory,'z')
    solid(u,.82,60,.81,1.64,1.35)
    interact(u,1.49,60.65,'使用观景镜',()=>state.telescope())
  }
  for(const x of [24,35,44,54,66]){
    const v=66
    for(const k of both){
      box(x+k*2,.022,v,.062,.039,12,gun)
      strip(x+k*2.11,.024,v,.024,.024,12,amber)
      box(x+k*2,.25,58.6,.36,.51,.33,dark)
      strip(x+k*2,.52,58.6,.32,.03,.29,white)
    }
    pool(x,v,9,18,0x9ea7bb)
  }
  for(let i=0;i<6;i++){
    const x=25+10*i
    box(x,.44,55.71,8.87,.87,.81,steel)
    box(x,.72,56.12,8.61,.18,.09,dark)
    strip(x,.72,56.18,8.32,.032,.04,amber)
    for(const k of both){
      box(x+k*4.63,13.42,55.62,.13,26.84,.18,steel)
      strip(x+k*4.73,7.88,55.71,.042,13.26,.05,white)
    }
    for(let j=0;j<12;j++)box(x-3.85+j*.69,.35,56.09,.62,.33,.15,gun)
  }
  // Lift and gallery share one raised floor. Guard rails contain the upper level.
  block(42,8.79,69,36,.42,6,gun)
  strip(42,8.54,69,35,.058,.43,frost)
  for(const v of [66.16,71.84])rail(42,v,35.7,0,9)
  rail(59.85,69,0,5.62,9)
  for(const v of [66.16,71.84]){
    box(22,4.5,v,3.88,9,.18,steel)
    solid(22,5.67,v,3.88,11.34,.18)
    rail(22,v,3.87,0,9)
    strip(22,3.87,v,2,.08,.19)
  }
  block(20.16,5.3,69,.28,10.6,5.8,gun)
  rail(20.16,69,0,5.62,9)
  sign(20.32,4.27,69,5.29,R,'上层观景台','LIFT   /   09 M',amber)
  for(const v of [67,71])cyl(20.54,6,v,.25,12,steel)
  const lift=new T.Group();group.add(lift)
  function moving(x,y,z,w,h,d,color){
    const m=new T.Mesh(cuboid,new T.MeshStandardMaterial({color}));m.position.set(x,y,z);m.scale.set(w,h,d);lift.add(m)
  }
  moving(22,-.12,69,3.93,.26,5.55,steel)
  moving(20.68,1.18,69,.35,.71,.42,amber)
  let going=0
  for(const h of [0,9])interact(20.95,h+1.33,69,h?'乘梯下降':'乘梯上升',()=>{
    if(going||state.floor!==h)return
    if(state.player.x>=23.89||Math.abs(state.player.z-69)>2.56)return state.notify('请站入升降梯')
    going=h?-1:1;state.notify(h?'正在降至主甲板':'正在上升至观景台')
  },2.75)
  animations.push((t,dt)=>{
    const p=state.player
    if(going){
      if(p.x<19||p.x>26||Math.abs(p.z-69)>4){going=0;return}
      p.x=T.MathUtils.clamp(p.x,21.1,23.32);p.z=T.MathUtils.clamp(p.z,66.8,71.2)
      p.y=state.floor=T.MathUtils.clamp(state.floor+dt*going*3,0,9)
      if((going===1&&p.y===9)||(going===-1&&!p.y))going=0
    }
    lift.position.y=state.floor===9||going?state.floor:0
  })
  for(const [x,z] of [[40.5,70.6],[11,75],[47,89]]){
    consoleAt(x,z,0,'观景照明','PANORAMA  /  LIGHTS')
    interact(x,1.44,z+.2,()=>state.lights?'熄灭顶灯':'开启顶灯',()=>{state.lights=!state.lights})
  }
  finish()
  shell(1)
  for(const u of [-19,-39,-59]){
    pool(u,65,15,15)
    for(const [d,y,h,c] of [[9,.2,.4,dark],[7,.5,.4,steel],[6,.8,.21,navy],[5.6,.98,.15,frost],[4,2,2,gun]]){
      cyl(u,y,65,d,h,c,'',c===frost?led:metal)
    }
    for(const k of both){
      box(u+k*2.43,3.91,65,.77,5.12,2.33,ivory)
      cyl(u+k*2.73,6.3,65,2.76,1.11,dark,'x')
      cyl(u+k*3.35,6.3,65,1.82,.17,steel,'x')
    }
    solid(u,3,65,8.9,6,8.9)
    for(let j=0;j<13;j++){
      const z=60+j*.85
      cyl(u,6.31,z,3.85-j*.1,.88,j%4?ivory:gun,'z')
      cyl(u,6.31,z,4-j*.1,.14,j===7?amber:steel,'z')
    }
    cyl(u,6.31,71.1,1.49,1.9,gun,'z');cyl(u,6.31,72,.93,.1,frost,'z',led)
    consoleAt(u,75,0,'光谱成像','WH 01   /   OPTICS')
    interact(u,1.48,75.3,'观测白洞',()=>state.telescope())
    for(const k of both){
      consoleAt(u+k*5,86,0,'辐射光谱','FRAUNHOFER  /  032',amber)
      terminal(u+k*5,86,'光谱记录',['WH-01  ·  白洞候选体','盘缘出现双峰发射线，物质流两侧分别呈现红移与蓝移。','白洞尚未获得观测证实。此处展现的是虚构任务中的光学假想。'])
    }
  }
  finish()


  shell(2)
  // Magnetometry and spectroscopy benches with sample columns.
  for(const u of [-21,-37,-53,-69]){
    for(const v of [101,115]){
      pool(u,v,14,6)
      block(u,.51,v,8,1,2.2,ivory)
      box(u,1.04,v,8.21,.13,2.33,seal)
      for(let j=0;j<6;j++){
        const d=u+j*1.31-3.27
        for(const k of both){
          box(d,.5,v+k*1.13,1.26,.82,.09,steel)
          box(d,.74,v+k*1.21,.64,.07,.065,dark)
        }
        cyl(d,1.25,v,.65,.26,steel);cyl(d,1.38,v,.6,.08,frost,'',led)
        cyl(d,1.96,v,.61,1.09,ivory,'',glass);cyl(d,2.54,v,.66,.16,gun)
        piece(sample,metal,j%3?amber:frost,d,1.83,v,.31,.63,.39,rand(),.7,.7)
      }
      box(u,2.73,v,7.82,.26,1.16,ivory)
      for(const k of both)box(u+k*3.42,5.84,v,.2,6,.21,steel)
      strip(u,2.58,v,7.64,.05,1.05,0xaeffff)
    }
    consoleAt(u,104,0,'样本分析','SPECTRUM   /   18',0xacffdf)
    terminal(u,104,'实验报告',['样本 DF-'+(-u)+' · 舱外采集','硅酸盐颗粒中含有微量铁镍合金。','透射光谱已存档，等待与喷流物质样本比对。'])
    box(u,5.7,108,11,.41,2.7,steel)
    strip(u,5.45,108,10,.07,1.89,white)
    pool(u,108,12,7,0xbaefff)
  }
  finish()
  shell(3)
  for(const u of [-19,-34,-49,-64]){
    bench(u,131,6);bench(u,140,6)
    for(const v of [129,138]){
      block(u,.69,v,5,.1,1.25,0x9b7656)
      pool(u,v,8,3)
      for(const k of both){
        cyl(u+k*1.6,.34,v,.33,.68,steel)
        cyl(u+k*1.6,.85,v,.24,.22,ivory)
        cyl(u+k*1.6,.957,v,.21,.015,0x42210e)
        box(u+k,.777,v,.41,.074,.55,amber)
        cyl(u+k,5.81,v,.079,2,steel)
        cyl(u+k,4.83,v,1.5,.53,0x724626)
        cyl(u+k,4.52,v,1.41,.13,0xffd489,'',lit)
      }
      pool(u,v,8,5,0xffac64)
    }
    for(let j=0;j<6;j++){
      const d=u-3+j*1.32
      if(j===2){
        solid(d,1.62,144,1.27,3.24,1.16)
        box(d,1.62,144.52,1.26,3.24,.08,gun)
        for(const k of both)box(d+k*.59,1.62,144,.07,3.24,1.11,steel)
        for(const y of [.05,1.13,2.14,3.19])box(d,y,144,1.22,.11,1.1,dark)
        box(d,1.53,144,.61,.72,.55,amber)
        sign(d,1.65,143.71,.55,PI,'储备物资','DF  /  01',amber)
        const hinge=new T.Group();hinge.position.set(d+.57,1.6,143.4);group.add(hinge)
        const panel=new T.Mesh(cuboid,new T.MeshStandardMaterial({color:0xb17636}))
        panel.scale.set(1.13,3.01,.07);panel.position.x=-.57;hinge.add(panel)
        const grip=new T.Mesh(cuboid,new T.MeshStandardMaterial({color:seal}))
        grip.scale.set(.08,.55,.11);grip.position.set(-.98,-.06,-.068);hinge.add(grip)
        let open=false
        interact(d,1.46,143.29,()=>open?'关闭储物柜':'开启储物柜',()=>{open=!open})
        animations.push((t,dt)=>{hinge.rotation.y=T.MathUtils.damp(hinge.rotation.y,open?-1.46:0,7.5,dt)})
        continue
      }
      block(d,1.62,144,1.27,3.24,1.16,j%2?gun:steel)
      box(d,1.5,143.41,.85,2.52,.056,ivory)
      box(d+.27,1.39,143.34,.09,.54,.13,dark)
      for(let k=0;k<4;k++)box(d,2.35+.08*k,143.35,.5,.044,.03,dark)
    }
  }
  consoleAt(-18,134,R,'补给站','CREW   /   02',amber)
  terminal(-18,134,'今日供应',['今日主餐 · 菌菇鸡肉饭','植物舱刚送来了这一季的第一筐番茄。','咖啡已备好。请将餐盘送至回收站。'])
  finish()
  shell(4)
  // Separate the captain's sleeping alcove from the chart desk.
  for(const u of [-25,-43,-63]){
    block(u,3,148.36,.58,6,6.65,gun)
    block(u,3,158,.58,6,4,gun)
    for(const k of both){
      strip(u+k*.34,2.26,151.47,.09,4.42,.081,0xffaf66)
      box(u+k*.37,2.68,148.26,.27,4.78,5.06,0x8c633e)
      for(let j=0;j<18;j++)box(u+k*.52,2.64,145.91+j*.27,.14,4.43,.052,0x533223)
    }
  }
  block(-19,.5,149,6,1,1.51,0x775239)
  box(-19,1.04,149,6.2,.1,1.62,0xbf996f)
  sign(-19,1.65,149.19,2,0,'个人日志','CAPTAIN  /  041',amber,true)
  box(-19,1.67,149.09,2.14,1.13,.14,dark)
  terminal(-19,149.87,'个人日志',['航行日 041  ·  北京时间 03:12','今晚熄灯以后，我在观景台一直坐到了换班。','地球在那条光带的另一边。没有人知道，寄回去的这封信要走多久。'])
  bench(-19,150.92,2);bench(-30,155,5)
  for(const u of [-31,-49,-69]){
    block(u,1.81,146.3,8,3.6,1.74,0x755a45)
    for(let r=0;r<5;r++)for(let k=0;k<33;k++){
      const h=.32+rand()*.28
      box(u+(k-16)*.22,.2+.68*r+h/2,147.29,.208,h,.41,[ivory,gun,navy,red,amber][Math.floor(rand()*5)],soft)
    }
    for(let r=0;r<5;r++)strip(u,.17+.68*r,147.5,7.64,.024,.08,0xffc481)
    box(u-1,2.21,159.4,5.42,4,.4,0x92684a)
    box(u-1,2.79,159.16,4,1.4,.2,gun)
    block(u-1,.51,157.34,3.1,1,3.47,0x536477,soft)
    box(u-1,1.13,158.48,2.2,.26,.66,ivory,soft)
    strip(u-1,3.62,159.1,3.38,.12,.06,white)
  }
  finish()
  shell(5)
  // One instanced rosette consists of six folded, curved leaves.
  const leaves=new T.BufferGeometry(),leafVertices=[],leafIndices=[]
  for(let j=0;j<6;j++){
    const a=2.4*j,k=leafVertices.length/3,L=.47+.055*j
    const h=.19+j*.055
    for(const [u,y,v] of [[0,-.5,0],[.51*L,h*.38,-.14],[.5*L,h*.68,0],[.51*L,h*.38,.14],[L,h*.61,0]]){
      leafVertices.push(u*Math.cos(a)+v*Math.sin(a),y,v*Math.cos(a)-u*Math.sin(a))
    }
    leafIndices.push(k,k+2,k+1,k,k+3,k+2,k+1,k+2,k+4,k+2,k+3,k+4)
  }
  leaves.setAttribute('position',new T.Float32BufferAttribute(leafVertices,3))
  leaves.setIndex(leafIndices)
  leaves.computeVertexNormals()
  const foliage=new T.MeshStandardMaterial({roughness:.84,metalness:0,side:T.DoubleSide})
  foliage.onBeforeCompile=(shader)=>{
    shader.uniforms.wind={value:0}
    foliage.userData.wind=shader.uniforms.wind
    shader.vertexShader='uniform float wind;\n'+shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n transformed.x += .083*(position.y+.5)*sin(wind+instanceMatrix[3].x*1.7+instanceMatrix[3].z);')
  }
  const fruit=new T.SphereGeometry(.104,8,6)
  for(let i=0;i<6;i++)for(const z of [188,218]){
    const x=22+i*9
    pool(x,z,9,25)
    solid(x,2,z,3.08,4,18.16)
    for(const s of both)for(const k of both){
      box(x+s*1.54,4.5,z+k*8.91,.19,9,.19,steel)
      cyl(x+s*1.78,5,z+k*8.94,.2,10,ivory)
      cyl(x+s*1.56,11,z+k*8.82,.09,22,gun)
    }
    for(let j=0;j<3;j++){
      const y=.81+j*2.88
      box(x,y,z,3.1,.52,18.24,ivory)
      box(x,y+.23,z,2.89,.32,18.14,dark)
      for(const s of both){
        cyl(x+s*1.58,y,z,.16,18.15,0x638675,'z')
        box(x+s*.78,y+2.43,z,.52,.19,18,steel)
        strip(x+s*.78,y+2.3,z,.45,.07,17.73,0xfffad6)
      }
      for(let l=0;l<84;l++){
        const u=x+rand()*2.62-1.31,v=z+rand()*17.71-8.85
        const height=.84+rand()*.81
        piece(leaves,foliage,[0x548632,0x91be47,0x326a4b,0x97cb6b][l%4],u,y+.32+height/2,v,1.22,height,1.35,rand()-.5,rand()*5,rand()-.5)
        if(i%2&&l%5===0)piece(fruit,soft,red,u+.23,y+.74,v,1,1,1)
      }
    }
    for(const k of both)pool(x+k*1.62,z,5,24,0xa1ff76)
  }
  animations.push(t=>{if(foliage.userData.wind)foliage.userData.wind.value=t*1.32})
  consoleAt(17,201,-R,'生态循环','23.6 C  /  RH 68%',0xaaffe6)
  terminal(17,201,'水培记录',['水培区 · 第 6 号循环泵','温度 23.6 ℃    相对湿度 68%','营养液储量 86%    光照周期正常','下一批作物 · 番茄  /  生菜'])
  finish()
  shell(6)
  // Three shielded toroidal conversion assemblies with service walkways.
  for(const z of [181,238,292]){
    const x=-43
    pool(x,z,43,43)
    solid(x,13,z,23.5,26,23.5)
    cyl(x,21,z,15,42,gun)
    for(let j=0;j<11;j++){
      const y=j*3.92+1
      cyl(x,y,z,23,1.8,steel)
      cyl(x,y+.56,z,23.3,.28,dark)
      cyl(x,y+1.48,z,19.5,1.05,seal)
      cyl(x,y+1.61,z,19.7,.42,j%2?frost:amber,'',lit)
    }
    for(let j=0;j<20;j++){
      const a=j*PI/10,c=Math.cos(a),s=Math.sin(a)
      box(x+11.8*s,21,z+11.8*c,1.07,42,1.48,j%2?dark:ivory,metal,0,a)
      cyl(x+12.5*s,21,z+12.5*c,.38,42,amber)
    }
    const rotor=new T.Mesh(new T.TorusGeometry(12.91,.3,6,96,5.3),new T.MeshBasicMaterial({color:0xffae36}))
    rotor.position.set(x,12,z);rotor.rotation.x=R;group.add(rotor)
    animations.push(t=>{rotor.rotation.z=t*.71})
    for(const k of both){
      rail(x+15*k,z,0,28);rail(x,z+14*k,30,0)
      for(const y of [8,23,35]){
        box(x+16*k,y,z,3.54,1.03,37,steel)
        strip(x+16*k,y-.55,z,.52,.093,34,amber)
        rail(x+17.65*k,z,0,37,y+.51)
      }
      pool(x+15*k,z,16,35,0xff7c1c)
    }
    for(let j=0;j<8;j++){
      const d=z+(j-3.5)*3.61
      block(-10,8,d,3.44,16,3.4,steel)
      for(let k=0;k<4;k++)box(-11.79,2.2+.8*k,d,.19,.57,2.96,dark)
      cyl(-14,14,d,2.29,28,j%3?gun:amber)
    }
    consoleAt(-24,z,R,'热交换系统','HX   /   STANDBY',amber)
    terminal(-24,z,'工程监测',()=>['隔离区压差正常','环境照明负荷  '+(state.lights?'48.6':'3.2')+' kW','反应舱独立冷却系统在线','居住环 1.89 rpm  /  外环 0.80 g'])
  }
  for(let j=0;j<6;j++){
    cyl(-65,3+j*5,240,2.9,157,j%2?steel:ivory,'z')
    for(let n=0;n<10;n++)cyl(-65,3+j*5,170+n*15,3.19,1.25,gun,'z')
    cyl(-15-j*2,38,240,1.46,155,amber,'z')
  }
  finish()
  shell(7)
  for(const x of [28,59])for(const z of [254,296]){
    pool(x,z,31,35)
    for(const k of both){
      box(x+k*11.42,.008,z,.22,.015,30,amber)
      for(let j=0;j<13;j++)strip(x+k*10.72,.019,z+(j-6)*2.3,.32,.028,.29,white)
      box(x+k*5.31,3,z+1.5,9.5,.64,5.18,steel,metal,0,k*.3)
      cyl(x+k*6,3.26,z+3.7,3.49,8,gun,'z')
      cyl(x+k*6,3.26,z+3.3,3.56,5.37,ivory,'z')
      cyl(x+k*6,3.26,z+7.65,2.94,.17,dark,'z')
      cyl(x+k*6,3.26,z+7.73,2.21,.11,navy,'z')
      box(x+k*6,6.64,z+5.82,.53,6.23,3.31,ivory,metal,.38,0,-k*.24)
      box(x+k*6.65,9.41,z+6.94,.64,.35,3.38,red,metal,.38)
      for(const j of both){
        cyl(x+k*2.44,1.06,z+j*4,.47,2.12,steel)
        cyl(x+k*2.44,.26,z+j*4,1.44,.5,dark)
      }
      solid(x+k*6,3.78,z+2,7.62,4.6,9.67)
    }
    solid(x,3.18,z,6.62,6.36,17.47)
    for(let j=0;j<14;j++){
      const d=3.79+Math.min(3.5,j*.61)
      cyl(x,4.28,z-8+j*1.21,d,1.27,j===9?gun:ivory,'z')
      cyl(x,4.28,z-8+j*1.21,d+.03,.07,steel,'z')
    }
    cyl(x,4.28,z-8.74,3.42,.55,dark,'z')
    strip(x,3.71,z-9.07,2.51,.09,.1)
    box(x,6.38,z-5.65,4.52,1.94,5.37,navy,metal,-.23)
    sign(x,5,z+8.42,5,0,'先行者','DF  /  LANDER',amber)
  }
  for(let i=0;i<14;i++){
    const z=240+i*5
    for(let j=0;j<3;j++)for(let k=0;k<2+(i+j)%3;k++)crate(73+j*1.89,1.32*k,z,j%2?amber:ivory)
    solid(75,2.2,z,6.14,4.4,1.51)
  }
  for(let j=0;j<10;j++)box(79.41,1.66+3.22*j,278,.73,2.98,39,steel)
  sign(78.99,19,278,24,-R,'东方号   01','HANGAR   /   DF-01',amber)
  consoleAt(18,266,-R,'停靠管理','04   /   DOCKED',amber)
  terminal(18,266,'停机记录',['先行者一至四号 · 系留完毕','舰载辅助动力已断开，机体检修中。','气密外门闭锁。请经过舰桥进入出舱准备室。'])
  finish()
  const localLight=new T.PointLight(frost,60,19,2)
  const frustum=new T.Frustum(),viewProjection=new T.Matrix4()
  scene.add(localLight)
  return (t,camera,dt)=>{
    const {x,y,z}=camera.position
    const on=state.lights
    lit.color.setScalar(on?1:.015);glow.color.setScalar(on?1:.025)
    localLight.intensity=0
    camera.updateMatrixWorld()
    frustum.setFromProjectionMatrix(viewProjection.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
    for(const area of sectors){
      const dx=Math.max(area.x1-x,x-area.x2,0),dz=Math.max(area.z1-z,z-area.z2,0)
      // Outside observers must still see the hull and interiors through glazing.
      const exterior=Math.abs(x)>69||z>319||y>16||z<0
      const near=(dx<14&&dz<18)||(z<55&&area.z1===55)
      area.group.visible=(near||exterior)&&frustum.intersectsBox(area.bounds)
      if(!area.group.visible)continue
      const detailed=area.bounds.distanceToPoint(camera.position)<110
      if(detailed!==area.detailed){
        area.detailed=detailed
        for(const child of area.group.children)if(child.userData.near)child.visible=detailed
      }
      for(const f of area.animations)f(t,dt)
      if(!dx&&!dz&&y<23){
        localLight.color.setHex(area.color)
        localLight.position.set(x+1.2,y+2.43,z-.61)
        localLight.intensity=on?59:2
      }
    }
  }
}

