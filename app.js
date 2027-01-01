'use strict'
const paths={
 home:'M3 10 12 3l9 7v10h-6v-7H9v7H3Z',
 assistant:'M12 2Q13 11 22 12Q13 13 12 22Q11 13 2 12Q11 11 12 2ZM19 2v5m-2.5-2.5h5',
 image:'M5 3h14q2 0 2 2v14q0 2-2 2H5q-2 0-2-2V5q0-2 2-2ZM3 17l5-5 4 4 5-6 4 5M10 8a1.5 1.5 0 1 1-3 0 1.5 1.5 0 1 1 3 0',
 video:'M5 5h9q2 0 2 2v10q0 2-2 2H5q-2 0-2-2V7q0-2 2-2ZM16 10l6-4v12l-6-4',
 app:'M7 7l-5 5 5 5M17 7l5 5-5 5M14 4l-4 16',
 agents:'M4 7h16v13H4ZM12 3v4M8 12v2m8-2v2M1 12v4m22-4v4',
 prompts:'M4 4v16M9 4v16m5-15 5 15',
 projects:'M2 5h8l2 3h10v12H2ZM2 11h20',
 notes:'M5 3h14v13l-5 5H5ZM14 21v-5h5M9 8h6m-6 4h4',
 settings:'M10 2h4l1 3 3 1 2-.5 2 3.5-2 2v2l2 2-2 3.5-2-.5-3 1-1 3h-4l-1-3-3-1-2 .5L2 15l2-2v-2L2 9l2-3.5 2 .5 3-1ZM16 12a4 4 0 1 1-8 0 4 4 0 1 1 8 0',
 more:'M3 3h7v7H3ZM14 3h7v7h-7ZM3 14h7v7H3ZM14 14h7v7h-7Z',
 arrow:'M12 20V4M5 11l7-7 7 7',next:'M9 5l7 7-7 7',plus:'M12 5v14M5 12h14',close:'M6 6l12 12M6 18 18 6'
}
const names={home:'Home',assistant:'AI Assistant',image:'Image Studio',video:'Video Studio',app:'App Builder',agents:'AI Agents',prompts:'Prompt Library',projects:'Projects',notes:'Notes',settings:'Settings',more:'More'}
const colors={image:'#bb91ff',video:'#56caff',app:'#ffab68',notes:'#4be0b4',agents:'#fa95c5'}
const kinds={projects:'project',notes:'note',prompts:'prompt'}
const studios={
 assistant:['AI chat','Save a question or reusable instruction in your prompt library.','Save a prompt','prompts'],
 image:['Image generation','Draft an image prompt with a subject, lighting, mood and aspect ratio.','Write image prompt','prompts'],
 video:['Video generation and voiceover','Plan a short with a hook, shot list and voiceover script.','Create video project','projects'],
 app:['AI code generation','Outline your app’s purpose, screens and first release.','Create app project','projects'],
 agents:['Agent execution','Write an agent’s role, rules and expected output.','Draft agent prompt','prompts']
}
const $=s=>document.querySelector(s)
const icon=k=>`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${paths[k]}"/></svg>`
const esc=s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const tint=k=>'style="--c:'+(colors[k]||'#70b6ff')+'"'
const badge=k=>`<span class="badge" ${tint(k)}>${icon(k)}</span>`
const row=(title,extra='')=>`<div class="row"><h2>${title}</h2>${extra}</div>`
const link=(key,label=names[key])=>`<a class="item" href="#${key}">${badge(key)}<span>${label}</span>${icon('next')}</a>`
const main=$('main'), modal=$('dialog'),key='jarvis.v1'
let page,stopOrb,timer,hasChanges,unreadable=false
const defaults={items:[],motion:true,privateView:false}
let state=defaults
function readData(){
 try{
  const data=JSON.parse(localStorage.getItem(key))??defaults
  if(!Array.isArray(data.items)||!data.items.every(i=>i&&typeof i.id==='string'&&/^[a-z0-9-]+$/i.test(i.id)
    && Object.hasOwn(kinds,i.type)&&(!i.source||Object.hasOwn(studios,i.source))
    && typeof i.title==='string'&&typeof i.body==='string'&&Number.isFinite(i.time)))throw Error()
  state={...defaults,...data}
  unreadable=false
 }catch{unreadable=true}
}
readData()

function notify(message){
 clearTimeout(timer);$('#toast').textContent=message
 timer=setTimeout(()=>$('#toast').textContent='',3000)
}
function save(next,message){
 try{
   if(unreadable) throw Error()
   localStorage.setItem(key,JSON.stringify(next))
 }catch{
   alert('Unable to save on this device. Check available storage and browser permissions.')
   return
 }
 state=next;hasChanges=null;modal.close();render();notify(message);return true
}
function items(type,source){
 return state.items.filter(i=>i.type===type&&(!source||i.source===source))
}
function card(i){
 const date=new Date(i.time).toLocaleDateString(undefined,{month:'short',day:'numeric'})
 return `<button class="item" data-id="${i.id}">${badge(i.source||i.type)}<span><strong>${esc(i.title)}</strong><small>${date} · ${esc((!state.privateView&&i.body)||names[i.source||i.type])}</small></span>${icon('next')}</button>`
}
function home(){
 const hour=new Date().getHours(), recent=items('projects').slice(0,3)
 return `<section class="hero"><h1>Good ${hour<12?'morning':hour<18?'afternoon':'evening'}, <span>Colton</span></h1>
 ${core.view()}</section>
 ${core.show()?chat.view()+'<details class="panel local-ai"><summary>Optional on-device AI</summary>'+chatPanel()+'</details>':''}
 <button class="command" data-command>${icon('assistant')} Search, ask JARVIS or enter a command…<b>${icon('arrow')}</b></button>
 ${row('Quick actions','<a class="link" href="#more">View all</a>')}
 <div class="grid">${Object.entries({image:'Image Studio',video:'Video Studio',app:'App Builder',notes:'New note'}).map(([k,label])=>`<a class="tile" ${k==='notes'?'href="#notes" data-new="notes"':'href="#'+k+'"'} ${tint(k)}>${badge(k)}${label}</a>`).join('')}</div>
 ${row('Recent projects','<a class="link" href="#projects">View all</a>')}
 ${recent.length?recent.map(card).join(''):`<button class="item empty" data-new="projects">${badge('plus')}<span>Create your first project<small>Keep ideas and plans together</small></span>${icon('next')}</button>`}`
}
// Chat lives in memory only. Start the model only on explicit request.
let engine, deadline, busy=false, draft='', turns=[], info=''
function chatPanel(){
 return `<section class="panel">
 <h2>On-device AI</h2>
 <p>SmolLM2 · Best for short drafts. Answers can be wrong. First use downloads about 420 MB from Hugging Face and jsDelivr. Use Wi-Fi. Your chats stay on this device and reset on reload.</p>
 <div id="thread" aria-live="polite" style="white-space:pre-wrap;overflow-wrap:anywhere"></div>
 <textarea id="ask" aria-label="Message JARVIS" maxlength="1000" placeholder="Give me three ideas for a short video…"></textarea>
 <div id="progress" role="status"></div>
 <div class="actions"><button class="primary" id="send"></button><button class="secondary" id="resetChat">Clear</button></div>
 </section>
 <section class="panel"><div class="actions"><button class="secondary" id="copyAsk">Copy message</button></div></section>
 <button class="secondary" data-new="prompts" data-device>Save a prompt</button>
`
}
function paintChat(){
 if(!$('#ask'))return
 $('#progress').textContent=info
 $('#send').textContent=busy?'Stop':engine?'Send':'Load AI & send'
 $('#thread').innerHTML=turns.map(t=>'<strong>'+(t.role==='user'?'You':'JARVIS')+'</strong><p>'+esc(t.content)+'</p>').join('')
}
function stopAI(message){
 clearTimeout(deadline)
 engine?.terminate()
 engine=null
 busy=false
 info=message
 paintChat()
}
function attachChat(){
 const input=$('#ask')
 input.value=draft
 input.oninput=()=>{draft=input.value}
 function question(){
  if(!draft.trim()){input.focus();notify('Enter a message first.');return ''}
  return draft.trim()
 }
 $('#copyAsk').onclick=async()=>{
  if(!question())return
  try{await navigator.clipboard.writeText(draft);notify('Copied.')}
  catch{input.focus();input.select();notify('Select Copy in the text menu.')}
 }
 $('#resetChat').onclick=()=>{turns=[];draft=input.value='';stopAI('')}
 $('#send').onclick=()=>{
  if(busy)return stopAI('Stopped.')
  const content=question()
  if(!content)return
  input.blur()
  busy=true
  info=engine?'Thinking…':'Loading AI…'
  paintChat()
  const fail=()=>stopAI('Local AI could not run. Check Wi-Fi and available memory, retry, or use the main JARVIS conversation.')
  try{
   const worker=engine??=new Worker('./ai-worker.js',{type:'module'})
   worker.onerror=fail
   const watch=()=>{clearTimeout(deadline);deadline=setTimeout(fail,180000)}
   watch()
   const message={role:'user',content}
   worker.onmessage=({data})=>{
    if(engine!==worker)return
    if(data.failed)return fail()
    if(data.status){watch();info=data.status;$('#progress')&&($('#progress').textContent=info);return}
    clearTimeout(deadline)
    turns=[...turns.slice(-10),message,{role:'assistant',content:data.answer}]
    if(draft.trim()===content){draft='';if($('#ask'))$('#ask').value=''}
    busy=false
    info=''
    paintChat()
    $('#thread p:last-child')?.scrollIntoView({block:'center'})
   }
   worker.postMessage([...turns.slice(-2),message])
  }catch{fail()}
 }
 paintChat()
}

function section(){
 if(page==='video')return '<div id="workspace"></div><details class="panel"><summary>Video plans</summary><button class="secondary" data-new="projects">Create video project</button>'+items('projects','video').map(card).join('')+'</details>'
 if(page==='assistant')return ''
 if(page==='more')return Object.keys(names).filter(k=>k!=='more'&&k!=='assistant').map(k=>link(k)).join('')
 if(page==='settings')return `<section class="panel"><h2>Appearance</h2><label><input type="checkbox" id="motion" ${state.motion?'checked':''}> Animate the orb</label><p>Respects Reduce Motion on your device.</p>
 <label><input type="checkbox" id="privateView" ${state.privateView?'checked':''}> Hide text previews</label><p>Show titles and dates without the contents of your drafts.</p></section>
 <section class="panel"><h2>Local storage</h2><p>Data stays in this browser or installed app. Clearing site data can erase it. Export a readable copy for safekeeping. There is no cloud sync or import.</p><button class="secondary" data-export>Export JSON</button></section>
 <section class="panel"><h2>App updates</h2><p>If the dashboard looks outdated, refresh the offline app shell without clearing your saved data.</p><a class="secondary" href="./refresh.html">Check for update</a></section><p>JARVIS 2 · See Home for AI status</p>`
 if(kinds[page])return `<div class="actions"><button class="primary" data-new="${page}">${icon('plus')} New ${kinds[page]}</button>${page==='projects'?'<a href="#notes" class="secondary">Notes</a>':''}</div>
 <input type="search" aria-label="Search" placeholder="Search ${names[page].toLowerCase()}" id="filter"><div id="list"></div>`
 const [service,help,action,type]=studios[page]
 return `<div class="panel">${badge(page)}<p>${service} requires a future AI integration.</p><h2>Work locally</h2><p>${help}</p><button class="primary" data-new="${type}">${action}</button></div>
 ${row('Saved here',`<a class="link" href="#${type}">${names[type]}</a>`)}
 ${items(type,page).map(card).join('')||'<p>No drafts yet.</p>'}`
}
function matches(i,q){return (i.title+' '+i.body).toLowerCase().includes(q)}
function filter(){
 const q=$('#filter').value.trim().toLowerCase()
 $('#list').innerHTML=items(page).filter(i=>matches(i,q)).map(card).join('')||`<p class="panel">${q?'No matches. Try a shorter search.':'No '+page+' yet. Tap New '+kinds[page]+' to start.'}</p>`
}
function render(){
 stopOrb?.()
 page=location.hash.slice(1)
 if(!Object.hasOwn(names,page)||page==='assistant'){if(page==='assistant')history.replaceState(null,'','#home');page='home'}
 core.routeChanged(page)
 document.title=names[page]+' · JARVIS'
 const tabs={home:'Home',projects:'Projects',prompts:'Library',more:'More'}
 const current=Object.hasOwn(tabs,page)?page:'more'
 $('nav').innerHTML=Object.entries(tabs).map(([k,v])=>`<a href="#${k}" ${current===k?'aria-current="page"':''}>${icon(k)}${v}</a>`).join('')
 main.innerHTML=page==='home'?home():`<div class="row"><h1>${names[page]}</h1><button data-command class="secondary">Search</button></div>`+section()
 if(page==='video'){
  const host=$('#workspace')
  if(window.studio)studio.mount(host)
  else import('./studio.js').then(()=>studio.mount(host)).catch(()=>host.textContent='Editor failed to load. Reopen online.')
 }else window.studio?.stop()
 chat.mount()
 if($('#ask'))attachChat()
 if(page==='home'&&$('canvas')){stopOrb=animateOrb($('canvas'),state.motion,core.visual);core.mount()}
 if($('#filter')){$('#filter').oninput=filter;filter()}
 if(unreadable)main.insertAdjacentHTML('afterbegin','<p class="warning" role="alert">Saved data could not be read. Saving is paused to protect your records. Check site storage and reopen JARVIS.</p>')
 for(const input of main.querySelectorAll('input[type=checkbox]')){
  input.onchange=()=>{if(!save({...state,[input.id]:input.checked},'Preference saved'))input.checked=!input.checked}
 }
 if(!matchMedia('(prefers-reduced-motion: reduce)').matches)main.animate([{opacity:.6,transform:'translateY(4px)'},{opacity:1,transform:'none'}],{duration:190,easing:'ease-out'})
}
function closeEditor(){
 if(hasChanges?.()&&!confirm('Discard unsaved changes?'))return false
 hasChanges=null
 modal.close()
 return true
}
modal.oncancel=e=>{e.preventDefault();closeEditor()}
function fitEditor(){
 if(!modal.open)return
 const v=window.visualViewport
 modal.style.setProperty('--view-height',(v?.height||innerHeight)+'px')
 modal.style.setProperty('--view-top',(v?.offsetTop||0)+'px')
}
window.visualViewport?.addEventListener('resize',fitEditor)
window.visualViewport?.addEventListener('scroll',fitEditor)
function dialog(title,body){
 hasChanges=null
 modal.setAttribute('aria-label',title)
 modal.innerHTML=row(title,`<button class="close" aria-label="Close" data-close>${icon('close')}</button>`)+body
 if(!modal.open)modal.showModal()
 fitEditor()
 modal.querySelector('input')?.focus()
}
function edit(type,item,initial='',sourceOverride=null){
 const source=item?item.source:(sourceOverride||(studios[page]?.[3]===type?page:null))
 const label={projects:'Project notes',notes:'Note',prompts:'Prompt'}[type]
 dialog((item?'Edit ':'New ')+kinds[type],`<form>
 <label>Title<input maxlength="100" required name="title" value="${esc(item?.title||'')}"></label>
 <label>${label}<textarea name="body" ${type==='projects'?'':'required'}>${esc(item?.body??initial)}</textarea></label>
 <small>Stored on this device</small><div role="alert" class="error"></div>
 <div class="actions">${item?'<button type="button" class="secondary danger" data-delete>Delete</button>':''}
 <button type="button" class="secondary" data-copy>Copy</button><button class="primary">Save ${kinds[type]}</button></div></form>`)
 const form=$('dialog form')
 if(type==='prompts'&&item){
  const ask=document.createElement('button')
  ask.type='button';ask.className='secondary';ask.textContent='Ask JARVIS'
  ask.onclick=()=>chat.open(form.elements.body.value)
  form.querySelector('.actions').append(ask)
 }
 hasChanges=()=>form.elements.title.value!==(item?.title||'')||form.elements.body.value!==(item?.body??initial)
 form.oninput=()=>{$('.error').textContent='';$('[data-copy]').textContent='Copy'}
 function stale(){
  if(unreadable||item&&state.items.find(i=>i.id===item.id)?.time!==item.time){
   $('.error').textContent='This item changed or storage is unavailable. Copy your edits and reopen it.'
   return true
  }
  return false
 }
 form.onsubmit=e=>{
  e.preventDefault()
  const title=form.elements.title.value.trim(),body=form.elements.body.value.trim()
  if(stale())return
  if(!title||(!body&&type!=='projects')){
   $('.error').textContent=!title?'Enter a title.':'Enter text for your '+kinds[type]+'.'
   form.elements[!title?'title':'body'].focus()
   return
  }
  const entry={title,body,type,source,id:item?.id||crypto.randomUUID(),time:Date.now()}
  save({...state,items:[entry,...state.items.filter(i=>i.id!==entry.id)]},'Saved on this device')
 }
 $('[data-copy]').onclick=async e=>{
  try{await navigator.clipboard.writeText(form.elements.body.value||form.elements.title.value);e.target.textContent='Copied'}
  catch{form.elements.body.select();alert('Use the selection menu to copy the text.')}
 }
 if(item)$('[data-delete]').onclick=()=>{
  if(!stale()&&confirm('Delete “'+item.title+'” from this device?'))save({...state,items:state.items.filter(i=>i.id!==item.id)},'Deleted')
 }
}
function commands(){
 dialog('Commands','<input type="search" aria-label="Command" placeholder="Try “new note” or “video”"><div id="results"></div>')
 const field=$('dialog input')
 function search(){
  const q=field.value.trim().toLowerCase()
  const actions=Object.entries(kinds).filter(([,v])=>('new '+v).includes(q)).map(([k,v])=>`<button class="item" data-new="${k}">${badge('plus')}<span>New ${v}</span></button>`)
  const pages=Object.keys(names).filter(k=>k!=='assistant'&&names[k].toLowerCase().includes(q)).map(k=>link(k))
  $('#results').innerHTML=[...actions,...pages,...state.items.filter(i=>matches(i,q)).map(card)].join('')
  if(q){
   const ask=document.createElement('button')
   ask.className='item';ask.textContent='Ask JARVIS'
   ask.onclick=()=>chat.open(field.value)
   $('#results').append(ask)
  }
 }
 field.oninput=search
 field.onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing){e.preventDefault();$('#results .item')?.click()}}
 search()
}
document.addEventListener('click',e=>{
 const el=e.target.closest('button,a')
 if(!el)return
 const d=el.dataset
 if(d.command!==undefined)commands()
 if(d.new){e.preventDefault();edit(d.new,null,d.device!==undefined?draft:el.closest('#chat')&&d.new==='prompts'?$('#composer textarea').value:'',el.closest('#chat')?'assistant':null)}
 else if(d.id){const i=state.items.find(x=>x.id===d.id);if(i)edit(i.type,i)}
 else if(d.close!==undefined||el.tagName==='A'){if(modal.open&&!closeEditor())e.preventDefault()}
 if(d.export!==undefined){
  if(unreadable)return notify('Cannot export unreadable data.')
  const a=document.createElement('a')
  a.href=URL.createObjectURL(new Blob([JSON.stringify(state,null,2)],{type:'application/json'}))
  a.download='jarvis-data.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000)
 }
})
window.onhashchange=()=>{
 if(modal.open&&!closeEditor()){history.replaceState(null,'','#'+page);return}
 render();scrollTo(0,0)
}
window.addEventListener('storage',e=>{if(e.key===key||!e.key){readData();render()}})
$('#gear').innerHTML=icon('settings')
render()
if('serviceWorker' in navigator){
 navigator.serviceWorker.register('./sw.js').then(reg=>{
  if(reg.waiting)notify('Close all JARVIS windows and reopen to update.')
  navigator.serviceWorker.addEventListener('controllerchange',()=>notify('Update ready. Close JARVIS and reopen to load it.'))
  const worker=reg.installing
  worker?.addEventListener('statechange',()=>{
   if(worker.state==='installed'&&reg.active)notify('Close all JARVIS windows and reopen to update.')
   if(worker.state==='redundant'&&!reg.active)notify('Offline caching unavailable')
  })
 }).catch(()=>notify('Offline caching unavailable'))
}

