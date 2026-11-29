import { useEffect, useState } from 'react'

const styles = `
.hero-preview{position:fixed;right:20px;bottom:20px;z-index:100;width:350px;max-width:calc(100vw - 32px);padding:16px;background:#faf8f1;color:#233e32;border:1px solid #d4dac8;border-radius:10px;box-shadow:0 8px 40px #07160b30;font-family:'DM Sans',sans-serif;text-shadow:none}
.hero-preview__heading{display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:12px;font-size:14px;font-weight:600}
.hero-preview__utility{display:flex;gap:8px;align-items:center}
.hero-preview__utility button{padding:5px;background:transparent;font-size:12px;text-decoration:underline;text-underline-offset:3px}
.hero-preview__choices{display:grid;grid-template-columns:repeat(var(--preview-choices,3),minmax(0,1fr));gap:7px}
.hero-preview__choices button:last-child:nth-child(4n+1){grid-column:1/-1}
.hero-preview__choices button{min-height:42px;flex:1;padding:8px 10px;border:1px solid #b6c0a9;border-radius:4px;background:transparent;font-size:14px;line-height:1.2}
.hero-preview__choices button[aria-pressed=true]{background:#233e32;border-color:#233e32;color:#faf8f1}
.hero-preview__file{display:block;margin-top:12px;font-size:14px;overflow-wrap:anywhere}
.hero-preview__meta{display:block;margin-top:5px;font-size:12px;color:#687160;line-height:1.5}
.hero-preview__actions{display:flex;gap:8px;margin-top:14px}
.hero-preview__actions button{padding:8px 13px;min-height:40px;background:#e9eddf;border-radius:4px;font-size:14px}
.hero-preview__actions button:disabled{opacity:.5;cursor:default}
.hero-preview__crop{display:none;margin-top:15px;font-size:14px}
.hero-preview__crop>span{display:flex;justify-content:space-between;gap:10px;margin-bottom:5px}
.hero-preview__crop input{width:100%;accent-color:#233e32;min-height:30px}
.hero-preview__notice{display:block;margin-top:10px;color:#8a3e29;font-size:12px;line-height:1.5}
.hero-preview__empty{font-size:14px;line-height:1.6}
.hero-preview.is-collapsed{padding:10px 12px}
.hero-preview.is-collapsed .hero-preview__heading{margin-bottom:8px;font-size:12px}
@media(max-width:700px){.hero-preview{right:12px;bottom:12px;max-width:calc(100vw - 24px)}.hero-preview__crop{display:block}.hero-preview__choices button,.hero-preview__actions button{min-height:44px}}
`

export default function HeroVideoPreview({ onChange, onToggle, videoRef, playing, canPlay, failed }) {
  const [clips, setClips] = useState([])
  const [selected, setSelected] = useState('')
  const [collapsed, setCollapsed] = useState(() => innerWidth < 700)
  const [error, setError] = useState('')
  const [position, setPosition] = useState(60)

  useEffect(() => {
    const controller = new AbortController()
    fetch('/research/video-candidates/manifest.json', { signal: controller.signal })
      .then(response => { if (!response.ok) throw new Error('Candidate list unavailable'); return response.json() })
      .then(items => {
        if (!Array.isArray(items) || !items.length) throw new Error('No video candidates found')
        setClips(items)
        const query = new URLSearchParams(location.search)
        const requested = query.get('video-preview')
        const clip = requested === 'poster' ? null : items.find(item => item.id === requested) || items[0]
        const value = Number(query.get('video-focus'))
        const focus = query.has('video-focus') && Number.isFinite(value) ? Math.max(0, Math.min(100, value)) : clip?.mobilePosition ?? 60
        setSelected(clip?.id || 'poster')
        setPosition(focus)
        onChange(clip ? { ...clip, mobilePosition: focus } : { src: '', poster: '/images/hero-poster.jpg' })
      })
      .catch(problem => { if (problem.name !== 'AbortError') setError(problem.message) })
    return () => controller.abort()
  }, [onChange])

  const clip = clips.find(item => item.id === selected)

  function choose(id) {
    const item = clips.find(item => item.id === id)
    const focus = item?.mobilePosition ?? 60
    setSelected(id)
    setPosition(focus)
    const url = new URL(location.href)
    url.searchParams.set('video-preview', id)
    url.searchParams.delete('video-focus')
    history.replaceState(null, '', url)
    onChange(item ? { ...item, mobilePosition: focus } : { src: '', poster: '/images/hero-poster.jpg' })
  }

  function crop(value) {
    const focus = Number(value)
    setPosition(focus)
    const url = new URL(location.href)
    url.searchParams.set('video-focus', String(focus))
    history.replaceState(null, '', url)
    if (clip) onChange({ ...clip, mobilePosition: focus })
  }

  function close() {
    const url = new URL(location.href)
    url.searchParams.delete('video-preview')
    url.searchParams.delete('video-focus')
    history.replaceState(null, '', url)
    onChange(null)
  }

  function restart() {
    const element = videoRef.current
    if (!element) return
    element.currentTime = 0
    element.play().catch(() => {})
  }

  return <aside className={`hero-preview ${collapsed ? 'is-collapsed' : ''}`} aria-label="Hero video comparison">
    <style>{styles}</style>
    <div className="hero-preview__heading"><span>Hero video preview</span><div className="hero-preview__utility"><button onClick={() => setCollapsed(!collapsed)}>{collapsed ? 'Details' : 'Minimize'}</button><button onClick={close}>Exit</button></div></div>
    {error ? <p className="hero-preview__empty" role="status">{error}</p> : <>
      <div className="hero-preview__choices" style={{ '--preview-choices': Math.min(4, clips.length + 1) }} aria-label="Choose a hero background">{clips.map(item => <button key={item.id} onClick={() => choose(item.id)} aria-pressed={selected === item.id}>{item.label}</button>)}<button onClick={() => choose('poster')} aria-pressed={selected === 'poster'}>Poster</button></div>
      {!collapsed && <div aria-live="polite"><span className="hero-preview__file">{clip?.filename || 'Original hero poster'}</span>{clip && <span className="hero-preview__meta">{clip.width} × {clip.height} · {clip.duration.toFixed(1)} s · {(clip.bytes / 1e6).toFixed(2)} MB</span>}
        {clip && <><div className="hero-preview__actions"><button onClick={onToggle} disabled={!canPlay || failed}>{playing ? 'Pause preview' : 'Play preview'}</button><button onClick={restart} disabled={!canPlay || failed}>Restart</button></div><label className="hero-preview__crop"><span>Mobile crop <output>{position}%</output></span><input type="range" min="0" max="100" value={position} onChange={event => crop(event.target.value)} aria-label="Mobile crop position"/></label></>}
        {clip && !canPlay && <span className="hero-preview__notice">Background motion is disabled by your motion or data-saving preference.</span>}
        {failed && <span className="hero-preview__notice">This clip could not be played. The poster is shown instead.</span>}
      </div>}
    </>}
  </aside>
}
