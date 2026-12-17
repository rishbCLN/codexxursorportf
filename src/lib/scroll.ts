import type Lenis from 'lenis'

// The single Lenis instance (null when smooth scrolling is off), plus a
// reference-counted scroll lock used by the loader and the menu.
let lenis: Lenis | null = null
let locks = 0

export const setLenis = (instance: Lenis | null) => {
  lenis = instance
  if (lenis && locks > 0) lenis.stop()
}
export const getLenis = () => lenis

export function lockScroll() {
  locks += 1
  if (locks === 1) {
    lenis?.stop()
    document.documentElement.classList.add('is-locked')
  }
}

export function unlockScroll() {
  if (locks === 0) return
  locks -= 1
  if (locks === 0) {
    document.documentElement.classList.remove('is-locked')
    lenis?.start()
  }
}

// Long jumps (the menu, "Back to top", a shared #link) don't fly through the
// page. Gliding 20+ screens in a second ran the pinned hero, the warp and every
// 3D stage at fast-forward, and woke and slept each WebGL scene on the way: on
// the trip back to the top the whole site visibly tore. Instead a curtain
// closes, the page jumps while covered, the scenes settle on their new frame,
// and the curtain opens on the destination. Short hops still glide.
const GLIDE_LIMIT = 1.6 // viewport heights
const CUT_EASE = 'cubic-bezier(.76,0,.24,1)'
let cutting = false
let curtain: HTMLDivElement | null = null
let curtainLabel: HTMLSpanElement | null = null

function getCurtain() {
  if (curtain && curtainLabel) return { curtain, label: curtainLabel }
  curtain = document.createElement('div')
  curtain.className = 'page-cut'
  curtain.setAttribute('aria-hidden', 'true')
  curtainLabel = document.createElement('span')
  curtainLabel.className = 'page-cut-label'
  curtain.appendChild(curtainLabel)
  document.body.appendChild(curtain)
  return { curtain, label: curtainLabel }
}

const nextFrame = () => new Promise<void>((resolve) => requestAnimationFrame(() => resolve()))
const wait = (ms: number) => new Promise<void>((resolve) => window.setTimeout(resolve, ms))

function jumpTo(top: number) {
  if (lenis) lenis.scrollTo(top, { immediate: true, force: true })
  else window.scrollTo({ top, behavior: 'auto' })
}

async function cutTo(top: number, label: string) {
  if (cutting) return
  cutting = true
  const { curtain: panel, label: text } = getCurtain()
  text.textContent = label
  panel.classList.add('is-active')
  try {
    await panel.animate([{ clipPath: 'inset(100% 0 0 0)' }, { clipPath: 'inset(0 0 0 0)' }], { duration: 560, easing: CUT_EASE, fill: 'forwards' }).finished
    jumpTo(top)
    // Let scroll-linked values, smoothing and the 3D scenes catch up while covered.
    await nextFrame()
    await nextFrame()
    await wait(380)
    await panel.animate([{ clipPath: 'inset(0 0 0 0)' }, { clipPath: 'inset(0 0 100% 0)' }], { duration: 720, easing: CUT_EASE, fill: 'forwards' }).finished
  } finally {
    panel.classList.remove('is-active')
    panel.getAnimations().forEach((animation) => animation.cancel())
    cutting = false
  }
}

const LABELS: Record<string, string> = {
  '#top': 'Back to top',
  '#hero': 'Back to top',
  '#about': 'Manifesto',
  '#work': 'Selected work',
  '#research': 'Reading room',
  '#principles': 'Principles',
  '#toolkit': 'Toolkit',
  '#contact': 'Contact',
}

export function scrollToTarget(hash: string) {
  let el: HTMLElement | null = null
  if (hash !== '#top') {
    try {
      el = document.querySelector<HTMLElement>(hash)
    } catch {
      el = null
    }
    if (!el) return false
  }
  const top = el ? Math.max(0, el.getBoundingClientRect().top + window.scrollY) : 0
  const distance = Math.abs(top - window.scrollY)
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches

  if (reduced) {
    jumpTo(top)
    return true
  }
  if (distance > window.innerHeight * GLIDE_LIMIT && typeof Element.prototype.animate === 'function') {
    void cutTo(top, LABELS[hash] ?? '')
    return true
  }
  if (lenis) lenis.scrollTo(top, { duration: 1.1, force: true })
  else window.scrollTo({ top, behavior: 'smooth' })
  return true
}
