import assert from 'node:assert/strict'
import fs from 'node:fs'
import vm from 'node:vm'
const source=fs.readFileSync(new URL('../chat.js',import.meta.url),'utf8')
const events={},els=new Map(),messages=[],ls=new Map(),fetches=[]
let reply,error,refreshes=0
const element=k=>{
 if(!els.has(k))els.set(k,{value:'',textContent:'',style:{},classList:{toggle(){}},querySelector:()=>element('#composer textarea'),scrollIntoView(){},insertAdjacentHTML(){},focus(){},scrollTop:0,scrollHeight:0,clientHeight:0})
 return els.get(k)
}
const ctx=vm.createContext({
 console,document:{querySelector:element,addEventListener(k,f){events[k]=f}},
 window:{visualViewport:{height:800,addEventListener(){}}},navigator:{onLine:true,clipboard:{writeText:async()=>{}}},
 innerHeight:800,addEventListener(){},localStorage:{getItem:k=>ls.get(k),setItem:(k,v)=>ls.set(k,v)},
 $:element,esc:s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;'),row:()=>'',link:()=>'',items:()=>[],card:()=>'',notify(){},render(){refreshes++},
 modal:{open:false,close(){}},page:'home',confirm:()=>true,core:{isRealtime:()=>false,voiceActive:()=>false,beforeSend(){},reply(v){reply=v},requestFailed(v){error=v},afterRequest(){},connectionLost(){},sendRealtime:()=>false,interrupt(){}},
 setTimeout,clearTimeout,AbortSignal,AbortController,TextDecoder,Response,ReadableStream,
 fetch:async(url,opts)=>{
  fetches.push(url);messages.push(JSON.parse(opts.body))
  if(url.endsWith('/pair'))return Response.json({token:'a'.repeat(64)})
  if(url.endsWith('/chat'))return new Response('data: {"response":"Real mocked reply"}\n\ndata: [DONE]\n\n',{headers:{'Content-Type':'text/event-stream'}})
  return new Response(null,{status:200})
 }
})
vm.runInContext(source+'\n globalThis.testChat=chat',ctx)
const chat=ctx.testChat
assert.match(chat.view(),/Demo mode/)
await chat.sendText('<test>')
assert.equal(fetches.length,0)
assert.match(chat.view(),/Demo mode: no live AI response/)
assert.match(chat.view(),/&lt;test>/)
assert.equal(ls.size,0)
element('#pair').value='b'.repeat(32)
await events.click({target:{closest(){return {dataset:{chat:'pair'},disabled:false}}}})
assert.equal(chat.connected(),true)
assert.match(chat.view(),/Cloudflare AI/)
await chat.sendText('hello')
assert.match(reply,/Real mocked reply/)
assert.match(chat.view(),/Real mocked reply/)
assert.equal(messages.at(-1).messages[0].content,'hello')
const saved=JSON.parse(ls.get('jarvis.chats.v1'))
assert.equal(saved[0].messages[1].content,'Real mocked reply')
await chat.sendText('follow-up')
assert.equal(messages.at(-1).messages.length,3)
assert.equal(error,undefined)
await events.click({target:{closest(){return {dataset:{chat:'logout'}}}}})
assert.equal(chat.connected(),false)
assert.match(chat.view(),/Demo mode/)
assert.match(chat.view(),/Real mocked reply/)
console.log('Demo isolation, owner pairing, mocked streamed text, follow-up context, retained chat history and logout passed')
