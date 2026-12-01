import { useEffect, useRef } from 'react'
import { Icon } from './Icons.jsx'
import './Nutrition.css'

export function NutritionContent({ nutrition, heading: Heading = 'h4', showAllergensAndAdditives = true }) {
  return (
    <>
      <Heading>Valori nutriționale / {nutrition.basis || '100 g'}</Heading>
      {nutrition.values?.length > 0 ? (
        <dl>{nutrition.values.map((value, index) => <div key={index}><dt>{value.label}</dt><dd>{value.value}</dd></div>)}</dl>
      ) : <p>{nutrition.text}</p>}
      {showAllergensAndAdditives && nutrition.allergens && <p><strong>Alergeni:</strong> {nutrition.allergens}</p>}
      {showAllergensAndAdditives && nutrition.additives && <p><strong>Aditivi:</strong> {nutrition.additives}</p>}
    </>
  )
}

export function NutritionTrigger({ item, onOpen }) {
  return (
    <button
      type="button"
      className="nutrition-trigger"
      aria-haspopup="dialog"
      aria-controls="nutrition-dialog"
      aria-label={`Ingrediente, alergeni & valori nutriționale: ${item.name}`}
      onClick={event => {
        event.currentTarget.focus({ preventScroll: true })
        onOpen(item)
      }}
    >
      <span>Ingrediente, alergeni & valori nutriționale</span>
      <span className="nutrition-trigger-icon" aria-hidden="true">+</span>
    </button>
  )
}

export function NutritionDialog({ item, onClose }) {
  const dialog = useRef(null)

  useEffect(() => {
    if (!item) return
    const element = dialog.current
    const trigger = document.activeElement
    const previousOverflow = document.body.style.overflow
    const previousPadding = document.body.style.paddingRight
    const scrollbarWidth = window.innerWidth - document.documentElement.clientWidth
    const bodyPadding = Number.parseFloat(getComputedStyle(document.body).paddingRight) || 0

    document.body.style.paddingRight = `${bodyPadding + scrollbarWidth}px`
    document.body.style.overflow = 'hidden'
    element.showModal()

    return () => {
      if (element.open) element.close()
      document.body.style.overflow = previousOverflow
      document.body.style.paddingRight = previousPadding
      if (trigger instanceof HTMLElement && trigger.isConnected) trigger.focus({ preventScroll: true })
    }
  }, [item])

  const close = () => dialog.current?.close()
  const closeFromTouch = event => {
    const backdrop = event.currentTarget === dialog.current
    if (backdrop && event.target !== event.currentTarget) return
    const touch = event.changedTouches[0]
    if (!touch) return
    const bounds = event.currentTarget.getBoundingClientRect()
    const inside = touch.clientX >= bounds.left && touch.clientX <= bounds.right && touch.clientY >= bounds.top && touch.clientY <= bounds.bottom
    if (backdrop ? !inside : inside) {
      event.preventDefault()
      close()
    }
  }
  const closeFromBackdrop = event => {
    if (event.target !== event.currentTarget) return
    const bounds = event.currentTarget.getBoundingClientRect()
    if (event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom) close()
  }
  const keepFocusInside = event => {
    if (event.key !== 'Tab') return
    const elements = [...event.currentTarget.querySelectorAll('button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])')].filter(element => element.getClientRects().length > 0)
    const first = elements[0]
    const last = elements[elements.length - 1]
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault()
      last?.focus()
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault()
      first?.focus()
    }
  }

  return (
    <dialog
      ref={dialog}
      id="nutrition-dialog"
      className="nutrition-dialog"
      aria-labelledby="nutrition-dialog-title"
      aria-modal="true"
      onClick={closeFromBackdrop}
      onTouchEnd={closeFromTouch}
      onKeyDown={keepFocusInside}
      onClose={event => { if (!event.currentTarget.open) onClose() }}
    >
      <header className="nutrition-dialog-header">
        <div className="nutrition-dialog-title-row">
          <h2 id="nutrition-dialog-title">{item?.name || 'Detalii despre preparat'}</h2>
          {item?.weight && <p className="nutrition-dialog-weight">{item.weight}</p>}
        </div>
        <button type="button" className="nutrition-dialog-close" onClick={close} onTouchEnd={closeFromTouch} aria-label="Închide detaliile preparatului"><Icon name="close" size={22}/></button>
      </header>
      <div className="nutrition-dialog-body" tabIndex={0} role="region" aria-label="Informații despre preparat">
        {item?.description && <section className="nutrition-dialog-ingredients"><h3>Ingrediente</h3><p>{item.description}</p></section>}
        {item && (item.nutrition ? (
          <section className="nutrition-dialog-facts"><NutritionContent nutrition={item.nutrition} heading="h3"/></section>
        ) : <p className="nutrition-dialog-note">Pentru informații despre alergeni și valori nutriționale, te rugăm să ne contactezi înainte de a comanda.</p>)}
      </div>
    </dialog>
  )
}
