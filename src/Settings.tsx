import { useState } from 'react'
import { ArchiveRestore, Download, HardDrive, Plus, Trash2, Upload } from 'lucide-react'
import { now, type Settings as Preferences, type Store } from './model'
import { backupText, mergeBackup, previousSnapshot, readBackup } from './storage'
import { Dialog, Field } from './ui'

export type UpdateStore = (transform:(state:Store)=>Store) => Promise<boolean>
type Taxonomy = 'categories'|'tags'|'tools'
function Manager({title,values,onAdd,onEdit}: {title:string;values:string[];onAdd:(name:string)=>void;onEdit:(old:string,name:string)=>void}) {
  const [fresh,setFresh]=useState('')
  const [editing,setEditing]=useState<string|null>(null)
  const [name,setName]=useState('')
  const [remove,setRemove]=useState<string|null>(null)
  return <details className="panel"><summary>{title}</summary><div className="stack mt">
    <form className="row" onSubmit={e=>{e.preventDefault();if(fresh.trim()&&!values.includes(fresh.trim())){onAdd(fresh.trim());setFresh('')}}}>
      <input aria-label={title+'を追加'} value={fresh} onChange={e=>setFresh(e.target.value)} placeholder="新しい名前"/>
      <button className="btn light" disabled={!fresh.trim()||values.includes(fresh.trim())}><Plus size={17}/> 追加</button>
    </form>
    {values.map(value=><div className="row between taxonomy-row" key={value}>
      {editing===value?<form className="row" onSubmit={e=>{e.preventDefault();if(name.trim()){onEdit(value,name.trim());setEditing(null)}}}>
        <input aria-label="新しい名前" value={name} onChange={e=>setName(e.target.value)} autoFocus/><button className="btn primary">保存</button>
        <button className="btn light" type="button" onClick={()=>setEditing(null)}>戻る</button>
      </form>:<><span>{value}</span><div className="row"><button className="btn light" onClick={()=>{setEditing(value);setName(value)}}>編集</button>
        <button className="icon-btn subtle-danger" onClick={()=>setRemove(value)} aria-label={value+'を削除'}><Trash2 size={17}/></button></div></>}
    </div>)}</div>
    {remove&&<Dialog title={remove+'を削除しますか？'} onClose={()=>setRemove(null)}><p>使用中のレシピと下書きからもこの項目が外れます。</p>
      <button className="btn danger" onClick={()=>{onEdit(remove,'');setRemove(null)}}>削除する</button></Dialog>}
  </details>
}
export function backupDue(store:Store) {
  const {reminder,lastBackup}=store.settings
  const real=store.recipes.filter(recipe=>!recipe.sample&&!recipe.deleted)
  if(!real.length||!reminder) return false
  const start=lastBackup||real.map(recipe=>recipe.created).sort()[0]
  return Date.now()-new Date(start).getTime()>=reminder*86_400_000
}
function imageCount(value:unknown):number {
  if(typeof value==='string') return value.startsWith('data:image/')||value.startsWith('sample:')?1:0
  if(Array.isArray(value)) return value.reduce((sum,item)=>sum+imageCount(item),0)
  if(value&&typeof value==='object') return Object.values(value).reduce<number>((sum,item)=>sum+imageCount(item),0)
  return 0
}
export default function SettingsScreen({store,update,onRestore,notify}: {
  store:Store;update:UpdateStore;onRestore:(operation:(state:Store)=>Store)=>Promise<boolean>;notify:(message:string)=>void
}) {
  const [incoming,setIncoming]=useState<Store|null>(null)
  const [before,setBefore]=useState<Store|null>(null)
  const [removeSamples,setRemoveSamples]=useState(false)
  const [replace,setReplace]=useState(false)
  const [busy,setBusy]=useState(false)
  const set=<Key extends keyof Preferences>(key:Key,value:Preferences[Key])=>void update(state=>({...state,settings:{...state.settings,[key]:value}}))
  const backup=async(share:boolean)=>{
    const time=now()
    const file=new File([backupText({...store,settings:{...store.settings,lastBackup:time}})],
      'My-Recipe-'+time.replace(/[:.]/g,'-')+'.json',{type:'application/json'})
    try {
      if(share&&navigator.canShare?.({files:[file]})) await navigator.share({files:[file],title:'My Recipe バックアップ'})
      else {
        const href=URL.createObjectURL(file)
        const anchor=document.createElement('a')
        anchor.href=href;anchor.download=file.name;document.body.append(anchor);anchor.click();anchor.remove()
        window.setTimeout(()=>URL.revokeObjectURL(href),30_000)
      }
      if(await update(state=>({...state,settings:{...state.settings,lastBackup:time}}))) notify('バックアップを書き出しました。')
    } catch(error) {if((error as Error).name!=='AbortError')notify('バックアップを書き出せませんでした。')}
  }
  function rename(key:Taxonomy,old:string,name:string) {
    void update(state=>{
      const mapName=(item:string)=>item===old?name:item
      const mapList=(items:string[])=>[...new Set(items.map(mapName).filter(Boolean))]
      const mapRecipe=(recipe:Store['recipes'][number])=>key==='categories'?{...recipe,category:mapName(recipe.category)}:{...recipe,[key]:mapList(recipe[key])}
      return {...state,[key]:mapList(state[key]),recipes:state.recipes.map(mapRecipe),draft:state.draft?mapRecipe(state.draft):null,
        editDrafts:Object.fromEntries(Object.entries(state.editDrafts).map(([id,item])=>[id,mapRecipe(item)]))}
    })
  }
  const restore=async()=>{
    const source=incoming??before
    if(!source) return
    setBusy(true)
    try {
      if(await onRestore(state=>replace||before?source:mergeBackup(state,source))){
        notify('バックアップから復元しました。');setIncoming(null);setBefore(null)
      }
    } finally {setBusy(false)}
  }
  const bytes=new Blob([backupText(store)]).size
  return <><h1>設定</h1><p className="page-subtitle">表示と端末内データの管理</p>
    <div className="stack mt">
      <section className="panel"><h2>表示と操作</h2><div className="form-grid mt">
        <Field label="一覧の表示"><select value={store.settings.view} onChange={e=>set('view',e.target.value as Preferences['view'])}><option value="cards">カード表示</option><option value="list">リスト表示</option></select></Field>
        <Field label="外観"><select value={store.settings.theme} onChange={e=>set('theme',e.target.value as Preferences['theme'])}><option value="system">端末設定に連動</option><option value="light">ライト</option><option value="dark">ダーク</option></select></Field>
        <Field label="文字サイズ"><select value={store.settings.textSize} onChange={e=>set('textSize',e.target.value as Preferences['textSize'])}><option value="normal">標準</option><option value="large">大きい</option></select></Field>
        <Field label="分量換算の丸め方"><select value={store.settings.rounding} onChange={e=>set('rounding',e.target.value as Preferences['rounding'])}><option value="practical">計量しやすい分量</option><option value="exact">計算値</option></select></Field>
      </div></section>
      {([['categories','カテゴリー管理'],['tags','タグ管理'],['tools','調理器具の管理']] as const).map(([key,label])=><Manager key={key} title={label} values={store[key]}
        onAdd={name=>void update(state=>({...state,[key]:[...new Set([...state[key],name])]}))} onEdit={(old,name)=>rename(key,old,name)}/>)}
      <section className="panel stack" id="backup"><h2><HardDrive size={21}/> バックアップ・復元</h2>
        <div className="row wrap stats"><span>レシピ {store.recipes.filter(item=>!item.deleted).length} 件</span><span>画像 {imageCount(store)} 枚</span><span>書き出し時の目安 {(bytes/1024/1024).toFixed(2)} MB</span></div>
        <p>最終バックアップ作成日：{store.settings.lastBackup?new Date(store.settings.lastBackup).toLocaleString('ja-JP'):'未作成'}</p>
        {backupDue(store)&&<p className="notice">バックアップの作成時期です。写真もまとめて保存できます。</p>}
        <Field label="バックアップの案内"><select value={store.settings.reminder} onChange={e=>set('reminder',Number(e.target.value))}>
          {([0,7,14,30,60,90,365].includes(store.settings.reminder)?[0,7,14,30,60,90,365]:[0,7,14,30,60,90,365,store.settings.reminder]).map(value=><option value={value} key={value}>{value?value+'日ごと':'表示しない'}</option>)}</select></Field>
        <p className="muted">Safariの共有メニューから「ファイルに保存」を選ぶと、iCloud Driveに保管できます。</p>
        <div className="row wrap"><button className="btn primary" onClick={()=>void backup(true)}><Download size={17}/> バックアップを書き出す</button>
          <label className="btn light file-label"><Upload size={17}/> ファイルから復元<input aria-label="バックアップファイルを選択" type="file" accept=".json,application/json" onChange={async e=>{
            const file=e.currentTarget.files?.[0];e.currentTarget.value=''
            if(!file)return
            try {if(file.size>250*1024*1024)throw new Error('250 MBを超えるファイルはこの画面で復元できません。')
              setIncoming(readBackup(await file.text()));setReplace(false)
            } catch(error){notify(error instanceof SyntaxError?'JSONファイルを開けませんでした。':(error as Error).message)}
          }}/></label></div>
        <button className="btn light align-start" onClick={async()=>{try{const previous=await previousSnapshot();if(previous)setBefore(previous);else notify('復元前の控えはまだありません。')}catch{notify('復元前の控えを読み込めませんでした。')}}}><ArchiveRestore size={17}/> 復元前の控えを開く</button>
        <button className="btn light align-start" onClick={async()=>{try{const result=await navigator.storage?.persist?.();notify(result?'永続ストレージが有効です。':'このブラウザでは永続ストレージを確保できませんでした。')}catch{notify('永続ストレージの状態を確認できませんでした。')}}}>永続ストレージを要求する</button>
      </section>
      <details className="panel"><summary>削除したレシピ</summary><div className="stack mt">{store.recipes.filter(item=>item.deleted).map(item=><div className="row between" key={item.id}><span>{item.title}</span>
        <button className="btn light" onClick={()=>void update(state=>({...state,recipes:state.recipes.map(recipe=>recipe.id===item.id?{...recipe,deleted:undefined}:recipe)})).then(ok=>{if(ok)notify('レシピを復元しました。')})}>復元</button></div>)}
        {!store.recipes.some(item=>item.deleted)&&<p className="muted">削除したレシピはありません。</p>}</div></details>
      {store.recipes.some(item=>item.sample)&&<section className="panel"><h2>サンプルデータ</h2><p>使い方を試せるサンプルレシピです。</p>
        <button className="btn light subtle-danger mt" onClick={()=>setRemoveSamples(true)}><Trash2 size={17}/> サンプルを一括削除</button></section>}
      <details className="panel"><summary>使い方・バージョン</summary>
        <ol className="help"><li>SafariでURLを開き、共有メニューから「ホーム画面に追加」を選びます。</li>
        <li>「登録」で入力方法を選び、内容を確認して保存します。</li>
        <li>詳細から分量を換算し、調理モードの終了時に記録します。</li>
        <li>機種変更前にバックアップを書き出し、新端末でファイルから復元します。</li></ol><p>My Recipe 1.0.0</p>
      </details>
    </div>
    {(incoming||before)&&<Dialog title={before?'復元前の状態に戻す':'バックアップを復元'} onClose={()=>{if(!busy){setIncoming(null);setBefore(null)}}}>
      <p>{(incoming??before)?.recipes.length} 件のレシピが含まれています。復元前の状態は端末内に控えとして保存されます。</p>
      {incoming&&<div className="stack mt"><label className="check"><input type="radio" name="restore" checked={!replace} onChange={()=>setReplace(false)}/> 追加復元（同じIDは現在のデータを優先）</label>
        <label className="check"><input type="radio" name="restore" checked={replace} onChange={()=>setReplace(true)}/> 全置換（現在のデータと設定を入れ替える）</label></div>}
      <button className={replace||before?'btn danger mt':'btn primary mt'} disabled={busy} onClick={()=>void restore()}>{busy?'復元中…':replace||before?'置き換えて復元する':'追加復元する'}</button>
    </Dialog>}
    {removeSamples&&<Dialog title="サンプルを一括削除しますか？" onClose={()=>setRemoveSamples(false)}><p>サンプルに追加した記録も削除されます。</p>
      <button className="btn danger mt" onClick={()=>void update(state=>{
        const ids=new Set(state.recipes.filter(item=>item.sample).map(item=>item.id))
        return {...state,recipes:state.recipes.filter(item=>!ids.has(item.id)),editDrafts:Object.fromEntries(Object.entries(state.editDrafts).filter(([id])=>!ids.has(id))),
          sessions:Object.fromEntries(Object.entries(state.sessions).filter(([id])=>!ids.has(id)))}
      }).then(ok=>{if(ok){setRemoveSamples(false);notify('サンプルを削除しました。')}})}>一括削除する</button></Dialog>}
  </>
}
