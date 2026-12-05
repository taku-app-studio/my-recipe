import { useState } from 'react'
import { Calculator, ChefHat, RotateCcw } from 'lucide-react'
import { amountText, asPositive, scaleIngredient, weightFactor } from './domain'
import { type CookingSession, type Ingredient, type Recipe, type Settings } from './model'
import { Back, Dialog, Field, TextField } from './ui'

export const baseSession = (recipe:Recipe):CookingSession => ({
  ingredients:recipe.ingredients,diners:recipe.diners,weight:'',heating:recipe.heating,steps:recipe.steps,checked:[],step:0,timers:[]
})
export default function Scale({recipe,rounding,onBack,onCook,onSave,onDuplicate}: {
  recipe:Recipe;rounding:Settings['rounding'];onBack:()=>void;onCook:(session:CookingSession)=>void
  onSave:(session:CookingSession)=>void;onDuplicate:(session:CookingSession)=>void
}) {
  const [mode,setMode]=useState<'diners'|'weight'>('diners')
  const [diners,setDiners]=useState(recipe.diners)
  const eligible=recipe.ingredients.filter(item=>item.name&&weightFactor(item,'1','g')!==null)
  const [itemId,setItemId]=useState(eligible[0]?.id??'')
  const [weight,setWeight]=useState('')
  const [weightUnit,setWeightUnit]=useState<'g'|'kg'>('g')
  const [precision,setPrecision]=useState(rounding)
  const [small,setSmall]=useState(false)
  const [manual,setManual]=useState<Record<string, Partial<Ingredient>>>({})
  const [confirmation,setConfirmation]=useState(false)
  const base=asPositive(recipe.diners), target=asPositive(diners)
  const factor=mode==='diners'?(diners===recipe.diners?1:base&&target?target/base:null):
    weightFactor(recipe.ingredients.find(item=>item.id===itemId),weight,weightUnit)
  const valid=factor!==null&&factor>0&&Number.isFinite(factor)
  const ingredients=recipe.ingredients.map(item=>({...scaleIngredient({...item,exclude:manual[item.id]?.exclude??item.exclude},valid?factor:1,precision,small),...manual[item.id]}))
  const session={...baseSession(recipe),ingredients,diners:mode==='diners'?diners:'',weight:mode==='weight' ? (eligible.find(item=>item.id===itemId)?.name??'')+' '+weight+weightUnit : ''}
  const changeManual=(itemId:string,patch:Partial<Ingredient>)=>setManual(previous=>({...previous,[itemId]:{...previous[itemId],...patch}}))
  return <><Back onClick={onBack}>{recipe.title}</Back><h1><Calculator size={27}/> 分量換算</h1>
    <section className="panel stack mt">
      <div className="row wrap"><button className={'btn '+(mode==='diners'?'primary':'light')} onClick={()=>{setMode('diners');setManual({})}}>人数で換算</button>
        <button className={'btn '+(mode==='weight'?'primary':'light')} onClick={()=>{setMode('weight');setManual({})}}>食材重量で換算</button>
        <button className="btn light" onClick={()=>{setMode('diners');setDiners(recipe.diners);setWeight('');setManual({});setSmall(false);setPrecision(rounding)}}><RotateCcw size={16}/> 基本分量に戻す</button></div>
      <div className="form-grid">{mode==='diners'?<>
        <div><strong>基本人数</strong><p>{recipe.diners?recipe.diners+'人分':'未設定'}</p></div>
        <TextField label="換算する人数" value={diners} type="number" onChange={setDiners}/>
      </>:<>
        <Field label="基準にする材料"><select value={itemId} onChange={e=>setItemId(e.target.value)}>
          <option value="">材料を選択</option>{eligible.map(item=><option key={item.id} value={item.id}>{item.name}（{amountText(item)}）</option>)}</select></Field>
        <TextField label="実際の重量" value={weight} type="number" onChange={setWeight}/>
        <Field label="重量の単位"><select value={weightUnit} onChange={e=>setWeightUnit(e.target.value as 'g'|'kg')}><option>g</option><option>kg</option></select></Field>
      </>}</div>
      {!valid&&<p className="notice">正の数を入力してください。重量換算には、単一の数量を g または kg で登録した材料を使います。</p>}
      {valid&&<p className="notice">基本分量の <strong>{Number(factor.toPrecision(5))} 倍</strong></p>}
      <div className="row wrap"><Field label="表示する分量"><select value={precision} onChange={e=>setPrecision(e.target.value as Settings['rounding'])}><option value="practical">計量しやすい分量</option><option value="exact">計算値</option></select></Field>
        <label className="check"><input type="checkbox" checked={small} onChange={e=>setSmall(e.target.checked)}/> 大さじを小さじに変換</label></div>
      {factor!==1&&recipe.steps.some(step=>/\d\s*(?:g|kg|ml|cc|個|本|枚)|大さじ|小さじ/.test(step.text.normalize('NFKC')))&&
        <p className="notice">作り方の文中にある分量は元の記述です。換算後の材料一覧を参照してください。温度・時間も元のままです。</p>}
    </section>
    <section className="panel stack mt"><h2>換算後の分量</h2>
      {ingredients.map((item,i)=><div className="inner-panel" key={item.id}><div className="section-title"><strong>{item.name}</strong><span className="muted">{item.kind}・元の分量 {amountText(recipe.ingredients[i])||'未入力'}</span></div>
        <div className="form-grid"><TextField label="換算後の数量" value={item.quantity} onChange={quantity=>changeManual(item.id,{quantity})}/>
          <TextField label="単位" value={item.unit} onChange={unit=>changeManual(item.id,{unit})}/>
          <label className="check"><input type="checkbox" checked={item.exclude} onChange={e=>setManual(previous=>({...previous,[item.id]:{exclude:e.target.checked}}))}/> 換算対象外</label></div></div>)}
    </section>
    <div className="row wrap mt"><button className="btn primary" disabled={!valid} onClick={()=>onCook(session)}><ChefHat size={19}/> この分量で調理</button>
      <button className="btn light" disabled={!valid} onClick={()=>onDuplicate(session)}>別レシピとして保存</button>
      <button className="btn light" disabled={!valid} onClick={()=>setConfirmation(true)}>基本レシピに反映</button></div>
    {confirmation&&<Dialog title="基本分量を更新しますか？" onClose={()=>setConfirmation(false)}><p>画面に表示された分量を基本レシピに保存します。</p>
      <button className="btn primary" onClick={()=>{onSave(session);setConfirmation(false)}}>分量を反映する</button></Dialog>}
  </>
}
