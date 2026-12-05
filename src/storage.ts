import { categories, defaultSettings, tags, utensils, type Store } from './model'
import { samples } from './samples'

export const emptyStore = (): Store => ({
  version:1,recipes:[],draft:null,editDrafts:{},importDraft:null,sessions:{},
  categories:[...categories],tags:[...tags],tools:[...utensils],settings:{...defaultSettings}
})
function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve,reject) => {
    const request = indexedDB.open('my-recipe',1)
    request.onupgradeneeded = event => {
      if (event.oldVersion === 0) request.result.createObjectStore('workspace')
    }
    request.onsuccess = () => {
      const db = request.result
      db.onversionchange = () => db.close()
      resolve(db)
    }
    request.onerror = () => reject(request.error)
    request.onblocked = () => reject(new Error('My Recipe のほかのタブを閉じてください。'))
  })
}
let database: Promise<IDBDatabase> | undefined
const db = () => database ??= openDatabase().catch(error => {database = undefined; throw error})
export async function load(): Promise<Store> {
  const database = await db()
  return new Promise((resolve,reject) => {
    const tx=database.transaction('workspace','readwrite')
    const store=tx.objectStore('workspace')
    const request=store.get('current')
    let result:Store
    request.onsuccess=()=>{
      result=request.result as Store
      if(!result){
        result={...emptyStore(),recipes:samples()}
        store.put(result,'current')
      }
    }
    tx.oncomplete=()=>resolve(result)
    tx.onabort=()=>reject(tx.error)
    tx.onerror=()=>reject(tx.error)
  })
}

type Check = (value: unknown) => boolean
const str: Check = input => typeof input === 'string'
const identity: Check = value => typeof value === 'string' && /^[a-zA-Z0-9_-]{1,120}$/.test(value) &&
  !['__proto__','constructor','prototype'].includes(value)
const bool: Check = input => typeof input === 'boolean'
const finite: Check = input => typeof input === 'number' && Number.isFinite(input)
const object = (input: unknown): input is Record<string,unknown> =>
  !!input && typeof input === 'object' && !Array.isArray(input)
const shape = (schema: Record<string,Check>): Check =>
  value => object(value) && Object.entries(schema).every(([key,check]) => check(value[key]))
const list = (item: Check): Check => value => Array.isArray(value) && value.every(item)
const keyed = (item: Check): Check => value => object(value) && Object.entries(value).every(([key,entry]) =>
  !['__proto__','constructor','prototype'].includes(key) && item(entry))
const maybe = (item: Check): Check => value => value === null || item(value)
const optional = (item: Check): Check => value => value === undefined || item(value)
const oneOf = (...values: string[]): Check => value => typeof value === 'string' && values.includes(value)
const image: Check = value => typeof value === 'string' && (
  value === '' || /^sample:(teriyaki|salmon|soup)$/.test(value) || /^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/]+=*$/.test(value)
)
const ingredient = shape({id:identity,kind:oneOf('材料','調味料'),name:str,quantity:str,unit:str,note:str,group:str,exclude:bool})
const step = shape({id:identity,text:str,photo:image})
const heating = maybe(shape({device:str,maker:str,product:str,weight:str,preheat:str,preheatDetail:str,oil:str,oilMethod:str,
  flip:str,shake:str,finish:str,next:str,stages:list(shape({temperature:str,time:str,note:str}))}))
const rating: Check = value => typeof value === 'number' && Number.isInteger(value) && value >= 0 && value <= 5
const record = shape({id:identity,date:str,diners:str,weight:str,ingredients:list(ingredient),heating,photo:image,rating,impression:str,good:str,improve:str})
const recipe = shape({id:identity,title:str,photo:image,diners:str,minutes:str,category:str,tags:list(str),tools:list(str),
  ingredients:list(ingredient),steps:list(step),tips:str,memo:str,source:str,url:str,heating,referenceImages:list(image),
  original:str,unclassified:str,favorite:bool,records:list(record),created:str,updated:str,sample:optional(bool),deleted:optional(str)})
const session = shape({ingredients:list(ingredient),diners:str,weight:str,heating,steps:list(step),checked:list(str),
  step:finite,timers:list(shape({id:identity,label:str,ends:finite}))})
const settings = shape({view:oneOf('cards','list'),theme:oneOf('system','light','dark'),textSize:oneOf('normal','large'),
  rounding:oneOf('practical','exact'),reminder:value => typeof value === 'number' && Number.isInteger(value) && value >= 0 && value <= 365,lastBackup:str})
const valid = shape({version:value => value === 1,recipes:list(recipe), draft:maybe(recipe),editDrafts:keyed(recipe),sessions:keyed(session),
  importDraft:maybe(shape({text:str,images:list(image),originals:optional(list(image)),keepText:bool,keepImages:bool})),
  categories:list(str),tags:list(str),tools:list(str),settings})
export function readBackup(text: string): Store {
  const data: unknown = JSON.parse(text)
  if (!object(data) || data.format !== 'My Recipe' || data.version !== 1 || !valid(data.data)) {
    throw new Error('対応する My Recipe のバックアップを選んでください。')
  }
  const store = data.data as Store
  if (new Set(store.recipes.map(item => item.id)).size !== store.recipes.length)
    throw new Error('バックアップ内でレシピIDが重複しています。')
  return store
}
export const backupText = (state: Store) => JSON.stringify({format:'My Recipe',version:1,createdAt:new Date().toISOString(),data:state})
export function mergeBackup(current: Store, incoming: Store): Store {
  const keys = new Set(current.recipes.map(x => x.id))
  return {...current,recipes:[...current.recipes,...incoming.recipes.filter(x => !keys.has(x.id))],
    draft:current.draft ?? incoming.draft,importDraft:current.importDraft ?? incoming.importDraft,
    editDrafts:{...incoming.editDrafts,...current.editDrafts},sessions:{...incoming.sessions,...current.sessions},
    categories:[...new Set([...current.categories,...incoming.categories])],
    tags:[...new Set([...current.tags,...incoming.tags])],tools:[...new Set([...current.tools,...incoming.tools])]}
}
export async function previousSnapshot(): Promise<Store | undefined> {
  const database = await db()
  return new Promise((resolve,reject) => {
    const request = database.transaction('workspace').objectStore('workspace').get('before-restore')
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
}

export async function updateStored(transform: (current:Store)=>Store, keepPrevious = false): Promise<Store> {
  const database = await db()
  return new Promise((resolve,reject) => {
    const tx=database.transaction('workspace','readwrite')
    const store=tx.objectStore('workspace')
    const read=store.get('current')
    let result:Store
    let error:unknown
    read.onsuccess=()=>{
      try {
        const current=read.result as Store
        result=transform(current)
        if(keepPrevious)store.put(current,'before-restore')
        store.put(result,'current')
      } catch(cause){error=cause;tx.abort()}
    }
    tx.oncomplete=()=>resolve(result)
    tx.onabort=()=>reject(error??tx.error)
    tx.onerror=()=>reject(tx.error)
  })
}
