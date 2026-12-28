import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { fetchRecipes, matchRecipes, type Recipe, type RecipeMatch } from './api'
import { COMMON, groupIngredients } from './pantry'

const PANTRY_KEY = 'what-can-i-cook:pantry'
const CATEGORY_ICON: Record<string, string> = {
  Breakfast: '🍳', Pasta: '🍝', 'Rice & grains': '🍚',
  Sandwiches: '🥪', Salads: '🥗', Soups: '🥣', 'Quick meals': '🍜',
  'Snacks & sweets': '🍓',
}
const EQUIPMENT_ICON: Record<Recipe['equipment'], string> = { 'No cook': '✳', Microwave: '◫', Stovetop: '♨', Oven: '◉' }

function loadPantry(): string[] {
  try {
    const data: unknown = JSON.parse(localStorage.getItem(PANTRY_KEY) ?? '[]')
    return Array.isArray(data) ? Array.from(new Set(data.filter((v): v is string => typeof v === 'string' && v.length <= 100).map(v => v === 'tuna' ? 'canned tuna' : v))).slice(0, 150) : []
  } catch { return [] }
}

function Dialog({ children, close, titleId, className = '' }: { children: ReactNode; close: () => void; titleId: string; className?: string }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const dialog = ref.current
    dialog?.showModal()
    return () => { dialog?.close() }
  }, [])
  return <dialog ref={ref} className={className} onCancel={event => { event.preventDefault(); close() }} onClick={event => { if (event.target === event.currentTarget) close() }} aria-labelledby={titleId}>{children}</dialog>
}

function RecipeCard({ recipe, match, onOpen }: { recipe: Recipe; match?: RecipeMatch; onOpen: () => void }) {
  const complete = match?.match_percentage === 100
  return <article className={'recipe-card' + (complete ? ' complete' : '')}>
    <div className="card-top">
      <div className="recipe-icon" aria-hidden="true">{CATEGORY_ICON[recipe.category] || '🥘'}</div>
      <div className="recipe-meta"><span className="time">◷ {recipe.minutes} min</span><span className="equipment">{EQUIPMENT_ICON[recipe.equipment]} {recipe.equipment}</span></div>
    </div>
    <div className="card-title"><span className="category">{recipe.category}</span><h3>{recipe.name}</h3></div>
    {match ? <>
      <div className="match-label"><span>{complete ? 'Ready to cook!' : 'Ingredient match'}</span><strong>{match.match_percentage}%</strong></div>
      <div className="meter" role="progressbar" aria-label={recipe.name + ' ingredient coverage'} aria-valuemin={0} aria-valuemax={100} aria-valuenow={match.match_percentage}><div style={{ width: match.match_percentage + '%' }} /></div>
      <p className="ingredient-note">{complete ? 'You have everything on the list.' : <><strong>Missing:</strong> {match.missing_ingredients.join(', ')}</>}</p>
    </> : <p className="ingredient-note">{recipe.ingredients.length} ingredients · {recipe.ingredients.slice(0, 3).join(', ')}{recipe.ingredients.length > 3 ? '…' : ''}</p>}
    <button className="recipe-link" onClick={onOpen}>Let's cook <span aria-hidden="true">↗</span></button>
  </article>
}

function RecipeDialog({ recipe, match, close }: { recipe: Recipe; match?: RecipeMatch; close: () => void }) {
  return <Dialog close={close} titleId="recipe-title">
    <div className="dialog-inner">
      <button className="close" onClick={close} aria-label="Close recipe">×</button>
      <div className="recipe-icon" aria-hidden="true">{CATEGORY_ICON[recipe.category] || '🥘'}</div>
      <p className="category">{recipe.category} · {recipe.minutes} min · {recipe.equipment}</p>
      <h2 id="recipe-title">{recipe.name}</h2>
      <h3>Ingredients</h3>
      <ul className="detail-ingredients">{recipe.ingredients.map(item => {
        const have = match?.matched_ingredients.includes(item)
        return <li key={item}><span className={have ? 'available-dot' : 'ingredient-dot'} aria-hidden="true">{have ? '✓' : '•'}</span>{item}{match && !have ? <small>missing</small> : null}</li>
      })}</ul>
      <h3>How to make it</h3>
      <ol className="steps">{recipe.steps.map(step => <li key={step}>{step}</li>)}</ol>
      <p className="detail-foot">Cooking times are approximate. Water is assumed available. Follow package directions and use appliances only where permitted.</p>
    </div>
  </Dialog>
}

function IngredientBrowser({ ingredients, pantry, toggle, close }: { ingredients: string[]; pantry: string[]; toggle: (item: string) => void; close: () => void }) {
  const [search, setSearch] = useState('')
  const filtered = ingredients.filter(i => i.includes(search.trim().toLowerCase()))
  const groups = groupIngredients(filtered)
  return <Dialog close={close} titleId="browse-title" className="browse-dialog">
    <div className="dialog-inner browse-inner">
      <button className="close" onClick={close} aria-label="Close ingredient browser">×</button>
      <h2 id="browse-title">Stock your pantry</h2>
      <p className="dialog-subtitle">Choose from {ingredients.length} ingredients you might already have.</p>
      <label className="search-wrap browser-search"><span aria-hidden="true">⌕</span><input aria-label="Search all ingredients" placeholder="Search ingredients…" value={search} onChange={e => setSearch(e.target.value)} /></label>
      <div className="browse-groups">{groups.map(([group, items]) => <section className="ingredient-group" key={group}>
        <h3>{group} <span>({items.length})</span></h3>
        <div className="chips">{items.map(item => <button className={'chip' + (pantry.includes(item) ? ' chosen' : '')} key={item} onClick={() => toggle(item)} aria-pressed={pantry.includes(item)}><span aria-hidden="true">{pantry.includes(item) ? '✓' : '+'}</span>{item}</button>)}</div>
      </section>)}
      {!groups.length && <p className="empty-pantry">No matching ingredients. Try a different search.</p>}</div>
      <div className="browse-footer"><span>{pantry.length} selected</span><button className="primary-button" onClick={close}>Done</button></div>
    </div>
  </Dialog>
}

export default function App() {
  const [catalog, setCatalog] = useState<Recipe[]>([])
  const [pantry, setPantry] = useState<string[]>(loadPantry)
  const [query, setQuery] = useState('')
  const [matches, setMatches] = useState<RecipeMatch[]>([])
  const [readyOnly, setReadyOnly] = useState(false)
  const [quickOnly, setQuickOnly] = useState(false)
  const [equipment, setEquipment] = useState('Any equipment')
  const [open, setOpen] = useState<Recipe | null>(null)
  const [browse, setBrowse] = useState(false)
  const [limit, setLimit] = useState(12)
  const [catalogLoading, setCatalogLoading] = useState(true)
  const [matching, setMatching] = useState(false)
  const [catalogError, setCatalogError] = useState('')
  const [matchError, setMatchError] = useState('')
  const [retry, setRetry] = useState(0)

  useEffect(() => {
    const controller = new AbortController()
    setCatalogLoading(true); setCatalogError('')
    fetchRecipes(controller.signal).then(setCatalog).catch(() => {
      if (!controller.signal.aborted) setCatalogError('Could not load recipes. If running locally, use bash start.sh from the project folder and open the URL it prints. If the site is hosted, try again in a moment.')
    }).finally(() => { if (!controller.signal.aborted) setCatalogLoading(false) })
    return () => controller.abort()
  }, [retry])

  useEffect(() => {
    try { localStorage.setItem(PANTRY_KEY, JSON.stringify(pantry)) } catch { /* storage may be disabled */ }
    setMatchError('')
    if (!pantry.length) { setMatches([]); setMatching(false); setReadyOnly(false); return }
    const controller = new AbortController()
    setMatching(true)
    matchRecipes(pantry, controller.signal).then(setMatches).catch(() => {
      if (!controller.signal.aborted) { setMatches([]); setMatchError('Could not match your ingredients. Please try again.') }
    }).finally(() => { if (!controller.signal.aborted) setMatching(false) })
    return () => controller.abort()
  }, [pantry, retry])

  useEffect(() => { setLimit(12) }, [pantry, equipment, readyOnly, quickOnly])
  const allIngredients = useMemo(() => Array.from(new Set(catalog.flatMap(r => r.ingredients))).sort(), [catalog])
  const suggestions = (query.trim() ? allIngredients.filter(item => item.includes(query.trim().toLowerCase())) : COMMON.filter(item => allIngredients.includes(item))).filter(item => !pantry.includes(item))
  const matchById = useMemo(() => new Map(matches.map(r => [r.id, r])), [matches])
  const source: Recipe[] = pantry.length ? matches : catalog
  const visible = source.filter(r => (equipment === 'Any equipment' || r.equipment === equipment) && (!quickOnly || r.minutes <= 15) && (!readyOnly || matchById.get(r.id)?.match_percentage === 100))
  const readyCount = matches.filter(r => r.match_percentage === 100 && (equipment === 'Any equipment' || r.equipment === equipment) && (!quickOnly || r.minutes <= 15)).length

  function toggle(item: string) { setPantry(p => p.includes(item) ? p.filter(v => v !== item) : [...p, item]) }
  function add(item: string) { setPantry(p => p.includes(item) ? p : [...p, item]); setQuery('') }
  function clear() { setPantry([]); setReadyOnly(false) }

  return <div className="app-shell">
    <header className="site-header">
      <div className="header-inner">
        <div className="brand"><span className="brand-icon" aria-hidden="true">🍳</span><span>what can i cook<span className="brand-question">?</span><small>@ Columbia dorms</small></span></div>
        <span className="header-note">Student-made • Not an official Columbia site</span>
      </div>
    </header>
    <main className="main">
      <section className="intro">
        <div className="intro-copy">
          <p className="hero-kicker">Dorm kitchen edition</p>
          <h1>What can I cook?<br/><em>@ Columbia dorms</em></h1>
          <p>Mini fridge, busy days, and a few ingredients. Find something delicious with what’s already in your kitchen.</p>
          <div className="hero-stats"><span><strong>{catalog.length || '50'}</strong> recipes</span><span><strong>{allIngredients.length || '88'}</strong> ingredients</span><span>✳ made for small kitchens</span></div>
          <a href="#pantry" className="hero-button">Find something to cook <span aria-hidden="true">↓</span></a>
        </div>
        <div className="hero-picture"><img src="/images/dorm-breakfast.webp" alt="A plate of scrambled eggs, blueberries, and a blueberry muffin on floral bedding" /><span className="photo-note">a little dorm cooking ♡</span></div>
      </section>
      <div className="workspace" id="pantry">
        <aside className="pantry-panel" aria-label="Ingredient picker">
          <div className="panel-heading"><div><h2>My dorm pantry <span aria-hidden="true">♡</span></h2><p>What do you have on hand?</p></div><span className="count">{pantry.length}</span></div>
          <label htmlFor="ingredient-search" className="label">Find an ingredient</label>
          <div className="search-wrap"><span aria-hidden="true">⌕</span><input id="ingredient-search" placeholder="e.g. ramen, eggs…" value={query} onChange={e => setQuery(e.target.value)} onKeyDown={e => { if (e.key === 'Enter' && suggestions[0]) { e.preventDefault(); add(suggestions[0]) } }} autoComplete="off" /></div>
          <div className="pantry-section"><div className="small-heading"><span>In your kitchen</span>{pantry.length > 0 && <button className="text-button" onClick={clear}>Clear all</button>}</div>
            {pantry.length ? <div className="chips">{pantry.map(item => <button className="chip chosen" key={item} onClick={() => toggle(item)} aria-label={'Remove ' + item}>{item}<span aria-hidden="true">×</span></button>)}</div> : <p className="empty-pantry">Add ingredients from the suggestions below.</p>}
          </div>
          <div className="pantry-section suggested"><p className="small-heading">{query.trim() ? 'Search results' : 'College staples'}</p>
            <div className="chips">{suggestions.map(item => <button className="chip" key={item} onClick={() => add(item)} aria-label={'Add ' + item}><span aria-hidden="true">+</span>{item}</button>)}</div>
            {!suggestions.length && <p className="empty-pantry">{query ? 'No ingredient matches.' : 'All common ingredients are selected.'}</p>}
            <button className="browse-button" onClick={() => setBrowse(true)} disabled={!allIngredients.length}>Browse all {allIngredients.length || ''} ingredients <span aria-hidden="true">↗</span></button>
          </div>
          <div className="pantry-tip"><strong><span aria-hidden="true">✳</span> Dorm kitchen tip</strong><p>Only select the ingredients you actually have. You can filter by microwave, no-cook, or shared kitchen equipment.</p></div>
        </aside>
        <section className="results" aria-labelledby="results-heading">
          <div className="results-heading"><div><h2 id="results-heading">{pantry.length ? 'Your best matches' : 'What’s cooking?'}</h2><p>{pantry.length ? 'Ranked by ingredients you already have.' : 'Pick ingredients to find your best matches, or browse all recipes.'}</p></div><span className="result-count" aria-live="polite">{matching || catalogLoading ? 'Loading…' : visible.length + ' recipes'}</span></div>
          <div className="filters"><div className="filter-group"><button className={!readyOnly ? 'filter active' : 'filter'} aria-pressed={!readyOnly} onClick={() => setReadyOnly(false)}>All {pantry.length ? 'matches' : 'recipes'}</button><button className={readyOnly ? 'filter active' : 'filter'} aria-pressed={readyOnly} disabled={!pantry.length} onClick={() => setReadyOnly(true)}>Ready now {pantry.length ? '(' + readyCount + ')' : ''}</button></div>
            <div className="filter-tools"><button className={'quick-filter' + (quickOnly ? ' selected' : '')} aria-pressed={quickOnly} onClick={() => setQuickOnly(v => !v)}>◷ 15 min or less</button><label className="category-filter"><span className="visually-hidden">Cooking equipment</span><select value={equipment} onChange={e => setEquipment(e.target.value)}>{['Any equipment','No cook','Microwave','Stovetop','Oven'].map(item => <option key={item}>{item}</option>)}</select></label></div></div>
          {catalogError || matchError ? <div className="state-box" role="alert"><h3>Something went wrong</h3><p>{catalogError || matchError}</p><button className="primary-button" onClick={() => setRetry(r => r + 1)}>Try again</button></div> : matching || catalogLoading ? <div className="state-box" role="status">Finding recipes…</div> : visible.length === 0 ? <div className="state-box"><h3>No recipes found</h3><p>Try adding more ingredients or clearing your filters.</p><button className="primary-button" onClick={() => { setReadyOnly(false); setEquipment('Any equipment'); setQuickOnly(false) }}>Clear filters</button></div> :
            <><div className="recipe-grid">{visible.slice(0, limit).map(recipe => <RecipeCard key={recipe.id} recipe={recipe} match={pantry.length ? matchById.get(recipe.id) : undefined} onOpen={() => setOpen(recipe)} />)}</div>
              {visible.length > limit && <button className="load-more" onClick={() => setLimit(n => n + 12)}>Show more recipes ({visible.length - limit} left) <span aria-hidden="true">↓</span></button>}</>}
        </section>
      </div>
      <footer><strong>What Can I Cook? @ Columbia Dorms</strong><span>Independent student project. No university affiliation. Use appliances only where permitted.</span></footer>
    </main>
    {browse && <IngredientBrowser ingredients={allIngredients} pantry={pantry} toggle={toggle} close={() => setBrowse(false)} />}
    {open && <RecipeDialog recipe={open} match={pantry.length ? matchById.get(open.id) : undefined} close={() => setOpen(null)} />}
  </div>
}
