import { motion, useMotionValue, useSpring } from 'framer-motion'
import { Check, Database, TerminalSquare, Zap } from 'lucide-react'
import { useState } from 'react'
import type { Project } from '../content'
import { usePrefersReducedMotion, useReveal } from '../lib/hooks'

function MeshScreen({ active }: { active: boolean }) {
  // A small mesh of peer nodes; edges pulse as messages hop between devices.
  const nodes = [
    { x: 50, y: 20 },
    { x: 22, y: 44 },
    { x: 78, y: 44 },
    { x: 34, y: 74 },
    { x: 66, y: 74 },
  ]
  const edges = [
    [0, 1], [0, 2], [1, 3], [2, 4], [3, 4], [1, 2],
  ]
  return (
    <div className="app-scene app-mesh">
      <div className="app-noise" aria-hidden="true" />
      <div className="app-status"><span>MESHALERT</span><span className="ms-offline"><i /> OFFLINE MESH</span></div>

      <div className="ms-head">
        <span>NO INTERNET · PEER RELAY</span>
        <strong>5 DEVICES LINKED</strong>
      </div>

      <div className="ms-graph" aria-hidden="true">
        <svg viewBox="0 0 100 94" preserveAspectRatio="xMidYMid meet">
          {edges.map(([a, b], i) => (
            <motion.line
              key={`${a}-${b}`}
              x1={nodes[a].x} y1={nodes[a].y}
              x2={nodes[b].x} y2={nodes[b].y}
              className="ms-edge"
              animate={active ? { opacity: [0.15, 0.8, 0.15] } : { opacity: 0.25 }}
              transition={{ duration: 2.2, repeat: active ? Infinity : 0, delay: i * 0.28, ease: 'easeInOut' }}
            />
          ))}
          {nodes.map((n, i) => (
            <motion.circle
              key={i}
              cx={n.x} cy={n.y} r={i === 0 ? 4.6 : 3.4}
              className={i === 0 ? 'ms-node ms-node-self' : 'ms-node'}
              animate={active ? { scale: [1, 1.18, 1] } : { scale: 1 }}
              style={{ transformOrigin: `${n.x}px ${n.y}px` }}
              transition={{ duration: 2, repeat: active ? Infinity : 0, delay: i * 0.2, ease: 'easeInOut' }}
            />
          ))}
        </svg>
      </div>

      <div className="ms-readouts">
        <span>HOPS<b>3</b></span>
        <span>PEERS<b>04</b></span>
        <span>QUEUED<b>12</b></span>
      </div>

      <div className="ms-sos">
        <motion.span
          className="ms-sos-ring"
          aria-hidden="true"
          animate={active ? { scale: [1, 1.6], opacity: [0.5, 0] } : { scale: 1, opacity: 0 }}
          transition={{ duration: 1.8, repeat: active ? Infinity : 0, ease: 'easeOut' }}
        />
        <Zap size={15} /> BROADCAST SOS
      </div>
    </div>
  )
}

function CivicScreen({ active }: { active: boolean }) {
  const timeline = [
    ['REPORTED', 'Pothole flagged with photo evidence', '0xa1f… → IPFS'],
    ['VERIFIED', 'Community confirmed on-chain', 'block 6,421,908'],
    ['FUNDED', 'Transparent repair donation', '0.42 ETH'],
  ]
  return (
    <div className="app-scene app-civic">
      <div className="app-noise" aria-hidden="true" />
      <header className="cv-bar">
        <span className="cv-logo">CIVIC<b>LEDGER</b></span>
        <nav><span>ISSUES</span><span>MAP</span><span>AUDIT</span></nav>
        <span className="cv-wallet"><i /> 0x7a3…e12</span>
      </header>

      <div className="cv-body">
        <div className="cv-issue">
          <span className="cv-tag">ISSUE #0247 · APPEND-ONLY</span>
          <h4>BROKEN STREETLIGHT</h4>
          <p>Every status update is written as a new immutable event — evidence on IPFS, history verifiable on Ethereum Sepolia.</p>
          <span className="cv-cid">CID bafybeih…q4k2</span>
        </div>

        <div className="cv-timeline">
          {timeline.map(([state, label, meta], i) => (
            <motion.div
              key={state}
              className="cv-event"
              initial={{ opacity: 0, x: 12 }}
              animate={active ? { opacity: 1, x: 0 } : { opacity: 0.4, x: 0 }}
              transition={{ delay: 0.15 + i * 0.18, duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
            >
              <span className="cv-dot" aria-hidden="true"><Check size={11} /></span>
              <div className="cv-event-body">
                <strong>{state}</strong>
                <span>{label}</span>
                <b>{meta}</b>
              </div>
            </motion.div>
          ))}
        </div>
      </div>

      <div className="cv-foot"><span>PROOF OVER TRUST</span><span className="cv-verify"><Database size={12} /> VERIFIED ON-CHAIN</span></div>
    </div>
  )
}

function CliScreen({ active }: { active: boolean }) {
  const lines: { prompt?: boolean; text: string; muted?: boolean }[] = [
    { prompt: true, text: 'npx pomo start --deep-work' },
    { text: '◷ 25:00 focus · streak 6 days · 0 deps', muted: true },
    { prompt: true, text: 'jsonpeek package.json .scripts.build' },
    { text: '"tsc -b && vite build"', muted: true },
    { prompt: true, text: 'portkill 3000' },
    { text: '✓ freed :3000 (node 41822)', muted: true },
    { prompt: true, text: 'snipvault add "flex-center"' },
    { text: '✓ saved · fuzzy-searchable · offline', muted: true },
  ]
  return (
    <div className="app-scene app-cli">
      <div className="app-noise" aria-hidden="true" />
      <header className="cli-bar">
        <span className="cli-dots" aria-hidden="true"><i /><i /><i /></span>
        <span className="cli-title"><TerminalSquare size={12} /> zero-dep toolkit</span>
        <span className="cli-badge">0 DEPENDENCIES</span>
      </header>

      <div className="cli-body">
        {lines.map((l, i) => (
          <motion.div
            key={i}
            className={`cli-line${l.muted ? ' cli-out' : ''}`}
            initial={{ opacity: 0 }}
            animate={active ? { opacity: 1 } : { opacity: 0.5 }}
            transition={{ delay: 0.1 + i * 0.16, duration: 0.35 }}
          >
            {l.prompt && <span className="cli-prompt">rk@vit ~ $</span>}
            <span>{l.text}</span>
          </motion.div>
        ))}
        <motion.span
          className="cli-caret"
          aria-hidden="true"
          animate={active ? { opacity: [1, 1, 0, 0, 1] } : { opacity: 1 }}
          transition={{ duration: 1, repeat: active ? Infinity : 0, ease: 'linear' }}
        />
      </div>

      <div className="cli-foot"><span>INSTALL &amp; AUDIT IN SECONDS</span><span className="cli-count">10+ TOOLS ON NPM</span></div>
    </div>
  )
}

function ProjectScreen({ project, active }: { project: Project; active: boolean }) {
  return (
    <div className="app-screen" data-theme={project.theme}>
      {project.theme === 'mesh' && <MeshScreen active={active} />}
      {project.theme === 'civic' && <CivicScreen active={active} />}
      {project.theme === 'cli' && <CliScreen active={active} />}
    </div>
  )
}

function PhoneDevice({ project, active }: { project: Project; active: boolean }) {
  return (
    <div className="phone-device">
      <div className="phone-body-depth" aria-hidden="true">
        <i className="phone-depth-left" />
        <i className="phone-depth-right" />
        <i className="phone-depth-top" />
        <i className="phone-depth-bottom" />
      </div>
      <div className="phone-button phone-action" />
      <div className="phone-button phone-volume-up" />
      <div className="phone-button phone-volume-down" />
      <div className="phone-button phone-power" />
      <div className="phone-chassis">
        <div className="phone-antenna antenna-top" />
        <div className="phone-antenna antenna-bottom" />
        <div className="phone-glass">
          <div className="phone-screen"><ProjectScreen project={project} active={active} /></div>
          <div className="phone-island"><div className="phone-speaker" /><div className="phone-camera"><i /></div></div>
          <div className="phone-home-indicator" />
        </div>
      </div>
      <div className="phone-port" aria-hidden="true"><i /><i /><i /><i /><b /></div>
      <div className="phone-floor-shadow" />
    </div>
  )
}

function LaptopDevice({ project, active }: { project: Project; active: boolean }) {
  return (
    <div className="laptop-pro">
      <div className="laptop-pro-display">
        <div className="laptop-pro-shell" />
        <div className="laptop-pro-bezel">
          <div className="laptop-pro-camera"><i /></div>
          <div className="laptop-pro-screen"><ProjectScreen project={project} active={active} /></div>
        </div>
        <div className="laptop-pro-lid-edge lid-edge-left" />
        <div className="laptop-pro-lid-edge lid-edge-right" />
        <div className="laptop-pro-lid-edge lid-edge-top" />
        <div className="laptop-pro-lid-edge lid-edge-bottom" />
      </div>
      <div className="laptop-pro-base" aria-hidden="true">
        <span className="laptop-pro-hinge" />
        <span className="laptop-pro-deck" />
        <span className="laptop-pro-notch" />
      </div>
      <div className="laptop-pro-shadow" />
    </div>
  )
}

export function ProjectArt({ project }: { project: Project }) {
  const [hovered, setHovered] = useState(false)
  const pointerX = useMotionValue(0)
  const pointerY = useMotionValue(0)
  const tiltX = useSpring(pointerY, { stiffness: 80, damping: 24, mass: 0.65 })
  const tiltY = useSpring(pointerX, { stiffness: 80, damping: 24, mass: 0.65 })
  const lift = useSpring(0, { stiffness: 95, damping: 24, mass: 0.7 })
  const isPhone = project.device === 'phone'
  const reduced = usePrefersReducedMotion()
  // Arriving from above (scrolling back up) shows the device already in place
  // instead of swinging it in at the top edge, out of step with the scroll.
  const reveal = useReveal<HTMLDivElement>('0px 0px 250px 0px')
  const stageRest = { opacity: 0, y: 190, rotateX: isPhone ? 32 : 22, rotateY: isPhone ? -94 : -78, scale: 0.82 }

  const resetDeviceMotion = () => {
    setHovered(false)
    pointerX.set(0)
    pointerY.set(0)
    lift.set(0)
  }

  return (
    <motion.a
      href={project.repo}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={`${project.title.replace('\n', ' ')} source on GitHub`}
      data-cursor="View"
      className={`project-visual device-showcase ${project.theme} device-${project.device}`}
      onHoverStart={() => { setHovered(true); lift.set(-8) }}
      onHoverEnd={resetDeviceMotion}
      onPointerMove={(event) => {
        if (event.pointerType === 'touch' || reduced) return
        const rect = event.currentTarget.getBoundingClientRect()
        pointerY.set(((event.clientY - rect.top) / rect.height - 0.5) * -5)
        pointerX.set(((event.clientX - rect.left) / rect.width - 0.5) * 6)
      }}
      transition={{ duration: 0.45 }}
    >
      <motion.div
        ref={reveal.ref}
        className="device-motion-stage"
        initial={reduced ? false : stageRest}
        animate={reveal.shown ? { opacity: 1, y: 0, rotateX: 0, rotateY: 0, scale: 1 } : stageRest}
        transition={reveal.instant ? { duration: 0 } : {
          opacity: { duration: 0.55, ease: 'easeOut' },
          rotateY: { type: 'spring', stiffness: 58, damping: 15, mass: 1.1 },
          rotateX: { type: 'spring', stiffness: 62, damping: 16, mass: 1 },
          y: { type: 'spring', stiffness: 66, damping: 18, mass: 1.05 },
          scale: { type: 'spring', stiffness: 60, damping: 14, mass: 1 },
        }}
      >
        <motion.div
          className="device-tilt-stage"
          style={{ rotateX: tiltX, rotateY: tiltY, y: lift }}
        >
          {isPhone ? <PhoneDevice project={project} active={hovered} /> : <LaptopDevice project={project} active={hovered} />}
        </motion.div>
      </motion.div>
    </motion.a>
  )
}
