import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import menuPrices from 'virtual:menu-prices'
import './App.css'
import Hero from './components/Hero.jsx'
import TasteStrip from './components/TasteStrip.jsx'
import Reviews from './components/Reviews.jsx'
import { Icon, BurgerMark } from './components/Icons.jsx'
import './presentation.css'

const MenuPage = lazy(() => import('./components/MenuPage.jsx'))

const PHONE = '0725 205 132'
const MAP_LINK = 'https://www.google.com/maps/dir/?api=1&destination=Bistro+Le+Burger+Bulevardul+Dem+Radulescu+32+Ramnicu+Valcea'
const REVIEW_LINK = 'https://www.google.com/maps/search/?api=1&query=Bistro+Le+Burger+Ramnicu+Valcea'

function Brand({ footer = false }) {
  return <a className={`brand ${footer ? 'brand-footer' : ''}`} href="/" title="Bistro Le Burger — acasă"><BurgerMark/><span><span className="brand-small">BISTRO</span>{' '}<span className="brand-name">LeBurger</span></span></a>
}

function Header({ current }) {
  const [open, setOpen] = useState(false)
  useEffect(() => {
    if (!open) return
    const close = (e) => { if (e.key === 'Escape') setOpen(false) }
    document.addEventListener('keydown', close)
    return () => document.removeEventListener('keydown', close)
  }, [open])
  return <header className="site-header"><div className="header-inner"><Brand/><nav className={`navigation ${open ? 'is-open' : ''}`} aria-label="Navigare principală"><a href="/meniu/" aria-current={current === 'menu' ? 'page' : undefined}>Meniu</a><a href="/#bistro" onClick={() => setOpen(false)}>Bistroul nostru</a><a href="/contact/" aria-current={current === 'contact' ? 'page' : undefined}>Contact</a></nav><a className="header-phone" href="tel:+40725205132"><Icon name="phone" size={17}/><span>{PHONE}</span></a><a className="button button-small header-book" href="tel:+40725205132">Rezervă o masă</a><button className="mobile-menu" aria-label={open ? 'Închide meniul' : 'Deschide meniul'} aria-expanded={open} onClick={() => setOpen(!open)}>{open ? <Icon name="close"/> : <span className="menu-lines"><i/><i/></span>}</button></div></header>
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

const marqueeChapters = [
  { label: 'CIORBE', id: 'ciorbe' },
  { label: 'SUPE', id: 'supe' },
  { label: 'PASTA', id: 'pasta' },
  { label: 'SALATELE CASEI', id: 'salatele-casei' },
  { label: 'BURGER', id: 'burger' },
  { label: 'SPECIALITIES BURGER', id: 'specialities-burger' },
  { label: 'BURITTOS', id: 'burittos' },
  { label: 'BUCKETS', id: 'buckets' },
  { label: 'CRISPY', id: 'crispy' },
  { label: 'PIZZA', id: 'pizza' },
  { label: 'ASIA TOUCH', id: 'asia-touch' },
  { label: 'DE PRIN LUME ADUNATE', id: 'de-prin-lume-adunate' },
  { label: 'PLATOURI', id: 'platouri' },
  { label: 'PREPARATE DIN CARNE', id: 'preparate-din-carne' },
  { label: 'PESTE Sl FRUCTE DE MARE', id: 'peste-si-fructe-de-mare' },
  { label: 'GARNITURI', id: 'garnituri' },
  { label: 'SOSURI', id: 'sosuri' },
  { label: 'DESERT', id: 'desert' },
]

function About() {
  return <section id="bistro" className="about section-pad container"><div className="about-copy" data-reveal><span className="eyebrow">MAI MULT DECÂT UN BURGER</span><h2>La noi, masa bună<br/>vine cu <em>voie bună.</em></h2><p>Sunt zile de burger, zile de pizza și zile în care vrei să descoperi ceva nou. La Bistro Le Burger, toate își găsesc locul la aceeași masă.</p><p>Ne găsești pe Bulevardul Dem Rădulescu, într-un loc pentru prânzuri tihnite, seri cu prietenii și povești care mai cer o porție.</p><a className="underlined-link" href="/contact/">Fă-ne o vizită <Icon name="pin" size={18}/></a><div className="about-signature">Cu poftă, <span>Le Burger</span></div></div><div className="about-visual" data-parallax data-reveal><div className="about-photo"><img src="/images/interior.webp" alt="Focul din șemineul Bistro Le Burger" loading="lazy" width="900" height="1100" data-depth="0.1"/></div><span className="photo-note">LOCUL NOSTRU. MOMENTELE TALE.</span><div className="about-stamp"><span>Ne vedem</span><em>La Bistro</em><span>RÂMNICU VÂLCEA</span></div></div></section>
}

const featured = [
  { name: 'Gourmet burger', image: '/images/gourmet.webp', category: 'BURGERI', categoryId: 'burger', text: 'Vită Black Angus, cheddar, bacon și sos Le Burger.', lookup: 'gourmet' },
  { name: 'Pizza Gyros', image: '/images/pizza.webp', category: 'PIZZA', categoryId: 'pizza', text: 'Pentru serile în care pofta se împarte felie cu felie.', lookup: 'pizza gyros' },
  { name: 'Spaghetti Carbonara', image: '/images/pasta.webp', category: 'PASTE', categoryId: 'pasta', text: 'Un clasic care își găsește mereu locul la masă.', lookup: 'spaghetti carbonara' },
]

function MenuPreview() {
  const all = menuPrices
  return <section className="menu-preview section-pad"><div className="container"><div className="section-heading" data-reveal><div><span className="eyebrow">CEVA PENTRU FIECARE POFTĂ</span><h2>Greu de ales.<br/><em>Ușor de savurat.</em></h2></div><div className="section-heading-aside"><a href="/meniu/" className="button button-outline">Vezi tot meniul</a></div></div><div className="featured-grid">{featured.map((dish) => {
    const item = all.find((item) => item.name.toLowerCase().includes(dish.lookup))
    return <a className="featured-card" href={`/meniu/?category=${dish.categoryId}`} key={dish.name} data-reveal><div className="featured-image"><img src={dish.image} srcSet={`${dish.image.replace(".webp", "-480.webp")} 480w, ${dish.image.replace(".webp", "-720.webp")} 720w, ${dish.image} 1100w`} sizes="(max-width: 700px) calc(100vw - 28px), (max-width: 900px) calc((100vw - 74px) / 3), (max-width: 1200px) calc((100vw - 92px) / 3), 560px" alt={dish.name} loading="lazy" width="1100" height="731"/><span className="dish-category">{dish.category}</span><span className="dish-open"><Icon name="chevron"/></span></div><div className="featured-detail"><h3 className="truncate-lines">{dish.name}</h3>{item?.priceValue != null && <span className="featured-price">{item.priceValue} <small>lei</small></span>}</div><p className="truncate-lines">{dish.text}</p></a>
  })}</div><div className="menu-note"><BurgerMark/><span>La bistro, la pachet sau acasă.<br/><strong>Pofta bună nu ține cont de loc.</strong></span><a href="tel:+40725205132"><Icon name="phone" size={18}/> Comandă telefonic</a></div></div></section>
}

function Atmosphere() {
  return <section className="atmosphere" data-parallax><div className="atmosphere-photo" data-depth="0.18"><img src="/images/ambience.webp" alt="Atmosfera și amenajarea Bistro Le Burger" loading="lazy" width="1600" height="1000"/></div><div className="atmosphere-shade"/><div className="atmosphere-copy" data-depth="0.06"><span className="eyebrow light">IA O PAUZĂ. IA-ȚI PRIETENII.</span><h2>O masă bună.<br/><em>Și încă o poveste.</em></h2><a href="tel:+40725205132" className="button button-cream">Păstrăm un loc pentru tine</a></div></section>
}

function Visit({ contact = false }) {
  return <section className={`visit section-pad ${contact ? 'visit-contact' : ''}`}><div className="container visit-grid"><div className="visit-info" data-reveal><span className="eyebrow">NE VEDEM LA BISTRO</span><h2>Tu aduci compania.<br/><em>Noi punem masa.</em></h2><div className="visit-details"><div><Icon name="pin"/><div><h3>Aici ne găsești</h3><a href={MAP_LINK} target="_blank" rel="noopener noreferrer">Bulevardul Dem Rădulescu 32<br/>Râmnicu Vâlcea, 240425</a><span>Oltenia Business Center</span></div></div><div><Icon name="clock"/><div><h3>Program bistro</h3><p>Luni – Duminică <strong>09:30 – 23:00</strong></p></div></div><div><Icon name="phone"/><div><h3>Rezervări & comenzi</h3><a className="visit-phone" href="tel:+40725205132">{PHONE}</a><a href="tel:+40350407717">0350 407 717</a></div></div></div><div className="visit-actions"><a href={MAP_LINK} className="button" target="_blank" rel="noopener noreferrer"><Icon name="pin" size={17}/> Deschide în Google Maps</a><a href="tel:+40725205132" className="underlined-link">Sună-ne</a></div></div><div className="location-card" data-reveal><a className="location-map" href={MAP_LINK} target="_blank" rel="noopener noreferrer" title="Deschide localizarea Bistro Le Burger în Google Maps"><img className="location-card-photo" src="/images/ambience.webp" alt="Mesele și interiorul Bistro Le Burger" loading="lazy" width="600" height="400"/><span className="location-photo-shade"/><span className="map-pin"><BurgerMark/><span>Ne vedem la Bistro Le Burger</span></span><span className="map-notice">BULEVARDUL DEM RĂDULESCU 32</span></a><div className="location-card-footer"><span>La un pas de o masă bună.</span><a href={MAP_LINK} target="_blank" rel="noopener noreferrer" aria-label="Vezi traseul către Bistro Le Burger"><Icon name="pin" size={22}/></a></div></div></div>{contact && <div className="container delivery-info"><Icon name="bag" size={26}/><div><h3>Pofta vine și la tine acasă.</h3><p>Comenzi telefonice și livrare: duminică–joi 11:00–23:00; vineri–sâmbătă 11:00–24:00.</p></div><a className="button button-outline" href="tel:+40725205132">Sună pentru o comandă</a></div>}</section>
}

function Footer() {
  const [year] = useState(() => new Date().getFullYear())
  return <footer className="footer"><div className="container"><div className="footer-top"><Brand footer/><p>Mâncare bună.<br/>Oameni dragi. <em>LeBurger.</em></p><a href="tel:+40725205132" className="footer-call">Hai să ne auzim.<span>{PHONE}</span></a></div><div className="footer-bottom"><span>© {year} Bistro Le Burger</span><div><a href="/meniu/">Meniu</a><a href="/contact/">Contact</a><a href="/politica-de-confidentialitate/">Confidențialitate</a><a href="/proiect-fuziune-market-prod-market-impact/">Proiect fuziune</a></div><span>CU POFTĂ, DIN RÂMNICU VÂLCEA.</span></div></div></footer>
}

function accessibleLegalMarkup(html) {
  let table = 0
  return html.replace(/<figure\b/g, () => `<figure tabindex="0" role="region" aria-label="Tabel ${++table} din proiectul de fuziune"`)
}

function ProjectPage() {
  const [content, setContent] = useState('')
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    const controller = new AbortController()
    fetch('/documents/proiect-fuziune.html', { signal: controller.signal }).then((r) => { if (!r.ok) throw new Error('Document unavailable'); return r.text() }).then(setContent).catch((e) => { if (e.name !== 'AbortError') setFailed(true) })
    return () => controller.abort()
  }, [])
  return <section className="legal-page project-page container"><span className="eyebrow">INFORMAȚII PUBLICE · 30.01.2025</span>{content ? <article className="legal-document" dangerouslySetInnerHTML={{ __html: accessibleLegalMarkup(content) }}/> : <><h1>Proiect fuziune Market Prod – Market Impact</h1><p role="status">{failed ? 'Documentul nu a putut fi încărcat.' : 'Se încarcă documentul…'}</p>{failed && <a href="https://www.bistroleburger.ro/proiect-fuziune-market-prod-market-impact/">Consultă documentul original</a>}</>}</section>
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
  return <div ref={root} className={current === 'home' ? 'home-page' : current === 'menu' ? 'menu-page' : undefined}><a className="skip-link" href="#main">Sari la conținut</a><Header current={current}/><main id="main">{current === 'home' ? <><Hero directionsUrl={MAP_LINK}/><TasteStrip chapters={marqueeChapters}/><About/><MenuPreview/><Atmosphere/><Reviews reviewLink={REVIEW_LINK}/><Visit/></> : current === 'menu' ? <Suspense fallback={<section className="page-loading container" role="status">Se încarcă meniul…</section>}><MenuPage phone={PHONE}/></Suspense> : current === 'contact' ? <><section className="contact-intro container"><span className="eyebrow">UN TELEFON. O MASĂ. O VIZITĂ.</span><h1>Hai să ne <em>vedem.</em></h1></section><Visit contact/></> : current === 'project' ? <ProjectPage/> : current === 'privacy' ? <PrivacyPage/> : <section className="empty-search container"><h1>Ne-am rătăcit puțin.</h1><a className="button" href="/">Înapoi la bistro</a></section>}</main><Footer/></div>
}

export default App
