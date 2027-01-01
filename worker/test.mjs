import {DatabaseSync} from 'node:sqlite'
import {timingSafeEqual} from 'node:crypto'
import assert from 'node:assert/strict'
import worker,{Gate,validate} from './worker.mjs'
crypto.subtle.timingSafeEqual=timingSafeEqual
const db=new DatabaseSync(':memory:')
const gate=new Gate({storage:{sql:{exec(query,...args){return {toArray:()=>db.prepare(query).all(...args),result:db.prepare(query).run(...args)}}}}})
const host='https://worker.invalid',origin='https://plaetin.github.io'
const env={GATE:{get:()=>({fetch:(url,init)=>gate.fetch(new Request(url,init))}),idFromName:s=>s},OWNER_PASSWORD:crypto.randomUUID()}
let token=''
function post(path,body,source=origin){
 return worker.fetch(new Request(host+path,{method:'POST',headers:{Origin:source,'Content-Type':'application/json',Authorization:'Bearer '+token},body}),env)
}
const messages=[{role:'user',content:'test'}],body=JSON.stringify({messages})
assert.throws(()=>validate([{role:'system',content:'test'}]))
assert.throws(()=>validate([{role:'user',content:'a'.repeat(4001)}]))
assert.equal((await post('/chat',body)).status,401)
assert.equal((await post('/login','password=wrong',host)).status,401)
const login=await post('/login','password='+env.OWNER_PASSWORD,host)
const code=(await login.text()).match(/value="([a-f0-9]+)"/)[1]
token=(await (await post('/pair',JSON.stringify({code}))).json()).token
assert.ok(token)
assert.equal((await post('/pair',JSON.stringify({code}))).status,401)
assert.equal((await post('/chat',body,host)).status,403)
assert.equal((await post('/chat','{}')).status,400)
env.AI={run(model,params){
 assert.equal(params.stream,true)
 assert.equal(model,"@cf/ibm-granite/granite-4.0-h-micro")
 assert.equal(params.max_tokens,192)
 assert.deepEqual(params.messages.slice(1),messages)
 return new ReadableStream({start(c){c.close()}})
}}
for(let i=0;i<6;i++)assert.equal((await post('/chat',body)).status,200)
assert.equal((await post('/chat',body)).status,429)
assert.equal((await post('/logout','{}')).status,200)
assert.equal((await post('/chat',body)).status,401)
console.log('Worker checks passed')

for(const name of ['Owner_password','OWNER_PASSWORD']){
 for(const length of [0,15,16,20,24]){
  const secret=crypto.randomUUID().slice(0,length)
  const res=await worker.fetch(new Request(host+'/login'),{GATE:env.GATE,[name]:secret})
  assert.equal(res.status,length<16?503:200)
 }
}
console.log('Password configuration checks passed')

const inline=await post('/login?inline=1','password='+env.OWNER_PASSWORD,host)
assert.equal(inline.status,200)
const markup=await inline.text()
assert.ok(markup.includes('parent.postMessage')&&!markup.includes(env.OWNER_PASSWORD))
assert.ok(inline.headers.get('content-security-policy').includes('nonce-'+markup.match(/nonce="([^"]+)"/)[1]))
assert.equal((await post('/login?inline=1','password='+env.OWNER_PASSWORD,origin)).status,403)
console.log('Embedded form passed')
