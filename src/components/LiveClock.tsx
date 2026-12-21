import { useEffect, useState } from 'react'
import { site } from '../content'

const format = () =>
  new Intl.DateTimeFormat('en-GB', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
    timeZone: site.timeZone,
  }).format(new Date())

/**
 * Local time where Rishabh is, updated every few seconds. With `flaps`, each
 * digit sits on its own split-flap card, like a railway departure board, and
 * flips over when it changes.
 */
export function LiveClock({ withZone = true, flaps = false }: { withZone?: boolean; flaps?: boolean }) {
  const [time, setTime] = useState(format)
  useEffect(() => {
    const id = window.setInterval(() => setTime(format()), 5000)
    return () => window.clearInterval(id)
  }, [])
  if (flaps) {
    return (
      <span className="live-clock live-clock--flaps" aria-label={`${time} ${site.timeZoneLabel}`} suppressHydrationWarning>
        {Array.from(time).map((ch, i) =>
          ch === ':' ? (
            <i key={i} className="flap-colon" aria-hidden="true" />
          ) : (
            // Keyed by the digit, so a change mounts a new card and plays its flip.
            <span key={`${i}-${ch}`} className="flap" aria-hidden="true">
              {ch}
            </span>
          ),
        )}
        {withZone ? (
          <span className="flap-zone" aria-hidden="true">
            {site.timeZoneLabel}
          </span>
        ) : null}
      </span>
    )
  }
  return (
    <span className="live-clock" suppressHydrationWarning>
      {time}
      {withZone ? ` ${site.timeZoneLabel}` : ''}
    </span>
  )
}
