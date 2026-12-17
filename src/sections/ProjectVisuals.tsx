import { AnimatePresence, motion, useInView, useReducedMotion } from 'framer-motion'
import { Check } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import type { Project } from '../content'
import { ease } from '../lib/motion'

// Each project gets a small, looping motion piece that explains what the
// project does in a few seconds. They only run while on screen and show a
// finished still frame under reduced motion. A project with an `image` uses
// that instead.
export function ProjectVisual({ project }: { project: Project }) {
  if (project.image) {
    return <img className="pv-image" src={project.image} alt={`${project.title} screenshot`} loading="lazy" decoding="async" />
  }
  if (project.visual === 'mesh') return <MeshVisual />
  if (project.visual === 'ledger') return <LedgerVisual />
  return <TerminalVisual />
}

function usePlaying() {
  const ref = useRef<HTMLDivElement>(null)
  const inView = useInView(ref, { amount: 0.3 })
  const reduced = useReducedMotion()
  return { ref, playing: inView && !reduced, reduced: !!reduced }
}

/* ------------------------------------------------------------------ Mesh -- */

const NODES = {
  you: { x: 64, y: 372, label: 'You' },
  b: { x: 128, y: 300 },
  c: { x: 206, y: 330 },
  d: { x: 150, y: 222 },
  e: { x: 232, y: 244 },
  f: { x: 78, y: 196 },
  gate: { x: 238, y: 150, label: 'Gateway' },
}
type NodeKey = keyof typeof NODES
const EDGES: [NodeKey, NodeKey][] = [
  ['you', 'b'], ['b', 'c'], ['b', 'd'], ['c', 'e'], ['d', 'e'], ['d', 'f'], ['f', 'gate'], ['e', 'gate'], ['you', 'f'],
]
const ROUTE: NodeKey[] = ['you', 'b', 'd', 'e', 'gate']
const CYCLE = 5.6 // seconds per loop
const HOP = 0.75
const DEPART = 0.35
const ARRIVE = DEPART + HOP * (ROUTE.length - 1)

function MeshVisual() {
  const { ref, playing, reduced } = usePlaying()
  const t = (s: number) => s / CYCLE
  const loop = { duration: CYCLE, repeat: Infinity, ease: 'linear' as const }

  const packetTimes = [0, t(DEPART), ...ROUTE.slice(1).map((_, i) => t(DEPART + HOP * (i + 1))), t(ARRIVE + 0.6), 1]
  const xs = [NODES.you.x, NODES.you.x, ...ROUTE.slice(1).map((k) => NODES[k].x), NODES.gate.x, NODES.you.x]
  const ys = [NODES.you.y, NODES.you.y, ...ROUTE.slice(1).map((k) => NODES[k].y), NODES.gate.y, NODES.you.y]

  return (
    <div ref={ref} className="pv pv-mesh">
      <div className="phone">
        <div className="phone-notch" />
        <svg viewBox="0 0 300 580" className="phone-screen" role="img" aria-label="A message hopping across nearby phones to reach a gateway">
          <defs>
            <pattern id="mesh-grid" width="24" height="24" patternUnits="userSpaceOnUse">
              <path d="M24 0H0V24" fill="none" stroke="rgba(236,233,225,.05)" />
            </pattern>
            <radialGradient id="mesh-glow">
              <stop offset="0" stopColor="#e2b15a" stopOpacity=".55" />
              <stop offset="1" stopColor="#e2b15a" stopOpacity="0" />
            </radialGradient>
          </defs>
          <text x="24" y="44" className="svg-meta">9:41</text>
          <text x="276" y="44" className="svg-meta" textAnchor="end">No service</text>
          <text x="24" y="86" className="svg-title">MeshAlert</text>
          <text x="24" y="108" className="svg-meta">Offline mesh · 7 peers nearby</text>

          <rect x="16" y="124" width="268" height="300" rx="18" fill="url(#mesh-grid)" stroke="rgba(236,233,225,.08)" />
          {EDGES.map(([a, b]) => (
            <line key={`${a}${b}`} x1={NODES[a].x} y1={NODES[a].y} x2={NODES[b].x} y2={NODES[b].y} stroke="rgba(236,233,225,.14)" strokeWidth="1" />
          ))}
          {ROUTE.slice(1).map((key, i) => {
            const from = NODES[ROUTE[i]]
            const to = NODES[key]
            const start = DEPART + HOP * i
            return (
              <motion.line
                key={key}
                x1={from.x}
                y1={from.y}
                x2={to.x}
                y2={to.y}
                stroke="#e2b15a"
                strokeWidth="2"
                strokeLinecap="round"
                initial={{ pathLength: reduced ? 1 : 0, opacity: 1 }}
                animate={
                  playing
                    ? { pathLength: [0, 0, 1, 1, 1], opacity: [1, 1, 1, 1, 0] }
                    : { pathLength: reduced ? 1 : 0 }
                }
                transition={playing ? { ...loop, times: [0, t(start), t(start + HOP), t(ARRIVE + 1.4), t(ARRIVE + 1.8)] } : { duration: 0 }}
              />
            )
          })}
          {(Object.keys(NODES) as NodeKey[]).map((key) => {
            const node = NODES[key]
            const hopIndex = ROUTE.indexOf(key)
            const at = hopIndex >= 0 ? DEPART + HOP * hopIndex : -1
            const isEnd = key === 'you' || key === 'gate'
            return (
              <g key={key}>
                {at >= 0 && playing && (
                  <motion.circle
                    cx={node.x}
                    cy={node.y}
                    fill="none"
                    stroke="#e2b15a"
                    initial={{ r: 6, opacity: 0 }}
                    animate={{ r: [6, 6, 26, 26], opacity: [0, 0.9, 0, 0] }}
                    transition={{ ...loop, ease: 'easeOut', times: [0, t(at), t(at + 0.9), 1] }}
                  />
                )}
                <circle cx={node.x} cy={node.y} r={isEnd ? 7 : 5} fill={isEnd ? '#e2b15a' : '#ece9e1'} />
                {'label' in node && (
                  <text x={node.x} y={node.y + (key === 'gate' ? -16 : 24)} textAnchor="middle" className="svg-meta">
                    {node.label}
                  </text>
                )}
              </g>
            )
          })}
          {playing && (
            <>
              <motion.circle
                r="22"
                fill="url(#mesh-glow)"
                animate={{ cx: xs, cy: ys, opacity: [0, 1, 1, 1, 1, 1, 0, 0] }}
                transition={{ ...loop, ease: 'easeInOut', times: packetTimes }}
              />
              <motion.circle
                r="4.5"
                fill="#fff"
                animate={{ cx: xs, cy: ys, opacity: [0, 1, 1, 1, 1, 1, 0, 0] }}
                transition={{ ...loop, ease: 'easeInOut', times: packetTimes }}
              />
            </>
          )}

          <motion.g
            initial={{ opacity: reduced ? 1 : 0, y: reduced ? 0 : 16 }}
            animate={
              playing
                ? { opacity: [0, 0, 1, 1, 0], y: [16, 16, 0, 0, 8] }
                : { opacity: reduced ? 1 : 0, y: reduced ? 0 : 16 }
            }
            transition={playing ? { ...loop, ease: 'easeOut', times: [0, t(ARRIVE + 0.1), t(ARRIVE + 0.5), t(CYCLE - 0.7), t(CYCLE - 0.3)] } : { duration: 0 }}
          >
            <rect x="16" y="444" width="268" height="64" rx="16" fill="rgba(226,177,90,.12)" stroke="rgba(226,177,90,.4)" />
            <circle cx="46" cy="476" r="12" fill="#e2b15a" />
            <path d="M40.5 476.5l4 4 7-8" fill="none" stroke="#0b0b0a" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
            <text x="68" y="472" className="svg-strong">Synced to rescue map</text>
            <text x="68" y="491" className="svg-meta">4 hops · delivered without internet</text>
          </motion.g>

          <rect x="16" y="524" width="268" height="40" rx="20" fill="rgba(236,233,225,.06)" />
          <text x="150" y="549" textAnchor="middle" className="svg-meta">Hold to send SOS</text>
        </svg>
      </div>
      <span className="pv-chip pv-chip-a">No internet required</span>
      <span className="pv-chip pv-chip-b">Peer-to-peer relay</span>
    </div>
  )
}

/* ---------------------------------------------------------------- Ledger -- */

const EVENTS = [
  { id: 1041, title: 'Pothole on main road', ward: 'Ward 7', status: 'Reported', hash: '0x9f3a…c21e' },
  { id: 1042, title: 'Streetlight out', ward: 'Ward 3', status: 'Verified', hash: '0x1b7d…09fa' },
  { id: 1043, title: 'Blocked storm drain', ward: 'Ward 12', status: 'Reported', hash: '0x7c02…e4b1' },
  { id: 1044, title: 'Pothole on main road', ward: 'Ward 7', status: 'Resolved', hash: '0xa5e9…3d70' },
  { id: 1045, title: 'Broken footpath', ward: 'Ward 5', status: 'Verified', hash: '0x3f61…b8c2' },
  { id: 1046, title: 'Water main leak', ward: 'Ward 9', status: 'Reported', hash: '0xd04c…71aa' },
]

function LedgerVisual() {
  const { ref, playing } = usePlaying()
  const [head, setHead] = useState(2)

  useEffect(() => {
    if (!playing) return
    const id = window.setInterval(() => setHead((h) => h + 1), 2400)
    return () => window.clearInterval(id)
  }, [playing])

  const at = (n: number) => ({ ...EVENTS[((n % EVENTS.length) + EVENTS.length) % EVENTS.length], key: n })
  const chain = [at(head - 2), at(head - 1), at(head)]
  const log = [at(head), at(head - 1), at(head - 2), at(head - 3)]

  return (
    <div ref={ref} className="pv pv-ledger">
      <div className="window">
        <div className="window-bar">
          <i />
          <i />
          <i />
          <span>civicledger · issue history</span>
        </div>
        <div className="ledger">
          <div className="ledger-head">
            <span>Append-only record</span>
            <span className="ledger-live">
              <i className="pulse-dot" aria-hidden="true" /> Sepolia
            </span>
          </div>
          <div className="ledger-chain">
            <AnimatePresence mode="popLayout" initial={false}>
              {chain.map((event, i) => (
                <motion.div
                  key={event.key}
                  layout
                  className={`ledger-block${i === chain.length - 1 ? ' is-head' : ''}`}
                  initial={{ opacity: 0, x: 80, scale: 0.94 }}
                  animate={{ opacity: 1, x: 0, scale: 1 }}
                  exit={{ opacity: 0, x: -80, scale: 0.94 }}
                  transition={{ duration: 0.8, ease: ease.out }}
                >
                  <div className="ledger-block-top">
                    <span>#{event.id}</span>
                    <span className={`status status-${event.status.toLowerCase()}`}>{event.status}</span>
                  </div>
                  <strong>{event.title}</strong>
                  <span className="ledger-ward">{event.ward}</span>
                  <code>{event.hash}</code>
                </motion.div>
              ))}
            </AnimatePresence>
          </div>
          <ul className="ledger-log">
            <AnimatePresence mode="popLayout" initial={false}>
              {log.map((event, i) => (
                <motion.li
                  key={event.key}
                  layout
                  initial={{ opacity: 0, y: -14 }}
                  animate={{ opacity: 1 - i * 0.22, y: 0 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.6, ease: ease.out }}
                >
                  <Check aria-hidden="true" />
                  <span>
                    Block #{event.id} sealed · {event.status.toLowerCase()}
                  </span>
                  <code>{event.hash}</code>
                </motion.li>
              ))}
            </AnimatePresence>
          </ul>
        </div>
      </div>
    </div>
  )
}

/* -------------------------------------------------------------- Terminal -- */

const SCRIPT = [
  { cmd: 'npx pomo-cli 25', out: ['● focus   25:00   started', '  break in 25 min · ctrl+c to stop'] },
  { cmd: 'npx portkill 3000', out: ['✓ freed :3000  (node · pid 48122)'] },
  { cmd: 'npx jsonpeek package.json --depth 1', out: ['{ name: "jsonpeek",', '  version: "1.4.0",', '  dependencies: {} }'] },
  { cmd: 'npm ls --all', out: ['jsonpeek@1.4.0', '└── (empty)'] },
]

type Line = { kind: 'cmd' | 'out'; text: string; id: number }

const FINAL_LINES: Line[] = SCRIPT.flatMap((step, s) => [
  { kind: 'cmd' as const, text: step.cmd, id: s * 10 },
  ...step.out.map((text, o) => ({ kind: 'out' as const, text, id: s * 10 + o + 1 })),
]).slice(-9)

function TerminalVisual() {
  const { ref, playing, reduced } = usePlaying()
  const [lines, setLines] = useState<Line[]>(reduced ? FINAL_LINES : [])
  const [typing, setTyping] = useState('')

  useEffect(() => {
    if (!playing) return
    let cancelled = false
    let id = 0
    const sleep = (ms: number) => new Promise<void>((resolve) => window.setTimeout(resolve, ms))
    const run = async () => {
      while (!cancelled) {
        setLines([])
        for (const step of SCRIPT) {
          for (let i = 1; i <= step.cmd.length; i++) {
            if (cancelled) return
            setTyping(step.cmd.slice(0, i))
            await sleep(32 + Math.random() * 46)
          }
          await sleep(260)
          if (cancelled) return
          setTyping('')
          const cmdLine: Line = { kind: 'cmd', text: step.cmd, id: id++ }
          setLines((prev) => [...prev, cmdLine].slice(-9))
          for (const text of step.out) {
            await sleep(110)
            if (cancelled) return
            const outLine: Line = { kind: 'out', text, id: id++ }
            setLines((prev) => [...prev, outLine].slice(-9))
          }
          await sleep(1100)
        }
        await sleep(1600)
      }
    }
    run()
    return () => {
      cancelled = true
      setTyping('')
    }
  }, [playing])

  return (
    <div ref={ref} className="pv pv-terminal">
      <div className="window window-term">
        <div className="window-bar">
          <i />
          <i />
          <i />
          <span>zsh · ~/tools</span>
        </div>
        <div className="term" role="img" aria-label="A terminal running small zero-dependency command-line tools">
          {lines.map((line) => (
            <motion.p
              key={line.id}
              className={`term-line is-${line.kind}`}
              initial={reduced ? false : { opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.3, ease: ease.out }}
            >
              {line.kind === 'cmd' && <span className="term-prompt">❯</span>}
              {line.text}
            </motion.p>
          ))}
          <p className="term-line is-cmd">
            <span className="term-prompt">❯</span>
            {typing}
            <span className="term-caret" />
          </p>
        </div>
      </div>
      <div className="pv-badge" aria-hidden="true">
        <strong>0</strong>
        <span>dependencies</span>
      </div>
    </div>
  )
}
