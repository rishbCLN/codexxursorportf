import { motion } from 'framer-motion'
import type { MotionValue } from 'framer-motion'
import { ArrowUpRight, Scissors } from 'lucide-react'
import { useMemo } from 'react'
import type { CSSProperties } from 'react'
import { Magnetic } from '../components/Magnetic'
import { RollText } from '../components/RollText'

/*
  The small print around PORTFOLIO, in the same found-object language:
  the bio typed onto a pinned index card, a printed admission ticket for
  the work, a P.T.O. slip for the scroll, and a cut-along line that a pair
  of scissors cuts as the hero opens.
*/

function rng(seed: number) {
  let t = seed
  return () => {
    t |= 0
    t = (t + 0x6d2b79f5) | 0
    let r = Math.imul(t ^ (t >>> 15), 1 | t)
    r = (r + Math.imul(r ^ (r >>> 7), 61 | r)) ^ r
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296
  }
}

// A typist's rhythm: quick runs, a beat after a word, a longer one after a
// comma or full stop, and keys that strike a little harder or softer.
function typed(text: string, seed: number) {
  const r = rng(seed)
  let t = 0
  return Array.from(text).map((ch) => {
    const at = t
    t += 0.022 + r() * 0.03 + (ch === ' ' ? 0.035 : 0) + (ch === ',' || ch === '.' ? 0.16 : 0)
    return { ch, at, ink: 0.72 + r() * 0.28, jy: (r() - 0.5) * 0.09, jr: (r() - 0.5) * 3 }
  })
}

const CARD_IN = 0.55
const TYPE_START = CARD_IN + 0.55

export function TypedNote({ text, shown, reduced }: { text: string; shown: boolean; reduced: boolean }) {
  const keys = useMemo(() => typed(text, 11), [text])
  const done = TYPE_START + (keys[keys.length - 1]?.at ?? 0) + 0.15
  const words = useMemo(() => {
    const out: Array<Array<(typeof keys)[number] & { i: number }>> = [[]]
    keys.forEach((k, i) => (k.ch === ' ' ? out.push([]) : out[out.length - 1].push({ ...k, i })))
    return out.filter((w) => w.length)
  }, [keys])
  return (
    <motion.p
      className={`tn${shown || reduced ? ' is-typing' : ''}${reduced ? ' is-still' : ''}`}
      aria-label={text}
      initial={reduced ? false : { x: -36, rotate: -6, opacity: 0 }}
      animate={shown || reduced ? { x: 0, rotate: -1.4, opacity: 1 } : { x: -36, rotate: -6, opacity: 0 }}
      transition={{ type: 'spring', stiffness: 120, damping: 15, delay: CARD_IN, opacity: { duration: 0.3, delay: CARD_IN } }}
      style={{ '--tn-done': `${done}s` } as CSSProperties}
    >
      <span className="tn-paper">
        <span className="tn-pin" aria-hidden="true" />
        <span className="tn-text" aria-hidden="true">
          {words.map((word, wi) => (
            <span key={wi}>
              {wi > 0 ? ' ' : null}
              {/* Words never break; each key is struck on its own. */}
              <span className="tn-word">
                {word.map((k) => (
                  <span
                    key={k.i}
                    className="tn-ch"
                    style={{ '--at': `${(TYPE_START + k.at).toFixed(3)}s`, '--ink': k.ink.toFixed(2), '--jy': `${k.jy.toFixed(3)}em`, '--jr': `${k.jr.toFixed(2)}deg` } as CSSProperties}
                  >
                    {k.ch}
                  </span>
                ))}
                {wi === words.length - 1 ? <span className="tn-caret" /> : null}
              </span>
            </span>
          ))}
        </span>
      </span>
    </motion.p>
  )
}

export function Ticket({ shown, reduced }: { shown: boolean; reduced: boolean }) {
  return (
    <Magnetic strength={0.18}>
      <motion.a
        href="#work"
        className="ticket"
        data-cursor="Explore"
        // Fed out of the machine, left to right.
        initial={reduced ? false : { clipPath: 'inset(0% 100% 0% 0%)' }}
        animate={shown || reduced ? { clipPath: 'inset(-20% -20% -20% -20%)' } : { clipPath: 'inset(0% 100% 0% 0%)' }}
        transition={{ duration: 0.95, ease: [0.65, 0, 0.35, 1], delay: 1.15 }}
      >
        <span className="ticket-main">
          <span className="ticket-kicker">Admit one</span>
          <span className="ticket-title">
            <RollText>See the work</RollText>
          </span>
        </span>
        <span className="ticket-stub">
          <span className="ticket-serial">№ 0001</span>
          <ArrowUpRight aria-hidden="true" />
        </span>
      </motion.a>
    </Magnetic>
  )
}

export function Pto({ opacity }: { opacity: MotionValue<number> }) {
  return (
    <motion.a className="pto" href="#about" aria-label="Scroll down" data-cursor="Turn over" style={{ opacity }}>
      <span className="pto-card">
        <b>P.T.O.</b>
        <i aria-hidden="true">↓</i>
      </span>
    </motion.a>
  )
}

export function CutLine({ shown, reduced }: { shown: boolean; reduced: boolean }) {
  const run = shown || reduced
  const t = { duration: 1.7, ease: [0.45, 0, 0.2, 1] as [number, number, number, number], delay: 0.9 }
  return (
    <span className="cutline" aria-hidden="true">
      <motion.span
        className="cutline-dash"
        initial={reduced ? false : { scaleX: 0 }}
        animate={run ? { scaleX: 1 } : { scaleX: 0 }}
        transition={t}
      />
      {!reduced && (
        <motion.span
          className="cutline-scissors"
          initial={{ left: '0%', opacity: 0 }}
          animate={run ? { left: '100%', opacity: [0, 1, 1, 0] } : { left: '0%', opacity: 0 }}
          transition={{ ...t, opacity: { duration: t.duration + 0.2, times: [0, 0.06, 0.88, 1], delay: t.delay } }}
        >
          <Scissors />
        </motion.span>
      )}
    </span>
  )
}
