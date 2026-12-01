import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import menuData from '../data/menu.json'
import { NutritionContent, NutritionTrigger, NutritionDialog } from './Nutrition.jsx'
import { Icon, BurgerMark } from './Icons.jsx'

const menu = menuData.map(group => ({
  ...group,
  items: [...group.items].sort((a, b) => Number(Boolean(b.localImage || b.image)) - Number(Boolean(a.localImage || a.image))),
}))

function scrollToMenuControls(element) {
  if (!element) return
  const section = element.closest('.full-menu')
  if (!matchMedia('(max-width: 700px), (max-width: 1000px) and (max-height: 500px) and (pointer: coarse)').matches) {
    section?.style.removeProperty('min-height')
    return
  }
  const border = Number.parseFloat(getComputedStyle(element).borderTopWidth)
  const page = element.closest('.menu-page')
  const footer = page?.querySelector('.footer')
  if (section && footer) {
    // Let even short categories align the search controls with the viewport top.
    const followingHeight = footer.getBoundingClientRect().height + Number.parseFloat(getComputedStyle(page).paddingBottom)
    section.style.minHeight = `calc(100dvh - ${followingHeight}px + ${border}px)`
  }
  const bounds = element.getBoundingClientRect()
  const top = window.scrollY + bounds.top + border
  window.scrollTo({ top, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' })
}

function MenuItem({ item, onShowNutrition }) {
  const showNutritionDescription = item.nutritionAsDescription && item.nutrition
  const image = item.localImage || item.image

  return (
    <article className="menu-item">
      {image && <img className="menu-item-image" src={image} alt={item.name} loading="lazy" width="400" height="300"/>}
      <div className="menu-item-body">
        <div className="menu-item-top">
          <h3 className="truncate-lines">{item.name}</h3>
          {item.priceValue != null && <span className="item-price">{item.priceValue}<small> lei</small></span>}
        </div>
        {item.weight && <span className="item-weight">{item.weight}</span>}
        {showNutritionDescription ? (
          <p className="item-nutrition-description truncate-lines">
            <strong>Valori nutriționale / {item.nutrition.basis || '100 g'}: </strong>
            {item.nutrition.values?.map(value => `${value.label}: ${value.value}`).join(' · ')}
          </p>
        ) : item.description && <p className="item-description truncate-lines">{item.description}</p>}
        <div className="menu-item-footer"><NutritionTrigger item={item} onOpen={onShowNutrition}/></div>
      </div>
    </article>
  )
}

function MenuItems({ items, onShowNutrition }) {
  const groups = [
    { id: 'photos', items: items.filter(item => item.localImage || item.image) },
    { id: 'text', items: items.filter(item => !item.localImage && !item.image) },
  ]

  return (
    <div className="menu-items">
      {groups.filter(group => group.items.length).map(group => (
        <div className={`menu-items-group menu-items-${group.id}`} key={group.id}>
          {group.items.map(item => <MenuItem item={item} onShowNutrition={onShowNutrition} key={item.id}/>)}
        </div>
      ))}
    </div>
  )
}

function CategoryButton({ selected, onClick, children }) {
  const [pressed, setPressed] = useState(false)
  const release = () => setPressed(false)

  return (
    <button
      type="button"
      className={`${selected ? 'selected' : ''}${pressed ? ' is-pressed' : ''}`}
      aria-pressed={selected}
      onPointerDown={event => { if (event.button === 0) setPressed(true) }}
      onPointerUp={release}
      onPointerCancel={release}
      onPointerLeave={release}
      onBlur={release}
      onClick={onClick}
    >{children}</button>
  )
}

export default function MenuPage({ phone }) {
  const [nutritionItem, setNutritionItem] = useState(null)
  const [query, setQuery] = useState(new URLSearchParams(location.search).get('q') || '')
  const [category, setCategory] = useState(() => {
    const parameters = new URLSearchParams(location.search)
    if (parameters.get('q')) return 'all'
    const requested = parameters.get('category')
    return menu.some(group => group.id === requested) ? requested : 'all'
  })
  const updateSearch = value => {
    setQuery(value)
    setCategory('all')
  }
  const menuControls = useRef(null)
  const resetScroll = useRef(false)
  const selectCategory = nextCategory => {
    if (nextCategory === category) {
      scrollToMenuControls(menuControls.current)
      return
    }
    resetScroll.current = true
    setCategory(nextCategory)
  }
  useLayoutEffect(() => {
    if (!resetScroll.current) return
    resetScroll.current = false
    scrollToMenuControls(menuControls.current)
  }, [category])
  const categoryList = useRef(null)
  useEffect(() => {
    const list = categoryList.current
    const selected = list?.querySelector('[aria-pressed="true"]')
    if (!selected) return
    const button = selected.getBoundingClientRect()
    const bounds = list.getBoundingClientRect()
    list.scrollTo({ left: list.scrollLeft + button.left - bounds.left - (list.clientWidth - button.width) / 2, behavior: 'instant' })
  }, [category])
  useEffect(() => {
    const list = categoryList.current
    if (!list) return

    const scrollCategories = event => {
      if (event.ctrlKey || list.scrollWidth <= list.clientWidth) return
      let distance = Math.abs(event.deltaX) > Math.abs(event.deltaY) ? event.deltaX : event.deltaY
      if (!distance) return
      if (event.deltaMode === 1) distance *= 24
      else if (event.deltaMode === 2) distance *= list.clientWidth

      event.preventDefault()
      list.scrollBy({ left: distance, behavior: 'instant' })
    }

    list.addEventListener('wheel', scrollCategories, { passive: false })
    return () => list.removeEventListener('wheel', scrollCategories)
  }, [])
  const normalize = (text) => text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
  const filtered = menu.map((group) => ({ ...group, items: group.items.filter((item) => normalize(`${item.name} ${item.description} ${group.sharedInfo?.title || ''}`).includes(normalize(query))) })).filter((group) => (category === 'all' || category === group.id) && group.items.length)
  const count = filtered.reduce((sum, group) => sum + group.items.length, 0)
  return <><section className="page-intro container"><div className="page-intro-row"><h1>Urmează-ți <em>pofta.</em></h1></div></section><section className="full-menu container"><div ref={menuControls} className="menu-tools"><label className="menu-search"><Icon name="search"/><input value={query} onChange={(e) => updateSearch(e.target.value)} placeholder="Ce ți-ar plăcea să mănânci?" aria-label="Caută un preparat în meniu"/>{query && <button onClick={() => updateSearch('')} aria-label="Șterge căutarea"><Icon name="close" size={17}/></button>}</label><span className="menu-result-count" aria-live="polite">{count} {count === 1 ? 'preparat' : 'preparate'}</span></div><div ref={categoryList} className="category-list" role="group" aria-label="Categorii din meniu"><CategoryButton selected={category === 'all'} onClick={() => selectCategory('all')}>Tot meniul</CategoryButton>{menu.map((group) => <CategoryButton key={group.id} selected={category === group.id} onClick={() => selectCategory(group.id)}>{group.name}</CategoryButton>)}</div>{filtered.length ? filtered.map((group) => <section key={group.id} className="menu-category"><div className="category-heading"><h2>{group.name}</h2><span>{group.items.length} {group.items.length === 1 ? 'preparat' : 'preparate'}</span></div>{group.description && <p className="category-description">{group.description}</p>}{group.sharedInfo && <div className="category-shared-info"><h3>{group.sharedInfo.title}</h3><p>{group.sharedInfo.text}</p></div>}<MenuItems items={group.items} onShowNutrition={setNutritionItem}/>{group.nutritionGroups?.length > 0 && <details className="category-nutrition"><summary>Informații nutriționale suplimentare · {group.name}</summary>{group.nutritionGroups.map((variant, i) => <div key={i}><h4>{variant.name}</h4><NutritionContent nutrition={variant.nutrition}/></div>)}</details>}</section>) : <div className="empty-search"><BurgerMark/><h2>N-am găsit această poftă.</h2><p>Încearcă „burger”, „pizza” sau alege altă categorie.</p><button className="button button-outline" onClick={() => { setQuery(''); setCategory('all') }}>Vezi tot meniul</button></div>}<div className="menu-order-banner"><div><span className="eyebrow light">ȚI-AM FĂCUT POFTĂ?</span><h2>De aici, ne auzim la telefon.</h2></div><a href="tel:+40725205132" className="button button-cream"><Icon name="phone" size={18}/>{phone}</a></div></section><NutritionDialog item={nutritionItem} onClose={() => setNutritionItem(null)}/></>
}

