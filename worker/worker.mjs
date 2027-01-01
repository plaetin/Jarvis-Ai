const origin='https://plaetin.github.io'
const random=()=>crypto.randomUUID().replaceAll('-','')
const digest=async s=>new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s)))
const headers={'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'same-origin',
 'Content-Security-Policy':"default-src 'none'; form-action 'self'; frame-ancestors https://plaetin.github.io; style-src 'unsafe-inline'"}
function html(body,status=200,nonce=''){
 const policy=headers['Content-Security-Policy']+(nonce?"; script-src 'nonce-"+nonce+"'":"")
 return new Response('<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><title>JARVIS sign in</title><style>body{color-scheme:dark;background:#080b12;color:white;font:17px system-ui;margin:12vh auto;padding:20px;max-width:420px}input,button{font:inherit;padding:12px;width:100%;box-sizing:border-box;margin:12px 0;border-radius:12px}button{background:#2767db;color:white}</style><h1>JARVIS</h1>'+body,{status,headers:{...headers,'Content-Security-Policy':policy,'Content-Type':'text/html; charset=utf-8','Content-Disposition':'inline'}})
}
// One SQLite-backed object serializes checks across locations. Only fixed keys are stored.
export class Gate {
 constructor(ctx){
  this.db=ctx.storage.sql
  this.db.exec('CREATE TABLE IF NOT EXISTS gate (k TEXT PRIMARY KEY, v TEXT, expires INTEGER)')
 }
 async fetch(req){
  const {action,value}=await req.json(),now=Date.now()
  const read=k=>this.db.exec('SELECT v FROM gate WHERE k=? AND expires>?',k,now).toArray()[0]?.v
  const put=(k,v,ms)=>this.db.exec('INSERT OR REPLACE INTO gate VALUES(?,?,?)',k,String(v),now+ms)
  const limit=(k,n,ms)=>{
   const count=Number(read(k)||0)
   if(count>=n)return false
   put(k,count+1,ms-now%ms)
   return true
  }
  const reply=(status,data={})=>Response.json(data,{status})
  if(action==='login')return reply(limit('attempts',6,60000)?200:429)
  if(action==='issue'){
   const code=random()
   put('code',code,120000)
   return reply(200,{code})
  }
  if(!value)return reply(401)
  if(action==='pair'){
   if(!limit('pairs',12,60000))return reply(429)
   if(value!==read('code'))return reply(401)
   const token=random()+random()
   put('code','',0)
   put('session',token,3600000)
   return reply(200,{token})
  }
  if(value!==read('session'))return reply(401)
  if(action==='logout'){put('session','',0);return reply(200)}
  return reply(limit('minute',6,60000)&&limit('day',60,86400000)?200:429)
 }
}
async function body(req,max){
 const reader=req.body?.getReader()
 if(!reader)throw Error()
 let n=0,s=''
 const decoder=new TextDecoder()
 while(true){
  const {done,value}=await reader.read()
  if(done)return s+decoder.decode()
  if((n+=value.length)>max){void reader.cancel();throw Error()}
  s+=decoder.decode(value,{stream:true})
 }
}
export function validate(messages){
 if(!Array.isArray(messages)||!messages.length||messages.length>15||messages.length%2===0)throw Error()
 let size=0
 return messages.map(({role,content},i)=>{
  if(role!==(i%2?'assistant':'user')||typeof content!=='string'||!content.trim()||content.length>(i%2?16000:4000)||(size+=content.length)>24000)throw Error()
  return {role,content}
 })
}
export function route(messages){
 const q=messages.at(-1).content
 const task=[['coding',/code|debug|program|javascript|python|function/i],['review',/review|audit|critique/i],['voiceover',/voiceover|narrat/i],['scriptwriter',/script|storyboard/i],['director',/creative|cinematic|concept|prompt/i],['video planning',/video|clip|timeline/i]].find(([,re])=>re.test(q))
 const fast=!task&&q.length<120&&!/explain|reason|compare|analy|detail|plan|math|solve|proof|calculate|step|why|\d.*\d/i.test(q)&&messages.length<=5
 return {fast,role:task?.[0]||(fast?'conversation':'reasoning')}
}
async function generate(env,messages,signal){
 const {fast,role}=route(messages)
 const run=quick=>env.AI.run(quick?'@cf/ibm-granite/granite-4.0-h-micro':'@cf/google/gemma-4-26b-a4b-it',{
  messages:[{role:'system',content:'You are JARVIS. Task: '+role+'. Answer directly. Never claim to access files or execute actions.'+(quick?' Use one or two sentences.':'')},...messages],
  stream:true,[quick?"max_tokens":"max_completion_tokens"]:quick?192:1024
 },{signal})
 try{return await run(fast)}catch(e){
  if(!fast||signal.aborted||/quota|neuron|429|limit/i.test(e.message))throw e
  return run(false)
 }
}
export default {async fetch(req,env){
 const url=new URL(req.url),path=url.pathname,src=req.headers.get('Origin')
 const cors={...headers,'Access-Control-Allow-Origin':origin,'Access-Control-Allow-Headers':'Authorization, Content-Type','Access-Control-Allow-Methods':'POST, OPTIONS'}
 const fail=status=>path==='/login'
  ?html('<p>'+({403:'Open sign-in directly in Safari and try again.',503:'Owner sign-in is not configured.',429:'Please wait before trying again.'}[status]||'Unable to connect. Please try again.')+'</p><a href="/login">Back to sign-in</a>',status)
  :new Response(null,{status,headers:cors})
 const ownerPassword=env.OWNER_PASSWORD??env.Owner_password
 if(typeof ownerPassword!=='string'||ownerPassword.length<16)return fail(503)
 const gate=env.GATE.get(env.GATE.idFromName('owner'))
 const call=(action,value)=>gate.fetch('https://gate/check',{method:'POST',body:JSON.stringify({action,value})})
 try{
  if(path==='/login'){
   const inline=url.searchParams.get('inline')==='1'
   if(req.method==='GET'&&inline)return html('<form method="post"><label>Owner password<input type="password" name="password" required autocomplete="current-password"></label><button>Connect JARVIS</button></form>')
   if(req.method==='GET')return html('<form method="post"><label>Owner password<input type="password" name="password" required autocomplete="current-password"></label><button>Get connection code</button></form>')
   if(src!==url.origin||req.method!=='POST')return fail(403)
   if(!(await call('login')).ok)return html('Too many attempts. Try again in a minute.',429)
   const password=new URLSearchParams(await body(req,2048)).get('password')||''
   if(!crypto.subtle.timingSafeEqual(await digest(password),await digest(ownerPassword)))return html('Sign-in failed. Go back and try again.',401)
   const {code}=await (await call('issue')).json()
   if(inline){
    const nonce=random()
    return html(`<p>Connecting…</p><script nonce="${nonce}">parent.postMessage({type:'jarvis-pair',code:'${code}'},'${origin}')</script>`,200,nonce)
   }
   return html('<p>Copy this single-use code and paste it into JARVIS within two minutes. Keep it private.</p><input aria-label="Connection code" readonly value="'+code+'">')
  }
  if(src!==origin||!['/pair','/chat','/logout'].includes(path))return fail(403)
  if(req.method==='OPTIONS')return fail(204)
  if(req.method!=='POST'||req.headers.get('Content-Type')!=='application/json')return fail(400)
  let messages
  if(path==='/pair'){
   let code
   try{code=JSON.parse(await body(req,100)).code}catch{return fail(400)}
   if(typeof code!=='string'||!/^[a-f0-9]{32}$/.test(code))return fail(400)
   const result=await call('pair',code)
   return new Response(result.body,{status:result.status,headers:{...cors,'Content-Type':'application/json'}})
  }
  const token=req.headers.get('Authorization')?.match(/^Bearer ([a-f0-9]{64})$/)?.[1]
  if(!token)return fail(401)
  if(path==='/chat'){
   try{messages=validate(JSON.parse(await body(req,100000)).messages)}catch{return fail(400)}
  }
  const check=await call(path.slice(1),token)
  if(!check.ok||path==='/logout')return fail(check.status)
  const stream=await generate(env,messages,req.signal)
  if(!stream?.getReader)return fail(502)
  return new Response(stream,{headers:{...cors,'Content-Type':'text/event-stream','Cache-Control':'no-store, no-transform'}})
 }catch(e){return fail(/quota|neuron|429|limit/i.test(e.message)?429:502)}
}}

