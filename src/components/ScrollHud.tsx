import { useMotionValueEvent, useScroll } from 'framer-motion'
import { useEffect, useRef, useState } from 'react'

const SECTIONS: { id: string; label: string }[] = [
  { id: 'hero', label: '00 Intro' },
  { id: 'about', label: '01 Manifesto' },
  { id: 'work', label: '02 Work' },
  { id: 'research', label: '03 Notes' },
  { id: 'principles', label: '04 Principles' },
  { id: 'toolkit', label: '05 Toolkit' },
  { id: 'contact', label: '06 Contact' },
]

// Quiet readout in the corner: how far down the page you are and which
// chapter you're in. The percentage is written straight to the DOM so
// scrolling never re-renders React.
export function ScrollHud() {
  const { scrollYProgress } = useScroll()
  const valueRef = useRef<HTMLSpanElement>(null)
  const [section, setSection] = useState(SECTIONS[0].label)

  useMotionValueEvent(scrollYProgress, 'change', (value) => {
    if (valueRef.current) valueRef.current.textContent = String(Math.round(value * 100)).padStart(3, '0')
  })

  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue
          const match = SECTIONS.find((s) => s.id === entry.target.id)
          if (match) setSection(match.label)
        }
      },
      { rootMargin: '-50% 0px -50% 0px' },
    )
    SECTIONS.forEach(({ id }) => {
      const el = document.getElementById(id)
      if (el) observer.observe(el)
    })
    return () => observer.disconnect()
  }, [])

  return (
    <div className="scroll-hud" aria-hidden="true">
      <span>
        Y / <span ref={valueRef}>000</span>
      </span>
      <i />
      <span key={section} className="scroll-hud-section">
        {section}
      </span>
    </div>
  )
}
