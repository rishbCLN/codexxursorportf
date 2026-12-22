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
      beside it as the "available" dot, and the page ends there, on Contact,
      with everything in place: the light that filled the screen ends as the
      one glowing dot that says I'm free to talk.

   The section is pinned for 360svh of scroll (beats below, in svh). It
   overlaps the Toolkit's last screen (negative margin) and only shows from
   the moment the Toolkit lets go.
--------------------------------------------------------------------------- */

const SCROLL_SVH = 360 // must match .ct height minus one screen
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
  arrowA: [262, 300], // the hand-drawn arrows draw themselves in
  arrowB: [292, 330],
  stickers: [250, 320], // the stickers are slapped on, one after another
  // then it holds, finished, for the last 45svh: the page ends here
}

const clamp01 = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x)
const smooth = (a: number, b: number, x: number) => {
  const t = clamp01((x - a) / (b - a))
  return t * t * (3 - 2 * t)
}
const easeOut = (t: number) => 1 - Math.pow(1 - t, 3)
// progress of beat [a, b] (in svh) at scroll x (0..1)
const beat = ([a, b]: number[], x: number) => smooth(at(a), at(b), x)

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
  const copyBtn = useRef<HTMLButtonElement>(null)
  const [arrowB, setArrowB] = useState<{ x: number; y: number } | null>(null)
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

  // The point of light: the middle of the screen → the "available" dot.
  const spots = useRef({ cx: 0, cy: 0, ax: 0, ay: 0 })
  const dotX = useMotionValue(0)
  const dotY = useMotionValue(0)
  const place = useCallback(
    (x: number) => {
      const s = spots.current
      const k1 = easeOut(beat(C.toAvail, x))
      dotX.set(s.cx + (s.ax - s.cx) * k1)
      dotY.set(s.cy + (s.ay - s.cy) * k1 - Math.sin(Math.PI * k1) * 70)
    },
    [dotX, dotY],
  )
  useEffect(() => {
    const read = () => {
      const st = stage.current
      const a = availDot.current
      if (!st || !a) return
      const ab = boxIn(a, st)
      spots.current = {
        cx: st.offsetWidth / 2,
        cy: st.offsetHeight / 2,
        ax: ab.x + ab.w / 2,
        ay: ab.y + ab.h / 2,
      }
      // the drawn arrow's tip sits just off the Copy button's right side
      const c = copyBtn.current
      if (c) {
        const cb = boxIn(c, st)
        setArrowB({ x: cb.x + cb.w + 4, y: cb.y + cb.h / 2 })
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

  // The prisms, and the cursor naming whichever is under it.
  const prismsOn = useTransform(p, (x) => beat(C.prisms, x))
  const prismsY = useTransform(prismsOn, (v) => `${((1 - v) * 6).toFixed(2)}svh`)
  const [prismsLive, setPrismsLive] = useState(false)
  useMotionValueEvent(p, 'change', (x) => setPrismsLive(x > at(C.prisms[0])))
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

        <div className="ct-ask">
          <motion.p className="ct-tag" style={{ opacity: tag }}>
            {sections.contact}
          </motion.p>

          <div className="ct-ask-grid">
            <Question p={p} />
            <motion.div ref={prismsRef} className="ct-prisms" style={{ opacity: prismsOn, y: prismsY }}>
              <Doodle className="ct-arrow ct-arrow-a" p={p} span={C.arrowA} view="0 0 220 140" body={ARROW_A} head={ARROW_A_HEAD} />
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
                  <CopyEmail buttonRef={copyBtn} />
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
        </div>

        {arrowB && (
          <div className="ct-arrow-b-anchor" style={{ left: arrowB.x, top: arrowB.y }}>
            <Doodle className="ct-arrow ct-arrow-b" p={p} span={C.arrowB} view="0 0 150 150" body={ARROW_B} head={ARROW_B_HEAD} />
            <Doodle className="ct-arrow ct-arrow-b-side" p={p} span={C.arrowB} view="0 0 150 60" body={ARROW_SIDE} head={ARROW_SIDE_HEAD} />
          </div>
        )}
        <Stickers p={p} />

        <motion.span className="ct-dot" style={{ x: dotX, y: dotY, opacity: dotOn }} aria-hidden="true" />
      </motion.div>
    </section>
  )
}

// The question, each line arriving in its own way.
function Question({ p }: { p: MotionValue<number> }) {
  const haveX = useTransform(p, (x) => `${((1 - easeOut(beat(C.have, x))) * -38).toFixed(2)}%`)
  const haveSkew = useTransform(p, (x) => (1 - easeOut(beat(C.have, x))) * -16)
  const haveOpacity = useTransform(p, (x) => beat(C.have, x))
  const inK = useTransform(p, (x) => easeOut(smooth(at(118), at(152), x)))
  const inOpacity = useTransform(inK, (v) => Math.min(1, v * 2))
  const inRotate = useTransform(inK, (v) => (1 - v) * -90)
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
        <motion.span className="ct-in" style={{ opacity: inOpacity, rotate: inRotate }}>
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

// Hand-drawn arrows, white and thick, that draw themselves in: one from the
// question to the crystals, one down at the Copy button.
const ARROW_A = 'M8 128 C 38 122, 66 100, 80 74 C 92 50, 74 30, 60 42 C 46 54, 66 80, 102 72 C 138 64, 166 42, 200 22'
const ARROW_A_HEAD = 'M176 17 C 186 19, 194 20, 201 22 C 197 29, 193 37, 189 45'
const ARROW_B = 'M140 8 C 152 46, 128 76, 96 86 C 66 95, 40 104, 18 128'
const ARROW_B_HEAD = 'M21 102 C 19 111, 18 120, 17 129 C 26 128, 35 127, 44 125'
// (in portrait it comes in level from the right, clear of the email above)
const ARROW_SIDE = 'M146 30 C 122 4, 98 52, 72 30 C 52 14, 34 27, 14 30'
const ARROW_SIDE_HEAD = 'M35 17 C 27 23, 20 27, 13 30 C 20 34, 27 39, 34 45'
function Doodle({ className, p, span, view, body, head }: { className: string; p: MotionValue<number>; span: number[]; view: string; body: string; head: string }) {
  const draw = useTransform(p, (x) => beat(span, x))
  const bodyOff = useTransform(draw, (k) => 1 - Math.min(1, k / 0.8))
  const headOff = useTransform(draw, (k) => 1 - Math.max(0, (k - 0.78) / 0.22))
  return (
    <svg className={className} viewBox={view} aria-hidden="true">
      <motion.path d={body} pathLength={1} style={{ strokeDashoffset: bodyOff }} />
      <motion.path d={head} pathLength={1} style={{ strokeDashoffset: headOff }} />
    </svg>
  )
}

// Holographic stickers, slapped on and partly peeled back at one corner.
const STICKERS = [
  { key: 'hi', shape: 'square', text: 'Say hi', className: 'is-hi' },
  { key: 'prism', shape: 'triangle', text: '', className: 'is-prism' },
  { key: 'build', shape: 'label', text: "Let's build", className: 'is-build' },
] as const
function Stickers({ p }: { p: MotionValue<number> }) {
  return (
    <div className="ct-stickers" aria-hidden="true">
      {STICKERS.map((st, i) => (
        <Sticker key={st.key} p={p} i={i} shape={st.shape} text={st.text} className={st.className} />
      ))}
    </div>
  )
}
function Sticker({ p, i, shape, text, className }: { p: MotionValue<number>; i: number; shape: string; text: string; className: string }) {
  const k = useTransform(p, (x) => smooth(at(C.stickers[0] + i * 14), at(C.stickers[0] + i * 14 + 26), x))
  const scale = useTransform(k, (v) => 1.5 - 0.5 * easeOut(v))
  const opacity = useTransform(k, (v) => Math.min(1, v * 3))
  return (
    <motion.div className={`ct-sticker is-${shape} ${className}`} style={{ scale, opacity }}>
      <div className="ct-sticker-tilt">
        <div className="ct-foil">{text && <span>{text}</span>}</div>
        <div className="ct-peel" />
      </div>
    </motion.div>
  )
}

// The email, copied in one click.
function CopyEmail({ buttonRef }: { buttonRef: RefObject<HTMLButtonElement | null> }) {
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
      ref={buttonRef}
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
