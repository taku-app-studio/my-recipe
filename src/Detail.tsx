import { useState } from 'react'
import { Calculator, ChefHat, Clock3, Copy, ExternalLink, Flame, Heart, History, PencilLine, Share2, Trash2, UsersRound } from 'lucide-react'
import { amountText, rating, recipeText, safeUrl } from './domain'
import { thumbnail, type CookingRecord, type Heating, type Ingredient, type Recipe } from './model'
import { copyText } from './media'
import { Back, Dialog, Empty, Photo, Stars } from './ui'

export function HeatingDetails({heating}: {heating:Heating}) {
  const data = [['機器',heating.device],['メーカー',heating.maker],['商品名',heating.product],['食材重量',heating.weight],
    ['予熱',[heating.preheat,heating.preheatDetail].filter(Boolean).join(' ')],['油',[heating.oil,heating.oilMethod].filter(Boolean).join(' ')],
    ['裏返す',heating.flip],['振る',heating.shake],['仕上がり',heating.finish],['次回の改善',heating.next]]
  return <><dl className="detail-data">{data.filter(([,value])=>value).map(([label,value])=><div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
    {heating.stages.filter(item=>item.temperature||item.time||item.note).map((item,i)=><div key={i} className="heating-stage">
      <Flame size={18}/> <strong>段階 {i+1}</strong> {item.temperature&&<span>{item.temperature} ℃</span>} {item.time&&<span>{item.time} 分</span>} {item.note&&<span>{item.note}</span>}
    </div>)}</>
}
export function IngredientList({items,checked,onToggle}: {items:Ingredient[];checked?:string[];onToggle?:(id:string)=>void}) {
  return <>{(['材料','調味料'] as const).map(kind=>{
    const selected=items.filter(item=>item.kind===kind)
    return selected.length>0&&<div key={kind} className="ingredient-section"><h3>{kind}</h3>
      {([...new Set(selected.map(item=>item.group))]).map(group=><div className="ingredient-group" key={group}>
        {group&&<h4>{group}</h4>}
        <ul className="ingredients">{selected.filter(item=>item.group===group).map(item=><li key={item.id} className={checked?.includes(item.id)?'done':''}>
          <div>{onToggle?<label className="check"><input type="checkbox" checked={checked?.includes(item.id)??false} onChange={()=>onToggle(item.id)}/>{item.name}</label>:<strong>{item.name}</strong>}
            {item.note&&<small>{item.note}</small>}</div><span>{amountText(item)}</span>
        </li>)}</ul>
      </div>)}</div>
  })}</>
}
export function RecordDetails({record}: {record:CookingRecord}) {
  const [zoom,setZoom]=useState(false)
  return <><div className="row wrap">{record.diners&&<span>{record.diners}人分</span>}{record.weight&&<span>{record.weight}</span>}</div>
    {record.impression&&<p className="preserve">{record.impression}</p>}{record.good&&<p className="preserve"><strong>良かった点</strong><br/>{record.good}</p>}
    {record.improve&&<p className="preserve"><strong>次回の改善点</strong><br/>{record.improve}</p>}
    {record.photo&&<Photo value={record.photo} alt="完成写真" className="history-photo" onClick={()=>setZoom(true)}/>}
    {record.ingredients.length>0&&<IngredientList items={record.ingredients}/>}
    {record.heating&&<HeatingDetails heating={record.heating}/>}
    {zoom&&<Dialog title="完成写真" onClose={()=>setZoom(false)}><img className="zoom-photo" src={thumbnail(record.photo)} alt="完成写真"/></Dialog>}
  </>
}
export default function Detail({recipe,onBack,onEdit,onDuplicate,onFavorite,onScale,onCook,onRecord,onDelete,onApply,resumable,notify}: {
  recipe:Recipe;onBack:()=>void;onEdit:()=>void;onDuplicate:()=>void;onFavorite:()=>void;onScale:()=>void;onCook:()=>void
  onRecord:()=>void;onDelete:()=>void;onApply:(record:CookingRecord)=>void;resumable:boolean;notify:(message:string)=>void
}) {
  const [confirm,setConfirm]=useState(false)
  const [apply,setApply]=useState<CookingRecord|null>(null)
  const [zoom,setZoom]=useState('')
  const records=[...recipe.records].sort((a,b)=>b.date.localeCompare(a.date))
  const improvement=records.find(record=>record.improve)
  const url=safeUrl(recipe.url)
  const copy=async()=>{try {await copyText(recipeText(recipe));notify('レシピをコピーしました。')} catch {notify('コピーできませんでした。')}}
  return <><Back onClick={onBack}>レシピ一覧</Back>
    <section className="panel detail-intro">
      <Photo value={recipe.photo} alt={recipe.title} onClick={()=>setZoom(recipe.photo)}/>
      <div className="detail-title"><div className="row wrap">{recipe.category&&<span className="chip">{recipe.category}</span>}{recipe.sample&&<span className="chip">サンプル</span>}</div>
        <h1>{recipe.title}</h1>
        <div className="row wrap muted">{recipe.minutes&&<span className="row"><Clock3 size={17}/>{recipe.minutes}分</span>}
          {recipe.diners&&<span className="row"><UsersRound size={17}/>{recipe.diners}人分</span>}<span className="row"><History size={17}/>{records.length}回</span>
          {rating(recipe)>0&&<Stars value={rating(recipe)}/>}</div>
        <div className="category-chips">{[...new Set([...recipe.tags,...recipe.tools])].map(item=><span className="chip" key={item}>{item}</span>)}</div>
        <div className="row wrap"><button className="btn primary" onClick={onCook}><ChefHat size={18}/> {resumable?'調理を再開':'調理モード'}</button>
          <button className="btn light" onClick={onScale}><Calculator size={18}/> 分量換算</button>
          <button className={'btn light '+(recipe.favorite?'favorited':'')} aria-pressed={recipe.favorite} onClick={onFavorite} aria-label="お気に入り"><Heart size={18} fill={recipe.favorite?'currentColor':'none'}/></button>
        </div>
      </div>
    </section>
    <div className="row wrap detail-tools">
      <button className="btn light" onClick={onEdit}><PencilLine size={16}/> 編集</button>
      <button className="btn light" onClick={onDuplicate}><Copy size={16}/> 複製</button>
      <button className="btn light" onClick={()=>void copy()}>文章をコピー</button>
      <button className="btn light" onClick={async()=>{if(!navigator.share){await copy();return}
        try {await navigator.share({title:recipe.title,text:recipeText(recipe)})} catch(error){if((error as Error).name!=='AbortError')notify('共有できませんでした。文章のコピーをお試しください。')}}}><Share2 size={16}/> 共有</button>
    </div>
    {improvement&&<section className="panel improvement"><h2>前回の改善メモ</h2><p className="preserve">{improvement.improve}</p></section>}
    <div className="detail-grid mt">
      <section className="panel"><h2>材料・調味料</h2>{recipe.ingredients.length?<IngredientList items={recipe.ingredients}/>:<p className="muted">材料は未登録です。</p>}</section>
      <section className="panel"><h2>作り方</h2>{recipe.steps.length?<ol className="steps">{recipe.steps.map((step,i)=><li key={step.id}><span>{i+1}</span><div>
        <p className="preserve">{step.text}</p>{step.photo&&<Photo value={step.photo} alt={'工程 '+(i+1)} onClick={()=>setZoom(step.photo)}/>}</div></li>)}</ol>:<p className="muted">作り方は未登録です。</p>}</section>
    </div>
    <div className="stack mt">
      {recipe.heating&&<section className="panel"><h2>加熱条件</h2><HeatingDetails heating={recipe.heating}/></section>}
      {(recipe.tips||recipe.memo||recipe.unclassified)&&<section className="panel stack"><h2>コツとメモ</h2>
        {[['コツ・注意点',recipe.tips],['メモ',recipe.memo],['未分類情報',recipe.unclassified]].filter(([,value])=>value).map(([label,value])=><div key={label}><h3>{label}</h3><p className="preserve">{value}</p></div>)}</section>}
      <section className="panel"><div className="section-title"><h2>調理履歴</h2><button className="btn light" onClick={onRecord}><History size={17}/> 調理記録を追加</button></div>
        {records.length?<div className="stack mt">{records.map(record=><details key={record.id} className="inner-panel"><summary>{record.date} <span className="points">{record.rating?' ★ '+record.rating:''}</span></summary>
          <RecordDetails record={record}/><button className="btn light mt" onClick={()=>setApply(record)}>この記録を基本レシピに反映</button></details>)}</div>:<Empty title="調理記録はまだありません"/>}
      </section>
      {(recipe.source||url||recipe.referenceImages.length>0||recipe.original)&&<section className="panel"><h2>出典・参考資料</h2>
        {recipe.source&&<p>{recipe.source}</p>}{url&&<a className="row break-link" href={url} target="_blank" rel="noreferrer"><ExternalLink size={16}/>{url}</a>}
        {recipe.original&&<details className="mt"><summary>元の文章</summary><pre>{recipe.original}</pre></details>}
        <div className="image-list">{recipe.referenceImages.map((image,i)=><Photo key={i} value={image} alt={'参考画像 '+(i+1)} onClick={()=>setZoom(image)}/>)}</div>
      </section>}
      <button className="btn light subtle-danger align-start" onClick={()=>setConfirm(true)}><Trash2 size={17}/> レシピを削除</button>
    </div>
    {zoom&&<Dialog title="レシピ写真" onClose={()=>setZoom('')}><img className="zoom-photo" src={thumbnail(zoom)} alt="レシピ写真"/></Dialog>}
    {confirm&&<Dialog title="レシピを削除しますか？" onClose={()=>setConfirm(false)}><p>設定の「削除したレシピ」から復元できます。</p>
      <div className="row end"><button className="btn light" onClick={()=>setConfirm(false)}>キャンセル</button><button className="btn danger" onClick={onDelete}>削除する</button></div></Dialog>}
    {apply&&<Dialog title="更新内容を確認" onClose={()=>setApply(null)}><p>基本レシピの人数・材料・加熱条件が次の内容になります。</p>
      <RecordDetails record={apply}/><button className="btn primary mt" onClick={()=>{onApply(apply);setApply(null)}}>基本レシピに反映する</button></Dialog>}
  </>
}
