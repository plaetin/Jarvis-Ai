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
 assert.equal(params.max_completion_tokens,1024)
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

// Realtime is fail-closed even when a key is present. No upstream call occurs
// until an authenticated owner has an explicitly enabled server.
const realFetch=globalThis.fetch
let upstreamCalls=0
globalThis.fetch=async(url,init)=>{
 upstreamCalls++
 assert.equal(url,'https://api.openai.com/v1/realtime/calls')
 assert.equal(init.headers.Authorization,'Bearer test-only-key')
 assert.equal(init.body.get('sdp'),'v=0\r\nm=audio 9 UDP/TLS/RTP/SAVPF 111\r\n')
 const session=JSON.parse(init.body.get('session'))
 assert.equal(session.type,'realtime')
 assert.equal(session.audio.input.turn_detection.interrupt_response,true)
 return new Response('v=0\r\n',{status:200})
}
try{
 const again=await post('/login','password='+env.OWNER_PASSWORD,host)
 const code2=(await again.text()).match(/value="([a-f0-9]+)"/)[1]
 token=(await (await post('/pair',JSON.stringify({code:code2}))).json()).token
 const offer=JSON.stringify({sdp:'v=0\r\nm=audio 9 UDP/TLS/RTP/SAVPF 111\r\n'})
 assert.equal((await (await post('/voice-status','{}')).json()).enabled,false)
 env.OPENAI_API_KEY='test-only-key'
 assert.equal((await post('/realtime',offer)).status,503)
 assert.equal(upstreamCalls,0)
 env.REALTIME_ENABLED='true'
 assert.equal((await post('/realtime',offer,host)).status,403)
 assert.equal((await post('/realtime','{}')).status,400)
 assert.equal(upstreamCalls,0)
 assert.equal((await (await post('/voice-status','{}')).json()).enabled,true)
 assert.equal((await post('/realtime',offer)).status,200)
 assert.equal((await post('/realtime',offer)).status,429)
 assert.equal(upstreamCalls,1)
 console.log('Realtime approval gate and mocked SDP checks passed')
}finally{globalThis.fetch=realFetch}
