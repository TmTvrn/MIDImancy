// The one way into a module built from Blood source (blood/README.md). It runs on the
// audio thread, in workers, on the page and in Node. Buffers belong to the module's
// memory: reserve them before playback, and read views through view(), because a module
// that grows its memory leaves every older view empty.
class BloodHost{
 constructor(module){
  this.api=new WebAssembly.Instance(module,{}).exports;this.api.__wasm_call_ctors?.();
  this.trapAt=this.api.__blood_last_trap_ptr?.()>>>0;this.held=[]
 }
 get memory(){return this.api.memory.buffer}
 reserve(bytes){
  const at=this.api.blood_alloc(bytes,16)>>>0;if(!at)throw Error('The sound module is out of memory.');
  this.held.push([at,bytes]);return at
 }
 release(at){const i=this.held.findIndex(h=>h[0]===at);if(i>=0){this.api.blood_free(...this.held[i]);this.held.splice(i,1)}}
 view(Type,at,length){return new Type(this.memory,at,length)}
 // The code of the last trap, or 0.
 get trap(){return this.trapAt?new Int32Array(this.memory,this.trapAt,1)[0]:0}
}
