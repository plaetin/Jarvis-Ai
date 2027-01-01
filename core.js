'use strict'
// Home core. Speech recognition/synthesis use the browser's available services;
// paid realtime is only selectable when the authenticated backend reports approval.
const core=(()=>{
 const labels={standby:'Systems standing by',listening:'Listening',thinking:'Thinking',speaking:'Speaking',error:'Connection needs attention'}
 let phase='standby',opened=false,voice=false,muted=false,recognition=null,utterance=null,run=0,detail='',speechDetected=false,restartTimer=null,speakTimer=null,realtime=null,realtimeReady=false,checking=false,checked=false,transcripts=true,silentTurns=0
 const Speech=window.SpeechRecognition||window.webkitSpeechRecognition
 const canSpeak=()=>typeof window.SpeechSynthesisUtterance==='function'&&'speechSynthesis' in window
 const show=()=>opened
 const voiceActive=()=>voice
 const visual=()=>({phase,level:realtime?.level()??(speechDetected ? .65 : 0),measured:!!realtime})
 function paint(){
  const el=document.querySelector('#core')
  if(!el)return
  el.dataset.phase=phase
  const set=(s,t)=>{const n=el.querySelector(s);if(n&&n.textContent!==t)n.textContent=t}
  set('#core-state',labels[phase])
  set('#core-detail',detail||(!opened?'Tap the orb to talk, or type below. Browser speech may use a speech service.':voice?(muted?'Microphone muted.':'Voice session active.'):phase==='standby'?'Type a message below.':''))
  const orb=el.querySelector('#orb-button')
  orb.setAttribute('aria-pressed',String(voice))
  orb.setAttribute('aria-label',voice?'End voice session':'Activate JARVIS voice')
  const mute=el.querySelector('[data-core="mute"]'),end=el.querySelector('[data-core="end"]'),interrupt=el.querySelector('[data-core="interrupt"]')
  mute.hidden=!voice;mute.textContent=muted?'Unmute mic':'Mute mic';mute.setAttribute('aria-pressed',String(muted))
  end.hidden=!voice;interrupt.hidden=!(voice&&(phase==='thinking'||phase==='speaking'))
  const paid=el.querySelector('[data-core="realtime"]')
  paid.hidden=!realtimeReady||voice
  const toggle=el.querySelector('[data-core="transcripts"]')
  toggle.hidden=!opened;toggle.textContent=transcripts?'Hide transcript':'Show transcript';toggle.setAttribute('aria-pressed',String(transcripts))
  document.querySelector('#log')?.toggleAttribute('hidden',!transcripts)
  const live=el.querySelector('#core-mode')
  live.textContent=realtime?'OpenAI Realtime':chat.connected()?'Cloudflare AI · browser voice':'Sign in to connect'
 }
 function setPhase(next,message=''){phase=next;detail=message;paint()}
 function view(){
  return `<div id="core" data-phase="${phase}">
    <button class="sky" id="orb-button" type="button" data-core="orb" aria-label="Activate JARVIS voice" aria-pressed="false"><canvas aria-hidden="true"></canvas><span class="orb-focus"></span></button>
    <div class="core-info"><span id="core-mode" class="core-mode"></span><h2 id="core-state" role="status"></h2><p id="core-detail"></p></div>
    <div class="core-actions"><button class="secondary" data-core="text">Type to JARVIS</button><button class="secondary" data-core="mute" hidden>Mute mic</button><button class="secondary" data-core="interrupt" hidden>Interrupt</button><button class="secondary danger" data-core="end" hidden>End voice</button><button class="secondary" data-core="realtime" hidden>Realtime voice (paid)</button></div>
    <button class="link core-transcript" data-core="transcripts" hidden>Hide transcript</button>
  </div>`
 }
 function open(textOnly=false){
  if(!opened){opened=true;render()}
  if(textOnly&&chat.connected())document.querySelector('#composer textarea')?.focus()
  paint()
 }
 function stopRecognition(){
  clearTimeout(restartTimer);restartTimer=null
  const old=recognition;recognition=null
  if(old){old.onend=null;old.onresult=null;old.onerror=null;old.onspeechstart=null;old.onspeechend=null;try{old.abort()}catch{}}
  speechDetected=false
 }
 let spoken=0,queue=[],streaming=false
 function chunk(text,done=false){
  if(!voice||realtime)return
  streaming=!done
  const rest=text.slice(spoken)
  const cut=done?rest.length:rest.match(/^[\s\S]*?[.!?](?=\s|$)/)?.[0].length
  if(!cut)return
  spoken+=cut
  const sentence=rest.slice(0,cut).replace(/[*#`]/g,'').trim()
  if(sentence)queue.push(sentence)
  if(!utterance&&queue.length)speak(queue.shift())
 }
 function stopSpeaking(){
  spoken=0;queue=[];streaming=false
  clearTimeout(speakTimer);speakTimer=null
  if(utterance){utterance.onstart=null;utterance.onend=null;utterance.onerror=null;utterance.onboundary=null;utterance=null}
  if(canSpeak())window.speechSynthesis.cancel()
 }
 function end(message='Voice session ended.'){
  run++;stopRecognition();stopSpeaking();const hadRealtime=!!realtime;realtime?.close();realtime=null
  chat.cancel();voice=false;muted=false
  setPhase('standby',message)
  if(hadRealtime&&page==='home')chat.refresh()
 }
 function fail(message){
  end('');setPhase('error',message)
 }
 function startListening(){
  if(!voice||muted||realtime||recognition||utterance||chat.busy()||document.hidden)return
  if(!Speech){fail('Speech recognition is not supported here. You can type instead.');return}
  const epoch=run
  let r
  try{
   r=new Speech();recognition=r
   r.lang=navigator.language||'en-US';r.continuous=false;r.interimResults=true
   r.onstart=()=>{if(recognition===r)setPhase('listening','Speak naturally.')}
   r.onspeechstart=()=>{if(recognition===r){speechDetected=true;paint()}}
   r.onspeechend=()=>{speechDetected=false;paint()}
   r.onresult=e=>{
    if(recognition!==r||run!==epoch)return
    let final='',partial=''
    for(let i=e.resultIndex;i<e.results.length;i++){
     const s=e.results[i][0]?.transcript||''
     if(e.results[i].isFinal)final+=s;else partial+=s
    }
    if(final.trim()){silentTurns=0;stopRecognition();void chat.sendText(final.trim(),true)}
    else if(partial)setPhase('listening',partial)
   }
   r.onerror=e=>{
    if(recognition!==r||run!==epoch)return
    stopRecognition()
    if(e.error==='no-speech'){if(++silentTurns>=3){end('No speech detected. Tap the orb to resume.');return}setPhase('listening','No speech detected. Ready for another turn.');restartTimer=setTimeout(startListening,200);return}
    if(e.error==='aborted')return
    fail(({ 'not-allowed':'Microphone permission was denied. Allow it in Safari settings or type instead.',
     'service-not-allowed':'Speech recognition is not available in this browser. Type instead.',
     'audio-capture':'No microphone available. Type instead.',
     'network':'Speech recognition is unavailable. Check your connection or type instead.'})[e.error]||'Speech recognition stopped. Tap the orb to retry or type instead.')
   }
   r.onend=()=>{
    if(recognition!==r||run!==epoch)return
    recognition=null;speechDetected=false
    if(voice&&!muted&&!chat.busy()&&!utterance)restartTimer=setTimeout(startListening,200)
   }
   setPhase('listening','Requesting microphone access…')
   r.start()
  }catch{stopRecognition();fail('Could not start microphone. Allow access in Safari or type instead.')}
 }
 function start(){
  open()
  if(!chat.connected()){
   setPhase('standby','Sign in below, then tap the orb to talk.')
   document.querySelector('#owner-frame')?.scrollIntoView({block:'center'})
   return
  }
  if(voice)return end()
  if(chat.busy()){setPhase('thinking','Wait for the current reply or tap Stop.');return}
  if(!Speech){fail('Voice input is not supported in this browser. Type below; no microphone was opened.');return}
  if(!canSpeak()){fail('Spoken playback is unavailable in this browser. Type below.');return}
  if(!navigator.onLine){fail('Voice recognition may need an internet connection. Try again online.');return}
  // Unlock speech playback from the deliberate orb tap on mobile browsers.
  window.speechSynthesis.cancel();window.speechSynthesis.resume()
  run++;voice=true;muted=false;silentTurns=0
  paint();startListening()
 }
 function beforeSend(){
  stopRecognition();stopSpeaking();setPhase('thinking','Waiting for a reply…')
 }
 function speak(text){
  if(!voice||realtime)return
  const epoch=run
  if(!canSpeak()){fail('Spoken playback is unavailable. Read the reply below.');return}
  const u=new SpeechSynthesisUtterance(text.slice(0,6000));utterance=u
  u.lang=navigator.language||'en-US';u.rate=.96
  u.onstart=()=>{if(utterance===u){clearTimeout(speakTimer);setPhase('speaking','JARVIS is speaking.')}}
  u.onboundary=()=>{speechDetected=true;setTimeout(()=>speechDetected=false,130)}
  u.onend=()=>{if(utterance!==u||run!==epoch)return;clearTimeout(speakTimer);speechDetected=false;utterance=null;if(queue.length)return speak(queue.shift());if(streaming)return setPhase('thinking','Receiving reply…');setPhase(muted?'standby':'listening',muted?'Microphone muted.':'Ready for your next message.');if(!muted)startListening()}
  u.onerror=()=>{if(utterance!==u||run!==epoch)return;clearTimeout(speakTimer);utterance=null;fail('Spoken playback was blocked or unavailable. Read the reply below.')}
  setPhase('speaking','Preparing spoken reply…')
  speakTimer=setTimeout(()=>{if(utterance===u)fail('Spoken playback did not start. Read the reply below.')},8000)
  try{window.speechSynthesis.speak(u)}catch{fail('Could not play the reply. Read it below.')}
 }
 function reply(text){
  if(voice)chunk(text,true)
  else setPhase('standby','Reply ready.')
 }
 function requestFailed(message){
  if(voice){fail(message);return}
  setPhase('error',message)
 }
 function interrupt(){
  if(realtime){realtime.interrupt();return}
  stopSpeaking();stopRecognition();chat.cancel()
  if(voice){setPhase(muted?'standby':'listening',muted?'Microphone muted.':'Interrupted. Ready for your next message.');if(!muted)startListening()}
  else setPhase('standby','Interrupted.')
 }
 function mute(){
  if(!voice)return
  muted=!muted
  if(realtime){realtime.mute(muted);paint();return}
  if(muted){stopRecognition();if(!utterance&&!chat.busy())setPhase('standby','Microphone muted.')}
  else if(!utterance&&!chat.busy())startListening()
  paint()
 }
 function mount(){
  paint()
  if(chat.connected()&&!checking&&!checked){
   checking=true;checked=true
   chat.realtimeAvailable().then(ready=>{realtimeReady=ready&&chat.connected();paint()}).catch(()=>{}).finally(()=>{checking=false})
  }else if(!chat.connected()){realtimeReady=false;checked=false;paint()}
 }
 async function startRealtime(){
  if(!realtimeReady||!chat.connected()||voice)return
  if(!confirm('Start an OpenAI Realtime voice session? This uses separately billed API usage.'))return
  open();run++;const epoch=run;voice=true;muted=false
  setPhase('thinking','Connecting to Realtime…')
  chat.resetRealtime()
  const session=createRealtimeSession({
   exchange:(sdp,signal)=>chat.realtimeOffer(sdp,signal),
   phase:(p,m)=>{if(run===epoch)setPhase(p,m)},
   onTranscript:(role,text)=>{if(run===epoch)chat.realtimeTranscript(role,text)},
   onError:message=>{if(run===epoch)fail(message)},
   onDisconnect:()=>{if(run===epoch)end('Realtime session ended.')}
  })
  realtime=session;chat.refresh();paint()
  try{await session.start();if(run!==epoch)session.close()}catch(e){if(run===epoch)fail(e.message||'Realtime connection failed.')}
 }
 function routeChanged(next){
  if(next!=='home'&&voice)end('Voice ended when leaving Home.')
 }
 function sendRealtime(text){if(!realtime)return false;return realtime.text(text)}
 function connectionLost(){if(voice)end('Owner connection ended.')}
 function afterRequest(){if(voice&&!muted&&!utterance&&!realtime&&!recognition&&phase!=='error')startListening()}
 document.addEventListener('click',e=>{
  const a=e.target.closest('[data-core]')?.dataset.core
  if(a==='orb')start()
  if(a==='text')open(true)
  if(a==='mute')mute()
  if(a==='end')end()
  if(a==='interrupt')interrupt()
  if(a==='realtime')void startRealtime()
  if(a==='transcripts'){transcripts=!transcripts;paint()}
 })
 document.addEventListener('visibilitychange',()=>{if(document.hidden&&voice)end('Voice stopped when the app went into the background.')})
 window.addEventListener('offline',()=>{if(voice)fail('Connection lost. Voice ended. Reconnect to continue.')})
 window.addEventListener('pagehide',()=>{if(voice)end()})
 return {chunk,view,show,open,visual,voiceActive,mount,beforeSend,reply,requestFailed,routeChanged,end,interrupt,sendRealtime,connectionLost,afterRequest,isRealtime:()=>!!realtime}
})()

