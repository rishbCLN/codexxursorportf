import { motion, useInView, useMotionValue, useMotionValueEvent, useScroll, useTransform } from 'framer-motion'
import type { MotionValue } from 'framer-motion'
import { ArrowUpRight, Check, Copy, Github, Linkedin, Mail } from 'lucide-react'
import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react'
import { Magnetic } from '../components/Magnetic'
import { RollText } from '../components/RollText'
import { SectionTag } from '../components/SectionTag'
import { sections, site, socials } from '../content'
import SceneBoundary from '../SceneBoundary'
import { useLatchedScene, useLowPower } from '../useNearViewport'
import { useSmoothed } from '../useSmoothed'

const ContactConstellation = lazy(() => import('../ContactConstellation'))

/* ---------------------------------------------------------------------------
   CONTACT — "Have a project in mind?"

   The Toolkit ends with the camera inside its glass sphere, the mind, and
   the screen full of its light. Contact opens in that light, so the question
   is asked from inside the mind:

   1. The light settles into a soft halo, and the question rises out of it
      line by line; "mind" flares as it lands.
   2. The three glass prisms rise underneath: GitHub, LinkedIn, email. Hover
      one and the cursor names it; click to go there.
   3. The email address, to copy in one click, and whether I'm free.
   4. The foot: my name across the whole width, the time where I am right
      now, the links and the way back to the top.

   The opening is pinned and overlaps the Toolkit's last screen (negative
   margin); it only shows from the moment the Toolkit lets go.
--------------------------------------------------------------------------- */

const clamp01 = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x)
const smooth = (a: number, b: number, x: number) => {
  const t = clamp01((x - a) / (b - a))
  return t * t * (3 - 2 * t)
}
const easeOut = (t: number) => 1 - Math.pow(1 - t, 3)
const LINES: { text: string; mind?: boolean }[] = [{ text: 'HAVE A PROJECT' }, { text: 'IN', mind: true }, { text: 'LET’S TALK.' }]

export function Contact() {
  const open = useRef<HTMLDivElement | null>(null)
  const [stageRef, sceneMounted, sceneVisible] = useLatchedScene<HTMLDivElement>()
  const lowPower = useLowPower()
  const { scrollYProgress } = useScroll({ target: open, offset: ['start start', 'end end'] })
  const p = useSmoothed(scrollYProgress, 90)

  const setRefs = useCallback(
    (node: HTMLDivElement | null) => {
      open.current = node
      ;(stageRef as { current: HTMLDivElement | null }).current = node
    },
    [stageRef],
  )

  // Shows from the instant the Toolkit lets go (raw scroll).
  const cut = useTransform(scrollYProgress, (r) => (r <= 0.0005 ? 0 : 1))
  const visibility = useTransform(cut, (c) => (c ? 'visible' : 'hidden'))

  // The light settles into a halo behind the question.
  const settle = useTransform(p, (x) => smooth(0.0, 0.24, x))
  const glowScale = useTransform(settle, (s) => 1 - s * 0.45)
  const glowOpacity = useTransform(settle, (s) => 1 - s * 0.62)
  const tag = useTransform(p, [0.05, 0.12], [0, 1])
  const prisms = useTransform(p, (x) => smooth(0.3, 0.44, x))
  const prismsY = useTransform(prisms, (v) => `${(1 - v) * 8}vh`)
  const cta = useTransform(p, (x) => smooth(0.42, 0.54, x))
  const ctaY = useTransform(cta, (v) => (1 - v) * 20)

  // The prisms' own rise plays when they come in, not before.
  const [prismsOn, setPrismsOn] = useState(false)
  useMotionValueEvent(prisms, 'change', (v) => setPrismsOn(v > 0.05))

  // Hovering a prism turns the custom cursor into that channel's name.
  const focus = useMotionValue(-1)
  const layerRef = useRef<HTMLDivElement>(null)
  useMotionValueEvent(focus, 'change', (value) => {
    const layer = layerRef.current
    if (!layer) return
    const node = value > -0.5 ? socials[Math.round(value)] : undefined
    if (node) layer.setAttribute('data-cursor', node.label === 'Email' ? 'Write' : node.label)
    else layer.removeAttribute('data-cursor')
    layer.dispatchEvent(new PointerEvent('pointerover', { bubbles: true, pointerType: 'mouse' }))
  })

  // On phones the prisms stack.
  const [compact, setCompact] = useState(false)
  useEffect(() => {
    const mq = window.matchMedia('(max-width: 600px)')
    const sync = () => setCompact(mq.matches)
    sync()
    mq.addEventListener('change', sync)
    return () => mq.removeEventListener('change', sync)
  }, [])

  return (
    <section className="ct" id="contact">
      <div className="ct-open" ref={setRefs}>
        <motion.div className="ct-stage" style={{ opacity: cut, visibility }}>
          <motion.div className="ct-glow" style={{ scale: glowScale, opacity: glowOpacity }} aria-hidden="true" />
          <motion.div className="ct-tag" style={{ opacity: tag }}>
            <SectionTag>{sections.contact}</SectionTag>
          </motion.div>
          <h2 className="ct-title" aria-label="Have a project in mind? Let's talk.">
            {LINES.map((line, i) => (
              <Line key={line.text} i={i} p={p} line={line} />
            ))}
          </h2>

          <motion.div className="ct-prisms" style={{ opacity: prisms, y: prismsY }}>
            <div ref={layerRef} className="ct-prisms-layer">
              {sceneMounted && (
                <SceneBoundary label="ContactConstellation" fallback={<div className="contact-canvas ct-poster" aria-hidden="true" />}>
                  <Suspense fallback={null}>
                    <ContactConstellation focus={focus} compact={compact} active={sceneVisible && prismsOn} lowPower={lowPower} />
                  </Suspense>
                </SceneBoundary>
              )}
            </div>
            <ul className="sr-only">
              {socials.map((link) => (
                <li key={link.label}>
                  <a href={link.href} target={link.href.startsWith('mailto:') ? undefined : '_blank'} rel="noopener noreferrer">
                    {link.label}
                  </a>
                </li>
              ))}
            </ul>
          </motion.div>

          <motion.div className="ct-cta" style={{ opacity: cta, y: ctaY }}>
            <CopyEmail />
            <span className="ct-avail">
              <i aria-hidden="true" />
              {site.availability}
            </span>
          </motion.div>
        </motion.div>
      </div>

      <Foot />
    </section>
  )
}

function Line({ i, p, line }: { i: number; p: MotionValue<number>; line: { text: string; mind?: boolean } }) {
  const y = useTransform(p, (x) => `${((1 - easeOut(clamp01((x - 0.05 - i * 0.05) / 0.17))) * 115).toFixed(2)}%`)
  // "mind" flares as it lands
  const flare = useTransform(p, (x) => {
    const k = smooth(0.15, 0.32, x)
    return `brightness(${(1 + (1 - k) * 1.6 * smooth(0.08, 0.15, x)).toFixed(2)})`
  })
  return (
    <span className="ct-line" aria-hidden="true">
      <motion.span style={{ y }}>
        {line.text}
        {line.mind && (
          <>
            {' '}
            <motion.i style={{ filter: flare }}>mind</motion.i>?
          </>
        )}
      </motion.span>
    </span>
  )
}

// The email, copied in one click (a mailto link stays on the prisms).
function CopyEmail() {
  const [copied, setCopied] = useState(false)
  async function copy() {
    try {
      await navigator.clipboard.writeText(site.email)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1800)
    } catch {
      /* clipboard unavailable — the email prism still works */
    }
  }
  return (
    <Magnetic strength={0.12}>
      <button
        type="button"
        className={`ct-copy${copied ? ' is-copied' : ''}`}
        onClick={copy}
        data-cursor={copied ? 'Copied' : 'Copy'}
        aria-label={copied ? 'Email address copied to clipboard' : `Copy email address ${site.email}`}
      >
        <span className="ct-copy-swap" aria-hidden="true">
          <span>{site.email}</span>
          <span>Copied to clipboard</span>
        </span>
        {copied ? <Check aria-hidden="true" /> : <Copy aria-hidden="true" />}
        <span className="sr-only" aria-live="polite">
          {copied ? 'Email address copied to clipboard' : ''}
        </span>
      </button>
    </Magnetic>
  )
}

// The time where I am, right now.
function useLocalTime() {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 15000)
    return () => window.clearInterval(id)
  }, [])
  try {
    return new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: site.timeZone }).format(now)
  } catch {
    return ''
  }
}

function Foot() {
  const mark = useRef<SVGSVGElement>(null)
  const shown = useInView(mark, { once: true, margin: '0px 0px -10% 0px' })
  const time = useLocalTime()
  return (
    <footer className="ct-foot">
      <div className="ct-foot-row">
        <p className="ct-where">
          {site.role}
          <br />
          {site.location}
          {time && (
            <>
              {' '}
              <span className="ct-time">
                <i aria-hidden="true" />
                {time} {site.timeZoneLabel}
              </span>
            </>
          )}
        </p>
        <div className="ct-socials">
          {socials.map((link) => {
            const Icon = link.label === 'GitHub' ? Github : link.label === 'LinkedIn' ? Linkedin : Mail
            const external = !link.href.startsWith('mailto:')
            return (
              <Magnetic key={link.label} strength={0.4}>
                <a href={link.href} aria-label={link.label} target={external ? '_blank' : undefined} rel="noopener noreferrer">
                  <Icon aria-hidden="true" />
                </a>
              </Magnetic>
            )
          })}
        </div>
        <a href="#top" className="ct-top">
          <RollText>Back to top</RollText> <ArrowUpRight aria-hidden="true" />
        </a>
      </div>
      {/* my name across the whole width, rising into place */}
      <a href="#top" className="ct-mark-link" data-cursor="Top" aria-label={`${site.name}, back to top`}>
        <svg ref={mark} className="ct-mark" viewBox="0 0 1000 148" aria-hidden="true">
          <motion.text x="0" y="132" textLength="1000" lengthAdjust="spacingAndGlyphs" initial={{ y: 160 }} animate={{ y: shown ? 0 : 160 }} transition={{ duration: 1.2, ease: [0.16, 1, 0.3, 1] }}>
            {site.name.toUpperCase()}
          </motion.text>
        </svg>
      </a>
      <div className="ct-utility">
        <span>
          &copy; {site.year} {site.name}
        </span>
        <span>{site.shortBio}</span>
      </div>
    </footer>
  )
}
