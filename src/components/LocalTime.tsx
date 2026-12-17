import { site } from '../content'
import { useClock } from '../lib/hooks'

export function LocalTime({ withZone = true }: { withZone?: boolean }) {
  const time = useClock(site.location.timeZone)
  return (
    <time className="local-time" aria-label={`Local time ${time} ${site.location.zoneLabel}`}>
      {time}
      {withZone && <span> {site.location.zoneLabel}</span>}
    </time>
  )
}
