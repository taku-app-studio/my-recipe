import { StrictMode, useCallback, useEffect, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { BookOpen, Check, ChefHat, Heart, House, Plus, Settings as Gear, X } from 'lucide-react'
import Home from './Home'
import Editor, { AddMenu, type InputMethod } from './Editor'
import ImportRecipe, { blankImport } from './Import'
import Detail from './Detail'
import Scale, { baseSession } from './Scale'
import Cooking, { RecordEditor } from './Cooking'
import Settings, { backupDue } from './Settings'
import { load, updateStored } from './storage'
import { id, newRecipe, now, type CookingSession, type Recipe, type Store } from './model'
import { Dialog } from './ui'
import './style.css'

const nav = [
  {page:'home',label:'ホーム',icon:House},
  {page:'favorites',label:'お気に入り',icon:Heart},
  {page:'add',label:'登録',icon:Plus},
  {page:'settings',label:'設定',icon:Gear}
] as const
const pages = new Set(['home','favorites','add','settings','manual','text','image','camera','review','detail','edit','scale','cook','record','finish'])
const getRoute = () => {
  const [page,recipeId] = location.hash.slice(1).split('/')
  return {page:pages.has(page)?page:'home',recipeId:recipeId??''}
}
const without = <T,>(map:Record<string,T>,key:string) => Object.fromEntries(Object.entries(map).filter(([id])=>id!==key))
const reviewKey = 'import-review'

function App() {
  const [route,setRoute] = useState(getRoute)
  const [store,setStore] = useState<Store>()
  const [problem,setProblem] = useState('')
  const [toast,setToast] = useState('')
  const toastTimer=useRef<number>(0)
  const queue=useRef<Promise<unknown>>(Promise.resolve())
  const state=useRef<Store|undefined>(undefined)
  const lastSaved=useRef<Store|undefined>(undefined)
  const generation=useRef(0)
  const [replaceCook,setReplaceCook]=useState<CookingSession|null>(null)
  const notify=useCallback((message:string)=>{
    setToast(message);window.clearTimeout(toastTimer.current)
    toastTimer.current=window.setTimeout(()=>setToast(''),4500)
  },[])
  useEffect(()=>{
    let alive=true
    load().then(value=>{if(alive){state.current=value;lastSaved.current=value;setStore(value)}},
      ()=>{if(alive)setProblem('端末内のデータを開けませんでした。ブラウザのストレージ設定を確認し、再読み込みしてください。')})
    const listener=()=>{setRoute(getRoute());window.scrollTo(0,0)}
    window.addEventListener('hashchange',listener)
    return()=>{alive=false;window.removeEventListener('hashchange',listener);window.clearTimeout(toastTimer.current)}
  },[])
  function change(transform:(previous:Store)=>Store,restore=false):Promise<boolean> {
    if(!state.current) return Promise.resolve(false)
    const optimistic=transform(state.current)
    const current=++generation.current
    if(!restore){state.current=optimistic;setStore(optimistic)}
    const saving=queue.current.then(()=>updateStored(transform,restore)).then(value=>{
      lastSaved.current=value
      if(current===generation.current){state.current=value;setStore(value)}
      return true
    },()=>{
      if(current===generation.current){state.current=lastSaved.current;setStore(lastSaved.current)}
      notify('端末に保存できませんでした。空き容量やストレージ設定を確認してください。')
      return false
    })
    queue.current=saving
    return saving
  }
  const go=(page:string,recipeId='')=>{
    const hash=page+(recipeId?'/'+recipeId:'')
    if(location.hash.slice(1)!==hash)location.hash=hash
    setRoute({page,recipeId})
    window.scrollTo(0,0)
  }
  useEffect(()=>{
    if(!store)return
    const theme=store.settings.theme
    document.documentElement.dataset.theme=theme
    document.documentElement.dataset.textSize=store.settings.textSize
    const media=window.matchMedia('(prefers-color-scheme: dark)')
    const color=()=>document.querySelector('meta[name="theme-color"]')?.setAttribute('content',theme==='dark'||theme==='system'&&media.matches?'#18211c':'#f8f7f2')
    color()
    media.addEventListener('change',color)
    return()=>media.removeEventListener('change',color)
  },[store?.settings.theme,store?.settings.textSize])
  const page=route.page
  const recipe=store?.recipes.find(item=>item.id===route.recipeId&&!item.deleted)
  const currentNav=page==='settings'?'settings':page==='favorites'?'favorites':['add','manual','text','image','camera','review'].includes(page)?'add':'home'
  function patchRecipe(recipeId:string,transform:(record:Recipe)=>Recipe) {
    const timestamp=now()
    return change(previous=>({...previous,recipes:previous.recipes.map(item=>item.id===recipeId?{...transform(item),updated:timestamp}:item)}))
  }
  function toggleFavorite(recipeId:string) {
    const favorited=state.current?.recipes.find(item=>item.id===recipeId)?.favorite
    void patchRecipe(recipeId,item=>({...item,favorite:!item.favorite})).then(ok=>{if(ok)notify(favorited?'お気に入りを解除しました。':'お気に入りに追加しました。')})
  }
  function choose(method:InputMethod) {
    if(method==='manual'&&!state.current?.draft) {
      const blank=newRecipe()
      void change(previous=>({...previous,draft:previous.draft??blank}))
    }
    if(method!=='manual'&&state.current?.editDrafts[reviewKey]&&window.confirm('前回の取り込み結果の編集を再開しますか？')){
      go('review');return
    }
    go(method)
  }
  function duplicate(source:Recipe,session?:CookingSession) {
    const copy={...source,id:id(),title:source.title+(session?'（換算）':'（コピー）'),sample:undefined,deleted:undefined,records:[],
      diners:session?.diners||source.diners,ingredients:session?.ingredients??source.ingredients,updated:now(),created:now()}
    void change(previous=>({...previous,recipes:[copy,...previous.recipes]})).then(ok=>{if(ok){go('detail',copy.id);notify('別のレシピとして保存しました。')}})
  }
  function applySession(item:Recipe,session:CookingSession) {
    void patchRecipe(item.id,recipe=>({...recipe,diners:session.diners||recipe.diners,ingredients:session.ingredients})).then(ok=>{if(ok){go('detail',item.id);notify('基本分量を更新しました。')}})
  }
  function beginCook(item:Recipe,session:CookingSession) {
    return change(previous=>({...previous,sessions:{...previous.sessions,[item.id]:session}})).then(ok=>{if(ok)go('cook',item.id)})
  }
  let content
  if(!store)content=<div className="panel">{problem||'レシピ帳を開いています…'}{problem&&<button className="btn light mt" onClick={()=>location.reload()}>再読み込み</button>}</div>
  else if(page==='home'||page==='favorites')content=<Home key={page} store={store} favoriteOnly={page==='favorites'}
    onOpen={id=>go('detail',id)} onAdd={()=>go('add')} onFavorite={toggleFavorite} onView={view=>void change(previous=>({...previous,settings:{...previous.settings,view}}))}/>
  else if(page==='add')content=<AddMenu draft={!!store.draft} importDraft={!!store.importDraft} onChoose={choose}/>
  else if(page==='settings')content=<Settings store={store} update={change} onRestore={transform=>change(transform,true)} notify={notify}/>
  else if(page==='text'||page==='image'||page==='camera')content=<ImportRecipe mode={page} draft={store.importDraft??blankImport} onBack={()=>go('add')} notify={notify}
    onChange={importDraft=>void change(previous=>({...previous,importDraft}))}
    onReview={value=>{void change(previous=>({...previous,editDrafts:{...previous.editDrafts,[reviewKey]:value}}));go('review')}}/>
  else if(page==='manual'||page==='review'||(page==='edit'&&recipe)){
    const draft=page==='manual'?store.draft:store.editDrafts[page==='review'?reviewKey:route.recipeId]??recipe
    const onBack=()=>page==='edit'?go('detail',route.recipeId):go('add')
    content=draft?<Editor key={draft.id} recipe={draft} store={store} edit={page==='edit'} onBack={onBack} notify={notify} reviewImages={page==='review'?store.importDraft?.originals??store.importDraft?.images:[]}
      onChange={value=>void change(previous=>page==='manual'?{...previous,draft:value}:{...previous,editDrafts:{...previous.editDrafts,[page==='review'?reviewKey:value.id]:value}})}
      onSave={()=>{
        const time=now()
        const saved={...draft,title:draft.title.trim(),updated:time,created:page==='edit'?draft.created:time,
          ingredients:draft.ingredients.filter(item=>item.name.trim()),steps:draft.steps.filter(step=>step.text.trim()||step.photo)}
        void change(previous=>({...previous,
          recipes:page==='edit'?previous.recipes.map(item=>item.id===saved.id?{...saved,records:item.records,deleted:item.deleted}:item):[saved,...previous.recipes.filter(item=>item.id!==saved.id)],
          draft:page==='manual'?null:previous.draft,importDraft:page==='review'?null:previous.importDraft,
          editDrafts:without(previous.editDrafts,page==='review'?reviewKey:saved.id)
        })).then(ok=>{if(ok){go('detail',saved.id);notify('レシピを保存しました。')}})
      }}/>:<div className="panel"><p>開ける下書きがありません。</p><button className="btn primary" onClick={()=>choose('manual')}>新規入力</button></div>
  } else if(recipe){
    const session=store.sessions[recipe.id]
    if(page==='detail')content=<Detail key={recipe.id} recipe={recipe} onBack={()=>go('home')}
      onEdit={()=>go('edit',recipe.id)} onDuplicate={()=>duplicate(recipe)} onFavorite={()=>toggleFavorite(recipe.id)}
      onScale={()=>go('scale',recipe.id)} resumable={!!session} onCook={()=>session?go('cook',recipe.id):void beginCook(recipe,baseSession(recipe))}
      onRecord={()=>go('record',recipe.id)} notify={notify}
      onDelete={()=>{const deleted=now();void patchRecipe(recipe.id,item=>({...item,deleted})).then(ok=>{if(ok){go('home');notify('レシピを削除しました。')}})}}
      onApply={record=>void patchRecipe(recipe.id,item=>({...item,diners:record.diners||item.diners,ingredients:record.ingredients,heating:record.heating})).then(ok=>{if(ok)notify('調理記録を基本レシピに反映しました。')})}/>
    else if(page==='scale')content=<><Scale recipe={recipe} rounding={store.settings.rounding} onBack={()=>go('detail',recipe.id)}
      onCook={value=>session?setReplaceCook(value):void beginCook(recipe,value)} onSave={value=>applySession(recipe,value)} onDuplicate={value=>duplicate(recipe,value)}/>
      {replaceCook&&<Dialog title="新しい分量で調理を開始" onClose={()=>setReplaceCook(null)}><p>このレシピの中断中のチェックとタイマーをリセットします。</p>
        <button className="btn primary" onClick={()=>{void beginCook(recipe,replaceCook);setReplaceCook(null)}}>新しく開始する</button></Dialog>}</>
    else if(page==='cook'&&session)content=<Cooking recipe={recipe} session={session} onBack={()=>go('detail',recipe.id)} notify={notify}
      onChange={value=>void change(previous=>({...previous,sessions:{...previous.sessions,[recipe.id]:value}}))} onFinish={()=>go('finish',recipe.id)}/>
    else if(page==='record'||page==='finish')content=<RecordEditor recipe={recipe} session={page==='finish'&&session?session:baseSession(recipe)} notify={notify}
      onBack={()=>go(page==='finish'&&session?'cook':'detail',recipe.id)} onSave={record=>{
        const timestamp=now()
        void change(previous=>({...previous,recipes:previous.recipes.map(item=>item.id===recipe.id?{...item,updated:timestamp,records:[record,...item.records.filter(old=>old.id!==record.id)]}:item),
          sessions:page==='finish'?without(previous.sessions,recipe.id):previous.sessions})).then(ok=>{if(ok){go('detail',recipe.id);notify('調理記録を保存しました。')}})
      }}/>
  }
  return <div className="app">
    <aside className="sidebar">
      <button className="brand" onClick={()=>go('home')} aria-label="My Recipe ホーム">
        <span className="brand-icon"><BookOpen size={24}/></span><span><strong>My Recipe</strong><small>わたしのレシピ帳</small></span>
      </button>
      <nav aria-label="メインナビゲーション">{nav.map(({page,label,icon:Icon})=><button key={page} className={currentNav===page?'current':''} aria-current={currentNav===page?'page':undefined} onClick={()=>go(page)}><Icon size={20}/><span>{label}</span></button>)}</nav>
      <div className="sidebar-foot"><ChefHat size={18}/><span>My Recipe <small>v1.0.0</small></span></div>
    </aside>
    <div className="mobile-brand"><button className="brand" onClick={()=>go('home')} aria-label="My Recipe ホーム"><span className="brand-icon"><BookOpen size={19}/></span><strong>My Recipe</strong></button></div>
    <main className={'main '+(page==='home'||page==='favorites'?'dashboard':'workspace')}>
      {store&&page==='home'&&backupDue(store)&&<button className="notice backup-banner" onClick={()=>go('settings')}>バックアップの作成時期です。設定から保存できます。</button>}
      {content??<div className="panel"><p>このレシピや調理状態を開けませんでした。</p><button className="btn primary" onClick={()=>go('home')}>ホームに戻る</button></div>}
    </main>
    {toast&&<div className="toast" role="status"><Check size={17}/><span>{toast}</span><button aria-label="通知を閉じる" onClick={()=>setToast('')}><X size={16}/></button></div>}
  </div>
}
createRoot(document.getElementById('root')!).render(<StrictMode><App/></StrictMode>)
if(import.meta.env.PROD&&'serviceWorker' in navigator){
  window.addEventListener('load',()=>{void navigator.serviceWorker.register(new URL('./sw.js',location.href),{updateViaCache:'none'}).catch(error=>console.warn('Service Worker',error))})
}
