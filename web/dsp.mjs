// Source time is an integer in hundredths of a sample. Advancing by the
// speed percentage avoids floating point drift across render quanta.
export class Transport {
  constructor(module, rate, channels) {
    this.rate=rate
    this.channels=channels
    this.a=0
    this.b=channels[0].length
    this.speed=100
    this.bpm=120
    this.level=0
    this.h=Math.floor(rate/50)
    const e=this.e=new WebAssembly.Instance(module).exports
    e.__wasm_call_ctors?.()
    const ptr=this.ptr=e.blood_alloc(this.h*12*4,16)>>>0
    if(!ptr) throw Error('Audio workspace allocation failed')
    this.src=new Float32Array(e.memory.buffer,ptr,this.h*6)
    this.dst=new Float32Array(e.memory.buffer,ptr+this.h*24,this.h*4)
    this.clicks=new Float32Array(e.memory.buffer,ptr+this.h*40,this.h*2)
    e.click_track(this.clicks.byteOffset,this.clicks.length,rate)
    this.seek(0)
  }
  seek(frame) {
    this.time=frame*100
    this.remaining=0
    this.fresh=true
    this.clickIndex=this.h*2
  }
  configure({a,b,speed,bpm,level,frame}) {
    this.a=a
    this.b=b
    this.pendingSpeed=speed
    this.bpm=bpm
    this.level=level
    if(frame!==undefined) this.seek(frame)
    if(this.time<a*100 || this.time>=b*100) this.seek(a)
  }
  grain() {
    const {h,src,dst,channels,a,b}=this
    const frame=Math.floor(this.time/100)
    const mode=this.fresh?0:this.pendingSpeed===100?1:2
    this.speed=this.pendingSpeed
    const center=this.speed===100?frame:Math.min(frame,b-2*h)
    const target=this.speed===100?0:Math.min(h>>1,center-a)
    const start=center-target
    const count=Math.min(3*h,b-start)
    for(let ch=0;ch<2;ch++){
      const data=channels[ch]||channels[0]
      const base=ch*3*h
      for(let j=0;j<count;j++)src[base+j]=data[start+j]
      if(count<3*h)src.fill(0,base+count,base+3*h)
    }
    this.e.stretch(this.ptr,src.length,dst.byteOffset,dst.length,target,mode)
    this.fresh=false
    this.remaining=h
  }
  read(left,right,click) {
    let i=0
    while(i<left.length){
      if(!this.remaining)this.grain()
      const {h,time,speed,dst}=this
      const end=Math.min(this.remaining,left.length-i,Math.ceil((this.b*100-time)/speed))
      // Find the next beat from the absolute source position, including
      // fractional frame rounding. Tempo changes never move the music.
      const relative=time-this.a*100
      const interval=this.rate*6000/this.bpm
      const beat=Math.floor((relative-speed/2)/interval)+1
      const next=Math.round((beat*interval-relative)/speed)
      let j=h-this.remaining
      for(let k=0;k<end;k++,i++,j++){
        if(k===next)this.clickIndex=beat%4?h:0
        const idx=this.clickIndex
        click[i]=idx<2*h?this.clicks[idx]*this.level:0
        if(idx<2*h)this.clickIndex=(idx===h-1)?2*h:idx+1
        const edge=Math.min(relative+k*speed,(this.b-this.a)*100-relative-(k+1)*speed)
        const gain=Math.max(0,Math.min(1,edge/(this.rate*.2)))
        left[i]=dst[j]*gain
        right[i]=dst[2*h+j]*gain
      }
      this.remaining-=end
      this.time+=end*speed
      if(this.time>=this.b*100)this.seek(this.a)
    }
  }
}
