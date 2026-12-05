import { useState } from 'react'
import { ArrowDownWideNarrow, ArrowRight, BookOpen, CalendarDays, ChefHat, Clock3, CookingPot, Grid2X2, Heart,
  LayoutList, Plus, Search, SlidersHorizontal, Soup, Star, UsersRound, Utensils, X } from 'lucide-react'
import { matches, rating } from './domain'
import { asset, type Recipe, type Store } from './model'
import { Empty, Photo } from './ui'

type Props = {store:Store;favoriteOnly:boolean;onOpen:(id:string)=>void;onAdd:()=>void;onFavorite:(id:string)=>void;onView:(view:'cards'|'list')=>void}
const sortOptions = [
  ['new','登録が新しい順'],['updated','更新が新しい順'],['recent','最近作った順'],
  ['often','よく作る順'],['name','料理名順'],['time','調理時間が短い順'],['rating','評価が高い順']
]
const categoryIcons: Record<string,typeof Utensils> = {'すべて':Grid2X2,'和食':CookingPot,'洋食':Utensils,'中華':ChefHat,'ご飯もの':Soup,'スープ・汁物':Soup}
const featuredCategories = ['和食','洋食','中華','ご飯もの','麺類','スープ・汁物']
const latestDate = (recipe: Recipe) => recipe.records.map(x=>x.date).sort().at(-1) ?? ''

export default function Home({store,favoriteOnly,onOpen,onAdd,onFavorite,onView}: Props) {
  const [query,setQuery] = useState('')
  const [category,setCategory] = useState('')
  const [sort,setSort] = useState('new')
  const [tag,setTag] = useState('')
  const [maxTime,setMaxTime] = useState('')
  const [minRating,setMinRating] = useState('')
  const [favorites,setFavorites] = useState(false)
  const [filter,setFilter] = useState(false)
  const [addedAfter,setAddedAfter] = useState('')
  const [updatedAfter,setUpdatedAfter] = useState('')
  const recipes = store.recipes.filter(recipe=>!recipe.deleted)
  const displayed = recipes.filter(recipe=>(!favoriteOnly&&!favorites||recipe.favorite) && (!category||recipe.category===category)
    && (!tag||recipe.tags.includes(tag)) && (!maxTime||!!recipe.minutes&&Number(recipe.minutes)<=Number(maxTime))
    && (!minRating||rating(recipe)>=Number(minRating)) && (!addedAfter||recipe.created.slice(0,10)>=addedAfter)
    && (!updatedAfter||recipe.updated.slice(0,10)>=updatedAfter) && matches(recipe,query))
  const filtersApplied = Number(!!tag)+Number(!!maxTime)+Number(!!minRating)+Number(favorites)+Number(!!addedAfter)+Number(!!updatedAfter)
  displayed.sort((a,b)=>{
    switch(sort) {
      case 'name':return a.title.localeCompare(b.title,'ja')
      case 'updated':return b.updated.localeCompare(a.updated)
      case 'recent':return latestDate(b).localeCompare(latestDate(a))
      case 'often':return b.records.length-a.records.length
      case 'time':return Number(a.minutes||Infinity)-Number(b.minutes||Infinity)
      case 'rating':return rating(b)-rating(a)
      default:return (Number(!!a.sample)-Number(!!b.sample)) || (a.sample&&b.sample ? 0 : b.created.localeCompare(a.created))
    }
  })
  const view = store.settings.view
  const chips = ['',...featuredCategories.filter(item=>store.categories.includes(item))]
  if (category && !chips.includes(category)) chips.push(category)
  return <>
    <header className="home-header">
      <div><p className="eyebrow"><span/> {favoriteOnly?'YOUR FAVORITES':'MY KITCHEN JOURNAL'}</p>
        <h1>{favoriteOnly?'お気に入り':'レシピ帳'}</h1>
        <p className="page-subtitle">{favoriteOnly?'また作りたい、大切なレシピ。':'作って、残して、育てる。わたしだけのレシピ帳。'}</p>
      </div>
      <div className="today"><CalendarDays size={16}/>{new Intl.DateTimeFormat('ja-JP',{month:'long',day:'numeric',weekday:'short'}).format(new Date())}</div>
    </header>
    {!favoriteOnly&&<section className="hero">
      <div className="hero-photo" style={{backgroundImage:`url("${asset('images/hero.webp')}")`}}/>
      <div className="hero-copy"><div className="hero-kicker"><ChefHat size={16}/> わたしのキッチン</div>
        <h2>今日、なに作ろう？</h2>
        <p>自分のレシピも、気になるレシピも。<br/>お気に入りの一皿をここに。</p>
        <button className="btn hero-button" onClick={onAdd}><Plus size={19}/> レシピを登録 <ArrowRight size={17}/></button>
      </div>
    </section>}
    <section className="collection" aria-label="レシピ一覧">
      <div className="section-title collection-heading"><div className="row"><BookOpen size={23}/><h2>{favoriteOnly?'お気に入りのレシピ':'マイレシピ'}</h2><span className="count">{displayed.length} 件</span></div>
        <div className="toggle-group" aria-label="表示形式">
          <button aria-label="カード表示" aria-pressed={view==='cards'} onClick={()=>onView('cards')}><Grid2X2 size={17}/></button>
          <button aria-label="リスト表示" aria-pressed={view==='list'} onClick={()=>onView('list')}><LayoutList size={18}/></button>
        </div>
      </div>
      <div className="search-tools">
        <label className="search"><Search size={20}/><input aria-label="レシピを検索" placeholder="料理名、食材、タグで検索…" value={query} onChange={event=>setQuery(event.target.value)}/>
          {query&&<button className="icon-btn small" onClick={()=>setQuery('')} aria-label="検索をクリア"><X size={17}/></button>}</label>
        <button className={'btn light filter-button '+(filter?'active':'')} aria-expanded={filter} onClick={()=>setFilter(!filter)}><SlidersHorizontal size={18}/><span>絞り込み{filtersApplied?' ('+filtersApplied+')':''}</span></button>
        <label className="sort-control"><ArrowDownWideNarrow size={18}/><select aria-label="並べ替え" value={sort} onChange={e=>setSort(e.target.value)}>{sortOptions.map(([value,label])=><option key={value} value={value}>{label}</option>)}</select></label>
      </div>
      {filter&&<div className="panel form-grid filters">
        <label className="field"><span>カテゴリー</span><select value={category} onChange={e=>setCategory(e.target.value)}><option value="">すべて</option>{store.categories.map(x=><option key={x}>{x}</option>)}</select></label>
        <label className="field"><span>タグ</span><select value={tag} onChange={e=>setTag(e.target.value)}><option value="">すべて</option>{store.tags.map(x=><option key={x}>{x}</option>)}</select></label>
        <label className="field"><span>調理時間（分以内）</span><input type="number" min="1" value={maxTime} onChange={e=>setMaxTime(e.target.value)}/></label>
        <label className="field"><span>評価</span><select value={minRating} onChange={e=>setMinRating(e.target.value)}><option value="">すべて</option>{[5,4,3,2,1].map(x=><option key={x} value={x}>星 {x} 以上</option>)}</select></label>
        <label className="field"><span>登録日（以降）</span><input type="date" value={addedAfter} onChange={e=>setAddedAfter(e.target.value)}/></label>
        <label className="field"><span>更新日（以降）</span><input type="date" value={updatedAfter} onChange={e=>setUpdatedAfter(e.target.value)}/></label>
        {!favoriteOnly&&<label className="check"><input type="checkbox" checked={favorites} onChange={e=>setFavorites(e.target.checked)}/>お気に入りのみ</label>}
        <button className="btn light" onClick={()=>{setTag('');setMaxTime('');setMinRating('');setFavorites(false);setCategory('');setAddedAfter('');setUpdatedAfter('')}}>条件をリセット</button>
      </div>}
      <div className="category-chips" aria-label="カテゴリー">{chips.map(value=>{
        const Icon=categoryIcons[value||'すべて']??Utensils
        return <button key={value} className={'chip '+(category===value?'selected':'')} onClick={()=>setCategory(value)} aria-pressed={category===value}>
          <Icon size={15}/>{value||'すべて'}</button>
      })}</div>
      {displayed.length===0?<Empty icon={favoriteOnly?<Heart size={29}/>:<BookOpen size={29}/>} title={recipes.length?'該当するレシピがありません':'レシピを登録しましょう'}>
        {!recipes.length&&<button className="btn primary" onClick={onAdd}><Plus size={17}/> レシピを登録</button>}</Empty>
        :<div className={view==='cards'?'recipe-grid':'recipe-list'}>{displayed.map(recipe=><article className="recipe-card" key={recipe.id}>
          <button className="recipe-open" onClick={()=>onOpen(recipe.id)} aria-label={recipe.title+'を開く'}>
            <div className="card-image"><Photo value={recipe.photo} alt={recipe.title}/>
              {recipe.category&&<span className="category-label">{recipe.category}</span>}</div>
            <div className="card-body"><h3>{recipe.title}</h3>
              <div className="card-meta">{recipe.minutes&&<span><Clock3 size={15}/>{recipe.minutes}分</span>}{recipe.diners&&<span><UsersRound size={15}/>{recipe.diners}人分</span>}
                {rating(recipe)>0&&<span className="points"><Star size={14} fill="currentColor"/>{rating(recipe).toFixed(1)}</span>}</div>
              <div className="card-tags">{recipe.tags.slice(0,2).map(value=><span key={value}>{value}</span>)}{recipe.sample&&<span className="sample-label">サンプル</span>}</div>
            </div>
          </button>
          <button className={'favorite-button '+(recipe.favorite?'favorited':'')} onClick={()=>onFavorite(recipe.id)} aria-pressed={recipe.favorite}
            aria-label={recipe.title+(recipe.favorite?'のお気に入りを解除':'をお気に入りに追加')}><Heart size={19} fill={recipe.favorite?'currentColor':'none'}/></button>
        </article>)}</div>}
    </section>
  </>
}
