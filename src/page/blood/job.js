// One long job for a Blood module, in a worker of its own. parts are the functions and classes
// the worker needs, the last one being the job: job(message, progress) returns {result, give}.
// Cancelling ends the worker, so it stops at once even in the middle of a call.
function bloodJob(parts,message,{progress,signal,give=[]}={}){
 return new Promise((resolve,reject)=>{
  if(signal?.aborted)return reject(Error('Stopped.'));
  const url=URL.createObjectURL(new Blob([parts.map(p=>p.toString()).join('\n')+`
onmessage=async({data})=>{try{const {result,give}=await ${parts.at(-1).name}(data,x=>postMessage({x}));postMessage({result},give??[])}catch(e){postMessage({error:e instanceof WebAssembly.RuntimeError?'The sound module stopped unexpectedly.':e.message})}}`],{type:'text/javascript'})),worker=new Worker(url);
  const end=(settle,value)=>{worker.terminate();URL.revokeObjectURL(url);signal?.removeEventListener('abort',stop);settle(value)},stop=()=>end(reject,Error('Stopped.'));
  signal?.addEventListener('abort',stop);
  worker.onmessage=({data})=>{if(data.x!==undefined)progress?.(data.x);else if(data.error)end(reject,Error(data.error));else end(resolve,data.result)};
  worker.onerror=()=>end(reject,Error('The sound module could not start.'));
  worker.postMessage(message,give)
 })
}
