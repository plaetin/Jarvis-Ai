import assert from 'node:assert/strict'
import fs from 'node:fs'
import vm from 'node:vm'
const source=fs.readFileSync(new URL('../realtime.js',import.meta.url),'utf8')
let channel,peer,audio,trackStopped=0,closed=0,offered=0
const sent=[],states=[],transcripts=[]
const track={enabled:true,stop(){trackStopped++}}
const stream={getAudioTracks:()=>[track],getTracks:()=>[track]}
class Peer{
 constructor(){peer=this}
 addTrack(t,s){assert.equal(t,track);assert.equal(s,stream)}
 createDataChannel(){return channel={readyState:'open',send(s){sent.push(JSON.parse(s))},close(){closed++}}}
 async createOffer(){return {type:'offer',sdp:'offer'}}
 async setLocalDescription(o){assert.equal(o.sdp,'offer')}
 async setRemoteDescription(o){assert.equal(o.sdp,'answer');channel.onopen()}
 close(){closed++}
}
class Audio{
 constructor(){audio=this}
 setAttribute(){}
 async play(){}
 pause(){}
 remove(){}
}
const ctx=vm.createContext({console,window:{RTCPeerConnection:Peer},RTCPeerConnection:Peer,navigator:{mediaDevices:{getUserMedia:async()=>stream}},Audio,document:{body:{append(){}}},AbortController,setTimeout,clearTimeout})
vm.runInContext(source+'\n globalThis.makeSession=createRealtimeSession',ctx)
let error
const session=ctx.makeSession({exchange:async(sdp,signal)=>{assert.equal(sdp,'offer');offered++;return 'answer'},phase:(p,m)=>states.push(p),onTranscript:(r,t)=>transcripts.push([r,t]),onError:m=>{error=m},onDisconnect(){}})
await session.start()
assert.equal(offered,1);assert.equal(states.at(-1),'listening')
peer.ontrack({streams:[stream]})
assert.equal(audio.srcObject,stream)
function event(type,other={}){channel.onmessage({data:JSON.stringify({type,...other})})}
event('input_audio_buffer.speech_stopped');assert.equal(states.at(-1),'thinking')
event('response.created')
event('output_audio_buffer.started');assert.equal(states.at(-1),'speaking')
event('conversation.item.input_audio_transcription.completed',{item_id:'input',transcript:'Question'})
event('response.output_audio_transcript.done',{item_id:'output',transcript:'Answer'})
assert.deepEqual(transcripts,[['user','Question'],['assistant','Answer']])
session.interrupt();assert.deepEqual(sent.slice(-2).map(e=>e.type),['response.cancel','output_audio_buffer.clear'])
session.mute(true);assert.equal(track.enabled,false);session.mute(false);assert.equal(track.enabled,true)
assert.equal(session.text('typed'),true)
assert.deepEqual(sent.slice(-2).map(e=>e.type),['conversation.item.create','response.create'])
session.close();assert.equal(trackStopped,1);assert.equal(audio.srcObject,null);assert.equal(closed,2);assert.equal(error,undefined)
console.log('Mocked WebRTC offer, media stream, lifecycle events, transcripts, mute, interruption and cleanup passed')
