import {fingerprint,mergeStudy,storage,us} from './study.mjs'
let items=[], zoom=1, view=0, dragging=false, offlineFile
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
  const w=wave.width,h=wave.height,span=song.duration/zoom,x=t=>(t-view)/span*w
  if(!dragging && (time<view || time>=view+span)) center()
  $('zoom').textContent=zoom+'×'
  $('out').disabled=zoom===1
  $('in').disabled=zoom===64
  pen.fillStyle='#111518'
  pen.fillRect(0,0,w,h)
  pen.fillStyle='#443726'
  pen.fillRect(x(a),0,x(b-a),h)
  for(let i=0;i<w;i+=3){
    pen.fillStyle=i>=x(a)&&i<x(b)?'#ffc16b':'#798893'
    const bin=Math.floor((view+i/w*span)/song.duration*peaks.length)
    let peak=0
    const limit=Math.min(peaks.length,bin+Math.ceil(3*peaks.length/w/zoom))
    for(let n=bin;n<limit;n++)peak=Math.max(peak,peaks[n])
    const size=Math.max(2,peak*h)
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
  persist()
}
function reset(){
  a=0
  b=song.duration
  update()
}
function error(message){$('status').textContent=message}
function load(buffer,title,key,file,saved){
  if(buffer.duration<.1)return error('Choose a longer recording.')
  playing=false
  node?.port.postMessage({dispose:true})
  node?.disconnect()
  node=null
  time=0
  $('play').disabled=false
  song={buffer,duration:buffer.duration,sampleRate:buffer.sampleRate,key,file}
  zoom=1
  view=0
  items=saved?.items||[]
  $('name').value=''
  message('')
  list()
  storageButtons()
  $('title').textContent=title
  $('duration').textContent=clock(song.duration)
  wave.width=1200
  wave.height=200
  const pcm=buffer.getChannelData(0)
  peaks=new Float32Array(wave.width*64)
  for(let i=0;i<pcm.length;i++){
    const bin=Math.floor(i*peaks.length/pcm.length)
    peaks[bin]=Math.max(peaks[bin],Math.abs(pcm[i]))
  }
  restore(saved?.session || {start:0,end:us(song.duration),speed:75,bpm:120,click:true,level:30},true)
}
async function demo(){
  const id=++loading
  const buf=new AudioBuffer({numberOfChannels:1,length:context().sampleRate*2,sampleRate:ctx.sampleRate})
  const samples=buf.getChannelData(0)
  for(let i=0;i<samples.length;i++){
    const t=(i/ctx.sampleRate)%.25, f=[110,165,220,330,293.66,220,165,146.83][Math.floor(4*i/ctx.sampleRate)]
    const phase=2*Math.PI*f*t
    samples[i]=.45*Math.exp(-10*t)*(Math.sin(phase)+.35*Math.sin(2*phase)+.2*Math.sin(3*phase))
  }
  const saved=await storage('studies','demo-v1').catch(()=>null)
  if(id===loading)load(buf,'Demo · A minor','demo-v1',null,saved)
}
$('demo').onclick=demo
$('open').onclick=()=>$('file').click()
$('file').onchange=async e=>{
  const file=e.target.files[0]
  if(!file)return
  e.target.value=''
  openAudio(file)
}
async function openAudio(file){
  const id=++loading
  playing=false
  update()
  error('Decoding…')
  try{
    const bytes=await file.arrayBuffer()
    const key=await fingerprint(bytes)
    const [audio,saved]=await Promise.all([context().decodeAudioData(bytes),storage('studies',key).catch(()=>null)])
    if(id===loading)load(audio,file.name,key,file,saved)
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
function center(){
  const span=song.duration/zoom
  view=Math.max(0,Math.min(song.duration-span,time-span/2))
}
for(const [id,factor] of [['in',2],['out',.5]])$(id).onclick=()=>{
  zoom*=factor
  center()
  draw()
}
function seek(target){
  if(target<a||target>=b){a=0;b=song.duration}
  update(Math.max(0,Math.min(target,song.duration-1/song.sampleRate)))
}
function scrub(e){
  const rect=wave.getBoundingClientRect()
  seek(view+Math.max(0,Math.min(1,(e.clientX-rect.left)/rect.width))*song.duration/zoom)
}
wave.onpointerdown=e=>{
  dragging=true
  wave.setPointerCapture(e.pointerId)
  scrub(e)
}
wave.onpointermove=e=>{if(dragging)scrub(e)}
wave.onlostpointercapture=()=>{dragging=false}
$('bpm').onchange=()=>update()
$('speed').oninput=()=>update()
for(const [id,d] of [['minus',-5],['plus',5]])$(id).onclick=()=>{
  $('speed').value=+$('speed').value+d
  update()
}
$('click').onchange=$('level').oninput=()=>update()
function message(text){$('message').textContent=text}
function snapshot(){
  return {start:us(a),end:us(b),speed:+$('speed').value,bpm:+$('bpm').value,
    click:$('click').checked,level:+$('level').value}
}
function persist(){
  const {key}=song
  storage('studies',key,{items,session:snapshot()}).catch(()=>{
    if(song.key===key)message('Local save failed. Export your study to keep a copy.')
  })
}
function restore(entry,settings){
  b=Math.min(song.duration,entry.end/1e6)
  if(song.duration-b<.00005)b=song.duration
  a=Math.max(0,Math.min(b-.1,entry.start/1e6))
  if(settings){
    for(const id of ['speed','bpm','level'])$(id).value=entry[id]
    $('click').checked=entry.click
  }
  update(a)
}
function list(){
  $('items').replaceChildren()
  $('export').disabled=!items.length
  for(const entry of items){
    const row=document.createElement('div')
    row.className='row'
    const recall=document.createElement('button')
    recall.className='recall'
    recall.textContent=entry.name
    const details=document.createElement('small')
    details.textContent=(entry.kind==='loop'?'Loop · '+entry.speed+'%':'Section')+
      ' · '+clock(entry.start/1e6)+' – '+clock(entry.end/1e6)
    recall.append(details)
    recall.onclick=()=>restore(entry,entry.kind==='loop')
    const remove=document.createElement('button')
    remove.textContent='Delete'
    remove.onclick=()=>{
      if(!confirm('Delete “'+entry.name+'”?'))return
      items=items.filter(x=>x.id!==entry.id)
      list()
      persist()
    }
    row.append(recall,remove)
    $('items').append(row)
  }
}
$('save').onsubmit=e=>{
  e.preventDefault()
  const name=$('name').value.trim()
  if(!name)return message('Enter a name.')
  items=[...items,{...snapshot(),id:crypto.randomUUID(),kind:$('kind').value,name}]
  $('name').value=''
  message('')
  list()
  persist()
}
$('export').onclick=()=>{
  const data=JSON.stringify({version:1,recording:song.key,items},null,2)
  const link=document.createElement('a')
  link.href=URL.createObjectURL(new Blob([data],{type:'application/json'}))
  link.download=$('title').textContent+'.pulse.json'
  link.click()
  setTimeout(()=>URL.revokeObjectURL(link.href),30000)
}
$('import').onclick=()=>$('json').click()
$('json').onchange=async e=>{
  const file=e.target.files[0],current=song
  if(!file)return
  e.target.value=''
  try{
    if(file.size>5e6)throw Error('Study file is too large.')
    const doc=JSON.parse(await file.text())
    if(current!==song)return
    const count=items.length
    items=mergeStudy(doc,song.key,us(song.duration),items)
    list()
    message('Added '+(items.length-count)+' entries.')
    persist()
  }catch(err){message(err instanceof SyntaxError?'Invalid JSON file.':err.message)}
}
function storageButtons(){
  $('keep').hidden=!song.file || song.file===offlineFile
  $('reopen').hidden=!offlineFile || song.file===offlineFile
  $('forget').hidden=!offlineFile
  $('reopen').textContent='Open '+(offlineFile?.name||'')
}
async function remember(file){
  try{
    await storage('audio','last',file)
    offlineFile=file
    storageButtons()
    message(file?'One recording saved on this device.':'Offline audio removed. Studies are unchanged.')
  }catch{message('Could not update offline audio. Check available storage.')}
}
$('keep').onclick=()=>{
  if(!offlineFile||confirm('Replace the offline copy of '+offlineFile.name+'?'))remember(song.file)
}
$('forget').onclick=()=>remember(null)
$('reopen').onclick=()=>openAudio(offlineFile)
document.addEventListener('dragover',e=>e.preventDefault())
document.addEventListener('drop',e=>{
  e.preventDefault()
  const file=e.dataTransfer.files[0]
  if(file)openAudio(file)
})
document.addEventListener('keydown',e=>{
  if(!song||e.ctrlKey||e.metaKey||e.altKey||e.target.matches('input,select,textarea'))return
  const key=e.key.toLowerCase()
  if(key===" "&&e.target.matches("button:focus-visible"))return
  if(key===' ')$('play').click()
  else if(key==='a')$('setA').click()
  else if(key==='b')$('setB').click()
  else if(key==='arrowleft'||key==='arrowright')seek(time+(key==='arrowleft'?-5:5))
  else return
  e.preventDefault()
})
demo()
storage('audio','last').then(file=>{offlineFile=file;storageButtons()}).catch(()=>{})
if('serviceWorker' in navigator){
  navigator.serviceWorker.register('./sw.js').then(()=>navigator.serviceWorker.ready)
    .then(()=>$('offline').textContent='Player available offline')
    .catch(()=>$('offline').textContent='Offline launch unavailable')
}
