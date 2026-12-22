import {chromium} from 'playwright'
import {pathToFileURL} from 'node:url'
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader','--no-sandbox']})
const page=await browser.newPage({viewport:{width:+process.env.W||1440,height:+process.env.H||860}})
page.on('console',m=>{if(m.type()!=='debug')console.log(m.text().slice(0,500))})
page.on('pageerror',e=>console.log(e))
const ss=async name=>{await page.waitForTimeout(450);await page.screenshot({path:'preview/'+name+'.png'})}
try{
await page.goto(process.env.FILE?pathToFileURL(process.env.FILE).href:'http://127.0.0.1:5176')
await page.waitForSelector('#load[hidden]',{state:'attached',timeout:30000})
await ss('title')
}finally{await browser.close()}
