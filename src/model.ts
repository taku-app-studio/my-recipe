export interface Ingredient { id: string; kind: '材料' | '調味料'; name: string; quantity: string; unit: string; note: string; group: string; exclude: boolean }
export interface Step { id: string; text: string; photo: string }
export interface HeatingStage { temperature: string; time: string; note: string }
export interface Heating {
  device: string; maker: string; product: string; weight: string; preheat: string; preheatDetail: string
  oil: string; oilMethod: string; flip: string; shake: string; finish: string; next: string; stages: HeatingStage[]
}
export interface CookingRecord {
  id: string; date: string; diners: string; weight: string; ingredients: Ingredient[]; heating: Heating | null
  photo: string; rating: number; impression: string; good: string; improve: string
}
export interface Recipe {
  id: string; title: string; photo: string; diners: string; minutes: string; category: string
  tags: string[]; tools: string[]; ingredients: Ingredient[]; steps: Step[]; tips: string; memo: string
  source: string; url: string; heating: Heating | null; referenceImages: string[]; original: string
  unclassified: string; favorite: boolean; records: CookingRecord[]; created: string; updated: string
  sample?: boolean; deleted?: string
}
export interface Settings {
  view: 'cards' | 'list'; theme: 'system' | 'light' | 'dark'; textSize: 'normal' | 'large'
  rounding: 'practical' | 'exact'; reminder: number; lastBackup: string
}
export interface Timer { id: string; label: string; ends: number }
export interface CookingSession {
  ingredients: Ingredient[]; diners: string; weight: string; heating: Heating | null
  steps: Step[]; checked: string[]; step: number; timers: Timer[]
}
export interface ImportDraft { text: string; images: string[]; originals?: string[]; keepText: boolean; keepImages: boolean }
export interface Store {
  version: 1; recipes: Recipe[]; draft: Recipe | null; editDrafts: Record<string, Recipe>
  importDraft: ImportDraft | null; sessions: Record<string, CookingSession>
  categories: string[]; tags: string[]; tools: string[]; settings: Settings
}
export const categories = ['和食','洋食','中華','韓国料理','その他の料理','主菜','副菜','ご飯もの','麺類','スープ・汁物','パン','お菓子・デザート']
export const tags = ['時短','簡単','節約','作り置き','ノンフライヤー','フライパン','電子レンジ','オーブン','鶏肉','豚肉','牛肉','冷凍食品','お店再現レシピ']
export const utensils = ['COSORI 4.7L','フライパン','電子レンジ','オーブン','鍋']
export const units = ['g','kg','ml','L','cc','大さじ','小さじ','個','本','枚','袋','束','片','振','滴','cm','適量','少々','ひとつまみ']
export const id = () => crypto.randomUUID()
export const now = () => new Date().toISOString()
export function localDate(date = new Date()) {
  return new Date(date.getTime() - date.getTimezoneOffset() * 60_000).toISOString().slice(0,10)
}
export const newIngredient = (kind: Ingredient['kind'] = '材料'): Ingredient =>
  ({ id: id(), kind, name: '', quantity: '', unit: '', note: '', group: '', exclude: false })
export const newStep = (text = ''): Step => ({ id: id(), text, photo: '' })
export const newHeating = (): Heating => ({
  device: '', maker: '', product: '', weight: '', preheat: '', preheatDetail: '', oil: '', oilMethod: '',
  flip: '', shake: '', finish: '', next: '', stages: [{temperature:'',time:'',note:''}]
})
export const newRecipe = (): Recipe => ({
  id: id(), title:'', photo:'', diners:'', minutes:'', category:'', tags:[], tools:[], ingredients:[], steps:[],
  tips:'',memo:'',source:'',url:'',heating:null,referenceImages:[],original:'',unclassified:'',favorite:false,
  records:[],created:now(),updated:now()
})
export const defaultSettings: Settings = {view:'cards',theme:'system',textSize:'normal',rounding:'practical',reminder:30,lastBackup:''}
export const asset = (file: string) => new URL(import.meta.env.BASE_URL + file, new URL('./', location.href)).href
export function thumbnail(photo: string) { return photo.startsWith('sample:') ? asset('images/' + photo.slice(7) + '.webp') : photo }
export function changeOrder<T>(items: T[], index: number, offset: number): T[] {
  const target = index + offset
  if (target < 0 || target >= items.length) return items
  const copy = [...items]
  ;[copy[index],copy[target]] = [copy[target],copy[index]]
  return copy
}
