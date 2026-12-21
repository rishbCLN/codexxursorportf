import { motion, useMotionValue, useMotionValueEvent, useScroll, useTransform } from 'framer-motion'
import type { MotionValue } from 'framer-motion'
import { ArrowUpRight, Check, Copy } from 'lucide-react'
import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react'
import SceneBoundary from '../SceneBoundary'
import { RollText } from '../components/RollText'
import { sections, site, socials } from '../content'
import { useSmoothed } from '../useSmoothed'

const ContactCrystals = lazy(() => import('../ContactCrystals'))

/* ---------------------------------------------------------------------------
   CONTACT — the last screen. Type on black, nothing else.

   The Toolkit ends with the screen full of the glass's light. Here that light
   pulls in to a single point and the page goes pitch black:

   1. The point of light hangs in the middle of the dark.
   2. The question rises, line by line: Have a project in mind? Let's talk.
   3. Glass crystals rise into the empty space beside the question, one for
      each way to reach me, with its mark in front: hover one and the cursor
      names it, click to go there (ContactCrystals.tsx).
   4. A rule draws across, and the email comes up under it, big, to click or
      copy. The point of light drops into place beside it as the "available"
      dot.
   5. The links, the time where I am, and my name across the whole width.

   One pinned screen. It overlaps the Toolkit's last screen (negative margin)
   and only shows from the moment the Toolkit lets go.
--------------------------------------------------------------------------- */

const clamp01 = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x)
const smooth = (a: number, b: number, x: number) => {
  const t = clamp01((x - a) / (b - a))
  return t * t * (3 - 2 * t)
}
const easeOut = (t: number) => 1 - Math.pow(1 - t, 3)
const LINES = ['HAVE A PROJECT', 'IN', 'LET’S TALK.']

// Where an element's centre sits inside the stage, ignoring transforms.
function offsetIn(el: HTMLElement, stage: HTMLElement) {
  let x = el.offsetWidth / 2
  let y = el.offsetHeight / 2
  let node: HTMLElement | null = el
  while (node && node !== stage) {
    x += node.offsetLeft
    y += node.offsetTop
    node = node.offsetParent as HTMLElement | null
  }
  return { x, y }
}

export function Contact() {
  const ref = useRef<HTMLElement | null>(null)
  const stage = useRef<HTMLDivElement>(null)
  const target = useRef<HTMLElement>(null)
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start start', 'end end'] })
  const p = useSmoothed(scrollYProgress, 90)

  // Shows from the instant the Toolkit lets go (raw scroll).
  const cut = useTransform(scrollYProgress, (r) => (r <= 0.0005 ? 0 : 1))
  const visibility = useTransform(cut, (c) => (c ? 'visible' : 'hidden'))

  // 1. The light pulls in to a point; the ground under it goes pitch black.
  const lightScale = useTransform(p, (x) => Math.max(0.0001, 1 - easeOut(smooth(0, 0.16, x))))
  const lightOpacity = useTransform(p, (x) => 1 - smooth(0.12, 0.17, x))
  const ground = useTransform(p, (x) => {
    const k = smooth(0, 0.12, x)
    return `rgb(${Math.round(10 - 5 * k)}, ${Math.round(8 - 3 * k)}, ${Math.round(16 - 11 * k)})`
  })

  // 3. The point drops into place as the "available" dot.
  const home = useRef({ x: 0, y: 0, cx: 0, cy: 0 })
  const dotX = useMotionValue(0)
  const dotY = useMotionValue(0)
  const place = useCallback(
    (x: number) => {
      const h = home.current
      const k = easeOut(smooth(0.42, 0.56, x))
      dotX.set(h.cx + (h.x - h.cx) * k)
      dotY.set(h.cy + (h.y - h.cy) * k - Math.sin(Math.PI * k) * 60)
    },
    [dotX, dotY],
  )
  // The crystals get the space to the right of the question, above the rule.
  const title = useRef<HTMLHeadingElement>(null)
  const ruleEl = useRef<HTMLElement>(null)
  const [room, setRoom] = useState<{ left: number; top: number; width: number; height: number } | null>(null)
  useEffect(() => {
    const read = () => {
      const s = stage.current
      const t = target.current
      if (!s || !t) return
      const at = offsetIn(t, s)
      home.current = { x: at.x, y: at.y, cx: s.offsetWidth / 2, cy: s.offsetHeight / 2 }
      place(p.get())
      const h = title.current
      const r = ruleEl.current
      if (h && r) {
        let right = 0
        h.querySelectorAll<HTMLElement>('.ct-line > span').forEach((line) => {
          right = Math.max(right, offsetIn(line, s).x + line.offsetWidth / 2)
        })
        const left = right + Math.max(24, s.offsetWidth * 0.03)
        const top = offsetIn(h, s).y - h.offsetHeight / 2 - 30
        const bottom = offsetIn(r, s).y - 18
        const width = s.offsetWidth - left - 12
        const height = bottom - top
        setRoom(width > 220 && height > 200 && s.offsetWidth / s.offsetHeight > 0.9 ? { left, top, width, height } : null)
      }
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
  const dotOn = useTransform(p, (x) => smooth(0.1, 0.16, x))

  const tag = useTransform(p, [0.14, 0.22], [0, 1])
  const rule = useTransform(p, (x) => easeOut(smooth(0.38, 0.52, x)))
  const mailY = useTransform(p, (x) => `${((1 - easeOut(smooth(0.42, 0.56, x))) * 110).toFixed(2)}%`)
  const details = useTransform(p, (x) => smooth(0.54, 0.66, x))
  const detailsY = useTransform(details, (v) => (1 - v) * 18)
  const markY = useTransform(p, (x) => `${((1 - easeOut(smooth(0.6, 0.8, x))) * 105).toFixed(2)}%`)

  // 3. The crystals, and the cursor naming whichever is under it.
  const crystalsOn = useTransform(p, (x) => smooth(0.3, 0.44, x))
  const [crystalsLive, setCrystalsLive] = useState(false)
  useMotionValueEvent(crystalsOn, 'change', (v) => setCrystalsLive(v > 0.02))
  const focus = useMotionValue(-1)
  const crystalsRef = useRef<HTMLDivElement>(null)
  useMotionValueEvent(focus, 'change', (value) => {
    const el = crystalsRef.current
    if (!el) return
    // the crystals are the socials, in the same order
    const name = value > -0.5 ? socials[Math.round(value)]?.label : undefined
    if (name) el.setAttribute('data-cursor', name === 'Email' ? 'Write' : name)
    else el.removeAttribute('data-cursor')
    el.dispatchEvent(new PointerEvent('pointerover', { bubbles: true, pointerType: 'mouse' }))
  })

  return (
    <section className="ct" id="contact" ref={ref}>
      <motion.div className="ct-stage" ref={stage} style={{ opacity: cut, visibility, backgroundColor: ground }}>
        <motion.div className="ct-light" style={{ scale: lightScale, opacity: lightOpacity }} aria-hidden="true" />
        <motion.span className="ct-dot" style={{ x: dotX, y: dotY, opacity: dotOn }} aria-hidden="true" />

        <motion.p className="ct-tag" style={{ opacity: tag }}>
          {sections.contact}
        </motion.p>

        {room && (
          <motion.div
            ref={crystalsRef}
            className="ct-crystals"
            style={{ left: room.left, top: room.top, width: room.width, height: room.height, opacity: crystalsOn }}
          >
            <SceneBoundary label="Contact crystals" fallback={null}>
              <Suspense fallback={null}>
                <ContactCrystals focus={focus} active={crystalsLive} />
              </Suspense>
            </SceneBoundary>
          </motion.div>
        )}

        <h2 className="ct-title" ref={title} aria-label="Have a project in mind? Let's talk.">
          {LINES.map((line, i) => (
            <Line key={line} i={i} p={p} text={line} />
          ))}
        </h2>

        <div className="ct-reach">
          <motion.i className="ct-rule" ref={ruleEl} style={{ scaleX: rule }} aria-hidden="true" />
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
              <i ref={target} aria-hidden="true" />
              {site.availability}
            </motion.span>
          </div>
          <motion.div className="ct-details" style={{ opacity: details, y: detailsY }}>
            <nav className="ct-links" aria-label="Elsewhere">
              {socials
                .filter((link) => !link.href.startsWith('mailto:'))
                .map((link) => (
                  <a key={link.label} href={link.href} target="_blank" rel="noopener noreferrer" data-cursor="Open">
                    <RollText>{link.label}</RollText>
                    <ArrowUpRight aria-hidden="true" />
                  </a>
                ))}
            </nav>
            <LocalTime />
            <a href="#top" className="ct-top" data-cursor="Top">
              <RollText>Back to top</RollText>
              <ArrowUpRight aria-hidden="true" />
            </a>
          </motion.div>
        </div>

        <div className="ct-foot">
          <motion.p className="ct-small" style={{ opacity: details }}>
            <span>
              &copy; {site.year} {site.name}
            </span>
            <span>{site.role}</span>
          </motion.p>
          <span className="ct-mark-mask" aria-hidden="true">
            <motion.svg className="ct-mark" viewBox="0 0 1000 146" style={{ y: markY }}>
              <text x="0" y="128" textLength="1000" lengthAdjust="spacingAndGlyphs">
                {site.name.toUpperCase()}
              </text>
            </motion.svg>
          </span>
        </div>
      </motion.div>
    </section>
  )
}

function Line({ i, p, text }: { i: number; p: MotionValue<number>; text: string }) {
  const y = useTransform(p, (x) => `${((1 - easeOut(smooth(0.16 + i * 0.06, 0.34 + i * 0.06, x))) * 112).toFixed(2)}%`)
  return (
    <span className="ct-line" aria-hidden="true">
      <motion.span style={{ y }}>
        {text}
        {i === 1 && (
          <>
            {' '}
            <i>mind</i>?
          </>
        )}
      </motion.span>
    </span>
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
