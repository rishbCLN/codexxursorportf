import { motion, useMotionValue, useMotionValueEvent, useScroll, useTransform } from 'framer-motion'
import type { MotionValue } from 'framer-motion'
import { ArrowUpRight, Check, Copy } from 'lucide-react'
import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react'
import type { RefObject } from 'react'
import SceneBoundary from '../SceneBoundary'
import { RollText } from '../components/RollText'
import { sections, site, socials } from '../content'
import { useSmoothed } from '../useSmoothed'

const ContactCrystals = lazy(() => import('../ContactCrystals'))

/* ---------------------------------------------------------------------------
   CONTACT — the last section, and the end of the page.

   The Toolkit ends with the screen full of the glass's light. Contact takes
   that light and keeps it to the very end, as one amber point:

   1. The light pulls in to a point, and the page goes pitch black.
   2. The question builds itself, each line in its own way: HAVE A slides in
      leaning, PROJECT's letters stand up one by one, "mind" is written in by
      hand, and LET'S TALK. arrives as an outline that the scroll fills in.
   3. A row of glass crystals rises beside it, GitHub, LinkedIn and email,
      each holding its mark in front (ContactCrystals.tsx).
   4. The email comes up big, to click or copy. The point of light lands
      beside it as the "available" dot.
   5. The outro: the question lifts away, my name rises across the whole
      width letter by letter, and the point of light flies in to become its
      full stop. The light that filled the screen ends the page.

   The section is pinned for 480svh of scroll (beats below, in svh). It
   overlaps the Toolkit's last screen (negative margin) and only shows from
   the moment the Toolkit lets go.
--------------------------------------------------------------------------- */

const SCROLL_SVH = 480 // must match .ct height minus one screen
const at = (svh: number) => svh / SCROLL_SVH
const C = {
  collapse: [0, 80],
  have: [70, 140],
  project: [90, 135], // first letter; each next one starts 7svh later
  mind: [130, 195],
  ask: [172, 228],
  talkLine: [160, 185],
  talkFill: [170, 245],
  prisms: [200, 265],
  rule: [230, 275],
  mail: [240, 295],
  toAvail: [250, 305],
  details: [275, 315],
  lift: [340, 400],
  credits: [380, 410],
  name: [385, 419], // first letter; each next one starts 3.4svh later
  toStop: [360, 462],
  end: [450, 475],
}

const clamp01 = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x)
const smooth = (a: number, b: number, x: number) => {
  const t = clamp01((x - a) / (b - a))
  return t * t * (3 - 2 * t)
}
const easeOut = (t: number) => 1 - Math.pow(1 - t, 3)
// progress of beat [a, b] (in svh) at scroll x (0..1)
const beat = ([a, b]: number[], x: number) => smooth(at(a), at(b), x)

const NAME = site.name.toUpperCase()
const STOP = { x: 1038, y: 119, r: 13 } // the full stop, in the name's viewBox
const NAME_BOX = { w: 1080, h: 150 }

// Where an element sits inside the stage (its box), ignoring transforms.
function boxIn(el: Element, stage: HTMLElement) {
  const e = el as HTMLElement
  let x = 0
  let y = 0
  let node: HTMLElement | null = e
  while (node && node !== stage) {
    x += node.offsetLeft
    y += node.offsetTop
    node = node.offsetParent as HTMLElement | null
  }
  return { x, y, w: e.offsetWidth, h: e.offsetHeight }
}

export function Contact() {
  const ref = useRef<HTMLElement | null>(null)
  const stage = useRef<HTMLDivElement>(null)
  const availDot = useRef<HTMLElement>(null)
  const nameSvg = useRef<HTMLDivElement>(null)
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start start', 'end end'] })
  const p = useSmoothed(scrollYProgress, 90)

  // Shows from the instant the Toolkit lets go (raw scroll).
  const cut = useTransform(scrollYProgress, (r) => (r <= 0.0005 ? 0 : 1))
  const visibility = useTransform(cut, (c) => (c ? 'visible' : 'hidden'))

  // 1. The light pulls in to a point; the ground goes pitch black.
  const lightScale = useTransform(p, (x) => Math.max(0.0001, 1 - easeOut(beat(C.collapse, x))))
  const lightOpacity = useTransform(p, (x) => 1 - smooth(at(62), at(82), x))
  const ground = useTransform(p, (x) => {
    const k = smooth(0, at(60), x)
    return `rgb(${Math.round(10 - 5 * k)}, ${Math.round(8 - 3 * k)}, ${Math.round(16 - 11 * k)})`
  })

  // The point of light: the middle of the screen → the "available" dot → the
  // full stop after my name.
  const spots = useRef({ cx: 0, cy: 0, ax: 0, ay: 0, sx: 0, sy: 0, ss: 1 })
  const dotX = useMotionValue(0)
  const dotY = useMotionValue(0)
  const dotScale = useMotionValue(1)
  const place = useCallback(
    (x: number) => {
      const s = spots.current
      const k1 = easeOut(beat(C.toAvail, x))
      const k2 = beat(C.toStop, x)
      const e2 = k2 * k2 * (3 - 2 * k2)
      const px = s.cx + (s.ax - s.cx) * k1
      const py = s.cy + (s.ay - s.cy) * k1 - Math.sin(Math.PI * k1) * 70
      dotX.set(px + (s.sx - px) * e2)
      dotY.set(py + (s.sy - py) * e2 - Math.sin(Math.PI * e2) * 120)
      dotScale.set(1 + (s.ss - 1) * smooth(0.7, 1, k2))
    },
    [dotX, dotY, dotScale],
  )
  useEffect(() => {
    const read = () => {
      const st = stage.current
      const a = availDot.current
      const n = nameSvg.current
      if (!st || !a || !n) return
      const ab = boxIn(a, st)
      const nb = boxIn(n, st)
      const k = nb.w / NAME_BOX.w
      spots.current = {
        cx: st.offsetWidth / 2,
        cy: st.offsetHeight / 2,
        ax: ab.x + ab.w / 2,
        ay: ab.y + ab.h / 2,
        sx: nb.x + STOP.x * k,
        sy: nb.y + STOP.y * k,
        ss: (STOP.r * 2 * k) / 10,
      }
      place(p.get())
    }
    read()
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(read) : null
    if (stage.current) ro?.observe(stage.current)
    window.addEventListener('resize', read)
    document.fonts?.ready.then(read)
    return () => {
      ro?.disconnect()
      window.removeEventListener('resize', read)
    }
  }, [p, place])
  useMotionValueEvent(p, 'change', place)
  const dotOn = useTransform(p, (x) => smooth(at(60), at(78), x))

  // The ask (question, prisms, email) and the outro (my name).
  const askY = useTransform(p, (x) => `${(-beat(C.lift, x) * 16).toFixed(2)}svh`)
  const askOpacity = useTransform(p, (x) => 1 - beat(C.lift, x))
  const askVisibility = useTransform(askOpacity, (o) => (o > 0.02 ? 'visible' : 'hidden'))
  const outroVisibility = useTransform(p, (x) => (x > at(C.lift[0]) ? 'visible' : 'hidden'))

  // The prisms, and the cursor naming whichever is under it.
  const prismsOn = useTransform(p, (x) => beat(C.prisms, x))
  const prismsY = useTransform(prismsOn, (v) => `${((1 - v) * 6).toFixed(2)}svh`)
  const [prismsLive, setPrismsLive] = useState(false)
  useMotionValueEvent(p, 'change', (x) => setPrismsLive(x > at(C.prisms[0]) && x < at(C.lift[1])))
  const focus = useMotionValue(-1)
  const prismsRef = useRef<HTMLDivElement>(null)
  useMotionValueEvent(focus, 'change', (value) => {
    const el = prismsRef.current
    if (!el) return
    // the prisms are the socials, in the same order
    const name = value > -0.5 ? socials[Math.round(value)]?.label : undefined
    if (name) el.setAttribute('data-cursor', name === 'Email' ? 'Write' : name)
    else el.removeAttribute('data-cursor')
    el.dispatchEvent(new PointerEvent('pointerover', { bubbles: true, pointerType: 'mouse' }))
  })

  const tag = useTransform(p, (x) => smooth(at(60), at(95), x))
  const rule = useTransform(p, (x) => easeOut(beat(C.rule, x)))
  const mailY = useTransform(p, (x) => `${((1 - easeOut(beat(C.mail, x))) * 110).toFixed(2)}%`)
  const details = useTransform(p, (x) => beat(C.details, x))
  const detailsY = useTransform(details, (v) => (1 - v) * 18)

  return (
    <section className="ct" id="contact" ref={ref}>
      <motion.div className="ct-stage" ref={stage} style={{ opacity: cut, visibility, backgroundColor: ground }}>
        <motion.div className="ct-light" style={{ scale: lightScale, opacity: lightOpacity }} aria-hidden="true" />

        <motion.div className="ct-ask" style={{ y: askY, opacity: askOpacity, visibility: askVisibility }}>
          <motion.p className="ct-tag" style={{ opacity: tag }}>
            {sections.contact}
          </motion.p>

          <div className="ct-ask-grid">
            <Question p={p} />
            <motion.div ref={prismsRef} className="ct-prisms" style={{ opacity: prismsOn, y: prismsY }}>
              <SceneBoundary label="Contact prisms" fallback={null}>
                <Suspense fallback={null}>
                  <ContactCrystals focus={focus} active={prismsLive} />
                </Suspense>
              </SceneBoundary>
            </motion.div>
          </div>

          <div className="ct-reach">
            <motion.i className="ct-rule" style={{ scaleX: rule }} aria-hidden="true" />
            <div className="ct-mail-row">
              <span className="ct-mail-mask">
                <motion.span style={{ y: mailY }} className="ct-mail-inner">
                  <a className="ct-mail" href={`mailto:${site.email}`} data-cursor="Write">
                    {site.email}
                  </a>
                  <CopyEmail />
                </motion.span>
              </span>
              <motion.span className="ct-avail" style={{ opacity: details }}>
                <i ref={availDot} aria-hidden="true" />
                {site.availability}
              </motion.span>
            </div>
            <motion.div className="ct-details" style={{ opacity: details, y: detailsY }}>
              <nav className="ct-links" aria-label="Elsewhere">
                {socials.map((link) => {
                  const mail = link.href.startsWith('mailto:')
                  return (
                    <a key={link.label} href={link.href} target={mail ? undefined : '_blank'} rel="noopener noreferrer" data-cursor={mail ? 'Write' : 'Open'}>
                      <RollText>{link.label}</RollText>
                      <ArrowUpRight aria-hidden="true" />
                    </a>
                  )
                })}
              </nav>
              <LocalTime />
            </motion.div>
          </div>
        </motion.div>

        <motion.div className="ct-outro" style={{ visibility: outroVisibility }}>
          <Outro p={p} nameRef={nameSvg} />
        </motion.div>

        <motion.span className="ct-dot" style={{ x: dotX, y: dotY, scale: dotScale, opacity: dotOn }} aria-hidden="true" />
      </motion.div>
    </section>
  )
}

// The question, each line arriving in its own way.
function Question({ p }: { p: MotionValue<number> }) {
  const haveX = useTransform(p, (x) => `${((1 - easeOut(beat(C.have, x))) * -38).toFixed(2)}%`)
  const haveSkew = useTransform(p, (x) => (1 - easeOut(beat(C.have, x))) * -16)
  const haveOpacity = useTransform(p, (x) => beat(C.have, x))
  const inOpacity = useTransform(p, (x) => smooth(at(125), at(150), x))
  const mindClip = useTransform(p, (x) => `inset(-10% ${((1 - beat(C.mind, x)) * 100).toFixed(2)}% -25% -4%)`)
  const askScale = useTransform(p, (x) => easeOut(beat(C.ask, x)))
  const askRotate = useTransform(p, (x) => (1 - easeOut(beat(C.ask, x))) * -140)
  const talkLine = useTransform(p, (x) => beat(C.talkLine, x))
  const talkFill = useTransform(p, (x) => `${(100 - beat(C.talkFill, x) * 100).toFixed(2)}% 0`)
  return (
    <h2 className="ct-type" aria-label="Have a project in mind? Let's talk.">
      <motion.span className="ct-have" aria-hidden="true" style={{ x: haveX, skewX: haveSkew, opacity: haveOpacity }}>
        HAVE A
      </motion.span>
      <span className="ct-project" aria-hidden="true">
        {'PROJECT'.split('').map((ch, j) => (
          <Letter key={j} ch={ch} j={j} p={p} />
        ))}
      </span>
      <span className="ct-mind-row" aria-hidden="true">
        <motion.span className="ct-in" style={{ opacity: inOpacity }}>
          IN
        </motion.span>
        <motion.span className="ct-mind" style={{ clipPath: mindClip }}>
          mind
        </motion.span>
        <motion.span className="ct-q" style={{ scale: askScale, rotate: askRotate }}>
          ?
        </motion.span>
      </span>
      <motion.span className="ct-talk" aria-hidden="true" style={{ opacity: talkLine, backgroundPosition: talkFill }}>
        LET’S TALK.
      </motion.span>
    </h2>
  )
}

// One of PROJECT's letters, standing up out of its mask.
function Letter({ ch, j, p }: { ch: string; j: number; p: MotionValue<number> }) {
  const k = useTransform(p, (x) => easeOut(smooth(at(C.project[0] + j * 7), at(C.project[1] + j * 7), x)))
  const y = useTransform(k, (v) => `${((1 - v) * 105).toFixed(2)}%`)
  const rotate = useTransform(k, (v) => (1 - v) * (j % 2 ? 14 : -14))
  return (
    <span className="ct-letter">
      <motion.span style={{ y, rotate }}>{ch}</motion.span>
    </span>
  )
}

// The end of the page: my name across the whole width, rising letter by
// letter, waiting for its full stop.
function Outro({ p, nameRef }: { p: MotionValue<number>; nameRef: RefObject<HTMLDivElement | null> }) {
  const credits = useTransform(p, (x) => beat(C.credits, x))
  const creditsY = useTransform(credits, (v) => (1 - v) * 16)
  const end = useTransform(p, (x) => beat(C.end, x))
  const endY = useTransform(end, (v) => (1 - v) * 16)
  const text = useRef<SVGTextElement>(null)
  const letters = NAME.split('')
  // letter i's rise; dy on each tspan is relative to the one before
  const paint = useCallback(
    (x: number) => {
      const el = text.current
      if (!el) return
      const spans = el.querySelectorAll('tspan')
      let prev = 0
      spans.forEach((span, i) => {
        const a = C.name[0] + i * 3.4
        const off = (1 - easeOut(smooth(at(a), at(a + C.name[1] - C.name[0]), x))) * 170
        span.setAttribute('dy', (off - prev).toFixed(2))
        prev = off
      })
    },
    [],
  )
  useEffect(() => {
    paint(p.get())
    return p.on('change', paint)
  }, [p, paint])
  return (
    <>
      <motion.p className="ct-credits" style={{ opacity: credits, y: creditsY }}>
        Thanks for scrolling all the way down.
      </motion.p>
      <div className="ct-name" ref={nameRef}>
        <svg viewBox={`0 0 ${NAME_BOX.w} ${NAME_BOX.h}`} aria-label={site.name} role="img">
          <text ref={text} x="0" y="128" textLength="1000" lengthAdjust="spacingAndGlyphs">
            {letters.map((ch, i) => (
              <tspan key={i} dy="170">
                {ch === ' ' ? ' ' : ch}
              </tspan>
            ))}
          </text>
        </svg>
      </div>
      <motion.div className="ct-end" style={{ opacity: end, y: endY }}>
        <span>
          &copy; {site.year} {site.name} · {site.role}
        </span>
        <LocalTime />
        <a href="#top" className="ct-top" data-cursor="Top">
          <RollText>Back to the start</RollText>
          <ArrowUpRight aria-hidden="true" />
        </a>
      </motion.div>
    </>
  )
}

// The email, copied in one click.
function CopyEmail() {
  const [copied, setCopied] = useState(false)
  async function copy() {
    try {
      await navigator.clipboard.writeText(site.email)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1800)
    } catch {
      /* clipboard unavailable — the address is still a mailto link */
    }
  }
  return (
    <button
      type="button"
      className={`ct-copy${copied ? ' is-copied' : ''}`}
      onClick={copy}
      data-cursor={copied ? 'Copied' : 'Copy'}
      aria-label={copied ? 'Email address copied to clipboard' : `Copy email address ${site.email}`}
    >
      {copied ? <Check aria-hidden="true" /> : <Copy aria-hidden="true" />}
      <span className="ct-copy-label">{copied ? 'Copied' : 'Copy'}</span>
      <span className="sr-only" aria-live="polite">
        {copied ? 'Email address copied to clipboard' : ''}
      </span>
    </button>
  )
}

// The time where I am, right now.
function LocalTime() {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 15000)
    return () => window.clearInterval(id)
  }, [])
  let time = ''
  try {
    time = new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: site.timeZone }).format(now)
  } catch {
    return null
  }
  return (
    <p className="ct-time">
      {site.location} <b>{time}</b> {site.timeZoneLabel}
    </p>
  )
}
