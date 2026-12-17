// Same assembly code for Node and the Pages download button.
async function assemble(read){
 const script=src=>'<script>\n'+src+'\n</script>'
 const binary=async(id,path)=>'<script type="application/octet-stream" id="'+id+'">'+await read('vendor/'+path,true)+'</script>'
 const js=await read('vendor/ort.wasm.min.js')
 const payload=script(js.replace(/\/\/# sourceMappingURL=.*/g,''))+
 await binary('wasm','ort-wasm-simd.wasm')+await binary('anime','anime.onnx')+
 await binary('model','320n.onnx')+script(await read('detect.js'))+script(await read('i18n.js'))+
 '<template>'+await read('NOTICE.md')+'\n'+await read('vendor/ORT-LICENSE.txt')+'\n'+await read('LICENSE')+'</template>'
 return (await read('editor.src.html')).replace('<!--OFFLINE-->',()=>payload)
}
if(typeof module!=='undefined'){
 const fs=require('node:fs')
 assemble((file,bin)=>fs.readFileSync(file,bin?'base64':'utf8')).then(html=>{
 fs.mkdirSync('dist',{recursive:true})
 fs.writeFileSync('dist/index.html',html)
 })
}
