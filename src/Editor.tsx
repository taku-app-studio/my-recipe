import { useRef, useState } from 'react'
import { Camera, ClipboardPaste, ImagePlus, PencilLine, Plus, Save } from 'lucide-react'
import { changeOrder, newHeating, newIngredient, newStep, units, type Heating, type Ingredient, type Recipe, type Store } from './model'
import { safeUrl, suggest } from './domain'
import { Back, Dialog, Field, Photo, PhotoField, PhotoList, Reorder, TextArea, TextField } from './ui'

export type InputMethod = 'manual' | 'text' | 'image' | 'camera'
export function AddMenu({onChoose,draft,importDraft}: {onChoose:(method:InputMethod)=>void;draft:boolean;importDraft:boolean}) {
  const options = [
    {id:'manual',name:'手動入力',text:draft?'入力途中の下書きを開く':'材料や作り方を入力する',icon:PencilLine},
    {id:'text',name:'文章を貼り付け',text:importDraft?'取り込み途中の内容を開く':'コピーしたレシピを解析する',icon:ClipboardPaste},
    {id:'image',name:'画像から読み取り',text:'スクリーンショットや画像を選ぶ',icon:ImagePlus},
    {id:'camera',name:'カメラで撮影',text:'料理本や手書きのレシピを取り込む',icon:Camera}
  ] as const
  return <><h1>レシピを登録</h1><p className="page-subtitle">登録方法を選んでください。</p><div className="method-grid">
    {options.map(({id,name,text,icon:Icon})=><button className="panel method" key={id} onClick={()=>onChoose(id)}><span className="feature-icon"><Icon/></span><strong>{name}</strong><span>{text}</span></button>)}
  </div></>
}
export function HeatingEditor({value,onChange}: {value:Heating;onChange:(value:Heating)=>void}) {
  const fields: [Exclude<keyof Heating,'stages'>,string][] = [
    ['device','使用機器'],['maker','メーカー'],['product','商品名'],['weight','食材重量'],
    ['preheat','予熱の有無'],['preheatDetail','予熱条件'],['oil','油の使用量'],['oilMethod','油の塗り方'],
    ['flip','裏返すタイミング'],['shake','バスケットを振るタイミング'],['finish','仕上がり'],['next','次回の改善点']
  ]
  return <><div className="form-grid">{fields.map(([key,label])=>key==='device'?
    <Field key={key} label={label}><input list="heating-devices" value={value[key]} onChange={e=>onChange({...value,device:e.target.value})}/>
      <datalist id="heating-devices"><option value="COSORI 4.7L"/></datalist></Field>:
    key==='preheat'?<Field key={key} label={label}><select value={value.preheat} onChange={e=>onChange({...value,preheat:e.target.value})}><option value="">未設定</option><option>あり</option><option>なし</option></select></Field>:
      <TextField key={key} label={label} value={value[key]} onChange={input=>onChange({...value,[key]:input})}/>)}</div>
    <div className="stack mt">{value.stages.map((stage,index)=><div className="inner-panel" key={index}>
      <div className="section-title"><h3>加熱 {index+1}</h3><Reorder index={index} length={value.stages.length}
        onMove={offset=>onChange({...value,stages:changeOrder(value.stages,index,offset)})}
        onRemove={()=>onChange({...value,stages:value.stages.filter((_,i)=>i!==index)})}/></div>
      <div className="form-grid">{([['temperature','温度（℃）'],['time','加熱時間（分）'],['note','補足']] as const).map(([key,label])=><TextField key={key} label={label} value={stage[key]} onChange={text=>onChange({...value,stages:value.stages.map((item,i)=>i===index?{...item,[key]:text}:item)})}/>)}</div>
    </div>)}<button className="btn light" onClick={()=>onChange({...value,stages:[...value.stages,{temperature:'',time:'',note:''}]})}><Plus size={16}/> 加熱段階を追加</button></div></>
}
export function IngredientEditor({item,index,length,onChange,onMove,onRemove}: {
  item:Ingredient;index:number;length:number;onChange:(item:Ingredient)=>void;onMove:(offset:number)=>void;onRemove:()=>void
}) {
  return <div className="inner-panel"><div className="section-title"><strong>{item.kind} {index+1}</strong><Reorder {...{index,length,onMove,onRemove}}/></div>
    <div className="form-grid ingredient-fields">
      <Field label="区分"><select value={item.kind} onChange={e=>onChange({...item,kind:e.target.value as Ingredient['kind']})}>
        <option>材料</option><option>調味料</option>
      </select></Field>
      <TextField label="名称" value={item.name} onChange={name=>onChange({...item,name})}/>
      <TextField label="数量" value={item.quantity} placeholder="1/2、100〜150" onChange={quantity=>onChange({...item,quantity})}/>
      <Field label="単位"><input list="units" value={item.unit} onChange={e=>onChange({...item,unit:e.target.value})}/></Field>
      <TextField label="補足" value={item.note} onChange={note=>onChange({...item,note})}/>
      <TextField label="グループ" value={item.group} placeholder="A：合わせ調味料" onChange={group=>onChange({...item,group})}/>
      <label className="check"><input type="checkbox" checked={item.exclude} onChange={e=>onChange({...item,exclude:e.target.checked})}/> 分量換算の対象外</label>
    </div></div>
}
type Props = {recipe:Recipe;store:Store;edit:boolean;onChange:(recipe:Recipe)=>void;onSave:()=>void;onBack:()=>void;notify:(message:string)=>void;reviewImages?:string[]}
export default function Editor({recipe,store,edit,onChange,onSave,onBack,notify,reviewImages=[]}:Props) {
  const [reviewPhoto,setReviewPhoto]=useState('')
  const [showExtra,setShowExtra] = useState(!!recipe.heating||!!recipe.source||!!recipe.referenceImages.length)
  const latest=useRef(recipe)
  latest.current=recipe
  const suggestions = suggest(recipe)
  const update = <Key extends keyof Recipe>(key:Key,value:Recipe[Key]) => {
    latest.current={...latest.current,[key]:value}
    onChange(latest.current)
  }
  const text = (label:string,key:'title'|'diners'|'minutes'|'source'|'url',type='text') =>
    <TextField label={label} value={recipe[key]} onChange={value=>update(key,value)} type={type}/>
  const save = () => {
    if (!recipe.title.trim()) {notify('料理名を入力してください。');document.querySelector<HTMLInputElement>('#recipe-title')?.focus();return}
    if (recipe.url.trim()&&!safeUrl(recipe.url.trim())) {notify('参考URLには http または https のURLを入力してください。');return}
    onSave()
  }
  return <><Back onClick={onBack}/><header className="section-title page-title"><div><h1>{edit?'レシピを編集':'レシピを登録'}</h1>
    <p className="page-subtitle">入力内容は下書きとして自動保存されます。</p></div><button className="btn primary" onClick={save}><Save size={18}/> 保存</button></header>
    {reviewImages.length>0&&<details className="panel mt" open><summary>読み取り元の画像と照合</summary><p>数量・単位・温度を元の画像で確認してください。</p>
      <div className="review-images">{reviewImages.map((image,i)=><Photo value={image} key={i} alt={'読み取り元 '+(i+1)} onClick={()=>setReviewPhoto(image)}/>)}</div></details>}
    {reviewPhoto&&<Dialog title="読み取り元の画像" onClose={()=>setReviewPhoto('')}><img className="zoom-photo" src={reviewPhoto} alt="読み取り元の画像"/></Dialog>}
    <div className="stack mt"><section className="panel">
      <h2>基本情報</h2><div className="form-grid mt">
        <Field label="料理名（必須）" wide><input id="recipe-title" value={recipe.title} onChange={e=>update('title',e.target.value)} placeholder="例：鶏もも肉の照り焼き" required/></Field>
        {text('基本人数','diners','number')}{text('調理時間（分）','minutes','number')}
        <Field label="カテゴリー"><select value={recipe.category} onChange={e=>update('category',e.target.value)}><option value="">未設定</option>
          {[...new Set([...store.categories,recipe.category].filter(Boolean))].map(item=><option key={item}>{item}</option>)}</select></Field>
        <label className="check"><input type="checkbox" checked={recipe.favorite} onChange={e=>update('favorite',e.target.checked)}/> お気に入り</label>
      </div><PhotoField value={recipe.photo} onChange={value=>update('photo',value)} notify={notify}/>
      {suggestions.category&&suggestions.category!==recipe.category&&<button className="chip mt" onClick={()=>update('category',suggestions.category)}>カテゴリー候補：{suggestions.category}</button>}
      {(['tags','tools'] as const).map(key=><div className="mt" key={key}><h3>{key==='tags'?'タグ':'調理器具'}</h3><div className="category-chips">
        {[...new Set([...store[key],...recipe[key],...(key==='tags'?suggestions.tags:[])])].map(item=><button key={item}
          className={'chip '+(recipe[key].includes(item)?'selected':'')} aria-pressed={recipe[key].includes(item)}
          onClick={()=>update(key,recipe[key].includes(item)?recipe[key].filter(value=>value!==item):[...recipe[key],item])}>{item}{key==='tags'&&suggestions.tags.includes(item)&&!recipe[key].includes(item)?'（候補）':''}</button>)}
      </div></div>)}
    </section>
    <datalist id="units">{units.map(unit=><option key={unit} value={unit}/>)}</datalist>
    {(['材料','調味料'] as const).map(kind=>{
      const items=recipe.ingredients.filter(item=>item.kind===kind)
      const replace=(replacement:Ingredient[])=>update('ingredients',[...recipe.ingredients.filter(item=>item.kind!==kind),...replacement])
      return <section className="panel" key={kind}><div className="section-title"><h2>{kind}</h2>
        <button className="btn light" onClick={()=>replace([...items,newIngredient(kind)])}><Plus size={16}/> {kind}を追加</button></div>
        <div className="stack mt">{items.map((item,index)=><IngredientEditor key={item.id} item={item} index={index} length={items.length}
          onChange={value=>replace(items.map(other=>other.id===item.id?value:other))} onMove={offset=>replace(changeOrder(items,index,offset))}
          onRemove={()=>replace(items.filter(other=>other.id!==item.id))}/>)}</div></section>
    })}
    <section className="panel"><div className="section-title"><h2>作り方</h2><button className="btn light" onClick={()=>update('steps',[...recipe.steps,newStep()])}><Plus size={16}/> 工程を追加</button></div>
      <div className="stack mt">{recipe.steps.map((step,index)=><div className="inner-panel" key={step.id}>
        <div className="section-title"><strong>工程 {index+1}</strong><Reorder index={index} length={recipe.steps.length}
          onMove={offset=>update('steps',changeOrder(recipe.steps,index,offset))} onRemove={()=>update('steps',recipe.steps.filter(x=>x.id!==step.id))}/></div>
        <TextArea label="作り方" value={step.text} onChange={value=>update('steps',recipe.steps.map(x=>x.id===step.id?{...x,text:value}:x))}/>
        <PhotoField label="工程写真" value={step.photo} onChange={value=>update('steps',latest.current.steps.map(x=>x.id===step.id?{...x,photo:value}:x))} notify={notify}/>
      </div>)}</div></section>
    <section className="panel stack"><h2>コツとメモ</h2>
      <TextArea label="コツ・注意点" value={recipe.tips} onChange={value=>update('tips',value)}/>
      <TextArea label="メモ" value={recipe.memo} onChange={value=>update('memo',value)}/>
      {recipe.unclassified&&<TextArea label="未分類情報" value={recipe.unclassified} onChange={value=>update('unclassified',value)}/>}
      {recipe.original&&<TextArea label="元の文章" value={recipe.original} onChange={value=>update('original',value)}/>}
    </section>
    <details className="panel" open={showExtra} onToggle={e=>setShowExtra(e.currentTarget.open)}><summary>加熱条件・出典・参考画像</summary>
      <div className="stack mt"><div className="form-grid">{text('出典','source')}{text('参考URL','url','url')}</div>
      <PhotoList photos={recipe.referenceImages} label="参考画像" onChange={value=>update('referenceImages',value)} notify={notify}/>
      <label className="check"><input type="checkbox" checked={!!recipe.heating} onChange={e=>update('heating',e.target.checked?newHeating():null)}/> 加熱条件を設定する</label>
      {recipe.heating&&<HeatingEditor value={recipe.heating} onChange={value=>update('heating',value)}/>}</div>
    </details></div>
    <div className="row mt end"><button className="btn light" onClick={onBack}>下書きを残して戻る</button><button className="btn primary" onClick={save}><Save size={18}/> レシピを保存</button></div>
  </>
}
