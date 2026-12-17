import { useEffect, useState } from 'react'
import { site } from '../content'

const format = () =>
  new Intl.DateTimeFormat('en-GB', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
    timeZone: site.timeZone,
  }).format(new Date())

/** Local time where Rishabh is, ticking every second. */
export function LiveClock({ withZone = true }: { withZone?: boolean }) {
  const [time, setTime] = useState(format)
  useEffect(() => {
    const id = window.setInterval(() => setTime(format()), 1000)
    return () => window.clearInterval(id)
  }, [])
  return (
    <span className="live-clock" suppressHydrationWarning>
      {time}
      {withZone ? ` ${site.timeZoneLabel}` : ''}
    </span>
  )
}
