import {Transport} from './dsp.mjs'

class PracticePlayer extends AudioWorkletProcessor {
  constructor({processorOptions:{module,channels,initial}}) {
    super()
    this.transport=new Transport(module,sampleRate,channels)
    if(initial){this.transport.configure(initial);this.playing=initial.playing}
    this.lastReport=-Infinity
    this.port.onmessage=({data})=>{
      if(data.dispose){this.disposed=true;return}
      this.transport.configure(data)
      this.playing=data.playing
      this.version=data.version
      this.lastReport=-Infinity
    }
  }
  process(inputs,outputs){
    if(this.disposed)return false
    const t=this.transport
    if(this.playing)t.read(outputs[0][0],outputs[0][1],outputs[1][0])
    if(currentFrame-this.lastReport>=sampleRate/40 && (this.playing||this.lastReport<0)){
      this.port.postMessage({version:this.version,time:t.time/100/sampleRate})
      this.lastReport=currentFrame
    }
    return true
  }
}
registerProcessor('practice-player',PracticePlayer)
