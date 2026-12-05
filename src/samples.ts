import { newIngredient, newRecipe, newStep, localDate, type Recipe } from './model'
type Row = [string,string,string, ('調味料')?]
function sample(key: string, title: string, category: string, minutes: string, diners: string, tags: string[], rows: Row[], steps: string[], rating: number, favorite: boolean): Recipe {
  const recipe = {...newRecipe(), id:'sample-'+key, title, category, minutes, diners, tags, favorite, sample:true, photo:'sample:'+key}
  recipe.ingredients = rows.map(([name,quantity,unit,kind]) => ({...newIngredient(kind), name, quantity, unit}))
  recipe.steps = steps.map(newStep)
  recipe.records = [{id:'sample-record-'+key,date:localDate(),diners,weight:'',photo:'',heating:null,ingredients:recipe.ingredients,rating,impression:'サンプルの調理記録です。',good:'',improve:''}]
  return recipe
}
export function samples(): Recipe[] {
  return [
    sample('teriyaki','鶏もも肉の照り焼き','和食','25','2',['鶏肉','フライパン','簡単'],
      [['鶏もも肉','300','g'],['長ねぎ','1/2','本'],['しょうゆ','2','大さじ','調味料'],['みりん','1と1/2','大さじ','調味料'],['砂糖','1/2','大さじ','調味料']],
      ['鶏もも肉をひと口大に切り、長ねぎは斜め切りにする。','フライパンに鶏もも肉を皮目から入れ、中火で6分ほど焼く。裏返して中まで火を通す。','長ねぎと調味料を加え、たれにとろみがつくまで絡める。'],5,true),
    sample('salmon','サーモンとアボカドの丼','ご飯もの','15','2',['時短','簡単'],
      [['刺身用サーモン','180','g'],['アボカド','1','個'],['ご飯','300','g'],['しょうゆ','1','大さじ','調味料'],['ごま油','1','小さじ','調味料']],
      ['サーモンとアボカドを食べやすい大きさに切る。','しょうゆとごま油で具材を和え、ご飯に盛り付ける。'],4,false),
    sample('soup','かぼちゃのポタージュ','スープ・汁物','30','4',['作り置き'],
      [['かぼちゃ','400','g'],['玉ねぎ','1/2','個'],['牛乳','300','ml'],['バター','10','g','調味料'],['塩','','少々','調味料']],
      ['かぼちゃと玉ねぎを薄切りにして、バターで玉ねぎを炒める。','かぼちゃと水を加えて15分煮る。柔らかくなったら滑らかにつぶし、牛乳を加えて温める。'],5,true),
  ]
}
