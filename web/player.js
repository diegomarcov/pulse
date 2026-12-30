const $ = id => document.getElementById(id)
const wave = $('wave'), pen = wave.getContext('2d')
let song,ctx,node,peaks,loading=0,version=0,playing=false,time=0
let a=0,b=2
function clock(t){
  const cs=Math.round(t*100)
  return Math.floor(cs/6000)+':'+(cs%6000/100).toFixed(2).padStart(5,'0')
}
const module=WebAssembly.compileStreaming(fetch('./engine.wasm'))
function context(){
  if(!ctx)ctx=new AudioContext()
  return ctx
}
function draw(){
  if(!song) return
  const w=wave.width,h=wave.height,x=t=>t/song.duration*w
  pen.fillStyle='#111518'
  pen.fillRect(0,0,w,h)
  pen.fillStyle='#443726'
  pen.fillRect(x(a),0,x(b-a),h)
  for(let i=0;i<w;i+=3){
    pen.fillStyle=i>=x(a)&&i<x(b)?'#ffc16b':'#798893'
    const size=Math.max(2,peaks[i]*h)
    pen.fillRect(i,(h-size)/2,2,size)
  }

  pen.fillStyle='white'
  pen.fillRect(x(time),0,3,h)
  $('now').textContent=clock(time)
}
function update(seek){
  const speed=+$('speed').value
  const bpm=Math.min(300,Math.max(30,Math.round(+$('bpm').value)))
  $('bpm').value=bpm
  $('percent').textContent=speed+'%'
  $('actual').textContent='→ '+ +(bpm*speed/100).toFixed(1)
  $('play').textContent=playing?'Ⅱ Pause':'▶ Play'
  if(!song)return
  $('a').value=+a.toFixed(5)
  $('b').value=+b.toFixed(5)
  if(seek!==undefined)time=seek
  const whole=a===0&&b===song.duration
  $('status').textContent=(whole?'Full song':'A/B loop')+' · '+clock((b-a)*100/speed)+' at '+speed+'%'
  const frame=t=>Math.round(t*song.sampleRate)
  node?.port.postMessage({a:frame(a),b:frame(b),speed,bpm,playing,version:++version,
    frame:seek===undefined?undefined:frame(time),level:$('click').checked?$('level').value/100:0})
  draw()
}
function reset(){
  a=0
  b=song.duration
  update()
}
function error(message){$('status').textContent=message}
function load(buffer,title){
  if(buffer.duration<.1)return error('Choose a longer recording.')
  playing=false
  node?.port.postMessage({dispose:true})
  node?.disconnect()
  node=null
  time=0
  $('play').disabled=false
  song={buffer,duration:buffer.duration,sampleRate:buffer.sampleRate}
  $('title').textContent=title
  $('duration').textContent=clock(song.duration)
  wave.width=1200
  wave.height=200
  const pcm=buffer.getChannelData(0)
  peaks=new Float32Array(wave.width)
  for(let i=0;i<pcm.length;i++){
    const bin=Math.floor(i*peaks.length/pcm.length)
    peaks[bin]=Math.max(peaks[bin],Math.abs(pcm[i]))
  }
  reset()
}
function demo(){
  loading++
  const buf=new AudioBuffer({numberOfChannels:1,length:context().sampleRate*2,sampleRate:ctx.sampleRate})
  const samples=buf.getChannelData(0)
  for(let i=0;i<samples.length;i++){
    const t=(i/ctx.sampleRate)%.25, f=[110,165,220,330,293.66,220,165,146.83][Math.floor(4*i/ctx.sampleRate)]
    const phase=2*Math.PI*f*t
    samples[i]=.45*Math.exp(-10*t)*(Math.sin(phase)+.35*Math.sin(2*phase)+.2*Math.sin(3*phase))
  }
  $('bpm').value=120
  load(buf,'Demo · A minor')
}
$('demo').onclick=demo
$('open').onclick=()=>$('file').click()
$('file').onchange=async e=>{
  const file=e.target.files[0]
  if(!file)return
  e.target.value=''
  const id=++loading
  playing=false
  update()
  error('Decoding…')
  try{
    const audio=await ctx.decodeAudioData(await file.arrayBuffer())
    if(id===loading)load(audio,file.name)
  }catch{if(id===loading)error('Unable to decode this file. Try WAV or MP3.')}
}
let ready
$('play').onclick=async()=>{
  const current=song
  $('play').disabled=true
  try{
    await context().resume()
    ready??=ctx.audioWorklet.addModule('./worklet.js')
    const [compiled]=await Promise.all([module,ready])
    if(current!==song)return
    if(!node){
      const {buffer}=song
      const channels=Array.from({length:Math.min(2,buffer.numberOfChannels)},(_,i)=>buffer.getChannelData(i))
      node=new AudioWorkletNode(ctx,'practice-player',{numberOfInputs:0,numberOfOutputs:2,
        outputChannelCount:[2,1],processorOptions:{module:compiled,channels}})
      node.connect(ctx.destination,0)
      node.connect(ctx.destination,1)
      // The worklet owns its structured clone of the PCM from here on.
      song.buffer=null
      node.onprocessorerror=()=>error('Audio engine stopped. Reopen the recording.')
      node.port.onmessage=({data})=>{
        if(data.version!==version)return
        time=data.time
        draw()
      }
      playing=true
      update(time)
    }else{
      playing=!playing
      update()
    }
  }catch(e){error(e.message)}
  finally{$('play').disabled=false}
}
$('restart').onclick=()=>update(a)
$('reset').onclick=reset
$('setA').onclick=()=>{
  a=Math.min(b-.1,time)
  update()
}
$('setB').onclick=()=>{
  b=Math.min(song.duration,Math.max(a+.1,time))
  update(a)
}
$('a').onchange=()=>{
  a=Math.max(0,Math.min(b-.1,+$('a').value))
  update(time<a?a:undefined)
}
$('b').onchange=()=>{
  b=Math.min(song.duration,Math.max(a+.1,+$('b').value))
  update(time>=b?a:undefined)
}
wave.onclick=e=>{
  const target=e.offsetX/wave.clientWidth*song.duration
  if(target<a||target>=b){a=0;b=song.duration}
  update(target)
}
$('bpm').onchange=()=>update()
$('speed').oninput=()=>update()
for(const [id,d] of [['minus',-5],['plus',5]])$(id).onclick=()=>{
  $('speed').value=+$('speed').value+d
  update()
}
$('click').onchange=$('level').oninput=()=>update()
demo()
