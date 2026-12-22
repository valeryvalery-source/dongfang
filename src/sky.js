import * as THREE from 'three';
import galaxy from './cosmos/galaxy.webp?inline';
import plasma from './cosmos/plasma.webp?inline';
import turbulence from './cosmos/turbulence.webp?inline';
import belts from './cosmos/belts.webp?inline';

// A transfer table for a distant observer in the exterior Schwarzschild field.
// u = GM/(c²r), with impact distance b measured in units of 3√3 GM/c².
// The table stores u after sweeping angle φ and φ+π (the next crossing of
// the disk plane) and the net deflection for a ray that escapes to infinity.
// Half floats keep filtering available without OES_texture_float_linear.
function transferMap() {
  const w=1536,h=256, sub=2, step=Math.PI/(h-1)/sub;
  const data = new Uint16Array(w*h*4);
  const encode = THREE.DataUtils.toHalfFloat;
  for (let i=0;i<w;i++) {
    const b=Math.pow((i+.5)/w,2)*20;
    let u=0,v=1/(Math.sqrt(27)*b), deflection=0;
    for (let k=0;k<7*sub*h;k++) {
      if (k%sub===0) {
        const row=k/sub;
        if (row<h) data[(row*w+i)*4]=encode(u);
        if (row>=h-1 && row<2*h-1) data[((row-h+1)*w+i)*4+1]=encode(u);
      }
      // u'' = -u + 3u². Stop at escape or at the Schwarzschild radius.
      v+=step*.5*(3*u-1)*u;
      u+=step*v;
      v+=step*.5*(3*u-1)*u;
      if(u>.5) {u=.5; v=0; if(k>2*sub*h) break; continue;}
      if(u<0) { deflection=step*(k+1)-u/v-Math.PI; break; }
    }
    const f=encode(deflection);
    for(let j=0;j<h;j++) data[(j*w+i)*4+2]=f;
  }
  const tex=new THREE.DataTexture(data,w,h,THREE.RGBAFormat,THREE.HalfFloatType);
  tex.minFilter=tex.magFilter=THREE.LinearFilter;
  tex.needsUpdate=true;
  return tex;
}

const fragmentShader = /*glsl*/`
uniform sampler2D uSky,uPlasma,uNoise,uBelts,uMap;
uniform float uTime,uDetail;
varying vec3 vRay;
const float PI=3.141592654;
const float TAU=6.283185307;
const vec3 hole=normalize(vec3(.18,.115,-1.));
const vec3 east=normalize(cross(hole,vec3(0.,1.,0.)));
const vec3 north=cross(east,hole);
const float radius=.156;
const vec3 warm=vec3(1.,.61,.29);

mat2 turn(float a) { float c=cos(a),s=sin(a); return mat2(c,s,-s,c); }
float sq(float a){return a*a;}
float gas(vec2 p) {return textureLod(uNoise,p,0.).r;}

vec3 background(vec3 rd){
  vec2 uv=vec2(atan(rd.x,-rd.z)/TAU,asin(clamp(rd.y,-1.,1.))/PI)+.5;
  vec3 nebula=textureLod(uSky,uv,min(3.75,log2(1.+700.*length(fwidth(uv))))).rgb;
  vec3 color=pow(nebula,vec3(2.18))*1.1;
  // Crisp stars above the diffuse galactic light.
  vec2 q=uv*vec2(298.,149.);
  vec2 h=fract(floor(q)*vec2(.1031,.1171));
  h+=dot(h,h.yx+19.19);
  vec2 star=fract(h*h.yx+h*h);
  if(star.x<.34){
    vec2 offset=fract(star*31.7)*.83+.085;
    float d=length(fract(q)-offset);
    color+=(exp(-sq(d*21.))+.023*exp(-sq(d*5.)))*(.07+1.2*pow(star.y,5.))*vec3(.8,.9,1.);
  }
  return color;
}

// Emission/optical depth are artistic, unlike the geodesic transfer above.
// A differential rotation rate advects the density field, not the camera.
vec4 disk(float u,vec2 n,float angle,float secondary){
  if (u<.0096 || u>.199) return vec4(0.);
  float r=.19245/u;
  float v=log(r)/3.;
  float speed=.0074/(r*sqrt(r));
  float az=atan(n.x*sin(angle),cos(angle))/TAU+.5;
  vec2 uv=vec2(az-mod(uTime,72.)*speed,v);
  float footprint=clamp(log2(.2+540.*fwidth(v)),.46,3.1)+max(0.,2.-uDetail)*.35;
  float streak=textureLod(uPlasma,uv,footprint).r;
  {
    float age=mod(uTime,72.);
    vec2 uv2=vec2(az-(mod(age+36.,72.)+36.)*speed,v);
    streak=mix(streak,textureLod(uPlasma,uv2,footprint).r,smoothstep(18.,36.,abs(age-36.)));
  }
  float gasCloud=gas(vec2(az*2.+.22-uTime*.004,v*1.6));
  float ripple=mix(.5,gas(vec2(az*4.+uTime*.003,v*3.)),.38);
  float density=streak*.99+.50*gasCloud+.21*ripple-.368;
  float leading=1.-smoothstep(1.08,1.95,r);
  float mass=smoothstep(1.01,1.22,r)*(1.-smoothstep(7.,19.,r));
  float shift=1.+.78*n.x*(1.-secondary*2.)/sqrt(r);
  float intensity=exp2((density-.5)*6.7)*pow(1.73/r,2.42)*shift;
  vec3 color=mix(vec3(.93,.31,.081),vec3(1.,.77,.51),exp(-.40*(r-1.)));
  color=mix(color,vec3(.77,.91,1.),clamp(leading*.96-.28+.43*n.x,0.,.75));
  float optical=mass*clamp(.28+1.12*density,.0,.98);
  return vec4(color*intensity*mass*(.72+.26*secondary),optical);
}

vec3 lensed(vec3 ray){
  float z=dot(ray,hole);
  vec2 plane=vec2(dot(ray,east),dot(ray,north));
  float dist=max(.00001,length(plane));
  float b=dist/(radius*max(z,.001));

  vec2 n=turn(-.206)*plane/dist;
  vec2 p=n*b;
  float angle=atan(.118,-n.y);
  vec3 transfer=textureLod(uMap,vec2(sqrt(b/20.),(angle/PI*255.+.5)/256.),0.).rgb;
  float delta=transfer.z*(1.-smoothstep(6.,18.,b));
  float theta=atan(dist,z)-delta;
  vec3 warped=hole*cos(theta)+(plane.x*east+plane.y*north)*(sin(theta)/dist);
  vec3 sky=background(warped)*smoothstep(1.,1.016,b);

  if(b<1.13){
    // Hypothetical luminous interior with several shearing plasma layers.
    float phase=atan(p.y,p.x)/TAU;
    float corona=textureLod(uPlasma,vec2(phase+uTime*.004,b*.68),.0).r;
    float haze=gas(p*.19+uTime*.0006);
    float shell=exp(-abs(b-.73)*31.);
    float core=(.19+pow(max(0.,1.-b),1.8)*7.)*(.38+haze*1.16+corona*.64);
    vec3 inner=mix(vec3(1.,.77,.49),vec3(.78,.92,1.),clamp(1.2-b,0.,1.));
    sky+=inner*(core+shell*sq(corona)*2.8)*(1.-smoothstep(.7,.934,b));
  }

  vec4 indirect=disk(transfer.y,n,angle+PI,1.);
  sky=sky*(1.-indirect.a)+indirect.rgb;
  float ring=abs(b-1.);
  sky+=vec3(.87,.91,1.)*(2.52*exp(-ring*135.)+.096*exp(-ring*21.));
  vec4 direct=disk(transfer.x,n,angle,0.);
  sky=sky*(1.-direct.a)+direct.rgb;

  // A narrow filament of ejecta. Its visibility is modulated by plasma,
  // so most of the surrounding sky remains in darkness.
  float h=abs(p.y);
  if(h>1.35 && abs(p.x)<h*.25){
    float x=p.x/h;
    float col=gas(vec2(x*.68,log(h)*.25-uTime*.005));
    float flux=exp(-sq(x*18.))*(.28+col*col*3.)*smoothstep(1.35,2.5,h);
    sky+=vec3(.24,.52,1.)*flux*.138/h*(1.-smoothstep(12.,18.,h));
  }
  // Diffraction and optical scatter approximated in angular coordinates.
  sky+=warm*(.062*exp(-abs(b-1.33)*1.6)+.009*exp(-b*.66));
  sky+=warm*exp(-abs(p.y+.12)*2.32-b*.44)*.112;
  return sky;
}

vec3 giant(vec3 ray,vec3 sky){
  vec3 center=normalize(vec3(-.39,.18,-1.));
  float z=dot(ray,center);
  if(z<.938) return sky;
  vec3 e=normalize(cross(center,vec3(0.,1.,0.)));
  vec3 up=cross(e,center);
  vec2 q=turn(.32)*vec2(dot(ray,e),dot(ray,up))/.089;
  float d=length(q);
  vec3 light=normalize(vec3(.86,.49,-.41));
  vec2 ringP=vec2(q.x,q.y/.165);
  float ringR=length(ringP);
  if(d<1.){
    vec3 normal=vec3(q,sqrt(max(0.,1.-d*d)));
    float lat=asin(normal.y);
    vec2 uv=vec2(atan(normal.x,normal.z)/TAU+uTime*.00027,lat/PI)+.5;
    float storms=textureLod(uBelts,uv,.2).r;
    float cover=gas(uv*vec2(1.,2.));
    float scatter=pow(max(.0,1.-normal.z),3.);
    float daylight=dot(light,normal);
    float t=(normal.z*.165+normal.y)/(.165*light.z+light.y);
    float shadowRadius=length((normal-t*light).xz);
    if(t<0.) daylight*=1.-.52*smoothstep(1.28,1.38,shadowRadius)*(1.-smoothstep(1.93,2.04,shadowRadius));
    vec3 albedo=mix(vec3(.018,.073,.22),vec3(.63,.81,.96),pow(storms,2.02));
    albedo*=.81+.29*cover;
    vec3 surface=albedo*(.024+.95*max(.0,daylight));
    surface+=vec3(.07,.32,.77)*scatter*(.035+1.75*max(0.,daylight+.38));
    surface+=vec3(.29,.51,.81)*(.025+.74*max(0.,daylight+.35))*exp(-abs(d-1.)*67.);
    sky=surface;
  } else {
    sky+=vec3(.17,.46,.96)*(.02+max(0.,dot(normalize(q),light.xy)))*.77*exp(-(d-1.)*25.);
  }
  if((q.y<0. || d>1.) && ringR>1.23 && ringR<2.11){
    float band=textureLod(uPlasma,vec2(.33,ringR*.44),2.7).r;
    band+=(.06*sin(ringR*66.)+.045*cos(ringR*42.));
    float visible=smoothstep(1.23,1.38,ringR)*(1.-smoothstep(1.89,2.11,ringR));
    visible*=smoothstep(.006,.02,abs(ringR-1.7));
    float lit=smoothstep(-.61,.86,dot(normalize(ringP),vec2(.9,-.4)));
    sky=mix(sky,vec3(.69,.8,1.)*(.065+.52*lit)*band,visible*band*.8);
  }
  return sky;
}

// Tiny rocky satellites lit from the direction of the emission core.
vec3 moon(vec3 ray,vec3 center,float radius,vec3 sky){
  float z=dot(ray,center);
  if(z<.997) return sky;
  vec3 e=normalize(cross(center,vec3(0.,1.,0.)));
  vec3 up=cross(e,center);
  vec2 q=vec2(dot(ray,e),dot(ray,up))/radius;
  float d=dot(q,q);
  if(d>=1.) return sky;
  vec3 normal=vec3(q,sqrt(1.-d));
  vec3 light=normalize(vec3(dot(hole,e),dot(hole,up),-.41));
  vec2 uv=q*.088+center.xy;
  float relief=gas(uv);
  vec2 slope=vec2(gas(uv+vec2(.001,0.)),gas(uv+vec2(0.,.001)))-relief;
  float day=dot(normalize(normal+vec3(slope*.46,.0)),light);
  vec3 color=mix(vec3(.16,.144,.125),vec3(.71,.63,.57),relief);
  vec3 surface=color*(vec3(.022,.029,.041)+pow(max(0.,day),.63));
  surface+=color*.042*max(.0,day+.34)*pow(1.-normal.z,2.);
  return surface;
}

void main(){
  vec3 ray=normalize(vRay);
  vec3 c=dot(ray,hole)>.335 ? lensed(ray) : background(ray);
  c=giant(ray,c);
  c=moon(ray,normalize(vec3(-.55,.072,-1.)),.012,c);
  c=moon(ray,normalize(vec3(.772,-.069,-1.)),.021,c);
  gl_FragColor=vec4(c,1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

export function createSky(scene) {
  const wait=[];
  const loader=new THREE.TextureLoader();
  function load(url){
    let texture;
    wait.push(new Promise((resolve,reject)=>{
      texture=loader.load(url,resolve,undefined,reject);
    }));
    texture.wrapS=texture.wrapT=THREE.RepeatWrapping;
    return {value:texture};
  }
  const uniforms={
    uSky:load(galaxy),uNoise:load(turbulence),uPlasma:load(plasma),uBelts:load(belts),
    uMap:{value:transferMap()},uTime:{value:0},uDetail:{value:2}
  };
  const mat=new THREE.ShaderMaterial({
    name:'DF-01 celestial sphere',uniforms,
    vertexShader:/*glsl*/`
    varying vec3 vRay;
    void main(){
      vRay=position;
      vec4 p=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);
      gl_Position=p.xyww;
    }
    `,
    fragmentShader,side:THREE.BackSide,depthWrite:false,
  });
  const mesh=new THREE.Mesh(new THREE.BoxGeometry(2,2,2),mat);
  mesh.name='White hole • DF-01';
  mesh.frustumCulled=false;
  mesh.renderOrder=10000;
  scene.add(mesh);
  function update(time,camera,quality=2) {
    uniforms.uTime.value=time;
    uniforms.uDetail.value=quality;
  }
  update.ready=Promise.all(wait);
  return update;
}
