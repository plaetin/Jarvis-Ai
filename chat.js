'use strict'
// Public deployment origin only. Leave blank until the Worker is provisioned.
const workerOrigin='https://jarvis-owner-chat.coltonrogers41.workers.dev'
const chat=(()=>{
 const key='jarvis.chats.v1'
 let threads=[],active,draft='',token='',expires=0,pending=null,notice='',locked=false,expiry,realtimeMessages=[]
 try{
  threads=JSON.parse(localStorage.getItem(key)??'[]')
  if(!Array.isArray(threads)||!threads.every(t=>t&&typeof t.title==='string'&&Array.isArray(t.messages)&&t.messages.every(m=>m&&['assistant','user'].includes(m.role)&&typeof m.content==='string')))throw Error()
  active=threads[0]
 }catch{threads=[];locked=true}
 function save(){
  if(locked)return
  try{localStorage.setItem(key,JSON.stringify(threads))}
  catch{notify('Chat history could not be saved. Check device storage.')}
 }
 function format(s){
  return esc(s).split('```').map((part,i)=>i%2?'<pre><code>'+part+'</code></pre>':
   part.replace(/^#{1,4} (.+)$/gm,'<strong>$1</strong>').replace(/\*\*([^*\n]+)\*\*/g,'<strong>$1</strong>').replace(/`([^`\n]+)`/g,'<code>$1</code>').replace(/^[-*] /gm,'• ')).join('')
 }
 const online=()=>navigator.onLine&&token&&Date.now()<expires
 function status(){
  return !navigator.onLine?'Offline':!workerOrigin?'Setup pending':online()?'Connected':'Sign in'
 }
 function forget(){token='';expires=0;clearTimeout(expiry);core.connectionLost()}
 function refresh(){
  $('.status').textContent=status()
  if(page==='home')render()
 }
 function history(){
  return threads.map((t,i)=>'<button class="item" data-thread="'+i+'">'+esc(t.title)+'</button>').join('')
 }
 function transcript(){
  const all=active?.messages||[];return all.map((m,i)=>`<article class="bubble ${m.role}"><small>${m.role==='user'?'You':'JARVIS'}</small><div>${format(m.content)}</div>${m.role==='assistant'?'<button class="link" data-reply="'+i+'">Copy response</button>':''}</article>`).join('')
 }
 function view(){
  const busy=pending?'disabled':''
  const signedOut=!online(), rt=core.isRealtime()
  return `<section id="chat" aria-label="Conversation"><div class="chat-mode">${rt?'OpenAI Realtime · separately billed':signedOut?'Connect to start chatting':'Cloudflare AI · free-tier text'}</div>
   ${rt?'':'<div class="actions"><button class="secondary" data-chat="new" '+busy+'>New conversation</button><button class="secondary" data-chat="history" '+busy+'>History</button></div>'}
   ${locked?'<p class="warning">History unreadable. New chats are temporary.</p>':''}
   ${!workerOrigin?'<p>Cloudflare setup is pending. You can still draft and save prompts.</p>':token?'<button class="link" data-chat="logout" '+busy+'>Disconnect</button>':
   '<iframe id="owner-frame" title="Private JARVIS sign-in" style="border:0;border-radius:18px;width:100%;height:350px" src="'+workerOrigin+'/login?inline=1"></iframe><details><summary>Use a one-time code</summary><input id="pair" type="password" autocomplete="off" placeholder="Paste one-time code" aria-label="One-time code"><button class="primary" data-chat="pair">Connect</button></details>'}
   ${active&&!rt?`<h2>${esc(active.title)}</h2><div class="actions"><button class="link" data-chat="rename" ${busy}>Rename</button><button class="link danger" data-chat="delete" ${busy}>Delete</button></div>`:''}
   <div id="log" aria-label="Conversation transcript">${rt?realtimeMessages.map(m=>'<article class="bubble '+m.role+'"><small>'+(m.role==='user'?'You':'JARVIS')+'</small><div>'+format(m.content)+'</div></article>').join(''):transcript()+realtimeMessages.map(m=>'<article class="bubble '+m.role+'"><small>Realtime · '+(m.role==='user'?'You':'JARVIS')+'</small><div>'+format(m.content)+'</div></article>').join('')}</div>
   <div role="status" id="thinking">${pending?'Thinking…':esc(notice)}</div>
   ${active&&!pending&&!signedOut&&!rt?'<button class="link" data-chat="retry">Regenerate response</button>':''}
   <div id="composer"><textarea maxlength="4000" rows="2" aria-label="Message" placeholder="Ask JARVIS…" ${busy}>${esc(draft)}</textarea>
   <div class="actions"><button class="secondary" data-new="prompts">Save a prompt</button>
   ${pending?'<button class="primary" data-chat="stop">Stop</button>':'<button class="primary" data-chat="send">Send</button>'}</div></div>
   <p>Text chat history is stored on this device. Connected messages go to Cloudflare; browser speech recognition may use your browser’s speech service. Realtime transcripts are temporary. Settings export excludes chats.</p>
   ${row('Saved here',link('prompts','Library'))}${items('prompts','assistant').map(card).join('')}</section>`
 }
 function follow(){
  const log=$('#log')
  if(log)log.scrollTop=log.scrollHeight
 }
 function fit(){
  const box=$('#composer')
  if(!box)return
  const h=window.visualViewport?.height||innerHeight
  $('#log').style.maxHeight=Math.max(100,h-340)+'px'
  if(document.activeElement===box.querySelector('textarea'))box.scrollIntoView({block:'nearest'})
 }
 function mount(){
  document.querySelector('.status').classList.toggle('connected',Boolean(online()))
  $('.status').textContent=status()
  if(!$('#chat'))return
  const field=$('#composer textarea')
  field.value=draft
  field.oninput=()=>draft=field.value
  field.onfocus=fit
  fit();follow()
 }
 function open(text){
  if(pending)return notify('Stop generation before opening another prompt.')
  if(draft&&draft!==text&&!confirm('Replace your unsent message?'))return
  if(modal.open&&!closeEditor())return
  draft=text;notice=''
  if(page!=='home'){location.hash='home';core.open()}
  else{core.open();render();$('#composer textarea')?.focus()}
 }
 async function request(path,body,signal){
  const response=await fetch(workerOrigin+'/'+path,{method:'POST',credentials:'omit',cache:'no-store',redirect:'error',signal,
   headers:{'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})},body})
  if(response.status===401){forget();throw Error('Sign in again with a fresh code.')}
  if(!response.ok)throw Error(({400:'Check the code or shorten your message.',401:'Sign in again with a fresh code.',429:'Limit reached. Try again in a minute or after the daily reset.',503:'Owner sign-in or requested feature is not configured.'})[response.status]||'AI unavailable. Please try again.')
  return response
 }
 async function stream(response,update){
  const reader=response.body.getReader(),decoder=new TextDecoder()
  let buffer='',answer='',finished=false
  try{
   while(true){
    const {value,done}=await reader.read()
    buffer+=decoder.decode(value,{stream:!done})
    if(done)buffer+='\n'
    const lines=buffer.split('\n')
    buffer=lines.pop()
    for(const line of lines){
     if(!line.startsWith('data:'))continue
     const data=line.slice(5).trim()
     if(!data)continue
     if(data==='[DONE]'){finished=true;break}
     const event=JSON.parse(data),choice=event.choices?.[0]
     if(event.error)throw Error('Generation failed. Please retry.')
     const delta=choice?.delta?.content??event.response??''
     if(typeof delta==='string')answer+=delta
     if(choice?.finish_reason)finished=true
    }
    if(answer.length>16000)throw Error('Reply too long. Ask for a shorter answer.')
    if(answer)update(answer)
    if(done||finished)break
   }
   if(!finished||!answer.trim())throw Error('Incomplete reply. Please retry.')
   return answer
  }finally{void reader.cancel().catch(()=>{})}
 }
 function context(list){
  let recent=list.slice(-15)
  if(recent.length>7&&recent.at(-1).content.length<120&&!/earlier|remember|previous|above|first|context/i.test(recent.at(-1).content))recent=recent.slice(-7)
  while(recent.length>1&&recent.reduce((n,m)=>n+m.content.length,0)>24000)recent=recent.slice(2)
  return recent
 }
 async function send(retry){
  if(pending)return
  const text=draft.trim()
  if(core.isRealtime()){if(retry||!text||text.length>4000)return; if(core.sendRealtime(text)){draft='';refresh()}else notify('Realtime is still connecting. Try again shortly.');return}
  if(!online()){
   if(retry||!text||text.length>4000)return notify('Enter 1 to 4,000 characters.')
   notice=navigator.onLine?'Sign in above to send your message.':'Offline. Your draft is still here.'
   $('#thinking').textContent=notice
   $('#owner-frame')?.scrollIntoView({block:'center'})
   return
  }
  if(!retry&&(!text||draft.length>4000))return notify('Enter 1 to 4,000 characters.')
  if(!active){active={title:text.slice(0,50),messages:[]};threads.unshift(active)}
  const list=active.messages
  const previous=list.at(-1)?.role==='assistant'?list.at(-1):null
  if(retry&&previous)list.pop()
  if(!retry){
   if(list.at(-1)?.role==='user')list.pop()
   list.push({role:'user',content:text});draft=''
  }
  const started=performance.now()
  let first=0,frame=0,latest=''
  const controller=new AbortController()
  pending=controller;notice='';core.beforeSend()
  const timer=setTimeout(()=>controller.abort('timeout'),90000)
  refresh()
  if(!core.voiceActive())$('#composer')?.scrollIntoView({block:'nearest'})
  try{
   const response=await request('chat',JSON.stringify({messages:context(list)}),controller.signal)
   const answer=await stream(response,value=>{
    if(!first)first=performance.now()
    core.chunk(value)
    latest=value
    if(frame)return
    frame=requestAnimationFrame(()=>{
    frame=0
    if(!$('#log'))return
    const log=$('#log'),bottom=log.scrollHeight-log.clientHeight-log.scrollTop<50
    $('#thinking').textContent='Generating…'
    if(!$('#partial'))log.insertAdjacentHTML('beforeend','<article class="bubble" id="partial"></article>')
    $('#partial').textContent=latest
    if(bottom)follow()
    })
   })
   notice='First text '+((first-started)/1000).toFixed(2)+'s · Total '+((performance.now()-started)/1000).toFixed(2)+'s'
   list.push({role:'assistant',content:answer});core.reply(answer)
  }catch(e){
   if(retry&&previous)list.push(previous)
   notice=e.message==='Sign in again with a fresh code.'?e.message:controller.signal.aborted?(controller.signal.reason==='timeout'?'Request timed out. Try again.':'Generation stopped.'):friendly(e)
   if(!controller.signal.aborted||controller.signal.reason==='timeout'||e.message==='Sign in again with a fresh code.')core.requestFailed(notice)
  }finally{
   cancelAnimationFrame(frame);clearTimeout(timer);pending=null;save();refresh();core.afterRequest()
  }
 }
 const friendly=e=>e instanceof TypeError||e instanceof SyntaxError?'Connection interrupted. Check your network and try again.':e.message
 window.addEventListener('message',event=>{
  const frame=$('#owner-frame')
  if(!frame||event.source!==frame.contentWindow||event.origin!==workerOrigin||event.data?.type!=='jarvis-pair'||!/^[a-f0-9]{32}$/.test(event.data.code))return
  $('#pair').value=event.data.code
  $('[data-chat="pair"]').click()
 })
 document.addEventListener('click',async e=>{
  const el=e.target.closest('button')
  if(!el)return
  const {chat:action,thread,reply}=el.dataset
  if(reply!==undefined){
   try{await navigator.clipboard.writeText(active.messages[reply].content);notify('Copied')}
   catch{notify('Select the response and tap Copy.')}
  }
  if(action==='stop')core.interrupt()
  if(pending||(!action&&thread===undefined))return
  if(action==='send'||action==='retry')return send(action==='retry')
  if(action==='history')return dialog('Conversations',history()||'<p>No conversations yet.</p>')
  if(action==='pair'){
   if(locked)notify('History is unreadable. New replies will remain temporary.')
   const code=$('#pair').value.trim()
   $('#pair').value='';el.disabled=true
   try{
    const result=await (await request('pair',JSON.stringify({code}),AbortSignal.timeout(15000))).json()
    if(typeof result.token!=='string'||!/^[a-f0-9]{64}$/.test(result.token))throw Error('Sign-in did not return a valid session. Try again.')
    token=result.token;expires=Date.now()+3599000
    expiry=setTimeout(()=>{forget();refresh()},3599000)
    notice='Connected. Tap the orb to talk or type below.'
   }catch(err){notice=friendly(err)}
  }
  if(action==='logout'){void request('logout','{}').catch(()=>{});forget()}
  if(action==='rename'){const name=prompt('Conversation name',active.title)?.trim();if(name)active.title=name.slice(0,80);save()}
  if(action==='delete'){
   if(draft&&!confirm('Discard unsent message?'))return
   if(!confirm('Delete this conversation from this device?'))return
   threads.splice(threads.indexOf(active),1);save()
  }
  if(['new','delete'].includes(action)||thread!==undefined){
   if(action!=='delete'&&draft&&!confirm('Discard unsent message?'))return
   active=threads[thread];notice='';draft='';realtimeMessages=[];modal.close()
  }
  refresh()
 })
 window.visualViewport?.addEventListener('resize',fit)
 addEventListener('online',refresh);addEventListener('offline',refresh)
 async function sendText(text,fromVoice=false){
  if(pending)return
  draft=text.slice(0,4000);await send(false)
 }
 async function realtimeAvailable(){return false}
 async function realtimeOffer(sdp,signal){
  if(!online())throw Error('Connect with your owner code first.')
  return (await request('realtime',JSON.stringify({sdp}),signal)).text()
 }
 function realtimeTranscript(role,text){
  realtimeMessages.push({role,content:text});realtimeMessages=realtimeMessages.slice(-30);refresh()
 }
 function resetRealtime(){realtimeMessages=[]}
 async function editPlan(q,durations,signal){
  if(!online())throw Error('Sign in with the Home orb first.')
  if(!q.trim()||q.length>1000)throw Error('Enter an edit up to 1000 characters.')
  const content='Plan a video edit. Output ONLY JSON array of operations e.g. [["vertical"],["cinema"],["duration",30]]. Allowed: vertical,wide,square,cinema,mute,highlights,silence,captions,remove (one-based clip),speed (0.25-4),fade (seconds 0-2),duration (target seconds last). Unsupported request: []. Clip lengths: '+JSON.stringify(durations.slice(0,80).map(Math.round))+' Instruction: '+q
  const r=await request('chat',JSON.stringify({messages:[{role:'user',content}]}),signal)
  const answer=await stream(r,()=>{})
  return JSON.parse(answer.slice(answer.indexOf('['),answer.lastIndexOf(']')+1))
 }
 return {editPlan,view,mount,open,refresh,sendText,busy:()=>!!pending,connected:()=>!!online(),cancel:()=>pending?.abort(),realtimeAvailable,realtimeOffer,realtimeTranscript,resetRealtime}
})()

