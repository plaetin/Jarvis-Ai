let generator
self.onmessage=async ({data})=>{
 try{
  if(!generator){
   const {pipeline,env}=await import('https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.8.1')
   env.allowLocalModels=false
   env.backends.onnx.wasm.numThreads=1
   let lastMB=-1
   generator=await pipeline('text-generation','HuggingFaceTB/SmolLM2-360M-Instruct',{
    device:'wasm',dtype:'q4',progress_callback:p=>{
     if(p.status==='progress'&&p.file.endsWith('.onnx')&&Math.floor(p.loaded/1e6)>lastMB){lastMB=Math.floor(p.loaded/1e6);postMessage({status:'Loading model · '+lastMB+' MB'})}
     if(p.status==='done'&&p.file.endsWith('.onnx'))postMessage({status:'Starting local AI…'})
    }
   })
  }
  postMessage({status:'Writing a reply…'})
  const result=await generator([{role:'system',content:'You are Jarvis, a helpful assistant. Give a brief, direct answer.'},...data],{do_sample:false,max_new_tokens:128,repetition_penalty:1.12})
  const answer=result[0].generated_text.at(-1).content.trim()
  if(!answer)throw Error('Empty reply')
  postMessage({answer})
 }catch(error){postMessage({failed:true,reason:String(error)})}
}

