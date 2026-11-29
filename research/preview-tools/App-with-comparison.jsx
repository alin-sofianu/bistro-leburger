import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react'
import menu from './data/menu.json'
import './App.css'

const PHONE = '0725 205 132'
const MAP_LINK = 'https://www.google.com/maps/dir/?api=1&destination=Bistro+Le+Burger+Bulevardul+Dem+Radulescu+32+Ramnicu+Valcea'
const REVIEW_LINK = 'https://www.google.com/maps/search/?api=1&query=Bistro+Le+Burger+Ramnicu+Valcea'
const HERO_VIDEO = import.meta.env.VITE_HERO_VIDEO
const HeroVideoPreview = import.meta.env.DEV ? lazy(() => import('./HeroVideoPreview.jsx')) : null

function Icon({ name, size = 20 }) {
  const paths = {
    phone: <path d="M7 3H4a1 1 0 0 0-1 1c0 9.4 7.6 17 17 17a1 1 0 0 0 1-1v-3l-5-2-2 2a14 14 0 0 1-7-7l2-2-2-5Z" />,
    pin: <><path d="M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 1 1 16 0Z" /><circle cx="12" cy="10" r="2.5" /></>,
    clock: <><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></>,
    search: <><circle cx="10.5" cy="10.5" r="6.5" /><path d="m16 16 5 5" /></>,
    close: <path d="m6 6 12 12M6 18 18 6" />,
    bag: <><path d="M5 7h14l1 14H4L5 7Z" /><path d="M8 8V6a4 4 0 0 1 8 0v2" /></>,
    pause: <path d="M8 5v14M16 5v14" />,
    play: <path d="m8 5 11 7-11 7V5Z" />,
    chevron: <path d="m8 5 7 7-7 7" />,
  }
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{paths[name]}</svg>
}

function BurgerMark() {
  return <svg viewBox="0 0 64 64" fill="none" aria-hidden="true"><path d="M12 29c1-11 8-18 20-18s19 7 20 18H12Z" stroke="currentColor" strokeWidth="2"/><path d="m12 36 8 4 8-4 8 4 8-4 8 4M12 46h40c0 5-4 8-9 8H21c-5 0-9-3-9-8Z" stroke="currentColor" strokeWidth="2" strokeLinejoin="round"/><path d="m24 21 1-2m9 4 1-2m7 1 1-2" stroke="currentColor" strokeWidth="2" strokeLinecap="round"/></svg>
}

function Brand({ footer = false }) {
  return <a className={`brand ${footer ? 'brand-footer' : ''}`} href="/" aria-label="Bistro Le Burger — acasă"><BurgerMark/><span><span className="brand-small">BISTRO</span><span className="brand-name">le burger<span className="brand-dot">.</span></span></span></a>
}

function Header({ current }) {
  const [open, setOpen] = useState(false)
  useEffect(() => {
    if (!open) return
    const close = (e) => { if (e.key === 'Escape') setOpen(false) }
    document.addEventListener('keydown', close)
    return () => document.removeEventListener('keydown', close)
  }, [open])
  return <header className="site-header"><div className="header-inner"><Brand/><nav className={`navigation ${open ? 'is-open' : ''}`} aria-label="Navigare principală"><a href="/#bistro" onClick={() => setOpen(false)}>Bistroul nostru</a><a href="/meniu/" aria-current={current === 'menu' ? 'page' : undefined}>Meniu</a><a href="/contact/" aria-current={current === 'contact' ? 'page' : undefined}>Contact</a></nav><a className="header-phone" href="tel:+40725205132"><Icon name="phone" size={17}/><span>{PHONE}</span></a><a className="button button-small header-book" href="tel:+40725205132">Rezervă o masă</a><button className="mobile-menu" aria-label={open ? 'Închide meniul' : 'Deschide meniul'} aria-expanded={open} onClick={() => setOpen(!open)}>{open ? <Icon name="close"/> : <span className="menu-lines"><i/><i/></span>}</button></div></header>
}

function useMotion(root) {
  useEffect(() => {
    if (!root.current) return
    const media = matchMedia('(prefers-reduced-motion: reduce)')
    const layers = [...root.current.querySelectorAll('[data-depth]')]
    const reveals = [...root.current.querySelectorAll('[data-reveal]')]
    let frame = 0
    root.current.classList.add('js-motion')
    const paint = () => {
      frame = 0
      if (media.matches) return
      const mobile = innerWidth < 700 ? 0.45 : 1
      for (const layer of layers) {
        const parent = layer.closest('[data-parallax]') || layer.parentElement
        const rect = parent.getBoundingClientRect()
        if (rect.bottom < -100 || rect.top > innerHeight + 100) continue
        const travel = parent.dataset.parallaxOrigin === 'top' ? Math.max(0, -rect.top) : -rect.top
        const y = Math.max(-130, Math.min(130, travel * Number(layer.dataset.depth) * mobile))
        layer.style.setProperty('--parallax-y', `${y.toFixed(2)}px`)
      }
    }
    const request = () => { if (!frame) frame = requestAnimationFrame(paint) }
    const observer = new IntersectionObserver((entries) => entries.forEach((entry) => {
      if (entry.isIntersecting) { entry.target.classList.add('revealed'); observer.unobserve(entry.target) }
    }), { threshold: 0.08 })
    reveals.forEach((el) => observer.observe(el))
    const change = () => {
      if (media.matches) layers.forEach((el) => el.style.setProperty('--parallax-y', '0px'))
      else request()
    }
    addEventListener('scroll', request, { passive: true })
    addEventListener('resize', request, { passive: true })
    media.addEventListener('change', change)
    request()
    return () => { cancelAnimationFrame(frame); observer.disconnect(); removeEventListener('scroll', request); removeEventListener('resize', request); media.removeEventListener('change', change) }
  }, [root])
}

function Hero() {
  const video = useRef(null)
  const source = useRef(HERO_VIDEO)
  const [preview, setPreview] = useState(null)
  const [previewEnabled, setPreviewEnabled] = useState(() => import.meta.env.DEV && new URLSearchParams(location.search).has('video-preview'))
  const [playing, setPlaying] = useState(false)
  const [canPlay, setCanPlay] = useState(false)
  const [ready, setReady] = useState(false)
  const [failed, setFailed] = useState(false)
  const activeVideo = preview === null ? HERO_VIDEO : preview.src
  const activePoster = preview?.poster || '/images/hero-poster.jpg'
  const changePreview = useCallback(candidate => {
    if (candidate === null) setPreviewEnabled(false)
    const nextSource = candidate === null ? HERO_VIDEO : candidate.src
    if (source.current !== nextSource) {
      source.current = nextSource
      setPlaying(false)
      setReady(false)
      setFailed(false)
    }
    setPreview(candidate)
  }, [])
  useEffect(() => {
    const media = matchMedia('(prefers-reduced-motion: reduce)')
    const connection = navigator.connection
    const update = () => {
      const allowed = !media.matches && !connection?.saveData
      if (!allowed) video.current?.pause()
      setCanPlay(allowed)
    }
    update()
    media.addEventListener('change', update)
    connection?.addEventListener('change', update)
    return () => {
      media.removeEventListener('change', update)
      connection?.removeEventListener('change', update)
    }
  }, [])
  async function toggle() {
    const element = video.current
    if (!element) return
    if (!element.paused) element.pause()
    else {
      try { await element.play() }
      catch { setPlaying(false) }
    }
  }
  return <section className="hero" data-parallax data-parallax-origin="top" aria-label="Bun venit la Bistro Le Burger"><div className="hero-media" data-depth="0.24" style={preview ? { '--hero-video-mobile-position': `${preview.mobilePosition ?? 60}%` } : undefined}><picture><source media="(max-width: 700px)" srcSet={preview?.poster || '/images/hero-mobile.jpg'}/><img src={activePoster} alt="Burger gourmet în lumină caldă, compoziție vizuală Bistro Le Burger" fetchPriority="high" width="1672" height="941"/></picture>{activeVideo && canPlay && !failed && <video
    key={activeVideo}
    ref={video}
    src={activeVideo}
    className={`hero-video ${ready ? 'is-ready' : ''}`}
    autoPlay muted loop playsInline preload="metadata"
    poster={activePoster} aria-hidden="true"
    onLoadedData={() => setReady(true)}
    onPlaying={() => { setPlaying(true); setReady(true) }}
    onPause={() => setPlaying(false)}
    onError={() => { setFailed(true); setReady(false); setPlaying(false) }}
  />}</div><div className="hero-shade"/><div className="hero-content container" data-depth="0.09"><div className="eyebrow light"><span className="little-star">✳</span> BISTRO LE BURGER · RÂMNICU VÂLCEA</div><h1>Poftă de<br/>ceva <em>bun.</em></h1><p>Un burger pe cinste. O masă cu ai tăi.<br/>Un motiv în plus să mai rămâi.</p><div className="hero-actions"><a href="/meniu/" className="button button-cream">Descoperă meniul</a><a href="tel:+40725205132" className="text-link light-link">Hai la o masă</a></div></div><div className="hero-seal" data-depth="0.15"><span>GUST BUN</span><BurgerMark/><span>COMPANIE BUNĂ</span></div><div className="hero-bottom container"><a href={MAP_LINK} target="_blank" rel="noopener noreferrer"><Icon name="pin" size={17}/> Bulevardul Dem Rădulescu 32</a><span className="hero-scroll"><span/> FĂ LOC POFTEI</span>{activeVideo && canPlay && ready && !failed ? <button className="motion-toggle" onClick={toggle} aria-label={playing ? 'Oprește filmul de fundal' : 'Pornește filmul de fundal'}><Icon name={playing ? 'pause' : 'play'} size={16}/>{playing ? 'Pauză' : 'Redă'}</button> : <span className="hero-caption">MÂNCARE BUNĂ. MOMENTE ÎMPREUNĂ.</span>}</div>{previewEnabled && HeroVideoPreview && <Suspense fallback={null}><HeroVideoPreview onChange={changePreview} onToggle={toggle} videoRef={video} playing={playing} canPlay={canPlay} failed={failed}/></Suspense>}</section>
}

function TasteStrip() {
  return <div className="taste-strip" aria-label="Burgeri, pizza, paste și momente împreună"><div><span>BURGERI</span><span className="strip-star">✳</span><span>PIZZA</span><span className="strip-star">✳</span><span>PASTE</span><span className="strip-star">✳</span><span>POFTĂ DE VIAȚĂ</span><span className="strip-star">✳</span></div></div>
}

function About() {
  return <section id="bistro" className="about section-pad container"><div className="about-copy" data-reveal><span className="eyebrow">MAI MULT DECÂT UN BURGER</span><h2>La noi, masa bună<br/>vine cu <em>voie bună.</em></h2><p>Sunt zile de burger, zile de pizza și zile în care vrei să descoperi ceva nou. La Bistro Le Burger, toate își găsesc locul la aceeași masă.</p><p>Ne găsești pe Bulevardul Dem Rădulescu, într-un loc pentru prânzuri tihnite, seri cu prietenii și povești care mai cer o porție.</p><a className="underlined-link" href="/contact/">Fă-ne o vizită <Icon name="pin" size={18}/></a><div className="about-signature">Cu poftă, <span>Le Burger</span></div></div><div className="about-visual" data-parallax data-reveal><div className="about-photo"><img src="/images/interior.jpg" alt="Focul din șemineul Bistro Le Burger" loading="lazy" width="900" height="1100" data-depth="0.1"/></div><span className="photo-note">LOCUL NOSTRU. MOMENTELE TALE.</span><div className="about-stamp"><span>ne vedem</span><em>la bistro.</em><span>RÂMNICU VÂLCEA</span></div></div></section>
}

const featured = [
  { name: 'Gourmet burger', image: '/images/gourmet.jpg', category: 'BURGERI', text: 'Vită Black Angus, cheddar, bacon și sos Le Burger.', lookup: 'gourmet' },
  { name: 'Pizza Gyros', image: '/images/pizza.jpg', category: 'PIZZA', text: 'Pentru serile în care pofta se împarte felie cu felie.', lookup: 'pizza gyros' },
  { name: 'Spaghetti Carbonara', image: '/images/pasta.jpg', category: 'PASTE', text: 'Un clasic care își găsește mereu locul la masă.', lookup: 'spaghetti carbonara' },
]

function MenuPreview() {
  const all = menu.flatMap((category) => category.items)
  return <section className="menu-preview section-pad"><div className="container"><div className="section-heading" data-reveal><div><span className="eyebrow">CEVA PENTRU FIECARE POFTĂ</span><h2>Greu de ales.<br/><em>Ușor de savurat.</em></h2></div><div className="section-heading-aside"><p>De la primul burger la ultima felie.<br/>Găsește-ți următoarea alegere preferată.</p><a href="/meniu/" className="button button-outline">Vezi tot meniul</a></div></div><div className="featured-grid">{featured.map((dish) => {
    const item = all.find((item) => item.name.toLowerCase().includes(dish.lookup))
    return <a className="featured-card" href={`/meniu/?q=${encodeURIComponent(dish.name)}`} key={dish.name} data-reveal><div className="featured-image"><img src={dish.image} alt={dish.name} loading="lazy" width="800" height="600"/><span className="dish-category">{dish.category}</span><span className="dish-open"><Icon name="chevron"/></span></div><div className="featured-detail"><h3>{dish.name}</h3>{item?.priceValue != null && <span className="featured-price">{item.priceValue} <small>lei</small></span>}</div><p>{dish.text}</p></a>
  })}</div><div className="menu-note"><BurgerMark/><span>La bistro, la pachet sau acasă.<br/><strong>Pofta bună nu ține cont de loc.</strong></span><a href="tel:+40725205132"><Icon name="phone" size={18}/> Comandă telefonic</a></div></div></section>
}

function Atmosphere() {
  return <section className="atmosphere" data-parallax><div className="atmosphere-photo" data-depth="0.18"><img src="/images/ambience.jpg" alt="Atmosfera și amenajarea Bistro Le Burger" loading="lazy" width="1600" height="1000"/></div><div className="atmosphere-shade"/><div className="atmosphere-copy" data-depth="0.06"><span className="eyebrow light">IA O PAUZĂ. IA-ȚI PRIETENII.</span><h2>O masă bună.<br/><em>Și încă o poveste.</em></h2><a href="tel:+40725205132" className="button button-cream">Păstrăm un loc pentru tine</a></div></section>
}

function Reviews() {
  return <section className="reviews section-pad container"><div className="reviews-heading" data-reveal><span className="eyebrow">VORBE DE LA MASĂ</span><h2>Oamenii fac<br/><em>locul mai bun.</em></h2><a href={REVIEW_LINK} target="_blank" rel="noopener noreferrer" className="review-score"><span className="score">4.4</span><span><span className="stars" aria-label="4,4 din 5 stele">★★★★★</span><span className="score-label">745 de recenzii pe Google</span></span></a><span className="review-snapshot">Părerile celor care ne-au trecut pragul.</span></div><div className="review-quotes"><figure data-reveal><div className="quote-symbol">“</div><blockquote lang="en">Great! Tasty food, decent prices, private location, loved it!</blockquote><figcaption><span className="review-avatar">AC</span><span><strong>Andrei Nicolae Ceaușu</strong><span>Recenzie Google</span></span><span className="google-g">G</span></figcaption></figure><figure data-reveal><div className="quote-symbol">“</div><blockquote lang="en">The food was well prepared and I really enjoyed the meal.</blockquote><figcaption><span className="review-avatar">H</span><span><strong>Husk</strong><span>Fragment din recenzia Google</span></span><span className="google-g">G</span></figcaption></figure></div></section>
}

function Visit({ contact = false }) {
  return <section className={`visit section-pad ${contact ? 'visit-contact' : ''}`}><div className="container visit-grid"><div className="visit-info" data-reveal><span className="eyebrow">NE VEDEM LA BISTRO</span><h2>Tu aduci compania.<br/><em>Noi punem masa.</em></h2><div className="visit-details"><div><Icon name="pin"/><div><h3>Aici ne găsești</h3><a href={MAP_LINK} target="_blank" rel="noopener noreferrer">Bulevardul Dem Rădulescu 32<br/>Râmnicu Vâlcea, 240425</a><span>Oltenia Business Center</span></div></div><div><Icon name="clock"/><div><h3>Program bistro</h3><p>Luni – Duminică <strong>09:30 – 23:00</strong></p></div></div><div><Icon name="phone"/><div><h3>Rezervări & comenzi</h3><a className="visit-phone" href="tel:+40725205132">{PHONE}</a><a href="tel:+40350407717">0350 407 717</a></div></div></div><div className="visit-actions"><a href={MAP_LINK} className="button" target="_blank" rel="noopener noreferrer"><Icon name="pin" size={17}/> Deschide în Google Maps</a><a href="tel:+40725205132" className="underlined-link">Sună-ne</a></div></div><div className="location-card" data-reveal><a className="location-map" href={MAP_LINK} target="_blank" rel="noopener noreferrer" aria-label="Deschide localizarea Bistro Le Burger în Google Maps"><img className="location-card-photo" src="/images/ambience.jpg" alt="Mesele și interiorul Bistro Le Burger" loading="lazy" width="600" height="400"/><span className="location-photo-shade"/><span className="map-pin"><BurgerMark/><span>Ne vedem la Bistro Le Burger</span></span><span className="map-notice">BULEVARDUL DEM RĂDULESCU 32</span></a><div className="location-card-footer"><span>La un pas de o masă bună.</span><a href={MAP_LINK} target="_blank" rel="noopener noreferrer" aria-label="Vezi traseul către Bistro Le Burger"><Icon name="pin" size={22}/></a></div></div></div>{contact && <div className="container delivery-info"><Icon name="bag" size={26}/><div><h3>Pofta vine și la tine acasă.</h3><p>Comenzi telefonice și livrare: duminică–joi 11:00–23:00; vineri–sâmbătă 11:00–24:00.</p></div><a className="button button-outline" href="tel:+40725205132">Sună pentru o comandă</a></div>}</section>
}

function Footer() {
  return <footer className="footer"><div className="container"><div className="footer-top"><Brand footer/><p>Mâncare bună.<br/>Oameni dragi. <em>Le Burger.</em></p><a href="tel:+40725205132" className="footer-call">Hai să ne auzim.<span>{PHONE}</span></a></div><div className="footer-bottom"><span>© {new Date().getFullYear()} Bistro Le Burger</span><div><a href="/meniu/">Meniu</a><a href="/contact/">Contact</a><a href="/politica-de-confidentialitate/">Confidențialitate</a><a href="/proiect-fuziune-market-prod-market-impact/">Proiect fuziune</a></div><span>CU POFTĂ, DIN RÂMNICU VÂLCEA.</span></div></div></footer>
}

function NutritionContent({ nutrition }) {
  return <><h4>Valori nutriționale / {nutrition.basis || '100 g'}</h4>{nutrition.values?.length > 0 ? <dl>{nutrition.values.map((value, i) => <div key={i}><dt>{value.label}</dt><dd>{value.value}</dd></div>)}</dl> : <p>{nutrition.text}</p>}{nutrition.allergens && <p><strong>Alergeni:</strong> {nutrition.allergens}</p>}{nutrition.additives && <p><strong>Aditivi:</strong> {nutrition.additives}</p>}</>
}

function Nutrition({ item }) {
  return <details className="nutrition"><summary>Ingrediente, alergeni & valori nutriționale <span>+</span></summary><div>{item.description && <p>{item.description}</p>}{item.nutrition ? <NutritionContent nutrition={item.nutrition}/> : <p>Pentru informații despre alergeni și valori nutriționale, te rugăm să ne contactezi înainte de a comanda.</p>}</div></details>
}

function MenuPage() {
  const [query, setQuery] = useState(new URLSearchParams(location.search).get('q') || '')
  const [category, setCategory] = useState('all')
  const normalize = (text) => text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
  const filtered = menu.map((group) => ({ ...group, items: group.items.filter((item) => normalize(`${item.name} ${item.description}`).includes(normalize(query))) })).filter((group) => (category === 'all' || category === group.id) && group.items.length)
  const count = filtered.reduce((sum, group) => sum + group.items.length, 0)
  return <><section className="page-intro container"><span className="eyebrow">MENIUL BISTRO LE BURGER</span><div className="page-intro-row"><h1>Urmează-ți <em>pofta.</em></h1><p>Burgeri, pizza, paste și multe motive<br/>să mai vii o dată.</p></div></section><section className="full-menu container"><div className="menu-tools"><label className="menu-search"><Icon name="search"/><input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Ce ți-ar plăcea să mănânci?" aria-label="Caută un preparat în meniu"/>{query && <button onClick={() => setQuery('')} aria-label="Șterge căutarea"><Icon name="close" size={17}/></button>}</label><span className="menu-result-count" aria-live="polite">{count} {count === 1 ? 'preparat' : 'preparate'}</span></div><div className="category-list" aria-label="Categorii din meniu"><button className={category === 'all' ? 'selected' : ''} onClick={() => setCategory('all')} aria-pressed={category === 'all'}>Tot meniul</button>{menu.map((group) => <button key={group.id} className={category === group.id ? 'selected' : ''} onClick={() => setCategory(group.id)} aria-pressed={category === group.id}>{group.name}</button>)}</div><p className="menu-source-note">Prețuri în lei. Pentru disponibilitate sau cerințe alimentare speciale, te rugăm să ne contactezi.</p>{filtered.length ? filtered.map((group) => <section key={group.id} className="menu-category"><div className="category-heading"><h2>{group.name}</h2><span>{group.items.length} {group.items.length === 1 ? 'preparat' : 'preparate'}</span></div>{group.description && <p className="category-description">{group.description}</p>}<div className="menu-items">{group.items.map((item) => <article className="menu-item" key={item.id}>{item.image && <img className="menu-item-image" src={item.localImage || item.image} alt={item.name} loading="lazy" width="400" height="300"/>}<div className="menu-item-body"><div className="menu-item-top"><h3>{item.name}</h3>{item.priceValue != null && <span className="item-price">{item.priceValue}<small> lei</small></span>}</div>{item.weight && <span className="item-weight">{item.weight}</span>}{item.description && <p className="item-description">{item.description}</p>}<Nutrition item={item}/></div></article>)}</div>{group.nutritionGroups?.length > 0 && <details className="category-nutrition"><summary>Informații nutriționale suplimentare · {group.name}</summary>{group.nutritionGroups.map((variant, i) => <div key={i}><h4>{variant.name}</h4><NutritionContent nutrition={variant.nutrition}/></div>)}</details>}</section>) : <div className="empty-search"><BurgerMark/><h2>N-am găsit această poftă.</h2><p>Încearcă „burger”, „pizza” sau alege altă categorie.</p><button className="button button-outline" onClick={() => { setQuery(''); setCategory('all') }}>Vezi tot meniul</button></div>}<div className="menu-order-banner"><div><span className="eyebrow light">ȚI-AM FĂCUT POFTĂ?</span><h2>De aici, ne auzim la telefon.</h2></div><a href="tel:+40725205132" className="button button-cream"><Icon name="phone" size={18}/>{PHONE}</a></div></section></>
}

function ProjectPage() {
  const [content, setContent] = useState('')
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    const controller = new AbortController()
    fetch('/documents/proiect-fuziune.html', { signal: controller.signal }).then((r) => { if (!r.ok) throw new Error('Document unavailable'); return r.text() }).then(setContent).catch((e) => { if (e.name !== 'AbortError') setFailed(true) })
    return () => controller.abort()
  }, [])
  return <section className="legal-page container"><span className="eyebrow">INFORMAȚII PUBLICE · 30.01.2025</span>{content ? <article className="legal-document" dangerouslySetInnerHTML={{ __html: content }}/> : <><h1>Proiect fuziune Market Prod – Market Impact</h1><p role="status">{failed ? 'Documentul nu a putut fi încărcat.' : 'Se încarcă documentul…'}</p>{failed && <a href="https://www.bistroleburger.ro/proiect-fuziune-market-prod-market-impact/">Consultă documentul original</a>}</>}</section>
}

function PrivacyPage() {
  return <section className="legal-page container"><span className="eyebrow">CONFIDENȚIALITATE</span><h1>O vizită <em>fără griji.</em></h1><div className="privacy-copy"><h2>Despre această versiune a site-ului</h2><p>Site-ul prezintă Bistro Le Burger, meniul și informațiile de contact. Nu include conturi, formulare de rezervare, plăți online sau instrumente de analiză a vizitelor. Rezervările și comenzile se fac telefonic.</p><h2>Fișiere și stocare</h2><p>Fotografiile, fonturile și celelalte resurse ale site-ului sunt servite local. Această versiune nu setează cookie-uri și nu folosește stocare locală pentru publicitate sau urmărire.</p><h2>Legături externe</h2><p>Linkurile către Google Maps deschid un serviciu extern. Politicile de confidențialitate ale furnizorului respectiv se aplică atunci când îl accesezi.</p><h2>Contact</h2><p>Pentru întrebări despre site, ne poți contacta la <a href="tel:+40725205132">{PHONE}</a> sau la <a href={MAP_LINK} target="_blank" rel="noopener noreferrer">Bulevardul Dem Rădulescu 32, Râmnicu Vâlcea</a>.</p></div></section>
}

function App() {
  const root = useRef(null)
  useMotion(root)
  const path = location.pathname.replace(/\/+$/, '') || '/'
  const current = path === '/meniu' ? 'menu' : path === '/contact' ? 'contact' : path.includes('proiect-fuziune') ? 'project' : path.includes('politica-de-confidentialitate') ? 'privacy' : path === '/' ? 'home' : 'missing'
  useEffect(() => {
    const titles = { home: 'Bistro Le Burger | Poftă de ceva bun în Râmnicu Vâlcea', menu: 'Meniu — Burgeri, pizza & paste | Bistro Le Burger', contact: 'Contact & program | Bistro Le Burger, Râmnicu Vâlcea', project: 'Proiect fuziune Market Prod – Market Impact | Bistro Le Burger', privacy: 'Confidențialitate | Bistro Le Burger', missing: 'Pagina nu a fost găsită | Bistro Le Burger' }
    document.title = titles[current]
  }, [current])
  return <div ref={root}><a className="skip-link" href="#main">Sari la conținut</a><Header current={current}/><main id="main">{current === 'home' ? <><Hero/><TasteStrip/><About/><MenuPreview/><Atmosphere/><Reviews/><Visit/></> : current === 'menu' ? <MenuPage/> : current === 'contact' ? <><section className="contact-intro container"><span className="eyebrow">UN TELEFON. O MASĂ. O VIZITĂ.</span><h1>Hai să ne <em>vedem.</em></h1></section><Visit contact/></> : current === 'project' ? <ProjectPage/> : current === 'privacy' ? <PrivacyPage/> : <section className="empty-search container"><h1>Ne-am rătăcit puțin.</h1><a className="button" href="/">Înapoi la bistro</a></section>}</main><Footer/></div>
}

export default App
