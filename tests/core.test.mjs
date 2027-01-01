import assert from 'node:assert/strict'
import fs from 'node:fs'
import vm from 'node:vm'
const source=fs.readFileSync(new URL('../core.js',import.meta.url),'utf8')
const events={},globalEvents={},elements=new Map()
function element(key){
 if(!elements.has(key))elements.set(key,{textContent:'',hidden:false,dataset:{},attributes:{},querySelector:element,setAttribute(k,v){this.attributes[k]=v},toggleAttribute(k,v){this.hidden=v},focus(){},})
 return elements.get(key)
}
let speech,spoken,aborts=0,cancels=0,sends=[],renders=0
class Speech{
 constructor(){speech=this}
 start(){this.onstart?.()}
 abort(){aborts++}
}
class Utterance{constructor(text){this.text=text}}
const synth={cancel(){cancels++},resume(){},speak(u){spoken=u;u.onstart?.()}}
const fakeChat={connected:()=>false,busy:()=>false,cancel(){},async sendText(t){sends.push(t)},refresh(){},realtimeAvailable:async()=>false}
const doc={hidden:false,querySelector:element,addEventListener(k,h){events[k]=h}}
const ctx=vm.createContext({console,document:doc,window:{SpeechRecognition:Speech,SpeechSynthesisUtterance:Utterance,speechSynthesis:synth,addEventListener(k,h){globalEvents[k]=h}},navigator:{language:'en-US',onLine:true},SpeechSynthesisUtterance:Utterance,chat:fakeChat,render(){renders++},page:'home',setTimeout,clearTimeout,confirm:()=>true})
vm.runInContext(source+'\n globalThis.testCore=core',ctx)
const c=ctx.testCore
const click=a=>events.click({target:{closest(){return {dataset:{core:a}}}}})
assert.equal(c.visual().phase,'standby')
click('orb')
assert.equal(c.show(),true)
assert.equal(c.voiceActive(),true)
assert.equal(c.visual().phase,'listening')
assert.equal(renders,1)
speech.onspeechstart()
assert.ok(c.visual().level>0)
const result=[{0:{transcript:'hello'},isFinal:true}]
speech.onresult({resultIndex:0,results:result})
assert.deepEqual(sends,['hello'])
assert.ok(aborts>0)
c.beforeSend()
assert.equal(c.visual().phase,'thinking')
c.reply('reply')
assert.equal(c.visual().phase,'speaking')
assert.equal(spoken.text,'reply')
spoken.onend()
assert.equal(c.visual().phase,'listening')
click('mute')
assert.equal(c.visual().phase,'standby')
click('mute')
assert.equal(c.visual().phase,'listening')
c.beforeSend();c.reply('another reply')
click('interrupt')
assert.equal(c.visual().phase,'listening')
assert.ok(cancels>0)
click('end')
assert.equal(c.voiceActive(),false)
assert.equal(c.visual().phase,'standby')
click('orb');speech.onerror({error:'not-allowed'})
assert.equal(c.visual().phase,'error')
assert.equal(c.voiceActive(),false)
click('orb');doc.hidden=true;events.visibilitychange()
assert.equal(c.voiceActive(),false)
doc.hidden=false
click('orb');c.routeChanged('projects')
assert.equal(c.voiceActive(),false)
console.log('Home orb voice state, speech events, permission denial, mute, interruption, end and route cleanup passed (mock browser APIs)')
