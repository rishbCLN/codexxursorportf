import { useEffect, useState } from 'react'

/* ---------------------------------------------------------------------------
   DEBUG HUD — only with ?debug in the address. A small readout in the corner
   that shows what this device and browser actually do: the screen, the scroll
   pacing in force, how long the page is, and after each swipe or scroll, how
   far the page moved and how much of the site and of the current section that
   was. Nothing is sent anywhere; it is only drawn on the screen.
--------------------------------------------------------------------------- */

const SECTIONS = ['#hero', '.emerge', '#about', '.br', '#work', '.wn', '#research', '.gt', '#toolkit', '#contact']

function where(y: number) {
  const mid = y + window.innerHeight / 2
  let name = '-'
  let prog = 0
  for (const sel of SECTIONS) {
    const el = document.querySelector<HTMLElement>(sel)
    if (!el) continue
    const top = el.getBoundingClientRect().top + window.scrollY
    if (mid >= top && mid < top + el.offsetHeight) {
      name = sel
      const len = Math.max(1, el.offsetHeight - window.innerHeight)
      prog = Math.min(1, Math.max(0, (y - top) / len))
    }
  }
  return { name, prog }
}

export function DebugHud() {
  const [lines, setLines] = useState<string[]>([])
  const [last, setLast] = useState('swipe or scroll once')

  useEffect(() => {
    let startY = window.scrollY
    let startSec = where(startY)
    let settle = 0
    let moving = false
    let frames = 0
    let fps = 0
    let t0 = performance.now()
    let raf = 0
    const tick = (t: number) => {
      frames += 1
      if (t - t0 > 1000) {
        fps = Math.round((frames * 1000) / (t - t0))
        frames = 0
        t0 = t
      }
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)

    const info = () => {
      const de = document.documentElement
      const total = de.scrollHeight - window.innerHeight
      const s = where(window.scrollY)
      const svh = typeof CSS !== 'undefined' && CSS.supports?.('height', '1svh')
      setLines([
        `${window.innerWidth}x${window.innerHeight} dpr ${window.devicePixelRatio}`,
        `touch ${matchMedia('(hover: none) and (pointer: coarse)').matches} · pace ${getComputedStyle(de).getPropertyValue('--pace').trim() || '?'} · svh ${svh}`,
        `page ${total}px · at ${Math.round(window.scrollY)} (${((window.scrollY / Math.max(1, total)) * 100).toFixed(1)}%)`,
        `${s.name} ${(s.prog * 100).toFixed(1)}% · ${fps} fps`,
        navigator.userAgent.replace(/\s*\(KHTML, like Gecko\)/, '').slice(0, 120),
      ])
    }
    const begin = () => {
      if (moving) return
      moving = true
      startY = window.scrollY
      startSec = where(startY)
    }
    const onScroll = () => {
      begin()
      info()
      window.clearTimeout(settle)
      settle = window.setTimeout(() => {
        moving = false
        const total = document.documentElement.scrollHeight - window.innerHeight
        const d = window.scrollY - startY
        const end = where(window.scrollY)
        const sec = end.name === startSec.name ? ` · ${end.name} ${((end.prog - startSec.prog) * 100).toFixed(1)}%` : ` · ${startSec.name} → ${end.name}`
        setLast(`last move ${Math.round(d)}px = ${((d / Math.max(1, total)) * 100).toFixed(2)}% of site${sec}`)
        info()
      }, 900)
    }
    const onTouch = () => {
      if (!moving) {
        startY = window.scrollY
        startSec = where(startY)
      }
    }
    info()
    const iv = window.setInterval(info, 1000)
    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('touchstart', onTouch, { passive: true })
    return () => {
      cancelAnimationFrame(raf)
      window.clearInterval(iv)
      window.clearTimeout(settle)
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('touchstart', onTouch)
    }
  }, [])

  return (
    <div className="debug-hud" aria-hidden="true">
      {lines.map((l, i) => (
        <div key={i}>{l}</div>
      ))}
      <div className="debug-hud-last">{last}</div>
    </div>
  )
}
