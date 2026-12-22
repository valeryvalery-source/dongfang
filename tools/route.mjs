import {chromium} from 'playwright'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
const page=await browser.newPage({viewport:{width:720,height:460}})
const errors=[]
page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,200))})
page.on('pageerror',e=>errors.push(e.message))
try{
  // Accelerate the clock, retaining real keyboard input and the game's physics.
  // Submit just the final WebGL draw in each batch for headless software GPUs.
  await page.addInitScript(()=>{
    let pending,t=performance.now()
    window.requestAnimationFrame=cb=>(pending=cb,1)
    let skip=false
    for(const key of ['drawArrays','drawElements','drawElementsInstanced','drawArraysInstanced']){
      const p=WebGL2RenderingContext.prototype,f=p[key]
      p[key]=function(...args){if(!skip)return f.apply(this,args)}
    }
    window.ticks=n=>{for(let i=0;i<n;i++){skip=i<n-1;pending(t+=101)}}
  })
  await page.goto(process.argv[2]||pathToFileURL('Dongfang.html').href)
  await page.waitForSelector('#load[hidden]',{state:'attached',timeout:45000})
  const tick=async n=>{let s=await page.evaluate(n=>{ticks(n);return ['zone','tip','stats'].map(x=>document.getElementById(x).innerText).join(' ')},n);console.log(s);return s}
  const click=s=>page.locator(s).evaluate(b=>b.click())
  const press=k=>page.keyboard.press(k)
  const walk=async (k,n)=>{await page.keyboard.down(k);const r=await tick(n);await page.keyboard.up(k);return r}
  await click('#enter');await press('Enter')
  assert.match(await tick(3),/中央舰桥/)
  await press('m');await click('.rooms button[data-num="1"]')
  assert.match(await tick(2),/宇航服准备室/)
  await press('e');assert.match(await tick(51),/EVA 已就绪/)
  await walk('w',73);assert.match(await tick(3),/启动减压/)
  await press('e');assert.match(await tick(141),/重新加压/)
  await walk('w',48);assert.match(await tick(3),/舱外/)
  await press('b');assert.match(await tick(45),/磁力鞋|磁靴/)
  await walk('w',65);assert.match(await tick(2),/重新加压/)
  await press('e');assert.match(await tick(121),/101.3/)
  assert.match(await walk('w',72),/准备室/)
  await press('p');await tick(3);await press('p')
  assert.deepEqual(errors,[])
}finally{console.log(errors);await browser.close()}
