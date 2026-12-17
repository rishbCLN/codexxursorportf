import type { CSSProperties } from 'react'

// Hover "roll": the label slides up and an identical copy rolls in from below,
// letter by letter. Pure CSS (see .roll in styles.css), so it costs nothing at
// rest and never fights the scroll thread.
export function RollText({ children }: { children: string }) {
  const letters = Array.from(children)
  const copy = (key: string) => (
    <span className={`roll-row roll-${key}`} aria-hidden="true">
      {letters.map((letter, i) => (
        <span key={i} style={{ '--i': i } as CSSProperties}>
          {letter === ' ' ? '\u00a0' : letter}
        </span>
      ))}
    </span>
  )
  return (
    <span className="roll">
      <span className="sr-only">{children}</span>
      {copy('a')}
      {copy('b')}
    </span>
  )
}
