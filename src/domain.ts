import { newHeating, newIngredient, newRecipe, newStep, units, type Ingredient, type Recipe } from './model'

export const normalized = (value: string) => value.normalize('NFKC').toLocaleLowerCase('ja').trim()
const fractionChars: Record<string,string> = {'½':' 1/2','⅓':' 1/3','⅔':' 2/3','¼':' 1/4','¾':' 3/4','⅛':' 1/8'}
export function numbers(input: string): number[] | null {
  const value = normalized(input.replace(/[½⅓⅔¼¾⅛]/g, char => fractionChars[char])).replace(/⁄/g,'/')
  const parts = value.split(/\s*[~〜～–—-]\s*/)
  if (parts.length > 2) return null
  const parsed = parts.map(part => {
    const fraction = part.match(/^(?:(\d+)(?:\s*と\s*|\s+))?(\d+)\s*\/\s*(\d+)$/)
    if (fraction) return Number(fraction[1] || 0) + Number(fraction[2]) / Number(fraction[3])
    return /^(?:\d+(?:\.\d+)?|\.\d+)$/.test(part) ? Number(part) : NaN
  })
  return parsed.every(x => Number.isFinite(x) && x >= 0) ? parsed : null
}
export function asPositive(input: string): number | null {
  const parsed = numbers(input)
  return parsed?.length === 1 && parsed[0] > 0 ? parsed[0] : null
}
export function weightFactor(item: Ingredient | undefined, weight: string, unit: 'g' | 'kg'): number | null {
  if (!item || !['g','kg'].includes(normalized(item.unit))) return null
  const actual = asPositive(weight), base = asPositive(item.quantity)
  return actual && base ? (actual * (unit === 'kg' ? 1000 : 1)) / (base * (normalized(item.unit) === 'kg' ? 1000 : 1)) : null
}
const decimal = (value: number) => Number(value.toPrecision(7)).toString()
const spoon = (amount: number) => {
  const eighths = Math.round(amount * 8)
  if (!eighths) return decimal(amount)
  const whole = Math.floor(eighths / 8), tail = eighths % 8
  if (!tail) return String(whole)
  const divisor = tail % 4 === 0 ? 4 : tail % 2 === 0 ? 2 : 1
  return (whole ? whole + 'と' : '') + tail/divisor + '/' + 8/divisor
}
export function scaleIngredient(item: Ingredient, factor: number, rounding: 'exact' | 'practical', smallSpoons = false): Ingredient {
  const amounts = numbers(item.quantity)
  if (!amounts || item.exclude || !Number.isFinite(factor) || factor <= 0 || (factor === 1 && !smallSpoons)) return item
  if (['適量','少々','ひとつまみ'].includes(item.unit)) return item
  const convert = smallSpoons && item.unit === '大さじ'
  const unit = convert ? '小さじ' : item.unit
  const values = amounts.map(amount => amount * factor * (convert ? 3 : 1))
  if (values.some(value => !Number.isFinite(value))) return item
  const quantity = values.map(value => {
    if (rounding === 'exact') return decimal(value)
    if (['小さじ','大さじ'].includes(unit)) return spoon(value)
    const increment = /^(g|ml|cc)$/.test(unit) && value >= 10 ? 1 : value >= 1 ? 0.1 : 0.01
    return decimal(Math.round(value/increment)*increment || value)
  }).join('〜')
  return {...item, quantity, unit}
}
export const amountText = (item: Ingredient) => ['小さじ','大さじ'].includes(item.unit)
  ? item.unit + item.quantity : item.quantity + item.unit

export function rating(recipe: Recipe): number {
  const list = recipe.records.filter(record => record.rating > 0).sort((a,b) => b.date.localeCompare(a.date))
  return list[0]?.rating ?? 0
}
export function matches(recipe: Recipe, query: string): boolean {
  const corpus = normalized([recipe.title, recipe.category, ...recipe.tags, ...recipe.tools, recipe.memo,
    recipe.tips, ...recipe.ingredients.map(item => item.name)].join(' '))
  return normalized(query).split(/\s+/).every(word => corpus.includes(word))
}
export function recipeText(recipe: Recipe) {
  return [
    '# ' + recipe.title, recipe.diners && '人数：' + recipe.diners + '人分', recipe.minutes && '調理時間：' + recipe.minutes + '分',
    ...(['材料','調味料'] as const).flatMap(kind => {
      const items = recipe.ingredients.filter(item => item.kind === kind)
      return items.length ? ['', '## ' + kind, ...items.map(i => '- ' + [i.name,amountText(i),i.note].filter(Boolean).join(' ｜ '))] : []
    }),
    ...(recipe.steps.length ? ['', '## 作り方', ...recipe.steps.map((step,i) => (i+1) + '. ' + step.text)] : []),
    ...(recipe.heating ? ['', '## 加熱条件', ...recipe.heating.stages.map(stage => [stage.temperature && stage.temperature+'℃',stage.time && stage.time+'分',stage.note].filter(Boolean).join(' ')),
      recipe.heating.preheat && '予熱：'+recipe.heating.preheat] : []),
    ...(recipe.tips ? ['', '## コツ・注意点',recipe.tips] : []), recipe.memo && 'メモ：' + recipe.memo,
    recipe.source && '出典：' + recipe.source, recipe.url && '参考URL：' + recipe.url,
  ].join('\n').replace(/\n{3,}/g,'\n\n').trim()
}

const unitPattern = [...units].sort((a,b) => b.length-a.length).join('|')
const numberPattern = String.raw`(?:\d+\s*(?:と\s*|\s+)\d+\s*\/\s*\d+|\d+\s*\/\s*\d+|\d+(?:\.\d+)?|\.\d+)`
const quantityPattern = numberPattern + '(?:\\s*[~〜–—-]\\s*' + numberPattern + ')?'
const quantityUnit = new RegExp('^(' + quantityPattern + ')\\s*(' + unitPattern + ')?$', 'i')
const spoonFirst = new RegExp('^(大さじ|小さじ)\\s*(' + quantityPattern + ')$')
const trailing = new RegExp('^(.+?)(?:[\\s:・…]|\\.{2,})*((?:大さじ|小さじ)\\s*' + quantityPattern + '|' + quantityPattern + '\\s*(?:' + unitPattern + ')|適量|少々|ひとつまみ)$','i')
const seasonings = new Set([
  '味の素','うま味調味料','うまみ調味料','旨味調味料','しょうゆ','醤油','砂糖','塩','食塩',
  'みりん','本みりん','酒','料理酒','酢','米酢','油','ごま油','さらだ油','おりーぶ油',
])
function isSeasoning(name:string) {
  const label = normalized(name.replace(/[®™「」『』]/g,'')).replace(/\s+/g,'')
    .replace(/[ァ-ヶ]/g,letter=>String.fromCharCode(letter.charCodeAt(0)-0x60))
  return seasonings.has(label) ||
    /^(?:s&b|えすびー|gaban|ぎゃばん)?(?:てーぶる|黒|白|粗びき|粗挽き|あらびき|塩)?(?:こしょう|こしょー|胡椒|胡しょう)$/.test(label) ||
    /^(?:ぶらっく|ほわいと)ぺっぱー$/.test(label)
}
function normalizeShakes(value:string) {
  return value.replace(/(?:ひと|一)\s*(?:振り?|ふり)$/,'1振').replace(/(\d)\s*(?:振り|ふり)$/,'$1振')
}
function parseAmount(input: string): [string,string] | null {
  const value = normalizeShakes(input.trim().normalize('NFKC').replace(/⁄/g,'/'))
  if (['適量','少々','ひとつまみ'].includes(value)) return ['',value]
  const first = value.match(spoonFirst)
  const second = value.match(quantityUnit)
  if (first && numbers(first[2])) return [first[2],first[1]]
  if (second && numbers(second[1])) return [second[1],units.find(unit => unit.toLowerCase() === second[2]?.toLowerCase()) ?? '']
  return null
}
function parseIngredient(line: string, kind: Ingredient['kind']): Ingredient | null {
  const clean = line.normalize('NFKC').replace(/⁄/g,'/').replace(/\*\*/g,'').trim()
  const row = clean.replace(/^\||\|$/g,'').split('|').map(x => x.trim())
  if (row.length > 1 && row.every(x => /^:?-+:?$/.test(x))) return null
  const item = newIngredient(kind)
  if (row.length > 1) {
    const amount = !row[1] && isSeasoning(row[0]) ? ['', ''] : parseAmount(row[1])
    if (!row[0] || !amount) return null
    const separateUnit = row.length > 2 && units.includes(row[2]) && !amount[1]
    return {...item,name:row[0],quantity:amount[0],unit:separateUnit ? row[2] : amount[1],note:row.slice(separateUnit ? 3 : 2).filter(Boolean).join(' / ')}
  }
  const note = clean.match(/\s*\(([^)]+)\)$/)
  const body = note ? clean.slice(0,note.index).trim() : clean
  const split = normalizeShakes(body).match(trailing)
  if (!split) return isSeasoning(body) ? {...item,name:body,note:note?.[1] ?? ''} : null
  const amount = parseAmount(split[2])
  if (!amount) return null
  return {...item,name:split[1].replace(/[\s:・…]+$/g,''),quantity:amount[0],unit:amount[1],note:note?.[1] ?? ''}
}
export const template = `# 料理名
人数：2人分
調理時間：20分

## 材料
- 鶏もも肉 300g
- 玉ねぎ 1/2個

## 調味料
- しょうゆ 大さじ1と1/2
- 砂糖 小さじ1/2

## 作り方
1. 食材を食べやすい大きさに切る。
2. フライパンで8分ほど焼く。

## 加熱条件
予熱：なし
180℃ 10分

## コツ・注意点
加熱時間は食材の大きさに合わせて調整する。`

export function parseRecipe(text: string): Recipe {
  const recipe = newRecipe()
  const unknown: string[] = [], tips: string[] = []
  let section = '', group = '', previousStep = false
  for (const raw of text.split(/\r?\n/)) {
    const original = raw.trim()
    const line = original.normalize('NFKC').replace(/([\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}ー々]) +(?=[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}ー々])/gu,'$1').replace(/^#{1,6}\s*/,'').replace(/^(?:[-*・•]\s*)/,'').replace(/\*\*/g,'').trim()
    if (!line || /^[-=_]{3,}$/.test(line) || /^\|?\s*[:\s|-]+\|?$/.test(line)) continue
    const heading = line.replace(/^【|】$/g,'').replace(/[:：]\s*$/,'')
    const ingredientHeading = heading.match(/^(材料(?:[・/]調味料)?|食材)(?:\s*[（(]?\s*(\d+(?:\.\d+)?)\s*人(?:前|分)?\s*[）)]?)?$/)
    if (ingredientHeading) {
      section = '材料'; group = ''
      if (ingredientHeading[2]) recipe.diners = ingredientHeading[2]
      continue
    }
    if (/^(調味料|合わせ調味料|衣|下味|仕上げ|[A-Z][:：].+)$/.test(heading)) {
      section = '調味料'; group = heading === '調味料' ? '' : heading; continue
    }
    if (/^(作り方|手順|工程|調理手順|作りかた)$/.test(heading)) {section = '手順'; previousStep = false; continue}
    if (/^(コツ|ポイント|注意点|コツ[・と／/]注意点|コツ・ポイント)$/.test(heading)) {section = 'コツ'; continue}
    if (/^(加熱条件|調理条件)$/.test(heading)) {section = '加熱'; continue}
    if (/^\|\s*(材料|食材|調味料|名称|品名)\s*\|/.test(line)) continue
    const serving = line.match(/^(?:(?:人数|分量)\s*:\s*)?(\d+(?:\.\d+)?)\s*人(?:前|分)?$/)
    if (serving) {recipe.diners = serving[1]; continue}
    const minutes = line.match(/^(?:調理時間|所要時間)\s*[: ]\s*(?:約\s*)?(\d+(?:\.\d+)?)\s*分$/)
    if (minutes) {recipe.minutes = minutes[1]; continue}
    const title = line.match(/^(?:料理名|タイトル|レシピ名)\s*:\s*(.+)$/)
    if (title) {recipe.title = title[1]; continue}
    const metadata = line.match(/^(メモ|出典|参考URL)\s*:\s*(.+)$/i)
    if (metadata) {
      if (metadata[1] === 'メモ') recipe.memo = metadata[2]
      else if (metadata[1] === '出典') recipe.source = metadata[2]
      else recipe.url = metadata[2]
      continue
    }
    const preheat = line.match(/^予熱\s*:?\s*(あり|有り|なし|不要)(.*)$/)
    if (preheat) {
      recipe.heating ??= {...newHeating(),stages:[]}
      recipe.heating.preheat = /なし|不要/.test(preheat[1]) ? 'なし' : 'あり'
      recipe.heating.preheatDetail = preheat[2].trim()
      continue
    }
    const temp = line.match(/(\d+(?:\.\d+)?)\s*(?:°\s*C|℃|度)/i)
    const duration = line.match(/(\d+(?:\.\d+)?)\s*分/)
    if (temp || section === '加熱' && duration) {
      recipe.heating ??= {...newHeating(),stages:[]}
      recipe.heating.stages.push({temperature:temp?.[1] ?? '',time:duration?.[1] ?? '',note:original})
      if (section === '加熱') continue
    }
    const numbered = line.match(/^(?:\d+\s*[.)、:]|手順\s*\d+[:：]?)\s*(.+)$/)
    if ((numbered && section !== 'コツ') || section === '手順') {
      if (!numbered && previousStep && /^\s{2,}\S/.test(raw)) recipe.steps[recipe.steps.length-1].text += '\n' + original
      else recipe.steps.push(newStep(numbered?.[1] ?? line))
      previousStep = true; continue
    }
    if (section === 'コツ') {tips.push(line); continue}
    const item = !section || section === '材料' || section === '調味料'
      ? parseIngredient(line,section === '調味料' ? '調味料' : '材料') : null
    if (!recipe.title && !section && (/^#\s/.test(original) || !/^[・*|-]/.test(original) && line.length <= 60 && !item)) {
      recipe.title = line; continue
    }
    if (item) {
      recipe.ingredients.push({...item,kind:isSeasoning(item.name) ? '調味料' : item.kind,group})
      continue
    }
    unknown.push(original)
  }
  recipe.tips = tips.join('\n')
  recipe.unclassified = unknown.join('\n')
  return recipe
}
export function suggest(recipe: Recipe) {
  const corpus = [recipe.title, ...recipe.tools, ...recipe.ingredients.map(item => item.name)].join(' ')
  const suggestions = ['ノンフライヤー','フライパン','電子レンジ','オーブン','冷凍食品'].filter(tag => corpus.includes(tag))
  if (/COSORI/i.test(corpus)) suggestions.push('ノンフライヤー')
  if (/鶏|チキン/.test(corpus)) suggestions.push('鶏肉')
  if (/豚|ポーク/.test(corpus)) suggestions.push('豚肉')
  if (/牛肉|ビーフ/.test(corpus)) suggestions.push('牛肉')
  if (asPositive(recipe.minutes) && Number(recipe.minutes) <= 15) suggestions.push('時短')
  const category = /汁|スープ|ポタージュ/.test(recipe.title) ? 'スープ・汁物'
    : /丼|炊き込み|おにぎり/.test(recipe.title) ? 'ご飯もの'
      : /うどん|そば|パスタ|ラーメン/.test(recipe.title) ? '麺類'
        : /照り焼き|煮物/.test(recipe.title) ? '和食' : ''
  return {category, tags:[...new Set(suggestions)]}
}
export function duplicates(imagesText: string[]) {
  const seen = new Set<string>(), repeated = new Set<string>()
  for (const page of imagesText) {
    const lines = new Set(page.split('\n').map(x => x.trim()).filter(x => x.length >= 4))
    for (const line of lines) { if (seen.has(line)) repeated.add(line); seen.add(line) }
  }
  return [...repeated]
}
export function safeUrl(input: string) {
  try { const url = new URL(input); return ['http:','https:'].includes(url.protocol) ? url.href : '' } catch { return '' }
}
