import { useEffect, useRef, useState } from 'react'
import media from '../data/hero-media.json'
import { BurgerMark, Icon } from './Icons.jsx'

export default function Hero({ directionsUrl }) {
  const section = useRef(null)
  const video = useRef(null)
  const [manuallyPaused, setManuallyPaused] = useState(false)
  const [mobile, setMobile] = useState(() => matchMedia('(max-width: 700px)').matches)
  const [allowed, setAllowed] = useState(false)
  const [readySource, setReadySource] = useState('')
  const [playingSource, setPlayingSource] = useState('')
  const [failedSource, setFailedSource] = useState('')
  const active = mobile ? media.mobile : media.desktop
  const ready = readySource === active.src
  const playing = playingSource === active.src
  const failed = failedSource === active.src

  useEffect(() => {
    const motion = matchMedia('(prefers-reduced-motion: reduce)')
    const screen = matchMedia('(max-width: 700px)')
    const connection = navigator.connection
    const updatePreferences = () => {
      const canPlay = !motion.matches && !connection?.saveData
      if (!canPlay) video.current?.pause()
      setAllowed(canPlay)
    }
    const updateScreen = () => setMobile(screen.matches)
    updatePreferences()
    motion.addEventListener('change', updatePreferences)
    screen.addEventListener('change', updateScreen)
    connection?.addEventListener('change', updatePreferences)
    return () => {
      motion.removeEventListener('change', updatePreferences)
      screen.removeEventListener('change', updateScreen)
      connection?.removeEventListener('change', updatePreferences)
    }
  }, [])

  useEffect(() => {
    const element = video.current
    if (!element || !allowed || failed) return
    let visible = true
    const updatePlayback = () => {
      if (!visible || document.hidden || manuallyPaused) element.pause()
      else element.play().catch(() => {})
    }
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting
      updatePlayback()
    }, { threshold: 0 })
    observer.observe(section.current)
    document.addEventListener('visibilitychange', updatePlayback)
    return () => {
      observer.disconnect()
      document.removeEventListener('visibilitychange', updatePlayback)
    }
  }, [active.src, allowed, failed, manuallyPaused])

  async function toggle() {
    const element = video.current
    if (!element) return
    if (element.paused) {
      setManuallyPaused(false)
      try { await element.play() } catch { setPlayingSource('') }
    } else {
      setManuallyPaused(true)
      element.pause()
    }
  }

  return (
    <section ref={section} className="hero" data-parallax data-parallax-origin="top" aria-label="Bun venit la Bistro Le Burger">
      <div className="hero-media" data-depth="0.24">
        <picture>
          <source media="(max-width: 700px)" srcSet={media.mobile.poster}/>
          <img src={media.desktop.poster} alt="Burger gourmet în lumină caldă la Bistro Le Burger" fetchPriority="high" width={media.desktop.width} height={media.desktop.height}/>
        </picture>
        {allowed && !failed && active.src && (
          <video
            key={active.src}
            ref={video}
            src={active.src}
            className={`hero-video ${ready ? 'is-ready' : ''}`}
            autoPlay={!manuallyPaused}
            muted loop playsInline preload="metadata"
            poster={active.poster} aria-hidden="true"
            onLoadedData={() => setReadySource(active.src)}
            onPlaying={() => { setPlayingSource(active.src); setReadySource(active.src) }}
            onPause={() => setPlayingSource(current => current === active.src ? '' : current)}
            onError={() => { setFailedSource(active.src); setPlayingSource('') }}
          />
        )}
      </div>
      <div className="hero-shade"/>
      <div className="hero-content container" data-depth="0.09">
        <div className="eyebrow light"><span className="little-star">✳</span> BISTRO LE BURGER · RÂMNICU VÂLCEA</div>
        <h1>Poftă de<br/>ceva <em>bun.</em></h1>
        <p>Un burger pe cinste. O masă cu ai tăi.<br/>Un motiv în plus să mai rămâi.</p>
        <div className="hero-actions">
          <a href="/meniu/" className="button button-cream">Descoperă meniul</a>
          <a href="tel:+40725205132" className="text-link light-link">Hai la o masă</a>
        </div>
      </div>
      <div className="hero-seal" data-depth="0.15"><span>GUST BUN</span><BurgerMark/><span>COMPANIE BUNĂ</span></div>
      <div className="hero-bottom container">
        <a href={directionsUrl} target="_blank" rel="noopener noreferrer"><Icon name="pin" size={17}/> Bulevardul Dem Rădulescu 32</a>
        <span className="hero-scroll"><span/> FĂ LOC POFTEI</span>
        {allowed && ready && !failed ? (
          <button className="motion-toggle" onClick={toggle} aria-label={playing ? 'Pauză film de fundal' : 'Redă filmul de fundal'}>
            <Icon name={playing ? 'pause' : 'play'} size={16}/>{playing ? 'Pauză' : 'Redă'}
          </button>
        ) : <span className="hero-caption">MÂNCARE BUNĂ. MOMENTE ÎMPREUNĂ.</span>}
      </div>
    </section>
  )
}
