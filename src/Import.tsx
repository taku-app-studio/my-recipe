import { useRef, useState } from 'react'
import { Camera, ClipboardCopy, ImagePlus, RotateCw, ScanText, Scissors } from 'lucide-react'
import { changeOrder, type ImportDraft, type Recipe } from './model'
import { duplicates, parseRecipe, template } from './domain'
import { copyText, processImage, recognize } from './media'
import { Back, Dialog, Photo, Reorder, TextArea } from './ui'

export const blankImport: ImportDraft = {text:'',images:[],originals:[],keepText:false,keepImages:false}
type Crop = [number,number,number,number]
export default function ImportRecipe({mode,draft,onChange,onReview,onBack,notify}: {
  mode:'text'|'image'|'camera';draft:ImportDraft;onChange:(draft:ImportDraft)=>void
  onReview:(recipe:Recipe)=>void;onBack:()=>void;notify:(message:string)=>void
}) {
  const current=useRef(draft)
  current.current=draft
  const change=(patch:Partial<ImportDraft>)=>{current.current={...current.current,...patch};onChange(current.current)}
  const [busy,setBusy]=useState(false)
  const [progress,setProgress]=useState('')
  const [repeated,setRepeated]=useState<string[]>([])
  const [edit,setEdit]=useState<number|null>(null)
  const [zoom,setZoom]=useState('')
  const [crop,setCrop]=useState<Crop>([0,0,0,0])
  const images=draft.images
  const originals=draft.originals?.length===images.length?draft.originals:images
  async function add(files: FileList | null) {
    if (!files?.length||busy) return
    setBusy(true)
    const next=[...images], original=[...originals]
    for (const file of Array.from(files)) {
      try {const value=await processImage(file,2600);next.push(value);original.push(value)}
      catch {notify(file.name+' を開けませんでした。JPEG または PNG をお試しください。')}
    }
    change({images:next,originals:original})
    setBusy(false)
  }
  async function transform(index:number,rotation:number,edges?:Crop) {
    setBusy(true)
    try {
      const url=await processImage(images[index],2600,rotation,edges)
      change({images:images.map((image,i)=>index===i?url:image)})
      setEdit(null)
    } catch {notify('画像を加工できませんでした。切り抜き範囲を調整してください。')} finally {setBusy(false)}
  }
  async function scan() {
    setBusy(true);setProgress('日本語OCRを準備しています…')
    const pages:string[]=[]
    const existing=current.current.text.trim()
    try {
      await recognize(images,(index,status,value)=>{
        const stage=status==='recognizing text'?'読み取り中':'準備中'
        setProgress(`${Math.min(index+1,images.length)} / ${images.length} 枚　${stage} ${Math.round(value*100)}%`)
      },value=>{
        pages.push(value)
        change({text:[existing,...pages].filter(Boolean).join('\n\n')})
        setRepeated(duplicates(pages))
      })
      setProgress('読み取りが完了しました。文章を確認してください。')
    } catch {setProgress('読み取れなかった画像があります。通信状況を確認するか、手動入力へ進んでください。')}
    finally {setBusy(false)}
  }
  return <><Back onClick={onBack}>登録方法</Back><h1>{mode==='text'?'文章を貼り付け':'画像から読み取り'}</h1>
    <div className="stack mt"><div className="panel stack">
      {mode==='text'?<details><summary>標準書式を確認・コピー</summary><pre>{template}</pre>
        <button className="btn light" onClick={()=>void copyText(template).then(()=>notify('標準書式をコピーしました。'),()=>notify('コピーできませんでした。'))}><ClipboardCopy size={17}/> 書式をコピー</button></details>
        :<>
          <p className="muted">初回は日本語の読み取りデータを取得します。画像は端末内で処理されます。</p>
          <div className="row wrap">
            {mode==='camera'&&<label className="btn primary file-label"><Camera size={18}/> カメラで撮影<input aria-label="カメラで撮影" type="file" accept="image/*" capture="environment" disabled={busy} onChange={e=>{void add(e.currentTarget.files);e.currentTarget.value=''}}/></label>}
            <label className="btn light file-label"><ImagePlus size={18}/> 画像を選択<input aria-label="画像を選択" type="file" accept="image/*" multiple disabled={busy} onChange={e=>{void add(e.currentTarget.files);e.currentTarget.value=''}}/></label>
          </div>
          <div className="import-grid">{images.map((image,i)=><div className="inner-panel" key={i}>
            <Photo value={image} alt={'読み取り画像 '+(i+1)} onClick={()=>setZoom(image)}/>
            <fieldset className="image-actions" disabled={busy}><legend>画像 {i+1}</legend>
              <div className="row wrap"><button className="icon-btn small" aria-label="90度回転" onClick={()=>void transform(i,90)}><RotateCw size={17}/></button>
              <button className="icon-btn small" aria-label="トリミング" onClick={()=>{setEdit(i);setCrop([0,0,0,0])}}><Scissors size={17}/></button>
              <Reorder index={i} length={images.length} onMove={offset=>change({images:changeOrder(images,i,offset),originals:changeOrder(originals,i,offset)})}
                onRemove={()=>change({images:images.filter((_,index)=>i!==index),originals:originals.filter((_,index)=>i!==index)})}/></div></fieldset></div>)}</div>
          <div className="row wrap"><button className="btn primary" disabled={busy||!images.length} onClick={()=>void scan()}><ScanText size={18}/> 文字を読み取る</button>
            <span role="status" className="muted">{progress}</span></div>
          <label className="check"><input type="checkbox" checked={draft.keepImages} onChange={e=>change({keepImages:e.target.checked})}/> 元の画像を参考画像として保存</label>
          {repeated.length>0&&<details className="inner-panel" open><summary>重複候補（{repeated.length}件）</summary>
            <p>候補は自動削除されません。下の文章から必要に応じて編集してください。</p><ul>{repeated.map(line=><li key={line}>{line}</li>)}</ul></details>}
        </>}
      <TextArea label={mode==='text'?'レシピの文章':'読み取った文章・手入力'} value={draft.text} onChange={text=>change({text})} rows={11}/>
      <label className="check"><input type="checkbox" checked={draft.keepText} onChange={e=>change({keepText:e.target.checked})}/> 元の文章をレシピに保存</label>
      <div className="row wrap end"><button className="btn light" disabled={busy} onClick={()=>onReview({...parseRecipe(''),unclassified:draft.text,original:draft.keepText?draft.text:'',referenceImages:draft.keepImages?originals:[]})}>手動入力へ</button>
        <button className="btn primary" disabled={busy||!draft.text.trim()} onClick={()=>onReview({...parseRecipe(draft.text),original:draft.keepText?draft.text:'',referenceImages:draft.keepImages?originals:[]})}>解析して内容を確認</button></div>
    </div></div>
    {zoom&&<Dialog title="読み取り元画像" onClose={()=>setZoom('')}><img className="zoom-photo" src={zoom} alt="読み取り元画像"/></Dialog>}
    {edit!==null&&<Dialog title="画像を切り抜く" onClose={()=>setEdit(null)}>
      <div className="crop-preview"><img src={images[edit]} alt="切り抜きプレビュー" style={{clipPath:`inset(${crop[1]}% ${crop[2]}% ${crop[3]}% ${crop[0]}%)`}}/></div>
      <div className="form-grid">{['左','上','右','下'].map((label,i)=><label className="field" key={label}><span>{label} {crop[i]}%</span>
        <input type="range" min="0" max="49" value={crop[i]} onChange={e=>setCrop(previous=>previous.map((value,index)=>index===i?Number(e.target.value):value) as Crop)}/></label>)}</div>
      <button className="btn primary mt" disabled={busy} onClick={()=>void transform(edit,0,crop)}>切り抜きを適用</button>
    </Dialog>}
  </>
}
