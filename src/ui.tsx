import { useEffect, useRef, useState, type ReactNode } from 'react'
import { ArrowLeft, ArrowDown, ArrowUp, Camera, ChefHat, ImagePlus, Star, Trash2, X } from 'lucide-react'
import { thumbnail } from './model'
import { processImage } from './media'

export function Back({ onClick, children = '戻る' }: { onClick: () => void; children?: ReactNode }) {
  return <button className="back" onClick={onClick}><ArrowLeft size={17}/>{children}</button>
}
export function Field({label,children,wide=false}: {label:string;children:ReactNode;wide?:boolean}) {
  return <label className={'field'+(wide?' wide':'')}><span>{label}</span>{children}</label>
}
export function TextField({label,value,onChange,placeholder,type='text',wide=false}: {
  label:string;value:string;onChange:(value:string)=>void;placeholder?:string;type?:string;wide?:boolean
}) {return <Field label={label} wide={wide}><input type={type} inputMode={type==='number'?'decimal':undefined} min={type==='number'?0:undefined}
  step={type==='number'?'any':undefined} value={value} placeholder={placeholder} onChange={event=>onChange(event.target.value)}/></Field>}
export function TextArea({label,value,onChange,rows=3}: {label:string;value:string;onChange:(value:string)=>void;rows?:number}) {
  return <Field label={label} wide><textarea rows={rows} value={value} onChange={event=>onChange(event.target.value)}/></Field>
}
export function Photo({value,alt,className='',onClick}: {value:string;alt:string;className?:string;onClick?:()=>void}) {
  const content = value ? <img src={thumbnail(value)} alt={alt} loading="lazy" /> : <div className="photo-empty" aria-label="写真なし"><ChefHat size={35}/></div>
  return onClick && value ? <button className={'photo '+className} onClick={onClick} aria-label={alt+'を拡大'}>{content}</button>
    : <div className={'photo '+className}>{content}</div>
}
export function Dialog({title,children,onClose}: {title:string;children:ReactNode;onClose:()=>void}) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => { ref.current?.showModal() },[])
  return <dialog ref={ref} onCancel={event=>{event.preventDefault();onClose()}} onClick={event=>{if(event.target===event.currentTarget)onClose()}}>
    <div className="dialog-inner"><div className="section-title"><h2>{title}</h2><button className="icon-btn" onClick={onClose} aria-label="閉じる"><X/></button></div>{children}</div>
  </dialog>
}
export function PhotoList({photos,onChange,notify,label,max=2400}: {
  photos:string[];onChange:(value:string[])=>void;notify:(message:string)=>void;label:string;max?:number
}) {
  const [preview,setPreview] = useState('')
  const [busy,setBusy] = useState(false)
  async function replace(file:File|undefined,index:number) {
    if(!file)return
    setBusy(true)
    try {
      const image=await processImage(file,max)
      onChange(photos.map((value,i)=>i===index?image:value))
    } catch {notify('画像を読み込めませんでした。JPEG または PNG をお試しください。')}
    finally {setBusy(false)}
  }
  async function add(files: FileList | null) {
    if (!files?.length) return
    setBusy(true)
    const images = [...photos]
    for (const file of Array.from(files)) {
      try { images.push(await processImage(file,max)) } catch {notify(file.name+' を読み込めませんでした。JPEG または PNG をお試しください。')}
    }
    onChange(images)
    setBusy(false)
  }
  return <><div className="image-list">{photos.map((photo,i)=><div key={i}>
    <Photo value={photo} alt={label+' '+(i+1)} onClick={()=>setPreview(photo)}/>
    <div className="row">
      <label className="icon-btn small file-label"><ImagePlus size={16}/><input type="file" disabled={busy} accept="image/*" aria-label={label+' '+(i+1)+' を差し替え'} onChange={event=>{void replace(event.currentTarget.files?.[0],i);event.currentTarget.value=''}}/></label>
      <button className="icon-btn small" aria-label={label+' '+(i+1)+' を削除'} disabled={busy} onClick={()=>onChange(photos.filter((_,index)=>index!==i))}><Trash2 size={16}/></button>
    </div>
  </div>)}</div>
  <label className="btn light file-label"><ImagePlus size={17}/>{busy?'読み込み中…':label+'を追加'}
    <input aria-label={label+'を追加'} type="file" accept="image/*" multiple disabled={busy} onChange={event=>{void add(event.currentTarget.files);event.currentTarget.value=''}} />
  </label>{preview&&<Dialog title={label} onClose={()=>setPreview('')}><img className="zoom-photo" src={thumbnail(preview)} alt={label}/></Dialog>}</>
}
export function PhotoField({value,onChange,notify,label='料理写真'}: {
  value:string;onChange:(value:string)=>void;notify:(message:string)=>void;label?:string
}) {
  const [busy,setBusy] = useState(false)
  const [preview,setPreview] = useState(false)
  return <div className="photo-input"><Photo value={value} alt={label} onClick={()=>setPreview(true)}/>
    <div className="row"><label className="btn light file-label"><Camera size={17}/>{busy?'読み込み中…':value?'写真を差し替え':'写真を追加'}
      <input aria-label={label+'を選択'} type="file" accept="image/*" disabled={busy} onChange={async event=>{
        const file=event.currentTarget.files?.[0];event.currentTarget.value=''
        if (!file) return
        setBusy(true)
        try {onChange(await processImage(file))} catch {notify('画像を読み込めませんでした。JPEG または PNG をお試しください。')} finally {setBusy(false)}
      }}/>
    </label>{value&&<button className="icon-btn" onClick={()=>onChange('')} aria-label={label+'を削除'}><Trash2 size={17}/></button>}</div>
    {preview&&<Dialog title={label} onClose={()=>setPreview(false)}><img className="zoom-photo" src={thumbnail(value)} alt={label}/></Dialog>}
  </div>
}
export function Reorder({index,length,onMove,onRemove}: {index:number;length:number;onMove:(offset:number)=>void;onRemove:()=>void}) {
  return <div className="row reorder">
    <button className="icon-btn small" onClick={()=>onMove(-1)} disabled={index===0} aria-label="上へ移動"><ArrowUp size={16}/></button>
    <button className="icon-btn small" onClick={()=>onMove(1)} disabled={index===length-1} aria-label="下へ移動"><ArrowDown size={16}/></button>
    <button className="icon-btn small subtle-danger" onClick={onRemove} aria-label="削除"><Trash2 size={16}/></button>
  </div>
}
export function Stars({value,onChange}: {value:number;onChange?:(value:number)=>void}) {
  return <div className="stars" aria-label={value ? value+' / 5' : '未評価'}>{[1,2,3,4,5].map(star=>(
    onChange ? <button className="icon-btn" key={star} onClick={()=>onChange(value===star ? 0 : star)} aria-label={'星 '+star} aria-pressed={value===star}><Star size={22} fill={star<=value?'currentColor':'none'}/></button>
      : <Star key={star} size={15} fill={star<=value?'currentColor':'none'}/>))}</div>
}
export function Empty({title,children,icon}: {title:string;children?:ReactNode;icon?:ReactNode}) {
  return <div className="empty">{icon??<ChefHat size={29}/>}<strong>{title}</strong>{children}</div>
}
