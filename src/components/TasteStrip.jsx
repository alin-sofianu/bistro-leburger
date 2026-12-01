import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Icon } from './Icons.jsx'

export default function TasteStrip({ chapters }) {
  const viewport = useRef(null)
  const track = useRef(null)
  const pausedPosition = useRef(0)
  const drag = useRef(null)
  const suppressClick = useRef(false)
  const [paused, setPaused] = useState(false)
  const [hovered, setHovered] = useState(false)
  const [focused, setFocused] = useState(false)
  const [dragging, setDragging] = useState(false)
  const [reducedMotion, setReducedMotion] = useState(() => matchMedia('(prefers-reduced-motion: reduce)').matches)
  const scrollable = paused || reducedMotion
  const manual = scrollable || focused || dragging

  const capturePosition = useCallback(() => {
    const element = viewport.current
    const moving = track.current
    if (!element || !moving || element.closest('.is-manual')) return
    const transform = getComputedStyle(moving).transform
    const offset = transform === 'none' ? 0 : new DOMMatrixReadOnly(transform).m41
    pausedPosition.current = element.scrollLeft - offset
  }, [])

  useEffect(() => {
    const preference = matchMedia('(prefers-reduced-motion: reduce)')
    const update = () => { capturePosition(); setReducedMotion(preference.matches) }
    preference.addEventListener('change', update)
    return () => preference.removeEventListener('change', update)
  }, [capturePosition])

  // Convert the animated offset to native scrolling, then resume at that same position.
  useLayoutEffect(() => {
    const element = viewport.current
    const moving = track.current
    if (manual) {
      element.scrollLeft = pausedPosition.current
      const active = document.activeElement
      if (active !== element && element.contains(active)) active.scrollIntoView({ block: 'nearest', inline: 'nearest' })
    } else {
      const width = moving.firstElementChild.getBoundingClientRect().width
      const duration = Number.parseFloat(getComputedStyle(moving).animationDuration) || 95
      const progress = width ? (element.scrollLeft % width) / width : 0
      moving.style.animationDelay = `${-progress * duration}s`
      element.scrollLeft = 0
    }
  }, [manual])

  useEffect(() => {
    if (!scrollable) return
    const element = viewport.current
    const scroll = event => {
      if (event.ctrlKey) return
      let distance = Math.abs(event.deltaX) > Math.abs(event.deltaY) ? event.deltaX : event.deltaY
      if (event.deltaMode === 1) distance *= 24
      if (event.deltaMode === 2) distance *= element.clientWidth
      const next = Math.max(0, Math.min(element.scrollWidth - element.clientWidth, element.scrollLeft + distance))
      if (next === element.scrollLeft) return
      event.preventDefault()
      element.scrollLeft = next
    }
    element.addEventListener('wheel', scroll, { passive: false })
    return () => element.removeEventListener('wheel', scroll)
  }, [scrollable])

  const endDrag = event => {
    if (viewport.current.hasPointerCapture(event.pointerId)) viewport.current.releasePointerCapture(event.pointerId)
    drag.current = null
    setDragging(false)
  }

  return (
    <div
      className={`taste-strip${paused ? ' is-paused' : ''}${hovered ? ' is-hovered' : ''}${scrollable ? ' is-scrollable' : ''}${manual ? ' is-manual' : ''}${dragging ? ' is-dragging' : ''}`}
      onPointerEnter={event => {
        if (event.pointerType === 'mouse' && matchMedia('(hover: hover)').matches) { capturePosition(); setHovered(true) }
      }}
      onPointerLeave={() => setHovered(false)}
    >
      <div
        ref={viewport}
        id="food-category-strip"
        className="taste-strip-viewport"
        tabIndex={0}
        role="region"
        aria-label="Capitolele meniului"
        onFocus={event => {
          capturePosition()
          setFocused(true)
          if (manual && event.target !== event.currentTarget) event.target.scrollIntoView({ block: 'nearest', inline: 'nearest' })
        }}
        onBlur={event => { if (!event.currentTarget.contains(event.relatedTarget)) setFocused(false) }}
        onPointerDown={event => {
          suppressClick.current = false
          if (!scrollable || event.pointerType === 'touch' || event.button !== 0) return
          drag.current = { id: event.pointerId, x: event.clientX, y: event.clientY, left: event.currentTarget.scrollLeft, moved: false }
        }}
        onPointerMove={event => {
          const start = drag.current
          if (!start || start.id !== event.pointerId) return
          const distance = event.clientX - start.x
          if (!start.moved) {
            if (Math.abs(distance) < 6 || Math.abs(distance) < Math.abs(event.clientY - start.y)) return
            start.moved = true
            suppressClick.current = true
            event.currentTarget.setPointerCapture(event.pointerId)
            setDragging(true)
          }
          event.preventDefault()
          event.currentTarget.scrollLeft = start.left - distance
        }}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
        onLostPointerCapture={() => { drag.current = null; setDragging(false) }}
        onPointerLeave={() => { if (drag.current && !drag.current.moved) drag.current = null }}
        onDragStart={event => event.preventDefault()}
        onClickCapture={event => {
          if (!suppressClick.current) return
          event.preventDefault()
          event.stopPropagation()
          suppressClick.current = false
        }}
        onKeyDown={event => {
          suppressClick.current = false
          if (event.target !== event.currentTarget) return
          const element = event.currentTarget
          const offsets = { ArrowLeft: element.scrollLeft - 100, ArrowRight: element.scrollLeft + 100, Home: 0, End: element.scrollWidth }
          if (!(event.key in offsets)) return
          event.preventDefault()
          element.scrollLeft = offsets[event.key]
        }}
      >
        <div ref={track} className="taste-strip-track">
          {[0, 1].map(copy => (
            <ul className="taste-strip-group" key={copy} aria-hidden={copy === 1 ? true : undefined}>
              {chapters.map(chapter => (
                <li className="taste-strip-item" key={chapter.id}>
                  <a href={`/meniu/?category=${chapter.id}`} tabIndex={copy === 1 ? -1 : undefined}>{chapter.label}</a>
                  <span className="strip-star" aria-hidden="true"><Icon name="asterisk" size={27}/></span>
                </li>
              ))}
            </ul>
          ))}
        </div>
      </div>
      <button
        className="taste-strip-control"
        type="button"
        onClick={() => { capturePosition(); setPaused(value => !value) }}
        aria-label={paused ? 'Reia derularea categoriilor' : 'Pauză derularea categoriilor'}
        aria-pressed={paused}
        aria-controls="food-category-strip"
        title={paused ? 'Reia derularea' : 'Pauză'}
      >
        <Icon name={paused ? 'play' : 'pause'} size={17}/>
      </button>
    </div>
  )
}
