// NudeNet 3.4.2 320n. Model inference is local, including first launch.
let detector,activeModel
function bytes(id){
 const raw=atob($(id).textContent.trim()),out=new Uint8Array(raw.length)
 for(let i=0;i<raw.length;i++)out[i]=raw.charCodeAt(i)
 return out
}
async function initDetector(kind="model"){
 if(detector&&kind===activeModel)return detector
 if(detector){await detector.release();detector=null}
 const url=URL.createObjectURL(new Blob([bytes('wasm')],{type:'application/wasm'}))
 try{
 Object.assign(ort.env.wasm,{simd:true,numThreads:1,proxy:false,wasmPaths:{'ort-wasm-simd.wasm':url}})
 // Static weights, opset 17. ORT 1.17 accepts the IR 9 header.
 const model=bytes(kind);if(model[0]===8&&model[1]===10)model[1]=9
 detector=await ort.InferenceSession.create(model,{executionProviders:['wasm']})
 activeModel=kind;return detector
 }finally{URL.revokeObjectURL(url)}
}
function decode(tensor,crop,deep=false){
 const [ox,oy,w,h]=crop,scale=Math.max(w,h)/320
 const {data:d,dims}=tensor,n=dims[2],hits=[]
 if(dims[1]!==22||!n)throw Error('Unexpected model output')
 for(let i=0;i<n;i++){
 let cls=0
 for(let c=1;c<18;c++)if(d[(4+c)*n+i]>d[(4+cls)*n+i])cls=c
 const targets=[0,4,6,14,15]
 const winner=cls
 if(deep)cls=targets.reduce((a,b)=>d[(4+a)*n+i]>=d[(4+b)*n+i]?a:b)
 const score=d[(4+cls)*n+i],limit=$('sensitive').checked ? .15 : .20
 if(!targets.includes(cls)||!(score>=(deep?limit*.50:limit)))continue
 const x=ox+d[i]*scale,y=oy+d[n+i]*scale,a=d[2*n+i]*scale,b=d[3*n+i]*scale
 if(x>ox+w||y>oy+h||!(a>0&&b>0))continue
 const pad=Math.max(minimum(W,H)*2,.35*Math.max(a,b))
 const rect=[x-a/2-pad,y-b/2-pad,x+a/2+pad,y+b/2+pad]
 rect.weak=score<limit;rect.score=score;rect.kind='model';rect.pad=pad
 rect.indirect=cls===0||cls===15;rect.rival=!targets.includes(winner)&&d[(4+winner)*n+i]>score*1.5
 hits.push(rect)
 }
 return hits
}
function regionsFor(hits){
 const step=block(W,H,+$('power').value)
 const nx=Math.max(1,Math.floor(W/step)),ny=Math.max(1,Math.floor(H/step))
 const snap=(v,s,n,round)=>Math.floor(clamp(round(v*n/s),0,n)*s/n)
 const list=[]
 for(let [x,y,r,b] of hits){
 let l=snap(x,W,nx,Math.floor),t=snap(y,H,ny,Math.floor),u=snap(r,W,nx,Math.ceil),v=snap(b,H,ny,Math.ceil)
 if(u<=l||v<=t)continue
 for(let j=list.length-1;j>=0;j--){
 let [a,c,d,e]=list[j]
 if(l>d||u<a||t>e||v<c)continue
 l=Math.min(l,a);t=Math.min(t,c);u=Math.max(u,d);v=Math.max(v,e)
 list.splice(j,1);j=list.length
 }
 list.push([l,t,u,v])
 }
 return list
}
// 01miku YOLO26n-seg, 4 box channels, 7 classes and 32 mask coefficients.
// Keep the complete bounding rectangle so a thin missed contour stays covered.
function animeHits(tensor,crop,scale,left,top,deep=false){
 const {data:d,dims}=tensor,n=dims[2],hits=[]
 if(dims[1]!==43||!n)throw Error('Unknown illustration model output')
 const [ox,oy,w,h]=crop
 for(let i=0;i<n;i++){
 let k=0
 for(let j=1;j<7;j++)if(d[(4+j)*n+i]>d[(4+k)*n+i])k=j
 const targets=[0,2,3,6]
 const winner=k
 if(deep)k=targets.reduce((a,b)=>d[(4+a)*n+i]>=d[(4+b)*n+i]?a:b)
 const score=d[(4+k)*n+i],threshold=$("sensitive").checked ? (k===6 ? .45 : .25) : .70
 if(!targets.includes(k)||!(score>=(deep?threshold*.40:threshold)))continue
 const x=(d[i]-left)/scale,y=(d[i+n]-top)/scale,a=d[i+2*n]/scale,b=d[i+3*n]/scale
 if(!(x>=0&&x<w&&y>=0&&y<h&&a>0&&b>0))continue
 const pad=Math.max(minimum(W,H)*1.5,Math.max(a,b)*.30)
 const rect=[ox+x-a/2-pad,oy+y-b/2-pad,ox+x+a/2+pad,oy+y+b/2+pad]
 rect.weak=score<threshold;rect.score=score;rect.kind='anime';rect.pad=pad;rect.index=i
 rect.indirect=k===6;rect.rival=!targets.includes(winner)&&d[(4+winner)*n+i]>score*1.5
 hits.push(rect)
 }
 return hits
}
async function scan(session,crop,anime=false,deep=false){
 const [x,y,w,h]=crop,size=anime?640:320,s=size/Math.max(w,h),c=canvas(size,size),g=c.getContext('2d')
 const left=anime?Math.floor((size-w*s)/2):0,top=anime?Math.floor((size-h*s)/2):0
 g.fillStyle=anime?'#727272':'#000';g.fillRect(0,0,size,size);g.imageSmoothingQuality='high'
 if(crop[4]){g.translate(2*left+w*s,0);g.scale(-1,1)}
 g.drawImage(original,x,y,w,h,left,top,w*s,h*s)
 const pix=g.getImageData(0,0,size,size).data,N=size*size,input=new Float32Array(N*3)
 for(let j=0;j<3;j++)for(let i=0;i<N;i++)input[j*N+i]=pix[4*i+j]/255
 const out=await session.run({[session.inputNames[0]]:new ort.Tensor('float32',input,[1,3,size,size])},anime?session.outputNames:[session.outputNames[0]])
 const tensor=out[session.outputNames[0]]
 const hits=anime?animeHits(tensor,crop,s,left,top,deep):decode(tensor,crop,deep)
 if(crop[4])for(const rect of hits){
 const axis=2*x+w
 ;[rect[0],rect[2]]=[axis-rect[2],axis-rect[0]]
 }
 if(anime&&out[session.outputNames[1]]){
 const proto=out[session.outputNames[1]]
 // Decode only the strongest distinct boxes. Store runs, never a whole prototype tensor.
 const used=[]
 for(const r of hits.slice().sort((a,b)=>b.score-a.score)){
 if(used.length>=24||used.some(q=>overlap(r,q)>.65))continue
 used.push(r);r.shape=decodeShape(tensor,proto,r,crop,s,left,top)
 }
 }
 return hits
}
function innerBounds(r){
 if(!r.pad)return r.slice()
 const pad=r.pad
 return [r[0]+pad,r[1]+pad,r[2]-pad,r[3]-pad]
}
function decodeShape(tensor,proto,r,crop,s,left,top){
 const [,channels,h,w]=proto.dims,[ox,oy,cw,,flip]=crop
 if(channels!==32||h!==160||w!==160)return null
 const [l,t,u,v]=innerBounds(r),n=tensor.dims[2],step=4/s
 const X=a=>(flip?ox+cw-a:a-ox)/step+left/4
 const x0=clamp(Math.floor(Math.min(X(l),X(u))),0,w),x1=clamp(Math.ceil(Math.max(X(l),X(u))),0,w)
 const y0=clamp(Math.floor((t-oy)/step+top/4),0,h),y1=clamp(Math.ceil((v-oy)/step+top/4),0,h)
 const mask=new Uint8Array(w*h),coeff=new Float32Array(32)
 for(let k=0;k<32;k++)coeff[k]=tensor.data[(11+k)*n+r.index]
 for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++){
 const idx=y*w+x
 let logit=0
 for(let k=0;k<32;k++)logit+=proto.data[k*w*h+idx]*coeff[k]
 if(logit>0)mask[idx]=1
 }
 // Shrink the silhouette one prototype pixel before projecting it onto the photo.
 const runs=[]
 for(let y=y0+1;y<y1-1;y++){
 let first=-1
 for(let x=x0+1;x<x1;x++){
 const i=y*w+x
 const inside=x<x1-1&&mask[i]&&mask[i-1]&&mask[i+1]&&mask[i-w]&&mask[i+w]&&mask[i-w-1]&&mask[i+w+1]&&mask[i+w-1]&&mask[i-w+1]
 if(inside&&first<0)first=x
 if(!inside&&first>=0){
 const a=(first-left/4)*step,b=(x-left/4)*step
 const L=Math.ceil(Math.max(l,flip?ox+cw-b:ox+a)),R=Math.floor(Math.min(u,flip?ox+cw-a:ox+b))
 const T=Math.round(oy+(y-top/4)*step),B=Math.round(oy+(y+1-top/4)*step)
 if(R>L&&B>T)runs.push([L,T,R-L,B-T])
 first=-1
 }
 }
 }
 return runs.length?runs:null
}
function interiorFor(q){
 if(!q.anchor)return selectedRect(q.rect)
 const r=innerBounds(q.anchor)
 const area=r.map((v,k)=>clamp(k<2?Math.floor(v):Math.ceil(v),0,k%2?H:W))
 const [l,t,u,v]=area,shape=new Path2D()
 if(q.anchor.shape)for(const row of q.anchor.shape)shape.rect(...row)
 else shape.ellipse((l+u)/2,(t+v)/2,Math.max(0,u-l)*.40,Math.max(0,v-t)*.40,0,0,Math.PI*2)
 area.interior=shape
 return area
}
function plan(option){
 const deep=option==='deep',crops=[[0,0,W,H]]
 if(Math.max(W,H)>640||option==='both'||deep){
 const w=Math.ceil(W*.62),h=Math.ceil(H*.62)
 for(const x of [0,W-w])for(const y of [0,H-h])crops.push([x,y,w,h])
 }
 if(deep){
 crops.push([0,0,W,H,true])
 // Overlap tiles and put the central seam of the previous pass inside a tile.
 const side=Math.ceil(Math.max(W,H)*.43)
 const starts=n=>n<=side?[0]:[0,Math.round((n-side)/2),n-side]
 for(const x of starts(W))for(const y of starts(H))
 crops.push([x,y,Math.min(W,side),Math.min(H,side)])
 }
 return (deep||option==='both'?['anime','model']:[option]).flatMap(kind=>
 crops.map(crop=>({kind,crop})))
}
function overlap(a,b){
 const w=Math.max(0,Math.min(a[2],b[2])-Math.max(a[0],b[0]))
 const h=Math.max(0,Math.min(a[3],b[3])-Math.max(a[1],b[1]))
 const area=r=>(r[2]-r[0])*(r[3]-r[1])
 return w*h/(area(a)+area(b)-w*h)
}
function evidence(rects,pass){
 // Nearby anchors in one forward pass are not independent evidence.
 const keep=[]
 for(const r of rects.sort((a,b)=>b.score-a.score)){
 if(r.weak&&keep.some(q=>overlap(r,q)>.65))continue
 r.pass=pass;keep.push(r)
 }
 return keep
}
// A repeated anchor is not a second model. Only count compatible spatial evidence.
function qualifies(anchor,hits){
 const peers=hits.filter(r=>!r.rival&&overlap(anchor,r)>.28)
 const direct=peers.filter(r=>!r.indirect)
 const reliable=direct.filter(r=>!r.weak)
 const passes=rows=>new Set(rows.map(r=>r.pass)).size
 if(direct.some(r=>r.score>=.72))return true
 // Both networks concur, even if one only sees a faint outline.
 if(new Set(direct.map(r=>r.kind)).size>1)return true
 if(reliable.length&&peers.some(r=>r.kind!==reliable[0].kind&&!r.weak))return true
 if(passes(reliable.filter(r=>!r.focused))>=3)return true
 // A lone model can rescue small or partially visible targets.
 const small=Math.max(anchor[2]-anchor[0],anchor[3]-anchor[1])<.18*Math.max(W,H)
 const mirrored=reliable.some(r=>r.flip)&&reliable.some(r=>!r.flip)
 if(passes(reliable)>=2&&(small||mirrored))return true
 if(small&&reliable.length&&passes(direct)>=3)return true
 // Indirect cues alone (clothing outlines, surrounding hair) need stronger evidence.
 return peers.some(r=>r.indirect&&r.score>=.85)&&passes(peers.filter(r=>!r.weak))>=2
}
async function verifyLocal(hits,deep,button,stop){
 const candidates=proposals(hits,deep,true).filter(q=>q.anchor&&!q.auto)
 // Bound additional work on phones. Inspect doubtful locations in both models.
 const crops=[]
 for(const {rect:[x,y,r,b]} of candidates){
 const side=Math.max(80,Math.ceil(2.15*Math.max(r-x,b-y)))
 const w=Math.min(side,W),h=Math.min(side,H)
 const l=clamp(Math.round((x+r-w)/2),0,W-w),t=clamp(Math.round((y+b-h)/2),0,H-h)
 if(w===W&&h===H||crops.some(c=>overlap([l,t,l+w,t+h],[c[0],c[1],c[0]+c[2],c[1]+c[3]])>.75))continue
 crops.push([l,t,w,h])
 if(crops.length===6)break
 }
 if(!crops.length)return
 let index=0
 for(const kind of ['model','anime']){
 if(stop())return
 const session=await initDetector(kind)
 for(const crop of crops){
 button.textContent='复查 '+(++index)+'/'+(2*crops.length)
 await new Promise(resolve=>setTimeout(resolve,20))
 if(stop())return
 const found=await scan(session,[...crop,true],kind==='anime',true)
 for(const r of evidence(found,100+index)){
 if(candidates.some(q=>overlap(q.anchor,r)>.28)){r.focused=true;r.flip=true;hits.push(r)}
 }
 }
 }
}
let scanning=false,cancelled=false
$('auto').onclick=()=>runDetection(false)
$('preview').onclick=()=>runDetection(true)
async function runDetection(preview){
 const id=revision,button=$(preview?'preview':'auto'),other=$(preview?'auto':'preview'),result=$('result'),black=$('choice').selectedIndex===1
 if(review)return
 if(scanning){cancelled=true;button.textContent='正在取消';return}
 scanning=true;cancelled=false;other.disabled=true
 $('profile').disabled=$('choice').disabled=$('sensitive').disabled=true
 button.textContent='取消扫描'
 result.textContent='本地扫描中，再点一次可取消'
 try{
 const option=$('profile').value,deep=option==='deep',jobs=plan(option),hits=[]
 let progress=0
 for(const {kind,crop} of jobs){
 if(cancelled||id!==revision)return
 button.textContent='取消 '+(++progress)+'/'+jobs.length
 await new Promise(resolve=>setTimeout(resolve,20))
 if(cancelled||id!==revision)return
 const session=await initDetector(kind)
 if(cancelled||id!==revision)return
 const found=await scan(session,crop,kind==='anime',deep)
 for(const r of found)r.flip=!!crop[4]
 hits.push(...evidence(found,progress))
 }
 if(cancelled||id!==revision)return
 if(!preview&&!$('sensitive').checked&&(deep||option==='both')){
 await verifyLocal(hits,deep,button,()=>cancelled||id!==revision)
 if(cancelled||id!==revision)return
 }
 if(preview)beginReview(hits,deep)
 else{
 const items=proposals(hits,deep,true)
 const areas=items.filter(q=>q.auto).map(interiorFor).filter(a=>a&&a[2]>a[0]&&a[3]>a[1])
 if(areas.length){
 $('effects').children[black?5:0].click()
 reset();apply(false,false,areas)
 }
 const pending=items.filter(q=>!q.auto&&!q.parents)
 result.textContent=areas.length?'已自动打码 '+areas.length+' 处':pending.length?'未自动打码':'未检出，请手动复核'
 if(pending.length){
 const btn=document.createElement('button')
 btn.textContent='查看待核区 '+pending.length
 btn.style.cssText='display:inline-flex;margin-left:8px;padding:3px 8px;color:#ffd183;font-size:12px'
 btn.onclick=()=>{if(id===revision&&!scanning)beginReview([],false,pending.map(q=>({...q,on:false,label:'待核'})))}
 result.appendChild(btn)
 }else if(areas.length)result.textContent+=' · 请复核结合及插入位置'
 }
 return !preview && past.length>0
 }catch(err){console.error(err);if(id===revision)result.textContent='本地识别失败，请手动遮罩或更新浏览器。'}
 finally{
 if(cancelled&&id===revision)result.textContent='已取消，本次扫描未改图'
 scanning=false
 $('profile').disabled=$('choice').disabled=$('sensitive').disabled=false
 other.disabled=false;button.textContent=preview?'识别预览':'自动打码'
 }
}

// Retain low-score locations for review, counting distinct passes only.
function proposals(hits,deep,automatic=false){
 const groups=[]
 for(const r of hits.sort((a,b)=>b.score-a.score)){
 const g=groups.find(q=>overlap(q.anchor,r)>.53)
 if(!g){groups.push({anchor:r,rect:r.slice(),passes:new Set([r.pass]),strong:!r.weak});continue}
 g.passes.add(r.pass);g.strong||=!r.weak
 g.rect=g.rect.map((x,i)=>i<2?Math.min(x,r[i]):Math.max(x,r[i]))
 }
 const items=[]
 for(const g of groups){
 if(!regionsFor([g.rect]).length)continue
 const support=g.passes.size
 const on=g.anchor.score>=.72||(g.strong&&support>=4)||(!deep&&support>=2)
 const single=['anime','model'].includes($('profile').value)
 // High recall keeps every v2.3 candidate, including corroborated weak signals.
 const legacy=g.strong||support>=2||hits.some(r=>r.pass!==g.anchor.pass&&overlap(r,g.anchor)>.22)
 const auto=automatic&&(($('sensitive').checked&&legacy)||qualifies(g.anchor,hits)||(single&&g.strong&&!g.anchor.indirect&&!g.anchor.rival))
 const anchor=g.anchor.shape?g.anchor:hits.find(q=>q.shape&&overlap(q,g.anchor)>.65)||g.anchor
 const bounds=innerBounds(anchor)
 if(bounds[2]<=0||bounds[3]<=0||bounds[0]>=W||bounds[1]>=H)continue
 items.push({anchor,rect:bounds,on,auto,label:on?'建议':'待核'})
 }
 // Never mask a guessed gap outside of a confirmed region.
 return items
}
const choiceHome=$('choice').parentNode
function beginReview(hits,deep,ready=null){
 $('result').textContent='请复核轮廓、结合及插入位置';reset();drag=null;panReview=false;review=ready||proposals(hits,deep)
 $('tip').hidden=true
 for(const id of ['save','share','open','localFiles','undo','redo','compare'])$(id).disabled=true
 $('actions').prepend($('choice'));$('review').hidden=false
 document.body.classList.add('review');$('review').parentNode.scrollTop=0
 $('move').classList.remove('on');stage.style.cursor='crosshair'
 refreshReview();layout()
}
function endReview(){
 reset();review=drag=null;panReview=false;$('boxes').replaceChildren();$('chips').replaceChildren()
 document.body.classList.remove('review');$('review').hidden=true;choiceHome.insertBefore($('choice'),choiceHome.lastElementChild)
 for(const id of ['save','share','open','localFiles','compare'])$(id).disabled=false
 $('power').disabled=effect===5;stage.style.cursor=mode===3?'grab':'crosshair'
 historyUI();layout()
}
function selectedRect(r){
 if($('choice').selectedIndex===0)return regionsFor([r])[0]
 return r.map((v,k)=>clamp(k<2?Math.floor(v):Math.ceil(v),0,k%2?H:W))
}
function drawBoxes(draft){
 const layer=$('boxes');layer.replaceChildren()
 pen.clearRect(0,0,W,H);pen.save();pen.globalAlpha=.5;pen.fillStyle='#56eac4'
 for(const q of review)if(q.on&&q.bounds?.interior)pen.fill(q.bounds.interior)
 pen.restore()
 function draw(r,label,on){
 if(!r)return
 const [x,y,u,v]=r,b=document.createElement('div'),tag=document.createElement('span');if(r.interior)b.style.background='transparent'
 b.className=on?'box':'box off'
 Object.assign(b.style,{left:100*x/W+'%',top:100*y/H+'%',width:100*(u-x)/W+'%',height:100*(v-y)/H+'%'})
 tag.textContent=label;b.appendChild(tag);layer.appendChild(b)
 }
 review.forEach((q,i)=>draw(q.bounds,i+1,q.on))
 if(draft)draw(selectedRect(draft),'+',true)
}
function refreshReview(){
 const chips=$('chips'),pos=chips.scrollLeft
 chips.replaceChildren()
 let total=0
 review.forEach((q,i)=>{
 q.bounds=interiorFor(q);if(q.on)total++
 const btn=document.createElement('button')
 btn.textContent=(q.on?'✓ ':'')+(i+1)+' '+q.label;btn.classList.toggle('on',q.on)
 btn.setAttribute('aria-pressed',q.on);btn.onclick=()=>toggleRegion(i);chips.appendChild(btn)
 })
 chips.scrollLeft=pos
 $('count').textContent=review.length?'已选 '+total+' / '+review.length:'未检出，可拖动补选'
 $('commit').disabled=!total;$('power').disabled=$('choice').selectedIndex===1
 drawBoxes()
}
function toggleRegion(i){
 review[i].on=!review[i].on
 if(!review[i].on)for(const q of review)if(q.parents?.includes(i))q.on=false
 refreshReview()
}
function draftRect(e){
 const [x,y]=point(e),[a,b]=drag
 return [Math.max(0,Math.min(a,x)),Math.max(0,Math.min(b,y)),Math.min(W,Math.max(a,x)),Math.min(H,Math.max(b,y))]
}
function finishBox(e){
 if(!drag)return
 const rect=draftRect(e),[a,b]=drag;drag=null
 const w=rect[2]-rect[0],h=rect[3]-rect[1]
 if(Math.max(w,h)*ratio<6||!w||!h){
 let best=-1,area=Infinity
 review.forEach(({bounds:[x,y,r,t]},i)=>{
 if(a>=x&&a<=r&&b>=y&&b<=t&&(r-x)*(t-y)<=area){best=i;area=(r-x)*(t-y)}
 })
 if(best>=0)toggleRegion(best);else drawBoxes()
 }else{
 review.push({rect,on:true,label:'补选'});refreshReview();$('chips').scrollLeft=$('chips').scrollWidth
 }
}
$('power').addEventListener('input',()=>{if(review)refreshReview()})
$('choice').onchange=()=>{if(review)refreshReview()}
$('move').onclick=()=>{panReview=!panReview;$('move').classList.toggle('on',panReview);stage.style.cursor=panReview?'grab':'crosshair'}
for(const id of ['pick','none'])$(id).onclick=()=>{review.forEach(q=>q.on=id==='pick');refreshReview()}
$('discard').onclick=()=>{endReview();$('result').textContent='已退出预览，图片未修改'}
$('commit').onclick=()=>{
 const regions=review.filter(q=>q.on).map(q=>q.bounds)
 if(!regions.length)return
 $('effects').children[$('choice').selectedIndex===1?5:0].click()
 reset();apply(false,false,regions);endReview()
 $('result').textContent='已打码 '+regions.length+' 个选区，可撤销'
}


