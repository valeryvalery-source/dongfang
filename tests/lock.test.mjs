import test from 'node:test'
import assert from 'node:assert/strict'
import {Airlock} from '../src/systems.js'
function advance(l,t){
  for(let i=0;i<t*60;i++){
    l.update(1/60)
    if(l.inner>0){assert.equal(l.outer,0);assert.equal(l.pressure,101.3)}
    if(l.outer>0){assert.equal(l.inner,0);assert.equal(l.pressure,0)}
  }
}
test('suit, clearance, outbound and inbound pressure interlocks',()=>{
  const l=new Airlock()
  l.cycle(false);l.cycle(true,false);advance(l,20);assert.equal(l.stage,'inside')
  l.cycle(true);advance(l,15);assert.equal(l.stage,'outside')
  l.cycle(true);advance(l,15);assert.equal(l.stage,'inside')
})
test('reversing while sealing and while pumping',()=>{
  for(const time of [1,4,8]){
    const l=new Airlock()
    l.cycle(true);advance(l,time);l.cycle(true);advance(l,16);assert.equal(l.stage,'inside')
    l.cycle(true);advance(l,16);l.cycle(true);advance(l,time);l.cycle(true);advance(l,16);assert.equal(l.stage,'outside')
  }
})
