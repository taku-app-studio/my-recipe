import { describe, expect, it } from 'vitest'
import { asPositive, duplicates, matches, numbers, parseRecipe, recipeText, safeUrl, scaleIngredient, template, weightFactor } from '../src/domain'
import { newIngredient, newRecipe, now } from '../src/model'
import { backupText, emptyStore, mergeBackup, readBackup } from '../src/storage'

describe('分量換算',()=>{
  it('日本語の分数、小数と範囲を扱う',()=>{
    expect(numbers('１と１／２')).toEqual([1.5])
    expect(numbers('1½')).toEqual([1.5])
    expect(numbers('½')).toEqual([0.5])
    expect(numbers('100～150')).toEqual([100,150])
    expect(numbers('0.2')).toEqual([0.2])
    expect(numbers('1/0')).toBeNull()
    expect(asPositive('0')).toBeNull()
  })
  it('元分量を保持し、少量や範囲を丸める',()=>{
    const item={...newIngredient(),quantity:'1/2',unit:'大さじ'}
    expect(scaleIngredient(item,1.5,'practical').quantity).toBe('3/4')
    expect(scaleIngredient(item,1,'exact',true)).toMatchObject({quantity:'1.5',unit:'小さじ'})
    expect(item.quantity).toBe('1/2')
    expect(scaleIngredient({...item,quantity:'100〜150',unit:'g'},2,'exact').quantity).toBe('200〜300')
    expect(scaleIngredient({...item,quantity:'0.001'},0.5,'practical').quantity).toBe('0.0005')
    expect(scaleIngredient({...item,exclude:true},2,'exact').quantity).toBe('1/2')
    expect(scaleIngredient({...item,quantity:'',unit:'少々'},2,'exact').unit).toBe('少々')
  })
  it('gとkgだけで重量比を求める',()=>{
    const item={...newIngredient(),quantity:'300',unit:'g'}
    expect(weightFactor(item,'340','g')).toBeCloseTo(340/300)
    expect(weightFactor(item,'0.34','kg')).toBeCloseTo(340/300)
    expect(weightFactor({...item,unit:'ml'},'340','g')).toBeNull()
    expect(weightFactor({...item,quantity:'0'},'340','g')).toBeNull()
    expect(weightFactor({...item,quantity:'300〜400'},'340','g')).toBeNull()
  })
})
describe('取り込みと検索',()=>{
  it('標準書式から人数、調味料、手順、加熱条件を抽出する',()=>{
    const recipe=parseRecipe(template)
    expect(recipe.title).toBe('料理名')
    expect(recipe.diners).toBe('2')
    expect(recipe.minutes).toBe('20')
    expect(recipe.ingredients[2]).toMatchObject({kind:'調味料',name:'しょうゆ',quantity:'1と1/2',unit:'大さじ'})
    expect(recipe.ingredients[3]).toMatchObject({quantity:'1/2',unit:'小さじ'})
    expect(recipe.steps).toHaveLength(2)
    expect(recipe.heating?.stages[0]).toMatchObject({temperature:'180',time:'10'})
    expect(recipe.heating?.preheat).toBe('なし')
    expect(matches(recipe,'鶏もも　玉ねぎ')).toBe(true)
    expect(matches(recipe,'鶏もも 牛肉')).toBe(false)
    expect(parseRecipe(recipeText(recipe)).ingredients).toHaveLength(4)
  })
  it('Markdown表と未分類の行を保持する',()=>{
    const recipe=parseRecipe('# 煮物\n## 材料（2人分）\n| 材料 | 分量 | 単位 | 補足 |\n| --- | --- | --- | --- |\n| 人参 | 1/2 | 本 | 大きめ |\n知らない入力\n## A：合わせ調味料\n醤油 小さじ1/2')
    expect(recipe.ingredients).toHaveLength(2)
    expect(recipe.ingredients[0]).toMatchObject({name:'人参',quantity:'1/2',unit:'本',note:'大きめ'})
    expect(recipe.ingredients[1]).toMatchObject({kind:'調味料',group:'A:合わせ調味料'})
    expect(recipe.unclassified).toBe('知らない入力')
    expect(duplicates(['山椒ひとつまみ\nしょうゆ', 'しょうゆ\n長ねぎ半分'])).toEqual(['しょうゆ'])
    expect(safeUrl('javascript:alert(1)')).toBe('')
  })
  it('混在した材料欄から味の素とテーブルコショウを調味料として取り込む',()=>{
    const recipe=parseRecipe([
      '# 卵炒め','## 材料・調味料（2人分）','- 卵 2個','- 味の素® … ３振り',
      '- テーブルコショウ少々','- テーブルこしょー ひと振り','- 味の素の冷凍餃子 1袋',
    ].join('\n'))
    expect(recipe.diners).toBe('2')
    expect(recipe.ingredients.map(({kind,name,quantity,unit})=>[kind,name,quantity,unit])).toEqual([
      ['材料','卵','2','個'],['調味料','味の素®','3','振'],['調味料','テーブルコショウ','','少々'],
      ['調味料','テーブルこしょー','1','振'],['材料','味の素の冷凍餃子','1','袋'],
    ])
    expect(recipe.unclassified).toBe('')
  })
  it('見出しのない表と分量が空欄の調味料を取り込む',()=>{
    const recipe=parseRecipe('# 炒め物\n| S&B ﾃｰ ﾌﾞﾙｺｼｮｰ | 2〜3ふり |\n味 の 素\n| 醤油 | 小さじ1/2 |\n不明な項目')
    expect(recipe.ingredients).toMatchObject([
      {kind:'調味料',name:'S&B テーブルコショー',quantity:'2〜3',unit:'振'},
      {kind:'調味料',name:'味の素',quantity:'',unit:''},
      {kind:'調味料',name:'醤油',quantity:'1/2',unit:'小さじ'},
    ])
    expect(recipe.unclassified).toBe('不明な項目')
  })
})
describe('バックアップ',()=>{
  it('写真・下書きを含むJSONを復元する',()=>{
    const store=emptyStore()
    const item={...newRecipe(),title:'写真付き',photo:'data:image/jpeg;base64,YWJj'}
    store.recipes=[item];store.draft=newRecipe()
    expect(readBackup(backupText(store))).toEqual(store)
  })
  it('不正なレコードと未知のバージョンを拒否する',()=>{
    const bad={...newRecipe(),photo:'data:image/svg+xml;base64,AAA'}
    expect(()=>readBackup(backupText({...emptyStore(),recipes:[bad]}))).toThrow()
    expect(()=>readBackup(backupText(emptyStore()).replace('"version":1','"version":200'))).toThrow()
    expect(()=>readBackup(backupText({...emptyStore(),recipes:[newRecipe(),{...newRecipe(),records:[{} as never]}]}))).toThrow()
  })
  it('追加復元で同一IDを上書きしない',()=>{
    const recipe=newRecipe()
    const current={...emptyStore(),recipes:[{...recipe,title:'現在',deleted:now()}]}
    const incoming={...emptyStore(),recipes:[{...recipe,title:'過去'},newRecipe()]}
    expect(mergeBackup(current,incoming).recipes).toHaveLength(2)
    expect(mergeBackup(current,incoming).recipes[0].title).toBe('現在')
  })
})
