// Pressure cycles run in compressed simulation time. The two interlocks
// only release their respective door after both panels have fully stopped.
const advance=(v,t,delta)=>v+Math.sign(t-v)*Math.min(Math.abs(t-v),delta)
export class Airlock {
  inner=1; outer=0; pressure=101.3; stage='inside'; progress=0
  labels={inside:'启动减压 · 开启外门',seal:'内门锁定中',pump:'回收空气',open:'外门开启中',outside:'关闭外门 · 重新加压',close:'外门锁定中',fill:'舱内加压',unlock:'内门开启中'}
  get label(){return this.labels[this.stage]}
  cycle(suited,clear=true){
    if(!clear)return '请进入气闸中央，远离舱门'
    if(!suited)return '请先在准备室穿戴宇航服'
    if(this.stage==='inside')this.stage='seal'
    else if(this.stage==='outside')this.stage='close'
    else if(this.stage==='pump')this.stage='fill'
    else if(this.stage==='fill')this.stage='pump'
    else if(this.stage==='seal')this.stage='unlock'
    else if(this.stage==='close')this.stage='open'
    else return '舱门正在移动'
    return this.label
  }
  update(dt){
    // A reversal during sealing must first return the moving door to a safe limit.
    if(this.stage==='pump'&&this.outer>0)this.stage='close'
    if(this.stage==='fill'&&this.inner>0)this.stage='seal'
    const step=dt*.42
    switch(this.stage){
      case 'seal':
        this.inner=advance(this.inner,0,step)
        if(!this.inner)this.stage='pump'
        break
      case 'pump':
        this.pressure=advance(this.pressure,0,dt*14)
        if(!this.pressure)this.stage='open'
        break
      case 'open':
        this.outer=advance(this.outer,1,step*.67)
        if(this.outer===1)this.stage='outside'
        break
      case 'close':
        this.outer=advance(this.outer,0,step)
        if(!this.outer)this.stage='fill'
        break
      case 'fill':
        this.pressure=advance(this.pressure,101.3,dt*17)
        if(this.pressure===101.3)this.stage='unlock'
        break
      case 'unlock':
        this.inner=advance(this.inner,1,step)
        if(this.inner===1)this.stage='inside'
    }
  }
}
export class Sound {
  enabled=false
  start(){
    if(this.ctx){this.ctx.resume();return}
    const ctx=this.ctx=new AudioContext()
    const gain=(dst,n=0)=>{const g=ctx.createGain();g.gain.value=n;g.connect(dst);return g}
    this.master=gain(ctx.destination)
    this.air=gain(this.master)
    const noise=ctx.createBuffer(1,ctx.sampleRate*5,ctx.sampleRate)
    let data=noise.getChannelData(0)
    for(let i=0;i<data.length;i++)data[i]=Math.random()*2-1
    const wind=(to,hz)=>{
      const n=ctx.createBufferSource(),f=ctx.createBiquadFilter()
      n.buffer=noise;n.loop=true;f.type='lowpass';f.frequency.value=hz;n.connect(f);f.connect(to);n.start()
    }
    this.hiss=gain(this.air);this.suit=gain(this.master)
    wind(this.hiss,2750);wind(this.suit,870);wind(gain(this.air,.18),430)
    for(const [hz,vol] of [[47,.034],[64,.02],[96.3,.014],[95.8,.017],[145,.009],[190,.004]]){
      const osc=ctx.createOscillator();osc.frequency.value=hz;osc.connect(gain(this.air,vol));osc.start()
    }
    this.motor=gain(this.air)
    for(const freq of [74,211,299]){const m=ctx.createOscillator();m.type='triangle';m.frequency.value=freq;m.connect(this.motor);m.start()}
  }
  tone(freq=800,duration=.12,vol=.05,end=freq){
    if(!this.ctx||!this.enabled)return
    const c=this.ctx,g=c.createGain(),o=c.createOscillator(),t=c.currentTime
    o.frequency.value=freq;o.frequency.exponentialRampToValueAtTime(end,t+duration)
    o.connect(g);g.connect(this.master);g.gain.value=0;g.gain.linearRampToValueAtTime(vol,t+.008);g.gain.exponentialRampToValueAtTime(.00001,t+duration)
    o.start();o.stop(t+duration)
  }
  update(time,pressure,suited,stage,volume){
    if(!this.ctx)return
    const set=(g,n)=>g.gain.setTargetAtTime(n,this.ctx.currentTime,.15)
    set(this.master,this.enabled?volume:0);set(this.air,pressure/101.3)
    set(this.hiss,['pump','fill'].includes(stage)?.3:0)
    set(this.suit,suited?.018+.06*Math.pow(.5+.5*Math.sin(time*1.45),2):0)
    set(this.motor,['seal','open','close','unlock'].includes(stage)?.045:0)
  }
}
