import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {Transport} from './web/dsp.mjs'
const module = new WebAssembly.Module(readFileSync('web/engine.wasm'))
for (const rate of [44100,48000]) {
  const e = new WebAssembly.Instance(module).exports
  e.__wasm_call_ctors?.()
  for (const speed of [50,75,93,100]) {
    const left = Float32Array.from({length:rate*2},(_,i)=>Math.sin(2*Math.PI*440*i/rate))
    const t=new Transport(module,rate,[left,left.map(x=>-x)])
    t.configure({a:0,b:left.length,speed,bpm:120,level:1})
    const [l,r,c]=Array.from({length:3},()=>new Float32Array(Math.ceil(200*rate/speed)))
    t.read(l,r,c)
    assert.equal(l.length,Math.ceil(200*rate/speed))
    let cycles = 0
    for(let i=1;i<l.length;i++){
      assert.ok(Math.abs(l[i]+r[i])<1e-6)
      if(l[i]>0 && l[i-1]<=0) cycles++
    }
    const hz = cycles*rate/l.length
    assert.ok(Math.abs(hz-440)<1,hz)
    for(let i=0;i<4;i++) assert.ok(c[e.beat_frame(i,rate,120,speed)+1]>0.05)
    if(speed===75) assert.equal(l.length*100,e.beat_frame(400,rate,120,speed))
    console.log(rate,speed+'%',hz.toFixed(2)+' Hz')
  }
}

// Stream through the former cutoff, then change speed and bounds without
// moving the transport. Use the same 128-frame quanta as Chrome.
{
  const rate=44100
  const samples=new Float32Array(rate*125).fill(.25)
  const t=new Transport(module,rate,[samples])
  const config={a:0,b:samples.length,speed:100,bpm:120,level:1}
  t.configure(config)
  const block=()=>new Float32Array(128)
  const left=block(), right=block(), click=block()
  for(let i=0;i<61*rate;i+=128){
    t.read(left,right,click)
    if(i>rate*59) assert.ok(left.every(x=>x===.25))
  }
  const start=t.time
  assert.ok(start>=6100*rate)
  t.configure({...config,a:Math.floor(start/100),speed:50})
  assert.equal(t.time,start)
  for(let i=0;i<100;i++)t.read(left,right,click)
  assert.ok(t.time-start>=640000 && t.time-start<640000+rate)
  console.log('Continuous through 1:00 and live speed change passed')
}

import {mergeStudy} from './web/study.mjs'
const entry={id:'a',kind:'loop',name:'Intro',start:0,end:500000,speed:75,bpm:120,click:true,level:30}
const study={version:1,recording:'demo',items:[entry]}
const merge=(doc,existing=[])=>mergeStudy(doc,'demo',2000000,existing)
assert.deepEqual(merge(study),[entry])
assert.deepEqual(merge(study,[entry]),[entry])
assert.throws(()=>merge({...study,recording:'other'}))
assert.throws(()=>merge({...study,version:2}))
assert.throws(()=>merge(study,[{...entry,speed:90}]))
for(const change of [{speed:0},{start:-1},{end:1},{end:3000000},{kind:'other'},{id:''}]){
  assert.throws(()=>merge({...study,items:[{...entry,...change}]}))
}
console.log('Study validation and duplicate handling passed')
