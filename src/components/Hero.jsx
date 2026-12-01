import { useEffect, useRef, useState } from 'react'
import media from '../data/hero-media.json'
import { BurgerMark, Icon } from './Icons.jsx'

const versioned = (path, revision) => revision ? `${path}?v=${revision}` : path
const LOOP_FADE_SECONDS = 0.5

function setPlaybackSpeed(element) {
  element.defaultPlaybackRate = 1
  element.playbackRate = 1
}

function useLoopFade(videoRef, fadeRef, source, enabled) {
  useEffect(() => {
    const element = videoRef.current
    const fade = fadeRef.current
    if (!enabled || !element || !fade) return
    fade.style.opacity = '0'
    let frame = 0
    let wrapped = false
    let previousTime = element.currentTime

    const ease = value => {
      const progress = Math.max(0, Math.min(1, value))
      return progress * progress * (3 - 2 * progress)
    }
    const paint = () => {
      const duration = element.duration
      if (Number.isFinite(duration) && duration > 0 && element.readyState >= 2) {
        const time = element.currentTime
        const rate = element.playbackRate || 1
        if (time + duration / 2 < previousTime) wrapped = true
        const tail = ease(1 - (duration - time) / rate / LOOP_FADE_SECONDS)
        const opening = wrapped ? ease(1 - time / rate / LOOP_FADE_SECONDS) : 0
        fade.style.opacity = Math.max(tail, opening).toFixed(3)
        previousTime = time
      }
    }
    const tick = () => {
      frame = 0
      if (element.paused || element.ended || document.hidden) return
      paint()
      frame = requestAnimationFrame(tick)
    }
    const start = () => { if (!frame && !element.paused && !document.hidden) frame = requestAnimationFrame(tick) }
    const stop = () => { cancelAnimationFrame(frame); frame = 0 }
    const refresh = () => { stop(); paint(); start() }
    element.addEventListener('playing', start)
    element.addEventListener('pause', stop)
    element.addEventListener('waiting', stop)
    element.addEventListener('seeked', refresh)
    element.addEventListener('loadeddata', refresh)
    refresh()
    return () => {
      stop()
      element.removeEventListener('playing', start)
      element.removeEventListener('pause', stop)
      element.removeEventListener('waiting', stop)
      element.removeEventListener('seeked', refresh)
      element.removeEventListener('loadeddata', refresh)
    }
  }, [videoRef, fadeRef, source, enabled])
}

export default function Hero({ directionsUrl }) {
  const section = useRef(null)
  const video = useRef(null)
  const loopFade = useRef(null)
  const [manuallyPaused, setManuallyPaused] = useState(false)
  const [mobile, setMobile] = useState(() => matchMedia('(max-width: 700px)').matches)
  const [allowed, setAllowed] = useState(false)
  const [readySource, setReadySource] = useState('')
  const [playingSource, setPlayingSource] = useState('')
  const [failedSource, setFailedSource] = useState('')
  const active = mobile ? media.mobile : media.desktop
  const source = versioned(active.src, active.revision)
  const ready = readySource === source
  const playing = playingSource === source
  const failed = failedSource === source
  useLoopFade(video, loopFade, source, allowed && !failed)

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
    setPlaybackSpeed(element)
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
  }, [source, allowed, failed, manuallyPaused])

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
          <source media="(max-width: 700px)" srcSet={versioned(media.mobile.poster, media.mobile.revision)}/>
          <img src={versioned(media.desktop.poster, media.desktop.revision)} alt="Burger gourmet în lumină caldă la Bistro Le Burger" fetchPriority="high" width={media.desktop.width} height={media.desktop.height}/>
        </picture>
        {allowed && !failed && active.src && <>
          <video
            key={source}
            ref={video}
            src={source}
            className={`hero-video ${ready ? 'is-ready' : ''}`}
            autoPlay={!manuallyPaused}
            muted loop playsInline preload="metadata"
            poster={versioned(active.poster, active.revision)} aria-hidden="true"
            onLoadedMetadata={event => setPlaybackSpeed(event.currentTarget)}
            onLoadedData={() => setReadySource(source)}
            onPlaying={() => { setPlayingSource(source); setReadySource(source) }}
            onPause={() => setPlayingSource(current => current === source ? '' : current)}
            onError={() => { setFailedSource(source); setPlayingSource('') }}
          />
          <div ref={loopFade} className="hero-loop-fade" aria-hidden="true"/>
        </>}
      </div>
      <div className="hero-shade"/>
      <div className="hero-content container" data-depth="0.09">
        <a className="hero-location" href={directionsUrl} target="_blank" rel="noopener noreferrer">
          <span className="hero-location-identity">
            <span className="hero-location-star" aria-hidden="true"><Icon name="asterisk" size={24}/></span>
            <span className="hero-location-label">
              <span>BISTRO LE BURGER</span>
              <span className="hero-location-city"><span aria-hidden="true">·</span> RÂMNICU VÂLCEA</span>
            </span>
          </span>
          <span className="hero-location-address"><Icon name="pin" size={16}/><span>Bulevardul Dem Rădulescu 32</span></span>
        </a>
        <h1>Poftă de<br/>ceva <em>bun.</em></h1>
        <p>Un burger pe cinste. O masă cu ai tăi.<br/>Un motiv în plus să mai rămâi.</p>
        <div className="hero-actions">
          <a href="/meniu/" className="button button-cream">Descoperă meniul</a>
          <a href="tel:+40725205132" className="text-link light-link">Hai la o masă</a>
        </div>
      </div>
      <div className="hero-seal" data-depth="0.15"><span>GUST BUN</span><BurgerMark/><span>COMPANIE BUNĂ</span></div>
      {allowed && ready && !failed && (
        <button className="motion-toggle hero-motion-toggle" type="button" onClick={toggle} aria-label={playing ? 'Pauză film de fundal' : 'Redă filmul de fundal'}>
          <Icon name={playing ? 'pause' : 'play'} size={16}/>{playing ? 'Pauză' : 'Redă'}
        </button>
      )}
      {/* <div className="hero-bottom container">
        <a href={directionsUrl} target="_blank" rel="noopener noreferrer"><Icon name="pin" size={17}/> Bulevardul Dem Rădulescu 32</a>
        <span className="hero-scroll"><span/> FĂ LOC POFTEI</span>
        {allowed && ready && !failed ? (
          <button className="motion-toggle" onClick={toggle} aria-label={playing ? 'Pauză film de fundal' : 'Redă filmul de fundal'}>
            <Icon name={playing ? 'pause' : 'play'} size={16}/>{playing ? 'Pauză' : 'Redă'}
          </button>
        ) : <span className="hero-caption">MÂNCARE BUNĂ. MOMENTE ÎMPREUNĂ.</span>}
      </div> */}
    </section>
  )
}
