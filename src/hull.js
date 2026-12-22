import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'

const TAU = Math.PI * 2
const { sin, cos } = Math
const bone = 0xe3e0d7, grey = 0xa6afb6, shade = 0x686f78, steel = 0x454d59
const carbon = 0x1d2530, gap = 0x0d141f, rust = 0xb84124, gold = 0xe99130
const ice = 0xb3eaff, amber = 0xffce83
const sides = [-1, 1]
const vec = (x, y, z) => new THREE.Vector3(x, y, z)

function texture(w, h, draw) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  draw(c.getContext('2d'), w, h)
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 4
  return t
}

// Distinct edge wear, access covers, relief joints and bolt rows on the armour.
function plating(rand) {
  return texture(512, 512, c => {
    c.fillStyle = '#555863'
    c.fillRect(0, 0, 512, 512)
    for (let i = 0; i < 6; i++) {
      const x = [0, 130, 406][i % 3], y = i < 3 ? 0 : 286
      const w = [130, 276, 106][i % 3], h = i < 3 ? 286 : 226
      c.fillStyle = '#fff'
      c.fillRect(x + 2, y + 2, w - 3, h - 3)
      const b = 212 + 36 * rand()
      c.fillStyle = 'rgb('+b+','+b+','+(b+4)+')'
      c.fillRect(x + 4, y + 4, w - 5, h - 5)
      c.fillStyle = '#65656b'
      for (const xx of [x + 10, x + w - 10])
        for (const yy of [y + 10, y + h / 2, y + h - 10]) c.fillRect(xx, yy, 3, 3)
      c.fillStyle = '#373947'
      c.fillRect(x + 24, y + 26, 17, 5)
      c.fillStyle = '#7d8085'
      for (let j = 0; j < 5; j++) c.fillRect(x + 24, y + 36 + 4*j, 26 + rand()*13, 2)
    }
    for (let i = 0; i < 14000; i++) {
      c.fillStyle = 'rgba(0,0,0,' + rand() * .1 + ')'
      c.fillRect(rand()*512, rand()*512, 1.5, rand()*7)
    }
    const d = c.createRadialGradient(267, 264, 178, 267, 264, 355)
    d.addColorStop(0, '#0000')
    d.addColorStop(1, '#1215265e')
    c.fillStyle = d
    c.fillRect(0, 0, 512, 512)
  })
}

function marking(label, subtitle, light = false) {
  return texture(1024, 256, c => {
    c.fillStyle = light ? '#eaf3f8' : '#192635'
    c.font = '900 144px Microsoft YaHei, sans-serif'
    c.fillText(label, 32, 159, 950)
    c.font = 'bold 42px monospace'
    c.fillText(subtitle, 38, 225, 940)
    c.fillStyle = '#de4919'
    c.fillRect(0, 40, 12, 188)
  })
}

export function createHull(scene, solid) {
  let seed = 9368
  const rand = () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296
  const paint = plating(rand)
  const cells = texture(512, 512, c => {
    c.fillStyle = '#91a0bf'
    c.fillRect(0, 0, 512, 512)
    for (let i=0; i<512; i+=32) for(let j=0;j<512;j+=64) {
      c.fillStyle = ['#173355', '#244367', '#223d6a'][Math.floor(rand()*3)]
      c.fillRect(i, j, 31, 63)
      c.fillStyle = '#406189'
      for (let n=0; n<8; n++) c.fillRect(i, j+8*n, 31, 1)
    }
  })
  const mat = (metalness, roughness, map = null) =>
    new THREE.MeshStandardMaterial({ metalness, roughness, map })
  const plate = mat(.21, .64, paint), plain = mat(.34, .58), panel = mat(.4, .28, cells)
  const lit = new THREE.MeshBasicMaterial({ toneMapped: false })
  const blink = lit.clone()
  const box = new THREE.BoxGeometry(), soft = new RoundedBoxGeometry(1, 1, 1, 1, .075)
  const shaft = new THREE.CylinderGeometry(1, 1, 1, 32)
  const bar = new THREE.CylinderGeometry(1, 1, 1, 7)
  const bell = new THREE.CylinderGeometry(1, .54, 1, 32)
  const tmp = new THREE.Object3D()
  const section = new THREE.Group(), platform = new THREE.Group(), wheel = new THREE.Group()
  const drive = new THREE.Group()
  scene.add(section, platform, wheel, drive)
  wheel.position.set(0, -70, 650)
  let target = platform, basis = new THREE.Matrix4()
  const batches = new Map()

  function local(x, y, z, angle, draw) {
    const old = basis
    basis = old.clone().multiply(new THREE.Matrix4().makeRotationZ(angle).setPosition(x,y,z))
    draw()
    basis = old
  }
  function part(g, m, tint, x, y, z, w, h, d, rx=0, ry=0, rz=0, q) {
    const key = g.id + ':' + m.id
    if (!batches.has(key)) batches.set(key, {g,m,instances:[]})
    tmp.position.set(x, y, z)
    tmp.scale.set(w, h, d)
    if(q) tmp.quaternion.copy(q)
    else tmp.rotation.set(rx, ry, rz)
    tmp.updateMatrix()
    batches.get(key).instances.push([tmp.matrix.clone().premultiply(basis), tint])
  }
  function finish(next) {
    const color = new THREE.Color()
    for (const {g,m,instances} of batches.values()) {
      const mesh = new THREE.InstancedMesh(g, m, instances.length)
      instances.forEach(([matrix, tint], i) => {
        mesh.setMatrixAt(i, matrix)
        mesh.setColorAt(i, color.setHex(tint))
      })
      target.add(mesh)
    }
    batches.clear()
    target = next
  }
  const block = (x,y,z,w,h,d,c=steel,m=plain,rx=0,ry=0,rz=0) =>
    part(box,m,c,x,y,z,w,h,d,rx,ry,rz)
  const cover = (x,y,z,w,h,d,c=bone) => part(soft,plate,c,x,y,z,w,h,d)
  const cyl = (x,y,z,r,d,c=grey,m=plain,g=shaft) => part(g,m,c,x,y,z,r,d,r,TAU/4)
  function tube(a,b,r,c=steel) {
    const dir = vec(...b).sub(vec(...a)), len = dir.length()
    const mid = vec(...a).addScaledVector(dir,.5)
    const q = new THREE.Quaternion().setFromUnitVectors(vec(0,1,0), dir.normalize())
    part(bar,plain,c,mid.x,mid.y,mid.z,r,len,r,0,0,0,q)
  }
  function mark(map,x,y,z,w,h,ry=0) {
    const mat = new THREE.MeshBasicMaterial({map,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-2})
    const decal = new THREE.Mesh(new THREE.PlaneGeometry(w,h),mat)
    decal.position.set(x,y,z)
    decal.rotation.y = ry
    target.add(decal)
  }

  // The anchor of the EVA handrail is also the return point for the suit.
  const portX = -24.5
  solid(portX,-.36,-7,7.5,.7,14)
  local(portX,0,0,0,()=>{
    block(0,-.42,-7,7.5,.52,14,carbon)
    for (let i=0;i<10;i++) {
      const z = -i*1.4-.7
      for (let j=-2;j<=2;j++) block(1.48*j,-.11,z,1.452,.20,1.375,j===0?grey:shade,plate)
      for (const s of sides) {
        block(s*3.21,-.01,z,.12,.025,1.22,gold)
        block(s*2.28,-.01,z,.052,.026,.92,ice,lit)
        if (i%3===1) block(s*.32,-.011,z,.09,.022,.83,bone,plain,0,s*.72)
        for(let k=0;k<9;k++) block(s*2.73,.002,z+(k-4)*.117,.48,.012,.062,gap)
      }
    }
    for (const s of sides) {
      const x = s*3.58
      solid(portX+x,.53,-7,.19,1.24,14)
      block(x,-.55,-7,.6,.85,14,shade,plate)
      for (const h of [.53,1.08]) cyl(x,h,-7,.045,13.7,h===1.08?gold:steel)
      for (let i=0;i<=7;i++) {
        const z = -.16-i*1.95
        block(x,.45,z,.1,1.22,.1,grey)
        block(x,.18,z,.19,.4,.24,carbon)
        block(x,.2,z,.21,.23,.11,i%7?ice:amber,lit)
        cyl(x,1.08,z,.071,.22,steel)
        if (i<7) {
          tube([x,-.7,z],[x,-2.3,z-1.95],.115)
          tube([x,-2.3,z],[x,-.7,z-1.95],.115)
        }
      }
      block(x,-2.21,-7,.57,.46,14,carbon)
      tube([x,-2.12,-13.86],[x,-11,2],.28)
      tube([x,-2.12,-13.86],[x,-7,-5.2],.19,gold)
    }
    block(0,-1.32,-13.81,7.65,2.56,.4,grey,plate)
    for(let i=-10;i<=10;i++) block(i*.349,-.27,-14.03,.17,.36,.045,i%2?gap:gold,plain,0,0,.51)
    block(0,-1.32,-14.05,6.8,1.4,.055,carbon)
    for(const s of sides) block(s*3,-1.36,-14.1,.24,.98,.11,amber,blink)
  })
  mark(marking('EVA  01','DONGFANG    /    AIRLOCK',true),portX,-1.32,-14.09,4.7,1.15,TAU/2)
  finish(section)

  // Static pressure vessel below the explorable decks.
  function volume(x,y,z,w,h,d,c) {
    cover(x,y,z,w,h,d,c)
    solid(x,y,z,w,h,d)
  }
  volume(0,-11.4,28,61,19,56,steel)
  volume(0,-29,43,53,23,55,shade)
  volume(0,-52,97,46,34,118,carbon)
  volume(0,-57,194,133,95,260,steel)
  volume(0,-13,187.6,160,22,265,shade)
  volume(0,-113,217,96,26,232,grey)
  block(0,-1.23,28,61,1.74,56,grey,plate)
  block(0,-1.25,188,160.1,1.76,265,grey,plate)
  solid(0,-1.23,28,61,1.74,56)
  solid(0,-1.25,188,160.1,1.76,265)
  block(0,-9.4,1,34,11,3,bone,plate)
  mark(marking('东方号    DF-01','D O N G F A N G     /     SCIENCE VESSEL'),0,-9.4,-.53,26,6.5,TAU/2)
  // Coaxial optical bench. The baffles terminate inside the pressure shell,
  // while the external service clamps are accessible from the EVA platform.
  const optic = 0x173344
  cyl(0,-53,39,15,5,steel)
  cyl(0,-53,35,13.7,3,grey)
  cyl(0,-53,32,11.7,4,rust)
  cyl(0,-53,30,11.2,4,carbon)
  cyl(0,-53,28,9.6,3,gap)
  cyl(0,-53,26.44,8.1,.5,optic)
  solid(0,-53,32,23,23,12)
  for(let j=0;j<20;j++)local(0,-53,0,j*TAU/20,()=>{
    block(0,13.3,34,2,2,6,shade)
    block(0,10,28,1.6,.37,.3,j%3?grey:ice,j%3?plain:lit)
    if(j%5===0)tube([0,0,22],[0,12.3,32],.4,steel)
  })
  cyl(0,-53,22,2.2,3,carbon)
  cyl(0,-53,19.8,1.6,1.45,grey)
  for(let j=0;j<23;j++){
    const x = (j-11)*2.02
    block(x,-29,15.33,1.73,13,1.5,j%4?steel:shade)
    block(x,-26,14.53,1.01,4.6,.43,j%6?carbon:amber,j%6?plain:lit)
    block(x,-32,14.49,1.04,.43,.48,j%6?grey:gold)
  }
  for(const y of [-21,-37]){
    tube([-23,y,15.5],[23,y,15.5],.81,grey)
    for(let i=-2;i<=2;i++) block(i*9.6,y,15.5,.71,2.07,2.24,rust)
  }
  for (const s of sides) {
    // Nose instrument trays and external beacons.
    for(const y of [-2,-16.5]){
      block(0,y,.3,40,1.27,1,carbon)
      for (let j=1;j<12;j++) {
        block(s*j*1.6,y,-.27,1.15,.31,.15,j%7?ice:amber,j%3?lit:plain)
      }
    }
    for(let j=0;j<5;j++) {
      cover(s*30,-10,5.8+j*11,3.27,16,10.7,j===2?rust:grey)
    }
    for(let j=0;j<3;j++) {
      const x = s*(17.8+j*.84)
      tube([x,-3,.14],[x,-16,.14],.3,j?steel:rust)
      for(const y of [-5,-12,-13])block(x,y,.08,.72,.19,.69,grey)
    }
    block(s*25,-11.54,-.116,8.6,1.3,.43,carbon)
    block(s*25,-11.54,-.38,7.11,.26,.12,ice,lit)
    block(s*25,-16,-.116,8.6,5.61,.43,shade,plate)
    for(const x of [22,25,28]){
      cyl(s*x,-16,-.58,1.15,1.6,carbon)
      cyl(s*x,-16,-1.45,.69,.3,gap)
      cyl(s*x,-16,-1.61,.37,.12,optic)
    }
    for(let j=0;j<4;j++) {
      const x = s*(29+8.5*j)
      block(x,-58,64,8.1,65,8,steel)
      cover(x,-42,60,7.93,31,7,j%2?grey:shade)
      cover(x,-77,62,6.83,26,7,grey)
      block(x,-36,56.8,5.2,2.36,2,rust)
      block(x,-42,56.8,5.2,1.43,2,carbon)
      tube([x,-64,57],[x,-83,57],.75,steel)
      tube([x,-80,57],[x,-88,62],.75,steel)
    }
    tube([s*19,-67,43],[s*26,-78,66],2.07,grey)
    for(let j=0;j<20;j++) {
      const x = s*(1.35+j*2.97)
      block(x,-95,64,2.7,8.7,3,shade)
      block(x,-95,62,1.27,3.3,3,j%4?carbon:ice,j%4?plain:lit)
    }
    cyl(s*24,-21,34,1.05,33,rust)
    for(const x of [33,64]) {
      block(s*x,-10.22,56,29.5,18.4,4,grey,plate)
      block(s*x,-8.6,53.8,27.5,5,.53,carbon)
      for(let j=-9;j<=9;j++) block(s*x+j*1.37,-8.75,53.38,.68,2.45,.37,j%5?shade:ice,j%5?plain:lit)
    }
    for(let i=0;i<10;i++){
      const z = 68+i*26.48
      cover(s*76,-12.5,z,10.5,21,25.7,i%5===2?rust:bone)
      block(s*81.2,-11,z,.69,6.6,22,steel)
      for(let j=0;j<7;j++) block(s*81.6,-10,z-8+j*2.8,.42,1.42,1.8,j%5?amber:shade,j%5?lit:plain)
      block(s*70,-56,z,12,64,24,i===0 || i===9?grey:steel,plate)
      tube([s*78,-23,z-10],[s*50,-105,z+10],1.7,shade)
      tube([s*78,-23,z+10],[s*50,-105,z-10],1.7,shade)
      const hh = 34 + 20*rand()
      cover(s*72,-56,z,14,hh,18,i===2||i===7?rust:grey)
      block(s*48,-108,z,13,18,22,bone,plate)
    }
    for(const y of [-73,-79,-85]) cyl(s*73,y,197,2.25,240,y===-79?rust:steel)
    for(let j=0;j<6;j++) block(s*56,-102,110+j*31,13,13,26,shade,plate)
    // Hull registration visible on flybys.
    block(s*79.2,-44,197,2.9,33,125,bone,plate)
    mark(marking('D F - 0 1','东方号   /   DONGFANG    •    CNS'),s*80.74,-44,197,101,25,s*TAU/4)
    for (const z of [74,305]) {
      tube([s*52,-116,z],[s*111,-159,z+10],2.45,grey)
      tube([s*69,-80,z+27],[s*111,-159,z+10],1.45)
      block(s*111,-159,z+10,9,14,9,bone,plate)
      tube([s*111,-153,z+10],[s*111,-204,z+10],.72,grey)
      block(s*111,-204,z+10,1.84,1.84,2.1,s<0?0xff4a34:0x68ffc6,blink)
    }
  }
  // Radio dish points forward under the bow.
  const dish = new THREE.SphereGeometry(52, 36, 10, 0, TAU, 0, .79)
  tube([0,-96,160],[0,-173,122],6,steel)
  tube([0,-95,107],[0,-173,122],4,grey)
  cyl(0,-173,118,14,21,carbon)
  const dishMat = mat(.3,.6,paint)
  dishMat.side = THREE.DoubleSide
  part(dish,dishMat,bone,0,-173,56,1,1,1,TAU/4)
  solid(0,-173,100,64,65,16)
  for (let i=0;i<8;i++) local(0,-173,0,i*TAU/8,()=>{
    tube([0,36,92],[0,6,109],.9,steel)
    if(i%2===0) tube([0,36,92],[0,0,52],.72,grey)
  })
  cyl(0,-173,52,3.3,10,gold)
  finish(drive)

  // Central backbone. Rotating bearings are mechanically separate from the truss.
  const axis = -70
  cyl(0,axis,710,23,824,carbon,plate)
  solid(0,axis,710,45,45,824)
  for(let i=0;i<8;i++) local(0,axis,0,TAU*i/8,()=>{
    cyl(0,35,709,2.52,819,grey)
    for(let j=0;j<21;j++){
      const z = 319+j*38
      tube([-13,32,z],[13,32,z+38],1.52,shade)
      tube([13,32,z],[-13,32,z+38],1.29,steel)
      if(j%4===0) block(0,34,z,28,6,8,grey,plate)
    }
  })
  for(const z of [342,512,782,994,1090]){
    cyl(0,axis,z,57,37,shade,plate)
    solid(0,axis,z,98,98,37)
    for(let i=0;i<12;i++) local(0,axis,0,TAU*i/12,()=>{
      cover(0,54,z,28,21,32,i%4===0?rust:bone)
      block(0,64,z,8,4,27,steel)
      block(0,66,z,5,2,7,i%3?ice:amber,lit)
    })
  }
  for (let i=0;i<8;i++) local(0,axis,0,TAU*i/8,()=>{
    cyl(0,53,427,17,113,grey,plate)
    cyl(0,53,885,16,164,bone,plate)
    for(const z of [379,404,443,475,817,899,955]) cyl(0,53,z,17.7,6,z%2?steel:rust)
    for(const z of [535,764,1063]) {
      cover(0,46,z,28,23,21,grey)
      block(0,59,z,21,4,14,steel)
    }
  })
  // Solar and heat-rejection wings.
  for(const s of sides) {
    for (const z of [424,884]) {
      const width = z===424?173:141
      const x0 = 70
      tube([s*51,axis,z],[s*(width+x0),axis,z],3.4,grey)
      solid(s*(x0+width/2),axis,z,width,6,149)
      for(let k=0;k<8;k++){
        const x = s*(x0+(k+.5)*width/8)
        for (const j of sides) {
          block(x,axis,z+j*40,width/8-1.4,1.4,72,0xffffff,panel)
          block(x+s*(width/16-.62),axis,z+j*40,.84,1.7,72,grey)
          block(x,axis,z+j*76,width/8-.84,1.7,.76,grey)
          block(x,axis,z+j*40,width/8-.84,1.7,.32,grey)
          tube([x,axis-2,z+3*j],[x+s*width/16,axis-1,z+33*j],.6,steel)
        }
        block(x,axis,z,8,8,9,shade,plate)
      }
    }
  }
  // Thrust section. Each engine has a jacket, secondary fuel feed, gimbal
  // mount and flared metallic nozzle. The violet inserts are recessed.
  cyl(0,axis,1136,67,65,steel,plate)
  solid(0,axis,1136,128,125,66)
  function motor(x,y,r) {
    cyl(x,y,1162,r,95,grey,plate)
    cyl(x,y,1207,r*.87,32,carbon)
    cyl(x,y,1248,r,64,shade,plain,bell)
    cyl(x,y,1274,r*.96,12.2,gap)
    cyl(x,y,1279,r*.82,2.4,0x658edb,lit)
    cyl(x,y,1280,r*.7,.6,0xc9eaff,lit)
    for(let j=0;j<8;j++) {
      cyl(x,y,1158+j*6,r*1.018,2.5,steel)
      cyl(x,y,1224+j*7.4,r*(.62+j*.055),1.4,carbon)
    }
  }
  motor(0,axis,34)
  solid(0,axis,1224,65,65,112)
  for(let i=0;i<6;i++) {
    const a = TAU*i/6
    local(0,axis,0,a,()=>{
      tube([0,49,1107],[0,90,1168],11,steel)
      motor(0,84,31)
      cover(0,86,1125,57,62,94,bone)
      block(0,115,1110,20,9,35,shade,plate)
      for(const s of sides) {
        cyl(s*16,110,1164,3.4,87,rust)
        tube([s*16,110,1207],[s*13,89,1223],3.4,steel)
      }
    })
    solid(-sin(a)*84,axis+cos(a)*84,1179,58,58,202)
  }
  finish(wheel)

  const spokes = []
  const segments = 48
  // Hub bearing, triangulated radial bridges, dual habitation decks at
  // 200 m radius. A non-rotating collider band keeps the rim continuous.
  cyl(0,0,0,56,104,steel,plate)
  solid(0,axis,650,100,100,105)
  for(const s of sides) {
    cyl(0,0,s*46,62,10,grey)
    cyl(0,0,s*56,53,7,carbon)
  }
  for(let i=0;i<segments;i++) {
    const a = TAU*i/segments
    const side = i%2 ? 1 : -1
    solid(-sin(a)*199,axis+cos(a)*199,650,26,26,60)
    local(0,0,0,a,()=>{
      if(i%6===0){
        block(0,122,0,13,141,29,grey,plate)
        for(const x of [-6,6]) for(const z of [-17,17]) {
          tube([x,49,z],[x,183,z],1.8,bone)
          tube([x,49,z*2.1],[x,105,z],1.14,shade)
          for(let j=0;j<4;j++) tube([x,70+30*j,z],[x,100+30*j,-z],.98,carbon)
        }
        for(const s of sides) {
          tube([0,108,s*15],[s*51,186,s*14],1.5,shade)
          cover(0,78,s*18,16,53,11,bone)
          block(0,77,s*24,15,5,1,rust)
        }
        cover(0,166,0,22,36,40,grey)
        cover(0,59,0,25,15,69,bone)
        for(let j=0;j<8;j++) {
          const r = 64+j*16
          const bounds = solid(-sin(a)*r,axis+cos(a)*r,650,16,16,36)
          if (bounds) spokes.push({a,r,bounds})
        }
      }
      block(0,197,0,27,19,36,steel)
      for(const s of sides) {
        const spot = i%12===0 ? rust : i%3===0 ? grey : bone
        cover(0,198,s*19,26.26,27,22,spot)
        block(0,197,s*29.99,24,8,1,carbon)
        for (let j=-4;j<=4;j++) {
          const on = rand()>.27
          block(j*2.4,198,s*30.65,1.65,2.4,.42,on?(rand()>.25?amber:ice):shade,on?lit:plain)
        }
        block(0,187,s*29,19,1.05,4,shade)
        block(0,212,s*16,20,2,13,i%5?grey:shade,plate)
        if(i%6===0) block(0,209,s*31,4,4,3,0xff4527,blink)
      }
      block(0,205,0,27,8,9,carbon)
      block(0,210,0,26,3,6,rust)
      block(side*9,213,0,2,2,4,ice,lit)
    })
  }
  finish(null)

  // Articulated tracking array. It slews through a limited arc to avoid
  // crossing the radiator wings or habitat ring.
  const antenna = new THREE.Group()
  antenna.position.set(0,-132,255)
  scene.add(antenna)
  target = antenna
  tube([0,13,0],[0,-73,0],2.6,shade)
  for(const s of sides) tube([0,-45,0],[18*s,-75,0],1.4,grey)
  finish(antenna)
  for(const s of sides){
    const unit = new THREE.Group()
    antenna.add(unit)
    unit.rotation.x = TAU/12
    unit.position.set(18*s,-75,0)
    target = unit
    part(dish,dishMat,grey,0,0,-14,.34,.34,.34,TAU/4)
    for(let j=0;j<4;j++) local(0,0,0,TAU*j/4,()=>{
      tube([0,12,-1.7],[0,0,-15],.32,bone)
    })
    cyl(0,0,-15,1.2,4,gold)
    finish(antenna)
  }

  // Inspection vehicle servicing the optical bay; only load these draws
  // into a frame when the camera is close enough to resolve the drone.
  const drone = new THREE.Group()
  target = drone
  scene.add(drone)
  cover(0,0,0,1.26,.77,1,grey)
  block(0,0,-.4,1.07,.6,.44,carbon)
  block(0,.33,-.59,.94,.09,.08,gold)
  cyl(0,0,-.64,.18,.22,steel)
  cyl(0,0,-.76,.12,.04,optic)
  cyl(0,0,-.79,.075,.03,ice,lit)
  for (const s of sides) {
    cover(.68*s,0,0,.28,.89,.91,gold)
    cyl(.68*s,.3,-.5,.085,.21,shade)
    block(.68*s,.3,-.61,.1,.1,.08,ice,lit)
    block(.68*s,.47,0,.1,.12,.18,0xff6040,blink)
    tube([.53*s,-.28,0],[.94*s,-.87,-.14],.071,grey)
    tube([.94*s,-.87,-.14],[.58*s,-1.11,-.88],.055,steel)
    block(.94*s,-.87,-.14,.16,.16,.16,carbon)
    block(.58*s,-1.11,-.88,.17,.21,.17,gold)
  }
  tube([0,.31,.21],[0,.91,.21],.022,steel)
  finish(null)
  const droneCollider = solid(-18,-9,-6,1.68,1.32,1.07)

  const omega = Math.sqrt(9.80665*.8/200)
  // Cull whole assemblies before testing individual instance batches. The
  // bounding sphere of one 1200 m long draw would overlap the command deck.
  const frustum = new THREE.Frustum(), projection = new THREE.Matrix4()
  const limits = [
    [drive, new THREE.Box3(vec(-250,-190,290),vec(250,55,1281))],
    [section, new THREE.Box3(vec(-119,-211,-2),vec(119,-.31,341))],
    [platform, new THREE.Box3(vec(-29,-12,-14.3),vec(-20,1.2,3))]
  ]
  return function update(time, camera) {
    const dx = -17 + 3.5*sin(.19*time), dy = -9 + 1.5*cos(.23*time)
    drone.position.set(dx,dy,-6)
    drone.rotation.set(.07*cos(.61*time),.28*sin(.32*time),.06*cos(.39*time))
    drone.visible = !camera || camera.position.distanceToSquared(drone.position) < 160*160
    if (droneCollider) {
      droneCollider.x1 = dx-.84; droneCollider.x2 = dx+.84
      droneCollider.y1 = dy-.89; droneCollider.y2 = dy+.43
    }
    if(camera?.isPerspectiveCamera) {
      camera.updateMatrixWorld()
      frustum.setFromProjectionMatrix(projection.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
      for(const [group,bounds] of limits) group.visible = frustum.intersectsBox(bounds)
    }
    wheel.rotation.z = omega * time
    blink.color.setScalar(.09 + .9 * Math.max(0,cos(time*3.8))**6)
    antenna.rotation.y = .85*sin(.092*time)
    for(const {a,r,bounds} of spokes) {
      const ang = a + wheel.rotation.z
      const x = -sin(ang)*r, y = axis + cos(ang)*r
      bounds.x1 = x-8; bounds.x2 = x+8
      bounds.y1 = y-8; bounds.y2 = y+8
    }
  }
}
