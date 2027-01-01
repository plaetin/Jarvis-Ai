'use strict'
// Opt-in WebRTC transport. The authenticated Worker exchanges the SDP offer;
// the permanent OpenAI key never reaches the client.
function createRealtimeSession({exchange,phase,onTranscript,onError,onDisconnect}){
 let pc,dc,mic,audio,ctx,inputMeter,outputMeter,timer,closed=false,muted=false,responding=false,playing=false
 const abort=new AbortController()
 const seen=new Set()
 const close=()=>{
  if(closed)return
  closed=true;clearTimeout(timer);abort.abort()
  mic?.getTracks().forEach(t=>t.stop())
  if(dc){dc.onmessage=null;dc.onclose=null;dc.onerror=null;try{dc.close()}catch{}}
  if(pc){pc.ontrack=null;pc.onconnectionstatechange=null;pc.close()}
  if(audio){audio.pause();audio.srcObject=null;audio.remove()}
  if(ctx)void ctx.close().catch(()=>{})
 }
 const fail=message=>{if(!closed){close();onError(message)}}
 const send=event=>{if(closed||dc?.readyState!=='open')return false;try{dc.send(JSON.stringify(event));return true}catch{return false}}
 function meter(stream){
  if(!ctx)return null
  try{const source=ctx.createMediaStreamSource(stream),a=ctx.createAnalyser();a.fftSize=256;source.connect(a);return {a,data:new Uint8Array(a.fftSize),source}}catch{return null}
 }
 function level(){
  const m=playing?outputMeter:muted?null:inputMeter
  if(!m||closed)return 0
  m.a.getByteTimeDomainData(m.data)
  return Math.min(1,Math.sqrt(m.data.reduce((sum,v)=>sum+((v-128)/128)**2,0)/m.data.length)*5)
 }
 function ready(){phase(muted?'standby':'listening',muted?'Microphone muted.':'Realtime connected. Speak naturally.')}
 function transcript(role,event,text){
  const key=role+':'+(event.item_id||event.response_id||'')+':'+(event.content_index??0)
  if(typeof text!=='string'||!text.trim()||seen.has(key))return
  seen.add(key);onTranscript(role,text.slice(0,16000))
 }
 function events(event){
  let e;try{e=JSON.parse(event.data)}catch{return}
  switch(e.type){
   case 'session.created':ready();break
   case 'input_audio_buffer.speech_started':playing=false;phase('listening','Listening…');break
   case 'input_audio_buffer.speech_stopped':phase('thinking','Thinking…');break
   case 'response.created':responding=true;phase('thinking','Thinking…');break
   case 'output_audio_buffer.started':playing=true;phase('speaking','JARVIS is speaking.');break
   case 'output_audio_buffer.stopped':case 'output_audio_buffer.cleared':playing=false;ready();break
   case 'response.done':
    responding=false
    if(e.response?.status==='failed'){fail('Realtime generation failed.');break}
    if(!playing)ready()
    break
   case 'conversation.item.input_audio_transcription.completed':transcript('user',e,e.transcript);break
   case 'response.output_audio_transcript.done':transcript('assistant',e,e.transcript);break
   case 'response.output_text.done':transcript('assistant',e,e.text);break
   case 'error':
    if(e.error?.code==='response_cancel_not_active')break
    fail('The Realtime service returned an error. Please reconnect.')
  }
 }
 async function start(){
  if(!window.RTCPeerConnection||!navigator.mediaDevices?.getUserMedia)throw Error('Realtime microphone access is unavailable here. Use text instead.')
  if(window.AudioContext||window.webkitAudioContext){try{ctx=new (window.AudioContext||window.webkitAudioContext)();void ctx.resume().catch(()=>{})}catch{}}
  audio=new Audio();audio.autoplay=true;audio.playsInline=true;audio.setAttribute('playsinline','')
  // Keep the audio element in the document on mobile Safari; remove it on exit.
  audio.hidden=true;document.body.append(audio)
  try{mic=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true}})}catch{throw Error('Microphone permission denied or unavailable. Use text instead.')}
  if(closed){mic.getTracks().forEach(t=>t.stop());return}
  inputMeter=meter(mic)
  pc=new RTCPeerConnection()
  pc.ontrack=e=>{
   if(closed)return
   const stream=e.streams[0]||new MediaStream([e.track])
   audio.srcObject=stream;outputMeter=meter(stream)
   audio.play().catch(()=>fail('Audio playback was blocked. Tap Realtime voice again or use text.'))
  }
  pc.onconnectionstatechange=()=>{if(['failed','closed','disconnected'].includes(pc.connectionState)&&!closed)fail('Realtime connection was interrupted.')}
  for(const track of mic.getAudioTracks())pc.addTrack(track,mic)
  dc=pc.createDataChannel('oai-events');dc.onmessage=events
  dc.onerror=()=>fail('Realtime data connection failed.')
  dc.onclose=()=>{if(!closed)fail('Realtime connection closed.')}
  dc.onopen=()=>{if(!closed){ready();clearTimeout(timer);timer=setTimeout(()=>{close();onDisconnect()},5*60*1000)}}
  timer=setTimeout(()=>fail('Realtime connection timed out.'),30000)
  const offer=await pc.createOffer();await pc.setLocalDescription(offer)
  const answer=await exchange(offer.sdp,abort.signal)
  if(closed)return
  await pc.setRemoteDescription({type:'answer',sdp:answer})
 }
 function interrupt(){
  if(responding)send({type:'response.cancel'})
  if(playing)send({type:'output_audio_buffer.clear'})
  responding=false;playing=false;ready()
 }
 function mute(value){muted=value;mic?.getAudioTracks().forEach(t=>t.enabled=!muted);if(muted)send({type:'input_audio_buffer.clear'});if(!responding&&!playing)ready()}
 function text(value){
  if(!value.trim()||value.length>4000||!send({type:'conversation.item.create',item:{type:'message',role:'user',content:[{type:'input_text',text:value}]}}))return false
  onTranscript('user',value)
  if(!send({type:'response.create'}))return false
  phase('thinking','Thinking…');return true
 }
 return {start,close,level,interrupt,mute,text}
}
