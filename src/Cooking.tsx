import { useEffect, useRef, useState } from 'react'
import { ArrowLeft, ArrowRight, Check, ChefHat, Plus, Timer, Trash2 } from 'lucide-react'
import { HeatingDetails, IngredientList } from './Detail'
import { HeatingEditor, IngredientEditor } from './Editor'
import { changeOrder, id, localDate, newHeating, newIngredient, type CookingRecord, type CookingSession, type Recipe } from './model'
import { Back, Dialog, Empty, Photo, PhotoField, Stars, TextArea, TextField } from './ui'

const duration = (remaining:number) => {
  const seconds=Math.max(0,Math.ceil(remaining/1000))
  return Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0')
}
function stepTime(text:string) {
  const value=text.normalize('NFKC')
  const minutes=Number(value.match(/(\d+(?:\.\d+)?)\s*分/)?.[1]??0)
  const seconds=Number(value.match(/(\d+)\s*秒/)?.[1]??0)
  return minutes*60+seconds
}
export default function Cooking({recipe,session,onChange,onBack,onFinish,notify}:{
  recipe:Recipe;session:CookingSession;onChange:(session:CookingSession)=>void;onBack:()=>void;onFinish:()=>void;notify:(message:string)=>void
}) {
  const [tab,setTab]=useState<'steps'|'ingredients'>('steps')
  const [time,setTime]=useState(Date.now)
  const [minutes,setMinutes]=useState('5')
  const [timerName,setTimerName]=useState('')
  const [wake,setWake]=useState('')
  const [zoom,setZoom]=useState('')
  const audio=useRef<AudioContext|null>(null)
  const lastClock=useRef(Date.now())
  useEffect(()=>{
    const elapsed=session.timers.filter(timer=>timer.ends>lastClock.current&&timer.ends<=time)
    lastClock.current=time
    const context=audio.current
    if(!elapsed.length||context?.state!=='running'||document.visibilityState!=='visible')return
    const beep=context.createOscillator()
    const volume=context.createGain()
    const start=context.currentTime
    beep.frequency.value=740
    volume.gain.setValueAtTime(0.16,start)
    volume.gain.exponentialRampToValueAtTime(0.001,start+0.55)
    beep.connect(volume).connect(context.destination)
    beep.start(start)
    beep.stop(start+0.55)
  },[time,session.timers])
  useEffect(()=>()=>{void audio.current?.close()},[])
  useEffect(()=>{
    const tick=window.setInterval(()=>setTime(Date.now()),500)
    return ()=>window.clearInterval(tick)
  },[])
  useEffect(()=>{
    let signal:WakeLockSentinel|undefined, active=true
    async function lock() {
      if (document.visibilityState!=='visible') return
      if (!navigator.wakeLock) {setWake('画面の自動消灯防止に対応していないブラウザです。');return}
      try {
        signal=await navigator.wakeLock.request('screen')
        if(!active){await signal.release();return}
        setWake('画面の自動消灯防止が有効です。')
        signal.addEventListener('release',()=>{if(active)setWake('画面の自動消灯防止が解除されました。')})
      } catch {if(active)setWake('画面の自動消灯防止を有効にできませんでした。')}
    }
    void lock()
    document.addEventListener('visibilitychange',lock)
    return ()=>{active=false;void signal?.release();document.removeEventListener('visibilitychange',lock)}
  },[])
  const toggle=(key:string)=>onChange({...session,checked:session.checked.includes(key)?session.checked.filter(x=>x!==key):[...session.checked,key]})
  const index=Math.max(0,Math.min(session.steps.length-1,session.step))
  const step=session.steps[index]
  const done=session.steps.filter(item=>session.checked.includes('step:'+item.id)).length
  function startTimer(seconds:number,label:string) {
    if(!Number.isFinite(seconds)||seconds<=0||seconds>86400){notify('タイマーは 24 時間以内の正の時間を指定してください。');return}
    try {
      if(!audio.current && typeof AudioContext!=='undefined')audio.current=new AudioContext()
      void audio.current?.resume().catch(()=>{})
    } catch { /* The visual countdown remains available without audio. */ }
    const now=Date.now()
    setTime(now)
    onChange({...session,timers:[...session.timers,{id:id(),label:label.trim()||'タイマー '+(session.timers.length+1),ends:now+seconds*1000}]})
  }
  return <div className="cooking-screen"><Back onClick={onBack}>中断して戻る</Back><header className="section-title page-title"><div><p className="eyebrow"><ChefHat size={16}/> 調理モード</p><h1>{recipe.title}</h1></div></header>
    <p className="muted">{wake}</p>
    <div className="row wrap mt"><button className={'btn '+(tab==='steps'?'primary':'light')} onClick={()=>setTab('steps')}>作り方</button>
      <button className={'btn '+(tab==='ingredients'?'primary':'light')} onClick={()=>setTab('ingredients')}>材料・調味料</button></div>
    <section className="panel mt">
      {tab==='steps'?step?<><div className="section-title"><h2>工程 {index+1} / {session.steps.length}</h2><span>{done} 件完了</span></div>
        <progress aria-label="調理の進捗" max={session.steps.length} value={done}/>
        <p className="cooking-instruction preserve">{step.text}</p>
        {step.photo&&<Photo value={step.photo} alt={'工程 '+(index+1)} className="history-photo" onClick={()=>setZoom(step.photo)}/>}
        <div className="row wrap">
          <button className={'btn '+(session.checked.includes('step:'+step.id)?'primary':'light')} onClick={()=>toggle('step:'+step.id)} aria-pressed={session.checked.includes('step:'+step.id)}><Check size={20}/> {session.checked.includes('step:'+step.id)?'完了済み':'工程を完了'}</button>
          {!!stepTime(step.text)&&<button className="btn light" onClick={()=>startTimer(stepTime(step.text),'工程 '+(index+1))}><Timer size={18}/> {duration(stepTime(step.text)*1000)} のタイマー</button>}
        </div>
        <div className="row between mt"><button className="btn light" disabled={index===0} onClick={()=>onChange({...session,step:index-1})}><ArrowLeft size={20}/> 前の工程</button>
          <button className="btn light" disabled={index>=session.steps.length-1} onClick={()=>onChange({...session,step:index+1})}>次の工程 <ArrowRight size={20}/></button></div>
      </>:<Empty title="作り方は未登録です"/>:session.ingredients.length?
        <IngredientList items={session.ingredients} checked={session.checked} onToggle={toggle}/>:<Empty title="材料は未登録です"/>}
    </section>
    {session.heating&&<section className="panel mt"><h2>加熱条件</h2><HeatingDetails heating={session.heating}/><div className="row wrap">
      {session.heating.stages.map((stage,i)=>Number(stage.time)>0&&<button key={i} className="btn light" onClick={()=>startTimer(Number(stage.time)*60,'加熱 '+(i+1))}><Timer size={18}/> 加熱 {i+1}：{stage.time} 分</button>)}</div></section>}
    <section className="panel stack mt"><h2><Timer size={21}/> タイマー</h2>
      <p className="muted">画面ロック中やバックグラウンドでの通知は保証されません。アプリを開くと終了時刻から残り時間を表示します。</p>
      <div className="form-grid"><TextField label="分" type="number" value={minutes} onChange={setMinutes}/><TextField label="タイマー名" value={timerName} onChange={setTimerName}/></div>
      <button className="btn light align-start" onClick={()=>startTimer(Number(minutes)*60,timerName)}><Plus size={18}/> タイマーを開始</button>
      {session.timers.map(timer=><div className={'timer-row '+(timer.ends<=time?'expired':'')} key={timer.id}><span>{timer.label}</span>
        <strong aria-live={timer.ends<=time?'polite':'off'}>{timer.ends<=time?'終了':duration(timer.ends-time)}</strong>
        <button className="icon-btn subtle-danger" aria-label={timer.label+'を削除'} onClick={()=>onChange({...session,timers:session.timers.filter(x=>x.id!==timer.id)})}><Trash2 size={17}/></button></div>)}
    </section>
    <button className="btn primary mt" onClick={onFinish}><Check size={20}/> 調理を終えて記録する</button>
    {zoom&&<Dialog title="工程写真" onClose={()=>setZoom('')}><img className="zoom-photo" src={zoom} alt="工程写真"/></Dialog>}
  </div>
}
export function RecordEditor({recipe,session,onSave,onBack,notify}:{
  recipe:Recipe;session:CookingSession;onSave:(record:CookingRecord)=>void;onBack:()=>void;notify:(message:string)=>void
}) {
  const [record,setRecord]=useState<CookingRecord>(()=>({
    id:id(),date:localDate(),diners:session.diners,weight:session.weight,ingredients:session.ingredients,heating:session.heating,
    photo:'',rating:0,impression:'',good:'',improve:''
  }))
  const update=<Key extends keyof CookingRecord>(key:Key,value:CookingRecord[Key])=>setRecord(previous=>({...previous,[key]:value}))
  return <><Back onClick={onBack}>{recipe.title}</Back><h1>調理記録を追加</h1>
    <section className="panel stack mt"><h2>おいしさの評価</h2><Stars value={record.rating} onChange={value=>update('rating',value)}/>
      <div className="form-grid"><TextField label="調理日" value={record.date} type="date" onChange={value=>update('date',value)}/>
        <TextField label="実際の人数" value={record.diners} type="number" onChange={value=>update('diners',value)}/>
        <TextField label="実際の食材重量" value={record.weight} onChange={value=>update('weight',value)}/></div>
      <TextArea label="感想" value={record.impression} onChange={input=>update('impression',input)}/>
      <TextArea label="良かった点" value={record.good} onChange={input=>update('good',input)}/>
      <TextArea label="次回の改善点" value={record.improve} onChange={input=>update('improve',input)}/>
      <PhotoField value={record.photo} label="完成写真" onChange={value=>update('photo',value)} notify={notify}/>
    </section>
    <details className="panel mt"><summary>実際の分量・加熱条件</summary><div className="stack mt">
      <datalist id="units">{['g','kg','ml','L','大さじ','小さじ','個','本','枚','適量','少々'].map(unit=><option key={unit}>{unit}</option>)}</datalist>
      {record.ingredients.map((item,index)=><IngredientEditor key={item.id} item={item} index={index} length={record.ingredients.length}
        onChange={value=>update('ingredients',record.ingredients.map(x=>x.id===item.id?value:x))}
        onMove={offset=>update('ingredients',changeOrder(record.ingredients,index,offset))}
        onRemove={()=>update('ingredients',record.ingredients.filter(x=>x.id!==item.id))}/>)}
      <div className="row wrap">{(['材料','調味料'] as const).map(kind=><button key={kind} className="btn light" onClick={()=>update('ingredients',[...record.ingredients,newIngredient(kind)])}><Plus size={17}/> {kind}を追加</button>)}</div>
      <label className="check"><input type="checkbox" checked={!!record.heating} onChange={e=>update('heating',e.target.checked?newHeating():null)}/> 実際の加熱条件を記録する</label>
      {record.heating&&<HeatingEditor value={record.heating} onChange={value=>update('heating',value)}/>}
    </div></details>
    <button className="btn primary mt" onClick={()=>onSave({...record,date:record.date||localDate(),ingredients:record.ingredients.filter(item=>item.name.trim())})}><Check size={19}/> 調理記録を保存</button>
  </>
}
