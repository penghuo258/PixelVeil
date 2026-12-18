// Translate text nodes only. Never read the photo, file name or embedded model data.
const phrases=`本地文件|Local files|端末のファイル
相册|Photos|写真
撤销|Undo|元に戻す
重做|Redo|やり直す
打开|Open|開く
保存并分享|Save and share|保存して共有
导出|Export|保存
完全离线|Offline|オフライン
缩小|Zoom out|縮小
放大|Zoom in|拡大
适应窗口|Fit to window|全体表示
按住对比|Hold to compare|長押しで比較
复核选区|Review regions|範囲を確認
实线将打码，虚线待确认。点框或编号切换，拖动补选。请复核结合及插入位置。|Solid boxes will be masked. Tap a box or number to toggle it. Drag to add a region. Check contact points.|実線は処理対象、破線は未選択です。枠や番号をタップして切り替え、ドラッグして追加します。接触部分も確認してください。
全不选|None|全解除
全选应用|Apply to image|全体に適用
全选|All|全選択
移动|Pan|移動
取消扫描|Cancel scan|中止
取消|Cancel|取消
一键打码|Apply|適用
识别模型|Detector|検出方法
防漏扫|Deep|精密
二次元|Anime|イラスト
双模型|Dual|併用
通用|General|汎用
自动遮罩方式|Mask style|マスクの種類
黑色遮挡|Black|黒塗り
高灵敏度|High recall|高感度
自动打码|Auto mask|自動処理
识别预览|Preview|プレビュー
请复核根源轮廓、结合及插入位置。|Check outlines and contact points before export.|保存前に輪郭や接触部分を確認してください。
请复核轮廓、结合及插入位置|Check outlines and contact points|輪郭と接触部分を確認
遮罩效果|Effects|効果
选择后在图上涂抹|Choose an effect, then draw|効果を選んで描画
区域选择|Selection|範囲選択
笔刷大小|Brush size|ブラシサイズ
效果强度|Strength|強さ
清除全部|Clear all|すべて消去
单格|Cell|ブロック
起 · 原图下限|· minimum|以上 · 最小
画笔|Brush|ブラシ
矩形|Box|矩形
橡皮擦|Eraser|消しゴム
马赛克|Mosaic|モザイク
模糊|Blur|ぼかし
色调分离|Posterize|階調化
交叉线条|Hatch|斜線
素描|Sketch|スケッチ
处理失败，请尝试较小的图片|Try a smaller image.|より小さい画像でお試しください。
图片超过原尺寸处理上限，未导入|Image too large to edit at full resolution.|原寸で処理できる上限を超えています。
示例|Sample|見本
在示例上拖动试用，或打开本地图片|Draw on the sample or open a photo|見本に描くか、画像を開いてください
请先完成或取消复核|Finish or cancel review first.|先に確認を終了してください。
打开新图片会清除当前编辑，继续吗？|Discard edits and open a new image?|編集内容を破棄して別の画像を開きますか？
请选择 64 MB 以内的位图|Choose a raster image up to 64 MB.|64 MB 以下の画像を選択してください。
无法读取，请尝试 PNG 或 JPEG 图片|Cannot read image. Try PNG or JPEG.|PNG または JPEG をお試しください。
保存失败，请重试|Save failed. Try again.|保存に失敗しました。
导出失败|Export failed|保存失敗
分享不可用，请使用导出|Sharing unavailable. Use Export.|共有できません。保存してください。
复查|Check|再確認
正在取消|Stopping|中止中
本地扫描中，再点一次可取消|Scanning locally. Tap again to stop.|端末で処理中。再度タップで中止。
已自动打码|Auto masked|自動処理済み
未自动打码|No auto masks|自動処理なし
未检出，请手动复核|No matches. Check manually.|検出なし。手動で確認してください。
查看待核区|Review|要確認
待核|Check|要確認
请复核结合及插入位置|Check contact points|接触部分を確認
本地识别失败，请手动遮罩或更新浏览器。|Scan failed. Mask manually or update your browser.|検出できません。手動で処理するかブラウザを更新してください。
已取消，本次扫描未改图|Scan cancelled. Image unchanged.|中止しました。画像は変更されていません。
建议|Suggested|推奨
间隙|Gap|隙間
已选|Selected|選択済み
未检出，可拖动补选|Drag to select|ドラッグで追加
补选|Added|追加
已退出预览，图片未修改|Preview closed. Image unchanged.|プレビュー終了。画像は変更されていません。
已打码|Masked|処理済み
个选区，可撤销|regions · Undo available|か所 · 元に戻せます
处|regions|か所`.split('\n').map(row=>row.split('|')).sort((a,b)=>b[0].length-a[0].length)
const originals=new WeakMap(),languages=['zh','en','ja'],langBox=document.getElementById('language')
function tr(text){
 if(!text||!/[\u4e00-\u9fff]/.test(text)||langBox.value==='zh')return text
 const col=languages.indexOf(langBox.value)
 for(const row of phrases)text=text.split(row[0]).join(row[col])
 return text
}
function translate(root){
 if(root.nodeType===3){
 const old=originals.get(root),raw=old&&old.value===root.data?old.raw:root.data
 const value=tr(raw);originals.set(root,{raw,value})
 if(value!==root.data)root.data=value
 return
 }
 if(root.nodeType!==1||/^(SCRIPT|STYLE|TEMPLATE)$/.test(root.tagName))return
 for(const a of ['title','aria-label'])if(root.hasAttribute(a)){
 const key='data-zh-'+a
 if(!root.hasAttribute(key))root.setAttribute(key,root.getAttribute(a))
 root.setAttribute(a,tr(root.getAttribute(key)))
 }
 for(const child of root.childNodes)translate(child)
}
function setLanguage(){
 document.documentElement.lang=langBox.value
 translate(document.body)
 try{localStorage.setItem('pixelveil-lang',langBox.value)}catch{}
 if(window.Android&&Android.language)Android.language(langBox.value)
}
let preferred=navigator.language.slice(0,2)
try{preferred=localStorage.getItem('pixelveil-lang')||preferred}catch{}
langBox.value=languages.includes(preferred)?preferred:'en'
langBox.onchange=setLanguage
setLanguage()
new MutationObserver(records=>{for(const record of records)for(const node of record.addedNodes)translate(node)}).observe(document.body,{childList:true,subtree:true})
