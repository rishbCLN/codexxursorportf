import { motion, useInView, useMotionValue, useMotionValueEvent } from 'framer-motion'
import type { Variants } from 'framer-motion'
import { ArrowUpRight, Check, Copy, Github, Linkedin, Mail } from 'lucide-react'
import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import { LiveClock } from '../components/LiveClock'
import { Magnetic } from '../components/Magnetic'
import { RollText } from '../components/RollText'
import { SectionTag } from '../components/SectionTag'
import { site, socials } from '../content'
import { usePrefersReducedMotion } from '../lib/hooks'
import { EASE_OUT } from '../lib/motion'
import SceneBoundary from '../SceneBoundary'
import { useLatchedScene, useLowPower } from '../useNearViewport'

const ContactConstellation = lazy(() => import('../ContactConstellation'))

// The stage wrapper only fades in, once. The prisms' own rise-and-unfold
// entrance runs inside the 3D scene. A scale or blur on this wrapper used to
// resize and refilter the live WebGL canvas on every animation frame (and again
// each time the section left and re-entered view), which is what made the
// closing section stutter and flash.
const canvasReveal: Variants = {
  rest: { opacity: 0 },
  show: { opacity: 1 },
}

// The headline resolves line-by-line out of an overflow mask — the same rising
// wipe the hero opens with, so the closing title rhymes with the first one. The
// middle line carries the lone acid bloom as it lands (the serif accent word),
// keeping amber a deliberate one-time accent rather than ambient decoration.
const CONTACT_EASE = EASE_OUT
const contactMask: Variants = {
  hidden: { y: '115%' },
  show: (i = 0) => ({ y: 0, transition: { delay: 0.1 + i * 0.12, duration: 1, ease: CONTACT_EASE } }),
}
const contactMaskGlow: Variants = {
  hidden: { y: '115%', filter: 'brightness(2.4)' },
  show: (i = 0) => ({
    y: 0,
    filter: 'brightness(1)',
    transition: {
      delay: 0.1 + i * 0.12,
      duration: 1.05,
      ease: CONTACT_EASE,
      filter: { delay: 0.1 + i * 0.12 + 0.26, duration: 0.85, ease: 'easeOut' },
    },
  }),
}

// The closing rows (copy/availability, footer, utility) share one entrance,
// fired by their own in-view trigger so the cascade is actually seen when the
// foot scrolls up — a quiet, staggered fade-rise that lands the section.
const footReveal: Variants = {
  rest: {},
  show: { transition: { delayChildren: 0.08, staggerChildren: 0.12 } },
}
const footItem: Variants = {
  rest: { opacity: 0, y: 20 },
  show: { opacity: 1, y: 0, transition: { duration: 0.7, ease: CONTACT_EASE } },
}

// 06 / Contact. The closing title rhymes with the hero's, the channels float
// as glass prisms you can hover and click, and the footer lands as one stagger.
export function Contact() {
  const ref = useRef<HTMLElement>(null)
  const inView = useInView(ref, { once: true, margin: '200px 0px' })
  // Latched mount + live-visibility gate for the WebGL prisms, attached to the
  // stage below. Mount ~1.3 screens early and KEEP mounted (scrolling back up no
  // longer re-compiles the transmission+bloom scene — that stall was the
  // scroll-jump culprit); `sceneVisible` drives frameloop so it idles off-screen.
  const [stageRef, sceneMounted, sceneVisible] = useLatchedScene<HTMLDivElement>()
  const lowPower = useLowPower()
  const footRef = useRef<HTMLDivElement>(null)
  const footInView = useInView(footRef, { once: true, margin: '-12%' })
  const reduced = usePrefersReducedMotion()
  const [copied, setCopied] = useState(false)
  const [compact, setCompact] = useState(false)
  const focus = useMotionValue(-1)
  const layerRef = useRef<HTMLDivElement>(null)
  const [stageSeen, setStageSeen] = useState(false)
  useEffect(() => {
    if (sceneVisible) setStageSeen(true)
  }, [sceneVisible])

  // Hovering a prism turns the custom cursor into that channel's label.
  useMotionValueEvent(focus, 'change', (value) => {
    const layer = layerRef.current
    if (!layer) return
    const node = value > -0.5 ? socials[Math.round(value)] : undefined
    if (node) layer.setAttribute('data-cursor', node.label === 'Email' ? 'Write' : node.label)
    else layer.removeAttribute('data-cursor')
    layer.dispatchEvent(new PointerEvent('pointerover', { bubbles: true, pointerType: 'mouse' }))
  })

  // Prisms are directly interactive via 3D pointer events. Compact flag stacks
  // the prisms vertically on mobile screens.
  useEffect(() => {
    const widthMq = window.matchMedia('(max-width: 600px)')
    const sync = () => setCompact(widthMq.matches)
    sync()
    widthMq.addEventListener('change', sync)
    return () => widthMq.removeEventListener('change', sync)
  }, [])

  async function copyEmail() {
    try {
      await navigator.clipboard.writeText(site.email)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1800)
    } catch {
      /* clipboard unavailable — the mailto node still works */
    }
  }

  return (
    <section className="contact" id="contact" ref={ref}>
      <div className="contact-inner">
        <SectionTag index="06">Start a project</SectionTag>
        <h2 className="contact-title" aria-label="Have an idea that shouldn't be possible?">
          <span className="contact-line" aria-hidden="true">
            <motion.span variants={contactMask} custom={0} initial={reduced ? false : 'hidden'} animate={reduced ? 'show' : inView ? 'show' : 'hidden'}>HAVE AN IDEA</motion.span>
          </span>
          <span className="contact-line" aria-hidden="true">
            <motion.span variants={contactMaskGlow} custom={1} initial={reduced ? false : 'hidden'} animate={reduced ? 'show' : inView ? 'show' : 'hidden'}>THAT <i>SHOULDN&rsquo;T</i></motion.span>
          </span>
          <span className="contact-line" aria-hidden="true">
            <motion.span variants={contactMask} custom={2} initial={reduced ? false : 'hidden'} animate={reduced ? 'show' : inView ? 'show' : 'hidden'}>BE POSSIBLE?</motion.span>
          </span>
        </h2>

        <motion.p
          className="contact-lede"
          initial={reduced ? false : { opacity: 0, y: 14 }}
          animate={inView ? { opacity: 1, y: 0 } : undefined}
          transition={{ duration: 0.8, delay: 0.25, ease: [0.16, 1, 0.3, 1] }}
        >
          Pick a channel. {socials.length === 3 ? 'Three' : 'Two'} ways to reach me directly.
        </motion.p>

        <div className="contact-stage" ref={stageRef}>
          <motion.div
            ref={layerRef}
            className="contact-canvas-layer"
            initial="rest"
            animate={stageSeen ? 'show' : 'rest'}
            variants={canvasReveal}
            transition={reduced ? { duration: 0.001 } : { duration: 0.9, ease: 'easeOut' }}
          >
            {sceneMounted && (
              <SceneBoundary
                label="ContactConstellation"
                fallback={<div className="contact-canvas scene-poster scene-poster--contact" aria-hidden="true" />}
              >
                <Suspense fallback={null}>
                  <ContactConstellation focus={focus} reduced={reduced} compact={compact} active={sceneVisible} lowPower={lowPower} />
                </Suspense>
              </SceneBoundary>
            )}
          </motion.div>

          <ul className="sr-only">
            {socials.map((link) => (
              <li key={link.label}>
                <a href={link.href} target={link.href.startsWith('mailto:') ? undefined : '_blank'} rel="noopener noreferrer">
                  {link.label}
                </a>
              </li>
            ))}
          </ul>
        </div>
      </div>

      <motion.div
        className="contact-foot"
        ref={footRef}
        initial={reduced ? false : 'rest'}
        animate={reduced ? 'show' : footInView ? 'show' : 'rest'}
        variants={footReveal}
      >
        <motion.div className="contact-foot-lead" variants={footItem}>
          <Magnetic strength={0.12}>
            <button
              type="button"
              className={`contact-copy${copied ? ' is-copied' : ''}`}
              onClick={copyEmail}
              data-cursor={copied ? 'Copied' : 'Copy'}
              aria-label={copied ? 'Email address copied to clipboard' : `Copy email address ${site.email}`}
            >
              <span className="contact-copy-swap" aria-hidden="true">
                <span>{site.email}</span>
                <span>Copied to clipboard</span>
              </span>
              {copied ? <Check aria-hidden="true" /> : <Copy aria-hidden="true" />}
              <span className="sr-only" aria-live="polite">{copied ? 'Email address copied to clipboard' : ''}</span>
            </button>
          </Magnetic>
          <span className="contact-avail"><i aria-hidden="true" />{site.availability}</span>
        </motion.div>

        <motion.footer variants={footItem}>
          <a href="#top" className="footer-mark" data-cursor="Top">{site.initials}<sup>{String(site.year).slice(-2)}</sup></a>
          <p>{site.role} · CSE @ VIT<br />{site.location} / working remotely</p>
          <div className="socials">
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
          <a href="#top" className="back-top">
            <RollText>Back to top</RollText> <ArrowUpRight aria-hidden="true" />
          </a>
        </motion.footer>

        <motion.div className="contact-utility" variants={footItem}>
          <LiveClock />
          <span>&copy; {site.year} {site.name}</span>
          <span>Built with React, Three.js &amp; Framer Motion</span>
        </motion.div>
      </motion.div>
    </section>
  )
}
