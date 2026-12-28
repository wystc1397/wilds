const {webkit}=require('playwright')
const assert=require('node:assert/strict')
;(async()=>{
const browser=await webkit.launch()
try{
 const p=await browser.newPage({viewport:{width:844,height:390},hasTouch:true,isMobile:true})
 const errors=[]
 p.on('pageerror',e=>errors.push(e.message))
 p.setDefaultTimeout(5500)
 const ready=async()=>{await p.waitForSelector('#quest span:not(:empty)');await p.waitForTimeout(300)}
 const seed=async data=>{
 await p.evaluate(v=>sessionStorage.setItem('next',JSON.stringify(v)),data)
 await p.reload();await ready()
 }
 const save=()=>p.evaluate(()=>JSON.parse(localStorage.getItem('windRealm-v050')))
 const btn=name=>p.getByRole('button',{name}).click()
 await p.addInitScript(()=>{const next=sessionStorage.getItem('next');if(next){localStorage.setItem('windRealm-v050',next);sessionStorage.removeItem('next')}})
 await p.goto(process.env.WILD_URL||'http://127.0.0.1:4198/')
 await ready()
 await p.tap('#map');await btn('追踪 · 风起')
 await p.waitForTimeout(200)
 assert.match(await p.innerText('#quest'),/风塔/)
 await seed({x:-9,z:88})
 await p.tap('#take')
 assert.deepEqual((await save()).towers,[0])
 await seed({...await save(),x:0,z:85})
 await p.tap('#map');await btn('传送 · 风起')
 assert.equal((await save()).x,-9)
 await p.tap('#take')
 await p.waitForTimeout(450)
 assert.match(await p.innerText('#hint'),/收翼/)
 console.log('Tower, save, travel, flight OK')
 assert.deepEqual(errors,[])
}finally{await browser.close()}
})()
