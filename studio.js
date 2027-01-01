'use strict'
window.studio=(()=>{
 const root=document.createElement('section')
 root.id='studio'
 root.innerHTML=`<div class="tools"><label class="primary">＋ Videos<input hidden multiple type=file accept="video/*" id="clips"></label><button data-op="play">▶ Preview</button><button data-op="export">Export</button><button data-op="wide">Expand</button></div>
 <canvas id="screen" width="640" height="360"></canvas>
 <div id="status" role=status>Add clips from Photos. Media stays on this device.</div>
 <progress max=1 value=0></progress><button id="cancel" hidden>Stop</button><div id="download"></div>
 <div id="timeline"></div>
 <div class="tools"><button data-op="left">← Move</button><button data-op="right">Move →</button><button data-op="split">Split</button><button data-op="remove">Remove</button><button data-op="undo">Undo</button><button data-op="redo">Redo</button></div>
 <label>Playhead <output id="clock"></output><input type=range id="seek" min=0 step=.01 value=0></label>
 <div class="fields"><label>In · sec<input id="a" type=number step=.01 min=0></label><label>Out · sec<input id="b" type=number step=.01 min=0></label><label>Speed ×<input id="rate" type=number min=.25 max=4 step=.05></label></div>
 <div class="tools"><select id="aspect" aria-label="Aspect ratio"><option value="auto">Original</option><option value="0.5625">9:16 · Shorts / Reels</option><option value="1.77777778">16:9 · YouTube</option><option value="1">Square</option></select><select id="quality" aria-label="Resolution"><option>720</option><option>1080</option><option value="2160">4K</option></select></div>
 <details open><summary>Direct the edit</summary><input id="instruction" placeholder="Make a 30 second cinematic reel"><div class="tools"><button data-op="apply">Apply edit</button><button data-op="mic">Dictate</button><button data-op="plan">AI edit</button></div><small>AI edit sends your instruction and timing metadata only. Apply edit runs local commands.</small></details>
 <details><summary>Picture & captions</summary>
 <label>Exposure<input id="light" type=range min=.5 max=1.8 step=.05></label>
 <label>Contrast<input id="contrast" type=range min=.6 max=1.6 step=.05></label>
 <label>Saturation<input id="sat" type=range min=0 max=2 step=.05></label>
 <label>Horizontal framing<input id="pan" type=range min=0 max=1 step=.01></label>
 <label>Fade · seconds<input id="fade" type=number min=0 max=2 step=.1></label>
 <label>Animated clip caption<input id="caption" maxlength=140></label>
 <label>Timed captions · SRT<input type=file id="srt" accept=".srt"></label>
 <label>Image overlay<input type=file id="image" accept="image/*"></label><button data-op="clearImage">Clear image</button></details>
 <details><summary>Sound & cuts</summary>
 <label>Clip volume<input id="volume" type=range min=0 max=2 step=.05></label>
 <div class="tools"><button data-op="enhance">Toggle voice filter</button><button data-op="silence">Cut silence</button><button data-op="highlights">Find highlights</button></div>
 <label>Music you can use<input id="music" type=file accept="audio/*"></label><label>Music volume<input id="gain" type=range min=0 max=1 step=.05></label>
 <label>Sound effect at clip start<input id="effect" type=file accept="audio/*"></label>
 <button data-op="beats">Align cuts to music</button><button data-op="clearMusic">Remove music</button></details>
 <details><summary>Local projects</summary><input id="name" placeholder="Project name"><div class="tools"><button data-op="save">Save with media</button><button data-op="load">Load by name</button><button data-op="reset">New timeline</button></div><small>Saved media uses device storage. Keep original files.</small></details>`
 const $=s=>root.querySelector('#'+s),canvas=$('screen'),ctx=canvas.getContext('2d'),status=t=>$('status').textContent=t
 let state={clips:[],quality:720,aspect:'auto',gain:.25,subs:[]},index=0,undo=[],redo=[],busy=false,cancel=false,url,ac,rev=0
 const current=()=>state.clips[index],len=c=>(c.b-c.a)/c.rate,total=()=>state.clips.reduce((s,c)=>s+len(c),0)
 const fields=['a','b','rate','light','contrast','sat','pan','fade','caption','volume']
 const video=()=>Object.assign(document.createElement('video'),{playsInline:true,preload:'auto'})
 const still=video();still.muted=true
 const release=v=>{v.pause();v.removeAttribute('src');v.load();if(v.objectURL)URL.revokeObjectURL(v.objectURL);v.objectURL=null}
 const wait=(v,event)=>new Promise((ok,bad)=>{
  const timer=setTimeout(()=>finish(false),15000)
  function finish(good){clearTimeout(timer);v.removeEventListener(event,yes);v.removeEventListener('error',no);good?ok():bad(Error('Media unavailable. Try a shorter H.264 MP4.'))}
  const yes=()=>finish(true),no=()=>finish(false)
  v.addEventListener(event,yes);v.addEventListener('error',no)
 })
 async function load(v,file){
  release(v);v.objectURL=URL.createObjectURL(file)
  const loaded=wait(v,'loadeddata');v.src=v.objectURL;await loaded
 }
 async function seek(v,time){
  if(Math.abs(time-v.currentTime)<.005)return
  const ready=wait(v,'seeked');v.currentTime=time;await ready
 }
 function checkpoint(){undo.push(structuredClone(state));if(undo.length>20)undo.shift();redo=[]}
 function size(render){
  const c=state.clips[0],ratio=Number(state.aspect)||c.w/c.h
  const short=render?Math.min(state.quality,...state.clips.map(x=>Math.min(x.w,x.h))):360
  const even=n=>Math.max(2,2*Math.round(n/2))
  canvas.width=even(short*Math.max(1,ratio));canvas.height=even(short*Math.max(1,1/ratio))
  if(canvas.width*canvas.height>9000000)throw Error('Choose a smaller resolution.')
 }
 function draw(v,c,t,elapsed){
  const w=canvas.width,h=canvas.height,k=Math.max(w/v.videoWidth,h/v.videoHeight)
  const x=(v.videoWidth-w/k)*c.pan,y=(v.videoHeight-h/k)/2
  ctx.save();ctx.fillStyle='black';ctx.fillRect(0,0,w,h)
  if(c.fade)ctx.globalAlpha=Math.max(0,Math.min(1,t/c.fade,(len(c)-t)/c.fade))
  ctx.filter='brightness('+c.light+') contrast('+c.contrast+') saturate('+c.sat+')'
  ctx.drawImage(v,x,y,w/k,h/k,0,0,w,h);ctx.restore()
  if(overlay&&overlay.complete&&overlay.naturalWidth)ctx.drawImage(overlay,w*.72,h*.05,w*.22,w*.22*overlay.height/overlay.width)
  const sub=state.subs.find(s=>elapsed>=s.a&&elapsed<s.b),str=sub?.text||c.caption
  if(str){
   ctx.save();ctx.textAlign='center';ctx.fillStyle='white';ctx.strokeStyle='#000';ctx.lineWidth=w*.007
   ctx.font='bold '+Math.round(Math.min(h*.085,w*.062))+'px sans-serif'
   const pos=h*(.84+.04*Math.max(0,1-(sub?elapsed-sub.a:t)*5))
   ctx.strokeText(str,w/2,pos,w*.9);ctx.fillText(str,w/2,pos,w*.9);ctx.restore()
  }
 }
 let overlay=null,imgURL
 async function refresh(){
  const id=++rev
  index=Math.max(0,Math.min(index,state.clips.length-1))
  const c=current()
  $('timeline').replaceChildren(...state.clips.map((clip,i)=>{
   const button=document.createElement('button');button.draggable=true;button.className=i===index?'selected':''
   button.textContent=(i+1)+' · '+clip.file.name+' · '+len(clip).toFixed(2)+'s'
   button.onclick=()=>{index=i;refresh()}
   button.ondragstart=e=>e.dataTransfer.setData('text/plain',String(i))
   button.ondragover=e=>e.preventDefault()
   button.ondrop=e=>{e.preventDefault();move(Number(e.dataTransfer.getData('text/plain')),i)}
   return button
  }))
  for(const f of fields)$(f).disabled=!c
  for(const f of ['aspect','quality','gain'])$(f).value=state[f]
  if(!c){release(still);ctx.clearRect(0,0,canvas.width,canvas.height);return}
  for(const f of fields)$(f).value=c[f]
  $('seek').min=c.a;$('seek').max=c.b;$('seek').value=c.a
  $('clock').textContent=c.a.toFixed(2)+'s · '+total().toFixed(2)+'s total'+(c.enhance?' · Voice filter':'')
  if(imgURL)URL.revokeObjectURL(imgURL)
  overlay=null
  if(state.image){overlay=new Image();overlay.src=imgURL=URL.createObjectURL(state.image);await overlay.decode()}
  if(id!==rev)return
  size(false)
  try{await load(still,c.file);if(id===rev)await seek(still,c.a);if(id===rev)paint()}catch(e){if(id===rev)status(e.message)}
 }
 function paint(){if(!busy&&current()&&still.readyState>=2){const t=(still.currentTime-current().a)/current().rate;draw(still,current(),t,state.clips.slice(0,index).reduce((n,c)=>n+len(c),0)+t)}}
 still.onseeked=paint
 $('seek').oninput=()=>{if(current()&&!busy){still.currentTime=+$('seek').value;$('clock').textContent=$('seek').value+'s'}}
 function move(i,j){if(!state.clips[i]||!state.clips[j])return;checkpoint();state.clips.splice(j,0,...state.clips.splice(i,1));index=j;refresh()}
 for(const f of [...fields,'quality','aspect','gain'])$(f).onchange=()=>{
  const obj=fields.includes(f)?current():state
  if(!obj||busy)return
  const v=['caption','aspect'].includes(f)?$(f).value:Number($(f).value)
  if(!$(f).checkValidity()||f==='a'&&v>=obj.b-.05||f==='b'&&(v<=obj.a+.05||v>obj.duration+.001)||f==='rate'&&v<.25){$(f).value=obj[f];return status('Check the selected range.')}
  checkpoint();obj[f]=v;refresh()
 }
 async function task(fn){
  if(busy)return
  busy=true;cancel=false;rev++;$('cancel').hidden=false
  root.querySelectorAll('button:not(#cancel),input,select').forEach(b=>b.disabled=true)
  try{await fn()}catch(e){status(e.message||'Unable to complete edit.')}finally{
   busy=false;$('cancel').hidden=true;root.querySelectorAll('button,input,select').forEach(b=>b.disabled=false)
   await refresh().catch(()=>status('Check the selected media.'))
  }
 }
 const check=()=>{if(cancel||!root.isConnected||document.hidden)throw Error('Stopped. Keep Studio open while rendering.')}
 $('cancel').onclick=()=>{cancel=true;abort?.abort()}
 let abort
 async function add(files){
  const added=[],v=video();v.muted=true
  try{for(const file of files){
   check();status('Reading '+file.name);await load(v,file)
   if(!Number.isFinite(v.duration)){v.currentTime=1e6;await wait(v,'seeked')}
   if(!(v.duration>0&&Number.isFinite(v.duration)&&v.videoWidth))throw Error('Unsupported duration or format.')
   added.push({file,w:v.videoWidth,h:v.videoHeight,duration:v.duration,a:0,b:v.duration,rate:1,volume:1,fade:0,light:1,contrast:1,sat:1,pan:.5,caption:''})
  }}finally{release(v)}
  checkpoint();index=state.clips.length;state.clips.push(...added);status(added.length+' clips added')
 }
 $('clips').onchange=e=>{const files=[...e.target.files];e.target.value='';task(()=>add(files))}
 for(const f of ['music','image','effect','srt'])$(f).onchange=e=>task(async()=>{
  const file=e.target.files[0];e.target.value='';if(!file)return
  checkpoint()
  if(f==='effect'){if(!current())throw Error('Select a clip first.');current().effect=file}
  else if(f==='srt'){
   const stamp=s=>s.replace(',','.').split(':').reduce((a,x)=>a*60+Number(x),0)
   state.subs=[...(await file.text()).replaceAll('\r','').matchAll(/([\d:,]+) --> ([\d:,]+)\n([\s\S]*?)(?=\n\n|$)/g)].map(m=>({a:stamp(m[1]),b:stamp(m[2]),text:m[3].replaceAll('\n',' ')}))
   status(state.subs.length+' captions loaded')
  }else state[f]=file
 })
 function audio(){ac??=new AudioContext();return ac.resume()}
 async function play(render){
  if(!current())throw Error('Choose videos first.')
  await audio();size(render)
  const sink=render?ac.createMediaStreamDestination():ac.destination
  const media=[],chunks=[]
  let recorder,stream,ended,problem
  function source(file,volume,voice=false){
   const v=video(),gain=ac.createGain()
   media.push(v);gain.gain.value=volume
   let node=ac.createMediaElementSource(v)
   if(voice){const filter=ac.createBiquadFilter();filter.type='highpass';filter.frequency.value=95;const comp=ac.createDynamicsCompressor();node=node.connect(filter).connect(comp)}
   node.connect(gain).connect(sink)
   return load(v,file).then(()=>v)
  }
  try{
   if(render){
    const mime=(/Apple/.test(navigator.vendor)?['video/mp4','video/webm']:['video/webm;codecs=vp8,opus','video/mp4','video/webm']).find(m=>window.MediaRecorder?.isTypeSupported(m))
    if(!mime||!canvas.captureStream)throw Error('Recording unavailable in this browser.')
    const bits=Math.round(Math.max(4500000,canvas.width*canvas.height*5))
    if(bits*total()/8>350e6)throw Error('Choose a lower resolution or shorter timeline to protect memory.')
    stream=canvas.captureStream(30);stream.addTrack(sink.stream.getAudioTracks()[0])
    recorder=new MediaRecorder(stream,{mimeType:mime,videoBitsPerSecond:bits})
    recorder.ondataavailable=e=>{if(e.data.size)chunks.push(e.data)}
    recorder.onerror=()=>problem=Error('Encoder failed. Try 720p.')
    ended=new Promise(ok=>recorder.onstop=ok)
   }
   const music=state.music?await source(state.music,state.gain):null
   if(music)music.loop=true
   let offset=0
   const prepare=async c=>{
    const v=await source(c.file,c.volume,c.enhance)
    v.muted=true;await v.play();v.pause();await seek(v,c.a);v.playbackRate=c.rate;v.muted=false
    return [v,c.effect?await source(c.effect,1):null]
   }
   let next=prepare(state.clips[0])
   for(const [i,c] of state.clips.entries()){
    const [v,fx]=await next;check()
    if(state.clips[i+1]){next=prepare(state.clips[i+1]);next.catch(()=>{});if(i===0)await next}
    draw(v,c,0,offset)

    await Promise.all([v.play(),fx?.play()])
    if(!i){draw(v,c,0,0);recorder?.start();if(music)await music.play()}
    let last=-1,changed=performance.now()
    while(true){
     check();if(problem)throw problem
     const t=Math.max(0,(v.currentTime-c.a)/c.rate)
     if(t!==last){last=t;changed=performance.now()}
     if(performance.now()-changed>6000)throw Error('Playback stalled. Try a smaller clip.')
     draw(v,c,t,offset+t)
     stream?.getVideoTracks()[0]?.requestFrame?.()
     $('status').textContent=(render?'Exporting ':'Preview ')+(i+1)+' / '+state.clips.length+' · '+(offset+t).toFixed(1)+'s'
     $('status').nextElementSibling.value=(offset+t)/total()
     if(v.ended||v.currentTime>=c.b)break
     await new Promise(requestAnimationFrame)
    }
    v.pause();fx?.pause();offset+=len(c);if(i+1<state.clips.length){release(v);if(fx)release(fx)}
   }
   if(render){
    await new Promise(requestAnimationFrame)
    recorder.stop();await ended;if(problem)throw problem
    const blob=new Blob(chunks,{type:recorder.mimeType})
    if(!blob.size)throw Error('No video recorded.')
    if(url)URL.revokeObjectURL(url)
    url=URL.createObjectURL(blob)
    const a=document.createElement('a');a.href=url;a.download='JARVIS-'+Date.now()+(blob.type.includes('mp4')?'.mp4':'.webm');a.className='primary';a.textContent='Save last export · '+canvas.width+' × '+canvas.height
    const player=video();player.controls=true;player.src=url
    $('download').replaceChildren(player,a)
    status('Export ready · '+(blob.size/1e6).toFixed(2)+' MB')
   }else status('Preview finished')
  }finally{
   if(recorder?.state==='recording')recorder.stop()
   stream?.getTracks().forEach(t=>t.stop());media.forEach(release)
  }
 }
 async function analyze(mode){
  const out=[]
  for(const [i,c] of state.clips.entries()){
   check();status('Analyzing '+(i+1)+' / '+state.clips.length)
   if(mode==='silence'){
    if(c.file.size>45000000||c.duration>100)throw Error('Silence analysis needs clips under 45 MB and 100 seconds.')
    await audio()
    const buf=await ac.decodeAudioData(await c.file.arrayBuffer()),samples=buf.getChannelData(0)
    let start=null,last
    for(let t=c.a;t<c.b;t+=.1){
     let sum=0,n=0
     for(let j=Math.floor(t*buf.sampleRate);j<Math.min(samples.length,(t+.1)*buf.sampleRate);j+=8){sum+=samples[j]*samples[j];n++}
     if(sum/n>.0001){start??=Math.max(c.a,t-.15);last=t+.22}
     if(start!==null&&(t>last+.25||t+.1>=c.b)){out.push({...c,a:start,b:Math.min(last,c.b)});start=null}
    }
   }else{
    const v=video();v.muted=true
    const thumb=document.createElement('canvas');thumb.width=48;thumb.height=27
    const g=thumb.getContext('2d',{willReadFrequently:true})
    try{
     await load(v,c.file)
     let best=-1,at=c.a,prev
     for(let j=0;j<12;j++){
      check();const t=c.a+(c.b-c.a)*j/12;await seek(v,t);g.drawImage(v,0,0,48,27)
      const pix=g.getImageData(0,0,48,27).data
      let score=0
      for(let k=4;k<pix.length;k+=4)score+=Math.abs(pix[k]-pix[k-4])+(prev?Math.abs(pix[k]-prev[k]):0)
      if(score>best){best=score;at=t}prev=pix
     }
     out.push({...c,at})
    }finally{release(v)}
   }
  }
  if(!out.length)throw Error('No usable sound detected. Timeline unchanged.')
  state.clips=out
 }
 function duration(seconds){
  if(!(seconds>=.2&&seconds<=3600))throw Error('Use a target between 0.2 and 3600 seconds.')
  const sum=total()
  if(seconds>sum&&state.clips.some(c=>c.rate*sum/seconds<.25))throw Error('Add more footage for that length.')
  for(const c of state.clips){
   if(seconds>sum)c.rate*=sum/seconds
   else{const span=(c.b-c.a)*seconds/sum;c.a=Math.max(c.a,Math.min(c.b-span,(c.at??(c.a+span/2))-span/2));c.b=c.a+span}
  }
 }
 async function beats(){
  if(!state.music||state.music.size>16000000)throw Error('Choose a music file under 16 MB.')
  await audio()
  const buf=await ac.decodeAudioData(await state.music.arrayBuffer()),data=buf.getChannelData(0),size=Math.round(buf.sampleRate*.025)
  const peaks=[]
  let prev=0
  for(let i=0;i<data.length;i+=size){
   let energy=0
   for(let j=i;j<Math.min(data.length,i+size);j+=5)energy+=data[j]**2
   peaks.push(Math.max(0,energy-prev));prev=energy
  }
  let time=0
  for(let i=0;i<state.clips.length-1;i++){
   const c=state.clips[i],next=state.clips[i+1],end=time+len(c),center=Math.round((end%buf.duration)/.025)
   let best=0,shift=0
   for(let j=-8;j<=8;j++){
    const score=peaks[center+j]/(1+.1*Math.abs(j))
    if(score>best&&len(c)+j*.025>.2&&len(next)-j*.025>.2){best=score;shift=j*.025}
   }
   const a=(c.b-c.a)/(len(c)+shift),b=(next.b-next.a)/(len(next)-shift)
   if(a>=.25&&a<=4&&b>=.25&&b<=4){c.rate=a;next.rate=b}
   time+=len(c)
  }
 }
 function local(q){
  const list=[],s=q.toLowerCase(),n=s.match(/(\d+(?:\.\d+)?)\s*[- ]?\s*(?:sec|s\b)/)
  if(/remove|delete/.test(s)){const k=s.match(/(?:clip\s*)?(\d+)|first|second|third|fourth/);if(k)list.push(['remove',Number(k[1])||['','first','second','third','fourth'].indexOf(k[0])])}
  if(/silence|silent/.test(s))list.push(['silence'])
  if(/highlight|best|boring/.test(s))list.push(['highlights'])
  if(/cinema|dramatic/.test(s))list.push(['cinema'])
  if(/reel|vertical|shorts|tiktok/.test(s))list.push(['vertical'])
  if(/square/.test(s))list.push(['square'])
  if(/horizontal|landscape/.test(s))list.push(['wide'])
  if(/transition|fade/.test(s))list.push(['fade',s.includes('faster')?.12:.35])
  if(/slow motion/.test(s))list.push(['speed',.5])
  if(/mute|remove audio/.test(s))list.push(['mute'])
  if(n)list.push(['duration',+n[1]])
  if(/sync|beat/.test(s)&&state.music)list.push(['beats'])
  if(/caption|subtitle/.test(s))list.push(['captions'])
  return list
 }
 async function apply(ops){
  if(!Array.isArray(ops)||!ops.length||ops.length>24)throw Error('Try “cinematic vertical reel” or “remove third clip”.')
  let hint=''
  for(const [op,n] of ops){
   const clips=state.clips
   if(op==='remove'&&Number.isInteger(n)&&clips[n-1])clips.splice(n-1,1)
   else if(op==='beats')await beats()
   else if(op==='duration')duration(Number(n))
   else if(['vertical','wide','square'].includes(op))state.aspect={vertical:'0.5625',wide:'1.77777778',square:'1'}[op]
   else if(op==='silence'||op==='highlights'){
    await analyze(op)
    if(op==='highlights'&&!ops.some(x=>x[0]==='duration'))duration(Math.min(total(),state.clips.length*4))
   }else if(op==='cinema')clips.forEach(c=>Object.assign(c,{contrast:1.16,sat:.88,fade:.25}))
   else if(op==='mute')clips.forEach(c=>c.volume=0)
   else if(op==='speed'&&n>=.25&&n<=4)clips.forEach(c=>c.rate=Number(n))
   else if(op==='fade'&&n>=0&&n<=2)clips.forEach(c=>c.fade=Number(n))
   else if(op==='captions')hint=' Add timed SRT or clip text in Picture & captions.'
   else throw Error('Unsupported edit or invalid clip number.')
  }
  status('Applied '+ops.map(o=>o[0]).join(', ')+'.'+hint)
 }
 async function store(save){
  const name=$('name').value.trim()
  if(!name)throw Error('Enter a project name.')
  const db=await new Promise((resolve,reject)=>{
   const r=indexedDB.open('jarvis-video',1)
   r.onupgradeneeded=()=>r.result.createObjectStore('projects')
   r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error)
  })
  try{
   const result=await new Promise((resolve,reject)=>{
    const tx=db.transaction('projects',save?'readwrite':'readonly'),obj=tx.objectStore('projects')
    const r=save?obj.put(state,name):obj.get(name)
    tx.oncomplete=()=>resolve(r.result);tx.onabort=()=>reject(tx.error)
   })
   if(!save){if(!result)throw Error('No local project with that name.');checkpoint();state=result;index=0}
   status(save?'Saved locally':'Loaded')
  }finally{db.close()}
 }
 const Speech=window.SpeechRecognition||window.webkitSpeechRecognition
 if(!Speech)root.querySelector('[data-op=mic]').hidden=true
 async function act(op){
  if(op==='wide'){root.classList.toggle('wide');return}
  if(op==='mic'){
   const r=new Speech();r.lang=navigator.language
   r.onresult=e=>{$('instruction').value=e.results[0][0].transcript;act('apply')}
   r.onerror=()=>status('Voice unavailable. Type the edit instead.')
   r.start();status('Listening…');return
  }
  if(op==='apply'){
   const q=$('instruction').value.toLowerCase()
   if(/^(undo|redo|preview|export)/.test(q))return act(q.split(' ')[0])
   if(/change.*music/.test(q))return $('music').click()
  }
  if(['play','export'].includes(op))return task(()=>play(op==='export'))
  if(['save','load'].includes(op))return task(()=>store(op==='save'))
  if(op==='left'||op==='right')return move(index,index+(op==='left'?-1:1))
  if(op==='undo'||op==='redo'){
   const [from,to]=op==='undo'?[undo,redo]:[redo,undo]
   if(!from.length)return status('Nothing to '+op)
   to.push(state);state=from.pop();return refresh()
  }
  const c=current()
  if(!c)return status('Choose videos first.')
  const cut=+$('seek').value
  if(op==='split'&&(cut<=c.a+.05||cut>=c.b-.05))return status('Move the playhead inside the clip.')
  if(op==='reset'&&!confirm('Clear this timeline? Saved projects stay on this device.'))return
  if(['plan','apply','silence','highlights','beats'].includes(op))return task(async()=>{
   abort=new AbortController()
   let ops
   if(op==='plan'){
    status('Planning edit…')
    ops=await chat.editPlan($('instruction').value,state.clips.map(len),abort.signal)
   }else ops=op==='apply'?local($('instruction').value):[[op]]
   checkpoint()
   try{await apply(ops);check()}catch(e){state=undo.pop();throw e}
  })
  checkpoint()
  if(op==='split'){state.clips.splice(index,1,{...c,b:cut},{...c,a:cut});index++}
  if(op==='remove')state.clips.splice(index,1)
  if(op==='reset'){state.clips=[];state.subs=[];state.music=state.image=null}
  if(op==='clearMusic')state.music=null
  if(op==='clearImage')state.image=null
  if(op==='enhance')c.enhance=!c.enhance
  await refresh()
 }
 root.onclick=e=>{const op=e.target.closest('[data-op]')?.dataset.op;if(op&&!busy)act(op).catch(e=>status(e.message))}
 document.addEventListener('visibilitychange',()=>{if(document.hidden&&busy)$('cancel').click()})
 if(new URLSearchParams(location.search).has('check')){
  const test=document.createElement('button');test.className='secondary';test.textContent='Run export verification'
  root.prepend(test)
  test.onclick=()=>task(async()=>{
   await audio()
   if(current())throw Error('Use an empty timeline.')
   status('Creating two test clips…')
   const files=await import('./fixtures.js')
   await add(files.clips())
   state.clips[0].a=.25;state.clips[0].b=1.25;state.clips[1].b=1
   await play(true)
   const v=root.querySelector('video')
   if(v.readyState<2)await wait(v,'loadeddata')
   const samples=[]
   v.muted=true;await v.play()
   const deadline=performance.now()+8000
   while(!v.ended&&performance.now()<deadline){
    ctx.drawImage(v,0,0,canvas.width,canvas.height)
    const pixel=ctx.getImageData(60,60,1,1).data
    const color=pixel[0]>180?'red':pixel[2]>180?'blue':null
    if(color&&samples.at(-1)!==color)samples.push(color)
    await new Promise(requestAnimationFrame)
   }
   v.muted=false
   status('Decoded '+samples.join(' → ')+' · '+(Number.isFinite(v.duration)?v.duration:v.currentTime).toFixed(2)+'s · '+$('download a').download.split('.').pop())
  })
 }
 return {mount(el){el.append(root)},stop(){if(busy)$('cancel').click();root.classList.remove('wide');root.querySelector('video')?.pause()}}
})()
