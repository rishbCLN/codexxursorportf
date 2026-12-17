import { useThree } from '@react-three/fiber'
import { cancelFrame, frame } from 'framer-motion'
import type { FrameData } from 'framer-motion'
import { useEffect } from 'react'

/*
  Renders a hero canvas from framer-motion's frame loop instead of its own.

  The hero is one composition split over two renderers: the DOM (hands, title,
  panel dive, the black hand-over) and three WebGL canvases (ring, warp, exit
  gate), all driven by the same smoothed scroll progress. That progress is
  advanced in framer's `update` step and the DOM is written in its `render` step.
  React Three Fiber, left to itself, runs a separate requestAnimationFrame
  callback, and the order of the two callbacks changes from frame to frame. On
  some frames the 3D read the progress before it had moved and on others after,
  so the canvases and the DOM alternated between agreeing and lagging each other
  by a frame. While scrolling that reads as the layers shimmering against each
  other, worst when the scroll changes direction.

  Mounted inside a <Canvas frameloop="never">, this draws the scene in framer's
  `postRender` step: after the progress has moved and after the DOM has been
  written in the same frame, so both renderers always show the same moment (and
  the ring, which reads where the hands are on the page, reads this frame's
  position, not the last one's). When `active` is false
  nothing is drawn. Resuming starts from a one-frame delta, so time-based motion
  (a craft's slow spin) picks up where it left off instead of jumping.
*/
export function FramerClock({ active }: { active: boolean }) {
  const get = useThree((state) => state.get)

  useEffect(() => {
    if (!active) return
    let resumed = true
    const tick = ({ timestamp }: FrameData) => {
      const state = get()
      const seconds = timestamp / 1000
      if (resumed) {
        state.clock.elapsedTime = seconds - 1 / 60
        resumed = false
      }
      state.advance(seconds, false)
    }
    frame.postRender(tick, true)
    return () => cancelFrame(tick)
  }, [active, get])

  return null
}
